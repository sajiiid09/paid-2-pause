-- ============================================================================
-- Migration 0001: Initial Relational Schema for Paid to Pause (Cloudflare D1)
-- ============================================================================
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS areas (
  area_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  priority_tier INTEGER NOT NULL DEFAULT 3 CHECK (priority_tier IN (1, 2, 3)),
  parent_zone TEXT NOT NULL DEFAULT 'Dhaka',
  center_lat REAL NOT NULL,
  center_lng REAL NOT NULL,
  description TEXT DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS campuses (
  campus_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  short_name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  area_id TEXT NOT NULL REFERENCES areas(area_id) ON UPDATE CASCADE,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  default_radius_km REAL NOT NULL DEFAULT 3.0,
  student_hangout_notes TEXT DEFAULT '',
  transport_hub_notes TEXT DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS categories (
  category_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  group_slug TEXT NOT NULL,
  group_name TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS venues (
  venue_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL DEFAULT '',
  category_tags_json TEXT NOT NULL DEFAULT '[]',
  area_id TEXT REFERENCES areas(area_id) ON UPDATE CASCADE,
  area TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  latitude REAL,
  longitude REAL,
  coord_precision TEXT NOT NULL DEFAULT 'area_centroid' CHECK (coord_precision IN ('exact', 'street', 'area_centroid', 'missing')),
  google_place_id TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  website TEXT DEFAULT '',
  social_url TEXT DEFAULT '',
  opening_hours TEXT DEFAULT '',
  opening_hours_json TEXT DEFAULT '',
  opening_hours_source TEXT DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  indoor_outdoor TEXT NOT NULL DEFAULT 'indoor' CHECK (indoor_outdoor IN ('indoor', 'outdoor', 'both')),
  suitable_group_min INTEGER NOT NULL DEFAULT 1,
  suitable_group_max INTEGER NOT NULL DEFAULT 8,
  estimated_duration_min INTEGER NOT NULL DEFAULT 90,
  student_friendly INTEGER NOT NULL DEFAULT 1,
  student_discount_verified INTEGER NOT NULL DEFAULT 0,
  student_discount_notes TEXT DEFAULT '',
  accessibility_notes TEXT DEFAULT '',
  cover_image_url TEXT DEFAULT '',

  -- Strict Pricing & Honesty Governance
  price_status TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (price_status IN ('VERIFIED', 'PUBLISHED', 'ESTIMATED', 'UNVERIFIED', 'UNKNOWN', 'FREE')),
  is_genuinely_free INTEGER NOT NULL DEFAULT 0,
  entry_fee_bdt REAL,
  computed_min_spend_bdt REAL,
  indicative_min_bdt REAL,
  indicative_max_bdt REAL,
  price_unit_label TEXT DEFAULT 'per person',
  vat_percent REAL NOT NULL DEFAULT 0,
  vat_included INTEGER NOT NULL DEFAULT 1,
  service_charge_percent REAL NOT NULL DEFAULT 0,
  min_order_bdt REAL,
  price_notes TEXT DEFAULT '',
  source TEXT DEFAULT '',
  source_url TEXT DEFAULT '',
  source_type TEXT DEFAULT 'directory_lead',
  last_verified TEXT DEFAULT '',

  -- Editorial / Operational Status
  curated_score INTEGER NOT NULL DEFAULT 75,
  popularity_score INTEGER NOT NULL DEFAULT 70,
  operating_status TEXT NOT NULL DEFAULT 'open' CHECK (operating_status IN ('open', 'temporarily_closed', 'flagged_closed', 'unconfirmed')),
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('published', 'candidate_pending_review', 'archived')),
  manual_verification_required INTEGER NOT NULL DEFAULT 1,
  manual_fields_needed TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS menu_items (
  item_id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(venue_id) ON DELETE CASCADE ON UPDATE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Main',
  item_role TEXT NOT NULL DEFAULT 'primary_meal' CHECK (item_role IN ('primary_meal', 'light_bite', 'beverage', 'dessert', 'sharing_platter', 'addon_only')),
  price REAL,
  min_price REAL,
  max_price REAL,
  currency TEXT NOT NULL DEFAULT 'BDT',
  serving_size TEXT NOT NULL DEFAULT '1 person',
  included_people INTEGER NOT NULL DEFAULT 1,
  vat_included INTEGER NOT NULL DEFAULT 1,
  description TEXT DEFAULT '',
  menu_image_url TEXT DEFAULT '',
  price_status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (price_status IN ('VERIFIED', 'PUBLISHED', 'ESTIMATED', 'UNVERIFIED', 'UNKNOWN', 'FREE')),
  source TEXT DEFAULT '',
  last_verified TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS activities (
  activity_id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(venue_id) ON DELETE CASCADE ON UPDATE CASCADE,
  activity_name TEXT NOT NULL,
  activity_category TEXT NOT NULL DEFAULT 'recreation',
  pricing_unit TEXT NOT NULL DEFAULT 'per_person' CHECK (pricing_unit IN ('per_person', 'per_hour', 'per_game', 'per_session', 'per_group', 'per_table', 'per_booking', 'per_slot', 'per_lane_hour', 'free')),
  min_price REAL,
  max_price REAL,
  minimum_people INTEGER NOT NULL DEFAULT 1,
  maximum_people INTEGER NOT NULL DEFAULT 6,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  mandatory_fee REAL NOT NULL DEFAULT 0,
  equipment_fee REAL NOT NULL DEFAULT 0,
  mandatory_purchase REAL NOT NULL DEFAULT 0,
  deposit REAL NOT NULL DEFAULT 0,
  vat_percent REAL NOT NULL DEFAULT 0,
  vat_included INTEGER NOT NULL DEFAULT 1,
  service_charge_percent REAL NOT NULL DEFAULT 0,
  is_addon_only INTEGER NOT NULL DEFAULT 0,
  conditions TEXT DEFAULT '',
  valid_from TEXT DEFAULT '',
  valid_until TEXT DEFAULT '',
  price_status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (price_status IN ('VERIFIED', 'PUBLISHED', 'ESTIMATED', 'UNVERIFIED', 'UNKNOWN', 'FREE')),
  source TEXT DEFAULT '',
  last_verified TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS offers (
  offer_id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(venue_id) ON DELETE CASCADE ON UPDATE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  offer_type TEXT NOT NULL DEFAULT 'deal' CHECK (offer_type IN ('deal', 'student_discount', 'event', 'seasonal', 'package')),
  discount_type TEXT NOT NULL DEFAULT 'fixed_price' CHECK (discount_type IN ('percentage', 'fixed_amount', 'fixed_price', 'bogo', 'free_access')),
  discount_value REAL,
  start_date TEXT DEFAULT '',
  end_date TEXT DEFAULT '',
  is_student_verified INTEGER NOT NULL DEFAULT 0,
  terms TEXT DEFAULT '',
  source TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (verification_status IN ('VERIFIED', 'PUBLISHED', 'ESTIMATED', 'UNVERIFIED', 'UNKNOWN', 'FREE')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS price_sources (
  source_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('venue', 'menu_item', 'activity', 'offer', 'directory_reference')),
  entity_id TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'official_website',
  verification_method TEXT NOT NULL DEFAULT 'web_check',
  checked_at TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS venue_media (
  media_id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(venue_id) ON DELETE CASCADE ON UPDATE CASCADE,
  media_type TEXT NOT NULL DEFAULT 'menu_image' CHECK (media_type IN ('cover', 'gallery', 'menu_image')),
  r2_key TEXT DEFAULT '',
  public_url TEXT NOT NULL,
  caption TEXT DEFAULT '',
  attribution TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS import_batches (
  batch_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  filename TEXT NOT NULL DEFAULT '',
  total_rows INTEGER NOT NULL DEFAULT 0,
  inserted_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  rejected_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'committed' CHECK (status IN ('committed', 'rolled_back')),
  imported_by TEXT NOT NULL DEFAULT 'admin',
  error_csv TEXT DEFAULT '',
  summary_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  rolled_back_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS import_snapshots (
  snapshot_id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id TEXT NOT NULL REFERENCES import_batches(batch_id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('insert', 'update')),
  previous_json TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admin_users (
  admin_id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  iterations INTEGER NOT NULL DEFAULT 100000,
  role TEXT NOT NULL DEFAULT 'superadmin',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_login_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  session_id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admin_users(admin_id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 1,
  window_start INTEGER NOT NULL
);
