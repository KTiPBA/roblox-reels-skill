# Port of the `captions` skill rules (claude-shorts-skills/skills/captions/SKILL.md): word-synced captions as a
# SEPARATE clip (pure-green + ProRes 4444 alpha) plus captions.json. White UPPERCASE, black outline, hard
# drop shadow down-right, 2-3 words, middle of the capitals at 71.5 % of the height, 3.2 % font size, punctuation
# kept, key words in yellow (--key-color), 5-frame pop 0.85 -> 1.06 -> 1, YouTube Shorts safe-zone check.
# Thai (--lang th, or auto when the words contain Thai): words join without spaces, a space or line end in the
# script (words_th.py's "sp") ends a phrase, Thai glue words never end a caption, --keys/--keep take Thai,
# and a Thai font is picked (Noto Sans Thai, Sarabun, Kanit, Prompt or Loma, bold) unless --font is given.
import os
import json, re, sys, subprocess, argparse
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('words'); ap.add_argument('outdir')
ap.add_argument('--w', type=int, default=1440); ap.add_argument('--h', type=int, default=2560)
ap.add_argument('--fps', type=int, default=30); ap.add_argument('--frames', type=int, default=1260)
ap.add_argument('--y', type=float, default=0.715); ap.add_argument('--size', type=float, default=0.032)
ap.add_argument('--max-width', type=float, default=0.68); ap.add_argument('--max-words', type=int, default=None, help='default 3, Thai 4')
ap.add_argument('--gap', type=float, default=0.30); ap.add_argument('--hold', type=float, default=0.25)
ap.add_argument('--font', default=None, help='TTF/OTF path; default: a bold font that covers the language')
ap.add_argument('--lang', choices=['auto', 'en', 'th'], default='auto')
ap.add_argument('--key-color', default='FFD21F'); ap.add_argument('--keys', default='')
ap.add_argument('--keep', action='append', default=[])
ap.add_argument('--case', choices=['upper', 'lower'], default='upper')  # lower = one-word style from references/direction.md
ap.add_argument('--shout', default='')  # words always UPPERCASE with '!' kept (the refrain), comma-separated
a = ap.parse_args()
W, H = a.w, a.h
words = json.load(open(a.words, encoding='utf-8'))
THAI = re.compile('[\u0e01-\u0e4f]')
TH = a.lang == 'th' or (a.lang == 'auto' and any(THAI.search(w['w']) for w in words))
if a.max_words is None: a.max_words = 4 if TH else 3
def pick_font():
    if a.font: return a.font
    cands = (['/usr/share/fonts/truetype/noto/NotoSansThai-Bold.ttf', '/usr/share/fonts/opentype/noto/NotoSansThai-Bold.ttf',
              '/usr/share/fonts/truetype/noto/NotoSansThaiLooped-Bold.ttf', os.path.expanduser('~/.fonts/Sarabun-Bold.ttf'),
              os.path.expanduser('~/.fonts/Kanit-Bold.ttf'), os.path.expanduser('~/.fonts/Prompt-Bold.ttf'),
              '/usr/share/fonts/opentype/tlwg/Loma-Bold.otf', '/usr/share/fonts/truetype/tlwg/Loma-Bold.ttf'] if TH else
             ['/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'])
    for c in cands:
        if os.path.exists(c): return c
    try:  # fontconfig's best bold match for the language
        return subprocess.run(['fc-match', '-f', '%{file}', 'sans:bold' + (':lang=th' if TH else '')],
                              capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        sys.exit('no font found: pass --font /path/to/font.ttf')
a.font = pick_font()
print('font', a.font, '| lang', 'th' if TH else 'en')
# key words / glue words / kept phrases compare on letters and digits only (Thai letters and marks included)
kn = lambda s: re.sub(r'[^A-Za-z0-9\u0e01-\u0e4f]', '', s).upper()
# join two caption words: no space between Thai words, a space next to Latin words
def sep(prev, cur):
    return '' if TH and THAI.search(prev[-1:] or ' ') and THAI.search(cur[:1] or ' ') else ' '
def join(texts):
    out = ''
    for i, t in enumerate(texts): out += (sep(texts[i - 1], t) if i else '') + t
    return out
KEYS = set(kn(k) for k in a.keys.split(',') if kn(k))
GLUE_TH = {'ที่', 'ของ', 'และ', 'กับ', 'ใน', 'จาก', 'ให้', 'ว่า', 'แต่', 'จะ', 'ก็', 'เพราะ', 'ถ้า', 'หรือ', 'แล้ว', 'เป็น', 'คือ', 'ไม่'}
GLUE = {'the', 'a', 'an', 'of', 'to', 'at', 'my', 'your', 'his', 'her', 'is', 'and', 'with', 'for', 'one', 'that', 'has', 'i', 'so', 'then', 'just', 'way', 'their', 'your', 'you'}
font = ImageFont.truetype(a.font, round(a.size * H))
stroke = max(2, round(a.size * H * 0.13)); shadow = max(2, round(a.size * H * 0.09))
SHOUT = set(k.strip().upper() for k in a.shout.split(',') if k.strip())
def clean(s):
    s = re.sub(r'["“”]', '', s)
    if a.case == 'upper' or re.sub(r'[^A-Za-z]', '', s).upper() in SHOUT: return s.upper()
    return s.lower()
measure = lambda text: font.getlength(text) + 2 * stroke + shadow

keep = [kn(k) for k in a.keep if kn(k)]
KEPT = set()  # i in KEPT: never split between word i and i+1
for k in keep:
    for s0 in range(len(words)):
        acc, e = '', s0
        while e < len(words) and len(acc) < len(k):
            acc += kn(words[e]['w']); e += 1
        if acc == k: KEPT.update(range(s0, e - 1))
in_keep = lambda i: i in KEPT

# 1) phrases: break after . , ? ! or a pause in the voice (never inside a --keep phrase)
phrases, cur = [], []
for i, w in enumerate(words):
    cur.append(i)
    nxt = words[i + 1] if i + 1 < len(words) else None
    brk = re.search(r'[.,?!]["”]?$', w['w']) or nxt is not None and nxt['s'] - w['e'] > a.gap or (TH and w.get('sp'))
    if nxt is None or (brk and not in_keep(i)):
        phrases.append(cur); cur = []
# 2) split each phrase into balanced pieces of <= max-words that fit, never ending on a glue word, never splitting a kept phrase
nm = lambda j: re.sub(r'[^a-z]', '', words[j]['w'].lower())
fits = lambda c: measure(join([clean(words[j]['w']) for j in c])) <= a.max_width * W
def ok_cut(ph, at):  # cut between ph[at-1] and ph[at]
    glue = re.sub(r'[^\u0e01-\u0e4f]', '', words[ph[at - 1]]['w']) in GLUE_TH if TH and THAI.search(words[ph[at - 1]]['w']) else nm(ph[at - 1]) in GLUE
    return not glue and not in_keep(ph[at - 1])
def split(ph):
    n = len(ph)
    if n <= a.max_words and fits(ph): return [ph]
    if any(in_keep(j) for j in ph) and n <= a.max_words + 1 and fits(ph): return [ph]
    best = None
    for k in range(2, n + 1):
        import itertools
        for cuts in itertools.combinations(range(1, n), k - 1):
            parts = [ph[s:e] for s, e in zip((0,) + cuts, cuts + (n,))]
            if any(len(p) > a.max_words + (1 if any(in_keep(j) for j in p[:-1]) else 0) or not fits(p) for p in parts): continue
            bad = sum(0 if ok_cut(ph, c) else 1 for c in cuts) * 10 + sum(1 for p in parts if len(p) == 1) * 3
            spread = max(len(p) for p in parts) - min(len(p) for p in parts)
            score = (bad, spread)
            if best is None or score < best[0]: best = (score, parts)
        if best: return best[1]
    return [[j] for j in ph]
chunks = [p for ph in phrases for p in split(ph)]

caps = []
for n, c in enumerate(chunks):
    s = words[c[0]]['s']; e_last = words[c[-1]]['e']
    nxt = words[chunks[n + 1][0]]['s'] if n + 1 < len(chunks) else None
    e = nxt if (nxt is not None and nxt - e_last <= a.gap) else e_last + a.hold
    toks = [clean(words[j]['w']) for j in c]
    caps.append({'text': join(toks), 'toks': toks, 'in': round(s, 3), 'out': round(e, 3),
                 'f0': round(s * a.fps), 'f1': round(e * a.fps)})

def draw(cap, scale):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    toks = cap['toks']
    big = font if scale == 1 else ImageFont.truetype(a.font, max(4, round(a.size * H * scale)))
    st = max(1, round(stroke * scale)); sh = max(1, round(shadow * scale))
    gaps = [0.0] + [big.getlength(sep(toks[i - 1], toks[i])) for i in range(1, len(toks))]
    widths = [big.getlength(t) for t in toks]
    total = sum(widths) + sum(gaps)
    asc = big.getbbox('ก' if TH else 'H')  # anchor = middle of the capitals (Thai: of the consonant body)
    cy = a.y * H; top = cy - (asc[1] + asc[3]) / 2
    x = (W - total) / 2
    d = ImageDraw.Draw(img)
    for pass_ in ('shadow', 'text'):
        xx = x
        for t, wdt, g in zip(toks, widths, gaps):
            xx += g
            key = kn(t) in KEYS
            if pass_ == 'shadow':
                d.text((xx + sh, top + sh), t, font=big, fill=(0, 0, 0, 255), stroke_width=st, stroke_fill=(0, 0, 0, 255))
            else:
                col = tuple(int(a.key_color[i:i + 2], 16) for i in (0, 2, 4)) + (255,) if key else (255, 255, 255, 255)
                d.text((xx, top), t, font=big, fill=col, stroke_width=st, stroke_fill=(0, 0, 0, 255))
            xx += wdt
    return img

# safe-zone check at the pop's 1.06 peak
reach = [1, 0, 1, 0]
for c in caps:
    bb = draw(c, 1.06).getbbox()
    if not bb: continue
    x0, y0, x1, y1 = bb[0] / W, bb[1] / H, bb[2] / W, bb[3] / H
    reach = [min(reach[0], x0), max(reach[1], x1), min(reach[2], y0), max(reach[3], y1)]
    if x1 > 0.84 or y1 > 0.75 or y0 < 0.08: print('WARNING outside the Shorts safe zone:', c['text'])
for c in caps: print(f"{c['in']:6.2f}-{c['out']:6.2f}  {c['text']}")
print(f"reach: {reach[0]*100:.1f}-{reach[1]*100:.1f} % of width, {reach[2]*100:.1f}-{reach[3]*100:.1f} % of height")
json.dump([{k: c[k] for k in ('text', 'in', 'out')} for c in caps], open(f'{a.outdir}/captions.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

POP = [0.85, 0.94, 1.03, 1.06, 1.0]
cache = {}
def frame(f):
    for c in caps:
        if c['f0'] <= f < c['f1']:
            sc = POP[f - c['f0']] if f - c['f0'] < len(POP) else 1.0
            k = (c['text'], c['f0'], sc)
            if k not in cache: cache[k] = draw(c, sc).tobytes()
            return cache[k]
    return None
blank = Image.new('RGBA', (W, H), (0, 0, 0, 0)).tobytes()
enc = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(a.fps), '-i', '-']
alpha = subprocess.Popen(enc + ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', f'{a.outdir}/captions_alpha.mov'], stdin=subprocess.PIPE)
green = subprocess.Popen(enc + ['-filter_complex', 'color=0x00FF00:s=%dx%d:r=%d[g];[g][0:v]overlay=format=auto:shortest=1' % (W, H, a.fps), '-c:v', 'libx264', '-crf', '8', '-pix_fmt', 'yuv444p', f'{a.outdir}/captions_green.mp4'], stdin=subprocess.PIPE)
for f in range(a.frames):
    b = frame(f) or blank
    alpha.stdin.write(b); green.stdin.write(b)
alpha.stdin.close(); green.stdin.close(); alpha.wait(); green.wait()
print('wrote', a.outdir, len(caps), 'captions')
