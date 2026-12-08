import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Anchor,
  BookOpen,
  Car,
  ClipboardList,
  Coins,
  FileSearch,
  Gavel,
  Heart,
  Home,
  Landmark,
  MapPin,
  Menu,
  Newspaper,
  Phone,
  Ship,
  UserCircle2,
  X,
} from 'lucide-react';
import { DESTINATION_PORTS } from '../data/ports';
import { DestinationPort, PageRoute, ShippingMethod } from '../types/vehicle';
import { CurrencySelect } from './CurrencySelect';

interface NavbarProps {
  currentRoute: PageRoute;
  inquiryCount: number;
  favoriteCount: number;
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  isDetectingPort: boolean;
  detectedLocationLabel: string | null;
  japanStockCount: number;
  portBalanceCount: number;
  customerUser?: User | null;
  customerName?: string | null;
  onNavigate: (route: PageRoute) => void;
  onOpenInquiry: () => void;
  onSelectPort: (port: DestinationPort) => void;
  onRedetectPort: () => void;
  onChangeShippingMethod: (method: ShippingMethod) => void;
}

export function Navbar({
  currentRoute,
  inquiryCount,
  favoriteCount,
  selectedPort,
  shippingMethod,
  isDetectingPort,
  detectedLocationLabel,
  japanStockCount,
  portBalanceCount,
  customerUser,
  customerName,
  onNavigate,
  onOpenInquiry,
  onSelectPort,
  onRedetectPort,
  onChangeShippingMethod,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isRoute = (name: PageRoute['name']) => currentRoute.name === name;
  const customerButtonLabel = customerUser
    ? (customerName || customerUser.displayName || 'My Account').split(' ')[0]
    : 'Customer Portal';

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleMobileNavigate = (route: PageRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const primaryLinks: Array<{
    route: PageRoute;
    label: string;
    active: boolean;
    icon: typeof Car;
  }> = [
    {
      route: { name: 'home' },
      label: 'Home',
      active: isRoute('home'),
      icon: Home,
    },
    {
      route: { name: 'used-cars' },
      label: 'Used Cars',
      active: isRoute('used-cars') || isRoute('car') || isRoute('compare'),
      icon: Car,
    },
    {
      route: { name: 'port-deals' },
      label: 'Port Deals',
      active: isRoute('port-deals') || isRoute('port-balance'),
      icon: Ship,
    },
    {
      route: { name: 'auction' },
      label: 'Car Auction',
      active: isRoute('auction'),
      icon: Gavel,
    },
    {
      route: { name: 'how-to-buy' },
      label: 'How to Buy',
      active: isRoute('how-to-buy'),
      icon: BookOpen,
    },
    {
      route: { name: 'ports' },
      label: 'Shipping Ports',
      active: isRoute('ports'),
      icon: Anchor,
    },
    {
      route: { name: 'contact' },
      label: 'Contact',
      active: isRoute('contact'),
      icon: Phone,
    },
  ];

  const toolLinks: Array<{
    route: PageRoute;
    label: string;
    active: boolean;
    icon: typeof Ship;
  }> = [
    {
      route: { name: 'customer-portal' },
      label: customerUser ? `Customer Portal (${customerButtonLabel})` : 'Customer Portal / Sign In',
      active: isRoute('customer-portal'),
      icon: UserCircle2,
    },
    {
      route: { name: 'favorites' },
      label: favoriteCount > 0 ? `Saved Favorites (${favoriteCount})` : 'Saved Favorites',
      active: isRoute('favorites'),
      icon: Heart,
    },
    {
      route: { name: 'page', slug: 'chassis-check' },
      label: 'VIN & Chassis Report',
      active:
        currentRoute.name === 'page' && currentRoute.slug === 'chassis-check',
      icon: FileSearch,
    },
    {
      route: { name: 'page', slug: 'bank-information' },
      label: 'Bank Information',
      active:
        currentRoute.name === 'page' && currentRoute.slug === 'bank-information',
      icon: Landmark,
    },
    {
      route: { name: 'blog' },
      label: 'Blog & Export Guides',
      active: isRoute('blog') || isRoute('blog-post'),
      icon: Newspaper,
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Mobile sidebar trigger + single-line brand wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-sidebar"
              className="md:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ name: 'home' })}
              className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B91C1C]"
            >
              <img
                src="/assets/aistudio/921360378_1135723469351926_94714518016041687_n_250c0e03.jpg"
                alt="PJS Ventures logo"
                className="h-11 w-11 sm:h-12 sm:w-12 object-contain shrink-0"
              />
              <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-slate-950">
                PJS Ventures
              </span>
            </button>
          </div>

          {/* Zone 2: 6 concise single-line public navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-700"
          >
            <button
              type="button"
              onClick={() => onNavigate({ name: 'used-cars' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('used-cars') || isRoute('car') || isRoute('compare')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              Used Cars
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'port-deals' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('port-deals') || isRoute('port-balance')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              Port Deals
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'auction' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('auction')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              Car Auction
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'how-to-buy' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('how-to-buy')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              How to Buy
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'ports' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('ports')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              Shipping Ports
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'contact' })}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B91C1C] ${
                isRoute('contact')
                  ? 'text-[#B91C1C] font-semibold underline underline-offset-4 decoration-[#B91C1C]'
                  : 'hover:underline underline-offset-4 decoration-[#B91C1C]/40'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenInquiry}
              className="px-3.5 py-2 sm:px-4 text-xs sm:text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] tabular-nums"
            >
              {inquiryCount > 0 ? `Inquiry List (${inquiryCount})` : 'Request Quote'}
            </button>
          </div>
        </div>
      </header>

      {/* Slim Non-Sticky Export Port, Shipping & Currency Utility Strip */}
      {currentRoute.name !== 'admin' && (
        <div
          aria-label="Export Port, Shipping Method, and Currency Switcher"
          className="bg-[#0F172A] text-slate-200 border-b border-slate-800 print:hidden"
        >
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            {/* Left Stock Summary (Desktop) */}
            <div className="hidden md:flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'used-cars' })}
                className="font-mono text-slate-300 hover:text-white transition-colors cursor-pointer tabular-nums whitespace-nowrap"
              >
                Japan Stock: <strong className="text-white">{japanStockCount} Units</strong>
              </button>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'port-deals' })}
                className="font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 decoration-amber-400/50 cursor-pointer tabular-nums whitespace-nowrap"
              >
                Port Deals ({portBalanceCount}) →
              </button>
            </div>

            {/* Right Controls: Port, Auto-Detect, Shipping Method & Currency Switcher */}
            <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 sm:gap-3 w-full md:w-auto">
              {/* Destination Port Selector */}
              <div className="flex items-center gap-1.5 min-w-0">
                <label htmlFor="desktop-port-select" className="text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
                  Port:
                </label>
                <select
                  id="desktop-port-select"
                  aria-label="Select destination port"
                  value={selectedPort.id}
                  onChange={(e) => {
                    const found = DESTINATION_PORTS.find((p) => p.id === e.target.value);
                    if (found) onSelectPort(found);
                  }}
                  className="max-w-[165px] sm:max-w-[210px] px-2 py-1 text-xs font-medium bg-slate-800 border border-slate-700 rounded-md text-white focus:outline-none focus:border-[#B91C1C] cursor-pointer"
                >
                  {DESTINATION_PORTS.map((port) => (
                    <option key={port.id} value={port.id}>
                      {port.portName}, {port.country}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={onRedetectPort}
                  disabled={isDetectingPort}
                  title={
                    detectedLocationLabel
                      ? `Nearest port auto-detected (${detectedLocationLabel}). Click to re-detect.`
                      : 'Auto-detect nearest destination port'
                  }
                  aria-label="Auto-detect nearest destination port"
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-emerald-300 disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{isDetectingPort ? 'Detecting...' : 'Auto'}</span>
                </button>
              </div>

              {/* Shipping Method Segmented Toggle (Desktop) */}
              <div
                className="hidden lg:flex items-center gap-0.5 p-0.5 bg-slate-800 border border-slate-700 rounded-md"
                role="group"
                aria-label="Shipping Method"
              >
                {(['Ro-Ro Vessel', 'Container (20ft)'] as ShippingMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => onChangeShippingMethod(method)}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      shippingMethod === method
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {method === 'Ro-Ro Vessel' ? 'Ro-Ro' : '20ft'}
                  </button>
                ))}
              </div>

              {/* Currency Switcher */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <label htmlFor="header-currency-select" className="text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
                  Currency:
                </label>
                <CurrencySelect id="header-currency-select" variant="header" />
              </div>

              {/* Saved Favorites + Customer Portal Links (SBT-style utility links) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'favorites' })}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isRoute('favorites')
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                >
                  <Heart
                    className={`w-3 h-3 shrink-0 ${favoriteCount > 0 ? 'fill-[#FB7185] text-[#FB7185]' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Favorites</span>
                  <span>({favoriteCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'customer-portal' })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    isRoute('customer-portal')
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                  }`}
                >
                  <UserCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{customerUser ? `${customerButtonLabel} · Portal` : 'Customer Portal'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Sidebar Drawer */}
      <div
        id="mobile-nav-sidebar"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation Menu"
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-200 ${
          mobileMenuOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />

        {/* Left Sidebar Panel */}
        <aside
          className={`relative z-10 w-72 max-w-[85vw] h-[100dvh] bg-white border-r border-slate-200 shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Sidebar Header */}
          <div className="px-4 py-4 bg-[#0F172A] text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/921360378_1135723469351926_94714518016041687_n_250c0e03.jpg"
                  alt="PJS Ventures logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="font-display text-base font-extrabold tracking-tight">
                  PJS Ventures
                </p>
                <p className="text-[11px] text-slate-300">
                  Direct Japan Export Portal
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Sidebar Links */}
          <nav
            aria-label="Mobile Navigation"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-5"
          >
            <div>
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Main Menu
              </p>
              <div className="space-y-1">
                {primaryLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleMobileNavigate(item.route)}
                      className={`w-full px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm text-left transition-colors cursor-pointer ${
                        item.active
                          ? 'bg-red-50 text-[#B91C1C] font-semibold'
                          : 'text-slate-700 hover:bg-slate-100 font-medium'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          item.active ? 'text-[#B91C1C]' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {currentRoute.name !== 'admin' && (
              <div className="pt-3 border-t border-slate-200">
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Destination Port &amp; Shipping
                </p>

                <div className="bg-[#0F172A] text-slate-200 rounded-xl p-3.5 space-y-3 border border-slate-800">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => handleMobileNavigate({ name: 'used-cars' })}
                      className="font-mono text-slate-300 hover:text-white transition-colors cursor-pointer tabular-nums text-left"
                    >
                      Japan Stock:{' '}
                      <strong className="text-white">{japanStockCount} Units</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMobileNavigate({ name: 'port-deals' })}
                      className="font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 decoration-amber-400/50 cursor-pointer tabular-nums whitespace-nowrap"
                    >
                      Port Deals ({portBalanceCount}) →
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="mobile-port-select"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      Destination Port
                    </label>
                    <select
                      id="mobile-port-select"
                      value={selectedPort.id}
                      onChange={(e) => {
                        const found = DESTINATION_PORTS.find(
                          (p) => p.id === e.target.value
                        );
                        if (found) onSelectPort(found);
                      }}
                      className="w-full px-2.5 py-2 text-xs font-medium bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-[#B91C1C]"
                    >
                      {DESTINATION_PORTS.map((port) => (
                        <option key={port.id} value={port.id}>
                          {port.portName}, {port.country} ({port.transitDays})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={onRedetectPort}
                    disabled={isDetectingPort}
                    title="Automatically detect your nearest destination port from your location"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-emerald-300 disabled:opacity-60 cursor-pointer transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isDetectingPort
                        ? 'Detecting nearest port...'
                        : detectedLocationLabel
                          ? `Auto: ${detectedLocationLabel}`
                          : 'Auto-Detect Nearest Port'}
                    </span>
                  </button>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-300">
                      Shipping Method
                    </p>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-800 border border-slate-700 rounded-lg">
                      {(['Ro-Ro Vessel', 'Container (20ft)'] as ShippingMethod[]).map(
                        (method) => (
                          <button
                            key={method}
                            type="button"
                            onClick={() => onChangeShippingMethod(method)}
                            className={`py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              shippingMethod === method
                                ? 'bg-[#B91C1C] text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {method === 'Ro-Ro Vessel' ? 'Ro-Ro' : '20ft Container'}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="mobile-currency-select"
                      className="block text-[11px] font-medium text-slate-300"
                    >
                      Display Currency
                    </label>
                    <CurrencySelect
                      id="mobile-currency-select"
                      variant="header"
                      className="w-full py-2"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleMobileNavigate({ name: 'ports' })}
                    className="w-full pt-1 text-left text-[11px] font-medium text-slate-300 hover:text-white underline underline-offset-4 decoration-slate-600 cursor-pointer"
                  >
                    Global Shipping Ports &amp; Freight Schedule →
                  </button>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200">
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Export &amp; Verification
              </p>
              <div className="space-y-1">
                {toolLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleMobileNavigate(item.route)}
                      className={`w-full px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm text-left transition-colors cursor-pointer ${
                        item.active
                          ? 'bg-red-50 text-[#B91C1C] font-semibold'
                          : 'text-slate-700 hover:bg-slate-100 font-medium'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          item.active ? 'text-[#B91C1C]' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* Sidebar Footer Action */}
          <div className="p-3 border-t border-slate-200 bg-[#F8F9FA] shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInquiry();
              }}
              className="w-full py-2.5 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer tabular-nums"
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>
                {inquiryCount > 0 ? `Inquiry List (${inquiryCount})` : 'Request Quote'}
              </span>
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
