// "Caderneta" cards: each card is a real object of the first year, drawn on squared paper,
// with the baby narrating in pen. drawObjectCard(ctx, kind, t, data, photo) for t in seconds.
import { HAND, TYPE, NUM, SANS, PAL as C, clamp, seg, outCubic, outBack, countUp, wrapText as wrap,
  paper as paperWH, hand, label, cadHeader, cadFooter, tape } from './caderneta.js';

const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
export const W = 1080, H = 1920;
export const OBJ_DURATION = 6;
// Moments worth a chime in the music, per object.
export const OBJ_HITS = { pulseira: [1.4, 3.1], mamadeira: [3.0, 4.6], baba: [2.8, 3.8] };
const paper = (ctx, bg, line, a) => paperWH(ctx, W, H, bg, line, a);
const header = (ctx, d, ink, k) => cadHeader(ctx, W, d.headerText, d.page, ink, k);
const footer = (ctx, ink, accent) => cadFooter(ctx, W, H, ink, accent);
const sign = (d) => d.sign ? ` — ${d.sign}` : '';
function cover(ctx, img, x, y, w, h) {
  const iw0 = img.naturalWidth || img.width, ih0 = img.naturalHeight || img.height;
  const s = Math.max(w / iw0, h / ih0);
  const iw = iw0 * s, ih = ih0 * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) * .35, iw, ih);
}

// ---------- 1. Pulseira da maternidade ----------
function pulseira(ctx, t, d, photo) {
  paper(ctx, C.cream, C.sky, .55);
  header(ctx, d, C.ink, seg(t, 0, .4));

  // no photo: the inked footprints from the maternity souvenir
  if (!photo) {
    const foot = (x, y, flip, k) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1); ctx.rotate(-.12);
      ctx.globalAlpha = k * .85; ctx.fillStyle = C.coralDeep;
      ctx.beginPath(); ctx.ellipse(0, 40, 78, 150, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-8, 175, 62, 70, 0, 0, 7); ctx.fill();
      [[-58, -138, 30], [-8, -158, 24], [34, -150, 21], [66, -128, 18], [88, -98, 15]].forEach(([tx, ty, r]) => { ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.fill(); });
      ctx.restore();
    };
    foot(400, 600, -1, outBack(seg(t, .2, .6)));
    foot(680, 560, 1, outBack(seg(t, .5, .9)));
    ctx.globalAlpha = seg(t, .9, 1.3);
    hand(ctx, d.sign ? `pezinho d${d.sex === 'f' ? 'a' : 'o'} ${d.sign}, ${d.birthShort}` : `pezinho, ${d.birthShort}`, 300, 920, 58, C.pen, seg(t, .9, 1.6), 600);
    ctx.globalAlpha = 1;
  }
  // photo taped to the page
  const drop = photo ? outBack(seg(t, .1, .8)) : 0;
  if (photo) {
  ctx.save();
  ctx.globalAlpha = clamp(drop * 2);
  ctx.translate(540, 640 - (1 - drop) * 120); ctx.rotate(.035 - (1 - drop) * .15);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; rr(ctx, -300 + 14, -350 + 18, 600, 700, 6); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -300, -350, 600, 700, 6); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(-272, -322, 544, 544); ctx.clip();
  if (photo) cover(ctx, photo, -272, -322, 544, 544); else { ctx.fillStyle = C.sky; ctx.fillRect(-272, -322, 544, 544); }
  ctx.restore();
  ctx.font = `700 54px ${HAND}`; ctx.fillStyle = C.pen;
  ctx.fillText(d.sign ? `${d.sign}, ${d.birthShort}` : d.birthShort, -250, 296);
  tape(ctx, 0, -350, 230, -.06);
  ctx.restore();
  }

  // the hospital band slides in and snaps shut
  const slide = outCubic(seg(t, .6, 1.4));
  ctx.save();
  ctx.translate(540 - (1 - slide) * 1500, 1150); ctx.rotate(-.06);
  ctx.fillStyle = 'rgba(0,0,0,.16)'; rr(ctx, -720 + 10, -78 + 14, 1440, 156, 30); ctx.fill();
  ctx.fillStyle = C.lilac; rr(ctx, -720, -78, 1440, 156, 30); ctx.fill();
  ctx.strokeStyle = 'rgba(34,19,63,.10)'; ctx.lineWidth = 4;
  for (let x = -700; x < 720; x += 22) { ctx.beginPath(); ctx.moveTo(x, -70); ctx.lineTo(x, 70); ctx.stroke(); }
  ctx.fillStyle = C.cream;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(400 + i * 52, 0, 13, 0, 7); ctx.fill(); }
  // label
  ctx.fillStyle = '#FFFFFF'; rr(ctx, -360, -64, 720, 128, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(43,29,58,.25)'; ctx.lineWidth = 2; rr(ctx, -360, -64, 720, 128, 12); ctx.stroke();
  const k = seg(t, 1.4, 2.8);
  const rows = [`RN: ${(d.sign || '—').toUpperCase()}`, `NASC: ${d.birthDate}${d.birthTime ? '  ' + d.birthTime : ''}`, [d.weight && `PESO: ${d.weight}`, d.length && `EST: ${d.length}`].filter(Boolean).join('  ')];
  const total = rows.join('').length;
  let shown = Math.round(total * k);
  rows.forEach((r, i) => {
    const n = Math.min(r.length, shown); shown -= n;
    ctx.font = `${i ? 400 : 700} ${i ? 30 : 34}px ${TYPE}`; ctx.fillStyle = C.ink;
    ctx.fillText(r.slice(0, n), -336, -22 + i * 38);
  });
  // snap button
  const snap = outBack(seg(t, 2.8, 3.1));
  if (snap > 0) {
    ctx.save(); ctx.translate(-430, 0); ctx.scale(snap, snap);
    ctx.fillStyle = C.coralDeep; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(-12, -12, 12, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.globalAlpha = seg(t, 3.0, 3.3);
  label(ctx, 'IDENTIFICAÇÃO', 72, 1350, C.ink, seg(t, 3.0, 3.4), 30);
  ctx.globalAlpha = 1;
  const note = d.birthTimeSpoken ? `Cheguei às ${d.birthTimeSpoken}.\nJá avisando: esse vai ser meu horário.` : `Cheguei em ${d.birthShort}.\nDesde então, ninguém aqui dorme.`;
  const end = hand(ctx, note, 72, 1450, 84, C.pen, seg(t, 3.3, 4.9), W - 144);
  ctx.globalAlpha = seg(t, 4.9, 5.2);
  ctx.font = `700 58px ${HAND}`; ctx.fillStyle = C.pen; ctx.textAlign = 'right';
  if (d.sign) ctx.fillText(`— ${d.sign}`, W - 72, end + 90); ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  footer(ctx, C.ink, C.coralDeep);
}

// ---------- 2. Mamadeira com escala ----------
function mamadeira(ctx, t, d) {
  paper(ctx, C.sky, '#FFFFFF', .35);
  header(ctx, d, '#12304A', seg(t, 0, .4));
  const ink = '#12304A';
  const bx = 150, bw = 360, top = 560, bot = 1560, bh = bot - top;
  const step = [.5, 1, 2, 5, 10, 20, 50, 100, 200].find(s => d.milkL / s <= 10) || 500;   // up to ~10 printed marks
  const max = Math.ceil(d.milkL / step) * step + step;            // scale goes a bit past the value
  const k = outCubic(seg(t, .5, 3.0));
  const level = d.milkL / max * k;
  const ly = bot - bh * level;

  // nipple + collar
  ctx.fillStyle = 'rgba(255,196,140,.85)';
  ctx.beginPath(); ctx.moveTo(bx + 120, 470); ctx.bezierCurveTo(bx + 120, 330, bx + 150, 300, bx + bw / 2, 300);
  ctx.bezierCurveTo(bx + 210, 300, bx + 240, 330, bx + 240, 470); ctx.fill();
  ctx.fillStyle = C.coral; rr(ctx, bx - 14, 450, bw + 28, 120, 26); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let x = bx; x < bx + bw; x += 26) ctx.fillRect(x, 462, 10, 96);

  // body
  ctx.save(); rr(ctx, bx, top, bw, bh, 70); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(bx, top, bw, bh);
  ctx.fillStyle = '#FFF8EC';
  ctx.beginPath(); ctx.moveTo(bx, bot);
  for (let x = 0; x <= bw; x += 8) ctx.lineTo(bx + x, ly + Math.sin(x / 34 + t * 5) * 9 * (1 - seg(t, 3, 4) * .6));
  ctx.lineTo(bx + bw, bot); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const by = bot - ((t * 170 + i * 131) % Math.max(1, bh * level));
    ctx.fillStyle = 'rgba(159,216,245,.55)'; ctx.beginPath(); ctx.arc(bx + 60 + i * 42, by, 7 + (i % 3) * 4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx + 34, top + 40, 26, bh - 80);   // shine
  ctx.restore();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; rr(ctx, bx, top, bw, bh, 70); ctx.stroke();

  // graduations, printed like a real bottle
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.textAlign = 'right';
  for (let n = 0; n * step / 2 <= max; n++) {
    const v = n * step / 2, y = bot - bh * (v / max);
    if (y < top + 40 || y > bot - 30) continue;
    const major = n % 2 === 0;
    ctx.beginPath(); ctx.moveTo(bx + bw - (major ? 90 : 55), y); ctx.lineTo(bx + bw - 20, y); ctx.stroke();
    if (major) { ctx.font = `700 34px ${NUM}`; ctx.fillText(`${v.toLocaleString('pt-BR')} L`, bx + bw - 102, y + 12); }
  }
  ctx.textAlign = 'left';

  // the number rides the milk level
  const ny = Math.max(ly, 700);
  ctx.save(); ctx.setLineDash([10, 12]); ctx.strokeStyle = ink; ctx.lineWidth = 4;
  ctx.globalAlpha = seg(t, .5, .8);
  ctx.beginPath(); ctx.moveTo(bx + bw + 14, ly); ctx.lineTo(590, ny - 60); ctx.stroke(); ctx.restore();
  ctx.globalAlpha = seg(t, .4, .7);
  hand(ctx, 'Eu tomei', 590, 470, 84, C.pen, seg(t, .2, .9), 440);
  ctx.globalAlpha = seg(t, .5, .7);
  let size = 190; ctx.font = `700 ${size}px ${NUM}`;
  while (ctx.measureText(d.milkBig).width > 430 && size > 80) { size -= 6; ctx.font = `700 ${size}px ${NUM}`; }
  ctx.fillStyle = ink; ctx.fillText(countUp(d.milkBig, k), 584, ny);
  ctx.globalAlpha = 1;

  ctx.font = `500 40px ${SANS}`; ctx.fillStyle = ink;
  const shock = wrap(ctx, d.milkShock, 420);
  const sy = Math.max(ny, 700) + 90;
  shock.forEach((l, i) => { ctx.globalAlpha = seg(t, 3.0 + i * .15, 3.3 + i * .15); ctx.fillText(l, 590, sy + i * 52); });
  ctx.globalAlpha = 1;
  const hy = sy + shock.length * 52 + 120;
  hand(ctx, 'De nada.', 590, hy, 110, C.pen, seg(t, 3.8, 4.6), 440);
  // scribble underline
  const u = seg(t, 4.6, 5.0);
  if (u > 0) {
    ctx.strokeStyle = C.coralDeep; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 40 * u; i++) { const x = 590 + i * 9, y = hy + 34 + Math.sin(i * .9) * 6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke(); ctx.lineCap = 'butt';
  }
  ctx.globalAlpha = seg(t, 4.8, 5.2) * .8;
  label(ctx, 'MEDIDA: ESTIMATIVA PELA MÉDIA DA IDADE', 72, 1680, ink, 1, 24);
  ctx.globalAlpha = 1;
  footer(ctx, ink, C.coralDeep);
}

// ---------- 3. Babá eletrônica ----------
// A modern parent unit: infrared (black-and-white) camera view with the monitor's own on-screen UI.
const nvCache = new WeakMap();
function infrared(img, w, h) {
  if (nvCache.has(img)) return nvCache.get(img);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  cover(x, img, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h), a = px.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = Math.pow((a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255, .85);
    a[i] = 18 + l * 215; a[i + 1] = 20 + l * 220; a[i + 2] = 28 + l * 222;
  }
  x.putImageData(px, 0, 0);
  nvCache.set(img, c);
  return c;
}
// Stand-in camera view when there is no photo: a sleeping baby seen from above.
let sleeper = null;
function sleepingBaby(w, h) {
  if (sleeper) return sleeper;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#3A3D45'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#4A4E57'; for (let i = 0; i < 8; i++) x.fillRect(40 + i * 100, 0, 18, h);       // crib bars
  x.fillStyle = '#9A9EA6'; x.beginPath(); x.ellipse(w / 2, h * .9, w * .34, h * .42, 0, 0, 7); x.fill();   // blanket
  x.fillStyle = '#C9CCD2'; x.beginPath(); x.arc(w / 2, h * .42, 118, 0, 7); x.fill();                   // head
  x.strokeStyle = '#55585F'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.arc(w / 2 - 42, h * .42, 20, .15 * Math.PI, .85 * Math.PI); x.stroke();
  x.beginPath(); x.arc(w / 2 + 42, h * .42, 20, .15 * Math.PI, .85 * Math.PI); x.stroke();
  x.beginPath(); x.arc(w / 2, h * .42 + 46, 14, .2 * Math.PI, .8 * Math.PI); x.stroke();
  sleeper = c;
  return c;
}
function mic(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color; rr(ctx, -6, -14, 12, 20, 6); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -2, 10, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 15); ctx.stroke();
  ctx.restore();
}
function note(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(-6, 9, 6, 4.5, -.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-1, 8); ctx.lineTo(-1, -13); ctx.lineTo(10, -9); ctx.stroke();
  ctx.restore();
}
function moon(ctx, x, y, s, color, hole) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
  ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(6, -5, 11, 0, 7); ctx.fill();
  ctx.restore();
}
function baba(ctx, t, d, photo) {
  paper(ctx, C.night, C.lilac, .08);
  header(ctx, d, C.cream, seg(t, 0, .4));
  const cry = (tt) => [1.0, 1.7, 2.3, 2.6].reduce((m, p) => Math.max(m, tt > p ? Math.exp(-(tt - p) * 4) : 0), 0);
  const c = cry(t);

  ctx.globalAlpha = seg(t, .1, .5);
  label(ctx, 'BABÁ ELETRÔNICA', 72, 236, C.cream, seg(t, .1, .7), 34);
  ctx.globalAlpha = 1;

  const drop = outBack(seg(t, .05, .7));
  ctx.save();
  ctx.translate(540, 680 - (1 - drop) * 160); ctx.rotate(Math.sin(t * 40) * .01 * c);
  ctx.globalAlpha = clamp(drop * 2);
  const bw = 880, bh = 660;
  // short antenna
  ctx.fillStyle = '#E9E2D6'; rr(ctx, -bw / 2 + 100, -bh / 2 - 46, 52, 80, 22); ctx.fill();
  // body
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, -bw / 2 + 16, -bh / 2 + 22, bw, bh, 90); ctx.fill();
  ctx.fillStyle = '#F6F2EA'; rr(ctx, -bw / 2, -bh / 2, bw, bh, 90); ctx.fill();
  ctx.strokeStyle = C.lilac; ctx.lineWidth = 10; rr(ctx, -bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, 86); ctx.stroke();
  // sound lights on the top edge
  const lit = Math.round(c * 5);
  const leds = ['#5FD98A', '#5FD98A', C.butter, C.coral, C.coralDeep];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < lit ? leds[i] : 'rgba(43,29,58,.14)';
    rr(ctx, -100 + i * 42, -bh / 2 + 22, 30, 12, 6); ctx.fill();
  }
  // screen
  const sx = -bw / 2 + 46, sy = -bh / 2 + 52, sw = bw - 92, sh = 470;
  ctx.fillStyle = '#0B0C12'; rr(ctx, sx - 6, sy - 6, sw + 12, sh + 12, 30); ctx.fill();
  ctx.save(); rr(ctx, sx, sy, sw, sh, 26); ctx.clip();
  const on = seg(t, .5, .9);
  ctx.fillStyle = '#101218'; ctx.fillRect(sx, sy, sw, sh);
  ctx.globalAlpha = on; ctx.drawImage(photo ? infrared(photo, sw, sh) : sleepingBaby(sw, sh), sx, sy); ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(0, sy + sh / 2, sh * .35, 0, sy + sh / 2, sh * .95);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
  ctx.globalAlpha = on;
  // top bar: room name, signal, battery
  const tg = ctx.createLinearGradient(0, sy, 0, sy + 90); tg.addColorStop(0, 'rgba(0,0,0,.6)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tg; ctx.fillRect(sx, sy, sw, 90);
  ctx.font = `500 28px ${SANS}`; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(d.room, sx + 28, sy + 46);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(sx + sw - 170 + i * 14, sy + 48 - (i + 1) * 7, 9, (i + 1) * 7); }
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; rr(ctx, sx + sw - 96, sy + 22, 52, 26, 6); ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(sx + sw - 44, sy + 30, 5, 10); ctx.fillRect(sx + sw - 91, sy + 27, 28, 16);
  // "som detectado" chip while crying
  if (c > .25) {
    ctx.globalAlpha = on * Math.min(1, c * 2);
    ctx.font = `800 26px ${SANS}`;
    const txt = 'Som detectado', tw = ctx.measureText(txt).width + 76;
    ctx.fillStyle = C.coralDeep; rr(ctx, -tw / 2, sy + 82, tw, 50, 25); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(-tw / 2 + 30, sy + 107, 8 + c * 4, 0, 7); ctx.fill();
    ctx.fillText(txt, -tw / 2 + 52, sy + 117);
    ctx.globalAlpha = on;
  }
  // bottom bar: clock + controls
  const bg2 = ctx.createLinearGradient(0, sy + sh - 150, 0, sy + sh); bg2.addColorStop(0, 'rgba(0,0,0,0)'); bg2.addColorStop(1, 'rgba(0,0,0,.65)');
  ctx.fillStyle = bg2; ctx.fillRect(sx, sy + sh - 150, sw, 150);
  const mins = 60 + Math.floor(outCubic(seg(t, .6, 2.8)) * (d.clockMins - 60));
  const hh = String(Math.floor(mins / 60)).padStart(2, '0'), mm = String(mins % 60).padStart(2, '0');
  ctx.font = `700 96px ${NUM}`; ctx.fillStyle = '#FFFFFF';
  ctx.fillText(hh, sx + 28, sy + sh - 30);
  const hw = ctx.measureText(hh).width;
  ctx.globalAlpha = on * (t % 1 < .5 ? 1 : .25); ctx.fillText(':', sx + 34 + hw, sy + sh - 38);
  ctx.globalAlpha = on; ctx.fillText(mm, sx + 62 + hw, sy + sh - 30);
  const icons = [(x, y) => mic(ctx, x, y, 1.5, '#FFFFFF'), (x, y) => note(ctx, x, y, 1.5, '#FFFFFF'), (x, y) => moon(ctx, x, y, 1.4, '#FFFFFF', 'rgba(60,60,70,1)')];
  icons.forEach((f, i) => {
    const cx = sx + sw - 70 - (2 - i) * 92, cy = sy + sh - 66;
    ctx.fillStyle = 'rgba(60,60,70,.85)'; ctx.beginPath(); ctx.arc(cx, cy, 36, 0, 7); ctx.fill();
    f(cx, cy);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  // hardware buttons under the screen
  const by = sy + sh + 66;
  ctx.fillStyle = '#E4DDD0'; ctx.beginPath(); ctx.arc(0, by, 42, 0, 7); ctx.fill();
  mic(ctx, 0, by + 2, 1.6, '#8C8476');
  ctx.fillStyle = '#E4DDD0'; rr(ctx, -330, by - 26, 150, 52, 26); ctx.fill(); rr(ctx, 180, by - 26, 150, 52, 26); ctx.fill();
  ctx.font = `800 34px ${SANS}`; ctx.fillStyle = '#8C8476'; ctx.textAlign = 'center';
  ctx.fillText('–', -255, by + 12); ctx.fillText('+', 255, by + 12); ctx.textAlign = 'left';
  ctx.restore();

  // the baby points at itself
  const k = d.clockSpoken ? seg(t, 1.2, 2.0) : 0;
  if (d.clockSpoken) hand(ctx, `eu, às ${d.clockSpoken}`, 640, 236, 60, C.butter, k, 400);
  if (k >= 1) {
    const a = seg(t, 2.0, 2.4);
    ctx.strokeStyle = C.butter; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(900, 256); ctx.quadraticCurveTo(940, 300 * a + 256 * (1 - a), 880, 256 + 120 * a); ctx.stroke();
    if (a >= 1) { ctx.beginPath(); ctx.moveTo(880, 376); ctx.lineTo(866, 346); ctx.moveTo(880, 376); ctx.lineTo(906, 356); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }

  // text
  const ty = 1200;
  ctx.globalAlpha = seg(t, 2.6, 2.9);
  label(ctx, d.nightKicker.toUpperCase(), 72, ty, C.cream, seg(t, 2.6, 3.2), 30);
  ctx.globalAlpha = seg(t, 2.7, 2.9);
  ctx.font = `700 230px ${NUM}`; ctx.fillStyle = C.butter;
  ctx.fillText(countUp(d.nightBig, outCubic(seg(t, 2.7, 3.8))), 66, ty + 220);
  ctx.globalAlpha = 1;
  ctx.font = `500 40px ${SANS}`; ctx.fillStyle = C.cream;
  const lines = wrap(ctx, d.nightShock, W - 144);
  lines.forEach((l, i) => { ctx.globalAlpha = seg(t, 3.7 + i * .15, 4.0 + i * .15); ctx.fillText(l, 72, ty + 300 + i * 52); });
  ctx.globalAlpha = 1;
  hand(ctx, `Era saudade.${sign(d)}`, 72, ty + 300 + lines.length * 52 + 100, 88, C.butter, seg(t, 4.3, 5.3), W - 144);
  footer(ctx, C.cream, C.coral);
}

export const OBJECT_CARDS = ['pulseira', 'mamadeira', 'baba'];
export function drawObjectCard(ctx, kind, t, data, photo) {
  ctx.save();
  if (kind === 'pulseira') pulseira(ctx, t, data, photo);
  else if (kind === 'mamadeira') mamadeira(ctx, t, data);
  else baba(ctx, t, data, photo);
  ctx.restore();
}
