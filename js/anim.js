// Animated card renderer: drawFrame(ctx, spec, t, title, opts) for t in seconds.
// The same frame feeds the screen and, later, video export.
import { lum, rr, drawIcon } from './render.js?v=28';
import { HAND, TYPE, NUM, SANS, PAL, isDark, penFor, gridFor, paper, hand, handHeight, cadHeader, cadFooter, wordmark, tape, wrapText, countUp, fitFont } from './caderneta.js?v=28';
import { drawHero, heroOn } from './heroes.js?v=28';
import { drawObjectCard, objDuration, OBJ_HITS } from './objects.js?v=28';

export const W = 1080, H = 1920;
const HERO_TOP = 190, HERO_H = 900;
export const durationFor = (layout) => layout === 'abertura' ? 7 : 5.5;
// Moment used for the still image: everything has arrived.
export const stillTime = (layout) => (layout === 'abertura' ? 1.6 : 0) + 4.3;

const clamp = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const outCubic = (x) => 1 - (1 - x) ** 3;
const inOut = (x) => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
const outBack = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const lerp = (a, b, k) => a + (b - a) * k;


// Photo with slow zoom (Ken Burns), cropped to cover the box.
function photoKB(ctx, img, x, y, w, h, t) {
  const z = 1.14 - .14 * outCubic(seg(t, 0, 6));
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * z;
  const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) * .35, iw, ih);
  ctx.restore();
}

// ---------- Signature animations, each drawn inside a box {x,y,w,h} ----------
function foot(ctx, x, y, s, rot, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, -18, 22, 34, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 34, 16, 18, 0, 0, 7); ctx.fill();
  ctx.restore();
}
function sigWalk(ctx, t, th, b) {
  const n = 9, s = Math.max(1.3, Math.min(2.1, Math.min(b.w, b.h) / 300));
  const rot = Math.atan2(-(b.h * .7), b.w * .75) + Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const at = .2 + i * .38;
    if (t < at) break;
    const a = seg(t, at, at + .18) * (1 - .65 * seg(t, at + 2.4, at + 3));
    const p = i / (n - 1);
    const x = b.x + b.w * (.1 + p * .78) + (i % 2 ? 1 : -1) * 22 * s;
    const y = b.y + b.h * (.88 - p * .74);
    ctx.globalAlpha = a;
    foot(ctx, x + 8, y + 10, s, rot, 'rgba(0,0,0,.28)');
    foot(ctx, x, y, s, rot, th.accent);
  }
  ctx.globalAlpha = 1;
}
function sigMilk(ctx, t, th, b) {
  const k = Math.min(b.w / 420, b.h / 780);
  ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + 40 * k); ctx.scale(k, k);
  const bw = 330, bh = 560, top = -bh / 2;
  const level = outCubic(seg(t, .3, 2.3)) * .86;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, -95 + 10, top - 90 + 12, 190, 100, 20); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -95, top - 90, 190, 100, 20); ctx.fill();
  ctx.fillStyle = '#FFC9A8'; ctx.beginPath(); ctx.ellipse(0, top - 110, 55, 70, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, -bw / 2 + 14, top + 14, bw, bh, 60); ctx.fill();
  ctx.save(); rr(ctx, -bw / 2, top, bw, bh, 60); ctx.clip();
  ctx.fillStyle = '#E8F7FF'; ctx.fillRect(-bw / 2, top, bw, bh);
  const ly = top + bh * (1 - level);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.moveTo(-bw / 2, top + bh);
  for (let x = 0; x <= bw; x += 10) ctx.lineTo(-bw / 2 + x, ly + Math.sin(x / 40 + t * 5) * 10);
  ctx.lineTo(bw / 2, top + bh); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const by = top + bh - ((t * 160 + i * 97) % (bh * level + 1));
    ctx.fillStyle = '#7FD6FFAA'; ctx.beginPath(); ctx.arc(-100 + i * 40, by, 8 + (i % 3) * 4, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#0D2340'; ctx.lineWidth = 8;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(bw / 2 - 70, top + i * bh / 5); ctx.lineTo(bw / 2 - 20, top + i * bh / 5); ctx.stroke(); }
  ctx.restore();
}
const STARS = Array.from({ length: 22 }, (_, i) => [((i * 397) % 1000) / 1000, ((i * 211) % 760) / 760, 4 + (i % 3) * 3, i]);
function sigStars(ctx, t, th, b) {
  for (const [px, py, r, i] of STARS) {
    ctx.globalAlpha = seg(t, i * .05, i * .05 + .4) * (.45 + .55 * Math.abs(Math.sin(t * 2 + i)));
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(b.x + px * b.w, b.y + py * b.h, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function sigMoon(ctx, t, b) {
  const k = outCubic(seg(t, .1, 2.2));
  const size = Math.min(b.w, b.h) * .5;
  const mx = b.x + lerp(b.w * .15, b.w * .55, k), my = b.y + lerp(b.h * .95, b.h * .35, k);
  drawIcon(ctx, 'moon', mx, my, size, '#FFE9A8', '#000000');
}
function sigClock(ctx, t, th, x, y) {
  ctx.fillStyle = th.ink; ctx.globalAlpha = .95;
  ctx.font = `700 72px ${NUM}`; ctx.textAlign = 'right';
  const mins = Math.floor(seg(t, .2, 3) * 300);
  ctx.fillText(`${String(Math.floor(mins / 60) + 1).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`, x, y);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}
function sigNotes(ctx, t, th, b) {
  for (let i = 0; i < 7; i++) {
    const p = ((t * .35 + i / 7) % 1);
    const x = b.x + b.w * ((i * .37) % 1) + Math.sin(t * 2 + i) * 30;
    const y = b.y + b.h * (1 - p);
    ctx.globalAlpha = seg(t, i * .15, i * .15 + .3) * Math.sin(p * Math.PI);
    drawIcon(ctx, 'note', x, y, 90 + (i % 3) * 30, th.accent, th.ink);
  }
  ctx.globalAlpha = 1;
}
function sigHeart(ctx, t, th, b, bpm) {
  const beat = (t * bpm / 60) % 1;
  const s = 1 + .14 * Math.exp(-beat * 9);
  ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(s, s);
  drawIcon(ctx, 'heart', 0, 0, Math.min(b.w, b.h) * .9, th.accent, '#5A0010');
  ctx.restore();
}
function sigECG(ctx, t, x0, x1, yb, amp = 110) {
  const len = x1 - x0, head = (t * 420) % (len + 200);
  ctx.strokeStyle = '#23201C'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = 0; x <= Math.min(head, len); x += 4) {
    const ph = (x / 230) % 1;
    const y = ph > .4 && ph < .46 ? -amp * Math.sin((ph - .4) / .06 * Math.PI) : ph > .46 && ph < .5 ? amp * .45 * Math.sin((ph - .46) / .04 * Math.PI) : 0;
    x === 0 ? ctx.moveTo(x0 + x, yb + y) : ctx.lineTo(x0 + x, yb + y);
  }
  ctx.stroke();
}

// ---------- Polaroid ----------
const POL_BASE = { cx: W / 2, cy: HERO_TOP + 430, w: 640, h: 790, pad: 26, foot: 96, rot: -.035, hold: 'tape' };
// Nobody tapes every photo at the same angle: each card has its own tilt and its own way of holding the photo.
const POL_WAYS = [{}, { rot: .048, hold: 'clip', cx: W / 2 - 24 }, { rot: -.062, hold: 'corners', cx: W / 2 + 14 }, { rot: .022, hold: 'two', cx: W / 2 - 10 }];
const POL_OF = { age: 0, firsts: 1, night: 2, toddle: 3, quote: 2, heart: 1, firstword: 3, walk: 2, music: 3, bed: 1, breastfeed: 2, preemie: 1 };
const polFor = (id) => ({ ...POL_BASE, ...POL_WAYS[POL_OF[id] ?? 0] });
function holdPhoto(ctx, POL) {
  const { w, h, hold } = POL;
  if (hold === 'clip') {
    ctx.save(); ctx.translate(-w / 2 + 120, -h / 2 + 6); ctx.rotate(-.06);
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.roundRect(-20, -46, 46, 134, 23); ctx.stroke();
    ctx.strokeStyle = '#8C949B'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(-24, -52, 46, 134, 23); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-13, -26, 24, 88, 12); ctx.stroke(); ctx.restore();
  } else if (hold === 'corners') {
    ctx.fillStyle = PAL.ink; const s = 74;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(sx * (w / 2 + 7), sy * (h / 2 + 7)); ctx.lineTo(sx * (w / 2 + 7 - s), sy * (h / 2 + 7)); ctx.lineTo(sx * (w / 2 + 7), sy * (h / 2 + 7 - s)); ctx.closePath(); ctx.fill(); }
  } else if (hold === 'two') { tape(ctx, -w / 2 + 30, -h / 2 + 24, 190, -.75); tape(ctx, w / 2 - 30, -h / 2 + 24, 190, .72); }
  else tape(ctx, 0, -h / 2, 210, -.05);
}
function polaroid(ctx, img, t, { drop = [0, .45], from = null, k = 1, id = 'age', caption = '' } = {}) {
  const POL = polFor(id);
  const d = outBack(seg(t, drop[0], drop[1]));
  let cx = POL.cx, cy = POL.cy - (1 - d) * 260, w = POL.w, h = POL.h, rot = POL.rot - (1 - d) * .25, pad = POL.pad, foot = POL.foot;
  if (from) { // morph from a full-bleed rect
    cx = lerp(from.x + from.w / 2, POL.cx, k); cy = lerp(from.y + from.h / 2, POL.cy, k);
    w = lerp(from.w, POL.w, k); h = lerp(from.h, POL.h, k); rot = POL.rot * k; pad = POL.pad * k; foot = POL.foot * k;
  }
  ctx.save();
  ctx.globalAlpha = from ? 1 : Math.min(1, .4 + d * 2);
  ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(ctx, -w / 2 + 18, -h / 2 + 22, w, h, 10 * k); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -w / 2, -h / 2, w, h, 10 * k); ctx.fill();
  photoKB(ctx, img, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2 - foot, t);
  if (caption && k > .95) {
    ctx.globalAlpha = from ? seg(k, .95, 1) : seg(t, .4, .7);
    const z = fitFont(ctx, caption, w - pad * 2 - 40, 66, z => `700 ${z}px ${HAND}`, 30);
    ctx.fillStyle = PAL.pen; ctx.fillText(caption, -w / 2 + pad + 14, h / 2 - foot / 2 - 12 + z * .3);
    ctx.globalAlpha = 1;
  }
  if (k > .95) holdPhoto(ctx, POL);
  ctx.restore();
}

// ---------- Hero by layout ----------
function hero(ctx, spec, t, th, photo, layout, bpm) {
  const id = spec.id;
  const full = { x: 0, y: HERO_TOP, w: W, h: HERO_H };
  if (heroOn(spec, photo)) { ctx.save(); ctx.translate(0, HERO_TOP - 10); drawHero(ctx, spec, t); ctx.restore(); return; }

  if (!photo) {
    if (id === 'walk' || id === 'toddle') sigWalk(ctx, t, th, full);
    else if (id === 'milk') sigMilk(ctx, t, th, full);
    else if (id === 'music') { sigNotes(ctx, t, th, full); drawIcon(ctx, 'note', W / 2, HERO_TOP + HERO_H / 2, 420 * (1 + .05 * Math.sin(t * 8)) * popIn(t), th.accent, th.ink); }
    else if (id === 'night') { sigStars(ctx, t, th, full); sigMoon(ctx, t, full); sigClock(ctx, t, th, W - 80, HERO_TOP + 110); }
    else if (id === 'heart') { sigHeart(ctx, t, th, { x: 290, y: HERO_TOP + 100, w: 500, h: 500 }, bpm); sigECG(ctx, t, 60, W - 60, HERO_TOP + HERO_H - 110); }
    else drawIcon(ctx, spec.icon, W / 2, HERO_TOP + HERO_H / 2 + Math.sin(t * 2) * 14, 560 * popIn(t), th.accent, th.ink);
    return;
  }

  if (layout === 'fundo') {
    const bh = HERO_TOP + HERO_H + 40;
    photoKB(ctx, photo, 0, 0, W, bh, t);
    ctx.save();
    if (id === 'night') { ctx.fillStyle = 'rgba(13,33,52,.6)'; ctx.fillRect(0, 0, W, bh); }
    else { ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = .35; ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, bh); }
    ctx.restore();
    const g = ctx.createLinearGradient(0, bh * .6, 0, bh);
    g.addColorStop(0, th.bg + '00'); g.addColorStop(1, th.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, bh);
    const g2 = ctx.createLinearGradient(0, 0, 0, 230);
    g2.addColorStop(0, th.bg + 'cc'); g2.addColorStop(1, th.bg + '00');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, 230);
    if (id === 'walk') sigWalk(ctx, t, th, { x: 0, y: HERO_TOP + 300, w: W, h: 600 });
    else if (id === 'milk') sigMilk(ctx, t, th, { x: 700, y: HERO_TOP + 380, w: 340, h: 560 });
    else if (id === 'night') { sigStars(ctx, t, th, full); sigMoon(ctx, t, { x: 520, y: HERO_TOP, w: 520, h: 520 }); sigClock(ctx, t, th, W - 80, HERO_TOP + 110); }
    else if (id === 'heart') { sigHeart(ctx, t, th, { x: 760, y: HERO_TOP + 40, w: 260, h: 260 }, bpm); sigECG(ctx, t, 60, W - 60, HERO_TOP + HERO_H - 70, 90); }
    return;
  }

  // polaroid and abertura share the companion animations
  const behind = () => {
    if (id === 'night') { sigStars(ctx, t, th, full); sigMoon(ctx, t, { x: 560, y: HERO_TOP - 60, w: 520, h: 520 }); }
    if (id === 'music') sigNotes(ctx, t, th, full);
  };
  const front = () => {
    if (id === 'walk' || id === 'toddle') sigWalk(ctx, t, th, { x: 0, y: HERO_TOP + HERO_H - 330, w: W, h: 330 });
    else if (id === 'milk') sigMilk(ctx, t, th, { x: 760, y: HERO_TOP + 420, w: 300, h: 500 });
    else if (id === 'night') sigClock(ctx, t, th, W - 80, HERO_TOP + HERO_H - 20);
    else if (id === 'heart') { sigHeart(ctx, t, th, { x: 760, y: HERO_TOP - 10, w: 280, h: 280 }, bpm); sigECG(ctx, t, 60, W - 60, HERO_TOP + HERO_H - 30, 70); }
    else drawIcon(ctx, spec.icon, W / 2 + POL_BASE.w / 2 - 30, HERO_TOP + 70, 170 * outBack(seg(t, .25, .6)), th.accent, th.ink);
  };
  behind();
  polaroid(ctx, photo, t, { id, caption: id === 'walk' || id === 'toddle' ? '' : spec.cad?.caption });
  front();
}

// ---------- Frame ----------
export const cardDuration = (spec, layout) => spec.obj ? objDuration(spec.obj.kind) : durationFor(layout);
export const cardStill = (spec, layout) => spec.obj ? objDuration(spec.obj.kind) - .3 : stillTime(layout);
export const cardHits = (spec, layout) => spec.obj ? (OBJ_HITS[spec.obj.kind] || []) : (layout === 'abertura' ? [1.5, 3.6, 4.3] : [2.0, 2.7]);
// Something is on the page from the first frame: the header is there, the hero pops in within ~0.3 s.
const popIn = (t) => .55 + .45 * outBack(seg(t, 0, .35));

export function drawFrame(ctx, spec, t, title, { photo = null, layout = 'polaroid', bpm = 140, page = 0, video = false } = {}) {
  const cad = spec.cad || { headerText: 'Caderneta', sign: '' };
  if (spec.obj) { drawObjectCard(ctx, spec.obj.kind, t, { ...spec.obj, ...cad, page, video }, photo); return; }
  const th = spec.theme;
  const dark = isDark(th.bg);
  const pen = penFor(th.bg);
  const mark = dark ? PAL.coral : PAL.coralDeep;
  const intro = photo && layout === 'abertura' ? 1.6 : 0;   // seconds of full-screen photo before the card
  const tt = t - intro;
  const [gl, ga] = gridFor(th.bg);
  paper(ctx, W, H, th.bg, gl, ga);

  if (intro && t < intro + .6) {
    // Opening: full-screen photo, then it shrinks into the polaroid
    const k = inOut(seg(t, intro - .1, intro + .6));
    polaroid(ctx, photo, t, { from: { x: 0, y: 0, w: W, h: H }, k, id: spec.id });
    ctx.globalAlpha = 1 - seg(t, intro - .4, intro);
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 20;
    wordmark(ctx, 72, 118, '#FFFFFF', PAL.coral, 40);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    return;
  }

  hero(ctx, spec, intro ? t - intro + .8 : t, th, photo, intro ? 'polaroid' : layout, bpm);

  cadHeader(ctx, W, `${cad.headerText} · ${title}`, page, th.ink, intro ? 1 : .6 + .4 * seg(tt, 0, .2));

  // text
  const x = 72, maxW = W - 144;
  let y = HERO_TOP + HERO_H + 20;
  const fade = (a, b, dy = 30) => { const k = outCubic(seg(tt, a, b)); ctx.globalAlpha = k; return (1 - k) * dy; };
  ctx.fillStyle = th.ink;

  ctx.font = `700 32px ${TYPE}`;
  ctx.globalAlpha = .5 + .5 * seg(tt, 0, .2);
  const kLines = wrapText(ctx, spec.kicker.toUpperCase(), maxW);
  const kTotal = kLines.join('').length;
  let shown = Math.round(kTotal * seg(tt, 0, .6));
  for (const l of kLines) { y += 42; const n = Math.min(l.length, shown); shown -= n; ctx.fillText(l.slice(0, n), x, y); }
  ctx.globalAlpha = 1;

  // Everything below must clear the footer label ("faça a do seu filho em", ~150 px reserve).
  const bottom = H - 150;
  const linesOf = (txt, font) => { ctx.font = font; return txt && String(txt).trim() ? wrapText(ctx, txt, maxW) : []; };
  if (spec.quote) {
    y += 40;
    const sign = spec.conn ? `— ${spec.conn}` : '';
    let hs = 96;
    while (hs > 56 && y + 90 + handHeight(ctx, spec.shock, hs, maxW) + 40 + (sign ? 50 : 0) > bottom) hs -= 4;
    y = hand(ctx, spec.shock, x, y + 90 * hs / 96, hs, pen, seg(tt, .8, 2.6), maxW) + 40;
    if (sign) {
      ctx.globalAlpha = seg(tt, 2.6, 3.0);
      fitFont(ctx, sign, maxW, 40, z => `600 ${z}px ${SANS}`); ctx.fillStyle = th.ink;
      ctx.fillText(sign, x, y + 50);
    }
    ctx.globalAlpha = 1;
  } else {
    // Shrink the number and the lines under it together until the pen line fits; empty lines take no room.
    let k = 1, size, uLines, sLines, hs;
    for (;; k -= .05) {
      size = 260 * k;
      ctx.font = `700 ${size}px ${NUM}`;
      while (ctx.measureText(spec.big).width > maxW && size > 60) { size -= 6; ctx.font = `700 ${size}px ${NUM}`; }
      uLines = linesOf(spec.unit, `600 ${44 * k}px ${SANS}`);
      sLines = linesOf(spec.shock, `500 ${42 * k}px ${SANS}`);
      const lh = 54 * k;
      const below = y + size + uLines.length * lh + (uLines.length ? 26 * k : 0) + sLines.length * lh + 40 * k;
      hs = 76;
      const connH = () => spec.conn ? handHeight(ctx, spec.conn, hs, maxW) : 0;
      while (below + connH() > bottom && hs > 48) hs -= 4;
      if (below + connH() <= bottom || k <= .66) break;
    }
    const lh = 54 * k;
    ctx.fillStyle = th.ink;
    ctx.font = `700 ${size}px ${NUM}`;
    y += size * .95;
    ctx.globalAlpha = seg(tt, .35, .5);
    const pop = 1 + .06 * Math.sin(Math.PI * seg(tt, 2.0, 2.35));
    ctx.save(); ctx.translate(x - 4, y); ctx.scale(pop, pop);
    ctx.fillText(countUp(spec.big, outCubic(seg(tt, .4, 2.0))), 0, 0);
    ctx.restore();
    y += size * (/[,gjpqyç]/.test(spec.big) ? .15 : .06);   // letters that go below the line need room

    ctx.font = `600 ${44 * k}px ${SANS}`;
    let dy = fade(1.8, 2.2);
    for (const l of uLines) { y += lh; ctx.fillText(l, x, y + dy); }
    if (uLines.length) y += 26 * k;
    ctx.font = `500 ${42 * k}px ${SANS}`;
    dy = fade(2.1, 2.6);
    for (const l of sLines) { y += lh; ctx.fillText(l, x, y + dy); }
    ctx.globalAlpha = 1;
    y += 40 * k;
    // the closing line, written in pen
    if (spec.conn) hand(ctx, spec.conn, x, y + hs * .85, hs, pen, seg(tt, 2.7, 3.7), maxW);
  }
  ctx.globalAlpha = 1;
  cadFooter(ctx, W, H, th.ink, mark, th.bg);
}

// The video's opening: the child's photo fills the screen, then shrinks into the photo on the first card.
// k 0..1 is the shrinking; tCard is the card's own time underneath, so the zoom matches when it lands.
export function drawOpening(ctx, spec, photo, title, t, k, tCard) {
  const e = inOut(clamp(k));
  const pul = spec.obj?.kind === 'pulseira', land = pul || (!spec.obj && !heroOn(spec, photo)), POL = polFor(spec.id);
  const to = pul ? { cx: 540, cy: 640, w: 600, h: 700, pad: 28, foot: 100, rot: .035, z: 1 } : { ...POL, z: 1.14 - .14 * outCubic(seg(tCard, 0, 6)) };
  ctx.save();
  ctx.globalAlpha = land ? 1 - seg(k, .85, 1) : 1 - e;   // cards with no polaroid: the photo fades into them
  if (!land) Object.assign(to, { cx: W / 2, cy: H / 2, w: W, h: H, pad: 0, foot: 0, rot: 0 });
  const w = lerp(W, to.w, e), h = lerp(H, to.h, e), pad = to.pad * e, foot = to.foot * e;
  ctx.save();
  ctx.translate(lerp(W / 2, to.cx, e), lerp(H / 2, to.cy, e)); ctx.rotate(to.rot * e);
  if (land) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-w / 2, -h / 2, w, h); }
  const bw = w - pad * 2, bh = h - pad * 2 - foot;
  const s = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight) * lerp(1 + .03 * t, to.z, land ? e : 0);
  const iw = photo.naturalWidth * s, ih = photo.naturalHeight * s;
  ctx.beginPath(); ctx.rect(-w / 2 + pad, -h / 2 + pad, bw, bh); ctx.clip();
  ctx.drawImage(photo, -w / 2 + pad + (bw - iw) / 2, -h / 2 + pad + (bh - ih) * .35, iw, ih);
  ctx.restore();
  ctx.globalAlpha = 1 - seg(k, 0, .35);
  if (ctx.globalAlpha > 0) {
    let g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, 'rgba(20,18,15,.5)'); g.addColorStop(1, 'rgba(20,18,15,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 300);
    g = ctx.createLinearGradient(0, 1050, 0, H);
    g.addColorStop(0, 'rgba(20,18,15,0)'); g.addColorStop(.6, 'rgba(20,18,15,.72)'); g.addColorStop(1, 'rgba(20,18,15,.8)'); ctx.fillStyle = g; ctx.fillRect(0, 1050, W, H - 1050);
    wordmark(ctx, 72, 150, '#FFFFFF', PAL.coral, 52);
    let size = 150, lines;
    for (;; size -= 6) { ctx.font = `700 ${size}px ${NUM}`; lines = wrapText(ctx, title, W - 144); if (size <= 72 || (lines.length <= 3 && lines.every(l => ctx.measureText(l).width <= W - 144))) break; }
    ctx.fillStyle = '#FFFFFF';
    lines.forEach((l, i) => ctx.fillText(l, 72, 1610 - (lines.length - 1 - i) * size * 1.02));
  }
  ctx.restore();
}

// A stand-in "photo" so the layouts can be judged before choosing a real one.
export function samplePhoto() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 900, 1200); g.addColorStop(0, '#F6D7C3'); g.addColorStop(1, '#9CC7E6');
  x.fillStyle = g; x.fillRect(0, 0, 900, 1200);
  x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(450, 1180, 520, 420, 0, 0, 7); x.fill();           // blanket
  x.fillStyle = '#E9EEF5'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(120 + i * 140, 900 + (i % 2) * 30, 18, 0, 7); x.fill(); }
  x.fillStyle = '#F2C9A5'; x.beginPath(); x.arc(450, 560, 250, 0, 7); x.fill();                         // head
  x.beginPath(); x.arc(205, 580, 50, 0, 7); x.arc(695, 580, 50, 0, 7); x.fill();                          // ears
  x.fillStyle = '#F5A5A0'; x.globalAlpha = .6; x.beginPath(); x.arc(330, 650, 50, 0, 7); x.arc(570, 650, 50, 0, 7); x.fill(); x.globalAlpha = 1;
  x.strokeStyle = '#5A3A2A'; x.lineWidth = 12; x.lineCap = 'round';
  x.beginPath(); x.arc(360, 560, 40, .15 * Math.PI, .85 * Math.PI); x.stroke();                         // closed eyes
  x.beginPath(); x.arc(540, 560, 40, .15 * Math.PI, .85 * Math.PI); x.stroke();
  x.beginPath(); x.arc(450, 660, 30, .2 * Math.PI, .8 * Math.PI); x.stroke();                           // smile
  x.beginPath(); x.moveTo(450, 320); x.bezierCurveTo(520, 250, 560, 330, 500, 350); x.stroke();          // hair curl
  return c.toDataURL('image/jpeg', .9);
}
