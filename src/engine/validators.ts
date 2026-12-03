/**
 * Independent validators. They never call the generators: each one re-reads the puzzle
 * exactly as a player would see it (question text, clue lines, choices) and re-solves it
 * with a separate method. A puzzle is publishable only if every check passes.
 */
import type { ChoicePuzzle, GridPuzzle, Puzzle } from './types';

export interface ValidationResult { ok: boolean; issues: string[]; review?: boolean }

const num = (s: string) => Number(s.replace(/,/g, ''));

/* ---------- shared choice checks ---------- */
function choiceBasics(p: ChoicePuzzle, issues: string[]) {
  if (p.choices.length !== 4 && p.category !== 'whoswho') issues.push('expected 4 choices');
  if (new Set(p.choices).size !== p.choices.length) issues.push('duplicate choices');
  if (p.choices.filter((c) => c === p.answer).length !== 1) issues.push('answer must appear exactly once in choices');
  if (!p.explanation.includes(p.answer)) issues.push('explanation does not state the answer');
  if (p.question.length < 8) issues.push('question too short');
}

/* ---------- sequences: fit every simple rule family to the visible terms ---------- */
export function predictSequence(t: number[]): Set<number> {
  const preds = new Set<number>();
  const n = t.length;
  const diffs = t.slice(1).map((v, i) => v - t[i]);
  if (diffs.every((d) => d === diffs[0])) preds.add(t[n - 1] + diffs[0]);
  if (t.every((v) => v !== 0)) {
    const ratios = t.slice(1).map((v, i) => v / t[i]);
    if (ratios.every((q) => q === ratios[0] && Number.isInteger(q))) preds.add(t[n - 1] * ratios[0]);
  }
  const d2 = diffs.slice(1).map((v, i) => v - diffs[i]);
  if (d2.every((v) => v === d2[0])) preds.add(t[n - 1] + diffs[diffs.length - 1] + d2[0]);
  if (t.slice(2).every((v, i) => v === t[i] + t[i + 1])) preds.add(t[n - 1] + t[n - 2]);
  // period-2 operations: steps alternate between two rules, each a constant +k or ×k
  const groupFit = (idxs: number[]): ((x: number) => number) | null => {
    const ds = idxs.map((i) => t[i + 1] - t[i]);
    if (ds.every((d) => d === ds[0])) return (x) => x + ds[0];
    if (idxs.every((i) => t[i] !== 0)) {
      const qs = idxs.map((i) => t[i + 1] / t[i]);
      if (qs.every((q) => q === qs[0] && Number.isInteger(q))) return (x) => x * qs[0];
    }
    return null;
  };
  const steps = n - 1; // the next step index is `steps`
  const sameParity = Array.from({ length: steps }, (_, i) => i).filter((i) => i % 2 === steps % 2);
  const otherParity = Array.from({ length: steps }, (_, i) => i).filter((i) => i % 2 !== steps % 2);
  if (sameParity.length >= 2 && otherParity.length >= 2) {
    const f = groupFit(sameParity);
    const g = groupFit(otherParity);
    if (f && g) preds.add(f(t[n - 1]));
  }
  return preds;
}

function validateSequence(p: ChoicePuzzle, issues: string[]) {
  const m = p.question.match(/next\?\s+(.+),\s+\?$/);
  if (!m) { issues.push('cannot parse sequence'); return; }
  const terms = m[1].split(/,\s+/).map(num);
  if (terms.some((x) => !Number.isFinite(x))) { issues.push('non-numeric term'); return; }
  const preds = predictSequence(terms);
  const answer = num(p.answer);
  if (!preds.has(answer)) issues.push(`no simple rule predicts the answer (rules predict: ${[...preds].join('/') || 'nothing'})`);
  if (preds.size > 1) issues.push(`ambiguous: different rules predict ${[...preds].join(' and ')}`);
  for (const c of p.choices) if (c !== p.answer && preds.has(num(c))) issues.push(`distractor ${c} is also a valid continuation`);
}

/* ---------- quick chain: parse the lines and evaluate ---------- */
function validateQuickMath(p: ChoicePuzzle, issues: string[]) {
  const lines = p.lines ?? [];
  const s = lines[0]?.match(/^Start with (\d+)$/);
  if (!s) { issues.push('cannot parse start'); return; }
  let v = Number(s[1]);
  for (const line of lines.slice(1)) {
    const m = line.match(/^then ([+\-×÷]) (\d+)$/);
    if (!m) { issues.push(`cannot parse step "${line}"`); return; }
    const k = Number(m[2]);
    if (m[1] === '+') v += k;
    else if (m[1] === '-') v -= k;
    else if (m[1] === '×') v *= k;
    else { if (v % k !== 0) issues.push('non-integer division'); v /= k; }
    if (v < 0) issues.push('negative intermediate value');
  }
  if (v !== num(p.answer)) issues.push(`evaluated ${v}, stored answer ${p.answer}`);
}

/* ---------- symbol scales: brute-force every assignment that satisfies the lines ---------- */
function evalExpr(expr: string, env: Record<string, number>): number {
  const tokens = expr.trim().split(/\s+/);
  // × binds tighter than + / −
  const terms: number[] = [];
  const signs: number[] = [1];
  let cur = env[tokens[0]] ?? Number(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const val = env[tokens[i + 1]] ?? Number(tokens[i + 1]);
    if (op === '×') cur *= val;
    else { terms.push(cur); signs.push(op === '+' ? 1 : -1); cur = val; }
  }
  terms.push(cur);
  return terms.reduce((acc, t, i) => acc + signs[i] * t, 0);
}

function validateSymbols(p: ChoicePuzzle, issues: string[]) {
  const syms = ['▲', '●', '■'];
  const sols: Record<string, number>[] = [];
  for (let a = 1; a <= 30; a++) for (let b = 1; b <= 30; b++) for (let c = 1; c <= 30; c++) {
    const env = { '▲': a, '●': b, '■': c };
    if ((p.lines ?? []).every((l) => { const [lhs, rhs] = l.split('='); return evalExpr(lhs, env) === Number(rhs); })) sols.push(env);
  }
  if (sols.length !== 1) { issues.push(`equations have ${sols.length} solutions in 1–30`); return; }
  const q = p.question.match(/What is (.+)\?/);
  if (!q) { issues.push('cannot parse question'); return; }
  const v = evalExpr(q[1], sols[0]);
  if (v !== num(p.answer)) issues.push(`computed ${v}, stored ${p.answer}`);
  if (!syms.every((s) => (p.lines ?? []).join(' ').includes(s))) issues.push('a symbol is never defined');
}

/* ---------- who's who: parse clues, enumerate all arrangements ---------- */
function perms<T>(a: T[]): T[][] {
  return a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
}

function validateWhosWho(p: ChoicePuzzle, issues: string[]) {
  const names = p.choices;
  const text = (p.lines ?? []).join(' ');
  const qm = p.question.match(/Who (.+) (\S+)\?$/);
  if (!qm) { issues.push('cannot parse question'); return; }
  const verb = qm[1];
  const target = qm[2];
  const om = p.question.match(/\(([^)]+)\)/);
  if (!om) { issues.push('question does not list the options'); return; }
  const items = new Set(om[1].split(', '));
  if (!items.has(target)) issues.push('asked item is not among the options');
  for (const l of p.lines ?? []) { const w = l.replace(/\.$/, '').split(' '); if (!items.has(w[w.length - 1])) issues.push(`clue mentions unknown option: ${l}`); }
  if (items.size !== names.length) { issues.push(`item count ${items.size} ≠ people ${names.length}`); return; }
  const itemList = [...items];
  const check = (perm: string[], line: string) => {
    const l = line.replace(/\.$/, '');
    let m;
    if ((m = l.match(/^Neither (\S+) nor (\S+) .+ (\S+)$/))) return perm[names.indexOf(m[1])] !== m[3] && perm[names.indexOf(m[2])] !== m[3];
    if ((m = l.match(/^Either (\S+) or (\S+) .+ (\S+)$/))) return perm[names.indexOf(m[1])] === m[3] || perm[names.indexOf(m[2])] === m[3];
    if ((m = l.match(/^(\S+) (?:does|did) not .+ (\S+)$/))) return perm[names.indexOf(m[1])] !== m[2];
    issues.push(`unparsed clue: ${line}`);
    return false;
  };
  const lines = p.lines ?? [];
  const fits = perms(itemList).filter((perm) => lines.every((line) => check(perm, line)));
  lines.forEach((_, i) => {
    const n = perms(itemList).filter((perm) => lines.every((line, j) => j === i || check(perm, line))).length;
    if (n === 1 && fits.length === 1) issues.push(`clue ${i + 1} is redundant`);
  });
  if (fits.length !== 1) { issues.push(`clues allow ${fits.length} arrangements (need exactly 1)`); return; }
  const who = names[fits[0].indexOf(target)];
  if (who !== p.answer) issues.push(`solver says ${who}, stored ${p.answer}`);
  if (!verb) issues.push('missing verb');
  if (text.length > 600) issues.push('too many clues for a casual puzzle');
}

/* ---------- mini grid: bitmask solver (different algorithm from the generator) ---------- */
export function solveGridCount(givens: number[], size: number, br: number, bc: number, limit = 2): { count: number; first?: number[] } {
  const g = givens.slice();
  const full = (1 << (size + 1)) - 2;
  const rows = Array(size).fill(0), cols = Array(size).fill(0), boxes = Array(size).fill(0);
  const bi = (r: number, c: number) => Math.floor(r / br) * (size / bc) + Math.floor(c / bc);
  for (let i = 0; i < g.length; i++) if (g[i]) {
    const r = Math.floor(i / size), c = i % size, bit = 1 << g[i];
    if (rows[r] & bit || cols[c] & bit || boxes[bi(r, c)] & bit) return { count: 0 };
    rows[r] |= bit; cols[c] |= bit; boxes[bi(r, c)] |= bit;
  }
  let count = 0; let first: number[] | undefined;
  const rec = (): void => {
    if (count >= limit) return;
    // choose the empty cell with fewest candidates
    let best = -1, bestMask = 0, bestN = 99;
    for (let i = 0; i < g.length; i++) if (!g[i]) {
      const r = Math.floor(i / size), c = i % size;
      const mask = full & ~(rows[r] | cols[c] | boxes[bi(r, c)]);
      const nbits = mask.toString(2).split('1').length - 1;
      if (nbits < bestN) { best = i; bestMask = mask; bestN = nbits; }
    }
    if (best === -1) { count++; if (!first) first = g.slice(); return; }
    const r = Math.floor(best / size), c = best % size, b = bi(r, c);
    for (let v = 1; v <= size; v++) if (bestMask & (1 << v)) {
      g[best] = v; rows[r] |= 1 << v; cols[c] |= 1 << v; boxes[b] |= 1 << v;
      rec();
      g[best] = 0; rows[r] &= ~(1 << v); cols[c] &= ~(1 << v); boxes[b] &= ~(1 << v);
    }
  };
  rec();
  return { count, first };
}

function validateGrid(p: GridPuzzle, issues: string[]) {
  const { count, first } = solveGridCount(p.givens, p.size, p.boxRows, p.boxCols);
  if (count !== 1) issues.push(`grid has ${count === 2 ? '2+' : count} solutions`);
  if (first && first.join() !== p.solution.join()) issues.push('stored solution differs from solver');
  p.givens.forEach((v, i) => { if (v && v !== p.solution[i]) issues.push('given contradicts solution'); });
  const blanks = p.givens.filter((v) => !v).length;
  if (blanks < 4) issues.push('too few blanks');
}

/* ---------- content safety: names/items are from a fixed, reviewed vocabulary ---------- */
const BLOCKLIST = /\b(kill|gun|drug|sex|hate|blood|die|dead)\b/i;

export function validatePuzzle(p: Puzzle): ValidationResult {
  const issues: string[] = [];
  if (BLOCKLIST.test(JSON.stringify(p))) issues.push('blocked word');
  if (p.kind === 'grid') validateGrid(p, issues);
  else {
    choiceBasics(p, issues);
    if (p.category === 'sequence') validateSequence(p, issues);
    if (p.category === 'quickmath') validateQuickMath(p, issues);
    if (p.category === 'symbols') validateSymbols(p, issues);
    if (p.category === 'whoswho') validateWhosWho(p, issues);
  }
  return { ok: issues.length === 0, issues };
}

/** Text fingerprint for duplicate detection. */
export function fingerprint(p: Puzzle): string {
  return p.kind === 'grid' ? `grid:${p.givens.join('')}` : `${p.category}:${p.question}|${(p.lines ?? []).join('|')}`;
}
