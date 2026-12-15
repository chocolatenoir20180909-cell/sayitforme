import React, { useState } from 'react';
import { X, Plus, DollarSign, TrendingUp, Trash2 } from 'lucide-react';
import { triggerHaptic } from '../utils/imageCompressor';

interface TrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedTotal: number;
  onAddAmount: (amount: number) => void;
  onResetTracker: () => void;
}

export const TrackerModal: React.FC<TrackerModalProps> = ({
  isOpen,
  onClose,
  savedTotal,
  onAddAmount,
  onResetTracker,
}) => {
  const [inputVal, setInputVal] = useState<string>('');

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(inputVal);
    if (!isNaN(num) && num > 0) {
      triggerHaptic();
      onAddAmount(num);
      setInputVal('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-up">
      <div className="bg-[#FAF6EE] border-2 border-[#0F172A] w-full max-w-sm rounded-2xl p-6 text-[#0F172A] relative shadow-[5px_5px_0px_#0F172A] space-y-5">

        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] border-2 border-[#0F172A] flex items-center justify-center text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-[#0F172A] text-base">Saved $ Tracker</h3>
              <p className="text-[11px] font-semibold text-[#475569]">Local Negotiation Winnings</p>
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
          <div className="text-xs font-extrabold text-[#065F46] uppercase tracking-wider">Total Money Retained</div>
          <div className="text-3xl font-extrabold text-[#065F46] mt-1 flex items-center justify-center">
            <DollarSign className="w-7 h-7 stroke-[2.5]" />
            <span>{savedTotal.toLocaleString()}</span>
          </div>
          <p className="text-[11px] font-medium text-[#065F46]/80 mt-1">Saved from rent hikes, refunds &amp; bargains</p>
        </div>

        {/* Manual Add Input */}
        <form onSubmit={handleAdd} className="space-y-3">
          <label className="block text-xs font-extrabold text-[#0F172A]">
            Log New Negotiation Win ($)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569] font-extrabold">$</span>
              <input
                type="number"
                min="1"
                step="any"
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

        {/* Footer info & Reset */}
        <div className="pt-3 border-t-2 border-[#0F172A]/10 flex items-center justify-between text-xs">
          <span className="text-[#475569] text-[11px] font-medium">Stored on local device only</span>
          {savedTotal > 0 && (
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
