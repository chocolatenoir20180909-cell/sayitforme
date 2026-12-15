/**
 * Compresses an uploaded image client-side via HTML5 Canvas.
 * Rule: max dimension <= 1080px, JPEG quality 0.7.
 * Never uploads raw or uncompressed files to external hosts.
 */
export async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selected file is not an image.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1080;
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
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Failed to create Canvas context.'));
            return;
          }

          // Render image onto Canvas
          ctx.drawImage(img, 0, 0, width, height);

          // Export as JPEG with 0.7 quality
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(compressedDataUrl);
        } catch (err) {
          reject(new Error('Failed to process image on device canvas.'));
        }
      };

      img.onerror = () => {
        reject(new Error('Failed to load image for compression.'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Failed to read selected image file.'));
    };

    reader.readAsDataURL(file);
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
