import { Capacitor } from '@capacitor/core';

/**
 * Opens an external https URL outside the app shell.
 *
 * - Web: opens a new tab with noopener/noreferrer.
 * - iOS native (Capacitor WKWebView): Capacitor's navigation delegate hands
 *   top-level external URLs to UIApplication.open (system browser / Safari),
 *   so the page is never trapped inside an unresponsive _blank window.
 */
export function openExternalUrl(url: string, event?: { preventDefault: () => void }): void {
  if (event) event.preventDefault();

  if (Capacitor.isNativePlatform()) {
    window.location.href = url;
    return;
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
