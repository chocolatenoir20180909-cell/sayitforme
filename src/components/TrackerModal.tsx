import React, { useEffect, useState } from 'react';
import { X, Plus, DollarSign, TrendingUp, Trash2, Clock } from 'lucide-react';
import { triggerHaptic } from '../utils/imageCompressor';
import type { SceneType, SavingsLedgerEntry } from '../types';

interface TrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedTotal: number;
  defaultScene: SceneType;
  ledger: SavingsLedgerEntry[];
  onAddAmount: (amount: number, scene: SceneType) => void;
  onDeleteEntry: (entry: SavingsLedgerEntry) => void;
  onResetTracker: () => void;
}

const SCENE_ORDER: SceneType[] = ['rent', 'refund', 'marketplace', 'work'];

const SCENE_CHIP: Record<SceneType, { label: string; emoji: string }> = {
  rent: { label: 'Rent', emoji: '🏠' },
  refund: { label: 'Refund', emoji: '💳' },
  marketplace: { label: 'Marketplace', emoji: '🛍️' },
  work: { label: 'Work', emoji: '💼' },
};

function formatLedgerDate(ts: number): string {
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

export const TrackerModal: React.FC<TrackerModalProps> = ({
  isOpen,
  onClose,
  savedTotal,
  defaultScene,
  ledger,
  onAddAmount,
  onDeleteEntry,
  onResetTracker,
}) => {
  const [inputVal, setInputVal] = useState<string>('');
  const [entryScene, setEntryScene] = useState<SceneType>(defaultScene);

  useEffect(() => {
    if (isOpen) setEntryScene(defaultScene);
  }, [isOpen, defaultScene]);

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

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-up">
      <div
        className="bg-paper border-2 border-[#0F172A] w-full max-w-sm rounded-2xl p-5 text-[#0F172A] relative shadow-[5px_5px_0px_#0F172A] space-y-4 max-h-[92vh] overflow-y-auto"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
        }}
      >

        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] border-2 border-[#0F172A] flex items-center justify-center text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-[#0F172A] text-base">My Savings Log</h3>
              <p className="text-[11px] font-semibold text-[#475569]">Self-recorded · stored on this device</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            aria-label="Close tracker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current Total Banner */}
        <div className="bg-[#D1FAE5] border-2 border-[#0F172A] rounded-xl p-4 text-center shadow-[3px_3px_0px_#0F172A]">
          <div className="text-xs font-extrabold text-[#065F46] uppercase tracking-wider">Total You Logged</div>
          <div className="text-3xl font-extrabold text-[#065F46] mt-1 flex items-center justify-center">
            <DollarSign className="w-7 h-7 stroke-[3]" />
            <span>{savedTotal.toLocaleString()}</span>
          </div>
          <p className="text-[11px] font-medium text-[#065F46]/80 mt-1">
            Personal record you entered yourself — not verified savings
          </p>
        </div>

        {/* Manual Add Input */}
        <form onSubmit={handleAdd} className="space-y-3">
          <label className="block text-xs font-extrabold text-[#0F172A]">
            Log a Negotiation Win You Noticed ($)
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
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569] font-extrabold">$</span>
              <input
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                placeholder="e.g. 150"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-white border-2 border-[#0F172A] text-[#0F172A] placeholder-[#64748B] text-sm focus:outline-none focus:border-[#EA580C] transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={!inputVal || parseFloat(inputVal) <= 0}
              className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-sm border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 transition-all"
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
            <ul className="space-y-1.5 max-h-[176px] overflow-y-auto pr-0.5">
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
                      <span>{formatLedgerDate(entry.timestamp)}</span>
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
              className="text-[#9A3412] hover:text-[#C2410C] text-[11px] font-bold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
