// Finds the child's face in a photo. Everything happens on the device: the photo only goes to a worker of this page.
import { best, detect, setWeights } from './rosto-worker.js?v=31';
let worker = null, dead = false, seq = 0, weights = null;
const waiting = new Map();
const run = (p) => { waiting.delete(p.id); here(p).then(p.ok, p.no); };
// No worker in this browser: the same search on the page itself, letting it breathe between looks.
async function here({ w, h, data }) {
  weights ||= fetch(new URL('../modelo/yunet.bin', import.meta.url)).then(r => { if (!r.ok) throw Error('modelo'); return r.arrayBuffer(); }).then(setWeights);
  await weights; await new Promise(r => setTimeout(r, 30));
  return detect({ data, width: w, height: h });
}
// Loads the search ahead of time, so it also works if the phone goes offline before the photos are chosen.
export function warm() {
  if (!worker && !dead) {
    try {
      worker = new Worker(new URL('./rosto-worker.js', import.meta.url), { type: 'module' });
      worker.onerror = () => { dead = true; [...waiting.values()].forEach(run); };
      worker.onmessage = ({ data: m }) => { const p = waiting.get(m.id); if (!p) return; if (m.error) return run(p); waiting.delete(m.id); p.ok(m.faces); };
    } catch { dead = true; }
  }
}
function ask(w, h, data) {
  warm();
  return new Promise((ok, no) => {
    const p = { id: ++seq, w, h, data, ok, no };
    if (dead) return run(p);
    waiting.set(p.id, p); worker.postMessage({ id: p.id, w, h, buf: data.buffer });
  });
}
// One look at the photo, `side` pixels on its longest side, turned `turn` quarter turns. Boxes come back as fractions of the photo.
export async function look(img, side, turn = 0) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = side / Math.max(W, H);
  const w = Math.round(W * k), h = Math.round(H * k), [rw, rh] = turn % 2 ? [h, w] : [w, h];
  const cv = document.createElement('canvas'); cv.width = Math.ceil(rw / 32) * 32; cv.height = Math.ceil(rh / 32) * 32;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.translate(rw / 2, rh / 2); g.rotate(turn * Math.PI / 2); g.drawImage(img, -w / 2, -h / 2, w, h);
  const faces = await ask(cv.width, cv.height, g.getImageData(0, 0, cv.width, cv.height).data);
  return faces.map(f => {
    const cx = f.x + f.w / 2 - rw / 2, cy = f.y + f.h / 2 - rh / 2, [x, y] = [[cx, cy], [cy, -cx], [-cx, -cy], [-cy, cx]][turn], [fw, fh] = turn % 2 ? [f.h, f.w] : [f.w, f.h];
    return { x: (x + w / 2 - fw / 2) / w, y: (y + h / 2 - fh / 2) / h, w: fw / w, h: fh / h, s: f.s, turn };
  });
}
// Which face is the child's. Next to an adult, the child's face tends to be the smaller one and the lower one.
// Faces much smaller than the biggest are people in the background. Below .78 it is often a hand or a balloon, so those
// only count when there is nothing surer. `ar` is the photo's width / height.
export function pick(all, ar = 1) {
  const found = best(all.filter(f => f.s >= .7)), faces = found.filter(f => f.s >= Math.min(.78, found[0].s)), size = (f) => Math.sqrt(f.w * ar * f.h);
  const big = Math.max(...faces.map(size)), near = faces.filter(f => size(f) > big * .5);
  const mean = near.reduce((t, f) => t + f.h, 0) / near.length, adult = (f) => 2 * Math.log(size(f)) - .3 * (f.y + f.h / 2) / mean;
  return near.sort((a, b) => adult(a) - adult(b))[0] || null;
}
// Babies lie on their side in half of the photos, so the photo is also searched turned left and right.
// A finer look only when that finds nothing.
const LOOKS = [[448, 0], [448, 1], [448, 3]], FINER = [[640, 0], [640, 1], [640, 3]];
let line = Promise.resolve();
// {x, y, w, h}: the middle and the size of the child's face as fractions of the photo, or null. One photo at a time.
export function findFace(img) {
  const run = async () => {
    let f = null;
    for (const looks of [LOOKS, FINER]) {
      const all = [];
      for (const [side, turn] of looks) all.push(...await look(img, side, turn));
      if ((f = pick(all, img.naturalWidth / img.naturalHeight))) break;
    }
    const c = (v) => Math.max(.02, Math.min(.98, v));
    return f && { x: c(f.x + f.w / 2), y: c(f.y + f.h / 2), w: f.w, h: f.h };
  };
  return (line = line.catch(() => {}).then(run));
}
