import React, { useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Upload } from 'lucide-react';
import { apiFetch, resolveApiUrl } from '../../services/api.js';

const ENTITIES = [
  { id: 'venues', label: 'venues.csv' },
  { id: 'menu_items', label: 'menu_items.csv' },
  { id: 'activities', label: 'activities.csv' },
  { id: 'offers', label: 'offers.csv' },
  { id: 'price_sources', label: 'price_sources.csv' },
];

export default function AdminCsvCenterPage() {
  const [entityType, setEntityType] = useState('venues');
  const [filename, setFilename] = useState('venues.csv');
  const [csvText, setCsvText] = useState('');
  const [preview, setPreview] = useState(null);
  const [commitResult, setCommitResult] = useState(null);
  const [batches, setBatches] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadBatches = () => {
    apiFetch('/api/admin/csv/batches')
      .then((res) => setBatches(res.batches || []))
      .catch(() => {});
  };

  useEffect(() => {
    document.title = 'CSV Bulk Import, Export & Rollback | Paid to Pause Studio';
    loadBatches();
  }, []);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setPreview(null);
      setCommitResult(null);
    };
    reader.readAsText(file);
  };

  const runPreview = async () => {
    setLoading(true);
    setError('');
    setCommitResult(null);
    try {
      const res = await apiFetch('/api/admin/csv/preview', {
        method: 'POST',
        body: { entityType, csvText },
      });
      setPreview(res.preview);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runCommit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/csv/commit', {
        method: 'POST',
        body: { entityType, csvText, filename },
      });
      setCommitResult(res.result);
      setPreview(null);
      loadBatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runRollback = async (batchId) => {
    if (!window.confirm(`Roll back import batch ${batchId}? Every insert and update from that batch will be reversed.`)) {
      return;
    }
    try {
      await apiFetch(`/api/admin/csv/rollback/${encodeURIComponent(batchId)}`, { method: 'POST' });
      loadBatches();
    } catch (err) {
      setError(err.message);
    }
  };

  const downloadErrorCsv = (text, name = 'error_report.csv') => {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">CSV Bulk Import, Export & Rollback</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
          Safe bulk operations: blank cells never overwrite populated database fields, malformed prices are rejected with an error CSV, and every batch can be rolled back in one click.
        </p>
      </div>

      {/* Download Templates & Live Exports */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="p2p-card p-5 space-y-3">
          <h2 className="text-base font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
            Download blank CSV templates
          </h2>
          <div className="flex flex-wrap gap-2">
            {ENTITIES.map((ent) => (
              <a
                key={ent.id}
                href={resolveApiUrl(`/api/admin/csv/templates/${ent.id}`)}
                className="p2p-btn-secondary text-xs py-1.5 px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ent.label}</span>
              </a>
            ))}
          </div>
        </div>

        <div className="p2p-card p-5 space-y-3">
          <h2 className="text-base font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
            Export live D1 database to CSV
          </h2>
          <div className="flex flex-wrap gap-2">
            {ENTITIES.map((ent) => (
              <a
                key={ent.id}
                href={resolveApiUrl(`/api/admin/csv/export/${ent.id}`)}
                className="p2p-btn-secondary text-xs py-1.5 px-3"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export {ent.id}</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Upload & Preview Panel */}
      <div className="p2p-card p-6 space-y-4">
        <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
          Validate & Import CSV
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold mb-1">Target entity</label>
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPreview(null);
              }}
              className="p2p-input text-sm"
            >
              {ENTITIES.map((ent) => (
                <option key={ent.id} value={ent.id}>{ent.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Choose CSV file</label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="p2p-input text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Or paste CSV rows directly</label>
          <textarea
            rows={6}
            placeholder="Paste CSV content including header row…"
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setPreview(null);
            }}
            className="p2p-input font-taka text-xs"
          />
        </div>

        {error ? (
          <div className="rounded-xl p-3 text-xs font-semibold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}>
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!csvText.trim() || loading}
            onClick={runPreview}
            className="p2p-btn-secondary text-sm"
          >
            <Upload className="h-4 w-4" />
            <span>{loading ? 'Validating…' : '1. Validate & preview changes'}</span>
          </button>

          {preview && (preview.insertCount > 0 || preview.updateCount > 0) ? (
            <button
              type="button"
              disabled={loading}
              onClick={runCommit}
              className="p2p-btn-primary text-sm"
            >
              <Check className="h-4 w-4" />
              <span>
                2. Commit {preview.insertCount} new + {preview.updateCount} updates
              </span>
            </button>
          ) : null}
        </div>

        {preview ? (
          <div className="space-y-3 rounded-xl p-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="flex flex-wrap gap-4 text-xs font-semibold">
              <span>Total rows: {preview.totalRows}</span>
              <span style={{ color: 'var(--status-verified-ink)' }}>Inserts: {preview.insertCount}</span>
              <span style={{ color: 'var(--status-published-ink)' }}>Safe updates: {preview.updateCount}</span>
              <span>Unchanged: {preview.unchangedCount}</span>
              <span style={{ color: 'var(--accent-primary)' }}>Rejected rows: {preview.rejectedCount}</span>
            </div>

            {preview.duplicateWarnings?.length > 0 ? (
              <div className="text-xs" style={{ color: 'var(--status-estimated-ink)' }}>
                Duplicate name+area warning on {preview.duplicateWarnings.length} row(s) — verify venue_id before committing.
              </div>
            ) : null}

            {preview.errorCsv ? (
              <button
                type="button"
                onClick={() => downloadErrorCsv(preview.errorCsv, `${entityType}_errors.csv`)}
                className="p2p-btn-secondary text-xs py-1 px-2.5"
              >
                Download rejected rows CSV ({preview.rejectedCount})
              </button>
            ) : null}

            {preview.previewActions?.length > 0 ? (
              <div className="max-h-56 overflow-y-auto space-y-1 text-xs">
                {preview.previewActions.map((act) => (
                  <div key={`${act.rowNumber}-${act.recordId}`} className="rounded bg-white px-2.5 py-1.5">
                    <strong>[{act.action.toUpperCase()}]</strong> {act.recordId} — changed:{' '}
                    {act.changedFields.join(', ') || 'none'}
                    {act.preservedFields.length > 0
                      ? ` · preserved non-blank: ${act.preservedFields.join(', ')}`
                      : ''}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {commitResult ? (
          <div
            className="rounded-xl p-4 text-sm font-medium"
            style={{ backgroundColor: 'var(--status-verified-bg)', color: 'var(--status-verified-ink)' }}
          >
            Committed batch <strong className="font-taka">{commitResult.batchId}</strong>: {commitResult.insertCount} inserted, {commitResult.updateCount} updated, {commitResult.rejectedCount} rejected.
          </div>
        ) : null}
      </div>

      {/* Import Audit History & Rollback */}
      <div className="p2p-card p-6 space-y-4">
        <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
          Import History & Rollback
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <tr>
                <th className="px-3 py-2.5 font-semibold">Batch ID</th>
                <th className="px-3 py-2.5 font-semibold">Entity</th>
                <th className="px-3 py-2.5 font-semibold">Inserted / Updated / Rejected</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Timestamp</th>
                <th className="px-3 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {batches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
                    No CSV import batches recorded yet.
                  </td>
                </tr>
              ) : (
                batches.map((b) => (
                  <tr key={b.batch_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="px-3 py-2.5 font-taka font-semibold">{b.batch_id}</td>
                    <td className="px-3 py-2.5">{b.entity_type}</td>
                    <td className="px-3 py-2.5 font-taka">
                      +{b.inserted_count} / ~{b.updated_count} / !{b.rejected_count}
                    </td>
                    <td className="px-3 py-2.5">{b.status}</td>
                    <td className="px-3 py-2.5 font-taka">{b.created_at}</td>
                    <td className="px-3 py-2.5">
                      {b.status === 'committed' ? (
                        <button
                          type="button"
                          onClick={() => runRollback(b.batch_id)}
                          className="p2p-btn-secondary py-1 px-2 text-xs"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Rollback</span>
                        </button>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)' }}>Rolled back</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
