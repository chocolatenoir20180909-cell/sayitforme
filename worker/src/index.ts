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
  FALLBACK_MODEL?: string;
  AI_PROVIDER?: string;
  RATE_LIMITER?: RateLimiterBinding;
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
        model: env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
        fallbackModel: env.FALLBACK_MODEL || 'gemini-3.1-flash-lite-preview',
      });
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

        const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 0);
        const hasHistory = Boolean(history && history.length > 0);

        const systemPrompt = buildSystemPrompt(scene, tone, hasHistory);
        const userPrompt = buildUserPrompt(text, hasImage, history);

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

        const payload = {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: contentsParts,
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.8,
            // Disable deep thinking so plain-text drafting returns in 1-5s instead of 15-30s.
            thinkingConfig: {
              thinkingBudget: 0,
            },
          },
        };

        const modelCandidates = Array.from(
          new Set(
            [
              env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
              env.FALLBACK_MODEL || 'gemini-3.1-flash-lite-preview',
            ].filter(Boolean)
          )
        );

        const GEMINI_ATTEMPT_TIMEOUT_MS = 9000;
        let geminiResponse: Response | null = null;
        for (const model of modelCandidates) {
          const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          try {
            const attempt = await fetch(geminiApiUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(payload),
              // Never let one stalled model block the whole request: abort after 9s
              // and immediately try the fallback model instead.
              signal: AbortSignal.timeout(GEMINI_ATTEMPT_TIMEOUT_MS),
            });
            geminiResponse = attempt;
            if (attempt.ok) break;
            // Retry the next model only on capacity / availability failures.
            if (attempt.status !== 429 && attempt.status !== 503 && attempt.status !== 404) break;
          } catch {
            // Timeout or network failure on this model: switch to the next candidate.
            geminiResponse = null;
            continue;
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

        return jsonResponse(responseBody, 200);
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
