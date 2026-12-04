import { PortTrackingStage, ShippingMethod, Vehicle } from '../types/vehicle';

export const PORT_TRACKING_STEPS: PortTrackingStage[] = [
  'In Transit',
  'At Port',
  'Customs Clearing',
  'Ready for Pickup',
];

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatPortArrivalDate(rawDate?: string): string | null {
  const value = (rawDate || '').trim();
  if (!value) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (monthIndex >= 0 && monthIndex < 12 && day >= 1 && day <= 31) {
      return `${day} ${MONTH_ABBR[monthIndex]} ${year}`;
    }
  }

  return value;
}

export function resolvePortTrackingStage(vehicle: Vehicle): PortTrackingStage {
  if (vehicle.trackingStage && PORT_TRACKING_STEPS.includes(vehicle.trackingStage)) {
    return vehicle.trackingStage;
  }
  if (vehicle.stockLocation === 'Port Balance (At Port)') {
    return 'At Port';
  }
  return 'In Transit';
}

export interface PortArrivalSummary {
  isPortBalance: boolean;
  isInTransit: boolean;
  portName: string;
  formattedDate: string | null;
  vesselName: string;
  trackingStage: PortTrackingStage;
  portShippingMethod: ShippingMethod;
  stageLabel: string;
  scheduleHeadline: string;
  shortLabel: string;
  dateBadgeText: string | null;
}

export function getPortArrivalSummary(vehicle: Vehicle): PortArrivalSummary {
  const portName = (vehicle.portBalancePort || '').trim();
  const isPortBalance = vehicle.availability === 'Port Balance' && Boolean(portName);
  const trackingStage = resolvePortTrackingStage(vehicle);
  const portShippingMethod: ShippingMethod =
    vehicle.portShippingMethod === 'Container (20ft)'
      ? 'Container (20ft)'
      : 'Ro-Ro Vessel';
  const isInTransit =
    vehicle.stockLocation === 'Port Balance (In Transit)' ||
    trackingStage === 'In Transit';
  const formattedDate = formatPortArrivalDate(vehicle.portArrivalDate);
  const vesselName =
    (vehicle.vesselName || '').trim() ||
    (isInTransit ? 'Ro-Ro Vessel (Confirmed Sailing)' : 'Port Terminal Berth');

  if (!isPortBalance) {
    return {
      isPortBalance: false,
      isInTransit: false,
      portName: `${vehicle.yardPort}, Japan`,
      formattedDate: null,
      vesselName: `${vehicle.yardPort} Yard`,
      trackingStage: 'In Transit',
      portShippingMethod,
      stageLabel: vehicle.availability,
      scheduleHeadline: `${vehicle.yardPort} Yard, Japan`,
      shortLabel: `${vehicle.yardPort}, Japan`,
      dateBadgeText: null,
    };
  }

  const stageLabel = trackingStage;

  const scheduleHeadline =
    trackingStage === 'In Transit'
      ? formattedDate
        ? `Arriving at ${portName} on ${formattedDate}`
        : `In Transit — Arriving at ${portName}`
      : formattedDate
        ? `${trackingStage} at ${portName} (${formattedDate})`
        : `${trackingStage} at ${portName}`;

  const shortLabel = formattedDate
    ? `${trackingStage} · ${portName} · ${formattedDate}`
    : `${trackingStage} · ${portName}`;

  const dateBadgeText = formattedDate
    ? `${trackingStage === 'In Transit' ? 'ETA' : 'Arrival'}: ${formattedDate}`
    : null;

  return {
    isPortBalance,
    isInTransit,
    portName,
    formattedDate,
    vesselName,
    trackingStage,
    portShippingMethod,
    stageLabel,
    scheduleHeadline,
    shortLabel,
    dateBadgeText,
  };
}
