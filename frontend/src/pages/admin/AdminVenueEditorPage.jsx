import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { apiFetch } from '../../services/api.js';
import InteractiveMap from '../../components/InteractiveMap.jsx';

const INITIAL_VENUE = {
  venue_id: '',
  name: '',
  category: 'food',
  subcategory: '',
  area: 'Gulshan 2',
  address: '',
  latitude: '',
  longitude: '',
  google_place_id: '',
  phone: '',
  website: '',
  opening_hours: '',
  opening_hours_source: '',
  description: '',
  indoor_outdoor: 'indoor',
  suitable_group_min: 1,
  suitable_group_max: 8,
  estimated_duration_min: 90,
  student_friendly: true,
  student_discount_verified: false,
  student_discount_notes: '',
  price_status: 'UNKNOWN',
  is_genuinely_free: false,
  entry_fee_bdt: '',
  indicative_min_bdt: '',
  indicative_max_bdt: '',
  vat_percent: 0,
  vat_included: true,
  service_charge_percent: 0,
  source: '',
  source_url: '',
  last_verified: new Date().toISOString().slice(0, 10),
  operating_status: 'open',
  publication_status: 'published',
};

export default function AdminVenueEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const { meta } = useApp();

  const [form, setForm] = useState(INITIAL_VENUE);
  const [menuItems, setMenuItems] = useState([]);
  const [activities, setActivities] = useState([]);
  const [offers, setOffers] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [newMenu, setNewMenu] = useState({
    item_name: '',
    category: 'Main',
    item_role: 'primary_meal',
    price: '',
    serving_size: '1 person',
    included_people: 1,
    price_status: 'VERIFIED',
    source: '',
  });

  const [newAct, setNewAct] = useState({
    activity_name: '',
    pricing_unit: 'per_person',
    min_price: '',
    max_price: '',
    minimum_people: 1,
    maximum_people: 6,
    duration_minutes: 60,
    mandatory_fee: 0,
    equipment_fee: 0,
    price_status: 'VERIFIED',
    source: '',
  });

  const [newOffer, setNewOffer] = useState({
    title: '',
    description: '',
    discount_type: 'fixed_price',
    discount_value: '',
    start_date: '',
    end_date: '',
    terms: '',
    source: '',
  });

  const loadRecord = () => {
    if (isNew) return;
    apiFetch(`/api/admin/venues/${encodeURIComponent(id)}`)
      .then((res) => {
        const v = res.venue;
        setForm({
          ...INITIAL_VENUE,
          ...v,
          latitude: v.latitude ?? '',
          longitude: v.longitude ?? '',
          entry_fee_bdt: v.entry_fee_bdt ?? '',
          indicative_min_bdt: v.indicative_min_bdt ?? '',
          indicative_max_bdt: v.indicative_max_bdt ?? '',
          student_friendly: Boolean(v.student_friendly),
          student_discount_verified: Boolean(v.student_discount_verified),
          is_genuinely_free: Boolean(v.is_genuinely_free),
          vat_included: Boolean(v.vat_included),
        });
        setMenuItems(res.menu_items || []);
        setActivities(res.activities || []);
        setOffers(res.offers || []);
      })
      .catch((err) => setStatusMsg(err.message));
  };

  useEffect(() => {
    document.title = isNew ? 'Add Venue | Paid to Pause Studio' : `Edit ${id} | Paid to Pause Studio`;
    loadRecord();
  }, [id, isNew]);

  const saveVenue = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      if (isNew) {
        const res = await apiFetch('/api/admin/venues', { method: 'POST', body: form });
        setStatusMsg('Venue created.');
        navigate(`/admin/venues/${res.venue.venue_id}`, { replace: true });
      } else {
        await apiFetch(`/api/admin/venues/${encodeURIComponent(id)}`, { method: 'PUT', body: form });
        setStatusMsg('Venue saved and minimum spend recomputed.');
        loadRecord();
      }
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMenu = async (e) => {
    e.preventDefault();
    if (!newMenu.item_name) return;
    await apiFetch('/api/admin/menu-items', {
      method: 'POST',
      body: { ...newMenu, venue_id: id },
    });
    setNewMenu({ ...newMenu, item_name: '', price: '' });
    loadRecord();
  };

  const handleDeleteMenu = async (itemId) => {
    await apiFetch(`/api/admin/menu-items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
    loadRecord();
  };

  const handleAddActivity = async (e) => {
    e.preventDefault();
    if (!newAct.activity_name) return;
    await apiFetch('/api/admin/activities', {
      method: 'POST',
      body: { ...newAct, venue_id: id },
    });
    setNewAct({ ...newAct, activity_name: '', min_price: '', max_price: '' });
    loadRecord();
  };

  const handleDeleteActivity = async (actId) => {
    await apiFetch(`/api/admin/activities/${encodeURIComponent(actId)}`, { method: 'DELETE' });
    loadRecord();
  };

  const handleAddOffer = async (e) => {
    e.preventDefault();
    if (!newOffer.title) return;
    await apiFetch('/api/admin/offers', {
      method: 'POST',
      body: { ...newOffer, venue_id: id },
    });
    setNewOffer({ ...newOffer, title: '', description: '', discount_value: '' });
    loadRecord();
  };

  const handleDeleteOffer = async (offerId) => {
    await apiFetch(`/api/admin/offers/${encodeURIComponent(offerId)}`, { method: 'DELETE' });
    loadRecord();
  };

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/venues" className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to venue list</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold">
          {isNew ? 'Add New Dhaka Venue' : `Editing ${form.name || id} (${id})`}
        </h1>
      </div>

      {statusMsg ? (
        <div
          className="rounded-xl p-3.5 text-sm font-medium"
          style={{ backgroundColor: 'var(--status-verified-bg)', color: 'var(--status-verified-ink)' }}
        >
          {statusMsg}
        </div>
      ) : null}

      <form onSubmit={saveVenue} className="p2p-card p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Venue ID (optional on create)</label>
            <input
              type="text"
              disabled={!isNew}
              placeholder="e.g. PTP-130"
              value={form.venue_id}
              onChange={(e) => setForm({ ...form, venue_id: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Venue name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="p2p-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Primary category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="p2p-input text-sm"
            >
              <option value="food">food (Restaurants & Cafés)</option>
              <option value="gaming">gaming (Gaming & Indoor)</option>
              <option value="sports">sports (Sports & Fitness)</option>
              <option value="creative">creative (Museums & Culture)</option>
              <option value="outdoor">outdoor (Parks & Free Spaces)</option>
              <option value="events">events (Temporary Events)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Subcategory tags (; separated)</label>
            <input
              type="text"
              placeholder="coffee;bakery;study"
              value={form.subcategory}
              onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
              className="p2p-input text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Dhaka neighborhood *</label>
            <select
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              className="p2p-input text-sm"
            >
              {meta.areas.map((a) => (
                <option key={a.area_id} value={a.name}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold mb-1">Street address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="p2p-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Latitude</label>
            <input
              type="number"
              step="any"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Longitude</label>
            <input
              type="number"
              step="any"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Google Place ID</label>
            <input
              type="text"
              value={form.google_place_id}
              onChange={(e) => setForm({ ...form, google_place_id: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
        </div>

        {/* Click-on-map coordinate picker */}
        <div>
          <p className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
            Click anywhere on the map to set exact coordinates:
          </p>
          <InteractiveMap
            venues={
              form.latitude && form.longitude
                ? [{ venue_id: form.venue_id || 'PREVIEW', name: form.name || 'Pin', area: form.area, latitude: Number(form.latitude), longitude: Number(form.longitude), slug: '' }]
                : []
            }
            height="240px"
            onPickCoordinates={({ lat, lng }) => setForm({ ...form, latitude: lat, longitude: lng })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Price verification status</label>
            <select
              value={form.price_status}
              onChange={(e) => setForm({ ...form, price_status: e.target.value })}
              className="p2p-input text-sm"
            >
              <option value="VERIFIED">VERIFIED</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="FREE">FREE</option>
              <option value="ESTIMATED">ESTIMATED</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Entry fee (৳ BDT)</label>
            <input
              type="number"
              min="0"
              placeholder="Leave empty if none"
              value={form.entry_fee_bdt}
              onChange={(e) => setForm({ ...form, entry_fee_bdt: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Last verified date</label>
            <input
              type="date"
              value={form.last_verified}
              onChange={(e) => setForm({ ...form, last_verified: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Indicative min (৳)</label>
            <input
              type="number"
              min="0"
              value={form.indicative_min_bdt}
              onChange={(e) => setForm({ ...form, indicative_min_bdt: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Indicative max (৳)</label>
            <input
              type="number"
              min="0"
              value={form.indicative_max_bdt}
              onChange={(e) => setForm({ ...form, indicative_max_bdt: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Publication state</label>
            <select
              value={form.publication_status}
              onChange={(e) => setForm({ ...form, publication_status: e.target.value })}
              className="p2p-input text-sm"
            >
              <option value="published">published</option>
              <option value="candidate_pending_review">candidate_pending_review</option>
              <option value="archived">archived</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Operating status</label>
            <select
              value={form.operating_status}
              onChange={(e) => setForm({ ...form, operating_status: e.target.value })}
              className="p2p-input text-sm"
            >
              <option value="open">open</option>
              <option value="temporarily_closed">temporarily_closed</option>
              <option value="flagged_closed">flagged_closed</option>
              <option value="unconfirmed">unconfirmed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Opening hours</label>
            <input
              type="text"
              placeholder="e.g. Daily 11:00–22:30"
              value={form.opening_hours}
              onChange={(e) => setForm({ ...form, opening_hours: e.target.value })}
              className="p2p-input text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Website / Official Source URL</label>
            <input
              type="text"
              value={form.source_url}
              onChange={(e) => setForm({ ...form, source_url: e.target.value, website: form.website || e.target.value })}
              className="p2p-input text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Description & pricing notes</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="p2p-input text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_genuinely_free}
              onChange={(e) => setForm({ ...form, is_genuinely_free: e.target.checked })}
            />
            <span>Genuinely free public activity (parks, lakes, open libraries)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.student_friendly}
              onChange={(e) => setForm({ ...form, student_friendly: e.target.checked })}
            />
            <span>Student-friendly</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.vat_included}
              onChange={(e) => setForm({ ...form, vat_included: e.target.checked })}
            />
            <span>Prices include VAT</span>
          </label>
        </div>

        <button type="submit" disabled={saving} className="p2p-btn-primary text-sm">
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving…' : isNew ? 'Create venue' : 'Save changes'}</span>
        </button>
      </form>

      {/* Sub-managers once venue exists */}
      {!isNew ? (
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Menu Items Manager */}
          <div className="p2p-card p-6 space-y-4">
            <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
              Menu Items ({menuItems.length})
            </h2>
            <form onSubmit={handleAddMenu} className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Item name *"
                value={newMenu.item_name}
                onChange={(e) => setNewMenu({ ...newMenu, item_name: e.target.value })}
                className="p2p-input text-xs sm:col-span-2"
              />
              <input
                type="number"
                min="0"
                placeholder="Price (৳ BDT)"
                value={newMenu.price}
                onChange={(e) => setNewMenu({ ...newMenu, price: e.target.value })}
                className="p2p-input font-taka text-xs"
              />
              <select
                value={newMenu.item_role}
                onChange={(e) => setNewMenu({ ...newMenu, item_role: e.target.value })}
                className="p2p-input text-xs"
              >
                <option value="primary_meal">Primary meal</option>
                <option value="beverage">Beverage / Coffee</option>
                <option value="light_bite">Light bite / Snack</option>
                <option value="sharing_platter">Sharing platter</option>
                <option value="addon_only">Add-on only (ignored for min floor)</option>
              </select>
              <input
                type="text"
                placeholder="Source URL / menu note"
                value={newMenu.source}
                onChange={(e) => setNewMenu({ ...newMenu, source: e.target.value })}
                className="p2p-input text-xs"
              />
              <button type="submit" className="p2p-btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>Add menu item</span>
              </button>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {menuItems.map((m) => (
                <div
                  key={m.item_id}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div>
                    <strong>{m.item_name}</strong> · <span className="font-taka">৳{m.price ?? '—'}</span> ({m.price_status})
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMenu(m.item_id)}
                    className="cursor-pointer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Activities Manager */}
          <div className="p2p-card p-6 space-y-4">
            <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
              Activities & Packages ({activities.length})
            </h2>
            <form onSubmit={handleAddActivity} className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Activity / ticket name *"
                value={newAct.activity_name}
                onChange={(e) => setNewAct({ ...newAct, activity_name: e.target.value })}
                className="p2p-input text-xs sm:col-span-2"
              />
              <input
                type="number"
                min="0"
                placeholder="Min price (৳)"
                value={newAct.min_price}
                onChange={(e) => setNewAct({ ...newAct, min_price: e.target.value })}
                className="p2p-input font-taka text-xs"
              />
              <select
                value={newAct.pricing_unit}
                onChange={(e) => setNewAct({ ...newAct, pricing_unit: e.target.value })}
                className="p2p-input text-xs"
              >
                <option value="per_person">per_person</option>
                <option value="per_hour">per_hour</option>
                <option value="per_game">per_game</option>
                <option value="per_session">per_session</option>
                <option value="per_slot">per_slot</option>
                <option value="per_lane_hour">per_lane_hour</option>
                <option value="per_group">per_group</option>
                <option value="free">free</option>
              </select>
              <input
                type="number"
                min="1"
                placeholder="Max people / unit"
                value={newAct.maximum_people}
                onChange={(e) => setNewAct({ ...newAct, maximum_people: e.target.value })}
                className="p2p-input font-taka text-xs"
              />
              <button type="submit" className="p2p-btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>Add activity</span>
              </button>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {activities.map((a) => (
                <div
                  key={a.activity_id}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div>
                    <strong>{a.activity_name}</strong> · <span className="font-taka">৳{a.min_price ?? '—'}</span> ({a.pricing_unit})
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteActivity(a.activity_id)}
                    className="cursor-pointer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Offers & Events Manager */}
          <div className="p2p-card p-6 space-y-4 lg:col-span-2">
            <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
              Offers & Temporary Events ({offers.length})
            </h2>
            <form onSubmit={handleAddOffer} className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                placeholder="Offer / Event title *"
                value={newOffer.title}
                onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })}
                className="p2p-input text-xs sm:col-span-2"
              />
              <input
                type="date"
                value={newOffer.start_date}
                onChange={(e) => setNewOffer({ ...newOffer, start_date: e.target.value })}
                className="p2p-input font-taka text-xs"
              />
              <input
                type="date"
                value={newOffer.end_date}
                onChange={(e) => setNewOffer({ ...newOffer, end_date: e.target.value })}
                className="p2p-input font-taka text-xs"
              />
              <input
                type="text"
                placeholder="Description & terms"
                value={newOffer.description}
                onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })}
                className="p2p-input text-xs sm:col-span-3"
              />
              <button type="submit" className="p2p-btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>Add offer/event</span>
              </button>
            </form>

            {offers.length > 0 ? (
              <div className="space-y-2">
                {offers.map((o) => (
                  <div
                    key={o.offer_id}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <span>
                      <strong>{o.title}</strong> ({o.start_date || 'now'} → {o.end_date || 'ongoing'})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteOffer(o.offer_id)}
                      className="cursor-pointer"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
