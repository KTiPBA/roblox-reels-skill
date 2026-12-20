"""Placeholder word times from the script alone, for planning shots before the real voice exists.

    python3 tools/estimate_words.py [--rate 14] [--out story/voice/words.json]

Thai words from pythainlp, each word lasts (its letters / rate) seconds, a short pause at each space
and a longer one between lines. Same shape as words_th.py's output, plus "est": true on every word.
Replace it with the real times (build.sh / words_th.py) as soon as the voice exists.
"""
import argparse, json, re
from pythainlp.tokenize import word_tokenize

ap = argparse.ArgumentParser()
ap.add_argument('--script', default='story/script.txt')
ap.add_argument('--out', default='story/voice/words.json')
ap.add_argument('--rate', type=float, default=14.0, help='letters per second')
ap.add_argument('--space', type=float, default=0.12, help='pause at a space, s')
ap.add_argument('--line', type=float, default=0.32, help='pause between lines, s')
a = ap.parse_args()
letters = lambda s: len(re.sub(r'[^\u0e01-\u0e4fA-Za-z0-9]', '', s))
t, out = 0.15, []
for li, line in enumerate(l.strip() for l in open(a.script, encoding='utf-8') if l.strip()):
    for tok in word_tokenize(line, keep_whitespace=True):
        if not tok.strip():
            if out: out[-1]['sp'] = True
            t += a.space; continue
        if not letters(tok):
            if out: out[-1]['w'] += tok
            continue
        d = max(0.09, letters(tok) / a.rate)
        out.append({'w': tok, 'line': li, 's': round(t, 3), 'e': round(t + d, 3), 'sp': False, 'est': True}); t += d
    out[-1]['sp'] = True; t += a.line
json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'{len(out)} words, {out[-1]["e"]:.1f} s (estimate) -> {a.out}')
