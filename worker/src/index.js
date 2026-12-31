import { handlePublicRoutes } from './routes/public.js';
import { handleGeoRoutes } from './routes/geo.js';
import { handleAdminRoutes } from './routes/admin.js';
import { handleMapTileRoutes } from './routes/mapTiles.js';
import {
  generateRobotsTxt,
  generateSitemapXml,
  resolveRouteSeoMeta,
  rewriteHtmlWithSeo,
} from './services/seoService.js';
import { errorResponse, getCorsHeaders } from './utils/http.js';
import { syncKnowledgeBase } from './services/knowledgeBase.js';
import { withSecurityHeaders } from './middleware/securityHeaders.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;
    const baseUrl = env.PUBLIC_SITE_URL || `${url.protocol}//${url.host}`;

    // Handle CORS preflight cleanly (supports split Cloudflare Pages + Worker setup too)
    if (request.method === 'OPTIONS') {
      return withSecurityHeaders(
        new Response(null, {
          status: 204,
          headers: getCorsHeaders(request, env),
        })
      );
    }

    try {
      // SEO Crawl Endpoints
      if (pathname === '/robots.txt' && request.method === 'GET') {
        return withSecurityHeaders(
          new Response(generateRobotsTxt(baseUrl), {
            status: 200,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }

      if (pathname === '/sitemap.xml' && request.method === 'GET') {
        const xml = await generateSitemapXml(env.DB, baseUrl);
        return withSecurityHeaders(
          new Response(xml, {
            status: 200,
            headers: { 'Content-Type': 'application/xml; charset=utf-8' },
          })
        );
      }

      // Optional R2 Public Media Stream
      if (pathname.startsWith('/api/public/media/') && request.method === 'GET' && env.MEDIA_BUCKET) {
        const key = decodeURIComponent(pathname.slice('/api/public/media/'.length));
        const obj = await env.MEDIA_BUCKET.get(key);
        if (!obj) return errorResponse('Media asset not found', 404, null, request, env);
        const headers = new Headers();
        obj.writeHttpMetadata(headers);
        headers.set('Cache-Control', 'public, max-age=86400');
        return withSecurityHeaders(new Response(obj.body, { status: 200, headers }));
      }

      // API Routers
      if (pathname.startsWith('/api/public/')) {
        return await handlePublicRoutes(request, env, pathname, searchParams);
      }
      if (pathname.startsWith('/api/geo/')) {
        return await handleGeoRoutes(request, env, pathname);
      }
      if (pathname.startsWith('/api/map/')) {
        return await handleMapTileRoutes(request, env, pathname, ctx);
      }
      if (pathname.startsWith('/api/admin/')) {
        const adminRes = await handleAdminRoutes(request, env, pathname, searchParams);
        // Data edits and CSV imports refresh the AI guide's knowledge base in the background.
        const editsData = request.method !== 'GET' && !/\/(auth|moderation|csv\/preview)/.test(pathname);
        if (adminRes.ok && editsData && ctx?.waitUntil) {
          ctx.waitUntil(syncKnowledgeBase(env).catch((err) => console.error('Knowledge base sync failed:', err)));
        }
        return adminRes;
      }
      if (pathname.startsWith('/api/')) {
        return errorResponse('API route not found', 404, null, request, env);
      }

      // Serve Frontend Static Assets + Dynamic Edge SEO Injection on Deep Links
      if (env.ASSETS) {
        const assetRes = await env.ASSETS.fetch(request);
        if (
          request.method === 'GET' &&
          (pathname.startsWith('/venues/') ||
            pathname.startsWith('/discover/') ||
            pathname.startsWith('/campus/'))
        ) {
          const seoMeta = await resolveRouteSeoMeta(env.DB, pathname, baseUrl);
          if (seoMeta) {
            return await rewriteHtmlWithSeo(assetRes, seoMeta);
          }
        }
        return withSecurityHeaders(assetRes);
      }

      return errorResponse('Not found', 404, null, request, env);
    } catch (err) {
      console.error('Worker unhandled error:', err);
      return errorResponse('Internal server error', 500, null, request, env);
    }
  },

  // Hourly: embeds venues whose text changed, in small batches that fit the free quota.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(syncKnowledgeBase(env).catch((err) => console.error('Knowledge base sync failed:', err)));
  },
};
