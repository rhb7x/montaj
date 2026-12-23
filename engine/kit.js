// Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
// Copyright (c) 2026 Jamal Almarhabi. See LICENSE.txt
// The drawing kit. Every function takes the current scene time from k.t.
const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const ease = {
  linear: (p) => p, in: (p) => p ** 3, out: (p) => 1 - (1 - p) ** 3, expo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
  inOut: (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
};
const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFEFF]/;
const rgb = (h) => { const s = h.replace('#', ''); const f = s.length === 3 ? [...s].map((c) => c + c).join('') : s; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };

export function makeKit({ W, H, style, images, captions }) {
  const S = style, C = S.colors, U = Math.min(W, H) / 1080, speed = S.motion.speed || 1;
  const k = { W, H, U, S, C, ease, lerp, clamp, images, frames: {}, c: null, t: 0, T: 0 };
  k.begin = (g, scene, T) => { k.c = g; k.scene = scene; k.T = T; k.t = T - scene.at; };
  k.color = (v) => C[v] || v || C.text;
  k.alpha = (v, a) => `rgba(${rgb(k.color(v)).join(',')},${a})`;
  k.mix = (a, b, p) => { const x = rgb(k.color(a)), y = rgb(k.color(b)); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p))).join(',')})`; };
  k.rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---- time ----
  k.in = (at = 0, dur = 0.5, e = 'expo') => ease[e](clamp((k.t - at) / (dur / speed)));
  k.out = (at, dur = 0.3) => 1 - ease.in(clamp((k.t - at) / dur));
  k.spring = (at = 0, dur = 0.7, amount = S.motion.spring ?? 0.5) => {
    const p = clamp((k.t - at) / (dur / speed)); if (p <= 0) return 0; if (p >= 1) return 1;
    return 1 - Math.exp(-6 * p) * Math.cos(p * TAU * (0.6 + amount)) * (1 - p);
  };
  k.wave = (hz = 0.3, amp = 1, phase = 0) => Math.sin(k.T * TAU * hz + phase) * amp;

  // ---- state ----
  k.at = ({ x = W / 2, y = H / 2, scale = 1, sx, sy, rotate = 0, alpha = 1, skew = 0 }, fn) => {
    const g = k.c; g.save(); g.globalAlpha *= clamp(alpha); g.translate(x, y); g.rotate(rotate); g.transform(1, 0, skew, 1, 0, 0); g.scale(sx ?? scale, sy ?? scale); fn(g); g.restore();
  };
  k.camera = (fn, { zoom = [1, 1 + 0.12 * (S.motion.camera ?? 0.4)], x = [0, 0], y = [0, 0], dur = 4, shake = 0 } = {}) => {
    const p = ease.inOut(clamp(k.t / dur)), z = lerp(zoom[0], zoom[1], p), g = k.c;
    g.save(); g.translate(W / 2 + lerp(x[0], x[1], p) + k.wave(9, shake), H / 2 + lerp(y[0], y[1], p) + k.wave(11, shake, 1)); g.scale(z, z); g.translate(-W / 2, -H / 2); fn(g); g.restore();
  };
  k.glow = (color, blur, fn) => { const g = k.c, n = (S.look.glow ?? 0) * blur * U; g.save(); if (n > 0) { g.shadowColor = k.color(color); g.shadowBlur = n; } fn(g); g.restore(); };

  // ---- backgrounds ----
  k.bg = (kind = S.look.background, o = {}) => {
    const g = k.c, a = k.color(o.color || 'bg'), b = k.color(o.color2 || 'bg2'), ac = o.accent || 'accent';
    g.fillStyle = a; g.fillRect(-W, -H, W * 3, H * 3);
    if (kind === 'gradient' || kind === 'glow') {
      const x = W * (0.5 + 0.18 * Math.sin(k.T * 0.5)), y = H * (0.38 + 0.08 * Math.cos(k.T * 0.4)), q = g.createRadialGradient(x, y, 0, x, y, H * 0.62);
      q.addColorStop(0, kind === 'glow' ? k.alpha(ac, 0.42) : b); q.addColorStop(1, kind === 'glow' ? k.alpha(ac, 0) : a);
      g.fillStyle = q; g.fillRect(-W, -H, W * 3, H * 3);
    }
    if (kind === 'grid' || kind === 'dots') {
      const s = 90 * U, o1 = (k.T * 14 * U) % s; g.strokeStyle = g.fillStyle = k.alpha('text', kind === 'grid' ? 0.07 : 0.16); g.lineWidth = 2 * U;
      for (let x = -s + o1; x < W + s; x += s) for (let y = -s + o1; y < H + s; y += s) kind === 'grid' ? g.strokeRect(x, y, s, s) : (g.beginPath(), g.arc(x, y, 3 * U, 0, TAU), g.fill());
    }
    if (kind === 'paper') for (let i = 0; i < 260; i++) { g.fillStyle = k.alpha('text', 0.025 + 0.03 * k.rnd(i)); g.fillRect(k.rnd(i + 9) * W, k.rnd(i + 77) * H, 60 * k.rnd(i + 5) * U, 2 * U); }
    if (kind === 'rays') k.at({ rotate: k.T * 0.12 }, () => { g.fillStyle = k.alpha(ac, 0.16); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(H * 1.2, -H * 0.14); g.lineTo(H * 1.2, H * 0.14); g.fill(); } });
  };
  let noise = null;
  k.grain = (t) => {
    const n = S.look.grain || 0; if (!n) return;
    if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 256; const q = noise.getContext('2d'), d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = k.rnd(i) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); }
    const g = k.c, f = Math.floor(t * 15), dx = Math.floor(k.rnd(f) * 256), dy = Math.floor(k.rnd(f + 3) * 256);
    g.save(); g.globalAlpha = n; g.globalCompositeOperation = 'overlay'; for (let x = -dx; x < W; x += 256) for (let y = -dy; y < H; y += 256) g.drawImage(noise, x, y); g.restore();
  };

  // ---- text (Arabic, Latin and mixed lines) ----
  const font = (size, weight, family) => `${weight || S.font.weight || 700} ${size}px "${family || S.font.family}", "Segoe UI", Tahoma, Arial, sans-serif`;
  k.setFont = (size, weight, family) => { k.c.font = font(size, weight, family); };
  // Splits text into lines of words, each word with its x centre. Right-to-left lines keep Latin runs in Latin order.
  k.layout = (str, { size, weight, family, maxWidth = W * 0.86, dir }) => {
    const g = k.c; g.font = font(size, weight, family);
    const rtl = dir ? dir === 'rtl' : AR.test(str), space = g.measureText(' ').width, lines = [];
    for (const raw of String(str).split('\n')) {
      let line = [], w = 0;
      for (const s of raw.split(/\s+/).filter(Boolean)) { const ww = g.measureText(s).width; if (line.length && w + space + ww > maxWidth) { lines.push({ words: line, w }); line = []; w = 0; } w += (line.length ? space : 0) + ww; line.push({ s, w: ww }); }
      lines.push({ words: line, w });
    }
    let i = 0;
    for (const L of lines) {
      L.words.forEach((x) => { x.i = i++; });
      let order = L.words;
      if (rtl) { const runs = []; for (const x of L.words) { const lat = !AR.test(x.s) && /[A-Za-z0-9]/.test(x.s), last = runs[runs.length - 1]; if (last && lat && last.lat) last.list.push(x); else runs.push({ lat, list: [x] }); } order = runs.reverse().flatMap((r) => r.list); }
      let x = -L.w / 2; for (const q of order) { q.x = x + q.w / 2; x += q.w + space; }
    }
    return { lines, count: i, rtl, space, width: Math.max(...lines.map((l) => l.w)) };
  };
  // reveal: rise | pop | fade | type | blur | slide | none
  k.text = (str, o = {}) => {
    const g = k.c, size = (o.size || 96) * U, at = o.at || 0, reveal = o.reveal || 'rise', each = (o.each ?? 0.07) / speed, lh = size * (o.lineHeight || 1.25);
    let s = size, L = k.layout(str, { ...o, size, maxWidth: o.maxWidth || W * 0.86 });
    const max = o.maxWidth || W * 0.86; if (L.width > max) { s = (size * max) / L.width; L = k.layout(str, { ...o, size: s, maxWidth: max * 1.01 }); }
    const X = o.x ?? W / 2, Y = o.y ?? H / 2, top = Y - ((L.lines.length - 1) * lh) / 2, hot = [].concat(o.highlight || []);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = L.rtl ? 'rtl' : 'ltr';
    L.lines.forEach((line, li) => {
      const shift = o.align === 'right' ? -line.w / 2 : o.align === 'left' ? line.w / 2 : 0;
      for (const w of line.words) {
        const t0 = at + w.i * each, p = reveal === 'none' ? 1 : reveal === 'pop' ? k.spring(t0, 0.6) : k.in(t0, 0.5); if (p <= 0) continue;
        let dx = 0, dy = 0, z = 1, a = clamp(p * 1.6), blur = 0;
        if (reveal === 'rise') dy = (1 - p) * s * 0.7; if (reveal === 'pop') { z = 0.4 + 0.6 * p; } if (reveal === 'slide') dx = (1 - p) * W * 0.3 * (L.rtl ? 1 : -1); if (reveal === 'blur') blur = (1 - p) * 18 * U; if (reveal === 'type') a = k.t >= t0 ? 1 : 0;
        const is = hot.includes(w.i) || hot.includes(w.s);
        g.save(); g.globalAlpha *= a; g.translate(X + shift + w.x + dx, top + li * lh + dy); g.scale(z, z); g.font = font(s, o.weight, o.family); if (blur) g.filter = `blur(${blur}px)`;
        if (is && o.highlightStyle === 'box') { g.fillStyle = k.color(o.highlightColor || 'accent'); k.round(-w.w / 2 - s * 0.14, -s * 0.6, w.w + s * 0.28, s * 1.2, s * 0.18); g.fill(); }
        const n = (o.glow ?? S.look.glow ?? 0) * s * 0.35; if (n) { g.shadowColor = k.color(o.glowColor || (is ? o.highlightColor || 'accent' : o.color || 'accent')); g.shadowBlur = n; }
        if (o.outline) { g.lineWidth = o.outline * U; g.strokeStyle = k.color(o.outlineColor || 'bg'); g.lineJoin = 'round'; g.strokeText(w.s, 0, 0); }
        g.fillStyle = is && o.highlightStyle !== 'box' ? k.color(o.highlightColor || 'accent') : k.color(o.color || 'text'); g.fillText(w.s, 0, 0); g.restore();
      }
    });
    g.restore(); return { width: L.width, height: L.lines.length * lh, lines: L.lines.length };
  };
  k.captions = (T, own) => {
    const c = { ...S.captions, ...own }; if (!c.show || !captions.length) return;
    let i = captions.findIndex((w) => T < w.e); if (i < 0) i = captions.length - 1;
    const g0 = captions[i].g, group = captions.filter((w) => w.g === g0), a = group[0].s, b = group[group.length - 1].e;
    if (T < a - 0.05 || T > b + 0.25) return;
    const g = k.c, size = (c.size || 64) * U, L = k.layout(group.map((w) => (c.upper ? w.w.toUpperCase() : w.w)).join(' '), { size, maxWidth: W * 0.84 }), lh = size * 1.4, Y = H * (c.y || 0.74), p = clamp((T - a + 0.05) / 0.14), z = 0.9 + 0.1 * ease.out(p);
    g.save(); g.translate(W / 2, Y); g.scale(z, z); g.globalAlpha = p; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = L.rtl ? 'rtl' : 'ltr'; g.font = font(size);
    const hh = L.lines.length * lh;
    if (c.style === 'box') { g.fillStyle = k.alpha(c.boxColor || 'bg', 0.86); k.round(-L.width / 2 - 34 * U, -hh / 2 - 8 * U, L.width + 68 * U, hh + 16 * U, 26 * U); g.fill(); }
    L.lines.forEach((line, li) => line.words.forEach((w) => {
      const src = group[w.i] || group[group.length - 1], on = T >= src.s && T < src.e + 0.06, said = T >= src.s, y = (li - (L.lines.length - 1) / 2) * lh;
      if (c.style === 'word' && !said) return;
      if (c.style === 'highlight' && on) { g.fillStyle = k.color('accent'); k.round(w.x - w.w / 2 - 12 * U, y - size * 0.62, w.w + 24 * U, size * 1.24, 16 * U); g.fill(); }
      if (c.style !== 'box' && c.outline !== 'none') { g.lineWidth = size * 0.16; g.lineJoin = 'round'; g.strokeStyle = k.alpha(c.outline || '#000000', 0.75); if (!(c.style === 'highlight' && on)) g.strokeText(w.s, w.x, y); }
      g.fillStyle = on && c.style !== 'highlight' && c.style !== 'plain' ? k.color('accent') : k.color(c.color || '#FFFFFF'); g.fillText(w.s, w.x, y);
    }));
    g.restore();
  };

  // ---- shapes ----
  k.round = (x, y, w, h, r = S.look.radius * U) => { k.c.beginPath(); k.c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };
  k.card = ({ x = W / 2, y = H / 2, w = 760, h = 420, r, fill = 'bg2', stroke, alpha = 1, at = 0, rotate = 0, shadow = 1, from = 'pop' }, inside) => {
    const p = from === 'none' ? 1 : k.spring(at, 0.7); if (p <= 0) return; w *= U; h *= U;
    k.at({ x, y: y + (from === 'up' ? (1 - p) * H * 0.3 : 0), scale: from === 'pop' ? 0.6 + 0.4 * p : 1, rotate, alpha: clamp(p * 2) * alpha }, (g) => {
      g.save(); if (shadow) { g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 60 * U * shadow; g.shadowOffsetY = 24 * U * shadow; }
      g.fillStyle = k.color(fill); k.round(-w / 2, -h / 2, w, h, r === undefined ? undefined : r * U); g.fill(); g.restore();
      const sw = S.look.stroke || (stroke ? 3 : 0); if (sw) { g.lineWidth = sw * U; g.strokeStyle = k.color(stroke || 'text'); k.round(-w / 2, -h / 2, w, h, r === undefined ? undefined : r * U); g.stroke(); }
      if (inside) { k.round(-w / 2, -h / 2, w, h, r === undefined ? undefined : r * U); g.clip(); inside(g, w, h); }
    });
  };
  k.pill = (str, o = {}) => { const size = (o.size || 46) * U, w = k.layout(str, { size, maxWidth: W }).width / U; k.card({ x: o.x, y: o.y, w: w + (o.size || 46) * 1.5, h: (o.size || 46) * 1.9, r: 999, fill: o.fill || 'accent', at: o.at, shadow: 0.5, stroke: o.stroke }, () => k.text(str, { x: 0, y: 0, size: o.size || 46, color: o.color || '#FFFFFF', reveal: 'none', glow: 0, maxWidth: W * 2 })); };
  k.circle = (x, y, r, fill = 'accent', p = 1) => { if (p <= 0) return; k.c.fillStyle = k.color(fill); k.c.beginPath(); k.c.arc(x, y, Math.max(0, r * p), 0, TAU); k.c.fill(); };
  k.ring = (x, y, r, p = 1, { color = 'accent', width = 18, track = true } = {}) => { const g = k.c; g.lineCap = 'round'; g.lineWidth = width * U; if (track) { g.strokeStyle = k.alpha('text', 0.12); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } if (p > 0) k.glow(color, 40, () => { g.strokeStyle = k.color(color); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(p)); g.stroke(); }); };
  // points: [[x,y],...] drawn as one smooth stroke up to p
  k.line = (pts, p = 1, { color = 'accent', width = 12, arrow = false, smooth = true, dash } = {}) => {
    const g = k.c, all = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c; for (let q = 0; q < 24; q++) { const t = q / 24; all.push(smooth ? [0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)) : [lerp(b[0], c[0], t), lerp(b[1], c[1], t)]); } }
    all.push(pts[pts.length - 1]); const n = Math.max(1, Math.floor(clamp(p) * (all.length - 1))); if (p <= 0) return all[0];
    k.glow(color, 36, () => { g.strokeStyle = g.fillStyle = k.color(color); g.lineWidth = width * U; g.lineCap = g.lineJoin = 'round'; if (dash) g.setLineDash(dash.map((v) => v * U)); g.beginPath(); all.slice(0, n + 1).forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); g.setLineDash([]);
      if (arrow) { const e = all[n], f = all[Math.max(0, n - 3)], r = Math.atan2(e[1] - f[1], e[0] - f[0]), z = width * 2.6 * U; g.beginPath(); g.moveTo(e[0] + Math.cos(r) * z, e[1] + Math.sin(r) * z); g.lineTo(e[0] + Math.cos(r + 2.3) * z, e[1] + Math.sin(r + 2.3) * z); g.lineTo(e[0] + Math.cos(r - 2.3) * z, e[1] + Math.sin(r - 2.3) * z); g.fill(); } });
    return all[n];
  };
  k.check = (x, y, r, at = 0, color = 'accent') => { const p = k.spring(at, 0.5); k.at({ x, y, scale: p }, () => { k.circle(0, 0, r, color); k.line([[-r * 0.42, 0.04 * r], [-r * 0.1, r * 0.36], [r * 0.46, -r * 0.34]], k.in(at + 0.15, 0.3), { color: '#FFFFFF', width: (r / U) * 0.18, smooth: false }); }); };
  k.cross = (x, y, r, at = 0, color = '#FF4D4D') => { const p = k.in(at, 0.35); k.line([[x - r, y - r], [x + r, y + r]], p * 2, { color, smooth: false, width: 16 }); if (p > 0.5) k.line([[x + r, y - r], [x - r, y + r]], p * 2 - 1, { color, smooth: false, width: 16 }); };
  k.counter = (from, to, o = {}) => k.text((o.prefix || '') + Math.round(lerp(from, to, k.in(o.at || 0, o.dur || 1.2, 'out'))).toLocaleString('en-US') + (o.suffix || ''), { reveal: 'none', size: 200, ...o });
  k.bars = (vals, { x = W / 2, y = H * 0.62, w = 760, h = 520, at = 0, color = 'accent', labels } = {}) => { w *= U; h *= U; const m = Math.max(...vals), s = w / vals.length; vals.forEach((v, i) => { const p = k.spring(at + i * 0.1, 0.8), bh = (h * v * p) / m, bx = x - w / 2 + i * s + s * 0.14; k.c.fillStyle = i === vals.length - 1 ? k.color(color) : k.alpha(color, 0.45); k.round(bx, y - bh, s * 0.72, bh, 16 * U); k.c.fill(); if (labels) k.text(labels[i], { x: bx + s * 0.36, y: y + 44 * U, size: 36, reveal: 'none', glow: 0, maxWidth: s }); }); };

  // ---- things ----
  k.phone = ({ x = W / 2, y = H / 2, h = 1000, at = 0, rotate = 0, screen = 'bg2' }, inside) => { const w = h * 0.485; k.card({ x, y, w, h, r: h * 0.075, fill: '#0B0B0F', at, rotate, stroke: '#3A3A44', from: 'up' }, (g, ww, hh) => { const m = 16 * U; g.save(); g.fillStyle = k.color(screen); k.round(-ww / 2 + m, -hh / 2 + m, ww - 2 * m, hh - 2 * m, h * 0.06 * U); g.fill(); g.clip(); inside?.(g, ww - 2 * m, hh - 2 * m); g.restore(); g.fillStyle = '#0B0B0F'; k.round(-ww * 0.16, -hh / 2 + 30 * U, ww * 0.32, 30 * U, 99); g.fill(); }); };
  k.window = ({ x = W / 2, y = H / 2, w = 860, h = 620, at = 0, title = '', rotate = 0, fill = 'bg2' }, inside) => k.card({ x, y, w, h, r: 28, fill, at, rotate, stroke: k.alpha('text', 0.2) }, (g, ww, hh) => { g.fillStyle = k.alpha('text', 0.08); g.fillRect(-ww / 2, -hh / 2, ww, 64 * U); ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => k.circle(-ww / 2 + (40 + i * 34) * U, -hh / 2 + 32 * U, 10 * U, c)); if (title) k.text(title, { x: 0, y: -hh / 2 + 32 * U, size: 26, reveal: 'none', glow: 0 }); g.translate(0, 32 * U); inside?.(g, ww, hh - 64 * U); });
  k.cursor = (path, at = 0, dur = 0.8, click = true) => { const p = k.in(at, dur, 'inOut'), n = path.length - 1, i = Math.min(n - 1, Math.floor(p * n)), q = p * n - i, x = lerp(path[i][0], path[i + 1][0], q), y = lerp(path[i][1], path[i + 1][1], q), d = k.t - at - dur / speed; if (click && d > 0 && d < 0.4) { k.c.globalAlpha = 1 - d / 0.4; k.ring(x, y, (20 + d * 260) * U, 1, { width: 8, track: false }); k.c.globalAlpha = 1; } k.at({ x, y, scale: (click && d > 0 && d < 0.12 ? 0.82 : 1) * 2.6 * U }, (g) => { g.fillStyle = '#FFF'; g.strokeStyle = '#000'; g.lineWidth = 1.6; g.beginPath(); [[0, 0], [0, 26], [7, 20], [12, 31], [17, 29], [12, 18], [21, 18]].forEach((v, j) => (j ? g.lineTo(...v) : g.moveTo(...v))); g.closePath(); g.fill(); g.stroke(); }); };
  const fit = (img, w, h, z = 1, fx = 0.5, fy = 0.5) => { const s = Math.max(w / img.width, h / img.height) * z, sw = w / s, sh = h / s; return [(img.width - sw) * fx, (img.height - sh) * fy, sw, sh]; };
  const picture = (img, { x = W / 2, y = H / 2, w = W / U, h = H / U, r = 0, zoom = 1, focusX = 0.5, focusY = 0.5, alpha = 1, rotate = 0, filter }) => { w *= U; h *= U; k.at({ x, y, alpha, rotate }, (g) => { if (r) { k.round(-w / 2, -h / 2, w, h, r * U); g.clip(); } if (filter) g.filter = filter; g.drawImage(img, ...fit(img, w, h, zoom, focusX, focusY), -w / 2, -h / 2, w, h); }); };
  k.image = (id, o = {}) => { if (!images[id]) throw new Error(`image "${id}" is not listed in project.json > images`); picture(images[id], o); };
  k.footage = (id, o = {}) => { if (k.frames[id]) picture(k.frames[id], o); };
  k.particles = ({ n = 40, color = 'accent', size = 5, rise = 60, alpha = 0.7 } = {}) => { for (let i = 0; i < n; i++) { const y = (((k.rnd(i + 40) * H - k.T * rise * U * (0.4 + k.rnd(i))) % H) + H) % H; k.c.globalAlpha = alpha * (0.3 + 0.7 * Math.abs(Math.sin(k.T * 1.3 + i))); k.circle(k.rnd(i) * W + k.wave(0.15, 24 * U, i), y, size * U * (0.4 + k.rnd(i + 8)), color); } k.c.globalAlpha = 1; };
  k.burst = (x, y, at = 0, { n = 16, color = 'accent', dist = 340 } = {}) => { const p = clamp((k.t - at) / 0.7); if (p <= 0 || p >= 1) return; const e = ease.out(p); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k.rnd(i), d = dist * U * e * (0.6 + 0.4 * k.rnd(i + 3)); k.circle(x + Math.cos(a) * d, y + Math.sin(a) * d, 13 * U * (1 - p), color); } };
  // Lit, solid box in real perspective. size in px at 1080 wide.
  k.box3d = ({ x = W / 2, y = H / 2, size = 260, rx = 0.5, ry = 0, color = 'accent', depth = 1, height = 1 }) => {
    const s = (size * U) / 2, cam = 5, V = [];
    for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) { const px = X, py = Y * height, pz = Z * depth, x1 = px * Math.cos(ry) + pz * Math.sin(ry), z1 = -px * Math.sin(ry) + pz * Math.cos(ry), y1 = py * Math.cos(rx) - z1 * Math.sin(rx), z2 = py * Math.sin(rx) + z1 * Math.cos(rx), q = cam / (cam + z2); V.push([x + x1 * s * q, y + y1 * s * q, z2]); }
    const F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
    F.map((f) => { const [a, b, c] = f.map((i) => V[i]); return { f, side: F.indexOf(f), z: f.reduce((m, i) => m + V[i][2], 0), n: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) }; }).sort((a, b) => b.z - a.z)
      .forEach(({ f, side }) => { const ys = f.reduce((m, j) => m + V[j][1], 0) / 4 - y, light = clamp(0.5 - ys / (s * 2.6) + (side % 2 ? 0.08 : 0)); k.c.fillStyle = k.mix(k.mixHex(color, '#000000', 0.55), k.mixHex(color, '#FFFFFF', 0.35), light); k.c.beginPath(); f.forEach((j, q) => (q ? k.c.lineTo(V[j][0], V[j][1]) : k.c.moveTo(V[j][0], V[j][1]))); k.c.closePath(); k.c.fill(); });
  };
  k.mixHex = (a, b, p) => { const x = rgb(k.color(a)), y = rgb(k.color(b)); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], p)).toString(16).padStart(2, '0')).join(''); };
  k.ball3d = (x, y, r, color = 'accent') => { r *= U; const g = k.c, q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); q.addColorStop(0, k.mix(color, '#FFFFFF', 0.75)); q.addColorStop(0.45, k.color(color)); q.addColorStop(1, k.mix(color, '#000000', 0.65)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  // Montaj's own cartoon presenter. mood: happy | sad | wow | talk
  k.buddy = ({ x = W / 2, y = H / 2, size = 360, color = 'accent', mood = 'happy', at = 0, look = 0 }) => {
    const p = k.spring(at, 0.8), s = size * U, bob = k.wave(0.6, s * 0.02), blink = k.T % 2.7 < 0.11 ? 0.12 : 1; if (p <= 0) return;
    k.at({ x, y: y + bob, scale: p, rotate: k.wave(0.35, 0.035) }, (g) => {
      g.fillStyle = k.alpha('#000000', 0.25); g.beginPath(); g.ellipse(0, s * 0.66 - bob, s * 0.36, s * 0.05, 0, 0, TAU); g.fill();
      g.strokeStyle = k.mix(color, '#000000', 0.25); g.lineWidth = s * 0.07; g.lineCap = 'round';
      [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(d * s * 0.42, s * 0.1); g.quadraticCurveTo(d * s * 0.66, s * 0.12, d * s * 0.62, s * (0.02 + (mood === 'wow' ? -0.36 : k.wave(0.9, 0.06, d)))); g.stroke(); g.beginPath(); g.moveTo(d * s * 0.17, s * 0.44); g.lineTo(d * s * 0.17, s * 0.62); g.stroke(); });
      const q = g.createLinearGradient(0, -s / 2, 0, s / 2); q.addColorStop(0, k.mix(color, '#FFFFFF', 0.28)); q.addColorStop(1, k.color(color)); g.fillStyle = q; k.round(-s * 0.44, -s * 0.46, s * 0.88, s * 0.94, s * 0.3); g.fill();
      g.fillStyle = '#FFFFFF'; k.round(-s * 0.32, -s * 0.28, s * 0.64, s * 0.42, s * 0.17); g.fill(); g.fillStyle = '#10131F';
      [-1, 1].forEach((d) => { g.beginPath(); g.ellipse(d * s * 0.14 + look * s * 0.05, -s * 0.1, s * 0.05, s * 0.075 * blink, 0, 0, TAU); g.fill(); });
      g.strokeStyle = '#10131F'; g.lineWidth = s * 0.026; g.beginPath();
      if (mood === 'wow' || mood === 'talk') { g.ellipse(look * s * 0.03, s * 0.055, s * 0.045, s * (mood === 'wow' ? 0.05 : 0.015 + 0.03 * Math.abs(k.wave(4))), 0, 0, TAU); g.fill(); } else { g.arc(0, mood === 'sad' ? s * 0.1 : s * 0.0, s * 0.08, mood === 'sad' ? Math.PI * 1.2 : Math.PI * 0.2, mood === 'sad' ? Math.PI * 1.8 : Math.PI * 0.8); g.stroke(); }
    });
  };

  // ---- transitions between two finished pictures, p 0..1 ----
  k.needsBoth = (n) => ['fade', 'wipe', 'push', 'circle'].includes(n);
  k.transition = (g, name, p, A, B) => {
    const near = 1 - Math.abs(p - 0.5) * 2, cur = p < 0.5 ? A : B, e = ease.inOut(p), full = (img, z = 1, dx = 0, dy = 0) => g.drawImage(img, W / 2 - (W * z) / 2 + dx, H / 2 - (H * z) / 2 + dy, W * z, H * z);
    g.save();
    if (name === 'flash') { full(cur, 1 + near * 0.06); g.globalAlpha = near ** 1.4; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); }
    else if (name === 'whip') { const d = p < 0.5 ? -(near ** 2) : near ** 2; for (let i = 0; i < 7; i++) { g.globalAlpha = 1 / (i + 1); full(cur, 1.02, d * W * 0.75 + (i - 3) * near * 30 * U, 0); if (Math.abs(d) > 0.01) full(cur, 1.02, d * W * 0.75 - Math.sign(d) * W + (i - 3) * near * 30 * U, 0); } }
    else if (name === 'zoom') { for (let i = 0; i < 6; i++) { g.globalAlpha = 1 / (i + 1); full(cur, p < 0.5 ? 1 + near ** 2 * 0.9 + i * near * 0.05 : 1 + near ** 2 * 0.35 + i * near * 0.03); } }
    else if (name === 'glitch') { full(cur); for (let i = 0; i < 9; i++) { const y = k.rnd(i + Math.floor(p * 12) * 7) * H, h = H * 0.06; g.drawImage(cur, 0, y, W, h, (k.rnd(i * 3 + Math.floor(p * 12)) - 0.5) * W * 0.3 * near, y, W, h); } }
    else if (name === 'fade') { full(A); g.globalAlpha = e; full(B); }
    else if (name === 'push') { full(A, 1, 0, -H * e); full(B, 1, 0, H * (1 - e)); }
    else if (name === 'wipe') { full(A); g.beginPath(); const x = W * 1.4 * e; g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - W * 0.4, H); g.lineTo(0, H); g.clip(); full(B); }
    else if (name === 'circle') { full(A); g.beginPath(); g.arc(W / 2, H / 2, Math.hypot(W, H) * 0.52 * e, 0, TAU); g.clip(); full(B); }
    else full(cur);
    g.restore();
  };
  return k;
}
