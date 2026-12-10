import { Pool } from 'pg';

declare global {
  var _pjsNeonPool: Pool | undefined;
  var _pjsNeonPoolUrl: string | undefined;
  var _pjsNeonSchemaReady: Promise<void> | undefined;
}

export function isPostgresConfigured(): boolean {
  const url = String(process.env.DATABASE_URL || '').trim();
  return /^postgres(ql)?:\/\//i.test(url);
}

function buildPgConnectionConfig(rawUrl: string): {
  connectionString: string;
  ssl?: { rejectUnauthorized: boolean };
} {
  try {
    const parsed = new URL(rawUrl);
    // Avoid channel_binding=require issues on older libpq/pg-connection-string versions while keeping TLS enabled
    parsed.searchParams.delete('channel_binding');
    const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    const needsSsl =
      sslMode === 'require' ||
      sslMode === 'verify-ca' ||
      sslMode === 'verify-full' ||
      parsed.hostname.includes('neon.tech') ||
      parsed.hostname.includes('supabase');
    return {
      connectionString: parsed.toString(),
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  } catch {
    return {
      connectionString: rawUrl,
      ssl: { rejectUnauthorized: false },
    };
  }
}

export function getPgPool(): Pool {
  const rawUrl = String(process.env.DATABASE_URL || '').trim();
  if (!isPostgresConfigured()) {
    throw new Error('DATABASE_URL is not configured.');
  }
  if (!globalThis._pjsNeonPool || globalThis._pjsNeonPoolUrl !== rawUrl) {
    const cfg = buildPgConnectionConfig(rawUrl);
    globalThis._pjsNeonPool = new Pool({
      connectionString: cfg.connectionString,
      ...(cfg.ssl ? { ssl: cfg.ssl } : {}),
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
    });
    globalThis._pjsNeonPoolUrl = rawUrl;
    globalThis._pjsNeonSchemaReady = undefined;
    globalThis._pjsNeonPool.on('error', (err) => {
      console.error('Unexpected idle PostgreSQL client error:', err);
    });
  }
  return globalThis._pjsNeonPool;
}

export async function ensurePgSchema(): Promise<void> {
  const pool = getPgPool();
  if (!globalThis._pjsNeonSchemaReady) {
    globalThis._pjsNeonSchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_vehicles (
          id TEXT PRIMARY KEY,
          stock_no TEXT NOT NULL,
          data JSONB NOT NULL,
          gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
          pending_gallery JSONB,
          sort_ts BIGINT NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        ALTER TABLE pg_vehicles
        ADD COLUMN IF NOT EXISTS pending_gallery JSONB;
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_portal_settings (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_blog_posts (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Published',
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_queries (
          id TEXT PRIMARY KEY,
          status TEXT NOT NULL DEFAULT 'New',
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_chassis_reports (
          id TEXT PRIMARY KEY,
          chassis_no TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_admins (
          uid TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          username TEXT,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'Export Coordinator',
          port_desk TEXT NOT NULL DEFAULT 'Yokohama Export Desk',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_staff_invites (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'Export Coordinator',
          port_desk TEXT NOT NULL DEFAULT 'Yokohama Export Desk',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_vehicle_views (
          vehicle_id TEXT PRIMARY KEY,
          view_count BIGINT NOT NULL DEFAULT 0,
          last_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS pg_customers (
          uid TEXT PRIMARY KEY,
          email TEXT NOT NULL DEFAULT '',
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      globalThis._pjsNeonSchemaReady = undefined;
      throw err;
    });
  }
  await globalThis._pjsNeonSchemaReady;
}

export function sanitizePgId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  return (cleaned || `item-${Date.now()}`).slice(0, 128);
}

function extractSortTs(id: string): number {
  const tail = String(id || '').split('-').pop() || '';
  const num = Number(tail);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : Date.now();
}

function stripInternalVehicleFields(
  rawVehicle: Record<string, unknown>
): Record<string, unknown> {
  const copy = { ...rawVehicle };
  delete copy._staging;
  return copy;
}

function buildCompactVehicleForList(
  rawVehicle: Record<string, unknown>,
  safeId: string,
  fullGallery: string[]
): Record<string, unknown> {
  const cleanedVehicle = stripInternalVehicleFields(rawVehicle);
  const cover =
    fullGallery[0] ||
    (typeof cleanedVehicle.imageUrl === 'string' ? cleanedVehicle.imageUrl : '') ||
    '';
  const allLightUrls =
    fullGallery.length > 0 &&
    fullGallery.every((u) => !u.startsWith('data:image/') && u.length <= 1500);

  // Keep CDN URLs inline completely; for inline Base64 data URIs, keep first 3 previews inline and serve full 30 via /photos endpoint
  const listGallery = allLightUrls ? fullGallery : fullGallery.slice(0, 3);

  return {
    ...cleanedVehicle,
    id: safeId,
    imageUrl: cover,
    galleryImages: listGallery,
    photoCount: fullGallery.length > 0 ? fullGallery.length : cover ? 1 : 0,
  };
}

export async function pgGetInventorySnapshot(): Promise<{
  initialized: boolean;
  updatedAt: number;
  vehicles: Record<string, unknown>[];
}> {
  await ensurePgSchema();
  const pool = getPgPool();
  const [settingRes, vehiclesRes] = await Promise.all([
    pool.query(`SELECT value FROM pg_portal_settings WHERE key = $1 LIMIT 1`, [
      'inventory',
    ]),
    pool.query(
      `SELECT id, data, EXTRACT(EPOCH FROM updated_at) * 1000 AS ts_ms
       FROM pg_vehicles
       WHERE COALESCE((data->>'_staging')::boolean, false) = false
       ORDER BY sort_ts DESC, updated_at DESC`
    ),
  ]);

  const initialized = Boolean(settingRes.rows[0]?.value?.initialized === true);
  const vehicles = vehiclesRes.rows.map((r) => r.data as Record<string, unknown>);
  const latestTs =
    vehiclesRes.rows.reduce(
      (max, r) => Math.max(max, Number(r.ts_ms) || 0),
      0
    ) || Date.now();

  return {
    initialized,
    updatedAt: latestTs,
    vehicles,
  };
}

export async function pgGetVehiclePhotos(vehicleId: string): Promise<string[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeId = sanitizePgId(vehicleId);
  const res = await pool.query(
    `SELECT gallery FROM pg_vehicles WHERE id = $1 LIMIT 1`,
    [safeId]
  );
  const raw = res.rows[0]?.gallery;
  return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
}

export async function pgUpsertVehicle(
  vehicle: Record<string, unknown>,
  options?: { metadataOnly?: boolean; stageGallery?: boolean }
): Promise<Record<string, unknown>> {
  await ensurePgSchema();
  const pool = getPgPool();
  const cleanVehicle = stripInternalVehicleFields(vehicle);
  const safeId = sanitizePgId(String(cleanVehicle.id || `pjv-${Date.now()}`));
  const stockNo = String(cleanVehicle.stockNo || 'PJV-UNIT').trim().slice(0, 40);
  const sortTs = extractSortTs(safeId);

  if (options?.metadataOnly || options?.stageGallery) {
    const existingRes = await pool.query(
      `SELECT data, gallery FROM pg_vehicles WHERE id = $1 LIMIT 1`,
      [safeId]
    );
    if (existingRes.rows.length > 0) {
      const existingGalleryRaw = existingRes.rows[0].gallery;
      const existingGallery = Array.isArray(existingGalleryRaw)
        ? existingGalleryRaw.map(String).filter(Boolean)
        : [];
      const existingData = existingRes.rows[0].data as Record<string, unknown>;
      const preserveStagingFlag =
        existingData._staging === true && existingGallery.length === 0;
      const mergedCompact = buildCompactVehicleForList(
        {
          ...cleanVehicle,
          imageUrl: existingData.imageUrl || cleanVehicle.imageUrl || '',
        },
        safeId,
        existingGallery
      );
      const nextData = preserveStagingFlag
        ? { ...mergedCompact, _staging: true }
        : mergedCompact;

      if (options?.stageGallery) {
        await pool.query(
          `UPDATE pg_vehicles
           SET stock_no = $2,
               data = $3::jsonb,
               pending_gallery = '[]'::jsonb,
               updated_at = NOW()
           WHERE id = $1`,
          [safeId, stockNo, JSON.stringify(nextData)]
        );
      } else {
        await pool.query(
          `UPDATE pg_vehicles
           SET stock_no = $2, data = $3::jsonb, updated_at = NOW()
           WHERE id = $1`,
          [safeId, stockNo, JSON.stringify(nextData)]
        );
        await pgMarkInventoryInitialized();
      }
      return { ...mergedCompact, galleryImages: existingGallery };
    }

    if (options?.stageGallery) {
      // Brand new vehicle with chunked photo upload: hold in staging until final chunk commits atomically
      const stagedData = {
        ...cleanVehicle,
        id: safeId,
        imageUrl: '',
        galleryImages: [],
        photoCount: 0,
        _staging: true,
      };
      await pool.query(
        `INSERT INTO pg_vehicles (id, stock_no, data, gallery, pending_gallery, sort_ts, updated_at)
         VALUES ($1, $2, $3::jsonb, '[]'::jsonb, '[]'::jsonb, $4, NOW())
         ON CONFLICT (id) DO UPDATE SET
           stock_no = EXCLUDED.stock_no,
           data = EXCLUDED.data,
           pending_gallery = '[]'::jsonb,
           updated_at = NOW()`,
        [safeId, stockNo, JSON.stringify(stagedData), sortTs]
      );
      return { ...cleanVehicle, id: safeId };
    }
  }

  const rawGallery = Array.isArray(cleanVehicle.galleryImages)
    ? cleanVehicle.galleryImages.map(String).filter(Boolean).slice(0, 30)
    : typeof cleanVehicle.imageUrl === 'string' && cleanVehicle.imageUrl
      ? [cleanVehicle.imageUrl]
      : [];

  const compactData = buildCompactVehicleForList(cleanVehicle, safeId, rawGallery);

  await pool.query(
    `INSERT INTO pg_vehicles (id, stock_no, data, gallery, pending_gallery, sort_ts, updated_at)
     VALUES ($1, $2, $3::jsonb, $4::jsonb, NULL, $5, NOW())
     ON CONFLICT (id) DO UPDATE SET
       stock_no = EXCLUDED.stock_no,
       data = EXCLUDED.data,
       gallery = EXCLUDED.gallery,
       pending_gallery = NULL,
       updated_at = NOW()`,
    [safeId, stockNo, JSON.stringify(compactData), JSON.stringify(rawGallery), sortTs]
  );

  await pgMarkInventoryInitialized();
  return { ...compactData, galleryImages: rawGallery };
}

export async function pgUpdateVehicleGallery(
  vehicleId: string,
  photos: string[],
  options?: { append?: boolean; stage?: boolean; commit?: boolean }
): Promise<{
  gallery: string[];
  pendingCount: number;
  vehicle?: Record<string, unknown>;
}> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeId = sanitizePgId(vehicleId);
  const existingRes = await pool.query(
    `SELECT data, gallery, pending_gallery FROM pg_vehicles WHERE id = $1 LIMIT 1`,
    [safeId]
  );
  if (existingRes.rows.length === 0) {
    throw new Error('Vehicle record not found.');
  }
  const existingData = existingRes.rows[0].data as Record<string, unknown>;
  const existingGallery = Array.isArray(existingRes.rows[0].gallery)
    ? existingRes.rows[0].gallery.map(String).filter(Boolean)
    : [];
  const existingPending = Array.isArray(existingRes.rows[0].pending_gallery)
    ? existingRes.rows[0].pending_gallery.map(String).filter(Boolean)
    : [];

  const cleanPhotos = photos.map(String).filter(Boolean);

  if (options?.stage) {
    const nextPending = [...existingPending, ...cleanPhotos].slice(0, 30);
    if (!options.commit) {
      await pool.query(
        `UPDATE pg_vehicles
         SET pending_gallery = $2::jsonb, updated_at = NOW()
         WHERE id = $1`,
        [safeId, JSON.stringify(nextPending)]
      );
      return { gallery: existingGallery, pendingCount: nextPending.length };
    }

    const committedCompact = buildCompactVehicleForList(
      existingData,
      safeId,
      nextPending
    );
    await pool.query(
      `UPDATE pg_vehicles
       SET data = $2::jsonb,
           gallery = $3::jsonb,
           pending_gallery = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [safeId, JSON.stringify(committedCompact), JSON.stringify(nextPending)]
    );
    await pgMarkInventoryInitialized();
    return {
      gallery: nextPending,
      pendingCount: nextPending.length,
      vehicle: { ...committedCompact, galleryImages: nextPending },
    };
  }

  const nextGallery = (
    options?.append ? [...existingGallery, ...cleanPhotos] : cleanPhotos
  )
    .map(String)
    .filter(Boolean)
    .slice(0, 30);

  const nextCompact = buildCompactVehicleForList(existingData, safeId, nextGallery);
  await pool.query(
    `UPDATE pg_vehicles
     SET data = $2::jsonb,
         gallery = $3::jsonb,
         pending_gallery = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [safeId, JSON.stringify(nextCompact), JSON.stringify(nextGallery)]
  );
  await pgMarkInventoryInitialized();
  return {
    gallery: nextGallery,
    pendingCount: 0,
    vehicle: { ...nextCompact, galleryImages: nextGallery },
  };
}

export async function pgMarkInventoryInitialized(): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(
    `INSERT INTO pg_portal_settings (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    ['inventory', JSON.stringify({ initialized: true })]
  );
}

export async function pgDeleteVehicle(vehicleId: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeId = sanitizePgId(vehicleId);
  await pool.query(`DELETE FROM pg_vehicles WHERE id = $1`, [safeId]);
  await pool.query(`DELETE FROM pg_vehicle_views WHERE vehicle_id = $1`, [safeId]);
  await pgMarkInventoryInitialized();
}

export async function pgBulkDeleteVehicles(vehicleIds: string[]): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const cleanIds = vehicleIds.map((id) => sanitizePgId(id)).filter(Boolean);
  if (cleanIds.length > 0) {
    await pool.query(`DELETE FROM pg_vehicles WHERE id = ANY($1::text[])`, [cleanIds]);
    await pool.query(`DELETE FROM pg_vehicle_views WHERE vehicle_id = ANY($1::text[])`, [cleanIds]);
  }
  await pgMarkInventoryInitialized();
}

export async function pgClearAllVehicles(): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_vehicles`);
  await pool.query(`DELETE FROM pg_vehicle_views`);
  await pgMarkInventoryInitialized();
}

export async function pgIncrementVehicleView(vehicleId: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeId = sanitizePgId(vehicleId);
  await pool.query(
    `INSERT INTO pg_vehicle_views (vehicle_id, view_count, last_viewed_at)
     SELECT $1, 1, NOW()
     WHERE EXISTS (SELECT 1 FROM pg_vehicles WHERE id = $1)
     ON CONFLICT (vehicle_id) DO UPDATE SET
       view_count = pg_vehicle_views.view_count + 1,
       last_viewed_at = NOW()`,
    [safeId]
  );
}

export async function pgGetAllVehicleViews(): Promise<
  Record<string, { viewCount: number; lastViewedAt: string }>
> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT vehicle_id, view_count, last_viewed_at FROM pg_vehicle_views`
  );
  const map: Record<string, { viewCount: number; lastViewedAt: string }> = {};
  for (const row of res.rows) {
    const id = String(row.vehicle_id || '').trim();
    if (!id) continue;
    const countNum = Number(row.view_count);
    map[id] = {
      viewCount: Number.isFinite(countNum) && countNum > 0 ? Math.floor(countNum) : 0,
      lastViewedAt: row.last_viewed_at
        ? new Date(row.last_viewed_at).toISOString()
        : '',
    };
  }
  return map;
}

export async function pgGetBlogPosts(includeDrafts: boolean): Promise<Record<string, unknown>[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = includeDrafts
    ? await pool.query(`SELECT data FROM pg_blog_posts ORDER BY updated_at DESC`)
    : await pool.query(
        `SELECT data FROM pg_blog_posts WHERE status = $1 ORDER BY updated_at DESC`,
        ['Published']
      );
  return res.rows.map((r) => r.data as Record<string, unknown>);
}

export async function pgUpsertBlogPost(post: Record<string, unknown>): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const id = sanitizePgId(String(post.id || `blog-${Date.now()}`));
  const slug = String(post.slug || id).trim().slice(0, 140);
  const status = post.status === 'Draft' ? 'Draft' : 'Published';
  const payload = { ...post, id, slug, status };
  await pool.query(
    `INSERT INTO pg_blog_posts (id, slug, status, data, updated_at)
     VALUES ($1, $2, $3, $4::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       slug = EXCLUDED.slug,
       status = EXCLUDED.status,
       data = EXCLUDED.data,
       updated_at = NOW()`,
    [id, slug, status, JSON.stringify(payload)]
  );
}

export async function pgDeleteBlogPost(postId: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_blog_posts WHERE id = $1`, [sanitizePgId(postId)]);
}

export async function pgClearBlogPosts(): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_blog_posts`);
}

export async function pgGetQueries(): Promise<Record<string, unknown>[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT data FROM pg_queries ORDER BY created_at DESC LIMIT 250`
  );
  return res.rows.map((r) => r.data as Record<string, unknown>);
}

export async function pgGetCustomerQueries(
  uid: string,
  email?: string | null
): Promise<Record<string, unknown>[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const cleanUid = String(uid || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanUid) return [];
  const res = cleanEmail
    ? await pool.query(
        `SELECT data FROM pg_queries
         WHERE data->>'customerUid' = $1 OR LOWER(COALESCE(data->>'email', '')) = $2
         ORDER BY created_at DESC LIMIT 120`,
        [cleanUid, cleanEmail]
      )
    : await pool.query(
        `SELECT data FROM pg_queries
         WHERE data->>'customerUid' = $1
         ORDER BY created_at DESC LIMIT 120`,
        [cleanUid]
      );
  return res.rows.map((r) => r.data as Record<string, unknown>);
}

export async function pgCreateQuery(queryRecord: Record<string, unknown>): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const id = sanitizePgId(String(queryRecord.id || `q-${Date.now()}`));
  const payload: Record<string, unknown> = {
    id,
    referenceId: String(queryRecord.referenceId || `PJV-${Date.now()}`).trim().slice(0, 40),
    ...(typeof queryRecord.customerUid === 'string' && queryRecord.customerUid.trim()
      ? { customerUid: queryRecord.customerUid.trim().slice(0, 128) }
      : {}),
    type: String(queryRecord.type || 'Vehicle Inquiry').slice(0, 60),
    status: 'New',
    buyerName: String(queryRecord.buyerName || 'Website Visitor').trim().slice(0, 120),
    companyName: String(queryRecord.companyName || '').trim().slice(0, 160),
    email: String(queryRecord.email || '').trim().toLowerCase().slice(0, 160),
    phoneWhatsApp: String(queryRecord.phoneWhatsApp || 'WhatsApp / Inquiry').trim().slice(0, 60),
    destinationPort: String(queryRecord.destinationPort || 'To Be Confirmed').trim().slice(0, 120),
    subject: String(queryRecord.subject || 'Export Vehicle Inquiry').trim().slice(0, 200),
    vehicleRefs: Array.isArray(queryRecord.vehicleRefs)
      ? queryRecord.vehicleRefs.slice(0, 20).map((r) => String(r).slice(0, 40))
      : [],
    notes: String(queryRecord.notes || '').slice(0, 4000),
    createdAt: String(queryRecord.createdAt || new Date().toISOString()).slice(0, 60),
    ...(queryRecord.shippingMethod
      ? { shippingMethod: String(queryRecord.shippingMethod).slice(0, 40) }
      : {}),
    ...(typeof queryRecord.estimatedCifUsd === 'number' && Number.isFinite(queryRecord.estimatedCifUsd)
      ? { estimatedCifUsd: Math.max(0, queryRecord.estimatedCifUsd) }
      : {}),
  };
  await pool.query(
    `INSERT INTO pg_queries (id, status, data, created_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
    [id, 'New', JSON.stringify(payload)]
  );
}

export async function pgUpdateQueryStatus(
  queryId: string,
  status: 'New' | 'Proforma Sent' | 'Completed',
  adminNote?: string
): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeId = sanitizePgId(queryId);
  const existing = await pool.query(
    `SELECT data FROM pg_queries WHERE id = $1 LIMIT 1`,
    [safeId]
  );
  if (existing.rows.length === 0) return;
  const nextData: Record<string, unknown> = {
    ...(existing.rows[0].data as Record<string, unknown>),
    status,
    ...(adminNote !== undefined ? { adminNote: String(adminNote).slice(0, 2000) } : {}),
  };
  await pool.query(
    `UPDATE pg_queries SET status = $2, data = $3::jsonb WHERE id = $1`,
    [safeId, status, JSON.stringify(nextData)]
  );
}

export async function pgDeleteQuery(queryId: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_queries WHERE id = $1`, [sanitizePgId(queryId)]);
}

export async function pgClearQueries(): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_queries`);
}

export async function pgGetChassisReports(): Promise<Record<string, unknown>[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT data FROM pg_chassis_reports ORDER BY updated_at DESC`
  );
  return res.rows.map((r) => r.data as Record<string, unknown>);
}

export async function pgUpsertChassisReport(report: Record<string, unknown>): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const id = sanitizePgId(String(report.id || `rep-${Date.now()}`));
  const chassisNo = String(report.chassisNo || '').trim().toUpperCase().slice(0, 60);
  const payload = { ...report, id, chassisNo };
  await pool.query(
    `INSERT INTO pg_chassis_reports (id, chassis_no, data, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       chassis_no = EXCLUDED.chassis_no,
       data = EXCLUDED.data,
       updated_at = NOW()`,
    [id, chassisNo, JSON.stringify(payload)]
  );
}

export async function pgGetMediaSettings(): Promise<{
  provider: 'cloudinary';
  cloudName: string;
  uploadPreset: string;
} | null> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT value FROM pg_portal_settings WHERE key = $1 LIMIT 1`,
    ['cloudinary']
  );
  const val = res.rows[0]?.value as Record<string, unknown> | undefined;
  if (
    val &&
    val.provider === 'cloudinary' &&
    typeof val.cloudName === 'string' &&
    val.cloudName &&
    typeof val.uploadPreset === 'string' &&
    val.uploadPreset
  ) {
    return {
      provider: 'cloudinary',
      cloudName: val.cloudName.trim().toLowerCase(),
      uploadPreset: val.uploadPreset.trim(),
    };
  }
  return null;
}

export async function pgSaveMediaSettings(
  cloudName: string,
  uploadPreset: string
): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  const payload = {
    provider: 'cloudinary',
    cloudName: cloudName.trim().toLowerCase(),
    uploadPreset: uploadPreset.trim(),
  };
  await pool.query(
    `INSERT INTO pg_portal_settings (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    ['cloudinary', JSON.stringify(payload)]
  );
}

export async function pgDeleteMediaSettings(): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_portal_settings WHERE key = $1`, ['cloudinary']);
}

export interface PgAdminUserRecord {
  uid: string;
  email: string;
  username?: string;
  fullName: string;
  role: 'Super Admin' | 'Export Coordinator' | 'Blog Editor';
  portDesk?: string;
  createdAt?: string;
}

export interface PgStaffInviteRecord {
  id: string;
  email: string;
  fullName: string;
  role: 'Super Admin' | 'Export Coordinator' | 'Blog Editor';
  portDesk?: string;
  createdAt?: string;
}

export async function pgFindAuthorizedStaffProfile(
  uid: string,
  email?: string | null,
  emailVerified?: boolean
): Promise<PgAdminUserRecord | null> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT uid, email, username, full_name, role, port_desk, created_at
     FROM pg_admins WHERE uid = $1 LIMIT 1`,
    [uid]
  );
  if (res.rows.length > 0) {
    const row = res.rows[0];
    return {
      uid: String(row.uid),
      email: String(row.email),
      ...(row.username ? { username: String(row.username) } : {}),
      fullName: String(row.full_name),
      role: row.role as PgAdminUserRecord['role'],
      ...(row.port_desk ? { portDesk: String(row.port_desk) } : {}),
      createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : '',
    };
  }

  if (email && emailVerified) {
    const normalized = email.trim().toLowerCase();
    const invRes = await pool.query(
      `SELECT id, email, full_name, role, port_desk, created_at
       FROM pg_staff_invites WHERE LOWER(email) = $1 LIMIT 1`,
      [normalized]
    );
    if (invRes.rows.length > 0) {
      const inv = invRes.rows[0];
      return {
        uid,
        email: normalized,
        fullName: String(inv.full_name),
        role: inv.role as PgAdminUserRecord['role'],
        ...(inv.port_desk ? { portDesk: String(inv.port_desk) } : {}),
        createdAt: inv.created_at ? new Date(inv.created_at).toISOString().slice(0, 10) : '',
      };
    }
  }
  return null;
}

export async function pgListAdmins(): Promise<PgAdminUserRecord[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT uid, email, username, full_name, role, port_desk, created_at
     FROM pg_admins ORDER BY created_at DESC`
  );
  return res.rows.map((row) => ({
    uid: String(row.uid),
    email: String(row.email),
    ...(row.username ? { username: String(row.username) } : {}),
    fullName: String(row.full_name),
    role: row.role as PgAdminUserRecord['role'],
    ...(row.port_desk ? { portDesk: String(row.port_desk) } : {}),
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : '',
  }));
}

export async function pgUpsertAdmin(record: PgAdminUserRecord): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(
    `INSERT INTO pg_admins (uid, email, username, full_name, role, port_desk, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (uid) DO UPDATE SET
       email = EXCLUDED.email,
       username = COALESCE(EXCLUDED.username, pg_admins.username),
       full_name = EXCLUDED.full_name,
       role = EXCLUDED.role,
       port_desk = EXCLUDED.port_desk`,
    [
      record.uid,
      record.email.trim().toLowerCase(),
      record.username ? record.username.trim().toLowerCase() : null,
      record.fullName.trim(),
      record.role,
      record.portDesk?.trim() || 'Yokohama Export Desk',
    ]
  );
}

export async function pgUpdateAdmin(
  uid: string,
  params: {
    fullName: string;
    role: PgAdminUserRecord['role'];
    portDesk?: string;
  }
): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(
    `UPDATE pg_admins
     SET full_name = $2, role = $3, port_desk = $4
     WHERE uid = $1`,
    [
      uid,
      params.fullName.trim().slice(0, 120),
      params.role,
      (params.portDesk || 'Yokohama Export Desk').trim().slice(0, 80),
    ]
  );
}

export async function pgDeleteAdmin(uid: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_admins WHERE uid = $1`, [uid]);
}

export async function pgListStaffInvites(): Promise<PgStaffInviteRecord[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT id, email, full_name, role, port_desk, created_at
     FROM pg_staff_invites ORDER BY created_at DESC`
  );
  return res.rows.map((row) => ({
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    role: row.role as PgStaffInviteRecord['role'],
    ...(row.port_desk ? { portDesk: String(row.port_desk) } : {}),
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : '',
  }));
}

export async function pgUpsertStaffInvite(invite: PgStaffInviteRecord): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(
    `INSERT INTO pg_staff_invites (id, email, full_name, role, port_desk, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (id) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       role = EXCLUDED.role,
       port_desk = EXCLUDED.port_desk`,
    [
      sanitizePgId(invite.id),
      invite.email.trim().toLowerCase(),
      invite.fullName.trim(),
      invite.role,
      invite.portDesk?.trim() || 'Yokohama Export Desk',
    ]
  );
}

export async function pgUpdateStaffInvite(
  id: string,
  params: {
    fullName: string;
    role: PgStaffInviteRecord['role'];
    portDesk?: string;
  }
): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(
    `UPDATE pg_staff_invites
     SET full_name = $2, role = $3, port_desk = $4
     WHERE id = $1`,
    [
      sanitizePgId(id),
      params.fullName.trim().slice(0, 120),
      params.role,
      (params.portDesk || 'Yokohama Export Desk').trim().slice(0, 80),
    ]
  );
}

export async function pgDeleteStaffInvite(id: string): Promise<void> {
  await ensurePgSchema();
  const pool = getPgPool();
  await pool.query(`DELETE FROM pg_staff_invites WHERE id = $1`, [sanitizePgId(id)]);
}

export async function pgGetCustomerProfile(
  uid: string
): Promise<Record<string, unknown> | null> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeUid = sanitizePgId(uid);
  const res = await pool.query(
    `SELECT data FROM pg_customers WHERE uid = $1 LIMIT 1`,
    [safeUid]
  );
  if (res.rows.length === 0) return null;
  return res.rows[0].data as Record<string, unknown>;
}

export async function pgUpsertCustomerProfile(
  uid: string,
  email: string,
  profile: Record<string, unknown>
): Promise<Record<string, unknown>> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeUid = sanitizePgId(uid);
  const existing = await pgGetCustomerProfile(safeUid);
  const cleanEmail = String(email || profile.email || existing?.email || '')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const nowIso = new Date().toISOString();
  const existingLoginCount = Number(existing?.loginCount);
  const incomingLoginCount = Number(profile.loginCount);
  const loginCount =
    Number.isFinite(incomingLoginCount) && incomingLoginCount >= 1
      ? Math.floor(incomingLoginCount)
      : Number.isFinite(existingLoginCount) && existingLoginCount >= 1
        ? Math.floor(existingLoginCount)
        : 1;
  const firstLoginAt = String(
    profile.firstLoginAt || existing?.firstLoginAt || nowIso
  ).slice(0, 60);
  const lastLoginAt = String(
    profile.lastLoginAt || existing?.lastLoginAt || nowIso
  ).slice(0, 60);
  const photoUrl = String(
    profile.photoUrl || existing?.photoUrl || ''
  )
    .trim()
    .slice(0, 500);

  const payload: Record<string, unknown> = {
    uid: safeUid,
    email: cleanEmail,
    fullName: String(profile.fullName || existing?.fullName || 'Buyer').trim().slice(0, 120),
    companyName: String(profile.companyName || '').trim().slice(0, 160),
    phoneWhatsApp: String(profile.phoneWhatsApp || '').trim().slice(0, 60),
    country: String(profile.country || '').trim().slice(0, 80),
    consigneeAddress: String(profile.consigneeAddress || '').trim().slice(0, 400),
    preferredPortId: String(profile.preferredPortId || '').trim().slice(0, 80),
    preferredShippingMethod:
      profile.preferredShippingMethod === 'Container (20ft)'
        ? 'Container (20ft)'
        : 'Ro-Ro Vessel',
    preferredCurrency: String(profile.preferredCurrency || 'USD')
      .trim()
      .slice(0, 10),
    favoriteVehicleIds: Array.isArray(profile.favoriteVehicleIds)
      ? Array.from(
          new Set(profile.favoriteVehicleIds.map(String).filter(Boolean))
        ).slice(0, 100)
      : [],
    loginCount,
    firstLoginAt,
    lastLoginAt,
    ...(photoUrl ? { photoUrl } : {}),
    updatedAt: nowIso,
  };

  await pool.query(
    `INSERT INTO pg_customers (uid, email, data, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (uid) DO UPDATE SET
       email = EXCLUDED.email,
       data = EXCLUDED.data,
       updated_at = NOW()`,
    [safeUid, cleanEmail, JSON.stringify(payload)]
  );
  return payload;
}

export async function pgRecordCustomerLogin(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string,
  defaults?: {
    preferredPortId?: string;
    country?: string;
    preferredShippingMethod?: string;
    preferredCurrency?: string;
  }
): Promise<Record<string, unknown>> {
  await ensurePgSchema();
  const pool = getPgPool();
  const safeUid = sanitizePgId(uid);
  const existing = await pgGetCustomerProfile(safeUid);
  const cleanEmail = String(email || existing?.email || '')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const nowIso = new Date().toISOString();
  const existingCount = Number(existing?.loginCount);
  const nextLoginCount =
    Number.isFinite(existingCount) && existingCount >= 1
      ? Math.floor(existingCount) + 1
      : 1;
  const cleanPhotoUrl = String(photoUrl || existing?.photoUrl || '')
    .trim()
    .slice(0, 500);
  const existingName = String(existing?.fullName || '').trim();
  const resolvedName =
    existingName && existingName !== 'Buyer'
      ? existingName
      : String(displayName || 'Registered Buyer').trim().slice(0, 120);
  const resolvedCountry = String(
    existing?.country || defaults?.country || ''
  )
    .trim()
    .slice(0, 80);
  const resolvedPortId = String(
    existing?.preferredPortId || defaults?.preferredPortId || ''
  )
    .trim()
    .slice(0, 80);
  const resolvedMethod =
    existing?.preferredPortId
      ? existing.preferredShippingMethod === 'Container (20ft)'
        ? 'Container (20ft)'
        : 'Ro-Ro Vessel'
      : defaults?.preferredShippingMethod === 'Container (20ft)'
        ? 'Container (20ft)'
        : 'Ro-Ro Vessel';
  const resolvedCurrency = String(
    existing?.preferredCurrency || defaults?.preferredCurrency || 'USD'
  )
    .trim()
    .slice(0, 10);

  const payload: Record<string, unknown> = {
    uid: safeUid,
    email: cleanEmail,
    fullName: resolvedName || 'Registered Buyer',
    companyName: String(existing?.companyName || '').trim().slice(0, 160),
    phoneWhatsApp: String(existing?.phoneWhatsApp || '').trim().slice(0, 60),
    country: resolvedCountry,
    consigneeAddress: String(existing?.consigneeAddress || '').trim().slice(0, 400),
    preferredPortId: resolvedPortId,
    preferredShippingMethod: resolvedMethod,
    preferredCurrency: resolvedCurrency,
    favoriteVehicleIds: Array.isArray(existing?.favoriteVehicleIds)
      ? Array.from(
          new Set(existing.favoriteVehicleIds.map(String).filter(Boolean))
        ).slice(0, 100)
      : [],
    loginCount: nextLoginCount,
    firstLoginAt: String(existing?.firstLoginAt || existing?.updatedAt || nowIso).slice(0, 60),
    lastLoginAt: nowIso,
    ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
    updatedAt: nowIso,
  };

  await pool.query(
    `INSERT INTO pg_customers (uid, email, data, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW())
     ON CONFLICT (uid) DO UPDATE SET
       email = EXCLUDED.email,
       data = EXCLUDED.data,
       updated_at = NOW()`,
    [safeUid, cleanEmail, JSON.stringify(payload)]
  );
  return payload;
}

export async function pgListAllCustomers(): Promise<Record<string, unknown>[]> {
  await ensurePgSchema();
  const pool = getPgPool();
  const res = await pool.query(
    `SELECT uid, email, data, updated_at FROM pg_customers ORDER BY updated_at DESC`
  );
  return res.rows.map((r) => {
    const data =
      r.data && typeof r.data === 'object'
        ? (r.data as Record<string, unknown>)
        : {};
    const updatedIso =
      r.updated_at instanceof Date
        ? r.updated_at.toISOString()
        : String(data.updatedAt || '');
    return {
      ...data,
      uid: String(data.uid || r.uid || ''),
      email: String(data.email || r.email || ''),
      updatedAt: String(data.updatedAt || updatedIso),
    };
  });
}

