import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ExternalLink, FileSpreadsheet, Plus } from 'lucide-react';
import { apiFetch } from '../../services/api.js';
import PriceStatusBadge from '../../components/PriceStatusBadge.jsx';

const QUEUE_TABS = [
  { id: '', label: 'All records' },
  { id: 'missing_prices', label: 'Missing prices' },
  { id: 'awaiting_verification', label: 'Awaiting verification' },
  { id: 'outdated_pricing', label: 'Outdated (>30d)' },
  { id: 'missing_menu', label: 'Missing menu/activity' },
  { id: 'needs_exact_coords', label: 'Centroid / missing coords' },
  { id: 'pending_review', label: 'Candidate review queue' },
  { id: 'flagged_closed', label: 'Closed / unconfirmed' },
];

export default function AdminQualityDashboard() {
  const [data, setData] = useState(null);
  const [activeFlag, setActiveFlag] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Price Verification & Data Quality | Paid to Pause Studio';
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const q = activeFlag ? `?flag=${encodeURIComponent(activeFlag)}` : '';
    apiFetch(`/api/admin/dashboard/quality${q}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeFlag]);

  const m = data?.metrics;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Price Verification & Data Quality</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Live accuracy telemetry across the Dhaka venue database. Work through unverified and stale records without touching code.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/csv" className="p2p-btn-secondary text-sm">
            <FileSpreadsheet className="h-4 w-4" />
            <span>Import CSV menus</span>
          </Link>
          <Link to="/admin/venues/new" className="p2p-btn-primary text-sm">
            <Plus className="h-4 w-4" />
            <span>Add venue</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Strip */}
      {m ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="p2p-card p-6">
              <div className="font-taka text-4xl font-bold">{m.totalVenues}</div>
              <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Venue records
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                {m.pendingReview} held in candidate review
              </div>
            </div>

            <div className="p2p-card p-6" style={{ borderColor: 'var(--status-verified-border)' }}>
              <div className="font-taka text-4xl font-bold" style={{ color: 'var(--status-verified-ink)' }}>
                {m.pricesVerifiedOrPublished}
              </div>
              <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Official / Free confirmed
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                {m.strictlyVerified} verified · {m.publishedOfficial} official published · {m.confirmedFree} free
              </div>
            </div>

            <div className="p2p-card p-6">
              <div className="font-taka text-4xl font-bold" style={{ color: 'var(--ink-primary)' }}>
                {m.pricesUnknown}
              </div>
              <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Prices unknown
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                Retained honestly without fabricated rates
              </div>
            </div>

            <div className="p2p-card p-6" style={{ borderColor: 'var(--status-estimated-border)' }}>
              <div className="font-taka text-4xl font-bold" style={{ color: 'var(--status-estimated-ink)' }}>
                {m.needsUpdating}
              </div>
              <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Needs updating / recheck
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                {m.estimatedRanges} indicative ranges · {m.staleOlderThanCutoff} older than 30d
              </div>
            </div>
          </div>

          {/* Secondary Data Completeness Indicators */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="p2p-card p-4">
              <span className="font-taka text-lg font-bold block">{m.missingMenuOrActivity}</span>
              <span style={{ color: 'var(--ink-secondary)' }}>Missing itemized menu/activities</span>
            </div>
            <div className="p2p-card p-4">
              <span className="font-taka text-lg font-bold block">{m.needsExactCoordinates}</span>
              <span style={{ color: 'var(--ink-secondary)' }}>Using area centroid / missing coords</span>
            </div>
            <div className="p2p-card p-4">
              <span className="font-taka text-lg font-bold block">{m.missingPhotos}</span>
              <span style={{ color: 'var(--ink-secondary)' }}>Missing cover photo</span>
            </div>
            <div className="p2p-card p-4">
              <span className="font-taka text-lg font-bold block">{m.duplicateGroups}</span>
              <span style={{ color: 'var(--ink-secondary)' }}>Potential duplicate name+area groups</span>
            </div>
          </div>
        </>
      ) : null}

      {/* Filterable Research Queue */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {QUEUE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveFlag(t.id)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: activeFlag === t.id ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: activeFlag === t.id ? '#ffffff' : 'var(--ink-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p2p-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead style={{ backgroundColor: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-subtle)' }}>
              <tr>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Venue</th>
                <th className="px-4 py-3 font-semibold">Area</th>
                <th className="px-4 py-3 font-semibold">Price status</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Pub. state</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Loading research queue…
                  </td>
                </tr>
              ) : (data?.queue || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
                    No records in this queue filter.
                  </td>
                </tr>
              ) : (
                data.queue.map((row) => (
                  <tr key={row.venue_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="px-4 py-3 font-taka text-xs">{row.venue_id}</td>
                    <td className="px-4 py-3 font-semibold">{row.name}</td>
                    <td className="px-4 py-3 text-xs">{row.area}</td>
                    <td className="px-4 py-3">
                      <PriceStatusBadge status={row.price_status} />
                    </td>
                    <td className="px-4 py-3 font-taka text-xs">
                      {row.menu_count}m / {row.activity_count}a
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className="rounded-md px-2 py-0.5 font-medium"
                        style={{
                          backgroundColor: row.publication_status === 'published' ? 'var(--status-verified-bg)' : 'var(--status-estimated-bg)',
                          color: row.publication_status === 'published' ? 'var(--status-verified-ink)' : 'var(--status-estimated-ink)',
                        }}
                      >
                        {row.publication_status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/admin/venues/${row.venue_id}`}
                          className="p2p-btn-secondary py-1 px-2.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Verify / Edit</span>
                        </Link>
                        {row.publication_status === 'published' ? (
                          <Link
                            to={`/venues/${row.slug}`}
                            target="_blank"
                            className="p2p-btn-secondary py-1 px-2 text-xs"
                            aria-label={`Preview ${row.name}`}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        ) : null}
                      </div>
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
