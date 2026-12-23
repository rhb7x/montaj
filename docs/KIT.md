# The drawing kit

`scenes.js` exports a list. Each scene:

```js
{ at: 2.4, out: 'whip', outLength: 0.3, outSound: 'whoosh', noCaptions: false, captionStyle: { color: '#111', outline: 'none' },
  sfx: [[0.2, 'pop', 0.8]],           // second inside the scene, name, level
  draw(k, t, p) { /* t: seconds inside the scene, p: 0 to 1 */ } }
```
A scene ends where the next one starts, the last one at `duration` in project.json. Draw everything from `t`: no `Math.random()`, no clocks. Use `k.rnd(n)`.

Positions are real pixels: use `k.W`, `k.H`. Sizes (`size`, `w`, `h`, `width`) are for a 1080 wide frame and scale alone. Raw canvas numbers need `* k.U`. Colours: `'bg' 'bg2' 'text' 'accent' 'accent2'` or a hex value.

## Time
- `k.in(at, dur=0.5, ease='expo')` goes 0 to 1. Eases: `linear in out inOut expo`
- `k.spring(at, dur=0.7)` 0 to 1 with bounce. `k.out(at, dur)` goes 1 to 0. `k.wave(hz, amount, phase)` keeps things alive
- `k.lerp(a, b, p)`, `k.clamp(v)`

## Groups
- `k.camera(fn, { zoom:[1,1.06], x:[0,0], y:[0,0], dur:4, shake:0 })`
- `k.at({ x, y, scale, rotate, alpha, skew }, fn)` draws around 0,0
- `k.glow('accent', 40, fn)`

## Backgrounds
`k.bg(kind, { color, color2, accent })`: `solid gradient glow grid dots paper rays`. `k.particles({ n, color, size, rise })`

## Text
`k.text('نص', { x, y, size, at, reveal, each, color, highlight:['word'], highlightStyle:'box', maxWidth, align, weight, family, outline, glow, lineHeight })`
Reveal: `rise pop fade type blur slide none`. Arabic, English and mixed lines keep their correct order. `\n` starts a new line. Text wraps, and a single long word shrinks to fit.
`k.counter(from, to, { suffix:'%', dur })`, `k.pill('text', { x, y, at, fill })`

## Shapes
- `k.card({ x, y, w, h, fill, at, rotate, r, stroke, from:'pop'|'up'|'none' }, (g, w, h) => {})`. Inside a card 0,0 is its centre
- `k.circle(x, y, r, color, p)`, `k.ring(x, y, r, p, { width, color, track })`, `k.round(x, y, w, h, r)` then `k.c.fill()`
- `k.line([[x,y],...], p, { arrow:true, smooth:true, dash:[20,20] })` draws itself, returns the tip
- `k.check(x, y, r, at)`, `k.cross(x, y, r, at)`, `k.bars([3,5,9], { x, y, w, h, at, labels })`, `k.burst(x, y, at)`

## Things
- `k.phone({ y, h, rotate, at }, (g, w, h) => {})`, `k.window({ y, w, h, title, at }, fn)`, `k.cursor([[x,y],[x,y]], at)`
- `k.buddy({ x, y, size, mood:'happy'|'sad'|'wow'|'talk', at, look })` cartoon presenter
- `k.box3d({ x, y, size, rx, ry, color, depth, height })`, `k.ball3d(x, y, r, color)`

## Pictures and footage
project.json: `"images": { "logo": "assets/logo.png" }`, then `k.image('logo', { x, y, w, h, r, zoom, focusX, focusY, alpha, filter })`

project.json: `"footage": [{ "id": "me", "file": "assets/me.mp4", "at": 0, "from": 0, "duration": 12 }]`, then `k.footage('me', { w, h, r, zoom })`. `at` is the film second where it starts, `from` is the second inside the file. With no size it fills the frame: draw it first, then graphics above it. That is the talking-head recipe. The sound of footage is not used: extract the voice and set it as `voice`.

```
ffmpeg -i me.mp4 -vn voice.wav
```

## Transitions
`cut flash whip zoom fade wipe push circle glitch`, on the scene that ends.

## Sounds
`whoosh swish hit pop click type riser chime error glitch`. Transitions add their own, `outSound: null` turns it off.
Music in project.json: `{ "mode": "auto", "mood": "bright"|"dark"|"calm", "level": 0.3, "bpm": 100 }`, or `{ "mode": "file", "file": "assets/song.mp3" }` for music the user may use, or `"none"`.
