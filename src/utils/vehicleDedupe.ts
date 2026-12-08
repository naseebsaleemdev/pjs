import { Vehicle } from '../types/vehicle';
import { normalizePlainText } from './textNormalize';

const GENERIC_CHASSIS_VALUES = new Set([
  '',
  'N/A',
  'NA',
  'NONE',
  '-',
  '--',
  'UNKNOWN',
  'TBD',
]);

function normText(value: unknown): string {
  return normalizePlainText(value).toUpperCase();
}

export function sanitizeVehicleDocId(rawId: string): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 128);
  return cleaned || `pjv-unit-${Date.now()}`;
}

export function getNextUniqueStockNo(vehicles: Vehicle[]): string {
  let maxNum = 84500;
  for (const v of vehicles) {
    const match = String(v.stockNo || '').match(/(\d{4,7})/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum && n < 9999999) {
        maxNum = n;
      }
    }
  }
  return `PJV-${maxNum + 1}`;
}

function hasSpecificChassisCode(rawChassis: unknown): string | null {
  const clean = normText(rawChassis);
  if (GENERIC_CHASSIS_VALUES.has(clean)) return null;
  if (clean.length < 5) return null;
  if (!/\d/.test(clean)) return null;
  return clean;
}

function getVehicleCompletenessScore(v: Vehicle): number {
  let score = 0;
  if (v.auctionSheet?.enabled) score += 25;
  if (v.auctionSheet?.comments?.trim()) score += 8;
  if (
    v.auctionSheet?.panelMarks &&
    Object.keys(v.auctionSheet.panelMarks).length > 0
  ) {
    score += 8;
  }
  const galleryCount = Array.isArray(v.galleryImages)
    ? v.galleryImages.filter(Boolean).length
    : 0;
  score += Math.max(v.photoCount ?? 0, galleryCount) * 3;
  if (v.imageUrl && v.imageUrl.trim().length > 0) score += 10;
  if (v.features && v.features.length > 0) score += Math.min(10, v.features.length);
  if (v.inspectorNote && v.inspectorNote.trim().length > 10) score += 4;
  return score;
}

function getIdTimestamp(id: string): number {
  const tail = String(id || '').split('-').pop() || '';
  const n = Number(tail);
  return Number.isFinite(n) && n > 1000000000 ? n : 0;
}

function pickCanonicalWinner(a: Vehicle, b: Vehicle): [Vehicle, Vehicle] {
  const scoreA = getVehicleCompletenessScore(a);
  const scoreB = getVehicleCompletenessScore(b);
  if (scoreA !== scoreB) {
    return scoreA > scoreB ? [a, b] : [b, a];
  }
  const tsA = getIdTimestamp(a.id);
  const tsB = getIdTimestamp(b.id);
  if (tsA !== tsB) {
    return tsA > tsB ? [a, b] : [b, a];
  }
  return [a, b];
}

function mergeMissingDetails(winner: Vehicle, duplicate: Vehicle): Vehicle {
  let next = winner;

  const winnerGallery = (winner.galleryImages || []).filter(Boolean);
  const dupGallery = (duplicate.galleryImages || []).filter(Boolean);
  if (winnerGallery.length === 0 && dupGallery.length > 0) {
    next = {
      ...next,
      galleryImages: dupGallery,
      photoCount: Math.max(next.photoCount ?? 0, duplicate.photoCount ?? dupGallery.length),
    };
  }
  if (!next.imageUrl && duplicate.imageUrl) {
    next = { ...next, imageUrl: duplicate.imageUrl };
  }
  if (!next.auctionSheet && duplicate.auctionSheet) {
    next = { ...next, auctionSheet: duplicate.auctionSheet };
  }
  if ((!next.features || next.features.length === 0) && duplicate.features?.length) {
    next = { ...next, features: duplicate.features };
  }
  if (!next.inspectorNote && duplicate.inspectorNote) {
    next = { ...next, inspectorNote: duplicate.inspectorNote };
  }
  return next;
}

export function areVehiclesDuplicate(a: Vehicle, b: Vehicle): boolean {
  const idA = normText(a.id);
  const idB = normText(b.id);
  if (idA && idA === idB) return true;

  const safeA = sanitizeVehicleDocId(a.id);
  const safeB = sanitizeVehicleDocId(b.id);
  if (safeA === safeB) return true;

  const makeA = normText(a.make);
  const makeB = normText(b.make);
  const modelA = normText(a.model);
  const modelB = normText(b.model);
  const yearA = Number(a.year) || 0;
  const yearB = Number(b.year) || 0;

  if (!makeA || !makeB || makeA !== makeB || yearA !== yearB) {
    return false;
  }

  const chassisA = hasSpecificChassisCode(a.chassisCode);
  const chassisB = hasSpecificChassisCode(b.chassisCode);
  if (chassisA && chassisB && chassisA === chassisB) {
    if (modelA === modelB) return true;
    const stockA = normText(a.stockNo);
    const stockB = normText(b.stockNo);
    if (stockA && stockA !== 'PJV-UNIT' && stockA === stockB) return true;
  }

  const stockA = normText(a.stockNo);
  const stockB = normText(b.stockNo);
  if (
    stockA &&
    stockA !== 'PJV-UNIT' &&
    stockA === stockB &&
    modelA === modelB
  ) {
    return true;
  }

  // Exact full-spec clone check (covers vehicles where chassisCode was left short or N/A)
  if (
    modelA === modelB &&
    normText(a.trim) === normText(b.trim) &&
    normText(a.bodyType) === normText(b.bodyType) &&
    Number(a.mileageKm) === Number(b.mileageKm) &&
    Number(a.fobUsd) === Number(b.fobUsd) &&
    normText(a.yardPort) === normText(b.yardPort) &&
    normText(a.chassisCode) === normText(b.chassisCode)
  ) {
    return true;
  }

  return false;
}

export function dedupeVehicles(vehicles: Vehicle[]): {
  uniqueVehicles: Vehicle[];
  duplicateIds: string[];
  duplicateCount: number;
} {
  const uniqueVehicles: Vehicle[] = [];
  const duplicateIds: string[] = [];

  for (const rawItem of vehicles) {
    if (!rawItem || !rawItem.id) continue;
    const matchIndex = uniqueVehicles.findIndex((existing) =>
      areVehiclesDuplicate(existing, rawItem)
    );

    if (matchIndex === -1) {
      uniqueVehicles.push(rawItem);
      continue;
    }

    const existing = uniqueVehicles[matchIndex];
    const [winnerRaw, loser] = pickCanonicalWinner(existing, rawItem);
    const mergedWinner = mergeMissingDetails(winnerRaw, loser);
    uniqueVehicles[matchIndex] = mergedWinner;

    if (loser.id && loser.id !== mergedWinner.id && !duplicateIds.includes(loser.id)) {
      duplicateIds.push(loser.id);
    }
  }

  return {
    uniqueVehicles,
    duplicateIds,
    duplicateCount: duplicateIds.length,
  };
}

export function findMatchingExistingVehicle(
  candidate: Vehicle,
  vehicles: Vehicle[],
  excludeId?: string
): Vehicle | null {
  for (const existing of vehicles) {
    if (excludeId && existing.id === excludeId) continue;
    if (areVehiclesDuplicate(existing, candidate)) {
      return existing;
    }
  }
  return null;
}
