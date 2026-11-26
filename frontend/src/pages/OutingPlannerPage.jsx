import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import { formatNum, formatTaka, translateArea } from '../i18n/translations.js';
import PriceStatusBadge from '../components/PriceStatusBadge.jsx';

export default function OutingPlannerPage() {
  const { meta, lang, t, origin, groupSize, setGroupSize, budgetBdt, setBudgetBdt, setLocationModalOpen } = useApp();
  const [venues, setVenues] = useState([]);
  const [transportModeId, setTransportModeId] = useState('rickshaw');
  const [includeReturn, setIncludeReturn] = useState(true);

  const [stops, setStops] = useState([
    { id: 's1', venueId: 'PTP-003', customPerPersonBdt: '' },
    { id: 's2', venueId: 'PTP-078', customPerPersonBdt: '' },
    { id: 's3', venueId: 'PTP-080', customPerPersonBdt: '' },
  ]);

  const [planResult, setPlanResult] = useState(null);

  useEffect(() => {
    document.title = `${t.navPlan} - Paid to Pause`;
    apiFetch('/api/public/venues?limit=150')
      .then((res) => setVenues(res.items || []))
      .catch(() => {});
  }, [lang]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/calculate/outing', {
      method: 'POST',
      body: {
        groupSize,
        budgetPerPersonBdt: budgetBdt,
        origin: origin ? { lat: origin.lat, lng: origin.lng } : null,
        transportModeId,
        includeReturn,
        stops: stops.map((s, i) => ({
          role: `Stop ${i + 1}`,
          venueId: s.venueId,
          customPerPersonBdt: s.customPerPersonBdt !== '' ? Number(s.customPerPersonBdt) : undefined,
        })),
      },
    })
      .then((res) => {
        if (active) setPlanResult(res.plan);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [stops, groupSize, budgetBdt, origin, transportModeId, includeReturn]);

  const updateStop = (id, patch) => {
    setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <div className="p2p-container py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.navPlan}</h1>
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="p2p-btn-secondary text-xs"
        >
          {origin ? translateArea(origin.label, lang) : t.pickStartBtn}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {stops.map((stop, idx) => (
            <div key={stop.id} className="p2p-card p-4 flex flex-wrap items-center gap-2.5">
              <span className="font-taka text-xs font-bold px-2 py-1 rounded-md" style={{ backgroundColor: 'var(--color-paper-3)' }}>
                #{formatNum(idx + 1, lang)}
              </span>
              <select
                value={stop.venueId}
                onChange={(e) => updateStop(stop.id, { venueId: e.target.value })}
                className="p2p-input flex-1 min-w-[180px] text-xs"
              >
                {venues.map((v) => (
                  <option key={v.venue_id} value={v.venue_id}>
                    {v.name} ({translateArea(v.area, lang)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                placeholder={t.priceBdt}
                value={stop.customPerPersonBdt}
                onChange={(e) => updateStop(stop.id, { customPerPersonBdt: e.target.value })}
                className="p2p-input w-28 font-taka text-xs"
              />
              {stops.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setStops((prev) => prev.filter((s) => s.id !== stop.id))}
                  className="p2p-btn-secondary p-2"
                  aria-label="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ))}

          {stops.length < 5 ? (
            <button
              type="button"
              onClick={() => setStops((prev) => [...prev, { id: `s-${Date.now()}`, venueId: 'PTP-081', customPerPersonBdt: '' }])}
              className="p2p-btn-secondary text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.addStop}</span>
            </button>
          ) : null}

          <div className="p2p-card p-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t.friends}</label>
              <input
                type="number"
                min="1"
                max="30"
                value={groupSize}
                onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value || 1)))}
                className="p2p-input font-taka text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t.budgetCap} (৳)</label>
              <input
                type="number"
                min="0"
                step="50"
                value={budgetBdt}
                onChange={(e) => setBudgetBdt(Math.max(0, Number(e.target.value || 0)))}
                className="p2p-input font-taka text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t.transport}</label>
              <select
                value={transportModeId}
                onChange={(e) => setTransportModeId(e.target.value)}
                className="p2p-input text-xs"
              >
                {meta.transportModes.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={includeReturn}
                onChange={(e) => setIncludeReturn(e.target.checked)}
              />
              <span>{t.returnTrip}</span>
            </label>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="p2p-card sticky top-20 p-5 space-y-4">
            {planResult ? (
              <>
                <div
                  className="p2p-well p-4"
                  style={{
                    backgroundColor:
                      planResult.remainingPerPersonBdt !== null && planResult.remainingPerPersonBdt < 0
                        ? 'var(--color-error-soft)'
                        : 'var(--status-verified-bg)',
                  }}
                >
                  <div className="text-xs font-medium">{t.costSummary}</div>
                  <div className="mt-1 font-taka text-3xl font-bold">
                    {formatTaka(planResult.totalPerPersonBdt, lang)}{' '}
                    <span className="text-sm font-normal">{t.perPerson}</span>
                  </div>
                  <div className="mt-1 font-taka text-xs font-semibold">
                    {t.groupTotal}: {formatTaka(planResult.totalGroupBdt, lang)}
                  </div>
                </div>

                <div className="space-y-2">
                  {planResult.stops.map((s, idx) => (
                    <div key={idx} className="p2p-well flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        {s.venueSlug ? (
                          <Link to={`/venues/${s.venueSlug}`} className="font-semibold hover:underline block truncate">
                            {s.name}
                          </Link>
                        ) : (
                          <span className="font-semibold block truncate">{s.name}</span>
                        )}
                        <PriceStatusBadge status={s.priceStatus} />
                      </div>
                      <span className="font-taka font-bold shrink-0">
                        {s.perPersonBdt !== null ? formatTaka(s.perPersonBdt, lang) : t.statusUnknown}
                      </span>
                    </div>
                  ))}

                  <div className="p2p-well flex items-center justify-between text-xs">
                    <span>{planResult.transport.label}</span>
                    <span className="font-taka font-bold">{formatTaka(planResult.transport.perPersonCostBdt, lang)}</span>
                  </div>
                </div>

                <div className="pt-2 space-y-1 text-xs" style={{ borderTop: '1px solid var(--color-rule)' }}>
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--status-verified-ink)' }}>{t.verifiedSub}</span>
                    <span className="font-taka font-semibold">{formatTaka(planResult.verifiedOrPublishedPerPersonBdt, lang)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--status-estimated-ink)' }}>{t.estimatedSub}</span>
                    <span className="font-taka font-semibold">{formatTaka(planResult.estimatedPerPersonBdt, lang)}</span>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
