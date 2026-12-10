import { Fragment, useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Heart,
  ImagePlus,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  PlusCircle,
  Search,
  ShieldCheck,
  Ship,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CAR_OPTION_CATEGORIES,
  isOptionCheckedInFeaturesList,
  STANDARD_JDM_STARTER_OPTIONS,
  toggleCarOptionInFeaturesText,
} from '../data/carOptions';
import {
  addStaffInvite,
  createEmployeeAccountWithPassword,
  deleteMediaSettingsFromFirestore,
  fetchCloudAdmins,
  fetchStaffInvites,
  fetchVehicleGallery,
  removeCloudAdmin,
  removeStaffInvite,
  saveMediaSettingsToFirestore,
  subscribeMediaSettings,
  subscribePrimaryOwnerCustomers,
  subscribePrimaryOwnerVehicleViews,
  updateCloudAdmin,
  updateStaffInvite,
  type CloudAdminRecord,
  type CloudMediaSettings,
  type StaffInviteRecord,
  type VehicleViewStatsRecord,
} from '../data/firebaseStore';
import {
  pgClientAddInvite,
  pgClientCreateEmployeeAccount,
  pgClientDeleteAdmin,
  pgClientDeleteInvite,
  pgClientDeleteMediaSettings,
  pgClientFetchAllCustomers,
  pgClientFetchMediaSettings,
  pgClientFetchVehicleViews,
  pgClientListAdmins,
  pgClientListInvites,
  pgClientSaveMediaSettings,
  pgClientUpdateAdmin,
  pgClientUpdateInvite,
} from '../data/postgresClient';
import {
  getEnvCloudinaryConfig,
  testCloudinaryPreset,
  uploadImageToCloudinary,
  type CloudinaryConfig,
} from '../utils/cloudinaryUpload';
import { compressImageFile, PersistResult } from '../data/inventoryStorage';
import { DESTINATION_PORTS } from '../data/ports';
import {
  auth,
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
  googleProvider,
  isPrimaryOwnerUser,
  PRIMARY_ADMIN_EMAIL,
  staffLoginIdToEmail,
} from '../firebase';
import {
  AuctionSheetPanelMarks,
  BlogCategory,
  BlogPost,
  BodyType,
  CustomerProfile,
  MAX_VEHICLE_GALLERY_PHOTOS,
  PortalQuery,
  PortTrackingStage,
  QueryStatus,
  QueryType,
  ShippingMethod,
  StaffRole,
  StaffUser,
  SteeringSide,
  StockLocationType,
  Vehicle,
  VehicleAuctionSheet,
} from '../types/vehicle';
import { formatPortArrivalDate, PORT_TRACKING_STEPS } from '../utils/portSchedule';
import {
  findMatchingExistingVehicle,
  getNextUniqueStockNo,
  sanitizeVehicleDocId,
} from '../utils/vehicleDedupe';
import { VehicleInformationSheetDocument } from './AuctionSheetView';
import { WordPressBlogEditor } from './WordPressBlogEditor';
import {
  htmlToPlainText,
  legacyMarkdownToHtml,
  sanitizeRichHtml,
} from '../utils/richHtml';
import {
  AUCTION_GRADE_OPTIONS,
  CONDITION_SUBGRADE_OPTIONS,
  normalizeBodyType,
  normalizeMakeName,
  normalizeMultilinePlainText,
  normalizePlainText,
} from '../utils/textNormalize';

function handleCleanPaste(
  e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  applyValue: (nextVal: string) => void,
  options?: { multiline?: boolean; uppercase?: boolean }
): void {
  const pastedRaw = e.clipboardData?.getData('text/plain');
  if (typeof pastedRaw !== 'string') return;
  const cleaned = options?.multiline
    ? normalizeMultilinePlainText(pastedRaw)
    : normalizePlainText(pastedRaw);
  const formatted = options?.uppercase ? cleaned.toUpperCase() : cleaned;
  if (formatted !== pastedRaw) {
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextVal = el.value.slice(0, start) + formatted + el.value.slice(end);
    applyValue(nextVal);
    requestAnimationFrame(() => {
      const caret = start + formatted.length;
      try {
        el.setSelectionRange(caret, caret);
      } catch {
        // Ignore on unsupported input types
      }
    });
  }
}

interface AdminPortalPageProps {
  initialTab?:
    | 'queries'
    | 'add-car'
    | 'inventory'
    | 'blog-posts'
    | 'customers'
    | 'users';
  editVehicleId?: string;
  editBlogPostId?: string;
  onClearRouteEdit?: () => void;
  vehicles: Vehicle[];
  queries: PortalQuery[];
  blogPosts: BlogPost[];
  firebaseUser: User | null;
  firebaseAuthReady: boolean;
  isFirebaseAdmin: boolean;
  isSuperAdmin: boolean;
  isPrimaryOwner: boolean;
  isPostgresMode?: boolean;
  cloudDuplicateCount?: number;
  currentUser: StaffUser | null;
  onPurgeDuplicateCloudDocs?: () => Promise<{ deletedCount: number; error?: string }>;
  onAddVehicle: (vehicle: Vehicle) => Promise<PersistResult> | PersistResult;
  onUpdateVehicle: (
    vehicle: Vehicle,
    options?: { metadataOnly?: boolean }
  ) => Promise<PersistResult> | PersistResult;
  onDeleteVehicle: (vehicleId: string) => Promise<PersistResult> | PersistResult;
  onBulkDeleteVehicles: (vehicleIds: string[]) => Promise<PersistResult> | PersistResult;
  onClearAllVehicles: () => Promise<PersistResult> | PersistResult;
  onUpdateQueryStatus: (queryId: string, status: QueryStatus, adminNote?: string) => void;
  onDeleteQuery: (queryId: string) => void;
  onClearAllQueries: () => void;
  onAddBlogPost: (post: BlogPost) => Promise<PersistResult> | PersistResult | void;
  onUpdateBlogPost: (post: BlogPost) => Promise<PersistResult> | PersistResult | void;
  onDeleteBlogPost: (postId: string) => void;
  onClearAllBlogPosts: () => void;
  onViewBlogPost: (post: BlogPost) => void;
  onViewVehiclePage: (vehicle: Vehicle) => void;
  onBackToStorefront: () => void;
  onUnsavedChange?: (dirtyLabel: string | null) => void;
}

const DEFAULT_FALLBACK_VEHICLE_IMAGE =
  '/src/assets/images/car_land_cruiser_prado_1795543166418.jpg';

const DEFAULT_BLOG_HTML =
  '<h2>Export Key Points</h2><p>Write your detailed export guide here.</p><ul><li>Verified auction sheet &amp; MLIT odometer check</li><li>Direct Ro-Ro or 20ft container booking from Yokohama</li></ul>';

export function AdminPortalPage({
  initialTab = 'queries',
  editVehicleId,
  editBlogPostId,
  onClearRouteEdit,
  vehicles,
  queries,
  blogPosts,
  firebaseUser,
  firebaseAuthReady,
  isFirebaseAdmin,
  isSuperAdmin,
  isPrimaryOwner,
  isPostgresMode = false,
  cloudDuplicateCount = 0,
  currentUser,
  onPurgeDuplicateCloudDocs,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onBulkDeleteVehicles,
  onClearAllVehicles,
  onUpdateQueryStatus,
  onDeleteQuery,
  onClearAllQueries,
  onAddBlogPost,
  onUpdateBlogPost,
  onDeleteBlogPost,
  onClearAllBlogPosts,
  onViewBlogPost,
  onViewVehiclePage,
  onBackToStorefront,
  onUnsavedChange,
}: AdminPortalPageProps) {
  const [activeTab, setActiveTab] = useState<
    'queries' | 'add-car' | 'inventory' | 'blog-posts' | 'customers' | 'users'
  >(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Firebase Auth & Employee Login State
  const [staffLoginId, setStaffLoginId] = useState('');
  const [staffLoginPassword, setStaffLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNeedsEmailSetup, setAuthNeedsEmailSetup] = useState(false);
  const [authUnauthorizedDomain, setAuthUnauthorizedDomain] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const canManageUsers = isPrimaryOwner && isPrimaryOwnerUser(firebaseUser);

  // Cloud Staff Registry & Employee Account Creation State (Primary Owner only)
  const [cloudAdmins, setCloudAdmins] = useState<CloudAdminRecord[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInviteRecord[]>([]);
  const [userProvisionMode, setUserProvisionMode] = useState<'gmail' | 'username'>('gmail');
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserDesk, setNewUserDesk] = useState('Yokohama Export Desk');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<StaffRole>('Export Coordinator');
  const [creatingEmployee, setCreatingEmployee] = useState(false);
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);
  const [editingStaffTarget, setEditingStaffTarget] = useState<{
    kind: 'invite' | 'admin';
    id: string;
    loginLabel: string;
    fullName: string;
    role: StaffRole;
    portDesk: string;
  } | null>(null);
  const [savingStaffEdit, setSavingStaffEdit] = useState(false);
  const [createdEmployeeCard, setCreatedEmployeeCard] = useState<{
    mode: 'gmail' | 'username';
    fullName: string;
    loginId: string;
    password?: string;
    role: StaffRole;
    portDesk: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);

  // Inventory Stock Filter (Japan Yard vs Port Balance)
  const [invLocationFilter, setInvLocationFilter] = useState<
    'all' | 'japan-yard' | 'port-balance'
  >('all');
  const [invSortByViews, setInvSortByViews] = useState<'default' | 'views-desc'>('default');
  const [vehicleViewsMap, setVehicleViewsMap] = useState<
    Record<string, VehicleViewStatsRecord>
  >({});

  // Customer Login Registry & Buyer CRM (STRICTLY Primary Owner: prosigtechnologies@gmail.com)
  const [customersList, setCustomersList] = useState<CustomerProfile[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSegment, setCustomerSegment] = useState<
    'all' | 'with-inquiries' | 'with-favorites' | 'repeat-logins' | 'incomplete'
  >('all');
  const [customerSort, setCustomerSort] = useState<
    'latest-login' | 'most-logins' | 'most-favorites' | 'name-asc'
  >('latest-login');
  const [expandedCustomerUid, setExpandedCustomerUid] = useState<string | null>(null);

  // WordPress-Style Blog CMS State
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogSlug, setBlogSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [blogCategory, setBlogCategory] = useState<BlogCategory>('Buying Guides');
  const [blogAuthor, setBlogAuthor] = useState('Pjs Venture Export Desk · Yokohama');
  const [blogExcerpt, setBlogExcerpt] = useState('');
  const [blogContent, setBlogContent] = useState(DEFAULT_BLOG_HTML);
  const [blogEditorResetKey, setBlogEditorResetKey] = useState(0);
  const [blogCoverImage, setBlogCoverImage] = useState(
    '/src/assets/images/hero_yokohama_port_1795543166709.jpg'
  );
  const [blogCoverUrlInput, setBlogCoverUrlInput] = useState('');
  const [blogTagsText, setBlogTagsText] = useState('Japan Export, Port Balance, VIN Check');
  const [blogStatus, setBlogStatus] = useState<'Published' | 'Draft'>('Published');
  const [blogPublishedAt, setBlogPublishedAt] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [blogReadMinutes, setBlogReadMinutes] = useState(4);
  const [blogNotice, setBlogNotice] = useState<string | null>(null);
  const [blogError, setBlogError] = useState<string | null>(null);
  const [isSavingBlog, setIsSavingBlog] = useState(false);
  const [blogSearch, setBlogSearch] = useState('');

  // Queries Inbox State
  const [queryFilterType, setQueryFilterType] = useState<'All' | QueryType>('All');
  const [queryFilterStatus, setQueryFilterStatus] = useState<'All' | QueryStatus>('All');
  const [querySearch, setQuerySearch] = useState('');
  const [selectedQueryId, setSelectedQueryId] = useState<string | null>(
    queries[0]?.id ?? null
  );
  const [noteDraft, setNoteDraft] = useState('');

  // Inventory Search State
  const [invSearch, setInvSearch] = useState('');

  // Add / Edit Car Form State
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [make, setMake] = useState('Toyota');
  const [model, setModel] = useState('');
  const [stockNo, setStockNo] = useState(() => getNextUniqueStockNo(vehicles));
  const [year, setYear] = useState(2022);
  const [bodyType, setBodyType] = useState<Exclude<BodyType, 'All'>>('SUV');
  const [chassisCode, setChassisCode] = useState('');

  useEffect(() => {
    if (editingVehicleId) return;
    if (vehicles.some((v) => v.stockNo === stockNo) && !model.trim() && !chassisCode.trim()) {
      setStockNo(getNextUniqueStockNo(vehicles));
    }
  }, [vehicles, editingVehicleId, stockNo, model, chassisCode]);
  const [engineCc, setEngineCc] = useState(1998);
  const [fuel, setFuel] = useState<Vehicle['fuel']>('Gasoline');
  const [transmission, setTransmission] = useState<Vehicle['transmission']>('Automatic');
  const [drive, setDrive] = useState<Vehicle['drive']>('4WD');
  const [steering, setSteering] = useState<SteeringSide>('RHD');
  const [mileageKm, setMileageKm] = useState(28000);
  const [color, setColor] = useState('');
  const [seats, setSeats] = useState(5);
  const [doors, setDoors] = useState(5);
  const [auctionGrade, setAuctionGrade] = useState('4.5');
  const [exteriorGrade, setExteriorGrade] = useState('A');
  const [interiorGrade, setInteriorGrade] = useState('A');
  const [yardPort, setYardPort] = useState<Vehicle['yardPort']>('Yokohama');
  const [fobUsd, setFobUsd] = useState(21500);
  const [stockLocation, setStockLocation] = useState<StockLocationType>('Japan Yard');
  const [yardAvailability, setYardAvailability] = useState<'Ready to Ship' | 'New Arrival'>('New Arrival');
  const [portBalancePort, setPortBalancePort] = useState('Mombasa');
  const [portArrivalDate, setPortArrivalDate] = useState('');
  const [vesselName, setVesselName] = useState('');
  const [trackingStage, setTrackingStage] = useState<PortTrackingStage>('In Transit');
  const [portShippingMethod, setPortShippingMethod] = useState<ShippingMethod>('Ro-Ro Vessel');
  const [depositUsd, setDepositUsd] = useState(5000);
  const [portBalanceUsd, setPortBalanceUsd] = useState(18500);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [photosDirty, setPhotosDirty] = useState(false);
  const photosDirtyRef = useRef(false);
  const [isLoadingEditGallery, setIsLoadingEditGallery] = useState(false);
  const [editGalleryWarning, setEditGalleryWarning] = useState<string | null>(null);
  const editSessionTokenRef = useRef(0);
  const [urlInput, setUrlInput] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const envCloudinaryConfig = getEnvCloudinaryConfig();
  const [cloudMediaConfig, setCloudMediaConfig] = useState<CloudMediaSettings | null>(null);
  const activeCloudinaryConfig: CloudinaryConfig | null = cloudMediaConfig
    ? { ...cloudMediaConfig, source: 'firestore' }
    : envCloudinaryConfig;
  const [showCloudinarySetup, setShowCloudinarySetup] = useState(false);
  const [cloudinaryCloudInput, setCloudinaryCloudInput] = useState(
    () => envCloudinaryConfig?.cloudName || ''
  );
  const [cloudinaryPresetInput, setCloudinaryPresetInput] = useState(
    () => envCloudinaryConfig?.uploadPreset || ''
  );
  const [savingCloudinary, setSavingCloudinary] = useState(false);
  const [cloudinaryNotice, setCloudinaryNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [migratingBase64, setMigratingBase64] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState<string | null>(null);
  const [featuresText, setFeaturesText] = useState(
    STANDARD_JDM_STARTER_OPTIONS.join(', ')
  );
  const [inspectorNote, setInspectorNote] = useState(
    'Verified auction sheet and clean undercarriage. Ready for Ro-Ro or container loading.'
  );
  // Auction Sheet Generator State
  const [trim, setTrim] = useState('');
  const [sheetEnabled, setSheetEnabled] = useState(true);
  const [sheetModelType, setSheetModelType] = useState('');
  const [sheetColorNo, setSheetColorNo] = useState('');
  const [sheetInteriorColor, setSheetInteriorColor] = useState('Black');
  const [sheetAirconCode, setSheetAirconCode] = useState('AAC');
  const [sheetMeterNote, setSheetMeterNote] = useState('OK');
  const [sheetHistory, setSheetHistory] = useState('Private');
  const [sheetSyaken, setSheetSyaken] = useState('');
  const [sheetRecycleFee, setSheetRecycleFee] = useState('');
  const [sheetLengthCm, setSheetLengthCm] = useState('');
  const [sheetWidthCm, setSheetWidthCm] = useState('');
  const [sheetHeightCm, setSheetHeightCm] = useState('');
  const [sheetComments, setSheetComments] = useState('');
  const [sheetPanelMarks, setSheetPanelMarks] = useState<AuctionSheetPanelMarks>({});
  const [showSheetLivePreview, setShowSheetLivePreview] = useState(false);

  const [addedBanner, setAddedBanner] = useState<Vehicle | null>(null);
  const [saveToast, setSaveToast] = useState<Vehicle | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);
  const [vehicleSaveError, setVehicleSaveError] = useState<string | null>(null);
  const [duplicateMatchVehicle, setDuplicateMatchVehicle] = useState<Vehicle | null>(null);
  const [isPurgingDuplicates, setIsPurgingDuplicates] = useState(false);
  const [selectedVehicleIds, setSelectedVehicleIds] = useState<string[]>([]);
  const [brokenThumbIds, setBrokenThumbIds] = useState<Record<string, boolean>>({});

  // Unified "Are you sure?" delete confirmation modal state
  const [pendingDeleteConfirm, setPendingDeleteConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [isExecutingDelete, setIsExecutingDelete] = useState(false);

  // Unsaved-changes guard across all form tabs & navigation actions
  const [carBaseline, setCarBaseline] = useState('');
  const syncCarBaselineRef = useRef(true);
  const [carBaselineVersion, setCarBaselineVersion] = useState(0);

  const [blogBaseline, setBlogBaseline] = useState('');
  const syncBlogBaselineRef = useRef(true);
  const [blogBaselineVersion, setBlogBaselineVersion] = useState(0);

  const [pendingLeaveConfirm, setPendingLeaveConfirm] = useState<{
    sourceLabel: string;
    destinationLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const currentCarSnapshot = JSON.stringify({
    editingVehicleId,
    make,
    model,
    trim,
    year,
    bodyType,
    chassisCode,
    engineCc,
    fuel,
    transmission,
    drive,
    steering,
    mileageKm,
    color,
    seats,
    doors,
    auctionGrade,
    exteriorGrade,
    interiorGrade,
    yardPort,
    fobUsd,
    stockLocation,
    yardAvailability,
    portBalancePort,
    portArrivalDate,
    vesselName,
    trackingStage,
    portShippingMethod,
    depositUsd,
    portBalanceUsd,
    photosDirty,
    featuresText,
    inspectorNote,
    sheetEnabled,
    sheetModelType,
    sheetColorNo,
    sheetInteriorColor,
    sheetAirconCode,
    sheetMeterNote,
    sheetHistory,
    sheetSyaken,
    sheetRecycleFee,
    sheetLengthCm,
    sheetWidthCm,
    sheetHeightCm,
    sheetComments,
    sheetPanelMarks,
  });

  const currentBlogSnapshot = JSON.stringify({
    editingPostId,
    blogTitle,
    blogSlug,
    blogCategory,
    blogAuthor,
    blogExcerpt,
    blogContent,
    blogCoverImage,
    blogTagsText,
    blogStatus,
    blogReadMinutes,
  });

  useEffect(() => {
    if (syncCarBaselineRef.current) {
      setCarBaseline(currentCarSnapshot);
      syncCarBaselineRef.current = false;
    }
  }, [currentCarSnapshot, carBaselineVersion]);

  useEffect(() => {
    if (syncBlogBaselineRef.current) {
      setBlogBaseline(currentBlogSnapshot);
      syncBlogBaselineRef.current = false;
    }
  }, [currentBlogSnapshot, blogBaselineVersion]);

  const isCarTabDirty =
    !syncCarBaselineRef.current &&
    carBaseline !== '' &&
    currentCarSnapshot !== carBaseline;

  const isBlogTabDirty =
    !syncBlogBaselineRef.current &&
    blogBaseline !== '' &&
    currentBlogSnapshot !== blogBaseline;

  const isUserTabDirty =
    editingStaffTarget !== null ||
    newUserName.trim() !== '' ||
    newUserUsername.trim() !== '' ||
    newUserEmail.trim() !== '' ||
    newUserPassword.trim() !== '';

  const currentTabUnsavedLabel =
    activeTab === 'add-car' && isCarTabDirty
      ? editingVehicleId
        ? 'Edit Vehicle'
        : 'Add New Car'
      : activeTab === 'blog-posts' && isBlogTabDirty
        ? editingPostId
          ? 'Edit Blog Post'
          : 'Add New Blog Post'
        : activeTab === 'users' && isUserTabDirty
          ? 'User Details'
          : null;

  useEffect(() => {
    onUnsavedChange?.(currentTabUnsavedLabel);
  }, [currentTabUnsavedLabel, onUnsavedChange]);

  useEffect(() => {
    return () => {
      onUnsavedChange?.(null);
    };
  }, [onUnsavedChange]);

  useEffect(() => {
    if (!currentTabUnsavedLabel) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [currentTabUnsavedLabel]);

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setCloudMediaConfig(null);
      return;
    }
    if (isPostgresMode) {
      let cancelled = false;
      pgClientFetchMediaSettings()
        .then((cfg) => {
          if (cancelled) return;
          setCloudMediaConfig(cfg);
          if (cfg) {
            setCloudinaryCloudInput(cfg.cloudName);
            setCloudinaryPresetInput(cfg.uploadPreset);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
    return subscribeMediaSettings((cfg) => {
      setCloudMediaConfig(cfg);
      if (cfg) {
        setCloudinaryCloudInput(cfg.cloudName);
        setCloudinaryPresetInput(cfg.uploadPreset);
      }
    });
  }, [isFirebaseAdmin, isPostgresMode]);

  useEffect(() => {
    if (!saveToast) return;
    const timer = window.setTimeout(() => setSaveToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [saveToast]);

  useEffect(() => {
    if (!actionToast) return;
    const timer = window.setTimeout(() => setActionToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [actionToast]);

  useEffect(() => {
    if (!editVehicleId || !isFirebaseAdmin) return;
    const target = vehicles.find((v) => v.id === editVehicleId);
    if (target) {
      startEditVehicle(target);
      onClearRouteEdit?.();
    }
  }, [editVehicleId, vehicles, isFirebaseAdmin]);

  useEffect(() => {
    if (!editBlogPostId || !isFirebaseAdmin) return;
    const target = blogPosts.find((p) => p.id === editBlogPostId);
    if (target) {
      setActiveTab('blog-posts');
      startEditBlogPost(target);
      onClearRouteEdit?.();
    }
  }, [editBlogPostId, blogPosts, isFirebaseAdmin]);

  const filteredQueries = queries.filter((q) => {
    if (queryFilterType !== 'All' && q.type !== queryFilterType) return false;
    if (queryFilterStatus !== 'All' && q.status !== queryFilterStatus) return false;
    if (querySearch.trim()) {
      const s = querySearch.toLowerCase();
      const hay = `${q.referenceId} ${q.buyerName} ${q.companyName} ${q.email} ${q.subject} ${q.destinationPort}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  });

  const selectedQuery =
    filteredQueries.find((q) => q.id === selectedQueryId) ||
    queries.find((q) => q.id === selectedQueryId) ||
    filteredQueries[0] ||
    null;

  useEffect(() => {
    if (!isFirebaseAdmin || !canManageUsers) {
      setCloudAdmins([]);
      setStaffInvites([]);
      setEditingStaffTarget(null);
      return;
    }
    let cancelled = false;
    Promise.all([
      isPostgresMode ? pgClientListAdmins() : fetchCloudAdmins(),
      isPostgresMode ? pgClientListInvites() : fetchStaffInvites(),
    ])
      .then(([adminsList, invitesList]) => {
        if (!cancelled) {
          setCloudAdmins(adminsList);
          setStaffInvites(invitesList);
        }
      })
      .catch(() => {
        // Primary owner remains active even if registries are empty
      });
    return () => {
      cancelled = true;
    };
  }, [isFirebaseAdmin, canManageUsers, isPostgresMode]);

  // WooCommerce-style Per-Vehicle Visitor View Analytics (STRICTLY Primary Owner: prosigtechnologies@gmail.com)
  useEffect(() => {
    if (!isFirebaseAdmin || !canManageUsers) {
      setVehicleViewsMap({});
      setInvSortByViews('default');
      return;
    }
    if (isPostgresMode) {
      let cancelled = false;
      const loadPgViews = () => {
        pgClientFetchVehicleViews()
          .then((views) => {
            if (!cancelled) {
              setVehicleViewsMap(views);
            }
          })
          .catch(() => {});
      };
      loadPgViews();
      const timer = window.setInterval(loadPgViews, 20000);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
      };
    }
    return subscribePrimaryOwnerVehicleViews(
      (views) => {
        setVehicleViewsMap(views);
      },
      () => {}
    );
  }, [isFirebaseAdmin, canManageUsers, isPostgresMode]);

  // Guard: Non-owner staff cannot view the Customer Logins tab even via direct URL
  useEffect(() => {
    if (activeTab === 'customers' && !canManageUsers) {
      setActiveTab('queries');
    }
  }, [activeTab, canManageUsers]);

  // Customer Portal Logins & Profiles Subscription (STRICTLY Primary Owner: prosigtechnologies@gmail.com)
  useEffect(() => {
    if (!isFirebaseAdmin || !canManageUsers) {
      setCustomersList([]);
      setCustomersLoading(false);
      setExpandedCustomerUid(null);
      return;
    }

    setCustomersLoading(true);
    if (isPostgresMode) {
      let cancelled = false;
      const loadPgCustomers = () => {
        pgClientFetchAllCustomers()
          .then((list) => {
            if (!cancelled) {
              setCustomersList(list);
              setCustomersLoading(false);
            }
          })
          .catch(() => {
            if (!cancelled) setCustomersLoading(false);
          });
      };
      loadPgCustomers();
      const timer = window.setInterval(loadPgCustomers, 30000);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
      };
    }

    return subscribePrimaryOwnerCustomers(
      (list) => {
        setCustomersList(list);
        setCustomersLoading(false);
      },
      () => {
        setCustomersLoading(false);
      }
    );
  }, [isFirebaseAdmin, canManageUsers, isPostgresMode]);

  const handleEmployeePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!staffLoginId.trim() || !staffLoginPassword) return;
    setAuthError(null);
    setAuthNeedsEmailSetup(false);
    setAuthUnauthorizedDomain(null);
    setAuthSubmitting(true);
    try {
      const loginEmail = staffLoginIdToEmail(staffLoginId);
      await signInWithEmailAndPassword(auth, loginEmail, staffLoginPassword);
      setStaffLoginPassword('');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found'
      ) {
        setAuthNeedsEmailSetup(true);
        setAuthError(
          'Username/Password login is not turned on yet in Firebase Console. If your employee has a Gmail account, sign in with Google below as Store Owner first and authorize their Gmail in User Details — or enable Email/Password once in Firebase Console.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('Invalid Staff Username or Password.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to sign in with staff credentials.'
        );
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNeedsEmailSetup(false);
    setAuthUnauthorizedDomain(null);
    setAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host =
          typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthUnauthorizedDomain(host);
        setAuthError(
          `This domain (${host}) is not yet listed under Firebase Authentication Authorized Domains.`
        );
      } else {
        const msg =
          err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.';
        setAuthError(msg);
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors
    }
    setCloudAdmins([]);
    setStaffInvites([]);
    setCreatedEmployeeCard(null);
  };

  const handleCreateEmployeeWithPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageUsers || creatingEmployee) return;
    setUserError(null);
    setUserNotice(null);
    setNeedsEmailProviderSetup(false);
    setCreatingEmployee(true);
    try {
      const created = isPostgresMode
        ? await pgClientCreateEmployeeAccount({
            fullName: newUserName,
            username: newUserUsername,
            password: newUserPassword,
            role: newUserRole,
            portDesk: newUserDesk,
          })
        : await createEmployeeAccountWithPassword({
            fullName: newUserName,
            username: newUserUsername,
            password: newUserPassword,
            role: newUserRole,
            portDesk: newUserDesk,
          });
      const updated = isPostgresMode
        ? await pgClientListAdmins()
        : await fetchCloudAdmins();
      setCloudAdmins(updated);
      setCreatedEmployeeCard({
        mode: 'username',
        fullName: created.fullName,
        loginId: created.username || newUserUsername.trim().toLowerCase(),
        password: newUserPassword,
        role: created.role,
        portDesk: created.portDesk || newUserDesk,
      });
      setUserNotice(
        `Created standalone employee login "${created.username}" for ${created.fullName}.`
      );
      setNewUserName('');
      setNewUserUsername('');
      setNewUserPassword('');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found'
      ) {
        setNeedsEmailProviderSetup(true);
        setUserError(
          'To create Username + Password employee accounts, enable "Email/Password" once in Firebase Authentication -> Sign-in method, or switch to the "Employee Own Gmail (Instant)" tab.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setUserError(
          'That Staff Username already exists. Choose a different username (e.g. ali.desk2).'
        );
      } else {
        setUserError(
          err instanceof Error ? err.message : 'Failed to create employee account.'
        );
      }
    } finally {
      setCreatingEmployee(false);
    }
  };

  const handleAuthorizeEmployeeEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageUsers || creatingEmployee) return;
    setUserError(null);
    setUserNotice(null);
    setNeedsEmailProviderSetup(false);
    setCreatingEmployee(true);
    try {
      const created = isPostgresMode
        ? await pgClientAddInvite({
            email: newUserEmail,
            fullName: newUserName,
            role: newUserRole,
            portDesk: newUserDesk,
          })
        : await addStaffInvite({
            email: newUserEmail,
            fullName: newUserName,
            role: newUserRole,
            portDesk: newUserDesk,
          });
      const updatedInvites = isPostgresMode
        ? await pgClientListInvites()
        : await fetchStaffInvites();
      setStaffInvites(updatedInvites);
      setCreatedEmployeeCard({
        mode: 'gmail',
        fullName: created.fullName,
        loginId: created.email,
        role: created.role,
        portDesk: created.portDesk || newUserDesk,
      });
      setUserNotice(
        `Authorized ${created.fullName} (${created.email}). They can now click "Sign in with Google" using their own Gmail.`
      );
      setNewUserName('');
      setNewUserEmail('');
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Failed to authorize employee Gmail.'
      );
    } finally {
      setCreatingEmployee(false);
    }
  };

  const handleSaveEditStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageUsers || !editingStaffTarget || savingStaffEdit) return;
    setUserError(null);
    setUserNotice(null);
    setSavingStaffEdit(true);
    try {
      if (editingStaffTarget.kind === 'invite') {
        if (isPostgresMode) {
          await pgClientUpdateInvite(editingStaffTarget.id, {
            fullName: editingStaffTarget.fullName,
            role: editingStaffTarget.role,
            portDesk: editingStaffTarget.portDesk,
          });
        } else {
          await updateStaffInvite(editingStaffTarget.id, {
            fullName: editingStaffTarget.fullName,
            role: editingStaffTarget.role,
            portDesk: editingStaffTarget.portDesk,
          });
        }
        setStaffInvites((prev) =>
          prev.map((inv) =>
            inv.id === editingStaffTarget.id
              ? {
                  ...inv,
                  fullName: editingStaffTarget.fullName.trim(),
                  role: editingStaffTarget.role,
                  portDesk: editingStaffTarget.portDesk.trim() || 'Yokohama Export Desk',
                }
              : inv
          )
        );
      } else {
        if (isPostgresMode) {
          await pgClientUpdateAdmin(editingStaffTarget.id, {
            fullName: editingStaffTarget.fullName,
            role: editingStaffTarget.role,
            portDesk: editingStaffTarget.portDesk,
          });
        } else {
          await updateCloudAdmin(editingStaffTarget.id, {
            fullName: editingStaffTarget.fullName,
            role: editingStaffTarget.role,
            portDesk: editingStaffTarget.portDesk,
          });
        }
        setCloudAdmins((prev) =>
          prev.map((u) =>
            u.uid === editingStaffTarget.id
              ? {
                  ...u,
                  fullName: editingStaffTarget.fullName.trim(),
                  role: editingStaffTarget.role,
                  portDesk: editingStaffTarget.portDesk.trim() || 'Yokohama Export Desk',
                }
              : u
          )
        );
      }
      setUserNotice(`Updated staff access for ${editingStaffTarget.fullName.trim()}.`);
      setEditingStaffTarget(null);
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Could not update employee account.'
      );
    } finally {
      setSavingStaffEdit(false);
    }
  };

  const handleDeleteCloudAdmin = async (adminUid: string) => {
    if (!canManageUsers || adminUid === firebaseUser?.uid) return;
    setUserError(null);
    try {
      if (isPostgresMode) {
        await pgClientDeleteAdmin(adminUid);
      } else {
        await removeCloudAdmin(adminUid);
      }
      setCloudAdmins((prev) => prev.filter((u) => u.uid !== adminUid));
      if (editingStaffTarget?.id === adminUid) setEditingStaffTarget(null);
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Could not remove employee access.'
      );
    }
  };

  const handleDeleteStaffInvite = async (inviteId: string) => {
    if (!canManageUsers) return;
    setUserError(null);
    try {
      if (isPostgresMode) {
        await pgClientDeleteInvite(inviteId);
      } else {
        await removeStaffInvite(inviteId);
      }
      setStaffInvites((prev) => prev.filter((i) => i.id !== inviteId));
      if (editingStaffTarget?.id === inviteId) setEditingStaffTarget(null);
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Could not revoke employee invitation.'
      );
    }
  };

  const filteredInventory = vehicles.filter((v) => {
    const isPb =
      v.availability === 'Port Balance' ||
      (v.stockLocation !== undefined && v.stockLocation !== 'Japan Yard');
    if (invLocationFilter === 'port-balance' && !isPb) return false;
    if (invLocationFilter === 'japan-yard' && isPb) return false;
    if (!invSearch.trim()) return true;
    const s = invSearch.toLowerCase();
    return `${v.stockNo} ${v.make} ${v.model} ${v.chassisCode} ${v.yardPort} ${v.portBalancePort || ''} ${v.portArrivalDate || ''} ${v.vesselName || ''} ${v.trackingStage || ''}`
      .toLowerCase()
      .includes(s);
  });

  const getVehicleViewCount = (vehicleId: string): number => {
    if (!canManageUsers) return 0;
    return vehicleViewsMap[vehicleId]?.viewCount || 0;
  };

  const displayedInventory =
    canManageUsers && invSortByViews === 'views-desc'
      ? [...filteredInventory].sort(
          (a, b) => getVehicleViewCount(b.id) - getVehicleViewCount(a.id)
        )
      : filteredInventory;

  let totalStockViews = 0;
  let viewedVehiclesCount = 0;
  let mostViewedVehicle: Vehicle | null = null;
  let mostViewedCount = 0;
  if (canManageUsers) {
    for (const item of vehicles) {
      const count = vehicleViewsMap[item.id]?.viewCount || 0;
      totalStockViews += count;
      if (count > 0) viewedVehiclesCount += 1;
      if (count > mostViewedCount) {
        mostViewedCount = count;
        mostViewedVehicle = item;
      }
    }
  }

  const handleSaveCloudinarySettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageUsers || savingCloudinary) return;
    setCloudinaryNotice(null);
    setSavingCloudinary(true);
    try {
      const check = await testCloudinaryPreset(
        cloudinaryCloudInput,
        cloudinaryPresetInput
      );
      if (!check.ok) {
        setCloudinaryNotice({
          type: 'err',
          text: check.error || 'Could not verify Cloudinary upload preset.',
        });
        return;
      }
      const nextSettings: CloudMediaSettings = {
        provider: 'cloudinary',
        cloudName: cloudinaryCloudInput.trim().toLowerCase(),
        uploadPreset: cloudinaryPresetInput.trim(),
      };
      if (isPostgresMode) {
        await pgClientSaveMediaSettings(nextSettings);
        setCloudMediaConfig(nextSettings);
      } else {
        await saveMediaSettingsToFirestore(nextSettings);
      }
      setCloudinaryNotice({
        type: 'ok',
        text: 'Cloudinary CDN connected & verified! Uploaded vehicle photos now save as fast HD CDN URLs.',
      });
      setShowCloudinarySetup(false);
    } catch (err) {
      setCloudinaryNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save Cloudinary settings.',
      });
    } finally {
      setSavingCloudinary(false);
    }
  };

  const handleDisconnectCloudinary = async () => {
    if (!canManageUsers || savingCloudinary) return;
    setSavingCloudinary(true);
    setCloudinaryNotice(null);
    try {
      if (isPostgresMode) {
        await pgClientDeleteMediaSettings();
        setCloudMediaConfig(null);
      } else {
        await deleteMediaSettingsFromFirestore();
      }
      setCloudinaryCloudInput(envCloudinaryConfig?.cloudName || '');
      setCloudinaryPresetInput(envCloudinaryConfig?.uploadPreset || '');
      setCloudinaryNotice({
        type: 'ok',
        text: 'Disconnected custom Cloudinary preset. Reverted to built-in compact WebP storage.',
      });
    } catch (err) {
      setCloudinaryNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not remove Cloudinary config.',
      });
    } finally {
      setSavingCloudinary(false);
    }
  };

  const base64VehiclesCount = vehicles.filter(
    (v) =>
      v.imageUrl?.startsWith('data:image/') ||
      Boolean(v.galleryImages?.some((img) => img.startsWith('data:image/')))
  ).length;

  const handleMigrateBase64VehiclesToCloudinary = async () => {
    if (!activeCloudinaryConfig || migratingBase64) return;
    const targets = vehicles.filter(
      (v) =>
        v.imageUrl?.startsWith('data:image/') ||
        Boolean(v.galleryImages?.some((img) => img.startsWith('data:image/')))
    );
    if (targets.length === 0) {
      setActionToast('All vehicles are already using lightweight image URLs.');
      return;
    }
    setMigratingBase64(true);
    setCloudinaryNotice(null);
    let migrated = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        const v = targets[i];
        setMigrationProgress(
          `Migrating ${i + 1}/${targets.length}: ${v.year} ${v.make} ${v.model} (${v.stockNo})...`
        );
        let sourceGallery =
          v.galleryImages && v.galleryImages.length > 0
            ? v.galleryImages
            : v.imageUrl
              ? [v.imageUrl]
              : [];
        const cloudPhotos = await fetchVehicleGallery(v.id).catch(() => []);
        if (cloudPhotos.length > 0) {
          sourceGallery = cloudPhotos;
        }
        const uploadedUrls: string[] = [];
        for (const item of sourceGallery.slice(0, MAX_VEHICLE_GALLERY_PHOTOS)) {
          if (item.startsWith('data:image/')) {
            const url = await uploadImageToCloudinary(
              item,
              activeCloudinaryConfig,
              `pjs-ventures/vehicles/${sanitizeVehicleDocId(v.id)}`
            );
            uploadedUrls.push(url);
          } else if (item) {
            uploadedUrls.push(item);
          }
        }
        if (uploadedUrls.length > 0) {
          const res = await onUpdateVehicle(
            {
              ...v,
              imageUrl: uploadedUrls[0],
              galleryImages: uploadedUrls,
              photoCount: uploadedUrls.length,
            },
            { metadataOnly: false }
          );
          if (!res || !res.savedToServer) {
            throw new Error(res?.error || `Failed saving migrated car ${v.stockNo}`);
          }
          migrated += 1;
        }
      }
      setActionToast(
        `Converted ${migrated} vehicle(s) to Cloudinary HD URLs — legacy Base64 photo blobs removed!`
      );
      setCloudinaryNotice({
        type: 'ok',
        text: `Converted ${migrated} existing vehicle(s) to fast Cloudinary CDN URLs.`,
      });
    } catch (err) {
      setCloudinaryNotice({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Migration stopped early. Retry anytime — already converted cars are saved.',
      });
    } finally {
      setMigratingBase64(false);
      setMigrationProgress(null);
    }
  };

  const handleImageFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = MAX_VEHICLE_GALLERY_PHOTOS - galleryImages.length;
    if (remainingSlots <= 0) {
      e.target.value = '';
      setVehicleSaveError(
        `Carousel limit reached: maximum ${MAX_VEHICLE_GALLERY_PHOTOS} photos allowed per vehicle.`
      );
      return;
    }
    const allSelected = Array.from(files);
    const selectedFiles = allSelected.slice(0, remainingSlots);
    const truncated = allSelected.length > remainingSlots;
    e.target.value = '';

    setIsProcessingImages(true);
    setUploadProgressText(
      activeCloudinaryConfig
        ? `Uploading 0/${selectedFiles.length} HD photos to Cloudinary CDN...`
        : `Optimizing ${selectedFiles.length} photo(s) in WebP HD...`
    );
    setVehicleSaveError(null);
    try {
      const processedUrls: string[] = [];
      let completed = 0;

      if (activeCloudinaryConfig) {
        for (let i = 0; i < selectedFiles.length; i += 3) {
          const slice = selectedFiles.slice(i, i + 3);
          const chunk = await Promise.all(
            slice.map(async (file) => {
              const cdnUrl = await uploadImageToCloudinary(
                file,
                activeCloudinaryConfig,
                'pjs-ventures/vehicles'
              );
              completed += 1;
              setUploadProgressText(
                `Uploaded ${completed}/${selectedFiles.length} HD photos to Cloudinary CDN...`
              );
              return cdnUrl;
            })
          );
          processedUrls.push(...chunk);
        }
      } else {
        for (let i = 0; i < selectedFiles.length; i += 4) {
          const chunk = await Promise.all(
            selectedFiles.slice(i, i + 4).map((file) => compressImageFile(file))
          );
          processedUrls.push(...chunk);
        }
      }

      setGalleryImages((prev) =>
        [...prev, ...processedUrls].slice(0, MAX_VEHICLE_GALLERY_PHOTOS)
      );
      photosDirtyRef.current = true;
      setPhotosDirty(true);
      if (truncated) {
        setVehicleSaveError(
          `Added ${selectedFiles.length} photo(s). Maximum carousel limit is ${MAX_VEHICLE_GALLERY_PHOTOS} photos per vehicle.`
        );
      }
    } catch (err) {
      setVehicleSaveError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not process one or more selected photos.'
      );
    } finally {
      setIsProcessingImages(false);
      setUploadProgressText(null);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (galleryImages.length >= MAX_VEHICLE_GALLERY_PHOTOS) {
      setVehicleSaveError(
        `Carousel limit reached: maximum ${MAX_VEHICLE_GALLERY_PHOTOS} photos allowed per vehicle.`
      );
      return;
    }
    setVehicleSaveError(null);
    setGalleryImages((prev) =>
      [...prev, trimmed].slice(0, MAX_VEHICLE_GALLERY_PHOTOS)
    );
    photosDirtyRef.current = true;
    setPhotosDirty(true);
    setUrlInput('');
  };

  const handleMoveImage = (idx: number, delta: -1 | 1) => {
    setGalleryImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
    photosDirtyRef.current = true;
    setPhotosDirty(true);
  };

  const handleSetCover = (idx: number) => {
    setGalleryImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const picked = prev[idx];
      return [picked, ...prev.filter((_, i) => i !== idx)];
    });
    photosDirtyRef.current = true;
    setPhotosDirty(true);
  };

  const handleRemoveImage = (idx: number) => {
    setGalleryImages((prev) => prev.filter((_, i) => i !== idx));
    photosDirtyRef.current = true;
    setPhotosDirty(true);
    setVehicleSaveError(null);
  };

  const resetVehicleForm = () => {
    syncCarBaselineRef.current = true;
    editSessionTokenRef.current += 1;
    photosDirtyRef.current = false;
    setEditingVehicleId(null);
    setMake('Toyota');
    setModel('');
    setTrim('');
    setChassisCode('');
    setColor('');
    setPortArrivalDate('');
    setVesselName('');
    setTrackingStage('In Transit');
    setPortShippingMethod('Ro-Ro Vessel');
    setGalleryImages([]);
    setPhotosDirty(false);
    setIsLoadingEditGallery(false);
    setEditGalleryWarning(null);
    setSheetEnabled(true);
    setSheetModelType('');
    setSheetColorNo('');
    setSheetInteriorColor('Black');
    setSheetAirconCode('AAC');
    setSheetMeterNote('OK');
    setSheetHistory('Private');
    setSheetSyaken('');
    setSheetRecycleFee('');
    setSheetLengthCm('');
    setSheetWidthCm('');
    setSheetHeightCm('');
    setSheetComments('');
    setSheetPanelMarks({});
    setShowSheetLivePreview(false);
    setVehicleSaveError(null);
    setDuplicateMatchVehicle(null);
    setStockNo(getNextUniqueStockNo(vehicles));
    setCarBaselineVersion((v) => v + 1);
  };

  const startEditVehicle = (v: Vehicle) => {
    syncCarBaselineRef.current = true;
    setEditingVehicleId(v.id);
    setMake(normalizePlainText(v.make));
    setModel(normalizePlainText(v.model));
    setTrim(normalizePlainText(v.trim || ''));
    setStockNo(normalizePlainText(v.stockNo));
    setYear(v.year);
    setBodyType(normalizeBodyType(v.bodyType));
    setChassisCode(normalizePlainText(v.chassisCode));
    setEngineCc(v.engineCc);
    setFuel(v.fuel);
    setTransmission(v.transmission);
    setDrive(v.drive);
    setSteering(v.steering);
    setMileageKm(v.mileageKm);
    setColor(normalizePlainText(v.color) || 'Pearl White');
    setSeats(v.seats);
    setDoors(v.doors);
    setAuctionGrade(normalizePlainText(v.auctionGrade) || '4.5');
    setExteriorGrade(normalizePlainText(v.exteriorGrade) || 'A');
    setInteriorGrade(normalizePlainText(v.interiorGrade) || 'A');
    setYardPort(v.yardPort);
    setFobUsd(v.fobUsd);
    setStockLocation(v.stockLocation || (v.availability === 'Port Balance' ? 'Port Balance (At Port)' : 'Japan Yard'));
    setYardAvailability(v.availability === 'Ready to Ship' ? 'Ready to Ship' : 'New Arrival');
    setPortBalancePort(normalizePlainText(v.portBalancePort) || 'Mombasa');
    setPortArrivalDate(normalizePlainText(v.portArrivalDate || ''));
    setVesselName(normalizePlainText(v.vesselName || ''));
    setTrackingStage(
      v.trackingStage ||
        (v.stockLocation === 'Port Balance (At Port)' ? 'At Port' : 'In Transit')
    );
    setPortShippingMethod(v.portShippingMethod || 'Ro-Ro Vessel');
    setDepositUsd(v.depositUsd || 5000);
    setPortBalanceUsd(v.portBalanceUsd || 18500);
    setFeaturesText(
      v.features.map((f) => normalizePlainText(f)).filter(Boolean).join(', ')
    );
    setInspectorNote(normalizeMultilinePlainText(v.inspectorNote));
    const s = v.auctionSheet || {};
    setSheetEnabled(s.enabled !== false);
    setSheetModelType(normalizePlainText(s.modelType || ''));
    setSheetColorNo(normalizePlainText(s.colorNo || ''));
    setSheetInteriorColor(normalizePlainText(s.interiorColor) || 'Black');
    setSheetAirconCode(normalizePlainText(s.airconCode) || 'AAC');
    setSheetMeterNote(normalizePlainText(s.meterNote) || 'OK');
    setSheetHistory(normalizePlainText(s.history) || 'Private');
    setSheetSyaken(normalizePlainText(s.syaken || ''));
    setSheetRecycleFee(normalizePlainText(s.recycleFee || ''));
    setSheetLengthCm(typeof s.lengthCm === 'number' && s.lengthCm > 0 ? String(s.lengthCm) : '');
    setSheetWidthCm(typeof s.widthCm === 'number' && s.widthCm > 0 ? String(s.widthCm) : '');
    setSheetHeightCm(typeof s.heightCm === 'number' && s.heightCm > 0 ? String(s.heightCm) : '');
    setSheetComments(normalizeMultilinePlainText(s.comments || ''));
    setSheetPanelMarks(s.panelMarks || {});
    setShowSheetLivePreview(false);
    const initialPhotos =
      v.galleryImages && v.galleryImages.length > 0
        ? v.galleryImages.slice(0, MAX_VEHICLE_GALLERY_PHOTOS)
        : v.imageUrl
          ? [v.imageUrl]
          : [];
    const sessionToken = ++editSessionTokenRef.current;
    photosDirtyRef.current = false;
    setGalleryImages(initialPhotos);
    setPhotosDirty(false);
    setIsLoadingEditGallery(false);
    setEditGalleryWarning(null);
    setVehicleSaveError(null);
    setDuplicateMatchVehicle(null);
    setAddedBanner(null);
    setCarBaselineVersion((ver) => ver + 1);
    setActiveTab('add-car');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const expectedPhotoCount = v.photoCount ?? initialPhotos.length;
    const needsGalleryFetch =
      initialPhotos.length < expectedPhotoCount ||
      initialPhotos.some((url) => url.startsWith('data:image/') && url.length < 48000) ||
      (!v.photoCount &&
        initialPhotos.length <= 3 &&
        initialPhotos.some((url) => url.startsWith('data:image/')));

    if (needsGalleryFetch) {
      setIsLoadingEditGallery(true);
      fetchVehicleGallery(v.id)
        .then((cloudPhotos) => {
          if (editSessionTokenRef.current !== sessionToken) return;
          if (cloudPhotos.length > 0) {
            setGalleryImages((current) => {
              if (!photosDirtyRef.current) {
                return cloudPhotos.slice(0, MAX_VEHICLE_GALLERY_PHOTOS);
              }
              const initialSet = new Set(initialPhotos);
              const addedDuringLoad = current.filter((img) => !initialSet.has(img));
              return [...cloudPhotos, ...addedDuringLoad].slice(
                0,
                MAX_VEHICLE_GALLERY_PHOTOS
              );
            });
          } else if (expectedPhotoCount > initialPhotos.length) {
            setEditGalleryWarning(
              `Could not load all ${expectedPhotoCount} saved photos yet. Refresh before saving photo changes so existing photos are preserved.`
            );
          }
        })
        .catch(() => {
          if (editSessionTokenRef.current !== sessionToken) return;
          if (expectedPhotoCount > initialPhotos.length) {
            setEditGalleryWarning(
              `Network error while loading all ${expectedPhotoCount} saved photos. Re-open edit before changing photos so existing photos are not replaced.`
            );
          }
        })
        .finally(() => {
          if (editSessionTokenRef.current === sessionToken) {
            setIsLoadingEditGallery(false);
          }
        });
    }
  };

  const handleCopyAdminUrl = () => {
    const fullUrl = `${window.location.origin}/staff-portal`;
    navigator.clipboard?.writeText(fullUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const toSlug = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');

  const handleBlogTitleChange = (val: string) => {
    setBlogTitle(val);
    if (!slugManual) {
      setBlogSlug(toSlug(val));
    }
  };

  const handleBlogCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const compressed = await compressImageFile(file, 1400, 0.82);
      setBlogCoverImage(compressed);
    } catch {
      // Ignore image processing error
    }
  };

  const resetBlogEditor = () => {
    syncBlogBaselineRef.current = true;
    setEditingPostId(null);
    setBlogTitle('');
    setBlogSlug('');
    setSlugManual(false);
    setBlogCategory('Buying Guides');
    setBlogAuthor('Pjs Venture Export Desk · Yokohama');
    setBlogExcerpt('');
    setBlogContent(DEFAULT_BLOG_HTML);
    setBlogEditorResetKey((k) => k + 1);
    setBlogCoverImage('/src/assets/images/hero_yokohama_port_1795543166709.jpg');
    setBlogCoverUrlInput('');
    setBlogTagsText('Japan Export, Port Balance, VIN Check');
    setBlogStatus('Published');
    setBlogPublishedAt(new Date().toISOString().slice(0, 10));
    setBlogReadMinutes(4);
    setBlogError(null);
    setBlogBaselineVersion((v) => v + 1);
  };

  const startEditBlogPost = (post: BlogPost) => {
    syncBlogBaselineRef.current = true;
    const htmlBody = legacyMarkdownToHtml(post.content);
    setEditingPostId(post.id);
    setBlogTitle(post.title);
    setBlogSlug(post.slug);
    setSlugManual(true);
    setBlogCategory(post.category);
    setBlogAuthor(post.author);
    setBlogExcerpt(post.excerpt);
    setBlogContent(htmlBody);
    setBlogEditorResetKey((k) => k + 1);
    setBlogCoverImage(post.coverImage);
    setBlogTagsText(post.tags.join(', '));
    setBlogStatus(post.status);
    setBlogPublishedAt(post.publishedAt || new Date().toISOString().slice(0, 10));
    setBlogReadMinutes(post.readMinutes);
    setBlogNotice(null);
    setBlogError(null);
    setBlogBaselineVersion((v) => v + 1);
    setActiveTab('blog-posts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runWithUnsavedGuard = (destinationLabel: string, action: () => void) => {
    if (currentTabUnsavedLabel) {
      setPendingLeaveConfirm({
        sourceLabel: currentTabUnsavedLabel,
        destinationLabel,
        onConfirm: action,
      });
      return;
    }
    action();
  };

  const requestSwitchTab = (
    nextTab: 'queries' | 'add-car' | 'inventory' | 'blog-posts' | 'customers' | 'users',
    afterSwitch?: () => void
  ) => {
    if (nextTab === 'customers' && !canManageUsers) return;
    if (nextTab === activeTab && !afterSwitch) return;
    const labels: Record<typeof nextTab, string> = {
      queries: 'Form Queries',
      'add-car': 'Add New Car',
      inventory: 'Manage Stock',
      'blog-posts': 'Blog Posts',
      customers: 'Customer Logins',
      users: 'User Details',
    };
    runWithUnsavedGuard(labels[nextTab], () => {
      if (activeTab === 'add-car' && nextTab !== 'add-car') {
        resetVehicleForm();
      } else if (activeTab === 'blog-posts' && nextTab !== 'blog-posts') {
        resetBlogEditor();
      }
      setActiveTab(nextTab);
      afterSwitch?.();
    });
  };

  const handleBlogSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const sanitizedContent = sanitizeRichHtml(legacyMarkdownToHtml(blogContent));
    const plainBody = htmlToPlainText(sanitizedContent);
    if (!blogTitle.trim() || !plainBody || isSavingBlog) {
      if (!plainBody) {
        setBlogError('Please write your article body content before saving.');
      }
      return;
    }
    setBlogError(null);
    setIsSavingBlog(true);

    const computedSlug = toSlug(blogSlug || blogTitle) || `post-${Date.now()}`;
    const cleanExcerpt =
      blogExcerpt.trim() ||
      plainBody.slice(0, 155).trim() + (plainBody.length > 155 ? '...' : '');

    const payload: BlogPost = {
      id: editingPostId || `blog-${Date.now()}`,
      slug: computedSlug,
      title: blogTitle.trim(),
      excerpt: cleanExcerpt,
      content: sanitizedContent,
      category: blogCategory,
      author: blogAuthor.trim() || 'Pjs Venture Export Desk',
      coverImage: blogCoverImage || '/src/assets/images/hero_yokohama_port_1795543166709.jpg',
      tags: blogTagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status: blogStatus,
      publishedAt: editingPostId
        ? blogPublishedAt || new Date().toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      readMinutes: Math.max(1, Number(blogReadMinutes) || 4),
    };

    try {
      const res = editingPostId
        ? await onUpdateBlogPost(payload)
        : await onAddBlogPost(payload);
      if (res && !res.savedToServer && res.error) {
        setBlogError(`Saved locally, but cloud sync returned: ${res.error}`);
      }
      if (editingPostId) {
        setBlogNotice(`Updated post "${payload.title}" (${payload.status}).`);
      } else {
        setBlogNotice(`Published article "${payload.title}" at /blog/${payload.slug}.`);
      }
      resetBlogEditor();
    } catch {
      setBlogError('Could not save this blog post. Please try again.');
    } finally {
      setIsSavingBlog(false);
    }
  };

  const filteredBlogPosts = blogPosts.filter((p) => {
    if (!blogSearch.trim()) return true;
    const s = blogSearch.toLowerCase();
    return `${p.title} ${p.slug} ${p.category} ${p.author}`.toLowerCase().includes(s);
  });

  const handleAddCarSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !make.trim() ||
      !model.trim() ||
      !chassisCode.trim() ||
      isSavingVehicle ||
      isLoadingEditGallery
    ) {
      return;
    }

    setVehicleSaveError(null);
    setIsSavingVehicle(true);

    const isUpdating = Boolean(editingVehicleId);
    let resolvedGallery =
      galleryImages.length > 0
        ? galleryImages.slice(0, MAX_VEHICLE_GALLERY_PHOTOS)
        : [DEFAULT_FALLBACK_VEHICLE_IMAGE];

    let hasAnyNewUploads = photosDirty;

    // If Cloudinary CDN is configured and vehicle has local Base64 images, upload them to Cloudinary before saving
    if (
      activeCloudinaryConfig &&
      (!isUpdating || photosDirty) &&
      resolvedGallery.some((img) => img.startsWith('data:image/'))
    ) {
      try {
        const nextGallery: string[] = [];
        for (const item of resolvedGallery) {
          if (item.startsWith('data:image/')) {
            const url = await uploadImageToCloudinary(
              item,
              activeCloudinaryConfig,
              'pjs-ventures/vehicles'
            );
            nextGallery.push(url);
            hasAnyNewUploads = true;
          } else {
            nextGallery.push(item);
          }
        }
        resolvedGallery = nextGallery;
      } catch (err) {
        setVehicleSaveError(
          err instanceof Error
            ? err.message
            : 'Could not upload vehicle photos to Cloudinary CDN.'
        );
        setIsSavingVehicle(false);
        return;
      }
    }

    const finalGallery = resolvedGallery;

    const existingEditingVehicle = editingVehicleId
      ? vehicles.find((v) => v.id === editingVehicleId)
      : undefined;
    const cleanPanelMarks: AuctionSheetPanelMarks = {};
    (
      [
        'frontBumper',
        'hood',
        'windshield',
        'roof',
        'rearTrunk',
        'leftFront',
        'leftRear',
        'rightFront',
        'rightRear',
      ] as (keyof AuctionSheetPanelMarks)[]
    ).forEach((key) => {
      const val = normalizePlainText(sheetPanelMarks[key]);
      if (val) {
        cleanPanelMarks[key] = val.toUpperCase().slice(0, 12);
      }
    });

    const parsedLen = Number(sheetLengthCm);
    const parsedWid = Number(sheetWidthCm);
    const parsedHei = Number(sheetHeightCm);

    const cleanModelType = normalizePlainText(sheetModelType).toUpperCase();
    const cleanColorNo = normalizePlainText(sheetColorNo).toUpperCase();
    const cleanInteriorColor = normalizePlainText(sheetInteriorColor);
    const cleanAirconCode = normalizePlainText(sheetAirconCode);
    const cleanMeterNote = normalizePlainText(sheetMeterNote);
    const cleanHistory = normalizePlainText(sheetHistory);
    const cleanSyaken = normalizePlainText(sheetSyaken);
    const cleanRecycleFee = normalizePlainText(sheetRecycleFee);
    const cleanSheetComments = normalizeMultilinePlainText(sheetComments);

    const builtAuctionSheet: VehicleAuctionSheet = {
      enabled: sheetEnabled,
      ...(cleanModelType ? { modelType: cleanModelType } : {}),
      ...(cleanColorNo ? { colorNo: cleanColorNo } : {}),
      ...(cleanInteriorColor ? { interiorColor: cleanInteriorColor } : {}),
      ...(cleanAirconCode ? { airconCode: cleanAirconCode } : {}),
      ...(cleanMeterNote ? { meterNote: cleanMeterNote } : {}),
      ...(cleanHistory ? { history: cleanHistory } : {}),
      ...(cleanSyaken ? { syaken: cleanSyaken } : {}),
      ...(cleanRecycleFee ? { recycleFee: cleanRecycleFee } : {}),
      ...(Number.isFinite(parsedLen) && parsedLen > 0 ? { lengthCm: Math.round(parsedLen) } : {}),
      ...(Number.isFinite(parsedWid) && parsedWid > 0 ? { widthCm: Math.round(parsedWid) } : {}),
      ...(Number.isFinite(parsedHei) && parsedHei > 0 ? { heightCm: Math.round(parsedHei) } : {}),
      ...(cleanSheetComments ? { comments: cleanSheetComments } : {}),
      ...(Object.keys(cleanPanelMarks).length > 0 ? { panelMarks: cleanPanelMarks } : {}),
    };

    const cleanMake = normalizeMakeName(make);
    const cleanModel = normalizePlainText(model);
    const cleanTrim = normalizePlainText(trim);
    const cleanStockNo = normalizePlainText(stockNo) || getNextUniqueStockNo(vehicles);
    const cleanChassisCode = normalizePlainText(chassisCode).toUpperCase();
    const cleanColor = normalizePlainText(color) || 'Pearl White';
    const cleanPortBalancePort = normalizePlainText(portBalancePort) || 'Mombasa';
    const cleanPortArrivalDate = normalizePlainText(portArrivalDate);
    const cleanVesselName = normalizePlainText(vesselName);
    const cleanFeatures = featuresText
      .split(',')
      .map((f) => normalizePlainText(f))
      .filter(Boolean);
    const cleanInspectorNote = normalizeMultilinePlainText(inspectorNote);

    const vehiclePayload: Vehicle = {
      id: sanitizeVehicleDocId(
        editingVehicleId ||
          `pjv-${cleanMake.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`
      ),
      stockNo: cleanStockNo,
      make: cleanMake,
      model: cleanModel,
      trim: cleanTrim,
      year: Number(year),
      month: existingEditingVehicle?.month ?? 1,
      bodyType: normalizeBodyType(bodyType),
      chassisCode: cleanChassisCode,
      engineCc: Number(engineCc),
      fuel,
      transmission,
      drive,
      steering,
      mileageKm: Number(mileageKm),
      color: cleanColor,
      seats: Number(seats),
      doors: Number(doors),
      auctionGrade: normalizePlainText(auctionGrade) || '4.5',
      exteriorGrade: normalizePlainText(exteriorGrade) || 'A',
      interiorGrade: normalizePlainText(interiorGrade) || 'A',
      yardPort,
      stockLocation,
      ...(stockLocation !== 'Japan Yard'
        ? {
            portBalancePort: cleanPortBalancePort,
            ...(cleanPortArrivalDate
              ? { portArrivalDate: cleanPortArrivalDate }
              : {}),
            ...(cleanVesselName ? { vesselName: cleanVesselName } : {}),
            trackingStage,
            portShippingMethod,
            depositUsd: Number(depositUsd),
            portBalanceUsd: Number(portBalanceUsd),
          }
        : {}),
      fobUsd: Number(fobUsd),
      m3Volume: existingEditingVehicle?.m3Volume ?? 14,
      imageUrl: finalGallery[0],
      galleryImages: finalGallery,
      photoCount: finalGallery.length,
      inspectionAgency: existingEditingVehicle?.inspectionAgency ?? 'JEVIC',
      features: cleanFeatures,
      inspectorNote: cleanInspectorNote,
      availability: stockLocation === 'Japan Yard' ? yardAvailability : 'Port Balance',
      auctionSheet: builtAuctionSheet,
    };

    if (!isUpdating) {
      const existingMatch = findMatchingExistingVehicle(vehiclePayload, vehicles);
      if (existingMatch) {
        setDuplicateMatchVehicle(existingMatch);
        setVehicleSaveError(
          `Duplicate detected: ${existingMatch.year} ${existingMatch.make} ${existingMatch.model} (${existingMatch.stockNo} · ${existingMatch.chassisCode}) is already in live stock. Click "Load Existing Vehicle to Edit" below instead of creating a duplicate card.`
        );
        setIsSavingVehicle(false);
        return;
      }
    }

    setDuplicateMatchVehicle(null);
    setAddedBanner(null);

    try {
      const result = isUpdating
        ? await onUpdateVehicle(vehiclePayload, {
            metadataOnly: !hasAnyNewUploads,
          })
        : await onAddVehicle(vehiclePayload);
      if (!result || !result.savedToServer) {
        setVehicleSaveError(
          result?.error ||
            'Could not save vehicle to live cloud database. Your entered details have been preserved below — please fix the issue or try again.'
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setAddedBanner(vehiclePayload);
      setSaveToast(vehiclePayload);
      resetVehicleForm();
      setStockNo(getNextUniqueStockNo([...vehicles, vehiclePayload]));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setVehicleSaveError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save this vehicle. Please check your connection and try again.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSavingVehicle(false);
    }
  };

  const statusTextColor = (status: QueryStatus) => {
    switch (status) {
      case 'New':
        return 'text-[#B91C1C] font-semibold';
      case 'Proforma Sent':
        return 'text-amber-700 font-semibold';
      case 'Completed':
        return 'text-emerald-700 font-semibold';
    }
  };

  if (!firebaseAuthReady) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
          Verifying staff session...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !isFirebaseAdmin || !currentUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="bg-[#0F172A] text-white px-6 py-5 flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/921360378_1135723469351926_94714518016041687_n_250c0e03.jpg"
                alt="PJS Ventures logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-mono text-[11px] text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-[#B91C1C] shrink-0" aria-hidden="true" />
                <span>PJS Ventures Staff Portal · /staff-portal</span>
              </p>
              <h1 className="font-display text-lg font-bold">
                {firebaseUser && !isFirebaseAdmin
                  ? 'Account Not Authorized'
                  : 'Staff Portal Sign In'}
              </h1>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {authError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C] leading-relaxed space-y-2">
                <p className="font-semibold">{authError}</p>
                {authUnauthorizedDomain && (
                  <p className="text-slate-800">
                    Open{' '}
                    <a
                      href={FIREBASE_AUTH_SETTINGS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B91C1C] underline inline-flex items-center gap-1"
                    >
                      <span>Firebase Authorized Domains</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>{' '}
                    → click <strong>Authorized domains</strong> → <strong>Add domain</strong> → paste{' '}
                    <code className="px-1.5 py-0.5 bg-white border border-red-200 rounded font-mono text-slate-900">
                      {authUnauthorizedDomain}
                    </code>
                    .
                  </p>
                )}
                {authNeedsEmailSetup && (
                  <p className="text-slate-800">
                    To turn on Username + Password login:{' '}
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B91C1C] underline inline-flex items-center gap-1"
                    >
                      <span>Open Firebase Sign-in Providers</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>{' '}
                    → click <strong>Add new provider</strong> → enable <strong>Email/Password</strong>.
                  </p>
                )}
              </div>
            )}

            {firebaseUser && !isFirebaseAdmin ? (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 space-y-1.5">
                  <p className="font-semibold">
                    Signed in as {firebaseUser.email || firebaseUser.uid}, which is not listed as an active staff account.
                  </p>
                  <p className="text-amber-900">
                    Ask the Store Owner to authorize your email ({firebaseUser.email || firebaseUser.uid}) inside User Details, or sign in with an assigned Staff Username &amp; Password.
                  </p>
                </div>

                <div className="p-3 bg-[#F8F9FA] border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-slate-500">Your Account Identifier</span>
                    <span className="font-mono font-semibold text-slate-900 truncate block">
                      {firebaseUser.email || firebaseUser.uid}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(firebaseUser.email || firebaseUser.uid);
                      setCopiedUid(true);
                      setTimeout(() => setCopiedUid(false), 2000);
                    }}
                    className="px-2.5 py-1.5 font-semibold bg-white border border-slate-300 hover:bg-slate-50 rounded text-slate-800 shrink-0 cursor-pointer"
                  >
                    {copiedUid ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onBackToStorefront}
                    className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Back to Storefront
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-4 py-2.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                  >
                    Sign Out &amp; Try Another Account
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Primary Google Sign-In for Store Owner OR Authorized Employee Gmail */}
                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-xl space-y-2.5 text-xs">
                  <p className="font-semibold text-slate-900">
                    Store Owner or Authorized Employee Gmail
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    Sign in directly with your own Google account — employees only access the export portal, never the owner&apos;s personal Gmail.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={authSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                    <span>
                      {authSubmitting ? 'Connecting...' : 'Sign in with Google'}
                    </span>
                  </button>
                </div>

                {/* Divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Or Staff Username &amp; Password
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <form onSubmit={handleEmployeePasswordLogin} className="space-y-3.5 text-xs">
                  <div>
                    <label htmlFor="staff-login-id" className="block font-semibold text-slate-700 mb-1">
                      Employee Username / Staff ID *
                    </label>
                    <input
                      id="staff-login-id"
                      type="text"
                      required
                      value={staffLoginId}
                      onChange={(e) => setStaffLoginId(e.target.value)}
                      placeholder="e.g. ali.export"
                      className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="staff-login-pass" className="block font-semibold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      id="staff-login-pass"
                      type="password"
                      required
                      value={staffLoginPassword}
                      onChange={(e) => setStaffLoginPassword(e.target.value)}
                      placeholder="Enter assigned staff password"
                      className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={onBackToStorefront}
                      className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      Back to Storefront
                    </button>
                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {authSubmitting ? 'Signing In...' : 'Staff Sign In'}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
      {/* Floating Save Notification Toast */}
      {saveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 max-w-sm w-full bg-[#0F172A] text-white border border-emerald-500/60 rounded-xl shadow-xl p-4 flex items-start gap-3"
        >
          <CheckCircle2
            className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0 text-xs space-y-1">
            <p className="font-mono font-bold text-emerald-300 uppercase tracking-wide">
              Car Saved &amp; Published
            </p>
            <p className="font-semibold text-white truncate">
              {saveToast.year} {saveToast.make} {saveToast.model}
            </p>
            <p className="text-slate-300 font-mono text-[11px]">
              {saveToast.stockNo} ·{' '}
              {saveToast.availability === 'Port Balance'
                ? 'Port Balance (/port-balance)'
                : 'Japan Yard (/used-cars)'}
            </p>
            <div className="pt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onViewVehiclePage(saveToast)}
                className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
              >
                Open Car Page
              </button>
              <button
                type="button"
                onClick={() => {
                  requestSwitchTab('inventory', () => setSaveToast(null));
                }}
                className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer"
              >
                Manage Stock
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setSaveToast(null)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Generic Action Notification Toast */}
      {actionToast && !saveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 max-w-sm w-full bg-[#0F172A] text-white border border-slate-700 rounded-xl shadow-xl p-4 flex items-center gap-3 text-xs"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="flex-1 font-medium">{actionToast}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setActionToast(null)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Admin Breadcrumb & Top Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/921360378_1135723469351926_94714518016041687_n_250c0e03.jpg"
              alt="PJS Ventures logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="font-mono text-xs text-slate-500">
              Private Staff URL: <strong className="text-slate-800">/staff-portal</strong> ·{' '}
              {activeTab === 'queries'
                ? 'Form Queries Inbox'
                : activeTab === 'add-car'
                  ? 'Add New Vehicle'
                  : activeTab === 'inventory'
                    ? 'Manage Stock'
                    : activeTab === 'blog-posts'
                      ? 'WordPress-Style Blog Manager'
                      : activeTab === 'customers'
                        ? 'Registered Buyer Logins & Profiles'
                        : 'Staff User Details'}
            </p>
            <h1 className="font-display text-xl font-bold text-slate-950 mt-0.5">
              PJS Ventures Export Operations Console
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Signed in as <strong className="text-slate-800">{currentUser.fullName}</strong> ({currentUser.email})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyAdminUrl}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-[#F8F9FA] border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copiedUrl ? 'Copied /staff-portal' : 'Copy Portal URL'}</span>
          </button>
          <button
            type="button"
            onClick={() => requestSwitchTab('add-car')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Car to Stock</span>
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>View Live Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => runWithUnsavedGuard('Sign Out', handleSignOut)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Workspace Split: Sidebar Navigation (240px) + Main Content */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-60 shrink-0 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-[#0F172A] text-white">
            <p className="font-display text-xs font-bold">Admin Workspace</p>
          </div>
          <nav className="p-2 space-y-1 text-sm">
            <button
              type="button"
              onClick={() => requestSwitchTab('queries')}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                activeTab === 'queries'
                  ? 'bg-red-50 text-[#B91C1C] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2">
                <Inbox className="w-4 h-4" aria-hidden="true" />
                <span>Form Queries</span>
              </span>
              <span className="font-mono text-xs tabular-nums">
                {queries.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => requestSwitchTab('add-car')}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                activeTab === 'add-car'
                  ? 'bg-red-50 text-[#B91C1C] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Add New Car</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => requestSwitchTab('inventory')}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-red-50 text-[#B91C1C] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2">
                <Car className="w-4 h-4" aria-hidden="true" />
                <span>Manage Stock</span>
              </span>
              <span className="font-mono text-xs tabular-nums">
                {vehicles.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => requestSwitchTab('blog-posts')}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                activeTab === 'blog-posts'
                  ? 'bg-red-50 text-[#B91C1C] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>Blog Posts</span>
              </span>
              <span className="font-mono text-xs tabular-nums">
                {blogPosts.length}
              </span>
            </button>

            {canManageUsers && (
              <button
                type="button"
                onClick={() => requestSwitchTab('customers')}
                className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                  activeTab === 'customers'
                    ? 'bg-red-50 text-[#B91C1C] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Customer Logins</span>
                </span>
                <span className="font-mono text-xs tabular-nums">
                  {customersList.length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => requestSwitchTab('users')}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-red-50 text-[#B91C1C] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>User Details</span>
              </span>
              <span className="font-mono text-xs tabular-nums">
                {canManageUsers ? cloudAdmins.length + staffInvites.length + 1 : 1}
              </span>
            </button>
          </nav>

          {/* Compact Operational Summary */}
          <div className="p-4 border-t border-slate-200 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">New Queries</span>
              <span className="font-mono font-bold text-[#B91C1C] tabular-nums">
                {queries.filter((q) => q.status === 'New').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Proforma Sent</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {queries.filter((q) => q.status === 'Proforma Sent').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Active Yard Units</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {vehicles.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Published Blogs</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {blogPosts.filter((b) => b.status === 'Published').length}
              </span>
            </div>
            {canManageUsers && (
              <>
                <div className="pt-2 border-t border-slate-100 flex justify-between">
                  <span className="text-slate-500">Customer Logins</span>
                  <button
                    type="button"
                    onClick={() => requestSwitchTab('customers')}
                    className="font-mono font-bold text-slate-950 hover:text-[#B91C1C] tabular-nums cursor-pointer"
                  >
                    {customersList.length}
                  </button>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Car Views</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {totalStockViews.toLocaleString()}
                  </span>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* TAB 1: FORM QUERIES INBOX */}
          {activeTab === 'queries' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={querySearch}
                    onChange={(e) => setQuerySearch(e.target.value)}
                    placeholder="Search reference ID, buyer name, email, or port..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by query type"
                    value={queryFilterType}
                    onChange={(e) =>
                      setQueryFilterType(e.target.value as 'All' | QueryType)
                    }
                    className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Query Types</option>
                    <option value="Vehicle Inquiry">Vehicle Inquiry</option>
                    <option value="Proforma Cart">Proforma Cart</option>
                    <option value="Auction Request">Auction Request</option>
                    <option value="General Contact">General Contact</option>
                  </select>

                  <select
                    aria-label="Filter by status"
                    value={queryFilterStatus}
                    onChange={(e) =>
                      setQueryFilterStatus(e.target.value as 'All' | QueryStatus)
                    }
                    className="px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="All">All Statuses</option>
                    <option value="New">New</option>
                    <option value="Proforma Sent">Proforma Sent</option>
                    <option value="Completed">Completed</option>
                  </select>

                  {queries.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDeleteConfirm({
                          title: 'Clear All Form Queries?',
                          message: `Are you sure you want to permanently delete all ${queries.length} form queries? This action cannot be undone.`,
                          confirmLabel: `Yes, Delete All (${queries.length})`,
                          onConfirm: () => {
                            const count = queries.length;
                            onClearAllQueries();
                            setSelectedQueryId(null);
                            setActionToast(`Removed all ${count} form queries.`);
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear All Queries</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* High-Density Queries Table */}
                <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  {filteredQueries.length === 0 ? (
                    <div className="p-10 text-center">
                      <p className="font-display text-sm font-bold text-slate-900">
                        No matching form queries
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Submissions from vehicle single pages, proforma cart, auction orders, and contact forms appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F9FA] border-b border-slate-200 text-slate-600">
                            <th className="py-3 px-4 font-semibold">Ref / Type</th>
                            <th className="py-3 px-4 font-semibold">Buyer</th>
                            <th className="py-3 px-4 font-semibold">Subject / Port</th>
                            <th className="py-3 px-4 font-semibold text-right">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredQueries.map((q) => {
                            const active = selectedQuery?.id === q.id;
                            return (
                              <tr
                                key={q.id}
                                onClick={() => {
                                  setSelectedQueryId(q.id);
                                  setNoteDraft(q.adminNote || '');
                                }}
                                className={`cursor-pointer transition-colors ${
                                  active ? 'bg-red-50/60' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className="block font-mono font-semibold text-slate-950">
                                    {q.referenceId}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {q.type}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="block font-semibold text-slate-900">
                                    {q.buyerName}
                                  </span>
                                  <span className="text-[11px] text-slate-500 truncate block max-w-[140px]">
                                    {q.companyName}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="block text-slate-800 font-medium truncate max-w-[170px]">
                                    {q.subject}
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {q.destinationPort}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <span className={statusTextColor(q.status)}>
                                    {q.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPendingDeleteConfirm({
                                        title: 'Delete Form Query?',
                                        message: `Are you sure you want to delete query ${q.referenceId} from ${q.buyerName}?`,
                                        confirmLabel: 'Yes, Delete Query',
                                        onConfirm: () => {
                                          onDeleteQuery(q.id);
                                          setActionToast(`Deleted query ${q.referenceId}.`);
                                        },
                                      });
                                    }}
                                    aria-label={`Delete query ${q.referenceId}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    <span>Delete</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Query Detail & Status Management Panel */}
                <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
                  {selectedQuery ? (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div>
                          <p className="font-mono text-xs text-slate-500">
                            {selectedQuery.referenceId} · {selectedQuery.type} · {selectedQuery.createdAt}
                          </p>
                          <h2 className="font-display text-base font-bold text-slate-950 mt-1">
                            {selectedQuery.subject}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = selectedQuery.id;
                            const ref = selectedQuery.referenceId;
                            const buyer = selectedQuery.buyerName;
                            setPendingDeleteConfirm({
                              title: 'Delete Form Query?',
                              message: `Are you sure you want to delete query ${ref} from ${buyer}?`,
                              confirmLabel: 'Yes, Delete Query',
                              onConfirm: () => {
                                onDeleteQuery(targetId);
                                setActionToast(`Deleted query ${ref}.`);
                              },
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>

                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="text-slate-500">Buyer Name</dt>
                          <dd className="font-semibold text-slate-900 mt-0.5">
                            {selectedQuery.buyerName}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Company</dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {selectedQuery.companyName}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Email</dt>
                          <dd className="font-mono text-slate-900 mt-0.5 break-all">
                            {selectedQuery.email}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">WhatsApp / Phone</dt>
                          <dd className="font-mono text-slate-900 mt-0.5">
                            {selectedQuery.phoneWhatsApp}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Destination Port</dt>
                          <dd className="font-medium text-slate-900 mt-0.5">
                            {selectedQuery.destinationPort}
                          </dd>
                        </div>
                        {selectedQuery.shippingMethod && (
                          <div>
                            <dt className="text-slate-500">Shipping Method</dt>
                            <dd className="font-medium text-slate-900 mt-0.5">
                              {selectedQuery.shippingMethod}
                            </dd>
                          </div>
                        )}
                        {selectedQuery.estimatedCifUsd && (
                          <div>
                            <dt className="text-slate-500">Est. Total / Balance</dt>
                            <dd className="font-mono font-bold text-[#B91C1C] mt-0.5 tabular-nums">
                              ${selectedQuery.estimatedCifUsd.toLocaleString()}
                            </dd>
                          </div>
                        )}
                      </dl>

                      <div className="p-3.5 bg-[#F8F9FA] border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                        <span className="block font-semibold text-slate-900 mb-1">
                          Buyer Notes / Request
                        </span>
                        {selectedQuery.notes}
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-3">
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Update Dispatch Status
                          </span>
                          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                            {(['New', 'Proforma Sent', 'Completed'] as QueryStatus[]).map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    onUpdateQueryStatus(selectedQuery.id, st, noteDraft)
                                  }
                                  className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                                    selectedQuery.status === st
                                      ? 'bg-white text-slate-950 shadow-sm'
                                      : 'text-slate-600 hover:text-slate-950'
                                  }`}
                                >
                                  {st}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="admin-dispatch-note"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Internal Dispatch Note
                          </label>
                          <div className="flex gap-2">
                            <input
                              id="admin-dispatch-note"
                              type="text"
                              value={noteDraft || selectedQuery.adminNote || ''}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="e.g. Sent Proforma & Bank of America TT details..."
                              className="flex-1 px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQueryStatus(
                                  selectedQuery.id,
                                  selectedQuery.status,
                                  noteDraft
                                )
                              }
                              className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Select a query row to inspect buyer details and update dispatch status.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ADD NEW CAR */}
          {activeTab === 'add-car' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    {editingVehicleId
                      ? `Edit Vehicle & Carousel Photos (${stockNo})`
                      : 'Add New Vehicle to Export Inventory'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Published vehicles appear immediately in the Used Cars catalog with an interactive up to {MAX_VEHICLE_GALLERY_PHOTOS}-photo carousel and dedicated single car page.
                  </p>
                </div>
                {editingVehicleId && (
                  <button
                    type="button"
                    onClick={resetVehicleForm}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {vehicleSaveError && (
                <div className="p-4 bg-red-50 border border-red-300 rounded-xl flex items-start justify-between gap-3 text-xs text-[#B91C1C]">
                  <div>
                    <p className="font-display text-sm font-bold">
                      Vehicle Not Saved to Live Stock
                    </p>
                    <p className="mt-1 font-medium text-slate-900">{vehicleSaveError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVehicleSaveError(null)}
                    aria-label="Dismiss save error"
                    className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {addedBanner && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-mono text-xs font-semibold text-emerald-800">
                        {addedBanner.stockNo} — Saved &amp; Published to{' '}
                        {addedBanner.availability === 'Port Balance'
                          ? 'Port Balance Inventory'
                          : 'Live Japan Yard Stock'}
                      </p>
                      <p className="text-sm font-bold text-slate-950">
                        {addedBanner.year} {addedBanner.make} {addedBanner.model}
                        {addedBanner.trim ? ` (${addedBanner.trim})` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewVehiclePage(addedBanner)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <span>Open Vehicle Single Page</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestSwitchTab('inventory')}
                      className="px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                    >
                      View in Manage Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddedBanner(null)}
                      className="px-2.5 py-2 text-xs text-slate-500 hover:text-slate-900 underline cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleAddCarSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="add-make" className="block text-xs font-semibold text-slate-700 mb-1">
                    Make *
                  </label>
                  <input
                    id="add-make"
                    type="text"
                    required
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setMake)}
                    placeholder="Toyota"
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-model" className="block text-xs font-semibold text-slate-700 mb-1">
                    Model *
                  </label>
                  <input
                    id="add-model"
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setModel)}
                    placeholder="e.g. RAV4 Adventure"
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock Number
                  </label>
                  <input
                    id="add-stock"
                    type="text"
                    value={stockNo}
                    onChange={(e) => setStockNo(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setStockNo)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-chassis" className="block text-xs font-semibold text-slate-700 mb-1">
                    Chassis Code *
                  </label>
                  <input
                    id="add-chassis"
                    type="text"
                    required
                    value={chassisCode}
                    onChange={(e) => setChassisCode(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setChassisCode, { uppercase: true })}
                    placeholder="e.g. AXAH54-0192831"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-body" className="block text-xs font-semibold text-slate-700 mb-1">
                    Body Type
                  </label>
                  <select
                    id="add-body"
                    value={bodyType}
                    onChange={(e) =>
                      setBodyType(normalizeBodyType(e.target.value))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="SUV">SUV</option>
                    <option value="SUV/Crossover">SUV/Crossover</option>
                    <option value="Sedan">Sedan</option>
                    <option value="Hatchback">Hatchback</option>
                    <option value="Station Wagon">Station Wagon</option>
                    <option value="Van">Van</option>
                    <option value="Mini Van">Mini Van</option>
                    {bodyType === 'Van / Mini Van' && (
                      <option value="Van / Mini Van">Van / Mini Van (Legacy)</option>
                    )}
                    <option value="Pickup Truck">Pickup Truck</option>
                    <option value="Bus">Bus</option>
                    <option value="Mini Bus">Mini Bus</option>
                    <option value="Coupe">Coupe</option>
                    <option value="Convertible">Convertible</option>
                    <option value="Machinery">Machinery</option>
                    <option value="Forklift">Forklift</option>
                    <option value="Tractor">Tractor</option>
                    <option value="Tractor Head">Tractor Head</option>
                    <option value="Motorcycle">Motorcycle</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-year" className="block text-xs font-semibold text-slate-700 mb-1">
                    Year
                  </label>
                  <input
                    id="add-year"
                    type="number"
                    min={1980}
                    max={2030}
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-mileage" className="block text-xs font-semibold text-slate-700 mb-1">
                    Mileage (km)
                  </label>
                  <input
                    id="add-mileage"
                    type="number"
                    min={0}
                    max={2000000}
                    value={mileageKm}
                    onChange={(e) => setMileageKm(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-engine" className="block text-xs font-semibold text-slate-700 mb-1">
                    Engine (cc)
                  </label>
                  <input
                    id="add-engine"
                    type="number"
                    min={0}
                    max={25000}
                    value={engineCc}
                    onChange={(e) => setEngineCc(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-fuel" className="block text-xs font-semibold text-slate-700 mb-1">
                    Fuel
                  </label>
                  <select
                    id="add-fuel"
                    value={fuel}
                    onChange={(e) => setFuel(e.target.value as Vehicle['fuel'])}
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="Gasoline">Gasoline</option>
                    <option value="Petrol">Petrol</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Electric">Electric</option>
                    <option value="Diesel">Diesel</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-trans" className="block text-xs font-semibold text-slate-700 mb-1">
                    Transmission
                  </label>
                  <select
                    id="add-trans"
                    value={transmission}
                    onChange={(e) =>
                      setTransmission(e.target.value as Vehicle['transmission'])
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="Automatic">Automatic</option>
                    <option value="CVT">CVT</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-drive" className="block text-xs font-semibold text-slate-700 mb-1">
                    Drivetrain
                  </label>
                  <select
                    id="add-drive"
                    value={drive}
                    onChange={(e) => setDrive(e.target.value as Vehicle['drive'])}
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="4WD">4WD</option>
                    <option value="AWD">AWD</option>
                    <option value="2WD">2WD</option>
                    <option value="RWD">RWD</option>
                    <option value="FWD">FWD</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-steering" className="block text-xs font-semibold text-slate-700 mb-1">
                    Steering
                  </label>
                  <select
                    id="add-steering"
                    value={steering}
                    onChange={(e) => setSteering(e.target.value as SteeringSide)}
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="RHD">RHD (Right-Hand Drive)</option>
                    <option value="LHD">LHD (Left-Hand Drive)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-fob" className="block text-xs font-semibold text-slate-700 mb-1">
                    FOB Price (USD) *
                  </label>
                  <input
                    id="add-fob"
                    type="number"
                    required
                    min={0}
                    value={fobUsd}
                    onChange={(e) => setFobUsd(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono font-bold bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="add-yard" className="block text-xs font-semibold text-slate-700 mb-1">
                    Japan Departure Yard
                  </label>
                  <select
                    id="add-yard"
                    value={yardPort}
                    onChange={(e) =>
                      setYardPort(e.target.value as Vehicle['yardPort'])
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    <option value="Yokohama">Yokohama</option>
                    <option value="Nagoya">Nagoya</option>
                    <option value="Kobe">Kobe</option>
                    <option value="Hakata">Hakata</option>
                    <option value="Osaka">Osaka</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-grade" className="block text-xs font-semibold text-slate-700 mb-1">
                    Auction Grade
                  </label>
                  <select
                    id="add-grade"
                    value={auctionGrade}
                    onChange={(e) => setAuctionGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  >
                    {AUCTION_GRADE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {auctionGrade &&
                      !AUCTION_GRADE_OPTIONS.some((opt) => opt.value === auctionGrade) && (
                        <option value={auctionGrade}>{auctionGrade}</option>
                      )}
                  </select>
                </div>

                <div>
                  <label htmlFor="add-color" className="block text-xs font-semibold text-slate-700 mb-1">
                    Exterior Color
                  </label>
                  <input
                    id="add-color"
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setColor)}
                    placeholder="e.g. Pearl White, Black (202), Wine Red"
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label htmlFor="add-ext" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Ext
                    </label>
                    <select
                      id="add-ext"
                      value={exteriorGrade}
                      onChange={(e) => setExteriorGrade(e.target.value)}
                      className="w-full px-2 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    >
                      {CONDITION_SUBGRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                      {exteriorGrade && !CONDITION_SUBGRADE_OPTIONS.includes(exteriorGrade) && (
                        <option value={exteriorGrade}>{exteriorGrade}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="add-int" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Int
                    </label>
                    <select
                      id="add-int"
                      value={interiorGrade}
                      onChange={(e) => setInteriorGrade(e.target.value)}
                      className="w-full px-2 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    >
                      {CONDITION_SUBGRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                      {interiorGrade && !CONDITION_SUBGRADE_OPTIONS.includes(interiorGrade) && (
                        <option value={interiorGrade}>{interiorGrade}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="add-seats" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Seats
                    </label>
                    <input
                      id="add-seats"
                      type="number"
                      min={1}
                      max={80}
                      value={seats}
                      onChange={(e) => setSeats(Number(e.target.value))}
                      className="w-full px-2 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-doors" className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Doors
                    </label>
                    <input
                      id="add-doors"
                      type="number"
                      min={1}
                      max={10}
                      value={doors}
                      onChange={(e) => setDoors(Number(e.target.value))}
                      className="w-full px-2 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Stock Type & Port Balance Configuration */}
                <div className="sm:col-span-2 lg:col-span-3 p-4 bg-[#F8F9FA] border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Stock Type &amp; Dispatch Allocation
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {stockLocation === 'Japan Yard'
                        ? 'Publishes to Regular Stock (/used-cars)'
                        : 'Publishes exclusively to Port Balance (/port-balance)'}
                    </span>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      stockLocation === 'Japan Yard'
                        ? 'md:grid-cols-4'
                        : 'sm:grid-cols-2 lg:grid-cols-4'
                    }`}
                  >
                    <div className={stockLocation === 'Japan Yard' ? 'md:col-span-2' : ''}>
                      <label htmlFor="add-stock-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                        Stock Type
                      </label>
                      <select
                        id="add-stock-loc"
                        value={stockLocation}
                        onChange={(e) => {
                          const nextLoc = e.target.value as StockLocationType;
                          setStockLocation(nextLoc);
                          if (nextLoc === 'Port Balance (At Port)') {
                            setTrackingStage('At Port');
                          } else if (nextLoc === 'Port Balance (In Transit)') {
                            setTrackingStage('In Transit');
                          }
                        }}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Japan Yard">Japan Yard Stock (Regular Export)</option>
                        <option value="Port Balance (At Port)">Port Balance — Arrived at Port</option>
                        <option value="Port Balance (In Transit)">Port Balance — In Transit (On Vessel)</option>
                      </select>
                    </div>

                    {stockLocation === 'Japan Yard' ? (
                      <div className="md:col-span-2">
                        <label htmlFor="add-yard-availability" className="block text-xs font-semibold text-slate-700 mb-1">
                          Yard Availability Badge
                        </label>
                        <select
                          id="add-yard-availability"
                          value={yardAvailability}
                          onChange={(e) =>
                            setYardAvailability(
                              e.target.value as 'Ready to Ship' | 'New Arrival'
                            )
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="New Arrival">New Arrival</option>
                          <option value="Ready to Ship">Ready to Ship</option>
                        </select>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label htmlFor="add-pb-port" className="block text-xs font-semibold text-slate-700 mb-1">
                            Dispatched To Port (Fixed)
                          </label>
                          <input
                            id="add-pb-port"
                            type="text"
                            list="admin-port-suggestions"
                            value={portBalancePort}
                            onChange={(e) => setPortBalancePort(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setPortBalancePort)}
                            placeholder="e.g. Kingston / Mombasa"
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                          <datalist id="admin-port-suggestions">
                            {DESTINATION_PORTS.map((port) => (
                              <option
                                key={port.id}
                                value={port.portName}
                              >{`${port.portName}, ${port.country}`}</option>
                            ))}
                          </datalist>
                        </div>
                        <div>
                          <label htmlFor="add-pb-arrival-date" className="block text-xs font-semibold text-slate-700 mb-1">
                            Expected Arrival Date (ETA)
                          </label>
                          <input
                            id="add-pb-arrival-date"
                            type="date"
                            value={portArrivalDate}
                            onChange={(e) => setPortArrivalDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="add-pb-tracking-stage" className="block text-xs font-semibold text-slate-700 mb-1">
                            Live Port Tracker Stage
                          </label>
                          <select
                            id="add-pb-tracking-stage"
                            value={trackingStage}
                            onChange={(e) =>
                              setTrackingStage(e.target.value as PortTrackingStage)
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          >
                            {PORT_TRACKING_STEPS.map((stage) => (
                              <option key={stage} value={stage}>
                                {stage}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="add-pb-vessel" className="block text-xs font-semibold text-slate-700 mb-1">
                            Vessel / Sailing (Optional)
                          </label>
                          <input
                            id="add-pb-vessel"
                            type="text"
                            value={vesselName}
                            onChange={(e) => setVesselName(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setVesselName)}
                            placeholder="e.g. MV Glovis Supreme"
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="add-pb-shipping" className="block text-xs font-semibold text-slate-700 mb-1">
                            Shipping Method (Fixed)
                          </label>
                          <select
                            id="add-pb-shipping"
                            value={portShippingMethod}
                            onChange={(e) =>
                              setPortShippingMethod(e.target.value as ShippingMethod)
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="Ro-Ro Vessel">Ro-Ro Vessel</option>
                            <option value="Container (20ft)">Container (20ft)</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="add-pb-deposit" className="block text-xs font-semibold text-slate-700 mb-1">
                            Prior Deposit Paid (USD)
                          </label>
                          <input
                            id="add-pb-deposit"
                            type="number"
                            min={0}
                            value={depositUsd}
                            onChange={(e) => setDepositUsd(Number(e.target.value))}
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="add-pb-balance" className="block text-xs font-semibold text-slate-700 mb-1">
                            Remaining Balance Due (USD)
                          </label>
                          <input
                            id="add-pb-balance"
                            type="number"
                            min={0}
                            value={portBalanceUsd}
                            onChange={(e) => setPortBalanceUsd(Number(e.target.value))}
                            className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Multi-Image Vehicle Gallery Manager */}
                <div className="sm:col-span-2 lg:col-span-3 p-4 bg-[#F8F9FA] border border-slate-200 rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-950">
                        Vehicle Carousel Photos ({galleryImages.length} / {MAX_VEHICLE_GALLERY_PHOTOS} limit)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Add up to {MAX_VEHICLE_GALLERY_PHOTOS} photos for the storefront card carousel &amp; vehicle gallery. Photo #1 is the main cover.
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-md border ${
                        galleryImages.length >= MAX_VEHICLE_GALLERY_PHOTOS
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {galleryImages.length} / {MAX_VEHICLE_GALLERY_PHOTOS} Photos
                    </span>
                  </div>

                  {isLoadingEditGallery && (
                    <div className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium">
                      Loading all saved photos from database — please wait a moment before saving...
                    </div>
                  )}

                  {editGalleryWarning && (
                    <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-medium">
                      {editGalleryWarning}
                    </div>
                  )}

                  {/* Gallery Thumbnail Strip */}
                  {galleryImages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-[420px] overflow-y-auto pr-1">
                      {galleryImages.map((img, idx) => (
                        <div
                          key={`${img.slice(0, 32)}-${idx}`}
                          className={`bg-white rounded-lg overflow-hidden border ${
                            idx === 0 ? 'border-[#B91C1C]' : 'border-slate-200'
                          }`}
                        >
                          <div className="relative aspect-[4/3] bg-slate-100">
                            <img
                              src={img}
                              alt={`Vehicle gallery ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              aria-label={`Remove photo ${idx + 1}`}
                              className="absolute top-1.5 right-1.5 p-1 rounded bg-slate-950/75 text-white hover:bg-[#B91C1C] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px]">
                            {idx === 0 ? (
                              <span className="font-semibold text-[#B91C1C]">
                                Cover #1
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetCover(idx)}
                                className="font-medium text-slate-600 hover:text-slate-950 underline cursor-pointer"
                              >
                                Set Cover
                              </button>
                            )}
                            <div className="flex items-center gap-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveImage(idx, -1)}
                                  aria-label={`Move photo ${idx + 1} left`}
                                  className="px-1 py-0.5 text-[10px] font-mono bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                >
                                  ←
                                </button>
                              )}
                              {idx < galleryImages.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveImage(idx, 1)}
                                  aria-label={`Move photo ${idx + 1} right`}
                                  className="px-1 py-0.5 text-[10px] font-mono bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                >
                                  →
                                </button>
                              )}
                              <span className="font-mono text-slate-400">#{idx + 1}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Storage Mode Status & Live Upload Feedback */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-[11px]">
                    <span className="text-slate-700">
                      {activeCloudinaryConfig ? (
                        <>
                          <strong className="text-emerald-700">Cloudinary HD CDN Active</strong>
                          {canManageUsers ? ` (${activeCloudinaryConfig.cloudName})` : ''} — unlimited Full HD photos hosted on CDN.
                        </>
                      ) : isPostgresMode ? (
                        <>
                          <strong className="text-slate-900">PostgreSQL + Compact HD WebP Active</strong> — direct database saves with no daily write caps.
                        </>
                      ) : (
                        <>
                          <strong className="text-slate-900">Compact HD WebP Active</strong> — unlimited compressed vehicle photo storage.
                        </>
                      )}
                    </span>
                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() =>
                          requestSwitchTab('inventory', () =>
                            setShowCloudinarySetup(true)
                          )
                        }
                        className="font-semibold text-[#B91C1C] hover:underline cursor-pointer shrink-0"
                      >
                        {activeCloudinaryConfig ? 'CDN Settings' : 'Connect Free Cloudinary (1 min)'}
                      </button>
                    )}
                  </div>

                  {uploadProgressText && (
                    <div className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium">
                      {uploadProgressText}
                    </div>
                  )}

                  {/* Multi-Upload and URL Adder */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label
                        htmlFor="add-upload-photo"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Upload Multiple Local Photos (Max {MAX_VEHICLE_GALLERY_PHOTOS}) {isProcessingImages ? '(Uploading...)' : ''}
                      </label>
                      <input
                        id="add-upload-photo"
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={
                          isProcessingImages ||
                          galleryImages.length >= MAX_VEHICLE_GALLERY_PHOTOS
                        }
                        onChange={handleImageFileUpload}
                        className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 cursor-pointer disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="add-url-photo"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Or Append Image URL
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="add-url-photo"
                          type="text"
                          disabled={galleryImages.length >= MAX_VEHICLE_GALLERY_PHOTOS}
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg disabled:opacity-60"
                        />
                        <button
                          type="button"
                          disabled={galleryImages.length >= MAX_VEHICLE_GALLERY_PHOTOS}
                          onClick={handleAddImageUrl}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-3 space-y-3">
                  {(() => {
                    const parsedFeaturesList = featuresText
                      .split(',')
                      .map((f) => f.trim())
                      .filter(Boolean);
                    const totalOptionCount = parsedFeaturesList.length;

                    return (
                      <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              Car Options Checklist (5 Categories)
                            </p>
                            <p className="text-[11px] text-slate-600">
                              Tick the options fitted on this vehicle — synced automatically with the saved options list ({totalOptionCount} / 30 max).
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const merged = Array.from(
                                  new Set([
                                    ...parsedFeaturesList,
                                    ...STANDARD_JDM_STARTER_OPTIONS,
                                  ])
                                );
                                setFeaturesText(merged.join(', '));
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-md cursor-pointer"
                            >
                              + Standard JDM Package
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeaturesText('')}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-600 rounded-md cursor-pointer"
                            >
                              Clear All
                            </button>
                          </div>
                        </div>

                        {totalOptionCount > 30 && (
                          <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-[11px] font-medium text-amber-900">
                            {totalOptionCount} options entered — cloud database stores up to 30 options per car, so keep your final selection within 30.
                          </div>
                        )}

                        <div className="space-y-3.5">
                          {CAR_OPTION_CATEGORIES.map((category) => (
                            <div key={category.id} className="space-y-1.5">
                              <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                {category.title}
                              </h4>
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                                {category.options.map((opt) => {
                                  const checked = isOptionCheckedInFeaturesList(
                                    parsedFeaturesList,
                                    opt
                                  );
                                  return (
                                    <label
                                      key={opt.label}
                                      title={`${opt.whatItIs} Car location: ${opt.locationInCar}`}
                                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
                                        checked
                                          ? 'bg-white border-slate-900 text-slate-950 font-semibold'
                                          : 'bg-white/70 border-slate-200 text-slate-600 hover:border-slate-300'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setFeaturesText((prev) =>
                                            toggleCarOptionInFeaturesText(prev, opt)
                                          )
                                        }
                                        className="w-3.5 h-3.5 accent-[#B91C1C] shrink-0 cursor-pointer"
                                      />
                                      <span className="truncate">{opt.label}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-slate-200">
                          <label
                            htmlFor="add-features"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Equipped &amp; Custom Options (comma-separated, synced live)
                          </label>
                          <input
                            id="add-features"
                            type="text"
                            value={featuresText}
                            onChange={(e) => setFeaturesText(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setFeaturesText)}
                            placeholder="Air Conditioner, Power Steering, Push Start, Alloy Wheels..."
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="add-note" className="block text-xs font-semibold text-slate-700 mb-1">
                    Yard Inspector Assessment
                  </label>
                  <textarea
                    id="add-note"
                    rows={2}
                    value={inspectorNote}
                    onChange={(e) => setInspectorNote(e.target.value)}
                    onPaste={(e) => handleCleanPaste(e, setInspectorNote, { multiline: true })}
                    className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded-lg"
                  />
                </div>

                {/* Backend Auction Sheet Generator */}
                <div className="sm:col-span-2 lg:col-span-3 p-4 bg-[#F8F9FA] border border-slate-200 rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-950">
                        Auction Sheet Generator (Vehicle Information Sheet)
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        Automatically builds the Vehicle Information Sheet shown below car photos on the listing page.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sheetEnabled}
                          onChange={(e) => setSheetEnabled(e.target.checked)}
                          className="w-4 h-4 accent-[#B91C1C]"
                        />
                        <span>Show on Listing</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowSheetLivePreview((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-900 rounded-md cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{showSheetLivePreview ? 'Hide Preview' : 'Live Sheet Preview'}</span>
                      </button>
                    </div>
                  </div>

                  {sheetEnabled && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label htmlFor="sheet-trim" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Grade / Trim Package
                          </label>
                          <input
                            id="sheet-trim"
                            type="text"
                            value={trim}
                            onChange={(e) => setTrim(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setTrim)}
                            placeholder="e.g. HYBRID EX / TX-L"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label htmlFor="sheet-model-type" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Model Type Code
                          </label>
                          <input
                            id="sheet-model-type"
                            type="text"
                            value={sheetModelType}
                            onChange={(e) => setSheetModelType(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setSheetModelType, { uppercase: true })}
                            placeholder="Auto from chassis (e.g. NKE165G)"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label htmlFor="sheet-color-no" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Paint Color Code
                          </label>
                          <input
                            id="sheet-color-no"
                            type="text"
                            value={sheetColorNo}
                            onChange={(e) => setSheetColorNo(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setSheetColorNo, { uppercase: true })}
                            placeholder="e.g. 070 / 1F7"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label htmlFor="sheet-interior-color" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Interior Color
                          </label>
                          <input
                            id="sheet-interior-color"
                            type="text"
                            value={sheetInteriorColor}
                            onChange={(e) => setSheetInteriorColor(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setSheetInteriorColor)}
                            placeholder="e.g. Black / Beige"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                        <div>
                          <label htmlFor="sheet-aircon" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Aircon Type
                          </label>
                          <select
                            id="sheet-aircon"
                            value={sheetAirconCode}
                            onChange={(e) => setSheetAirconCode(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="AAC">AAC (Auto A/C)</option>
                            <option value="AC">AC</option>
                            <option value="DAC">DAC (Dual A/C)</option>
                            <option value="None">None</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="sheet-history" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            History / Meter
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              id="sheet-history"
                              type="text"
                              value={sheetHistory}
                              onChange={(e) => setSheetHistory(e.target.value)}
                              placeholder="Private"
                              className="w-1/2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                            />
                            <input
                              aria-label="Meter status"
                              type="text"
                              value={sheetMeterNote}
                              onChange={(e) => setSheetMeterNote(e.target.value)}
                              placeholder="OK"
                              className="w-1/2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                            />
                          </div>
                        </div>
                        <div>
                          <label htmlFor="sheet-syaken" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Syaken / Recycle Fee
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              id="sheet-syaken"
                              type="text"
                              value={sheetSyaken}
                              onChange={(e) => setSheetSyaken(e.target.value)}
                              placeholder="Syaken (e.g. -)"
                              className="w-1/2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                            />
                            <input
                              aria-label="Recycle fee"
                              type="text"
                              value={sheetRecycleFee}
                              onChange={(e) => setSheetRecycleFee(e.target.value)}
                              placeholder="¥ 9,810"
                              className="w-1/2 px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-4 space-y-1.5">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Dimensions (L × W × H cm, optional)
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={2000}
                              value={sheetLengthCm}
                              onChange={(e) => setSheetLengthCm(e.target.value)}
                              placeholder="Length"
                              className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                            />
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={sheetWidthCm}
                              onChange={(e) => setSheetWidthCm(e.target.value)}
                              placeholder="Width"
                              className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                            />
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={sheetHeightCm}
                              onChange={(e) => setSheetHeightCm(e.target.value)}
                              placeholder="Height"
                              className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-8">
                          <label htmlFor="sheet-comments" className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Auction Sheet Comment Box (falls back to Yard Note if blank)
                          </label>
                          <textarea
                            id="sheet-comments"
                            rows={2}
                            value={sheetComments}
                            onChange={(e) => setSheetComments(e.target.value)}
                            onPaste={(e) => handleCleanPaste(e, setSheetComments, { multiline: true })}
                            placeholder="e.g. Clean non-smoker cabin, genuine mileage verified, minor A1 scuff on front bumper."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                          />
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-slate-700 mb-1.5">
                          Body Diagram Panel Marks (optional — e.g. A1, U1, W1, S, leave blank if clean)
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                          {(
                            [
                              ['frontBumper', 'Front Bumper'],
                              ['hood', 'Hood'],
                              ['windshield', 'Glass'],
                              ['roof', 'Roof'],
                              ['rearTrunk', 'Rear / Trunk'],
                              ['leftFront', 'Left Front'],
                              ['leftRear', 'Left Rear'],
                              ['rightFront', 'Right Front'],
                              ['rightRear', 'Right Rear'],
                            ] as [keyof AuctionSheetPanelMarks, string][]
                          ).map(([panelKey, panelLabel]) => (
                            <div key={panelKey}>
                              <label className="block text-[10px] text-slate-500 mb-0.5 truncate">
                                {panelLabel}
                              </label>
                              <input
                                type="text"
                                maxLength={8}
                                value={sheetPanelMarks[panelKey] || ''}
                                onChange={(e) =>
                                  setSheetPanelMarks((prev) => ({
                                    ...prev,
                                    [panelKey]: e.target.value.toUpperCase(),
                                  }))
                                }
                                placeholder="-"
                                className="w-full px-2 py-1 text-xs font-mono text-center bg-white border border-slate-300 rounded-md uppercase"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {showSheetLivePreview && (
                        <div className="p-4 bg-white border border-slate-300 rounded-lg overflow-x-auto">
                          <VehicleInformationSheetDocument
                            vehicle={{
                              id: editingVehicleId || 'preview-draft',
                              stockNo: stockNo || 'PJV-PREVIEW',
                              make: make || 'Toyota',
                              model: model || 'Model Name',
                              trim,
                              year: Number(year) || 2022,
                              month: 1,
                              bodyType,
                              chassisCode: (chassisCode || 'ZVW50-0000000').toUpperCase(),
                              engineCc: Number(engineCc) || 1800,
                              fuel,
                              transmission,
                              drive,
                              steering,
                              mileageKm: Number(mileageKm) || 0,
                              color: color || 'Pearl White',
                              seats: Number(seats) || 5,
                              doors: Number(doors) || 5,
                              auctionGrade,
                              interiorGrade,
                              exteriorGrade,
                              yardPort,
                              fobUsd: Number(fobUsd) || 0,
                              m3Volume: 14,
                              imageUrl: '',
                              inspectionAgency: 'JEVIC',
                              features: featuresText
                                .split(',')
                                .map((f) => f.trim())
                                .filter(Boolean),
                              inspectorNote,
                              availability:
                                stockLocation === 'Japan Yard'
                                  ? yardAvailability
                                  : 'Port Balance',
                              auctionSheet: {
                                enabled: sheetEnabled,
                                modelType: sheetModelType,
                                colorNo: sheetColorNo,
                                interiorColor: sheetInteriorColor,
                                airconCode: sheetAirconCode,
                                meterNote: sheetMeterNote,
                                history: sheetHistory,
                                syaken: sheetSyaken,
                                recycleFee: sheetRecycleFee,
                                lengthCm: Number(sheetLengthCm) || undefined,
                                widthCm: Number(sheetWidthCm) || undefined,
                                heightCm: Number(sheetHeightCm) || undefined,
                                comments: sheetComments,
                                panelMarks: sheetPanelMarks,
                              },
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {vehicleSaveError && (
                  <div className="sm:col-span-2 lg:col-span-3 p-3.5 bg-red-50 border border-red-300 rounded-lg text-xs font-semibold text-[#B91C1C] flex flex-wrap items-center justify-between gap-3">
                    <span>{vehicleSaveError}</span>
                    {duplicateMatchVehicle && (
                      <button
                        type="button"
                        onClick={() => startEditVehicle(duplicateMatchVehicle)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
                      >
                        Load Existing Vehicle to Edit
                      </button>
                    )}
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-3 pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="submit"
                    disabled={isSavingVehicle || isProcessingImages || isLoadingEditGallery}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isLoadingEditGallery
                      ? 'Loading Saved Photos...'
                      : isProcessingImages
                        ? 'Optimizing Photos...'
                        : isSavingVehicle
                          ? 'Saving to Export Stock...'
                          : editingVehicleId
                            ? 'Save Changes & Carousel Photos'
                            : 'Publish Vehicle to Export Stock'}
                  </button>
                  {addedBanner && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Saved {addedBanner.year} {addedBanner.make} {addedBanner.model} ({addedBanner.stockNo})
                      </span>
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: MANAGE INVENTORY */}
          {activeTab === 'inventory' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* HD Photo Storage & Quota Saver Panel (Cloudinary Free 25GB CDN) */}
              <div className="px-4 py-3 bg-[#F8F9FA] border-b border-slate-200 text-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <ImagePlus className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                      <span className="font-display font-bold text-slate-950 text-sm">
                        {activeCloudinaryConfig
                          ? canManageUsers
                            ? `HD Photo CDN Connected (${activeCloudinaryConfig.cloudName} · ${activeCloudinaryConfig.uploadPreset})`
                            : 'HD Photo CDN Connected'
                          : isPostgresMode
                            ? 'PostgreSQL Live Storage Active'
                            : 'Unlimited HD Photo Storage'}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      {activeCloudinaryConfig
                        ? 'Photos upload directly to Cloudinary HD CDN and save short URLs in your live database.'
                        : isPostgresMode
                          ? 'Your inventory saves directly to PostgreSQL without daily write caps.'
                          : 'Compact WebP compression is active now for vehicle photo uploads.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeCloudinaryConfig && base64VehiclesCount > 0 && (
                      <button
                        type="button"
                        disabled={migratingBase64}
                        onClick={handleMigrateBase64VehiclesToCloudinary}
                        className="px-3 py-1.5 font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {migratingBase64
                          ? 'Migrating...'
                          : `Move ${base64VehiclesCount} Car(s) to Cloudinary`}
                      </button>
                    )}
                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => setShowCloudinarySetup((prev) => !prev)}
                        className="px-3 py-1.5 font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        {showCloudinarySetup
                          ? 'Hide Settings'
                          : activeCloudinaryConfig
                            ? 'Update / Disconnect'
                            : 'Setup Free CDN'}
                      </button>
                    )}
                  </div>
                </div>

                {migrationProgress && (
                  <p className="font-mono text-[11px] font-semibold text-emerald-800">
                    {migrationProgress}
                  </p>
                )}

                {cloudinaryNotice && (
                  <p
                    className={`font-semibold ${
                      cloudinaryNotice.type === 'ok'
                        ? 'text-emerald-700'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {cloudinaryNotice.text}
                  </p>
                )}

                {canManageUsers && showCloudinarySetup && (
                  <form
                    onSubmit={handleSaveCloudinarySettings}
                    className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-3"
                  >
                    <p className="text-slate-700 leading-relaxed">
                      <strong>1-Minute Free Setup:</strong> Create a free account at{' '}
                      <span className="font-mono font-semibold text-slate-900">cloudinary.com</span> → copy your{' '}
                      <strong>Cloud Name</strong> → go to <em>Settings → Upload → Upload presets → Add upload preset</em> → set Signing Mode to{' '}
                      <strong>Unsigned</strong> and paste both names below.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                      <div>
                        <label
                          htmlFor="cdn-cloud-name"
                          className="block font-semibold text-slate-700 mb-1"
                        >
                          Cloud Name *
                        </label>
                        <input
                          id="cdn-cloud-name"
                          type="text"
                          required
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={cloudinaryCloudInput}
                          onChange={(e) => setCloudinaryCloudInput(e.target.value)}
                          placeholder="e.g. dxyz123abc"
                          className="w-full px-3 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="cdn-upload-preset"
                          className="block font-semibold text-slate-700 mb-1"
                        >
                          Unsigned Upload Preset *
                        </label>
                        <input
                          id="cdn-upload-preset"
                          type="text"
                          required
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={cloudinaryPresetInput}
                          onChange={(e) => setCloudinaryPresetInput(e.target.value)}
                          placeholder="e.g. pjs_vehicles_unsigned"
                          className="w-full px-3 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingCloudinary}
                          className="px-4 py-1.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {savingCloudinary ? 'Testing & Saving...' : 'Verify & Connect'}
                        </button>
                        {cloudMediaConfig && (
                          <button
                            type="button"
                            disabled={savingCloudinary}
                            onClick={() =>
                              setPendingDeleteConfirm({
                                title: 'Disconnect Cloudinary CDN?',
                                message:
                                  'Are you sure you want to disconnect the custom Cloudinary upload preset? New uploads will fall back until reconnected.',
                                confirmLabel: 'Yes, Disconnect',
                                onConfirm: handleDisconnectCloudinary,
                              })
                            }
                            className="px-3 py-1.5 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            Disconnect
                          </button>
                        )}
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {cloudDuplicateCount > 0 && onPurgeDuplicateCloudDocs && (
                <div className="px-4 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-amber-950">
                    {cloudDuplicateCount} duplicate cloud vehicle record(s) are currently hidden from the storefront. Clean them permanently from the database?
                  </span>
                  <button
                    type="button"
                    disabled={isPurgingDuplicates}
                    onClick={async () => {
                      setIsPurgingDuplicates(true);
                      try {
                        const res = await onPurgeDuplicateCloudDocs();
                        if (res.error) {
                          setActionToast(res.error);
                        } else {
                          setActionToast(
                            `Removed ${res.deletedCount} duplicate vehicle record(s) from database.`
                          );
                        }
                      } finally {
                        setIsPurgingDuplicates(false);
                      }
                    }}
                    className="px-3 py-1.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    {isPurgingDuplicates
                      ? 'Removing Duplicates...'
                      : `Clean Up Duplicates (${cloudDuplicateCount})`}
                  </button>
                </div>
              )}
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      placeholder="Filter stock no., make, model, chassis..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'japan-yard', label: 'Japan Yard' },
                        { id: 'port-balance', label: 'Port Balance' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setInvLocationFilter(opt.id)}
                        className={`px-2.5 py-1 font-semibold rounded-md cursor-pointer ${
                          invLocationFilter === opt.id
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canManageUsers && (
                    <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
                      <button
                        type="button"
                        onClick={() => setInvSortByViews('default')}
                        className={`px-2.5 py-1 font-semibold rounded-md cursor-pointer ${
                          invSortByViews === 'default'
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        Latest
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvSortByViews('views-desc')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 font-semibold rounded-md cursor-pointer ${
                          invSortByViews === 'views-desc'
                            ? 'bg-white text-slate-950 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                        <span>Most Viewed</span>
                      </button>
                    </div>
                  )}

                  <span className="font-mono text-xs text-slate-500 tabular-nums mr-1">
                    {displayedInventory.length} units
                  </span>

                  {selectedVehicleIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetIds = [...selectedVehicleIds];
                        const count = targetIds.length;
                        setPendingDeleteConfirm({
                          title: `Delete ${count} Selected Vehicle(s)?`,
                          message: `Are you sure you want to permanently delete ${count} selected vehicle(s) from live stock? This action cannot be undone.`,
                          confirmLabel: `Yes, Delete (${count})`,
                          onConfirm: async () => {
                            const res = await onBulkDeleteVehicles(targetIds);
                            if (res && !res.savedToServer) {
                              setActionToast(
                                res.error || 'Could not delete selected vehicles from cloud stock.'
                              );
                              return;
                            }
                            setSelectedVehicleIds([]);
                            setActionToast(`Deleted ${count} selected vehicles.`);
                          },
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Selected ({selectedVehicleIds.length})</span>
                    </button>
                  )}

                  {vehicles.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDeleteConfirm({
                          title: 'Clear All Stock?',
                          message: `Are you sure you want to permanently delete all ${vehicles.length} vehicles from live stock? This action cannot be undone.`,
                          confirmLabel: `Yes, Clear All (${vehicles.length})`,
                          onConfirm: async () => {
                            const count = vehicles.length;
                            const res = await onClearAllVehicles();
                            if (res && !res.savedToServer) {
                              setActionToast(
                                res.error || 'Could not clear vehicles from cloud stock.'
                              );
                              return;
                            }
                            setSelectedVehicleIds([]);
                            setActionToast(`Cleared all ${count} vehicles from stock.`);
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear All Stock</span>
                    </button>
                  )}
                </div>
              </div>

              {canManageUsers && vehicles.length > 0 && (
                <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-5">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                      <span className="font-semibold text-slate-900">
                        Owner Visitor Views:
                      </span>
                      <span className="font-mono font-bold text-slate-950 tabular-nums">
                        {totalStockViews.toLocaleString()} total
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {viewedVehiclesCount}/{vehicles.length} cars viewed
                      </span>
                    </div>

                    {mostViewedVehicle && mostViewedCount > 0 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Top Car:</span>
                        <button
                          type="button"
                          onClick={() => onViewVehiclePage(mostViewedVehicle)}
                          className="font-semibold text-slate-900 hover:text-[#B91C1C] underline underline-offset-2 cursor-pointer"
                        >
                          {mostViewedVehicle.year} {mostViewedVehicle.make}{' '}
                          {mostViewedVehicle.model} ({mostViewedVehicle.stockNo})
                        </button>
                        <span className="font-mono font-bold text-[#B91C1C] tabular-nums">
                          · {mostViewedCount.toLocaleString()} views
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    <span>Private to {PRIMARY_ADMIN_EMAIL}</span>
                  </span>
                </div>
              )}

              {displayedInventory.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="font-display text-base font-bold text-slate-900">
                    {vehicles.length === 0
                      ? 'Inventory is empty'
                      : 'No matching vehicles'}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {vehicles.length === 0
                      ? 'All sample vehicles have been cleared. Click below to start adding your own live inventory.'
                      : 'Try clearing your search or location filter to see remaining units.'}
                  </p>
                  {vehicles.length === 0 && (
                    <button
                      type="button"
                      onClick={() => requestSwitchTab('add-car')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Your First Vehicle</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-slate-200 text-slate-600">
                        <th className="py-3 pl-3 pr-2 w-8">
                          <input
                            type="checkbox"
                            aria-label="Select all visible vehicles"
                            checked={
                              displayedInventory.length > 0 &&
                              displayedInventory.every((v) =>
                                selectedVehicleIds.includes(v.id)
                              )
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedVehicleIds(displayedInventory.map((v) => v.id));
                              } else {
                                setSelectedVehicleIds([]);
                              }
                            }}
                            className="rounded border-slate-300 cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Photo</th>
                        <th className="py-3 px-3 font-semibold whitespace-nowrap">Stock No.</th>
                        <th className="py-3 px-3 font-semibold">Vehicle</th>
                        <th className="py-3 px-3 font-semibold whitespace-nowrap">Yard / Grade</th>
                        <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">FOB (USD)</th>
                        <th className="py-3 px-3 font-semibold">Status</th>
                        {canManageUsers && (
                          <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                            Views
                          </th>
                        )}
                        <th className="py-3 pl-3 pr-4 font-semibold text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {displayedInventory.map((v) => {
                        const thumbSrc = v.imageUrl || v.galleryImages?.[0] || '';
                        const showThumb = Boolean(thumbSrc) && !brokenThumbIds[v.id];
                        return (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pl-3 pr-2">
                            <input
                              type="checkbox"
                              aria-label={`Select ${v.stockNo}`}
                              checked={selectedVehicleIds.includes(v.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedVehicleIds((prev) => [...prev, v.id]);
                                } else {
                                  setSelectedVehicleIds((prev) =>
                                    prev.filter((id) => id !== v.id)
                                  );
                                }
                              }}
                              className="rounded border-slate-300 cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-2.5 w-20 align-middle">
                            <button
                              type="button"
                              onClick={() => onViewVehiclePage(v)}
                              title={`Preview ${v.year} ${v.make} ${v.model}`}
                              className="block w-16 h-11 rounded-md overflow-hidden border border-slate-200 bg-slate-100 hover:border-slate-400 transition-colors cursor-pointer shrink-0"
                            >
                              {showThumb ? (
                                <img
                                  src={thumbSrc}
                                  alt={`${v.year} ${v.make} ${v.model}`}
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenThumbIds((prev) => ({
                                      ...prev,
                                      [v.id]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="w-full h-full flex items-center justify-center text-slate-400">
                                  <Car className="w-4 h-4" aria-hidden="true" />
                                </span>
                              )}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-950 whitespace-nowrap">
                            {v.stockNo}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="block font-semibold text-slate-900">
                              {v.year} {v.make} {v.model}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {v.chassisCode} · {v.mileageKm.toLocaleString()} km
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                            <span className="block">
                              {v.yardPort} · Grade {v.auctionGrade}
                            </span>
                            {v.availability === 'Port Balance' && v.portBalancePort && (
                              <span className="block text-[11px] font-semibold text-[#B91C1C]">
                                {v.trackingStage ? `${v.trackingStage} · ` : ''}
                                {v.portBalancePort}
                                {formatPortArrivalDate(v.portArrivalDate)
                                  ? ` · ETA ${formatPortArrivalDate(v.portArrivalDate)}`
                                  : ''}
                              </span>
                            )}
                            {v.availability === 'Port Balance' && v.vesselName && (
                              <span className="block text-[10px] text-slate-500">
                                {v.vesselName}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-950 tabular-nums whitespace-nowrap">
                            ${v.fobUsd.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={async () => {
                                const nextAvailability: Vehicle['availability'] =
                                  v.availability === 'Ready to Ship'
                                    ? 'New Arrival'
                                    : v.availability === 'New Arrival'
                                      ? 'Port Balance'
                                      : 'Ready to Ship';
                                const res = await onUpdateVehicle(
                                  {
                                    ...v,
                                    availability: nextAvailability,
                                    stockLocation:
                                      nextAvailability === 'Port Balance'
                                        ? v.stockLocation && v.stockLocation !== 'Japan Yard'
                                          ? v.stockLocation
                                          : 'Port Balance (At Port)'
                                        : 'Japan Yard',
                                  },
                                  { metadataOnly: true }
                                );
                                if (res && !res.savedToServer) {
                                  setActionToast(
                                    res.error || 'Could not update vehicle status in cloud.'
                                  );
                                }
                              }}
                              className="text-xs font-medium text-slate-700 underline underline-offset-2 hover:text-[#B91C1C] cursor-pointer"
                            >
                              {v.availability}
                            </button>
                          </td>
                          {canManageUsers && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <span
                                title={`Total visitor page views for ${v.stockNo}`}
                                className="inline-flex items-center justify-end gap-1 font-mono font-semibold text-slate-900 tabular-nums"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                <span>{getVehicleViewCount(v.id).toLocaleString()}</span>
                              </span>
                            </td>
                          )}
                          <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => startEditVehicle(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>Edit Post</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onViewVehiclePage(v)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded cursor-pointer"
                            >
                              View Page
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDeleteConfirm({
                                  title: 'Delete Vehicle?',
                                  message: `Are you sure you want to permanently delete ${v.year} ${v.make} ${v.model} (${v.stockNo}) from live stock?`,
                                  confirmLabel: 'Yes, Delete Vehicle',
                                  onConfirm: async () => {
                                    const res = await onDeleteVehicle(v.id);
                                    if (res && !res.savedToServer) {
                                      setActionToast(
                                        res.error ||
                                          `Could not delete ${v.stockNo} from cloud stock.`
                                      );
                                      return;
                                    }
                                    setSelectedVehicleIds((prev) =>
                                      prev.filter((id) => id !== v.id)
                                    );
                                    setActionToast(`Deleted ${v.year} ${v.make} ${v.model} (${v.stockNo}).`);
                                  },
                                })
                              }
                              aria-label={`Remove ${v.stockNo}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded cursor-pointer align-middle"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WORDPRESS-STYLE BLOG CMS */}
          {activeTab === 'blog-posts' && (
            <div className="space-y-6">
              {blogNotice && (
                <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{blogNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBlogNotice(null)}
                    className="text-slate-500 hover:text-slate-900 underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {blogError && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-3 text-xs text-amber-900 font-medium">
                  <span>{blogError}</span>
                  <button
                    type="button"
                    onClick={() => setBlogError(null)}
                    className="text-amber-800 hover:text-amber-950 underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* WordPress-Style Post Editor */}
              <form
                onSubmit={handleBlogSubmit}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                {/* Left: Main Content Editor */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-950">
                        {editingPostId ? 'Edit Blog Post' : 'Add New Blog Post'}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Create export guides, VIN inspection explainers, or Port Balance announcements.
                      </p>
                    </div>
                    {editingPostId && (
                      <button
                        type="button"
                        onClick={resetBlogEditor}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div>
                    <label htmlFor="wp-title" className="block text-xs font-semibold text-slate-700 mb-1">
                      Post Title *
                    </label>
                    <input
                      id="wp-title"
                      type="text"
                      required
                      value={blogTitle}
                      onChange={(e) => handleBlogTitleChange(e.target.value)}
                      placeholder="Enter article headline (e.g. How to Verify a Japanese VIN Report Before Bidding)..."
                      className="w-full px-3.5 py-2.5 text-sm font-display font-bold bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  <div>
                    <label htmlFor="wp-slug" className="block text-xs font-semibold text-slate-700 mb-1">
                      Permalink Slug
                    </label>
                    <div className="flex items-center bg-[#F8F9FA] border border-slate-300 rounded-lg overflow-hidden text-xs">
                      <span className="px-3 py-2 bg-slate-100 text-slate-500 font-mono border-r border-slate-300">
                        /blog/
                      </span>
                      <input
                        id="wp-slug"
                        type="text"
                        value={blogSlug}
                        onChange={(e) => {
                          setSlugManual(true);
                          setBlogSlug(toSlug(e.target.value));
                        }}
                        placeholder="article-url-slug"
                        className="flex-1 px-3 py-2 font-mono bg-transparent focus:outline-none text-slate-900"
                      />
                    </div>
                  </div>

                  {/* WordPress-Style Classic WYSIWYG Editor */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Article Body *
                    </label>
                    <WordPressBlogEditor
                      value={blogContent}
                      onChange={setBlogContent}
                      editorResetKey={String(blogEditorResetKey)}
                      activeCloudinaryConfig={activeCloudinaryConfig}
                    />
                  </div>

                  <div>
                    <label htmlFor="wp-excerpt" className="block text-xs font-semibold text-slate-700 mb-1">
                      Summary Excerpt (shown on Blog index cards)
                    </label>
                    <textarea
                      id="wp-excerpt"
                      rows={2}
                      value={blogExcerpt}
                      onChange={(e) => setBlogExcerpt(e.target.value)}
                      placeholder="Short 1–2 sentence summary (auto-generated from body if left blank)..."
                      className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>

                {/* Right: WordPress Publish & Media Sidebar */}
                <div className="lg:col-span-4 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-3 bg-[#0F172A] text-white">
                      <h3 className="font-display text-sm font-bold">Publish Settings</h3>
                    </div>
                    <div className="p-4 space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="wp-status" className="block font-semibold text-slate-700 mb-1">
                            Status
                          </label>
                          <select
                            id="wp-status"
                            value={blogStatus}
                            onChange={(e) =>
                              setBlogStatus(e.target.value as 'Published' | 'Draft')
                            }
                            className="w-full px-2.5 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          >
                            <option value="Published">Published</option>
                            <option value="Draft">Draft</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="wp-read" className="block font-semibold text-slate-700 mb-1">
                            Read (min)
                          </label>
                          <input
                            id="wp-read"
                            type="number"
                            min={1}
                            max={30}
                            value={blogReadMinutes}
                            onChange={(e) => setBlogReadMinutes(Number(e.target.value))}
                            className="w-full px-2.5 py-2 font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="wp-category" className="block font-semibold text-slate-700 mb-1">
                          Category
                        </label>
                        <select
                          id="wp-category"
                          value={blogCategory}
                          onChange={(e) => setBlogCategory(e.target.value as BlogCategory)}
                          className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                        >
                          <option value="Buying Guides">Buying Guides</option>
                          <option value="VIN & Inspection">VIN &amp; Inspection</option>
                          <option value="Port Balance">Port Balance</option>
                          <option value="Shipping & Ports">Shipping &amp; Ports</option>
                          <option value="Auction Tips">Auction Tips</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="wp-author" className="block font-semibold text-slate-700 mb-1">
                          Author Byline
                        </label>
                        <input
                          id="wp-author"
                          type="text"
                          value={blogAuthor}
                          onChange={(e) => setBlogAuthor(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label htmlFor="wp-tags" className="block font-semibold text-slate-700 mb-1">
                          Tags (comma-separated)
                        </label>
                        <input
                          id="wp-tags"
                          type="text"
                          value={blogTagsText}
                          onChange={(e) => setBlogTagsText(e.target.value)}
                          className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isSavingBlog}
                        className="w-full py-2.5 px-4 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {isSavingBlog
                          ? 'Saving Post...'
                          : editingPostId
                            ? 'Update Blog Post'
                            : blogStatus === 'Published'
                              ? 'Publish Post'
                              : 'Save as Draft'}
                      </button>
                    </div>
                  </div>

                  {/* Featured Image Panel */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-bold text-slate-950">
                      Featured Image
                    </h3>
                    <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                      <img
                        src={blogCoverImage}
                        alt="Featured cover preview"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Upload Featured Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleBlogCoverUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={blogCoverUrlInput}
                        onChange={(e) => setBlogCoverUrlInput(e.target.value)}
                        placeholder="Or paste image path/URL..."
                        className="flex-1 px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (blogCoverUrlInput.trim()) {
                            setBlogCoverImage(blogCoverUrlInput.trim());
                            setBlogCoverUrlInput('');
                          }
                        }}
                        className="px-3 py-1.5 font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* All Blog Posts Table (WordPress Posts List) */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-950">
                      All Blog Posts ({blogPosts.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Manage published articles, toggle drafts, edit copy, or preview live pages.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={blogSearch}
                        onChange={(e) => setBlogSearch(e.target.value)}
                        placeholder="Filter posts..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                      />
                    </div>
                    {blogPosts.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDeleteConfirm({
                            title: 'Clear All Blog Posts?',
                            message: `Are you sure you want to permanently delete all ${blogPosts.length} blog post(s)? This action cannot be undone.`,
                            confirmLabel: `Yes, Delete All (${blogPosts.length})`,
                            onConfirm: () => {
                              const count = blogPosts.length;
                              onClearAllBlogPosts();
                              setActionToast(`Deleted all ${count} blog posts.`);
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Clear All Posts</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FA] border-b border-slate-200 text-slate-600">
                        <th className="py-3 px-4 font-semibold">Article</th>
                        <th className="py-3 px-4 font-semibold">Category</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Date</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredBlogPosts.map((post) => (
                        <tr key={post.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={post.coverImage}
                                alt={post.title}
                                className="w-14 h-10 rounded object-cover bg-slate-100 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-950 truncate max-w-md">
                                  {post.title}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500 truncate max-w-md">
                                  /blog/{post.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                            {post.category}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateBlogPost({
                                  ...post,
                                  status:
                                    post.status === 'Published' ? 'Draft' : 'Published',
                                })
                              }
                              className={`font-mono font-semibold underline underline-offset-2 cursor-pointer ${
                                post.status === 'Published'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {post.status}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {post.publishedAt}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => onViewBlogPost(post)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded cursor-pointer"
                            >
                              <Eye className="w-3 h-3" aria-hidden="true" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditBlogPost(post)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDeleteConfirm({
                                  title: 'Delete Blog Post?',
                                  message: `Are you sure you want to permanently delete "${post.title}"?`,
                                  confirmLabel: 'Yes, Delete Post',
                                  onConfirm: () => {
                                    onDeleteBlogPost(post.id);
                                    setActionToast(`Deleted blog post "${post.title}".`);
                                  },
                                })
                              }
                              aria-label={`Delete post ${post.title}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded cursor-pointer align-middle"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: STAFF USER DETAILS & CLOUD ADMIN REGISTRY */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              {/* Signed-In User Detail Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold text-slate-950">
                      Active Staff Profile Details
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-700">
                    Authenticated Session
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div className="p-3.5 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                    <dt className="text-slate-500">Full Name</dt>
                    <dd className="font-display font-bold text-slate-950 mt-0.5 text-sm">
                      {currentUser.fullName}
                    </dd>
                  </div>
                  <div className="p-3.5 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                    <dt className="text-slate-500">Login ID / Account</dt>
                    <dd className="font-mono font-semibold text-slate-950 mt-0.5 break-all">
                      {currentUser.email}
                    </dd>
                  </div>
                  <div className="p-3.5 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                    <dt className="text-slate-500">Role</dt>
                    <dd className="font-semibold text-[#B91C1C] mt-0.5">
                      {currentUser.role}
                    </dd>
                  </div>
                  <div className="p-3.5 bg-[#F8F9FA] border border-slate-200 rounded-lg">
                    <dt className="text-slate-500">Assigned Desk</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5 truncate">
                      {currentUser.portDesk}
                    </dd>
                  </div>
                </dl>
              </div>

              {canManageUsers ? (
                <>
                  {/* Create Employee Account Without Sharing Owner Email */}
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <UserPlus className="w-5 h-5 text-slate-900" aria-hidden="true" />
                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-950">
                            Authorize Employee Portal Login (Owner Only)
                          </h2>
                          <p className="text-xs text-slate-500">
                            Only {PRIMARY_ADMIN_EMAIL} can add, edit, or delete staff accounts — regardless of Super Admin role.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setUserProvisionMode('gmail');
                            setUserError(null);
                            setNeedsEmailProviderSetup(false);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-md cursor-pointer ${
                            userProvisionMode === 'gmail'
                              ? 'bg-white text-slate-950 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Employee Own Gmail (Instant)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUserProvisionMode('username');
                            setUserError(null);
                            setNeedsEmailProviderSetup(false);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-md cursor-pointer ${
                            userProvisionMode === 'username'
                              ? 'bg-white text-slate-950 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Staff Username + Password
                        </button>
                      </div>
                    </div>

                    {userNotice && (
                      <div className="p-3 bg-[#F8F9FA] border border-emerald-200 rounded-lg text-xs text-emerald-800 font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{userNotice}</span>
                      </div>
                    )}

                    {createdEmployeeCard && (
                      <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display font-bold text-emerald-950 text-sm">
                            Employee Access Ready ({createdEmployeeCard.fullName})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const msg =
                                createdEmployeeCard.mode === 'gmail'
                                  ? `Pjs Venture Staff Portal Access\nURL: ${window.location.origin}/staff-portal\nSign in with Google using your own Gmail: ${createdEmployeeCard.loginId}\nRole: ${createdEmployeeCard.role}`
                                  : `Pjs Venture Staff Portal Login\nURL: ${window.location.origin}/staff-portal\nStaff Username: ${createdEmployeeCard.loginId}\nPassword: ${createdEmployeeCard.password || ''}\nRole: ${createdEmployeeCard.role}`;
                              navigator.clipboard?.writeText(msg);
                              setCopiedCreds(true);
                              setTimeout(() => setCopiedCreds(false), 2500);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{copiedCreds ? 'Copied Instructions' : 'Copy Login Details'}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono bg-white border border-emerald-200 rounded-lg p-3 text-slate-900">
                          <div>
                            <span className="block text-[10px] text-slate-500 font-sans">Portal URL</span>
                            <span>/staff-portal</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-500 font-sans">
                              {createdEmployeeCard.mode === 'gmail' ? 'Authorized Employee Gmail' : 'Staff Username'}
                            </span>
                            <span className="font-bold break-all">{createdEmployeeCard.loginId}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-500 font-sans">
                              {createdEmployeeCard.mode === 'gmail' ? 'Sign-In Method' : 'Password'}
                            </span>
                            <span className="font-bold">
                              {createdEmployeeCard.mode === 'gmail'
                                ? 'Click "Sign in with Google"'
                                : createdEmployeeCard.password}
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-emerald-900">
                          Safe to share: your personal owner Gmail is never revealed or accessible from this employee account.
                        </p>
                      </div>
                    )}

                    {userError && (
                      <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C] font-semibold space-y-2">
                        <p>{userError}</p>
                        {needsEmailProviderSetup && (
                          <p className="font-normal text-slate-800">
                            Quick 1-time Firebase setting: Open{' '}
                            <a
                              href={FIREBASE_AUTH_PROVIDERS_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#B91C1C] underline"
                            >
                              Firebase Authentication Sign-in Providers
                            </a>{' '}
                            → click <strong>Add new provider</strong> → select <strong>Email/Password</strong> → enable &amp; save.
                          </p>
                        )}
                      </div>
                    )}

                    {userProvisionMode === 'gmail' ? (
                      <form
                        onSubmit={handleAuthorizeEmployeeEmail}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
                      >
                        <div>
                          <label htmlFor="inv-name" className="block font-semibold text-slate-700 mb-1">
                            Employee Name *
                          </label>
                          <input
                            id="inv-name"
                            type="text"
                            required
                            value={newUserName}
                            onChange={(e) => setNewUserName(e.target.value)}
                            placeholder="e.g. Naseeb Saleem"
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="inv-email" className="block font-semibold text-slate-700 mb-1">
                            Employee&apos;s Own Gmail *
                          </label>
                          <input
                            id="inv-email"
                            type="email"
                            required
                            value={newUserEmail}
                            onChange={(e) => setNewUserEmail(e.target.value)}
                            placeholder="employee.own@gmail.com"
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="inv-role" className="block font-semibold text-slate-700 mb-1">
                            Role
                          </label>
                          <select
                            id="inv-role"
                            value={newUserRole}
                            onChange={(e) => setNewUserRole(e.target.value as StaffRole)}
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          >
                            <option value="Export Coordinator">Export Coordinator</option>
                            <option value="Blog Editor">Blog Editor</option>
                            <option value="Super Admin">Super Admin</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="inv-desk" className="block font-semibold text-slate-700 mb-1">
                            Office / Desk
                          </label>
                          <input
                            id="inv-desk"
                            type="text"
                            value={newUserDesk}
                            onChange={(e) => setNewUserDesk(e.target.value)}
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={creatingEmployee}
                            className="px-5 py-2.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {creatingEmployee ? 'Authorizing...' : 'Authorize Employee Gmail'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form
                        onSubmit={handleCreateEmployeeWithPassword}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
                      >
                        <div>
                          <label htmlFor="emp-name" className="block font-semibold text-slate-700 mb-1">
                            Employee Name *
                          </label>
                          <input
                            id="emp-name"
                            type="text"
                            required
                            value={newUserName}
                            onChange={(e) => setNewUserName(e.target.value)}
                            placeholder="e.g. Ali Raza"
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="emp-username" className="block font-semibold text-slate-700 mb-1">
                            Staff Username *
                          </label>
                          <input
                            id="emp-username"
                            type="text"
                            required
                            minLength={2}
                            value={newUserUsername}
                            onChange={(e) => setNewUserUsername(e.target.value)}
                            placeholder="e.g. ali.export"
                            className="w-full px-3 py-2 font-mono bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="emp-role" className="block font-semibold text-slate-700 mb-1">
                            Role
                          </label>
                          <select
                            id="emp-role"
                            value={newUserRole}
                            onChange={(e) => setNewUserRole(e.target.value as StaffRole)}
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          >
                            <option value="Export Coordinator">Export Coordinator</option>
                            <option value="Blog Editor">Blog Editor</option>
                            <option value="Super Admin">Super Admin</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="emp-desk" className="block font-semibold text-slate-700 mb-1">
                            Office / Desk
                          </label>
                          <input
                            id="emp-desk"
                            type="text"
                            value={newUserDesk}
                            onChange={(e) => setNewUserDesk(e.target.value)}
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="emp-pass" className="block font-semibold text-slate-700 mb-1">
                            Password (6+ chars) *
                          </label>
                          <input
                            id="emp-pass"
                            type="password"
                            required
                            minLength={6}
                            value={newUserPassword}
                            onChange={(e) => setNewUserPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-2 lg:col-span-5 flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={creatingEmployee}
                            className="px-5 py-2.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {creatingEmployee ? 'Creating Login...' : 'Create Employee Login'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Inline Edit Staff Modal/Panel (Owner Only) */}
                  {editingStaffTarget && (
                    <form
                      onSubmit={handleSaveEditStaff}
                      className="bg-amber-50/70 border border-amber-300 rounded-xl p-5 space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-bold text-slate-950">
                          Edit Staff Account ({editingStaffTarget.loginLabel})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingStaffTarget(null)}
                          className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                          aria-label="Cancel staff edit"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label htmlFor="edit-staff-name" className="block font-semibold text-slate-700 mb-1">
                            Full Name *
                          </label>
                          <input
                            id="edit-staff-name"
                            type="text"
                            required
                            value={editingStaffTarget.fullName}
                            onChange={(e) =>
                              setEditingStaffTarget((prev) =>
                                prev ? { ...prev, fullName: e.target.value } : null
                              )
                            }
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label htmlFor="edit-staff-role" className="block font-semibold text-slate-700 mb-1">
                            Role
                          </label>
                          <select
                            id="edit-staff-role"
                            value={editingStaffTarget.role}
                            onChange={(e) =>
                              setEditingStaffTarget((prev) =>
                                prev ? { ...prev, role: e.target.value as StaffRole } : null
                              )
                            }
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="Export Coordinator">Export Coordinator</option>
                            <option value="Blog Editor">Blog Editor</option>
                            <option value="Super Admin">Super Admin</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="edit-staff-desk" className="block font-semibold text-slate-700 mb-1">
                            Office / Desk
                          </label>
                          <input
                            id="edit-staff-desk"
                            type="text"
                            value={editingStaffTarget.portDesk}
                            onChange={(e) =>
                              setEditingStaffTarget((prev) =>
                                prev ? { ...prev, portDesk: e.target.value } : null
                              )
                            }
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingStaffTarget(null)}
                          className="px-4 py-2 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingStaffEdit}
                          className="px-4 py-2 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {savingStaffEdit ? 'Saving...' : 'Save Changes'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Cloud Staff Directory Table */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200">
                      <h3 className="font-display text-base font-bold text-slate-950">
                        Authorized Staff Accounts ({cloudAdmins.length + staffInvites.length + 1})
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F9FA] border-b border-slate-200 text-slate-600">
                            <th className="py-3 px-4 font-semibold">Name</th>
                            <th className="py-3 px-4 font-semibold">Staff Login ID / Gmail</th>
                            <th className="py-3 px-4 font-semibold">Role</th>
                            <th className="py-3 px-4 font-semibold">Desk</th>
                            <th className="py-3 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          <tr className="bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-slate-950 whitespace-nowrap">
                              Store Owner (Primary)
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                              {PRIMARY_ADMIN_EMAIL}
                            </td>
                            <td className="py-3 px-4 font-medium text-[#B91C1C] whitespace-nowrap">
                              Super Admin (Owner)
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              Yokohama HQ
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-400">
                              Protected
                            </td>
                          </tr>
                          {staffInvites.map((inv) => (
                            <tr key={`inv-${inv.id}`} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-semibold text-slate-950 whitespace-nowrap">
                                {inv.fullName}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                                {inv.email} (Google Sign-In)
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                                {inv.role}
                              </td>
                              <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                                {inv.portDesk || 'Export Desk'}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {inv.email !== firebaseUser.email?.toLowerCase() ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingStaffTarget({
                                          kind: 'invite',
                                          id: inv.id,
                                          loginLabel: inv.email,
                                          fullName: inv.fullName,
                                          role: inv.role,
                                          portDesk: inv.portDesk || 'Yokohama Export Desk',
                                        })
                                      }
                                      aria-label={`Edit ${inv.fullName}`}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingDeleteConfirm({
                                          title: 'Remove Staff Access?',
                                          message: `Are you sure you want to remove ${inv.fullName} (${inv.email}) from the authorized staff list?`,
                                          confirmLabel: 'Yes, Remove Access',
                                          onConfirm: () => handleDeleteStaffInvite(inv.id),
                                        })
                                      }
                                      aria-label={`Revoke access ${inv.fullName}`}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="font-mono text-[11px] text-slate-400">
                                    Current
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                          {cloudAdmins.map((u) => (
                            <tr key={u.uid} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-semibold text-slate-950 whitespace-nowrap">
                                {u.fullName}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                                {u.username ? `${u.username} (Staff Login)` : u.email}
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                                {u.role}
                              </td>
                              <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                                {u.portDesk || 'Export Desk'}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {u.uid !== firebaseUser.uid ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingStaffTarget({
                                          kind: 'admin',
                                          id: u.uid,
                                          loginLabel: u.username || u.email,
                                          fullName: u.fullName,
                                          role: u.role,
                                          portDesk: u.portDesk || 'Yokohama Export Desk',
                                        })
                                      }
                                      aria-label={`Edit ${u.fullName}`}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" aria-hidden="true" />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingDeleteConfirm({
                                          title: 'Remove Staff Account?',
                                          message: `Are you sure you want to revoke staff portal access for ${u.fullName} (${u.username || u.email})?`,
                                          confirmLabel: 'Yes, Remove User',
                                          onConfirm: () => handleDeleteCloudAdmin(u.uid),
                                        })
                                      }
                                      aria-label={`Revoke access ${u.fullName}`}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B91C1C] bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="font-mono text-[11px] text-slate-400">
                                    Current
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-900">
                    Owner-Only User Management
                  </p>
                  <p>
                    Only the Store Owner (<span className="font-mono font-semibold text-slate-800">{PRIMARY_ADMIN_EMAIL}</span>) can add, edit, or delete employee login accounts, regardless of Super Admin role.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CUSTOMER LOGINS & BUYER CRM DIRECTORY (STRICTLY PRIMARY OWNER ONLY) */}
          {activeTab === 'customers' && canManageUsers && (() => {
            const nowMs = Date.now();
            const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
            const enrichedCustomers = customersList.map((customer) => {
              const lowerEmail = customer.email.trim().toLowerCase();
              const linkedInquiries = queries.filter(
                (q) =>
                  q.customerUid === customer.uid ||
                  (lowerEmail &&
                    q.email &&
                    q.email.trim().toLowerCase() === lowerEmail)
              );
              const linkedFavorites = customer.favoriteVehicleIds
                .map((fid) => vehicles.find((v) => v.id === fid))
                .filter((v): v is Vehicle => Boolean(v));
              const port = DESTINATION_PORTS.find(
                (p) => p.id === customer.preferredPortId
              );
              const inquiryPortText =
                linkedInquiries.find((i) => i.destinationPort?.trim())
                  ?.destinationPort?.trim() || '';
              const matchedPortFromInquiry = !port && inquiryPortText
                ? DESTINATION_PORTS.find((p) =>
                    inquiryPortText
                      .toLowerCase()
                      .includes(p.portName.toLowerCase())
                  )
                : undefined;
              const resolvedPort = port || matchedPortFromInquiry;
              const displayPort = resolvedPort
                ? `${resolvedPort.portName}, ${resolvedPort.country}`
                : inquiryPortText;
              const displayCountry =
                customer.country.trim() ||
                resolvedPort?.country ||
                (inquiryPortText.includes(',')
                  ? inquiryPortText.split(',').pop()?.trim() || ''
                  : '');
              const displayWhatsApp =
                customer.phoneWhatsApp.trim() ||
                linkedInquiries
                  .find(
                    (i) => i.phoneWhatsApp?.trim() && !i.phoneWhatsApp.includes('@')
                  )
                  ?.phoneWhatsApp?.trim() ||
                '';
              const displayCompany =
                customer.companyName.trim() ||
                linkedInquiries.find((i) => i.companyName?.trim())
                  ?.companyName?.trim() ||
                '';
              const displayShippingMethod = customer.preferredPortId
                ? customer.preferredShippingMethod
                : linkedInquiries.find((i) => i.shippingMethod)?.shippingMethod ||
                  customer.preferredShippingMethod;

              const loginCount =
                typeof customer.loginCount === 'number' && customer.loginCount >= 1
                  ? customer.loginCount
                  : 1;
              const lastTs = Date.parse(
                customer.lastLoginAt || customer.updatedAt || ''
              ) || 0;
              const isActiveWeek = lastTs > 0 && nowMs - lastTs <= sevenDaysMs;
              const hasCompleteContact = Boolean(
                displayWhatsApp && displayCountry
              );
              return {
                customer,
                linkedInquiries,
                linkedFavorites,
                resolvedPort,
                displayPort,
                displayCountry,
                displayWhatsApp,
                displayCompany,
                displayShippingMethod,
                loginCount,
                lastTs,
                isActiveWeek,
                hasCompleteContact,
              };
            });

            const totalBuyerSessions = enrichedCustomers.reduce(
              (sum, item) => sum + item.loginCount,
              0
            );
            const activeThisWeekCount = enrichedCustomers.filter(
              (item) => item.isActiveWeek
            ).length;
            const repeatVisitorsCount = enrichedCustomers.filter(
              (item) => item.loginCount >= 2
            ).length;
            const highIntentCount = enrichedCustomers.filter(
              (item) =>
                item.linkedInquiries.length > 0 ||
                item.linkedFavorites.length > 0
            ).length;

            const countryCounts = new Map<string, number>();
            for (const item of enrichedCustomers) {
              const cName = item.displayCountry.trim();
              if (cName) {
                countryCounts.set(cName, (countryCounts.get(cName) || 0) + 1);
              }
            }
            let topCountryLabel = '—';
            let topCountryCount = 0;
            countryCounts.forEach((cnt, name) => {
              if (cnt > topCountryCount) {
                topCountryCount = cnt;
                topCountryLabel = name;
              }
            });

            const filteredCustomers = enrichedCustomers
              .filter(({ customer, linkedInquiries, linkedFavorites, displayPort, displayCountry, displayWhatsApp, displayCompany, loginCount, hasCompleteContact }) => {
                if (customerSegment === 'with-inquiries' && linkedInquiries.length === 0) {
                  return false;
                }
                if (customerSegment === 'with-favorites' && linkedFavorites.length === 0) {
                  return false;
                }
                if (customerSegment === 'repeat-logins' && loginCount < 2) {
                  return false;
                }
                if (customerSegment === 'incomplete' && hasCompleteContact) {
                  return false;
                }
                if (!customerSearch.trim()) return true;
                const q = customerSearch.trim().toLowerCase();
                const hay = [
                  customer.fullName,
                  customer.email,
                  displayCompany,
                  displayWhatsApp,
                  displayCountry,
                  customer.consigneeAddress,
                  displayPort,
                  customer.preferredPortId,
                  customer.uid,
                ]
                  .join(' ')
                  .toLowerCase();
                return hay.includes(q);
              })
              .sort((a, b) => {
                if (customerSort === 'most-logins') {
                  return b.loginCount - a.loginCount || b.lastTs - a.lastTs;
                }
                if (customerSort === 'most-favorites') {
                  return (
                    b.linkedFavorites.length - a.linkedFavorites.length ||
                    b.linkedInquiries.length - a.linkedInquiries.length
                  );
                }
                if (customerSort === 'name-asc') {
                  return a.customer.fullName.localeCompare(b.customer.fullName);
                }
                return b.lastTs - a.lastTs;
              });

            const formatDateTime = (iso?: string) => {
              if (!iso) return '—';
              const d = new Date(iso);
              if (Number.isNaN(d.getTime())) return '—';
              return d.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });
            };

            const handleExportCustomersCsv = () => {
              const escapeCsv = (val: string | number) => {
                const s = String(val ?? '');
                if (/[",\n\r]/.test(s)) {
                  return `"${s.replace(/"/g, '""')}"`;
                }
                return s;
              };
              const headers = [
                'Full Name',
                'Email',
                'Company',
                'WhatsApp / Phone',
                'Country',
                'Preferred Port',
                'Shipping Method',
                'Currency',
                'Consignee Address',
                'Login Count',
                'First Login',
                'Last Login',
                'Favorites Count',
                'Inquiries Count',
              ];
              const rows = filteredCustomers.map((item) => [
                item.customer.fullName,
                item.customer.email,
                item.displayCompany,
                item.displayWhatsApp,
                item.displayCountry,
                item.displayPort || item.customer.preferredPortId,
                item.displayShippingMethod,
                item.customer.preferredCurrency,
                item.customer.consigneeAddress,
                item.loginCount,
                item.customer.firstLoginAt || '',
                item.customer.lastLoginAt || item.customer.updatedAt || '',
                item.linkedFavorites.length,
                item.linkedInquiries.length,
              ]);
              const csvContent = [
                headers.map(escapeCsv).join(','),
                ...rows.map((r) => r.map(escapeCsv).join(',')),
              ].join('\n');
              const blob = new Blob([csvContent], {
                type: 'text/csv;charset=utf-8;',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `pjs-customers-${new Date().toISOString().slice(0, 10)}.csv`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            };

            return (
              <div className="space-y-5">
                {/* Private Owner Header Banner */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                      <h2 className="font-display text-lg font-bold text-slate-950">
                        Registered Customer Logins &amp; Buyer Directory
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600">
                      Private Store Owner CRM — visible strictly to{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {PRIMARY_ADMIN_EMAIL}
                      </span>
                      . Hidden from all other staff &amp; Super Admins.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={filteredCustomers.length === 0}
                    onClick={handleExportCustomersCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-[#F8F9FA] hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export CSV ({filteredCustomers.length})</span>
                  </button>
                </div>

                {/* Owner-Only Customer Analytics KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Logged-In Customers
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-slate-950 tabular-nums">
                      {customersList.length}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                      {totalBuyerSessions} total buyer logins
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Active Last 7 Days
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                      {activeThisWeekCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Recent portal sign-ins
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Repeat Buyers (2+)
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-slate-950 tabular-nums">
                      {repeatVisitorsCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Returning accounts
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      High-Intent Leads
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                      {highIntentCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Inquired or saved cars
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 lg:col-span-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Top Buyer Country
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-slate-950 truncate">
                      {topCountryLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                      {topCountryCount > 0
                        ? `${topCountryCount} buyer(s)`
                        : 'No country saved yet'}
                    </p>
                  </div>
                </div>

                {/* Search, Segment Filters & Sort Toolbar */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search customer name, email, WhatsApp, company, country..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#B91C1C]"
                      />
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <label htmlFor="customer-sort" className="text-slate-600 font-medium">
                        Sort:
                      </label>
                      <select
                        id="customer-sort"
                        value={customerSort}
                        onChange={(e) =>
                          setCustomerSort(
                            e.target.value as
                              | 'latest-login'
                              | 'most-logins'
                              | 'most-favorites'
                              | 'name-asc'
                          )
                        }
                        className="px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:border-[#B91C1C]"
                      >
                        <option value="latest-login">Latest Login</option>
                        <option value="most-logins">Most Logins</option>
                        <option value="most-favorites">Most Favorites</option>
                        <option value="name-asc">Name (A–Z)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {[
                      { id: 'all', label: `All Customers (${enrichedCustomers.length})` },
                      {
                        id: 'with-inquiries',
                        label: `Submitted Inquiries (${
                          enrichedCustomers.filter((i) => i.linkedInquiries.length > 0).length
                        })`,
                      },
                      {
                        id: 'with-favorites',
                        label: `Saved Favorites (${
                          enrichedCustomers.filter((i) => i.linkedFavorites.length > 0).length
                        })`,
                      },
                      {
                        id: 'repeat-logins',
                        label: `Repeat Logins (${repeatVisitorsCount})`,
                      },
                      {
                        id: 'incomplete',
                        label: `Missing WhatsApp/Country (${
                          enrichedCustomers.filter((i) => !i.hasCompleteContact).length
                        })`,
                      },
                    ].map((seg) => (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() =>
                          setCustomerSegment(
                            seg.id as
                              | 'all'
                              | 'with-inquiries'
                              | 'with-favorites'
                              | 'repeat-logins'
                              | 'incomplete'
                          )
                        }
                        className={`px-3 py-1.5 font-semibold rounded-md border transition-colors cursor-pointer ${
                          customerSegment === seg.id
                            ? 'bg-slate-950 text-white border-slate-950'
                            : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {seg.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customers Directory Table */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  {customersLoading && customersList.length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      Loading registered buyer profiles...
                    </div>
                  ) : filteredCustomers.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <UserCheck
                        className="w-8 h-8 text-slate-300 mx-auto"
                        aria-hidden="true"
                      />
                      <p className="font-display text-sm font-bold text-slate-900">
                        {customersList.length === 0
                          ? 'No customers have logged in yet'
                          : 'No customers match this filter'}
                      </p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        {customersList.length === 0
                          ? 'As soon as buyers sign in via the Customer Portal, their account details, WhatsApp, preferred port, login count, and saved cars appear here automatically.'
                          : 'Try clearing the search term or switching back to All Customers.'}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#F8F9FA] text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Customer &amp; Company</th>
                            <th className="py-3 px-4 font-semibold">WhatsApp &amp; Port</th>
                            <th className="py-3 px-4 font-semibold">Logins &amp; Last Seen</th>
                            <th className="py-3 px-4 font-semibold">Portal Activity</th>
                            <th className="py-3 px-4 font-semibold text-right">Follow-Up</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCustomers.map(
                            ({
                              customer,
                              linkedInquiries,
                              linkedFavorites,
                              displayPort,
                              displayCountry,
                              displayWhatsApp,
                              displayCompany,
                              displayShippingMethod,
                              loginCount,
                              isActiveWeek,
                            }) => {
                              const isExpanded = expandedCustomerUid === customer.uid;
                              const waDigits = displayWhatsApp.replace(/[^0-9]/g, '');
                              const initials = (customer.fullName || customer.email || 'B')
                                .trim()
                                .slice(0, 2)
                                .toUpperCase();
                              return (
                                <Fragment key={customer.uid}>
                                  <tr
                                    className={`transition-colors ${
                                      isExpanded ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                                    }`}
                                  >
                                    <td className="py-3.5 px-4 align-top">
                                      <div className="flex items-start gap-2.5">
                                        {customer.photoUrl ? (
                                          <img
                                            src={customer.photoUrl}
                                            alt={customer.fullName}
                                            referrerPolicy="no-referrer"
                                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                                            {initials}
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-semibold text-slate-950">
                                              {customer.fullName || 'Registered Buyer'}
                                            </span>
                                            {isActiveWeek && (
                                              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                                                Active 7d
                                              </span>
                                            )}
                                          </div>
                                          <p className="font-mono text-[11px] text-slate-600 break-all">
                                            {customer.email || 'No email'}
                                          </p>
                                          {displayCompany && (
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                              {displayCompany}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-4 align-top">
                                      <div className="space-y-0.5">
                                        <p className="font-mono font-semibold text-slate-900">
                                          {displayWhatsApp || '—'}
                                        </p>
                                        <p className="text-slate-600 flex items-center gap-1">
                                          <Globe className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                          <span>{displayCountry || 'Country not set'}</span>
                                        </p>
                                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                          <Ship className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                          <span>
                                            {displayPort
                                              ? `${displayPort} · ${displayShippingMethod}`
                                              : displayShippingMethod}
                                          </span>
                                        </p>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                      <p className="font-mono font-bold text-slate-950 tabular-nums">
                                        {loginCount} {loginCount === 1 ? 'login' : 'logins'}
                                      </p>
                                      <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                                        Last: {formatDateTime(customer.lastLoginAt || customer.updatedAt)}
                                      </p>
                                      <p className="text-[10px] text-slate-400 tabular-nums">
                                        First: {formatDateTime(customer.firstLoginAt)}
                                      </p>
                                    </td>

                                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                      <div className="flex flex-col gap-1">
                                        <span className="inline-flex items-center gap-1 text-slate-800 font-mono tabular-nums">
                                          <Heart className="w-3 h-3 text-[#B91C1C]" aria-hidden="true" />
                                          <span>{linkedFavorites.length} saved car(s)</span>
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-slate-800 font-mono tabular-nums">
                                          <Inbox className="w-3 h-3 text-slate-500" aria-hidden="true" />
                                          <span>{linkedInquiries.length} inquiry(ies)</span>
                                        </span>
                                        <span className="text-[10px] font-mono text-slate-500">
                                          Currency: {customer.preferredCurrency || 'USD'}
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-1.5">
                                        {waDigits && (
                                          <a
                                            href={`https://wa.me/${waDigits}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Chat on WhatsApp"
                                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer"
                                          >
                                            <MessageCircle className="w-3 h-3" aria-hidden="true" />
                                            <span>WhatsApp</span>
                                          </a>
                                        )}
                                        {customer.email && (
                                          <a
                                            href={`mailto:${encodeURIComponent(customer.email)}`}
                                            title="Email customer"
                                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                                          >
                                            <Mail className="w-3 h-3" aria-hidden="true" />
                                            <span>Email</span>
                                          </a>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedCustomerUid(
                                              isExpanded ? null : customer.uid
                                            )
                                          }
                                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
                                            isExpanded
                                              ? 'bg-slate-950 text-white border-slate-950'
                                              : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-100'
                                          }`}
                                        >
                                          <Eye className="w-3 h-3" aria-hidden="true" />
                                          <span>{isExpanded ? 'Hide Details' : 'Full Details'}</span>
                                        </button>
                                      </div>
                                    </td>
                                  </tr>

                                  {isExpanded && (
                                    <tr key={`${customer.uid}-detail`} className="bg-[#F8F9FA]">
                                      <td colSpan={5} className="p-4 border-t border-slate-200">
                                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                          {/* 1. Consignee & Full Account Data */}
                                          <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                                            <p className="font-display font-bold text-slate-950 text-xs border-b border-slate-100 pb-1.5">
                                              Buyer Consignee &amp; Export Profile
                                            </p>
                                            <dl className="space-y-1.5 text-[11px]">
                                              <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">Customer UID:</dt>
                                                <dd className="font-mono text-slate-800 break-all text-right">
                                                  {customer.uid}
                                                </dd>
                                              </div>
                                              <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">Company:</dt>
                                                <dd className="font-semibold text-slate-900 text-right">
                                                  {displayCompany || 'Not provided'}
                                                </dd>
                                              </div>
                                              <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">WhatsApp:</dt>
                                                <dd className="font-mono font-semibold text-slate-900 text-right">
                                                  {displayWhatsApp || 'Not provided'}
                                                </dd>
                                              </div>
                                              <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">Destination Port:</dt>
                                                <dd className="font-semibold text-slate-900 text-right">
                                                  {displayPort || 'Not selected'}
                                                </dd>
                                              </div>
                                              <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">Freight &amp; Currency:</dt>
                                                <dd className="font-mono text-slate-900 text-right">
                                                  {displayShippingMethod} · {customer.preferredCurrency || 'USD'}
                                                </dd>
                                              </div>
                                              <div className="pt-1 border-t border-slate-100">
                                                <dt className="text-slate-500 mb-0.5">Consignee Address:</dt>
                                                <dd className="text-slate-800 whitespace-pre-line bg-[#F8F9FA] border border-slate-200 rounded p-2">
                                                  {customer.consigneeAddress || 'No consignee address saved yet.'}
                                                </dd>
                                              </div>
                                            </dl>
                                          </div>

                                          {/* 2. Saved Favorite Vehicles */}
                                          <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                                            <p className="font-display font-bold text-slate-950 text-xs border-b border-slate-100 pb-1.5">
                                              Saved Favorite Vehicles ({linkedFavorites.length})
                                            </p>
                                            {linkedFavorites.length === 0 ? (
                                              <p className="text-[11px] text-slate-500 py-4 text-center">
                                                No active stock vehicles saved in favorites.
                                              </p>
                                            ) : (
                                              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                                {linkedFavorites.map((fav) => (
                                                  <div
                                                    key={fav.id}
                                                    className="p-2 border border-slate-200 rounded flex items-center justify-between gap-2 bg-[#F8F9FA]"
                                                  >
                                                    <div className="min-w-0">
                                                      <p className="font-semibold text-slate-950 truncate">
                                                        {fav.year} {fav.make} {fav.model}
                                                      </p>
                                                      <p className="font-mono text-[10px] text-slate-500 tabular-nums">
                                                        {fav.stockNo} · FOB ${fav.fobUsd.toLocaleString()}
                                                      </p>
                                                    </div>
                                                    <button
                                                      type="button"
                                                      onClick={() => onViewVehiclePage(fav)}
                                                      className="px-2 py-1 text-[10px] font-semibold text-[#B91C1C] bg-white border border-slate-200 hover:bg-red-50 rounded shrink-0 cursor-pointer"
                                                    >
                                                      View Car
                                                    </button>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>

                                          {/* 3. Linked Inquiries & Proforma Requests */}
                                          <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2">
                                            <p className="font-display font-bold text-slate-950 text-xs border-b border-slate-100 pb-1.5">
                                              Submitted Inquiries ({linkedInquiries.length})
                                            </p>
                                            {linkedInquiries.length === 0 ? (
                                              <p className="text-[11px] text-slate-500 py-4 text-center">
                                                No inquiries matched to this buyer yet.
                                              </p>
                                            ) : (
                                              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                                {linkedInquiries.map((inq) => (
                                                  <div
                                                    key={inq.id}
                                                    className="p-2 border border-slate-200 rounded bg-[#F8F9FA] space-y-1"
                                                  >
                                                    <div className="flex items-center justify-between gap-2">
                                                      <span className="font-mono font-bold text-slate-950">
                                                        {inq.referenceId}
                                                      </span>
                                                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-slate-300 bg-white text-slate-800">
                                                        {inq.status}
                                                      </span>
                                                    </div>
                                                    <p className="text-[11px] font-medium text-slate-800 truncate">
                                                      {inq.subject}
                                                    </p>
                                                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                                                      <span>{inq.destinationPort}</span>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedQueryId(inq.id);
                                                          requestSwitchTab('queries');
                                                        }}
                                                        className="font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                                                      >
                                                        Open Inquiry →
                                                      </button>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </Fragment>
                              );
                            }
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Unsaved Changes Confirmation Modal */}
      {pendingLeaveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="unsaved-confirm-title"
                  className="font-display text-base font-bold text-slate-950"
                >
                  Leave Without Saving?
                </h2>
                <p className="text-xs text-slate-500">
                  Unsaved changes in {pendingLeaveConfirm.sourceLabel}
                </p>
              </div>
            </div>
            <div className="px-5 py-4 text-xs text-slate-700 leading-relaxed">
              Are you sure you want to leave <strong>{pendingLeaveConfirm.sourceLabel}</strong> and go to{' '}
              <strong>{pendingLeaveConfirm.destinationLabel}</strong>? Any unsaved entries or uploaded edits on this tab will be discarded.
            </div>
            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex items-center justify-end gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setPendingLeaveConfirm(null)}
                className="px-4 py-2 font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Stay Here
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingLeaveConfirm.onConfirm;
                  setPendingLeaveConfirm(null);
                  action();
                }}
                className="px-4 py-2 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
              >
                Leave &amp; Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Delete / Clear "Are you sure?" Confirmation Modal */}
      {pendingDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-red-100 text-[#B91C1C] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="delete-confirm-title"
                  className="font-display text-base font-bold text-slate-950"
                >
                  {pendingDeleteConfirm.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Please confirm before deleting
                </p>
              </div>
            </div>
            <div className="px-5 py-4 text-xs text-slate-700 leading-relaxed">
              {pendingDeleteConfirm.message}
            </div>
            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex items-center justify-end gap-2.5 text-xs">
              <button
                type="button"
                disabled={isExecutingDelete}
                onClick={() => setPendingDeleteConfirm(null)}
                className="px-4 py-2 font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isExecutingDelete}
                onClick={async () => {
                  const action = pendingDeleteConfirm.onConfirm;
                  setIsExecutingDelete(true);
                  try {
                    await action();
                  } finally {
                    setIsExecutingDelete(false);
                    setPendingDeleteConfirm(null);
                  }
                }}
                className="px-4 py-2 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isExecutingDelete
                  ? 'Deleting...'
                  : pendingDeleteConfirm.confirmLabel || 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
