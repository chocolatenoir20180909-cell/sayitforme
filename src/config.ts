/**
 * Single source of truth for site-wide contact details and
 * store product identifiers.
 * Change SUPPORT_EMAIL here once and the Settings drawer, Privacy Policy,
 * and Terms of Use all update together on the next build.
 */
export const SUPPORT_EMAIL = 'sayitformesupport@gmail.com';

/* ---- RevenueCat / App Store subscription identifiers ---- */

/** Public Apple SDK key. Falls back to the placeholder when unset. */
export const REVENUECAT_APPLE_API_KEY = (
  import.meta.env.VITE_REVENUECAT_APPLE_KEY || 'appl_placeholder_key'
).trim();

/** Single entitlement that gates every Pro capability. */
export const PRO_ENTITLEMENT_ID = 'pro';

/** App Store Connect product IDs for the two auto-renewable plans. */
export const PRO_PRODUCT_IDS = {
  monthly: 'sayitforme_pro_monthly',
  yearly: 'sayitforme_pro_yearly',
} as const;

/** Displayed when the store cannot be reached (browser preview or network down). */
export const PRO_FALLBACK_PRICES = {
  monthly: { priceString: '$7.99', perMonthString: '$7.99' },
  yearly: { priceString: '$39.99', perMonthString: '$3.33' },
} as const;
