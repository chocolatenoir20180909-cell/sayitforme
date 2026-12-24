import {
  GenerateRequestBody,
  GenerateResponseBody,
  ApiErrorResponse,
  SceneType,
  ToneType,
  ReplyOption
} from './types';
import { buildSystemPrompt, buildUserPrompt } from './prompts';

interface RateLimiterBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_BACKUP_MODEL?: string;
  FALLBACK_MODEL?: string;
  AI_PROVIDER?: string;
  RATE_LIMITER?: RateLimiterBinding;
}

/**
 * Cross-generation 3-model relay chain.
 * 1) gemini-3-flash-preview — primary, 4.5s budget; thinkingLevel is "low" for quick
 *    first-round text replies (<= 350 chars) and "medium" for follow-ups, long text,
 *    or screenshots so hard cases still get real reasoning.
 * 2) gemini-flash-lite-latest — backup; omits thinkingConfig entirely (400 otherwise), 5s, one fast 503 retry
 * 3) gemini-3.1-flash-lite — final safety net, 5s, thinkingBudget 0
 */
const DEFAULT_PRIMARY_MODEL = 'gemini-3-flash-preview';
const DEFAULT_BACKUP_MODEL = 'gemini-flash-lite-latest';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

type ThinkingMode = 'level' | 'omit' | 'budget0';

interface ModelStep {
  model: string;
  timeoutMs: number;
  thinkingMode: ThinkingMode;
  retryOn503: boolean;
}

function buildModelChain(env: Env): ModelStep[] {
  const rawSteps: ModelStep[] = [
    {
      model: (env.GEMINI_MODEL || DEFAULT_PRIMARY_MODEL).trim(),
      timeoutMs: 4500,
      thinkingMode: 'level',
      retryOn503: false,
    },
    {
      model: (env.GEMINI_BACKUP_MODEL || DEFAULT_BACKUP_MODEL).trim(),
      timeoutMs: 5000,
      thinkingMode: 'omit',
      retryOn503: true,
    },
    {
      model: (env.FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL).trim(),
      timeoutMs: 5000,
      thinkingMode: 'budget0',
      retryOn503: false,
    },
  ];

  const seen = new Set<string>();
  const chain: ModelStep[] = [];
  for (const step of rawSteps) {
    if (!step.model) continue;
    if (seen.has(step.model)) continue;
    seen.add(step.model);
    // The flash-lite-latest generation rejects reasoning config with 400 — always omit it there.
    const thinkingMode: ThinkingMode = /flash-lite-latest/i.test(step.model) ? 'omit' : step.thinkingMode;
    chain.push({ ...step, thinkingMode });
  }
  return chain;
}

function buildGeminiPayload(
  systemPrompt: string,
  contentsParts: Array<Record<string, unknown>>,
  thinkingMode: ThinkingMode,
  deepThinking: boolean
): Record<string, unknown> {
  const generationConfig: Record<string, unknown> = {
    responseMimeType: 'application/json',
    temperature: 0.8,
  };
  if (thinkingMode === 'level') {
    // Quick first-round drafts run "low" (fast); follow-ups / long notes / screenshots run "medium".
    generationConfig.thinkingConfig = { thinkingLevel: deepThinking ? 'medium' : 'low' };
  } else if (thinkingMode === 'budget0') {
    // Disable deep thinking on the lite safety net so plain-text drafting returns in 1-5s.
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }
  // thinkingMode === 'omit': no thinkingConfig key at all.
  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: contentsParts }],
    generationConfig,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Some upstream replies wrap options in nested arrays — flatten before validating. */
function flattenOptions(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  const flat: unknown[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else {
      flat.push(value);
    }
  };
  walk(raw);
  return flat;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function errorResponse(
  message: string,
  status: number = 400,
  code?: string,
  details?: unknown,
  extraHeaders?: Record<string, string>
): Response {
  const body: ApiErrorResponse = { error: message };
  if (code) {
    body.code = code;
  }
  if (details !== undefined) {
    body.details = details;
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
      ...(extraHeaders || {}),
    },
  });
}

/* ------------------------------------------------------------------ */
/*  Lightweight language detection (gemini-3.1-flash-lite)             */
/* ------------------------------------------------------------------ */

interface DetectedLanguage {
  name: string;
  nativeName: string;
}

const DETECT_LANGUAGE_MODEL = 'gemini-3.1-flash-lite';
// One probe normally returns in ~1.2-2.8s. Give a single attempt 3500ms and do
// not stack retries: extra attempts would only push past the frontend's 4.5s
// ceiling. The frontend also has a local bilingual fallback if this returns [].
const DETECT_LANGUAGE_TIMEOUT_MS = 3500;

const DETECT_LANGUAGE_PROMPT = `Detect every natural human language actually written in the user's text. Return only JSON: {"languages":[{"name":"<English name>","nativeName":"<the language's own name in its own script>"}]}. List each language that appears in real words or phrases (ignore brands, person names, URLs, numbers, emojis). Works for any language and any mix of 1-4 languages, including same-script mixes. Order by share of the text, largest first, max 4. Return {"languages":[]} if no clear language. Never translate or answer.`;

function normalizeDetectedLanguages(raw: unknown): DetectedLanguage[] {
  const flattened: unknown[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else {
      flattened.push(value);
    }
  };
  walk(raw);

  const out: DetectedLanguage[] = [];
  const seen = new Set<string>();
  for (const item of flattened) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 40) : '';
    if (!name) continue;
    const nativeRaw = typeof obj.nativeName === 'string' ? obj.nativeName.trim().slice(0, 40) : '';
    const nativeName = nativeRaw || name;
    const nameKey = name.toLowerCase();
    const nativeKey = nativeName.toLowerCase();
    if (seen.has(nameKey) || seen.has(nativeKey)) continue;
    seen.add(nameKey);
    seen.add(nativeKey);
    out.push({ name, nativeName });
    if (out.length >= 4) break;
  }
  return out;
}

async function detectInputLanguages(apiKey: string, text: string): Promise<DetectedLanguage[]> {
  const detectUrl = `https://generativelanguage.googleapis.com/v1beta/models/${DETECT_LANGUAGE_MODEL}:generateContent?key=${apiKey}`;
  const payload = {
    systemInstruction: { parts: [{ text: DETECT_LANGUAGE_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: text.slice(0, 2000) }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0,
      maxOutputTokens: 160,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };

  try {
    const response = await fetch(detectUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(DETECT_LANGUAGE_TIMEOUT_MS),
    });
    if (!response.ok) return [];
    const data = (await response.json()) as any;
    const candidate = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof candidate !== 'string' || !candidate.trim()) return [];
    const cleaned = candidate
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return [];
    }
    const rawList = Array.isArray(parsed) ? parsed : parsed?.languages ?? parsed?.items ?? [];
    return normalizeDetectedLanguages(rawList);
  } catch {
    // Timeout or network error: an empty list lets the frontend use its local
    // bilingual fallback or proceed in auto mode.
    return [];
  }
}

/* ------------------------------------------------------------------ */
/*  Lightweight per-IP rate limiting (abuse / script protection)       */
/* ------------------------------------------------------------------ */

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_MAX_BUCKETS = 5_000;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

// Best-effort in-isolate fixed-window counter. Cloudflare runs many isolates,
// so this is a first line of defense, not a global quota (a global rule can
// additionally be enabled on Cloudflare's edge if traffic ever requires it).
const rateLimitBuckets = new Map<string, RateLimitBucket>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp) return cfIp;
  const forwarded = request.headers.get('X-Forwarded-For');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

function checkRateLimit(
  request: Request
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const ip = getClientIp(request);

  // Opportunistic cleanup so the map never grows without bound.
  if (rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, bucket] of rateLimitBuckets) {
      if (bucket.resetAt <= now) rateLimitBuckets.delete(key);
    }
    if (rateLimitBuckets.size >= RATE_LIMIT_MAX_BUCKETS) {
      rateLimitBuckets.clear();
    }
  }

  const bucket = rateLimitBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

const SAFETY_FINISH_REASONS = [
  'SAFETY',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'RECITATION',
  'IMAGE_SAFETY',
];

function validateRequest(body: Partial<GenerateRequestBody>): string | null {
  const validScenes: SceneType[] = ['rent', 'refund', 'marketplace', 'work'];
  const validTones: ToneType[] = ['polite', 'firm', 'assertive'];

  if (!body.scene || !validScenes.includes(body.scene)) {
    return `Invalid or missing 'scene'. Must be one of: ${validScenes.join(', ')}`;
  }

  if (!body.tone || !validTones.includes(body.tone)) {
    return `Invalid or missing 'tone'. Must be one of: ${validTones.join(', ')}`;
  }

  const hasText = typeof body.text === 'string' && body.text.trim().length > 0;
  const hasImage = typeof body.imageBase64 === 'string' && body.imageBase64.trim().length > 0;

  if (!hasText && !hasImage) {
    return "At least one of 'text' or 'imageBase64' must be provided.";
  }

  return null;
}

function parseBase64Image(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2],
    };
  }
  return {
    mimeType: 'image/jpeg',
    data: dataUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, ''),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({
        status: 'ok',
        models: buildModelChain(env).map((step) => step.model),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/detect-language') {
      try {
        const apiKey = env.GEMINI_API_KEY;
        let body: { text?: unknown };
        try {
          body = (await request.json()) as { text?: unknown };
        } catch {
          return errorResponse('Invalid JSON in request body.', 400, 'BAD_REQUEST');
        }
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text) return jsonResponse({ languages: [] });
        if (!apiKey) return jsonResponse({ languages: [] });
        const languages = await detectInputLanguages(apiKey, text);
        return jsonResponse({ languages });
      } catch {
        return jsonResponse({ languages: [] });
      }
    }

    if (request.method === 'POST' && url.pathname === '/api/generate') {
      // Basic anti-abuse throttle: 20 requests per IP per minute.
      // Prefer Cloudflare's native Rate Limiting binding; fall back to the
      // in-isolate fixed-window counter if the binding is unavailable.
      let rateLimited = false;
      let retryAfterSeconds = 60;
      if (env.RATE_LIMITER) {
        try {
          const result = await env.RATE_LIMITER.limit({ key: getClientIp(request) });
          rateLimited = !result.success;
        } catch {
          const fallback = checkRateLimit(request);
          rateLimited = !fallback.allowed;
          retryAfterSeconds = fallback.retryAfterSeconds;
        }
      } else {
        const fallback = checkRateLimit(request);
        rateLimited = !fallback.allowed;
        retryAfterSeconds = fallback.retryAfterSeconds;
      }
      if (rateLimited) {
        return errorResponse(
          'Too many requests. Please wait a moment and try again.',
          429,
          'RATE_LIMITED',
          undefined,
          { 'Retry-After': String(retryAfterSeconds) }
        );
      }

      try {
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return errorResponse('API Key configuration error on server.', 500, 'CONFIG_ERROR');
        }

        let body: Partial<GenerateRequestBody>;
        try {
          body = (await request.json()) as Partial<GenerateRequestBody>;
        } catch {
          return errorResponse('Invalid JSON in request body.', 400, 'BAD_REQUEST');
        }

        const validationError = validateRequest(body);
        if (validationError) {
          return errorResponse(validationError, 400, 'BAD_REQUEST');
        }

        const scene = body.scene!;
        const tone = body.tone!;
        const text = body.text;
        const imageBase64 = body.imageBase64;
        const history = body.history;
        const replyLanguage =
          typeof body.replyLanguage === 'string' ? body.replyLanguage.trim().slice(0, 40) : 'auto';

        const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 0);
        const hasHistory = Boolean(history && history.length > 0);
        const isFollowUp = body.isFollowUp === true;
        const textLength = typeof text === 'string' ? text.trim().length : 0;
        // Smart dual-tier reasoning: first-round short plain text stays "low" (2-3s);
        // follow-ups, long notes (> 350 chars), or screenshots get "medium" depth.
        const deepThinking = isFollowUp || textLength > 350 || hasImage;
        const thinkingProfile = deepThinking ? 'medium' : 'low';

        const systemPrompt = buildSystemPrompt(scene, tone, hasHistory, replyLanguage);
        const userPrompt = buildUserPrompt(text, hasImage, history, replyLanguage);

        const contentsParts: Array<Record<string, unknown>> = [];

        if (hasImage) {
          const parsedImage = parseBase64Image(imageBase64!);
          contentsParts.push({
            inlineData: {
              mimeType: parsedImage.mimeType,
              data: parsedImage.data,
            },
          });
        }

        contentsParts.push({ text: userPrompt });

        const modelChain = buildModelChain(env);
        let geminiResponse: Response | null = null;
        let usedModel = '';
        let usedThinkingProfile = '';

        outer: for (const step of modelChain) {
          const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${step.model}:generateContent?key=${apiKey}`;
          const payload = buildGeminiPayload(systemPrompt, contentsParts, step.thinkingMode, deepThinking);
          const maxAttempts = step.retryOn503 ? 2 : 1;

          for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
              const response = await fetch(geminiApiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(step.timeoutMs),
              });

              if (response.ok) {
                geminiResponse = response;
                usedModel = step.model;
                usedThinkingProfile =
                  step.thinkingMode === 'level'
                    ? thinkingProfile
                    : step.thinkingMode === 'omit'
                      ? 'omitted'
                      : 'budget-0';
                break outer;
              }

              // Backup model: one quick retry on a transient 503 before moving down the chain.
              if (response.status === 503 && step.retryOn503 && attempt < maxAttempts - 1) {
                await delay(250);
                continue;
              }

              // Capacity / availability / unknown-model failures → try the next model in the chain.
              if (response.status === 503 || response.status === 429 || response.status === 404) {
                break;
              }

              // Any other rejection (e.g. 400/403) is returned to the caller's error handling.
              geminiResponse = response;
              break outer;
            } catch {
              // Timeout or network failure on this model: move to the next candidate.
              break;
            }
          }
        }

        if (!geminiResponse) {
          return errorResponse(
            'The AI service is busy right now. Please try again shortly.',
            503,
            'UPSTREAM_BUSY'
          );
        }

        if (!geminiResponse.ok) {
          if (geminiResponse.status === 429 || geminiResponse.status === 503) {
            return errorResponse(
              'The AI service is busy right now. Please try again shortly.',
              503,
              'UPSTREAM_BUSY'
            );
          }
          if (geminiResponse.status === 400 || geminiResponse.status === 403) {
            // Usually an invalid key or a request rejected by upstream safety checks.
            const upstreamText = await geminiResponse.text().catch(() => '');
            if (/safety|blocked|prohibited|policy/i.test(upstreamText)) {
              return errorResponse(
                'This request was blocked by safety filters.',
                422,
                'SAFETY_BLOCKED'
              );
            }
            return errorResponse('Upstream AI service rejected the request.', 502, 'UPSTREAM_ERROR');
          }
          return errorResponse('Failed to generate response from upstream AI service.', 502, 'UPSTREAM_ERROR');
        }

        const geminiData = (await geminiResponse.json()) as any;

        // Safety / policy blocks reported by the model on the prompt or the candidate.
        const blockReason = geminiData?.promptFeedback?.blockReason;
        const finishReason = geminiData?.candidates?.[0]?.finishReason;
        if (
          (typeof blockReason === 'string' && blockReason.length > 0 && blockReason !== 'BLOCK_REASON_UNSPECIFIED') ||
          (typeof finishReason === 'string' && SAFETY_FINISH_REASONS.includes(finishReason))
        ) {
          return errorResponse(
            'This request was blocked by safety filters.',
            422,
            'SAFETY_BLOCKED'
          );
        }

        const candidateText =
          geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!candidateText) {
          return errorResponse(
            'Empty or unreadable response received from upstream AI service.',
            502,
            'PARSE_ERROR'
          );
        }

        let parsedJson: any;
        try {
          parsedJson = JSON.parse(candidateText);
        } catch {
          const cleanedText = candidateText
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/\s*```$/, '')
            .trim();
          try {
            parsedJson = JSON.parse(cleanedText);
          } catch {
            return errorResponse('Failed to parse AI response as valid JSON.', 502, 'PARSE_ERROR');
          }
        }

        // Tolerate nested-array "options" shapes from some model families.
        if (parsedJson && typeof parsedJson === 'object') {
          parsedJson.options = flattenOptions(parsedJson.options);
        }

        if (
          !parsedJson ||
          typeof parsedJson.summary !== 'string' ||
          !Array.isArray(parsedJson.options) ||
          parsedJson.options.length !== 3
        ) {
          // The model explicitly flagged that the screenshot had no readable message.
          if (parsedJson?.code === 'UNREADABLE_IMAGE') {
            return errorResponse(
              'No readable message text was found in the screenshot.',
              422,
              'UNREADABLE_IMAGE'
            );
          }
          return errorResponse(
            'Upstream AI response structure did not match expected format.',
            502,
            'PARSE_ERROR'
          );
        }

        const validIds = ['A', 'B', 'C'];
        const isValidOptions = parsedJson.options.every(
          (opt: ReplyOption, index: number) =>
            opt &&
            opt.id === validIds[index] &&
            typeof opt.strategy === 'string' &&
            typeof opt.tag === 'string' &&
            typeof opt.reply === 'string' &&
            opt.reply.trim().length > 0
        );

        if (!isValidOptions) {
          return errorResponse(
            'Upstream AI options array is missing required fields.',
            502,
            'PARSE_ERROR'
          );
        }

        const responseBody: GenerateResponseBody = {
          summary: parsedJson.summary,
          options: parsedJson.options as [ReplyOption, ReplyOption, ReplyOption],
        };

        // Non-breaking diagnostics (handy for curl verification of the thinking tier used).
        const successResponse = jsonResponse(responseBody, 200);
        successResponse.headers.set('X-Model-Used', usedModel);
        successResponse.headers.set('X-Thinking-Profile', usedThinkingProfile);
        successResponse.headers.set('X-Thinking-Tier', thinkingProfile);
        return successResponse;
      } catch (err) {
        return errorResponse(
          'An unexpected error occurred while processing the request.',
          500,
          'INTERNAL_ERROR'
        );
      }
    }

    return errorResponse('Not Found', 404, 'NOT_FOUND');
  },
};
