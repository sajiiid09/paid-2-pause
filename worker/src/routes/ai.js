import { DHAKA_TRANSPORT_MODES } from '../../../shared/constants.js';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit.js';
import { findCandidates, plainPicks, plainReply, toCard, writeOverview } from '../services/guideService.js';
import { hasGemini } from '../services/gemini.js';
import { normalizeMessage, parseIntent } from '../services/guideIntent.js';
import { installKey } from '../services/moderationService.js';
import { sha256Hex } from '../utils/crypto.js';
import { errorResponse, jsonResponse, readJsonBody, sanitizeText } from '../utils/http.js';

const DAY = 86_400;
const CACHE_SECONDS = 6 * 3600;
const LIMITS = { perInstallDaily: 40, perIpDaily: 150, allDaily: 1000 };

// Gemini's unpaid tier may not serve people in the EEA, Switzerland or the UK: they get the plain guide.
const NO_FREE_TIER = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' ')
);

const clampNumber = (value, min, max) => {
  const n = Number(value);
  return value !== null && value !== '' && value !== undefined && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};

function readContext(body) {
  const lat = clampNumber(body.origin?.lat, 23, 25);
  const lng = clampNumber(body.origin?.lng, 89, 91.5);
  return {
    origin: lat !== null && lng !== null ? { lat, lng } : null,
    originLabel: sanitizeText(body.origin?.area, 60),
    budget: clampNumber(body.budget, 0, 200_000),
    group: Math.round(clampNumber(body.group, 1, 30) ?? 1),
    transport: DHAKA_TRANSPORT_MODES[body.transport] ? body.transport : 'rickshaw',
    interests: (Array.isArray(body.interests) ? body.interests : []).map(String).slice(0, 6),
  };
}

async function withinAiLimits(request, env, key) {
  const checks = [
    ['ai_install', key || getClientIp(request), LIMITS.perInstallDaily],
    ['ai_ip', getClientIp(request), LIMITS.perIpDaily],
    ['ai_all', 'global', LIMITS.allDaily],
  ];
  for (const [scope, id, max] of checks) {
    if (!(await checkRateLimit(env.DB, scope, id, max, DAY)).allowed) return false;
  }
  return true;
}

export async function handleAsk(request, env) {
  const burst = await checkRateLimit(env.DB, 'ai_burst', getClientIp(request), 20, 60);
  if (!burst.allowed) {
    return errorResponse('Too many questions at once. Please wait a minute.', 429, null, request, env);
  }

  let body;
  try {
    body = await readJsonBody(request, 20_000);
  } catch {
    return errorResponse('Invalid request', 400, null, request, env);
  }
  const message = sanitizeText(body.message, 500);
  if (!message) return errorResponse('Please type a question.', 400, null, request, env);

  const lang = body.lang === 'bn' ? 'bn' : 'en';
  const length = body.length === 'detailed' ? 'detailed' : 'short';
  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-6)
    .map((h) => ({ role: h?.role === 'user' ? 'user' : 'guide', text: sanitizeText(h?.text, 400) }))
    .filter((h) => h.text);

  const [areas, campuses] = await Promise.all([
    env.DB.prepare('SELECT name, center_lat, center_lng FROM areas WHERE is_active = 1').all(),
    env.DB.prepare('SELECT slug, short_name, full_name, latitude, longitude FROM campuses WHERE is_active = 1').all(),
  ]);
  const places = { areas: areas.results || [], campuses: campuses.results || [] };
  const intent = parseIntent(message, places);
  // A short follow-up ("something quieter?") keeps what was said earlier in the chat.
  for (const h of history.filter((x) => x.role === 'user').reverse()) {
    const earlier = parseIntent(h.text, places);
    if (intent.budget === null && !intent.free) {
      intent.budget = earlier.budget;
      intent.isTotal = earlier.budget !== null ? earlier.isTotal : intent.isTotal;
      intent.free = earlier.free;
    }
    intent.place ??= earlier.place;
    intent.group ??= earlier.group;
    if (!intent.categories.length) intent.categories = earlier.categories;
  }

  const context = readContext(body);
  const group = intent.group ?? context.group;
  const spoken = intent.budget !== null && intent.isTotal ? Math.floor(intent.budget / group) : intent.budget;
  const prefs = { ...context, group, place: intent.place, budget: intent.free ? null : (spoken ?? context.budget) };

  const wantsAi = body.use_ai !== false && hasGemini(env) && !NO_FREE_TIER.has(request.cf?.country);
  // Cache only standalone questions; rounded coordinates keep neighbours on the same entry.
  const cacheKey =
    wantsAi && !history.length
      ? await sha256Hex(
          JSON.stringify([
            normalizeMessage(message), lang, length, prefs.budget, group, prefs.transport, prefs.interests, prefs.originLabel,
            prefs.origin && [prefs.origin.lat.toFixed(2), prefs.origin.lng.toFixed(2)],
          ])
        )
      : null;
  if (cacheKey) {
    const hit = await env.DB.prepare('SELECT payload_json FROM ai_cache WHERE cache_key = ? AND expires_at > ?')
      .bind(cacheKey, Math.floor(Date.now() / 1000))
      .first();
    if (hit) {
      return jsonResponse({ ...JSON.parse(hit.payload_json), id: `AI-${crypto.randomUUID()}` }, 200, {}, request, env);
    }
  }

  const useAi = wantsAi && (await withinAiLimits(request, env, await installKey(request)));
  const { candidates, relaxed } = await findCandidates(env, { message, intent, prefs, useAi });
  const written = useAi
    ? await writeOverview(env, { message, history, prefs, candidates, relaxed, lang, length })
    : null;
  const picks = written ? written.picks : plainPicks(candidates);

  const payload = {
    ok: true,
    source: written ? 'ai' : 'guide',
    reply: written?.reply || plainReply({ lang, prefs, relaxed, count: picks.length, free: intent.free }),
    follow_up: written?.followUp || '',
    picks: picks.map(toCard),
    understood: {
      budget_bdt: prefs.budget,
      group: prefs.group,
      area: prefs.place?.label || prefs.originLabel || null,
      free: intent.free,
    },
  };
  if (cacheKey && written) {
    await env.DB.prepare(
      `INSERT INTO ai_cache (cache_key, payload_json, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, expires_at = excluded.expires_at`
    )
      .bind(cacheKey, JSON.stringify(payload), Math.floor(Date.now() / 1000) + CACHE_SECONDS)
      .run();
  }
  return jsonResponse({ ...payload, id: `AI-${crypto.randomUUID()}` }, 200, {}, request, env);
}
