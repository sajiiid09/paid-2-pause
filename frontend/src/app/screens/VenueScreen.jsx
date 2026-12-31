import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, Flag, MapPin, Navigation, Phone, Plus, Share2, Star } from 'lucide-react';
import InteractiveMap from '../../components/InteractiveMap.jsx';
import PriceStatusBadge from '../../components/PriceStatusBadge.jsx';
import { formatNum, formatTaka, translateArea, translateCategory } from '../../i18n/translations.js';
import { shareText } from '../../native.js';
import { appFetch, cleanVenue, read, useStore, write } from '../store.jsx';
import { MODE_IDS } from '../strings.js';
import { Choice, Cover, Empty, PriceTag, ReportSheet, SaveButton, Sheet, Skeleton, Stepper, TopBar, VenueCard } from '../ui.jsx';

const KEEP_OFFLINE = 25;
const MY_REVIEWS = 'my_reviews';
function remember(venue) {
  const all = read('details', []).filter((v) => v.slug !== venue.slug);
  write('details', [venue, ...all].slice(0, KEEP_OFFLINE));
}
const httpUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

function Lines({ title, items, limit = 8 }) {
  const { t } = useStore();
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="a-menu">{(all ? items : items.slice(0, limit)).map((i) => <li key={i.id}><span>{i.name}{i.sub ? <small>{i.sub}</small> : null}</span><b>{i.price}</b></li>)}</ul>
      {!all && items.length > limit ? <button type="button" className="a-link" onClick={() => setAll(true)}>{t('showAll', { n: items.length })}</button> : null}
    </section>
  );
}

function ReviewForm({ venue, open, onClose, onPosted }) {
  const { t, notify } = useStore();
  const [form, setForm] = useState({ name: '', spend: '', note: '', rating: 0, agree: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const spend = Number(form.spend);
    if (!name || /\s/.test(name)) return setError(t('oneName'));
    if (form.spend === '' || !(spend >= 0 && spend <= 100000)) return setError(t('badSpend'));
    setBusy(true);
    setError('');
    try {
      const res = await appFetch(`/api/public/venues/${encodeURIComponent(venue.slug)}/reviews`, {
        method: 'POST',
        body: { first_name: name, spend_bdt: spend, comment: form.note, rating: form.rating || null, accepted_terms: form.agree },
      });
      write(MY_REVIEWS, [...read(MY_REVIEWS, []), res.review.review_id]);
      onPosted(res);
      notify(t(res.review.status === 'published' ? 'posted' : 'pending'));
      setForm({ name: '', spend: '', note: '', rating: 0, agree: false });
      onClose();
    } catch (err) {
      setError(err.status ? err.message : t('needNet'));
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('writeReview')}>
      <form className="a-stack" onSubmit={submit}>
        <label className="a-field"><span>{t('firstName')}</span><input required maxLength="30" autoComplete="given-name" value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="a-field"><span>{t('spentEach')}</span><input required type="number" inputMode="numeric" min="0" max="100000" value={form.spend} onChange={(e) => set({ spend: e.target.value })} /></label>
        <label className="a-field"><span>{t('note')}</span><textarea rows="2" maxLength="280" value={form.note} onChange={(e) => set({ note: e.target.value })} /></label>
        <div className="a-field"><span>{t('rating')}</span>
          <div className="a-stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n}/5`} aria-pressed={form.rating === n} onClick={() => set({ rating: form.rating === n ? 0 : n })}><Star aria-hidden="true" fill={n <= form.rating ? 'var(--color-sun)' : 'none'} /></button>)}</div>
        </div>
        <label className="a-check"><input type="checkbox" required checked={form.agree} onChange={(e) => set({ agree: e.target.checked })} /><span>{t('agreeRules')} <Link to="/legal/terms">{t('readRules')}</Link></span></label>
        {error ? <p className="a-error" role="alert">{error}</p> : null}
        <button type="submit" className="a-btn is-wide" disabled={busy}>{busy ? t('posting') : t('post')}</button>
      </form>
    </Sheet>
  );
}

export default function VenueScreen() {
  const { slug } = useParams();
  const { t, lang, prefs, setPrefs, price, start, addStop, blocked, setBlocked, status, notify } = useStore();
  const [raw, setRaw] = useState(() => read('details', []).find((v) => v.slug === slug) || null);
  const [failed, setFailed] = useState('');
  const [tries, setTries] = useState(0);
  const [writing, setWriting] = useState(false);
  const [reporting, setReporting] = useState(null);
  const [mine, setMine] = useState(() => read(MY_REVIEWS, []));

  useEffect(() => {
    let live = true;
    setFailed('');
    setRaw(read('details', []).find((v) => v.slug === slug) || null);
    appFetch(`/api/public/venues/${encodeURIComponent(slug)}`)
      .then(({ venue }) => {
        const clean = cleanVenue(venue);
        remember(clean);
        if (live) setRaw(clean);
      })
      .catch((err) => live && setFailed(err.status === 404 ? t('noResults') : t('needNet')));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, tries]);

  if (!raw) {
    return (
      <div className="a-page"><TopBar back title="" />
        {failed ? <Empty title={failed}><button type="button" className="a-btn" onClick={() => setTries((n) => n + 1)}>{t('retry')}</button></Empty> : <Skeleton rows={3} />}
      </div>
    );
  }

  const v = price(raw);
  const reviews = (v.reviews || []).filter((r) => !blocked.some((b) => b.key === r.author_key));
  const spends = reviews.map((r) => Number(r.spend_bdt));
  const average = spends.length ? spends.reduce((a, b) => a + b, 0) / spends.length : null;
  const directions = v.latitude !== null
    ? `https://www.google.com/maps/dir/?api=1&destination=${v.latitude},${v.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name} ${v.area} Dhaka`)}`;
  const perUnit = (unit) => (unit === 'per_person' || unit === 'free' ? '' : unit.replace(/_/g, ' '));

  const removeReview = async (id) => {
    try {
      await appFetch(`/api/public/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setRaw((x) => ({ ...x, reviews: x.reviews.filter((r) => r.review_id !== id) }));
      notify(t('deleted'));
    } catch (err) {
      notify(err.status ? err.message : t('needNet'));
    }
  };

  return (
    <div className="a-page a-venue">
      <TopBar back title="">
        <button type="button" className="a-icon-btn" aria-label={t('share')} onClick={async () => {
          const result = await shareText({ title: v.name, text: `${v.name}: https://paid2pause.sajiid.me/venues/${v.slug}` });
          if (result === 'copied') notify(t('copied'));
        }}><Share2 aria-hidden="true" /></button>
        <SaveButton id={v.venue_id} />
      </TopBar>
      <div className="a-two">
        <div className="a-stack">
          <Cover venue={v} className="is-hero" />
          <div>
            <h1>{v.name}</h1>
            <p className="a-meta">{translateCategory(v.category, lang)}, {translateArea(v.area, lang)}{v.km !== null ? `, ${t('km', { n: Number(v.km.toFixed(1)) })}` : ''}</p>
          </div>
          {v.description ? <p>{v.description}</p> : null}
          <div className="a-actions">
            <a className="a-btn" href={directions} target="_blank" rel="noopener noreferrer"><Navigation aria-hidden="true" />{t('directions')}</a>
            <button type="button" className="a-btn is-quiet" onClick={() => addStop(v.venue_id)}><Plus aria-hidden="true" />{t('addPlan')}</button>
          </div>

          <section className="a-receipt">
            <h2>{t('costTitle')}</h2>
            <dl>
              <div><dt>{t('atVenue')} <PriceStatusBadge status={v.price_status} /></dt><dd><PriceTag venue={v} /></dd></div>
              {v.ride !== null ? <div><dt>{t('ride')}<small> {t.mode(prefs.transport)}</small></dt><dd>~{formatTaka(v.ride, lang)}</dd></div> : null}
              {v.total !== null ? <div className="is-total"><dt>{t('totalEach')}</dt><dd>{formatTaka(v.total, lang)}</dd></div> : null}
              {v.total !== null ? <div><dt>{t('groupTotal', { n: prefs.group })}</dt><dd>{formatTaka(v.total * prefs.group, lang)}</dd></div> : null}
            </dl>
            <Stepper label={t('people')} value={prefs.group} onChange={(group) => setPrefs({ group })} />
            {start ? <Choice wrap label={t('transport')} value={prefs.transport} onChange={(transport) => setPrefs({ transport })} options={MODE_IDS.map((id) => ({ id, label: t.mode(id) }))} /> : null}
            <p className="a-meta">{t('estNote')} {v.last_verified ? t('lastChecked', { d: v.last_verified }) : ''}</p>
          </section>

          <Lines title={t('offers')} items={(v.offers || []).map((o) => ({ id: o.offer_id, name: o.title, sub: o.terms || o.description, price: '' }))} />
          <Lines title={t('activities')} items={(v.activities || []).map((a) => ({ id: a.activity_id, name: a.activity_name, sub: perUnit(a.pricing_unit), price: a.pricing_unit === 'free' ? t('free') : a.min_price !== null ? formatTaka(a.min_price, lang) : t('priceUnknown') }))} />
          <Lines title={t('menu')} items={(v.menu_items || []).map((m) => ({ id: m.item_id, name: m.item_name, price: m.price !== null ? formatTaka(m.price, lang) : t('priceUnknown') }))} />
        </div>

        <div className="a-stack">
          <section className="a-facts">
            <p><MapPin aria-hidden="true" /><span>{v.address || translateArea(v.area, lang)}</span></p>
            {v.opening_hours ? <p><b>{t('hours')}</b><span>{v.opening_hours}</span></p> : null}
            {v.phone ? <a href={`tel:${v.phone.replace(/[^\d+]/g, '')}`}><Phone aria-hidden="true" />{t('call')}</a> : null}
            {httpUrl(v.website) ? <a href={httpUrl(v.website)} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />{t('website')}</a> : null}
            <button type="button" className="a-link" onClick={() => setReporting({ type: 'venue', id: v.venue_id })}><Flag aria-hidden="true" />{t('wrongInfo')}</button>
          </section>
          {status === 'ready' && v.latitude !== null ? <InteractiveMap key={v.venue_id} venues={[v]} height="220px" hideLegendBar showPopup={false} /> : null}

          <section>
            <div className="a-row-head"><h2>{t('reviews')}</h2>{average !== null ? <span className="a-price">{t('avg', { n: formatTaka(average, lang) })}</span> : null}</div>
            {!reviews.length ? <p className="a-meta">{t('noReviews')}</p> : null}
            {reviews.map((r) => (
              <article key={r.review_id} className="a-review">
                <p><strong>{r.first_name}</strong>{mine.includes(r.review_id) ? ` (${t('yours')})` : ''} <b>{formatTaka(r.spend_bdt, lang)}</b>{r.rating ? <span><Star aria-hidden="true" fill="var(--color-sun)" />{formatNum(r.rating, lang)}</span> : null}</p>
                {r.comment ? <p>{r.comment}</p> : null}
                <p className="a-review-actions">
                  {mine.includes(r.review_id) ? <button type="button" className="a-link" onClick={() => removeReview(r.review_id)}>{t('del')}</button> : (
                    <>
                      <button type="button" className="a-link" onClick={() => setReporting({ type: 'review', id: r.review_id })}>{t('report')}</button>
                      {r.author_key ? <button type="button" className="a-link" onClick={() => { setBlocked((all) => [...all, { key: r.author_key, name: r.first_name }]); notify(t('blockedToast')); }}>{t('block')}</button> : null}
                    </>
                  )}
                </p>
              </article>
            ))}
            <button type="button" className="a-btn is-quiet" onClick={() => setWriting(true)}>{t('writeReview')}</button>
          </section>
        </div>
      </div>
      {v.nearby_attractions?.length ? (
        <section><h2>{t('nearby')}</h2><div className="a-scroll">{v.nearby_attractions.map((n) => <VenueCard key={n.venue_id} venue={price(n)} tile />)}</div></section>
      ) : null}
      <ReviewForm venue={v} open={writing} onClose={() => setWriting(false)} onPosted={({ review }) => {
        setMine((ids) => [...ids, review.review_id]);
        if (review.status === 'published') setRaw((x) => ({ ...x, reviews: [review, ...(x.reviews || [])] }));
      }} />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </div>
  );
}
