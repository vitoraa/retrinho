// The top half of the number cards: a real object from the house instead of an icon.
// drawHero(ctx, spec, t) draws on a 1080×900 area; callers translate and scale it.
import { HAND, TYPE, PAL as C, seg, outCubic, outBack, hand, wrapText, penFor, fitFont, tape } from './caderneta.js?v=32';

const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
// Same "random" every time: the still image, the video and the screen must match.
const rnd = (i, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const say = (ctx, text, x, y, size, color, rot, k, maxW = 600) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); hand(ctx, text, 0, 0, size, color, k, maxW); ctx.restore(); };
// A pen stroke through points, drawn up to k (0..1).
function pen(ctx, pts, k, color, width) {
  const n = (pts.length - 1) * Math.max(0, Math.min(1, k)); if (n <= 0) return;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i <= Math.floor(n); i++) ctx.lineTo(...pts[i]);
  const i = Math.floor(n), f = n - i;
  if (f > 0 && pts[i + 1]) ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
  ctx.stroke(); ctx.lineCap = 'butt';
}

// ---------- Diapers: a leaning pile next to a measuring tape ----------
function foldedDiaper(ctx, w, h) {
  ctx.fillStyle = 'rgba(42,15,8,.20)'; rr(ctx, -w / 2 + 8, -h / 2 + 10, w, h, h * .45); ctx.fill();
  ctx.fillStyle = '#FFFDF8'; rr(ctx, -w / 2, -h / 2, w, h, h * .45); ctx.fill();
  ctx.strokeStyle = 'rgba(35,32,28,.22)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-w / 2 + 26, 2); ctx.quadraticCurveTo(0, 12, w / 2 - 20, 0); ctx.stroke();
  ctx.fillStyle = C.sky; rr(ctx, w / 2 - 92, -h / 2 + 7, 46, h - 20, 6); ctx.fill();
}
function diapers(ctx, t, spec) {
  const n = 13, h = 54, base = 850;
  for (let i = 0; i < n; i++) {
    const k = outCubic(seg(t, i * .11, i * .11 + .3)); if (k <= 0) break;
    const lean = (i / n) ** 2 * 74;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 2);
    ctx.translate(390 + lean + (rnd(i) - .5) * 44, base - i * (h + 2) - (1 - k) * 240); ctx.rotate((rnd(i, 2) - .5) * .09 + i * .005);
    foldedDiaper(ctx, 400 + rnd(i, 3) * 40, h); ctx.restore();
  }
  // measuring tape hanging beside the pile
  const m = outCubic(seg(t, .4, 1.8)), x = 742, top = base + 26 - 730 * m;
  ctx.fillStyle = 'rgba(42,15,8,.18)'; ctx.fillRect(x + 8, top + 8, 66, base + 26 - top);
  ctx.fillStyle = C.butter; ctx.fillRect(x, top, 66, base + 26 - top);
  ctx.fillStyle = C.ink;
  for (let y = base + 26, j = 0; y > top + 8; y -= 22, j++) ctx.fillRect(x, y, j % 5 ? 20 : 38, 4);
  if (spec.hero?.label) {
    say(ctx, spec.hero.label, 836, 210, 84, penFor(spec.theme.bg), -.05, seg(t, 1.8, 2.4), 230);
    pen(ctx, [[900, 240], [880, 268], [850, 278], [822, 270]], seg(t, 2.4, 2.8), penFor(spec.theme.bg), 6);
  }
}

// ---------- Diaper money: the receipt from the drugstore ----------
function receipt(ctx, t, spec) {
  const { qty = '', price = '', total = '' } = spec.hero || {};
  const w = 560, h = 800, x = 260, out = outCubic(seg(t, 0, 1.4)), vis = h * (.35 + .65 * out);
  ctx.save(); ctx.translate(540, 460); ctx.rotate(-.03); ctx.translate(-540, -460);
  const y = 60;
  const shape = (dx, dy) => {
    ctx.beginPath(); ctx.moveTo(x + dx, y + dy);
    for (let i = 0; i <= 20; i++) ctx.lineTo(x + dx + i * w / 20, y + dy + (i % 2 ? -14 : 0));
    for (let i = 20; i >= 0; i--) ctx.lineTo(x + dx + i * w / 20, y + dy + vis + (i % 2 ? 14 : 0));
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(35,32,28,.18)'; shape(14, 18); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; shape(0, 0); ctx.fill(); ctx.clip();
  const L = x + 44, R = x + w - 44; ctx.fillStyle = C.ink;
  const line = (txt, yy, size, align = 'left', weight = 700) => { ctx.font = `${weight} ${size}px ${TYPE}`; ctx.textAlign = align; ctx.fillText(txt, align === 'center' ? x + w / 2 : align === 'right' ? R : L, y + yy); };
  const dash = (yy) => { ctx.save(); ctx.setLineDash([12, 9]); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(L, y + yy); ctx.lineTo(R, y + yy); ctx.stroke(); ctx.restore(); };
  line('FARMÁCIA', 82, 52, 'center'); line('aberta de madrugada', 122, 27, 'center', 400);
  dash(158);
  line('FRALDA', 218, 34); line(`${qty} x ${price}`, 218, 34, 'right');
  line('LENÇO UMEDECIDO', 276, 34); line('???', 276, 34, 'right');
  line('POMADA', 334, 34); line('???', 334, 34, 'right');
  line('CHOCOLATE', 392, 34); line('(pra mim)', 392, 30, 'right', 400);
  dash(432);
  line('SÓ AS FRALDAS', 494, 34); line(total, 562, 62, 'right');
  dash(604);
  ctx.fillStyle = C.ink;
  for (let i = 0, bx = L; bx < R - 8; i++) { const bw = 3 + Math.floor(rnd(i, 9) * 4) * 3; ctx.fillRect(bx, y + 636, Math.min(bw, R - bx), 84); bx += bw + 4 + Math.floor(rnd(i, 5) * 3) * 3; }
  line('VOLTE SEMPRE', 762, 30, 'center');
  ctx.restore(); ctx.textAlign = 'left';
  say(ctx, 'voltamos', 856, 790, 62, C.pen, -.12, seg(t, 1.7, 2.2), 230);
}

// ---------- Weight: the chart of the health booklet, with this child's two dots ----------
function weightChart(ctx, t, spec) {
  const { from = '', to = '', now = 'hoje' } = spec.hero || {};
  const x0 = 170, x1 = 960, y0 = 790, y1 = 110;
  ctx.fillStyle = 'rgba(18,48,74,.14)'; rr(ctx, 112, 72, 880, 800, 10); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, 98, 56, 880, 800, 10); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#CFE3EC';
  for (let x = x0; x <= x1; x += 52) { ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y0); ctx.stroke(); }
  for (let y = y0; y >= y1; y -= 52) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1 - 10, y); ctx.stroke(); }
  ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1 - 10, y0); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.font = `700 28px ${TYPE}`; ctx.fillText('PESO', x0 + 16, y1 + 6); ctx.textAlign = 'right'; ctx.fillText('IDADE', x1 - 16, y0 + 42); ctx.textAlign = 'left';
  const a = [x0 + 60, y0 - 110], b = [x1 - 190, y1 + 150], pts = [];
  for (let i = 0; i <= 30; i++) { const p = i / 30; pts.push([a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * (1 - (1 - p) ** 1.9) + Math.sin(i * 1.7) * 2.5]); }
  pen(ctx, pts, seg(t, .4, 1.7), C.pen, 8);
  const dot = ([x, y], k) => { ctx.fillStyle = C.coralDeep; ctx.beginPath(); ctx.arc(x, y, 19 * outBack(k), 0, 7); ctx.fill(); };
  if (t > .1) dot(a, seg(t, .1, .4)); if (t > 1.7) dot(b, seg(t, 1.7, 2));
  say(ctx, `nasci: ${from}`, a[0] + 46, a[1] + 42, 66, C.pen, -.02, seg(t, .3, .9), 440);
  say(ctx, `${now}: ${to}`, b[0] - 210, b[1] - 56, 74, C.pen, -.03, seg(t, 1.9, 2.5), 440);
}

// ---------- Height: pencil marks on the door frame ----------
function doorMarks(ctx, t, spec) {
  const { from = '', to = '', since = 'há 1 ano', now = 'hoje' } = spec.hero || {};
  const x = 190, w = 230;
  ctx.fillStyle = 'rgba(18,48,74,.16)'; ctx.fillRect(x + 14, 0, w, 900);
  ctx.fillStyle = '#E9D3AE'; ctx.fillRect(x, 0, w, 900);
  ctx.fillStyle = '#DBBF91'; ctx.fillRect(x + w - 30, 0, 30, 900); ctx.fillRect(x, 0, 8, 900);
  ctx.strokeStyle = 'rgba(140,100,50,.28)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 26 + i * 29, 0); ctx.bezierCurveTo(x + 26 + i * 29 + 16 * (rnd(i) - .5), 300, x + 26 + i * 29 + 26 * (rnd(i, 2) - .5), 600, x + 26 + i * 29, 900); ctx.stroke(); }
  const mark = (y, a, b, at, big) => {
    pen(ctx, [[x + 14, y + 4], [x + 130, y - 2], [x + 300, y + 2]], seg(t, at, at + .35), C.ink, big ? 9 : 7);
    say(ctx, a, x + 330, y - 4, big ? 104 : 84, C.pen, -.02, seg(t, at + .2, at + .7), 520);
    ctx.globalAlpha = seg(t, at + .5, at + .8); ctx.font = `700 34px ${TYPE}`; ctx.fillStyle = spec.theme.ink; ctx.fillText(b.toUpperCase(), x + 334, y + 46); ctx.globalAlpha = 1;
  };
  mark(690, from, since, .2); mark(250, to, now, 1.2, true);
  pen(ctx, [[x + 262, 650], [x + 266, 470], [x + 262, 300]], seg(t, 1, 1.5), C.coralDeep, 7);
  pen(ctx, [[x + 240, 334], [x + 262, 296], [x + 286, 332]], seg(t, 1.5, 1.7), C.coralDeep, 7);
}

// ---------- Sleep: the 24-hour chart on the fridge, scribbled until the writer fell asleep ----------
function sleepChart(ctx, t, spec) {
  const days = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'], x0 = 214, cw = 31, y0 = 190, rh = 88;
  ctx.save(); ctx.translate(540, 450); ctx.rotate(.014); ctx.translate(-540, -450);
  ctx.fillStyle = 'rgba(22,51,42,.16)'; rr(ctx, 84, 66, 928, 850, 8); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, 70, 48, 928, 850, 8); ctx.fill();
  ctx.fillStyle = C.ink; ctx.font = `700 34px ${TYPE}`; ctx.fillText('SONO DA SEMANA', 108, 112);
  ctx.font = `700 24px ${TYPE}`; ctx.textAlign = 'center';
  for (const h of [0, 6, 12, 18, 24]) ctx.fillText(`${h}h`, x0 + h * cw, y0 - 20);
  ctx.textAlign = 'left';
  ctx.strokeStyle = '#D9DED6'; ctx.lineWidth = 2;
  for (let h = 0; h <= 24; h++) { ctx.lineWidth = h % 6 ? 2 : 4; ctx.beginPath(); ctx.moveTo(x0 + h * cw, y0); ctx.lineTo(x0 + h * cw, y0 + rh * 7); ctx.stroke(); }
  const baby = !spec.hero || spec.hero.baby;
  days.forEach((d, r) => {
    const y = y0 + r * rh;
    ctx.strokeStyle = '#D9DED6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(108, y + rh); ctx.lineTo(x0 + 24 * cw, y + rh); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.font = `700 28px ${TYPE}`; ctx.fillText(d, 112, y + 54);
    const j = (s) => (rnd(r, s) - .5) * 1.4;
    const naps = baby ? [[0, 2.4 + j(1)], [3.4 + j(2), 6.3 + j(3)], [8.6 + j(4), 10.3 + j(5)], [12.6 + j(6), 15 + j(7)], [16.6 + j(8), 17.8 + j(9)], [20 + j(10), 24]]
      : [[0, 3 + j(1)], [3.7 + j(1), 6.6 + j(3)], [12.8 + j(4), 14.6 + j(5)], [20.4 + j(6), 24]];
    const at = .2 + r * .27, last = r === 6;
    (last ? naps.slice(0, 2) : naps).forEach(([a, b], q, list) => {
      const pts = [], n = Math.max(4, Math.round((b - a) * 3.2));
      for (let i = 0; i <= n; i++) pts.push([x0 + (a + (b - a) * i / n) * cw + 3, y + (i % 2 ? 66 : 22) + rnd(i + r * 9, q) * 8]);
      pen(ctx, pts, seg(t, at + q * .05, at + .22 + q * .05), C.pen, 6);
      // Sunday: the pen slides off, asleep
      if (last && q === list.length - 1) pen(ctx, [[x0 + 210, y + 40], [x0 + 300, y + 34], [x0 + 420, y + 52], [x0 + 540, y + 48], [x0 + 630, y + 74], [x0 + 700, y + 118]], seg(t, at + .3, at + .9), C.pen, 6);
    });
  });
  ctx.restore();
  say(ctx, 'aqui dormiu quem anotava', 440, 876, 54, C.pen, -.01, seg(t, 2.8, 3.5), 560);
}

// ---------- "Shhhh": written all over the page ----------
function shhh(ctx, t, spec) {
  const ink = penFor(spec.theme.bg);
  const at = [[70, 150, 92, -.08], [420, 100, 66, .05], [700, 190, 118, -.05], [150, 320, 128, .04], [610, 380, 84, -.1], [60, 500, 78, -.03], [380, 540, 158, -.05], [820, 520, 74, .08], [130, 700, 108, .05], [560, 730, 90, -.04], [800, 680, 80, .03], [90, 860, 70, -.05], [380, 870, 96, .03], [720, 860, 66, -.06]];
  at.forEach(([x, y, s, r], i) => { ctx.globalAlpha = .45 + .55 * rnd(i, 4); say(ctx, 'sh' + 'h'.repeat(1 + Math.floor(rnd(i, 7) * 4)), x, y, s, i === 6 ? C.coralDeep : ink, r, seg(t, i * .13, i * .13 + .3), 500); });
  ctx.globalAlpha = 1;
}

// ---------- Born the same day: a crowd of dots, one of them circled ----------
function crowd(ctx, t, spec) {
  const cols = 24, rows = 20, me = 9 * cols + 15;
  for (let i = 0; i < cols * rows; i++) {
    const x = 92 + (i % cols) * 39 + (rnd(i) - .5) * 13, y = 80 + Math.floor(i / cols) * 41 + (rnd(i, 2) - .5) * 13;
    if (t < rnd(i, 3) * 1.2 - .25) continue;
    ctx.fillStyle = i === me ? C.butter : spec.theme.ink; ctx.globalAlpha = i === me ? 1 : .55;
    ctx.beginPath(); ctx.arc(x, y, i === me ? 17 : 10, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const mx = 92 + 15 * 39, my = 80 + 9 * 41, pts = [];
  for (let i = 0; i <= 40; i++) { const a = -.6 + i / 40 * Math.PI * 2.25, r = 50 + i * .35; pts.push([mx + Math.cos(a) * r * 1.12, my + Math.sin(a) * r]); }
  pen(ctx, pts, seg(t, 1.5, 2.1), '#FFFFFF', 11);
  const w = 190; ctx.save(); ctx.globalAlpha = seg(t, 2.0, 2.2); ctx.translate(mx + 176, my - 92); ctx.rotate(-.05); ctx.fillStyle = '#FFFFFF'; rr(ctx, -w / 2, -58, w, 92, 8); ctx.fill(); ctx.restore();
  say(ctx, 'eu', mx + 142, my - 64, 92, C.pen, -.05, seg(t, 2.1, 2.5));
}

// ---------- Calories of breastfeeding: a tray of brigadeiros ----------
function brigadeiros(ctx, t) {
  ctx.fillStyle = 'rgba(35,32,28,.16)'; rr(ctx, 122, 128, 860, 680, 44); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; rr(ctx, 108, 110, 860, 680, 44); ctx.fill();
  ctx.strokeStyle = C.sage; ctx.lineWidth = 8; rr(ctx, 132, 134, 812, 632, 30); ctx.stroke();
  for (let i = 0; i < 20; i++) {
    const x = 218 + (i % 5) * 160, y = 220 + Math.floor(i / 5) * 154, k = outBack(seg(t, i * .06, i * .06 + .3));
    if (k <= 0) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rnd(i) * 6);
    ctx.fillStyle = C.coral; ctx.beginPath();
    for (let a = 0; a <= 32; a++) { const r = (a % 2 ? 66 : 58) * k, v = a / 32 * Math.PI * 2; ctx.lineTo(Math.cos(v) * r, Math.sin(v) * r); }
    ctx.fill();
    if (i === 7 || i === 13 || i === 14) { ctx.fillStyle = 'rgba(42,15,8,.25)'; ctx.beginPath(); ctx.arc(0, 0, 40 * k, 0, 7); ctx.fill(); ctx.restore(); continue; }   // already eaten
    ctx.fillStyle = '#4A2A1B'; ctx.beginPath(); ctx.arc(0, 0, 46 * k, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8A5A3C'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let s = 0; s < 17; s++) { const a = rnd(s, i + 1) * 6.28, r = Math.sqrt(rnd(s, i + 40)) * 37 * k, d = rnd(s, i + 80) * 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * r + Math.cos(d) * 10, Math.sin(a) * r + Math.sin(d) * 10); ctx.stroke(); }
    ctx.restore();
  }
  ctx.lineCap = 'butt';
}

// ---------- Vocabulary: the list on the fridge ----------
function wordList(ctx, t, spec) {
  ctx.save(); ctx.translate(540, 450); ctx.rotate(-.03); ctx.translate(-540, -450);
  ctx.fillStyle = 'rgba(18,48,74,.16)'; ctx.fillRect(234, 70, 640, 800);
  ctx.fillStyle = '#FFFDF8'; ctx.fillRect(218, 50, 640, 800);
  ctx.strokeStyle = '#BFDCEB'; ctx.lineWidth = 3;
  for (let y = 210; y < 840; y += 98) { ctx.beginPath(); ctx.moveTo(244, y + 16); ctx.lineTo(832, y + 16); ctx.stroke(); }
  ctx.fillStyle = C.ink; ctx.font = `700 36px ${TYPE}`; ctx.fillText('JÁ SABE FALAR', 262, 128);
  const first = (spec.hero?.first || 'não').toLowerCase();
  const list = [first, 'não', 'mais', 'não', 'meu', 'nãããão'].map((w, i) => i === 1 && first === 'não' ? 'dá' : w);
  list.slice(0, spec.hero?.count || 6).forEach((w, i) => { ctx.font = `700 88px ${HAND}`; const s = fitFont(ctx, w, 540, 88, z => `700 ${z}px ${HAND}`); hand(ctx, w, 270 + rnd(i) * 26, 212 + i * 98, s, C.pen, seg(t, .2 + i * .3, .5 + i * .3), 560); });
  tape(ctx, 540, 52, 220, .03);
  ctx.restore();
}

// ---------- Before and now: tally marks ----------
function tally(ctx, t, spec) {
  const { before = 9, after = 4 } = spec.hero || {}, ink = penFor(spec.theme.bg);
  const row = (n, y, name, at) => {
    n = Math.min(40, Math.max(0, Math.round(n)));
    const groups = Math.max(1, Math.ceil(n / 5)), s = Math.min(1.7, 860 / (groups * 215)), h = 135 * Math.max(.75, s), w = 14 * Math.max(.7, Math.min(1.3, s));
    ctx.font = `700 40px ${TYPE}`; ctx.fillStyle = spec.theme.ink; ctx.fillText(name, 110, y - 262);
    for (let i = 0; i < n; i++) {
      const g = Math.floor(i / 5), q = i % 5, x0 = 130 + g * 215 * s, x = x0 + q * 38 * s, k = seg(t, at + i * .06, at + i * .06 + .16);
      if (q === 4) pen(ctx, [[x0 - 22 * s, y - 12], [x0 + 138 * s, y - h * .88]], k, ink, w);
      else pen(ctx, [[x + rnd(i) * 8, y - h], [x - rnd(i, 2) * 8, y]], k, ink, w);
    }
  };
  row(before, 400, 'ANTES', .1); row(after, 810, 'AGORA', 1.2);
}

// ---------- What they tried to stop the crying: the note on the fridge ----------
function note(ctx, t, spec) {
  const k = outBack(seg(t, 0, .4)), text = spec.hero?.text || '';
  ctx.save(); ctx.translate(540, 460); ctx.rotate(-.045); ctx.scale(.9 + .1 * k, .9 + .1 * k);
  ctx.fillStyle = 'rgba(20,48,74,.22)'; ctx.fillRect(-340 + 14, -360 + 20, 690, 730);
  ctx.fillStyle = C.butter; ctx.beginPath(); ctx.moveTo(-345, -365); ctx.lineTo(345, -365); ctx.lineTo(345, 290); ctx.lineTo(265, 365); ctx.lineTo(-345, 365); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#EDC04C'; ctx.beginPath(); ctx.moveTo(345, 290); ctx.lineTo(265, 365); ctx.lineTo(262, 282); ctx.closePath(); ctx.fill();
  let size = 124, lines;
  for (; size > 50; size -= 4) { ctx.font = `700 ${size}px ${HAND}`; lines = wrapText(ctx, text, 580); if (lines.length * size * 1.02 <= 540 && lines.every(l => ctx.measureText(l).width <= 580)) break; }
  hand(ctx, text, -290, -lines.length * size * .51 + size * .78, size, C.pen, seg(t, .4, 2), 580, 1.02);
  tape(ctx, 0, -365, 220, .04);
  ctx.restore();
}

// ---------- No photo: a birthday cake, and the first word in a balloon ----------
function cake(ctx, t, spec) {
  const n = Math.max(1, Math.min(3, spec.hero.years || 1)), ink = C.ink;
  ctx.fillStyle = 'rgba(35,32,28,.16)'; ctx.beginPath(); ctx.ellipse(556, 812, 410, 46, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(540, 792, 400, 44, 0, 0, 7); ctx.fill();
  const tier = (x, y, w, h, body, top) => {
    ctx.fillStyle = body; rr(ctx, x, y, w, h, 22); ctx.fill();
    ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.quadraticCurveTo(x, y, x + 26, y); ctx.lineTo(x + w - 26, y); ctx.quadraticCurveTo(x + w, y, x + w, y + 26);
    for (let i = 0; i < 8; i++) { const a = x + w - i * w / 8, b = a - w / 8, d = 50 + rnd(i, w) * 46; ctx.lineTo(a, y + 40); ctx.bezierCurveTo(a, y + d + 24, b, y + d + 24, b, y + 40); }
    ctx.closePath(); ctx.fill();
  };
  tier(230, 540, 620, 250, '#C98A5B', '#FFFDF8'); tier(330, 370, 420, 180, '#C98A5B', C.coral);
  for (let i = 0; i < 26; i++) { ctx.fillStyle = [C.sky, C.butter, C.sage][i % 3]; ctx.save(); ctx.translate(262 + rnd(i) * 556, 690 + rnd(i, 2) * 76); ctx.rotate(rnd(i, 3) * 3); ctx.fillRect(-13, -4, 26, 8); ctx.restore(); }
  for (let i = 0; i < n; i++) {
    const x = 540 + (i - (n - 1) / 2) * 116, lean = (rnd(i + 2) - .5) * .22;
    ctx.save(); ctx.translate(x, 376); ctx.rotate(lean);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-13, -150, 26, 150); ctx.fillStyle = C.coralDeep; for (let y = -140; y < -8; y += 42) ctx.fillRect(-13, y, 26, 18);
    ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(0, -168); ctx.stroke();
    const f = 1 + .1 * Math.sin(t * 9 + i * 2); ctx.translate(Math.sin(t * 6 + i) * 3, -170); ctx.scale(f, 1 / f);
    ctx.fillStyle = C.coral; ctx.beginPath(); ctx.moveTo(0, -78); ctx.bezierCurveTo(40, -30, 30, 0, 0, 4); ctx.bezierCurveTo(-30, 0, -40, -30, 0, -78); ctx.fill();
    ctx.fillStyle = '#FFF4C9'; ctx.beginPath(); ctx.ellipse(0, -16, 11, 20, 0, 0, 7); ctx.fill(); ctx.restore();
  }
}
function bubble(ctx, t, spec) {
  const k = outBack(seg(t, 0, .35)), text = spec.hero.text || '';
  ctx.save(); ctx.translate(540, 440); ctx.rotate(-.03); ctx.scale(k, k);
  const path = () => { ctx.beginPath(); ctx.ellipse(0, 0, 410, 280, 0, 2.2, 2.2 + 5.95); ctx.lineTo(-330, 390); ctx.closePath(); };
  ctx.save(); ctx.translate(14, 18); ctx.fillStyle = 'rgba(35,32,28,.16)'; path(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#FFFFFF'; path(); ctx.fill(); ctx.strokeStyle = C.pen; ctx.lineWidth = 8; ctx.lineJoin = 'round'; path(); ctx.stroke();
  let size = 220, lines;
  for (; size > 60; size -= 6) { ctx.font = `700 ${size}px ${HAND}`; lines = wrapText(ctx, text, 620); if (lines.length <= 3 && lines.length * size < 380 && lines.every(l => ctx.measureText(l).width <= 620)) break; }
  lines.forEach((l, i) => { ctx.font = `700 ${size}px ${HAND}`; hand(ctx, l, -ctx.measureText(l).width / 2, (i - (lines.length - 1) / 2) * size * .95 + size * .28, size, C.pen, seg(t, .3 + i * .2, 1.1 + i * .2), 800); });
  ctx.restore();
}

const DRAW = { diapers, receipt, weightChart, doorMarks, sleepChart, shhh, crowd, brigadeiros, wordList, tally, note, cake, bubble };
export const HERO_KINDS = Object.keys(DRAW);
// Some objects only stand in for a missing photo.
export const heroOn = (spec, photo) => !!spec.hero && (!spec.hero.fallback || !photo);
export function drawHero(ctx, spec, t) { ctx.save(); DRAW[spec.hero.kind](ctx, t, spec); ctx.restore(); ctx.globalAlpha = 1; }
