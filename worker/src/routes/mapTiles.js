import { checkRateLimit, getClientIp } from '../middleware/rateLimit.js';
import { withSecurityHeaders } from '../middleware/securityHeaders.js';
import { getCorsHeaders } from '../utils/http.js';

/**
 * Cached MapTiler proxy: /api/map/<maptiler path>
 *
 * - The MapTiler key lives only in the Worker secret MAPTILER_KEY (never shipped to browsers).
 * - Every asset (style, tilejson, vector tiles, glyphs, sprites) is cached at Cloudflare's edge,
 *   so the basemap is fetched from MapTiler once and then served from cache for everyone.
 * - Only cache MISSES count against MapTiler, and misses are rate limited per IP and capped per day
 *   globally, so nobody can burn through the free tier.
 * - Vector tiles are only served for the Dhaka region (the app's whole footprint).
 */

const UPSTREAM = 'https://api.maptiler.com/';
const ALLOWED_PREFIXES = ['maps/streets-v2/', 'tiles/v3/', 'fonts/', 'sprites/'];

// Dhaka metro with generous padding. Tiles at zoom >= 8 outside this box are refused.
const BBOX = { west: 89.95, south: 23.45, east: 90.85, north: 24.15 };

const PER_IP_MISSES = 400; // upstream fetches per IP per 10 minutes
const PER_IP_WINDOW_SEC = 600;
const GLOBAL_DAILY_MISSES = 3000; // ~90k/month, under MapTiler free quota

const TTL_LONG = 60 * 60 * 24 * 30; // tiles, glyphs, sprites
const TTL_JSON = 60 * 60 * 24; // style.json / tiles.json

function lng2tile(lng, z) {
  return Math.floor(((lng + 180) / 360) * 2 ** z);
}
function lat2tile(lat, z) {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
}

function tileInsideRegion(path) {
  const m = path.match(/^tiles\/v3\/(\d+)\/(\d+)\/(\d+)\.pbf$/);
  if (!m) return true;
  const [z, x, y] = m.slice(1).map(Number);
  if (z > 16) return false;
  if (z < 8) return true;
  return (
    x >= lng2tile(BBOX.west, z) &&
    x <= lng2tile(BBOX.east, z) &&
    y >= lat2tile(BBOX.north, z) &&
    y <= lat2tile(BBOX.south, z)
  );
}

function plain(status, text, extra = {}) {
  return withSecurityHeaders(
    new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...extra } })
  );
}

export async function handleMapTileRoutes(request, env, pathname, ctx) {
  if (request.method !== 'GET') return plain(405, 'Method not allowed');
  if (!env.MAPTILER_KEY) return plain(503, 'Map key not configured');

  // Block hotlinking from other sites (browsers always send Sec-Fetch-Site).
  // The Android app (Capacitor, origin https://localhost) is cross-site but listed in ALLOWED_ORIGINS.
  const cors = getCorsHeaders(request, env);
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none' && !cors['Access-Control-Allow-Origin']) {
    return plain(403, 'Forbidden');
  }
  const withCors = (res) => {
    if (!cors['Access-Control-Allow-Origin']) return res;
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  };

  const path = pathname.slice('/api/map/'.length);
  if (path.includes('..') || !ALLOWED_PREFIXES.some((p) => path.startsWith(p))) {
    return plain(404, 'Not found');
  }
  if (!tileInsideRegion(path)) return plain(204, '');

  const url = new URL(request.url);
  const cacheKey = new Request(`${url.origin}/api/map/${path}`, { method: 'GET' });
  const cache = caches.default;
  const hit = await cache.match(cacheKey);
  if (hit) return withCors(hit);

  // Cache miss: this is the only path that costs MapTiler quota.
  const ip = getClientIp(request);
  const perIp = await checkRateLimit(env.DB, 'maptiler_ip', ip, PER_IP_MISSES, PER_IP_WINDOW_SEC);
  if (!perIp.allowed) return plain(429, 'Too many map requests', { 'Retry-After': String(perIp.retryAfterSec) });
  const global = await checkRateLimit(env.DB, 'maptiler_global', 'all', GLOBAL_DAILY_MISSES, 86400);
  if (!global.allowed) return plain(429, 'Map quota reached for today', { 'Retry-After': String(global.retryAfterSec) });

  const upstreamUrl = `${UPSTREAM}${path}?key=${encodeURIComponent(env.MAPTILER_KEY)}`;
  const upstream = await fetch(upstreamUrl, { cf: { cacheTtl: TTL_LONG, cacheEverything: true } });
  if (!upstream.ok) return plain(upstream.status === 404 ? 404 : 502, 'Upstream map error');

  const isJson = path.endsWith('.json');
  const headers = new Headers();
  headers.set('Content-Type', upstream.headers.get('Content-Type') || (isJson ? 'application/json' : 'application/octet-stream'));
  headers.set('Cache-Control', `public, max-age=${isJson ? TTL_JSON : TTL_LONG}`);

  let body;
  if (isJson) {
    // Point every MapTiler URL back at this proxy and drop the key.
    const text = (await upstream.text())
      .replaceAll(UPSTREAM, `${url.origin}/api/map/`)
      .replace(/([?&])key=[A-Za-z0-9]+&?/g, (_m, sep) => (sep === '?' ? '?' : '&'))
      .replace(/[?&](?=")/g, '');
    body = text;
  } else {
    body = await upstream.arrayBuffer();
  }

  const response = withSecurityHeaders(new Response(body, { status: 200, headers }));
  const store = cache.put(cacheKey, response.clone());
  if (ctx?.waitUntil) ctx.waitUntil(store);
  else await store;
  return withCors(response);
}
