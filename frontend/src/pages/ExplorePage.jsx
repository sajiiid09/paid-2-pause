import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import {
  formatNum,
  translateArea,
  translateCategory,
} from '../i18n/translations.js';
import VenueCard from '../components/VenueCard.jsx';

export default function ExplorePage() {
  const { meta, lang, t, origin } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [venues, setVenues] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const filters = {
    q: searchParams.get('q') || '',
    area: searchParams.get('area') || '',
    category: searchParams.get('category') || '',
    max_cost: searchParams.get('max_cost') || '',
    free_only: searchParams.get('free_only') === 'true',
    include_unknown: searchParams.get('include_unknown') !== 'false',
    sort: searchParams.get('sort') || (origin ? 'closest' : 'best_value'),
  };

  useEffect(() => {
    document.title = lang === 'bn' ? 'সব জায়গা - পেইড টু পজ' : 'Browse Dhaka - Paid to Pause';
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const apiParams = new URLSearchParams({ limit: '150' });
    if (filters.q) apiParams.set('q', filters.q);
    if (filters.area) apiParams.set('area', filters.area);
    if (filters.category) apiParams.set('category', filters.category);
    if (filters.max_cost) apiParams.set('max_cost', filters.max_cost);
    if (filters.free_only) apiParams.set('free_only', 'true');
    apiParams.set('include_unknown', filters.include_unknown ? 'true' : 'false');
    apiParams.set('sort', filters.sort);

    if (origin) {
      apiParams.set('lat', String(origin.lat));
      apiParams.set('lng', String(origin.lng));
    }

    apiFetch(`/api/public/venues?${apiParams.toString()}`)
      .then((res) => {
        if (!active) return;
        setVenues(res.items || []);
        setTotal(res.total || 0);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams.toString(), origin]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === false || value === null) {
      if (key === 'include_unknown') next.set('include_unknown', 'false');
      else next.delete(key);
    } else {
      next.set(key, String(value));
    }
    setSearchParams(next);
  };

  return (
    <div className="p2p-container py-6 space-y-5">
      {/* Compact Single Filter Card */}
      <div className="p2p-card p-4 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
              style={{ color: 'var(--color-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder={t.searchPlaceholder}
              className="p2p-input pl-9 text-sm"
              aria-label={t.searchPlaceholder}
            />
          </div>

          <select
            value={filters.area}
            onChange={(e) => updateFilter('area', e.target.value)}
            className="p2p-input text-sm"
            aria-label={t.areasLabel}
          >
            <option value="">{t.areasLabel}</option>
            {meta.areas.map((a) => (
              <option key={a.area_id} value={a.name}>
                {translateArea(a.name, lang)}
              </option>
            ))}
          </select>

          <select
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="p2p-input text-sm"
            aria-label={t.stepVibe}
          >
            <option value="">{translateCategory('all', lang)}</option>
            <option value="food">{translateCategory('food', lang)}</option>
            <option value="gaming">{translateCategory('gaming', lang)}</option>
            <option value="sports">{translateCategory('sports', lang)}</option>
            <option value="creative">{translateCategory('creative', lang)}</option>
            <option value="outdoor">{translateCategory('outdoor', lang)}</option>
          </select>

          <select
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="p2p-input text-sm"
            aria-label="Sort"
          >
            <option value="best_value">{t.sortBest}</option>
            <option value="cheapest">{t.sortCheap}</option>
            <option value="closest">{t.sortClose}</option>
            <option value="recently_verified">{t.sortVerified}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: t.anyBudget, val: '', free: false },
              { label: t.freeOnly, val: '', free: true },
              { label: lang === 'bn' ? '≤ ৳৩০০' : '≤ ৳300', val: '300', free: false },
              { label: lang === 'bn' ? '≤ ৳৫০০' : '≤ ৳500', val: '500', free: false },
              { label: lang === 'bn' ? '≤ ৳১,০০০' : '≤ ৳1,000', val: '1000', free: false },
            ].map((chip) => {
              const active = chip.free
                ? filters.free_only
                : !filters.free_only && filters.max_cost === chip.val;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    if (chip.free) {
                      next.set('free_only', 'true');
                      next.delete('max_cost');
                    } else {
                      next.delete('free_only');
                      if (chip.val) next.set('max_cost', chip.val);
                      else next.delete('max_cost');
                    }
                    setSearchParams(next);
                  }}
                  className={`p2p-chip text-xs ${active ? 'p2p-chip-active' : ''}`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.include_unknown}
                onChange={(e) => updateFilter('include_unknown', e.target.checked)}
              />
              <span>{t.includeUnverified}</span>
            </label>
            <button
              type="button"
              onClick={() => setSearchParams(new URLSearchParams())}
              className="p2p-btn-secondary py-1 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.resetFilters}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">
          {loading ? '...' : `${formatNum(total, lang)} ${t.placesCount}`}
        </h1>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="p2p-card h-44 animate-pulse p-4" />
          ))}
        </div>
      ) : venues.length === 0 ? (
        <div className="p2p-card p-8 text-center text-sm" style={{ color: 'var(--color-ink-2)' }}>
          {t.noMatches}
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
