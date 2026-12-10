import { DestinationPort, Vehicle } from '../types/vehicle';

export interface CountryImportRule {
  steering: 'RHD' | 'LHD' | 'BOTH';
  maxAgeYears?: number;
  note: string;
}

const COUNTRY_RULES: Record<string, CountryImportRule> = {
  kenya: {
    steering: 'RHD',
    maxAgeYears: 8,
    note: 'Kenya KEBS 8-year registration age limit & mandatory JEVIC/QISJ roadworthiness inspection.',
  },
  tanzania: {
    steering: 'RHD',
    maxAgeYears: 10,
    note: 'Tanzania TBS pre-shipment verification recommended; vehicles over 8–10 yrs incur extra age excise.',
  },
  uganda: {
    steering: 'RHD',
    maxAgeYears: 15,
    note: 'Uganda bans passenger vehicles older than 15 years from year of manufacture.',
  },
  zambia: {
    steering: 'RHD',
    note: 'Zambia requires JEVIC roadworthiness certificate prior to Dar es Salaam / Walvis Bay transit.',
  },
  malawi: {
    steering: 'RHD',
    note: 'RHD permitted; JEVIC inspection advised for smooth Dar es Salaam / Beira corridor clearance.',
  },
  zimbabwe: {
    steering: 'RHD',
    maxAgeYears: 10,
    note: 'Vehicles over 10 years require special ZIMRA import permit; RHD required.',
  },
  mozambique: {
    steering: 'RHD',
    note: 'Intertek / JEVIC pre-shipment inspection required before Beira or Maputo discharge.',
  },
  botswana: {
    steering: 'RHD',
    note: 'RHD accepted; transits via Durban or Walvis Bay with JEVIC/JAAI inspection.',
  },
  namibia: {
    steering: 'RHD',
    maxAgeYears: 12,
    note: 'Walvis Bay direct Ro-Ro service; RHD standard.',
  },
  'south africa': {
    steering: 'RHD',
    note: 'Letter of Authority (LOA) & transit permit required for SADC bond or local clearance.',
  },
  mauritius: {
    steering: 'RHD',
    maxAgeYears: 4,
    note: 'Mauritius enforces strict 18–48 month age window (3–4 yrs) and JEVIC pre-export inspection.',
  },
  oman: {
    steering: 'LHD',
    maxAgeYears: 7,
    note: 'Oman ROP requires LHD for local plate registration (RHD permitted only for Jebel Ali / transit re-export).',
  },
  uae: {
    steering: 'LHD',
    maxAgeYears: 10,
    note: 'LHD required for UAE RTA local registration; RHD units accepted in Jebel Ali Free Zone for re-export.',
  },
  'saudi arabia': {
    steering: 'LHD',
    maxAgeYears: 5,
    note: 'Saudi SASO permits LHD passenger vehicles up to 5 years old with energy efficiency conformity.',
  },
  jordan: {
    steering: 'LHD',
    maxAgeYears: 5,
    note: 'Aqaba Free Zone & local customs require LHD up to 5 model years.',
  },
  pakistan: {
    steering: 'RHD',
    maxAgeYears: 3,
    note: 'Passenger cars up to 3 yrs (SUVs/commercial up to 5 yrs) under Gift/TR/Baggage schemes; RHD required.',
  },
  'sri lanka': {
    steering: 'RHD',
    maxAgeYears: 3,
    note: 'Sri Lanka permits RHD vehicles meeting current Central Bank / Import Control age rules.',
  },
  bangladesh: {
    steering: 'RHD',
    maxAgeYears: 5,
    note: 'Bangladesh customs enforces a strict 5-year age cap from year of manufacture; RHD required.',
  },
  'new zealand': {
    steering: 'RHD',
    note: 'NZTA requires JEVIC/MAF biosecurity, structural/ESC compliance & verified odometer.',
  },
  australia: {
    steering: 'RHD',
    note: 'Australian DAFF biosecurity & SEVS/RAV import approval required prior to shipment.',
  },
  'united kingdom': {
    steering: 'RHD',
    note: 'UK RHD permitted; NOVA customs declaration & IVA/MOT test required on arrival.',
  },
  ireland: {
    steering: 'RHD',
    note: 'RHD standard; VRT & NCT inspection completed upon Dublin port arrival.',
  },
  cyprus: {
    steering: 'RHD',
    maxAgeYears: 5,
    note: 'Cyprus permits RHD M1 passenger vehicles generally up to 5 years from first registration.',
  },
  jamaica: {
    steering: 'RHD',
    maxAgeYears: 6,
    note: 'Jamaica Trade Board allows passenger cars up to 6 yrs (SUVs/LCVs up to 10 yrs); RHD & JEVIC required.',
  },
  'trinidad and tobago': {
    steering: 'RHD',
    maxAgeYears: 3,
    note: 'RHD vehicles must meet strict 3–4 year age limit (up to 6 yrs for hybrids/EVs) with import license.',
  },
  barbados: {
    steering: 'RHD',
    maxAgeYears: 4,
    note: 'Barbados RHD import permits typically apply up to 4 years old; JEVIC inspection included.',
  },
  guyana: {
    steering: 'RHD',
    maxAgeYears: 8,
    note: 'Guyana allows RHD motor cars up to 8 years from manufacture; JEVIC / JAAI documentation ready.',
  },
  bahamas: {
    steering: 'BOTH',
    maxAgeYears: 10,
    note: 'Both RHD and LHD imports are commonly registered in Nassau & Freeport.',
  },
  fiji: {
    steering: 'RHD',
    maxAgeYears: 5,
    note: 'Fiji FRCS enforces 5-year age cap (Euro 4+ emission) for RHD passenger vehicles.',
  },
  'papua new guinea': {
    steering: 'RHD',
    note: 'RHD accepted at Lae & Port Moresby with JEVIC biosecurity/odometer clearance.',
  },
  chile: {
    steering: 'LHD',
    note: 'Iquique ZOFRI free-zone accepts Japanese RHD/LHD stock; LHD required for nationwide mainland plates.',
  },
  peru: {
    steering: 'LHD',
    maxAgeYears: 2,
    note: 'Peru requires LHD (factory left-hand drive) and strict age/emissions limits at Callao.',
  },
  ghana: {
    steering: 'LHD',
    maxAgeYears: 10,
    note: 'Ghana mandates LHD for permanent registration; vehicles over 10 years incur graduated over-age penalty.',
  },
  nigeria: {
    steering: 'LHD',
    maxAgeYears: 12,
    note: 'Nigeria customs requires LHD and Form M / PAAR valuation for Lagos / Tin Can clearance.',
  },
  'ivory coast': {
    steering: 'LHD',
    maxAgeYears: 5,
    note: 'Ivory Coast enforces 5-year age limit on passenger cars and requires LHD with roadworthiness check.',
  },
};

export interface ImportEligibilitySummary {
  status: 'compliant' | 'advisory';
  headline: string;
  steeringLabel: string;
  steeringOk: boolean;
  ageLabel: string;
  ageOk: boolean;
  ruleNote: string;
  nextVesselDeparture: string;
}

export function getNextJapanVesselLabel(yardPort: string): string {
  const now = new Date();
  // Weekly Japan Ro-Ro departures: typically Tuesday / Friday sailings
  const next = new Date(now.getTime());
  next.setDate(now.getDate() + 4);
  const formatted = next.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `Est. ${formatted} (${yardPort} Pier)`;
}

export function evaluateImportEligibility(
  vehicle: Vehicle,
  port: DestinationPort
): ImportEligibilitySummary {
  const currentYear = new Date().getFullYear();
  const vehicleAge = Math.max(0, currentYear - vehicle.year);
  const key = port.country.trim().toLowerCase();
  const rule = COUNTRY_RULES[key];

  const steeringOk =
    !rule || rule.steering === 'BOTH' || rule.steering === vehicle.steering;
  const steeringLabel = !rule
    ? `${vehicle.steering} (Verify local rule)`
    : rule.steering === 'BOTH'
      ? `${vehicle.steering} Accepted`
      : steeringOk
        ? `${vehicle.steering} Matches ${port.country}`
        : `${vehicle.steering} Unit (${port.country} prefers ${rule.steering})`;

  const ageOk =
    !rule?.maxAgeYears || vehicleAge <= rule.maxAgeYears;
  const ageLabel = rule?.maxAgeYears
    ? ageOk
      ? `${vehicle.year} (${vehicleAge} yrs · within ${rule.maxAgeYears}-yr cap)`
      : `${vehicle.year} (${vehicleAge} yrs · exceeds ${rule.maxAgeYears}-yr cap)`
    : `${vehicle.year} (${vehicleAge} yrs old)`;

  const compliant = steeringOk && ageOk;

  return {
    status: compliant ? 'compliant' : 'advisory',
    headline: compliant
      ? `Import Ready for ${port.country} (${port.portName})`
      : `Verify ${port.country} Import Rules Before Booking`,
    steeringLabel,
    steeringOk,
    ageLabel,
    ageOk,
    ruleNote:
      rule?.note ||
      `Cleared for Japan export with ${port.mandatoryInspection} (${vehicle.inspectionAgency} verified).`,
    nextVesselDeparture: getNextJapanVesselLabel(vehicle.yardPort),
  };
}
