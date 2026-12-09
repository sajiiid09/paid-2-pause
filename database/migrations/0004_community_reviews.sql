-- ============================================================================
-- Migration 0004: No-Login Community Spend & Reviews (Cloudflare D1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS venue_reviews (
  review_id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(venue_id) ON DELETE CASCADE ON UPDATE CASCADE,
  first_name TEXT NOT NULL,
  spend_bdt REAL NOT NULL CHECK (spend_bdt >= 0 AND spend_bdt <= 100000),
  rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_venue_reviews_venue_created
  ON venue_reviews(venue_id, created_at DESC);
