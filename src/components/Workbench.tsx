import React, { useEffect, useRef, useState } from 'react';
import { InlineNotice, SceneType, ToneType } from '../types';
import { BotAvatar } from './BotAvatar';
import {
  compressImage,
  isSupportedImageFile,
  IMAGE_ERRORS,
} from '../utils/imageCompressor';
import {
  ShieldCheck,
  Image,
  Trash2,
  Send,
  Bookmark,
  Sparkles,
  Settings,
  AlertTriangle,
  X,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface WorkbenchProps {
  scene: SceneType;
  setScene: (scene: SceneType) => void;
  tone: ToneType;
  setTone: (tone: ToneType) => void;
  userInputText: string;
  setUserInputText: (text: string) => void;
  imageBase64: string | undefined;
  setImageBase64: (base64: string | undefined) => void;
  onGenerate: () => void;
  /** Retry the last request without losing the typed text or screenshot. */
  onRetry: () => void;
  isLoading: boolean;
  freeTriesLeft: number;
  isSubscribed: boolean;
  savedTotal: number;
  savedCount: number;
  /** Opens the unified My Log drawer (Savings Log + Saved Scripts). */
  onOpenLog: () => void;
  onOpenPaywall: () => void;
  onOpenSettings: () => void;
  /** Friendly inline notice for validation / network / safety / parse errors. */
  notice: InlineNotice | null;
  onDismissNotice: () => void;
}

const LOADING_MESSAGES = [
  'Reading between the lines...',
  'Weighing your options...',
  'Tightening up the wording...',
  'Adding the finishing touches...',
];

export const Workbench: React.FC<WorkbenchProps> = ({
  scene,
  setScene,
  tone,
  setTone,
  userInputText,
  setUserInputText,
  imageBase64,
  setImageBase64,
  onGenerate,
  onRetry,
  isLoading,
  freeTriesLeft,
  isSubscribed,
  savedTotal,
  savedCount,
  onOpenLog,
  onOpenPaywall,
  onOpenSettings,
  notice,
  onDismissNotice,
}) => {
  const [compressing, setCompressing] = useState(false);
  const [compressError, setCompressError] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rotate the loading copy while a real request is in flight.
  useEffect(() => {
    if (!isLoading) {
      setLoadingStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingStep((step) => (step + 1) % LOADING_MESSAGES.length);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [isLoading]);

  const sceneConfig: Record<SceneType, { title: string; emoji: string; desc: string }> = {
    rent: { title: 'Rent', emoji: '🏠', desc: 'Rent hikes & deposits' },
    refund: { title: 'Refund', emoji: '💳', desc: 'Gyms, subscriptions & fees' },
    marketplace: { title: 'Marketplace', emoji: '🛍️', desc: 'Lowball offers & no-shows' },
    work: { title: 'Work', emoji: '💼', desc: 'Overtime & boundaries' },
  };

  const toneConfig: Record<ToneType, { label: string; tag: string; desc: string }> = {
    polite: { label: 'Polite', tag: 'Warm & Friendly', desc: 'Kind, calm, and open' },
    firm: { label: 'Firm', tag: 'Calm & Direct', desc: 'Clear and reasonable' },
    assertive: { label: 'Assertive', tag: 'Firm & Final', desc: 'Direct, with a bottom line' },
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Intercept non-image files immediately; never touch the decoder.
    if (!isSupportedImageFile(file)) {
      setCompressError(IMAGE_ERRORS.unsupported);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setCompressing(true);
    setCompressError(null);

    try {
      const compressedData = await compressImage(file);
      setImageBase64(compressedData);
      onDismissNotice();
    } catch (err) {
      setCompressError((err as Error)?.message || IMAGE_ERRORS.unreadable);
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isInputValid = userInputText.trim().length > 0 || !!imageBase64;
  const isBusy = isLoading || compressing;

  return (
    <div className="flex flex-col">
      {/* Pinned masthead: 26px top padding = 12px base clearance + 14px extra safe-area clearance */}
      <header
        className="sticky top-0 z-40 -mx-3 sm:-mx-5 px-3 sm:px-5 pb-3 space-y-3 bg-paper"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 26px)' }}
      >
        {/* Top Navbar */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <BotAvatar size="sm" isThinking={isLoading} className="shrink-0" />
            <span className="font-extrabold text-sm min-[400px]:text-[15px] tracking-tight text-[#0F172A] whitespace-nowrap max-[374px]:hidden">
              SayItForMe
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Unified Log pill: bookmark icon + self-logged savings total.
                Opens the My Log drawer with both Savings Log and Saved Scripts. */}
            <button
              onClick={onOpenLog}
              className="flex items-center gap-1 px-1.5 py-1.5 rounded-full bg-[#D1FAE5] border-2 border-[#0F172A] text-[#065F46] text-[11px] font-extrabold shadow-[2px_2px_0px_#0F172A] whitespace-nowrap active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
              title="My Log — savings log & saved scripts"
              aria-label={`Open My Log: $${savedTotal} logged in savings, ${savedCount} saved ${savedCount === 1 ? 'script' : 'scripts'}`}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span>Log: ${savedTotal.toLocaleString()}</span>
            </button>

            {/* Pro Status / Free Replies Pill */}
            {isSubscribed ? (
              <button
                onClick={onOpenPaywall}
                className="flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>PRO</span>
              </button>
            ) : (
              <button
                onClick={onOpenPaywall}
                className={`flex items-center gap-0.5 px-1.5 py-1.5 rounded-full text-[11px] font-extrabold border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap ${
                  freeTriesLeft > 0 ? 'bg-white text-[#0F172A]' : 'bg-[#FFEDD5] text-[#9A3412] animate-pulse'
                }`}
              >
                <span>{freeTriesLeft} Free</span>
                <span className="text-[#EA580C] font-extrabold">· Upgrade</span>
              </button>
            )}

            {/* Settings Gear */}
            <button
              onClick={onOpenSettings}
              aria-label="Open Settings"
              title="Settings"
              className="p-2 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Privacy Trust Bar: single line on 375px, never truncated or wrapped */}
        <div className="flex items-center justify-center gap-1.5 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-full py-2 px-3 text-[11px] sm:text-xs font-semibold text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
          <ShieldCheck className="w-4 h-4 text-[#065F46] shrink-0" />
          <span className="whitespace-nowrap tracking-[-0.015em]">No Keyboard Access • Zero Server Storage</span>
        </div>
      </header>

      <div className="space-y-5 pb-6 pt-2">
        {/* 2x2 Scene Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold text-[#475569] uppercase tracking-wider">
            What&apos;s the situation?
          </label>
        <div className="grid grid-cols-2 gap-2.5">
          {(['rent', 'refund', 'marketplace', 'work'] as SceneType[]).map((key) => {
            const sc = sceneConfig[key];
            const isSelected = scene === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setScene(key)}
                className={`p-3.5 rounded-2xl text-left border-2 border-[#0F172A] transition-all duration-150 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  isSelected
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                    : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                }`}
              >
                <div className="text-xl mb-1">{sc.emoji}</div>
                <div className="font-extrabold text-sm text-[#0F172A]">{sc.title}</div>
                <div className={`text-[11px] leading-snug mt-0.5 ${isSelected ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>
                  {sc.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Tone Selector */}
      <div className="space-y-2">
        <label className="block text-xs font-extrabold text-[#475569] uppercase tracking-wider">
          Pick a tone
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['polite', 'firm', 'assertive'] as ToneType[]).map((tKey) => {
            const t = toneConfig[tKey];
            const isSelected = tone === tKey;
            return (
              <button
                key={tKey}
                type="button"
                onClick={() => setTone(tKey)}
                className={`py-2.5 px-2 rounded-xl text-center border-2 border-[#0F172A] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  isSelected
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                    : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                }`}
              >
                <div className="text-xs font-extrabold">{t.label}</div>
                <div className={`text-[10px] truncate mt-0.5 font-medium ${isSelected ? 'text-[#0F172A]/80' : 'text-[#475569]'}`}>
                  {t.tag}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Input Workbench Container */}
      <div className="paper-card p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#0F172A]">Paste their message or describe the situation</span>
          {userInputText.length > 0 && (
            <button
              onClick={() => setUserInputText('')}
              className="font-bold text-[#475569] hover:text-[#EA580C] underline underline-offset-2 transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {/* Textarea: pure white with ink text */}
        <textarea
          rows={4}
          dir="auto"
          value={userInputText}
          onChange={(e) => {
            setUserInputText(e.target.value);
            if (notice) onDismissNotice();
          }}
          placeholder="Paste chat or type in any language..."
          className="w-full bg-white border-2 border-[#0F172A] rounded-xl p-3 text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#EA580C] transition-colors resize-none"
        />

        {/* Image attachment preview / on-device compression button */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic"
              onChange={handleImageChange}
              className="hidden"
            />

            {imageBase64 ? (
              <div className="relative inline-block">
                <img
                  src={imageBase64}
                  alt="Screenshot thumbnail"
                  className="w-16 h-16 object-cover rounded-xl border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A]"
                />
                <button
                  onClick={() => setImageBase64(undefined)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#EA580C] border border-[#0F172A] text-white flex items-center justify-center shadow"
                  title="Remove image"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white border-2 border-[#0F172A] text-xs font-extrabold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60"
              >
                <Image className="w-4 h-4 text-[#EA580C]" />
                <span>{compressing ? 'Compressing...' : 'Add Screenshot'}</span>
              </button>
            )}
          </div>

          <div className="text-[11px] font-semibold text-[#475569]">
            {userInputText.length} {userInputText.length === 1 ? 'character' : 'characters'}
          </div>
        </div>

        {compressError && (
          <div
            role="alert"
            className="flex items-start gap-2 bg-[#FFEDD5] border-2 border-[#0F172A] rounded-xl p-2.5 shadow-[2px_2px_0px_#0F172A] animate-fade-up"
          >
            <AlertTriangle className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
            <p className="text-[11px] font-semibold text-[#9A3412] leading-relaxed">
              {compressError}
            </p>
          </div>
        )}
      </div>

      {/* Friendly notice above the main button: never consumes a free try */}
      {notice && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-[#FFEDD5] border-2 border-[#0F172A] rounded-xl p-3 shadow-[2px_2px_0px_#0F172A] animate-fade-up"
        >
          <AlertTriangle className="w-4 h-4 text-[#9A3412] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            {notice.kind === 'error' ? (
              <>
                <p className="text-xs font-extrabold text-[#9A3412]">Let&apos;s try that again</p>
                <p className="text-[11px] font-semibold text-[#9A3412] leading-relaxed mt-0.5">
                  {notice.text}
                </p>
                <p className="text-[10px] font-extrabold text-[#065F46] mt-1.5">
                  ✓ No free reply was used.
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={isBusy}
                  className="mt-2 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] disabled:opacity-60 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              </>
            ) : (
              <p className="text-xs font-extrabold text-[#9A3412] leading-relaxed">{notice.text}</p>
            )}
          </div>
          <button
            onClick={onDismissNotice}
            aria-label="Dismiss notice"
            className="w-7 h-7 rounded-full bg-white border-2 border-[#0F172A] text-[#9A3412] flex items-center justify-center shrink-0 active:translate-x-[1px] active:translate-y-[1px] transition-all"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Caramel CTA Button — stays clickable so empty input gets a friendly notice */}
      <div className="space-y-2">
        <button
          onClick={onGenerate}
          disabled={isBusy}
          aria-busy={isLoading}
          className={`w-full py-4 rounded-xl font-extrabold text-base flex items-center justify-center gap-2 border-2 transition-all duration-150 ${
            isBusy
              ? 'bg-[#EA580C] text-white border-[#0F172A] shadow-[3px_3px_0px_#0F172A] cursor-wait'
              : isInputValid
                ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                : 'bg-[#E5E0D5] text-[#64748B] border-[#0F172A]/30 shadow-none'
          }`}
        >
          {isLoading ? (
            <>
              <BotAvatar size="sm" isThinking={true} />
              <span>{LOADING_MESSAGES[loadingStep]}</span>
            </>
          ) : (
            <>
              <Send className="w-5 h-5" />
              <span>Craft My Reply</span>
            </>
          )}
        </button>

        {isLoading && (
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#475569] animate-fade-up">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EA580C]" />
            <span>Usually takes 5–10 seconds · Screenshots stay on your device until you tap send</span>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
