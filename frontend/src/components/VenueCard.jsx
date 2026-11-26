import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  formatNum,
  translateArea,
  translateCategory,
  translatePriceHeadline,
} from '../i18n/translations.js';
import PriceStatusBadge from './PriceStatusBadge.jsx';

export default function VenueCard({ venue, compact = false, onSelect = null, active = false }) {
  const { lang, t } = useApp();

  const mapsHref = venue.google_place_id
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.name)}&query_place_id=${encodeURIComponent(venue.google_place_id)}`
    : venue.latitude && venue.longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.area} Dhaka`)}`;

  return (
    <article
      onClick={onSelect ? () => onSelect(venue) : undefined}
      className={`p2p-card p2p-card-interactive flex flex-col justify-between ${compact ? 'p-3.5' : 'p-4'} ${onSelect ? 'cursor-pointer' : ''}`}
      style={active ? { borderColor: 'var(--color-accent)', backgroundColor: 'var(--color-accent-soft)' } : undefined}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold leading-snug min-w-0">
            <Link
              to={`/venues/${venue.slug}`}
              onClick={(e) => e.stopPropagation()}
              className="hover:underline"
            >
              {venue.name}
            </Link>
          </h3>
          <PriceStatusBadge status={venue.price_status} />
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--color-ink-2)' }}>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            <span>{translateArea(venue.area, lang)}</span>
          </span>
          <span>/</span>
          <span>{translateCategory(venue.category, lang)}</span>
          {venue.distance_km !== null && venue.distance_km !== undefined ? (
            <span className="font-taka font-medium" style={{ color: 'var(--color-ink)' }}>
              ({formatNum(venue.distance_km, lang)} km)
            </span>
          ) : null}
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2 p2p-well">
          <span className="font-taka text-sm font-bold" style={{ color: 'var(--color-ink)' }}>
            {translatePriceHeadline(venue, lang)}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Link
          to={`/venues/${venue.slug}`}
          onClick={(e) => e.stopPropagation()}
          className="p2p-btn-primary flex-1 text-xs py-1.5"
        >
          <span>{t.details}</span>
        </Link>
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="p2p-btn-secondary text-xs py-1.5 px-2.5"
          aria-label={`${t.directions} ${venue.name}`}
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.directions}</span>
        </a>
      </div>
    </article>
  );
}
