# Data Collection & Price Verification Guide

## 1. Non-Negotiable Data Integrity Rules

1. **Never invent a price**: If a venue's current menu or ticket rate cannot be confirmed from a legitimate source, set `price_status = UNKNOWN` and leave numeric price columns blank.
2. **Never scrape or copy protected directories wholesale**: Public directories (`foodee.bd`, `localoy.app`, etc.) may be used as discovery leads only. Independently verify official menus, websites, `.gov.bd` ticket portals, or direct venue announcements, and record every source URL in `price_sources`.
3. **Separate Free Mall Entry from Free Recreation**: Shopping malls have `entry_fee_bdt = 0` and `is_genuinely_free = 0`. Only true zero-spend public parks, lakes, walkways, and open cultural spaces receive `is_genuinely_free = 1` and `price_status = FREE`.
4. **Separate Add-ons from Minimum Spend**: Water bottles, extra sauces, or side drinks (`Borhani ৳70`) must use `item_role = addon_only` so they never distort a restaurant's realistic minimum meal spend.
5. **Google Maps Compliance**: Store `google_place_id` and independently verified coordinates/addresses in D1; do not scrape, cache, or rehost Google Maps photos or reviews.

---

## 2. Canonical Price Verification Statuses

| Status | When to Use |
| :--- | :--- |
| `VERIFIED` | Directly confirmed with the venue (in-person menu card, phone confirmation, or verified recent receipt). |
| `PUBLISHED` | Listed on an official venue website or official government ticket portal (e.g. `nationalmuseumticket.gov.bd`, `toggifunworld.com/price/`). |
| `FREE` | Confirmed zero-cost public entry and zero mandatory purchase (`is_genuinely_free = 1`). |
| `ESTIMATED` | Indicative range or item price reported by reputable secondary media (e.g. *The Business Standard*) or public menu aggregators awaiting direct recheck. |
| `UNVERIFIED` | Partial single-item mention where overall per-person spend cannot yet be determined. |
| `UNKNOWN` | Venue exists in Dhaka, but reliable pricing has not yet been collected. |

---

## 3. Adding Menus & Venues via CSV (`Admin Studio -> CSV Import / Export`)

Download blank templates directly from `/admin/csv` or `data/templates/`:

1. **`venues.csv`**:
   `venue_id,name,category,subcategory,area,address,latitude,longitude,google_place_id,phone,website,opening_hours,description,price_status,source,last_verified`
2. **`menu_items.csv`**:
   `item_id,venue_id,item_name,category,price,currency,serving_size,description,price_status,source,last_verified`
3. **`activities.csv`**:
   `activity_id,venue_id,activity_name,pricing_unit,min_price,max_price,minimum_people,maximum_people,duration_minutes,mandatory_fee,equipment_fee,price_status,source,last_verified`
4. **`offers.csv`**:
   `offer_id,venue_id,title,description,discount_type,discount_value,start_date,end_date,terms,source,verification_status`
5. **`price_sources.csv`**:
   `source_id,entity_type,entity_id,source_url,source_type,verification_method,checked_at,notes`

### Safe Non-Destructive Updates & Rollback
- **Blank cells never erase existing data**: If `PTP-067` already has an address and website in D1 and you upload a CSV row updating only `opening_hours` while leaving `website` blank, the existing `website` is preserved.
- **Always Preview First**: Click **1. Validate & preview changes** in `/admin/csv` to inspect inserts, field diffs, duplicate name+area warnings, and download any rejected-row `error_report.csv`.
- **1-Click Rollback**: Every committed import creates a snapshot batch (`IMP-YYYYMMDD-...`) that can be reversed in `/admin/csv`.
