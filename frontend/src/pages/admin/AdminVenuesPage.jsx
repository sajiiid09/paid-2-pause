import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Edit3, Plus, Search } from 'lucide-react';
import { apiFetch } from '../../services/api.js';
import PriceStatusBadge from '../../components/PriceStatusBadge.jsx';

export default function AdminVenuesPage() {
  const [venues, setVenues] = useState([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pubFilter, setPubFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadVenues = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (statusFilter) params.set('price_status', statusFilter);
    if (pubFilter) params.set('publication_status', pubFilter);

    apiFetch(`/api/admin/venues?${params.toString()}`)
      .then((res) => setVenues(res.venues || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Manage Venues | Paid to Pause Studio';
    loadVenues();
  }, [statusFilter, pubFilter]);

  const archiveVenue = async (venueId, name) => {
    if (!window.confirm(`Archive "${name}" (${venueId})? It will be hidden from the public website.`)) return;
    await apiFetch(`/api/admin/venues/${encodeURIComponent(venueId)}`, { method: 'DELETE' });
    loadVenues();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Venue Directory Management</h1>
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Search, edit coordinates, manage menus, update verification statuses, or archive closed venues.
          </p>
        </div>
        <Link to="/admin/venues/new" className="p2p-btn-primary text-sm">
          <Plus className="h-4 w-4" />
          <span>New venue</span>
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadVenues();
        }}
        className="p2p-card p-4 flex flex-wrap gap-3"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4" style={{ color: 'var(--ink-muted)' }} />
          <input
            type="search"
            placeholder="Search by ID, name, or Dhaka area…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="p2p-input pl-9 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="p2p-input w-auto text-sm"
        >
          <option value="">All price statuses</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="FREE">FREE</option>
          <option value="ESTIMATED">ESTIMATED</option>
          <option value="UNKNOWN">UNKNOWN</option>
        </select>
        <select
          value={pubFilter}
          onChange={(e) => setPubFilter(e.target.value)}
          className="p2p-input w-auto text-sm"
        >
          <option value="">All publication states</option>
          <option value="published">Published</option>
          <option value="candidate_pending_review">Candidate pending review</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" className="p2p-btn-secondary text-sm">
          Search
        </button>
      </form>

      <div className="p2p-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead style={{ backgroundColor: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-subtle)' }}>
            <tr>
              <th className="px-4 py-3 font-semibold">ID</th>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Area</th>
              <th className="px-4 py-3 font-semibold">Min Spend</th>
              <th className="px-4 py-3 font-semibold">Price Status</th>
              <th className="px-4 py-3 font-semibold">State</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs">Loading…</td>
              </tr>
            ) : (
              venues.map((v) => (
                <tr key={v.venue_id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td className="px-4 py-3 font-taka text-xs">{v.venue_id}</td>
                  <td className="px-4 py-3 font-semibold">{v.name}</td>
                  <td className="px-4 py-3 text-xs">{v.area}</td>
                  <td className="px-4 py-3 font-taka text-xs">
                    {v.computed_min_spend_bdt !== null && v.computed_min_spend_bdt !== undefined
                      ? `৳${v.computed_min_spend_bdt}`
                      : v.indicative_min_bdt !== null && v.indicative_min_bdt !== undefined
                        ? `~৳${v.indicative_min_bdt}`
                        : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <PriceStatusBadge status={v.price_status} />
                  </td>
                  <td className="px-4 py-3 text-xs">{v.publication_status}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/admin/venues/${v.venue_id}`}
                        className="p2p-btn-secondary py-1 px-2.5 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </Link>
                      {v.publication_status !== 'archived' ? (
                        <button
                          type="button"
                          onClick={() => archiveVenue(v.venue_id, v.name)}
                          className="p2p-btn-secondary py-1 px-2 text-xs"
                          aria-label={`Archive ${v.name}`}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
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
  );
}
