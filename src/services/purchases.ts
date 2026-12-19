/**
 * Unified in-app purchase layer.
 *
 * - Native iOS shell (Capacitor): RevenueCat SDK handles StoreKit purchases,
 *   receipt validation and entitlement caching on device. No cloud database
 *   and no account system are involved.
 * - Web browser preview: every native call is skipped before it can touch the
 *   bridge, prices fall back to the bundled list, and plan taps keep the
 *   original local preview unlock so https://sayitforme.pages.dev stays usable.
 *
 * All public functions resolve (never reject) with a typed result so the UI can
 * always show a calm, friendly outcome.
 */
import { Capacitor } from '@capacitor/core';
import type {
  CustomerInfo,
  PurchasesOffering,
  PurchasesPackage,
  PurchasesStoreProduct,
} from '@revenuecat/purchases-capacitor';
import {
  PRO_ENTITLEMENT_ID,
  PRO_FALLBACK_PRICES,
  PRO_PRODUCT_IDS,
  REVENUECAT_APPLE_API_KEY,
} from '../config';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type PlanType = 'monthly' | 'yearly';

export interface PlanOffer {
  planType: PlanType;
  productId: string;
  /** Store-localized price string, e.g. "$7.99". */
  priceString: string;
  /** Short billing period suffix rendered after the price: "mo" or "yr". */
  periodShort: 'mo' | 'yr';
  /** Monthly equivalent shown under the annual plan, e.g. "$3.33". */
  perMonthString: string;
  /** True when this row uses the bundled fallback instead of live store data. */
  isFallback: boolean;
  /** RevenueCat package ready for purchasePackage(); null in fallback / web mode. */
  package: PurchasesPackage | null;
}

export interface PaywallOfferings {
  monthly: PlanOffer;
  yearly: PlanOffer;
  /** "store" only when both plans were resolved from the live offering. */
  source: 'store' | 'fallback';
}

export type PurchaseStatus = 'purchased' | 'cancelled' | 'preview' | 'unavailable' | 'error';

export interface PurchaseResult {
  status: PurchaseStatus;
  isPro: boolean;
  /** User-facing message; empty for a silent user cancellation. */
  message: string;
}

export type RestoreStatus = 'restored' | 'none' | 'error';

export interface RestoreResult {
  status: RestoreStatus;
  isPro: boolean;
  message: string;
}

export type ProStatusListener = (isPro: boolean) => void;

type RevenueCatModule = typeof import('@revenuecat/purchases-capacitor');

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const PRO_CACHE_KEY = 'sayitforme_pro_status';
const WEB_PREVIEW_DELAY_MS = 450;

export const RESTORE_MESSAGES = {
  restored: 'Pro access restored!',
  none: 'No active subscription found.',
  unavailable: "Couldn't connect to the App Store. Please try again in a moment.",
  failed: "Couldn't restore purchases right now. Please try again.",
} as const;

/* ------------------------------------------------------------------ */
/*  Local Pro status store (SDK cache mirror + React subscription)     */
/* ------------------------------------------------------------------ */

let proStatus: boolean | null = null;
const proListeners = new Set<ProStatusListener>();

function readStoredPro(): boolean {
  try {
    return localStorage.getItem(PRO_CACHE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredPro(next: boolean): void {
  try {
    localStorage.setItem(PRO_CACHE_KEY, next ? '1' : '0');
  } catch {
    // Storage may be blocked (private mode / quota). Status stays in memory.
  }
}

/** Synchronous read of the latest known Pro status (used for first paint). */
export function getProStatus(): boolean {
  if (proStatus === null) proStatus = readStoredPro();
  return proStatus;
}

/**
 * Seeds the store from persisted app state before the first SDK refresh.
 * Only applies once per session so a later SDK answer is never overwritten.
 */
export function seedProStatus(isPro: boolean): void {
  if (proStatus !== null) return;
  proStatus = isPro;
  writeStoredPro(isPro);
}

/** Subscribe to Pro changes coming from purchases, restores or SDK updates. */
export function subscribeProStatus(listener: ProStatusListener): () => void {
  proListeners.add(listener);
  return () => {
    proListeners.delete(listener);
  };
}

function applyProStatus(next: boolean): boolean {
  const changed = proStatus !== next;
  proStatus = next;
  writeStoredPro(next);
  if (changed) {
    proListeners.forEach((listener) => {
      try {
        listener(next);
      } catch {
        // A faulty listener must never break the purchase flow.
      }
    });
  }
  return next;
}

/* ------------------------------------------------------------------ */
/*  Platform + lazy SDK loading                                        */
/* ------------------------------------------------------------------ */

/** True only inside the iOS Capacitor shell; always false in a web browser. */
export function isNativePurchasesAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

let revenueCatModule: Promise<RevenueCatModule | null> | null = null;

/**
 * Loads the native SDK only on iOS. On the web this resolves null without
 * importing or executing the plugin, so the browser bundle can never hit a
 * missing native bridge.
 */
function loadRevenueCat(): Promise<RevenueCatModule | null> {
  if (!isNativePurchasesAvailable()) return Promise.resolve(null);
  if (!revenueCatModule) {
    revenueCatModule = import('@revenuecat/purchases-capacitor').catch((error) => {
      console.warn('[purchases] RevenueCat plugin could not be loaded.', error);
      return null;
    });
  }
  return revenueCatModule;
}

/* ------------------------------------------------------------------ */
/*  RevenueCat configuration                                           */
/* ------------------------------------------------------------------ */

let configured = false;
let configurePromise: Promise<boolean> | null = null;
let purchaseInFlight = false;
let restoreInFlight = false;

function hasProEntitlement(info: CustomerInfo | null | undefined): boolean {
  if (!info || typeof info !== 'object') return false;
  const active = info.entitlements?.active;
  return Boolean(active && active[PRO_ENTITLEMENT_ID]);
}

function applyCustomerInfo(info: CustomerInfo | null | undefined): boolean {
  return applyProStatus(hasProEntitlement(info));
}

/**
 * Initializes RevenueCat once at app startup.
 * Web: silently skipped. iOS: Purchases.configure({ apiKey }) plus a live
 * customer-info listener that keeps the global Pro state in sync.
 */
export function initPurchases(): Promise<boolean> {
  if (!isNativePurchasesAvailable()) return Promise.resolve(false);
  if (configurePromise) return configurePromise;

  configurePromise = (async () => {
    const rc = await loadRevenueCat();
    if (!rc) return false;

    const apiKey = REVENUECAT_APPLE_API_KEY;
    if (!apiKey) {
      console.warn('[purchases] Missing VITE_REVENUECAT_APPLE_KEY; purchases stay unavailable.');
      return false;
    }

    try {
      await rc.Purchases.configure({ apiKey });
      configured = true;

      try {
        await rc.Purchases.addCustomerInfoUpdateListener((info) => {
          applyCustomerInfo(info);
        });
      } catch (listenerError) {
        // The listener is a convenience; checkProStatus() still refreshes on demand.
        console.warn('[purchases] Customer info listener was not attached.', listenerError);
      }

      return true;
    } catch (error) {
      configured = false;
      console.warn('[purchases] RevenueCat could not be configured.', error);
      return false;
    }
  })();

  return configurePromise;
}

/** Queries the active "pro" entitlement and updates the global Pro state. */
export async function checkProStatus(): Promise<boolean> {
  if (!isNativePurchasesAvailable()) return getProStatus();

  const ready = await initPurchases();
  if (!ready || !configured) return getProStatus();

  try {
    const rc = await loadRevenueCat();
    if (!rc) return getProStatus();
    const { customerInfo } = await rc.Purchases.getCustomerInfo();
    return applyCustomerInfo(customerInfo);
  } catch (error) {
    console.warn('[purchases] Could not refresh Pro status; keeping cached value.', error);
    return getProStatus();
  }
}

/* ------------------------------------------------------------------ */
/*  Offerings                                                          */
/* ------------------------------------------------------------------ */

export function getFallbackOfferings(): PaywallOfferings {
  return {
    monthly: {
      planType: 'monthly',
      productId: PRO_PRODUCT_IDS.monthly,
      priceString: PRO_FALLBACK_PRICES.monthly.priceString,
      periodShort: 'mo',
      perMonthString: PRO_FALLBACK_PRICES.monthly.perMonthString,
      isFallback: true,
      package: null,
    },
    yearly: {
      planType: 'yearly',
      productId: PRO_PRODUCT_IDS.yearly,
      priceString: PRO_FALLBACK_PRICES.yearly.priceString,
      periodShort: 'yr',
      perMonthString: PRO_FALLBACK_PRICES.yearly.perMonthString,
      isFallback: true,
      package: null,
    },
    source: 'fallback',
  };
}

function findPackage(offering: PurchasesOffering | null, planType: PlanType): PurchasesPackage | null {
  if (!offering || !Array.isArray(offering.availablePackages)) return null;

  const productId = PRO_PRODUCT_IDS[planType];
  const byProductId = offering.availablePackages.find(
    (pkg) => pkg?.product?.identifier === productId
  );
  if (byProductId) return byProductId;

  const wantedType = planType === 'yearly' ? 'ANNUAL' : 'MONTHLY';
  return (
    offering.availablePackages.find((pkg) => String(pkg?.packageType) === wantedType) ?? null
  );
}

function formatPerMonth(product: PurchasesStoreProduct | undefined): string {
  const fallback = PRO_FALLBACK_PRICES.yearly.perMonthString;
  if (!product || !Number.isFinite(product.price) || product.price <= 0) return fallback;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: product.currencyCode || 'USD',
      maximumFractionDigits: 2,
    }).format(product.price / 12);
  } catch {
    return fallback;
  }
}

function offerFromPackage(planType: PlanType, pkg: PurchasesPackage): PlanOffer {
  const product = pkg.product;
  const fallback = PRO_FALLBACK_PRICES[planType];
  const priceString = (product?.priceString || '').trim() || fallback.priceString;

  return {
    planType,
    productId: product?.identifier || PRO_PRODUCT_IDS[planType],
    priceString,
    periodShort: planType === 'monthly' ? 'mo' : 'yr',
    perMonthString: planType === 'monthly' ? priceString : formatPerMonth(product),
    isFallback: false,
    package: pkg,
  };
}

/**
 * Pulls the live monthly / yearly prices from the RevenueCat offering.
 * Falls back to the bundled $7.99/mo and $39.99/yr rows on the web, when the
 * offering is incomplete, or when the store request fails.
 */
export async function getOfferings(): Promise<PaywallOfferings> {
  const fallback = getFallbackOfferings();
  if (!isNativePurchasesAvailable()) return fallback;

  try {
    const ready = await initPurchases();
    const rc = await loadRevenueCat();
    if (!ready || !rc || !configured) return fallback;

    const offerings = await rc.Purchases.getOfferings();
    const current =
      offerings.current ??
      (offerings.all ? Object.values(offerings.all)[0] ?? null : null);
    if (!current) return fallback;

    const monthlyPackage = findPackage(current, 'monthly');
    const yearlyPackage = findPackage(current, 'yearly');

    const monthly = monthlyPackage ? offerFromPackage('monthly', monthlyPackage) : fallback.monthly;
    const yearly = yearlyPackage ? offerFromPackage('yearly', yearlyPackage) : fallback.yearly;

    return {
      monthly,
      yearly,
      source: monthlyPackage && yearlyPackage ? 'store' : 'fallback',
    };
  } catch (error) {
    console.warn('[purchases] Offerings unavailable; using local fallback prices.', error);
    return fallback;
  }
}

/* ------------------------------------------------------------------ */
/*  Error helpers                                                      */
/* ------------------------------------------------------------------ */

function readErrorField(error: unknown, key: string): unknown {
  if (!error || typeof error !== 'object') return undefined;
  return (error as Record<string, unknown>)[key];
}

function isUserCancelled(error: unknown): boolean {
  if (!error) return false;
  if (readErrorField(error, 'userCancelled') === true) return true;
  const code = String(readErrorField(error, 'code') ?? '');
  const readable = String(readErrorField(error, 'readableErrorCode') ?? '');
  return (
    code === '1' ||
    code === 'PURCHASE_CANCELLED_ERROR' ||
    readable === 'PURCHASE_CANCELLED_ERROR'
  );
}

function describePurchaseError(error: unknown): string {
  const code = String(readErrorField(error, 'code') ?? '');
  switch (code) {
    case '10':
    case '35':
      return "Couldn't reach the App Store. Check your internet connection and try again.";
    case '20':
      return 'Your payment is pending approval. Pro will unlock as soon as the App Store confirms it.';
    case '3':
      return 'Purchases are turned off on this device. Check device restrictions and try again.';
    case '2':
    case '5':
    case '32':
      return 'The App Store could not complete the purchase right now. Please try again in a moment.';
    case '6':
      return 'This subscription is already active on this Apple ID. Tap Restore Purchases to unlock Pro.';
    case '23':
      return 'In-app purchases are still starting up. Please try again in a moment.';
    default:
      return 'Purchase could not be completed. Please try again.';
  }
}

function describeRestoreError(error: unknown): string {
  const code = String(readErrorField(error, 'code') ?? '');
  if (code === '10' || code === '35') {
    return "Couldn't reach the App Store. Check your internet connection and try again.";
  }
  if (code === '23') {
    return 'In-app purchases are still starting up. Please try again in a moment.';
  }
  return RESTORE_MESSAGES.failed;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/* ------------------------------------------------------------------ */
/*  Purchase                                                           */
/* ------------------------------------------------------------------ */

/**
 * Starts the Apple purchase sheet for the chosen plan.
 * - User cancellation resolves with status "cancelled" and no error copy.
 * - Success immediately unlocks Pro through the global status store.
 * - Web preview keeps the local simulated unlock with a clear notice.
 */
export async function purchasePackage(planType: PlanType): Promise<PurchaseResult> {
  if (purchaseInFlight) {
    return {
      status: 'error',
      isPro: getProStatus(),
      message: 'A purchase is already in progress. Please wait a moment.',
    };
  }
  purchaseInFlight = true;

  try {
    /* Web browser preview: no native bridge is touched. */
    if (!isNativePurchasesAvailable()) {
      await wait(WEB_PREVIEW_DELAY_MS);
      applyProStatus(true);
      return {
        status: 'preview',
        isPro: true,
        message: 'Web preview: Pro unlocked locally for this browser. Real subscriptions run in the iOS app.',
      };
    }

    const ready = await initPurchases();
    const rc = await loadRevenueCat();
    if (!ready || !rc || !configured) {
      return {
        status: 'unavailable',
        isPro: getProStatus(),
        message: 'In-app purchases are not available right now. Please try again in a moment.',
      };
    }

    const offerings = await getOfferings();
    const pkg = offerings[planType].package;
    if (!pkg) {
      return {
        status: 'unavailable',
        isPro: getProStatus(),
        message: 'This plan is not available in the App Store right now. Please try again later.',
      };
    }

    try {
      const { customerInfo } = await rc.Purchases.purchasePackage({ aPackage: pkg });
      const isPro = applyCustomerInfo(customerInfo);
      if (isPro) {
        return {
          status: 'purchased',
          isPro: true,
          message: 'Pro unlocked — unlimited tactics and follow-ups.',
        };
      }

      // Entitlement can lag a beat behind StoreKit; ask once more before giving up.
      const refreshed = await checkProStatus();
      if (refreshed) {
        return {
          status: 'purchased',
          isPro: true,
          message: 'Pro unlocked — unlimited tactics and follow-ups.',
        };
      }

      return {
        status: 'purchased',
        isPro: false,
        message: 'Purchase completed, but Pro is still syncing. Tap Restore Purchases in a moment.',
      };
    } catch (error) {
      if (isUserCancelled(error)) {
        return { status: 'cancelled', isPro: getProStatus(), message: '' };
      }
      return {
        status: 'error',
        isPro: getProStatus(),
        message: describePurchaseError(error),
      };
    }
  } catch (error) {
    console.warn('[purchases] Unexpected purchase failure.', error);
    return {
      status: 'error',
      isPro: getProStatus(),
      message: 'Purchase could not be completed. Please try again.',
    };
  } finally {
    purchaseInFlight = false;
  }
}

/* ------------------------------------------------------------------ */
/*  Restore                                                            */
/* ------------------------------------------------------------------ */

/**
 * Restores previous App Store purchases through RevenueCat.
 * Resolves with a clear status + message for the UI:
 *   restored -> "Pro access restored!"
 *   none     -> "No active subscription found."
 *   error    -> friendly retry copy
 */
export async function restorePurchases(): Promise<RestoreResult> {
  if (restoreInFlight) {
    return {
      status: 'error',
      isPro: getProStatus(),
      message: 'A restore is already in progress. Please wait a moment.',
    };
  }
  restoreInFlight = true;

  try {
    /* Web browser preview: mirror the bundled simulated behavior. */
    if (!isNativePurchasesAvailable()) {
      await wait(WEB_PREVIEW_DELAY_MS);
      const isPro = getProStatus();
      return isPro
        ? { status: 'restored', isPro: true, message: RESTORE_MESSAGES.restored }
        : { status: 'none', isPro: false, message: RESTORE_MESSAGES.none };
    }

    const ready = await initPurchases();
    const rc = await loadRevenueCat();
    if (!ready || !rc || !configured) {
      return {
        status: 'error',
        isPro: getProStatus(),
        message: RESTORE_MESSAGES.unavailable,
      };
    }

    try {
      const { customerInfo } = await rc.Purchases.restorePurchases();
      const isPro = applyCustomerInfo(customerInfo);
      return isPro
        ? { status: 'restored', isPro: true, message: RESTORE_MESSAGES.restored }
        : { status: 'none', isPro: false, message: RESTORE_MESSAGES.none };
    } catch (error) {
      if (isUserCancelled(error)) {
        return { status: 'none', isPro: getProStatus(), message: RESTORE_MESSAGES.none };
      }
      return {
        status: 'error',
        isPro: getProStatus(),
        message: describeRestoreError(error),
      };
    }
  } catch (error) {
    console.warn('[purchases] Unexpected restore failure.', error);
    return {
      status: 'error',
      isPro: getProStatus(),
      message: RESTORE_MESSAGES.failed,
    };
  } finally {
    restoreInFlight = false;
  }
}
