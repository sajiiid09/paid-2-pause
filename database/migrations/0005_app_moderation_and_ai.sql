-- ============================================================================
-- Migration 0005: Review moderation, in-app reports, and the AI guide knowledge base
-- ============================================================================
ALTER TABLE venue_reviews ADD COLUMN status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden'));
-- SHA-256 of the app's random install id: lets people block an author or delete their own review without accounts.
ALTER TABLE venue_reviews ADD COLUMN author_key TEXT NOT NULL DEFAULT '';
ALTER TABLE venue_reviews ADD COLUMN accepted_terms INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_venue_reviews_status ON venue_reviews(status, created_at DESC);

CREATE TABLE IF NOT EXISTS content_reports (
  report_id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('review', 'ai_reply', 'venue')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  -- For AI replies: the question and answer the person chose to send with the report.
  content_snapshot TEXT NOT NULL DEFAULT '',
  reporter_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  resolved_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_content_reports_status ON content_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_target ON content_reports(target_type, target_id);

CREATE TABLE IF NOT EXISTS kb_chunks (
  venue_id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  -- base64 int8 unit vector; empty until embedded
  embedding TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS ai_cache (
  cache_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
