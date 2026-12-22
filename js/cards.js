import { SITE } from './caderneta.js';
import { pickComparison } from './metrics.js';

// Palette: 6 warm "nursery pop" colors (creme, manteiga, céu, lilás, coral, noite), each reused across cards.
const C = { cream: '#FFF4E4', butter: '#FFD86B', sky: '#9FD8F5', lilac: '#C9B6FF', coral: '#F07A5A', night: '#1E1A4D' };
const CORAL_DEEP = '#D9503A';           // coral for stickers on light cards (white text 4:1)
const INK = { cream: '#2B1D3A', butter: '#2B1D3A', sky: '#12304A', lilac: '#22133F', coral: '#2A0F08', night: '#FFF4E4' };
const t = (bg, accent) => ({ bg: C[bg], ink: INK[bg], accent });
export const PALETTE = { ...C, coralDeep: CORAL_DEEP };
export const THEMES = {
  age:    t('butter', CORAL_DEEP),
  walk:   t('lilac',  CORAL_DEEP),
  bed:    t('lilac',  CORAL_DEEP),
  milk:   t('sky',    C.cream),
  night:  t('night',  C.butter),
  heart:  t('cream',  CORAL_DEEP),
  diaper: t('coral',  C.cream),
  kcal:   t('butter', CORAL_DEEP),
  sleep:  t('lilac',  C.cream),
  growth: t('sky',    C.butter),
  born:   t('coral',  C.butter),
  firsts: t('coral',  C.cream),
  evo:    t('night',  C.butter),
  toddle: t('lilac',  CORAL_DEEP),
  music:  t('coral',  C.cream),
  vocab:  t('sky',    CORAL_DEEP),
  quote:  t('cream',  CORAL_DEEP),
};

const MONTH = 30.4375;
// '03:47' → '3h47', '03:00' → '3h'
const parseHM = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? [+m[1], +m[2]] : null; };
export const spokenTime = (hm) => { const p = parseHM(hm); return p ? `${p[0]}h${p[1] ? String(p[1]).padStart(2, '0') : ''}` : ''; };
const nf = (n, d = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const fmt = (n, d = 0) => nf(n, d);
export function compact(n) {
  if (n >= 1e6) return nf(n / 1e6, 1) + ' mi';
  if (n >= 1e4) return nf(Math.round(n / 100) * 100);
  return nf(n);
}
const times = (n) => n >= 1.5 ? `${nf(n, n < 10 ? 1 : 0)}x ` : '';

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

// Median expressive vocabulary by age in months (approx., MacArthur-Bates CDI)
const VOCAB = [[12, 5], [16, 50], [18, 90], [24, 300], [30, 500], [36, 900]];
function vocabMedian(months) {
  let i = 0;
  while (i < VOCAB.length - 2 && VOCAB[i + 1][0] < months) i++;
  const [a, b] = [VOCAB[i], VOCAB[i + 1]];
  const k = Math.max(0, Math.min(1, (months - a[0]) / (b[0] - a[0])));
  return Math.round((a[1] + (b[1] - a[1]) * k) / 10) * 10;
}

export function ageText(days) {
  if (days < 365) return days < 60 ? `${days} dias` : `${Math.floor(days / MONTH)} meses`;
  const y = Math.floor(days / 365), mo = Math.floor((days - y * 365) / MONTH);
  return `${y} ${y === 1 ? 'ano' : 'anos'}${mo ? ` e ${mo} ${mo === 1 ? 'mês' : 'meses'}` : ''}`;
}

export function periodTitle(days, year = new Date().getFullYear()) {
  if (days < 45) return 'O primeiro mês';
  if (days < 100) return `Os primeiros ${days} dias`;
  if (days < 365) return `Os primeiros ${Math.floor(days / MONTH)} meses`;
  return `Retro ${year}`;
}

export function headline(m, input) {
  const name = input.name || (m.band === 'bebe' ? 'bebê' : 'pequeno');
  const de = `d${input.sex === 'f' ? 'a' : 'o'}`;
  const year = input.year || new Date().getFullYear();
  return m.days < 365 ? `${periodTitle(m.days)} ${de} ${name}` : `O ${year} ${de} ${name}`;
}

export function buildCards(m, input) {
  const name = input.name || (m.band === 'bebe' ? 'Seu bebê' : 'Seu pequeno');
  const f = input.sex === 'f';
  const ele = f ? 'ela' : 'ele';
  const o = f ? 'a' : 'o';
  const baby = m.band === 'bebe';
  const year = input.year || new Date().getFullYear();
  const ms = input.milestones || {};
  const cards = [];
  const add = (id, c) => cards.push({ id, theme: THEMES[id] || THEMES.age, ...c });

  // ---- Age
  if (baby) {
    add('age', {
      kicker: `${name} completou`, big: nf(m.days), unit: 'dias de vida',
      shock: `São ${nf(m.days * 24)} horas. Ou ${nf(m.days * 1440)} minutos.`,
      conn: 'Parece que foi ontem. E também parece que faz três anos.', icon: 'star'
    });
  } else {
    const y = Math.floor(m.days / 365);
    add('age', {
      kicker: `Em ${year}, ${name} fez`, big: `${y} ${y === 1 ? 'ano' : 'anos'}`, unit: `hoje, ${ageText(m.days)}`,
      shock: `Foram 365 dias, ${nf(8760)} horas e ${nf(525600)} minutos de novidade.`,
      conn: 'Vocês piscaram e passou.', icon: 'star'
    });
  }

  // Baby's first page is the hospital band.
  if (baby) {
    const [yy, mo, dd] = (input.birth || '').split('-');
    const birthShort = dd ? `${dd}/${mo}` : '';
    cards[0].obj = {
      kind: 'pulseira', sex: input.sex, birthDate: dd ? `${dd}/${mo}/${yy}` : '', birthShort,
      birthTime: input.birthTime || '', birthTimeSpoken: spokenTime(input.birthTime),
      weight: input.birthKg ? `${nf(Math.round(input.birthKg * 1000))} g` : '', length: input.birthCm ? `${nf(input.birthCm, 1)} cm` : ''
    };
  }

  // ---- Toddler-only cards first: they are the year's story
  if (!baby && m.toddlerSteps > 0) {
    const since = ms.passos * MONTH >= m.start;
    add('toddle', {
      kicker: since ? `Desde os primeiros passos, ${name} deu` : `Em ${year}, ${name} deu`, big: compact(m.toddlerSteps), unit: 'passos',
      shock: `E levou uns ${compact(m.falls)} tombos. Crianças pequenas caem umas 17 vezes por hora de brincadeira.`,
      conn: 'Levantou de todos. Vocês correram pra todos.', icon: 'steps'
    });
  }

  if (!baby && m.songPlays > 0) {
    const hours = m.songPlays * 2.5 / 60;
    add('music', {
      kicker: 'A música mais pedida do ano', big: `${nf(m.songPlays)}x`, unit: `“${input.song}”`,
      shock: `Uns ${nf(hours)} h da mesma música. Dava pra ir de São Paulo a Lisboa ${nf(hours / 10)} vezes ouvindo sem parar.`,
      conn: 'Você sabe a letra de cor. Contra a sua vontade.', icon: 'note'
    });
  }

  if (!baby && input.quote) {
    add('quote', {
      kicker: 'A frase do ano', big: '“', unit: '', quote: true,
      shock: input.quote,
      conn: `${name}, ${ageText(m.days)}`, icon: 'chat'
    });
  }

  if (!baby && input.words > 0) {
    const med = vocabMedian(m.months);
    add('vocab', {
      kicker: `${name} já fala`, big: `~${nf(input.words)}`, unit: 'palavras',
      shock: input.words >= med ? `A média pra idade é de umas ${nf(med)}.` : 'E aprende palavra nova toda semana.',
      conn: 'A favorita? Provavelmente “não”.', icon: 'chat'
    });
  }

  // ---- Firsts: babies show all; kids only what happened this year
  const done = MILESTONES.filter(x => ms[x.id] != null && (baby || ms[x.id] * MONTH >= m.start - 1));
  if (done.length) {
    const early = done.filter(x => x.avg && ms[x.id] < x.avg);
    add('firsts', {
      kicker: baby ? 'Primeiras vezes' : `Primeiras vezes de ${year}`, big: nf(done.length), unit: done.length === 1 ? 'marco conquistado' : 'marcos conquistados',
      shock: done.slice(-4).map(x => `${x.label}: ${nf(ms[x.id], 1)} ${ms[x.id] < 2 ? 'mês' : 'meses'}${x.avg && ms[x.id] < x.avg ? ' (antes da média!)' : ''}`).join('\n'),
      conn: early.length ? `${early.length === 1 ? 'Um deles' : early.length + ' deles'} antes da maioria das crianças.` : `Cada um no tempo d${o} ${name}. E vocês viram todos.`,
      icon: 'flag'
    });
  }

  // ---- Nights and bedtime
  if (m.nightHours >= 1) {
    const h = pickComparison('hours', m.nightHours);
    add('night', {
      kicker: baby ? 'Horas acordados de madrugada' : `Em ${year}, acordados de madrugada`, big: `${nf(m.nightHours)} h`, unit: 'entre meia-noite e o sol nascer',
      shock: `Dava pra assistir ${nf(h.n, h.n < 10 ? 1 : 0)} ${h.label}.`,
      conn: 'Vocês não viram nenhuma.', icon: 'moon'
    });
  }

  if (m.band === '2-3a') {
    if (m.rockHours >= 1) add('bed', {
      kicker: `Em ${year}, pra ${ele} dormir`, big: `${nf(m.rockHours)} h`, unit: 'de colo, história e cantoria',
      shock: `São ${nf(m.rockHours / 24, 1)} dias inteiros só fazendo dormir.`,
      conn: 'E sempre pediu “só mais uma”.', icon: 'moon'
    });
  } else if (m.walkKm >= 1) {
    const w = pickComparison('walk', m.walkKm);
    add('walk', {
      kicker: baby ? `Pra ${ele} dormir, vocês andaram` : `Em ${year}, pra ${ele} dormir, vocês andaram`, big: `${nf(m.walkKm, m.walkKm < 10 ? 1 : 0)} km`, unit: `uns ${compact(m.steps)} passos`,
      shock: (w.label.startsWith('voltas') ? `Dá ${nf(w.n)} ${w.label}.` : w.n < .95 ? `Quase como ir ${w.label}.` : w.n <= 1.15 ? `É como ir ${w.label}.` : `É como ir ${times(w.n)}${w.label}.`)
        + (baby && m.byPhase.length > 1 && m.byPhase[0].walkKm >= 1 ? ` Só nos 3 primeiros meses, foram ${nf(m.byPhase[0].walkKm)} km.` : ''),
      conn: 'Sem sair do corredor.', icon: 'steps'
    });
  }

  if (baby && m.byPhase.length > 1) {
    const first = m.byPhase[0], last = m.byPhase[m.byPhase.length - 1];
    const EVO = {
      nightWakes: { kicker: 'As noites, antes e agora', unit: 'despertares por noite', icon: 'moon',
        shock: `Só nos 3 primeiros meses, foram ${nf(first.nightHours)} h acordados de madrugada.` },
      rockMinPerNight: { kicker: 'O ninar, antes e agora', unit: 'minutos andando pra dormir', icon: 'steps',
        shock: `Só nos 3 primeiros meses, foram ${nf(first.walkKm)} km de corredor.` },
      feedsPerDay: { kicker: 'As mamadas, antes e agora', unit: 'mamadas por dia', icon: 'bottle',
        shock: `Só nos 3 primeiros meses, foram umas ${nf(first.feeds)} mamadas.` }
    };
    const best = Object.keys(EVO)
      .map(k => ({ k, a: first.v[k], b: last.v[k] }))
      .filter(x => Math.round(x.a) > Math.round(x.b))
      .sort((x, y) => (y.a - y.b) / y.a - (x.a - x.b) / x.a)[0];
    if (best) {
      const e = EVO[best.k];
      add('evo', {
        kicker: e.kicker, big: `${nf(best.a)} → ${nf(best.b)}`, unit: `${e.unit}, do nascimento até hoje`,
        shock: e.shock, conn: 'Vocês sobreviveram à pior parte.', icon: e.icon
      });
    }
  }

  // ---- Milk and breastfeeding (never for 2–3 years)
  if (m.band !== '2-3a' && m.milkL >= 1) {
    const mk = pickComparison('milk', m.milkL);
    add('milk', baby ? {
      kicker: `${name} já tomou`, big: `${nf(m.milkL, m.milkL < 100 ? 1 : 0)} L`, unit: 'de leite',
      shock: `Dá ${nf(mk.n)} ${mk.label}, em umas ${nf(m.feeds)} mamadas.`,
      conn: input.feeding === 'formula' ? 'Cada mamadeira preparada meio dormindo.' : 'Delivery 24 horas, sem taxa de entrega.',
      icon: 'bottle'
    } : {
      kicker: `Em ${year}, ${name} tomou`, big: `${nf(m.milkL)} L`, unit: 'de leite',
      shock: `Dá ${nf(mk.n)} ${mk.label}.`,
      conn: 'E sempre pede mais um antes de dormir.', icon: 'bottle'
    });
  }

  if (m.kcal > 0) {
    const k = pickComparison('kcal', m.kcal);
    add('kcal', {
      kicker: baby ? 'A mãe gastou amamentando' : `Em ${year}, a mãe gastou amamentando`, big: compact(m.kcal), unit: 'calorias',
      shock: `O mesmo que correr ${nf(k.n, 1)} maratonas. Ou ${nf(k.brigadeiros)} brigadeiros.`,
      conn: 'Sem medalha na chegada. Por enquanto.', icon: 'drop'
    });
  }

  if (m.diapers > 0) {
    const d = pickComparison('diapers', m.diapers);
    add('diaper', {
      kicker: baby ? 'Fraldas trocadas' : `Fraldas trocadas em ${year}`, big: compact(m.diapers), unit: 'fraldas',
      shock: `Empilhadas, dariam ${nf(d.meters, 1)} m: ${d.label}. E ${nf(d.kg)} kg de lixo.`,
      conn: baby ? 'Metade delas logo depois de trocar a anterior.' : 'A contagem regressiva pro desfralde já começou.', icon: 'diaper'
    });
  }

  add('sleep', {
    kicker: baby ? `${name} dormiu` : `Em ${year}, ${name} dormiu`, big: `${compact(m.sleepHours)} h`, unit: `${nf(m.sleepHours / 24, 0)} dias inteiros, somando`,
    shock: `Quase ${Math.round(m.sleepHours / m.windowDays)} horas por dia. Mais que um gato.`,
    conn: 'Nunca nas horas que vocês queriam.', icon: 'zz'
  });

  const bpm = m.days < 30 ? 140 : m.days < 365 ? 125 : 110;
  add('heart', {
    kicker: baby ? `O coração d${o} ${name} já bateu` : `Em ${year}, o coração d${o} ${name} bateu`, big: compact(m.heartbeats), unit: 'vezes',
    shock: `Cerca de ${bpm} batidas por minuto, ${bpm / 70 >= 1.8 ? 'quase o dobro do seu' : `uns ${Math.round((bpm / 70 - 1) * 100)}% mais rápido que o seu`}.`,
    conn: 'Algumas delas no seu peito, às 4 da manhã.', icon: 'heart'
  });

  const tall = m.proj18HeightM;
  const tallCmp = tall > 5.5 ? 'mais alto que uma girafa' : tall > 3 ? 'mais alto que um ônibus de dois andares' : 'mais alto que uma porta';
  const proj = `Nesse ritmo, aos 18 anos teria ${nf(tall, 1)} m: ${tallCmp}.`;
  if (m.weightPct !== null && m.weightPct >= 15) {
    add('growth', {
      kicker: `No peso, ${name} passou`, big: `${m.weightPct}%`, unit: baby ? 'dos bebês da mesma idade' : 'das crianças da mesma idade',
      shock: baby ? `Pela curva de crescimento da OMS. Ganha uns ${nf(Math.max(0, m.gainGPerDay))} g por dia.` : 'Pela curva de crescimento da OMS.',
      conn: proj, icon: 'ruler'
    });
  } else if (baby) {
    add('growth', {
      kicker: `${name} cresce`, big: `+${nf(Math.max(0, m.gainGPerDay))} g`, unit: 'por dia, em média',
      shock: `Uns ${nf(Math.max(0, m.nowCm - (input.birthCm || 50)), 1)} cm a mais desde que nasceu.`,
      conn: proj, icon: 'ruler'
    });
  } else {
    add('growth', {
      kicker: `Em ${year}, ${name} cresceu`, big: `+${nf(Math.max(0, m.cmThisYear))} cm`, unit: input.nowCm ? 'em um ano' : 'em um ano, pela média da idade',
      shock: 'Mais que um palmo. As roupas de janeiro que o digam.',
      conn: proj, icon: 'ruler'
    });
  }

  if (baby) {
    add('born', {
      kicker: `No dia em que ${name} nasceu`, big: `~${nf(m.bornSameDayBR)}`, unit: 'bebês nasceram no Brasil',
      shock: `E cerca de ${nf(m.bornSameDayWorld)} no mundo todo.`,
      conn: `Mas só um deles é ${f ? 'a' : 'o'} ${name}.`, icon: 'star'
    });
  }

  for (const c of cards) {
    c.cad = { headerText: `Caderneta d${o} ${input.name || (baby ? 'bebê' : 'pequeno')}`, sign: input.name || '' };
    if (c.id === 'milk') c.obj = { kind: 'mamadeira', milkL: m.milkL, milkBig: c.big, milkShock: c.shock };
    if (c.id === 'night') {
      const hm = parseHM(input.wakeTime);
      c.obj = { kind: 'baba', nightBig: c.big, nightShock: c.shock, nightKicker: c.kicker, room: `Quarto d${o} ${input.name || (baby ? 'bebê' : 'pequeno')}`,
        clockMins: hm ? hm[0] * 60 + hm[1] : 180, clockSpoken: spokenTime(input.wakeTime) };
    }
  }
  return cards;
}

// Top figures for the summary card and the caption, in order of punch.
export function topStats(m, cards) {
  const has = (id) => cards.find(c => c.id === id);
  const all = [
    has('toddle') && { id: 'toddle', big: compact(m.toddlerSteps), label: 'passos dados' },
    has('music') && { id: 'music', big: `${nf(m.songPlays)}x`, label: 'a mesma música' },
    has('milk') && { id: 'milk', big: `${nf(m.milkL, m.milkL < 100 ? 1 : 0)} L`, label: 'de leite' },
    has('walk') && { id: 'walk', big: `${nf(m.walkKm)} km`, label: 'andados ninando' },
    has('bed') && { id: 'bed', big: `${nf(m.rockHours)} h`, label: 'fazendo dormir' },
    has('night') && { id: 'night', big: `${nf(m.nightHours)} h`, label: 'acordados de madrugada' },
    has('diaper') && { id: 'diaper', big: compact(m.diapers), label: 'fraldas trocadas' }
  ].filter(Boolean);
  return all.map(s => ({ ...s, theme: THEMES[s.id] }));
}

export function caption(m, input) {
  const parts = topStats(m, buildCards(m, input)).slice(0, 3).map(s => `${s.big} ${s.label}`);
  return `${headline(m, input)}: ${parts.join(', ')}. E faria tudo de novo. #retrinho\nFaça a do seu filho: https://${SITE}`;
}
