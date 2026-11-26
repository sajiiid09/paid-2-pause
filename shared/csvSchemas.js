import { VALID_PRICE_STATUSES, VALID_PRICING_UNITS, PRICE_STATUSES } from './constants.js';

/**
 * Canonical CSV column definitions matching Master Brief Section 10.
 */
export const CSV_TEMPLATES = Object.freeze({
  venues: [
    'venue_id', 'name', 'category', 'subcategory', 'area', 'address',
    'latitude', 'longitude', 'google_place_id', 'phone', 'website',
    'opening_hours', 'description', 'price_status', 'source', 'last_verified',
  ],
  menu_items: [
    'item_id', 'venue_id', 'item_name', 'category', 'price', 'currency',
    'serving_size', 'description', 'price_status', 'source', 'last_verified',
  ],
  activities: [
    'activity_id', 'venue_id', 'activity_name', 'pricing_unit', 'min_price',
    'max_price', 'minimum_people', 'maximum_people', 'duration_minutes',
    'mandatory_fee', 'equipment_fee', 'price_status', 'source', 'last_verified',
  ],
  offers: [
    'offer_id', 'venue_id', 'title', 'description', 'discount_type',
    'discount_value', 'start_date', 'end_date', 'terms', 'source', 'verification_status',
  ],
  price_sources: [
    'source_id', 'entity_type', 'entity_id', 'source_url', 'source_type',
    'verification_method', 'checked_at', 'notes',
  ],
});

/**
 * RFC-4180 compliant CSV parser handling quoted newlines, escaped quotes, and UTF-8 BOM.
 * @param {string} csvText
 * @returns {{ headers: string[], rows: Array<{ rowNumber: number, data: Record<string, string> }> }}
 */
export function parseCsv(csvText) {
  const clean = String(csvText || '').replace(/^\uFEFF/, '');
  const records = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      records.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    records.push(currentRow);
  }

  const nonEmpty = records.filter((r) => r.some((cell) => cell !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows = nonEmpty.slice(1).map((cells, idx) => {
    const data = {};
    headers.forEach((h, colIdx) => {
      data[h] = cells[colIdx] !== undefined ? cells[colIdx].trim() : '';
    });
    return { rowNumber: idx + 2, data };
  });

  return { headers, rows };
}

/**
 * Serialize objects into RFC-4180 CSV text.
 * @param {string[]} columns
 * @param {Array<Record<string, unknown>>} rows
 * @returns {string}
 */
export function serializeCsv(columns, rows) {
  const escapeCell = (val) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [columns.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(columns.map((col) => escapeCell(row[col])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Normalize research seed pack `price_status` values to the 6 canonical statuses.
 * @param {string} raw
 * @returns {string}
 */
export function normalizePriceStatus(raw) {
  const upper = String(raw || '').trim().toUpperCase();
  if (VALID_PRICE_STATUSES.has(upper)) return upper;

  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'official_verified' || lower === 'verified') return PRICE_STATUSES.VERIFIED;
  if (lower === 'official_published' || lower === 'official' || lower === 'published') return PRICE_STATUSES.PUBLISHED;
  if (lower === 'third_party_range' || lower === 'secondary_estimate' || lower === 'secondary' || lower === 'third_party' || lower === 'estimated') {
    return PRICE_STATUSES.ESTIMATED;
  }
  if (lower === 'partial_price' || lower === 'unverified') return PRICE_STATUSES.UNVERIFIED;
  if (lower === 'free_entry' || lower === 'free') return PRICE_STATUSES.FREE;
  return PRICE_STATUSES.UNKNOWN;
}

function parseOptionalNonNegativeNumber(raw, fieldName, errors) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[৳,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    errors.push(`Malformed numeric value in ${fieldName}: "${raw}"`);
    return null;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    errors.push(`${fieldName} must be a non-negative number (received "${raw}")`);
    return null;
  }
  return num;
}

function parseOptionalCoord(raw, min, max, fieldName, errors) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    errors.push(`Invalid ${fieldName} "${raw}" (must be between ${min} and ${max})`);
    return null;
  }
  return num;
}

/**
 * Validate a single CSV row against entity rules, foreign keys, and malformed-price checks.
 * Supports both Section 10 canonical CSVs and `venues_seed.csv` / `price_items_seed.csv` columns.
 *
 * @param {string} entityType
 * @param {Record<string, string>} rawRow
 * @param {{ existingVenueIds?: Set<string>, venueNameMap?: Map<string, string> }} [ctx]
 */
export function validateCsvRow(entityType, rawRow, ctx = {}) {
  const errors = [];
  const existingVenueIds = ctx.existingVenueIds || new Set();

  if (entityType === 'venues') {
    // Support both canonical `name`/`category` and seed pack `venue_name`/`venue_type`
    const venueId = (rawRow.venue_id || '').trim();
    const name = (rawRow.name || rawRow.venue_name || '').trim();
    const category = (rawRow.category || rawRow.venue_type || '').trim();
    const area = (rawRow.area || '').trim();

    if (!venueId) errors.push('Missing required venue_id');
    if (!name) errors.push('Missing required venue name');
    if (!category) errors.push('Missing required category');
    if (!area) errors.push('Missing required area');

    const latitude = parseOptionalCoord(rawRow.latitude, -90, 90, 'latitude', errors);
    const longitude = parseOptionalCoord(rawRow.longitude, -180, 180, 'longitude', errors);

    const rawStatus = (rawRow.price_status || '').trim();
    let priceStatus = PRICE_STATUSES.UNKNOWN;
    if (rawStatus) {
      const upper = rawStatus.toUpperCase();
      const knownLegacy = new Set([
        'third_party_range', 'partial_price', 'official_published',
        'secondary_estimate', 'free_entry', 'unknown',
      ]);
      if (!VALID_PRICE_STATUSES.has(upper) && !knownLegacy.has(rawStatus.toLowerCase())) {
        errors.push(`Invalid price_status "${rawStatus}"`);
      } else {
        priceStatus = normalizePriceStatus(rawStatus);
      }
    }

    const indicativeMin = parseOptionalNonNegativeNumber(rawRow.minimum_known_bdt ?? rawRow.indicative_min_bdt, 'minimum_known_bdt', errors);
    const indicativeMax = parseOptionalNonNegativeNumber(rawRow.maximum_known_bdt ?? rawRow.indicative_max_bdt, 'maximum_known_bdt', errors);

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        venue_id: venueId,
        name,
        category,
        subcategory: (rawRow.subcategory || rawRow.category_tags || '').trim(),
        area,
        address: (rawRow.address || '').trim(),
        latitude,
        longitude,
        google_place_id: (rawRow.google_place_id || '').trim(),
        phone: (rawRow.phone || '').trim(),
        website: (rawRow.website || '').trim(),
        opening_hours: (rawRow.opening_hours || '').trim(),
        description: (rawRow.description || rawRow.price_notes || '').trim(),
        price_status: priceStatus,
        indicative_min_bdt: indicativeMin,
        indicative_max_bdt: indicativeMax,
        source: (rawRow.source || rawRow.source_url || rawRow.discovery_source || '').trim(),
        last_verified: (rawRow.last_verified || rawRow.last_checked || '').trim(),
      },
    };
  }

  if (entityType === 'menu_items') {
    const itemId = (rawRow.item_id || '').trim();
    const venueId = (rawRow.venue_id || '').trim();
    const itemName = (rawRow.item_name || '').trim();

    if (!itemId) errors.push('Missing required item_id');
    if (!venueId) errors.push('Missing required venue_id');
    else if (existingVenueIds.size > 0 && !existingVenueIds.has(venueId)) {
      errors.push(`Foreign key error: venue_id "${venueId}" does not exist`);
    }
    if (!itemName) errors.push('Missing required item_name');

    const price = parseOptionalNonNegativeNumber(rawRow.price, 'price', errors);
    const rawStatus = (rawRow.price_status || '').trim();
    if (rawStatus && !VALID_PRICE_STATUSES.has(rawStatus.toUpperCase())) {
      errors.push(`Invalid price_status "${rawStatus}"`);
    }
    const priceStatus = rawStatus ? normalizePriceStatus(rawStatus) : (price !== null ? PRICE_STATUSES.PUBLISHED : PRICE_STATUSES.UNKNOWN);

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        item_id: itemId,
        venue_id: venueId,
        item_name: itemName,
        category: (rawRow.category || 'Menu').trim(),
        price,
        currency: (rawRow.currency || 'BDT').trim() || 'BDT',
        serving_size: (rawRow.serving_size || '1 person').trim(),
        description: (rawRow.description || '').trim(),
        price_status: priceStatus,
        source: (rawRow.source || '').trim(),
        last_verified: (rawRow.last_verified || '').trim(),
      },
    };
  }

  if (entityType === 'activities') {
    const activityId = (rawRow.activity_id || rawRow.price_item_id || '').trim();
    let venueId = (rawRow.venue_id || '').trim();
    if (!venueId && rawRow.venue_name && ctx.venueNameMap) {
      venueId = ctx.venueNameMap.get(rawRow.venue_name.trim().toLowerCase()) || '';
    }
    const activityName = (rawRow.activity_name || rawRow.item_or_activity || '').trim();

    if (!activityId) errors.push('Missing required activity_id');
    if (!venueId) errors.push('Missing required venue_id');
    else if (existingVenueIds.size > 0 && !existingVenueIds.has(venueId)) {
      errors.push(`Foreign key error: venue_id "${venueId}" does not exist`);
    }
    if (!activityName) errors.push('Missing required activity_name');

    const rawUnit = (rawRow.pricing_unit || 'per_person').trim().toLowerCase();
    const pricingUnit = VALID_PRICING_UNITS.has(rawUnit) ? rawUnit : 'per_person';
    if (rawRow.pricing_unit && !VALID_PRICING_UNITS.has(rawUnit)) {
      errors.push(`Invalid pricing_unit "${rawRow.pricing_unit}"`);
    }

    const minPrice = parseOptionalNonNegativeNumber(rawRow.min_price ?? rawRow.price_bdt, 'min_price', errors);
    const maxPrice = parseOptionalNonNegativeNumber(rawRow.max_price, 'max_price', errors);
    if (minPrice !== null && maxPrice !== null && maxPrice < minPrice) {
      errors.push(`max_price (${maxPrice}) cannot be less than min_price (${minPrice})`);
    }
    const minPeople = parseOptionalNonNegativeNumber(rawRow.minimum_people, 'minimum_people', errors);
    const maxPeople = parseOptionalNonNegativeNumber(rawRow.maximum_people, 'maximum_people', errors);
    const durationMinutes = parseOptionalNonNegativeNumber(rawRow.duration_minutes, 'duration_minutes', errors);
    const mandatoryFee = parseOptionalNonNegativeNumber(rawRow.mandatory_fee, 'mandatory_fee', errors);
    const equipmentFee = parseOptionalNonNegativeNumber(rawRow.equipment_fee, 'equipment_fee', errors);

    const rawStatus = (rawRow.price_status || rawRow.source_confidence || '').trim();
    if (rawRow.price_status && !VALID_PRICE_STATUSES.has(rawRow.price_status.trim().toUpperCase())) {
      errors.push(`Invalid price_status "${rawRow.price_status}"`);
    }

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        activity_id: activityId,
        venue_id: venueId,
        activity_name: activityName,
        pricing_unit: pricingUnit,
        min_price: minPrice,
        max_price: maxPrice,
        minimum_people: minPeople !== null ? Math.max(1, Math.round(minPeople)) : null,
        maximum_people: maxPeople !== null ? Math.max(1, Math.round(maxPeople)) : null,
        duration_minutes: durationMinutes !== null ? Math.max(5, Math.round(durationMinutes)) : null,
        mandatory_fee: mandatoryFee,
        equipment_fee: equipmentFee,
        price_status: rawStatus ? normalizePriceStatus(rawStatus) : PRICE_STATUSES.UNKNOWN,
        source: (rawRow.source || rawRow.source_url || '').trim(),
        last_verified: (rawRow.last_verified || rawRow.checked_on || '').trim(),
      },
    };
  }

  if (entityType === 'offers') {
    const offerId = (rawRow.offer_id || '').trim();
    const venueId = (rawRow.venue_id || '').trim();
    const title = (rawRow.title || '').trim();

    if (!offerId) errors.push('Missing required offer_id');
    if (!venueId) errors.push('Missing required venue_id');
    else if (existingVenueIds.size > 0 && !existingVenueIds.has(venueId)) {
      errors.push(`Foreign key error: venue_id "${venueId}" does not exist`);
    }
    if (!title) errors.push('Missing required title');

    const discountValue = parseOptionalNonNegativeNumber(rawRow.discount_value, 'discount_value', errors);
    const rawStatus = (rawRow.verification_status || '').trim();
    if (rawStatus && !VALID_PRICE_STATUSES.has(rawStatus.toUpperCase())) {
      errors.push(`Invalid verification_status "${rawStatus}"`);
    }

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        offer_id: offerId,
        venue_id: venueId,
        title,
        description: (rawRow.description || '').trim(),
        discount_type: (rawRow.discount_type || 'fixed_price').trim(),
        discount_value: discountValue,
        start_date: (rawRow.start_date || '').trim(),
        end_date: (rawRow.end_date || '').trim(),
        terms: (rawRow.terms || '').trim(),
        source: (rawRow.source || '').trim(),
        verification_status: rawStatus ? normalizePriceStatus(rawStatus) : PRICE_STATUSES.PUBLISHED,
      },
    };
  }

  if (entityType === 'price_sources') {
    const sourceId = (rawRow.source_id || '').trim();
    const entityKind = (rawRow.entity_type || '').trim();
    const entityId = (rawRow.entity_id || '').trim();
    const sourceUrl = (rawRow.source_url || '').trim();

    if (!sourceId) errors.push('Missing required source_id');
    if (!['venue', 'menu_item', 'activity', 'offer', 'directory_reference'].includes(entityKind)) {
      errors.push(`Invalid entity_type "${entityKind}"`);
    }
    if (!entityId) errors.push('Missing required entity_id');
    if (!sourceUrl) errors.push('Missing required source_url');

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        source_id: sourceId,
        entity_type: entityKind,
        entity_id: entityId,
        source_url: sourceUrl,
        source_type: (rawRow.source_type || 'official_website').trim(),
        verification_method: (rawRow.verification_method || 'web_check').trim(),
        checked_at: (rawRow.checked_at || new Date().toISOString().slice(0, 10)).trim(),
        notes: (rawRow.notes || '').trim(),
      },
    };
  }

  return { valid: false, errors: [`Unsupported CSV entity "${entityType}"`], normalized: {} };
}

/**
 * Non-destructive merge helper (Restriction #7):
 * Preserves existing DB column values whenever the incoming CSV cell is blank, null, or undefined.
 *
 * @param {Record<string, unknown>} existingRecord
 * @param {Record<string, unknown>} incomingNormalized
 * @returns {{ merged: Record<string, unknown>, changedFields: string[], preservedFields: string[] }}
 */
export function mergePreservingNonBlank(existingRecord, incomingNormalized) {
  const merged = { ...existingRecord };
  const changedFields = [];
  const preservedFields = [];

  for (const [key, incomingVal] of Object.entries(incomingNormalized)) {
    const isBlank = incomingVal === '' || incomingVal === null || incomingVal === undefined;
    if (isBlank) {
      if (existingRecord[key] !== '' && existingRecord[key] !== null && existingRecord[key] !== undefined) {
        preservedFields.push(key);
      }
      continue;
    }
    if (String(existingRecord[key] ?? '') !== String(incomingVal)) {
      changedFields.push(key);
      merged[key] = incomingVal;
    }
  }

  return { merged, changedFields, preservedFields };
}
