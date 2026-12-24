/* Paper, made in code: fibres, mottling and the violet haze of a diazo print. Each texture becomes a CSS variable. */
import { rng } from './model.js';
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function tile(n, base, o) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), r = rng(o.seed || 1), [R, G, B] = hex(base);
  // smooth, tileable mottling from a small random grid
  const K = 8, grid = Array.from({ length: K * K }, () => r() - .5), at = (x, y) => grid[(y % K) * K + x % K], sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * K, v = y / n * K, i = Math.floor(u), j = Math.floor(v), a = sm(u - i), b = sm(v - j);
    const m = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    const s = m * (o.mottle || 0) + (r() - .5) * (o.noise || 0), t = o.tint || [1, 1, 1], k = (y * n + x) * 4;
    d.data[k] = R + s * t[0]; d.data[k + 1] = G + s * t[1]; d.data[k + 2] = B + s * t[2]; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  for (let i = 0; i < (o.fibres || 0); i++) { const x = r() * n, y = r() * n, a = r() * 7, l = 3 + r() * 9; g.strokeStyle = r() < .5 ? `rgba(255,255,255,${.12 + .2 * r()})` : `rgba(${o.fib || '60,60,50'},${.05 + .1 * r()})`; g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * Math.cos(a), y + l * Math.sin(a), x + l * 1.6 * Math.cos(a + .5), y + l * 1.6 * Math.sin(a + .5)); g.stroke(); }
  if (o.specks) for (let i = 0; i < o.specks; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.14)'; g.fillRect(r() * n, r() * n, 1 + r() * 2.4, 1 + r() * 1.4); }
  return `url(${c.toDataURL()})`;
}
export function papers() {
  const s = document.documentElement.style;
  s.setProperty('--t-lino', tile(256, '#4d5a55', { mottle: 9, noise: 9, specks: 460, seed: 3 }));
  s.setProperty('--t-diazo', tile(256, '#e6e9f5', { mottle: 7, noise: 7, fibres: 90, tint: [1.25, 1.15, .55], fib: '70,66,170', seed: 5 }));
  s.setProperty('--t-bond', tile(256, '#eff1ef', { mottle: 6, noise: 7, fibres: 170, seed: 7 }));
  s.setProperty('--t-pad', tile(256, '#dfe9d5', { mottle: 6, noise: 7, fibres: 130, seed: 9 }));
  s.setProperty('--t-manila', tile(256, '#d8bf88', { mottle: 12, noise: 12, fibres: 280, fib: '90,60,20', seed: 11 }));
  s.setProperty('--t-photo', tile(256, '#dfe1df', { mottle: 16, noise: 16, specks: 40, seed: 13 }));
}
