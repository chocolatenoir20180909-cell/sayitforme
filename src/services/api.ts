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
  'https://sayitforme.pages.dev/api/generate';

const envApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
export const API_BASE_URL = envApiBaseUrl || PRODUCTION_API_BASE_URL;

/** Lightweight language-detection endpoint (same origin, proxied to the Worker by Pages Functions). */
export const DETECT_LANGUAGE_URL = API_BASE_URL.replace(
  /\/api\/generate\/?$/,
  '/api/detect-language'
);

/** Short ceiling for the best-effort language scan so generation is never stalled. */
export const DETECT_LANGUAGE_TIMEOUT_MS = 4500;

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

/* ---- Local fast path: skip the cloud language probe for pure English / pure Chinese ---- */

const LOCAL_EMOJI_OR_MARKS = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;
const LOCAL_TYPOGRAPHIC_PUNCT = /[\u2018\u2019\u201C\u201D\u2026\u2013\u2014]/g;
const LOCAL_HAN_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3007]/;
const LOCAL_HAN_GLOBAL_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3007]/g;
const LOCAL_ASCII_LATIN_RE = /[A-Za-z]/;
const LOCAL_NON_ASCII_RE = /[^\x00-\x7F]/;
/** Han/CJK text may also contain digits and neutral symbols: ¥ $ € £ % . , : ; ! ? ( ) + - / * ' " # & @ */
const LOCAL_CJK_NEUTRAL_RE =
  /^[\s\d\u3001-\u303F\uFF01-\uFF0F\uFF10-\uFF19\uFF1A-\uFF20\uFF3B-\uFF40\uFF5B-\uFF65$¥€£%.,:;!?()+\-*/'"#&@]*$/;

/**
 * High-frequency function words that are strong signals of Spanish / French /
 * German / Italian when they appear as standalone tokens in plain ASCII text.
 * English homographs that are common in normal English (son, was, me, etc.) are
 * deliberately left out, and a few ambiguous ones (per, con, die) still only
 * send the text to the cloud detector — never to a wrong reply language.
 */
const SPANISH_LATIN_STOPWORDS = [
  'el', 'la', 'los', 'las', 'que', 'para', 'por', 'con', 'una', 'pero', 'del', 'es', 'se', 'su', 'sus', 'lo', 'este', 'esta', 'tengo', 'quiero', 'necesito', 'favor', 'gracias', 'hola', 'buenos', 'buenas', 'porque', 'cuando', 'donde', 'muy', 'sin', 'sobre', 'entre', 'hasta', 'desde', 'todo', 'todos', 'como', 'tambien', 'dinero', 'semana', 'trabajar', 'pagar', 'jefe', 'contrato', 'alquiler', 'devolucion', 'precio', 'vendedor', 'comprador',
] as const;

const FRENCH_LATIN_STOPWORDS = [
  'le', 'les', 'des', 'dans', 'pour', 'avec', 'mais', 'est', 'une', 'du', 'au', 'aux', 'ce', 'cette', 'ces', 'je', 'nous', 'vous', 'ils', 'elles', 'pas', 'sur', 'par', 'mon', 'mes', 'ton', 'ta', 'tes', 'sa', 'ses', 'qui', 'quoi', 'tout', 'tous', 'toute', 'faire', 'fait', 'avoir', 'bonjour', 'merci', 'beaucoup', 'votre', 'vos', 'notre', 'nos', 'leur', 'leurs', 'aussi', 'encore', 'alors', 'donc', 'comment', 'pourquoi', 'quand', 'oui', 'tres', 'argent', 'travail', 'semaine', 'proprietaire', 'remboursement', 'vendeur', 'prix',
] as const;

const GERMAN_LATIN_STOPWORDS = [
  'der', 'die', 'das', 'und', 'nicht', 'mit', 'von', 'zu', 'auf', 'im', 'den', 'dem', 'ein', 'eine', 'einen', 'einem', 'einer', 'ist', 'sind', 'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'mein', 'meine', 'dein', 'deine', 'kein', 'keine', 'oder', 'aber', 'wenn', 'dass', 'wie', 'wer', 'bitte', 'danke', 'hallo', 'sehr', 'auch', 'noch', 'schon', 'nur', 'kann', 'mussen', 'wollen', 'mochte', 'geld', 'woche', 'arbeiten', 'zahlen', 'vermieter', 'erstattung', 'verkaeufer', 'preis',
] as const;

const ITALIAN_LATIN_STOPWORDS = [
  'il', 'lo', 'gli', 'un', 'uno', 'di', 'dello', 'della', 'dei', 'degli', 'delle', 'che', 'chi', 'non', 'per', 'tra', 'fra', 'ma', 'sono', 'sei', 'siamo', 'siete', 'ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno', 'questo', 'questa', 'quello', 'quella', 'mio', 'mia', 'tuo', 'tua', 'voglio', 'vorrei', 'bisogno', 'favore', 'grazie', 'ciao', 'buongiorno', 'anche', 'ancora', 'quando', 'dove', 'come', 'tutto', 'tutti', 'molto', 'soldi', 'settimana', 'lavorare', 'pagare', 'padrone', 'rimborso', 'venditore', 'prezzo',
] as const;

const FOREIGN_LATIN_LANGUAGES: ReadonlyArray<{
  language: DetectedLanguage;
  stopwords: ReadonlySet<string>;
}> = [
  { language: { name: 'Spanish', nativeName: 'Español' }, stopwords: new Set(SPANISH_LATIN_STOPWORDS) },
  { language: { name: 'French', nativeName: 'Français' }, stopwords: new Set(FRENCH_LATIN_STOPWORDS) },
  { language: { name: 'German', nativeName: 'Deutsch' }, stopwords: new Set(GERMAN_LATIN_STOPWORDS) },
  { language: { name: 'Italian', nativeName: 'Italiano' }, stopwords: new Set(ITALIAN_LATIN_STOPWORDS) },
];

const NON_ENGLISH_LATIN_STOPWORDS = new Set<string>([
  ...SPANISH_LATIN_STOPWORDS,
  ...FRENCH_LATIN_STOPWORDS,
  ...GERMAN_LATIN_STOPWORDS,
  ...ITALIAN_LATIN_STOPWORDS,
]);

/** Common English function words used as positive evidence for the 0ms English shortcut. */
const ENGLISH_LATIN_STOPWORDS = new Set<string>([
  'the', 'and', 'or', 'but', 'if', 'so', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'onto', 'to', 'with', 'without', 'about', 'after', 'before', 'over', 'under', 'up', 'out', 'off', 'again', 'just', 'not', 'yes', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 'me', 'my', 'mine', 'you', 'your', 'yours', 'he', 'him', 'his', 'she', 'her', 'hers', 'it', 'its', 'we', 'us', 'our', 'they', 'them', 'their', 'this', 'that', 'these', 'those', 'who', 'what', 'when', 'where', 'why', 'how', 'which', 'want', 'wants', 'wanted', 'need', 'needs', 'needed', 'please', 'thanks', 'thank', 'hi', 'hey', 'hello', 'tell', 'said', 'says', 'say', 'ask', 'asked', 'get', 'got', 'make', 'let', 'like', 'know', 'still', 'now', 'then', 'there', 'here', 'also', 'too', 'very', 'much', 'more', 'some', 'any', 'all', 'every', 'both', 'each', 'other', 'only', 'even', 'well', 'back', 'because', 'while', 'until', 'since', 'though', 'although', 'already', 'always', 'never', 'one', 'two', 'three', 'days', 'day', 'week', 'month', 'rent',
]);

/**
 * 0ms single-language shortcut used before the cloud probe:
 * - text made only of basic Latin letters / digits / ASCII English punctuation -> English,
 *   but ONLY when it clearly reads as English (English function words present and no
 *   high-frequency Spanish / French / German / Italian function words). Anything
 *   suspicious returns null and goes to the cloud detector.
 * - text made only of Han characters / Chinese punctuation / digits / neutral symbols -> Chinese
 * Anything else (mixed scripts, accented Latin like Spanish/French/German/Italian, kana, hangul,
 * Arabic, Cyrillic, Thai, etc.) returns null and falls through to the cloud detector.
 */
export function detectLocalSingleLanguage(text: string): DetectedLanguage | null {
  const value = (text || '').trim();
  if (!value) return null;
  const base = value
    .replace(LOCAL_EMOJI_OR_MARKS, '')
    .replace(LOCAL_TYPOGRAPHIC_PUNCT, ' ')
    .trim();
  if (!base) return null;

  if (LOCAL_ASCII_LATIN_RE.test(base) && !LOCAL_NON_ASCII_RE.test(base)) {
    const tokens = base.toLowerCase().match(/[a-z]+/g) || [];
    let englishHits = 0;
    let foreignHits = 0;
    for (const token of tokens) {
      if (NON_ENGLISH_LATIN_STOPWORDS.has(token)) {
        foreignHits += 1;
      } else if (ENGLISH_LATIN_STOPWORDS.has(token)) {
        englishHits += 1;
      }
    }
    // Any high-frequency Spanish / French / German / Italian function word:
    // let the cloud detector analyze the exact mix instead of guessing English.
    if (foreignHits > 0) return null;
    // Only clearly-English text short-circuits; short 1-2 word labels are fine too.
    if (englishHits >= 1 || tokens.length <= 2) {
      return { name: 'English', nativeName: 'English' };
    }
    return null;
  }

  if (LOCAL_HAN_RE.test(base)) {
    const withoutHan = base.replace(LOCAL_HAN_GLOBAL_RE, '');
    if (!LOCAL_ASCII_LATIN_RE.test(withoutHan) && LOCAL_CJK_NEUTRAL_RE.test(withoutHan)) {
      return { name: 'Chinese', nativeName: '中文' };
    }
  }

  return null;
}

/**
 * Local bilingual fallback: if the cloud probe fails, times out, or comes back
 * empty, still recover a mixed English + foreign-language note from the same
 * word-frequency signals (English function words present AND a distinctive
 * Spanish / French / German / Italian function word present). Returns null for
 * text that is not clearly an English + one-foreign-language mix.
 */
function detectLocalBilingualMix(text: string): DetectedLanguage[] | null {
  const value = (text || '').trim();
  if (!value) return null;

  const base = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(LOCAL_EMOJI_OR_MARKS, '')
    .replace(LOCAL_TYPOGRAPHIC_PUNCT, ' ')
    .trim();
  if (!base) return null;

  // Only Latin-script text is eligible; other scripts go straight back to []
  // if the cloud probe failed.
  const letters = base.match(/\p{L}/gu) || [];
  if (letters.length === 0) return null;
  const latinOnly = letters.every((ch) => {
    const cp = ch.codePointAt(0) || 0;
    return (
      (cp >= 0x41 && cp <= 0x5a) ||
      (cp >= 0x61 && cp <= 0x7a) ||
      (cp >= 0xc0 && cp <= 0x24f) ||
      (cp >= 0x1e00 && cp <= 0x1eff)
    );
  });
  if (!latinOnly) return null;

  const tokens = base.toLowerCase().match(/[a-z]+/g) || [];
  if (tokens.length < 2) return null;

  let englishHits = 0;
  for (const token of tokens) {
    if (ENGLISH_LATIN_STOPWORDS.has(token)) englishHits += 1;
  }
  if (englishHits === 0) return null;

  const scored = FOREIGN_LATIN_LANGUAGES.map((entry) => {
    let total = 0;
    let exclusive = 0;
    for (const token of tokens) {
      if (!entry.stopwords.has(token)) continue;
      total += 1;
      const owners = FOREIGN_LATIN_LANGUAGES.filter((other) => other.stopwords.has(token)).length;
      if (owners === 1) exclusive += 1;
    }
    return { language: entry.language, total, exclusive };
  }).filter((entry) => entry.total > 0);

  if (scored.length === 0) return null;
  scored.sort((a, b) => b.exclusive - a.exclusive || b.total - a.total);
  const best = scored[0];
  // Need at least one distinctive word of that language or two shared hits;
  // otherwise don't guess which foreign language it is.
  if (best.exclusive === 0 && best.total < 2) return null;

  const english: DetectedLanguage = { name: 'English', nativeName: 'English' };
  return englishHits >= best.total
    ? [english, best.language]
    : [best.language, english];
}

/**
 * Scans the user's text for every natural language it actually contains (1-4).
 * Backed by a lightweight model on the Worker; never throws. If the cloud probe
 * fails or returns empty, a locally detected English + foreign mix is still
 * returned so the bilingual picker is guaranteed to appear.
 */
export async function detectInputLanguages(text: string): Promise<DetectedLanguage[]> {
  const value = (text || '').trim();
  if (!value) return [];

  // Pure English / pure Chinese never needs the network probe (saves 1.5-3.5s per request).
  const localSingle = detectLocalSingleLanguage(value);
  if (localSingle) return [localSingle];

  const localMix = detectLocalBilingualMix(value);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return localMix || [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DETECT_LANGUAGE_TIMEOUT_MS);
  try {
    const response = await fetch(DETECT_LANGUAGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: value.slice(0, 2000) }),
      signal: controller.signal,
    });
    if (!response.ok) return localMix || [];
    const data = (await response.json()) as { languages?: unknown };
    const detected = normalizeDetectedLanguages(data?.languages);
    if (detected.length >= 2) return detected;
    return localMix && localMix.length > detected.length ? localMix : detected;
  } catch {
    return localMix || [];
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
