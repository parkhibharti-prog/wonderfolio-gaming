/**
 * Builds crawlable, genuinely useful static pages into public/puzzles/:
 *   /puzzles/                      hub
 *   /puzzles/<category>/           how-to guide + 6 worked examples with full explanations
 * plus public/sitemap.xml and public/robots.txt.
 * Pages are written by hand-templates around real validated puzzles (no thin auto-articles).
 */
import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES, CATEGORY_INFO, type Category, type Puzzle } from '../src/engine/types';

const SITE = process.env.VITE_SITE_URL || process.env.SITE_URL || 'https://wonderfolio-puzzles.onrender.com';
const root = path.resolve(import.meta.dirname, '..');
const bank: Puzzle[] = JSON.parse(fs.readFileSync(path.join(root, 'src/data/puzzles.json'), 'utf8'));
const out = path.join(root, 'public/puzzles');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const GUIDE: Record<Category, { title: string; desc: string; keyword: string; how: string[]; tips: string[] }> = {
  sequence: {
    title: 'Number Sequence Puzzles with Answers — What Comes Next?',
    desc: 'Free number sequence puzzles with answers and step-by-step explanations. Learn the 6 patterns behind "what comes next" questions.',
    keyword: 'number sequence puzzles with answers',
    how: ['Write the gaps between neighbouring numbers.', 'If the gaps are equal, it is an adding pattern. If they grow fast, try dividing — it may be multiplying.', 'If the gaps themselves change steadily, look at the gaps of the gaps.', 'If two different gaps take turns, it is an alternating pattern.', 'Still stuck? Try adding two neighbours, or compare with square numbers.'],
    tips: ['Most everyday sequences use one of six rules: add, multiply, alternate, growing gap, squares, or "add the previous two".', 'Check your rule on every number, not just the first two.'],
  },
  quickmath: {
    title: 'Mental Math Chain Puzzles for Adults — Free Daily Practice',
    desc: 'Mental math chain puzzles: start with a number, follow + − × ÷ steps in your head. Free practice with answers for adults and teens.',
    keyword: 'mental math puzzles for adults',
    how: ['Say the running total out loud (or in your head) after every step.', 'For ×, split the number: 23 × 4 = 20 × 4 + 3 × 4.', 'For ÷, ask "what times the divisor gives this?"', 'Never try to hold the whole chain at once — only the current total.'],
    tips: ['Speed comes from accuracy: slow down on the multiplication steps.', 'Rounding then correcting (49 + 26 = 50 + 26 − 1) saves effort.'],
  },
  symbols: {
    title: 'Symbol Math Puzzles (Shape Algebra) with Answers',
    desc: 'Shape and symbol math puzzles where each symbol stands for a number. Learn how to solve them step by step — free puzzles with answers.',
    keyword: 'symbol math puzzles',
    how: ['Find the line that uses only one symbol — it gives that symbol’s value directly.', 'Substitute the value you know into the next line to unlock a second symbol.', 'Repeat until every symbol has a value, then answer the question.', 'Do multiplication before addition when both appear.'],
    tips: ['These are simultaneous equations in disguise — a gentle algebra workout.', 'Write each symbol’s value beside it as you go.'],
  },
  whoswho: {
    title: 'Logic Deduction Puzzles for Adults — Who Has What?',
    desc: 'Short logic grid puzzles: use the clues to work out who owns which pet, drink or hobby. Free deduction puzzles with full solutions.',
    keyword: 'logic deduction puzzles',
    how: ['Draw a small grid: people down the side, options across the top.', 'Put an ✗ for everything a clue rules out.', '"Either A or B" clues mean everyone else gets an ✗ for that option.', 'When a row or column has only one empty square left, that is the answer — mark it ✓ and cross out the rest of its row and column.'],
    tips: ['Each person has exactly one option, and each option belongs to exactly one person.', 'Re-read clues after every new ✓ — they often unlock more.'],
  },
  minigrid: {
    title: 'Mini Sudoku 4x4 and 6x6 Puzzles — Free Printable-Style Practice',
    desc: 'Mini sudoku-style grids (4×4 and 6×6) with one unique solution. Perfect for beginners and quick brain breaks. Free, with solving tips.',
    keyword: 'mini sudoku 4x4',
    how: ['Each row, column and bold box must contain every number exactly once.', 'Look for a line with only one gap — the missing number goes there.', 'For a number like 3, check which squares in a box can still take it.', 'Every grid here has exactly one solution, so you never need to guess.'],
    tips: ['4×4 grids teach the core logic in under a minute.', '6×6 grids use 2×3 boxes — scan boxes before rows.'],
  },
};

function renderPuzzle(p: Puzzle, n: number): string {
  if (p.kind === 'grid') {
    const rows = Array.from({ length: p.size }, (_, r) => `<tr>${p.givens.slice(r * p.size, r * p.size + p.size).map((v) => `<td>${v || '&nbsp;'}</td>`).join('')}</tr>`).join('');
    const sol = Array.from({ length: p.size }, (_, r) => p.solution.slice(r * p.size, r * p.size + p.size).join(' ')).join(' / ');
    return `<section class="ex"><h3>Example ${n} (${p.difficulty})</h3><table class="g">${rows}</table><details><summary>Show solution</summary><p>${esc(sol)}</p><p>${esc(p.explanation)}</p></details></section>`;
  }
  return `<section class="ex"><h3>Example ${n} (${p.difficulty})</h3><p><b>${esc(p.question)}</b></p>${p.lines ? `<ul>${p.lines.map((l) => `<li>${esc(l.replace(/ - /g, ' − '))}</li>`).join('')}</ul>` : ''}<p>Options: ${p.choices.map(esc).join(' · ')}</p><details><summary>Show answer</summary><p><b>${esc(p.answer)}</b> — ${esc(p.explanation)}</p></details></section>`;
}

const css = `body{margin:0;background:#f4f5fb;color:#141a46;font:17px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}main{max-width:760px;margin:0 auto;padding:20px}h1,h2,h3{font-family:system-ui,sans-serif;font-weight:800;line-height:1.25}a{color:#2b3590}.cta{display:inline-block;background:#ffd23f;color:#141a46;padding:12px 20px;border-radius:12px;font-weight:700;text-decoration:none;margin:8px 0}.ex{background:#fff;border:1px solid #e1e4f2;border-radius:14px;padding:14px 18px;margin:14px 0}.g{border-collapse:collapse}.g td{width:38px;height:38px;border:1px solid #141a46;text-align:center;font-weight:700}nav{display:flex;gap:14px;flex-wrap:wrap;font-size:.95rem}header{background:#141a46;color:#f4f5fb;padding:14px 20px}header a{color:#f4f5fb;text-decoration:none;font-family:system-ui,sans-serif;font-weight:800;font-weight:700}`;

const page = (title: string, desc: string, canonical: string, body: string, jsonld: object) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/og-image.png"><meta name="theme-color" content="#141a46"><link rel="icon" href="/icons/icon-192.png"><style>${css}</style><script type="application/ld+json">${JSON.stringify(jsonld)}</script></head><body><header><a href="/">Mind Snack Puzzles</a></header><main>${body}<hr><nav><a href="/">Play today’s puzzles</a>${CATEGORIES.map((c) => `<a href="/puzzles/${c}/">${CATEGORY_INFO[c].name}</a>`).join('')}<a href="/#/about">About</a><a href="/#/privacy">Privacy</a></nav></main></body></html>`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const urls = [`${SITE}/`, `${SITE}/puzzles/`];

for (const c of CATEGORIES) {
  const g = GUIDE[c];
  const examples = (['easy', 'easy', 'medium', 'medium', 'hard', 'hard'] as const).map((d, i) => bank.filter((p) => p.category === c && p.difficulty === d)[i + 3]).filter(Boolean);
  const faq = [
    { q: `How do you solve ${g.keyword}?`, a: g.how.join(' ') },
    { q: 'Do these puzzles have only one answer?', a: 'Yes. Every puzzle is re-solved by an independent checker before publishing and rejected if more than one answer fits.' },
  ];
  const body = `<h1>${esc(g.title)}</h1><p>${esc(g.desc)}</p><a class="cta" href="/#/practice?c=${c}">Play ${esc(CATEGORY_INFO[c].name)} puzzles free →</a><h2>How to solve them</h2><ol>${g.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol><h2>Tips</h2><ul>${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><h2>Worked examples</h2>${examples.map((p, i) => renderPuzzle(p, i + 1)).join('')}<h2>FAQ</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}<a class="cta" href="/#/daily">Try today’s five-puzzle set →</a>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  fs.mkdirSync(path.join(out, c), { recursive: true });
  fs.writeFileSync(path.join(out, c, 'index.html'), page(`${g.title} | Mind Snack Puzzles`, g.desc, `${SITE}/puzzles/${c}/`, body, ld));
  urls.push(`${SITE}/puzzles/${c}/`);
}

const hub = `<h1>Free Brain Puzzles with Answers</h1><p>Five kinds of short, original puzzles — each with a how-to guide and worked examples. Every puzzle has exactly one answer, checked by machine.</p>${CATEGORIES.map((c) => `<section class="ex"><h2><a href="/puzzles/${c}/">${esc(CATEGORY_INFO[c].name)}</a></h2><p>${esc(CATEGORY_INFO[c].blurb)} — ${esc(GUIDE[c].desc)}</p></section>`).join('')}<a class="cta" href="/#/daily">Play today’s five →</a>`;
fs.writeFileSync(path.join(out, 'index.html'), page('Free Brain Puzzles with Answers — Number, Logic & Mini Sudoku | Mind Snack Puzzles', 'Free brain puzzles with answers and explanations: number sequences, mental math, symbol algebra, logic deduction and mini sudoku.', `${SITE}/puzzles/`, hub, { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Mind Snack Puzzles guides' }));

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(root, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(root, 'public/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`SEO: ${urls.length} URLs written`);
