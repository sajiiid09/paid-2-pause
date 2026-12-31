import { withSecurityHeaders } from '../middleware/securityHeaders.js';

export function getCorsHeaders(request, env) {
  const origin = request?.headers?.get('Origin') || '';
  const allowedList = String(env?.ALLOWED_ORIGINS || 'https://paid2pause.sajiid.me')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (origin && allowedList.includes(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token, X-Install-Id, Authorization',
      Vary: 'Origin',
    };
  }
  return {};
}

export function jsonResponse(data, status = 200, extraHeaders = {}, request = null, env = null) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    ...getCorsHeaders(request, env),
    ...extraHeaders,
  });
  return withSecurityHeaders(new Response(JSON.stringify(data), { status, headers }));
}

export function errorResponse(message, status = 400, details = null, request = null, env = null) {
  const payload = { ok: false, error: message };
  if (details !== null && details !== undefined) {
    payload.details = details;
  }
  return jsonResponse(payload, status, {}, request, env);
}

export function parseCookies(request) {
  const raw = request.headers.get('Cookie') || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function sanitizeText(value, maxLen = 2000) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/<\s*\/?\s*script\b[^>]*>/gi, '')
    .trim()
    .slice(0, maxLen);
}

export function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export async function readJsonBody(request, maxBytes = 2_000_000) {
  const text = await request.text();
  if (text.length > maxBytes) {
    throw new Error('Request payload exceeds maximum allowed size');
  }
  if (!text.trim()) return {};
  return JSON.parse(text);
}
