// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Makes captions.json: every word with its start, end and caption group.
// node words.mjs <project>             exact times when faster-whisper is installed, estimated otherwise
// node words.mjs <project> --estimate  estimated times only
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { args, die, loadProject, pcm, r2, readJson, segments, SKILL, writeJson } from './lib.mjs';

const a = args(), { root, project, style, build } = loadProject(a._[0]);
if (!project.voice) die('project.json has no "voice". Captions follow a voice recording.');
const voice = path.resolve(root, project.voice), scriptFile = path.join(root, 'script.txt');
if (!fs.existsSync(voice)) die('voice file not found: ' + voice);
const script = fs.existsSync(scriptFile) ? fs.readFileSync(scriptFile, 'utf8').replace(/^\uFEFF/, '').split(/\s+/).filter(Boolean) : [];
const rate = 16000, mono = await pcm(voice, rate, 1), length = mono.length / rate;

function estimate() {
  if (!script.length) die('script.txt is empty. Write the spoken text there, or install faster-whisper to hear it automatically.');
  const seg = segments(mono, rate, { gap: 0.18 }), talk = seg.reduce((s, [x, y]) => s + y - x, 0), weight = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.4, all = script.reduce((s, w) => s + weight(w), 0);
  const at = (p) => { let left = p * talk; for (const [x, y] of seg) { if (left <= y - x + 1e-6) return x + left; left -= y - x; } return seg.at(-1)?.[1] ?? length; };
  let run = 0; return script.map((w) => { const s = at(run / all + 1e-6); run += weight(w); return { w, s, e: Math.max(s + 0.08, at(run / all)) }; });
}
function heard() {
  const out = path.join(build, 'heard.json'), raw = path.join(build, 'heard.f32'); fs.rmSync(out, { force: true }); fs.writeFileSync(raw, Buffer.from(mono.buffer));
  for (const py of ['python', 'python3', 'py']) {
    const r = spawnSync(py, [path.join(SKILL, 'scripts', 'hear.py'), raw, out, '--model', String(a.model || 'small'), ...(a.lang ? ['--lang', a.lang] : []), ...(a.download ? ['--download'] : [])], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    if (r.status === 0 && fs.existsSync(out)) return readJson(out);
    if (r.stdout?.includes('MODEL_MISSING')) { console.log(`faster-whisper is installed but the "${a.model || 'small'}" model is not on this computer (about 500 MB). Ask the user, then add --download.`); return null; }
    if (r.status && r.stderr?.includes('Traceback')) { console.log('faster-whisper failed, using estimated times instead: ' + r.stderr.trim().split('\n').at(-1)); return null; }
  }
  return null;
}
// Keep the script's spelling, borrow the heard times (edit-distance alignment).
function align(sc, hw) {
  const norm = (w) => w.toLowerCase().normalize('NFKD').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}]/gu, '');
  const near = (x, y) => { if (x === y) return 0; if (!x || !y) return 1; const d = Array.from({ length: y.length + 1 }, (_, i) => i); for (let i = 1; i <= x.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= y.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (x[i - 1] !== y[j - 1])); p = q; } } return d[y.length] / Math.max(x.length, y.length); };
  const S = sc.map(norm), H = hw.map((x) => norm(x.w)), D = Array.from({ length: S.length + 1 }, (_, i) => Array.from({ length: H.length + 1 }, (_, j) => (i === 0 ? j * 0.7 : j === 0 ? i * 0.7 : 0)));
  for (let i = 1; i <= S.length; i++) for (let j = 1; j <= H.length; j++) D[i][j] = Math.min(D[i - 1][j - 1] + near(S[i - 1], H[j - 1]) * 1.3, D[i - 1][j] + 0.7, D[i][j - 1] + 0.7);
  const out = sc.map((w) => ({ w })); let i = S.length, j = H.length, good = 0;
  while (i && j) { const n = near(S[i - 1], H[j - 1]); if (Math.abs(D[i][j] - D[i - 1][j - 1] - n * 1.3) < 1e-9) { out[i - 1].s = hw[j - 1].s; out[i - 1].e = hw[j - 1].e; if (n < 0.45) good++; i--; j--; } else if (Math.abs(D[i][j] - D[i - 1][j] - 0.7) < 1e-9) i--; else j--; }
  for (let q = 0; q < out.length; q++) if (out[q].s === undefined) { let z = q; while (z < out.length && out[z].s === undefined) z++; const from = q ? out[q - 1].e : 0, to = z < out.length ? out[z].s : length, n = z - q; for (let m = q; m < z; m++) { out[m].s = from + ((to - from) * (m - q)) / n; out[m].e = from + ((to - from) * (m - q + 1)) / n; } }
  return { words: out, match: sc.length ? good / sc.length : 1 };
}

let words, how;
const h = a.estimate ? null : heard();
if (h) { if (script.length) { const r = align(script, h); words = r.words; how = `heard, ${Math.round(r.match * 100)}% of script.txt matched`; if (r.match < 0.7) console.log('WARNING: the recording and script.txt differ a lot. Read build/heard.json and correct script.txt.'); } else { words = h; how = 'heard, no script.txt: check the spelling'; } }
else { words = estimate(); how = 'estimated from pauses. Check a few captions against the voice.'; }
const max = style.captions?.words || 4; let g = 0, n = 0;
words.forEach((w, i) => { const p = words[i - 1]; if (p && (n >= max || w.s - p.e > 0.35 || /[.!?؟،,:؛]$/.test(p.w))) { g++; n = 0; } n++; w.g = g; });
words.forEach((w, i) => { const q = words[i + 1]; if (q && w.e > q.s) w.e = Math.max(w.s + 0.05, q.s); });
writeJson(path.join(root, 'captions.json'), { how, words: words.map((w) => ({ w: w.w.replace(/[،,.؛:]+$/, ''), s: r2(w.s), e: r2(w.e), g: w.g })) });
console.log(`captions.json: ${words.length} words, ${g + 1} captions (${how}). Voice is ${r2(length)}s, project.json duration is ${project.duration}s.`);
const lines = []; words.forEach((w) => { (lines[w.g] ||= { s: w.s, t: [] }).t.push(w.w); }); lines.forEach((l) => console.log(`  ${l.s.toFixed(2).padStart(6)}  ${l.t.join(' ')}`));
