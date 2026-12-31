import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { List, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import InteractiveMap from '../../components/InteractiveMap.jsx';
import { formatTaka, translateArea, translateCategory } from '../../i18n/translations.js';
import { filterVenues, useStore } from '../store.jsx';
import { BudgetSlider, CATS, Choice, Empty, NeedsVenues, Sheet, Toggle, VenueCard } from '../ui.jsx';

const areaBn = (name) => translateArea(name, 'bn');

export default function ExploreScreen() {
  const { t, lang, prefs, setPrefs, venues, start, status } = useStore();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const [selected, setSelected] = useState(null);

  const view = params.get('view') === 'list' ? 'list' : 'map';
  const f = {
    cat: params.get('cat') || 'all',
    free: params.get('free') === '1',
    setting: params.get('in') || 'all',
    maxKm: Number(params.get('km')) || 0,
    sort: params.get('sort') || 'best',
  };
  const set = (key, value, off) =>
    setParams((p) => { value === off ? p.delete(key) : p.set(key, value); return p; }, { replace: true });

  const results = useMemo(
    () => filterVenues(venues, { ...f, q: query, budget: prefs.budget, interests: prefs.interests, areaBn }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [venues, query, prefs.budget, prefs.interests, params]
  );
  const active = [f.cat !== 'all', f.free, f.setting !== 'all', f.maxKm > 0].filter(Boolean).length;
  const onSelect = useCallback((v) => setSelected(v.venue_id), []);
  const chosen = results.find((v) => v.venue_id === selected);
  const reset = () => { setQ(''); setPrefs({ budget: null }); setParams({ view }, { replace: true }); };

  return (
    <div className={`a-explore is-${view}`}>
      <h1 className="sr-only">{t('map')}</h1>
      <div className="a-explore-bar">
        <div className="a-search">
          <Search aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
        </div>
        <button type="button" className="a-icon-btn" onClick={() => setOpen(true)} aria-label={`${t('filters')}${active ? ` (${active})` : ''}`}>
          <SlidersHorizontal aria-hidden="true" />{active ? <b className="a-dot">{active}</b> : null}
        </button>
        <button type="button" className="a-icon-btn a-not-rail" onClick={() => set('view', view === 'map' ? 'list' : 'map')} aria-label={view === 'map' ? t('list') : t('map')}>
          {view === 'map' ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
        </button>
      </div>

      <div className="a-explore-list">
        <NeedsVenues>
          <p className="a-meta" aria-live="polite">
            {t('fits', { n: results.length })}{prefs.budget !== null ? `, ${formatTaka(prefs.budget, lang)} ${t('perPerson')}` : ''}
          </p>
          {results.length ? (
            <div className="a-stack">{results.map((v) => <VenueCard key={v.venue_id} venue={v} />)}</div>
          ) : (
            <Empty title={t('noResults')} sub={t('noResultsSub')}><button type="button" className="a-btn" onClick={reset}>{t('reset')}</button></Empty>
          )}
        </NeedsVenues>
      </div>

      <div className="a-explore-map">
        {status === 'offline' || status === 'error' ? <Empty title={t('mapOffline')} /> : (
          <InteractiveMap venues={results} origin={start} height="100%" hideLegendBar rounded={false} showPopup={false} selectedVenueId={selected} onSelectVenue={onSelect} />
        )}
        {chosen ? <div className="a-peek"><VenueCard key={chosen.venue_id} venue={chosen} /></div> : null}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('filters')} footer={
        <>
          <button type="button" className="a-btn is-quiet" onClick={reset}>{t('reset')}</button>
          <button type="button" className="a-btn" onClick={() => setOpen(false)}>{t('showN', { n: results.length })}</button>
        </>
      }>
        <div className="a-field"><span>{t('budget')}: <strong>{prefs.budget === null ? t('noLimit') : formatTaka(prefs.budget, lang)}</strong></span>
          <BudgetSlider label={t('budget')} value={prefs.budget} onChange={(budget) => setPrefs({ budget })} />
        </div>
        <Toggle label={t('freeOnly')} checked={f.free} onChange={(on) => set('free', on ? '1' : '', '')} />
        <Choice wrap label={t('kind')} value={f.cat} onChange={(v) => set('cat', v, 'all')} options={['all', ...CATS].map((c) => ({ id: c, label: translateCategory(c, lang) }))} />
        <Choice label={t('inOut')} value={f.setting} onChange={(v) => set('in', v, 'all')} options={[{ id: 'all', label: t('all') }, { id: 'indoor', label: t('indoor') }, { id: 'outdoor', label: t('outdoor') }]} />
        {start ? <Choice label={t('within')} value={f.maxKm} onChange={(v) => set('km', String(v), '0')} options={[0, 2, 5, 10].map((n) => ({ id: n, label: n ? t('km', { n }) : t('anyDist') }))} /> : null}
        <Choice label={t('sort')} value={f.sort} onChange={(v) => set('sort', v, 'best')} options={[{ id: 'best', label: t('sBest') }, { id: 'cheap', label: t('sCheap') }, ...(start ? [{ id: 'near', label: t('sNear') }] : [])]} />
      </Sheet>
    </div>
  );
}
