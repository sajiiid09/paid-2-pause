import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGroupOutingBudget,
  computeVenueSpendSummary,
  evaluatePriceFreshness,
} from '../shared/pricingEngine.js';
import { PRICE_STATUSES } from '../shared/constants.js';

test('Section 6 Mandatory Example: Entry ৳100 + Laser Tag ৳400/person + Transport ৳100 = ৳600/person', () => {
  const result = calculateGroupOutingBudget({
    groupSize: 4,
    budgetPerPersonBdt: 750,
    entryFeePerPersonBdt: 100,
    selectedActivities: [
      {
        name: 'Laser Tag',
        unitPriceBdt: 400,
        pricingUnit: 'per_person',
        priceStatus: PRICE_STATUSES.VERIFIED,
      },
    ],
    transport: {
      customPerPersonRoundTripBdt: 100,
    },
  });

  // Never divide per-person cost by groupSize!
  assert.equal(result.individualCostBdt, 600);
  assert.equal(result.totalGroupCostBdt, 2400);
  assert.equal(result.remainingPerPersonBdt, 150);
  assert.equal(result.withinBudget, true);
});

test('Fixed group slot (৳1,000 Top Turf midday slot) splits across 10 friends while per-person snacks do NOT split', () => {
  const result = calculateGroupOutingBudget({
    groupSize: 10,
    budgetPerPersonBdt: 350,
    selectedActivities: [
      {
        name: 'Midday Football Turf Slot',
        unitPriceBdt: 1000,
        pricingUnit: 'per_slot',
        maxPeoplePerUnit: 14,
        priceStatus: PRICE_STATUSES.PUBLISHED,
      },
    ],
    selectedFoodItems: [
      {
        name: 'Burger Meal',
        unitPriceBdt: 200,
        includedPeople: 1,
        priceStatus: PRICE_STATUSES.ESTIMATED,
      },
    ],
    transport: { modeId: 'walk' },
  });

  // ৳1,000 slot / 10 friends = ৳100 fixed share + ৳200 individual burger = ৳300/person
  assert.equal(result.fixedGroupChargesTotalBdt, 1000);
  assert.equal(result.fixedSharePerPersonBdt, 100);
  assert.equal(result.perPersonDirectChargesBdt, 200);
  assert.equal(result.individualCostBdt, 300);
  assert.equal(result.totalGroupCostBdt, 3000);
});

test('Bowling lane capacity scaling: 7 friends on a 5-person lane automatically books 2 lanes', () => {
  const result = calculateGroupOutingBudget({
    groupSize: 7,
    selectedActivities: [
      {
        name: 'Bowling Lane',
        unitPriceBdt: 1500,
        pricingUnit: 'per_lane_hour',
        maxPeoplePerUnit: 5,
      },
    ],
    transport: { modeId: 'walk' },
  });

  assert.equal(result.fixedGroupChargesTotalBdt, 3000);
  assert.equal(result.fixedSharePerPersonBdt, Math.ceil(3000 / 7));
});

test('Minimum realistic spend excludes addon_only items and never mixes ESTIMATED into VERIFIED', () => {
  const summary = computeVenueSpendSummary(
    {
      venue_id: 'TEST-1',
      price_status: PRICE_STATUSES.PUBLISHED,
      vat_percent: 0,
      vat_included: 1,
      service_charge_percent: 0,
    },
    [
      { item_name: 'Borhani Add-on', item_role: 'addon_only', price: 70, price_status: PRICE_STATUSES.PUBLISHED },
      { item_name: 'Mutton Tehari', item_role: 'primary_meal', price: 270, price_status: PRICE_STATUSES.PUBLISHED },
      { item_name: 'Rumored Cheap Snack', item_role: 'light_bite', price: 120, price_status: PRICE_STATUSES.ESTIMATED },
    ],
    []
  );

  assert.equal(summary.priceStatus, PRICE_STATUSES.PUBLISHED);
  assert.equal(summary.reliableMinSpendBdt, 270);
});

test('Shopping malls with free entry (is_genuinely_free = 0) never claim Free Public Access', () => {
  const mallSummary = computeVenueSpendSummary(
    {
      venue_id: 'MALL-1',
      entry_fee_bdt: 0,
      is_genuinely_free: 0,
      price_status: PRICE_STATUSES.UNKNOWN,
    },
    [],
    []
  );
  assert.equal(mallSummary.priceStatus, PRICE_STATUSES.UNKNOWN);
  assert.equal(mallSummary.reliableMinSpendBdt, null);
  assert.match(mallSummary.displayHeadline, /Free venue entry/i);
});

test('Price freshness flags dates older than 30 days as stale', () => {
  const today = evaluatePriceFreshness('2026-11-26', PRICE_STATUSES.VERIFIED, '2026-11-26T12:00:00Z');
  assert.equal(today.code, 'TODAY');
  assert.equal(today.isStale, false);

  const stale = evaluatePriceFreshness('2026-09-01', PRICE_STATUSES.VERIFIED, '2026-11-26T12:00:00Z');
  assert.equal(stale.code, 'OLDER');
  assert.equal(stale.isStale, true);
});
