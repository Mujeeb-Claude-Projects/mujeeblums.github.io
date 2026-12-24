/* The hand: which tool is held, how it moves with the finger, and what it does to the hair.
   The tool is held a little above the finger, so that small fingers do not hide what happens. */
import { N } from './hair.js';
import { CANS, rainbowAt } from './toolart.js';
import { clamp, mix, rnd, pick, TAU } from './draw.js';
import { drawTool, mouseHome } from './main.js';
import * as audio from './audio.js';
import { play } from './audio.js';

/* How far above a finger (in screen pixels) and above a mouse arrow the working end sits. */
const LIFT = { comb: [44, 0], scissors: [46, 4], potion: [92, 46], dryer: [34, 0], curler: [48, 0], sponge: [34, 0], shower: [112, 78], can: [50, 0] };
const TAU2 = Math.PI * 2, turnTo = (a, b, q) => a + ((((b - a) % TAU2) + Math.PI * 3) % TAU2 - Math.PI) * q;

export class Hand {
  constructor(G) { this.G = G; this.id = null; this.down = null; this.pets = new Set(); this.x = this.y = this.px = this.py = 0; this.k = 1; this.rot = 0; this.flip = 1; this.heading = Math.PI / 2; this.speed = 0; this.open = 0.18; this.phase = 0; this.idle = 9; this.pause = 0; this.wiggle = 0; this.snout = 0; this.wasWet = 0; this.aim = [0, 1]; this.power = 0; this.cutTally = 0; this.shakeIn = 0; this.gone = []; }
  get kind() { return this.id && this.id.startsWith('can') ? 'can' : this.id; }
  cellPoint(cell) { const L = this.G.L; return [(cell.x + cell.w / 2 - L.cx) / L.s, (cell.y + cell.h / 2 - L.cy) / L.s]; }

  take(id, cell) {
    this.lift(this.down); if (this.id) play('put'); this.id = id; [this.x, this.y] = this.cellPoint(cell); this.px = this.x; this.py = this.y; this.k = 0.55; this.rot = 0; this.flip = 1; this.idle = 0; this.fresh = true; play('pick');
    if (id === 'scissors') play('snip'); if (id === 'can7') play('sparkle'); this.G.cust && !this.G.busy && this.G.cust.feel('curious', 1.2);
  }
  putBack() { if (!this.id) return; this.lift(this.down); this.id = null; play('put'); }
  restSpot() { const L = this.G.L, away = this.G.mouse?.out ? -1 : 1; return L.tall ? [away > 0 ? L.x1 - 50 : L.x0 + 46, 250] : [236 * away, 226]; } // out of the way of the broom
  home() { this.lift(this.down); if (this.id) [this.x, this.y] = this.restSpot(); }
  rest() { this.lift(this.down); this.idle = 9; this.pets.clear(); }
  releaseAll() { this.lift(this.down); this.pets.clear(); audio.setLoops({}); }

  press(p) {
    if (!this.id) { this.petStart(p); return; }
    this.down = p; this.idle = 0; const [x, y] = this.target(p); if (Math.hypot(x - this.x, y - this.y) > 120) { this.x = mix(this.x, x, 0.72); this.y = mix(this.y, y, 0.72); } this.first = true; this.travel = 0;
    if (this.kind === 'scissors') this.phase = 0;
  }
  lift(p) { if (!p || this.down !== p) return; this.down = null; this.idle = 0; if (this.kind === 'shower' && this.soaked > 0.25) this.shakeIn = 0.75; this.power = Math.min(this.power, 1); }
  target(p) { const o = LIFT[this.kind] || [30, 0], L = this.G.L; return [clamp(p.x, L.x0 - 10, L.x1 + 10), Math.max(L.y0 - 10, p.y - (p.touch ? o[0] : o[1]) / L.s)]; }
  /** Where the customer should look, if there is something worth looking at. */
  focus() { if (this.down || (this.id && this.idle < 1.4)) return [this.x, this.y]; for (const p of this.pets) return [p.x, p.y]; return null; }

  /* ---------- a bare finger: stroking, tickling, poking ---------- */
  petStart(p) { p.mode = 'pet'; p.lx = p.x; p.ly = p.y; p.stroke = 0; this.pets.add(p); }
  petEnd(p, tap) { this.pets.delete(p); if (tap) this.poke(p.x, p.y); }
  poke(x, y) {
    const { cust: c, hair: h, fx, talk, L } = this.G; if (!c) return; this.warm(x, y, 0.6);
    const [lx, ly] = c.toLocal(x, y), [nx, ny, nr] = c.A.nose, bodyY = y - c.at.y, inBody = c.A.id === 'puff' ? bodyY > 74 && Math.abs(x) < 40 : bodyY > 78 && bodyY < 212 && Math.abs(x) < 104, feet = c.A.id === 'puff' ? inBody : bodyY > 206 && bodyY < 256 && Math.abs(x) < 72;
    if (Math.hypot(lx - nx, ly - ny) < nr + 6) { play('boing'); c.feel('cross', 0.9); c.bump(-2.4); setTimeout(() => { c.feel('laugh', 1.3); talk.tickle(); }, 420); return; }
    if (feet || inBody) { this.tickle(c, talk); return; }
    if (Math.hypot(lx / 1.1, ly) < c.A.radius) { play('pop', 1.1); c.bump(-1.6); c.feel('happy', 1.2); c.ear[lx < 0 ? 0 : 1] = 1; h.burst(x, y, 1, 0.3); return; }
    if (h.cover(x, y, 14, 0) > 2) { play('pop', 0.8); h.burst(x, y, 1.6, 0.4); c.feel('happy', 1); return; }
    let kicked = 0; for (let r = 0; r < h.looseTop; r++) { const k = (816 + r) * N + 6; if (h.state[r] && Math.hypot(h.x[k] - x, h.y[k] - y) < 46) { h.wake(r); for (let i = 0; i < N; i++) { const q = k - 6 + i; h.py[q] = h.y[q] + rnd(2, 5); h.px[q] = h.x[q] - (h.x[q] - x) * 0.09 + rnd(-1, 1); } kicked++; } }
    if (kicked) { play('whoosh', 0.18); h.heap.fill(0); return; }
    play('glint'); fx.burst('spark', x, y, 5, 50, { size: 6, life: 0.5, drag: 0.92, c: [255, 240, 190] }); // plain wall: it twinkles
  }
  tickle(c, talk) { c.kick = 1; c.feel('laugh', 1.4); c.bump(rnd(-2, 2)); c.lean += rnd(-0.12, 0.12); play('squeak'); talk.tickle(); }

  /* ---------- every step ---------- */
  update(dt) {
    const G = this.G, { hair: h, cust: c, fx, talk } = G, T = c.T, loops = {}, busy = !!G.busy; this.pause = Math.max(0, this.pause - dt); this.wiggle = Math.max(0, this.wiggle - dt * 2);
    for (const p of this.pets) {
      const dx = p.x - p.lx, dy = p.y - p.ly, d = Math.hypot(dx, dy); if (d > 0.4) {
        const n = Math.min(5, Math.ceil(d / 12)); let met = 0; for (let i = 1; i <= n; i++) met += h.comb(p.lx + dx * i / n, p.ly + dy * i / n, dx / n, dy / n, 34, 0.5, T, 0);
        if (met > 3) { loops.comb = Math.max(loops.comb || 0, Math.min(0.4, d * 0.05)); this.warm(p.x, p.y, dt * 0.8); if (!busy) c.feel('bliss', 0.5); }
        const by = p.y - c.at.y; if (!busy && by > 84 && by < 256 && Math.abs(p.x) < 100 && met < 3) { p.stroke += d; if (p.stroke > 60) { p.stroke = 0; this.tickle(c, talk); } }
        p.lx = p.x; p.ly = p.y;
      }
    }
    let wind = null;
    if (this.id) {
      this.px = this.x; this.py = this.y;
      if (this.down) {
        const [x, y] = this.target(this.down); this.x += (x - this.x) * 0.5; this.y += (y - this.y) * 0.5; this.idle = 0; this.k += (1 - this.k) * 0.25;
      } else {
        this.idle += dt; if (this.idle > 0.9 || this.fresh) { const [x, y] = this.restSpot(), q = this.fresh && this.idle < 0.2 ? 0.02 : 0.09; this.x += (x - this.x) * q; this.y += (y + Math.sin(G.time * 2) * 4 - this.y) * q; this.k += (0.86 - this.k) * 0.1; } if (this.idle > 0.9) this.fresh = false;
      }
      const dx = this.x - this.px, dy = this.y - this.py, v = Math.hypot(dx, dy); this.speed += (v - this.speed) * 0.3; if (v > 0.8 && this.down) this.heading = turnTo(this.heading, Math.atan2(dy, dx), Math.min(0.3, v * 0.05));
      if (this.first) { this.px = this.x; this.py = this.y; }
      const act = this[this.kind]; wind = act.call(this, dt, this.first ? 0 : dx, this.first ? 0 : dy, this.first ? 0 : v, loops, !!this.down && !busy && !this.pause); this.first = false;
    }
    h.wind = wind; if (wind) { const dx = T.x - wind.x, dy = T.y - wind.y, along = dx * wind.dx + dy * wind.dy, side = Math.abs(dx * wind.dy - dy * wind.dx); if (along > 0 && side < 60 + along * 0.5) { const p = clamp(1.25 - along / 420, 0.25, 1) * wind.power; c.gust += (p - c.gust) * 0.25; c.windDir = [wind.dx, wind.dy]; if (!busy) c.feel('windy', 0.35); c.lean += wind.dx * 0.006 * p; } this.blowFloor(wind); }
    if (this.shakeIn > 0 && !this.down && (this.shakeIn -= dt) <= 0 && !busy) this.shakeDry();
    if (c.shakeT > 0) { c.feel('choo', 0.1); for (let i = 0; i < 3; i++) { const r = (rnd() * h.count) | 0, k = r * N + 8; if (h.we[k] > 0.1) fx.add('drop', h.x[k], h.y[k], { vx: (h.x[k] - T.x) * rnd(1.5, 4) + rnd(-60, 60), vy: rnd(-190, 10), g: 620, size: rnd(3, 6), life: 0.8, stretch: 1.25 }); } for (let k = 0; k < h.count * N; k++) h.we[k] *= 0.991; }
    // contented noises: the lion purrs, the alpaca hums, the puff peeps
    if (!busy && c.is('bliss') && !audio.isSpeaking()) { this.joy = (this.joy || 0) + dt; if (c.A.id === 'lion') loops.purr = Math.min(1, this.joy); else if (c.A.id === 'alpaca' && this.joy > 0.44) { this.joy = 0; this.note = (this.note || 0) + 1; play('hum', this.note); } else if (c.A.id === 'puff' && this.joy > 2.6) { this.joy = 0; play('cheep'); } }
    audio.setLoops(loops);
  }
  /** Rummaging near the thing that hides in the hair uncovers it. */
  warm(x, y, amount) { const q = this.G.hiding; if (!q || !this.G.cust || this.G.busy) return; const [hx, hy] = this.G.cust.toWorld(q.x, q.y); if (Math.hypot(hx - x, hy - y) < 46) q.heat += amount; }
  nearEyes(r = 46) { const c = this.G.cust; return c.A.eyes.some(([ex, ey]) => { const [x, y] = c.toWorld(ex, ey); return Math.hypot(x - this.x, y - this.y) < r; }); }

  comb(dt, dx, dy, v, loops, on) {
    // teeth lead the way; the handle keeps to the lower right
    const m = this.heading, a = { r: m - Math.PI, s: 1, hx: Math.cos(m - Math.PI / 2), hy: Math.sin(m - Math.PI / 2) }, score = a.hx * 0.45 + a.hy * 0.9, want = this.down ? (score > (this.flip > 0 ? -0.15 : 0.15) ? 1 : -1) : 1;
    this.flip += (want - this.flip) * 0.22; const r = this.down ? (want > 0 ? m - Math.PI : m) : 0.32; this.rot = turnTo(this.rot, r, 0.16);
    if (!on || v < 0.3) return null; const { hair: h, cust: c } = this.G, n = Math.min(6, Math.ceil(v / 9)); let met = 0; for (let i = 1; i <= n; i++) met += h.comb(this.px + dx * i / n, this.py + dy * i / n, dx / n, dy / n, 48, 0.86, c.T);
    if (met > 4) { loops.comb = clamp(v * 0.13, 0.15, 1); c.lean += clamp(dx * 0.0018, -0.03, 0.03); c.feel(this.nearEyes(40) ? 'peep' : 'bliss', 0.5); this.warm(this.x, this.y, dt * 1.1); this.travel += v; if (this.travel > 420) this.G.talk.maybe('comb'); } return null;
  }

  scissors(dt, dx, dy, v, loops, on) {
    const moving = Math.min(1, this.speed / 5); let aim = this.heading + Math.PI / 2; aim = ((aim + Math.PI) % TAU2 + TAU2) % TAU2 - Math.PI; aim = clamp(aim, -2, 2); this.rot = turnTo(this.rot, this.down ? aim : 0.35, this.down ? 0.10 + 0.08 * moving : 0.1);
    if (this.down) { const before = Math.cos(this.phase); this.phase += dt * (8 + 20 * moving) * (this.first || moving > 0.05 || this.phase < Math.PI * 2 ? 1 : 0.25); this.open = 0.05 + 0.34 * (0.5 + 0.5 * Math.cos(this.phase)); if (before > -0.8 && Math.cos(this.phase) <= -0.8) play('snip'); } else this.open += (0.2 - this.open) * 0.1;
    if (!on) return null; const { hair: h, cust: c, talk } = this.G; let cuts = 0;
    if (this.first) { const ux = Math.sin(this.rot), uy = -Math.cos(this.rot); cuts = h.cut(this.x - ux * 14, this.y - uy * 14, this.x + ux * 30, this.y + uy * 30, c.T); this.cx = this.x; this.cy = this.y; }
    else { const ex = this.x - this.cx, ey = this.y - this.cy, d = Math.hypot(ex, ey); if (d > 3) { cuts = h.cut(this.cx, this.cy, this.x + ex / d * 12, this.y + ey / d * 12, c.T); this.cx = this.x; this.cy = this.y; } }
    c.feel(this.nearEyes() ? 'peep' : 'curious', 0.4);
    if (cuts) { this.warm(this.x, this.y, Math.min(0.03, cuts * 0.004)); this.cutTally += cuts; if (cuts > 3) { try { navigator.vibrate?.(6); } catch (e) { /* no matter */ } } if (c.A.id === 'calf' ? this.cutTally > 12 && !c.canSee && talk.maybe('cut', true) : this.cutTally > 60 && c.canSee && talk.maybe('cut')) this.cutTally = 0; } // "Is it snowing?" is for a calf that cannot see
    return null;
  }

  potion(dt, dx, dy, v, loops, on) {
    this.rot += ((this.down ? -2.5 : -0.1) - this.rot) * 0.14; if (!on || this.rot > -1.9) return null; const { hair: h, cust: c, fx, talk } = this.G, y = this.y + 40;
    if (rnd() < 0.75) fx.add('drop', this.x + rnd(-3, 3), this.y + 4, { vy: rnd(120, 170), g: 420, size: rnd(4, 7), life: 0.34, c: [168, 236, 92], stretch: 1.2 }); if (rnd() < 0.35) fx.add('spark', this.x + rnd(-44, 44), y + rnd(-34, 40), { vy: -34, size: rnd(4, 9), life: 0.7, c: [214, 255, 150] });
    const met = h.grow(this.x, y, 58, 1.7); if (met > 1) { this.phase += dt; if (this.phase > 0.11) { this.phase = 0; this.note = ((this.note || 0) + 1) % 14; play('grow', this.note / 14); } c.feel(this.nearEyes(60) ? 'peep' : 'joy', 0.4); this.travel += dt; if (this.travel > 1.6) talk.maybe('grow'); } return null;
  }

  dryer(dt, dx, dy, v, loops, on) {
    const { cust: c, fx, hair: h, talk } = this.G, T = c.T; let tx = T.x, ty = T.y; if (this.y > 196) { tx = 0; ty = 292; }
    const ax = tx - this.x, ay = ty - this.y, d = Math.hypot(ax, ay); if (d > 70) { const q = 0.16; this.aim[0] += (ax / d - this.aim[0]) * q; this.aim[1] += (ay / d - this.aim[1]) * q; const m = Math.hypot(...this.aim) || 1; this.aim[0] /= m; this.aim[1] /= m; }
    const a = Math.atan2(this.aim[1], this.aim[0]), want = Math.cos(a) > 0.1 ? -1 : Math.cos(a) < -0.1 ? 1 : Math.sign(this.flip) || 1; this.flip += (want - this.flip) * 0.2; this.rot = turnTo(this.rot, this.down ? a - Math.PI : 0.2, 0.25); if (!this.down) this.flip += (1 - this.flip) * 0.2;
    this.power += ((this.down && !this.pause ? 1 : 0) - this.power) * 0.12; if (this.power > 0.02) loops.dryer = this.power; if (this.power < 0.03) return null; if (this.G.busy) return null;
    if (rnd() < 0.6 * this.power) { const o = rnd(-9, 9); fx.add('dot', this.x - this.aim[1] * o, this.y + this.aim[0] * o, { vx: this.aim[0] * 420 + rnd(-50, 50), vy: this.aim[1] * 420 + rnd(-50, 50), size: rnd(3, 8), life: 0.42, a: 0.16, drag: 0.97, grow: 26, c: [255, 246, 220] }); }
    const wind = { x: this.x, y: this.y, dx: this.aim[0], dy: this.aim[1], power: 1.75 * this.power };
    const wet = this.wetness(); if (wet > 0.12) { this.wasWet = Math.max(this.wasWet, wet); if (rnd() < 0.25) { const k = ((rnd() * h.count) | 0) * N + 7; if (h.we[k] > 0.2) fx.add('steam', h.x[k], h.y[k], { vy: -50, vx: this.aim[0] * 80, size: 12, life: 0.7, a: 0.35, grow: 16 }); } } else if (this.wasWet > 0.2 && wet < 0.04) { this.wasWet = 0; play('pop', 0.6); play('sparkle'); c.bump(6); h.burst(T.x, T.y, 3.4, 0.8); c.feel('joy', 1.6); }
    this.travel += dt; this.warm(this.x + this.aim[0] * d * 0.6, this.y + this.aim[1] * d * 0.6, dt * 0.35); if (this.travel > 1.3) talk.maybe('dry'); return wind;
  }
  blowFloor(w) {
    const h = this.G.hair, L = this.G.L; for (let r = 0; r < h.looseTop; r++) { const s = h.state[r]; if (!s || s === 3) continue; const k0 = (816 + r) * N, dx = h.x[k0 + 6] - w.x, dy = h.y[k0 + 6] - w.y, along = dx * w.dx + dy * w.dy; if (along < 0 || along > 330 || Math.abs(dx * w.dy - dy * w.dx) > 24 + along * 0.4) continue; const p = w.power * (1 - along / 340); if (s === 2) { if (rnd() > 0.10 * p) continue; h.wake(r); h.heap.fill(0); } for (let i = 0; i < N; i++) { h.px[k0 + i] -= w.dx * p * 0.5 + rnd(-0.2, 0.2); h.py[k0 + i] -= w.dy * p * 0.3 - rnd(0.35) * p; } if (h.x[k0 + 6] > L.x1 - 14 || h.x[k0 + 6] < L.x0 + 14) for (let i = 0; i < N; i++) h.px[k0 + i] = h.x[k0 + i] + Math.sign(h.x[k0 + 6]) * 0.6; }
  }
  wetness() { const h = this.G.hair; let s = 0, n = 0; for (let r = 0; r < h.count; r += 9) { s += h.we[r * N + 6]; n++; } return s / (n || 1); }

  can(dt, dx, dy, v, loops, on) {
    const { hair: h, cust: c, fx, talk } = this.G, T = c.T, i = +this.id.slice(3), can = CANS[i], want = this.x > T.x + 14 ? 1 : this.x < T.x - 14 ? -1 : Math.sign(this.flip) || 1; this.flip += ((this.down ? want : 1) - this.flip) * 0.2; this.rot += ((this.down ? 0.1 : 0.16) * this.flip - this.rot) * 0.2;
    if (!on) return null; loops.spray = 1; const nx = this.x + 42 * this.flip, ny = this.y, t = this.G.time, rain = can.id === 'rainbow', glit = can.id === 'glitter';
    const colour = rain ? (x, y) => rainbowAt((Math.atan2(y - T.y, x - T.x) / TAU) * 1.0 + Math.hypot(x - T.x, y - T.y) / 230) : () => can.rgb;
    for (let q = 0; q < 2; q++) { const col = glit ? pick([[255, 236, 170], [255, 190, 224], [180, 226, 255], [255, 255, 255]]) : colour(this.x + rnd(-24, 24), this.y + rnd(-24, 24)), a = rnd(-0.34, 0.34); fx.add(glit && rnd() < 0.5 ? 'spark' : 'dot', nx - 6 * this.flip, ny, { vx: -this.flip * rnd(120, 230), vy: a * 200, size: glit ? rnd(3, 7) : rnd(4, 8), life: rnd(0.22, 0.42), a: glit ? 0.95 : 0.5, grow: glit ? 0 : 44, drag: 0.94, c: col }); }
    const met = h.spray(this.x, this.y, 44, dt * 7.5, colour, glit ? 1 : 0); this.phase += dt; if (glit && this.phase > 0.16) { this.phase = 0; play('glint'); }
    const [ex, ey] = c.toWorld(c.A.nose[0], c.A.nose[1]); if (Math.hypot(ex - this.x, ey - this.y) < 38 && !glit) { this.snout += dt; if (this.snout > 0.7) { this.snout = -14; this.sneeze(); } } else this.snout = this.snout < 0 ? this.snout + dt : Math.max(0, this.snout - dt * 0.3);
    if (c.mood !== 'sniff' && c.mood !== 'choo') c.feel(this.nearEyes(54) ? 'peep' : met > 1 ? 'happy' : 'curious', 0.4); if (met > 1) { this.travel += dt; if (this.travel > 1.1) talk.maybe('colour'); } return null;
  }
  sneeze() { const { cust: c, hair: h, talk, fx } = this.G; c.feel('sniff', 1.5); talk.must('sneeze'); this.pause = 1.5; setTimeout(() => { c.feel('choo', 0.5); c.bump(-7); c.lean += 0.2; h.burst(c.T.x, c.T.y + 10, 5.5, 1.2); play('whoosh', 0.2); const [x, y] = c.toWorld(...c.A.nose); fx.burst('dot', x, y, 16, 220, { size: 6, life: 0.5, a: 0.6, drag: 0.93 }); setTimeout(() => c.feel('laugh', 1), 520); }, 900); }

  curler(dt, dx, dy, v, loops, on) {
    this.rot += ((this.down ? 0.25 + Math.sin(this.G.time * 7) * 0.05 : 0.4) - this.rot) * 0.15; if (!on) return null; const { hair: h, cust: c, fx, talk } = this.G, met = h.curl(this.x, this.y - 6, 44, 0.05);
    if (met > 1) { loops.steam = 1; if (rnd() < 0.3) fx.add('steam', this.x + rnd(-22, 22), this.y + rnd(-34, 20), { vy: -46, size: 9, life: 0.8, a: 0.4, grow: 16 }); this.phase += dt; if (this.phase > 0.75) { this.phase = 0; play('boing'); h.burst(this.x, this.y, 0.8, 0.8); } c.feel(this.nearEyes(48) ? 'peep' : 'curious', 0.4); this.warm(this.x, this.y, dt * 0.5); this.travel += dt; if (this.travel > 1.2) talk.maybe('curl'); } return null;
  }

  sponge(dt, dx, dy, v, loops, on) {
    this.rot += (clamp(dx * 0.05, -0.5, 0.5) - this.rot) * 0.2; if (!on) return null; const { hair: h, cust: c, fx, talk } = this.G; loops.scrub = clamp(0.2 + v * 0.09, 0, 1); this.gone.length = 0;
    h.near(this.x, this.y, 42, (k, r, i, w) => { h.we[k] = Math.min(0.55, h.we[k] + 0.012 * w); if (rnd() < 0.05) this.gone.push(k); if (v > 0.5) { h.x[k] += dx * w * 0.4; h.y[k] += dy * w * 0.4; } });
    if (this.gone.length) { this.phase += 1 + v * 0.35; if (this.phase > 3.2) { this.phase = 0; const k = pick(this.gone); fx.addFoam(k, [h.col[k * 4], h.col[k * 4 + 1], h.col[k * 4 + 2]].map((q, j) => (Math.abs(h.col[k * 4] - h.base[k * 3]) + Math.abs(h.col[k * 4 + 2] - h.base[k * 3 + 2]) > 60 ? q : 255))); if (rnd() < 0.5) play('bubble'); } if (rnd() < 0.09) fx.add('bubble', this.x + rnd(-24, 24), this.y - 10, { vy: rnd(-70, -30), vx: rnd(-20, 20), size: rnd(4, 11), life: rnd(1.2, 2.4), sway: 24 }); c.feel(this.nearEyes(52) ? 'peep' : 'bliss', 0.5); this.warm(this.x, this.y, dt * 0.6); this.travel += dt; if (this.travel > 1.4) talk.maybe('wash'); } return null;
  }

  shower(dt, dx, dy, v, loops, on) {
    this.rot += ((this.down ? 0 : 0.15) - this.rot) * 0.15; if (!on) return null; const { hair: h, cust: c, fx } = this.G; loops.shower = 1; this.shakeIn = 0;
    for (let i = 0; i < 4; i++) fx.add('drop', this.x + rnd(-29, 29), this.y + 8, { vx: rnd(-14, 14), vy: rnd(330, 420), g: 700, size: rnd(3, 5.4), life: 0.62, a: 0.85, stretch: 1.7, floor: rnd(262, 306) }); let met = 0; for (const [y, w] of [[34, 1], [84, 0.9], [138, 0.8], [196, 0.6]]) met += h.rinse(this.x, this.y + y, 46, dt * 3.4 * w); const off = fx.rinse(this.x, this.y + 110, 62) + fx.rinse(this.x, this.y + 190, 50); if (off && rnd() < 0.5) play('bubble'); if (rnd() < 0.12) play('drip');
    for (let i = 0; i < 6; i++) { const k = ((rnd() * h.count) | 0) * N + ((rnd() * 10) | 0) + 1; if (h.we[k] > 0.3 && Math.abs(h.x[k] - this.x) < 40) h.py[k] -= 1.2; }
    this.soaked = this.wetness(); if (met > 2) { const [, ey] = c.toWorld(0, 0); c.feel(Math.abs(this.x - c.T.x) < c.A.radius && this.y < ey ? 'brr' : 'curious', 0.4); this.warm(this.x, this.y + 80, dt * 0.4); } return null;
  }
  shakeDry() { const { cust: c, talk } = this.G; this.soaked = 0; this.shakeIn = 0; this.G.fx.dropFoam(); c.shakeT = 1.5; play('splash'); setTimeout(() => play('whip'), 200); setTimeout(() => play('splash'), 420); setTimeout(() => play('whip'), 640); setTimeout(() => { c.feel('laugh', 1.2); talk.said.rinse = false; talk.quietUntil = 0; talk.maybe('rinse'); }, 1550); }

  draw(P, sprites, time) {
    if (!this.id) return; const K = this.kind, wob = this.wiggle ? Math.sin(time * 30) * this.wiggle * 0.15 : 0, r = this.rot + wob, k = this.k; let { x, y } = this;
    if (K === 'can') { x += 42 * this.flip; if (this.down) y += Math.sin(time * 40) * 0.8; }
    const parts = (dx, dy, a, m) => {
      if (K === 'dryer') { P.draw(sprites.dryer, x + dx, y + dy, r, k, k * (Math.abs(this.flip) < 0.1 ? 0.1 : this.flip), a, m); return; }
      const f = K === 'comb' || K === 'can' ? (Math.abs(this.flip) < 0.1 ? 0.1 : this.flip) : 1; if (K === 'scissors') drawTool(P, 'scissors', x + dx + Math.sin(-r) * 0, y + dy, r, k, a, m, this.open); else drawTool(P, this.id, x + dx, y + dy, r, k, a, m, 0, f);
    };
    parts(7, 11, 0.2, [0.05, 0.05, 0.12, 1]); parts(0, 0, 1, null);
  }
}
