// Feature flags. The purchase is off: with `on: false` the site is entirely free and shows no price.
// To sell, set `on: true` AND point `checkout` at the real payment page; publicar.py refuses the test one.
// While it is off, publicar.py also leaves the seller's name and number out of the published copy.
export const PURCHASE = {
  on: false,
  price: 'R$ 9,90',
  checkout: '',
  seller: { name: '', whatsapp: '', shown: '' }
};
// Whether this page sells. On this computer only, ?pago=1 turns it on for the tab, to try it (?pago=0 turns it off).
export function selling(flag, hostname, search, tab) {
  if (flag.on) return true;
  if (!/^(localhost|127\.0\.0\.1|[a-z0-9-]+\.localhost)$/.test(hostname)) return false;
  const q = new URLSearchParams(search).get('pago');
  try { if (q === '1' || q === '0') tab.setItem('retrinho_pago', q); return tab.getItem('retrinho_pago') === '1'; } catch { return q === '1'; }
}
