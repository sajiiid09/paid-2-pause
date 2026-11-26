import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LocateFixed, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import {
  formatNum,
  formatTaka,
  translateArea,
  translateCategory,
} from '../i18n/translations.js';
import InteractiveMap from '../components/InteractiveMap.jsx';
import VenueCard from '../components/VenueCard.jsx';

const QUICK_BUDGETS = [
  { id: 'any', value: null, free: false },
  { id: 'free', value: 0, free: true },
  { id: '300', value: 300, free: false },
  { id: '500', value: 500, free: false },
  { id: '1000', value: 1000, free: false },
  { id: '2000', value: 2000, free: false },
];

const QUICK_CATS = ['all', 'food', 'gaming', 'sports', 'creative', 'outdoor'];

export default function HomePage() {
  const {
    meta,
    lang,
    t,
    origin,
    setOrigin,
    setLocationModalOpen,
  } = useApp();

  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    try {
      return sessionStorage.getItem('p2p_onboarded') !== '1';
    } catch {
      return true;
    }
  });

  const [budgetChoice, setBudgetChoice] = useState('500');
  const [category, setCategory] = useState('all');
  const [searchQ, setSearchQ] = useState('');
  const [includeUnknown, setIncludeUnknown] = useState(true);

  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedVenueId, setSelectedVenueId] = useState(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  useEffect(() => {
    document.title = lang === 'bn'
      ? 'পেইড টু পজ - ঢাকা ম্যাপ ও বাজেট গাইড'
      : 'Paid to Pause - Dhaka Hangout Map';
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const activeBudgetObj = QUICK_BUDGETS.find((b) => b.id === budgetChoice) || QUICK_BUDGETS[0];
    const params = new URLSearchParams({
      limit: '150',
      sort: origin ? 'closest' : 'best_value',
      include_unknown: includeUnknown ? 'true' : 'false',
    });

    if (activeBudgetObj.free) {
      params.set('free_only', 'true');
    } else if (activeBudgetObj.value !== null) {
      params.set('max_cost', String(activeBudgetObj.value));
    }

    if (category !== 'all') {
      params.set('category', category);
    }
    if (searchQ.trim()) {
      params.set('q', searchQ.trim());
    }
    if (origin) {
      params.set('lat', String(origin.lat));
      params.set('lng', String(origin.lng));
    }

    apiFetch(`/api/public/venues?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setVenues(res.items || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [budgetChoice, category, searchQ, includeUnknown, origin]);

  const finishOnboarding = () => {
    setOnboardingOpen(false);
    try {
      sessionStorage.setItem('p2p_onboarded', '1');
    } catch {}
  };

  const handleQuickGps = () => {
    if (!navigator.geolocation) {
      setLocationModalOpen(true);
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        setOrigin({
          type: 'gps',
          label: lang === 'bn' ? 'আমার লোকেশন' : 'My GPS',
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        setGpsBusy(false);
        setLocationModalOpen(true);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const quickSpots = [
    ...meta.campuses.slice(0, 4).map((c) => ({
      key: c.campus_id,
      label: c.short_name,
      lat: c.latitude,
      lng: c.longitude,
      rawLabel: c.short_name,
    })),
    ...['Dhanmondi', 'Gulshan 2', 'Uttara']
      .map((name) => meta.areas.find((a) => a.name === name))
      .filter(Boolean)
      .map((a) => ({
        key: a.area_id,
        label: translateArea(a.name, lang),
        lat: a.center_lat,
        lng: a.center_lng,
        rawLabel: a.name,
      })),
  ];

  return (
    <div className="relative flex flex-col lg:flex-row" style={{ height: 'calc(100dvh - 56px)' }}>
      {/* Desktop Left Sidebar + Mobile Bottom Rail */}
      <aside
        className="order-2 lg:order-1 flex flex-col h-[38dvh] lg:h-full w-full lg:w-[370px] shrink-0 overflow-hidden"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          borderRight: '1px solid var(--color-rule)',
          borderTop: '1px solid var(--color-rule)',
        }}
      >
        <div className="p-3 space-y-2.5" style={{ borderBottom: '1px solid var(--color-rule)' }}>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                style={{ color: 'var(--color-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="p2p-input pl-9 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="p2p-btn-secondary text-xs px-2.5"
              title={t.setupBtn}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>{t.setupBtn}</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-ink-2)' }}>
            <span className="font-semibold font-taka">
              {loading ? '...' : `${formatNum(venues.length, lang)} ${t.placesCount}`}
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnknown}
                onChange={(e) => setIncludeUnknown(e.target.checked)}
              />
              <span>{t.includeUnverified}</span>
            </label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {loading ? (
            [1, 2, 3].map((n) => (
              <div key={n} className="p2p-card h-28 animate-pulse p-3.5" />
            ))
          ) : venues.length === 0 ? (
            <div className="p-6 text-center text-sm space-y-3" style={{ color: 'var(--color-ink-2)' }}>
              <p>{t.noMatches}</p>
              <button
                type="button"
                onClick={() => {
                  setBudgetChoice('any');
                  setCategory('all');
                  setIncludeUnknown(true);
                  setSearchQ('');
                }}
                className="p2p-btn-secondary text-xs"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            venues.slice(0, 60).map((v) => (
              <VenueCard
                key={v.venue_id}
                venue={v}
                compact
                active={selectedVenueId === v.venue_id}
                onSelect={(picked) => setSelectedVenueId(picked.venue_id)}
              />
            ))
          )}
          {venues.length > 60 ? (
            <Link to="/explore" className="p2p-btn-secondary w-full text-xs">
              {t.navList} ({formatNum(venues.length, lang)})
            </Link>
          ) : null}
        </div>
      </aside>

      {/* Main Full-Bleed Map Canvas */}
      <div className="order-1 lg:order-2 relative flex-1 h-[62dvh] lg:h-full">
        <InteractiveMap
          venues={venues}
          origin={origin}
          height="100%"
          rounded={false}
          hideLegendBar
          selectedVenueId={selectedVenueId}
          onSelectVenue={(v) => setSelectedVenueId(v.venue_id)}
        />

        {/* Top Floating Quick Filter Strip on Map */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
          <div
            className="pointer-events-auto flex items-center gap-1 overflow-x-auto rounded-full p-1 max-w-full"
            style={{
              backgroundColor: 'var(--color-glass)',
              backdropFilter: 'blur(8px)',
              border: '1px solid var(--color-rule)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {QUICK_BUDGETS.map((b) => {
              const active = budgetChoice === b.id;
              const label =
                b.id === 'any'
                  ? t.anyBudget
                  : b.id === 'free'
                    ? t.freeOnly
                    : `≤ ${formatTaka(b.value, lang)}`;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBudgetChoice(b.id)}
                  className={`p2p-chip text-xs py-1 px-2.5 min-h-[30px] border-0 ${active ? 'p2p-chip-active' : ''}`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            className="pointer-events-auto hidden sm:flex items-center gap-1 overflow-x-auto rounded-full p-1"
            style={{
              backgroundColor: 'var(--color-glass)',
              backdropFilter: 'blur(8px)',
              border: '1px solid var(--color-rule)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {QUICK_CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`p2p-chip text-xs py-1 px-2.5 min-h-[30px] border-0 ${category === c ? 'p2p-chip-active' : ''}`}
              >
                {translateCategory(c, lang)}
              </button>
            ))}
          </div>
        </div>

        {/* Clean 3-Step Onboarding Sheet Over the Map */}
        {onboardingOpen ? (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-4"
            style={{ backgroundColor: 'var(--color-overlay)' }}
          >
            <div
              className="p2p-card w-full max-w-md p-5 sm:p-6 space-y-4 max-h-full overflow-y-auto"
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="brand-wordmark text-2xl block" style={{ color: 'var(--color-accent)' }}>
                    {t.brandName}
                  </span>
                  <h1 className="mt-1 text-xl font-bold">{t.onboardingTitle}</h1>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-2)' }}>
                    {t.onboardingSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={finishOnboarding}
                  className="p2p-btn-secondary text-xs py-1 px-2.5"
                >
                  <span>{t.skipToMap}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Step 1: Location */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>
                  {t.stepWhere}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleQuickGps}
                    className={`p2p-chip text-xs ${origin?.type === 'gps' ? 'p2p-chip-active' : ''}`}
                  >
                    <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{gpsBusy ? t.detectingGps : t.useGps}</span>
                  </button>
                  {quickSpots.map((sp) => {
                    const isPicked = origin?.label === sp.rawLabel;
                    return (
                      <button
                        key={sp.key}
                        type="button"
                        onClick={() =>
                          setOrigin({
                            type: 'quick',
                            label: sp.rawLabel,
                            lat: sp.lat,
                            lng: sp.lng,
                          })
                        }
                        className={`p2p-chip text-xs ${isPicked ? 'p2p-chip-active' : ''}`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setLocationModalOpen(true)}
                    className="p2p-chip text-xs"
                  >
                    {t.moreAreas}
                  </button>
                </div>
              </div>

              {/* Step 2: Budget */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>
                  {t.stepBudget}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_BUDGETS.map((b) => {
                    const active = budgetChoice === b.id;
                    const label =
                      b.id === 'any'
                        ? t.anyBudget
                        : b.id === 'free'
                          ? t.freeOnly
                          : formatTaka(b.value, lang);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBudgetChoice(b.id)}
                        className={`p2p-chip font-taka text-xs ${active ? 'p2p-chip-active' : ''}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Category */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>
                  {t.stepVibe}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CATS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`p2p-chip text-xs ${category === c ? 'p2p-chip-active' : ''}`}
                    >
                      {translateCategory(c, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={finishOnboarding}
                className="p2p-btn-primary w-full py-2.5 text-sm"
              >
                {t.showOnMap} ({formatNum(venues.length, lang)})
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
