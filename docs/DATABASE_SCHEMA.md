# Database Schema Documentation (Cloudflare D1 / SQLite)

Migrations live in `database/migrations/0001_initial_schema.sql` and `0002_indexes_and_views.sql`. Foreign keys (`PRAGMA foreign_keys = ON`) are enforced across all relations.

---

## 1. `areas`
Expandable Dhaka neighborhood directory (seeded with 45 Priority 1, 2, and 3 areas).

| Column | Type | Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `area_id` | `TEXT` | `PRIMARY KEY` | Stable ID (e.g. `AREA-GULSHAN-2`) |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | URL-safe slug (`gulshan-2`) |
| `name` | `TEXT` | `NOT NULL` | Display name (`Gulshan 2`) |
| `priority_tier` | `INTEGER` | `CHECK (1, 2, 3)` | Rollout priority tier |
| `parent_zone` | `TEXT` | `NOT NULL` | Macro zone (`North Dhaka`, `Central Dhaka`, etc.) |
| `center_lat` | `REAL` | `NOT NULL` | Area center latitude |
| `center_lng` | `REAL` | `NOT NULL` | Area center longitude |
| `is_active` | `INTEGER` | `DEFAULT 1` | Visibility toggle |

---

## 2. `campuses`
University starting hubs for Student Mode (seeded with BRACU, NSU, IUB, AIUB, EWU, UIU, DU, AUST).

| Column | Type | Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `campus_id` | `TEXT` | `PRIMARY KEY` | Stable ID (`CAMPUS-BRACU`) |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | Route slug (`brac-university`) |
| `short_name` | `TEXT` | `NOT NULL` | Short badge (`BRACU`) |
| `full_name` | `TEXT` | `NOT NULL` | Official university name |
| `area_id` | `TEXT` | `REFERENCES areas(area_id)` | Host neighborhood |
| `latitude` / `longitude` | `REAL` | `NOT NULL` | Main campus gate coordinates |
| `default_radius_km` | `REAL` | `DEFAULT 3.0` | Default Student Mode search radius |
| `student_hangout_notes` | `TEXT` | | Local hangout circuit summary |
| `transport_hub_notes` | `TEXT` | | MRT, bus, water taxi, and rickshaw links |

---

## 3. `venues`
Primary Dhaka discovery entities.

| Column | Type | Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `venue_id` | `TEXT` | `PRIMARY KEY` | Stable ID (`PTP-001` … `PTP-125`) |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | SEO URL slug |
| `name` | `TEXT` | `NOT NULL` | Venue display name |
| `category` | `TEXT` | `NOT NULL` | `food`, `gaming`, `sports`, `creative`, `outdoor`, `events` |
| `subcategory` | `TEXT` | `NOT NULL` | Semicolon-delimited subcategory tags |
| `area_id` | `TEXT` | `REFERENCES areas(area_id)` | Foreign key to `areas` |
| `area` | `TEXT` | `NOT NULL` | Human-readable area label |
| `address` | `TEXT` | `NOT NULL` | Street address |
| `latitude` / `longitude` | `REAL` | Nullable | Geographic coordinates |
| `coord_precision` | `TEXT` | `exact\|street\|area_centroid\|missing` | Tracks whether coordinates are exact or area-level |
| `google_place_id` | `TEXT` | | Optional Google Place identifier |
| `opening_hours` / `opening_hours_source` | `TEXT` | | Schedule text + source URL (required for reliable Open Now) |
| `indoor_outdoor` | `TEXT` | `indoor\|outdoor\|both` | Environment setting |
| `suitable_group_min` / `max` | `INTEGER` | `DEFAULT 1 / 8` | Group size fit |
| `estimated_duration_min` | `INTEGER` | `DEFAULT 90` | Typical visit length in minutes |
| `student_friendly` | `INTEGER` | `0 \| 1` | Student suitability flag |
| `student_discount_verified` | `INTEGER` | `0 \| 1` | Strictly `0` unless venue-confirmed |
| `price_status` | `TEXT` | `VERIFIED\|PUBLISHED\|ESTIMATED\|UNVERIFIED\|UNKNOWN\|FREE` | Mandatory verification status |
| `is_genuinely_free` | `INTEGER` | `0 \| 1` | Distinguishes true zero-spend parks from free-door malls |
| `entry_fee_bdt` | `REAL` | Nullable | Mandatory admission charge in BDT |
| `computed_min_spend_bdt` | `REAL` | Nullable | Auto-computed reliable minimum realistic individual spend |
| `indicative_min_bdt` / `max_bdt` | `REAL` | Nullable | Estimated range (never mixed into `computed_min_spend_bdt`) |
| `vat_percent` / `vat_included` / `service_charge_percent` | `REAL / INT` | | Tax & service charge calculation flags |
| `operating_status` | `TEXT` | `open\|temporarily_closed\|flagged_closed\|unconfirmed` | Operational state |
| `publication_status` | `TEXT` | `published\|candidate_pending_review\|archived` | Editorial visibility state |
| `last_verified` | `TEXT` | ISO `YYYY-MM-DD` | Used for freshness badges & 30-day stale detection |

---

## 4. `menu_items`
Food & beverage items linked to `venues(venue_id)` (`ON DELETE CASCADE`).

- Key columns: `item_id` (`PK`), `venue_id` (`FK`), `item_name`, `category`, `item_role` (`primary_meal`, `light_bite`, `beverage`, `dessert`, `sharing_platter`, `addon_only`), `price`, `currency` (`BDT`), `serving_size`, `included_people`, `vat_included`, `price_status`, `source`, `last_verified`.

---

## 5. `activities`
Ticketed rides, games, turf slots, bowling lanes, museums, and free park activities linked to `venues(venue_id)`.

- Key columns: `activity_id` (`PK`), `venue_id` (`FK`), `activity_name`, `pricing_unit` (`per_person`, `per_hour`, `per_game`, `per_session`, `per_group`, `per_table`, `per_booking`, `per_slot`, `per_lane_hour`, `free`), `min_price`, `max_price`, `minimum_people`, `maximum_people`, `duration_minutes`, `mandatory_fee`, `equipment_fee`, `is_addon_only`, `conditions`, `price_status`, `source`, `last_verified`.

---

## 6. `offers`, `price_sources`, `venue_media`, `import_batches`, `import_snapshots`, `admin_users`, `admin_sessions`, `rate_limits`

- `offers`: Dated deals, packages, and temporary events (`start_date`, `end_date`, `is_student_verified`, `verification_status`).
- `price_sources`: Source URL & verification audit log across venues, menus, activities, and offers.
- `venue_media`: R2 object keys and public URLs for uploaded menu scans and venue photos.
- `import_batches` & `import_snapshots`: Stores row-level before-images (`previous_json`) enabling lossless 1-click CSV import rollback.
- `admin_users` & `admin_sessions`: PBKDF2-SHA256 credentials and hashed session tokens with CSRF tokens.
- `rate_limits`: Sliding-window IP counters.

---

## 7. Indexes (`0002_indexes_and_views.sql`)

- `idx_venues_pub_area_cat` on `(publication_status, area_id, category)`
- `idx_venues_pub_min_spend` on `(publication_status, computed_min_spend_bdt)`
- `idx_venues_pub_status` on `(publication_status, price_status)`
- `idx_venues_coords` on `(latitude, longitude)`
- `idx_venues_free` on `(publication_status, is_genuinely_free)`
- `idx_menu_items_venue`, `idx_activities_venue`, `idx_offers_venue_dates`, `idx_price_sources_entity`, `idx_import_snapshots_batch`, `idx_admin_sessions_token`
