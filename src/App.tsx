/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  GitCompareArrows,
  Heart,
  LayoutGrid,
  List,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AdminPortalPage } from './components/AdminPortalPage';
import { AuctionOrderSection } from './components/AuctionOrderSection';
import { AuctionPage } from './components/AuctionPage';
import { BankInformationPage } from './components/BankInformationPage';
import { BlogListPage } from './components/BlogListPage';
import { BlogSinglePage } from './components/BlogSinglePage';
import { ChassisReportPage } from './components/ChassisReportPage';
import { ClientTrustCarousel } from './components/ClientTrustCarousel';
import { ComparePage } from './components/ComparePage';
import { ContactPage } from './components/ContactPage';
import { CustomerPortalPage } from './components/CustomerPortalPage';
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
import { HomeFaqSection } from './components/HomeFaqSection';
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
  fetchLegacyFirestoreInventoryOnce,
  fetchVehicleGalleryFromFirestore,
  getAuthorizedAdminProfile,
  getMediaSettingsFromFirestore,
  purgeDuplicateVehiclesFromFirestore,
  recordCustomerLoginInFirestore,
  saveBlogPostToFirestore,
  saveChassisReportToFirestore,
  saveCustomerProfileToFirestore,
  saveVehicleToFirestore,
  subscribeAdminQueries,
  subscribeBlogPosts,
  subscribeChassisReports,
  subscribeCloudInventory,
  subscribeCustomerProfile,
  subscribeCustomerQueries,
  syncLocalInventoryToCloud,
  trackVehicleViewInFirestore,
  updateQueryInFirestore,
  updateVehicleMetadataInFirestore,
} from './data/firebaseStore';
import {
  fetchDbStatus,
  pgClientBulkDeleteVehicles,
  pgClientClearBlogs,
  pgClientClearQueries,
  pgClientClearVehicles,
  pgClientCreateQuery,
  pgClientDeleteBlog,
  pgClientDeleteQuery,
  pgClientDeleteVehicle,
  pgClientFetchBlogs,
  pgClientFetchChassisReports,
  pgClientFetchCustomerProfile,
  pgClientFetchCustomerQueries,
  pgClientFetchInventory,
  pgClientFetchMediaSettings,
  pgClientFetchQueries,
  pgClientFetchStaffProfile,
  pgClientRecordCustomerLogin,
  pgClientSaveBlog,
  pgClientSaveChassisReport,
  pgClientSaveCustomerProfile,
  pgClientSaveMediaSettings,
  pgClientSaveVehicle,
  pgClientTrackVehicleView,
  pgClientUpdateQueryStatus,
  setPostgresActive,
} from './data/postgresClient';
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
import { CurrencyCode, useCurrency } from './utils/currency';
import { dedupeVehicles, sanitizeVehicleDocId } from './utils/vehicleDedupe';
import {
  BlogPost,
  BodyType,
  ChassisInspectionReport,
  CustomerPortalTab,
  CustomerProfile,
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
const RECENTLY_VIEWED_STORAGE_KEY = 'pjs_recently_viewed_v1';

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
  'bank-information',
  'sitemap',
];

function parseLocationRoute(vehicles: Vehicle[]): PageRoute {
  const rawPath = window.location.pathname;
  const hash = window.location.hash.replace(/^#/, '');
  const rawTarget = rawPath && rawPath !== '/' ? rawPath : hash;
  const trimmed = rawTarget.length > 1 ? rawTarget.replace(/\/+$/, '') : rawTarget;
  const target = trimmed && !trimmed.startsWith('/') ? `/${trimmed}` : trimmed;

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
  if (target === '/customer-portal' || target.startsWith('/customer-portal/')) {
    const rawSub = target.slice('/customer-portal'.length).replace(/^\//, '');
    const validTabs: CustomerPortalTab[] = [
      'overview',
      'inquiries',
      'favorites',
      'auction',
      'profile',
    ];
    const tab = validTabs.includes(rawSub as CustomerPortalTab)
      ? (rawSub as CustomerPortalTab)
      : 'overview';
    return { name: 'customer-portal', tab };
  }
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
    if (target.includes('customers')) return { name: 'admin', tab: 'customers' };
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
    case 'customer-portal':
      return route.tab && route.tab !== 'overview'
        ? `/customer-portal/${route.tab}`
        : '/customer-portal';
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
    () => dedupeVehicles(initialLocalRecord?.vehicles ?? VEHICLES).uniqueVehicles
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
  const [resolvedStaffUid, setResolvedStaffUid] = useState<string | null>(null);
  const isFirebaseAdminRef = useRef<boolean>(false);

  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerQueries, setCustomerQueries] = useState<PortalQuery[]>([]);
  const customerHydratedUidRef = useRef<string | null>(null);
  const { currency, currencies, setCurrency } = useCurrency();

  const [cloudLoaded, setCloudLoaded] = useState<boolean>(false);
  const [cloudInitialized, setCloudInitialized] = useState<boolean>(false);
  const [cloudDuplicateIds, setCloudDuplicateIds] = useState<string[]>([]);
  const [dbStatusChecked, setDbStatusChecked] = useState<boolean>(false);
  const [isPostgresMode, setIsPostgresMode] = useState<boolean>(false);
  const isPostgresModeRef = useRef<boolean>(false);
  const cloudInitializedRef = useRef<boolean>(false);
  const hasAutoSyncedRef = useRef<boolean>(false);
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
        const rawWinner = candidates[0];
        const cleanWinner = {
          ...rawWinner,
          vehicles: dedupeVehicles(rawWinner.vehicles).uniqueVehicles,
        };

        vehiclesRef.current = cleanWinner.vehicles;
        inventoryMetaRef.current = {
          initialized: true,
          updatedAt: cleanWinner.updatedAt,
        };
        setVehicles(cleanWinner.vehicles);

        // Keep IndexedDB and localStorage mirrored with authoritative record
        void saveInventoryToIdb(cleanWinner);
        saveInventoryToLocalStorage(cleanWinner);

        if (window.location.pathname.startsWith('/car/')) {
          setRoute(parseLocationRoute(cleanWinner.vehicles));
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [initialLocalRecord]);

  // Check server database engine (/api/db-status -> Neon PostgreSQL when DATABASE_URL is configured)
  useEffect(() => {
    let cancelled = false;
    fetchDbStatus()
      .then((status) => {
        if (cancelled) return;
        const pgActive = Boolean(status.postgresConfigured);
        setPostgresActive(pgActive);
        isPostgresModeRef.current = pgActive;
        setIsPostgresMode(pgActive);
        setDbStatusChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        setPostgresActive(false);
        isPostgresModeRef.current = false;
        setIsPostgresMode(false);
        setDbStatusChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen to Firebase Auth state for admin/employee session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  // Resolve staff authorization against PostgreSQL (if configured) or Firestore
  useEffect(() => {
    if (!dbStatusChecked) return;
    let cancelled = false;

    const resolveStaff = async () => {
      try {
        if (firebaseUser) {
          const profile = isPostgresModeRef.current
            ? await pgClientFetchStaffProfile(firebaseUser)
            : await getAuthorizedAdminProfile(firebaseUser);
          if (cancelled) return;
          const adminOk = profile !== null;
          setIsFirebaseAdmin(adminOk);
          isFirebaseAdminRef.current = adminOk;
          setIsSuperAdmin(profile?.role === 'Super Admin');
          setIsPrimaryOwner(isPrimaryOwnerUser(firebaseUser));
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
      } catch {
        if (cancelled) return;
        setIsFirebaseAdmin(false);
        setIsSuperAdmin(false);
        setIsPrimaryOwner(false);
        isFirebaseAdminRef.current = false;
        setStaffUser(null);
      } finally {
        if (!cancelled) {
          setResolvedStaffUid(firebaseUser ? firebaseUser.uid : null);
          setFirebaseAuthReady(true);
        }
      }
    };

    void resolveStaff();
    return () => {
      cancelled = true;
    };
  }, [dbStatusChecked, isPostgresMode, firebaseUser]);

  // Inventory sync: Neon PostgreSQL (when configured) or Firestore real-time fallback
  useEffect(() => {
    if (!dbStatusChecked) return;

    if (isPostgresMode) {
      let cancelled = false;
      pgClientFetchInventory()
        .then((snapshot) => {
          if (cancelled) return;
          setCloudLoaded(true);
          setCloudInitialized(snapshot.initialized);
          cloudInitializedRef.current = snapshot.initialized;

          if (snapshot.initialized) {
            const cleanVehicles = dedupeVehicles(snapshot.vehicles).uniqueVehicles;
            setCloudDuplicateIds([]);
            const syncedAt = snapshot.updatedAt || Date.now();
            vehiclesRef.current = cleanVehicles;
            inventoryMetaRef.current = { initialized: true, updatedAt: syncedAt };
            setVehicles(cleanVehicles);

            const record = {
              initialized: true,
              updatedAt: syncedAt,
              vehicles: cleanVehicles,
            };
            void saveInventoryToIdb(record);
            saveInventoryToLocalStorage(record);

            if (window.location.pathname.startsWith('/car/')) {
              setRoute(parseLocationRoute(cleanVehicles));
            }
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCloudLoaded(true);
          }
        });
      return () => {
        cancelled = true;
      };
    }

    const unsub = subscribeCloudInventory(
      (snapshot) => {
        setCloudLoaded(true);
        setCloudInitialized(snapshot.initialized);
        cloudInitializedRef.current = snapshot.initialized;

        if (snapshot.initialized) {
          const cleanVehicles = dedupeVehicles(snapshot.vehicles).uniqueVehicles;
          setCloudDuplicateIds(snapshot.duplicateIds || []);
          const syncedAt = Date.now();
          vehiclesRef.current = cleanVehicles;
          inventoryMetaRef.current = { initialized: true, updatedAt: syncedAt };
          setVehicles(cleanVehicles);

          const record = {
            initialized: true,
            updatedAt: syncedAt,
            vehicles: cleanVehicles,
          };
          void saveInventoryToIdb(record);
          saveInventoryToLocalStorage(record);

          if (window.location.pathname.startsWith('/car/')) {
            setRoute(parseLocationRoute(cleanVehicles));
          }
        }
      },
      () => {
        setCloudLoaded(true);
      }
    );
    return () => unsub();
  }, [dbStatusChecked, isPostgresMode]);

  // Automatically transfer existing inventory to database once an authorized admin signs in
  useEffect(() => {
    if (
      !dbStatusChecked ||
      !isFirebaseAdmin ||
      !cloudLoaded ||
      cloudInitialized ||
      hasAutoSyncedRef.current
    ) {
      return;
    }

    if (isPostgresMode) {
      hasAutoSyncedRef.current = true;
      void (async () => {
        try {
          let sourceVehicles = vehiclesRef.current;
          const legacySnap = await fetchLegacyFirestoreInventoryOnce().catch(() => ({
            initialized: false,
            vehicles: [] as Vehicle[],
          }));

          if (legacySnap.initialized && legacySnap.vehicles.length > 0) {
            const hydrated: Vehicle[] = [];
            for (const lv of legacySnap.vehicles) {
              const hasFull =
                Array.isArray(lv.galleryImages) &&
                lv.galleryImages.length > 0 &&
                (!lv.photoCount || lv.galleryImages.length >= lv.photoCount);
              if (hasFull) {
                hydrated.push(lv);
              } else {
                const fsPhotos = await fetchVehicleGalleryFromFirestore(lv.id).catch(
                  () => []
                );
                if (fsPhotos.length > 0) {
                  hydrated.push({
                    ...lv,
                    imageUrl: fsPhotos[0] || lv.imageUrl,
                    galleryImages: fsPhotos,
                    photoCount: fsPhotos.length,
                  });
                } else {
                  hydrated.push(lv);
                }
              }
            }
            sourceVehicles = dedupeVehicles(hydrated).uniqueVehicles;
          }

          if (sourceVehicles.length > 0) {
            const savedList: Vehicle[] = [];
            for (const v of sourceVehicles) {
              const saved = await pgClientSaveVehicle(v, { metadataOnly: false });
              savedList.push(saved);
            }
            const cleanSaved = dedupeVehicles(savedList).uniqueVehicles;
            vehiclesRef.current = cleanSaved;
            inventoryMetaRef.current = { initialized: true, updatedAt: Date.now() };
            setVehicles(cleanSaved);
          }

          // Also mirror existing blog posts & Cloudinary preset into Neon if Neon doesn't have them yet
          const existingBlogs = await pgClientFetchBlogs(true).catch(() => []);
          if (existingBlogs.length === 0 && blogPosts.length > 0) {
            for (const post of blogPosts) {
              await pgClientSaveBlog(post).catch(() => {});
            }
          }
          const existingPgMedia = await pgClientFetchMediaSettings().catch(() => null);
          if (!existingPgMedia) {
            const legacyMedia = await getMediaSettingsFromFirestore().catch(() => null);
            if (legacyMedia) {
              await pgClientSaveMediaSettings(legacyMedia).catch(() => {});
            }
          }

          cloudInitializedRef.current = true;
          setCloudInitialized(true);
        } catch {
          hasAutoSyncedRef.current = false;
        }
      })();
      return;
    }

    if (vehiclesRef.current.length === 0) {
      return;
    }
    hasAutoSyncedRef.current = true;
    void syncLocalInventoryToCloud(vehiclesRef.current)
      .then(() => {
        cloudInitializedRef.current = true;
        setCloudInitialized(true);
      })
      .catch(() => {
        hasAutoSyncedRef.current = false;
      });
  }, [dbStatusChecked, isPostgresMode, isFirebaseAdmin, cloudLoaded, cloudInitialized]);

  // Blog Posts subscription / fetch
  useEffect(() => {
    if (!dbStatusChecked || !firebaseAuthReady) return;
    if (isPostgresMode) {
      let cancelled = false;
      pgClientFetchBlogs(isFirebaseAdmin)
        .then((posts) => {
          if (cancelled) return;
          if (posts.length > 0) {
            hadCloudBlogsRef.current = true;
            setBlogPosts(posts);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    const unsub = subscribeBlogPosts(isFirebaseAdmin, (posts) => {
      if (posts.length > 0) {
        hadCloudBlogsRef.current = true;
        setBlogPosts(posts);
      } else if (hadCloudBlogsRef.current) {
        setBlogPosts([]);
      }
    });
    return () => unsub();
  }, [dbStatusChecked, isPostgresMode, firebaseAuthReady, isFirebaseAdmin]);

  // Chassis Reports subscription / fetch
  useEffect(() => {
    if (!dbStatusChecked) return;
    if (isPostgresMode) {
      let cancelled = false;
      pgClientFetchChassisReports()
        .then((reports) => {
          if (cancelled || reports.length === 0) return;
          setChassisReports(() => {
            const cloudIds = new Set(reports.map((r) => r.id));
            const mergedDefaults = INITIAL_CHASSIS_REPORTS.filter(
              (r) => !cloudIds.has(r.id)
            );
            return [...reports, ...mergedDefaults];
          });
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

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
  }, [dbStatusChecked, isPostgresMode]);

  // Admin Buyer Inquiries subscription / fetch (strictly admin-only)
  useEffect(() => {
    if (!dbStatusChecked || !isFirebaseAdmin) return;
    if (isPostgresMode) {
      let cancelled = false;
      const loadPgQueries = () => {
        pgClientFetchQueries()
          .then((cloudQueries) => {
            if (!cancelled) {
              setQueries(cloudQueries);
            }
          })
          .catch(() => {});
      };
      loadPgQueries();
      const timer = window.setInterval(loadPgQueries, 30000);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
      };
    }

    const unsub = subscribeAdminQueries((cloudQueries) => {
      setQueries(cloudQueries);
    });
    return () => unsub();
  }, [dbStatusChecked, isPostgresMode, isFirebaseAdmin]);

  // Customer Portal profile & buyer inquiry sync (Postgres or Firestore)
  useEffect(() => {
    if (!dbStatusChecked || !firebaseAuthReady) return;
    if (!firebaseUser) {
      setCustomerProfile(null);
      setCustomerQueries([]);
      customerHydratedUidRef.current = null;
      return;
    }

    const applyCloudProfile = (profile: CustomerProfile | null) => {
      setCustomerProfile(profile);
      if (!profile) return;

      if (profile.favoriteVehicleIds.length > 0) {
        setFavoriteIds((prev) => {
          const merged = Array.from(
            new Set([...prev, ...profile.favoriteVehicleIds])
          ).slice(0, 100);
          return merged.length === prev.length &&
            merged.every((id, idx) => id === prev[idx])
            ? prev
            : merged;
        });
      }

      if (customerHydratedUidRef.current !== firebaseUser.uid) {
        customerHydratedUidRef.current = firebaseUser.uid;
        if (profile.preferredPortId) {
          const foundPort = DESTINATION_PORTS.find(
            (p) => p.id === profile.preferredPortId
          );
          if (foundPort) {
            setSelectedPort(foundPort);
          }
        } else if (
          !isFirebaseAdminRef.current &&
          !isPrimaryOwnerUser(firebaseUser)
        ) {
          const backfilled: CustomerProfile = {
            ...profile,
            preferredPortId: selectedPort.id,
            country: profile.country || selectedPort.country,
          };
          setCustomerProfile(backfilled);
          if (isPostgresModeRef.current) {
            void pgClientSaveCustomerProfile(backfilled, firebaseUser).catch(() => {});
          } else {
            void saveCustomerProfileToFirestore(backfilled).catch(() => {});
          }
        }
        if (
          profile.preferredShippingMethod === 'Container (20ft)' ||
          profile.preferredShippingMethod === 'Ro-Ro Vessel'
        ) {
          setShippingMethod(profile.preferredShippingMethod);
        }
        if (
          profile.preferredCurrency &&
          currencies.some((c) => c.code === profile.preferredCurrency)
        ) {
          setCurrency(profile.preferredCurrency as CurrencyCode);
        }
      }
    };

    if (isPostgresMode) {
      let cancelled = false;
      pgClientFetchCustomerProfile(firebaseUser)
        .then((prof) => {
          if (!cancelled) applyCloudProfile(prof);
        })
        .catch(() => {});

      const loadBuyerQueries = () => {
        pgClientFetchCustomerQueries(firebaseUser)
          .then((list) => {
            if (!cancelled) setCustomerQueries(list);
          })
          .catch(() => {});
      };
      loadBuyerQueries();
      const timer = window.setInterval(loadBuyerQueries, 30000);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
      };
    }

    const unsubProfile = subscribeCustomerProfile(
      firebaseUser.uid,
      applyCloudProfile
    );
    const unsubCustomerQueries = subscribeCustomerQueries(firebaseUser, (list) => {
      setCustomerQueries(list);
    });
    return () => {
      unsubProfile();
      unsubCustomerQueries();
    };
  }, [
    dbStatusChecked,
    isPostgresMode,
    firebaseAuthReady,
    firebaseUser,
    currencies,
    setCurrency,
  ]);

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

  const [adminUnsavedLabel, setAdminUnsavedLabel] = useState<string | null>(null);
  const [pendingRouteLeave, setPendingRouteLeave] = useState<{
    sourceLabel: string;
    nextRoute: PageRoute;
  } | null>(null);

  const performNavigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    const nextPath = routeToPath(nextRoute);
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigate = (nextRoute: PageRoute) => {
    if (route.name === 'admin' && nextRoute.name !== 'admin' && adminUnsavedLabel) {
      setPendingRouteLeave({
        sourceLabel: adminUnsavedLabel,
        nextRoute,
      });
      return;
    }
    performNavigate(nextRoute);
  };

  // Catalog Filters State
  const [selectedMake, setSelectedMake] = useState<string>('All');
  const [selectedBodyType, setSelectedBodyType] = useState<BodyType>('All');
  const [selectedFuel, setSelectedFuel] = useState<string>('All');
  const [selectedSteering, setSelectedSteering] = useState<'All' | SteeringSide>('All');
  const [yearFrom, setYearFrom] = useState<string>('All');
  const [maxFob, setMaxFob] = useState<string>('All');
  const [maxMileage, setMaxMileage] = useState<string>('All');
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

  // Track Customer Portal login sessions for verified non-staff buyers
  useEffect(() => {
    if (!dbStatusChecked) return;
    if (!firebaseUser) {
      try {
        sessionStorage.removeItem('pjs_login_pinged_uid');
      } catch {
        // Ignore sessionStorage errors
      }
      return;
    }
    if (resolvedStaffUid !== firebaseUser.uid) return;
    if (isFirebaseAdmin || isPrimaryOwnerUser(firebaseUser)) return;

    try {
      if (sessionStorage.getItem('pjs_login_pinged_uid') === firebaseUser.uid) {
        return;
      }
      sessionStorage.setItem('pjs_login_pinged_uid', firebaseUser.uid);
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    const loginDefaults = {
      preferredPortId: selectedPort.id,
      country: selectedPort.country,
      preferredShippingMethod: shippingMethod,
      preferredCurrency: currency,
    };

    if (isPostgresMode) {
      void pgClientRecordCustomerLogin(firebaseUser, loginDefaults).catch(() => {});
    } else {
      void recordCustomerLoginInFirestore(firebaseUser, loginDefaults).catch(() => {});
    }
  }, [
    dbStatusChecked,
    isPostgresMode,
    firebaseUser,
    resolvedStaffUid,
    isFirebaseAdmin,
    selectedPort.id,
    selectedPort.country,
    shippingMethod,
    currency,
  ]);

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

  const syncCustomerPreferencesPatch = (patch: Partial<CustomerProfile>) => {
    if (!firebaseUser || isFirebaseAdminRef.current || isPrimaryOwnerUser(firebaseUser)) {
      return;
    }
    const baseProfile: CustomerProfile = customerProfile
      ? {
          ...customerProfile,
          ...patch,
        }
      : {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || '').trim().toLowerCase(),
          fullName: firebaseUser.displayName || 'Registered Buyer',
          companyName: '',
          phoneWhatsApp: '',
          country: selectedPort.country,
          consigneeAddress: '',
          preferredPortId: selectedPort.id,
          preferredShippingMethod: shippingMethod,
          preferredCurrency: currency,
          favoriteVehicleIds: activeFavoriteIds,
          photoUrl: firebaseUser.photoURL || undefined,
          ...patch,
        };
    setCustomerProfile(baseProfile);
    if (isPostgresModeRef.current) {
      void pgClientSaveCustomerProfile(baseProfile, firebaseUser).catch(() => {});
    } else {
      void saveCustomerProfileToFirestore(baseProfile).catch(() => {});
    }
  };

  const handleSelectPortManual = (port: DestinationPort) => {
    setSelectedPort(port);
    setDetectedLocationLabel(null);
    try {
      localStorage.setItem('pjs_selected_port_id', port.id);
      localStorage.setItem('pjs_port_manual', '1');
    } catch {
      // Ignore storage errors
    }
    syncCustomerPreferencesPatch({
      preferredPortId: port.id,
      country: port.country,
    });
  };

  const handleChangeShippingMethodManual = (method: ShippingMethod) => {
    setShippingMethod(method);
    syncCustomerPreferencesPatch({
      preferredShippingMethod: method,
    });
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

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string').slice(0, 8);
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

  useEffect(() => {
    try {
      localStorage.setItem(
        RECENTLY_VIEWED_STORAGE_KEY,
        JSON.stringify(recentlyViewedIds.slice(0, 8))
      );
    } catch {
      // Ignore storage errors
    }
  }, [recentlyViewedIds]);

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

  const recentlyViewedVehicles = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => vehicles.find((v) => v.id === id))
        .filter((v): v is Vehicle => Boolean(v)),
    [recentlyViewedIds, vehicles]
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
      if (maxMileage !== 'All' && v.mileageKm > Number(maxMileage)) return false;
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
    maxMileage,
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

  const saveCustomerProfileRecord = async (profile: CustomerProfile) => {
    const merged: CustomerProfile = {
      ...profile,
      loginCount: profile.loginCount ?? customerProfile?.loginCount,
      firstLoginAt: profile.firstLoginAt ?? customerProfile?.firstLoginAt,
      lastLoginAt: profile.lastLoginAt ?? customerProfile?.lastLoginAt,
      photoUrl: profile.photoUrl ?? customerProfile?.photoUrl,
    };
    setCustomerProfile(merged);
    if (isPostgresModeRef.current) {
      await pgClientSaveCustomerProfile(merged, firebaseUser);
    } else {
      await saveCustomerProfileToFirestore(merged);
    }
  };

  const syncFavoritesToCustomerCloud = (nextFavoriteIds: string[]) => {
    if (!firebaseUser) return;
    const baseProfile: CustomerProfile = customerProfile
      ? {
          ...customerProfile,
          favoriteVehicleIds: nextFavoriteIds,
        }
      : {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || '').trim().toLowerCase(),
          fullName: firebaseUser.displayName || 'Buyer',
          companyName: '',
          phoneWhatsApp: '',
          country: selectedPort.country,
          consigneeAddress: '',
          preferredPortId: selectedPort.id,
          preferredShippingMethod: shippingMethod,
          preferredCurrency: currency,
          favoriteVehicleIds: nextFavoriteIds,
        };
    setCustomerProfile(baseProfile);
    if (isPostgresModeRef.current) {
      void pgClientSaveCustomerProfile(baseProfile, firebaseUser).catch(() => {});
    } else {
      void saveCustomerProfileToFirestore(baseProfile).catch(() => {});
    }
  };

  const toggleFavoriteVehicle = (vehicle: Vehicle) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(vehicle.id)
        ? prev.filter((id) => id !== vehicle.id)
        : [vehicle.id, ...prev];
      syncFavoritesToCustomerCloud(next);
      return next;
    });
  };

  const clearFavorites = () => {
    setFavoriteIds([]);
    syncFavoritesToCustomerCloud([]);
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
      ...(firebaseUser?.uid ? { customerUid: firebaseUser.uid } : {}),
      id: `q-${Date.now()}`,
      referenceId: ref,
      status: 'New',
      createdAt,
    };

    setQueries((prev) => [newQuery, ...prev]);
    if (firebaseUser) {
      setCustomerQueries((prev) => [newQuery, ...prev]);
    }
    if (isPostgresModeRef.current) {
      void pgClientCreateQuery(newQuery).catch(() => {
        // Fallback kept locally if offline
      });
    } else {
      void createQueryInFirestore(newQuery).catch(() => {
        // Fallback kept locally if offline
      });
    }

    if (firebaseUser && !isFirebaseAdminRef.current && !isPrimaryOwnerUser(firebaseUser)) {
      const matchedPort = DESTINATION_PORTS.find((p) =>
        newQuery.destinationPort
          .toLowerCase()
          .includes(p.portName.toLowerCase())
      );
      const inquiryCountry =
        matchedPort?.country ||
        (newQuery.destinationPort.includes(',')
          ? newQuery.destinationPort.split(',').pop()?.trim()
          : undefined);
      syncCustomerPreferencesPatch({
        preferredPortId:
          matchedPort?.id || customerProfile?.preferredPortId || selectedPort.id,
        country:
          customerProfile?.country || inquiryCountry || selectedPort.country,
        ...(newQuery.phoneWhatsApp &&
        !newQuery.phoneWhatsApp.includes('@') &&
        !customerProfile?.phoneWhatsApp
          ? { phoneWhatsApp: newQuery.phoneWhatsApp }
          : {}),
        ...(newQuery.companyName && !customerProfile?.companyName
          ? { companyName: newQuery.companyName }
          : {}),
        ...(newQuery.shippingMethod
          ? { preferredShippingMethod: newQuery.shippingMethod }
          : {}),
      });
    }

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
      return 'Daily database write limit reached. Connect Neon PostgreSQL (DATABASE_URL) in secrets/env vars or Cloudinary Unsigned CDN in Manage Stock.';
    }
    if (lower.includes('permission') || lower.includes('insufficient') || lower.includes('401')) {
      return 'Permission denied. Confirm you are signed in with an authorized Owner or Employee account and try again.';
    }
    if (lower.includes('maximum') && lower.includes('size')) {
      return 'Vehicle photos exceeded request size limits. Try removing 1-2 oversized photos and save again.';
    }
    if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
      return 'No internet connection or database is unreachable right now. Check your connection and try again.';
    }
    return inner || fallback;
  };

  const persistNextVehicles = async (
    updater: (prev: Vehicle[]) => Vehicle[],
    cloudSyncFn?: (nextVehicles: Vehicle[]) => Promise<void>
  ): Promise<PersistResult> => {
    const nextVehicles = dedupeVehicles(updater(vehiclesRef.current)).uniqueVehicles;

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

  const handlePurgeDuplicateCloudDocs = async (): Promise<{
    deletedCount: number;
    error?: string;
  }> => {
    if (!isFirebaseAdminRef.current) {
      return {
        deletedCount: 0,
        error: 'Sign in with an authorized Owner or Employee account first.',
      };
    }
    try {
      const deletedCount = await purgeDuplicateVehiclesFromFirestore(
        cloudDuplicateIds
      );
      setCloudDuplicateIds([]);
      return { deletedCount };
    } catch (err) {
      return {
        deletedCount: 0,
        error: formatCloudErrorMessage(
          err,
          'Could not remove duplicate database copies.'
        ),
      };
    }
  };

  const handleAddVehicle = (newVehicle: Vehicle): Promise<PersistResult> => {
    const normalizedVehicle: Vehicle = {
      ...newVehicle,
      id: sanitizeVehicleDocId(newVehicle.id),
    };
    return persistNextVehicles(
      (prev) =>
        dedupeVehicles([
          normalizedVehicle,
          ...prev.filter((v) => v.id !== normalizedVehicle.id),
        ]).uniqueVehicles,
      async (nextVehicles) => {
        if (isPostgresModeRef.current) {
          if (!cloudInitializedRef.current) {
            for (const v of nextVehicles) {
              await pgClientSaveVehicle(v, { metadataOnly: false });
            }
          } else {
            await pgClientSaveVehicle(normalizedVehicle, { metadataOnly: false });
          }
          return;
        }
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await saveVehicleToFirestore(normalizedVehicle, {
            ensureInitialized: false,
          });
        }
      }
    );
  };

  const handleUpdateVehicle = (
    updated: Vehicle,
    options?: { metadataOnly?: boolean }
  ): Promise<PersistResult> => {
    const normalizedId = sanitizeVehicleDocId(updated.id);
    const existingCurrent = vehiclesRef.current.find(
      (v) => v.id === normalizedId || v.id === updated.id
    );
    const normalizedVehicle: Vehicle =
      options?.metadataOnly &&
      existingCurrent &&
      ((existingCurrent.galleryImages?.length || 0) >
        (updated.galleryImages?.length || 0) ||
        (existingCurrent.photoCount || 0) > (updated.photoCount || 0))
        ? {
            ...updated,
            id: normalizedId,
            imageUrl: existingCurrent.imageUrl || updated.imageUrl,
            galleryImages: existingCurrent.galleryImages,
            photoCount:
              existingCurrent.photoCount ??
              existingCurrent.galleryImages?.length ??
              updated.photoCount,
          }
        : {
            ...updated,
            id: normalizedId,
          };
    return persistNextVehicles(
      (prev) =>
        dedupeVehicles(
          prev.map((v) =>
            v.id === normalizedVehicle.id || v.id === updated.id
              ? normalizedVehicle
              : v
          )
        ).uniqueVehicles,
      async (nextVehicles) => {
        if (isPostgresModeRef.current) {
          if (!cloudInitializedRef.current) {
            for (const v of nextVehicles) {
              await pgClientSaveVehicle(v, { metadataOnly: false });
            }
          } else {
            await pgClientSaveVehicle(normalizedVehicle, {
              metadataOnly: options?.metadataOnly === true,
            });
          }
          return;
        }
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else if (options?.metadataOnly) {
          await updateVehicleMetadataInFirestore(normalizedVehicle);
        } else {
          await saveVehicleToFirestore(normalizedVehicle, {
            ensureInitialized: false,
          });
        }
      }
    );
  };

  const handleDeleteVehicle = (vehicleId: string): Promise<PersistResult> => {
    return persistNextVehicles(
      (prev) => prev.filter((v) => v.id !== vehicleId),
      async (nextVehicles) => {
        if (isPostgresModeRef.current) {
          if (!cloudInitializedRef.current) {
            for (const v of nextVehicles) {
              await pgClientSaveVehicle(v, { metadataOnly: false });
            }
          } else {
            await pgClientDeleteVehicle(vehicleId);
          }
          return;
        }
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await deleteVehicleFromFirestore(vehicleId, {
            ensureInitialized: false,
          });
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
        if (isPostgresModeRef.current) {
          if (!cloudInitializedRef.current) {
            for (const v of nextVehicles) {
              await pgClientSaveVehicle(v, { metadataOnly: false });
            }
          } else {
            await pgClientBulkDeleteVehicles(vehicleIds);
          }
          return;
        }
        if (!cloudInitializedRef.current) {
          await syncLocalInventoryToCloud(nextVehicles);
        } else {
          await bulkDeleteVehiclesFromFirestore(vehicleIds, {
            ensureInitialized: false,
          });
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
      () =>
        isPostgresModeRef.current
          ? pgClientClearVehicles()
          : clearAllVehiclesFromFirestore()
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
      if (isPostgresModeRef.current) {
        void pgClientUpdateQueryStatus(queryId, status, adminNote).catch(() => {});
      } else {
        void updateQueryInFirestore(queryId, status, adminNote).catch(() => {});
      }
    }
  };

  const handleDeleteQuery = (queryId: string) => {
    setQueries((prev) => prev.filter((q) => q.id !== queryId));
    if (isFirebaseAdminRef.current) {
      if (isPostgresModeRef.current) {
        void pgClientDeleteQuery(queryId).catch(() => {});
      } else {
        void deleteQueryFromFirestore(queryId).catch(() => {});
      }
    }
  };

  const handleClearAllQueries = () => {
    setQueries([]);
    if (isFirebaseAdminRef.current) {
      if (isPostgresModeRef.current) {
        void pgClientClearQueries().catch(() => {});
      } else {
        void clearAllQueriesFromFirestore().catch(() => {});
      }
    }
  };

  const handleResetFilters = () => {
    setSelectedMake('All');
    setSelectedBodyType('All');
    setSelectedFuel('All');
    setSelectedSteering('All');
    setYearFrom('All');
    setMaxFob('All');
    setMaxMileage('All');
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

  useEffect(() => {
    if (route.name !== 'car' || !activeSingleVehicle?.id) return;
    const vid = activeSingleVehicle.id;
    setRecentlyViewedIds((prev) =>
      [vid, ...prev.filter((id) => id !== vid)].slice(0, 8)
    );
  }, [route.name, activeSingleVehicle?.id]);

  const lastTrackedViewRef = useRef<{ id: string; at: number } | null>(null);
  useEffect(() => {
    if (route.name !== 'car' || !dbStatusChecked || !activeSingleVehicle?.id) return;
    const targetId = activeSingleVehicle.id;
    const now = Date.now();
    if (
      lastTrackedViewRef.current &&
      lastTrackedViewRef.current.id === targetId &&
      now - lastTrackedViewRef.current.at < 2000
    ) {
      return;
    }
    lastTrackedViewRef.current = { id: targetId, at: now };
    if (isPostgresMode) {
      void pgClientTrackVehicleView(targetId).catch(() => {});
    } else {
      void trackVehicleViewInFirestore(targetId).catch(() => {});
    }
  }, [route.name, activeSingleVehicle?.id, dbStatusChecked, isPostgresMode]);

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
        customerUser={firebaseUser}
        customerName={customerProfile?.fullName || firebaseUser?.displayName}
        onNavigate={navigate}
        onOpenInquiry={() => setIsInquiryOpen(true)}
        onSelectPort={handleSelectPortManual}
        onRedetectPort={handleRedetectPort}
        onChangeShippingMethod={handleChangeShippingMethodManual}
      />

      {/* Active Route View */}
      <main className="flex-1">
        {route.name === 'home' && (
          <>
            <HeroSlider
              selectedPort={selectedPort}
              vehicles={japanYardVehicles}
              filteredCount={filteredVehicles.length}
              portBalanceCount={portBalanceVehicles.length}
              selectedMake={selectedMake}
              selectedBodyType={selectedBodyType}
              selectedSteering={selectedSteering}
              yearFrom={yearFrom}
              maxFob={maxFob}
              maxMileage={maxMileage}
              searchQuery={searchQuery}
              onChangeMake={setSelectedMake}
              onChangeBodyType={setSelectedBodyType}
              onChangeSteering={setSelectedSteering}
              onChangeYearFrom={setYearFrom}
              onChangeMaxFob={setMaxFob}
              onChangeMaxMileage={setMaxMileage}
              onChangeSearchQuery={setSearchQuery}
              onOpenPortBalance={() => navigate({ name: 'port-deals' })}
              onResetFilters={handleResetFilters}
              onRequestAuction={() => navigate({ name: 'auction' })}
              onInspectVehicle={handleOpenVehicleSinglePage}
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
                    selectedYard={selectedYard}
                    portBalanceCount={portBalanceVehicles.length}
                    searchQuery={searchQuery}
                    onChangeMake={setSelectedMake}
                    onChangeBodyType={setSelectedBodyType}
                    onChangeFuel={setSelectedFuel}
                    onChangeYard={setSelectedYard}
                    onOpenPortBalance={() => navigate({ name: 'port-deals' })}
                    onChangeSearchQuery={setSearchQuery}
                    onResetFilters={handleResetFilters}
                  />

                  {/* Stock Results Header & 3-Column Export Grid */}
                  <section id="stock-list" className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-xl px-4 sm:px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold text-slate-950 leading-tight">
                          Japan Export Stock List
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums truncate">
                          {filteredVehicles.length} of {japanYardVehicles.length} Japan Yard units · Live CIF: {selectedPort.portName} ({shippingMethod})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {activeFavoriteIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'favorites' })}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 border border-[#B91C1C]/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                          >
                            <Heart className="w-3.5 h-3.5 fill-[#B91C1C]" aria-hidden="true" />
                            <span>Favorites ({activeFavoriteIds.length})</span>
                          </button>
                        )}

                        {compareVehicles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'compare' })}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                          >
                            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Compare ({compareVehicles.length})</span>
                          </button>
                        )}

                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
                          <button
                            type="button"
                            onClick={() => setHomeViewMode('list')}
                            aria-label="List view"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              homeViewMode === 'grid'
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Grid</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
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
                            className="px-2.5 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#B91C1C]"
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
                          className="px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50/70 hover:bg-red-100 border border-[#B91C1C]/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

                  {recentlyViewedVehicles.length > 0 && (
                    <section className="space-y-4 pt-2">
                      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-950">
                            Recently Viewed Stock
                          </h2>
                          <p className="text-xs text-slate-500">
                            Quickly revisit vehicles you recently inspected with live CIF for {selectedPort.portName}.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRecentlyViewedIds([])}
                          className="text-xs font-medium text-slate-500 hover:text-[#B91C1C] cursor-pointer"
                        >
                          Clear History
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                        {recentlyViewedVehicles.slice(0, 3).map((vehicle) => (
                          <VehicleCard
                            key={`recent-${vehicle.id}`}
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
                    customerEmail={customerProfile?.email || firebaseUser?.email}
                    customerName={customerProfile?.fullName || firebaseUser?.displayName}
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

            <HomeFaqSection
              selectedPort={selectedPort}
              onNavigate={navigate}
              onOpenInquiry={() => setIsInquiryOpen(true)}
            />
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
            recentlyViewedVehicles={recentlyViewedVehicles}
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

        {route.name === 'customer-portal' && (
          <CustomerPortalPage
            currentTab={route.tab}
            vehicles={vehicles}
            customerUser={firebaseUser}
            firebaseAuthReady={firebaseAuthReady}
            customerProfile={customerProfile}
            customerQueries={customerQueries}
            sessionQueries={queries}
            favoriteIds={activeFavoriteIds}
            inquiryList={inquiryList}
            compareIds={compareIds}
            selectedPort={selectedPort}
            shippingMethod={shippingMethod}
            includeInsurance={includeInsurance}
            onNavigate={navigate}
            onInspectVehicle={handleOpenVehicleSinglePage}
            onToggleFavorite={toggleFavoriteVehicle}
            onToggleInquiry={toggleInquiryVehicle}
            onToggleCompare={toggleCompareVehicle}
            onQuickQuote={handleQuickQuote}
            onClearFavorites={clearFavorites}
            onAddAllToInquiry={handleAddAllToInquiry}
            onSaveProfile={saveCustomerProfileRecord}
            onSelectPort={handleSelectPortManual}
            onChangeShippingMethod={handleChangeShippingMethodManual}
          />
        )}

        {route.name === 'auction' && (
          <AuctionPage
            selectedPort={selectedPort}
            customerProfile={customerProfile}
            customerEmail={firebaseUser?.email}
            customerName={firebaseUser?.displayName}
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
                    if (isPostgresModeRef.current) {
                      void pgClientSaveChassisReport(rep).catch(() => {});
                    } else {
                      void saveChassisReportToFirestore(rep).catch(() => {});
                    }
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
            {route.slug === 'bank-information' && (
              <BankInformationPage onNavigate={navigate} />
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
            mode={route.name === 'ports' ? 'ports' : 'how-to-buy'}
            selectedPort={selectedPort}
            onSelectPort={handleSelectPortManual}
            onNavigate={navigate}
            onBackToStock={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'contact' && (
          <ContactPage
            selectedPort={selectedPort}
            customerProfile={customerProfile}
            customerEmail={firebaseUser?.email}
            customerName={firebaseUser?.displayName}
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
            isPostgresMode={isPostgresMode}
            cloudDuplicateCount={cloudDuplicateIds.length}
            currentUser={staffUser}
            onPurgeDuplicateCloudDocs={handlePurgeDuplicateCloudDocs}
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
                  if (isPostgresModeRef.current) {
                    await pgClientSaveBlog(post);
                  } else {
                    await saveBlogPostToFirestore(post);
                  }
                  return { savedToServer: true, savedToDevice: true };
                } catch (err) {
                  return {
                    savedToServer: false,
                    savedToDevice: true,
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Could not sync blog post to live database.',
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
                  if (isPostgresModeRef.current) {
                    await pgClientSaveBlog(updated);
                  } else {
                    await saveBlogPostToFirestore(updated);
                  }
                  return { savedToServer: true, savedToDevice: true };
                } catch (err) {
                  return {
                    savedToServer: false,
                    savedToDevice: true,
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Could not sync updated blog post to live database.',
                  };
                }
              }
              return { savedToServer: false, savedToDevice: true };
            }}
            onDeleteBlogPost={(id) => {
              hadCloudBlogsRef.current = true;
              setBlogPosts((prev) => prev.filter((p) => p.id !== id));
              if (isFirebaseAdminRef.current) {
                if (isPostgresModeRef.current) {
                  void pgClientDeleteBlog(id).catch(() => {});
                } else {
                  void deleteBlogPostFromFirestore(id).catch(() => {});
                }
              }
            }}
            onClearAllBlogPosts={() => {
              hadCloudBlogsRef.current = true;
              setBlogPosts([]);
              if (isFirebaseAdminRef.current) {
                if (isPostgresModeRef.current) {
                  void pgClientClearBlogs().catch(() => {});
                } else {
                  void clearAllBlogPostsFromFirestore().catch(() => {});
                }
              }
            }}
            onViewBlogPost={(post) =>
              navigate({ name: 'blog-post', slug: post.slug })
            }
            onViewVehiclePage={handleOpenVehicleSinglePage}
            onBackToStorefront={() => navigate({ name: 'home' })}
            onUnsavedChange={setAdminUnsavedLabel}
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
        customerProfile={customerProfile}
        customerEmail={firebaseUser?.email}
        customerName={firebaseUser?.displayName}
        onChangePort={handleSelectPortManual}
        onChangeShippingMethod={setShippingMethod}
        onRemoveVehicle={(id) =>
          setInquiryList((prev) => prev.filter((item) => item.id !== id))
        }
        onClearVehicles={() => setInquiryList([])}
        onSubmitProformaQuery={handleAddPortalQuery}
        onClose={() => setIsInquiryOpen(false)}
      />

      {pendingRouteLeave && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-unsaved-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="app-unsaved-confirm-title"
                  className="font-display text-base font-bold text-slate-950"
                >
                  Leave Staff Portal?
                </h2>
                <p className="text-xs text-slate-500">
                  Unsaved changes in {pendingRouteLeave.sourceLabel}
                </p>
              </div>
            </div>
            <div className="px-5 py-4 text-xs text-slate-700 leading-relaxed">
              Are you sure you want to leave the staff portal page? Any unsaved changes in{' '}
              <strong>{pendingRouteLeave.sourceLabel}</strong> will be lost.
            </div>
            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex items-center justify-end gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setPendingRouteLeave(null)}
                className="px-4 py-2 font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Stay on Page
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingRouteLeave.nextRoute;
                  setPendingRouteLeave(null);
                  setAdminUnsavedLabel(null);
                  performNavigate(target);
                }}
                className="px-4 py-2 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
              >
                Leave &amp; Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
