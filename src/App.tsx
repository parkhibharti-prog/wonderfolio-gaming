import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconHome, IconStar, IconPuzzle, IconChart, IconGear, IconFlame, IconBulb, IconPlay, IconCheck, IconX } from './icons';
import { CATEGORIES, CATEGORY_INFO, type Category, type Difficulty, type GridPuzzle, type Puzzle } from './engine/types';
import {
  ACHIEVEMENTS, BANK, addDays, applyFreeze, byCategory, computeStreak, dailySet, dayNumber, difficultyFor,
  load, localDay, save, scoreFor, shareText, unlockAchievements, type DayRecord, type Result, type State,
} from './lib/core';
import { CONFIG, enableAds, enableAnalytics, inAndroidApp, naturalBreak, rewardedHint, track } from './lib/services';

/* ---------------- routing (hash: works offline and on any static host) ---------------- */
const ROUTES = ['', 'daily', 'practice', 'timed', 'stats', 'settings', 'about', 'privacy', 'terms', 'contact'] as const;
type Route = (typeof ROUTES)[number];
const readRoute = (): Route => {
  const r = location.hash.replace(/^#\/?/, '').split('?')[0] as Route;
  return ROUTES.includes(r) ? r : '';
};
const go = (r: Route) => { location.hash = `#/${r}`; };

/* ---------------- state hook ---------------- */
function useStore() {
  const [state, setState] = useState<State>(() => {
    let s = applyFreeze(load());
    const today = localDay();
    if (!s.visits.includes(today)) s = { ...s, visits: [...s.visits, today].slice(-120) };
    save(s);
    return s;
  });
  const [toast, setToast] = useState<string>('');
  const update = useCallback((fn: (s: State) => State) => {
    setState((prev) => {
      const { state: next, unlocked } = unlockAchievements(fn(prev));
      save(next);
      if (unlocked.length) {
        const a = ACHIEVEMENTS.find((x) => x.id === unlocked[0]);
        setToast(`🏅 Achievement unlocked: ${a?.name}`);
        track('achievement', { id: unlocked[0] });
      }
      return next;
    });
  }, []);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); } }, [toast]);
  return { state, update, toast, setToast };
}

/* ---------------- shared bits ---------------- */
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const minus = (s: string) => s.replace(/ - /g, ' − ');

function useTimer(running: boolean) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  return [sec, setSec] as const;
}

/* ---------------- puzzle player ---------------- */
interface Outcome { correct: boolean; hint: boolean; seconds: number }

function PuzzleView({ puzzle, onDone, showTimer = true, compact = false }: { puzzle: Puzzle; onDone: (o: Outcome) => void; showTimer?: boolean; compact?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [finished, setFinished] = useState<Outcome | null>(null);
  const [sec] = useTimer(!finished);
  const info = CATEGORY_INFO[puzzle.category];

  const finish = (correct: boolean) => {
    const o = { correct, hint, seconds: sec };
    setFinished(o);
    track('puzzle_complete', { category: puzzle.category, difficulty: puzzle.difficulty, correct: correct ? 1 : 0 });
  };

  return (
    <article className={`card puzzle top-${puzzle.category}`} aria-live="polite">
      <header className="puzzle-head">
        <span className={`chip cat-chip chip-${puzzle.category}`}>{info.name}</span>
        <span className={`chip diff-${puzzle.difficulty}`}>{puzzle.difficulty}</span>
        {showTimer && <span className="timer" aria-label="time elapsed">{fmtTime(sec)}</span>}
      </header>
      <h2 className="question">{puzzle.question}</h2>
      {puzzle.kind === 'choice' && puzzle.lines && (
        <ul className={`lines cat-${puzzle.category}`}>{puzzle.lines.map((l) => <li key={l}>{minus(l)}</li>)}</ul>
      )}
      {puzzle.kind === 'choice' ? (
        <div className="choices" role="group" aria-label="answer choices">
          {puzzle.choices.map((c, i) => {
            const state = picked ? (c === puzzle.answer ? 'right' : c === picked ? 'wrong' : 'dim') : '';
            return (
              <button key={c} className={`choice ${state}`} disabled={!!picked}
                onClick={() => { setPicked(c); finish(c === puzzle.answer); }}>
                <span className="key" aria-hidden>{state === 'right' ? <IconCheck size={16} /> : state === 'wrong' ? <IconX size={16} /> : 'ABCD'[i]}</span>
                <span className="val">{c}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <GridBoard puzzle={puzzle} locked={!!finished} onSolved={(ok) => finish(ok)} />
      )}
      {!finished && (
        <div className="row">
          {hint ? <p className="hint"><IconBulb size={18} /> {puzzle.hint}</p> : (
            <button className="ghost" onClick={() => rewardedHint(() => { setHint(true); track('hint', { category: puzzle.category }); })}>
              {inAndroidApp() ? <><IconPlay size={16} /> Watch a short ad for a hint <small>(−30 pts)</small></> : <><IconBulb size={18} /> Show a hint <small>(−30 pts)</small></>}
            </button>
          )}
        </div>
      )}
      {finished && (
        <div className={`verdict ${finished.correct ? 'ok' : 'no'}`}>
          <strong>{finished.correct ? 'Nicely done!' : puzzle.kind === 'choice' ? `Not quite — the answer is ${puzzle.answer}.` : 'Not quite — here is the solution.'}</strong>
          {!compact && <p>{puzzle.explanation}</p>}
          <button className="primary" onClick={() => onDone(finished)} autoFocus>Continue →</button>
        </div>
      )}
    </article>
  );
}

function GridBoard({ puzzle, locked, onSolved }: { puzzle: GridPuzzle; locked: boolean; onSolved: (ok: boolean) => void }) {
  const [cells, setCells] = useState<number[]>(puzzle.givens.slice());
  const [sel, setSel] = useState<number>(puzzle.givens.indexOf(0));
  const [revealed, setRevealed] = useState(false);
  const n = puzzle.size;
  const conflicts = useMemo(() => {
    const bad = new Set<number>();
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      if (!cells[i] || cells[i] !== cells[j]) continue;
      const ri = Math.floor(i / n), ci = i % n, rj = Math.floor(j / n), cj = j % n;
      const bi = Math.floor(ri / puzzle.boxRows) * (n / puzzle.boxCols) + Math.floor(ci / puzzle.boxCols);
      const bj = Math.floor(rj / puzzle.boxRows) * (n / puzzle.boxCols) + Math.floor(cj / puzzle.boxCols);
      if (ri === rj || ci === cj || bi === bj) { bad.add(i); bad.add(j); }
    }
    return bad;
  }, [cells, n, puzzle.boxCols, puzzle.boxRows]);

  const set = (v: number) => {
    if (locked || sel < 0 || puzzle.givens[sel]) return;
    const next = cells.slice();
    next[sel] = v;
    setCells(next);
    if (next.every((x) => x > 0)) onSolved(next.join() === puzzle.solution.join());
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = Number(e.key);
      if (k >= 1 && k <= n) set(k);
      if (e.key === 'Backspace' || e.key === '0') set(0);
      const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n };
      if (moves[e.key] !== undefined) setSel((s) => Math.min(n * n - 1, Math.max(0, s + moves[e.key])));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const shown = revealed ? puzzle.solution : cells;
  return (
    <div className="grid-wrap">
      <div className={`grid g${n}`} role="grid" aria-label={`${n} by ${n} number grid`}>
        {shown.map((v, i) => {
          const r = Math.floor(i / n), c = i % n;
          const cls = [
            'cell', puzzle.givens[i] ? 'given' : 'open', i === sel ? 'sel' : '', conflicts.has(i) && !revealed ? 'bad' : '',
            c % puzzle.boxCols === puzzle.boxCols - 1 && c !== n - 1 ? 'br' : '', r % puzzle.boxRows === puzzle.boxRows - 1 && r !== n - 1 ? 'bb' : '',
          ].join(' ');
          return (
            <button key={i} className={cls} role="gridcell" aria-label={`row ${r + 1} column ${c + 1}: ${v || 'empty'}`}
              onClick={() => setSel(i)} disabled={locked && !revealed}>{v || ''}</button>
          );
        })}
      </div>
      {!locked && (
        <div className="pad">
          {Array.from({ length: n }, (_, i) => i + 1).map((v) => <button key={v} onClick={() => set(v)}>{v}</button>)}
          <button onClick={() => set(0)} aria-label="clear cell">⌫</button>
          <button className="ghost small" onClick={() => { setRevealed(true); onSolved(false); }}>Give up</button>
        </div>
      )}
    </div>
  );
}

/* ---------------- pages ---------------- */
/* ---------------- printable book promo (Gumroad) ---------------- */
const shopLink = (url: string, where: string) => `${url}?utm_source=app&utm_medium=${where}&utm_campaign=brain_breaks`;
function BookPromo({ where }: { where: 'home' | 'daily_done' }) {
  return (
    <section className="card book-promo" aria-label="printable puzzle book">
      <div>
        <p className="eyebrow">{where === 'daily_done' ? 'Want more today?' : 'Take it offline'}</p>
        <h2>{where === 'daily_done' ? '10 more puzzles, free to print' : 'Love a pencil-and-paper puzzle?'}</h2>
        <p className="muted">Grab the free <b>10-puzzle sampler</b>, or the full <b>100 Brain Breaks</b> book: 100 brand-new puzzles, Easy to Hard, large print, with answers.</p>
      </div>
      <div className="row">
        <a className="primary btn" href={shopLink(CONFIG.samplerUrl, where)} target="_blank" rel="noopener" onClick={() => track('sampler_click', { where })}>Get the free sampler</a>
        <a className="ghost btn" href={shopLink(CONFIG.bookUrl, where)} target="_blank" rel="noopener" onClick={() => track('book_click', { where })}>The full book · $4.99</a>
      </div>
    </section>
  );
}

function Home({ state }: { state: State }) {
  const today = localDay();
  const rec = state.days[today];
  const { current, best } = computeStreak(state);
  const done = rec?.results.length ?? 0;
  return (
    <>
      <section className="hero card">
        <p className="eyebrow">Puzzle #{dayNumber(today)} · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1>Five small puzzles.<br />One sharper mind.</h1>
        <p className="lede">A fresh set every day — numbers, logic and a mini grid. About five minutes, no sign-up, no ads in the middle of your thinking.</p>
        <div className="row">
          <button className="primary big" onClick={() => go('daily')}>
            {rec?.complete ? 'See today’s results' : done ? `Continue (${done}/5)` : 'Play today’s five'}
          </button>
          <span className="muted">Today: <b>{difficultyFor(today)}</b></span>
        </div>
        {/android/i.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent) && (
          <a className="ghost btn app-dl" href={`${import.meta.env.BASE_URL}download/wonderfolio-puzzles.apk`} onClick={() => track('android_download')}>
            ⬇ Get the free Android app
          </a>
        )}
        <div className="stats-mini">
          <div><b>{current}</b><span>day streak</span></div>
          <div><b>{best}</b><span>best streak</span></div>
          <div><b>{Object.keys(state.achievements).length}/{ACHIEVEMENTS.length}</b><span>badges</span></div>
        </div>
      </section>
      <BookPromo where="home" />
      <section>
        <h2 className="section-title">Practise any time</h2>
        <div className="cat-grid">
          {CATEGORIES.map((c) => (
            <a key={c} className={`card cat tile-${c}`} href={`#/practice?c=${c}`}>
              <span className="cat-icon" aria-hidden>{CATEGORY_INFO[c].icon}</span>
              <b>{CATEGORY_INFO[c].name}</b>
              <span>{CATEGORY_INFO[c].blurb}</span>
            </a>
          ))}
          <a className="card cat accent" href="#/timed">
            <span className="cat-icon" aria-hidden>⏱</span>
            <b>60-Second Sprint</b>
            <span>How many can you solve in a minute?</span>
          </a>
        </div>
      </section>
    </>
  );
}

function Daily({ state, update, setToast }: { state: State; update: (fn: (s: State) => State) => void; setToast: (t: string) => void }) {
  const today = localDay();
  const set = useMemo(() => dailySet(today), [today]);
  const rec: DayRecord = state.days[today] ?? { day: today, results: [], complete: false };
  const idx = rec.results.length;
  useEffect(() => { if (idx === 0) track('daily_start'); }, [idx]);

  const record = (p: Puzzle, o: Outcome) => {
    const r: Result = { id: p.id, category: p.category, correct: o.correct, hint: o.hint, seconds: o.seconds, score: scoreFor(o.correct, o.hint, o.seconds, p.estSeconds) };
    update((s) => {
      const cur = s.days[today] ?? { day: today, results: [], complete: false };
      const results = [...cur.results, r];
      return { ...s, days: { ...s.days, [today]: { day: today, results, complete: results.length === set.length } } };
    });
    if (idx + 1 === set.length) { track('daily_complete'); naturalBreak('daily_complete'); }
  };

  if (rec.complete) {
    const total = rec.results.reduce((a, r) => a + r.score, 0);
    const share = async () => {
      const text = shareText(rec);
      try {
        if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); setToast('Result copied — paste it anywhere!'); }
        track('share');
      } catch { /* user cancelled */ }
    };
    return (
      <>
      <section className="card done">
        <p className="eyebrow">Puzzle #{dayNumber(today)} complete</p>
        <h1>{total} points</h1>
        <div className="emoji-row" aria-label="your results">{rec.results.map((r, i) => <span key={i} title={CATEGORY_INFO[r.category].name}>{r.correct ? (r.hint ? '🟨' : '🟩') : '⬜'}</span>)}</div>
        <ul className="recap">
          {rec.results.map((r) => <li key={r.id}><span>{CATEGORY_INFO[r.category].name}</span><span>{r.correct ? '✓' : '✗'} · {fmtTime(r.seconds)} · {r.score} pts</span></li>)}
        </ul>
        <div className="row center">
          <button className="primary" onClick={share}>Share result</button>
          <button className="ghost" onClick={() => go('practice')}>Keep practising</button>
        </div>
        <p className="muted small">Next set unlocks at midnight your time. Your streak: <b>{computeStreak(state).current}</b> day{computeStreak(state).current === 1 ? '' : 's'}.</p>
      </section>
      <BookPromo where="daily_done" />
      </>
    );
  }
  const p = set[idx];
  return (
    <>
      <p className="step-label">Puzzle {idx + 1} of {set.length}</p>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={set.length} aria-valuenow={idx} aria-label={`puzzle ${idx + 1} of ${set.length}`}>
        {set.map((_, i) => <span key={i} className={i < idx ? 'done' : i === idx ? 'now' : ''} />)}
      </div>
      <PuzzleView key={p.id} puzzle={p} onDone={(o) => record(p, o)} />
    </>
  );
}

function Practice({ update }: { update: (fn: (s: State) => State) => void }) {
  const params = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const [cat, setCat] = useState<Category>((params.get('c') as Category) || 'sequence');
  const [diff, setDiff] = useState<Difficulty>('easy');
  const recent = useRef<string[]>([]);
  const nextPuzzle = useCallback((c: Category, d: Difficulty) => {
    const pool = byCategory(c, d).filter((p) => !recent.current.includes(p.id));
    const p = pool[Math.floor(Math.random() * pool.length)] ?? byCategory(c, d)[0];
    recent.current = [p.id, ...recent.current].slice(0, 15);
    return p;
  }, []);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => nextPuzzle(cat, diff));
  const change = (c: Category, d: Difficulty) => { setCat(c); setDiff(d); setPuzzle(nextPuzzle(c, d)); };
  return (
    <>
      <div className="filters">
        <select aria-label="category" value={cat} onChange={(e) => change(e.target.value as Category, diff)}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_INFO[c].name}</option>)}
        </select>
        <div className="seg" role="radiogroup" aria-label="difficulty">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
            <button key={d} role="radio" aria-checked={d === diff} className={d === diff ? 'on' : ''} onClick={() => change(cat, d)}>{d}</button>
          ))}
        </div>
      </div>
      <PuzzleView key={puzzle.id} puzzle={puzzle} onDone={(o) => {
        update((s) => {
          const bc = s.practice.byCategory[cat] ?? { played: 0, correct: 0 };
          return { ...s, practice: { played: s.practice.played + 1, correct: s.practice.correct + (o.correct ? 1 : 0), byCategory: { ...s.practice.byCategory, [cat]: { played: bc.played + 1, correct: bc.correct + (o.correct ? 1 : 0) } } } };
        });
        setPuzzle(nextPuzzle(cat, diff));
      }} />
    </>
  );
}

function Timed({ state, update }: { state: State; update: (fn: (s: State) => State) => void }) {
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [left, setLeft] = useState(60);
  const [score, setScore] = useState(0);
  const pool = useMemo(() => BANK.filter((p) => (p.category === 'quickmath' || p.category === 'sequence') && p.difficulty !== 'hard'), []);
  const [p, setP] = useState<Puzzle>(pool[0]);
  const nextP = () => setP(pool[Math.floor(Math.random() * pool.length)]);
  useEffect(() => {
    if (phase !== 'run') return;
    const t = setInterval(() => setLeft((x) => {
      if (x <= 1) { clearInterval(t); setPhase('over'); return 0; }
      return x - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => {
    if (phase === 'over') { update((s) => ({ ...s, timedBest: Math.max(s.timedBest, score) })); track('timed_complete', { score }); }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  if (phase === 'ready') return (
    <section className="card center-text">
      <h1>60-Second Sprint</h1>
      <p className="lede">Quick chains and number trails. Answer as many as you can before the clock runs out. Best: <b>{state.timedBest}</b></p>
      <button className="primary big" onClick={() => { setScore(0); setLeft(60); nextP(); setPhase('run'); }}>Start</button>
    </section>
  );
  if (phase === 'over') return (
    <section className="card center-text">
      <h1>{score} solved</h1>
      <p className="lede">{score > state.timedBest - 1 && score > 0 ? 'A new personal best!' : `Your best is ${state.timedBest}.`}</p>
      <button className="primary" onClick={() => setPhase('ready')}>Try again</button>
    </section>
  );
  return (
    <>
      <div className="sprint-bar"><span>⏱ {left}s</span><span>✓ {score}</span></div>
      <SprintQuestion key={`${p.id}-${score}-${left > 0}`} puzzle={p} onAnswer={(ok) => { if (ok) setScore((s) => s + 1); nextP(); }} />
    </>
  );
}

function SprintQuestion({ puzzle, onAnswer }: { puzzle: Puzzle; onAnswer: (ok: boolean) => void }) {
  if (puzzle.kind !== 'choice') return null;
  return (
    <article className="card puzzle">
      <h2 className="question">{puzzle.question}</h2>
      {puzzle.lines && <ul className="lines">{puzzle.lines.map((l) => <li key={l}>{minus(l)}</li>)}</ul>}
      <div className="choices">{puzzle.choices.map((c) => <button key={c} className="choice" onClick={() => onAnswer(c === puzzle.answer)}>{c}</button>)}</div>
    </article>
  );
}

function Stats({ state }: { state: State }) {
  const days = Object.values(state.days).filter((d) => d.complete);
  const all = Object.values(state.days).flatMap((d) => d.results);
  const acc = (rs: Result[]) => (rs.length ? Math.round((100 * rs.filter((r) => r.correct).length) / rs.length) : 0);
  const { current, best } = computeStreak(state);
  const today = localDay();
  const last28 = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  return (
    <>
      <section className="card">
        <h1>Your progress</h1>
        <p className="muted small">Stored only in this browser on this device. Nothing is sent to us.</p>
        <div className="stats-mini wide">
          <div><b>{days.length}</b><span>daily sets</span></div>
          <div><b>{current}</b><span>current streak</span></div>
          <div><b>{best}</b><span>best streak</span></div>
          <div><b>{acc(all)}%</b><span>daily accuracy</span></div>
          <div><b>{state.practice.correct}</b><span>practice solved</span></div>
          <div><b>{state.timedBest}</b><span>sprint best</span></div>
        </div>
        <h3>Last 4 weeks</h3>
        <div className="heat" aria-label="calendar of played days">
          {last28.map((d) => <span key={d} title={d} className={state.days[d]?.complete ? 'on' : state.freezesUsed.includes(d) ? 'frz' : ''} />)}
        </div>
        <p className="muted small">🟩 played · 🧊 streak freeze (one free freeze every 7 days)</p>
        <h3>By category</h3>
        <table className="cat-table"><tbody>
          {CATEGORIES.map((c) => {
            const rs = all.filter((r) => r.category === c);
            const avg = rs.length ? Math.round(rs.reduce((a, r) => a + r.seconds, 0) / rs.length) : 0;
            return <tr key={c}><td>{CATEGORY_INFO[c].name}</td><td>{acc(rs)}%</td><td>{rs.length ? fmtTime(avg) : '–'}</td></tr>;
          })}
        </tbody></table>
      </section>
      <section className="card">
        <h2>Badges</h2>
        <div className="badges">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.id} className={`badge ${state.achievements[a.id] ? 'got' : ''}`}>
              <span aria-hidden>{state.achievements[a.id] ? '🏅' : '🔒'}</span><b>{a.name}</b><small>{a.desc}</small>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

type BIPEvent = Event & { prompt: () => Promise<void> };
function Settings({ state, update, installEvt }: { state: State; update: (fn: (s: State) => State) => void; installEvt: BIPEvent | null }) {
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'wonderfolio-puzzles-progress.json';
    a.click();
  };
  return (
    <section className="card settings">
      <h1>Settings</h1>
      <label>Theme
        <select value={state.settings.theme} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, theme: e.target.value as State['settings']['theme'] } }))}>
          <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </label>
      <label className="check"><input type="checkbox" checked={state.settings.reducedMotion} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, reducedMotion: e.target.checked } }))} /> Reduce animations</label>
      <label className="check"><input type="checkbox" checked={!!state.settings.analytics} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, analytics: e.target.checked } }))} /> Share anonymous usage stats (no cookies, no personal data)</label>
      <h2>Install</h2>
      {installEvt ? <button className="primary" onClick={() => installEvt.prompt()}>Add to home screen</button>
        : isIOS ? <p className="muted">On iPhone/iPad: tap the Share button in Safari, then “Add to Home Screen”.</p>
          : <p className="muted">Use your browser menu → “Install app” or “Add to home screen”. Once installed, puzzles work offline.</p>}
      {/android/i.test(navigator.userAgent) && !/; wv\)/.test(navigator.userAgent) && (
        <p><a className="primary btn" href={`${import.meta.env.BASE_URL}download/wonderfolio-puzzles.apk`}>Download the Android app (free)</a><br /><small className="muted">If your phone asks, allow installs from your browser. The app is free, has no ads and works offline.</small></p>
      )}
      <h2>Your data</h2>
      <div className="row">
        <button className="ghost" onClick={exportData}>Download my progress</button>
        <button className="ghost danger" onClick={() => { if (confirm('Erase all progress on this device? This cannot be undone.')) { localStorage.clear(); location.reload(); } }}>Erase progress</button>
      </div>
    </section>
  );
}

function Contact() {
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState('Idea');
  return (
    <section className="card">
      <h1>Contact & feedback</h1>
      <p>Found a puzzle that seems wrong? Have an idea for a new puzzle type? We read every message.</p>
      <label>Type
        <select value={kind} onChange={(e) => setKind(e.target.value)}><option>Idea</option><option>Puzzle problem</option><option>Bug</option><option>Other</option></select>
      </label>
      <label>Message<textarea rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Tell us what happened (include the puzzle number if it's about a puzzle)" /></label>
      <a className={`primary btn ${msg.trim() ? '' : 'disabled'}`} aria-disabled={!msg.trim()}
        href={msg.trim() ? `mailto:${CONFIG.feedbackEmail}?subject=${encodeURIComponent(`[${kind}] Mind Snack Puzzles`)}&body=${encodeURIComponent(`${msg}\n\n— Puzzle #${dayNumber(localDay())}, ${navigator.userAgent}`)}` : undefined}>
        Send via email
      </a>
      <p className="muted small">Opens your email app. We only use your email address to reply.</p>
    </section>
  );
}

function About() {
  return (
    <section className="card prose">
      <h1>About Mind Snack Puzzles</h1>
      <p>Mind Snack Puzzles is a calm daily brain break. Every day you get five short, original puzzles — a number trail, a mental-maths chain, a symbol equation, a logic deduction and a mini grid.</p>
      <h2>Why it’s different</h2>
      <ul>
        <li><b>Every puzzle is machine-checked.</b> Each one is re-solved by an independent checker before it’s published, so there is exactly one correct answer.</li>
        <li><b>Learn, don’t just guess.</b> Every answer comes with a short explanation.</li>
        <li><b>Fair to your time.</b> No sign-up, no ads in the middle of a puzzle, and a free streak freeze every week.</li>
        <li><b>Works offline.</b> Install it to your home screen and play on a plane.</li>
      </ul>
      <p>Same five puzzles for everyone each day — compare scores with friends without spoilers.</p>
    </section>
  );
}

function Privacy() {
  return (
    <section className="card prose">
      <h1>Privacy policy</h1>
      <p className="muted small">Last updated 3 December 2026 · Mind Snack Puzzles</p>
      <p><b>The short version:</b> you can play without an account and we don’t collect personal information. Your progress is stored in your own browser (localStorage) and never leaves your device unless you export it.</p>
      <h2>Optional analytics</h2>
      <p>If you switch on “Share anonymous usage stats”, we use a cookieless analytics service (Plausible Analytics) to count page views and game events (for example “daily set completed”). It does not use cookies, does not track you across sites and does not store your IP address.</p>
      <h2>Advertising</h2>
      <p>The free version may in future show ads from Google AdSense at natural breaks (for example after you finish the daily set) or when you choose to watch one for a hint. If ads are enabled, Google may use cookies or device identifiers to serve and measure ads; where the law requires it, we ask for your consent first. You can learn more at policies.google.com/technologies/ads.</p>
      <p>In the Android app, ads are served by Google AdMob: one full-screen ad after you finish the daily set, and an optional short video if you choose to watch one for a hint. Google may use your device's advertising ID to serve and measure ads. On first launch, players in regions that require it are asked for consent, and you can change this at any time in your phone's Google settings.</p>
      <h2>Contact</h2>
      <p>Email {CONFIG.feedbackEmail}. If you email us we use your address only to reply.</p>
      <h2>Children</h2>
      <p>The site is intended for a general audience and is not directed at children under 13.</p>
      <h2>Your rights</h2>
      <p>Because we hold no personal data on our servers, erasing your progress in Settings removes everything. For any request, email us.</p>
    </section>
  );
}

function Terms() {
  return (
    <section className="card prose">
      <h1>Terms of use</h1>
      <p className="muted small">Last updated 3 December 2026</p>
      <p>Mind Snack Puzzles is provided free for personal entertainment “as is”, without warranties. Puzzles, text and design are © Mind Snack Puzzles; you may share your results and screenshots, but please don’t copy the puzzle bank or republish puzzles commercially.</p>
      <p>Paid extras (such as printable puzzle books or an ad-free pass), if offered, are sold through the checkout provider shown at purchase and are subject to its terms and our refund policy stated on the product page.</p>
      <p>We may change or discontinue features. These terms are governed by the laws of India. Contact: {CONFIG.feedbackEmail}.</p>
    </section>
  );
}

/* ---------------- shell ---------------- */
export default function App() {
  const { state, update, toast, setToast } = useStore();
  const [route, setRoute] = useState<Route>(readRoute());
  const [hash, setHash] = useState(location.hash);
  const [installEvt, setInstallEvt] = useState<BIPEvent | null>(null);
  useEffect(() => {
    const onHash = () => { setRoute(readRoute()); setHash(location.hash); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    const onBIP = (e: Event) => { e.preventDefault(); setInstallEvt(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', onBIP);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('beforeinstallprompt', onBIP); };
  }, []);
  useEffect(() => {
    const t = state.settings.theme;
    const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.motion = state.settings.reducedMotion ? 'reduce' : '';
  }, [state.settings.theme, state.settings.reducedMotion]);
  useEffect(() => {
    if (state.settings.analytics) { enableAnalytics(); track('pageview_' + (route || 'home')); }
    if (state.settings.analytics !== null) enableAds(); // ads only after a consent choice; no-op until AdSense is configured
  }, [state.settings.analytics, route]);

  const page = (() => {
    switch (route) {
      case 'daily': return <Daily state={state} update={update} setToast={setToast} />;
      case 'practice': return <Practice key={hash} update={update} />;
      case 'timed': return <Timed state={state} update={update} />;
      case 'stats': return <Stats state={state} />;
      case 'settings': return <Settings state={state} update={update} installEvt={installEvt} />;
      case 'about': return <About />;
      case 'privacy': return <Privacy />;
      case 'terms': return <Terms />;
      case 'contact': return <Contact />;
      default: return <Home state={state} />;
    }
  })();

  const nav: [Route, string, JSX.Element][] = [['', 'Home', <IconHome />], ['daily', 'Daily', <IconStar />], ['practice', 'Practice', <IconPuzzle />], ['stats', 'Progress', <IconChart />], ['settings', 'Settings', <IconGear />]];
  return (
    <div className="app">
      <header className="top">
        <a href="#/" className="brand" aria-label="Mind Snack Puzzles home">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="34" height="34" />
          <span>Mind Snack <em>Puzzles</em></span>
        </a>
        <span className="streak" title="current streak"><IconFlame size={18} /> {computeStreak(state).current}</span>
      </header>
      <main>{page}</main>
      <footer className="foot">
        <a href="#/about">About</a><a href="#/contact">Feedback</a><a href="#/privacy">Privacy</a><a href="#/terms">Terms</a><a href="/puzzles/">Puzzle guides</a>
        <span>© 2026 Mind Snack Puzzles</span>
      </footer>
      <nav className="tabbar" aria-label="main">
        {nav.map(([r, label, icon]) => <a key={r} href={`#/${r}`} className={route === r ? 'on' : ''} aria-current={route === r ? 'page' : undefined}><span className="ico">{icon}</span>{label}</a>)}
      </nav>
      {state.settings.analytics === null && (
        <div className="consent" role="dialog" aria-label="privacy choices">
          <p>We’d like to count visits anonymously (no cookies, no personal data) to improve the puzzles. OK?</p>
          <div className="row">
            <button className="primary" onClick={() => update((s) => ({ ...s, settings: { ...s.settings, analytics: true } }))}>Allow</button>
            <button className="ghost" onClick={() => update((s) => ({ ...s, settings: { ...s.settings, analytics: false } }))}>No thanks</button>
            <a href="#/privacy">Details</a>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
