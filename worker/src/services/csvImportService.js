import {
  parseCsv,
  serializeCsv,
  validateCsvRow,
  mergePreservingNonBlank,
} from '../../../shared/csvSchemas.js';
import { randomHex } from '../utils/crypto.js';
import { slugify } from '../utils/http.js';
import { recomputeAndPersistVenueSpend } from './venueService.js';

const ENTITY_CONFIG = {
  venues: { table: 'venues', pk: 'venue_id' },
  menu_items: { table: 'menu_items', pk: 'item_id' },
  activities: { table: 'activities', pk: 'activity_id' },
  offers: { table: 'offers', pk: 'offer_id' },
  price_sources: { table: 'price_sources', pk: 'source_id' },
};

async function buildValidationContext(db) {
  const { results: venues } = await db
    .prepare('SELECT venue_id, name FROM venues')
    .all();
  const existingVenueIds = new Set();
  const venueNameMap = new Map();
  for (const v of venues || []) {
    existingVenueIds.add(v.venue_id);
    venueNameMap.set(String(v.name || '').toLowerCase(), v.venue_id);
  }
  return { existingVenueIds, venueNameMap };
}

/**
 * Dry-run CSV validation & non-destructive diff preview before committing to D1.
 */
export async function previewCsvImport(db, entityType, csvText) {
  const cfg = ENTITY_CONFIG[entityType];
  if (!cfg) {
    throw new Error(`Unsupported CSV entity type "${entityType}"`);
  }

  const parsed = parseCsv(csvText);
  if (parsed.headers.length === 0) {
    throw new Error('CSV file is empty or missing header row');
  }

  const ctx = await buildValidationContext(db);
  const { results: existingRows } = await db
    .prepare(`SELECT * FROM ${cfg.table}`)
    .all();

  const existingByPk = new Map();
  const existingNameAreaSet = new Map();
  for (const r of existingRows || []) {
    existingByPk.set(r[cfg.pk], r);
    if (entityType === 'venues') {
      existingNameAreaSet.set(`${String(r.name).toLowerCase()}::${String(r.area).toLowerCase()}`, r.venue_id);
    }
  }

  const seenIdsInFile = new Set();
  const validActions = [];
  const rejectedRows = [];
  const duplicateWarnings = [];

  for (const { rowNumber, data } of parsed.rows) {
    const check = validateCsvRow(entityType, data, ctx);
    const pkVal = check.normalized[cfg.pk];

    if (pkVal && seenIdsInFile.has(pkVal)) {
      check.valid = false;
      check.errors.push(`Duplicate ${cfg.pk} "${pkVal}" within uploaded CSV`);
    }
    if (pkVal) seenIdsInFile.add(pkVal);

    if (!check.valid) {
      rejectedRows.push({
        row_number: rowNumber,
        record_id: pkVal || '',
        errors: check.errors.join('; '),
        raw_json: JSON.stringify(data),
      });
      continue;
    }

    if (entityType === 'venues') {
      const dupKey = `${check.normalized.name.toLowerCase()}::${check.normalized.area.toLowerCase()}`;
      const matchedId = existingNameAreaSet.get(dupKey);
      if (matchedId && matchedId !== pkVal) {
        duplicateWarnings.push({
          rowNumber,
          incomingId: pkVal,
          existingVenueId: matchedId,
          name: check.normalized.name,
          area: check.normalized.area,
        });
      }
      ctx.existingVenueIds.add(pkVal);
    }

    const existing = existingByPk.get(pkVal);
    if (!existing) {
      validActions.push({
        rowNumber,
        action: 'insert',
        recordId: pkVal,
        normalized: check.normalized,
        changedFields: Object.keys(check.normalized).filter(
          (k) => check.normalized[k] !== '' && check.normalized[k] !== null && check.normalized[k] !== undefined
        ),
        preservedFields: [],
      });
    } else {
      const { merged, changedFields, preservedFields } = mergePreservingNonBlank(existing, check.normalized);
      validActions.push({
        rowNumber,
        action: changedFields.length > 0 ? 'update' : 'unchanged',
        recordId: pkVal,
        normalized: check.normalized,
        merged,
        previous: existing,
        changedFields,
        preservedFields,
      });
    }
  }

  const errorCsv =
    rejectedRows.length > 0
      ? serializeCsv(['row_number', 'record_id', 'errors', 'raw_json'], rejectedRows)
      : '';

  return {
    entityType,
    totalRows: parsed.rows.length,
    insertCount: validActions.filter((a) => a.action === 'insert').length,
    updateCount: validActions.filter((a) => a.action === 'update').length,
    unchangedCount: validActions.filter((a) => a.action === 'unchanged').length,
    rejectedCount: rejectedRows.length,
    duplicateWarnings,
    previewActions: validActions.slice(0, 100),
    rejectedRows,
    errorCsv,
    _internalActions: validActions,
  };
}

/**
 * Commit validated CSV rows into D1 with non-destructive merge, audit batch log, and rollback snapshots.
 */
export async function commitCsvImport(db, entityType, csvText, filename = 'upload.csv', importedBy = 'admin') {
  const preview = await previewCsvImport(db, entityType, csvText);
  const cfg = ENTITY_CONFIG[entityType];
  const batchId = `IMP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomHex(4).toUpperCase()}`;

  await db
    .prepare(
      `INSERT INTO import_batches (batch_id, entity_type, filename, total_rows, inserted_count, updated_count, rejected_count, status, imported_by, error_csv, summary_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'committed', ?, ?, ?)`
    )
    .bind(
      batchId,
      entityType,
      filename,
      preview.totalRows,
      preview.insertCount,
      preview.updateCount,
      preview.rejectedCount,
      importedBy,
      preview.errorCsv,
      JSON.stringify({ duplicateWarnings: preview.duplicateWarnings })
    )
    .run();

  const touchedVenueIds = new Set();

  // Lookup areas for venue area_id resolution
  const { results: areas } = await db.prepare('SELECT area_id, name, slug, center_lat, center_lng FROM areas').all();
  const findArea = (areaLabel) => {
    const s = String(areaLabel || '').toLowerCase().trim();
    return (areas || []).find(
      (a) => a.name.toLowerCase() === s || a.slug === s || s.includes(a.name.toLowerCase())
    );
  };

  for (const item of preview._internalActions) {
    if (item.action === 'unchanged') continue;

    await db
      .prepare(
        `INSERT INTO import_snapshots (batch_id, table_name, record_id, action, previous_json)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(
        batchId,
        cfg.table,
        item.recordId,
        item.action,
        item.action === 'update' ? JSON.stringify(item.previous) : ''
      )
      .run();

    if (entityType === 'venues') {
      const rec = item.action === 'update' ? item.merged : item.normalized;
      const matchedArea = findArea(rec.area);
      const slug = item.previous?.slug || `${slugify(rec.name)}-${slugify(rec.venue_id)}`.slice(0, 80);
      const lat = rec.latitude !== null && rec.latitude !== undefined && rec.latitude !== ''
        ? Number(rec.latitude)
        : (matchedArea ? matchedArea.center_lat : null);
      const lng = rec.longitude !== null && rec.longitude !== undefined && rec.longitude !== ''
        ? Number(rec.longitude)
        : (matchedArea ? matchedArea.center_lng : null);

      if (item.action === 'insert') {
        await db
          .prepare(
            `INSERT INTO venues (
               venue_id, slug, name, category, subcategory, area_id, area, address,
               latitude, longitude, coord_precision, google_place_id, phone, website,
               opening_hours, description, price_status, is_genuinely_free,
               indicative_min_bdt, indicative_max_bdt, source, source_url, last_verified, publication_status
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`
          )
          .bind(
            rec.venue_id,
            slug,
            rec.name,
            rec.category,
            rec.subcategory || '',
            matchedArea ? matchedArea.area_id : null,
            rec.area,
            rec.address || '',
            lat,
            lng,
            rec.latitude !== null && rec.latitude !== undefined && rec.latitude !== '' ? 'exact' : (lat ? 'area_centroid' : 'missing'),
            rec.google_place_id || '',
            rec.phone || '',
            rec.website || '',
            rec.opening_hours || '',
            rec.description || '',
            rec.price_status || 'UNKNOWN',
            rec.price_status === 'FREE' ? 1 : 0,
            rec.indicative_min_bdt ?? null,
            rec.indicative_max_bdt ?? null,
            rec.source || '',
            String(rec.source || '').startsWith('http') ? rec.source : '',
            rec.last_verified || '',
          )
          .run();
      } else {
        await db
          .prepare(
            `UPDATE venues SET
               name = ?, category = ?, subcategory = ?, area_id = COALESCE(?, area_id), area = ?,
               address = ?, latitude = ?, longitude = ?, google_place_id = ?, phone = ?,
               website = ?, opening_hours = ?, description = ?, price_status = ?,
               indicative_min_bdt = ?, indicative_max_bdt = ?, source = ?, last_verified = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE venue_id = ?`
          )
          .bind(
            rec.name,
            rec.category,
            rec.subcategory || '',
            matchedArea ? matchedArea.area_id : null,
            rec.area,
            rec.address || '',
            rec.latitude ?? null,
            rec.longitude ?? null,
            rec.google_place_id || '',
            rec.phone || '',
            rec.website || '',
            rec.opening_hours || '',
            rec.description || '',
            rec.price_status || 'UNKNOWN',
            rec.indicative_min_bdt ?? null,
            rec.indicative_max_bdt ?? null,
            rec.source || '',
            rec.last_verified || '',
            rec.venue_id
          )
          .run();
      }
      touchedVenueIds.add(rec.venue_id);
    } else if (entityType === 'menu_items') {
      const rec = item.action === 'update' ? item.merged : item.normalized;
      if (item.action === 'insert') {
        await db
          .prepare(
            `INSERT INTO menu_items (item_id, venue_id, item_name, category, price, currency, serving_size, description, price_status, source, last_verified)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            rec.item_id, rec.venue_id, rec.item_name, rec.category || 'Menu',
            rec.price ?? null, rec.currency || 'BDT', rec.serving_size || '1 person',
            rec.description || '', rec.price_status || 'PUBLISHED', rec.source || '', rec.last_verified || ''
          )
          .run();
      } else {
        await db
          .prepare(
            `UPDATE menu_items SET
               venue_id = ?, item_name = ?, category = ?, price = ?, currency = ?,
               serving_size = ?, description = ?, price_status = ?, source = ?, last_verified = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE item_id = ?`
          )
          .bind(
            rec.venue_id, rec.item_name, rec.category || 'Menu', rec.price ?? null,
            rec.currency || 'BDT', rec.serving_size || '1 person', rec.description || '',
            rec.price_status || 'PUBLISHED', rec.source || '', rec.last_verified || '', rec.item_id
          )
          .run();
      }
      touchedVenueIds.add(rec.venue_id);
    } else if (entityType === 'activities') {
      const rec = item.action === 'update' ? item.merged : item.normalized;
      if (item.action === 'insert') {
        await db
          .prepare(
            `INSERT INTO activities (
               activity_id, venue_id, activity_name, pricing_unit, min_price, max_price,
               minimum_people, maximum_people, duration_minutes, mandatory_fee, equipment_fee,
               price_status, source, last_verified
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            rec.activity_id, rec.venue_id, rec.activity_name, rec.pricing_unit || 'per_person',
            rec.min_price ?? null, rec.max_price ?? null, rec.minimum_people ?? 1,
            rec.maximum_people ?? 6, rec.duration_minutes ?? 60, rec.mandatory_fee ?? 0,
            rec.equipment_fee ?? 0, rec.price_status || 'PUBLISHED', rec.source || '', rec.last_verified || ''
          )
          .run();
      } else {
        await db
          .prepare(
            `UPDATE activities SET
               venue_id = ?, activity_name = ?, pricing_unit = ?, min_price = ?, max_price = ?,
               minimum_people = ?, maximum_people = ?, duration_minutes = ?, mandatory_fee = ?,
               equipment_fee = ?, price_status = ?, source = ?, last_verified = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE activity_id = ?`
          )
          .bind(
            rec.venue_id, rec.activity_name, rec.pricing_unit || 'per_person',
            rec.min_price ?? null, rec.max_price ?? null, rec.minimum_people ?? 1,
            rec.maximum_people ?? 6, rec.duration_minutes ?? 60, rec.mandatory_fee ?? 0,
            rec.equipment_fee ?? 0, rec.price_status || 'PUBLISHED', rec.source || '',
            rec.last_verified || '', rec.activity_id
          )
          .run();
      }
      touchedVenueIds.add(rec.venue_id);
    } else if (entityType === 'offers') {
      const rec = item.action === 'update' ? item.merged : item.normalized;
      if (item.action === 'insert') {
        await db
          .prepare(
            `INSERT INTO offers (offer_id, venue_id, title, description, discount_type, discount_value, start_date, end_date, terms, source, verification_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            rec.offer_id, rec.venue_id, rec.title, rec.description || '',
            rec.discount_type || 'fixed_price', rec.discount_value ?? null,
            rec.start_date || '', rec.end_date || '', rec.terms || '',
            rec.source || '', rec.verification_status || 'PUBLISHED'
          )
          .run();
      } else {
        await db
          .prepare(
            `UPDATE offers SET
               venue_id = ?, title = ?, description = ?, discount_type = ?, discount_value = ?,
               start_date = ?, end_date = ?, terms = ?, source = ?, verification_status = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE offer_id = ?`
          )
          .bind(
            rec.venue_id, rec.title, rec.description || '', rec.discount_type || 'fixed_price',
            rec.discount_value ?? null, rec.start_date || '', rec.end_date || '',
            rec.terms || '', rec.source || '', rec.verification_status || 'PUBLISHED', rec.offer_id
          )
          .run();
      }
    } else if (entityType === 'price_sources') {
      const rec = item.action === 'update' ? item.merged : item.normalized;
      await db
        .prepare(
          `INSERT OR REPLACE INTO price_sources (source_id, entity_type, entity_id, source_url, source_type, verification_method, checked_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          rec.source_id, rec.entity_type, rec.entity_id, rec.source_url,
          rec.source_type || 'official_website', rec.verification_method || 'csv_import',
          rec.checked_at, rec.notes || ''
        )
        .run();
    }
  }

  for (const vId of touchedVenueIds) {
    await recomputeAndPersistVenueSpend(db, vId);
  }

  const { _internalActions, ...publicSummary } = preview;
  return {
    batchId,
    ...publicSummary,
  };
}

/**
 * Rollback a committed CSV import batch cleanly using stored before-snapshots.
 */
export async function rollbackCsvImport(db, batchId) {
  const batch = await db
    .prepare('SELECT * FROM import_batches WHERE batch_id = ?')
    .bind(batchId)
    .first();

  if (!batch) throw new Error(`Import batch "${batchId}" not found`);
  if (batch.status === 'rolled_back') throw new Error(`Import batch "${batchId}" was already rolled back`);

  const cfg = ENTITY_CONFIG[batch.entity_type];
  const { results: snapshots } = await db
    .prepare('SELECT * FROM import_snapshots WHERE batch_id = ? ORDER BY snapshot_id DESC')
    .bind(batchId)
    .all();

  const touchedVenueIds = new Set();

  for (const snap of snapshots || []) {
    if (snap.action === 'insert') {
      if (snap.table_name === 'menu_items' || snap.table_name === 'activities') {
        const existing = await db
          .prepare(`SELECT venue_id FROM ${snap.table_name} WHERE ${cfg.pk} = ?`)
          .bind(snap.record_id)
          .first();
        if (existing?.venue_id) touchedVenueIds.add(existing.venue_id);
      }
      await db
        .prepare(`DELETE FROM ${snap.table_name} WHERE ${cfg.pk} = ?`)
        .bind(snap.record_id)
        .run();
    } else if (snap.action === 'update' && snap.previous_json) {
      const prev = JSON.parse(snap.previous_json);
      const cols = Object.keys(prev).filter((k) => k !== cfg.pk);
      const setSql = cols.map((c) => `${c} = ?`).join(', ');
      const bindVals = cols.map((c) => prev[c]);
      await db
        .prepare(`UPDATE ${snap.table_name} SET ${setSql} WHERE ${cfg.pk} = ?`)
        .bind(...bindVals, snap.record_id)
        .run();

      if (prev.venue_id) touchedVenueIds.add(prev.venue_id);
    }
  }

  for (const vId of touchedVenueIds) {
    await recomputeAndPersistVenueSpend(db, vId);
  }

  await db
    .prepare(
      `UPDATE import_batches
       SET status = 'rolled_back', rolled_back_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE batch_id = ?`
    )
    .bind(batchId)
    .run();

  return { ok: true, batchId, restoredCount: (snapshots || []).length };
}
