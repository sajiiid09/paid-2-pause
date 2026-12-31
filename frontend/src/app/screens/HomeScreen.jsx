import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Settings, Sparkles } from 'lucide-react';
import { formatTaka, translateCategory } from '../../i18n/translations.js';
import { filterVenues, useStore } from '../store.jsx';
import { BudgetSlider, CATS, CatIcon, NeedsVenues, StartSheet, Stepper, VenueCard, useStartLabel } from '../ui.jsx';

function Row({ title, to, venues }) {
  const { t } = useStore();
  return (
    <section>
      <div className="a-row-head"><h2>{title}</h2><Link to={to}>{t('seeAll')}</Link></div>
      <div className="a-scroll">{venues.map((v) => <VenueCard key={v.venue_id} venue={v} tile />)}</div>
    </section>
  );
}

export default function HomeScreen() {
  const { t, lang, prefs, setPrefs, venues, start, campuses, setHome, setGps } = useStore();
  const navigate = useNavigate();
  const startLabel = useStartLabel();
  const [pickStart, setPickStart] = useState(false);
  const [question, setQuestion] = useState('');

  const fits = useMemo(
    () => filterVenues(venues, { budget: prefs.budget, interests: prefs.interests, sort: 'best' }),
    [venues, prefs.budget, prefs.interests]
  );
  const paid = fits.filter((v) => !v.is_genuinely_free); // free places have their own row
  const free = useMemo(() => filterVenues(venues, { free: true, sort: start ? 'near' : 'best' }), [venues, start]);

  return (
    <div className="a-page a-home">
      <header className="a-hello">
        <button type="button" className="a-start" onClick={() => setPickStart(true)}>
          <MapPin aria-hidden="true" /><span><small>{t('from')}</small>{startLabel || t('setStart')}</span>
        </button>
        <Link to="/settings" className="a-icon-btn a-not-rail" aria-label={t('settings')}><Settings aria-hidden="true" /></Link>
      </header>

      <section className="a-pocket">
        <h1>{t('pocket')}</h1>
        <p className="a-big-taka">{prefs.budget === null ? t('noLimit') : <>{formatTaka(prefs.budget, lang)} <small>{t('perPerson')}</small></>}</p>
        <BudgetSlider label={t('budget')} value={prefs.budget} onChange={(budget) => setPrefs({ budget })} />
        <div className="a-pocket-foot">
          <Stepper label={t('people')} value={prefs.group} onChange={(group) => setPrefs({ group })} />
          <Link to="/explore?view=list" className="a-btn">{t(start ? 'fitsT' : 'fits', { n: fits.length })}<ArrowRight aria-hidden="true" /></Link>
        </div>
      </section>

      <form className="a-ask-box" onSubmit={(e) => { e.preventDefault(); navigate('/ask', { state: { q: question.trim() } }); }}>
        <label htmlFor="home-ask">{t('askTitle')}</label>
        <div>
          <input id="home-ask" value={question} maxLength="500" enterKeyHint="send" placeholder={t('askHint')} onChange={(e) => setQuestion(e.target.value)} />
          <button type="submit" className="a-icon-btn is-solid" aria-label={t('ask')}><Sparkles aria-hidden="true" /></button>
        </div>
      </form>

      <nav className="a-cats" aria-label={t('kind')}>
        {CATS.map((c) => <Link key={c} to={`/explore?view=list&cat=${c}`}><CatIcon id={c} />{translateCategory(c, lang)}</Link>)}
      </nav>

      <NeedsVenues>
        {paid.length ? <Row title={t(start ? 'nearYou' : 'goodPicks')} to="/explore?view=list" venues={paid.slice(0, 10)} /> : <p className="a-note">{t('noneFit')}</p>}
        <Row title={t('freeTitle')} to="/explore?view=list&free=1" venues={free.slice(0, 10)} />
        <section>
          <div className="a-row-head"><h2>{t('campusTitle')}</h2></div>
          <div className="a-chips">
            {campuses.map((c) => (
              <button key={c.slug} type="button" className="a-chip" onClick={() => {
                setGps(null);
                setHome({ type: 'campus', label: c.short_name, lat: c.latitude, lng: c.longitude });
                navigate('/explore?view=list&sort=near');
              }}>{c.short_name}</button>
            ))}
          </div>
        </section>
      </NeedsVenues>
      <StartSheet open={pickStart} onClose={() => setPickStart(false)} />
    </div>
  );
}
