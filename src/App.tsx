import { useState, useEffect, useRef, useMemo } from 'react';
import type { FC, ChangeEvent } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  CheckCircle2,
  Bookmark,
  BookmarkCheck,
  Flag,
  X,
  Send,
  Image as ImageIcon,
  Trash2,
  ShieldCheck,
  Settings,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Star,
  AlertTriangle,
  Lock,
  EyeOff,
  FileText,
  Mail,
  Clock,
  MessageSquare,
  DollarSign,
  Info,
  RefreshCw,
  PlayCircle,
} from 'lucide-react';

import { Onboarding } from './components/Onboarding';
import { Workbench } from './components/Workbench';
import { PaywallModal } from './components/PaywallModal';
import { TrackerModal } from './components/TrackerModal';
import { BotAvatar } from './components/BotAvatar';
import { compressImage, triggerHaptic } from './utils/imageCompressor';
import { generateResponse } from './services/api';
import { generateMockResponse } from './data/mockResponses';
import type {
  ChatMessage,
  GenerateRequestBody,
  GenerateResponseBody,
  ReplyOption,
  SavedScriptItem,
  SceneType,
  StrategyId,
  ToneType,
} from './types';

/* ------------------------------------------------------------------ */
/*  Constants & helpers                                                */
/* ------------------------------------------------------------------ */

const STORAGE_KEYS = {
  INIT: 'sayitforme_initialized',
  USER_STATE: 'sayitforme_user_state',
  SAVED_SCRIPTS: 'sayitforme_saved_scripts',
  TRACKER_STATE: 'sayitforme_tracker_state',
  REPORTED: 'sayitforme_reported_keys',
} as const;

/** Flip to true (or set VITE_USE_REAL_API=true) to try the Cloudflare Worker first. */
const USE_REAL_API = import.meta.env.VITE_USE_REAL_API === 'true';

const SCENE_META: Record<SceneType, { label: string; emoji: string }> = {
  rent: { label: 'Rent', emoji: '🏠' },
  refund: { label: 'Refund', emoji: '💳' },
  marketplace: { label: 'Marketplace', emoji: '🛍️' },
  work: { label: 'Work', emoji: '💼' },
};

const TONE_META: Record<ToneType, { label: string }> = {
  polite: { label: 'Polite' },
  firm: { label: 'Firm' },
  assertive: { label: 'Assertive' },
};

const SCENE_ORDER: SceneType[] = ['rent', 'refund', 'marketplace', 'work'];

const REPORT_REASONS = [
  'Inappropriate tone',
  'Offensive / Aggressive',
  'Inaccurate facts',
  'Other',
] as const;

/* ---- Visual system: warm cream paper x mustard x caramel ---- */
const CARD = 'bg-white border-2 border-[#0F172A] rounded-2xl shadow-[3px_3px_0px_#0F172A]';
const CARD_SM = 'bg-white border-2 border-[#0F172A] rounded-xl shadow-[2px_2px_0px_#0F172A]';
const PRESS = 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all';
const CTA =
  'bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all duration-150';
const INPUT =
  'bg-white text-[#0F172A] placeholder-[#64748B] border-2 border-[#0F172A] focus:border-[#EA580C] focus:outline-none transition-colors';
const HOME_BTN =
  'inline-flex items-center gap-1.5 pl-1 pr-3 min-h-[44px] rounded-xl text-xs font-extrabold text-[#0F172A] bg-white border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all';
const LETTER_BADGE: Record<StrategyId, string> = {
  A: 'bg-[#D1FAE5] text-[#065F46]',
  B: 'bg-[#FEF08A] text-[#854D0E]',
  C: 'bg-[#FFEDD5] text-[#9A3412]',
};

function strategyBadgeClass(strategy: string): string {
  if (strategy === 'The Bridge Builder') return LETTER_BADGE.A;
  if (strategy === 'The Clear Boundary') return LETTER_BADGE.B;
  if (strategy === 'The Short Walk-Away') return LETTER_BADGE.C;
  return 'bg-white text-[#0F172A]';
}

type View = 'onboarding' | 'workbench' | 'results' | 'saved' | 'settings';
type PaywallMode = 'soft' | 'hard';
type PolicyDoc = 'terms' | 'privacy';
type SavedFilter = 'all' | SceneType;

interface UserState {
  freeTriesLeft: number;
  isSubscribed: boolean;
  hasCompletedOnboarding: boolean;
  defaultScene: SceneType;
}

interface TrackerState {
  totalSaved: number;
  negotiations: number;
}

interface ResultRound {
  id: string;
  roundNumber: number;
  userInput: string;
  hadImage: boolean;
  summary: string;
  options: [ReplyOption, ReplyOption, ReplyOption];
  createdAt: number;
  scene: SceneType;
  tone: ToneType;
}

interface ReportTarget {
  key: string;
  roundId: string;
  optionId: StrategyId;
  strategy: string;
  reply: string;
}

interface ToastState {
  id: number;
  text: string;
  kind: 'success' | 'warn' | 'info';
}

interface InitialState {
  user: UserState;
  savedScripts: SavedScriptItem[];
  tracker: TrackerState;
  reportedKeys: string[];
}

const DEFAULT_USER: UserState = {
  freeTriesLeft: 2,
  isSubscribed: false,
  hasCompletedOnboarding: false,
  defaultScene: 'rent',
};

function isScene(value: unknown): value is SceneType {
  return value === 'rent' || value === 'refund' || value === 'marketplace' || value === 'work';
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode / quota). The app still works in memory.
  }
}

let cachedInitialState: InitialState | null = null;

/**
 * First launch starts with a completely clean local state: 0 saved scripts,
 * $0 tracked, 0 logged wins. Nothing is pre-populated, so the Saved $ Tracker
 * only ever reflects amounts the user actually saved or logged.
 * Also migrates older builds that used to seed wins (ids starting with "demo-").
 */
function getInitialState(): InitialState {
  if (cachedInitialState) return cachedInitialState;

  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.INIT);

    if (initialized) {
      const rawUser = readJSON<Partial<UserState>>(STORAGE_KEYS.USER_STATE, {});
      const rawSaved = readJSON<SavedScriptItem[]>(STORAGE_KEYS.SAVED_SCRIPTS, []);
      const rawTracker = readJSON<Partial<TrackerState>>(STORAGE_KEYS.TRACKER_STATE, {});
      const rawReported = readJSON<string[]>(STORAGE_KEYS.REPORTED, []);

      const user: UserState = {
        freeTriesLeft:
          typeof rawUser.freeTriesLeft === 'number' ? Math.max(0, rawUser.freeTriesLeft) : 2,
        isSubscribed: !!rawUser.isSubscribed,
        hasCompletedOnboarding: !!rawUser.hasCompletedOnboarding,
        defaultScene: isScene(rawUser.defaultScene) ? rawUser.defaultScene : 'rent',
      };

      const validSaved = (Array.isArray(rawSaved) ? rawSaved : []).filter(
        (s): s is SavedScriptItem =>
          !!s && typeof s.id === 'string' && typeof s.reply === 'string' && isScene(s.scene)
      );

      // Strip legacy pre-seeded scripts (and their fake tracker totals).
      const legacyItems = validSaved.filter((s) => s.id.startsWith('demo-'));
      const savedScripts = validSaved.filter((s) => !s.id.startsWith('demo-'));
      const legacySavedTotal = legacyItems.reduce(
        (sum, s) => sum + (typeof s.savedAmount === 'number' && s.savedAmount > 0 ? s.savedAmount : 0),
        0
      );

      let totalSaved =
        typeof rawTracker.totalSaved === 'number' && rawTracker.totalSaved >= 0
          ? rawTracker.totalSaved
          : 0;
      let negotiations =
        typeof rawTracker.negotiations === 'number' && rawTracker.negotiations >= 0
          ? rawTracker.negotiations
          : 0;

      if (legacyItems.length > 0) {
        totalSaved = Math.max(0, totalSaved - legacySavedTotal);
        negotiations = Math.max(0, negotiations - legacyItems.length);
      }

      const tracker: TrackerState = { totalSaved, negotiations };

      const reportedKeys = Array.isArray(rawReported)
        ? rawReported.filter((k): k is string => typeof k === 'string')
        : [];

      cachedInitialState = { user, savedScripts, tracker, reportedKeys };
      return cachedInitialState;
    }

    // Very first run: clean slate, no pre-seeded scripts or wins.
    const savedScripts: SavedScriptItem[] = [];
    const user: UserState = { ...DEFAULT_USER };
    const tracker: TrackerState = { totalSaved: 0, negotiations: 0 };

    safeSet(STORAGE_KEYS.INIT, '1');
    safeSet(STORAGE_KEYS.USER_STATE, JSON.stringify(user));
    safeSet(STORAGE_KEYS.SAVED_SCRIPTS, JSON.stringify(savedScripts));
    safeSet(STORAGE_KEYS.TRACKER_STATE, JSON.stringify(tracker));
    safeSet(STORAGE_KEYS.REPORTED, JSON.stringify([]));

    cachedInitialState = { user, savedScripts, tracker, reportedKeys: [] };
    return cachedInitialState;
  } catch {
    cachedInitialState = {
      user: { ...DEFAULT_USER },
      savedScripts: [],
      tracker: { totalSaved: 0, negotiations: 0 },
      reportedKeys: [],
    };
    return cachedInitialState;
  }
}

async function requestStrategies(payload: GenerateRequestBody): Promise<GenerateResponseBody> {
  if (USE_REAL_API) {
    try {
      return await generateResponse(payload);
    } catch (err) {
      console.warn('[SayItForMe] Live API unavailable, using built-in response data.', err);
    }
  }
  return generateMockResponse(payload);
}

function legacyCopy(text: string): boolean {
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.top = '-9999px';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function formatTimestamp(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/*  Small shared presentational components                             */
/* ------------------------------------------------------------------ */

const Disclaimer: FC<{ className?: string }> = ({ className = '' }) => (
  <p className={`text-center text-[10px] leading-relaxed text-[#475569] ${className}`}>
    For communication reference only. Not legal or financial advice.
  </p>
);

const ReportModal: FC<{
  target: ReportTarget;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}> = ({ target, onClose, onSubmit }) => {
  const [reason, setReason] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const canSubmit = reason.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    triggerHaptic();
    const finalReason = note.trim() ? `${reason}: ${note.trim()}` : reason;
    onSubmit(finalReason);
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-up">
      <div className="bg-[#FAF6EE] border-2 border-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 text-[#0F172A] shadow-[5px_5px_0px_#0F172A] space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFEDD5] border-2 border-[#0F172A] flex items-center justify-center text-[#9A3412] shadow-[2px_2px_0px_#0F172A]">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-[#0F172A] text-base">Report this reply</h3>
              <p className="text-[11px] font-semibold text-[#475569]">AI content feedback · hidden locally once submitted</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            aria-label="Close report dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 space-y-1 shadow-[2px_2px_0px_#0F172A]">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569]">
            {target.optionId} · {target.strategy}
          </div>
          <p className="text-xs text-[#0F172A] leading-relaxed max-h-24 overflow-y-auto">{target.reply}</p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-extrabold text-[#0F172A]">What&apos;s wrong with it?</div>
          {REPORT_REASONS.map((item) => {
            const selected = reason === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setReason(item)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left text-sm font-bold flex items-center justify-between border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  selected
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                    : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                }`}
              >
                <span>{item}</span>
                {selected && <Check className="w-4 h-4 text-[#0F172A]" />}
              </button>
            );
          })}
        </div>

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional details (kept on this device only)"
          className={`w-full rounded-xl p-3 text-sm resize-none ${INPUT}`}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-white border-2 border-[#0F172A] text-[#0F172A] font-extrabold text-sm shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={`min-h-[48px] rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
              canSubmit
                ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                : 'bg-[#E5E0D5] text-[#64748B] border-2 border-[#0F172A]/30 cursor-not-allowed'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>Submit &amp; Hide</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const PolicyDocModal: FC<{ doc: PolicyDoc; onClose: () => void }> = ({ doc, onClose }) => (
  <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-up">
    <div className="bg-[#FAF6EE] border-2 border-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[88vh] overflow-y-auto p-5 text-[#0F172A] space-y-4 shadow-[5px_5px_0px_#0F172A]">
      <div className="flex justify-between items-center border-b-2 border-[#0F172A] pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#FACC15] border-2 border-[#0F172A] flex items-center justify-center text-[#0F172A] shadow-[2px_2px_0px_#0F172A]">
            <FileText className="w-4 h-4" />
          </div>
          <h3 className="font-extrabold text-[#0F172A] text-base">
            {doc === 'terms' ? 'Terms of Use (EULA)' : 'Privacy Policy'}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          aria-label="Close policy document"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {doc === 'terms' ? (
        <div className="text-xs text-[#475569] space-y-3 leading-relaxed">
          <p>
            SayItForMe is a communication and negotiation coaching tool that suggests wording for
            everyday situations. Replies are generated suggestions only.
          </p>
          <p className="font-extrabold text-[#0F172A]">
            For communication reference only. Not legal or financial advice.
          </p>
          <p>
            Subscriptions are offered at US$7.99 per month or US$39.99 per year (with a 3-day free
            trial on the annual plan where available). Payment is charged to your Apple ID at
            confirmation of purchase. Subscriptions renew automatically unless auto-renew is turned
            off at least 24 hours before the end of the current period. Manage or cancel anytime in
            your App Store settings.
          </p>
          <p>
            Restore Purchases is available on the paywall and in Settings. You are responsible for
            how you use the suggested wording and for following any rules or agreements that apply
            to your situation.
          </p>
        </div>
      ) : (
        <div className="text-xs text-[#475569] space-y-3 leading-relaxed">
          <div className="flex items-start gap-2 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-xl p-3 text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-bold">Zero cloud storage. No account. No keyboard access.</span>
          </div>
          <p>
            <span className="font-extrabold text-[#0F172A]">Screenshots:</span> images you attach are
            compressed on your device via Canvas (long edge ≤ 1080px, JPEG quality 0.7) and used for
            real-time analysis only. They are never stored on a server.
          </p>
          <p>
            <span className="font-extrabold text-[#0F172A]">Local-only data:</span> saved scripts, your Saved
            $ Tracker totals, report choices and preferences are stored only in this device&apos;s local
            storage (or Capacitor Preferences on iOS). No conversation logs or image files are kept
            in any cloud database.
          </p>
          <p>
            <span className="font-extrabold text-[#0F172A]">Zero friction:</span> no phone number, email, or
            sign-in is required, and no custom keyboard is installed or granted full access.
          </p>
          <p>
            <span className="font-extrabold text-[#0F172A]">Your controls:</span> delete any saved script,
            hide any reply with Report, or clear all local data from Settings at any time.
          </p>
          <p className="font-semibold text-[#0F172A]">
            Questions? Contact support@sayitforme.app
          </p>
        </div>
      )}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/*  App                                                                */
/* ------------------------------------------------------------------ */

export default function App() {
  const initial = getInitialState();

  /* ---- persisted state ---- */
  const [user, setUser] = useState<UserState>(initial.user);
  const [savedScripts, setSavedScripts] = useState<SavedScriptItem[]>(initial.savedScripts);
  const [tracker, setTracker] = useState<TrackerState>(initial.tracker);
  const [reportedKeys, setReportedKeys] = useState<string[]>(initial.reportedKeys);

  useEffect(() => {
    safeSet(STORAGE_KEYS.USER_STATE, JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    safeSet(STORAGE_KEYS.SAVED_SCRIPTS, JSON.stringify(savedScripts));
  }, [savedScripts]);

  useEffect(() => {
    safeSet(STORAGE_KEYS.TRACKER_STATE, JSON.stringify(tracker));
  }, [tracker]);

  useEffect(() => {
    safeSet(STORAGE_KEYS.REPORTED, JSON.stringify(reportedKeys));
  }, [reportedKeys]);

  /* ---- navigation & modals ---- */
  const [view, setView] = useState<View>(() =>
    initial.user.hasCompletedOnboarding ? 'workbench' : 'onboarding'
  );
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallMode, setPaywallMode] = useState<PaywallMode>('soft');
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [policyDoc, setPolicyDoc] = useState<PolicyDoc | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  /* ---- workbench inputs ---- */
  const [scene, setScene] = useState<SceneType>(initial.user.defaultScene);
  const [tone, setTone] = useState<ToneType>('firm');
  const [userInputText, setUserInputText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);

  /* ---- results / follow-up ---- */
  const [rounds, setRounds] = useState<ResultRound[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeReceiptKey, setActiveReceiptKey] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpImage, setFollowUpImage] = useState<string | undefined>(undefined);
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpCompressing, setFollowUpCompressing] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  /* ---- saved scripts filter ---- */
  const [savedFilter, setSavedFilter] = useState<SavedFilter>('all');

  const copyTimer = useRef<number | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const followUpFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (text: string, kind: ToastState['kind'] = 'info') => {
    setToast({ id: Date.now(), text, kind });
  };

  const filteredScripts = useMemo(() => {
    if (savedFilter === 'all') return savedScripts;
    return savedScripts.filter((item) => item.scene === savedFilter);
  }, [savedScripts, savedFilter]);

  const currentRound = rounds.length > 0 ? rounds[rounds.length - 1] : null;
  const displayScene = currentRound?.scene ?? scene;
  const displayTone = currentRound?.tone ?? tone;

  /* ---- handlers: onboarding / paywall ---- */

  const handleOnboardingComplete = () => {
    setUser((prev) => ({ ...prev, hasCompletedOnboarding: true }));
    setView('workbench');
    // Soft paywall right after onboarding; the modal has a clear × to skip.
    setPaywallMode('soft');
    setPaywallOpen(true);
  };

  const handleOpenPaywallSoft = () => {
    setPaywallMode('soft');
    setPaywallOpen(true);
  };

  const handlePaywallClose = () => {
    setPaywallOpen(false);
    if (paywallMode === 'hard') {
      showToast('Upgrade to Pro to keep generating replies.', 'info');
    }
  };

  const handleSubscribeSuccess = () => {
    setUser((prev) => ({ ...prev, isSubscribed: true }));
    setPaywallOpen(false);
    triggerHaptic();
    showToast('Pro unlocked — unlimited tactics and follow-ups.', 'success');
  };

  const handleRestorePurchases = () => {
    setUser((prev) => ({ ...prev, isSubscribed: true }));
    triggerHaptic();
    showToast('Purchases restored — Pro unlocked.', 'success');
  };

  /* ---- handlers: scene ---- */

  const handleSceneChange = (next: SceneType) => {
    setScene(next);
    setUser((prev) => (prev.defaultScene === next ? prev : { ...prev, defaultScene: next }));
  };

  /* ---- handlers: generation ---- */

  const handleGenerate = async () => {
    const trimmed = userInputText.trim();

    if (!trimmed && !imageBase64) {
      showToast('Please paste the message or add a screenshot first.', 'warn');
      return;
    }

    if (!user.isSubscribed && user.freeTriesLeft <= 0) {
      setPaywallMode('hard');
      setPaywallOpen(true);
      return;
    }

    setIsLoading(true);
    try {
      const payload: GenerateRequestBody = {
        text: trimmed || undefined,
        imageBase64,
        scene,
        tone,
      };
      const data = await requestStrategies(payload);

      const round: ResultRound = {
        id: `r-${Date.now()}`,
        roundNumber: 1,
        userInput: trimmed || '[Screenshot of their message]',
        hadImage: !!imageBase64,
        summary: data.summary,
        options: data.options,
        createdAt: Date.now(),
        scene,
        tone,
      };

      setRounds([round]);
      if (!user.isSubscribed) {
        setUser((prev) =>
          prev.isSubscribed
            ? prev
            : { ...prev, freeTriesLeft: Math.max(0, prev.freeTriesLeft - 1) }
        );
      }
      triggerHaptic();
      setActiveReceiptKey(null);
      setCustomAmount('');
      setFollowUpOpen(false);
      setFollowUpText('');
      setFollowUpImage(undefined);
      setFollowUpError(null);
      setCopiedKey(null);
      setView('results');
      window.scrollTo({ top: 0 });
    } catch (err) {
      showToast((err as Error).message || 'Could not craft replies. Please try again.', 'warn');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFollowUp = async () => {
    if (!currentRound) return;
    const trimmed = followUpText.trim();

    if (!trimmed && !followUpImage) {
      showToast('Paste their new reply or add a screenshot first.', 'warn');
      return;
    }

    if (!user.isSubscribed && user.freeTriesLeft <= 0) {
      setPaywallMode('hard');
      setPaywallOpen(true);
      return;
    }

    setFollowUpLoading(true);
    try {
      const history: ChatMessage[] = rounds.flatMap((r) => [
        { role: 'user' as const, content: r.userInput },
        {
          role: 'assistant' as const,
          content: r.options.map((o) => `${o.id}. ${o.strategy}: ${o.reply}`).join('\n'),
        },
      ]);

      const payload: GenerateRequestBody = {
        text: trimmed || 'They replied with a screenshot.',
        imageBase64: followUpImage,
        scene: currentRound.scene,
        tone: currentRound.tone,
        history,
      };

      const data = await requestStrategies(payload);

      const nextRound: ResultRound = {
        id: `r-${Date.now()}`,
        roundNumber: rounds.length + 1,
        userInput: trimmed || '[Screenshot reply]',
        hadImage: !!followUpImage,
        summary: data.summary,
        options: data.options,
        createdAt: Date.now(),
        scene: currentRound.scene,
        tone: currentRound.tone,
      };

      setRounds((prev) => [...prev, nextRound]);
      if (!user.isSubscribed) {
        setUser((prev) =>
          prev.isSubscribed
            ? prev
            : { ...prev, freeTriesLeft: Math.max(0, prev.freeTriesLeft - 1) }
        );
      }
      triggerHaptic();
      setFollowUpText('');
      setFollowUpImage(undefined);
      setFollowUpError(null);
      setActiveReceiptKey(null);
      setCustomAmount('');
      setCopiedKey(null);
      showToast(`Round ${nextRound.roundNumber} tactics ready.`, 'success');
      resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showToast((err as Error).message || 'Could not counter their reply. Please try again.', 'warn');
    } finally {
      setFollowUpLoading(false);
    }
  };

  const handleFollowUpImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFollowUpCompressing(true);
    setFollowUpError(null);
    try {
      const compressed = await compressImage(file);
      setFollowUpImage(compressed);
    } catch (err) {
      setFollowUpError((err as Error).message || 'Image compression failed.');
    } finally {
      setFollowUpCompressing(false);
      if (followUpFileRef.current) followUpFileRef.current.value = '';
    }
  };

  /* ---- handlers: copy / save / tracker / report ---- */

  const handleCopy = async (text: string, key: string) => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      } else {
        ok = legacyCopy(text);
      }
    } catch {
      ok = legacyCopy(text);
    }

    if (!ok) {
      showToast('Copy was blocked by the browser. Long-press the text to copy manually.', 'warn');
      return;
    }

    triggerHaptic();
    setCopiedKey(key);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedKey(null), 1800);
    showToast('Copied to clipboard.', 'success');
  };

  const isReported = (roundId: string, optionId: StrategyId) =>
    reportedKeys.includes(`${roundId}-${optionId}`);

  const handleSaveOption = (round: ResultRound, option: ReplyOption) => {
    const key = `${round.id}-${option.id}`;
    const existing = savedScripts.find((s) => s.id === key);

    if (!existing) {
      const item: SavedScriptItem = {
        id: key,
        timestamp: Date.now(),
        scene: round.scene,
        tone: round.tone,
        strategy: option.strategy,
        tag: option.tag,
        reply: option.reply,
      };
      setSavedScripts((prev) => [item, ...prev]);
      setTracker((prev) => ({ ...prev, negotiations: prev.negotiations + 1 }));
      triggerHaptic();
      showToast('Saved to your local library.', 'success');
    }

    setCustomAmount('');
    setActiveReceiptKey(key);
  };

  const handleLogAmount = (round: ResultRound, option: ReplyOption, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const key = `${round.id}-${option.id}`;
    const existing = savedScripts.find((s) => s.id === key);
    if (!existing) return;

    const previous = existing.savedAmount ?? 0;
    const delta = amount - previous;

    if (delta === 0) {
      setActiveReceiptKey(null);
      showToast(`Already logged as $${amount} saved.`, 'info');
      return;
    }

    setSavedScripts((prev) =>
      prev.map((s) => (s.id === key ? { ...s, savedAmount: amount } : s))
    );
    setTracker((prev) => ({
      ...prev,
      totalSaved: Math.max(0, prev.totalSaved + delta),
    }));
    setActiveReceiptKey(null);
    setCustomAmount('');
    triggerHaptic();
    showToast(`Logged $${amount} to your Saved $ Tracker.`, 'success');
  };

  const handleAddManualAmount = (amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setTracker((prev) => ({
      totalSaved: prev.totalSaved + amount,
      negotiations: prev.negotiations + 1,
    }));
    showToast(`Logged $${amount} saved.`, 'success');
  };

  const handleResetTracker = () => {
    setTracker({ totalSaved: 0, negotiations: 0 });
    setSavedScripts((prev) => prev.map((s) => ({ ...s, savedAmount: undefined })));
    showToast('Saved $ Tracker reset.', 'info');
  };

  const handleReportSubmit = (reason: string) => {
    if (!reportTarget) return;
    setReportedKeys((prev) =>
      prev.includes(reportTarget.key) ? prev : [reportTarget.key, ...prev].slice(0, 200)
    );
    if (activeReceiptKey === reportTarget.key) setActiveReceiptKey(null);
    console.info('[SayItForMe] Local content report:', reportTarget.key, reason);
    setReportTarget(null);
    showToast('Thanks for the report. That reply has been hidden.', 'success');
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScripts((prev) => prev.filter((s) => s.id !== id));
    if (activeReceiptKey === id) setActiveReceiptKey(null);
    showToast('Script removed from your library.', 'info');
  };

  /* ---- handlers: settings ---- */

  const handleClearLocalData = () => {
    const confirmed = window.confirm(
      'Clear all saved scripts, report choices and reset your Saved $ Tracker on this device?'
    );
    if (!confirmed) return;
    setSavedScripts([]);
    setTracker({ totalSaved: 0, negotiations: 0 });
    setReportedKeys([]);
    setActiveReceiptKey(null);
    showToast('Local saved data cleared.', 'info');
  };

  const handleReplayOnboarding = () => {
    setPaywallOpen(false);
    setView('onboarding');
  };

  /* ---- early return: onboarding ---- */

  if (view === 'onboarding') {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  /* ------------------------------------------------------------------ */
  /*  Renderers                                                          */
  /* ------------------------------------------------------------------ */

  const renderWorkbench = () => (
    <>
      <Workbench
        scene={scene}
        setScene={handleSceneChange}
        tone={tone}
        setTone={setTone}
        userInputText={userInputText}
        setUserInputText={setUserInputText}
        imageBase64={imageBase64}
        setImageBase64={setImageBase64}
        onGenerate={handleGenerate}
        isLoading={isLoading}
        freeTriesLeft={user.freeTriesLeft}
        isSubscribed={user.isSubscribed}
        savedTotal={tracker.totalSaved}
        savedCount={savedScripts.length}
        onOpenTracker={() => setTrackerOpen(true)}
        onOpenPaywall={handleOpenPaywallSoft}
        onOpenSaved={() => setView('saved')}
      />

      <div className="mt-auto pt-4 space-y-3">
        <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#475569]">
          <button
            onClick={() => setView('settings')}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg hover:bg-white hover:text-[#0F172A] transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          <span className="text-[#0F172A]/20">·</span>
          <button
            onClick={() => setPolicyDoc('privacy')}
            className="px-2.5 py-2 rounded-lg hover:bg-white hover:text-[#0F172A] transition-colors"
          >
            Privacy
          </button>
          <span className="text-[#0F172A]/20">·</span>
          <button
            onClick={() => setPolicyDoc('terms')}
            className="px-2.5 py-2 rounded-lg hover:bg-white hover:text-[#0F172A] transition-colors"
          >
            Terms
          </button>
        </div>
        <Disclaimer />
      </div>
    </>
  );

  const renderResults = () => {
    if (!currentRound) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-20">
          <BotAvatar size="lg" />
          <p className="text-sm font-semibold text-[#475569]">No replies yet. Paste a message to get started.</p>
          <button
            onClick={() => setView('workbench')}
            className={`px-5 py-3 rounded-xl text-sm ${CTA}`}
          >
            Back to Workbench
          </button>
        </div>
      );
    }

    const visibleOptions = currentRound.options.filter(
      (o) => !isReported(currentRound.id, o.id)
    );
    const earlierRounds = rounds.slice(0, -1);
    const attemptsLeft = user.freeTriesLeft;

    return (
      <div ref={resultsTopRef} className="flex-1 flex flex-col gap-4 pb-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            onClick={() => {
              setView('workbench');
              window.scrollTo({ top: 0 });
            }}
            className={HOME_BTN}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </button>

          <div className="text-center min-w-0">
            <div className="text-sm font-extrabold text-[#0F172A]">Your 3 Tactics</div>
            <div className="text-[10px] font-semibold text-[#475569] truncate">
              {SCENE_META[displayScene].emoji} {SCENE_META[displayScene].label} ·{' '}
              {TONE_META[displayTone].label} tone
            </div>
          </div>

          <button
            onClick={() => setTrackerOpen(true)}
            className="inline-flex items-center gap-1 px-3 min-h-[44px] rounded-full bg-[#D1FAE5] border-2 border-[#0F172A] text-[#065F46] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all shrink-0"
            title="Open Saved $ Tracker"
          >
            <DollarSign className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{tracker.totalSaved}</span>
          </button>
        </div>

        {/* Privacy strip */}
        <div className="flex items-center justify-center gap-2 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-full py-2 px-3 text-[11px] font-semibold text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#065F46] shrink-0" />
          <span className="truncate">Screenshots processed on-device • Never stored in the cloud</span>
        </div>

        {/* Coach summary */}
        <div className={`${CARD} p-4 flex gap-3`}>
          <BotAvatar size="sm" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[#475569]">
              <span className="uppercase tracking-wider">Coach Summary</span>
              {currentRound.roundNumber > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-[#FEF08A] border-2 border-[#0F172A] text-[#854D0E] text-[9px] font-extrabold">
                  Round {currentRound.roundNumber}
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-[#0F172A] leading-relaxed">{currentRound.summary}</p>
            {currentRound.hadImage && (
              <p className="text-[10px] font-semibold text-[#475569] inline-flex items-center gap-1">
                <ImageIcon className="w-3 h-3" /> Screenshot read on-device for this round only
              </p>
            )}
          </div>
        </div>

        {/* Earlier rounds thread */}
        {earlierRounds.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold text-[#475569] uppercase tracking-wider">
              Negotiation Thread
            </div>
            {earlierRounds.map((r) => {
              const roundOptions = r.options.filter((o) => !isReported(r.id, o.id));
              return (
                <details key={r.id} className={`${CARD_SM} p-3 text-xs group`}>
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-2 min-h-[32px]">
                    <span className="font-extrabold text-[#0F172A] truncate">
                      Round {r.roundNumber} · You: “{truncate(r.userInput, 38)}”
                    </span>
                    <ChevronDown className="w-4 h-4 text-[#475569] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-2 space-y-1.5 text-[#475569] leading-relaxed">
                    <p>
                      <span className="font-extrabold text-[#0F172A]">Coach:</span> {r.summary}
                    </p>
                    {roundOptions.map((o) => (
                      <p key={o.id}>
                        <span className={`inline-block px-1.5 py-0.5 rounded-md text-[10px] font-extrabold mr-1 ${LETTER_BADGE[o.id]}`}>
                          {o.id}
                        </span>
                        <span className="font-extrabold text-[#0F172A]">{o.strategy}:</span> {o.reply}
                      </p>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
        )}

        {/* Reply cards */}
        {visibleOptions.length === 0 ? (
          <div className={`${CARD} p-5 text-center space-y-2`}>
            <Flag className="w-5 h-5 text-[#9A3412] mx-auto" />
            <p className="text-sm font-extrabold text-[#0F172A]">All replies for this round were hidden.</p>
            <p className="text-xs font-medium text-[#475569]">
              You can still counter their next message below or start a new prompt.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOptions.map((option) => {
              const key = `${currentRound.id}-${option.id}`;
              const savedItem = savedScripts.find((s) => s.id === key);
              const isSaved = !!savedItem;
              const isRecommended = option.id === 'B';
              const isReceiptOpen = activeReceiptKey === key;
              const parsedCustom = parseFloat(customAmount);
              const customValid = !isNaN(parsedCustom) && parsedCustom > 0;

              return (
                <div key={key} className={`${CARD} p-4 space-y-3 animate-fade-up`}>
                  {/* Card header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border-2 border-[#0F172A] shadow-[1px_1px_0px_#0F172A] flex items-center justify-center font-extrabold text-sm shrink-0 ${LETTER_BADGE[option.id]}`}
                      >
                        {option.id}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-[#0F172A] flex items-center gap-1.5">
                          <span className="truncate">{option.strategy}</span>
                          {isRecommended && (
                            <Star className="w-3.5 h-3.5 fill-[#FACC15] text-[#0F172A] shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-[#475569]">{option.tag}</div>
                      </div>
                    </div>
                    {isRecommended && (
                      <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-full bg-[#EA580C] text-white border-2 border-[#0F172A] shrink-0">
                        Recommended
                      </span>
                    )}
                  </div>

                  {/* Reply text */}
                  <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap">
                    {option.reply}
                  </p>

                  {/* Action bar */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      onClick={() => handleCopy(option.reply, key)}
                      className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                        copiedKey === key
                          ? 'bg-[#D1FAE5] text-[#065F46] shadow-[2px_2px_0px_#0F172A]'
                          : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15]'
                      }`}
                    >
                      {copiedKey === key ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedKey === key ? 'Copied ✓' : 'Copy'}</span>
                    </button>

                    <button
                      onClick={() => handleSaveOption(currentRound, option)}
                      className={`min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                        isSaved
                          ? 'bg-[#FACC15] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                          : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15]'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      onClick={() =>
                        setReportTarget({
                          key,
                          roundId: currentRound.id,
                          optionId: option.id,
                          strategy: option.strategy,
                          reply: option.reply,
                        })
                      }
                      className="min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 bg-white border-2 border-[#0F172A] text-[#475569] shadow-[2px_2px_0px_#0F172A] hover:text-[#9A3412] hover:bg-[#FFEDD5] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report</span>
                    </button>
                  </div>

                  {/* Savings estimate strip (slides open after Save) */}
                  {isReceiptOpen && (
                    <div className="bg-[#FAF6EE] border-2 border-[#0F172A] rounded-xl p-3 space-y-2.5 shadow-[2px_2px_0px_#0F172A] animate-fade-up">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                          <DollarSign className="w-3.5 h-3.5 text-[#EA580C]" />
                          <span>Estimate how much this could save you?</span>
                        </div>
                        {typeof savedItem?.savedAmount === 'number' && (
                          <span className="text-[10px] font-extrabold text-[#065F46] bg-[#D1FAE5] border border-[#0F172A] rounded-md px-1.5 py-0.5 shrink-0">
                            Logged: ${savedItem.savedAmount}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {[50, 100, 200].map((amt) => (
                          <button
                            key={amt}
                            onClick={() => handleLogAmount(currentRound, option, amt)}
                            className="px-3 min-h-[40px] rounded-lg bg-white border-2 border-[#0F172A] text-[#0F172A] shadow-[2px_2px_0px_#0F172A] text-xs font-extrabold hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                          >
                            +${amt}
                          </button>
                        ))}
                        <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                          <div className="relative flex-1">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#475569] text-xs font-extrabold">
                              $
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="any"
                              inputMode="decimal"
                              value={customAmount}
                              onChange={(e) => setCustomAmount(e.target.value)}
                              placeholder="Custom"
                              className={`w-full pl-6 pr-2 py-2 min-h-[40px] rounded-lg text-xs ${INPUT}`}
                            />
                          </div>
                          <button
                            onClick={() => handleLogAmount(currentRound, option, parsedCustom)}
                            disabled={!customValid}
                            className="px-3 min-h-[40px] rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] text-xs font-extrabold disabled:opacity-40 disabled:cursor-not-allowed active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                          >
                            Add
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-[#475569]">
                          Optional — adds to your local Saved $ Tracker.
                        </span>
                        <button
                          onClick={() => {
                            setActiveReceiptKey(null);
                            setCustomAmount('');
                          }}
                          className="text-[11px] font-extrabold text-[#475569] hover:text-[#0F172A] underline underline-offset-2 px-2 py-1.5"
                        >
                          Skip
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Follow-up section */}
        {!followUpOpen ? (
          <div className="space-y-2 pt-1">
            <button
              onClick={() => setFollowUpOpen(true)}
              className={`w-full min-h-[48px] py-3.5 px-4 rounded-xl bg-white border-2 border-[#0F172A] text-[#0F172A] font-extrabold text-sm flex items-center justify-center gap-2 shadow-[3px_3px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all`}
            >
              <MessageSquare className="w-4 h-4 text-[#EA580C]" />
              <span>They replied? Follow up →</span>
            </button>
            <p className="text-center text-[11px] font-semibold text-[#475569]">
              {user.isSubscribed
                ? 'Pro: unlimited follow-up rounds.'
                : attemptsLeft > 0
                  ? `${attemptsLeft} free ${attemptsLeft === 1 ? 'try' : 'tries'} left · each follow-up uses one try.`
                  : 'No free tries left — upgrade to keep countering.'}
            </p>
            <button
              onClick={() => {
                setRounds([]);
                setActiveReceiptKey(null);
                setView('workbench');
                window.scrollTo({ top: 0 });
              }}
              className="w-full min-h-[44px] py-2 rounded-xl text-xs font-bold text-[#475569] underline underline-offset-2 hover:text-[#0F172A] transition-colors"
            >
              Start a new negotiation
            </button>
          </div>
        ) : (
          <div className={`${CARD} p-4 space-y-3 animate-fade-up`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <BotAvatar size="sm" />
                <div>
                  <div className="text-sm font-extrabold text-[#0F172A]">Paste their new reply</div>
                  <div className="text-[11px] font-semibold text-[#475569]">
                    Coach will counter based on Round {currentRound.roundNumber}.
                  </div>
                </div>
              </div>
              <button
                onClick={() => setFollowUpOpen(false)}
                className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                aria-label="Close follow-up box"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={followUpText}
              onChange={(e) => setFollowUpText(e.target.value)}
              placeholder="e.g. Still no. That's my final offer..."
              className={`w-full rounded-xl p-3 text-sm resize-none ${INPUT}`}
            />

            <div className="flex items-center justify-between gap-2">
              <div>
                <input
                  type="file"
                  ref={followUpFileRef}
                  accept="image/*"
                  onChange={handleFollowUpImageChange}
                  className="hidden"
                />
                {followUpImage ? (
                  <div className="relative inline-block">
                    <img
                      src={followUpImage}
                      alt="Follow-up screenshot thumbnail"
                      className="w-16 h-16 object-cover rounded-xl border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A]"
                    />
                    <button
                      onClick={() => setFollowUpImage(undefined)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#EA580C] border border-[#0F172A] text-white flex items-center justify-center shadow"
                      title="Remove image"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => followUpFileRef.current?.click()}
                    disabled={followUpCompressing}
                    className="inline-flex items-center gap-2 px-3 min-h-[44px] rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60"
                  >
                    <ImageIcon className="w-4 h-4 text-[#EA580C]" />
                    <span>{followUpCompressing ? 'Compressing...' : 'Add Screenshot'}</span>
                  </button>
                )}
              </div>
              <span className="text-[10px] font-semibold text-[#475569] inline-flex items-center gap-1 text-right">
                <ShieldCheck className="w-3 h-3 text-[#065F46] shrink-0" />
                <span>Compressed on-device only</span>
              </span>
            </div>

            {followUpError && <p className="text-xs font-semibold text-[#9A3412]">{followUpError}</p>}

            <button
              onClick={handleFollowUp}
              disabled={
                followUpLoading ||
                followUpCompressing ||
                (!followUpText.trim() && !followUpImage)
              }
              className={`w-full min-h-[48px] py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all duration-150 ${
                followUpLoading || followUpCompressing || (!followUpText.trim() && !followUpImage)
                  ? 'bg-[#E5E0D5] text-[#64748B] border-2 border-[#0F172A]/30 cursor-not-allowed'
                  : CTA
              }`}
            >
              {followUpLoading ? (
                <>
                  <BotAvatar size="sm" isThinking={true} />
                  <span>Reading Their Reply...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Counter Their Reply</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-[10px] font-semibold text-[#475569]">
              <span>
                {user.isSubscribed
                  ? 'Pro · unlimited follow-ups'
                  : `${attemptsLeft} free ${attemptsLeft === 1 ? 'try' : 'tries'} left`}
              </span>
              <button
                onClick={() => {
                  setRounds([]);
                  setActiveReceiptKey(null);
                  setView('workbench');
                  window.scrollTo({ top: 0 });
                }}
                className="text-[11px] font-extrabold text-[#475569] underline underline-offset-2 hover:text-[#0F172A] py-1"
              >
                Start over with a new prompt
              </button>
            </div>
          </div>
        )}

        <Disclaimer className="pt-1" />
      </div>
    );
  };

  const renderSaved = () => (
    <div className="flex-1 flex flex-col gap-4 pb-4">
      <div className="flex items-center justify-between gap-2 pt-1">
        <button onClick={() => setView('workbench')} className={HOME_BTN}>
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </button>
        <div className="text-center min-w-0">
          <div className="text-sm font-extrabold text-[#0F172A]">Saved Scripts</div>
          <div className="text-[10px] font-semibold text-[#475569]">Local library · stored on this device</div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A] shrink-0">
          <Bookmark className="w-3.5 h-3.5" />
          <span>{savedScripts.length}</span>
        </span>
      </div>

      {/* Summary banner */}
      <div className={`${CARD} p-4 flex items-center justify-between gap-3`}>
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
            Total Saved · {tracker.negotiations} logged {tracker.negotiations === 1 ? 'win' : 'wins'}
          </div>
          <div className="text-2xl font-extrabold text-[#065F46] mt-0.5">
            ${tracker.totalSaved.toLocaleString()}
          </div>
        </div>
        <button
          onClick={() => setView('workbench')}
          className={`min-h-[44px] px-3.5 rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] ${PRESS}`}
        >
          Draft new reply
        </button>
      </div>

      {/* Scene filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {([
          { key: 'all' as SavedFilter, label: 'All', emoji: '✨' },
          ...SCENE_ORDER.map((s) => ({
            key: s as SavedFilter,
            label: SCENE_META[s].label,
            emoji: SCENE_META[s].emoji,
          })),
        ]).map((chip) => {
          const active = savedFilter === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => setSavedFilter(chip.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full text-xs font-extrabold border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                active
                  ? 'bg-[#FACC15] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                  : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
              }`}
            >
              <span>{chip.emoji}</span>
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>

      {/* Script list */}
      {filteredScripts.length === 0 ? (
        <div className={`${CARD} p-6 text-center space-y-3`}>
          <div className="w-12 h-12 rounded-2xl bg-[#FEF08A] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] mx-auto flex items-center justify-center text-[#854D0E]">
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="text-sm font-extrabold text-[#0F172A]">
            {savedScripts.length === 0 ? 'No saved scripts yet' : 'Nothing in this filter yet'}
          </div>
          <p className="text-xs font-medium text-[#475569] leading-relaxed">
            {savedScripts.length === 0
              ? 'Craft a reply, then tap Save to keep your favorite wording here for next time.'
              : 'Try another scene filter, or switch back to All.'}
          </p>
          <button
            onClick={() => {
              if (savedScripts.length > 0) setSavedFilter('all');
              else setView('workbench');
            }}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs ${CTA}`}
          >
            <span>{savedScripts.length > 0 ? 'Show all scripts' : 'Draft a reply'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredScripts.map((item) => {
            const copyKey = `saved-${item.id}`;
            return (
              <div key={item.id} className={`${CARD} p-4 space-y-2.5`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF6EE] border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                      {SCENE_META[item.scene].emoji} {SCENE_META[item.scene].label}
                    </span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border-2 border-[#0F172A] text-[10px] font-extrabold ${strategyBadgeClass(item.strategy)}`}>
                      {item.strategy}
                    </span>
                  </div>
                  {typeof item.savedAmount === 'number' && item.savedAmount > 0 && (
                    <span className="text-[11px] font-extrabold text-[#065F46] bg-[#D1FAE5] border-2 border-[#0F172A] rounded-full px-2 py-0.5 shrink-0">
                      +${item.savedAmount.toLocaleString()} saved
                    </span>
                  )}
                </div>

                <div className="text-[10px] font-semibold text-[#475569] flex flex-wrap items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatTimestamp(item.timestamp)}</span>
                  <span>·</span>
                  <span>{TONE_META[item.tone].label} tone</span>
                  <span>·</span>
                  <span>{item.tag}</span>
                </div>

                <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap">
                  {item.reply}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleCopy(item.reply, copyKey)}
                    className={`flex-1 min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                      copiedKey === copyKey
                        ? 'bg-[#D1FAE5] text-[#065F46] shadow-[2px_2px_0px_#0F172A]'
                        : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15]'
                    }`}
                  >
                    {copiedKey === copyKey ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedKey === copyKey ? 'Copied ✓' : 'Copy'}</span>
                  </button>
                  <button
                    onClick={() => handleDeleteSaved(item.id)}
                    className="min-h-[44px] w-11 rounded-xl bg-white border-2 border-[#0F172A] text-[#475569] shadow-[2px_2px_0px_#0F172A] hover:text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                    aria-label="Delete saved script"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-center text-[11px] font-semibold text-[#475569] pt-1">
        Total Saved across {savedScripts.length} saved{' '}
        {savedScripts.length === 1 ? 'script' : 'scripts'}:{' '}
        <span className="text-[#065F46] font-extrabold">${tracker.totalSaved.toLocaleString()}</span>
      </div>

      <Disclaimer className="pt-1" />
    </div>
  );

  const renderSettings = () => (
    <div className="flex-1 flex flex-col gap-4 pb-4">
      <div className="flex items-center justify-between gap-2 pt-1">
        <button onClick={() => setView('workbench')} className={HOME_BTN}>
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </button>
        <div className="text-sm font-extrabold text-[#0F172A]">Settings</div>
        <span className="w-[76px]" aria-hidden="true" />
      </div>

      {/* Subscription */}
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#EA580C]" />
            <span className="text-sm font-extrabold text-[#0F172A]">Subscription</span>
          </div>
          {user.isSubscribed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-[11px] font-extrabold">
              <Sparkles className="w-3 h-3" /> PRO Unlimited
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] text-[11px] font-extrabold">
              {user.freeTriesLeft} free {user.freeTriesLeft === 1 ? 'try' : 'tries'} left
            </span>
          )}
        </div>
        <p className="text-xs font-medium text-[#475569] leading-relaxed">
          {user.isSubscribed
            ? 'Unlimited replies, follow-up rounds, all 4 scenes and all 3 tone levels are unlocked on this device.'
            : 'Free plan includes 2 tries. Pro adds unlimited replies, multi-turn follow-ups and every scene & tone.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {!user.isSubscribed && (
            <button
              onClick={handleOpenPaywallSoft}
              className="min-h-[44px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-xs border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>See Pro Plans</span>
            </button>
          )}
          <button
            onClick={handleRestorePurchases}
            className={`min-h-[44px] rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-1.5 ${
              user.isSubscribed ? 'col-span-2' : ''
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Restore Purchases</span>
          </button>
        </div>
      </div>

      {/* Privacy & Data */}
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#065F46]" />
          <span className="text-sm font-extrabold text-[#0F172A]">Privacy &amp; Data</span>
        </div>
        <div className="space-y-2.5 text-xs font-medium text-[#475569] leading-relaxed">
          <div className="flex items-start gap-2">
            <ImageIcon className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5" />
            <span>
              Screenshots are compressed on your device (long edge ≤ 1080px, JPEG 0.7) and used for
              real-time analysis only — never stored on a server.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5" />
            <span>
              Zero cloud database. Saved scripts, tracker totals and preferences stay in this
              device&apos;s local storage.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <EyeOff className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5" />
            <span>
              No keyboard permissions, no custom keyboard, and no account or sign-in required.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Flag className="w-3.5 h-3.5 text-[#9A3412] shrink-0 mt-0.5" />
            <span>
              Every reply card has a Report button — flagged replies are hidden locally right away.
            </span>
          </div>
        </div>
      </div>

      {/* Policies & Support */}
      <div className={`${CARD} overflow-hidden`}>
        <div className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[#475569] bg-[#FAF6EE] border-b-2 border-[#0F172A]">
          Policies &amp; Support
        </div>
        <button
          onClick={() => setPolicyDoc('terms')}
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-bold text-[#0F172A] hover:bg-[#FEF9C3] transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#EA580C]" />
            Terms of Use (EULA)
          </span>
          <ChevronRight className="w-4 h-4 text-[#475569]" />
        </button>
        <button
          onClick={() => setPolicyDoc('privacy')}
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-bold text-[#0F172A] hover:bg-[#FEF9C3] transition-colors border-t-2 border-[#0F172A]/10"
        >
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#065F46]" />
            Privacy Policy
          </span>
          <ChevronRight className="w-4 h-4 text-[#475569]" />
        </button>
        <a
          href="mailto:support@sayitforme.app?subject=SayItForMe%20Support"
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-bold text-[#0F172A] hover:bg-[#FEF9C3] transition-colors border-t-2 border-[#0F172A]/10"
        >
          <span className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-[#475569]" />
            Contact Support
          </span>
          <span className="text-[11px] font-semibold text-[#475569]">support@sayitforme.app</span>
        </a>
      </div>

      {/* Local Data */}
      <div className={`${CARD} overflow-hidden`}>
        <div className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[#475569] bg-[#FAF6EE] border-b-2 border-[#0F172A]">
          Local Data
        </div>
        <button
          onClick={handleReplayOnboarding}
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-bold text-[#0F172A] hover:bg-[#FEF9C3] transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <PlayCircle className="w-4 h-4 text-[#475569]" />
            Replay Onboarding
          </span>
          <ChevronRight className="w-4 h-4 text-[#475569]" />
        </button>
        <button
          onClick={handleClearLocalData}
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-sm font-bold text-[#9A3412] hover:bg-[#FFEDD5] transition-colors border-t-2 border-[#0F172A]/10"
        >
          <span className="flex items-center gap-2.5">
            <Trash2 className="w-4 h-4 text-[#9A3412]" />
            Clear Saved Scripts &amp; Tracker
          </span>
          <ChevronRight className="w-4 h-4 text-[#9A3412]/70" />
        </button>
      </div>

      <p className="text-center text-[10px] font-semibold text-[#475569]">
        SayItForMe v0.1.0 · Local-only storage
      </p>
      <Disclaimer className="pt-1" />
    </div>
  );

  /* ------------------------------------------------------------------ */
  /*  Root render                                                        */
  /* ------------------------------------------------------------------ */

  return (
    <>
      <div className="min-h-screen w-full bg-[#FAF6EE] flex justify-center">
        <div
          className="w-full max-w-md min-h-screen flex flex-col px-4 sm:px-5"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top) + 12px)',
            paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
          }}
        >
          {view === 'workbench' && renderWorkbench()}
          {view === 'results' && renderResults()}
          {view === 'saved' && renderSaved()}
          {view === 'settings' && renderSettings()}
        </div>
      </div>

      {/* Soft paywall after onboarding / hard paywall when free tries are exhausted */}
      <PaywallModal
        isOpen={paywallOpen}
        onClose={handlePaywallClose}
        onSubscribeSuccess={handleSubscribeSuccess}
        freeTriesLeft={user.freeTriesLeft}
      />

      {/* Local Saved $ Tracker */}
      <TrackerModal
        isOpen={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        savedTotal={tracker.totalSaved}
        onAddAmount={handleAddManualAmount}
        onResetTracker={handleResetTracker}
      />

      {/* Apple Guideline 1.2 report flow */}
      {reportTarget && (
        <ReportModal
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onSubmit={handleReportSubmit}
        />
      )}

      {/* Terms / Privacy documents */}
      {policyDoc && <PolicyDocModal doc={policyDoc} onClose={() => setPolicyDoc(null)} />}

      {/* Toast */}
      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[90] w-[92%] max-w-sm pointer-events-none">
          <div
            key={toast.id}
            className={`animate-fade-up rounded-xl px-4 py-3 text-xs font-extrabold flex items-center gap-2 border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] ${
              toast.kind === 'success'
                ? 'bg-[#D1FAE5] text-[#065F46]'
                : toast.kind === 'warn'
                  ? 'bg-[#FFEDD5] text-[#9A3412]'
                  : 'bg-white text-[#0F172A]'
            }`}
            role="status"
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#065F46] shrink-0" />
            ) : toast.kind === 'warn' ? (
              <AlertTriangle className="w-4 h-4 text-[#9A3412] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[#EA580C] shrink-0" />
            )}
            <span className="leading-relaxed">{toast.text}</span>
          </div>
        </div>
      )}
    </>
  );
}
