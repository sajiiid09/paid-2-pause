import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import { createInMemoryD1 } from './helpers/d1SqliteAdapter.js';

function createTestEnv() {
  const db = createInMemoryD1(true);
  return {
    DB: db,
    PUBLIC_SITE_URL: 'https://paid2pause.sajiid.me',
    ALLOWED_ORIGINS: 'https://paid2pause.sajiid.me,http://localhost:5173',
    ADMIN_BOOTSTRAP_EMAIL: 'admin@sajiid.me',
    ADMIN_BOOTSTRAP_PASSWORD: 'TestStrongPassword!2026',
    SESSION_SECRET: 'unit-test-secret-32-chars-minimum-12345',
    ASSETS: {
      async fetch() {
        return new Response(
          `<!doctype html><html><head><title>Default</title><meta name="description" content="Default" /><link rel="canonical" href="https://paid2pause.sajiid.me/" /><meta property="og:title" content="Default" /><meta property="og:description" content="Default" /><meta property="og:url" content="https://paid2pause.sajiid.me/" /></head><body><div id="root"></div></body></html>`,
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      },
    },
  };
}

test('Public Discovery, Free Filter, SQLi safety, Sitemap, and Dynamic SEO Metadata work accurately', async () => {
  const env = createTestEnv();

  // 1. Meta endpoint
  const metaRes = await worker.fetch(new Request('https://paid2pause.sajiid.me/api/public/meta'), env);
  assert.equal(metaRes.status, 200);
  const meta = await metaRes.json();
  assert.equal(meta.ok, true);
  assert.ok(meta.areas.length >= 40);
  assert.equal(meta.campuses.length, 8);

  // 2. Free-only filter excludes shopping malls and returns genuine ৳0 parks/spaces
  const freeRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/public/venues?free_only=true'),
    env
  );
  const freeData = await freeRes.json();
  assert.ok(freeData.items.length >= 8);
  for (const item of freeData.items) {
    assert.equal(item.is_genuinely_free, true);
    assert.equal(item.computed_min_spend_bdt, 0);
  }

  // 3. Zero published venues have UNKNOWN/UNVERIFIED prices and all have cover_image_url
  const allRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/public/venues?limit=200'),
    env
  );
  const allData = await allRes.json();
  assert.ok(allData.items.length >= 150);
  for (const item of allData.items) {
    assert.notEqual(item.price_status, 'UNKNOWN');
    assert.notEqual(item.price_status, 'UNVERIFIED');
    assert.ok(item.cover_image_url && item.cover_image_url.startsWith('http'), `Missing photo for ${item.venue_id}`);
  }

  // 3b. No-login community spend & review submission works and computes average
  const badReviewRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/public/venues/the-checkpoint/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name: 'Two Words', spend_bdt: 400 }),
    }),
    env
  );
  assert.equal(badReviewRes.status, 400);

  const okReviewRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/public/venues/the-checkpoint/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name: 'Sajid', spend_bdt: 450, rating: 5, comment: 'Great PS5 lounge', accepted_terms: true }),
    }),
    env
  );
  assert.equal(okReviewRes.status, 201);
  const okReviewData = await okReviewRes.json();
  assert.equal(okReviewData.ok, true);
  assert.equal(okReviewData.review.first_name, 'Sajid');
  assert.equal(okReviewData.review.spend_bdt, 450);
  assert.equal(okReviewData.community_spend.avg_bdt, 450);

  const cpRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/public/venues/the-checkpoint'),
    env
  );
  const cpData = await cpRes.json();
  assert.equal(cpData.venue.price_status, 'ESTIMATED');
  assert.equal(cpData.venue.reviews.length, 1);
  assert.equal(cpData.venue.community_spend.avg_bdt, 450);

  // 4. SQL injection attempt in search query is safely parameterized
  const sqliRes = await worker.fetch(
    new Request("https://paid2pause.sajiid.me/api/public/venues?q=' OR 1=1; DROP TABLE venues; --"),
    env
  );
  assert.equal(sqliRes.status, 200);
  const sqliData = await sqliRes.json();
  assert.equal(sqliData.total, 0);

  // 5. Sitemap & Dynamic HTML SEO Rewrite on /venues/ramna-park
  const smRes = await worker.fetch(new Request('https://paid2pause.sajiid.me/sitemap.xml'), env);
  const smXml = await smRes.text();
  assert.match(smXml, /https:\/\/paid2pause\.sajiid\.me\/venues\/ramna-park/);

  const pageRes = await worker.fetch(new Request('https://paid2pause.sajiid.me/venues/ramna-park'), env);
  const pageHtml = await pageRes.text();
  assert.match(pageHtml, /Ramna Park \(Ramna\)/);
  assert.match(pageHtml, /application\/ld\+json/);
});

test('Admin Security blocks unauthenticated access, enforces CSRF, and performs authenticated CRUD', async () => {
  const env = createTestEnv();

  // 1. Unauthenticated access to admin quality dashboard & CRUD must fail with 401
  const unauthRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/dashboard/quality'),
    env
  );
  assert.equal(unauthRes.status, 401);

  const unauthPost = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hacker Spot', area: 'Banani' }),
    }),
    env
  );
  assert.equal(unauthPost.status, 401);

  // 2. Wrong password returns 401
  const badLogin = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@sajiid.me', password: 'wrong' }),
    }),
    env
  );
  assert.equal(badLogin.status, 401);

  // 3. Valid login sets HttpOnly cookie and returns CSRF token (never password hash!)
  const loginRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@sajiid.me', password: 'TestStrongPassword!2026' }),
    }),
    env
  );
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get('Set-Cookie') || '';
  assert.match(setCookie, /HttpOnly/);
  const cookiePair = setCookie.split(';')[0];
  const loginBody = await loginRes.json();
  assert.ok(loginBody.csrfToken);
  assert.equal(loginBody.admin.password_hash, undefined);

  // 4. Authenticated POST without X-CSRF-Token must be blocked with 403 Forbidden
  const missingCsrf = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/venues', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ name: 'No CSRF Cafe', area: 'Banani' }),
    }),
    env
  );
  assert.equal(missingCsrf.status, 403);

  // 5. Authenticated POST WITH valid X-CSRF-Token succeeds and updates Data Quality metrics
  const createRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/venues', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        'X-CSRF-Token': loginBody.csrfToken,
      },
      body: JSON.stringify({
        venue_id: 'PTP-950',
        name: 'Verified Student Bistro',
        category: 'food',
        area: 'Dhanmondi',
        price_status: 'VERIFIED',
      }),
    }),
    env
  );
  assert.equal(createRes.status, 201);

  const qualRes = await worker.fetch(
    new Request('https://paid2pause.sajiid.me/api/admin/dashboard/quality', {
      headers: { Cookie: cookiePair },
    }),
    env
  );
  assert.equal(qualRes.status, 200);
  const qual = await qualRes.json();
  assert.equal(qual.metrics.totalVenues, 156);
});

test('BRACU and EWU campus queries restrict venues to their nearby corridor areas', async () => {
  const env = createTestEnv();
  const allowed = new Set([
    'Rampura',
    'Hatirjheel',
    'Badda',
    'Merul Badda',
    'Aftabnagar',
    'Banasree',
    'Gulshan 1',
    'Gulshan 2',
    'Banani',
  ]);

  for (const campusSlug of ['brac-university', 'ewu']) {
    const res = await worker.fetch(
      new Request(
        `https://paid2pause.sajiid.me/api/public/venues?campus=${campusSlug}&radius_km=8&include_unknown=true&limit=100`
      ),
      env
    );
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.items.length > 0, `Expected venues near ${campusSlug}`);
    for (const v of data.items) {
      assert.ok(
        allowed.has(v.area),
        `Unexpected area "${v.area}" for campus ${campusSlug} (${v.name})`
      );
    }
  }
});
