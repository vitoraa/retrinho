// Makes a plain, complete MP4 on the device. MediaRecorder writes a *fragmented* MP4 (many small
// pieces, total duration 0 in the header) and WhatsApp keeps only the first piece: a video of
// under a second. Here every frame is encoded as fast as the phone can (WebCodecs) and the file is
// written whole, header first. When WebCodecs can't, unfragment() rewrites MediaRecorder's file.

// ---------- MP4 writing ----------
const cat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const u32 = (...v) => { const a = new Uint8Array(v.length * 4), d = new DataView(a.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return a; };
const u16 = (...v) => { const a = new Uint8Array(v.length * 2), d = new DataView(a.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return a; };
const str = (s) => Uint8Array.from(s, c => c.charCodeAt(0));
const zeros = (n) => new Uint8Array(n);
const box = (type, ...parts) => { const body = cat(parts); return cat([u32(body.length + 8), str(type), body]); };
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

export function avcEntry(w, h, avcC) {
  return box('stsd', u32(0, 1), box('avc1', zeros(6), u16(1), zeros(16), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xffff), box('avcC', avcC)));
}
export function aacEntry(rate, channels, asc, bitrate = 128000) {
  const d = (tag, ...p) => { const b = cat(p); return cat([Uint8Array.of(tag, b.length), b]); };
  const esds = d(3, u16(1), Uint8Array.of(0), d(4, Uint8Array.of(0x40, 0x15, 0, 0, 0), u32(bitrate, bitrate), d(5, asc)), d(6, Uint8Array.of(2)));
  return box('stsd', u32(0, 1), box('mp4a', zeros(6), u16(1), zeros(8), u16(channels, 16, 0, 0), u32(rate * 65536), box('esds', u32(0), esds)));
}

// run-length pairs for stts / ctts
const runs = (vals) => { const r = []; for (const v of vals) { const l = r[r.length - 1]; if (l && l[1] === v) l[0]++; else r.push([1, v]); } return u32(0, r.length, ...r.flat()); };

// tracks: [{ kind: 'video'|'audio', timescale, stsd, w, h, samples: [{ data, dur, key, cts }] }]
export function writeMp4(tracks) {
  tracks = tracks.filter(t => t.samples.length);
  const MOVIE = 1000;
  // half-second chunks, the tracks taking turns, so players can read picture and sound together
  const chunks = [];
  tracks.forEach((t, ti) => {
    let at = 0, cur = null;
    t.total = 0;
    for (const s of t.samples) {
      const slot = Math.floor(at / t.timescale * 2);
      if (!cur || cur.slot !== slot) chunks.push(cur = { ti, slot, samples: [] });
      cur.samples.push(s); at += s.dur;
    }
    t.total = at;
  });
  chunks.sort((a, b) => a.slot - b.slot || a.ti - b.ti);

  const build = (base) => {
    let pos = base;
    const offs = tracks.map(() => []), counts = tracks.map(() => []);
    for (const c of chunks) { offs[c.ti].push(pos); counts[c.ti].push(c.samples.length); for (const s of c.samples) pos += s.data.length; }
    const traks = tracks.map((t, i) => {
      const video = t.kind === 'video', dur = Math.round(t.total / t.timescale * MOVIE);
      const stsc = []; counts[i].forEach((n, k) => { if (!k || counts[i][k - 1] !== n) stsc.push(k + 1, n, 1); });
      const stbl = [t.stsd, box('stts', runs(t.samples.map(s => s.dur)))];
      if (t.samples.some(s => s.cts)) stbl.push(box('ctts', runs(t.samples.map(s => s.cts || 0))));
      if (video) { const keys = t.samples.flatMap((s, k) => s.key ? [k + 1] : []); stbl.push(box('stss', u32(0, keys.length, ...keys))); }
      stbl.push(box('stsc', u32(0, stsc.length / 3, ...stsc)), box('stsz', u32(0, 0, t.samples.length, ...t.samples.map(s => s.data.length))), box('stco', u32(0, offs[i].length, ...offs[i])));
      return box('trak',
        box('tkhd', u32(3, 0, 0, i + 1, 0, dur, 0, 0), u16(0, 0, video ? 0 : 0x100, 0), MATRIX, u32((t.w || 0) * 65536, (t.h || 0) * 65536)),
        box('mdia',
          box('mdhd', u32(0, 0, 0, t.timescale, t.total), u16(0x55c4, 0)),
          box('hdlr', u32(0, 0), str(video ? 'vide' : 'soun'), zeros(12), str(video ? 'Video\0' : 'Sound\0')),
          box('minf',
            video ? box('vmhd', u32(1), zeros(8)) : box('smhd', u32(0, 0)),
            box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
            box('stbl', ...stbl))));
    });
    const dur = Math.max(...tracks.map(t => Math.round(t.total / t.timescale * MOVIE)));
    return box('moov', box('mvhd', u32(0, 0, 0, MOVIE, dur, 0x10000), u16(0x100, 0), zeros(8), MATRIX, zeros(24), u32(tracks.length + 1)), ...traks);
  };
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const headLen = ftyp.length + build(0).length + 8;   // the header's size doesn't depend on the offsets
  const data = chunks.flatMap(c => c.samples.map(s => s.data));
  const size = data.reduce((n, d) => n + d.length, 8);
  return new Blob([ftyp, build(headLen), u32(size), str('mdat'), ...data], { type: 'video/mp4' });
}

// ---------- Fragmented MP4 -> plain MP4 ----------
export function unfragment(buffer) {
  const a = new Uint8Array(buffer), dv = new DataView(a.buffer, a.byteOffset, a.length);
  const list = (from, to) => {
    const out = [];
    for (let p = from; p + 8 <= to;) {
      let n = dv.getUint32(p), h = 8;
      if (n === 1) { n = Number(dv.getBigUint64(p + 8)); h = 16; } else if (n === 0) n = to - p;
      if (n < h || p + n > to) break;
      out.push({ type: String.fromCharCode(...a.subarray(p + 4, p + 8)), at: p, body: p + h, end: p + n });
      p += n;
    }
    return out;
  };
  const kid = (b, ...path) => path.reduce((x, t) => x && list(x.body, x.end).find(k => k.type === t), b);
  const top = list(0, a.length), moov = top.find(b => b.type === 'moov');
  if (!moov || !top.some(b => b.type === 'moof')) return null;   // already a plain file
  const tracks = {};
  for (const tr of list(moov.body, moov.end).filter(b => b.type === 'trak')) {
    const tkhd = kid(tr, 'tkhd'), mdhd = kid(tr, 'mdia', 'mdhd'), hdlr = kid(tr, 'mdia', 'hdlr'), stsd = kid(tr, 'mdia', 'minf', 'stbl', 'stsd');
    const type = String.fromCharCode(...a.subarray(hdlr.body + 8, hdlr.body + 12));
    if (type !== 'vide' && type !== 'soun') continue;
    const id = dv.getUint32(tkhd.body + (a[tkhd.body] ? 20 : 12));
    tracks[id] = { kind: type === 'vide' ? 'video' : 'audio', timescale: dv.getUint32(mdhd.body + (a[mdhd.body] ? 20 : 12)), stsd: a.slice(stsd.at, stsd.end),
      w: dv.getUint32(tkhd.end - 8) / 65536, h: dv.getUint32(tkhd.end - 4) / 65536, samples: [], def: [0, 0, 0] };
  }
  const mvex = kid(moov, 'mvex');
  if (mvex) for (const x of list(mvex.body, mvex.end).filter(b => b.type === 'trex')) {
    const t = tracks[dv.getUint32(x.body + 4)];
    if (t) t.def = [dv.getUint32(x.body + 12), dv.getUint32(x.body + 16), dv.getUint32(x.body + 20)];
  }
  for (const moof of top.filter(b => b.type === 'moof')) for (const traf of list(moof.body, moof.end).filter(b => b.type === 'traf')) {
    const tf = kid(traf, 'tfhd'), fl = dv.getUint32(tf.body) & 0xffffff, t = tracks[dv.getUint32(tf.body + 4)];
    if (!t) continue;
    let p = tf.body + 8, base = moof.at, [dDur, dSize, dFlags] = t.def;
    if (fl & 1) { base = Number(dv.getBigUint64(p)); p += 8; }
    if (fl & 2) p += 4;
    if (fl & 8) { dDur = dv.getUint32(p); p += 4; }
    if (fl & 16) { dSize = dv.getUint32(p); p += 4; }
    if (fl & 32) dFlags = dv.getUint32(p);
    let pos = base;
    for (const run of list(traf.body, traf.end).filter(b => b.type === 'trun')) {
      const rf = dv.getUint32(run.body) & 0xffffff, n = dv.getUint32(run.body + 4);
      let q = run.body + 8, first = null;
      if (rf & 1) { pos = base + dv.getInt32(q); q += 4; }
      if (rf & 4) { first = dv.getUint32(q); q += 4; }
      for (let i = 0; i < n; i++) {
        let dur = dDur, size = dSize, flags = i === 0 && first != null ? first : dFlags, cts = 0;
        if (rf & 0x100) { dur = dv.getUint32(q); q += 4; }
        if (rf & 0x200) { size = dv.getUint32(q); q += 4; }
        if (rf & 0x400) { flags = dv.getUint32(q); q += 4; }
        if (rf & 0x800) { cts = dv.getInt32(q); q += 4; }
        if (pos + size > a.length) throw new Error('truncated');
        t.samples.push({ data: a.subarray(pos, pos + size), dur, key: !(flags & 0x10000), cts });
        pos += size;
      }
    }
  }
  const out = Object.values(tracks);
  for (const t of out) { const low = Math.min(0, ...t.samples.map(s => s.cts)); if (low < 0) t.samples.forEach(s => { s.cts -= low; }); }
  if (!out.some(t => t.kind === 'video' && t.samples.length)) throw new Error('no video');
  return writeMp4(out);
}
export async function plainMp4(blob) {
  if (!blob.type.includes('mp4')) return blob;
  try { return unfragment(await blob.arrayBuffer()) || blob; } catch { return blob; }
}

// ---------- Fast encoding ----------
const FPS = 30, RATE = 48000, VW = 720, VH = 1280;
let config = null;
// Resolves to the encoder settings this browser takes, or null (then the caller records in real time).
export function fastConfig() {
  config ||= (async () => {
    try {
      if (!window.VideoEncoder || !window.AudioEncoder || !window.OfflineAudioContext) return null;
      const audio = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 128000 };
      if (!(await AudioEncoder.isConfigSupported(audio)).supported) return null;
      for (const codec of ['avc1.42E01F', 'avc1.42001F', 'avc1.4D401F', 'avc1.64001F']) {
        const video = { codec, width: VW, height: VH, bitrate: 4e6, framerate: FPS, avc: { format: 'avc' } };
        if ((await VideoEncoder.isConfigSupported(video)).supported) return { video, audio };
      }
    } catch { /* fall through */ }
    return null;
  })();
  return config;
}

// draw(t) paints the frame at t seconds; music is an AudioBuffer (48 kHz, stereo).
export async function encodeMp4({ canvas, duration, draw, music, onProgress = () => {} }) {
  const cfg = await fastConfig();
  if (!cfg) throw new Error('unsupported');
  let failed = null, avcC = null, asc = null;
  const V = [], A = [];
  const onerr = (e) => { failed = e; };
  const venc = new VideoEncoder({ error: onerr, output: (c, m) => {
    const d = m?.decoderConfig?.description; if (d && !avcC) avcC = bytes(d);
    const data = new Uint8Array(c.byteLength); c.copyTo(data);
    V.push({ data, key: c.type === 'key', pts: Math.round(c.timestamp * FPS / 1e6) });
  } });
  const aenc = new AudioEncoder({ error: onerr, output: (c, m) => {
    const d = m?.decoderConfig?.description; if (d && !asc) asc = bytes(d);
    const data = new Uint8Array(c.byteLength); c.copyTo(data);
    A.push({ data, dur: 1024, key: true });
  } });
  try {
    venc.configure(cfg.video); aenc.configure(cfg.audio);
    const total = Math.round(duration * FPS);
    let breath = performance.now();
    for (let i = 0; i < total; i++) {
      draw(i / FPS);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      venc.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close();
      // let the encoder catch up and the screen show progress
      if (venc.encodeQueueSize > 6 || performance.now() - breath > 40) {
        const since = performance.now();
        do {
          await new Promise(r => setTimeout(r));
          if (failed) throw failed;
          if (performance.now() - since > 10000) throw new Error('stalled');
        } while (venc.encodeQueueSize > 6);
        onProgress(i / total); breath = performance.now();
      }
    }
    const L = music.getChannelData(0), R = music.getChannelData(music.numberOfChannels > 1 ? 1 : 0), STEP = 4800;
    for (let p = 0; p < L.length; p += STEP) {
      const n = Math.min(STEP, L.length - p), buf = new Float32Array(n * 2);
      buf.set(L.subarray(p, p + n)); buf.set(R.subarray(p, p + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(p * 1e6 / RATE), data: buf });
      aenc.encode(ad); ad.close();
    }
    await Promise.all([venc.flush(), aenc.flush()]);
    if (failed) throw failed;
    if (V.length < total * .9 || !avcC || !A.length) throw new Error('incomplete');
  } finally {
    for (const e of [venc, aenc]) try { if (e.state !== 'closed') e.close(); } catch { /* already closed */ }
  }
  // samples come in decoding order; delay the display times if the encoder reordered frames
  const late = Math.max(0, ...V.map((s, i) => i - s.pts));
  const video = V.map((s, i) => ({ data: s.data, key: s.key, dur: 1, cts: s.pts - i + late }));
  onProgress(1);
  return writeMp4([
    { kind: 'video', timescale: FPS, w: VW, h: VH, stsd: avcEntry(VW, VH, avcC), samples: video },
    { kind: 'audio', timescale: RATE, stsd: aacEntry(RATE, 2, asc && asc.length <= 16 ? asc : Uint8Array.of(0x11, 0x90)), samples: A }
  ]);
}
const bytes = (d) => ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
