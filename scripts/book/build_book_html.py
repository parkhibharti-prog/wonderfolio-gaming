"""Render Mind Snack Puzzles book/sampler JSON into print HTML (US Letter).
usage: python3 -I build_book_html.py <sets.json> <out.html> <fontdir> <mode: book|sampler> <book_url>
"""
import html, json, re, sys

src, out, fontdir, mode, book_url = sys.argv[1:6]
sets = json.load(open(src, encoding='utf-8'))
E = html.escape
N = len(sets) * 5

CAT = {
    'sequence': ('Number Trail', '#3b82f6', '#e8f0fe'),
    'quickmath': ('Quick Chain', '#f97316', '#fff0e3'),
    'symbols': ('Symbol Scales', '#a855f7', '#f4eafe'),
    'whoswho': ("Who's Who", '#ec4899', '#fde8f3'),
    'minigrid': ('Mini Grid', '#16a34a', '#e3f7ea'),
}
DIFF = {'easy': 'Easy', 'medium': 'Medium', 'hard': 'Hard'}

def fix(s):
    return s.replace(' - ', ' − ').replace('then -', 'then −')

def chip(cat, num):
    name, col, _ = CAT[cat]
    return f'<div class="chip" style="--c:{col}"><span class="num">{num}</span>{E(name)}</div>'

def answer_box(label='Answer'):
    return f'<div class="ans"><span>{label}</span><i></i></div>'

def seq(p, num):
    nums = re.findall(r'-?\d+', p['question'])
    cells = ''.join(f'<b>{n}</b>' for n in nums) + '<b class="q">?</b>'
    return (f'<section class="pz" style="--c:{CAT["sequence"][1]};--t:{CAT["sequence"][2]}">{chip("sequence", num)}'
            f'<p class="prompt">What comes next in the trail?</p><div class="trail">{cells}</div>{answer_box()}</section>')

def chain(p, num):
    steps = [fix(l) for l in p['lines']]
    start = re.sub(r'^Start with\s*', '', steps[0])
    ops = [re.sub(r'^then\s*', '', s) for s in steps[1:]]
    pills = f'<b class="start">{E(start)}</b>' + ''.join(f'<em>→</em><b>{E(o)}</b>' for o in ops) + '<em>→</em><b class="q">?</b>'
    return (f'<section class="pz" style="--c:{CAT["quickmath"][1]};--t:{CAT["quickmath"][2]}">{chip("quickmath", num)}'
            f'<p class="prompt">Work it out in your head — no pencil until the end. Where does the chain finish?</p>'
            f'<div class="chain">{pills}</div>{answer_box()}</section>')

def sym(p, num):
    eqs = ''.join(f'<div class="eq">{E(fix(l))}</div>' for l in p['lines'])
    q = fix(p['question'])
    return (f'<section class="pz" style="--c:{CAT["symbols"][1]};--t:{CAT["symbols"][2]}">{chip("symbols", num)}'
            f'<p class="prompt">Each symbol stands for a whole number. Crack the code, then answer: <strong>{E(q)}</strong></p>'
            f'<div class="eqs">{eqs}</div>{answer_box()}</section>')

def who(p, num):
    m = re.match(r'Each person has a different (\w+) \(([^)]*)\)\. (.*)', p['question'])
    thing, opts, ask = m.group(1), [o.strip() for o in m.group(2).split(',')], m.group(3)
    names = p['choices']
    clues = ''.join(f'<li>{E(c)}</li>' for c in p['lines'])
    head = ''.join(f'<th>{E(o)}</th>' for o in opts)
    rows = ''.join(f'<tr><th>{E(n)}</th>' + '<td></td>' * len(opts) + '</tr>' for n in names)
    return (f'<section class="pz who" style="--c:{CAT["whoswho"][1]};--t:{CAT["whoswho"][2]}">{chip("whoswho", num)}'
            f'<p class="prompt">{E(", ".join(names[:-1]))} and {E(names[-1])} each have a different {E(thing)}. '
            f'Use the clues to work out who has what. <strong>{E(ask)}</strong></p>'
            f'<div class="whobody"><ol class="clues">{clues}</ol>'
            f'<table class="grid-solve"><thead><tr><th></th>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
            f'<p class="tip">Tip: put ✗ where a clue rules something out and ✓ when only one option is left.</p>{answer_box()}</section>')

def grid_html(vals, size, br, bc, cls='mg', solved=None):
    cells = []
    for i, v in enumerate(vals):
        r, c = divmod(i, size)
        k = []
        if c % bc == bc - 1 and c != size - 1: k.append('br')
        if r % br == br - 1 and r != size - 1: k.append('bb')
        txt = str(v) if v else ''
        if solved is not None and not v:
            txt, k = str(solved[i]), k + ['fill']
        cells.append(f'<div class="{" ".join(k)}">{txt}</div>')
    return f'<div class="{cls} s{size}" style="--n:{size}">{"".join(cells)}</div>'

def grid(p, num):
    n = p['size']
    return (f'<section class="pz gridpz" style="--c:{CAT["minigrid"][1]};--t:{CAT["minigrid"][2]}">{chip("minigrid", num)}'
            f'<p class="prompt">Fill every empty square with a number from 1 to {n}. Each row, each column and each bold '
            f'{p["boxRows"]}×{p["boxCols"]} box must use every number exactly once.</p>'
            f'{grid_html(p["givens"], n, p["boxRows"], p["boxCols"])}</section>')

def set_pages(s):
    p = {q['category']: q for q in s['puzzles']}
    base = (s['set'] - 1) * 5
    d = DIFF[s['difficulty']]
    head = (f'<header class="sethead"><div><p class="eyebrow">Brain Break {s["set"]:02d} of {len(sets):02d}</p>'
            f'<h2>{d} set</h2></div><div class="meta"><span>Date ________</span><span>Time ______</span><span>Score ___ / 5</span></div></header>')
    a = (f'<div class="page set">{head}{seq(p["sequence"], base + 1)}{chain(p["quickmath"], base + 2)}'
         f'{sym(p["symbols"], base + 3)}{footer()}</div>')
    b = (f'<div class="page set">{who(p["whoswho"], base + 4)}{grid(p["minigrid"], base + 5)}{footer()}</div>')
    return a + b

def footer():
    return '<footer class="pf"><span>Mind Snack Puzzles</span><span class="pn"></span></footer>'

def answers():
    blocks = []
    for s in sets:
        base = (s['set'] - 1) * 5
        rows = []
        for i, q in enumerate(s['puzzles']):
            name, col, tint = CAT[q['category']]
            if q['category'] == 'minigrid':
                ans = grid_html(q['givens'], q['size'], q['boxRows'], q['boxCols'], 'mg mini', q['solution'])
                expl = 'Squares in green are the ones you filled in.'
            else:
                ans = f'<strong class="big">{E(q["answer"])}</strong>'
                expl = E(fix(q['explanation']))
            rows.append(f'<div class="arow" style="--c:{col};--t:{tint}"><span class="anum">{base + i + 1}</span>'
                        f'<div class="aname">{E(name)}</div><div class="aval">{ans}</div><div class="aexp">{expl}</div></div>')
        blocks.append(f'<div class="ablock"><h3>Brain Break {s["set"]:02d} <small>{DIFF[s["difficulty"]]}</small></h3>{"".join(rows)}</div>')
    return blocks

def tracker():
    rows = ''.join(f'<tr><td>{s["set"]:02d}</td><td>{DIFF[s["difficulty"]]}</td><td></td><td></td><td></td><td class="box"></td></tr>' for s in sets)
    return (f'<div class="page prose"><p class="eyebrow">Your progress</p><h2>Brain Break tracker</h2>'
            f'<p>Tick off each Brain Break as you finish it. Watching your times fall is half the fun.</p>'
            f'<table class="track"><thead><tr><th>#</th><th>Level</th><th>Date</th><th>Time</th><th>Score / 5</th><th>Done</th></tr></thead>'
            f'<tbody>{rows}</tbody></table>{footer()}</div>')

def howto():
    items = ''.join(
        f'<div class="how" style="--c:{CAT[c][1]};--t:{CAT[c][2]}"><b>{E(CAT[c][0])}</b><span>{E(t)}</span></div>' for c, t in [
            ('sequence', 'Spot the rule behind the numbers and write the next one.'),
            ('quickmath', 'Follow the steps in your head, left to right, and write where the chain ends.'),
            ('symbols', 'Each symbol hides a number. Use the equations one at a time to crack them.'),
            ('whoswho', 'Read the clues and use the grid to rule options out until one arrangement is left.'),
            ('minigrid', 'A small sudoku: every row, column and bold box uses each number once.'),
        ])
    sizes = 'Easy and Medium grids are 4×4; Hard grids step up to 6×6.' if mode == 'book' else ''
    return (f'<div class="page prose"><p class="eyebrow">Start here</p><h2>How to use this book</h2>'
            f'<p>Every <b>Brain Break</b> is five small puzzles over two pages — one of each type. Most people finish a set in 10–15 minutes. '
            f'The sets get harder as you go: Easy, then Medium, then Hard. {sizes}</p>'
            f'<p>Time yourself if you like a challenge, or take it slowly with a cup of tea. Answers with short explanations are at the back.</p>'
            f'<h3>The five puzzles</h3><div class="hows">{items}</div>'
            f'<p class="note">Print the pages you want, or write straight onto them in GoodNotes, Notability or any PDF app.</p>{footer()}</div>')

def cover():
    if mode == 'book':
        title, sub, badge = '100 Brain Breaks', '20 sets of five quick puzzles to keep your mind sharp', '100 puzzles · answers included'
    else:
        title, sub, badge = '10 Free Brain Breaks', 'A taste of the full book: two sets of five quick puzzles', 'Free sampler · answers included'
    tiles = ''.join(f'<span style="background:{CAT[c][1]}">{E(CAT[c][0])}</span>' for c in CAT)
    return (f'<div class="page cover"><div class="cv-top"><p class="cv-brand">Mind Snack <em>Puzzles</em></p></div>'
            f'<div class="cv-mid"><div class="cv-art">{grid_html([0,3,0,1,1,0,0,0,0,0,0,4,4,0,2,0],4,2,2,"mg cvgrid")}</div>'
            f'<h1>{E(title)}</h1><p class="cv-sub">{E(sub)}</p><div class="cv-tiles">{tiles}</div></div>'
            f'<div class="cv-bot"><span class="cv-badge">{E(badge)}</span><span>Large print · Easy to Hard · Print or write on your tablet</span></div></div>')

def closing():
    if mode == 'book':
        body = ('<h2>Thank you for playing!</h2><p>If you enjoyed these Brain Breaks, a short review on the shop page helps other puzzlers find the book.</p>'
                '<p>Keep the streak going with <b>five fresh puzzles every day</b>, free, at <a href="https://wonderfolio-puzzles.onrender.com/?utm_source=pdf"><b>wonderfolio-puzzles.onrender.com</b></a>.</p>')
    else:
        body = ('<h2>Enjoyed these?</h2><p>The full book, <b>Mind Snack Puzzles: 100 Brain Breaks</b>, has twenty sets (100 brand-new puzzles) that build from Easy to Hard, including bigger 6×6 grids, with a progress tracker and full answers.</p>'
                f'<p class="cta">Get the full book: <a href="https://{E(book_url)}?utm_source=sampler"><b>{E(book_url)}</b></a></p>'
                '<p>And play five fresh puzzles every day, free, at <a href="https://wonderfolio-puzzles.onrender.com/?utm_source=pdf"><b>wonderfolio-puzzles.onrender.com</b></a>.</p>')
    legal = 'For personal use; please don’t resell or share the file.' if mode == 'book' else 'Free to print and share with friends, as long as it stays free.'
    return f'<div class="page prose closing">{body}<p class="legal">© 2026 Mind Snack Puzzles · a Wonderfolio Studio publication. {legal}</p>{footer()}</div>'

ab = answers()
per = 2
apages = ''.join(
    f'<div class="page answers">{"<p class=eyebrow>Answers</p><h2>Answers & explanations</h2>" if i == 0 else ""}{"".join(ab[i:i + per])}{footer()}</div>'
    for i in range(0, len(ab), per))

body = cover() + howto() + (tracker() if mode == 'book' else '') + ''.join(set_pages(s) for s in sets) + apages + closing()

css = open(__file__.replace('build_book_html.py', 'book.css'), encoding='utf-8').read().replace('FONTDIR', fontdir)
open(out, 'w', encoding='utf-8').write(f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Mind Snack Puzzles</title><style>{css}</style></head><body>{body}</body></html>')
print('ok', out, N, 'puzzles')
