# Architectural & Product Decisions Log

## ADR-001: Pure JavaScript Across Full Stack
- **Decision**: Enforce `.js` / `.jsx` / `.mjs` everywhere without TypeScript.
- **Alternatives Considered**: TypeScript across Vite + Worker.
- **Trade-off & Rationale**: Explicitly mandated by the project owner. Mitigated type risks via shared runtime validators (`shared/csvSchemas.js`), JSDoc signatures, and automated integration tests against real SQLite migrations.

## ADR-002: Unified Cloudflare Worker + Static Assets Topology (with Split Pages Compatibility)
- **Decision**: Default `wrangler.jsonc` serves `frontend/dist` via Cloudflare Workers Static Assets (`not_found_handling: "single-page-application"`, `run_worker_first` scoped to `/api/*` and SEO deep links) on `https://paid2pause.sajiid.me`, while supporting `VITE_API_BASE_URL` + CORS if deployed separately on Cloudflare Pages.
- **Alternatives Considered**: Separate Cloudflare Pages + Worker subdomains only; Pages Functions (`/functions`).
- **Rationale**: Eliminates cross-origin CORS preflights, enables first-party `HttpOnly` admin cookies, serves static assets at zero Worker compute cost, and enables dynamic edge SEO tag injection for WhatsApp/Messenger/search crawlers.

## ADR-003: Separating `entry_fee_bdt = 0` from `is_genuinely_free = 1`
- **Decision**: Shopping malls (`Bashundhara City`, `Jamuna Future Park`, `Pink City`, `Police Plaza`) carry `entry_fee_bdt = 0` and `is_genuinely_free = 0`, whereas public parks, lakes, walkways, and open libraries carry `is_genuinely_free = 1`.
- **Rationale**: Prevents commercial shopping complexes from polluting the *"Good times don't always cost money"* Free Hangouts experience.

## ADR-004: Item Roles & Strict Separation of `ESTIMATED` vs. `VERIFIED`/`PUBLISHED`
- **Decision**: Menu items carry `item_role` (`addon_only` excluded from minimum spend), and `computeVenueSpendSummary` never merges `ESTIMATED` ranges into `computed_min_spend_bdt` or fabricates `"Starting from ৳X"` on `UNKNOWN` venues.
- **Rationale**: Protects user trust — a `৳70` side drink or unverified rumor must never misrepresent the true minimum cost of visiting a venue.

## ADR-005: Dual Google Maps Platform + Zero-Key OpenStreetMap/Leaflet Fallback
- **Decision**: Render Google Maps JS API + server-proxied Places (New) & Routes API when keys are configured, and seamlessly fall back to interactive Leaflet + OpenStreetMap tiles + Dhaka road-factor Haversine estimates when keys are absent or quota-limited.
- **Rationale**: Respects Google API billing constraints, avoids vendor lock-in downtime, and never pretends Google Routes API returns Dhaka rickshaw/CNG BDT fares (labeling fare calculations transparently as `ESTIMATED`).

## ADR-006: Row-Level Snapshot Rollback & Non-Destructive CSV Merge
- **Decision**: Store pre-mutation JSON snapshots in `import_snapshots` per `batch_id` and ignore blank incoming CSV cells during updates.
- **Rationale**: Allows ongoing partial menu/hours CSV uploads over time without accidentally wiping previously verified phone numbers, coordinates, or prices, with instant 1-click undo if an import sheet had mistakes.
