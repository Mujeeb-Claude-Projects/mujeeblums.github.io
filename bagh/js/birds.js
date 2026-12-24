import { draw } from './art.js';
import * as snd from './sound.js';
const rnd = (a, b) => a + Math.random() * (b - a), ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// places to stand, in the picture: x, y of the feet, size, and who may use it
const FLOOR = [[.655, .872, 1], [.362, .862, .98], [.622, .918, 1.06], [.93, .948, 1.1], [.366, .914, 1.05], [.688, .766, .80], [.065, .905, 1.04]], WALL = [[.36, .305, .60], [.47, .305, .60], [.55, .305, .60], [.63, .305, .60], [.10, .305, .60]];
export class Birds {
  constructor(o) { Object.assign(this, o); this.b = []; this.fl = []; this.bf = []; this.jg = []; this.next = 3; this.hud = 0; }
  today(h) { this.hud = h ? rnd(25, 60) : 0; }
  free(list) { const u = this.b.filter(b => b.st !== 'leave').map(b => b.spot); const f = list.filter(s => !u.includes(s)); return f[Math.random() * f.length | 0]; }
  come(kind, list, stay) { const s = this.free(list); if (!s) return; const side = Math.random() < .5 ? -1 : 1, W = this.W(); const x1 = this.X(s[0]), y1 = this.Y(s[1]); this.b.push({ kind, spot: s, x1, y1, x0: side < 0 ? -W * .2 : W * 1.2, y0: Math.min(y1 - W * .4, this.Y(rnd(.05, .24))), k: s[2] * (kind === 'dove' ? 1.22 : kind === 'hud' ? 1.25 : 1), st: 'come', t: 0, d: rnd(1.3, 1.9), dir: -side, stay, pose: 'stand', pt: 0, hop: 0, ox: 0 }); }
  feed(day) { const n = day ? 5 : 2; for (let i = 0; i < n; i++) setTimeout(() => this.come(day ? (i === 2 ? 'dove' : 'sparrow') : 'dove', FLOOR, rnd(14, 24)), 900 + i * rnd(450, 900)); }
  startle() { this.b.forEach(b => { if (b.st === 'sit') this.go(b); }); }
  go(b) { b.st = 'leave'; b.t = 0; b.x0 = b.x1 + b.ox; b.y0 = b.y1; b.dir = Math.random() < .5 ? -1 : 1; b.x1 = b.dir > 0 ? this.W() * 1.25 : -this.W() * .25; b.y1 = b.y0 - this.W() * rnd(.7, 1.1); b.d = rnd(1.2, 1.7); snd.wings(); }
  poke(x, y) { const W = this.W(); for (const b of this.b) if (b.st === 'sit' && Math.hypot(x - b.x1 - b.ox, y - b.y1 + W * .05 * b.k) < W * .06 * b.k + 8) { b.kind === 'dove' ? snd.coo(1.4) : snd.chirp(1.4); b.hop = 1; b.pokes = (b.pokes || 0) + 1; if (b.pokes > 2) this.go(b); return true; } return false; }
  flock() { if (this.fl.length || this.h() < -3) return; const n = 11; for (let i = 0; i < n; i++) this.fl.push({ a: rnd(-.5, .5), r: rnd(.8, 1.2), h: rnd(-.03, .03), p: rnd(0, 6), t: 0 }); snd.wings(); }
  draw(g, dt, t, tint, grains) {
    const W = this.W(), day = this.h() > -3;
    // pigeons wheeling far away
    for (let i = this.fl.length - 1; i >= 0; i--) { const f = this.fl[i]; f.t += dt; const k = f.t / 13; if (k > 1) { this.fl.splice(i, 1); continue; } const a = k * 9 + f.a, x = W * (-.15 + 1.3 * k + Math.cos(a) * .16 * f.r), y = this.Y(.17 + f.h) + Math.sin(a) * W * .10 * f.r, w = W * .013 * (1 + .3 * Math.sin(a)), z = Math.sin(t * 13 + f.p); g.strokeStyle = `rgba(${tint.map(v => 70 * v | 0)},.85)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x - w, y - z * w * .7); g.quadraticCurveTo(x - w * .4, y - w * .3, x, y); g.quadraticCurveTo(x + w * .4, y - w * .3, x + w, y - z * w * .7); g.stroke(); }
    if ((this.next -= dt) < 0) { this.next = rnd(9, 20); if (day && this.b.length < 5) { const w = Math.random(); w < .45 ? this.come('sparrow', WALL, rnd(10, 20)) : w < .7 ? this.come('dove', WALL, rnd(14, 26)) : w < .93 ? this.come('sparrow', FLOOR, rnd(8, 15)) : this.flock(); } if (day && Math.random() < .6) snd.chirp(.5); }
    if (this.hud > 0 && day && (this.hud -= dt) <= 0) this.come('hud', WALL.slice(0, 3), 40);
    for (let i = this.b.length - 1; i >= 0; i--) {
      const b = this.b[i], S = W * .150 * b.k; b.t += dt; let x, y, pose, rot = 0;
      if (b.st !== 'sit') { const k = Math.min(1, b.t / b.d), e = b.st === 'come' ? 1 - (1 - k) ** 1.7 : k ** 1.35; x = b.x0 + (b.x1 - b.x0) * e; y = b.y0 + (b.y1 - b.y0) * (b.st === 'come' ? ss(e) : e) - (b.st === 'come' ? Math.sin(e * Math.PI) * W * .04 : 0); pose = ['up', 'mid', 'down', 'mid'][(t * (b.kind === 'sparrow' ? 17 : 12) + i) % 4 | 0]; rot = (b.st === 'come' ? .10 : -.32) * b.dir; if (k >= 1) { if (b.st === 'leave') { this.b.splice(i, 1); continue; } b.st = 'sit'; b.t = 0; b.kind === 'dove' ? Math.random() < .6 && snd.coo(.7) : Math.random() < .5 && snd.chirp(.7); } }
      else {
        const floor = b.spot[1] > .7, food = floor && grains.some(s => s.t > 1 && Math.abs(s.x - b.x1 - b.ox) < W * .11 && Math.abs(s.y - b.y1) < W * .10);
        if ((b.pt -= dt) < 0) { const r = Math.random(); if (food && r < .72) { b.pose = b.pose === 'peck' ? 'half' : 'peck'; b.pt = rnd(.10, .22); if (b.pose === 'peck') { let j = -1, bd = 1e9; grains.forEach((s, n) => { const d = Math.abs(s.x - b.x1 - b.ox - b.dir * W * .04) + Math.abs(s.y - b.y1); if (s.t > 1 && d < bd) { bd = d; j = n; } }); if (j >= 0 && Math.random() < .7) grains.splice(j, 1); } } else if (r < .86) { b.pose = Math.random() < .5 ? 'look' : 'stand'; b.pt = rnd(.3, food ? .5 : 1.6); } else { b.hop = 1; b.dir = Math.random() < .5 ? -b.dir : b.dir; b.pose = 'stand'; b.pt = .4; b.to = Math.max(-W * .03, Math.min(W * .03, b.ox + b.dir * W * .025)); } if (Math.random() < .035) b.kind === 'dove' ? snd.coo(.6) : snd.chirp(.6); }
        if (b.hop > 0) { b.hop = Math.max(0, b.hop - dt * 4.5); if (b.to !== undefined) b.ox += (b.to - b.ox) * Math.min(1, dt * 9); } if (b.t > b.stay && !food || b.t > 60) { this.go(b); continue; }
        x = b.x1 + b.ox; y = b.y1 - Math.sin(b.hop * Math.PI) * W * .022; pose = b.pose; g.fillStyle = 'rgba(30,14,8,.28)'; g.beginPath(); g.ellipse(b.x1 + b.ox, b.y1 + 1, S * .15, S * .034, 0, 0, 7); g.fill();
      }
      draw(g, `${b.kind}_${pose}`, x, y - S * .262, S, tint, rot, b.dir);
    }
    // butterflies by day, fireflies by night
    const o = this.open.filter(v => v > .9).length, want = day && this.h() > 4 ? Math.min(3, o / 9 | 0) : 0; while (this.bf.length < want) this.bf.push({ x: rnd(0, W), y: this.Y(.5), i: -1, s: rnd(.8, 1.1), p: rnd(0, 6) }); if (this.bf.length > want) this.bf.pop();
    for (const f of this.bf) { if (f.i < 0 || (f.w -= dt) < 0) { const c = this.F.map((_, i) => i).filter(i => this.open[i] > .9); f.i = c[Math.random() * c.length | 0]; f.w = rnd(4, 9); if (f.i === undefined) continue; } const q = this.F[f.i], tx = this.X(q[1]), ty = this.Y(q[2]) - W * .012, d = Math.hypot(tx - f.x, ty - f.y), far = d > 6; f.x += (tx - f.x) / (d + 1) * Math.min(d, W * .22 * dt) + (far ? Math.sin(t * 5 + f.p) * W * .10 * dt : 0); f.y += (ty - f.y) / (d + 1) * Math.min(d, W * .22 * dt) + (far ? Math.cos(t * 7 + f.p) * W * .16 * dt : 0); const z = far ? Math.abs(Math.sin(t * 15 + f.p)) : .35 + .6 * Math.abs(Math.sin(t * 1.4 + f.p)), w = W * .066 * f.s; for (const s of [-1, 1]) { g.save(); g.translate(f.x, f.y); g.rotate(.25); g.scale(s * Math.max(.34, z), 1); draw(g, 'wing', w * .29, 0, w, tint); g.restore(); } g.fillStyle = '#1a0e08'; g.beginPath(); g.ellipse(f.x, f.y, W * .0022, w * .15, .25, 0, 7); g.fill(); }
    const jn = this.night() > .8 && this.warm() ? 9 : 0; while (this.jg.length < jn) this.jg.push({ x: rnd(.02, .6), y: rnd(.5, .86), p: rnd(0, 6), r: rnd(.5, 1) }); if (!jn) this.jg.length = 0;
    g.globalCompositeOperation = 'lighter'; for (const f of this.jg) { const x = this.X(f.x + .05 * Math.sin(t * .31 * f.r + f.p)), y = this.Y(f.y + .025 * Math.sin(t * .47 * f.r + f.p * 2)), a = Math.max(0, Math.sin(t * 1.1 * f.r + f.p * 3)) ** 2, r = W * .026; if (a < .02) continue; const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(225,255,120,${a})`); c.addColorStop(.15, `rgba(190,240,80,${a * .5})`); c.addColorStop(1, 'rgba(140,220,40,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
  }
}
