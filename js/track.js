// Anonymous usage counts, sent straight to PostHog's capture API: no SDK, no cookies.
// Stored in the browser: which cover it drew for the A/B test and, on the owner's devices, the "don't count me" mark.
// Only fixed event names and a few coarse properties (where the visit came from, the age band,
// what was shared). Never the child's name, answers, dates, photos, or the URL hash.
const HOST = 'https://eu.i.posthog.com';
const KEY = 'phc_HmmUlFmsobnkDBi3HhWQdG4D5137kLdSyTomkppw9Ic'; // public project key (write-only)

// A random id for this page load only: it dies when the page closes, so visits can't be linked.
const visit = (crypto.randomUUID?.() || String(Math.random()).slice(2));
const params = new URLSearchParams(location.search);
const VIA = /^[a-z0-9_-]{1,20}$/.test(params.get('via') || '') ? params.get('via') : 'direto';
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

// A/B test of the cover: 'linhas' (animated outlines) or 'cards' (example cards).
// The draw is kept in this browser so a person sees the same cover on every visit; it says nothing about them.
// ?capa=cards or ?capa=linhas shows one cover without changing the draw, and is counted apart ("_teste").
export const CAPA = (() => {
  const q = params.get('capa');
  if (q === 'cards' || q === 'linhas') return q;
  let v = null;
  try { v = localStorage.getItem('retrinho_capa'); } catch {}
  if (v !== 'cards' && v !== 'linhas') {
    v = Math.random() < 0.5 ? 'cards' : 'linhas';
    try { localStorage.setItem('retrinho_capa', v); } catch {}
  }
  return v;
})();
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
