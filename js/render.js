// Draws share-ready cards on canvas at final resolution.

export const SIZES = { story: [1080, 1920], feed: [1080, 1350] };
import { NUM, SANS, TYPE, CAD_FONTS, PAL, paper, gridFor, penFor, isDark, cadHeader, cadFooter, hand, handHeight, tape } from './caderneta.js?v=28';
import { drawCtaPage } from './objects.js?v=28';
import { drawHero, heroOn } from './heroes.js?v=28';
const DISPLAY = NUM;
const BODY = SANS;
const MARK = 'retrinho · faça a retro do seu filho';

const ICONS = {
  heart: 'M12 21s-7.5-4.6-9.6-9.4C1 8.3 3 5 6.4 5c2.1 0 3.6 1.2 4.6 2.7C12 6.2 13.5 5 15.6 5 19 5 21 8.3 19.6 11.6 17.5 16.4 12 21 12 21z',
  star: 'M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.5 5.8 21.1l1.6-7L2 9.3l7.1-.7z',
  bottle: 'M9.5 1.5h5v2.5h-5zM8 4.5h8l1.5 3.5v12.5A2 2 0 0 1 15.5 22.5h-7a2 2 0 0 1-2-2V8z',
  steps: 'M7 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM5 14.5h4.2c0 2.4-.6 4-2.1 4s-2.1-1.6-2.1-4zM17 6c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM15 17.5h4.2c0 2.4-.6 4-2.1 4s-2.1-1.6-2.1-4z',
  moon: 'M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z',
  diaper: 'M2.5 6h19v4.5c0 5.3-4.3 9.5-9.5 9.5S2.5 15.8 2.5 10.5z',
  drop: 'M12 2s7.5 8.3 7.5 13.2a7.5 7.5 0 0 1-15 0C4.5 10.3 12 2 12 2z',
  zz: 'M4 4h8v2.2L7.2 12H12v2H4v-2.2L8.8 6H4zM13 12h7v2l-4.2 5H20v2h-7v-2l4.2-5H13z',
  ruler: 'M3 16.5L16.5 3 21 7.5 7.5 21zM7 14.5l1.5 1.5M9.5 12l2 2M12 9.5l1.5 1.5M14.5 7l2 2',
  flag: 'M5 2h2v20H5zM7 3h12l-2.5 4.5L19 12H7z',
  note: 'M9 18.5a3 3 0 1 1-2-2.83V4.5l12-2.5v13a3 3 0 1 1-2-2.83V6.3L9 8z',
  chat: 'M3 5.5A2.5 2.5 0 0 1 5.5 3h13A2.5 2.5 0 0 1 21 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.2A2.5 2.5 0 0 1 3 14.5z',
  // coin face with an engraved rim, sitting on a short stack (filled evenodd, see EVENODD)
  coin: 'M12 .8a7.2 7.2 0 1 0 0 14.4A7.2 7.2 0 1 0 12 .8zM12 2.6a5.4 5.4 0 1 1 0 10.8A5.4 5.4 0 1 1 12 2.6zM12 5.3a2.7 2.7 0 1 0 0 5.4A2.7 2.7 0 1 0 12 5.3zM3.8 17.6h16.4a.9.9 0 0 1 0 1.8H3.8a.9.9 0 0 1 0-1.8zM5.4 21.6h13.2a.8.8 0 0 1 0 1.6H5.4a.8.8 0 0 1 0-1.6z',
  headphones: 'M2.6 14A9.4 9.4 0 0 1 21.4 14H19.4A7.4 7.4 0 0 0 4.6 14zM1.8 15.6A2.2 2.2 0 0 1 4 13.4h3.2v8.6H4a2.2 2.2 0 0 1-2.2-2.2zM22.2 15.6A2.2 2.2 0 0 0 20 13.4h-3.2v8.6H20a2.2 2.2 0 0 0 2.2-2.2z'
};
// Icons with holes: filled with the even-odd rule so inner shapes cut out.
const EVENODD = new Set(['coin']);

let grain;
function grainPattern(ctx) {
  if (!grain) {
    grain = document.createElement('canvas');
    grain.width = grain.height = 200;
    const g = grain.getContext('2d'), d = g.createImageData(200, 200);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22;
    }
    g.putImageData(d, 0, 0);
  }
  return ctx.createPattern(grain, 'repeat');
}

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  // bias crop slightly upward: faces are usually in the upper third
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) * 0.35, iw, ih);
}

function drawIcon(ctx, name, cx, cy, size, fill, shadow) {
  const p = new Path2D(ICONS[name] || ICONS.star);
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  ctx.lineWidth = 1.6; ctx.lineJoin = ctx.lineCap = 'round';
  const rule = EVENODD.has(name) ? 'evenodd' : 'nonzero';
  ctx.save(); ctx.translate(.9, .9); ctx.fillStyle = shadow; ctx.strokeStyle = shadow; ctx.fill(p, rule); ctx.stroke(p); ctx.restore();
  ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.fill(p, rule); ctx.stroke(p);
  ctx.restore();
}

function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}

function header(ctx, W, theme, title) {
  ctx.fillStyle = theme.ink;
  ctx.font = `800 40px ${DISPLAY}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('retrinho', 72, 118);
  ctx.font = `700 32px ${BODY}`;
  const tw = ctx.measureText(title).width;
  rr(ctx, W - 72 - tw - 56, 72, tw + 56, 64, 32);
  ctx.strokeStyle = theme.ink; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillText(title, W - 72 - tw - 28, 115);
}

function footer(ctx, W, H, theme) {
  ctx.globalAlpha = .7;
  ctx.fillStyle = theme.ink;
  ctx.font = `600 30px ${BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText(MARK, W / 2, H - 64);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function decor(ctx, W, H, theme, seed) {
  ctx.save();
  ctx.globalAlpha = lum(theme.bg) > .6 ? .35 : .16;
  ctx.fillStyle = theme.accent;
  ctx.beginPath(); ctx.arc(seed % 2 ? W + 60 : -60, H * .42, W * .48, 0, 7); ctx.fill();
  ctx.restore();
}

// Text block; returns height used. Shrinks until it fits; empty lines take no room.
const has = (v) => v != null && String(v).trim() !== '';
function textBlock(ctx, spec, x, top, maxW, maxH) {
  const t = spec.theme;
  const lines = (txt, w) => has(txt) ? wrap(ctx, txt, w) : [];
  // Real texts fit by ~.8; the floor only matters for unusually long ones.
  for (let k = 1; k >= .5; k -= .05) {
    const items = [];
    let y = 0;
    ctx.font = `700 ${34 * k}px ${TYPE}`;
    for (const l of lines(spec.kicker && spec.kicker.toUpperCase(), maxW)) { items.push(['kicker', l, y += 34 * k * 1.3]); }
    let bigSize = 250 * k;
    ctx.font = `700 ${bigSize}px ${DISPLAY}`;
    while (ctx.measureText(spec.big).width > maxW && bigSize > 60) { bigSize -= 6; ctx.font = `700 ${bigSize}px ${DISPLAY}`; }
    items.push(['big', spec.big, y += bigSize * 1.02, bigSize]);
    y += bigSize * .08;
    ctx.font = `600 ${44 * k}px ${BODY}`;
    const units = lines(spec.unit, maxW);
    for (const l of units) items.push(['unit', l, y += 44 * k * 1.25]);
    if (units.length) y += 30 * k;
    const shockFont = `500 ${44 * k}px ${BODY}`;
    if (spec.quote && has(spec.shock)) {
      const hs = 84 * k, hh = handHeight(ctx, spec.shock, hs, maxW);
      items.push(['quote', spec.shock, y + hs, hs]); y += hh + 20 * k;
    } else if (has(spec.shock)) {
      ctx.font = shockFont;
      for (const l of lines(spec.shock, maxW)) items.push(['shock', l, y += 44 * k * 1.25]);
    }
    if (has(spec.conn)) {
      y += 34 * k;
      const conn = spec.quote ? `— ${spec.conn}` : spec.conn;
      const cs = 64 * k, ch = handHeight(ctx, conn, cs, maxW);
      items.push(['conn', conn, y + cs * .85, cs]);
      y += ch;
    }
    if (y <= maxH || k <= .51) {
      for (const it of items) {
        const [kind, text, yy] = it;
        ctx.fillStyle = t.ink;
        if (kind === 'kicker') { ctx.font = `700 ${34 * k}px ${TYPE}`; ctx.fillText(text, x, top + yy); }
        if (kind === 'big') { ctx.font = `700 ${it[3]}px ${DISPLAY}`; ctx.fillText(text, x - 6, top + yy); }
        if (kind === 'quote') hand(ctx, text, x, top + yy, it[3], penFor(t.bg), 1, maxW);
        if (kind === 'unit') { ctx.font = `600 ${44 * k}px ${BODY}`; ctx.fillText(text, x, top + yy); }
        if (kind === 'shock') { ctx.font = shockFont; ctx.fillText(text, x, top + yy); }
        if (kind === 'conn') hand(ctx, text, x, top + yy, it[3], penFor(t.bg), 1, maxW);
      }
      return y;
    }
  }
  return 0;
}

export async function fontsReady() {
  try { await Promise.all(CAD_FONTS.map(f => document.fonts.load(f))); } catch { /* fallback fonts are fine */ }
}

export function renderCard(spec, photo, format, index, title) {
  const [W, H] = SIZES[format];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // The invitation page has no stats: draw it as its own caderneta page in this format.
  if (spec.obj?.kind === 'cta' || !spec.theme) {
    drawCtaPage(ctx, 99, { ...(spec.cad || {}), page: index + 1 }, W, H);
    return c;
  }
  const t = spec.theme;
  const [gl, ga] = gridFor(t.bg);
  paper(ctx, W, H, t.bg, gl, ga);

  const story = format === 'story';
  const photoH = story ? 900 : 560;
  const photoTop = story ? 190 : 170;
  const bleed = photo && index % 2 === 1;

  if (heroOn(spec, photo)) {
    const s = photoH / 900 * (story ? 1 : 1.02);
    ctx.save(); ctx.translate((W - 1080 * s) / 2, photoTop - 16); ctx.scale(s, s); drawHero(ctx, spec, 99); ctx.restore();
  } else if (photo && bleed) {
    const bh = photoTop + photoH + 40;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, bh); ctx.clip();
    drawCover(ctx, photo, 0, 0, W, bh);
    ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = .55; ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, bh);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, bh * .55, 0, bh);
    g.addColorStop(0, t.bg + '00'); g.addColorStop(1, t.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, bh);
    const g2 = ctx.createLinearGradient(0, 0, 0, 220);
    g2.addColorStop(0, t.bg + 'cc'); g2.addColorStop(1, t.bg + '00');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, 220);
    ctx.restore();
  } else if (photo) {
    const pw = story ? 760 : 520, ph = photoH - 40, pad = 22;
    ctx.save();
    ctx.translate(W / 2, photoTop + photoH / 2);
    ctx.rotate(index % 4 === 0 ? -.035 : .03);
    ctx.fillStyle = t.ink; ctx.globalAlpha = .22;
    rr(ctx, -pw / 2 + 18, -ph / 2 + 22, pw, ph, 10); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF';
    rr(ctx, -pw / 2, -ph / 2, pw, ph, 10); ctx.fill();
    ctx.save();
    rr(ctx, -pw / 2 + pad, -ph / 2 + pad, pw - pad * 2, ph - pad * 2 - (story ? 70 : 40), 4); ctx.clip();
    drawCover(ctx, photo, -pw / 2 + pad, -ph / 2 + pad, pw - pad * 2, ph - pad * 2 - (story ? 70 : 40));
    ctx.restore();
    tape(ctx, 0, -ph / 2, 200, -.05);
    ctx.restore();
    // sticker icon on the corner of the photo
    drawIcon(ctx, spec.icon, W / 2 + pw / 2 - 40, photoTop + 60, story ? 170 : 120, t.accent, t.ink);
  } else {
    drawIcon(ctx, spec.icon, W / 2, photoTop + photoH / 2, story ? 560 : 360, t.accent, t.ink);
  }

  cadHeader(ctx, W, `${spec.cad?.headerText || 'Caderneta'} · ${title}`, index + 1, t.ink);
  const top = photoTop + photoH + (story ? 30 : 10);
  textBlock(ctx, spec, 72, top, W - 144, H - top - 150);
  cadFooter(ctx, W, H, t.ink, isDark(t.bg) ? PAL.coral : PAL.coralDeep, t.bg);
  return c;
}

export function renderSummary(cards, photos, format, info) {
  const [W, H] = SIZES[format];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const t = { bg: '#14304A', ink: '#FFF4E4', accent: '#FFD86B' };
  paper(ctx, W, H, t.bg, PAL.sage, .08);
  cadHeader(ctx, W, `${cards[0]?.cad?.headerText || 'Caderneta'} · ${info.period}`, 0, t.ink);

  const story = format === 'story';
  ctx.fillStyle = t.ink;
  ctx.font = `700 ${story ? 92 : 76}px ${DISPLAY}`;
  const titleLines = wrap(ctx, info.headline, W - 144);
  let y = story ? 280 : 250;
  for (const l of titleLines) { ctx.fillText(l, 72, y); y += story ? 104 : 86; }

  // collage
  const tiles = photos.slice(0, 6);
  const withTheme = cards.filter(cd => cd.theme && cd.icon);
  const n = story ? 6 : 3;
  const cols = 3, rows = Math.ceil(n / cols);
  const gx = 72, gw = W - 144, gap = 18;
  const tw = (gw - gap * (cols - 1)) / cols;
  const th = story ? tw * 1.2 : tw * .9;
  const gy = y - 10;
  for (let i = 0; i < n; i++) {
    const x = gx + (i % cols) * (tw + gap), yy = gy + Math.floor(i / cols) * (th + gap);
    const card = withTheme[(i + 2) % withTheme.length];
    if (!card) continue;
    ctx.save();
    rr(ctx, x, yy, tw, th, 22); ctx.clip();
    ctx.fillStyle = card.theme.bg === t.bg ? '#21425F' : card.theme.bg; ctx.fillRect(x, yy, tw, th);
    if (tiles[i]) drawCover(ctx, tiles[i], x, yy, tw, th);
    else drawIcon(ctx, card.icon, x + tw / 2, yy + th / 2, tw * .55, card.theme.accent, card.theme.ink);
    ctx.restore();
  }
  y = gy + rows * (th + gap) + (story ? 40 : 10);

  // top 3 stats as colored rows
  const rowH = story ? 150 : 118;
  for (const s of info.stats.slice(0, story ? 4 : 3)) {
    if (y + rowH > H - 150) break;
    const th2 = s.theme.bg === t.bg ? { bg: s.theme.accent, ink: t.bg } : s.theme;
    rr(ctx, 72, y, W - 144, rowH - 18, 26);
    ctx.fillStyle = th2.bg; ctx.fill();
    ctx.fillStyle = th2.ink;
    ctx.font = `700 ${story ? 64 : 52}px ${DISPLAY}`;
    ctx.fillText(s.big, 108, y + (rowH - 18) / 2 + (story ? 24 : 19));
    const bw = ctx.measureText(s.big).width;
    ctx.font = `600 ${story ? 36 : 30}px ${BODY}`;
    const l = wrap(ctx, s.label, W - 144 - bw - 110);
    l.slice(0, 2).forEach((line, i) => ctx.fillText(line, 140 + bw, y + (rowH - 18) / 2 + 12 + (i - (Math.min(l.length, 2) - 1) / 2) * (story ? 40 : 34)));
    y += rowH;
  }
  cadFooter(ctx, W, H, t.ink, PAL.coral, t.bg);
  return c;
}

export { ICONS, DISPLAY, BODY, grainPattern, lum, rr, drawCover, drawIcon, wrap, header, footer };
