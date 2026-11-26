# Administrator Guide — Paid to Pause Data Studio

Access the secure administration studio at **`https://paid2pause.sajiid.me/admin`** (or `http://localhost:8787/admin` locally).

---

## 1. Signing In

1. Navigate to `/admin/login`.
2. Enter your configured `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD`.
3. On first boot, Paid to Pause hashes your password using `PBKDF2-SHA256` (`100,000` iterations) into D1 and issues an `HttpOnly` session cookie paired with an anti-CSRF token.

---

## 2. Working the Price Verification & Data-Quality Dashboard (`/admin`)

The home screen displays real-time platform health:
- **Venue records**: Total active Dhaka records.
- **Official / Free confirmed**: Venues backed by `VERIFIED`, `PUBLISHED`, or `FREE` records.
- **Prices unknown**: Venues retained honestly without fabricated pricing.
- **Needs updating / recheck**: Venues with `ESTIMATED` ranges or verification dates older than 30 days.

Use the **Queue Filter Tabs** (`Missing prices`, `Awaiting verification`, `Outdated (>30d)`, `Missing menu/activity`, `Centroid / missing coords`, `Candidate review queue`, `Closed / unconfirmed`) and click **Verify / Edit** on any row to complete its record.

---

## 3. Adding or Editing Venues, Menus & Activities (`/admin/venues`)

1. Click **Add Venue** (`/admin/venues/new`) or **Edit** on an existing venue.
2. Fill in name, category, Dhaka neighborhood, street address, opening hours + source URL, and price status.
3. **Click directly on the embedded interactive map** to capture exact `latitude` and `longitude` coordinates (`coord_precision = exact`).
4. Once saved, use the three sub-panels at the bottom of the editor:
   - **Menu Items**: Add dishes/drinks, set `item_role` (`primary_meal`, `beverage`, `sharing_platter`, or `addon_only` so water/sauces don't distort minimum spend), price in `৳`, and source URL.
   - **Activities & Packages**: Set `pricing_unit` (`per_person`, `per_slot`, `per_lane_hour`, `per_group`, `per_hour`, `free`), `min_price`, `maximum_people`, and mandatory/equipment fees.
   - **Offers & Temporary Events**: Add dated deals or events with `start_date` and `end_date`.
5. Every save automatically recomputes the venue's **Minimum Realistic Spend** in D1.

---

## 4. Bulk Importing & Rolling Back CSVs (`/admin/csv`)

1. Download any blank template (`venues.csv`, `menu_items.csv`, `activities.csv`, `offers.csv`, `price_sources.csv`).
2. Upload your filled CSV file or paste CSV rows directly.
3. Click **1. Validate & preview changes**:
   - Inspect exact insert counts, non-destructive field updates (blank cells never overwrite existing data!), duplicate warnings, and download `error_report.csv` if any row had a malformed price or missing `venue_id`.
4. Click **2. Commit** to apply changes atomically with snapshot logging.
5. Need to undo an import? Click **Rollback** next to the batch ID in **Import History & Rollback**.

---

## 5. Adding New Areas or Universities (`/admin/areas`)

Use `/admin/areas` to add new neighborhoods (e.g. Purbachal, Savar, Narayanganj) or new university campuses (e.g. BUET, BUP, JnU, MIST) with center coordinates — they appear immediately across all public filters and Student Mode without any code changes.
