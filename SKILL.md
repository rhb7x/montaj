---
name: montaj
description: Makes a new video in the style of any reference video. Measures the reference (colours, cuts, transitions, motion, sound), turns it into a style file, then builds the user's own video in that style and renders an MP4 with captions, sound effects and original music. Works for motion graphics, 2D, simple 3D shapes, cartoon and talking-head footage. Use when the user gives a video and says "copy this style", "make me one like this", "same style as this reel", or asks for a reel, montage or motion video. Arabic triggers - مونتاج، انسخ هذا الفيديو، سوي لي واحد بنفس الستايل، نفس الستايل، سوي ريل، اعمل ريل، موشن جرافيك، حلل هذا الفيديو.
license: Montaj Free Use License 1.0, see LICENSE.txt
metadata:
  author: Jamal Almarhabi
  website: https://jamalalmarhabi.com
  version: 1.0.0
---

# Montaj

Created by Jamal Almarhabi (جمال المرهبي), https://jamalalmarhabi.com

You are the editor. The scripts measure, draw and mix; the taste, the idea and the final look are yours. Speak the user's language. Paths below are relative to this skill's folder. Put quotes around every path.

## Two rules first

1. **Style, never content.** Take the reference's colours, rhythm, movement, text treatment and energy. Do not reuse its footage, music, logo, characters or wording. If the user asks for an exact copy of someone else's video, explain this in one sentence and offer the same style with their own content.
2. **Ask before installing or downloading anything.** Never upload the user's files anywhere.

## Steps

### 0. Check the computer
`node scripts/doctor.mjs`. If something is missing, show the user the exact command and ask.

### 1. Get the material
Needed: a reference video **file**, and what the new video is about. Optional: a voice recording, their own footage, images, logo, brand colours. Reference is only a link? Ask for the file. No reference? Use `template/style.json` and design a style from their description.
Ask only for what is missing, in one message. If they gave a topic without a script, write a short script and continue.

### 2. Measure the reference
`node scripts/analyze.mjs "<video>" "<work>/reference"`

It writes `report.json`, `style.json`, `sheet.jpg` (one picture per shot), `shots/` and `transition_*.jpg`. **Open `sheet.jpg`, every transition picture and three or four of the shots.** Numbers cannot see fonts, composition or character. Then correct `style.json` using `docs/STYLE.md`: colours, font, background, caption look and place, transition, spring, glow.

Tell the user the recipe in five to eight short lines: colours, font feel, rhythm, movement, transitions, captions, sound. Say what cannot be matched (filmed scenes, detailed 3D, hand-drawn animation) before you build, not after.

### 3. Create the project
`node scripts/new.mjs "<folder>" --style "<work>/reference/style.json" [--voice "<recording>"] [--size reel|post|wide] [--seconds 20]`

Long pauses in the recording? `node scripts/voice.mjs "<recording>" "<clean.wav>"` first, and pass the clean file.

### 4. Time the words (only with a voice)
Write what is spoken into `script.txt`, then `node scripts/words.mjs "<folder>" --lang ar`. It prints each caption with its second. Build the scenes on those seconds: a word that matters gets its picture on the same frame. If it says "estimated", check three captions against the voice.

### 5. Write `scenes.js`
Read `docs/KIT.md` once, then replace the template scenes completely.
- Scene length follows the reference's `shotLength`. Its fast parts stay fast.
- One idea per scene, shown as a picture. Do not only repeat the caption as big text.
- Something moves at every moment: an entrance, then a slow camera, then the exit.
- The first second must already be interesting. No logo intro.
- Sounds land on visible events. If the reference has few sounds, use few.
- Keep text inside the middle 86% of the width, and keep the lowest 18% of a reel free, apps cover it.
- For something the kit lacks, draw it with `k.c` (a normal canvas 2D context) in the same style.

### 6. Look, fix, look again
`node scripts/render.mjs "<folder>" --sheet` and open `build/sheet.jpg`. Compare it with the reference sheet side by side. Use `--stills 1.2,4.5` for close looks, `--from 3 --to 6` for a quick moving draft. Fix overlap, cut-off text, weak contrast, empty scenes and anything that looks like a default template. Do at least two rounds.

### 7. Sound, render, check
```
node scripts/sound.mjs  "<folder>"
node scripts/render.mjs "<folder>"
node scripts/check.mjs  "<folder>"
```
Run a long render in the background. Fix every LOOK line, or tell the user why you left it.

### 8. Deliver
Give the MP4 path, the length, and two or three honest lines: what matches the reference, what differs, what you could not check (you cannot hear the sound, so ask the user to listen once).

## Changes later
Change the project files and render again. Voice or `at` times changed? Run `words.mjs` and `sound.mjs` again too. After changing only pictures, `render.mjs` is enough.

## Problems
- Browser not found: set `MONTAJ_BROWSER` to the full path of Chrome or Edge.
- ffmpeg not on the path: set `MONTAJ_FFMPEG` and `MONTAJ_FFPROBE`.
- Slow or heavy computer: `--workers 1`.
- A scene error is printed with its line in `scenes.js`.

## Rights
Keep `LICENSE.txt`, `LICENSE.ar.txt`, `COPYRIGHT.md` and the author lines in this skill. Videos made with it belong to the user, and need no credit.
