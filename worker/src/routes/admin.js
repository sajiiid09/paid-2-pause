import { CSV_TEMPLATES, serializeCsv, normalizePriceStatus } from '../../../shared/csvSchemas.js';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookie,
  createAdminSession,
  ensureBootstrapAdmin,
  requireAdmin,
} from '../middleware/auth.js';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit.js';
import {
  commitCsvImport,
  previewCsvImport,
  rollbackCsvImport,
} from '../services/csvImportService.js';
import { listModerationQueue, resolveModeration } from '../services/moderationService.js';
import { recomputeAndPersistVenueSpend } from '../services/venueService.js';
import { randomHex, sha256Hex, verifyPassword } from '../utils/crypto.js';
import {
  errorResponse,
  jsonResponse,
  parseCookies,
  readJsonBody,
  sanitizeText,
  slugify,
} from '../utils/http.js';
import { withSecurityHeaders } from '../middleware/securityHeaders.js';

export async function handleAdminRoutes(request, env, pathname, searchParams) {
  const method = request.method.toUpperCase();
  const ip = getClientIp(request);

  // --------------------------------------------------------------------------
  // 1. Authentication Endpoints (Public entry to establish admin session)
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/auth/login' && method === 'POST') {
    const rl = await checkRateLimit(env.DB, 'admin_login', ip, 10, 900);
    if (!rl.allowed) {
      return errorResponse(
        `Too many login attempts. Please wait ${rl.retryAfterSec} seconds.`,
        429,
        null,
        request,
        env
      );
    }

    await ensureBootstrapAdmin(env);

    const body = await readJsonBody(request);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return errorResponse('Email and password are required', 400, null, request, env);
    }

    const adminRow = await env.DB.prepare('SELECT * FROM admin_users WHERE email = ?')
      .bind(email)
      .first();

    if (!adminRow) {
      return errorResponse('Invalid credentials', 401, null, request, env);
    }

    const ok = await verifyPassword(
      password,
      adminRow.password_hash,
      adminRow.password_salt,
      Number(adminRow.iterations || 100000)
    );

    if (!ok) {
      return errorResponse('Invalid credentials', 401, null, request, env);
    }

    const session = await createAdminSession(env.DB, adminRow.admin_id, request);
    const cookieHeader = buildSessionCookie(session.rawToken, session.maxAgeSec, request);

    return jsonResponse(
      {
        ok: true,
        admin: { email: adminRow.email, role: adminRow.role },
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt,
      },
      200,
      { 'Set-Cookie': cookieHeader },
      request,
      env
    );
  }

  if (pathname === '/api/admin/auth/logout' && method === 'POST') {
    const cookies = parseCookies(request);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      const tokenHash = await sha256Hex(rawToken);
      await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
    }
    const clearCookie = buildSessionCookie('', 0, request);
    return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearCookie }, request, env);
  }

  // --------------------------------------------------------------------------
  // 2. Enforce Session + CSRF on ALL Remaining `/api/admin/*` Endpoints
  // --------------------------------------------------------------------------
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  if (pathname === '/api/admin/auth/me' && method === 'GET') {
    return jsonResponse(
      {
        ok: true,
        admin: { email: auth.admin.email, role: auth.admin.role },
        csrfToken: auth.admin.csrf_token,
        expiresAt: auth.admin.expires_at,
      },
      200,
      {},
      request,
      env
    );
  }

  // Reported reviews, AI replies and venue corrections
  if (pathname === '/api/admin/moderation' && method === 'GET') {
    return jsonResponse({ ok: true, ...(await listModerationQueue(env.DB)) }, 200, {}, request, env);
  }
  if (pathname === '/api/admin/moderation' && method === 'POST') {
    const result = await resolveModeration(env.DB, await readJsonBody(request, 5_000));
    if (result.error) return errorResponse(result.error, 400, null, request, env);
    return jsonResponse({ ok: true }, 200, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 3. Price Verification & Data-Quality Dashboard (Mandatory Recommendation #4)
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/dashboard/quality' && method === 'GET') {
    const staleDays = Math.max(7, Number(env.STALE_PRICE_DAYS || 30));
    const staleCutoff = new Date(Date.now() - staleDays * 86400 * 1000).toISOString().slice(0, 10);

    const [venuesRes, menuCountsRes, actCountsRes, dupRes] = await Promise.all([
      env.DB.prepare("SELECT * FROM venues WHERE publication_status != 'archived' ORDER BY venue_id ASC").all(),
      env.DB.prepare('SELECT venue_id, COUNT(*) AS cnt FROM menu_items GROUP BY venue_id').all(),
      env.DB.prepare('SELECT venue_id, COUNT(*) AS cnt FROM activities GROUP BY venue_id').all(),
      env.DB.prepare(
        `SELECT LOWER(name) AS norm_name, LOWER(area) AS norm_area, COUNT(*) AS cnt
         FROM venues
         WHERE publication_status != 'archived'
         GROUP BY LOWER(name), LOWER(area)
         HAVING COUNT(*) > 1`
      ).all(),
    ]);

    const menuMap = new Map((menuCountsRes.results || []).map((r) => [r.venue_id, Number(r.cnt)]));
    const actMap = new Map((actCountsRes.results || []).map((r) => [r.venue_id, Number(r.cnt)]));
    const allVenues = venuesRes.results || [];

    let verifiedCount = 0;
    let publishedCount = 0;
    let freeCount = 0;
    let estimatedCount = 0;
    let unknownCount = 0;
    let staleCount = 0;
    let missingMenuOrActivityCount = 0;
    let missingCoordsCount = 0;
    let missingPhotosCount = 0;
    let closedOrFlaggedCount = 0;
    let pendingReviewCount = 0;

    const queueItems = allVenues.map((v) => {
      const mCnt = menuMap.get(v.venue_id) || 0;
      const aCnt = actMap.get(v.venue_id) || 0;
      const flags = [];

      if (v.price_status === 'VERIFIED') verifiedCount += 1;
      else if (v.price_status === 'PUBLISHED') publishedCount += 1;
      else if (v.price_status === 'FREE' && v.is_genuinely_free) freeCount += 1;
      else if (v.price_status === 'ESTIMATED') {
        estimatedCount += 1;
        flags.push('awaiting_verification');
      } else {
        unknownCount += 1;
        flags.push('missing_prices');
      }

      const isStale =
        !v.last_verified ||
        v.last_verified < staleCutoff ||
        v.price_status === 'UNKNOWN' ||
        v.price_status === 'UNVERIFIED';
      if (v.last_verified && v.last_verified < staleCutoff) {
        staleCount += 1;
        flags.push('outdated_pricing');
      }

      if (mCnt === 0 && aCnt === 0 && !v.is_genuinely_free) {
        missingMenuOrActivityCount += 1;
        flags.push('missing_menu');
      }

      if (v.latitude === null || v.longitude === null || v.coord_precision === 'missing' || v.coord_precision === 'area_centroid') {
        missingCoordsCount += 1;
        flags.push('needs_exact_coords');
      }

      if (!v.cover_image_url) {
        missingPhotosCount += 1;
        flags.push('missing_photos');
      }

      if (v.operating_status !== 'open') {
        closedOrFlaggedCount += 1;
        flags.push('flagged_closed');
      }

      if (v.publication_status === 'candidate_pending_review') {
        pendingReviewCount += 1;
        flags.push('pending_review');
      }

      return {
        venue_id: v.venue_id,
        slug: v.slug,
        name: v.name,
        area: v.area,
        category: v.category,
        price_status: v.price_status,
        publication_status: v.publication_status,
        operating_status: v.operating_status,
        coord_precision: v.coord_precision,
        computed_min_spend_bdt: v.computed_min_spend_bdt,
        indicative_min_bdt: v.indicative_min_bdt,
        last_verified: v.last_verified,
        menu_count: mCnt,
        activity_count: aCnt,
        is_stale: isStale,
        flags,
      };
    });

    const filterFlag = searchParams.get('flag');
    const filteredQueue = filterFlag
      ? queueItems.filter((item) => item.flags.includes(filterFlag))
      : queueItems;

    return jsonResponse(
      {
        ok: true,
        metrics: {
          totalVenues: allVenues.length,
          pricesVerifiedOrPublished: verifiedCount + publishedCount + freeCount,
          strictlyVerified: verifiedCount,
          publishedOfficial: publishedCount,
          confirmedFree: freeCount,
          estimatedRanges: estimatedCount,
          pricesUnknown: unknownCount,
          needsUpdating: staleCount + estimatedCount,
          staleOlderThanCutoff: staleCount,
          missingMenuOrActivity: missingMenuOrActivityCount,
          needsExactCoordinates: missingCoordsCount,
          missingPhotos: missingPhotosCount,
          closedOrFlagged: closedOrFlaggedCount,
          pendingReview: pendingReviewCount,
          duplicateGroups: (dupRes.results || []).length,
        },
        duplicates: dupRes.results || [],
        queue: filteredQueue,
      },
      200,
      {},
      request,
      env
    );
  }

  // --------------------------------------------------------------------------
  // 4. Venue Management CRUD
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/venues' && method === 'GET') {
    const q = searchParams.get('q') || '';
    const status = searchParams.get('price_status') || '';
    const pubStatus = searchParams.get('publication_status') || '';

    const clauses = ['1=1'];
    const binds = [];
    if (q) {
      const like = `%${q.trim()}%`;
      clauses.push('(name LIKE ? OR venue_id LIKE ? OR area LIKE ?)');
      binds.push(like, like, like);
    }
    if (status) {
      clauses.push('price_status = ?');
      binds.push(status.toUpperCase());
    }
    if (pubStatus) {
      clauses.push('publication_status = ?');
      binds.push(pubStatus);
    }

    const { results } = await env.DB.prepare(
      `SELECT * FROM venues WHERE ${clauses.join(' AND ')} ORDER BY updated_at DESC, venue_id ASC`
    )
      .bind(...binds)
      .all();

    return jsonResponse({ ok: true, venues: results || [] }, 200, {}, request, env);
  }

  if (pathname === '/api/admin/venues' && method === 'POST') {
    const b = await readJsonBody(request);
    const name = sanitizeText(b.name, 160);
    const category = sanitizeText(b.category || 'food', 60);
    const area = sanitizeText(b.area, 80);
    if (!name || !area) {
      return errorResponse('Venue name and area are required', 400, null, request, env);
    }

    const venueId = sanitizeText(b.venue_id, 40) || `PTP-${randomHex(3).toUpperCase()}`;
    const slug = sanitizeText(b.slug, 90) || `${slugify(name)}-${slugify(venueId)}`.slice(0, 80);
    const areaRow = await env.DB.prepare('SELECT * FROM areas WHERE area_id = ? OR LOWER(name) = LOWER(?)')
      .bind(b.area_id || '', area)
      .first();

    const lat = b.latitude !== '' && b.latitude !== null && b.latitude !== undefined ? Number(b.latitude) : (areaRow?.center_lat ?? null);
    const lng = b.longitude !== '' && b.longitude !== null && b.longitude !== undefined ? Number(b.longitude) : (areaRow?.center_lng ?? null);
    const coordPrecision = (b.latitude !== '' && b.latitude !== null && b.latitude !== undefined) ? 'exact' : (lat !== null ? 'area_centroid' : 'missing');
    const priceStatus = normalizePriceStatus(b.price_status || 'UNKNOWN');

    await env.DB.prepare(
      `INSERT INTO venues (
         venue_id, slug, name, category, subcategory, area_id, area, address,
         latitude, longitude, coord_precision, google_place_id, phone, website,
         opening_hours, opening_hours_source, description, indoor_outdoor,
         suitable_group_min, suitable_group_max, estimated_duration_min,
         student_friendly, student_discount_verified, student_discount_notes,
         price_status, is_genuinely_free, entry_fee_bdt, indicative_min_bdt, indicative_max_bdt,
         vat_percent, vat_included, service_charge_percent, min_order_bdt,
         source, source_url, last_verified, operating_status, publication_status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        venueId,
        slug,
        name,
        category,
        sanitizeText(b.subcategory, 160),
        areaRow?.area_id || null,
        areaRow?.name || area,
        sanitizeText(b.address, 260),
        lat,
        lng,
        coordPrecision,
        sanitizeText(b.google_place_id, 120),
        sanitizeText(b.phone, 60),
        sanitizeText(b.website, 300),
        sanitizeText(b.opening_hours, 260),
        sanitizeText(b.opening_hours_source, 300),
        sanitizeText(b.description, 2000),
        ['indoor', 'outdoor', 'both'].includes(b.indoor_outdoor) ? b.indoor_outdoor : 'indoor',
        Math.max(1, Number(b.suitable_group_min || 1)),
        Math.max(1, Number(b.suitable_group_max || 8)),
        Math.max(10, Number(b.estimated_duration_min || 90)),
        b.student_friendly === false ? 0 : 1,
        b.student_discount_verified ? 1 : 0,
        sanitizeText(b.student_discount_notes, 300),
        priceStatus,
        b.is_genuinely_free ? 1 : 0,
        b.entry_fee_bdt !== '' && b.entry_fee_bdt !== null && b.entry_fee_bdt !== undefined ? Number(b.entry_fee_bdt) : null,
        b.indicative_min_bdt !== '' && b.indicative_min_bdt !== null && b.indicative_min_bdt !== undefined ? Number(b.indicative_min_bdt) : null,
        b.indicative_max_bdt !== '' && b.indicative_max_bdt !== null && b.indicative_max_bdt !== undefined ? Number(b.indicative_max_bdt) : null,
        Number(b.vat_percent || 0),
        b.vat_included === false ? 0 : 1,
        Number(b.service_charge_percent || 0),
        b.min_order_bdt !== '' && b.min_order_bdt !== null && b.min_order_bdt !== undefined ? Number(b.min_order_bdt) : null,
        sanitizeText(b.source, 200),
        sanitizeText(b.source_url, 400),
        sanitizeText(b.last_verified, 30) || new Date().toISOString().slice(0, 10),
        ['open', 'temporarily_closed', 'flagged_closed', 'unconfirmed'].includes(b.operating_status) ? b.operating_status : 'open',
        ['published', 'candidate_pending_review', 'archived'].includes(b.publication_status) ? b.publication_status : 'published'
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, venueId);
    const created = await env.DB.prepare('SELECT * FROM venues WHERE venue_id = ?').bind(venueId).first();
    return jsonResponse({ ok: true, venue: created }, 201, {}, request, env);
  }

  if (pathname.startsWith('/api/admin/venues/') && method === 'GET') {
    const id = decodeURIComponent(pathname.slice('/api/admin/venues/'.length));
    const venue = await env.DB.prepare('SELECT * FROM venues WHERE venue_id = ? OR slug = ?').bind(id, id).first();
    if (!venue) return errorResponse('Venue not found', 404, null, request, env);

    const [menus, acts, offers, media] = await Promise.all([
      env.DB.prepare('SELECT * FROM menu_items WHERE venue_id = ? ORDER BY item_id ASC').bind(venue.venue_id).all(),
      env.DB.prepare('SELECT * FROM activities WHERE venue_id = ? ORDER BY activity_id ASC').bind(venue.venue_id).all(),
      env.DB.prepare('SELECT * FROM offers WHERE venue_id = ? ORDER BY offer_id ASC').bind(venue.venue_id).all(),
      env.DB.prepare('SELECT * FROM venue_media WHERE venue_id = ? ORDER BY created_at DESC').bind(venue.venue_id).all(),
    ]);

    return jsonResponse(
      {
        ok: true,
        venue,
        menu_items: menus.results || [],
        activities: acts.results || [],
        offers: offers.results || [],
        media: media.results || [],
      },
      200,
      {},
      request,
      env
    );
  }

  if (pathname.startsWith('/api/admin/venues/') && method === 'PUT') {
    const id = decodeURIComponent(pathname.slice('/api/admin/venues/'.length));
    const existing = await env.DB.prepare('SELECT * FROM venues WHERE venue_id = ?').bind(id).first();
    if (!existing) return errorResponse('Venue not found', 404, null, request, env);

    const b = await readJsonBody(request);
    const areaName = b.area !== undefined ? sanitizeText(b.area, 80) : existing.area;
    const areaRow = await env.DB.prepare('SELECT * FROM areas WHERE area_id = ? OR LOWER(name) = LOWER(?)')
      .bind(b.area_id || existing.area_id || '', areaName)
      .first();

    const lat = b.latitude !== undefined ? (b.latitude === '' || b.latitude === null ? null : Number(b.latitude)) : existing.latitude;
    const lng = b.longitude !== undefined ? (b.longitude === '' || b.longitude === null ? null : Number(b.longitude)) : existing.longitude;
    const coordPrecision = b.coord_precision || (b.latitude !== undefined && lat !== null ? 'exact' : existing.coord_precision);

    await env.DB.prepare(
      `UPDATE venues SET
         name = ?, category = ?, subcategory = ?, area_id = ?, area = ?, address = ?,
         latitude = ?, longitude = ?, coord_precision = ?, google_place_id = ?,
         phone = ?, website = ?, opening_hours = ?, opening_hours_source = ?,
         description = ?, indoor_outdoor = ?, suitable_group_min = ?, suitable_group_max = ?,
         estimated_duration_min = ?, student_friendly = ?, student_discount_verified = ?,
         student_discount_notes = ?, price_status = ?, is_genuinely_free = ?,
         entry_fee_bdt = ?, indicative_min_bdt = ?, indicative_max_bdt = ?,
         vat_percent = ?, vat_included = ?, service_charge_percent = ?, min_order_bdt = ?,
         cover_image_url = ?, source = ?, source_url = ?, last_verified = ?,
         operating_status = ?, publication_status = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE venue_id = ?`
    )
      .bind(
        b.name !== undefined ? sanitizeText(b.name, 160) : existing.name,
        b.category !== undefined ? sanitizeText(b.category, 60) : existing.category,
        b.subcategory !== undefined ? sanitizeText(b.subcategory, 160) : existing.subcategory,
        areaRow?.area_id || existing.area_id,
        areaRow?.name || areaName,
        b.address !== undefined ? sanitizeText(b.address, 260) : existing.address,
        lat,
        lng,
        coordPrecision,
        b.google_place_id !== undefined ? sanitizeText(b.google_place_id, 120) : existing.google_place_id,
        b.phone !== undefined ? sanitizeText(b.phone, 60) : existing.phone,
        b.website !== undefined ? sanitizeText(b.website, 300) : existing.website,
        b.opening_hours !== undefined ? sanitizeText(b.opening_hours, 260) : existing.opening_hours,
        b.opening_hours_source !== undefined ? sanitizeText(b.opening_hours_source, 300) : existing.opening_hours_source,
        b.description !== undefined ? sanitizeText(b.description, 2000) : existing.description,
        b.indoor_outdoor || existing.indoor_outdoor,
        b.suitable_group_min !== undefined ? Number(b.suitable_group_min) : existing.suitable_group_min,
        b.suitable_group_max !== undefined ? Number(b.suitable_group_max) : existing.suitable_group_max,
        b.estimated_duration_min !== undefined ? Number(b.estimated_duration_min) : existing.estimated_duration_min,
        b.student_friendly !== undefined ? (b.student_friendly ? 1 : 0) : existing.student_friendly,
        b.student_discount_verified !== undefined ? (b.student_discount_verified ? 1 : 0) : existing.student_discount_verified,
        b.student_discount_notes !== undefined ? sanitizeText(b.student_discount_notes, 300) : existing.student_discount_notes,
        b.price_status ? normalizePriceStatus(b.price_status) : existing.price_status,
        b.is_genuinely_free !== undefined ? (b.is_genuinely_free ? 1 : 0) : existing.is_genuinely_free,
        b.entry_fee_bdt !== undefined ? (b.entry_fee_bdt === '' || b.entry_fee_bdt === null ? null : Number(b.entry_fee_bdt)) : existing.entry_fee_bdt,
        b.indicative_min_bdt !== undefined ? (b.indicative_min_bdt === '' || b.indicative_min_bdt === null ? null : Number(b.indicative_min_bdt)) : existing.indicative_min_bdt,
        b.indicative_max_bdt !== undefined ? (b.indicative_max_bdt === '' || b.indicative_max_bdt === null ? null : Number(b.indicative_max_bdt)) : existing.indicative_max_bdt,
        b.vat_percent !== undefined ? Number(b.vat_percent) : existing.vat_percent,
        b.vat_included !== undefined ? (b.vat_included ? 1 : 0) : existing.vat_included,
        b.service_charge_percent !== undefined ? Number(b.service_charge_percent) : existing.service_charge_percent,
        b.min_order_bdt !== undefined ? (b.min_order_bdt === '' || b.min_order_bdt === null ? null : Number(b.min_order_bdt)) : existing.min_order_bdt,
        b.cover_image_url !== undefined ? sanitizeText(b.cover_image_url, 400) : existing.cover_image_url,
        b.source !== undefined ? sanitizeText(b.source, 200) : existing.source,
        b.source_url !== undefined ? sanitizeText(b.source_url, 400) : existing.source_url,
        b.last_verified !== undefined ? sanitizeText(b.last_verified, 30) : existing.last_verified,
        b.operating_status || existing.operating_status,
        b.publication_status || existing.publication_status,
        id
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, id);
    const updated = await env.DB.prepare('SELECT * FROM venues WHERE venue_id = ?').bind(id).first();
    return jsonResponse({ ok: true, venue: updated }, 200, {}, request, env);
  }

  if (pathname.startsWith('/api/admin/venues/') && method === 'DELETE') {
    const id = decodeURIComponent(pathname.slice('/api/admin/venues/'.length));
    const hard = searchParams.get('hard') === 'true';
    if (hard) {
      await env.DB.prepare('DELETE FROM venues WHERE venue_id = ?').bind(id).run();
    } else {
      await env.DB.prepare("UPDATE venues SET publication_status = 'archived' WHERE venue_id = ?").bind(id).run();
    }
    return jsonResponse({ ok: true, archived: !hard }, 200, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 5. Menu Item CRUD
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/menu-items' && method === 'POST') {
    const b = await readJsonBody(request);
    if (!b.venue_id || !b.item_name) {
      return errorResponse('venue_id and item_name are required', 400, null, request, env);
    }
    const itemId = sanitizeText(b.item_id, 40) || `MENU-${randomHex(4).toUpperCase()}`;
    const price = b.price !== '' && b.price !== null && b.price !== undefined ? Number(b.price) : null;

    await env.DB.prepare(
      `INSERT INTO menu_items (
         item_id, venue_id, item_name, category, item_role, price, currency,
         serving_size, included_people, vat_included, description, menu_image_url,
         price_status, source, last_verified
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        itemId,
        sanitizeText(b.venue_id, 40),
        sanitizeText(b.item_name, 160),
        sanitizeText(b.category || 'Main', 80),
        ['primary_meal', 'light_bite', 'beverage', 'dessert', 'sharing_platter', 'addon_only'].includes(b.item_role)
          ? b.item_role
          : 'primary_meal',
        price,
        'BDT',
        sanitizeText(b.serving_size || '1 person', 60),
        Math.max(1, Number(b.included_people || 1)),
        b.vat_included === false ? 0 : 1,
        sanitizeText(b.description, 500),
        sanitizeText(b.menu_image_url, 400),
        normalizePriceStatus(b.price_status || (price !== null ? 'VERIFIED' : 'UNKNOWN')),
        sanitizeText(b.source, 300),
        sanitizeText(b.last_verified, 30) || new Date().toISOString().slice(0, 10)
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, b.venue_id);
    const created = await env.DB.prepare('SELECT * FROM menu_items WHERE item_id = ?').bind(itemId).first();
    return jsonResponse({ ok: true, item: created }, 201, {}, request, env);
  }

  if (pathname.startsWith('/api/admin/menu-items/') && (method === 'PUT' || method === 'DELETE')) {
    const itemId = decodeURIComponent(pathname.slice('/api/admin/menu-items/'.length));
    const existing = await env.DB.prepare('SELECT * FROM menu_items WHERE item_id = ?').bind(itemId).first();
    if (!existing) return errorResponse('Menu item not found', 404, null, request, env);

    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM menu_items WHERE item_id = ?').bind(itemId).run();
      await recomputeAndPersistVenueSpend(env.DB, existing.venue_id);
      return jsonResponse({ ok: true }, 200, {}, request, env);
    }

    const b = await readJsonBody(request);
    const price = b.price !== undefined ? (b.price === '' || b.price === null ? null : Number(b.price)) : existing.price;
    await env.DB.prepare(
      `UPDATE menu_items SET
         item_name = ?, category = ?, item_role = ?, price = ?, serving_size = ?,
         included_people = ?, vat_included = ?, description = ?, menu_image_url = ?,
         price_status = ?, source = ?, last_verified = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE item_id = ?`
    )
      .bind(
        b.item_name !== undefined ? sanitizeText(b.item_name, 160) : existing.item_name,
        b.category !== undefined ? sanitizeText(b.category, 80) : existing.category,
        b.item_role || existing.item_role,
        price,
        b.serving_size !== undefined ? sanitizeText(b.serving_size, 60) : existing.serving_size,
        b.included_people !== undefined ? Math.max(1, Number(b.included_people)) : existing.included_people,
        b.vat_included !== undefined ? (b.vat_included ? 1 : 0) : existing.vat_included,
        b.description !== undefined ? sanitizeText(b.description, 500) : existing.description,
        b.menu_image_url !== undefined ? sanitizeText(b.menu_image_url, 400) : existing.menu_image_url,
        b.price_status ? normalizePriceStatus(b.price_status) : existing.price_status,
        b.source !== undefined ? sanitizeText(b.source, 300) : existing.source,
        b.last_verified !== undefined ? sanitizeText(b.last_verified, 30) : existing.last_verified,
        itemId
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, existing.venue_id);
    const updated = await env.DB.prepare('SELECT * FROM menu_items WHERE item_id = ?').bind(itemId).first();
    return jsonResponse({ ok: true, item: updated }, 200, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 6. Activity Management CRUD
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/activities' && method === 'POST') {
    const b = await readJsonBody(request);
    if (!b.venue_id || !b.activity_name) {
      return errorResponse('venue_id and activity_name are required', 400, null, request, env);
    }
    const activityId = sanitizeText(b.activity_id, 40) || `ACT-${randomHex(4).toUpperCase()}`;
    const minPrice = b.min_price !== '' && b.min_price !== null && b.min_price !== undefined ? Number(b.min_price) : null;
    const maxPrice = b.max_price !== '' && b.max_price !== null && b.max_price !== undefined ? Number(b.max_price) : minPrice;

    await env.DB.prepare(
      `INSERT INTO activities (
         activity_id, venue_id, activity_name, pricing_unit, min_price, max_price,
         minimum_people, maximum_people, duration_minutes, mandatory_fee, equipment_fee,
         conditions, price_status, source, last_verified
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        activityId,
        sanitizeText(b.venue_id, 40),
        sanitizeText(b.activity_name, 160),
        sanitizeText(b.pricing_unit || 'per_person', 40),
        minPrice,
        maxPrice,
        Math.max(1, Number(b.minimum_people || 1)),
        Math.max(1, Number(b.maximum_people || 6)),
        Math.max(5, Number(b.duration_minutes || 60)),
        Math.max(0, Number(b.mandatory_fee || 0)),
        Math.max(0, Number(b.equipment_fee || 0)),
        sanitizeText(b.conditions, 400),
        normalizePriceStatus(b.price_status || (minPrice !== null ? 'VERIFIED' : 'UNKNOWN')),
        sanitizeText(b.source, 300),
        sanitizeText(b.last_verified, 30) || new Date().toISOString().slice(0, 10)
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, b.venue_id);
    const created = await env.DB.prepare('SELECT * FROM activities WHERE activity_id = ?').bind(activityId).first();
    return jsonResponse({ ok: true, activity: created }, 201, {}, request, env);
  }

  if (pathname.startsWith('/api/admin/activities/') && (method === 'PUT' || method === 'DELETE')) {
    const actId = decodeURIComponent(pathname.slice('/api/admin/activities/'.length));
    const existing = await env.DB.prepare('SELECT * FROM activities WHERE activity_id = ?').bind(actId).first();
    if (!existing) return errorResponse('Activity not found', 404, null, request, env);

    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM activities WHERE activity_id = ?').bind(actId).run();
      await recomputeAndPersistVenueSpend(env.DB, existing.venue_id);
      return jsonResponse({ ok: true }, 200, {}, request, env);
    }

    const b = await readJsonBody(request);
    const minPrice = b.min_price !== undefined ? (b.min_price === '' || b.min_price === null ? null : Number(b.min_price)) : existing.min_price;
    const maxPrice = b.max_price !== undefined ? (b.max_price === '' || b.max_price === null ? null : Number(b.max_price)) : existing.max_price;

    await env.DB.prepare(
      `UPDATE activities SET
         activity_name = ?, pricing_unit = ?, min_price = ?, max_price = ?,
         minimum_people = ?, maximum_people = ?, duration_minutes = ?,
         mandatory_fee = ?, equipment_fee = ?, conditions = ?,
         price_status = ?, source = ?, last_verified = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE activity_id = ?`
    )
      .bind(
        b.activity_name !== undefined ? sanitizeText(b.activity_name, 160) : existing.activity_name,
        b.pricing_unit || existing.pricing_unit,
        minPrice,
        maxPrice,
        b.minimum_people !== undefined ? Number(b.minimum_people) : existing.minimum_people,
        b.maximum_people !== undefined ? Number(b.maximum_people) : existing.maximum_people,
        b.duration_minutes !== undefined ? Number(b.duration_minutes) : existing.duration_minutes,
        b.mandatory_fee !== undefined ? Number(b.mandatory_fee) : existing.mandatory_fee,
        b.equipment_fee !== undefined ? Number(b.equipment_fee) : existing.equipment_fee,
        b.conditions !== undefined ? sanitizeText(b.conditions, 400) : existing.conditions,
        b.price_status ? normalizePriceStatus(b.price_status) : existing.price_status,
        b.source !== undefined ? sanitizeText(b.source, 300) : existing.source,
        b.last_verified !== undefined ? sanitizeText(b.last_verified, 30) : existing.last_verified,
        actId
      )
      .run();

    await recomputeAndPersistVenueSpend(env.DB, existing.venue_id);
    const updated = await env.DB.prepare('SELECT * FROM activities WHERE activity_id = ?').bind(actId).first();
    return jsonResponse({ ok: true, activity: updated }, 200, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 7. Offers CRUD
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/offers' && method === 'POST') {
    const b = await readJsonBody(request);
    if (!b.venue_id || !b.title) {
      return errorResponse('venue_id and title are required', 400, null, request, env);
    }
    const offerId = sanitizeText(b.offer_id, 40) || `OFFER-${randomHex(4).toUpperCase()}`;
    await env.DB.prepare(
      `INSERT INTO offers (
         offer_id, venue_id, title, description, offer_type, discount_type,
         discount_value, start_date, end_date, is_student_verified, terms, source, verification_status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        offerId,
        sanitizeText(b.venue_id, 40),
        sanitizeText(b.title, 160),
        sanitizeText(b.description, 500),
        sanitizeText(b.offer_type || 'deal', 40),
        sanitizeText(b.discount_type || 'fixed_price', 40),
        b.discount_value !== '' && b.discount_value !== null && b.discount_value !== undefined ? Number(b.discount_value) : null,
        sanitizeText(b.start_date, 30),
        sanitizeText(b.end_date, 30),
        b.is_student_verified ? 1 : 0,
        sanitizeText(b.terms, 400),
        sanitizeText(b.source, 300),
        normalizePriceStatus(b.verification_status || 'PUBLISHED')
      )
      .run();

    const created = await env.DB.prepare('SELECT * FROM offers WHERE offer_id = ?').bind(offerId).first();
    return jsonResponse({ ok: true, offer: created }, 201, {}, request, env);
  }

  if (pathname.startsWith('/api/admin/offers/') && method === 'DELETE') {
    const offerId = decodeURIComponent(pathname.slice('/api/admin/offers/'.length));
    await env.DB.prepare('DELETE FROM offers WHERE offer_id = ?').bind(offerId).run();
    return jsonResponse({ ok: true }, 200, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 8. Expandable Areas & Campuses CRUD (Add areas without touching code!)
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/areas' && method === 'POST') {
    const b = await readJsonBody(request);
    const name = sanitizeText(b.name, 80);
    if (!name || !Number.isFinite(Number(b.center_lat)) || !Number.isFinite(Number(b.center_lng))) {
      return errorResponse('Area name, center_lat, and center_lng are required', 400, null, request, env);
    }
    const slug = slugify(name);
    const areaId = `AREA-${slug.toUpperCase()}`;
    await env.DB.prepare(
      `INSERT INTO areas (area_id, slug, name, priority_tier, parent_zone, center_lat, center_lng)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        areaId,
        slug,
        name,
        [1, 2, 3].includes(Number(b.priority_tier)) ? Number(b.priority_tier) : 3,
        sanitizeText(b.parent_zone || 'Dhaka', 80),
        Number(b.center_lat),
        Number(b.center_lng)
      )
      .run();

    const created = await env.DB.prepare('SELECT * FROM areas WHERE area_id = ?').bind(areaId).first();
    return jsonResponse({ ok: true, area: created }, 201, {}, request, env);
  }

  if (pathname === '/api/admin/campuses' && method === 'POST') {
    const b = await readJsonBody(request);
    const shortName = sanitizeText(b.short_name, 40);
    const fullName = sanitizeText(b.full_name, 160);
    if (!shortName || !fullName || !b.area_id) {
      return errorResponse('short_name, full_name, and area_id are required', 400, null, request, env);
    }
    const slug = slugify(shortName);
    const campusId = `CAMPUS-${slug.toUpperCase()}`;
    await env.DB.prepare(
      `INSERT INTO campuses (campus_id, slug, short_name, full_name, area_id, latitude, longitude, default_radius_km, student_hangout_notes, transport_hub_notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        campusId,
        slug,
        shortName,
        fullName,
        sanitizeText(b.area_id, 40),
        Number(b.latitude),
        Number(b.longitude),
        Number(b.default_radius_km || 3.0),
        sanitizeText(b.student_hangout_notes, 400),
        sanitizeText(b.transport_hub_notes, 400)
      )
      .run();
    const created = await env.DB.prepare('SELECT * FROM campuses WHERE campus_id = ?').bind(campusId).first();
    return jsonResponse({ ok: true, campus: created }, 201, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 9. Media / Menu Image Upload (Cloudflare R2 when bound + URL registration)
  // --------------------------------------------------------------------------
  if (pathname === '/api/admin/media' && method === 'POST') {
    const contentType = request.headers.get('Content-Type') || '';
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file');
      const venueId = sanitizeText(form.get('venue_id'), 40);
      const mediaType = sanitizeText(form.get('media_type') || 'menu_image', 30);
      const caption = sanitizeText(form.get('caption'), 200);

      if (!file || typeof file === 'string' || !venueId) {
        return errorResponse('Valid image file and venue_id are required', 400, null, request, env);
      }
      if (!env.MEDIA_BUCKET) {
        return errorResponse(
          'Cloudflare R2 bucket (MEDIA_BUCKET) is not bound yet. Provide an image URL instead or enable R2 in wrangler.jsonc.',
          501,
          null,
          request,
          env
        );
      }
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const key = `venues/${venueId}/${Date.now()}-${randomHex(4)}.${ext}`;
      await env.MEDIA_BUCKET.put(key, file.stream(), {
        httpMetadata: { contentType: file.type || 'image/jpeg' },
      });

      const basePublic = String(env.R2_PUBLIC_BASE_URL || '/api/public/media').replace(/\/$/, '');
      const publicUrl = `${basePublic}/${key}`;
      const mediaId = `MED-${randomHex(5).toUpperCase()}`;
      await env.DB.prepare(
        `INSERT INTO venue_media (media_id, venue_id, media_type, r2_key, public_url, caption)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
        .bind(mediaId, venueId, mediaType, key, publicUrl, caption)
        .run();

      return jsonResponse({ ok: true, mediaId, publicUrl }, 201, {}, request, env);
    }

    const b = await readJsonBody(request);
    if (!b.venue_id || !b.public_url) {
      return errorResponse('venue_id and public_url are required', 400, null, request, env);
    }
    const mediaId = `MED-${randomHex(5).toUpperCase()}`;
    await env.DB.prepare(
      `INSERT INTO venue_media (media_id, venue_id, media_type, public_url, caption, attribution)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(
        mediaId,
        sanitizeText(b.venue_id, 40),
        sanitizeText(b.media_type || 'menu_image', 30),
        sanitizeText(b.public_url, 500),
        sanitizeText(b.caption, 200),
        sanitizeText(b.attribution, 200)
      )
      .run();
    return jsonResponse({ ok: true, mediaId, publicUrl: b.public_url }, 201, {}, request, env);
  }

  // --------------------------------------------------------------------------
  // 10. CSV Template, Export, Dry-Run Preview, Commit & 1-Click Rollback
  // --------------------------------------------------------------------------
  if (pathname.startsWith('/api/admin/csv/templates/') && method === 'GET') {
    const entity = decodeURIComponent(pathname.slice('/api/admin/csv/templates/'.length));
    const cols = CSV_TEMPLATES[entity];
    if (!cols) return errorResponse(`Unknown template "${entity}"`, 404, null, request, env);
    const csv = serializeCsv(cols, []);
    return withSecurityHeaders(
      new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${entity}_template.csv"`,
        },
      })
    );
  }

  if (pathname.startsWith('/api/admin/csv/export/') && method === 'GET') {
    const entity = decodeURIComponent(pathname.slice('/api/admin/csv/export/'.length));
    const cols = CSV_TEMPLATES[entity];
    if (!cols) return errorResponse(`Unknown entity "${entity}"`, 404, null, request, env);
    const { results } = await env.DB.prepare(`SELECT * FROM ${entity}`).all();
    const csv = serializeCsv(cols, results || []);
    return withSecurityHeaders(
      new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${entity}_export_${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      })
    );
  }

  if (pathname === '/api/admin/csv/batches' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT * FROM import_batches ORDER BY created_at DESC LIMIT 50'
    ).all();
    return jsonResponse({ ok: true, batches: results || [] }, 200, {}, request, env);
  }

  if (pathname === '/api/admin/csv/preview' && method === 'POST') {
    try {
      const b = await readJsonBody(request, 8_000_000);
      const preview = await previewCsvImport(env.DB, b.entityType, b.csvText);
      const { _internalActions, ...cleanPreview } = preview;
      return jsonResponse({ ok: true, preview: cleanPreview }, 200, {}, request, env);
    } catch (err) {
      return errorResponse(err.message || 'CSV preview failed', 400, null, request, env);
    }
  }

  if (pathname === '/api/admin/csv/commit' && method === 'POST') {
    try {
      const b = await readJsonBody(request, 8_000_000);
      const result = await commitCsvImport(
        env.DB,
        b.entityType,
        b.csvText,
        sanitizeText(b.filename || `${b.entityType}.csv`, 120),
        auth.admin.email
      );
      return jsonResponse({ ok: true, result }, 200, {}, request, env);
    } catch (err) {
      return errorResponse(err.message || 'CSV import failed', 400, null, request, env);
    }
  }

  if (pathname.startsWith('/api/admin/csv/rollback/') && method === 'POST') {
    try {
      const batchId = decodeURIComponent(pathname.slice('/api/admin/csv/rollback/'.length));
      const result = await rollbackCsvImport(env.DB, batchId);
      return jsonResponse({ ok: true, ...result }, 200, {}, request, env);
    } catch (err) {
      return errorResponse(err.message || 'Rollback failed', 400, null, request, env);
    }
  }

  return errorResponse('Admin endpoint not found', 404, null, request, env);
}
