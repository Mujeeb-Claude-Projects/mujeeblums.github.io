/* The hair. Every lock is a chain of N points that swings, bends and remembers how it was combed;
   the graphics card grows KIDS fine hairs around each chain. Cut-off locks become loose chains
   that flutter down, land and pile up on the floor.

   Units: a head is about 100 units in radius. y points down. One step is 1/60 s. */

import { program } from './gl.js';
import { rnd } from './draw.js';

export const N = 12;          // points per lock
export const KIDS = 8;        // hairs drawn per lock (at most)
export const MAX_HEAD = 760, MAX_WIG = 56, MAX_LOOSE = 720;
const ROWS = MAX_HEAD + MAX_WIG + MAX_LOOSE;
export const WIG0 = MAX_HEAD, LOOSE0 = MAX_HEAD + MAX_WIG;

const GRAVITY = 0.34;         // units per step squared
const BIN = 6, BINS = 260;    // the floor heap, as columns
const AT = [1, 4, 8, 11];     // the points of a lock whose colours are saved
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** How far the fine hairs stand off their lock, along the lock. The shader does the same sum. */
function spread(t, wet) {
  const a = clamp(t / 0.3, 0, 1), b = clamp((t - 0.45) / 0.55, 0, 1);
  return (0.55 + 0.45 * a * a * (3 - 2 * a)) * (1 - 0.72 * b * b * (3 - 2 * b)) * (1 - 0.5 * wet);
}

export class Hair {
  constructor() {
    const pts = ROWS * N;
    this.x = new Float32Array(pts); this.y = new Float32Array(pts);
    this.px = new Float32Array(pts); this.py = new Float32Array(pts);
    this.rx = new Float32Array(pts); this.ry = new Float32Array(pts); // remembered direction of each piece
    this.cu = new Float32Array(pts);  // curl, 0..1
    this.we = new Float32Array(pts);  // wet, 0..1
    this.col = new Uint8Array(pts * 4); // colour, and glitter in the last channel
    this.base = new Uint8Array(pts * 3); // the animal's own colour, to wash back to
    this.kid = new Float32Array(ROWS * KIDS * 4); // length, sideways, depth, luck
    this.rootX = new Float32Array(ROWS); this.rootY = new Float32Array(ROWS);
    this.len = new Float32Array(ROWS); this.len0 = new Float32Array(ROWS);
    this.stiff = new Float32Array(ROWS); this.grav = new Float32Array(ROWS);
    this.curl0 = new Float32Array(ROWS);
    this.str = new Float32Array(ROWS * 8); // width, lock radius, curl radius, curl turn | length, shade, shine, cut
    this.rough = new Float32Array(ROWS); this.kept = new Float32Array(ROWS); // how much of the first lock, from the root, is left
    this.count = 0; this.back = 0; this.front = 0; this.wig = 0;
    this.maxLen = 300;
    // loose
    this.land = new Float32Array(MAX_LOOSE * N);
    this.state = new Uint8Array(MAX_LOOSE);   // 0 free, 1 falling, 2 lying
    this.calm = new Uint8Array(MAX_LOOSE);
    this.depth = new Float32Array(MAX_LOOSE);
    this.looseNext = 0; this.looseTop = 0; this.lying = 0;
    this.heap = new Float32Array(BINS);
    this.floor = { y: 300, d: 60 };
    this.time = 0;
    this.dirtyCol = this.dirtyKid = this.dirtyStr = true;
    this.pins = [];               // {row, node, thing, ox, oy}: hair held by a clip or a bow
    this.cutCount = 0; this.changed = 0;
    this.wind = null;             // {x, y, dx, dy, power}
    this.breeze = 0;
    this.scratch = new Float32Array(N * 8);
  }

  /* ---------- making a head of hair ---------- */

  clearHead() {
    this.count = this.back = this.front = 0; this.pins.length = 0; this.cutCount = 0; this.changed = 0;
  }

  /** Add one lock. o: x, y (root, head units), ang (direction, radians), bend, len, and looks. */
  addLock(o, row = this.count++) {
    if (row >= MAX_HEAD + MAX_WIG) return;
    this.rootX[row] = o.x; this.rootY[row] = o.y;
    this.len[row] = this.len0[row] = o.len;
    this.stiff[row] = o.stiff ?? 0.08; this.grav[row] = o.grav ?? 1;
    this.curl0[row] = o.curl ?? 0; this.rough[row] = o.rough ?? 1; this.kept[row] = 1;
    const S = row * 8, s = this.str;
    s[S] = o.wid ?? 1.0; s[S + 1] = o.lock ?? 9; s[S + 2] = o.curlR ?? 5; s[S + 3] = o.curlF ?? 0.24;
    s[S + 4] = o.len; s[S + 5] = o.shade ?? 1; s[S + 6] = o.shine ?? 0.4; s[S + 7] = 0;
    // neighbours wave together, so that locks gather into tufts
    const wob = o.wob ?? 0.25, p1 = Math.sin(o.x * 0.11 + 1.3) * 3 + Math.sin(o.y * 0.09) * 2 + rnd(1.5), p2 = rnd(6.28);
    for (let i = 0; i < N; i++) {
      const k = row * N + i, t = i / (N - 1);
      const lift = o.from === undefined ? 0 : 1 - clamp(t / (o.over ?? 0.5), 0, 1); // leaves the skin one way, then falls another
      const a = o.ang + (o.bend ?? 0) * t + ((o.from ?? 0) - o.ang) * lift * lift * (3 - 2 * lift) + wob * (Math.sin(t * 5 + p1) * 0.7 + Math.sin(t * 9 + p2) * 0.3) * t;
      this.rx[k] = Math.cos(a); this.ry[k] = Math.sin(a);
      this.cu[k] = o.curl ?? 0; this.we[k] = 0;
      const c = o.colour(t);
      for (let j = 0; j < 3; j++) this.base[k * 3 + j] = this.col[k * 4 + j] = clamp(Math.round(c[j]), 0, 255);
      this.col[k * 4 + 3] = 0;
    }
    for (let c = 0; c < KIDS; c++) this.freshKid(row, c);
    this.dirtyCol = this.dirtyKid = this.dirtyStr = true;
    return row;
  }
  freshKid(row, c, len) {
    const k = (row * KIDS + c) * 4, a = (c + rnd(0.7)) / KIDS * 6.283 + row, r = Math.sqrt((c + 0.5) / KIDS);
    this.kid[k] = len ?? (c === 0 ? 1 : 1 - rnd(0.22) * rnd());
    this.kid[k + 1] = Math.cos(a * 2.4) * r; this.kid[k + 2] = Math.sin(a * 2.4) * r; this.kid[k + 3] = rnd();
  }

  /** Put every lock straight where it wants to be (no swinging in from nowhere). */
  settle(from, to, H) {
    const c = Math.cos(H.rot), s = Math.sin(H.rot);
    for (let r = from; r < to; r++) {
      const l = this.len[r] / (N - 1);
      let lx = this.rootX[r] * H.sx * H.flip, ly = this.rootY[r] * H.sy;
      let x = H.x + lx * c - ly * s, y = H.y + lx * s + ly * c;
      for (let i = 0; i < N; i++) {
        const k = r * N + i;
        if (i) {
          const dx = this.rx[k] * H.flip, dy = this.ry[k];
          x += (dx * c - dy * s) * l; y += (dx * s + dy * c) * l;
        }
        this.x[k] = this.px[k] = x; this.y[k] = this.py[k] = y;
      }
    }
  }
  /** Move everything without any swinging (used when the whole scene jumps). */
  shift(from, to, dx, dy) {
    for (let k = from * N; k < to * N; k++) { this.x[k] += dx; this.px[k] += dx; this.y[k] += dy; this.py[k] += dy; }
  }

  /* ---------- one step of time ---------- */

  stepRooted(from, to, H, calm = 1) {
    const { x, y, px, py, rx, ry, cu, we } = this;
    const c = Math.cos(H.rot), s = Math.sin(H.rot), f = H.flip, T = this.time;
    const W = this.wind && this.wind.power > 0.01 ? this.wind : null;
    const floor = H.free ? 1e9 : this.floor.y + this.floor.d * 0.5;
    const spin = H.spin || 0;
    for (let r = from; r < to; r++) {
      const k0 = r * N;
      let curl = 0, wet = 0;
      for (let i = 2; i < N; i += 3) { curl += cu[k0 + i]; wet += we[k0 + i]; }
      curl = curl / 4 - this.curl0[r]; wet /= 4;
      const len = this.len[r] * (1 - 0.36 * (curl > 0 ? curl : 0)), l = len / (N - 1);
      // Short hair stands, long hair falls. Wet hair hangs.
      let st = this.stiff[r] * clamp(80 / (len + 12), 0.28, 1.6) * (1 - 0.8 * wet);
      if (H.loose) st *= H.loose;
      const g = GRAVITY * this.grav[r] * (1 + 1.6 * wet), damp = 0.945 - 0.05 * wet;
      const lx = this.rootX[r] * H.sx * f, ly = this.rootY[r] * H.sy;
      const ax = H.x + lx * c - ly * s, ay = H.y + lx * s + ly * c;
      px[k0] = x[k0]; py[k0] = y[k0]; x[k0] = ax; y[k0] = ay;
      const sway = Math.sin(T * 1.1 + ax * 0.012 + r * 0.13) * 0.012 * calm + this.breeze;
      // 1. carry on moving; neighbours along a lock share their speed, which keeps it supple
      let vx0 = x[k0] - px[k0], vy0 = y[k0] - py[k0], vx1 = x[k0 + 1] - px[k0 + 1], vy1 = y[k0 + 1] - py[k0 + 1];
      for (let i = 1; i < N; i++) {
        const k = k0 + i, t = i / (N - 1), ox = x[k], oy = y[k];
        const last = i === N - 1, vx2 = last ? vx1 : x[k + 1] - px[k + 1], vy2 = last ? vy1 : y[k + 1] - py[k + 1];
        let vx = (vx1 * 0.5 + (vx0 + vx2) * 0.25) * damp + sway * t, vy = (vy1 * 0.5 + (vy0 + vy2) * 0.25) * damp + g;
        vx0 = vx1; vy0 = vy1; vx1 = vx2; vy1 = vy2;
        if (W) {
          const dx = ox - W.x, dy = oy - W.y, along = dx * W.dx + dy * W.dy;
          if (along > -8) {
            const side = Math.abs(dx * W.dy - dy * W.dx), wide = 26 + along * 0.62;
            if (side < wide) {
              const q = 1 - side / wide;
              let p = W.power * q * (2 - q) / (1 + along * 0.0045) * (1 - 0.35 * wet);
              const gust = Math.sin(T * 31 + ox * 0.045 + r) * 0.45 + Math.sin(T * 47 - oy * 0.06 + r * 2.1) * 0.3;
              p *= 1 + gust * 0.8;
              vx += (W.dx - W.dy * gust * 0.5) * p; vy += (W.dy + W.dx * gust * 0.5) * p;
            }
          }
        }
        if (spin) vx += (ox - H.x) * spin * 0.02 * t;
        px[k] = ox; py[k] = oy; x[k] = ox + vx; y[k] = oy + vy;
      }
      // 2. lean towards the remembered shape, each piece seen from the one before it
      let bx = ax, by = ay, ux = 0, uy = 0;
      for (let i = 1; i < N; i++) {
        const k = k0 + i, dx0 = rx[k] * f, dy0 = ry[k], bend = i > 1 ? 0.35 : 0;
        const gx = bx + ((dx0 * c - dy0 * s) * (1 - bend) + ux * bend) * l, gy = by + ((dx0 * s + dy0 * c) * (1 - bend) + uy * bend) * l;
        const e = 1 - i / (N - 1), q = Math.min(0.6, st * (0.9 + 5 * e * e * e)); // firm at the skin, loose at the tip
        x[k] += (gx - x[k]) * q; y[k] += (gy - y[k]) * q;
        ux = x[k] - bx; uy = y[k] - by;
        const d = Math.sqrt(ux * ux + uy * uy) || 1e-3; ux /= d; uy /= d;
        bx = x[k]; by = y[k];
      }
      // 3. keep the length: twice sharing the error, then once exactly (without adding speed)
      for (let it = 0; it < 2; it++) for (let i = 1; i < N; i++) {
        const b = k0 + i, a = b - 1, dx = x[b] - x[a], dy = y[b] - y[a], d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
        const m = (d - l) / d, w = i === 1 ? 1 : 0.5;
        x[b] -= dx * m * w; y[b] -= dy * m * w;
        if (i > 1) { x[a] += dx * m * 0.5; y[a] += dy * m * 0.5; }
      }
      for (let i = 1; i < N; i++) {
        const b = k0 + i, a = b - 1, dx = x[b] - x[a], dy = y[b] - y[a], m = l / (Math.sqrt(dx * dx + dy * dy) || 1e-3) - 1;
        x[b] += dx * m; y[b] += dy * m; px[b] += dx * m; py[b] += dy * m;
        if (y[b] > floor) { y[b] = floor; px[b] += (x[b] - px[b]) * 0.4; }
      }
    }
  }

  /** Hair caught in clips and bows: reach for the clip, then pull the lock back into length from both ends. */
  stepPins(H) {
    const { x, y } = this;
    for (const p of this.pins) {
      const k0 = p.row * N, l = this.len[p.row] / (N - 1), th = p.thing;
      const c = Math.cos(th.rot), s = Math.sin(th.rot);
      const gx = th.x + p.ox * c - p.oy * s, gy = th.y + p.ox * s + p.oy * c;
      const rootx = x[k0], rooty = y[k0];
      const dx = gx - rootx, dy = gy - rooty, d = Math.hypot(dx, dy) || 1, reach = l * p.node * 0.98;
      const m = d > reach ? reach / d : 1;
      const tx = rootx + dx * m, ty = rooty + dy * m;
      for (let it = 0; it < 2; it++) {
        x[k0 + p.node] = tx; y[k0 + p.node] = ty;
        for (let i = p.node - 1; i > 0; i--) this.link(k0 + i + 1, k0 + i, l);
        for (let i = 1; i < p.node; i++) this.link(k0 + i - 1, k0 + i, l);
      }
      x[k0 + p.node] = tx; y[k0 + p.node] = ty;
      for (let i = p.node + 1; i < N; i++) this.link(k0 + i - 1, k0 + i, l);
    }
  }
  link(a, b, l) {
    const dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a], m = l / (Math.hypot(dx, dy) || 1e-3);
    this.x[b] = this.x[a] + dx * m; this.y[b] = this.y[a] + dy * m;
  }

  stepLoose() {
    const { x, y, px, py, land, heap } = this, T = this.time;
    this.lying = 0;
    for (let r = 0; r < this.looseTop; r++) {
      if (!this.state[r]) continue;
      if (this.state[r] === 2) { this.lying++; continue; }
      const k0 = (LOOSE0 + r) * N, l = this.len[LOOSE0 + r] / (N - 1);
      const fl = this.floor.y + this.floor.d * this.depth[r];
      let move = 0, down = 0;
      for (let i = 0; i < N; i++) {
        const k = k0 + i;
        let vx = (x[k] - px[k]) * 0.985, vy = (y[k] - py[k]) * 0.985;
        vx += Math.sin(T * 4.2 + r + i * 0.45) * 0.045; vy += 0.17;
        if (vy > 4.6) vy = 4.6;
        px[k] = x[k]; py[k] = y[k]; x[k] += vx; y[k] += vy;
      }
      for (let i = 1; i < N; i++) {
        const a = k0 + i - 1, b = a + 1, dx = x[b] - x[a], dy = y[b] - y[a];
        const d = Math.hypot(dx, dy) || 1e-3, m = (d - l) / d * 0.5;
        x[a] += dx * m; y[a] += dy * m; x[b] -= dx * m; y[b] -= dy * m;
      }
      for (let i = N - 1; i > 0; i--) {
        const a = k0 + i - 1, b = a + 1, dx = x[b] - x[a], dy = y[b] - y[a];
        const d = Math.hypot(dx, dy) || 1e-3, m = (d - l) / d * 0.5;
        x[a] += dx * m; y[a] += dy * m; x[b] -= dx * m; y[b] -= dy * m;
      }
      for (let i = 0; i < N; i++) {
        const k = k0 + i, b = clamp((x[k] / BIN + BINS / 2) | 0, 0, BINS - 1);
        const f = fl + land[r * N + i] - heap[b];
        if (y[k] > f) {
          down++;
          const vy = y[k] - py[k], vx = x[k] - px[k];
          y[k] = f; py[k] = f + vy * 0.22; px[k] = x[k] - vx * 0.45;
        }
        move += Math.abs(x[k] - px[k]) + Math.abs(y[k] - py[k]);
      }
      if (down > N * 0.6 && move < N * 0.35) { if (++this.calm[r] > 24) this.layDown(r); } else if (down === 0) this.calm[r] = 0;
      else if (down > 3 && ++this.calm[r] > 140) this.layDown(r);
    }
  }
  layDown(r) {
    this.state[r] = 2;
    const k0 = (LOOSE0 + r) * N, h = this.heap;
    for (let i = 0; i < N; i++) {
      this.px[k0 + i] = this.x[k0 + i]; this.py[k0 + i] = this.y[k0 + i];
      const b = clamp((this.x[k0 + i] / BIN + BINS / 2) | 0, 1, BINS - 2);
      h[b] = Math.min(40, h[b] + 0.26 * clamp(this.len[LOOSE0 + r] / 60, 0.3, 1.4));
      for (const e of [-1, 1]) if (h[b] > h[b + e] + 1.7) { const m = (h[b] - h[b + e] - 1.7) * 0.5; h[b] -= m; h[b + e] += m; }
    }
  }
  wake(r) { if (this.state[r] === 2) { this.state[r] = 1; this.calm[r] = 0; } }

  /** Take a free loose lock (or the oldest one). */
  takeLoose() {
    let r = -1;
    for (let i = 0; i < MAX_LOOSE; i++) {
      const j = (this.looseNext + i) % MAX_LOOSE;
      if (!this.state[j]) { r = j; break; }
    }
    if (r < 0) { r = this.looseNext; for (let i = 0; i < 40 && this.state[r] !== 2; i++) r = (r + 1) % MAX_LOOSE; }
    this.looseNext = (r + 1) % MAX_LOOSE;
    this.looseTop = Math.max(this.looseTop, r + 1);
    return r;
  }

  step(H) {
    this.time += 1 / 60;
    this.stepRooted(0, this.count, H);
    if (this.pins.length) this.stepPins(H);
    this.stepLoose();
  }

  /* ---------- what the tools do ---------- */

  /** Call fn(k, row, node, weight) for each point of head hair within R of (x, y). */
  near(cx, cy, R, fn, from = 0, to = this.count) {
    const R2 = R * R, { x, y } = this;
    for (let r = from; r < to; r++) {
      const k0 = r * N, dx0 = x[k0] - cx, dy0 = y[k0] - cy, far = R + this.len[r];
      if (dx0 * dx0 + dy0 * dy0 > far * far) continue;
      for (let i = 1; i < N; i++) {
        const k = k0 + i, dx = x[k] - cx, dy = y[k] - cy, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const w = 1 - d2 / R2; fn(k, r, i, w * w * (3 - 2 * w)); }
      }
    }
  }

  /** Remember the present direction of the piece ending at point k. */
  remember(k, H, amount) {
    const dx = this.x[k] - this.x[k - 1], dy = this.y[k] - this.y[k - 1], d = Math.hypot(dx, dy) || 1e-3;
    const c = Math.cos(H.rot), s = Math.sin(H.rot);
    const lx = (dx * c + dy * s) / d, ly = (-dx * s + dy * c) / d;
    let a = this.rx[k] + (lx - this.rx[k]) * amount, b = this.ry[k] + (ly - this.ry[k]) * amount;
    const m = Math.hypot(a, b) || 1e-3;
    this.rx[k] = a / m; this.ry[k] = b / m;
  }

  /** Drag a comb (or a stroking finger) by (dx, dy). Returns how much hair it met. */
  comb(cx, cy, dx, dy, R, grip, H, tidy = 1) {
    let met = 0;
    const { x, y, px, py } = this, hold = 0.34 * grip * tidy;
    this.near(cx, cy, R, (k, r, i, w) => {
      met += w;
      const m = w * grip;
      x[k] += dx * m; y[k] += dy * m; px[k] += dx * m * 0.7; py[k] += dy * m * 0.7;
      this.remember(k, H, hold * w);
      if (i < N - 1) this.remember(k + 1, H, hold * w * 0.6);
      if (tidy) {
        this.cu[k] += (this.curl0[r] * 0.75 - this.cu[k]) * 0.035 * w;
        const S = r * 8 + 6;
        if (this.str[S] < 1) { this.str[S] = Math.min(1, this.str[S] + 0.012 * w); this.dirtyStr = true; }
        this.rough[r] *= 1 - 0.01 * w;
      }
    });
    if (met) this.changed += 0.001;
    return met;
  }

  /** Cut every hair that crosses the line a-b. Returns the number of locks cut. */
  cut(ax, ay, bx, by, H, minLen = 9) {
    const { x, y, kid } = this;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, half = Math.hypot(bx - ax, by - ay) / 2;
    const sx = bx - ax, sy = by - ay;
    let cuts = 0;
    for (let r = 0; r < this.count; r++) {
      const k0 = r * N, L = this.len[r], dx0 = x[k0] - mx, dy0 = y[k0] - my, far = half + L + 14;
      if (L <= minLen + 0.5 || dx0 * dx0 + dy0 * dy0 > far * far) continue;
      const lock = this.str[r * 8 + 1], old = [];
      let any = false, least = 1;
      for (let c = 0; c < KIDS; c++) {
        const K = (r * KIDS + c) * 4, tl = kid[K], off = kid[K + 1] * lock;
        old[c] = tl;
        let qx = 0, qy = 0;
        for (let i = 0; i < N; i++) {
          const k = k0 + i, t = i / (N - 1), a = i ? k - 1 : k, b = i < N - 1 ? k + 1 : k;
          let tx = x[b] - x[a], ty = y[b] - y[a];
          const d = Math.hypot(tx, ty) || 1, o = off * spread(t, this.we[k]);
          const hx = x[k] - ty / d * o, hy = y[k] + tx / d * o;
          if (i) {
            if ((i - 1) / (N - 1) > tl) break;
            // does q->h cross a->b ?
            const ux = hx - qx, uy = hy - qy, den = ux * sy - uy * sx;
            if (den) {
              const wx = ax - qx, wy = ay - qy, u = (wx * sy - wy * sx) / den, v = (wx * uy - wy * ux) / den;
              if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
                const at = Math.max(minLen / L, (i - 1 + u) / (N - 1));
                if (at < tl) { kid[K] = at; any = true; if (at < least) least = at; }
                break;
              }
            }
          }
          qx = hx; qy = hy;
        }
      }
      if (!any) continue;
      cuts++;
      let top = 0, was = 0;
      for (let c = 0; c < KIDS; c++) { top = Math.max(top, kid[(r * KIDS + c) * 4]); was = Math.max(was, old[c]); }
      // when the floor is nearly full, only every other lock is dropped
      if (was - least > 0.03 && (was - least) * L > 4 && (this.lying < 420 || (r & 1))) this.dropPiece(r, least, was, old);
      if (top < 0.999) this.shorten(r, top);
      this.str[r * 8 + 7] = 1;
    }
    if (cuts) { this.dirtyKid = this.dirtyStr = this.dirtyCol = true; this.cutCount += cuts; this.changed += cuts * 0.004; }
    return cuts;
  }

  /** The lock now ends at fraction f of itself. */
  shorten(r, f) {
    const k0 = r * N, S = this.scratch, { x, y, px, py, rx, ry, cu, we, col, base } = this;
    this.len[r] *= f; this.str[r * 8 + 4] = this.len[r]; this.kept[r] *= f;
    for (let i = 0; i < N; i++) {
      const q = i * f, a = Math.min(N - 2, q | 0), m = q - a, k = k0 + a, o = i * 8;
      S[o] = x[k] + (x[k + 1] - x[k]) * m; S[o + 1] = y[k] + (y[k + 1] - y[k]) * m;
      S[o + 2] = px[k] + (px[k + 1] - px[k]) * m; S[o + 3] = py[k] + (py[k + 1] - py[k]) * m;
      const n = k0 + Math.min(N - 1, Math.ceil(q)); S[o + 4] = rx[n]; S[o + 5] = ry[n];
      S[o + 6] = cu[k] + (cu[k + 1] - cu[k]) * m; S[o + 7] = we[k] + (we[k + 1] - we[k]) * m;
    }
    // colours go in place: sampling only ever looks ahead of where it writes
    for (let i = 0; i < N; i++) {
      const q = i * f, a = Math.min(N - 2, q | 0), m = q - a, k = k0 + a, d = k0 + i, o = i * 8;
      this.lerpCol(col, 4, k, m, i, S); this.lerpCol(base, 3, k, m, i, S);
      x[d] = S[o]; y[d] = S[o + 1]; px[d] = S[o + 2]; py[d] = S[o + 3]; rx[d] = S[o + 4]; ry[d] = S[o + 5]; cu[d] = S[o + 6]; we[d] = S[o + 7];
    }
    this.flushCol(k0);
    for (let c = 0; c < KIDS; c++) { const K = (r * KIDS + c) * 4; this.kid[K] = Math.min(1, this.kid[K] / f); }
  }
  lerpCol(arr, n, k, m, i) {
    this.tmpCol ??= [new Uint8Array(N * 4), new Uint8Array(N * 3)];
    const t = this.tmpCol[n === 4 ? 0 : 1];
    for (let j = 0; j < n; j++) t[i * n + j] = arr[k * n + j] + (arr[(k + 1) * n + j] - arr[k * n + j]) * m;
  }
  flushCol(k0) { this.col.set(this.tmpCol[0], k0 * 4); this.base.set(this.tmpCol[1], k0 * 3); }

  /** Make a loose lock out of the part between f0 and f1 of lock r. */
  dropPiece(r, f0, f1, oldKids) {
    const q = this.takeLoose(), R = LOOSE0 + q, k0 = R * N, s0 = r * N, { x, y, px, py } = this;
    const L = this.len[r] * (f1 - f0);
    this.len[R] = L;
    this.str.set(this.str.subarray(r * 8, r * 8 + 8), R * 8);
    this.str[R * 8 + 4] = L; this.str[R * 8 + 7] = 1; let share = 0;
    for (let i = 0; i < N; i++) {
      const g = (f0 + (f1 - f0) * i / (N - 1)) * (N - 1), a = Math.min(N - 2, g | 0), m = g - a, k = s0 + a, d = k0 + i;
      x[d] = x[k] + (x[k + 1] - x[k]) * m; y[d] = y[k] + (y[k + 1] - y[k]) * m;
      px[d] = x[d] - (x[k] - px[k]) * 0.5; py[d] = y[d] + 0.5;
      this.cu[d] = this.cu[k]; this.we[d] = this.we[k];
      for (let j = 0; j < 4; j++) this.col[d * 4 + j] = this.col[k * 4 + j] + (this.col[(k + 1) * 4 + j] - this.col[k * 4 + j]) * m;
    }
    for (let c = 0; c < KIDS; c++) {
      const A = (r * KIDS + c) * 4, B = (R * KIDS + c) * 4;
      const now = this.kid[A];
      this.kid[B] = oldKids && oldKids[c] > now + 0.001 ? clamp((oldKids[c] - f0) / (f1 - f0), 0, 1) : oldKids ? 0 : 1;
      if (this.kid[B] > 0) share++; this.kid[B + 1] = this.kid[A + 1]; this.kid[B + 2] = this.kid[A + 2]; this.kid[B + 3] = this.kid[A + 3];
    }
    this.str[R * 8 + 1] *= 0.4 + 0.75 * share / KIDS;
    this.prepareLoose(q);
    return q;
  }
  prepareLoose(q) {
    const amp = rnd(4, 13) * (rnd() < 0.5 ? -1 : 1) * clamp(this.len[LOOSE0 + q] / 60, 0.35, 1.2), ph = rnd(6.28), w = rnd(2.2, 4.4);
    for (let i = 0; i < N; i++) this.land[q * N + i] = Math.sin(i / (N - 1) * w + ph) * amp;
    this.state[q] = 1; this.calm[q] = 0; this.depth[q] = rnd() * 0.75 + rnd() * 0.25;
    this.dirtyCol = this.dirtyKid = this.dirtyStr = true;
  }

  /** Hair grows where the potion drips. */
  grow(cx, cy, R, rate) {
    let met = 0;
    const seen = this.seen ??= new Float32Array(MAX_HEAD); seen.fill(0);
    this.near(cx, cy, R, (k, r, i, w) => { if (w > seen[r]) seen[r] = w; });
    for (let r = 0; r < this.count; r++) {
      const dx = this.x[r * N] - cx, dy = this.y[r * N] - cy, d2 = dx * dx + dy * dy, R1 = R + 16;
      if (d2 < R1 * R1) seen[r] = Math.max(seen[r], 1 - d2 / (R1 * R1));
      const w = seen[r];
      if (w <= 0) continue;
      met += w;
      const cap = this.maxLen * (0.75 + 0.25 * ((r * 0.618) % 1));
      if (this.len[r] < cap) {
        this.len[r] = Math.min(cap, this.len[r] + rate * w * (0.7 + 0.6 * ((r * 0.37) % 1)));
        this.str[r * 8 + 4] = this.len[r];
        this.changed += 0.0006 * w;
        for (let c = 0; c < KIDS; c++) { const K = (r * KIDS + c) * 4, aim = 1 - ((c * 0.37 + r * 0.61) % 1) * 0.16; if (this.kid[K] < aim) { this.kid[K] = Math.min(aim, this.kid[K] + 0.02); this.dirtyKid = true; } }
      }
      const S = r * 8 + 7; if (this.str[S] > 0) this.str[S] = Math.max(0, this.str[S] - 0.02 * w);
      this.dirtyStr = true;
    }
    return met;
  }

  /** Spray colour. rgb is a function (x, y) so that the rainbow can vary; glitter only sets sparkle. */
  spray(cx, cy, R, amount, rgb, glitter = 0) {
    let met = 0;
    const { col, x, y } = this;
    this.near(cx, cy, R, (k, r, i, w) => {
      const a = Math.min(1, amount * w); met += w;
      if (glitter) col[k * 4 + 3] = Math.min(255, col[k * 4 + 3] + Math.ceil(a * 255));
      else {
        const c = rgb(x[k], y[k], r);
        for (let j = 0; j < 3; j++) {
          const o = k * 4 + j, v = col[o] + (c[j] - col[o]) * a;
          col[o] = v > col[o] ? Math.ceil(v) : Math.floor(v);
        }
      }
      if (i === 1) for (let j = 0; j < 4; j++) col[(k - 1) * 4 + j] = col[k * 4 + j];
    });
    if (met) { this.dirtyCol = true; this.changed += 0.002; }
    return met;
  }

  curl(cx, cy, R, amount) {
    let met = 0;
    this.near(cx, cy, R, (k, r, i, w) => {
      met += w; this.cu[k] = Math.min(1, this.cu[k] + amount * w);
      const S = r * 8; if (this.curl0[r] < 0.5) { this.str[S + 2] += (7 - this.str[S + 2]) * 0.05 * w; this.str[S + 3] += (0.3 - this.str[S + 3]) * 0.05 * w; this.dirtyStr = true; } // winding up into ringlets
      if (i === 1) this.cu[k - 1] = this.cu[k] * 0.5;
    });
    if (met) this.changed += 0.002;
    return met;
  }

  /** Water: wets the hair, and washes colour, glitter and curls out of it. */
  rinse(cx, cy, R, amount) {
    let met = 0;
    const { col, base } = this;
    this.near(cx, cy, R, (k, r, i, w) => {
      met += w; this.we[k] = Math.min(1, this.we[k] + amount * 2.2 * w);
      this.cu[k] += (this.curl0[r] - this.cu[k]) * amount * 0.5 * w;
      const a = amount * 0.55 * w;
      for (let j = 0; j < 3; j++) { const v = col[k * 4 + j], b = base[k * 3 + j]; if (v !== b) col[k * 4 + j] = v < b ? Math.ceil(v + (b - v) * a) : Math.floor(v + (b - v) * a); }
      col[k * 4 + 3] = Math.floor(col[k * 4 + 3] * (1 - a));
      if (i === 1) { this.we[k - 1] = this.we[k]; for (let j = 0; j < 4; j++) col[(k - 1) * 4 + j] = col[k * 4 + j]; }
    });
    if (met) { this.dirtyCol = true; this.changed += 0.001; }
    return met;
  }
  /** Drying, everywhere by a little or in the wind by a lot. Blown hair keeps some of its new shape. */
  dry(amount, W, H) {
    const { x, y, we } = this;
    for (let r = 0; r < this.count; r++) for (let i = 1; i < N; i++) {
      const k = r * N + i;
      let a = amount;
      if (W) {
        const dx = x[k] - W.x, dy = y[k] - W.y, along = dx * W.dx + dy * W.dy;
        if (along > -8 && Math.abs(dx * W.dy - dy * W.dx) < 26 + along * 0.62 && along < 300) {
          a += 0.016;
          this.remember(k, H, 0.005);
          if (this.cu[k] > this.curl0[r]) this.cu[k] += (this.curl0[r] - this.cu[k]) * 0.004;
          if (this.we[k] > 0.03 && this.we[k] <= a + 0.03) this.str[r * 8 + 6] = Math.min(1, this.str[r * 8 + 6] + 0.02);
        }
      }
      if (we[k] > 0) we[k] = Math.max(0, we[k] - a);
      if (i === 1) we[k - 1] = we[k];
    }
  }
  /** A puff of force from a point: sneezes, hops, surprises. */
  burst(cx, cy, power, up = 0) {
    for (let k = 0; k < this.count * N; k++) {
      const dx = this.x[k] - cx, dy = this.y[k] - cy, d = Math.hypot(dx, dy) + 20, t = (k % N) / N;
      this.px[k] -= dx / d * power * t; this.py[k] -= (dy / d * power - up) * t;
    }
  }

  /** How much hair lies over a spot: roughly the number of locks crossing a circle. */
  cover(cx, cy, R, from, to = this.count) {
    let n = 0; const R2 = R * R, { x, y } = this;
    for (let r = from; r < to; r++) {
      const k0 = r * N, dx0 = x[k0] - cx, dy0 = y[k0] - cy, far = R + this.len[r];
      if (dx0 * dx0 + dy0 * dy0 > far * far) continue;
      for (let i = 1; i < N; i++) {
        const k = k0 + i, ax = x[k - 1] - cx, ay = y[k - 1] - cy, bx = x[k] - x[k - 1], by = y[k] - y[k - 1];
        const u = clamp(-(ax * bx + ay * by) / (bx * bx + by * by + 1e-3), 0, 1), qx = ax + bx * u, qy = ay + by * u;
        if (qx * qx + qy * qy < R2) { n++; break; }
      }
    }
    return n;
  }

  /** What happened to this head: used to choose what the animal says and what the mouse wears. */
  look() {
    let len = 0, len0 = 0, dyed = 0, glit = 0, curl = 0, wet = 0, pts = 0;
    const hue = {};
    for (let r = 0; r < this.count; r++) {
      len += this.len[r]; len0 += this.len0[r];
      for (let i = 1; i < N; i += 2) {
        const k = r * N + i; pts++;
        const d = Math.abs(this.col[k * 4] - this.base[k * 3]) + Math.abs(this.col[k * 4 + 1] - this.base[k * 3 + 1]) + Math.abs(this.col[k * 4 + 2] - this.base[k * 3 + 2]);
        if (d > 60) dyed++;
        if (this.col[k * 4 + 3] > 60) glit++;
        curl += Math.max(0, this.cu[k] - this.curl0[r]); wet += this.we[k];
      }
    }
    return { length: len / (len0 || 1), dyed: dyed / pts, glitter: glit / pts, curl: curl / pts, wet: wet / pts, hue };
  }

  /* ---------- the floor ---------- */
  sweepClear() { this.state.fill(0); this.heap.fill(0); this.looseTop = 0; this.looseNext = 0; this.lying = 0; }

  /* ---------- saving a hairdo (43 bytes a lock) ----------
     The roots are not saved: an animal's hair always grows from the same seed, so lock 200 is always the same lock.
     (Saves that do not begin with "v2:" were made before that was so; see unpackOld.) */
  pack() {
    const B = 43, out = new Uint8Array(this.count * B), byte = (v) => clamp(Math.round(v), 0, 255);
    for (let r = 0; r < this.count; r++) {
      const o = r * B, k0 = r * N;
      out[o] = clamp(Math.round(this.len[r] / 1.6), 1, 255);
      for (let i = 1; i < N; i++) out[o + i] = Math.round(((Math.atan2(this.ry[k0 + i], this.rx[k0 + i]) / 6.28319 + 1) % 1) * 256) % 256;
      for (let q = 0; q < 4; q++) { // colour, glitter and curl at four places along the lock
        const k = k0 + AT[q], p = o + 12 + q * 5; for (let j = 0; j < 4; j++) out[p + j] = this.col[k * 4 + j]; out[p + 4] = byte(this.cu[k] * 255);
      }
      out[o + 32] = byte(this.str[r * 8 + 7] * 255); out[o + 33] = byte(this.str[r * 8 + 6] * 255);
      for (let c = 0; c < KIDS; c++) out[o + 34 + c] = byte(this.kid[(r * KIDS + c) * 4] * 255);
      out[o + 42] = Math.max(1, byte(this.kept[r] * 255));
    }
    let s = ''; for (let i = 0; i < out.length; i++) s += String.fromCharCode(out[i]);
    return 'v2:' + btoa(s);
  }
  unpack(text) {
    if (!text.startsWith('v2:')) { this.unpackOld(text); return; }
    const s = atob(text.slice(3)), B = 43, n = Math.min(this.count, (s.length / B) | 0);
    for (let r = 0; r < n; r++) {
      const v = (i) => s.charCodeAt(r * B + i), k0 = r * N; let curl = 0;
      this.len[r] = v(0) * 1.6; this.str[r * 8 + 4] = this.len[r];
      for (let i = 0; i < N; i++) {
        const k = k0 + i; if (i) { const a = v(i) / 256 * 6.28319; this.rx[k] = Math.cos(a); this.ry[k] = Math.sin(a); }
        let q = 0; while (q < 2 && i > AT[q + 1]) q++;
        const m = clamp((i - AT[q]) / (AT[q + 1] - AT[q]), 0, 1), p = 12 + q * 5, at = (j) => v(p + j) * (1 - m) + v(p + 5 + j) * m;
        for (let j = 0; j < 4; j++) this.col[k * 4 + j] = Math.round(at(j));
        this.cu[k] = at(4) / 255; curl += this.cu[k] / N;
      }
      if (this.curl0[r] < 0.5 && curl > this.curl0[r] + 0.15) { this.str[r * 8 + 2] = 7; this.str[r * 8 + 3] = 0.3; }
      this.str[r * 8 + 7] = v(32) / 255; this.str[r * 8 + 6] = v(33) / 255;
      for (let c = 0; c < KIDS; c++) this.kid[(r * KIDS + c) * 4] = v(34 + c) / 255;
      this.keep(r, v(42) / 255);
    }
    this.dirtyCol = this.dirtyKid = this.dirtyStr = true;
  }
  /** Lock r has just grown afresh; only fraction f of it is there: its own colours, which washing brings back, must end there too. */
  keep(r, f) {
    this.kept[r] = f; const k0 = r * N; if (f > 0.999) return;
    for (let i = 0; i < N; i++) { const q = i * f, a = Math.min(N - 2, q | 0); this.lerpCol(this.base, 3, k0 + a, q - a, i); } this.base.set(this.tmpCol[1], k0 * 3);
  }
  /**
   * Older saves do not say where their locks grew, only which way each one left the skin. So the hair stays as it has
   * just grown, trimmed evenly to the old length, and takes its colours, curls and glitter from the lock that pointed the same way.
   */
  unpackOld(text) {
    const s = atob(text), B = 22, n = (s.length / B) | 0, v = (r, i) => s.charCodeAt(r * B + i), turn = (a) => ((a % 6.28319) + 6.28319) % 6.28319;
    for (const [from, to] of [[0, this.back], [this.back, this.count]]) {
      if (to > n || to === from) continue;
      const rows = Array.from({ length: to - from }, (_, i) => from + i), was = rows.slice().sort((a, b) => v(a, 1) - v(b, 1));
      const way = rows.map((r) => turn(Math.atan2(this.ry[r * N + 1], this.rx[r * N + 1]))), now = rows.slice().sort((a, b) => way[a - from] - way[b - from]);
      let L = 0, L0 = 0; for (const r of rows) { L += v(r, 0) * 1.6; L0 += this.len[r]; } const f = clamp(L / L0, 0.12, 2);
      now.forEach((r, i) => {
        const o = was[i], k0 = r * N, curl = v(o, 17) / 255; this.len[r] *= f; this.keep(r, Math.min(1, f)); this.str[r * 8 + 4] = this.len[r]; this.str[r * 8 + 6] = v(o, 20) / 255;
        for (let j = 0; j < N; j++) {
          let q = 0; while (q < 2 && j > AT[q + 1]) q++; const m = clamp((j - AT[q]) / (AT[q + 1] - AT[q]), 0, 1), k = k0 + j;
          for (let c = 0; c < 3; c++) this.col[k * 4 + c] = Math.round(v(o, 5 + q * 3 + c) * (1 - m) + v(o, 8 + q * 3 + c) * m); this.col[k * 4 + 3] = v(o, 18); this.cu[k] = curl;
        }
        if (this.curl0[r] < 0.5 && curl > this.curl0[r] + 0.15) { this.str[r * 8 + 2] = 7; this.str[r * 8 + 3] = 0.3; }
      });
    }
    this.dirtyCol = this.dirtyKid = this.dirtyStr = true;
  }
}

/* ---------- drawing ---------- */

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const int N = ${N};
uniform sampler2D uPos, uCol, uStr, uKid;
uniform int uBase, uKids, uSegs, uPass;   // pass 1: one wide soft shadow per lock
uniform vec4 uView; uniform float uScale, uTime;
uniform vec4 uBall;   // centre and radius of the head of hair, amount of round shading
uniform vec2 uShift; uniform vec3 uDark; uniform bool uLoose;
out vec4 vCol; out vec3 vRib; out vec4 vGlit;
void main(){
  int row = uBase + gl_InstanceID/uKids, kid = gl_InstanceID % uKids;
  vec4 K = texelFetch(uKid, ivec2(kid,row), 0);
  vec4 A = texelFetch(uStr, ivec2(0,row), 0), B = texelFetch(uStr, ivec2(1,row), 0);
  if (K.x < .01 || B.x < 1.) { gl_Position = vec4(3.,3.,0.,1.); return; }
  float side = float(gl_VertexID & 1)*2. - 1.;
  float q = float(gl_VertexID >> 1)/float(uSegs);
  float t = q*K.x;
  if (uPass == 1) t = q;
  float f = t*float(N-1); int i = min(int(f), N-2); f -= float(i);
  vec4 a = texelFetch(uPos, ivec2(i,row),0), b = texelFetch(uPos, ivec2(i+1,row),0);
  vec2 p0 = texelFetch(uPos, ivec2(max(i-1,0),row),0).xy, p3 = texelFetch(uPos, ivec2(min(i+2,N-1),row),0).xy;
  vec2 m1 = .5*(b.xy-p0), m2 = .5*(p3-a.xy);
  float f2=f*f, f3=f2*f;
  vec2 p = (2.*f3-3.*f2+1.)*a.xy + (f3-2.*f2+f)*m1 + (3.*f2-2.*f3)*b.xy + (f3-f2)*m2;
  vec2 dp = (6.*f2-6.*f)*a.xy + (3.*f2-4.*f+1.)*m1 + (6.*f-6.*f2)*b.xy + (3.*f2-2.*f)*m2;
  vec2 T = dp/(length(dp)+1e-4), Nn = vec2(-T.y, T.x);
  float curl = mix(a.z,b.z,f), wet = mix(a.w,b.w,f);
  float s = t*B.x;
  vec4 col = mix(texelFetch(uCol, ivec2(i,row),0), texelFetch(uCol, ivec2(i+1,row),0), f);
  if (uPass == 1) {
    float hw = A.y*.95*(1.-.55*q)*uScale;
    p += uShift + Nn*side*hw/uScale;
    vCol = vec4(0.); vRib = vec3(side*hw, hw, (1.-smoothstep(.75,1.,q))*smoothstep(0.,.12,q)); vGlit = vec4(0.);
    gl_Position = vec4(p*uView.xy+uView.zw, 0., 1.); return;
  }
  float seed = fract(float(row)*.6180339);
  float spread = (.55+.45*smoothstep(0.,.3,t))*(1.-.72*smoothstep(.45,1.,t))*(1.-.5*wet);
  float off = K.y*A.y*spread;
  float rough = 1.-B.z;
  off += sin(s*(.045+.03*K.w) + K.w*40.)*A.y*(.10+.22*rough)*t*(1.-wet);
  // corkscrews: out to the side by sin, along the lock by cos
  float ph = s*A.w*(1.+.25*seed) + seed*6.283 + K.w*(.5+1.6*smoothstep(.5,0.,curl));
  float amp = A.z*curl*smoothstep(0.,.22,t)*(1.-.35*wet)*(.85+.3*K.w);
  float along = cos(ph)*amp*.6;
  off += sin(ph)*amp;
  p += Nn*off + T*along;
  vec2 d = T*(1. - sin(ph)*amp*.6*A.w) + Nn*cos(ph)*amp*A.w;
  vec2 T2 = d/(length(d)+1e-4), N2 = vec2(-T2.y, T2.x);
  float taper = mix(1.-.86*q*q*q, 1.-.25*q, B.w)*mix(.75,1.,smoothstep(0.,.12,t));
  float w = A.x*(.7+.6*K.w)*taper*(1.+.12*wet)*uScale;
  float hw = max(w,.5), alpha = min(1., w/hw)*smoothstep(-1.5, 5.+5.*K.w, s);
  p += N2*side*(hw+.75)/uScale;
  vRib = vec3(side*(hw+.75), hw, 1.);

  // light: dark near the skin, round shading over the whole head, a soft shiny band, lighter tips
  vec3 c = col.rgb;
  float own = B.y*(.80+.26*K.z)*(.90+.2*fract(K.w*7.3));
  float rootShade = uLoose ? .93 : mix(.54,1.,smoothstep(0.,.42,t + s*.004));
  vec2 away = (p-uBall.xy)/uBall.z; float far = length(away);
  float round_ = dot(away/(far+.001), vec2(-.50,-.86))*min(far,1.);
  float body = mix(1., .86+.24*round_ , uBall.w);
  float light = own*rootShade*body;
  light *= 1.+.20*cos(ph)*step(.02,amp)*min(1.,amp*.4);
  vec3 dark = c*uDark;
  c = mix(dark, c, clamp(light,0.,1.)) + c*max(0.,light-1.)*.8;
  float up = 1.-abs(T2.y*.86+T2.x*.35);
  float bandAt = .34+.16*seed+.1*K.w;
  float band = exp(-pow((t-bandAt)/.13,2.))*(.35+.65*smoothstep(-.4,.6,round_));
  float gleam = (.10+.32*B.z+.42*wet)*band + (.05+.10*B.z)*up*up*(.5+.5*round_);
  c += (vec3(1.,.95,.86)*.55+.45*c)*gleam*(.55+.45*K.z)*B.y;
  c += c*.16*smoothstep(.55,1.,t)*(1.-wet)*B.y;
  c *= 1.-.26*wet;
  vCol = vec4(c, alpha*(.96));
  vGlit = vec4(col.a, s*.42 + K.w*31., fract(K.w*17.+seed), q);
  gl_Position = vec4(p*uView.xy+uView.zw, 0., 1.);
}`;

const FS = `#version 300 es
precision highp float; precision highp int;
in vec4 vCol; in vec3 vRib; in vec4 vGlit; uniform int uPass; uniform float uTime, uFade; uniform vec4 uTone; out vec4 o;
void main(){
  if (uPass == 1) { float e = 1.-abs(vRib.x)/vRib.y; float a = e*e*(3.-2.*e)*vRib.z*uFade; o = vec4(uTone.rgb*a, a); return; }
  float cov = clamp(vRib.y+.5-abs(vRib.x), 0., 1.);
  float x = vRib.x/(vRib.y+.75);
  vec3 c = vCol.rgb*(1.02-.20*x*x-.09*x);
  if (vGlit.x > .02) {
    float cell = floor(vGlit.y), h = fract(sin(cell*91.7+vGlit.z*437.)*4375.5), h2 = fract(h*57.3);
    float tw = sin(uTime*(1.6+3.*h2)+h*60.);
    float spark = step(1.-vGlit.x*.42, h)*smoothstep(.1,.95,tw)*smoothstep(.5,.2,abs(fract(vGlit.y)-.5));
    c = mix(c, c*1.08+.03, vGlit.x);
    c += (.55+.45*cos(vec3(0.,2.1,4.2)+h2*6.28+uTime*.7))*spark*.5 + spark*.75;
  }
  float a = cov*vCol.a*uFade;
  o = vec4(c*uTone.rgb*a, a);
}`;

export class HairPainter {
  constructor(gl, hair) {
    this.gl = gl; this.hair = hair;
    this.prog = program(gl, VS, FS);
    this.vao = gl.createVertexArray();
    this.pos = new Float32Array(ROWS * N * 4);
    const tex = (w, h, internal, format, type) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_MIN_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
      return { t, w, h, format, type };
    };
    this.tPos = tex(N, ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT);
    this.tCol = tex(N, ROWS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    this.tStr = tex(2, ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT);
    this.tKid = tex(KIDS, ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT);
    this.quality = 1;
  }
  put(tex, data, y0, y1) {
    if (y1 <= y0) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, tex.w, y1 - y0, tex.format, tex.type, data, y0 * tex.w * 4);
  }
  /** Send this frame's shapes to the graphics card. */
  upload() {
    const h = this.hair, P = this.pos, gl = this.gl;
    const pack = (a, b) => { for (let k = a * N, o = k * 4; k < b * N; k++, o += 4) { P[o] = h.x[k]; P[o + 1] = h.y[k]; P[o + 2] = h.cu[k]; P[o + 3] = h.we[k]; } };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const top = LOOSE0 + h.looseTop;
    pack(0, h.count); this.put(this.tPos, P, 0, h.count);
    if (h.wig) { pack(WIG0, WIG0 + h.wig); this.put(this.tPos, P, WIG0, WIG0 + h.wig); }
    if (h.looseTop) { pack(LOOSE0, top); this.put(this.tPos, P, LOOSE0, top); }
    const all = Math.max(h.count, h.wig ? WIG0 + h.wig : 0, h.looseTop ? top : 0);
    if (h.dirtyCol) { this.put(this.tCol, h.col, 0, all); h.dirtyCol = false; }
    if (h.dirtyStr) { this.put(this.tStr, h.str, 0, all); h.dirtyStr = false; }
    if (h.dirtyKid) { this.put(this.tKid, h.kid, 0, all); h.dirtyKid = false; }
  }
  /** Draw rows from..to in the painter's current view. o: kids, segs, ball [x,y,r,amount], fade, tone; shadow: [dx,dy,alpha]. */
  draw(paint, from, to, o) {
    if (to <= from) return;
    paint.flush();
    const gl = this.gl, u = this.prog.u;
    gl.useProgram(this.prog.p);
    gl.uniform4fv(u.uView, paint.view);
    gl.uniform1f(u.uScale, paint.px.scale);
    gl.uniform1f(u.uTime, this.hair.time);
    gl.uniform4fv(u.uBall, o.ball || [0, 0, 100, 0]);
    gl.uniform3fv(u.uDark, o.dark || [0.6, 0.52, 0.62]); gl.uniform1i(u.uLoose, o.loose ? 1 : 0);
    [[this.tPos, u.uPos], [this.tCol, u.uCol], [this.tStr, u.uStr], [this.tKid, u.uKid]].forEach(([t, loc], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(loc, i);
    });
    gl.bindVertexArray(this.vao);
    const kids = o.kids, segs = o.segs;
    gl.uniform1i(u.uBase, from); gl.uniform1i(u.uSegs, o.shadow ? 10 : segs); gl.uniform1i(u.uKids, o.shadow ? 1 : kids);
    gl.uniform1i(u.uPass, o.shadow ? 1 : 0);
    if (o.shadow) {
      gl.uniform2f(u.uShift, o.shadow[0], o.shadow[1]); gl.uniform1f(u.uFade, o.shadow[2]);
      gl.uniform4fv(u.uTone, o.tone || [0.1, 0.05, 0.12, 1]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 22, to - from);
    } else {
      gl.uniform1f(u.uFade, o.fade ?? 1); gl.uniform4fv(u.uTone, o.tone || [1, 1, 1, 1]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (segs + 1), (to - from) * kids);
    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
}
