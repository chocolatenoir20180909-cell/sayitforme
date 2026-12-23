import {
  GenerateRequestBody,
  GenerateResponseBody,
  ApiErrorResponse,
  ReplyOption,
  DetectedLanguage,
} from '../types';

/**
 * Production backend baked in as a safe default. Vite only exposes variables
 * prefixed with VITE_, so the build env and Codemagic must use exactly
 * VITE_API_BASE_URL (not API_BASE_URL) to override this value.
 */
export const PRODUCTION_API_BASE_URL =
  'https://sayitforme-worker.sayitforme.workers.dev/api/generate';

const envApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
export const API_BASE_URL = envApiBaseUrl || PRODUCTION_API_BASE_URL;

/** Lightweight language-detection endpoint on the same Worker. */
export const DETECT_LANGUAGE_URL = API_BASE_URL.replace(
  /\/api\/generate\/?$/,
  '/api/detect-language'
);

/** Short ceiling for the best-effort language scan so generation is never stalled. */
export const DETECT_LANGUAGE_TIMEOUT_MS = 5000;

/** Hard ceiling for one generation request so a stalled network never spins forever. */
export const REQUEST_TIMEOUT_MS = 30000;

/* ---- Reply language preference (persisted on device) ---- */

export const REPLY_LANGUAGE_STORAGE_KEY = 'sayitforme_reply_language';
export const AUTO_REPLY_LANGUAGE = 'auto';

/** Reads the saved reply-language preference; defaults to "auto" (follow the input language). */
export function loadReplyLanguage(): string {
  try {
    const raw = localStorage.getItem(REPLY_LANGUAGE_STORAGE_KEY);
    if (!raw) return AUTO_REPLY_LANGUAGE;
    const trimmed = raw.trim();
    return trimmed.length > 0 && trimmed.length <= 40 ? trimmed : AUTO_REPLY_LANGUAGE;
  } catch {
    return AUTO_REPLY_LANGUAGE;
  }
}

/** Persists the reply-language preference and returns the normalized value. */
export function saveReplyLanguage(language: string): string {
  const normalized = (language || '').trim().slice(0, 40) || AUTO_REPLY_LANGUAGE;
  try {
    localStorage.setItem(REPLY_LANGUAGE_STORAGE_KEY, normalized);
  } catch {
    // Storage unavailable (private mode / quota): keep working in memory.
  }
  return normalized;
}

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

/**
 * Scans the user's text for every natural language it actually contains (1-4).
 * Backed by a lightweight model on the Worker; never throws. On any failure it
 * returns an empty list so generation can proceed in plain auto mode.
 */
export async function detectInputLanguages(text: string): Promise<DetectedLanguage[]> {
  const value = (text || '').trim();
  if (!value) return [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DETECT_LANGUAGE_TIMEOUT_MS);
  try {
    const response = await fetch(DETECT_LANGUAGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: value.slice(0, 2000) }),
      signal: controller.signal,
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { languages?: unknown };
    return normalizeDetectedLanguages(data?.languages);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Returns the remembered language when it is one of the languages just detected
 * in the user's note, so a repeat mixed-language note skips the picker.
 */
export function matchSavedReplyLanguage(
  saved: string,
  detected: DetectedLanguage[]
): DetectedLanguage | null {
  const key = (saved || '').trim().toLowerCase();
  if (!key || key === AUTO_REPLY_LANGUAGE) return null;
  return (
    detected.find(
      (item) => item.name.toLowerCase() === key || item.nativeName.toLowerCase() === key
    ) || null
  );
}

export const USER_MESSAGES = {
  emptyInput: 'Paste a message or add a screenshot first.',
  offline: "You're offline. Check your connection and try again.",
  timeout: 'That took too long. Check your connection and try again.',
  rateLimited: 'Too many requests in a row. Give it a minute and try again.',
  server: "Our AI coach hit a temporary snag. Tap Try Again—you won't lose a free reply.",
  unreadableImage:
    "We couldn't read the text in that screenshot. Try a sharper crop or paste the message instead.",
  safety:
    'This request was blocked by our safety filter. Try rephrasing it without sensitive or threatening details.',
} as const;

export type ApiErrorKind =
  | 'empty'
  | 'network'
  | 'timeout'
  | 'rate_limit'
  | 'unreadable'
  | 'parse'
  | 'safety'
  | 'server';

/** Backwards-compatible lookup of the calm, user-facing sentence for each error kind. */
export const FRIENDLY_ERRORS: Record<ApiErrorKind, string> = {
  empty: USER_MESSAGES.emptyInput,
  network: USER_MESSAGES.offline,
  timeout: USER_MESSAGES.timeout,
  rate_limit: USER_MESSAGES.rateLimited,
  unreadable: USER_MESSAGES.unreadableImage,
  parse: USER_MESSAGES.server,
  safety: USER_MESSAGES.safety,
  server: USER_MESSAGES.server,
};

export class ApiError extends Error {
  kind: ApiErrorKind;

  constructor(message: string, kind: ApiErrorKind = 'server', public details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
  }
}

/** Strict check that a reply really contains a summary plus three usable A/B/C options. */
export function isValidReplyPayload(data: unknown): data is GenerateResponseBody {
  if (!data || typeof data !== 'object') return false;

  const candidate = data as Partial<GenerateResponseBody>;
  if (typeof candidate.summary !== 'string' || candidate.summary.trim().length === 0) return false;
  if (!Array.isArray(candidate.options) || candidate.options.length !== 3) return false;

  const validIds = ['A', 'B', 'C'];
  const seenIds: string[] = [];

  const allValid = candidate.options.every((option) => {
    if (!option || typeof option !== 'object') return false;
    const opt = option as Partial<ReplyOption>;
    if (typeof opt.id !== 'string' || !validIds.includes(opt.id)) return false;
    seenIds.push(opt.id);
    return (
      typeof opt.strategy === 'string' &&
      opt.strategy.trim().length > 0 &&
      typeof opt.tag === 'string' &&
      typeof opt.reply === 'string' &&
      opt.reply.trim().length > 0
    );
  });

  if (!allValid) return false;
  return Array.from(new Set(seenIds)).sort().join(',') === 'A,B,C';
}

function isUnreadableCode(code: string): boolean {
  return code === 'UNREADABLE_IMAGE' || code === 'LOW_CONFIDENCE' || code === 'UNREADABLE';
}

function classifyHttpError(
  status: number,
  data: ApiErrorResponse | null,
  hasImage: boolean,
  hasText: boolean
): ApiError {
  const code = (data?.code || '').toUpperCase();
  const raw = (data?.error || '').toLowerCase();
  const imageOnly = hasImage && !hasText;

  // 1. Safety / policy block from the model or the edge.
  if (
    code === 'SAFETY_BLOCKED' ||
    status === 451 ||
    /safety|blocked|prohibited|policy|unsafe|violat/.test(raw)
  ) {
    return new ApiError(USER_MESSAGES.safety, 'safety');
  }

  // 2. Screenshot contained no readable message (explicit low-confidence signal).
  if (isUnreadableCode(code)) {
    return new ApiError(USER_MESSAGES.unreadableImage, 'unreadable');
  }

  // 3. Per-IP rate limit on the edge / Worker: every 429 gets the same calm notice.
  if (status === 429 || code === 'RATE_LIMITED') {
    return new ApiError(USER_MESSAGES.rateLimited, 'rate_limit');
  }

  // 4. Unreadable screenshot or malformed AI output.
  if (
    code === 'PARSE_ERROR' ||
    /parse|structure|json|empty response|did not match|invalid strategy|unreadable|too blurry/.test(raw)
  ) {
    if (imageOnly) return new ApiError(USER_MESSAGES.unreadableImage, 'unreadable');
    return new ApiError(USER_MESSAGES.server, 'parse');
  }

  // 5. Edge / upstream failures (500 / 502 / 503) and any other unexpected status.
  return new ApiError(USER_MESSAGES.server, 'server');
}

export async function generateResponse(payload: GenerateRequestBody): Promise<GenerateResponseBody> {
  const hasText = Boolean(payload.text && payload.text.trim().length > 0);
  const hasImage = Boolean(payload.imageBase64 && payload.imageBase64.trim().length > 0);
  const imageOnly = hasImage && !hasText;

  // Client-side validation: must have text or a screenshot. Never reaches the network.
  if (!hasText && !hasImage) {
    throw new ApiError(USER_MESSAGES.emptyInput, 'empty');
  }

  // Fast-fail when the browser already knows the device is offline.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(USER_MESSAGES.offline, 'network');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOut || (err as Error)?.name === 'AbortError') {
        throw new ApiError(USER_MESSAGES.timeout, 'timeout');
      }
      // TypeError: Failed to fetch and every other transport failure never reached the server.
      throw new ApiError(USER_MESSAGES.offline, 'network');
    }

    if (!response.ok) {
      let errorData: ApiErrorResponse | null = null;
      try {
        errorData = (await response.json()) as ApiErrorResponse;
      } catch {
        if (timedOut) throw new ApiError(USER_MESSAGES.timeout, 'timeout');
        errorData = null;
      }
      throw classifyHttpError(response.status, errorData, hasImage, hasText);
    }

    let data: GenerateResponseBody;
    try {
      data = (await response.json()) as GenerateResponseBody;
    } catch {
      if (timedOut) throw new ApiError(USER_MESSAGES.timeout, 'timeout');
      // Corrupted / non-JSON body from the edge.
      throw new ApiError(USER_MESSAGES.server, 'parse');
    }

    // Low-confidence hint from the backend (screenshot had no usable text).
    if ((data as unknown as { lowConfidence?: boolean } | null)?.lowConfidence === true) {
      throw new ApiError(USER_MESSAGES.unreadableImage, 'unreadable');
    }

    // Strict shape validation: a truncated / garbled reply is never shown as a result.
    if (!isValidReplyPayload(data)) {
      throw new ApiError(
        imageOnly ? USER_MESSAGES.unreadableImage : USER_MESSAGES.server,
        imageOnly ? 'unreadable' : 'parse'
      );
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}
