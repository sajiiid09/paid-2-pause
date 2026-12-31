import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { calculateTransportBreakdown, haversineKm } from '@shared/pricingEngine.js';
import { publicDescription } from '@shared/publicDescription.js';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import { getApproximateLocation, setStatusBar } from '../native.js';
import { translator } from './strings.js';

const PREFIX = 'p2papp_';
const ROAD_FACTOR = 1.32;

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app still works for this session */
  }
}
function useStored(key, initial) {
  const [value, setValue] = useState(() => read(key, initial));
  useEffect(() => write(key, value), [key, value]);
  return [value, setValue];
}

const DEFAULT_PREFS = {
  onboarded: false,
  theme: 'auto',
  textSize: 'normal',
  budget: 500, // null means no limit
  group: 2,
  transport: 'rickshaw',
  interests: [],
  locationOn: false,
  ai: 'ask', // ask | on | off
  aiLength: 'short',
};

function installId() {
  let id = read('install', '');
  if (!id) {
    id = crypto.randomUUID();
    write('install', id);
  }
  return id;
}
/** API call that carries the anonymous install id (reviews, reports, fair-use limits). */
export const appFetch = (path, options = {}) =>
  apiFetch(path, { ...options, headers: { ...options.headers, 'X-Install-Id': installId() } });

// The app never shows Google photos or ratings, so they are dropped as soon as data arrives.
export function cleanVenue(v) {
  const { cover_image_url, google_rating, google_reviews, google_price_range, ...rest } = v;
  if (rest.nearby_attractions) rest.nearby_attractions = rest.nearby_attractions.map(cleanVenue);
  rest.description = publicDescription(rest.description);
  delete rest.affordable_alternatives;
  delete rest.media;
  return rest;
}

const Store = createContext(null);
export const useStore = () => useContext(Store);

export function StoreProvider({ children }) {
  const { lang, setLang, meta: liveMeta } = useApp();
  const [prefs, setPrefsState] = useStored('prefs', DEFAULT_PREFS);
  const setPrefs = useCallback((patch) => setPrefsState((p) => ({ ...DEFAULT_PREFS, ...p, ...patch })), [setPrefsState]);
  const [home, setHome] = useStored('home', null); // chosen area or campus
  const [gps, setGps] = useState(null); // kept in memory only
  const [savedIds, setSavedIds] = useStored('saved', []);
  const [plans, setPlans] = useStored('plans', []);
  const [draft, setDraft] = useStored('draft', { stops: [], returnTrip: true });
  const [chats, setChats] = useStored('chats', []);
  const [blocked, setBlocked] = useStored('blocked', []);
  const [venues, setVenues] = useStored('venues', []);
  const [metaCache, setMetaCache] = useStored('meta', null);
  const [status, setStatus] = useState('loading'); // loading | ready | offline | error
  const [toast, setToast] = useState('');
  const toastTimer = useRef(0);

  const t = useMemo(() => translator(lang), [lang]);
  const notify = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(() => {
    if (liveMeta.areas.length) setMetaCache({ areas: liveMeta.areas, campuses: liveMeta.campuses });
  }, [liveMeta, setMetaCache]);

  const hasCache = useRef(venues.length > 0);
  const refresh = useCallback(async () => {
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    try {
      const [list, meta] = await Promise.all([appFetch('/api/public/venues?limit=200'), appFetch('/api/public/meta')]);
      setVenues(list.items.map(cleanVenue));
      setMetaCache({ areas: meta.areas, campuses: meta.campuses });
      hasCache.current = true;
      setStatus('ready');
    } catch {
      setStatus(hasCache.current ? 'offline' : 'error');
    }
  }, [setVenues, setMetaCache]);
  useEffect(() => {
    refresh();
    window.addEventListener('online', refresh);
    return () => window.removeEventListener('online', refresh);
  }, [refresh]);

  // Theme and text size
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = prefs.theme === 'dark' || (prefs.theme === 'auto' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      setStatusBar(dark);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [prefs.theme]);
  useEffect(() => {
    document.documentElement.dataset.text = prefs.textSize;
  }, [prefs.textSize]);

  const locate = useCallback(async () => {
    const pos = await getApproximateLocation();
    // Name the closest known area, so the guide can be told an area instead of a position.
    const nearest = (metaCache?.areas || [])
      .map((a) => ({ name: a.name, km: haversineKm(pos.lat, pos.lng, a.center_lat, a.center_lng) }))
      .sort((a, b) => a.km - b.km)[0];
    setGps({ type: 'gps', ...pos, label: nearest && nearest.km < 6 ? nearest.name : '' });
    setPrefs({ locationOn: true });
  }, [metaCache, setPrefs]);

  const start = (prefs.locationOn && gps) || home;

  /** Adds distance, transport and total cost per person to a venue. */
  const price = useCallback(
    (v, opts = {}) => {
      const from = opts.from === undefined ? start : opts.from;
      const km = from && v.latitude !== null ? haversineKm(from.lat, from.lng, v.latitude, v.longitude) : null;
      const spend = v.is_genuinely_free ? 0 : v.effective_budget_bdt;
      const ride =
        km === null
          ? null
          : calculateTransportBreakdown({
              modeId: opts.transport || prefs.transport,
              distanceKm: km * ROAD_FACTOR,
              groupSize: opts.group || prefs.group,
              roundTrip: true,
            }).perPersonCostBdt;
      return { ...v, km, spend, ride, total: spend === null || spend === undefined ? null : spend + (ride || 0) };
    },
    [start, prefs.transport, prefs.group]
  );
  const priced = useMemo(() => venues.map((v) => price(v)), [venues, price]);

  const toggleSaved = useCallback(
    (id) => setSavedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids])),
    [setSavedIds]
  );
  const addStop = useCallback(
    (venueId) => {
      if (draft.stops.length >= 5) return notify(t('fiveMax'));
      setDraft((d) => ({ ...d, stops: [...d.stops, { key: crypto.randomUUID(), venueId, own: '' }] }));
      return notify(t('added'));
    },
    [draft.stops.length, setDraft, notify, t]
  );

  const clearAll = useCallback(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
    localStorage.removeItem('p2p_lang');
    sessionStorage.clear();
    window.location.replace('/?app=1');
  }, []);

  const value = {
    lang, setLang, t, prefs, setPrefs, home, setHome, gps, setGps, start, locate, savedIds, toggleSaved, plans, setPlans, draft, setDraft,
    addStop, chats, setChats, blocked, setBlocked, venues: priced, price, areas: metaCache?.areas || [], campuses: metaCache?.campuses || [],
    status, refresh, toast, notify, clearAll,
  };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}

/** Shared filter used by Home and Map, so both always agree on what fits. */
export function filterVenues(venues, f) {
  const words = (f.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const out = venues.filter((v) => {
    if (f.cat && f.cat !== 'all' && v.category !== f.cat) return false;
    if (f.free && !v.is_genuinely_free) return false;
    if (f.setting && f.setting !== 'all' && v.indoor_outdoor !== f.setting && v.indoor_outdoor !== 'both') return false;
    if (f.budget !== null && f.budget !== undefined && !(v.total !== null && v.total <= f.budget)) return false;
    if (f.maxKm && v.km !== null && v.km > f.maxKm) return false;
    if (words.length) {
      const hay = `${v.name} ${v.area} ${f.areaBn?.(v.area) || ''} ${v.subcategory} ${v.category} ${v.address} ${v.description}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const near = (v) => (v.km === null ? 5 : v.km);
  const best = (v) =>
    v.curated_score - near(v) * 4 + (v.price_status === 'ESTIMATED' ? 0 : 8) + (f.interests?.includes(v.category) ? 12 : 0);
  const by = {
    cheap: (a, b) => (a.total ?? Infinity) - (b.total ?? Infinity) || best(b) - best(a),
    near: (a, b) => (a.km ?? Infinity) - (b.km ?? Infinity),
    best: (a, b) => best(b) - best(a),
  };
  return out.sort(by[f.sort] || by.best);
}
