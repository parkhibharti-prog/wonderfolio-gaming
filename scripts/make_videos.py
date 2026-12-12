#!/usr/bin/env python3
"""Mind Snack Puzzles — YouTube video generator.

Renders, from the validated puzzle bank (src/data/puzzles.json):
  * Shorts  (1080x1920): hook + puzzle + countdown timer + answer reveal + end card
  * Workout (1920x1080): a long "brain workout" in rounds, with chapters

No voiceover: on-screen text, an animated timer bar, a countdown and
generated sound effects (all made here, so nothing licensed is used).
Every puzzle is used once across all videos (tracked in content/video-state.json).

Usage:
  python3 scripts/make_videos.py shorts  --count 7  --out /path/out
  python3 scripts/make_videos.py workout --minutes 60 --out /path/out
"""
import argparse, json, os, re, random, subprocess, sys, wave, struct, math, textwrap, datetime
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANK = json.load(open(os.path.join(ROOT, 'src/data/puzzles.json')))
STATE_FILE = os.path.join(ROOT, 'content/video-state.json')
SITE = 'https://wonderfolio-puzzles.onrender.com'
CHANNEL = 'Mind Snack Puzzles'

# 'Snack' theme: deep navy + electric yellow, bright colour per game (high-contrast, like top puzzle apps)
GREEN, GREEN2, GOLD, GOLD2, IVORY, INK = '#141A46', '#1F2766', '#FFD23F', '#FFD23F', '#FFFFFF', '#141A46'
OK, BAD = '#16A34A', '#DC2626'
CATCOL = {'sequence': '#3B82F6', 'quickmath': '#F97316', 'symbols': '#A855F7', 'whoswho': '#EC4899', 'minigrid': '#22C55E'}
F_HEAD = '/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/ArchivoBlack-Regular.ttf'
F_BODY = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
for f in (F_HEAD, F_BODY, F_REG):
    if not os.path.exists(f):
        sys.exit(f'missing font {f}')

CAT = {
    'sequence': ('NUMBER TRAIL', 'What comes next?'),
    'quickmath': ('QUICK CHAIN', 'Mental maths chain'),
    'symbols': ('SYMBOL SCALES', 'Crack the symbols'),
    'whoswho': ("WHO'S WHO", 'Logic deduction'),
    'minigrid': ('MINI GRID', 'Mini sudoku'),
}
NICE = {'sequence': 'Number Trail', 'quickmath': 'Quick Chain', 'symbols': 'Symbol Scales', 'whoswho': "Who's Who", 'minigrid': 'Mini Grid'}
HOOKS = [
    'Can you solve this in {t} seconds?',
    'Quick brain snack — {t} seconds. Go!',
    'Comment your answer before the timer ends',
    'Easy… or is it? You have {t} seconds',
    'Your {t}-second brain warm-up',
    'Pause if you need to. Then check the answer!',
    'Solve it before the bar runs out',
    'One minute brain break. Ready?',
]
FPS = 30


def font(path, size):
    return ImageFont.truetype(path, size)


def load_state():
    if os.path.exists(STATE_FILE):
        return json.load(open(STATE_FILE))
    return {'used': [], 'shorts': 0, 'workouts': 0}


def save_state(s):
    os.makedirs(os.path.dirname(STATE_FILE), exist_ok=True)
    json.dump(s, open(STATE_FILE, 'w'), indent=1)


def wrap(draw, text, fnt, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=fnt) <= width:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def text_block(draw, x, y, text, fnt, width, fill, gap=1.25, align='left'):
    for ln in wrap(draw, text, fnt, width):
        w = draw.textlength(ln, font=fnt)
        xx = x + (width - w) / 2 if align == 'center' else x
        draw.text((xx, y), ln, font=fnt, fill=fill)
        y += fnt.size * gap
    return y


def tiles(d, W, H, s, col):
    """Faint block tiles around the edges (Block-Blast style), tinted with the game colour."""
    def mix(c, a):
        c = c.lstrip('#'); bg = GREEN.lstrip('#')
        return '#' + ''.join(f"{int(int(bg[i:i+2],16)*(1-a)+int(c[i:i+2],16)*a):02X}" for i in (0, 2, 4))
    t = int(70 * s)
    spots = [(0.02, 0.86), (0.08, 0.92), (0.90, 0.80), (0.84, 0.88), (0.93, 0.02), (0.88, 0.06)] if H > W else \
            [(0.005, 0.90), (0.03, 0.80), (0.95, 0.88), (0.97, 0.78)]
    for i, (fx, fy) in enumerate(spots):
        x, y = int(fx * W), int(fy * H)
        d.rounded_rectangle([x, y, x + t, y + t], radius=int(14 * s), fill=mix(col, 0.30 if i % 2 else 0.18))


def cookie(draw, cx, cy, r):
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOLD)
    for dx, dy, rr in ((0.75, -0.62, 0.32), (0.98, -0.25, 0.26)):
        draw.ellipse([cx + dx * r - rr * r, cy + dy * r - rr * r, cx + dx * r + rr * r, cy + dy * r + rr * r], fill=GREEN)
    f = font(F_HEAD, int(r * 1.15))
    w = draw.textlength('?', font=f)
    draw.text((cx - w / 2 - r * 0.05, cy - r * 0.78), '?', font=f, fill=GREEN)


def grid_draw(draw, p, x, y, cell, show_solution):
    n, br, bc = p['size'], p['boxRows'], p['boxCols']
    f = font(F_HEAD, int(cell * 0.55))
    for i in range(n * n):
        r, c = divmod(i, n)
        x0, y0 = x + c * cell, y + r * cell
        given = p['givens'][i]
        draw.rectangle([x0, y0, x0 + cell, y0 + cell], fill='#EEF0FA' if given else '#FFFFFF', outline='#9AA89E', width=2)
        v = given or (p['solution'][i] if show_solution else 0)
        if v:
            s = str(v)
            w = draw.textlength(s, font=f)
            draw.text((x0 + (cell - w) / 2, y0 + cell * 0.16), s, font=f, fill=INK if given else '#2563EB')
    for k in range(0, n + 1):
        wdt = 7 if k % br == 0 else 0
        if wdt:
            draw.line([x, y + k * cell, x + n * cell, y + k * cell], fill=INK, width=wdt)
        wdt = 7 if k % bc == 0 else 0
        if wdt:
            draw.line([x + k * cell, y, x + k * cell, y + n * cell], fill=INK, width=wdt)


def _content(d, p, cx, cy, cwid, s, reveal, vertical):
    """Draw the card content starting at (cx, cy); return the y where it ends."""
    qf = font(F_BODY, int((50 if vertical else 46) * s))
    cy = text_block(d, cx, cy, p['question'], qf, cwid, INK, 1.25) + 18 * s
    if p['kind'] == 'grid':
        cell = int(min(cwid * 0.8, (560 if vertical else 520) * s) / p['size'])
        gx = cx + (cwid - cell * p['size']) / 2
        grid_draw(d, p, gx, cy + 10 * s, cell, reveal)
        cy += cell * p['size'] + 40 * s
    else:
        lf = font(F_BODY, int((46 if vertical else 44) * s))
        for ln in p.get('lines', []) or []:
            lines = wrap(d, ln.replace(' - ', ' − '), lf, cwid - 48 * s)
            hh = lf.size * (1.25 * len(lines) + 0.55)
            d.rounded_rectangle([cx, cy, cx + cwid, cy + hh], radius=int(18 * s), fill='#EEF0FA')
            text_block(d, cx + 24 * s, cy + lf.size * 0.28, ln.replace(' - ', ' − '), lf, cwid - 48 * s, INK)
            cy += hh + lf.size * 0.25
        cy += 12 * s
        ch = p['choices']
        chw = (cwid - 24 * s) / 2
        chh = (104 if vertical else 92) * s
        cf = font(F_HEAD, int((48 if vertical else 44) * s))
        for i, c in enumerate(ch):
            r, col = divmod(i, 2)
            x0, y0 = cx + col * (chw + 24 * s), cy + r * (chh + 20 * s)
            right = reveal and c == p['answer']
            fill = OK if right else ('#FFFFFF' if not reveal else '#F1F2F8')
            outline = OK if right else '#C9CEEA'
            d.rounded_rectangle([x0, y0, x0 + chw, y0 + chh], radius=int(22 * s), fill=fill, outline=outline, width=4)
            lab = f'{"ABCD"[i]}  {c}'
            w = d.textlength(lab, font=cf)
            d.text((x0 + (chw - w) / 2, y0 + (chh - cf.size * 1.25) / 2), lab, font=cf,
                   fill='#FFFFFF' if right else (INK if not reveal else '#A3A8C3'))
        cy += 2 * (chh + 20 * s) + 10 * s
    if reveal:
        ef = font(F_REG, int((40 if vertical else 34) * s))
        ans = f'Answer: {p["answer"]}' if p['kind'] == 'choice' else 'Solved!'
        d.text((cx, cy), ans, font=font(F_HEAD, int(48 * s)), fill=OK)
        cy += 72 * s
        cy = text_block(d, cx, cy, short_expl(p), ef, cwid, '#3B4166', 1.3)
    return cy


def short_expl(p):
    e = p['explanation'].replace(' - ', ' − ')
    if p['category'] == 'whoswho':
        m = re.search(r'So ([^.]*)\.\s*$', e)
        e = ('Cross out what each clue rules out — only one arrangement is left. ' + (m.group(0) if m else ''))
    if p['kind'] == 'grid':
        e = 'Every row, column and box holds 1–4 exactly once. Start with the gaps that have only one possible number.'
    return e


def puzzle_card(p, W, H, box, reveal, header):
    """Draw one puzzle frame (question or reveal); content auto-fits and centres inside box=(x,y,w,h)."""
    bx, by, bw, bh = box
    vertical = H > W
    base = (W / 1080) * 1.3 if vertical else (W / 1920) * 1.4
    k = 1.0
    while True:
        s = base * k
        img = Image.new('RGB', (W, H), GREEN)
        d = ImageDraw.Draw(img)
        hs = W / 1080 if vertical else W / 1920
        tiles(d, W, H, hs, CATCOL[p['category']])
        # header: logo + name on one line, category chip on the next (vertical) / right (wide)
        cookie(d, bx + int(40 * hs), by + int(40 * hs), int(36 * hs))
        d.text((bx + int(92 * hs), by + int(10 * hs)), CHANNEL, font=font(F_HEAD, int(44 * hs)), fill=IVORY)
        tag, sub = CAT[p['category']]
        chip = f'{tag}  ·  {p["difficulty"].upper()}'
        fc = font(F_BODY, int(28 * hs))
        cw = d.textlength(chip, font=fc) + 40 * hs
        chx, chy = (bx, by + int(96 * hs)) if vertical else (bx + bw - cw, by + int(14 * hs))
        d.rounded_rectangle([chx, chy, chx + cw, chy + int(52 * hs)], radius=int(26 * hs), fill=CATCOL[p['category']])
        d.text((chx + 20 * hs, chy + 10 * hs), chip, font=fc, fill='#FFFFFF')
        y = by + int((180 if vertical else 100) * hs)
        if header:
            y = text_block(d, bx, y, header, font(F_HEAD, int(60 * hs)), bw, GOLD2, 1.2, 'center') + 24 * hs
        pad = int(44 * s)
        # measure on scratch
        scratch = ImageDraw.Draw(Image.new('RGB', (W, H * 2)))
        end = _content(scratch, p, bx + pad, 0, bw - 2 * pad, s, reveal, vertical)
        ch_h = end + 2 * pad
        avail = by + bh - y
        if ch_h <= avail or k < 0.55:
            top = y + max(0, (avail - ch_h) / 2)
            hgt = ch_h
            d.rounded_rectangle([bx, top, bx + bw, top + hgt], radius=int(36 * hs), fill=IVORY)
            _content(d, p, bx + pad, top + pad, bw - 2 * pad, s, reveal, vertical)
            return img
        k *= 0.93


def end_card(W, H, line2):
    img = Image.new('RGB', (W, H), GREEN)
    d = ImageDraw.Draw(img)
    s = W / 1080 if H > W else W / 1920
    cookie(d, W // 2, int(H * 0.30), int(150 * s))
    y = int(H * 0.30 + 200 * s)
    y = text_block(d, 60 * s, y, 'Did you get it?', font(F_HEAD, int(84 * s)), W - 120 * s, IVORY, 1.2, 'center')
    y = text_block(d, 60 * s, y + 10 * s, 'Comment your time below 👇'.replace(' 👇', ''), font(F_BODY, int(48 * s)), W - 120 * s, GOLD2, 1.3, 'center')
    text_block(d, 60 * s, y + 40 * s, line2, font(F_BODY, int(40 * s)), W - 120 * s, IVORY, 1.35, 'center')
    return img


def title_card(W, H, big, small):
    img = Image.new('RGB', (W, H), GREEN)
    d = ImageDraw.Draw(img)
    s = W / 1920
    cookie(d, W // 2, int(H * 0.30), int(120 * s))
    y = text_block(d, 100 * s, int(H * 0.48), big, font(F_HEAD, int(96 * s)), W - 200 * s, IVORY, 1.15, 'center')
    text_block(d, 100 * s, y + 20 * s, small, font(F_BODY, int(46 * s)), W - 200 * s, GOLD2, 1.3, 'center')
    return img


# ---------------- audio ----------------
SR = 44100


def tone(freq, dur, vol=0.25, decay=18.0):
    n = int(SR * dur)
    return [vol * math.sin(2 * math.pi * freq * i / SR) * math.exp(-decay * i / SR) for i in range(n)]


def write_wav(path, samples):
    with wave.open(path, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 32000)) for x in samples))


def segment_audio(total, t0, tlen):
    """Silence, a soft tick each second of the countdown (last 3 higher), chime at reveal."""
    buf = [0.0] * int(SR * total)

    def add(at, snd):
        i0 = int(at * SR)
        for k, v in enumerate(snd):
            if i0 + k < len(buf):
                buf[i0 + k] += v
    for k in range(tlen):
        left = tlen - k
        add(t0 + k, tone(1500 if left <= 3 else 900, 0.06, 0.12 if left > 3 else 0.18, 60))
    add(t0 + tlen, tone(784, 0.5, 0.22, 6))
    add(t0 + tlen + 0.12, tone(1175, 0.7, 0.18, 5))
    return buf


# ---------------- video assembly ----------------

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit('ffmpeg failed:\n' + r.stderr[-1500:])


def make_segment(out, q_img, r_img, q_secs, r_secs, timer_box, tmp, pre=0.0, vertical=True):
    """q_img shown for q_secs with a draining timer bar + countdown, then r_img for r_secs."""
    qp, rp, ap = f'{tmp}_q.png', f'{tmp}_r.png', f'{tmp}.wav'
    q_img = q_img.copy(); r_img.save(rp)
    total = q_secs + r_secs
    write_wav(ap, segment_audio(total, pre, int(q_secs - pre)))
    x, y, w, h = timer_box
    tl = q_secs - pre
    # gold bar drawn on the still; a background-coloured mask slides in from the right (overlay x is per-frame)
    d = ImageDraw.Draw(q_img)
    d.rounded_rectangle([x, y, x + w, y + h], radius=h // 2, fill=GOLD)
    q_img.save(qp)
    fs = int(h * 1.6)
    mx = f"{x}+{w}*(1-min(1,max(0,(t-{pre})/{tl})))"
    flt = (f"[0:v][3:v]overlay=x='{mx}':y={y - 2}:eval=frame:shortest=1,"
           f"drawtext=fontfile={F_HEAD}:text='%{{eif\\:max(0\\,ceil({tl}-max(0\\,t-{pre})))\\:d}}':"
           f"fontsize={fs}:fontcolor=0xFBF7EE:x={x}+{w}/2-tw/2:y={y}-{fs}-{int(h*0.6)},format=yuv420p[a];"
           f"[1:v]format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]")
    run(['ffmpeg', '-y', '-loglevel', 'error',
         '-loop', '1', '-t', str(q_secs), '-framerate', str(FPS), '-i', qp,
         '-loop', '1', '-t', str(r_secs), '-framerate', str(FPS), '-i', rp,
         '-i', ap,
         '-f', 'lavfi', '-i', f'color=c=0x141A46:s={w + 20}x{h + 4}:r={FPS}',
         '-filter_complex', flt,
         '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20',
         '-r', str(FPS), '-c:a', 'aac', '-b:a', '128k', '-shortest', out])


def still_segment(out, img, secs, tmp):
    p = f'{tmp}_s.png'; img.save(p)
    a = f'{tmp}_s.wav'; write_wav(a, tone(523, 0.6, 0.15, 5) + [0.0] * int(SR * (secs - 0.6)))
    run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-t', str(secs), '-framerate', str(FPS), '-i', p, '-i', a,
         '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20',
         '-r', str(FPS), '-c:a', 'aac', '-b:a', '128k', '-shortest', out])


def concat(parts, out, tmpdir):
    lst = os.path.join(tmpdir, 'list.txt')
    with open(lst, 'w') as f:
        for p in parts:
            f.write(f"file '{os.path.abspath(p)}'\n")
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', out])


def pick(state, cats, diffs, n, rng):
    pool = [p for p in BANK if p['id'] not in state['used'] and p['category'] in cats and p['difficulty'] in diffs
            and p.get('validation') == 'passed']
    rng.shuffle(pool)
    return pool[:n]


def short_q_secs(p):
    return 15 if (p['category'] in ('whoswho', 'minigrid') or p['difficulty'] == 'hard') else 10


# ---------------- products ----------------

def make_shorts(count, outdir, start_date):
    state = load_state()
    rng = random.Random(f"shorts-{state['shorts']}")
    order = ['sequence', 'symbols', 'quickmath', 'minigrid', 'sequence', 'whoswho', 'symbols']
    meta = []
    W, H = 1080, 1920
    box = (70, 150, 900, 1250)          # clear of Shorts UI: bottom ~25% and right-edge buttons
    tmp = os.path.join(outdir, 'tmp'); os.makedirs(tmp, exist_ok=True)
    for i in range(count):
        cat = order[(state['shorts'] + i) % len(order)]
        diffs = ['easy', 'medium'] if cat != 'whoswho' else ['easy']
        p = pick(state, [cat], diffs, 1, rng)[0]
        state['used'].append(p['id'])
        n = state['shorts'] + i + 1
        t = short_q_secs(p)
        hook = HOOKS[(n - 1) % len(HOOKS)].format(t=t)
        q = puzzle_card(p, W, H, box, False, hook)
        r = puzzle_card(p, W, H, box, True, 'Here’s the answer')
        seg = os.path.join(tmp, f's{n}.mp4')
        make_segment(seg, q, r, t + 1.5, 6.5, (110, 1500, 820, 34), os.path.join(tmp, f's{n}'), pre=1.5)
        endp = os.path.join(tmp, f'e{n}.mp4')
        still_segment(endp, end_card(W, H, 'Play 5 free brain games every day — link in the description'), 2.5, os.path.join(tmp, f'e{n}'))
        out = os.path.join(outdir, f'short-{n:03d}-{p["id"]}.mp4')
        concat([seg, endp], out, tmp)
        q.save(os.path.join(outdir, f'short-{n:03d}-cover.png'))
        tag, sub = CAT[p['category']]
        date = (start_date + datetime.timedelta(days=i)).isoformat()
        title = f'{hook} 🧠 {sub} #{n}'[:95]
        art = 'an' if p['difficulty'] == 'easy' else 'a'
        desc = (f"{sub} — {art} {p['difficulty']} {NICE[p['category']]} puzzle. Pause, solve, then comment your answer!\n\n"
                f"▶ Play 5 free brain games every day (no sign-up): {SITE}\n\n"
                f"#brainteaser #puzzle #shorts #mathpuzzle #logicpuzzle #brainteasers\n\n"
                f"New puzzle Short every day + a long brain workout every week. Subscribe for your daily mind snack.")
        meta.append({'file': os.path.basename(out), 'cover': f'short-{n:03d}-cover.png', 'title': title,
                     'description': desc, 'publish_date': date, 'puzzle': p['id']})
    state['shorts'] += count
    save_state(state)
    json.dump(meta, open(os.path.join(outdir, 'shorts.json'), 'w'), indent=1, ensure_ascii=False)
    return meta


def make_workout(minutes, outdir):
    state = load_state()
    n = state['workouts'] + 1
    rng = random.Random(f'workout-{n}')
    W, H = 1920, 1080
    box = (120, 70, 1680, 880)
    tmp = os.path.join(outdir, f'tmpw{n}'); os.makedirs(tmp, exist_ok=True)
    rounds = [('sequence', 'Round 1 · Number Trails'), ('quickmath', 'Round 2 · Quick Chains'),
              ('symbols', 'Round 3 · Symbol Scales'), ('minigrid', 'Round 4 · Mini Grids'),
              ('whoswho', "Round 5 · Who's Who")]
    qsecs = {'sequence': 20, 'quickmath': 22, 'symbols': 30, 'minigrid': 40, 'whoswho': 45}
    rsecs = {'sequence': 8, 'quickmath': 10, 'symbols': 10, 'minigrid': 10, 'whoswho': 12}
    target = minutes * 60
    # puzzles per round so the total lands just over the target
    per = {c: 0 for c, _ in rounds}
    total = 8 + 6 * len(rounds) + 8
    k = 0
    while total < target:
        c = rounds[k % len(rounds)][0]
        per[c] += 1
        total += qsecs[c] + rsecs[c]
        k += 1
    parts, chapters, t = [], [], 0.0
    intro = os.path.join(tmp, 'intro.mp4')
    still_segment(intro, title_card(W, H, f'{minutes}-Minute Brain Workout #{n}',
                                    f'{sum(per.values())} puzzles in 5 rounds · easy → hard · pause anytime'), 8, os.path.join(tmp, 'intro'))
    parts.append(intro); chapters.append((0, 'Start')); t += 8
    idx = 0
    for c, label in rounds:
        ps = pick(state, [c], ['easy'], per[c] // 3 + 1, rng)
        ps += pick(state, [c], ['medium'], per[c] - len(ps), rng)
        ps += pick(state, [c], ['hard'], per[c] - len(ps), rng)
        ps = ps[:per[c]]
        order = {'easy': 0, 'medium': 1, 'hard': 2}
        ps.sort(key=lambda p: order[p['difficulty']])
        rc = os.path.join(tmp, f'round-{c}.mp4')
        still_segment(rc, title_card(W, H, label, f'{len(ps)} puzzles · {CAT[c][1]}'), 6, os.path.join(tmp, f'r{c}'))
        parts.append(rc); chapters.append((t, label)); t += 6
        for p in ps:
            idx += 1
            state['used'].append(p['id'])
            q = puzzle_card(p, W, H, box, False, None)
            r = puzzle_card(p, W, H, box, True, None)
            seg = os.path.join(tmp, f'p{idx:03d}.mp4')
            make_segment(seg, q, r, qsecs[c], rsecs[c], (660, 1020, 600, 26), os.path.join(tmp, f'p{idx}'), pre=0)
            parts.append(seg); t += qsecs[c] + rsecs[c]
    outro = os.path.join(tmp, 'outro.mp4')
    still_segment(outro, title_card(W, H, 'Workout complete! How many did you get?',
                                    'Comment your score · Play 5 free puzzles daily — link in the description'), 8, os.path.join(tmp, 'outro'))
    parts.append(outro); t += 8
    out = os.path.join(outdir, f'workout-{n:02d}.mp4')
    concat(parts, out, tmp)
    # thumbnail
    th = Image.new('RGB', (1280, 720), GREEN); d = ImageDraw.Draw(th)
    cookie(d, 1050, 250, 160)
    d.text((70, 90), f'{minutes} MIN', font=font(F_HEAD, 160), fill=GOLD2)
    d.text((70, 290), 'BRAIN', font=font(F_HEAD, 130), fill=IVORY)
    d.text((70, 440), 'WORKOUT', font=font(F_HEAD, 130), fill=IVORY)
    lab = f'{sum(per.values())} PUZZLES  ·  WITH ANSWERS'
    fl = font(F_HEAD, 40); lw = d.textlength(lab, font=fl)
    d.rounded_rectangle([70, 610, 70 + lw + 60, 680], radius=34, fill=GOLD)
    d.text((100, 620), lab, font=fl, fill=GREEN)
    th.save(os.path.join(outdir, f'workout-{n:02d}-thumb.png'))

    def ts(sec):
        sec = int(sec); h, m, s = sec // 3600, sec % 3600 // 60, sec % 60
        return f'{h}:{m:02d}:{s:02d}' if h else f'{m}:{s:02d}'
    chap = '\n'.join(f'{ts(a)} {b}' for a, b in chapters)
    real_min = int(t // 60)
    meta = {'file': os.path.basename(out), 'thumb': f'workout-{n:02d}-thumb.png',
            'title': f'{real_min}-Minute Brain Workout #{n} — {sum(per.values())} Puzzles (Numbers, Logic & Mini Sudoku)',
            'description': (f"A {real_min}-minute brain workout with {sum(per.values())} original puzzles in 5 rounds, from easy to hard. "
                            f"Each puzzle has a timer, then the answer and a short explanation. Pause whenever you like and keep score!\n\n"
                            f"▶ Play 5 free brain games every day (no sign-up): {SITE}\n\n{chap}\n\n"
                            f"#brainteasers #puzzles #brainworkout #logicpuzzles #mathpuzzles\n\n"
                            f"New puzzle Short every day + a long workout every week — subscribe for your daily mind snack."),
            'seconds': round(t)}
    state['workouts'] = n
    save_state(state)
    json.dump(meta, open(os.path.join(outdir, f'workout-{n:02d}.json'), 'w'), indent=1, ensure_ascii=False)
    return meta


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('kind', choices=['shorts', 'workout', 'preview'])
    ap.add_argument('--count', type=int, default=7)
    ap.add_argument('--minutes', type=int, default=60)
    ap.add_argument('--start', default=datetime.date.today().isoformat())
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    if a.kind == 'preview':
        cats = ['sequence', 'quickmath', 'symbols', 'whoswho', 'minigrid']
        for c in cats:
            p = next(x for x in BANK if x['category'] == c and x['difficulty'] == 'medium')
            puzzle_card(p, 1080, 1920, (70, 150, 900, 1250), False, 'Can you solve this in 10 seconds?').save(f'{a.out}/pv-{c}-q.png')
            puzzle_card(p, 1080, 1920, (70, 150, 900, 1250), True, 'Here’s the answer').save(f'{a.out}/pv-{c}-r.png')
            puzzle_card(p, 1920, 1080, (120, 70, 1680, 880), False, None).save(f'{a.out}/pv-{c}-wide.png')
        end_card(1080, 1920, 'Play 5 free brain games every day — link in the description').save(f'{a.out}/pv-end.png')
    elif a.kind == 'shorts':
        print(json.dumps(make_shorts(a.count, a.out, datetime.date.fromisoformat(a.start)), indent=1, ensure_ascii=False))
    else:
        print(json.dumps(make_workout(a.minutes, a.out), indent=1, ensure_ascii=False))
