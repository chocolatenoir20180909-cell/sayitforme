import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Sparkles,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
} from 'lucide-react';
import { triggerHaptic } from '../utils/imageCompressor';
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '../config';
import { openExternalUrl } from '../utils/externalLinks';
import {
  getOfferings,
  purchasePackage,
  restorePurchases,
  OFFERINGS_MESSAGES,
  RESTORE_MESSAGES,
} from '../services/purchases';
import type { OfferingsResult, RestoreStatus } from '../services/purchases';

type RestoreState = 'idle' | 'checking' | RestoreStatus;
type PurchaseState = 'idle' | 'purchasing';

interface PurchaseNotice {
  kind: 'info' | 'error';
  text: string;
}

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called only after a confirmed purchase (or the clearly labeled web preview unlock). */
  onSubscribeSuccess: (notice?: string) => void;
  freeTriesLeft: number;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  onSubscribeSuccess,
  freeTriesLeft,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const [restoreState, setRestoreState] = useState<RestoreState>('idle');
  const [restoreMessage, setRestoreMessage] = useState('');
  const [purchaseState, setPurchaseState] = useState<PurchaseState>('idle');
  const [purchaseNotice, setPurchaseNotice] = useState<PurchaseNotice | null>(null);
  const [offeringsResult, setOfferingsResult] = useState<OfferingsResult | null>(null);
  const [offeringsReloadKey, setOfferingsReloadKey] = useState(0);

  const offerings = offeringsResult?.status === 'ready' ? offeringsResult : null;
  const offeringsError = offeringsResult?.status === 'unavailable' ? offeringsResult : null;
  const isFallbackOfferings = offerings?.isFallback === true;
  const isLoadingOfferings = isOpen && offeringsResult === null;
  const isPurchasing = purchaseState === 'purchasing';
  const isRestoring = restoreState === 'checking';
  const isBusy = isPurchasing || isRestoring;
  /* Web preview (no native StoreKit) keeps its clearly labeled local unlock; native always shows price cards (live or standard fallback). */
  const isWebPreview = offeringsError !== null && !offeringsError.retryable;
  const canPurchase = Boolean(offerings) || isWebPreview;

  /* Reset transient flow state whenever the sheet closes. */
  useEffect(() => {
    if (!isOpen) {
      setRestoreState('idle');
      setRestoreMessage('');
      setPurchaseState('idle');
      setPurchaseNotice(null);
      setOfferingsResult(null);
    }
  }, [isOpen]);

  /* Pull live StoreKit / RevenueCat prices on every open and on explicit retry. */
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setOfferingsResult(null);
    getOfferings()
      .then((next) => {
        if (!cancelled) setOfferingsResult(next);
      })
      .catch(() => {
        if (!cancelled) {
          setOfferingsResult({
            status: 'unavailable',
            message: OFFERINGS_MESSAGES.loadFailed,
            retryable: true,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, offeringsReloadKey]);

  if (!isOpen) return null;

  const handleRetryOfferings = () => {
    if (isBusy || isLoadingOfferings) return;
    setOfferingsResult(null);
    setOfferingsReloadKey((key) => key + 1);
  };

  const handlePurchase = async () => {
    if (isBusy || !canPurchase) return;
    triggerHaptic();
    setPurchaseNotice(null);
    setRestoreState('idle');
    setRestoreMessage('');
    setPurchaseState('purchasing');

    try {
      const planType = selectedPlan === 'annual' ? 'yearly' : 'monthly';
      const result = await purchasePackage(planType);

      if (result.status === 'purchased' || result.status === 'preview') {
        if (result.isPro) {
          onSubscribeSuccess(result.status === 'preview' ? result.message : undefined);
          onClose();
          return;
        }
        setPurchaseNotice({ kind: 'info', text: result.message });
        return;
      }

      if (result.status === 'cancelled') {
        // User backed out of the Apple sheet: silent, no error styling.
        setPurchaseNotice(null);
        return;
      }

      // 'error' or 'unavailable': calm, friendly explanation.
      setPurchaseNotice({ kind: 'error', text: result.message });
    } catch {
      setPurchaseNotice({
        kind: 'error',
        text: 'Purchase could not be completed. Please try again.',
      });
    } finally {
      setPurchaseState('idle');
    }
  };

  const handleRestore = async () => {
    if (isBusy) return;
    triggerHaptic();
    setRestoreState('checking');
    setRestoreMessage('');
    setPurchaseNotice(null);

    try {
      const result = await restorePurchases();
      setRestoreState(result.status);
      setRestoreMessage(result.message);
    } catch {
      setRestoreState('error');
      setRestoreMessage(RESTORE_MESSAGES.failed);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-up">
      <div
        className="bg-paper border-2 border-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-6 text-[#0F172A] relative shadow-[6px_6px_0px_#0F172A]"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
      >

        {/* Top Header with Close Button */}
        <div className="flex justify-between items-center mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FACC15] border-2 border-[#0F172A] text-[#0F172A] text-xs font-extrabold shadow-[2px_2px_0px_#0F172A]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>SayItForMe Pro</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPurchasing}
            className="w-9 h-9 rounded-full bg-white border-2 border-[#0F172A] text-[#0F172A] hover:bg-[#FACC15] flex items-center justify-center shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
            aria-label="Close Paywall"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-shot pop-comic badge: plays once for 0.6s when the modal opens */}
        <div className="flex justify-center mb-4">
          <div className="paywall-badge-pop inline-flex items-center gap-2.5 bg-[#FFF7ED] border-2 border-[#0F172A] rounded-[18px_14px_20px_16px] pl-2 pr-4 py-1.5 shadow-[3px_3px_0px_#0F172A]">
            <svg viewBox="0 0 72 48" className="w-[70px] h-[46px] shrink-0 overflow-visible" aria-hidden="true">
              <g className="paywall-rays">
                <path
                  d="M36 2 L41 15 L55 7 L49 20 L68 20 L53 27 L65 40 L49 34 L48 47 L36 36 L24 47 L23 34 L7 40 L19 27 L4 20 L23 20 L17 7 L31 15 Z"
                  fill="#FDE047"
                  stroke="#0F172A"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <g stroke="#EA580C" strokeWidth="2" strokeLinecap="round">
                  <path d="M36 8 L36 16" />
                  <path d="M60 15 L53 20" />
                  <path d="M63 30 L54 28" />
                  <path d="M11 15 L19 20" />
                  <path d="M11 31 L20 28" />
                </g>
              </g>
              {/* tiny tangled thoughts being smashed */}
              <path
                d="M13 27 C9 24 11 18 17 19 C20 14 28 15 29 20 C35 20 36 27 31 30 C30 35 23 36 20 32 C15 34 11 31 13 27 Z"
                fill="#E5E7EB"
                stroke="#0F172A"
                strokeWidth="1.8"
              />
              <path d="M16 26 C18 20 24 21 24 26 C28 24 30 29 26 31 C22 34 17 31 20 28" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M28 21 L33 17 L32 23 M29 31 L35 33 L32 28" fill="none" stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              {/* orange pop fist */}
              <g transform="rotate(-7 52 26)">
                <path
                  d="M47 17 C53 15 60 18 63 22 L72 22 L72 33 L62 33 C58 38 50 39 45 36 C40 33 38 29 38 25 C38 20 42 18 47 17 Z"
                  fill="#EA580C"
                  stroke="#0F172A"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M43 22 C48 19 54 19 58 21" fill="none" stroke="#FDBA74" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M45 23 C48 24 48 27 46 28 M44 30 C47 31 49 33 48 35" fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M66 22 L72 22 L72 33 L66 33 Z" fill="#FACC15" stroke="#0F172A" strokeWidth="1.7" />
              </g>
            </svg>
            <span className="text-[12.5px] font-extrabold tracking-[-0.015em] text-[#0F172A] whitespace-nowrap">
              Smash the Overthinking.
            </span>
          </div>
        </div>

        {/* Hero Title */}
        <div className="text-center space-y-2 mb-6">
          <h2 className="text-2xl font-extrabold text-[#0F172A] leading-tight">
            Unlock Your Full <span className="amber-underline text-[#EA580C]">Negotiation</span> Playbook
          </h2>
          <p className="text-xs text-[#57534E]">
            {freeTriesLeft > 0
              ? `You have ${freeTriesLeft} free ${freeTriesLeft === 1 ? 'reply' : 'replies'} left — or go unlimited with SayItForMe Pro.`
              : "You're out of free replies — go unlimited with SayItForMe Pro."}
          </p>
        </div>

        {/* 5 Value Checkpoints */}
        <div className="space-y-2.5 mb-6 bg-white border-2 border-[#0F172A] rounded-2xl p-4 text-xs shadow-[3px_3px_0px_#0F172A]">
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>Replies in any language you type (100+)</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>Unlimited replies and multi-turn follow-ups</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>All three tones: Polite, Firm, and Assertive</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>Screenshots are compressed on your device and never stored</span>
          </div>
          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
            <Check className="w-4 h-4 text-[#065F46] stroke-[2.5] shrink-0" />
            <span>All four negotiation scenes unlocked</span>
          </div>
        </div>

        {/* Objective Scenario Examples (no fabricated reviews) */}
        <div className="mb-6 space-y-2">
          <div className="text-[11px] font-extrabold text-[#475569] uppercase tracking-wider text-center">
            Scenarios You Can Handle
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 text-xs shadow-[2px_2px_0px_#0F172A] flex flex-col">
              <div className="font-extrabold text-[#0F172A] text-sm mb-1">Rent &amp; Marketplace</div>
              <p className="text-[#475569] leading-relaxed">
                Push back on unfair deposit deductions, rent hikes, or lowball offers.
              </p>
            </div>
            <div className="bg-white border-2 border-[#0F172A] rounded-xl p-3 text-xs shadow-[2px_2px_0px_#0F172A] flex flex-col">
              <div className="font-extrabold text-[#0F172A] text-sm mb-1">Refunds &amp; Work</div>
              <p className="text-[#475569] leading-relaxed">
                Challenge questionable charges and set clear limits on after-hours requests.
              </p>
            </div>
          </div>
        </div>

        {/* Pricing Options — live StoreKit / RevenueCat localized prices, with standard fallback cards as a safety net */}
        <div className="space-y-4 mb-6">
          {isLoadingOfferings && (
            <div
              role="status"
              aria-live="polite"
              className="space-y-4"
            >
              <div className="rounded-2xl p-4 border-2 border-dashed border-[#0F172A]/25 bg-white/70 animate-pulse">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-2">
                    <div className="h-4 w-24 rounded bg-[#0F172A]/10" />
                    <div className="h-3 w-40 rounded bg-[#0F172A]/10" />
                  </div>
                  <div className="h-5 w-16 rounded bg-[#0F172A]/10" />
                </div>
              </div>
              <div className="rounded-2xl p-4 border-2 border-dashed border-[#0F172A]/25 bg-white/70 animate-pulse">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-2">
                    <div className="h-4 w-24 rounded bg-[#0F172A]/10" />
                    <div className="h-3 w-20 rounded bg-[#0F172A]/10" />
                  </div>
                  <div className="h-5 w-14 rounded bg-[#0F172A]/10" />
                </div>
              </div>
              <p className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#57534E]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Loading prices from the App Store...</span>
              </p>
            </div>
          )}

          {offerings && isFallbackOfferings && (
            <div
              role="status"
              className="rounded-2xl border-2 border-[#0F172A] bg-white p-3 text-center space-y-2 shadow-[2px_2px_0px_#0F172A]"
            >
              <p className="flex items-start justify-center gap-1.5 text-[11px] font-bold text-[#57534E] leading-relaxed">
                <Info className="w-3.5 h-3.5 shrink-0 mt-px text-[#EA580C]" />
                <span>{OFFERINGS_MESSAGES.fallbackNotice}</span>
              </p>
              <button
                type="button"
                onClick={handleRetryOfferings}
                disabled={isBusy || isLoadingOfferings}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-white text-[#0F172A] text-xs font-extrabold border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60 disabled:cursor-wait disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-[2px_2px_0px_#0F172A]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Live Prices</span>
              </button>
            </div>
          )}

          {offeringsError && (
            <div
              role={offeringsError.retryable ? 'alert' : 'status'}
              className={`rounded-2xl border-2 border-[#0F172A] p-4 text-center space-y-3 shadow-[3px_3px_0px_#0F172A] ${
                offeringsError.retryable
                  ? 'bg-[#FFEDD5] text-[#9A3412]'
                  : 'bg-white text-[#0F172A]'
              }`}
            >
              <div className="flex items-start justify-center gap-2 text-xs font-bold leading-relaxed">
                {offeringsError.retryable ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-px text-[#EA580C]" />
                )}
                <span>{offeringsError.message}</span>
              </div>
              {offeringsError.retryable && (
                <button
                  type="button"
                  onClick={handleRetryOfferings}
                  disabled={isBusy || isLoadingOfferings}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-white text-[#0F172A] text-xs font-extrabold border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60 disabled:cursor-wait disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-[2px_2px_0px_#0F172A]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              )}
            </div>
          )}

          {offerings && (
            <>
              {/* Option 1: Annual Plan (Default Highlighted) */}
              <button
                type="button"
                onClick={() => setSelectedPlan('annual')}
                disabled={isBusy}
                aria-pressed={selectedPlan === 'annual'}
                className={`relative w-full text-left rounded-2xl p-4 cursor-pointer transition-all border-2 border-[#0F172A] disabled:cursor-wait ${
                  selectedPlan === 'annual'
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                    : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                }`}
              >
                {offerings.savingsPercent !== null && (
                  <div className="absolute -top-3 right-4 bg-[#EA580C] border-2 border-[#0F172A] text-white font-extrabold text-[10px] uppercase px-2.5 py-0.5 rounded-full">
                    Best Value • Save {offerings.savingsPercent}%
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#0F172A] text-base">Annual Plan</div>
                    <div className={`text-xs mt-0.5 ${selectedPlan === 'annual' ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>
                      Just {offerings.yearly.perMonthString}/mo · billed annually
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-[#0F172A] whitespace-nowrap">
                      {offerings.yearly.priceString}
                      <span className={`text-xs font-semibold ${selectedPlan === 'annual' ? 'text-[#0F172A]/70' : 'text-[#475569]'}`}>
                        /{offerings.yearly.periodShort}
                      </span>
                    </div>
                  </div>
                </div>
              </button>

              {/* Option 2: Monthly Plan */}
              <button
                type="button"
                onClick={() => setSelectedPlan('monthly')}
                disabled={isBusy}
                aria-pressed={selectedPlan === 'monthly'}
                className={`w-full text-left rounded-2xl p-4 cursor-pointer transition-all border-2 border-[#0F172A] disabled:cursor-wait ${
                  selectedPlan === 'monthly'
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-[3px_3px_0px_#0F172A]'
                    : 'bg-white text-[#0F172A] shadow-[2px_2px_0px_#0F172A] hover:bg-[#FEF9C3]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#0F172A] text-base">Monthly Plan</div>
                    <div className={`text-xs mt-0.5 ${selectedPlan === 'monthly' ? 'text-[#0F172A]/80 font-semibold' : 'text-[#475569]'}`}>
                      Cancel anytime
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-[#0F172A] whitespace-nowrap">
                      {offerings.monthly.priceString}
                      <span className={`text-xs font-semibold ${selectedPlan === 'monthly' ? 'text-[#0F172A]/70' : 'text-[#475569]'}`}>
                        /{offerings.monthly.periodShort}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            </>
          )}
        </div>

        {/* Action Button + inline purchase notice */}
        <div className="mb-4 space-y-3">
          <button
            type="button"
            onClick={handlePurchase}
            disabled={isBusy || !canPurchase}
            aria-busy={isPurchasing}
            className="w-full min-h-[56px] px-4 py-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-extrabold text-base border-2 border-[#0F172A] shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:bg-[#EA580C] disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-[3px_3px_0px_#0F172A]"
          >
            {isPurchasing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>Processing Purchase...</span>
              </>
            ) : isLoadingOfferings ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>Loading Store Prices...</span>
              </>
            ) : isWebPreview ? (
              <span>Unlock Pro in Web Preview</span>
            ) : offerings ? (
              <span>
                {selectedPlan === 'annual' ? 'Subscribe Now' : 'Unlock Pro Access Now'}
              </span>
            ) : (
              <span>Store Prices Unavailable</span>
            )}
          </button>

          {purchaseNotice && (
            <div
              role="status"
              className={`mx-auto max-w-sm flex items-start gap-1.5 border-2 border-[#0F172A] rounded-xl p-2.5 text-[11px] font-bold text-left shadow-[2px_2px_0px_#0F172A] animate-fade-up ${
                purchaseNotice.kind === 'error'
                  ? 'bg-[#FFEDD5] text-[#9A3412]'
                  : 'bg-white text-[#0F172A]'
              }`}
            >
              {purchaseNotice.kind === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 mt-px text-[#EA580C]" />
              )}
              <span className="leading-relaxed break-words">{purchaseNotice.text}</span>
            </div>
          )}
        </div>

        {/* Apple 3.1.1 Required Bottom Links & Terms */}
        <div className="space-y-3 text-center">
          {/* Restore Purchases: dedicated callback, never the subscribe path */}
          <div>
            <button
              type="button"
              onClick={handleRestore}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2 text-xs font-bold text-[#0F172A] underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C] disabled:opacity-60 disabled:cursor-wait"
            >
              {isRestoring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isRestoring ? 'Checking App Store...' : 'Restore Purchases'}</span>
            </button>
          </div>

          {restoreState === 'restored' && (
            <div
              role="status"
              className="mx-auto max-w-xs flex items-start gap-1.5 bg-[#D1FAE5] border-2 border-[#0F172A] rounded-xl p-2 text-[10px] font-bold text-[#065F46] text-left shadow-[2px_2px_0px_#0F172A] animate-fade-up"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" />
              <span>{restoreMessage || RESTORE_MESSAGES.restored}</span>
            </div>
          )}
          {restoreState === 'none' && (
            <div
              role="status"
              className="mx-auto max-w-xs flex items-start gap-1.5 bg-white border-2 border-[#0F172A] rounded-xl p-2 text-[10px] font-bold text-[#475569] text-left shadow-[2px_2px_0px_#0F172A] animate-fade-up"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px text-[#9A3412]" />
              <span>
                <span className="block">{restoreMessage || RESTORE_MESSAGES.none}</span>
                <span className="block font-medium mt-0.5">
                  If you subscribed on another device, sign in with the same Apple ID and try again.
                </span>
              </span>
            </div>
          )}
          {restoreState === 'error' && (
            <div
              role="status"
              className="mx-auto max-w-xs flex items-start gap-1.5 bg-[#FFEDD5] border-2 border-[#0F172A] rounded-xl p-2 text-[10px] font-bold text-[#9A3412] text-left shadow-[2px_2px_0px_#0F172A] animate-fade-up"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
              <span>{restoreMessage || RESTORE_MESSAGES.failed}</span>
            </div>
          )}

          <div className="flex justify-center items-center gap-3 text-xs font-bold text-[#0F172A]">
            <a
              href={TERMS_OF_USE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => openExternalUrl(TERMS_OF_USE_URL, e)}
              className="inline-flex items-center min-h-[40px] px-1 underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C]"
            >
              Terms of Use
            </a>
            <span className="text-[#475569]">•</span>
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => openExternalUrl(PRIVACY_POLICY_URL, e)}
              className="inline-flex items-center min-h-[40px] px-1 underline decoration-[#EA580C] decoration-2 underline-offset-2 hover:text-[#EA580C]"
            >
              Privacy Policy
            </a>
          </div>

          <p className="text-[10px] text-[#475569] leading-relaxed max-w-xs mx-auto">
            Payment will be charged to your Apple ID account at confirmation of purchase.
            Subscription automatically renews unless auto-renew is turned off at least 24 hours
            before the end of the current period. Your account will be charged for renewal within
            24 hours prior to the end of the current period. Auto-renew can be managed or turned
            off anytime in your App Store account settings after purchase.
          </p>
          <p className="text-[10px] text-[#475569] leading-relaxed">
            For communication reference only—not professional, medical, or financial advice. AI
            outputs may contain errors; verify details before sending. Outcomes are not guaranteed.
            Use truthfully.
          </p>
        </div>
      </div>
    </div>
  );
};
