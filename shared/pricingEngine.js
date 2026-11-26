import {
  PRICE_STATUSES,
  PRICING_UNITS,
  GROUP_FIXED_UNITS,
  DHAKA_TRANSPORT_MODES,
} from './constants.js';

/**
 * Round BDT amounts cleanly to nearest whole Taka (or 2 decimals when needed).
 * @param {number} value
 * @returns {number}
 */
export function roundBdt(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

/**
 * Apply VAT and Service Charge when not already included.
 * @param {number} baseAmount
 * @param {{ vat_percent?: number, vat_included?: number|boolean, service_charge_percent?: number }} taxOpts
 * @returns {number}
 */
export function applyTaxesAndCharges(baseAmount, taxOpts = {}) {
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;
  const servicePct = Number(taxOpts.service_charge_percent || 0);
  const vatPct = Number(taxOpts.vat_percent || 0);
  const vatIncluded = taxOpts.vat_included === undefined ? true : Boolean(Number(taxOpts.vat_included));

  const withService = baseAmount * (1 + Math.max(0, servicePct) / 100);
  const total = vatIncluded ? withService : withService * (1 + Math.max(0, vatPct) / 100);
  return roundBdt(total);
}

/**
 * Evaluate price freshness relative to reference date.
 * @param {string|null|undefined} lastVerifiedDateStr ISO YYYY-MM-DD or timestamp
 * @param {string} priceStatus
 * @param {string} [referenceDateStr]
 */
export function evaluatePriceFreshness(lastVerifiedDateStr, priceStatus, referenceDateStr) {
  if (
    priceStatus === PRICE_STATUSES.UNKNOWN ||
    priceStatus === PRICE_STATUSES.UNVERIFIED ||
    priceStatus === PRICE_STATUSES.ESTIMATED
  ) {
    return {
      code: 'NEEDS_CONFIRMATION',
      label: 'Price needs confirmation',
      isStale: true,
      daysAgo: null,
    };
  }

  if (!lastVerifiedDateStr) {
    return {
      code: 'NEEDS_CONFIRMATION',
      label: 'Price needs confirmation',
      isStale: true,
      daysAgo: null,
    };
  }

  const verifiedMs = Date.parse(lastVerifiedDateStr);
  if (Number.isNaN(verifiedMs)) {
    return {
      code: 'NEEDS_CONFIRMATION',
      label: 'Price needs confirmation',
      isStale: true,
      daysAgo: null,
    };
  }

  const nowMs = referenceDateStr ? Date.parse(referenceDateStr) : Date.now();
  const diffDays = Math.max(0, Math.floor((nowMs - verifiedMs) / (1000 * 60 * 60 * 24)));

  if (diffDays === 0) {
    return { code: 'TODAY', label: 'Verified today', isStale: false, daysAgo: 0 };
  }
  if (diffDays <= 7) {
    return {
      code: 'WITHIN_7D',
      label: diffDays === 1 ? 'Verified 1 day ago' : `Verified ${diffDays} days ago`,
      isStale: false,
      daysAgo: diffDays,
    };
  }
  if (diffDays <= 30) {
    return {
      code: 'WITHIN_30D',
      label: `Verified ${diffDays} days ago`,
      isStale: false,
      daysAgo: diffDays,
    };
  }
  return {
    code: 'OLDER',
    label: 'Older information · needs recheck',
    isStale: true,
    daysAgo: diffDays,
  };
}

/**
 * Compute realistic minimum individual spend for a venue from its menu items, activities, and entry rules.
 * Rules enforced:
 * - Never invent prices.
 * - Never use `addon_only` items (e.g. extra sauce, water bottle) as minimum spend.
 * - Never mix ESTIMATED ranges into VERIFIED/PUBLISHED minimum spend.
 * - Add mandatory venue entry fee when applicable.
 *
 * @param {object} venue
 * @param {Array<object>} [menuItems]
 * @param {Array<object>} [activities]
 */
export function computeVenueSpendSummary(venue, menuItems = [], activities = []) {
  const entryFee = Number.isFinite(Number(venue.entry_fee_bdt)) && venue.entry_fee_bdt !== null && venue.entry_fee_bdt !== ''
    ? Number(venue.entry_fee_bdt)
    : null;

  if (venue.is_genuinely_free && (entryFee === 0 || entryFee === null) && venue.price_status === PRICE_STATUSES.FREE) {
    return {
      priceStatus: PRICE_STATUSES.FREE,
      reliableMinSpendBdt: 0,
      indicativeMinBdt: 0,
      indicativeMaxBdt: 0,
      displayHeadline: 'Free public access (৳0)',
      unitLabel: 'free entry',
    };
  }

  const reliableCandidates = [];
  const estimatedMinCandidates = [];
  const estimatedMaxCandidates = [];

  for (const item of menuItems) {
    if (item.item_role === 'addon_only') continue;
    const rawPrice = item.price ?? item.min_price;
    if (rawPrice === null || rawPrice === undefined || rawPrice === '') continue;
    const numPrice = Number(rawPrice);
    if (!Number.isFinite(numPrice) || numPrice < 0) continue;

    const people = Math.max(1, Number(item.included_people || 1));
    const perPersonBase = numPrice / people;
    const taxed = applyTaxesAndCharges(perPersonBase, {
      vat_percent: venue.vat_percent,
      vat_included: item.vat_included ?? venue.vat_included,
      service_charge_percent: venue.service_charge_percent,
    });

    if (item.price_status === PRICE_STATUSES.VERIFIED || item.price_status === PRICE_STATUSES.PUBLISHED) {
      reliableCandidates.push(taxed);
    } else if (item.price_status === PRICE_STATUSES.ESTIMATED) {
      estimatedMinCandidates.push(taxed);
      if (Number.isFinite(Number(item.max_price))) {
        estimatedMaxCandidates.push(roundBdt(Number(item.max_price) / people));
      }
    }
  }

  for (const act of activities) {
    if (act.is_addon_only) continue;
    if (act.pricing_unit === PRICING_UNITS.FREE && act.price_status === PRICE_STATUSES.FREE) {
      if ((entryFee || 0) === 0) reliableCandidates.push(0);
      continue;
    }

    const rawMin = act.min_price;
    if (rawMin === null || rawMin === undefined || rawMin === '') continue;
    const numMin = Number(rawMin);
    if (!Number.isFinite(numMin) || numMin < 0) continue;

    // For individual minimum realistic spend: if it's a group/slot activity, individual alone pays the slot or splits by minimum_people
    const divisor = GROUP_FIXED_UNITS.has(act.pricing_unit)
      ? Math.max(1, Number(act.maximum_people || act.minimum_people || 1))
      : 1;

    // Note: For strict single-person visit on a slot, keep track properly; here realistic per-person floor for typical group:
    const perPersonAct =
      (numMin / (GROUP_FIXED_UNITS.has(act.pricing_unit) ? Math.min(4, divisor) : 1)) +
      Number(act.mandatory_fee || 0) +
      Number(act.equipment_fee || 0) +
      Number(act.mandatory_purchase || 0);

    const totalWithEntry = perPersonAct + Math.max(0, Number(entryFee || 0));
    const taxed = applyTaxesAndCharges(totalWithEntry, {
      vat_percent: act.vat_percent ?? venue.vat_percent,
      vat_included: act.vat_included ?? venue.vat_included,
      service_charge_percent: act.service_charge_percent ?? venue.service_charge_percent,
    });

    if (act.price_status === PRICE_STATUSES.VERIFIED || act.price_status === PRICE_STATUSES.PUBLISHED) {
      reliableCandidates.push(taxed);
    } else if (act.price_status === PRICE_STATUSES.ESTIMATED) {
      estimatedMinCandidates.push(taxed);
      if (Number.isFinite(Number(act.max_price))) {
        estimatedMaxCandidates.push(roundBdt(Number(act.max_price)));
      }
    }
  }

  const minOrderFloor = Number.isFinite(Number(venue.min_order_bdt)) && Number(venue.min_order_bdt) > 0
    ? Number(venue.min_order_bdt)
    : 0;

  if (reliableCandidates.length > 0) {
    const cheapestReliable = Math.max(minOrderFloor, Math.min(...reliableCandidates));
    const hasVerified =
      venue.price_status === PRICE_STATUSES.VERIFIED ||
      menuItems.some((m) => m.price_status === PRICE_STATUSES.VERIFIED) ||
      activities.some((a) => a.price_status === PRICE_STATUSES.VERIFIED);

    const status = cheapestReliable === 0 && venue.is_genuinely_free
      ? PRICE_STATUSES.FREE
      : hasVerified
        ? PRICE_STATUSES.VERIFIED
        : PRICE_STATUSES.PUBLISHED;

    return {
      priceStatus: status,
      reliableMinSpendBdt: cheapestReliable,
      indicativeMinBdt: venue.indicative_min_bdt ?? null,
      indicativeMaxBdt: venue.indicative_max_bdt ?? null,
      displayHeadline: cheapestReliable === 0 ? 'Free public access (৳0)' : `Starting from ৳${cheapestReliable.toLocaleString('en-IN')}`,
      unitLabel: venue.price_unit_label || 'per person',
    };
  }

  // Check if venue itself has reliable official published min spend (e.g. buffet or museum ticket)
  if (
    (venue.price_status === PRICE_STATUSES.VERIFIED || venue.price_status === PRICE_STATUSES.PUBLISHED) &&
    venue.computed_min_spend_bdt !== null &&
    venue.computed_min_spend_bdt !== undefined &&
    venue.computed_min_spend_bdt !== ''
  ) {
    const minVal = roundBdt(Number(venue.computed_min_spend_bdt));
    return {
      priceStatus: venue.price_status,
      reliableMinSpendBdt: minVal,
      indicativeMinBdt: venue.indicative_min_bdt ?? null,
      indicativeMaxBdt: venue.indicative_max_bdt ?? null,
      displayHeadline: minVal === 0 && venue.is_genuinely_free ? 'Free public access (৳0)' : `Starting from ৳${minVal.toLocaleString('en-IN')}`,
      unitLabel: venue.price_unit_label || 'per person',
    };
  }

  // Free mall/complex entry where spending inside is optional (not genuinely free recreation)
  if (entryFee === 0 && !venue.is_genuinely_free) {
    return {
      priceStatus: venue.indicative_min_bdt ? PRICE_STATUSES.ESTIMATED : PRICE_STATUSES.UNKNOWN,
      reliableMinSpendBdt: null,
      indicativeMinBdt: venue.indicative_min_bdt ?? null,
      indicativeMaxBdt: venue.indicative_max_bdt ?? null,
      displayHeadline: 'Free venue entry · Activity/food prices vary',
      unitLabel: 'entry free; outlets paid separately',
    };
  }

  // Estimated range only (never claim "Starting from ৳X" as verified!)
  const estMin = estimatedMinCandidates.length > 0
    ? Math.min(...estimatedMinCandidates)
    : (venue.indicative_min_bdt !== null && venue.indicative_min_bdt !== '' && venue.indicative_min_bdt !== undefined
      ? roundBdt(Number(venue.indicative_min_bdt))
      : null);

  const estMax = estimatedMaxCandidates.length > 0
    ? Math.max(...estimatedMaxCandidates)
    : (venue.indicative_max_bdt !== null && venue.indicative_max_bdt !== '' && venue.indicative_max_bdt !== undefined
      ? roundBdt(Number(venue.indicative_max_bdt))
      : null);

  if (estMin !== null) {
    const rangeText = estMax && estMax > estMin
      ? `Indicative ৳${estMin.toLocaleString('en-IN')}–৳${estMax.toLocaleString('en-IN')}`
      : `Indicative ~৳${estMin.toLocaleString('en-IN')}`;
    return {
      priceStatus: PRICE_STATUSES.ESTIMATED,
      reliableMinSpendBdt: null,
      indicativeMinBdt: estMin,
      indicativeMaxBdt: estMax,
      displayHeadline: rangeText,
      unitLabel: venue.price_unit_label || 'estimated per person',
    };
  }

  return {
    priceStatus: venue.price_status === PRICE_STATUSES.UNVERIFIED ? PRICE_STATUSES.UNVERIFIED : PRICE_STATUSES.UNKNOWN,
    reliableMinSpendBdt: null,
    indicativeMinBdt: null,
    indicativeMaxBdt: null,
    displayHeadline: 'Price not verified',
    unitLabel: 'needs confirmation',
  };
}

/**
 * Estimate round-trip or single-leg Dhaka transport cost for a group of `groupSize` people.
 * Always tagged as ESTIMATED unless walking (FREE) or custom user-confirmed.
 *
 * @param {{
 *   modeId?: string,
 *   distanceKm?: number,
 *   groupSize?: number,
 *   roundTrip?: boolean,
 *   customPerPersonRoundTripBdt?: number | null,
 *   customTotalGroupRoundTripBdt?: number | null
 * }} opts
 */
export function calculateTransportBreakdown(opts = {}) {
  const groupSize = Math.max(1, Math.floor(Number(opts.groupSize || 1)));
  const roundTripMultiplier = opts.roundTrip === false ? 1 : 2;

  if (opts.customPerPersonRoundTripBdt !== null && opts.customPerPersonRoundTripBdt !== undefined && opts.customPerPersonRoundTripBdt !== '') {
    const perPerson = Math.max(0, roundBdt(Number(opts.customPerPersonRoundTripBdt)));
    return {
      modeId: 'custom_per_person',
      label: 'Custom per-person transport',
      perPersonCostBdt: perPerson,
      totalGroupCostBdt: perPerson * groupSize,
      fixedGroupCostBdt: 0,
      unitsRequired: groupSize,
      priceStatus: PRICE_STATUSES.ESTIMATED,
    };
  }

  if (opts.customTotalGroupRoundTripBdt !== null && opts.customTotalGroupRoundTripBdt !== undefined && opts.customTotalGroupRoundTripBdt !== '') {
    const totalGroup = Math.max(0, roundBdt(Number(opts.customTotalGroupRoundTripBdt)));
    return {
      modeId: 'custom_group',
      label: 'Custom shared group transport',
      perPersonCostBdt: Math.ceil(totalGroup / groupSize),
      totalGroupCostBdt: totalGroup,
      fixedGroupCostBdt: totalGroup,
      unitsRequired: 1,
      priceStatus: PRICE_STATUSES.ESTIMATED,
    };
  }

  const mode = DHAKA_TRANSPORT_MODES[opts.modeId] || DHAKA_TRANSPORT_MODES.walk;
  const distanceKm = Math.max(0.5, Number(opts.distanceKm || 3));

  if (mode.pricingModel === 'free') {
    return {
      modeId: mode.id,
      label: mode.label,
      perPersonCostBdt: 0,
      totalGroupCostBdt: 0,
      fixedGroupCostBdt: 0,
      unitsRequired: groupSize,
      priceStatus: PRICE_STATUSES.FREE,
    };
  }

  const rawOneWayUnitFare = Math.max(
    mode.minOneWayBdt || 0,
    roundBdt(mode.baseFareBdt + distanceKm * mode.perKmBdt)
  );
  const cappedOneWayUnitFare = mode.maxOneWayBdt
    ? Math.min(mode.maxOneWayBdt, rawOneWayUnitFare)
    : rawOneWayUnitFare;

  if (mode.pricingModel === 'shared_unit') {
    const vehiclesNeeded = Math.ceil(groupSize / Math.max(1, mode.maxCapacityPerUnit));
    const totalGroupCostBdt = vehiclesNeeded * cappedOneWayUnitFare * roundTripMultiplier;
    const perPersonCostBdt = Math.ceil(totalGroupCostBdt / groupSize);
    return {
      modeId: mode.id,
      label: `${mode.label} (${vehiclesNeeded} vehicle${vehiclesNeeded > 1 ? 's' : ''})`,
      perPersonCostBdt,
      totalGroupCostBdt,
      fixedGroupCostBdt: totalGroupCostBdt,
      unitsRequired: vehiclesNeeded,
      priceStatus: PRICE_STATUSES.ESTIMATED,
    };
  }

  // Per-person transit / moto
  const perPersonCostBdt = cappedOneWayUnitFare * roundTripMultiplier;
  return {
    modeId: mode.id,
    label: mode.label,
    perPersonCostBdt,
    totalGroupCostBdt: perPersonCostBdt * groupSize,
    fixedGroupCostBdt: 0,
    unitsRequired: groupSize,
    priceStatus: PRICE_STATUSES.ESTIMATED,
  };
}

/**
 * Deterministic Group & Individual Budget Calculator.
 * Crucial invariant (Section 6 & 8.4):
 * - NEVER divide a `per_person` cost by the number of people.
 * - Fixed group/slot/lane/table costs scale by ceil(groupSize / maxCapacityPerUnit) and split across groupSize.
 * - Entry fees, mandatory fees, equipment fees, and optional add-ons are tracked transparently.
 *
 * @param {{
 *   groupSize: number,
 *   budgetPerPersonBdt?: number | null,
 *   entryFeePerPersonBdt?: number,
 *   selectedActivities?: Array<{
 *     name: string,
 *     unitPriceBdt: number,
 *     pricingUnit: string,
 *     maxPeoplePerUnit?: number,
 *     quantity?: number,
 *     mandatoryFeePerPersonBdt?: number,
 *     equipmentFeePerPersonBdt?: number,
 *     vatPercent?: number,
 *     vatIncluded?: boolean | number,
 *     serviceChargePercent?: number,
 *     isOptional?: boolean,
 *     priceStatus?: string
 *   }>,
 *   selectedFoodItems?: Array<{
 *     name: string,
 *     unitPriceBdt: number,
 *     includedPeople?: number,
 *     quantity?: number,
 *     vatPercent?: number,
 *     vatIncluded?: boolean | number,
 *     serviceChargePercent?: number,
 *     isOptional?: boolean,
 *     priceStatus?: string
 *   }>,
 *   transport?: object
 * }} input
 */
export function calculateGroupOutingBudget(input) {
  const groupSize = Math.max(1, Math.floor(Number(input.groupSize || 1)));
  const budgetPerPersonBdt =
    input.budgetPerPersonBdt !== null && input.budgetPerPersonBdt !== undefined && input.budgetPerPersonBdt !== ''
      ? Math.max(0, roundBdt(Number(input.budgetPerPersonBdt)))
      : null;

  let perPersonDirectChargesBdt = 0; // Charges priced strictly per person (NEVER divided by groupSize)
  let fixedGroupChargesTotalBdt = 0; // Slot / lane / table / shared-vehicle charges for the whole group
  let optionalGroupTotalBdt = 0;
  const lineItems = [];
  let hasEstimated = false;
  let hasUnknown = false;

  // 1. Venue Entry Fee (strictly per person)
  const entryFeePerPerson = Math.max(0, roundBdt(Number(input.entryFeePerPersonBdt || 0)));
  if (entryFeePerPerson > 0) {
    const groupEntryTotal = entryFeePerPerson * groupSize;
    perPersonDirectChargesBdt += entryFeePerPerson;
    lineItems.push({
      type: 'entry_fee',
      name: 'Mandatory Venue Entry',
      pricingModel: 'per_person',
      perPersonBdt: entryFeePerPerson,
      groupTotalBdt: groupEntryTotal,
      isOptional: false,
      priceStatus: input.entryPriceStatus || PRICE_STATUSES.PUBLISHED,
    });
  }

  // 2. Activities
  for (const act of input.selectedActivities || []) {
    if (act.unitPriceBdt === null || act.unitPriceBdt === undefined || act.unitPriceBdt === '') {
      hasUnknown = true;
      lineItems.push({
        type: 'activity',
        name: act.name,
        pricingModel: act.pricingUnit || PRICING_UNITS.PER_PERSON,
        perPersonBdt: null,
        groupTotalBdt: null,
        isOptional: Boolean(act.isOptional),
        priceStatus: PRICE_STATUSES.UNKNOWN,
      });
      continue;
    }

    const status = act.priceStatus || PRICE_STATUSES.PUBLISHED;
    if (status === PRICE_STATUSES.ESTIMATED || status === PRICE_STATUSES.UNVERIFIED) {
      hasEstimated = true;
    }

    const baseUnit = Math.max(0, Number(act.unitPriceBdt));
    const unitWithTax = applyTaxesAndCharges(baseUnit, {
      vat_percent: act.vatPercent,
      vat_included: act.vatIncluded,
      service_charge_percent: act.serviceChargePercent,
    });
    const extraPerPerson =
      Math.max(0, roundBdt(Number(act.mandatoryFeePerPersonBdt || 0))) +
      Math.max(0, roundBdt(Number(act.equipmentFeePerPersonBdt || 0)));

    const durationOrGameQty = Math.max(1, Number(act.quantity || 1));

    if (GROUP_FIXED_UNITS.has(act.pricingUnit)) {
      const maxCap = Math.max(1, Number(act.maxPeoplePerUnit || groupSize));
      const unitsNeeded = Math.ceil(groupSize / maxCap) * durationOrGameQty;
      const fixedSubtotal = unitsNeeded * unitWithTax;
      const perPersonExtrasTotal = extraPerPerson * groupSize;
      const combinedGroupTotal = fixedSubtotal + perPersonExtrasTotal;
      const perPersonShare = Math.ceil(fixedSubtotal / groupSize) + extraPerPerson;

      if (act.isOptional) {
        optionalGroupTotalBdt += combinedGroupTotal;
      } else {
        fixedGroupChargesTotalBdt += fixedSubtotal;
        perPersonDirectChargesBdt += extraPerPerson;
      }

      lineItems.push({
        type: 'activity',
        name: `${act.name} (${unitsNeeded} ${act.pricingUnit.replace('per_', '').replace('_', '/')})`,
        pricingModel: 'fixed_group',
        perPersonBdt: perPersonShare,
        groupTotalBdt: combinedGroupTotal,
        isOptional: Boolean(act.isOptional),
        priceStatus: status,
      });
    } else {
      // Strictly per-person / per-ticket / per-game — NEVER divide by groupSize!
      const singlePersonCost = unitWithTax * durationOrGameQty + extraPerPerson;
      const groupTotal = singlePersonCost * groupSize;

      if (act.isOptional) {
        optionalGroupTotalBdt += groupTotal;
      } else {
        perPersonDirectChargesBdt += singlePersonCost;
      }

      lineItems.push({
        type: 'activity',
        name: act.name,
        pricingModel: 'per_person',
        perPersonBdt: singlePersonCost,
        groupTotalBdt: groupTotal,
        isOptional: Boolean(act.isOptional),
        priceStatus: status,
      });
    }
  }

  // 3. Food & Menu Items
  for (const food of input.selectedFoodItems || []) {
    if (food.unitPriceBdt === null || food.unitPriceBdt === undefined || food.unitPriceBdt === '') {
      hasUnknown = true;
      continue;
    }

    const status = food.priceStatus || PRICE_STATUSES.PUBLISHED;
    if (status === PRICE_STATUSES.ESTIMATED || status === PRICE_STATUSES.UNVERIFIED) {
      hasEstimated = true;
    }

    const unitWithTax = applyTaxesAndCharges(Math.max(0, Number(food.unitPriceBdt)), {
      vat_percent: food.vatPercent,
      vat_included: food.vatIncluded,
      service_charge_percent: food.serviceChargePercent,
    });
    const serves = Math.max(1, Number(food.includedPeople || 1));

    if (serves > 1) {
      // Shared platter (e.g. 1:3 Kacchi platter)
      const plattersNeeded = food.quantity ? Math.max(1, Number(food.quantity)) : Math.ceil(groupSize / serves);
      const platterGroupTotal = plattersNeeded * unitWithTax;
      const perPersonShare = Math.ceil(platterGroupTotal / groupSize);

      if (food.isOptional) {
        optionalGroupTotalBdt += platterGroupTotal;
      } else {
        fixedGroupChargesTotalBdt += platterGroupTotal;
      }

      lineItems.push({
        type: 'food_shared',
        name: `${food.name} (${plattersNeeded}× shared)`,
        pricingModel: 'fixed_group',
        perPersonBdt: perPersonShare,
        groupTotalBdt: platterGroupTotal,
        isOptional: Boolean(food.isOptional),
        priceStatus: status,
      });
    } else {
      // Individual meal/drink — each person orders `quantity` (default 1 per person)
      const qtyPerPerson = Math.max(1, Number(food.quantity || 1));
      const perPersonFood = unitWithTax * qtyPerPerson;
      const groupFoodTotal = perPersonFood * groupSize;

      if (food.isOptional) {
        optionalGroupTotalBdt += groupFoodTotal;
      } else {
        perPersonDirectChargesBdt += perPersonFood;
      }

      lineItems.push({
        type: 'food_individual',
        name: food.name,
        pricingModel: 'per_person',
        perPersonBdt: perPersonFood,
        groupTotalBdt: groupFoodTotal,
        isOptional: Boolean(food.isOptional),
        priceStatus: status,
      });
    }
  }

  // 4. Transport
  let transportSummary = null;
  if (input.transport) {
    transportSummary = calculateTransportBreakdown({
      ...input.transport,
      groupSize,
    });
    if (transportSummary.priceStatus === PRICE_STATUSES.ESTIMATED && transportSummary.totalGroupCostBdt > 0) {
      hasEstimated = true;
    }
    if (transportSummary.fixedGroupCostBdt > 0) {
      fixedGroupChargesTotalBdt += transportSummary.fixedGroupCostBdt;
    } else {
      perPersonDirectChargesBdt += transportSummary.perPersonCostBdt;
    }

    lineItems.push({
      type: 'transport',
      name: transportSummary.label,
      pricingModel: transportSummary.fixedGroupCostBdt > 0 ? 'fixed_group' : 'per_person',
      perPersonBdt: transportSummary.perPersonCostBdt,
      groupTotalBdt: transportSummary.totalGroupCostBdt,
      isOptional: false,
      priceStatus: transportSummary.priceStatus,
    });
  }

  const fixedSharePerPersonBdt = Math.ceil(fixedGroupChargesTotalBdt / groupSize);
  const optionalPerPersonBdt = Math.ceil(optionalGroupTotalBdt / groupSize);

  const coreIndividualCostBdt = perPersonDirectChargesBdt + fixedSharePerPersonBdt;
  const coreGroupTotalBdt = perPersonDirectChargesBdt * groupSize + fixedGroupChargesTotalBdt;

  const individualWithOptionalBdt = coreIndividualCostBdt + optionalPerPersonBdt;
  const groupTotalWithOptionalBdt = coreGroupTotalBdt + optionalGroupTotalBdt;

  const totalGroupBudgetBdt = budgetPerPersonBdt !== null ? budgetPerPersonBdt * groupSize : null;
  const remainingPerPersonBdt = budgetPerPersonBdt !== null ? budgetPerPersonBdt - individualWithOptionalBdt : null;
  const remainingGroupBudgetBdt = totalGroupBudgetBdt !== null ? totalGroupBudgetBdt - groupTotalWithOptionalBdt : null;

  return {
    groupSize,
    budgetPerPersonBdt,
    totalGroupBudgetBdt,
    perPersonDirectChargesBdt,
    fixedGroupChargesTotalBdt,
    fixedSharePerPersonBdt,
    optionalPerPersonBdt,
    optionalGroupTotalBdt,
    individualCostBdt: coreIndividualCostBdt,
    totalGroupCostBdt: coreGroupTotalBdt,
    individualCostWithOptionalBdt: individualWithOptionalBdt,
    totalGroupCostWithOptionalBdt: groupTotalWithOptionalBdt,
    remainingPerPersonBdt,
    remainingGroupBudgetBdt,
    withinBudget: remainingPerPersonBdt === null ? null : remainingPerPersonBdt >= 0,
    hasEstimatedItems: hasEstimated,
    hasUnknownItems: hasUnknown,
    lineItems,
    transportSummary,
  };
}

/**
 * Haversine distance in kilometers between two coordinates.
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number}
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every((n) => Number.isFinite(Number(n)))) {
    return null;
  }
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(2));
}
