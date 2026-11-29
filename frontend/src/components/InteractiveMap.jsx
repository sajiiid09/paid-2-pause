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

// Clean "green parks, yellow roads" palette applied on top of MapTiler Streets.
const PAINT_OVERRIDES = [
  ['Background', 'background-color', '#f6f4ef'],
  ['Residential', 'fill-color', '#f1eee8'],
  ['Industrial', 'fill-color', '#eeece6'],
  ['Grass', 'fill-color', '#cfe8b9'],
  ['Meadow', 'fill-color', '#d5ebc1'],
  ['Scrub', 'fill-color', '#cde6b6'],
  ['Wood', 'fill-color', '#bfe0a6'],
  ['Forest', 'fill-color', '#b8dc9e'],
  ['Cemetery', 'fill-color', '#d6e9c8'],
  ['Stadium', 'fill-color', '#d3eac2'],
  ['Water', 'fill-color', '#aad7f2'],
  ['River', 'line-color', '#aad7f2'],
  ['Building', 'fill-color', '#ebe7df'],
  ['Highway', 'line-color', '#f8cf4f'],
  ['Highway outline', 'line-color', '#e4ad2b'],
  ['Major road', 'line-color', '#fde58c'],
  ['Major road outline', 'line-color', '#ecc867'],
  ['Minor road', 'line-color', '#ffffff'],
  ['Minor road outline', 'line-color', '#e3ded4'],
];
const HIDDEN_LAYERS = ['Building 3D', 'Housenumber', 'Oneway', 'Healthcare', 'Public', 'Transport', 'Highway junction'];

const CATEGORY_GLYPH = {
  food: 'M7 3v7a2 2 0 0 0 2 2v9h1.6v-9a2 2 0 0 0 2-2V3h-1.3v6h-1V3H9v6H8V3H7Zm9.5 0c-1.6 0-2.8 2.3-2.8 5.2 0 2 .8 3.4 1.9 3.9V21h1.7V3Z',
  gaming: 'M7 8h10a4 4 0 0 1 4 4l-.6 4.2a2.2 2.2 0 0 1-3.8 1.1L14.8 15H9.2l-1.8 2.3a2.2 2.2 0 0 1-3.8-1.1L3 12a4 4 0 0 1 4-4Zm0 2.6v1.2H5.8v1.4H7v1.2h1.4v-1.2h1.2v-1.4H8.4v-1.2H7Zm8.6.4a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm1.8 1.9a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z',
  sports: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2.2 2.4 1.7-.9 2.8h-3l-.9-2.8L12 5.2Zm-5.3 3.4 1.5.4 1 3-1.8 2.4-1.6-.1a7 7 0 0 1 .9-5.7Zm10.6 0a7 7 0 0 1 .9 5.7l-1.6.1-1.8-2.4 1-3 1.5-.4ZM10.2 13h3.6l1.6 2.2-.8 2.6a7 7 0 0 1-5.2 0l-.8-2.6 1.6-2.2Z',
  creative: 'M12 3a9 9 0 0 0 0 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.9.7-1.6 1.6-1.6h1.9A4.7 4.7 0 0 0 21 11c0-4.4-4-8-9-8Zm-5 9a1.4 1.4 0 1 1 0-2.8A1.4 1.4 0 0 1 7 12Zm2.6-3.6a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm4.8 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm2.6 3.6a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Z',
  outdoor: 'M12 2 6 11h3l-4 6h6v4h2v-4h6l-4-6h3l-6-9Z',
};
const CATEGORY_COLOR = {
  food: ['#ff7a59', '#e2462a'],
  gaming: ['#8b7bff', '#5b43e6'],
  sports: ['#34c3a0', '#14936f'],
  creative: ['#ff6fae', '#d9327b'],
  outdoor: ['#4cbf5a', '#24903a'],
};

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

function pinSvg(category, id) {
  const [c1, c2] = CATEGORY_COLOR[category] || CATEGORY_COLOR.food;
  const glyph = CATEGORY_GLYPH[category] || CATEGORY_GLYPH.food;
  return `
  <svg width="38" height="50" viewBox="0 0 38 50" aria-hidden="true">
    <defs>
      <radialGradient id="g-${id}" cx="35%" cy="28%" r="75%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </radialGradient>
      <linearGradient id="s-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff" stop-opacity=".55"/>
        <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <ellipse cx="19" cy="46.5" rx="7.5" ry="2.6" fill="#1b2430" opacity=".22"/>
    <path d="M19 45.5C19 45.5 4 29.6 4 18.5a15 15 0 1 1 30 0C34 29.6 19 45.5 19 45.5Z" fill="url(#g-${id})" stroke="#fff" stroke-width="2.2"/>
    <ellipse cx="15" cy="11" rx="8" ry="5" fill="url(#s-${id})"/>
    <circle cx="19" cy="18.5" r="10" fill="#fff"/>
    <g transform="translate(11.8 11.3) scale(.6)"><path d="${glyph}" fill="${c2}"/></g>
  </svg>`;
}

function buildMarkerEl(v, lang) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'p2p-marker';
  el.setAttribute('aria-label', v.name);
  const price = venuePriceLabel(v, lang);
  if (price) {
    el.classList.add('p2p-marker-price');
    if (v.is_genuinely_free) el.classList.add('is-free');
    el.innerHTML = `<span class="font-taka">${esc(price)}</span>`;
  } else {
    el.classList.add('p2p-marker-pin');
    el.innerHTML = pinSvg(v.category, String(v.venue_id).replace(/\W/g, ''));
  }
  return { el, hasPrice: Boolean(price) };
}

function popupHtml(v, lang, t) {
  const price = venuePriceLabel(v, lang);
  const img = v.cover_image_url
    ? `<div class="p2p-pop-img" style="background-image:url('${esc(v.cover_image_url)}')"></div>`
    : '';
  const rating = v.google_rating
    ? `<div class="p2p-pop-rating"><span>★</span> ${esc(Number(v.google_rating).toFixed(1))}${v.google_reviews ? ` <em>(${esc(v.google_reviews)})</em>` : ''}</div>`
    : '';
  const priceRow = price
    ? `<div class="p2p-pop-price"><strong class="font-taka">${esc(price)}</strong>${v.is_genuinely_free ? '' : ` <span>/ ${lang === 'bn' ? 'জন' : 'person'}</span>`}</div>`
    : `<div class="p2p-pop-price"><span>${lang === 'bn' ? 'দাম যাচাই হয়নি' : 'Price not verified yet'}</span></div>`;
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
    const w = e.hasPrice ? 64 : 34;
    const h = e.hasPrice ? 28 : 46;
    const box = e.hasPrice
      ? { x1: p.x - w / 2, x2: p.x + w / 2, y1: p.y - h / 2, y2: p.y + h / 2 }
      : { x1: p.x - w / 2, x2: p.x + w / 2, y1: p.y - h, y2: p.y };
    const hit = placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1);
    e.el.classList.toggle('is-mini', hit);
    if (!hit) placed.push(box);
  }
}

function applyCleanStyle(map) {
  const style = map.getStyle();
  const ids = new Set(style.layers.map((l) => l.id));
  for (const [id, prop, value] of PAINT_OVERRIDES) {
    if (ids.has(id)) {
      try {
        map.setPaintProperty(id, prop, value);
      } catch {
        /* layer type mismatch on future style versions: ignore */
      }
    }
  }
  for (const id of HIDDEN_LAYERS) {
    if (ids.has(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
}

export default function InteractiveMap({
  venues = [],
  origin = null,
  height = '420px',
  selectedVenueId = null,
  hideLegendBar = false,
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
  callbacksRef.current = { onSelectVenue, onPickCoordinates, onBoundsChange };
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
      applyCleanStyle(map);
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
      const marker = new maplibregl.Marker({ element: el, anchor: hasPrice ? 'center' : 'bottom' })
        .setLngLat(lngLat)
        .addTo(map);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        callbacksRef.current.onSelectVenue?.(v);
        popupRef.current.setLngLat(lngLat).setHTML(popupHtml(v, lang, t)).addTo(map);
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
    popupRef.current.setLngLat(lngLat).setHTML(popupHtml(entry.venue, lang, t)).addTo(map);
  }, [selectedVenueId]);

  return (
    <div
      className={`relative overflow-hidden ${rounded ? 'rounded-2xl' : ''}`}
      style={{ height, width: '100%', border: rounded ? '1px solid var(--color-rule)' : 'none' }}
    >
      <div ref={containerRef} style={{ height: hideLegendBar ? '100%' : 'calc(100% - 34px)', width: '100%' }} />
      {!hideLegendBar ? (
        <div
          className="flex flex-wrap items-center gap-4 px-3 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--color-paper-3)', color: 'var(--color-ink-2)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="p2p-legend-pill font-taka">৳</span>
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
