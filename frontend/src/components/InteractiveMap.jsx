import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useApp } from '../context/AppContext.jsx';
import { formatTaka, translateArea, translateCategory } from '../i18n/translations.js';

// Basemap comes through the Worker's cached MapTiler proxy (key stays server-side).
const MAP_ORIGIN = import.meta.env.VITE_API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
const STYLE_URL = `${MAP_ORIGIN}/api/map/maps/streets-v2/style.json`;
const DHAKA_CENTER = [90.4074, 23.7806];
const DHAKA_BOUNDS = [
  [90.05, 23.55],
  [90.75, 24.05],
];

// Illustrated "toy map" palette applied on top of MapTiler Streets (by layer id + source-layer).
const TOY = {
  paper: '#f6eed6',
  residential: '#f3e7c8',
  industrial: '#efe2c2',
  green: '#93d68c',
  greenDeep: '#7cc97a',
  water: '#7fcff4',
  navy: '#24315f',
  casing: '#fff6dc',
  ink: '#1e2a5a',
};
const PAINT_OVERRIDES = [
  ['Background', 'background-color', TOY.paper],
  ['Residential', 'fill-color', TOY.residential],
  ['Industrial', 'fill-color', TOY.industrial],
  ['Crop', 'fill-color', '#e9e3b8'],
  ['Grass', 'fill-color', TOY.green],
  ['Meadow', 'fill-color', TOY.green],
  ['Scrub', 'fill-color', TOY.green],
  ['Wood', 'fill-color', TOY.greenDeep],
  ['Forest', 'fill-color', TOY.greenDeep],
  ['Cemetery', 'fill-color', '#a9dba0'],
  ['Stadium', 'fill-color', '#a9e0a1'],
  ['School', 'fill-color', '#fde3a7'],
  ['Hospital', 'fill-color', '#ffd6e4'],
  ['Airport zone', 'fill-color', '#e7e0cf'],
  ['Water', 'fill-color', TOY.water],
  ['Water intermittent', 'fill-color', '#a8def7'],
  ['River', 'line-color', TOY.water],
  ['Highway', 'line-color', TOY.navy],
  ['Highway outline', 'line-color', TOY.casing],
  ['Major road', 'line-color', TOY.navy],
  ['Major road outline', 'line-color', TOY.casing],
  ['Bridge outline', 'line-color', TOY.casing],
  ['Minor road', 'line-color', ['match', ['get', 'class'], 'secondary', '#3b4c84', 'tertiary', '#6f80b8', '#ffffff']],
  ['Minor road outline', 'line-color', ['match', ['get', 'class'], ['secondary', 'tertiary'], TOY.casing, '#e2d6b6']],
  ['Building', 'fill-color', ['match', ['%', ['to-number', ['coalesce', ['id'], 0], 0], 4], 0, '#ff9ec4', 1, '#ffd966', 2, '#9cc9ff', '#fff1d0']],
  ['Building', 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 13, 0.35, 15, 0.9]],
  ['Building', 'fill-outline-color', TOY.ink],
];
const HIDDEN_LAYERS = [
  'Building 3D', 'Housenumber', 'Oneway', 'Healthcare', 'Public', 'Transport', 'Highway junction',
  'Shopping', 'Food', 'Education', 'Sport', 'Culture', 'Station',
];

// Shared category look: sticker colour + white glyph (24×24, even-odd).
export const CATEGORY_META = {
  food: {
    color: '#ff2e88',
    glyph: 'M7 3v7a2 2 0 0 0 2 2v9h1.6v-9a2 2 0 0 0 2-2V3h-1.3v6h-1V3H9v6H8V3H7Zm9.5 0c-1.6 0-2.8 2.3-2.8 5.2 0 2 .8 3.4 1.9 3.9V21h1.7V3Z',
  },
  cafe: {
    color: '#ff7a3d',
    glyph: 'M3.5 7.5h13v4.2A6.3 6.3 0 0 1 10.2 18h-.4a6.3 6.3 0 0 1-6.3-6.3V7.5Zm13 1.2h1.3a3.2 3.2 0 1 1 0 6.4h-1.9c.3-.6.5-1.2.6-1.9h1.3a1.3 1.3 0 0 0 0-2.6h-1.3V8.7ZM3 19.4h14V21H3v-1.6ZM8 2.5h1.6v3.4H8V2.5Zm3.4 0H13v3.4h-1.6V2.5Z',
  },
  outdoor: {
    color: '#2f9e4f',
    glyph: 'M12 2a5.5 5.5 0 0 0-5.3 7A4.9 4.9 0 0 0 8 18.6h3.1V22h1.8v-3.4H16A4.9 4.9 0 0 0 17.3 9 5.5 5.5 0 0 0 12 2Z',
  },
  gaming: {
    color: '#7b5cff',
    glyph: 'M7 8h10a4 4 0 0 1 4 4l-.6 4.2a2.2 2.2 0 0 1-3.8 1.1L14.8 15H9.2l-1.8 2.3a2.2 2.2 0 0 1-3.8-1.1L3 12a4 4 0 0 1 4-4Zm0 2.6v1.2H5.8v1.4H7v1.2h1.4v-1.2h1.2v-1.4H8.4v-1.2H7Zm8.6.4a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm1.8 1.9a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z',
  },
  sports: {
    color: '#1f8fd1',
    glyph: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2.2 2.4 1.7-.9 2.8h-3l-.9-2.8L12 5.2Zm-5.3 3.4 1.5.4 1 3-1.8 2.4-1.6-.1a7 7 0 0 1 .9-5.7Zm10.6 0a7 7 0 0 1 .9 5.7l-1.6.1-1.8-2.4 1-3 1.5-.4ZM10.2 13h3.6l1.6 2.2-.8 2.6a7 7 0 0 1-5.2 0l-.8-2.6 1.6-2.2Z',
  },
  creative: {
    color: '#ef8a00',
    glyph: 'M12 3a9 9 0 0 0 0 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.9.7-1.6 1.6-1.6h1.9A4.7 4.7 0 0 0 21 11c0-4.4-4-8-9-8Zm-5 9a1.4 1.4 0 1 1 0-2.8A1.4 1.4 0 0 1 7 12Zm2.6-3.6a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm4.8 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm2.6 3.6a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Z',
  },
};

/** Category key for icon/colour: cafés get a cup instead of cutlery. */
export function categoryKey(v) {
  if (v?.category === 'food' && /caf|coffee|tea|dessert|bakery|juice/i.test(String(v.subcategory || v.name || ''))) return 'cafe';
  return CATEGORY_META[v?.category] ? v.category : 'food';
}

export function categoryIconSvg(key, fill = '#fff') {
  const m = CATEGORY_META[key] || CATEGORY_META.food;
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.glyph}" fill="${fill}" fill-rule="evenodd"/></svg>`;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Short price label for a map pill, or null when the venue has no usable price yet. */
export function venuePriceLabel(v, lang) {
  if (v.is_genuinely_free && v.price_status === 'FREE') return lang === 'bn' ? 'ফ্রি' : 'Free';
  const n = v.computed_min_spend_bdt ?? v.indicative_min_bdt;
  if (n === null || n === undefined || n === '') return null;
  return formatTaka(Number(n), lang);
}

function buildMarkerEl(v, lang) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'p2p-marker';
  const key = categoryKey(v);
  const price = venuePriceLabel(v, lang);
  el.setAttribute('aria-label', price ? `${v.name}, ${price}` : v.name);
  el.style.setProperty('--mk', CATEGORY_META[key].color);
  if (v.is_genuinely_free) el.classList.add('is-free');
  el.innerHTML = `<span class="p2p-mk-badge">${categoryIconSvg(key)}</span>${
    price ? `<span class="p2p-mk-tag font-taka">${esc(price)}</span>` : ''
  }`;
  return { el, hasPrice: Boolean(price) };
}

function popupHtml(v, lang, t) {
  const price = venuePriceLabel(v, lang);
  const img = v.cover_image_url
    ? `<img class="p2p-pop-img" src="${esc(v.cover_image_url)}" alt="${esc(v.name)}" referrerpolicy="no-referrer" loading="lazy" />`
    : '';
  const rating = v.google_rating
    ? `<div class="p2p-pop-rating"><span>★</span> ${esc(Number(v.google_rating).toFixed(1))}${v.google_reviews ? ` <em>(${esc(v.google_reviews)})</em>` : ''}</div>`
    : '';
  const priceRow = price
    ? `<div class="p2p-pop-price"><strong class="font-taka">${esc(price)}</strong>${v.is_genuinely_free ? '' : ` <span>/ ${lang === 'bn' ? 'জন' : 'person'}</span>`}</div>`
    : '';
  return `
    <a class="p2p-pop" href="/venues/${encodeURIComponent(v.slug)}">
      ${img}
      <div class="p2p-pop-body">
        ${rating}
        <div class="p2p-pop-meta">${esc(translateCategory(v.category, lang))} · ${esc(translateArea(v.area, lang))}</div>
        <div class="p2p-pop-name">${esc(v.name)}</div>
        ${priceRow}
        <div class="p2p-pop-link">${esc(t.details)} →</div>
      </div>
    </a>`;
}

function applyLabelLanguage(map, lang) {
  const field =
    lang === 'bn'
      ? ['coalesce', ['get', 'name:bn'], ['get', 'name'], ['get', 'name:en']]
      : ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  for (const layer of map.getStyle().layers) {
    if (layer.type !== 'symbol' || !layer.layout?.['text-field']) continue;
    if (/shield|Housenumber/i.test(layer.id)) continue;
    try {
      map.setLayoutProperty(layer.id, 'text-field', field);
    } catch {
      /* ignore */
    }
  }
}

// Greedy screen-space declutter: higher-priority markers keep their full pill/pin,
// colliding ones collapse to a small dot until the user zooms in.
function declutter(map, markers, selectedId) {
  const entries = [...markers.values()];
  entries.sort((a, b) => {
    if (a.venue.venue_id === selectedId) return -1;
    if (b.venue.venue_id === selectedId) return 1;
    if (a.hasPrice !== b.hasPrice) return a.hasPrice ? -1 : 1;
    return (Number(b.venue.google_reviews) || 0) - (Number(a.venue.google_reviews) || 0);
  });
  const placed = [];
  for (const e of entries) {
    const p = map.project(e.marker.getLngLat());
    const box = { x1: p.x - 19, x2: p.x + (e.hasPrice ? 72 : 19), y1: p.y - 19, y2: p.y + 19 };
    const hit = placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1);
    e.el.classList.toggle('is-mini', hit);
    if (!hit) placed.push(box);
  }
}

// Little cartoon trees, drawn once into a repeating fill-pattern for parks & woods.
function makeTreePattern() {
  const size = 168; // 84 css px at pixelRatio 2 — sparse, scattered, not a grid
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const tree = (x, y, r, crown) => {
    g.fillStyle = 'rgba(30, 42, 90, 0.18)';
    g.beginPath();
    g.ellipse(x + 2, y + r + 7, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7a4b2a';
    g.fillRect(x - 2.5, y + r * 0.4, 5, r * 0.95);
    g.fillStyle = crown;
    g.strokeStyle = '#1e2a5a';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.35)';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.35, r * 0.32, 0, Math.PI * 2);
    g.fill();
  };
  tree(30, 34, 13, '#2f8f45');
  tree(118, 22, 10, '#3fa457');
  tree(84, 92, 14, '#2f8f45');
  tree(140, 128, 9, '#4cae5c');
  tree(36, 136, 11, '#3fa457');
  return { width: size, height: size, data: new Uint8Array(g.getImageData(0, 0, size, size).data.buffer) };
}

function safe(fn) {
  try {
    fn();
  } catch {
    /* layer/source missing in a future style version: ignore */
  }
}

function applyToyStyle(map) {
  const style = map.getStyle();
  const ids = new Set(style.layers.map((l) => l.id));
  for (const [id, prop, value] of PAINT_OVERRIDES) {
    if (ids.has(id)) safe(() => map.setPaintProperty(id, prop, value));
  }
  for (const id of HIDDEN_LAYERS) {
    if (ids.has(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  // Wider, rounder roads with a cream casing → "toy track" look.
  for (const id of ['Major road outline', 'Highway outline']) {
    if (ids.has(id)) safe(() => map.setPaintProperty(id, 'line-gap-width', 0));
  }

  const src = Object.keys(style.sources).find((k) => style.sources[k].type === 'vector') || 'maptiler_planet';
  const beforeBuilding = ids.has('Building') ? 'Building' : undefined;
  const firstSymbol = style.layers.find((l) => l.type === 'symbol')?.id;

  safe(() => {
    if (!map.hasImage('toy-trees')) map.addImage('toy-trees', makeTreePattern(), { pixelRatio: 2 });
  });
  // Under rivers/lakes so trees never sit on water.
  const insertAfterWater = ['River tunnel', 'River', 'Water intermittent', 'Water'].find((id) => ids.has(id)) || beforeBuilding;
  safe(() =>
    map.addLayer(
      {
        id: 'toy-park',
        type: 'fill',
        source: src,
        'source-layer': 'landuse',
        filter: ['in', 'class', 'park', 'garden', 'recreation_ground'],
        paint: { 'fill-color': TOY.green, 'fill-outline-color': '#5fb35d' },
      },
      insertAfterWater
    )
  );
  const treeLayer = (id, sourceLayer, filter) => ({
    id,
    type: 'fill',
    source: src,
    'source-layer': sourceLayer,
    minzoom: 13,
    ...(filter ? { filter } : {}),
    paint: { 'fill-pattern': 'toy-trees', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 0.95] },
  });
  safe(() => map.addLayer(treeLayer('toy-park-trees', 'landuse', ['in', 'class', 'park', 'garden', 'recreation_ground']), insertAfterWater));
  safe(() => map.addLayer(treeLayer('toy-wood-trees', 'landcover', ['in', 'class', 'wood', 'forest', 'grass']), insertAfterWater));
  // The base style hands buildings to a (hidden) 3D layer above z15: keep the flat, coloured ones all the way in.
  if (ids.has('Building')) safe(() => map.setLayerZoomRange('Building', 13, 24));

  // White centre dashes on major roads.
  safe(() =>
    map.addLayer(
      {
        id: 'toy-road-dash',
        type: 'line',
        source: src,
        'source-layer': 'transportation',
        minzoom: 13,
        filter: ['all', ['!=', 'brunnel', 'tunnel'], ['in', 'class', 'motorway', 'trunk', 'primary']],
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 16, 1.4, 18, 2.2],
          'line-dasharray': [3, 3],
          'line-opacity': 0.9,
        },
      },
      beforeBuilding
    )
  );
  // Ink outlines on buildings when zoomed in.
  safe(() =>
    map.addLayer(
      {
        id: 'toy-building-outline',
        type: 'line',
        source: src,
        'source-layer': 'building',
        minzoom: 15,
        paint: { 'line-color': TOY.ink, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.4, 18, 1.2], 'line-opacity': 0.75 },
      },
      firstSymbol
    )
  );

  // Labels: navy ink with a warm paper halo.
  for (const layer of style.layers) {
    if (layer.type !== 'symbol' || !layer.layout?.['text-field']) continue;
    if (/shield/i.test(layer.id)) continue;
    const park = layer.id === 'Park';
    safe(() => map.setPaintProperty(layer.id, 'text-color', park ? '#1f6b33' : TOY.ink));
    safe(() => map.setPaintProperty(layer.id, 'text-halo-color', '#fffaf0'));
    safe(() => map.setPaintProperty(layer.id, 'text-halo-width', 1.6));
  }
}

export default function InteractiveMap({
  venues = [],
  origin = null,
  height = '420px',
  selectedVenueId = null,
  hideLegendBar = false,
  showPopup = true,
  rounded = true,
  onSelectVenue = null,
  onPickCoordinates = null,
  onBoundsChange = null,
  fitToVenues = true,
}) {
  const { lang, t } = useApp();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const originMarkerRef = useRef(null);
  const popupRef = useRef(null);
  const callbacksRef = useRef({});
  callbacksRef.current = { onSelectVenue, onPickCoordinates, onBoundsChange, showPopup };
  const langRef = useRef(lang);
  langRef.current = lang;
  const selectedRef = useRef(selectedVenueId);
  selectedRef.current = selectedVenueId;

  useEffect(() => {
    const map = mapRef.current;
    if (map && map.isStyleLoaded()) applyLabelLanguage(map, lang);
  }, [lang]);

  const validVenues = venues.filter(
    (v) =>
      v.latitude !== null &&
      v.longitude !== null &&
      v.latitude !== '' &&
      Number.isFinite(Number(v.latitude)) &&
      Number.isFinite(Number(v.longitude))
  );
  const venueKey = validVenues.map((v) => v.venue_id).join(',');

  // Create the map once
  useEffect(() => {
    if (!containerRef.current) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: DHAKA_CENTER,
      zoom: 12,
      minZoom: 10,
      maxZoom: 18,
      maxBounds: DHAKA_BOUNDS,
      attributionControl: { compact: true },
      // Proxy JSON embeds the Worker's public origin; always load map assets from the origin we run on.
      transformRequest: (url) => {
        const i = url.indexOf('/api/map/');
        if (i > 0) return { url: `${MAP_ORIGIN}${url.slice(i)}` };
        return { url };
      },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('style.load', () => {
      applyToyStyle(map);
      applyLabelLanguage(map, langRef.current);
    });
    map.on('moveend', () => declutter(map, markersRef.current, selectedRef.current));
    map.on('click', (e) => {
      const pick = callbacksRef.current.onPickCoordinates;
      if (pick) pick({ lat: Number(e.lngLat.lat.toFixed(5)), lng: Number(e.lngLat.lng.toFixed(5)) });
    });
    map.on('moveend', () => {
      const cb = callbacksRef.current.onBoundsChange;
      if (cb) {
        const b = map.getBounds();
        cb({ west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() });
      }
    });
    popupRef.current = new maplibregl.Popup({
      closeButton: false,
      offset: 22,
      maxWidth: '280px',
      className: 'p2p-popup',
    });
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Venue markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();
    popupRef.current?.remove();

    const bounds = new maplibregl.LngLatBounds();
    validVenues.forEach((v) => {
      const lngLat = [Number(v.longitude), Number(v.latitude)];
      const { el, hasPrice } = buildMarkerEl(v, lang);
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(lngLat)
        .addTo(map);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        callbacksRef.current.onSelectVenue?.(v);
        if (callbacksRef.current.showPopup) popupRef.current.setLngLat(lngLat).setHTML(popupHtml(v, lang, t)).addTo(map);
      });
      markersRef.current.set(v.venue_id, { marker, el, venue: v, hasPrice });
      bounds.extend(lngLat);
    });
    if (origin && Number.isFinite(Number(origin.lat))) bounds.extend([Number(origin.lng), Number(origin.lat)]);

    if (fitToVenues && !bounds.isEmpty()) {
      const fit = () => {
        if (validVenues.length === 1) map.jumpTo({ center: bounds.getCenter(), zoom: 15 });
        else map.fitBounds(bounds, { padding: 60, maxZoom: 14.5, duration: 0 });
        declutter(map, markersRef.current, selectedRef.current);
      };
      if (map.loaded()) fit();
      else map.once('load', fit);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueKey, lang]);

  // Origin marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    originMarkerRef.current?.remove();
    originMarkerRef.current = null;
    if (origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng))) {
      const el = document.createElement('div');
      el.className = 'p2p-origin';
      el.title = origin.label || '';
      originMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([Number(origin.lng), Number(origin.lat)])
        .addTo(map);
    }
  }, [origin?.lat, origin?.lng]);

  // Selection highlight + focus
  useEffect(() => {
    const map = mapRef.current;
    markersRef.current.forEach(({ el }, id) => {
      el.classList.toggle('is-selected', id === selectedVenueId);
    });
    if (map) declutter(map, markersRef.current, selectedVenueId);
    if (!map || !selectedVenueId) return;
    const entry = markersRef.current.get(selectedVenueId);
    if (!entry) return;
    entry.el.parentElement?.appendChild(entry.el); // bring to front
    const lngLat = entry.marker.getLngLat();
    map.easeTo({ center: lngLat, zoom: Math.max(map.getZoom(), 14), duration: 450 });
    if (showPopup) popupRef.current.setLngLat(lngLat).setHTML(popupHtml(entry.venue, lang, t)).addTo(map);
  }, [selectedVenueId]);

  return (
    <div
      className={`relative overflow-hidden ${rounded ? 'rounded-2xl' : ''}`}
      style={{ height, width: '100%', border: rounded ? '1px solid var(--color-rule)' : 'none' }}
    >
      <div className="relative" style={{ height: hideLegendBar ? '100%' : 'calc(100% - 34px)', width: '100%' }}>
        <div ref={containerRef} className="p2p-toymap" style={{ position: 'absolute', inset: 0 }} />
        <div className="p2p-spray" style={{ left: -90, bottom: -90 }} aria-hidden="true" />
        <div className="p2p-spray is-sun" style={{ right: -100, top: -100 }} aria-hidden="true" />
      </div>
      {!hideLegendBar ? (
        <div
          className="flex flex-wrap items-center gap-4 px-3 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--color-paper-3)', color: 'var(--color-ink-2)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex items-center">
              <span className="p2p-legend-pin" />
              <span className="p2p-legend-pill font-taka">৳</span>
            </span>
            <span>{lang === 'bn' ? 'দাম জানা' : 'Price known'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="p2p-legend-pin" />
            <span>{lang === 'bn' ? 'দাম যাচাই বাকি' : 'Price pending'}</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
