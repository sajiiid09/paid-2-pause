import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useApp } from '../context/AppContext.jsx';
import { translateArea, translatePriceHeadline } from '../i18n/translations.js';

const DHAKA_DEFAULT_CENTER = { lat: 23.7806, lng: 90.4074 };
const GOOGLE_BROWSER_KEY = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY || '';

let googleScriptPromise = null;
function loadGoogleMapsScript(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleScriptPromise) return googleScriptPromise;
  googleScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => reject(new Error('Google Maps JS failed to load'));
    document.head.appendChild(script);
  });
  return googleScriptPromise;
}

function readTokenColor(varName) {
  if (typeof window === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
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
}) {
  const { lang, t } = useApp();
  const containerRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletLayerRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const [providerMode, setProviderMode] = useState(GOOGLE_BROWSER_KEY ? 'google' : 'osm');

  const validVenues = venues.filter(
    (v) =>
      v.latitude !== null &&
      v.longitude !== null &&
      Number.isFinite(Number(v.latitude)) &&
      Number.isFinite(Number(v.longitude))
  );

  // Google Maps Mode
  useEffect(() => {
    if (providerMode !== 'google' || !GOOGLE_BROWSER_KEY || !containerRef.current) return undefined;
    let cancelled = false;

    loadGoogleMapsScript(GOOGLE_BROWSER_KEY)
      .then((gmaps) => {
        if (cancelled || !containerRef.current) return;
        const center = origin
          ? { lat: Number(origin.lat), lng: Number(origin.lng) }
          : validVenues[0]
            ? { lat: Number(validVenues[0].latitude), lng: Number(validVenues[0].longitude) }
            : DHAKA_DEFAULT_CENTER;

        const map = new gmaps.Map(containerRef.current, {
          center,
          zoom: validVenues.length === 1 ? 15 : 12,
          mapTypeControl: false,
          streetViewControl: false,
        });

        if (onPickCoordinates) {
          map.addListener('click', (ev) => {
            onPickCoordinates({
              lat: Number(ev.latLng.lat().toFixed(5)),
              lng: Number(ev.latLng.lng().toFixed(5)),
            });
          });
        }

        if (origin) {
          new gmaps.Marker({
            position: { lat: Number(origin.lat), lng: Number(origin.lng) },
            map,
            title: origin.label || '',
          });
        }

        const infoWin = new gmaps.InfoWindow();
        validVenues.forEach((v) => {
          const marker = new gmaps.Marker({
            position: { lat: Number(v.latitude), lng: Number(v.longitude) },
            map,
            title: v.name,
          });
          marker.addListener('click', () => {
            infoWin.setContent(
              `<div><strong>${v.name}</strong><br/>${translateArea(v.area, lang)}<br/><strong>${translatePriceHeadline(v, lang)}</strong><br/><a href="/venues/${v.slug}">${t.details}</a></div>`
            );
            infoWin.open(map, marker);
            if (onSelectVenue) onSelectVenue(v);
          });
        });
      })
      .catch(() => {
        if (!cancelled) setProviderMode('osm');
      });

    return () => {
      cancelled = true;
    };
  }, [providerMode, origin, validVenues.length, lang]);

  // OpenStreetMap + Leaflet Mode
  useEffect(() => {
    if (providerMode !== 'osm' || !containerRef.current) return undefined;

    if (!leafletMapRef.current) {
      const startCenter = origin
        ? [Number(origin.lat), Number(origin.lng)]
        : validVenues[0]
          ? [Number(validVenues[0].latitude), Number(validVenues[0].longitude)]
          : [DHAKA_DEFAULT_CENTER.lat, DHAKA_DEFAULT_CENTER.lng];

      const map = L.map(containerRef.current, {
        center: startCenter,
        zoom: validVenues.length === 1 ? 15 : 12,
        zoomControl: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      if (onPickCoordinates) {
        map.on('click', (e) => {
          onPickCoordinates({
            lat: Number(e.latlng.lat.toFixed(5)),
            lng: Number(e.latlng.lng.toFixed(5)),
          });
        });
      }

      leafletLayerRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
    }

    const map = leafletMapRef.current;
    const group = leafletLayerRef.current;
    group.clearLayers();
    markersByIdRef.current.clear();

    const colorOrigin = readTokenColor('--color-pin-origin');
    const colorFree = readTokenColor('--color-pin-free');
    const colorVerified = readTokenColor('--color-pin-verified');
    const colorUnknown = readTokenColor('--color-pin-unknown');
    const colorRing = readTokenColor('--color-paper-2');

    const bounds = [];

    if (origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng))) {
      const originMarker = L.circleMarker([Number(origin.lat), Number(origin.lng)], {
        radius: 9,
        color: colorRing,
        fillColor: colorOrigin,
        fillOpacity: 1,
        weight: 3,
      }).bindPopup(`<strong>${origin.label || t.setStart}</strong>`);
      originMarker.addTo(group);
      bounds.push([Number(origin.lat), Number(origin.lng)]);
    }

    validVenues.forEach((v) => {
      const isSelected = selectedVenueId === v.venue_id;
      const isFree = v.is_genuinely_free;
      const isVerified = v.price_status === 'VERIFIED' || v.price_status === 'PUBLISHED';
      const fill = isFree ? colorFree : isVerified ? colorVerified : colorUnknown;

      const pin = L.circleMarker([Number(v.latitude), Number(v.longitude)], {
        radius: isSelected ? 11 : 7.5,
        color: colorRing,
        fillColor: fill,
        fillOpacity: 0.95,
        weight: isSelected ? 3 : 2,
      });

      pin.bindPopup(
        `<div style="min-width:170px">
           <div style="font-weight:700;font-size:14px">${v.name}</div>
           <div style="font-size:12px;margin-top:2px">${translateArea(v.area, lang)}</div>
           <div style="margin-top:5px;font-weight:700">${translatePriceHeadline(v, lang)}</div>
           <div style="margin-top:6px"><a href="/venues/${v.slug}" style="font-weight:600;text-decoration:underline">${t.details}</a></div>
         </div>`
      );
      pin.on('click', () => {
        if (onSelectVenue) onSelectVenue(v);
      });
      pin.addTo(group);
      markersByIdRef.current.set(v.venue_id, pin);
      bounds.push([Number(v.latitude), Number(v.longitude)]);
    });

    if (!selectedVenueId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 15);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      }
    }

    setTimeout(() => map.invalidateSize(), 60);
    return undefined;
  }, [providerMode, origin, lang, JSON.stringify(validVenues.map((v) => v.venue_id))]);

  // Smoothly focus selected venue marker
  useEffect(() => {
    if (!selectedVenueId || !leafletMapRef.current) return;
    const marker = markersByIdRef.current.get(selectedVenueId);
    if (marker) {
      leafletMapRef.current.setView(marker.getLatLng(), Math.max(leafletMapRef.current.getZoom(), 14), {
        animate: true,
      });
      marker.openPopup();
    }
  }, [selectedVenueId]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  return (
    <div
      className={`relative overflow-hidden ${rounded ? 'rounded-2xl' : ''}`}
      style={{
        height,
        width: '100%',
        border: rounded ? '1px solid var(--color-rule)' : 'none',
      }}
    >
      <div ref={containerRef} style={{ height: hideLegendBar ? '100%' : 'calc(100% - 34px)', width: '100%', zIndex: 1 }} />
      {!hideLegendBar ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--color-paper-3)', color: 'var(--color-ink-2)' }}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--color-pin-verified)' }} />
              <span>{t.statusPublished}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--color-pin-free)' }} />
              <span>{t.statusFree}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--color-pin-unknown)' }} />
              <span>{t.statusUnknown}</span>
            </span>
          </div>
          <span>{providerMode === 'google' ? 'Google Maps' : 'Dhaka Map'}</span>
        </div>
      ) : null}
    </div>
  );
}
