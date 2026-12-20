# Cloud Town (เมืองเมฆฝน)

Thai "ในเมืองนี้..." reel made with the `roblox-reels` skill: in this town every sadness puts a little rain
cloud over your head, except the narrator's. The grey "sky" turns out to be her cloud.

| Path | What it is |
|---|---|
| `story/script.txt` | Thai narration, one sentence per line; spaces = speech beats and caption breaks |
| `src/town/story.ts` | Shot plan and direction, anchored to words with `A(line, "text")` |
| `src/town/world.ts`, `clouds.ts` | The town, the rain clouds, the giant cloud, props |
| `audio/mix.py` | Sound cues for this story (build.sh uses it instead of the skill's) |
| `tools/estimate_words.py` | Placeholder word times before the real voice exists |
| `tools/shot_frames.py` | Shot lengths and the middle frame of every shot, for stills |

```bash
npm install                     # or link node_modules from another copy of the template
python3 tools/estimate_words.py && cp story/voice/words.json src/town/words.json   # until the voice exists
node stills.mjs out/stills/a_ $(python3 tools/shot_frames.py) 0.5
REEL_LANG=th COMP=CloudTown bash ../../skills/roblox-reels/scripts/build.sh Kore    # needs the Gemini key
```
