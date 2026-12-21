<div align="center">

# 🛰️ TerraLens

**Ask any place a question. Get satellite evidence with dates.**

Type *"is that new battery factory nearly finished?"* — TerraLens pulls the latest free satellite
imagery, compares captures, and answers with a verdict, evidence images, and the exact dates it checked.

[Web app](#quick-start) · [Desktop app](#desktop-app) · [Methodology](#honest-limits) · [MIT License](LICENSE)

![TerraLens viewer](docs/screenshots/01-viewer-abilene.png)

</div>

## What it does

| | |
|---|---|
| **Query mode** | Ask a plain-English question about a place (port, factory, AI data centre). TerraLens geocodes it, pulls the newest free captures, and an AI analyst compares them and answers with dated evidence. |
| **Track mode** | Save an asset with a standing question and a re-check cadence. New imagery triggers a re-check; every reading lands on a dated timeline you can share publicly. |
| **Credits** | 1,000 free credits/month. Analysis 25 · track create 10 · re-check 5. See [pricing](#). |

Built on **free data only**: Sentinel-2 (10 m, ~5-day revisit) and Landsat 9 (30 m) via the
earth-search STAC API + TiTiler. No imagery accounts, no API keys, no paid feeds.

![AI analyst](docs/screenshots/03-analysis-abilene.png)

## Every claim has a date

This is the product rule: **analysis is never presented as newer than the imagery.** Each reading
shows its capture dates, the imagery source, and a "how I checked" line. The AI is honest about
10 m pixel limits — counts are estimates, clouds are real, people are not visible from Sentinel-2.

## Quick start (web)

```bash
git clone https://github.com/namanarora1609-netizen/TerraLens
cd TerraLens && npm install
cp .env.example .env   # optional: AI keys, email, cron secret
npm run dev            # http://localhost:3000
```

Try: *"Stargate data centre, Abilene, Texas"* — you'll see the latest Sentinel-2 captures side by side, dated.

Optional env (see `.env.example`): `GEMINI_API_KEY` or `OPENAI_API_KEY` (+ `OPENAI_BASE_URL`, `OPENAI_MODEL`) enable the real AI analyst; without them an honest mock analyst runs. `RESEND_API_KEY` enables email sign-in codes + weekly digests. `STRIPE_SECRET_KEY` enables Pro checkout. `CRON_SECRET` protects scheduler endpoints.

## Desktop app

TerraLens ships as a real desktop app (Electron) — it installs like any Windows program and runs its own embedded server:

```bash
npm run desktop:dev    # build + open the app window
npm run dist:win       # TerraLens-Setup-x.y.z.exe (NSIS installer)
npm run dist:mac       # dmg
npm run dist:linux     # AppImage
```

![Desktop app](docs/screenshots/07-electron-desktop.png)

## Screenshots

| | |
|---|---|
| ![Track list](docs/screenshots/03-track-list.png) | ![Track timeline](docs/screenshots/04-track-timeline.png) |
| Track mode | Reading timeline |
| ![Pricing](docs/screenshots/08-pricing.png) | ![Guide](docs/screenshots/09-guide-seo.png) |
| Credits & Pro | Public SEO guide |
| ![Share](docs/screenshots/10-share-card.png) | ![Mobile](docs/screenshots/12-mobile.png) |
| Public share card | Mobile layout |

## Deploy

See [DEPLOY.md](DEPLOY.md) — Vercel one-click (cron included) + the SQLite → Postgres swap note.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) — v1.0.0 covers Phases 1–4.

## Honest limits

10 m pixels show buildings, ships, earthworks — not people or plates. Weather delays imagery.
"Latest" often means 2–5 days old, and every answer says exactly how old. Full detail at
`/methodology` in the app. TerraLens is inspired conceptually by the AI-EO category (e.g. Aureum);
all code, branding and analysis are original, MIT-licensed.

---

Built by Naman · MIT
