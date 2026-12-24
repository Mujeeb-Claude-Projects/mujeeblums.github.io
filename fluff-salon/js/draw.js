/* Small painting helpers shared by all the drawings. */

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const outBack = (t, s = 1.7) => { t = clamp(t, 0, 1) - 1; return t * t * ((s + 1) * t + s) + 1; };
let luck = Math.random;
export const rnd = (a = 1, b) => (b === undefined ? luck() * a : a + luck() * (b - a));
/** Run fn with a luck that comes out the same every time: the same seed grows the same head of hair. */
export function repeatably(seed, fn) { const s = seeded(seed); luck = () => s(); try { return fn(); } finally { luck = Math.random; } }
export const pick = (a) => a[(Math.random() * a.length) | 0];

/** A repeatable random generator, so that the painted scene never changes between visits. */
export function seeded(s) {
  return (a = 1, b) => {
    s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return b === undefined ? v * a : a + v * (b - a);
  };
}

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hex = (c, a = 1) => `rgba(${c.map((v) => clamp(Math.round(v), 0, 255)).join(',')},${a})`;
export const mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/** A smooth line through points [x,y, x,y, ...]. */
export function curve(c, p, closed = true, move = true) {
  const n = p.length / 2, g = (i) => { i = closed ? (i + n) % n : clamp(i, 0, n - 1); return [p[i * 2], p[i * 2 + 1]]; };
  if (move) { c.beginPath(); c.moveTo(p[0], p[1]); }
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2), k = 1 / 6;
    c.bezierCurveTo(b[0] + (d[0] - a[0]) * k, b[1] + (d[1] - a[1]) * k, d[0] - (e[0] - b[0]) * k, d[1] - (e[1] - b[1]) * k, d[0], d[1]);
  }
  if (closed) c.closePath();
}
export function blob(c, p, fill) { curve(c, p); c.fillStyle = fill; c.fill(); }
export function oval(c, x, y, rx, ry = rx, rot = 0, fill) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
export function line(c, p, stroke, w, cap = 'round') {
  curve(c, p, false); c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round'; c.stroke();
}
export function box(c, x, y, w, h, r, fill) {
  c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); }
}
export function lin(c, x0, y0, x1, y1, ...stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g;
}
export function rad(c, x, y, r, ...stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g;
}
/** Paint only inside the current path. */
export function inside(c, path, paint) { c.save(); path(); c.clip(); paint(); c.restore(); }

/** A tapered stroke, thick in the middle: whiskers, lashes, brush marks. */
export function flick(c, x0, y0, x1, y1, bend, w, fill) {
  const mx = (x0 + x1) / 2 - (y1 - y0) * bend, my = (y0 + y1) / 2 + (x1 - x0) * bend;
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d * w, ny = (x1 - x0) / d * w;
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx, my + ny, x1, y1); c.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  c.fillStyle = fill; c.fill();
}

/** Short fur: many flicks. at(i) returns [x, y, angle, length] or null. */
export function fur(c, n, at, w, colours, r = Math.random) {
  for (let i = 0; i < n; i++) {
    const q = at(i, r); if (!q) continue;
    const [x, y, a, l] = q;
    flick(c, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, (r() - 0.5) * 0.4, w * (0.6 + r() * 0.8), colours[(r() * colours.length) | 0]);
  }
}

/* Paper grain, laid over everything painted so that flat colour looks like gouache. */
let grainTile;
export function grain(c, x, y, w, h, amount = 0.1, scale = 0.5) {
  if (!grainTile) {
    const n = 256, r = seeded(7); grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = n;
    const g = grainTile.getContext('2d'), im = g.createImageData(n, n), v = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) v[i] = r();
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const at = (dx, dy) => v[((yy + dy + n) % n) * n + ((xx + dx + n) % n)];
      const s = at(0, 0) * 0.5 + (at(1, 0) + at(-1, 0) + at(0, 1) + at(0, -1)) * 0.125, o = (yy * n + xx) * 4;
      const d = s - 0.5; im.data[o] = im.data[o + 1] = im.data[o + 2] = d > 0 ? 255 : 0; im.data[o + 3] = Math.abs(d) * 380;
    }
    g.putImageData(im, 0, 0);
  }
  c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = amount;
  c.beginPath(); c.rect(x, y, w, h); c.clip(); c.scale(scale, scale);
  c.fillStyle = c.createPattern(grainTile, 'repeat'); c.fillRect(x / scale, y / scale, w / scale, h / scale); c.restore();
}

/** A cached picture (plain canvas) in its own units, for parts of a face that never change. */
export function cached(x0, y0, x1, y1, density, paint) {
  const k = document.createElement('canvas'); k.width = Math.ceil((x1 - x0) * density); k.height = Math.ceil((y1 - y0) * density);
  const c = k.getContext('2d'); c.setTransform(density, 0, 0, density, -x0 * density, -y0 * density); paint(c);
  return (d) => d.drawImage(k, x0, y0, x1 - x0, y1 - y0);
}
