import React from 'react';
import { Languages, X } from 'lucide-react';
import { DetectedLanguage } from '../types';

export interface LanguageModalProps {
  isOpen: boolean;
  /** Languages actually detected in the user's note (2-4). Rendered dynamically, no presets. */
  languages: DetectedLanguage[];
  /** Called with the language the user tapped. */
  onSelect: (language: DetectedLanguage) => void;
  onClose: () => void;
}

export const LanguageModal: React.FC<LanguageModalProps> = ({
  isOpen,
  languages,
  onSelect,
  onClose,
}) => {
  if (!isOpen || languages.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label="Choose your reply language"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-paper border-2 border-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 text-[#0F172A] shadow-[5px_5px_0px_#0F172A] max-h-[90vh] flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FACC15] border-2 border-[#0F172A] flex items-center justify-center text-[#0F172A] shadow-[2px_2px_0px_#0F172A] shrink-0">
              <Languages className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-[#0F172A] text-base leading-tight">
                Choose your reply language
              </h3>
              <p className="text-[11px] font-semibold text-[#57534E] leading-snug mt-0.5">
                Your note mixes {languages.length} languages. Replies A / B / C will be written in
                the one you pick.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close language picker"
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Only the languages found in the user's own sentence — nothing preset */}
        <div className="space-y-2 overflow-y-auto min-h-0">
          {languages.map((lang) => {
            const showEnglishHint = lang.name.toLowerCase() !== lang.nativeName.toLowerCase();
            return (
              <button
                key={`${lang.name}-${lang.nativeName}`}
                type="button"
                dir="auto"
                onClick={() => onSelect(lang)}
                className="w-full min-h-[52px] px-4 py-3 rounded-xl border-2 border-[#0F172A] bg-white hover:bg-[#FEF9C3] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-between gap-3 text-start"
              >
                <span dir="auto" className="text-base font-extrabold text-[#0F172A] truncate">
                  {lang.nativeName}
                </span>
                {showEnglishHint && (
                  <span dir="auto" className="text-[11px] font-semibold text-[#57534E] shrink-0">
                    {lang.name}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
