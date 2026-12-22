// Pure calculations. All averages are approximate public figures (WHO growth standards, pediatric norms).

const MONTH = 30.4375;

// WHO weight-for-age LMS (approx.), by month
const WFA = {
  m: [[0, .3487, 3.3464, .14602], [1, .2297, 4.4709, .13395], [2, .197, 5.5675, .12385], [3, .1738, 6.3762, .11727],
      [4, .1553, 7.0023, .11316], [6, .1257, 7.934, .10958], [9, .0917, 8.9014, .10881], [12, .0644, 9.6479, .10925],
      [18, .0228, 10.9385, .11067], [24, -.0137, 12.1515, .11426], [36, -.0681, 14.3429, .12204]],
  f: [[0, .3809, 3.2322, .14171], [1, .1714, 4.1873, .13724], [2, .0962, 5.1282, .13], [3, .0402, 5.8458, .12619],
      [4, -.005, 6.4237, .12402], [6, -.0756, 7.297, .12204], [9, -.16, 8.2254, .12129], [12, -.2024, 8.9481, .12268],
      [18, -.2473, 10.2315, .12632], [24, -.2941, 11.4775, .13], [36, -.3528, 13.8503, .13693]]
};
// WHO length/height-for-age medians (cm)
const LFA = {
  m: [[0, 49.9], [1, 54.7], [2, 58.4], [3, 61.4], [4, 63.9], [6, 67.6], [9, 72], [12, 75.7], [18, 82.3], [24, 87.8], [36, 96.1]],
  f: [[0, 49.1], [1, 53.7], [2, 57.1], [3, 59.8], [4, 62.1], [6, 65.7], [9, 70.1], [12, 74], [18, 80.7], [24, 86.4], [36, 95.1]]
};

function interp(table, months) {
  const t = Math.max(0, Math.min(months, table[table.length - 1][0]));
  let i = 0;
  while (i < table.length - 2 && table[i + 1][0] < t) i++;
  const a = table[i], b = table[i + 1], k = (t - a[0]) / (b[0] - a[0]);
  return a.map((v, j) => v + (b[j] - v) * k);
}

function normCdf(z) {
  const t = 1 / (1 + .2316419 * Math.abs(z));
  const d = .3989423 * Math.exp(-z * z / 2);
  const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

// 'f' | 'm'; anything else ('n' = prefer not to say) uses the mean of both WHO curves.
const sexKey = (sex) => sex === 'f' || sex === 'm' ? sex : 'n';
const both = (fn) => (fn('m') + fn('f')) / 2;

export function weightPercentile(sex, months, kg) {
  const one = (s) => {
    const [, L, M, S] = interp(WFA[s], months);
    return normCdf((Math.pow(kg / M, L) - 1) / (L * S)) * 100;
  };
  return Math.round(sexKey(sex) === 'n' ? both(one) : one(sex));
}

const medianKg = (sex, months) => { const f = (s) => interp(WFA[s], months)[2]; return sexKey(sex) === 'n' ? both(f) : f(sex); };
const medianCm = (sex, months) => { const f = (s) => interp(LFA[s], months)[1]; return sexKey(sex) === 'n' ? both(f) : f(sex); };

export function ageDays(birthISO, today = new Date()) {
  const [y, m, d] = birthISO.split('-').map(Number);
  const b = new Date(y, m - 1, d);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((t - b) / 864e5);
}

export function ageBand(days) {
  return days < 90 ? '0-3m' : days < 365 ? '3-12m' : '1-3a';
}

// Average daily habits by phase (approximate pediatric norms).
export const PHASES = [
  { id: '0-3m', label: '0 a 3 meses', from: 0, to: 90, avg: { feedsPerDay: 9, nightWakes: 3, minutesPerWake: 30, rockMinPerNight: 35, diapersPerDay: 9 } },
  { id: '3-6m', label: '3 a 6 meses', from: 90, to: 180, avg: { feedsPerDay: 7, nightWakes: 2, minutesPerWake: 25, rockMinPerNight: 25, diapersPerDay: 7 } },
  { id: '6-12m', label: '6 a 12 meses', from: 180, to: 365, avg: { feedsPerDay: 6, nightWakes: 1, minutesPerWake: 20, rockMinPerNight: 15, diapersPerDay: 6 } },
  { id: '1-2a', label: '1 a 2 anos', from: 365, to: 730, avg: { feedsPerDay: 4, nightWakes: 1, minutesPerWake: 15, rockMinPerNight: 10, diapersPerDay: 5 } },
  { id: '2-3a', label: '2 a 3 anos', from: 730, to: Infinity, avg: { feedsPerDay: 3, nightWakes: 1, minutesPerWake: 10, rockMinPerNight: 5, diapersPerDay: 4 } }
];
export const HABITS = ['feedsPerDay', 'nightWakes', 'minutesPerWake', 'rockMinPerNight', 'diapersPerDay'];

export const RATIO_MIN = 0.7, RATIO_MAX = 1.3;

// Typical ages (months) — approximate WHO/CDC medians. kid: asked from 1 year on.
export const MILESTONES = [
  { id: 'sorriso', label: 'Primeiro sorriso', avg: 1.5, from: 1 },
  { id: 'rolar', label: 'Rolou', avg: 5, from: 3 },
  { id: 'sentar', label: 'Sentou sozinho', avg: 6, from: 4 },
  { id: 'dente', label: 'Primeiro dente', avg: 6.5, from: 4 },
  { id: 'engatinhar', label: 'Engatinhou', avg: 8.5, from: 6 },
  { id: 'palavra', label: 'Primeira palavra', avg: 12, from: 8, kid: true },
  { id: 'passos', label: 'Primeiros passos', avg: 12, from: 9, kid: true },
  { id: 'correr', label: 'Correu', avg: 18, from: 12, kid: true },
  { id: 'frase', label: 'Primeira frase', avg: 24, from: 15, kid: true },
  { id: 'desfralde', label: 'Desfraldou', avg: 30, from: 18, kid: true },
  { id: 'escola', label: 'Primeiro dia na escola', avg: null, from: 6, kid: true }
];

// Month a milestone happened. 'x' = "happened, don't remember when": the typical age, capped at today.
// null when it did not happen (or 'x' with no typical age).
export function milestoneMonth(ms, id, ageMonths = Infinity) {
  const v = ms?.[id];
  if (v == null || v === '') return null;
  if (v === 'x') {
    const avg = MILESTONES.find(x => x.id === id)?.avg;
    return avg == null ? null : Math.min(avg, ageMonths);
  }
  return Number(v);
}

export const phaseOf = (days) => PHASES.find(p => days < p.to);

export function defaultsFor(days) {
  return { ...phaseOf(Math.max(0, days)).avg };
}

// Value of a habit during a phase: today's answer for the current phase,
// the parent's override for a past phase, else the average scaled by how
// today's answer compares to today's average.
export function phaseValue(input, key, phase) {
  const cur = phaseOf(Math.max(1, Math.round(input.days || 0)) - 1);
  const today = input[key] ?? cur.avg[key];
  if (phase.id === cur.id) return today;
  const o = input.phases?.[phase.id]?.[key];
  if (o != null) return o;
  // Clamped: one unusual answer today must not inflate (or erase) the whole past.
  const ratio = cur.avg[key] ? Math.min(RATIO_MAX, Math.max(RATIO_MIN, today / cur.avg[key])) : 1;
  return phase.avg[key] * ratio;
}

function mlPerDay(d, kg) {
  if (d < 7) return 60 + 70 * d;
  if (d < 180) return Math.min(150 * kg, 950);
  if (d < 365) return 700;
  return 450;
}

// Current age band: decides which questions are asked and which cards appear.
export const band = (days) => days < 365 ? 'bebe' : days < 730 ? '1-2a' : '2-3a';

// Toddlers in free play: ~2.400 steps and ~17 falls per hour (Adolph et al., 2012); ~3 h of play a day.
// Diapers: ~R$ 1,20 each (rough average of popular brands, 2026). One "shhh" every 2 s while rocking.
export const DIAPER_PRICE = 1.2, SHH_EVERY_S = 2;
const STREAMING_MONTH = 40;   // ~R$ 40 a month for one streaming plan

const STEPS_DAY = 7100, FALLS_DAY = 50, RAMP_START = 0.3, RAMP_DAYS = 60;

// Hours at the breast per day, by age (approx.: many long feeds early, fewer and shorter later).
const breastHoursDay = (d) => d < 90 ? 3 : d < 180 ? 2.5 : d < 365 ? 1.5 : 0.7;

export function computeMetrics(input) {
  const days = Math.max(1, Math.round(input.days || 0));
  const sex = sexKey(input.sex);
  const months = days / MONTH;
  const start = days > 365 ? days - 365 : 0;      // the retro covers the last 12 months
  const windowDays = days - start;
  const bnd = band(days);
  const birthKg = input.birthKg || medianKg(sex, 0);
  const birthCm = input.birthCm || medianCm(sex, 0);
  const nowKg = input.nowKg || birthKg * medianKg(sex, months) / medianKg(sex, 0);
  const nowCm = input.nowCm || birthCm * medianCm(sex, months) / medianCm(sex, 0);
  const ms = input.milestones || {};
  const pottyM = milestoneMonth(ms, 'desfralde', months), walkM = milestoneMonth(ms, 'passos', months);
  const pottyDay = pottyM != null ? pottyM * MONTH : Infinity;
  const walkDay = walkM != null ? walkM * MONTH : Infinity;
  const songFrom = Math.max(start, Math.round(6 * MONTH));   // songs only count from 6 months on
  const breast = bnd === 'bebe' ? ({ peito: 1, misto: .5 }[input.feeding] || 0)
    : bnd === '1-2a' && input.stillBreastfeeds ? 1 : 0;

  let milkMl = 0, heartbeats = 0, sleepHours = 0, kcal = 0, toddlerSteps = 0, falls = 0;
  const inp = { ...input, days };
  const byPhase = [];
  for (let d = start; d < days; d++) {
    const ph = phaseOf(d);
    let bp = byPhase[byPhase.length - 1];
    if (!bp || bp.id !== ph.id) {
      bp = { id: ph.id, label: ph.label, days: 0, feeds: 0, walkKm: 0, nightHours: 0, diapers: 0, v: {} };
      for (const k of HABITS) bp.v[k] = phaseValue(inp, k, ph);
      byPhase.push(bp);
    }
    bp.days++;
    bp.feeds += bp.v.feedsPerDay;
    bp.walkKm += bp.v.rockMinPerNight * 0.05;
    bp.nightHours += bp.v.nightWakes * bp.v.minutesPerWake / 60;
    if (d < pottyDay) bp.diapers += bp.v.diapersPerDay;
    const kg = birthKg + (nowKg - birthKg) * (d / days);
    milkMl += d < 365 ? mlPerDay(d, kg) : d < 730 ? (input.milkCups ?? 2) * 200 : 0;
    kcal += breast * (d < 180 ? 500 : d < 365 ? 400 : 250);
    heartbeats += (d < 30 ? 140 : d < 365 ? 125 : 110) * 1440;
    sleepHours += d < 90 ? 16 : d < 365 ? 14 : 12.5;
    if (d >= walkDay) {
      // New walkers start slow: ~30% on day one, full pace after 60 days. Falls halve after 2 years.
      const ramp = Math.min(1, RAMP_START + (1 - RAMP_START) * (d - walkDay) / RAMP_DAYS);
      toddlerSteps += STEPS_DAY * ramp;
      falls += FALLS_DAY * ramp * (d >= 730 ? 0.5 : 1);
    }
  }

  const sum = (k) => byPhase.reduce((t, p) => t + p[k], 0);
  const walkKm = sum('walkKm');
  const gainKgDay = (nowKg - birthKg) / days;
  const cmDay = (nowCm - birthCm) / days;
  const left = 18 * 365 - days;
  const wp = input.nowKg ? weightPercentile(sex, months, input.nowKg) : NaN;

  return {
    days, months, birthKg, birthCm, nowKg, nowCm, start, windowDays, band: bnd,
    milkL: milkMl / 1000,
    feeds: Math.round(sum('feeds')),
    walkKm,
    steps: Math.round(walkKm * 1000 / 0.6),
    rockHours: sum('walkKm') / 0.05 / 60,
    nightHours: sum('nightHours'),
    diapers: Math.round(sum('diapers')),
    byPhase,
    kcal,
    heartbeats,
    sleepHours,
    toddlerSteps: Math.round(toddlerSteps), falls: Math.round(falls),
    walkMonth: walkM, pottyMonth: pottyM,
    pottyTrained: pottyM != null && pottyDay <= days,
    diaperCost: Math.round(sum('diapers')) * DIAPER_PRICE,
    shhs: Math.round(sum('walkKm') / 0.05 * 60 / SHH_EVERY_S),
    songPlays: input.song ? (input.songPlaysPerDay || 0) * Math.max(0, days - songFrom) : 0,
    breastfedHours: bfHours(input.breastfedMonths),
    weightPct: Number.isFinite(wp) ? wp : null,
    gainGPerDay: gainKgDay * 1000,
    cmThisYear: nowCm - nowCm * medianCm(sex, start / MONTH) / medianCm(sex, months),
    proj18WeightKg: nowKg + gainKgDay * left,
    proj18HeightM: (nowCm + cmDay * left) / 100,
    bornSameDayBR: 6900,      // ~2,5 mi nascimentos/ano no Brasil (SINASC)
    bornSameDayWorld: 365000  // ~133 mi nascimentos/ano no mundo (ONU)
  };
}

function bfHours(months) {
  if (!(months > 0)) return 0;
  let h = 0;
  for (let d = 0; d < Math.round(months * MONTH); d++) h += breastHoursDay(d);
  return h;
}

const fmtN = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

const ROUTES = [
  [21.1, 'uma meia maratona'], [42.2, 'uma maratona inteira'], [58, 'de São Paulo a Jundiaí'],
  [95, 'de São Paulo a Campinas'], [200, 'de São Paulo a Santos, ida e volta duas vezes'], [408, 'de São Paulo a Curitiba'],
  [586, 'de São Paulo a Belo Horizonte'], [1015, 'de São Paulo a Brasília'], [1960, 'de São Paulo a Salvador']
];

export function pickComparison(kind, v) {
  switch (kind) {
    case 'milk':
      return v < 60 ? { n: v / 0.35, label: 'latinhas de refrigerante' }
        : v < 600 ? { n: v / 20, label: 'galões de água de 20 litros' }
        : { n: v / 150, label: 'banheiras cheias' };
    case 'walk': {
      if (v < 15) return { n: v / 0.4, label: 'voltas numa pista de atletismo' };
      const r = ROUTES.reduce((a, b) => Math.abs(Math.log(v / b[0])) < Math.abs(Math.log(v / a[0])) ? b : a);
      return { n: v / r[0], label: r[1] };
    }
    case 'hours': {
      // Under ~11 h: 9 pm soap opera chapters (~45 min). Then football matches (90 min), 38 a season.
      if (v < 11) { const n = Math.max(1, Math.round(v / 0.75)); return { n, label: 'capítulos da novela das 9', text: `${fmtN(n)} ${n === 1 ? 'capítulo' : 'capítulos'} da novela das 9` }; }
      const games = v / 1.5, seasons = games / 38;
      if (games < 30) return { n: games, label: 'jogos de futebol', text: `${fmtN(Math.round(games))} jogos de futebol` };
      if (games < 38) return { n: games, label: 'jogos de futebol', text: 'quase o Brasileirão inteiro do seu time' };
      if (seasons < 1.3) return { n: seasons, label: 'Brasileirão', text: 'o Brasileirão inteiro do seu time' };
      if (seasons < 1.75) return { n: seasons, label: 'Brasileirão', text: 'um Brasileirão e meio do seu time' };
      const n = Math.round(seasons);
      return { n, label: 'Brasileirões', text: `uns ${fmtN(n)} Brasileirões inteiros do seu time` };
    }
    case 'diapers': {
      // ~2 cm per diaper stacked; ~3 m per building floor.
      const m = v * 0.02;
      const label = m >= 9 ? `da altura de um prédio de ${Math.round(m / 3)} andares`
        : m > 5.5 ? 'mais alto que uma girafa'
        : m > 4.4 ? 'mais alto que um ônibus de dois andares'
        : m > 3.05 ? 'mais alto que uma cesta de basquete'
        : m > 2.1 ? 'mais alto que um jogador de basquete'
        : m >= 1.5 ? 'mais ou menos da sua altura'
        : m >= 1 ? 'mais alto que o sofá da sala'
        : m >= 0.6 ? 'da altura do sofá da sala'
        : 'da altura de um banquinho';
      return { n: m, label, meters: m, kg: v * 0.15 };
    }
    case 'money': {
      const months = v / STREAMING_MONTH;
      return months < 24 ? { n: Math.max(1, Math.round(months)), label: 'meses de streaming', unit: 'mês' }
        : { n: Math.round(months / 12), label: 'anos de streaming', unit: 'ano' };
    }
    case 'kcal':
      return { n: v / 2600, label: 'maratonas corridas', brigadeiros: v / 100 };
    default:
      return { n: v, label: '' };
  }
}
