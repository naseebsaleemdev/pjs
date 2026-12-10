import { useMemo, useState } from 'react';
import {
  Anchor,
  Calendar,
  ChevronRight,
  FileCheck2,
  GitCompareArrows,
  Heart,
  LayoutGrid,
  List,
  LocateFixed,
  MapPin,
  Pin,
  RotateCcw,
  Search,
  Ship,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { getNearestPortFromList } from '../data/portDetector';
import { DESTINATION_PORTS } from '../data/ports';
import {
  BodyType,
  DestinationPort,
  PageRoute,
  ShippingMethod,
  SteeringSide,
  Vehicle,
} from '../types/vehicle';
import { formatPortArrivalDate } from '../utils/portSchedule';
import {
  DiscountBracket,
  PortalSidebar,
  PriceBracket,
  SpecialFilter,
  matchesBodyTypeFilter,
  matchesDiscountBracket,
  matchesMakeFilter,
  matchesPriceBracket,
  matchesSpecialCategory,
  matchesStockCountry,
} from './PortalSidebar';
import { VehicleCard } from './VehicleCard';
import { VehicleRowCard } from './VehicleRowCard';
import { useCurrency } from '../utils/currency';
import { getMakeComparisonKey, normalizeMakeName } from '../utils/textNormalize';

const PORT_DEALS_FIXED_PORT_KEY = 'pjs_port_deals_fixed_port_v1';

type SortOption = 'fob-asc' | 'fob-desc' | 'year-desc' | 'mileage-asc';

interface PortDealsPageProps {
  portBalanceVehicles: Vehicle[];
  selectedPort: DestinationPort;
  isDetectingPort: boolean;
  detectedLocationLabel: string | null;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  inquiryList: Vehicle[];
  compareIds: string[];
  favoriteIds: string[];
  onSelectGlobalPort: (port: DestinationPort) => void;
  onDetectNearbyPort: () => Promise<DestinationPort>;
  onInspectVehicle: (vehicle: Vehicle) => void;
  onToggleInquiry: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onToggleFavorite: (vehicle: Vehicle) => void;
  onQuickQuote: (vehicle: Vehicle) => void;
  onEditVehicle?: (vehicle: Vehicle) => void;
  onNavigate: (route: PageRoute) => void;
}

const BODY_OPTIONS: BodyType[] = [
  'All',
  'SUV',
  'SUV/Crossover',
  'Pickup Truck',
  'Van',
  'Mini Van',
  'Sedan',
  'Bus',
  'Mini Bus',
  'Hatchback',
  'Coupe',
  'Convertible',
  'Station Wagon',
  'Machinery',
  'Forklift',
  'Tractor',
  'Tractor Head',
  'Motorcycle',
];

function extractPortTokens(label: string): string[] {
  const cleaned = label.trim().toLowerCase();
  if (!cleaned) return [];
  const pieces = cleaned
    .split(/[(),/\-]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3 && p !== 'port' && p !== 'islamic' && p !== 'king');
  return Array.from(new Set([cleaned, ...pieces]));
}

export function resolveDestinationPortForLabel(
  portLabel: string
): DestinationPort | undefined {
  const tokens = extractPortTokens(portLabel);
  if (tokens.length === 0) return undefined;

  return DESTINATION_PORTS.find((dp) => {
    const dpTokens = extractPortTokens(`${dp.portName} ${dp.country}`);
    return tokens.some((t) =>
      dpTokens.some((dt) => dt === t || dt.includes(t) || t.includes(dt))
    );
  });
}

export function matchesNearbyPortFilter(
  vehiclePortLabel: string | undefined,
  targetPort: DestinationPort | null,
  rawPortLabel: string | null
): boolean {
  const vPort = (vehiclePortLabel || '').trim();
  if (!targetPort && !rawPortLabel) return true;
  if (!vPort) return false;

  const vTokens = extractPortTokens(vPort);
  if (rawPortLabel) {
    const rTokens = extractPortTokens(rawPortLabel);
    if (vPort.toLowerCase() === rawPortLabel.trim().toLowerCase()) return true;
    return rTokens.some((rt) =>
      vTokens.some((vt) => vt === rt || vt.includes(rt) || rt.includes(vt))
    );
  }

  if (!targetPort) return true;
  const targetTokens = extractPortTokens(targetPort.portName);
  const countryLower = targetPort.country.trim().toLowerCase();

  return (
    targetTokens.some((tt) =>
      vTokens.some((vt) => vt === tt || vt.includes(tt) || tt.includes(vt))
    ) || vTokens.some((vt) => vt === countryLower)
  );
}

export function PortDealsPage({
  portBalanceVehicles,
  selectedPort,
  isDetectingPort,
  detectedLocationLabel,
  shippingMethod,
  includeInsurance,
  inquiryList,
  compareIds,
  favoriteIds,
  onSelectGlobalPort,
  onDetectNearbyPort,
  onInspectVehicle,
  onToggleInquiry,
  onToggleCompare,
  onToggleFavorite,
  onQuickQuote,
  onEditVehicle,
  onNavigate,
}: PortDealsPageProps) {
  const { currency, formatPrice } = useCurrency();
  // Fixed destination port filter ('all' | 'port:<id>' | 'raw:<portLabel>'), persisted across navigation
  const [nearbyPortValue, setNearbyPortValue] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(PORT_DEALS_FIXED_PORT_KEY);
      if (
        saved &&
        (saved === 'all' || saved.startsWith('port:') || saved.startsWith('raw:'))
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'all';
  });
  const [statusFilter, setStatusFilter] = useState<'all' | 'at-port' | 'in-transit'>('all');

  // Full Directory Filters (matching Used Cars & Home)
  const [selectedMake, setSelectedMake] = useState<string>('All');
  const [selectedBodyType, setSelectedBodyType] = useState<BodyType>('All');
  const [selectedFuel, setSelectedFuel] = useState<string>('All');
  const [selectedSteering, setSelectedSteering] = useState<'All' | SteeringSide>('All');
  const [yearFrom, setYearFrom] = useState<string>('All');
  const [maxFob, setMaxFob] = useState<string>('All');
  const [priceBracket, setPriceBracket] = useState<PriceBracket>('all');
  const [discountBracket, setDiscountBracket] = useState<DiscountBracket>('all');
  const [specialFilter, setSpecialFilter] = useState<SpecialFilter>('all');
  const [selectedStockCountry, setSelectedStockCountry] = useState<string>('All');
  const [selectedYard, setSelectedYard] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('fob-asc');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [showMobileSidebar, setShowMobileSidebar] = useState<boolean>(false);

  const makes = useMemo(() => {
    const map = new Map<string, string>();
    portBalanceVehicles.forEach((v) => {
      const clean = normalizeMakeName(v.make);
      if (!clean) return;
      const key = getMakeComparisonKey(clean);
      if (key && !map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [portBalanceVehicles]);

  // Active ports that currently have Port Deals inventory
  const activeDealPorts = useMemo(() => {
    const map = new Map<
      string,
      {
        value: string;
        label: string;
        portObj: DestinationPort | null;
        count: number;
        arrivalDates: string[];
      }
    >();

    portBalanceVehicles.forEach((v) => {
      const raw = (v.portBalancePort || '').trim();
      if (!raw) return;
      const matched = resolveDestinationPortForLabel(raw);
      const value = matched ? `port:${matched.id}` : `raw:${raw}`;
      const label = matched ? `${matched.portName}, ${matched.country}` : raw;
      const formattedDate = formatPortArrivalDate(v.portArrivalDate);
      const existing = map.get(value);
      if (existing) {
        existing.count += 1;
        if (formattedDate && !existing.arrivalDates.includes(formattedDate)) {
          existing.arrivalDates.push(formattedDate);
        }
      } else {
        map.set(value, {
          value,
          label,
          portObj: matched ?? null,
          count: 1,
          arrivalDates: formattedDate ? [formattedDate] : [],
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [portBalanceVehicles]);

  const activeFilterPortObj = useMemo(() => {
    if (!nearbyPortValue.startsWith('port:')) return null;
    const id = nearbyPortValue.slice('port:'.length);
    return DESTINATION_PORTS.find((p) => p.id === id) ?? null;
  }, [nearbyPortValue]);

  const activeFilterRawLabel = useMemo(() => {
    if (!nearbyPortValue.startsWith('raw:')) return null;
    return nearbyPortValue.slice('raw:'.length);
  }, [nearbyPortValue]);

  const nearestAvailableDealPort = useMemo(() => {
    if (!activeFilterPortObj) return null;
    const portsWithDeals = activeDealPorts
      .map((item) => item.portObj)
      .filter((p): p is DestinationPort => Boolean(p));
    if (
      portsWithDeals.length === 0 ||
      typeof activeFilterPortObj.lat !== 'number' ||
      typeof activeFilterPortObj.lng !== 'number'
    ) {
      return activeDealPorts[0] ?? null;
    }
    const nearest = getNearestPortFromList(
      portsWithDeals,
      activeFilterPortObj.lat,
      activeFilterPortObj.lng
    );
    return (
      activeDealPorts.find((item) => item.portObj?.id === nearest.id) ??
      activeDealPorts[0] ??
      null
    );
  }, [activeDealPorts, activeFilterPortObj]);

  const persistFixedPort = (value: string) => {
    setNearbyPortValue(value);
    try {
      if (value === 'all') {
        localStorage.removeItem(PORT_DEALS_FIXED_PORT_KEY);
      } else {
        localStorage.setItem(PORT_DEALS_FIXED_PORT_KEY, value);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectNearbyPort = (value: string) => {
    persistFixedPort(value);
    if (value.startsWith('port:')) {
      const id = value.slice('port:'.length);
      const found = DESTINATION_PORTS.find((p) => p.id === id);
      if (found) onSelectGlobalPort(found);
    }
  };

  const handleDetectMyPort = async () => {
    const detected = await onDetectNearbyPort();
    persistFixedPort(`port:${detected.id}`);
  };

  const handleResetAllFilters = () => {
    persistFixedPort('all');
    setStatusFilter('all');
    setSelectedMake('All');
    setSelectedBodyType('All');
    setSelectedFuel('All');
    setSelectedSteering('All');
    setYearFrom('All');
    setMaxFob('All');
    setPriceBracket('all');
    setDiscountBracket('all');
    setSpecialFilter('all');
    setSelectedStockCountry('All');
    setSelectedYard('All');
    setSearchQuery('');
    setSortBy('fob-asc');
  };

  const vehiclesAtSelectedPort = useMemo(() => {
    if (nearbyPortValue === 'all') return portBalanceVehicles;
    return portBalanceVehicles.filter((v) =>
      matchesNearbyPortFilter(
        v.portBalancePort,
        activeFilterPortObj,
        activeFilterRawLabel
      )
    );
  }, [
    portBalanceVehicles,
    nearbyPortValue,
    activeFilterPortObj,
    activeFilterRawLabel,
  ]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = vehiclesAtSelectedPort.filter((v) => {
      if (
        statusFilter === 'at-port' &&
        v.stockLocation !== 'Port Balance (At Port)'
      ) {
        return false;
      }
      if (
        statusFilter === 'in-transit' &&
        v.stockLocation !== 'Port Balance (In Transit)'
      ) {
        return false;
      }
      if (!matchesMakeFilter(v.make, selectedMake)) return false;
      if (!matchesBodyTypeFilter(v.bodyType, selectedBodyType)) return false;
      if (selectedFuel !== 'All' && v.fuel !== selectedFuel) return false;
      if (selectedSteering !== 'All' && v.steering !== selectedSteering) return false;
      if (selectedYard !== 'All' && v.yardPort !== selectedYard) return false;
      if (yearFrom !== 'All' && v.year < Number(yearFrom)) return false;
      if (maxFob !== 'All' && v.fobUsd > Number(maxFob)) return false;
      if (!matchesPriceBracket(v.fobUsd, priceBracket)) return false;
      if (!matchesDiscountBracket(v.discountPct, discountBracket)) return false;
      if (!matchesSpecialCategory(v, specialFilter)) return false;
      if (!matchesStockCountry(v, selectedStockCountry)) return false;

      if (q) {
        const formattedArrival = formatPortArrivalDate(v.portArrivalDate) || '';
        const hay =
          `${v.make} ${v.model} ${v.trim} ${v.stockNo} ${v.chassisCode} ${v.yardPort} ${v.bodyType} ${v.portBalancePort || ''} ${v.portArrivalDate || ''} ${formattedArrival}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'fob-asc':
          return a.fobUsd - b.fobUsd;
        case 'fob-desc':
          return b.fobUsd - a.fobUsd;
        case 'year-desc':
          return b.year - a.year || b.month - a.month;
        case 'mileage-asc':
          return a.mileageKm - b.mileageKm;
      }
    });
  }, [
    vehiclesAtSelectedPort,
    statusFilter,
    selectedMake,
    selectedBodyType,
    selectedFuel,
    selectedSteering,
    selectedYard,
    yearFrom,
    maxFob,
    priceBracket,
    discountBracket,
    specialFilter,
    selectedStockCountry,
    searchQuery,
    sortBy,
  ]);

  const hasActiveFilters =
    nearbyPortValue !== 'all' ||
    statusFilter !== 'all' ||
    selectedMake !== 'All' ||
    selectedBodyType !== 'All' ||
    selectedFuel !== 'All' ||
    selectedSteering !== 'All' ||
    yearFrom !== 'All' ||
    maxFob !== 'All' ||
    priceBracket !== 'all' ||
    discountBracket !== 'all' ||
    specialFilter !== 'all' ||
    selectedStockCountry !== 'All' ||
    selectedYard !== 'All' ||
    searchQuery.trim() !== '';

  const myDetectedPortMatchCount = useMemo(
    () =>
      portBalanceVehicles.filter((v) =>
        matchesNearbyPortFilter(v.portBalancePort, selectedPort, null)
      ).length,
    [portBalanceVehicles, selectedPort]
  );

  const selectedPortHeading = activeFilterPortObj
    ? `${activeFilterPortObj.portName}, ${activeFilterPortObj.country}`
    : activeFilterRawLabel || 'All Destination Ports';

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Breadcrumb & Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5"
          >
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="hover:text-[#B91C1C] hover:underline cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-medium text-slate-900">Port Deals</span>
          </nav>

          <div className="flex items-center gap-2.5">
            <Anchor className="w-6 h-6 text-[#B91C1C] shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Port Deals &amp; Nearby Port Stock
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
            Select your nearby port to see vehicles already landed or arriving in marine transit for quick Booking Deposit reservation and Port Balance release.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'used-cars' })}
            className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Browse Japan Yard Stock →
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'page', slug: 'chassis-check' })}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            VIN &amp; Chassis Report
          </button>
        </div>
      </div>

      {/* Fixed Destination Port Selector Panel */}
      <section
        aria-label="Fixed Destination Port Selector"
        className="bg-[#0F172A] text-white border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-base font-bold text-white flex items-center gap-2">
                <Pin className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Fixed Arrival Port — Port Deals</span>
              </p>
              {nearbyPortValue !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-semibold">
                  Fixed to {selectedPortHeading}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {nearbyPortValue === 'all'
                ? `Showing all ${portBalanceVehicles.length} Port Deals with arrival port & schedule dates. Select a port below to keep it fixed while browsing.`
                : `Locked on ${selectedPortHeading} — ${vehiclesAtSelectedPort.length} ${
                    vehiclesAtSelectedPort.length === 1 ? 'vehicle' : 'vehicles'
                  } arrived or arriving on vessel.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="sm:min-w-[280px]">
              <label htmlFor="pd-nearby-port" className="sr-only">
                Choose and fix your destination port
              </label>
              <select
                id="pd-nearby-port"
                value={nearbyPortValue}
                onChange={(e) => handleSelectNearbyPort(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-[#B91C1C]"
              >
                <option value="all">
                  All Port Deals Ports ({portBalanceVehicles.length} units)
                </option>
                {activeDealPorts.length > 0 && (
                  <optgroup label="Ports with Scheduled Arrivals & Landed Stock">
                    {activeDealPorts.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label} ({item.count} {item.count === 1 ? 'car' : 'cars'})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="All Global Destination Ports">
                  {DESTINATION_PORTS.map((port) => {
                    const count = portBalanceVehicles.filter((v) =>
                      matchesNearbyPortFilter(v.portBalancePort, port, null)
                    ).length;
                    return (
                      <option key={port.id} value={`port:${port.id}`}>
                        {port.portName}, {port.country}
                        {count > 0 ? ` (${count} ${count === 1 ? 'car' : 'cars'})` : ''}
                      </option>
                    );
                  })}
                </optgroup>
              </select>
            </div>

            <button
              type="button"
              onClick={handleDetectMyPort}
              disabled={isDetectingPort}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isDetectingPort
                  ? 'Detecting Port...'
                  : 'Detect & Fix My Port'}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Arrival Port Tabs with Scheduled Date Hints */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectNearbyPort('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
              nearbyPortValue === 'all'
                ? 'bg-white text-slate-950 border-white'
                : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            All Ports ({portBalanceVehicles.length})
          </button>

          {!activeDealPorts.some((p) => p.portObj?.id === selectedPort.id) && (
            <button
              type="button"
              onClick={() => handleSelectNearbyPort(`port:${selectedPort.id}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                nearbyPortValue === `port:${selectedPort.id}`
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-800/80 text-emerald-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                My Port: {selectedPort.portName}
                {detectedLocationLabel ? ` (${myDetectedPortMatchCount})` : ` (${myDetectedPortMatchCount})`}
              </span>
            </button>
          )}

          {activeDealPorts.map((item) => {
            const active = nearbyPortValue === item.value;
            const isDetected = item.portObj?.id === selectedPort.id;
            const datePreview =
              item.arrivalDates.length > 0 ? item.arrivalDates[0] : null;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handleSelectNearbyPort(item.value)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {active ? (
                  <Pin className="w-3 h-3 text-white shrink-0" aria-hidden="true" />
                ) : isDetected ? (
                  <MapPin className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                ) : null}
                <span>
                  {item.portObj ? item.portObj.portName : item.label} ({item.count})
                </span>
                {datePreview && (
                  <span
                    className={`text-[10px] font-normal px-1.5 py-0.5 rounded ${
                      active ? 'bg-black/25 text-red-50' : 'bg-slate-900/70 text-slate-300'
                    }`}
                  >
                    {datePreview}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3-Step Port Balance-Release Explainer Strip */}
      <section
        aria-label="How Port Balance-Release Deals Work"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <Ship className="w-5 h-5 text-[#B91C1C] mb-2.5" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-950">
            1. Already Aboard Vessel or Docked
          </h2>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            No 5-week sea wait. These units have passed pre-export inspection and are docked or arriving at fixed destination ports.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <Wallet className="w-5 h-5 text-[#B91C1C] mb-2.5" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-950">
            2. Pay Only the Remaining Balance
          </h2>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            The prior buyer&apos;s forfeited deposit is deducted upfront from the shipped CIF value so you clear at a discounted balance.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <FileCheck2 className="w-5 h-5 text-[#B91C1C] mb-2.5" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-950">
            3. Direct B/L Consignee Transfer
          </h2>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Upon balance settlement, we endorse the original Bill of Lading and Export Certificate directly into your name for customs release.
          </p>
        </div>
      </section>

      {/* Horizontal Top Inventory Search Matrix (Same filters as Used Cars page) */}
      <section
        aria-label="Filter Port Deals Inventory"
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <div>
            <label htmlFor="pd-make" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Make
            </label>
            <select
              id="pd-make"
              value={selectedMake}
              onChange={(e) => setSelectedMake(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="All">All Makes</option>
              {makes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pd-body" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Body Type
            </label>
            <select
              id="pd-body"
              value={selectedBodyType}
              onChange={(e) => setSelectedBodyType(e.target.value as BodyType)}
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              {BODY_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Body Types' : b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pd-fuel" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Fuel
            </label>
            <select
              id="pd-fuel"
              value={selectedFuel}
              onChange={(e) => setSelectedFuel(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="All">All Fuels</option>
              <option value="Petrol">Petrol</option>
              <option value="Gasoline">Gasoline</option>
              <option value="Diesel">Diesel</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Electric">Electric</option>
            </select>
          </div>

          <div>
            <label htmlFor="pd-steering" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Steering
            </label>
            <select
              id="pd-steering"
              value={selectedSteering}
              onChange={(e) =>
                setSelectedSteering(e.target.value as 'All' | SteeringSide)
              }
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="All">RHD &amp; LHD</option>
              <option value="RHD">RHD</option>
              <option value="LHD">LHD</option>
            </select>
          </div>

          <div>
            <label htmlFor="pd-year" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Year From
            </label>
            <select
              id="pd-year"
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="All">Any Year</option>
              <option value="2022">2022+</option>
              <option value="2021">2021+</option>
              <option value="2020">2020+</option>
              <option value="2019">2019+</option>
            </select>
          </div>

          <div>
            <label htmlFor="pd-fob" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Max Price ({currency})
            </label>
            <select
              id="pd-fob"
              value={maxFob}
              onChange={(e) => setMaxFob(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="All">No Limit</option>
              <option value="10000">Under {formatPrice(10000)}</option>
              <option value="15000">Under {formatPrice(15000)}</option>
              <option value="20000">Under {formatPrice(20000)}</option>
              <option value="30000">Under {formatPrice(30000)}</option>
            </select>
          </div>

          <div>
            <label htmlFor="pd-stage" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Arrival Stage
            </label>
            <select
              id="pd-stage"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'at-port' | 'in-transit')
              }
              className="w-full px-2.5 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            >
              <option value="all">All Stages</option>
              <option value="at-port">At Port Ready</option>
              <option value="in-transit">In Transit</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by stock no., make, model, chassis code, or arrival port..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-red-50/70 border border-[#B91C1C]/30 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Mobile Sidebar Drawer Trigger */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileSidebar(true)}
          className="w-full py-2.5 px-4 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Shop By Make, Price, Type &amp; Categories</span>
        </button>
      </div>

      {/* Mobile Slide-Over Catalog Filter Sidebar */}
      {showMobileSidebar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Port Deals Filter Sidebar"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setShowMobileSidebar(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[86vw] h-[100dvh] bg-[#F1F5F9] shadow-2xl flex flex-col">
            <div className="px-4 py-3 bg-[#0F172A] text-white flex items-center justify-between shrink-0">
              <span className="font-display text-sm font-bold">
                Port Deals Directory Filters
              </span>
              <button
                type="button"
                onClick={() => setShowMobileSidebar(false)}
                aria-label="Close filter sidebar"
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">
              <PortalSidebar
                vehicles={vehiclesAtSelectedPort}
                selectedMake={selectedMake}
                selectedBodyType={selectedBodyType}
                priceBracket={priceBracket}
                discountBracket={discountBracket}
                specialFilter={specialFilter}
                selectedStockCountry={selectedStockCountry}
                selectedYard={selectedYard}
                onSelectMake={setSelectedMake}
                onSelectBodyType={setSelectedBodyType}
                onSelectPriceBracket={setPriceBracket}
                onSelectDiscountBracket={setDiscountBracket}
                onSelectSpecialFilter={setSpecialFilter}
                onSelectStockCountry={setSelectedStockCountry}
                onSelectYard={setSelectedYard}
                onResetAll={handleResetAllFilters}
                onItemSelected={() => setShowMobileSidebar(false)}
              />
            </div>
            <div className="p-3 bg-white border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setShowMobileSidebar(false)}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer tabular-nums"
              >
                Show {filteredVehicles.length} Matching Port Deals
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Directory & List Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="hidden lg:block w-full lg:w-64 shrink-0">
          <PortalSidebar
            vehicles={vehiclesAtSelectedPort}
            selectedMake={selectedMake}
            selectedBodyType={selectedBodyType}
            priceBracket={priceBracket}
            discountBracket={discountBracket}
            specialFilter={specialFilter}
            selectedStockCountry={selectedStockCountry}
            selectedYard={selectedYard}
            onSelectMake={setSelectedMake}
            onSelectBodyType={setSelectedBodyType}
            onSelectPriceBracket={setPriceBracket}
            onSelectDiscountBracket={setDiscountBracket}
            onSelectSpecialFilter={setSpecialFilter}
            onSelectStockCountry={setSelectedStockCountry}
            onSelectYard={setSelectedYard}
            onResetAll={handleResetAllFilters}
          />
        </div>

        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Sticky Fixed-Port Inventory Results Bar */}
          <div className="sticky top-[68px] z-20 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl px-4 sm:px-5 py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-sm font-bold text-slate-950 tabular-nums">
                  {filteredVehicles.length} Port {filteredVehicles.length === 1 ? 'Deal' : 'Deals'} Found{' '}
                  <span className="font-normal text-slate-500">
                    (of {portBalanceVehicles.length} total port units)
                  </span>
                </p>
                {nearbyPortValue !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-[#B91C1C]/25 text-[#B91C1C] text-[11px] font-semibold">
                    <Pin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Fixed: {selectedPortHeading}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  Fixed Port: {selectedPortHeading} · CIF Calculator: {selectedPort.portName}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {favoriteIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'favorites' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 border border-[#B91C1C]/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                >
                  <Heart className="w-3.5 h-3.5 fill-[#B91C1C]" aria-hidden="true" />
                  <span>Favorites ({favoriteIds.length})</span>
                </button>
              )}

              {compareIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'compare' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                >
                  <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare ({compareIds.length})</span>
                </button>
              )}

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Grid</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="pd-sort" className="text-xs font-medium text-slate-600">
                  Sort:
                </label>
                <select
                  id="pd-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
                >
                  <option value="fob-asc">FOB: Low to High</option>
                  <option value="fob-desc">FOB: High to Low</option>
                  <option value="year-desc">Year: Newest First</option>
                  <option value="mileage-asc">Mileage: Lowest First</option>
                </select>
              </div>
            </div>
          </div>

          {/* Results List / Grid */}
          {filteredVehicles.length > 0 ? (
            viewMode === 'list' ? (
              <div className="space-y-4">
                {filteredVehicles.map((vehicle) => (
                  <VehicleRowCard
                    key={vehicle.id}
                    vehicle={vehicle}
                    selectedPort={selectedPort}
                    shippingMethod={shippingMethod}
                    includeInsurance={includeInsurance}
                    isInInquiry={inquiryList.some((item) => item.id === vehicle.id)}
                    isInCompare={compareIds.includes(vehicle.id)}
                    isFavorite={favoriteIds.includes(vehicle.id)}
                    onInspect={onInspectVehicle}
                    onToggleInquiry={onToggleInquiry}
                    onToggleCompare={onToggleCompare}
                    onToggleFavorite={onToggleFavorite}
                    onQuickQuote={onQuickQuote}
                    onEdit={onEditVehicle}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredVehicles.map((vehicle) => (
                  <VehicleCard
                    key={vehicle.id}
                    vehicle={vehicle}
                    selectedPort={selectedPort}
                    shippingMethod={shippingMethod}
                    includeInsurance={includeInsurance}
                    isInInquiry={inquiryList.some((item) => item.id === vehicle.id)}
                    isInCompare={compareIds.includes(vehicle.id)}
                    isFavorite={favoriteIds.includes(vehicle.id)}
                    onInspect={onInspectVehicle}
                    onToggleInquiry={onToggleInquiry}
                    onToggleCompare={onToggleCompare}
                    onToggleFavorite={onToggleFavorite}
                    onQuickQuote={onQuickQuote}
                    onEdit={onEditVehicle}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-12 text-center space-y-4">
              <Anchor className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display text-lg font-bold text-slate-900">
                  {nearbyPortValue !== 'all' && vehiclesAtSelectedPort.length === 0
                    ? `No Port Deals currently parked at ${selectedPortHeading}`
                    : 'No Port Deals match your current filters'}
                </p>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  {nearbyPortValue !== 'all' && vehiclesAtSelectedPort.length === 0
                    ? nearestAvailableDealPort
                      ? `Check ${nearestAvailableDealPort.label} (${nearestAvailableDealPort.count} available) or browse Japan yard stock ready to ship directly to ${selectedPortHeading}.`
                      : `No pre-positioned units are currently listed at ${selectedPortHeading}. You can browse Japan Yard stock ready to ship directly to your port.`
                    : 'Reset your filters or switch to All Ports to see every arrived and in-transit Port Deal.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {nearestAvailableDealPort &&
                  nearbyPortValue !== nearestAvailableDealPort.value && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectNearbyPort(nearestAvailableDealPort.value)
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        View Nearest Port Deals ({nearestAvailableDealPort.label} ·{' '}
                        {nearestAvailableDealPort.count})
                      </span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Show All Port Deals ({portBalanceVehicles.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'used-cars' })}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Browse Japan Yard Stock →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
