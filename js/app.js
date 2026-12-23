import { ageDays, defaultsFor, computeMetrics, PHASES, HABITS as HABIT_KEYS, phaseOf, phaseValue, band } from './metrics.js?v=30';
import { buildCards, caption, periodTitle, headline, topStats, ageText, MILESTONES, msLabel, compact, fmt, PALETTE, retroYear, yearTitle, monthsOld } from './cards.js?v=30';
import { renderCard, renderSummary, fontsReady, drawIcon } from './render.js?v=30';
import { drawFrame, drawOpening, cardDuration, cardStill, cardHits } from './anim.js?v=30';
import { timeline, indexAt, cardTime, FADE, MORPH, MIN_CARDS, maxCards } from './film.js?v=30';
import { musicTrack, renderMusic } from './music.js?v=30';
import { fastConfig, encodeMp4, plainMp4 } from './video.js?v=30';
import { zipStore } from './zip.js?v=30';
import { PURCHASE, selling } from './config.js?v=30';
import { load, save, drop as forget, draftKey, loadDrafts, newPass, passValid, daysLeft, draftExpired, DRAFT_DAYS } from './store.js?v=30';
import { SITE, placeCover } from './caderneta.js?v=30';
import { findFace, warm } from './rosto.js?v=30';
import { track, flagOn, CAPA, MARK } from './track.js?v=30';
import { startBackground } from './capa.js?v=30';

{
const $ = (id) => document.getElementById(id);
const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d); };

const per = (m) => m.band === 'bebe' ? 'até hoje' : 'no último ano';
// Same totals the cards use: every hint reads computeMetrics / byPhase, never its own math.
const wakesTotal = (m) => Math.round(m.byPhase.reduce((t, p) => t + p.days * p.v.nightWakes, 0));
// vt: what a screen reader says for the slider value ("6 mamadas por dia")
const pl = (v, one, many) => `${v} ${v === 1 ? one : many}`;
const S = {
  feedsPerDay: { k: 'feedsPerDay', label: 'Mamadas por dia', min: 2, max: 16, step: 1, unit: '', vt: (v) => `${pl(v, 'mamada', 'mamadas')} por dia`, hint: (v, m) => `umas ${fmt(m.feeds)} mamadas ${per(m)}` },
  milkCups: { k: 'milkCups', label: 'Copos ou mamadeiras de leite por dia', min: 0, max: 6, step: 1, unit: '', vt: (v) => `${pl(v, 'copo ou mamadeira', 'copos ou mamadeiras')} por dia`, hint: (v, m) => `${fmt(m.milkL)} L de leite ${per(m)}` },
  nightWakes: { k: 'nightWakes', label: 'Vezes que acorda por noite', min: 0, max: 8, step: 1, unit: 'x', vt: (v) => v ? `${pl(v, 'vez', 'vezes')} por noite` : 'nenhuma vez, dorme a noite toda', hint: (v, m) => v ? `${fmt(wakesTotal(m))} despertares ${per(m)}` : 'dorme a noite toda (que sorte!)' },
  minutesPerWake: { k: 'minutesPerWake', label: 'Minutos acordados a cada vez', min: 5, max: 90, step: 5, unit: ' min', vt: (v) => `${v} minutos a cada vez`, hint: (v, m) => `${fmt(m.nightHours)} h de madrugada ${per(m)}` },
  rockMinPerNight: { k: 'rockMinPerNight', label: 'Minutos ninando andando, por noite', min: 0, max: 120, step: 5, unit: ' min', vt: (v) => `${v} minutos por noite`, hint: (v, m) => `${fmt(m.walkKm, 1)} km andados ${per(m)}` },
  bedMin: { k: 'rockMinPerNight', label: 'Minutos pra fazer dormir (colo, história, música)', min: 0, max: 120, step: 5, unit: ' min', vt: (v) => `${v} minutos pra fazer dormir`, hint: (v, m) => `${fmt(m.rockHours)} h fazendo dormir ${per(m)}` },
  diapersPerDay: { k: 'diapersPerDay', label: 'Fraldas por dia', min: 0, max: 14, step: 1, unit: '', vt: (v) => `${pl(v, 'fralda', 'fraldas')} por dia`, hint: (v, m) => `${fmt(m.diapers)} fraldas ${per(m)}` }
};
const SLIDERS_BY_BAND = {
  bebe: ['feedsPerDay', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'],
  '1-2a': ['milkCups', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'],
  '2-3a': ['nightWakes', 'minutesPerWake', 'bedMin', 'diapersPerDay']
};
let SLIDERS = SLIDERS_BY_BAND.bebe.map(k => S[k]);
// Same rule as grammar() in cards.js (kept here so this file works whatever cards.js exports).
const gram = (sex) => sex === 'f' ? { de: 'da', o: 'a', ele: 'ela' } : sex === 'm' ? { de: 'do', o: 'o', ele: 'ele' } : { de: 'de', o: '', ele: null };
// Links that leave the app say where they were shared (?via=), never anything about the child.
const BASE = `https://${SITE.replace(/^https?:\/\//, '').replace(/\/$/, '')}/`;
const viaURL = (via) => `${BASE}?via=${via}`;
const withVia = (text, via) => text.split(`https://${SITE}`).join(viaURL(via));
const inApp = () => /Instagram|FBAN|FBAV|LinkedInApp/i.test(navigator.userAgent || '');
const IN_APP_MSG = 'Pra salvar o vídeo, abra no Safari ou Chrome (⋯ → Abrir no navegador)';
const warnInApp = () => { if (inApp()) toast(IN_APP_MSG, 6000); };
const DEFAULT_KEYS = ['feedsPerDay', 'milkCups', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'];
const defaultsAll = (d) => ({ milkCups: 2, ...defaultsFor(d) });

// Everything about one child. caregiver is about the family, so it survives "Fazer de outro filho".
const freshChild = () => ({
  name: '', birth: '', sex: '', showFullDate: false, birthKg: null, birthCm: null, nowKg: null, nowCm: null, gestWeeks: null,
  feeding: '', stillBreastfeeds: false, breastfedMonths: null, milestones: {}, phases: {},
  song: '', songPlaysPerDay: 5, words: null, firstWord: '', quote: '', trick: '', birthTime: '', wakeTime: '03:00', ...defaultsAll(0)
});
let state = {
  screen: 's-cover',
  input: { caregiver: 'casal', ...freshChild() },
  touched: {}
};
let photos = [];          // [{url, img}]
let built = null;         // {cards, metrics, title, urls:{story:[], feed:[]}, blobs:{...}}
let format = 'story';
let idx = 0, timer = 0, t0 = 0, pausedAt = 0;
const DURATION = 7000;    // still images (feed format, summary)
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
const solo = () => state.input.caregiver === 'solo';

const days = () => Math.max(0, ageDays(state.input.birth || localISO(new Date())));
const fullInput = () => ({ ...state.input, days: days(), year: retroYear() });
const bandNow = () => band(days());

function show(id, { focus = true } = {}) {
  const changed = state.screen !== id;
  if (changed) { clearTimeout(toastT); $('toast').style.display = 'none'; }   // a hint belongs to the screen it was shown on
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  state.screen = id;
  $(id).scrollTop = 0;
  if (id !== 'stories') { stopTimer(); setPaused(false); }
  drawSteps(id);
  // screen readers and keyboards start from the new screen's title
  if (changed && focus) $(id).querySelector('h1, h2')?.focus({ preventScroll: true });
}
// Progress dots: only the steps this age really has (firsts and "do jeitinho" depend on it).
function flow() {
  const f = ['s-baby', 's-routine'];
  if (availableFirsts().length) f.push('s-firsts');
  if (bandNow() !== 'bebe') f.push('s-fav');
  f.push('s-photos');
  return f;
}
function drawSteps(id) {
  const el = $(id).querySelector('.steps'); if (!el) return;
  const f = flow(), at = f.indexOf(id) + 1;
  el.textContent = `pág. ${at} de ${f.length}`;
  el.setAttribute('aria-label', `Página ${at} de ${f.length}`);
}

// ---------- Page background: outlines of real scenes, flowing phase to phase ----------
let coverOn = false;
// The cover's deck: example cards from a sample retro (Theo, 7 months; the photo is from Unsplash, see img/CREDITOS.txt).
// Each has its own color behind it, so a slow connection never shows blank cards.
const DECK = [['walk', PALETTE.sage], ['night', PALETTE.night], ['diaper', PALETTE.coral], ['hit', PALETTE.butter], ['milk', PALETTE.sky]];
function cardDeck(cls) {
  const d = document.createElement('div');
  d.className = 'deck ' + cls; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = DECK.map(([n, bg], i) => `<img src="img/capa-${n}.webp" alt=""${i ? ' decoding="async"' : ' decoding="sync" fetchpriority="high"'} data-slot="${i}" style="background:${bg}">`).join('');
  const turn = () => { for (const im of d.children) im.dataset.slot = (+im.dataset.slot + DECK.length - 1) % DECK.length; };
  // Opens like a hand of cards once the front one is there, then shows each card once and rests on the first.
  let left = DECK.length;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const open = () => { if (d.classList.contains('open')) return; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('open'))); };
  d.firstChild.decode().then(open, open); setTimeout(open, 2500);
  const timer = setInterval(() => {
    if (still || !left) { clearInterval(timer); return; }
    if (document.hidden || !d.classList.contains('open') || !$('s-cover').classList.contains('on')) return;
    left--; turn();
  }, 3200);
  d.onclick = () => { left = 0; turn(); };   // a tap turns the next card and stops the automatic turning
  return d;
}
function cover() {
  if (coverOn) return;
  coverOn = true;
  if (CAPA === 'cards') {
    document.documentElement.classList.add('capa-cards');
    document.querySelector('#s-cover .bgspace').append(cardDeck('deck-in'));
    document.body.append(cardDeck('deck-wide'));
    return;
  }
  // the dark screens cover the background everywhere but the cover, so only draw there
  startBackground($('bg'), () => $('s-cover').classList.contains('on'), $('app'));
}

// ---------- Baby ----------
function syncBabyForm() {
  const i = state.input;
  $('name').value = i.name; $('birth').value = i.birth; $('birthTime').value = i.birthTime || '';
  $('birth').max = localISO(new Date());
  $('birthKg').value = i.birthKg ?? ''; $('birthCm').value = i.birthCm ?? ''; $('nowKg').value = i.nowKg ?? ''; $('nowCm').value = i.nowCm ?? '';
  $('gestWeeks').value = i.gestWeeks ?? ''; $('breastfedMonths').value = i.breastfedMonths ?? '';
  $(i.stillBreastfeeds ? 'bf-y' : 'bf-n').checked = true;
  ['sex-f', 'sex-m', 'sex-n'].forEach(id => { $(id).checked = id === 'sex-' + i.sex; });
  $('showFullDate').checked = !!i.showFullDate;
  ['feed-p', 'feed-x', 'feed-f', 'feed-n'].forEach(id => { $(id).checked = false; });
  const feedId = { peito: 'feed-p', misto: 'feed-x', formula: 'feed-f', naosei: 'feed-n' }[i.feeding];
  if (feedId) $(feedId).checked = true;
  updateAge();
}
function updateAge() {
  const b = state.input.birth;
  const hideAll = () => { $('sizeBox').hidden = $('feedBox').hidden = $('bfBox').hidden = $('bfmBox').hidden = true; };
  if (!b) { $('ageN').textContent = '–'; $('ageT').textContent = 'Escolha a data de nascimento'; hideAll(); return; }
  const d = ageDays(b);
  if (d < 0) { $('ageN').textContent = '?'; $('ageT').textContent = 'Essa data ainda não chegou'; hideAll(); return; }
  if (d > 365 * 3 + 1) { $('ageN').textContent = '3+'; $('ageT').textContent = 'Por enquanto o Retrinho é para crianças de até 3 anos'; hideAll(); return; }
  $('ageN').textContent = d < 365 ? `${d} ${d === 1 ? 'dia' : 'dias'}` : ageText(d, state.input.birth);
  $('ageT').textContent = d < 365 ? periodTitle(Math.max(1, d), null, state.input.birth) : 'A retro dos últimos 12 meses';
  const bnd = band(d);
  $('sizeBox').hidden = false;
  $('feedBox').hidden = bnd !== 'bebe';
  $('bfBox').hidden = bnd !== '1-2a';
  // asked only to children who no longer breastfeed (2-3a: the "ainda mama" question isn't asked)
  $('bfmBox').hidden = bnd === 'bebe' || (bnd === '1-2a' && $('bf-y').checked);
}
// Decimal fields are plain text (inputmode="decimal"): "3,3" and "3.3" both work.
const parseNum = (raw) => { const t = String(raw).trim().replace(/\s/g, '').replace(',', '.'); if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null; const v = parseFloat(t); return Number.isFinite(v) ? v : null; };
// Optional measurements: [id, min, max, message]. Grams typed as kg ("3300") are understood.
const MEASURES = [
  ['birthKg', .5, 7, 'Peso em kg, entre 0,5 e 7 (ex.: 3,3)'],
  ['birthCm', 25, 65, 'Comprimento em cm, entre 25 e 65 (ex.: 49,5)'],
  ['gestWeeks', 22, 44, 'Semanas entre 22 e 44 (ex.: 39)'],
  ['nowKg', 1, 40, 'Peso em kg, entre 1 e 40 (ex.: 7,2)'],
  ['nowCm', 35, 140, 'Altura em cm, entre 35 e 140 (ex.: 68)'],
  ['breastfedMonths', 0, 36, 'Meses entre 0 e a idade de hoje']
];
const measure = (id) => {
  let v = parseNum($(id).value);
  if (v != null && (id === 'birthKg' || id === 'nowKg') && v >= 500 && v <= 40000) v = Math.round(v) / 1000;
  return v;
};
function readBaby() {
  const inRange = (v, lo, hi) => v != null && v >= lo && v <= hi ? v : null;
  const i = state.input;
  i.name = $('name').value.trim();
  i.birth = $('birth').value;
  i.birthTime = $('birthTime').value;
  i.sex = $('sex-f').checked ? 'f' : $('sex-m').checked ? 'm' : $('sex-n').checked ? 'n' : '';
  i.showFullDate = $('showFullDate').checked;
  i.birthKg = inRange(measure('birthKg'), .5, 7); i.birthCm = inRange(measure('birthCm'), 25, 65);
  i.nowKg = inRange(measure('nowKg'), 1, 40); i.nowCm = inRange(measure('nowCm'), 35, 140);
  i.gestWeeks = inRange(measure('gestWeeks'), 22, 44);
  i.feeding = $('feed-p').checked ? 'peito' : $('feed-x').checked ? 'misto' : $('feed-f').checked ? 'formula' : $('feed-n').checked ? 'naosei' : '';
  i.stillBreastfeeds = $('bf-y').checked;
  const bnd = i.birth ? band(Math.max(0, ageDays(i.birth))) : 'bebe';
  i.breastfedMonths = bnd !== 'bebe' && !(bnd === '1-2a' && i.stillBreastfeeds) ? inRange(measure('breastfedMonths'), 0, monthsOld(ageDays(i.birth), i.birth)) : null;
  // defaults follow the age unless the parent moved the slider
  const def = defaultsAll(days());
  for (const k of DEFAULT_KEYS) if (!state.touched[k]) i[k] = def[k];
  updateAge();
  if (state.screen === 's-baby') drawSteps('s-baby');
}

// ---------- Inline errors ----------
// The message sits under the field; the field says it's invalid and points to the message.
function setErr(id, msg) {
  const el = $(id), errId = 'err-' + id;
  let p = $(errId);
  if (!p) {
    p = document.createElement('p'); p.className = 'err'; p.id = errId;
    const anchor = el.closest('.row') || el.closest('label.f') || el;
    anchor.after(p);
  }
  p.textContent = msg; p.hidden = false;
  el.setAttribute('aria-invalid', 'true');
  const ids = (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== errId);
  el.setAttribute('aria-describedby', [errId, ...ids].join(' '));
  el.querySelectorAll('input[type=radio]').forEach(r => r.setAttribute('aria-describedby', errId));
}
function clearErr(id) {
  const el = $(id), p = $('err-' + id);
  if (p) p.hidden = true;
  el.removeAttribute('aria-invalid');
  const ids = (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== 'err-' + id);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
  el.querySelectorAll('input[type=radio]').forEach(r => r.removeAttribute('aria-describedby'));
}
function checkBirth() {
  const b = state.input.birth, d = b ? ageDays(b) : NaN;
  const msg = !b ? 'Escolha a data de nascimento' : d < 0 ? 'Essa data ainda não chegou. Confira o ano.'
    : d > 365 * 3 + 1 ? 'Por enquanto o Retrinho é para crianças de até 3 anos' : '';
  if (msg) setErr('birth', msg); else clearErr('birth');
  return !msg;
}
// Checks the first screen. Returns the elements to focus, in screen order (empty = all good).
function validateBaby() {
  const bad = [];
  if (!checkBirth()) bad.push('birth');
  if (!state.input.sex) { setErr('sexSeg', 'Escolha uma opção (pode ser "Prefiro não dizer")'); bad.push('sexSeg'); } else clearErr('sexSeg');
  if (!$('feedBox').hidden && !state.input.feeding) { setErr('feedSeg', 'Escolha como é a alimentação'); bad.push('feedSeg'); } else clearErr('feedSeg');
  for (const [id, lo, hi, msg] of MEASURES) {
    const el = $(id), raw = el.value.trim();
    const visible = !el.closest('[hidden]');
    const v = measure(id);
    if (visible && raw && (v == null || v < lo || v > (id === 'breastfedMonths' ? monthsOld(days(), state.input.birth) : hi))) { setErr(id, msg); bad.push(id); } else clearErr(id);
  }
  const order = ['sexSeg', 'birth', 'feedSeg', 'breastfedMonths', 'birthKg', 'birthCm', 'gestWeeks', 'nowKg', 'nowCm'];
  return bad.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}
function focusInvalid(id) {
  if (id === 'gestWeeks') $('moreBox').open = true;
  const el = id.endsWith('Seg') ? ($(id).querySelector('input:checked') || $(id).querySelector('input')) : $(id);
  el.focus({ preventScroll: true });
  $(id).scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
}

// ---------- Routine ----------
function syncCare() {
  const c = ['solo', 'casal', 'familia'].includes(state.input.caregiver) ? state.input.caregiver : 'casal';
  $('care-' + c).checked = true;
  $('routineTitle').textContent = c === 'solo' ? 'A sua rotina' : 'A rotina de vocês';
  $('trickQ').textContent = `O que ${c === 'solo' ? 'você já fez' : 'vocês já fizeram'} de mais ridículo pra parar um choro? (opcional)`;
}
['care-solo', 'care-casal', 'care-familia'].forEach(id => $(id).addEventListener('change', () => {
  state.input.caregiver = $(id).value; syncCare(); snap();
}));
function drawSliders() {
  syncCare();
  $('wakeTime').value = state.input.wakeTime || '03:00'; $('trick').value = state.input.trick || '';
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
const feedVt = (s, v) => s.k === 'feedsPerDay' && state.input.feeding === 'formula' ? `${pl(v, 'mamadeira', 'mamadeiras')} por dia` : s.vt(v);
const pastPhases = () => { if (bandNow() !== 'bebe') return []; const cur = phaseOf(Math.max(1, days()) - 1); return PHASES.filter(p => p.to <= cur.from); };
const snapTo = (v, s) => Math.min(s.max, Math.max(s.min, Math.round(v / s.step) * s.step));
function sliderText() {
  const m = computeMetrics(fullInput());
  for (const s of SLIDERS) {
    const v = state.input[s.k];
    $('r-' + s.k).setAttribute('aria-valuetext', feedVt(s, v));
    $('o-' + s.k).textContent = v + s.unit;
    $('h-' + s.k).textContent = s.hint(v, m);
  }
  // sleeps through the night: no "minutes awake" and no "what time" questions
  const wakes = state.input.nightWakes > 0;
  $('r-minutesPerWake')?.closest('.sl')?.toggleAttribute('hidden', !wakes);
  $('wakeBox').hidden = !wakes;
  const inp = fullInput();
  for (const p of pastPhases()) {
    const own = state.input.phases[p.id] || {};
    for (const s of SLIDERS_BY_BAND.bebe.map(k => S[k])) {
      const v = snapTo(phaseValue(inp, s.k, p), s);
      $(`p-${p.id}--${s.k}`).value = v;
      $(`p-${p.id}--${s.k}`).setAttribute('aria-valuetext', s.vt(v));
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
// Only what makes sense for the age: not before the milestone's earliest month, and not much before
// its average (no "first day at school" for a 7-month-old). School (no average) from 1 year.
const MS_MARGIN = 3;
const ageMonths = () => days() / 30.4375;
const availableFirsts = () => {
  const mo = ageMonths();
  return MILESTONES.filter(x => x.from <= mo && (x.avg == null ? mo >= 12 : x.avg <= mo + Math.max(MS_MARGIN, mo * .25)) && (bandNow() === 'bebe' || x.kid));
};
const inWeeks = () => ageMonths() < 6;
const WEEK = 4.345;   // weeks per month

// ---------- Toddler: "Do jeitinho" ----------
function syncFav() {
  const i = state.input;
  const g = gram(i.sex);
  $('favTitle').textContent = g.ele ? `Do jeitinho d${g.ele}` : i.name ? `Do jeitinho de ${i.name}` : 'Do jeitinho da criança';
  $('song').value = i.song || ''; $('songPlaysPerDay').value = i.songPlaysPerDay ?? 5;
  $('words').value = i.words ?? ''; $('quote').value = i.quote || '';
  favText();
}
function favText() {
  const v = state.input.songPlaysPerDay ?? 5;
  $('o-songPlaysPerDay').textContent = v + 'x';
  $('songPlaysPerDay').setAttribute('aria-valuetext', `${pl(v, 'vez', 'vezes')} por dia`);
  $('h-songPlaysPerDay').textContent = state.input.song ? `${fmt(computeMetrics(fullInput()).songPlays)} vezes no último ano` : 'Escreva o nome da música acima';
}
['song', 'songPlaysPerDay', 'words', 'quote'].forEach(id => $(id).addEventListener('input', () => {
  const i = state.input;
  i.song = $('song').value.trim(); i.songPlaysPerDay = +$('songPlaysPerDay').value;
  const w = parseInt($('words').value, 10); i.words = Number.isFinite(w) ? w : null;
  i.quote = $('quote').value.trim();
  favText(); snap();
}));
const afterFirsts = () => bandNow() === 'bebe' ? 's-photos' : 's-fav';
function goTo(id, opts) {
  if (id === 's-firsts') drawFirsts();
  if (id === 's-fav') syncFav();
  if (id === 's-routine') drawSliders();
  show(id, opts); snap();
}
function drawFirsts() {
  const ms = state.input.milestones;
  const wk = inWeeks(), unit = wk ? 'semanas' : 'meses', q = wk ? 'com quantas semanas' : 'com quantos meses';
  const avail = availableFirsts();
  // drop answers for milestones no longer offered (e.g. the birth date changed)
  for (const k of Object.keys(ms)) if (!avail.some(x => x.id === k)) delete ms[k];
  $('firstsSub').textContent = `Marque o que já aconteceu e ${q}. Pode pular.`;
  $('firsts').innerHTML = avail.map(x => {
    const v = ms[x.id], dunno = v === 'x', label = msLabel(x, state.input.sex);
    const shown = typeof v === 'number' ? (wk ? Math.round(v * WEEK) : Math.round(v * 2) / 2) : '';
    return `
    <div class="ms"><label class="msl"><input type="checkbox" id="c-${x.id}" ${v != null ? 'checked' : ''}><span>${label}</span></label>
    <input type="text" class="mo" id="m-${x.id}" inputmode="decimal" maxlength="4" placeholder="${unit}" aria-label="${label}: ${q}" value="${String(shown).replace('.', ',')}" ${dunno ? 'disabled' : ''}>
    <label class="nl"><input type="checkbox" id="x-${x.id}" ${dunno ? 'checked' : ''}>não lembro</label></div>`;
  }).join('');
  const showWord = ageMonths() >= 9;
  $('firstWordBox').hidden = !showWord;
  $('firstWord').value = state.input.firstWord || '';
}
$('trick').addEventListener('input', () => { state.input.trick = $('trick').value.trim().slice(0, 60); snap(); });
$('firstWord').addEventListener('input', () => { state.input.firstWord = $('firstWord').value.trim().slice(0, 30); snap(); });
$('firsts').addEventListener('input', (e) => {
  const id = e.target.id.slice(2);
  const c = $('c-' + id), n = $('m-' + id), x = $('x-' + id);
  if (!c || !n || !x) return;
  if (e.target === n && n.value !== '') { c.checked = true; x.checked = false; }
  if (e.target === x && x.checked) c.checked = true;
  if (e.target === c && !c.checked) x.checked = false;
  n.disabled = x.checked;
  const raw = parseNum(n.value);
  const v = raw != null ? (inWeeks() ? raw / WEEK : raw) : NaN;
  if (c.checked && x.checked) state.input.milestones[id] = 'x';
  else if (c.checked && Number.isFinite(v)) state.input.milestones[id] = Math.max(0, Math.min(v, ageMonths()));
  else if (c.checked) state.input.milestones[id] = 'x';   // ticked without a month: "happened, don't remember when"
  else delete state.input.milestones[id];
  snap();
});

// ---------- Photos ----------
function addFiles(list) {
  const files = [...list].filter(f => f.type.startsWith('image/')), room = 6 - photos.length;
  if (files.length > room) toast('Cabem 6 fotos. Pra trocar, tire uma no ×.', 4000);
  for (const f of files.slice(0, room)) {
    const url = URL.createObjectURL(f);
    const img = new Image();
    const p = { url, img, file: f };
    img.onload = () => { drawThumbs(); seekFace(p); };
    img.onerror = () => {   // damaged, or a format this browser can't open (HEIC outside the iPhone)
      if (!photos.includes(p)) return;
      photos.splice(photos.indexOf(p), 1); URL.revokeObjectURL(url); drawThumbs();
      toast('Não deu pra abrir uma das fotos. Tente em JPG ou PNG.', 5000);
    };
    img.src = url;
    photos.push(p);
  }
  drawThumbs();
}
// Looks for the face by itself; a mark made by hand always wins. If it can't look, the photo keeps the usual crop.
function seekFace(p) {
  p.seek = findFace(p.img).catch(() => null).then(face => {
    if (!face || p.img.face || !photos.includes(p)) return;
    p.img.face = face;
    const box = $('thumbs').children[photos.indexOf(p)]; if (!box) return;
    drawCrop(box.querySelector('canvas'), p.img); box.querySelector('span').textContent = 'rosto ok';
    box.querySelector('.face').setAttribute('aria-label', `Foto ${photos.indexOf(p) + 1}: rosto encontrado, mudar`);
  });
}
function drawThumbs() {
  $('thumbs').innerHTML = photos.map((p, i) => `<div><button class="face" data-face="${i}" aria-label="Foto ${i + 1}: ${p.img.face ? 'rosto marcado, mudar' : 'marcar o rosto'}"><canvas width="240" height="262"></canvas><span>${p.img.face ? 'rosto ok' : 'marcar rosto'}</span></button><button class="rm" aria-label="Remover foto ${i + 1}" data-rm="${i}">×</button></div>`).join('');
  photos.forEach((p, i) => drawCrop($('thumbs').children[i].querySelector('canvas'), p.img));
  $('faceHint').hidden = !photos.length;
  $('make').textContent = photos.length ? 'Gerar minha retro' : 'Gerar sem fotos';
}
$('files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
$('thumbs').addEventListener('click', (e) => {
  const f = e.target.closest('[data-face]'); if (f) { openFace(+f.dataset.face); return; }
  const i = e.target.dataset.rm; if (i == null) return;
  URL.revokeObjectURL(photos[i].url); photos.splice(+i, 1); drawThumbs();
});
// The photo as the cards will crop it (same shape as the taped photo).
function drawCrop(cv, img) {
  if (!img.complete || !img.naturalWidth) return;
  const [x, y, w, h] = placeCover(img, cv.width, cv.height);
  cv.getContext('2d').drawImage(img, x, y, w, h);
}
// ---------- Where the face is: the parent taps it once and every card crops around it ----------
let faceI = 0, faceAt = null;
function openFace(i) {
  const img = photos[i]?.img; if (!img?.naturalWidth) return;
  faceI = i; faceAt = img.face || { x: .5, y: .4 };
  $('faceImg').src = photos[i].url;
  openDlg('faceSheet', 'faceBox'); drawFace();
}
function drawFace() {
  $('faceRing').style.left = faceAt.x * 100 + '%'; $('faceRing').style.top = faceAt.y * 100 + '%';
  drawCrop($('facePv'), photos[faceI].img);
}
function moveFace(x, y) {
  const c = (v) => Math.max(.02, Math.min(.98, v));
  faceAt = { x: c(x), y: c(y) }; const { img } = photos[faceI], was = img.face;
  img.face = faceAt; drawFace(); img.face = was;
}
const facePt = (e) => { const r = $('faceImg').getBoundingClientRect(); moveFace((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
$('faceBox').addEventListener('pointerdown', (e) => { $('faceBox').setPointerCapture(e.pointerId); facePt(e); });
$('faceBox').addEventListener('pointermove', (e) => { if ($('faceBox').hasPointerCapture(e.pointerId)) facePt(e); });
$('faceBox').addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[e.key]; if (!d) return;
  e.preventDefault(); moveFace(faceAt.x + d[0], faceAt.y + d[1]);
});
const closeFace = () => closeDlg('faceSheet');
$('faceClose').onclick = closeFace;
$('faceSheet').addEventListener('click', (e) => { if (e.target === $('faceSheet')) closeFace(); });
$('faceOk').onclick = () => {
  photos[faceI].img.face = faceAt; closeFace(); drawThumbs();
  $('thumbs').children[faceI]?.querySelector('.face').focus({ preventScroll: true });
};
const drop = document.querySelector('.drop');
$('dropT').textContent = isTouch ? 'Toque para escolher fotos' : 'Clique ou arraste fotos';
drop.addEventListener('dragover', (e) => e.preventDefault());
drop.addEventListener('drop', (e) => { e.preventDefault(); addFiles(e.dataTransfer.files); });

// ---------- Build ----------
const toBlob = (c) => new Promise(r => c.toBlob(r, 'image/jpeg', .92));
const usable = () => photos.filter(p => p.img.complete && p.img.naturalWidth).map(p => p.img);
// Which card shows which photo. With one or two photos, only four cards show them: the same picture on
// every page is what makes the retro look machine-made. The other cards draw their own object.
const PHOTO_FIRST = ['night', 'firsts', 'quote', 'heart', 'toddle', 'firstword', 'walk', 'music', 'bed', 'breastfeed', 'preemie'];
const showsPhoto = (c) => c.id !== 'cta' && (c.obj ? ['pulseira', 'baba'].includes(c.obj.kind) : !c.hero || c.hero.fallback);
function photoFor(i) {
  const imgs = usable(), n = imgs.length; if (!n) return null;
  if (built.photoPlan?.n !== n) {
    const rank = (c, j) => j === 0 ? -1 : (PHOTO_FIRST.indexOf(c.id) + 99) % 99;
    const best = built.cards.map((c, j) => ({ c, j })).filter(x => showsPhoto(x.c)).sort((a, b) => rank(a.c, a.j) - rank(b.c, b.j)).slice(0, n <= 2 ? 4 : n * 2);
    built.photoPlan = { n, at: Object.fromEntries(best.map(x => x.j).sort((a, b) => a - b).map((j, k) => [j, k % n])) };
  }
  const k = built.photoPlan.at[i];
  return k == null ? null : imgs[k];
}
// First card opens on the full-screen photo; the others keep it in a polaroid.
const layoutFor = (i) => i === 0 && photoFor(0) && !built.cards[0].obj ? 'abertura' : 'polaroid';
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

let making = false;   // a double tap must not start another
async function make(opts) {
  if (making) return;
  making = true;
  try { await buildRetro(opts); } finally { making = false; }
}
async function buildRetro({ quick = false, line = '', keep = true } = {}) {
  show('s-gen');
  const inp = fullInput();
  const metrics = computeMetrics(inp);
  if (built) for (const f of ['story', 'feed']) (built.urls[f] || []).forEach(URL.revokeObjectURL);
  built = { metrics, cards: buildCards(metrics, inp), title: periodTitle(metrics.days, inp.year, inp.birth), headline: headline(metrics, inp), urls: {}, blobs: {}, videos: [], who: appTitle(metrics, inp), chosen: null };
  const stopLoader = loader(inp, metrics, line);
  await fontsReady();
  const hold = new Promise(r => setTimeout(r, quick === true ? 600 : 3400));
  let late = true; const mine = built, seeking = Promise.all(photos.map(p => p.seek)).then(() => { late = false; });
  await Promise.race([seeking, new Promise(r => setTimeout(r, 8000))]);   // the cards need to know where the faces are
  const redo = late;
  await Promise.all([renderAll(format), hold]);
  stopLoader();
  if (keep) saveDraft().then(refreshResume).catch(() => {});   // with the latest photos
  keepForm();   // the retro is ready: a reload goes to the cover, which offers it
  if (quick !== true) track('generated', { band: metrics.band, cards: built.cards.length });
  $('allTitle').textContent = appTitle(metrics, inp);
  $('howPhases').hidden = !pastPhases().length;   // only babies have earlier phases, answered or estimated
  if (quick === true) { drawGrid(); show('s-all'); } else openStories(0);
  // A slow phone was still looking for faces: the images are drawn again when it ends.
  if (redo) seeking.then(async () => {
    for (const f of Object.keys(mine.urls)) { if (built !== mine) return; await renderAll(f); }
    if (built === mine && state.screen === 's-all') drawGrid();
    if (keep && built === mine) saveDraft().catch(() => {});   // now with the faces
  });
}

// Title of the results screen ("O primeiro mês do Theo", "Os primeiros 7 meses de Lia").
function appTitle(m, inp) {
  const g = gram(inp.sex);
  const who = inp.name ? `${g.de} ${inp.name}` : m.band === 'bebe' ? (inp.sex === 'f' ? 'da bebê' : inp.sex === 'm' ? 'do bebê' : 'do neném') : 'de vocês';
  return m.days < 365 ? `${periodTitle(m.days, null, inp.birth)} ${who}` : `${yearTitle(inp.year)} ${who}`;
}

// ---------- Loading: playful lines with a bouncing icon ----------
function loaderLines(inp, m) {
  const n = inp.name || (inp.sex === 'f' ? 'a bebê' : inp.sex === 'm' ? 'o bebê' : '');
  if (m.band === 'bebe') return [
    inp.feeding === 'peito' ? ['heart', 'Contando as mamadas no peito…'] : inp.feeding === 'naosei' ? ['heart', 'Contando as mamadas…'] : ['bottle', 'Esquentando a mamadeira…'],
    ['diaper', 'Contando fraldas (de longe)…'],
    ['steps', 'Refazendo o caminho do corredor…'],
    ['moon', 'Revivendo as 3 da manhã…'],
    ['zz', n ? `Falando baixinho pra não acordar ${n}…` : 'Falando baixinho pra ninguém acordar…'],
    ['steps', 'Procurando a outra meia…'],
    ['drop', 'Secando a golfada do ombro…'],
    ['ruler', 'Conferindo se a roupa de ontem ainda serve…'],
  ];
  const kid = [
    ['steps', 'Somando os tombos do ano…'],
    ['moon', 'Negociando “só mais um episódio”…'],
    ['star', 'Colando as estrelinhas de “muito bem”…'],
    ['chat', 'Anotando os “por quê?” do dia…'],
    ['steps', 'Procurando a outra meia…'],
    ['zz', 'Esperando a soneca que não veio…'],
  ];
  if (inp.song) kid.push(['note', `Cantando “${inp.song}” mais uma vez…`]);
  if (m.band === '1-2a') kid.push(['bottle', 'Achando o copo de transição embaixo do sofá…']);
  return kid;
}
function loader(inp, m, line = '') {
  const lines = line ? [['heart', line]] : loaderLines(inp, m).sort(() => Math.random() - .5);
  const colors = [PALETTE.butter, PALETTE.sky, PALETTE.sage, PALETTE.coral, PALETTE.cream];
  const cv = $('genIcon'), ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = Math.round(180 * dpr);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k = -1, t0 = 0, raf = 0;
  const STEP = 850;
  // the visible line changes fast; the screen reader hears at most one line every 1.6 s
  let lastLive = -Infinity;
  const next = () => {
    k = (k + 1) % lines.length; t0 = performance.now(); $('genT').textContent = lines[k][1];
    if (t0 - lastLive >= 1600) { $('genLive').textContent = lines[k][1]; lastLive = t0; }
  };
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
  $('genLive').textContent = '';
  next(); raf = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(raf);
    setTimeout(() => { $('genLive').textContent = 'Retro pronta'; }, Math.max(0, 1600 - (performance.now() - lastLive)));
  };
}

// ---------- Stories ----------
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const animated = (i) => format === 'story' && i < built.cards.length;
function openStories(i) {
  show('stories');
  $('bars').innerHTML = built.urls[format].map(() => '<i><b></b></i>').join('');
  go(i);
}
// The card sits above the bottom bar (Todos / Formato / Compartilhar) so the bar never covers its footer.
// When there's room it also starts below the progress bars.
const TOP_RESERVE = 24;
function storyRect() {
  const box = $('stories').getBoundingClientRect();
  const avail = box.height - $('sbar').offsetHeight;
  const ratio = format === 'feed' ? 1350 / 1080 : 16 / 9;
  const full = Math.min(avail, box.width * ratio);
  const roomy = Math.min(avail - TOP_RESERVE, box.width * ratio);
  const useTop = roomy >= full * .92;
  const h = useTop ? roomy : full, w = h / ratio;
  const top = useTop ? TOP_RESERVE + Math.max(0, (avail - TOP_RESERVE - h) / 2) : Math.max(0, (avail - h) / 2);
  return { w, h, top, left: (box.width - w) / 2 };
}
function placeStory(el) {
  const r = storyRect();
  Object.assign(el.style, { position: 'absolute', inset: 'auto', margin: '0', width: r.w + 'px', height: r.h + 'px', top: r.top + 'px', left: r.left + 'px' });
  return r;
}
function fitCanvas() {
  const cv = $('storyCv'), { w, h } = placeStory(cv), dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
}
addEventListener('resize', () => { if (state.screen === 'stories' && built) { if (animated(idx)) { fitCanvas(); if (!timer) drawStory(idx, stillOf(idx)); } else placeStory($('storyImg')); } });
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
  if (i >= urls.length) { openPack(); return; }
  idx = Math.max(0, i);
  const anim = animated(idx);
  $('storyCv').hidden = !anim; $('storyImg').hidden = anim;
  if (!anim) { $('storyImg').src = urls[idx]; placeStory($('storyImg')); }
  const label = idx < built.cards.length ? `${built.cards[idx].kicker} ${built.cards[idx].big} ${built.cards[idx].unit}` : 'Resumo da retro';
  $('storyImg').alt = label; $('storyCv').setAttribute('aria-label', label);
  [...$('bars').children].forEach((b, j) => { b.classList.toggle('done', j < idx); b.firstChild.style.width = j < idx ? '100%' : '0'; });
  startTimer();
}
function startTimer() {
  stopTimer();
  const anim = animated(idx);
  if (reduceMotion()) { if (anim) drawStory(idx, stillOf(idx)); return; }
  // slow enough to read: at least 7 s, or the card's own animation + 1.5 s
  const D = anim ? Math.max(7, durOf(idx) + 1.5) : DURATION / 1000;
  t0 = performance.now(); pausedAt = 0;
  const tick = (now) => {
    if (pausedAt) { timer = requestAnimationFrame(tick); return; }
    const t = (now - t0) / 1000;
    if (anim) drawStory(idx, t);
    const bar = $('bars').children[idx]?.firstChild;
    if (bar) bar.style.width = Math.min(100, t / D * 100) + '%';
    if (t >= D) { if (idx < built.urls[format].length - 1) go(idx + 1); else { stopTimer(); openPack(); } return; }
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}
function stopTimer() { cancelAnimationFrame(timer); timer = 0; pausedAt = 0; }
// Hold to pause (finger or mouse), release to resume. A long hold doesn't count as a tap.
// The "pausado" pill shows only on a real hold, so quick taps don't flash it.
let pressAt = 0, longPress = false, pausePillT = 0;
const setPaused = (on) => { clearTimeout(pausePillT); if (on) pausePillT = setTimeout(() => { if (pausedAt) $('paused').hidden = false; }, 220); else $('paused').hidden = true; };
function pause() { if (timer && !pausedAt) { pausedAt = performance.now(); setPaused(true); } }
function resume() { setPaused(false); if (pausedAt) { t0 += performance.now() - pausedAt; pausedAt = 0; } }
$('stories').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.sbar')) return;
  pressAt = performance.now(); longPress = false; pause();
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => $('stories').addEventListener(ev, () => {
  if (!pressAt) return;
  longPress = performance.now() - pressAt > 350; pressAt = 0; resume();
}));
$('stories').addEventListener('contextmenu', (e) => { if (!e.target.closest('.sbar')) e.preventDefault(); });
$('next').onclick = () => { if (longPress) { longPress = false; return; } go(idx + 1); };
$('prev').onclick = () => { if (longPress) { longPress = false; return; } go(idx - 1); };
addEventListener('keydown', (e) => {
  if (state.screen !== 'stories' || openDialog()) return;
  if (e.key === 'ArrowRight') go(idx + 1);
  if (e.key === 'ArrowLeft') go(idx - 1);
});
$('toAll').onclick = () => { if (!built?.urls[format]) return; drawGrid(); show('s-all'); };
// Format button: an icon (tall 9:16 or squarer 4:5) with the full name for screen readers.
function fmtButton() {
  const st = format === 'story';
  $('fmt').innerHTML = st
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2" width="11" height="20" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  $('fmt').setAttribute('aria-label', st ? 'Formato em pé. Toque pra trocar pro formato quase quadrado' : 'Formato quase quadrado. Toque pra trocar pro formato em pé');
  $('fmt').title = st ? 'Formato em pé (trocar pro quase quadrado)' : 'Formato quase quadrado (trocar pro em pé)';
}
fmtButton();
$('fmt').onclick = async () => {
  // the format only changes once its images exist, so sharing meanwhile still has something to share
  const next = format === 'story' ? 'feed' : 'story', b = built;
  if (!b.urls[next]) {
    stopTimer(); $('fmt').disabled = true;
    try { await renderAll(next); } finally { $('fmt').disabled = false; }
    if (built !== b || state.screen !== 'stories' || openDialog()) return;
  }
  format = next; fmtButton(); openStories(idx);
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// What a card says, for screen readers ("Theo completou 33 dias de vida").
const cardLabel = (i) => i < built.cards.length
  ? [built.cards[i].kicker, built.cards[i].big, built.cards[i].unit].filter(x => x != null && x !== '').join(' ')
  : 'Resumo da retro';
function drawGrid() {
  $('grid').innerHTML = built.urls[format].map((u, i) => `<button data-i="${i}" aria-label="Compartilhar: ${esc(cardLabel(i))}"><img src="${u}" alt=""></button>`).join('');
  $('oneVid').hidden = !videoType();
  $('inAppNote').hidden = $('oneVid').hidden || !inApp();
  if (!oneBusy) $('oneVid').textContent = vidLabel();
  passNote();
  $('phoneBox').hidden = isTouch;
}
$('grid').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openSheet(+b.dataset.i); });
$('replay').onclick = () => openStories(0);
$('toPack').onclick = () => openPack();

// ---------- Story pack: 3 best cards + the invite, in posting order ----------
// The opening card, the strongest number and the most personal card; then the invite.
function packPicks() {
  const cards = built.cards, at = (id) => cards.findIndex(c => c.id === id);
  const cta = at('cta');
  const picks = [0];
  const first = (ids) => ids.map(at).find(i => i > 0 && !picks.includes(i) && i !== cta);
  const NUMBERS = ['walk', 'bed', 'milk', 'night', 'toddle', 'diaper'];
  for (const group of [NUMBERS, PERSONAL, NUMBERS, FILLER]) {
    if (picks.length >= 3) break;
    const i = first(group); if (i != null) picks.push(i);
  }
  const best = picks.sort((a, b) => a - b);
  return cta > 0 ? [...best, cta] : best;
}
async function openPack() {
  stopTimer();
  if (!built.urls.story) { $('packList').innerHTML = ''; show('s-pack'); await renderAll('story'); }
  const picks = packPicks(), cta = built.cards.findIndex(c => c.id === 'cta');
  $('packList').innerHTML = picks.map((i, j) => `<li><b aria-hidden="true">${j + 1}</b><img src="${built.urls.story[i]}" alt="${esc(cardLabel(i))}"><span>${i === cta ? 'Convite (por último)' : `Imagem ${j + 1}`}</span></li>`).join('');
  $('packGo').textContent = `Postar as ${picks.length} imagens`;
  $('packHint').textContent = '';
  show('s-pack');
}
let packBusy = false;
$('packGo').onclick = async () => {
  if (packBusy) return;
  const picks = packPicks();
  const files = picks.map((i, j) => new File([built.blobs.story[i]], `retrinho-${j + 1}.jpg`, { type: 'image/jpeg' }));
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.canShare({ files })); } catch { canShare = false; }
  if (canShare) {
    try { await navigator.share({ files }); $('packHint').textContent = 'Pronto! Agora poste na ordem, com o convite por último.'; return; }
    catch (err) { if (err?.name === 'AbortError') return; }
  }
  packBusy = true; $('packGo').disabled = true;
  try {
    const r = await saveOneByOne(files, $('packHint'));
    $('packHint').textContent = r === 'saved-each' ? `${files.length} imagens salvas, na ordem de postar.`
      : r === 'cancel' ? '' : 'Nesta visualização não dá pra salvar vários arquivos. Volte, toque em cada imagem e salve uma por vez.';
  } finally { packBusy = false; $('packGo').disabled = false; }
};
$('packLink').onclick = () => copyStoryLink();
$('packBack').onclick = () => { drawGrid(); show('s-all'); };

// "Fazer de outro filho": everything about this child goes, only who's in the routine stays.
$('restart').onclick = () => {
  if (PAY) $('confirmP').textContent = unlocked()
    ? `A retro ${dela()} fica guardada neste aparelho, é só voltar à tela inicial. Os vídeos do próximo filho já estão pagos.`
    : 'As respostas e as fotos desta retro vão ser apagadas. Se ainda não salvou as imagens, salve antes.';
  openDlg('confirmSheet', 'confirmNo');
};
const closeConfirm = () => closeDlg('confirmSheet');
$('confirmNo').onclick = closeConfirm;
$('confirmSheet').addEventListener('click', (e) => { if (e.target === $('confirmSheet')) closeConfirm(); });
$('confirmYes').onclick = () => {
  closeConfirm();
  if (!(PAY && unlocked())) forget(draftKey(state.input.birth)).then(refreshResume).catch(() => {});   // a paid retro stays, on the cover
  payMsg('');
  state.input = { caregiver: state.input.caregiver, ...freshChild() };
  state.touched = {};
  photos.forEach(p => URL.revokeObjectURL(p.url)); photos = [];
  drawThumbs();
  if (built) for (const f of ['story', 'feed']) (built.urls[f] || []).forEach(URL.revokeObjectURL);
  built = null; format = 'story'; fmtButton();
  ['song', 'words', 'quote', 'firstWord', 'trick'].forEach(id => { $(id).value = ''; });
  $('moreBox').open = false;
  ['birth', 'sexSeg', 'feedSeg', ...MEASURES.map(x => x[0])].forEach(clearErr);
  syncBabyForm(); show('s-baby', { focus: false }); snap();
  $('name').focus();
};

// ---------- Desktop: send the answers to the phone ----------
// The link carries the answers (never the photos) in the hash, which doesn't reach any server.
const b64url = {
  enc: (str) => { const b = new TextEncoder().encode(str); let bin = ''; b.forEach(x => { bin += String.fromCharCode(x); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: (s) => { const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
};
function phoneLink() {
  const { name, birth, birthTime, sex, showFullDate, caregiver, feeding, stillBreastfeeds, birthKg, birthCm, nowKg, nowCm, gestWeeks, breastfedMonths,
    milestones, phases, song, songPlaysPerDay, words, firstWord, quote, trick, wakeTime } = state.input;
  const habits = Object.fromEntries(DEFAULT_KEYS.map(k => [k, state.input[k]]));
  const data = { name, birth, birthTime, sex, showFullDate, caregiver, feeding, stillBreastfeeds, birthKg, birthCm, nowKg, nowCm, gestWeeks, breastfedMonths,
    milestones, phases, song, songPlaysPerDay, words, firstWord, quote, trick, wakeTime, ...habits };
  return `${viaURL('phone')}#r=${b64url.enc(JSON.stringify(data))}`;
}
// Only known keys, of the expected type and a sane size. Anything else is dropped.
function sanitizeInput(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  const str = (k, max, re) => { const v = o[k]; if (typeof v === 'string' && v.length <= max * 2) { const c = v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, max); if (!re || re.test(c) || c === '') out[k] = c; } };
  const num = (k, lo, hi, nullable = true) => { const v = o[k]; if (v === null && nullable) out[k] = null; else if (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi) out[k] = v; };
  const pick = (k, list) => { if (list.includes(o[k])) out[k] = o[k]; };
  str('name', 40); str('birth', 10, /^\d{4}-\d{2}-\d{2}$/); str('birthTime', 5, /^\d{2}:\d{2}$/); str('wakeTime', 5, /^\d{2}:\d{2}$/);
  str('song', 40); str('quote', 90); str('firstWord', 30); str('trick', 60);
  pick('sex', ['m', 'f', 'n']); pick('caregiver', ['solo', 'casal', 'familia']); pick('feeding', ['', 'peito', 'misto', 'formula', 'naosei']);
  if (typeof o.stillBreastfeeds === 'boolean') out.stillBreastfeeds = o.stillBreastfeeds;
  if (typeof o.showFullDate === 'boolean') out.showFullDate = o.showFullDate;
  num('birthKg', .5, 7); num('birthCm', 25, 65); num('nowKg', 1, 40); num('nowCm', 35, 140);
  num('gestWeeks', 22, 44); num('breastfedMonths', 0, 48); num('words', 0, 5000); num('songPlaysPerDay', 0, 30, false);
  for (const k of DEFAULT_KEYS) { const sl = Object.values(S).find(x => x.k === k); num(k, sl.min, sl.max, false); }
  if (o.milestones && typeof o.milestones === 'object' && !Array.isArray(o.milestones)) {
    out.milestones = {};
    for (const m of MILESTONES) { const v = o.milestones[m.id]; if (v === 'x' || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 40)) out.milestones[m.id] = v; }
  }
  if (o.phases && typeof o.phases === 'object' && !Array.isArray(o.phases)) {
    out.phases = {};
    for (const p of PHASES) {
      const ph = o.phases[p.id]; if (!ph || typeof ph !== 'object') continue;
      const keep = {};
      for (const k of HABIT_KEYS) { const sl = Object.values(S).find(x => x.k === k); const v = ph[k]; if (typeof v === 'number' && Number.isFinite(v) && v >= sl.min && v <= sl.max) keep[k] = v; }
      if (Object.keys(keep).length) out.phases[p.id] = keep;
    }
  }
  if (!out.birth) return null;
  const d = ageDays(out.birth);
  return d >= 0 && d <= 365 * 3 + 1 ? out : null;
}
function fromHash() {
  const m = /[#&]r=([A-Za-z0-9_-]{1,8000})/.exec(location.hash);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  try { return sanitizeInput(JSON.parse(b64url.dec(m[1]))); } catch { return null; }
}
$('copyPhone').onclick = async () => {
  const link = phoneLink();
  try { await navigator.clipboard.writeText(link); toast('Link copiado. Mande pra você mesmo'); }
  catch { try { prompt('Copie o link:', link); } catch { toast('Não deu pra copiar aqui'); } }
};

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
let fastOk = false;
fastConfig().then(c => { fastOk = !!c; });
const isMp4 = () => fastOk || (videoType() || '').startsWith('video/mp4');
let audioCtx = null;
// Must run inside a tap: browsers only start audio after a user gesture.
function wakeAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}
const videoCanvas = () => {
  const c = document.createElement('canvas'); c.width = 720; c.height = 1280;
  const x = c.getContext('2d'); x.setTransform(720 / 1080, 0, 0, 1280 / 1920, 0, 0);
  return [c, x];
};
// Whole MP4, faster than real time, when the browser can; otherwise a real-time recording, rewritten as a plain file.
async function makeVideo(job) {
  if (await fastConfig()) {
    try { return await encodeMp4({ ...job, music: await renderMusic({ ...job.score, duration: job.duration }) }); }
    catch { /* record it instead */ }
  }
  return plainMp4(await recordLive(job));
}
async function recordLive({ canvas: c, duration: D, draw, score, onProgress }) {
  const type = videoType();
  if (!type) throw new Error('unsupported');
  c.style.cssText = 'position:fixed;left:-9999px;top:0;width:72px;height:128px';
  document.body.appendChild(c);
  draw(0);
  const stream = c.captureStream(30);
  let music = null;
  const audioOk = !type.includes('codecs') || /mp4a|opus/.test(type);   // a video-only codec string can't take a sound track
  if (audioCtx && audioOk) {
    try { music = musicTrack(audioCtx, { ...score, duration: D }); stream.addTrack(music.track); } catch { music = null; }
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
      const t = Math.min((performance.now() - start) / 1000, D);
      draw(t);
      onProgress(t / D);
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
  return blob;
}
async function recordCard(i, onProgress) {
  if (built.videos[i]) return built.videos[i];
  const b = built, card = b.cards[i], opts = { ...frameOpts(i), video: true }, [canvas, ctx] = videoCanvas();
  return b.videos[i] = await makeVideo({
    canvas, duration: durOf(i) + .4, onProgress,
    draw: (t) => drawFrame(ctx, card, t, b.title, opts),
    score: { seed: card.id, hits: cardHits(card, layoutFor(i)) }
  });
}
// ---------- One video with the best cards ----------
const PERSONAL = ['trick', 'quote', 'firstword', 'hit', 'music', 'preemie', 'breastfeed', 'firsts', 'toddle', 'vocab'];
const FILLER = ['diaper', 'diapercost', 'heart', 'growth', 'sleep', 'kcal', 'born', 'evo', 'age'];
// Our selection, in the order of the booklet; the parent can change it before the video is made (pickSheet).
function suggested() {
  const cards = built.cards, at = (id) => cards.findIndex(c => c.id === id);
  const picks = [0];
  const add = (i) => { if (i >= 0 && !picks.includes(i) && cards[i].id !== 'cta') picks.push(i); };
  add(at('milk'));
  add(at('walk') >= 0 ? at('walk') : at('bed'));
  add(at('night'));
  const max = PAY ? 6 : 5;
  for (const id of PERSONAL) { if (picks.length >= max) break; add(at(id)); }
  for (const id of FILLER) { if (picks.length >= max) break; add(at(id)); }
  return picks.sort((a, b) => a - b);
}
const inviteAt = () => PAY ? -1 : built.cards.findIndex(c => c.id === 'cta');   // someone who pays gets the child until the end, not our invite
// What plays and when. Cards here always use the plain layout: the film has its own opening.
function filmPlan(cards = built.chosen || suggested()) {
  const inv = inviteAt(), photo = photoFor(cards[0]) || usable()[0] || null;
  return { picks: inv > 0 ? [...cards, inv] : cards, photo, tl: timeline(cards.length, { opening: !!photo, invite: inv > 0 }) };
}
const secsOf = (n) => Math.round(timeline(n, { opening: usable().length > 0, invite: inviteAt() > 0 }).total);
function drawFilmCard(x, b, plan, j, lt) {
  const i = plan.picks[j], card = b.cards[i], { starts, total } = plan.tl;
  const still = cardStill(card, 'polaroid');
  const local = cardTime(lt, (starts[j + 1] ?? total) - starts[j], still, cardDuration(card, 'polaroid') + .4);
  x.save(); drawFrame(x, card, local, b.title, { ...plan.opts[j], layout: 'polaroid', video: true }); x.restore();
}
function drawFilm(x, t, b, plan) {
  plan.opts ||= plan.picks.map(frameOpts);
  const { tl } = plan, j = indexAt(tl, t), lt = t - tl.starts[j];
  if (lt >= 0) { drawFilmCard(x, b, plan, j, j === 0 && tl.opening ? lt + MORPH : lt); return j; }
  const k = 1 + lt / MORPH;   // the photo lands exactly when the first card's time starts
  if (k > 0) drawFilmCard(x, b, plan, 0, lt + MORPH);
  drawOpening(x, b.cards[plan.picks[0]], plan.photo, b.who, t, Math.max(0, k), Math.max(0, lt + MORPH));
  return -1;
}
let oneBusy = false;
async function recordRetro(onProgress) {
  if (built.retroVideo) return built.retroVideo;
  const b = built, plan = filmPlan(), { tl } = plan;
  const [canvas, ctx] = videoCanvas(), [nc, nctx] = videoCanvas();
  let nextReady = -1;
  return b.retroVideo = await makeVideo({
    canvas, duration: tl.total, onProgress,
    draw: (t) => {
      const j = drawFilm(ctx, t, b, plan);
      const fadeIn = j < 0 || j === tl.starts.length - 1 ? 0 : t - (tl.starts[j + 1] - FADE);
      if (fadeIn > 0) {
        if (nextReady !== j + 1) { drawFilmCard(nctx, b, plan, j + 1, 0); nextReady = j + 1; }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, fadeIn / FADE); ctx.drawImage(nc, 0, 0); ctx.restore();
      }
    },
    // one continuous track for the whole video, a chime on each new card
    score: { seed: 'retro-' + b.title, hits: tl.hits }
  });
}
// ---------- Choosing the cards of the video ----------
let picked = new Set();
function drawPick() {
  const n = picked.size, max = maxCards(inviteAt() > 0);
  for (const b of $('pickGrid').children) b.setAttribute('aria-pressed', picked.has(+b.dataset.i));
  $('pickCount').textContent = n < MIN_CARDS ? `Escolha pelo menos ${MIN_CARDS} cards` : `${n} cards, ${secsOf(n)} segundos${n >= max ? ' (o máximo)' : ''}`;
  $('pickGo').disabled = n < MIN_CARDS;
}
async function openPick() {
  if (!built.urls.story) await renderAll('story');   // the video always uses the tall images
  picked = new Set(built.chosen || suggested());
  const inv = built.cards.findIndex(c => c.id === 'cta');
  $('pickGrid').innerHTML = built.cards.map((c, i) => i === inv ? '' : `<button data-i="${i}" aria-label="${esc(cardLabel(i))}"><img src="${built.urls.story[i]}" alt=""></button>`).join('');
  $('pickSub').textContent = `Já marcamos os nossos preferidos. Toque pra tirar ou pôr.${inviteAt() > 0 ? ' O convite entra no fim.' : ''}`;
  drawPick();
  openDlg('pickSheet', 'pickGo');
  $('pickSheet').firstElementChild.scrollTop = 0;
}
const closePick = () => closeDlg('pickSheet');
$('pickClose').onclick = closePick;
$('pickSheet').addEventListener('click', (e) => { if (e.target === $('pickSheet')) closePick(); });
$('pickGrid').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.dataset.i, max = maxCards(inviteAt() > 0);
  if (picked.has(i)) picked.delete(i);
  else if (picked.size >= max) { toast(`Cabem até ${max} cards. Tire um pra pôr outro.`); return; }
  else picked.add(i);
  drawPick();
});
$('pickGo').onclick = () => {
  const now = [...picked].sort((a, b) => a - b), same = built.retroVideo && String(now) === String(built.chosen || suggested());
  built.chosen = now;
  if (!same) built.retroVideo = null;
  closePick();
  same ? openSheet(RETRO) : makeRetro();
};
$('rePick').onclick = () => { closeSheet(); openPick(); };
$('oneVid').onclick = () => {
  if (oneBusy) return;
  if (!unlocked()) { openBuy(); return; }
  if (built.retroVideo) { openSheet(RETRO); return; }
  openPick();
};
async function makeRetro() {
  if (oneBusy) return;
  wakeAudio();   // inside the tap, or the browser keeps the audio off
  warnInApp();
  oneBusy = true; $('oneVid').disabled = true;
  try {
    if (!unlocked()) throw new Error('locked');
    await recordRetro((k) => { $('oneVid').textContent = `Montando o vídeo da retro… ${Math.round(k * 100)}%`; });
    $('oneVid').textContent = 'Ver o vídeo da retro';
    openSheet(RETRO);
  } catch {
    toast(inApp() ? IN_APP_MSG : 'Não deu pra gravar o vídeo neste aparelho. As imagens continuam disponíveis.', 5000);
    $('oneVid').textContent = vidLabel();
  } finally { oneBusy = false; $('oneVid').disabled = false; }
}
const videoExt = (b) => b.type.includes('mp4') ? 'mp4' : 'webm';
const webmNote = 'Este navegador só grava vídeo em WebM, que o WhatsApp e o Instagram às vezes recusam. Se não subir, use a imagem.';

// ---------- What is on sale, if anything ----------
// The switch is a PostHog flag (see config.js). PAY is settled before start() runs; off means free, and none of this shows.
const PRICE = PURCHASE.price;
let tabStore = null; try { tabStore = sessionStorage; } catch {}
let PAY = false;
let passes = [];
const unlocked = () => !PAY || passValid(passes);
const dela = () => { const n = state.input.name; return n ? `${gram(state.input.sex).de} ${n}` : 'da retro'; };
function vidLabel() { return built?.retroVideo ? 'Ver o vídeo da retro' : unlocked() ? 'Vídeo da retro' : `Ver a prévia do vídeo (${PRICE})`; }
function passNote() {
  if (!PAY) return;
  $('passBox').hidden = !unlocked();
  if (unlocked()) $('passNote').textContent = `Vídeos liberados neste aparelho por mais ${pl(daysLeft(passes), 'dia', 'dias')}, pra todos os seus filhos.`;
}
function payMsg(text) { if (!PAY) return; $('payMsg').textContent = text; $('payMsg').hidden = !text; }

// ---------- The retro stays in this browser, so a reload doesn't lose it ----------
const saveDraft = (ref = '') => save(draftKey(state.input.birth), { at: Date.now(), ref, want: ref ? want : 'retro', input: state.input, touched: state.touched, photos: photos.map(p => p.file).filter(Boolean), faces: photos.filter(p => p.file).map(p => p.img.face || null) });
async function restoreDraft(draft) {
  state.input = { ...state.input, ...draft.input }; state.touched = draft.touched || {};
  photos = await Promise.all((draft.photos || []).map(async (file, i) => {
    const url = URL.createObjectURL(file), img = new Image();
    await new Promise(done => { img.onload = img.onerror = done; img.src = url; });   // works in a background tab too, unlike decode()
    if (draft.faces?.[i]) img.face = draft.faces[i];
    return { url, img, file };
  }));
  if (!draft.faces) photos.forEach(seekFace);   // kept before the app looked for faces
  syncBabyForm(); drawThumbs();
}
// Retros still kept here. The expired ones are deleted on the way.
async function keptDrafts() {
  const all = await loadDrafts();
  return all.filter(d => { if (!draftExpired(d, passes)) return true; forget(draftKey(d.input.birth)).catch(() => {}); return false; });
}
async function refreshResume() { try { drawResume(await keptDrafts()); } catch { drawResume([]); } }
// Opening the site again: offer the retros kept here.
async function openKept() {
  const q = new URLSearchParams(location.search), status = PAY ? q.get('status') : null, ref = q.get('ref');
  if (status) history.replaceState(null, '', location.pathname);
  try {
    passes = await load('passes') || [];   // read even when nothing is on sale: a paid retro must not expire like the others
    if (PAY) payLine();
    const drafts = await keptDrafts();
    drawResume(drafts);
    const paid = status && drafts.find(d => d.ref === ref);
    if (paid) { await backFromPayment(paid, status, ref); return; }
  } catch { /* storage blocked (private tab): nothing to offer */ }
  if (status) show('s-cover');
}
// One box per child, on the cover: the phone layout and the wide one each have their place for it.
// On the phone, the button pinned to the bottom continues the retro when there is only one kept.
function drawResume(drafts) {
  const one = drafts.length === 1 ? drafts[0] : null;
  const resume = async (d) => { await restoreDraft(d); make({ quick: true }); };
  $('go').hidden = !!one; $('resume').hidden = !one;
  if (one) $('resume').textContent = `Continuar a retro${one.input.name ? ` ${gram(one.input.sex).de} ${one.input.name}` : ''}`;
  $('resume').onclick = () => one && resume(one);
  const htmlFor = (pinned) => drafts.map((d, i) => {
    const n = d.input.name, paid = PAY && passValid(passes);
    return `<div class="offer"><b>${pinned ? 'A' : 'Continuar a'} retro${n ? ` ${gram(d.input.sex).de} ${esc(n)}` : ''}${pinned ? ' está aqui' : ''}</b><p>${paid ? `Vídeos liberados por mais ${pl(daysLeft(passes), 'dia', 'dias')}. Guardada só neste aparelho.` : `Guardada só neste aparelho, por ${DRAFT_DAYS} dias.`}</p>
      <div class="row">${pinned ? '<button class="ghost small" data-new="1">Fazer outra</button>' : `<button class="small" data-resume="${i}">Continuar</button>`}<button class="ghost small" data-drop="${i}">Apagar daqui</button></div></div>`;
  }).join('');
  for (const box of [$('resumeBox'), $('resumeSide')]) {
    box.hidden = !drafts.length; box.innerHTML = htmlFor(!!one && box.id === 'resumeBox');
    box.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.new) { $('go').click(); return; }
      if (b.dataset.resume) { resume(drafts[+b.dataset.resume]); return; }
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Apagar mesmo?'; return; }
      try { await forget(draftKey(drafts[+b.dataset.drop].input.birth)); toast('Apagada deste aparelho'); }
      catch { toast('Não deu pra apagar. Tente de novo.'); }
      refreshResume();
    };
  }
}

// ---------- The purchase itself (only runs when PAY) ----------
// The preview is the real video, drawn live, with a mark across it. It stops after a few seconds and starts over.
const PV_SECS = 13, RETRO_FILM = 'retro';
let pvRaf = 0, pvStart = 0, pvAudio = null, pvBuf = null;
const pvPlan = () => typeof want === 'number' ? { picks: [want], photo: null, tl: timeline(1) } : filmPlan();
function drawPreview(x, t, plan) {
  x.save(); x.setTransform(.5, 0, 0, .5, 0, 0);
  drawFilm(x, t, built, plan);
  x.restore();
  x.save(); x.translate(270, 480); x.rotate(-.42); x.textAlign = 'center'; x.font = '800 58px Archivo, sans-serif';
  x.lineWidth = 5; x.strokeStyle = 'rgba(13,33,52,.35)'; x.fillStyle = 'rgba(255,255,255,.62)';
  for (const y of [-270, 0, 270]) { x.strokeText('PRÉVIA', 0, y); x.fillText('PRÉVIA', 0, y); }
  x.restore();
}
function playPreview() {
  const x = $('pvCv').getContext('2d'), plan = pvPlan(), end = Math.min(PV_SECS, plan.tl.total);
  pvStart = performance.now();
  const tick = () => {
    const t = ((performance.now() - pvStart) / 1000) % end;
    drawPreview(x, t, plan);
    pvRaf = requestAnimationFrame(tick);
  };
  drawPreview(x, 0, plan);
  cancelAnimationFrame(pvRaf); pvRaf = requestAnimationFrame(tick);
}
function stopPreviewSound() { try { pvAudio?.stop(); } catch {} pvAudio = null; $('pvHint').textContent = 'toque pra ouvir'; }
$('pv').onclick = async () => {
  if (pvAudio) { stopPreviewSound(); return; }
  wakeAudio(); if (!audioCtx) return;
  try {
    pvBuf ||= await renderMusic({ seed: 'retro-' + built.title, hits: pvPlan().tl.hits, duration: PV_SECS });
    if (!$('buySheet').classList.contains('on')) return;
    pvAudio = audioCtx.createBufferSource(); pvAudio.buffer = pvBuf; pvAudio.loop = true; pvAudio.connect(audioCtx.destination);
    pvStart = performance.now(); pvAudio.start(); $('pvHint').textContent = 'som ligado';
  } catch { stopPreviewSound(); }
};
let want = RETRO_FILM;   // what the parent tapped: the film, 'bulk', or a card's number
function openBuy(from = RETRO_FILM) {
  want = from;
  stopTimer();
  const nv = suggested().length, secs = secsOf(nv), own = built.cards.filter(c => c.id !== 'cta').length;
  $('buyT').textContent = `O vídeo ${dela()}`;
  $('gets').innerHTML = [`Vídeo da retro com música, ${secs} segundos: ${nv} cards que a gente sugere, ou os que você escolher`, `Mais um vídeo animado de cada uma das ${own} imagens`,
    'Trocou as fotos? Refaça quantas vezes quiser por 30 dias, neste aparelho', 'Vale pra todos os seus filhos: pague uma vez só'].map(t => `<li>${t}</li>`).join('');
  $('buyHint').textContent = inApp() ? 'Antes de pagar, abra no Safari ou Chrome (⋯ → Abrir no navegador). Aqui dentro o vídeo não salva.' : '';
  $('buyGo').disabled = inApp();
  $('buyGo').textContent = `Pagar ${PRICE} e liberar`;
  openDlg('buySheet', 'buyClose');
  playPreview();
  track('buy_open');
}
function closeBuy() {
  cancelAnimationFrame(pvRaf); stopPreviewSound(); pvBuf = null;
  closeDlg('buySheet');
  if (state.screen === 'stories') startTimer();
}
$('buyClose').onclick = closeBuy;
$('editPhotos').onclick = () => show('s-photos');
$('buySheet').addEventListener('click', (e) => { if (e.target === $('buySheet')) closeBuy(); });
// Never charge for something this phone can't make: a one-second video has to work first.
async function videoWorks() {
  const [canvas, ctx] = videoCanvas(), i = suggested()[0];
  const b = await makeVideo({ canvas, duration: 1, onProgress: () => {}, draw: (t) => drawFrame(ctx, built.cards[i], t, built.title, frameOpts(i)), score: { seed: 'teste', hits: [] } });
  return b.size > 1000;
}
$('buyGo').onclick = async () => {
  wakeAudio();
  $('buyGo').disabled = true; $('buyGo').textContent = 'Preparando…';
  let step = 'video';
  try {
    if (!await videoWorks()) throw new Error('video');
    step = 'save';
    const ref = crypto.randomUUID();
    await saveDraft(ref);
    track('buy_go');
    location.href = `${PURCHASE.checkout}?ref=${ref}`;
  } catch {
    $('buyHint').textContent = step === 'video' ? 'Este aparelho não consegue montar o vídeo, então não vamos cobrar. Tente em outro celular ou no computador.'
      : 'Não deu pra guardar suas fotos neste aparelho, e elas se perderiam no pagamento. Saia da aba anônima ou libere espaço e tente de novo.';
    $('buyGo').disabled = false; $('buyGo').textContent = `Pagar ${PRICE} e liberar`;
  }
};
// Back from the payment page.
// The status in the address is only good for this simulation: the real one is asked to the payment provider by the server.
async function backFromPayment(draft, status, ref) {
  if (status === 'approved') {
    passes = [...passes.filter(p => p.ref !== ref), newPass(ref)];
    await save('passes', passes).catch(() => {});
    payLine();
  }
  await restoreDraft(draft);
  const line = backLine(status);
  await make({ quick: true, line });
  payMsg(line);
  if (status === 'approved') {
    track('buy_done');
    if (typeof draft.want === 'number' && built.cards[draft.want]) { openSheet(draft.want); if (await fastConfig()) $('doVideo').click(); }
    else if (draft.want === 'bulk') openBulk();
    else if (await fastConfig()) $('oneVid').click();
  }
}
const backLine = (status) => status === 'approved' ? 'Pagamento confirmado. Vídeos liberados!'
  : status === 'rejected' ? 'O pagamento não foi aprovado e nada foi cobrado. Você pode tentar de novo.' : 'Nada foi cobrado. Sua retro continua aqui.';
function payLine() {
  $('payLine').textContent = passValid(passes) ? `Vídeos liberados pra todos os seus filhos por mais ${pl(daysLeft(passes), 'dia', 'dias')}, neste aparelho.`
    : `As imagens são grátis. O vídeo com música é opcional: ${PRICE} por família.`;
}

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
  // Phones can't open a .zip easily (Android especially): save the files one by one.
  if (isTouch) return saveOneByOne(files);
  const zip = new Blob([zipStore(await Promise.all(files.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))))], { type: 'application/zip' });
  if (downloads) {
    try { await downloads.save({ filename: zipName, data: zip }); return 'saved'; }
    catch (err) { if (err?.code === 'declined') return 'cancel'; }
  }
  if (topLevel) { anchorSave(zip, zipName); return 'saved'; }
  return 'blocked';
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function saveOneByOne(files, hintEl = $('bulkHint')) {
  if (!downloads && !topLevel) return 'blocked';
  for (let i = 0; i < files.length; i++) {
    hintEl.textContent = `Salvando ${i + 1} de ${files.length}…`;
    if (downloads) {
      try { await downloads.save({ filename: files[i].name, data: files[i] }); }
      catch (err) {
        if (err?.code === 'declined') return 'cancel';
        if (err?.code === 'rate_limited') { await wait(1500); i--; continue; }
        return 'blocked';
      }
    } else anchorSave(files[i], files[i].name);
    await wait(900);   // browsers drop downloads fired back to back
  }
  return 'saved-each';
}
function openBulk() {
  bulkFiles = null;
  const n = built.cards.length;
  $('bulkVid').hidden = !(format === 'story' && videoType());
  $('bulkVid').textContent = unlocked() ? `Todos os vídeos (~${Math.round(n * 6.3 / 10) * 10 || 60} s)` : `Todos os vídeos (no pacote de ${PRICE})`;
  $('bulkImg').textContent = `Todas as imagens (${n + 1})`;
  $('bulkImg').disabled = $('bulkVid').disabled = false;
  $('bulkGo').hidden = true;
  $('bulkHint').textContent = format === 'story'
    ? 'As imagens saem na hora. Os vídeos são montados um por um, com música: deixe esta tela aberta.'
    : 'Neste formato só dá pra baixar imagens. Pra vídeos, troque pro formato em pé.';
  openDlg('bulkSheet', 'bulkClose');
}
function closeBulk() { if (!bulkBusy) closeDlg('bulkSheet'); }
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
  const files = built.blobs[format].map((b, i) => new File([b], imgName(i, format), { type: 'image/jpeg' }));
  $('bulkHint').textContent = 'Imagens prontas.';
  ready(files, 'imagens');
};
$('bulkVid').onclick = async () => {
  if (bulkBusy) return;
  if (!unlocked()) { closeBulk(); openBuy('bulk'); return; }
  wakeAudio();
  warnInApp();
  bulkBusy = true; $('bulkImg').disabled = $('bulkVid').disabled = true; $('bulkGo').hidden = true;
  const n = built.cards.length, files = [];
  try {
    for (let i = 0; i < n; i++) {
      const b = await recordCard(i, (k) => { $('bulkHint').textContent = `Montando vídeo ${i + 1} de ${n}… ${Math.round(k * 100)}%`; });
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
  const r = await deliver(bulkFiles, 'retrinho.zip');
  if (r === 'shared' || r === 'saved' || r === 'saved-each') {
    toast(r === 'shared' ? 'Pronto!' : r === 'saved' ? 'Arquivo .zip salvo' : `${bulkFiles.length} arquivos salvos`);
    closeBulk();
  }
  else if (r === 'blocked') $('bulkHint').textContent = 'Nesta visualização não dá pra salvar vários arquivos. Abra a retro no navegador do celular, ou salve uma imagem por vez.';
};

// ---------- Share sheet ----------
let sheetI = 0, downloads = null, sheetVideo = null, busy = false;
const RETRO = -1;   // sheetI for the single video with all the best cards
// File names never carry the child's name: retrinho-1.jpg, retrinho-1-feed.jpg, retrinho-retro.mp4
const baseName = (i) => i === RETRO ? 'retrinho-retro' : `retrinho-${i + 1}`;
const imgName = (i, f) => `${baseName(i)}${f === 'feed' ? '-feed' : ''}.jpg`;
function current() {
  if (sheetVideo) {
    return { blob: sheetVideo, name: `${baseName(sheetI)}.${videoExt(sheetVideo)}`, type: sheetVideo.type, saved: 'Vídeo salvo' };
  }
  return { blob: built.blobs[format][sheetI], name: imgName(sheetI, format), type: 'image/jpeg', saved: 'Imagem salva' };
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
  $('rePick').hidden = sheetI !== RETRO;
  $('doVideo').hidden = !!sheetVideo || sheetI === RETRO || !animated(sheetI) || !videoType();
  $('doWa').textContent = canShare ? 'Enviar no WhatsApp' : sheetVideo ? 'Mandar só o texto no WhatsApp' : 'Mandar no WhatsApp (com o link)';
  $('sheetHint').textContent = sheetVideo
    ? (!isMp4() ? webmNote : canShare ? 'Vídeo pronto, com música.' : downloads || topLevel ? 'Vídeo pronto, com música. Pra mandar no WhatsApp: 1. toque em Salvar vídeo; 2. abra a conversa; 3. anexe o vídeo.' : 'Vídeo pronto pra ver aqui. Nesta visualização não dá pra salvar vídeo; a imagem continua disponível.')
    : isTouch ? 'Toque e segure a imagem pra salvar ou compartilhar.' : 'Salve a imagem e mande pro celular pra postar.';
}
// No native controls over the card: a tap toggles the sound, a small pill says so.
let vhintT = 0;
function vhint(text, keep) {
  clearTimeout(vhintT);
  $('vhint').textContent = text; $('vhint').hidden = false;
  if (!keep) vhintT = setTimeout(() => { $('vhint').hidden = true; }, 1300);
}
// Full screen inside the page: works the same on every phone, and starts over with sound.
function bigVideo(on) {
  const v = $('sheetVid');
  $('vwrap').classList.toggle('big', on);
  $('vBig').textContent = on ? 'Fechar' : 'Ver em tela cheia';
  v.muted = !on;
  if (on) { v.currentTime = 0; v.play().catch(() => {}); vhint('som ligado'); } else vhint('toque pra ouvir', true);
}
const isBig = () => $('vwrap').classList.contains('big');
$('vBig').onclick = (e) => { e.stopPropagation(); bigVideo(!isBig()); };
function showSheetVideo() {
  if (isBig()) bigVideo(false);
  const v = $('sheetVid');
  if (v.src) { URL.revokeObjectURL(v.src); v.removeAttribute('src'); }
  $('vwrap').hidden = !sheetVideo; $('sheetImg').hidden = !!sheetVideo;
  if (sheetVideo) { v.muted = true; v.src = URL.createObjectURL(sheetVideo); v.play().catch(() => {}); vhint('toque pra ouvir', true); }
}
$('vwrap').addEventListener('click', () => {
  const v = $('sheetVid');
  v.muted = !v.muted;
  if (!v.muted) { v.currentTime = 0; v.play().catch(() => {}); vhint('som ligado'); } else vhint('toque pra ouvir', true);
});
function openSheet(i) {
  stopTimer();
  sheetI = i;
  sheetVideo = i === RETRO ? built.retroVideo : format === 'story' ? built.videos[i] || null : null;
  showSheetVideo();
  if (i !== RETRO) $('sheetImg').src = built.urls[format][i];
  $('capText').textContent = capFor('story');
  $('doVideo').textContent = unlocked() ? 'Gerar vídeo animado' : `Vídeo animado (no pacote de ${PRICE})`;
  sheetButtons();
  openDlg('sheet', 'sheetClose');
}
function closeSheet() {
  if (busy) return;
  closeDlg('sheet');
  if (state.screen === 'stories') startTimer();
}

// ---------- Dialogs: focus stays inside while open and goes back to the opener on close ----------
const DIALOGS = ['sheet', 'bulkSheet', 'confirmSheet', 'buySheet', 'pickSheet', 'faceSheet'];
const openers = {};
const openDialog = () => DIALOGS.map($).find(d => d?.classList.contains('on')) || null;
function openDlg(id, focusId) {
  const a = document.activeElement;
  if (!$(id).contains(a)) openers[id] = a;
  $(id).classList.add('on');
  $(focusId).focus();
}
function closeDlg(id) {
  if (!$(id).classList.contains('on')) return;
  $(id).classList.remove('on');
  const back = openers[id]; openers[id] = null;
  if (back && back.isConnected && back.offsetParent !== null) back.focus({ preventScroll: true });
}
const focusables = (root) => [...root.querySelectorAll('button, a[href], input, textarea, select, video, [tabindex]:not([tabindex="-1"])')]
  .filter(el => !el.disabled && !el.closest('[hidden]') && el.offsetParent !== null);
addEventListener('keydown', (e) => {
  const d = openDialog(); if (!d) return;
  if (e.key === 'Tab') {
    const f = focusables(d); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!d.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
$('share').onclick = () => openSheet(idx);
$('sheetClose').onclick = closeSheet;
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (isBig()) bigVideo(false);
  else if ($('bulkSheet').classList.contains('on')) closeBulk();
  else if ($('sheet').classList.contains('on')) closeSheet();
  else if ($('confirmSheet').classList.contains('on')) closeConfirm();
  else if ($('buySheet')?.classList.contains('on')) closeBuy();
  else if ($('pickSheet').classList.contains('on')) closePick();
  else if ($('faceSheet').classList.contains('on')) closeFace();
});
$('doVideo').onclick = async () => {
  if (busy) return;
  if (!unlocked()) { closeDlg('sheet'); openBuy(sheetI); return; }
  wakeAudio();
  warnInApp();
  busy = true; $('doVideo').disabled = true;
  try {
    sheetVideo = await recordCard(sheetI, (k) => { $('doVideo').textContent = `Montando vídeo… ${Math.round(k * 100)}%`; });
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
  try { await navigator.share({ files: [file], text: capFor('story') }); }
  catch (err) { if (err?.name !== 'AbortError') toast(sheetVideo ? 'Não deu pra compartilhar o vídeo aqui.' : 'Não deu pra abrir o compartilhar aqui. Segure a imagem pra salvar.'); }
};
$('doSave').onclick = async () => {
  const c = current();
  if (!downloads) { anchorSave(c.blob, c.name); toast(c.saved); return; }
  try { await downloads.save({ filename: c.name, data: c.blob }); toast(c.saved); }
  catch (err) {
    if (err?.code === 'declined') return;
    if (err?.code === 'rate_limited') { toast('Espere um instante e tente de novo'); return; }
    $('doSave').hidden = true; toast(sheetVideo ? 'Não deu pra salvar o vídeo aqui' : 'Segure a imagem pra salvar');
  }
};
// WhatsApp: the file through the phone's share sheet when possible; otherwise a wa.me link with the caption.
$('doWa').onclick = async () => {
  const c = current(), text = capFor('wa');
  const file = new File([c.blob], c.name, { type: c.type });
  let canShare = false;
  try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch { canShare = false; }
  if (canShare) {
    try { await navigator.share({ files: [file], text }); return; }
    catch (err) { if (err?.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = `https://wa.me/?text=${encodeURIComponent(text)}`; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
  if (!canShare) toast(`Salve o ${sheetVideo ? 'vídeo' : 'card'} e anexe na conversa`);
};
// The caption ends with the site's address; tag it with where it's going.
const capFor = (via) => withVia(caption(built.metrics, state.input), via);
async function copyStoryLink() {
  const link = viaURL('story');
  try { await navigator.clipboard.writeText(link); toast('Link copiado. No Instagram: figurinhas → Link → colar'); }
  catch { toast(`Link: ${link}`, 5000); }
}
$('doLink').onclick = copyStoryLink;
$('doCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(capFor('story')); toast('Texto copiado'); }
  catch { toast('Selecione o texto pra copiar'); }
};
let toastT;
function toast(msg, ms = 2200) {
  $('toast').textContent = msg; $('toast').style.display = 'block';
  clearTimeout(toastT); toastT = setTimeout(() => { $('toast').style.display = 'none'; }, ms);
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
$('go').onclick = () => { warm(); syncBabyForm(); show('s-baby'); snap(); };
// the landing's buttons on wide screens do what the cover's buttons do
for (const [a, b] of [['sideGo', 'go'], ['sideDemo', 'demo'], ['sideDemo2', 'demo2']]) $(a).onclick = () => $(b).click();
$('demo').onclick = () => {
  state.input = { ...freshChild(), caregiver: 'casal', name: 'Theo', birth: daysAgo(33), sex: 'm', birthKg: 3.3, birthCm: 49.5, nowKg: 4.4, nowCm: null, gestWeeks: null,
    feeding: 'peito', milestones: { sorriso: 1 }, phases: {}, birthTime: '03:47', wakeTime: '03:12', trick: 'Ligar o secador às 4h', ...defaultsAll(33) };
  state.touched = {};
  make({ keep: false });
};
$('demo2').onclick = () => {
  const d = 2 * 365 + 40;
  state.input = { ...freshChild(), caregiver: 'casal', name: 'Bia', birth: daysAgo(d), sex: 'f', birthKg: 3.2, birthCm: 49, nowKg: 12.6, nowCm: 89, gestWeeks: 39,
    birthTime: '14:20', wakeTime: '02:40', feeding: 'peito', stillBreastfeeds: false, breastfedMonths: 14,
    milestones: { passos: 12, correr: 17, frase: 22 }, phases: {}, song: 'Ciranda Cirandinha', songPlaysPerDay: 6, words: 320, firstWord: 'auau',
    quote: 'Mamãe, o sol foi dormir na casa dele?', trick: 'Dar volta de carro de pijama', ...defaultsAll(d) };
  state.touched = {};
  make({ keep: false });
};
['name', 'birth', 'birthTime', 'birthKg', 'birthCm', 'nowKg', 'nowCm', 'gestWeeks', 'breastfedMonths', 'sex-m', 'sex-f', 'sex-n', 'feed-p', 'feed-x', 'feed-f', 'feed-n', 'bf-y', 'bf-n', 'showFullDate'].forEach(id => $(id).addEventListener('input', () => { readBaby(); snap(); }));
$('birth').addEventListener('change', () => { readBaby(); snap(); });
// An error goes away as soon as the parent fixes that field.
['sex-m', 'sex-f', 'sex-n'].forEach(id => $(id).addEventListener('change', () => clearErr('sexSeg')));
['feed-p', 'feed-x', 'feed-f', 'feed-n'].forEach(id => $(id).addEventListener('change', () => clearErr('feedSeg')));
$('birth').addEventListener('change', () => { if ($('birth').getAttribute('aria-invalid')) checkBirth(); });
MEASURES.forEach(([id]) => $(id).addEventListener('input', () => clearErr(id)));
$('next1').onclick = () => {
  readBaby();
  const bad = validateBaby();
  if (bad.length) { focusInvalid(bad[0]); return; }
  drawSliders(); show('s-routine'); snap();
};
$('next2').onclick = () => goTo(availableFirsts().length ? 's-firsts' : afterFirsts());
$('next3').onclick = () => goTo(afterFirsts());
$('next4').onclick = () => goTo('s-photos');
$('make').onclick = () => make();

// ---------- Keep progress across page reloads (no photos) ----------
// A half-filled form survives a reload of this tab (sessionStorage: gone when the tab closes).
const FORM = 'retrinho_form', FORM_SCREENS = ['s-baby', 's-routine', 's-firsts', 's-fav', 's-photos'];
function keepForm() {
  try {
    if (FORM_SCREENS.includes(state.screen)) sessionStorage.setItem(FORM, JSON.stringify({ screen: state.screen, input: state.input, touched: state.touched }));
    else sessionStorage.removeItem(FORM);
  } catch {}
}
function keptForm() { try { return JSON.parse(sessionStorage.getItem(FORM) || 'null'); } catch { return null; } }
addEventListener('pagehide', keepForm);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepForm(); });
function snap() { window.claude?.hot?.snapshot?.(() => ({ screen: state.screen, input: state.input, touched: state.touched })); }
// Anonymous counts of a few buttons (see js/track.js): the button's role only, nothing it carries.
const CLICKS = { go: 'start', demo: 'demo', demo2: 'demo', make: 'make', toPack: 'pack_open', packGo: 'pack_post', packLink: 'link_copied', doLink: 'link_copied',
  copyPhone: 'phone_link', oneVid: 'retro_video', doVideo: 'card_video', doShare: 'card_share', doSave: 'card_save', doWa: 'whatsapp', doCopy: 'caption_copied',
  bulkGo: 'download_all', restart: 'another_child' };
document.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && CLICKS[b.id]) track(CLICKS[b.id], b.id === 'demo2' ? { which: '2anos' } : b.id === 'demo' ? { which: '1mes' } : {}); }, true);

function start(saved) {
  track('visit');
  if (MARK) toast({ nao: 'Pronto: as visitas deste aparelho não são mais contadas', sim: 'As visitas deste aparelho voltaram a ser contadas', erro: 'Este navegador não deixou guardar a marca. Saia da aba anônima.' }[MARK], 5000);
  // Opened from someone's story or WhatsApp: a short line on the cover says what this is.
  const via = new URLSearchParams(location.search).get('via');
  $('viaLine').hidden = !(via === 'story' || via === 'wa');
  // the sample retros are for the owner's own checks: ?demo=1 turns them on in this browser, ?demo=0 turns them off
  const dq = new URLSearchParams(location.search).get('demo');
  let demoOn = dq === '1';
  try {
    if (dq === '1') localStorage.setItem('retrinho_demo', '1');
    if (dq === '0') localStorage.removeItem('retrinho_demo');
    demoOn = demoOn || (dq !== '0' && localStorage.getItem('retrinho_demo') === '1');
  } catch {}
  document.querySelector('#s-cover .demos').style.display = demoOn ? '' : 'none';
  document.querySelector('.sidego .demos').style.display = demoOn ? 'contents' : 'none';
  const shared = fromHash();
  if (shared) {
    // opened from "Copiar link pro celular": same answers, straight to the retro
    state.input = { ...freshChild(), caregiver: 'casal', sex: 'n', ...shared, milestones: shared.milestones || {}, phases: shared.phases || {} };
    state.touched = Object.fromEntries(DEFAULT_KEYS.filter(k => k in shared).map(k => [k, true]));
    syncBabyForm(); drawThumbs(); cover();
    make();
    return;
  }
  if (!saved?.input && !new URLSearchParams(location.search).get('status')) saved = keptForm();
  if (saved?.input) {
    state.input = { ...state.input, ...saved.input, phases: saved.input.phases || {} };
    state.touched = saved.touched || {};
    const scr = FORM_SCREENS.includes(saved.screen) ? saved.screen : 's-cover';
    syncBabyForm();
    if (scr === 's-cover' || scr === 's-baby') show(scr, { focus: false }); else goTo(scr, { focus: false });
  }
  drawThumbs();
  cover();
  if (PAY) {
    const { name, whatsapp, shown } = PURCHASE.seller, wa = (t) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(t)}`;
    $('buyPrice').textContent = PRICE; $('sellerName').textContent = name;
    $('sellerWa').textContent = shown; $('sellerWa').href = wa('Oi! Tenho uma dúvida sobre o vídeo do Retrinho.');
    $('helpWa').textContent = `fale com ${name} no WhatsApp`; $('helpWa').href = wa('Oi! Comprei o vídeo do Retrinho e preciso de ajuda.');
    $('payLine').hidden = $('editPhotos').hidden = false;
    const status = new URLSearchParams(location.search).get('status');
    if (status) { show('s-gen'); $('genT').textContent = backLine(status); }   // never the cover right after paying
  }
  openKept();
}
selling(PURCHASE, location.hostname, location.search, tabStore, flagOn).then(on => {
  PAY = on;
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
});

(async () => { try { downloads = await window.claude?.use?.('downloads'); } catch { downloads = null; } })();
}
