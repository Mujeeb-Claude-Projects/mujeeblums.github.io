/* Sound, all synthesised, off until asked for. */
let ac = null, out = null, on = false, noise = null; const loops = {};
const ctx = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .55; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume(); return ac; };
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function hiss(t, dur, f, q, p, type = 'bandpass', a = .004) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, a, p, dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .1); }
function tone(t, f, dur, p, type = 'sine', a = .003) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; env(g, t, a, p, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .1); return o; }
const FX = {
  ring(t) { for (let i = 0; i < 26; i++) { const q = t + i * .046; tone(q, i % 2 ? 1290 : 1610, .16, .05, 'sine', .002); tone(q, i % 2 ? 3480 : 4230, .06, .012); } },
  pencil(t) { hiss(t, .05 + Math.random() * .05, 3600 + Math.random() * 900, 1.2, .09); },
  tick(t) { hiss(t, .02, 2600, 4, .16); tone(t, 210, .03, .05, 'triangle'); },
  type(t) { hiss(t, .03, 1900, 2, .24); tone(t, 140, .05, .1, 'triangle'); },
  paper(t) { hiss(t, .2, 2400, .6, .10, 'bandpass', .05); hiss(t + .07, .12, 4200, .8, .05, 'bandpass', .03); },
  drawer(t) { hiss(t, .34, 330, 1, .24, 'lowpass', .08); tone(t + .32, 88, .14, .22, 'triangle'); hiss(t + .32, .05, 900, 1, .2); },
  stamp(t) { tone(t, 96, .12, .34, 'triangle'); hiss(t, .06, 700, .8, .26); },
  hang(t) { hiss(t, .04, 1200, 2, .26); tone(t, 180, .07, .13, 'triangle'); tone(t + .05, 1500, .3, .018); },
  creak(t) { const o = tone(t, 74, .6, .10, 'sawtooth', .06); o.frequency.linearRampToValueAtTime(61, t + .6); hiss(t, .5, 260, 6, .08, 'bandpass', .1); },
  bolt(t) { tone(t, 58, .7, .5, 'triangle'); hiss(t, .09, 1500, .7, .4); tone(t + .01, 640, .5, .06, 'square'); },
  weld(t) { for (let i = 0; i < 14; i++) hiss(t + i * .045 + Math.random() * .02, .03, 5200 + Math.random() * 2400, 1, .035 + Math.random() * .04, 'highpass'); }
};
export const sfx = (n, d = 0) => { if (on && FX[n]) { const a = ctx(); FX[n](a.currentTime + d); } };
export function wind(level) { // 0 stops; 1 is a whole gale
  if (!on) { loops.want = level; return; } loops.want = level; const a = ctx();
  if (!loops.wind && level > 0) { const s = a.createBufferSource(), f = a.createBiquadFilter(), f2 = a.createBiquadFilter(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; f2.type = 'bandpass'; f2.frequency.value = 330; f2.Q.value = 1.6; l.frequency.value = .13; lg.gain.value = 130; l.connect(lg).connect(f2.frequency); g.gain.value = 0; s.connect(f).connect(f2).connect(g).connect(out); s.start(); l.start(); loops.wind = { g, f }; }
  if (loops.wind) { loops.wind.g.gain.setTargetAtTime(level * .7, a.currentTime, .8); loops.wind.f.frequency.setTargetAtTime(300 + level * 700, a.currentTime, .8); }
}
export function setSound(v) { on = v; if (on) { ctx(); out.gain.setTargetAtTime(.55, ac.currentTime, .05); if (loops.want) wind(loops.want); } else if (ac) { out.gain.setTargetAtTime(0, ac.currentTime, .05); } }
export const soundOn = () => on;
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume(); });
