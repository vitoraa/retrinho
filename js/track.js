// Anonymous usage counts, sent straight to PostHog's capture API: no SDK, no cookies.
// The only thing stored is which cover this browser drew for the A/B test.
// Only fixed event names and a few coarse properties (where the visit came from, the age band,
// what was shared). Never the child's name, answers, dates, photos, or the URL hash.
const HOST = 'https://eu.i.posthog.com';
const KEY = 'phc_HmmUlFmsobnkDBi3HhWQdG4D5137kLdSyTomkppw9Ic'; // public project key (write-only)

// A random id for this page load only: it dies when the page closes, so visits can't be linked.
const visit = (crypto.randomUUID?.() || String(Math.random()).slice(2));
const params = new URLSearchParams(location.search);
const VIA = /^[a-z0-9_-]{1,20}$/.test(params.get('via') || '') ? params.get('via') : 'direto';
const DEVICE = matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador';
const off = !!window.claude || !/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\])/.test(location.hostname); // no counting from local tests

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
