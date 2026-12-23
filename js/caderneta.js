// Shared "caderneta" look: squared paper, typewriter labels, pen handwriting, the pacifier wordmark.
// Self-contained (no imports) so every renderer can use it.

// Where people go to make their own. Change here when there is a domain.
export const SITE = 'retrinho.com.br';
export const HAND = '"Caveat", cursive';
export const TYPE = '"Courier Prime", "Courier New", monospace';
export const NUM = '"Archivo Narrow", "Arial Narrow", sans-serif';
export const SANS = '"Archivo", Helvetica, Arial, sans-serif';
export const CAD_FONTS = ['700 40px "Archivo Narrow"', '800 40px "Archivo"', '600 40px "Archivo"', '500 40px "Archivo"', '700 40px "Caveat"', '400 40px "Courier Prime"', '700 40px "Courier Prime"'];
export const PAL = { cream: '#FFF4E4', butter: '#FFD86B', sky: '#9FD8F5', sage: '#BCD9C1', coral: '#F07A5A', coralDeep: '#D9503A', night: '#14304A', ink: '#23201C', pen: '#2D3E9B' };

export const clamp = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const outCubic = (x) => 1 - (1 - x) ** 3;
export const outBack = (x) => { const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const typed = (s, k) => s.slice(0, Math.round(s.length * clamp(k)));

const lum = (hex) => {
  const h = hex.replace('#', ''); const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
};
export const isDark = (hex) => lum(hex) < .2;
// Pen color that reads on a background: blue ballpoint on paper, butter on the night pages.
export const penFor = (bg) => isDark(bg) ? PAL.butter : lum(bg) < .4 ? '#14283D' : PAL.pen;

// Where to draw a photo so it covers a w×h box: [x, y, width, height] from the box's corner.
// The usual crop is the middle of the photo, slightly up. photo.face (0 to 1) can change it:
// {x, y, w, h}, found by js/rosto.js: nothing changes while the whole face shows; the more of it the crop would cut,
//   the closer it moves to the middle (little by little, so a box that changes size in the video never jumps);
// {x, y}, marked by the parent: always goes to the middle, zooming in a little when it is near the edge of the photo.
// `low`: the part of the box, from the top, that no text covers.
export function placeCover(img, w, h, z = 1, ty = .46, low = 1) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, f = img.face;
  let s = Math.max(w / iw, h / ih);
  if (!f || f.w) {
    // a face too low in the photo to get clear of the text: zoom in, up to 1.35, so that the photo can go up,
    // never so much that the face stops fitting
    if (f && low < 1) s = Math.max(s, Math.min(s * 1.35, w / (f.w * 1.2 * iw), h * low / (f.h * 1.2 * ih), h * (1 - low) / (Math.max(.01, 1 - f.y - f.h * .6) * ih)));
    s *= z;
    const shift = (box, size, usual, mid, face, to, end) => {
      if (!f) return usual;
      const half = face * size * .6, c = mid * size, cut = Math.max(half - c - usual, usual + c + half - end);   // the face plus 10% on each side
      const k = Math.max(0, Math.min(1, cut / (half * .4)));
      return usual + (Math.min(0, Math.max(box - size, to - c)) - usual) * k;
    };
    return [shift(w, iw * s, (w - iw * s) / 2, f?.x, f?.w, w / 2, w), shift(h, ih * s, (h - ih * s) * .35, f?.y, f?.h, h * ty, h * low), iw * s, ih * s];
  }
  const e = 1e-6, need = Math.max(w / 2 / (Math.min(f.x, 1 - f.x) * iw + e), h * ty / (f.y * ih + e), h * (1 - ty) / ((1 - f.y) * ih + e));
  s = Math.max(s, Math.min(need, s * 1.7)) * z;
  const at = (want, box, size) => Math.min(0, Math.max(box - size, want));
  return [at(w / 2 - f.x * iw * s, w, iw * s), at(h * ty - f.y * ih * s, h, ih * s), iw * s, ih * s];
}

export function countUp(big, k) {
  const m = big.match(/^([~+]?)(\d[\d.]*(?:,\d+)?)(.*)$/);
  if (!m) return big;
  const [, pre, num, suf] = m;
  const dec = (num.split(',')[1] || '').length;
  const v = parseFloat(num.replace(/\./g, '').replace(',', '.')) * k;
  return pre + v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
}

export function wrapText(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  return out;
}

// Sets the biggest font (font(size) → css font) in which the text fits maxW, and returns its size.
export function fitFont(ctx, text, maxW, size, font, min = 20) {
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxW && size > min) { size -= 1; ctx.font = font(size); }
  return size;
}

export function paper(ctx, W, H, bg, line, a = .5) {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.strokeStyle = line; ctx.globalAlpha = a; ctx.lineWidth = 2;
  for (let x = 54; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 54; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
}
// Grid color that suits a page color.
export const gridFor = (bg) => isDark(bg) ? [PAL.sage, .08] : bg.toUpperCase() === PAL.cream ? [PAL.sky, .55] : ['#FFFFFF', .38];

// Pen writing: text appears left to right, line by line. Returns the y of the last line.
export function hand(ctx, text, x, y, size, color, k, maxW, lh = 1.05) {
  ctx.font = `700 ${size}px ${HAND}`;
  const lines = wrapText(ctx, text, maxW);
  const widths = lines.map(l => ctx.measureText(l).width);
  let left = widths.reduce((a, b) => a + b, 0) * clamp(k);
  ctx.fillStyle = color;
  lines.forEach((l, i) => {
    const w = Math.min(widths[i], left); left -= w;
    if (w <= 0) return;
    ctx.save();
    // Clip only while the line is being written: slanted letters ("?", "f") reach past the measured width.
    if (w < widths[i] - .5) { ctx.beginPath(); ctx.rect(x - size * .3, y + i * size * lh - size * 1.2, w + size * .3, size * 1.8); ctx.clip(); }
    ctx.fillText(l, x, y + i * size * lh);
    ctx.restore();
  });
  return y + (lines.length - 1) * size * lh;
}
export function handHeight(ctx, text, size, maxW, lh = 1.05) {
  ctx.font = `700 ${size}px ${HAND}`;
  return wrapText(ctx, text, maxW).length * size * lh;
}

export function label(ctx, text, x, y, color, k = 1, size = 30) {
  ctx.font = `700 ${size}px ${TYPE}`; ctx.fillStyle = color;
  ctx.fillText(typed(text, k), x, y);
}

function pacifier(ctx, cx, cy, s, color, ring) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.strokeStyle = ring; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 7, 6.5, 0, 7); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, -1, 11, 7.5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -9, 4.5, 5, 0, 0, 7); ctx.fill();
  ctx.restore();
}
// "retrinho" wordmark: the last o is a pacifier.
export function wordmark(ctx, x, y, ink, accent, size = 40) {
  ctx.font = `800 ${size}px ${SANS}`; ctx.fillStyle = ink;
  ctx.fillText('retrinh', x, y);
  const w = ctx.measureText('retrinh').width;
  pacifier(ctx, x + w + size * .34, y - size * .3, size / 34, accent, ink);
  return w + size * .7;
}
export function cadHeader(ctx, W, text, page, ink, k = 1) {
  ctx.globalAlpha = k;
  // A long name drops the period ("· Retro 2026"), then shrinks; it is never cut.
  let s = text.toUpperCase();
  ctx.font = `700 28px ${TYPE}`;
  if (ctx.measureText(s).width > W - 300) s = s.split(' · ')[0];
  label(ctx, s, 72, 118, ink, 1, fitFont(ctx, s, W - 300, 28, z => `700 ${z}px ${TYPE}`, 16));
  if (page) {
    ctx.font = `700 46px ${HAND}`; ctx.fillStyle = ink; ctx.textAlign = 'right';
    ctx.fillText(`pág. ${page}`, W - 72, 120); ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}
// Footer: wordmark on the left, the address on a butter label on the right, big enough to read on a phone story.
// bg (optional) is the page color, so the label never melts into a butter page.
export function cadFooter(ctx, W, H, ink, accent, bg) {
  ctx.save();
  wordmark(ctx, 72, H - 60, ink, accent, 40);
  const size = 38;
  ctx.font = `700 ${size}px ${TYPE}`;
  const tw = ctx.measureText(SITE).width, padX = 20, th = 62;
  const x1 = W - 72, x0 = x1 - tw - padX * 2, y0 = H - 104;
  const tab = bg && bg.toUpperCase() === PAL.butter ? '#FFFFFF' : PAL.butter;
  ctx.translate((x0 + x1) / 2, y0 + th / 2); ctx.rotate(-.012);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.roundRect(-(x1 - x0) / 2 + 5, -th / 2 + 6, x1 - x0, th, 8); ctx.fill();
  ctx.fillStyle = tab; ctx.beginPath(); ctx.roundRect(-(x1 - x0) / 2, -th / 2, x1 - x0, th, 8); ctx.fill();
  ctx.fillStyle = PAL.ink; ctx.textAlign = 'center';
  ctx.fillText(SITE, 0, size * .32);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = ink; ctx.textAlign = 'right';
  ctx.font = `700 26px ${TYPE}`; ctx.fillText('faça a do seu filho em', W - 76, y0 - 14);
  ctx.restore();
}
export function tape(ctx, x, y, w, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(255,250,235,.72)'; ctx.fillRect(-w / 2, -26, w, 52);
  ctx.strokeStyle = 'rgba(120,100,60,.12)'; ctx.lineWidth = 2;
  for (let i = -w / 2; i < w / 2; i += 9) { ctx.beginPath(); ctx.moveTo(i, -26); ctx.lineTo(i + 4, -20); ctx.stroke(); }
  ctx.restore();
}
