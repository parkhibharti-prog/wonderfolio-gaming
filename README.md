# Wonderfolio Brain Games

Five small, original brain puzzles every day — a Progressive Web App by **Wonderfolio Studio**.
Number Trail · Quick Chain · Symbol Scales · Who's Who · Mini Grid. Free, no sign-up, works offline.

## Quick start
```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # 19 engine/scoring/streak unit tests
npm run build        # SEO pages + type-check + production build into dist/
npm run test:e2e     # 40 browser tests (desktop, Android, iPhone-size) — needs Chrome
```
Copy `.env.example` to `.env.local` to set optional services. The app works with none set.

## What's inside
| Path | What it does |
|---|---|
| `src/engine/generators.ts` | Deterministic, seed-based puzzle generators (no AI calls, no cost) |
| `src/engine/validators.ts` | **Independent** checkers that re-solve each puzzle from its displayed text: unique answer, no ambiguity, no redundant clues, no duplicate choices, content blocklist |
| `src/data/puzzles.json` | Published bank: 500 validated puzzles (100 per type, 40% easy / 40% medium / 20% hard) |
| `content/review-queue.json` | Anything that failed validation — never published |
| `src/lib/core.ts` | Date-based daily set (same for everyone, no server), scoring, streaks + weekly freeze, achievements, share text |
| `src/lib/services.ts` | Consent-gated analytics (Plausible) and AdSense H5 Games Ads hooks — off until configured |
| `scripts/generate-puzzles.ts` | Build/extend the bank (`npm run puzzles`, `npm run puzzles:add`) |
| `scripts/build-seo.ts` | Static guide pages `/puzzles/<type>/`, sitemap, robots |
| `scripts/build-marketing.ts` | 30-day calendar, captions, scripts, pins, story cards, MP4 shorts |
| `scripts/weekly-report.mjs` | KPI report (live Plausible data when key is set; never invents numbers) |
| `.github/workflows/` | CI, weekly content PR, uptime/link monitor with auto-issues, weekly report |
| `docs/` | Operations, monetisation, compliance, QA report, native-app plan |

## Deploy (Netlify, free tier)
1. Push this folder to a GitHub repo.
2. Netlify → Add new site → Import from Git → pick the repo. Build settings come from `netlify.toml`.
3. Site name: `wonderfolio-puzzles` → https://wonderfolio-puzzles.onrender.com
4. Optional env vars in Netlify (see `.env.example`). Never commit secrets.

## Daily content runway
Mon–Tue easy, Wed–Fri medium, Sat–Sun hard. With 100 puzzles/type the bank covers ~10 weeks before the hard tier repeats; the weekly workflow adds 20/type every Monday, so it never runs out.
