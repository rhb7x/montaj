// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// node render.mjs <project>                 full film -> build/picture.mp4, then joined with sound
// node render.mjs <project> --stills 1,4.5  pictures only
// node render.mjs <project> --sheet         one contact sheet of the whole film
// node render.mjs <project> --from 2 --to 6 quick draft of a part, half size
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { args, die, ff, FFMPEG, findBrowser, loadProject, probe, SKILL, tmpDir, writeJson } from './lib.mjs';

const a = args();
const { root, project, build } = loadProject(a._[0]);
const fps = project.fps || 30, total = Math.round(project.duration * fps);
const chrome = findBrowser() || die('Chrome or Edge was not found. Run doctor.mjs');

// ---- footage becomes numbered pictures (kept between runs) ----
const clips = {};
for (const c of project.footage || []) {
  const src = path.resolve(root, c.file), dir = path.join(build, 'footage', c.id), st = fs.existsSync(src) ? fs.statSync(src) : die('footage not found: ' + src);
  const need = Math.min(c.duration || 1e9, probe(src).duration - (c.from || 0)), key = [c.file, st.size, st.mtimeMs, c.from || 0, need, fps].join('|'), mark = path.join(dir, 'done.txt');
  if (!fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== key) {
    console.log(`Reading footage "${c.id}"...`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    ff(['-ss', String(c.from || 0), '-t', String(need), '-i', src, '-an', '-vf', `fps=${fps},scale='min(1440,iw)':-2`, '-q:v', '3', path.join(dir, '%05d.jpg')]); fs.writeFileSync(mark, key);
  }
  clips[c.id] = { at: c.at || 0, count: fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length };
}
writeJson(path.join(build, 'footage.json'), clips);

// ---- a small server that only this computer can reach ----
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff2': 'font/woff2' };
const inbox = new Map();
const server = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/frame/')) {
    const parts = []; q.on('data', (d) => parts.push(d)); q.on('end', () => { inbox.set(q.url.slice(7), Buffer.concat(parts)); r.end('ok'); }); return;
  }
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), base = u.startsWith('/engine/') ? path.join(SKILL, 'engine') : u.startsWith('/project/') ? root : null;
  const f = base && path.resolve(base, '.' + u.replace(/^\/(engine|project)/, ''));
  if (!f || !(f + path.sep).startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/engine/film.html`;

// ---- browser, driven directly ----
const profile = tmpDir('montaj-');
const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let ws, done = false;
async function close() { if (done) return; done = true; try { await Promise.race([send('Browser.close'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* closing */ } server.close(); for (let i = 0; i < 30 && proc.exitCode === null && proc.signalCode === null; i++) { if (i === 15) proc.kill(); await new Promise((r) => setTimeout(r, 100)); } for (let i = 0; i < 12 && fs.existsSync(profile); i++) { try { fs.rmSync(profile, { recursive: true, force: true }); } catch { await new Promise((r) => setTimeout(r, 250)); } } }
const fail = async (m) => { await close(); die(m); };
let id = 0; const wait = new Map();
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const i = ++id; wait.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const portFile = path.join(profile, 'DevToolsActivePort');
for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
if (!fs.existsSync(portFile)) await fail('the browser did not start');
await new Promise((r) => setTimeout(r, 100));
const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('cannot talk to the browser')); }).catch((e) => fail(e.message));
ws.onmessage = (m) => { const j = JSON.parse(m.data), w = j.id && wait.get(j.id); if (w) { wait.delete(j.id); j.error ? w.no(new Error(j.error.message)) : w.ok(j.result); } };
ws.onclose = (e) => { for (const w of wait.values()) w.no(new Error(`the browser closed the connection (${e.code} ${e.reason || ''})`)); wait.clear(); };
let shot = 0;
const grab = async (run, t, type = 'image/jpeg') => { const n = String(++shot); await run(`sendFrame(${t.toFixed(5)},'${type}','${n}')`); const b = inbox.get(n); inbox.delete(n); if (!b?.length) throw new Error('empty picture at ' + t); return b; };
async function page() {
  const { targetId } = await send('Target.createTarget', { url }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (let i = 0; i < 300; i++) { const s = await run('window.FAILED ? "!" + FAILED : window.READY ? "ok" : ""').catch(() => ''); if (s === 'ok') return run; if (s) throw new Error('the film could not load:\n' + s.slice(1)); await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('the film did not load in 30 seconds');
}

try {
  if (a.stills || a.sheet || a.cover) {
    const run = await page(), dir = path.join(build, a.sheet ? 'sheet' : 'stills'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n = Math.min(24, Math.max(8, Math.round(project.duration * 0.8))), times = a.sheet ? Array.from({ length: n }, (_, i) => ((i + 0.5) * project.duration) / n) : String(a.stills || a.cover).split(',').map(Number);
    let i = 0;
    for (const t of times) { const f = path.join(dir, a.sheet ? `${String(++i).padStart(2, '0')}.png` : `t${t.toFixed(2)}.png`); fs.writeFileSync(f, await grab(run, t, 'image/png')); if (!a.sheet) console.log(f); }
    if (a.sheet) { const out = path.join(build, 'sheet.jpg'), c = project.width > project.height ? 3 : 6; ff(['-framerate', '1', '-i', path.join(dir, '%02d.png'), '-frames:v', '1', '-vf', `scale=${c === 3 ? 480 : 270}:-2,tile=${c}x${Math.ceil(n / c)}:padding=6:color=gray`, '-q:v', '3', out]); console.log(`${out}   (times: ${times.map((t) => t.toFixed(1)).join(', ')})`); }
  } else {
    const draft = a.from !== undefined || a.to !== undefined, first = Math.round((a.from || 0) * fps), last = Math.min(total, Math.round((a.to || project.duration) * fps)), count = last - first;
    if (count < 1) throw new Error('nothing to render: check --from and --to');
    const workers = Math.max(1, Math.min(Number(a.workers) || Math.min(4, Math.floor(os.cpus().length / 3)), Math.ceil(count / fps))), per = Math.ceil(count / workers), parts = []; let made = 0; const t0 = Date.now();
    const tick = setInterval(() => console.log(`  ${Math.round((100 * made) / count)}%  ${made}/${count} frames`), 10000);
    try {
      await Promise.all(Array.from({ length: workers }, async (_, w) => {
        const s = first + w * per, e = Math.min(last, s + per); if (s >= e) return; const file = path.join(build, `part_${w}.mp4`); parts[w] = file; const run = await page();
        const enc = spawn(FFMPEG, ['-hide_banner', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-vf', `${draft ? 'scale=iw/2:-2,' : ''}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'medium', '-crf', draft ? '26' : '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360', file], { stdio: ['pipe', 'ignore', 'pipe'] });
        let err = ''; enc.stderr.on('data', (d) => { err += d; }); enc.stdin.on('error', () => {}); const end = new Promise((ok, no) => enc.on('close', (c) => (c ? no(new Error('encoder: ' + err.slice(-400))) : ok())));
        for (let f = s; f < e; f++) { const b = await grab(run, f / fps); if (!enc.stdin.write(b)) await Promise.race([new Promise((r) => enc.stdin.once('drain', r)), end]); made++; }
        enc.stdin.end(); await end;
      }));
    } finally { clearInterval(tick); }
    const list = path.join(build, 'parts.txt'); fs.writeFileSync(list, parts.filter(Boolean).map((f) => `file '${path.basename(f)}'`).join('\n'));
    const picture = path.join(build, draft ? 'draft_picture.mp4' : 'picture.mp4'); ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', picture]); parts.forEach((f) => fs.rmSync(f)); fs.rmSync(list);
    const mix = path.join(build, 'mix.wav'), out = draft ? path.join(build, 'draft.mp4') : path.join(root, `${project.name || 'reel'}.mp4`), hasMix = fs.existsSync(mix);
    ff(['-i', picture, ...(hasMix ? ['-ss', String(first / fps), '-i', mix] : []), '-map', '0:v', ...(hasMix ? ['-map', '1:a'] : []), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', String(count / fps), '-movflags', '+faststart', out]);
    console.log(`Done in ${Math.round((Date.now() - t0) / 1000)}s: ${out}${hasMix ? '' : '   (no sound: run sound.mjs first)'}`);
  }
  await close();
} catch (e) { await fail(e.message); }
