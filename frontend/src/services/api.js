const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

let csrfTokenMemory = sessionStorage.getItem('p2p_csrf') || '';

export function setCsrfToken(token) {
  csrfTokenMemory = token || '';
  if (token) sessionStorage.setItem('p2p_csrf', token);
  else sessionStorage.removeItem('p2p_csrf');
}

export function getCsrfToken() {
  return csrfTokenMemory;
}

export function resolveApiUrl(path) {
  return `${API_BASE}${path}`;
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrfTokenMemory && ['POST', 'PUT', 'PATCH', 'DELETE'].includes((options.method || 'GET').toUpperCase())) {
    headers.set('X-CSRF-Token', csrfTokenMemory);
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    credentials: 'include',
    headers,
    body:
      options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });

  const contentType = res.headers.get('Content-Type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details;
      throw err;
    }
    return data;
  }

  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return res.text();
}
