// Anonymous usage counts, sent straight to PostHog's capture API: no SDK, no cookies.
// Stored in the browser: which cover it drew for the A/B test and, on the owner's devices, the "don't count me" mark.
// Only fixed event names and a few coarse properties (where the visit came from, the age band,
// what was shared). Never the child's name, answers, dates, photos, or the URL hash.
const HOST = 'https://eu.i.posthog.com';
const KEY = 'phc_HmmUlFmsobnkDBi3HhWQdG4D5137kLdSyTomkppw9Ic'; // public project key (write-only)

// A random id for this page load only: it dies when the page closes, so visits can't be linked.
const visit = (crypto.randomUUID?.() || String(Math.random()).slice(2));
const params = new URLSearchParams(location.search);
// Where the visit came from: the mark in our own links (?via=) wins. A plain link has none, so the app the page is open in
// or the site that linked here tells it. Only one of these names is kept, never the address of that page.
export function origin(via, referrer, ua) {
  if (/^[a-z0-9_-]{1,20}$/.test(via || '')) return via;
  let host = ''; try { host = new URL(referrer).hostname; } catch { /* none, or not an address */ }
  for (const [name, site, app] of [
    ['linkedin', /(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\./, /LinkedInApp/i],
    ['instagram', /(^|\.)instagram\.com$|^com\.instagram\./, /Instagram/i],
    ['facebook', /(^|\.)(facebook\.com|fb\.com)$|^com\.facebook\./, /FBAN|FBAV/i],
    ['whatsapp', /(^|\.)whatsapp\.com$|^com\.whatsapp/, /WhatsApp/i],
    ['google', /(^|\.)google\.(com|com\.br|[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$/, null]
  ]) if (site.test(host) || app?.test(ua || '')) return name;
  return 'direto';
}
const VIA = origin(params.get('via'), globalThis.document?.referrer, globalThis.navigator?.userAgent);
const DEVICE = matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador';
// The owner's own devices stay out of the counts: open the site once with ?conta=nao (?conta=sim undoes it).
// The mark is a plain yes/no kept in that browser, and leaves the address so a copied link doesn't carry it.
export const MARK = (() => {
  const q = params.get('conta');
  if (q !== 'nao' && q !== 'sim') return '';
  try { q === 'nao' ? localStorage.setItem('retrinho_nao_conta', '1') : localStorage.removeItem('retrinho_nao_conta'); } catch { return 'erro'; }
  const u = new URL(location.href); u.searchParams.delete('conta'); history.replaceState(history.state, '', u);
  return q;
})();
const mine = (() => { try { return localStorage.getItem('retrinho_nao_conta') === '1'; } catch { return false; } })();
const off = mine || !!window.claude || !/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\])|\.localhost$/.test(location.hostname); // no counting from local tests

// The cover: example cards for everyone (decided on 2026-12-23, ending the 50/50 draw).
// ?capa=linhas still shows the animated outlines; any ?capa= visit is counted apart ("_teste").
export const CAPA = params.get('capa') === 'linhas' ? 'linhas' : 'cards';
const CAPA_PROP = params.has('capa') ? `${CAPA}_teste` : CAPA;

export function track(event, props = {}) {
  if (off) return;
  const body = JSON.stringify({
    api_key: KEY,
    event: `retrinho_${event}`,
    distinct_id: visit,
    properties: {
      ...props, via: VIA, device: DEVICE, capa: CAPA_PROP,
      $current_url: location.origin + location.pathname, $host: location.host, $pathname: location.pathname,
      $process_person_profile: false, $lib: 'retrinho-web'
    }
  });
  // text/plain keeps it a "simple" request (no CORS preflight); keepalive lets it finish if the page closes.
  try { fetch(`${HOST}/i/v0/e/`, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {}); }
  catch { /* counting must never break the app */ }
}

// Whether a PostHog flag is on for the whole site. It is a setting, not a count: everyone asks with the same fixed id,
// and nothing about the visit goes along. No answer within 1.5 s counts as off.
export async function flagOn(key) {
  try {
    const r = await fetch(`${HOST}/flags?v=2`, {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(1500),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: KEY, distinct_id: 'retrinho-site', geoip_disable: true, flag_keys_to_evaluate: [key] })
    });
    return r.ok && (await r.json()).flags?.[key]?.enabled === true;
  } catch { return false; }
}
