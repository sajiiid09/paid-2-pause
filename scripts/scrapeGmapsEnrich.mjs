#!/usr/bin/env node
/**
 * Resumable Google Maps enrichment & Dhaka restaurant discovery script.
 * Adapts selectors & politeness patterns from /Users/sajidmahmud/Documents/gmaps-leads
 * and drives headless Chrome via `agent-browser` (CDP).
 *
 * Usage:
 *   node scripts/scrapeGmapsEnrich.mjs --enrich [--concurrency=3] [--limit=200]
 *   node scripts/scrapeGmapsEnrich.mjs --discover [--concurrency=2]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { parseCsv, serializeCsv } from '../shared/csvSchemas.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PACK_DIR = path.join(ROOT, 'dataset', 'paid_to_pause_research_pack');
const GMAPS_LISTINGS_PATH = path.join(PACK_DIR, 'gmaps_listings.csv');
const GMAPS_MENU_PATH = path.join(PACK_DIR, 'gmaps_menu_items.csv');
const DISCOVERED_PATH = path.join(PACK_DIR, 'discovered_restaurants.json');
const VENUES_IMPORT_PATH = path.join(ROOT, 'data', 'imports', 'venues.csv');

const LISTINGS_COLS = [
  'venue_id',
  'gmaps_name',
  'gmaps_category',
  'address',
  'latitude',
  'longitude',
  'rating',
  'reviews',
  'price_range_label',
  'price_min_bdt',
  'price_max_bdt',
  'price_reported_by',
  'menu_item_count',
  'gmaps_url',
  'cover_image_url',
  'scraped_at',
];

const MENU_COLS = [
  'venue_id',
  'item_no',
  'menu_category',
  'item_name',
  'description',
  'price_bdt',
  'gmaps_url',
  'scraped_at',
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizePhotoUrl(src) {
  if (!src) return '';
  if (src.includes('googleusercontent.com')) {
    return src.replace(/=w\d+-h\d+[^&"']*/i, '=w800-h500-k-no').replace(/=s\d+[^&"']*/i, '=w800-h500-k-no');
  }
  if (src.includes('streetviewpixels')) {
    return src.replace(/w=\d+/i, 'w=800').replace(/h=\d+/i, 'h=500');
  }
  return src;
}

function forceEnglish(url) {
  if (!url) return url;
  if (url.includes('hl=')) return url.replace(/hl=[a-zA-Z-]+/, 'hl=en');
  return `${url}${url.includes('?') ? '&' : '?'}hl=en`;
}

async function ab(session, args, timeoutMs = 25000) {
  const { stdout } = await execFileAsync('agent-browser', ['--session', session, ...args], {
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
  });
  return stdout.trim();
}

const EXTRACT_PLACE_JS = `(() => {
  const h1 = document.querySelector('h1.DUwDvf')?.textContent?.trim() || '';
  const cat = document.querySelector('button.DkEaL')?.textContent?.trim() || '';
  const addr = document.querySelector('button[data-item-id="address"] div.fontBodyMedium')?.textContent?.trim() || '';
  const ratingEl = document.querySelector('div.F7nice');
  let rating = null, reviews = null;
  if (ratingEl) {
    const txt = ratingEl.textContent || '';
    const rm = txt.match(/([0-9][.,][0-9])/);
    if (rm) rating = Number(rm[1].replace(',', '.'));
    const revm = txt.match(/\\(([\\d,]+)\\)/);
    if (revm) reviews = Number(revm[1].replace(/,/g, ''));
  }

  // Pick the largest Google-hosted venue photo (skip tiny 32px icons/avatars)
  const imgs = [...document.querySelectorAll('img')]
    .filter((i) => i.src && (i.src.includes('googleusercontent.com') || i.src.includes('streetviewpixels')))
    .filter((i) => !i.src.includes('/a-/') && !i.src.includes('/a/ACg8'))
    .map((i) => ({ src: i.src, area: (i.naturalWidth || 0) * (i.naturalHeight || 0), w: i.naturalWidth || 0 }))
    .sort((a, b) => b.area - a.area);
  const bestImg = (imgs.find((x) => x.w >= 100) || imgs[0])?.src || '';

  // Extract crowd-reported price range (e.g. "৳200–1,000 per person" or "৳2,000+")
  const bodyText = document.body?.innerText || '';
  let priceLabel = '', priceMin = null, priceMax = null, reportedBy = null;
  const rangeMatch = bodyText.match(/(৳\\s*[\\d,]+\\s*[–-]\\s*[\\d,]+(?:\\s*per person)?|৳\\s*[\\d,]+\\+(?:\\s*per person)?)/i);
  if (rangeMatch) {
    priceLabel = rangeMatch[1].replace(/\\s+/g, ' ').trim();
    const nums = priceLabel.replace(/,/g, '').match(/\\d+/g);
    if (nums && nums.length >= 2) {
      priceMin = Number(nums[0]);
      priceMax = Number(nums[1]);
    } else if (nums && nums.length === 1) {
      priceMin = Number(nums[0]);
    }
    const repMatch = bodyText.match(/Reported by ([\\d,]+) people/i);
    if (repMatch) {
      reportedBy = Number(repMatch[1].replace(/,/g, ''));
      if (!priceLabel.toLowerCase().includes('reported')) {
        priceLabel = priceLabel + ', Reported by ' + repMatch[1] + ' people';
      }
    }
  }

  // Coordinates from current URL (@lat,lng,...)
  const url = window.location.href;
  let lat = null, lng = null;
  const cm = url.match(/!3d(-?\\d+\\.\\d+)!4d(-?\\d+\\.\\d+)/) || url.match(/@(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)/);
  if (cm) {
    lat = Number(cm[1]);
    lng = Number(cm[2]);
  }

  const hasMenuTab = [...document.querySelectorAll('button[role="tab"]')].some((b) => /menu/i.test(b.textContent || ''));
  return { h1, cat, addr, rating, reviews, bestImg, priceLabel, priceMin, priceMax, reportedBy, lat, lng, url, hasMenuTab };
})()`;

const EXTRACT_MENU_JS = `(() => {
  const menuTab = [...document.querySelectorAll('button[role="tab"]')].find((b) => /^menu$/i.test((b.textContent || '').trim()));
  if (menuTab) menuTab.click();
  return Boolean(menuTab);
})()`;

const READ_MENU_ITEMS_JS = `(() => {
  const items = [];
  const seen = new Set();
  const blocks = [...document.querySelectorAll('div.m6QErb div, div[role="region"] div')];
  for (const el of blocks) {
    const txt = (el.innerText || '').trim();
    if (!txt || txt.length > 260) continue;
    if (!/৳\\s*[\\d,]+|BDT\\s*[\\d,]+/i.test(txt)) continue;
    const lines = txt.split('\\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2 || lines.length > 5) continue;
    const priceLine = lines.find((l) => /^(?:৳|BDT)\\s*[\\d,]+(?:\\.\\d+)?$/i.test(l));
    if (!priceLine) continue;
    const price = Number(priceLine.replace(/[^\\d.]/g, ''));
    if (!Number.isFinite(price) || price <= 0 || price > 25000) continue;
    const name = lines.find((l) => l !== priceLine && l.length >= 2 && l.length <= 80);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const desc = lines.find((l) => l !== priceLine && l !== name) || '';
    items.push({ name, price: Math.round(price), desc: desc.slice(0, 180) });
    if (items.length >= 25) break;
  }
  return items;
})()`;

async function scrapePlace(session, targetUrl, searchQuery, wantMenu = false) {
  const url = targetUrl
    ? forceEnglish(targetUrl)
    : `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}?hl=en`;

  await ab(session, ['open', url], 30000);
  await ab(session, ['wait', '2400'], 10000);

  // If search landed on a results list instead of a place pane, click the first place link
  const firstCheckRaw = await ab(session, ['eval', EXTRACT_PLACE_JS], 15000);
  let info = JSON.parse(firstCheckRaw);

  if (!info.h1) {
    const clicked = await ab(
      session,
      [
        'eval',
        `(() => {
          const link = document.querySelector('a[href*="/maps/place/"]');
          if (link) { link.click(); return true; }
          return false;
        })()`,
      ],
      10000
    );
    if (clicked === 'true') {
      await ab(session, ['wait', '2600'], 10000);
      info = JSON.parse(await ab(session, ['eval', EXTRACT_PLACE_JS], 15000));
    }
  }

  let menuItems = [];
  if (wantMenu && info.hasMenuTab) {
    try {
      const clickedMenu = await ab(session, ['eval', EXTRACT_MENU_JS], 10000);
      if (clickedMenu === 'true') {
        await ab(session, ['wait', '1800'], 10000);
        menuItems = JSON.parse(await ab(session, ['eval', READ_MENU_ITEMS_JS], 15000));
      }
    } catch {
      menuItems = [];
    }
  }

  return { ...info, coverImageUrl: normalizePhotoUrl(info.bestImg), menuItems };
}

function loadListingsMap() {
  const map = new Map();
  if (fs.existsSync(GMAPS_LISTINGS_PATH)) {
    const parsed = parseCsv(fs.readFileSync(GMAPS_LISTINGS_PATH, 'utf8'));
    for (const { data } of parsed.rows) {
      map.set(data.venue_id, {
        venue_id: data.venue_id,
        gmaps_name: data.gmaps_name || '',
        gmaps_category: data.gmaps_category || '',
        address: data.address || '',
        latitude: data.latitude || '',
        longitude: data.longitude || '',
        rating: data.rating || '',
        reviews: data.reviews || '',
        price_range_label: data.price_range_label || '',
        price_min_bdt: data.price_min_bdt || '',
        price_max_bdt: data.price_max_bdt || '',
        price_reported_by: data.price_reported_by || '',
        menu_item_count: data.menu_item_count || '0',
        gmaps_url: data.gmaps_url || '',
        cover_image_url: data.cover_image_url || '',
        scraped_at: data.scraped_at || '',
      });
    }
  }
  return map;
}

function saveListingsMap(map) {
  const rows = Array.from(map.values()).sort((a, b) => a.venue_id.localeCompare(b.venue_id));
  fs.writeFileSync(GMAPS_LISTINGS_PATH, serializeCsv(LISTINGS_COLS, rows));
}

function appendMenuItems(venueId, gmapsUrl, items) {
  if (!items || items.length === 0) return;
  const existing = fs.existsSync(GMAPS_MENU_PATH)
    ? parseCsv(fs.readFileSync(GMAPS_MENU_PATH, 'utf8')).rows.map((r) => r.data)
    : [];
  if (existing.some((m) => m.venue_id === venueId)) return;
  const now = new Date().toISOString();
  items.forEach((it, idx) => {
    existing.push({
      venue_id: venueId,
      item_no: String(idx + 1),
      menu_category: 'Menu',
      item_name: it.name,
      description: it.desc || '',
      price_bdt: String(it.price),
      gmaps_url: gmapsUrl || '',
      scraped_at: now,
    });
  });
  fs.writeFileSync(GMAPS_MENU_PATH, serializeCsv(MENU_COLS, existing));
}

async function runEnrich(concurrency = 3, limit = 200) {
  const venues = parseCsv(fs.readFileSync(VENUES_IMPORT_PATH, 'utf8')).rows.map((r) => r.data);
  const listings = loadListingsMap();

  const todo = venues
    .filter((v) => {
      const existing = listings.get(v.venue_id);
      const needsPhoto = !existing?.cover_image_url;
      const needsPrice = v.price_status === 'UNKNOWN' || v.price_status === 'UNVERIFIED';
      return needsPhoto || needsPrice;
    })
    .slice(0, limit);

  console.log(`Enriching ${todo.length} venues with concurrency=${concurrency}...`);
  let cursor = 0;
  let completed = 0;
  let photoHits = 0;
  let priceHits = 0;

  async function worker(workerIdx) {
    const session = `p2p-enrich-${workerIdx}`;
    try {
      while (true) {
        const idx = cursor++;
        if (idx >= todo.length) break;
        const v = todo[idx];
        const prev = listings.get(v.venue_id);
        const wantMenu = v.price_status === 'UNKNOWN' || v.price_status === 'UNVERIFIED';
        const query = `${v.name} ${v.area} Dhaka`;
        try {
          const res = await scrapePlace(session, prev?.gmaps_url || '', query, wantMenu);
          const now = new Date().toISOString();
          const row = prev || {
            venue_id: v.venue_id,
            gmaps_name: res.h1 || v.name,
            gmaps_category: res.cat || '',
            address: res.addr || v.address || '',
            latitude: res.lat ?? v.latitude ?? '',
            longitude: res.lng ?? v.longitude ?? '',
            rating: res.rating ?? '',
            reviews: res.reviews ?? '',
            price_range_label: '',
            price_min_bdt: '',
            price_max_bdt: '',
            price_reported_by: '',
            menu_item_count: '0',
            gmaps_url: res.url || '',
            cover_image_url: '',
            scraped_at: now,
          };
          if (res.coverImageUrl) {
            row.cover_image_url = res.coverImageUrl;
            photoHits++;
          }
          if (!row.gmaps_url && res.url) row.gmaps_url = res.url;
          if (!row.rating && res.rating) row.rating = String(res.rating);
          if (!row.reviews && res.reviews) row.reviews = String(res.reviews);
          if (!row.price_min_bdt && res.priceMin) {
            row.price_range_label = res.priceLabel;
            row.price_min_bdt = String(res.priceMin);
            row.price_max_bdt = res.priceMax ? String(res.priceMax) : '';
            row.price_reported_by = res.reportedBy ? String(res.reportedBy) : '';
            priceHits++;
          }
          if (res.menuItems?.length) {
            appendMenuItems(v.venue_id, row.gmaps_url, res.menuItems);
            row.menu_item_count = String(res.menuItems.length);
          }
          row.scraped_at = now;
          listings.set(v.venue_id, row);
          completed++;
          if (completed % 10 === 0 || completed === todo.length) {
            saveListingsMap(listings);
            console.log(`Progress: ${completed}/${todo.length} | photos=${photoHits} | newPrices=${priceHits}`);
          }
        } catch (err) {
          console.error(`Failed ${v.venue_id} (${v.name}): ${err.message}`);
        }
        await sleep(300 + Math.floor(Math.random() * 400));
      }
    } finally {
      await ab(session, ['close']).catch(() => {});
    }
  }

  await Promise.all(Array.from({ length: concurrency }, (_, i) => worker(i + 1)));
  saveListingsMap(listings);
  console.log(`Done enriching. Completed=${completed}, photos=${photoHits}, newPrices=${priceHits}`);
}

const DISCOVERY_TARGETS = [
  { name: 'Gloria Jean\'s Coffees - Gulshan 1', area: 'Gulshan 1', subcategory: 'coffee;bakery;dessert' },
  { name: 'Tabacq Coffee - Gulshan 2', area: 'Gulshan 2', subcategory: 'coffee;cafe;dessert' },
  { name: 'Izumi Japanese Kitchen', area: 'Gulshan 2', subcategory: 'Japanese;sushi;fine dining' },
  { name: 'Peyala Cafe - Gulshan', area: 'Gulshan 2', subcategory: 'cafe;wraps;salad;coffee' },
  { name: 'Tarka - Banani', area: 'Banani', subcategory: 'Indian;Mughlai;kebab' },
  { name: 'Izakaya - Banani', area: 'Banani', subcategory: 'Japanese;ramen;sushi' },
  { name: 'Madchef - Banani', area: 'Banani', subcategory: 'burger;wings;fast food' },
  { name: 'Nando\'s - Dhanmondi', area: 'Dhanmondi', subcategory: 'peri-peri;chicken;grill' },
  { name: 'Kacchi Bhai - Dhanmondi', area: 'Dhanmondi', subcategory: 'Bangladeshi;kacchi;biryani' },
  { name: 'Sultan\'s Dine - Dhanmondi', area: 'Dhanmondi', subcategory: 'Bangladeshi;kacchi;biryani' },
  { name: 'Pinewood Cafe + Kitchen', area: 'Dhanmondi', subcategory: 'cafe;continental;brunch' },
  { name: 'Cheez - Dhanmondi', area: 'Dhanmondi', subcategory: 'pizza;pasta;fast food' },
  { name: 'Bhoj Company - Dhanmondi', area: 'Dhanmondi', subcategory: 'Bangladeshi;bhorta;traditional' },
  { name: 'Madchef - Uttara', area: 'Uttara', subcategory: 'burger;fast food' },
  { name: 'BFC - Uttara', area: 'Uttara', subcategory: 'fried chicken;fast food' },
  { name: 'Sultan\'s Dine - Uttara', area: 'Uttara', subcategory: 'Bangladeshi;kacchi' },
  { name: 'NORTH END Coffee Roasters - Uttara', area: 'Uttara', subcategory: 'coffee;bakery' },
  { name: 'Haji Biriyani - Nazira Bazar', area: 'Old Dhaka', subcategory: 'Bangladeshi;biryani;heritage' },
  { name: 'Nanna Biriyani - Becharam Deuri', area: 'Old Dhaka', subcategory: 'Bangladeshi;morog polao;biryani' },
  { name: 'Star Kabab - Banani', area: 'Banani', subcategory: 'Bangladeshi;kebab;naan' },
  { name: 'Kasturi Restaurant - Gulshan', area: 'Gulshan 1', subcategory: 'Bangladeshi;bhorta;rice' },
  { name: 'Fakruddin Biryani - Gulshan', area: 'Gulshan 1', subcategory: 'Bangladeshi;kacchi;biryani' },
  { name: 'Cafe Darbar - Khilgaon', area: 'Khilgaon', subcategory: 'cafe;platters;burger' },
  { name: 'Tradition BD - Khilgaon', area: 'Khilgaon', subcategory: 'Bangladeshi;kebab;platters' },
  { name: 'Pizzaburg - Mirpur', area: 'Mirpur', subcategory: 'pizza;burger;fast food' },
  { name: 'Sultan\'s Dine - Mirpur', area: 'Mirpur', subcategory: 'Bangladeshi;kacchi;biryani' },
  { name: 'Boba & Brew - Bashundhara R/A', area: 'Bashundhara R/A', subcategory: 'bubble tea;coffee;dessert' },
  { name: 'Takeout - Banani', area: 'Banani', subcategory: 'burger;fast food' },
  { name: 'Herfy Bangladesh - Gulshan', area: 'Gulshan 1', subcategory: 'burger;fast food' },
  { name: 'Secret Recipe - Banani', area: 'Banani', subcategory: 'bakery;cake;cafe' },
];

async function runDiscover(concurrency = 2) {
  const existing = fs.existsSync(DISCOVERED_PATH)
    ? JSON.parse(fs.readFileSync(DISCOVERED_PATH, 'utf8'))
    : [];
  const existingNames = new Set(existing.map((x) => x.name.toLowerCase()));
  const todo = DISCOVERY_TARGETS.filter((t) => !existingNames.has(t.name.toLowerCase()));
  const listings = loadListingsMap();

  console.log(`Discovering ${todo.length} new Dhaka restaurants with concurrency=${concurrency}...`);
  let cursor = 0;
  let nextNum = 126 + existing.length;

  async function worker(workerIdx) {
    const session = `p2p-disc-${workerIdx}`;
    try {
      while (true) {
        const idx = cursor++;
        if (idx >= todo.length) break;
        const target = todo[idx];
        const venueId = `PTP-${String(nextNum++).padStart(3, '0')}`;
        try {
          const res = await scrapePlace(session, '', `${target.name} ${target.area} Dhaka`, true);
          if (!res.h1) {
            console.log(`Skipped (not found): ${target.name}`);
            continue;
          }
          const now = new Date().toISOString();
          const item = {
            venue_id: venueId,
            name: target.name,
            gmaps_name: res.h1,
            area: target.area,
            category: 'food',
            subcategory: target.subcategory,
            address: res.addr || `${target.area}, Dhaka`,
            latitude: res.lat,
            longitude: res.lng,
            rating: res.rating,
            reviews: res.reviews,
            price_range_label: res.priceLabel || '',
            price_min_bdt: res.priceMin,
            price_max_bdt: res.priceMax,
            price_reported_by: res.reportedBy,
            gmaps_url: res.url || '',
            cover_image_url: res.coverImageUrl || '',
            scraped_at: now,
          };
          existing.push(item);
          listings.set(venueId, {
            venue_id: venueId,
            gmaps_name: res.h1,
            gmaps_category: res.cat || 'Restaurant',
            address: item.address,
            latitude: res.lat ?? '',
            longitude: res.lng ?? '',
            rating: res.rating ?? '',
            reviews: res.reviews ?? '',
            price_range_label: res.priceLabel || '',
            price_min_bdt: res.priceMin ?? '',
            price_max_bdt: res.priceMax ?? '',
            price_reported_by: res.reportedBy ?? '',
            menu_item_count: String(res.menuItems?.length || 0),
            gmaps_url: res.url || '',
            cover_image_url: res.coverImageUrl || '',
            scraped_at: now,
          });
          if (res.menuItems?.length) {
            appendMenuItems(venueId, res.url, res.menuItems);
          }
          fs.writeFileSync(DISCOVERED_PATH, JSON.stringify(existing, null, 2));
          saveListingsMap(listings);
          console.log(`Discovered ${venueId}: ${target.name} | img=${Boolean(res.coverImageUrl)} | price=${res.priceMin || 'est'} | menu=${res.menuItems?.length || 0}`);
        } catch (err) {
          console.error(`Discover failed ${target.name}: ${err.message}`);
        }
        await sleep(300 + Math.floor(Math.random() * 400));
      }
    } finally {
      await ab(session, ['close']).catch(() => {});
    }
  }

  await Promise.all(Array.from({ length: concurrency }, (_, i) => worker(i + 1)));
  fs.writeFileSync(DISCOVERED_PATH, JSON.stringify(existing, null, 2));
  saveListingsMap(listings);
  console.log(`Discovery complete. Total discovered: ${existing.length}`);
}

const args = process.argv.slice(2);
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const limitArg = args.find((a) => a.startsWith('--limit='));
const concurrency = concurrencyArg ? Math.max(1, Number(concurrencyArg.split('=')[1])) : 3;
const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1])) : 200;

if (args.includes('--discover')) {
  await runDiscover(concurrency);
} else {
  await runEnrich(concurrency, limit);
}
