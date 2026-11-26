-- ============================================================================
-- Migration 0002: Composite Indexes & Data Quality Views
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_venues_pub_area_cat
  ON venues(publication_status, area_id, category);

CREATE INDEX IF NOT EXISTS idx_venues_pub_min_spend
  ON venues(publication_status, computed_min_spend_bdt);

CREATE INDEX IF NOT EXISTS idx_venues_pub_status
  ON venues(publication_status, price_status);

CREATE INDEX IF NOT EXISTS idx_venues_coords
  ON venues(latitude, longitude);

CREATE INDEX IF NOT EXISTS idx_venues_free
  ON venues(publication_status, is_genuinely_free);

CREATE INDEX IF NOT EXISTS idx_menu_items_venue
  ON menu_items(venue_id, price_status);

CREATE INDEX IF NOT EXISTS idx_activities_venue
  ON activities(venue_id, price_status);

CREATE INDEX IF NOT EXISTS idx_offers_venue_dates
  ON offers(venue_id, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_price_sources_entity
  ON price_sources(entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_import_snapshots_batch
  ON import_snapshots(batch_id);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_token
  ON admin_sessions(token_hash, expires_at);
