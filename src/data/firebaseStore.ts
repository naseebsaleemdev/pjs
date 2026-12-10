import {
  createUserWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  emailToStaffInviteId,
  getStaffCreatorAuth,
  handleFirestoreError,
  isPrimaryOwnerUser,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
  staffLoginIdToEmail,
} from '../firebase';
import {
  AuctionSheetPanelMarks,
  BlogPost,
  ChassisInspectionReport,
  CustomerProfile,
  MAX_VEHICLE_GALLERY_PHOTOS,
  PortalQuery,
  QueryStatus,
  ShippingMethod,
  StaffRole,
  Vehicle,
  VehicleAuctionSheet,
} from '../types/vehicle';
import {
  drawImageHighQuality,
  encodeCanvasCompact,
} from '../utils/vehicleImageTools';
import { dedupeVehicles, sanitizeVehicleDocId } from '../utils/vehicleDedupe';
import {
  normalizeBodyType,
  normalizeMakeName,
  normalizeMultilinePlainText,
  normalizePlainText,
} from '../utils/textNormalize';

export interface CloudAdminRecord {
  uid: string;
  email: string;
  username?: string;
  fullName: string;
  role: StaffRole;
  portDesk?: string;
  createdAt?: string;
}

export interface CloudInventorySnapshot {
  initialized: boolean;
  vehicles: Vehicle[];
  duplicateIds: string[];
}

export async function getAuthorizedAdminProfile(
  user: User | null
): Promise<CloudAdminRecord | null> {
  if (!user) return null;
  if (
    user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() &&
    user.emailVerified
  ) {
    return {
      uid: user.uid,
      email: user.email || PRIMARY_ADMIN_EMAIL,
      fullName: user.displayName || 'Primary Owner',
      role: 'Super Admin',
      portDesk: 'Yokohama HQ · Owner',
    };
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        uid: snap.id,
        email: String(data.email || user.email || ''),
        ...(data.username ? { username: String(data.username) } : {}),
        fullName: String(data.fullName || user.displayName || 'Staff Member'),
        role: (data.role as StaffRole) || 'Export Coordinator',
        ...(data.portDesk ? { portDesk: String(data.portDesk) } : {}),
      };
    }

    if (user.email && user.emailVerified) {
      const normalizedEmail = user.email.trim().toLowerCase();
      const inviteId = emailToStaffInviteId(normalizedEmail);
      if (inviteId.length >= 3 && inviteId.length <= 128) {
        const inviteSnap = await getDoc(doc(db, 'staff_invites', inviteId));
        if (inviteSnap.exists()) {
          const invite = inviteSnap.data() as Record<string, unknown>;
          if (String(invite.email || '').toLowerCase() === normalizedEmail) {
            return {
              uid: user.uid,
              email: normalizedEmail,
              fullName: String(invite.fullName || user.displayName || 'Staff Member'),
              role: (invite.role as StaffRole) || 'Export Coordinator',
              ...(invite.portDesk ? { portDesk: String(invite.portDesk) } : {}),
            };
          }
        }
      }
    }

    return null;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('permission')
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  const profile = await getAuthorizedAdminProfile(user);
  return profile !== null;
}

async function fitImageDataUrl(
  rawUrl: string,
  maxDimension: number,
  maxChars: number
): Promise<string> {
  if (!rawUrl) return '';
  if (!rawUrl.startsWith('data:image/')) {
    return rawUrl.slice(0, maxChars);
  }
  if (rawUrl.length <= maxChars) return rawUrl;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Selected photo is too large for upload. Please choose a smaller image.');
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = rawUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) {
      throw new Error('Could not read photo dimensions.');
    }

    let dim = maxDimension;
    let quality = 0.86;
    let result = rawUrl;

    for (let attempt = 0; attempt < 10; attempt++) {
      const scale = Math.min(1, dim / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      drawImageHighQuality(ctx, img, 0, 0, w, h, targetW, targetH);

      const encoded = encodeCanvasCompact(canvas, quality);
      if (encoded) {
        result = encoded;
      }
      if (result.length <= maxChars) {
        return result;
      }
      dim = Math.max(240, Math.round(dim * 0.84));
      quality = Math.max(0.46, quality - 0.05);
    }

    if (result.length > maxChars) {
      throw new Error('One of the photos is too large to save to the cloud. Please upload a smaller photo.');
    }
    return result;
  } catch (err) {
    if (rawUrl.length <= maxChars) return rawUrl;
    throw err instanceof Error
      ? err
      : new Error('One of the selected photos could not be compressed for cloud upload.');
  }
}

function sanitizeVehicleId(rawId: string): string {
  return sanitizeVehicleDocId(rawId);
}

const ALLOWED_FUELS = new Set(['Petrol', 'Gasoline', 'Diesel', 'Hybrid', 'Electric']);
const ALLOWED_TRANSMISSIONS = new Set(['Automatic', 'CVT', 'Manual']);
const ALLOWED_DRIVES = new Set(['4WD', '2WD', 'AWD', 'RWD', 'FWD']);
const ALLOWED_STEERING = new Set(['RHD', 'LHD']);
const ALLOWED_YARDS = new Set(['Yokohama', 'Nagoya', 'Kobe', 'Hakata', 'Osaka']);
const ALLOWED_AGENCIES = new Set(['JEVIC', 'JAAI', 'QISJ']);
const ALLOWED_AVAILABILITY = new Set(['Ready to Ship', 'New Arrival', 'Port Balance']);
const ALLOWED_STOCK_LOCATIONS = new Set([
  'Japan Yard',
  'Port Balance (At Port)',
  'Port Balance (In Transit)',
]);
const ALLOWED_TRACKING_STAGES = new Set([
  'In Transit',
  'At Port',
  'Customs Clearing',
  'Ready for Pickup',
]);
const ALLOWED_SHIPPING_METHODS = new Set(['Ro-Ro Vessel', 'Container (20ft)']);

function sanitizeVehicleDocPayload(
  vehicle: Vehicle,
  safeVehicleId: string,
  coverImageUrl: string,
  photoCount: number,
  inlineUrlsOnly: string[]
): Record<string, unknown> {
  const rawYear = Math.round(Number(vehicle.year));
  const safeYear = Number.isFinite(rawYear)
    ? Math.min(2030, Math.max(1980, rawYear))
    : 2020;

  const rawMonth = Math.round(Number(vehicle.month));
  const safeMonth = Number.isFinite(rawMonth)
    ? Math.min(12, Math.max(1, rawMonth))
    : 1;

  const rawEngine = Math.round(Number(vehicle.engineCc));
  const safeEngine = Number.isFinite(rawEngine)
    ? Math.min(25000, Math.max(0, rawEngine))
    : 0;

  const rawMileage = Math.round(Number(vehicle.mileageKm));
  const safeMileage = Number.isFinite(rawMileage)
    ? Math.min(2000000, Math.max(0, rawMileage))
    : 0;

  const rawSeats = Math.round(Number(vehicle.seats));
  const safeSeats = Number.isFinite(rawSeats)
    ? Math.min(80, Math.max(1, rawSeats))
    : 5;

  const rawDoors = Math.round(Number(vehicle.doors));
  const safeDoors = Number.isFinite(rawDoors)
    ? Math.min(10, Math.max(1, rawDoors))
    : 5;

  const rawFob = Number(vehicle.fobUsd);
  const safeFob = Number.isFinite(rawFob) ? Math.max(0, rawFob) : 0;

  const rawM3 = Number(vehicle.m3Volume);
  const safeM3 = Number.isFinite(rawM3) ? Math.max(0, rawM3) : 12;

  const rawPhotoCount = Math.round(Number(photoCount));
  const safePhotoCount = Number.isFinite(rawPhotoCount)
    ? Math.min(30, Math.max(0, rawPhotoCount))
    : 0;

  const safeFuel = ALLOWED_FUELS.has(vehicle.fuel) ? vehicle.fuel : 'Gasoline';
  const safeTransmission = ALLOWED_TRANSMISSIONS.has(vehicle.transmission)
    ? vehicle.transmission
    : 'Automatic';
  const safeDrive = ALLOWED_DRIVES.has(vehicle.drive) ? vehicle.drive : '4WD';
  const safeSteering = ALLOWED_STEERING.has(vehicle.steering) ? vehicle.steering : 'RHD';
  const safeYard = ALLOWED_YARDS.has(vehicle.yardPort) ? vehicle.yardPort : 'Yokohama';
  const safeAgency = ALLOWED_AGENCIES.has(vehicle.inspectionAgency)
    ? vehicle.inspectionAgency
    : 'JEVIC';
  const safeAvailability = ALLOWED_AVAILABILITY.has(vehicle.availability)
    ? vehicle.availability
    : 'Ready to Ship';

  const payload: Record<string, unknown> = {
    id: safeVehicleId,
    stockNo: (normalizePlainText(vehicle.stockNo) || 'PJV-UNIT').slice(0, 40),
    make: (normalizeMakeName(vehicle.make) || 'Japan Export').slice(0, 60),
    model: (normalizePlainText(vehicle.model) || 'Vehicle').slice(0, 80),
    trim: normalizePlainText(vehicle.trim).slice(0, 100),
    year: safeYear,
    month: safeMonth,
    bodyType: normalizeBodyType(vehicle.bodyType).slice(0, 40),
    chassisCode: (normalizePlainText(vehicle.chassisCode) || 'N/A').slice(0, 60),
    engineCc: safeEngine,
    fuel: safeFuel,
    transmission: safeTransmission,
    drive: safeDrive,
    steering: safeSteering,
    mileageKm: safeMileage,
    color: normalizePlainText(vehicle.color).slice(0, 60),
    seats: safeSeats,
    doors: safeDoors,
    auctionGrade: (normalizePlainText(vehicle.auctionGrade) || '4.5').slice(0, 16),
    interiorGrade: (normalizePlainText(vehicle.interiorGrade) || 'A').slice(0, 16),
    exteriorGrade: (normalizePlainText(vehicle.exteriorGrade) || 'A').slice(0, 16),
    yardPort: safeYard,
    fobUsd: safeFob,
    m3Volume: safeM3,
    imageUrl: coverImageUrl,
    photoCount: safePhotoCount,
    inspectionAgency: safeAgency,
    features: (vehicle.features || [])
      .map((f) => normalizePlainText(f).slice(0, 120))
      .filter(Boolean)
      .slice(0, 30),
    inspectorNote: normalizeMultilinePlainText(vehicle.inspectorNote).slice(0, 2000),
    availability: safeAvailability,
    updatedAt: serverTimestamp(),
  };

  if (inlineUrlsOnly.length > 0) {
    payload.galleryImages = inlineUrlsOnly.slice(0, MAX_VEHICLE_GALLERY_PHOTOS);
  }
  if (vehicle.stockCountry && normalizePlainText(vehicle.stockCountry)) {
    payload.stockCountry = normalizePlainText(vehicle.stockCountry).slice(0, 60);
  }
  if (vehicle.stockLocation && ALLOWED_STOCK_LOCATIONS.has(vehicle.stockLocation)) {
    payload.stockLocation = vehicle.stockLocation;
  }
  if (vehicle.portBalancePort && normalizePlainText(vehicle.portBalancePort)) {
    payload.portBalancePort = normalizePlainText(vehicle.portBalancePort).slice(0, 80);
  }
  if (vehicle.portArrivalDate && normalizePlainText(vehicle.portArrivalDate)) {
    payload.portArrivalDate = normalizePlainText(vehicle.portArrivalDate).slice(0, 40);
  }
  if (vehicle.vesselName && normalizePlainText(vehicle.vesselName)) {
    payload.vesselName = normalizePlainText(vehicle.vesselName).slice(0, 120);
  }
  if (vehicle.trackingStage && ALLOWED_TRACKING_STAGES.has(vehicle.trackingStage)) {
    payload.trackingStage = vehicle.trackingStage;
  }
  if (
    vehicle.portShippingMethod &&
    ALLOWED_SHIPPING_METHODS.has(vehicle.portShippingMethod)
  ) {
    payload.portShippingMethod = vehicle.portShippingMethod;
  }
  if (typeof vehicle.depositUsd === 'number' && Number.isFinite(vehicle.depositUsd)) {
    payload.depositUsd = Math.max(0, vehicle.depositUsd);
  }
  if (
    typeof vehicle.portBalanceUsd === 'number' &&
    Number.isFinite(vehicle.portBalanceUsd)
  ) {
    payload.portBalanceUsd = Math.max(0, vehicle.portBalanceUsd);
  }
  if (typeof vehicle.discountPct === 'number' && Number.isFinite(vehicle.discountPct)) {
    payload.discountPct = Math.min(95, Math.max(0, vehicle.discountPct));
  }
  if (vehicle.auctionSheet && typeof vehicle.auctionSheet === 'object') {
    const rawSheet = vehicle.auctionSheet;
    const sheetPayload: Record<string, unknown> = {
      enabled: rawSheet.enabled !== false,
    };
    if (rawSheet.modelType && normalizePlainText(rawSheet.modelType)) {
      sheetPayload.modelType = normalizePlainText(rawSheet.modelType).slice(0, 40);
    }
    if (rawSheet.colorNo && normalizePlainText(rawSheet.colorNo)) {
      sheetPayload.colorNo = normalizePlainText(rawSheet.colorNo).slice(0, 20);
    }
    if (rawSheet.interiorColor && normalizePlainText(rawSheet.interiorColor)) {
      sheetPayload.interiorColor = normalizePlainText(rawSheet.interiorColor).slice(0, 40);
    }
    if (rawSheet.airconCode && normalizePlainText(rawSheet.airconCode)) {
      sheetPayload.airconCode = normalizePlainText(rawSheet.airconCode).slice(0, 20);
    }
    if (rawSheet.meterNote && normalizePlainText(rawSheet.meterNote)) {
      sheetPayload.meterNote = normalizePlainText(rawSheet.meterNote).slice(0, 30);
    }
    if (rawSheet.history && normalizePlainText(rawSheet.history)) {
      sheetPayload.history = normalizePlainText(rawSheet.history).slice(0, 40);
    }
    if (rawSheet.syaken && normalizePlainText(rawSheet.syaken)) {
      sheetPayload.syaken = normalizePlainText(rawSheet.syaken).slice(0, 30);
    }
    if (rawSheet.recycleFee && normalizePlainText(rawSheet.recycleFee)) {
      sheetPayload.recycleFee = normalizePlainText(rawSheet.recycleFee).slice(0, 30);
    }
    if (typeof rawSheet.lengthCm === 'number' && Number.isFinite(rawSheet.lengthCm)) {
      sheetPayload.lengthCm = Math.min(2000, Math.max(0, Math.round(rawSheet.lengthCm)));
    }
    if (typeof rawSheet.widthCm === 'number' && Number.isFinite(rawSheet.widthCm)) {
      sheetPayload.widthCm = Math.min(500, Math.max(0, Math.round(rawSheet.widthCm)));
    }
    if (typeof rawSheet.heightCm === 'number' && Number.isFinite(rawSheet.heightCm)) {
      sheetPayload.heightCm = Math.min(500, Math.max(0, Math.round(rawSheet.heightCm)));
    }
    if (rawSheet.comments && normalizeMultilinePlainText(rawSheet.comments)) {
      sheetPayload.comments = normalizeMultilinePlainText(rawSheet.comments).slice(0, 1500);
    }
    if (rawSheet.panelMarks && typeof rawSheet.panelMarks === 'object') {
      const allowedPanels: (keyof AuctionSheetPanelMarks)[] = [
        'frontBumper',
        'hood',
        'windshield',
        'roof',
        'rearTrunk',
        'leftFront',
        'leftRear',
        'rightFront',
        'rightRear',
      ];
      const sanitizedMarks: Record<string, string> = {};
      for (const panelKey of allowedPanels) {
        const markVal = rawSheet.panelMarks[panelKey];
        if (typeof markVal === 'string' && normalizePlainText(markVal)) {
          sanitizedMarks[panelKey] = normalizePlainText(markVal).slice(0, 12);
        }
      }
      if (Object.keys(sanitizedMarks).length > 0) {
        sheetPayload.panelMarks = sanitizedMarks;
      }
    }
    payload.auctionSheet = sheetPayload;
  }

  return payload;
}

function normalizeAuctionSheet(rawSheet: unknown): VehicleAuctionSheet | undefined {
  if (!rawSheet || typeof rawSheet !== 'object') return undefined;
  const sheet = rawSheet as VehicleAuctionSheet;
  return {
    ...sheet,
    ...(sheet.modelType ? { modelType: normalizePlainText(sheet.modelType) } : {}),
    ...(sheet.colorNo ? { colorNo: normalizePlainText(sheet.colorNo) } : {}),
    ...(sheet.interiorColor ? { interiorColor: normalizePlainText(sheet.interiorColor) } : {}),
    ...(sheet.airconCode ? { airconCode: normalizePlainText(sheet.airconCode) } : {}),
    ...(sheet.meterNote ? { meterNote: normalizePlainText(sheet.meterNote) } : {}),
    ...(sheet.history ? { history: normalizePlainText(sheet.history) } : {}),
    ...(sheet.syaken ? { syaken: normalizePlainText(sheet.syaken) } : {}),
    ...(sheet.recycleFee ? { recycleFee: normalizePlainText(sheet.recycleFee) } : {}),
    ...(sheet.comments ? { comments: normalizeMultilinePlainText(sheet.comments) } : {}),
  };
}

function docDataToVehicle(raw: Record<string, unknown>, id: string): Vehicle {
  const auctionSheet = normalizeAuctionSheet(raw.auctionSheet);
  return {
    id,
    stockNo: normalizePlainText(raw.stockNo || ''),
    make: normalizeMakeName(raw.make || ''),
    model: normalizePlainText(raw.model || ''),
    trim: normalizePlainText(raw.trim || ''),
    year: Number(raw.year) || 2020,
    month: Number(raw.month) || 1,
    bodyType: normalizeBodyType(raw.bodyType || 'SUV'),
    chassisCode: normalizePlainText(raw.chassisCode || ''),
    engineCc: Number(raw.engineCc) || 0,
    fuel: (raw.fuel as Vehicle['fuel']) || 'Gasoline',
    transmission: (raw.transmission as Vehicle['transmission']) || 'Automatic',
    drive: (raw.drive as Vehicle['drive']) || '4WD',
    steering: (raw.steering as Vehicle['steering']) || 'RHD',
    mileageKm: Number(raw.mileageKm) || 0,
    color: normalizePlainText(raw.color || ''),
    seats: Number(raw.seats) || 5,
    doors: Number(raw.doors) || 5,
    auctionGrade: normalizePlainText(raw.auctionGrade || '4.5') || '4.5',
    interiorGrade: normalizePlainText(raw.interiorGrade || 'A') || 'A',
    exteriorGrade: normalizePlainText(raw.exteriorGrade || 'A') || 'A',
    yardPort: (raw.yardPort as Vehicle['yardPort']) || 'Yokohama',
    ...(raw.stockCountry ? { stockCountry: normalizePlainText(raw.stockCountry) } : {}),
    ...(raw.stockLocation
      ? { stockLocation: raw.stockLocation as Vehicle['stockLocation'] }
      : {}),
    ...(raw.portBalancePort
      ? { portBalancePort: normalizePlainText(raw.portBalancePort) }
      : {}),
    ...(raw.portArrivalDate
      ? { portArrivalDate: normalizePlainText(raw.portArrivalDate) }
      : {}),
    ...(raw.vesselName ? { vesselName: normalizePlainText(raw.vesselName) } : {}),
    ...(raw.trackingStage
      ? { trackingStage: raw.trackingStage as Vehicle['trackingStage'] }
      : {}),
    ...(raw.portShippingMethod
      ? { portShippingMethod: raw.portShippingMethod as Vehicle['portShippingMethod'] }
      : {}),
    ...(typeof raw.depositUsd === 'number' ? { depositUsd: raw.depositUsd } : {}),
    ...(typeof raw.portBalanceUsd === 'number'
      ? { portBalanceUsd: raw.portBalanceUsd }
      : {}),
    fobUsd: Number(raw.fobUsd) || 0,
    ...(typeof raw.discountPct === 'number'
      ? { discountPct: raw.discountPct }
      : {}),
    m3Volume: Number(raw.m3Volume) || 12,
    imageUrl: String(raw.imageUrl || ''),
    ...(Array.isArray(raw.galleryImages)
      ? { galleryImages: raw.galleryImages.map(String) }
      : {}),
    ...(typeof raw.photoCount === 'number' ? { photoCount: raw.photoCount } : {}),
    inspectionAgency:
      (raw.inspectionAgency as Vehicle['inspectionAgency']) || 'JEVIC',
    features: Array.isArray(raw.features)
      ? raw.features.map((f) => normalizePlainText(f)).filter(Boolean)
      : [],
    inspectorNote: normalizeMultilinePlainText(raw.inspectorNote || ''),
    availability:
      (raw.availability as Vehicle['availability']) || 'Ready to Ship',
    ...(auctionSheet ? { auctionSheet } : {}),
  };
}

export function subscribeCloudInventory(
  onUpdate: (snapshot: CloudInventorySnapshot) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  let latestInitialized = false;
  let latestVehicles: Vehicle[] = [];
  let latestDuplicateIds: string[] = [];
  let settingsLoaded = false;
  let vehiclesLoaded = false;

  const emitIfReady = () => {
    if (!settingsLoaded || !vehiclesLoaded) return;
    onUpdate({
      initialized: latestInitialized,
      vehicles: latestVehicles,
      duplicateIds: latestDuplicateIds,
    });
  };

  const unsubSettings = onSnapshot(
    doc(db, 'portal_settings', 'inventory'),
    (snap) => {
      settingsLoaded = true;
      latestInitialized = snap.exists() && snap.data()?.initialized === true;
      emitIfReady();
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.GET, 'portal_settings/inventory');
    }
  );

  const unsubVehicles = onSnapshot(
    collection(db, 'vehicles'),
    (snap) => {
      vehiclesLoaded = true;
      const list = snap.docs.map((d) =>
        docDataToVehicle(d.data() as Record<string, unknown>, d.id)
      );
      // Sort newest added first using numeric timestamp suffix if present, preserving order
      list.sort((a, b) => {
        const tsA = Number(a.id.split('-').pop()) || 0;
        const tsB = Number(b.id.split('-').pop()) || 0;
        return tsB - tsA;
      });
      const { uniqueVehicles, duplicateIds } = dedupeVehicles(list);
      latestVehicles = uniqueVehicles;
      latestDuplicateIds = duplicateIds;
      emitIfReady();
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    }
  );

  return () => {
    unsubSettings();
    unsubVehicles();
  };
}

export async function fetchVehicleGalleryFromFirestore(
  vehicleId: string
): Promise<string[]> {
  const path = `vehicles/${vehicleId}/photos`;
  try {
    const snap = await getDocs(collection(db, 'vehicles', vehicleId, 'photos'));
    if (snap.empty) return [];
    const items = snap.docs
      .map((d) => d.data() as { index?: number; dataUrl?: string })
      .filter((item) => typeof item.dataUrl === 'string' && item.dataUrl.length > 0)
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    return items.map((item) => item.dataUrl as string);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVehicleToFirestore(
  vehicle: Vehicle,
  options?: { ensureInitialized?: boolean }
): Promise<void> {
  const safeVehicleId = sanitizeVehicleId(vehicle.id);
  const path = `vehicles/${safeVehicleId}`;
  const shouldWriteInitFlag = options?.ensureInitialized !== false;
  try {
    const rawGallery = (
      vehicle.galleryImages && vehicle.galleryImages.length > 0
        ? vehicle.galleryImages
        : [vehicle.imageUrl]
    )
      .filter(Boolean)
      .slice(0, MAX_VEHICLE_GALLERY_PHOTOS);

    const allAreLightUrls =
      rawGallery.length > 0 &&
      rawGallery.every((u) => !u.startsWith('data:image/') && u.length <= 1500);

    if (allAreLightUrls) {
      const existingPhotosSnap = await getDocs(
        collection(db, 'vehicles', safeVehicleId, 'photos')
      );

      const primaryBatch = writeBatch(db);
      if (shouldWriteInitFlag) {
        primaryBatch.set(doc(db, 'portal_settings', 'inventory'), {
          initialized: true,
          updatedAt: serverTimestamp(),
        });
      }
      primaryBatch.set(
        doc(db, 'vehicles', safeVehicleId),
        sanitizeVehicleDocPayload(
          vehicle,
          safeVehicleId,
          rawGallery[0],
          rawGallery.length,
          rawGallery
        )
      );
      await primaryBatch.commit();

      // Remove any legacy Base64 subcollection docs if unit was previously saved with Base64
      if (!existingPhotosSnap.empty) {
        for (let i = 0; i < existingPhotosSnap.docs.length; i += 20) {
          const cleanupBatch = writeBatch(db);
          existingPhotosSnap.docs
            .slice(i, i + 20)
            .forEach((pDoc) => cleanupBatch.delete(pDoc.ref));
          await cleanupBatch.commit();
        }
      }
      return;
    }

    const compressedCover = await fitImageDataUrl(
      rawGallery[0] || vehicle.imageUrl,
      800,
      75000
    );

    const compressedPhotos: string[] = [];
    for (let i = 0; i < rawGallery.length; i += 4) {
      const batch = await Promise.all(
        rawGallery.slice(i, i + 4).map((img) => fitImageDataUrl(img, 1440, 160000))
      );
      compressedPhotos.push(...batch);
    }

    const carouselCandidates: string[] = [];
    const inlineSlice = rawGallery.slice(0, 3);
    for (let i = 0; i < inlineSlice.length; i += 3) {
      const batch = await Promise.all(
        inlineSlice.slice(i, i + 3).map((img) => fitImageDataUrl(img, 720, 48000))
      );
      carouselCandidates.push(...batch);
    }

    const inlineCarouselGallery: string[] = [];
    let accumulatedCarouselChars = 0;
    for (const candidate of carouselCandidates) {
      if (inlineCarouselGallery.length >= MAX_VEHICLE_GALLERY_PHOTOS) break;
      if (candidate && accumulatedCarouselChars + candidate.length <= 140000) {
        inlineCarouselGallery.push(candidate);
        accumulatedCarouselChars += candidate.length;
      }
    }

    const existingPhotosSnap = await getDocs(
      collection(db, 'vehicles', safeVehicleId, 'photos')
    );
    const existingPhotosMap = new Map<string, string>();
    existingPhotosSnap.docs.forEach((pDoc) => {
      const dataUrl = pDoc.data()?.dataUrl;
      if (typeof dataUrl === 'string') {
        existingPhotosMap.set(pDoc.id, dataUrl);
      }
    });

    // Commit parent vehicle document (and portal initialization flag only if not already initialized)
    const primaryBatch = writeBatch(db);
    if (shouldWriteInitFlag) {
      primaryBatch.set(doc(db, 'portal_settings', 'inventory'), {
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    }
    primaryBatch.set(
      doc(db, 'vehicles', safeVehicleId),
      sanitizeVehicleDocPayload(
        vehicle,
        safeVehicleId,
        compressedCover,
        compressedPhotos.length,
        inlineCarouselGallery
      )
    );
    await primaryBatch.commit();

    // Delta-write only new or changed gallery photos to minimize Firestore daily write units
    const changedPhotos: Array<{ idx: number; dataUrl: string }> = [];
    compressedPhotos.forEach((dataUrl, idx) => {
      const photoId = `photo_${idx}`;
      if (existingPhotosMap.get(photoId) !== dataUrl) {
        changedPhotos.push({ idx, dataUrl });
      }
    });

    const PHOTO_BATCH_SIZE = 4;
    for (let i = 0; i < changedPhotos.length; i += PHOTO_BATCH_SIZE) {
      const chunk = changedPhotos.slice(i, i + PHOTO_BATCH_SIZE);
      const photoBatch = writeBatch(db);
      chunk.forEach(({ idx, dataUrl }) => {
        const photoRef = doc(db, 'vehicles', safeVehicleId, 'photos', `photo_${idx}`);
        photoBatch.set(photoRef, {
          vehicleId: safeVehicleId,
          index: idx,
          dataUrl,
          updatedAt: serverTimestamp(),
        });
      });
      await photoBatch.commit();
    }

    // Delete any stale excess photo docs left over from an earlier edit with more photos
    const newPhotoIds = new Set(compressedPhotos.map((_, idx) => `photo_${idx}`));
    const staleDocs = existingPhotosSnap.docs.filter((pDoc) => !newPhotoIds.has(pDoc.id));
    for (let i = 0; i < staleDocs.length; i += 20) {
      const cleanupBatch = writeBatch(db);
      staleDocs.slice(i, i + 20).forEach((pDoc) => cleanupBatch.delete(pDoc.ref));
      await cleanupBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Lightweight metadata-only vehicle update (skips re-encoding or rewriting /photos blobs).
 * Cuts Firestore write units from ~10,000+ down to just the parent doc fields.
 */
export async function updateVehicleMetadataInFirestore(
  vehicle: Vehicle
): Promise<void> {
  const safeVehicleId = sanitizeVehicleId(vehicle.id);
  const path = `vehicles/${safeVehicleId}`;
  try {
    const patch = sanitizeVehicleDocPayload(
      vehicle,
      safeVehicleId,
      vehicle.imageUrl || '',
      vehicle.photoCount ?? (vehicle.galleryImages?.length || 1),
      []
    );
    delete patch.id;
    delete patch.imageUrl;
    delete patch.galleryImages;
    delete patch.photoCount;

    if (!vehicle.stockLocation || vehicle.stockLocation === 'Japan Yard') {
      patch.portBalancePort = deleteField();
      patch.portArrivalDate = deleteField();
      patch.vesselName = deleteField();
      patch.trackingStage = deleteField();
      patch.portShippingMethod = deleteField();
      patch.depositUsd = deleteField();
      patch.portBalanceUsd = deleteField();
    }

    await updateDoc(doc(db, 'vehicles', safeVehicleId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVehicleFromFirestore(
  vehicleId: string,
  options?: { ensureInitialized?: boolean }
): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    const photosSnap = await getDocs(
      collection(db, 'vehicles', vehicleId, 'photos')
    );
    const batch = writeBatch(db);
    if (options?.ensureInitialized !== false) {
      batch.set(doc(db, 'portal_settings', 'inventory'), {
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    }
    photosSnap.docs.forEach((pDoc) => batch.delete(pDoc.ref));
    batch.delete(doc(db, 'vehicles', vehicleId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkDeleteVehiclesFromFirestore(
  vehicleIds: string[],
  options?: { ensureInitialized?: boolean }
): Promise<void> {
  const path = 'vehicles';
  try {
    for (const vid of vehicleIds) {
      await deleteVehicleFromFirestore(vid, options);
    }
    if (vehicleIds.length === 0 && options?.ensureInitialized !== false) {
      await setDoc(doc(db, 'portal_settings', 'inventory'), {
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllVehiclesFromFirestore(): Promise<void> {
  const path = 'vehicles';
  try {
    const snap = await getDocs(collection(db, 'vehicles'));
    for (const vDoc of snap.docs) {
      const photosSnap = await getDocs(
        collection(db, 'vehicles', vDoc.id, 'photos')
      );
      const batch = writeBatch(db);
      photosSnap.docs.forEach((pDoc) => batch.delete(pDoc.ref));
      batch.delete(vDoc.ref);
      await batch.commit();
    }
    await setDoc(doc(db, 'portal_settings', 'inventory'), {
      initialized: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function purgeDuplicateVehiclesFromFirestore(
  duplicateIds: string[]
): Promise<number> {
  const uniqueDupIds = Array.from(new Set(duplicateIds.filter(Boolean)));
  if (uniqueDupIds.length === 0) return 0;
  const path = 'vehicles';
  try {
    let deletedCount = 0;
    for (const vid of uniqueDupIds) {
      await deleteVehicleFromFirestore(vid, { ensureInitialized: false });
      deletedCount += 1;
    }
    return deletedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncLocalInventoryToCloud(vehicles: Vehicle[]): Promise<void> {
  const path = 'vehicles';
  try {
    const { uniqueVehicles } = dedupeVehicles(vehicles);
    if (uniqueVehicles.length === 0) {
      await clearAllVehiclesFromFirestore();
      return;
    }
    const existingSnap = await getDocs(collection(db, 'vehicles'));
    const nextIds = new Set(uniqueVehicles.map((v) => sanitizeVehicleId(v.id)));
    for (const docSnap of existingSnap.docs) {
      if (!nextIds.has(docSnap.id)) {
        await deleteVehicleFromFirestore(docSnap.id, { ensureInitialized: false });
      }
    }
    for (const v of uniqueVehicles) {
      await saveVehicleToFirestore(v, { ensureInitialized: false });
    }
    await setDoc(doc(db, 'portal_settings', 'inventory'), {
      initialized: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createQueryInFirestore(
  item: PortalQuery
): Promise<void> {
  const path = `queries/${item.id}`;
  try {
    const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || `q-${Date.now()}`;
    const payload: Record<string, unknown> = {
      id: safeId,
      referenceId: (item.referenceId.trim() || `PJV-${Date.now()}`).slice(0, 40),
      type: item.type,
      status: 'New',
      buyerName: (item.buyerName.trim() || 'Website Visitor').slice(0, 120),
      companyName: (item.companyName || '').trim().slice(0, 160),
      email: (item.email || '').trim().toLowerCase().slice(0, 160),
      phoneWhatsApp: (item.phoneWhatsApp.trim() || 'WhatsApp / Inquiry').slice(0, 60),
      destinationPort: (item.destinationPort.trim() || 'To Be Confirmed').slice(0, 120),
      subject: (item.subject.trim() || 'Export Vehicle Inquiry').slice(0, 200),
      vehicleRefs: (item.vehicleRefs || []).slice(0, 20).map((r) => String(r).slice(0, 40)),
      notes: (item.notes || '').slice(0, 4000),
      createdAt: (item.createdAt || new Date().toISOString()).slice(0, 60),
      createdAtTs: serverTimestamp(),
    };
    const activeUid = auth.currentUser?.uid;
    if (item.customerUid && activeUid && item.customerUid === activeUid) {
      payload.customerUid = activeUid;
    } else if (!item.customerUid && activeUid) {
      payload.customerUid = activeUid;
    }
    if (item.shippingMethod) {
      payload.shippingMethod = item.shippingMethod;
    }
    if (typeof item.estimatedCifUsd === 'number') {
      payload.estimatedCifUsd = Math.max(0, item.estimatedCifUsd);
    }
    await setDoc(doc(db, 'queries', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDocToPortalQuery(id: string, data: Record<string, unknown>): PortalQuery {
  return {
    id,
    referenceId: String(data.referenceId || ''),
    ...(typeof data.customerUid === 'string' && data.customerUid
      ? { customerUid: data.customerUid }
      : {}),
    type: (data.type as PortalQuery['type']) || 'Vehicle Inquiry',
    status: (data.status as QueryStatus) || 'New',
    buyerName: String(data.buyerName || ''),
    companyName: String(data.companyName || ''),
    email: String(data.email || ''),
    phoneWhatsApp: String(data.phoneWhatsApp || ''),
    destinationPort: String(data.destinationPort || ''),
    ...(data.shippingMethod
      ? { shippingMethod: data.shippingMethod as PortalQuery['shippingMethod'] }
      : {}),
    subject: String(data.subject || ''),
    vehicleRefs: Array.isArray(data.vehicleRefs)
      ? data.vehicleRefs.map(String)
      : [],
    ...(typeof data.estimatedCifUsd === 'number'
      ? { estimatedCifUsd: data.estimatedCifUsd }
      : {}),
    notes: String(data.notes || ''),
    ...(data.adminNote ? { adminNote: String(data.adminNote) } : {}),
    createdAt: String(data.createdAt || ''),
  };
}

export function subscribeAdminQueries(
  onUpdate: (queries: PortalQuery[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'queries'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapDocToPortalQuery(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queries');
    }
  );
}

export function subscribeCustomerQueries(
  user: User,
  onUpdate: (queries: PortalQuery[]) => void
): Unsubscribe {
  const byUidMap = new Map<string, PortalQuery>();
  const byEmailMap = new Map<string, PortalQuery>();

  const emitMerged = () => {
    const merged = new Map<string, PortalQuery>();
    byEmailMap.forEach((q, id) => merged.set(id, q));
    byUidMap.forEach((q, id) => merged.set(id, q));
    const sorted = Array.from(merged.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    onUpdate(sorted);
  };

  const unsubUid = onSnapshot(
    query(collection(db, 'queries'), where('customerUid', '==', user.uid), limit(100)),
    (snap) => {
      byUidMap.clear();
      snap.docs.forEach((d) => {
        byUidMap.set(d.id, mapDocToPortalQuery(d.id, d.data() as Record<string, unknown>));
      });
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queries');
    }
  );

  let unsubEmail: Unsubscribe = () => {};
  const cleanEmail = (user.email || '').trim().toLowerCase();
  if (cleanEmail && user.emailVerified) {
    unsubEmail = onSnapshot(
      query(collection(db, 'queries'), where('email', '==', cleanEmail), limit(100)),
      (snap) => {
        byEmailMap.clear();
        snap.docs.forEach((d) => {
          byEmailMap.set(d.id, mapDocToPortalQuery(d.id, d.data() as Record<string, unknown>));
        });
        emitMerged();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'queries');
      }
    );
  }

  return () => {
    unsubUid();
    unsubEmail();
  };
}

export async function updateQueryInFirestore(
  queryId: string,
  status: QueryStatus,
  adminNote?: string
): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    const patch: Record<string, unknown> = { status };
    if (adminNote !== undefined) {
      patch.adminNote = String(adminNote).slice(0, 2000);
    }
    await updateDoc(doc(db, 'queries', queryId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQueryFromFirestore(queryId: string): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await deleteDoc(doc(db, 'queries', queryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllQueriesFromFirestore(): Promise<void> {
  const path = 'queries';
  try {
    const snap = await getDocs(collection(db, 'queries'));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBlogPosts(
  isAdminUser: boolean,
  onUpdate: (posts: BlogPost[]) => void
): Unsubscribe {
  const q = isAdminUser
    ? collection(db, 'blogPosts')
    : query(collection(db, 'blogPosts'), where('status', '==', 'Published'));

  return onSnapshot(
    q,
    (snap) => {
      const posts = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          slug: String(data.slug || ''),
          title: String(data.title || ''),
          excerpt: String(data.excerpt || ''),
          content: String(data.content || ''),
          category: (data.category as BlogPost['category']) || 'Buying Guides',
          author: String(data.author || ''),
          coverImage: String(data.coverImage || ''),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          status: (data.status as BlogPost['status']) || 'Published',
          publishedAt: String(data.publishedAt || ''),
          readMinutes: Number(data.readMinutes) || 4,
        } satisfies BlogPost;
      });
      posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      onUpdate(posts);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blogPosts');
    }
  );
}

export async function saveBlogPostToFirestore(post: BlogPost): Promise<void> {
  const path = `blogPosts/${post.id}`;
  try {
    const safeCover = await fitImageDataUrl(post.coverImage, 1100, 280000);
    await setDoc(doc(db, 'blogPosts', post.id), {
      id: post.id,
      slug: post.slug.slice(0, 140),
      title: post.title.slice(0, 200),
      excerpt: post.excerpt.slice(0, 500),
      content: post.content.slice(0, 40000),
      category: post.category,
      author: post.author.slice(0, 120),
      coverImage: safeCover,
      tags: (post.tags || []).slice(0, 15).map((t) => String(t).slice(0, 60)),
      status: post.status,
      publishedAt: post.publishedAt.slice(0, 40),
      readMinutes: Math.min(120, Math.max(1, Number(post.readMinutes) || 4)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBlogPostFromFirestore(postId: string): Promise<void> {
  const path = `blogPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'blogPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllBlogPostsFromFirestore(): Promise<void> {
  const path = 'blogPosts';
  try {
    const snap = await getDocs(collection(db, 'blogPosts'));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeChassisReports(
  onUpdate: (reports: ChassisInspectionReport[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'chassisReports'),
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          ...(data as unknown as ChassisInspectionReport),
          id: d.id,
        };
      });
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chassisReports');
    }
  );
}

export async function saveChassisReportToFirestore(
  report: ChassisInspectionReport
): Promise<void> {
  const path = `chassisReports/${report.id}`;
  try {
    const clean: Record<string, unknown> = {
      ...report,
      updatedAt: serverTimestamp(),
    };
    Object.keys(clean).forEach((key) => {
      if (clean[key] === undefined) delete clean[key];
    });
    await setDoc(doc(db, 'chassisReports', report.id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function assertPrimaryOwner(): void {
  if (!isPrimaryOwnerUser(auth.currentUser)) {
    throw new Error(
      `Only the Store Owner (${PRIMARY_ADMIN_EMAIL}) can add, edit, or delete staff accounts.`
    );
  }
}

export async function fetchCloudAdmins(): Promise<CloudAdminRecord[]> {
  assertPrimaryOwner();
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: d.id,
        email: String(data.email || ''),
        ...(data.username ? { username: String(data.username) } : {}),
        fullName: String(data.fullName || ''),
        role: (data.role as StaffRole) || 'Export Coordinator',
        ...(data.portDesk ? { portDesk: String(data.portDesk) } : {}),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCloudAdmin(
  adminUid: string,
  email: string,
  fullName: string,
  role: StaffRole,
  username?: string,
  portDesk?: string
): Promise<void> {
  assertPrimaryOwner();
  const path = `admins/${adminUid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: adminUid,
      email: email.trim().toLowerCase(),
      fullName: fullName.trim().slice(0, 120),
      role,
      createdAt: serverTimestamp(),
    };
    if (username && username.trim()) {
      payload.username = username.trim().toLowerCase().slice(0, 60);
    }
    if (portDesk && portDesk.trim()) {
      payload.portDesk = portDesk.trim().slice(0, 80);
    }
    await setDoc(doc(db, 'admins', adminUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudAdmin(
  adminUid: string,
  params: {
    fullName: string;
    role: StaffRole;
    portDesk?: string;
  }
): Promise<void> {
  assertPrimaryOwner();
  const cleanName = params.fullName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Staff full name is required.');
  }
  const path = `admins/${adminUid}`;
  try {
    await updateDoc(doc(db, 'admins', adminUid), {
      fullName: cleanName,
      role: params.role,
      portDesk: (params.portDesk || 'Yokohama Export Desk').trim().slice(0, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createEmployeeAccountWithPassword(params: {
  fullName: string;
  username: string;
  password: string;
  role: StaffRole;
  portDesk: string;
}): Promise<CloudAdminRecord> {
  assertPrimaryOwner();
  const cleanUsername = params.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  if (cleanUsername.length < 2 || cleanUsername.length > 60) {
    throw new Error(
      'Staff Username must be 2–60 characters (letters, numbers, dots, underscores, or hyphens).'
    );
  }
  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const internalEmail = staffLoginIdToEmail(cleanUsername);
  const creatorAuth = getStaffCreatorAuth();

  let newUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(
      creatorAuth,
      internalEmail,
      params.password
    );
    newUid = cred.user.uid;
  } finally {
    await signOut(creatorAuth).catch(() => {});
  }

  await addCloudAdmin(
    newUid,
    internalEmail,
    params.fullName,
    params.role,
    cleanUsername,
    params.portDesk
  );

  return {
    uid: newUid,
    email: internalEmail,
    username: cleanUsername,
    fullName: params.fullName.trim(),
    role: params.role,
    portDesk: params.portDesk.trim() || 'Yokohama Export Desk',
  };
}

export async function removeCloudAdmin(adminUid: string): Promise<void> {
  assertPrimaryOwner();
  const path = `admins/${adminUid}`;
  try {
    await deleteDoc(doc(db, 'admins', adminUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StaffInviteRecord {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  portDesk?: string;
}

export async function fetchStaffInvites(): Promise<StaffInviteRecord[]> {
  assertPrimaryOwner();
  const path = 'staff_invites';
  try {
    const snap = await getDocs(collection(db, 'staff_invites'));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        email: String(data.email || ''),
        fullName: String(data.fullName || ''),
        role: (data.role as StaffRole) || 'Export Coordinator',
        ...(data.portDesk ? { portDesk: String(data.portDesk) } : {}),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addStaffInvite(params: {
  email: string;
  fullName: string;
  role: StaffRole;
  portDesk?: string;
}): Promise<StaffInviteRecord> {
  assertPrimaryOwner();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (
    normalizedEmail.length < 3 ||
    normalizedEmail.length > 120 ||
    !normalizedEmail.includes('@')
  ) {
    throw new Error('Enter a valid employee email address (3–120 characters).');
  }
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Store Owner email already has permanent Super Admin access.');
  }
  const cleanName = params.fullName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Enter the employee full name.');
  }

  const inviteId = emailToStaffInviteId(normalizedEmail);
  if (inviteId.length < 3 || inviteId.length > 128) {
    throw new Error('Email format is invalid for staff authorization.');
  }

  const path = `staff_invites/${inviteId}`;
  try {
    const cleanDesk = (params.portDesk || '').trim().slice(0, 80);
    const payload: Record<string, unknown> = {
      id: inviteId,
      email: normalizedEmail,
      fullName: cleanName,
      role: params.role,
      createdAt: serverTimestamp(),
    };
    if (cleanDesk) {
      payload.portDesk = cleanDesk;
    }
    await setDoc(doc(db, 'staff_invites', inviteId), payload);
    return {
      id: inviteId,
      email: normalizedEmail,
      fullName: cleanName,
      role: params.role,
      ...(cleanDesk ? { portDesk: cleanDesk } : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStaffInvite(
  inviteId: string,
  params: {
    fullName: string;
    role: StaffRole;
    portDesk?: string;
  }
): Promise<void> {
  assertPrimaryOwner();
  const cleanName = params.fullName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Staff full name is required.');
  }
  const path = `staff_invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'staff_invites', inviteId), {
      fullName: cleanName,
      role: params.role,
      portDesk: (params.portDesk || 'Yokohama Export Desk').trim().slice(0, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeStaffInvite(inviteId: string): Promise<void> {
  assertPrimaryOwner();
  const path = `staff_invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'staff_invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CloudMediaSettings {
  provider: 'cloudinary';
  cloudName: string;
  uploadPreset: string;
}

export async function getMediaSettingsFromFirestore(): Promise<CloudMediaSettings | null> {
  const path = 'media_settings/cloudinary';
  try {
    const snap = await getDoc(doc(db, 'media_settings', 'cloudinary'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const cloudName = String(data.cloudName || '').trim();
    const uploadPreset = String(data.uploadPreset || '').trim();
    if (!cloudName || !uploadPreset) return null;
    return {
      provider: 'cloudinary',
      cloudName,
      uploadPreset,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeMediaSettings(
  onUpdate: (settings: CloudMediaSettings | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'media_settings', 'cloudinary'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const cloudName = String(data.cloudName || '').trim();
      const uploadPreset = String(data.uploadPreset || '').trim();
      if (!cloudName || !uploadPreset) {
        onUpdate(null);
        return;
      }
      onUpdate({
        provider: 'cloudinary',
        cloudName,
        uploadPreset,
      });
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function saveMediaSettingsToFirestore(
  settings: CloudMediaSettings
): Promise<void> {
  const path = 'media_settings/cloudinary';
  const cleanCloud = settings.cloudName.trim().slice(0, 80);
  const cleanPreset = settings.uploadPreset.trim().slice(0, 100);
  if (!/^[a-zA-Z0-9_-]+$/.test(cleanCloud)) {
    throw new Error('Invalid Cloudinary Cloud Name.');
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleanPreset)) {
    throw new Error('Invalid Cloudinary Upload Preset.');
  }
  try {
    await setDoc(doc(db, 'media_settings', 'cloudinary'), {
      provider: 'cloudinary',
      cloudName: cleanCloud,
      uploadPreset: cleanPreset,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMediaSettingsFromFirestore(): Promise<void> {
  const path = 'media_settings/cloudinary';
  try {
    await deleteDoc(doc(db, 'media_settings', 'cloudinary'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function getActiveAdminUid(): string | null {
  return auth.currentUser?.uid || null;
}

const inFlightGalleryFetches = new Map<string, Promise<string[]>>();

export async function fetchVehicleGallery(vehicleId: string): Promise<string[]> {
  if (!vehicleId) return [];
  const existing = inFlightGalleryFetches.get(vehicleId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const { isPostgresActive, pgClientFetchVehiclePhotos } = await import(
        './postgresClient'
      );
      if (isPostgresActive()) {
        return await pgClientFetchVehiclePhotos(vehicleId);
      }
      return await fetchVehicleGalleryFromFirestore(vehicleId);
    } finally {
      inFlightGalleryFetches.delete(vehicleId);
    }
  })();

  inFlightGalleryFetches.set(vehicleId, task);
  return task;
}

export async function fetchLegacyFirestoreInventoryOnce(): Promise<{
  initialized: boolean;
  vehicles: Vehicle[];
}> {
  try {
    const [settingsSnap, vehiclesSnap] = await Promise.all([
      getDoc(doc(db, 'portal_settings', 'inventory')),
      getDocs(collection(db, 'vehicles')),
    ]);
    const initialized =
      settingsSnap.exists() && settingsSnap.data()?.initialized === true;
    const vehicles = vehiclesSnap.docs.map((d) =>
      docDataToVehicle(d.data() as Record<string, unknown>, d.id)
    );
    vehicles.sort((a, b) => {
      const tsA = Number(a.id.split('-').pop()) || 0;
      const tsB = Number(b.id.split('-').pop()) || 0;
      return tsB - tsA;
    });
    return {
      initialized,
      vehicles: dedupeVehicles(vehicles).uniqueVehicles,
    };
  } catch {
    return { initialized: false, vehicles: [] };
  }
}

export interface VehicleViewStatsRecord {
  viewCount: number;
  lastViewedAt?: string;
}

export async function trackVehicleViewInFirestore(vehicleId: string): Promise<void> {
  const safeId = sanitizeVehicleId(vehicleId);
  if (!safeId || safeId.length > 128) return;
  const viewDocRef = doc(db, 'vehicle_views', safeId);
  try {
    await updateDoc(viewDocRef, {
      viewCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'not-found' ||
      code === 'permission-denied' ||
      code.endsWith('/not-found') ||
      code.endsWith('/permission-denied')
    ) {
      try {
        await setDoc(viewDocRef, {
          vehicleId: safeId,
          viewCount: 1,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore rule/offline errors gracefully on public page views
      }
    }
  }
}

export function subscribePrimaryOwnerVehicleViews(
  onUpdate: (viewsMap: Record<string, VehicleViewStatsRecord>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isPrimaryOwnerUser(auth.currentUser)) {
    onUpdate({});
    return () => {};
  }

  return onSnapshot(
    collection(db, 'vehicle_views'),
    (snap) => {
      const nextMap: Record<string, VehicleViewStatsRecord> = {};
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const rawCount = Number(data.viewCount);
        const tsVal = data.updatedAt as { toDate?: () => Date } | undefined;
        const lastViewedAt =
          tsVal && typeof tsVal.toDate === 'function'
            ? tsVal.toDate().toISOString()
            : '';
        nextMap[docSnap.id] = {
          viewCount:
            Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0,
          ...(lastViewedAt ? { lastViewedAt } : {}),
        };
      });
      onUpdate(nextMap);
    },
    (err) => {
      onError?.(err);
    }
  );
}

function formatCustomerTimestamp(val: unknown): string | undefined {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (val && typeof val === 'object' && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      try {
        return fn.call(val).toISOString();
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function docDataToCustomerProfile(
  uid: string,
  data: Record<string, unknown>
): CustomerProfile {
  const rawLoginCount = Number(data.loginCount);
  const updatedAt = formatCustomerTimestamp(data.updatedAt);
  const firstLoginAt =
    formatCustomerTimestamp(data.firstLoginAt) || updatedAt;
  const lastLoginAt =
    formatCustomerTimestamp(data.lastLoginAt) || updatedAt;
  return {
    uid,
    email: String(data.email || '').trim().toLowerCase(),
    fullName: String(data.fullName || '').trim(),
    companyName: String(data.companyName || '').trim(),
    phoneWhatsApp: String(data.phoneWhatsApp || '').trim(),
    country: String(data.country || '').trim(),
    consigneeAddress: String(data.consigneeAddress || '').trim(),
    preferredPortId: String(data.preferredPortId || ''),
    preferredShippingMethod:
      data.preferredShippingMethod === 'Container (20ft)'
        ? 'Container (20ft)'
        : 'Ro-Ro Vessel',
    preferredCurrency: String(data.preferredCurrency || 'USD').slice(0, 10),
    favoriteVehicleIds: Array.isArray(data.favoriteVehicleIds)
      ? data.favoriteVehicleIds.map(String).filter(Boolean).slice(0, 100)
      : [],
    loginCount:
      Number.isFinite(rawLoginCount) && rawLoginCount >= 1
        ? Math.floor(rawLoginCount)
        : 1,
    ...(firstLoginAt ? { firstLoginAt } : {}),
    ...(lastLoginAt ? { lastLoginAt } : {}),
    ...(typeof data.photoUrl === 'string' && data.photoUrl.trim()
      ? { photoUrl: data.photoUrl.trim().slice(0, 500) }
      : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export async function getCustomerProfileFromFirestore(
  uid: string
): Promise<CustomerProfile | null> {
  const safeUid = sanitizeVehicleId(uid);
  const path = `customers/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'customers', safeUid));
    if (!snap.exists()) return null;
    return docDataToCustomerProfile(safeUid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeCustomerProfile(
  uid: string,
  onUpdate: (profile: CustomerProfile | null) => void
): Unsubscribe {
  const safeUid = sanitizeVehicleId(uid);
  const path = `customers/${safeUid}`;
  return onSnapshot(
    doc(db, 'customers', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(docDataToCustomerProfile(safeUid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveCustomerProfileToFirestore(
  profile: CustomerProfile
): Promise<void> {
  const safeUid = sanitizeVehicleId(profile.uid);
  const path = `customers/${safeUid}`;
  const method: ShippingMethod =
    profile.preferredShippingMethod === 'Container (20ft)'
      ? 'Container (20ft)'
      : 'Ro-Ro Vessel';
  const nowIso = new Date().toISOString();
  const safeLoginCount =
    typeof profile.loginCount === 'number' &&
    Number.isFinite(profile.loginCount) &&
    profile.loginCount >= 1
      ? Math.min(1000000, Math.floor(profile.loginCount))
      : 1;
  const cleanPhotoUrl = String(profile.photoUrl || '').trim().slice(0, 500);
  try {
    await setDoc(doc(db, 'customers', safeUid), {
      uid: safeUid,
      email: (profile.email || '').trim().toLowerCase().slice(0, 160),
      fullName: (profile.fullName || 'Buyer').trim().slice(0, 120),
      companyName: (profile.companyName || '').trim().slice(0, 160),
      phoneWhatsApp: (profile.phoneWhatsApp || '').trim().slice(0, 60),
      country: (profile.country || '').trim().slice(0, 80),
      consigneeAddress: (profile.consigneeAddress || '').trim().slice(0, 400),
      preferredPortId: (profile.preferredPortId || '').trim().slice(0, 80),
      preferredShippingMethod: method,
      preferredCurrency: (profile.preferredCurrency || 'USD').trim().slice(0, 10),
      favoriteVehicleIds: Array.from(
        new Set((profile.favoriteVehicleIds || []).map(String).filter(Boolean))
      ).slice(0, 100),
      loginCount: safeLoginCount,
      firstLoginAt: (profile.firstLoginAt || nowIso).slice(0, 60),
      lastLoginAt: (profile.lastLoginAt || nowIso).slice(0, 60),
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordCustomerLoginInFirestore(
  user: User,
  defaults?: {
    preferredPortId?: string;
    country?: string;
    preferredShippingMethod?: ShippingMethod;
    preferredCurrency?: string;
  }
): Promise<void> {
  if (!user?.uid || isPrimaryOwnerUser(user)) return;
  const safeUid = sanitizeVehicleId(user.uid);
  if (!safeUid) return;
  const ref = doc(db, 'customers', safeUid);
  const nowIso = new Date().toISOString();
  try {
    const snap = await getDoc(ref);
    const existing = snap.exists()
      ? docDataToCustomerProfile(safeUid, snap.data() as Record<string, unknown>)
      : null;
    const nextLoginCount = Math.min(
      1000000,
      (existing?.loginCount && existing.loginCount >= 1
        ? existing.loginCount
        : 0) + 1
    );
    const existingName = existing?.fullName?.trim() || '';
    const resolvedName =
      existingName && existingName !== 'Buyer'
        ? existingName
        : (user.displayName || 'Registered Buyer').trim().slice(0, 120);
    const cleanPhotoUrl = String(user.photoURL || existing?.photoUrl || '')
      .trim()
      .slice(0, 500);
    const resolvedCountry =
      (existing?.country || defaults?.country || '').trim().slice(0, 80);
    const resolvedPortId =
      (existing?.preferredPortId || defaults?.preferredPortId || '')
        .trim()
        .slice(0, 80);
    const resolvedMethod: ShippingMethod =
      existing?.preferredPortId
        ? existing.preferredShippingMethod === 'Container (20ft)'
          ? 'Container (20ft)'
          : 'Ro-Ro Vessel'
        : defaults?.preferredShippingMethod === 'Container (20ft)'
          ? 'Container (20ft)'
          : 'Ro-Ro Vessel';
    const resolvedCurrency = (
      existing?.preferredCurrency ||
      defaults?.preferredCurrency ||
      'USD'
    )
      .trim()
      .slice(0, 10);

    await setDoc(ref, {
      uid: safeUid,
      email: (user.email || existing?.email || '')
        .trim()
        .toLowerCase()
        .slice(0, 160),
      fullName: resolvedName || 'Registered Buyer',
      companyName: (existing?.companyName || '').trim().slice(0, 160),
      phoneWhatsApp: (existing?.phoneWhatsApp || '').trim().slice(0, 60),
      country: resolvedCountry,
      consigneeAddress: (existing?.consigneeAddress || '').trim().slice(0, 400),
      preferredPortId: resolvedPortId,
      preferredShippingMethod: resolvedMethod,
      preferredCurrency: resolvedCurrency,
      favoriteVehicleIds: existing?.favoriteVehicleIds || [],
      loginCount: nextLoginCount,
      firstLoginAt: (existing?.firstLoginAt || nowIso).slice(0, 60),
      lastLoginAt: nowIso,
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Gracefully ignore transient offline/permission issues during passive login ping
  }
}

export function subscribePrimaryOwnerCustomers(
  onUpdate: (customers: CustomerProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isPrimaryOwnerUser(auth.currentUser)) {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'customers'),
    (snap) => {
      const list = snap.docs
        .map((docSnap) =>
          docDataToCustomerProfile(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          )
        )
        .filter(
          (c) =>
            c.email.trim().toLowerCase() !== PRIMARY_ADMIN_EMAIL.toLowerCase()
        )
        .sort((a, b) => {
          const tsA = Date.parse(a.lastLoginAt || a.updatedAt || '') || 0;
          const tsB = Date.parse(b.lastLoginAt || b.updatedAt || '') || 0;
          return tsB - tsA;
        });
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}


