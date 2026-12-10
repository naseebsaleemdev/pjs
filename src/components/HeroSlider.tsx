import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gavel,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Ship,
} from 'lucide-react';
import { HERO_PORT_IMAGE } from '../data/vehicles';
import { BodyType, DestinationPort, SteeringSide, Vehicle } from '../types/vehicle';
import { useCurrency } from '../utils/currency';
import {
  getMakeComparisonKey,
  normalizeBodyType,
  normalizeMakeName,
} from '../utils/textNormalize';
import { matchesBodyTypeFilter, matchesMakeFilter } from './PortalSidebar';

interface HeroSliderProps {
  selectedPort: DestinationPort;
  vehicles: Vehicle[];
  filteredCount: number;
  portBalanceCount: number;
  selectedMake: string;
  selectedBodyType: BodyType;
  selectedSteering: 'All' | SteeringSide;
  yearFrom: string;
  maxFob: string;
  maxMileage: string;
  searchQuery: string;
  onChangeMake: (make: string) => void;
  onChangeBodyType: (bodyType: BodyType) => void;
  onChangeSteering: (steering: 'All' | SteeringSide) => void;
  onChangeYearFrom: (year: string) => void;
  onChangeMaxFob: (max: string) => void;
  onChangeMaxMileage: (max: string) => void;
  onChangeSearchQuery: (q: string) => void;
  onOpenPortBalance: () => void;
  onResetFilters: () => void;
  onRequestAuction: () => void;
  onInspectVehicle?: (vehicle: Vehicle) => void;
}

type SearchSectionKey = 'make' | 'body' | 'price' | 'year' | 'mileage';

interface PromoSlide {
  id: string;
  navLabel: string;
  tag: string;
  tagTone: 'crimson' | 'amber' | 'navy';
  headlineTop: string;
  headlineHighlight: string;
  subLine: string;
  ctaLabel: string;
  ctaAction: 'stock' | 'port-deals' | 'auction' | 'suv';
  imageUrl: string;
  imageAlt: string;
  spotlightCar?: Vehicle;
}

const UPLOADED_BANNER_IMAGES = {
  roroRamp:
    '/assets/aistudio/P90340167-fahrzeug-verschiffung-in-bremerhaven-03-2019-2248px_b7a897d7.jpg',
  yokohamaYard:
    '/assets/aistudio/108350134-1786930734502-gettyimages-874289954-dji_0288_42299444.jpeg',
  sunsetPortCarrier: '/assets/aistudio/orig_7b430cf5.webp',
};

const BODY_TYPE_OPTIONS: BodyType[] = [
  'All',
  'SUV',
  'SUV/Crossover',
  'Sedan',
  'Hatchback',
  'Station Wagon',
  'Coupe',
  'Van',
  'Mini Van',
  'Pickup Truck',
  'Bus',
  'Mini Bus',
];

const PRICE_THRESHOLDS: { value: string; usdLimit?: number }[] = [
  { value: 'All' },
  { value: '10000', usdLimit: 10000 },
  { value: '15000', usdLimit: 15000 },
  { value: '20000', usdLimit: 20000 },
  { value: '30000', usdLimit: 30000 },
  { value: '45000', usdLimit: 45000 },
];

const YEAR_OPTIONS: { value: string; label: string }[] = [
  { value: 'All', label: 'Any Year' },
  { value: '2023', label: '2023 & Newer' },
  { value: '2022', label: '2022 & Newer' },
  { value: '2021', label: '2021 & Newer' },
  { value: '2020', label: '2020 & Newer' },
  { value: '2018', label: '2018 & Newer' },
  { value: '2015', label: '2015 & Newer' },
];

const MILEAGE_OPTIONS: { value: string; label: string }[] = [
  { value: 'All', label: 'Any Mileage' },
  { value: '30000', label: 'Up to 30,000 km' },
  { value: '50000', label: 'Up to 50,000 km' },
  { value: '80000', label: 'Up to 80,000 km' },
  { value: '120000', label: 'Up to 120,000 km' },
];

export function HeroSlider({
  selectedPort,
  vehicles,
  filteredCount,
  portBalanceCount,
  selectedMake,
  selectedBodyType,
  selectedSteering,
  yearFrom,
  maxFob,
  maxMileage,
  searchQuery,
  onChangeMake,
  onChangeBodyType,
  onChangeSteering,
  onChangeYearFrom,
  onChangeMaxFob,
  onChangeMaxMileage,
  onChangeSearchQuery,
  onOpenPortBalance,
  onResetFilters,
  onRequestAuction,
  onInspectVehicle,
}: HeroSliderProps) {
  const { formatPrice } = useCurrency();
  const priceOptions = useMemo(
    () =>
      PRICE_THRESHOLDS.map((item) => ({
        value: item.value,
        label: item.usdLimit
          ? `Up to ${formatPrice(item.usdLimit)}`
          : 'Any FOB Price',
      })),
    [formatPrice]
  );

  const lowestFobUsd = useMemo(() => {
    if (vehicles.length === 0) return 4500;
    return Math.min(...vehicles.map((v) => v.fobUsd));
  }, [vehicles]);

  const maxDiscountPct = useMemo(() => {
    const discounts = vehicles.map((v) => v.discountPct ?? 0).filter((d) => d > 0);
    return discounts.length > 0 ? Math.max(...discounts) : 25;
  }, [vehicles]);

  const featuredDealCar = useMemo(() => {
    const discounted = [...vehicles]
      .filter((v) => (v.discountPct ?? 0) > 0)
      .sort((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0));
    return discounted[0] ?? vehicles[0];
  }, [vehicles]);

  const featuredSuvCar = useMemo(() => {
    return (
      vehicles.find((v) => {
        const bt = normalizeBodyType(v.bodyType);
        return bt === 'SUV' || bt === 'SUV/Crossover' || bt === 'Pickup Truck';
      }) ?? vehicles[0]
    );
  }, [vehicles]);

  const slides: PromoSlide[] = [
    {
      id: 'roro-dispatch-loading',
      navLabel: 'Ro-Ro Loading',
      tag: 'HOT EXPORT CAMPAIGN',
      tagTone: 'crimson',
      headlineTop: 'DIRECT RO-RO CLEARANCE',
      headlineHighlight: `UP TO ${maxDiscountPct}% OFF FOB`,
      subLine: `Direct Yard Prices From ${formatPrice(lowestFobUsd)} · Fast Vessel Dispatch to ${selectedPort.portName}`,
      ctaLabel: 'Browse Export Stock',
      ctaAction: 'stock',
      imageUrl: UPLOADED_BANNER_IMAGES.roroRamp,
      imageAlt: 'Vehicles boarding an ocean Ro-Ro car carrier stern ramp for export',
      spotlightCar: featuredDealCar,
    },
    {
      id: 'yokohama-staging-yard',
      navLabel: 'Yokohama Yard',
      tag: 'YOKOHAMA · NAGOYA · KOBE',
      tagTone: 'amber',
      headlineTop: 'JAPAN INSPECTED STOCK',
      headlineHighlight: `${vehicles.length} READY YARD UNITS`,
      subLine: 'JEVIC & JAAI Pre-Export Certified · Instant Live CIF Calculator by Port',
      ctaLabel: 'Shop 4x4 & SUV Stock',
      ctaAction: 'suv',
      imageUrl: UPLOADED_BANNER_IMAGES.yokohamaYard,
      imageAlt: 'Aerial view of Yokohama export vehicle terminal beside cargo carrier ship',
      spotlightCar: featuredSuvCar,
    },
    {
      id: 'port-balance-fleet',
      navLabel: 'Port Deals',
      tag: 'WEEKLY VESSEL SCHEDULE',
      tagTone: 'navy',
      headlineTop: `YOKOHAMA → ${selectedPort.portName.toUpperCase()}`,
      headlineHighlight: 'PORT BALANCE & IN TRANSIT',
      subLine: `Reserve ${portBalanceCount} already-dispatched vehicles with deposit and settle balance on arrival`,
      ctaLabel: `View Port Deals (${portBalanceCount})`,
      ctaAction: 'port-deals',
      imageUrl: UPLOADED_BANNER_IMAGES.sunsetPortCarrier,
      imageAlt: 'Sunset view of large ocean car carrier docked behind export SUVs',
    },
    {
      id: 'auction-access',
      navLabel: 'Live Auctions',
      tag: 'USS · TAA · HAA LIVE',
      tagTone: 'crimson',
      headlineTop: 'DIRECT AUCTION ACCESS',
      headlineHighlight: '150,000+ WEEKLY LOTS',
      subLine: 'Request English-translated auction sheets & floor inspection before bidding',
      ctaLabel: 'Open Auction Desk',
      ctaAction: 'auction',
      imageUrl: HERO_PORT_IMAGE,
      imageAlt: 'Deep-sea export port logistics and car carrier terminal',
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [openSection, setOpenSection] = useState<SearchSectionKey | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (isHovered || slides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [isHovered, slides.length]);

  const currentSlide = slides[activeIndex] ?? slides[0];

  const makeCounts = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    vehicles.forEach((v) => {
      const clean = normalizeMakeName(v.make);
      if (!clean) return;
      const key = getMakeComparisonKey(clean);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label: clean, count: 1 });
      }
    });
    return Array.from(map.values())
      .map((entry): [string, number] => [entry.label, entry.count])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [vehicles]);

  const hasActiveSearchFilters =
    selectedMake !== 'All' ||
    selectedBodyType !== 'All' ||
    selectedSteering !== 'All' ||
    yearFrom !== 'All' ||
    maxFob !== 'All' ||
    maxMileage !== 'All' ||
    searchQuery.trim().length > 0;

  const handleBrowseInventory = () => {
    document.getElementById('stock-list')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSlideCta = (action: PromoSlide['ctaAction']) => {
    if (action === 'port-deals') {
      onOpenPortBalance();
      return;
    }
    if (action === 'auction') {
      onRequestAuction();
      return;
    }
    if (action === 'suv') {
      onChangeBodyType('SUV');
    }
    handleBrowseInventory();
  };

  const toggleSection = (key: SearchSectionKey) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - startX;
    if (Math.abs(delta) < 42) return;
    if (delta > 0) {
      goPrev();
    } else {
      goNext();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
    ) {
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const activeMakeLabel =
    selectedMake !== 'All' && searchQuery.trim()
      ? `${selectedMake} · "${searchQuery.trim()}"`
      : selectedMake !== 'All'
      ? selectedMake
      : searchQuery.trim()
      ? `Keyword: "${searchQuery.trim()}"`
      : null;

  const activePriceLabel =
    maxFob === 'All'
      ? null
      : priceOptions.find((p) => p.value === maxFob)?.label ??
        `Up to ${formatPrice(Number(maxFob))}`;

  const activeYearLabel = yearFrom === 'All' ? null : `${yearFrom} & Newer`;

  const activeMileageLabel =
    maxMileage === 'All'
      ? null
      : MILEAGE_OPTIONS.find((m) => m.value === maxMileage)?.label ??
        `Up to ${Number(maxMileage).toLocaleString()} km`;

  const tagStyleMap: Record<PromoSlide['tagTone'], string> = {
    crimson: 'bg-[#DC2626] text-white',
    amber: 'bg-amber-400 text-slate-950',
    navy: 'bg-[#0F172A] text-white border border-white/25',
  };

  return (
    <section
      aria-label="PJS Ventures Export Campaign Slider"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      className="relative w-full bg-slate-900 border-b border-slate-200 overflow-hidden focus:outline-none"
    >
      <div className="relative min-h-[430px] lg:min-h-[465px] flex items-stretch">
        {/* Full-Bleed Vibrant Maritime & Yard Photography Slides */}
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const hasError = failedImages[slide.id];
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none z-0'
              }`}
            >
              {!hasError ? (
                <img
                  src={slide.imageUrl}
                  alt={slide.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className={`w-full h-full object-cover object-center transition-transform duration-1000 ease-out ${
                    isActive ? 'scale-100' : 'scale-[1.03]'
                  }`}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center">
                  <Ship className="w-16 h-16 text-slate-700" aria-hidden="true" />
                </div>
              )}

              {/* Subtle Bottom & Right Directional Gradient Scrim (Leaves Vessels & Yards Clear) */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/15 lg:bg-gradient-to-l lg:from-slate-950/85 lg:via-slate-950/35 lg:to-slate-950/15"
              />
            </div>
          );
        })}

        {/* Foreground Split: Left SBT-Style Quick Search Panel + Unboxed Editorial Hero Display */}
        <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col justify-center">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-6">
            {/* Left Floating Stacked Search Card */}
            <div className="w-full lg:w-[355px] shrink-0 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900">
              <div className="bg-[#0F172A] px-4 py-2.5 text-white flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-base font-bold tabular-nums text-white">
                    {filteredCount.toLocaleString()}
                  </span>
                  <span className="text-xs font-medium text-slate-200">
                    {filteredCount === 1 ? 'Car Available' : 'Cars Available'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {hasActiveSearchFilters && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenPortBalance}
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer tabular-nums"
                  >
                    Port Deals ({portBalanceCount}) →
                  </button>
                </div>
              </div>

              {/* Steering Quick Switch */}
              <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Steering
                </span>
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                  {(['All', 'RHD', 'LHD'] as const).map((side) => {
                    const active = selectedSteering === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => onChangeSteering(side)}
                        className={`px-2.5 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F172A] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {side}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5 Stacked Bordered Accordion Rows */}
              <div className="p-3.5 space-y-2.5">
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200 bg-white">
                  {/* 1. Make & Model */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('make')}
                      aria-expanded={openSection === 'make'}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`text-[13px] truncate ${
                          activeMakeLabel ? 'font-semibold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {activeMakeLabel ?? 'Select a Make and Model'}
                      </span>
                      <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
                        {openSection === 'make' ? (
                          <Minus className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </button>

                    {openSection === 'make' && (
                      <div className="px-3 py-2.5 bg-slate-50 border-t border-slate-200 space-y-2">
                        <input
                          type="text"
                          aria-label="Model or Chassis Code"
                          value={searchQuery}
                          onChange={(e) => onChangeSearchQuery(e.target.value)}
                          placeholder="Model or chassis (e.g. Prado, Hiace)..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#B91C1C]"
                        />
                        <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-1.5 pr-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onChangeMake('All');
                              setOpenSection(null);
                            }}
                            className={`px-2 py-1 rounded text-xs font-medium text-left flex items-center justify-between cursor-pointer ${
                              selectedMake === 'All'
                                ? 'bg-[#B91C1C] text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span>All Makes</span>
                            <span className="font-mono text-[10px] opacity-80 tabular-nums">
                              {vehicles.length}
                            </span>
                          </button>
                          {makeCounts.map(([make, count]) => {
                            const active =
                              selectedMake !== 'All' &&
                              matchesMakeFilter(make, selectedMake);
                            return (
                              <button
                                key={make}
                                type="button"
                                onClick={() => {
                                  onChangeMake(active ? 'All' : make);
                                  setOpenSection(null);
                                }}
                                className={`px-2 py-1 rounded text-xs font-medium text-left flex items-center justify-between gap-1 cursor-pointer ${
                                  active
                                    ? 'bg-[#B91C1C] text-white'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <span className="truncate">{make}</span>
                                <span className="font-mono text-[10px] opacity-80 tabular-nums shrink-0">
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Body Type */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('body')}
                      aria-expanded={openSection === 'body'}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`text-[13px] truncate ${
                          selectedBodyType !== 'All'
                            ? 'font-semibold text-slate-900'
                            : 'text-slate-500'
                        }`}
                      >
                        {selectedBodyType !== 'All' ? selectedBodyType : 'Select Body Type'}
                      </span>
                      <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
                        {openSection === 'body' ? (
                          <Minus className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </button>

                    {openSection === 'body' && (
                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 max-h-40 overflow-y-auto grid grid-cols-2 gap-1.5">
                        {BODY_TYPE_OPTIONS.map((body) => {
                          const active = selectedBodyType === body;
                          const count =
                            body === 'All'
                              ? vehicles.length
                              : vehicles.filter((v) => matchesBodyTypeFilter(v.bodyType, body)).length;
                          return (
                            <button
                              key={body}
                              type="button"
                              onClick={() => {
                                onChangeBodyType(body);
                                setOpenSection(null);
                              }}
                              className={`px-2 py-1 rounded text-xs font-medium text-left flex items-center justify-between gap-1 cursor-pointer ${
                                active
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span className="truncate">
                                {body === 'All' ? 'All Body Types' : body}
                              </span>
                              <span className="font-mono text-[10px] opacity-80 tabular-nums shrink-0">
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 3. Vehicle Price Range */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('price')}
                      aria-expanded={openSection === 'price'}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`text-[13px] truncate ${
                          activePriceLabel ? 'font-semibold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {activePriceLabel ?? 'Select Vehicle Price Range'}
                      </span>
                      <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
                        {openSection === 'price' ? (
                          <Minus className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </button>

                    {openSection === 'price' && (
                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-1.5">
                        {priceOptions.map((opt) => {
                          const active = maxFob === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                onChangeMaxFob(opt.value);
                                setOpenSection(null);
                              }}
                              className={`px-2 py-1 rounded text-xs font-medium text-left cursor-pointer ${
                                active
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 4. Year Range */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('year')}
                      aria-expanded={openSection === 'year'}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`text-[13px] truncate ${
                          activeYearLabel ? 'font-semibold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {activeYearLabel ?? 'Select Year Range'}
                      </span>
                      <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
                        {openSection === 'year' ? (
                          <Minus className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </button>

                    {openSection === 'year' && (
                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-1.5">
                        {YEAR_OPTIONS.map((opt) => {
                          const active = yearFrom === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                onChangeYearFrom(opt.value);
                                setOpenSection(null);
                              }}
                              className={`px-2 py-1 rounded text-xs font-medium text-left cursor-pointer ${
                                active
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 5. Mileage (km) */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('mileage')}
                      aria-expanded={openSection === 'mileage'}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`text-[13px] truncate ${
                          activeMileageLabel ? 'font-semibold text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {activeMileageLabel ?? 'Select Mileage (km)'}
                      </span>
                      <span className="w-5 h-5 rounded-full border border-slate-300 flex items-center justify-center text-slate-500 shrink-0">
                        {openSection === 'mileage' ? (
                          <Minus className="w-3 h-3" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </button>

                    {openSection === 'mileage' && (
                      <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-1.5">
                        {MILEAGE_OPTIONS.map((opt) => {
                          const active = maxMileage === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                onChangeMaxMileage(opt.value);
                                setOpenSection(null);
                              }}
                              className={`px-2 py-1 rounded text-xs font-medium text-left cursor-pointer ${
                                active
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Full-Width Crimson Search CTA */}
                <button
                  type="button"
                  onClick={handleBrowseInventory}
                  className="w-full py-2.5 px-4 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm tabular-nums"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>Search ({filteredCount})</span>
                </button>
              </div>
            </div>

            {/* Right Clean Unboxed Promotional Overlay — Photography Shines Through Full-Bleed */}
            <div className="flex-1 min-w-0 flex flex-col justify-end lg:items-end text-left lg:text-right gap-5 pb-1">
              <div className="max-w-xl w-full lg:ml-auto space-y-3">
                <div className="flex flex-wrap items-center lg:justify-end gap-2">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-extrabold tracking-wider uppercase shadow-sm ${tagStyleMap[currentSlide.tagTone]}`}
                  >
                    {currentSlide.tag}
                  </span>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-white uppercase leading-[1.05] drop-shadow-[0_3px_14px_rgba(2,6,23,0.85)]">
                  <span className="block text-slate-100 text-lg sm:text-xl font-bold tracking-wide">
                    {currentSlide.headlineTop}
                  </span>
                  <span className="block text-amber-300 mt-1">
                    {currentSlide.headlineHighlight}
                  </span>
                </h1>

                <p className="text-xs sm:text-sm font-semibold text-white/95 drop-shadow-[0_2px_8px_rgba(2,6,23,0.9)]">
                  {currentSlide.subLine}
                </p>

                {/* Primary & Secondary Action Strip */}
                <div className="pt-1 flex flex-wrap items-center lg:justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSlideCta(currentSlide.ctaAction)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                  >
                    <span>{currentSlide.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={onRequestAuction}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white bg-slate-950/65 hover:bg-slate-950/90 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Gavel className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Auction Desk</span>
                  </button>
                </div>

                {/* Compact Featured Unit Strip (Clickable when vehicle detail callback exists) */}
                {currentSlide.spotlightCar && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onInspectVehicle && currentSlide.spotlightCar) {
                        onInspectVehicle(currentSlide.spotlightCar);
                      } else {
                        handleBrowseInventory();
                      }
                    }}
                    className="mt-2 ml-auto w-full sm:w-auto sm:min-w-[330px] max-w-md p-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-950/90 border border-white/20 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer shadow-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={
                          currentSlide.spotlightCar.imageUrl ||
                          currentSlide.spotlightCar.galleryImages?.[0] ||
                          currentSlide.imageUrl
                        }
                        alt={`${currentSlide.spotlightCar.year} ${currentSlide.spotlightCar.make} ${currentSlide.spotlightCar.model}`}
                        className="w-16 h-11 rounded-md object-cover shrink-0 bg-slate-800"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {currentSlide.spotlightCar.year} {currentSlide.spotlightCar.make}{' '}
                          {currentSlide.spotlightCar.model}
                        </p>
                        <p className="text-[11px] text-slate-300 font-mono truncate tabular-nums">
                          {currentSlide.spotlightCar.yardPort} Yard ·{' '}
                          {currentSlide.spotlightCar.mileageKm.toLocaleString()} km
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 pl-2 border-l border-white/15">
                      <span className="block text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                        FOB Price
                      </span>
                      <span className="font-mono text-sm font-extrabold text-white tabular-nums">
                        {formatPrice(currentSlide.spotlightCar.fobUsd)}
                      </span>
                    </div>
                  </button>
                )}
              </div>

              {/* Clean Slide Switcher Tabs + Prev/Next Controls */}
              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 w-full">
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="tablist"
                  aria-label="Choose promotional banner"
                >
                  {slides.map((slide, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveIndex(idx)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : 'bg-slate-950/60 text-white/85 hover:bg-slate-950/85 hover:text-white border border-white/15'
                        }`}
                      >
                        {slide.navLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous promotion"
                    className="w-8 h-8 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next promotion"
                    className="w-8 h-8 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
