/* Small flying things (drops, mist, sparkles, steam) and the foam that sits in the hair. */
import { Sprite } from './gl.js';
import { TAU, rnd, clamp, oval, rad, lin, flick, line, blob, curve } from './draw.js';
import { star } from './toolart.js';
import { N } from './hair.js';

const CELL = 64, COLS = 4, KIND = { bubble: 0, drop: 1, dot: 2, spark: 3, star: 4, petal: 5, note: 6, ring: 7, steam: 8, leaf: 9, paper: 10, foam: 11, shade: 12 };

function paintAtlas(c) {
  const at = (k, f) => { c.save(); c.translate((k % COLS + 0.5) * CELL, (((k / COLS) | 0) + 0.5) * CELL); c.beginPath(); c.rect(-32, -32, 64, 64); c.clip(); f(); c.restore(); };
  at(0, () => { oval(c, 0, 0, 27, 27, 0, rad(c, 4, 6, 30, 'rgba(255,255,255,.05)', 'rgba(210,240,255,.18)', 'rgba(170,220,250,.5)')); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,255,255,.9)'; oval(c, 0, 0, 27, 27); c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,170,220,.5)'; c.beginPath(); c.arc(0, 0, 23, 0.3, 1.5); c.stroke(); c.strokeStyle = 'rgba(150,240,220,.6)'; c.beginPath(); c.arc(0, 0, 23, 1.7, 2.7); c.stroke(); oval(c, -10, -12, 7, 4.6, -0.7, '#fff'); oval(c, 11, 12, 3, 2, -0.7, 'rgba(255,255,255,.8)'); });
  at(1, () => { c.beginPath(); c.moveTo(0, -28); c.bezierCurveTo(5, -10, 13, 2, 13, 12); c.arc(0, 12, 13, 0, Math.PI); c.bezierCurveTo(-13, 2, -5, -10, 0, -28); c.fillStyle = lin(c, -10, -10, 10, 26, '#f2fcff', '#a5dcf5', '#5cacdc'); c.fill(); oval(c, -4.5, 8, 3, 6, 0.2, 'rgba(255,255,255,.95)'); });
  at(2, () => { c.fillStyle = rad(c, 0, 0, 30, 'rgba(255,255,255,1)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,.14)', 'rgba(255,255,255,0)'); c.fillRect(-32, -32, 64, 64); });
  at(3, () => { c.fillStyle = rad(c, 0, 0, 16, 'rgba(255,255,255,.9)', 'rgba(255,255,255,0)'); c.fillRect(-32, -32, 64, 64); for (const a of [0, Math.PI / 2]) { flick(c, Math.cos(a) * -30, Math.sin(a) * -30, Math.cos(a) * 30, Math.sin(a) * 30, 0, 4.5, '#fff'); } for (const a of [0.785, 2.356]) flick(c, Math.cos(a) * -13, Math.sin(a) * -13, Math.cos(a) * 13, Math.sin(a) * 13, 0, 3, '#fff'); });
  at(4, () => { c.lineJoin = 'round'; star(c, 23, 11); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.fill(); });
  at(5, () => { blob(c, [0, -26, 14, -10, 13, 10, 0, 26, -11, 10, -13, -8], lin(c, -10, -20, 12, 24, '#ffffff', '#cfcfcf')); });
  at(6, () => { line(c, [-4, 16, -4, -22, 16, -27, 16, 10], '#fff', 5); oval(c, -11, 17, 9, 7, -0.4, '#fff'); oval(c, 9, 11, 9, 7, -0.4, '#fff'); line(c, [-4, -20, 16, -25], '#fff', 8); });
  at(7, () => { c.lineWidth = 5; c.strokeStyle = '#fff'; oval(c, 0, 0, 25, 25); c.stroke(); });
  at(8, () => { for (const [x, y, r] of [[-10, 4, 16], [9, 6, 17], [0, -7, 17]]) { c.fillStyle = rad(c, x, y, r, 'rgba(255,255,255,.55)', 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)'); oval(c, x, y, r, r); c.fill(); } });
  at(9, () => { flick(c, -26, 8, 26, -8, 0.05, 20, '#ffffff'); line(c, [-24, 7, 22, -7], 'rgba(0,0,0,.18)', 2); });
  at(10, () => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-14, -20, 28, 40, 5); c.fill(); });
  at(11, () => { oval(c, 1, 2, 28, 28, 0, 'rgba(90,150,190,.28)'); oval(c, 0, 0, 27, 27, 0, rad(c, -8, -10, 44, '#ffffff', '#f6fbff', '#d3e8f4', '#9cc6de')); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, 24.5, 2.6, 5.4); c.stroke(); oval(c, -10, -11, 6.5, 4.6, -0.7, '#fff'); c.lineWidth = 2; c.strokeStyle = 'rgba(255,190,225,.5)'; c.beginPath(); c.arc(0, 0, 21, 0.2, 1.4); c.stroke(); });
  at(12, () => { c.fillStyle = rad(c, 0, 0, 31, 'rgba(255,255,255,.9)', 'rgba(255,255,255,.7)', 'rgba(255,255,255,0)'); c.fillRect(-32, -32, 64, 64); });
}

const MAXP = 460;
export class Effects {
  constructor(gl, hair) {
    this.hair = hair; this.atlas = new Sprite(gl, [0, 0, CELL * COLS, CELL * 4], 1, paintAtlas).freeze();
    this.p = []; for (let i = 0; i < MAXP; i++) this.p.push({ life: 0 });
    this.next = 0; this.foam = []; this.popped = 0;
  }
  /** kind, x, y and any of: vx vy size life g drag spin rot c:[r,g,b 0..255] a grow over */
  add(kind, x, y, o = {}) {
    const q = this.p[this.next]; this.next = (this.next + 1) % MAXP;
    q.kind = KIND[kind]; q.x = x; q.y = y; q.vx = o.vx || 0; q.vy = o.vy || 0; q.size = o.size || 6; q.life = q.max = o.life || 0.8; q.g = o.g || 0; q.drag = o.drag ?? 1; q.spin = o.spin || 0; q.rot = o.rot || 0;
    const c = o.c || [255, 255, 255]; q.r = c[0] / 255; q.gr = c[1] / 255; q.b = c[2] / 255; q.a = o.a ?? 1; q.grow = o.grow || 0; q.floor = o.floor; q.stretch = o.stretch || 0; q.sway = o.sway || 0;
    return q;
  }
  burst(kind, x, y, n, speed, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(0.35, 1) * speed; this.add(kind, x, y, { ...o, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), size: (o.size || 6) * rnd(0.6, 1.3), life: (o.life || 0.8) * rnd(0.7, 1.2), c: Array.isArray(o.cs) ? o.cs[(rnd() * o.cs.length) | 0] : o.c, rot: rnd(TAU), spin: o.spin ? rnd(-o.spin, o.spin) : 0 }); } }

  update(dt) {
    for (const q of this.p) {
      if (q.life <= 0) continue;
      q.life -= dt; const d = Math.pow(q.drag, dt * 60); q.vx *= d; q.vy = q.vy * d + q.g * dt;
      q.x += (q.vx + (q.sway ? Math.sin(q.life * 5 + q.rot) * q.sway : 0)) * dt; q.y += q.vy * dt; q.rot += q.spin * dt; q.size += q.grow * dt;
      if (q.floor && q.y > q.floor) { q.y = q.floor; q.vy = 0; q.vx *= 0.5; q.life = Math.min(q.life, 0.18); }
    }
    const h = this.hair;
    for (let i = this.foam.length - 1; i >= 0; i--) {
      const f = this.foam[i]; f.r += (f.want - f.r) * Math.min(1, dt * 7);
      if (f.fall) { f.vy += 260 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt; if (f.life <= 0) { this.foam.splice(i, 1); } continue; }
      if ((f.k / N | 0) >= h.count) { this.foam.splice(i, 1); continue; }
      const tx = h.x[f.k] + f.ox, ty = h.y[f.k] + f.oy; f.x += (tx - f.x) * 0.55; f.y += (ty - f.y) * 0.55;
    }
  }
  addFoam(k, tint) {
    const h = this.hair; if (this.foam.length > 190) { this.foam[(rnd() * 190) | 0].want += 0.6; return; }
    const f = { k, ox: rnd(-7, 7), oy: rnd(-7, 7), r: 1, want: rnd(6, 15), x: h.x[k], y: h.y[k], vx: 0, vy: 0, life: 1, c: tint };
    this.foam.push(f); this.foam.sort((a, b) => a.want - b.want);
  }
  /** Water at (x, y): foam there slides off. */
  rinse(x, y, R) { let n = 0; for (const f of this.foam) if (!f.fall && Math.abs(f.x - x) < R && Math.abs(f.y - y) < R && rnd() < 0.09) { f.fall = true; f.vy = rnd(30, 90); f.vx = rnd(-25, 25); f.life = rnd(0.5, 1); n++; } return n; }
  dropFoam() { for (const f of this.foam) if (!f.fall) { f.fall = true; f.vx = (f.x) * rnd(1, 3); f.vy = rnd(-160, -20); f.life = rnd(0.4, 0.9); } }

  quad(P, kind, x, y, size, rot, a, r, g, b, sy = 1) {
    const s = this.atlas, c = Math.cos(rot) * size / 32, n = Math.sin(rot) * size / 32, u = (kind % COLS) / COLS, v = ((kind / COLS) | 0) / 4;
    P.quad(s.tex, c, n, -n * sy, c * sy, x - 32 * c + 32 * n * sy, y - 32 * n - 32 * c * sy, 64, 64, u, v, u + 1 / COLS, v + 1 / 4, a, r, g, b);
  }
  drawFoam(P) { for (const f of this.foam) { const c = f.c || [255, 255, 255], m = 0.28; this.quad(P, KIND.foam, f.x, f.y, f.r * 1.18, 0, f.fall ? clamp(f.life * 2.4, 0, 0.96) : 0.96, 1 - m + m * c[0] / 255, 1 - m + m * c[1] / 255, 1 - m + m * c[2] / 255); } }
  draw(P) {
    for (const q of this.p) if (q.life > 0) { const t = q.life / q.max, a = q.a * Math.min(1, t * 3) * Math.min(1, (1 - t) * 14 + 0.2); this.quad(P, q.kind, q.x, q.y, q.size, q.stretch ? Math.atan2(q.vy, q.vx) - 1.57 : q.rot, a, q.r, q.gr, q.b, q.stretch || 1); }
  }
}
export { KIND };
