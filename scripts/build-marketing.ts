/**
 * Content repurposing engine: every validated puzzle → Reel/Short video, Pinterest pin, story card,
 * captions for Instagram / Facebook / YouTube / Pinterest, a share link and a voiceover script.
 *   npx tsx scripts/build-marketing.ts [--start 2026-12-08] [--days 30] [--no-video]
 * Output: marketing/ (calendar.csv, scripts.md, cards/*.png, videos/*.mp4). Nothing is posted:
 * posting only happens through the scheduler after the owner approves the templates.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CATEGORY_INFO, type GridPuzzle, type Puzzle } from '../src/engine/types';
import { addDays } from '../src/lib/core';

const root = path.resolve(import.meta.dirname, '..');
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const START = arg('--start', '2026-12-08');
const DAYS = Number(arg('--days', '30'));
const VIDEO = !process.argv.includes('--no-video');
const SITE = process.env.VITE_SITE_URL || 'https://wonderfolio-puzzles.onrender.com';
const out = path.join(root, 'marketing');
for (const d of ['cards', 'videos']) fs.mkdirSync(path.join(out, d), { recursive: true });

const bank: Puzzle[] = JSON.parse(fs.readFileSync(path.join(root, 'src/data/puzzles.json'), 'utf8'));
// social puzzles: easy/medium only (they must be solvable in a few seconds of scrolling), rotate categories
const rotation = ['sequence', 'symbols', 'whoswho', 'quickmath', 'minigrid'] as const;
const picks: Puzzle[] = Array.from({ length: DAYS }, (_, i) => {
  const c = rotation[i % rotation.length];
  const pool = bank.filter((p) => p.category === c && p.difficulty !== 'hard' && (c !== 'whoswho' || (p.kind === 'choice' && (p.lines?.length ?? 0) <= 4)));
  return pool[(i * 3 + 11) % pool.length];
});

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const minus = (s: string) => s.replace(/ - /g, ' − ');
function wrap(text: string, max: number): string[] {
  const words = text.split(' '); const lines: string[] = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines;
}
const G = '#1f3d2b', GOLD = '#c9a227', IVORY = '#fbf7ee', INK = '#1b2620';
const SERIF = 'DejaVu Serif', SANS = 'DejaVu Sans';
const logo = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${G}"/><circle r="${r * 0.88}" fill="none" stroke="${GOLD}" stroke-width="${r * 0.05}"/><text y="${r * 0.36}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${r * 1.05}" fill="${IVORY}">W</text></g>`;

/** Question card. W×H = 1080×1920 (Reel/Short/Story) or 1000×1500 (Pinterest 2:3). */
function questionSvg(p: Puzzle, day: number, W: number, H: number) {
  const s = W / 1080;
  const qLines = wrap(p.question.replace(/\s+/g, ' '), 30);
  let y = 470 * s;
  let body = '';
  body += qLines.map((l, i) => `<text x="${W / 2}" y="${y + i * 74 * s}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${56 * s}" fill="${INK}">${esc(l)}</text>`).join('');
  y += qLines.length * 74 * s + 40 * s;
  if (p.kind === 'grid') {
    const g = p as GridPuzzle; const cell = 150 * s; const gx = (W - cell * g.size) / 2;
    body += `<rect x="${gx - 6 * s}" y="${y - 6 * s}" width="${cell * g.size + 12 * s}" height="${cell * g.size + 12 * s}" rx="${18 * s}" fill="${G}"/>`;
    g.givens.forEach((v, i) => {
      const r = Math.floor(i / g.size), c = i % g.size;
      body += `<rect x="${gx + c * cell + 3 * s}" y="${y + r * cell + 3 * s}" width="${cell - 6 * s}" height="${cell - 6 * s}" rx="${8 * s}" fill="${v ? '#f3ecd9' : '#fff'}"/>`;
      if (v) body += `<text x="${gx + c * cell + cell / 2}" y="${y + r * cell + cell * 0.66}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${72 * s}" fill="${G}">${v}</text>`;
    });
    y += cell * g.size + 60 * s;
    body += `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="${SANS}" font-size="${40 * s}" fill="#5d6b63">Rows, columns &amp; 2×2 boxes use 1–4 once</text>`;
  } else {
    if (p.lines?.length) {
      const big = p.category === 'symbols' || p.category === 'quickmath';
      const lh = (big ? 78 : 62) * s;
      const ls = p.category === 'quickmath' ? [[p.lines[0].replace('Start with ', ''), ...p.lines.slice(1).map((l) => minus(l.replace('then ', '')).replace(/ (\d+)$/, '$1').replace('-', '−'))].join('  →  ')] : p.lines.map(minus);
      const wrapped = ls.flatMap((l) => wrap(l, big ? 24 : 34));
      const ph = wrapped.length * lh + 60 * s;
      body += `<rect x="${90 * s}" y="${y}" width="${W - 180 * s}" height="${ph}" rx="${28 * s}" fill="#f3ecd9"/>`;
      body += wrapped.map((l, i) => `<text x="${W / 2}" y="${y + 30 * s + (i + 0.75) * lh}" text-anchor="middle" font-family="${SANS}" font-size="${(big ? 60 : 44) * s}" fill="${INK}">${esc(l)}</text>`).join('');
      y += ph + 60 * s;
    }
    const cols = 2; const bw = (W - 240 * s) / 2; const bh = 120 * s;
    p.choices.forEach((c, i) => {
      const bx = 100 * s + (i % cols) * (bw + 40 * s), by = y + Math.floor(i / cols) * (bh + 30 * s);
      body += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${24 * s}" fill="#fff" stroke="${GOLD}" stroke-width="${4 * s}"/><circle cx="${bx + 58 * s}" cy="${by + bh / 2}" r="${32 * s}" fill="#f3ecd9"/><text x="${bx + 58 * s}" y="${by + bh / 2 + 17 * s}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${44 * s}" fill="${G}">${'ABCD'[i]}</text><text x="${bx + (bw + 90 * s) / 2}" y="${by + bh * 0.64}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${56 * s}" fill="${INK}">${esc(c)}</text>`;
    });
    y += Math.ceil(p.choices.length / cols) * (bh + 30 * s);
  }
  const regionTop = 320 * s, regionBottom = H - 210 * s, contentTop = 345 * s;
  const shift = Math.max(0, ((regionBottom - y) - (contentTop - regionTop)) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${IVORY}"/>
<rect width="${W}" height="${300 * s}" fill="${G}"/>
${logo(130 * s, 150 * s, 62 * s)}
<text x="${220 * s}" y="${140 * s}" font-family="${SERIF}" font-weight="700" font-size="${54 * s}" fill="${IVORY}">Wonderfolio <tspan fill="${GOLD}">Brain Games</tspan></text>
<text x="${220 * s}" y="${200 * s}" font-family="${SANS}" font-size="${36 * s}" fill="#d9e3d5">Daily brain break · Day ${day}</text>
<g transform="translate(0 ${shift})">
<rect x="${W / 2 - 300 * s}" y="${345 * s}" width="${600 * s}" height="${64 * s}" rx="${32 * s}" fill="#f3ecd9"/>
<text x="${W / 2}" y="${389 * s}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${32 * s}" fill="${G}">${esc(CATEGORY_INFO[p.category].name.toUpperCase())} · ${p.difficulty.toUpperCase()}</text>
${body}
</g>
<rect y="${H - 190 * s}" width="${W}" height="${190 * s}" fill="${G}"/>
<text x="${W / 2}" y="${H - 112 * s}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${44 * s}" fill="${GOLD}">Comment your answer 👇</text>
<text x="${W / 2}" y="${H - 52 * s}" text-anchor="middle" font-family="${SANS}" font-size="${34 * s}" fill="${IVORY}">Play 5 free puzzles a day · ${SITE.replace('https://', '')}</text>
</svg>`;
}

function answerSvg(p: Puzzle, W: number, H: number) {
  const s = W / 1080;
  const ans = p.kind === 'grid' ? 'Solved grid' : `Answer: ${p.answer}`;
  const expl = wrap(p.kind === 'grid' ? `Solution: ${Array.from({ length: p.size }, (_, r) => p.solution.slice(r * p.size, r * p.size + p.size).join(' ')).join('  |  ')}` : p.explanation, 34);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${G}"/>
${logo(W / 2, 330 * s, 110 * s)}
<text x="${W / 2}" y="${700 * s}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${92 * s}" fill="${GOLD}">${esc(ans)}</text>
${expl.map((l, i) => `<text x="${W / 2}" y="${(820 + i * 66) * s}" text-anchor="middle" font-family="${SANS}" font-size="${44 * s}" fill="${IVORY}">${esc(l)}</text>`).join('')}
<text x="${W / 2}" y="${H - 260 * s}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${48 * s}" fill="${IVORY}">Did you get it? Today's 5 are waiting.</text>
<text x="${W / 2}" y="${H - 190 * s}" text-anchor="middle" font-family="${SANS}" font-size="${38 * s}" fill="${GOLD}">${SITE.replace('https://', '')}</text>
</svg>`;
}

const render = (svg: string, file: string) => {
  const tmp = file.replace(/\.png$/, '.svg');
  fs.writeFileSync(tmp, svg);
  execFileSync('rsvg-convert', [tmp, '-o', file]);
  fs.unlinkSync(tmp);
};

const HOOKS = ['90% of people miss this one.', 'Only sharp minds get this in 10 seconds.', 'Your morning brain warm-up ☕', 'Can you solve it before the timer ends?', 'Easy… or is it?', 'Comment your answer — no peeking!', 'A 30-second puzzle for your coffee break.', 'Bet you can’t do this without paper.'];
const TAGS: Record<string, string> = {
  sequence: '#numberpuzzle #patterns #brainteaser', symbols: '#mathpuzzle #algebra #brainteaser', whoswho: '#logicpuzzle #riddle #deduction',
  quickmath: '#mentalmath #mathchallenge #brainteaser', minigrid: '#sudoku #minisudoku #logicpuzzle',
};
const COMMON = '#brainteasers #dailypuzzle #puzzlesforadults #braingames #puzzletime';

const rows: string[][] = [['day', 'date', 'puzzle_id', 'category', 'difficulty', 'hook', 'instagram_reel_caption', 'youtube_short_title', 'youtube_short_description', 'facebook_post', 'pinterest_title', 'pinterest_description', 'hashtags', 'cta', 'share_link', 'video_file', 'pin_file', 'story_file', 'answer_file', 'status']];
const scripts: string[] = ['# 30 short-video scripts (Reels / Shorts / TikTok)\n', 'Format for every video: 0–1s hook on screen · 1–8s puzzle with countdown · 8–11s answer + explanation · end card CTA. Voiceover: ElevenLabs “Sarah” (US). On-screen text is already burned into the video files; add music/VO in your editor or Metricool.\n'];

picks.forEach((p, i) => {
  const day = i + 1, date = addDays(START, i), dd = String(day).padStart(2, '0');
  const hook = HOOKS[i % HOOKS.length];
  const name = CATEGORY_INFO[p.category].name;
  const link = `${SITE}/#/practice?c=${p.category}&utm_source=social&utm_campaign=day${dd}`;
  const tags = `${TAGS[p.category]} ${COMMON}`;
  const files = { pin: `cards/day-${dd}-pin.png`, story: `cards/day-${dd}-story.png`, answer: `cards/day-${dd}-answer.png`, video: `videos/day-${dd}.mp4` };
  render(questionSvg(p, day, 1000, 1500), path.join(out, files.pin));
  render(questionSvg(p, day, 1080, 1920), path.join(out, files.story));
  render(answerSvg(p, 1080, 1920), path.join(out, files.answer));
  if (VIDEO) {
    // 8s question with a draining gold timer bar, 1s crossfade, 4s answer. H.264, veryfast, silent (add VO/music later).
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-t', '9', '-i', path.join(out, files.story), '-loop', '1', '-t', '4', '-i', path.join(out, files.answer),
      '-filter_complex', `[0]drawbox=x=0:y=ih-200:w='iw*(1-t/8)':h=10:color=0xC9A227:t=fill,format=yuv420p[q];[1]format=yuv420p[a];[q][a]xfade=transition=fade:duration=1:offset=8,fps=30[v]`,
      '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-movflags', '+faststart', path.join(out, files.video)]);
  }
  const q = p.question.replace(/\s+/g, ' ');
  const ig = `${hook}\n\n${name}: ${q}\n\nDrop your answer in the comments 👇 Answer revealed at the end of the video.\n\n▶ 5 new free puzzles every day — link in bio.\n\n${tags}`;
  const ytTitle = `${hook.replace(/[.!☕]/g, '').trim()} | ${name} puzzle #shorts`.slice(0, 95);
  const ytDesc = `${q} Answer at the end. Play 5 free brain puzzles every day (no sign-up): ${link}\n${tags}`;
  const fb = `🧠 ${name} — Day ${day}\n${q}\nComment your answer! Want more? Play today's five free: ${link}`;
  const pinTitle = `${name} Puzzle with Answer — ${p.difficulty === 'easy' ? 'Easy' : 'Medium'} Brain Teaser for Adults`;
  const pinDesc = `Can you solve this ${name.toLowerCase()} puzzle? ${q} Tap through for the answer, a step-by-step explanation and 5 free daily puzzles. Great quick brain break for adults.`;
  rows.push([String(day), date, p.id, name, p.difficulty, hook, ig, ytTitle, ytDesc, fb, pinTitle, pinDesc, tags, 'Play 5 free puzzles a day', link, VIDEO ? files.video : '', files.pin, files.story, files.answer, 'DRAFT – awaiting owner approval']);
  scripts.push(`## Day ${day} — ${date} — ${name} (${p.id})\n- **Hook (0–1s, on screen + VO):** “${hook}”\n- **Puzzle (1–8s):** VO: “${q}${p.kind === 'choice' && p.lines ? ' ' + p.lines.map(minus).join('. ') : ''}” — on-screen timer drains.\n- **Reveal (8–11s):** VO: “${p.kind === 'choice' ? `The answer is ${p.answer}. ${p.explanation}` : 'Here is the finished grid — every row, column and box uses 1 to 4 once.'}”\n- **CTA (end card):** VO: “Comment if you got it — and play five free puzzles a day at Wonderfolio Brain Games.”\n- **Thumbnail:** ${files.pin} (Pinterest) / first frame of ${files.video}\n`);
});

const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
fs.writeFileSync(path.join(out, 'calendar.csv'), csv);
fs.writeFileSync(path.join(out, 'scripts.md'), scripts.join('\n'));
console.log(`marketing: ${picks.length} days, ${VIDEO ? picks.length + ' videos, ' : ''}${picks.length * 3} images`);
