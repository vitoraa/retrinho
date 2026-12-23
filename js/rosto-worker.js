// Finds faces in a photo, on the device. Runs YuNet (Shiqi Yu, MIT licence, modelo/YuNet-MIT.txt) in plain JavaScript.
// The network only has 1×1 and 3×3 convolutions, 2×2 max pooling, nearest upsampling and sums, so no library is needed.
// Tensors are {c, h, w, d}: channels, height, width and a Float32Array laid out channel by channel.
let W = null, at = 0;
export const setWeights = (buf) => { W = new Float32Array(buf); };
const take = (n) => W.subarray(at, at += n);

function first(x, out) {   // 3×3, stride 2, all channels
  const w = take(out * x.c * 9), b = take(out), h2 = x.h >> 1, w2 = x.w >> 1, d = new Float32Array(out * h2 * w2);
  for (let o = 0; o < out; o++) {
    const D = d.subarray(o * h2 * w2, (o + 1) * h2 * w2).fill(b[o]);
    for (let c = 0; c < x.c; c++) for (let k = 0; k < 9; k++) {
      const v = w[(o * x.c + c) * 9 + k], dy = (k / 3 | 0) - 1, dx = k % 3 - 1, X = c * x.h * x.w;
      for (let i = 0; i < h2; i++) { const y = i * 2 + dy; if (y < 0 || y >= x.h) continue;
        for (let j = 0; j < w2; j++) { const q = j * 2 + dx; if (q >= 0 && q < x.w) D[i * w2 + j] += v * x.d[X + y * x.w + q]; } }
    }
  }
  return { c: out, h: h2, w: w2, d };
}
function mix(x, out) {   // 1×1
  const w = take(out * x.c), b = take(out), n = x.h * x.w, d = new Float32Array(out * n);
  for (let o = 0; o < out; o++) {
    const D = d.subarray(o * n, (o + 1) * n).fill(b[o]);
    let c = 0;
    for (; c + 3 < x.c; c += 4) {
      const p = o * x.c + c, v0 = w[p], v1 = w[p + 1], v2 = w[p + 2], v3 = w[p + 3];
      const a0 = x.d.subarray(c * n, (c + 1) * n), a1 = x.d.subarray((c + 1) * n, (c + 2) * n), a2 = x.d.subarray((c + 2) * n, (c + 3) * n), a3 = x.d.subarray((c + 3) * n, (c + 4) * n);
      for (let i = 0; i < n; i++) D[i] += v0 * a0[i] + v1 * a1[i] + v2 * a2[i] + v3 * a3[i];
    }
    for (; c < x.c; c++) { const v = w[o * x.c + c], X = c * n; for (let i = 0; i < n; i++) D[i] += v * x.d[X + i]; }
  }
  return { ...x, c: out, d };
}
function depth(x, relu) {   // 3×3, one filter per channel
  const w = take(x.c * 9), b = take(x.c), { h, w: m } = x, d = new Float32Array(x.d.length), s = m + 2, P = new Float32Array(s * (h + 2));
  for (let c = 0; c < x.c; c++) {
    const X = c * h * m, [a0, a1, a2, a3, a4, a5, a6, a7, a8] = w.subarray(c * 9, c * 9 + 9), B = b[c];
    for (let y = 0; y < h; y++) P.set(x.d.subarray(X + y * m, X + (y + 1) * m), (y + 1) * s + 1);
    for (let y = 0; y < h; y++) for (let q = 0, p = y * s, o = X + y * m; q < m; q++, p++, o++) {
      const v = B + a0 * P[p] + a1 * P[p + 1] + a2 * P[p + 2] + a3 * P[p + s] + a4 * P[p + s + 1] + a5 * P[p + s + 2] + a6 * P[p + 2 * s] + a7 * P[p + 2 * s + 1] + a8 * P[p + 2 * s + 2];
      d[o] = relu && v < 0 ? 0 : v;
    }
  }
  return { ...x, d };
}
const unit = (x, out) => depth(mix(x, out), true);
const head = (x, out) => depth(mix(x, out), false);
function pool(x) {
  const h = x.h >> 1, w = x.w >> 1, d = new Float32Array(x.c * h * w);
  for (let c = 0, o = 0; c < x.c; c++) for (let y = 0; y < h; y++) for (let q = 0, p = (c * x.h + y * 2) * x.w; q < w; q++, p += 2) d[o++] = Math.max(x.d[p], x.d[p + 1], x.d[p + x.w], x.d[p + x.w + 1]);
  return { c: x.c, h, w, d };
}
function addUp(a, b) {   // a + b enlarged twice
  const d = new Float32Array(a.d.length);
  for (let c = 0, o = 0; c < a.c; c++) for (let y = 0; y < a.h; y++) for (let q = 0, p = (c * b.h + (y >> 1)) * b.w; q < a.w; q++, o++) d[o] = a.d[o] + b.d[p + (q >> 1)];
  return { ...a, d };
}
const sig = (v) => 1 / (1 + Math.exp(-v));

// rgba: pixels of an image whose sides are multiples of 32. Returns [{x, y, w, h, s, eyes, mouth}] in pixels.
export function detect({ data, width, height }, min = .6) {
  at = 0;
  const n = width * height, d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { d[i] = data[i * 4 + 2]; d[n + i] = data[i * 4 + 1]; d[2 * n + i] = data[i * 4]; }   // blue, green, red
  let x = first({ c: 3, h: height, w: width, d }, 16);
  for (let i = 0; i < x.d.length; i++) if (x.d[i] < 0) x.d[i] = 0;
  x = pool(unit(x, 16));
  x = unit(unit(x, 16), 32);
  x = pool(unit(unit(x, 32), 64));
  const a = unit(unit(x, 64), 64), b = unit(unit(pool(a), 64), 64);
  const c2 = unit(unit(unit(pool(b), 64), 64), 64), c1 = unit(addUp(b, c2), 64), c0 = unit(addUp(a, c1), 64);
  const lv = [c0, c1, c2], heads = [1, 4, 1, 10].map(k => lv.map(t => head(t, k)));   // class, box, object, points
  const found = [];
  lv.forEach((t, l) => {
    const st = 8 << l, m = t.h * t.w, [cls, box, obj, pts] = heads.map(h => h[l].d);
    for (let i = 0; i < m; i++) {
      const s = Math.sqrt(sig(cls[i]) * sig(obj[i])); if (s < min) continue;
      const q = i % t.w, y = i / t.w | 0, bw = Math.exp(box[2 * m + i]) * st, bh = Math.exp(box[3 * m + i]) * st, p = (k) => [(pts[2 * k * m + i] + q) * st, (pts[(2 * k + 1) * m + i] + y) * st];
      found.push({ x: (q + box[i]) * st - bw / 2, y: (y + box[m + i]) * st - bh / 2, w: bw, h: bh, s, pts: [0, 1, 2, 3, 4].map(p) });
    }
  });
  return best(found);
}
export function best(list, over = .3) {   // of overlapping boxes, keep the surest
  const out = [];
  for (const f of list.sort((p, q) => q.s - p.s)) if (out.every(o => {
    const w = Math.min(o.x + o.w, f.x + f.w) - Math.max(o.x, f.x), h = Math.min(o.y + o.h, f.y + f.h) - Math.max(o.y, f.y);
    return w <= 0 || h <= 0 || w * h / Math.min(o.w * o.h, f.w * f.h) < over;
  })) out.push(f);
  return out;
}

// Messages: {id, w, h, buf} in, {id, faces} or {id, error} out.
if (typeof WorkerGlobalScope !== 'undefined') {
  const ready = fetch(new URL('../modelo/yunet.bin', import.meta.url)).then(r => { if (!r.ok) throw Error('modelo ' + r.status); return r.arrayBuffer(); }).then(setWeights);
  ready.catch(() => {});
  self.onmessage = async ({ data: { id, w, h, buf } }) => {
    try { await ready; self.postMessage({ id, faces: detect({ data: new Uint8ClampedArray(buf), width: w, height: h }) }); }
    catch (e) { self.postMessage({ id, error: String(e) }); }
  };
}
