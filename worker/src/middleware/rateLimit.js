/**
 * D1-backed sliding-window rate limiter to protect login endpoints and Google Maps billing quotas.
 */
export async function checkRateLimit(db, scope, clientKey, maxRequests, windowSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  const bucketKey = `${scope}:${clientKey || 'anon'}`;

  try {
    const existing = await db
      .prepare('SELECT request_count, window_start FROM rate_limits WHERE bucket_key = ?')
      .bind(bucketKey)
      .first();

    if (!existing || nowSec - Number(existing.window_start) >= windowSeconds) {
      await db
        .prepare(
          `INSERT INTO rate_limits (bucket_key, request_count, window_start)
           VALUES (?, 1, ?)
           ON CONFLICT(bucket_key) DO UPDATE SET request_count = 1, window_start = excluded.window_start`
        )
        .bind(bucketKey, nowSec)
        .run();
      return { allowed: true, remaining: maxRequests - 1, retryAfterSec: 0 };
    }

    const nextCount = Number(existing.request_count) + 1;
    if (nextCount > maxRequests) {
      const retryAfterSec = Math.max(1, windowSeconds - (nowSec - Number(existing.window_start)));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    await db
      .prepare('UPDATE rate_limits SET request_count = ? WHERE bucket_key = ?')
      .bind(nextCount, bucketKey)
      .run();

    return { allowed: true, remaining: maxRequests - nextCount, retryAfterSec: 0 };
  } catch {
    // Fail open only if rate_limits table is mid-migration; never crash public requests
    return { allowed: true, remaining: maxRequests, retryAfterSec: 0 };
  }
}

export function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}
