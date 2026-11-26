import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  ExternalLink,
  MapPin,
  Navigation,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import {
  formatNum,
  formatTaka,
  translateArea,
  translatePriceHeadline,
} from '../i18n/translations.js';
import PriceStatusBadge from '../components/PriceStatusBadge.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';
import VenueCard from '../components/VenueCard.jsx';

export default function VenueDetailPage() {
  const { slug } = useParams();
  const { meta, lang, t, origin, groupSize, setGroupSize, setLocationModalOpen } = useApp();

  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [routeMode, setRouteMode] = useState('rickshaw');
  const [routeInfo, setRouteInfo] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const q = new URLSearchParams();
    if (origin) {
      q.set('lat', String(origin.lat));
      q.set('lng', String(origin.lng));
    }

    apiFetch(`/api/public/venues/${encodeURIComponent(slug)}?${q.toString()}`)
      .then((res) => {
        if (!active) return;
        setVenue(res.venue);
        document.title = `${res.venue.name} - Paid to Pause`;
      })
      .catch((err) => {
        if (active) setError(err.message || 'Not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, origin]);

  useEffect(() => {
    if (!origin || !venue?.latitude || !venue?.longitude) {
      setRouteInfo(null);
      return undefined;
    }
    let active = true;
    apiFetch('/api/geo/routes', {
      method: 'POST',
      body: {
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: venue.latitude, lng: venue.longitude },
        modeId: routeMode,
        groupSize,
      },
    })
      .then((res) => {
        if (active) setRouteInfo(res);
      })
      .catch(() => {
        if (active) setRouteInfo(null);
      });

    return () => {
      active = false;
    };
  }, [origin, venue?.venue_id, routeMode, groupSize]);

  if (loading) {
    return (
      <div className="p2p-container py-8">
        <div className="p2p-card h-64 animate-pulse p-6" />
      </div>
    );
  }

  if (error || !venue) {
    return (
      <div className="p2p-container py-10">
        <div className="p2p-card p-6 text-center space-y-3">
          <h1 className="text-lg font-bold">{error || 'Not found'}</h1>
          <Link to="/" className="p2p-btn-primary text-xs">{t.backToMap}</Link>
        </div>
      </div>
    );
  }

  const mapsDirUrl = venue.google_place_id
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.name)}&query_place_id=${encodeURIComponent(venue.google_place_id)}`
    : venue.latitude && venue.longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.area} Dhaka`)}`;

  return (
    <div className="p2p-container py-6 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
        style={{ color: 'var(--color-ink-2)' }}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.backToMap}</span>
      </Link>

      {/* Clean Top Summary Card */}
      <div className="p2p-card p-5 grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <PriceStatusBadge status={venue.price_status} />
            {venue.opening_hours ? (
              <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                {venue.opening_hours}
              </span>
            ) : null}
          </div>

          <h1 className="text-2xl font-bold sm:text-3xl">{venue.name}</h1>

          <p className="flex items-center gap-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
            <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            <span>{venue.address || translateArea(venue.area, lang)}</span>
          </p>

          <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
            {venue.description}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={mapsDirUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p2p-btn-primary text-xs"
            >
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.directions}</span>
            </a>
            <Link
              to={`/calculator?venue=${encodeURIComponent(venue.slug)}`}
              className="p2p-btn-secondary text-xs"
            >
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.navCalc}</span>
            </Link>
            {venue.website ? (
              <a
                href={venue.website}
                target="_blank"
                rel="noopener noreferrer"
                className="p2p-btn-secondary text-xs"
              >
                <span>Source</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-5 p2p-well flex flex-col justify-between gap-3">
          <div>
            <div className="font-taka text-2xl font-bold" style={{ color: 'var(--color-accent)' }}>
              {translatePriceHeadline(venue, lang)}
            </div>
            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-ink-2)' }}>{t.entryCharge}</span>
                <span className="font-taka font-semibold">
                  {venue.entry_fee_bdt === 0
                    ? t.freeEntry
                    : venue.entry_fee_bdt
                      ? formatTaka(venue.entry_fee_bdt, lang)
                      : t.noEntryFee}
                </span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-ink-2)' }}>{t.friends}</span>
                <span className="font-taka font-semibold">
                  {formatNum(venue.suitable_group_min, lang)} to {formatNum(venue.suitable_group_max, lang)}
                </span>
              </div>
            </div>
          </div>

          {/* Inline Route Estimator */}
          <div className="pt-3 space-y-2" style={{ borderTop: '1px solid var(--color-rule)' }}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{t.routeTitle}</span>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="underline cursor-pointer"
                style={{ color: 'var(--color-accent)' }}
              >
                {origin ? translateArea(origin.label, lang) : t.pickStartBtn}
              </button>
            </div>
            {origin ? (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={routeMode}
                  onChange={(e) => setRouteMode(e.target.value)}
                  className="p2p-input text-xs py-1 min-h-[32px]"
                  aria-label={t.transport}
                >
                  {meta.transportModes.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={groupSize}
                  onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value || 1)))}
                  className="p2p-input font-taka text-xs py-1 min-h-[32px]"
                  aria-label={t.friends}
                />
              </div>
            ) : null}
            {origin && routeInfo ? (
              <div className="flex flex-wrap justify-between gap-2 text-xs pt-1">
                <span>
                  {formatNum(routeInfo.distanceKm, lang)} km ({formatNum(routeInfo.durationMinutes, lang)} min)
                </span>
                <span className="font-taka font-bold" style={{ color: 'var(--color-accent)' }}>
                  {formatTaka(routeInfo.roundTripFareEstimate.perPersonCostBdt, lang)} {t.perPerson}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Map */}
      <InteractiveMap venues={[venue]} origin={origin} height="300px" />

      {/* Activities */}
      {venue.activities?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.activitiesTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {venue.activities.map((act) => (
              <div key={act.activity_id} className="p2p-card p-4 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold">{act.activity_name}</span>
                  <span className="font-taka text-sm font-bold shrink-0" style={{ color: 'var(--color-accent)' }}>
                    {act.pricing_unit === 'free'
                      ? formatTaka(0, lang)
                      : act.min_price !== null
                        ? formatTaka(act.min_price, lang)
                        : t.statusUnknown}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-muted)' }}>
                  <span>{act.pricing_unit.replace(/_/g, ' ')}</span>
                  <PriceStatusBadge status={act.price_status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Menu */}
      {venue.menu_items?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.menuTitle}</h2>
          <div className="p2p-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead style={{ backgroundColor: 'var(--color-paper-3)', borderBottom: '1px solid var(--color-rule)' }}>
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Item</th>
                  <th className="px-4 py-2.5 font-semibold">Serving</th>
                  <th className="px-4 py-2.5 font-semibold">BDT</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {venue.menu_items.map((item) => (
                  <tr key={item.item_id} style={{ borderBottom: '1px solid var(--color-rule)' }}>
                    <td className="px-4 py-2.5 font-medium">{item.item_name}</td>
                    <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--color-ink-2)' }}>{item.serving_size}</td>
                    <td className="px-4 py-2.5 font-taka font-semibold">
                      {item.price !== null ? formatTaka(item.price, lang) : t.statusUnknown}
                    </td>
                    <td className="px-4 py-2.5">
                      <PriceStatusBadge status={item.price_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {(!venue.menu_items || venue.menu_items.length === 0) && (!venue.activities || venue.activities.length === 0) ? (
        <p className="p2p-well text-xs" style={{ color: 'var(--color-ink-2)' }}>
          {t.noPricesNote}
        </p>
      ) : null}

      {venue.nearby_attractions?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.nearbyTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {venue.nearby_attractions.map((v) => (
              <VenueCard key={v.venue_id} venue={v} compact />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
