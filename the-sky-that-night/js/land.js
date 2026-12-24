// The far shore: an imagined place, drawn afresh for every location from its coordinates.
// Two canvases are painted in degrees (azimuth across, altitude up): one holds the silhouettes of three
// layers in its red, green and blue channels, the other holds light and dark within the trees.

const LO = -0.6, HI = 15;

export function randomFrom(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.range = (a, b) => a + (b - a) * next();
  next.pick = list => list[Math.floor(next() * list.length)];
  return next;
}
export const seedOf = (lat, lon) => (Math.round((lat + 90) * 40) * 73856093) ^ (Math.round((lon + 180) * 40) * 19349663);

/** Smooth noise that closes on itself after 360 degrees. */
function ringNoise(rnd, octaves, base, gain = 0.5, sharp = false) {
  const tables = Array.from({ length: octaves }, (_, o) => Float32Array.from({ length: base << o }, () => rnd()));
  return az => {
    let v = 0, amp = 1, total = 0;
    for (const tab of tables) {
      const n = tab.length, x = (((az % 360) + 360) % 360) / 360 * n, i = Math.floor(x), f = x - i, e = f * f * (3 - 2 * f);
      let y = tab[i % n] * (1 - e) + tab[(i + 1) % n] * e;
      if (sharp) y = 1 - Math.abs(2 * y - 1);
      v += y * amp; total += amp; amp *= gain;
    }
    return v / total;
  };
}

// ---------- trees; each returns { shape, light } as Path2D, standing at (x, y) in degrees, y up ----------
function conifer(rnd, x, y, h, detail) {
  const w = h * rnd.range(0.15, 0.22), lean = rnd.range(-0.02, 0.02) * h, shape = new Path2D(), light = new Path2D();
  const n = detail, left = [], right = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.25) / n, yy = y + h * (1 - t) ** 1.02, spread = w * (0.06 + 0.94 * t ** 0.86), cx = x + lean * (1 - t);
    for (const [side, list] of [[-1, left], [1, right]]) {
      const len = spread * rnd.range(0.62, 1.12) * (rnd() < 0.08 ? 0.45 : 1), droop = h / n * rnd.range(0.55, 1.05);
      list.push([cx + side * len * 0.22, yy + h / n * 0.20], [cx + side * len, yy - droop * 0.75], [cx + side * len * 0.86, yy - droop * 0.95]);
    }
  }
  shape.moveTo(x + lean, y + h);
  for (const p of right) shape.lineTo(p[0], p[1]);
  shape.lineTo(x + w * 0.10, y + h * 0.02); shape.lineTo(x + w * 0.09, y - 0.3); shape.lineTo(x - w * 0.09, y - 0.3); shape.lineTo(x - w * 0.10, y + h * 0.02);
  for (let i = left.length - 1; i >= 0; i--) shape.lineTo(left[i][0], left[i][1]);
  shape.closePath();
  if (detail > 9) for (let i = 0; i < left.length; i += 3) {
    const a = left[i], b = left[i + 1]; light.moveTo(a[0], a[1]); light.lineTo(b[0], b[1]); light.lineTo(a[0] - (a[0] - b[0]) * 0.25, b[1] + (a[1] - b[1]) * 0.25); light.closePath();
  }
  return { shape, light };
}
function crown(rnd, shape, light, cx, cy, rx, ry, leaves) {
  // boughs of different sizes gathered round a middle, each edged with small leaf clusters
  const lobes = 7 + Math.floor(rnd() * 4), off = rnd() * 7, dot = (p, X, Y, a, b, t = 0) => { p.moveTo(X + a * Math.cos(t), Y + a * Math.sin(t)); p.ellipse(X, Y, a, b, t, 0, 6.2832); };
  dot(shape, cx, cy, rx * 0.60, ry * 0.60);
  for (let i = 0; i < lobes; i++) {
    const a = off + (i + rnd.range(-0.25, 0.25)) / lobes * 6.283, k = rnd.range(0.24, 0.50), d = (1 - k) * rnd.range(0.86, 1.08), low = Math.sin(a) < -0.3 ? 0.86 : 1;
    const X = cx + Math.cos(a) * rx * d, Y = cy + Math.sin(a) * ry * d * low;
    dot(shape, X, Y, rx * k, ry * k * 0.92, rnd() * 3);
    if (light && Math.sin(a) > -0.2) dot(light, X - rx * k * 0.15, Y + ry * k * 0.28, rx * k * 0.62, ry * k * 0.45);
    for (let j = 0; j < leaves / lobes; j++) {
      const b = rnd() * 6.283, r = rnd.range(0.035, 0.095) * Math.min(rx, ry) * 1.2;
      dot(shape, X + Math.cos(b) * rx * k * 1.03, Y + Math.sin(b) * ry * k * 0.98, r * rnd.range(1.1, 2.1), r, rnd() * 3);
    }
  }
}
function trunk(shape, x, y, top, w) {
  shape.moveTo(x - w, y - 0.3); shape.quadraticCurveTo(x - w * 0.5, y + (top - y) * 0.4, x - w * 0.45, top); shape.lineTo(x + w * 0.45, top); shape.quadraticCurveTo(x + w * 0.5, y + (top - y) * 0.4, x + w, y - 0.3); shape.closePath();
}
function broadleaf(rnd, x, y, h, detail) {
  const shape = new Path2D(), light = new Path2D(), rx = h * rnd.range(0.27, 0.44), ry = h * rnd.range(0.32, 0.41), cy = y + h - ry;
  trunk(shape, x, y, cy - ry * 0.3, h * 0.028);
  crown(rnd, shape, light, x + rnd.range(-0.04, 0.04) * h, cy, rx, ry, detail * 4);
  return { shape, light };
}
function poplar(rnd, x, y, h, detail) {
  const shape = new Path2D(), light = new Path2D(), w = h * rnd.range(0.075, 0.105); trunk(shape, x, y, y + h * 0.2, h * 0.014);
  const n = 7 + Math.floor(detail / 3); let lx = x;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), yy = y + h * (0.13 + 0.80 * t), rx = w * (0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25 + 0.12) * 3.0) ** 0.8) * (1 - t * 0.35), ry = h * 0.085;
    lx = x + rnd.range(-0.12, 0.12) * w; shape.moveTo(lx + rx, yy); shape.ellipse(lx, yy, rx, ry, 0, 0, 6.2832);
    light.moveTo(lx - rx * 0.1, yy); light.ellipse(lx - rx * 0.4, yy + ry * 0.2, rx * 0.4, ry * 0.7, 0, 0, 6.2832);
    if (detail > 6) for (let k = 0; k < 3; k++) { const s = rnd() < 0.5 ? -1 : 1, X = lx + s * rx * rnd.range(0.85, 1.1), Y = yy + rnd.range(-ry, ry); shape.moveTo(X + 0.02 * h, Y); shape.ellipse(X, Y, 0.010 * h, 0.022 * h, 0, 0, 6.2832); }
  }
  shape.moveTo(lx - w * 0.3, y + h * 0.92); shape.quadraticCurveTo(lx, y + h * 1.03, lx + w * 0.05, y + h * 1.02); shape.lineTo(lx + w * 0.35, y + h * 0.9); shape.closePath();
  return { shape, light };
}
function umbrella(rnd, x, y, h, detail) {
  const shape = new Path2D(), light = new Path2D(), top = y + h * 0.72; trunk(shape, x, y, top, h * 0.022);
  for (const s of [-1, 1]) { shape.moveTo(x, y + h * 0.45); shape.quadraticCurveTo(x + s * h * 0.12, y + h * 0.6, x + s * h * 0.30, top + h * 0.05); shape.lineTo(x + s * h * 0.26, top + h * 0.05); shape.quadraticCurveTo(x + s * h * 0.08, y + h * 0.62, x, y + h * 0.52); shape.closePath(); }
  crown(rnd, shape, light, x, y + h * 0.84, h * rnd.range(0.42, 0.55), h * 0.13, detail * 2);
  return { shape, light };
}
function palm(rnd, x, y, h) {
  const shape = new Path2D(), light = new Path2D(), bend = rnd.range(-0.20, 0.20) * h, tx = x + bend, ty = y + h * 0.80, w = h * 0.016;
  shape.moveTo(x - w * 1.5, y - 0.3); shape.quadraticCurveTo(x - w, y + h * 0.45, tx - w * 0.8, ty); shape.lineTo(tx + w * 0.8, ty); shape.quadraticCurveTo(x + w, y + h * 0.42, x + w * 1.5, y - 0.3); shape.closePath();
  const n = 9 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = -0.55 + i / (n - 1) * 4.24, L = h * rnd.range(0.26, 0.36), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 - L * 0.22, mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.75 + L * 0.12, steps = 9;
    const pt = t => [(1 - t) ** 2 * tx + 2 * (1 - t) * t * mx + t * t * ex, (1 - t) ** 2 * ty + 2 * (1 - t) * t * my + t * t * ey];
    shape.moveTo(tx, ty); for (let k = 1; k <= steps; k++) shape.lineTo(...pt(k / steps));
    for (let k = steps; k >= 1; k--) { const p = pt(k / steps), d = L * 0.20 * Math.sin(Math.min(1, k / steps + 0.12) * 2.9); shape.lineTo(p[0] - 0.02 * L, p[1] - d); shape.lineTo(p[0] - 0.05 * L * Math.sign(ex - tx), p[1] - d * 0.25); }
    shape.closePath();
  }
  return { shape, light };
}

const GROVES = {        // what grows where, roughly by latitude
  north: [[conifer, 0.84], [broadleaf, 0.16]], temperate: [[broadleaf, 0.46], [poplar, 0.32], [conifer, 0.22]],
  dry: [[broadleaf, 0.40], [umbrella, 0.32], [palm, 0.12], [poplar, 0.16]], tropical: [[palm, 0.46], [broadleaf, 0.40], [umbrella, 0.14]], bare: [],
};
export function groveFor(lat) { const a = Math.abs(lat); return a > 68 ? 'bare' : a > 46 ? 'north' : a > 31 ? 'temperate' : a > 15 ? 'dry' : 'tropical'; }

/** A ring of trees for the poster: calls draw(shape, azimuth in degrees) for each, base at y = 0, sized in degrees. */
export function treeRing(lat, lon, draw) {
  const rnd = randomFrom(seedOf(lat, lon) ^ 77), grove = GROVES[groveFor(lat)], hill = ringNoise(rnd, 4, 16), clump = ringNoise(rnd, 3, 22);
  const make = (h, detail) => { let r = rnd(); for (const [m, share] of grove) if ((r -= share) <= 0) return m(rnd, 0, 0, h * (m === conifer ? 1 : m === poplar ? 0.98 : m === palm ? 0.92 : 0.74), detail); return null; };
  const land = az => 0.7 + 1.9 * hill(az);
  for (let a = 0; a < 360; a += rnd.range(0.5, 1.5)) { const q = clump(a); if (q < 0.40) continue; const t = make(rnd.range(2.6, 7.6) * (0.35 + q), 15); if (t) draw(t.shape, a, land(a) - 0.35); }
  for (let a = 0; a < 360; a += rnd.range(0.35, 1.1)) { const s = new Path2D(), r = rnd.range(0.35, 1.05) * (0.6 + clump(a)); if (grove.length) crown(rnd, s, null, 0, 0, r * 1.5, r, 12); else s.ellipse(0, 0, r * 2.4, r * 0.4, 0, 0, 7); draw(s, a, land(a)); }
  return land;
}
/** Paint the shore for a place in one go. */
export function paintLand(lat, lon, width) { const g = landPainter(lat, lon, width); let r; do r = g.next(); while (!r.done); return r.value; }
/** The same, as a generator that pauses often, so that it can be spread over many frames. Returns the two canvases, the ridge heights and the lamps. */
export function* landPainter(lat, lon, width = 8192) {
  const rnd = randomFrom(seedOf(lat, lon)), grove = GROVES[groveFor(lat)];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cover = mk(width, width / 16), tone = mk(width / 2, width / 32);
  const K = cover.getContext('2d', { alpha: false }), T = tone.getContext('2d', { alpha: false });
  for (const [c, g] of [[cover, K], [tone, T]]) { g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.setTransform(c.width / 360, 0, 0, -c.height / (HI - LO), 0, c.height * HI / (HI - LO)); }
  T.fillStyle = '#8a8a8a'; T.fillRect(0, LO, 360, HI - LO);
  const fields = () => { T.globalAlpha = 0.35; for (let i = 0; i < 150; i++) { T.fillStyle = grey(rnd.range(0.4, 0.95)); T.beginPath(); T.ellipse(rnd() * 360, rnd.range(0, 2.2), rnd.range(1, 6), rnd.range(0.04, 0.16), 0, 0, 6.2832); T.fill(); } T.globalAlpha = 1; };
  K.globalCompositeOperation = 'lighter';
  const CH = ['#f00', '#0f0', '#00f'];
  const grey = v => { const g = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${g},${g},${g})`; };
  const stamp = (layer, { shape, light }, x, reach, v) => {
    for (const dx of [0, x < reach ? 360 : x > 360 - reach ? -360 : null]) {
      if (dx === null) continue;
      K.save(); K.translate(dx, 0); K.fillStyle = CH[layer]; K.fill(shape); K.restore();
      T.save(); T.translate(dx, 0); T.fillStyle = grey(v); T.fill(shape); if (light) { T.fillStyle = grey(v * 1.32); T.globalAlpha = 0.55; T.fill(light); T.globalAlpha = 1; } T.restore();
    }
  };
  const ground = (layer, height, v) => {
    const p = new Path2D(); p.moveTo(-1, LO - 1); for (let a = -1; a <= 361; a += 0.08) p.lineTo(a, height(a)); p.lineTo(361, LO - 1); p.closePath();
    stamp(layer, { shape: p }, 180, 0, v);
  };
  const plant = (layer, x, y, h, detail, v) => {
    let r = rnd(); for (const [make, share] of grove) { if ((r -= share) <= 0) { const k = make === conifer ? 1 : make === poplar ? 0.98 : make === palm ? 0.92 : 0.74; stamp(layer, make(rnd, x, y, h * k, detail), x, h, v); return; } }
  };

  // mountains, as heights only
  const N = 2048, m1 = ringNoise(rnd, 6, 9, 0.52), m1b = ringNoise(rnd, 6, 26, 0.55, true), m2 = ringNoise(rnd, 6, 12, 0.5), m2b = ringNoise(rnd, 5, 40, 0.5, true), tall = rnd.range(0.7, 1.15);
  const ridge = new Uint8Array(N * 4);
  const far = a => Math.max(0, (m1(a) * 1.35 - 0.33)) * 7.6 * tall * (0.62 + 0.38 * m1b(a)) + 0.5, near2 = a => (1.0 + 3.6 * m2(a) * (0.75 + 0.25 * m2b(a))) * (0.75 + 0.25 * tall);
  for (let i = 0; i < N; i++) { const a = i / N * 360; ridge[i * 4] = far(a) / 14 * 255; ridge[i * 4 + 1] = near2(a) / 14 * 255; ridge[i * 4 + 3] = 255; }
  const heights = { width: N, data: new Uint16Array(N * 2) };        // finer than a byte allows
  for (let i = 0; i < N; i++) { const a = i / N * 360; heights.data[i * 2] = far(a) / 14 * 65535; heights.data[i * 2 + 1] = near2(a) / 14 * 65535; }

  // far shore: low hills under a canopy
  const h0 = ringNoise(rnd, 4, 14), dens0 = ringNoise(rnd, 3, 24);
  const low0 = a => 0.55 + 1.65 * h0(a);
  ground(0, low0, 0.55); fields();
  let count = 0; const rest = () => ++count % 24 === 0;
  if (grove.length) for (let a = 0; a < 360; a += rnd.range(0.05, 0.13)) {
    const q = dens0(a); if (q < 0.40) continue;
    plant(0, a, low0(a) - 0.10, rnd.range(0.20, 0.46) * (0.55 + q), 4, rnd.range(0.40, 0.62)); if (rest()) yield;
  }
  yield;

  // nearer shore: fields, copses, a few houses
  const h1 = ringNoise(rnd, 4, 18), dens1 = ringNoise(rnd, 3, 20), low1 = a => 0.28 + 0.75 * h1(a);
  ground(1, low1, 0.52); fields();
  const lamps = [], houses = [];
  for (let i = 0; i < 7; i++) houses.push((i + rnd.range(0.2, 0.8)) / 7 * 360);
  if (grove.length) for (let a = 0; a < 360; a += rnd.range(0.16, 0.62)) {
    if (rnd() > 0.22 || houses.some(x => Math.abs(x - a) < 0.95)) continue;               // lone trees in the fields
    plant(1, a, low1(a) - 0.1, rnd.range(0.7, 1.5), 9, rnd.range(0.44, 0.70)); if (rest()) yield;
  }
  if (grove.length) for (let a = 3; a < 358;) {                                             // copses
    const w = rnd.range(1.6, 7), n = Math.round(w * rnd.range(3.2, 5.5)), top = rnd.range(1.1, 2.3);
    for (let i = 0; i < n; i++) {
      const u = rnd.range(-0.5, 0.5), x = a + w / 2 + u * w; if (houses.some(k => Math.abs(k - x) < 0.8)) continue;
      plant(1, (x + 360) % 360, low1(x) - 0.12, top * rnd.range(0.6, 1.05) * (1 - 0.55 * Math.abs(2 * u) ** 2.2), 9, rnd.range(0.40, 0.72)); if (rest()) yield;
    }
    a += w + rnd.range(0.8, 9);
  }
  const house = (layer, x, y, s, v) => {
    const w = s * rnd.range(1.1, 1.5), wall = s * 0.55, p = new Path2D(), eave = w * 0.10;
    p.rect(x - w / 2, y - 0.2, w, wall + 0.2);
    p.moveTo(x - w / 2 - eave, y + wall); p.lineTo(x - w * 0.22, y + s); p.lineTo(x + w * 0.22, y + s); p.lineTo(x + w / 2 + eave, y + wall); p.closePath();
    p.rect(x + w * 0.14, y + s * 0.8, w * 0.09, s * 0.36);
    stamp(layer, { shape: p }, x, 3, v);
    const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) lamps.push([x + (k - (n - 1) / 2) * w * 0.27, y + wall * 0.52, s * 0.075, 21.6 + rnd() * 5.2]);
  };
  for (const x of houses) { house(1, x, low1(x) - 0.03, rnd.range(0.55, 0.8), 0.62); if (rnd() < 0.5) house(1, x + rnd.range(1.4, 2.0), low1(x + 1.6) - 0.03, rnd.range(0.42, 0.55), 0.58); }
  // one window that never goes out
  lamps[Math.floor(rnd() * lamps.length)][3] = 99;
  for (let i = 0; i < 9; i++) { const a = rnd() * 360; lamps.push([a, rnd.range(0.35, 0.8) * low0(a), 0.022, 21.5 + rnd() * 4.5]); }

  // the nearest trees: a few strong groups with open water between them
  const h2 = ringNoise(rnd, 5, 30), low2 = a => 0.10 + 0.34 * h2(a) ** 1.5;
  ground(2, low2, 0.44);
  const groups = []; for (let a = rnd.range(0, 20); a < 356;) { const w = rnd.range(5, 15); groups.push([a + w / 2, w, rnd.range(0.55, 1)]); a += w + rnd.range(11, 30); }
  if (grove.length) for (const [cx, w, tallness] of groups) {
    const list = []; const n = Math.round(w * rnd.range(1.3, 2.2)), peak = rnd.range(-0.25, 0.25);
    for (let i = 0; i < n; i++) { const u = rnd.range(-0.5, 0.5); list.push([cx + u * w, (1 - Math.min(1, Math.abs(u - peak) * 1.35) ** 1.6 * 0.72) * rnd.range(0.55, 1.08) * 7.0 * tallness]); }
    list.sort((p, q) => q[1] - p[1]);
    for (const [x, h] of list) plant(2, (x + 360) % 360, low2(x) - 0.12, Math.max(1.0, h), 19, rnd.range(0.40, 0.72));
    yield;
  }
  // reeds and bushes along the waterline
  const reeds = new Path2D(), dens2 = ringNoise(rnd, 3, 30);
  for (let a = 0; a < 360; a += rnd.range(0.05, 0.16)) { const q = dens2(a); if (q < 0.42) continue; const h = rnd.range(0.25, 0.75) * (q * 1.5 - 0.2), b = rnd.range(-0.12, 0.12), y = low2(a) - 0.1; reeds.moveTo(a - 0.018, y); reeds.quadraticCurveTo(a, y + h * 0.6, a + b, y + h); reeds.quadraticCurveTo(a + 0.03, y + h * 0.6, a + 0.024, y); reeds.closePath(); }
  stamp(2, { shape: reeds }, 180, 0, 0.62);
  if (grove.length) for (let i = 0; i < 90; i++) { const a = rnd() * 360, r = rnd.range(0.18, 0.5), s = new Path2D(), l = new Path2D(); crown(rnd, s, l, a, low2(a) + r * 0.2, r * 1.5, r * 0.8, 10); stamp(2, { shape: s, light: l }, a, 2, rnd.range(0.42, 0.62)); }
  return { cover, tone, heights, lamps, far, near: near2 };
}
