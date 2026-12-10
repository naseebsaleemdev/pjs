import { BodyType } from '../types/vehicle';

const INVISIBLE_FORMAT_RE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g;
const SPECIAL_SPACE_RE = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;
const HTML_TAG_RE = /<[^>]*>/g;

export const AUCTION_GRADE_OPTIONS: { value: string; label: string }[] = [
  { value: 'S', label: 'S — Brand New / Unregistered' },
  { value: '6.0', label: '6.0 — Virtually New' },
  { value: '5.0', label: '5.0 — Showroom / Low Mileage' },
  { value: '4.5', label: '4.5 — Very Clean' },
  { value: '4.0', label: '4.0 — Good Condition' },
  { value: '3.5', label: '3.5 — Fair / Average' },
  { value: '3.0', label: '3.0 — Noticeable Wear' },
  { value: '2.5', label: '2.5 — Heavy Wear' },
  { value: '2.0', label: '2.0 — Rough Condition' },
  { value: '1.0', label: '1.0 — Modified / Flood / Hail' },
  { value: 'R', label: 'R — Repaired Panel' },
  { value: 'RA', label: 'RA — Minor Repaired Panel' },
  { value: 'RB', label: 'RB — Major Repaired Panel' },
  { value: 'A', label: 'A — Special / Heavy Repair' },
  { value: '***', label: '*** — Non-Runner / Salvage' },
];

export const CONDITION_SUBGRADE_OPTIONS: string[] = [
  'S',
  'A',
  'B',
  'C',
  'D',
  'E',
  '5',
  '4.5',
  '4',
  '3.5',
  '3',
  '2',
  '1',
];

function decodeCommonEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function stripRichFormattingArtifacts(input: string): string {
  return decodeCommonEntities(
    input
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
      .replace(HTML_TAG_RE, '')
  )
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1');
}

/**
 * Normalizes copied/pasted vehicle text into clean single-line plain ASCII/NFKC text.
 * Converts Unicode Mathematical Bold/Italic/Serif/Sans/Fullwidth characters (e.g. "𝐓𝐨𝐲𝐨𝐭𝐚" -> "Toyota"),
 * strips HTML tags, invisible zero-width formatting characters, and extra whitespace.
 */
export function normalizePlainText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const nfkc = String(raw).normalize('NFKC');
  return stripRichFormattingArtifacts(nfkc)
    .replace(INVISIBLE_FORMAT_RE, '')
    .replace(SPECIAL_SPACE_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes multi-line assessment notes / comments to plain NFKC text with uniform spacing
 * while preserving deliberate line breaks.
 */
export function normalizeMultilinePlainText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const nfkc = String(raw).normalize('NFKC');
  return stripRichFormattingArtifacts(nfkc)
    .replace(/\r\n?/g, '\n')
    .replace(INVISIBLE_FORMAT_RE, '')
    .replace(SPECIAL_SPACE_RE, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const VALID_BODY_TYPES: Exclude<BodyType, 'All'>[] = [
  'SUV',
  'SUV/Crossover',
  'Pickup Truck',
  'Van',
  'Mini Van',
  'Van / Mini Van',
  'Sedan',
  'Bus',
  'Hatchback',
  'Coupe',
  'Convertible',
  'Station Wagon',
  'Mini Bus',
  'Machinery',
  'Forklift',
  'Tractor',
  'Tractor Head',
  'Motorcycle',
];

/**
 * Canonicalizes legacy or stylized body types (Pickup / Truck -> Pickup Truck, Wagon -> Station Wagon).
 */
export function normalizeBodyType(raw: unknown): Exclude<BodyType, 'All'> {
  const clean = normalizePlainText(raw);
  const key = clean.toLowerCase();
  if (
    key === 'pickup' ||
    key === 'pick up' ||
    key === 'pick-up' ||
    key === 'truck' ||
    key === 'pickup truck' ||
    key === 'pick up truck' ||
    key === 'pick-up truck'
  ) {
    return 'Pickup Truck';
  }
  if (
    key === 'wagon' ||
    key === 'station wagon' ||
    key === 'stationwagon' ||
    key === 'station-wagon' ||
    key === 'estate'
  ) {
    return 'Station Wagon';
  }
  const exact = VALID_BODY_TYPES.find((bt) => bt.toLowerCase() === key);
  return exact || 'SUV';
}

const MAKE_KEY_ALIASES: Record<string, string> = {
  MERCEDES: 'MERCEDESBENZ',
  MB: 'MERCEDESBENZ',
  MERCEDESBENZ: 'MERCEDESBENZ',
  VW: 'VOLKSWAGEN',
  VOLKSWAGEN: 'VOLKSWAGEN',
  LANDROVER: 'LANDROVER',
  RENAULTSAMSUNG: 'RENAULTSAMSUNG',
  MINICOOPER: 'MINI',
  MINI: 'MINI',
  ROLLSROYCE: 'ROLLSROYCE',
  ALFAROMEO: 'ALFAROMEO',
  ASTONMARTIN: 'ASTONMARTIN',
};

const CANONICAL_MAKE_LABELS: Record<string, string> = {
  MERCEDESBENZ: 'Mercedes-Benz',
  LANDROVER: 'Land Rover',
  RENAULTSAMSUNG: 'Renault Samsung',
  ROLLSROYCE: 'Rolls-Royce',
  ALFAROMEO: 'Alfa Romeo',
  ASTONMARTIN: 'Aston Martin',
  VOLKSWAGEN: 'Volkswagen',
};

/**
 * Returns an alphanumeric comparison key for vehicle makes so punctuation/spacing/alias
 * variants like "MERCEDES-BENZ", "MERCEDES BENZ", and "Mercedes" collapse to one entry.
 */
export function getMakeComparisonKey(raw: unknown): string {
  const clean = normalizePlainText(raw).toUpperCase();
  if (!clean) return '';
  const collapsed = clean.replace(/[^A-Z0-9]/g, '');
  if (!collapsed) return clean;
  return MAKE_KEY_ALIASES[collapsed] || collapsed;
}

/**
 * Normalizes known hyphenated or abbreviated make names (e.g. "MERCEDES BENZ" -> "Mercedes-Benz")
 * while keeping clean plain spacing for all other makes.
 */
export function normalizeMakeName(raw: unknown): string {
  const clean = normalizePlainText(raw);
  if (!clean) return '';
  const key = getMakeComparisonKey(clean);
  if (CANONICAL_MAKE_LABELS[key]) {
    return CANONICAL_MAKE_LABELS[key];
  }
  return clean;
}
