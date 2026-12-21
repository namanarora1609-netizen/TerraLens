# Changelog

## 1.0.0 — 2026-12-21

First product release. Four phases, one repo.

### Phase 1 — Imagery foundation
- Landing page + Query mode app shell
- Geocoding via Nominatim (place name → bbox)
- Free imagery pipeline: Sentinel-2 L2A (10 m) + Landsat 9 (30 m) via earth-search STAC + TiTiler
- Side-by-side dated imagery viewer on MapLibre GL
- Queries persisted to SQLite

### Phase 2 — AI analyst layer
- Question planner → vision analysis → answer composer (Gemini or OpenAI-compatible; honest mock fallback)
- SSE streaming answers with inline dated evidence images
- Full audit log: every model call and image per query in the DB

### Phase 3 — Track mode, scheduler, credits
- Track mode: save an asset + standing question + cadence; dated readings on a timeline
- Scheduler: Vercel Cron (6-hourly re-checks) + `npm run recheck`, `CRON_SECRET` protected
- Credit system: 1,000 free/month (analysis 25, track 10, re-check 5), lazy monthly reset, gated actions
- Passwordless email + magic-code sign-in (DB-backed)
- Three seeded demo tracks (Abilene AI data centre, Strait of Hormuz, Port of Singapore)
- `/methodology` honesty page

### Phase 4 — Launch polish
- `/pricing`: Free vs Pro with Stripe checkout behind env (stub without key)
- SEO guide pages generated from live track data (every figure dated)
- Public share links with dynamic OG cards (verdict + evidence + dates)
- Weekly email digests via Resend (stub-logged without key); magic-code email via Resend when configured
- Rate limiting (30 queries/min, 10 analyses/min, 5 codes/10 min per IP)
- `/about`, loading skeletons, mobile layout polish, extended methodology
- Desktop packaging: Electron app with embedded Next server, Windows NSIS / macOS DMG / Linux AppImage configs, app icons
- Product identity: logo + favicon, product README, deploy guide

## Unreleased / ideas
- Hosted Postgres support for multi-instance deploys
- higher-cadence tracks, CSV export (Pro), Resend-powered digest scheduling defaults
