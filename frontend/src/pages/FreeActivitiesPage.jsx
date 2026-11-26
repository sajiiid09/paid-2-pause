import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import VenueCard from '../components/VenueCard.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';

export default function FreeActivitiesPage() {
  const { lang, t, origin } = useApp();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = `${t.freePageTitle} - Paid to Pause`;
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const q = new URLSearchParams({
      free_only: 'true',
      sort: origin ? 'closest' : 'best_rated',
      limit: '50',
    });
    if (origin) {
      q.set('lat', String(origin.lat));
      q.set('lng', String(origin.lng));
    }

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
  }, [origin]);

  return (
    <div className="p2p-container py-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t.freePageTitle}</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
          {t.freePageSub}
        </p>
      </div>

      {!loading && venues.length > 0 ? (
        <InteractiveMap venues={venues} origin={origin} height="340px" />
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
