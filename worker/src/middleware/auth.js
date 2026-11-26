import { hashPassword, randomHex, sha256Hex } from '../utils/crypto.js';
import { errorResponse, parseCookies } from '../utils/http.js';

export const SESSION_COOKIE_NAME = 'p2p_admin_session';
const SESSION_TTL_HOURS = 24;

export async function ensureBootstrapAdmin(env) {
  const email = (env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
  const password = env.ADMIN_BOOTSTRAP_PASSWORD || '';
  if (!email || !password) return;

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM admin_users').first();
  if (Number(countRow?.cnt || 0) > 0) return;

  const salt = randomHex(16);
  const iterations = 100000;
  const passwordHash = await hashPassword(password, salt, iterations);

  await env.DB.prepare(
    `INSERT OR IGNORE INTO admin_users (admin_id, email, password_hash, password_salt, iterations, role)
     VALUES (?, ?, ?, ?, ?, 'superadmin')`
  )
    .bind('ADMIN-001', email, passwordHash, salt, iterations)
    .run();
}

export async function createAdminSession(db, adminId, request) {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const csrfToken = randomHex(24);
  const sessionId = `SESS-${randomHex(12)}`;
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600 * 1000).toISOString();
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const ua = (request.headers.get('User-Agent') || '').slice(0, 200);

  await db
    .prepare(
      `INSERT INTO admin_sessions (session_id, admin_id, token_hash, csrf_token, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(sessionId, adminId, tokenHash, csrfToken, expiresAt, ip, ua)
    .run();

  await db
    .prepare("UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE admin_id = ?")
    .bind(adminId)
    .run();

  return { rawToken, csrfToken, expiresAt, maxAgeSec: SESSION_TTL_HOURS * 3600 };
}

export function buildSessionCookie(rawToken, maxAgeSec, request) {
  const isHttps = new URL(request.url).protocol === 'https:';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export async function requireAdmin(request, env) {
  const cookies = parseCookies(request);
  let rawToken = cookies[SESSION_COOKIE_NAME] || '';
  if (!rawToken) {
    const authHeader = request.headers.get('Authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      rawToken = authHeader.slice(7).trim();
    }
  }

  if (!rawToken) {
    return {
      ok: false,
      response: errorResponse('Authentication required', 401, null, request, env),
    };
  }

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const session = await env.DB.prepare(
    `SELECT s.session_id, s.admin_id, s.csrf_token, s.expires_at, u.email, u.role
     FROM admin_sessions s
     JOIN admin_users u ON u.admin_id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(tokenHash, nowIso)
    .first();

  if (!session) {
    return {
      ok: false,
      response: errorResponse('Invalid or expired admin session', 401, null, request, env),
    };
  }

  const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  if (mutatingMethods.has(request.method.toUpperCase())) {
    const csrfHeader = request.headers.get('X-CSRF-Token') || '';
    if (!csrfHeader || csrfHeader !== session.csrf_token) {
      return {
        ok: false,
        response: errorResponse('Invalid or missing CSRF token', 403, null, request, env),
      };
    }
  }

  return { ok: true, admin: session };
}
