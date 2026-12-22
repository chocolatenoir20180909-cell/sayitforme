import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  DollarSign,
  TrendingUp,
  Trash2,
  Clock,
  Bookmark,
  Copy,
  Check,
  ChevronRight,
} from 'lucide-react';
import { triggerHaptic } from '../utils/imageCompressor';
import type { SavedScriptItem, SceneType, SavingsLedgerEntry } from '../types';

export type LogTab = 'savings' | 'scripts';
export type SavedSceneFilter = 'all' | SceneType;

interface LogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: LogTab;
  /** Open the workbench from the Saved Scripts empty state / banner button. */
  onDraftNew: () => void;
  /* ---- Savings Log (self-logged ledger) ---- */
  savedTotal: number;
  /** Self-logged wins count shown on the Saved Scripts summary for the All filter. */
  loggedWins: number;
  defaultScene: SceneType;
  ledger: SavingsLedgerEntry[];
  onAddAmount: (amount: number, scene: SceneType) => void;
  onDeleteEntry: (entry: SavingsLedgerEntry) => void;
  onResetTracker: () => void;
  /* ---- Saved Scripts (4-scene local library) ---- */
  savedScripts: SavedScriptItem[];
  copiedKey: string | null;
  onCopy: (text: string, key: string) => Promise<boolean>;
  onDeleteSaved: (id: string) => void;
}

const SCENE_ORDER: SceneType[] = ['rent', 'refund', 'marketplace', 'work'];

const SCENE_CHIP: Record<SceneType, { label: string; emoji: string }> = {
  rent: { label: 'Rent', emoji: '🏠' },
  refund: { label: 'Refund', emoji: '💳' },
  marketplace: { label: 'Marketplace', emoji: '🛍️' },
  work: { label: 'Work', emoji: '💼' },
};

const TONE_LABEL: Record<SavedScriptItem['tone'], string> = {
  polite: 'Polite',
  firm: 'Firm',
  assertive: 'Assertive',
};

const LETTER_BADGE: Record<string, string> = {
  'The Bridge Builder': 'bg-[#D1FAE5] text-[#065F46]',
  'The Clear Boundary': 'bg-[#FEF08A] text-[#854D0E]',
  'The Short Walk-Away': 'bg-[#FFEDD5] text-[#9A3412]',
};

const CARD = 'bg-white border-2 border-[#0F172A] rounded-2xl shadow-[3px_3px_0px_#0F172A]';
const PRESS = 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all';

function formatDate(ts: number): string {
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

export const LogDrawer: React.FC<LogDrawerProps> = ({
  isOpen,
  onClose,
  initialTab,
  onDraftNew,
  savedTotal,
  loggedWins,
  defaultScene,
  ledger,
  onAddAmount,
  onDeleteEntry,
  onResetTracker,
  savedScripts,
  copiedKey,
  onCopy,
  onDeleteSaved,
}) => {
  const [tab, setTab] = useState<LogTab>(initialTab);
  const [inputVal, setInputVal] = useState<string>('');
  const [entryScene, setEntryScene] = useState<SceneType>(defaultScene);
  const [sceneFilter, setSceneFilter] = useState<SavedSceneFilter>('all');

  // Every open starts on the tab the pill asked for, with a clean filter state.
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setEntryScene(defaultScene);
      setSceneFilter('all');
      setInputVal('');
    }
  }, [isOpen, initialTab, defaultScene]);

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

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(inputVal);
    if (!isNaN(num) && num > 0) {
      triggerHaptic();
      onAddAmount(num, entryScene);
      setInputVal('');
    }
  };

  const filteredScripts =
    sceneFilter === 'all' ? savedScripts : savedScripts.filter((s) => s.scene === sceneFilter);

  // Top & bottom totals follow the active scene filter; All shows the global total.
  const isFiltered = sceneFilter !== 'all';
  const loggedFiltered = filteredScripts.filter(
    (s) => typeof s.savedAmount === 'number' && s.savedAmount > 0
  );
  const filteredSubtotal = loggedFiltered.reduce((sum, s) => sum + (s.savedAmount ?? 0), 0);
  const filterLabel = isFiltered ? SCENE_CHIP[sceneFilter as SceneType].label : 'Self-Logged Savings';
  const totals = {
    label: filterLabel,
    amount: isFiltered ? filteredSubtotal : savedTotal,
    wins: isFiltered ? loggedFiltered.length : loggedWins,
    scriptCount: filteredScripts.length,
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close My Log"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-default"
      />

      {/* Drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="My Log"
        className="relative h-full w-full max-w-[400px] bg-paper border-l-2 border-[#0F172A] shadow-[-5px_0px_0px_#0F172A] flex flex-col animate-slide-in"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 pb-3 border-b-2 border-[#0F172A] bg-paper shrink-0"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] flex items-center justify-center text-[#065F46] shrink-0">
              <Bookmark className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold text-[#0F172A] leading-tight">My Log</div>
              <div className="text-[10px] font-semibold text-[#475569]">
                Savings ledger &amp; saved scripts · on this device
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close My Log"
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified tabs: Savings Log + Saved Scripts */}
        <div className="px-4 pt-3 pb-1 shrink-0">
          <div
            role="tablist"
            aria-label="My Log sections"
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white border-2 border-[#0F172A] p-1.5 shadow-[2px_2px_0px_#0F172A]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'savings'}
              onClick={() => setTab('savings')}
              className={`min-h-[44px] rounded-xl px-2 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                tab === 'savings'
                  ? 'bg-[#FACC15] text-[#0F172A] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                  : 'border-2 border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>My Savings Log</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'scripts'}
              onClick={() => setTab('scripts')}
              className={`min-h-[44px] rounded-xl px-2 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                tab === 'scripts'
                  ? 'bg-[#FACC15] text-[#0F172A] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                  : 'border-2 border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>Saved Scripts</span>
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-extrabold border ${
                  tab === 'scripts'
                    ? 'bg-white border-[#0F172A] text-[#0F172A]'
                    : 'bg-paper border-[#0F172A]/40 text-[#475569]'
                }`}
              >
                {savedScripts.length}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div
          className="flex-1 overflow-y-auto px-4 pt-3 space-y-4"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
        >
          {tab === 'savings' ? (
            <div role="tabpanel" aria-label="My Savings Log" className="space-y-4">
              {/* Current Total Banner */}
              <div className="bg-[#D1FAE5] border-2 border-[#0F172A] rounded-2xl p-4 text-center shadow-[3px_3px_0px_#0F172A]">
                <div className="text-xs font-extrabold text-[#065F46] uppercase tracking-wider">
                  Total You Logged
                </div>
                <div className="text-3xl font-extrabold text-[#065F46] mt-1 flex items-center justify-center">
                  <DollarSign className="w-7 h-7 stroke-[3]" />
                  <span>{savedTotal.toLocaleString()}</span>
                </div>
                <p className="text-[11px] font-medium text-[#065F46]/80 mt-1">
                  Personal record you entered yourself — not verified savings
                </p>
              </div>

              {/* Manual Add Input */}
              <form onSubmit={handleAdd} className={`${CARD} p-4 space-y-3`}>
                <label className="block text-xs font-extrabold text-[#0F172A]">
                  Log What You Saved ($)
                </label>

                {/* Scene for this ledger row */}
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scene for this win">
                  {SCENE_ORDER.map((s) => {
                    const active = entryScene === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setEntryScene(s)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-full border-2 border-[#0F172A] text-[11px] font-extrabold transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                          active
                            ? 'bg-[#FACC15] text-[#0F172A] shadow-[2px_2px_0px_#0F172A]'
                            : 'bg-white text-[#475569] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                        }`}
                      >
                        <span>{SCENE_CHIP[s].emoji}</span>
                        <span>{SCENE_CHIP[s].label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569] font-extrabold">
                      $
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      inputMode="decimal"
                      placeholder="e.g. 150"
                      value={inputVal}
                      onChange={(e) => setInputVal(e.target.value)}
                      className="w-full pl-7 pr-3 py-2.5 min-h-[44px] rounded-xl bg-white border-2 border-[#0F172A] text-[#0F172A] placeholder-[#64748B] text-sm focus:outline-none focus:border-[#EA580C] transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!inputVal || parseFloat(inputVal) <= 0}
                    className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-sm border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Log</span>
                  </button>
                </div>
              </form>

              {/* Savings ledger: every logged win, newest first */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#0F172A]">Savings Ledger</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                    {ledger.length} {ledger.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <p className="text-[10px] font-medium text-[#475569] leading-relaxed">
                  Every row was logged by you. Removing a row subtracts it from your total.
                </p>

                {ledger.length === 0 ? (
                  <p className="text-[11px] font-medium text-[#475569] leading-relaxed bg-white border-2 border-dashed border-[#0F172A]/40 rounded-xl px-3 py-3 text-center">
                    No wins logged yet. Log one above, or tap an estimate after saving a reply.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {ledger.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 bg-white border-2 border-[#0F172A] rounded-xl px-2.5 py-2 shadow-[2px_2px_0px_#0F172A]"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-paper border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                              {SCENE_CHIP[entry.scene].emoji} {SCENE_CHIP[entry.scene].label}
                            </span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-white border border-[#0F172A] text-[9px] font-extrabold uppercase tracking-wide text-[#475569]">
                              {entry.source === 'manual' ? 'Manual' : 'From script'}
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold text-[#475569] mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{formatDate(entry.timestamp)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-extrabold text-[#065F46]">
                            +${entry.amount.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic();
                              onDeleteEntry(entry);
                            }}
                            aria-label={`Remove $${entry.amount} ledger entry`}
                            className="min-w-[40px] min-h-[40px] rounded-lg bg-white border-2 border-[#0F172A] text-[#475569] shadow-[2px_2px_0px_#0F172A] hover:text-[#9A3412] hover:bg-[#FFEDD5] flex items-center justify-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Footer info & Reset */}
              <div className="pt-3 border-t-2 border-[#0F172A]/10 flex items-center justify-between text-xs">
                <span className="text-[#475569] text-[11px] font-medium">Stored on local device only</span>
                {(savedTotal > 0 || ledger.length > 0) && (
                  <button
                    onClick={onResetTracker}
                    className="text-[#9A3412] hover:text-[#C2410C] text-[11px] font-bold flex items-center gap-1 min-h-[40px] px-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div role="tabpanel" aria-label="Saved Scripts" className="space-y-4">
              {/* Summary banner — follows the active scene filter; All shows the global total */}
              <div className={`${CARD} p-4 flex items-center justify-between gap-3`}>
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
                    {isFiltered ? `${totals.label} Subtotal` : 'Self-Logged Savings'} · {totals.wins}{' '}
                    {totals.wins === 1 ? 'win' : 'wins'} logged
                  </div>
                  <div className="text-2xl font-extrabold text-[#065F46] mt-0.5">
                    ${totals.amount.toLocaleString()}
                  </div>
                  {isFiltered && (
                    <div className="text-[10px] font-semibold text-[#475569] mt-1 leading-relaxed">
                      {totals.scriptCount} saved {totals.scriptCount === 1 ? 'script' : 'scripts'} in{' '}
                      {totals.label} · All scenes: ${savedTotal.toLocaleString()}
                    </div>
                  )}
                  <div className="text-[10px] font-semibold text-[#57534E] mt-1 leading-relaxed">
                    Amounts you entered yourself · personal record, not verified savings
                  </div>
                </div>
                <button
                  onClick={onDraftNew}
                  className={`min-h-[44px] px-3.5 rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] shrink-0 ${PRESS}`}
                >
                  Draft new reply
                </button>
              </div>

              {/* Scene filter chips: full-bleed horizontal scroll, content-aligned at rest */}
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
                {(
                  [
                    { key: 'all' as SavedSceneFilter, label: 'All', emoji: '✨' },
                    ...SCENE_ORDER.map((s) => ({
                      key: s as SavedSceneFilter,
                      label: SCENE_CHIP[s].label,
                      emoji: SCENE_CHIP[s].emoji,
                    })),
                  ]
                ).map((chip) => {
                  const active = sceneFilter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      onClick={() => setSceneFilter(chip.key)}
                      aria-pressed={active}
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
                {/* Trailing spacer: Safari ignores padding-right inside horizontal scrollers */}
                <span aria-hidden="true" className="shrink-0 w-4" />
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
                      if (savedScripts.length > 0) setSceneFilter('all');
                      else onDraftNew();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-extrabold bg-[#EA580C] hover:bg-[#C2410C] text-white border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    <span>{savedScripts.length > 0 ? 'Show all scripts' : 'Draft a reply'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredScripts.map((item) => {
                    const copyKey = `log-${item.id}`;
                    const isCopied = copiedKey === copyKey;
                    return (
                      <div key={item.id} className={`${CARD} p-4 space-y-2.5`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-paper border-2 border-[#0F172A] text-[10px] font-extrabold text-[#0F172A]">
                              {SCENE_CHIP[item.scene].emoji} {SCENE_CHIP[item.scene].label}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border-2 border-[#0F172A] text-[10px] font-extrabold ${
                                LETTER_BADGE[item.strategy] ?? 'bg-white text-[#0F172A]'
                              }`}
                            >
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
                          <span>{formatDate(item.timestamp)}</span>
                          <span>·</span>
                          <span>{TONE_LABEL[item.tone]} tone</span>
                          <span>·</span>
                          <span>{item.tag}</span>
                        </div>

                        <p dir="auto" className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap">
                          {item.reply}
                        </p>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => onCopy(item.reply, copyKey)}
                            className={`flex-1 min-h-[44px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                              isCopied
                                ? 'bg-[#D1FAE5] text-[#065F46] shadow-[2px_2px_0px_#0F172A]'
                                : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15]'
                            }`}
                          >
                            {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            <span>{isCopied ? 'Copied ✓' : 'Copy'}</span>
                          </button>
                          <button
                            onClick={() => onDeleteSaved(item.id)}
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

              <div className="text-center text-[11px] font-semibold text-[#475569] pt-1 leading-relaxed">
                {isFiltered ? (
                  <>
                    {totals.label} subtotal across {totals.scriptCount} saved{' '}
                    {totals.scriptCount === 1 ? 'script' : 'scripts'}:{' '}
                    <span className="text-[#065F46] font-extrabold">
                      ${totals.amount.toLocaleString()}
                    </span>
                  </>
                ) : (
                  <>
                    Self-logged savings across {savedScripts.length} saved{' '}
                    {savedScripts.length === 1 ? 'script' : 'scripts'}:{' '}
                    <span className="text-[#065F46] font-extrabold">
                      ${savedTotal.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
