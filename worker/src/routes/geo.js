import { DHAKA_TRANSPORT_MODES } from '../../../shared/constants.js';
import { calculateTransportBreakdown, haversineKm } from '../../../shared/pricingEngine.js';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit.js';
import { errorResponse, jsonResponse, readJsonBody } from '../utils/http.js';

const DHAKA_SPEED_KMH = {
  WALK: 4.5,
  BICYCLE: 11,
  TWO_WHEELER: 22,
  DRIVE: 16,
  TRANSIT: 14,
};

export async function handleGeoRoutes(request, env, pathname) {
  const method = request.method.toUpperCase();
  const ip = getClientIp(request);

  // POST /api/geo/routes
  if (pathname === '/api/geo/routes' && method === 'POST') {
    const rl = await checkRateLimit(env.DB, 'geo_routes', ip, 45, 300);
    if (!rl.allowed) {
      return errorResponse(
        `Route lookup rate limit reached. Try again in ${rl.retryAfterSec}s.`,
        429,
        null,
        request,
        env
      );
    }

    const body = await readJsonBody(request);
    const origin = body.origin;
    const destination = body.destination;
    const modeId = body.modeId || 'walk';
    const groupSize = Math.max(1, Number(body.groupSize || 1));

    if (
      !origin ||
      !destination ||
      !Number.isFinite(Number(origin.lat)) ||
      !Number.isFinite(Number(origin.lng)) ||
      !Number.isFinite(Number(destination.lat)) ||
      !Number.isFinite(Number(destination.lng))
    ) {
      return errorResponse('Valid origin and destination coordinates are required', 400, null, request, env);
    }

    const modeMeta = DHAKA_TRANSPORT_MODES[modeId] || DHAKA_TRANSPORT_MODES.walk;
    const travelMode = modeMeta.googleTravelMode;

    const straightKm = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng) || 0;
    const approximateRoadKm = Number((straightKm * 1.32).toFixed(2));
    const speed = DHAKA_SPEED_KMH[travelMode] || 15;
    const approxDurationMinutes = Math.max(2, Math.round((approximateRoadKm / speed) * 60));

    let googleRoute = null;
    let provider = 'haversine_dhaka_estimate';
    const warnings = [];

    if (travelMode === 'BICYCLE') {
      warnings.push(
        'Dedicated cycling lane data in Dhaka is sparse; exercise caution on shared main roads.'
      );
    }

    if (env.GOOGLE_MAPS_SERVER_KEY) {
      try {
        const gRes = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': env.GOOGLE_MAPS_SERVER_KEY,
            'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.warnings',
          },
          body: JSON.stringify({
            origin: {
              location: {
                latLng: { latitude: Number(origin.lat), longitude: Number(origin.lng) },
              },
            },
            destination: {
              location: {
                latLng: { latitude: Number(destination.lat), longitude: Number(destination.lng) },
              },
            },
            travelMode,
            languageCode: 'en-US',
            units: 'METRIC',
          }),
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const first = gData?.routes?.[0];
          if (first) {
            const distKm = Number(((first.distanceMeters || 0) / 1000).toFixed(2));
            const durSec = parseInt(String(first.duration || '0s').replace('s', ''), 10) || 0;
            googleRoute = {
              distanceKm: distKm,
              durationMinutes: Math.max(1, Math.round(durSec / 60)),
              encodedPolyline: first.polyline?.encodedPolyline || null,
            };
            if (Array.isArray(first.warnings)) warnings.push(...first.warnings);
            provider = 'google_routes_api';
          } else if (travelMode === 'TRANSIT') {
            warnings.push(
              'Google Maps did not return a scheduled transit itinerary for this exact Dhaka pair; showing approximate road distance.'
            );
          }
        }
      } catch {
        warnings.push('Live Google Routes API unavailable; showing approximate Dhaka distance.');
      }
    }

    const finalDistanceKm = googleRoute ? googleRoute.distanceKm : approximateRoadKm;
    const finalDurationMin = googleRoute ? googleRoute.durationMinutes : approxDurationMinutes;

    const fareEstimate = calculateTransportBreakdown({
      modeId: modeMeta.id,
      distanceKm: finalDistanceKm,
      groupSize,
      roundTrip: true,
    });

    return jsonResponse(
      {
        ok: true,
        provider,
        travelMode,
        modeLabel: modeMeta.label,
        straightLineKm: straightKm,
        distanceKm: finalDistanceKm,
        durationMinutes: finalDurationMin,
        encodedPolyline: googleRoute?.encodedPolyline || null,
        roundTripFareEstimate: fareEstimate,
        warnings,
      },
      200,
      {},
      request,
      env
    );
  }

  // GET /api/geo/places/:placeId
  if (pathname.startsWith('/api/geo/places/') && method === 'GET') {
    const rl = await checkRateLimit(env.DB, 'geo_places', ip, 30, 300);
    if (!rl.allowed) {
      return errorResponse('Place lookup rate limit reached', 429, null, request, env);
    }

    const placeId = decodeURIComponent(pathname.slice('/api/geo/places/'.length)).trim();
    if (!placeId) {
      return errorResponse('Missing Google Place ID', 400, null, request, env);
    }

    if (!env.GOOGLE_MAPS_SERVER_KEY) {
      return jsonResponse(
        {
          ok: true,
          configured: false,
          placeId,
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(placeId)}`,
        },
        200,
        {},
        request,
        env
      );
    }

    // Minimal Basic SKU field mask to protect Google billing
    const gRes = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          'X-Goog-Api-Key': env.GOOGLE_MAPS_SERVER_KEY,
          'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,googleMapsUri,regularOpeningHours.weekdayDescriptions',
        },
      }
    );

    if (!gRes.ok) {
      return errorResponse('Unable to fetch live Google Place details', 502, null, request, env);
    }

    const place = await gRes.json();
    return jsonResponse({ ok: true, configured: true, place }, 200, {}, request, env);
  }

  return errorResponse('Geo endpoint not found', 404, null, request, env);
}
