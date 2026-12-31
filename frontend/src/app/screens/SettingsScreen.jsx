import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MapPin } from 'lucide-react';
import { formatTaka, translateCategory } from '../../i18n/translations.js';
import { useStore } from '../store.jsx';
import { MODE_IDS } from '../strings.js';
import { BudgetSlider, CATS, Choice, Confirm, Sheet, StartSheet, Stepper, Toggle, TopBar, useStartLabel } from '../ui.jsx';

export default function SettingsScreen() {
  const { t, lang, setLang, prefs, setPrefs, gps, setGps, locate, blocked, setBlocked, setChats, clearAll, notify } = useStore();
  const [sheet, setSheet] = useState('');
  const startLabel = useStartLabel();
  const close = () => setSheet('');
  const toggleInterest = (c) =>
    setPrefs({ interests: prefs.interests.includes(c) ? prefs.interests.filter((x) => x !== c) : [...prefs.interests, c] });
  const setLocation = async (on) => {
    if (!on) {
      setGps(null);
      setPrefs({ locationOn: false });
      return;
    }
    try {
      await locate();
    } catch {
      setPrefs({ locationOn: false });
      notify(t('locDenied'));
    }
  };

  return (
    <div className="a-page is-narrow a-settings">
      <TopBar back title={t('settings')} />
      <section>
        <h2>{t('look')}</h2>
        <Choice label={t('language')} value={lang} onChange={setLang} options={[{ id: 'en', label: 'English' }, { id: 'bn', label: 'বাংলা' }]} />
        <Choice label={t('theme')} value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[{ id: 'auto', label: t('tAuto') }, { id: 'light', label: t('tLight') }, { id: 'dark', label: t('tDark') }]} />
        <Choice label={t('textSize')} value={prefs.textSize} onChange={(textSize) => setPrefs({ textSize })} options={['normal', 'large', 'larger'].map((id) => ({ id, label: t(id) }))} />
      </section>
      <section>
        <h2>{t('outingPrefs')}</h2>
        <div className="a-field"><span>{t('usualBudget')}: <strong>{prefs.budget === null ? t('noLimit') : formatTaka(prefs.budget, lang)}</strong></span><BudgetSlider label={t('usualBudget')} value={prefs.budget} onChange={(budget) => setPrefs({ budget })} /></div>
        <Stepper label={t('usualGroup')} value={prefs.group} onChange={(group) => setPrefs({ group })} />
        <Choice wrap label={t('transport')} value={prefs.transport} onChange={(transport) => setPrefs({ transport })} options={MODE_IDS.map((id) => ({ id, label: t.mode(id) }))} />
        <h3 className="a-label">{t('interests')}</h3>
        <div className="a-chips">
          {CATS.map((c) => <button key={c} type="button" className={`a-chip ${prefs.interests.includes(c) ? 'is-on' : ''}`} aria-pressed={prefs.interests.includes(c)} onClick={() => toggleInterest(c)}>{translateCategory(c, lang)}</button>)}
        </div>
        <button type="button" className="a-start" onClick={() => setSheet('start')}><MapPin aria-hidden="true" /><span><small>{t('from')}</small>{startLabel || t('setStart')}</span></button>
      </section>
      <section>
        <h2>{t('locAi')}</h2>
        <Toggle label={t('locSwitch')} sub={t('locSwitchSub')} checked={prefs.locationOn && Boolean(gps)} onChange={setLocation} />
        <Toggle label={t('aiSwitch')} sub={t('aiSwitchSub')} checked={prefs.ai === 'on'} onChange={(on) => (on ? setSheet('ai') : setPrefs({ ai: 'off' }))} />
        {prefs.ai === 'on' ? <Choice label={t('replyLen')} value={prefs.aiLength} onChange={(aiLength) => setPrefs({ aiLength })} options={['short', 'detailed'].map((id) => ({ id, label: t(id) }))} /> : null}
      </section>
      <section>
        <h2>{t('dataPrivacy')}</h2>
        <button type="button" className="a-nav-line" onClick={() => setSheet('blocked')}>{t('blockedAuthors')}<ChevronRight aria-hidden="true" /></button>
        <button type="button" className="a-nav-line" onClick={() => setSheet('chats')}>{t('clearChats')}</button>
        <button type="button" className="a-nav-line is-danger" onClick={() => setSheet('data')}>{t('clearData')}</button>
      </section>
      <section>
        <h2>{t('about')}</h2>
        {['privacy', 'terms', 'support'].map((d) => <Link key={d} className="a-nav-line" to={`/legal/${d}`}>{t(d)}<ChevronRight aria-hidden="true" /></Link>)}
        <p className="a-meta">{t('version')} {__APP_VERSION__}</p>
        <p className="a-meta">{t('credit')}</p>
      </section>

      <StartSheet open={sheet === 'start'} onClose={close} />
      <Sheet open={sheet === 'ai'} onClose={close} title={t('aiConsentTitle')} footer={
        <><button type="button" className="a-btn is-quiet" onClick={close}>{t('cancel')}</button><button type="button" className="a-btn" onClick={() => { setPrefs({ ai: 'on' }); close(); }}>{t('aiYes')}</button></>
      }><p>{t('aiConsent')}</p></Sheet>
      <Sheet open={sheet === 'blocked'} onClose={close} title={t('blockedAuthors')}>
        {blocked.length ? blocked.map((b) => (
          <div key={b.key} className="a-line"><span className="a-line-main"><strong>{b.name}</strong></span><button type="button" className="a-btn is-quiet" onClick={() => setBlocked((all) => all.filter((x) => x.key !== b.key))}>{t('unblock')}</button></div>
        )) : <p>{t('noBlocked')}</p>}
      </Sheet>
      <Confirm open={sheet === 'chats'} onClose={close} title={t('clearChats')} text={t('clearChatsAsk')} action={t('del')} onConfirm={() => { setChats([]); notify(t('cleared')); }} />
      <Confirm open={sheet === 'data'} onClose={close} title={t('clearData')} text={t('clearDataAsk')} action={t('del')} onConfirm={clearAll} />
    </div>
  );
}
