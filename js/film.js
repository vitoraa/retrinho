// Timing of the retro video. Everything changes on a bar of the music, so cards turn with it.
import { BAR } from './music.js?v=27';

export const CARD = 3 * BAR;      // about 6.7 s: the card plays, then rests about 2 s so people can read it
export const OPENING = BAR;       // the child's photo, full screen
export const INVITE = 5.2;        // the last page has nothing after it, so it doesn't need to end on a bar
export const FADE = .35, MORPH = .7;
export const MIN_CARDS = 3;
export const maxCards = (invite) => invite ? 7 : 8;   // keeps the video under a minute

// n: cards chosen; opening: starts on a photo; invite: ends on our page.
export function timeline(n, { opening = false, invite = false } = {}) {
  const t0 = opening ? OPENING : 0;
  const starts = Array.from({ length: n + (invite ? 1 : 0) }, (_, j) => t0 + j * CARD);
  return { opening, starts, total: t0 + n * CARD + (invite ? INVITE : 0), hits: opening ? starts : starts.slice(1) };
}
export const indexAt = (tl, t) => { let j = 0; while (j < tl.starts.length - 1 && t >= tl.starts[j + 1]) j++; return j; };
// Seconds into the card's own animation. Its last piece lands with time left to read; it only speeds up if it must.
export function cardTime(t, len, still, end) {
  const rate = Math.max(1, still / (len - 1.65));
  return Math.max(0, Math.min(end, t * rate));
}
