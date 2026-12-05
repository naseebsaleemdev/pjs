import { Vehicle } from '../types/vehicle';
import { dedupeVehicles } from '../utils/vehicleDedupe';
import {
  computeTight4By3Crop,
  drawImageHighQuality,
  encodeCanvasCompact,
} from '../utils/vehicleImageTools';

export interface InventoryRecord {
  initialized: boolean;
  updatedAt: number;
  vehicles: Vehicle[];
}

export interface PersistResult {
  savedToServer: boolean;
  savedToDevice: boolean;
  error?: string;
}

const VEHICLES_STORAGE_KEY = 'pjs_venture_vehicles_v2';
const VEHICLES_META_KEY = 'pjs_venture_vehicles_meta_v2';
const LEGACY_VEHICLES_STORAGE_KEY = 'pjs_venture_vehicles_v1';

const IDB_NAME = 'pjs_venture_store';
const IDB_VERSION = 1;
const IDB_STORE = 'kv';
const IDB_VEHICLES_KEY = 'vehicles_record';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file as data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses local uploaded photos into crisp, storage-friendly JPEGs
 * so multi-photo vehicles stay well within browser & API limits.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1600,
  quality = 0.9
): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return readFileAsDataUrl(file);
  }

  // Keep small SVGs or GIFs untouched
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return readFileAsDataUrl(file);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return readFileAsDataUrl(file);
    }

    const { sx, sy, sw, sh } = computeTight4By3Crop(img);
    const targetW = Math.min(maxDimension, Math.max(1, sw));
    const targetH = Math.max(1, Math.round((targetW * 3) / 4));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return readFileAsDataUrl(file);
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    drawImageHighQuality(ctx, img, sx, sy, sw, sh, targetW, targetH);

    const compressed = encodeCanvasCompact(canvas, quality);
    if (compressed) {
      return compressed;
    }
    return readFileAsDataUrl(file);
  } catch {
    return readFileAsDataUrl(file);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadInventoryFromLocalStorage(
  seedVehicles: Vehicle[]
): InventoryRecord | null {
  try {
    const raw = localStorage.getItem(VEHICLES_STORAGE_KEY);
    const metaRaw = localStorage.getItem(VEHICLES_META_KEY);
    let updatedAt = 0;
    if (metaRaw) {
      const meta = JSON.parse(metaRaw) as { updatedAt?: number };
      if (typeof meta?.updatedAt === 'number') {
        updatedAt = meta.updatedAt;
      }
    }

    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return {
          initialized: true,
          updatedAt: updatedAt || 1,
          vehicles: dedupeVehicles(parsed as Vehicle[]).uniqueVehicles,
        };
      }
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as InventoryRecord).vehicles)
      ) {
        const rec = parsed as InventoryRecord;
        return {
          initialized: Boolean(rec.initialized ?? true),
          updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : updatedAt || 1,
          vehicles: dedupeVehicles(rec.vehicles).uniqueVehicles,
        };
      }
    }

    const legacy = localStorage.getItem(LEGACY_VEHICLES_STORAGE_KEY);
    if (legacy !== null) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy)) {
        const seedIds = new Set(seedVehicles.map((v) => v.id));
        const customUnits = parsedLegacy.filter(
          (v): v is Vehicle =>
            Boolean(v && typeof v.id === 'string' && !seedIds.has(v.id))
        );
        return {
          initialized: customUnits.length > 0,
          updatedAt: customUnits.length > 0 ? 1 : 0,
          vehicles: dedupeVehicles([...customUnits, ...seedVehicles]).uniqueVehicles,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveInventoryToLocalStorage(record: InventoryRecord): boolean {
  const writeMeta = () => {
    localStorage.setItem(
      VEHICLES_META_KEY,
      JSON.stringify({ initialized: record.initialized, updatedAt: record.updatedAt })
    );
  };

  try {
    localStorage.setItem(VEHICLES_STORAGE_KEY, JSON.stringify(record.vehicles));
    writeMeta();
    return true;
  } catch {
    // Tier 2 fallback: store cover image only without full multi-photo gallery arrays
    try {
      const coverOnly = record.vehicles.map((v) => ({
        ...v,
        galleryImages: v.imageUrl ? [v.imageUrl] : [],
      }));
      localStorage.setItem(VEHICLES_STORAGE_KEY, JSON.stringify(coverOnly));
      writeMeta();
      return true;
    } catch {
      // Tier 3 fallback: strip base64 data URLs beyond top 12 units so metadata and stock list remain cached
      try {
        const lightweight = record.vehicles.map((v, idx) => {
          const keepInlineCover =
            idx < 12 || !v.imageUrl?.startsWith('data:image/');
          const safeCover = keepInlineCover ? v.imageUrl : '';
          return {
            ...v,
            imageUrl: safeCover,
            galleryImages: safeCover ? [safeCover] : [],
          };
        });
        localStorage.setItem(VEHICLES_STORAGE_KEY, JSON.stringify(lightweight));
        writeMeta();
        return true;
      } catch {
        // QuotaExceededError or private mode — IndexedDB and Firestore still hold full data
        return false;
      }
    }
  }
}

function openInventoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadInventoryFromIdb(): Promise<InventoryRecord | null> {
  try {
    const db = await openInventoryDb();
    return await new Promise<InventoryRecord | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_VEHICLES_KEY);
      req.onsuccess = () => {
        const val = req.result as InventoryRecord | undefined;
        if (val && Array.isArray(val.vehicles)) {
          resolve({
            initialized: Boolean(val.initialized),
            updatedAt: typeof val.updatedAt === 'number' ? val.updatedAt : 0,
            vehicles: val.vehicles,
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveInventoryToIdb(record: InventoryRecord): Promise<boolean> {
  try {
    const db = await openInventoryDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(record, IDB_VEHICLES_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function fetchInventoryFromServer(): Promise<InventoryRecord | null> {
  try {
    const res = await fetch('/api/inventory', {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as Partial<InventoryRecord>;
    if (
      typeof data.initialized === 'boolean' &&
      Array.isArray(data.vehicles)
    ) {
      return {
        initialized: data.initialized,
        updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
        vehicles: data.vehicles,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveInventoryToServer(
  vehicles: Vehicle[],
  authToken: string
): Promise<{ ok: boolean; updatedAt?: number; error?: string }> {
  try {
    const res = await fetch('/api/inventory', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ vehicles }),
    });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json')
      ? ((await res.json()) as { ok?: boolean; updatedAt?: number; error?: string })
      : null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || `Server save failed (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while saving inventory to server.',
    };
  }
}
