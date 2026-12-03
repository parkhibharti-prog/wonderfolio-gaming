# Monetisation roadmap
Principle from the research: players punish ad-heavy and paywalled daily games (lost streaks, ad after every level, paywalled favourites are the top 1-star themes). So: **the daily five stay free forever, no ads mid-puzzle**, and money comes from natural-break ads, optional rewarded hints, and products built from the same validated puzzle bank.

## Stage 1 — now (₹0)
| Stream | Status | Next action (needs owner) |
|---|---|---|
| Printable puzzle books (Gumroad + Etsy WonderfolioPress) | Concepts below; bank ready | Approve concept → I build print-ready PDFs to your Pinterest-quality bar → you review before listing |
| Amazon KDP paperback (same content, large print) | Concept | After printable sells, same interior as KDP book (you already publish on KDP) |
| Affiliate (Amazon Associates: puzzle books, brain-game gifts) | Not applied | Only on SEO guide pages, clearly disclosed; apply once the site has some traffic |

## Stage 2 — after AdSense approval
- **AdSense H5 Games Ads** is a by-application product and needs an approved AdSense account; approval isn't guaranteed. Code hooks already exist (`services.ts`): interstitial only *after* the daily set (`adBreak type: next`), and an optional rewarded ad for extra hints (`type: reward`). Hints stay free when no ad is available.
- Before switching on: enable Google's certified consent message (AdSense → Privacy & messaging) for EEA/UK, add `ads.txt`, set `VITE_ADSENSE_CLIENT`.
- Do NOT: place ads next to answer buttons, ask people to click ads, or use any traffic exchange.

## Stage 3 — at ~1,000 daily players
- **Ad-free + archive pass** (sold via Gumroad licence key or Lemon Squeezy) — pricing test below.
- **Native apps** with AdMob (see NATIVE-APPS.md).

## Three products from the same database
1. **"365 Days of Brain Breaks" — printable PDF** (5 puzzle types, 1 page/day, answers + explanations at the back, large-print option). Gumroad/Etsy $6.99–9.99; KDP paperback $12.99–14.99.
2. **"Logic Detective" mini-pack** — 60 Who's Who deduction puzzles, easy → hard, with a solving-grid worksheet. $3.99 digital.
3. **"Mini Grid Classroom/Family Pack"** — 120 4×4 and 6×6 grids, kid-friendly + teacher answer key, printable. $4.99; bundle with #2 at $7.99.

## Pricing experiments ($2.99–$19.99)
| Test | A | B | Measure |
|---|---|---|---|
| Printable single pack | $3.99 | $5.99 | conversion × price on Etsy (2 weeks each) |
| Big annual book | $9.99 | $14.99 | Gumroad discount-code split |
| Ad-free pass (later) | $2.99 one-off | $9.99/year + archive | checkout starts / paid |
| Bundle | $7.99 (2 packs) | $19.99 (all + yearly new pack) | bundle take-rate |
