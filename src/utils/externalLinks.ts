import { Capacitor } from '@capacitor/core';

/**
 * Opens an https URL without leaving the app on iOS.
 *
 * - iOS native: @capacitor/browser presents SFSafariViewController as an
 *   in-app sheet, so the WebView (and its scroll position) stays mounted.
 *   If the plugin is unavailable, fall back to the system browser.
 * - Web: opens a new tab with noopener/noreferrer.
 */
export async function openExternalUrl(
  url: string,
  event?: { preventDefault: () => void }
): Promise<void> {
  if (event) event.preventDefault();

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios') {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url });
      return;
    } catch (error) {
      console.warn('[links] In-app browser unavailable; opening system browser.', error);
      window.location.href = url;
      return;
    }
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
