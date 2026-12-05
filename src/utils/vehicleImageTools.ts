import { useEffect, useState } from 'react';

const MAX_CACHE_SIZE = 250;
const normalizedImageCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string>>();

function rememberNormalized(key: string, value: string) {
  if (normalizedImageCache.size >= MAX_CACHE_SIZE) {
    const firstKey = normalizedImageCache.keys().next().value;
    if (firstKey !== undefined) {
      normalizedImageCache.delete(firstKey);
    }
  }
  normalizedImageCache.set(key, value);
}

function isBorderPixel(
  r: number,
  g: number,
  b: number,
  a: number,
  mode: 'light' | 'dark'
): boolean {
  if (a < 20) return true;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (mode === 'light') {
    return minC >= 224 && maxC - minC <= 26;
  }
  return maxC <= 20 && maxC - minC <= 18;
}

/**
 * Detects uniform white / near-white / black letterbox margins around an image
 * and returns safe source crop coordinates in original pixel space, normalized to 4:3.
 */
export function computeTight4By3Crop(img: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  trimmed: boolean;
} {
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    return { sx: 0, sy: 0, sw: origW || 1, sh: origH || 1, trimmed: false };
  }

  let trimTop = 0;
  let trimBottom = 0;
  let trimLeft = 0;
  let trimRight = 0;
  let trimmed = false;

  try {
    const sampleScale = Math.min(1, 220 / Math.max(origW, origH));
    const swSample = Math.max(8, Math.round(origW * sampleScale));
    const shSample = Math.max(8, Math.round(origH * sampleScale));

    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = swSample;
    probeCanvas.height = shSample;
    const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

    if (probeCtx) {
      probeCtx.fillStyle = '#FFFFFF';
      probeCtx.fillRect(0, 0, swSample, shSample);
      probeCtx.drawImage(img, 0, 0, swSample, shSample);
      const { data } = probeCtx.getImageData(0, 0, swSample, shSample);

      const maxTrimY = Math.floor(shSample * 0.36);
      const maxTrimX = Math.floor(swSample * 0.36);
      const rowThreshold = 0.93;
      const colThreshold = 0.93;

      const detectRowTrim = (
        fromStart: boolean,
        mode: 'light' | 'dark'
      ): number => {
        let count = 0;
        for (let step = 0; step < maxTrimY; step++) {
          const y = fromStart ? step : shSample - 1 - step;
          let borderHits = 0;
          for (let x = 0; x < swSample; x++) {
            const idx = (y * swSample + x) * 4;
            if (
              isBorderPixel(
                data[idx],
                data[idx + 1],
                data[idx + 2],
                data[idx + 3],
                mode
              )
            ) {
              borderHits++;
            }
          }
          if (borderHits / swSample >= rowThreshold) {
            count++;
          } else {
            break;
          }
        }
        return count;
      };

      const detectColTrim = (
        fromStart: boolean,
        mode: 'light' | 'dark',
        yStart: number,
        yEnd: number
      ): number => {
        const spanH = Math.max(1, yEnd - yStart);
        let count = 0;
        for (let step = 0; step < maxTrimX; step++) {
          const x = fromStart ? step : swSample - 1 - step;
          let borderHits = 0;
          for (let y = yStart; y < yEnd; y++) {
            const idx = (y * swSample + x) * 4;
            if (
              isBorderPixel(
                data[idx],
                data[idx + 1],
                data[idx + 2],
                data[idx + 3],
                mode
              )
            ) {
              borderHits++;
            }
          }
          if (borderHits / spanH >= colThreshold) {
            count++;
          } else {
            break;
          }
        }
        return count;
      };

      const topSample = Math.max(
        detectRowTrim(true, 'light'),
        detectRowTrim(true, 'dark')
      );
      const bottomSample = Math.max(
        detectRowTrim(false, 'light'),
        detectRowTrim(false, 'dark')
      );

      const yStart = Math.min(shSample - 4, topSample);
      const yEnd = Math.max(yStart + 4, shSample - bottomSample);

      const leftSample = Math.max(
        detectColTrim(true, 'light', yStart, yEnd),
        detectColTrim(true, 'dark', yStart, yEnd)
      );
      const rightSample = Math.max(
        detectColTrim(false, 'light', yStart, yEnd),
        detectColTrim(false, 'dark', yStart, yEnd)
      );

      // Add a tiny 1-sample anti-alias buffer when meaningful border padding was found
      const padIfTrimmed = (n: number) => (n >= 2 ? n + 1 : 0);
      trimTop = Math.round((padIfTrimmed(topSample) / shSample) * origH);
      trimBottom = Math.round((padIfTrimmed(bottomSample) / shSample) * origH);
      trimLeft = Math.round((padIfTrimmed(leftSample) / swSample) * origW);
      trimRight = Math.round((padIfTrimmed(rightSample) / swSample) * origW);

      if (
        origW - trimLeft - trimRight >= origW * 0.45 &&
        origH - trimTop - trimBottom >= origH * 0.45 &&
        (trimTop > 2 || trimBottom > 2 || trimLeft > 2 || trimRight > 2)
      ) {
        trimmed = true;
      } else {
        trimTop = 0;
        trimBottom = 0;
        trimLeft = 0;
        trimRight = 0;
      }
    }
  } catch {
    // Tainted canvas or unsupported source — fall back to centered 4:3 crop
  }

  let sx = trimLeft;
  let sy = trimTop;
  let sw = Math.max(1, origW - trimLeft - trimRight);
  let sh = Math.max(1, origH - trimTop - trimBottom);

  // Center-crop trimmed region to uniform 4:3 aspect ratio
  const targetRatio = 4 / 3;
  const currentRatio = sw / sh;

  if (Math.abs(currentRatio - targetRatio) > 0.025) {
    if (currentRatio > targetRatio) {
      const targetSw = Math.max(1, Math.round(sh * targetRatio));
      sx += Math.round((sw - targetSw) / 2);
      sw = targetSw;
    } else {
      const targetSh = Math.max(1, Math.round(sw / targetRatio));
      sy += Math.round((sh - targetSh) / 2);
      sh = targetSh;
    }
  }

  return { sx, sy, sw, sh, trimmed };
}

/**
 * Progressive high-quality canvas resampling to prevent aliasing / pixelation
 * when downscaling large camera or smartphone photos by more than 2x.
 */
export function drawImageHighQuality(
  targetCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  outW: number,
  outH: number
) {
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';

  // If downscaling by <= 2x in both axes, a single high-quality pass is sharp
  if (sw <= outW * 2 && sh <= outH * 2) {
    targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    return;
  }

  let curW = Math.max(outW, Math.round(sw / 2));
  let curH = Math.max(outH, Math.round(sh / 2));
  let curCanvas = document.createElement('canvas');
  curCanvas.width = curW;
  curCanvas.height = curH;
  let curCtx = curCanvas.getContext('2d');
  if (!curCtx) {
    targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    return;
  }
  curCtx.imageSmoothingEnabled = true;
  curCtx.imageSmoothingQuality = 'high';
  curCtx.drawImage(img, sx, sy, sw, sh, 0, 0, curW, curH);

  while (curW * 0.5 > outW && curH * 0.5 > outH) {
    const nextW = Math.max(outW, Math.round(curW / 2));
    const nextH = Math.max(outH, Math.round(curH / 2));
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext('2d');
    if (!nextCtx) break;
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = 'high';
    nextCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    curCanvas = nextCanvas;
    curCtx = nextCtx;
    curW = nextW;
    curH = nextH;
  }

  targetCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, outW, outH);
}

/**
 * Encodes a canvas into the smallest crisp format supported by the browser (prefers WebP, falls back to JPEG).
 */
export function encodeCanvasCompact(
  canvas: HTMLCanvasElement,
  quality = 0.86
): string {
  const safeQ = Math.min(0.95, Math.max(0.4, quality));
  let webp = '';
  try {
    webp = canvas.toDataURL('image/webp', safeQ);
  } catch {
    webp = '';
  }

  let jpeg = '';
  try {
    jpeg = canvas.toDataURL('image/jpeg', safeQ);
  } catch {
    jpeg = '';
  }

  const validWebp = webp.startsWith('data:image/webp') ? webp : '';
  const validJpeg = jpeg.startsWith('data:image/jpeg') ? jpeg : '';

  if (validWebp && validJpeg) {
    return validWebp.length <= validJpeg.length ? validWebp : validJpeg;
  }
  return validWebp || validJpeg;
}

/**
 * Renders a trimmed, uniform 4:3 data URL from any image source if CORS permits.
 */
export async function normalizeVehicleImageUrl(
  src: string,
  maxWidth = 1600,
  quality = 0.9
): Promise<string> {
  if (!src || typeof window === 'undefined' || typeof document === 'undefined') {
    return src;
  }

  // Cloudinary URLs uploaded through the portal are already cropped 4:3 and served crisply by CDN
  if (src.includes('res.cloudinary.com/')) {
    return src;
  }

  const cached = normalizedImageCache.get(src);
  if (cached) return cached;

  const existingPromise = inFlightRequests.get(src);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<string> => {
    try {
      const isDataOrSameOrigin =
        src.startsWith('data:image/') ||
        src.startsWith('blob:') ||
        src.startsWith('/');

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        if (!isDataOrSameOrigin) {
          el.crossOrigin = 'anonymous';
        }
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = src;
      });

      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      if (!origW || !origH) return src;

      const { sx, sy, sw, sh, trimmed } = computeTight4By3Crop(img);
      const ratioDiff = Math.abs(origW / origH - 4 / 3);

      // Keep clean uploaded/already-4:3 photos untouched so we never double-compress
      if (!trimmed && ratioDiff <= 0.03 && origW <= maxWidth * 1.2) {
        rememberNormalized(src, src);
        return src;
      }

      const outW = Math.min(maxWidth, sw);
      const outH = Math.max(1, Math.round((outW * 3) / 4));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return src;

      drawImageHighQuality(ctx, img, sx, sy, sw, sh, outW, outH);
      const output = encodeCanvasCompact(canvas, quality);
      if (output) {
        rememberNormalized(src, output);
        return output;
      }
      return src;
    } catch {
      rememberNormalized(src, src);
      return src;
    } finally {
      inFlightRequests.delete(src);
    }
  })();

  inFlightRequests.set(src, task);
  return task;
}

/**
 * React hook returning a whitespace-trimmed, uniform 4:3 image URL.
 */
export function useNormalizedVehicleImage(src: string): string {
  const [resolved, setResolved] = useState<string>(
    () => normalizedImageCache.get(src) || src
  );

  useEffect(() => {
    if (!src) {
      setResolved('');
      return;
    }
    const cached = normalizedImageCache.get(src);
    if (cached) {
      setResolved(cached);
      return;
    }
    setResolved(src);
    let cancelled = false;
    void normalizeVehicleImageUrl(src).then((out) => {
      if (!cancelled && out) {
        setResolved(out);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return resolved;
}
