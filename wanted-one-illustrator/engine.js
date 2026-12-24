/* Drawing engine: strokes, living sprites, eyes, mouths, sound.
   Every picture lives in a 1000 x 1000 space. A stroke is {c:colour index, w:width, f:filled?, p:[x,y,x,y...]} */
export const PAL = [
  ['#1b1f3b', 'black'], ['#e8322c', 'red'], ['#ff8a1f', 'orange'], ['#ffd21a', 'yellow'],
  ['#8fd12f', 'bright green'], ['#1f8f4a', 'green'], ['#4cc3f0', 'sky blue'], ['#2456d6', 'blue'],
  ['#8a3fd1', 'purple'], ['#ff6fb0', 'pink'], ['#8a5430', 'brown'], ['#9aa1ad', 'grey']];
export const INK = '#1b1f3b', PAPER = '#fffef9', SUN = '#ffc800', PINK = '#ff7d9c', SEA = '#1f63b5';
export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
export const back = t => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (a, b, c) => { let h = Math.imul(a + 11, 374761393) + Math.imul(b + 7, 668265263) + Math.imul(c + 3, 2147483647 / 3 | 0); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };

/* ---- strokes ---- */
/* line boil: each of three frames nudges the points a little, smoothly along the stroke */
function jx(p, i, fr, k, amp) { const n = i >> 3, t = (i % 8) / 8; return p[i * 2] + amp * lerp(hash(fr, k, n), hash(fr, k, n + 1), t); }
function jy(p, i, fr, k, amp) { const n = i >> 3, t = (i % 8) / 8; return p[i * 2 + 1] + amp * lerp(hash(fr + 9, k, n), hash(fr + 9, k, n + 1), t); }
export function drawStroke(g, s, k = 0, fr = 0, amp = 0, upto = 1) {
  const p = s.p, n = Math.max(1, Math.round((p.length / 2) * upto)); g.strokeStyle = g.fillStyle = PAL[s.c][0]; g.lineWidth = s.w; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (n < 2) { g.arc(jx(p, 0, fr, k, amp), jy(p, 0, fr, k, amp), s.w / 2, 0, TAU); g.fill(); return; }
  g.moveTo(jx(p, 0, fr, k, amp), jy(p, 0, fr, k, amp));
  for (let i = 1; i < n - 1; i++) { const x = jx(p, i, fr, k, amp), y = jy(p, i, fr, k, amp), a = jx(p, i + 1, fr, k, amp), b = jy(p, i + 1, fr, k, amp); g.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2); }
  g.lineTo(jx(p, n - 1, fr, k, amp), jy(p, n - 1, fr, k, amp));
  if (s.f && upto >= 1) { g.closePath(); g.fill(); } g.stroke();
}
export function drawStrokes(g, S, fr = 0, amp = 0, frac = 1) {
  if (frac >= 1) { S.forEach((s, k) => drawStroke(g, s, k, fr, amp)); return null; }
  let tot = 0; for (const s of S) tot += s.p.length; let left = tot * frac, tip = null;
  for (let k = 0; k < S.length && left > 0; k++) { const s = S[k], u = clamp(left / s.p.length, 0, 1); drawStroke(g, s, k, fr, amp, u); const i = Math.max(0, Math.ceil(s.p.length / 2 * u) - 1); tip = [s.p[i * 2], s.p[i * 2 + 1]]; left -= s.p.length; }
  return tip;
}
export function bbox(S) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const s of S) for (let i = 0; i < s.p.length; i += 2) { const r = s.w / 2 + 3; a = Math.min(a, s.p[i] - r); c = Math.max(c, s.p[i] + r); b = Math.min(b, s.p[i + 1] - r); d = Math.max(d, s.p[i + 1] + r); }
  return S.length ? { x: a, y: b, w: c - a, h: d - b } : { x: 400, y: 400, w: 200, h: 200 };
}
/* what the Book notices about a drawing */
export function facts(S, secs = 10) {
  const b = bbox(S), use = {}; let ink = 0;
  for (const s of S) { let l = s.w; for (let i = 2; i < s.p.length; i += 2) l += Math.hypot(s.p[i] - s.p[i - 2], s.p[i + 1] - s.p[i - 1]); ink += l; use[s.c] = (use[s.c] || 0) + l * s.w * (s.f ? 3 : 1); }
  const top = Object.entries(use).sort((a, b) => b[1] - a[1]);
  const seen = top.find(([c]) => c !== '0') && top[0][0] === '0' && top[1][1] > top[0][1] * .25 ? top[1][0] : top[0]?.[0] ?? 0;
  return { n: S.length, ink, colours: top.length, main: PAL[seen][1], mainHex: PAL[seen][0], size: Math.max(b.w, b.h) / 1000, area: b.w * b.h / 1e6, wide: b.w / b.h, secs, cm: ink * .015 };
}

/* ---- sprites: three wobbling copies of a drawing ---- */
/* white cut-out under a drawing: thick outline plus any area her lines enclose, so it reads on every background */
function cutout(S, b, m = 9) {
  const M = 260 / Math.max(b.w, b.h), W = Math.ceil(b.w * M) + 4, H = Math.ceil(b.h * M) + 4, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  g.translate(2, 2); g.scale(M, M); g.translate(-b.x, -b.y); for (const s of S) drawStroke(g, { ...s, c: 0, w: s.w + 2 * m + 16 });
  const im = g.getImageData(0, 0, W, H), d = im.data, out = new Uint8Array(W * H), q = [];
  const push = i => { if (!out[i] && d[i * 4 + 3] < 90) { out[i] = 1; q.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (q.length) { const i = q.pop(), x = i % W; if (x) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W); }
  /* pull the filled area in a little so the crisp vector outline makes the edge */
  for (let i = 0; i < W * H; i++) { const x = i % W, y = i / W | 0, r = 2; let k = 1; for (const [u, v] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= W || Y >= H || out[Y * W + X]) { k = 0; break; } } d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = k * 255; }
  g.putImageData(im, 0, 0); return { c, M };
}
export function sprite(S, res = .62, amp = 2.4, cut = true) {
  const m = cut ? 9 : 0, q = bbox(S), b = { x: q.x - m - 3, y: q.y - m - 3, w: q.w + 2 * m + 6, h: q.h + 2 * m + 6 }, k = Math.min(res, 900 / Math.max(b.w, b.h)), frames = [], U = cut && S.length ? cutout(S, b, m) : null;
  for (let f = 0; f < 3; f++) {
    const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(b.w * k)); c.height = Math.max(2, Math.ceil(b.h * k)); const g = c.getContext('2d'); g.scale(k, k); g.translate(-b.x, -b.y);
    if (U) { g.drawImage(U.c, b.x - 2 / U.M, b.y - 2 / U.M, U.c.width / U.M, U.c.height / U.M); S.forEach((s, i) => { g.save(); const z = { ...s, w: s.w + 2 * m }; white(g, z, i, f, amp); g.restore(); }); }
    drawStrokes(g, S, f, amp); frames.push(c);
  }
  return { frames, b, k };
}
function white(g, s, k, fr, amp) { const p = PAL[0][0]; PAL[0][0] = '#fff'; drawStroke(g, { ...s, c: 0 }, k, fr, amp); PAL[0][0] = p; }
export const boil = t => Math.floor(t * 6) % 3;

/* ---- eyes and mouths ---- */
export function eye(g, x, y, r, look = [0, 0], open = 1) {
  g.save(); g.translate(x, y); g.lineWidth = Math.max(3, r * .13); g.strokeStyle = INK; g.fillStyle = '#fff';
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  if (open > .1) { g.save(); const d = Math.hypot(look[0], look[1]) || 1, m = Math.min(1, d) / d * r * .42; g.fillStyle = INK; g.beginPath(); g.arc(look[0] * m, look[1] * m, r * .5, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(look[0] * m - r * .16, look[1] * m - r * .18, r * .15, 0, TAU); g.fill(); g.restore(); }
  if (open < .97) { const Y = -r + 2 * r * (1 - open); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = '#ece6d2'; g.fillRect(-r, -r, 2 * r, Y + r); g.beginPath(); g.moveTo(-r, Y); g.quadraticCurveTo(0, Y + r * .22, r, Y); g.stroke(); g.restore(); }
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.restore();
}
export const MOUTHS = 6;
export function mouth(g, x, y, r, kind = 0, talk = 0) {
  g.save(); g.translate(x, y); g.lineWidth = Math.max(4, r * .11); g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; const o = .35 + talk * .75;
  const maw = () => { g.fillStyle = '#7a1733'; g.fill(); };
  if (kind == 0) { g.beginPath(); g.moveTo(-r, -r * .2); g.quadraticCurveTo(0, r * (.7 + o), r, -r * .2); g.quadraticCurveTo(0, r * .35, -r, -r * .2); g.closePath(); maw(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.rect(-r * .12, r * .08, r * .26, r * .28); g.fill(); g.stroke(); }
  else if (kind == 1) { const h = r * (.35 + o * .5), n = 6; g.beginPath(); g.rect(-r, -h / 2, r * 2, h); maw(); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); for (let i = 0; i <= n; i++) { const X = -r + i * 2 * r / n; g[i ? 'lineTo' : 'moveTo'](X, s * h / 2); if (i < n) g.lineTo(X + r / n, s * h / 2 - s * h * (i % 2 ? .3 : .46)); } g.fill(); g.stroke(); } g.strokeRect(-r, -h / 2, r * 2, h); }
  else if (kind == 2) { g.beginPath(); g.ellipse(0, 0, r * (.3 + .1 * o), r * (.22 + o * .4), 0, 0, TAU); maw(); g.stroke(); }
  else if (kind == 3) { g.beginPath(); for (let i = 0; i <= 24; i++) { const X = -r + i * r / 12; g[i ? 'lineTo' : 'moveTo'](X, Math.sin(i * 1.05) * r * .2 * (1 + talk)); } g.stroke(); }
  else if (kind == 4) { g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * .2, r, 0); g.quadraticCurveTo(r * .8, r * (.4 + o), 0, r * (.4 + o)); g.quadraticCurveTo(-r * .8, r * (.4 + o), -r, 0); g.closePath(); maw(); g.stroke(); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * .72, -r * .04); g.lineTo(s * r * .5, r * .5); g.lineTo(s * r * .3, -r * .09); g.closePath(); g.fill(); g.stroke(); } }
  else { g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, r * .55, r, 0); g.stroke(); g.fillStyle = '#ff6f8f'; g.beginPath(); g.moveTo(0, r * .26); g.quadraticCurveTo(r * .06, r * (.7 + o * .7), r * .34, r * (.62 + o * .6)); g.quadraticCurveTo(r * .62, r * (.5 + o * .4), r * .52, r * .2); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
}

/* ---- creatures: a drawing with eyes, a mouth, maybe a hat; bends, hops, talks ----
   All layers share the drawing's own 1000-space, so a hat drawn on a head stays on that head. */
export class Creature {
  constructor(strokes, face = {}) { this.S = strokes; this.sp = sprite(strokes); this.b = this.sp.b; this.eyes = face.eyes || []; this.mouth = face.mouth || null; this.extra = null; this.blinkAt = 2; this.talk = 0; this.look = [0, 0]; this.hop = 0; this.poke = -9; }
  wear(strokes) { this.extra = strokes?.length ? sprite(strokes) : null; this.eb = strokes?.length ? bbox(strokes) : null; }
  /* x,y: where the feet are. size: height in stage units of the biggest side */
  draw(g, t, x, y, size, o = {}) {
    const b = this.b, k = size / Math.max(b.w, b.h), fr = boil(t + (o.ph || 0)), ax = b.x + b.w / 2, ay = b.y + b.h, pk = t - this.poke;
    const wob = pk >= 0 && pk < 1.2 ? Math.sin(pk * 22) * Math.exp(-pk * 4) : 0;
    const sway = (o.sway ?? 14) * Math.sin(t * 1.7 + (o.ph || 0)) + wob * 60 + (o.lean || 0), sq = 1 + (o.squash || 0) + wob * .1 + Math.sin(t * 2.3 + (o.ph || 0)) * .012, fl = o.flip ? -1 : 1;
    const off = v => { const u = clamp((ay - v) / b.h, 0, 1.6); return sway * u * u; };
    g.save(); g.translate(x, y - (o.lift || 0)); if (o.rot) { g.translate(0, -b.h * k / 2); g.rotate(o.rot); g.translate(0, b.h * k / 2); } g.scale(k * fl / Math.sqrt(sq), k * sq); if (o.alpha != null) g.globalAlpha = o.alpha;
    const layer = sp => { const im = sp.frames[fr], B = sp.b, n = Math.max(4, Math.min(18, Math.round(B.h * k / 14))); for (let i = 0; i < n; i++) { const y0 = B.y + B.h * i / n, sh = im.height / n, dx = off(y0 + B.h / n / 2); g.drawImage(im, 0, i * sh, im.width, Math.min(sh + .8, im.height - i * sh), B.x - ax + dx, y0 - ay, B.w, B.h / n + .8 / sp.k); } };
    if (o.frac != null) { g.save(); g.translate(-ax, -ay); this.tip = drawStrokes(g, this.S, fr, 2, o.frac); g.restore(); }
    else if (!o.noBody) layer(this.sp);
    if (!o.noFace) {
      if (t > this.blinkAt) this.blinkAt = t + 1.8 + Math.random() * 3.2; const bl = this.blinkAt - t, open = o.open ?? (bl < .16 ? Math.abs(bl - .08) / .08 : 1), L = o.look || this.look;
      for (const e of this.eyes) eye(g, e.x - ax + off(e.y), e.y - ay, e.r, [L[0] * fl, L[1]], open * (e.o || 1));
      if (this.mouth) mouth(g, this.mouth.x - ax + off(this.mouth.y), this.mouth.y - ay, this.mouth.r, this.mouth.k, o.talk ? Math.abs(Math.sin(t * 13)) * (.5 + .5 * Math.sin(t * 5.1)) : 0);
    }
    if (this.extra && !o.noHat) { if (o.hatFrac != null) { g.save(); g.translate(-ax + off(this.eb.y + this.eb.h / 2), -ay); drawStrokes(g, this.hatS, fr, 2, o.hatFrac); g.restore(); } else layer(this.extra); }
    g.restore();
  }
}
/* simple googly face for the potato if she skips placing eyes */
export function defaultEyes(S, r0 = .13) { const b = bbox(S), r = clamp(Math.min(b.w, b.h) * r0, 16, 70); return [{ x: b.x + b.w * .38, y: b.y + b.h * .34, r }, { x: b.x + b.w * .64, y: b.y + b.h * .33, r: r * 1.12 }]; }

/* ---- rough ink for the Book's own scenery ---- */
export class Rough {
  constructor(g, fr) { this.g = g; this.fr = fr; this.k = 1000; }
  pt(x, y, i, a) { return [x + a * hash(this.fr, this.k, i), y + a * hash(this.fr + 9, this.k, i)]; }
  /* polyline or closed shape through points, hand-drawn */
  path(P, { fill, stroke = INK, w = 6, close = false, a = 2.6, curve = true, alpha = 1 } = {}) {
    const g = this.g; this.k++; const Q = P.map((p, i) => this.pt(p[0], p[1], i, a)); g.globalAlpha = alpha; g.beginPath();
    if (curve && Q.length > 2) { if (close) { const n = Q.length; g.moveTo((Q[n - 1][0] + Q[0][0]) / 2, (Q[n - 1][1] + Q[0][1]) / 2); for (let i = 0; i < n; i++) { const q = Q[i], r = Q[(i + 1) % n]; g.quadraticCurveTo(q[0], q[1], (q[0] + r[0]) / 2, (q[1] + r[1]) / 2); } } else { g.moveTo(...Q[0]); for (let i = 1; i < Q.length - 1; i++) g.quadraticCurveTo(Q[i][0], Q[i][1], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2); g.lineTo(...Q[Q.length - 1]); } }
    else { Q.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); }
    if (close) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); } g.globalAlpha = 1;
  }
  line(x, y, X, Y, o) { this.path([[x, y], [(x + X) / 2, (y + Y) / 2], [X, Y]], o); }
  rect(x, y, w, h, o) { this.path([[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]], { close: true, curve: false, ...o }); }
  oval(x, y, a, b, o) { const n = 14; this.path(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * a * 1.02, y + Math.sin(i / n * TAU) * b * 1.02]), { close: true, ...o }); }
  text(s, x, y, size, { font = 'Londrina Solid', weight = 900, fill = INK, align = 'center', rot = 0 } = {}) { const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.font = `${weight} ${size}px "${font}", sans-serif`; g.textAlign = align; g.fillStyle = fill; g.fillText(s, 0, 0); g.restore(); }
}
/* pre-draw three wobble frames of a background */
export function backdrop(fn, px) { return [0, 1, 2].map(f => { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 1000, px / 1000); fn(new Rough(g, f), g); return c; }); }
export function wrapText(g, s, w) { const out = []; for (const para of s.split('\n')) { let l = ''; for (const x of para.split(' ')) { const n = l ? l + ' ' + x : x; if (g.measureText(n).width > w && l) { out.push(l); l = x; } else l = n; } out.push(l); } return out; }
export function bubble(g, s, x, y, { size = 46, font = 'Gaegu', max = 420, to = null } = {}) {
  if (font == 'Gaegu') s = s.replace(/’/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...');
  g.save(); g.font = `700 ${size}px "${font}", cursive`; const L = wrapText(g, s, max), w = Math.max(...L.map(l => g.measureText(l).width)) + size * 1.1, h = L.length * size * 1.02 + size * .7; x = clamp(x, w / 2 + 16, 984 - w / 2); y = clamp(y, h / 2 + 14, 990 - h / 2);
  g.lineWidth = 6; g.strokeStyle = INK; g.fillStyle = '#fff'; g.lineJoin = 'round'; if (to) { g.beginPath(); g.moveTo(x - 22, y + h / 2 - 8); g.lineTo(lerp(x, to[0], .8), lerp(y + h / 2, to[1], .8)); g.lineTo(x + 26, y + h / 2 - 8); g.closePath(); g.stroke(); }
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(h / 2, size * .9)); g.stroke(); g.fill(); if (to) { g.beginPath(); g.moveTo(x - 20, y + h / 2 - 10); g.lineTo(lerp(x, to[0], .77), lerp(y + h / 2, to[1], .77)); g.lineTo(x + 24, y + h / 2 - 10); g.closePath(); g.fill(); }
  g.fillStyle = INK; g.textAlign = 'center'; L.forEach((l, i) => g.fillText(l, x, y - h / 2 + size * 1.08 + i * size * 1.02)); g.restore();
}

/* ---- sound: small, papery, made on the spot ---- */
export const snd = {
  ac: null, on: true, buf: {}, last: 0,
  init() { if (this.ac) { if (this.ac.state != 'running') this.ac.resume().catch(() => { }); return; } try { const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = A.createGain(); this.out.gain.value = .8; const c = A.createDynamicsCompressor(); this.out.connect(c); c.connect(A.destination); const n = this.nb = A.createBuffer(1, A.sampleRate, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; for (const k of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'thanks']) fetch(`audio/${k}.mp3`).then(r => r.arrayBuffer()).then(b => A.decodeAudioData(b)).then(b => this.buf[k] = b).catch(() => { }); } catch (e) { this.ac = null; } },
  tone(f, d = .15, { to = f, v = .2, type = 'sine', at = 0 } = {}) { if (!this.ac || !this.on) return; const A = this.ac, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .02); },
  hiss(d = .2, { f = 1800, to = f, q = .8, v = .2, at = 0, type = 'bandpass' } = {}) { if (!this.ac || !this.on) return; const A = this.ac, t = A.currentTime + at, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .2); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + d + .02); },
  page() { this.hiss(.28, { f: 900, to: 3600, v: .22 }); }, pop() { this.tone(380, .12, { to: 760, v: .2 }); }, thud() { this.tone(120, .2, { to: 50, v: .5 }); this.hiss(.07, { f: 500, v: .3 }); }, boing() { this.tone(180, .35, { to: 420, v: .18, type: 'triangle' }); },
  scratch(v) { const n = performance.now(); if (n - this.last < 45) return; this.last = n; this.hiss(.07, { f: 2600 + v * 1800, v: .025 + .035 * v, q: 1.4 }); }, rub() { this.hiss(.16, { f: 700, to: 420, v: .3, q: 2.5 }); }, stamp() { this.thud(); this.tone(90, .12, { to: 60, v: .5, at: .09 }); }, drip() { this.tone(900 + Math.random() * 500, .08, { to: 1700, v: .06 }); },
  gurgle() { for (let i = 0; i < 9; i++)this.tone(180 + Math.random() * 260, .12, { to: 420 + Math.random() * 300, v: .1, at: i * .09 }); }, tada() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, .5, { v: .12, at: i * .09, type: 'triangle' })); },
  say(k) { if (!this.ac || !this.on || !this.buf[k]) return; if (this.cur) { try { this.cur.stop(); } catch (e) { } } const s = this.ac.createBufferSource(); s.buffer = this.buf[k]; const g = this.ac.createGain(); g.gain.value = .9; s.connect(g); g.connect(this.out); s.start(); this.cur = s; },
  potato(k) { this.say(k || 'p' + (1 + Math.floor(Math.random() * 8))); }
};
