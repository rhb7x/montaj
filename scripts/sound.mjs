// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Builds build/mix.wav: voice + sound effects + music. All effects and music are
// calculated here from scratch, so there is no sound file to license.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { args, die, ff, loadProject, loudness, pcm, r2, writeWav } from './lib.mjs';

const a = args(), { root, project, style, build } = loadProject(a._[0]);
const R = 48000, N = Math.ceil(project.duration * R), TAU = Math.PI * 2, L = new Float32Array(N), Q = new Float32Array(N), ML = new Float32Array(N), MR = new Float32Array(N);
let seed = [...(project.name || 'montaj')].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, noise = () => rnd() * 2 - 1;
const put = (bl, br, at, dur, gain, pan, fn) => { const s = Math.round(at * R), n = Math.round(dur * R), gl = gain * Math.cos(((pan + 1) * Math.PI) / 4) * 1.41, gr = gain * Math.sin(((pan + 1) * Math.PI) / 4) * 1.41; for (let i = 0; i < n; i++) { const v = fn(i / R, i / n), j = s + i; if (j >= 0 && j < N) { bl[j] += v * gl; br[j] += v * gr; } } };
// swept band-pass noise
const sweep = (f0, f1, q = 1.4) => { let lo = 0, bp = 0; return (p) => { const f = f0 * (f1 / f0) ** p, k = 2 * Math.sin((Math.PI * Math.min(f, 9000)) / R); const hi = noise() - lo - bp / q; bp += k * hi; lo += k * bp; return bp; }; };
const tone = (f) => { let ph = 0; return (t, p) => { ph += (TAU * f(t, p)) / R; return Math.sin(ph); }; };
export const FX = {
  whoosh: { lead: 0.22, dur: 0.5, make: () => { const s = sweep(300, 4200, 1.1); return (t, p) => s(p < 0.5 ? p * 2 : 2 - p * 2) * Math.sin(Math.PI * p) ** 2 * 0.9; } },
  swish: { lead: 0.09, dur: 0.22, make: () => { const s = sweep(1500, 7000, 1.6); return (t, p) => s(p) * Math.sin(Math.PI * p) ** 1.5 * 0.55; } },
  hit: { lead: 0, dur: 0.9, make: () => { const s = tone((t) => 46 + 120 * Math.exp(-t * 26)), n = sweep(2500, 200, 0.9); return (t, p) => (s(t, p) * Math.exp(-t * 5.5) + n(p) * Math.exp(-t * 34) * 0.7) * (1 - p) * 0.95; } },
  pop: { lead: 0, dur: 0.13, make: () => { const s = tone((t) => 380 + 700 * Math.min(1, t * 22)); return (t, p) => s(t, p) * Math.exp(-t * 34) * Math.min(1, t * 700) * 0.6; } },
  click: { lead: 0, dur: 0.05, make: () => { const s = sweep(5200, 2400, 3); return (t) => s(0) * Math.exp(-t * 190) * 0.9; } },
  type: { lead: 0, dur: 0.06, make: () => { const s = sweep(2600, 1400, 2.4); return (t) => s(0.4) * Math.exp(-t * 120) * 0.6; } },
  riser: { lead: 1.1, dur: 1.15, make: () => { const s = sweep(250, 6000, 1.8), o = tone((t, p) => 120 * 4 ** p); return (t, p) => (s(p) * 0.6 + o(t, p) * 0.14) * p ** 2.2 * (p > 0.96 ? (1 - p) / 0.04 : 1); } },
  chime: { lead: 0, dur: 1.5, make: () => { const o = [1318.5, 1975.5, 2637, 3951].map((f) => tone(() => f)); return (t, p) => o.reduce((v, f, i) => v + f(t, p) * Math.exp(-t * (3 + i * 1.8)) / (i + 1.5), 0) * Math.min(1, t * 400) * 0.3 * (1 - p); } },
  error: { lead: 0, dur: 0.4, make: () => { const o = tone((t) => (t < 0.17 ? 196 : 147)); return (t, p) => Math.tanh(o(t, p) * 2.6) * 0.28 * Math.min(1, t * 200, (1 - p) * 12); } },
  glitch: { lead: 0.05, dur: 0.24, make: () => { let f = 400; const o = tone(() => f); return (t, p) => { if (Math.floor(t * R) % 960 === 0) f = 200 + rnd() * 2600; return Math.sign(o(t, p)) * 0.14 * (1 - p); }; } },
};
const scenes = (await import(pathToFileURL(path.join(root, 'scenes.js')).href + `?${Date.now()}`)).default.filter((s) => s.at < project.duration);
const auto = { flash: 'hit', whip: 'whoosh', zoom: 'whoosh', fade: null, glitch: 'glitch', push: 'whoosh', wipe: 'swish', circle: 'swish', cut: 'swish' }, cues = [];
scenes.forEach((s, i) => { const nx = scenes[i + 1]; if (nx) { const n = s.outSound !== undefined ? s.outSound : auto[s.out || style.pace.transition || 'cut']; if (n) cues.push({ t: nx.at, name: n, gain: 0.8 }); } (s.sfx || []).forEach(([t, name, gain = 1]) => cues.push({ t: s.at + t, name, gain })); });
for (const c of cues) { const f = FX[c.name]; if (!f) die(`unknown sound "${c.name}". Available: ${Object.keys(FX).join(', ')}`); put(L, Q, c.t - f.lead, f.dur, c.gain * (project.sfxLevel ?? 0.42), (rnd() - 0.5) * 0.5, f.make()); }

// ---- music ----
const mu = { mode: 'auto', mood: 'bright', level: 0.3, ...project.music }, bpm = mu.bpm || style.pace.bpm || 100, beat = 60 / bpm;
if (mu.mode === 'file') { const x = await pcm(path.resolve(root, mu.file), R, 2); for (let i = 0; i < N; i++) { const j = (i * 2) % x.length; ML[i] = x[j]; MR[i] = x[j + 1]; } }
if (mu.mode === 'auto') {
  const sets = { bright: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], dark: [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 20]], calm: [[0, 7, 12, 16], [5, 12, 16, 21], [9, 12, 16, 19], [7, 14, 17, 21]] };
  const prog = sets[mu.mood] || sets.bright, root0 = 110 * 2 ** (Math.floor(rnd() * 7) / 12), hz = (n) => root0 * 2 ** (n / 12), bar = beat * 4, pattern = Array.from({ length: 8 }, () => Math.floor(rnd() * 4));
  for (let b = 0; b * bar < project.duration; b++) {
    const ch = prog[b % 4], t0 = b * bar;
    ch.forEach((n, i) => put(ML, MR, t0, bar * 1.15, 0.09, i / 2 - 0.75, ((o, o2) => (t, p) => (o(t, p) + o2(t, p) * 0.6) * Math.min(1, t * 2.2, (1 - p) * 5))(tone(() => hz(n)), tone((t) => hz(n) * 2.004 + Math.sin(t * 5)))));
    put(ML, MR, t0, bar, 0.2, 0, ((o) => (t, p) => o(t, p) * Math.min(1, t * 40, (1 - p) * 8) * (0.6 + 0.4 * Math.exp(-((t % beat) * 6))))(tone(() => hz(ch[0] - 12))));
    if (mu.mood !== 'calm') for (let q = 0; q < 8; q++) { const t = t0 + (q * beat) / 2; put(ML, MR, t, 0.5, 0.11, q % 2 ? 0.45 : -0.45, ((o) => (u) => o(u) * Math.exp(-u * 9) * Math.min(1, u * 300))(tone(() => hz(ch[pattern[q]] + 12)))); if (b > 0 && q % 2) put(ML, MR, t, 0.06, 0.09, 0.2, ((s) => (u) => s(0) * Math.exp(-u * 70))(sweep(7000, 7000, 1.2))); }
    if (b > 0 && mu.mood !== 'calm') for (let q = 0; q < 4; q++) put(ML, MR, t0 + q * beat, 0.3, 0.3, 0, ((o) => (u, p) => o(u, p) * Math.exp(-u * 13) * (1 - p))(tone((u) => 48 + 95 * Math.exp(-u * 34))));
  }
}
// ---- voice, and music that steps back while someone is speaking ----
let V = null; const duck = new Float32Array(N).fill(1);
if (project.voice) {
  const f = path.resolve(root, project.voice); if (!fs.existsSync(f)) die('voice file not found: ' + f);
  const lv = loudness(f).lufs; V = await pcm(f, R, 2, `highpass=f=70,volume=${Number.isFinite(lv) ? (-18 - lv).toFixed(2) : 0}dB,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2`);
  const at = Math.round((project.voiceAt || 0) * R); if (V.length / 2 + at > N + R * 0.1) console.log(`WARNING: the voice is ${r2(V.length / 2 / R)}s, longer than the film (${project.duration}s). Its end will be cut.`);
  let e = 0; for (let i = 0; i < N; i++) { const j = (i - at) * 2, v = j >= 0 && j < V.length ? Math.max(Math.abs(V[j]), Math.abs(V[j + 1])) : 0; e = v > e ? e + (v - e) * 0.004 : e * 0.99993; duck[i] = 1 - 0.62 * Math.min(1, e / 0.06); }
}
const out = new Float32Array(N * 2), fadeOut = R * 1.2, off = Math.round((project.voiceAt || 0) * R) * 2, lvl = mu.mode === 'none' ? 0 : mu.level * (mu.mode === 'file' ? 1.2 : 1);
for (let i = 0; i < N; i++) { const m = lvl * duck[i] * Math.min(1, i / (R * 0.3), (N - i) / fadeOut), s = 0.55 + 0.45 * duck[i], j = i * 2 - off, inV = V && j >= 0 && j < V.length; out[i * 2] = ML[i] * m + L[i] * s + (inV ? V[j] : 0); out[i * 2 + 1] = MR[i] * m + Q[i] * s + (inV ? V[j + 1] : 0); }
let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v)); if (peak > 0.98) for (let i = 0; i < out.length; i++) out[i] *= 0.98 / peak;
const raw = path.join(build, 'raw.wav'), mix = path.join(build, 'mix.wav'); writeWav(raw, out, R);
let gain = -14 - loudness(raw).lufs; if (!Number.isFinite(gain)) gain = 0;
for (let i = 0; i < 3; i++) { ff(['-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.82:level=false:attack=4:release=60`, '-ar', String(R), mix]); const d = -14 - loudness(mix).lufs; if (!Number.isFinite(d) || Math.abs(d) < 0.4) break; gain += d; }
fs.rmSync(raw); const e = loudness(mix); console.log(`${mix}: ${e.lufs} LUFS, peak ${e.peak} dB, ${cues.length} sound effects, voice: ${project.voice ? 'yes' : 'no'}, music: ${mu.mode}`);
