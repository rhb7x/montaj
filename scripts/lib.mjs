// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const isWin = process.platform === 'win32';

const tool = (name) => process.env[`MONTAJ_${name.toUpperCase()}`] || name;
export const FFMPEG = tool('ffmpeg');
export const FFPROBE = tool('ffprobe');

export function die(msg) { console.error('ERROR: ' + msg); process.exit(1); }
export const readJson = (f, fallback) => {
  if (!fs.existsSync(f)) { if (fallback !== undefined) return fallback; die('missing file: ' + f); }
  try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); }
  catch (e) { die(`${f} is not valid JSON: ${e.message}`); }
};
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
export const r2 = (n) => Math.round(n * 100) / 100;

/** "a b --x 1 --flag" -> { _: ['a','b'], x: '1', flag: true } */
export function args(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) o[k] = argv[++i]; else o[k] = true;
    } else o._.push(argv[i]);
  }
  return o;
}

export function ff(list, { quiet = true } = {}) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostdin', '-y', ...list], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) die('ffmpeg could not start: ' + r.error.message);
  if (r.status !== 0) die('ffmpeg failed:\n' + r.stderr.split('\n').slice(-8).join('\n'));
  if (!quiet) console.log(r.stderr);
  return r.stderr;
}

/** Run ffmpeg without blocking; with pipe, its stdout goes to onChunk(Buffer). */
export function ffStream(list, onChunk, pipe = true) {
  return new Promise((res, rej) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-v', 'error', ...list, ...(pipe ? ['pipe:1'] : [])], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.stdout.on('data', onChunk);
    p.on('error', rej);
    p.on('close', (c) => (c ? rej(new Error(err.slice(-600))) : res()));
  });
}

export function probe(file) {
  if (!fs.existsSync(file)) die('file not found: ' + file);
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) die('cannot read media file: ' + file);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find((s) => s.codec_type === 'video');
  const a = j.streams.find((s) => s.codec_type === 'audio');
  const rate = (s) => { const [n, d] = (s || '0/1').split('/').map(Number); return d ? n / d : 0; };
  let w = v?.width || 0, h = v?.height || 0;
  const rot = Math.abs(Number(v?.side_data_list?.find((s) => s.rotation !== undefined)?.rotation || v?.tags?.rotate || 0));
  if (rot === 90 || rot === 270) [w, h] = [h, w];
  return { duration: Number(j.format.duration || v?.duration || a?.duration || 0), width: w, height: h, fps: r2(rate(v?.avg_frame_rate) || rate(v?.r_frame_rate)), hasVideo: !!v, hasAudio: !!a };
}

/** Decode to interleaved Float32 samples. */
export async function pcm(file, rate = 48000, channels = 2, filter) {
  const parts = [];
  await ffStream(['-i', file, '-vn', ...(filter ? ['-af', filter] : []), '-ac', String(channels), '-ar', String(rate), '-f', 'f32le'], (d) => parts.push(d));
  const b = Buffer.concat(parts);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length - (b.length % 4))));
}

export function writeWav(file, data, rate = 48000, channels = 2) {
  const b = Buffer.alloc(44 + data.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(channels, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * channels * 2, 28); b.writeUInt16LE(channels * 2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(file, b);
}

export function loudness(file) {
  const out = ff(['-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const tail = out.slice(out.lastIndexOf('Summary:'));
  return { lufs: Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(tail)?.[1] ?? NaN), peak: Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(tail)?.[1] ?? NaN) };
}

/** Speech (or sound) segments in seconds, from the loudness envelope. */
export function segments(mono, rate, { gap = 0.28, min = 0.08 } = {}) {
  const hop = Math.round(rate * 0.01), env = [];
  for (let i = 0; i + hop <= mono.length; i += hop) { let s = 0; for (let k = 0; k < hop; k++) s += mono[i + k] ** 2; env.push(Math.sqrt(s / hop)); }
  const sorted = [...env].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.9)] || 0, floor = sorted[Math.floor(sorted.length * 0.05)] || 0;
  const th = Math.max(floor * 2.5, loud * 0.07, 1e-4);
  const out = [];
  let st = -1, last = -1;
  env.forEach((v, i) => {
    if (v > th) { if (st < 0) st = i; last = i; }
    else if (st >= 0 && (i - last) * 0.01 > gap) { out.push([st * 0.01, (last + 1) * 0.01]); st = -1; }
  });
  if (st >= 0) out.push([st * 0.01, (last + 1) * 0.01]);
  return out.filter(([a, b]) => b - a >= min);
}

export function findBrowser() {
  const env = process.env.MONTAJ_BROWSER;
  if (env && fs.existsSync(env)) return env;
  const list = isWin
    ? ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map((k) => process.env[k]).filter(Boolean)
      .flatMap((d) => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe'), path.join(d, 'BraveSoftware/Brave-Browser/Application/brave.exe')])
    : process.platform === 'darwin'
      ? ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`)
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap((n) => [`/usr/bin/${n}`, `/snap/bin/${n}`]);
  return list.find((f) => fs.existsSync(f)) || null;
}

export function loadProject(dir) {
  const root = path.resolve(dir || '.');
  if (!fs.existsSync(path.join(root, 'project.json'))) die(`no project.json in ${root}. Create a project first: node scripts/new.mjs <folder>`);
  const project = readJson(path.join(root, 'project.json'));
  const style = readJson(path.join(root, 'style.json'));
  fs.mkdirSync(path.join(root, 'build'), { recursive: true });
  return { root, project, style, build: path.join(root, 'build') };
}
export const tmpDir = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
