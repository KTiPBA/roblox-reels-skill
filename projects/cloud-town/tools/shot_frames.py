"""Middle frame of every shot, read from story.ts's SHOTS (a: ...) using the same A(line, text) rule."""
import json, re, sys
FPS = 30
words = json.load(open('src/town/words.json', encoding='utf-8'))
by = {}
for w in words: by.setdefault(w['line'], []).append(w)
cl = lambda s: re.sub(r'[^\u0e01-\u0e4fA-Za-z0-9]', '', s)
def A(l, needle='', nth=0):
    ws = by[l]; txt = ''; st = []
    for w in ws: st.append(len(txt)); txt += cl(w['w'])
    at = -1
    for _ in range(nth + 1): at = txt.find(cl(needle), at + 1)
    i = 0
    while i + 1 < len(ws) and st[i + 1] <= at: i += 1
    return round(ws[i]['s'] * FPS)
L = lambda l: A(l)
src = open('src/town/story.ts', encoding='utf-8').read()
starts = [(eval(m.group(1)), m.group(2)) for m in re.finditer(r'\{ a: (.+?), name: "([^"]+)"', src)]
total = int(__import__('math').ceil((words[-1]['e'] + 1.6) * FPS))
mids = []
for i, (a, n) in enumerate(starts):
    b = starts[i + 1][0] if i + 1 < len(starts) else total
    mids.append((a + b) // 2); print(f'{n:16s} {a:5d}-{b:5d} ({(b - a) / FPS:4.1f}s)', file=sys.stderr)
print(','.join(map(str, mids)))
