import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Vehicle } from '../types/vehicle';

interface JevicInspectionBadgeProps {
  agency?: Vehicle['inspectionAgency'];
  variant?: 'card' | 'row';
}

export function JevicInspectionBadge({
  agency = 'JEVIC',
  variant = 'card',
}: JevicInspectionBadgeProps) {
  const tooltip =
    agency === 'JEVIC'
      ? 'JEVIC Pre-Export Inspection & Odometer Mileage Verified'
      : `JEVIC / ${agency} Pre-Export Inspection & Odometer Mileage Verified`;

  if (variant === 'row') {
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-emerald-700/35 bg-emerald-50 text-emerald-950 text-[11px] font-bold leading-none whitespace-nowrap"
      >
        <ShieldCheck
          className="w-3.5 h-3.5 text-emerald-700 shrink-0"
          aria-hidden="true"
        />
        <span>JEVIC Inspected</span>
        <span className="text-emerald-700/45 font-normal" aria-hidden="true">
          |
        </span>
        <CheckCircle2
          className="w-3 h-3 text-emerald-700 shrink-0"
          aria-hidden="true"
        />
        <span className="text-emerald-900">Mileage Verified</span>
      </span>
    );
  }

  return (
    <div
      title={tooltip}
      className="mt-3 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px]"
    >
      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-950 whitespace-nowrap">
        <ShieldCheck
          className="w-4 h-4 text-emerald-700 shrink-0"
          aria-hidden="true"
        />
        <span>JEVIC Inspected</span>
      </span>
      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2
          className="w-3.5 h-3.5 text-emerald-700 shrink-0"
          aria-hidden="true"
        />
        <span>Mileage Verified</span>
      </span>
    </div>
  );
}
