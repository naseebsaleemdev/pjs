import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { resolveVehicleCarOptions } from '../data/carOptions';
import { AuctionSheetPanelMarks, Vehicle } from '../types/vehicle';
import { normalizeMultilinePlainText, normalizePlainText } from '../utils/textNormalize';

function formatTransmissionShort(trans: Vehicle['transmission']): string {
  switch (trans) {
    case 'Automatic':
      return 'AT';
    case 'CVT':
      return 'CVT';
    case 'Manual':
      return 'MT';
  }
}

function formatFuelSheet(fuel: Vehicle['fuel']): string {
  switch (fuel) {
    case 'Hybrid':
      return 'HYBRID(PETROL)';
    case 'Diesel':
      return 'DIESEL';
    case 'Electric':
      return 'ELECTRIC';
    case 'Petrol':
    case 'Gasoline':
      return 'PETROL';
  }
}

function deriveModelType(vehicle: Vehicle): string {
  const customType = normalizePlainText(vehicle.auctionSheet?.modelType);
  if (customType) {
    return customType.toUpperCase();
  }
  const prefix = normalizePlainText(vehicle.chassisCode).split('-')[0]?.trim();
  return prefix
    ? prefix.toUpperCase()
    : normalizePlainText(vehicle.make).slice(0, 4).toUpperCase();
}

function deriveAirconCode(vehicle: Vehicle, equippedSet: Set<string>): string {
  const customAc = normalizePlainText(vehicle.auctionSheet?.airconCode);
  if (customAc) {
    return customAc.toUpperCase();
  }
  if (equippedSet.has('Double Air Conditioner')) return 'DAC';
  if (equippedSet.has('Air Conditioner')) return 'AC';
  return '-';
}

function deriveEquipmentLine(vehicle: Vehicle): string {
  const { equippedSet, customHighlights } = resolveVehicleCarOptions(
    (vehicle.features || []).map((f) => normalizePlainText(f)).filter(Boolean)
  );
  const allNames = [...Array.from(equippedSet), ...customHighlights];
  return allNames.length > 0 ? allNames.join(', ') : 'Power Steering, ABS, Air Bag';
}

function UnfoldedBodyDiagramSvg({
  marks,
  compact = false,
}: {
  marks?: AuctionSheetPanelMarks;
  compact?: boolean;
}) {
  const safeMarks = marks || {};
  const badgeFont = compact ? 11 : 10;

  return (
    <svg
      viewBox="0 0 260 155"
      className="w-full h-auto block select-none"
      role="img"
      aria-label="Vehicle exterior body panel inspection map"
    >
      <g
        fill="none"
        stroke="#475569"
        strokeWidth={compact ? 2.2 : 1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Top/Unfolded Side Profile Left (Driver/Left Side) */}
        <path d="M55 44 L86 24 L172 24 L204 44" />
        <line x1="128" y1="24" x2="128" y2="44" />
        {/* Top Side Wheel Arches */}
        <path d="M55 44 A14 14 0 0 1 83 44" fill="#FFFFFF" />
        <path d="M174 44 A14 14 0 0 1 202 44" fill="#FFFFFF" />
        <circle cx="69" cy="44" r="10" />
        <circle cx="188" cy="44" r="10" />

        {/* Center Top-Down Body Shell */}
        <path d="M20 60 Q28 45 48 44 L212 44 Q234 45 240 60 L240 96 Q234 111 212 112 L48 112 Q28 111 20 96 Z" />
        {/* Hood & Windshield */}
        <path d="M46 46 L76 48 L76 108 L46 110" />
        <path d="M76 50 L96 54 L96 102 L76 106 Z" />
        {/* Roof & Rear Glass */}
        <rect x="96" y="54" width="76" height="48" />
        <path d="M172 54 L196 50 L196 106 L172 102 Z" />
        <path d="M196 48 L218 46 L218 110 L196 108" />

        {/* Bottom Unfolded Side Profile (Right Side) */}
        <path d="M55 112 L86 132 L172 132 L204 112" />
        <line x1="128" y1="112" x2="128" y2="132" />
        <path d="M55 112 A14 14 0 0 0 83 112" fill="#FFFFFF" />
        <path d="M174 112 A14 14 0 0 0 202 112" fill="#FFFFFF" />
        <circle cx="69" cy="112" r="10" />
        <circle cx="188" cy="112" r="10" />
      </g>

      {/* Optional Inspection Panel Codes in Red */}
      <g
        fill="#DC2626"
        fontFamily="monospace"
        fontWeight="700"
        fontSize={badgeFont}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {safeMarks.frontBumper && <text x="33" y="78">{safeMarks.frontBumper}</text>}
        {safeMarks.hood && <text x="61" y="78">{safeMarks.hood}</text>}
        {safeMarks.windshield && <text x="86" y="78">{safeMarks.windshield}</text>}
        {safeMarks.roof && <text x="134" y="78">{safeMarks.roof}</text>}
        {safeMarks.rearTrunk && <text x="208" y="78">{safeMarks.rearTrunk}</text>}
        {safeMarks.leftFront && <text x="108" y="34">{safeMarks.leftFront}</text>}
        {safeMarks.leftRear && <text x="150" y="34">{safeMarks.leftRear}</text>}
        {safeMarks.rightFront && <text x="108" y="122">{safeMarks.rightFront}</text>}
        {safeMarks.rightRear && <text x="150" y="122">{safeMarks.rightRear}</text>}
      </g>
    </svg>
  );
}

export function VehicleInformationSheetDocument({
  vehicle,
}: {
  vehicle: Vehicle;
}) {
  const { equippedSet } = resolveVehicleCarOptions(
    (vehicle.features || []).map((f) => normalizePlainText(f)).filter(Boolean)
  );
  const sheet = vehicle.auctionSheet || {};
  const modelType = deriveModelType(vehicle);
  const airconCode = deriveAirconCode(vehicle, equippedSet);
  const equipmentText = deriveEquipmentLine(vehicle);
  const commentText =
    normalizeMultilinePlainText(sheet.comments) ||
    normalizeMultilinePlainText(vehicle.inspectorNote) ||
    'Clean Japanese export condition verified at yard.';
  const dimsText =
    sheet.lengthCm || sheet.widthCm || sheet.heightCm
      ? {
          l: sheet.lengthCm ? `${sheet.lengthCm}` : '-',
          w: sheet.widthCm ? `${sheet.widthCm}` : '-',
          h: sheet.heightCm ? `${sheet.heightCm}` : '-',
        }
      : { l: '-', w: '-', h: '-' };

  return (
    <div className="bg-white text-slate-900 select-text">
      <h2 className="text-center font-serif text-xl sm:text-2xl font-medium text-slate-900 mb-3 tracking-tight">
        Vehicle Information Sheet
      </h2>

      {/* Top Specification Grid + Condition Block */}
      <div className="grid grid-cols-12 gap-2.5">
        {/* Left Main Block */}
        <div className="col-span-12 sm:col-span-9 border border-slate-700 text-center text-[11px]">
          {/* Row 1 */}
          <div className="grid grid-cols-12 border-b border-slate-700">
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                First Reg.
              </div>
              <div className="flex-1 flex flex-col justify-center py-1.5 font-sans font-bold text-[#DC2626] text-sm sm:text-base leading-tight tabular-nums">
                <span>{vehicle.year}</span>
              </div>
            </div>
            <div className="col-span-4 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                Model Name
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase break-words">
                {normalizePlainText(vehicle.make)} {normalizePlainText(vehicle.model)}
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                Model Type
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {modelType}
              </div>
            </div>
            <div className="col-span-2 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                Exhaust
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-sans font-bold text-[#DC2626] text-xs sm:text-sm tabular-nums">
                {vehicle.engineCc > 0 ? vehicle.engineCc : '-'}
              </div>
            </div>
          </div>

          {/* Row 2: Grade + Chassis Number */}
          <div className="grid grid-cols-12">
            <div className="col-span-5 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                Grade
              </div>
              <div className="flex-1 flex items-center justify-center p-1.5 font-sans font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {normalizePlainText(vehicle.trim) || 'STANDARD'}
              </div>
            </div>
            <div className="col-span-7 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
                Chassis Number
              </div>
              <div className="flex-1 flex items-center justify-center p-1.5 font-mono font-bold text-[#DC2626] text-xs sm:text-sm uppercase">
                {normalizePlainText(vehicle.chassisCode)}
              </div>
            </div>
          </div>
        </div>

        {/* Right Condition Grade Block */}
        <div className="col-span-12 sm:col-span-3 border border-slate-700 grid grid-cols-2 text-center text-[11px]">
          <div className="border-r border-slate-700 flex flex-col">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              Condition
            </div>
            <div className="flex-1 flex items-center justify-center py-3 sm:py-0 font-sans font-bold text-[#DC2626] text-xl sm:text-2xl tabular-nums">
              {normalizePlainText(vehicle.auctionGrade) || '4.5'}
            </div>
          </div>
          <div className="flex flex-col">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              Exterior
            </div>
            <div className="flex-1 flex items-center justify-center font-sans font-bold text-[#DC2626] text-sm border-b border-slate-700 py-1">
              {normalizePlainText(vehicle.exteriorGrade) || 'A'}
            </div>
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-1 text-[10px] font-medium text-slate-700">
              Interior
            </div>
            <div className="flex-1 flex items-center justify-center font-sans font-bold text-[#DC2626] text-sm py-1">
              {normalizePlainText(vehicle.interiorGrade) || 'A'}
            </div>
          </div>
        </div>
      </div>

      {/* Middle Section: Specs Grid + History / Recycle / Dimensions */}
      <div className="grid grid-cols-12 gap-2.5 mt-2.5">
        <div className="col-span-12 sm:col-span-8 border border-slate-700 text-center text-[11px]">
          {/* Sub-row 1 */}
          <div className="grid grid-cols-12 border-b border-slate-700">
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Meter
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-semibold text-[#DC2626]">
                {sheet.meterNote || 'OK'}
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Mileage
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.mileageKm.toLocaleString()} KM
              </div>
            </div>
            <div className="col-span-3 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Fuel
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] text-[10px] sm:text-xs">
                {formatFuelSheet(vehicle.fuel)}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Steering
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626]">
                {vehicle.steering}
              </div>
            </div>
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Door
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.doors}
              </div>
            </div>
            <div className="col-span-1 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Seat
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] tabular-nums">
                {vehicle.seats}
              </div>
            </div>
          </div>

          {/* Sub-row 2 */}
          <div className="grid grid-cols-12">
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Shift
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626]">
                {formatTransmissionShort(vehicle.transmission)}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Drive
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626]">
                {vehicle.drive}
              </div>
            </div>
            <div className="col-span-1 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Aircon
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] text-[10px]">
                {airconCode}
              </div>
            </div>
            <div className="col-span-4 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Body Color
              </div>
              <div className="flex-1 flex items-center justify-center p-1 font-bold text-[#DC2626] uppercase text-[10px] sm:text-xs">
                {normalizePlainText(vehicle.color) || 'PEARL'}
              </div>
            </div>
            <div className="col-span-2 border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Color No.
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-mono font-bold text-[#DC2626]">
                {sheet.colorNo || '-'}
              </div>
            </div>
            <div className="col-span-2 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Interior
              </div>
              <div className="flex-1 flex items-center justify-center py-1.5 font-bold text-[#DC2626] uppercase text-[10px]">
                {sheet.interiorColor || '-'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Block: History / Syaken / Recycle Fee / Dimensions */}
        <div className="col-span-12 sm:col-span-4 border border-slate-700 text-center text-[11px] flex flex-col">
          <div className="grid grid-cols-2 border-b border-slate-700">
            <div className="border-r border-slate-700">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                History
              </div>
              <div className="py-1 font-bold text-[#DC2626] text-[10px]">
                {sheet.history || 'Private'}
              </div>
            </div>
            <div>
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
                Syaken
              </div>
              <div className="py-1 font-bold text-[#DC2626] text-[10px] tabular-nums">
                {sheet.syaken || '-'}
              </div>
            </div>
          </div>

          <div className="border-b border-slate-700">
            <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[10px] font-medium">
              Recycle Fee
            </div>
            <div className="py-1 font-bold text-[#DC2626] text-xs tabular-nums">
              {sheet.recycleFee || '-'}
            </div>
          </div>

          <div className="grid grid-cols-3 flex-1">
            <div className="border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                Length
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.l}
              </div>
            </div>
            <div className="border-r border-slate-700 flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                Width
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.w}
              </div>
            </div>
            <div className="flex flex-col">
              <div className="bg-slate-50 border-b border-slate-700 py-0.5 text-[9px] font-medium">
                Height
              </div>
              <div className="flex-1 flex items-center justify-center py-0.5 font-mono font-bold text-[#DC2626] text-[10px] tabular-nums">
                {dimsText.h}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Equipment Box */}
      <div className="border border-slate-700 mt-2.5">
        <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-2 text-center text-[10px] font-medium text-slate-700">
          Equipment
        </div>
        <div className="p-2.5 text-xs font-semibold text-[#DC2626] leading-relaxed">
          {equipmentText}
        </div>
      </div>

      {/* Bottom: Comment Box + Unfolded Car Diagram */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-3 items-stretch">
        <div className="sm:col-span-6 border border-slate-700 flex flex-col">
          <div className="bg-slate-50 border-b border-slate-700 py-0.5 px-2 text-center text-[10px] font-medium text-slate-700">
            Comment
          </div>
          <div className="p-3 text-xs text-[#DC2626] font-medium leading-relaxed whitespace-pre-line flex-1">
            {commentText}
          </div>
        </div>

        <div className="sm:col-span-6 border border-slate-200 rounded p-2 flex flex-col items-center justify-center bg-white">
          <UnfoldedBodyDiagramSvg marks={sheet.panelMarks} />
        </div>
      </div>
    </div>
  );
}

export function AuctionSheetThumbnail({
  vehicle,
  onClick,
}: {
  vehicle: Vehicle;
  onClick: () => void;
}) {
  const sheet = vehicle.auctionSheet;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex flex-col items-center border border-slate-300 hover:border-[#B91C1C] rounded-md bg-white p-1.5 shadow-xs transition-colors cursor-pointer text-left w-28"
      title="Click to open full Vehicle Information Sheet"
    >
      <div className="w-full border border-slate-600 text-[5px] leading-none text-slate-800">
        <div className="grid grid-cols-4 border-b border-slate-600">
          <div className="col-span-1 border-r border-slate-600 p-0.5 text-center font-bold text-[#DC2626]">
            {vehicle.year}
          </div>
          <div className="col-span-2 border-r border-slate-600 p-0.5 text-center font-bold text-[#DC2626] truncate uppercase">
            {vehicle.model}
          </div>
          <div className="col-span-1 p-0.5 text-center font-bold text-[#DC2626]">
            {vehicle.auctionGrade}
          </div>
        </div>
        <div className="grid grid-cols-2 border-b border-slate-600">
          <div className="border-r border-slate-600 p-0.5 text-center font-mono text-[#DC2626] truncate">
            {vehicle.chassisCode}
          </div>
          <div className="p-0.5 text-center text-[#DC2626] truncate">
            {vehicle.mileageKm.toLocaleString()} KM
          </div>
        </div>
        <div className="p-0.5 bg-white">
          <UnfoldedBodyDiagramSvg marks={sheet?.panelMarks} compact />
        </div>
      </div>
      <span className="mt-1 text-[10px] font-semibold text-slate-600 group-hover:text-[#B91C1C]">
        Click to enlarge
      </span>
    </button>
  );
}

export function AuctionSheetModal({
  vehicle,
  onClose,
}: {
  vehicle: Vehicle;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Vehicle Information Sheet for ${vehicle.make} ${vehicle.model}`}
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-slate-200 print:hidden">
          <span className="font-mono text-xs text-slate-500">
            Stock No. {vehicle.stockNo}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Vehicle Information Sheet"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <VehicleInformationSheetDocument vehicle={vehicle} />
      </div>
    </div>
  );
}
