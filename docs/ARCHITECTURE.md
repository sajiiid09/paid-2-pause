# Architecture Documentation

## 1. High-Level System Design

Paid to Pause uses a **100% pure JavaScript** full-stack edge architecture running on Cloudflare:

- **Frontend (`frontend/`)**: React 19 + Vite 6 + React Router 7 + Tailwind CSS v4 + custom `:root` editorial token system (`tokens.css`). Admin routes (`/admin/*`) are code-split via `React.lazy` so ordinary visitors never download administrative bundle bytes.
- **Shared Core (`shared/`)**: Pure JavaScript deterministic modules (`constants.js`, `pricingEngine.js`, `csvSchemas.js`) shared directly by both the Cloudflare Worker backend and the React frontend, guaranteeing zero calculation drift between API filters and UI budget receipts.
- **Backend Edge Worker (`worker/`)**: Modular ES-module Cloudflare Worker handling `/api/public/*`, `/api/geo/*`, `/api/admin/*`, `/sitemap.xml`, `/robots.txt`, and dynamic HTML SEO metadata rewriting on `/venues/:slug`, `/campus/:slug`, and `/discover/:slug`.
- **Relational Database (`database/` -> Cloudflare D1)**: SQLite-compatible relational database enforcing foreign keys, composite indexes, audit snapshots (`import_batches`, `import_snapshots`), PBKDF2 admin credentials, and sliding-window rate limits.
- **Media Storage (Cloudflare R2, Optional)**: Supports direct multipart menu-scan uploads when `MEDIA_BUCKET` is bound, while seamlessly supporting external/public URLs when R2 is not enabled.

---

## 2. Deployment Topologies Supported

The codebase natively supports both Cloudflare hosting patterns on `paid2pause.sajiid.me`:

1. **Unified Cloudflare Worker + Static Assets (Recommended Default)**:
   - `wrangler.jsonc` bundles `worker/src/index.js` alongside `frontend/dist` (`assets.binding = "ASSETS"`, `not_found_handling = "single-page-application"`).
   - Static JS/CSS/image requests are served directly from Cloudflare's edge asset cache without invoking Worker compute billing (`run_worker_first` only intercepts `/api/*` and SEO HTML routes).
   - Zero CORS preflight latency and first-party `HttpOnly; SameSite=Lax; Secure` admin session cookies on `https://paid2pause.sajiid.me`.
2. **Split Cloudflare Pages + Cloudflare Worker**:
   - `frontend/` builds to `frontend/dist` with `VITE_API_BASE_URL=https://api.paid2pause.sajiid.me`, while `worker/` runs on `api.paid2pause.sajiid.me` with `ALLOWED_ORIGINS=https://paid2pause.sajiid.me`.

---

## 3. Authentication & Security Model

- **Password Storage**: Web Crypto `PBKDF2-SHA256` (`100,000` iterations + 16-byte random salt) with constant-time hash verification (`worker/src/utils/crypto.js`).
- **Session Tokens**: 256-bit random session token delivered in an `HttpOnly` cookie (`p2p_admin_session`); only the `SHA-256` digest of the token is stored in `admin_sessions.token_hash`.
- **CSRF Defense**: Every mutating `/api/admin/*` request (`POST`, `PUT`, `PATCH`, `DELETE`) requires an `X-CSRF-Token` header matching the active session's `csrf_token`.
- **SQL Injection & XSS**: 100% parameterized D1 `.prepare(...).bind(...)` statements plus server-side input sanitization (`sanitizeText`) and strict HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy: geolocation=(self)`).
- **Rate Limiting**: D1-backed sliding-window IP rate limiter protecting `/api/admin/auth/login` (`10 req / 15 min`), `/api/geo/routes` (`45 req / 5 min`), and `/api/geo/places` (`30 req / 5 min`).

---

## 4. Location, Privacy & Google Maps Integration

- **Privacy-First GPS**: Browser `navigator.geolocation.getCurrentPosition` is invoked **only** after the user reads the explicit privacy explanation in `LocationPickerModal` and clicks *"Use my current GPS location"*. No `watchPosition` background tracking is used, and user coordinates are never stored in D1.
- **Dual Map Engine (`InteractiveMap.jsx`)**:
  - Automatically renders **Google Maps JavaScript API** when `VITE_GOOGLE_MAPS_BROWSER_KEY` is provided.
  - Automatically falls back to an interactive **Leaflet + OpenStreetMap** map when no browser key is configured or if quota limits are hit.
- **Server-Side Places & Routes Proxy (`/api/geo/*`)**:
  - Keeps `GOOGLE_MAPS_SERVER_KEY` strictly on the Worker edge (never shipped in client JS).
  - Uses minimal Basic SKU field masks on `Places API (New)` and complies with Google's policy by storing only `google_place_id` alongside independently researched venue records.
