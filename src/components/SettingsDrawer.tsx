import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Settings,
  Sparkles,
  RefreshCw,
  Bookmark,
  Copy,
  Check,
  Trash2,
  FileText,
  ShieldCheck,
  Lock,
  Mail,
  ChevronRight,
  PlayCircle,
  RotateCcw,
  AlertTriangle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import type { SavedScriptItem, SceneType } from '../types';
import { SUPPORT_EMAIL, PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '../config';
import { openExternalUrl } from '../utils/externalLinks';
import type { RestoreStatus } from '../services/purchases';

type RestoreState = 'idle' | 'checking' | RestoreStatus;
type SceneFilter = 'all' | SceneType;

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isSubscribed: boolean;
  freeTriesLeft: number;
  savedScripts: SavedScriptItem[];
  copiedKey: string | null;
  onCopy: (text: string, key: string) => Promise<boolean>;
  onDeleteSaved: (id: string) => void;
  onOpenPaywall: () => void;
  /** Returns 'restored' when Pro is active after the check, 'none' when nothing was found, 'error' on failure. */
  onRestorePurchases: () => Promise<RestoreStatus>;
  onResetLocalData: () => void;
  onReplayOnboarding: () => void;
}

const CARD = 'bg-white border-2 border-[#0F172A] rounded-2xl shadow-[3px_3px_0px_#0F172A]';
const ROW =
  'w-full min-h-[52px] px-4 flex items-center justify-between gap-3 text-sm font-bold text-[#0F172A] hover:bg-[#FEF9C3] transition-colors text-left';

const SCENE_LABEL: Record<SavedScriptItem['scene'], string> = {
  rent: '🏠 Rent',
  refund: '💳 Refund',
  marketplace: '🛍️ Marketplace',
  work: '💼 Work',
};

const SCENE_FILTERS: { key: SceneFilter; label: string }[] = [
  { key: 'all', label: '✳️ All' },
  { key: 'rent', label: '🏠 Rent' },
  { key: 'refund', label: '💳 Refund' },
  { key: 'marketplace', label: '🛍️ Marketplace' },
  { key: 'work', label: '💼 Work' },
];

const SCENE_FILTER_LABEL: Record<SceneFilter, string> = {
  all: 'All',
  rent: 'Rent',
  refund: 'Refund',
  marketplace: 'Marketplace',
  work: 'Work',
};

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  onClose,
  isSubscribed,
  freeTriesLeft,
  savedScripts,
  copiedKey,
  onCopy,
  onDeleteSaved,
  onOpenPaywall,
  onRestorePurchases,
  onResetLocalData,
  onReplayOnboarding,
}) => {
  const [restoreState, setRestoreState] = useState<RestoreState>('idle');
  const [confirmReset, setConfirmReset] = useState(false);
  const [sceneFilter, setSceneFilter] = useState<SceneFilter>('all');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      setRestoreState('idle');
      setSceneFilter('all');
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Close on Escape while open.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRestore = async () => {
    if (restoreState === 'checking') return;
    setRestoreState('checking');
    try {
      const result = await onRestorePurchases();
      setRestoreState(result);
    } catch {
      setRestoreState('error');
    }
  };

  const handleConfirmReset = () => {
    onResetLocalData();
    setConfirmReset(false);
  };

  const visibleScripts =
    sceneFilter === 'all' ? savedScripts : savedScripts.filter((s) => s.scene === sceneFilter);

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close Settings"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-default"
      />

      {/* Drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="relative h-full w-full max-w-[400px] bg-paper border-l-2 border-[#0F172A] shadow-[-5px_0px_0px_#0F172A] flex flex-col animate-slide-in"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 pb-3 border-b-2 border-[#0F172A] bg-paper"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FACC15] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] flex items-center justify-center text-[#0F172A] shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold text-[#0F172A] leading-tight">Settings</div>
              <div className="text-[10px] font-semibold text-[#475569]">
                Local-only preferences · no account needed
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
        >
          {/* Subscription */}
          <section className={`${CARD} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EA580C]" />
                <span className="text-sm font-extrabold text-[#0F172A]">Subscription</span>
              </div>
              {isSubscribed ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-[11px] font-extrabold">
                  <Sparkles className="w-3 h-3" /> PRO Unlimited
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] text-[11px] font-extrabold">
                  {freeTriesLeft} free {freeTriesLeft === 1 ? 'try' : 'tries'} left
                </span>
              )}
            </div>

            <p className="text-xs font-medium text-[#475569] leading-relaxed">
              {isSubscribed
                ? 'Unlimited replies, follow-up rounds, all 4 scenes and all 3 tone levels are unlocked on this device.'
                : 'Free plan includes 2 tries. Pro adds unlimited replies, multi-turn follow-ups and every scene & tone.'}
            </p>

            <div className={`grid gap-2 ${isSubscribed ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {!isSubscribed && (
                <button
                  onClick={onOpenPaywall}
                  className="min-h-[44px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-xs border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>See Pro Plans</span>
                </button>
              )}
              <button
                onClick={handleRestore}
                disabled={restoreState === 'checking'}
                className="min-h-[44px] rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-1.5 disabled:opacity-70"
              >
                {restoreState === 'checking' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>{restoreState === 'checking' ? 'Checking App Store...' : 'Restore Purchases'}</span>
              </button>
            </div>

            {restoreState === 'restored' && (
              <div
                role="status"
                className="flex items-start gap-2 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-xl p-2.5 text-[11px] font-bold text-[#065F46] shadow-[2px_2px_0px_#0F172A] animate-fade-up"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Pro access restored!</span>
              </div>
            )}
            {restoreState === 'none' && (
              <div
                role="status"
                className="flex items-start gap-2 bg-white border-2 border-[#0F172A] rounded-xl p-2.5 text-[11px] font-bold text-[#475569] shadow-[2px_2px_0px_#0F172A] animate-fade-up"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9A3412]" />
                <span>
                  <span className="block">No active subscription found.</span>
                  <span className="block font-medium mt-0.5">
                    If you subscribed on another device, sign in with the same Apple ID and try again.
                  </span>
                </span>
              </div>
            )}
            {restoreState === 'error' && (
              <div
                role="status"
                className="flex items-start gap-2 bg-[#FFEDD5] border-2 border-[#0F172A] rounded-xl p-2.5 text-[11px] font-bold text-[#9A3412] shadow-[2px_2px_0px_#0F172A] animate-fade-up"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Couldn&apos;t restore purchases right now. Please try again.</span>
              </div>
            )}
          </section>

          {/* Saved Scripts */}
          <section className={`${CARD} overflow-hidden`}>
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-paper border-b-2 border-[#0F172A]">
              <span className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
                <Bookmark className="w-3.5 h-3.5 text-[#EA580C]" />
                Saved Scripts
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                {sceneFilter === 'all'
                  ? savedScripts.length
                  : `${visibleScripts.length}/${savedScripts.length}`}
              </span>
            </div>

            {/* Compact scene filter chips, same order and wording as the Saved Scripts page */}
            {savedScripts.length > 0 && (
              <div
                role="group"
                aria-label="Filter saved scripts by scene"
                className="flex gap-1.5 overflow-x-auto px-3 py-2.5 border-b-2 border-[#0F172A]/10 no-scrollbar"
              >
                {SCENE_FILTERS.map((chip) => {
                  const active = sceneFilter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => setSceneFilter(chip.key)}
                      aria-pressed={active}
                      className={`shrink-0 inline-flex items-center px-2.5 min-h-[36px] rounded-full border-2 border-[#0F172A] text-[10px] font-extrabold transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                        active
                          ? 'bg-[#FACC15] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                          : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {savedScripts.length === 0 ? (
              <div className="px-4 py-5 text-center space-y-1">
                <p className="text-xs font-extrabold text-[#0F172A]">No saved scripts yet</p>
                <p className="text-[11px] font-medium text-[#475569] leading-relaxed">
                  Tap Save on any reply card to keep it here for next time.
                </p>
              </div>
            ) : visibleScripts.length === 0 ? (
              <div className="px-4 py-5 text-center space-y-1">
                <p className="text-xs font-extrabold text-[#0F172A]">
                  No {SCENE_FILTER_LABEL[sceneFilter]} scripts yet
                </p>
                <button
                  type="button"
                  onClick={() => setSceneFilter('all')}
                  className="text-[11px] font-extrabold text-[#EA580C] underline underline-offset-2 min-h-[36px] px-2"
                >
                  Show all {savedScripts.length} scripts
                </button>
              </div>
            ) : (
              <div className="max-h-[280px] overflow-y-auto divide-y-2 divide-[#0F172A]/10">
                {visibleScripts.map((item) => {
                  const copyKey = `drawer-${item.id}`;
                  const isCopied = copiedKey === copyKey;
                  return (
                    <div key={item.id} className="p-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-paper border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                          {SCENE_LABEL[item.scene]}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white border-2 border-[#0F172A] text-[10px] font-extrabold text-[#475569]">
                          {item.strategy}
                        </span>
                        {typeof item.savedAmount === 'number' && item.savedAmount > 0 && (
                          <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded-full bg-[#D1FAE5] border-2 border-[#0F172A] text-[10px] font-extrabold text-[#065F46] shrink-0">
                            +${item.savedAmount.toLocaleString()} saved
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-[#0F172A] leading-relaxed line-clamp-3 whitespace-pre-wrap">
                        {item.reply}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onCopy(item.reply, copyKey)}
                          className={`flex-1 min-h-[40px] rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                            isCopied
                              ? 'bg-[#D1FAE5] text-[#065F46] shadow-[2px_2px_0px_#0F172A]'
                              : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15]'
                          }`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{isCopied ? 'Copied ✓' : 'Copy'}</span>
                        </button>
                        <button
                          onClick={() => onDeleteSaved(item.id)}
                          aria-label="Delete saved script"
                          className="min-h-[40px] w-10 rounded-xl bg-white border-2 border-[#0F172A] text-[#475569] shadow-[2px_2px_0px_#0F172A] hover:text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Privacy & Policies */}
          <section className={`${CARD} overflow-hidden`}>
            <div className="px-4 py-3 bg-paper border-b-2 border-[#0F172A] text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
              Privacy &amp; Policies
            </div>
            <div className="px-4 py-3 border-b-2 border-[#0F172A]/10 flex items-start gap-2 text-[11px] font-semibold text-[#475569] leading-relaxed">
              <Lock className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5" />
              <span>
                Screenshots stay on your device, are used only for this reply, and are never saved
                on a server.
              </span>
            </div>
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => openExternalUrl(PRIVACY_POLICY_URL, e)}
              className={ROW}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#065F46]" />
                Privacy Policy
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
            </a>
            <a
              href={TERMS_OF_USE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => openExternalUrl(TERMS_OF_USE_URL, e)}
              className={`${ROW} border-t-2 border-[#0F172A]/10`}
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#EA580C]" />
                Terms of Use (EULA)
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
            </a>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=SayItForMe%20Support`}
              className={`${ROW} border-t-2 border-[#0F172A]/10`}
            >
              <span className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#475569]" />
                Contact Support
              </span>
              <span className="text-[11px] font-semibold text-[#475569] shrink-0">
                {SUPPORT_EMAIL}
              </span>
            </a>
          </section>

          {/* Local Data */}
          <section className={`${CARD} overflow-hidden`}>
            <div className="px-4 py-3 bg-paper border-b-2 border-[#0F172A] text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
              Local Data
            </div>
            <button onClick={onReplayOnboarding} className={ROW}>
              <span className="flex items-center gap-2.5">
                <PlayCircle className="w-4 h-4 text-[#475569]" />
                Replay Onboarding
              </span>
              <ChevronRight className="w-4 h-4 text-[#475569] shrink-0" />
            </button>
            <button
              onClick={() => setConfirmReset(true)}
              className={`${ROW} border-t-2 border-[#0F172A]/10 !text-[#9A3412] hover:!bg-[#FFEDD5]`}
            >
              <span className="flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4 text-[#9A3412]" />
                Reset Local Data
              </span>
              <ChevronRight className="w-4 h-4 text-[#9A3412]/70 shrink-0" />
            </button>

            {confirmReset && (
              <div className="p-4 bg-[#FFEDD5] border-t-2 border-[#0F172A] space-y-3 animate-fade-up">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#9A3412] leading-relaxed">
                    <p className="font-extrabold">Reset all local data?</p>
                    <p className="font-semibold mt-1">
                      This clears your saved scripts, the self-logged savings entries you added,
                      and hidden reports on this device. Your complimentary generation count will
                      remain unchanged. This cannot be undone.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmReset}
                    className="min-h-[44px] rounded-xl bg-[#9A3412] hover:bg-[#7C2D12] border-2 border-[#0F172A] text-xs font-extrabold text-white shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    Yes, Clear Local Data
                  </button>
                </div>
              </div>
            )}
          </section>

          <div className="text-center space-y-1.5 pt-1 pb-2">
            <p className="text-[10px] font-semibold text-[#475569]">
              SayItForMe v1.0.0 · Local-only storage
            </p>
            <p className="text-center text-[10px] leading-relaxed text-[#475569]">
              For communication reference only—not professional, medical, or financial advice. AI
              outputs may contain errors; verify details before sending. Outcomes are not
              guaranteed. Use truthfully.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
