import { computeTight4By3Crop, drawImageHighQuality } from './vehicleImageTools';

export interface CloudinaryConfig {
  provider: 'cloudinary';
  cloudName: string;
  uploadPreset: string;
  source?: 'env' | 'firestore';
}

export function getEnvCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '')
    .trim()
    .toLowerCase();
  const uploadPreset = String(import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim();
  if (!cloudName || !uploadPreset) return null;
  if (!/^[a-z0-9_-]+$/.test(cloudName)) return null;
  if (!/^[a-zA-Z0-9_.-]+$/.test(uploadPreset)) return null;
  return {
    provider: 'cloudinary',
    cloudName,
    uploadPreset,
    source: 'env',
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

async function prepareImageBlobForCloudinary(
  input: File | string,
  maxDimension = 1600,
  quality = 0.88
): Promise<Blob | string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return input;
  }

  // Keep animated GIFs or SVGs as-is
  if (input instanceof File && (input.type === 'image/svg+xml' || input.type === 'image/gif')) {
    return input;
  }

  let objectUrl: string | null = null;
  try {
    const src =
      input instanceof File
        ? (objectUrl = URL.createObjectURL(input))
        : input;

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
        el.crossOrigin = 'anonymous';
      }
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = src;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return input;

    const { sx, sy, sw, sh } = computeTight4By3Crop(img);
    const targetW = Math.min(maxDimension, Math.max(1, sw));
    const targetH = Math.max(1, Math.round((targetW * 3) / 4));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return input;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    drawImageHighQuality(ctx, img, sx, sy, sw, sh, targetW, targetH);

    const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
    if (webpBlob && webpBlob.size > 0) {
      return webpBlob;
    }

    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
    if (jpegBlob && jpegBlob.size > 0) {
      return jpegBlob;
    }

    return input;
  } catch {
    return input;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export async function uploadImageToCloudinary(
  input: File | string,
  config: CloudinaryConfig,
  folder = 'pjs-ventures/vehicles'
): Promise<string> {
  const cleanCloud = config.cloudName.trim().toLowerCase();
  const cleanPreset = config.uploadPreset.trim();
  if (!cleanCloud || !cleanPreset) {
    throw new Error('Cloudinary Cloud Name and Unsigned Upload Preset are required.');
  }

  const prepared = await prepareImageBlobForCloudinary(input);
  const formData = new FormData();

  if (prepared instanceof Blob) {
    const ext = prepared.type.includes('webp')
      ? 'webp'
      : prepared.type.includes('png')
        ? 'png'
        : 'jpg';
    const filename =
      input instanceof File
        ? input.name.replace(/\.[^.]+$/, '') + `.${ext}`
        : `vehicle-photo.${ext}`;
    formData.append('file', prepared, filename);
  } else {
    formData.append('file', prepared);
  }

  formData.append('upload_preset', cleanPreset);
  if (folder) {
    formData.append('folder', folder);
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cleanCloud)}/image/upload`;
  const res = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const payload = (await res.json().catch(() => null)) as
    | { secure_url?: string; error?: { message?: string } }
    | null;

  if (!res.ok || !payload?.secure_url) {
    const rawMsg = payload?.error?.message || '';
    const lower = rawMsg.toLowerCase();
    if (lower.includes('unknown api key') || lower.includes('unsigned')) {
      throw new Error(
        `Cloudinary rejected the upload ("${rawMsg}"). Click "Update / Disconnect" and verify: (1) Cloud Name ("${cleanCloud}") matches your lowercase Cloud Name on Cloudinary Dashboard, and (2) Preset "${cleanPreset}" has Signing Mode set to "Unsigned" (not "Signed").`
      );
    }
    const msg =
      rawMsg ||
      `Cloudinary upload failed (HTTP ${res.status}). Check your Cloud Name and ensure the Upload Preset signing mode is set to "Unsigned".`;
    throw new Error(msg);
  }

  return payload.secure_url;
}

export async function testCloudinaryPreset(
  cloudName: string,
  uploadPreset: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanCloud = cloudName.trim().toLowerCase();
  const cleanPreset = uploadPreset.trim();
  if (!/^[a-z0-9_-]+$/.test(cleanCloud)) {
    return {
      ok: false,
      error: 'Cloud Name can only contain letters, numbers, underscores, and hyphens (e.g. dxyz123abc).',
    };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleanPreset)) {
    return {
      ok: false,
      error: 'Upload Preset name is invalid. Remove spaces or special symbols.',
    };
  }

  try {
    // 1x1 transparent PNG data URI for instant unsigned preset verification
    const probePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const formData = new FormData();
    formData.append('file', probePng);
    formData.append('upload_preset', cleanPreset);
    formData.append('folder', 'pjs-ventures/test');

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cleanCloud)}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );
    const data = (await res.json().catch(() => null)) as
      | { secure_url?: string; error?: { message?: string } }
      | null;

    if (!res.ok || !data?.secure_url) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      const lower = errMsg.toLowerCase();
      if (lower.includes('unsigned') || lower.includes('unknown api key')) {
        return {
          ok: false,
          error:
            `Cloudinary rejected the check ("${errMsg}"). Confirm your exact lowercase Cloud Name from the Cloudinary Dashboard, and set Signing Mode to "Unsigned" in Settings -> Upload -> Upload presets.`,
        };
      }
      return { ok: false, error: errMsg };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not reach Cloudinary API. Check your internet connection and try again.',
    };
  }
}
