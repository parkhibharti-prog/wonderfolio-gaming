# Native app expansion plan (after the web app is validated)
Trigger: ≥1,000 weekly players and Day-7 retention ≥15% on the web.

## Options (general comparison — check current versions before starting)
| | Capacitor (wrap this PWA) | Flutter | Native (Kotlin/Swift) |
|---|---|---|---|
| Code reuse | ~100% of this React app | Full rewrite (Dart) | Two rewrites |
| Build time | Days | Weeks | Months |
| Performance for this game | More than enough | Excellent | Excellent |
| AdMob | Community Capacitor AdMob plugin | Official google_mobile_ads | Official SDKs |
| Store compliance | Must add real native value (offline, notifications, widgets) — thin web wrappers risk Apple Guideline 4.2 rejection | Fine | Fine |
| **Recommendation** | **Use this** | — | — |

## Android (first — cheaper and faster)
- Google Play developer account: one-time US$25 (needs owner approval).
- New personal accounts must run a **closed test with at least 12 testers for 14 continuous days** before production — recruit from family, Pinterest/Instagram followers.
- Data safety form: no data collected by us; if AdMob is on, declare device/advertising ID use by Google.
- Listing assets to prepare: 512px icon (have), feature graphic 1024×500, 4–8 phone screenshots (Playwright can capture), short + full description (reuse store copy in launch report).
- Add native value: daily reminder notification (opt-in), home-screen widget showing streak.

## iOS
- Apple Developer Program US$99/year (approval needed). Requires a Mac (or cloud Mac build) and App Store review; privacy "nutrition label"; App Tracking Transparency prompt only if ads personalise.

## AdMob roadmap
1. Create AdMob app entries (test IDs only during development).
2. Rewarded = extra hint; interstitial = after daily set, max 1 per session.
3. UMP consent SDK for EEA/UK. 4. Switch to live IDs only after store approval.
