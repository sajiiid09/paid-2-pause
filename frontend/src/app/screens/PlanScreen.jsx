import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, MapPin, Plus, Search, Trash2 } from 'lucide-react';
import { calculateTransportBreakdown, haversineKm } from '@shared/pricingEngine.js';
import { formatNum, formatTaka, translateArea } from '../../i18n/translations.js';
import { shareText } from '../../native.js';
import { filterVenues, useStore } from '../store.jsx';
import { MODE_IDS } from '../strings.js';
import { BudgetSlider, Choice, Cover, Empty, NeedsVenues, PriceTag, Sheet, StartSheet, Stepper, Toggle, TopBar, useStartLabel } from '../ui.jsx';

const SITE = 'https://paid2pause.sajiid.me';

/** Cost of an outing: each stop plus one ride per leg, on Dhaka's estimated fares. */
export function costPlan({ stops, venues, start, group, transport, returnTrip }) {
  const byId = new Map(venues.map((v) => [v.venue_id, v]));
  const items = stops.map((s) => ({ ...s, venue: byId.get(s.venueId) })).filter((s) => s.venue);
  const points = [start, ...items.map((s) => (s.venue.latitude !== null ? { lat: s.venue.latitude, lng: s.venue.longitude } : null))].filter(Boolean);
  if (returnTrip && start && points.length > 1) points.push(start);
  let ride = 0;
  let km = 0;
  for (let i = 1; i < points.length; i += 1) {
    const straight = haversineKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
    if (straight < 0.05) continue;
    km += straight * 1.32;
    ride += calculateTransportBreakdown({ modeId: transport, distanceKm: straight * 1.32, groupSize: group, roundTrip: false }).perPersonCostBdt;
  }
  const spend = items.reduce((sum, s) => sum + (s.own !== '' ? Number(s.own) : s.venue.spend || 0), 0);
  return { items, ride, km, spend, total: spend + ride, hasUnknown: items.some((s) => s.own === '' && s.venue.spend === null) };
}

function AddStop({ open, onClose }) {
  const { t, venues, addStop, prefs } = useStore();
  const [q, setQ] = useState('');
  const list = useMemo(
    () => (open ? filterVenues(venues, { q, sort: 'best', interests: prefs.interests, areaBn: (a) => translateArea(a, 'bn') }).slice(0, 40) : []),
    [open, q, venues, prefs.interests]
  );
  return (
    <Sheet open={open} onClose={onClose} title={t('pickPlace')}>
      <div className="a-search"><Search aria-hidden="true" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} /></div>
      <ul className="a-picklist">
        {list.map((v) => (
          <li key={v.venue_id}><button type="button" onClick={() => { addStop(v.venue_id); onClose(); }}><Cover venue={v} /><span>{v.name}</span><PriceTag venue={v} /></button></li>
        ))}
      </ul>
      {!list.length ? <p className="a-meta">{t('noResults')}</p> : null}
    </Sheet>
  );
}

function Outing() {
  const { t, lang, prefs, setPrefs, venues, start, draft, setDraft, setPlans, notify } = useStore();
  const [adding, setAdding] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const startLabel = useStartLabel();
  const { group, transport, budget } = prefs;
  const cost = useMemo(
    () => costPlan({ ...draft, venues, start, group, transport }),
    [draft, venues, start, group, transport]
  );
  const update = (key, patch) => setDraft((d) => ({ ...d, stops: d.stops.map((s) => (s.key === key ? { ...s, ...patch } : s)) }));
  const moveUp = (i) => setDraft((d) => {
    const stops = [...d.stops];
    [stops[i - 1], stops[i]] = [stops[i], stops[i - 1]];
    return { ...d, stops };
  });
  const names = cost.items.map((s) => s.venue.name);

  const share = async () => {
    const lines = [
      `${t('planName')}: ${names.join(' → ')}`,
      `${t('totalEach')}: ~${formatTaka(cost.total, lang)}`,
      `${t('groupTotal', { n: group })}: ~${formatTaka(cost.total * group, lang)}`,
      ...cost.items.map((s) => `${s.venue.name}: ${SITE}/venues/${s.venue.slug}`),
    ];
    const result = await shareText({ title: t('planName'), text: lines.join('\n') });
    if (result === 'copied') notify(t('copied'));
  };
  const save = () => {
    setPlans((all) => [{ id: crypto.randomUUID(), at: Date.now(), names, group, transport, total: cost.total, draft }, ...all].slice(0, 50));
    notify(t('planSaved'));
  };

  const add = <button type="button" className="a-btn" onClick={() => setAdding(true)}><Plus aria-hidden="true" />{t('addStop')}</button>;
  return (
    <div className="a-two">
      <div className="a-stack">
        {!cost.items.length ? <Empty title={t('planEmpty')} sub={t('planEmptySub')}>{add}</Empty> : (
          <>
            <button type="button" className="a-start" onClick={() => setPickStart(true)}><MapPin aria-hidden="true" /><span><small>{t('from')}</small>{startLabel || t('setStart')}</span></button>
            {!start ? <p className="a-note">{t('needStart')}</p> : null}
            <ol className="a-stops">
              {cost.items.map((s, i) => (
                <li key={s.key}>
                  <b>{formatNum(i + 1, lang)}</b>
                  <div>
                    <Link to={`/venues/${s.venue.slug}`}>{s.venue.name}</Link>
                    <p className="a-cost"><PriceTag venue={s.venue} /><span>{translateArea(s.venue.area, lang)}</span></p>
                    <label className="a-inline-field"><span>{t('yourPrice')}</span><input type="number" inputMode="numeric" min="0" max="100000" value={s.own} placeholder={s.venue.spend ?? ''} onChange={(e) => update(s.key, { own: e.target.value })} /></label>
                  </div>
                  <div className="a-stop-actions">
                    {i > 0 ? <button type="button" className="a-icon-btn" aria-label={`${t('up')}: ${s.venue.name}`} onClick={() => moveUp(i)}><ArrowUp aria-hidden="true" /></button> : null}
                    <button type="button" className="a-icon-btn" aria-label={`${t('remove')}: ${s.venue.name}`} onClick={() => setDraft((d) => ({ ...d, stops: d.stops.filter((x) => x.key !== s.key) }))}><Trash2 aria-hidden="true" /></button>
                  </div>
                </li>
              ))}
            </ol>
            {cost.items.length < 5 ? add : null}
          </>
        )}
      </div>
      {cost.items.length ? (
        <div className="a-stack">
          <section className="a-receipt">
            <p>{t('totalEach')}</p>
            <p className="a-big-taka">{formatTaka(cost.total, lang)}</p>
            {budget !== null ? <p className={cost.total > budget ? 'is-over' : 'is-ok'}>{t(cost.total > budget ? 'over' : 'left', { n: formatTaka(Math.abs(budget - cost.total), lang) })}</p> : null}
            <dl>
              <div><dt>{t('atVenue')}</dt><dd>{formatTaka(cost.spend, lang)}{cost.hasUnknown ? ' +?' : ''}</dd></div>
              <div><dt>{t('transport')}{cost.km ? <small> {t('roadKm', { n: Number(cost.km.toFixed(1)) })}</small> : null}</dt><dd>~{formatTaka(cost.ride, lang)}</dd></div>
              <div><dt>{t('groupTotal', { n: group })}</dt><dd>{formatTaka(cost.total * group, lang)}</dd></div>
            </dl>
            <p className="a-meta">{t('estNote')}</p>
          </section>
          <Stepper label={t('people')} value={group} onChange={(n) => setPrefs({ group: n })} />
          <Choice wrap label={t('transport')} value={transport} onChange={(id) => setPrefs({ transport: id })} options={MODE_IDS.map((id) => ({ id, label: t.mode(id) }))} />
          {start ? <Toggle label={t('returnTrip')} checked={draft.returnTrip} onChange={(returnTrip) => setDraft((d) => ({ ...d, returnTrip }))} /> : null}
          <div className="a-field"><span>{t('budget')}: <strong>{budget === null ? t('noLimit') : formatTaka(budget, lang)}</strong></span><BudgetSlider label={t('budget')} value={budget} onChange={(b) => setPrefs({ budget: b })} /></div>
          <div className="a-actions">
            <button type="button" className="a-btn" onClick={save}>{t('savePlan')}</button>
            <button type="button" className="a-btn is-quiet" onClick={share}>{t('share')}</button>
            <button type="button" className="a-btn is-quiet" onClick={() => setDraft((d) => ({ ...d, stops: [] }))}>{t('clear')}</button>
          </div>
        </div>
      ) : null}
      <AddStop open={adding} onClose={() => setAdding(false)} />
      <StartSheet open={pickStart} onClose={() => setPickStart(false)} />
    </div>
  );
}

function SplitBill() {
  const { t, lang, prefs, setPrefs, notify } = useStore();
  const [bill, setBill] = useState('');
  const [vat, setVat] = useState('');
  const [tip, setTip] = useState('');
  const num = (v) => Math.max(0, Number(v) || 0);
  const total = num(bill) * (1 + Math.min(100, num(vat)) / 100) + num(tip);
  const each = Math.ceil(total / prefs.group);
  const Field = (label, value, set) => (
    <label className="a-field"><span>{label}</span><input type="number" inputMode="decimal" min="0" value={value} onChange={(e) => set(e.target.value)} /></label>
  );
  return (
    <div className="a-two">
      <div className="a-stack">
        {Field(t('billTotal'), bill, setBill)}
        <div className="a-pair">{Field(t('vat'), vat, setVat)}{Field(t('tip'), tip, setTip)}</div>
        <Stepper label={t('people')} value={prefs.group} onChange={(group) => setPrefs({ group })} />
      </div>
      <section className="a-receipt">
        <p>{t('eachPays')}</p>
        <p className="a-big-taka" aria-live="polite">{formatTaka(each, lang)}</p>
        <dl><div><dt>{t('groupTotal', { n: prefs.group })}</dt><dd>{formatTaka(total, lang)}</dd></div></dl>
        <p className="a-meta">{t('roundedUp')}</p>
        <button type="button" className="a-btn is-quiet" disabled={!total} onClick={async () => {
          const result = await shareText({ title: t('split'), text: `${t('groupTotal', { n: prefs.group })}: ${formatTaka(total, lang)}\n${t('eachPays')}: ${formatTaka(each, lang)}` });
          if (result === 'copied') notify(t('copied'));
        }}>{t('share')}</button>
      </section>
    </div>
  );
}

export default function PlanScreen() {
  const { t } = useStore();
  const [tab, setTab] = useState('outing');
  return (
    <div className="a-page">
      <TopBar title={t('plan')} />
      <Choice label={<span className="sr-only">{t('plan')}</span>} value={tab} onChange={setTab} options={[{ id: 'outing', label: t('outing') }, { id: 'split', label: t('split') }]} />
      {tab === 'outing' ? <NeedsVenues><Outing /></NeedsVenues> : <SplitBill />}
    </div>
  );
}
