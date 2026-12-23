// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// Loads the project, then draws any moment of the film on request.
import { makeKit } from './kit.js';

const get = (u, d) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : d));
const cv = document.getElementById('film');

async function boot() {
  const [project, style, captions, clips] = await Promise.all([get('/project/project.json'), get('/project/style.json'), get('/project/captions.json', { words: [] }), get('/project/build/footage.json', {})]);
  const { default: scenes } = await import('/project/scenes.js');
  for (const f of style.font.files || []) {
    const url = f.file.startsWith('engine:') ? '/engine/fonts/' + f.file.slice(7) : '/project/' + f.file;
    document.fonts.add(await new FontFace(f.family, `url("${encodeURI(url)}")`, { weight: String(f.weight || 400) }).load());
  }
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('cannot load ' + src + '. Is the file inside the project folder, and the name right?')); i.src = src; });
  const images = {};
  for (const [id, file] of Object.entries(project.images || {})) images[id] = await load('/project/' + encodeURI(file));

  const W = (cv.width = project.width || 1080), H = (cv.height = project.height || 1920);
  const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); };
  const main = cv.getContext('2d', { alpha: false, willReadFrequently: true }), A = layer(), B = layer();
  const kit = makeKit({ W, H, style, images, captions: captions.words || [] });
  const list = scenes.map((s, i) => ({ ...s, end: scenes[i + 1]?.at ?? project.duration })).filter((s) => s.at < project.duration);
  const frames = {};

  async function clipFrames(t) {
    for (const [id, c] of Object.entries(clips)) {
      const i = Math.min(c.count, Math.max(1, Math.floor((t - c.at) * project.fps + 1e-6) + 1));
      if (t < c.at - 0.5 || t > c.at + c.count / project.fps + 0.5) continue;
      if (frames[id]?.i !== i) frames[id] = { i, img: await load(`/project/build/footage/${id}/${String(i).padStart(5, '0')}.jpg`) };
    }
    kit.frames = Object.fromEntries(Object.entries(frames).map(([k, v]) => [k, v.img]));
  }
  function paint(g, s, t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.clearRect(0, 0, W, H); g.save();
    kit.begin(g, s, t); s.draw(kit, t - s.at, (t - s.at) / (s.end - s.at));
    g.restore();
  }
  window.renderAt = async (t) => {
    await clipFrames(t);
    let i = list.findIndex((s) => t < s.end); if (i < 0) i = list.length - 1;
    const s = list[i], next = list[i + 1], before = list[i - 1];
    const kind = (x) => x.out || style.pace.transition || 'cut';
    const len = (x) => (kind(x) === 'cut' ? 0 : x.outLength || style.pace.transitionLength || 0.3) / 2;
    let from = null, to = null, p = 0, name = 'cut';
    if (next && s.end - t < len(s)) { from = s; to = next; name = kind(s); p = 0.5 - (s.end - t) / len(s) / 2; }
    else if (before && t - s.at < len(before)) { from = before; to = s; name = kind(before); p = 0.5 + (t - s.at) / len(before) / 2; }
    main.setTransform(1, 0, 0, 1, 0, 0); main.globalAlpha = 1; main.filter = 'none'; main.globalCompositeOperation = 'source-over';
    main.fillStyle = style.colors.bg; main.fillRect(0, 0, W, H);
    if (from) {
      if (kit.needsBoth(name)) { paint(A, from, Math.min(t, from.end - 1e-3)); paint(B, to, Math.max(t, to.at)); }
      else paint(p < 0.5 ? A : B, p < 0.5 ? from : to, t);
      kit.transition(main, name, p, A.canvas, B.canvas);
    } else { paint(A, s, t); main.drawImage(A.canvas, 0, 0); }
    kit.begin(main, { at: 0 }, t);
    if (!s.noCaptions) kit.captions(t, s.captionStyle);
    kit.grain(t);
    return true;
  };
  // The finished picture goes straight to the render script on this computer.
  window.sendFrame = async (t, type, name) => { await window.renderAt(t); const b = await new Promise((ok) => cv.toBlob(ok, type, 0.95)); await fetch('/frame/' + name, { method: 'POST', body: b }); return true; };
  window.filmInfo = { duration: project.duration, scenes: list.map((x) => ({ at: x.at, end: x.end })) };
  window.READY = true;
  if (new URLSearchParams(location.search).has('play')) {
    const t0 = performance.now();
    const loop = async () => { await window.renderAt(((performance.now() - t0) / 1000) % project.duration); requestAnimationFrame(loop); };
    loop();
  }
}
boot().catch((e) => { window.FAILED = String(e?.stack || e); });
