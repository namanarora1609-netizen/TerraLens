# Deploying TerraLens

## Vercel (recommended)

1. Push the repo to GitHub and import it at vercel.com (Next.js is auto-detected).
2. Set env vars: `TERRALENS_USER_AGENT`, `TERRALENS_PUBLIC_ORIGIN` (your URL), and optionally
   `GEMINI_API_KEY`/`OPENAI_API_KEY`, `RESEND_API_KEY`, `STRIPE_SECRET_KEY`, `CRON_SECRET`.
3. Deploy. `vercel.json` already registers the two crons:
   - `/api/cron/recheck` every 6 h (track re-checks)
   - `/api/cron/digest` Fridays 08:00 UTC (weekly email digest)
4. **Data note:** the default database is SQLite (`better-sqlite3`) written to the local filesystem.
   Vercel's filesystem is ephemeral, so for production either accept per-instance demo data, run the
   DB on a persistent volume, or swap to Postgres: replace `src/lib/db.ts` (better-sqlite3) with a
   `pg`/`postgres` client — the schema in `src/lib/db.ts` translates 1:1 (`TEXT PRIMARY KEY`,
   `INTEGER` for booleans, timestamps as ISO `TEXT`). All queries use plain SQL, so no ORM change is needed.

## Self-hosted (any Node box / Docker)

```bash
npm ci && npm run build
TERRALENS_USER_AGENT="terralens/1.0" TERRALENS_PUBLIC_ORIGIN=https://your-domain npm run start
```

Then schedule the crons with real cron:

```
0 */6 * * *  CRON_SECRET=... curl -s -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/recheck
0 8 * * 5    CRON_SECRET=... curl -s -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/digest
```

SQLite is fully fine here (single instance, persistent disk).

## Desktop installers

```bash
npm run dist:win     # release/TerraLens-Setup-x.y.z.exe (NSIS)
npm run dist:mac     # release/TerraLens-x.y.z.dmg
npm run dist:linux   # release/TerraLens-x.y.z.AppImage
```

Each installer bundles the built Next.js app and serves it from an embedded server on
`localhost:32123` — no network access needed for imagery beyond the public APIs themselves.
