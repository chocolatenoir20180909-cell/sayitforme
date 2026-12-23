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
  PRO_PRODUCT_IDS,
  REVENUECAT_IOS_API_KEY,
} from '../config';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type PlanType = 'monthly' | 'yearly';

export interface PlanOffer {
  planType: PlanType;
  productId: string;
  /** Store-localized price string for the user's App Store region. Always comes from StoreKit / RevenueCat. */
  priceString: string;
  /** Numeric store price in the local currency (used only for comparisons and per-month math). */
  price: number;
  currencyCode: string;
  /** Short billing period suffix rendered after the price: "mo" or "yr". */
  periodShort: 'mo' | 'yr';
  /** Monthly equivalent shown under the annual plan, derived from the live store price. */
  perMonthString: string;
  /** RevenueCat package ready for purchasePackage(). Null for standard fallback cards. */
  package: PurchasesPackage | null;
  /** True for the standard $7.99 / $39.99 cards shown when live StoreKit data is unavailable. */
  isFallback: boolean;
}

export interface ReadyOfferings {
  status: 'ready';
  monthly: PlanOffer;
  yearly: PlanOffer;
  /** Annual savings percentage computed from live prices, when both plans are available. */
  savingsPercent: number | null;
  /** True when these are the standard fallback cards instead of live App Store prices. */
  isFallback: boolean;
}

export interface UnavailableOfferings {
  status: 'unavailable';
  message: string;
  /** True when the failure may clear on retry; false when store pricing is unavailable on this platform. */
  retryable: boolean;
}

export type OfferingsResult = ReadyOfferings | UnavailableOfferings;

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

/**
 * Standard plan cards used as a safety net when StoreKit / RevenueCat cannot
 * return live prices (offline, flaky network, or the Paid Applications
 * agreement still processing). Live localized prices always win when available.
 */
export const PRO_FALLBACK_PRICES = {
  monthly: {
    price: 7.99,
    priceString: '$7.99',
    currencyCode: 'USD',
  },
  yearly: {
    price: 39.99,
    priceString: '$39.99',
    currencyCode: 'USD',
    perMonthString: '$3.33',
    savingsPercent: 58,
  },
} as const;

export const OFFERINGS_MESSAGES = {
  webOnly:
    'Subscription plans are available in the SayItForMe iOS app. Open the app on your iPhone to see local App Store pricing.',
  loadFailed: "Couldn't load App Store prices. Check your connection and try again.",
  noPlans:
    "Subscription plans aren't available in the App Store right now. Please try again in a moment.",
  incomplete:
    "We couldn't load both subscription plans from the App Store. Please try again in a moment.",
  fallbackNotice:
    'Showing standard prices. Live App Store pricing will appear once the store is ready.',
  storeNotReady:
    "The App Store isn't ready for purchases just now. Please try again in a moment, or tap Restore Purchases if you already subscribed.",
} as const;

/* ------------------------------------------------------------------ */
/*  Local Pro status store (SDK cache mirror + React subscription)     */
/* ------------------------------------------------------------------ */

let proStatus: boolean | null = null;
let sdkStatusConfirmed = false;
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
 * Only applies once per session, and never overrides a status already pulled
 * from RevenueCat / StoreKit, so real Apple subscription data always wins.
 */
export function seedProStatus(isPro: boolean): void {
  if (sdkStatusConfirmed || proStatus !== null) return;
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
  sdkStatusConfirmed = true;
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
    if (!rc) {
      configurePromise = null;
      return false;
    }

    const apiKey = REVENUECAT_IOS_API_KEY;
    if (!apiKey) {
      console.warn('[purchases] Missing VITE_REVENUECAT_IOS_KEY; purchases stay unavailable.');
      configurePromise = null;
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
      // Let a later "Try Again" re-attempt configuration instead of caching the failure.
      configurePromise = null;
      console.warn('[purchases] RevenueCat could not be configured.', error);
      return false;
    }
  })();

  return configurePromise;
}

/**
 * Silent Pro refresh whenever the iOS app returns from background to foreground.
 * This covers purchases / subscription changes made in system settings, another
 * device, or while the app was suspended. No-op on the web.
 */
export function startProStatusAutoSync(): () => void {
  if (!isNativePurchasesAvailable()) return () => {};

  let disposed = false;
  let removeListener: (() => void) | null = null;

  (async () => {
    try {
      const { App } = await import('@capacitor/app');
      const handle = await App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive || disposed) return;
        void checkProStatus();
      });
      if (disposed) {
        void handle.remove();
        return;
      }
      removeListener = () => {
        void handle.remove();
      };
    } catch (error) {
      console.warn('[purchases] App state listener was not attached.', error);
    }
  })();

  return () => {
    disposed = true;
    removeListener?.();
    removeListener = null;
  };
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

function unavailableOfferings(message: string, retryable: boolean): UnavailableOfferings {
  return { status: 'unavailable', message, retryable };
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

function formatPerMonth(product: PurchasesStoreProduct, currencyCode: string): string | null {
  if (!Number.isFinite(product.price) || product.price <= 0) return null;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(product.price / 12);
  } catch {
    return null;
  }
}

/** Builds a plan row strictly from live StoreKit data. Returns null if any field is missing. */
function offerFromPackage(planType: PlanType, pkg: PurchasesPackage): PlanOffer | null {
  const product = pkg?.product;
  const priceString = (product?.priceString || '').trim();
  const currencyCode = (product?.currencyCode || '').trim();
  const price = product?.price;

  if (!priceString || !currencyCode || !Number.isFinite(price) || price <= 0) {
    return null;
  }

  const perMonthString =
    planType === 'monthly' ? priceString : formatPerMonth(product, currencyCode);
  if (!perMonthString) return null;

  return {
    planType,
    productId: product?.identifier || PRO_PRODUCT_IDS[planType],
    priceString,
    price,
    currencyCode,
    periodShort: planType === 'monthly' ? 'mo' : 'yr',
    perMonthString,
    package: pkg,
    isFallback: false,
  };
}

/** Standard fallback cards (no live package attached): $7.99/mo, $39.99/yr, Save 58%. */
export function getFallbackOfferings(): ReadyOfferings {
  const monthly = PRO_FALLBACK_PRICES.monthly;
  const yearly = PRO_FALLBACK_PRICES.yearly;
  return {
    status: 'ready',
    isFallback: true,
    savingsPercent: yearly.savingsPercent,
    monthly: {
      planType: 'monthly',
      productId: PRO_PRODUCT_IDS.monthly,
      priceString: monthly.priceString,
      price: monthly.price,
      currencyCode: monthly.currencyCode,
      periodShort: 'mo',
      perMonthString: monthly.priceString,
      package: null,
      isFallback: true,
    },
    yearly: {
      planType: 'yearly',
      productId: PRO_PRODUCT_IDS.yearly,
      priceString: yearly.priceString,
      price: yearly.price,
      currencyCode: yearly.currencyCode,
      periodShort: 'yr',
      perMonthString: yearly.perMonthString,
      package: null,
      isFallback: true,
    },
  };
}

/**
 * Loads live monthly / yearly prices from RevenueCat (StoreKit-localized).
 * Live localized prices always win. When the store cannot be reached, has no
 * active offering yet, or is still waiting on the Paid Applications agreement,
 * the two standard fallback cards are returned instead of hiding the pricing
 * section entirely.
 */
export async function getOfferings(): Promise<OfferingsResult> {
  if (!isNativePurchasesAvailable()) {
    return unavailableOfferings(OFFERINGS_MESSAGES.webOnly, false);
  }

  try {
    const ready = await initPurchases();
    const rc = await loadRevenueCat();
    if (!ready || !rc || !configured) {
      return getFallbackOfferings();
    }

    const offerings = await rc.Purchases.getOfferings();
    const current =
      offerings.current ??
      (offerings.all ? Object.values(offerings.all)[0] ?? null : null);
    if (!current) {
      return getFallbackOfferings();
    }

    const monthlyPackage = findPackage(current, 'monthly');
    const yearlyPackage = findPackage(current, 'yearly');
    const monthly = monthlyPackage ? offerFromPackage('monthly', monthlyPackage) : null;
    const yearly = yearlyPackage ? offerFromPackage('yearly', yearlyPackage) : null;

    if (!monthly || !yearly) {
      return getFallbackOfferings();
    }

    const rawSavings = Math.round((1 - yearly.price / (monthly.price * 12)) * 100);
    return {
      status: 'ready',
      isFallback: false,
      monthly,
      yearly,
      savingsPercent: rawSavings > 0 ? rawSavings : null,
    };
  } catch (error) {
    console.warn('[purchases] Failed to load live App Store offerings; using standard fallback cards.', error);
    return getFallbackOfferings();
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
    if (offerings.status !== 'ready' || offerings.isFallback) {
      return {
        status: 'unavailable',
        isPro: getProStatus(),
        message:
          offerings.status === 'ready'
            ? OFFERINGS_MESSAGES.storeNotReady
            : offerings.message,
      };
    }
    const pkg = offerings[planType].package;
    if (!pkg) {
      return {
        status: 'unavailable',
        isPro: getProStatus(),
        message: OFFERINGS_MESSAGES.storeNotReady,
      };
    }

    try {
      const { customerInfo } = await rc.Purchases.purchasePackage({ aPackage: pkg });
      const isPro = applyCustomerInfo(customerInfo);
      if (isPro) {
        return {
          status: 'purchased',
          isPro: true,
          message: 'Pro unlocked — unlimited replies and follow-ups.',
        };
      }

      // Entitlement can lag a beat behind StoreKit; ask once more before giving up.
      const refreshed = await checkProStatus();
      if (refreshed) {
        return {
          status: 'purchased',
          isPro: true,
          message: 'Pro unlocked — unlimited replies and follow-ups.',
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
