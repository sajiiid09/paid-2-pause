import { publicDescription } from '../../../shared/publicDescription.js';
import { AREA_BN } from '../../../shared/areaNames.js';
import { embedTexts, hasGemini } from './gemini.js';

const EMBED_PER_RUN = 40;
const ROWS_PER_INSERT = 20; // D1 allows 100 bound values per statement

/** int8 + base64 keeps a 768-dimension vector near 1 KB and cheap to compare. */
export function packVector(values) {
  const max = Math.max(...values.map(Math.abs)) || 1;
  const bytes = Int8Array.from(values, (v) => Math.round((v / max) * 127));
  let bin = '';
  for (const b of new Uint8Array(bytes.buffer)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function unpackVector(b64) {
  const bin = atob(b64);
  const out = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(16)}-${text.length}`;
}

const price = (n) => (n === null || n === undefined ? 'price not listed' : `${Math.round(Number(n))} BDT`);

export function buildVenueText(v, menu, activities, offers) {
  const parts = [
    `${v.name}. ${v.subcategory || v.category} in ${v.area}${AREA_BN[v.area] ? ` (${AREA_BN[v.area]})` : ''}, Dhaka.`,
    publicDescription(v.description),
    `${v.indoor_outdoor}. Good for ${v.suitable_group_min} to ${v.suitable_group_max} people, about ${v.estimated_duration_min} minutes.`,
    v.is_genuinely_free ? 'Free to visit.' : '',
    v.student_friendly ? 'Student friendly.' : '',
    v.opening_hours ? `Hours: ${v.opening_hours}.` : '',
    activities.length
      ? `Activities: ${activities.slice(0, 8).map((a) => `${a.activity_name} (${price(a.min_price)} ${a.pricing_unit.replace(/_/g, ' ')})`).join('; ')}.`
      : '',
    menu.length ? `Menu: ${menu.slice(0, 12).map((m) => `${m.item_name} (${price(m.price)})`).join('; ')}.` : '',
    offers.length ? `Offers: ${offers.slice(0, 3).map((o) => o.title).join('; ')}.` : '',
  ];
  return parts.filter(Boolean).join(' ').slice(0, 2400);
}

function groupByVenue(rows) {
  const map = new Map();
  for (const r of rows || []) {
    if (!map.has(r.venue_id)) map.set(r.venue_id, []);
    map.get(r.venue_id).push(r);
  }
  return map;
}

/** Rebuilds changed venue texts and embeds a batch of them. Safe to call often. */
export async function syncKnowledgeBase(env) {
  const db = env.DB;
  const [venues, menu, acts, offers, existing] = await Promise.all([
    db.prepare("SELECT * FROM venues WHERE publication_status = 'published' AND operating_status = 'open'").all(),
    db.prepare("SELECT venue_id, item_name, price FROM menu_items WHERE item_role != 'addon_only' ORDER BY price IS NULL, price").all(),
    db.prepare('SELECT venue_id, activity_name, min_price, pricing_unit FROM activities ORDER BY min_price IS NULL, min_price').all(),
    db.prepare("SELECT venue_id, title FROM offers WHERE end_date = '' OR end_date IS NULL OR end_date >= date('now')").all(),
    db.prepare("SELECT venue_id, content_hash, embedding != '' AS embedded FROM kb_chunks").all(),
  ]);
  const menuBy = groupByVenue(menu.results);
  const actsBy = groupByVenue(acts.results);
  const offersBy = groupByVenue(offers.results);
  const known = new Map((existing.results || []).map((r) => [r.venue_id, r]));

  const stale = [];
  for (const v of venues.results || []) {
    const id = v.venue_id;
    const content = buildVenueText(v, menuBy.get(id) || [], actsBy.get(id) || [], offersBy.get(id) || []);
    const contentHash = hash(content);
    const row = known.get(id);
    known.delete(id);
    if (row?.content_hash === contentHash && (row.embedded || !hasGemini(env))) continue;
    stale.push({ id, name: v.name, content, contentHash, embedding: '', isNewText: row?.content_hash !== contentHash });
  }

  const toEmbed = stale.slice(0, EMBED_PER_RUN);
  const vectors = await embedTexts(env, toEmbed.map((c) => `title: ${c.name} | text: ${c.content}`));
  if (vectors) toEmbed.forEach((c, i) => { c.embedding = packVector(vectors[i]); });

  const writes = stale.filter((c) => c.embedding || c.isNewText);
  for (let i = 0; i < writes.length; i += ROWS_PER_INSERT) {
    const rows = writes.slice(i, i + ROWS_PER_INSERT);
    await db
      .prepare(
        `INSERT INTO kb_chunks (venue_id, content, content_hash, embedding)
         VALUES ${rows.map(() => '(?, ?, ?, ?)').join(', ')}
         ON CONFLICT(venue_id) DO UPDATE SET content = excluded.content, content_hash = excluded.content_hash,
           embedding = excluded.embedding, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
      )
      .bind(...rows.flatMap((c) => [c.id, c.content, c.contentHash, c.embedding]))
      .run();
  }

  const gone = [...known.keys()].slice(0, 90);
  if (gone.length) {
    await db.prepare(`DELETE FROM kb_chunks WHERE venue_id IN (${gone.map(() => '?').join(',')})`).bind(...gone).run();
  }
  await db.prepare('DELETE FROM ai_cache WHERE expires_at < ?').bind(Math.floor(Date.now() / 1000)).run();
  if (writes.length || gone.length) await db.prepare('DELETE FROM ai_cache').run();
  return { venues: (venues.results || []).length, updated: writes.length, embedded: vectors ? toEmbed.length : 0 };
}

export async function loadChunks(db, venueIds) {
  const out = new Map();
  for (let i = 0; i < venueIds.length; i += 90) {
    const ids = venueIds.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT venue_id, content, embedding FROM kb_chunks WHERE venue_id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids)
      .all();
    for (const r of results || []) {
      out.set(r.venue_id, { content: r.content, vector: r.embedding ? unpackVector(r.embedding) : null });
    }
  }
  return out;
}
