let A = {}, imgs = {};
export async function loadArt() { A = await (await fetch('img/art.json')).json(); await Promise.all(Object.keys(A.files).map(f => new Promise(ok => { const go = n => { const i = new Image(); i.onload = () => { imgs[f] = i; ok(); }; i.onerror = () => setTimeout(go, 3000, n + 1); i.src = 'img/' + A.files[f] + (n ? '?r=' + n : ''); }; go(0); }))); }
const cache = new Map(); let key = '';
export function tintKey(t) { const k = t.map(v => Math.round(v * 24)).join(); if (k !== key) { key = k; cache.clear(); } return k; }
/** a sprite as its own little canvas, multiplied by the colour of the light */
export function sprite(n, w, tint) {
  const [f, x, y, sw, sh] = A.at[n], W = Math.max(8, Math.round(w / 16) * 16), k = n + '|' + W + (tint ? '|' + key : ''); let c = cache.get(k); if (c) return c;
  c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * sh / sw); const g = c.getContext('2d', { willReadFrequently: !!tint }); g.imageSmoothingQuality = 'high'; g.drawImage(imgs[f], x, y, sw, sh, 0, 0, c.width, c.height);
  if (tint) { const p = g.getImageData(0, 0, c.width, c.height), d = p.data, [r, q, b] = tint; for (let i = 0; i < d.length; i += 4) { d[i] *= r; d[i + 1] *= q; d[i + 2] *= b; } g.putImageData(p, 0, 0); }
  cache.set(k, c); return c;
}
export function draw(g, n, x, y, w, tint, rot = 0, flip = 1, sy = 1) { const s = sprite(n, w * (g.dpr || 1), tint), h = w * s.height / s.width; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (flip < 0 || sy !== 1) g.scale(flip, sy); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore(); }
export const KIND = { 1: 'chambeli', 2: 'rose_r', 3: 'rose_p', 4: 'genda', 5: 'nargis', 6: 'motia' };
const SIZE = { chambeli: .72, rose_r: 1.12, rose_p: 1.12, genda: .94, nargis: .80, motia: .66 };
/** where each flower sits in a round bouquet: x, y in bouquet radii (y up), size, tilt */
export function arrange(list) {
  const n = list.length, big = list.map((k, i) => ({ k, i })).sort((a, b) => SIZE[b.k] - SIZE[a.k] || a.i - b.i), R = Math.min(1, .42 + n * .045);
  return big.map((o, j) => { const a = j * 2.39996 + .6, r = R * Math.sqrt((j + .25) / Math.max(n, 3)), x = Math.cos(a) * r * 1.06, y = Math.sin(a) * r * .92; return { k: o.k + (o.i % 2), x, y, s: SIZE[o.k] * .66 * (n < 4 ? 1.15 : 1), rot: x * .55 + ((o.i * 7) % 5 - 2) * .07 }; }).sort((a, b) => b.y - a.y);
}
export function bouquet(g, list, x, y, R, tint) {   // x,y: the mouth of the vase
  const P = arrange(list), n = list.length; if (!n) return; const cy = y - R * (.80 + Math.min(.25, n * .02)), rr = Math.min(1, .5 + n * .05);
  for (let i = 0; i < Math.min(9, 4 + n); i++) { const a = (i / (Math.min(9, 4 + n) - 1) - .5) * 2.1, L = R * 1.55 * (.72 + rr * .28) * (1 - Math.abs(a) * .12); g.save(); g.translate(x, y + R * .12); g.rotate(a); draw(g, 'sprig' + (i % 2), 0, -L * .5, L * 1.02, tint, 0, i % 2 ? 1 : -1); g.restore(); }
  for (const f of P) draw(g, f.k, x + f.x * R, cy - f.y * R, f.s * R * 1.25, tint, f.rot);
}
