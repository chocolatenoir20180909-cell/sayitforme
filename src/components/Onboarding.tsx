import React, { useState, useEffect } from 'react';
import { ShieldCheck, ChevronRight } from 'lucide-react';
import { BotAvatar } from './BotAvatar';

interface OnboardingProps {
  onComplete: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState<number>(1);
  const [typedText, setTypedText] = useState<string>('');
  const fullText = "My landlord is keeping my deposit...";

  // Typewriter effect for step 1
  useEffect(() => {
    if (step === 1) {
      setTypedText('');
      let idx = 0;
      const timer = setInterval(() => {
        if (idx <= fullText.length) {
          setTypedText(fullText.slice(0, idx));
          idx++;
        } else {
          clearInterval(timer);
        }
      }, 40);
      return () => clearInterval(timer);
    }
  }, [step]);

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF6EE] text-[#0F172A] flex flex-col justify-between p-6 max-w-md mx-auto overflow-y-auto">
      {/* Top Header with Skip Button */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <BotAvatar size="sm" />
          <span className="font-extrabold text-sm tracking-wide text-[#0F172A]">SayItForMe</span>
        </div>
        <button
          onClick={onComplete}
          className="text-xs font-extrabold px-3.5 py-2 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FACC15] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
        >
          Skip
        </button>
      </div>

      {/* Main Content Carousel */}
      <div className="my-auto py-6">
        {step === 1 && (
          <div className="space-y-6 animate-fade-up">
            {/* Simulated chat typing */}
            <div className="paper-card p-4">
              <div className="text-xs font-bold text-[#475569] mb-1.5 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C] border border-[#0F172A]"></span>
                Awkward Situation
              </div>
              <div className="font-mono text-sm text-[#0F172A] min-h-[40px]">
                "{typedText}"
                <span className="animate-pulse">|</span>
              </div>
            </div>

            {/* Headline with caramel underline */}
            <div className="space-y-3">
              <h1 className="text-2xl font-extrabold text-[#0F172A] leading-tight">
                Never Freeze Up in <span className="amber-underline text-[#EA580C]">Awkward</span> Talks Again.
              </h1>
              <p className="text-[#475569] text-sm leading-relaxed">
                Turn sticky conflicts into firm, high-EQ negotiation scripts in 3 seconds.
              </p>
            </div>

            {/* Script Contrast Card */}
            <div className="space-y-2.5">
              <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 text-xs text-[#475569] shadow-[2px_2px_0px_#0F172A]">
                <span className="text-[#9A3412] font-extrabold block mb-1">❌ Weak reaction:</span>
                "Oh okay... sorry to bother you then."
              </div>
              <div className="bg-[#D1FAE5] border-2 border-[#0F172A] rounded-xl p-3 text-xs text-[#065F46] font-semibold shadow-[2px_2px_0px_#0F172A]">
                <span className="text-[#065F46] font-extrabold block mb-1">⚡ High-EQ Counter:</span>
                "Per my lease, normal wear-and-tear cleaning can't be deducted. Please send an itemized breakdown and return the full $1,200 by Friday."
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-fade-up">
            {/* Authority Numbers Header */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="paper-card p-4">
                <div className="text-2xl font-extrabold text-[#EA580C]">3 Tactical</div>
                <div className="text-[11px] font-bold text-[#475569] uppercase tracking-wider mt-1">Replies per Prompt</div>
              </div>
              <div className="paper-card p-4">
                <div className="text-2xl font-extrabold text-[#065F46]">0 Cloud</div>
                <div className="text-[11px] font-bold text-[#475569] uppercase tracking-wider mt-1">Storage Guarantee</div>
              </div>
            </div>

            <h2 className="text-xl font-extrabold text-[#0F172A] text-center">
              Master 4 High-Stakes Scenes
            </h2>

            {/* 2x2 Scene Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="paper-card p-3">
                <div className="text-xl mb-1">🏠</div>
                <div className="font-extrabold text-sm text-[#0F172A]">Rent &amp; Deposit</div>
                <div className="text-[11px] text-[#475569] mt-0.5">Rent hikes, repairs &amp; security deposits</div>
              </div>
              <div className="paper-card p-3">
                <div className="text-xl mb-1">💳</div>
                <div className="font-extrabold text-sm text-[#0F172A]">Refund Dispute</div>
                <div className="text-[11px] text-[#475569] mt-0.5">Gyms, flights, SaaS &amp; unfair fees</div>
              </div>
              <div className="paper-card p-3">
                <div className="text-xl mb-1">🛍️</div>
                <div className="font-extrabold text-sm text-[#0F172A]">Marketplace</div>
                <div className="text-[11px] text-[#475569] mt-0.5">Lowballers, flaky buyers &amp; price cuts</div>
              </div>
              <div className="paper-card p-3">
                <div className="text-xl mb-1">💼</div>
                <div className="font-extrabold text-sm text-[#0F172A]">Workplace</div>
                <div className="text-[11px] text-[#475569] mt-0.5">Saying no to overtime &amp; pushbacks</div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-fade-up text-center">
            <div className="w-20 h-20 rounded-2xl bg-[#FACC15] border-2 border-[#0F172A] shadow-[4px_4px_0px_#0F172A] mx-auto flex items-center justify-center">
              <BotAvatar size="lg" />
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl font-extrabold text-[#0F172A] leading-snug">
                Smart, Firm, &amp; Zero Drama. <br />
                <span className="amber-underline text-[#EA580C]">
                  Say It Your Way.
                </span>
              </h2>
              <p className="text-[#475569] text-sm max-w-xs mx-auto leading-relaxed">
                Empower every awkward text with bulletproof wording that protects your boundaries and your wallet.
              </p>
            </div>

            {/* Ephemeral Privacy Banner */}
            <div className="inline-flex items-center gap-2 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-full px-4 py-2 text-xs font-bold text-[#065F46] shadow-[2px_2px_0px_#0F172A]">
              <ShieldCheck className="w-4 h-4 text-[#065F46] shrink-0" />
              <span>No Keyboard Access • 100% Ephemeral</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Step Indicator & Action Button */}
      <div className="space-y-4 pb-2">
        <div className="flex justify-center items-center gap-1.5">
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 1 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#CBD5E1] border border-[#0F172A]/30'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 2 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#CBD5E1] border border-[#0F172A]/30'}`}></span>
          <span className={`h-2 rounded-full transition-all duration-300 ${step === 3 ? 'w-7 bg-[#EA580C] border border-[#0F172A]' : 'w-2 bg-[#CBD5E1] border border-[#0F172A]/30'}`}></span>
        </div>

        <button
          onClick={handleNext}
          className="w-full py-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-base border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none flex items-center justify-center gap-2 transition-all duration-150"
        >
          <span>{step === 3 ? 'Get Started' : 'Continue'}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
