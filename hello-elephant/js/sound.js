// Voice and sounds. Nothing plays until the first touch; the voice never talks over itself.
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

export class Sound {
  constructor() { this.fxd = {}; this.vod = {}; this.buf = {}; this.clock = () => 0; this.voiceEnd = -1; this.muted = false; try { this.muted = localStorage.getItem('hello-elephant-mute') === '1'; } catch { } this.last = {}; this.step = 0; }
  async load() { const [f, v] = await Promise.all(['audio/fx.json', 'audio/voice.json'].map(async u => (await fetch(u)).json())); this.fxd = f; this.vod = v; await this.warm(); }
  // Everything is unpacked while the page loads, three clips at a time and the first scene first, so the first touch has nothing to wait for.
  async warm() {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c; try { c = new O(1, 1, 44100); this.wind = this.breezeBuffer(44100); } catch { this.cold = true; if (this.ctx) this.decode(); return; }
    const all = [...Object.keys(this.fxd).map(k => 'f_' + k), ...Object.keys(this.vod).map(k => 'v_' + k)], first = ['v_peek1', 'f_whoosh', 'f_giggle', 'f_giggle2', 'f_giggle3', 'v_hello1', 'f_boop', 'f_hoo', 'f_mar', 'f_sunny'];
    const list = [...first, ...all], one = async () => { for (let k; (k = list.shift());) { const d = (k[0] === 'f' ? this.fxd : this.vod)[k.slice(2)]; if (!d || this.buf[k]) continue; this.buf[k] = 'wait'; try { this.ready(k, await c.decodeAudioData(bytes(d[1]))); } catch { } } };
    await Promise.all([one(), one(), one()]);
  }
  ready(k, b) { this.buf[k] = b; if (this.ctx && this.queued?.k === k && performance.now() - this.queued.at < 700) this.start(b, this.queued.o); }
  // must be called from a finger
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => { }); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.95; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.22; this.out.connect(k).connect(c.destination); this.duck = c.createGain(); this.duck.connect(this.out); c.resume(); if (this.cold) this.decode(); this.breeze(); } catch { this.ctx = null; }
  }
  decode() { for (const [set, d] of [['f_', this.fxd], ['v_', this.vod]]) for (const k in d) if (!this.buf[set + k]) { this.buf[set + k] = 'wait'; this.ctx.decodeAudioData(bytes(d[k][1])).then(b => this.ready(set + k, b)).catch(() => { }); } }
  start(b, { v = 1, r = 1, d = 0, pan = 0, voice = false } = {}) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = v; s.connect(g); let n = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; } n.connect(voice ? this.out : this.duck); s.start(c.currentTime + d); if (voice) this.voice = s; return s;
  }
  fx(k, o = {}) {
    if (k === 'giggle') k = ['giggle', 'giggle2', 'giggle3'][Math.floor(Math.random() * 3)];
    const now = this.clock(); if (now - (this.last[k] ?? -9) < 0.05 && !o.d) return; this.last[k] = now; (this.log || (this.log = [])).push(k); if (!this.ctx || this.ctx.state !== 'running') return;
    const b = this.buf['f_' + k]; if (b && b !== 'wait') this.start(b, { r: 0.96 + Math.random() * 0.08, ...o });
  }
  note(i) { const n = i ?? (this.step = (this.step + 1 + Math.floor(Math.random() * 2)) % SCALE.length); if (!this.ctx) return; const b = this.buf.f_mar; if (b && b !== 'wait') this.start(b, { v: 0.55, r: 2 ** (SCALE[n % SCALE.length] / 12) }); }
  // returns how long it takes, in seconds
  say(k) {
    const d = this.vod[k]?.[0] ?? 1.2; this.voiceEnd = this.clock() + d; (this.said || (this.said = [])).push([+this.clock().toFixed(1), k]);
    if (this.ctx) { const b = this.buf['v_' + k], c = this.ctx.currentTime; this.duck.gain.cancelScheduledValues(c); this.duck.gain.setTargetAtTime(0.55, c, 0.05); this.duck.gain.setTargetAtTime(1, c + d, 0.25); if (b && b !== 'wait') this.start(b, { voice: true }); else this.queued = { k: 'v_' + k, at: performance.now(), o: { voice: true } }; } return d;
  }
  get talking() { return this.clock() < this.voiceEnd; }
  hush() { try { this.voice?.stop(); } catch { } this.voiceEnd = -1; }
  breezeBuffer(rate) { const n = rate * 6, b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: rate }), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = l * Math.min(1, i / 9000, (n - i) / 9000); } return b; }
  breeze() { // a very quiet wind
    const c = this.ctx, b = this.wind || this.breezeBuffer(c.sampleRate), s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5; const g = c.createGain(); g.gain.value = 0.16; s.connect(f).connect(g).connect(this.duck); s.start();
  }
  setMuted(m) { this.muted = m; try { localStorage.setItem('hello-elephant-mute', m ? '1' : '0'); } catch { } if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.95, this.ctx.currentTime, 0.05); }
  pause(p) { if (!this.ctx) return; (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => { }); }
}
