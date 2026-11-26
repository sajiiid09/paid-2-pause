# Paid to Pause

> **Find something worth doing around Dhaka, without spending more than you can afford.**  
> Target Production Domain: **`https://paid2pause.sajiid.me`**

Paid to Pause is a 100% pure-JavaScript, location-aware, budget-first restaurant, activity, campus hangout, and free-recreation discovery platform built for Dhaka, Bangladesh (`৳ BDT`) on **React + Vite**, **Cloudflare Workers (Static Assets)**, **Cloudflare D1**, **Cloudflare R2** (optional), and **Google Maps Platform** (with automatic zero-key OpenStreetMap/Leaflet fallback).

---

## Quick Start (Local Development)

```bash
# 1. Install root & frontend dependencies
npm run setup

# 2. Create local Worker dev secrets from template
cp .dev.vars.example .dev.vars

# 3. Compile Dhaka CSV research dataset, run D1 migrations, and seed local D1
npm run db:init:local

# 4. Build frontend & launch unified local Cloudflare Worker + D1 server on http://localhost:8787
npm run preview
```

*(For hot-reloading Vite development, run `npm run dev:worker` in one terminal and `npm run dev:frontend` in another -> open `http://localhost:5173`.)*

---

## Automated Tests

```bash
npm test
```

Runs deterministic pricing & group-splitting math tests, RFC-4180 CSV validation + non-destructive merge + 1-click rollback tests, dynamic SEO rewrite tests, SQL injection checks, and PBKDF2 + cookie + CSRF security tests against real SQLite migrations.

---

## Deploy to Cloudflare (`https://paid2pause.sajiid.me`)

See **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)** for complete step-by-step commands covering both **Unified Cloudflare Workers + Static Assets** (`npm run deploy`) and **Cloudflare Pages + Workers** on your `sajiid.me` domain.

---

## Documentation Index (`docs/`)

- [PROJECT_OVERVIEW.md](./docs/PROJECT_OVERVIEW.md) — Vision, audience, and product scope
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Frontend, Worker, D1, auth, and Maps design
- [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) — Tables, fields, constraints, and indexes
- [API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) — Public, Geo, Admin, and CSV endpoints
- [DATA_COLLECTION.md](./docs/DATA_COLLECTION.md) — Price verification rules & CSV import templates
- [DEPLOYMENT.md](./docs/DEPLOYMENT.md) — Deploying to `paid2pause.sajiid.me` on Cloudflare
- [USER_GUIDE.md](./docs/USER_GUIDE.md) — Visitor guide to search, calculators, and planner
- [ADMIN_GUIDE.md](./docs/ADMIN_GUIDE.md) — Data Studio, verification queue, and CSV rollback guide
- [DECISIONS.md](./docs/DECISIONS.md) — Architectural Decision Records (ADRs)
- [KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md) — Honest dataset & credential notes
- [CHANGELOG.md](./docs/CHANGELOG.md) — Release history
- [PROGRESS.md](./docs/PROGRESS.md) — Phase-by-phase execution record
