import { mulberry32, pick, randInt, shuffle, type Rng } from './rng';
import type { ChoicePuzzle, Difficulty, GridPuzzle, Puzzle } from './types';

const fmt = (n: number) => n.toLocaleString('en-US');

function distractors(r: Rng, answer: number, extra: number[], count = 3): number[] {
  const out = new Set<number>();
  for (const e of extra) if (e !== answer && Number.isFinite(e) && e >= 0) out.add(e);
  const offsets = shuffle(r, [1, -1, 2, -2, 3, 4, -3, 5, 10, -10, 6]);
  for (const o of offsets) {
    if (out.size >= count + 2) break;
    const v = answer + o;
    if (v !== answer && v >= 0) out.add(v);
  }
  return shuffle(r, [...out]).slice(0, count);
}

function finishChoices(r: Rng, answer: number, extra: number[]) {
  const ds = distractors(r, answer, extra);
  return shuffle(r, [answer, ...ds]).map(fmt);
}

/* ---------------- Number Trail (sequences) ---------------- */
type SeqRule = { terms: number[]; next: number; rule: string; hint: string; alt: number[] };

function seqRule(r: Rng, d: Difficulty): SeqRule {
  const easy = ['arith', 'geo'];
  const medium = ['arith', 'alt', 'second', 'square'];
  const hard = ['fib', 'mixop', 'second', 'alt'];
  const kind = pick(r, d === 'easy' ? easy : d === 'medium' ? medium : hard);
  const t: number[] = [];
  switch (kind) {
    case 'arith': {
      const a = randInt(r, 1, d === 'easy' ? 20 : 60);
      const k = randInt(r, 2, d === 'easy' ? 9 : 17);
      for (let i = 0; i < 6; i++) t.push(a + i * k);
      return { terms: t.slice(0, 5), next: t[5], rule: `Each number is ${k} more than the one before.`, hint: 'Look at the gap between neighbouring numbers.', alt: [t[4] + k + 1, t[4] * 2] };
    }
    case 'geo': {
      const a = randInt(r, 1, 5);
      const k = pick(r, [2, 3]);
      for (let i = 0; i < 6; i++) t.push(a * k ** i);
      return { terms: t.slice(0, 5), next: t[5], rule: `Each number is ${k} times the one before.`, hint: 'The gaps keep growing — try dividing instead of subtracting.', alt: [t[4] + (t[4] - t[3]), t[4] * k + 1] };
    }
    case 'alt': {
      const a = randInt(r, 1, 30);
      const p = randInt(r, 2, 9);
      let q = randInt(r, 2, 9);
      if (q === p) q = p + 3;
      t.push(a);
      for (let i = 1; i < 6; i++) t.push(t[i - 1] + (i % 2 === 1 ? p : q));
      return { terms: t.slice(0, 5), next: t[5], rule: `The steps alternate: +${p}, then +${q}, then +${p} again, and so on.`, hint: 'Write down the gaps. Do you see two different gaps taking turns?', alt: [t[4] + q, t[4] + p + q] };
    }
    case 'second': {
      const a = randInt(r, 1, 20);
      const g0 = randInt(r, 1, 6);
      const s = randInt(r, 1, d === 'hard' ? 4 : 2);
      t.push(a);
      for (let i = 1; i < 6; i++) t.push(t[i - 1] + g0 + (i - 1) * s);
      return { terms: t.slice(0, 5), next: t[5], rule: `The gap grows by ${s} each time: +${g0}, +${g0 + s}, +${g0 + 2 * s}, +${g0 + 3 * s}, so next is +${g0 + 4 * s}.`, hint: 'The gaps are not equal — but look at how the gaps change.', alt: [t[4] + (t[4] - t[3]), t[4] + g0 + 3 * s + 2 * s] };
    }
    case 'square': {
      const start = randInt(r, 1, 6);
      const c = randInt(r, 0, 5);
      for (let i = 0; i < 6; i++) t.push((start + i) ** 2 + c);
      const rule = c === 0 ? `These are square numbers: ${start}², ${start + 1}², ${start + 2}² …, so next is ${start + 5}².` : `Each number is a square plus ${c}: ${start}²+${c}, ${start + 1}²+${c} …, so next is ${start + 5}²+${c}.`;
      return { terms: t.slice(0, 5), next: t[5], rule, hint: 'Think about square numbers (1, 4, 9, 16 …).', alt: [t[4] + (t[4] - t[3]), (start + 5) ** 2] };
    }
    case 'fib': {
      const a = randInt(r, 1, 6);
      const b = randInt(r, a, a + 6);
      t.push(a, b);
      for (let i = 2; i < 6; i++) t.push(t[i - 1] + t[i - 2]);
      return { terms: t.slice(0, 5), next: t[5], rule: 'Each number is the sum of the two numbers before it.', hint: 'Try adding two neighbouring numbers together.', alt: [t[4] + (t[4] - t[3]), t[4] * 2] };
    }
    default: {
      // mixop: alternate ×m and +k
      const a = randInt(r, 1, 5);
      const m = pick(r, [2, 3]);
      const k = randInt(r, 1, 5);
      t.push(a);
      for (let i = 1; i < 6; i++) t.push(i % 2 === 1 ? t[i - 1] * m : t[i - 1] + k);
      return { terms: t.slice(0, 5), next: t[5], rule: `The pattern alternates: ×${m}, then +${k}, then ×${m}, then +${k}. The next step is ×${m}.`, hint: 'Two different operations take turns. One of them multiplies.', alt: [t[4] + k, t[4] + (t[4] - t[3])] };
    }
  }
}

export function genSequence(seed: number, d: Difficulty): ChoicePuzzle {
  const r = mulberry32(seed);
  const s = seqRule(r, d);
  return {
    id: '',
    category: 'sequence',
    kind: 'choice',
    question: `What comes next?  ${s.terms.map(fmt).join(',  ')},  ?`,
    choices: finishChoices(r, s.next, s.alt),
    answer: fmt(s.next),
    hint: s.hint,
    explanation: `${s.rule} So the answer is ${fmt(s.next)}.`,
    difficulty: d,
    estSeconds: d === 'easy' ? 20 : d === 'medium' ? 40 : 60,
    tags: ['numbers', 'patterns', 'sequences'],
    validation: 'review',
  };
}

/* ---------------- Quick Chain (mental arithmetic) ---------------- */
export function genQuickMath(seed: number, d: Difficulty): ChoicePuzzle {
  const r = mulberry32(seed);
  const steps = d === 'easy' ? 3 : d === 'medium' ? 4 : 5;
  let v = randInt(r, 2, d === 'easy' ? 15 : 30);
  const start = v;
  const ops: string[] = [];
  const explain: string[] = [];
  let skipOneResult = 0;
  for (let i = 0; i < steps; i++) {
    const options: string[] = ['+', '-', '×'];
    const divisors = [2, 3, 4, 5, 6].filter((x) => v % x === 0 && v / x >= 2);
    if (divisors.length) options.push('÷');
    let op = pick(r, options);
    if (op === '×' && v > (d === 'hard' ? 60 : 30)) op = '-';
    if (op === '-' && v < 6) op = '+';
    let n: number;
    let nv: number;
    if (op === '+') { n = randInt(r, 2, d === 'easy' ? 12 : 25); nv = v + n; }
    else if (op === '-') { n = randInt(r, 1, Math.min(v - 1, d === 'easy' ? 9 : 20)); nv = v - n; }
    else if (op === '×') { n = randInt(r, 2, d === 'easy' ? 4 : 6); nv = v * n; }
    else { n = pick(r, divisors); nv = v / n; }
    ops.push(`${op} ${n}`);
    explain.push(`${fmt(v)} ${op === "-" ? "−" : op} ${n} = ${fmt(nv)}`);
    if (i === steps - 1) skipOneResult = v;
    v = nv;
  }
  return {
    id: '',
    category: 'quickmath',
    kind: 'choice',
    question: 'Work it out in your head — where does the chain end?',
    lines: [`Start with ${start}`, ...ops.map((o) => `then ${o}`)],
    choices: finishChoices(r, v, [skipOneResult]),
    answer: fmt(v),
    hint: 'Take it one step at a time and keep only the running total in mind.',
    explanation: `${explain.join(' → ')}. The chain ends at ${fmt(v)}.`,
    difficulty: d,
    estSeconds: steps * 8,
    tags: ['mental math', 'arithmetic'],
    validation: 'review',
  };
}

/* ---------------- Symbol Scales (simultaneous equations) ---------------- */
const SYMS = ['▲', '●', '■'] as const;

export function genSymbols(seed: number, d: Difficulty): ChoicePuzzle {
  const r = mulberry32(seed);
  const max = d === 'easy' ? 9 : d === 'medium' ? 15 : 20;
  const vals = shuffle(r, Array.from({ length: max - 1 }, (_, i) => i + 2)).slice(0, 3);
  const [A, B, C] = SYMS;
  const [a, b, c] = vals;
  const reps = d === 'easy' ? 2 : 3;
  const e1 = `${Array(reps).fill(A).join(' + ')} = ${reps * a}`;
  const e2 = `${A} + ${B} = ${a + b}`;
  const useMinus = b > c && r() < 0.5;
  const e3 = useMinus ? `${B} − ${C} = ${b - c}` : `${B} + ${C} = ${b + c}`;
  let question: string, answer: number, qExpl: string, alt: number[];
  if (d === 'hard') {
    question = `What is ${B} × ${C} + ${A}?`;
    answer = a + b * c;
    qExpl = `${b} × ${c} + ${a} = ${b * c} + ${a} = ${answer}`;
    alt = [b * (c + a)];
  } else if (d === 'medium') {
    question = `What is ${C} × ${A}?`;
    answer = c * a;
    qExpl = `${c} × ${a} = ${answer}`;
    alt = [c + a];
  } else {
    question = `What is ${B} + ${C}?`;
    answer = b + c;
    qExpl = `${b} + ${c} = ${answer}`;
    alt = [a + c];
  }
  return {
    id: '',
    category: 'symbols',
    kind: 'choice',
    question,
    lines: [e1, e2, e3],
    choices: finishChoices(r, answer, alt),
    answer: fmt(answer),
    hint: `Start with the first line — it only uses ${A}.`,
    explanation: `From line 1, ${A} = ${reps * a} ÷ ${reps} = ${a}. From line 2, ${B} = ${a + b} − ${a} = ${b}. From line 3, ${C} = ${useMinus ? `${b} − ${b - c}` : `${b + c} − ${b}`} = ${c}. So ${qExpl}.`,
    difficulty: d,
    estSeconds: d === 'easy' ? 35 : d === 'medium' ? 50 : 70,
    tags: ['algebra', 'logic', 'numbers'],
    validation: 'review',
  };
}

/* ---------------- Who's Who (logic deduction) ---------------- */
const NAMES = ['Ava', 'Ben', 'Cara', 'Dev', 'Ella', 'Finn', 'Gia', 'Hugo', 'Isla', 'Jay', 'Kim', 'Leo', 'Maya', 'Nico', 'Omar', 'Priya', 'Rosa', 'Sam', 'Tara', 'Zane'];
const THEMES: { noun: string; has: string; hasNot: string; items: string[] }[] = [
  { noun: 'pet', has: 'owns the', hasNot: 'does not own the', items: ['cat', 'dog', 'parrot', 'rabbit', 'tortoise'] },
  { noun: 'drink', has: 'ordered the', hasNot: 'did not order the', items: ['tea', 'coffee', 'cocoa', 'lemonade', 'smoothie'] },
  { noun: 'hobby', has: 'enjoys', hasNot: 'does not enjoy', items: ['chess', 'baking', 'cycling', 'painting', 'gardening'] },
  { noun: 'city', has: 'visited', hasNot: 'did not visit', items: ['Lisbon', 'Oslo', 'Kyoto', 'Toronto', 'Sydney'] },
  { noun: 'fruit', has: 'picked the', hasNot: 'did not pick the', items: ['apple', 'mango', 'pear', 'plum', 'banana'] },
];

export function permutations<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  return arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));
}

export function genWhosWho(seed: number, d: Difficulty): ChoicePuzzle {
  const r = mulberry32(seed);
  const n = d === 'easy' ? 3 : 4;
  const names = shuffle(r, NAMES).slice(0, n);
  const theme = pick(r, THEMES);
  const items = shuffle(r, theme.items).slice(0, n);
  const truth = shuffle(r, items); // truth[i] belongs to names[i]
  type Clue = { text: string; ok: (p: string[]) => boolean };
  const pool: Clue[] = [];
  for (let i = 0; i < n; i++) for (const it of items) {
    if (truth[i] !== it) pool.push({ text: `${names[i]} ${theme.hasNot} ${it}.`, ok: (p) => p[i] !== it });
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (const it of items) {
    if (truth[i] !== it && truth[j] !== it) pool.push({ text: `Neither ${names[i]} nor ${names[j]} ${theme.has} ${it}.`, ok: (p) => p[i] !== it && p[j] !== it });
    if ((truth[i] === it || truth[j] === it) && d !== 'easy') pool.push({ text: `Either ${names[i]} or ${names[j]} ${theme.has} ${it}.`, ok: (p) => p[i] === it || p[j] === it });
  }
  const order = shuffle(r, pool);
  const all = permutations(items);
  const clues: Clue[] = [];
  let remaining = all;
  for (const c of order) {
    const next = remaining.filter(c.ok);
    if (next.length < remaining.length) {
      clues.push(c);
      remaining = next;
    }
    if (remaining.length === 1) break;
  }
  // prune: drop any clue that is not needed for a unique answer
  for (let i = clues.length - 1; i >= 0; i--) {
    const without = clues.filter((_, j) => j !== i);
    if (all.filter((pp) => without.every((c) => c.ok(pp))).length === 1) clues.splice(i, 1);
  }
  // ask about a person whose item isn't directly obvious
  const qIdx = randInt(r, 0, n - 1);
  const item = truth[qIdx];
  const nounPhrase = `${theme.has} ${item}`;
  const arrangement = names.map((nm, i) => `${nm} – ${truth[i]}`).join(', ');
  return {
    id: '',
    category: 'whoswho',
    kind: 'choice',
    question: `Each person has a different ${theme.noun} (${[...items].sort().join(', ')}). Who ${nounPhrase}?`,
    lines: clues.map((c) => c.text),
    choices: shuffle(r, names),
    answer: names[qIdx],
    hint: 'Draw a small table: names down the side, options across the top. Cross out what each clue rules out.',
    explanation: `Crossing out every option the clues rule out leaves exactly one arrangement: ${arrangement}. So ${names[qIdx]} ${nounPhrase}.`,
    difficulty: d,
    estSeconds: n === 3 ? 45 : 90,
    tags: ['logic', 'deduction', theme.noun],
    validation: 'review',
  };
}

/* ---------------- Mini Grid (Latin-square sudoku, 4×4 / 6×6) ---------------- */
function boxOf(size: number, br: number, bc: number, idx: number) {
  const row = Math.floor(idx / size), col = idx % size;
  return Math.floor(row / br) * (size / bc) + Math.floor(col / bc);
}

function canPlace(g: number[], size: number, br: number, bc: number, idx: number, v: number) {
  const row = Math.floor(idx / size), col = idx % size, b = boxOf(size, br, bc, idx);
  for (let k = 0; k < size * size; k++) {
    if (g[k] !== v || k === idx) continue;
    if (Math.floor(k / size) === row || k % size === col || boxOf(size, br, bc, k) === b) return false;
  }
  return true;
}

function fill(r: Rng, g: number[], size: number, br: number, bc: number): boolean {
  const idx = g.indexOf(0);
  if (idx === -1) return true;
  for (const v of shuffle(r, Array.from({ length: size }, (_, i) => i + 1))) {
    if (canPlace(g, size, br, bc, idx, v)) {
      g[idx] = v;
      if (fill(r, g, size, br, bc)) return true;
      g[idx] = 0;
    }
  }
  return false;
}

function countSolutionsSimple(g: number[], size: number, br: number, bc: number, limit = 2): number {
  const idx = g.indexOf(0);
  if (idx === -1) return 1;
  let total = 0;
  for (let v = 1; v <= size; v++) {
    if (canPlace(g, size, br, bc, idx, v)) {
      g[idx] = v;
      total += countSolutionsSimple(g, size, br, bc, limit);
      g[idx] = 0;
      if (total >= limit) return total;
    }
  }
  return total;
}

export function genMiniGrid(seed: number, d: Difficulty): GridPuzzle {
  const r = mulberry32(seed);
  const size = d === 'hard' ? 6 : 4;
  const br = 2, bc = size === 6 ? 3 : 2;
  const sol = Array(size * size).fill(0);
  fill(r, sol, size, br, bc);
  const givens = sol.slice();
  const targetBlanks = d === 'easy' ? 8 : d === 'medium' ? 11 : 22;
  let blanks = 0;
  for (const idx of shuffle(r, givens.map((_, i) => i))) {
    if (blanks >= targetBlanks) break;
    const keep = givens[idx];
    givens[idx] = 0;
    if (countSolutionsSimple(givens.slice(), size, br, bc) !== 1) givens[idx] = keep;
    else blanks++;
  }
  return {
    id: '',
    category: 'minigrid',
    kind: 'grid',
    question: `Fill the grid with 1–${size}. Each row, column and bold box uses every number once.`,
    size: size as 4 | 6,
    boxRows: br,
    boxCols: bc,
    givens,
    solution: sol,
    hint: 'Find a row, column or box with only one empty square — the missing number must go there.',
    explanation: `Every row, column and ${br}×${bc} box must contain 1–${size} exactly once. Start where a line has a single gap, then use the new numbers to unlock the next gap. This grid has exactly one solution.`,
    difficulty: d,
    estSeconds: size === 4 ? (d === 'easy' ? 45 : 75) : 180,
    tags: ['logic', 'sudoku-style', 'grid'],
    validation: 'review',
  };
}

export const GENERATORS: Record<Puzzle['category'], (seed: number, d: Difficulty) => Puzzle> = {
  sequence: genSequence,
  quickmath: genQuickMath,
  symbols: genSymbols,
  whoswho: genWhosWho,
  minigrid: genMiniGrid,
};
