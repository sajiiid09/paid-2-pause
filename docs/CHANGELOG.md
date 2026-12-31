# Changelog

## [2.0.0] — 2026-12-31

### Added
- **Store app**: separate app screens for Android and installed Windows (Home, Map, Ask AI, Plan, Saved, venue, settings, onboarding), with dark mode, text sizes, English and Bangla.
- **AI guide**: `POST /api/public/ai/ask` finds venues within budget from D1 with vector search. Gemini writes the answer when it is on and in quota; otherwise the reply is built from our data.
- **Moderation**: review terms, reports, author blocking, own-review delete, and `/admin/moderation` (migration `0005`).
- Privacy policy, terms, support page, web manifest and service worker.
- Store release guide in `docs/store/`.

### Changed
- Android asks for approximate location only and no longer allows backups.
- Pricedown and remote fonts replaced by bundled Baloo Da 2 and Hind Siliguri, on the website too.
- Reviews sent without accepting the terms (such as from the old APK) wait for a check.

## [1.1.1] — 2026-11-26

### Fixed & Added
- **WCAG AAA Button & Screen Readability**: Wrapped `base.css` inside `@layer base` and added explicit high-contrast rules on `a.p2p-btn-primary`, `a.p2p-chip-active`, status badges, and secondary text so `<Link>` buttons (`Details`, active chips, nav tabs) always render bright white text on deep emerald green (>8:1 contrast).
- **Automated `main` → Production CI/CD**: Added `.github/workflows/deploy.yml` and documented Cloudflare Workers Git Integration for automatic production updates on every `main` push.

## [1.1.0] — 2026-11-26

### Changed
- **Hallmark Map-First Redesign (`0 FAIL, 0 REFLEX, 0 WARN`)**: Replaced the multi-section landing page on `/` with a full-screen interactive Dhaka map (`calc(100dvh - 56px)`), floating budget/category filter pills, a compact side/bottom venue rail, and a simple 3-step onboarding overlay.
- **Typography Overhaul**: Switched UI & headings to clean `Inter` / `Helvetica Neue` + `Hind Siliguri` with `Pricedown Bl` on the English brand wordmark, trimming verbose copy across every page.
- **Full Bangla (`বাংলা` / `EN`) Localization**: Added instant 1-click language toggle in header with Bengali numeral formatting (`৳৫০০`), localized Dhaka area names, categories, status pills, calculators, and onboarding prompts.

## [1.0.0] — 2026-11-26

### Added
- **Phase 0 & Architecture**: Pure JavaScript full-stack workspace (`React 19 + Vite 6`, `Cloudflare Workers + Static Assets`, `Cloudflare D1`, optional `Cloudflare R2`) configured for `https://paid2pause.sajiid.me`.
- **Phase 1 Dhaka Venue & Pricing Dataset**: Compiled 125 Dhaka venues (`121` published + `4` held in admin candidate review), 45 neighborhoods across Priority 1–3 zones, 8 university campuses (`BRACU`, `NSU`, `IUB`, `AIUB`, `EWU`, `UIU`, `DU`, `AUST`), 40 menu items, 53 activities, 2 dated offers, and 132 source audit records from `dataset/paid_to_pause_research_pack` plus verified public research.
- **Phase 2 Backend & Pricing Engine**: Deterministic `shared/pricingEngine.js` (per-person vs. fixed group/slot/lane math, VAT/service-charge handling, freshness badges), parameterized D1 API routes, PBKDF2-SHA256 + `HttpOnly` cookie + CSRF admin auth, sliding-window IP rate limiting, and non-destructive CSV preview/commit/rollback engine.
- **Phase 3 & 4 Consumer Frontend & Geo**: Editorial Dhaka design system (`tokens.css`), Homepage, Explore (12 filters, 6 sort modes, split map), Venue Detail with live multi-mode routing, Group Budget Calculator, Multi-Stop Outing Planner, Student Mode, Free Activities, Curated SEO Guides, privacy-first GPS consent modal, and dual Google Maps JS + Leaflet/OpenStreetMap engine.
- **Phase 5 Admin Data Quality & CSV Studio**: Live Data Quality KPI dashboard, filterable research queues, Venue/Menu/Activity/Offer CRUD with map coordinate picker, CSV dry-run diff preview + 1-click rollback, and code-free Area/Campus creation.
- **Phase 6–8 SEO, QA & Documentation**: Dynamic Worker HTML SEO/Open Graph/JSON-LD rewriter, `/sitemap.xml`, `/robots.txt`, automated unit/CSV/API security tests (`9/9` passing), multi-viewport `agent-browser` verification (`360×640` through `1440×900`), and complete 12-document `docs/` handover suite.
