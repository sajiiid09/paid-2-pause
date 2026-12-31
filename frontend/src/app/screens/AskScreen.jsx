import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUp, Flag, Plus, SquarePen } from 'lucide-react';
import { formatTaka, translateArea } from '../../i18n/translations.js';
import { appFetch, useStore } from '../store.jsx';
import { Empty, ReportSheet, TopBar, VenueCard } from '../ui.jsx';

const MAX_CHATS = 20;

function Understood({ data }) {
  const { t, lang } = useStore();
  const parts = [
    data.free ? t('free') : data.budget_bdt !== null ? `${formatTaka(data.budget_bdt, lang)} ${t('perPerson')}` : '',
    data.group ? `${t('people')}: ${new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en').format(data.group)}` : '',
    data.area ? translateArea(data.area, lang) : '',
  ].filter(Boolean);
  return parts.length ? <p className="a-understood"><span>{t('understood')}</span>{parts.map((p) => <b key={p}>{p}</b>)}</p> : null;
}

function Answer({ msg, onReport, onAsk }) {
  const { t, addStop } = useStore();
  return (
    <div className="a-answer">
      <p className="a-bubble">{msg.text}</p>
      {msg.picks?.length ? (
        <div className="a-stack">
          {msg.picks.map((p) => (
            <VenueCard key={p.venue.venue_id} why={p.why}
              venue={{ ...p.venue, km: p.venue.distance_km, spend: p.spend_bdt, ride: p.transport_bdt, total: p.total_bdt }}>
              <button type="button" className="a-link" onClick={() => addStop(p.venue.venue_id)}><Plus aria-hidden="true" />{t('addPlan')}</button>
            </VenueCard>
          ))}
        </div>
      ) : null}
      {msg.understood ? <Understood data={msg.understood} /> : null}
      {msg.followUp ? <button type="button" className="a-chip" onClick={onAsk}>{msg.followUp}</button> : null}
      <p className="a-answer-foot">
        <span>{t(msg.source === 'ai' ? 'aiLabel' : 'plainLabel')}</span>
        <button type="button" className="a-link" onClick={onReport}><Flag aria-hidden="true" />{t('report')}</button>
      </p>
    </div>
  );
}

export default function AskScreen() {
  const { t, lang, prefs, setPrefs, chats, setChats, start } = useStore();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [chatId, setChatId] = useState(() => params.get('chat') || crypto.randomUUID());
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(null);
  const lastMine = useRef(null);
  const inputRef = useRef(null);
  const messages = chats.find((c) => c.id === chatId)?.messages || [];

  const append = (msg) =>
    setChats((all) => {
      const current = all.find((c) => c.id === chatId) || { id: chatId, title: msg.text.slice(0, 80), messages: [] };
      return [{ ...current, at: Date.now(), messages: [...current.messages, msg] }, ...all.filter((c) => c.id !== chatId)].slice(0, MAX_CHATS);
    });

  const ask = async (question, isRetry = false) => {
    const message = question.trim();
    if (!message || busy) return;
    setText('');
    setError('');
    setBusy(true);
    const earlier = isRetry ? messages.slice(0, -1) : messages;
    if (!isRetry) append({ role: 'user', text: message });
    try {
      const res = await appFetch('/api/public/ai/ask', {
        method: 'POST',
        body: {
          message,
          lang,
          length: prefs.aiLength,
          use_ai: prefs.ai === 'on',
          budget: prefs.budget,
          group: prefs.group,
          transport: prefs.transport,
          interests: prefs.interests,
          origin: start ? { lat: start.lat, lng: start.lng, area: start.label } : null,
          history: earlier.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        },
      });
      append({ role: 'guide', id: res.id, question: message, text: res.reply, picks: res.picks, followUp: res.follow_up, source: res.source, understood: res.understood });
    } catch (err) {
      setError(err.status ? err.message : t('needNet'));
    } finally {
      setBusy(false);
    }
  };

  // A question typed on Home arrives here once.
  const handed = useRef(false);
  useEffect(() => {
    const q = location.state?.q;
    if (!q || handed.current) return;
    if (prefs.ai === 'ask') {
      setText(q);
    } else {
      handed.current = true;
      ask(q);
    }
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    lastMine.current?.scrollIntoView({ block: 'start' });
  }, [messages.length, busy]);

  const newChat = () => { setParams({}, { replace: true }); setChatId(crypto.randomUUID()); setError(''); };
  const lastQuestion = messages.at(-1)?.role === 'user' ? messages.at(-1).text : '';

  if (prefs.ai === 'ask') {
    return (
      <div className="a-page is-narrow">
        <TopBar title={t('aiConsentTitle')} />
        <p className="a-consent">{t('aiConsent')}</p>
        <button type="button" className="a-btn is-wide" onClick={() => setPrefs({ ai: 'on' })}>{t('aiYes')}</button>
        <button type="button" className="a-btn is-quiet is-wide" onClick={() => setPrefs({ ai: 'off' })}>{t('aiNo')}</button>
        <button type="button" className="a-link" onClick={() => navigate('/legal/privacy')}>{t('privacy')}</button>
      </div>
    );
  }

  return (
    <div className="a-page is-narrow a-chat">
      <TopBar title={t('ask')}>
        {messages.length ? <button type="button" className="a-icon-btn" aria-label={t('newChat')} onClick={newChat}><SquarePen aria-hidden="true" /></button> : null}
      </TopBar>

      <div className="a-log" role="log" aria-live="polite">
        {!messages.length ? (
          <Empty title={t('askHello')} sub={t('askHelloSub')}>
            <div className="a-prompts">{['q1', 'q2', 'q3', 'q4'].map((k) => <button key={k} type="button" onClick={() => ask(t(k))}>{t(k)}</button>)}</div>
          </Empty>
        ) : null}
        {messages.map((m, i) => m.role === 'user' ? <p key={i} ref={lastMine} className="a-mine">{m.text}</p> : (
          <Answer key={i} msg={m} onAsk={() => inputRef.current?.focus()}
            onReport={() => setReporting({ type: 'ai_reply', id: m.id, content: `Q: ${m.question}\nA: ${m.text}\n${(m.picks || []).map((p) => `${p.venue.name}: ${p.why}`).join('\n')}` })} />
        ))}
        {busy ? <p className="a-thinking"><i /><i /><i />{t('thinking')}</p> : null}
        {!busy && lastQuestion ? (
          <div className="a-error" role="alert">
            <p>{t('askFail')} {error}</p>
            <button type="button" className="a-btn is-quiet" onClick={() => ask(lastQuestion, true)}>{t('retry')}</button>
          </div>
        ) : null}
      </div>

      <form className="a-composer" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <textarea ref={inputRef} rows="1" maxLength="500" enterKeyHint="send" value={text} placeholder={t('askHint')} aria-label={t('message')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); } }} />
        <button type="submit" className="a-icon-btn is-solid" disabled={busy || !text.trim()} aria-label={t('send')}><ArrowUp aria-hidden="true" /></button>
      </form>
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </div>
  );
}
