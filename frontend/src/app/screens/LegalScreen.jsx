import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Empty, Skeleton, TopBar } from '../ui.jsx';

const DOCS = ['privacy', 'terms', 'support'];

/** Shows the same pages the website serves, bundled with the app so they open offline. */
export default function LegalScreen() {
  const { doc } = useParams();
  const { t } = useStore();
  const navigate = useNavigate();
  const [html, setHtml] = useState(null);

  useEffect(() => {
    let live = true;
    setHtml(null);
    if (!DOCS.includes(doc)) return undefined;
    fetch(`/${doc}.html`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('missing'))))
      .then((text) => {
        const main = new DOMParser().parseFromString(text, 'text/html').querySelector('main');
        main.querySelector('h1')?.remove();
        if (live) setHtml(main.innerHTML);
      })
      .catch(() => live && setHtml(''));
    return () => { live = false; };
  }, [doc]);

  if (!DOCS.includes(doc)) return <Navigate to="/settings" replace />;
  const onClick = (e) => {
    const target = e.target.closest('a')?.getAttribute('href') || '';
    if (DOCS.includes(target.slice(1))) {
      e.preventDefault();
      navigate(`/legal/${target.slice(1)}`);
    }
  };
  return (
    <div className="a-page is-narrow">
      <TopBar back title={t(doc)} />
      {html === null ? <Skeleton rows={3} /> : html ? (
        // Our own bundled page, not user content
        <div className="a-prose" lang="en" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
      ) : <Empty title={t('needNet')} />}
    </div>
  );
}
