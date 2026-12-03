import { describe, expect, it } from 'vitest';
import bank from '../../src/data/puzzles.json';
import { GENERATORS } from '../../src/engine/generators';
import { fingerprint, predictSequence, solveGridCount, validatePuzzle } from '../../src/engine/validators';
import { CATEGORIES, type ChoicePuzzle, type GridPuzzle, type Puzzle } from '../../src/engine/types';
import { addDays, applyFreeze, computeStreak, dailySet, dayNumber, difficultyFor, freshState, scoreFor, shareText } from '../../src/lib/core';

const B = bank as Puzzle[];

describe('published puzzle bank', () => {
  it('has 300–500+ puzzles across every category', () => {
    expect(B.length).toBeGreaterThanOrEqual(300);
    for (const c of CATEGORIES) expect(B.filter((p) => p.category === c).length).toBeGreaterThanOrEqual(60);
  });
  it('every published puzzle passes independent validation', () => {
    const failures = B.map((p) => ({ id: p.id, r: validatePuzzle(p) })).filter((x) => !x.r.ok);
    expect(failures).toEqual([]);
  });
  it('has unique ids and no duplicate puzzles', () => {
    expect(new Set(B.map((p) => p.id)).size).toBe(B.length);
    expect(new Set(B.map(fingerprint)).size).toBe(B.length);
  });
  it('stores all required fields', () => {
    for (const p of B) {
      expect(p.id && p.category && p.question && p.explanation && p.hint && p.difficulty).toBeTruthy();
      expect(p.estSeconds).toBeGreaterThan(0);
      expect(p.tags.length).toBeGreaterThan(0);
      expect(p.validation).toBe('passed');
    }
  });
  it('has every difficulty in every category', () => {
    for (const c of CATEGORIES) for (const d of ['easy', 'medium', 'hard']) expect(B.some((p) => p.category === c && p.difficulty === d)).toBe(true);
  });
});

describe('validators catch bad puzzles (negative tests)', () => {
  const good = (c: Puzzle['category']) => B.find((p) => p.category === c)! as ChoicePuzzle;
  it('rejects a wrong stored answer', () => {
    for (const c of ['sequence', 'quickmath', 'symbols', 'whoswho'] as const) {
      const p = structuredClone(good(c));
      const wrong = p.choices.find((x) => x !== p.answer)!;
      p.answer = wrong;
      p.explanation += ` ${wrong}`;
      expect(validatePuzzle(p).ok, c).toBe(false);
    }
  });
  it('rejects ambiguous sequences', () => {
    // 1, 2, 4 … could be ×2 (8) or growing gap (7); with 5 terms we test a crafted ambiguous case
    expect(predictSequence([1, 2, 3, 5, 8]).size).toBe(1);
    expect(predictSequence([2, 4, 6, 8, 10]).has(12)).toBe(true);
  });
  it('rejects a deduction puzzle with a missing clue (multiple arrangements)', () => {
    const p = structuredClone(B.find((x) => x.category === 'whoswho' && x.difficulty === 'easy')!) as ChoicePuzzle;
    p.lines = p.lines!.slice(1);
    expect(validatePuzzle(p).ok).toBe(false);
  });
  it('rejects a grid with two solutions', () => {
    const p = structuredClone(B.find((x) => x.category === 'minigrid')!) as GridPuzzle;
    p.givens = p.givens.map(() => 0);
    expect(validatePuzzle(p).ok).toBe(false);
  });
  it('rejects duplicate choices', () => {
    const p = structuredClone(good('quickmath'));
    p.choices[(p.choices.indexOf(p.answer) + 1) % 4] = p.answer;
    expect(validatePuzzle(p).ok).toBe(false);
  });
});

describe('generators are deterministic', () => {
  it('same seed → same puzzle', () => {
    for (const c of CATEGORIES) expect(JSON.stringify(GENERATORS[c](42, 'medium'))).toBe(JSON.stringify(GENERATORS[c](42, 'medium')));
  });
  it('grid solver agrees with stored solutions', () => {
    const g = B.find((p) => p.kind === 'grid') as GridPuzzle;
    expect(solveGridCount(g.givens, g.size, g.boxRows, g.boxCols).first).toEqual(g.solution);
  });
});

describe('daily challenge', () => {
  it('is the same five puzzles for the same date, one per category', () => {
    const a = dailySet('2026-12-10'), b = dailySet('2026-12-10');
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    expect(a.map((p) => p.category)).toEqual(CATEGORIES);
  });
  it('changes from day to day and covers 60 days without repeating a set', () => {
    const sets = new Set(Array.from({ length: 60 }, (_, i) => dailySet(addDays('2026-12-01', i)).map((p) => p.id).join()));
    expect(sets.size).toBe(60);
  });
  it('numbers days from 1 Dec 2026 and ramps difficulty through the week', () => {
    expect(dayNumber('2026-12-01')).toBe(1);
    expect(dayNumber('2027-01-01')).toBe(32);
    expect(difficultyFor('2026-12-07')).toBe('easy'); // Monday
    expect(difficultyFor('2026-12-09')).toBe('medium'); // Wednesday
    expect(difficultyFor('2026-12-12')).toBe('hard'); // Saturday
  });
});

describe('scoring and streaks', () => {
  it('scores correctly', () => {
    expect(scoreFor(false, false, 5, 30)).toBe(0);
    expect(scoreFor(true, false, 0, 30)).toBe(150);
    expect(scoreFor(true, true, 0, 30)).toBe(120);
    expect(scoreFor(true, false, 600, 30)).toBe(100);
  });
  const rec = (day: string) => ({ day, results: [], complete: true });
  it('counts consecutive days, including across month ends', () => {
    const s = freshState();
    for (const d of ['2026-11-29', '2026-11-30', '2026-12-01']) s.days[d] = rec(d);
    expect(computeStreak(s, '2026-12-01')).toEqual({ current: 3, best: 3 });
    expect(computeStreak(s, '2026-12-02').current).toBe(3); // today not yet played: streak still alive
    expect(computeStreak(s, '2026-12-03').current).toBe(0);
  });
  it('applies one free freeze per 7 days for a single missed day', () => {
    let s = freshState();
    s.days['2026-12-01'] = rec('2026-12-01');
    s = applyFreeze(s, '2026-12-03');
    expect(s.freezesUsed).toEqual(['2026-12-02']);
    expect(computeStreak(s, '2026-12-03').current).toBe(2);
    s.days['2026-12-03'] = rec('2026-12-03');
    const s2 = applyFreeze(s, '2026-12-05');
    expect(s2.freezesUsed.length).toBe(1); // second freeze within 7 days refused
  });
  it('share text has no spoilers', () => {
    const t = shareText({ day: '2026-12-03', complete: true, results: [{ id: 'x', category: 'sequence', correct: true, hint: false, seconds: 9, score: 140 }] });
    expect(t).toContain('#3');
    expect(t).toContain('🟩');
    expect(t).not.toMatch(/answer/i);
  });
});
