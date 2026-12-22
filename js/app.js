import { ageDays, defaultsFor, computeMetrics, PHASES, phaseOf, phaseValue, band } from './metrics.js';
import { buildCards, caption, periodTitle, headline, topStats, ageText, MILESTONES, compact, fmt, PALETTE } from './cards.js';
import { renderCard, renderSummary, fontsReady, drawIcon } from './render.js';
import { drawFrame, cardDuration, cardStill, cardHits } from './anim.js';
import { musicTrack } from './music.js';
import { zipStore } from './zip.js';

{
const $ = (id) => document.getElementById(id);
const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d); };

const per = (m) => m.band === 'bebe' ? 'até hoje' : 'no último ano';
const S = {
  feedsPerDay: { k: 'feedsPerDay', label: 'Mamadas por dia', min: 2, max: 16, step: 1, unit: '', hint: (v, m) => `umas ${fmt(m.feeds)} mamadas ${per(m)}` },
  milkCups: { k: 'milkCups', label: 'Copos ou mamadeiras de leite por dia', min: 0, max: 6, step: 1, unit: '', hint: (v, m) => `${fmt(m.milkL)} L de leite ${per(m)}` },
  nightWakes: { k: 'nightWakes', label: 'Vezes que acorda por noite', min: 0, max: 8, step: 1, unit: 'x', hint: (v, m) => v ? `${fmt(m.windowDays * v)} despertares ${per(m)}` : 'dorme a noite toda (sortudos)' },
  minutesPerWake: { k: 'minutesPerWake', label: 'Minutos acordados a cada vez', min: 5, max: 90, step: 5, unit: ' min', hint: (v, m) => `${fmt(m.nightHours)} h de madrugada ${per(m)}` },
  rockMinPerNight: { k: 'rockMinPerNight', label: 'Minutos ninando andando, por noite', min: 0, max: 120, step: 5, unit: ' min', hint: (v, m) => `${fmt(m.walkKm, 1)} km andados ${per(m)}` },
  bedMin: { k: 'rockMinPerNight', label: 'Minutos pra fazer dormir (colo, história, música)', min: 0, max: 120, step: 5, unit: ' min', hint: (v, m) => `${fmt(m.rockHours)} h fazendo dormir ${per(m)}` },
  diapersPerDay: { k: 'diapersPerDay', label: 'Fraldas por dia', min: 0, max: 14, step: 1, unit: '', hint: (v, m) => `${fmt(m.diapers)} fraldas ${per(m)}` }
};
const SLIDERS_BY_BAND = {
  bebe: ['feedsPerDay', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'],
  '1-2a': ['milkCups', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'],
  '2-3a': ['nightWakes', 'minutesPerWake', 'bedMin', 'diapersPerDay']
};
let SLIDERS = SLIDERS_BY_BAND.bebe.map(k => S[k]);
const DEFAULT_KEYS = ['feedsPerDay', 'milkCups', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'];
const defaultsAll = (d) => ({ milkCups: 2, ...defaultsFor(d) });

let state = {
  screen: 's-cover',
  input: { name: '', birth: daysAgo(33), sex: 'm', birthKg: 3.3, birthCm: 49.5, nowKg: null, nowCm: null, feeding: 'peito', stillBreastfeeds: false, milestones: {}, phases: {}, song: '', songPlaysPerDay: 5, words: null, quote: '', birthTime: '', wakeTime: '03:00', ...defaultsAll(33) },
  touched: {}
};
let photos = [];          // [{url, img}]
let built = null;         // {cards, metrics, title, urls:{story:[], feed:[]}, blobs:{...}}
let format = 'story';
let idx = 0, timer = 0, t0 = 0;
const DURATION = 6500;

const days = () => Math.max(0, ageDays(state.input.birth || localISO(new Date())));
const fullInput = () => ({ ...state.input, days: days(), year: new Date().getFullYear() });
const bandNow = () => band(days());

function show(id) {
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  state.screen = id;
  $(id).scrollTop = 0;
  if (id !== 'stories') stopTimer();
}

// ---------- Cover fan (rendered from a sample) ----------
async function cover() {
  await fontsReady();
  // the three notebook objects, drawn at their final frame
  const inp = { ...state.input, name: 'Theo', birth: daysAgo(33), days: 33, birthTime: '03:47', wakeTime: '03:12', ...defaultsAll(33) };
  const cards = buildCards(computeMetrics(inp), inp);
  const pick = ['pulseira', 'mamadeira', 'baba'].map(k => cards.find(c => c.obj?.kind === k)).filter(Boolean);
  const order = [pick[0], pick[1], pick[2]];
  $('fan').innerHTML = '';
  order.forEach((c, i) => {
    const cv = document.createElement('canvas'); cv.width = 540; cv.height = 960;
    const ctx = cv.getContext('2d'); ctx.scale(.5, .5);
    drawFrame(ctx, c, cardStill(c, 'polaroid'), periodTitle(33), { photo: null, layout: 'polaroid', page: i + 1 });
    const img = new Image();
    img.src = cv.toDataURL('image/jpeg', .85);
    img.alt = '';
    $('fan').appendChild(img);
  });
}

// ---------- Baby ----------
function syncBabyForm() {
  const i = state.input;
  $('name').value = i.name; $('birth').value = i.birth; $('birthTime').value = i.birthTime || '';
  $('birth').max = localISO(new Date());
  $('birthKg').value = i.birthKg ?? ''; $('birthCm').value = i.birthCm ?? ''; $('nowKg').value = i.nowKg ?? ''; $('nowCm').value = i.nowCm ?? '';
  $(i.stillBreastfeeds ? 'bf-y' : 'bf-n').checked = true;
  $('sex-' + i.sex).checked = true;
  $({ peito: 'feed-p', misto: 'feed-x', formula: 'feed-f' }[i.feeding]).checked = true;
  updateAge();
}
function updateAge() {
  const b = state.input.birth;
  if (!b) { $('ageN').textContent = '–'; $('ageT').textContent = 'Escolha a data de nascimento'; return; }
  const d = ageDays(b);
  if (d < 0) { $('ageN').textContent = '?'; $('ageT').textContent = 'Essa data ainda não chegou'; return; }
  if (d > 365 * 3 + 1) { $('ageN').textContent = '3+'; $('ageT').textContent = 'Por enquanto o Retrinho é para crianças de até 3 anos'; return; }
  $('ageN').textContent = d < 365 ? `${d} ${d === 1 ? 'dia' : 'dias'}` : ageText(d);
  $('ageT').textContent = d < 365 ? periodTitle(Math.max(1, d)) : `${periodTitle(d)}: os últimos 12 meses`;
  $('feedBox').hidden = band(d) !== 'bebe';
  $('bfBox').hidden = band(d) !== '1-2a';
}
function readBaby() {
  const num = (id) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : null; };
  const i = state.input;
  i.name = $('name').value.trim();
  i.birth = $('birth').value;
  i.birthTime = $('birthTime').value;
  i.sex = $('sex-f').checked ? 'f' : 'm';
  i.birthKg = num('birthKg'); i.birthCm = num('birthCm'); i.nowKg = num('nowKg'); i.nowCm = num('nowCm');
  i.feeding = $('feed-x').checked ? 'misto' : $('feed-f').checked ? 'formula' : 'peito';
  i.stillBreastfeeds = $('bf-y').checked;
  // defaults follow the age unless the parent moved the slider
  const def = defaultsAll(days());
  for (const k of DEFAULT_KEYS) if (!state.touched[k]) i[k] = def[k];
  updateAge();
}

// ---------- Routine ----------
function drawSliders() {
  $('wakeTime').value = state.input.wakeTime || '03:00';
  SLIDERS = SLIDERS_BY_BAND[bandNow()].map(k => S[k]);
  $('sliders').innerHTML = SLIDERS.map(s => `
    <div class="sl"><div class="h"><label for="r-${s.k}">${s.label}</label><output id="o-${s.k}"></output></div>
    <input type="range" id="r-${s.k}" min="${s.min}" max="${s.max}" step="${s.step}">
    <small id="h-${s.k}"></small></div>`).join('');
  if (bandNow() === 'bebe' && state.input.feeding === 'formula') $('sliders').firstElementChild.querySelector('label').textContent = 'Mamadeiras por dia';
  for (const s of SLIDERS) $('r-' + s.k).value = state.input[s.k];
  const past = pastPhases();
  $('routineSub').textContent = past.length
    ? 'Responda como é hoje. As fases anteriores a gente estima pela média de cada idade, e você pode ajustar.'
    : bandNow() === 'bebe' ? 'Chute mesmo. Já deixamos a média da idade preenchida.' : 'Como é hoje em dia. Chute mesmo: já deixamos a média da idade preenchida.';
  if (past.length) {
    $('sliders').insertAdjacentHTML('beforeend', `<details class="phases" id="phasesBox"><summary>Ajustar fases anteriores <span class="sub">(opcional)</span></summary>
      ${past.map(p => `<div class="ph" id="ph-${p.id}"><div class="h"><b>${p.label}</b><span class="tag" id="t-${p.id}"></span></div>
        <p class="sub" id="sum-${p.id}"></p>
        ${SLIDERS_BY_BAND.bebe.map(k => S[k]).map(s => `<div class="mini"><label for="p-${p.id}--${s.k}">${s.label}</label><output id="po-${p.id}--${s.k}"></output>
          <input type="range" id="p-${p.id}--${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"></div>`).join('')}
        <button class="ghost small" data-reset="${p.id}">Voltar à estimativa</button></div>`).join('')}
    </details>`);
  }
  sliderText();
}
const pastPhases = () => { if (bandNow() !== 'bebe') return []; const cur = phaseOf(Math.max(1, days()) - 1); return PHASES.filter(p => p.to <= cur.from); };
const snapTo = (v, s) => Math.min(s.max, Math.max(s.min, Math.round(v / s.step) * s.step));
function sliderText() {
  const m = computeMetrics(fullInput());
  for (const s of SLIDERS) {
    const v = state.input[s.k];
    $('o-' + s.k).textContent = v + s.unit;
    $('h-' + s.k).textContent = s.hint(v, m);
  }
  const inp = fullInput();
  for (const p of pastPhases()) {
    const own = state.input.phases[p.id] || {};
    for (const s of SLIDERS_BY_BAND.bebe.map(k => S[k])) {
      const v = snapTo(phaseValue(inp, s.k, p), s);
      $(`p-${p.id}--${s.k}`).value = v;
      $(`po-${p.id}--${s.k}`).textContent = v + s.unit;
    }
    const edited = Object.keys(own).length > 0;
    $('t-' + p.id).textContent = edited ? 'ajustado por você' : 'estimado';
    $('t-' + p.id).classList.toggle('on', edited);
    const bp = m.byPhase.find(b => b.id === p.id);
    if (bp) $('sum-' + p.id).textContent = `Nessa fase: ${fmt(bp.walkKm)} km ninando, ${fmt(bp.nightHours)} h de madrugada, ${fmt(bp.diapers)} fraldas.`;
  }
}
$('wakeTime').addEventListener('input', () => { state.input.wakeTime = $('wakeTime').value; snap(); });
$('sliders').addEventListener('input', (e) => {
  const id = e.target.id;
  if (id.startsWith('p-')) {
    const [ph, k] = id.slice(2).split('--');
    (state.input.phases[ph] ||= {})[k] = +e.target.value;
  } else if (id.startsWith('r-')) {
    const k = id.slice(2);
    state.input[k] = +e.target.value; state.touched[k] = true;
  }
  sliderText(); snap();
});
$('sliders').addEventListener('click', (e) => {
  const ph = e.target.dataset?.reset; if (!ph) return;
  delete state.input.phases[ph]; sliderText(); snap();
});

// ---------- Firsts ----------
const availableFirsts = () => MILESTONES.filter(x => x.from <= days() / 30.4375 && (bandNow() === 'bebe' || x.kid));

// ---------- Toddler: "Do jeitinho" ----------
function syncFav() {
  const i = state.input;
  $('favTitle').textContent = `Do jeitinho d${i.sex === 'f' ? 'ela' : 'ele'}`;
  $('song').value = i.song || ''; $('songPlaysPerDay').value = i.songPlaysPerDay ?? 5;
  $('words').value = i.words ?? ''; $('quote').value = i.quote || '';
  favText();
}
function favText() {
  const v = state.input.songPlaysPerDay ?? 5;
  $('o-songPlaysPerDay').textContent = v + 'x';
  $('h-songPlaysPerDay').textContent = state.input.song ? `${fmt(v * 365)} vezes no último ano` : 'Escreva o nome da música acima';
}
['song', 'songPlaysPerDay', 'words', 'quote'].forEach(id => $(id).addEventListener('input', () => {
  const i = state.input;
  i.song = $('song').value.trim(); i.songPlaysPerDay = +$('songPlaysPerDay').value;
  const w = parseInt($('words').value, 10); i.words = Number.isFinite(w) ? w : null;
  i.quote = $('quote').value.trim();
  favText(); snap();
}));
const afterFirsts = () => bandNow() === 'bebe' ? 's-photos' : 's-fav';
function goTo(id) {
  if (id === 's-firsts') drawFirsts();
  if (id === 's-fav') syncFav();
  if (id === 's-routine') drawSliders();
  show(id); snap();
}
function drawFirsts() {
  const ms = state.input.milestones;
  $('firsts').innerHTML = availableFirsts().map(x => `
    <div class="ms"><input type="checkbox" id="c-${x.id}" ${ms[x.id] != null ? 'checked' : ''} aria-label="${x.label} já aconteceu">
    <span>${x.label}</span>
    <input type="number" id="m-${x.id}" inputmode="decimal" step="0.5" min="0" max="36" placeholder="meses" aria-label="${x.label}: com quantos meses" value="${ms[x.id] ?? ''}"></div>`).join('');
}
$('firsts').addEventListener('input', (e) => {
  const id = e.target.id.slice(2);
  const c = $('c-' + id), n = $('m-' + id);
  if (e.target === n && n.value !== '') c.checked = true;
  const v = parseFloat(n.value);
  if (c.checked && Number.isFinite(v)) state.input.milestones[id] = Math.min(v, days() / 30.4375);
  else delete state.input.milestones[id];
  snap();
});

// ---------- Photos ----------
function addFiles(list) {
  for (const f of [...list].filter(f => f.type.startsWith('image/')).slice(0, 6 - photos.length)) {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => drawThumbs();
    img.src = url;
    photos.push({ url, img });
  }
  drawThumbs();
}
function drawThumbs() {
  $('thumbs').innerHTML = photos.map((p, i) => `<div><img src="${p.url}" alt="Foto ${i + 1}"><button aria-label="Remover foto ${i + 1}" data-rm="${i}">×</button></div>`).join('');
  $('make').textContent = photos.length ? 'Gerar minha retro' : 'Gerar sem fotos';
}
$('files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
$('thumbs').addEventListener('click', (e) => {
  const i = e.target.dataset.rm; if (i == null) return;
  URL.revokeObjectURL(photos[i].url); photos.splice(+i, 1); drawThumbs();
});
const drop = document.querySelector('.drop');
drop.addEventListener('dragover', (e) => e.preventDefault());
drop.addEventListener('drop', (e) => { e.preventDefault(); addFiles(e.dataTransfer.files); });

// ---------- Build ----------
const toBlob = (c) => new Promise(r => c.toBlob(r, 'image/jpeg', .92));
const usable = () => photos.filter(p => p.img.complete && p.img.naturalWidth).map(p => p.img);
const photoFor = (i) => { const imgs = usable(); return imgs.length ? imgs[i % imgs.length] : null; };
// First card opens on the full-screen photo; the others keep it in a polaroid.
const layoutFor = (i) => i === 0 && usable().length && !built.cards[0].obj ? 'abertura' : 'polaroid';
const bpmNow = () => built.metrics.days < 30 ? 140 : built.metrics.days < 365 ? 125 : 110;
const frameOpts = (i) => ({ photo: photoFor(i), layout: layoutFor(i), bpm: bpmNow(), page: i + 1 });
const durOf = (i) => cardDuration(built.cards[i], layoutFor(i));
const stillOf = (i) => cardStill(built.cards[i], layoutFor(i));

function stillStory(i) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  drawFrame(c.getContext('2d'), built.cards[i], stillOf(i), built.title, frameOpts(i));
  return c;
}

async function renderAll(fmtName) {
  const imgs = usable();
  const out = [];
  for (let i = 0; i < built.cards.length; i++) {
    const c = fmtName === 'story' ? stillStory(i) : renderCard(built.cards[i], photoFor(i), fmtName, i, built.title);
    out.push(await toBlob(c));
    await new Promise(r => setTimeout(r));
  }
  out.push(await toBlob(renderSummary(built.cards, imgs, fmtName, {
    period: built.title, headline: built.headline, stats: topStats(built.metrics, built.cards)
  })));
  built.blobs[fmtName] = out;
  built.urls[fmtName] = out.map(b => URL.createObjectURL(b));
}

async function make() {
  show('s-gen');
  const inp = fullInput();
  const metrics = computeMetrics(inp);
  if (built) for (const f of ['story', 'feed']) (built.urls[f] || []).forEach(URL.revokeObjectURL);
  built = { metrics, cards: buildCards(metrics, inp), title: periodTitle(metrics.days, inp.year), headline: headline(metrics, inp), urls: {}, blobs: {}, videos: [] };
  const stopLoader = loader(inp, metrics);
  await fontsReady();
  await Promise.all([renderAll(format), new Promise(r => setTimeout(r, 3400))]);
  stopLoader();
  $('allTitle').textContent = built.headline;
  openStories(0);
}

// ---------- Loading: playful lines with a bouncing icon ----------
function loaderLines(inp, m) {
  const n = inp.name || (inp.sex === 'f' ? 'a bebê' : 'o bebê');
  if (m.band === 'bebe') return [
    ['bottle', 'Esquentando a mamadeira…'],
    ['diaper', 'Contando fraldas (de longe)…'],
    ['steps', 'Refazendo o caminho do corredor…'],
    ['moon', 'Revivendo as 3 da manhã…'],
    ['zz', `Falando baixinho pra não acordar ${n}…`],
    ['heart', 'Medindo o amor… não coube na régua'],
    ['drop', 'Secando a golfada do ombro…'],
    ['ruler', 'Conferindo se a roupa de ontem ainda serve…'],
  ];
  const kid = [
    ['steps', 'Somando os tombos do ano…'],
    ['moon', 'Negociando “só mais um episódio”…'],
    ['star', 'Colando as estrelinhas de “muito bem”…'],
    ['chat', 'Anotando os “por quê?” do dia…'],
    ['heart', 'Medindo o amor… não coube na régua'],
    ['zz', 'Esperando a soneca que não veio…'],
  ];
  if (inp.song) kid.push(['note', `Cantando “${inp.song}” mais uma vez…`]);
  if (m.band === '1-2a') kid.push(['bottle', 'Achando o copo de transição embaixo do sofá…']);
  return kid;
}
function loader(inp, m) {
  const lines = loaderLines(inp, m).sort(() => Math.random() - .5);
  const colors = [PALETTE.butter, PALETTE.sky, PALETTE.lilac, PALETTE.coral, PALETTE.cream];
  const cv = $('genIcon'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = Math.round(180 * dpr);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k = -1, t0 = 0, raf = 0;
  const STEP = 850;
  const next = () => { k = (k + 1) % lines.length; t0 = performance.now(); $('genT').textContent = lines[k][1]; };
  const draw = (now) => {
    if (now - t0 > STEP) next();
    const p = Math.max(0, Math.min(1, (now - t0) / 260));   // rAF time can predate t0
    const pop = still ? 1 : 1 + (1.9 + 1) * (p - 1) ** 3 + 1.9 * (p - 1) ** 2;   // outBack
    const bob = still ? 0 : Math.sin(now / 140) * 5;
    const S = cv.width / 180;
    ctx.setTransform(S, 0, 0, S, 0, 0); ctx.clearRect(0, 0, 180, 180);
    ctx.fillStyle = colors[k % colors.length];
    ctx.beginPath(); ctx.arc(90, 90, 80 * pop, 0, 7); ctx.fill();
    drawIcon(ctx, lines[k][0], 90, 90 + bob, 96 * pop, PALETTE.night, 'rgba(0,0,0,.18)');
    raf = requestAnimationFrame(draw);
  };
  next(); raf = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(raf);
}

// ---------- Stories ----------
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const animated = (i) => format === 'story' && i < built.cards.length;
function openStories(i) {
  show('stories');
  $('bars').innerHTML = built.urls[format].map(() => '<i><b></b></i>').join('');
  go(i);
}
function fitCanvas() {
  const cv = $('storyCv'), box = $('stories').getBoundingClientRect();
  const h = Math.min(box.height, box.width * 16 / 9), w = h * 9 / 16, dpr = Math.min(2, devicePixelRatio || 1);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
}
function drawStory(i, t) {
  const cv = $('storyCv');
  fitCanvas();
  const ctx = cv.getContext('2d');
  ctx.setTransform(cv.width / 1080, 0, 0, cv.height / 1920, 0, 0);
  drawFrame(ctx, built.cards[i], t, built.title, frameOpts(i));
}
function go(i) {
  const urls = built.urls[format];
  if (!urls) return;   // that format is still being drawn
  if (i >= urls.length) { drawGrid(); show('s-all'); return; }
  idx = Math.max(0, i);
  const anim = animated(idx);
  $('storyCv').hidden = !anim; $('storyImg').hidden = anim;
  if (!anim) $('storyImg').src = urls[idx];
  const label = idx < built.cards.length ? `${built.cards[idx].kicker} ${built.cards[idx].big} ${built.cards[idx].unit}` : 'Resumo da retro';
  $('storyImg').alt = label; $('storyCv').setAttribute('aria-label', label);
  [...$('bars').children].forEach((b, j) => { b.classList.toggle('done', j < idx); b.firstChild.style.width = j < idx ? '100%' : '0'; });
  startTimer();
}
function startTimer() {
  stopTimer();
  const anim = animated(idx);
  if (reduceMotion()) { if (anim) drawStory(idx, stillOf(idx)); return; }
  const D = anim ? durOf(idx) + 1 : DURATION / 1000;
  t0 = performance.now();
  const tick = (now) => {
    const t = (now - t0) / 1000;
    if (anim) drawStory(idx, t);
    const bar = $('bars').children[idx]?.firstChild;
    if (bar) bar.style.width = Math.min(100, t / D * 100) + '%';
    if (t >= D) { if (idx < built.urls[format].length - 1) go(idx + 1); else stopTimer(); return; }
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}
function stopTimer() { cancelAnimationFrame(timer); timer = 0; }
$('next').onclick = () => go(idx + 1);
$('prev').onclick = () => go(idx - 1);
addEventListener('keydown', (e) => {
  if (state.screen !== 'stories' || $('sheet').classList.contains('on')) return;
  if (e.key === 'ArrowRight') go(idx + 1);
  if (e.key === 'ArrowLeft') go(idx - 1);
});
$('toAll').onclick = () => { drawGrid(); show('s-all'); };
$('fmt').onclick = async () => {
  format = format === 'story' ? 'feed' : 'story';
  $('fmt').textContent = format === 'story' ? 'Formato: Stories' : 'Formato: Feed';
  if (!built.urls[format]) { stopTimer(); await renderAll(format); }
  const keep = idx; openStories(keep);
};

function drawGrid() {
  $('grid').innerHTML = built.urls[format].map((u, i) => `<button data-i="${i}" aria-label="Compartilhar card ${i + 1}"><img src="${u}" alt=""></button>`).join('');
}
$('grid').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openSheet(+b.dataset.i); });
$('replay').onclick = () => openStories(0);
$('restart').onclick = () => { show('s-baby'); syncBabyForm(); };

// ---------- Video ----------
// MP4 first (H.264 + AAC): it's what WhatsApp and Instagram take. WebM only as a last resort.
const MP4_TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4'];
const WEBM_TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
function videoType() {
  try {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    return [...MP4_TYPES, ...WEBM_TYPES].find(t => MediaRecorder.isTypeSupported(t)) || null;
  } catch { return null; }
}
const isMp4 = () => (videoType() || '').startsWith('video/mp4');
let audioCtx = null;
// Must run inside a tap: browsers only start audio after a user gesture.
function wakeAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}
async function recordCard(i, onProgress) {
  if (built.videos[i]) return built.videos[i];
  const type = videoType();
  const D = durOf(i) + .4, opts = frameOpts(i);
  const c = document.createElement('canvas'); c.width = 720; c.height = 1280;
  c.style.cssText = 'position:fixed;left:-9999px;top:0;width:72px;height:128px';
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.setTransform(720 / 1080, 0, 0, 1280 / 1920, 0, 0);
  drawFrame(ctx, built.cards[i], 0, built.title, opts);
  const stream = c.captureStream(30);
  let music = null;
  const audioOk = !type.includes('codecs') || /mp4a|opus/.test(type);   // a video-only codec string can't take a sound track
  if (audioCtx && audioOk) {
    try {
      music = musicTrack(audioCtx, { duration: D, seed: built.cards[i].id, hits: cardHits(built.cards[i], layoutFor(i)) });
      stream.addTrack(music.track);
    } catch { music = null; }
  }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start(250);
  music?.start();
  const start = performance.now();
  await new Promise(res => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      drawFrame(ctx, built.cards[i], Math.min(t, D), built.title, opts);
      onProgress(Math.min(1, t / D));
      if (t >= D) return res();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop(); await stopped;
  music?.stop();
  stream.getTracks().forEach(t => t.stop());
  c.remove();
  const blob = new Blob(chunks, { type: type.split(';')[0] });
  if (!blob.size) throw new Error('empty');
  built.videos[i] = blob;
  return blob;
}
const videoExt = (b) => b.type.includes('mp4') ? 'mp4' : 'webm';
const webmNote = 'Este navegador só grava vídeo em WebM, que o WhatsApp e o Instagram às vezes recusam. Se não subir, use a imagem.';

// ---------- Save everything ----------
// Outside the Claude frame (the app on its own site) a plain download link works.
const topLevel = (() => { try { return window.top === window.self; } catch { return false; } })();
function anchorSave(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
let bulkFiles = null, bulkBusy = false;
async function deliver(files, zipName) {
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.canShare({ files })); } catch { canShare = false; }
  if (canShare) {
    try { await navigator.share({ files }); return 'shared'; }
    catch (err) { if (err?.name === 'AbortError') return 'cancel'; }
  }
  const zip = new Blob([zipStore(await Promise.all(files.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))))], { type: 'application/zip' });
  if (downloads) {
    try { await downloads.save({ filename: zipName, data: zip }); return 'saved'; }
    catch (err) { if (err?.code === 'declined') return 'cancel'; }
  }
  if (topLevel) { anchorSave(zip, zipName); return 'saved'; }
  return 'blocked';
}
function openBulk() {
  bulkFiles = null;
  const n = built.cards.length;
  $('bulkVid').hidden = !(format === 'story' && videoType());
  $('bulkVid').textContent = `Todos os vídeos (~${Math.round(n * 6.3 / 10) * 10 || 60} s)`;
  $('bulkImg').textContent = `Todas as imagens (${n + 1})`;
  $('bulkImg').disabled = $('bulkVid').disabled = false;
  $('bulkGo').hidden = true;
  $('bulkHint').textContent = format === 'story'
    ? 'As imagens saem na hora. Os vídeos são gravados um por um, com música: deixe esta tela aberta.'
    : 'Formato Feed: só imagens. Pra vídeos, troque para Stories.';
  $('bulkSheet').classList.add('on');
  $('bulkClose').focus();
}
function closeBulk() { if (!bulkBusy) $('bulkSheet').classList.remove('on'); }
function ready(files, what) {
  bulkFiles = files;
  $('bulkGo').hidden = false;
  $('bulkGo').textContent = `Salvar ${files.length} ${what}`;
  $('bulkGo').focus();
}
$('bulk').onclick = openBulk;
$('bulkClose').onclick = closeBulk;
$('bulkSheet').addEventListener('click', (e) => { if (e.target === $('bulkSheet')) closeBulk(); });
$('bulkImg').onclick = () => {
  const files = built.blobs[format].map((b, i) => new File([b], `${baseName(i)}-${format}.jpg`, { type: 'image/jpeg' }));
  $('bulkHint').textContent = 'Imagens prontas.';
  ready(files, 'imagens');
};
$('bulkVid').onclick = async () => {
  if (bulkBusy) return;
  wakeAudio();
  bulkBusy = true; $('bulkImg').disabled = $('bulkVid').disabled = true; $('bulkGo').hidden = true;
  const n = built.cards.length, files = [];
  try {
    for (let i = 0; i < n; i++) {
      const b = await recordCard(i, (k) => { $('bulkHint').textContent = `Gravando vídeo ${i + 1} de ${n}… ${Math.round(k * 100)}%`; });
      files.push(new File([b], `${baseName(i)}.${videoExt(b)}`, { type: b.type }));
    }
    files.push(new File([built.blobs.story[n]], `${baseName(n)}-resumo.jpg`, { type: 'image/jpeg' }));
    $('bulkHint').textContent = isMp4() ? 'Vídeos prontos, com música. O resumo vai como imagem.' : webmNote;
    ready(files, 'arquivos');
  } catch {
    $('bulkHint').textContent = 'Não deu pra gravar os vídeos neste aparelho. As imagens continuam disponíveis.';
    $('bulkVid').hidden = true;
  } finally {
    bulkBusy = false; $('bulkImg').disabled = $('bulkVid').disabled = false;
  }
};
$('bulkGo').onclick = async () => {
  if (!bulkFiles) return;
  const r = await deliver(bulkFiles, `retrinho-${baseName(0).replace(/^retrinho-|-1$/g, '')}.zip`);
  if (r === 'shared' || r === 'saved') { toast(r === 'shared' ? 'Pronto!' : 'Arquivo .zip salvo'); closeBulk(); }
  else if (r === 'blocked') $('bulkHint').textContent = 'Nesta visualização não dá pra salvar vários arquivos. Abra a retro no navegador do celular, ou salve um card por vez.';
};

// ---------- Share sheet ----------
let sheetI = 0, downloads = null, sheetVideo = null, busy = false;
const baseName = (i) => `retrinho-${(state.input.name || 'bebe').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-${i + 1}`;
function current() {
  if (sheetVideo) {
    return { blob: sheetVideo, name: `${baseName(sheetI)}.${videoExt(sheetVideo)}`, type: sheetVideo.type, what: 'Vídeo' };
  }
  return { blob: built.blobs[format][sheetI], name: `${baseName(sheetI)}-${format}.jpg`, type: 'image/jpeg', what: 'Imagem' };
}
function sheetButtons() {
  const c = current();
  const file = new File([c.blob], c.name, { type: c.type });
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch { canShare = false; }
  $('doShare').hidden = !canShare;
  $('doShare').textContent = sheetVideo ? 'Compartilhar vídeo' : 'Compartilhar';
  $('doSave').hidden = !(downloads || topLevel);
  $('doSave').textContent = sheetVideo ? 'Salvar vídeo' : 'Salvar imagem';
  $('doVideo').hidden = !!sheetVideo || !animated(sheetI) || !videoType();
  $('sheetHint').textContent = sheetVideo
    ? (!isMp4() ? webmNote : canShare || downloads || topLevel ? 'Vídeo pronto, com música. Toque no vídeo pra ouvir.' : 'Vídeo pronto pra ver aqui. Nesta visualização não dá pra salvar vídeo; a imagem continua disponível.')
    : 'No celular, toque e segure a imagem pra salvar ou compartilhar.';
}
function showSheetVideo() {
  const v = $('sheetVid');
  if (v.src) { URL.revokeObjectURL(v.src); v.removeAttribute('src'); }
  v.hidden = !sheetVideo; $('sheetImg').hidden = !!sheetVideo;
  if (sheetVideo) { v.src = URL.createObjectURL(sheetVideo); v.play().catch(() => {}); }
}
function openSheet(i) {
  stopTimer();
  sheetI = i;
  sheetVideo = format === 'story' ? built.videos[i] || null : null;
  showSheetVideo();
  $('sheetImg').src = built.urls[format][i];
  $('capText').textContent = caption(built.metrics, state.input);
  $('doVideo').textContent = 'Gerar vídeo animado';
  sheetButtons();
  $('sheet').classList.add('on');
  $('sheetClose').focus();
}
function closeSheet() {
  if (busy) return;
  $('sheet').classList.remove('on');
  if (state.screen === 'stories') startTimer();
}
$('share').onclick = () => openSheet(idx);
$('sheetClose').onclick = closeSheet;
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('bulkSheet').classList.contains('on')) closeBulk();
  else if ($('sheet').classList.contains('on')) closeSheet();
});
$('doVideo').onclick = async () => {
  if (busy) return;
  wakeAudio();
  busy = true; $('doVideo').disabled = true;
  try {
    sheetVideo = await recordCard(sheetI, (k) => { $('doVideo').textContent = `Gravando vídeo… ${Math.round(k * 100)}%`; });
    showSheetVideo();
  } catch {
    toast('Não deu pra gerar o vídeo aqui. A imagem continua disponível.');
    $('doVideo').hidden = true;
  } finally {
    busy = false; $('doVideo').disabled = false;
    sheetButtons();
  }
};
$('doShare').onclick = async () => {
  const c = current();
  const file = new File([c.blob], c.name, { type: c.type });
  try { await navigator.share({ files: [file], text: caption(built.metrics, state.input) }); }
  catch (err) { if (err?.name !== 'AbortError') toast(sheetVideo ? 'Não deu pra compartilhar o vídeo aqui.' : 'Não deu pra abrir o compartilhar aqui. Segure a imagem pra salvar.'); }
};
$('doSave').onclick = async () => {
  const c = current();
  if (!downloads) { anchorSave(c.blob, c.name); toast(`${c.what} salvo`); return; }
  try { await downloads.save({ filename: c.name, data: c.blob }); toast(`${c.what} salvo`); }
  catch (err) {
    if (err?.code === 'declined') return;
    if (err?.code === 'rate_limited') { toast('Espere um instante e tente de novo'); return; }
    $('doSave').hidden = true; toast(sheetVideo ? 'Não deu pra salvar o vídeo aqui' : 'Segure a imagem pra salvar');
  }
};
$('doCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(caption(built.metrics, state.input)); toast('Legenda copiada'); }
  catch { toast('Selecione o texto da legenda pra copiar'); }
};
let toastT;
function toast(msg) {
  $('toast').textContent = msg; $('toast').style.display = 'block';
  clearTimeout(toastT); toastT = setTimeout(() => { $('toast').style.display = 'none'; }, 2200);
}

// ---------- Navigation ----------
const beforeFirstsOr = () => availableFirsts().length ? 's-firsts' : 's-routine';
const BACK = {
  's-baby': () => 's-cover', 's-routine': () => 's-baby', 's-firsts': () => 's-routine',
  's-fav': beforeFirstsOr, 's-photos': () => bandNow() === 'bebe' ? beforeFirstsOr() : 's-fav'
};
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => {
  const to = BACK[state.screen]();
  if (to === 's-cover' || to === 's-baby') { show(to); snap(); } else goTo(to);
});
$('go').onclick = () => { show('s-baby'); syncBabyForm(); snap(); };
$('demo').onclick = () => {
  state.input = { ...state.input, name: 'Theo', birth: daysAgo(33), sex: 'm', birthKg: 3.3, birthCm: 49.5, nowKg: null, nowCm: null, feeding: 'peito', milestones: { sorriso: 1 }, phases: {}, song: '', words: null, quote: '', birthTime: '03:47', wakeTime: '03:12', ...defaultsAll(33) };
  state.touched = {};
  make();
};
$('demo2').onclick = () => {
  const d = 2 * 365 + 40;
  state.input = { ...state.input, name: 'Bia', birth: daysAgo(d), sex: 'f', birthKg: 3.2, birthCm: 49, nowKg: 12.6, nowCm: 89, birthTime: '14:20', wakeTime: '02:40', feeding: 'peito', stillBreastfeeds: false,
    milestones: { passos: 12, correr: 17, frase: 22 }, phases: {}, song: 'Ciranda Cirandinha', songPlaysPerDay: 6, words: 320,
    quote: 'Mamãe, o sol foi dormir na casa dele?', ...defaultsAll(d) };
  state.touched = {};
  make();
};
['name', 'birth', 'birthTime', 'birthKg', 'birthCm', 'nowKg', 'nowCm', 'sex-m', 'sex-f', 'feed-p', 'feed-x', 'feed-f', 'bf-y', 'bf-n'].forEach(id => $(id).addEventListener('input', () => { readBaby(); snap(); }));
$('birth').addEventListener('change', () => { readBaby(); snap(); });
$('next1').onclick = () => {
  readBaby();
  const d = state.input.birth ? ageDays(state.input.birth) : -1;
  if (d < 0 || d > 365 * 3 + 1) { $('birth').focus(); toast(d < 0 ? 'Confira a data de nascimento' : 'Por enquanto, só até 3 anos'); return; }
  drawSliders(); show('s-routine'); snap();
};
$('next2').onclick = () => goTo(availableFirsts().length ? 's-firsts' : afterFirsts());
$('next3').onclick = () => goTo(afterFirsts());
$('next4').onclick = () => goTo('s-photos');
$('make').onclick = make;

// ---------- Keep progress across page reloads (no photos) ----------
function snap() { window.claude?.hot?.snapshot?.(() => ({ screen: state.screen, input: state.input, touched: state.touched })); }
function start(saved) {
  if (saved?.input) {
    state.input = { ...state.input, ...saved.input, phases: saved.input.phases || {} };
    state.touched = saved.touched || {};
    const scr = ['s-baby', 's-routine', 's-firsts', 's-fav', 's-photos'].includes(saved.screen) ? saved.screen : 's-cover';
    syncBabyForm();
    if (scr === 's-cover' || scr === 's-baby') show(scr); else goTo(scr);
  }
  drawThumbs();
  cover();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});

(async () => { try { downloads = await window.claude?.use?.('downloads'); } catch { downloads = null; } })();
}
