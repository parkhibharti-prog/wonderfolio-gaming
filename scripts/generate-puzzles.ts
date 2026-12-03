/**
 * Generates the validated puzzle bank.
 *   npx tsx scripts/generate-puzzles.ts            -> rebuild bank (100 per category)
 *   npx tsx scripts/generate-puzzles.ts --add 20   -> append 20 new puzzles per category (weekly job)
 * Only puzzles that pass every independent validator and are not duplicates are published.
 * Rejected puzzles go to content/review-queue.json with the reasons.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GENERATORS } from '../src/engine/generators';
import { fingerprint, validatePuzzle } from '../src/engine/validators';
import { CATEGORIES, type Difficulty, type Puzzle } from '../src/engine/types';

const root = path.resolve(import.meta.dirname, '..');
const bankPath = path.join(root, 'src/data/puzzles.json');
const queuePath = path.join(root, 'content/review-queue.json');
const reportPath = path.join(root, 'content/validation-report.json');

const addIdx = process.argv.indexOf('--add');
const appendMode = addIdx > -1;
const perCategory = appendMode ? Number(process.argv[addIdx + 1] || 20) : 100;
const mix: Difficulty[] = ['easy', 'easy', 'medium', 'medium', 'hard']; // 40/40/20 mix
const PREFIX: Record<string, string> = { sequence: 'seq', quickmath: 'qm', symbols: 'sym', whoswho: 'who', minigrid: 'grid' };

const existing: Puzzle[] = appendMode && fs.existsSync(bankPath) ? JSON.parse(fs.readFileSync(bankPath, 'utf8')) : [];
const seen = new Set(existing.map(fingerprint));
const bank: Puzzle[] = existing.slice();
const queue: { seed: number; category: string; difficulty: string; issues: string[] }[] = [];
const report: Record<string, { attempted: number; published: number; rejected: number; duplicates: number }> = {};

for (const cat of CATEGORIES) {
  const stats = { attempted: 0, published: 0, rejected: 0, duplicates: 0 };
  const already = bank.filter((p) => p.category === cat).length;
  let seed = 1000 * (CATEGORIES.indexOf(cat) + 1) * 7919 + already * 31 + (appendMode ? Date.now() % 100000 : 0);
  let made = 0;
  while (made < perCategory && stats.attempted < perCategory * 20) {
    const d = mix[(already + made) % mix.length];
    seed++;
    stats.attempted++;
    const p = GENERATORS[cat](seed, d);
    const fp = fingerprint(p);
    if (seen.has(fp)) { stats.duplicates++; continue; }
    const v = validatePuzzle(p);
    if (!v.ok) { stats.rejected++; queue.push({ seed, category: cat, difficulty: d, issues: v.issues }); continue; }
    seen.add(fp);
    p.id = `${PREFIX[cat]}-${String(already + made + 1).padStart(4, '0')}`;
    p.validation = 'passed';
    bank.push(p);
    made++;
    stats.published++;
  }
  report[cat] = stats;
}

fs.mkdirSync(path.dirname(bankPath), { recursive: true });
fs.mkdirSync(path.dirname(queuePath), { recursive: true });
fs.writeFileSync(bankPath, JSON.stringify(bank));
fs.writeFileSync(queuePath, JSON.stringify(queue.slice(0, 500), null, 1));
fs.writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), total: bank.length, report }, null, 2));
console.log(`bank: ${bank.length} puzzles`, report);
