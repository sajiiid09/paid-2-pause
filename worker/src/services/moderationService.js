import { sha256Hex } from '../utils/crypto.js';
import { sanitizeText } from '../utils/http.js';

const REPORTS_TO_HIDE = 3;
const REPORT_REASONS = new Set([
  'offensive', 'hate', 'sexual', 'dangerous', 'spam', 'wrong_info', 'wrong_price', 'closed', 'privacy', 'other',
]);

// Links, phone numbers, emails and common abuse (English, Banglish, Bangla) wait for a person to check them.
const LINK_OR_CONTACT = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|xyz|info|me|io)\b|@\S+\.\S+|(?:\+?88)?[\s-]?01[3-9][\d\s-]{8,})/i;
const ABUSE = /\b(f+u+c+k\w*|sh[i1]t\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|rape\w*|whore\w*|slut\w*|porn\w*|magi|khanki\w*|chud\w*|choda\w*|bokachoda|madarchod\w*|bainchod\w*|shuor\w*|kuttar\w*)\b/i;
const ABUSE_BN = /(মাগি|মাগী|খানকি|চুদ|চোদ|বোকাচোদা|মাদারচোদ|বাইনচোদ|শুয়োর|কুত্তার বাচ্চা|ধর্ষণ)/;

export function reviewNeedsModeration(text) {
  const value = String(text || '');
  return LINK_OR_CONTACT.test(value) || ABUSE.test(value) || ABUSE_BN.test(value);
}

/** Hash of the app's random install id, or '' when the client sends none (website). */
export async function installKey(request) {
  const id = String(request.headers.get('X-Install-Id') || '').trim();
  if (!/^[A-Za-z0-9-]{16,64}$/.test(id)) return '';
  return (await sha256Hex(`install:${id}`)).slice(0, 32);
}

export async function deleteOwnReview(db, reviewId, authorKey) {
  const res = await db
    .prepare("DELETE FROM venue_reviews WHERE review_id = ? AND author_key = ? AND author_key != ''")
    .bind(reviewId, authorKey)
    .run();
  return Number(res.meta?.changes || 0) > 0;
}

export async function createReport(db, body, reporterKey) {
  const type = String(body.target_type || '');
  const targetId = sanitizeText(body.target_id, 80);
  const reason = String(body.reason || '');
  if (!['review', 'ai_reply', 'venue'].includes(type) || !targetId) return { error: 'Unknown report target' };
  if (!REPORT_REASONS.has(reason)) return { error: 'Please choose a reason' };

  if (reporterKey) {
    const existing = await db
      .prepare('SELECT report_id FROM content_reports WHERE target_type = ? AND target_id = ? AND reporter_key = ?')
      .bind(type, targetId, reporterKey)
      .first();
    if (existing) return { report_id: existing.report_id };
  }

  const reportId = `REP-${crypto.randomUUID()}`;
  await db
    .prepare(
      `INSERT INTO content_reports (report_id, target_type, target_id, reason, details, content_snapshot, reporter_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      reportId,
      type,
      targetId,
      reason,
      sanitizeText(body.details, 500),
      type === 'ai_reply' ? sanitizeText(body.content, 4000) : '',
      reporterKey
    )
    .run();

  // Several different people reporting a review hides it until an admin decides.
  if (type === 'review') {
    const row = await db
      .prepare(
        `SELECT COUNT(DISTINCT reporter_key) AS cnt FROM content_reports
         WHERE target_type = 'review' AND target_id = ? AND status = 'open' AND reporter_key != ''`
      )
      .bind(targetId)
      .first();
    if (Number(row?.cnt || 0) >= REPORTS_TO_HIDE) {
      await db
        .prepare("UPDATE venue_reviews SET status = 'pending' WHERE review_id = ? AND status = 'published'")
        .bind(targetId)
        .run();
    }
  }
  return { report_id: reportId };
}

export async function listModerationQueue(db) {
  const [reports, reviews] = await Promise.all([
    db
      .prepare(
        `SELECT r.*, v.first_name, v.comment, v.status AS review_status, p.name AS venue_name
         FROM content_reports r
         LEFT JOIN venue_reviews v ON r.target_type = 'review' AND v.review_id = r.target_id
         LEFT JOIN venues p ON p.venue_id = COALESCE(v.venue_id, r.target_id)
         WHERE r.status = 'open' ORDER BY r.created_at DESC LIMIT 200`
      )
      .all(),
    db
      .prepare(
        `SELECT r.review_id, r.first_name, r.comment, r.spend_bdt, r.rating, r.created_at, p.name AS venue_name
         FROM venue_reviews r LEFT JOIN venues p ON p.venue_id = r.venue_id
         WHERE r.status = 'pending' ORDER BY r.created_at DESC LIMIT 200`
      )
      .all(),
  ]);
  return { reports: reports.results || [], pending_reviews: reviews.results || [] };
}

export async function resolveModeration(db, body) {
  const id = String(body.id || '');
  const closeReports = (type, targetId) =>
    db
      .prepare(
        `UPDATE content_reports SET status = 'resolved', resolved_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE target_type = ? AND target_id = ? AND status = 'open'`
      )
      .bind(type, targetId)
      .run();

  if (body.action === 'publish_review' || body.action === 'hide_review') {
    await db
      .prepare('UPDATE venue_reviews SET status = ? WHERE review_id = ?')
      .bind(body.action === 'publish_review' ? 'published' : 'hidden', id)
      .run();
    await closeReports('review', id);
    return {};
  }
  if (body.action === 'resolve_report') {
    await db
      .prepare(
        `UPDATE content_reports SET status = 'resolved', resolved_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE report_id = ?`
      )
      .bind(id)
      .run();
    return {};
  }
  return { error: 'Unknown action' };
}
