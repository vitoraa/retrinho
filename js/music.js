// Original music-box loop, synthesized on the device (no audio files, no licensing).
// The score is a pure function so it can be tested; play() renders it into a MediaStream track.

const BPM = 108;
const EIGHTH = 60 / BPM / 2;
export const BAR = EIGHTH * 8;   // seconds; the chord changes on each bar
// I–V–vi–IV, written as MIDI notes; each card gets its own key so a sequence of videos doesn't repeat.
const CHORDS = [[60, 64, 67], [67, 71, 74], [69, 72, 76], [65, 69, 72]];
const PATTERN = [0, 2, 1, 2, 0, 2, 1, 3];            // 3 = root an octave up
const KEYS = [0, 2, -3, 5, -1, 3];

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Returns the notes to play: { t, midi, dur, vel, voice } with t in seconds from the start.
export function score({ duration, hits = [], seed = '' }) {
  const key = KEYS[hash(seed) % KEYS.length];
  const notes = [];
  const steps = Math.floor((duration - .4) / EIGHTH);
  for (let s = 0; s < steps; s++) {
    const t = s * EIGHTH;
    const chord = CHORDS[Math.floor(s / 8) % CHORDS.length].map(n => n + key);
    const p = PATTERN[s % 8];
    const midi = (p === 3 ? chord[0] + 12 : chord[p]) + 12;
    // leave room around each hit so the chime stands out
    const nearHit = hits.some(h => t > h - EIGHTH * .6 && t < h + EIGHTH * 1.5);
    if (!nearHit) notes.push({ t, midi, dur: 1.1, vel: s % 2 ? .16 : .22, voice: 'box' });
    if (s % 8 === 0) notes.push({ t, midi: chord[0] - 24, dur: 1.8, vel: .2, voice: 'bass' });
  }
  for (const h of hits) {
    if (h >= duration - .3) continue;
    const chord = CHORDS[Math.floor(h / (EIGHTH * 8)) % CHORDS.length].map(n => n + key);
    chord.forEach((n, i) => notes.push({ t: h + i * .035, midi: n + 24, dur: 1.8, vel: .2, voice: 'chime' }));
  }
  return notes.sort((a, b) => a.t - b.t);
}

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function voice(ctx, out, n, at) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(n.vel, at + .006);
  g.gain.exponentialRampToValueAtTime(.0005, at + n.dur);
  g.connect(out);
  const parts = n.voice === 'bass' ? [[1, 'triangle', 1]] : n.voice === 'chime' ? [[1, 'sine', 1], [3, 'sine', .25], [5.4, 'sine', .08]] : [[1, 'sine', 1], [2, 'sine', .3], [4, 'sine', .08]];
  for (const [mult, type, amp] of parts) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(n.midi) * mult;
    const a = ctx.createGain(); a.gain.value = amp;
    o.connect(a); a.connect(g);
    o.start(at); o.stop(at + n.dur + .05);
  }
}

function fades(master, t0, D) {
  master.gain.setValueAtTime(0, t0);
  master.gain.linearRampToValueAtTime(.9, t0 + .25);
  master.gain.setValueAtTime(.9, t0 + D - .6);
  master.gain.linearRampToValueAtTime(0, t0 + D);
}

// Renders the whole track at once (faster than real time) into an AudioBuffer.
export function renderMusic(opts, rate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(opts.duration * rate), rate);
  const master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(ctx.destination);
  fades(master, 0, opts.duration);
  for (const n of score(opts)) voice(ctx, master, n, n.t);
  return ctx.startRendering();
}

// Plays the score into a fresh MediaStream track. start() returns the audio clock time it began at.
export function musicTrack(ctx, opts) {
  const dest = ctx.createMediaStreamDestination();
  const master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(dest);
  return {
    track: dest.stream.getAudioTracks()[0],
    start() {
      const t0 = ctx.currentTime + .03, D = opts.duration;
      fades(master, t0, D);
      for (const n of score(opts)) voice(ctx, master, n, t0 + n.t);
      return t0;
    },
    stop() { try { master.disconnect(); } catch {} dest.stream.getTracks().forEach(t => t.stop()); },
  };
}
