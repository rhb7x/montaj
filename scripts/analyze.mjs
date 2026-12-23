// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Measures a reference video: colours, cuts, transitions, motion, sound.
// node analyze.mjs <video> <out-folder>
import fs from 'node:fs';
import path from 'node:path';
import { args, die, ff, ffStream, loudness, pcm, probe, r2, writeJson } from './lib.mjs';

const a = args();
const [video, outArg] = a._;
if (!video) die('usage: node analyze.mjs <video> <out-folder>');
const out = path.resolve(outArg || 'reference');
fs.mkdirSync(path.join(out, 'shots'), { recursive: true });
const info = probe(video);
if (!info.hasVideo) die('this file has no picture');

// ---- picture: small frames, streamed ------------------------------------
const FPS = Math.min(30, Math.max(12, Math.round(info.fps || 25)));
const w = info.width >= info.height ? 128 : 72, h = Math.max(2, Math.round((w * info.height) / info.width / 2) * 2);
const size = w * h * 3;
const luma = [], diff = [], hist = [], samples = [];
let rest = Buffer.alloc(0), prev = null, n = 0;
const every = Math.max(1, Math.round(FPS / 3));

function frame(f) {
  let sum = 0, d = 0;
  const hh = new Float32Array(64);
  for (let i = 0; i < size; i += 3) {
    const r = f[i], g = f[i + 1], b = f[i + 2];
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    hh[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++;
    if (prev) d += Math.abs(r - prev[i]) + Math.abs(g - prev[i + 1]) + Math.abs(b - prev[i + 2]);
    if (n % every === 0 && (i / 3) % 7 === 0) samples.push([r, g, b]);
  }
  luma.push(sum / (w * h)); diff.push(prev ? d / size : 0);
  hist.push(hh.map((v) => v / (w * h)));
  prev = f; n++;
}
await ffStream(['-i', video, '-an', '-vf', `fps=${FPS},scale=${w}:${h}:flags=area`, '-pix_fmt', 'rgb24', '-f', 'rawvideo'], (c) => {
  rest = Buffer.concat([rest, c]);
  while (rest.length >= size) { frame(Buffer.from(rest.subarray(0, size))); rest = rest.subarray(size); }
}).catch((e) => die('cannot decode the video: ' + e.message));
if (n < 3) die('the video is too short');

// ---- cuts -----------------------------------------------------------------
const hd = (i, j) => { let s = 0; for (let k = 0; k < 64; k++) s += Math.abs(hist[i][k] - hist[j][k]); return s / 2; };
const med = (arr) => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };
const cuts = [];
const gapF = Math.round(FPS * 0.25);
for (let i = 1; i < n; i++) {
  const near = diff.slice(Math.max(1, i - 8), i + 9);
  const strong = diff[i] > Math.max(9, 3 * med(near)) && (hd(i - 1, i) > 0.1 || diff[i] > 28);
  if (!strong) continue;
  const last = cuts[cuts.length - 1];
  if (last && i - last.f < gapF) { if (diff[i] > diff[last.f]) last.f = i; } else cuts.push({ f: i });
}
for (const c of cuts) {
  const win = luma.slice(Math.max(0, c.f - 4), c.f + 5);
  const before = luma[Math.max(0, c.f - 6)], after = luma[Math.min(n - 1, c.f + 6)];
  const lead = Math.max(...diff.slice(Math.max(1, c.f - 4), c.f), 0);
  c.type = Math.max(...win) > Math.max(before, after) + 45 ? 'flash'
    : Math.min(...win) < Math.min(before, after) - 25 && Math.min(...win) < 14 ? 'fade'
      : lead > diff[c.f] * 0.45 ? 'move' : 'cut';
  c.t = r2(c.f / FPS);
}
const edges = [0, ...cuts.map((c) => c.f), n];
const shots = edges.slice(0, -1).map((s, i) => ({ start: r2(s / FPS), end: r2(edges[i + 1] / FPS), len: r2((edges[i + 1] - s) / FPS) }));
const lens = shots.map((s) => s.len);

// ---- colours: k-means ------------------------------------------------------
const step = Math.max(1, Math.floor(samples.length / 9000));
const px = samples.filter((_, i) => i % step === 0);
const dist = (p, q) => 2 * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + 3 * (p[2] - q[2]) ** 2;
let cen = [px[0]];
while (cen.length < 8) { let best = px[0], bd = -1; for (let i = 0; i < px.length; i += 5) { const d = Math.min(...cen.map((c) => dist(px[i], c))); if (d > bd) { bd = d; best = px[i]; } } cen.push(best); }
let count = [];
for (let it = 0; it < 14; it++) {
  const s = cen.map(() => [0, 0, 0, 0]);
  for (const p of px) { let b = 0, bd = Infinity; cen.forEach((c, k) => { const d = dist(p, c); if (d < bd) { bd = d; b = k; } }); s[b][0] += p[0]; s[b][1] += p[1]; s[b][2] += p[2]; s[b][3]++; }
  cen = cen.map((c, k) => (s[k][3] ? [s[k][0] / s[k][3], s[k][1] / s[k][3], s[k][2] / s[k][3]] : c));
  count = s.map((x) => x[3]);
}
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const sat = (c) => { const M = Math.max(...c), m = Math.min(...c); return M ? (M - m) / M : 0; };
const pal = cen.map((c, k) => ({ c, share: count[k] / px.length })).filter((p) => p.share > 0.002).sort((x, y) => y.share - x.share);
const bg = pal[0];
const vivid = pal.filter((p) => Math.max(...p.c) > 70 && dist(p.c, bg.c) > 9000).map((p) => ({ ...p, v: sat(p.c) * (Math.max(...p.c) / 255) * Math.pow(p.share, 0.22) })).sort((x, y) => y.v - x.v);
const accent = vivid[0] || bg, accent2 = vivid.find((p) => dist(p.c, accent.c) > 12000) || accent;
const ink = [...pal].sort((x, y) => Math.abs(lum(y.c) - lum(bg.c)) - Math.abs(lum(x.c) - lum(bg.c)))[0];

// ---- sound ------------------------------------------------------------------
let sound = null;
if (info.hasAudio) {
  const rate = 22050, x = await pcm(video, rate, 1), hop = 220, env = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let k = 1; k < hop; k++) s += (x[i + k] - x[i + k - 1]) ** 2; env.push(Math.log10(1e-7 + s / hop)); }
  const flux = env.map((v, i) => (i ? Math.max(0, v - env[i - 1]) : 0)), dt = hop / rate;
  const mean = flux.reduce((s, v) => s + v, 0) / (flux.length || 1);
  const on = [];
  for (let i = 2; i < flux.length - 2; i++) if (flux[i] > mean * 5 && flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1] && (!on.length || i * dt - on[on.length - 1] > 0.09)) on.push(i * dt);
  let bpm = null, bs = 0, all = 0, cnt = 0;
  for (let b = 70; b <= 170; b++) { const lag = Math.round(60 / b / dt); let s = 0; for (let i = lag; i < flux.length; i++) s += flux[i] * flux[i - lag]; s /= flux.length - lag; all += s; cnt++; if (s > bs) { bs = s; bpm = b; } }
  const hit = cuts.filter((c) => on.some((o) => Math.abs(o - c.t) < 0.09)).length;
  const L = loudness(video);
  sound = { loudness: L.lufs, peak: L.peak, bpm: bs > (all / cnt) * 1.25 ? bpm : null, onsetsPerSecond: r2(on.length / info.duration), cutsWithSoundPercent: cuts.length ? Math.round((100 * hit) / cuts.length) : null };
}

// ---- motion -------------------------------------------------------------------
const near = new Set(cuts.flatMap((c) => [c.f - 1, c.f, c.f + 1]));
const mv = diff.filter((_, i) => i && !near.has(i));
const motion = r2(mv.reduce((s, v) => s + v, 0) / (mv.length || 1)), still = Math.round((100 * mv.filter((v) => v < 0.35).length) / (mv.length || 1));
const types = {};
cuts.forEach((c) => { types[c.type] = (types[c.type] || 0) + 1; });

// ---- pictures for Claude to look at --------------------------------------------
fs.readdirSync(path.join(out, 'shots')).forEach((f) => /^shot_\d+\.jpg$/.test(f) && fs.unlinkSync(path.join(out, 'shots', f)));
let views = shots.filter((s) => s.len > 0.15).map((s) => r2(s.start + s.len * 0.6));
if (views.length < 9) for (let i = 0; views.length < 12; i++) views.push(r2(((i + 0.5) * info.duration) / 12));
views = [...new Set(views)].sort((x, y) => x - y);
if (views.length > 24) views = Array.from({ length: 24 }, (_, i) => views[Math.floor((i * views.length) / 24)]);
const grab = async (t, i) => ffStream(['-y', '-ss', String(Math.min(t, info.duration - 0.1)), '-i', video, '-frames:v', '1', '-vf', "scale='if(gt(iw,ih),960,540)':-2", '-q:v', '3', path.join(out, 'shots', `shot_${String(i + 1).padStart(2, '0')}.jpg`)], () => {}, false);
for (let i = 0; i < views.length; i += 4) await Promise.all(views.slice(i, i + 4).map((t, k) => grab(t, i + k)));
const cols = info.width > info.height ? 3 : 6;
ff(['-framerate', '1', '-i', path.join(out, 'shots', 'shot_%02d.jpg'), '-frames:v', '1', '-vf', `scale=${info.width > info.height ? 480 : 270}:-2,tile=${cols}x${Math.ceil(views.length / cols)}:padding=6:color=gray`, '-q:v', '3', path.join(out, 'sheet.jpg')]);
const moves = cuts.length > 4 ? Array.from({ length: 4 }, (_, i) => cuts[Math.floor((i * cuts.length) / 4)]) : cuts;
moves.forEach((c, i) => ff(['-ss', String(Math.max(0, c.t - 0.2)), '-t', '0.6', '-i', video, '-frames:v', '1', '-vf', `fps=20,scale=${info.width > info.height ? 420 : 200}:-2,tile=${info.width > info.height ? 4 : 10}x${info.width > info.height ? 3 : 1}:padding=4`, '-q:v', '3', path.join(out, `transition_${i + 1}.jpg`)]));

const report = {
  file: path.basename(video), duration: r2(info.duration), width: info.width, height: info.height, fps: info.fps,
  shots, cuts: cuts.map(({ t, type }) => ({ t, type })), transitions: types,
  shotLength: { average: r2(lens.reduce((s, v) => s + v, 0) / lens.length), median: r2(med(lens)), shortest: Math.min(...lens), longest: Math.max(...lens) },
  palette: pal.map((p) => ({ color: hex(p.c), percent: Math.round(p.share * 1000) / 10 })), brightness: Math.round(med(luma)), motion, stillPercent: still, sound, views,
};
writeJson(path.join(out, 'report.json'), report);
const top = Object.entries(types).sort((x, y) => y[1] - x[1])[0]?.[0] || 'cut';
writeJson(path.join(out, 'style.json'), {
  name: path.basename(video).replace(/\.[^.]+$/, ''),
  colors: { bg: hex(bg.c), bg2: hex((pal.find((p) => p !== bg && Math.abs(lum(p.c) - lum(bg.c)) < 60) || bg).c), text: Math.abs(lum(ink.c) - lum(bg.c)) > 110 ? hex(ink.c) : lum(bg.c) > 128 ? '#0A0A0A' : '#FFFFFF', accent: hex(accent.c), accent2: hex(accent2.c) },
  font: { family: 'Cairo', weight: 900, files: [{ family: 'Cairo', weight: 900, file: 'engine:Cairo-Black.ttf' }] },
  look: { background: 'gradient', glow: lum(bg.c) < 60 ? 0.6 : 0, grain: 0.04, radius: 36, stroke: 0 },
  motion: { speed: motion > 6 ? 1.3 : motion < 1.5 ? 0.8 : 1, spring: 0.55, camera: motion > 3 ? 0.6 : 0.3 },
  pace: { shot: r2(med(lens)), transition: { cut: 'cut', flash: 'flash', fade: 'fade', move: 'whip' }[top], transitionLength: 0.3, bpm: sound?.bpm || 100 },
  captions: { show: true, style: 'highlight', y: 0.74, size: 64, words: 4, upper: false },
});
console.log(`Reference: ${info.width}x${info.height}, ${r2(info.duration)}s, ${shots.length} shots, typical shot ${r2(med(lens))}s`);
console.log(`Transitions: ${JSON.stringify(types)}   motion ${motion}   still ${still}%`);
console.log(`Colours: bg ${hex(bg.c)}  accent ${hex(accent.c)}  accent2 ${hex(accent2.c)}`);
console.log(`Sound: ${sound ? JSON.stringify(sound) : 'none'}`);
console.log(`Look at: ${path.join(out, 'sheet.jpg')} and transition_*.jpg, then correct ${path.join(out, 'style.json')}`);
