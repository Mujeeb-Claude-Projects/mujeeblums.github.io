/* Pretty things and lost things: they hold on to hair, swing with it, and can be dragged anywhere. */
import { Sprite } from './gl.js';
import { rnd, clamp, mix, outBack, TAU } from './draw.js';
import { PRETTY } from './toolart.js';
import { LOST } from './lostart.js';
import { N } from './hair.js';

const MAX = 26;
export class Things {
  constructor(gl, hair, fx, density) { Object.assign(this, { gl, hair, fx, density }); this.list = []; this.sprites = {}; }
  sprite(kind, id, k = 0) {
    const key = kind + id + k;
    return this.sprites[key] ??= new Sprite(this.gl, id === 'crown' ? [-84, -46, 84, 50] : [-52, -66, 52, 46], this.density, (c) => (kind === 'pretty' ? PRETTY[id].paint(c, k) : LOST[id].paint(c))).freeze();
  }
  add(kind, id, k, x, y) {
    const t = { kind, id, k, x, y, vx: 0, vy: 0, rot: 0, rv: 0, scale: 0.2, born: 0, held: null, home: null, hang: null, onFloor: false, t: rnd(10), hop: 0, r: kind === 'lost' ? 27 : PRETTY[id].r };
    this.list.push(t); if (this.list.length > MAX) { const old = this.list.find((q) => !q.held && q.kind === 'pretty'); if (old) this.release(old); if (this.list.length > MAX + 6) this.list.splice(this.list.indexOf(old), 1); }
    return t;
  }
  remove(t) { this.unpin(t); const i = this.list.indexOf(t); if (i >= 0) this.list.splice(i, 1); }
  clear() { this.hair.pins.length = 0; this.list.length = 0; }
  unpin(t) { this.hair.pins = this.hair.pins.filter((p) => p.thing !== t); }
  /** The nearest thing to a point, for picking up. */
  at(x, y, reach = 6) { let best = null, bd = 1e9; for (const t of this.list) { if (t.gone) continue; const d = Math.hypot(t.x - x, (t.y - (t.kind === 'lost' ? 20 : 0)) - y) - t.r; if (d < reach && d < bd) { bd = d; best = t; } } return best; }

  hold(t, pointer) { t.held = pointer; t.onFloor = false; t.home = t.homeTo = null; t.hang = null; const i = this.list.indexOf(t); this.list.splice(i, 1); this.list.push(t); }
  /** Let go: hold on to the hair here if there is any, or to the head, or fall. */
  drop(t, cust) {
    t.held = null; const h = this.hair, A = cust.A, T = cust.T;
    const grip = t.kind === 'lost' ? 20 : PRETTY[t.id].grip, found = [];
    h.near(t.x, t.y, grip + 6, (k, r, i, w) => { const f = found.find((q) => q.r === r); if (!f) found.push({ k, r, i, w }); else if (w > f.w) { f.k = k; f.i = i; f.w = w; } });
    const far = Math.hypot((t.x - T.x) / 1.05, t.y - T.y), onHead = far < A.radius + 16;
    const T_ = cust.toLocal(t.x, t.y), kept = h.pins.filter((p) => p.thing === t);
    if (kept.length > 3) { // it was dragged with hair in it: it keeps that hair, wherever it is put
      t.home = T_; kept.forEach((p) => this.tuck(p, cust, T_)); return true;
    }
    if (t.kind === 'pretty' && this.sweepAside(t, cust, T_)) return true;
    if (found.length < 3 && !onHead) { this.release(t); return false; }
    this.unpin(t);
    let along = 0; for (const f of found) along += f.i / (N - 1) * h.len[f.r]; along /= found.length || 1;
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    if (found.length && along > 62 && far > A.radius + 6) { // out in the lengths: it hangs there and swings
      found.sort((a, b) => b.w - a.w); t.hang = found.slice(0, 7).map((f) => ({ r: f.r, i: f.i, s: f.i / (N - 1) * h.len[f.r], ox: t.x - h.x[f.k], oy: t.y - h.y[f.k] }));
    } else { // near the skin: it stays put and gathers the hair
      const [lx, ly] = cust.toLocal(t.x, t.y); t.home = [lx, ly];
      if (t.kind === 'pretty') {
        found.sort((a, b) => b.w - a.w);
        for (const f of found.filter((q) => q.i > 1 && !h.pins.some((p) => p.row === q.r)).slice(0, 120)) {
          const dx = h.x[f.k] - t.x, dy = h.y[f.k] - t.y, q = t.id === 'crown' ? 0.75 : 0.3;
          const p = { row: f.r, node: f.i, thing: t, ox: (dx * c + dy * s) * q, oy: (-dx * s + dy * c) * q }; h.pins.push(p); if (t.id !== 'crown') this.tuck(p, cust, t.home);
        }
      }
    }
    return true;
  }
  /**
   * Something put on a fringe that hides somebody's eyes takes the whole fringe with it: off to that side,
   * or, from the middle, up into a fountain on top of the head.
   */
  sweepAside(t, cust, [lx, ly]) {
    const A = cust.A, h = this.hair; if (!A.hidesEyes || cust.canSee || Math.abs(lx) > 62 || ly < -62 || ly > 46) return false;
    const side = Math.abs(lx) < 15 ? 0 : Math.sign(lx), eyes = A.eyes.filter(([x]) => !side || Math.sign(x) === side).map(([x, y, r]) => [...cust.toWorld(x, y), r + 13]);
    const take = []; for (let r = h.back; r < h.count; r++) {
      if (h.pins.some((p) => p.row === r) || h.rootY[r] > -30) continue; let hit = false;
      for (let i = 2; i < N && !hit; i++) { const k = r * N + i; hit = eyes.some(([x, y, q]) => Math.hypot(h.x[k] - x, h.y[k] - y) < q); } if (hit) take.push(r);
    }
    if (take.length < 12) return false; this.unpin(t);
    t.home = [lx, ly]; t.homeTo = side ? [side * 56, -46] : [0, -A.radius * 1.02]; const c = Math.cos(t.rot), s = Math.sin(t.rot);
    for (const r of take) {
      const node = clamp(Math.round(rnd(40, 56) / h.len[r] * (N - 1)), 2, 9), u = rnd(-1, 1), p = { row: r, node, thing: t, ox: u * 9, oy: rnd(-6, 6) }; h.pins.push(p);
      for (let i = node + 1; i < N; i++) { const k = r * N + i, a = side ? Math.PI / 2 - side * rnd(0.35, 0.8) : -Math.PI / 2 + Math.sign(u || 1) * rnd(0.55, 1.15); h.rx[k] = Math.cos(a); h.ry[k] = Math.sin(a); }
    }
    return true;
  }
  /** The ends below a clip hang in one bunch, away from the middle of the face. */
  tuck(p, cust, home) {
    const h = this.hair, out = clamp(home[0] / 60, -1, 1), a = Math.PI / 2 - out * 0.75; for (let i = p.node + 1; i < N; i++) { const k = p.row * N + i, b = a + p.ox * -0.02 + rnd(-0.12, 0.12); h.rx[k] = h.rx[k] * 0.15 + Math.cos(b) * 0.85; h.ry[k] = h.ry[k] * 0.15 + Math.sin(b) * 0.85; }
  }
  release(t) { this.unpin(t); t.held = null; t.home = null; t.hang = null; t.vy = Math.min(t.vy, 0) - 1; }

  update(dt, cust, floorY, bounds) {
    const h = this.hair, k60 = dt * 60;
    for (const t of [...this.list]) {
      t.t += dt; t.born += dt; const ox = t.x, oy = t.y;
      const big = t.held ? 1.18 : 1; t.scale += (big - t.scale) * Math.min(1, dt * 14);
      if (t.fly) { // a jump from one place to another
        const f = t.fly; f.t += dt / f.d; const q = Math.min(1, f.t); const to = f.to(); t.x = mix(f.x, to[0], q); t.y = mix(f.y, to[1], q) - Math.sin(q * Math.PI) * f.h; t.rot = f.spin * (1 - q); if (q >= 1) { t.fly = null; t.vx = t.vy = 0; f.done && f.done(t); } continue;
      }
      if (t.held) {
        const p = t.held; t.vx = (p.x - t.x) * 0.42; t.vy = (p.y - t.y) * 0.42; t.x += t.vx * Math.min(2, k60); t.y += t.vy * Math.min(2, k60);
        t.rot += (clamp(-t.vx * 0.03, -0.5, 0.5) - t.rot) * 0.2;
        // hair slips out of a clip that is pulled too far
        const l0 = h.pins.length; if (l0) h.pins = h.pins.filter((q) => q.thing !== t || Math.hypot(h.x[q.row * N] - t.x, h.y[q.row * N] - t.y) < h.len[q.row] * q.node / (N - 1) * 1.04 + 8);
        continue;
      }
      if (t.home) {
        if (t.homeTo) { const q = t.homeTo; t.home = [t.home[0] + (q[0] - t.home[0]) * 0.09, t.home[1] + (q[1] - t.home[1]) * 0.09]; if (Math.hypot(q[0] - t.home[0], q[1] - t.home[1]) < 1) t.homeTo = null; }
        const [x, y] = cust.toWorld(t.home[0], t.home[1]); const kx = t.kind === 'lost' ? 0.7 : 0.55;
        t.x += (x - t.x) * Math.min(1, kx * k60); t.y += (y - t.y) * Math.min(1, kx * k60); const aim = cust.T.rot + clamp(t.home[0] / 260, -0.35, 0.35) + (PRETTY[t.id]?.flutter ? Math.sin(t.t * 2) * 0.08 : 0);
        t.rv += ((aim - t.rot) * 160 - t.rv * 11) * dt; t.rot += t.rv * dt;
        continue;
      }
      if (t.hang) {
        let x = 0, y = 0, n = 0; const live = t.hang.filter((a) => a.r < h.count && h.len[a.r] > a.s - 5);
        if (live.length < Math.max(1, t.hang.length * 0.5)) { this.release(t); continue; }
        for (const a of live) { const g = clamp(a.s / h.len[a.r], 0, 1) * (N - 1), i = Math.min(N - 2, g | 0), m = g - i, k = a.r * N + i; x += h.x[k] + (h.x[k + 1] - h.x[k]) * m + a.ox * 0.5; y += h.y[k] + (h.y[k + 1] - h.y[k]) * m + a.oy * 0.5; n++; a.i = i + 1; }
        t.x += (x / n - t.x) * 0.5; t.y += (y / n - t.y) * 0.5; const a = live[0], k = a.r * N + a.i; const ang = Math.atan2(h.y[k] - h.y[k - 1], h.x[k] - h.x[k - 1]) - 1.57;
        t.rot += (clamp(((ang + Math.PI * 3) % TAU) - Math.PI, -0.9, 0.9) * 0.6 - t.rot) * 0.12;
        for (const b of live) h.py[b.r * N + b.i] -= 0.1; // a little weight
        continue;
      }
      if (!t.onFloor || t.hop) {
        t.vy += 0.42 * k60; t.x += t.vx * k60; t.y += t.vy * k60; t.rot += t.vx * 0.02 * k60; const f = floorY + (t.fz ??= rnd(8, 46));
        if (t.y > f) { t.y = f; if (Math.abs(t.vy) > 2.2) { t.vy *= -0.42; t.vx = t.vx * 0.7 + rnd(-0.6, 0.6); this.onBounce && this.onBounce(t); } else { t.vy = 0; t.vx = 0; t.onFloor = true; t.hop = 0; } }
        t.x = clamp(t.x, bounds[0] + 24, bounds[1] - 24);
      } else t.rot *= 0.86;
    }
  }
  draw(P, which, pass) {
    for (const t of this.list) {
      if ((which === 'floor') !== (!t.home && !t.hang && !t.held && !t.fly) || (which === 'held') !== !!(t.held || t.fly)) continue;
      const sp = this.sprite(t.kind, t.id, t.k), lost = t.kind === 'lost'; let s = t.scale, sx = s, sy = s;
      if (t.pulse) { t.pulse *= 0.93; sy *= 1 + Math.sin(t.t * 26) * t.pulse * 0.2; sx *= 1 - Math.sin(t.t * 26) * t.pulse * 0.16; }
      if (PRETTY[t.id]?.flutter) sx *= 0.80 + 0.2 * Math.sin(t.t * (t.held ? 26 : 5)); if (lost && LOST[t.id].alive) sy *= 1 + Math.sin(t.t * 3.2) * 0.025;
      if (t.onFloor) P.quad(this.fx.atlas.tex, 0.7 * s, 0, 0, 0.16 * s, t.x - 22 * s, t.y + 6 - 5 * s, 64, 64, 0, 0.75, 0.25, 1, 0.35, 0, 0.12, 0.16);
      P.draw(sp, t.x, t.y + (lost && !t.held ? 0 : 0), t.rot, sx, sy);
    }
  }
  /** For portraits: what is worn, in head coordinates, and which locks each clip or bow holds (row, point, x, y). */
  save(cust) {
    return this.list.filter((t) => t.home || t.hang).map((t) => {
      const [x, y] = t.homeTo || t.home || cust.toLocal(t.x, t.y), out = [t.kind === 'lost' ? 1 : 0, t.id, t.k, Math.round(x), Math.round(y)];
      if (t.home) out.push(this.hair.pins.filter((p) => p.thing === t).flatMap((p) => [p.row, p.node, Math.round(p.ox), Math.round(p.oy)])); return out;
    });
  }
  load(arr, cust) {
    const h = this.hair;
    for (const [l, id, k, lx, ly, held] of arr || []) {
      if (!(l ? LOST : PRETTY)[id]) continue; const [x, y] = cust.toWorld(lx, ly), t = this.add(l ? 'lost' : 'pretty', id, k, x, y); t.scale = 1;
      if (!held) { this.drop(t, cust); continue; }
      t.home = [lx, ly]; for (let i = 0; i + 3 < held.length; i += 4) if (held[i] < h.count) h.pins.push({ row: held[i], node: held[i + 1], thing: t, ox: held[i + 2], oy: held[i + 3] });
    }
    h.stepPins(cust.T); for (const p of h.pins) for (let i = p.row * N; i < p.row * N + N; i++) { h.px[i] = h.x[i]; h.py[i] = h.y[i]; }
  }
}
