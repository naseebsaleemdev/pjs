/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GitCompareArrows,
  Heart,
  LayoutGrid,
  List,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AdminPortalPage } from './components/AdminPortalPage';
import { AuctionOrderSection } from './components/AuctionOrderSection';
import { AuctionPage } from './components/AuctionPage';
import { BlogListPage } from './components/BlogListPage';
import { BlogSinglePage } from './components/BlogSinglePage';
import { ChassisReportPage } from './components/ChassisReportPage';
import { ClientTrustCarousel } from './components/ClientTrustCarousel';
import { ComparePage } from './components/ComparePage';
import { ContactPage } from './components/ContactPage';
import { ExportProcessSection } from './components/ExportProcessSection';
import { FavoritesPage } from './components/FavoritesPage';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import {
  GlobalOfficesPage,
  NewsNewsletterPage,
  ReviewsPage,
  SitemapPage,
} from './components/FooterBrandPages';
import { FooterPolicyPage, PolicyPageSlug } from './components/FooterPolicyPage';
import {
  CarTrackingPage,
  ConditionReportPage,
  HelpCenterPage,
} from './components/FooterSupportPages';
import { HeroSlider } from './components/HeroSlider';
import { HowToBuyPage } from './components/HowToBuyPage';
import { InquiryDrawer } from './components/InquiryDrawer';
import { Navbar } from './components/Navbar';
import { PortalSearchHero } from './components/PortalSearchHero';
import { PortDealsPage } from './components/PortDealsPage';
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
} from './components/PortalSidebar';
import { UsedCarsPage } from './components/UsedCarsPage';
import { VehicleCard } from './components/VehicleCard';
import { VehicleRowCard } from './components/VehicleRowCard';
import { VehicleSinglePage } from './components/VehicleSinglePage';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { INITIAL_BLOG_POSTS } from './data/initialBlogs';
import { INITIAL_CHASSIS_REPORTS } from './data/chassisDecoder';
import { INITIAL_PORTAL_QUERIES } from './data/initialQueries';
import {
  bulkDeleteVehiclesFromFirestore,
  clearAllBlogPostsFromFirestore,
  clearAllQueriesFromFirestore,
  clearAllVehiclesFromFirestore,
  createQueryInFirestore,
  deleteBlogPostFromFirestore,
  deleteQueryFromFirestore,
  deleteVehicleFromFirestore,
  getAuthorizedAdminProfile,
  saveBlogPostToFirestore,
  saveChassisReportToFirestore,
  saveVehicleToFirestore,
  subscribeAdminQueries,
  subscribeBlogPosts,
  subscribeChassisReports,
  subscribeCloudInventory,
  syncLocalInventoryToCloud,
  updateQueryInFirestore,
} from './data/firebaseStore';
import {
  PersistResult,
  fetchInventoryFromServer,
  loadInventoryFromIdb,
  loadInventoryFromLocalStorage,
  saveInventoryToIdb,
  saveInventoryToLocalStorage,
  saveInventoryToServer,
} from './data/inventoryStorage';
import { DESTINATION_PORTS } from './data/ports';
import {
  autoDetectDestinationPort,
  detectNearestPortWithBrowserGeo,
  detectPortSynchronously,
} from './data/portDetector';
import { VEHICLES } from './data/vehicles';
import { auth, isPrimaryOwnerUser } from './firebase';
import {
  BlogPost,
  BodyType,
  ChassisInspectionReport,
  DestinationPort,
  FooterPageSlug,
  PageRoute,
  PortalQuery,
  QueryStatus,
  ShippingMethod,
  StaffUser,
  SteeringSide,
  Vehicle,
} from './types/vehicle';

type SortOption = 'fob-asc' | 'fob-desc' | 'year-desc' | 'mileage-asc';

const QUERIES_STORAGE_KEY = 'pjs_venture_queries_v1';
const CHASSIS_REPORTS_STORAGE_KEY = 'pjs_venture_chassis_reports_v1';
const BLOG_STORAGE_KEY = 'pjs_venture_blogs_v1';
const FAVORITES_STORAGE_KEY = 'pjs_venture_favorites_v1';

const FOOTER_PAGE_SLUGS: FooterPageSlug[] = [
  'why-choose-us',
  'reviews',
  'help-center',
  'car-tracking',
  'global-protection',
  'condition-report',
  'chassis-check',
  'about',
  'company-profile',
  'global-offices',
  'csr-policy',
  'news',
  'newsletter',
  'terms',
  'privacy',
  'claims-policy',
  'anti-social-policy',
  'security-export-control',
  'sitemap',
];

function parseLocationRoute(vehicles: Vehicle[]): PageRoute {
  const rawPath = window.location.pathname;
  const hash = window.location.hash.replace(/^#/, '');
  const rawTarget = rawPath && rawPath !== '/' ? rawPath : hash;
  const target = rawTarget.length > 1 ? rawTarget.replace(/\/+$/, '') : rawTarget;

  if (target === '/used-cars') return { name: 'used-cars' };
  if (target === '/port-deals') return { name: 'port-deals' };
  if (target === '/port-balance') return { name: 'port-balance' };
  if (target.startsWith('/car/')) {
    const id = target.slice('/car/'.length);
    if (id) {
      return { name: 'car', vehicleId: id };
    }
  }
  if (target === '/compare') return { name: 'compare' };
  if (target === '/favorites') return { name: 'favorites' };
  if (target === '/auction') return { name: 'auction' };
  if (target === '/how-to-buy') return { name: 'how-to-buy' };
  if (target === '/ports') return { name: 'ports' };
  if (target === '/contact') return { name: 'contact' };
  if (target === '/blog') return { name: 'blog' };
  if (target.startsWith('/blog/')) {
    const slug = target.slice('/blog/'.length);
    if (slug) return { name: 'blog-post', slug };
  }
  if (target === '/vin-report') return { name: 'page', slug: 'chassis-check' };
  if (target.startsWith('/staff-portal') || target.startsWith('/admin')) {
    const params = new URLSearchParams(window.location.search);
    const editVehicleId = params.get('editVehicle') || undefined;
    const editBlogPostId = params.get('editPost') || undefined;
    if (editVehicleId || target.includes('add-car')) {
      return { name: 'admin', tab: 'add-car', editVehicleId };
    }
    if (target.includes('inventory')) return { name: 'admin', tab: 'inventory' };
    if (editBlogPostId || target.includes('blog-posts')) {
      return { name: 'admin', tab: 'blog-posts', editBlogPostId };
    }
    if (target.includes('users')) return { name: 'admin', tab: 'users' };
    return { name: 'admin', tab: 'queries' };
  }
  const cleanSlug = target.replace(/^\//, '') as FooterPageSlug;
  if (FOOTER_PAGE_SLUGS.includes(cleanSlug)) {
    return { name: 'page', slug: cleanSlug };
  }
  return { name: 'home' };
}

function routeToPath(route: PageRoute): string {
  switch (route.name) {
    case 'used-cars':
      return '/used-cars';
    case 'port-deals':
      return '/port-deals';
    case 'port-balance':
      return '/port-balance';
    case 'car':
      return `/car/${route.vehicleId}`;
    case 'compare':
      return '/compare';
    case 'favorites':
      return '/favorites';
    case 'auction':
      return '/auction';
    case 'how-to-buy':
      return '/how-to-buy';
    case 'ports':
      return '/ports';
    case 'contact':
      return '/contact';
    case 'blog':
      return '/blog';
    case 'blog-post':
      return `/blog/${route.slug}`;
    case 'page':
      return `/${route.slug}`;
    case 'admin': {
      const base =
        route.tab && route.tab !== 'queries'
          ? `/staff-portal/${route.tab}`
          : '/staff-portal';
      const params = new URLSearchParams();
      if (route.editVehicleId) params.set('editVehicle', route.editVehicleId);
      if (route.editBlogPostId) params.set('editPost', route.editBlogPostId);
      const qs = params.toString();
      return qs ? `${base}?${qs}` : base;
    }
    default:
      return '/';
  }
}

export default function App() {
  const initialLocalRecord = useMemo(
    () => loadInventoryFromLocalStorage(VEHICLES),
    []
  );

  const [vehicles, setVehicles] = useState<Vehicle[]>(
    () => initialLocalRecord?.vehicles ?? VEHICLES
  );
  const vehiclesRef = useRef<Vehicle[]>(vehicles);
  const inventoryMetaRef = useRef<{ initialized: boolean; updatedAt: number }>({
    initialized: initialLocalRecord?.initialized ?? false,
    updatedAt: initialLocalRecord?.updatedAt ?? 0,
  });

  const [staffAuthToken, setStaffAuthToken] = useState<string | null>(null);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const staffAuthTokenRef = useRef<string | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState<boolean>(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState<boolean>(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [isPrimaryOwner, setIsPrimaryOwner] = useState<boolean>(false);
  const isFirebaseAdminRef = useRef<boolean>(false);

  const [cloudLoaded, setCloudLoaded] = useState<boolean>(false);
  const [cloudInitialized, setCloudInitialized] = useState<boolean>(false);
  const cloudInitializedRef = useRef<boolean>(false);
  const hadCloudBlogsRef = useRef<boolean>(false);

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    staffAuthTokenRef.current = staffAuthToken;
  }, [staffAuthToken]);

  useEffect(() => {
    isFirebaseAdminRef.current = isFirebaseAdmin;
  }, [isFirebaseAdmin]);

  const [queries, setQueries] = useState<PortalQuery[]>(() => {
    try {
      const saved = localStorage.getItem(QUERIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to seeded queries
    }
    return INITIAL_PORTAL_QUERIES;
  });

  const [chassisReports, setChassisReports] = useState<ChassisInspectionReport[]>(() => {
    try {
      const saved = localStorage.getItem(CHASSIS_REPORTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to seeded chassis reports
    }
    return INITIAL_CHASSIS_REPORTS;
  });

  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(() => {
    try {
      const saved = localStorage.getItem(BLOG_STORAGE_KEY);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to seeded blog posts
    }
    return INITIAL_BLOG_POSTS;
  });

  const [selectedChassisForReport, setSelectedChassisForReport] = useState<string>('');

  const [route, setRoute] = useState<PageRoute>(() => parseLocationRoute(vehicles));

  // Hydrate persisted inventory from local Server (/api/inventory) and IndexedDB on boot (fallback only if Firestore isn't initialized yet)
  useEffect(() => {
    let cancelled = false;
    const bootMeta = inventoryMetaRef.current;

    Promise.all([fetchInventoryFromServer(), loadInventoryFromIdb()]).then(
      ([serverRec, idbRec]) => {
        if (cancelled) return;
        // Never overwrite authoritative cloud Firestore inventory once initialized
        if (cloudInitializedRef.current) return;
        // If the user already mutated inventory during this session before hydration finished, keep live edits
        if (inventoryMetaRef.current.updatedAt > bootMeta.updatedAt) return;

        const candidates = [
          serverRec?.initialized ? serverRec : null,
          idbRec?.initialized ? idbRec : null,
          initialLocalRecord?.initialized ? initialLocalRecord : null,
        ].filter((c): c is NonNullable<typeof c> => Boolean(c));

        if (candidates.length === 0) return;

        // Prefer newest initialized record; break ties in favor of server
        candidates.sort((a, b) => b.updatedAt - a.updatedAt);
        const winner = candidates[0];

        vehiclesRef.current = winner.vehicles;
        inventoryMetaRef.current = {
          initialized: true,
          updatedAt: winner.updatedAt,
        };
        setVehicles(winner.vehicles);

        // Keep IndexedDB and localStorage mirrored with authoritative record
        void saveInventoryToIdb(winner);
        saveInventoryToLocalStorage(winner);

        if (window.location.pathname.startsWith('/car/')) {
          setRoute(parseLocationRoute(winner.vehicles));
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [initialLocalRecord]);

  // Listen to Firebase Auth state for admin/employee session & cloud writes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const profile = await getAuthorizedAdminProfile(user);
        const adminOk = profile !== null;
        setIsFirebaseAdmin(adminOk);
        isFirebaseAdminRef.current = adminOk;
        setIsSuperAdmin(profile?.role === 'Super Admin');
        setIsPrimaryOwner(isPrimaryOwnerUser(user));
        if (profile) {
          setStaffUser({
            id: profile.uid,
            fullName: profile.fullName,
            email: profile.username || profile.email,
            role: profile.role,
            portDesk: profile.portDesk || 'Yokohama Export Desk',
            active: true,
            createdAt: new Date().toISOString().slice(0, 10),
          });
        } else {
          setStaffUser(null);
        }
      } else {
        setIsFirebaseAdmin(false);
        setIsSuperAdmin(false);
        setIsPrimaryOwner(false);
        isFirebaseAdminRef.current = false;
        setStaffUser(null);
      }
      setFirebaseAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Real-time Firestore subscription for public storefront inventory (never falls back to demo stock once initialized)
  useEffect(() => {
    const unsub = subscribeCloudInventory(
      (snapshot) => {
        setCloudLoaded(true);
        setCloudInitialized(snapshot.initialized);
        cloudInitializedRef.current = snapshot.initialized;

        if (snapshot.initialized) {
          const syncedAt = Date.now();
          vehiclesRef.current = snapshot.vehicles;
          inventoryMetaRef.current = { initialized: true, updatedAt: syncedAt };
          setVehicles(snapshot.vehicles);

          const record = {
            initialized: true,
            updatedAt: syncedAt,
            vehicles: snapshot.vehicles,
          };
          void saveInventoryToIdb(record);
          saveInventoryToLocalStorage(record);

          if (window.location.pathname.startsWith('/car/')) {
            setRoute(parseLocationRoute(snapshot.vehicles));
          }
        }
      },
      () => {
        setCloudLoaded(true);
      }
    );
    return () => unsub();
  }, []);

  // Real-time Firestore subscription for Blog Posts
  useEffect(() => {
    if (!firebaseAuthReady) return;
    const unsub = subscribeBlogPosts(isFirebaseAdmin, (posts) => {
      if (posts.length > 0) {
        hadCloudBlogsRef.current = true;
        setBlogPosts(posts);
      } else if (hadCloudBlogsRef.current) {
        setBlogPosts([]);
      }
    });
    return () => unsub();
  }, [firebaseAuthReady, isFirebaseAdmin]);

  // Real-time Firestore subscription for Chassis Reports
  useEffect(() => {
    const unsub = subscribeChassisReports((reports) => {
      if (reports.length === 0) return;
      setChassisReports(() => {
        const cloudIds = new Set(reports.map((r) => r.id));
        const mergedDefaults = INITIAL_CHASSIS_REPORTS.filter(
          (r) => !cloudIds.has(r.id)
        );
        return [...reports, ...mergedDefaults];
      });
    });
    return () => unsub();
  }, []);

  // Real-time Firestore subscription for Admin Buyer Inquiries (strictly admin-only)
  useEffect(() => {
    if (!isFirebaseAdmin) return;
    const unsub = subscribeAdminQueries((cloudQueries) => {
      setQueries(cloudQueries);
    });
    return () => unsub();
  }, [isFirebaseAdmin]);

  useEffect(() => {
    try {
      localStorage.setItem(BLOG_STORAGE_KEY, JSON.stringify(blogPosts));
    } catch {
      // Ignore storage quota errors
    }
  }, [blogPosts]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CHASSIS_REPORTS_STORAGE_KEY,
        JSON.stringify(chassisReports)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [chassisReports]);

  useEffect(() => {
    try {
      localStorage.setItem(QUERIES_STORAGE_KEY, JSON.stringify(queries));
    } catch {
      // Ignore storage quota errors
    }
  }, [queries]);

  useEffect(() => {
    const handleRouteChange = () => {
      setRoute(parseLocationRoute(vehicles));
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, [vehicles]);

  const navigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    const nextPath = routeToPath(nextRoute);
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Catalog Filters State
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
  const [homeViewMode, setHomeViewMode] = useState<'list' | 'grid'>('list');
  const [showMobileSidebar, setShowMobileSidebar] = useState<boolean>(false);

  // Port & CIF Calculator State (auto-detected from visitor location unless manually overridden)
  const [selectedPort, setSelectedPort] = useState<DestinationPort>(() => {
    try {
      const manualFlag = localStorage.getItem('pjs_port_manual');
      const savedId = localStorage.getItem('pjs_selected_port_id');
      if (manualFlag === '1' && savedId) {
        const found = DESTINATION_PORTS.find((p) => p.id === savedId);
        if (found) return found;
      }
    } catch {
      // Ignore storage errors
    }
    return detectPortSynchronously().port;
  });
  const [detectedLocationLabel, setDetectedLocationLabel] = useState<string | null>(() => {
    try {
      if (localStorage.getItem('pjs_port_manual') === '1') return null;
    } catch {
      // Ignore
    }
    const sync = detectPortSynchronously();
    return sync.detected ? sync.label : null;
  });
  const [isDetectingPort, setIsDetectingPort] = useState<boolean>(false);
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('Ro-Ro Vessel');
  const [includeInsurance, setIncludeInsurance] = useState<boolean>(true);

  useEffect(() => {
    let manual = false;
    try {
      manual = localStorage.getItem('pjs_port_manual') === '1';
    } catch {
      manual = false;
    }
    if (manual) return;

    let cancelled = false;
    setIsDetectingPort(true);
    autoDetectDestinationPort()
      .then((res) => {
        if (cancelled) return;
        if (res.detected) {
          setSelectedPort(res.port);
          setDetectedLocationLabel(res.label);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsDetectingPort(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectPortManual = (port: DestinationPort) => {
    setSelectedPort(port);
    setDetectedLocationLabel(null);
    try {
      localStorage.setItem('pjs_selected_port_id', port.id);
      localStorage.setItem('pjs_port_manual', '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleRedetectPort = async (): Promise<DestinationPort> => {
    setIsDetectingPort(true);
    try {
      localStorage.removeItem('pjs_port_manual');
      localStorage.removeItem('pjs_selected_port_id');
    } catch {
      // Ignore storage errors
    }
    try {
      const res = await detectNearestPortWithBrowserGeo();
      setSelectedPort(res.port);
      setDetectedLocationLabel(res.detected ? res.label : res.port.country);
      return res.port;
    } finally {
      setIsDetectingPort(false);
    }
  };

  // Multi-Unit Inquiry Cart, Compare & Favorites Selection
  const [inquiryList, setInquiryList] = useState<Vehicle[]>([]);
  const [isInquiryOpen, setIsInquiryOpen] = useState<boolean>(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      // Ignore storage errors
    }
  }, [favoriteIds]);

  const compareVehicles = useMemo(
    () =>
      compareIds
        .map((id) => vehicles.find((v) => v.id === id))
        .filter((v): v is Vehicle => Boolean(v)),
    [compareIds, vehicles]
  );

  const favoriteVehicles = useMemo(
    () =>
      favoriteIds
        .map((id) => vehicles.find((v) => v.id === id))
        .filter((v): v is Vehicle => Boolean(v)),
    [favoriteIds, vehicles]
  );

  const activeFavoriteIds = useMemo(
    () => favoriteVehicles.map((v) => v.id),
    [favoriteVehicles]
  );

  const isPortBalanceVehicle = (v: Vehicle) =>
    v.availability === 'Port Balance' ||
    (v.stockLocation !== undefined && v.stockLocation !== 'Japan Yard');

  const japanYardVehicles = useMemo(
    () => vehicles.filter((v) => !isPortBalanceVehicle(v)),
    [vehicles]
  );

  const portBalanceVehicles = useMemo(
    () => vehicles.filter((v) => isPortBalanceVehicle(v)),
    [vehicles]
  );

  const filteredVehicles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = japanYardVehicles.filter((v) => {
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

      if (query) {
        const haystack =
          `${v.make} ${v.model} ${v.trim} ${v.chassisCode} ${v.stockNo} ${v.yardPort} ${v.bodyType}`.toLowerCase();
        if (!haystack.includes(query)) return false;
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
    japanYardVehicles,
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

  const toggleInquiryVehicle = (vehicle: Vehicle) => {
    setInquiryList((prev) => {
      const exists = prev.some((item) => item.id === vehicle.id);
      if (exists) {
        return prev.filter((item) => item.id !== vehicle.id);
      }
      return [...prev, vehicle];
    });
  };

  const toggleCompareVehicle = (vehicle: Vehicle) => {
    setCompareIds((prev) => {
      if (prev.includes(vehicle.id)) {
        return prev.filter((id) => id !== vehicle.id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), vehicle.id];
      }
      return [...prev, vehicle.id];
    });
  };

  const toggleFavoriteVehicle = (vehicle: Vehicle) => {
    setFavoriteIds((prev) =>
      prev.includes(vehicle.id)
        ? prev.filter((id) => id !== vehicle.id)
        : [vehicle.id, ...prev]
    );
  };

  const clearFavorites = () => {
    setFavoriteIds([]);
  };

  const handleAddAllToInquiry = (items: Vehicle[]) => {
    setInquiryList((prev) => {
      const existing = new Set(prev.map((v) => v.id));
      const toAdd = items.filter((v) => !existing.has(v.id));
      return [...prev, ...toAdd];
    });
    setIsInquiryOpen(true);
  };

  const handleQuickQuote = (vehicle: Vehicle) => {
    setInquiryList((prev) =>
      prev.some((item) => item.id === vehicle.id) ? prev : [...prev, vehicle]
    );
    setIsInquiryOpen(true);
  };

  const handleOpenVehicleSinglePage = (vehicle: Vehicle) => {
    navigate({ name: 'car', vehicleId: vehicle.id });
  };

  const handleEditVehiclePost = isFirebaseAdmin
    ? (vehicle: Vehicle) =>
        navigate({ name: 'admin', tab: 'add-car', editVehicleId: vehicle.id })
    : undefined;

  const handleEditBlogPost = isFirebaseAdmin
    ? (post: BlogPost) =>
        navigate({ name: 'admin', tab: 'blog-posts', editBlogPostId: post.id })
    : undefined;

  const handleAddPortalQuery = (
    payload: Omit<PortalQuery, 'id' | 'referenceId' | 'status' | 'createdAt'>
  ): PortalQuery => {
    const prefix = payload.type === 'Auction Request' ? 'AUC' : 'PJV';
    const ref = `${prefix}-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date();
    const createdAt = `${now.toISOString().slice(0, 10)} ${now
      .toTimeString()
      .slice(0, 5)} JST`;

    const newQuery: PortalQuery = {
      ...payload,
      id: `q-${Date.now()}`,
      referenceId: ref,
      status: 'New',
      createdAt,
    };

    setQueries((prev) => [newQuery, ...prev]);
    void createQueryInFirestore(newQuery).catch(() => {
      // Fallback kept locally if offline
    });
    return newQuery;
  };

  const formatCloudErrorMessage = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    let inner = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        inner = parsed.error.trim();
      }
    } catch {
      // Non-JSON error string
    }
    const lower = inner.toLowerCase();
    if (lower.includes('resource-exhausted') || lower.includes('quota')) {
      return 'Cloud database write limit was temporarily reached. Wait a moment and retry.';
    }
    if (lower.includes('permission') || lower.includes('insufficient')) {
      return 'Permission denied by Firestore rules. Confirm you are signed in with an authorized Owner or Employee account and try again.';
    }
    if (lower.includes('maximum') && lower.includes('size')) {
      return 'Vehicle photos exceeded document size limits. Try removing 1-2 oversized photos and save again.';
    }
    if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
      return 'No internet connection or Firestore is unreachable right now. Check your connection and try again.';
    }
    return inner || fallback;
  };

  const persistNextVehicles = async (
    updater: (prev: Vehicle[]) => Vehicle[],
    cloudSyncFn?: (nextVehicles: Vehicle[]) => Promise<void>
  ): Promise<PersistResult> => {
    const nextVehicles = updater(vehiclesRef.current);

    let savedToServer = false;
    let error: string | undefined;

    if (cloudSyncFn) {
      if (isFirebaseAdminRef.current) {
        try {
          await cloudSyncFn(nextVehicles);
          savedToServer = true;
          cloudInitializedRef.current = true;
          setCloudInitialized(true);
        } catch (err) {
          error = formatCloudErrorMessage(
            err,
            'Could not sync changes to Firestore cloud database.'
          );
          return { savedToServer: false, savedToDevice: false, error };
        }
      } else if (staffAuthTokenRef.current) {
        const serverRes = await saveInventoryToServer(
          nextVehicles,
          staffAuthTokenRef.current
        );
        savedToServer = serverRes.ok;
        if (!serverRes.ok) {
          return {
            savedToServer: false,
            savedToDevice: false,
            error: serverRes.error || 'Could not save vehicle to server.',
          };
        }
      } else {
        return {
          savedToServer: false,
          savedToDevice: false,
          error:
            'Your Owner or Employee account session is not authorized for cloud saves. Please sign out and sign back in.',
        };
      }
    }

    const updatedAt = Date.now();
    const record = { initialized: true, updatedAt, vehicles: nextVehicles };

    vehiclesRef.current = nextVehicles;
    inventoryMetaRef.current = { initialized: true, updatedAt };
    setVehicles(nextVehicles);

    const lsOk = saveInventoryToLocalStorage(record);
    const idbOk = await saveInventoryToIdb(record);
    const savedToDevice = lsOk || idbOk;

    return { savedToServer, savedToDevice, error };
  };

  const handleSyncLocalToCloud = async (): Promise<PersistResult> => {
    if (!isFirebaseAdminRef.current) {
      return {
        savedToServer: false,
        savedToDevice: true,
        error: 'Sign in with an authorized Owner or Employee account first.',
      };
    }
    try {
      await syncLocalInventoryToCloud(vehiclesRef.current);
      cloudInitializedRef.current = true;
      setCloudInitialized(true);
      return { savedToServer: true, savedToDevice: true };
    } catch (err) {
      return {
        savedToServer: false,
        savedToDevice: true,
        error: formatCloudErrorMessage(err, 'Cloud synchronization failed.'),
      };
    }
  };

  const handleAddVehicle = (newVehicle: Vehicle): Promise<PersistResult> =>
    persistNextVehicles(
      (prev) => [newVehicle, ...prev.filter((v) => v.id !== newVehicle.id)],
      async (nextVehicles) => {
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await saveVehicleToFirestore(newVehicle);
        }
      }
    );

  const handleUpdateVehicle = (updated: Vehicle): Promise<PersistResult> =>
    persistNextVehicles(
      (prev) => prev.map((v) => (v.id === updated.id ? updated : v)),
      async (nextVehicles) => {
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await saveVehicleToFirestore(updated);
        }
      }
    );

  const handleDeleteVehicle = (vehicleId: string): Promise<PersistResult> => {
    return persistNextVehicles(
      (prev) => prev.filter((v) => v.id !== vehicleId),
      async (nextVehicles) => {
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await deleteVehicleFromFirestore(vehicleId);
        }
      }
    ).then((res) => {
      if (res.savedToServer) {
        setInquiryList((prev) => prev.filter((v) => v.id !== vehicleId));
        setCompareIds((prev) => prev.filter((id) => id !== vehicleId));
      }
      return res;
    });
  };

  const handleBulkDeleteVehicles = (vehicleIds: string[]): Promise<PersistResult> => {
    const idSet = new Set(vehicleIds);
    return persistNextVehicles(
      (prev) => prev.filter((v) => !idSet.has(v.id)),
      async (nextVehicles) => {
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await bulkDeleteVehiclesFromFirestore(vehicleIds);
        }
      }
    ).then((res) => {
      if (res.savedToServer) {
        setInquiryList((prev) => prev.filter((v) => !idSet.has(v.id)));
        setCompareIds((prev) => prev.filter((id) => !idSet.has(id)));
      }
      return res;
    });
  };

  const handleClearAllVehicles = (): Promise<PersistResult> => {
    return persistNextVehicles(
      () => [],
      () => clearAllVehiclesFromFirestore()
    ).then((res) => {
      if (res.savedToServer) {
        setInquiryList([]);
        setCompareIds([]);
      }
      return res;
    });
  };

  const handleUpdateQueryStatus = (
    queryId: string,
    status: QueryStatus,
    adminNote?: string
  ) => {
    setQueries((prev) =>
      prev.map((q) =>
        q.id === queryId
          ? { ...q, status, adminNote: adminNote !== undefined ? adminNote : q.adminNote }
          : q
      )
    );
    if (isFirebaseAdminRef.current) {
      void updateQueryInFirestore(queryId, status, adminNote).catch(() => {});
    }
  };

  const handleDeleteQuery = (queryId: string) => {
    setQueries((prev) => prev.filter((q) => q.id !== queryId));
    if (isFirebaseAdminRef.current) {
      void deleteQueryFromFirestore(queryId).catch(() => {});
    }
  };

  const handleClearAllQueries = () => {
    setQueries([]);
    if (isFirebaseAdminRef.current) {
      void clearAllQueriesFromFirestore().catch(() => {});
    }
  };

  const handleResetFilters = () => {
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

  const activeSingleVehicle =
    route.name === 'car'
      ? vehicles.find((v) => v.id === route.vehicleId) ?? null
      : null;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F1F5F9] text-slate-900">
      <Navbar
        currentRoute={route}
        inquiryCount={inquiryList.length}
        favoriteCount={activeFavoriteIds.length}
        selectedPort={selectedPort}
        shippingMethod={shippingMethod}
        isDetectingPort={isDetectingPort}
        detectedLocationLabel={detectedLocationLabel}
        japanStockCount={japanYardVehicles.length}
        portBalanceCount={portBalanceVehicles.length}
        onNavigate={navigate}
        onOpenInquiry={() => setIsInquiryOpen(true)}
        onSelectPort={handleSelectPortManual}
        onRedetectPort={handleRedetectPort}
        onChangeShippingMethod={setShippingMethod}
      />

      {/* Portal CIF & Destination Utility Bar (Desktop & tablet; mobile uses slide-over sidebar) */}
      {route.name !== 'admin' && (
        <div className="hidden md:block bg-[#0F172A] text-slate-200 border-b border-slate-800">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-mono text-slate-300 tabular-nums">
                Japan Stock: <strong className="text-white">{japanYardVehicles.length} Units</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                |
              </span>
              <button
                type="button"
                onClick={() => navigate({ name: 'port-deals' })}
                className="font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 decoration-amber-400/50 cursor-pointer tabular-nums"
              >
                Port Deals ({portBalanceVehicles.length} Units) →
              </button>
              <span aria-hidden="true" className="text-slate-600">
                |
              </span>
              <button
                type="button"
                onClick={() => navigate({ name: 'favorites' })}
                className="inline-flex items-center gap-1.5 font-semibold text-rose-300 hover:text-rose-200 cursor-pointer tabular-nums"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${activeFavoriteIds.length > 0 ? 'fill-rose-400 text-rose-400' : ''}`}
                  aria-hidden="true"
                />
                <span>Favorites ({activeFavoriteIds.length})</span>
              </button>
              <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                |
              </span>
              <button
                type="button"
                onClick={() => navigate({ name: 'ports' })}
                className="hidden sm:inline text-slate-300 hover:text-white underline underline-offset-4 decoration-slate-600 cursor-pointer"
              >
                Global Shipping Ports &amp; Freight Schedule
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="top-port-select" className="text-slate-300 font-medium">
                Destination Port:
              </label>
              <select
                id="top-port-select"
                value={selectedPort.id}
                onChange={(e) => {
                  const found = DESTINATION_PORTS.find((p) => p.id === e.target.value);
                  if (found) handleSelectPortManual(found);
                }}
                className="max-w-[230px] sm:max-w-xs px-2.5 py-1 text-xs font-medium bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-[#B91C1C]"
              >
                {DESTINATION_PORTS.map((port) => (
                  <option key={port.id} value={port.id}>
                    {port.portName}, {port.country} ({port.transitDays})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRedetectPort}
                disabled={isDetectingPort}
                title="Automatically detect your nearest destination port from your location"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-emerald-300 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {isDetectingPort
                    ? 'Detecting...'
                    : detectedLocationLabel
                      ? `Auto: ${detectedLocationLabel}`
                      : 'Auto-Detect'}
                </span>
              </button>

              <div className="flex items-center p-0.5 bg-slate-800 border border-slate-700 rounded">
                {(['Ro-Ro Vessel', 'Container (20ft)'] as ShippingMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setShippingMethod(method)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                      shippingMethod === method
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {method === 'Ro-Ro Vessel' ? 'Ro-Ro' : '20ft Container'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Route View */}
      <main className="flex-1">
        {route.name === 'home' && (
          <>
            <HeroSlider
              selectedPort={selectedPort}
              onRequestAuction={() => navigate({ name: 'auction' })}
            />

            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
              {/* Mobile Sidebar Drawer Trigger */}
              <div className="lg:hidden mb-4">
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
                  aria-label="Vehicle Filter Sidebar"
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
                        Browse Directory Filters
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
                        vehicles={japanYardVehicles}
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
                        onResetAll={handleResetFilters}
                        onItemSelected={() => setShowMobileSidebar(false)}
                      />
                    </div>
                    <div className="p-3 bg-white border-t border-slate-200 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowMobileSidebar(false)}
                        className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer tabular-nums"
                      >
                        Show {filteredVehicles.length} Matching Vehicles
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col lg:flex-row gap-6 items-start">
                {/* Desktop Left Directory Sidebar */}
                <div className="hidden lg:block w-full lg:w-64 shrink-0">
                  <PortalSidebar
                    vehicles={japanYardVehicles}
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
                    onResetAll={handleResetFilters}
                  />
                </div>

                {/* Right Main Portal Workspace */}
                <div className="flex-1 min-w-0 space-y-8 w-full">
                  <PortalSearchHero
                    vehicles={japanYardVehicles}
                    filteredCount={filteredVehicles.length}
                    selectedMake={selectedMake}
                    selectedBodyType={selectedBodyType}
                    selectedFuel={selectedFuel}
                    selectedSteering={selectedSteering}
                    yearFrom={yearFrom}
                    maxFob={maxFob}
                    selectedYard={selectedYard}
                    portBalanceCount={portBalanceVehicles.length}
                    searchQuery={searchQuery}
                    onChangeMake={setSelectedMake}
                    onChangeBodyType={setSelectedBodyType}
                    onChangeFuel={setSelectedFuel}
                    onChangeSteering={setSelectedSteering}
                    onChangeYearFrom={setYearFrom}
                    onChangeMaxFob={setMaxFob}
                    onChangeYard={setSelectedYard}
                    onOpenPortBalance={() => navigate({ name: 'port-deals' })}
                    onChangeSearchQuery={setSearchQuery}
                    onResetFilters={handleResetFilters}
                  />

                  {/* Stock Results Header & 3-Column Export Grid */}
                  <section id="stock-list" className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-bold text-slate-950">
                          Japan Export Stock List
                        </h2>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Showing {filteredVehicles.length} of {japanYardVehicles.length} Japan Yard units · Live CIF calculated for {selectedPort.portName} ({shippingMethod})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {activeFavoriteIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'favorites' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 border border-[#B91C1C]/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                          >
                            <Heart className="w-3.5 h-3.5 fill-[#B91C1C]" aria-hidden="true" />
                            <span>Favorites ({activeFavoriteIds.length})</span>
                          </button>
                        )}

                        {compareVehicles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'compare' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                          >
                            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Compare ({compareVehicles.length})</span>
                          </button>
                        )}

                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setHomeViewMode('list')}
                            aria-label="List view"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              homeViewMode === 'list'
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <List className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>List</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setHomeViewMode('grid')}
                            aria-label="Grid view"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              homeViewMode === 'grid'
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Grid</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor="sort-select"
                            className="text-xs font-medium text-slate-600 whitespace-nowrap"
                          >
                            Sort by:
                          </label>
                          <select
                            id="sort-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as SortOption)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
                          >
                            <option value="fob-asc">FOB Price: Low to High</option>
                            <option value="fob-desc">FOB Price: High to Low</option>
                            <option value="year-desc">Year: Newest First</option>
                            <option value="mileage-asc">Mileage: Lowest First</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate({ name: 'used-cars' })}
                          className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Full Inventory →
                        </button>
                      </div>
                    </div>

                    {filteredVehicles.length > 0 ? (
                      homeViewMode === 'list' ? (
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
                              isFavorite={activeFavoriteIds.includes(vehicle.id)}
                              onInspect={handleOpenVehicleSinglePage}
                              onToggleInquiry={toggleInquiryVehicle}
                              onToggleCompare={toggleCompareVehicle}
                              onToggleFavorite={toggleFavoriteVehicle}
                              onQuickQuote={handleQuickQuote}
                              onEdit={handleEditVehiclePost}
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
                              isFavorite={activeFavoriteIds.includes(vehicle.id)}
                              onInspect={handleOpenVehicleSinglePage}
                              onToggleInquiry={toggleInquiryVehicle}
                              onToggleCompare={toggleCompareVehicle}
                              onToggleFavorite={toggleFavoriteVehicle}
                              onQuickQuote={handleQuickQuote}
                              onEdit={handleEditVehiclePost}
                            />
                          ))}
                        </div>
                      )
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                        <p className="font-display text-lg font-bold text-slate-900">
                          No matching vehicles in current yard stock
                        </p>
                        <p className="mt-1.5 text-sm text-slate-600">
                          Reset filters or submit an auction sourcing request below to bid on your desired specification.
                        </p>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset All Filters</span>
                        </button>
                      </div>
                    )}
                  </section>

                  {/* Separate Port Balance Inventory Showcase */}
                  {portBalanceVehicles.length > 0 && (
                    <section className="space-y-4 pt-2">
                      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-950">
                            Port Deals (Arrived &amp; In Transit)
                          </h2>
                          <p className="text-xs text-slate-500">
                            Dedicated destination port units — reserve with Booking Deposit and settle remaining Port Balance on arrival.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate({ name: 'port-deals' })}
                          className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          View All Port Deals ({portBalanceVehicles.length}) →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                        {portBalanceVehicles.map((vehicle) => (
                          <VehicleCard
                            key={vehicle.id}
                            vehicle={vehicle}
                            selectedPort={selectedPort}
                            shippingMethod={shippingMethod}
                            includeInsurance={includeInsurance}
                            isInInquiry={inquiryList.some((item) => item.id === vehicle.id)}
                            isInCompare={compareIds.includes(vehicle.id)}
                            isFavorite={activeFavoriteIds.includes(vehicle.id)}
                            onInspect={handleOpenVehicleSinglePage}
                            onToggleInquiry={toggleInquiryVehicle}
                            onToggleCompare={toggleCompareVehicle}
                            onToggleFavorite={toggleFavoriteVehicle}
                            onQuickQuote={handleQuickQuote}
                            onEdit={handleEditVehiclePost}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  <AuctionOrderSection
                    selectedPort={selectedPort}
                    onSubmitAuctionQuery={handleAddPortalQuery}
                  />
                </div>
              </div>
            </div>

            <ExportProcessSection
              selectedPort={selectedPort}
              onSelectPort={handleSelectPortManual}
            />

            <ClientTrustCarousel />
          </>
        )}

        {route.name === 'used-cars' && (
          <UsedCarsPage
            vehicles={japanYardVehicles}
            filteredVehicles={filteredVehicles}
            selectedMake={selectedMake}
            selectedBodyType={selectedBodyType}
            selectedFuel={selectedFuel}
            selectedSteering={selectedSteering}
            yearFrom={yearFrom}
            maxFob={maxFob}
            priceBracket={priceBracket}
            discountBracket={discountBracket}
            specialFilter={specialFilter}
            selectedStockCountry={selectedStockCountry}
            portBalanceCount={portBalanceVehicles.length}
            selectedYard={selectedYard}
            searchQuery={searchQuery}
            sortBy={sortBy}
            selectedPort={selectedPort}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            inquiryList={inquiryList}
            compareIds={compareIds}
            favoriteIds={activeFavoriteIds}
            onChangeMake={setSelectedMake}
            onChangeBodyType={setSelectedBodyType}
            onChangeFuel={setSelectedFuel}
            onChangeSteering={setSelectedSteering}
            onChangeYearFrom={setYearFrom}
            onChangeMaxFob={setMaxFob}
            onChangePriceBracket={setPriceBracket}
            onChangeDiscountBracket={setDiscountBracket}
            onChangeSpecialFilter={setSpecialFilter}
            onChangeStockCountry={setSelectedStockCountry}
            onChangeYard={setSelectedYard}
            onChangeSearchQuery={setSearchQuery}
            onChangeSortBy={setSortBy}
            onResetFilters={handleResetFilters}
            onInspectVehicle={handleOpenVehicleSinglePage}
            onToggleInquiry={toggleInquiryVehicle}
            onToggleCompare={toggleCompareVehicle}
            onToggleFavorite={toggleFavoriteVehicle}
            onQuickQuote={handleQuickQuote}
            onEditVehicle={handleEditVehiclePost}
            onNavigate={navigate}
          />
        )}

        {(route.name === 'port-deals' || route.name === 'port-balance') && (
          <PortDealsPage
            portBalanceVehicles={portBalanceVehicles}
            selectedPort={selectedPort}
            isDetectingPort={isDetectingPort}
            detectedLocationLabel={detectedLocationLabel}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            inquiryList={inquiryList}
            compareIds={compareIds}
            favoriteIds={activeFavoriteIds}
            onSelectGlobalPort={handleSelectPortManual}
            onDetectNearbyPort={handleRedetectPort}
            onInspectVehicle={handleOpenVehicleSinglePage}
            onToggleInquiry={toggleInquiryVehicle}
            onToggleCompare={toggleCompareVehicle}
            onToggleFavorite={toggleFavoriteVehicle}
            onQuickQuote={handleQuickQuote}
            onEditVehicle={handleEditVehiclePost}
            onNavigate={navigate}
          />
        )}

        {route.name === 'car' && activeSingleVehicle && (
          <VehicleSinglePage
            vehicle={activeSingleVehicle}
            allVehicles={vehicles}
            selectedPort={selectedPort}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            isInInquiry={inquiryList.some((item) => item.id === activeSingleVehicle.id)}
            isInCompare={compareIds.includes(activeSingleVehicle.id)}
            isFavorite={activeFavoriteIds.includes(activeSingleVehicle.id)}
            onChangePort={handleSelectPortManual}
            onChangeShippingMethod={setShippingMethod}
            onChangeInsurance={setIncludeInsurance}
            onToggleInquiry={toggleInquiryVehicle}
            onQuickQuote={handleQuickQuote}
            onToggleCompare={toggleCompareVehicle}
            onToggleFavorite={toggleFavoriteVehicle}
            onSelectVehicle={handleOpenVehicleSinglePage}
            onInspectChassis={(chassisCode) => {
              setSelectedChassisForReport(chassisCode);
              navigate({ name: 'page', slug: 'chassis-check' });
            }}
            onFilterMake={(make) => {
              handleResetFilters();
              setSelectedMake(make);
              navigate({ name: 'used-cars' });
            }}
            onEditVehicle={handleEditVehiclePost}
            onGoHome={() => navigate({ name: 'home' })}
            onBackToStock={() => navigate({ name: 'used-cars' })}
          />
        )}

        {route.name === 'car' && !activeSingleVehicle && (
          <div className="max-w-xl mx-auto px-4 py-16">
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              {!cloudLoaded ? (
                <>
                  <h1 className="font-display text-lg font-bold text-slate-950">
                    Loading Vehicle Specification...
                  </h1>
                  <p className="text-xs text-slate-500">
                    Fetching live stock details and inspection sheet from Pjs Venture Japan database.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-xl font-bold text-slate-950">
                    Vehicle Listing Not Found
                  </h1>
                  <p className="text-sm text-slate-600">
                    This vehicle may have been sold, cleared from stock, or not yet published to cloud inventory.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ name: 'used-cars' })}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                  >
                    Browse Live Export Stock
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {route.name === 'compare' && (
          <ComparePage
            vehicles={compareVehicles}
            selectedPort={selectedPort}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            inquiryIds={inquiryList.map((v) => v.id)}
            onRemoveVehicle={(id) =>
              setCompareIds((prev) => prev.filter((item) => item !== id))
            }
            onClearAll={() => setCompareIds([])}
            onInspectVehicle={handleOpenVehicleSinglePage}
            onToggleInquiry={toggleInquiryVehicle}
            onBackToStock={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'favorites' && (
          <FavoritesPage
            vehicles={favoriteVehicles}
            selectedPort={selectedPort}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            inquiryList={inquiryList}
            compareIds={compareIds}
            onInspectVehicle={handleOpenVehicleSinglePage}
            onToggleInquiry={toggleInquiryVehicle}
            onToggleCompare={toggleCompareVehicle}
            onToggleFavorite={toggleFavoriteVehicle}
            onClearFavorites={clearFavorites}
            onAddAllToInquiry={handleAddAllToInquiry}
            onQuickQuote={handleQuickQuote}
            onEditVehicle={handleEditVehiclePost}
            onNavigate={navigate}
          />
        )}

        {route.name === 'auction' && (
          <AuctionPage
            selectedPort={selectedPort}
            onSubmitAuctionQuery={handleAddPortalQuery}
          />
        )}

        {route.name === 'page' && (
          <>
            {route.slug === 'car-tracking' && (
              <CarTrackingPage onNavigate={navigate} />
            )}
            {route.slug === 'chassis-check' && (
              <ChassisReportPage
                initialChassis={selectedChassisForReport}
                vehicles={vehicles}
                customReports={chassisReports}
                onAddChassisReport={(rep) => {
                  setChassisReports((prev) => [rep, ...prev]);
                  if (isFirebaseAdminRef.current) {
                    void saveChassisReportToFirestore(rep).catch(() => {});
                  }
                }}
                onNavigate={navigate}
                onInspectVehicle={handleOpenVehicleSinglePage}
              />
            )}
            {route.slug === 'help-center' && (
              <HelpCenterPage onNavigate={navigate} />
            )}
            {route.slug === 'condition-report' && (
              <ConditionReportPage onNavigate={navigate} />
            )}
            {route.slug === 'reviews' && <ReviewsPage onNavigate={navigate} />}
            {route.slug === 'global-offices' && (
              <GlobalOfficesPage onNavigate={navigate} />
            )}
            {(route.slug === 'news' || route.slug === 'newsletter') && (
              <NewsNewsletterPage
                mode={route.slug}
                onNavigate={navigate}
                onSubmitQuery={handleAddPortalQuery}
              />
            )}
            {route.slug === 'sitemap' && <SitemapPage onNavigate={navigate} />}
            {[
              'why-choose-us',
              'global-protection',
              'about',
              'company-profile',
              'csr-policy',
              'terms',
              'privacy',
              'claims-policy',
              'anti-social-policy',
              'security-export-control',
            ].includes(route.slug) && (
              <FooterPolicyPage
                slug={route.slug as PolicyPageSlug}
                onNavigate={navigate}
              />
            )}
          </>
        )}

        {(route.name === 'how-to-buy' || route.name === 'ports') && (
          <HowToBuyPage
            selectedPort={selectedPort}
            onSelectPort={handleSelectPortManual}
            onBackToStock={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'contact' && (
          <ContactPage
            selectedPort={selectedPort}
            onSubmitContactQuery={handleAddPortalQuery}
          />
        )}

        {route.name === 'blog' && (
          <BlogListPage
            posts={blogPosts}
            onOpenPost={(post) => navigate({ name: 'blog-post', slug: post.slug })}
            onEditPost={handleEditBlogPost}
            onNavigate={navigate}
          />
        )}

        {route.name === 'blog-post' &&
          (() => {
            const targetPost =
              blogPosts.find((p) => p.slug === route.slug) ||
              blogPosts.find((p) => p.status === 'Published') ||
              blogPosts[0];
            if (!targetPost) {
              return (
                <BlogListPage
                  posts={blogPosts}
                  onOpenPost={(post) => navigate({ name: 'blog-post', slug: post.slug })}
                  onEditPost={handleEditBlogPost}
                  onNavigate={navigate}
                />
              );
            }
            return (
              <BlogSinglePage
                post={targetPost}
                allPosts={blogPosts}
                onOpenPost={(post) => navigate({ name: 'blog-post', slug: post.slug })}
                onEditPost={handleEditBlogPost}
                onNavigate={navigate}
              />
            );
          })()}

        {route.name === 'admin' && (
          <AdminPortalPage
            initialTab={route.tab}
            editVehicleId={route.editVehicleId}
            editBlogPostId={route.editBlogPostId}
            onClearRouteEdit={() =>
              navigate({ name: 'admin', tab: route.tab })
            }
            vehicles={vehicles}
            queries={queries}
            blogPosts={blogPosts}
            firebaseUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            isFirebaseAdmin={isFirebaseAdmin}
            isSuperAdmin={isSuperAdmin}
            isPrimaryOwner={isPrimaryOwner}
            cloudInitialized={cloudInitialized}
            currentUser={staffUser}
            onSyncLocalToCloud={handleSyncLocalToCloud}
            onAddVehicle={handleAddVehicle}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onBulkDeleteVehicles={handleBulkDeleteVehicles}
            onClearAllVehicles={handleClearAllVehicles}
            onUpdateQueryStatus={handleUpdateQueryStatus}
            onDeleteQuery={handleDeleteQuery}
            onClearAllQueries={handleClearAllQueries}
            onAddBlogPost={async (post) => {
              hadCloudBlogsRef.current = true;
              setBlogPosts((prev) => [post, ...prev]);
              if (isFirebaseAdminRef.current) {
                try {
                  await saveBlogPostToFirestore(post);
                  return { savedToServer: true, savedToDevice: true };
                } catch (err) {
                  return {
                    savedToServer: false,
                    savedToDevice: true,
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Could not sync blog post to Firestore.',
                  };
                }
              }
              return { savedToServer: false, savedToDevice: true };
            }}
            onUpdateBlogPost={async (updated) => {
              hadCloudBlogsRef.current = true;
              setBlogPosts((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p))
              );
              if (isFirebaseAdminRef.current) {
                try {
                  await saveBlogPostToFirestore(updated);
                  return { savedToServer: true, savedToDevice: true };
                } catch (err) {
                  return {
                    savedToServer: false,
                    savedToDevice: true,
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Could not sync updated blog post to Firestore.',
                  };
                }
              }
              return { savedToServer: false, savedToDevice: true };
            }}
            onDeleteBlogPost={(id) => {
              hadCloudBlogsRef.current = true;
              setBlogPosts((prev) => prev.filter((p) => p.id !== id));
              if (isFirebaseAdminRef.current) {
                void deleteBlogPostFromFirestore(id).catch(() => {});
              }
            }}
            onClearAllBlogPosts={() => {
              hadCloudBlogsRef.current = true;
              setBlogPosts([]);
              if (isFirebaseAdminRef.current) {
                void clearAllBlogPostsFromFirestore().catch(() => {});
              }
            }}
            onViewBlogPost={(post) =>
              navigate({ name: 'blog-post', slug: post.slug })
            }
            onViewVehiclePage={handleOpenVehicleSinglePage}
            onBackToStorefront={() => navigate({ name: 'home' })}
          />
        )}
      </main>

      {/* Compact Sticky Compare Bar (appears only when >= 1 vehicle selected outside Compare & Admin views) */}
      {compareVehicles.length > 0 &&
        route.name !== 'compare' &&
        route.name !== 'admin' && (
          <div className="sticky bottom-0 z-30 bg-[#0F172A] text-white border-t border-slate-700 shadow-lg">
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 overflow-x-auto">
                <span className="font-mono text-xs font-semibold text-slate-300 shrink-0 tabular-nums">
                  Compare ({compareVehicles.length}/4):
                </span>
                <div className="flex items-center gap-2">
                  {compareVehicles.map((v) => (
                    <span
                      key={v.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-800 border border-slate-700 rounded text-xs whitespace-nowrap"
                    >
                      <span>
                        {v.year} {v.make} {v.model}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${v.make} ${v.model} from compare`}
                        onClick={() => toggleCompareVehicle(v)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'compare' })}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compare Side-by-Side</span>
                </button>
              </div>
            </div>
          </div>
        )}

      <Footer onNavigate={navigate} />

      {route.name !== 'admin' && (
        <FloatingWhatsApp
          vehicles={vehicles}
          activeVehicle={activeSingleVehicle}
          selectedPort={selectedPort}
          hasBottomCompareBar={
            compareVehicles.length > 0 && route.name !== 'compare'
          }
          onSubmitWhatsAppQuery={handleAddPortalQuery}
        />
      )}

      <InquiryDrawer
        isOpen={isInquiryOpen}
        vehicles={inquiryList}
        selectedPort={selectedPort}
        shippingMethod={shippingMethod}
        includeInsurance={includeInsurance}
        onChangePort={handleSelectPortManual}
        onChangeShippingMethod={setShippingMethod}
        onRemoveVehicle={(id) =>
          setInquiryList((prev) => prev.filter((item) => item.id !== id))
        }
        onClearVehicles={() => setInquiryList([])}
        onSubmitProformaQuery={handleAddPortalQuery}
        onClose={() => setIsInquiryOpen(false)}
      />
    </div>
  );
}
