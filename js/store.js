// Keeps the retros (answers + photos) and, where there is a purchase, its pass: in this browser only (IndexedDB).
// Without it, a reload or the trip to the payment page would lose the photos.
const DAY = 864e5;
export const PASS_DAYS = 30, DRAFT_DAYS = 30;

// ---------- Rules (pure, tested) ----------
// One purchase covers the whole family: any child's retro made in this browser.
export const newPass = (ref, now = Date.now()) => ({ ref, until: now + PASS_DAYS * DAY });
export const passValid = (passes, now = Date.now()) => (passes || []).some(p => p.until > now);
export const daysLeft = (passes, now = Date.now()) =>
  Math.max(0, ...(passes || []).map(p => Math.ceil((p.until - now) / DAY)));
// A saved retro lives 30 days, or for as long as the family has a pass.
export const draftExpired = (draft, passes, now = Date.now()) =>
  !draft || (!passValid(passes, now) && now - draft.at > DRAFT_DAYS * DAY);

// ---------- Storage ----------
function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('retrinho', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction('kv', mode), req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => ok(req?.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}
export const load = (key) => run('readonly', s => s.get(key));
export const save = (key, value) => run('readwrite', s => s.put(value, key));
// One saved retro per child, so a second child never replaces a paid one.
export const draftKey = (birth) => `draft:${birth}`;
export const loadDrafts = async () => (await run('readonly', s => s.getAll(IDBKeyRange.bound('draft:', 'draft:\uffff'))) || []).sort((a, b) => b.at - a.at);
export const drop = (key) => run('readwrite', s => s.delete(key));
