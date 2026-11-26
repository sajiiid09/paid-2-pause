# API Documentation

All API routes return UTF-8 JSON `{ ok: boolean, ... }` (except CSV file download routes, which return `text/csv`). Errors return `{ ok: false, error: "Human-readable message" }` with standard HTTP status codes (`400`, `401`, `403`, `404`, `429`, `500`).

---

## 1. Public Discovery & Calculation Endpoints

### `GET /api/public/meta`
Returns active Dhaka `areas`, `campuses`, `categoryGroups`, curated SEO `collections`, `budgetPresets`, `transportModes`, and honest database `stats`.

### `GET /api/public/venues`
Search, filter, and sort published Dhaka venues.
- **Query Parameters**:
  - `q`: Free-text search (name, area, subcategory, description, address)
  - `area`: Area ID, name, or slug (e.g. `Gulshan 2` or `gulshan-2`)
  - `campus`: Campus slug (e.g. `brac-university`, `nsu`, `university-of-dhaka`)
  - `lat`, `lng`, `radius_km`: Coordinate origin and maximum Haversine radius in km
  - `category`: `food`, `gaming`, `sports`, `creative`, `outdoor`, `events`
  - `min_cost`, `max_cost`: Per-person BDT budget bounds
  - `include_unknown`: `true` | `false` (whether to keep `UNKNOWN`-price venues when budget filters are active)
  - `free_only`: `true` (returns only `is_genuinely_free = 1` public spaces)
  - `student_friendly`: `true`
  - `indoor_outdoor`: `indoor` | `outdoor` | `both`
  - `open_now`: `true` (filters strictly venues with verified opening hours)
  - `group_size`: Minimum group capacity required
  - `max_duration`: Maximum visit duration in minutes
  - `price_status`: Comma-separated statuses (`VERIFIED,PUBLISHED,FREE`)
  - `sort`: `best_value` | `cheapest` | `closest` | `recently_verified` | `best_rated` | `popular`
  - `page`, `limit`

### `GET /api/public/venues/:slug`
Returns full venue dossier including `menu_items`, `activities`, `offers`, `price_sources`, `nearby_attractions`, and `affordable_alternatives`. Optional `?lat=...&lng=...` computes exact distance from user origin.

### `GET /api/public/discover/:collectionSlug`
Returns curated local guide metadata and matching live venues.

### `POST /api/public/calculate/group`
Computes deterministic individual and group costs.
- **Body**: `{ groupSize, budgetPerPersonBdt, entryFeePerPersonBdt, selectedActivities, selectedFoodItems, transport }`
- **Response**: `{ ok: true, breakdown: { individualCostBdt, totalGroupCostBdt, perPersonDirectChargesBdt, fixedGroupChargesTotalBdt, fixedSharePerPersonBdt, optionalPerPersonBdt, remainingPerPersonBdt, lineItems, ... } }`

### `POST /api/public/calculate/outing`
Multi-stop Outing Planner calculator combining multiple venues, inter-stop road distances, return journey, and separated verified vs. estimated subtotals.

---

## 2. Geo & Google Maps Proxy Endpoints (Rate-Limited)

### `POST /api/geo/routes`
- **Body**: `{ origin: { lat, lng }, destination: { lat, lng }, modeId: "walk"|"bus_metro"|"rickshaw"|"two_wheeler"|"cng"|"car", groupSize }`
- Calls Google Routes API (`computeRoutes`) when `GOOGLE_MAPS_SERVER_KEY` is set, or falls back cleanly to Dhaka road-adjusted Haversine distance + speed estimates, returning `distanceKm`, `durationMinutes`, `warnings`, and `roundTripFareEstimate`.

### `GET /api/geo/places/:placeId`
- Fetches live Google Places API (New) Basic fields (`displayName`, `formattedAddress`, `location`, `googleMapsUri`, `regularOpeningHours`) without storing restricted Google content in D1.

---

## 3. Administrative & CSV Endpoints (`/api/admin/*`)

Mutating requests require both a valid `p2p_admin_session` `HttpOnly` cookie and a matching `X-CSRF-Token` header.

- `POST /api/admin/auth/login` — `{ email, password }` -> sets `HttpOnly` cookie + returns `{ csrfToken, admin }`
- `POST /api/admin/auth/logout` — Clears session in D1 and browser
- `GET /api/admin/auth/me` — Returns active admin profile and `csrfToken`
- `GET /api/admin/dashboard/quality?flag=...` — Real-time Data Quality KPIs + filtered research worklist
- `GET | POST /api/admin/venues` & `GET | PUT | DELETE /api/admin/venues/:id`
- `POST /api/admin/menu-items` & `PUT | DELETE /api/admin/menu-items/:id`
- `POST /api/admin/activities` & `PUT | DELETE /api/admin/activities/:id`
- `POST /api/admin/offers` & `DELETE /api/admin/offers/:id`
- `POST /api/admin/areas` & `POST /api/admin/campuses`
- `POST /api/admin/media` — Uploads image to R2 (`MEDIA_BUCKET`) or registers URL
- `GET /api/admin/csv/templates/:entity` — Downloads blank canonical CSV template
- `GET /api/admin/csv/export/:entity` — Exports live D1 table to CSV
- `GET /api/admin/csv/batches` — Lists import history
- `POST /api/admin/csv/preview` — `{ entityType, csvText }` -> Dry-run diff preview + `errorCsv`
- `POST /api/admin/csv/commit` — `{ entityType, csvText, filename }` -> Safe non-destructive import + snapshot
- `POST /api/admin/csv/rollback/:batchId` — Reverses batch inserts and updates
