import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  formatNum,
  translateArea,
  translateCategory,
  translatePriceHeadline,
} from '../i18n/translations.js';
import PriceStatusBadge from './PriceStatusBadge.jsx';
import VenueImage from './VenueImage.jsx';

export default function VenueCard({ venue, compact = false, onSelect = null, active = false }) {
  const { lang, t } = useApp();

  const mapsHref = venue.google_maps_url
    ? venue.google_maps_url
    : venue.google_place_id
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.name)}&query_place_id=${encodeURIComponent(venue.google_place_id)}`
      : venue.latitude && venue.longitude
        ? `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.area} Dhaka`)}`;

  return (
    <article
      onClick={onSelect ? () => onSelect(venue) : undefined}
      className={`p2p-card p2p-card-interactive overflow-hidden flex flex-col justify-between ${onSelect ? 'cursor-pointer' : ''}`}
      style={active ? { borderColor: 'var(--color-ink)', backgroundColor: 'var(--color-accent-soft)' } : undefined}
    >
      <div>
        <Link
          to={`/venues/${venue.slug}`}
          onClick={(e) => e.stopPropagation()}
          className="block relative overflow-hidden"
          style={{ borderBottom: '1.5px solid var(--color-rule)' }}
        >
          <VenueImage
            src={venue.cover_image_url}
            alt={venue.name}
            category={venue.category}
            className={compact ? 'h-32 w-full' : 'h-40 w-full'}
          />
          {venue.google_rating ? (
            <span
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                color: 'var(--color-ink)',
                border: '1.5px solid var(--color-ink)',
              }}
            >
              <Star className="h-3 w-3 shrink-0" fill="#E59F12" stroke="#E59F12" aria-hidden="true" />
              <span>{Number(venue.google_rating).toFixed(1)}</span>
            </span>
          ) : null}
        </Link>

        <div className={compact ? 'p-3.5' : 'p-4'}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold leading-snug min-w-0">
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

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--color-ink-2)' }}>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-brand-coral)' }} aria-hidden="true" />
              <span>{translateArea(venue.area, lang)}</span>
            </span>
            <span>·</span>
            <span>{translateCategory(venue.category, lang)}</span>
            {venue.distance_km !== null && venue.distance_km !== undefined ? (
              <span className="font-taka font-semibold" style={{ color: 'var(--color-ink)' }}>
                ({formatNum(venue.distance_km, lang)} km)
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2 p2p-well">
            <span className="font-taka text-sm font-bold" style={{ color: 'var(--color-accent-strong-ink)' }}>
              {translatePriceHeadline(venue, lang)}
            </span>
          </div>
        </div>
      </div>

      <div className={`flex items-center gap-2 ${compact ? 'px-3.5 pb-3.5' : 'px-4 pb-4'}`}>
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
