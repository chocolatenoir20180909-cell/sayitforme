import React, { useState } from 'react';
import { X, Check, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../utils/imageCompressor';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubscribeSuccess: () => void;
  freeTriesLeft: number;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  onSubscribeSuccess,
  freeTriesLeft,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const [showPolicyDoc, setShowPolicyDoc] = useState<'terms' | 'privacy' | null>(null);

  if (!isOpen) return null;

  const handleSubscribe = () => {
    triggerHaptic();
    onSubscribeSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-up">
      <div className="bg-[#FAF6EE] border-2 border-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-6 text-[#0F172A] relative shadow-[6px_6px_0px_#0F172A]">

        {/* Top Header with Close Button */}
        <div className="flex justify-between items-center mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>SayItForMe Pro</span>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            aria-label="Close Paywall"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Title */}
        <div className="text-center space-y-2 mb-6">
          <h2 className="text-2xl font-extrabold text-[#0F172A] leading-tight">
            Unlock Your <span className="amber-underline text-[#EA580C]">Negotiation</span> Superpower
          </h2>
          <p className="text-xs text-[#475569]">
            {freeTriesLeft > 0
              ? `You have ${freeTriesLeft} complimentary generation${freeTriesLeft === 1 ? '' : 's'} left — or unlock unlimited access with a 3-day free trial.`
              : 'You have 0 complimentary generations left — or unlock unlimited access with a 3-day free trial.'}
          </p>
        </div>

        {/* 4 Value Checkpoints */}
        <div className="space-y-2.5 mb-6 bg-white border-2 border-[#0F172A] rounded-2xl p-4 text-xs shadow-[3px_3px_0px_#0F172A]">
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>Unlimited AI generation &amp; follow-up negotiation turns</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>Full 3-tone strategy matrix (Polite, Firm, Assertive)</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>On-device Canvas screenshot compression (100% Ephemeral)</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>All 4 high-stakes negotiation scenes unlocked</span>
          </div>
        </div>

        {/* Objective Scenario Examples (no fabricated reviews) */}
        <div className="mb-6 space-y-2">
          <div className="text-[11px] font-extrabold text-[#475569] uppercase tracking-wider text-center">
            Real Scenarios Covered
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 text-xs shadow-[2px_2px_0px_#0F172A] flex flex-col">
              <div className="font-extrabold text-[#0F172A] text-sm mb-1">Rent &amp; Marketplace</div>
              <p className="text-[#475569] leading-relaxed">
                Push back on unfair deposit deductions, sudden rent hikes, or lowball buyers.
              </p>
            </div>
            <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 text-xs shadow-[2px_2px_0px_#0F172A] flex flex-col">
              <div className="font-extrabold text-[#0F172A] text-sm mb-1">Refunds &amp; Work</div>
              <p className="text-[#475569] leading-relaxed">
                Turn billing disputes into refunds and set firm boundaries on overtime.
              </p>
            </div>
          </div>
        </div>

        {/* Pricing Options */}
        <div className="space-y-4 mb-6">
          {/* Option 1: Annual Plan (Default Highlighted) */}
          <div
            onClick={() => setSelectedPlan('annual')}
            className={`relative rounded-2xl p-4 cursor-pointer transition-all border-2 border-[#0F172A] ${
              selectedPlan === 'annual'
                ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
            }`}
          >
            <div className="absolute -top-3 right-4 bg-[#EA580C] border-2 border-[#0F172A] text-white font-extrabold text-[10px] uppercase px-2.5 py-0.5 rounded-full">
              Best Value • SAVE 58%
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-extrabold text-[#0F172A] text-base">Annual Plan</div>
                <div className={`text-xs mt-0.5 ${selectedPlan === 'annual' ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>3-Day Free Trial · Just $3.33/mo</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-extrabold text-[#0F172A]">$39.99<span className={`text-xs font-semibold ${selectedPlan === 'annual' ? 'text-[#0F172A]/70' : 'text-[#475569]'}`}>/yr</span></div>
              </div>
            </div>
          </div>

          {/* Option 2: Monthly Plan */}
          <div
            onClick={() => setSelectedPlan('monthly')}
            className={`rounded-2xl p-4 cursor-pointer transition-all border-2 border-[#0F172A] ${
              selectedPlan === 'monthly'
                ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="font-extrabold text-[#0F172A] text-base">Monthly Plan</div>
                <div className={`text-xs mt-0.5 ${selectedPlan === 'monthly' ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>Cancel anytime</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-extrabold text-[#0F172A]">$7.99<span className={`text-xs font-semibold ${selectedPlan === 'monthly' ? 'text-[#0F172A]/70' : 'text-[#475569]'}`}>/mo</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={handleSubscribe}
          className="w-full py-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-base border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all duration-150 mb-4"
        >
          {selectedPlan === 'annual' ? 'Start 3-Day Free Trial' : 'Unlock Pro Access Now'}
        </button>

        {/* Apple 3.1.1 Required Bottom Links & Terms */}
        <div className="space-y-3 text-center">
          <div className="flex justify-center items-center gap-4 text-xs font-bold text-[#0F172A]">
            <button onClick={handleSubscribe} className="underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C]">
              Restore Purchases
            </button>
            <span className="text-[#475569]">•</span>
            <button onClick={() => setShowPolicyDoc('terms')} className="underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C]">
              Terms of Use
            </button>
            <span className="text-[#475569]">•</span>
            <button onClick={() => setShowPolicyDoc('privacy')} className="underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C]">
              Privacy Policy
            </button>
          </div>

          <p className="text-[10px] text-[#475569] leading-relaxed max-w-xs mx-auto">
            Payment will be charged to iTunes Account at confirmation of purchase. Subscription automatically renews unless auto-renew is turned off at least 24-hours before the end of the current period.
          </p>
          <p className="text-[10px] text-[#475569] leading-relaxed">
            For communication reference only. Not legal or financial advice.
          </p>
        </div>
      </div>

      {/* Policy document modal */}
      {showPolicyDoc && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#FAF6EE] border-2 border-[#0F172A] max-w-md w-full rounded-2xl p-6 text-[#0F172A] max-h-[80vh] overflow-y-auto space-y-4 shadow-[5px_5px_0px_#0F172A]">
            <div className="flex justify-between items-center border-b-2 border-[#0F172A] pb-3">
              <h3 className="font-extrabold text-[#0F172A] text-base">
                {showPolicyDoc === 'terms' ? 'Terms of Use (EULA)' : 'Privacy Policy'}
              </h3>
              <button
                onClick={() => setShowPolicyDoc(null)}
                className="w-8 h-8 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                aria-label="Close policy document"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#475569] space-y-2 leading-relaxed">
              {showPolicyDoc === 'terms' ? (
                <>
                  <p>Standard End User License Agreement (EULA) applies. SayItForMe is a communication and negotiation coaching tool that suggests wording for everyday situations.</p>
                  <p>Replies are wording suggestions only. For communication reference only. Not legal or financial advice. Subscriptions auto-renew via Apple IAP unless canceled at least 24 hours before renewal and can be managed in your App Store settings.</p>
                </>
              ) : (
                <>
                  <p>Screenshots are compressed on your device (long edge ≤ 1080px) and analyzed in real time only to draft this reply. They are never stored on any server.</p>
                  <p>We keep zero conversation logs or image files in any cloud database. Saved scripts, tracker totals and preferences stay in this device&apos;s local storage. No account is required and no custom keyboard is installed or granted access.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
