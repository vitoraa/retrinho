// Page background: outlines of real family scenes (traced from photos) that flow into one another.
// Each scene has the same number of points, so point i of one scene slides to point i of the next,
// in a wave that runs along the line. Drawn as a soft embossed line: off-white stroke + its shadow.
import SCENES from './capa-data.js?v=25';

const HOLD = 2600, MORPH = 1900, DRAW_IN = 1600, WAVE = 0.45;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (t) => Math.max(0, Math.min(1, t));

// canvas: a fixed, full-screen canvas. active(): whether it is worth drawing now (it is visible).
// frame: on wide screens the app is shown as a phone; the scene is placed in that phone's upper part.
export function startBackground(canvas, active = () => true, frameEl = null) {
  const ctx = canvas.getContext('2d');
  const N = SCENES[0].p.length / 2;
  const breaks = SCENES.map((s) => { const b = new Uint8Array(N); s.b.forEach((i) => (b[i] = 1)); return b; });
  // the outlines come from pixels: smooth each stroke (moving average that stays inside its stroke)
  const PTS = SCENES.map((s, k) => {
    const out = new Float32Array(N * 2), R = 4;
    let a = 0;
    const starts = [0, ...s.b, N];
    for (let si = 0; si < starts.length - 1; si++) {
      const lo = starts[si], hi = starts[si + 1] - 1;
      for (let i = lo; i <= hi; i++) {
        let x = 0, y = 0, n = 0;
        for (let j = Math.max(lo, i - R); j <= Math.min(hi, i + R); j++) { x += s.p[2 * j]; y += s.p[2 * j + 1]; n++; }
        out[2 * i] = x / n; out[2 * i + 1] = y / n;
      }
    }
    return out;
  });
  const xy = new Float32Array(N * 2), prog = new Float32Array(N);
  let W = 0, H = 0, dpr = 1, box = { x: 0, y: 0, s: 1 };

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
  }
  // where the scene goes: the upper part of the screen on phones, of the phone frame on wide screens
  function place() {
    if (W >= 1000) {
      // wide screens: the text is on the left, the scene fills the right half
      const aw = W * 0.5, side = Math.min(aw * 0.86, H * 0.84);
      box = { x: W * 0.5 + (aw - side) / 2 - W * 0.02, y: (H - side) / 2, s: side / 1000 };
      return;
    }
    const r = W >= 700 && frameEl ? frameEl.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H };
    const side = Math.min(r.width * 0.9, r.height * 0.39);
    box = { x: r.left + (r.width - side) / 2, y: r.top + Math.max(56, r.height * 0.075), s: side / 1000 };
  }

  function frame(from, to, t, reveal = 1) {
    place();
    const A = PTS[from], B = PTS[to];
    for (let i = 0; i < N; i++) {
      const p = ease(clamp((t - WAVE * (i / N)) / (1 - WAVE)));
      prog[i] = p;
      xy[2 * i] = box.x + (A[2 * i] + (B[2 * i] - A[2 * i]) * p) * box.s;
      xy[2 * i + 1] = box.y + (A[2 * i + 1] + (B[2 * i + 1] - A[2 * i + 1]) * p) * box.s;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const last = Math.floor(N * reveal);
    // one smooth path: quadratic curves through the midpoints, broken where a stroke ends
    const path = new Path2D();
    let open = false;
    for (let i = 0; i < last - 1; i++) {
      const nextBrk = prog[i + 1] < 0.5 ? breaks[from][i + 1] : breaks[to][i + 1];
      const x = xy[2 * i], y = xy[2 * i + 1], mx = (x + xy[2 * i + 2]) / 2, my = (y + xy[2 * i + 3]) / 2;
      if (!open) { path.moveTo(x, y); open = true; }
      if (nextBrk) { path.lineTo(x, y); open = false; } else path.quadraticCurveTo(x, y, mx, my);
    }
    const w = Math.max(4, box.s * 1000 / 115);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = w;
    ctx.strokeStyle = '#F6F3EE';
    // 1) wide, soft ambient shadow
    ctx.shadowColor = 'rgba(52, 40, 26, 0.26)'; ctx.shadowBlur = w * 4.5; ctx.shadowOffsetY = w * 1.6; ctx.shadowOffsetX = 0;
    ctx.stroke(path);
    // 2) short, darker contact shadow right under the ridge
    ctx.shadowColor = 'rgba(45, 34, 22, 0.42)'; ctx.shadowBlur = w * 1.1; ctx.shadowOffsetY = w * 0.45;
    ctx.stroke(path);
    ctx.shadowColor = 'transparent';
    // 3) the raised ridge: light at the top, paper tone below
    const g = ctx.createLinearGradient(0, box.y, 0, box.y + 1000 * box.s);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#FBF9F5');
    ctx.strokeStyle = g; ctx.lineWidth = w * 0.92;
    ctx.stroke(path);
    // 4) thin highlight along the top edge of the ridge
    ctx.save(); ctx.translate(0, -w * 0.22);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'; ctx.lineWidth = w * 0.35;
    ctx.stroke(path);
    ctx.restore();
  }

  size();
  addEventListener('resize', size);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const still = () => { size(); frame(0, 0, 1); };
    still(); addEventListener('resize', still);
    return;
  }

  let t0 = null;
  let drawn = false;
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    if (!active()) { if (drawn) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; } return; }
    drawn = true;
    if (t0 === null) t0 = now;
    const el = now - t0;
    if (el < DRAW_IN) return frame(0, 0, 1, ease(el / DRAW_IN));
    const cyc = HOLD + MORPH, k = el - DRAW_IN, n = Math.floor(k / cyc), r = k % cyc;
    const from = n % SCENES.length, to = (n + 1) % SCENES.length;
    if (r < HOLD) frame(from, from, 1); else frame(from, to, (r - HOLD) / MORPH);
  }
  requestAnimationFrame(tick);
}
