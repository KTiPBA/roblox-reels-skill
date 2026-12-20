# Cloud Town sound: event table -> synthesized SFX, a rain bed under the town (gone outside the cloud),
# the music bed ducked under the voice and dropped on "แต่ก็ยังไม่มีเมฆ". Same method as the skill's mix.py;
# cues are anchored to words with A(line, "text") exactly like src/town/story.ts.
# Run from the project folder: python3 audio/mix.py   (build.sh does this when audio/mix.py exists)
# Without story/voice/voice_t.wav it mixes music and effects only (a preview).
import json, math, os, re, numpy as np, soundfile as sf
from scipy.signal import butter, lfilter
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR, FPS = 48000, 30
words = json.load(open('story/voice/words.json', encoding='utf-8'))
TOTAL = math.ceil((words[-1]['e'] + 1.6) * FPS)
N = int(TOTAL / FPS * SR)
by = {}
for w in words: by.setdefault(w['line'], []).append(w)
cl = lambda s: re.sub(r'[^\u0e01-\u0e4fA-Za-z0-9]', '', s)
def A(l, needle='', nth=0):
    ws = by[l]; txt = ''; st = []
    for w in ws: st.append(len(txt)); txt += cl(w['w'])
    at = -1
    for _ in range(nth + 1): at = txt.find(cl(needle), at + 1)
    assert at >= 0, (l, needle)
    i = 0
    while i + 1 < len(ws) and st[i + 1] <= at: i += 1
    return round(ws[i]['s'] * FPS)
L = lambda l: A(l)
fr = lambda f: int(f / FPS * SR)
def ld(p):
    y, sr = sf.read(p, always_2d=True); assert sr == SR, (p, sr); return y

has_voice = os.path.exists('story/voice/voice_t.wav')
v = np.zeros(N)
if has_voice:
    voice = ld('story/voice/voice_t.wav')[:, 0]; v[:min(N, len(voice))] = voice[:N]
music = ld('audio/numbers-bgm.wav')
reps = int(np.ceil(N / len(music))); m = np.tile(music, (reps, 1))[:N]
r = np.random.default_rng(5)
t = lambda d: np.arange(int(d * SR)) / SR
def env(n, a=0.004, d=0.12):
    x = np.arange(n) / SR; return np.minimum(1, x / a) * np.exp(-x / d)
def pop():
    x = t(0.16); f = 900 * np.exp(-x * 9) + 380
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(x), 0.002, 0.05)
def puff():   # cloud appears: soft filtered noise swell + low blip
    x = t(0.35); n = r.standard_normal(len(x)); b, a = butter(2, [300 / (SR / 2), 2200 / (SR / 2)], 'band')
    p = pop(); return lfilter(b, a, n) * env(len(x), 0.03, 0.09) * 0.8 + np.pad(p, (0, len(x) - len(p))) * 0.5
def ding(p=1320):
    x = t(0.6); return (np.sin(2*np.pi*p*x) + 0.4*np.sin(2*np.pi*p*2.01*x)) * env(len(x), 0.002, 0.18) * 0.6
def thump(p=70):
    x = t(0.45); f = p * (1 + 2 * np.exp(-x * 30)); return np.sin(2*np.pi*np.cumsum(f)/SR) * env(len(x), 0.002, 0.14) * 1.2
def boing():
    x = t(0.5); f = 220 + 160 * np.sin(2*np.pi*9*x) * np.exp(-x*5); return np.sin(2*np.pi*np.cumsum(f)/SR) * env(len(x), 0.003, 0.2) * 0.6
def swish(d=0.3):
    x = t(d); n = r.standard_normal(len(x)); b, a = butter(2, [1500 / (SR / 2), 7000 / (SR / 2)], 'band')
    return lfilter(b, a, n) * np.sin(np.pi * x / d) * 0.5
def splat():
    x = t(0.25); n = r.standard_normal(len(x)); b, a = butter(2, 900 / (SR / 2)); return lfilter(b, a, n) * env(len(x), 0.002, 0.05) * 1.4

sfx = np.zeros((N, 2))
cues = []
def cue(name, f, sig, g=1.0):
    s = fr(f)
    if sig.ndim == 1: sig = np.stack([sig, sig], 1)
    e = min(N, s + len(sig)); sfx[s:e] += sig[:e - s] * g; cues.append(f"{f:5d}  {f/FPS:6.2f}s  {name}")
huss1, huss3 = ld('audio/in-this-town-huss.wav'), ld('audio/huss-huss-huss.wav')

cue('whoosh open', 0, huss1, 0.5)
cue('cloud puff (Fred)', A(0, 'เมฆฝน'), puff(), 0.8)
cue('splat ice cream', L(1) - 2 + 5, splat(), 0.7)
cue('cloud puff +1 (kid)', A(1, 'เมฆ'), puff(), 0.8); cue('pop +1', A(1, 'เมฆ') + 2, pop(), 0.6)
cue('ding 3', A(2, 'สาม'), ding(1320), 0.5); cue('ding 12', A(2, 'สิบสอง'), ding(990), 0.6)
cue('cash ding', A(3, 'ขายดี'), ding(1760) + ding(2350) * 0.5, 0.4)
cue('blip ?', A(4, 'แดด'), pop() * 0.6, 0.5)
cue('whoosh except me', A(5, 'ยกเว้น') - 6, huss1, 0.6)
cue('ding 0', A(6, 'สัก'), ding(1760), 0.4)
cue('boing ???', A(7, 'เป็นไปไม่ได้'), boing(), 0.6)
cue('swish steal', A(8, 'แย่ง'), swish(), 0.9); cue('!!!', A(8, 'แย่ง') + 2, pop(), 0.5)
cue('blip ...', A(9, 'ไม่มี'), pop() * 0.5, 0.6)
cue('cloud puff (Tonhom)', A(10, 'หาย'), puff(), 0.7)
for i in range(8): cue(f'cloud puffs everywhere {i}', A(11, 'เมฆ') + i * 5, puff(), 0.45)
cue('ding 0 (no cloud)', A(12, 'ไม่มี'), ding(880), 0.35)
cue('!!!', A(13, 'มอง'), ding(660), 0.5)
cue('whoosh crane up', A(13, 'สูง') - 4, huss3, 0.8)
cue('impact reveal', L(14) - 2, thump(45), 1.0)
cue('whoosh follow', A(14, 'มัน') - 2, huss1, 0.5)
cue('pop ?', A(16, 'กี่'), pop(), 0.6)

# rain bed: band-limited noise with slow flutter, only while we are inside the town
n = r.standard_normal((N, 2)); b, a = butter(2, [700 / (SR / 2), 6000 / (SR / 2)], 'band')
rain = lfilter(b, a, n, axis=0) * 0.06 * (0.85 + 0.15 * np.sin(np.arange(N) / SR * 2 * np.pi * 0.3))[:, None]
inside = np.ones(N); o0, o1 = fr(L(14) - 2), fr(L(16) - 2)
inside[o0:o1] = 0; inside[o1:o1 + fr(8)] = np.linspace(0, 1, fr(8))[:max(0, min(fr(8), N - o1))]
inside[:fr(6)] = np.linspace(0, 1, fr(6))
rain *= inside[:, None]
# music: duck under speech, drop to silence on "แต่ก็ยังไม่มีเมฆ" until Tonhom looks up
vin = np.abs(v); k = int(0.25 * SR)
act = uniform_filter1d(maximum_filter1d((vin > 0.02).astype(float), k), int(0.1 * SR))
gain = 10 ** ((-7 - 6 * act) / 20)
q0, q1 = fr(L(12) - 2), fr(A(13, 'มอง'))
ramp = np.ones(N); ramp[q0:q1] = 0
ramp[q0 - fr(6):q0] = np.linspace(1, 0, fr(6)); ramp[q1:q1 + fr(10)] = np.linspace(0, 1, fr(10))
gain *= ramp
fade = np.ones(N); fade[-fr(40):] = np.linspace(1, 0, fr(40))
mix = np.stack([v, v], 1) + m * (gain * fade)[:, None] * 0.55 + sfx * 0.5 + rain
sf.write('audio/mix_raw.wav', mix, SR)
open('audio/cues.md', 'w', encoding='utf-8').write("frame  time    event\n" + "\n".join(cues) + "\n")
print(f"{'voice' if has_voice else 'NO VOICE (preview)'}  {TOTAL} frames  {TOTAL / FPS:.1f}s")
print("\n".join(cues))
