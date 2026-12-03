# Compliance checklist
✅ done · ⏳ needs owner/external step · ➖ not applicable yet

| Area | Item | Status |
|---|---|---|
| Privacy | No account; progress stored in browser only; export + erase in Settings | ✅ |
| Privacy | Privacy policy + terms pages in app | ✅ (not legal advice — have a lawyer review before paid products) |
| Privacy | Analytics off until the player opts in; cookieless provider | ✅ |
| Privacy | Contact email shown is a placeholder (`hello@wonderfolio.studio`) | ⏳ set `VITE_FEEDBACK_EMAIL` to a real brand inbox |
| Ads | AdSense code inactive until approval | ✅ |
| Ads | Google certified CMP for EEA/UK before ads | ⏳ at AdSense setup |
| Ads | `ads.txt` | ⏳ after approval (publisher ID needed) |
| Ads | No ads mid-puzzle, none beside answer buttons, rewarded ads clearly optional | ✅ (by design in code) |
| Ads | No artificial traffic / incentivised clicks | ✅ policy noted |
| IP | All puzzles generated from public-domain puzzle forms; no copied puzzles, characters, or competitor branding; names "Wordle"/"Queens"/etc. not used | ✅ |
| IP | Fonts: system fonts in app; DejaVu (free licence) in marketing images | ✅ |
| IP | Trademark: no conflicting app named "Wonderfolio Puzzles" found in web/App Store search (3 Dec 2026). **Not** a USPTO/Indian TM register search | ⏳ do a USPTO TESS + IP India search before paid launch |
| Children | General audience; not directed to under-13s | ✅ |
| Security | CSP + security headers in `netlify.toml`; no secrets in code; `.env` git-ignored | ✅ |
| Payments | Checkout only through Gumroad/Etsy/Lemon Squeezy (they handle tax/VAT as merchant of record or collection) | ⏳ when products launch |
| Content | Blocklist + fixed vocabulary for names/items; human review queue | ✅ |
| Accessibility | WCAG 2 A/AA automated scan clean on 5 key screens; keyboard play on grid | ✅ (manual screen-reader test still recommended) |
