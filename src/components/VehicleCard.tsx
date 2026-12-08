import { Calendar, Check, Edit3, GitCompareArrows, MessageSquare, Plus } from 'lucide-react';
import { calculateVehicleCif } from '../data/ports';
import { DestinationPort, ShippingMethod, Vehicle } from '../types/vehicle';
import { useCurrency } from '../utils/currency';
import { getPortArrivalSummary } from '../utils/portSchedule';
import { normalizePlainText } from '../utils/textNormalize';
import { CurrencySelect } from './CurrencySelect';
import { JevicInspectionBadge } from './JevicInspectionBadge';
import { PortPickupTracker } from './PortPickupTracker';
import { VehicleImageCarousel } from './VehicleImageCarousel';

interface VehicleCardProps {
  vehicle: Vehicle;
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  isInInquiry: boolean;
  isInCompare: boolean;
  isFavorite?: boolean;
  onInspect: (vehicle: Vehicle) => void;
  onToggleInquiry: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onToggleFavorite?: (vehicle: Vehicle) => void;
  onQuickQuote: (vehicle: Vehicle) => void;
  onEdit?: (vehicle: Vehicle) => void;
}

export function VehicleCard({
  vehicle,
  selectedPort,
  shippingMethod,
  includeInsurance,
  isInInquiry,
  isInCompare,
  isFavorite = false,
  onInspect,
  onToggleInquiry,
  onToggleCompare,
  onToggleFavorite,
  onQuickQuote,
  onEdit,
}: VehicleCardProps) {
  const { formatPrice } = useCurrency();
  const cif = calculateVehicleCif(vehicle, selectedPort, shippingMethod, includeInsurance);
  const photoCount = Math.max(vehicle.galleryImages?.length || 0, vehicle.photoCount || 0) || 1;
  const arrivalInfo = getPortArrivalSummary(vehicle);
  const cleanStockNo = normalizePlainText(vehicle.stockNo);
  const cleanMake = normalizePlainText(vehicle.make);
  const cleanModel = normalizePlainText(vehicle.model);
  const cleanTrim = normalizePlainText(vehicle.trim);
  const cleanChassis = normalizePlainText(vehicle.chassisCode);
  const cleanGrade = normalizePlainText(vehicle.auctionGrade) || '4.5';

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
      {/* 4:3 Interactive Photo Carousel */}
      <VehicleImageCarousel
        vehicle={vehicle}
        onInspect={onInspect}
        containerClassName="aspect-[4/3] w-full"
        showCameraCounter={photoCount > 1}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
      />

      {/* Listing Details */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
        <div>
          {/* Stock Ref & Yard Metadata (Unboxed) */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
            <span className="tabular-nums">
              {cleanStockNo} · {vehicle.yardPort}
              {photoCount > 1 ? ` · ${photoCount} photos` : ''}
            </span>
            <span className="font-semibold text-slate-700 tabular-nums">
              Grade {cleanGrade}
            </span>
          </div>

          {/* Vehicle Title */}
          <h3 className="mt-1.5 font-display text-base font-bold text-slate-950 leading-snug">
            <button
              type="button"
              onClick={() => onInspect(vehicle)}
              className="text-left hover:text-[#B91C1C] transition-colors cursor-pointer"
            >
              {vehicle.year} {cleanMake} {cleanModel}
            </button>
          </h3>
          <p className="text-xs text-slate-600 truncate">{cleanTrim}</p>

          {/* Compact Export Spec Table */}
          <dl className="mt-3 grid grid-cols-3 gap-x-2 gap-y-1.5 py-2.5 border-y border-slate-100 text-[11px]">
            <div>
              <dt className="text-slate-400">Mileage</dt>
              <dd className="font-mono font-medium text-slate-800 tabular-nums">
                {vehicle.mileageKm.toLocaleString()} km
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Engine</dt>
              <dd className="font-mono font-medium text-slate-800 tabular-nums">
                {vehicle.engineCc.toLocaleString()} cc
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Fuel</dt>
              <dd className="font-medium text-slate-800">{vehicle.fuel}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Trans</dt>
              <dd className="font-medium text-slate-800">{vehicle.transmission}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Drive</dt>
              <dd className="font-medium text-slate-800">
                {vehicle.drive} · {vehicle.steering}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Chassis</dt>
              <dd className="font-mono font-medium text-slate-800 truncate">
                {cleanChassis.split('-')[0]}
              </dd>
            </div>
          </dl>

          <JevicInspectionBadge
            agency={vehicle.inspectionAgency}
            variant="card"
          />
        </div>

        {/* FOB + Live CIF / Port Balance Pricing & Actions */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
            <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
              Pricing Currency
            </span>
            <CurrencySelect
              id={`card-curr-${vehicle.id}`}
              variant="card"
              label=""
            />
          </div>
          {arrivalInfo.isPortBalance ? (
            <div className="space-y-3">
              {arrivalInfo.formattedDate && (
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#B91C1C]">
                  <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    ETA {arrivalInfo.formattedDate} · {arrivalInfo.vesselName}
                  </span>
                </div>
              )}

              <PortPickupTracker vehicle={vehicle} variant="compact" />

              {vehicle.portBalanceUsd ? (
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Original CIF Value</span>
                    <span className="font-mono tabular-nums line-through">
                      {formatPrice((vehicle.depositUsd || 0) + vehicle.portBalanceUsd)}
                    </span>
                  </div>
                  {typeof vehicle.depositUsd === 'number' && vehicle.depositUsd > 0 && (
                    <div className="flex justify-between text-emerald-800">
                      <span>Prior Deposit Paid</span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatPrice(vehicle.depositUsd, { negate: true })}
                      </span>
                    </div>
                  )}
                  <div className="pt-1.5 border-t border-slate-100 flex justify-between items-baseline">
                    <span className="text-xs font-semibold text-slate-800">
                      Balance Due to Clear
                    </span>
                    <span className="font-mono text-xl font-bold text-[#B91C1C] tabular-nums">
                      {formatPrice(vehicle.portBalanceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Fixed Dispatch</span>
                    <span className="font-medium text-slate-700">
                      {vehicle.portBalancePort} · {arrivalInfo.portShippingMethod}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-[11px] text-slate-500">FOB Price</span>
                    <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                      {formatPrice(vehicle.fobUsd)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-slate-500 truncate max-w-[155px]">
                      Port Balance ({vehicle.portBalancePort})
                    </span>
                    <span className="font-mono text-base font-bold text-[#B91C1C] tabular-nums">
                      {formatPrice(cif.totalCifUsd)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="block text-[11px] text-slate-500">FOB Price</span>
                <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                  {formatPrice(vehicle.fobUsd)}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500 truncate max-w-[155px]">
                  Total CIF ({selectedPort.portName})
                </span>
                <span className="font-mono text-base font-bold text-[#B91C1C] tabular-nums">
                  {formatPrice(cif.totalCifUsd)}
                </span>
              </div>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onInspect(vehicle)}
              className="px-2.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Inspect &amp; Track
            </button>
            <button
              type="button"
              onClick={() => onQuickQuote(vehicle)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{arrivalInfo.isPortBalance ? 'Claim Balance' : 'Send Inquiry'}</span>
            </button>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onToggleInquiry(vehicle)}
              className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold border rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isInInquiry
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'text-slate-600 hover:text-slate-950 border-slate-200 hover:border-slate-300'
              }`}
            >
              {isInInquiry ? (
                <>
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>In Quote</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Add Quote</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(vehicle)}
              className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold border rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                isInCompare
                  ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]'
                  : 'text-slate-600 hover:text-slate-950 border-slate-200 hover:border-slate-300'
              }`}
            >
              <GitCompareArrows className="w-3 h-3" aria-hidden="true" />
              <span>{isInCompare ? 'Comparing' : 'Compare'}</span>
            </button>
          </div>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(vehicle)}
              className="mt-2 w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Edit3 className="w-3 h-3" aria-hidden="true" />
              <span>Edit Post &amp; Photos</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
