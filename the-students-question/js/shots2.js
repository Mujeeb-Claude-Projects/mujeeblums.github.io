/* The other rooms: file basement, wind tunnel, three offices, the open wall on thirty, the street at night. */
import { camera, poly, line3, box, mix, tower, hall, grain, lg, rg, path } from './draw3.js';
import { SHOTS, PAL, city, rr, BLD, shade } from './shots.js';
import { rng } from './model.js';
import { litFloor } from './script.js';
const stage = (w, h) => { const port = h > w; return { port, sh: port ? h * .66 : h, u: port ? w / 412 : Math.min(h / 560, w / 900) }; };
const fall = (g, w, h, sh, c = '8,10,10') => { g.fillStyle = lg(g, 0, sh * .72, 0, sh * 1.02, [0, `rgba(${c},0)`], [1, `rgba(${c},.93)`]); g.fillRect(0, sh * .7, w, h - sh * .7); };

/* ---------- basement ---------- */
SHOTS.files = {
  still(g, w, h) {
    const { port, sh } = stage(w, h), f = port ? sh * .74 : h * .95, cam = camera({ pos: [port ? .15 : .1, 0, 5.1], yaw: 0, pitch: 0, f, cx: port ? w * .5 : w * .66, cy: port ? sh * .47 : h * .44 });
    g.fillStyle = '#141917'; g.fillRect(0, 0, w, h);
    const far = 27, wall = 3.1, ceil = 8.6, fog = y => Math.min(.86, Math.max(0, (y - 3) / 26));
    // ceiling, floor, end wall with a wired-glass door
    for (let y = .6; y < far; y += .35) { const k = Math.exp(-Math.pow((y - 9) / 6, 2)); poly(g, cam, [[-6, y, ceil], [6, y, ceil], [6, y + .4, ceil], [-6, y + .4, ceil]], mix('#1e2523', '#87938a', .12 + .75 * k)); poly(g, cam, [[-6, y, 0], [6, y, 0], [6, y + .4, 0], [-6, y + .4, 0]], mix('#1a201e', '#6f7b72', .1 + .62 * k)); }
    poly(g, cam, [[-6, far, 0], [6, far, 0], [6, far, ceil], [-6, far, ceil]], '#2e3835'); poly(g, cam, [[-1.7, far, 0], [1.7, far, 0], [1.7, far, 7.2], [-1.7, far, 7.2]], '#222a28'); poly(g, cam, [[-1.2, far, 3.4], [1.2, far, 3.4], [1.2, far, 6.6], [-1.2, far, 6.6]], '#a9bcae');
    for (let i = -5; i <= 5; i++) line3(g, cam, [i * .22, far, 3.4], [i * .22, far, 6.6], 'rgba(30,40,36,.5)', .6);
    // fluorescent tubes
    [[17, .35], [9, 1]].forEach(([y, on]) => { box(g, cam, -.55, y, ceil - .5, .55, y + 4.4, ceil - .1, { s: '#d5dcd3', b: mix('#5b6661', '#f7fff4', on) }); if (on === 1) { const q = cam([0, y + 1, ceil - .5]), R = f * .62; g.fillStyle = rg(g, q[0], q[1], 0, R, [0, 'rgba(232,248,232,.55)'], [.3, 'rgba(220,240,222,.18)'], [1, 'rgba(220,240,222,0)']); g.fillRect(q[0] - R, q[1] - R, 2 * R, 2 * R); } });
    // cabinets, both sides, far to near
    const wd = 1.55, H = 4.9; const r = rng(4);
    for (let i = 14; i >= 0; i--) for (const sd of [-1, 1]) {
      const y0 = 2.2 + i * 1.62, y1 = y0 + wd, k = Math.exp(-Math.pow((y0 - 10) / 6.5, 2)), c = mix(mix('#202825', '#93a095', .16 + .72 * k), '#2e3835', fog(y0) * .5), x = sd * wall;
      const face = (a, b, z0, z1, col, e = 0) => poly(g, cam, [[x - sd * e, a, z0], [x - sd * e, b, z0], [x - sd * e, b, z1], [x - sd * e, a, z1]], col);
      face(y0, y1, 0, H, shade(c, .74)); for (let d = 0; d < 4; d++) { const z0 = .16 + d * 1.18; face(y0 + .06, y1 - .06, z0, z0 + 1.1, c); face(y0 + .06, y1 - .06, z0 + 1.02, z0 + 1.1, shade(c, 1.22)); face(y0 + .06, y1 - .06, z0, z0 + .05, shade(c, .6)); face(y0 + .5, y1 - .5, z0 + .62, z0 + .84, '#d9ded3'); face(y0 + .55, y1 - .55, z0 + .42, z0 + .5, shade(c, .4)); }
      poly(g, cam, [[x, y0, H], [x, y1, H], [x + sd * 3, y1, H], [x + sd * 3, y0, H]], shade(c, 1.1));
      if (r() < .5) { const hh = .5 + r() * .9; box(g, cam, Math.min(x + sd * .3, x + sd * 1.3), y0 + .2, H, Math.max(x + sd * .3, x + sd * 1.3), y1 - .2, H + hh, { s: shade('#a08a62', .4 + .6 * k), w: sd > 0 ? shade('#b79d6e', .45 + .6 * k) : null, e: sd < 0 ? shade('#b79d6e', .45 + .6 * k) : null }); }
    }
    // the open drawer, right, with folders in it
    { const a = 4.05, b = 5.45, z0 = 2.52, z1 = 3.56, x0 = .95, x1 = wall; const c = '#a5b1a5';
      poly(g, cam, [[x0, a, z0], [x1, a, z0], [x1, a, z1], [x0, a, z1]], shade(c, .62));
      for (let i = 13; i >= 0; i--) { const x = x0 + .16 + i * .145; poly(g, cam, [[x, a + .08, z1 - .2], [x, b - .08, z1 - .2], [x, b - .08, z1 + .16 + .05 * (i % 3)], [x, a + .08, z1 + .16 + .05 * ((i + 1) % 3)]], mix('#8a744c', '#dcc592', .25 + .75 * ((i * 7) % 5) / 5)); }
      poly(g, cam, [[x0, a, z0], [x0, b, z0], [x0, b, z1], [x0, a, z1]], shade(c, 1.12)); poly(g, cam, [[x0, a, z1 - .07], [x0, b, z1 - .07], [x0, b, z1], [x0, a, z1]], '#e4eadf');
      poly(g, cam, [[x0 - .01, a + .36, z0 + .56], [x0 - .01, b - .36, z0 + .56], [x0 - .01, b - .36, z0 + .82], [x0 - .01, a + .36, z0 + .82]], '#f1f3ea'); }
    fall(g, w, h, sh); grain(g, w, h, .09);
  },
  live(g, w, h, t) { const n = Math.sin(t * 1.1) + Math.sin(t * 2.7) + Math.sin(t * 7.3); if (n > 1.9) { g.fillStyle = 'rgba(8,12,11,.10)'; g.fillRect(0, 0, w, h * .7); } }
};

/* ---------- wind tunnel: the camera stands upwind and looks at the model, full-scale feet divided by 500 ---------- */
const BALSA = { west: ['#ead8b2', '#d6c094'], south: ['#b3986a', '#94794f'], band: '#a78c5f', darkW: '#cdb588', darkS: '#8a7049', win: '#cdb588', warm: '#cdb588', edge: 'rgba(255,248,226,.95)', legW: '#e6d2a8', legS: '#9c8258', legFar: '#6d5a3e', coreW: '#a78f68', coreS: '#7d6847', soffit: '#5d4c33', lobby: null, brickW: '#b9bfc0', brickS: '#868f92', roofW: '#d5dadb', roofE: '#a2abad', lant: '#dfe3e3', glow: '#7a8385' };
SHOTS.tunnel = {
  still(g, w, h) {
    const { port, sh } = stage(w, h), f = port ? sh * 1.25 : h * 1.22, cy = port ? sh * .44 : h * .42, pos = [-1230, -1730, 560], yaw = Math.atan2(1230, 1730), cam = camera({ pos, yaw, pitch: 0, f, cx: w * (port ? .5 : .70), cy });
    g.fillStyle = '#23292c'; g.fillRect(0, 0, w, h);
    // tunnel axis runs along the view direction: use a second camera at the origin of the axis
    const T = camera({ pos: [0, 0, 560], yaw: 0, pitch: 0, f, cx: cam.o.cx, cy }), X = 1750, Z = 2350, far = 9000;
    const wallc = (y, a, b) => mix(a, b, Math.min(1, y / far));
    for (let y = 300; y < far; y += 300) {
      poly(g, T, [[-X, y, Z], [X, y, Z], [X, y + 300, Z], [-X, y + 300, Z]], wallc(y, '#6d777a', '#2c3335'));
      poly(g, T, [[-X, y, 0], [X, y, 0], [X, y + 300, 0], [-X, y + 300, 0]], wallc(y, '#8a7f6c', '#37393a'));
      poly(g, T, [[-X, y, 0], [-X, y + 300, 0], [-X, y + 300, Z], [-X, y, Z]], wallc(y, '#8f999b', '#363e41')); poly(g, T, [[X, y, 0], [X, y + 300, 0], [X, y + 300, Z], [X, y, Z]], wallc(y, '#5e686b', '#2a3134'));
      line3(g, T, [-X, y, 0], [-X, y, Z], 'rgba(20,26,28,.28)', 1); line3(g, T, [X, y, 0], [X, y, Z], 'rgba(20,26,28,.28)', 1); line3(g, T, [-X, y, Z], [X, y, Z], 'rgba(20,26,28,.2)', 1);
    }
    // the fan
    { const c = T([0, far, Z / 2]), R = f * 1080 / far; g.fillStyle = '#1b2022'; g.fillRect(c[0] - R * 1.62, c[1] - R * 1.12, R * 3.24, R * 2.24); g.fillStyle = '#7f8a8c'; g.beginPath(); g.arc(c[0], c[1], R * 1.03, 0, 7); g.fill(); g.fillStyle = '#0e1213'; g.beginPath(); g.arc(c[0], c[1], R * .95, 0, 7); g.fill(); this.fan = [c[0], c[1], R]; }
    this.env = { T, cam, f, X, sh, pos }; grain(g, w, h, .08);
  },
  over(g, w, h) {
    const { T, cam, f, X, sh, pos } = this.env;
    // observation window on the left, lit from the control room
    poly(g, T, [[-X + 2, 2250, 420], [-X + 2, 4300, 420], [-X + 2, 4300, 1450], [-X + 2, 2250, 1450]], '#2b3335'); poly(g, T, [[-X + 4, 2330, 480], [-X + 4, 4220, 480], [-X + 4, 4220, 1390], [-X + 4, 2330, 1390]], '#e6eddd');
    { const F = (y, z) => T([-X + 5, y, z]); const c = '#56635f'; g.fillStyle = c; const q = [[2380, 480], [2400, 830], [2520, 960], [2640, 1000], [2760, 960], [2870, 830], [2890, 480]].map(p => F(...p)); g.beginPath(); g.moveTo(...q[0].slice(0, 2)); g.quadraticCurveTo(q[1][0], q[1][1], q[2][0], q[2][1]); g.lineTo(q[4][0], q[4][1]); g.quadraticCurveTo(q[5][0], q[5][1], q[6][0], q[6][1]); g.closePath(); g.fill(); const h0 = F(2640, 1090), h1 = F(2740, 1090), h2 = F(2640, 1210); g.beginPath(); g.ellipse(h0[0], h0[1], Math.abs(h1[0] - h0[0]) * .95, Math.abs(h2[1] - h0[1]) * 1.02, 0, 0, 7); g.fill(); }
    // roughness blocks upwind of the model
    for (let j = 6; j >= 0; j--) for (let i = -5; i <= 5; i++) { const x = i * 300 + (j % 2) * 150, y = 520 + j * 165; if (Math.abs(x) < 90 && j > 4) continue; box(g, T, x - 45, y - 45, 0, x + 45, y + 45, 82, { s: '#a7987c', w: x > 0 ? '#c4b492' : null, e: x < 0 ? '#c4b492' : null, t: '#dccdac' }); }
    // turntable
    { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 2 * Math.PI, q = cam([1130 * Math.cos(a), 1130 * Math.sin(a), 1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.fillStyle = '#b3aa95'; g.fill(); g.strokeStyle = '#5c584c'; g.lineWidth = 2; g.stroke(); for (let i = 0; i < 72; i++) { const a = i / 72 * 2 * Math.PI, k = i % 9 ? 1088 : 1050; line3(g, cam, [k * Math.cos(a), k * Math.sin(a), 1], [1122 * Math.cos(a), 1122 * Math.sin(a), 1], '#5c584c', i % 9 ? .8 : 1.6); } }
    { const d2 = b => (b.x + b.w / 2 - pos[0]) ** 2 + (b.y + b.d / 2 - pos[1]) ** 2; let done = false; const dT = pos[0] ** 2 + pos[1] ** 2;
      for (const b of BLD.filter(b => Math.hypot(b.x + b.w / 2, b.y + b.d / 2) < 960).sort((a, b) => d2(b) - d2(a))) { if (!done && d2(b) < dT) { done = true; sh0(); } const k = .9 + .2 * b.t; box(g, cam, b.x, b.y, 0, b.x + b.w, b.y + b.d, b.h, { w: shade('#c3cbcc', k), s: shade('#8b9699', k), t: cam.o.pos[2] > b.h ? shade('#dfe4e3', k) : null }); }
      if (!done) sh0(); }
    function sh0() { poly(g, cam, [[75, 75, 1], [75, -75, 1], [560, 260, 1], [560, 420, 1]], 'rgba(40,40,34,.25)'); tower(g, cam, BALSA, 0, 3, 0); hall(g, cam, BALSA); // the bracing is inked on
      for (let k = 0; k < 5; k++) { const z = 117 + k * 104; for (const [a, b, c] of [[[-75, -75.5], [0, -75.5], [75, -75.5]], [[-75.5, 75], [-75.5, 0], [-75.5, -75]]]) { line3(g, cam, [...a, z + 104], [...b, z], 'rgba(70,52,28,.85)', 1.5); line3(g, cam, [...b, z], [...c, z + 104], 'rgba(70,52,28,.85)', 1.5); } } }
    { const q = cam([0, 0, 400]); g.fillStyle = rg(g, q[0] - w * .1, sh * .05, 10, sh * 1.05, [0, 'rgba(255,252,236,.20)'], [.5, 'rgba(255,252,236,0)'], [1, 'rgba(12,16,17,.55)']); g.fillRect(0, 0, w, h); }
    fall(g, w, h, sh, '10,13,14');
  },
  live(g, w, h, t) { const [x, y, R] = this.fan; g.save(); g.translate(x, y); g.rotate(t * 1.6); g.fillStyle = '#4a5557'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R * .5, -R * .22, R * .9, -R * .1); g.lineTo(R * .9, R * .1); g.quadraticCurveTo(R * .5, R * .02, 0, 0); g.fill(); } g.fillStyle = '#98a3a4'; g.beginPath(); g.arc(0, 0, R * .16, 0, 7); g.fill(); g.restore(); }
};

/* ---------- Walter's office: the door, from inside ---------- */
SHOTS.voss = {
  still(g, w, h) {
    const { port, sh, u } = stage(w, h), f = port ? sh * .95 : h * 1.05, cam = camera({ pos: [0, 0, 4.6], yaw: port ? .02 : .0, pitch: 0, f, cx: w * .5, cy: sh * .47 }), Y = 11.5;
    g.fillStyle = '#5f6b66'; g.fillRect(0, 0, w, h);
    poly(g, cam, [[-14, Y, -1], [14, Y, -1], [14, Y, 11], [-14, Y, 11]], lg(g, 0, 0, w, 0, [0, '#7d8a83'], [.6, '#97a39a'], [1, '#aeb8ad']));
    poly(g, cam, [[-14, Y, 0], [14, Y, 0], [14, 1, 0], [-14, 1, 0]], '#4c4a44'); poly(g, cam, [[-14, Y - .02, 0], [14, Y - .02, 0], [14, Y - .02, .5], [-14, Y - .02, .5]], '#50584f');
    // door
    const dx = port ? .1 : 4.6, D = (x, z) => [dx + x, Y - .04, z];
    poly(g, cam, [D(-2, 0), D(2, 0), D(2, 7.75), D(-2, 7.75)], '#3f3a33'); poly(g, cam, [D(-1.72, 0), D(1.72, 0), D(1.72, 7.4), D(-1.72, 7.4)], '#7a6a53'); poly(g, cam, [D(-1.72, 0), D(-1.6, 0), D(-1.6, 7.4), D(-1.72, 7.4)], '#988667');
    poly(g, cam, [D(-1.25, .5), D(1.25, .5), D(1.25, 2.5), D(-1.25, 2.5)], '#6d5e49'); poly(g, cam, [D(-1.25, 3), D(1.25, 3), D(1.25, 6.95), D(-1.25, 6.95)], '#dfe7df');
    { const a = cam(D(-1.25, 6.95)), b = cam(D(1.25, 3)); g.fillStyle = lg(g, a[0], a[1], b[0], b[1], [0, 'rgba(255,255,255,.75)'], [.5, 'rgba(190,206,196,.25)'], [1, 'rgba(120,140,130,.45)']); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); for (let x = a[0]; x < b[0]; x += 3) { g.fillStyle = 'rgba(90,110,100,.10)'; g.fillRect(x, a[1], 1.2, b[1] - a[1]); }
      // a figure in the corridor, unfocused
      g.save(); g.beginPath(); g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.clip(); const fx = a[0] + (b[0] - a[0]) * .74, s = b[0] - a[0]; for (let i = 7; i > 0; i--) { g.fillStyle = 'rgba(70,84,80,.09)'; g.beginPath(); g.ellipse(fx, a[1] + s * .62, s * (.09 + i * .012), s * (.11 + i * .014), 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(fx, a[1] + s * 1.35, s * (.2 + i * .016), s * (.6 + i * .016), 0, 0, 7); g.fill(); } g.restore();
      const m = (a[0] + b[0]) / 2, fs = (b[0] - a[0]) * .118; g.save(); g.translate(m, a[1] + (b[1] - a[1]) * .36); g.scale(-1, 1); g.fillStyle = 'rgba(34,38,36,.88)'; g.textAlign = 'center'; g.font = `600 ${fs}px "Libre Franklin",sans-serif`; g.fillText('ADAIR & VOSS', 0, 0); g.font = `400 ${fs * .52}px "Libre Franklin",sans-serif`; g.fillText('Consulting Engineers', 0, fs * .95); g.restore(); }
    { const k = cam(D(1.48, 3.3)); g.fillStyle = '#c9b36d'; g.beginPath(); g.arc(k[0], k[1], f * .012, 0, 7); g.fill(); }
    // bookcase, left; framed drawing, right
    { const x0 = dx - 7.2, x1 = dx - 2.7; box(g, cam, x0, Y - 1.1, 0, x1, Y, 7.2, { s: '#4b4438', e: '#5f5747' }); const r = rng(12); for (let s = 0; s < 5; s++) { const z = .35 + s * 1.36; poly(g, cam, [[x0 + .15, Y - 1.11, z], [x1 - .15, Y - 1.11, z], [x1 - .15, Y - 1.11, z + 1.2], [x0 + .15, Y - 1.11, z + 1.2]], '#2a2720'); let x = x0 + .2; while (x < x1 - .4) { const bw = .1 + r() * .2, bh = .7 + r() * .4; if (r() < .1) { x += .3; continue; } poly(g, cam, [[x, Y - 1.12, z], [x + bw, Y - 1.12, z], [x + bw, Y - 1.12, z + bh], [x, Y - 1.12, z + bh]], ['#7f3d33', '#4d6470', '#8d8566', '#39473f', '#a59d85', '#5a4a5e', '#b7b8ae'][Math.floor(r() * 7)]); x += bw + .015; } } }
    { const x0 = dx + 2.7, x1 = x0 + 3.1; poly(g, cam, [[x0, Y - .1, 3.5], [x1, Y - .1, 3.5], [x1, Y - .1, 6.8], [x0, Y - .1, 6.8]], '#2f3330'); poly(g, cam, [[x0 + .14, Y - .12, 3.64], [x1 - .14, Y - .12, 3.64], [x1 - .14, Y - .12, 6.66], [x0 + .14, Y - .12, 6.66]], '#dfe3f0'); for (let k = 0; k < 5; k++) { const a = x0 + 1.05, b = x0 + 2.05, z = 4.05 + k * .46; const c = 'rgba(60,58,152,.85)'; line3(g, cam, [a, Y - .13, z], [a, Y - .13, z + .46], c, 1); line3(g, cam, [b, Y - .13, z], [b, Y - .13, z + .46], c, 1); line3(g, cam, [a, Y - .13, z + .46], [(a + b) / 2, Y - .13, z], c, 1); line3(g, cam, [(a + b) / 2, Y - .13, z], [b, Y - .13, z + .46], c, 1); } }
    // sun through a blind, from the right
    for (let i = 0; i < 13; i++) { const z = 1.2 + i * .46; poly(g, cam, [[-6.5, Y - .2, z], [dx + 2.1, Y - .2, z + 1.1], [dx + 2.1, Y - .2, z + 1.3], [-6.5, Y - .2, z + .2]], 'rgba(255,246,214,.17)'); }
    // desk with a model bridge on it, dark against the room
    { const y = sh * .80; g.fillStyle = lg(g, 0, y, 0, h, [0, '#3b372f'], [.12, '#24231f'], [1, '#121311']); g.fillRect(0, y, w, h - y); g.fillStyle = 'rgba(255,240,206,.5)'; g.fillRect(0, y, w, 1.4); const s = (port ? w * .82 : w * .42) / 10, x0 = port ? w * .09 : w * .50, b = y - 6 * u, H = s * 1.25; g.strokeStyle = '#1f2220'; g.lineWidth = Math.max(2.4, s * .1); g.beginPath(); g.moveTo(x0, b); g.lineTo(x0 + 10 * s, b); g.moveTo(x0 + s, b - H); g.lineTo(x0 + 9 * s, b - H); for (let i = 0; i < 10; i++) { const a = i % 2 ? b - H : b, c = i % 2 ? b : b - H; g.moveTo(x0 + i * s, a); g.lineTo(x0 + (i + 1) * s, c); } for (let i = 1; i < 10; i++) { g.moveTo(x0 + i * s, b); g.lineTo(x0 + i * s, b - H); } g.stroke(); g.fillStyle = '#1f2220'; g.fillRect(x0 - 2, b, s * .7, 6 * u); g.fillRect(x0 + 10 * s - s * .7, b, s * .7, 6 * u); g.strokeStyle = 'rgba(255,240,206,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + s, b - H - 2); g.lineTo(x0 + 9 * s, b - H - 2); g.stroke(); }
    fall(g, w, h, sh * 1.1); grain(g, w, h, .08);
  }
};

/* ---------- Haldane: the forty-eighth floor of the tower itself ---------- */
SHOTS.board = {
  still(g, w, h) {
    const { port, sh, u } = stage(w, h), P = { ...PAL.day, lit: .35, sky: ['#7f9db4', '#aac0cb', '#d3dcda', '#ece7da'] }, hor = sh * .40, f = port ? sh * .9 : h * 1.0, cam = camera({ pos: [0, 75, 615], yaw: .16, pitch: 0, f, cx: w * .5, cy: hor });
    city(g, w, h, { cam, hor }, P, { noTower: 1, cseed: 22 });
    g.fillStyle = lg(g, 0, hor * .9, 0, sh * .75, [0, 'rgba(226,232,228,.0)'], [.25, 'rgba(226,232,228,.42)'], [1, 'rgba(200,210,208,.08)']); g.fillRect(0, 0, w, h);
    const y = sh * .66, bars = port ? [.02, .36, .70] : [.02, .2, .38, .56, .74, .92], c = '#3b4340'; // window wall
    g.fillStyle = c; bars.forEach(b => { g.fillRect(w * b, 0, 9 * u, y); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(w * b, 0, 1.4 * u, y); g.fillStyle = c; }); g.fillRect(0, 0, w, 16 * u); g.fillStyle = '#29302d'; g.fillRect(0, 0, w, 7 * u);
    g.fillStyle = lg(g, 0, y - 22 * u, 0, y, [0, '#6e7772'], [1, '#474e4a']); g.fillRect(0, y - 22 * u, w, 22 * u); for (let x = 0; x < w; x += 6 * u) { g.fillStyle = 'rgba(20,26,24,.35)'; g.fillRect(x, y - 16 * u, 2.4 * u, 11 * u); }
    g.fillStyle = lg(g, 0, y, 0, h, [0, '#5a625c'], [.4, '#353c38'], [1, '#141817']); g.fillRect(0, y, w, h - y);
    // table, long and polished
    const T = [[w * .5 - w * .13, y + 6 * u], [w * .5 + w * .13, y + 6 * u], [w * (port ? 1.12 : .98), sh * 1.06], [w * (port ? -.12 : .02), sh * 1.06]]; g.beginPath(); T.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = lg(g, 0, y, 0, sh * 1.06, [0, '#d8dfda'], [.18, '#a7aba2'], [.6, '#5b4a3c'], [1, '#2c231d']); g.fill();
    bars.forEach(b => { const x = w * b, k = (x - w * .5) / w; g.fillStyle = 'rgba(48,40,34,.35)'; g.beginPath(); g.moveTo(w * .5 + k * w * .26, y + 7 * u); g.lineTo(w * .5 + k * w * .28 + 3 * u, y + 7 * u); g.lineTo(w * .5 + k * w * .9 + 7 * u, sh * .9); g.lineTo(w * .5 + k * w * .9, sh * .9); g.fill(); });
    // chairs down each side, seen three-quarters from behind
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const t = i / 3, yy = y + 16 * u + (sh * .90 - y) * t * t * .92, k = .26 + 1.0 * t * t + .18 * t, x = w * .5 + s * (w * .16 + w * (port ? .30 : .30) * t * t + 8 * u), W = 46 * u * k, H = 60 * u * k, c = shade('#36423c', 1.15 - .3 * t);
      const X = q => x + q * W, Z = q => yy + q * H, side = lg(g, X(-.5), 0, X(.5), 0, [0, shade(c, s < 0 ? .72 : 1.4)], [1, shade(c, s < 0 ? 1.4 : .72)]), lw = Math.max(1.2, 3.2 * k * u); g.lineCap = 'round';
      g.strokeStyle = '#171c1a'; g.lineWidth = lw; g.beginPath(); g.moveTo(X(0), Z(.5)); g.lineTo(X(0), Z(.98)); g.moveTo(X(-.42), Z(1.1)); g.lineTo(X(0), Z(.98)); g.lineTo(X(.42), Z(1.1)); g.moveTo(X(0), Z(.98)); g.lineTo(X(.04), Z(1.14)); g.stroke();
      path(g, `M${X(-.46)} ${Z(.40)}Q${X(0)} ${Z(.30)} ${X(.46)} ${Z(.40)}L${X(.42)} ${Z(.56)}Q${X(0)} ${Z(.64)} ${X(-.42)} ${Z(.56)}Z`, shade(c, .6));                                 // seat
      g.strokeStyle = shade(c, 1.5); g.lineWidth = lw * .9; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(X(q * .40), Z(.02)); g.quadraticCurveTo(X(q * .68), Z(-.02), X(q * .62), Z(.18)); g.lineTo(X(q * .50), Z(.44)); g.stroke(); }                            // arms
      path(g, `M${X(-.30)} ${Z(.40)}L${X(-.42)} ${Z(-.42)}Q${X(-.42)} ${Z(-.62)} ${X(-.24)} ${Z(-.64)}Q${X(0)} ${Z(-.68)} ${X(.24)} ${Z(-.64)}Q${X(.42)} ${Z(-.62)} ${X(.42)} ${Z(-.42)}L${X(.30)} ${Z(.40)}Q${X(0)} ${Z(.48)} ${X(-.30)} ${Z(.40)}Z`, side);   // back
      g.strokeStyle = 'rgba(10,14,12,.38)'; g.lineWidth = 1; for (const q of [-.14, .14]) { g.beginPath(); g.moveTo(X(q * 1.15), Z(-.60)); g.lineTo(X(q * .8), Z(.40)); g.stroke(); }
      g.strokeStyle = 'rgba(232,242,236,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(-.36), Z(-.56)); g.quadraticCurveTo(X(0), Z(-.70), X(.36), Z(-.56)); g.stroke();
    }
    // one sheet of paper, very white, at our end
    { const x = w * .5, yy = sh * .90; path(g, `M${x - 40 * u} ${yy}L${x + 34 * u} ${yy - 5 * u}L${x + 48 * u} ${yy + 34 * u}L${x - 50 * u} ${yy + 40 * u}Z`, '#e8ebe8'); }
    fall(g, w, h, sh * 1.12); grain(g, w, h, .07);
  }
};

/* ---------- Duarte: City Hall annexe ---------- */
SHOTS.city = {
  still(g, w, h) {
    const { port, sh, u } = stage(w, h), y = sh * .80, X = port ? 0 : w * .44; g.fillStyle = lg(g, 0, 0, w, 0, [0, '#b9c4a9'], [.45, '#9fae95'], [1, '#75856f']); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(62,82,66,.62)'; g.fillRect(0, sh * .56, w, h); g.fillStyle = 'rgba(40,54,44,.8)'; g.fillRect(0, sh * .555, w, 4 * u);
    // tall sash window held open by files
    const wx = X + 20 * u, wy = sh * .06, ww = 142 * u, wh = sh * .56 - wy; g.fillStyle = '#5c5a4c'; g.fillRect(wx - 12 * u, wy - 12 * u, ww + 24 * u, wh + 24 * u); g.fillStyle = '#d8d6c3'; g.fillRect(wx - 9 * u, wy - 9 * u, ww + 18 * u, wh + 16 * u);
    g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); const P = PAL.day, f = wh * 2.6, cam = camera({ pos: [-1700, -700, 70], yaw: Math.atan2(1700, 700), pitch: 0, f, cx: wx + ww * .52, cy: wy + wh * .93 }); city(g, w, h, { cam, hor: wy + wh * .93 }, P, { cseed: 31, tlit: .3 }); g.restore();
    const sash = wy + wh * .42; g.fillStyle = '#d3d1bd'; g.fillRect(wx, wy, 6 * u, wh); g.fillRect(wx + ww - 6 * u, wy, 6 * u, wh); g.fillRect(wx + ww / 2 - 2 * u, wy, 4 * u, wh * .86); g.fillRect(wx, sash, ww, 8 * u); g.fillRect(wx, wy + wh * .83, ww, 9 * u); g.fillStyle = 'rgba(70,76,62,.5)'; g.fillRect(wx, wy + wh * .83 + 8 * u, ww, 3 * u); g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(wx + 8 * u, wy); g.lineTo(wx + 54 * u, wy); g.lineTo(wx + 8 * u, sash); g.fill();
    { let yy = wy + wh; ['#c9a86a', '#a9b3a0', '#d9c79b', '#b98d56'].forEach((c, i) => { const hh = wh * .032; yy -= hh; g.fillStyle = c; g.fillRect(wx + (32 + 5 * (i % 2)) * u, yy, 62 * u, hh - 1); g.fillStyle = 'rgba(40,34,20,.35)'; g.fillRect(wx + (32 + 5 * (i % 2)) * u, yy + hh - 2.4, 62 * u, 1.6); }); }
    // map with pins, framed code page
    const mx = X + (port ? 186 : 250) * u, my = sh * .075, mw = (port ? 208 : 300) * u, mh = sh * .30; g.fillStyle = 'rgba(30,40,30,.28)'; g.fillRect(mx + 5 * u, my + 6 * u, mw, mh); g.fillStyle = '#e4e6d8'; g.fillRect(mx, my, mw, mh); g.save(); g.beginPath(); g.rect(mx + 5 * u, my + 5 * u, mw - 10 * u, mh - 10 * u); g.clip(); g.fillStyle = '#a9c3c6'; path(g, `M${mx + mw * .5} ${my}C${mx + mw * .62} ${my + mh * .3} ${mx + mw * .72} ${my + mh * .34} ${mx + mw} ${my + mh * .58}V${my}Z`, '#a9c3c6'); g.strokeStyle = 'rgba(80,86,74,.55)'; g.lineWidth = .9 * u; g.beginPath(); for (let i = -4; i < 18; i++) { g.moveTo(mx + i * 17 * u, my + mh); g.lineTo(mx + i * 17 * u + 46 * u, my); } for (let i = 0; i < 14; i++) { g.moveTo(mx, my + i * 17 * u); g.lineTo(mx + mw * (.52 + .035 * i), my + i * 17 * u + 9 * u); } g.stroke(); g.restore();
    { const r = rng(8); for (let i = 0; i < 17; i++) { const x = mx + mw * (.1 + .62 * r()), yy = my + mh * (.28 + .64 * r()); g.fillStyle = 'rgba(30,36,28,.35)'; g.fillRect(x, yy, 4 * u, 1.6 * u); g.fillStyle = ['#c7452e', '#3e5f8e', '#d9c04a'][i % 3]; g.beginPath(); g.arc(x, yy - 2 * u, 2.6 * u, 0, 7); g.fill(); } g.strokeStyle = '#c7452e'; g.lineWidth = 1.8 * u; g.beginPath(); g.arc(mx + mw * .42, my + mh * .56, 25 * u, 0, 7); g.stroke(); }
    { const fx = port ? mx + mw * .60 : mx + mw + 46 * u, fy = port ? my + mh + 24 * u : my + 4 * u, fw = 62 * u, fh = 80 * u; g.fillStyle = '#2f342c'; g.fillRect(fx, fy, fw, fh); g.fillStyle = '#eceade'; g.fillRect(fx + 5 * u, fy + 5 * u, fw - 10 * u, fh - 10 * u); g.fillStyle = 'rgba(60,64,58,.75)'; for (let i = 0; i < 10; i++) g.fillRect(fx + 11 * u, fy + (13 + i * 6) * u, (i % 4 === 3 ? 22 : 38) * u, 1.6 * u); }
    // fan on a cabinet
    { const cx = X + (port ? 226 : 300) * u, top = sh * .585, fy = top - 47 * u; g.fillStyle = '#66766a'; g.fillRect(cx - 46 * u, top, 96 * u, y - top + 40); g.fillStyle = '#7f9083'; g.fillRect(cx - 46 * u, top, 96 * u, 5 * u); g.fillStyle = '#54635a'; g.fillRect(cx - 40 * u, top + 14 * u, 84 * u, 40 * u); g.fillStyle = '#d8dccb'; g.fillRect(cx - 12 * u, top + 26 * u, 28 * u, 10 * u); path(g, `M${cx - 18 * u} ${top}h36${u > 1 ? '' : ''}l-8 -9h-20z`, '#33403a'); g.fillStyle = '#33403a'; g.fillRect(cx - 3 * u, fy + 20 * u, 6 * u, 26 * u); this.fan = [cx, fy, 32 * u]; }
    // desk, heaped
    g.fillStyle = lg(g, 0, y, 0, h, [0, '#5d5442'], [.12, '#37332a'], [1, '#141512']); g.fillRect(0, y, w, h - y); g.fillStyle = 'rgba(240,238,210,.45)'; g.fillRect(0, y, w, 1.5);
    const pile = (x, n, wd, sd) => { const r = rng(sd); let yy = y; for (let i = 0; i < n; i++) { const hh = (3 + r() * 6) * u, dx = (r() - .5) * 11 * u; yy -= hh; g.fillStyle = mix(['#d6bd86', '#e3e4da', '#a9b7a6', '#c49b5c', '#dfd9c4'][Math.floor(r() * 5)], '#4a4a3c', .12 + .2 * (i % 2)); g.fillRect(x + dx, yy, wd, hh - .8); g.fillStyle = 'rgba(255,255,240,.35)'; g.fillRect(x + dx, yy, wd, 1); } }; pile(X + 6 * u, 15, 92 * u, 3); pile(X + (port ? 306 : 420) * u, 21, 96 * u, 7); pile(X + 108 * u, 7, 84 * u, 5);
    fall(g, w, h, sh * 1.1); grain(g, w, h, .08);
  },
  live(g, w, h, t) { const [x, y, R] = this.fan; g.save(); g.translate(x, y); g.fillStyle = 'rgba(40,52,46,.35)'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.save(); g.rotate(t * 9); g.fillStyle = 'rgba(206,214,200,.75)'; for (let i = 0; i < 3; i++) { g.rotate(2 * Math.PI / 3); g.beginPath(); g.ellipse(R * .45, 0, R * .4, R * .2, .4, 0, 7); g.fill(); } g.restore(); g.strokeStyle = 'rgba(30,40,34,.8)'; g.lineWidth = 1.1; for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(0, 0, R * i / 4, 0, 7); g.stroke(); } for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(R * Math.cos(a), R * Math.sin(a)); g.stroke(); } g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.fillStyle = '#33403a'; g.beginPath(); g.arc(0, 0, R * .16, 0, 7); g.fill(); g.restore(); }
};

/* ---------- the open wall on thirty: four bolts ---------- */
SHOTS.joint = {
  still(g, w, h) {
    const { port, sh } = stage(w, h), u = port ? sh / 600 : h / 640, cx = w * (port ? .5 : .73), cy = port ? sh * .47 : h * .46;
    g.fillStyle = '#6a6c62'; g.fillRect(0, 0, w, h); g.fillStyle = lg(g, 0, 0, w, h * .7, [0, '#a5a89c'], [1, '#4d5049']); g.fillRect(0, 0, w, h);
    // hole cut in the wallboard, plywood box
    g.save(); g.translate(cx, cy); g.scale(u, u); const O = 'M-212 -262L206 -270L214 262L-206 270Z';
    path(g, 'M-226 -276L220 -284L228 276L-220 284Z', '#d9d8cc'); path(g, O, '#17191a'); g.save(); g.clip(new Path2D(O));
    path(g, 'M-212 -262L206 -270L120 -190L-130 -186Z', '#6b5437'); path(g, 'M-212 -262L-130 -186L-126 190L-206 270Z', '#8a6d47'); path(g, 'M206 -270L214 262L126 186L120 -190Z', '#3f3223'); path(g, 'M-130 -186L120 -190L126 186L-126 190Z', '#22262a');
    for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(40,26,12,.22)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-206 + i * 6, -250 + i * 6); g.bezierCurveTo(-204 + i * 6, -80, -198 + i * 7, 90, -200 + i * 6, 262 - i * 6); g.stroke(); }
    // the back of the outer wall
    g.fillStyle = '#2f3539'; for (let i = 0; i < 5; i++) g.fillRect(-124 + i * 52, -186, 3, 374);
    // brace: a wide flange, flange towards us, red lead
    g.rotate(-.946); // 54.2 degrees: the true slope of the bracing
    const L = 470, red = ['#d2553a', '#b13f28', '#7b2a1c'];
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-L, -58 + 18, 2 * L, 132);
    g.fillStyle = '#5a1f16'; g.fillRect(-L, 52, 2 * L, 22); g.fillStyle = lg(g, 0, -62, 0, 60, [0, red[0]], [.55, red[1]], [1, red[2]]); g.fillRect(-L, -62, 2 * L, 116); g.fillStyle = 'rgba(255,196,170,.65)'; g.fillRect(-L, -62, 2 * L, 2.4); g.fillStyle = 'rgba(40,10,6,.55)'; g.fillRect(-L, 51, 2 * L, 3);
    { const r = rng(6); for (let i = 0; i < 260; i++) { g.fillStyle = r() < .5 ? 'rgba(255,190,160,.10)' : 'rgba(60,14,8,.12)'; g.fillRect(-L + r() * 2 * L, -60 + r() * 112, 4 + r() * 30, 1.2); } for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(92,54,34,.5)'; const x = -L + r() * 2 * L, y = -58 + r() * 106; g.beginPath(); g.ellipse(x, y, 2 + r() * 5, 1 + r() * 2.4, r(), 0, 7); g.fill(); } }
    // where the two pieces meet
    g.fillStyle = '#250b07'; g.fillRect(-1.4, -62, 2.8, 116);
    // splice plate and the four bolts
    g.fillStyle = 'rgba(30,6,4,.55)'; g.fillRect(-112, -27, 232, 62); g.fillStyle = lg(g, 0, -34, 0, 26, [0, '#c95038'], [1, '#93331f']); g.fillRect(-116, -34, 232, 60); g.fillStyle = 'rgba(255,206,182,.75)'; g.fillRect(-116, -34, 232, 2); g.fillRect(-116, -34, 2, 60); g.fillStyle = 'rgba(40,10,6,.5)'; g.fillRect(-116, 24, 232, 2.4);
    for (const x of [-86, -40, 40, 86]) { const y = -4; g.fillStyle = 'rgba(30,6,4,.6)'; g.beginPath(); g.arc(x + 5, y + 6, 19, 0, 7); g.fill(); g.fillStyle = '#7d7f7c'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.fillStyle = '#a9aca8'; g.beginPath(); g.arc(x - .8, y - 1, 16.4, 0, 7); g.fill(); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + x * .7; g.lineTo(x + 13.5 * Math.cos(a), y + 13.5 * Math.sin(a)); } g.closePath(); g.fillStyle = lg(g, x - 12, y - 14, x + 12, y + 14, [0, '#eef0ec'], [.4, '#a2a6a3'], [1, '#4d504f']); g.fill(); g.strokeStyle = 'rgba(20,22,22,.6)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(40,44,44,.35)'; g.beginPath(); g.arc(x, y, 7.6, 0, 7); g.fill(); g.strokeStyle = 'rgba(240,226,120,.9)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + 8, y - 24); g.lineTo(x + 12, y - 19); g.lineTo(x + 20, y - 31); g.stroke(); }
    // the inspector's crayon and the erector's mark
    g.save(); g.fillStyle = 'rgba(244,236,214,.85)'; g.font = '700 26px "Architects Daughter",cursive'; g.fillText('3 – 30  N', 160, 6); g.fillText('E.O.  11-11', -300, 8); g.restore();
    g.restore(); g.restore();
    // work lamp: from the upper right
    g.fillStyle = rg(g, cx + 60 * u, cy - 120 * u, 10, Math.max(w, sh) * .82, [0, 'rgba(255,252,232,.34)'], [.3, 'rgba(255,248,220,.06)'], [.62, 'rgba(12,14,14,.42)'], [1, 'rgba(8,9,9,.88)']); g.fillRect(0, 0, w, h);
    fall(g, w, h, sh); grain(g, w, h, .1);
  }
};

/* ---------- the street at 2.40 am ---------- */
SHOTS.street = {
  still(g, w, h, S) {
    const { port, sh } = stage(w, h), P = PAL.night, f = port ? sh * .70 : h * .66, pitch = .56, cam = camera({ pos: [-430, -480, 5.5], yaw: Math.atan2(430, 480) + (port ? .02 : -.02), pitch, f, cx: w * (port ? .52 : .71), cy: port ? sh * .47 : h * .47 }); const hz = cam([-430 + 1e5 * .66, -480 + 1e5 * .75, 5.5])[1];
    g.fillStyle = lg(g, 0, 0, 0, hz, [0, '#0e1019'], [.6, '#1c2032'], [1, '#383a55']); g.fillRect(0, 0, w, h); { const r = rng(15); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(214,222,240,${.15 + .4 * r()})`; g.fillRect(r() * w, r() * hz * .7, 1.2, 1.2); } }
    // background blocks
    const d2 = b => (b.x + 430) ** 2 + (b.y + 480) ** 2; for (const b of BLD.filter(b => b.x + b.y > 60 && b.x > -500 && b.y > -560).sort((a, b) => d2(b) - d2(a)).slice(-190)) { const q = cam([b.x + b.w / 2, b.y + b.d / 2, 0]); if (q[2] < 300) continue; const fo = Math.min(.8, q[2] / 3600); box(g, cam, b.x, b.y, 0, b.x + b.w, b.y + b.d, b.h, { w: mix('#23253a', '#34364e', fo), s: mix('#161827', '#2b2d44', fo) }); const r = rng(b.s); for (let z = 14; z < b.h - 8; z += 14) for (let i = 0; i < 5; i++) if (r() < .12) { const a = cam([b.x + (i + .2) * b.w / 5, b.y, z]), c = cam([b.x + (i + .7) * b.w / 5, b.y, z + 6]); g.fillStyle = `rgba(207,227,210,${.25 + .4 * r()})`; g.fillRect(a[0], c[1], Math.max(1, c[0] - a[0]), Math.max(1, a[1] - c[1])); } }
    // plaza, wet
    poly(g, cam, [[-427, -480, 0], [2600, -480, 0], [2600, 2600, 0], [-480, 2600, 0], [-480, -427, 0]], '#1a1d2a');
    { const q = cam([0, 0, 0]); g.fillStyle = rg(g, q[0], q[1], 5, sh * .5, [0, 'rgba(196,232,208,.5)'], [.5, 'rgba(150,190,180,.12)'], [1, 'rgba(196,232,208,0)']); g.fillRect(0, 0, w, h); }
    this.info = tower(g, cam, { ...P.T, legW: '#8f93ab', legS: '#50536b', coreW: '#a9c6b4', coreS: '#6f8a7e', soffit: '#2c3044' }, .05, 3); hall(g, cam, P.T);
    // street front, lamp, the man looking up
    { const m = cam([-346, -372, 0]), s = f / m[2], H = 6 * s * 1.05; this.man = [m[0], m[1], H]; const X = m[0], Y = m[1]; g.fillStyle = 'rgba(190,226,204,.18)'; g.beginPath(); g.ellipse(X + H * .1, Y, H * .5, H * .05, 0, 0, 7); g.fill();
      path(g, `M${X - H * .10} ${Y}L${X - H * .085} ${Y - H * .42}C${X - H * .17} ${Y - H * .55} ${X - H * .15} ${Y - H * .80} ${X - H * .05} ${Y - H * .845}L${X + H * .055} ${Y - H * .845}C${X + H * .15} ${Y - H * .80} ${X + H * .16} ${Y - H * .56} ${X + H * .10} ${Y - H * .38}L${X + H * .10} ${Y}H${X + H * .02}L${X} ${Y - H * .36}L${X - H * .02} ${Y}Z`, '#0a0b12'); g.save(); g.translate(X - H * .015, Y - H * .915); g.rotate(-.45); g.fillStyle = '#0a0b12'; g.beginPath(); g.ellipse(0, 0, H * .062, H * .078, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = 'rgba(206,232,214,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X + H * .06, Y - H * .84); g.quadraticCurveTo(X + H * .15, Y - H * .76, X + H * .13, Y - H * .5); g.stroke(); }
    fall(g, w, h, sh, '9,10,16'); grain(g, w, h, .08); this.f = f;
  },
  live(g, w, h, t, S) {
    const p = this.info.at('w', .42, litFloor(S)), n = Math.sin(t * 37) + Math.sin(t * 61) + 1.3 * Math.sin(t * 1.3); if (n < .1) return; const R = this.f * .075; g.fillStyle = rg(g, p[0], p[1], 0, R, [0, 'rgba(250,253,255,1)'], [.12, 'rgba(196,222,255,.95)'], [.4, 'rgba(120,160,255,.3)'], [1, 'rgba(90,130,255,0)']); g.fillRect(p[0] - R, p[1] - R, 2 * R, 2 * R);
  }
};
