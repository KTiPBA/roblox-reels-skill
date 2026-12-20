"""Thai (or any language) narration with Gemini text-to-speech, free tier friendly.

    python3 tts_gemini.py [--script story/script.txt] [--out story/voice/voice.wav]
                          [--voice Kore] [--model MODEL] [--style "..."] [--dry-run]
    python3 tts_gemini.py --list-models

The whole script goes out in ONE request, and the result is cached by a hash of
(model, voice, style, script). Running it again with the same inputs uses no quota.
Run from the project folder (a copy of templates/hat-town), like tts.py.

API key: never put it in code or in git.
- In a Claude Code cloud session, save it as a network secret for host
  generativelanguage.googleapis.com, header x-goog-api-key, no prefix.
  The proxy adds it to each request; this script sends no key at all.
- Elsewhere, export GEMINI_API_KEY in your shell. The script reads it from the
  environment and never prints it.

Free tier only: use an AI Studio key on a project WITHOUT billing. When the daily
quota runs out the API answers 429 and this script stops; wait for the reset
(midnight Pacific time). Do not enable billing to get past it.
Free-tier requests may be used by Google to improve its products: do not send
private text.

Output: mono WAV at the model's rate (24 kHz), peak-normalised to 0.89 like tts.py,
so build.sh's silence trim and words.py work on it unchanged.
Needs: requests, numpy, soundfile.
"""
import argparse, base64, hashlib, json, os, re, sys, time
import numpy as np, soundfile as sf, requests

API = 'https://generativelanguage.googleapis.com/v1beta'
DEFAULT_MODEL = os.environ.get('GEMINI_TTS_MODEL', 'gemini-2.5-flash-preview-tts')
DEFAULT_STYLE = (
    'อ่านสคริปต์ต่อไปนี้เป็นภาษาไทย ด้วยน้ำเสียงนักเล่าเรื่องคลิปสั้นที่สนุก มีพลัง เป็นธรรมชาติ '
    'พูดค่อนข้างเร็วและกระชับ เว้นจังหวะสั้น ๆ ระหว่างบรรทัด และเว้นจังหวะนานขึ้นเล็กน้อยก่อนประโยคหักมุม '
    'อ่านเฉพาะสคริปต์ ห้ามอ่านคำสั่งนี้ออกเสียง'
)

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--script', default='story/script.txt')
ap.add_argument('--out', default='story/voice/voice.wav')
ap.add_argument('--voice', default='Kore', help='prebuilt Gemini voice, e.g. Kore, Puck, Charon, Aoede, Leda')
ap.add_argument('--model', default=DEFAULT_MODEL, help='check in AI Studio which TTS model has a free tier ($GEMINI_TTS_MODEL)')
ap.add_argument('--style', default=DEFAULT_STYLE, help='how to read it (natural-language direction, sent before the script)')
ap.add_argument('--cache', default='story/voice/.gemini_cache')
ap.add_argument('--max-retries', type=int, default=2, help='retries on 429/5xx before giving up (each retry may spend quota)')
ap.add_argument('--max-wait', type=float, default=90, help='longest wait before one retry, s')
ap.add_argument('--timeout', type=float, default=300)
ap.add_argument('--dry-run', action='store_true', help='print the request (no key) and the cache path; send nothing')
ap.add_argument('--list-models', action='store_true', help='list models whose name contains "tts" and exit')
a = ap.parse_args()


def headers():
    h = {'Content-Type': 'application/json'}
    key = os.environ.get('GEMINI_API_KEY')
    if key:  # otherwise the cloud proxy injects the saved network secret
        h['x-goog-api-key'] = key
    return h


def fail(msg, code=1):
    print(msg, file=sys.stderr); sys.exit(code)


def api_error(r):
    try:
        e = r.json().get('error', {})
        return e, f"HTTP {r.status_code} {e.get('status', '')}: {e.get('message', '')[:400]}"
    except ValueError:
        return {}, f'HTTP {r.status_code}: {r.text[:400]}'


def retry_delay(err):
    for d in err.get('details', []) or []:
        m = re.fullmatch(r'([\d.]+)s', str(d.get('retryDelay', '')))
        if m:
            return float(m.group(1))
    return None


if a.list_models:
    r = requests.get(f'{API}/models', headers=headers(), params={'pageSize': 1000}, timeout=60)
    if r.status_code != 200:
        fail('list failed: ' + api_error(r)[1])
    for m in r.json().get('models', []):
        if 'tts' in m['name'].lower():
            print(m['name'].removeprefix('models/'), '-', m.get('displayName', ''))
    sys.exit(0)

lines = [l.strip() for l in open(a.script, encoding='utf-8') if l.strip()]
if not lines:
    fail(f'{a.script} is empty')
text = '\n'.join(lines)
prompt = f'{a.style.strip()}\n\n{text}'
body = {
    'contents': [{'parts': [{'text': prompt}]}],
    'generationConfig': {
        'responseModalities': ['AUDIO'],
        'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': a.voice}}},
    },
}
tag = hashlib.sha256(json.dumps([a.model, a.voice, prompt], ensure_ascii=False).encode()).hexdigest()[:16]
cached = os.path.join(a.cache, f'{tag}.wav')


def write_out(y, sr):
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    y = y / max(1e-6, float(np.abs(y).max())) * 0.89
    sf.write(a.out, y, sr)
    print(a.out, f'{len(y) / sr:.2f}s', f'{sr} Hz')


if a.dry_run:
    print(json.dumps({'url': f'{API}/models/{a.model}:generateContent', 'body': body}, ensure_ascii=False, indent=1))
    print(f'lines {len(lines)}  chars {len(text)}  cache {cached}  ({"hit" if os.path.exists(cached) else "miss"})')
    sys.exit(0)

if os.path.exists(cached):
    y, sr = sf.read(cached, dtype='float32')
    print('cache hit, no request sent:', cached)
    write_out(y, sr); sys.exit(0)

url = f'{API}/models/{a.model}:generateContent'
for attempt in range(a.max_retries + 1):
    try:
        r = requests.post(url, headers=headers(), json=body, timeout=a.timeout)
    except requests.RequestException as ex:
        fail(f'request failed: {ex}')
    if r.status_code == 200:
        break
    err, msg = api_error(r)
    if r.status_code in (401, 403):
        fail(msg + '\nNo valid key reached the API. Save it as a network secret for '
             'generativelanguage.googleapis.com (header x-goog-api-key), or export GEMINI_API_KEY.')
    if r.status_code == 404:
        fail(msg + '\nModel not found. Run with --list-models and pass --model.')
    if r.status_code == 429 or r.status_code >= 500:
        wait = retry_delay(err) or (15 * (attempt + 1))
        if attempt == a.max_retries or wait > a.max_wait:
            fail(msg + '\nQuota or rate limit reached. Free tier: wait for the reset '
                 '(midnight Pacific for the daily limit). Do NOT enable billing.', 3)
        print(f'{msg}\nwaiting {wait:.0f}s, retry {attempt + 1}/{a.max_retries}', file=sys.stderr)
        time.sleep(wait); continue
    fail(msg)

data = r.json()
try:
    part = next(p for c in data['candidates'] for p in c['content']['parts'] if 'inlineData' in p)['inlineData']
except (KeyError, StopIteration):
    fail('no audio in the response: ' + json.dumps(data, ensure_ascii=False)[:600])
mime = part.get('mimeType', '')
m = re.search(r'rate=(\d+)', mime)
sr = int(m.group(1)) if m else 24000
raw = base64.b64decode(part['data'])
if 'wav' in mime:  # some responses may already be a WAV container
    import io
    y, sr = sf.read(io.BytesIO(raw), dtype='float32')
else:  # audio/L16: signed 16-bit little-endian PCM, mono
    y = np.frombuffer(raw[: len(raw) // 2 * 2], dtype='<i2').astype(np.float32) / 32768.0
if y.ndim > 1:
    y = y.mean(axis=1)
if len(y) < sr * 0.5:
    fail(f'audio too short ({len(y) / sr:.2f}s); check the response and the style prompt')
os.makedirs(a.cache, exist_ok=True)
sf.write(cached, y, sr)
print('saved to cache:', cached)
write_out(y, sr)
