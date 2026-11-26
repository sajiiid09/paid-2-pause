import { getVenueDetail } from './venueService.js';
import { withSecurityHeaders } from '../middleware/securityHeaders.js';

export const CURATED_COLLECTIONS = Object.freeze([
  {
    slug: 'affordable-restaurants-gulshan',
    title: 'Affordable Restaurants & Cafés in Gulshan',
    subtitle: 'Verified and indicative hangouts across Gulshan 1 and Gulshan 2 where friends can eat or grab coffee without luxury dining shock.',
    metaDescription: 'Explore budget-friendly cafés, burgers, bakeries, and restaurants in Gulshan 1 & Gulshan 2, Dhaka with transparent BDT pricing and verification status.',
    filters: { category: 'food', q: 'Gulshan', max_cost: 600, include_unknown: 'false', sort: 'cheapest' },
  },
  {
    slug: 'cafes-near-brac-university',
    title: 'Best Cafés & Hangouts Near BRAC University',
    subtitle: 'Walkable and short-rickshaw spots around Merul Badda, Hatirjheel, Aftabnagar, and Gulshan 1 for study breaks and group hangouts.',
    metaDescription: 'Discover student-friendly cafés, food spots, and lakeside walks near BRAC University Merul Badda campus in Dhaka.',
    filters: { campus: 'brac-university', radius_km: 3.8, sort: 'closest' },
  },
  {
    slug: 'things-to-do-bashundhara-under-500',
    title: 'Things to Do in Bashundhara R/A & Kuril Under ৳500',
    subtitle: 'Student-tested burgers, turf splits, cafés, and hangouts around NSU, IUB, and AIUB that fit a ৳500 per-person budget.',
    metaDescription: 'Find activities, turf slots, gaming lounges, and restaurants around Bashundhara R/A and Kuril in Dhaka under ৳500 per person.',
    filters: { campus: 'nsu', radius_km: 4.0, max_cost: 500, include_unknown: 'true', sort: 'best_value' },
  },
  {
    slug: 'cheap-gaming-zones-dhaka',
    title: 'Gaming Zones, Bowling, VR & Arcades in Dhaka',
    subtitle: 'Compare PS5 lounges, arcade tickets, laser tag, bowling lanes, and rage rooms across Dhaka with honest per-person and per-lane math.',
    metaDescription: 'Compare gaming cafés, bowling alleys, laser tag, VR simulators, and arcade prices in Dhaka in BDT.',
    filters: { category: 'gaming', sort: 'recently_verified' },
  },
  {
    slug: 'affordable-date-ideas-banani',
    title: 'Cafés, Rooftops & Hangout Ideas in Banani',
    subtitle: 'Specialty coffee, cultural spaces, bakeries, and relaxed dining in Banani with clear price confidence indicators.',
    metaDescription: 'Browse Banani coffee shops, cultural cafés, bakeries, and restaurants for relaxed Dhaka outings and dates.',
    filters: { area: 'Banani', sort: 'best_value' },
  },
  {
    slug: 'free-places-to-visit-dhaka',
    title: 'Free Places to Visit in Dhaka — Parks, Lakes & Book Spaces',
    subtitle: 'Good times don’t always cost money: public parks, waterfront walkways, heritage grounds, and open reading rooms with ৳0 entry.',
    metaDescription: 'Genuine zero-entry parks, lakes, walkways, and public reading rooms in Dhaka including Hatirjheel, Ramna Park, Dhanmondi Lake, Diabari, and Bengal Boi.',
    filters: { free_only: 'true', sort: 'best_rated' },
  },
  {
    slug: 'go-karting-and-turfs-dhaka',
    title: 'Go-Karting, Football Turfs & Active Sports in Dhaka',
    subtitle: 'Split 90-minute football turf slots, badminton courts, swimming passes, and Madani Avenue go-karting with your group.',
    metaDescription: 'Check Dhaka football turf slot rates, badminton court prices, swimming passes, and Courtside go-karting packages in BDT.',
    filters: { category: 'sports', sort: 'cheapest' },
  },
]);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateRobotsTxt(baseUrl) {
  const cleanBase = String(baseUrl || 'https://paid2pause.sajiid.me').replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function generateSitemapXml(db, baseUrl) {
  const cleanBase = String(baseUrl || 'https://paid2pause.sajiid.me').replace(/\/$/, '');
  const staticPaths = ['/', '/explore', '/calculator', '/planner', '/campus', '/free'];

  const [venuesRes, campusesRes] = await Promise.all([
    db.prepare("SELECT slug, updated_at FROM venues WHERE publication_status = 'published' ORDER BY slug ASC").all(),
    db.prepare('SELECT slug FROM campuses WHERE is_active = 1 ORDER BY slug ASC').all(),
  ]);

  const urls = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const p of staticPaths) {
    urls.push({ loc: `${cleanBase}${p}`, priority: p === '/' ? '1.0' : '0.8', lastmod: today });
  }
  for (const col of CURATED_COLLECTIONS) {
    urls.push({ loc: `${cleanBase}/discover/${col.slug}`, priority: '0.8', lastmod: today });
  }
  for (const c of campusesRes.results || []) {
    urls.push({ loc: `${cleanBase}/campus/${c.slug}`, priority: '0.8', lastmod: today });
  }
  for (const v of venuesRes.results || []) {
    const mod = v.updated_at ? String(v.updated_at).slice(0, 10) : today;
    urls.push({ loc: `${cleanBase}/venues/${v.slug}`, priority: '0.7', lastmod: mod });
  }

  const xmlItems = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlItems}\n</urlset>\n`;
}

export async function resolveRouteSeoMeta(db, pathname, baseUrl) {
  const cleanBase = String(baseUrl || 'https://paid2pause.sajiid.me').replace(/\/$/, '');

  if (pathname.startsWith('/venues/')) {
    const slug = decodeURIComponent(pathname.slice('/venues/'.length).split('/')[0]);
    const venue = await getVenueDetail(db, slug);
    if (venue) {
      const title = `${venue.name} (${venue.area}) — Prices, Menu & Outing Cost | Paid to Pause`;
      const desc = `${venue.name} in ${venue.area}, Dhaka: ${venue.price_headline}. ${venue.description}`.slice(0, 160);
      const canonical = `${cleanBase}/venues/${venue.slug}`;

      // Structured data ONLY when supported by accurate info (Section 14)
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': venue.category === 'food' ? 'Restaurant' : 'LocalBusiness',
        name: venue.name,
        description: venue.description,
        url: canonical,
        address: {
          '@type': 'PostalAddress',
          streetAddress: venue.address,
          addressLocality: venue.area,
          addressRegion: 'Dhaka',
          addressCountry: 'BD',
        },
      };
      if (venue.latitude && venue.longitude && venue.coord_precision === 'exact') {
        jsonLd.geo = {
          '@type': 'GeoCoordinates',
          latitude: venue.latitude,
          longitude: venue.longitude,
        };
      }
      if (venue.is_genuinely_free) {
        jsonLd.isAccessibleForFree = true;
      }

      return { title, description: desc, canonical, jsonLd };
    }
  }

  if (pathname.startsWith('/discover/')) {
    const slug = decodeURIComponent(pathname.slice('/discover/'.length).split('/')[0]);
    const col = CURATED_COLLECTIONS.find((c) => c.slug === slug);
    if (col) {
      return {
        title: `${col.title} | Paid to Pause Dhaka`,
        description: col.metaDescription,
        canonical: `${cleanBase}/discover/${col.slug}`,
        jsonLd: null,
      };
    }
  }

  if (pathname.startsWith('/campus/')) {
    const slug = decodeURIComponent(pathname.slice('/campus/'.length).split('/')[0]);
    const campus = await db.prepare('SELECT * FROM campuses WHERE slug = ?').bind(slug).first();
    if (campus) {
      return {
        title: `Hangouts & Affordable Food Near ${campus.short_name} (${campus.full_name}) | Paid to Pause`,
        description: `Student-budget restaurants, cafés, gaming lounges, and free hangouts near ${campus.full_name} in Dhaka. ${campus.student_hangout_notes}`.slice(0, 160),
        canonical: `${cleanBase}/campus/${campus.slug}`,
        jsonLd: null,
      };
    }
  }

  return null;
}

export async function rewriteHtmlWithSeo(assetResponse, meta) {
  if (!meta) return withSecurityHeaders(assetResponse);

  const html = await assetResponse.text();
  const escapedTitle = escapeHtml(meta.title);
  const escapedDesc = escapeHtml(meta.description);
  const escapedUrl = escapeHtml(meta.canonical);

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapedDesc}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapedUrl}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapedTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapedDesc}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapedUrl}" />`
    );

  if (meta.jsonLd) {
    const ldTag = `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>\n</head>`;
    updated = updated.replace('</head>', ldTag);
  }

  const headers = new Headers(assetResponse.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return withSecurityHeaders(
    new Response(updated, {
      status: assetResponse.status,
      headers,
    })
  );
}
