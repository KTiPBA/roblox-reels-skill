#!/usr/bin/env bash
# Full chain for one reel. Run from the project folder (a copy of templates/hat-town).
#   bash <skill>/scripts/build.sh [voice] [speed]
#   REEL_LANG=th bash <skill>/scripts/build.sh [gemini voice]     # Thai: Gemini TTS + Thai word times + Thai captions
# Needs: node 20+, ffmpeg, python 3.10+ with kokoro, faster-whisper, soundfile, numpy, scipy, pillow.
# Thai needs pythainlp instead of kokoro, and a Gemini API key: a network secret for generativelanguage.googleapis.com
# (header x-goog-api-key) in a Claude Code cloud session, otherwise GEMINI_API_KEY in your shell. Never commit the key.
# BROWSER: a local Chrome/Chromium headless shell, for machines that cannot download Remotion's own.
# Thai options: GEMINI_TTS_MODEL, GEMINI_STYLE (how to read it), WHISPER_MODEL (default small), FONT, MAXW (default 0.62).
set -euo pipefail
SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PY="${PYTHON:-python3}"; REEL_LANG="${REEL_LANG:-en}"
if [ "$REEL_LANG" = th ]; then VOICE="${1:-Kore}"; MAXW="${MAXW:-0.62}"; else VOICE="${1:-af_heart}"; MAXW="${MAXW:-0.64}"; fi
SPEED="${2:-1.3}"
SCALE="${SCALE:-1.3333}"; CONC="${CONCURRENCY:-8}"; COMP="${COMP:-HatTown}"; FRAMES="${FRAMES:-}"
mkdir -p story/voice audio out/captions out/final out/qa

echo "1/7 voice ($REEL_LANG)"
if [ "$REEL_LANG" = th ]; then  # one Gemini request per script, cached: a rebuild with the same script uses no quota
  "$PY" "$SKILL/scripts/tts_gemini.py" --voice "$VOICE" --out story/voice/voice.wav ${GEMINI_STYLE:+--style "$GEMINI_STYLE"}
else
  "$PY" "$SKILL/scripts/tts.py" "$VOICE" "$SPEED" story/voice/voice.wav
fi
ffmpeg -y -v error -i story/voice/voice.wav -af "silenceremove=stop_periods=-1:stop_duration=0.28:stop_threshold=-45dB:stop_silence=0.22" -ar 48000 story/voice/voice_t.wav
echo "2/7 word times"
if [ "$REEL_LANG" = th ]; then "$PY" "$SKILL/scripts/words_th.py" --model "${WHISPER_MODEL:-small}"; else "$PY" "$SKILL/scripts/words.py"; fi
cp story/voice/words.json src/hat/words.json
echo "3/7 sound";   for n in numbers-bgm in-this-town-huss huss-huss-huss; do ffmpeg -y -v error -i "$SKILL/assets/audio/$n.mp3" -ac 2 -ar 48000 "audio/$n.wav"; done
if [ -f audio/mix.py ]; then "$PY" audio/mix.py; else "$PY" "$SKILL/scripts/mix.py"; fi  # a project's own cue sheet wins
ffmpeg -y -v error -i audio/mix_raw.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 audio/mix.wav
echo "4/7 frames (software GL is slow: keep concurrency <= 16)"
rm -rf out/frames
npx remotion render src/index.ts "$COMP" out/frames --sequence --image-format=jpeg --jpeg-quality=95 --scale "$SCALE" --gl=swangle --concurrency "$CONC" --timeout 240000 ${BROWSER:+--browser-executable "$BROWSER"}
FRAMES="${FRAMES:-$(ls out/frames | wc -l)}"
echo "5/7 encode ($FRAMES frames)"
ffmpeg -y -v error -framerate 30 -i out/frames/element-%04d.jpeg -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart out/final/clean.mp4
echo "6/7 captions"
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 out/final/clean.mp4); H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 out/final/clean.mp4)
"$PY" "$SKILL/scripts/captions.py" story/voice/words.json out/captions --w "$W" --h "$H" --frames "$FRAMES" --max-width "$MAXW" --lang "$REEL_LANG" ${FONT:+--font "$FONT"} ${KEYS:+--keys "$KEYS"}
ffmpeg -y -v error -i out/final/clean.mp4 -i out/captions/captions_alpha.mov -filter_complex "[0:v][1:v]overlay=format=auto" -map 0:a:0 -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a copy -movflags +faststart out/final/captioned.mp4
echo "7/7 QA"; "$PY" "$SKILL/scripts/short_qa.py" out/final/captioned.mp4 out/qa | head -8
echo "done: out/final/captioned.mp4"
