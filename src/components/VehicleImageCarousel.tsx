import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { Camera, Car, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { fetchVehicleGallery } from '../data/firebaseStore';
import { MAX_VEHICLE_GALLERY_PHOTOS, Vehicle } from '../types/vehicle';
import { useNormalizedVehicleImage } from '../utils/vehicleImageTools';
import { VehicleWatermark } from './VehicleWatermark';

interface VehicleImageCarouselProps {
  vehicle: Vehicle;
  onInspect: (vehicle: Vehicle) => void;
  containerClassName: string;
  showCameraCounter?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (vehicle: Vehicle) => void;
}

export function VehicleImageCarousel({
  vehicle,
  onInspect,
  containerClassName,
  showCameraCounter = true,
  isFavorite = false,
  onToggleFavorite,
}: VehicleImageCarouselProps) {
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
  const touchStartXRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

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
  const hasMultiple = totalCount > 1;
  const safeIndex = activeIndex < photos.length ? activeIndex : 0;
  const candidateUrl =
    !fetchedPhotos && safeIndex === 0 && vehicle.imageUrl
      ? vehicle.imageUrl
      : photos[safeIndex] || vehicle.imageUrl;
  const rawActiveUrl = candidateUrl;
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

    const el = containerRef.current;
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

  const handleDotClick = (idx: number, e: MouseEvent) => {
    e.stopPropagation();
    if (!fetchedPhotos && (photos.length < totalCount || hasLowResInlinePhotos || idx >= photos.length)) {
      void ensureSubcollectionLoaded(idx);
    } else if (idx < photos.length) {
      setActiveIndex(idx);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - startX;
    if (Math.abs(delta) < 36) return;
    handleStep(delta > 0 ? -1 : 1);
  };

  const displayCount = fetchedPhotos?.length || totalCount;

  return (
    <div
      ref={containerRef}
      className={`relative bg-slate-100 overflow-hidden select-none ${containerClassName}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      role="region"
      aria-roledescription="carousel"
      aria-label={`${vehicle.year} ${vehicle.make} ${vehicle.model} photos`}
    >
      <button
        type="button"
        onClick={() => onInspect(vehicle)}
        aria-label={`Inspect ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B91C1C]"
      >
        {!imgErrorMap[safeIndex] && activeUrl ? (
          <>
            <img
              src={activeUrl}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim} (${safeIndex + 1} of ${displayCount})`}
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
              {vehicle.make} {vehicle.model}
            </span>
            <span className="font-mono text-xs text-slate-500 mt-0.5">
              {vehicle.stockNo}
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

          {/* Bottom Carousel Dot Indicators */}
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1 px-1.5 py-1 rounded bg-slate-950/55 backdrop-blur-xs">
            {(() => {
              const dotCount = Math.min(displayCount, 8);
              const activeDot =
                displayCount <= 8
                  ? safeIndex
                  : Math.min(
                      dotCount - 1,
                      Math.floor((safeIndex / Math.max(1, displayCount - 1)) * (dotCount - 1))
                    );
              return Array.from({ length: dotCount }).map((_, idx) => {
                const active = idx === activeDot;
                const targetPhotoIdx =
                  displayCount <= 8
                    ? idx
                    : Math.round((idx / Math.max(1, dotCount - 1)) * (displayCount - 1));
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => handleDotClick(targetPhotoIdx, e)}
                    aria-label={`View photo ${targetPhotoIdx + 1} of ${displayCount}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      active ? 'w-3.5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                );
              });
            })()}
          </div>
        </>
      )}

      {onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(vehicle);
          }}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${vehicle.year} ${vehicle.make} ${vehicle.model} from favorites`
              : `Add ${vehicle.year} ${vehicle.make} ${vehicle.model} to favorites`
          }
          title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full shadow-sm border flex items-center justify-center transition-all cursor-pointer ${
            isFavorite
              ? 'bg-white border-[#B91C1C]/30 text-[#B91C1C]'
              : 'bg-white/90 hover:bg-white border-slate-200/80 text-slate-700 hover:text-[#B91C1C]'
          }`}
        >
          <Heart
            className={`w-4 h-4 ${isFavorite ? 'fill-[#B91C1C]' : ''}`}
            aria-hidden="true"
          />
        </button>
      )}

      {showCameraCounter && (
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/75 text-white font-mono text-[11px] tabular-nums">
          <Camera className="w-3 h-3" aria-hidden="true" />
          <span>
            {hasMultiple ? `${safeIndex + 1}/${displayCount}` : displayCount}
          </span>
        </span>
      )}
    </div>
  );
}
