/**
 * Single source of truth for site-wide contact details and
 * store product identifiers.
 * Change SUPPORT_EMAIL here once and the Settings drawer, Privacy Policy,
 * and Terms of Use all update together on the next build.
 */
export const SUPPORT_EMAIL = 'sayitformesupport@gmail.com';

/* ---- Canonical public URLs for policy pages (opened in an in-app browser sheet on iOS) ---- */

/** Public web origin where the production pages are hosted. */
export const SITE_ORIGIN = 'https://sayitforme.pages.dev';

/** Absolute URL for the Privacy Policy page. */
export const PRIVACY_POLICY_URL = `${SITE_ORIGIN}/privacy.html`;

/** Absolute URL for the Terms of Use page. */
export const TERMS_OF_USE_URL = `${SITE_ORIGIN}/terms.html`;

/* ---- RevenueCat / App Store subscription identifiers ---- */

/**
 * Public iOS SDK key for RevenueCat. RevenueCat "appl_" keys are public client
 * keys shipped inside every app binary, so embedding the production key as the
 * built-in fallback is safe and guarantees cloud CI builds can never fall back
 * to a fake placeholder key. An explicit VITE_REVENUECAT_IOS_KEY env var still
 * wins when provided.
 */
const EMBEDDED_REVENUECAT_IOS_PUBLIC_KEY = 'appl_XppSuuiGXuievYSyxJPhtGOdRcN';

export const REVENUECAT_IOS_API_KEY = (
  (import.meta.env.VITE_REVENUECAT_IOS_KEY || '').trim() ||
  EMBEDDED_REVENUECAT_IOS_PUBLIC_KEY
).trim();

/** Single entitlement that gates every Pro capability. */
export const PRO_ENTITLEMENT_ID = 'pro';

/** App Store Connect product IDs for the two auto-renewable plans. */
export const PRO_PRODUCT_IDS = {
  monthly: 'sayitforme_pro_monthly',
  yearly: 'sayitforme_pro_yearly',
} as const;
