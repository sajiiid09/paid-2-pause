import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { calculateGroupOutingBudget } from '@shared/pricingEngine.js';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import { formatNum, formatTaka, translateArea } from '../i18n/translations.js';

export default function GroupCalculatorPage() {
  const { meta, lang, t, origin, groupSize, setGroupSize, budgetBdt, setBudgetBdt } = useApp();
  const [searchParams] = useSearchParams();

  const [venuesList, setVenuesList] = useState([]);
  const [selectedVenueSlug, setSelectedVenueSlug] = useState(searchParams.get('venue') || 'toggi-fun-world');
  const [venueDetail, setVenueDetail] = useState(null);

  const [pickedActivityIds, setPickedActivityIds] = useState([]);
  const [pickedMenuIds, setPickedMenuIds] = useState([]);
  const [customItems, setCustomItems] = useState([]);

  const [transportModeId, setTransportModeId] = useState('cng');
  const [distanceKm, setDistanceKm] = useState(4.5);
  const [customTransportPerPerson, setCustomTransportPerPerson] = useState('');

  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemModel, setNewItemModel] = useState('per_person');
  const [newItemOptional, setNewItemOptional] = useState(false);

  useEffect(() => {
    document.title = `${t.navCalc} - Paid to Pause`;
    apiFetch('/api/public/venues?limit=150')
      .then((res) => setVenuesList(res.items || []))
      .catch(() => {});
  }, [lang]);

  useEffect(() => {
    if (!selectedVenueSlug) {
      setVenueDetail(null);
      return;
    }
    const q = origin ? `?lat=${origin.lat}&lng=${origin.lng}` : '';
    apiFetch(`/api/public/venues/${encodeURIComponent(selectedVenueSlug)}${q}`)
      .then((res) => {
        const v = res.venue;
        setVenueDetail(v);
        if (v.distance_km) setDistanceKm(Number((v.distance_km * 1.32).toFixed(1)));
        const starterAct = v.activities?.find((a) => !a.is_addon_only && a.min_price !== null);
        setPickedActivityIds(starterAct ? [starterAct.activity_id] : []);
        const starterMenu = !starterAct
          ? v.menu_items?.find((m) => m.item_role !== 'addon_only' && m.price !== null)
          : null;
        setPickedMenuIds(starterMenu ? [starterMenu.item_id] : []);
      })
      .catch(() => setVenueDetail(null));
  }, [selectedVenueSlug, origin]);

  const toggleId = (list, setList, id) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const addCustomLine = (e) => {
    e.preventDefault();
    if (!newItemName.trim() || newItemPrice === '') return;
    setCustomItems((prev) => [
      ...prev,
      {
        id: `CUST-${Date.now()}`,
        name: newItemName.trim(),
        unitPriceBdt: Math.max(0, Number(newItemPrice)),
        pricingUnit: newItemModel,
        isOptional: newItemOptional,
      },
    ]);
    setNewItemName('');
    setNewItemPrice('');
    setNewItemOptional(false);
  };

  const breakdown = useMemo(() => {
    const selectedActivities = [
      ...(venueDetail?.activities || [])
        .filter((a) => pickedActivityIds.includes(a.activity_id))
        .map((a) => ({
          name: a.activity_name,
          unitPriceBdt: a.min_price,
          pricingUnit: a.pricing_unit,
          maxPeoplePerUnit: a.maximum_people,
          mandatoryFeePerPersonBdt: a.mandatory_fee,
          equipmentFeePerPersonBdt: a.equipment_fee,
          vatPercent: venueDetail?.vat_percent || 0,
          vatIncluded: venueDetail?.vat_included ?? true,
          serviceChargePercent: venueDetail?.service_charge_percent || 0,
          isOptional: false,
          priceStatus: a.price_status,
        })),
      ...customItems.map((c) => ({
        name: c.name,
        unitPriceBdt: c.unitPriceBdt,
        pricingUnit: c.pricingUnit,
        maxPeoplePerUnit: c.pricingUnit === 'per_group' ? groupSize : 1,
        isOptional: c.isOptional,
        priceStatus: 'ESTIMATED',
      })),
    ];

    const selectedFoodItems = (venueDetail?.menu_items || [])
      .filter((m) => pickedMenuIds.includes(m.item_id))
      .map((m) => ({
        name: m.item_name,
        unitPriceBdt: m.price,
        includedPeople: m.included_people || 1,
        vatPercent: venueDetail?.vat_percent || 0,
        vatIncluded: m.vat_included ?? venueDetail?.vat_included ?? true,
        serviceChargePercent: venueDetail?.service_charge_percent || 0,
        isOptional: false,
        priceStatus: m.price_status,
      }));

    return calculateGroupOutingBudget({
      groupSize,
      budgetPerPersonBdt: budgetBdt,
      entryFeePerPersonBdt: venueDetail?.entry_fee_bdt || 0,
      entryPriceStatus: venueDetail?.price_status,
      selectedActivities,
      selectedFoodItems,
      transport: {
        modeId: transportModeId,
        distanceKm,
        roundTrip: true,
        customPerPersonRoundTripBdt: customTransportPerPerson !== '' ? Number(customTransportPerPerson) : null,
      },
    });
  }, [
    groupSize,
    budgetBdt,
    venueDetail,
    pickedActivityIds,
    pickedMenuIds,
    customItems,
    transportModeId,
    distanceKm,
    customTransportPerPerson,
  ]);

  return (
    <div className="p2p-container py-6 space-y-5">
      <h1 className="text-2xl font-bold">{t.navCalc}</h1>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="p2p-card p-5 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="gc-friends" className="block text-xs font-semibold mb-1">{t.friends}</label>
              <input
                id="gc-friends"
                type="number"
                min="1"
                max="40"
                value={groupSize}
                onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value || 1)))}
                className="p2p-input font-taka"
              />
            </div>
            <div>
              <label htmlFor="gc-budget" className="block text-xs font-semibold mb-1">{t.budgetCap} (৳)</label>
              <input
                id="gc-budget"
                type="number"
                min="0"
                step="50"
                value={budgetBdt}
                onChange={(e) => setBudgetBdt(Math.max(0, Number(e.target.value || 0)))}
                className="p2p-input font-taka"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="gc-venue" className="block text-xs font-semibold mb-1">{t.pickVenue}</label>
              <select
                id="gc-venue"
                value={selectedVenueSlug}
                onChange={(e) => setSelectedVenueSlug(e.target.value)}
                className="p2p-input text-sm"
              >
                <option value="">{t.customOnly}</option>
                {venuesList.map((v) => (
                  <option key={v.venue_id} value={v.slug}>
                    {v.name} ({translateArea(v.area, lang)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {venueDetail && (venueDetail.activities?.length > 0 || venueDetail.menu_items?.length > 0) ? (
            <div className="p2p-card p-5 space-y-2.5">
              <h2 className="text-sm font-bold">{t.activitiesAndFood}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {(venueDetail.activities || []).map((a) => {
                  if (a.is_addon_only) return null;
                  const checked = pickedActivityIds.includes(a.activity_id);
                  return (
                    <label
                      key={a.activity_id}
                      className="p2p-well flex items-center justify-between gap-2 text-xs cursor-pointer"
                      style={checked ? { backgroundColor: 'var(--color-accent-soft)' } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(pickedActivityIds, setPickedActivityIds, a.activity_id)}
                        />
                        <span className="font-medium">{a.activity_name}</span>
                      </span>
                      <span className="font-taka font-semibold">
                        {a.min_price !== null ? formatTaka(a.min_price, lang) : t.statusUnknown}
                      </span>
                    </label>
                  );
                })}
                {(venueDetail.menu_items || []).map((m) => {
                  const checked = pickedMenuIds.includes(m.item_id);
                  return (
                    <label
                      key={m.item_id}
                      className="p2p-well flex items-center justify-between gap-2 text-xs cursor-pointer"
                      style={checked ? { backgroundColor: 'var(--color-accent-soft)' } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(pickedMenuIds, setPickedMenuIds, m.item_id)}
                        />
                        <span className="font-medium">{m.item_name}</span>
                      </span>
                      <span className="font-taka font-semibold">
                        {m.price !== null ? formatTaka(m.price, lang) : t.statusUnknown}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <form onSubmit={addCustomLine} className="p2p-card p-5 space-y-3">
            <h2 className="text-sm font-bold">{t.addExtra}</h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                placeholder={t.itemName}
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                className="p2p-input text-xs"
              />
              <input
                type="number"
                min="0"
                placeholder={t.priceBdt}
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(e.target.value)}
                className="p2p-input font-taka text-xs"
              />
              <select
                value={newItemModel}
                onChange={(e) => setNewItemModel(e.target.value)}
                className="p2p-input text-xs"
              >
                <option value="per_person">{t.perPersonUnit}</option>
                <option value="per_group">{t.splitGroup}</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={newItemOptional}
                  onChange={(e) => setNewItemOptional(e.target.checked)}
                />
                <span>{t.optionalItem}</span>
              </label>
              <button type="submit" className="p2p-btn-secondary text-xs py-1.5">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.addBtn}</span>
              </button>
            </div>
            {customItems.map((c) => (
              <div key={c.id} className="p2p-well flex items-center justify-between text-xs">
                <span>{c.name} ({formatTaka(c.unitPriceBdt, lang)})</span>
                <button
                  type="button"
                  onClick={() => setCustomItems((prev) => prev.filter((x) => x.id !== c.id))}
                  className="cursor-pointer"
                  style={{ color: 'var(--color-error)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </form>

          <div className="p2p-card p-5 space-y-3">
            <h2 className="text-sm font-bold">{t.transport}</h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={transportModeId}
                onChange={(e) => setTransportModeId(e.target.value)}
                className="p2p-input text-xs"
              >
                {meta.transportModes.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={distanceKm}
                onChange={(e) => setDistanceKm(Math.max(0.5, Number(e.target.value || 1)))}
                className="p2p-input font-taka text-xs"
                aria-label={t.oneWayKm}
              />
              <input
                type="number"
                min="0"
                placeholder={t.overrideFare}
                value={customTransportPerPerson}
                onChange={(e) => setCustomTransportPerPerson(e.target.value)}
                className="p2p-input font-taka text-xs"
              />
            </div>
          </div>
        </div>

        {/* Clean Summary Receipt */}
        <div className="lg:col-span-5">
          <div className="p2p-card sticky top-20 p-5 space-y-4">
            <div
              className="p2p-well p-4"
              style={{
                backgroundColor: breakdown.withinBudget ? 'var(--status-verified-bg)' : 'var(--color-error-soft)',
              }}
            >
              <div className="text-xs font-medium">{t.costSummary}</div>
              <div className="mt-1 font-taka text-3xl font-bold">
                {formatTaka(breakdown.individualCostWithOptionalBdt, lang)}{' '}
                <span className="text-sm font-normal">{t.perPerson}</span>
              </div>
              <div className="mt-1.5 font-taka text-xs font-semibold">
                {t.groupTotal}: {formatTaka(breakdown.totalGroupCostWithOptionalBdt, lang)} ({formatNum(groupSize, lang)})
              </div>
              {breakdown.remainingPerPersonBdt !== null ? (
                <div className="mt-1.5 text-xs font-semibold">
                  {breakdown.remainingPerPersonBdt >= 0
                    ? `${formatTaka(breakdown.remainingPerPersonBdt, lang)} ${t.withinBudgetMsg}`
                    : `${formatTaka(Math.abs(breakdown.remainingPerPersonBdt), lang)} ${t.overBudgetMsg}`}
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-ink-2)' }}>{t.directCharges}</span>
                <span className="font-taka font-semibold">{formatTaka(breakdown.perPersonDirectChargesBdt, lang)}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-ink-2)' }}>{t.sharedCharges}</span>
                <span className="font-taka font-semibold">{formatTaka(breakdown.fixedSharePerPersonBdt, lang)}</span>
              </div>
              {breakdown.optionalPerPersonBdt > 0 ? (
                <div className="flex justify-between">
                  <span style={{ color: 'var(--color-ink-2)' }}>{t.optionalCharges}</span>
                  <span className="font-taka font-semibold">{formatTaka(breakdown.optionalPerPersonBdt, lang)}</span>
                </div>
              ) : null}
            </div>

            <div className="pt-3 space-y-1.5" style={{ borderTop: '1px solid var(--color-rule)' }}>
              {breakdown.lineItems.map((line, idx) => (
                <div key={idx} className="flex justify-between gap-2 text-xs">
                  <span className="truncate">{line.name}</span>
                  <span className="font-taka font-semibold shrink-0">
                    {line.perPersonBdt !== null ? formatTaka(line.perPersonBdt, lang) : t.statusUnknown}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
