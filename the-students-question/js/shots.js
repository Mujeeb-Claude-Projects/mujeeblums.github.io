/* The pictures behind the scenes. Each shot is painted once at screen size (still) and only small things move on top (live).
   All light comes from one place per shot: the afterglow at the left of the window, a tube, a lamp. */
import { camera, poly, line3, box, mix, tower, hall, grain, lg, rg, path } from './draw3.js';
import { rng } from './model.js';

/* ---------- palettes for the view from the window ---------- */
const NIGHTP = { west: ['#57597a', '#3d4058'], south: ['#33354c', '#272a3b'], band: '#22243a', darkW: '#23263a', darkS: '#191b29', win: '#dff0df', warm: '#f2d3a4', edge: 'rgba(214,216,240,.55)', legW: '#6a6c88', legS: '#3b3d52', legFar: '#23253a', coreW: '#30334a', coreS: '#262839', soffit: '#1c1e2e', lobby: 'rgba(206,238,214,.55)', brickW: '#5b3d43', brickS: '#40303a', roofW: '#6f7690', roofE: '#3c4058', lant: '#c9e4d2', glow: '#e9dcae' };
const PAL = {
  dusk: { sky: ['#272b4d', '#53507c', '#9a7f96', '#d6a79b'], haze: '#8f7f98', far: '#6a6485', bW: '#4a4967', bS: '#2f3048', win: '#d3e6d3', lit: .34, water: ['#a48b99', '#4c4c6e'], roof: '#5a597a', cloud: 'rgba(224,170,160,.35)', T: { ...NIGHTP, west: ['#8d84a2', '#5f5c7e'], south: ['#47486a', '#34354f'], darkW: '#3a3a58', darkS: '#25273c', edge: 'rgba(250,214,206,.7)', legW: '#938aa6', legS: '#4c4c6c' } },
  night: { sky: ['#12141f', '#1b1e30', '#2a2c45', '#3f3d59'], haze: '#2e2f48', far: '#27283d', bW: '#22243a', bS: '#171929', win: '#cfe3d2', lit: .13, water: ['#33344e', '#15172a'], roof: '#2a2c44', cloud: 'rgba(90,90,130,.18)', T: NIGHTP },
  day: { sky: ['#8fa9bd', '#b7c8d0', '#d6dcd8', '#e4e2d8'], haze: '#c9d2d2', far: '#a7b5ba', bW: '#c0c2ba', bS: '#8b959b', win: '#5d6b75', lit: .5, water: ['#c6d3d6', '#8fa8b1'], roof: '#cfcfc6', cloud: 'rgba(255,255,255,.45)', T: { ...NIGHTP, west: ['#f0f1ec', '#dfe2df'], south: ['#aeb9c0', '#98a5ae'], band: '#9aa7af', darkW: '#7b8d99', darkS: '#5c6d7a', win: '#b9cbd4', warm: '#d3dfe3', edge: 'rgba(255,255,255,.9)', legW: '#e9ebe6', legS: '#9aa7ae', legFar: '#7f8d95', coreW: '#a8b2b6', coreS: '#7f8c94', soffit: '#6b7780', lobby: 'rgba(255,255,255,.0)', brickW: '#a9614d', brickS: '#7c4a42', roofW: '#8fa39c', roofE: '#5f7470', lant: '#dbe8e4', glow: '#4b5a62' } },
  storm: { sky: ['#1b2226', '#2b353a', '#3e4a4e', '#4d5757'], haze: '#3a4649', far: '#323d41', bW: '#28333a', bS: '#1c252b', win: '#cfe3d2', lit: .07, water: ['#3d494c', '#20292e'], roof: '#2f3a40', cloud: 'rgba(20,26,30,.5)', T: { ...NIGHTP, west: ['#4c5a62', '#3a464d'], south: ['#2c363d', '#232c32'], darkW: '#212a30', darkS: '#171e23', legW: '#5b6970', legS: '#333e45' } },
  dawn: { sky: ['#6d86a0', '#a9b4c0', '#dcc6bd', '#efd5c0'], haze: '#c5bcc0', far: '#9b9aaa', bW: '#b3a6a8', bS: '#74768a', win: '#dfe9dc', lit: .2, water: ['#dcc9c2', '#8d95a6'], roof: '#b9adb0', cloud: 'rgba(255,236,224,.5)', T: { ...NIGHTP, west: ['#efe0d8', '#d8cbc9'], south: ['#8e92a5', '#7b8096'], band: '#878ca0', darkW: '#8d8f9f', darkS: '#565d74', win: '#e6eee4', edge: 'rgba(255,246,238,.95)', legW: '#e6d8d1', legS: '#868aa0', legFar: '#6b7086', coreW: '#a09ca8', coreS: '#747a90', soffit: '#5c6178', lobby: 'rgba(230,240,226,.2)', brickW: '#a9685a', brickS: '#774f50', roofW: '#9ba6a6', roofE: '#66757a', lant: '#e4ece2', glow: '#e7dfc4' } }
};

/* ---------- the city ---------- */
const dT0 = (x, y) => Math.hypot(x, y);
const BLD = (() => { // a fixed little downtown, in feet
  const r = rng(41), out = [];
  for (let i = -9; i <= 16; i++) for (let j = -4; j <= 17; j++) {
    const cx = i * 235 + 20, cy = j * 235 + 30; if (Math.abs(cx) < 230 && Math.abs(cy) < 230) continue;
    const toward = cx < 60 && cy < 60, dist = Math.hypot(cx - 500, cy - 900) / 235;
    if (cy > 2300 + cx * .35 && cx < 2600) continue;                                             // the harbour
    const n = 1 + Math.floor(r() * 2.4);
    for (let q = 0; q < n; q++) {
      const w = 60 + r() * 80, d = 60 + r() * 80, x = cx - 90 + r() * (180 - w), y = cy - 90 + r() * (180 - d);
      let h = 40 + r() * r() * 420 * Math.max(.18, 1.15 - dist * .1); if (toward) h = 24 + r() * 40; if (toward && dT0(cx, cy) < 620) continue; if (cx > 100 && cy < 0) h = Math.min(h, 170);
      out.push({ x, y, w, d, h, s: Math.floor(r() * 1e6), t: r() });
    }
  }
  return out;
})();
function city(g, w, h, view, P, opt = {}) {
  const { cam, hor } = view;
  g.fillStyle = lg(g, 0, 0, 0, hor, [0, P.sky[0]], [.45, P.sky[1]], [.82, P.sky[2]], [1, P.sky[3]]); g.fillRect(0, 0, w, h);
  // long flat clouds
  const r = rng(opt.cseed || 5); g.fillStyle = P.cloud;
  for (let i = 0; i < 16; i++) { const y = hor * (.12 + .8 * r()), L = w * (.2 + .7 * r()), x = r() * w * 1.3 - w * .25, t = hor * (.004 + .016 * r()) * (y / hor); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * .3, y - t * 2, x + L * .6, y - t * 1.4, x + L, y); g.bezierCurveTo(x + L * .6, y + t, x + L * .3, y + t * .8, x, y); g.fill(); }
  // water, then land
  g.fillStyle = lg(g, 0, hor, 0, hor + (h - hor) * .5, [0, P.water[0]], [1, P.water[1]]); g.fillRect(0, hor, w, h - hor);
  g.fillStyle = mix(P.haze, P.far, .5); g.beginPath(); g.moveTo(0, hor + 1); for (let x = 0; x <= w; x += w / 24) g.lineTo(x, hor - hor * .012 * (1 + Math.sin(x / w * 9) + .6 * Math.sin(x / w * 23))); g.lineTo(w, hor + 1); g.fill();
  poly(g, cam, [[-2600, -1300, 0], [4200, -1300, 0], [4200, 3800, 0], [2600, 3250, 0], [-2600, 1400, 0]], mix(P.bS, P.haze, .25));
  const [cxp, cyp] = cam.o.pos, d2 = b => (b.x + b.w / 2 - cxp) ** 2 + (b.y + b.d / 2 - cyp) ** 2, all = BLD.slice().sort((a, b) => d2(b) - d2(a));
  let done = false; const dT = cxp * cxp + cyp * cyp; let info = null; const put = () => { if (opt.noTower) return; const base = cam([0, 0, 0]); if (P.T.lobby) { const R = cam.o.f * 260 / base[2]; g.fillStyle = rg(g, base[0], base[1], 0, R, [0, 'rgba(205,236,214,.22)'], [1, 'rgba(205,236,214,0)']); g.fillRect(base[0] - R, base[1] - R, 2 * R, 2 * R); } info = tower(g, cam, P.T, opt.tlit ?? P.lit, 3); hall(g, cam, P.T); };
  for (const b of all) {
    const q = cam([b.x + b.w / 2, b.y + b.d / 2, 0]); if (q[2] < 200) continue;
    if (!done && d2(b) < dT) { done = true; put(); }
    if (q[0] < -300 || q[0] > w + 300) continue;
    const f = Math.min(.86, q[2] / 4600), k = .82 + .36 * b.t; const W = mix(shade(P.bW, k), P.haze, f), S = mix(shade(P.bS, k), P.haze, f);
    box(g, cam, b.x, b.y, 0, b.x + b.w, b.y + b.d, b.h, { w: W, s: S });
    if (cam.o.pos[2] > b.h) poly(g, cam, [[b.x, b.y, b.h], [b.x + b.w, b.y, b.h], [b.x + b.w, b.y + b.d, b.h], [b.x, b.y + b.d, b.h]], mix(P.roof, P.haze, f));
    // windows
    const rr = rng(b.s), day = P === PAL.day || P === PAL.dawn, per = 13; g.fillStyle = P.win;
    const fw = Math.max(3, Math.round(b.w / 16)), fd = Math.max(3, Math.round(b.d / 16));
    for (let z = 10; z < b.h - 8; z += per) {
      for (let i = 0; i < fw; i++) if (rr() < P.lit * (day ? 1.5 : 1)) { const a = cam([b.x + (i + .2) * b.w / fw, b.y, z]), c = cam([b.x + (i + .8) * b.w / fw, b.y, z + 6]); g.globalAlpha = (day ? .35 : .8) * (1 - f * .75) * (.5 + .5 * rr()); g.fillRect(a[0], c[1], Math.max(.8, c[0] - a[0]), Math.max(.8, a[1] - c[1])); }
      for (let i = 0; i < fd; i++) if (rr() < P.lit * (day ? 1.2 : 1)) { const a = cam([b.x, b.y + b.d - (i + .2) * b.d / fd, z]), c = cam([b.x, b.y + b.d - (i + .8) * b.d / fd, z + 6]); g.globalAlpha = (day ? .3 : .8) * (1 - f * .75) * (.5 + .5 * rr()); g.fillRect(a[0], c[1], Math.max(.8, c[0] - a[0]), Math.max(.8, a[1] - c[1])); }
    }
    g.globalAlpha = 1;
    if (b.h > 150 && b.t > .6) line3(g, cam, [b.x + b.w / 2, b.y + b.d / 2, b.h], [b.x + b.w / 2, b.y + b.d / 2, b.h + 40], S, 1);
  }
  if (!done) put();
  return info;
}
const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

function windowView(w, h, P) { // where the camera stands: an office on the nineteenth floor, looking north-east
  const port = h > w, sh = port ? h * .64 : h, f = port ? sh * 1.62 : Math.min(h * 1.32, w * .9), pos = [-1010, -1330, 250], hor = port ? sh * .66 : h * .60;
  const cam = camera({ pos, yaw: Math.atan2(1010, 1330), pitch: 0, f, cx: port ? w * .57 : w * .72, cy: hor }); return { cam, hor, port, sh, f };
}
/** The steel window and what stands on the sill, all in near silhouette. rim = colour of the light catching the edges. */
function windowFrame(g, w, h, v, dark, rim, inside) {
  const { port, sh } = v, y = port ? sh * .985 : h * .80, t = Math.max(7, w * (port ? .018 : .008));
  const bars = port ? [0, w * .335, w - t] : [0, w * .27, w * .56, w * .875, w - t];
  g.fillStyle = dark; bars.forEach((x, i) => { const tt = i === 0 || i === bars.length - 1 ? t : t * .8; g.fillRect(x, 0, tt, y); });
  g.fillRect(0, 0, w, t * .9); const ty = port ? sh * .115 : h * .12; g.fillRect(0, ty, w, t * .65);
  g.fillStyle = rim; bars.forEach(x => g.fillRect(x, 0, 1.2, y)); g.fillRect(0, ty, w, 1);
  // sill and desk
  g.fillStyle = lg(g, 0, y, 0, h, [0, inside[0]], [.18, inside[1]], [1, inside[2]]); g.fillRect(0, y, w, h - y); g.fillStyle = rim; g.fillRect(0, y, w, 1.6);
  return y;
}
function deskThings(g, w, h, v, y, c) { // telephone, a jar of pencils, rolled drawings, seen against the light
  const u = v.port ? w / 412 : h / 620; g.save(); g.translate(0, y);
  g.fillStyle = c.dark; g.strokeStyle = c.rim; g.lineWidth = 1.2 * u;
  // telephone
  g.save(); g.translate(v.port ? 26 * u : w * .40, 2); path(g, `M0 ${8 * u}C${2 * u} ${-18 * u} ${14 * u} ${-27 * u} ${26 * u} ${-28 * u}L${78 * u} ${-28 * u}C${90 * u} ${-27 * u} ${102 * u} ${-18 * u} ${104 * u} ${8 * u}Z`, c.dark);
  path(g, `M${-6 * u} ${-30 * u}C${-8 * u} ${-46 * u} ${8 * u} ${-48 * u} ${24 * u} ${-43 * u}C${40 * u} ${-39 * u} ${64 * u} ${-39 * u} ${80 * u} ${-43 * u}C${96 * u} ${-48 * u} ${112 * u} ${-46 * u} ${110 * u} ${-30 * u}C${109 * u} ${-24 * u} ${92 * u} ${-24 * u} ${88 * u} ${-31 * u}C${70 * u} ${-35 * u} ${34 * u} ${-35 * u} ${16 * u} ${-31 * u}C${12 * u} ${-24 * u} ${-5 * u} ${-24 * u} ${-6 * u} ${-30 * u}Z`, c.dark, c.rim, 1.1 * u); g.restore();
  // pencil jar
  g.save(); g.translate(v.port ? 330 * u : w * .93, 0); [[-9, -52, -4], [-2, -60, 1], [5, -47, 5], [10, -55, 11]].forEach(p => { g.strokeStyle = c.dark; g.lineWidth = 3.4 * u; g.beginPath(); g.moveTo(p[2] * u, -10 * u); g.lineTo(p[0] * u * 1.5, p[1] * u); g.stroke(); }); path(g, `M${-13 * u} ${-32 * u}H${14 * u}L${12 * u} ${4 * u}H${-11 * u}Z`, c.dark, c.rim, 1 * u); g.restore();
  // a roll of drawings on the sill
  g.save(); g.translate(v.port ? 168 * u : w * .54, 0); path(g, `M0 ${-13 * u}L${128 * u} ${-9 * u}C${134 * u} ${-8 * u} ${134 * u} ${7 * u} ${128 * u} ${8 * u}L0 ${9 * u}C${-7 * u} ${7 * u} ${-7 * u} ${-12 * u} 0 ${-13 * u}Z`, c.roll, c.rim, .9 * u); g.beginPath(); g.ellipse(128 * u, 0, 4 * u, 8 * u, 0, 0, 7); g.strokeStyle = c.dark; g.lineWidth = 1.4 * u; g.stroke(); g.beginPath(); g.ellipse(128 * u, 0, 1.8 * u, 4 * u, 0, 0, 7); g.stroke(); g.restore();
  g.restore();
}
const INT = { dusk: ['#2b2b33', 'rgba(255,214,200,.28)', ['#3a3840', '#232229', '#141418']], night: ['#0d0e14', 'rgba(170,176,214,.22)', ['#1b1c24', '#121319', '#0b0c10']], day: ['#5f6a66', 'rgba(255,255,255,.7)', ['#9aa39c', '#4a5450', '#1f2624']], storm: ['#0e1215', 'rgba(150,170,176,.22)', ['#1b2125', '#11161a', '#0a0d0f']], dawn: ['#4a4a4c', 'rgba(255,236,224,.7)', ['#8d8580', '#46444a', '#1d1d22']] };
function windowShot(mood, o = {}) {
  return {
    still(g, w, h, S) {
      const P = PAL[mood], v = windowView(w, h, P); const info = city(g, w, h, v, P, { tlit: o.tlit, cseed: o.cseed });
      const I = INT[mood], y = windowFrame(g, w, h, v, I[0], I[1], I[2]); deskThings(g, w, h, v, y, { dark: I[0], rim: I[1], roll: mix(I[0], '#cfd2e6', mood === 'day' || mood === 'dawn' ? .7 : .34) });
      if (mood === 'dusk' || mood === 'night') { g.fillStyle = rg(g, w * (v.port ? .8 : .72), y + (h - y) * .3, 10, w * .7, [0, 'rgba(222,236,220,.16)'], [1, 'rgba(222,236,220,0)']); g.fillRect(0, y, w, h - y); }
      grain(g, w, h, .07); this.info = info; this.v = v;
    },
    live(g, w, h, t, S) {
      const { info, v } = this; if (!info) return; const on = (t % 2.6) < 1.1, m = info.mast;
      if (mood !== 'day' && mood !== 'dawn' && on) { const R = v.f * .012; g.fillStyle = rg(g, m[0], m[1], 0, R, [0, 'rgba(255,92,64,1)'], [.25, 'rgba(230,60,40,.7)'], [1, 'rgba(230,60,40,0)']); g.fillRect(m[0] - R, m[1] - R, 2 * R, 2 * R); }
      if (o.weld) for (const q of o.weld(S)) { // welding: a hard blue-white star that stutters
        const p = info.at(q.f, q.u, q.floor), n = Math.sin(t * 37 + q.k * 9) + Math.sin(t * 61 + q.k * 5) + 1.2 * Math.sin(t * 1.3 + q.k * 3); if (n < .1) continue; const R = v.f * (.012 + .012 * Math.min(1, n));
        g.fillStyle = rg(g, p[0], p[1], 0, R, [0, 'rgba(250,253,255,1)'], [.14, 'rgba(196,222,255,.95)'], [.4, 'rgba(120,160,255,.32)'], [1, 'rgba(90,130,255,0)']); g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
        g.strokeStyle = 'rgba(200,220,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0] - R * 1.2, p[1]); g.lineTo(p[0] + R * 1.2, p[1]); g.stroke();
      }
      if (o.rain) rain(g, w, v.port ? v.sh * .98 : h * .8, t);
    }
  };
}
const DROPS = (() => { const r = rng(77); return Array.from({ length: 90 }, () => [r(), r(), .5 + r(), r()]); })();
function rain(g, w, h, t) {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.strokeStyle = 'rgba(190,210,214,.20)'; g.lineWidth = 1; g.beginPath();
  for (const d of DROPS) { const y = ((d[1] + t * (1.2 + d[2])) % 1.15) * h - 20, x = ((d[0] * 1.3 - y / h * .22) + .1) * w; g.moveTo(x, y); g.lineTo(x - 7 * d[2], y + 30 * d[2]); } g.stroke();
  for (let i = 0; i < 26; i++) { const d = DROPS[i], sp = .015 + .05 * d[3], k = (d[1] + t * sp * (1 + Math.sin(t * .7 + i))) % 1, x = d[0] * w + Math.sin(k * 14 + i) * 2, y = k * h; g.fillStyle = 'rgba(210,226,228,.30)'; g.beginPath(); g.ellipse(x, y, 1.5 * d[2] + .8, 2.4 * d[2] + 1, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(200,220,224,.07)'; g.fillRect(x - .8, y - 40 * d[2], 1.6, 40 * d[2]); }
  g.restore();
}

/* ---------- telephone, close ---------- */
const phone = {
  still(g, w, h) {
    const port = h > w, sh = port ? h * .64 : h * .86, u = Math.min(w / 430, sh / 430), cx = port ? w * .5 : w * .72, cy = sh * .56;
    // blotter and a print under a lamp at the upper left
    g.fillStyle = '#2a312f'; g.fillRect(0, 0, w, h); g.save(); g.translate(cx, cy); g.rotate(-.06); g.scale(u, u);
    g.fillStyle = '#434d49'; g.fillRect(-1200, -900, 2400, 1700);
    g.save(); g.rotate(.16); g.fillStyle = '#c9cede'; g.fillRect(-420, -330, 780, 560); g.fillStyle = 'rgba(66,64,160,.10)'; g.fillRect(-420, -330, 780, 560);
    g.strokeStyle = 'rgba(58,56,150,.75)'; g.lineWidth = 1.4; g.strokeRect(-404, -314, 748, 528); // elevation of the bracing on the sheet
    for (let k = 0; k < 6; k++) { const x = -380, y = -300 + k * 84; g.strokeRect(x, y, 122, 84); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 61, y + 84); g.lineTo(x + 122, y); g.stroke(); for (let q = 1; q < 8; q++) { g.globalAlpha = .35; g.beginPath(); g.moveTo(x, y + q * 10.5); g.lineTo(x + 122, y + q * 10.5); g.stroke(); g.globalAlpha = 1; } }
    g.beginPath(); for (let i = 0; i < 9; i++) { g.moveTo(-220, -286 + i * 15); g.lineTo(-220 + 80 + (i * 37) % 60, -286 + i * 15); } g.stroke(); g.restore();
    // shadow, body, handset
    g.fillStyle = 'rgba(8,12,12,.45)'; path(g, 'M-108 150C-90 190 160 196 196 160L190 -70L110 -110Z', 'rgba(8,12,12,.45)');
    path(g, 'M-128 -84C-128 -102 -116 -110 -100 -110H104C120 -110 130 -102 131 -86L146 128C147 146 136 156 120 156H-120C-136 156 -146 146 -145 128Z', lg(g, -140, -110, 140, 160, [0, '#d7d3c6'], [.5, '#b9b6aa'], [1, '#8d8c84']));
    path(g, 'M-145 128C-146 146 -136 156 -120 156H120C136 156 147 146 146 128L147 146C147 164 136 172 120 172H-120C-136 172 -146 164 -146 146Z', '#6d6d67');
    path(g, 'M-126 -86C-126 -100 -116 -107 -100 -107H102', null, 'rgba(255,255,250,.65)', 2);
    // keypad
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const x = -52 + c * 37, y = -30 + r * 30; g.fillStyle = '#5b5b56'; rr(g, x + 1.5, y + 2.5, 28, 22, 4); g.fill(); g.fillStyle = '#efece2'; rr(g, x, y, 28, 22, 4); g.fill(); g.fillStyle = '#4a4a48'; g.font = '600 11px "Libre Franklin",sans-serif'; g.textAlign = 'center'; g.fillText('123456789*0#'[r * 3 + c], x + 14, y + 15); }
    // line buttons
    for (let i = 0; i < 6; i++) { const x = -112 + i * 38; g.fillStyle = '#5a5a55'; rr(g, x + 1, 108.5, 32, 20, 3); g.fill(); g.fillStyle = i === 0 ? '#b04a37' : '#dfdccf'; rr(g, x, 106, 32, 20, 3); g.fill(); }
    // card
    g.fillStyle = '#eceade'; g.fillRect(66, -30, 58, 34); g.fillStyle = '#6a6a78'; g.fillRect(71, -22, 40, 2); g.fillRect(71, -14, 46, 2); g.fillRect(71, -6, 30, 2);
    // cradle & handset
    path(g, 'M-112 -92H112V-62C112 -54 104 -50 96 -50H-96C-104 -50 -112 -54 -112 -62Z', '#8b897f');
    path(g, 'M-150 -92C-158 -60 -104 -44 -84 -62C-60 -76 60 -76 86 -62C106 -44 158 -60 150 -94C148 -126 120 -138 92 -130C40 -120 -40 -120 -92 -130C-120 -138 -150 -124 -150 -92Z', 'rgba(20,22,20,.4)');
    path(g, 'M-152 -104C-160 -72 -106 -56 -86 -74C-60 -88 60 -88 88 -74C108 -56 160 -72 152 -106C150 -138 122 -150 94 -142C40 -132 -40 -132 -94 -142C-122 -150 -152 -136 -152 -104Z', lg(g, 0, -148, 0, -60, [0, '#e6e3d7'], [.45, '#c4c1b4'], [1, '#86857c']));
    path(g, 'M-140 -112C-134 -134 -112 -140 -92 -134C-40 -124 40 -124 92 -134', null, 'rgba(255,255,250,.5)', 2);
    // cord
    g.strokeStyle = '#77756b'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 150; i++) { const s = i / 150, x = -146 - s * 118 - 40 * Math.sin(s * 3.1), y = -86 + s * 300 + 14 * Math.sin(s * 5), a = i * .92; const X = x + 8 * Math.cos(a), Y = y + 5 * Math.sin(a); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); g.strokeStyle = 'rgba(214,211,198,.75)'; g.lineWidth = 2.4; g.stroke();
    // pencil
    g.save(); g.translate(168, 60); g.rotate(1.22); g.fillStyle = 'rgba(8,12,12,.4)'; g.fillRect(-88, 8, 170, 8); g.fillStyle = '#c5452b'; g.fillRect(-90, -5, 150, 10); g.fillStyle = '#e07a5c'; g.fillRect(-90, -5, 150, 3); path(g, 'M60 -5L84 0L60 5Z', '#e3c9a0'); path(g, 'M77 -1.6L84 0L77 1.6Z', '#2d2d33'); g.fillStyle = '#9aa0a0'; g.fillRect(-100, -5, 10, 10); g.restore();
    g.restore(); this.m = { cx, cy, u };
    // lamp pool
    g.fillStyle = rg(g, port ? w * .34 : w * .62, sh * .3, 20, Math.max(w, sh) * .95, [0, 'rgba(240,248,232,.16)'], [.35, 'rgba(10,14,14,.12)'], [1, 'rgba(6,9,9,.86)']); g.fillRect(0, 0, w, h); grain(g, w, h, .08);
  },
  live(g, w, h, t) { // line two
    const { cx, cy, u } = this.m; if ((t * 1.7) % 1 > .55) return; g.save(); g.translate(cx, cy); g.rotate(-.06); g.scale(u, u); g.fillStyle = 'rgba(255,250,214,.95)'; rr(g, -74, 106, 32, 20, 3); g.fill(); g.fillStyle = rg(g, -58, 116, 4, 60, [0, 'rgba(255,246,200,.5)'], [1, 'rgba(255,246,200,0)']); g.fillRect(-120, 60, 124, 120); g.restore();
  }
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export const SHOTS = {
  office: windowShot('dusk'), officeDay: windowShot('day', { cseed: 8 }), storm: windowShot('storm', { rain: 1 }), after: windowShot('dawn', { cseed: 12 }),
  night: windowShot('night', { tlit: .06, weld: S => weldStars(S) }), phone
};
function weldStars(S) { const fl = (S.lastWeek && S.lastWeek.length ? S.lastWeek : ['3-30']).slice(0, 4); return fl.map((id, k) => ({ f: k % 2 ? 's' : 'w', u: [.3, .62, .75, .2][k], floor: +id.split('-')[1], k })); }
export { PAL, city, windowView, INT, rr, rain, BLD, shade };
