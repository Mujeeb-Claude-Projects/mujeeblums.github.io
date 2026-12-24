import { sun, moon } from './sky.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), mul = (a, k) => a.map(v => v * k);
// colour of the air at sun heights, in degrees: [height, ambient, sky top, sky foot, haze]
const K = [
  [-18, [.105, .145, .27], [.004, .008, .026], [.016, .028, .070], [.016, .026, .060]],
  [-9, [.13, .165, .30], [.010, .022, .075], [.055, .070, .16], [.05, .065, .14]],
  [-4, [.20, .20, .34], [.035, .070, .20], [.42, .22, .22], [.22, .16, .24]],
  [0, [.36, .32, .40], [.10, .17, .36], [.95, .52, .30], [.58, .40, .38]],
  [6, [.46, .44, .48], [.17, .32, .60], [1.0, .74, .50], [.78, .62, .50]],
  [16, [.56, .59, .66], [.14, .36, .78], [.72, .82, .90], [.62, .72, .80]],
  [32, [.62, .67, .76], [.10, .32, .80], [.55, .75, .93], [.52, .66, .80]]];
export function mood(t, lampOn, H) {
  const s = sun(t), m = moon(t), h = s.alt, am = s.H < 0; let i = 0; while (i < K.length - 2 && h > K[i + 1][0]) i++; const f = Math.min(1, Math.max(0, (h - K[i][0]) / (K[i + 1][0] - K[i][0]))), k = [1, 2, 3, 4].map(j => mix(K[i][j], K[i + 1][j], f));
  const low = ss(-1, 5, h) * (1 - ss(12, 27, h)), noon = ss(9, 27, h), warm = mix([1.95, .88, .36], [1.45, 1.12, .80], ss(1, 14, h)), side = mul(warm, low), night = 1 - ss(-12, -3, h);
  const mv = night * ss(-2, 12, m.alt) * (.25 + .75 * m.lit), moonl = mul([.11, .15, .26], mv);
  // where they stand in the picture: morning light comes from the left, evening from the right
  const sx = .5 + s.H / 95 * .62, sy = 1.40 + h / 34 * .62, mx = .5 + m.H / 100 * .42, my = Math.min(H - .16, 1.52 + Math.max(0, m.alt) / 62 * (H - 1.62)), day = 1 - night;
  const u = { uA: k[0], uNo: mul([1.02, .98, .90], noon).map((v, j) => v + moonl[j]), uW: am ? [0, 0, 0] : side, uE: am ? side : [0, 0, 0], uLc: mul([1.9, 1.04, .42], .16 + .84 * (1 - ss(-6, 8, h))), uLamp: lampOn, uSkyT: k[1], uSkyB: k[2], uHaze: k[3], uGlow: mul(mix([1.0, .42, .16], [.55, .55, .50], ss(3, 20, h)), ss(-10, 1, h)), uSun: [sx, sy, .045, ss(-1.5, 1, h) * 1.4], uStar: night, uMoon: [mx, my, .062, ss(-1, 5, m.alt) * (.25 + .75 * night)], uPh: [-Math.cos(m.el * Math.PI / 180), m.el < 180 ? 1 : -1, m.lit] };
  // a flat tint for the birds and petals drawn on top
  const L = [0, 1, 2].map(j => u.uA[j] * .9 + noon * .62 + side[j] * .42 + moonl[j] * .8 + lampOn * u.uLc[j] * .20), tint = L.map(v => Math.min(1, Math.pow(v / 1.25, .64)));
  return { u, h, night, tint, am, moon: m };
}
