// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Measures the finished film before it is delivered. node check.mjs <project>
import fs from 'node:fs';
import path from 'node:path';
import { args, ff, loadProject, loudness, probe, r2, readJson } from './lib.mjs';
const { root, project } = loadProject(args()._[0]), file = path.join(root, `${project.name || 'reel'}.mp4`), i = probe(file); let bad = 0;
const say = (ok, n, t) => { if (!ok) bad++; console.log(`${ok ? 'OK   ' : 'LOOK '} ${n}: ${t}`); };
say(i.width === project.width && i.height === project.height, 'size', `${i.width}x${i.height} at ${i.fps} fps`);
say(Math.abs(i.duration - project.duration) < 0.12, 'length', `${r2(i.duration)}s, planned ${project.duration}s`);
const log = ff(['-i', file, '-an', '-vf', 'scale=270:-2,blackdetect=d=0.25:pix_th=0.06,freezedetect=n=-58dB:d=1.2', '-f', 'null', '-']);
const black = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => `${r2(+m[1])}-${r2(+m[2])}`), still = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => r2(+m[1]));
say(!black.length, 'black moments', black.join(', ') || 'none'); say(!still.length, 'picture stops moving', still.map((v) => 'from ' + v + 's').join(', ') || 'never for more than 1.2s');
if (i.hasAudio) { const l = loudness(file); say(l.lufs > -16.5 && l.lufs < -12.5, 'loudness', `${l.lufs} LUFS`); say(l.peak < -0.5, 'peak', `${l.peak} dB`); } else say(false, 'sound', 'the film has no sound. Run sound.mjs, then render again');
const w = readJson(path.join(root, 'captions.json'), { words: [] }).words;
if (project.voice) say(w.length > 0, 'captions', w.length ? `${w.length} words` : 'none. Run words.mjs');
if (w.length) say(w.at(-1).e <= project.duration + 0.05, 'last word fits', `${w.at(-1).e}s`);
console.log(bad ? `\n${bad} thing(s) to look at.` : '\nEverything measured is fine. Now look at the sheet with your own eyes.');
