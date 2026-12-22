// The purchase. Its switch is the PostHog flag named below: off there, the site is entirely free and shows no price.
// The flag only counts where there is a payment page: publicar.py leaves `checkout` (and the seller's contact) empty
// in the published copy until it points at a real https page, so turning the flag on early can't charge anyone.
// Before that day, tell people in privacidade.html that the site also asks PostHog for this setting.
export const PURCHASE = {
  flag: 'cobranca-video',
  price: 'R$ 9,90',
  checkout: '',
  seller: { name: '', whatsapp: '', shown: '' }
};
// Whether this page sells. `ask(flag)` answers true only when PostHog says it is on; no answer means free.
// On this computer only, ?pago=1 or ?pago=0 overrides the flag for the tab.
export async function selling(p, hostname, search, tab, ask) {
  if (!p.checkout) return false;
  const q = new URLSearchParams(search);
  if (/^(localhost|127\.0\.0\.1|[a-z0-9-]+\.localhost)$/.test(hostname)) {
    let v = q.get('pago');
    try { if (v === '1' || v === '0') tab.setItem('retrinho_pago', v); v = tab.getItem('retrinho_pago'); } catch {}
    if (v === '1' || v === '0') return v === '1';
  }
  if (q.get('status')) return true;   // coming back from the payment: finish it even if the flag was just turned off
  try { return await ask(p.flag) === true; } catch { return false; }
}
