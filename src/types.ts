export type SceneType = 'rent' | 'refund' | 'marketplace' | 'work';

export type ToneType = 'polite' | 'firm' | 'assertive';

export type StrategyId = 'A' | 'B' | 'C';

export type StrategyName =
  | 'The Bridge Builder'
  | 'The Clear Boundary'
  | 'The Short Walk-Away';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateRequestBody {
  imageBase64?: string; // Data URL or base64 string from client
  text?: string;        // Text conversation or screenshot context
  scene: SceneType;     // rent | refund | marketplace | work
  tone: ToneType;       // polite | firm | assertive
  replyLanguage?: string; // 'auto' (follow input language) or a chosen language name such as 'English' / 'Chinese' / 'Italiano'
  history?: ChatMessage[]; // Optional prior negotiation turns
  isFollowUp?: boolean; // true on multi-turn follow-ups (deep reasoning budget), false on the first round
}

export interface ReplyOption {
  id: StrategyId;
  strategy: StrategyName;
  tag: string;
  reply: string;
}

export interface GenerateResponseBody {
  summary: string;
  options: [ReplyOption, ReplyOption, ReplyOption];
}

/** One natural language found in the user's input by the lightweight detector. */
export interface DetectedLanguage {
  /** Common English name, e.g. "Persian" — sent to the backend as replyLanguage. */
  name: string;
  /** The language's own name in its own script, e.g. "فارسی" — shown on the button. */
  nativeName: string;
}

/** Inline message shown above the main actions. Validation = local hint, error = request failed. */
export type NoticeKind = 'validation' | 'error';

export interface InlineNotice {
  text: string;
  kind: NoticeKind;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}

export interface SavedScriptItem {
  id: string;
  timestamp: number;
  scene: SceneType;
  tone: ToneType;
  strategy: StrategyName;
  tag: string;
  reply: string;
  savedAmount?: number;
}

/** One row in the local savings ledger. Script rows link back via scriptId. */
export interface SavingsLedgerEntry {
  id: string;
  timestamp: number;
  scene: SceneType;
  amount: number;
  source: 'script' | 'manual';
  scriptId?: string;
}
