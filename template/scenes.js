// The film. Replace these scenes with the user's own idea.
// at: start second. out: transition into the next scene. sfx: [second inside the scene, sound, level].
export default [
  {
    at: 0, out: 'flash', sfx: [[0.1, 'pop'], [0.9, 'chime', 0.6]],
    draw(k) { k.bg('glow'); k.camera(() => { k.buddy({ y: k.H * 0.34, size: 380, mood: 'wow' }); k.text('فيديو جديد بنفس الستايل', { y: k.H * 0.6, size: 130, highlight: ['الستايل'], reveal: 'pop' }); }); },
  },
  {
    at: 2.4, out: 'whip', sfx: [[0.2, 'pop'], [0.55, 'pop'], [0.9, 'pop']],
    draw(k) {
      k.bg('grid'); k.text('ثلاث خطوات', { y: k.H * 0.2, size: 120 });
      ['حلّل المرجع', 'اكتب المشاهد', 'صدّر الفيديو'].forEach((s, i) => k.card({ y: k.H * (0.38 + i * 0.13), w: 820, h: 190, at: 0.2 + i * 0.35 }, (g, w) => { k.check(w * 0.38, 0, 44 * k.U, 0.35 + i * 0.35); k.text(s, { x: -50 * k.U, y: 0, size: 68, at: 0.25 + i * 0.35 }); }));
    },
  },
  {
    at: 5.2, out: 'circle', sfx: [[0, 'whoosh', 0.6], [1, 'hit', 0.7]],
    draw(k) { k.bg('dots'); k.camera(() => { k.box3d({ y: k.H * 0.4, size: 360, ry: k.t * 1.2, rx: -0.5, color: 'accent' }); k.ball3d(k.W * 0.24, k.H * 0.28 + k.wave(0.5, 30), 60, 'accent2'); k.text('يدعم المجسمات', { y: k.H * 0.66, size: 120, reveal: 'blur' }); }); },
  },
  {
    at: 8, sfx: [[0.1, 'pop'], [1.1, 'chime']],
    draw(k) { k.bg('rays'); k.particles(); k.bars([3, 5, 4, 7, 9], { y: k.H * 0.55, at: 0.1 }); k.counter(0, 100, { y: k.H * 0.68, suffix: '%', size: 190, color: 'accent' }); k.text('جاهز للنشر', { y: k.H * 0.8, size: 96, at: 0.8 }); k.burst(k.W / 2, k.H * 0.68, 1.2); },
  },
];
