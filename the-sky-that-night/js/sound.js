// A quiet night, made from filtered noise: air moving, water against wood, and crickets when the season allows.

export class NightSound {
  constructor() { this.on = false; this.ctx = null; }
  /** Must be called from a tap. */
  start() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; this.ctx = new C(); this.build(); }
    this.ctx.resume(); this.on = true; this.out.gain.setTargetAtTime(0.55, this.ctx.currentTime, 1.4); this.lap(); return true;
  }
  stop() { this.on = false; clearTimeout(this.timer); if (this.ctx) { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 1800); } }
  hush(hidden) { if (!this.ctx || !this.on) return; if (hidden) { this.ctx.suspend(); clearTimeout(this.timer); } else { this.ctx.resume(); this.lap(); } }
  build() {
    const a = this.ctx, len = a.sampleRate * 6, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let brown = 0;
    for (let i = 0; i < len; i++) { brown = (brown + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = brown * 3.2; } for (let i = 0; i < 4000; i++) d[len - 4000 + i] = d[len - 4000 + i] * (1 - i / 4000) + d[i] * i / 4000;
    this.noise = buf; this.out = a.createGain(); this.out.gain.value = 0; this.out.connect(a.destination);
    const src = (rate, loop = true) => { const s = a.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate; return s; };
    // two slow winds, one on each side, breathing at different speeds
    for (const [pan, f, r, g] of [[-0.5, 260, 0.9, 0.55], [0.6, 520, 1.13, 0.26]]) {
      const s = src(r), bp = a.createBiquadFilter(), v = a.createGain(), p = a.createStereoPanner?.() || a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
      bp.type = 'lowpass'; bp.frequency.value = f; v.gain.value = g; if (p.pan) p.pan.value = pan; lfo.frequency.value = 0.043 * r; lg.gain.value = g * 0.55; lfo.connect(lg).connect(v.gain); s.connect(bp).connect(v).connect(p).connect(this.out); s.start(0, Math.random() * 4); lfo.start();
    }
    // crickets: a high tone cut into short pulses, far off
    this.crickets = a.createGain(); this.crickets.gain.value = 0; this.crickets.connect(this.out);
    for (const [f, trill, chirp, pan, g] of [[4150, 31, 0.92, -0.7, 0.016], [4480, 34, 0.71, 0.5, 0.011], [3920, 28, 1.13, 0.1, 0.007]]) {
      const o = a.createOscillator(), am = a.createGain(), gate = a.createGain(), t = a.createOscillator(), tg = a.createGain(), c = a.createOscillator(), cg = a.createGain(), shape = a.createWaveShaper(), p = a.createStereoPanner?.() || a.createGain();
      o.frequency.value = f; am.gain.value = 0.5; t.frequency.value = trill; tg.gain.value = 0.5; t.connect(tg).connect(am.gain); gate.gain.value = 0; c.frequency.value = chirp; const k = new Float32Array(129); for (let i = 0; i < 129; i++) { const x = i / 64 - 1; k[i] = Math.max(0, (x - 0.25) / 0.75) * g; } shape.curve = k; c.connect(shape).connect(gate.gain); if (p.pan) p.pan.value = pan;
      o.connect(am).connect(gate).connect(p).connect(this.crickets); o.start(); t.start(); c.start();
    }
  }
  /** Warm months in the place that is on screen, and dark. */
  season(lat, month, dark) {
    if (!this.ctx) return; const warm = Math.abs(lat) < 23 ? 1 : (lat > 0 ? [0, 0, 0, 0.2, 0.7, 1, 1, 1, 0.9, 0.35, 0, 0] : [1, 1, 0.8, 0.4, 0, 0, 0, 0, 0.1, 0.4, 0.8, 1])[month - 1] * (Math.abs(lat) > 62 ? 0 : 1);
    this.crickets.gain.setTargetAtTime(warm * (dark ? 1 : 0), this.ctx.currentTime, 1.5);
  }
  lap() {
    clearTimeout(this.timer); if (!this.on) return; const a = this.ctx, n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const t = a.currentTime + 0.05 + i * (0.24 + Math.random() * 0.2), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; s.playbackRate.value = 1.6 + Math.random(); f.type = 'bandpass'; f.frequency.setValueAtTime(420 + Math.random() * 280, t); f.frequency.exponentialRampToValueAtTime(900 + Math.random() * 500, t + 0.22); f.Q.value = 2.4; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.10 + Math.random() * 0.10, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 4, 0.6); }
    this.timer = setTimeout(() => this.lap(), 3200 + Math.random() * 6500);
  }
}
