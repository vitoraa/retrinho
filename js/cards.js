import { SITE } from './caderneta.js?v=17';
import { pickComparison, MILESTONES, milestoneMonth, DIAPER_PRICE } from './metrics.js?v=17';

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
  preemie:    t('cream',  CORAL_DEEP),
  firstword:  t('butter', CORAL_DEEP),
  breastfeed: t('sky',    C.cream),
  hit:        t('butter', CORAL_DEEP),
  diapercost: t('cream',  CORAL_DEEP),
  cta:        t('night',  C.butter),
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

// Milestones live in metrics.js (the calculations need them too); re-exported for the UI.
export { MILESTONES };

// 'solo' → singular, 'familia' → the whole family, anything else → the couple ("vocês").
export const byCaregiver = (cg) => (casal, solo, familia = casal) => cg === 'solo' ? solo : cg === 'familia' ? familia : casal;

// Milestone age in words: weeks under 2 months, months after.
export function monthText(v) {
  if (v < 2) { const w = Math.max(1, Math.round(v * 4.345)); return `${w} ${w === 1 ? 'semana' : 'semanas'}`; }
  return `${nf(v, 1)} meses`;
}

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

// Grammar by sex: 'f' | 'm' | 'n' (prefer not to say: no article, no pronoun — use the name).
export const grammar = (sex) => sex === 'f' ? { de: 'da', o: 'a', ele: 'ela' }
  : sex === 'm' ? { de: 'do', o: 'o', ele: 'ele' }
  : { de: 'de', o: '', ele: null };

// How the child is called mid-sentence. With a name: "do Theo" / "da Bia" / "de Lia".
// Without a name: a generic noun that carries its own article.
function who(input, baby) {
  const g = grammar(input.sex);
  const name = input.name || '';
  const generic = baby ? 'o bebê' : g.o === 'a' ? 'a pequena' : g.o === 'o' ? 'o pequeno' : 'a criança';
  const plain = name || generic.replace(/^(o|a) /, '');                 // "Theo" / "bebê"
  const of = name ? `${g.de} ${name}` : generic.replace(/^o /, 'do ').replace(/^a /, 'da ');   // "do Theo" / "do bebê"
  const subj = g.ele || name || generic;                                 // "ele" / "Lia" / "o bebê"
  const pra = subj.startsWith('o ') ? `pro ${subj.slice(2)}` : subj.startsWith('a ') ? `pra ${subj.slice(2)}` : `pra ${subj}`;
  return { g, plain, of, subj, pra };
}

export function headline(m, input) {
  const w = who(input, m.band === 'bebe');
  const year = input.year || new Date().getFullYear();
  return m.days < 365 ? `${periodTitle(m.days)} ${w.of}` : `O ${year} ${w.of}`;
}

// Absurd 18-year projections, one per metric (weight joke for weight, height joke for height).
const heavyCmp = (kg) => kg >= 1000 ? 'Mais que um carro' : kg >= 400 ? 'Mais que um piano'
  : kg >= 200 ? 'Mais que um leão' : kg >= 100 ? 'Um panda gigante' : 'Um adulto';
const tallCmp = (m) => m > 5.5 ? 'Mais alto que uma girafa' : m > 4.4 ? 'Mais alto que um ônibus' : m > 3.05 ? 'Passa a cesta de basquete' : 'Mais alto que uma porta';

// Breast milk compared to things that are not bottles or soda cans.
function breastMilkCmp(v) {
  if (v < 20) return { n: v / 0.19, text: (n) => `Dá uns ${nf(n)} copos americanos` };
  if (v < 300) return { n: v / 20, text: (n) => `Dá ${nf(n, n < 10 ? 1 : 0)} banheirinhas de bebê` };
  return { n: v / 150, text: (n) => `Dá ${nf(n, n < 10 ? 1 : 0)} banheiras de adulto` };
}

// Money rounded the way people say it: "uns R$ 380", "uns R$ 2.450", "uns R$ 12.800".
export function roundMoney(v) {
  const step = v < 1000 ? 10 : v < 10000 ? 50 : 100;
  return Math.max(step, Math.round(v / step) * step);
}

// Milestone labels that agree with the child ("Sentou sozinho/sozinha/sem apoio").
export const msLabel = (x, sex) => x.id === 'sentar' ? (sex === 'f' ? 'Sentou sozinha' : sex === 'm' ? 'Sentou sozinho' : 'Sentou sem apoio') : x.label;

// Voice: 'marca' = the typed brand voice; 'bebe' = the handwritten line (conn) is the child talking,
// signed with cad.sign (the child's name).
export function buildCards(m, input) {
  const baby = m.band === 'bebe';
  const w = who(input, baby);
  const name = input.name || (baby ? 'Seu bebê' : w.g.o === 'a' ? 'Sua pequena' : w.g.o === 'o' ? 'Seu pequeno' : 'A criança');
  const sex = input.sex;
  const year = input.year || new Date().getFullYear();
  const ms = input.milestones || {};
  const V = byCaregiver(input.caregiver);
  const sleepsWell = input.nightWakes === 0;
  const feeding = input.feeding || 'formula';
  const kg = (x) => `${nf(x, 1)} kg`;
  const cards = [];
  const add = (id, c) => cards.push({ id, theme: THEMES[id] || THEMES.age, voice: 'marca', ...c });

  // ---- Age
  if (baby) {
    add('age', {
      kicker: `${name} completou`, big: nf(m.days), unit: 'dias de vida',
      shock: `São ${nf(m.days * 24)} horas. Ou ${nf(m.days * 1440)} minutos.`,
      conn: 'Parece que foi ontem. E que faz três anos.', icon: 'star'
    });
  } else {
    const y = Math.floor(m.days / 365);
    add('age', {
      kicker: `Em ${year}, ${name} fez`, big: `${y} ${y === 1 ? 'ano' : 'anos'}`, unit: `hoje, ${ageText(m.days)}`,
      shock: y === 1 ? `A primeira vela no bolo. ${nf(m.days)} dias de primeiras vezes.`
        : `${y} velas no bolo. ${nf(m.days)} dias de “de novo!”.`,
      conn: V('Vocês piscaram e passou.', 'Você piscou e passou.', 'A família piscou e passou.'), icon: 'star'
    });
  }

  // Baby's first page is the hospital band. The birth year only with showFullDate (public posts hide it).
  if (baby) {
    const [yy, mo, dd] = (input.birth || '').split('-');
    const birthShort = dd ? `${dd}/${mo}` : '';
    cards[0].obj = {
      kind: 'pulseira', sex: input.sex, birthDate: dd ? (input.showFullDate ? `${dd}/${mo}/${yy}` : birthShort) : '', birthShort,
      birthTime: input.birthTime || '', birthTimeSpoken: spokenTime(input.birthTime),
      weight: input.birthKg ? `${nf(Math.round(input.birthKg * 1000))} g` : '—', length: input.birthCm ? `${nf(input.birthCm, 1)} cm` : '—'
    };
  }

  // ---- Born early: right after the opening card
  const gw = Math.round(input.gestWeeks || 0);
  if (gw > 0 && gw < 37) {
    const early = 40 - gw, ratio = input.nowKg && input.birthKg ? input.nowKg / input.birthKg : 0;
    const birthPart = input.birthKg ? `Nasceu com ${gw} semanas e ${nf(Math.round(input.birthKg * 1000))} g.` : `Nasceu com ${gw} semanas.`;
    const nowPart = ratio >= 1.5 ? ` Hoje: ${nf(ratio, 1)}x esse peso.` : '';
    add('preemie', {
      kicker: `${name} chegou`, big: `${early} ${early === 1 ? 'semana' : 'semanas'}`, unit: 'antes da hora',
      shock: birthPart + nowPart,
      conn: `Tinha pressa de conhecer ${V('vocês', 'você', 'a família toda')}.`, voice: 'bebe', icon: 'star'
    });
  }

  // ---- Toddler-only cards first: they are the year's story
  if (!baby && m.toddlerSteps > 0) {
    const since = m.walkMonth * MONTH >= m.start;
    add('toddle', {
      kicker: since ? `Desde os primeiros passos, ${name} deu` : `Em ${year}, ${name} deu`, big: compact(m.toddlerSteps), unit: 'passos',
      shock: `E levou uns ${compact(m.falls)} tombos.`,
      conn: `Levantei de todos. ${V('Vocês correram', 'Você correu', 'A família toda correu')} pra todos.`, voice: 'bebe', icon: 'steps'
    });
  }

  if (!baby && m.songPlays > 0) {
    const hours = m.songPlays * 2.5 / 60;
    const flights = Math.round(hours / 10);
    add('music', {
      kicker: 'A música mais pedida do ano', big: `${nf(m.songPlays)}x`, unit: `“${input.song}”`,
      shock: flights >= 1 ? `Umas ${nf(hours)} h repetindo. Dá ${nf(flights)} ${flights === 1 ? 'voo' : 'voos'} pra Lisboa.` : `Umas ${nf(hours)} h repetindo.`,
      conn: V('Vocês sabem de cor. Contra a vontade.', 'Você sabe de cor. Contra a vontade.', 'A família toda sabe de cor. Contra a vontade.'),
      icon: 'note'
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
      conn: 'A minha favorita? “Não”.', voice: 'bebe', icon: 'chat'
    });
  }

  // ---- Firsts: babies show all; kids only what happened this year. 'x' = happened, month unknown.
  const word = (input.firstWord || '').trim();
  const msM = (x) => milestoneMonth(ms, x.id, m.months);
  const done = MILESTONES.filter(x => ms[x.id] != null && ms[x.id] !== ''
    && (baby || (msM(x) == null ? ms[x.id] === 'x' : msM(x) * MONTH >= m.start - 1)));
  if (done.length) {
    const known = (x) => ms[x.id] !== 'x';
    const isEarly = (x) => known(x) && x.avg && ms[x.id] < x.avg;
    const label = (x) => msLabel(x, sex) + (x.id === 'palavra' && word ? ` (“${word}”)` : '');
    const early = done.filter(isEarly);
    if (done.length === 1) {
      const x = done[0];
      add('firsts', {
        kicker: baby ? `A grande estreia ${w.of}` : `A grande estreia de ${year}`, big: label(x),
        unit: known(x) ? `com ${monthText(ms[x.id])}` : 'a data ninguém lembra, a cena todo mundo lembra',
        shock: isEarly(x) ? 'Antes da média, inclusive.' : 'A primeira de muitas conquistas.',
        conn: V('E vocês viram.', 'E você viu.', 'E a família toda viu.'), icon: 'flag'
      });
    } else {
      add('firsts', {
        kicker: baby ? 'Primeiras vezes' : `Primeiras vezes de ${year}`, big: nf(done.length), unit: 'marcos conquistados',
        shock: done.slice(-4).map(x => known(x) ? `${label(x)}: ${monthText(ms[x.id])}${isEarly(x) ? ' (antes da média!)' : ''}` : label(x)).join('\n'),
        conn: early.length ? `${early.length === 1 ? 'Um deles' : early.length + ' deles'} antes da maioria das crianças.`
          : `Cada um no meu tempo. ${V('E vocês viram todos.', 'E você viu todos.', 'E a família toda viu.')}`,
        voice: early.length ? 'marca' : 'bebe', icon: 'flag'
      });
    }
  }

  if (word) {
    const wm = milestoneMonth(ms, 'palavra', m.months);
    const lw = word.toLowerCase();
    add('firstword', {
      kicker: 'A primeira palavra', big: `“${word}”`, unit: ms.palavra != null && ms.palavra !== 'x' && wm != null ? `com ${monthText(wm)}` : 'e ninguém esquece',
      shock: `De todas as palavras, ${w.subj} escolheu essa.`,
      conn: /^(papai|papa|pai)$/.test(lw) ? 'Ponto pro papai. Vai lembrar disso pra sempre.'
        : /^(mamãe|mamae|mama|mamã|mãe|mae)$/.test(lw) ? 'Ponto pra mamãe. Vai lembrar disso pra sempre.'
        : 'Ninguém apostou nessa. Todo mundo lembra.',
      icon: 'chat'
    });
  }

  // ---- Nights and bedtime
  if (m.nightHours >= 1) {
    const h = pickComparison('hours', m.nightHours);
    const awake = V('acordados', 'em claro', 'em claro');
    add('night', {
      kicker: baby ? `Horas ${awake} de madrugada` : `Em ${year}, ${awake} de madrugada`, big: `${nf(m.nightHours)} h`, unit: 'até o sol nascer',
      shock: `Dava pra ver ${h.text}.`,
      conn: sleepsWell ? 'Hoje durmo a noite toda. De nada.' : V('Vocês não viram nenhum.', 'Você não viu nenhum.', 'Ninguém aí viu nenhum.'),
      voice: sleepsWell ? 'bebe' : 'marca', statLabel: `${awake} de madrugada`, icon: 'moon'
    });
  }

  if (m.band === '2-3a') {
    if (m.rockHours >= 1) add('bed', {
      kicker: `Em ${year}, ${w.pra} dormir`, big: `${nf(m.rockHours)} h`, unit: 'de colo, história e cantoria',
      shock: `São ${nf(m.rockHours / 24, 1)} dias inteiros só fazendo dormir.`,
      conn: 'Cada minuto valeu. Bom, quase todos.', icon: 'moon'
    });
  } else if (m.walkKm >= 1) {
    const wc = pickComparison('walk', m.walkKm);
    const walked = V('vocês andaram', 'você andou', 'a família andou');
    const P = w.pra[0].toUpperCase() + w.pra.slice(1);
    add('walk', {
      kicker: baby ? `${P} dormir, ${walked}` : `Em ${year}, ${w.pra} dormir, ${walked}`, big: `${nf(m.walkKm, m.walkKm < 10 ? 1 : 0)} km`, unit: `uns ${compact(m.steps)} passos`,
      shock: wc.label.startsWith('voltas') ? `Dá ${nf(wc.n)} ${wc.label}.` : wc.n < .95 ? `Quase como ir ${wc.label}.` : wc.n <= 1.15 ? `É como ir ${wc.label}.` : `É como ir ${times(wc.n)}${wc.label}.`,
      conn: 'Sem sair do corredor.', icon: 'steps'
    });
  }

  // Spotify-style parody: one "shhh" every 2 s of rocking.
  if (m.shhs >= 100) {
    const artist = V('VOCÊS', 'VOCÊ', 'A FAMÍLIA');
    add('hit', {
      kicker: `Artista mais tocado: ${artist}`, big: '“Shhhh”', unit: m.days < 45 ? 'Hit do mês' : 'Hit do ano',
      shock: `Tocado ${compact(m.shhs)} vezes. Um a cada 2 segundos de colo.`,
      conn: 'Toca de novo?', voice: 'bebe', icon: 'headphones'
    });
  }

  if (baby && m.byPhase.length > 1) {
    const first = m.byPhase[0], last = m.byPhase[m.byPhase.length - 1];
    const EVO = {
      nightWakes: { kicker: 'As noites, antes e agora', unit: 'despertares por noite', icon: 'moon',
        shock: `Só nos 3 primeiros meses, foram ${nf(first.nightHours)} h ${V('acordados', 'em claro', 'em claro')}.` },
      rockMinPerNight: { kicker: 'O ninar, antes e agora', unit: 'minutos andando pra dormir', icon: 'steps',
        shock: `Só nos 3 primeiros meses, foram ${nf(first.walkKm)} km de corredor.` },
      feedsPerDay: { kicker: 'As mamadas, antes e agora', unit: 'mamadas por dia', icon: feeding === 'peito' ? 'drop' : 'bottle',
        shock: `Só nos 3 primeiros meses, foram umas ${nf(first.feeds)} mamadas.` }
    };
    const best = Object.keys(EVO)
      .map(k => ({ k, a: first.v[k], b: last.v[k] }))
      .filter(x => Math.round(x.a) > Math.round(x.b))
      .sort((x, y) => (y.a - y.b) / y.a - (x.a - x.b) / x.a)[0];
    if (best) {
      const e = EVO[best.k];
      add('evo', {
        kicker: e.kicker, big: `${nf(best.a)} → ${nf(best.b)}`, unit: e.unit,
        shock: e.shock, conn: V('Vocês sobreviveram à pior parte.', 'Você sobreviveu à pior parte.', 'A família toda sobreviveu à pior parte.'), icon: e.icon
      });
    }
  }

  // ---- Milk and breastfeeding (never for 2–3 years)
  if (m.band !== '2-3a' && m.milkL >= 1) {
    const big = `${nf(m.milkL, m.milkL < 100 ? 1 : 0)} L`;
    if (baby && feeding === 'peito') {
      const bc = breastMilkCmp(m.milkL);
      add('milk', {
        kicker: `${name} já mamou`, big, unit: 'de leite materno',
        shock: `${bc.text(bc.n)}. Em umas ${nf(m.feeds)} mamadas.`,
        conn: 'Delivery 24 horas, sem taxa de entrega.', icon: 'drop'
      });
    } else {
      const mk = pickComparison('milk', m.milkL);
      add('milk', baby ? {
        kicker: `${name} já tomou`, big, unit: 'de leite',
        shock: `Dá ${nf(mk.n)} ${mk.label}. Em umas ${nf(m.feeds)} mamadas.`,
        conn: feeding === 'formula' ? 'Cada mamadeira preparada meio dormindo.' : 'Peito e mamadeira, um turno de cada vez.',
        icon: 'bottle'
      } : {
        kicker: `Em ${year}, ${name} tomou`, big: `${nf(m.milkL)} L`, unit: 'de leite',
        shock: `Dá ${nf(mk.n)} ${mk.label}.`,
        conn: 'Copinho por copinho, o ano inteiro.', icon: 'bottle'
      });
    }
  }

  if (m.kcal > 0) {
    const k = pickComparison('kcal', m.kcal);
    add('kcal', {
      kicker: baby ? 'Amamentar gastou' : `Em ${year}, amamentar gastou`, big: compact(m.kcal), unit: 'calorias',
      shock: `${nf(k.n, k.n < 10 ? 1 : 0)} ${k.n >= .95 && k.n < 1.05 ? 'maratona' : 'maratonas'}. Ou ${nf(k.brigadeiros)} brigadeiros.`,
      conn: 'Os brigadeiros foram merecidos.', icon: 'drop'
    });
  }

  // Older kids who were breastfed (and no longer are): the whole journey, not only this year.
  if (!baby && !input.stillBreastfeeds && input.breastfedMonths > 0 && m.breastfedHours > 0) {
    const n = Math.round(input.breastfedMonths);
    add('breastfeed', {
      kicker: `${name} mamou no peito por`, big: `${n} ${n === 1 ? 'mês' : 'meses'}`, unit: 'de colo e leite',
      shock: `Umas ${compact(Math.round(m.breastfedHours / 10) * 10)} horas de amamentação. Mais de ${nf(Math.floor(m.breastfedHours / 24))} dias inteiros.`,
      conn: 'Valeu por cada mamada.', voice: 'bebe', icon: 'drop'
    });
  }

  if (m.diapers > 0) {
    const d = pickComparison('diapers', m.diapers);
    add('diaper', {
      kicker: baby ? 'Fraldas trocadas' : `Fraldas trocadas em ${year}`, big: compact(m.diapers), unit: 'fraldas',
      shock: `Empilhadas: ${nf(d.meters, 1)} m, ${d.label}.`,
      conn: baby ? 'Metade delas logo depois de trocar a anterior.'
        : m.pottyTrained ? 'Adeus, fraldas! Missão cumprida.' : 'A contagem regressiva pro desfralde já começou.', icon: 'diaper'
    });
  }

  add('sleep', {
    kicker: baby ? `${name} dormiu` : `Em ${year}, ${name} dormiu`, big: `${compact(m.sleepHours)} h`, unit: `${nf(m.sleepHours / 24, 0)} dias inteiros, somando`,
    shock: `Quase ${Math.round(m.sleepHours / m.windowDays)} horas por dia. Crescer cansa.`,
    conn: sleepsWell ? 'E hoje emenda a noite toda. Que sorte.'
      : V('Nunca nas horas que vocês queriam.', 'Nunca nas horas que você queria.', 'Nunca nas horas que a família queria.'),
    icon: 'zz'
  });

  // Diaper money: only while there were diapers in the period. The price is an estimate and says so.
  if (m.diapers > 0) {
    const cost = roundMoney(m.diaperCost);
    const s = pickComparison('money', cost);
    const span = s.unit === 'mês' ? (s.n === 1 ? 'mês' : 'meses') : (s.n === 1 ? 'ano' : 'anos');
    add('diapercost', {
      kicker: baby ? 'Em fraldas, foram uns' : `Em ${year}, as fraldas custaram uns`, big: `R$ ${nf(cost)}`, unit: `a R$ ${DIAPER_PRICE.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} cada, em média`,
      shock: `Dava pra pagar ${nf(s.n)} ${span} de streaming.`,
      conn: V('Melhor investimento de vocês. Confia.', 'Seu melhor investimento. Confia.', 'Melhor investimento da família. Confia.'),
      voice: 'bebe', icon: 'coin'
    });
  }

  const bpm = m.days < 30 ? 140 : m.days < 365 ? 125 : 110;
  const lap = V('no colo de vocês', 'no seu colo', 'no colo da família toda');
  const wakeAt = spokenTime(input.wakeTime);
  add('heart', {
    kicker: baby ? `O coração ${w.of} já bateu` : `Em ${year}, o coração ${w.of} bateu`, big: compact(m.heartbeats), unit: 'vezes',
    shock: `${bpm} por minuto, ${bpm / 70 >= 1.8 ? 'quase o dobro do seu' : `uns ${Math.round((bpm / 70 - 1) * 100)}% mais rápido que o seu`}.`,
    conn: !sleepsWell && wakeAt ? `Algumas ${lap}, às ${wakeAt}.` : `Muitas delas ${lap}.`, icon: 'heart'
  });

  // Growth: babies by weight (times the birth weight, grams a day), kids by height. Joke uses the same metric.
  // Only from measurements the family gave: an average is not this child's growth.
  if (baby && input.birthKg && input.nowKg) {
    const ratio = m.nowKg / m.birthKg, g = Math.max(0, m.gainGPerDay);
    const w18 = m.proj18WeightKg;
    const conn = `Aos 18, nesse ritmo: ${nf(w18)} kg. ${heavyCmp(w18)}.`;
    add('growth', ratio >= 1.5 ? {
      kicker: `${name} já tem`, big: `${nf(ratio, 1)}x`, unit: 'o peso ao nascer',
      shock: `De ${kg(m.birthKg)} para ${kg(m.nowKg)}.`, conn, icon: 'ruler'
    } : {
      kicker: `${name} engorda`, big: `+${nf(g)} g`, unit: 'por dia, em média',
      shock: `Já são ${nf(Math.max(0, (m.nowKg - m.birthKg) * 1000))} g a mais.`, conn, icon: 'ruler'
    });
  } else if (!baby && input.nowCm) {
    const tall = m.proj18HeightM;
    add('growth', {
      kicker: `Em ${year}, ${name} cresceu`, big: `+${nf(Math.max(0, m.cmThisYear))} cm`, unit: 'em um ano (estimativa)',
      shock: 'Adeus, roupas de janeiro.',
      conn: `Aos 18, nesse ritmo: ${nf(tall, 1)} m. ${tallCmp(tall)}.`, icon: 'ruler'
    });
  }

  if (baby) {
    add('born', {
      kicker: `No dia em que ${name} nasceu`, big: `~${nf(m.bornSameDayBR)}`, unit: 'bebês nasceram no Brasil',
      shock: `E cerca de ${nf(m.bornSameDayWorld)} no mundo todo.`,
      conn: 'Mas só um deles sou eu.', voice: 'bebe', icon: 'star'
    });
  }

  // Invitation: always the last card before the summary (drawn by objects.js).
  add('cta', {
    kicker: 'Faça a do seu filho', big: SITE, unit: '', shock: '', conn: '', icon: 'star', obj: { kind: 'cta' }
  });

  for (const c of cards) {
    c.cad = { headerText: `Caderneta ${w.of}`, sign: input.name || '' };
    // The child's handwritten line is signed, so it's clear who is talking. Object cards draw their own.
    if (c.voice === 'bebe' && c.conn && input.name && !c.obj && !c.quote) c.conn = `${c.conn} — ${input.name}`;
    if (c.id === 'milk') c.obj = { kind: baby && feeding === 'peito' ? 'gota' : 'mamadeira', milkL: m.milkL, milkBig: c.big, milkShock: c.shock, milkKicker: c.kicker };
    if (c.id === 'night') {
      const hm = parseHM(input.wakeTime);
      c.obj = { kind: 'baba', nightBig: c.big, nightShock: c.shock, nightKicker: c.kicker, room: `Quarto ${w.of}`,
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
    has('night') && { id: 'night', big: `${nf(m.nightHours)} h`, label: has('night').statLabel || 'acordados de madrugada' },
    has('diaper') && { id: 'diaper', big: compact(m.diapers), label: 'fraldas trocadas' }
  ].filter(Boolean);
  return all.map(s => ({ ...s, theme: THEMES[s.id] }));
}

export function caption(m, input) {
  const parts = topStats(m, buildCards(m, input)).slice(0, 3).map(s => `${s.big} ${s.label}`);
  const again = byCaregiver(input.caregiver)('E faríamos tudo de novo.', 'E faria tudo de novo.');
  return `${headline(m, input)}: ${parts.join(', ')}. ${again} #retrinho\nFaça a do seu filho: https://${SITE}`;
}
