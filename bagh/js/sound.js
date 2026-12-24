/* Quiet garden sounds, made on the spot: water, sparrows, a dove, crickets, a cat. No music and no recitation. */
import { S } from './state.js';
let A = null, out, nz, pourG, cricG;
const on = () => A && !S.mute;
export function wake() {
  if (A) { if (A.state === 'suspended') A.resume(); return; }
  try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  out = A.createGain(); out.gain.value = S.mute ? 0 : .8; const lim = A.createDynamicsCompressor(); out.connect(lim).connect(A.destination);
  nz = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = A.createBufferSource(); src.buffer = nz; src.loop = true; const f1 = A.createBiquadFilter(), f2 = A.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = .7; f2.type = 'bandpass'; f2.frequency.value = 2600; f2.Q.value = 1.4; pourG = A.createGain(); pourG.gain.value = 0; const lfo = A.createOscillator(), lg = A.createGain(); lfo.frequency.value = 7.3; lg.gain.value = 420; lfo.connect(lg).connect(f1.frequency); lfo.start(); src.connect(f1).connect(pourG); src.connect(f2).connect(pourG); pourG.connect(out); src.start();
  cricG = A.createGain(); cricG.gain.value = 0; const c = A.createOscillator(), cg = A.createGain(), m = A.createOscillator(), mg = A.createGain(), m2 = A.createOscillator(), m2g = A.createGain(); c.frequency.value = 4150; cg.gain.value = 0; m.type = 'square'; m.frequency.value = 27; mg.gain.value = .5; m2.frequency.value = .8; m2g.gain.value = .5; c.connect(cg); m.connect(mg).connect(cg.gain); const g3 = A.createGain(); g3.gain.value = .5; m2.connect(m2g).connect(g3.gain); cg.connect(g3).connect(cricG).connect(out); c.start(); m.start(); m2.start();
}
document.addEventListener('visibilitychange', () => { if (A) document.hidden ? A.suspend() : A.resume(); });
export const mute = v => { if (out) out.gain.setTargetAtTime(v ? 0 : .8, A.currentTime, .05); };
export const pour = v => { if (A) pourG.gain.setTargetAtTime(v ? .16 : 0, A.currentTime, .08); };
export const night = v => { if (A) cricG.gain.setTargetAtTime(v * .012, A.currentTime, 1.5); };
function tone(f0, f1, dur, vol, type = 'sine', at = 0, att = .012) { if (!on()) return; const t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
function hush(f, qv, dur, vol, at = 0) { if (!on()) return; const t = A.currentTime + at, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nz; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = qv; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur); }
const r = (a, b) => a + Math.random() * (b - a);
export const chirp = (v = 1) => { const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { const f = r(3300, 4400), a = i * r(.12, .2); tone(f, f * 1.28, .035, .035 * v, 'sine', a, .006); tone(f * 1.28, f * .82, .06, .045 * v, 'sine', a + .034, .004); } };
export const coo = (v = 1) => { [[0, .16, 460, 500], [.22, .30, 520, 470], [.60, .16, 480, 455], [.84, .16, 470, 445]].forEach(([a, d, x, y]) => tone(x, y, d, .06 * v, 'sine', a, .05)); };
export const wings = () => { for (let i = 0; i < 5; i++) hush(700, .8, .05, .07, i * .062); };
export const grain = () => { for (let i = 0; i < 16; i++) hush(r(3000, 6500), 3, .03, r(.03, .09), .25 + Math.random() * .35); };
export const bloom = () => { hush(r(1500, 2200), 2.2, .12, .035); };
export const snip = () => { hush(3800, 2, .04, .12); hush(900, 2, .06, .10, .05); };
export const drop = () => tone(r(700, 1100), r(1300, 1900), .07, .035);
export const lamp = v => { hush(2600, 1, .05, .10); if (v) hush(500, .7, .5, .10, .06); };
export const tick = () => { tone(1500, 900, .035, .05, 'triangle', 0, .002); hush(3200, 2, .02, .07); };
export const end = () => { tick(); tone(620, 470, .30, .06, 'triangle', .07, .01); };
export const knock = () => [0, .2, .4].forEach(a => { tone(210, 120, .09, .22, 'triangle', a, .003); hush(420, 1.5, .05, .16, a); });
export function purr() { if (!on()) return; const t = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), m = A.createOscillator(), mg = A.createGain(), e = A.createGain(); s.buffer = nz; s.loop = true; b.type = 'lowpass'; b.frequency.value = 210; g.gain.value = .5; m.frequency.value = 24; mg.gain.value = .5; m.connect(mg).connect(g.gain); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.55, t + .4); e.gain.setValueAtTime(.55, t + 1.5); e.gain.linearRampToValueAtTime(.12, t + 1.8); e.gain.linearRampToValueAtTime(.5, t + 2.2); e.gain.linearRampToValueAtTime(0, t + 3.6); s.connect(b).connect(g).connect(e).connect(out); s.start(t); m.start(t); s.stop(t + 3.7); m.stop(t + 3.7); }
