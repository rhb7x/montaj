// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Shortens long pauses in a voice recording. The original file is never touched.
// node voice.mjs <recording> <out.wav> [--pause 0.25]
import { args, die, ff, pcm, r2, segments, writeWav } from './lib.mjs';
const a = args(), [src, out] = a._; if (!src || !out) die('usage: node voice.mjs <recording> <out.wav> [--pause 0.25]');
const rate = 48000, keep = Number(a.pause || 0.25), x = await pcm(src, rate, 2, 'highpass=f=70'), mono = new Float32Array(x.length / 2); for (let i = 0; i < mono.length; i++) mono[i] = (x[i * 2] + x[i * 2 + 1]) / 2;
const seg = segments(mono, rate, { gap: Math.max(0.3, keep) }); if (!seg.length) die('no speech found in this file');
const pad = keep / 2, parts = seg.map(([s, e]) => [Math.max(0, Math.round((s - pad) * rate)), Math.min(mono.length, Math.round((e + pad) * rate))]), y = new Float32Array(parts.reduce((s, [b, e]) => s + (e - b) * 2, 0)), fade = Math.round(rate * 0.012); let o = 0;
for (const [b, e] of parts) for (let i = b; i < e; i++) { const g = Math.min(1, (i - b) / fade, (e - i) / fade); y[o++] = x[i * 2] * g; y[o++] = x[i * 2 + 1] * g; }
writeWav(out, y, rate); console.log(`${r2(mono.length / rate)}s -> ${r2(y.length / 2 / rate)}s, ${seg.length} spoken parts kept in full: ${out}`);
