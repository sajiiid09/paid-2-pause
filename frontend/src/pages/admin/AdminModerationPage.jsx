import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../services/api.js';

const TYPE_LABEL = { review: 'Review', ai_reply: 'AI reply', venue: 'Venue info' };

export default function AdminModerationPage() {
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    apiFetch('/api/admin/moderation').then(setQueue).catch((err) => setError(err.message));
  }, []);
  useEffect(load, [load]);

  const act = async (action, id) => {
    setError('');
    try {
      await apiFetch('/api/admin/moderation', { method: 'POST', body: { action, id } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const Action = ({ action, id, children }) => (
    <button type="button" className="p2p-btn-secondary text-xs py-1.5 px-2.5" onClick={() => act(action, id)}>
      {children}
    </button>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Reports and reviews</h1>
      {error ? <p role="alert" className="text-sm" style={{ color: 'var(--color-error)' }}>{error}</p> : null}
      {!queue ? <p className="text-sm">Loading…</p> : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Reviews waiting for a check ({queue.pending_reviews.length})</h2>
            {queue.pending_reviews.map((r) => (
              <div key={r.review_id} className="p2p-card p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <strong>{r.first_name}</strong> on {r.venue_name}, ৳{r.spend_bdt}{r.rating ? `, ${r.rating}/5` : ''}
                  <p>{r.comment || '(no comment)'}</p>
                </div>
                <div className="flex gap-2">
                  <Action action="publish_review" id={r.review_id}>Publish</Action>
                  <Action action="hide_review" id={r.review_id}>Hide</Action>
                </div>
              </div>
            ))}
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Open reports ({queue.reports.length})</h2>
            {queue.reports.map((r) => (
              <div key={r.report_id} className="p2p-card p-4 flex flex-wrap items-start justify-between gap-3 text-sm">
                <div className="min-w-0 flex-1 space-y-1">
                  <strong>{TYPE_LABEL[r.target_type]}: {r.reason.replace(/_/g, ' ')}</strong>
                  <p>{r.venue_name || ''} {r.created_at.slice(0, 10)}</p>
                  {r.details ? <p>{r.details}</p> : null}
                  {r.target_type === 'review' ? <p>“{r.comment}” by {r.first_name} ({r.review_status || 'deleted'})</p> : null}
                  {r.content_snapshot ? <pre className="whitespace-pre-wrap text-xs">{r.content_snapshot}</pre> : null}
                </div>
                <div className="flex gap-2">
                  {r.target_type === 'review' && r.review_status ? (
                    <>
                      <Action action="publish_review" id={r.target_id}>Keep</Action>
                      <Action action="hide_review" id={r.target_id}>Hide</Action>
                    </>
                  ) : (
                    <Action action="resolve_report" id={r.report_id}>Mark handled</Action>
                  )}
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
