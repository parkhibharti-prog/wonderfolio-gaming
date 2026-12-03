# Operations — automation workflows & owner duties

## Workflows
| | Workflow | How it runs | Status |
|---|---|---|---|
| A | Daily challenge delivery | Date-seeded selection in the browser (`dailySet`) — no server, no cost, same set worldwide per local date | Live in code |
| B | Weekly puzzle generation | `weekly-content.yml`, Mondays 09:00 IST, +20 per type | Ready — runs once repo is on GitHub |
| C | Automatic validation | Every puzzle re-solved by independent validators; full bank re-tested; failures → `content/review-queue.json` | Live |
| D | Social content creation | `npm run marketing` → captions, scripts, pins, story cards, MP4s | Live (30 days generated) |
| E | Approved social scheduling | Metricool (IG/FB/YouTube) + Pinterest native scheduler, after owner approves templates | Awaiting approval |
| F | Application testing | `ci.yml`: unit + browser tests on every push/PR | Ready |
| G | Continuous deployment | Netlify auto-deploys `main`; PRs get preview URLs; rollback = "Publish deploy" on any earlier deploy | Ready once linked |
| H | Uptime monitoring | `monitor.yml` every 6 h: key URLs + every sitemap URL | Ready |
| I | Weekly performance report | `weekly-report.yml` → `reports/weekly.md` PR | Ready (needs Plausible key for live data) |
| J | Feedback classification | Feedback arrives by email with a `[Idea]/[Puzzle problem]/[Bug]` subject tag → Gmail filter/labels | Owner sets 3 Gmail filters |
| K | Revenue & expense monitoring | `content/costs.json` + weekly report; AdSense/Gumroad figures entered from their dashboards | Manual until APIs connected |
| L | Competitor & keyword monitoring | Monthly: re-run the research checklist in the launch report; Google Search Console queries export | Monthly manual (15 min) |
| M | Bug detection & issues | Monitor failures auto-open a GitHub issue labelled `monitor` | Ready |

## Safety limits
- **AI API spend: $0/month by design** — generation is deterministic. If an AI step is added later, set a hard monthly cap in the provider console (suggest $5) and a 3-retry limit.
- Workflow timeouts 10–20 min; retries only via manual re-run.
- Audit log = Git history + Actions run logs (90-day retention) + Netlify deploy log.
- Rollback: Netlify → Deploys → pick last good deploy → "Publish deploy". Content rollback: revert the weekly PR.
- Secrets only in GitHub/Netlify secret stores. `.env*` is git-ignored.

## Owner responsibilities
**Daily (≈10 min):** glance at comments on yesterday's post and reply to 3–5; play the daily set yourself (best QA there is).
**Weekly (≈30 min, Monday):** review + merge the "Weekly puzzles" PR (skim 5 random new puzzles); read the weekly report PR; approve next week's posts in Metricool/Pinterest; answer feedback emails.
**Monthly (≈45 min):** competitor/keyword check; update `content/costs.json`; review pricing experiment results; pick the next puzzle type to add.
