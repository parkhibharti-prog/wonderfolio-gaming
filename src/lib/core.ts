import bankJson from '../data/puzzles.json';
import { CATEGORIES, type Category, type Difficulty, type Puzzle } from '../engine/types';
import { hashString } from '../engine/rng';

export const BANK = bankJson as Puzzle[];
export const SITE_URL = (import.meta.env?.VITE_SITE_URL as string | undefined) || 'https://wonderfolio-puzzles.onrender.com';
export const byCategory = (c: Category, d?: Difficulty) => BANK.filter((p) => p.category === c && (!d || p.difficulty === d));

/* ---------- dates: always the player's LOCAL calendar day (avoids timezone streak bugs) ---------- */
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const EPOCH = Date.UTC(2026, 11, 1); // puzzle #1 = 1 Dec 2026
export function dayNumber(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000) + 1;
}
export function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + n));
}

/** Difficulty ramps through the week: Mon/Tue easy, Wed–Fri medium, weekend hard. */
export function difficultyFor(day: string): Difficulty {
  const [y, m, d] = day.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return dow === 1 || dow === 2 ? 'easy' : dow === 0 || dow === 6 ? 'hard' : 'medium';
}

/** Deterministic daily set — same five puzzles for every player on the same date, no server needed. */
export function dailySet(day: string): Puzzle[] {
  const diff = difficultyFor(day);
  // k = how many earlier days (since the epoch) used this same difficulty → walk each pool in order
  let k = 0;
  for (let d = '2026-12-01'; d < day; d = addDays(d, 1)) if (difficultyFor(d) === diff) k++;
  return CATEGORIES.map((c) => {
    const pool = byCategory(c, diff);
    const offset = hashString(c) % pool.length;
    return pool[(k + offset) % pool.length];
  });
}

/* ---------- scoring ---------- */
export function scoreFor(correct: boolean, usedHint: boolean, seconds: number, est: number) {
  if (!correct) return 0;
  const speed = Math.max(0, Math.min(50, Math.round(50 * (1 - seconds / (est * 2)))));
  return 100 - (usedHint ? 30 : 0) + speed;
}

/* ---------- persistence ---------- */
export interface Result { id: string; category: Category; correct: boolean; hint: boolean; seconds: number; score: number }
export interface DayRecord { day: string; results: Result[]; complete: boolean }
export interface Settings { theme: 'system' | 'light' | 'dark'; analytics: boolean | null; reducedMotion: boolean }
export interface State {
  days: Record<string, DayRecord>;
  practice: { played: number; correct: number; byCategory: Record<string, { played: number; correct: number }> };
  timedBest: number;
  freezesUsed: string[]; // days covered by a streak freeze
  achievements: Record<string, string>; // id -> date unlocked
  settings: Settings;
  firstSeen: string;
  visits: string[]; // distinct local days opened (for retention, on-device only)
}

const KEY = 'wfp:v1';
export const freshState = (): State => ({
  days: {},
  practice: { played: 0, correct: 0, byCategory: {} },
  timedBest: 0,
  freezesUsed: [],
  achievements: {},
  settings: { theme: 'system', analytics: null, reducedMotion: false },
  firstSeen: localDay(),
  visits: [],
});

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...freshState(), ...JSON.parse(raw) } : freshState();
  } catch {
    return freshState();
  }
}
export function save(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked: play continues in memory */ }
}

/* ---------- streaks (with one automatic free freeze per 7 days) ---------- */
export function computeStreak(s: State, today = localDay()): { current: number; best: number } {
  const done = (d: string) => !!s.days[d]?.complete || s.freezesUsed.includes(d);
  let current = 0;
  let cursor = done(today) ? today : addDays(today, -1);
  while (done(cursor)) { current++; cursor = addDays(cursor, -1); }
  const sorted = Object.keys(s.days).filter((d) => s.days[d].complete).concat(s.freezesUsed).sort();
  let best = 0, run = 0, prev = '';
  for (const d of [...new Set(sorted)]) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current) };
}

/** If exactly yesterday was missed but the day before was played, spend a freeze (max 1 per 7 days). */
export function applyFreeze(s: State, today = localDay()): State {
  const y = addDays(today, -1), y2 = addDays(today, -2);
  if (s.days[y]?.complete || s.freezesUsed.includes(y)) return s;
  if (!(s.days[y2]?.complete || s.freezesUsed.includes(y2))) return s;
  const recent = s.freezesUsed.filter((d) => d > addDays(today, -7));
  if (recent.length) return s;
  return { ...s, freezesUsed: [...s.freezesUsed, y] };
}

/* ---------- achievements ---------- */
export const ACHIEVEMENTS: { id: string; name: string; desc: string; test: (s: State) => boolean }[] = [
  { id: 'first', name: 'First Steps', desc: 'Finish your first daily set.', test: (s) => Object.values(s.days).some((d) => d.complete) },
  { id: 'perfect', name: 'Clean Sweep', desc: 'Get all five daily puzzles right.', test: (s) => Object.values(s.days).some((d) => d.complete && d.results.every((r) => r.correct)) },
  { id: 'nohint', name: 'Unaided', desc: 'Perfect daily set with no hints.', test: (s) => Object.values(s.days).some((d) => d.complete && d.results.every((r) => r.correct && !r.hint)) },
  { id: 'streak3', name: 'Warming Up', desc: 'Reach a 3-day streak.', test: (s) => computeStreak(s).best >= 3 },
  { id: 'streak7', name: 'Full Week', desc: 'Reach a 7-day streak.', test: (s) => computeStreak(s).best >= 7 },
  { id: 'streak30', name: 'Habit Formed', desc: 'Reach a 30-day streak.', test: (s) => computeStreak(s).best >= 30 },
  { id: 'practice25', name: 'Practice Makes', desc: 'Solve 25 practice puzzles.', test: (s) => s.practice.correct >= 25 },
  { id: 'timed10', name: 'Quick Thinker', desc: 'Score 10+ in a 60-second sprint.', test: (s) => s.timedBest >= 10 },
  { id: 'allcats', name: 'All-Rounder', desc: 'Solve a practice puzzle in every category.', test: (s) => CATEGORIES.every((c) => (s.practice.byCategory[c]?.correct ?? 0) > 0) },
];

export function unlockAchievements(s: State): { state: State; unlocked: string[] } {
  const unlocked: string[] = [];
  const ach = { ...s.achievements };
  for (const a of ACHIEVEMENTS) if (!ach[a.id] && a.test(s)) { ach[a.id] = localDay(); unlocked.push(a.id); }
  return { state: { ...s, achievements: ach }, unlocked };
}

/* ---------- sharing (spoiler-free) ---------- */
export function shareText(rec: DayRecord) {
  const row = rec.results.map((r) => (r.correct ? (r.hint ? '🟨' : '🟩') : '⬜')).join('');
  const total = rec.results.reduce((a, r) => a + r.score, 0);
  return `Wonderfolio Brain Games #${dayNumber(rec.day)}\n${row}  ${total} pts\nPlay today's five: ${SITE_URL}`;
}
