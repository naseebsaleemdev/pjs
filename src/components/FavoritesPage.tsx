import { useState } from 'react';
import {
  ChevronRight,
  GitCompareArrows,
  Heart,
  LayoutGrid,
  List,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  DestinationPort,
  PageRoute,
  ShippingMethod,
  Vehicle,
} from '../types/vehicle';
import { VehicleCard } from './VehicleCard';
import { VehicleRowCard } from './VehicleRowCard';

interface FavoritesPageProps {
  vehicles: Vehicle[];
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  inquiryList: Vehicle[];
  compareIds: string[];
  onInspectVehicle: (vehicle: Vehicle) => void;
  onToggleInquiry: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onToggleFavorite: (vehicle: Vehicle) => void;
  onClearFavorites: () => void;
  onAddAllToInquiry: (vehicles: Vehicle[]) => void;
  onQuickQuote: (vehicle: Vehicle) => void;
  onEditVehicle?: (vehicle: Vehicle) => void;
  onNavigate: (route: PageRoute) => void;
}

export function FavoritesPage({
  vehicles,
  selectedPort,
  shippingMethod,
  includeInsurance,
  inquiryList,
  compareIds,
  onInspectVehicle,
  onToggleInquiry,
  onToggleCompare,
  onToggleFavorite,
  onClearFavorites,
  onAddAllToInquiry,
  onQuickQuote,
  onEditVehicle,
  onNavigate,
}: FavoritesPageProps) {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs text-slate-500 mb-2"
          >
            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="hover:text-[#B91C1C] hover:underline cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span className="font-medium text-slate-900">Saved Favorites</span>
          </nav>

          <div className="flex items-center gap-2.5">
            <Heart
              className="w-6 h-6 text-[#B91C1C] fill-[#B91C1C] shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Favorite Vehicles
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {vehicles.length} Saved {vehicles.length === 1 ? 'Unit' : 'Units'} · Live CIF for{' '}
            {selectedPort.portName}, {selectedPort.country} ({shippingMethod})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {vehicles.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onAddAllToInquiry(vehicles)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add All to Quote</span>
              </button>
              <button
                type="button"
                onClick={onClearFavorites}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'used-cars' })}
            className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Browse Stock →
          </button>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Heart className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-slate-950">
            No favorite vehicles saved yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Tap the heart icon on any vehicle photo or detail page to save units here while comparing FOB and CIF export quotes.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'used-cars' })}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
          >
            Browse Japan Export Stock
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600">
              Tap the heart icon on any unit to remove it from Favorites.
            </span>

            <div className="flex items-center gap-3">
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
                      ? 'bg-white text-slate-950 shadow-xs'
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
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Grid</span>
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'list' ? (
            <div className="space-y-4">
              {vehicles.map((vehicle) => (
                <VehicleRowCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  selectedPort={selectedPort}
                  shippingMethod={shippingMethod}
                  includeInsurance={includeInsurance}
                  isInInquiry={inquiryList.some((item) => item.id === vehicle.id)}
                  isInCompare={compareIds.includes(vehicle.id)}
                  isFavorite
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {vehicles.map((vehicle) => (
                <VehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  selectedPort={selectedPort}
                  shippingMethod={shippingMethod}
                  includeInsurance={includeInsurance}
                  isInInquiry={inquiryList.some((item) => item.id === vehicle.id)}
                  isInCompare={compareIds.includes(vehicle.id)}
                  isFavorite
                  onInspect={onInspectVehicle}
                  onToggleInquiry={onToggleInquiry}
                  onToggleCompare={onToggleCompare}
                  onToggleFavorite={onToggleFavorite}
                  onQuickQuote={onQuickQuote}
                  onEdit={onEditVehicle}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
