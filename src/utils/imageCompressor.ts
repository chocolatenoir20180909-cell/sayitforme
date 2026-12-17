/**
 * Client-side image preparation for screenshots.
 * Rule: compress on the device before sending anything (max dimension <= 800px, JPEG quality 0.72).
 * Raw files never leave the device.
 */

export const MAX_IMAGE_DIMENSION = 800;
export const JPEG_EXPORT_QUALITY = 0.72;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const;

export const IMAGE_ERRORS = {
  unsupported: 'Unsupported file format. Please upload a JPG, PNG, or WebP screenshot.',
  empty: 'That file looks empty. Please choose a clear screenshot and try again.',
  unreadable:
    "We couldn't open that image — it may be damaged. Please choose a clearer screenshot and try again.",
  process:
    "We couldn't process that image. Please choose a clearer screenshot and try again.",
} as const;

const ALLOWED_EXTENSION = /\.(jpe?g|png|webp|heic)$/i;

/**
 * Only JPG / PNG / WebP / HEIC screenshots are accepted.
 * Some mobile pickers report an empty MIME type, so the file extension is used as a fallback.
 */
export function isSupportedImageFile(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)) return true;
  if (!type) return ALLOWED_EXTENSION.test(file.name || '');
  return false;
}

export async function compressImage(file: File): Promise<string> {
  // Intercept wrong formats and empty files before touching the decoder.
  if (!isSupportedImageFile(file)) {
    throw new Error(IMAGE_ERRORS.unsupported);
  }
  if (!file.size) {
    throw new Error(IMAGE_ERRORS.empty);
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      reject(new Error(message));
    };
    const done = (value: string) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    try {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const result = e.target?.result;
          if (typeof result !== 'string' || result.length === 0) {
            fail(IMAGE_ERRORS.unreadable);
            return;
          }

          const img = new Image();

          img.onload = () => {
            try {
              if (!img.width || !img.height) {
                fail(IMAGE_ERRORS.unreadable);
                return;
              }

              const maxDim = MAX_IMAGE_DIMENSION;
              let width = img.width;
              let height = img.height;

              if (width > maxDim || height > maxDim) {
                if (width > height) {
                  height = Math.round((height * maxDim) / width);
                  width = maxDim;
                } else {
                  width = Math.round((width * maxDim) / height);
                  height = maxDim;
                }
              }

              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, width);
              canvas.height = Math.max(1, height);

              const ctx = canvas.getContext('2d');
              if (!ctx) {
                fail(IMAGE_ERRORS.process);
                return;
              }

              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

              const compressedDataUrl = canvas.toDataURL('image/jpeg', JPEG_EXPORT_QUALITY);
              if (
                typeof compressedDataUrl !== 'string' ||
                !compressedDataUrl.startsWith('data:image/jpeg') ||
                compressedDataUrl.length < 32
              ) {
                fail(IMAGE_ERRORS.unreadable);
                return;
              }

              done(compressedDataUrl);
            } catch {
              fail(IMAGE_ERRORS.process);
            }
          };

          img.onerror = () => fail(IMAGE_ERRORS.unreadable);
          img.src = result;
        } catch {
          fail(IMAGE_ERRORS.unreadable);
        }
      };

      reader.onerror = () => fail(IMAGE_ERRORS.unreadable);
      reader.onabort = () => fail(IMAGE_ERRORS.unreadable);

      reader.readAsDataURL(file);
    } catch {
      fail(IMAGE_ERRORS.unreadable);
    }
  });
}

/**
 * Triggers lightweight haptic feedback if supported by browser/Capacitor.
 */
export function triggerHaptic() {
  if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
    try {
      navigator.vibrate(50);
    } catch {
      // Ignore fallback if vibration fails or disabled by policy
    }
  }
}
