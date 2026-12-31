import {
  computeVenueSpendSummary,
  evaluatePriceFreshness,
  haversineKm,
} from '../../../shared/pricingEngine.js';
import { PRICE_STATUSES } from '../../../shared/constants.js';
import { reviewNeedsModeration } from './moderationService.js';

const CAMPUS_CORRIDOR_AREAS = {
  'brac-university': new Set([
    'rampura',
    'hatirjheel',
    'badda',
    'merul badda',
    'aftabnagar',
    'banasree',
    'gulshan 1',
    'gulshan 2',
    'banani',
  ]),
  ewu: new Set([
    'rampura',
    'hatirjheel',
    'badda',
    'merul badda',
    'aftabnagar',
    'banasree',
    'gulshan 1',
    'gulshan 2',
    'banani',
  ]),
};

function safeParseJson(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * Determine whether a venue is reliably open right now in Dhaka (UTC+6).
 * Returns null unless verified structured hours or unambiguous hours exist (Section 8.2 rule).
 */
export function checkReliableOpenNow(venue) {
  if (!venue.opening_hours && !venue.opening_hours_json) return null;
  if (!venue.opening_hours_source) return null;

  const nowDhaka = new Date(Date.now() + 6 * 3600 * 1000);
  const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const todayCode = dayNames[nowDhaka.getUTCDay()];
  const text = String(venue.opening_hours || '').toLowerCase();

  if (text.includes(`${todayCode} closed`) || (todayCode === 'thu' && text.includes('thu closed'))) {
    return false;
  }

  const parsed = safeParseJson(venue.opening_hours_json, null);
  if (parsed && parsed[todayCode]) {
    if (parsed[todayCode] === 'closed') return false;
    const [openStr, closeStr] = String(parsed[todayCode]).split('-');
    if (openStr && closeStr) {
      const [oh, om] = openStr.split(':').map(Number);
      const [ch, cm] = closeStr.split(':').map(Number);
      const curMin = nowDhaka.getUTCHours() * 60 + nowDhaka.getUTCMinutes();
      return curMin >= oh * 60 + om && curMin <= ch * 60 + cm;
    }
  }

  const timeMatch = text.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const openMin = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
    const closeMin = Number(timeMatch[3]) * 60 + Number(timeMatch[4]);
    const curMin = nowDhaka.getUTCHours() * 60 + nowDhaka.getUTCMinutes();
    return curMin >= openMin && curMin <= closeMin;
  }

  return null;
}

export function hydrateVenueSummary(row, originCoords = null) {
  const spendSummary = computeVenueSpendSummary(row, [], []);
  const freshness = evaluatePriceFreshness(row.last_verified, row.price_status);
  const distanceKm =
    originCoords && row.latitude !== null && row.longitude !== null
      ? haversineKm(originCoords.lat, originCoords.lng, row.latitude, row.longitude)
      : null;

  const effectiveBudgetSortValue =
    row.computed_min_spend_bdt !== null && row.computed_min_spend_bdt !== undefined
      ? Number(row.computed_min_spend_bdt)
      : row.indicative_min_bdt !== null && row.indicative_min_bdt !== undefined
        ? Number(row.indicative_min_bdt)
        : null;

  return {
    venue_id: row.venue_id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    subcategory: row.subcategory,
    category_tags: safeParseJson(row.category_tags_json, []),
    area_id: row.area_id,
    area: row.area,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    coord_precision: row.coord_precision,
    google_place_id: row.google_place_id || '',
    google_rating: row.google_rating ?? null,
    google_reviews: row.google_reviews ?? null,
    google_maps_url: row.google_maps_url || '',
    google_price_range: row.google_price_range || '',
    indoor_outdoor: row.indoor_outdoor,
    suitable_group_min: row.suitable_group_min,
    suitable_group_max: row.suitable_group_max,
    estimated_duration_min: row.estimated_duration_min,
    student_friendly: Boolean(row.student_friendly),
    student_discount_verified: Boolean(row.student_discount_verified),
    is_genuinely_free: Boolean(row.is_genuinely_free),
    entry_fee_bdt: row.entry_fee_bdt,
    price_status: row.price_status,
    computed_min_spend_bdt: row.computed_min_spend_bdt,
    indicative_min_bdt: row.indicative_min_bdt,
    indicative_max_bdt: row.indicative_max_bdt,
    effective_budget_bdt: effectiveBudgetSortValue,
    price_headline: spendSummary.displayHeadline,
    price_unit_label: row.price_unit_label || spendSummary.unitLabel,
    freshness,
    distance_km: distanceKm,
    reliable_open_now: checkReliableOpenNow(row),
    description: row.description,
    cover_image_url: row.cover_image_url || '',
    source: row.source,
    source_url: row.source_url,
    last_verified: row.last_verified,
    curated_score: row.curated_score,
    popularity_score: row.popularity_score,
  };
}

/**
 * Synchronize a venue's computed minimum spend and price_status after menu/activity changes.
 */
export async function recomputeAndPersistVenueSpend(db, venueId) {
  const venue = await db.prepare('SELECT * FROM venues WHERE venue_id = ?').bind(venueId).first();
  if (!venue) return null;

  const { results: menuItems } = await db
    .prepare('SELECT * FROM menu_items WHERE venue_id = ?')
    .bind(venueId)
    .all();
  const { results: activities } = await db
    .prepare('SELECT * FROM activities WHERE venue_id = ?')
    .bind(venueId)
    .all();

  const summary = computeVenueSpendSummary(venue, menuItems || [], activities || []);

  await db
    .prepare(
      `UPDATE venues
       SET price_status = ?,
           computed_min_spend_bdt = ?,
           indicative_min_bdt = COALESCE(?, indicative_min_bdt),
           indicative_max_bdt = COALESCE(?, indicative_max_bdt),
           updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE venue_id = ?`
    )
    .bind(
      summary.priceStatus,
      summary.reliableMinSpendBdt,
      summary.indicativeMinBdt,
      summary.indicativeMaxBdt,
      venueId
    )
    .run();

  return summary;
}

export async function queryPublicVenues(db, params = {}) {
  const clauses = ["v.publication_status = 'published'", "v.operating_status = 'open'"];
  const bindings = [];

  if (params.q) {
    const like = `%${String(params.q).trim()}%`;
    clauses.push(
      '(v.name LIKE ? OR v.area LIKE ? OR v.subcategory LIKE ? OR v.description LIKE ? OR v.address LIKE ?)'
    );
    bindings.push(like, like, like, like, like);
  }

  if (params.area) {
    clauses.push('(v.area_id = ? OR LOWER(v.area) = LOWER(?) OR a.slug = ?)');
    bindings.push(params.area, params.area, params.area);
  }

  if (params.category) {
    clauses.push('LOWER(v.category) = LOWER(?)');
    bindings.push(params.category);
  }

  if (params.subcategory) {
    clauses.push('LOWER(v.subcategory) LIKE LOWER(?)');
    bindings.push(`%${params.subcategory}%`);
  }

  if (params.free_only === 'true' || params.free_only === '1' || params.free_only === true) {
    clauses.push('v.is_genuinely_free = 1');
  }

  if (params.student_friendly === 'true' || params.student_friendly === '1') {
    clauses.push('v.student_friendly = 1');
  }

  if (params.indoor_outdoor && ['indoor', 'outdoor', 'both'].includes(params.indoor_outdoor)) {
    if (params.indoor_outdoor === 'indoor') clauses.push("v.indoor_outdoor IN ('indoor', 'both')");
    else if (params.indoor_outdoor === 'outdoor') clauses.push("v.indoor_outdoor IN ('outdoor', 'both')");
    else clauses.push("v.indoor_outdoor = 'both'");
  }

  if (params.price_status) {
    const statuses = String(params.price_status)
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (statuses.length > 0) {
      clauses.push(`v.price_status IN (${statuses.map(() => '?').join(',')})`);
      bindings.push(...statuses);
    }
  }

  if (params.group_size) {
    const gs = Number(params.group_size);
    if (Number.isFinite(gs) && gs > 0) {
      clauses.push('v.suitable_group_max >= ?');
      bindings.push(gs);
    }
  }

  if (params.max_duration) {
    const dur = Number(params.max_duration);
    if (Number.isFinite(dur) && dur > 0) {
      clauses.push('v.estimated_duration_min <= ?');
      bindings.push(dur);
    }
  }

  const sql = `
    SELECT v.*, a.slug AS area_slug, a.priority_tier
    FROM venues v
    LEFT JOIN areas a ON a.area_id = v.area_id
    WHERE ${clauses.join(' AND ')}
  `;

  const { results } = await db.prepare(sql).bind(...bindings).all();

  let originCoords = null;
  let campusAllowedAreas = null;
  if (params.campus) {
    const campusRow = await db
      .prepare('SELECT * FROM campuses WHERE slug = ? OR campus_id = ?')
      .bind(params.campus, params.campus)
      .first();
    if (campusRow) {
      originCoords = { lat: campusRow.latitude, lng: campusRow.longitude };
      if (!params.radius_km) params.radius_km = campusRow.default_radius_km;
      campusAllowedAreas = CAMPUS_CORRIDOR_AREAS[campusRow.slug] || null;
    }
  } else if (
    params.lat !== undefined &&
    params.lng !== undefined &&
    params.lat !== '' &&
    params.lng !== '' &&
    Number.isFinite(Number(params.lat)) &&
    Number.isFinite(Number(params.lng))
  ) {
    originCoords = { lat: Number(params.lat), lng: Number(params.lng) };
  }

  let items = (results || []).map((r) => hydrateVenueSummary(r, originCoords));

  // Budget filters: include confirmed/estimated within range; optionally keep/exclude UNKNOWN
  const minCost = params.min_cost !== undefined && params.min_cost !== '' ? Number(params.min_cost) : null;
  const maxCost = params.max_cost !== undefined && params.max_cost !== '' ? Number(params.max_cost) : null;
  const includeUnknown = params.include_unknown === 'true' || params.include_unknown === '1';

  if (minCost !== null && Number.isFinite(minCost)) {
    items = items.filter((v) =>
      v.effective_budget_bdt !== null ? v.effective_budget_bdt >= minCost : includeUnknown
    );
  }
  if (maxCost !== null && Number.isFinite(maxCost)) {
    items = items.filter((v) =>
      v.effective_budget_bdt !== null ? v.effective_budget_bdt <= maxCost : includeUnknown
    );
  }

  if (campusAllowedAreas) {
    items = items.filter((v) => campusAllowedAreas.has(String(v.area || '').trim().toLowerCase()));
  }

  if (params.radius_km !== undefined && params.radius_km !== '' && originCoords) {
    const maxKm = Number(params.radius_km);
    if (Number.isFinite(maxKm) && maxKm > 0) {
      items = items.filter((v) => v.distance_km !== null && v.distance_km <= maxKm);
    }
  }

  if (params.open_now === 'true' || params.open_now === '1') {
    items = items.filter((v) => v.reliable_open_now === true);
  }

  // Sort options: cheapest, closest, best_rated, best_value, recently_verified, popular
  const sort = params.sort || (originCoords ? 'closest' : 'best_value');
  items.sort((a, b) => {
    if (sort === 'cheapest') {
      const pa = a.effective_budget_bdt ?? Number.POSITIVE_INFINITY;
      const pb = b.effective_budget_bdt ?? Number.POSITIVE_INFINITY;
      if (pa !== pb) return pa - pb;
      return b.curated_score - a.curated_score;
    }
    if (sort === 'closest') {
      const da = a.distance_km ?? Number.POSITIVE_INFINITY;
      const dbDist = b.distance_km ?? Number.POSITIVE_INFINITY;
      if (da !== dbDist) return da - dbDist;
      return (a.effective_budget_bdt ?? 99999) - (b.effective_budget_bdt ?? 99999);
    }
    if (sort === 'best_rated') {
      const ra = Number(a.google_rating) || 0;
      const rb = Number(b.google_rating) || 0;
      if (ra !== rb) return rb - ra;
      return b.curated_score - a.curated_score;
    }
    if (sort === 'recently_verified') {
      const rank = { VERIFIED: 4, PUBLISHED: 3, FREE: 3, ESTIMATED: 2, UNVERIFIED: 1, UNKNOWN: 0 };
      if ((rank[b.price_status] || 0) !== (rank[a.price_status] || 0)) {
        return (rank[b.price_status] || 0) - (rank[a.price_status] || 0);
      }
      return String(b.last_verified || '').localeCompare(String(a.last_verified || ''));
    }
    if (sort === 'popular') {
      return b.popularity_score - a.popularity_score;
    }
    // Default: best_value (prioritize known affordable/free + high curated score)
    const confidenceBonus = (s) =>
      s === PRICE_STATUSES.FREE || s === PRICE_STATUSES.VERIFIED || s === PRICE_STATUSES.PUBLISHED
        ? 30
        : s === PRICE_STATUSES.ESTIMATED
          ? 15
          : 0;
    const scoreA = a.curated_score + confidenceBonus(a.price_status) - Math.min(25, (a.effective_budget_bdt ?? 600) / 80);
    const scoreB = b.curated_score + confidenceBonus(b.price_status) - Math.min(25, (b.effective_budget_bdt ?? 600) / 80);
    return scoreB - scoreA;
  });

  const total = items.length;
  const page = Math.max(1, Number(params.page || 1));
  const limit = Math.min(200, Math.max(1, Number(params.limit || 48)));
  const offset = (page - 1) * limit;

  return {
    total,
    page,
    limit,
    origin: originCoords,
    items: items.slice(offset, offset + limit),
  };
}

export async function getVenueDetail(db, slugOrId, originCoords = null) {
  const row = await db
    .prepare(
      `SELECT v.*, a.slug AS area_slug
       FROM venues v
       LEFT JOIN areas a ON a.area_id = v.area_id
       WHERE (v.slug = ? OR v.venue_id = ?) AND v.publication_status = 'published'`
    )
    .bind(slugOrId, slugOrId)
    .first();

  if (!row) return null;

  const [menuRes, actRes, offerRes, srcRes, mediaRes, reviewsRes, candidatesRes] = await Promise.all([
    db.prepare('SELECT * FROM menu_items WHERE venue_id = ? ORDER BY price IS NULL, price ASC').bind(row.venue_id).all(),
    db.prepare('SELECT * FROM activities WHERE venue_id = ? ORDER BY min_price IS NULL, min_price ASC').bind(row.venue_id).all(),
    db.prepare('SELECT * FROM offers WHERE venue_id = ? ORDER BY created_at DESC').bind(row.venue_id).all(),
    db.prepare("SELECT * FROM price_sources WHERE entity_type = 'venue' AND entity_id = ? ORDER BY checked_at DESC").bind(row.venue_id).all(),
    db.prepare('SELECT * FROM venue_media WHERE venue_id = ? ORDER BY created_at DESC').bind(row.venue_id).all(),
    db
      .prepare("SELECT review_id, venue_id, first_name, spend_bdt, rating, comment, author_key, created_at FROM venue_reviews WHERE venue_id = ? AND status = 'published' ORDER BY created_at DESC LIMIT 50")
      .bind(row.venue_id)
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare(
        `SELECT * FROM venues
         WHERE publication_status = 'published' AND operating_status = 'open' AND venue_id != ?`
      )
      .bind(row.venue_id)
      .all(),
  ]);

  const menuItems = menuRes.results || [];
  const activities = actRes.results || [];
  const baseHydrated = hydrateVenueSummary(row, originCoords);
  const fullSummary = computeVenueSpendSummary(row, menuItems, activities);
  baseHydrated.price_headline = fullSummary.displayHeadline;

  const otherVenues = (candidatesRes.results || []).map((other) =>
    hydrateVenueSummary(
      other,
      row.latitude !== null && row.longitude !== null
        ? { lat: row.latitude, lng: row.longitude }
        : null
    )
  );

  const nearbyAttractions = otherVenues
    .filter((o) => o.distance_km !== null && o.distance_km <= 3.5)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 4);

  const targetBudget = baseHydrated.effective_budget_bdt ?? 600;
  const affordableAlternatives = otherVenues
    .filter(
      (o) =>
        (o.category === row.category || o.is_genuinely_free) &&
        o.effective_budget_bdt !== null &&
        o.effective_budget_bdt <= targetBudget
    )
    .sort((a, b) => (a.effective_budget_bdt ?? 9999) - (b.effective_budget_bdt ?? 9999))
    .slice(0, 4);

  const reviews = reviewsRes.results || [];
  const communitySpend = summarizeCommunityReviews(reviews);

  return {
    ...baseHydrated,
    phone: row.phone || '',
    website: row.website || '',
    social_url: row.social_url || '',
    opening_hours: row.opening_hours || '',
    opening_hours_source: row.opening_hours_source || '',
    vat_percent: row.vat_percent,
    vat_included: Boolean(row.vat_included),
    service_charge_percent: row.service_charge_percent,
    min_order_bdt: row.min_order_bdt,
    price_notes: row.price_notes || '',
    accessibility_notes: row.accessibility_notes || '',
    student_discount_notes: row.student_discount_notes || '',
    menu_items: menuItems,
    activities,
    offers: offerRes.results || [],
    price_sources: srcRes.results || [],
    media: mediaRes.results || [],
    reviews,
    community_spend: communitySpend,
    nearby_attractions: nearbyAttractions,
    affordable_alternatives: affordableAlternatives,
  };
}

export function summarizeCommunityReviews(reviews = []) {
  if (!reviews.length) {
    return { count: 0, avg_bdt: null, min_bdt: null, max_bdt: null };
  }
  const spends = reviews.map((r) => Number(r.spend_bdt)).filter((n) => Number.isFinite(n) && n >= 0);
  if (!spends.length) {
    return { count: reviews.length, avg_bdt: null, min_bdt: null, max_bdt: null };
  }
  const sum = spends.reduce((acc, n) => acc + n, 0);
  return {
    count: spends.length,
    avg_bdt: Math.round(sum / spends.length),
    min_bdt: Math.round(Math.min(...spends)),
    max_bdt: Math.round(Math.max(...spends)),
  };
}

export async function createVenueReview(db, slugOrId, payload = {}, authorKey = '') {
  const venue = await db
    .prepare("SELECT venue_id, slug, name FROM venues WHERE (slug = ? OR venue_id = ?) AND publication_status = 'published'")
    .bind(slugOrId, slugOrId)
    .first();

  if (!venue) {
    return { error: 'Venue not found', status: 404 };
  }

  const rawName = String(payload.first_name ?? '').trim().replace(/\s+/g, ' ');
  if (!rawName || rawName.length > 30) {
    return { error: 'Please enter your first name (1 to 30 characters).', status: 400 };
  }
  if (rawName.includes(' ')) {
    return { error: 'Please enter a single first name only.', status: 400 };
  }

  const rawSpend = payload.spend_bdt;
  const spendNum = Number(rawSpend);
  if (rawSpend === '' || rawSpend === null || rawSpend === undefined || !Number.isFinite(spendNum) || spendNum < 0 || spendNum > 100000) {
    return { error: 'Please enter a valid spend amount in BDT (0 to 100,000).', status: 400 };
  }
  const spendBdt = Math.round(spendNum);

  let rating = null;
  if (payload.rating !== undefined && payload.rating !== null && payload.rating !== '') {
    const r = Number(payload.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) {
      return { error: 'Rating must be between 1 and 5.', status: 400 };
    }
    rating = r;
  }

  const comment = String(payload.comment ?? '').trim().slice(0, 280);
  const reviewId = `REV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const acceptedTerms = payload.accepted_terms === true;
  const status = !acceptedTerms || reviewNeedsModeration(`${rawName} ${comment}`) ? 'pending' : 'published';

  await db
    .prepare(
      `INSERT INTO venue_reviews (review_id, venue_id, first_name, spend_bdt, rating, comment, status, author_key, accepted_terms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(reviewId, venue.venue_id, rawName, spendBdt, rating, comment, status, authorKey, acceptedTerms ? 1 : 0)
    .run();

  const created = await db
    .prepare('SELECT review_id, venue_id, first_name, spend_bdt, rating, comment, status, author_key, created_at FROM venue_reviews WHERE review_id = ?')
    .bind(reviewId)
    .first();

  const { results: allReviews } = await db
    .prepare("SELECT spend_bdt FROM venue_reviews WHERE venue_id = ? AND status = 'published'")
    .bind(venue.venue_id)
    .all();

  return {
    status: 201,
    review: created,
    community_spend: summarizeCommunityReviews(allReviews || []),
  };
}
