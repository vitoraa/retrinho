// Page background: outlines of real family scenes (traced from photos) that flow into one another.
// Each scene has the same number of points, so point i of one scene slides to point i of the next,
// in a wave that runs along the line. Drawn as a soft embossed line: off-white stroke + its shadow.
import SCENES from './capa-data.js?v=10';

const HOLD = 2600, MORPH = 1900, DRAW_IN = 1600, WAVE = 0.45;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (t) => Math.max(0, Math.min(1, t));

// canvas: a fixed, full-screen canvas. active(): whether it is worth drawing now (it is visible).
export function startBackground(canvas, active = () => true) {
  const ctx = canvas.getContext('2d');
  const N = SCENES[0].p.length / 2;
  const breaks = SCENES.map((s) => { const b = new Uint8Array(N); s.b.forEach((i) => (b[i] = 1)); return b; });
  const xy = new Float32Array(N * 2), prog = new Float32Array(N);
  let W = 0, H = 0, dpr = 1, box = { x: 0, y: 0, s: 1 };

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    // phones: the scene sits in the upper part, above the text; wide screens: centred on the page
    const side = W < 700 ? Math.min(W * 0.92, H * 0.46) : Math.min(W * 0.8, H * 0.9);
    const top = W < 700 ? H * 0.07 : (H - side) / 2;
    box = { x: (W - side) / 2, y: top, s: side / 1000 };
  }

  function frame(from, to, t, reveal = 1) {
    const A = SCENES[from].p, B = SCENES[to].p;
    for (let i = 0; i < N; i++) {
      const p = ease(clamp((t - WAVE * (i / N)) / (1 - WAVE)));
      prog[i] = p;
      xy[2 * i] = box.x + (A[2 * i] + (B[2 * i] - A[2 * i]) * p) * box.s;
      xy[2 * i + 1] = box.y + (A[2 * i + 1] + (B[2 * i + 1] - A[2 * i + 1]) * p) * box.s;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const last = Math.floor(N * reveal);
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    for (let i = 1; i < last; i++) {
      const brk = prog[i] < 0.5 ? breaks[from][i] : breaks[to][i];
      if (brk) ctx.moveTo(xy[2 * i], xy[2 * i + 1]); else ctx.lineTo(xy[2 * i], xy[2 * i + 1]);
    }
    const w = Math.max(3, box.s * 1000 / 140);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(70, 55, 35, 0.3)'; ctx.shadowBlur = w * 3; ctx.shadowOffsetY = w * 0.6;
    ctx.strokeStyle = '#FBF9F5'; ctx.lineWidth = w;
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(70, 55, 35, 0.1)'; ctx.lineWidth = 1;   // hairline so the edge reads on white
    ctx.stroke();
  }

  size();
  addEventListener('resize', size);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const still = () => { size(); frame(0, 0, 1); };
    still(); addEventListener('resize', still);
    return;
  }

  let t0 = null;
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden || !active()) return;
    if (t0 === null) t0 = now;
    const el = now - t0;
    if (el < DRAW_IN) return frame(0, 0, 1, ease(el / DRAW_IN));
    const cyc = HOLD + MORPH, k = el - DRAW_IN, n = Math.floor(k / cyc), r = k % cyc;
    const from = n % SCENES.length, to = (n + 1) % SCENES.length;
    if (r < HOLD) frame(from, from, 1); else frame(from, to, (r - HOLD) / MORPH);
  }
  requestAnimationFrame(tick);
}
