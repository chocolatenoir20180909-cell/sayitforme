import { GenerateRequestBody, GenerateResponseBody, ApiErrorResponse } from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://sayitforme-worker.sayitforme.workers.dev/api/generate';

/** Hard ceiling for one generation request so a stalled network never spins forever. */
const REQUEST_TIMEOUT_MS = 30000;

export type ApiErrorKind =
  | 'empty'
  | 'network'
  | 'timeout'
  | 'image'
  | 'parse'
  | 'safety'
  | 'server';

export const FRIENDLY_ERRORS: Record<Exclude<ApiErrorKind, 'empty'>, string> = {
  network: 'You appear to be offline. Check your internet connection and try again.',
  timeout: 'The request took too long and timed out. Please try again.',
  image:
    "We couldn't read that screenshot clearly. Try uploading a sharper, closer crop of the message.",
  parse:
    'The reply came back in an unexpected format. Please try again — the second attempt usually works.',
  safety:
    'This request was blocked by our safety filter. Try rephrasing it without sensitive or threatening details.',
  server: 'The service is having trouble right now. Please try again in a moment.',
};

export class ApiError extends Error {
  kind: ApiErrorKind;

  constructor(message: string, kind: ApiErrorKind = 'server', public details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
  }
}

function classifyHttpError(status: number, data: ApiErrorResponse | null, hasImage: boolean): ApiError {
  const code = data?.code || '';
  const raw = (data?.error || '').toLowerCase();

  // 1. Safety / policy block from the model or the edge.
  if (
    code === 'SAFETY_BLOCKED' ||
    status === 451 ||
    /safety|blocked|prohibited|policy|unsafe|violat/.test(raw)
  ) {
    return new ApiError(FRIENDLY_ERRORS.safety, 'safety');
  }

  // 2. Worker-side abuse protection (per-IP rate limit).
  if (code === 'RATE_LIMITED') {
    return new ApiError('Too many requests in a short time. Please wait a moment and try again.', 'server');
  }

  // 3. Upstream model busy / rate limited.
  if (code === 'UPSTREAM_BUSY' || status === 429 || status === 503) {
    return new ApiError('The coach is handling a lot of requests right now. Please try again in a few seconds.', 'server');
  }

  // 3. Unreadable screenshot or malformed AI output.
  if (
    code === 'PARSE_ERROR' ||
    /parse|structure|json|empty response|did not match|invalid strategy|unreadable|too blurry/.test(raw)
  ) {
    if (hasImage) return new ApiError(FRIENDLY_ERRORS.image, 'image');
    return new ApiError(FRIENDLY_ERRORS.parse, 'parse');
  }

  // 4. Everything else is a transient server-side problem.
  if (status >= 500) return new ApiError(FRIENDLY_ERRORS.server, 'server');

  // 400 validation errors are technical; surface a friendly message, not raw field names.
  if (status === 400) return new ApiError(FRIENDLY_ERRORS.server, 'server');

  return new ApiError(FRIENDLY_ERRORS.server, 'server');
}

export async function generateResponse(payload: GenerateRequestBody): Promise<GenerateResponseBody> {
  const hasImage = Boolean(payload.imageBase64 && payload.imageBase64.trim().length > 0);

  // Client-side validation: must have text or imageBase64. Never reaches the network.
  if (!payload.text?.trim() && !hasImage) {
    throw new ApiError('Please paste the message or attach a screenshot first.', 'empty');
  }

  // Fast-fail when the browser already knows the device is offline.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(FRIENDLY_ERRORS.network, 'network');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
    if ((err as Error)?.name === 'AbortError') {
      throw new ApiError(FRIENDLY_ERRORS.timeout, 'timeout');
    }
    throw new ApiError(FRIENDLY_ERRORS.network, 'network');
  } finally {
    window.clearTimeout(timer);
  }

  if (!response.ok) {
    let errorData: ApiErrorResponse | null = null;
    try {
      errorData = (await response.json()) as ApiErrorResponse;
    } catch {
      errorData = null;
    }
    throw classifyHttpError(response.status, errorData, hasImage);
  }

  let data: GenerateResponseBody;
  try {
    data = (await response.json()) as GenerateResponseBody;
  } catch {
    throw new ApiError(hasImage ? FRIENDLY_ERRORS.image : FRIENDLY_ERRORS.parse, hasImage ? 'image' : 'parse');
  }

  // Validate response shape strictly so a truncated / garbled reply is never shown as a result.
  const validOptions =
    Array.isArray(data?.options) &&
    data.options.length === 3 &&
    data.options.every(
      (opt) =>
        opt &&
        typeof opt.reply === 'string' &&
        opt.reply.trim().length > 0 &&
        typeof opt.strategy === 'string' &&
        typeof opt.tag === 'string' &&
        ['A', 'B', 'C'].includes(opt.id)
    );

  if (typeof data?.summary !== 'string' || !data.summary.trim() || !validOptions) {
    throw new ApiError(hasImage ? FRIENDLY_ERRORS.image : FRIENDLY_ERRORS.parse, hasImage ? 'image' : 'parse');
  }

  return data;
}
