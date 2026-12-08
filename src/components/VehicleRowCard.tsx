import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  Anchor,
  Calendar,
  Camera,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  GitCompareArrows,
  Heart,
  Mail,
  Plus,
} from 'lucide-react';
import { fetchVehicleGallery } from '../data/firebaseStore';
import { calculateVehicleCif } from '../data/ports';
import {
  DestinationPort,
  MAX_VEHICLE_GALLERY_PHOTOS,
  ShippingMethod,
  Vehicle,
} from '../types/vehicle';
import { useCurrency } from '../utils/currency';
import { getPortArrivalSummary } from '../utils/portSchedule';
import { normalizeBodyType, normalizePlainText } from '../utils/textNormalize';
import { useNormalizedVehicleImage } from '../utils/vehicleImageTools';
import { CurrencySelect } from './CurrencySelect';
import { JevicInspectionBadge } from './JevicInspectionBadge';
import { PortPickupTracker } from './PortPickupTracker';
import { VehicleWatermark } from './VehicleWatermark';

interface VehicleRowCardProps {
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

const WHATSAPP_NUMBER = '81450000000';

/* Crisp 1.5px technical outline icons matching the export spec matrix */
function MileageIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20a8 8 0 1 0-8-8 7.9 7.9 0 0 0 1.6 4.8" />
      <path d="M18.4 16.8A8 8 0 0 0 20 12" />
      <path d="m12 12 3.5-3.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <path d="M6.5 12h1.2M16.3 12h1.2M12 6.5v1.2" />
    </svg>
  );
}

function ModelCodeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11" />
      <rect x="3" y="11" width="18" height="6.5" rx="1.8" />
      <path d="M6 17.5V19M18 17.5V19" />
      <circle cx="6.5" cy="14.2" r="1" />
      <circle cx="17.5" cy="14.2" r="1" />
      <path d="M9.5 14.2h5" />
    </svg>
  );
}

function TransmissionIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="6" r="1.5" />
      <circle cx="12" cy="6" r="1.5" />
      <circle cx="18" cy="6" r="1.5" />
      <circle cx="6" cy="18" r="1.5" />
      <circle cx="12" cy="18" r="1.5" />
      <path d="M6 7.5v9M12 7.5v9M18 7.5V12H6" />
    </svg>
  );
}

function FuelPumpIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14" />
      <path d="M2.5 20h14" />
      <rect x="6.5" y="7" width="6" height="4" rx="0.6" />
      <path d="M15 10h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V9.5L19.5 7" />
    </svg>
  );
}

function WheelDriveIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 6.5v3.7M16.8 14.8l-3.2-1.8M7.2 14.8l3.2-1.8" />
    </svg>
  );
}

function SteeringWheelIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M4 11h16M12 14.2v6.3" />
    </svg>
  );
}

function EngineBlockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 7h8M11 7V4.5M8 4.5h6" />
      <path d="M3 10v5M3 12.5h2.5M5.5 9.5h2L9 8h6l2 2h2.5v6H17l-1.5 2H9l-1.5-2h-2z" />
      <path d="M19.5 11.5H21v3h-1.5" />
    </svg>
  );
}

function CarDoorIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19V9.5L10.5 4.5H18a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 19z" />
      <path d="M7.5 10.5l4-3.5h5v4.5h-9z" />
      <path d="M14 14h2.5" />
    </svg>
  );
}

function CargoTruckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="6.5" width="11.5" height="9" rx="1" />
      <path d="M14 9.5h4.2l2.8 3v3h-7" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17.5" cy="17.5" r="1.8" />
      <path d="M2.5 15.5h2.7M8.8 15.5h6.9M19.3 15.5H21" />
    </svg>
  );
}

function EngineCodeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="7" width="14" height="10" rx="1.5" />
      <path d="M8.5 7V4.5M12 7V4.5M15.5 7V4.5M8.5 19.5V17M12 19.5V17M15.5 19.5V17M2.5 10.5H5M2.5 13.5H5M19 10.5h2.5M19 13.5h2.5" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  );
}

function JapanFlagIcon() {
  return (
    <svg
      viewBox="0 0 24 16"
      className="w-5 h-3.5 rounded-[2px] border border-slate-200 shrink-0 shadow-[0_0_0_0.5px_rgba(0,0,0,0.04)]"
      aria-label="Japan"
    >
      <rect width="24" height="16" fill="#FFFFFF" />
      <circle cx="12" cy="8" r="4.2" fill="#BC002D" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
      <path d="M12.03 2C6.5 2 2 6.48 2 12c0 1.85.5 3.65 1.45 5.23L2.2 21.8l4.7-1.23A9.97 9.97 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2zm5.82 14.12c-.25.7-1.44 1.34-2 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.02-1.31-4.99-4.35-5.14-4.55-.15-.2-1.22-1.63-1.22-3.1 0-1.48.77-2.21 1.05-2.51.27-.3.6-.38.8-.38h.58c.18 0 .44-.07.68.52.25.61.86 2.1.94 2.25.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.3.32-.13.62.18.3.78 1.29 1.68 2.09 1.15 1.02 2.13 1.34 2.43 1.49.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.75.83 2.05.98.3.15.5.22.58.35.07.13.07.73-.18 1.43z" />
    </svg>
  );
}

function CleanThumbImage({ src, alt }: { src: string; alt: string }) {
  const cleanSrc = useNormalizedVehicleImage(src);
  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover"
    />
  );
}

export function VehicleRowCard({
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
}: VehicleRowCardProps) {
  const cif = calculateVehicleCif(
    vehicle,
    selectedPort,
    shippingMethod,
    includeInsurance
  );
  const arrivalInfo = getPortArrivalSummary(vehicle);
  const isPortBalance = arrivalInfo.isPortBalance;

  const inlinePhotos = (
    vehicle.galleryImages && vehicle.galleryImages.length > 0
      ? vehicle.galleryImages
      : [vehicle.imageUrl]
  )
    .filter(Boolean)
    .slice(0, MAX_VEHICLE_GALLERY_PHOTOS);

  const [fetchedPhotos, setFetchedPhotos] = useState<string[] | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [imgErrorMap, setImgErrorMap] = useState<Record<number, boolean>>({});
  const fetchedOnceRef = useRef(false);
  const mediaColumnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFetchedPhotos(null);
    setActiveIndex(0);
    setImgErrorMap({});
    fetchedOnceRef.current = false;
  }, [vehicle.id, vehicle.imageUrl, vehicle.photoCount, vehicle.galleryImages?.length]);

  const photos =
    fetchedPhotos && fetchedPhotos.length > 0
      ? fetchedPhotos.slice(0, MAX_VEHICLE_GALLERY_PHOTOS)
      : inlinePhotos;

  const totalCount = Math.max(
    photos.length,
    Math.min(MAX_VEHICLE_GALLERY_PHOTOS, vehicle.photoCount ?? photos.length)
  );
  const displayCount = fetchedPhotos?.length || totalCount;
  const hasMultiple = displayCount > 1;
  const safeIndex = activeIndex < photos.length ? activeIndex : 0;
  const rawActiveUrl =
    !fetchedPhotos && safeIndex === 0 && vehicle.imageUrl
      ? vehicle.imageUrl
      : photos[safeIndex] || vehicle.imageUrl;
  const activeUrl = useNormalizedVehicleImage(rawActiveUrl);

  const hasLowResInlinePhotos = inlinePhotos.some(
    (url) => url.startsWith('data:image/') && url.length < 48000
  );
  const needsBackgroundGalleryLoad =
    !fetchedPhotos && (photos.length < totalCount || hasLowResInlinePhotos);

  useEffect(() => {
    if (!needsBackgroundGalleryLoad || fetchedOnceRef.current || !vehicle.id) {
      return;
    }

    let cancelled = false;
    const triggerFetch = () => {
      if (cancelled || fetchedOnceRef.current) return;
      fetchedOnceRef.current = true;
      void fetchVehicleGallery(vehicle.id)
        .then((cloudPhotos) => {
          if (!cancelled && cloudPhotos.length > 0) {
            setFetchedPhotos(cloudPhotos.slice(0, MAX_VEHICLE_GALLERY_PHOTOS));
          }
        })
        .catch(() => {
          if (!cancelled) {
            fetchedOnceRef.current = false;
          }
        });
    };

    const el = mediaColumnRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      triggerFetch();
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          triggerFetch();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [needsBackgroundGalleryLoad, vehicle.id]);

  const ensureSubcollectionLoaded = async (targetIdx: number) => {
    if (
      fetchedOnceRef.current ||
      (photos.length >= totalCount && !hasLowResInlinePhotos) ||
      !vehicle.id
    ) {
      setActiveIndex(targetIdx % Math.max(1, photos.length));
      return;
    }
    fetchedOnceRef.current = true;
    try {
      const cloudPhotos = await fetchVehicleGallery(vehicle.id);
      if (cloudPhotos.length > 0) {
        const capped = cloudPhotos.slice(0, MAX_VEHICLE_GALLERY_PHOTOS);
        setFetchedPhotos(capped);
        setActiveIndex((targetIdx + capped.length) % capped.length);
        return;
      }
    } catch {
      fetchedOnceRef.current = false;
    }
    setActiveIndex(targetIdx % Math.max(1, photos.length));
  };

  const handleStep = (delta: number, e?: MouseEvent) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    const denominator = fetchedPhotos?.length || Math.max(photos.length, totalCount);
    const nextIdx = (safeIndex + delta + denominator) % denominator;
    if (!fetchedPhotos && (photos.length < totalCount || hasLowResInlinePhotos)) {
      void ensureSubcollectionLoaded(nextIdx);
    } else {
      setActiveIndex((safeIndex + delta + photos.length) % photos.length);
    }
  };

  const handleThumbClick = (idx: number) => {
    if (!fetchedPhotos && (photos.length < totalCount || hasLowResInlinePhotos || idx >= photos.length)) {
      void ensureSubcollectionLoaded(idx);
    } else if (idx < photos.length) {
      setActiveIndex(idx);
    }
  };

  const transmissionLabel =
    vehicle.transmission === 'Manual'
      ? 'MT'
      : vehicle.transmission === 'Automatic'
        ? 'AT'
        : vehicle.transmission;

  const cleanMake = normalizePlainText(vehicle.make);
  const cleanModel = normalizePlainText(vehicle.model);
  const cleanTrim = normalizePlainText(vehicle.trim);
  const cleanStockNo = normalizePlainText(vehicle.stockNo);
  const cleanChassis = normalizePlainText(vehicle.chassisCode);
  const cleanColor = normalizePlainText(vehicle.color);
  const cleanBodyType = normalizeBodyType(vehicle.bodyType);
  const cleanAuctionGrade = normalizePlainText(vehicle.auctionGrade) || '4.5';
  const modelCodeShort = cleanChassis.split('-')[0] || cleanChassis;

  const { formatPrice } = useCurrency();
  const totalPriceUsd =
    isPortBalance && vehicle.depositUsd && vehicle.portBalanceUsd
      ? vehicle.depositUsd + vehicle.portBalanceUsd
      : cif.totalCifUsd;

  const waText = encodeURIComponent(
    [
      'Hello Pjs Venture Sales Team,',
      `Inquiry for: ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.stockNo})`,
      isPortBalance && vehicle.portBalancePort
        ? `Terms: Port Balance (${arrivalInfo.scheduleHeadline}) · Total ${formatPrice(totalPriceUsd, { showCode: true })}`
        : `FOB: ${formatPrice(vehicle.fobUsd, { showCode: true })} (${vehicle.yardPort}) · Est. CIF (${selectedPort.portName}): ${formatPrice(totalPriceUsd, { showCode: true })}`,
      typeof window !== 'undefined'
        ? `Listing: ${window.location.origin}/car/${vehicle.id}`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;

  const firstThreeThumbs = photos.slice(0, 3);
  const fourthPreviewUrl =
    (safeIndex >= 3 ? photos[safeIndex] : photos[3]) ||
    photos[photos.length - 1] ||
    vehicle.imageUrl;
  const remainingMoreCount = Math.max(1, displayCount - 3);
  const showFourthAsDirectThumb = displayCount === 4 && photos.length >= 4;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col md:flex-row hover:border-slate-300 hover:shadow-sm transition-all duration-150">
      {/* Left Column: Main Image + 4-Thumbnail Strip */}
      <div
        ref={mediaColumnRef}
        className="w-full md:w-[286px] lg:w-[306px] shrink-0 p-2.5 flex flex-col"
      >
        <div className="relative aspect-[4/3] md:aspect-auto md:flex-1 md:min-h-[205px] w-full rounded-md overflow-hidden bg-slate-100 select-none">
          <button
            type="button"
            onClick={() => onInspect(vehicle)}
            aria-label={`Inspect ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
            className="w-full h-full md:absolute md:inset-0 block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B91C1C]"
          >
            {!imgErrorMap[safeIndex] && activeUrl ? (
              <>
                <img
                  src={activeUrl}
                  alt={`${vehicle.year} ${cleanMake} ${cleanModel} ${cleanTrim}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgErrorMap((prev) => ({ ...prev, [safeIndex]: true }))
                  }
                  className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-300"
                />
                <VehicleWatermark size="md" />
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-4 text-center">
                <Car className="w-9 h-9 mb-2 text-slate-400" aria-hidden="true" />
                <span className="font-display text-sm font-semibold text-slate-700">
                  {cleanMake} {cleanModel}
                </span>
                <span className="font-mono text-xs text-slate-500 mt-0.5">
                  {cleanStockNo}
                </span>
              </div>
            )}
          </button>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={(e) => handleStep(-1, e)}
                aria-label="Previous vehicle photo"
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => handleStep(1, e)}
                aria-label="Next vehicle photo"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-slate-950/65 hover:bg-slate-950/90 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="pointer-events-none absolute bottom-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/75 text-white font-mono text-[11px] tabular-nums">
                <Camera className="w-3 h-3" aria-hidden="true" />
                <span>
                  {safeIndex + 1}/{displayCount}
                </span>
              </span>
            </>
          )}
        </div>

        {/* 4-Thumbnail Strip Below Main Image */}
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {firstThreeThumbs.map((thumbUrl, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleThumbClick(idx)}
                aria-label={`Show photo ${idx + 1}`}
                className={`relative aspect-[4/3] rounded overflow-hidden cursor-pointer transition-all ${
                  isActive
                    ? 'border-2 border-[#D91B24]'
                    : 'border border-slate-200 hover:border-slate-400'
                }`}
              >
                <CleanThumbImage
                  src={thumbUrl}
                  alt={`${vehicle.make} ${vehicle.model} thumbnail ${idx + 1}`}
                />
              </button>
            );
          })}

          {showFourthAsDirectThumb ? (
            <button
              type="button"
              onClick={() => handleThumbClick(3)}
              aria-label="Show photo 4"
              className={`relative aspect-[4/3] rounded overflow-hidden cursor-pointer transition-all ${
                safeIndex === 3
                  ? 'border-2 border-[#D91B24]'
                  : 'border border-slate-200 hover:border-slate-400'
              }`}
            >
              <CleanThumbImage
                src={photos[3]}
                alt={`${vehicle.make} ${vehicle.model} thumbnail 4`}
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onInspect(vehicle)}
              aria-label={`View all ${displayCount} photos of ${vehicle.make} ${vehicle.model}`}
              className={`relative aspect-[4/3] rounded overflow-hidden cursor-pointer group/more ${
                safeIndex >= 3
                  ? 'border-2 border-[#D91B24]'
                  : 'border border-slate-200 hover:border-slate-400'
              }`}
            >
              <CleanThumbImage
                src={fourthPreviewUrl}
                alt={`View all ${displayCount} photos of ${vehicle.make} ${vehicle.model}`}
              />
              <span className="absolute inset-0 bg-slate-950/55 group-hover/more:bg-slate-950/70 transition-colors flex flex-col items-center justify-center leading-tight text-white font-bold">
                {displayCount > 4 ? (
                  <>
                    <span className="text-xs font-mono tabular-nums">
                      +{remainingMoreCount}
                    </span>
                    <span className="text-[10px] font-medium">Photos</span>
                  </>
                ) : (
                  <span className="text-[11px]">More</span>
                )}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Center Column: Stock Tags, Uppercase Title, 10-Icon Spec Box & Bottom 2-Column Metadata */}
      <div className="flex-1 min-w-0 px-3.5 pb-3 md:py-3 md:px-2 lg:px-3.5 flex flex-col justify-between">
        <div>
          {/* Top Stock & Arrival Tags */}
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E11D48] bg-white text-[#E11D48] text-[11px] font-bold leading-none whitespace-nowrap">
              <svg viewBox="0 0 16 12" className="w-3.5 h-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                <path d="M2 7.5 3.4 3.5h6.4l2 2.5H14v3.5H2z" />
                <circle cx="4.5" cy="9.5" r="1.2" fill="currentColor" />
                <circle cx="11.5" cy="9.5" r="1.2" fill="currentColor" />
              </svg>
              <span>{isPortBalance ? 'Port Stock' : 'Pjs Stock'}</span>
            </span>

            {vehicle.availability === 'New Arrival' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#16A34A] text-white text-[11px] font-bold leading-none whitespace-nowrap">
                <span className="px-1 py-[1px] rounded-[2px] bg-white text-[#16A34A] text-[9px] font-black tracking-tight">
                  NEW
                </span>
                <span>New Arrival</span>
              </span>
            ) : vehicle.availability === 'Port Balance' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#B91C1C] text-white text-[11px] font-bold leading-none whitespace-nowrap">
                <span>Port Balance</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#16A34A] text-white text-[11px] font-bold leading-none whitespace-nowrap">
                <span>Ready to Ship</span>
              </span>
            )}

            <JevicInspectionBadge
              agency={vehicle.inspectionAgency}
              variant="row"
            />
          </div>

          {/* Bold Uppercase Vehicle Title */}
          <h3 className="font-display text-[17px] sm:text-[18px] font-extrabold text-slate-950 uppercase tracking-tight leading-snug">
            <button
              type="button"
              onClick={() => onInspect(vehicle)}
              className="text-left hover:text-[#D91B24] hover:underline underline-offset-2 transition-colors cursor-pointer uppercase"
            >
              {vehicle.year} {cleanMake} {cleanModel} {cleanTrim}
            </button>
          </h3>

          {isPortBalance && (
            <div className="mt-2 space-y-2">
              <div className="px-3 py-1.5 rounded-lg bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Anchor className="w-3.5 h-3.5 text-blue-900 shrink-0" aria-hidden="true" />
                  <span>{arrivalInfo.scheduleHeadline}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#B91C1C] tabular-nums">
                  <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {arrivalInfo.formattedDate
                      ? `ETA ${arrivalInfo.formattedDate}`
                      : arrivalInfo.trackingStage}{' '}
                    · {arrivalInfo.vesselName}
                  </span>
                </span>
              </div>
              <PortPickupTracker vehicle={vehicle} variant="compact" />
            </div>
          )}

          {/* Rounded 2-Row × 5-Column Technical Spec Box with Outline Icons */}
          <div className="mt-2.5 border border-slate-200 rounded-xl bg-white px-3 py-2.5">
            {/* Row 1 */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-x-2.5 gap-y-2.5 pb-2.5 border-b border-slate-200/80">
              <div className="flex items-center gap-1.5 min-w-0">
                <MileageIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 tabular-nums truncate leading-tight">
                    {vehicle.mileageKm.toLocaleString()}km
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Mileage
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <ModelCodeIcon />
                <div className="min-w-0">
                  <dd
                    title={cleanChassis}
                    className="text-[12px] font-bold text-slate-900 truncate leading-tight"
                  >
                    {modelCodeShort}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Model Code
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <TransmissionIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 truncate leading-tight">
                    {transmissionLabel}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Transmission
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <FuelPumpIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 uppercase truncate leading-tight">
                    {vehicle.fuel}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Fuel Type
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <WheelDriveIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 truncate leading-tight">
                    {vehicle.drive}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Drive
                  </dt>
                </div>
              </div>
            </dl>

            {/* Row 2 */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-x-2.5 gap-y-2.5 pt-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <SteeringWheelIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 truncate leading-tight">
                    {vehicle.steering}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Steering
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <EngineBlockIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 tabular-nums truncate leading-tight">
                    {vehicle.engineCc.toLocaleString()}cc
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Engine
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <CarDoorIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 tabular-nums truncate leading-tight">
                    {vehicle.doors}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Doors
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <CargoTruckIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 tabular-nums truncate leading-tight">
                    {vehicle.m3Volume} m³
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Volume
                  </dt>
                </div>
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <EngineCodeIcon />
                <div className="min-w-0">
                  <dd className="text-[12px] font-bold text-slate-900 truncate leading-tight">
                    Grade {cleanAuctionGrade}
                  </dd>
                  <dt className="text-[10.5px] text-slate-400 leading-tight mt-0.5 truncate">
                    Auction Grade
                  </dt>
                </div>
              </div>
            </dl>
          </div>
        </div>

        {/* Bottom 2-Column Metadata Grid (Registration / Body Type / Stock Id & Manufacture / Body color / Inventory location) */}
        <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[12px]">
          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <dt className="w-24 shrink-0 text-slate-500">Reg. Year:</dt>
              <dd className="font-bold text-slate-900 tabular-nums">
                {vehicle.year}
              </dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="w-24 shrink-0 text-slate-500">Body Type:</dt>
              <dd className="font-bold text-slate-900">{cleanBodyType}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="w-24 shrink-0 text-slate-500">Stock Id:</dt>
              <dd className="font-bold text-slate-900 tabular-nums">
                {cleanStockNo}
              </dd>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-baseline gap-2">
              <dt className="w-28 shrink-0 text-slate-500">Manufacture:</dt>
              <dd className="font-bold text-slate-900 tabular-nums">
                {vehicle.year}
              </dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="w-28 shrink-0 text-slate-500">Body color:</dt>
              <dd className="font-bold text-slate-900 uppercase truncate">
                {cleanColor}
              </dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="w-28 shrink-0 text-slate-500">
                {isPortBalance ? 'Arrival Port & Date:' : 'Inventory location:'}
              </dt>
              <dd className="font-bold text-slate-900 leading-tight">
                {isPortBalance ? (
                  <>
                    <span className="block uppercase">{vehicle.portBalancePort}</span>
                    <span className="block text-[11px] font-semibold text-[#B91C1C] mt-0.5">
                      {arrivalInfo.formattedDate
                        ? `${arrivalInfo.isInTransit ? 'Arriving' : 'Arrived'} ${arrivalInfo.formattedDate}`
                        : arrivalInfo.stageLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="block uppercase">{`${vehicle.yardPort}, JAPAN`}</span>
                    <span className="inline-block mt-0.5">
                      <JapanFlagIcon />
                    </span>
                  </>
                )}
              </dd>
            </div>
          </div>
        </dl>
      </div>

      {/* Right Column: Add to Favorites, Inline Currency Switcher, Vehicle Price, Total Price, Via Email & Via WhatsApp */}
      <div className="md:w-[232px] lg:w-[250px] shrink-0 p-3 bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col justify-between gap-2">
        <div>
          {/* Top-Right Add to Favorites & Currency Controls */}
          <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-100">
            <CurrencySelect
              id={`row-curr-${vehicle.id}`}
              variant="card"
              label=""
            />
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(vehicle)}
                aria-pressed={isFavorite}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isFavorite
                    ? 'bg-[#FFF1F2] border-[#E11D48] text-[#E11D48]'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-[#E11D48] hover:text-[#E11D48]'
                }`}
              >
                <Heart
                  className={`w-3 h-3 ${isFavorite ? 'fill-[#E11D48]' : ''}`}
                  aria-hidden="true"
                />
                <span>{isFavorite ? 'Saved' : 'Favorite'}</span>
              </button>
            )}
          </div>

          {isPortBalance && vehicle.portBalanceUsd ? (
            <>
              <div>
                <span className="block text-[10.5px] font-semibold text-[#B91C1C] uppercase tracking-wide">
                  Port Balance-Release
                </span>
                <p className="text-[22px] font-extrabold text-[#E11D48] leading-tight tabular-nums tracking-tight">
                  {formatPrice(vehicle.portBalanceUsd, { showCode: true })}
                </p>
                <span className="block text-[10.5px] font-semibold text-slate-500">
                  Balance Due to Clear ({vehicle.portBalancePort})
                </span>
              </div>

              <div className="mt-2 pt-2 pb-1.5 border-t border-b border-slate-200 space-y-1 text-[11.5px]">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Original CIF Value</span>
                  <span className="font-mono line-through tabular-nums">
                    {formatPrice((vehicle.depositUsd || 0) + vehicle.portBalanceUsd)}
                  </span>
                </div>
                {typeof vehicle.depositUsd === 'number' && vehicle.depositUsd > 0 && (
                  <div className="flex items-center justify-between text-emerald-800 font-medium">
                    <span>Prior Deposit Paid</span>
                    <span className="font-mono tabular-nums">
                      {formatPrice(vehicle.depositUsd, { negate: true })}
                    </span>
                  </div>
                )}
                {arrivalInfo.formattedDate && (
                  <div className="flex items-center justify-between text-blue-900 font-semibold pt-0.5">
                    <span>Arrival Date</span>
                    <span className="font-mono tabular-nums">
                      {arrivalInfo.formattedDate}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600 pt-0.5">
                  <span>Shipping</span>
                  <span className="font-medium text-slate-900">
                    {arrivalInfo.portShippingMethod}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* VEHICLE PRICE (FOB) */}
              <div>
                <span className="block text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide">
                  Vehicle Price
                </span>
                <p className="text-[22px] font-extrabold text-[#E11D48] leading-tight tabular-nums tracking-tight">
                  {formatPrice(vehicle.fobUsd, { showCode: true })}
                </p>
              </div>

              {/* Total Price (CIF / Port Balance) */}
              <div className="mt-1.5 pb-1.5 border-b border-slate-200">
                <span className="block text-[11.5px] font-semibold text-slate-500 truncate">
                  {isPortBalance
                    ? `Total Price (${vehicle.portBalancePort})`
                    : `Total Price (CIF ${selectedPort.portName})`}
                </span>
                <p className="text-[16px] font-extrabold text-slate-950 leading-snug tabular-nums">
                  {formatPrice(totalPriceUsd, { showCode: true })}
                </p>
                <p className="text-[10.5px] text-slate-400">
                  {shippingMethod} · {selectedPort.transitDays}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Get an Estimate / Claim Balance: Via Email & Via WhatsApp */}
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-slate-900">
            {isPortBalance ? 'Claim at this port' : 'Get an estimate'}
          </span>

          <button
            type="button"
            onClick={() => onQuickQuote(vehicle)}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-sm font-bold text-white bg-[#D91B24] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isPortBalance ? 'Claim Balance' : 'Via Email'}</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-sm font-bold text-white bg-[#25D366] hover:bg-[#1EB958] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <WhatsAppIcon />
            <span>Via WhatsApp</span>
          </a>

          {/* Compact Secondary Actions (Quote Cart, Compare, Edit) */}
          <div className="pt-0.5 flex items-center justify-between gap-1 text-[11px]">
            <button
              type="button"
              onClick={() => onToggleInquiry(vehicle)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                isInInquiry
                  ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                  : 'bg-white text-slate-600 hover:text-slate-950 border-slate-200'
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
                  <span>Quote</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(vehicle)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                isInCompare
                  ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C] font-semibold'
                  : 'bg-white text-slate-600 hover:text-slate-950 border-slate-200'
              }`}
            >
              <GitCompareArrows className="w-3 h-3" aria-hidden="true" />
              <span>{isInCompare ? 'Added' : 'Compare'}</span>
            </button>

            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(vehicle)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3 h-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
