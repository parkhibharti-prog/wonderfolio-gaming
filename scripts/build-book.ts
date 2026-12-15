/**
 * Builds puzzle sets for the printable books (separate from the free app bank, so buyers get new puzzles).
 *   npx tsx scripts/build-book.ts <out.json> <sets> <seedBase> [sampler]
 * Each set = one of each category. Difficulty ramps easy -> medium -> hard across the book.
 * Every puzzle passes the same independent validators as the app, and none duplicates the app bank.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GENERATORS } from '../src/engine/generators';
import { fingerprint, validatePuzzle } from '../src/engine/validators';
import { CATEGORIES, type Difficulty, type Puzzle } from '../src/engine/types';

const [out, setsArg, seedArg] = process.argv.slice(2);
const sets = Number(setsArg || 20);
const seedBase = Number(seedArg || 9_000_000);
const root = path.resolve(import.meta.dirname, '..');
const appBank: Puzzle[] = JSON.parse(fs.readFileSync(path.join(root, 'src/data/puzzles.json'), 'utf8'));
const seen = new Set(appBank.map(fingerprint));
// keep sampler and book apart too
for (const f of process.argv.slice(5)) if (fs.existsSync(f)) for (const s of JSON.parse(fs.readFileSync(f, 'utf8'))) for (const p of s.puzzles) seen.add(fingerprint(p));

const diffFor = (i: number): Difficulty => (i < Math.ceil(sets * 0.35) ? 'easy' : i < Math.ceil(sets * 0.7) ? 'medium' : 'hard');
const result: { set: number; difficulty: Difficulty; puzzles: Puzzle[] }[] = [];
let seed = seedBase;
for (let i = 0; i < sets; i++) {
  const d = diffFor(i);
  const puzzles: Puzzle[] = [];
  for (const cat of CATEGORIES) {
    for (let tries = 0; tries < 500; tries++) {
      seed++;
      const p = GENERATORS[cat](seed, d);
      const fp = fingerprint(p);
      if (seen.has(fp) || !validatePuzzle(p).ok) continue;
      seen.add(fp);
      p.id = `book-${String(i + 1).padStart(2, '0')}-${cat}`;
      p.validation = 'passed';
      puzzles.push(p);
      break;
    }
  }
  if (puzzles.length !== CATEGORIES.length) throw new Error(`set ${i + 1}: could not build every category`);
  result.push({ set: i + 1, difficulty: d, puzzles });
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`wrote ${result.length} sets (${result.length * CATEGORIES.length} puzzles) to ${out}`);
