// Cover animation: neon outlines of real scenes that flow into one another.
// Each scene has the same number of points, so point i of one scene slides to point i of the next
// while its colour shifts, in a wave that runs along the line.
import SCENES from './capa-data.js?v=8';

const COLORS = ['#FF3D7F', '#2E6BFF', '#8A4DFF', '#00B894', '#FF7A1A'];
const HOLD = 2600, MORPH = 1700, DRAW_IN = 1400, WAVE = 0.45, CHUNKS = 28;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const RGB = COLORS.map(hex);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (t) => Math.max(0, Math.min(1, t));

export function startCover(stage) {
  const canvas = stage.querySelector('canvas');
  const phases = [...stage.querySelectorAll('.phase')];
  const dots = [...stage.querySelectorAll('.dots i'), ...(stage.parentElement?.querySelectorAll(':scope > .dots i') || [])];
  const ctx = canvas.getContext('2d');
  const N = SCENES[0].p.length / 2;
  const breaks = SCENES.map((s) => { const b = new Uint8Array(N); s.b.forEach((i) => (b[i] = 1)); return b; });
  const xy = new Float32Array(N * 2), prog = new Float32Array(N);
  let W = 0, H = 0, dpr = 1, box = { x: 0, y: 0, s: 1 };

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const top = H * 0.17, bottom = H * 0.8, side = Math.min(W * 0.84, bottom - top);
    box = { x: (W - side) / 2, y: top + (bottom - top - side) / 2, s: side / 1000 };
  }

  function label(k) {
    phases.forEach((el, i) => el.classList.toggle('on', i === k));
    dots.forEach((el, i) => el.classList.toggle('on', i === k));
  }

  // from/to scene indexes, t = 0..1 of the morph; reveal = how much of the line is drawn (first load)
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
    ctx.lineJoin = ctx.lineCap = 'round';
    const last = Math.floor(N * reveal), per = Math.ceil(N / CHUNKS);
    for (let pass = 0; pass < 2; pass++) {
      for (let c = 0; c * per < last; c++) {
        const s = c * per, e = Math.min(last - 1, s + per);
        const col = mix(RGB[from], RGB[to], prog[Math.min(N - 1, s + (per >> 1))]);
        ctx.beginPath();
        ctx.moveTo(xy[2 * s], xy[2 * s + 1]);
        for (let i = s + 1; i <= e; i++) {
          const brk = prog[i] < 0.5 ? breaks[from][i] : breaks[to][i];
          if (brk) ctx.moveTo(xy[2 * i], xy[2 * i + 1]); else ctx.lineTo(xy[2 * i], xy[2 * i + 1]);
        }
        if (pass === 0) { // the glowing tube
          ctx.shadowColor = `rgb(${col})`; ctx.shadowBlur = 16;
          ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 3.4;
        } else {          // its bright core
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgb(${mix(col, [255, 255, 255], 0.7)})`; ctx.lineWidth = 1.2;
        }
        ctx.stroke();
      }
    }
  }

  size();
  new ResizeObserver(() => size()).observe(stage);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    label(SCENES.length - 1);
    const still = () => frame(SCENES.length - 1, SCENES.length - 1, 1);
    still(); new ResizeObserver(still).observe(stage);
    return;
  }

  const t0 = performance.now();
  label(0);
  let shown = 0;
  function tick(now) {
    if (!stage.offsetParent) return requestAnimationFrame(tick);
    const el = now - t0;
    if (el < DRAW_IN) { frame(0, 0, 1, ease(el / DRAW_IN)); return requestAnimationFrame(tick); }
    const cyc = HOLD + MORPH, k = el - DRAW_IN, n = Math.floor(k / cyc), r = k % cyc;
    const from = n % SCENES.length, to = (n + 1) % SCENES.length;
    if (r < HOLD) { frame(from, from, 1); if (shown !== from) label((shown = from)); }
    else {
      const t = (r - HOLD) / MORPH;
      frame(from, to, t);
      if (t > 0.5 && shown !== to) label((shown = to));
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

