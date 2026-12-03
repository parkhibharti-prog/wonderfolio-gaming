// Weekly KPI report. Uses Plausible Stats API v2 when PLAUSIBLE_API_KEY is set; otherwise writes a placeholder.
// Every figure is labelled LIVE or NOT AVAILABLE — this script never invents numbers.
import fs from 'node:fs';
const key = process.env.PLAUSIBLE_API_KEY, site = process.env.PLAUSIBLE_SITE;
const costs = JSON.parse(fs.readFileSync('content/costs.json', 'utf8'));
const week = new Date().toISOString().slice(0, 10);
let lines = [`## Week ending ${week}`];
if (!key) lines.push('- Traffic: NOT AVAILABLE (no PLAUSIBLE_API_KEY secret configured)');
else {
  const q = async (body) => (await fetch('https://plausible.io/api/v2/query', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ site_id: site, date_range: '7d', ...body }) })).json();
  const agg = await q({ metrics: ['visitors', 'visits', 'pageviews', 'visit_duration', 'bounce_rate'] });
  const [visitors, visits, pageviews, dur, bounce] = agg.results?.[0]?.metrics ?? [];
  lines.push(`- LIVE visitors ${visitors}, visits ${visits}, pageviews ${pageviews}, avg visit ${dur}s, bounce ${bounce}%`);
  const countries = await q({ metrics: ['visitors'], dimensions: ['visit:country_name'], order_by: [['visitors', 'desc']], pagination: { limit: 6 } });
  lines.push(`- LIVE top countries: ${(countries.results ?? []).map((r) => `${r.dimensions[0]} ${r.metrics[0]}`).join(', ')}`);
  const goals = await q({ metrics: ['events'], dimensions: ['event:goal'] });
  lines.push(`- LIVE events: ${(goals.results ?? []).map((r) => `${r.dimensions[0]} ${r.metrics[0]}`).join(', ') || 'none'}`);
}
lines.push(`- Revenue: enter from AdSense/Gumroad dashboards (not automated until APIs are connected)`);
lines.push(`- Monthly running costs (from content/costs.json): ${costs.items.map((c) => `${c.name} ${c.usdPerMonth}`).join(', ')} = $${costs.items.reduce((a, c) => a + c.usdPerMonth, 0)}`);
fs.mkdirSync('reports', { recursive: true });
fs.appendFileSync('reports/weekly.md', lines.join('\n') + '\n\n');
console.log(lines.join('\n'));
