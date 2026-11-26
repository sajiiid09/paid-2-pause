import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import VenueCard from '../components/VenueCard.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';

export default function CuratedGuidePage() {
  const { slug } = useParams();
  const { t, origin } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch(`/api/public/discover/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        document.title = `${res.collection.title} - Paid to Pause`;
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="p2p-container py-8">
        <div className="p2p-card h-56 animate-pulse p-6" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p2p-container py-10">
        <Link to="/" className="p2p-btn-primary text-xs">{t.backToMap}</Link>
      </div>
    );
  }

  return (
    <div className="p2p-container py-6 space-y-5">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--color-ink-2)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.backToMap}</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{data.collection.title}</h1>
      </div>

      {data.items?.length > 0 ? (
        <InteractiveMap venues={data.items} origin={origin} height="320px" />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data.items || []).map((v) => (
          <VenueCard key={v.venue_id} venue={v} />
        ))}
      </div>
    </div>
  );
}
