import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { apiFetch } from '../../services/api.js';

export default function AdminAreasPage() {
  const { meta } = useApp();
  const [areaForm, setAreaForm] = useState({
    name: '',
    priority_tier: 2,
    parent_zone: 'Dhaka',
    center_lat: '',
    center_lng: '',
  });
  const [campusForm, setCampusForm] = useState({
    short_name: '',
    full_name: '',
    area_id: 'AREA-DHANMONDI',
    latitude: '',
    longitude: '',
    default_radius_km: 3.0,
    student_hangout_notes: '',
    transport_hub_notes: '',
  });
  const [msg, setMsg] = useState('');

  const addArea = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/areas', { method: 'POST', body: areaForm });
      setMsg(`Added area "${areaForm.name}". Refresh to see it in dropdowns.`);
      setAreaForm({ name: '', priority_tier: 2, parent_zone: 'Dhaka', center_lat: '', center_lng: '' });
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    }
  };

  const addCampus = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/campuses', { method: 'POST', body: campusForm });
      setMsg(`Added campus "${campusForm.short_name}". Refresh to see it in Campus Mode.`);
      setCampusForm({ ...campusForm, short_name: '', full_name: '', latitude: '', longitude: '' });
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Expandable Areas & University Campuses</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
          Add new Dhaka neighborhoods, outskirts (e.g. Savar, Gazipur, Narayanganj, Purbachal), or universities without modifying code.
        </p>
      </div>

      {msg ? (
        <div className="rounded-xl p-3 text-sm font-medium" style={{ backgroundColor: 'var(--status-verified-bg)', color: 'var(--status-verified-ink)' }}>
          {msg}
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={addArea} className="p2p-card p-6 space-y-4">
          <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
            Add Neighborhood / Area ({meta.areas.length} active)
          </h2>
          <input
            type="text"
            required
            placeholder="Area name (e.g. Purbachal Sector 1)"
            value={areaForm.name}
            onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })}
            className="p2p-input text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={areaForm.priority_tier}
              onChange={(e) => setAreaForm({ ...areaForm, priority_tier: Number(e.target.value) })}
              className="p2p-input text-sm"
            >
              <option value={1}>Priority 1 (North Dhaka)</option>
              <option value={2}>Priority 2 (Central Dhaka)</option>
              <option value={3}>Priority 3 (Other / Expanding)</option>
            </select>
            <input
              type="text"
              placeholder="Zone label"
              value={areaForm.parent_zone}
              onChange={(e) => setAreaForm({ ...areaForm, parent_zone: e.target.value })}
              className="p2p-input text-sm"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="Center Latitude (e.g. 23.84)"
              value={areaForm.center_lat}
              onChange={(e) => setAreaForm({ ...areaForm, center_lat: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="Center Longitude (e.g. 90.49)"
              value={areaForm.center_lng}
              onChange={(e) => setAreaForm({ ...areaForm, center_lng: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <button type="submit" className="p2p-btn-primary text-sm">
            <Plus className="h-4 w-4" />
            <span>Add area</span>
          </button>
        </form>

        <form onSubmit={addCampus} className="p2p-card p-6 space-y-4">
          <h2 className="text-lg font-bold" style={{ fontFamily: 'var(--font-sans)' }}>
            Add University Campus ({meta.campuses.length} active)
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Short name (e.g. BUET)"
              value={campusForm.short_name}
              onChange={(e) => setCampusForm({ ...campusForm, short_name: e.target.value })}
              className="p2p-input text-sm"
            />
            <select
              value={campusForm.area_id}
              onChange={(e) => setCampusForm({ ...campusForm, area_id: e.target.value })}
              className="p2p-input text-sm"
            >
              {meta.areas.map((a) => (
                <option key={a.area_id} value={a.area_id}>{a.name}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            placeholder="Full university name"
            value={campusForm.full_name}
            onChange={(e) => setCampusForm({ ...campusForm, full_name: e.target.value })}
            className="p2p-input text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              required
              placeholder="Campus Latitude"
              value={campusForm.latitude}
              onChange={(e) => setCampusForm({ ...campusForm, latitude: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="Campus Longitude"
              value={campusForm.longitude}
              onChange={(e) => setCampusForm({ ...campusForm, longitude: e.target.value })}
              className="p2p-input font-taka text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Student hangout notes"
            value={campusForm.student_hangout_notes}
            onChange={(e) => setCampusForm({ ...campusForm, student_hangout_notes: e.target.value })}
            className="p2p-input text-sm"
          />
          <button type="submit" className="p2p-btn-primary text-sm">
            <Plus className="h-4 w-4" />
            <span>Add campus</span>
          </button>
        </form>
      </div>
    </div>
  );
}
