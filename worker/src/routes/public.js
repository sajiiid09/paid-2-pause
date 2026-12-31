import { handleAsk } from './ai.js';
import { createReport, deleteOwnReview, installKey } from '../services/moderationService.js';
import {
  BUDGET_PRESETS_BDT,
  CATEGORY_GROUPS,
  DHAKA_TRANSPORT_MODES,
  PRICE_STATUSES,
} from '../../../shared/constants.js';
import {
  calculateGroupOutingBudget,
  calculateTransportBreakdown,
  haversineKm,
} from '../../../shared/pricingEngine.js';
import { errorResponse, jsonResponse, readJsonBody } from '../utils/http.js';
import { createVenueReview, getVenueDetail, queryPublicVenues } from '../services/venueService.js';
import { CURATED_COLLECTIONS } from '../services/seoService.js';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit.js';

export async function handlePublicRoutes(request, env, pathname, searchParams) {
  const method = request.method.toUpperCase();

  // GET /api/public/meta
  if (pathname === '/api/public/meta' && method === 'GET') {
    const [areasRes, campusesRes, statsRow] = await Promise.all([
      env.DB.prepare('SELECT * FROM areas WHERE is_active = 1 ORDER BY priority_tier ASC, name ASC').all(),
      env.DB.prepare('SELECT * FROM campuses WHERE is_active = 1 ORDER BY short_name ASC').all(),
      env.DB.prepare(
        `SELECT
           COUNT(*) AS total_published,
           SUM(CASE WHEN price_status IN ('VERIFIED', 'PUBLISHED') THEN 1 ELSE 0 END) AS reliable_priced,
           SUM(CASE WHEN is_genuinely_free = 1 THEN 1 ELSE 0 END) AS free_venues,
           SUM(CASE WHEN price_status = 'ESTIMATED' THEN 1 ELSE 0 END) AS estimated_venues,
           SUM(CASE WHEN price_status IN ('UNKNOWN', 'UNVERIFIED') THEN 1 ELSE 0 END) AS unknown_venues
         FROM venues
         WHERE publication_status = 'published' AND operating_status = 'open'`
      ).first(),
    ]);

    return jsonResponse(
      {
        ok: true,
        areas: areasRes.results || [],
        campuses: campusesRes.results || [],
        categoryGroups: CATEGORY_GROUPS,
        collections: CURATED_COLLECTIONS,
        budgetPresets: BUDGET_PRESETS_BDT,
        transportModes: Object.values(DHAKA_TRANSPORT_MODES),
        stats: {
          totalPublished: Number(statsRow?.total_published || 0),
          reliablePriced: Number(statsRow?.reliable_priced || 0),
          freeVenues: Number(statsRow?.free_venues || 0),
          estimatedVenues: Number(statsRow?.estimated_venues || 0),
          unknownVenues: Number(statsRow?.unknown_venues || 0),
        },
      },
      200,
      {},
      request,
      env
    );
  }

  // GET /api/public/venues
  if (pathname === '/api/public/venues' && method === 'GET') {
    const params = Object.fromEntries(searchParams.entries());
    const result = await queryPublicVenues(env.DB, params);
    return jsonResponse({ ok: true, ...result }, 200, {}, request, env);
  }

  // POST /api/public/venues/:slug/reviews (No-login community spend & review submission)
  if (pathname.startsWith('/api/public/venues/') && pathname.endsWith('/reviews') && method === 'POST') {
    const slug = decodeURIComponent(
      pathname.slice('/api/public/venues/'.length, -'/reviews'.length)
    );
    const ip = getClientIp(request);
    const limit = await checkRateLimit(env.DB, 'public_review', ip, 15, 600);
    if (!limit.allowed) {
      return errorResponse(
        `Too many submissions. Please try again in ${limit.retryAfterSec}s.`,
        429,
        null,
        request,
        env
      );
    }

    try {
      const body = await readJsonBody(request);
      const result = await createVenueReview(env.DB, slug, body, await installKey(request));
      if (result.error) {
        return errorResponse(result.error, result.status || 400, null, request, env);
      }
      return jsonResponse(
        { ok: true, review: result.review, community_spend: result.community_spend },
        201,
        {},
        request,
        env
      );
    } catch (err) {
      return errorResponse(err.message || 'Invalid review submission', 400, null, request, env);
    }
  }

  // DELETE /api/public/reviews/:id (only the install that wrote it)
  if (pathname.startsWith('/api/public/reviews/') && method === 'DELETE') {
    const authorKey = await installKey(request);
    const reviewId = decodeURIComponent(pathname.slice('/api/public/reviews/'.length));
    const deleted = authorKey ? await deleteOwnReview(env.DB, reviewId, authorKey) : false;
    if (!deleted) return errorResponse('Review not found', 404, null, request, env);
    return jsonResponse({ ok: true }, 200, {}, request, env);
  }

  // POST /api/public/reports (review, AI reply, or wrong venue info)
  if (pathname === '/api/public/reports' && method === 'POST') {
    const limit = await checkRateLimit(env.DB, 'public_report', getClientIp(request), 20, 600);
    if (!limit.allowed) return errorResponse('Too many reports. Please try again later.', 429, null, request, env);
    try {
      const result = await createReport(env.DB, await readJsonBody(request, 20_000), await installKey(request));
      if (result.error) return errorResponse(result.error, 400, null, request, env);
      return jsonResponse({ ok: true, report_id: result.report_id }, 201, {}, request, env);
    } catch {
      return errorResponse('Invalid report', 400, null, request, env);
    }
  }

  // POST /api/public/ai/ask
  if (pathname === '/api/public/ai/ask' && method === 'POST') {
    return await handleAsk(request, env);
  }

  // GET /api/public/venues/:slug
  if (pathname.startsWith('/api/public/venues/') && method === 'GET') {
    const slug = decodeURIComponent(pathname.slice('/api/public/venues/'.length));
    const lat = searchParams.get('lat');
    const lng = searchParams.get('lng');
    const origin =
      lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
        ? { lat: Number(lat), lng: Number(lng) }
        : null;

    const detail = await getVenueDetail(env.DB, slug, origin);
    if (!detail) {
      return errorResponse('Venue not found', 404, null, request, env);
    }
    return jsonResponse({ ok: true, venue: detail }, 200, {}, request, env);
  }

  // GET /api/public/discover/:slug
  if (pathname.startsWith('/api/public/discover/') && method === 'GET') {
    const slug = decodeURIComponent(pathname.slice('/api/public/discover/'.length));
    const collection = CURATED_COLLECTIONS.find((c) => c.slug === slug);
    if (!collection) {
      return errorResponse('Collection not found', 404, null, request, env);
    }
    const result = await queryPublicVenues(env.DB, { ...collection.filters, limit: 60 });
    return jsonResponse({ ok: true, collection, ...result }, 200, {}, request, env);
  }

  // POST /api/public/calculate/group
  if (pathname === '/api/public/calculate/group' && method === 'POST') {
    try {
      const body = await readJsonBody(request);
      const breakdown = calculateGroupOutingBudget(body);
      return jsonResponse({ ok: true, breakdown }, 200, {}, request, env);
    } catch (err) {
      return errorResponse(err.message || 'Invalid calculation request', 400, null, request, env);
    }
  }

  // POST /api/public/calculate/outing
  if (pathname === '/api/public/calculate/outing' && method === 'POST') {
    try {
      const body = await readJsonBody(request);
      const groupSize = Math.max(1, Math.floor(Number(body.groupSize || 2)));
      const budgetPerPersonBdt =
        body.budgetPerPersonBdt !== null && body.budgetPerPersonBdt !== undefined && body.budgetPerPersonBdt !== ''
          ? Number(body.budgetPerPersonBdt)
          : null;
      const transportModeId = body.transportModeId || 'rickshaw';
      const stops = Array.isArray(body.stops) ? body.stops.slice(0, 5) : [];

      const startCoords =
        body.origin && Number.isFinite(Number(body.origin.lat)) && Number.isFinite(Number(body.origin.lng))
          ? { lat: Number(body.origin.lat), lng: Number(body.origin.lng) }
          : null;

      let prevCoords = startCoords;
      let totalRoadKm = 0;
      let verifiedOrPublishedPerPersonBdt = 0;
      let estimatedPerPersonBdt = 0;
      let unknownStopCount = 0;
      const resolvedStops = [];

      for (const stop of stops) {
        let stopName = stop.customName || 'Custom stop';
        let stopPerPersonBdt = stop.customPerPersonBdt !== undefined && stop.customPerPersonBdt !== ''
          ? Number(stop.customPerPersonBdt)
          : null;
        let stopGroupTotalBdt = stopPerPersonBdt !== null ? stopPerPersonBdt * groupSize : null;
        let stopStatus = stop.priceStatus || PRICE_STATUSES.ESTIMATED;
        let coords = null;
        let venueSlug = null;
        let areaLabel = '';

        if (stop.venueId) {
          const detail = await getVenueDetail(env.DB, stop.venueId);
          if (detail) {
            stopName = detail.name;
            venueSlug = detail.slug;
            areaLabel = detail.area;
            if (detail.latitude !== null && detail.longitude !== null) {
              coords = { lat: detail.latitude, lng: detail.longitude };
            }

            if (stopPerPersonBdt === null) {
              // Calculate using selected activity/item or venue floor
              const chosenAct = stop.activityId
                ? detail.activities.find((a) => a.activity_id === stop.activityId)
                : null;
              const chosenItem = stop.menuItemId
                ? detail.menu_items.find((m) => m.item_id === stop.menuItemId)
                : null;

              if (chosenAct || chosenItem) {
                const subCalc = calculateGroupOutingBudget({
                  groupSize,
                  entryFeePerPersonBdt: detail.entry_fee_bdt || 0,
                  selectedActivities: chosenAct
                    ? [
                        {
                          name: chosenAct.activity_name,
                          unitPriceBdt: chosenAct.min_price,
                          pricingUnit: chosenAct.pricing_unit,
                          maxPeoplePerUnit: chosenAct.maximum_people,
                          mandatoryFeePerPersonBdt: chosenAct.mandatory_fee,
                          equipmentFeePerPersonBdt: chosenAct.equipment_fee,
                          priceStatus: chosenAct.price_status,
                        },
                      ]
                    : [],
                  selectedFoodItems: chosenItem
                    ? [
                        {
                          name: chosenItem.item_name,
                          unitPriceBdt: chosenItem.price,
                          includedPeople: chosenItem.included_people,
                          priceStatus: chosenItem.price_status,
                        },
                      ]
                    : [],
                });
                stopPerPersonBdt = subCalc.individualCostBdt;
                stopGroupTotalBdt = subCalc.totalGroupCostBdt;
                stopStatus = subCalc.hasUnknownItems
                  ? PRICE_STATUSES.UNKNOWN
                  : subCalc.hasEstimatedItems
                    ? PRICE_STATUSES.ESTIMATED
                    : detail.price_status;
              } else if (detail.effective_budget_bdt !== null) {
                stopPerPersonBdt = detail.effective_budget_bdt;
                stopGroupTotalBdt = detail.effective_budget_bdt * groupSize;
                stopStatus = detail.price_status;
              } else {
                stopStatus = PRICE_STATUSES.UNKNOWN;
              }
            }
          }
        }

        let legKm = 0;
        if (prevCoords && coords) {
          const straightKm = haversineKm(prevCoords.lat, prevCoords.lng, coords.lat, coords.lng) || 0;
          legKm = Number((straightKm * 1.32).toFixed(2)); // Dhaka urban street winding factor
          totalRoadKm += legKm;
        }
        if (coords) prevCoords = coords;

        if (stopPerPersonBdt === null || stopStatus === PRICE_STATUSES.UNKNOWN) {
          unknownStopCount += 1;
        } else if (
          stopStatus === PRICE_STATUSES.VERIFIED ||
          stopStatus === PRICE_STATUSES.PUBLISHED ||
          stopStatus === PRICE_STATUSES.FREE
        ) {
          verifiedOrPublishedPerPersonBdt += stopPerPersonBdt;
        } else {
          estimatedPerPersonBdt += stopPerPersonBdt;
        }

        resolvedStops.push({
          role: stop.role || 'stop',
          venueId: stop.venueId || null,
          venueSlug,
          name: stopName,
          area: areaLabel,
          legDistanceKm: legKm,
          perPersonBdt: stopPerPersonBdt,
          groupTotalBdt: stopGroupTotalBdt,
          priceStatus: stopStatus,
        });
      }

      // Return journey leg back to origin if includeReturn is true
      let returnLegKm = 0;
      if (body.includeReturn !== false && startCoords && prevCoords && stops.length > 0) {
        const backStraight = haversineKm(prevCoords.lat, prevCoords.lng, startCoords.lat, startCoords.lng) || 0;
        returnLegKm = Number((backStraight * 1.32).toFixed(2));
        totalRoadKm += returnLegKm;
      }

      const transportLegDistance = totalRoadKm > 0 ? totalRoadKm : Math.max(2, stops.length * 2.5);
      const transport = calculateTransportBreakdown({
        modeId: transportModeId,
        distanceKm: transportLegDistance,
        groupSize,
        roundTrip: false, // `transportLegDistance` already sums all legs + return journey
        customPerPersonRoundTripBdt: body.customTransportPerPersonBdt,
      });

      estimatedPerPersonBdt += transport.perPersonCostBdt;
      const totalPerPersonBdt = verifiedOrPublishedPerPersonBdt + estimatedPerPersonBdt;
      const totalGroupBdt = totalPerPersonBdt * groupSize;

      return jsonResponse(
        {
          ok: true,
          plan: {
            groupSize,
            budgetPerPersonBdt,
            stops: resolvedStops,
            returnLegKm,
            totalEstimatedRoadKm: Number(totalRoadKm.toFixed(2)),
            transport,
            verifiedOrPublishedPerPersonBdt,
            estimatedPerPersonBdt,
            unknownStopCount,
            totalPerPersonBdt,
            totalGroupBdt,
            remainingPerPersonBdt:
              budgetPerPersonBdt !== null ? budgetPerPersonBdt - totalPerPersonBdt : null,
          },
        },
        200,
        {},
        request,
        env
      );
    } catch (err) {
      return errorResponse(err.message || 'Invalid outing plan request', 400, null, request, env);
    }
  }

  return errorResponse('Public endpoint not found', 404, null, request, env);
}
