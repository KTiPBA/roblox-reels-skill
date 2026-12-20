"""Word times for a Thai script, aligned to the script's own words (Thai version of words.py).

    python3 words_th.py [--audio story/voice/voice_t.wav] [--script story/script.txt]
                        [--out story/voice/words.json] [--model small]

Thai has no spaces between words and whisper splits Thai into sub-word pieces, so this
aligns CHARACTERS, not words:
  1. the script is cut into words with pythainlp (newmm), line by line;
  2. faster-whisper (multilingual, language=th) gives timed pieces; each piece's time is
     spread over its characters;
  3. script characters are matched to heard characters (difflib), and each script word
     takes the time of its first and last matched character. Unheard stretches (numbers
     written as words but heard as digits, for example) share the time of the stretch
     they replace; anything left is interpolated.

Output has the same shape as words.py, so story.ts W(line, word) and captions work:
  [{"w": word, "line": i, "s": start, "e": end, "sp": true if a space or line end follows}]
Punctuation is attached to the word before it. Spaces in the script are kept as "sp",
which marks a phrase break for Thai captions.

Needs: pip install faster-whisper pythainlp soundfile scipy. The model downloads from huggingface.co once.
Script tips: write numbers as words; Thai text with a few English names works.
"""
import argparse, difflib, json, os, re, sys, unicodedata

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--audio', default='story/voice/voice_t.wav')
ap.add_argument('--script', default='story/script.txt')
ap.add_argument('--out', default='story/voice/words.json')
ap.add_argument('--model', default='small', help='multilingual whisper model: small, medium, large-v3 (not *.en)')
ap.add_argument('--compute', default='int8')
ap.add_argument('--beam', type=int, default=5)
ap.add_argument('--engine', default='newmm', help='pythainlp word_tokenize engine')
ap.add_argument('--whisper-json', help='use saved whisper pieces [{"word","start","end"}] instead of running whisper (tests)')
ap.add_argument('--save-whisper', help='also save the whisper pieces here')
a = ap.parse_args()

from pythainlp.tokenize import word_tokenize

THAI_DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
ZW = dict.fromkeys(map(ord, '\u200b\u200c\u200d\ufeff'))


def norm(s):
    """Characters that count for matching: Thai letters and marks, a-z, 0-9."""
    s = unicodedata.normalize('NFC', s).translate(ZW).translate(THAI_DIGITS).lower()
    s = s.replace('\u0e4d\u0e32', '\u0e33')  # nikhahit + sara aa -> sara am
    return ''.join(c for c in s if '\u0e01' <= c <= '\u0e4f' or c.isascii() and c.isalnum())


# 1) script words, with the range of normalised characters each one covers
lines = [l.strip() for l in open(a.script, encoding='utf-8') if l.strip()]
words, A = [], []  # words: dict(w, line, sp, c0, c1); A: normalised script chars
for li, line in enumerate(lines):
    toks = word_tokenize(line, engine=a.engine, keep_whitespace=True)
    for t in toks:
        if not t.strip():
            if words and words[-1]['line'] == li:
                words[-1]['sp'] = True
            continue
        n = norm(t)
        if not n:  # punctuation or quotes: glue to the word before (or keep for the next one)
            if words and words[-1]['line'] == li:
                words[-1]['w'] += t
            else:
                words.append({'w': t, 'line': li, 'sp': False, 'c0': len(A), 'c1': len(A), 'lead': True})
            continue
        if words and words[-1].get('lead') and words[-1]['line'] == li:  # opening quote before this word
            lead = words.pop(); t = lead['w'] + t
        words.append({'w': t, 'line': li, 'sp': False, 'c0': len(A), 'c1': len(A) + len(n)})
        A.extend(n)
    if words:
        words[-1]['sp'] = True
words = [w for w in words if not w.get('lead')]
if not words:
    sys.exit(f'{a.script}: no words')

# 2) heard pieces -> timed characters
if a.whisper_json:
    pieces = json.load(open(a.whisper_json, encoding='utf-8'))
    dur = max((p['end'] for p in pieces), default=0.0)
else:
    os.environ.setdefault('HF_HUB_DISABLE_XET', '1')  # plain CDN download; works behind strict proxies
    from faster_whisper import WhisperModel
    m = WhisperModel(a.model, device='cpu', compute_type=a.compute)
    prompt = ' '.join(lines)[:200]  # the script's own spelling of names and rare words
    # decode here (mono, 16 kHz float32) instead of through PyAV: some faster-whisper/av
    # version pairs fail to open files at all
    import numpy as np, soundfile as sf
    from math import gcd
    from scipy.signal import resample_poly
    y, sr = sf.read(a.audio, dtype='float32', always_2d=True)
    y = y.mean(axis=1)
    if sr != 16000:
        g = gcd(16000, sr); y = resample_poly(y, 16000 // g, sr // g).astype(np.float32)
    dur = len(y) / 16000
    segs, info = m.transcribe(y, language='th', word_timestamps=True, beam_size=a.beam,
                              initial_prompt=prompt, vad_filter=False)
    pieces = [{'word': w.word, 'start': w.start, 'end': w.end} for s in segs for w in s.words]
    if a.save_whisper:
        json.dump(pieces, open(a.save_whisper, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
B, Bt = [], []
for p in pieces:
    n = norm(p['word'])
    if not n:
        continue
    d = max(0.0, p['end'] - p['start']) / len(n)
    for k, c in enumerate(n):
        B.append(c); Bt.append((p['start'] + k * d, p['start'] + (k + 1) * d))
if not B:
    sys.exit('whisper heard nothing; check the audio file and that the model is multilingual')

# 3) align characters
ct = [None] * len(A)
exact = 0
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=A, b=B, autojunk=False).get_opcodes():
    if tag == 'equal' and i2 - i1 < 2:  # a single shared character is usually a coincidence
        continue
    if tag == 'equal':
        for k in range(i2 - i1):
            ct[i1 + k] = Bt[j1 + k]
        exact += i2 - i1
    elif tag == 'replace':  # spread the heard span over the written span
        s, e = Bt[j1][0], Bt[j2 - 1][1]; n = i2 - i1
        for k in range(n):
            ct[i1 + k] = (s + (e - s) * k / n, s + (e - s) * (k + 1) / n)

FALLBACK = exact / len(A) < 0.4
if FALLBACK:  # too little heard as written: anchors would be wrong, so spread the script evenly
    s0 = min(t[0] for t in Bt); ct = [None] * len(A)
    for k in range(len(A)):
        ct[k] = (s0 + (dur - s0) * k / len(A), s0 + (dur - s0) * (k + 1) / len(A))

times = []
for w in words:
    got = [ct[i] for i in range(w['c0'], w['c1']) if ct[i]]
    times.append((min(t[0] for t in got), max(t[1] for t in got)) if got else None)
# words with no heard character: share the gap between their neighbours by character count
i = 0
while i < len(times):
    if times[i] is not None:
        i += 1; continue
    j = i
    while j < len(times) and times[j] is None:
        j += 1
    p = times[i - 1][1] if i > 0 else 0.0
    q = times[j][0] if j < len(times) else max(dur, p + 0.3 * (j - i))
    q = max(q, p)
    n = [max(1, words[k]['c1'] - words[k]['c0']) for k in range(i, j)]
    tot, acc = sum(n), 0
    for k in range(i, j):
        s0 = p + (q - p) * acc / tot; acc += n[k - i]
        times[k] = (s0, p + (q - p) * acc / tot)
    i = j
# keep starts in order and every word at least 20 ms long
out, last = [], 0.0
for w, (s, e) in zip(words, times):
    s = max(s, last); e = max(e, s + 0.02); last = s
    out.append({'w': w['w'], 'line': w['line'], 's': round(s, 3), 'e': round(e, 3), 'sp': w['sp']})

os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
miss = sum(1 for t in ct if t is None)
print(f'words {len(out)}  chars {len(A)}  exact {exact / len(A):.0%}  unmatched {miss}  -> {a.out}')
if FALLBACK:
    print('WARNING: under 40 % heard as written. Times are spread evenly by character, NOT synced to the voice. '
          'Check that the voice reads this script, or try --model medium.', file=sys.stderr)
elif exact / len(A) < 0.6:
    print('WARNING: under 60 % of the script was heard as written; check the times', file=sys.stderr)
for li in range(len(lines)):
    ws = [o for o in out if o['line'] == li]
    print(f"{li:2d} {ws[0]['s']:6.2f}-{ws[-1]['e']:6.2f} {'|'.join(o['w'] for o in ws)}")
print('whisper:', ''.join(p['word'] for p in pieces).strip())
