# TerraLens 🛰️

**AI satellite intelligence on free imagery.** Type a question about a place —
a port, a factory, an AI data centre — and TerraLens resolves it, pulls the
latest free satellite captures, and shows you two dates side by side, each
stamped with its true capture date.

Inspired conceptually by [Aureum](https://aureum-eo.ai). Original product,
original code, original branding.

## Status: Phase 1

- [x] **Phase 1** — app skeleton, geocoding, free imagery lookup, map/imagery viewer, persistence
- [ ] **Phase 2** — AI analyst layer (question planner → vision analysis → answer composer, streaming)
- [ ] **Phase 3** — Track mode, scheduled re-checks, credit system, auth
- [ ] **Phase 4** — pricing, SEO pages, share cards, email digests, launch polish

## Quickstart

```bash
npm install
cp .env.example .env   # optional — free defaults are baked in
npm run dev            # http://localhost:3000
```

Then type a question and a place, e.g.:

- question: *"Is construction picking up around the new data centre?"*
- place: `Stargate data centre, Abilene, Texas`

You'll get the two most recent cloud-free captures side by side, zoomable, with
capture dates stamped on each. Every query is persisted to SQLite.

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | deploy-ready structure |
| Styling | Tailwind CSS v4 | dark spacey aesthetic |
| Map | MapLibre GL | free, no API key |
| Geocoding | OpenStreetMap Nominatim | free; 1 req/s respected, proper User-Agent set |
| Imagery discovery | element84 **earth-search** STAC API | AWS Open Data, **zero signup** |
| Imagery render | TiTiler demo instance (proxied) | renders public Sentinel-2 COGs, **zero signup** |
| Tile delivery | built-in `/api/imagery/tile/{z}/{x}/{y}` proxy | TiTiler demo sends no CORS headers, so the app proxies tiles and adds caching |
| Persistence | SQLite via `better-sqlite3` | dev DB; structured to swap to hosted Postgres |

## Data sources (all free, no signup required in Phase 1)

- **Sentinel-2 L2A** — 10 m, revisit ~5 days, COGs on AWS Open Data. Rendered
  as true-colour map tiles via TiTiler. This is the primary, full-resolution
  source.
- **Landsat 9/8 Collection 2 SR** — 30 m, revisit ~16 days. Discovery works via
  STAC; its AWS COGs are requester-pays so TerraLens shows the item's public
  quicklook preview instead of tiles (labelled honestly in the UI).

**APIs that required signup: none.** Every Phase 1 capability runs on
keyless public endpoints. The Copernicus Data Space (free account) or Sentinel
Hub free tier can be swapped in later for higher rate limits; both would be
coded behind env vars with graceful fallback.

## Architecture

```
src/
├── app/
│   ├── page.tsx                  # landing: big question box + how it works + recent lookups
│   ├── track/page.tsx            # Track mode placeholder (Phase 3)
│   ├── query/[id]/page.tsx       # persisted query → viewer
│   └── api/
│       ├── geocode/route.ts      # GET  place → coords + bbox (Nominatim)
│       ├── imagery/
│       │   ├── route.ts          # GET  bbox + days → available captures (STAC)
│       │   └── tile/[z]/[x]/[y]/route.ts  # CORS-free tile proxy (allowlisted AWS Open Data COGs)
│       └── queries/
│           ├── route.ts          # GET list / POST create (geocode + STAC + persist)
│           └── [id]/route.ts     # GET stored query with captures
├── components/
│   ├── QuestionBox.tsx           # question + place form
│   ├── QueryExperience.tsx       # synced MapLibre split view + capture picker + method line
│   └── Nav.tsx
└── lib/
    ├── nominatim.ts              # geocoding + progressive place-name fallback
    ├── stac.ts                   # STAC search, TiTiler tile URLs, comparison picker
    ├── queries.ts                # persistence service
    └── db.ts                     # better-sqlite3 singleton + schema
```

### Notable behaviour

- **Place-name fallback**: `Stargate data centre, Abilene, Texas` isn't a mapped
  feature, so geocoding progressively drops leading segments and matches
  `Abilene, Texas`, flagged in the UI.
- **Comparison picker**: prefers two Sentinel-2 captures from *different
  acquisition passes* (neighbouring MGRS granules share a datetime); any
  capture can be pinned to either pane.
- **Synced maps**: pan/zoom either pane and the other follows live.
- **Honesty line**: every query page states the imagery sources, that capture
  dates are true acquisition times (UTC), and that 10 m pixels can't resolve
  objects smaller than roughly a bus.

## Phase 2 — AI analyst layer

Optional: set `GEMINI_API_KEY` (or `OPENAI_API_KEY` + optional `OPENAI_BASE_URL`/`OPENAI_MODEL`) in `.env` to enable real analysis. Without a key, an honest mock analyst keeps the pipeline runnable.

Pipeline: **question planner** (LLM picks dates + look-fors) → **imagery analysis** (vision model on 2×2 tile patches of both captures) → **answer composer** (verdict + dated evidence bullets + "HOW I CHECKED" line). The answer streams over SSE (`POST /api/analyze`), evidence images render inline with capture dates, and every model call + evidence image is logged to SQLite (`model_calls`, `images_used`) for auditability. Every claim cites its capture date — never newer than the imagery.

## Phase 3 — Track mode, scheduler, credits

- **Track mode**: save an asset (name, place, standing question, re-check cadence) at `/track`. Each re-check looks for Sentinel-2/Landsat captures strictly newer than the last reading, runs the Phase 2 pipeline, and appends a dated reading (verdict + answer + evidence images) to the track's timeline.
- **Scheduler**: `GET /api/cron/recheck` re-checks every track that is due. Vercel Cron runs it every 6 hours (`vercel.json`); locally, `npm run recheck`. Protect it with `CRON_SECRET`.
- **Credits**: 1,000 free credits/month. AI analysis 25 · track create 10 · track re-check 5. Deducted on use, itemised in `/account`, actions gated at zero with an upgrade prompt.
- **Auth**: lightweight email + magic-code sign-in, DB-backed, no third-party dependency. Without email delivery configured the code is returned in the API response (dev mode); wire Resend in Phase 4.
- **Demo tracks**: three seeded tracks (Abilene data centre, Strait of Hormuz, Port of Singapore) with real historical readings, so the app looks alive on first visit.
- **/methodology**: honest explainer of sources, pipeline, and limits (10 m pixels, revisit gaps, clouds, capture-date discipline).

## API quick reference

```bash
# geocode
curl "localhost:3000/api/geocode?q=Abilene, Texas"

# imagery for a bbox, last 30 days
curl "localhost:3000/api/imagery?west=-99.85&south=32.35&east=-99.65&north=32.55&days=30"

# create a persisted query
curl -X POST localhost:3000/api/queries \
  -H 'Content-Type: application/json' \
  -d '{"question":"What is changing here?","place":"Abilene, Texas"}'
```

## Screenshots

![Imagery viewer — Abilene, Texas, 19 vs 12 Dec 2026](docs/screenshots/01-viewer-abilene.png)

![Landing page](docs/screenshots/02-landing.png)

## Honest limitations (Phase 1)

- Sentinel-2: 10 m pixels, ~5 day revisit, clouds block captures.
- Landsat renders as quicklook previews only (requester-pays COGs).
- No AI analysis yet — that's Phase 2. Phase 1 answers "what does the imagery
  show?", not "why does it matter?".

## License

MIT — see [LICENSE](LICENSE).
