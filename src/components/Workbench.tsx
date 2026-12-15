import React, { useState, useRef } from 'react';
import { SceneType, ToneType } from '../types';
import { BotAvatar } from './BotAvatar';
import { compressImage } from '../utils/imageCompressor';
import { ShieldCheck, Image, Trash2, Send, DollarSign, Bookmark, Sparkles } from 'lucide-react';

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
  isLoading: boolean;
  freeTriesLeft: number;
  isSubscribed: boolean;
  savedTotal: number;
  savedCount: number;
  onOpenTracker: () => void;
  onOpenPaywall: () => void;
  onOpenSaved: () => void;
}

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
  isLoading,
  freeTriesLeft,
  isSubscribed,
  savedTotal,
  savedCount,
  onOpenTracker,
  onOpenPaywall,
  onOpenSaved,
}) => {
  const [compressing, setCompressing] = useState(false);
  const [compressError, setCompressError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sceneConfig: Record<SceneType, { title: string; emoji: string; desc: string }> = {
    rent: { title: 'Rent', emoji: '🏠', desc: 'Rent hikes & deposits' },
    refund: { title: 'Refund', emoji: '💳', desc: 'Gyms, SaaS & flight disputes' },
    marketplace: { title: 'Marketplace', emoji: '🛍️', desc: 'Lowballers & price cuts' },
    work: { title: 'Work', emoji: '💼', desc: 'Overtime & boundaries' },
  };

  const toneConfig: Record<ToneType, { label: string; tag: string; desc: string }> = {
    polite: { label: 'Polite', tag: 'Smooth Icebreaker', desc: 'Diplomatic & warm' },
    firm: { label: 'Firm', tag: 'Calm & Direct', desc: 'Reasonable bottom line' },
    assertive: { label: 'Assertive', tag: 'Uncompromising', desc: 'Strict terms & timeline' },
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    setCompressError(null);

    try {
      const compressedData = await compressImage(file);
      setImageBase64(compressedData);
    } catch (err) {
      setCompressError((err as Error).message || 'Image compression failed.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isInputValid = userInputText.trim().length > 0 || !!imageBase64;

  return (
    <div className="space-y-5 pb-6">
      {/* Top Navbar */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <BotAvatar size="sm" isThinking={isLoading} />
          <span className="font-extrabold text-base tracking-tight text-[#0F172A]">SayItForMe</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Saved $ Tracker Pill */}
          <button
            onClick={onOpenTracker}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#D1FAE5] border-2 border-[#0F172A] text-[#065F46] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
          >
            <DollarSign className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{savedTotal}</span>
          </button>

          {/* Saved Scripts Button */}
          <button
            onClick={onOpenSaved}
            className="relative p-2 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            title="Saved Scripts"
          >
            <Bookmark className="w-4 h-4" />
            {savedCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#EA580C] border border-[#0F172A] text-white font-extrabold text-[10px] flex items-center justify-center">
                {savedCount}
              </span>
            )}
          </button>

          {/* Pro Status / Free Tries Pill */}
          {isSubscribed ? (
            <button
              onClick={onOpenPaywall}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>PRO</span>
            </button>
          ) : (
            <button
              onClick={onOpenPaywall}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-full text-xs font-extrabold border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap ${
                freeTriesLeft > 0 ? 'bg-white text-[#0F172A]' : 'bg-[#FFEDD5] text-[#9A3412] animate-pulse'
              }`}
            >
              <span>{freeTriesLeft} Free</span>
              <span className="text-[#EA580C] font-extrabold">· Upgrade</span>
            </button>
          )}
        </div>
      </div>

      {/* Privacy Trust Bar */}
      <div className="flex items-center justify-center gap-2 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-full py-2 px-4 text-xs font-semibold text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
        <ShieldCheck className="w-4 h-4 text-[#065F46] shrink-0" />
        <span className="truncate">No Keyboard Permissions • Screenshots Never Stored</span>
      </div>

      {/* 2x2 Scene Selector */}
      <div className="space-y-2">
        <label className="block text-xs font-extrabold text-[#475569] uppercase tracking-wider">
          Select Negotiation Scene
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
                <div className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>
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
          Negotiation Tone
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
          <span className="font-extrabold text-[#0F172A]">Paste Message Thread or Context</span>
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
          value={userInputText}
          onChange={(e) => setUserInputText(e.target.value)}
          placeholder="e.g. My landlord said they are taking $800 from my deposit for cleaning fees..."
          className="w-full bg-white border-2 border-[#0F172A] rounded-xl p-3 text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#EA580C] transition-colors resize-none"
        />

        {/* Image Attachment preview / Canvas button */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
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
            {userInputText.length} chars
          </div>
        </div>

        {compressError && (
          <p className="text-xs font-semibold text-[#9A3412] mt-1">{compressError}</p>
        )}
      </div>

      {/* Primary Caramel CTA Button */}
      <button
        onClick={onGenerate}
        disabled={!isInputValid || isLoading || compressing}
        className={`w-full py-4 rounded-xl font-extrabold text-base flex items-center justify-center gap-2 border-2 border-[#0F172A] transition-all duration-150 ${
          isInputValid && !isLoading && !compressing
            ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
            : 'bg-[#E5E0D5] text-[#64748B] border-[#0F172A]/30 shadow-none cursor-not-allowed'
        }`}
      >
        {isLoading ? (
          <>
            <BotAvatar size="sm" isThinking={true} />
            <span>Analyzing Tactics...</span>
          </>
        ) : (
          <>
            <Send className="w-5 h-5" />
            <span>Craft My Response</span>
          </>
        )}
      </button>
    </div>
  );
};
