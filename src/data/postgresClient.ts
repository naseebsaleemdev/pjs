import {
  createUserWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  getStaffCreatorAuth,
  isPrimaryOwnerUser,
  PRIMARY_ADMIN_EMAIL,
  staffLoginIdToEmail,
} from '../firebase';
import {
  BlogPost,
  ChassisInspectionReport,
  CustomerProfile,
  MAX_VEHICLE_GALLERY_PHOTOS,
  PortalQuery,
  QueryStatus,
  StaffRole,
  Vehicle,
} from '../types/vehicle';
import type {
  CloudAdminRecord,
  CloudMediaSettings,
  StaffInviteRecord,
} from './firebaseStore';
import {
  normalizeBodyType,
  normalizeMakeName,
  normalizeMultilinePlainText,
  normalizePlainText,
} from '../utils/textNormalize';

function normalizeVehicleRecord(v: Vehicle): Vehicle {
  return {
    ...v,
    stockNo: normalizePlainText(v.stockNo),
    make: normalizeMakeName(v.make),
    model: normalizePlainText(v.model),
    trim: normalizePlainText(v.trim),
    bodyType: normalizeBodyType(v.bodyType),
    chassisCode: normalizePlainText(v.chassisCode),
    color: normalizePlainText(v.color),
    auctionGrade: normalizePlainText(v.auctionGrade) || '4.5',
    interiorGrade: normalizePlainText(v.interiorGrade) || 'A',
    exteriorGrade: normalizePlainText(v.exteriorGrade) || 'A',
    ...(v.stockCountry ? { stockCountry: normalizePlainText(v.stockCountry) } : {}),
    ...(v.portBalancePort ? { portBalancePort: normalizePlainText(v.portBalancePort) } : {}),
    ...(v.portArrivalDate ? { portArrivalDate: normalizePlainText(v.portArrivalDate) } : {}),
    ...(v.vesselName ? { vesselName: normalizePlainText(v.vesselName) } : {}),
    features: Array.isArray(v.features)
      ? v.features.map((f) => normalizePlainText(f)).filter(Boolean)
      : [],
    inspectorNote: normalizeMultilinePlainText(v.inspectorNote),
    ...(v.auctionSheet
      ? {
          auctionSheet: {
            ...v.auctionSheet,
            ...(v.auctionSheet.modelType
              ? { modelType: normalizePlainText(v.auctionSheet.modelType) }
              : {}),
            ...(v.auctionSheet.colorNo
              ? { colorNo: normalizePlainText(v.auctionSheet.colorNo) }
              : {}),
            ...(v.auctionSheet.interiorColor
              ? { interiorColor: normalizePlainText(v.auctionSheet.interiorColor) }
              : {}),
            ...(v.auctionSheet.airconCode
              ? { airconCode: normalizePlainText(v.auctionSheet.airconCode) }
              : {}),
            ...(v.auctionSheet.meterNote
              ? { meterNote: normalizePlainText(v.auctionSheet.meterNote) }
              : {}),
            ...(v.auctionSheet.history
              ? { history: normalizePlainText(v.auctionSheet.history) }
              : {}),
            ...(v.auctionSheet.syaken
              ? { syaken: normalizePlainText(v.auctionSheet.syaken) }
              : {}),
            ...(v.auctionSheet.recycleFee
              ? { recycleFee: normalizePlainText(v.auctionSheet.recycleFee) }
              : {}),
            ...(v.auctionSheet.comments
              ? { comments: normalizeMultilinePlainText(v.auctionSheet.comments) }
              : {}),
          },
        }
      : {}),
  };
}

let postgresActiveFlag = false;

export function setPostgresActive(active: boolean): void {
  postgresActiveFlag = active;
}

export function isPostgresActive(): boolean {
  return postgresActiveFlag;
}

export interface DbStatusResponse {
  postgresConfigured: boolean;
  inventoryInitialized: boolean;
  vehicleCount?: number;
  error?: string;
}

async function getBearerHeaders(userOverride?: User | null): Promise<Record<string, string>> {
  const user = userOverride ?? auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
        ? String((data as { error: string }).error)
        : `Request failed (HTTP ${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function fetchDbStatus(): Promise<DbStatusResponse> {
  try {
    const res = await fetch('/api/db-status', { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { postgresConfigured: false, inventoryInitialized: false };
    }
    const data = (await res.json()) as Partial<DbStatusResponse>;
    return {
      postgresConfigured: Boolean(data.postgresConfigured),
      inventoryInitialized: Boolean(data.inventoryInitialized),
      ...(typeof data.vehicleCount === 'number' ? { vehicleCount: data.vehicleCount } : {}),
      ...(typeof data.error === 'string' ? { error: data.error } : {}),
    };
  } catch {
    return { postgresConfigured: false, inventoryInitialized: false };
  }
}

export async function pgClientFetchInventory(): Promise<{
  initialized: boolean;
  updatedAt: number;
  vehicles: Vehicle[];
}> {
  const res = await fetch('/api/inventory', { cache: 'no-store' });
  const data = await parseJsonResponse<{
    initialized?: boolean;
    updatedAt?: number;
    vehicles?: Vehicle[];
  }>(res);
  return {
    initialized: Boolean(data.initialized),
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
    vehicles: Array.isArray(data.vehicles) ? data.vehicles.map(normalizeVehicleRecord) : [],
  };
}

export async function pgClientFetchVehiclePhotos(vehicleId: string): Promise<string[]> {
  const res = await fetch(
    `/api/inventory/${encodeURIComponent(vehicleId)}/photos`,
    { cache: 'no-store' }
  );
  const data = await parseJsonResponse<{ photos?: string[] }>(res);
  return Array.isArray(data.photos) ? data.photos : [];
}

export async function pgClientSaveVehicle(
  rawVehicle: Vehicle,
  options?: { metadataOnly?: boolean }
): Promise<Vehicle> {
  const vehicle = normalizeVehicleRecord(rawVehicle);
  const headers = {
    'Content-Type': 'application/json',
    ...(await getBearerHeaders()),
  };

  if (options?.metadataOnly) {
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers,
      body: JSON.stringify({ vehicle, metadataOnly: true }),
    });
    const data = await parseJsonResponse<{ vehicle: Vehicle }>(res);
    return normalizeVehicleRecord(data.vehicle);
  }

  const fullGallery = (
    vehicle.galleryImages && vehicle.galleryImages.length > 0
      ? vehicle.galleryImages
      : vehicle.imageUrl
        ? [vehicle.imageUrl]
        : []
  )
    .filter(Boolean)
    .slice(0, MAX_VEHICLE_GALLERY_PHOTOS);

  const approxPayloadChars = fullGallery.reduce((sum, s) => sum + s.length, 0);
  const MAX_SINGLE_REQUEST_CHARS = 950_000;

  if (approxPayloadChars <= MAX_SINGLE_REQUEST_CHARS) {
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        vehicle: {
          ...vehicle,
          imageUrl: fullGallery[0] || vehicle.imageUrl,
          galleryImages: fullGallery,
          photoCount: fullGallery.length,
        },
        metadataOnly: false,
      }),
    });
    const data = await parseJsonResponse<{ vehicle: Vehicle }>(res);
    return normalizeVehicleRecord(data.vehicle);
  }

  // Stage metadata without wiping existing gallery, then stream small <= 950KB chunks and commit atomically
  const stageRes = await fetch('/api/inventory', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      vehicle: {
        ...vehicle,
        imageUrl: '',
        galleryImages: [],
      },
      metadataOnly: false,
      stageGallery: true,
    }),
  });
  const stageData = await parseJsonResponse<{ vehicle: Vehicle }>(stageRes);
  const savedId = stageData.vehicle?.id || vehicle.id;

  const chunks: string[][] = [];
  let idx = 0;
  while (idx < fullGallery.length) {
    const batch: string[] = [];
    let batchChars = 0;
    while (idx < fullGallery.length) {
      const nextImg = fullGallery[idx];
      if (batch.length > 0 && batchChars + nextImg.length > MAX_SINGLE_REQUEST_CHARS) {
        break;
      }
      batch.push(nextImg);
      batchChars += nextImg.length;
      idx += 1;
      if (batch.length >= 2) break;
    }
    chunks.push(batch);
  }

  let committedVehicle = stageData.vehicle;
  for (let c = 0; c < chunks.length; c++) {
    const isLast = c === chunks.length - 1;
    const chunkRes = await fetch(
      `/api/inventory/${encodeURIComponent(savedId)}/photos`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          photos: chunks[c],
          stage: true,
          commit: isLast,
        }),
      }
    );
    const chunkData = await parseJsonResponse<{
      ok: boolean;
      vehicle?: Vehicle;
    }>(chunkRes);
    if (isLast && chunkData.vehicle) {
      committedVehicle = chunkData.vehicle;
    }
  }

  return {
    ...committedVehicle,
    imageUrl: fullGallery[0] || committedVehicle.imageUrl,
    galleryImages: fullGallery,
    photoCount: fullGallery.length,
  };
}

export async function pgClientDeleteVehicle(vehicleId: string): Promise<void> {
  const res = await fetch(`/api/inventory/${encodeURIComponent(vehicleId)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientBulkDeleteVehicles(vehicleIds: string[]): Promise<void> {
  const res = await fetch('/api/inventory/bulk-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({ ids: vehicleIds }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientClearVehicles(): Promise<void> {
  const res = await fetch('/api/inventory/clear', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({}),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchBlogs(isAdmin: boolean): Promise<BlogPost[]> {
  const headers = isAdmin ? await getBearerHeaders() : {};
  const res = await fetch('/api/blogs', {
    cache: 'no-store',
    headers,
  });
  const data = await parseJsonResponse<{ posts?: BlogPost[] }>(res);
  return Array.isArray(data.posts) ? data.posts : [];
}

export async function pgClientSaveBlog(post: BlogPost): Promise<void> {
  const res = await fetch('/api/blogs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({ post }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientDeleteBlog(postId: string): Promise<void> {
  const res = await fetch(`/api/blogs/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientClearBlogs(): Promise<void> {
  const res = await fetch('/api/blogs/clear', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({}),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchQueries(): Promise<PortalQuery[]> {
  const res = await fetch('/api/queries', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{ queries?: PortalQuery[] }>(res);
  return Array.isArray(data.queries) ? data.queries : [];
}

export async function pgClientCreateQuery(item: PortalQuery): Promise<void> {
  const res = await fetch('/api/queries', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({ query: item }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchCustomerQueries(
  user?: User | null
): Promise<PortalQuery[]> {
  const headers = await getBearerHeaders(user);
  if (!headers.Authorization) return [];
  const res = await fetch('/api/customer/queries', {
    cache: 'no-store',
    headers,
  });
  const data = await parseJsonResponse<{ queries?: PortalQuery[] }>(res);
  return Array.isArray(data.queries) ? data.queries : [];
}

export async function pgClientFetchCustomerProfile(
  user?: User | null
): Promise<CustomerProfile | null> {
  const headers = await getBearerHeaders(user);
  if (!headers.Authorization) return null;
  const res = await fetch('/api/customer/profile', {
    cache: 'no-store',
    headers,
  });
  const data = await parseJsonResponse<{ profile?: CustomerProfile | null }>(res);
  return data.profile || null;
}

export async function pgClientSaveCustomerProfile(
  profile: CustomerProfile,
  user?: User | null
): Promise<CustomerProfile> {
  const headers = {
    'Content-Type': 'application/json',
    ...(await getBearerHeaders(user)),
  };
  const res = await fetch('/api/customer/profile', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ profile }),
  });
  const data = await parseJsonResponse<{ profile: CustomerProfile }>(res);
  return data.profile;
}

export async function pgClientUpdateQueryStatus(
  queryId: string,
  status: QueryStatus,
  adminNote?: string
): Promise<void> {
  const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({ status, adminNote }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientDeleteQuery(queryId: string): Promise<void> {
  const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientClearQueries(): Promise<void> {
  const res = await fetch('/api/queries/clear', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({}),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchChassisReports(): Promise<ChassisInspectionReport[]> {
  const res = await fetch('/api/chassis', { cache: 'no-store' });
  const data = await parseJsonResponse<{ reports?: ChassisInspectionReport[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function pgClientSaveChassisReport(
  report: ChassisInspectionReport
): Promise<void> {
  const res = await fetch('/api/chassis', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({ report }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchMediaSettings(): Promise<CloudMediaSettings | null> {
  const res = await fetch('/api/media-settings', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{ settings?: CloudMediaSettings | null }>(res);
  return data.settings || null;
}

export async function pgClientSaveMediaSettings(
  settings: CloudMediaSettings
): Promise<void> {
  const res = await fetch('/api/media-settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({
      cloudName: settings.cloudName.trim().toLowerCase(),
      uploadPreset: settings.uploadPreset.trim(),
    }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientDeleteMediaSettings(): Promise<void> {
  const res = await fetch('/api/media-settings', {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientFetchStaffProfile(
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
  const headers = await getBearerHeaders(user);
  if (!headers.Authorization) return null;
  const res = await fetch('/api/staff/profile', {
    cache: 'no-store',
    headers,
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    authorized?: boolean;
    profile?: CloudAdminRecord | null;
  };
  return data.authorized && data.profile ? data.profile : null;
}

function assertPrimaryOwner(): void {
  if (!isPrimaryOwnerUser(auth.currentUser)) {
    throw new Error(
      `Only the Store Owner (${PRIMARY_ADMIN_EMAIL}) can add, edit, or delete staff accounts.`
    );
  }
}

export async function pgClientListAdmins(): Promise<CloudAdminRecord[]> {
  assertPrimaryOwner();
  const res = await fetch('/api/staff/admins', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{ admins?: CloudAdminRecord[] }>(res);
  return Array.isArray(data.admins) ? data.admins : [];
}

export async function pgClientCreateEmployeeAccount(params: {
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
      'Staff Username must be 2-60 characters (letters, numbers, dots, underscores, or hyphens).'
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

  const res = await fetch('/api/staff/admins', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({
      uid: newUid,
      email: internalEmail,
      username: cleanUsername,
      fullName: params.fullName.trim(),
      role: params.role,
      portDesk: params.portDesk.trim() || 'Yokohama Export Desk',
    }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);

  return {
    uid: newUid,
    email: internalEmail,
    username: cleanUsername,
    fullName: params.fullName.trim(),
    role: params.role,
    portDesk: params.portDesk.trim() || 'Yokohama Export Desk',
  };
}

export async function pgClientUpdateAdmin(
  adminUid: string,
  params: { fullName: string; role: StaffRole; portDesk?: string }
): Promise<void> {
  assertPrimaryOwner();
  const res = await fetch(`/api/staff/admins/${encodeURIComponent(adminUid)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify(params),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientDeleteAdmin(adminUid: string): Promise<void> {
  assertPrimaryOwner();
  const res = await fetch(`/api/staff/admins/${encodeURIComponent(adminUid)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientListInvites(): Promise<StaffInviteRecord[]> {
  assertPrimaryOwner();
  const res = await fetch('/api/staff/invites', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{ invites?: StaffInviteRecord[] }>(res);
  return Array.isArray(data.invites) ? data.invites : [];
}

export async function pgClientAddInvite(params: {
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
    throw new Error('Enter a valid employee email address (3-120 characters).');
  }
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Store Owner email already has permanent Super Admin access.');
  }
  const cleanName = params.fullName.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Enter the employee full name.');
  }
  const inviteId = normalizedEmail.replace(/[^a-z0-9_-]/g, '_');
  const cleanDesk = (params.portDesk || 'Yokohama Export Desk').trim().slice(0, 80);

  const res = await fetch('/api/staff/invites', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify({
      id: inviteId,
      email: normalizedEmail,
      fullName: cleanName,
      role: params.role,
      portDesk: cleanDesk,
    }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);

  return {
    id: inviteId,
    email: normalizedEmail,
    fullName: cleanName,
    role: params.role,
    portDesk: cleanDesk,
  };
}

export async function pgClientUpdateInvite(
  inviteId: string,
  params: { fullName: string; role: StaffRole; portDesk?: string }
): Promise<void> {
  assertPrimaryOwner();
  const res = await fetch(`/api/staff/invites/${encodeURIComponent(inviteId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(await getBearerHeaders()),
    },
    body: JSON.stringify(params),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function pgClientDeleteInvite(inviteId: string): Promise<void> {
  assertPrimaryOwner();
  const res = await fetch(`/api/staff/invites/${encodeURIComponent(inviteId)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export interface VehicleViewStatsRecord {
  viewCount: number;
  lastViewedAt?: string;
}

export async function pgClientTrackVehicleView(vehicleId: string): Promise<void> {
  const safeId = String(vehicleId || '').trim();
  if (!safeId || !/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) return;
  await fetch(`/api/vehicle-views/${encodeURIComponent(safeId)}`, {
    method: 'POST',
    keepalive: true,
  });
}

export async function pgClientFetchVehicleViews(): Promise<
  Record<string, VehicleViewStatsRecord>
> {
  assertPrimaryOwner();
  const res = await fetch('/api/vehicle-views', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{
    views?: Record<string, VehicleViewStatsRecord>;
  }>(res);
  return data.views && typeof data.views === 'object' ? data.views : {};
}

export async function pgClientRecordCustomerLogin(
  user: User,
  defaults?: {
    preferredPortId?: string;
    country?: string;
    preferredShippingMethod?: string;
    preferredCurrency?: string;
  }
): Promise<void> {
  const headers = await getBearerHeaders(user);
  if (!headers.Authorization) return;
  await fetch('/api/customer/login-ping', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({
      fullName: user.displayName || '',
      photoUrl: user.photoURL || '',
      ...(defaults?.preferredPortId
        ? { preferredPortId: defaults.preferredPortId }
        : {}),
      ...(defaults?.country ? { country: defaults.country } : {}),
      ...(defaults?.preferredShippingMethod
        ? { preferredShippingMethod: defaults.preferredShippingMethod }
        : {}),
      ...(defaults?.preferredCurrency
        ? { preferredCurrency: defaults.preferredCurrency }
        : {}),
    }),
  });
}

export async function pgClientFetchAllCustomers(): Promise<CustomerProfile[]> {
  assertPrimaryOwner();
  const res = await fetch('/api/customers', {
    cache: 'no-store',
    headers: await getBearerHeaders(),
  });
  const data = await parseJsonResponse<{ customers?: CustomerProfile[] }>(res);
  return Array.isArray(data.customers) ? data.customers : [];
}

