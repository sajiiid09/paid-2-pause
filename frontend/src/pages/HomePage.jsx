import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Check, ChevronDown, LocateFixed, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import { formatNum, formatTaka, translateArea, translateCategory } from '../i18n/translations.js';
import InteractiveMap, { venuePriceLabel } from '../components/InteractiveMap.jsx';
import HeroDoodles from '../components/HeroDoodles.jsx';
import VenueImage from '../components/VenueImage.jsx';

const QUICK_BUDGETS = [
  { id: 'any', value: null, free: false },
  { id: 'free', value: 0, free: true },
  { id: '300', value: 300, free: false },
  { id: '500', value: 500, free: false },
  { id: '1000', value: 1000, free: false },
  { id: '2000', value: 2000, free: false },
];
const QUICK_CATS = ['all', 'food', 'gaming', 'sports', 'creative', 'outdoor'];
const SORTS = [
  { id: 'best_value', en: 'Best value', bn: 'সেরা মূল্য' },
  { id: 'cheapest', en: 'Cheapest first', bn: 'কম দাম আগে' },
  { id: 'best_rated', en: 'Top rated', bn: 'সেরা রেটিং' },
  { id: 'closest', en: 'Closest', bn: 'কাছের আগে' },
];

function useOutsideClose(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) close();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close, ref]);
}

function Dropdown({ label, count = 0, active = false, options, value, onChange, align = 'left' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClose(ref, open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className={`p2p-filter-btn ${active ? 'is-on' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{label}</span>
        {count > 0 ? <span className="p2p-filter-count">{count}</span> : null}
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? (
        <div className="p2p-menu" role="menu" style={align === 'right' ? { left: 'auto', right: 0 } : undefined}>
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={value === o.id}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
            >
              <span>{o.label}</span>
              {value === o.id ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function VenueRow({ venue, active, onSelect, lang }) {
  const price = venuePriceLabel(venue, lang);
  const max = venue.indicative_max_bdt;
  const showRange =
    price &&
    !venue.is_genuinely_free &&
    venue.computed_min_spend_bdt == null &&
    max &&
    max > venue.indicative_min_bdt;

  return (
    <article
      onMouseEnter={() => onSelect(venue, 'hover')}
      onClick={() => onSelect(venue, 'click')}
      className={`p2p-list-row cursor-pointer flex gap-3 px-4 py-3.5 ${active ? 'is-active' : ''}`}
      style={{ borderBottom: '1px solid var(--color-rule)' }}
    >
      <VenueImage
        src={venue.cover_image_url}
        alt={venue.name}
        category={venue.category}
        className="h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] shrink-0 rounded-xl border border-[var(--color-rule)]"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-[12px] truncate" style={{ color: 'var(--color-muted)' }}>
          {translateCategory(venue.category, lang)} · {translateArea(venue.area, lang)}
          {venue.distance_km != null ? ` · ${formatNum(venue.distance_km, lang)} km` : ''}
        </p>
        <h3 className="mt-0.5 text-[15px] font-bold leading-snug truncate">
          <Link to={`/venues/${venue.slug}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
            {venue.name}
          </Link>
        </h3>
        {venue.description ? (
          <p className="mt-0.5 text-[12px] line-clamp-1" style={{ color: 'var(--color-ink-2)' }}>
            {venue.description}
          </p>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <span className="inline-flex items-center gap-1 text-[12px] min-w-0 truncate">
            {venue.google_rating ? (
              <>
                <Star className="h-3.5 w-3.5 shrink-0" fill="#E59F12" stroke="#E59F12" aria-hidden="true" />
                <span className="font-semibold">{Number(venue.google_rating).toFixed(1)}</span>
                {venue.google_reviews ? (
                  <span style={{ color: 'var(--color-muted)' }}>({formatNum(venue.google_reviews, lang)})</span>
                ) : null}
              </>
            ) : null}
          </span>
          <span className="text-right font-taka shrink-0">
            {price ? (
              <>
                <strong className="text-[14px]" style={{ color: 'var(--color-accent-strong-ink)' }}>
                  {showRange ? `${price}–${formatTaka(max, lang)}` : price}
                </strong>
                {!venue.is_genuinely_free ? (
                  <span className="text-[12px]" style={{ color: 'var(--color-muted)' }}>
                    {' '}/ {lang === 'bn' ? 'জন' : 'person'}
                  </span>
                ) : null}
              </>
            ) : null}
          </span>
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const { meta, lang, t, origin, setOrigin, setLocationModalOpen } = useApp();

  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    try {
      return sessionStorage.getItem('p2p_onboarded') !== '1';
    } catch {
      return false;
    }
  });

  const [budgetChoice, setBudgetChoice] = useState('any');
  const [category, setCategory] = useState('all');
  const [searchQ, setSearchQ] = useState('');
  const [sort, setSort] = useState('best_value');
  const [searchAsMove, setSearchAsMove] = useState(true);
  const [mapBounds, setMapBounds] = useState(null);

  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedVenueId, setSelectedVenueId] = useState(null);
  const [gpsBusy, setGpsBusy] = useState(false);

  useEffect(() => {
    document.title = lang === 'bn' ? 'পেইড টু পজ - ঢাকা ম্যাপ ও বাজেট গাইড' : 'Paid to Pause - Dhaka Hangout Map';
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const b = QUICK_BUDGETS.find((x) => x.id === budgetChoice) || QUICK_BUDGETS[0];
    const params = new URLSearchParams({
      limit: '200',
      sort: sort === 'closest' && !origin ? 'best_value' : sort,
      include_unknown: 'true',
    });
    if (b.free) params.set('free_only', 'true');
    else if (b.value !== null) params.set('max_cost', String(b.value));
    if (category !== 'all') params.set('category', category);
    if (searchQ.trim()) params.set('q', searchQ.trim());
    if (origin) {
      params.set('lat', String(origin.lat));
      params.set('lng', String(origin.lng));
    }
    apiFetch(`/api/public/venues?${params.toString()}`)
      .then((res) => active && setVenues(res.items || []))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [budgetChoice, category, searchQ, origin, sort]);

  const listed = useMemo(() => {
    if (!searchAsMove || !mapBounds) return venues;
    return venues.filter((v) => {
      const lat = Number(v.latitude);
      const lng = Number(v.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || v.latitude === null) return false;
      return lat >= mapBounds.south && lat <= mapBounds.north && lng >= mapBounds.west && lng <= mapBounds.east;
    });
  }, [venues, mapBounds, searchAsMove]);

  const finishOnboarding = () => {
    setOnboardingOpen(false);
    try {
      sessionStorage.setItem('p2p_onboarded', '1');
    } catch {
      /* private mode */
    }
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
    ...meta.campuses.slice(0, 4).map((c) => ({ key: c.campus_id, label: c.short_name, lat: c.latitude, lng: c.longitude, rawLabel: c.short_name })),
    ...['Dhanmondi', 'Gulshan 2', 'Uttara']
      .map((name) => meta.areas.find((a) => a.name === name))
      .filter(Boolean)
      .map((a) => ({ key: a.area_id, label: translateArea(a.name, lang), lat: a.center_lat, lng: a.center_lng, rawLabel: a.name })),
  ];

  const budgetLabel = (id) => {
    const b = QUICK_BUDGETS.find((x) => x.id === id);
    if (!b || b.id === 'any') return t.anyBudget;
    if (b.free) return t.freeOnly;
    return lang === 'bn' ? `${formatTaka(b.value, lang)} পর্যন্ত` : `Up to ${formatTaka(b.value, lang)}`;
  };
  const filtersOn = (budgetChoice !== 'any') + (category !== 'all') + Boolean(searchQ.trim());
  const clearAll = () => {
    setBudgetChoice('any');
    setCategory('all');
    setSearchQ('');
  };

  return (
    <div className="flex flex-col" style={{ height: 'calc(100dvh - 56px)' }}>
      {/* Light GTA Hero Strip with Pricedown Bl & Custom Doodles */}
      <section className="p2p-hero-strip shrink-0 px-4 sm:px-6 py-2.5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex items-center gap-3.5 flex-wrap">
            <h1 className="gta-display-accent text-2xl sm:text-3xl tracking-wide">
              {lang === 'bn' ? 'পেইড টু পজ · ঢাকা' : 'PAID TO PAUSE'}
            </h1>
            <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
              {lang === 'bn'
                ? 'ঢাকার প্রতিটি জায়গার আসল খরচ ও মেনু — আপনার বাজেটেই।'
                : 'Real Dhaka prices & menus — pick your budget, hit the map.'}
            </p>
            <div className="hidden xl:flex items-center gap-2">
              <span
                className="p2p-gta-badge"
                style={{ backgroundColor: 'var(--color-accent-soft)', color: 'var(--color-accent-strong-ink)' }}
              >
                {formatNum(meta.stats?.totalPublished || venues.length, lang)} {lang === 'bn' ? 'স্পট' : 'SPOTS'}
              </span>
              <span
                className="p2p-gta-badge"
                style={{ backgroundColor: 'var(--color-gta-gold-soft)', color: '#704a00' }}
              >
                {lang === 'bn' ? '১০০% দামসহ' : '100% PRICED'}
              </span>
              <span
                className="p2p-gta-badge"
                style={{ backgroundColor: 'var(--color-gta-coral-soft)', color: '#9e1e48' }}
              >
                {lang === 'bn' ? 'লগইন ছাড়াই রিভিউ' : 'OPEN REVIEWS'}
              </span>
            </div>
          </div>
          <HeroDoodles />
        </div>
      </section>

      {/* Search + filter bar */}
      <div
        className="shrink-0 px-4 sm:px-6 py-2.5 flex items-center gap-2.5 overflow-x-auto"
        style={{ backgroundColor: 'var(--color-paper)', borderBottom: '1px solid var(--color-rule)' }}
      >
        <div className="relative w-[220px] sm:w-[290px] shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="h-10 w-full rounded-[9px] pl-9 pr-3 text-sm"
            style={{ backgroundColor: 'var(--color-paper-2)', border: '1.5px solid var(--color-rule)', color: 'var(--color-ink)' }}
          />
        </div>
        <Dropdown
          label={budgetLabel(budgetChoice)}
          active={budgetChoice !== 'any'}
          value={budgetChoice}
          onChange={setBudgetChoice}
          options={QUICK_BUDGETS.map((b) => ({ id: b.id, label: budgetLabel(b.id) }))}
        />
        <Dropdown
          label={category === 'all' ? (lang === 'bn' ? 'ধরন' : 'Category') : translateCategory(category, lang)}
          count={category === 'all' ? 0 : 1}
          active={category !== 'all'}
          value={category}
          onChange={setCategory}
          options={QUICK_CATS.map((c) => ({ id: c, label: translateCategory(c, lang) }))}
        />
        <span className="hidden sm:block h-6 w-px shrink-0" style={{ backgroundColor: 'var(--color-rule)' }} />
        <button type="button" className="p2p-filter-btn" onClick={() => setOnboardingOpen(true)}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>{t.setupBtn}</span>
        </button>
        {filtersOn > 0 ? (
          <button type="button" onClick={clearAll} className="shrink-0 px-2 text-sm font-bold hover:underline" style={{ color: 'var(--color-gta-coral)' }}>
            {lang === 'bn' ? 'সব মুছুন' : 'Clear all'}
          </button>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* List */}
        <section
          className="order-2 lg:order-1 flex min-h-0 flex-1 lg:flex-none lg:w-1/4 lg:min-w-[320px] flex-col lg:border-r"
          style={{ backgroundColor: 'var(--color-paper-2)', borderColor: 'var(--color-rule)' }}
        >
          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2.5">
            <h2 className="text-[14px] font-bold truncate">
              {loading ? '…' : `${formatNum(listed.length, lang)} ${t.placesCount}`}
              <span className="font-normal" style={{ color: 'var(--color-muted)' }}>
                {' '}
                {lang === 'bn' ? 'ঢাকায়' : 'in Dhaka'}
              </span>
            </h2>
            <Dropdown
              align="right"
              label={
                <span className="inline-flex items-center gap-1.5">
                  <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                  {SORTS.find((s) => s.id === sort)?.[lang === 'bn' ? 'bn' : 'en']}
                </span>
              }
              value={sort}
              onChange={(id) => (id === 'closest' && !origin ? setLocationModalOpen(true) : setSort(id))}
              options={SORTS.map((s) => ({ id: s.id, label: s[lang === 'bn' ? 'bn' : 'en'] }))}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" style={{ borderTop: '1px solid var(--color-rule)' }}>
            {loading ? (
              [1, 2, 3, 4].map((n) => (
                <div key={n} className="flex gap-3 px-4 py-3.5" style={{ borderBottom: '1px solid var(--color-rule)' }}>
                  <div className="h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] shrink-0 rounded-xl animate-pulse" style={{ backgroundColor: 'var(--color-paper-3)' }} />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-1/3 rounded animate-pulse" style={{ backgroundColor: 'var(--color-paper-3)' }} />
                    <div className="h-4 w-2/3 rounded animate-pulse" style={{ backgroundColor: 'var(--color-paper-3)' }} />
                  </div>
                </div>
              ))
            ) : listed.length === 0 ? (
              <div className="p-10 text-center text-sm space-y-3" style={{ color: 'var(--color-ink-2)' }}>
                <p>{venues.length && searchAsMove ? (lang === 'bn' ? 'এই ম্যাপ এলাকায় কিছু নেই। ম্যাপ সরান বা জুম আউট করুন।' : 'Nothing in this map area. Pan or zoom out.') : t.noMatches}</p>
                <button type="button" onClick={clearAll} className="p2p-btn-secondary text-xs">
                  {t.resetFilters}
                </button>
              </div>
            ) : (
              listed.slice(0, 100).map((v) => (
                <VenueRow
                  key={v.venue_id}
                  venue={v}
                  lang={lang}
                  active={selectedVenueId === v.venue_id}
                  onSelect={(picked, how) => how === 'click' && setSelectedVenueId(picked.venue_id)}
                />
              ))
            )}
            {listed.length > 100 ? (
              <div className="p-4">
                <Link to="/explore" className="p2p-btn-secondary w-full text-xs">
                  {t.navList} ({formatNum(listed.length, lang)})
                </Link>
              </div>
            ) : null}
          </div>
        </section>

        {/* Map */}
        <div className="order-1 lg:order-2 relative h-[42dvh] lg:h-auto lg:flex-1">
          <InteractiveMap
            venues={venues}
            origin={origin}
            height="100%"
            rounded={false}
            hideLegendBar
            selectedVenueId={selectedVenueId}
            onSelectVenue={(v) => setSelectedVenueId(v.venue_id)}
            onBoundsChange={setMapBounds}
          />
          <label
            className="absolute left-1/2 top-3 z-10 -translate-x-1/2 inline-flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold select-none"
            style={{
              backgroundColor: 'var(--color-paper-2)',
              border: '1.5px solid var(--color-ink)',
              boxShadow: '2px 2px 0 rgba(20, 24, 31, 0.22)',
            }}
          >
            <input
              type="checkbox"
              checked={searchAsMove}
              onChange={(e) => setSearchAsMove(e.target.checked)}
              className="h-4 w-4"
              style={{ accentColor: 'var(--color-accent)' }}
            />
            <span>{lang === 'bn' ? 'ম্যাপ সরালে খুঁজুন' : 'Search as I move the map'}</span>
          </label>

          {onboardingOpen ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'var(--color-overlay)' }}>
              <div
                className="p2p-card w-full max-w-md p-5 sm:p-6 space-y-4 max-h-full overflow-y-auto"
                style={{ border: '2px solid var(--color-ink)', boxShadow: '4px 4px 0 var(--color-ink)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="brand-wordmark text-2xl block">
                      {t.brandName}
                    </span>
                    <h2 className="mt-1 text-xl font-bold">{t.onboardingTitle}</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-2)' }}>
                      {t.onboardingSub}
                    </p>
                  </div>
                  <button type="button" onClick={finishOnboarding} className="p2p-btn-secondary text-xs py-1 px-2.5">
                    <span>{t.skipToMap}</span>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>{t.stepWhere}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={handleQuickGps} className={`p2p-chip text-xs ${origin?.type === 'gps' ? 'p2p-chip-active' : ''}`}>
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{gpsBusy ? t.detectingGps : t.useGps}</span>
                    </button>
                    {quickSpots.map((sp) => (
                      <button
                        key={sp.key}
                        type="button"
                        onClick={() => setOrigin({ type: 'quick', label: sp.rawLabel, lat: sp.lat, lng: sp.lng })}
                        className={`p2p-chip text-xs ${origin?.label === sp.rawLabel ? 'p2p-chip-active' : ''}`}
                      >
                        {sp.label}
                      </button>
                    ))}
                    <button type="button" onClick={() => setLocationModalOpen(true)} className="p2p-chip text-xs">
                      {t.moreAreas}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>{t.stepBudget}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_BUDGETS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBudgetChoice(b.id)}
                        className={`p2p-chip font-taka text-xs ${budgetChoice === b.id ? 'p2p-chip-active' : ''}`}
                      >
                        {b.id === 'any' ? t.anyBudget : b.free ? t.freeOnly : formatTaka(b.value, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-ink-2)' }}>{t.stepVibe}</p>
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

                <button type="button" onClick={finishOnboarding} className="p2p-btn-primary w-full py-2.5 text-sm">
                  {t.showOnMap} ({formatNum(venues.length, lang)})
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
