/* A very small perspective painter for Canvas 2D: a camera, quads, boxes, and the tower itself. */
import { rng } from './model.js';

export function camera(o) { // pos [x,y,z] z up; yaw 0 looks along +y; pitch up positive; f focal in px; cx, cy principal point
  const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), [px, py, pz] = o.pos;
  const cam = p => {
    const x = p[0] - px, y = p[1] - py, z = p[2] - pz, X = cy * x - sy * y; let Y = sy * x + cy * y; const Z = cp * z - sp * Y; Y = cp * Y + sp * z;
    const d = Math.max(Y, .05); return [o.cx + o.f * X / d, o.cy - o.f * Z / d, Y];
  };
  cam.o = o; return cam;
}
export function poly(g, cam, pts, fill, stroke, lw) {
  g.beginPath(); pts.forEach((p, i) => { const q = cam(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
export function line3(g, cam, a, b, c, lw) { const p = cam(a), q = cam(b); g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
/** Axis-aligned box; c = {s,n,e,w,t,b} colours for the faces to draw (south faces -y). Order: pass the ones that show. */
export function box(g, cam, x0, y0, z0, x1, y1, z1, c) {
  if (c.b) poly(g, cam, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c.b);
  if (c.n) poly(g, cam, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c.n);
  if (c.w) poly(g, cam, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], c.w);
  if (c.e) poly(g, cam, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c.e);
  if (c.t) poly(g, cam, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c.t);
  if (c.s) poly(g, cam, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c.s);
}
export const mix = (a, b, t) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** The Meridian Trust building, in feet, centred on the origin. Draws the faces seen from the south and west (camera at -x, -y).
    p: palette; lit: share of windows lit; floors: Set of floors where welding shows. Returns helper to place things on it. */
export function tower(g, cam, p, lit, seed = 3, detail = 1) {
  const S = 75, L = 117, H = 676, st = 13, r = rng(seed), W = 13;
  const pt = (f, u, z) => f === 's' ? [-S + 2 * S * u, -S, z] : [-S, S - 2 * S * u, z];   // u from left to right on each face as seen
  // far legs, core, near legs
  const leg = (x, y, a, b) => box(g, cam, x - W, y - W, 0, x + W, y + W, L, { w: a, s: b });
  leg(0, S - W, p.legFar, p.legFar); leg(S - W, 0, p.legFar, p.legFar);
  box(g, cam, -30, -30, 0, 30, 30, L, { w: p.coreW, s: p.coreS });
  if (p.lobby) { const q = cam([0, 0, 10]), R = Math.abs(cam([120, 0, 10])[0] - q[0]); const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gr.addColorStop(0, p.lobby); gr.addColorStop(1, 'rgba(200,230,210,0)'); g.fillStyle = gr; g.fillRect(q[0] - R, q[1] - R, 2 * R, 1.6 * R); }
  leg(-S + W, 0, p.legW, p.legS); leg(0, -S + W, p.legW, p.legS);
  // soffit
  poly(g, cam, [[-S, -S, L], [S, -S, L], [S, S, L], [-S, S, L]], p.soffit);
  // the crown: a set-back plant house, painted first because the parapet hides its foot from below
  box(g, cam, -44, -44, H - 6, 44, 60, H + 34, { w: p.west[0], s: p.south[0] });
  line3(g, cam, [20, 20, H + 34], [20, 20, H + 96], p.edge, 1.4);
  // skin
  const face = (f, base, band, dark) => {
    const a = cam(pt(f, 0, H)), b = cam(pt(f, 1, L)), gr = g.createLinearGradient(0, a[1], 0, b[1]); gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]);
    poly(g, cam, [pt(f, 0, L), pt(f, 1, L), pt(f, 1, H), pt(f, 0, H)], gr);
    const n = 12;
    for (let fl = 10; fl <= 49; fl++) {
      const z0 = st * (fl - 1) + 3.4, z1 = z0 + 6.4; poly(g, cam, [pt(f, 0.012, z0), pt(f, .988, z0), pt(f, .988, z1), pt(f, .012, z1)], dark);
      const clump = r(), fllit = lit * (clump < .22 ? .15 : clump > .8 ? 1.9 : 1);
      let run = 0, on = false;
      for (let i = 0; i < n; i++) {
        if (run <= 0) { on = r() < fllit; run = 1 + Math.floor(r() * 4); } run--;
        if (on) { const v = r(); g.globalAlpha = .55 + .45 * v; poly(g, cam, [pt(f, (i + .1) / n, z0 + .5), pt(f, (i + .95) / n, z0 + .5), pt(f, (i + .95) / n, z1 - .4), pt(f, (i + .1) / n, z1 - .4)], v > .93 ? p.warm : p.win); g.globalAlpha = 1; }
      }
    }
    // plant floors: louvres, and a recessed line
    poly(g, cam, [pt(f, .012, 640), pt(f, .988, 640), pt(f, .988, 672), pt(f, .012, 672)], dark);
    if (detail) for (let z = 642; z < 672; z += 4) line3(g, cam, pt(f, .012, z), pt(f, .988, z), band, .6);
  };
  face('w', p.west, p.band, p.darkW); face('s', p.south, p.band, p.darkS);
  // edge light on the near corner, dark line at the crown
  line3(g, cam, [-S, -S, L], [-S, -S, H], p.edge, 1.4);
  line3(g, cam, [-S, S, H], [-S, -S, H], p.edge, 1.2); line3(g, cam, [-S, -S, H], [S, -S, H], p.edge, 1);
  return { mast: cam([20, 20, H + 96]), at: (f, u, floor) => cam(pt(f, u, st * (floor - 1) + 6)) };
}
/** The 1888 market hall: brick, iron and glass, tucked under the near corner. */
export function hall(g, cam, p) {
  const x0 = -150, x1 = -34, y0 = -160, y1 = -40, h = 34, r = 62, xm = (x0 + x1) / 2;
  box(g, cam, x0, y0, 0, x1, y1, h, { w: p.brickW, s: p.brickS });
  for (let i = 0; i < 5; i++) { const a = x0 + 8 + i * 22; poly(g, cam, [[a, y0 - .1, 3], [a + 13, y0 - .1, 3], [a + 13, y0 - .1, 24], [a + 6.5, y0 - .1, 30], [a, y0 - .1, 24]], p.glow); }
  for (let i = 0; i < 5; i++) { const a = y0 + 8 + i * 22; poly(g, cam, [[x0 - .1, a, 3], [x0 - .1, a + 13, 3], [x0 - .1, a + 13, 24], [x0 - .1, a + 6.5, 30], [x0 - .1, a, 24]], p.glow); }
  poly(g, cam, [[x0 - 4, y0 - 4, h], [xm, y0 - 4, r], [xm, y1, r], [x0 - 4, y1, h]], p.roofW);
  poly(g, cam, [[x1 + 4, y0 - 4, h], [xm, y0 - 4, r], [xm, y1, r], [x1 + 4, y1, h]], p.roofE);
  poly(g, cam, [[x0 - 4, y0 - 4, h], [x1 + 4, y0 - 4, h], [xm, y0 - 4, r]], p.brickS);
  { const c = cam([xm, y0 - 4.2, 47]), q = Math.abs(cam([xm + 7, y0 - 4.2, 47])[0] - c[0]); g.fillStyle = p.glow; g.beginPath(); g.arc(c[0], c[1], q, 0, 7); g.fill(); }
  box(g, cam, xm - 12, y0 + 6, r - 5, xm + 12, y1 - 6, r + 9, { w: p.lant, s: p.lant });
  poly(g, cam, [[xm - 15, y0 + 3, r + 9], [xm, y0 + 3, r + 19], [xm, y1 - 3, r + 19], [xm - 15, y1 - 3, r + 9]], p.roofW);
  poly(g, cam, [[xm - 15, y0 + 3, r + 9], [xm + 15, y0 + 3, r + 9], [xm, y0 + 3, r + 19]], p.brickS);
}
let grainTile = null;
export function grain(g, w, h, a = .05) {
  if (!grainTile) { grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 200; const q = grainTile.getContext('2d'), d = q.createImageData(200, 200), r = rng(9); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); }
  g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(grainTile, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
}
export const lg = (g, x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(s => q.addColorStop(s[0], s[1])); return q; };
export const rg = (g, x, y, r0, r1, ...st) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); st.forEach(s => q.addColorStop(s[0], s[1])); return q; };
export function path(g, d, fill, stroke, lw) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(p); } }
