import { S, save, now, q, buzz } from './state.js';
import { dayNo, local, hijri } from './sky.js';
import { mood } from './mood.js';
import { scene } from './gl.js';
import { loadArt, draw, sprite, tintKey, KIND, bouquet } from './art.js';
import * as snd from './sound.js';
import { Birds } from './birds.js';
import { openBouquet } from './bouquet.js';
import { openBeads } from './beads.js';
const $ = i => document.getElementById(i), stage = $('stage'), cg = $('gl'), co = $('ov'), g = co.getContext('2d'), hand = $('hand'), rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let qual = 1, slow = 0, seen = 0, half = 0; let W = 360, H = 720, D = 1, V, J, F, M, world, T0 = performance.now();
// scene picture (0..1, 0..1) to screen
const X = x => x * W, Y = y => H - (1 - y) * 2 * W, uy = y => 1 - (H - y) / (2 * W);
const small = (navigator.deviceMemory || 4) <= 2 || q.has('small');
function size() {
  const w = innerWidth, h = innerHeight; W = Math.min(w, h / 1.5); H = Math.min(h, W * 2.6); stage.style.width = W + 'px'; stage.style.height = H + 'px'; D = Math.min(devicePixelRatio || 1, small ? 1.4 : 2);
  co.width = W * D; co.height = H * D; const k = Math.min(D, 1.75, (small ? 620 : 900) / W) * qual; cg.width = Math.round(W * k); cg.height = Math.round(H * k); g.setTransform(D, 0, 0, D, 0, 0); g.dpr = D; still = 0;
}
let still = 0;
/* ---------- what is grown, what is open: a small map the picture reads ---------- */
const GW = 128, GH = 256, map = new Uint8Array(GW * GH * 4); let near, fall, kind0, dirtyMap = true, season = 0, cat = true;
const open = [], goal = [];       // each flower, 0 bud .. 1 open
const jug = { x: 0, y: 0, tilt: 0, held: false, home: true, auto: null, pour: 0 };
const jugBox = () => J.pts.jug;
function plan() {
  near = new Int16Array(GW * GH).fill(-1); fall = new Float32Array(GW * GH); kind0 = new Float32Array(GW * GH);
  for (let j = 0, n = 0; j < GH; j++) for (let i = 0; i < GW; i++, n++) {
    const x = (i + .5) / GW, y = (j + .5) / GH; let b = 1.75, k = -1; for (let f = 0; f < F.length; f++) { const [, fx, fy, fr] = F[f], d = Math.hypot(x - fx, (y - fy) * 2) / (fr + .004); if (d < b) { b = d; k = f; } } near[n] = k; fall[n] = k < 0 ? 0 : 1 - ss(1.25, 1.75, b);
    kind0[n] = y < .655 ? ss(.455, .53, x) : ss(.62, .70, x) * (1 - ss(.665, .70, y));      // where the pomegranate and its shadow are
  }
}
const box = (p, x, y, m = .012) => { const b = J.box[p]; return ss(b[0] - m, b[0] + m * .4, x) * (1 - ss(b[2] - m * .4, b[2] + m, x)) * (1 - ss(b[3] - .002, b[3] + .012, y)); };
function paintMap() {
  dirtyMap = false; const jb = J.pts.jug, ct = J.pts.cat, up = !jug.home;
  for (let j = 0, n = 0; j < GH; j++) for (let i = 0; i < GW; i++, n++) {
    const x = (i + .5) / GW, y = (j + .5) / GH; let r = 1, b = near[n] >= 0 ? fall[n] * open[near[n]] : 0; const tr = kind0[n];
    for (const p of [4, 5]) { const s = S.g[p]; if (s < 1) { const m = box(p, x, y); if (m > .01) { const B = J.box[p], hh = cl((B[3] - .055 - y) / (B[3] - .055 - B[1])), v = ss(0, .30, s * 1.32 - hh * 1.0); r = Math.min(r, 1 - m * (1 - v)); b *= v; } } }
    if (tr > 0) { r = season === 0 ? Math.min(r, 1 - tr) : r; b = Math.max(b, season === 2 ? tr : 0); }
    if (up) { const d = Math.hypot((x - jb[0]) / .165, (y - jb[1]) / .075); r = Math.min(r, ss(.82, 1.05, d)); }
    if (cat) { const d = Math.hypot((x - ct[0] - .012) / .105, (y - ct[1] + .005) / .040); if (d < 1.1) { const m = 1 - ss(.85, 1.08, d); b = Math.max(b, m); } }
    map[n * 4] = r * 255; map[n * 4 + 1] = b * 255; map[n * 4 + 3] = 255;
  }
  V.grow(map, GW, GH);
}
/* ---------- watering ---------- */
const drops = [], bits = [], fliers = []; const plants = [2, 4, 5, 3, 6, 1, 7];
const flowersOf = p => F.map((f, i) => i).filter(i => F[i][0] === p);
function plantAt(x, y, pad = .02) { let best = 0, by = -1; for (const p of plants) { const b = J.box[p]; if (x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + .10 && !(p === 7 && x < .74 && y > .30) && !(p === 1 && y > .60)) { const front = [0, .55, .92, .72, .90, .93, .74, .3][p]; if (front > by) { by = front; best = p; } } } return best; }
/** dragging: the water falls on the first plant whose top is below the spout */
function under(x, y) { const c = [1, 2, 3, 4, 5, 6].filter(p => { const b = J.box[p]; return x > b[0] - .015 && x < b[2] + .015 && b[1] > y - .035 && !(p === 1 && x > .36); }).sort((a, b) => J.box[a][1] - J.box[b][1]); return c[0] || plantAt(x, y + .02, .02) || plantAt(x, .80, .02); }
let openT = 0;
function drink(p, x, dt) {
  if (p === 7) { if (Math.random() < dt * 5) leaf(x); return; }
  if (S.g[p] !== undefined && S.g[p] < 1) { S.g[p] = Math.min(1, S.g[p] + dt / 1.9); dirtyMap = true; if (S.g[p] >= 1) save(); return; }
  if ((openT -= dt) > 0) return; openT = p === 1 ? .07 : .17; const c = flowersOf(p).filter(i => goal[i] < 1).sort((a, b) => Math.abs(F[a][1] - x) - Math.abs(F[b][1] - x)); if (!c.length) return;
  const i = c[Math.random() * Math.min(3, c.length) | 0]; goal[i] = 1; S.open[i] = 1; S.done.water = 1; save(); snd.bloom(); const [, fx, fy] = F[i]; for (let k = 0; k < 5; k++) bits.push({ x: X(fx), y: Y(fy), vx: rnd(-26, 26), vy: rnd(-46, -8), l: rnd(.5, .9), a: 0, s: rnd(1.5, 3.2), c: '255,240,190' });
}
const leaf = x => { const b = J.box[7]; bits.push({ x: X(rnd(b[0] + .05, .98)), y: Y(rnd(b[1] + .05, .42)), vx: rnd(-14, 6), vy: 22, l: 6, a: 0, s: W * .016, leaf: season === 0 ? '214,160,58' : '96,140,54', w: rnd(0, 6), fl: Y(rnd(.70, .74)) }); };
const spout = () => { const a = jug.tilt, k = W * .25 / 2.1, dx = -.94, dy = -.44; return [jug.x + (dx * Math.cos(a) - dy * Math.sin(a)) * k, jug.y + (dx * Math.sin(a) + dy * Math.cos(a)) * k]; };
function jugStep(dt) {
  if (jug.home) return; const a = jug.auto; let pour = false;
  if (a) { a.t += dt; const h = J.pts.jug, k = a.t < .7 ? ss(0, .7, a.t) : a.t < 3.3 ? 1 : 1 - ss(3.3, 4, a.t); jug.x = X(h[0]) + (a.x - X(h[0])) * k; jug.y = Y(h[1]) + (a.y - Y(h[1])) * k - Math.sin(k * Math.PI) * W * .05; pour = a.t > .75 && a.t < 3.2; if (a.t > 4) return rest(); }
  else if (jug.held) pour = uy(jug.y) < .845;
  else { const h = J.pts.jug, d = Math.hypot(X(h[0]) - jug.x, Y(h[1]) - jug.y); if (d < 6) return rest(); const s = Math.min(1, dt * 7); jug.x += (X(h[0]) - jug.x) * s; jug.y += (Y(h[1]) - jug.y) * s; }
  jug.tilt += ((pour ? -.62 : 0) - jug.tilt) * Math.min(1, dt * 7); const go = pour && jug.tilt < -.42; if (go !== jug.pour) { jug.pour = go; snd.pour(go); }
  if (go) { const [sx, sy] = spout(), ux = sx / W, p = a ? a.p : under(ux, uy(sy)); const base = p ? J.box[p] : null, by = p === 7 ? Y(.715) : p === 1 ? Y(.62) : p ? Y(base[1] + (base[3] - base[1]) * .55) : Y(cl(uy(sy) + .16, .70, .97)); jug.at = p; for (let i = 0; i < 3; i++) drops.push({ x: sx + rnd(-1.5, 1.5), y: sy + rnd(-2, 2), vx: rnd(-26, -10), vy: rnd(10, 40), fl: Math.max(by, sy + 24) + rnd(-8, 8), p }); if (p) drink(p, a ? rnd(J.box[p][0], J.box[p][2]) : ux, dt); }
}
function rest() { jug.home = true; jug.auto = null; jug.held = false; jug.tilt = 0; jug.pour = false; snd.pour(false); dirtyMap = true; }
function serve(p) { if (!jug.home) return; const b = J.box[p], cx = p === 7 ? .86 : (b[0] + b[2]) / 2, top = p === 1 ? .40 : p === 7 ? .30 : b[1]; jug.home = false; jug.auto = { p, t: 0, x: X(cl(cx + .10, .12, .92)), y: Y(top - .055) }; const h = J.pts.jug; jug.x = X(h[0]); jug.y = Y(h[1]); dirtyMap = true; }
/* ---------- picking ---------- */
function pick(i) { const [p, x, y, r] = F[i]; goal[i] = 0; open[i] = 0; S.open[i] = 0; dirtyMap = true; snd.snip(); S.done.pick = (S.done.pick || 0) + 1; const v = J.pts.vase; fliers.push({ n: p, x0: X(x), y0: Y(y), x1: X(v[0]), y1: Y(v[1]) - W * .10, t: 0, w0: r * W * 2.4 }); buzz(8); save(); }
/* ---------- grain ---------- */
const grains = [];
function scatter(px, py) { const b = J.pts.bowl; snd.grain(); const heap = px ? [[px, py]] : [[.64, .892], [.368, .892], [.64, .892], [.915, .952]]; for (let i = 0; i < 42; i++) { const [x, y] = heap[i % heap.length], a = rnd(0, 6.3), r = Math.sqrt(Math.random()); grains.push({ x0: X(b[0]), y0: Y(b[1] - .01), x: X(cl(x + Math.cos(a) * r * (px ? .085 : .05), .03, .97)), y: Y(cl(y + Math.sin(a) * r * .026, .735, .985)), t: -rnd(0, .25) }); } if (grains.length > 120) grains.splice(0, grains.length - 120); S.done.grain = 1; save(); world.feed(M.h > -4); }
/* ---------- drawing on top ---------- */
function over(dt, t) {
  g.clearRect(0, 0, W, H); const tint = M.tint; tintKey(tint);
  if (lights) garland(t);
  // flowers in the blue vase
  const v = J.pts.vase; if (S.vase.length) bouquet(g, S.vase, X(v[0]), Y(v[1]) + W * .012, W * .092, tint);
  if (S.vase.length >= 3 && !S.done.send) glow(X(v[0]), Y(v[1]), W * .16, .25 + .2 * Math.sin(t * 3));
  if (lampV > .02) { const p = J.pts.lamp, f = .9 + .06 * Math.sin(t * 11) + .04 * Math.sin(t * 23); glow(X(p[0]), Y(p[1]) + 4, W * .20 * f, lampV * (.30 + .30 * M.night)); }
  for (const s of grains) { s.t += dt / .5; if (s.t < 0) continue; const k = Math.min(1, s.t), x = s.x0 + (s.x - s.x0) * k, y = s.y0 + (s.y - s.y0) * k - Math.sin(k * Math.PI) * W * .16; g.fillStyle = `rgb(${[236, 186, 104].map((c, i) => c * tint[i] | 0)})`; g.beginPath(); g.ellipse(x, y, W * .0062, W * .0038, x, 0, 7); g.fill(); }
  world.draw(g, dt, t, tint, grains);
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.vy += 900 * dt; const y0 = d.y; d.x += d.vx * dt; d.y += d.vy * dt; g.strokeStyle = `rgba(${[205, 232, 250].map((c, i2) => c * (.35 + .65 * tint[i2]) | 0)},.8)`; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(d.x, y0 - 3); g.lineTo(d.x, d.y); g.stroke(); if (d.y > d.fl) { drops.splice(i, 1); if (Math.random() < .35) for (let k = 0; k < 2; k++) bits.push({ x: d.x, y: d.fl, vx: rnd(-40, 40), vy: rnd(-70, -20), l: .28, a: 0, s: 1.6, c: '215,236,250' }); if (Math.random() < .05) snd.drop(); } }
  if (!jug.home) draw(g, 'jug', jug.x, jug.y, W * .25, tint, jug.tilt);
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.a += dt; if (b.a > b.l) { bits.splice(i, 1); continue; } if (b.leaf) { if (b.y < b.fl) { b.x += (b.vx + Math.sin(b.a * 3 + b.w) * 26) * dt; b.y += b.vy * dt; } g.save(); g.translate(b.x, b.y); g.rotate(Math.sin(b.a * 2.4 + b.w) * 1.1); g.globalAlpha = 1 - ss(b.l - 1, b.l, b.a); g.fillStyle = `rgb(${b.leaf.split(',').map((c, k) => c * tint[k] | 0)})`; g.beginPath(); g.ellipse(0, 0, b.s, b.s * .38, 0, 0, 7); g.fill(); g.restore(); continue; } b.vy += 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = `rgba(${b.c},${(1 - b.a / b.l) * .9})`; g.beginPath(); g.arc(b.x, b.y, b.s, 0, 7); g.fill(); }
  for (let i = fliers.length - 1; i >= 0; i--) { const f = fliers[i]; f.t += dt / .8; const k = ss(0, 1, f.t), x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * W * .22; draw(g, KIND[f.n] + '0', x, y, f.w0 + (W * .085 - f.w0) * k + Math.sin(k * Math.PI) * W * .05, tint, k * 2.2); if (f.t >= 1) { fliers.splice(i, 1); S.vase.push(KIND[f.n]); if (S.vase.length > 18) S.vase.shift(); save(); } }
}
function glow(x, y, r, a) { const q2 = g.createRadialGradient(x, y, 0, x, y, r); q2.addColorStop(0, `rgba(255,214,130,${a})`); q2.addColorStop(.35, `rgba(255,190,90,${a * .35})`); q2.addColorStop(1, 'rgba(255,170,60,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q2; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over'; }
/* little lamps along the wall in Ramadan and on Eid */
let lights = false; function garland(t) { const n = 17, c = ['255,196,90', '120,230,170', '255,120,110', '140,190,255']; g.lineWidth = 1.2; g.strokeStyle = '#1c1a18'; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60 * .80, y = Y(.318 + .010 * Math.abs(Math.sin(u / .80 * Math.PI * 4))); i ? g.lineTo(X(u), y) : g.moveTo(X(u), y); } g.stroke(); for (let i = 0; i < n; i++) { const u = (i + .5) / n * .80, x = X(u), y = Y(.318 + .010 * Math.abs(Math.sin(u / .80 * Math.PI * 4))) + 4, k = (.35 + .65 * M.night) * (.75 + .25 * Math.sin(t * 1.3 + i * 1.9)); glow(x, y, W * .05, k); g.fillStyle = `rgba(${c[i % 4]},${.6 + .4 * k})`; g.beginPath(); g.arc(x, y, W * .0085, 0, 7); g.fill(); } }
/* ---------- a hand shows the way, only until she has done it once ---------- */
let idle = 0, hintT = 0;
function hint(dt) {
  if (busy() || S.done.send && S.done.pick) return hand.classList.remove('see'); idle += dt; const wait = S.done.water ? 9 : 2.6; if (idle < wait) { hand.classList.remove('see'); hintT = 0; return; }
  let a, b; const j = J.pts.jug, v = J.pts.vase, ready = open.findIndex((o, i) => o > .95 && F[i][0] === 2);
  if (!S.done.water) { a = [j[0], j[1]]; a[1] -= .02; b = [.275, .71]; } else if ((S.done.pick || 0) < 3 && ready >= 0) a = b = [F[ready][1], F[ready][2]]; else if (!S.done.vase && S.vase.length) a = b = v; else if (!S.done.grain) a = b = J.pts.bowl; else return hand.classList.remove('see');
  hintT += dt; const c = hintT % 3.2, k = ss(.5, 1.9, c), tap = a === b ? Math.sin(cl(c % 1.6 / .5) * Math.PI) * 10 : 0; hand.removeAttribute('hidden'); hand.classList.toggle('see', c > .1 && c < 2.9); const hx = X(a[0] + (b[0] - a[0]) * k), hy = Y(a[1] + (b[1] - a[1]) * k); hand.style.transform = a === b && hy > H - 74 ? `translate(${hx - 39}px,${hy - 72 + tap}px) rotate(180deg)` : `translate(${hx - 24}px,${hy + 2 - tap}px)`;
}
const busy = () => !$('bq').hidden || !$('tb').hidden;
/* ---------- touch ---------- */
let down = null;
co.addEventListener('pointerdown', e => { snd.wake(); idle = 0; if (down) return; const r = co.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, u = x / W, w = uy(y), j = J.pts.jug; down = { id: e.pointerId, x, y, t: performance.now(), jug: false }; try { co.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
  if (Math.hypot(u - j[0], (w - j[1]) * 2) < .165 && (jug.home || !jug.auto) || !jug.home && Math.hypot(x - jug.x, y - jug.y) < W * .13) down.jug = true; });
co.addEventListener('pointermove', e => { if (!down || e.pointerId !== down.id) return; idle = 0; const r = co.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (down.jug && (jug.held || Math.hypot(x - down.x, y - down.y) > 7)) { if (!jug.held) { jug.auto = null; if (jug.home) { jug.x = down.x; jug.y = down.y; } jug.home = false; jug.held = true; dirtyMap = true; } jug.x = cl(x + W * .04, W * .10, W * .97); jug.y = Math.max(W * .1, y - W * .10); } });
const upp = e => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (jug.held) { jug.held = false; return; } if (e.type === 'pointercancel') return; tap(d.x, d.y, d.jug); };
co.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // or the same tap would also press a button on the page that opens
co.addEventListener('pointerup', upp); co.addEventListener('pointercancel', upp);
const at = (n, u, w, r) => { const p = J.pts[n]; return Math.hypot(u - p[0], (w - p[1]) * 2) < r; };
function tap(x, y, onJug) {
  const u = x / W, w = uy(y);
  if (onJug) { const b = [2, 4, 5, 3, 6, 1].map(p => [p, flowersOf(p).filter(i => goal[i] < 1).length + (S.g[p] < 1 ? 9 : 0)]).sort((a, c) => c[1] - a[1]); serve(b[0][1] ? b[0][0] : 2); return; }
  if (w > .852 && at('vase', u, w, .16) || S.vase.length && w > .835 && Math.hypot(u - J.pts.vase[0], (w - J.pts.vase[1] + .05) * 2) < .10) { if (S.vase.length) { S.done.vase = 1; save(); hand.classList.remove('see'); rest(); openBouquet({ gl: cg, M, shot }); } else { idle = 99; snd.tick(); } return; }
  if (at('bowl', u, w, .14)) return scatter();
  if (world.poke(x, y)) return;
  const far = n => { const p = J.pts[n]; return Math.hypot(u - p[0], (w - p[1]) * 1.25); }, tl = far('lamp'), tt = far('tasbeeh');
  if (tt < .115 && tt < tl) { hand.classList.remove('see'); rest(); openBeads({ shot }); return; }
  if (tl < .115) { S.lamp = S.lamp ? 0 : 1; snd.lamp(S.lamp); save(); return; }
  let best = -1, bd = 1; F.forEach(([p, fx, fy, r], i) => { if (open[i] > .8) { const d = Math.hypot(u - fx, (w - fy) * 2) / (r * 1.25 + .012); if (d < bd) { bd = d; best = i; } } }); if (best >= 0) return pick(best);
  if (cat && Math.hypot((u - J.pts.cat[0]) / .11, (w - J.pts.cat[1]) / .042) < 1) { snd.purr(); buzz([12, 60, 12, 60, 12]); for (let i = 0; i < 6; i++) bits.push({ x: X(J.pts.cat[0]) + rnd(-14, 14), y: Y(J.pts.cat[1]) - 14, vx: rnd(-12, 12), vy: rnd(-60, -30), l: 1.1, a: 0, s: rnd(1.6, 3), c: '255,225,170' }); return; }
  const p = plantAt(u, w); if (p) return serve(p);
  if (Math.hypot((u - J.pts.door[0]) / .13, (w - J.pts.door[1]) / .13) < 1) { snd.knock(); world.startle(); return; }
  if (w > .735) return scatter(u, w); if (w < .30) world.flock();
}
/* ---------- buttons ---------- */
const sb = $('snd'); sb.classList.toggle('mute', !!S.mute); sb.onclick = () => { S.mute = S.mute ? 0 : 1; snd.wake(); snd.mute(S.mute); sb.classList.toggle('mute', !!S.mute); save(); };
/** the garden as a still picture, for behind the bouquet and the beads */
function shot(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); V.draw(uni(performance.now())); const s = Math.max(w / cg.width, h / cg.height); k.drawImage(cg, (w - cg.width * s) / 2, h - cg.height * s, cg.width * s, cg.height * s); return c; }
/* ---------- the day ---------- */
function newDay() {
  const d = dayNo(now()), l = local(now()), m = l.getUTCMonth() + 1; season = [12, 1, 2].includes(m) ? 0 : m < 8 ? 1 : 2; if (q.has('s')) season = +q.get('s'); const hj = hijri(now()); lights = hj.m === 9 || hj.m === 10 && hj.d <= 3 || hj.m === 12 && hj.d >= 10 && hj.d <= 12 || q.has('eid');
  const h = (d * 2654435761 >>> 0) / 2 ** 32; if (!S.first) { S.first = d; S.day = d; S.open = F.map(() => 0); } cat = d === S.first || h > .34;
  if (S.open.length !== F.length) S.open = F.map((_, i) => S.open[i] || 0);
  if (d > S.day) { S.open = S.open.map(o => o && Math.random() < .42 ? 0 : o); S.day = d; save(); }
  F.forEach((_, i) => { goal[i] = open[i] = S.open[i]; }); dirtyMap = true; world?.today(d === S.first ? 1 : d % 4 === 0 ? 1 : 0);
}
let lampV = S.lamp, last = 0, moodAt = 0; const uni = ts => ({ ...M.u, uLamp: lampV * (1 + .05 * Math.sin(ts * .011) + .03 * Math.sin(ts * .027)), uS: [1, H / W], uT: calm ? 0 : (ts - T0) / 1000 % 3600, uWind: calm ? 0 : 1 });
function frame(ts) {
  requestAnimationFrame(frame); const raw = (ts - last) / 1000, dt = Math.min(.05, raw); if (dt < .012 || document.hidden) return; last = ts; if (busy()) { still = 1; return; }
  lampV += (S.lamp - lampV) * Math.min(1, dt * 6); if (ts - moodAt > 4000 || Math.abs(lampV - S.lamp) > .01 || !M) { moodAt = ts; M = mood(now(), lampV, H / W); snd.night(ss(.3, 1, M.night)); if (dayNo(now()) !== S.day) newDay(); }
  F.forEach((_, i) => { if (open[i] < goal[i]) { open[i] = Math.min(1, open[i] + dt / 1.25); dirtyMap = true; } }); jugStep(dt); if (dirtyMap) paintMap(); if ((half = !half) || jug.pour) V.draw(uni(ts)); over(dt, (ts - T0) / 1000); hint(dt);
  // an older phone gets a slightly softer picture instead of a slow one
  seen++; if (raw > .034) slow++; if (seen >= 90) { if (slow > 40 && qual > .5) { qual *= .8; size(); } seen = slow = 0; }
}
(async () => {
  size(); addEventListener('resize', size); J = await (await fetch('scene.json')).json(); F = J.flowers.filter(f => f[0] < 7);
  const [v] = await Promise.all([scene(cg, small), loadArt()]); V = v; if (!V) { document.body.style.background = '#16202c url(cover.jpg) center/cover'; $('load').remove(); return; }
  world = new Birds({ X, Y, W: () => W, H: () => H, open, F, night: () => M.night, warm: () => { const m = local(now()).getUTCMonth(); return m > 3 && m < 9; }, h: () => M.h }); newDay(); M = mood(now(), lampV, H / W); plan(); if (q.has('full')) { F.forEach((_, i) => { goal[i] = open[i] = 1; }); S.g[4] = S.g[5] = 1; }
  requestAnimationFrame(ts => { last = ts; frame(ts + 20); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 1000); });
  if (q.has('dev')) window.G = { S, J, F, open, goal, jug, world, tap, serve, scatter, pick, X, Y, get M() { return M; }, get W() { return W; }, get H() { return H; }, grains };
  if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
