/* The six customers: how they look, and how their hair grows. Voices and manners are in people.js. */
import { TAU, clamp, mix, rnd, rgb, mixc, curve, blob, oval, line, lin, rad, inside, flick, fur, grain, cached, seeded } from './draw.js';
import { eye, brow, mouth, INK } from './face.js';

const jitter = (c, v) => { const d = rnd(-v, v), e = rnd(-v, v) * 0.35; return [c[0] + d + e, c[1] + d, c[2] + d - e]; };
/** Colour along a lock through several stops, with luck per lock. */
function strand(stops, vary) {
  const s = stops.map((h) => (Array.isArray(h) ? h : rgb(h))), j = rnd(-vary, vary), w = rnd(-vary, vary) * 0.3, lag = rnd(-0.12, 0.12);
  return (t) => {
    const f = clamp(t + lag * t, 0, 1) * (s.length - 1), i = Math.min(s.length - 2, f | 0), c = mixc(s[i], s[i + 1], f - i);
    return [c[0] + j + w, c[1] + j * 0.9, c[2] + j * 0.8 - w];
  };
}

const DENS = 2.2;
/** The way hair falls from the crown: leaves upwards and outwards, turns over, hangs. u: -1 left .. 1 right. */
const falls = (u, up = 1.2, out = 0.4) => (u >= 0
  ? { from: -1.57 + u * up, ang: 1.57 - u * out }
  : { from: -1.57 + u * up, ang: -4.71 - u * out });

/* ---------------- the lion cub: proud ---------------- */
const lion = {
  id: 'lion', seed: 101, dark: [0.62, 0.5, 0.6], radius: 82, seat: [0, 0], neck: 60, maxLen: 270, voice: 'lion',
  eyes: [[-35, -10, 15], [35, -10, 15]], nose: [0, 22, 24],
  cape: { main: '#f6e2b4', dark: '#dcb877', pattern: 'spots', ink: '#2f8f86', w: 1 },
  fur: { main: '#e6a03a', dark: '#c27a22', paw: '#f3c876' },
  hair(add) {
    const mane = ['#6a2912', '#a04418', '#d67620', '#f2a93f'];
    const back = ['#4a1b0f', '#803214', '#bd5b1b', '#e4902c'];
    for (let i = 0; i < 290; i++) {
      const a = i / 290 * TAU * 7.03, f = i % 2 ? mix(0.35, 1.02, rnd()) : 1 - rnd() * 0.3, ca = Math.cos(a), sa = Math.sin(a);
      add('back', { x: ca * 80 * f, y: sa * 70 * f - 4, ang: a + rnd(-0.16, 0.16), bend: ca * 0.22, len: rnd(92, 128) * (1 + 0.1 * sa), lock: 11, wid: 1.15, stiff: 0.09, grav: 0.8, shade: rnd(0.62, 0.86), shine: 0.35, wob: 0.35, colour: strand(back, 14) });
    }
    const ring = [];
    for (let i = 0; i < 300; i++) ring.push([i, rnd()]);
    ring.sort((p, q) => q[1] - p[1]);
    for (const [i, o] of ring) {
      const a = i / 300 * TAU, ca = Math.cos(a), sa = Math.sin(a), f = 0.95 + o * 0.17;
      const low = Math.max(0, sa), side = ca * Math.max(0, -sa);
      add('front', { x: ca * 80 * f, y: sa * 71 * f - 2, ang: a + rnd(-0.18, 0.18) + side * 0.15, bend: ca * 0.4, len: rnd(58, 90) * (1 + low * 0.12), lock: 9.5, wid: 1.1, stiff: 0.105, grav: 0.8, shade: rnd(0.86, 1.06), shine: 0.45, wob: 0.4, colour: strand(mane, 16) });
    }
    for (let i = 0; i < 46; i++) { // forelock, tossed to one side
      const u = rnd(-1, 1);
      add('front', { x: u * 24, y: -66 + Math.abs(u) * 5 + rnd(-6, 3), ang: 0.15 + u * 0.55 + rnd(-0.15, 0.15), bend: 0.85, len: rnd(38, 60), lock: 8, wid: 1.1, stiff: 0.12, grav: 0.8, shade: rnd(0.95, 1.1), shine: 0.55, wob: 0.3, colour: strand(mane, 16) });
    }
  },
  build() {
    const r = seeded(3);
    const ear = cached(-34, -36, 34, 30, DENS, (c) => {
      blob(c, [-24, 20, -27, -10, -14, -28, 6, -30, 24, -14, 25, 18], lin(c, -20, -30, 20, 20, '#f2b851', '#cf8428'));
      blob(c, [-13, 20, -16, -6, -6, -18, 6, -18, 14, -6, 14, 20], lin(c, 0, -18, 0, 20, '#8f3f2c', '#c56b45'));
      fur(c, 22, () => [r(-14, 14), 20, -1.57 + r(-0.5, 0.5), r(12, 24)], 2, ['#f7cf82', '#eeb455'], r);
      grain(c, -34, -36, 68, 66, 0.1);
    });
    const face = [0, -76, 42, -71, 74, -44, 86, 0, 79, 34, 54, 60, 0, 72, -54, 60, -79, 34, -86, 0, -74, -44, -42, -71];
    const skull = cached(-100, -92, 100, 92, DENS, (c) => {
      blob(c, face, lin(c, -60, -70, 60, 80, '#f6bf54', '#e9a138', '#cf8128'));
      inside(c, () => curve(c, face), () => {
        blob(c, [92, -60, 66, -14, 62, 26, 34, 60, -10, 76, 40, 100, 110, 60], 'rgba(160,78,26,.30)');
        blob(c, [-90, -30, -60, -66, -14, -78, -20, -60, -58, -34, -74, 6], 'rgba(255,230,150,.40)');
        // the long flat bridge of a lion's nose
        blob(c, [-12, -40, 0, -46, 12, -40, 15, -14, 23, 12, 0, 20, -23, 12, -15, -14], lin(c, -14, -40, 16, 14, '#ffd987', '#efb450'));
        blob(c, [12, -40, 15, -14, 23, 12, 30, 14, 21, -14, 17, -38], 'rgba(170,86,28,.30)');
        for (const [x, y, w, h, a] of [[-20, -56, 4, 8, 0.45], [-7, -61, 4, 9, 0.1], [7, -61, 4, 9, -0.1], [20, -56, 4, 8, -0.45]]) oval(c, x, y, w, h, a, 'rgba(150,70,22,.55)');
        for (const s of [-1, 1]) oval(c, s * 37, 13, 20, 8, s * 0.12, 'rgba(255,226,150,.45)');
        fur(c, 110, () => { const a = r(0.1, 3.04), q = r(0.86, 1); return [Math.cos(a) * 84 * q, Math.sin(a) * 70 * q, a + r(-0.3, 0.3) - 3.14, r(8, 17)]; }, 1.6, ['rgba(255,226,150,.6)', 'rgba(170,86,26,.42)'], r);
      });
      grain(c, -100, -92, 200, 184, 0.14);
    });
    const muzzle = cached(-60, -8, 60, 78, DENS, (c) => {
      blob(c, [0, 30, -18, 20, -42, 25, -52, 41, -36, 57, -12, 56, 0, 51, 12, 56, 36, 57, 52, 41, 42, 25, 18, 20], lin(c, -20, 14, 22, 62, '#fff1d2', '#efcf98'));
      blob(c, [50, 38, 30, 50, 6, 50, 14, 57, 38, 57, 52, 44], 'rgba(178,104,54,.26)');
      for (const s of [-1, 1]) for (const [x, y] of [[27, 36], [36, 40], [28, 46]]) oval(c, s * x, y, 1.8, 1.8, 0, '#a05a33');
      grain(c, -60, -8, 120, 86, 0.12);
    });
    const nose = cached(-34, 2, 34, 40, DENS, (c) => {
      const n = [-24, 14, -12, 8, 0, 11, 12, 8, 24, 14, 21, 24, 8, 32, 0, 35, -8, 32, -21, 24];
      blob(c, n, lin(c, -10, 8, 10, 36, '#b35a48', '#7a2f30', '#5a2028'));
      inside(c, () => curve(c, n), () => { for (const s of [-1, 1]) flick(c, s * 9, 28, s * 20, 20, s * 0.5, 3, '#3a1420'); oval(c, -9, 13.5, 9, 3.2, -0.12, 'rgba(255,222,205,.72)'); });
      grain(c, -34, 2, 68, 38, 0.1);
    });
    return { ear, skull, muzzle, nose };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    for (const s of [-1, 1]) { c.save(); c.translate(s * 60 - tx * 5, -58 - ny * 3); c.rotate(s * 0.42 + (s < 0 ? p.earL : p.earR) * s); c.scale(s, 1); a.ear(c); c.restore(); }
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    for (const s of [-1, 1]) oval(c, s * 57 + tx * 7, 21 + ny * 5, 14 + p.puff * 7, 9 + p.puff * 6, 0, `rgba(214,78,46,${0.18 + 0.34 * p.blush})`);
    const e = { rx: 15.5, ry: 15.5, white: '#fdf3dd', iris: '#8a4a16', irisLight: '#dd9a2c', rim: '#42200f', irisR: 11.5, pupil: 0.56, lid: '#e8a540', lidDark: '#c97f2a', rest: 0.26, tilt: 0.1, line: '#5a2a1c', lineW: 3.6 };
    for (const s of [-1, 1]) eye(c, s * 35 + tx * 9, -9 + ny * 7, e, p, s);
    for (const s of [-1, 1]) brow(c, s * 37 + tx * 9, -33 + ny * 7, 13, s, p, '#7d3416', 6);
    c.save(); c.translate(tx * 14, ny * 10);
    const drop = p.open * 24, w = 18 * (1 - 0.35 * p.round), cup = p.smile * 8;
    blob(c, [-24, 53 + drop * 0.7, 0, 68 + drop, 24, 53 + drop * 0.7, 18, 44, -18, 44], '#f0d5a2');
    if (p.open > 0.04) {
      const jaw = () => { c.beginPath(); c.moveTo(-w, 47); c.quadraticCurveTo(0, 57, w, 47); c.bezierCurveTo(w, 52 + drop, w * 0.6, 58 + drop, 0, 58 + drop); c.bezierCurveTo(-w * 0.6, 58 + drop, -w, 52 + drop, -w, 47); };
      jaw(); c.fillStyle = '#5e1a2a'; c.fill();
      inside(c, jaw, () => oval(c, 0, 60 + drop, w * 0.75, 3 + drop * 0.45, 0, '#e2706b'));
    }
    a.muzzle(c);
    // one tooth that never quite fits
    c.beginPath(); c.moveTo(14, 53); c.lineTo(21, 52.5); c.lineTo(18, 61.5); c.closePath(); c.fillStyle = '#fffdf4'; c.fill(); c.strokeStyle = '#8a4a3a'; c.lineWidth = 1.2; c.stroke();
    line(c, [-37 - cup * 0.5, 47 - cup, -20, 56, 0, 47, 20, 56, 37 + cup * 0.5, 46 - cup * 1.25], '#65282a', 3);
    line(c, [0, 33, 0, 47], '#65282a', 2.8);
    a.nose(c);
    for (const s of [-1, 1]) for (const [y, d] of [[36, -6], [42, 2], [48, 9]]) flick(c, s * 40, y, s * 88, y + d, 0.08 * s, 0.9, 'rgba(255,248,225,.85)');
    c.restore();
  },
};

/* ---------------- the highland calf: cannot see a thing ---------------- */
const calf = {
  id: 'calf', seed: 102, dark: [0.6, 0.5, 0.62], radius: 76, seat: [0, 0], neck: 66, maxLen: 270, voice: 'calf',
  eyes: [[-32, -12, 16], [32, -12, 16]], nose: [0, 48, 34], hidesEyes: true,
  cape: { main: '#3f6fb5', dark: '#294b87', pattern: 'stripes', ink: '#f4ecd6', w: 1, y: 14 },
  fur: { main: '#b9562a', dark: '#8d3c1e', paw: '#4b2f33' },
  hair(add) {
    const top = ['#7d2f15', '#b9501f', '#dc7a35', '#f2aa62'], under = ['#5c2010', '#8f3b18', '#b85c26', '#d98744'];
    const o = (x) => ({ lock: 10, wid: 1.15, stiff: 0.07, grav: 1, shine: 0.45, wob: 0.55, curl: 0.12, curlR: 8, curlF: 0.09, ...x });
    for (let i = 0; i < 250; i++) {
      const u = rnd(-1, 1);
      add('back', o({ x: u * 62, y: -66 + u * u * 50 + rnd(-6, 16), ...falls(u, 1.3, 0.75), over: 0.42, len: rnd(112, 156), shade: rnd(0.6, 0.84), colour: strand(under, 14) }));
    }
    for (let i = 0; i < 100; i++) { // cheeks
      const s = i % 2 ? 1 : -1, v = rnd();
      add('front', o({ x: s * mix(64, 50, v) + rnd(-4, 4), y: mix(-34, 24, v), ang: 1.57 - s * rnd(0.2, 0.7), bend: s * 0.35, len: rnd(40, 68), shade: rnd(0.78, 0.98), colour: strand(top, 14) }));
    }
    const f = [];
    for (let i = 0; i < 300; i++) f.push(rnd());
    f.sort((a, b) => b - a); // lower roots first, the crown last and on top
    for (const v of f) {
      const u = rnd(-1, 1), crown = v < 0.42;
      add('front', o({ x: u * mix(30, 60, v), y: -76 + v * 30 + u * u * 16, ...(crown ? falls(u + rnd(-0.12, 0.12), 0.95, 0.3) : { ang: 1.57 - u * 0.5 + rnd(-0.16, 0.16), bend: u * 0.4 }), over: 0.36,
        len: (crown ? rnd(100, 128) : rnd(62, 88)) * (1 + 0.1 * Math.sin(u * 17)) * mix(0.9, 1.06, Math.abs(u)), shade: rnd(0.88, 1.08), shine: 0.5, colour: strand(top, 16) }));
    }
  },
  build() {
    const r = seeded(11);
    const ear = cached(-8, -26, 76, 34, DENS, (c) => {
      const e = [0, -6, 24, -20, 52, -18, 70, 2, 52, 18, 22, 20, 0, 10];
      blob(c, e, lin(c, 0, -20, 20, 24, '#cb6a35', '#93401d'));
      blob(c, [10, -2, 28, -10, 50, -8, 60, 3, 46, 11, 24, 12], lin(c, 10, -8, 50, 12, '#e7a58e', '#c4705f'));
      fur(c, 40, () => [r(6, 62), r(10, 20), 1.4 + r(-0.4, 0.4), r(10, 20)], 2.2, ['#b9562a', '#dd8443', '#8f3f1c'], r);
      fur(c, 14, () => [r(8, 24), r(-6, 8), 0.2 + r(-0.3, 0.3), r(16, 28)], 1.8, ['#e59455', '#c96a34'], r);
      grain(c, -8, -26, 84, 60, 0.12);
    });
    const horn = cached(-10, -60, 60, 14, DENS, (c) => {
      const h = [-6, 8, 8, -6, 26, -14, 38, -28, 42, -50, 52, -34, 46, -10, 28, 6, 8, 12];
      blob(c, h, lin(c, 0, 10, 46, -50, '#d9b987', '#fbeecd', '#7d5a48'));
      inside(c, () => curve(c, h), () => { for (let i = 0; i < 5; i++) line(c, [2 + i * 7, 14 - i * 5, 9 + i * 7, -10 - i * 5], 'rgba(120,80,50,.28)', 2); });
      grain(c, -10, -60, 70, 74, 0.12);
    });
    const face = [0, -72, 40, -68, 64, -44, 64, -8, 54, 20, 58, 46, 42, 74, 0, 86, -42, 74, -58, 46, -54, 20, -64, -8, -64, -44, -40, -68];
    const skull = cached(-84, -88, 84, 96, DENS, (c) => {
      blob(c, face, lin(c, -50, -70, 50, 60, '#d27039', '#b9552a', '#93401f'));
      inside(c, () => curve(c, face), () => {
        blob(c, [70, -60, 50, -20, 44, 20, 60, 30, 90, 0], 'rgba(96,32,20,.32)');
        for (const s of [-1, 1]) oval(c, s * 32, -8, 23, 25, s * 0.1, 'rgba(236,158,98,.55)');
        fur(c, 90, () => [r(-60, 60), r(-70, 14), 1.57 + r(-0.3, 0.3), r(8, 16)], 1.5, ['rgba(240,164,100,.45)', 'rgba(110,40,20,.35)'], r);
      });
      grain(c, -84, -88, 168, 184, 0.13);
    });
    const muzzle = cached(-76, 8, 76, 96, DENS, (c) => {
      const m = [0, 16, 34, 18, 60, 34, 63, 56, 44, 78, 0, 90, -44, 78, -63, 56, -60, 34, -34, 18];
      blob(c, m, lin(c, -34, 18, 34, 84, '#ffdcc8', '#f0b09c', '#cf7f76'));
      inside(c, () => curve(c, m), () => {
        oval(c, -26, 32, 22, 8, -0.2, 'rgba(255,246,236,.55)');
        for (const s of [-1, 1]) { c.save(); c.translate(s * 25, 44); c.scale(s, 1); blob(c, [-9, 4, -5, -5, 5, -8, 11, -1, 6, 5, -2, 6], '#8a3b46'); blob(c, [-5, 4, -1, -3, 6, -4, 7, 1, 2, 4], '#4d1a2a'); c.restore(); }
        for (let i = 0; i < 26; i++) oval(c, r(-46, 46), r(56, 76), 1, 1, 0, 'rgba(160,74,70,.4)');
      });
      grain(c, -76, 8, 152, 88, 0.12);
    });
    return { ear, horn, skull, muzzle };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * 56 - tx * 4, -34 - ny * 2); c.scale(s, 1); c.rotate(0.22 - (s < 0 ? p.earL : p.earR) * 0.9); a.ear(c); c.restore();
      c.save(); c.translate(s * 40 - tx * 2, -62 - ny * 2); c.scale(s, 1); a.horn(c); c.restore();
    }
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    const e = { rx: 16.5, ry: 18, white: '#fdf1e2', iris: '#3b1f24', irisLight: '#7d4436', rim: '#2a141b', irisR: 15, pupil: 0.62, lid: '#c4622f', lidDark: '#a04a22', rest: 0.02, tilt: 0.07, line: '#4a1d18', lineW: 3.4, lash: 3 };
    for (const s of [-1, 1]) eye(c, s * 32 + tx * 8, -11 + ny * 6, e, p, s);
    for (const s of [-1, 1]) brow(c, s * 33 + tx * 8, -37 + ny * 6, 10, s, { ...p, worry: p.worry + 0.4 }, '#8a3a1a', 5);
    c.save(); c.translate(tx * 12, ny * 9);
    const chin = p.open * 20;
    if (chin > 0.5) blob(c, [-34, 62, 0, 74 + chin, 34, 62, 26, 50, -26, 50], '#c77f74');
    if (chin > 0.5) { const j = [-24, 66, 0, 74, 24, 66, 18, 74 + chin * 0.7, 0, 78 + chin, -18, 74 + chin * 0.7]; blob(c, j, '#5e1a2a'); inside(c, () => curve(c, j), () => oval(c, 0, 80 + chin * 0.9, 15, chin * 0.6, 0, '#e2706b')); }
    a.muzzle(c);
    const cup = p.smile * 13;
    line(c, [-34 - p.smile * 5, 63 - cup, -17, 70 - cup * 0.05, 0, 72, 17, 70 - cup * 0.05, 34 + p.smile * 5, 63 - cup], '#8a3b46', 3);
    for (const s of [-1, 1]) oval(c, s * 47, 58, 9 + p.puff * 7, 6 + p.puff * 6, 0, `rgba(226,70,80,${0.14 + 0.36 * p.blush})`);
    c.restore();
  },
};

/* ---------------- the alpaca: hums ---------------- */
const alpaca = {
  id: 'alpaca', seed: 103, dark: [0.76, 0.62, 0.62], radius: 62, seat: [0, -12], neck: 100, maxLen: 210, voice: 'alpaca',
  eyes: [[-34, -8, 13], [34, -8, 13]], nose: [0, 32, 20],
  cape: { main: '#e2574c', dark: '#ab3540', pattern: 'checks', ink: '#ffe3b8', w: 0.94, y: 34 },
  fur: { main: '#f0dcc0', dark: '#c9a585', paw: '#6f4a48' },
  hair(add) {
    const wool = ['#b88a72', '#e2c3a4', '#fbe8cd', '#fffaf0'], under = ['#8f6557', '#bf977c', '#e3c7a9', '#f6e5cd'];
    const o = (extra) => ({ lock: 9, wid: 1.0, stiff: 0.13, grav: 0.3, shine: 0.2, wob: 0.3, curl: 0.9, curlR: 4.6, curlF: 0.62, ...extra });
    for (let i = 0; i < 150; i++) { // behind the head
      const a = rnd(-Math.PI - 0.5, 0.5), f = Math.sqrt(rnd(0.1, 1));
      add('back', o({ x: Math.cos(a) * 46 * f, y: -14 + Math.sin(a) * 46 * f, ang: a + rnd(-0.3, 0.3), len: rnd(52, 76), shade: rnd(0.66, 0.88), colour: strand(under, 8) }));
    }
    for (let i = 0; i < 170; i++) { // down the neck, behind
      const u = rnd(-1, 1), y = rnd(34, 104);
      add('back', o({ x: u * 32, y, ang: 1.57 - u * 1.25 + rnd(-0.3, 0.3), len: rnd(40, 60), shade: rnd(0.62, 0.84), colour: strand(under, 8) }));
    }
    for (let i = 0; i < 130; i++) { // chest
      const v = i / 130, u = rnd(-1, 1);
      add('front', o({ x: u * 30, y: mix(106, 60, v), ang: 1.57 - u * 0.9 + rnd(-0.3, 0.3), len: rnd(28, 44), shade: rnd(0.84, 1.02), colour: strand(wool, 8) }));
    }
    for (let i = 0; i < 110; i++) { // cheeks
      const s = i % 2 ? 1 : -1, v = rnd();
      add('front', o({ x: s * (mix(47, 36, v) + rnd(-3, 5)), y: mix(-20, 44, v), ang: s > 0 ? rnd(-0.3, 0.9) : Math.PI - rnd(-0.3, 0.9), len: rnd(26, 42), shade: rnd(0.86, 1.04), colour: strand(wool, 8) }));
    }
    const cap = []; for (let i = 0; i < 200; i++) cap.push(Math.sqrt(rnd()));
    cap.sort((a, b) => b - a);
    for (const f of cap) { // the topknot: roots at the edge first, middle last
      const a = rnd(-Math.PI, 0), x = Math.cos(a) * 42 * f, y = -40 + Math.sin(a) * 20 * f + rnd(-2, 8);
      add('front', o({ x, y, ang: Math.atan2(y + 18, x) + rnd(-0.5, 0.5), len: rnd(38, 58), shade: rnd(0.9, 1.08), colour: strand(wool, 8) }));
    }
  },
  build() {
    const r = seeded(21);
    const ear = cached(-20, -62, 24, 10, DENS, (c) => {
      blob(c, [-12, 6, -16, -18, -8, -42, 8, -58, 16, -40, 14, -14, 12, 6], lin(c, -14, -50, 16, 6, '#f8e7cd', '#d3ac8a'));
      blob(c, [-5, 4, -8, -18, -1, -38, 7, -46, 9, -30, 6, 0], lin(c, 0, -46, 0, 4, '#b06a63', '#dfa08f'));
      fur(c, 16, () => [r(-6, 8), r(-4, 6), -1.6 + r(-0.3, 0.3), r(12, 24)], 1.6, ['#fff3df', '#edd0b0'], r);
      grain(c, -20, -62, 44, 72, 0.12);
    });
    const face = [0, -56, 30, -52, 48, -30, 50, -4, 40, 20, 33, 40, 18, 58, 0, 62, -18, 58, -33, 40, -40, 20, -50, -4, -48, -30, -30, -52];
    const skull = cached(-64, -72, 64, 128, DENS, (c) => {
      blob(c, [-26, 30, -30, 80, -40, 124, 40, 124, 30, 80, 26, 30], lin(c, -30, 40, 30, 60, '#d9bd9d', '#a98068'));
      blob(c, face, lin(c, -36, -54, 36, 60, '#fdeed6', '#ecd2b0', '#cda684'));
      inside(c, () => curve(c, face), () => {
        blob(c, [54, -40, 36, -4, 26, 30, 14, 64, 60, 50], 'rgba(140,88,70,.22)');
        for (const s of [-1, 1]) oval(c, s * 34, -8, 19, 19, 0, 'rgba(178,124,98,.28)');
        fur(c, 60, () => [r(-40, 40), r(-40, 20), 1.57 + r(-0.4, 0.4), r(5, 11)], 1.2, ['rgba(255,250,236,.6)', 'rgba(150,100,76,.25)'], r);
      });
      grain(c, -64, -72, 128, 200, 0.12);
    });
    const muzzle = cached(-34, 8, 34, 70, DENS, (c) => {
      const m = [0, 16, 18, 20, 28, 34, 26, 50, 14, 58, 0, 60, -14, 58, -26, 50, -28, 34, -18, 20];
      blob(c, m, lin(c, -18, 16, 18, 60, '#fff4e2', '#e6c4a2', '#c7977a'));
      inside(c, () => curve(c, m), () => {
        blob(c, [0, 22, 13, 23, 15, 30, 6, 36, 0, 38, -6, 36, -15, 30, -13, 23], lin(c, 0, 22, 0, 38, '#8f5a58', '#5f3641'));
        for (const s of [-1, 1]) flick(c, s * 4, 33, s * 12, 27, s * 0.4, 2.2, '#2f1523');
        oval(c, -5, 25, 5, 1.8, -0.1, 'rgba(255,230,220,.55)');
      });
      grain(c, -34, 8, 68, 62, 0.12);
    });
    return { ear, skull, muzzle };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    for (const s of [-1, 1]) { c.save(); c.translate(s * 27 - tx * 3, -46 - ny * 2); c.scale(s, 1); c.rotate(0.26 + (s < 0 ? p.earL : p.earR)); a.ear(c); c.restore(); }
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    const e = { rx: 14, ry: 14.5, white: '#fbeedd', iris: '#33222f', irisLight: '#69485a', rim: '#22141f', irisR: 13, pupil: 0.6, lid: '#e2bf9d', lidDark: '#c2957a', rest: 0.24, tilt: 0.18, line: '#4b2b33', lineW: 3.2, lash: 4 };
    for (const s of [-1, 1]) eye(c, s * 32 + tx * 7, -7 + ny * 6, e, p, s);
    for (const s of [-1, 1]) brow(c, s * 31 + tx * 7, -30 + ny * 6, 8, s, { ...p, worry: p.worry + 0.5 }, '#b98d72', 3.6);
    c.save(); c.translate(tx * 10, ny * 8);
    const o = p.open * 17, w = 11 * (1 - 0.35 * p.round), chew = Math.sin(p.t * 5) * 2.4 * p.tongue; // it chews when it is thinking
    blob(c, [-16 + chew, 48, 0, 62 + o, 16 + chew, 48, 10, 40, -10, 40], '#ddb795');
    if (o > 0.6) { const j = [-w, 47, 0, 50, w, 47, w * 0.8, 52 + o * 0.6, 0, 54 + o, -w * 0.8, 52 + o * 0.6]; blob(c, j, '#5e1a2a'); inside(c, () => curve(c, j), () => oval(c, 0, 56 + o, w * 0.7, o * 0.5, 0, '#e2706b')); }
    a.muzzle(c);
    // two lower teeth, always on show
    for (const s of [-1, 1]) { box2(c, s * 3.4 - 2.9 + chew, 47.5 + o * 0.15, 5.8, 6.5); }
    line(c, [0, 38, 0, 46], '#7a4a48', 2.4);
    line(c, [-15 - p.smile * 5, 45 - p.smile * 6, -8, 48.5, 0, 46, 8, 48.5, 15 + p.smile * 5, 45 - p.smile * 6], '#7a4a48', 2.6);
    for (const s of [-1, 1]) oval(c, s * 28, 18, 9 + p.puff * 7, 6 + p.puff * 6, 0, `rgba(230,100,90,${0.2 + 0.36 * p.blush})`);
    c.restore();
  },
};
function box2(c, x, y, w, h) { c.beginPath(); c.roundRect(x, y, w, h, 2); c.fillStyle = '#fffaf0'; c.fill(); c.strokeStyle = '#b78a72'; c.lineWidth = 0.9; c.stroke(); }

/* ---------------- the yeti: shy ---------------- */
const yeti = {
  id: 'yeti', seed: 104, dark: [0.6, 0.62, 0.84], radius: 88, seat: [0, -4], neck: 66, maxLen: 300, voice: 'yeti',
  eyes: [[-31, -8, 14], [31, -8, 14]], nose: [0, 14, 16],
  cape: { main: '#f2b632', dark: '#c78417', pattern: 'zigzag', ink: '#8f2f45', w: 1.12 },
  fur: { main: '#c9d6f5', dark: '#8f9fd6', paw: '#6d7cc7' },
  hair(add) {
    const ice = ['#7f8fd0', '#a9bbea', '#d6e2fb', '#f8fbff'], under = ['#5a68b0', '#7f90cf', '#a9bae6', '#d3dff8'];
    const o = (x) => ({ lock: 10, wid: 1.1, stiff: 0.06, grav: 1.05, shine: 0.7, wob: 0.16, ...x });
    for (let i = 0; i < 270; i++) {
      const u = rnd(-1, 1);
      add('back', o({ x: u * 82, y: -64 + u * u * 62 + rnd(-6, 20), ...falls(u, 1.35, 0.55), over: 0.34, len: rnd(160, 208) * (1 - 0.1 * Math.abs(u)), shade: rnd(0.62, 0.84), colour: strand(under, 9) }));
    }
    for (let i = 0; i < 90; i++) { // beard, along the jaw
      const u = rnd(-1, 1);
      add('front', o({ x: u * 62, y: 68 - u * u * 26 + rnd(-6, 6), ang: 1.57 - u * 0.4 + rnd(-0.1, 0.1), bend: u * 0.2, len: rnd(46, 76), shade: rnd(0.82, 1), colour: strand(ice, 9) }));
    }
    const f = []; for (let i = 0; i < 310; i++) f.push(rnd());
    f.sort((a, b) => b - a);
    for (const v of f) { // two long curtains from a middle parting
      const s = rnd() < 0.5 ? -1 : 1, q = Math.sqrt(v), y = -80 + q * q * 72 + rnd(-4, 4);
      const from = s > 0 ? mix(-1.15, 0.5, q) : Math.PI - mix(-1.15, 0.5, q), ang = s > 0 ? mix(1.42, 1.3, q) : Math.PI - mix(1.42, 1.3, q);
      add('front', o({ x: s * (rnd(-7, 6) + q * 80), y, from, ang, over: mix(0.5, 0.3, q), len: rnd(136, 184) * mix(1, 0.88, q), lock: 9.5, shade: rnd(0.88, 1.08), shine: 0.8, colour: strand(ice, 9) }));
    }
    for (let i = 0; i < 26; i++) { // a wispy bit in the middle that will not lie down
      const u = rnd(-1, 1);
      add('front', o({ x: u * 12, y: -78 + rnd(-4, 4), ang: 1.57 - u * 0.5, from: -1.57 + u * 1.2, over: 0.7, len: rnd(38, 58), shade: 1.05, colour: strand(ice, 9), ...(u < 0 ? { ang: -4.71 - u * 0.5 } : {}) }));
    }
  },
  build() {
    const r = seeded(33);
    const ear = cached(-24, -24, 24, 24, DENS, (c) => { oval(c, 0, 0, 19, 20, 0, lin(c, -16, -16, 16, 16, '#92a2e6', '#6473c0')); oval(c, 2, 2, 11, 12, 0, '#4d59a6'); grain(c, -24, -24, 48, 48, 0.12); });
    const face = [0, -74, 46, -66, 78, -32, 82, 10, 66, 46, 32, 68, 0, 73, -32, 68, -66, 46, -82, 10, -78, -32, -46, -66];
    const skull = cached(-96, -88, 96, 90, DENS, (c) => {
      blob(c, face, lin(c, -60, -70, 60, 74, '#a3b2f0', '#8090dc', '#6271bf'));
      inside(c, () => curve(c, face), () => {
        blob(c, [90, -40, 60, -4, 52, 34, 20, 60, 40, 90, 100, 50], 'rgba(60,56,140,.26)');
        blob(c, [-54, 24, -30, 14, 0, 20, 30, 14, 54, 24, 46, 52, 0, 66, -46, 52], 'rgba(196,208,255,.45)');
        oval(c, -32, -36, 34, 17, -0.4, 'rgba(214,224,255,.35)');
        for (let i = 0; i < 9; i++) oval(c, [-56, -49, -60, 50, 57, 46, -3, 6, 1][i], [18, 26, 28, 20, 27, 30, -54, -50, -46][i], 2.4, 2, 0, 'rgba(72,76,168,.4)');
      });
      grain(c, -96, -88, 192, 178, 0.14);
    });
    const nose = cached(-22, -4, 22, 30, DENS, (c) => { const n = [-16, 10, -8, 3, 0, 2, 8, 3, 16, 10, 11, 20, 0, 23, -11, 20]; blob(c, n, lin(c, -8, 0, 8, 24, '#5d62b8', '#363a80')); oval(c, -5, 7, 6, 2.6, -0.2, 'rgba(225,232,255,.7)'); grain(c, -22, -4, 44, 34, 0.12); });
    return { ear, skull, nose };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    for (const s of [-1, 1]) { c.save(); c.translate(s * 84 - tx * 6, -2 - ny * 3); c.scale(s * (1 + (s < 0 ? p.earL : p.earR) * 0.4), 1); a.ear(c); c.restore(); }
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    for (const s of [-1, 1]) oval(c, s * 52 + tx * 8, 18 + ny * 5, 15 + p.puff * 8, 10 + p.puff * 7, 0, `rgba(240,96,150,${0.28 + 0.4 * p.blush})`);
    const e = { rx: 14, ry: 16.5, white: '#fbfaff', iris: '#5b3a8c', irisLight: '#b07bdc', rim: '#2c1d50', irisR: 12, pupil: 0.62, lid: '#8797e2', lidDark: '#6b7acb', rest: 0.05, tilt: 0.14, line: '#383c86', lineW: 3.4 };
    for (const s of [-1, 1]) eye(c, s * 31 + tx * 9, -7 + ny * 7, e, p, s);
    for (const s of [-1, 1]) brow(c, s * 31 + tx * 9, -31 + ny * 7, 12, s, { ...p, worry: p.worry + 0.8 }, '#e6edff', 7);
    c.save(); c.translate(tx * 13, ny * 9);
    mouth(c, 0, 41, { w: 19, line: '#383c86', inside: '#4a1f52', tongue: '#e879a2', teeth: 2, lineW: 3.2, lop: 2 }, p);
    a.nose(c); c.restore();
  },
};

/* ---------------- the old English sheepdog: cannot sit still ---------------- */
const dog = {
  id: 'dog', seed: 105, dark: [0.64, 0.64, 0.74], radius: 80, seat: [0, 0], neck: 64, maxLen: 270, voice: 'dog',
  eyes: [[-29, -12, 14], [29, -12, 14]], nose: [0, 20, 26], hidesEyes: true,
  cape: { main: '#9fd8c4', dark: '#5fa594', pattern: 'spots', ink: '#d9473d', w: 1.02 },
  fur: { main: '#f4f1ea', dark: '#b9b6bd', paw: '#fbf9f4' },
  hair(add) {
    const white = ['#b4b0b8', '#dedbdc', '#f7f5f1', '#ffffff'], grey = ['#3b3d4e', '#5b5f74', '#828aa0', '#b3bac8'];
    const o = (x) => ({ lock: 10, wid: 1.15, stiff: 0.075, grav: 0.95, shine: 0.35, wob: 0.6, curl: 0.12, curlR: 9, curlF: 0.075, ...x });
    for (let i = 0; i < 250; i++) {
      const u = rnd(-1, 1);
      add('back', o({ x: u * 74, y: -64 + u * u * 54 + rnd(-8, 16), ...falls(u, 1.3, 0.8), over: 0.42, len: rnd(104, 150), shade: rnd(0.68, 0.9), colour: strand(Math.abs(u) > 0.36 ? grey : white, 10) }));
    }
    for (let i = 0; i < 150; i++) { // floppy ears
      const s = i % 2 ? 1 : -1, v = rnd();
      add('front', o({ x: s * (mix(54, 80, v) + rnd(-5, 5)), y: mix(-54, 2, v), from: s > 0 ? -0.5 : Math.PI + 0.5, ang: s > 0 ? 1.4 : Math.PI - 1.4, over: 0.4, len: rnd(80, 114), shade: rnd(0.84, 1.04), colour: strand(grey, 10) }));
    }
    for (let i = 0; i < 90; i++) { // moustache and beard
      const s = i % 2 ? 1 : -1, v = rnd();
      add('front', o({ x: s * mix(18, 58, v), y: mix(34, 40, v) + rnd(-5, 5) - v * 10, ang: 1.57 - s * mix(0.5, 0.8, v) + rnd(-0.12, 0.12), bend: s * 0.35, len: rnd(30, 48), lock: 8, shade: rnd(0.9, 1.04), colour: strand(white, 8) }));
    }
    const f = []; for (let i = 0; i < 260; i++) f.push(rnd());
    f.sort((a, b) => b - a);
    for (const v of f) { // the mop
      const u = rnd(-1, 1), crown = v < 0.5;
      add('front', o({ x: u * mix(28, 58, v), y: -78 + v * 30 + u * u * 15, ...(crown ? falls(u + rnd(-0.15, 0.15), 1.0, 0.35) : { ang: 1.57 - u * 0.75 + rnd(-0.2, 0.2), bend: u * 0.6 }), over: 0.42,
        len: (crown ? rnd(88, 116) : rnd(48, 74)) * (1 + 0.12 * Math.sin(u * 15 + 1)), shade: rnd(0.9, 1.08), colour: strand(rnd() < 0.12 && Math.abs(u) > 0.6 ? grey : white, 8) }));
    }
  },
  build() {
    const r = seeded(44);
    const face = [0, -74, 44, -68, 74, -38, 78, 2, 62, 40, 34, 62, 0, 68, -34, 62, -62, 40, -78, 2, -74, -38, -44, -68];
    const skull = cached(-92, -88, 92, 84, DENS, (c) => {
      blob(c, face, lin(c, -50, -70, 50, 70, '#fffdf7', '#eae5e2', '#c4bdc6'));
      inside(c, () => curve(c, face), () => {
        for (const s of [-1, 1]) blob(c, [s * 90, -70, s * 60, -60, s * 48, -20, s * 60, 30, s * 90, 30], '#77788c');
        for (const s of [-1, 1]) oval(c, s * 29, -9, 21, 22, 0, 'rgba(168,150,164,.35)');
        fur(c, 120, () => [r(-76, 76), r(-70, 60), 1.57 + r(-0.6, 0.6), r(9, 18)], 1.7, ['rgba(255,255,255,.7)', 'rgba(150,142,160,.35)'], r);
      });
      grain(c, -92, -88, 184, 172, 0.12);
    });
    const muzzle = cached(-60, 2, 60, 74, DENS, (c) => {
      blob(c, [0, 24, -20, 16, -44, 24, -52, 42, -34, 56, -10, 55, 0, 50, 10, 55, 34, 56, 52, 42, 44, 24, 20, 16], lin(c, -20, 14, 20, 60, '#ffffff', '#ded8da'));
      grain(c, -60, 2, 120, 72, 0.1);
    });
    const nose = cached(-34, 0, 34, 40, DENS, (c) => {
      const n = [-23, 14, -13, 5, 0, 4, 13, 5, 23, 14, 18, 27, 0, 34, -18, 27];
      blob(c, n, lin(c, -10, 4, 10, 34, '#4b465c', '#262233'));
      for (const s of [-1, 1]) oval(c, s * 10, 21, 4.6, 3.6, s * 0.4, '#0f0c18');
      oval(c, -7, 10.5, 9, 3.8, -0.15, 'rgba(235,240,255,.8)'); grain(c, -34, 0, 68, 40, 0.1);
    });
    return { skull, muzzle, nose };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    // odd eyes: nobody knew, under all that
    const base = { rx: 14.5, ry: 16, white: '#fffdf8', irisR: 12, pupil: 0.55, lid: '#e6e0de', lidDark: '#c9c1c8', rest: 0.02, line: '#4b4458', lineW: 3.4 };
    eye(c, -29 + tx * 9, -11 + ny * 7, { ...base, iris: '#2f7fc0', irisLight: '#8fd0f2', rim: '#1e3c66' }, p, -1);
    eye(c, 29 + tx * 9, -11 + ny * 7, { ...base, iris: '#6e3d1c', irisLight: '#b97836', rim: '#371c10' }, p, 1);
    for (const s of [-1, 1]) brow(c, s * 30 + tx * 9, -36 + ny * 7, 10, s, p, '#8b8a9c', 6);
    c.save(); c.translate(tx * 14, ny * 10);
    const o = p.open * 22, w = 19, hang = Math.max(p.tongue, p.open);
    blob(c, [-26, 50, 0, 66 + o, 26, 50, 18, 42, -18, 42], '#d8d1d4');
    if (o > 0.6 || hang > 0.05) {
      const j = [-w, 48, 0, 56, w, 48, w * 0.8, 56 + o * 0.6, 0, 60 + o, -w * 0.8, 56 + o * 0.6]; blob(c, j, '#4c1a2a');
      const l = 8 + hang * 24, sw = Math.sin(p.t * 9) * 2.5 * p.tongue; // the tongue
      const tg = [-10, 52, 10, 52, 11 + sw * 0.4, 54 + l * 0.6, 7 + sw, 54 + l, 0 + sw, 57 + l, -7 + sw, 54 + l, -11 + sw * 0.4, 54 + l * 0.6];
      blob(c, tg, lin(c, 0, 50, 0, 58 + l, '#d6566a', '#f28a94')); line(c, [0, 56, sw * 0.7, 52 + l], 'rgba(160,40,70,.5)', 1.8);
    }
    a.muzzle(c);
    const cup = p.smile * 8;
    line(c, [-36 - cup * 0.5, 46 - cup, -18, 54, 0, 46, 18, 54, 36 + cup * 0.5, 46 - cup], '#4b4458', 3);
    line(c, [0, 32, 0, 46], '#4b4458', 2.8);
    a.nose(c);
    for (const s of [-1, 1]) oval(c, s * 50, 24, 10 + p.puff * 8, 7 + p.puff * 7, 0, `rgba(236,110,120,${0.12 + 0.4 * p.blush})`);
    c.restore();
  },
};

/* ---------------- the puff: nothing but hair ---------------- */
const puff = {
  id: 'puff', seed: 106, dark: [0.8, 0.62, 0.5], radius: 40, seat: [0, 34], neck: 36, maxLen: 250, voice: 'puff',
  eyes: [[-14, -6, 9], [14, -6, 9]], nose: [0, 8, 9],
  cape: null,
  fur: { main: '#f4c22e', dark: '#d2921f', paw: '#ee7a2c' },
  hair(add) {
    const out = ['#dda022', '#f4c63c', '#fde58a', '#fffbe2'], under = ['#b3781b', '#d99f2b', '#f2c94f', '#fdeba6'];
    for (let i = 0; i < 330; i++) {
      const a = i * 2.39996, f = Math.sqrt((i + 0.5) / 330);
      add('back', { x: Math.cos(a) * 38 * f, y: Math.sin(a) * 38 * f, ang: a + rnd(-0.2, 0.2), bend: rnd(-0.2, 0.2), len: rnd(98, 130), lock: 15, wid: 0.8, stiff: 0.075, grav: 0.10, shade: rnd(0.72, 0.95), shine: 0.15, wob: 0.25, colour: strand(under, 10) });
    }
    for (let i = 0; i < 330; i++) {
      const a = i * 2.39996, f = Math.sqrt((i + 0.5) / 330);
      const x = Math.cos(a) * 41 * (0.72 + 0.32 * f), y = Math.sin(a) * 41 * (0.72 + 0.32 * f);
      add('front', { x, y, ang: a + rnd(-0.3, 0.3), bend: rnd(-0.25, 0.25), len: rnd(52, 104), lock: 14.5, wid: 0.74, stiff: 0.085, grav: 0.10, shade: rnd(0.92, 1.08), shine: 0.2, wob: 0.3, colour: strand(out, 10) });
    }
  },
  build() {
    const r = seeded(9);
    const skull = cached(-52, -52, 52, 52, DENS, (c) => {
      oval(c, 0, 0, 42, 41, 0, rad(c, -12, -14, 62, '#ffe27a', '#f6c437', '#dc9a22'));
      fur(c, 150, () => { const a = r(TAU), q = r(0.5, 1); return [Math.cos(a) * 38 * q, Math.sin(a) * 38 * q, a + r(-0.4, 0.4), r(5, 11)]; }, 1.3, ['rgba(255,240,160,.8)', 'rgba(214,146,28,.45)'], r);
      grain(c, -52, -52, 104, 104, 0.1);
    });
    return { skull };
  },
  head(c, p, a) {
    const tx = p.turn, ny = p.nod;
    a.skull(c);
    if (p.rear) return; // seen from behind, in a spin
    for (const s of [-1, 1]) oval(c, s * 23 + tx * 6, 8 + ny * 4, 7 + p.puff * 4, 5 + p.puff * 3, 0, `rgba(238,96,60,${0.3 + 0.4 * p.blush})`);
    const e = { rx: 11, ry: 12, white: '#fffdf2', iris: '#3a2430', irisLight: '#6b4250', rim: '#2a1822', irisR: 8.6, pupil: 0.7, lid: '#f0ba33', lidDark: '#dc9d25', rest: 0, line: '#3a2430', lineW: 3 };
    for (const s of [-1, 1]) eye(c, s * 13.5 + tx * 6, -7 + ny * 5, e, p, s);
    for (const s of [-1, 1]) brow(c, s * 15 + tx * 6, -26 + ny * 5, 4.6, s, { ...p, worry: p.worry + 0.5 }, '#c98a22', 2.6);
    const o = p.open * 11;
    c.save(); c.translate(tx * 9, 7 + ny * 7);
    if (o > 0.8) { blob(c, [-8, 1, 0, 3, 8, 1, 5, 6 + o, 0, 8 + o, -5, 6 + o], '#c8501f'); oval(c, 0, 4 + o * 0.7, 3.6, o * 0.35, 0, '#f08a7a'); }
    blob(c, [-10, 0, -5, -5, 0, -7, 5, -5, 10, 0, 4, 5, 0, 7, -4, 5], lin(c, 0, -6, 0, 7, '#ff9d45', '#ea6a22'));
    oval(c, -3, -2.5, 3.2, 1.5, -0.4, 'rgba(255,240,210,.8)');
    c.restore();
  },
};

export const ANIMALS = { lion, calf, alpaca, yeti, dog, puff };
export const ORDER = ['calf', 'lion', 'yeti', 'alpaca', 'dog', 'puff'];
export { DENS };
