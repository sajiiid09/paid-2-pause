import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { formatTaka } from '../../i18n/translations.js';
import { useStore } from '../store.jsx';
import { Choice, Empty, TopBar, VenueCard } from '../ui.jsx';

export default function SavedScreen() {
  const { t, lang, savedIds, venues, plans, setPlans, chats, setChats, setDraft, setPrefs } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState('places');
  const places = savedIds.map((id) => venues.find((v) => v.venue_id === id)).filter(Boolean);
  const date = (at) => new Date(at).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short' });

  const Row = ({ title, sub, onOpen, onDelete }) => (
    <div className="a-line">
      <button type="button" className="a-line-main" onClick={onOpen}><strong>{title}</strong><small>{sub}</small></button>
      <button type="button" className="a-icon-btn" aria-label={`${t('del')}: ${title}`} onClick={onDelete}><Trash2 aria-hidden="true" /></button>
    </div>
  );

  return (
    <div className="a-page">
      <TopBar title={t('saved')} />
      <Choice label={<span className="sr-only">{t('saved')}</span>} value={tab} onChange={setTab} options={['places', 'plans', 'chats'].map((id) => ({ id, label: t(id) }))} />
      {tab === 'places' ? (places.length ? <div className="a-grid">{places.map((v) => <VenueCard key={v.venue_id} venue={v} />)}</div>
        : <Empty title={t('sPlaces')} sub={t('onDevice')}><Link className="a-btn" to="/explore?view=list">{t('browse')}</Link></Empty>) : null}
      {tab === 'plans' ? (plans.length ? <div className="a-stack">{plans.map((p) => (
        <Row key={p.id} title={p.names.join(' → ')} sub={`${date(p.at)}, ${formatTaka(p.total, lang)} ${t('perPerson')}`}
          onOpen={() => { setDraft(p.draft); setPrefs({ group: p.group, transport: p.transport }); navigate('/plan'); }}
          onDelete={() => setPlans((all) => all.filter((x) => x.id !== p.id))} />
      ))}</div> : <Empty title={t('sPlans')} sub={t('onDevice')}><Link className="a-btn" to="/plan">{t('addStop')}</Link></Empty>) : null}
      {tab === 'chats' ? (chats.length ? <div className="a-stack">{chats.map((c) => (
        <Row key={c.id} title={c.title} sub={date(c.at)} onOpen={() => navigate(`/ask?chat=${c.id}`)} onDelete={() => setChats((all) => all.filter((x) => x.id !== c.id))} />
      ))}</div> : <Empty title={t('sChats')} sub={t('onDevice')}><Link className="a-btn" to="/ask">{t('ask')}</Link></Empty>) : null}
    </div>
  );
}
