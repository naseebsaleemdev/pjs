import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Anchor,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Coins,
  FileSearch,
  Gavel,
  Heart,
  Landmark,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Ship,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { DESTINATION_PORTS } from '../data/ports';
import { auth, googleProvider } from '../firebase';
import {
  CustomerPortalTab,
  CustomerProfile,
  DestinationPort,
  PageRoute,
  PortalQuery,
  QueryStatus,
  QueryType,
  ShippingMethod,
  Vehicle,
} from '../types/vehicle';
import { CurrencyCode, useCurrency } from '../utils/currency';
import { VehicleCard } from './VehicleCard';

interface CustomerPortalPageProps {
  currentTab?: CustomerPortalTab;
  vehicles: Vehicle[];
  customerUser: User | null;
  firebaseAuthReady: boolean;
  customerProfile: CustomerProfile | null;
  customerQueries: PortalQuery[];
  sessionQueries: PortalQuery[];
  favoriteIds: string[];
  inquiryList: Vehicle[];
  compareIds: string[];
  selectedPort: DestinationPort;
  shippingMethod: ShippingMethod;
  includeInsurance: boolean;
  onNavigate: (route: PageRoute) => void;
  onInspectVehicle: (vehicle: Vehicle) => void;
  onToggleFavorite: (vehicle: Vehicle) => void;
  onToggleInquiry: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onQuickQuote: (vehicle: Vehicle) => void;
  onClearFavorites: () => void;
  onAddAllToInquiry: (vehicles: Vehicle[]) => void;
  onSaveProfile: (profile: CustomerProfile) => Promise<void>;
  onSelectPort: (port: DestinationPort) => void;
  onChangeShippingMethod: (method: ShippingMethod) => void;
}

const PORTAL_TABS: {
  id: CustomerPortalTab;
  label: string;
}[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'inquiries', label: 'My Inquiries' },
  { id: 'favorites', label: 'Saved Favorites' },
  { id: 'auction', label: 'Auction & VIN Center' },
  { id: 'profile', label: 'Profile & Export Preferences' },
];

const QUERY_STATUS_STYLES: Record<QueryStatus, string> = {
  New: 'bg-amber-50 text-amber-800 border-amber-200',
  'Proforma Sent': 'bg-blue-50 text-blue-800 border-blue-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function CustomerPortalPage({
  currentTab = 'overview',
  vehicles,
  customerUser,
  firebaseAuthReady,
  customerProfile,
  customerQueries,
  sessionQueries,
  favoriteIds,
  inquiryList,
  compareIds,
  selectedPort,
  shippingMethod,
  includeInsurance,
  onNavigate,
  onInspectVehicle,
  onToggleFavorite,
  onToggleInquiry,
  onToggleCompare,
  onQuickQuote,
  onClearFavorites,
  onAddAllToInquiry,
  onSaveProfile,
  onSelectPort,
  onChangeShippingMethod,
}: CustomerPortalPageProps) {
  const { currency, currencies, setCurrency, formatPrice } = useCurrency();
  const [activeTab, setActiveTab] = useState<CustomerPortalTab>(currentTab);
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Guest reference lookup state
  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupResult, setLookupResult] = useState<PortalQuery | null>(null);
  const [lookupSearched, setLookupSearched] = useState(false);

  // Inquiries filter
  const [typeFilter, setTypeFilter] = useState<'All' | QueryType>('All');

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phoneWhatsApp, setPhoneWhatsApp] = useState('');
  const [country, setCountry] = useState('');
  const [consigneeAddress, setConsigneeAddress] = useState('');
  const [preferredPortId, setPreferredPortId] = useState(selectedPort.id);
  const [preferredShippingMethod, setPreferredShippingMethod] =
    useState<ShippingMethod>(shippingMethod);
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>(currency);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');

  useEffect(() => {
    setActiveTab(currentTab || 'overview');
  }, [currentTab]);

  useEffect(() => {
    if (!customerUser) return;
    setFullName(
      customerProfile?.fullName || customerUser.displayName || ''
    );
    setCompanyName(customerProfile?.companyName || '');
    setPhoneWhatsApp(customerProfile?.phoneWhatsApp || '');
    setCountry(customerProfile?.country || selectedPort.country || '');
    setConsigneeAddress(customerProfile?.consigneeAddress || '');
    setPreferredPortId(customerProfile?.preferredPortId || selectedPort.id);
    setPreferredShippingMethod(
      customerProfile?.preferredShippingMethod || shippingMethod
    );
    const profCur = customerProfile?.preferredCurrency as CurrencyCode | undefined;
    if (profCur && currencies.some((c) => c.code === profCur)) {
      setPreferredCurrency(profCur);
    } else {
      setPreferredCurrency(currency);
    }
  }, [
    customerUser,
    customerProfile,
    selectedPort.id,
    selectedPort.country,
    shippingMethod,
    currency,
    currencies,
  ]);

  const favoriteVehicles = useMemo(
    () =>
      favoriteIds
        .map((id) => vehicles.find((v) => v.id === id))
        .filter((v): v is Vehicle => Boolean(v)),
    [favoriteIds, vehicles]
  );

  const visibleInquiries = useMemo(() => {
    const merged = new Map<string, PortalQuery>();
    customerQueries.forEach((q) => merged.set(q.id || q.referenceId, q));

    if (customerUser?.email) {
      const userEmail = customerUser.email.trim().toLowerCase();
      sessionQueries.forEach((q) => {
        const matchesUser =
          q.customerUid === customerUser.uid ||
          (q.email && q.email.trim().toLowerCase() === userEmail);
        if (matchesUser && !merged.has(q.id || q.referenceId)) {
          merged.set(q.id || q.referenceId, q);
        }
      });
    }

    const list = Array.from(merged.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    if (typeFilter === 'All') return list;
    return list.filter((q) => q.type === typeFilter);
  }, [customerQueries, sessionQueries, customerUser, typeFilter]);

  const auctionQueries = useMemo(
    () => visibleInquiries.filter((q) => q.type === 'Auction Request'),
    [visibleInquiries]
  );

  const proformaOrCompletedCount = useMemo(
    () =>
      visibleInquiries.filter(
        (q) => q.status === 'Proforma Sent' || q.status === 'Completed'
      ).length,
    [visibleInquiries]
  );

  const handleTabSelect = (tab: CustomerPortalTab) => {
    setActiveTab(tab);
    onNavigate({ name: 'customer-portal', tab });
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed.';
      if (!msg.toLowerCase().includes('popup-closed')) {
        setAuthError(msg);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    await signOut(auth).catch(() => {});
  };

  const handleGuestLookup = (e: FormEvent) => {
    e.preventDefault();
    const cleanRef = lookupRef.trim().toUpperCase();
    const cleanEmail = lookupEmail.trim().toLowerCase();
    if (!cleanRef || !cleanEmail) return;

    const match = sessionQueries.find(
      (q) =>
        q.referenceId.trim().toUpperCase() === cleanRef &&
        q.email.trim().toLowerCase() === cleanEmail
    );
    setLookupResult(match || null);
    setLookupSearched(true);
  };

  const handleSaveProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerUser) return;
    setProfileSavedMsg('');
    setProfileErrorMsg('');
    setProfileSaving(true);
    try {
      const chosenPort =
        DESTINATION_PORTS.find((p) => p.id === preferredPortId) || selectedPort;
      const nextProfile: CustomerProfile = {
        uid: customerUser.uid,
        email: (customerUser.email || '').trim().toLowerCase(),
        fullName: fullName.trim() || customerUser.displayName || 'Buyer',
        companyName: companyName.trim(),
        phoneWhatsApp: phoneWhatsApp.trim(),
        country: country.trim() || chosenPort.country,
        consigneeAddress: consigneeAddress.trim(),
        preferredPortId: chosenPort.id,
        preferredShippingMethod,
        preferredCurrency,
        favoriteVehicleIds: favoriteIds,
        loginCount: customerProfile?.loginCount,
        firstLoginAt: customerProfile?.firstLoginAt,
        lastLoginAt: customerProfile?.lastLoginAt,
        photoUrl: customerUser.photoURL || customerProfile?.photoUrl,
      };
      await onSaveProfile(nextProfile);
      onSelectPort(chosenPort);
      onChangeShippingMethod(preferredShippingMethod);
      setCurrency(preferredCurrency);
      setProfileSavedMsg(
        'Consignee details and export preferences saved. Your quote forms and currency display are now synced.'
      );
    } catch (err) {
      setProfileErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save preferences right now.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const resolveVehicleFromRef = (refCode: string): Vehicle | undefined => {
    const clean = refCode.trim().toLowerCase();
    return vehicles.find(
      (v) =>
        v.stockNo.toLowerCase() === clean ||
        v.id.toLowerCase() === clean ||
        v.chassisCode.toLowerCase() === clean
    );
  };

  const renderQueryCard = (q: PortalQuery) => {
    const statusBadgeClass =
      QUERY_STATUS_STYLES[q.status] || QUERY_STATUS_STYLES.New;
    return (
      <div
        key={q.id || q.referenceId}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#B91C1C]">
                {q.referenceId}
              </span>
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-700 rounded">
                {q.type}
              </span>
              <span
                className={`px-2.5 py-0.5 text-[11px] font-semibold border rounded ${statusBadgeClass}`}
              >
                {q.status}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-950">
              {q.subject || 'Vehicle Export Inquiry'}
            </h3>
          </div>

          <div className="text-right shrink-0">
            {typeof q.estimatedCifUsd === 'number' && q.estimatedCifUsd > 0 && (
              <p className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                {formatPrice(q.estimatedCifUsd, { showCode: true })}
              </p>
            )}
            <p className="font-mono text-[11px] text-slate-500">{q.createdAt}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Destination Port:</span>{' '}
            <span className="font-semibold text-slate-900">
              {q.destinationPort || 'Not specified'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Method:</span>{' '}
            <span className="font-semibold text-slate-900">
              {q.shippingMethod || 'Ro-Ro Vessel'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Contact:</span>{' '}
            <span className="font-mono text-slate-800">{q.email}</span>
          </div>
        </div>

        {/* Status Progress Bar */}
        <div className="pt-2">
          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-medium">
            {(['New', 'Proforma Sent', 'Completed'] as QueryStatus[]).map((step) => {
              const reached =
                step === 'New' ||
                (step === 'Proforma Sent' &&
                  (q.status === 'Proforma Sent' || q.status === 'Completed')) ||
                (step === 'Completed' && q.status === 'Completed');
              return (
                <div key={step} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full ${
                      reached ? 'bg-[#B91C1C]' : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={
                      reached ? 'text-slate-950 font-semibold' : 'text-slate-400'
                    }
                  >
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {q.vehicleRefs && q.vehicleRefs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">
              Stock Units:
            </span>
            {q.vehicleRefs.map((refCode) => {
              const matchedVehicle = resolveVehicleFromRef(refCode);
              if (matchedVehicle) {
                return (
                  <button
                    key={refCode}
                    type="button"
                    onClick={() => onInspectVehicle(matchedVehicle)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 border border-[#B91C1C]/25 rounded cursor-pointer"
                  >
                    <span>
                      {refCode} ({matchedVehicle.make} {matchedVehicle.model})
                    </span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                );
              }
              return (
                <span
                  key={refCode}
                  className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-700 rounded"
                >
                  {refCode}
                </span>
              );
            })}
          </div>
        )}

        {q.notes && (
          <p className="text-xs text-slate-600 bg-[#F8F9FA] px-3 py-2 rounded-lg border border-slate-200">
            <span className="font-semibold text-slate-800">Buyer Note:</span>{' '}
            {q.notes}
          </p>
        )}

        {q.adminNote && (
          <div className="text-xs text-slate-800 bg-blue-50/70 px-3 py-2.5 rounded-lg border border-blue-200">
            <span className="font-semibold text-blue-950">
              Yokohama Coordinator Update:
            </span>{' '}
            {q.adminNote}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Breadcrumb & Portal Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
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
            <span className="font-medium text-slate-900">Customer Portal</span>
          </nav>

          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                {customerUser
                  ? `Welcome, ${customerProfile?.fullName || customerUser.displayName || 'Export Buyer'}`
                  : 'Pjs Venture Customer Portal'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {customerUser
                  ? `Signed in as ${customerUser.email} · Manage inquiries, Proforma invoices, favorites, and consignee preferences.`
                  : 'Sign in with Google to track Proforma invoices, sync saved vehicles across devices, and auto-fill consignee details.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'page', slug: 'bank-information' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-[#F8F9FA] hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            <Landmark className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
            <span>Bank Wire Info</span>
          </button>

          {customerUser ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!firebaseAuthReady || isSigningIn}
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSigningIn ? 'Signing in...' : 'Sign In with Google'}</span>
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-[#991B1B]"
        >
          {authError}
        </div>
      )}

      {/* Signed-Out Experience: Google Sign-In CTA + Guest Order Lookup + Saved Favorites Preview */}
      {!customerUser ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Buyer Account Sign-In Card */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B91C1C]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Verified Buyer Dashboard</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-950">
                Sign In to Your Export Account
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Access your dedicated importer workspace to track Proforma Invoices, monitor USS/TAA auction sourcing requests, and save consignee details for one-click dispatch quotes.
              </p>

              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Live status tracking from New Request → Proforma Sent → Completed</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Cross-device Favorites sync &amp; preferred destination currency</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Auto-fill Bill of Lading consignee name across inquiry forms</span>
                </li>
              </ul>

              <button
                type="button"
                disabled={!firebaseAuthReady || isSigningIn}
                onClick={handleGoogleSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isSigningIn ? 'Connecting to Google...' : 'Continue with Google Account'}
                </span>
              </button>
            </div>

            {/* Guest Reference Lookup */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Search className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                <span>Guest Order &amp; Inquiry Lookup</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Check a Session Inquiry Without Signing In
              </h2>
              <p className="text-xs text-slate-600">
                Submitted a quote or auction request in this browser session? Enter your Reference ID and Email to view its current summary.
              </p>

              <form onSubmit={handleGuestLookup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="guest-ref-id"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Reference Number *
                  </label>
                  <input
                    id="guest-ref-id"
                    type="text"
                    required
                    value={lookupRef}
                    onChange={(e) => setLookupRef(e.target.value)}
                    placeholder="e.g. PJV-2026-4102"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guest-ref-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Buyer Email *
                  </label>
                  <input
                    id="guest-ref-email"
                    type="email"
                    required
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    placeholder="buyer@company.com"
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Find Inquiry Record
                  </button>
                </div>
              </form>

              {lookupSearched && (
                <div className="pt-2">
                  {lookupResult ? (
                    renderQueryCard(lookupResult)
                  ) : (
                    <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-lg text-xs text-slate-600">
                      No matching session inquiry found for <strong className="font-mono">{lookupRef.toUpperCase()}</strong> and <strong>{lookupEmail}</strong>. Sign in with Google to load your full account inquiry history from our server.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Local Favorites Preview for Guests */}
          {favoriteVehicles.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    Your Saved Favorites on This Device ({favoriteVehicles.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sign in with Google above to sync these units to your buyer profile across devices.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onAddAllToInquiry(favoriteVehicles)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                >
                  Request Combined Proforma ({favoriteVehicles.length})
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {favoriteVehicles.map((vehicle) => (
                  <VehicleCard
                    key={vehicle.id}
                    vehicle={vehicle}
                    selectedPort={selectedPort}
                    shippingMethod={shippingMethod}
                    includeInsurance={includeInsurance}
                    isInInquiry={inquiryList.some((v) => v.id === vehicle.id)}
                    isInCompare={compareIds.includes(vehicle.id)}
                    isFavorite={true}
                    onInspect={onInspectVehicle}
                    onToggleInquiry={onToggleInquiry}
                    onToggleCompare={onToggleCompare}
                    onToggleFavorite={onToggleFavorite}
                    onQuickQuote={onQuickQuote}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Signed-In Buyer Portal */
        <div className="space-y-6">
          {/* Sub-Navigation Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center gap-1.5">
            {PORTAL_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const badge =
                tab.id === 'inquiries'
                  ? visibleInquiries.length
                  : tab.id === 'favorites'
                  ? favoriteVehicles.length
                  : undefined;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabSelect(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <span>{tab.label}</span>
                  {badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono rounded tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>My Inquiries</span>
                    <ClipboardList className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                    {visibleInquiries.length}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {proformaOrCompletedCount} Proforma / Completed
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Saved Favorites</span>
                    <Heart className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                    {favoriteVehicles.length}
                  </p>
                  <p className="text-[11px] text-slate-500">Synced with your account</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Destination Port</span>
                    <Anchor className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-base font-bold text-slate-950 truncate">
                    {selectedPort.portName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedPort.country} · {shippingMethod}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Pricing Currency</span>
                    <Coins className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-slate-950">
                    {currency}
                  </p>
                  <p className="text-[11px] text-slate-500">Live rate conversion active</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Recent Inquiries */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-slate-950">
                      Recent Inquiries &amp; Proforma Status
                    </h2>
                    {visibleInquiries.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleTabSelect('inquiries')}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        View All ({visibleInquiries.length}) →
                      </button>
                    )}
                  </div>

                  {visibleInquiries.length > 0 ? (
                    <div className="space-y-4">
                      {visibleInquiries.slice(0, 4).map(renderQueryCard)}
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                      <p className="font-display text-base font-bold text-slate-950">
                        No Inquiries Logged Under Your Account Yet
                      </p>
                      <p className="text-xs text-slate-600 max-w-md mx-auto">
                        Browse live Japan Yard units or Port Deals and submit a CIF Proforma request — it will appear here with real-time coordinator updates.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'used-cars' })}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                        >
                          Browse Used Cars
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'auction' })}
                          className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        >
                          Submit Auction Order
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Summary Column: Consignee + Quick Shortcuts */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-bold text-slate-950">
                        Consignee Profile
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleTabSelect('profile')}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Edit Profile
                      </button>
                    </div>
                    <dl className="space-y-2 text-xs pt-2 border-t border-slate-100">
                      <div className="flex items-start gap-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="text-slate-500">Buyer / Company</dt>
                          <dd className="font-semibold text-slate-900">
                            {customerProfile?.fullName || customerUser.displayName || 'Not set'}
                            {customerProfile?.companyName
                              ? ` · ${customerProfile.companyName}`
                              : ''}
                          </dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="text-slate-500">Account Email</dt>
                          <dd className="font-mono text-slate-800">{customerUser.email}</dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <dt className="text-slate-500">Consignee Address / WhatsApp</dt>
                          <dd className="text-slate-700">
                            {customerProfile?.consigneeAddress ||
                              'Add Bill of Lading consignee address in Preferences'}
                            {customerProfile?.phoneWhatsApp
                              ? ` · ${customerProfile.phoneWhatsApp}`
                              : ''}
                          </dd>
                        </div>
                      </div>
                    </dl>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <h2 className="font-display text-sm font-bold text-slate-950">
                      Official Bank Remittance Details
                    </h2>
                    <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg space-y-1 text-xs">
                      <p className="font-semibold text-slate-950">Bank of America</p>
                      <p className="text-slate-600">
                        Account Name: <strong className="text-slate-900">PJS Ventures</strong>
                      </p>
                      <p className="font-mono text-slate-700">
                        Acct: 483102761013 · SWIFT: BOFAUS3N
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'page', slug: 'bank-information' })
                        }
                        className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        Full Bank Page
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'how-to-buy' })}
                        className="flex-1 py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        How to Buy
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MY INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    My Inquiries &amp; Proforma Invoices ({visibleInquiries.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    All CIF cart requests, single-vehicle inquiries, and auction orders submitted with your account.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      'All',
                      'Proforma Cart',
                      'Vehicle Inquiry',
                      'Auction Request',
                      'General Contact',
                    ] as const
                  ).map((filterItem) => (
                    <button
                      key={filterItem}
                      type="button"
                      onClick={() => setTypeFilter(filterItem)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        typeFilter === filterItem
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {filterItem}
                    </button>
                  ))}
                </div>
              </div>

              {visibleInquiries.length > 0 ? (
                <div className="space-y-4">{visibleInquiries.map(renderQueryCard)}</div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <p className="font-display text-base font-bold text-slate-950">
                    No matching inquiries found
                  </p>
                  <p className="text-xs text-slate-500">
                    Submit a Proforma Cart or Auction Request and it will be tracked live here.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SAVED FAVORITES */}
          {activeTab === 'favorites' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    Synced Favorite Vehicles ({favoriteVehicles.length})
                  </h2>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    Live pricing for {selectedPort.portName}, {selectedPort.country} ({shippingMethod})
                  </p>
                </div>
                {favoriteVehicles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAddAllToInquiry(favoriteVehicles)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                    >
                      Add All to Proforma Cart
                    </button>
                    <button
                      type="button"
                      onClick={onClearFavorites}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear Favorites</span>
                    </button>
                  </div>
                )}
              </div>

              {favoriteVehicles.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {favoriteVehicles.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.id}
                      vehicle={vehicle}
                      selectedPort={selectedPort}
                      shippingMethod={shippingMethod}
                      includeInsurance={includeInsurance}
                      isInInquiry={inquiryList.some((v) => v.id === vehicle.id)}
                      isInCompare={compareIds.includes(vehicle.id)}
                      isFavorite={true}
                      onInspect={onInspectVehicle}
                      onToggleInquiry={onToggleInquiry}
                      onToggleCompare={onToggleCompare}
                      onToggleFavorite={onToggleFavorite}
                      onQuickQuote={onQuickQuote}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <p className="font-display text-base font-bold text-slate-950">
                    You have not saved any favorite units yet
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'used-cars' })}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                  >
                    Browse Export Stock
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUCTION & VIN CENTER */}
          {activeTab === 'auction' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <Gavel className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-slate-950">
                      Direct Japanese Auto Auctions
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Submit custom bidding targets for USS Tokyo, TAA Yokohama, HAA Kobe, and JU Auction lanes with translated sheets.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'auction' })}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                  >
                    <span>Open Auction Desk</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <FileSearch className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-slate-950">
                      VIN &amp; Chassis Verification
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Verify manufacturing year, JEVIC/JAAI inspection grade, radiation checks, and mileage history before payment.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ name: 'page', slug: 'chassis-check' })
                    }
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <span>Check Chassis Number</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <Ship className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-slate-950">
                      Port Balance Fast-Track Deals
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Browse units already arrived or in transit to major destination ports for immediate pickup upon balance settlement.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'port-deals' })}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    <span>View Port Deals</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-950">
                  My Auction Sourcing Requests ({auctionQueries.length})
                </h2>
                {auctionQueries.length > 0 ? (
                  <div className="space-y-4">{auctionQueries.map(renderQueryCard)}</div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-600">
                    No auction bidding orders logged yet. Click &ldquo;Open Auction Desk&rdquo; above to submit a custom make/model bidding brief.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PROFILE & EXPORT PREFERENCES */}
          {activeTab === 'profile' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl">
              <h2 className="font-display text-xl font-bold text-slate-950">
                Consignee Profile &amp; Export Preferences
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Saved settings automatically pre-fill Proforma Invoice drawers, auction requests, and your default pricing currency.
              </p>

              {profileSavedMsg && (
                <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-900">
                  {profileSavedMsg}
                </div>
              )}
              {profileErrorMsg && (
                <div
                  role="alert"
                  className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-[#991B1B]"
                >
                  {profileErrorMsg}
                </div>
              )}

              <form onSubmit={handleSaveProfileSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="cp-fullname"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Full Name *
                    </label>
                    <input
                      id="cp-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cp-company"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Dealership / Company Name
                    </label>
                    <input
                      id="cp-company"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cp-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      WhatsApp / Phone Number
                    </label>
                    <input
                      id="cp-phone"
                      type="tel"
                      value={phoneWhatsApp}
                      onChange={(e) => setPhoneWhatsApp(e.target.value)}
                      placeholder="+254 700 000 000"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cp-country"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Destination Country
                    </label>
                    <input
                      id="cp-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. Kenya"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="cp-address"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Bill of Lading (B/L) Consignee Address
                  </label>
                  <textarea
                    id="cp-address"
                    rows={2}
                    value={consigneeAddress}
                    onChange={(e) => setConsigneeAddress(e.target.value)}
                    placeholder="Street, city, P.O. Box, tax ID/PIN if required for customs clearance..."
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label
                      htmlFor="cp-port"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Default Destination Port
                    </label>
                    <select
                      id="cp-port"
                      value={preferredPortId}
                      onChange={(e) => setPreferredPortId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    >
                      {DESTINATION_PORTS.map((port) => (
                        <option key={port.id} value={port.id}>
                          {port.portName}, {port.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cp-method"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Default Shipping Method
                    </label>
                    <select
                      id="cp-method"
                      value={preferredShippingMethod}
                      onChange={(e) =>
                        setPreferredShippingMethod(e.target.value as ShippingMethod)
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    >
                      <option value="Ro-Ro Vessel">Ro-Ro Vessel</option>
                      <option value="Container (20ft)">Container (20ft)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="cp-currency"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Default Display Currency
                    </label>
                    <select
                      id="cp-currency"
                      value={preferredCurrency}
                      onChange={(e) =>
                        setPreferredCurrency(e.target.value as CurrencyCode)
                      }
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    >
                      {currencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol.trim()}) — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {profileSaving ? 'Saving Preferences...' : 'Save Export Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
