// Anonymous usage counts, sent straight to PostHog's capture API: no SDK, no cookies, no storage.
// Only fixed event names and a few coarse properties (where the visit came from, the age band,
// what was shared). Never the child's name, answers, dates, photos, or the URL hash.
const HOST = 'https://eu.i.posthog.com';
const KEY = 'phc_HmmUlFmsobnkDBi3HhWQdG4D5137kLdSyTomkppw9Ic'; // public project key (write-only)

// A random id for this page load only: it dies when the page closes, so visits can't be linked.
const visit = (crypto.randomUUID?.() || String(Math.random()).slice(2));
const params = new URLSearchParams(location.search);
const VIA = /^[a-z0-9_-]{1,20}$/.test(params.get('via') || '') ? params.get('via') : 'direto';
const DEVICE = matchMedia('(pointer: coarse)').matches ? 'celular' : 'computador';
const off = !!window.claude || !/^https?:$/.test(location.protocol);

export function track(event, props = {}) {
  if (off) return;
  const body = JSON.stringify({
    api_key: KEY,
    event: `retrinho_${event}`,
    distinct_id: visit,
    properties: {
      ...props, via: VIA, device: DEVICE,
      $current_url: location.origin + location.pathname, $host: location.host, $pathname: location.pathname,
      $process_person_profile: false, $lib: 'retrinho-web'
    }
  });
  // text/plain keeps it a "simple" request (no CORS preflight); keepalive lets it finish if the page closes.
  try { fetch(`${HOST}/i/v0/e/`, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {}); }
  catch { /* counting must never break the app */ }
}
