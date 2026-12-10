import { RotateCcw, Search } from 'lucide-react';
import { BodyType, Vehicle } from '../types/vehicle';
import { matchesBodyTypeFilter, matchesMakeFilter } from './PortalSidebar';

interface PortalSearchHeroProps {
  vehicles: Vehicle[];
  filteredCount: number;
  selectedMake: string;
  selectedBodyType: BodyType;
  selectedFuel: string;
  selectedYard: string;
  portBalanceCount: number;
  searchQuery: string;
  onChangeMake: (make: string) => void;
  onChangeBodyType: (bodyType: BodyType) => void;
  onChangeFuel: (fuel: string) => void;
  onChangeYard: (yard: string) => void;
  onOpenPortBalance: () => void;
  onChangeSearchQuery: (q: string) => void;
  onResetFilters: () => void;
}

const POPULAR_MAKES = ['Toyota', 'Honda', 'Nissan', 'Mazda', 'Mitsubishi', 'Isuzu'];
const QUICK_BODIES: BodyType[] = [
  'SUV',
  'SUV/Crossover',
  'Sedan',
  'Hatchback',
  'Station Wagon',
  'Coupe',
  'Pickup Truck',
  'Van',
  'Mini Van',
];

export function PortalSearchHero({
  vehicles,
  filteredCount,
  selectedMake,
  selectedBodyType,
  selectedFuel,
  selectedYard,
  portBalanceCount,
  searchQuery,
  onChangeMake,
  onChangeBodyType,
  onChangeFuel,
  onChangeYard,
  onOpenPortBalance,
  onChangeSearchQuery,
  onResetFilters,
}: PortalSearchHeroProps) {
  const handleJumpToStock = () => {
    document.getElementById('stock-list')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* Compact Secondary Export Filter Bar (Fuel Type, Japan Yard, Keyword) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <div>
              <label htmlFor="search-fuel" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Fuel Type
              </label>
              <select
                id="search-fuel"
                value={selectedFuel}
                onChange={(e) => onChangeFuel(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
              >
                <option value="All">All Fuel Types</option>
                <option value="Diesel">Diesel</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Electric">Electric</option>
                <option value="Petrol">Petrol</option>
                <option value="Gasoline">Gasoline</option>
              </select>
            </div>

            <div>
              <label htmlFor="search-yard-loc" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Japan Export Yard
              </label>
              <select
                id="search-yard-loc"
                value={selectedYard}
                onChange={(e) => onChangeYard(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
              >
                <option value="All">All Japan Yards</option>
                <option value="Yokohama">Yokohama Yard</option>
                <option value="Nagoya">Nagoya Yard</option>
                <option value="Kobe">Kobe Yard</option>
                <option value="Hakata">Hakata Yard</option>
                <option value="Osaka">Osaka Yard</option>
              </select>
            </div>

            <div>
              <label htmlFor="search-keyword" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Quick Stock / Chassis Search
              </label>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="search-keyword"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onChangeSearchQuery(e.target.value)}
                  placeholder="Prado, GDJ150W, PJS-..."
                  className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#B91C1C]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPortBalance}
              className="px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer tabular-nums"
            >
              Port Deals ({portBalanceCount}) →
            </button>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-[#B91C1C] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleJumpToStock}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
            >
              View Stock ({filteredCount})
            </button>
          </div>
        </div>
      </div>

      {/* Quick Browse by Make & Body Type Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="font-display text-xs font-bold text-slate-900 mb-3">
            Popular Japanese Makes
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {POPULAR_MAKES.map((make) => {
              const count = vehicles.filter((v) => matchesMakeFilter(v.make, make)).length;
              const active = selectedMake !== 'All' && matchesMakeFilter(selectedMake, make);
              return (
                <button
                  key={make}
                  type="button"
                  onClick={() => onChangeMake(active ? 'All' : make)}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-[#F8F9FA] text-slate-800 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="block text-xs font-semibold truncate">{make}</span>
                  <span
                    className={`block font-mono text-[11px] tabular-nums ${
                      active ? 'text-red-100' : 'text-slate-500'
                    }`}
                  >
                    {count} units
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="font-display text-xs font-bold text-slate-900 mb-3">
            Shop by Body Type
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_BODIES.map((body) => {
              const count = vehicles.filter((v) => matchesBodyTypeFilter(v.bodyType, body)).length;
              const active = selectedBodyType === body;
              return (
                <button
                  key={body}
                  type="button"
                  onClick={() => onChangeBodyType(active ? 'All' : body)}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-[#F8F9FA] text-slate-800 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="block text-xs font-semibold truncate">{body}</span>
                  <span
                    className={`block font-mono text-[11px] tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {count} units
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
