import React, { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Check, LocateFixed, Minus, Plus, X } from 'lucide-react';
import { CATEGORY_META, categoryIconSvg, categoryKey } from '../lib/categories.js';
import { formatNum, formatTaka, translateArea, translateCategory } from '../i18n/translations.js';
import { appFetch, useStore } from './store.jsx';

export const CATS = ['food', 'gaming', 'sports', 'creative', 'outdoor'];

/* ---- Rickshaw-art covers: painted panel, sun rays, scalloped frame, category emblem ---- */
const PANELS = [
  ['#ff2e88', '#ffd23f', '#1f8fd1'], ['#1f8fd1', '#ffd23f', '#ff2e88'], ['#2f9e4f', '#ffe27a', '#e0357c'],
  ['#ffb01f', '#fff1b8', '#d81b6a'], ['#6b4fe0', '#ffd23f', '#ff5fa2'], ['#e4502e', '#ffe27a', '#1c7f8c'],
];
const hashOf = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const RAYS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  const b = a + Math.PI / 16;
  const p = (t) => `${(100 + Math.cos(t) * 180).toFixed(1)} ${(66 + Math.sin(t) * 180).toFixed(1)}`;
  return `M100 66 L${p(a)} L${p(b)}Z`;
}).join('');
const SCALLOPS = Array.from({ length: 11 }, (_, i) => `M${i * 20 - 10} 120 a10 10 0 0 1 20 0Z`).join('');

function Flower({ x, y, r, petal, heart }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#14181f" strokeWidth="1.6">
      {[0, 72, 144, 216, 288].map((d) => (
        <ellipse key={d} cx="0" cy={-r} rx={r * 0.62} ry={r} fill={petal} transform={`rotate(${d})`} />
      ))}
      <circle r={r * 0.55} fill={heart} />
    </g>
  );
}

export function Cover({ venue, className = '' }) {
  const key = categoryKey(venue);
  const h = hashOf(venue.venue_id || venue.name);
  const [ground, ray, accent] = PANELS[h % PANELS.length];
  const flip = h % 2 ? 1 : -1;
  return (
    <div className={`a-cover ${className}`} aria-hidden="true">
      <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice">
        <rect width="200" height="120" fill={ground} />
        <path d={RAYS} fill={ray} opacity="0.55" transform={`rotate(${h % 22} 100 66)`} />
        <path d={SCALLOPS} fill={accent} stroke="#14181f" strokeWidth="1.6" />
        <Flower x={100 + flip * 74} y={88} r={11} petal="#fffdf9" heart={ray} />
        <Flower x={100 - flip * 78} y={24} r={7} petal={accent} heart="#fffdf9" />
        <circle cx="100" cy="58" r="33" fill="#fffdf9" stroke="#14181f" strokeWidth="2.6" />
        <circle cx="100" cy="58" r="27" fill={CATEGORY_META[key].color} stroke="#14181f" strokeWidth="1.6" />
      </svg>
      {/* Trusted, bundled icon markup */}
      <span className="a-cover-icon" dangerouslySetInnerHTML={{ __html: categoryIconSvg(key) }} />
    </div>
  );
}

export const CatIcon = ({ id, color }) => (
  <span className="a-cat-icon" style={{ '--c': color || CATEGORY_META[id]?.color }} dangerouslySetInnerHTML={{ __html: categoryIconSvg(id) }} />
);

/* ---- Layout pieces ---- */
export function TopBar({ title, back = false, children }) {
  const navigate = useNavigate();
  const { t } = useStore();
  return (
    <header className="a-top">
      {back ? (
        <button type="button" className="a-icon-btn" aria-label={t('back')} onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))}>
          <ArrowLeft aria-hidden="true" />
        </button>
      ) : null}
      <h1>{title}</h1>
      <div className="a-top-actions">{children}</div>
    </header>
  );
}

export function Empty({ title, sub, children }) {
  return (
    <div className="a-empty">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <rect x="6" y="6" width="50" height="50" rx="16" fill="#ff2e88" stroke="#14181f" strokeWidth="3" transform="rotate(-6 32 32)" />
        <rect x="21" y="20" width="7" height="24" rx="3.5" fill="#fffdf9" transform="rotate(-6 32 32)" />
        <rect x="35" y="20" width="7" height="24" rx="3.5" fill="#ffd23f" transform="rotate(-6 32 32)" />
      </svg>
      <h2>{title}</h2>
      {sub ? <p>{sub}</p> : null}
      {children}
    </div>
  );
}

export const Skeleton = ({ rows = 4 }) => (
  <div className="a-stack" aria-busy="true">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="a-skel" />)}
  </div>
);

/** Loading, first-run-offline and error handling for screens that need the venue list. */
export function NeedsVenues({ children }) {
  const { venues, status, refresh, t } = useStore();
  if (venues.length) return children;
  if (status === 'loading') return <Skeleton />;
  return (
    <Empty title={t('loadFail')}>
      <button type="button" className="a-btn" onClick={refresh}>{t('retry')}</button>
    </Empty>
  );
}

export function Sheet({ open, onClose, title, children, footer }) {
  const ref = useRef(null);
  const id = useId();
  const { t } = useStore();
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="a-sheet" aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      {open ? (
        <div className="a-sheet-in">
          <div className="a-sheet-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="a-icon-btn" aria-label={t('close')} onClick={() => ref.current.close()}><X aria-hidden="true" /></button>
          </div>
          <div className="a-sheet-body">{children}</div>
          {footer ? <div className="a-sheet-foot">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}

export function Confirm({ open, onClose, title, text, action, onConfirm }) {
  const { t } = useStore();
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={
      <>
        <button type="button" className="a-btn is-quiet" onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="a-btn is-danger" onClick={() => { onClose(); onConfirm(); }}>{action}</button>
      </>
    }>
      <p>{text}</p>
    </Sheet>
  );
}

/* ---- Controls ---- */
export function Choice({ label, options, value, onChange, wrap = false }) {
  const name = useId();
  return (
    <fieldset className={`a-choice ${wrap ? 'is-wrap' : ''}`}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={String(o.id)} className={value === o.id ? 'is-on' : ''}>
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({ label, sub, checked, onChange }) {
  return (
    <label className="a-toggle">
      <span><strong>{label}</strong>{sub ? <small>{sub}</small> : null}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Stepper({ label, value, onChange, min = 1, max = 30 }) {
  const { lang } = useStore();
  return (
    <div className="a-stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        <button type="button" aria-label={`${label} −1`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus aria-hidden="true" /></button>
        <output aria-live="polite">{formatNum(value, lang)}</output>
        <button type="button" aria-label={`${label} +1`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus aria-hidden="true" /></button>
      </div>
    </div>
  );
}

export const BUDGET_MAX = 2000;
/** Slider from ৳0 to ৳2,000; the far right means "any budget" (null). */
export function BudgetSlider({ value, onChange, label }) {
  const { lang, t } = useStore();
  const pos = value === null ? BUDGET_MAX + 50 : Math.min(value, BUDGET_MAX);
  const text = value === null ? t('noLimit') : `${formatTaka(value, lang)} ${t('perPerson')}`;
  return (
    <input
      type="range" className="a-range" min="0" max={BUDGET_MAX + 50} step="50" value={pos} aria-label={label} aria-valuetext={text}
      style={{ '--fill': `${(pos / (BUDGET_MAX + 50)) * 100}%` }}
      onChange={(e) => onChange(Number(e.target.value) > BUDGET_MAX ? null : Number(e.target.value))}
    />
  );
}

/* ---- Venues ---- */
export function PriceTag({ venue }) {
  const { lang, t } = useStore();
  const v = venue;
  if (v.is_genuinely_free) return <span className="a-price is-free">{t('free')}</span>;
  if (v.spend === null || v.spend === undefined) return <span className="a-price is-unknown">{t('priceUnknown')}</span>;
  return <span className="a-price">{v.price_status === 'ESTIMATED' ? '~' : ''}{formatTaka(v.spend, lang)}</span>;
}

export function SaveButton({ id }) {
  const { savedIds, toggleSaved, t } = useStore();
  const on = savedIds.includes(id);
  return (
    <button type="button" className={`a-icon-btn a-save ${on ? 'is-on' : ''}`} aria-pressed={on} aria-label={t('save')} onClick={() => toggleSaved(id)}>
      <Bookmark aria-hidden="true" fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}

export function VenueCard({ venue: v, why, tile = false, onOpen, children }) {
  const { lang, t } = useStore();
  const navigate = useNavigate();
  const go = onOpen || (() => navigate(`/venues/${v.slug}`));
  return (
    <article className={`a-card ${tile ? 'is-tile' : ''}`}>
      <Cover venue={v} />
      <div className="a-card-main">
        <h3><button type="button" className="a-card-link" onClick={go}>{v.name}</button></h3>
        <p className="a-meta">
          {translateArea(v.area, lang)}
          {v.km !== null && v.km !== undefined ? <>, {t('km', { n: Number(v.km.toFixed(1)) })}</> : <>, {translateCategory(v.category, lang)}</>}
        </p>
        <p className="a-cost">
          <PriceTag venue={v} />
          {v.ride && v.total !== null ? <span>{t('withRide', { n: formatTaka(v.total, lang) })}</span> : null}
        </p>
        {why ? <p className="a-why">{why}</p> : null}
        {children}
      </div>
      <SaveButton id={v.venue_id} />
    </article>
  );
}

/* ---- Starting point ---- */
export function useStartLabel() {
  const { start, lang, t } = useStore();
  if (!start) return '';
  if (start.type === 'gps') return start.label ? `${t('nearMe')} (${translateArea(start.label, lang)})` : t('nearMe');
  return translateArea(start.label, lang);
}

export function PlaceOptions({ onPicked }) {
  const { areas, campuses, home, gps, setHome, setGps, lang, t } = useStore();
  const pick = (p) => { setGps(null); setHome(p); onPicked?.(); };
  const isOn = (label) => !gps && home?.label === label;
  return (
    <>
      <h3 className="a-label">{t('campuses')}</h3>
      <div className="a-chips">
        {campuses.map((c) => (
          <button key={c.slug} type="button" className={`a-chip ${isOn(c.short_name) ? 'is-on' : ''}`} aria-pressed={isOn(c.short_name)}
            onClick={() => pick({ type: 'campus', label: c.short_name, lat: c.latitude, lng: c.longitude })}>{c.short_name}</button>
        ))}
      </div>
      <h3 className="a-label">{t('areas')}</h3>
      <div className="a-chips">
        {areas.map((a) => (
          <button key={a.slug} type="button" className={`a-chip ${isOn(a.name) ? 'is-on' : ''}`} aria-pressed={isOn(a.name)}
            onClick={() => pick({ type: 'area', label: a.name, lat: a.center_lat, lng: a.center_lng })}>{translateArea(a.name, lang)}</button>
        ))}
      </div>
    </>
  );
}

export function StartSheet({ open, onClose }) {
  const { locate, start, setHome, setGps, t } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const useGps = async () => {
    setBusy(true);
    setError('');
    try {
      await locate();
      onClose();
    } catch {
      setError(t('locDenied'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('startTitle')}>
      <p className="a-meta">{t('obLocSub')}</p>
      <button type="button" className="a-btn is-wide" disabled={busy} onClick={useGps}>
        <LocateFixed aria-hidden="true" />{busy ? t('finding') : t('useGps')}
      </button>
      {error ? <p className="a-error" role="alert">{error}</p> : null}
      <PlaceOptions onPicked={onClose} />
      {start ? <button type="button" className="a-link" onClick={() => { setGps(null); setHome(null); onClose(); }}>{t('clearStart')}</button> : null}
    </Sheet>
  );
}

/* ---- Reporting ---- */
const REASONS = {
  review: ['offensive', 'hate', 'sexual', 'dangerous', 'spam', 'privacy', 'other'],
  ai_reply: ['offensive', 'hate', 'sexual', 'dangerous', 'wrong_info', 'other'],
  venue: ['wrong_price', 'closed', 'wrong_info', 'other'],
};
export function ReportSheet({ target, onClose }) {
  const { t, notify } = useStore();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setReason(''); setDetails(''); setError(''); }, [target]);
  const send = async () => {
    setBusy(true);
    setError('');
    try {
      await appFetch('/api/public/reports', {
        method: 'POST',
        body: { target_type: target.type, target_id: target.id, content: target.content, reason, details },
      });
      onClose();
      notify(t('reported'));
    } catch (err) {
      setError(err.status ? err.message : t('needNet'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={Boolean(target)} onClose={onClose} title={t('report')} footer={
      <button type="button" className="a-btn is-wide" disabled={!reason || busy} onClick={send}>{t('sendReport')}</button>
    }>
      {target ? (
        <>
          <Choice wrap label={t('reportWhy')} value={reason} onChange={setReason} options={REASONS[target.type].map((r) => ({ id: r, label: t(`r_${r}`) }))} />
          <label className="a-field"><span>{t('details')}</span><textarea rows="3" maxLength="500" value={details} onChange={(e) => setDetails(e.target.value)} /></label>
          {target.type === 'ai_reply' ? <p className="a-meta">{t('reportAiNote')}</p> : null}
          {error ? <p className="a-error" role="alert">{error}</p> : null}
        </>
      ) : null}
    </Sheet>
  );
}

export const Tick = () => <Check aria-hidden="true" />;
