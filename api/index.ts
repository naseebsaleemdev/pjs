import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  isPostgresConfigured,
  pgBulkDeleteVehicles,
  pgClearAllVehicles,
  pgClearBlogPosts,
  pgClearQueries,
  pgCreateQuery,
  pgDeleteAdmin,
  pgDeleteBlogPost,
  pgDeleteMediaSettings,
  pgDeleteQuery,
  pgDeleteStaffInvite,
  pgDeleteVehicle,
  pgFindAuthorizedStaffProfile,
  pgGetBlogPosts,
  pgGetChassisReports,
  pgGetCustomerProfile,
  pgGetCustomerQueries,
  pgGetInventorySnapshot,
  pgGetMediaSettings,
  pgGetQueries,
  pgGetAllVehicleViews,
  pgGetVehiclePhotos,
  pgIncrementVehicleView,
  pgListAdmins,
  pgListAllCustomers,
  pgListStaffInvites,
  pgRecordCustomerLogin,
  pgSaveMediaSettings,
  pgUpdateAdmin,
  pgUpdateQueryStatus,
  pgUpdateStaffInvite,
  pgUpdateVehicleGallery,
  pgUpsertAdmin,
  pgUpsertBlogPost,
  pgUpsertChassisReport,
  pgUpsertCustomerProfile,
  pgUpsertStaffInvite,
  pgUpsertVehicle,
  type PgAdminUserRecord,
} from './pgStore.ts';

const PRIMARY_OWNER_EMAIL = 'prosigtechnologies@gmail.com';
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  )
);

export interface StoredStaffUser {
  id: string;
  fullName: string;
  email: string;
  role: 'Super Admin' | 'Export Coordinator' | 'Blog Editor';
  portDesk: string;
  passwordSalt: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

export interface PublicStaffUser {
  id: string;
  fullName: string;
  email: string;
  role: 'Super Admin' | 'Export Coordinator' | 'Blog Editor';
  portDesk: string;
  active: boolean;
  createdAt: string;
}

interface SessionPayload {
  userId: string;
  email: string;
  role: string;
  exp: number;
}

type AdminRequest = IncomingMessage & { body?: unknown; originalUrl?: string };

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const revokedTokens = new Set<string>();

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getDataFilePath(fileName: string): string {
  const preferredDir =
    process.env.VERCEL === '1'
      ? path.join('/tmp', 'pjs-venture-data')
      : path.resolve(process.cwd(), '.data');
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, { recursive: true });
    }
    return path.resolve(preferredDir, fileName);
  } catch {
    const tmpDir = path.join('/tmp', 'pjs-venture-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return path.resolve(tmpDir, fileName);
  }
}

interface StoredInventoryRecord {
  initialized: boolean;
  updatedAt: number;
  vehicles: unknown[];
}

function loadInventoryRecord(): StoredInventoryRecord {
  try {
    const filePath = getDataFilePath('vehicles.json');
    if (!fs.existsSync(filePath)) {
      return { initialized: false, updatedAt: 0, vehicles: [] };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredInventoryRecord>;
    if (parsed && Array.isArray(parsed.vehicles)) {
      return {
        initialized: parsed.initialized !== false,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        vehicles: parsed.vehicles,
      };
    }
    return { initialized: false, updatedAt: 0, vehicles: [] };
  } catch {
    return { initialized: false, updatedAt: 0, vehicles: [] };
  }
}

function saveInventoryRecord(vehicles: unknown[]): StoredInventoryRecord {
  const record: StoredInventoryRecord = {
    initialized: true,
    updatedAt: Date.now(),
    vehicles,
  };
  const filePath = getDataFilePath('vehicles.json');
  fs.writeFileSync(filePath, JSON.stringify(record), 'utf8');
  return record;
}

function loadUsers(): StoredStaffUser[] {
  try {
    const filePath = getDataFilePath('staff-users.json');
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredStaffUser[]): void {
  const filePath = getDataFilePath('staff-users.json');
  fs.writeFileSync(filePath, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredStaffUser): PublicStaffUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    portDesk: user.portDesk,
    active: user.active,
    createdAt: user.createdAt,
  };
}

function extractBearerSession(req: IncomingMessage): SessionPayload | null {
  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';
  return verifyToken(token);
}

async function readJsonBody(req: AdminRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        const parsed = JSON.parse(req.body);
        return parsed && typeof parsed === 'object'
          ? (parsed as Record<string, unknown>)
          : {};
      } catch {
        return {};
      }
    }
    if (typeof req.body === 'object') {
      return req.body as Record<string, unknown>;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 25 * 1024 * 1024) {
      throw new Error('Request body exceeds 25MB limit');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function extractBearerToken(req: IncomingMessage): string {
  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  return authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';
}

async function verifyFirebaseIdToken(token: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
} | null> {
  if (!token || token.split('.').length !== 3) return null;
  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) return null;
    return {
      uid,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === 'string' ? payload.name : '',
    };
  } catch {
    return null;
  }
}

interface AuthorizedActor {
  uid: string;
  email: string;
  isPrimaryOwner: boolean;
  isAdmin: boolean;
  profile: PgAdminUserRecord | null;
}

async function resolveAuthorizedActor(
  req: IncomingMessage
): Promise<AuthorizedActor | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const session = verifyToken(token);
  if (session) {
    const email = session.email.trim().toLowerCase();
    return {
      uid: session.userId,
      email,
      isPrimaryOwner: email === PRIMARY_OWNER_EMAIL,
      isAdmin: true,
      profile: {
        uid: session.userId,
        email,
        fullName: 'Portal Administrator',
        role:
          session.role === 'Super Admin' ||
          session.role === 'Export Coordinator' ||
          session.role === 'Blog Editor'
            ? session.role
            : 'Super Admin',
        portDesk: 'Yokohama HQ',
      },
    };
  }

  const fb = await verifyFirebaseIdToken(token);
  if (!fb) return null;

  if (fb.email === PRIMARY_OWNER_EMAIL && fb.emailVerified) {
    return {
      uid: fb.uid,
      email: fb.email,
      isPrimaryOwner: true,
      isAdmin: true,
      profile: {
        uid: fb.uid,
        email: fb.email,
        fullName: fb.name || 'Primary Owner',
        role: 'Super Admin',
        portDesk: 'Yokohama HQ · Owner',
      },
    };
  }

  if (isPostgresConfigured()) {
    const profile = await pgFindAuthorizedStaffProfile(
      fb.uid,
      fb.email,
      fb.emailVerified
    );
    return {
      uid: fb.uid,
      email: fb.email,
      isPrimaryOwner: false,
      isAdmin: profile !== null,
      profile,
    };
  }

  return {
    uid: fb.uid,
    email: fb.email,
    isPrimaryOwner: false,
    isAdmin: false,
    profile: null,
  };
}

function normalizeRoutePath(rawUrl: string | undefined): string {
  const pathOnly = (rawUrl || '/').split('?')[0].replace(/\/+$/, '') || '/';
  if (pathOnly.startsWith('/api/admin')) {
    return pathOnly.slice('/api/admin'.length) || '/';
  }
  if (pathOnly.startsWith('/admin')) {
    return pathOnly.slice('/admin'.length) || '/';
  }
  if (pathOnly.startsWith('/api/')) {
    return pathOnly.slice('/api'.length) || '/';
  }
  if (pathOnly === '/api') {
    return '/';
  }
  return pathOnly;
}

export async function handleAdminRequest(
  req: AdminRequest,
  res: ServerResponse
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const routePath = normalizeRoutePath(req.originalUrl || req.url);

  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    if (method === 'GET' && routePath === '/location') {
      const readHeader = (name: string): string => {
        const val = req.headers[name];
        return typeof val === 'string' ? val.trim() : '';
      };

      const rawCountry =
        readHeader('x-vercel-ip-country') ||
        readHeader('cf-ipcountry') ||
        readHeader('x-country-code');
      const countryCode =
        rawCountry && rawCountry !== 'XX' && rawCountry !== 'T1'
          ? rawCountry.toUpperCase()
          : null;

      const rawCity = readHeader('x-vercel-ip-city');
      let city: string | null = null;
      if (rawCity) {
        try {
          city = decodeURIComponent(rawCity);
        } catch {
          city = rawCity;
        }
      }

      const region = readHeader('x-vercel-ip-country-region') || null;
      const latNum = Number.parseFloat(readHeader('x-vercel-ip-latitude'));
      const lngNum = Number.parseFloat(readHeader('x-vercel-ip-longitude'));

      sendJson(res, 200, {
        countryCode,
        city,
        region,
        latitude: Number.isFinite(latNum) ? latNum : null,
        longitude: Number.isFinite(lngNum) ? lngNum : null,
      });
      return;
    }

    if (method === 'GET' && routePath === '/db-status') {
      const pgReady = isPostgresConfigured();
      if (!pgReady) {
        sendJson(res, 200, {
          postgresConfigured: false,
          inventoryInitialized: false,
        });
        return;
      }
      try {
        const snap = await pgGetInventorySnapshot();
        sendJson(res, 200, {
          postgresConfigured: true,
          inventoryInitialized: snap.initialized,
          vehicleCount: snap.vehicles.length,
        });
      } catch (err) {
        console.error('PostgreSQL db-status error:', err);
        sendJson(res, 500, {
          postgresConfigured: true,
          inventoryInitialized: false,
          error: 'Could not connect to PostgreSQL database.',
        });
      }
      return;
    }

    // Inventory endpoints (Neon PostgreSQL primary when DATABASE_URL is configured)
    if (routePath === '/inventory') {
      if (method === 'GET') {
        if (isPostgresConfigured()) {
          const snap = await pgGetInventorySnapshot();
          sendJson(res, 200, snap);
          return;
        }
        const record = loadInventoryRecord();
        sendJson(res, 200, record);
        return;
      }

      if (method === 'POST') {
        if (!isPostgresConfigured()) {
          sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
          return;
        }
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
          return;
        }
        const body = await readJsonBody(req);
        const vehicle = body.vehicle as Record<string, unknown> | undefined;
        if (!vehicle || typeof vehicle !== 'object') {
          sendJson(res, 400, { error: 'Missing vehicle payload.' });
          return;
        }
        const saved = await pgUpsertVehicle(vehicle, {
          metadataOnly: body.metadataOnly === true,
          stageGallery: body.stageGallery === true,
        });
        sendJson(res, 200, { ok: true, vehicle: saved });
        return;
      }

      if (method === 'PUT') {
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Staff authentication required to save inventory.' });
          return;
        }
        const body = await readJsonBody(req);
        if (!Array.isArray(body.vehicles)) {
          sendJson(res, 400, { error: 'Request must include a vehicles array.' });
          return;
        }
        if (isPostgresConfigured()) {
          for (const item of body.vehicles) {
            if (item && typeof item === 'object') {
              await pgUpsertVehicle(item as Record<string, unknown>);
            }
          }
          sendJson(res, 200, {
            ok: true,
            updatedAt: Date.now(),
            count: body.vehicles.length,
          });
          return;
        }
        const saved = saveInventoryRecord(body.vehicles);
        sendJson(res, 200, {
          ok: true,
          updatedAt: saved.updatedAt,
          count: saved.vehicles.length,
        });
        return;
      }
    }

    if (routePath === '/inventory/bulk-delete' && method === 'POST') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      const body = await readJsonBody(req);
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      await pgBulkDeleteVehicles(ids);
      sendJson(res, 200, { ok: true, deletedCount: ids.length });
      return;
    }

    if (routePath === '/inventory/clear' && method === 'POST') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      await pgClearAllVehicles();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (routePath.startsWith('/inventory/')) {
      const rest = routePath.slice('/inventory/'.length);
      const parts = rest.split('/').filter(Boolean);
      const vehicleId = parts[0] ? decodeURIComponent(parts[0]) : '';

      if (parts.length === 2 && parts[1] === 'photos') {
        if (!isPostgresConfigured()) {
          sendJson(res, 200, { photos: [] });
          return;
        }
        if (method === 'GET') {
          const photos = await pgGetVehiclePhotos(vehicleId);
          sendJson(res, 200, { photos });
          return;
        }
        if (method === 'PUT') {
          const actor = await resolveAuthorizedActor(req);
          if (!actor?.isAdmin) {
            sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
            return;
          }
          const body = await readJsonBody(req);
          const photos = Array.isArray(body.photos) ? body.photos.map(String) : [];
          const append = body.append === true;
          const stage = body.stage === true;
          const commit = body.commit === true;
          const result = await pgUpdateVehicleGallery(vehicleId, photos, {
            append,
            stage,
            commit,
          });
          sendJson(res, 200, {
            ok: true,
            count: result.gallery.length,
            pendingCount: result.pendingCount,
            ...(result.vehicle ? { vehicle: result.vehicle } : {}),
          });
          return;
        }
      }

      if (parts.length === 1 && method === 'DELETE') {
        if (!isPostgresConfigured()) {
          sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
          return;
        }
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
          return;
        }
        await pgDeleteVehicle(vehicleId);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    // Private Per-Vehicle Visitor View Analytics (Public +1 write only; read strictly Primary Owner only)
    if (routePath === '/vehicle-views' && method === 'GET') {
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      if (!actor.isPrimaryOwner) {
        sendJson(res, 403, { error: 'Only Primary Store Owner can access vehicle view analytics.' });
        return;
      }
      if (!isPostgresConfigured()) {
        sendJson(res, 200, { views: {} });
        return;
      }
      const views = await pgGetAllVehicleViews();
      sendJson(res, 200, { views });
      return;
    }

    if (routePath.startsWith('/vehicle-views/') && method === 'POST') {
      const targetVehicleId = decodeURIComponent(
        routePath.slice('/vehicle-views/'.length)
      ).trim();
      if (!targetVehicleId || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetVehicleId)) {
        sendJson(res, 400, { error: 'Invalid vehicle ID.' });
        return;
      }
      if (isPostgresConfigured()) {
        await pgIncrementVehicleView(targetVehicleId);
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // Blog Posts
    if (routePath === '/blogs') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      if (method === 'GET') {
        const actor = await resolveAuthorizedActor(req);
        const posts = await pgGetBlogPosts(Boolean(actor?.isAdmin));
        sendJson(res, 200, { posts });
        return;
      }
      if (method === 'POST') {
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
          return;
        }
        const body = await readJsonBody(req);
        const post = body.post as Record<string, unknown> | undefined;
        if (!post || typeof post !== 'object') {
          sendJson(res, 400, { error: 'Missing blog post payload.' });
          return;
        }
        await pgUpsertBlogPost(post);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (routePath === '/blogs/clear' && method === 'POST') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      await pgClearBlogPosts();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (routePath.startsWith('/blogs/') && method === 'DELETE') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      const postId = decodeURIComponent(routePath.slice('/blogs/'.length));
      await pgDeleteBlogPost(postId);
      sendJson(res, 200, { ok: true });
      return;
    }

    // Buyer Inquiries (Public POST create, Admin-only GET/PATCH/DELETE)
    if (routePath === '/queries') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      if (method === 'GET') {
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
          return;
        }
        const queries = await pgGetQueries();
        sendJson(res, 200, { queries });
        return;
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const queryObj = body.query as Record<string, unknown> | undefined;
        if (
          !queryObj ||
          typeof queryObj !== 'object' ||
          typeof queryObj.buyerName !== 'string' ||
          !queryObj.buyerName.trim() ||
          typeof queryObj.phoneWhatsApp !== 'string' ||
          !queryObj.phoneWhatsApp.trim()
        ) {
          sendJson(res, 400, { error: 'Buyer name and WhatsApp/phone are required.' });
          return;
        }
        const token = extractBearerToken(req);
        const fb = token ? await verifyFirebaseIdToken(token) : null;
        const enrichedQuery = fb
          ? { ...queryObj, customerUid: fb.uid }
          : (() => {
              const copy = { ...queryObj };
              delete copy.customerUid;
              return copy;
            })();
        await pgCreateQuery(enrichedQuery);
        sendJson(res, 201, { ok: true });
        return;
      }
    }

    // Customer Portal Profile & Inquiries (Buyer-scoped via Firebase ID Token)
    if (routePath === '/customer/profile') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const token = extractBearerToken(req);
      const fb = token ? await verifyFirebaseIdToken(token) : null;
      if (!fb) {
        sendJson(res, 401, { error: 'Buyer sign-in required.' });
        return;
      }
      if (method === 'GET') {
        const profile = await pgGetCustomerProfile(fb.uid);
        sendJson(res, 200, { profile });
        return;
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const profileInput =
          body.profile && typeof body.profile === 'object'
            ? (body.profile as Record<string, unknown>)
            : {};
        const saved = await pgUpsertCustomerProfile(
          fb.uid,
          fb.email || String(profileInput.email || ''),
          profileInput
        );
        sendJson(res, 200, { ok: true, profile: saved });
        return;
      }
    }

    if (routePath === '/customer/login-ping' && method === 'POST') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const token = extractBearerToken(req);
      const fb = token ? await verifyFirebaseIdToken(token) : null;
      if (!fb) {
        sendJson(res, 401, { error: 'Buyer sign-in required.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (actor?.isAdmin || actor?.isPrimaryOwner) {
        sendJson(res, 200, { ok: true, skipped: true });
        return;
      }
      const body = await readJsonBody(req);
      const saved = await pgRecordCustomerLogin(
        fb.uid,
        fb.email || '',
        typeof body.fullName === 'string' ? body.fullName : undefined,
        typeof body.photoUrl === 'string' ? body.photoUrl : undefined,
        {
          preferredPortId:
            typeof body.preferredPortId === 'string'
              ? body.preferredPortId
              : undefined,
          country:
            typeof body.country === 'string' ? body.country : undefined,
          preferredShippingMethod:
            typeof body.preferredShippingMethod === 'string'
              ? body.preferredShippingMethod
              : undefined,
          preferredCurrency:
            typeof body.preferredCurrency === 'string'
              ? body.preferredCurrency
              : undefined,
        }
      );
      sendJson(res, 200, { ok: true, profile: saved });
      return;
    }

    if (routePath === '/customers' && method === 'GET') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isPrimaryOwner) {
        sendJson(res, 403, {
          error: 'Customer directory access is strictly restricted to the primary store owner.',
        });
        return;
      }
      const customers = await pgListAllCustomers();
      sendJson(res, 200, { customers });
      return;
    }

    if (routePath === '/customer/queries' && method === 'GET') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const token = extractBearerToken(req);
      const fb = token ? await verifyFirebaseIdToken(token) : null;
      if (!fb) {
        sendJson(res, 401, { error: 'Buyer sign-in required.' });
        return;
      }
      const queries = await pgGetCustomerQueries(
        fb.uid,
        fb.emailVerified ? fb.email : null
      );
      sendJson(res, 200, { queries });
      return;
    }

    if (routePath === '/queries/clear' && method === 'POST') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      await pgClearQueries();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (routePath.startsWith('/queries/')) {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      const queryId = decodeURIComponent(routePath.slice('/queries/'.length));
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const status =
          body.status === 'Proforma Sent' || body.status === 'Completed'
            ? body.status
            : 'New';
        const adminNote =
          typeof body.adminNote === 'string' ? body.adminNote : undefined;
        await pgUpdateQueryStatus(queryId, status, adminNote);
        sendJson(res, 200, { ok: true });
        return;
      }
      if (method === 'DELETE') {
        await pgDeleteQuery(queryId);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    // Chassis Reports
    if (routePath === '/chassis') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      if (method === 'GET') {
        const reports = await pgGetChassisReports();
        sendJson(res, 200, { reports });
        return;
      }
      if (method === 'POST') {
        const actor = await resolveAuthorizedActor(req);
        if (!actor?.isAdmin) {
          sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
          return;
        }
        const body = await readJsonBody(req);
        const report = body.report as Record<string, unknown> | undefined;
        if (!report || typeof report !== 'object') {
          sendJson(res, 400, { error: 'Missing chassis report payload.' });
          return;
        }
        await pgUpsertChassisReport(report);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    // Cloudinary Media Settings (Admin-only)
    if (routePath === '/media-settings') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isAdmin) {
        sendJson(res, 401, { error: 'Authorized staff sign-in required.' });
        return;
      }
      if (method === 'GET') {
        const settings = await pgGetMediaSettings();
        sendJson(res, 200, { settings });
        return;
      }
      if (method === 'PUT') {
        if (!actor.isPrimaryOwner) {
          sendJson(res, 403, { error: 'Only Primary Store Owner can update Cloudinary CDN settings.' });
          return;
        }
        const body = await readJsonBody(req);
        const cloudName =
          typeof body.cloudName === 'string' ? body.cloudName.trim().toLowerCase() : '';
        const uploadPreset =
          typeof body.uploadPreset === 'string' ? body.uploadPreset.trim() : '';
        if (!/^[a-z0-9_-]+$/.test(cloudName) || !/^[a-zA-Z0-9_.-]+$/.test(uploadPreset)) {
          sendJson(res, 400, { error: 'Invalid Cloudinary cloudName or uploadPreset.' });
          return;
        }
        await pgSaveMediaSettings(cloudName, uploadPreset);
        sendJson(res, 200, { ok: true });
        return;
      }
      if (method === 'DELETE') {
        if (!actor.isPrimaryOwner) {
          sendJson(res, 403, { error: 'Only Primary Store Owner can disconnect Cloudinary CDN settings.' });
          return;
        }
        await pgDeleteMediaSettings();
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    // Staff Profile & Primary Owner RBAC (PostgreSQL)
    if (routePath === '/staff/profile' && method === 'GET') {
      const actor = await resolveAuthorizedActor(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }
      sendJson(res, 200, {
        authorized: actor.isAdmin,
        isPrimaryOwner: actor.isPrimaryOwner,
        profile: actor.profile,
      });
      return;
    }

    if (routePath === '/staff/admins') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isPrimaryOwner) {
        sendJson(res, 403, { error: 'Only Primary Store Owner can manage staff.' });
        return;
      }
      if (method === 'GET') {
        const admins = await pgListAdmins();
        sendJson(res, 200, { admins });
        return;
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
        const role =
          body.role === 'Super Admin' ||
          body.role === 'Export Coordinator' ||
          body.role === 'Blog Editor'
            ? body.role
            : 'Export Coordinator';
        if (!uid || !email || !fullName) {
          sendJson(res, 400, { error: 'uid, email, and fullName are required.' });
          return;
        }
        await pgUpsertAdmin({
          uid,
          email,
          ...(typeof body.username === 'string' && body.username.trim()
            ? { username: body.username.trim().toLowerCase() }
            : {}),
          fullName,
          role,
          portDesk:
            typeof body.portDesk === 'string' && body.portDesk.trim()
              ? body.portDesk.trim()
              : 'Yokohama Export Desk',
        });
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (routePath.startsWith('/staff/admins/')) {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isPrimaryOwner) {
        sendJson(res, 403, { error: 'Only Primary Store Owner can manage staff.' });
        return;
      }
      const targetUid = decodeURIComponent(routePath.slice('/staff/admins/'.length));
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
        const role =
          body.role === 'Super Admin' ||
          body.role === 'Export Coordinator' ||
          body.role === 'Blog Editor'
            ? body.role
            : 'Export Coordinator';
        if (!fullName) {
          sendJson(res, 400, { error: 'Staff full name is required.' });
          return;
        }
        await pgUpdateAdmin(targetUid, {
          fullName,
          role,
          portDesk: typeof body.portDesk === 'string' ? body.portDesk : undefined,
        });
        sendJson(res, 200, { ok: true });
        return;
      }
      if (method === 'DELETE') {
        if (targetUid === actor.uid) {
          sendJson(res, 400, { error: 'Cannot remove your own active session.' });
          return;
        }
        await pgDeleteAdmin(targetUid);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (routePath === '/staff/invites') {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isPrimaryOwner) {
        sendJson(res, 403, { error: 'Only Primary Store Owner can manage invites.' });
        return;
      }
      if (method === 'GET') {
        const invites = await pgListStaffInvites();
        sendJson(res, 200, { invites });
        return;
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
        const role =
          body.role === 'Super Admin' ||
          body.role === 'Export Coordinator' ||
          body.role === 'Blog Editor'
            ? body.role
            : 'Export Coordinator';
        if (!id || !email || !fullName) {
          sendJson(res, 400, { error: 'id, email, and fullName are required.' });
          return;
        }
        await pgUpsertStaffInvite({
          id,
          email,
          fullName,
          role,
          portDesk:
            typeof body.portDesk === 'string' && body.portDesk.trim()
              ? body.portDesk.trim()
              : 'Yokohama Export Desk',
        });
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (routePath.startsWith('/staff/invites/')) {
      if (!isPostgresConfigured()) {
        sendJson(res, 503, { error: 'PostgreSQL DATABASE_URL is not configured.' });
        return;
      }
      const actor = await resolveAuthorizedActor(req);
      if (!actor?.isPrimaryOwner) {
        sendJson(res, 403, { error: 'Only Primary Store Owner can manage invites.' });
        return;
      }
      const inviteId = decodeURIComponent(routePath.slice('/staff/invites/'.length));
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
        const role =
          body.role === 'Super Admin' ||
          body.role === 'Export Coordinator' ||
          body.role === 'Blog Editor'
            ? body.role
            : 'Export Coordinator';
        if (!fullName) {
          sendJson(res, 400, { error: 'Staff full name is required.' });
          return;
        }
        await pgUpdateStaffInvite(inviteId, {
          fullName,
          role,
          portDesk: typeof body.portDesk === 'string' ? body.portDesk : undefined,
        });
        sendJson(res, 200, { ok: true });
        return;
      }
      if (method === 'DELETE') {
        await pgDeleteStaffInvite(inviteId);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (method === 'GET' && routePath === '/auth-status') {
      const users = loadUsers();
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      sendJson(res, 200, {
        initialized: users.length > 0,
        envPasscodeActive: envPasscode.length > 0,
      });
      return;
    }

    if (method === 'POST' && routePath === '/bootstrap') {
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      const users = loadUsers();
      if (users.length > 0 || envPasscode.length > 0) {
        sendJson(res, 409, {
          error: 'Admin portal is already initialized. Please sign in.',
        });
        return;
      }

      const body = await readJsonBody(req);
      const fullName =
        typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const portDesk =
        typeof body.portDesk === 'string' ? body.portDesk.trim() : 'Yokohama HQ';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!fullName || !email || !email.includes('@') || password.length < 6) {
        sendJson(res, 400, {
          error:
            'Provide a valid full name, email address, and password (at least 6 characters).',
        });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const firstUser: StoredStaffUser = {
        id: `usr-${Date.now()}`,
        fullName,
        email,
        role: 'Super Admin',
        portDesk: portDesk || 'Yokohama HQ',
        passwordSalt: salt,
        passwordHash: hash,
        active: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      saveUsers([firstUser]);

      const token = signToken({
        userId: firstUser.id,
        email: firstUser.email,
        role: firstUser.role,
        exp: Date.now() + 1000 * 60 * 60 * 12,
      });

      sendJson(res, 201, {
        token,
        user: toPublicUser(firstUser),
      });
      return;
    }

    if (method === 'POST' && routePath === '/login') {
      const body = await readJsonBody(req);
      const emailInput =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const passwordInput =
        typeof body.password === 'string' ? body.password : '';

      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      const users = loadUsers();

      if (envPasscode.length > 0 && passwordInput.length > 0) {
        const a = Buffer.from(passwordInput, 'utf8');
        const b = Buffer.from(envPasscode, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const matched = users.find((u) => u.email === emailInput) || users[0];
          const envUser: PublicStaffUser = matched
            ? toPublicUser(matched)
            : {
                id: 'env-admin',
                fullName: 'Portal Administrator',
                email: emailInput || 'admin@pjsventure.jp',
                role: 'Super Admin',
                portDesk: 'Yokohama HQ',
                active: true,
                createdAt: new Date().toISOString().slice(0, 10),
              };
          const token = signToken({
            userId: envUser.id,
            email: envUser.email,
            role: envUser.role,
            exp: Date.now() + 1000 * 60 * 60 * 12,
          });
          sendJson(res, 200, { token, user: envUser });
          return;
        }
      }

      const found = users.find((u) => u.email === emailInput && u.active);
      if (
        !found ||
        !verifyPassword(passwordInput, found.passwordSalt, found.passwordHash)
      ) {
        sendJson(res, 401, { error: 'Invalid staff email or password.' });
        return;
      }

      const token = signToken({
        userId: found.id,
        email: found.email,
        role: found.role,
        exp: Date.now() + 1000 * 60 * 60 * 12,
      });

      sendJson(res, 200, {
        token,
        user: toPublicUser(found),
      });
      return;
    }

    if (method === 'POST' && routePath === '/logout') {
      const authHeader =
        typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
      const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
      if (token) revokedTokens.add(token);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === 'GET' && routePath === '/me') {
      const session = extractBearerSession(req);
      if (!session) {
        sendJson(res, 401, { error: 'Authentication required' });
        return;
      }
      const users = loadUsers();
      const current = users.find((u) => u.id === session.userId);
      if (current) {
        sendJson(res, 200, { user: toPublicUser(current) });
        return;
      }
      sendJson(res, 200, {
        user: {
          id: session.userId || 'env-admin',
          fullName: 'Portal Administrator',
          email: session.email || 'admin@pjsventure.jp',
          role: (session.role as PublicStaffUser['role']) || 'Super Admin',
          portDesk: 'Yokohama HQ',
          active: true,
          createdAt: new Date().toISOString().slice(0, 10),
        },
      });
      return;
    }

    if (method === 'GET' && routePath === '/users') {
      const session = extractBearerSession(req);
      if (!session) {
        sendJson(res, 401, { error: 'Authentication required' });
        return;
      }
      const users = loadUsers().map(toPublicUser);
      sendJson(res, 200, { users });
      return;
    }

    if (method === 'POST' && routePath === '/users') {
      const session = extractBearerSession(req);
      if (!session) {
        sendJson(res, 401, { error: 'Authentication required' });
        return;
      }
      const body = await readJsonBody(req);
      const fullName =
        typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const roleInput = body.role;
      const role: StoredStaffUser['role'] =
        roleInput === 'Super Admin' ||
        roleInput === 'Export Coordinator' ||
        roleInput === 'Blog Editor'
          ? roleInput
          : 'Export Coordinator';
      const portDesk =
        typeof body.portDesk === 'string' && body.portDesk.trim()
          ? body.portDesk.trim()
          : 'Yokohama HQ';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!fullName || !email || !email.includes('@') || password.length < 6) {
        sendJson(res, 400, {
          error: 'Provide full name, valid email, and password (6+ chars).',
        });
        return;
      }

      const users = loadUsers();
      if (users.some((u) => u.email === email)) {
        sendJson(res, 409, {
          error: 'A staff user with this email already exists.',
        });
        return;
      }

      const { salt, hash } = hashPassword(password);
      const created: StoredStaffUser = {
        id: `usr-${Date.now()}`,
        fullName,
        email,
        role,
        portDesk,
        passwordSalt: salt,
        passwordHash: hash,
        active: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      saveUsers([created, ...users]);
      sendJson(res, 201, { user: toPublicUser(created) });
      return;
    }

    if (routePath.startsWith('/users/')) {
      const session = extractBearerSession(req);
      if (!session) {
        sendJson(res, 401, { error: 'Authentication required' });
        return;
      }
      const targetId = decodeURIComponent(routePath.slice('/users/'.length));

      if (method === 'PATCH') {
        const users = loadUsers();
        const idx = users.findIndex((u) => u.id === targetId);
        if (idx === -1) {
          sendJson(res, 404, { error: 'User not found.' });
          return;
        }

        const body = await readJsonBody(req);
        const existing = users[idx];
        const fullName =
          typeof body.fullName === 'string' && body.fullName.trim()
            ? body.fullName.trim()
            : existing.fullName;
        const portDesk =
          typeof body.portDesk === 'string' && body.portDesk.trim()
            ? body.portDesk.trim()
            : existing.portDesk;
        const roleInput = body.role;
        const role: StoredStaffUser['role'] =
          roleInput === 'Super Admin' ||
          roleInput === 'Export Coordinator' ||
          roleInput === 'Blog Editor'
            ? roleInput
            : existing.role;
        const active =
          typeof body.active === 'boolean' ? body.active : existing.active;

        let passwordSalt = existing.passwordSalt;
        let passwordHash = existing.passwordHash;
        if (typeof body.password === 'string' && body.password.length >= 6) {
          const nextHash = hashPassword(body.password);
          passwordSalt = nextHash.salt;
          passwordHash = nextHash.hash;
        }

        const updated: StoredStaffUser = {
          ...existing,
          fullName,
          portDesk,
          role,
          active,
          passwordSalt,
          passwordHash,
        };
        users[idx] = updated;
        saveUsers(users);
        sendJson(res, 200, { user: toPublicUser(updated) });
        return;
      }

      if (method === 'DELETE') {
        if (session.userId === targetId) {
          sendJson(res, 400, {
            error: 'Cannot delete the currently signed-in account.',
          });
          return;
        }
        const users = loadUsers();
        const filtered = users.filter((u) => u.id !== targetId);
        if (filtered.length === users.length) {
          sendJson(res, 404, { error: 'User not found.' });
          return;
        }
        saveUsers(filtered);
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    sendJson(res, 404, { error: 'Staff API route not found.' });
  } catch (err) {
    console.error('Staff API error:', err);
    sendJson(res, 500, { error: 'Internal server error handling staff request.' });
  }
}

export default async function handler(
  req: AdminRequest,
  res: ServerResponse
): Promise<void> {
  await handleAdminRequest(req, res);
}
