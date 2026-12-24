/* The mouse who sweeps up, and always finds a use for the hair. */
import { Sprite } from './gl.js';
import { rnd, clamp, mix, ease, blob, oval, line, lin, rad, flick, inside, curve, box, TAU, pick } from './draw.js';
import { N, WIG0, LOOSE0, MAX_WIG } from './hair.js';
import { play } from './audio.js';

function paintMouse(c, m) {
  const run = m.running ? Math.sin(m.phase) : 0, bob = m.running ? Math.abs(Math.cos(m.phase)) * -3 : Math.sin(m.t * 2.6) * 0.6;
  line(c, [-10, -10, -26, -6, -36, -16 + Math.sin(m.t * 5) * 4, -48, -10 + Math.sin(m.t * 5 + 1) * 5], '#d98a94', 4);
  for (const s of [-1, 1]) { const l = s * run; line(c, [s * 5, -10, s * 5 + l * 9, -2 - Math.max(0, -l) * 5], '#7f6a80', 7); oval(c, s * 5 + l * 11 + 3, -1 - Math.max(0, -l) * 6, 7, 3.6, 0, '#eba4aa'); }
  c.save(); c.translate(0, bob);
  blob(c, [-15, -8, -16, -24, -9, -38, 7, -39, 14, -24, 13, -8, 0, -3], lin(c, -14, -36, 14, 0, '#c4aec2', '#9a829c', '#6e5a76'));
  blob(c, [-6, -30, 10, -31, 13.5, -20, 12.5, -7, 0, -4, -8, -7, -9, -20], lin(c, -6, -30, 10, -4, '#ffd85a', '#f0a52e')); box(c, -1, -18, 9, 7, 2, '#d9852a'); line(c, [-6, -30, -12, -27], '#f0a52e', 2.4);
  for (const [x, y, r] of [[-9, -60, 11], [9, -62, 9.5]]) { oval(c, x, y, r, r * 1.05, 0, lin(c, x - r, y - r, x + r, y + r, '#b9a2b8', '#7f6a84')); oval(c, x + 1, y + 1.5, r * 0.66, r * 0.7, 0, '#f0a9b2'); }
  blob(c, [-13, -46, -9, -58, 3, -61, 12, -55, 24, -44, 23, -39, 10, -34, -6, -35], lin(c, -10, -60, 14, -32, '#cfbacd', '#a38ba4', '#7c6782'));
  oval(c, 8, -40, 5, 3.2, 0, 'rgba(240,120,130,.45)'); oval(c, 24.5, -42.5, 3.8, 3.4, 0, '#e2607a'); oval(c, 23.5, -44, 1.2, 0.9, 0, '#fff');
  if (Math.sin(m.t * 1.7) > 0.985) line(c, [6, -48, 12, -48], '#2a1826', 2.2); else { oval(c, 9, -48.5, 3.6, 4.4, 0, '#2a1826'); oval(c, 7.9, -50.2, 1.4, 1.5, 0, '#fff'); }
  for (const d of [-3, 0, 3]) line(c, [17, -40 + d * 0.5, 31, -40 + d * 1.6], 'rgba(255,255,255,.7)', 0.9);
  c.restore();
}
function paintBroom(c) {
  box(c, -2, -46, 4, 60, 2, lin(c, -2, 0, 2, 0, '#f0c27a', '#b87a34')); box(c, -7, 12, 14, 6, 2, '#d9452f');
  for (let i = 0; i < 17; i++) { const u = i / 16 * 2 - 1; flick(c, u * 5, 17, u * 14, 37 - Math.abs(u) * 3, u * 0.05, 1.9, ['#ffe08a', '#e9b84a', '#c98f2c'][i % 3]); } line(c, [-9, 25, 9, 25], '#d9452f', 1.6);
}
/** Wigs. Each gives, for u in -1..1 and luck v, how one lock grows from the mouse's head. */
const WIGS = [
  (u, v) => ({ x: u * 13, y: -10 + u * u * 8, ang: -1.57 + u * 0.35, len: 34 + v * 16, grav: 0.05, stiff: 0.3, wob: 0.2 }),                    // tower
  (u, v) => ({ x: u * 13, y: -10 + u * u * 8, from: -1.57 + u, ang: u > 0 ? 1.5 : -4.64, over: 0.4, len: 48 + v * 20, grav: 0.9, stiff: 0.09, wob: 0.3 }),       // long and flowing
  (u, v) => ({ x: u * 13, y: -8 + u * u * 8, ang: -1.57 + u * 1.7, len: 24 + v * 9, grav: 0.1, stiff: 0.2, curl: 1, curlR: 3.4, curlF: 0.7, wob: 0.2 }),       // a great round curly one
  (u, v) => ({ x: u * 3.5 - 2, y: -13 + v * 4, ang: -1.57 + u * 0.18, len: 26 + v * 14, grav: 0.02, stiff: 0.4, wob: 0.05 }),                                   // mohican
  (u, v) => (Math.abs(u) > 0.5 ? { x: Math.sign(u) * 14, y: -4, ang: Math.sign(u) * 0.7 + (u < 0 ? Math.PI : 0), len: 26 + v * 16, grav: 0.8, stiff: 0.1, wob: 0.3 } : { x: u * 22, y: -11, ang: u > 0 ? 0.2 : 2.9, bend: u > 0 ? 0.8 : -0.8, len: 16 + v * 6, grav: 0.4, stiff: 0.2 }), // bunches
  (u, v) => ({ x: 17 + u * 3, y: 7, ang: u > 0 ? 0.35 : 2.8, bend: u > 0 ? -1.3 : 1.3, len: 17 + v * 9, grav: 0.05, stiff: 0.4, wob: 0.05 }),                       // a moustache
  (u, v) => ({ x: 8 + u * 12, y: 11 - u * u * 3, ang: 1.57 - u * 0.25, len: 26 + v * 16, grav: 0.8, stiff: 0.14, wob: 0.3 }),                                     // a beard
];

export class Mouse {
  constructor(gl, hair, density) {
    this.hair = hair; this.sp = new Sprite(gl, [-54, -76, 40, 6], density, null, false); this.broom = new Sprite(gl, [-18, -50, 18, 42], density, paintBroom).freeze();
    Object.assign(this, { x: 0, y: 0, dir: -1, phase: 0, t: 0, running: false, home: true, out: false, sweepA: 0, script: null, hopY: 0, k: 1, wigStyle: -1, look: 0, nudge: 0 });
    this.H = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, flip: 1, spin: 0, free: true };
  }
  get busy() { return !!this.script; }
  headAt() { const b = this.running ? Math.abs(Math.cos(this.phase)) * -3 : 0; this.H.x = this.x + 1 * this.dir * this.k; this.H.y = this.y + (-48 + b) * this.k; this.H.flip = this.dir; this.H.sx = this.H.sy = this.k; }
  wear(style, colours) {
    const h = this.hair; this.wigStyle = style; h.wig = 0; if (style < 0) return; const f = WIGS[style % WIGS.length];
    for (let i = 0; i < MAX_WIG; i++) {
      const u = (i / (MAX_WIG - 1)) * 2 - 1, c = pick(colours).map((v) => v + rnd(-10, 10)), o = f(u, rnd());
      h.addLock({ lock: 4.5, wid: 0.75, shade: rnd(0.85, 1.08), shine: 0.6, ...o, colour: (t) => [c[0] * (0.7 + 0.45 * t), c[1] * (0.7 + 0.45 * t), c[2] * (0.7 + 0.45 * t)] }, WIG0 + i);
    }
    h.wig = MAX_WIG; this.headAt(); h.settle(WIG0, WIG0 + h.wig, this.H);
  }
  /** place: function giving the pigeonhole in world units; run: {left, right, floor} */
  call(place, area) { if (this.script) return; this.script = this.work(place, area); play('mouse'); }
  *walk(x, speed) { this.running = true; this.dir = x > this.x ? 1 : -1; let step = 0; while (Math.abs(x - this.x) > 2) { const dt = yield; const d = Math.min(Math.abs(x - this.x), speed * dt); this.x += this.dir * d; this.phase += d * 0.16; if ((this.phase / Math.PI | 0) !== step) { step = this.phase / Math.PI | 0; if (step % 2) play('step'); } } this.running = false; }
  *jump(x, y, k, high, time) { const x0 = this.x, y0 = this.y, k0 = this.k; play('hop'); let t = 0; while (t < 1) { t = Math.min(1, t + (yield) / time); this.x = mix(x0, x, t); this.y = mix(y0, y, t) - Math.sin(t * Math.PI) * high; this.k = mix(k0, k, t); this.dir = x > x0 ? 1 : -1; } play('step'); }
  *pause(s) { while (s > 0) s -= yield; }
  *work(place, area) {
    const h = this.hair, [hx, hy, hk] = place(), fl = area.floor; this.home = false; this.out = true;
    const lying = []; for (let r = 0; r < h.looseTop; r++) if (h.state[r]) lying.push(r);
    yield* this.jump(clamp(hx - 26, area.left + 40, area.right - 40), fl, 0.95, 70, 0.42);
    if (!lying.length) { // nothing to do: a twirl with the broom, and home again
      yield* this.pause(0.25); for (let i = 0; i < 4; i++) { this.dir *= -1; this.sweepA = i % 2 ? 0.5 : -0.5; play(i % 2 ? 'mouse' : 'whip'); yield* this.pause(0.22); } this.sweepA = 0; yield* this.pause(0.2);
    } else {
      let lo = 1e9; for (const r of lying) for (let i = 0; i < N; i += 4) lo = Math.min(lo, h.x[(LOOSE0 + r) * N + i]);
      yield* this.walk(clamp(lo - 34, area.left - 30, area.right - 120), 520); yield* this.pause(0.12);
      this.dir = 1; const end = clamp(hx - 52, area.left + 100, area.right - 60), load = new Map(), cols = []; let beat = 0, n = 0, reach = 4;
      const gather = () => { // everything the broom has reached rolls along in front of it
        const bx = this.x + 40 * this.k;
        for (let r = 0; r < h.looseTop; r++) {
          if (!h.state[r]) continue; const k0 = (LOOSE0 + r) * N; let q = load.get(r);
          if (!q) { const mx = h.x[k0 + 6]; if (mx > bx + reach && h.state[r] !== 1) continue; if (mx > bx + reach || h.y[k0 + 6] < fl - 150) continue; n++; const a = rnd(TAU), d = Math.sqrt(rnd()) * Math.min(38, 7 + Math.sqrt(n) * 1.75); q = [22 + Math.cos(a) * d * 0.95 + d * 0.2, 6 - Math.abs(Math.sin(a)) * d * 1.15, rnd(-0.12, 0.12)]; load.set(r, q); h.state[r] = 3; if (cols.length < 40 || rnd() < 0.1) { const k = (k0 + 7) * 4; cols.push([h.col[k], h.col[k + 1], h.col[k + 2]]); } }
          const dx = (bx + q[0] - h.x[k0 + 6]) * 0.3, dy = (fl + q[1] - h.y[k0 + 6]) * 0.3; const ca = Math.cos(q[2]), sa = Math.sin(q[2]), cx = h.x[k0 + 6], cy = h.y[k0 + 6];
          for (let i = 0; i < N; i++) { const k = k0 + i, X = h.x[k] - cx, Y = h.y[k] - cy; h.x[k] = h.px[k] = cx + X * ca - Y * sa + dx; h.y[k] = h.py[k] = Math.min(fl + 14, cy + (X * sa + Y * ca) * 0.995 + dy); }
        }
        h.heap.fill(0);
      };
      this.running = true;
      while (this.x < end) { const dt = yield; beat += dt * 9; this.sweepA = Math.sin(beat) * 0.45; const v = 120 + 110 * Math.max(0, Math.sin(beat)); this.x += v * dt; this.phase += v * dt * 0.13; if (Math.sin(beat) > 0.9 && !this.swept) { play('sweep'); this.swept = true; } if (Math.sin(beat) < 0) this.swept = false; gather(); }
      this.running = false; this.sweepA = 0; reach = 999; for (let i = 0; i < 26; i++) { yield; gather(); } // and the last bits by the wall
      // whoosh: the whole heap goes into the pigeonhole
      play('whoosh', 0.35); let t = 0; while (t < 0.55) { t += yield; for (const r of load.keys()) { const k0 = (LOOSE0 + r) * N, q = 0.1 + 0.5 * t; for (let i = 0; i < N; i++) { const k = k0 + i; h.x[k] += (this.x - h.x[k]) * q; h.y[k] += (this.y - 34 - h.y[k]) * q; h.px[k] = h.x[k]; h.py[k] = h.y[k]; } } }
      for (const r of load.keys()) h.state[r] = 0; let top = 0; for (let r = 0; r < h.looseTop; r++) if (h.state[r]) top = r + 1; h.looseTop = top;
      if (cols.length) { const s = n < 14 ? pick([5, 6]) : ((this.wigStyle + 1 + ((rnd(3)) | 0)) % WIGS.length + WIGS.length) % WIGS.length; this.wear(s === this.wigStyle ? (s + 1) % WIGS.length : s, cols); this.onWig && this.onWig(s, cols); }
      this.puff = 1; play('pop', 1.4); this.dir = -1; yield* this.pause(0.3);
      for (let i = 0; i < 3; i++) { this.nudge = 1; play(i === 1 ? 'mouse' : 'step'); yield* this.pause(0.2); this.dir *= -1; } yield* this.pause(0.35); // showing off
    }
    const [x2, y2, k2] = place(); yield* this.jump(x2, y2, k2, 60, 0.42); this.home = true; this.out = false; this.dir = -1; this.script = null; play('put');
  }
  update(dt, place) {
    this.t += dt; this.nudge *= Math.exp(-dt * 8); this.puff = Math.max(0, (this.puff || 0) - dt);
    if (this.script) this.script.next(dt); else { const [x, y, k] = place(); this.x = x; this.y = y; this.k = k; }
    this.headAt(); if (this.hair.wig) this.hair.stepRooted(WIG0, WIG0 + this.hair.wig, this.H, 1);
  }
  draw(P, hp, o) {
    const k = this.k, sy = k * (1 + this.nudge * 0.16 * Math.sin(this.t * 40));
    const key = this.running ? this.phase * 3 | 0 : (this.t * 14) | 0; if (key !== this.key) { this.key = key; this.sp.paint((c) => paintMouse(c, this)); }
    if (!this.home) P.draw(this.broom, this.x + this.dir * 19 * k, this.y - 24 * k, this.dir * (0.25 + this.sweepA) * -1, k, k);
    P.draw(this.sp, this.x, this.y, 0, this.dir * k, sy);
    if (this.hair.wig) hp.draw(P, WIG0, WIG0 + this.hair.wig, { kids: o.kids, segs: this.wigStyle === 2 ? 26 : 12, ball: [this.H.x, this.H.y, 34, 0.7] });
  }
}
