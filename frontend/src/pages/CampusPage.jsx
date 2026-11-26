import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import { formatNum, formatTaka } from '../i18n/translations.js';
import VenueCard from '../components/VenueCard.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';

export default function CampusPage() {
  const { slug } = useParams();
  const { meta, lang, t, setOrigin } = useApp();

  const activeCampus =
    meta.campuses.find((c) => c.slug === slug) || meta.campuses[0] || null;

  const [radiusKm, setRadiusKm] = useState(4.0);
  const [maxBudget, setMaxBudget] = useState('');
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = activeCampus
      ? `${activeCampus.short_name} - Paid to Pause`
      : `${t.campusTitle} - Paid to Pause`;
    if (activeCampus) setRadiusKm(activeCampus.default_radius_km || 3.5);
  }, [activeCampus?.slug, lang]);

  useEffect(() => {
    if (!activeCampus) return undefined;
    let active = true;
    setLoading(true);

    const q = new URLSearchParams({
      campus: activeCampus.slug,
      radius_km: String(radiusKm),
      include_unknown: 'true',
      sort: 'closest',
      limit: '80',
    });
    if (maxBudget !== '') q.set('max_cost', String(maxBudget));

    apiFetch(`/api/public/venues?${q.toString()}`)
      .then((res) => {
        if (active) setVenues(res.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeCampus?.slug, radiusKm, maxBudget]);

  return (
    <div className="p2p-container py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          {activeCampus ? activeCampus.full_name : t.campusTitle}
        </h1>
        {activeCampus ? (
          <button
            type="button"
            onClick={() =>
              setOrigin({
                type: 'campus',
                slug: activeCampus.slug,
                label: activeCampus.short_name,
                lat: activeCampus.latitude,
                lng: activeCampus.longitude,
              })
            }
            className="p2p-btn-primary text-xs"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.useCampusStart}</span>
          </button>
        ) : null}
      </div>

      {/* Campus Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {meta.campuses.map((c) => (
          <Link
            key={c.campus_id}
            to={`/campus/${c.slug}`}
            className={`p2p-chip ${activeCampus?.campus_id === c.campus_id ? 'p2p-chip-active' : ''}`}
          >
            {c.short_name}
          </Link>
        ))}
      </div>

      {/* Compact Radius + Budget Bar */}
      <div className="p2p-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span>{t.radiusLabel}: {formatNum(radiusKm, lang)} km</span>
          <input
            type="range"
            min="1.5"
            max="8"
            step="0.5"
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="w-36"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: t.anyBudget, val: '' },
            { label: t.freeOnly, val: '0' },
            { label: `≤ ${formatTaka(300, lang)}`, val: '300' },
            { label: `≤ ${formatTaka(500, lang)}`, val: '500' },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => setMaxBudget(b.val)}
              className={`p2p-chip text-xs ${maxBudget === b.val ? 'p2p-chip-active' : ''}`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {activeCampus && !loading ? (
        <InteractiveMap
          venues={venues}
          origin={{
            label: activeCampus.short_name,
            lat: activeCampus.latitude,
            lng: activeCampus.longitude,
          }}
          height="320px"
        />
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p2p-card h-44 animate-pulse p-4" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {venues.map((v) => (
            <VenueCard key={v.venue_id} venue={v} />
          ))}
        </div>
      )}
    </div>
  );
}
