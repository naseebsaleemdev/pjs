import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowRight,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  GitCompareArrows,
  Heart,
  Lock,
  ShieldCheck,
  Ship,
  X,
} from 'lucide-react';
import {
  CAR_OPTION_CATEGORIES,
  resolveVehicleCarOptions,
} from '../data/carOptions';
import { fetchVehicleGallery } from '../data/firebaseStore';
import {
  AuctionSheetLanguage,
  AuctionSheetModal,
  AuctionSheetThumbnail,
  getSavedAuctionSheetLanguage,
  saveAuctionSheetLanguage,
} from './AuctionSheetView';
import { CarOptionDiagram } from './CarOptionDiagram';
import { evaluateImportEligibility } from '../data/importRegulations';
import { calculateVehicleCif, DESTINATION_PORTS } from '../data/ports';
import {
  DestinationPort,
  ShippingMethod,
  Vehicle,
} from '../types/vehicle';
import { useCurrency } from '../utils/currency';
import { getPortArrivalSummary } from '../utils/portSchedule';
import {
  getMakeComparisonKey,
  normalizeBodyType,
  normalizeMakeName,
  normalizeMultilinePlainText,
  normalizePlainText,
} from '../utils/textNormalize';
import { useNormalizedVehicleImage } from '../utils/vehicleImageTools';
import { CurrencySelect } from './CurrencySelect';
import { PortPickupTracker } from './PortPickupTracker';
import { VehicleWatermark } from './VehicleWatermark';

function CleanVehicleImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const cleanSrc = useNormalizedVehicleImage(src);
  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}

interface VehicleSinglePageProps {
  vehicle: Vehicle;
  allVehicles: Vehicle[];
  recentlyViewedVehicles?: Vehicle[];
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  isInInquiry: boolean;
  isInCompare: boolean;
  isFavorite?: boolean;
  onChangePort: (port: DestinationPort) => void;
  onChangeShippingMethod: (method: ShippingMethod) => void;
  onChangeInsurance: (include: boolean) => void;
  onToggleInquiry: (vehicle: Vehicle) => void;
  onQuickQuote?: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onToggleFavorite?: (vehicle: Vehicle) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onFilterMake?: (make: string) => void;
  onEditVehicle?: (vehicle: Vehicle) => void;
  onGoHome?: () => void;
  onBackToStock: () => void;
}

export function VehicleSinglePage({
  vehicle,
  allVehicles,
  recentlyViewedVehicles = [],
  selectedPort,
  shippingMethod,
  includeInsurance,
  isInInquiry,
  isInCompare,
  isFavorite = false,
  onChangePort,
  onChangeShippingMethod,
  onChangeInsurance,
  onToggleInquiry,
  onQuickQuote,
  onToggleCompare,
  onToggleFavorite,
  onSelectVehicle,
  onFilterMake,
  onEditVehicle,
  onGoHome,
  onBackToStock,
}: VehicleSinglePageProps) {
  const [cloudGallery, setCloudGallery] = useState<string[] | null>(null);

  const gallery =
    cloudGallery && cloudGallery.length > 0
      ? cloudGallery
      : vehicle.galleryImages && vehicle.galleryImages.length > 0
        ? vehicle.galleryImages
        : [vehicle.imageUrl];

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [isPhotoZoomed, setIsPhotoZoomed] = useState(false);
  const [photoZoomOrigin, setPhotoZoomOrigin] = useState({ x: 50, y: 50 });
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [activeOptionInfo, setActiveOptionInfo] = useState<string | null>(null);
  const [isAuctionSheetOpen, setIsAuctionSheetOpen] = useState(false);
  const [auctionSheetLang, setAuctionSheetLang] = useState<AuctionSheetLanguage>(
    getSavedAuctionSheetLanguage
  );
  const { currency, formatPrice } = useCurrency();
  const carOptionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActivePhotoIndex(0);
    setImgError(false);
    setIsPhotoZoomed(false);
    setPhotoZoomOrigin({ x: 50, y: 50 });
    setCloudGallery(null);
    setActiveOptionInfo(null);
    setIsAuctionSheetOpen(false);

    const hasFullUrlGallery =
      Array.isArray(vehicle.galleryImages) &&
      vehicle.galleryImages.length > 0 &&
      vehicle.galleryImages.every((url) => !url.startsWith('data:image/')) &&
      (!vehicle.photoCount || vehicle.galleryImages.length >= vehicle.photoCount);

    if (hasFullUrlGallery) {
      return;
    }

    let cancelled = false;
    fetchVehicleGallery(vehicle.id)
      .then((photos) => {
        if (!cancelled && photos.length > 0) {
          setCloudGallery(photos);
        }
      })
      .catch(() => {
        // Fallback smoothly to cover/inline galleryImages if subcollection is absent
      });

    return () => {
      cancelled = true;
    };
  }, [vehicle.id, vehicle.photoCount, vehicle.galleryImages]);

  useEffect(() => {
    if (!activeOptionInfo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveOptionInfo(null);
      }
    };
    const handleOutsidePress = (e: MouseEvent | TouchEvent) => {
      if (
        carOptionsRef.current &&
        !carOptionsRef.current.contains(e.target as Node)
      ) {
        setActiveOptionInfo(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsidePress);
    document.addEventListener('touchstart', handleOutsidePress);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsidePress);
      document.removeEventListener('touchstart', handleOutsidePress);
    };
  }, [activeOptionInfo]);

  const rawActivePhotoUrl =
    !cloudGallery && activePhotoIndex === 0 && vehicle.imageUrl
      ? vehicle.imageUrl
      : gallery[activePhotoIndex] || vehicle.imageUrl;
  const activePhotoUrl = useNormalizedVehicleImage(rawActivePhotoUrl);

  const cif = calculateVehicleCif(
    vehicle,
    selectedPort,
    shippingMethod,
    includeInsurance
  );

  const arrivalInfo = getPortArrivalSummary(vehicle);
  const isPortBalance = arrivalInfo.isPortBalance;
  const hasPortBalanceSplit =
    isPortBalance &&
    typeof vehicle.depositUsd === 'number' &&
    typeof vehicle.portBalanceUsd === 'number' &&
    vehicle.portBalanceUsd > 0;
  const originalShippedCifUsd = hasPortBalanceSplit
    ? (vehicle.depositUsd || 0) + (vehicle.portBalanceUsd || 0)
    : cif.totalCifUsd;
  const balanceDueUsd = hasPortBalanceSplit
    ? vehicle.portBalanceUsd || 0
    : cif.totalCifUsd;

  const cleanMake = normalizeMakeName(vehicle.make);
  const cleanModel = normalizePlainText(vehicle.model);
  const cleanTrim = normalizePlainText(vehicle.trim);
  const cleanStockNo = normalizePlainText(vehicle.stockNo);
  const cleanChassis = normalizePlainText(vehicle.chassisCode);
  const cleanColor = normalizePlainText(vehicle.color);
  const cleanBodyType = normalizeBodyType(vehicle.bodyType);
  const cleanAuctionGrade = normalizePlainText(vehicle.auctionGrade) || '4.5';
  const cleanExteriorGrade = normalizePlainText(vehicle.exteriorGrade) || 'A';
  const cleanInteriorGrade = normalizePlainText(vehicle.interiorGrade) || 'A';
  const cleanInspectorNote = normalizeMultilinePlainText(vehicle.inspectorNote);

  const carOptionsSummary = resolveVehicleCarOptions(
    (vehicle.features || []).map((f) => normalizePlainText(f)).filter(Boolean)
  );

  const relatedVehicles = allVehicles
    .filter(
      (v) =>
        v.id !== vehicle.id &&
        (getMakeComparisonKey(v.make) === getMakeComparisonKey(cleanMake) ||
          normalizeBodyType(v.bodyType) === cleanBodyType)
    )
    .slice(0, 4);

  const importReadiness = evaluateImportEligibility(vehicle, selectedPort);

  const otherRecentlyViewed = recentlyViewedVehicles
    .filter((v) => v.id !== vehicle.id)
    .slice(0, 4);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCopyQuoteSummary = async () => {
    const title = `${vehicle.year} ${cleanMake} ${cleanModel}${cleanTrim ? ` ${cleanTrim}` : ''}`;
    const portLabel = isPortBalance
      ? `${vehicle.portBalancePort || selectedPort.portName} (Port Balance)`
      : `${selectedPort.portName}, ${selectedPort.country}`;
    const quoteLines = isPortBalance
      ? [
          `PJS VENTURES — PORT BALANCE QUOTATION`,
          `Unit: ${title}`,
          `Stock No.: ${cleanStockNo} | Chassis: ${cleanChassis}`,
          `Mileage: ${vehicle.mileageKm.toLocaleString()} km | Grade: ${cleanAuctionGrade} (${cleanExteriorGrade}/${cleanInteriorGrade})`,
          `Dispatched Port: ${portLabel}`,
          `Remaining Port Balance: ${formatPrice(balanceDueUsd, { showCode: true })}${currency !== 'USD' ? ` (USD $${balanceDueUsd.toLocaleString()})` : ''}`,
          `Status: ${arrivalInfo.stageLabel}${arrivalInfo.formattedDate ? ` · ETA ${arrivalInfo.formattedDate}` : ''}`,
          `Link: ${window.location.href}`,
        ]
      : [
          `PJS VENTURES — OFFICIAL CIF QUOTATION`,
          `Unit: ${title}`,
          `Stock No.: ${cleanStockNo} | Chassis: ${cleanChassis}`,
          `Specs: ${vehicle.engineCc.toLocaleString()}cc · ${vehicle.fuel} · ${vehicle.transmission} · ${vehicle.steering} · ${vehicle.mileageKm.toLocaleString()} km`,
          `Grade: ${cleanAuctionGrade} (Ext ${cleanExteriorGrade} / Int ${cleanInteriorGrade}) | Yard: ${vehicle.yardPort}, Japan`,
          `Destination: ${portLabel} via ${shippingMethod} (${selectedPort.transitDays})`,
          `FOB: ${formatPrice(cif.fobUsd)} | Freight: ${formatPrice(cif.freightUsd)} | Inspection: ${formatPrice(cif.inspectionFeeUsd)} | Insurance: ${formatPrice(cif.insuranceUsd)}`,
          `Total CIF: ${formatPrice(cif.totalCifUsd, { showCode: true })}${currency !== 'USD' ? ` (USD $${cif.totalCifUsd.toLocaleString()})` : ''}`,
          `Link: ${window.location.href}`,
        ];
    try {
      await navigator.clipboard.writeText(quoteLines.join('\n'));
      setCopiedQuote(true);
      window.setTimeout(() => setCopiedQuote(false), 2500);
    } catch {
      setCopiedQuote(false);
    }
  };

  // SBT-style paired specification rows
  const specRows: { labelA: string; valA: string; labelB: string; valB: string }[] = [
    {
      labelA: 'Ref No. / Stock ID',
      valA: cleanStockNo,
      labelB: 'Chassis / Frame No.',
      valB: cleanChassis,
    },
    {
      labelA: 'Reg. Year',
      valA: String(vehicle.year),
      labelB: 'Mileage',
      valB: `${vehicle.mileageKm.toLocaleString()} km`,
    },
    {
      labelA: 'Engine Capacity',
      valA: `${vehicle.engineCc.toLocaleString()} cc`,
      labelB: 'Fuel Type',
      valB: vehicle.fuel,
    },
    {
      labelA: 'Transmission',
      valA: vehicle.transmission,
      labelB: 'Drivetrain',
      valB: vehicle.drive,
    },
    {
      labelA: 'Steering',
      valA: vehicle.steering,
      labelB: 'Body Style',
      valB: cleanBodyType,
    },
    {
      labelA: 'Doors / Seats',
      valA: `${vehicle.doors} Doors / ${vehicle.seats} Seats`,
      labelB: 'Exterior Color',
      valB: cleanColor,
    },
    {
      labelA: 'Shipping Volume',
      valA: `${vehicle.m3Volume} m³`,
      labelB: 'Japan Export Yard',
      valB: `${vehicle.yardPort} Port`,
    },
    {
      labelA: 'Auction Grade',
      valA: `Grade ${cleanAuctionGrade}`,
      labelB: 'Ext / Int Grade',
      valB: `Ext ${cleanExteriorGrade} / Int ${cleanInteriorGrade}`,
    },
    {
      labelA: 'Availability',
      valA: arrivalInfo.isPortBalance ? arrivalInfo.stageLabel : vehicle.availability,
      labelB: arrivalInfo.isPortBalance ? 'Arrival Port & Date' : 'Stock Location',
      valB: arrivalInfo.isPortBalance
        ? arrivalInfo.scheduleHeadline
        : `${vehicle.yardPort} Yard, Japan`,
    },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* SBT-Style Breadcrumb & Utility Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <button
            type="button"
            onClick={onGoHome || onBackToStock}
            className="hover:text-[#B91C1C] hover:underline cursor-pointer"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <button
            type="button"
            onClick={onBackToStock}
            className="hover:text-[#B91C1C] hover:underline cursor-pointer"
          >
            Used Cars
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              if (onFilterMake) {
                onFilterMake(cleanMake);
              } else {
                onBackToStock();
              }
            }}
            className="hover:text-[#B91C1C] hover:underline cursor-pointer"
          >
            {cleanMake}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span className="text-slate-700">{cleanModel}</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-mono font-semibold text-slate-950">{cleanStockNo}</span>
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          {onEditVehicle && (
            <button
              type="button"
              onClick={() => onEditVehicle(vehicle)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Post</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span className="text-emerald-700">Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(vehicle)}
              aria-pressed={isFavorite}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer transition-colors ${
                isFavorite
                  ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]'
                  : 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#B91C1C]' : ''}`}
                aria-hidden="true"
              />
              <span>{isFavorite ? 'Favorited' : 'Add to Favorites'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleCompare(vehicle)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer ${
              isInCompare
                ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]'
                : 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isInCompare ? 'Added to Compare' : 'Compare'}</span>
          </button>
        </div>
      </div>

      {/* SBT Vehicle Headline Banner */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {vehicle.year} {cleanMake} {cleanModel} {cleanTrim}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>
              Stock No.: <strong className="font-mono text-slate-950">{cleanStockNo}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Chassis: <strong className="font-mono text-slate-950">{cleanChassis}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {arrivalInfo.isPortBalance ? 'Port Schedule:' : 'Location:'}{' '}
              <strong className="text-slate-950">
                {arrivalInfo.isPortBalance
                  ? arrivalInfo.scheduleHeadline
                  : `${vehicle.yardPort} Yard, Japan`}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Grade <strong className="font-mono text-slate-950">{cleanAuctionGrade}</strong> ({cleanExteriorGrade}/{cleanInteriorGrade})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
          <div className="flex items-baseline gap-6">
            {isPortBalance && hasPortBalanceSplit ? (
              <>
                <div>
                  <span className="block text-[11px] text-slate-500">Original Shipped CIF</span>
                  <span className="font-mono text-lg font-medium text-slate-400 line-through tabular-nums">
                    {formatPrice(originalShippedCifUsd)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#B91C1C] font-semibold">
                    Remaining Balance ({vehicle.portBalancePort})
                  </span>
                  <span className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                    {formatPrice(balanceDueUsd)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="block text-[11px] text-slate-500">FOB Price</span>
                  <span className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                    {formatPrice(vehicle.fobUsd)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">
                    {isPortBalance ? `Port Balance (${vehicle.portBalancePort})` : `Total CIF (${selectedPort.portName})`}
                  </span>
                  <span className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                    {formatPrice(balanceDueUsd)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column SBT Detailed Vehicle Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Photo Viewer, Full Specs Table, Options Matrix & Inspector Note */}
        <div className="lg:col-span-7 space-y-6">
          {/* A. Multi-Photo Viewer + Thumbnail Strip */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div
              onMouseEnter={(e) => {
                if (imgError || (e.target as HTMLElement).closest('button')) return;
                setIsPhotoZoomed(true);
              }}
              onMouseMove={(e) => {
                if (imgError) return;
                if ((e.target as HTMLElement).closest('button')) {
                  if (isPhotoZoomed) setIsPhotoZoomed(false);
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) return;
                const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                setPhotoZoomOrigin({ x, y });
                if (!isPhotoZoomed) setIsPhotoZoomed(true);
              }}
              onMouseLeave={() => setIsPhotoZoomed(false)}
              className={`relative aspect-[4/3] w-full bg-slate-100 overflow-hidden ${
                !imgError ? 'cursor-zoom-in' : ''
              }`}
            >
              {!imgError ? (
                <>
                  <img
                    src={activePhotoUrl}
                    alt={`${vehicle.year} ${vehicle.make} ${vehicle.model} photo ${activePhotoIndex + 1}`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => {
                      setImgError(true);
                      setIsPhotoZoomed(false);
                    }}
                    style={{
                      transformOrigin: `${photoZoomOrigin.x}% ${photoZoomOrigin.y}%`,
                      transform: isPhotoZoomed ? 'scale(2.15)' : 'scale(1)',
                    }}
                    className="w-full h-full object-cover object-center select-none transition-transform duration-150 ease-out will-change-transform"
                  />
                  <VehicleWatermark size="lg" />
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-8">
                  <Car className="w-12 h-12 mb-2 text-slate-400" aria-hidden="true" />
                  <p className="font-display font-semibold text-slate-700">
                    {vehicle.make} {vehicle.model}
                  </p>
                </div>
              )}

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous vehicle photo"
                    onMouseEnter={() => setIsPhotoZoomed(false)}
                    onClick={() => {
                      setImgError(false);
                      setIsPhotoZoomed(false);
                      setActivePhotoIndex(
                        (prev) => (prev - 1 + gallery.length) % gallery.length
                      );
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-slate-950/70 hover:bg-slate-950 text-white cursor-pointer z-10"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next vehicle photo"
                    onMouseEnter={() => setIsPhotoZoomed(false)}
                    onClick={() => {
                      setImgError(false);
                      setIsPhotoZoomed(false);
                      setActivePhotoIndex((prev) => (prev + 1) % gallery.length);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-slate-950/70 hover:bg-slate-950 text-white cursor-pointer z-10"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-slate-950/75 text-white font-mono text-[11px] tabular-nums pointer-events-none">
                Photo {activePhotoIndex + 1} / {gallery.length}
              </span>
            </div>

            {gallery.length > 1 && (
              <div className="p-3 bg-[#F8F9FA] border-t border-slate-200 grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-[240px] overflow-y-auto">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => {
                      setImgError(false);
                      setIsPhotoZoomed(false);
                      setActivePhotoIndex(idx);
                    }}
                    className={`relative aspect-[4/3] rounded-md overflow-hidden border-2 cursor-pointer ${
                      idx === activePhotoIndex
                        ? 'border-[#B91C1C]'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <CleanVehicleImage
                      src={url}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {vehicle.auctionSheet?.enabled !== false && (
              <div className="px-4 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Auction sheet notes
                    </p>
                    <p className="text-xs text-slate-500">
                      View full Vehicle Information Sheet in English or 日本語
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => {
                        setAuctionSheetLang('en');
                        saveAuctionSheetLanguage('en');
                        setIsAuctionSheetOpen(true);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-800 bg-white hover:bg-slate-50 rounded shadow-2xs cursor-pointer"
                    >
                      View in English
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuctionSheetLang('ja');
                        saveAuctionSheetLanguage('ja');
                        setIsAuctionSheetOpen(true);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-white rounded cursor-pointer"
                    >
                      日本語で見る
                    </button>
                  </div>
                </div>
                <AuctionSheetThumbnail vehicle={vehicle} />
              </div>
            )}
          </div>

          {/* B. SBT-Style Striped 4-Column Vehicle Specifications Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#0F172A] text-white flex items-center justify-between">
              <h2 className="font-display text-base font-bold">
                Vehicle Specifications
              </h2>
              <span className="font-mono text-xs text-slate-300">
                Stock No. {vehicle.stockNo}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody>
                  {specRows.map((row, idx) => (
                    <tr
                      key={row.labelA}
                      className={`border-b border-slate-200 last:border-b-0 ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-[#F8F9FA]'
                      }`}
                    >
                      <th className="py-2.5 px-4 font-medium text-slate-500 bg-slate-50/70 w-[22%] border-r border-slate-200">
                        {row.labelA}
                      </th>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 w-[28%] border-r border-slate-200 tabular-nums">
                        {row.valA}
                      </td>
                      <th className="py-2.5 px-4 font-medium text-slate-500 bg-slate-50/70 w-[22%] border-r border-slate-200">
                        {row.labelB}
                      </th>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 w-[28%] tabular-nums">
                        {row.valB}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. SBT-Style Car Options (Only Fitted Options Highlighted + Interactive Diagram Tooltip) */}
          <div
            ref={carOptionsRef}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <h2 className="font-display text-lg font-bold text-slate-950">
              Car Options
            </h2>

            <div className="space-y-5">
              {CAR_OPTION_CATEGORIES.map((category) => (
                <div key={category.id} className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {category.title}
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {category.options.map((opt, idx) => {
                      const isEquipped = carOptionsSummary.equippedSet.has(
                        opt.label
                      );
                      const isOpen = isEquipped && activeOptionInfo === opt.label;
                      const tooltipAlignClass = [
                        idx % 2 === 0 ? 'left-0' : 'right-0',
                        idx % 3 === 0
                          ? 'sm:left-0 sm:right-auto sm:translate-x-0'
                          : idx % 3 === 2
                            ? 'sm:right-0 sm:left-auto sm:translate-x-0'
                            : 'sm:left-1/2 sm:-translate-x-1/2 sm:right-auto',
                        idx % 4 === 0
                          ? 'md:left-0 md:right-auto md:translate-x-0'
                          : idx % 4 === 3
                            ? 'md:right-0 md:left-auto md:translate-x-0'
                            : 'md:left-1/2 md:-translate-x-1/2 md:right-auto',
                      ].join(' ');

                      if (!isEquipped) {
                        return (
                          <div
                            key={opt.label}
                            className="flex items-center px-2.5 py-2 rounded border border-transparent bg-[#F3F4F6] text-xs text-slate-400 font-normal select-none pointer-events-none"
                          >
                            <span className="truncate">{opt.label}</span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={opt.label}
                          className={`relative flex items-center justify-between gap-1.5 px-2.5 py-2 rounded border border-slate-300 bg-white text-xs text-slate-950 font-medium ${
                            isOpen ? 'z-30' : 'z-0'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>

                          <div
                            className="relative shrink-0"
                            onMouseEnter={() => setActiveOptionInfo(opt.label)}
                            onMouseLeave={() =>
                              setActiveOptionInfo((prev) =>
                                prev === opt.label ? null : prev
                              )
                            }
                          >
                            <button
                              type="button"
                              aria-label={`What is ${opt.label} and where is it located?`}
                              aria-expanded={isOpen}
                              onFocus={() => setActiveOptionInfo(opt.label)}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveOptionInfo((prev) =>
                                  prev === opt.label ? null : opt.label
                                );
                              }}
                              className={`inline-flex items-center justify-center w-4 h-4 rounded-full border text-[10px] font-serif font-bold italic leading-none cursor-pointer transition-colors ${
                                isOpen
                                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                                  : 'border-slate-500 text-slate-700 hover:bg-slate-900 hover:border-slate-900 hover:text-white'
                              }`}
                            >
                              i
                            </button>

                            {isOpen && (
                              <div
                                role="tooltip"
                                onClick={(e) => e.stopPropagation()}
                                className={`absolute bottom-full mb-2 w-72 sm:w-80 p-4 rounded-xl bg-white text-slate-900 border border-slate-200 shadow-2xl text-left z-40 ${tooltipAlignClass}`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <span className="font-display text-xs font-bold text-slate-950">
                                    {opt.label}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Close ${opt.label} info`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveOptionInfo(null);
                                    }}
                                    className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <CarOptionDiagram
                                  zone={opt.diagramZone}
                                  label={opt.label}
                                />

                                <p className="mt-3 text-xs font-medium text-sky-700 leading-relaxed">
                                  {opt.whatItIs}
                                </p>
                                <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                                  <span className="font-semibold text-slate-900">
                                    Location:{' '}
                                  </span>
                                  {opt.locationInCar}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {carOptionsSummary.customHighlights.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Additional Model Highlights
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs text-slate-900">
                    {carOptionsSummary.customHighlights.map((feat) => (
                      <div
                        key={feat}
                        className="flex items-center gap-1.5 px-2.5 py-2 bg-white border border-slate-300 rounded font-medium"
                      >
                        <Check
                          className="w-3.5 h-3.5 text-[#B91C1C] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* D. Auction Sheet & Yard Inspector Report */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
              <h2 className="font-display text-base font-bold text-slate-950">
                Yard Inspector Assessment &amp; Export Documents
              </h2>
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                Grade {cleanAuctionGrade} · Ext {cleanExteriorGrade} · Int {cleanInteriorGrade}
              </span>
            </div>
            <p className="text-sm font-normal text-slate-700 leading-relaxed whitespace-pre-line">
              {cleanInspectorNote}
            </p>
            <p className="text-xs text-slate-500 pt-1">
              Includes verified Export Certificate (Yushutsu Massho), pre-shipment odometer/radiation inspection, and Bill of Lading via DHL courier.
            </p>
          </div>
        </div>

        {/* Right Sticky Sidebar: Port Balance / CIF Calculator + Direct Inquiry Form */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          {isPortBalance ? (
            <>
              {/* Port Balance-Release Overview, Live Port & Pickup Tracker + Locked Port Dispatch */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-600 flex items-center gap-2">
                    <span className="font-semibold text-[#B91C1C]">
                      Port Balance-Release Deal
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-800">
                      {arrivalInfo.trackingStage}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {vehicle.stockNo}
                  </span>
                </div>

                {/* Pricing Summary Box matching reference */}
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Release Price Breakdown
                    </span>
                    <CurrencySelect
                      id="single-pb-currency"
                      variant="card"
                      label="Currency"
                    />
                  </div>
                  <div className="flex justify-between items-baseline text-sm">
                    <span className="text-slate-600">Original Shipped CIF</span>
                    <span className="font-mono text-slate-400 line-through tabular-nums">
                      {formatPrice(originalShippedCifUsd)}
                    </span>
                  </div>
                  {typeof vehicle.depositUsd === 'number' && vehicle.depositUsd > 0 && (
                    <div className="flex justify-between items-baseline text-sm">
                      <span className="text-emerald-800">Prior Buyer Deposit Paid</span>
                      <span className="font-mono font-medium text-emerald-800 tabular-nums">
                        {formatPrice(vehicle.depositUsd, { negate: true })}
                      </span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                    <span className="text-sm font-semibold text-slate-950">
                      Remaining Balance to Clear
                    </span>
                    <span className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                      {formatPrice(balanceDueUsd, { showCode: true })}
                    </span>
                  </div>
                  {currency !== 'USD' && (
                    <p className="text-[11px] font-mono text-slate-500 text-right tabular-nums">
                      Base export settlement: USD ${balanceDueUsd.toLocaleString()}
                    </p>
                  )}
                </div>

                {/* Live 4-Stage Port & Pickup Tracker */}
                <PortPickupTracker vehicle={vehicle} variant="full" />

                {/* Shipping & Port Dispatch Summary */}
                <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 font-semibold text-slate-950">
                    <Ship className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                    <span>Shipping &amp; Port Dispatch</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Dispatched To Port</span>
                    <span className="font-semibold text-slate-950 text-right">
                      {vehicle.portBalancePort}
                    </span>
                  </div>
                  {arrivalInfo.formattedDate && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">Expected Arrival Date</span>
                      <span className="font-mono font-semibold text-blue-900 text-right tabular-nums">
                        {arrivalInfo.formattedDate}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Vessel / Sailing</span>
                    <span className="font-medium text-slate-950 text-right">
                      {arrivalInfo.vesselName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Shipping Method</span>
                    <span className="font-medium text-slate-950 text-right">
                      {arrivalInfo.portShippingMethod} (Fixed)
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Status</span>
                    <span className="font-medium text-blue-900 text-right">
                      {arrivalInfo.trackingStage}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Bill of Lading</span>
                    <span className="font-medium text-slate-950 text-right">
                      Ready for B/L Consignee Transfer
                    </span>
                  </div>
                </div>

                {/* Locked Dispatched Destination Port Card */}
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-blue-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Dispatched Destination Port (Locked)</span>
                    </span>
                    <span>Port Balance</span>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-600">
                      Already Departed Japan For
                    </div>
                    <div className="font-display text-lg font-bold text-slate-950 mt-0.5 flex items-center gap-1.5">
                      <Anchor className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                      <span>{vehicle.portBalancePort}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-blue-200/80 text-xs">
                    <div>
                      <div className="text-slate-500">Vessel Name</div>
                      <div className="font-medium text-slate-950 mt-0.5">
                        {arrivalInfo.vesselName}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Shipping Method</div>
                      <div className="font-medium text-slate-950 mt-0.5">
                        {arrivalInfo.portShippingMethod}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Estimated Arrival Date</div>
                      <div className="font-mono font-semibold text-blue-900 mt-0.5 inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{arrivalInfo.formattedDate ?? arrivalInfo.trackingStage}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="single-locked-port"
                      className="block text-[11px] font-medium text-slate-700 mb-1"
                    >
                      Destination Port (Fixed)
                    </label>
                    <select
                      id="single-locked-port"
                      disabled
                      aria-label="Locked destination port for Port Balance vehicle"
                      value={vehicle.portBalancePort || ''}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-slate-100 text-slate-900 cursor-not-allowed"
                    >
                      <option value={vehicle.portBalancePort || ''}>
                        {vehicle.portBalancePort}
                      </option>
                    </select>
                    <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                      Because this is a Port Balance-Release vehicle, ocean freight is already booked and shipped exclusively to{' '}
                      <strong className="text-slate-950">{vehicle.portBalancePort}</strong>.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => (onQuickQuote || onToggleInquiry)(vehicle)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Claim &amp; Pay Remaining Balance</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleInquiry(vehicle)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        isInInquiry
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isInInquiry
                        ? 'Saved in Inquiry List'
                        : '+ Multi-Unit Inquiry'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyQuoteSummary}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      {copiedQuote ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-700">Quote Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Release Quote</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Step 1: Total Price Calculator (Japan Yard Stock) */
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-[#0F172A] text-white flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">
                  Step 1. Calculate Total CIF Price
                </h2>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {vehicle.m3Volume} m³
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label
                    htmlFor="single-port-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Destination Country / Port
                  </label>
                  <select
                    id="single-port-select"
                    value={selectedPort.id}
                    onChange={(e) => {
                      const found = DESTINATION_PORTS.find((p) => p.id === e.target.value);
                      if (found) onChangePort(found);
                    }}
                    className="w-full px-3 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
                  >
                    {DESTINATION_PORTS.map((port) => (
                      <option key={port.id} value={port.id}>
                        {port.country} — {port.portName} ({port.transitDays})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['Ro-Ro Vessel', 'Container (20ft)'] as ShippingMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => onChangeShippingMethod(method)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        shippingMethod === method
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>

                <label className="flex items-start gap-2.5 p-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInsurance}
                    onChange={(e) => onChangeInsurance(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#B91C1C] cursor-pointer"
                  />
                  <span className="text-xs text-slate-700">
                    Marine Transit Insurance + {selectedPort.mandatoryInspection}
                  </span>
                </label>

                {/* Itemized Price Breakdown Table */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>FOB Price ({vehicle.yardPort})</span>
                    <span className="font-mono tabular-nums">{formatPrice(cif.fobUsd)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Ocean Freight ({shippingMethod})</span>
                    <span className="font-mono tabular-nums">{formatPrice(cif.freightUsd)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Pre-Export Inspection Fee</span>
                    <span className="font-mono tabular-nums">{formatPrice(cif.inspectionFeeUsd)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Marine Insurance</span>
                    <span className="font-mono tabular-nums">{formatPrice(cif.insuranceUsd)}</span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2 mt-2 border-t border-slate-200">
                    <span className="font-display font-bold text-slate-950">
                      Total CIF ({selectedPort.portName})
                    </span>
                    <span className="font-mono text-xl font-bold text-[#B91C1C] tabular-nums">
                      {formatPrice(cif.totalCifUsd, { showCode: true })}
                    </span>
                  </div>
                  {currency !== 'USD' && (
                    <p className="text-[11px] font-mono text-slate-500 text-right tabular-nums">
                      Base export quote: USD ${cif.totalCifUsd.toLocaleString()}
                    </p>
                  )}
                </div>

                {/* Destination Import Readiness & Next Vessel Departure */}
                <div
                  className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                    importReadiness.status === 'compliant'
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        importReadiness.status === 'compliant'
                          ? 'text-emerald-900'
                          : 'text-amber-900'
                      }`}
                    >
                      {importReadiness.status === 'compliant' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      )}
                      <span>{importReadiness.headline}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] pt-1">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                      <span className={importReadiness.steeringOk ? 'font-medium text-slate-800' : 'font-semibold text-amber-900'}>
                        {importReadiness.steeringLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                      <span className={importReadiness.ageOk ? 'font-medium text-slate-800' : 'font-semibold text-amber-900'}>
                        {importReadiness.ageLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Ship className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                      Next Sailing: <strong className="text-slate-900">{importReadiness.nextVesselDeparture}</strong>
                    </span>
                    <span className="font-mono text-slate-700">{selectedPort.transitDays}</span>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {importReadiness.ruleNote}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => (onQuickQuote || onToggleInquiry)(vehicle)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Request Proforma / Reserve Unit</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleInquiry(vehicle)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        isInInquiry
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isInInquiry
                        ? 'Saved in Inquiry List'
                        : '+ Multi-Unit Inquiry'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyQuoteSummary}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      {copiedQuote ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-700">CIF Quote Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy CIF Quote</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Similar Stock Grid */}
      {relatedVehicles.length > 0 && (
        <section className="pt-8 border-t border-slate-200">
          <h2 className="font-display text-xl font-bold text-slate-950 mb-5">
            Similar Vehicles in Export Stock
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedVehicles.map((rel) => {
              const relCif = calculateVehicleCif(
                rel,
                selectedPort,
                shippingMethod,
                includeInsurance
              );
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectVehicle(rel)}
                  className="text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <CleanVehicleImage
                      src={rel.imageUrl}
                      alt={`${rel.year} ${rel.make} ${rel.model}`}
                      className="w-full h-full object-cover object-center"
                    />
                    <VehicleWatermark size="sm" />
                  </div>
                  <div className="p-4">
                    <p className="font-mono text-[11px] text-slate-500">
                      {normalizePlainText(rel.stockNo)} · {rel.yardPort} · Grade {normalizePlainText(rel.auctionGrade)}
                    </p>
                    <h3 className="mt-1 font-display text-sm font-bold text-slate-950 truncate">
                      {rel.year} {normalizePlainText(rel.make)} {normalizePlainText(rel.model)}
                    </h3>
                    <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                      <span className="font-bold text-slate-950">
                        FOB {formatPrice(rel.fobUsd)}
                      </span>
                      <span className="font-semibold text-[#B91C1C]">
                        CIF {formatPrice(relCif.totalCifUsd)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Viewed Vehicles */}
      {otherRecentlyViewed.length > 0 && (
        <section className="pt-8 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold text-slate-950">
              <Clock className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
              <span>Recently Viewed Stock</span>
            </h2>
            <span className="text-xs text-slate-500">
              Quick jump back to cars you inspected
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {otherRecentlyViewed.map((recent) => {
              const recCif = calculateVehicleCif(
                recent,
                selectedPort,
                shippingMethod,
                includeInsurance
              );
              return (
                <button
                  key={recent.id}
                  type="button"
                  onClick={() => onSelectVehicle(recent)}
                  className="text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <CleanVehicleImage
                      src={recent.imageUrl}
                      alt={`${recent.year} ${recent.make} ${recent.model}`}
                      className="w-full h-full object-cover object-center"
                    />
                    <VehicleWatermark size="sm" />
                  </div>
                  <div className="p-4">
                    <p className="font-mono text-[11px] text-slate-500">
                      {normalizePlainText(recent.stockNo)} · {recent.yardPort} · {recent.mileageKm.toLocaleString()} km
                    </p>
                    <h3 className="mt-1 font-display text-sm font-bold text-slate-950 truncate">
                      {recent.year} {normalizeMakeName(recent.make)} {normalizePlainText(recent.model)}
                    </h3>
                    <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                      <span className="font-bold text-slate-950">
                        FOB {formatPrice(recent.fobUsd)}
                      </span>
                      <span className="font-semibold text-[#B91C1C]">
                        CIF {formatPrice(recCif.totalCifUsd)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {isAuctionSheetOpen && (
        <AuctionSheetModal
          vehicle={vehicle}
          initialLanguage={auctionSheetLang}
          onClose={() => setIsAuctionSheetOpen(false)}
        />
      )}
    </div>
  );
}
