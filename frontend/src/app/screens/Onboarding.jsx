import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LocateFixed } from 'lucide-react';
import { formatTaka } from '../../i18n/translations.js';
import { useStore } from '../store.jsx';
import { BudgetSlider, Choice, Cover, PlaceOptions } from '../ui.jsx';

const POSTERS = [
  { venue_id: 'b', category: 'food' }, { venue_id: 'e', category: 'gaming' }, { venue_id: 'c', category: 'outdoor' },
];

export default function Onboarding() {
  const { t, lang, setLang, prefs, setPrefs, home, locate, areas, notify } = useStore();
  const [step, setStep] = useState(0);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const finish = () => setPrefs({ onboarded: true });

  const allow = async () => {
    setBusy(true);
    try {
      await locate();
    } catch {
      notify(t('locDenied'));
    }
    finish();
  };

  return (
    <main className="a-onboard">
      {step === 0 ? (
        <>
          <div className="a-posters">{POSTERS.map((v) => <Cover key={v.venue_id} venue={v} />)}</div>
          <h1>{t('obHello')}</h1>
          <p>{t('obIntro')}</p>
          <Choice label={t('language')} value={lang} onChange={setLang} options={[{ id: 'en', label: 'English' }, { id: 'bn', label: 'বাংলা' }]} />
          <label className="a-check"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /><span>{t('obAge')}</span></label>
          <p className="a-meta">{t('obTerms')} <Link to="/legal/terms">{t('terms')}</Link> {t('and')} <Link to="/legal/privacy">{t('privacy')}</Link>.</p>
          <button type="button" className="a-btn is-wide" disabled={!adult} onClick={() => setStep(1)}>{t('obStart')}</button>
        </>
      ) : null}
      {step === 1 ? (
        <>
          <h1>{t('obBudget')}</h1>
          <p>{t('obBudgetSub')}</p>
          <p className="a-big-taka">{prefs.budget === null ? t('noLimit') : formatTaka(prefs.budget, lang)}</p>
          <BudgetSlider label={t('budget')} value={prefs.budget} onChange={(budget) => setPrefs({ budget })} />
          {areas.length ? <><h2>{t('obArea')}</h2><PlaceOptions /></> : null}
          <div className="a-sticky-foot">
            <button type="button" className="a-btn is-wide" onClick={() => setStep(2)}>{home || !areas.length ? t('next') : t('skip')}</button>
          </div>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <div className="a-posters is-one"><Cover venue={POSTERS[2]} /></div>
          <h1>{t('obLoc')}</h1>
          <p>{t('obLocSub')}</p>
          <button type="button" className="a-btn is-wide" disabled={busy} onClick={allow}><LocateFixed aria-hidden="true" />{busy ? t('finding') : t('obLocYes')}</button>
          <button type="button" className="a-btn is-quiet is-wide" onClick={finish}>{t('skip')}</button>
        </>
      ) : null}
    </main>
  );
}
