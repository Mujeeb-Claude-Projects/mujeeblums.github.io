/* All the sound. Effects and music are made here from noise and sine waves; the animals' voices are
   recordings, one file per animal, cut up by voices/index.json. Nothing sounds before the first touch. */

let ctx = null, out = null, wet = null, noise = null, muted = false, hidden = false;
const loops = {}, buffers = {}, files = {}, waiting = {};
let index = null, plucks = {};

const now = () => ctx.currentTime;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.9;
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; squash.release.value = 0.2;
    out.connect(squash).connect(ctx.destination);
    wet = ctx.createConvolver(); wet.buffer = room(); const back = ctx.createGain(); back.gain.value = 0.22; wet.connect(back).connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    makeLoops();
    for (const who in waiting) decode(who);
  }
  if (ctx.state !== 'running' && !hidden) ctx.resume().catch(() => {});
}
/** For tests: a meter on everything that is heard. */
export function meter() { const a = ctx.createAnalyser(); a.fftSize = 2048; out.connect(a); const b = new Float32Array(2048); return () => { a.getFloatTimeDomainData(b); let m = 0, s = 0; for (const v of b) { m = Math.max(m, Math.abs(v)); s += v * v; } return [m, Math.sqrt(s / 2048)]; }; }
export const ready = () => !!ctx && ctx.state === 'running';
export function setMuted(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.03); }
export function setHidden(h) { hidden = h; if (!ctx) return; h ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); }

function room() { // a small tiled room
  const n = ctx.sampleRate * 0.7, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
  return b;
}

/* ---------- building blocks ---------- */
function env(g, t, peak, attack, decay) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); }
function tone(f0, f1, t, peak, attack, decay, type = 'sine', echo = false) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  env(g, t, peak, attack, decay); o.connect(g).connect(out); if (echo) g.connect(wet); o.start(t); o.stop(t + attack + decay + 0.05);
}
function hiss(t, peak, attack, decay, type, f0, f1 = f0, q = 1, echo = false) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  env(g, t, peak, attack, decay); s.connect(f).connect(g).connect(out); if (echo) g.connect(wet);
  s.start(t, Math.random() * 1.5); s.stop(t + attack + decay + 0.05);
}
const r = (a, b) => a + Math.random() * (b - a);

/* ---------- one-off sounds ---------- */
export const sfx = {
  snip() { const t = now(); hiss(t, 0.22, 0.004, 0.05, 'highpass', 3200, 5200); tone(r(2500, 2900), 2100, t, 0.05, 0.002, 0.06, 'triangle'); hiss(t + 0.055, 0.3, 0.002, 0.045, 'bandpass', 5200, 3600, 1.4); tone(r(3500, 3900), 3300, t + 0.055, 0.045, 0.001, 0.09); },
  pop(p = 1) { tone(320 * p, 860 * p, now(), 0.22, 0.004, 0.08); },
  bubble() { const f = r(500, 1300), t = now(); tone(f, f * 1.9, t, 0.05, 0.005, 0.05); },
  drip() { const f = r(900, 1700); tone(f, f * 1.5, now(), 0.045, 0.002, 0.05); },
  pick() { const t = now(); tone(520, 780, t, 0.12, 0.004, 0.07, 'triangle'); hiss(t, 0.06, 0.002, 0.03, 'bandpass', 2600); },
  put() { const t = now(); tone(260, 150, t, 0.2, 0.003, 0.08, 'triangle'); hiss(t, 0.1, 0.002, 0.04, 'lowpass', 900); },
  ding() { const t = now(); for (const [m, a, d] of [[1, 0.16, 0.9], [2.76, 0.07, 0.5], [5.4, 0.03, 0.25]]) tone(1244 * m, 1244 * m, t, a, 0.002, d, 'sine', true); },
  bell() { const t = now(); for (let k = 0; k < 3; k++) { const s = t + [0, 0.13, 0.31][k], v = [1, 0.7, 0.4][k]; for (const [m, a, d] of [[1, 0.17, 1.1], [2.4, 0.1, 0.8], [4.1, 0.05, 0.4], [5.9, 0.03, 0.2]]) tone((k % 2 ? 1568 : 1760) * m, (k % 2 ? 1568 : 1760) * m, s, a * v, 0.002, d, 'sine', true); } },
  boing() { const t = now(), o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.4); l.frequency.setValueAtTime(26, t); l.frequency.linearRampToValueAtTime(10, t + 0.5); lg.gain.value = 70; l.connect(lg).connect(o.frequency); env(g, t, 0.2, 0.005, 0.45); o.connect(g).connect(out); o.start(t); l.start(t); o.stop(t + 0.55); l.stop(t + 0.55); },
  sparkle() { const t = now(); [0, 4, 7, 12, 16].forEach((s, i) => tone(1318 * 2 ** (s / 12), 1318 * 2 ** (s / 12), t + i * 0.055, 0.055, 0.003, 0.35, 'sine', true)); },
  glint() { const f = 2093 * 2 ** ([0, 2, 4, 7, 9][(Math.random() * 5) | 0] / 12); tone(f, f, now(), 0.03, 0.002, 0.3, 'sine', true); },
  grow(p) { const f = 240 + 420 * p; tone(f, f * 1.12, now(), 0.05, 0.02, 0.1, 'triangle', true); },
  step() { const t = now(); tone(r(120, 150), 70, t, 0.25, 0.004, 0.07); hiss(t, 0.05, 0.003, 0.04, 'lowpass', 700); },
  hop() { tone(230, 560, now(), 0.14, 0.01, 0.17, 'triangle'); },
  land() { const t = now(); tone(150, 60, t, 0.32, 0.004, 0.13); hiss(t, 0.12, 0.004, 0.14, 'lowpass', 1100, 300); },
  whoosh(d = 0.4) { hiss(now(), 0.2, d * 0.45, d * 0.6, 'bandpass', 420, 1500, 0.8); },
  cheep() { const t = now(); for (let i = 0; i < 3; i++) tone(r(2700, 3300), r(3700, 4300), t + i * 0.1, 0.07, 0.006, 0.055, 'sine', true); },
  croak() { const t = now(), o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(74, t); o.frequency.linearRampToValueAtTime(98, t + 0.28); f.type = 'bandpass'; f.frequency.value = 640; f.Q.value = 2.4; env(g, t, 0.5, 0.02, 0.3); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.36); },
  squeak() { const t = now(); tone(900, 1600, t, 0.12, 0.01, 0.08, 'triangle'); tone(1500, 950, t + 0.1, 0.1, 0.01, 0.1, 'triangle'); },
  snore() { const t = now(); hiss(t, 0.09, 0.3, 0.35, 'bandpass', 300, 460, 3); tone(900, 700, t + 0.75, 0.04, 0.05, 0.25); },
  mouse() { const t = now(); for (let i = 0; i < 2 + Math.random() * 2; i++) tone(r(1900, 2500), r(2500, 3300), t + i * 0.085, 0.055, 0.008, 0.05, 'triangle'); },
  sweep() { hiss(now(), 0.13, 0.05, 0.16, 'bandpass', 2300, 1300, 0.8); },
  shutter() { const t = now(); hiss(t, 0.4, 0.001, 0.025, 'highpass', 2200); tone(170, 90, t, 0.2, 0.001, 0.04); hiss(t + 0.085, 0.3, 0.001, 0.035, 'highpass', 1600); tone(130, 70, t + 0.085, 0.2, 0.001, 0.05); },
  roll(n = 26) { const t = now(); for (let i = 0; i < n; i++) { const s = t + i * 0.055; hiss(s, 0.05 + i * 0.0045, 0.002, 0.05, 'bandpass', 1900, 1700, 0.7); } },
  tada() { const t = now(); for (const [f, d] of [[392, 0], [392, 0.13], [523.25, 0.28], [659.25, 0.28], [783.99, 0.28], [1046.5, 0.28]]) { const L = d < 0.2 ? 0.16 : 0.9; for (const c of [-4, 4]) { const o = ctx.createOscillator(), g = ctx.createGain(), q = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; q.type = 'lowpass'; q.frequency.setValueAtTime(700, t + d); q.frequency.linearRampToValueAtTime(2600, t + d + 0.06); q.frequency.linearRampToValueAtTime(1000, t + d + L); env(g, t + d, 0.045, 0.02, L); o.connect(q).connect(g).connect(out); g.connect(wet); o.start(t + d); o.stop(t + d + L + 0.1); } } hiss(t + 0.28, 0.12, 0.004, 1.1, 'highpass', 5200, 7000, 0.6, true); },
  splash() { const t = now(); hiss(t, 0.16, 0.02, 0.25, 'bandpass', 1500, 700, 0.8); for (let i = 0; i < 4; i++) tone(r(600, 1400), r(1200, 2400), t + r(0, 0.25), 0.03, 0.003, 0.05); },
  hum(i) { // the alpaca, content
    const t = now(), f = 196 * 2 ** ([0, 4, 7, 9, 7, 4, 5, 2][i % 8] / 12), g = ctx.createGain(), lp = ctx.createBiquadFilter(), v = ctx.createOscillator(), vg = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 620; v.frequency.value = 5.2; vg.gain.value = f * 0.012; v.connect(vg);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.09); g.gain.setValueAtTime(0.11, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 0.5);
    for (const [type, k, d] of [['sawtooth', 0.4, -5], ['triangle', 1, 4]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = d; vg.connect(o.frequency); q.gain.value = k; o.connect(q).connect(lp); o.start(t); o.stop(t + 0.55); } lp.connect(g).connect(out); g.connect(wet); v.start(t); v.stop(t + 0.55); },
  whip() { hiss(now(), 0.12, 0.03, 0.09, 'bandpass', 900, 2100, 1); },
};
/** Play an effect by name; quietly does nothing before the first touch. */
export function play(name, ...a) { if (!ready() || !sfx[name]) return; try { sfx[name](...a); } catch (e) { /* a lost sound is no harm */ } }

/* ---------- sounds that go on while a tool works ---------- */
function makeLoops() {
  const src = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); s.start(0, Math.random()); return b; };
  const add = (name, max, ...nodes) => { const g = ctx.createGain(); g.gain.value = 0; for (const n of nodes) n.connect(g); g.connect(out); loops[name] = { g, max, v: 0 }; return g; };
  const lfo = (rate, depth, target) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(target); o.start(); };
  { const b = src('bandpass', 3300, 0.7), a = ctx.createGain(); a.gain.value = 0.6; lfo(13, 0.35, a.gain); b.connect(a); add('comb', 0.13, a); }
  { add('spray', 0.16, src('highpass', 3600, 0.4)); }
  { const b = src('lowpass', 900, 0.5), hum = ctx.createOscillator(), hg = ctx.createGain(), hf = ctx.createBiquadFilter(); hum.type = 'sawtooth'; hum.frequency.value = 116; hf.type = 'lowpass'; hf.frequency.value = 520; hg.gain.value = 0.11; hum.connect(hf).connect(hg); hum.start(); add('dryer', 0.26, b, hg); loops.dryer.pitch = hum.frequency; }
  { add('shower', 0.13, src('bandpass', 2500, 0.45), src('highpass', 6000, 0.3)); }
  { const b = src('bandpass', 750, 1.1), a = ctx.createGain(); a.gain.value = 0.5; lfo(7, 0.45, a.gain); b.connect(a); add('scrub', 0.2, a); }
  { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), a = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 25; f.type = 'bandpass'; f.frequency.value = 170; f.Q.value = 0.8; a.gain.value = 0.7; lfo(0.75, 0.3, a.gain); o.connect(f).connect(a); o.start(); add('purr', 0.55, a); }
  { const b = src('bandpass', 5400, 1), a = ctx.createGain(); a.gain.value = 0.5; lfo(9, 0.4, a.gain); b.connect(a); add('steam', 0.05, a); }
}
/** Call every frame with how strongly each loop should sound (0..1). */
export function setLoops(v) {
  if (!ready()) return; const under = speaking ? 0.4 : 1; // tools go quiet while somebody talks
  for (const k in loops) { const l = loops[k], q = Math.min(1, v[k] || 0) * under; if (Math.abs(q - l.v) > 0.01) { l.g.gain.setTargetAtTime(q * l.max, now(), q > l.v ? 0.03 : 0.07); l.v = q; } }
}

/* ---------- voices ---------- */
export async function loadVoices(who) {
  if (waiting[who]) return;
  waiting[who] = true;
  try {
    index ??= await (await fetch('voices/index.json')).json();
    files[who] = await (await fetch(`voices/${who}.mp3`)).arrayBuffer();
    if (ctx) decode(who);
  } catch (e) { waiting[who] = false; }
}
function decode(who) {
  if (!files[who] || buffers[who]) return;
  const f = files[who]; files[who] = null;
  ctx.decodeAudioData(f, (b) => { buffers[who] = { b, env: loudness(b) }; }, () => {});
}
/** Loudness and brightness sixty times a second, to move the mouth with. */
function loudness(b) {
  const d = b.getChannelData(0), hop = Math.round(b.sampleRate / 60), n = Math.floor(d.length / hop), v = new Float32Array(n), z = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = i * hop, e = j + hop; j < e; j++) { s += d[j] * d[j]; if (j && (d[j] > 0) !== (d[j - 1] > 0)) c++; } v[i] = Math.min(1, Math.sqrt(s / hop) * 4.6); z[i] = c / hop; }
  return { v, z };
}
let speaking = null;
/** Has this animal's voice arrived yet? */
export const voiceReady = (who) => !!buffers[who];
export const has = (who, line) => !!(index && index[who] && index[who][line]);
/** Speak a line. Returns its length in seconds, or 0 if it cannot be played now. */
export function speak(who, line, volume = 1) {
  if (!ready() || !buffers[who] || !has(who, line)) return 0;
  hush();
  const [at, len] = index[who][line], s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffers[who].b; g.gain.value = 1.15 * volume; s.connect(g).connect(out); g.connect(wet); s.start(now() + 0.01, at, len);
  speaking = { s, g, who, at, start: now() + 0.01, len };
  return len;
}
export function hush() { if (!speaking) return; const k = speaking; speaking = null; try { k.g.gain.setTargetAtTime(0, now(), 0.03); k.s.stop(now() + 0.15); } catch (e) { /* already over */ } }
/** {open, bright} for the mouth of whoever is speaking, or null. */
export function mouthNow() {
  if (!speaking) return null;
  const t = now() - speaking.start; if (t > speaking.len) { speaking = null; return null; }
  const e = buffers[speaking.who].env, i = Math.max(0, Math.floor((speaking.at + t) * 60));
  return { open: Math.max(e.v[i] || 0, (e.v[i + 1] || 0) * 0.9), bright: e.z[i] || 0, who: speaking.who };
}
export const isSpeaking = () => !!mouthNow();

/* ---------- the little dance tune: plucked strings, a thump, a shaker and bells ---------- */
function pluck(f) { // Karplus-Strong
  const key = Math.round(f * 10); if (plucks[key]) return plucks[key];
  const sr = ctx.sampleRate, n = Math.floor(sr * 1.1), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.round(sr / f), ring = new Float32Array(p);
  for (let i = 0; i < p; i++) ring[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / p * Math.PI));
  let q = 0; for (let i = 0; i < n; i++) { const a = ring[q], c = ring[(q + 1) % p]; d[i] = a * Math.min(1, (n - i) / 3000); ring[q] = (a + c) * 0.4975; q = (q + 1) % p; }
  return (plucks[key] = b);
}
const TUNES = [
  { chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], tune: [12, null, 16, 19, null, 16, 12, null, 17, null, 21, 24, null, 21, 17, null, 19, 23, 26, 23, 19, null, 21, 23, 24, null, null, 24, null, null, null, null] },
  { chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], tune: [19, 16, null, 12, null, 14, 16, null, 16, 12, null, 9, null, 12, 14, null, 17, null, 17, 21, null, 19, 17, 16, 14, null, 19, 24, null, null, null, null] },
  { chords: [[0, 4, 7], [2, 5, 9], [7, 11, 14], [0, 4, 7]], tune: [12, 12, null, 14, 16, null, 16, null, 14, 14, null, 16, 17, null, 17, null, 19, null, 21, 19, 17, 16, 14, null, 12, null, 19, null, 24, null, null, null] },
];
/** Plays about 6.4 seconds of music; returns {beat, length} in seconds. */
export function dance() {
  const beat = 0.4, length = beat * 16; if (!ready()) return { beat, length };
  const T = TUNES[(Math.random() * TUNES.length) | 0], t0 = now() + 0.05, root = [261.63, 293.66, 246.94][(Math.random() * 3) | 0], bus = ctx.createGain(); bus.gain.value = 0.62; bus.connect(out); bus.connect(wet);
  const str = (f, t, v) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pluck(f); g.gain.value = v; s.connect(g).connect(bus); s.start(t); };
  const swing = (i) => t0 + (i >> 1) * beat + (i & 1) * beat * 0.6;
  for (let bar = 0; bar < 4; bar++) {
    const ch = T.chords[bar];
    for (let i = 0; i < 8; i++) { const t = swing(bar * 8 + i); if (bar === 3 && i > 3) continue; if (i % 4 === 0) str(root / 2 * 2 ** (ch[0] / 12), t, 0.7); if (i % 4 === 2) str(root / 2 * 2 ** ((ch[2] - 12) / 12), t, 0.55); if (i % 2 || i % 4 === 2) ch.forEach((n, j) => str(root * 2 ** (n / 12), t + j * 0.014, i % 2 ? 0.2 : 0.32)); hiss(t, i % 2 ? 0.035 : 0.055, 0.004, 0.045, 'highpass', 6200); if (i % 4 === 2) hiss(t, 0.11, 0.002, 0.07, 'bandpass', 1700, 1500, 0.8); if (i % 4 === 0) tone(120, 48, t, 0.3, 0.003, 0.12); }
  }
  T.tune.forEach((n, i) => { if (n === null) return; const f = root * 2 * 2 ** ((n - 12) / 12), t = swing(i); str(f, t, 0.5); tone(f * 2, f * 2, t, 0.035, 0.002, 0.4, 'sine', true); });
  return { beat, length };
}
