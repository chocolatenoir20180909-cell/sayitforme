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

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}
