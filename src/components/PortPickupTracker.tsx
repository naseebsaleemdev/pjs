import { Check } from 'lucide-react';
import { Vehicle } from '../types/vehicle';
import { getPortArrivalSummary, PORT_TRACKING_STEPS } from '../utils/portSchedule';

interface PortPickupTrackerProps {
  vehicle: Vehicle;
  variant?: 'compact' | 'full';
}

export function PortPickupTracker({
  vehicle,
  variant = 'full',
}: PortPickupTrackerProps) {
  const arrivalInfo = getPortArrivalSummary(vehicle);
  if (!arrivalInfo.isPortBalance) return null;

  const currentStage = arrivalInfo.trackingStage;
  const stageIndex = Math.max(0, PORT_TRACKING_STEPS.indexOf(currentStage));
  const progressPct = ((stageIndex + 1) / PORT_TRACKING_STEPS.length) * 100;
  const isReady = currentStage === 'Ready for Pickup';

  if (variant === 'compact') {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-600">Shipment Tracker</span>
          <span
            className={`font-mono font-semibold ${
              isReady ? 'text-emerald-800' : 'text-[#0B1F3A]'
            }`}
          >
            {currentStage}
          </span>
        </div>

        <div
          className="grid grid-cols-4 gap-1"
          aria-label={`Shipment status: ${currentStage}`}
        >
          {PORT_TRACKING_STEPS.map((step, idx) => (
            <div
              key={step}
              title={step}
              className={`h-1.5 rounded-sm transition-colors ${
                idx <= stageIndex
                  ? isReady
                    ? 'bg-emerald-700'
                    : 'bg-[#0B1F3A]'
                  : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600">
          <span className="truncate font-semibold text-slate-800">
            {arrivalInfo.portName}
          </span>
          {arrivalInfo.formattedDate && (
            <span className="font-mono font-semibold text-[#B91C1C] shrink-0 tabular-nums">
              ETA {arrivalInfo.formattedDate}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-slate-950">
            Live Port &amp; Pickup Tracker
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5">
            {arrivalInfo.portName}
            {arrivalInfo.formattedDate ? ` · ETA ${arrivalInfo.formattedDate}` : ''}
          </div>
        </div>
        <span
          className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-md border ${
            isReady
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-white border-blue-200 text-blue-900'
          }`}
        >
          {currentStage}
        </span>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            isReady ? 'bg-emerald-700' : 'bg-[#0B1F3A]'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PORT_TRACKING_STEPS.map((step, idx) => {
          const completed = idx < stageIndex;
          const active = idx === stageIndex;
          return (
            <div key={step} className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-mono shrink-0 ${
                    completed || active
                      ? isReady
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0B1F3A] text-white'
                      : 'bg-white border border-slate-300 text-slate-400'
                  }`}
                >
                  {completed || (active && isReady) ? (
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span
                  className={`text-[11px] leading-tight truncate ${
                    active
                      ? 'font-semibold text-slate-950'
                      : completed
                        ? 'font-medium text-slate-700'
                        : 'text-slate-400'
                  }`}
                >
                  {step}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
