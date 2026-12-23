# Montaj

![Montaj: a Claude skill that copies any video style](.github/images/cover.jpg)

Give Claude a video you like. It measures the style and makes a new video in that style from your own content.

Created by **Jamal Almarhabi**: https://jamalalmarhabi.com | [العربية](README.ar.md)

![Four styles drawn by the same skill](.github/images/styles.webp)

**What it does**
- Measures a reference video: colors, cuts, transitions, movement and sound
- Builds new scenes in code: motion graphics, 2D, simple 3D, cartoon, or graphics over your own footage
- Adds timed captions (Arabic and English), sound effects and original music, all made on your computer
- Exports an MP4 for reels, posts or YouTube, then checks it

It gets close to the feel of the reference. It is not an exact copy, and it takes the style only, never someone else's footage, music or logo.

## Install

**With Git**

```text
git clone https://github.com/jmalkynj/montaj ~/.claude/skills/montaj
```

Then ask Claude Code to run `scripts/doctor.mjs` from that folder and tell you what is missing.

**With the ZIP**

1. Download it from [Releases](https://github.com/jmalkynj/montaj/releases/latest) and extract it.
2. Open Claude Code and send:

```text
Install the montaj skill from this folder: [put the folder path here]
Copy the whole folder to ~/.claude/skills/montaj
Then run scripts/doctor.mjs and tell me what my computer is missing. Ask me before downloading anything.
```

3. Start a new session.

Tested on Windows 10. Written to run on Mac and Linux too, not tested there yet.

You need Node.js 22 or newer, FFmpeg, and Chrome or Edge.

## Use

```text
Copy the style of this video and make me one like it: [video path]
Topic: ...
Voice-over: [recording path, optional]
```

Full guide: [English](https://jamalalmarhabi.com/en/articles/reel-studio-claude-skill/) | [العربية](https://jamalalmarhabi.com/articles/reel-studio-claude-skill/)

## Rights

Free for personal and commercial work, and your videos are yours. Selling it, re-uploading it or removing the credits is not allowed. See `LICENSE.txt`.
