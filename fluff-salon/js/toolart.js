/* The tools on the shelf, painted. Each is drawn in units with (0,0) at the part that does the work:
   the teeth of the comb, the nozzle of the dryer, the mouth of the bottle. Light comes from the upper left. */
import { TAU, mix, seeded, curve, blob, oval, line, box, lin, rad, inside, flick, grain, rgb, hex, mixc } from './draw.js';

const gleam = (c, p, w = 3, a = 0.75) => line(c, p, `rgba(255,255,255,${a})`, w);

export const CANS = [
  { id: 'pink', rgb: [236, 62, 132] }, { id: 'red', rgb: [226, 52, 40] }, { id: 'yellow', rgb: [255, 200, 30] }, { id: 'green', rgb: [70, 178, 74] },
  { id: 'blue', rgb: [36, 126, 222] }, { id: 'violet', rgb: [132, 72, 196] }, { id: 'rainbow', rgb: null }, { id: 'glitter', rgb: null },
];
export const RAINBOW = [[232, 56, 56], [250, 142, 34], [252, 212, 44], [84, 188, 82], [44, 142, 226], [138, 80, 202], [236, 82, 150]];
export function rainbowAt(t) { t = ((t % 1) + 1) % 1 * RAINBOW.length; const i = t | 0; return mixc(RAINBOW[i], RAINBOW[(i + 1) % RAINBOW.length], t - i); }

export const TOOL_ART = {
  comb: { box: [-34, -66, 34, 118], paint(c) {
    const r = seeded(2);
    const spine = [8, -58, 22, -56, 27, -30, 27, 40, 24, 66, 27, 96, 20, 112, 8, 112, 3, 96, 9, 62, 8, 40];
    c.fillStyle = 'rgba(70,20,10,.25)';
    for (let i = 0; i < 10; i++) { const y = -52 + i * 10; c.beginPath(); c.moveTo(14, y); c.lineTo(-22, y + 2.4); c.quadraticCurveTo(-28, y + 4, -22, y + 6); c.lineTo(14, y + 7.4); c.closePath(); c.fillStyle = lin(c, -26, 0, 14, 0, '#ffb14a', '#e8632e'); c.fill(); c.fillStyle = 'rgba(255,240,200,.7)'; c.fillRect(-20, y + 2.6, 30, 1.2); }
    blob(c, spine, lin(c, 4, 0, 30, 0, '#ff9a4e', '#ee5f35', '#b83a2a'));
    inside(c, () => curve(c, spine), () => { for (let i = 0; i < 16; i++) oval(c, r(6, 28), r(-56, 110), r(3, 8), r(2, 5), r(3), i % 2 ? 'rgba(255,214,120,.6)' : 'rgba(120,24,24,.38)'); gleam(c, [11.5, -52, 11.5, 36, 12, 60], 2.6); });
    grain(c, -34, -66, 68, 184, 0.1);
  } },
  potion: { box: [-40, -8, 40, 112], paint(c) {
    blob(c, [-9, 2, 9, 2, 10, 30, 31, 56, 34, 84, 20, 104, -20, 104, -34, 84, -31, 56, -10, 30], 'rgba(214,250,236,.62)');
    const juice = [-20, 50, 0, 53, 20, 50, 30, 68, 31, 86, 18, 100, -18, 100, -31, 86, -30, 68];
    blob(c, juice, lin(c, -26, 50, 26, 100, '#b6f24a', '#4fc94a', '#17905a'));
    inside(c, () => curve(c, juice), () => { const r = seeded(4); for (let i = 0; i < 11; i++) { const s = r(1.6, 4.6); oval(c, r(-24, 24), r(58, 96), s, s, 0, 'rgba(240,255,190,.6)'); } });
    // a sprout on the label
    oval(c, 2, 78, 14.5, 13.5, 0, '#fff6da'); line(c, [2, 88, 2, 76], '#2c8a4f', 2.6); flick(c, 2, 78, -8, 69, -0.3, 4.4, '#46b55e'); flick(c, 2, 77, 12, 67, 0.3, 4.4, '#2f9a55');
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.75)'; curve(c, [-9, 2, 9, 2, 10, 30, 31, 56, 34, 84, 20, 104, -20, 104, -34, 84, -31, 56, -10, 30]); c.stroke();
    gleam(c, [-23, 58, -27, 72, -25, 86], 4.5, 0.85); box(c, -13, -5, 26, 9, 4.5, lin(c, -13, 0, 13, 0, '#ffffff', '#b9e6da'));
    for (const [x, y] of [[-6, 14], [-6, 24]]) oval(c, x, y, 1.6, 4, 0, 'rgba(255,255,255,.9)');
  } },
  dryer: { box: [-6, -46, 122, 108], paint(c) {
    blob(c, [62, 18, 88, 14, 86, 56, 90, 96, 78, 103, 64, 98, 60, 60], lin(c, 58, 0, 92, 0, '#7fe0cf', '#3cb5a6', '#1d7f7c')); // handle
    box(c, 66, 44, 13, 21, 6, '#d9452f'); oval(c, 71, 50, 3, 3.4, 0, 'rgba(255,220,190,.8)');
    const body = [22, -20, 48, -32, 82, -36, 108, -20, 114, 4, 104, 26, 80, 34, 48, 26, 22, 18];
    blob(c, body, lin(c, 30, -36, 80, 36, '#a9f3e2', '#4cc6b4', '#1f8a86'));
    inside(c, () => curve(c, body), () => { oval(c, 86, 0, 21, 21, 0, '#fff0cf'); oval(c, 86, 0, 15, 15, 0, '#d9452f'); for (let i = -2; i < 3; i++) box(c, 76, i * 5.4 - 1.3, 20, 2.6, 1.3, '#fff0cf'); });
    blob(c, [0, -19, 26, -23, 30, 0, 26, 21, 0, 17, -3, 0], lin(c, 0, -22, 0, 22, '#fff4d2', '#f0b95a', '#a46a25')); oval(c, 0, -1, 4, 17.5, 0, '#5a2b22'); oval(c, 1, -1, 2, 13, 0, '#ff9a4e');
    gleam(c, [40, -23, 62, -29, 82, -29], 4.5); gleam(c, [8, -15, 20, -17], 3);
    grain(c, -6, -46, 128, 154, 0.1);
  } },
  curler: { box: [-22, -64, 26, 118], paint(c) {
    box(c, -9.5, -56, 19, 100, 9, lin(c, -10, 0, 10, 0, '#fff0b8', '#f1bd4e', '#a86a20')); for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(140,80,20,.28)'; c.fillRect(-9.5, -36 + i * 17, 19, 2.4); }
    box(c, 5, -44, 8, 84, 4, lin(c, 4, 0, 14, 0, '#fdf3da', '#c9a15a')); line(c, [9, 40, 17, 52, 17, 66], '#c08c3c', 5); // clamp
    box(c, -13, 42, 26, 11, 5, '#4a2560');
    blob(c, [-12, 50, 12, 50, 14, 76, 11, 104, 5, 114, -5, 114, -11, 104, -14, 76], lin(c, -14, 0, 14, 0, '#b98be0', '#8050b8', '#4d2a7c'));
    for (let i = 0; i < 4; i++) line(c, [-9, 66 + i * 9, 9, 66 + i * 9], 'rgba(255,255,255,.28)', 2); gleam(c, [-5.5, -50, -5.5, 36], 3); gleam(c, [-8, 60, -8, 98], 2.6, 0.6);
    grain(c, -22, -64, 48, 182, 0.08);
  } },
  sponge: { box: [-46, -46, 46, 40], paint(c) {
    const s = [-38, -10, -28, -26, 0, -30, 28, -26, 40, -8, 36, 18, 20, 30, -18, 31, -36, 20], r = seeded(6);
    blob(c, s, lin(c, -30, -30, 30, 34, '#ffe57a', '#fbbf35', '#d88a1e'));
    inside(c, () => curve(c, s), () => { for (let i = 0; i < 30; i++) { const x = r(-36, 38), y = r(-24, 30), k = r(1.6, 5); oval(c, x, y, k, k * 0.8, r(3), 'rgba(176,96,16,.55)'); oval(c, x + 0.8, y + 1, k * 0.7, k * 0.5, 0, 'rgba(120,56,10,.45)'); } });
    for (const [x, y, k] of [[-24, -26, 10], [-8, -33, 13], [10, -31, 11], [24, -24, 9], [-34, -14, 7], [2, -24, 9]]) { oval(c, x, y, k, k, 0, rad(c, x - k * 0.3, y - k * 0.4, k * 1.5, '#ffffff', '#e4f5fa', '#a9d4e4')); oval(c, x - k * 0.35, y - k * 0.4, k * 0.22, k * 0.16, -0.5, '#fff'); }
    grain(c, -46, -46, 92, 86, 0.1);
  } },
  shower: { box: [-44, -24, 70, 116], paint(c) {
    line(c, [18, -10, 44, 4, 48, 40, 34, 74, 46, 108], '#7d8fa3', 10); line(c, [17, -11, 43, 3, 47, 40, 33, 74, 45, 108], '#dbe7ef', 6); for (let i = 0; i < 12; i++) { const y = 26 + i * 7; oval(c, mix(47, 34, Math.min(1, i / 7)) + (i > 7 ? (i - 7) * 2.4 : 0), y, 6, 1.4, 0.2, 'rgba(70,96,120,.4)'); }
    blob(c, [10, -20, 26, -18, 28, -2, 12, 0], lin(c, 0, -20, 0, 0, '#ffe39a', '#b8772a'));
    blob(c, [-36, -2, -26, -14, 0, -20, 26, -14, 36, -2, 30, 6, 0, 9, -30, 6], lin(c, -30, -18, 30, 8, '#ffffff', '#b7cbd8', '#5f7b92'));
    oval(c, 0, 3, 33, 6.5, 0, '#4d6a84'); for (let i = -4; i <= 4; i++) oval(c, i * 6.6, 3 + (i % 2) * 1.8, 1.7, 1.2, 0, '#d9f3ff');
    gleam(c, [-24, -9, -6, -14.5], 3.4, 0.95); grain(c, -44, -24, 114, 140, 0.08);
  } },
  mirror: { box: [-50, -56, 50, 118], paint(c) {
    blob(c, [-8, 44, 8, 44, 10, 74, 13, 100, 0, 112, -13, 100, -10, 74], lin(c, -12, 0, 12, 0, '#ffe9a8', '#e0a83c', '#8e5a1c')); oval(c, 0, 101, 4, 4, 0, 'rgba(110,60,10,.45)');
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; oval(c, Math.cos(a) * 43, Math.sin(a) * 46, 6.6, 6.6, 0, lin(c, Math.cos(a) * 43 - 6, Math.sin(a) * 46 - 6, Math.cos(a) * 43 + 6, Math.sin(a) * 46 + 6, '#fff0bb', '#e0a83c', '#925c1c')); }
    oval(c, 0, 0, 43, 46, 0, lin(c, -30, -40, 30, 40, '#ffe39a', '#d99a34', '#8e5a1c')); oval(c, 0, 0, 36, 39, 0, '#7a4a18');
  } },
  can: null,
  pretty: { box: [-46, -56, 46, 40], paint(c) { // a little open chest of treasures
    blob(c, [-40, -14, -34, -48, 34, -48, 40, -14], lin(c, 0, -50, 0, -12, '#8b4aa0', '#5b2a74')); c.lineWidth = 3; c.strokeStyle = '#f3c65a'; curve(c, [-40, -14, -34, -48, 34, -48, 40, -14]); c.stroke(); blob(c, [-32, -16, -28, -41, 28, -41, 32, -16], '#ff9fb0');
    c.save(); c.translate(-17, -20); c.scale(0.62, 0.62); c.rotate(-0.25); PRETTY.bow.paint(c, 0); c.restore();
    c.save(); c.translate(20, -20); c.scale(0.58, 0.58); PRETTY.flower.paint(c, 0); c.restore();
    c.save(); c.translate(2, -29); c.scale(0.5, 0.5); c.rotate(0.2); PRETTY.star.paint(c, 0); c.restore();
    box(c, -42, -10, 84, 44, 8, lin(c, 0, -10, 0, 34, '#a45bbb', '#7a3b94', '#4e2263')); c.lineWidth = 3; c.strokeStyle = '#f3c65a'; c.beginPath(); c.roundRect(-40.5, -8.5, 81, 41, 7); c.stroke();
    oval(c, 0, -5, 9, 9, 0, '#f3c65a'); oval(c, 0, -4, 3, 3.6, 0, '#5a2a10'); gleam(c, [-34, 0, -34, 20], 3, 0.45); for (const x of [-24, 24]) oval(c, x, 12, 5, 5, 0, x < 0 ? '#ff7f8f' : '#7fe0cf'); grain(c, -46, -56, 92, 96, 0.1);
  } },
};

/** Half of the scissors: a blade going up, its finger ring down on the other side. Pivot at (0,0). */
export function paintBlade(c, s) {
  c.save(); c.scale(s, 1);
  line(c, [2, 4, 10, 24, 17, 40], '#1d3f8a', 11); line(c, [1, 4, 9, 24, 16, 40], '#3f7fe0', 7);
  c.lineWidth = 11; c.strokeStyle = '#1d3f8a'; c.beginPath(); c.ellipse(20, 60, 15, 20, -0.12, 0, TAU); c.stroke(); c.lineWidth = 7; c.strokeStyle = lin(c, 4, 40, 36, 80, '#7db4ff', '#3a78dc', '#2a58b4'); c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(19, 60, 15, 20, -0.12, 3.5, 4.7); c.stroke();
  c.beginPath(); c.moveTo(6, 8); c.lineTo(-7, 4); c.quadraticCurveTo(-13, -34, -3, -78); c.quadraticCurveTo(2, -40, 7, -6); c.closePath(); c.fillStyle = lin(c, -12, 0, 6, 0, s < 0 ? '#f7fbff' : '#cfdbe6', '#93a7ba'); c.fill();
  c.beginPath(); c.moveTo(-3, -78); c.quadraticCurveTo(2, -40, 7, -6); c.lineTo(3.4, -5); c.quadraticCurveTo(-1, -40, -3, -78); c.fillStyle = '#ffffff'; c.fill();
  c.restore();
}
export function paintPivot(c) { oval(c, 0, 0, 6.5, 6.5, 0, lin(c, -5, -5, 5, 5, '#fff0b8', '#d99a34', '#7d4d18')); line(c, [-3, 2, 3, -2], '#7d4d18', 1.6); }

export function paintCan(c, k) {
  const v = CANS[k], base = v.rgb || (v.id === 'glitter' ? [206, 196, 226] : [255, 255, 255]), dark = base.map((x) => x * 0.55), light = mixc(base, [255, 255, 255], 0.45);
  box(c, -7, -4, 16, 13, 4, '#fff6e0'); box(c, -8.5, 0, 4, 6, 1.6, '#4a3340'); // nozzle at the left
  blob(c, [-17, 14, -9, 7, 11, 7, 19, 14, 19, 22, -17, 22], lin(c, -17, 0, 19, 0, '#f4f7fa', '#c2ced8', '#73879a'));
  box(c, -20, 20, 42, 74, 7, lin(c, -20, 0, 22, 0, hex(light), hex(base), hex(dark)));
  inside(c, () => { c.beginPath(); c.roundRect(-20, 20, 42, 74, 7); }, () => {
    if (v.id === 'rainbow') RAINBOW.forEach((q, i) => { c.save(); c.translate(1, 58); c.rotate(-0.5); c.fillStyle = hex(q); c.fillRect(-60, -46 + i * 13.4, 120, 13.6); c.restore(); });
    if (v.id === 'glitter') { const r = seeded(9); for (let i = 0; i < 90; i++) { const s = r(0.8, 2.8); c.save(); c.translate(r(-20, 22), r(20, 94)); c.rotate(r(3)); c.fillStyle = ['#ffffff', '#ffd98c', '#ff9fd0', '#9fe0ff', '#b9a4ff'][i % 5]; c.fillRect(-s, -s, s * 2, s * 2); c.restore(); } }
    c.fillStyle = lin(c, -20, 0, 22, 0, 'rgba(255,255,255,.0)', 'rgba(0,0,0,0)', 'rgba(40,10,50,.32)'); c.fillRect(-20, 20, 42, 74);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-14, 20, 4.4, 74);
    // a splash on the label
    if (v.rgb) { const r = seeded(k + 3); oval(c, 1, 58, 15, 17, 0, '#fff6e0'); blob(c, [1, 46, 6, 53, 12, 56, 7, 61, 9, 69, 1, 65, -7, 69, -5, 61, -10, 56, -4, 53], hex(base)); oval(c, 9 + r(1), 48, 2.2, 2.2, 0, hex(base)); oval(c, -8, 47, 1.7, 1.7, 0, hex(base)); }
    else if (v.id === 'glitter') { c.save(); c.translate(1, 58); star(c, 15, 6.4); c.fillStyle = '#fff'; c.fill(); star(c, 11, 4.6); c.fillStyle = '#f2b632'; c.fill(); c.restore(); }
    else { oval(c, 1, 58, 15, 15, 0, '#fff6e0'); [...RAINBOW].slice(0, 6).forEach((q, i) => { c.beginPath(); c.arc(1, 64, 12 - i * 1.7, Math.PI, 0); c.lineWidth = 1.9; c.strokeStyle = hex(q); c.stroke(); }); }
  });
  c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(-19, 22, 40, 2.2); c.fillStyle = 'rgba(40,10,40,.3)'; c.fillRect(-19, 89, 40, 3);
  grain(c, -24, -8, 50, 106, 0.09);
}
export function paintCrate(c) { // three cans in a basket stand for "colours"
  for (const [i, x, y, a] of [[4, -23, -42, -0.13], [2, 22, -42, 0.13], [0, 0, -50, 0]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(0.8, 0.8); paintCan(c, i); c.restore(); }
  const b = [-44, 4, 44, 4, 38, 40, -38, 40]; c.beginPath(); c.moveTo(-46, 2); c.lineTo(46, 2); c.lineTo(38, 42); c.lineTo(-38, 42); c.closePath(); c.fillStyle = lin(c, -40, 0, 40, 40, '#f0b45c', '#c97f32', '#8a4f20'); c.fill();
  for (let i = 0; i < 4; i++) line(c, [-44 + i * 2, 8 + i * 9.4, 0, 10 + i * 9.4, 44 - i * 2, 8 + i * 9.4], 'rgba(110,56,18,.55)', 2);
  for (let i = -4; i < 5; i++) line(c, [i * 10, 4, i * 8.6, 41], 'rgba(255,226,160,.35)', 3); box(c, -48, -2, 96, 9, 4.5, lin(c, 0, -2, 0, 7, '#ffd894', '#b8732c')); grain(c, -52, -70, 104, 114, 0.1);
}

export function star(c, R, r, n = 5) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }

/* ---------- pretty things to put in the hair ---------- */
const W3 = (a, b, d) => [a, b, d];
export const PRETTY = {
  bow: { r: 30, grip: 36, paint(c, k) {
    const [a, b, d] = W3(['#ff5d7e', '#d92b56', '#8f1440'], ['#4aa8f0', '#1f78cf', '#124a8c'], ['#ffc83a', '#ee9a1c', '#a8600f'])[k];
    for (const s of [-1, 1]) { blob(c, [s * 2, 4, s * 13, 14, s * 20, 31, s * 11, 29, s * 5, 33, 0, 12], lin(c, 0, 4, 0, 32, b, d)); }
    for (const s of [-1, 1]) {
      const l = [s * 3, 0, s * 14, -17, s * 31, -19, s * 36, -2, s * 31, 15, s * 14, 13];
      blob(c, l.map((v, i) => (i % 2 ? v + 2.5 : v)), 'rgba(60,8,30,.25)'); blob(c, l, lin(c, s < 0 ? -36 : 0, -18, s < 0 ? 0 : 36, 16, a, b, d));
      flick(c, s * 6, -2, s * 28, -8, -0.15 * s, 2.6, d); flick(c, s * 6, 3, s * 25, 6, 0.15 * s, 2.2, d); gleam(c, [s * 17, -13.5, s * 28, -14.5], 2.6, 0.7);
    }
    blob(c, [-8, -9, 8, -9, 9, 0, 7, 9, -7, 9, -9, 0], lin(c, -8, -9, 8, 9, a, b)); gleam(c, [-4, -5, 3, -6], 2.4, 0.8);
  } },
  clip: { r: 26, grip: 44, paint(c, k) {
    const [a, b, d] = W3(['#58dcc2', '#1fa894', '#0f6660'], ['#ff8a4a', '#e8542c', '#96281c'], ['#b98be0', '#8050b8', '#46236e'])[k];
    const s = [-31, 0, -22, -9, 4, -11, 26, -7, 33, 0, 26, 7, 4, 11, -22, 9];
    blob(c, s.map((v, i) => (i % 2 ? v + 3 : v + 1)), 'rgba(60,8,30,.28)'); blob(c, s, lin(c, 0, -11, 0, 11, a, b, d));
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.55)'; curve(c, s.map((v) => v * 0.72)); c.stroke();
    for (const x of [-14, 0, 14]) { oval(c, x, 0, 4.4, 4.4, 0, '#fff6d8'); oval(c, x - 1, -1.2, 1.6, 1.4, 0, '#fff'); } gleam(c, [-20, -5.5, 2, -7.6], 2, 0.8);
  } },
  flower: { r: 28, grip: 24, paint(c, k) {
    const [a, b, m] = W3(['#ffffff', '#e2dcf2', '#ffc02e'], ['#ff9fc0', '#e85a92', '#ffe08a'], ['#ffb14a', '#ee6f2a', '#7a2f1a'])[k];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const q = (i + j * 0.5) / 9 * TAU + 0.1, R = j ? 13 : 17; oval(c, Math.cos(q) * R + 1, Math.sin(q) * R + 2, 10.5, 5.6, q, 'rgba(60,8,40,.14)'); oval(c, Math.cos(q) * R, Math.sin(q) * R, 11, 5.8, q, j ? a : b); line(c, [Math.cos(q) * 9, Math.sin(q) * 9, Math.cos(q) * (R + 6), Math.sin(q) * (R + 6)], 'rgba(120,60,120,.13)', 1.2); }
    oval(c, 0, 1, 9, 9, 0, 'rgba(90,30,20,.3)'); oval(c, 0, 0, 8.6, 8.6, 0, rad(c, -3, -3, 13, '#fff2b0', m)); const r = seeded(3); for (let i = 0; i < 14; i++) oval(c, r(-6, 6), r(-6, 6), 1.1, 1.1, 0, 'rgba(130,60,10,.45)');
  } },
  star: { r: 26, grip: 22, paint(c, k) {
    const [a, b, d] = W3(['#fff2a8', '#ffc933', '#d98a16'], ['#d6f3ff', '#6cc4f2', '#2b7fc0'], ['#ffd6ea', '#ff7ab4', '#cc3a80'])[k];
    c.lineJoin = 'round'; c.save(); c.translate(1.5, 3); star(c, 25, 12.5); c.fillStyle = 'rgba(60,8,40,.25)'; c.fill(); c.lineWidth = 7; c.strokeStyle = 'rgba(60,8,40,.2)'; c.stroke(); c.restore();
    star(c, 24, 12.5); c.lineWidth = 8; c.strokeStyle = d; c.stroke(); c.lineWidth = 5; c.strokeStyle = b; c.stroke(); c.fillStyle = lin(c, -18, -20, 18, 22, a, b, d); c.fill();
    for (let i = 0; i < 5; i++) { const q = i / 5 * TAU - Math.PI / 2; line(c, [0, 0, Math.cos(q) * 20, Math.sin(q) * 20], 'rgba(255,255,255,.45)', 1.8); } gleam(c, [-5, -13, -1, -21], 3, 0.9);
  } },
  butterfly: { r: 30, grip: 20, flutter: true, paint(c, k) {
    const [a, b, d] = W3(['#6fd0ff', '#2d7fe0', '#1d3f8a'], ['#ffc24a', '#f07a24', '#8a2f12'], ['#e6a4ff', '#a44fd8', '#571f86'])[k];
    for (const s of [-1, 1]) {
      const u = [s * 2, -2, s * 10, -25, s * 27, -31, s * 36, -18, s * 27, -2, s * 8, 3], l = [s * 2, 2, s * 16, 3, s * 27, 13, s * 21, 27, s * 9, 22];
      blob(c, l, lin(c, 0, 0, s * 26, 26, b, d)); blob(c, u, lin(c, 0, 0, s * 34, -28, b, a, d)); c.lineWidth = 2.4; c.strokeStyle = d; curve(c, u); c.stroke(); curve(c, l); c.stroke();
      oval(c, s * 24, -19, 5.4, 6.4, s * 0.5, '#fff6d8'); oval(c, s * 24, -19, 2.6, 3.2, s * 0.5, d); oval(c, s * 17, 14, 3.6, 4.2, s * 0.6, '#fff6d8');
    }
    blob(c, [-3, -12, 0, -15, 3, -12, 3.4, 8, 0, 20, -3.4, 8], '#3a2030'); for (const s of [-1, 1]) line(c, [s, -13, s * 6, -24, s * 11, -26], '#3a2030', 1.8); oval(c, 0, -13, 3.6, 3.6, 0, '#3a2030');
  } },
  crown: { r: 46, grip: 44, wide: true, paint(c, k) { // it bends round the top of a head
    const [a, b, d] = W3(['#8fdc62', '#3fa84f', '#1c6a3c'], ['#b4e26a', '#6dbb45', '#2f7a34'], ['#7fd58a', '#2f9a63', '#17604a'])[k], at = (u) => [u * 57, -10 + u * u * 33];
    line(c, [...at(-1), ...at(-0.5), ...at(0), ...at(0.5), ...at(1)], '#6a4424', 4);
    const r = seeded(8);
    for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, [x, y] = at(u); for (const s of [-1, 1]) { const q = -1.57 + u * 0.95 + s * 0.66 + r(-0.12, 0.12), l = r(20, 25); flick(c, x, y + 2, x + Math.cos(q) * l + 1, y + Math.sin(q) * l + 3, 0.1 * s, 7, 'rgba(20,40,20,.25)'); flick(c, x, y, x + Math.cos(q) * l, y + Math.sin(q) * l, 0.1 * s, 7, [a, b, d][(i + (s > 0 ? 1 : 0)) % 3]); line(c, [x, y, x + Math.cos(q) * l * 0.8, y + Math.sin(q) * l * 0.8], 'rgba(255,255,255,.35)', 1); } }
    for (const u of [-0.72, -0.24, 0.26, 0.76]) { const [x, y] = at(u); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU - 0.3; oval(c, x + Math.cos(q) * 4.6, y + Math.sin(q) * 4.6, 4, 3, q, k === 1 ? '#ffd84a' : '#fffdf4'); } oval(c, x, y, 3, 3, 0, k === 1 ? '#fff6d0' : '#ffcf4a'); } // little meadow flowers
  } },
  cherry: { r: 26, grip: 20, paint(c, k) {
    const [a, b, d] = W3(['#ff6a5a', '#d92036', '#7f0f2a'], ['#c5a4ff', '#7e4ad0', '#3f1f86'], ['#ffe27a', '#f5a623', '#b8641a'])[k];
    line(c, [-12, 12, -8, -8, 4, -24], '#4c7a34', 2.8); line(c, [14, 15, 12, -4, 4, -24], '#4c7a34', 2.8); flick(c, 4, -24, 27, -26, 0.24, 9, '#4db055'); line(c, [5, -24, 22, -25], 'rgba(255,255,255,.4)', 1);
    for (const [x, y] of [[-12, 15], [14, 18]]) { oval(c, x + 1, y + 2, 11.5, 11, 0, 'rgba(60,8,30,.25)'); oval(c, x, y, 11.2, 10.8, 0, rad(c, x - 4, y - 5, 18, a, b, d)); oval(c, x - 4, y - 4.6, 3, 2.2, -0.6, 'rgba(255,255,255,.9)'); }
  } },
  feather: { r: 34, grip: 20, paint(c, k) {
    const [a, b, d] = W3(['#6fe0d0', '#1fa3b0', '#124f7a'], ['#ff9a8a', '#e24a6a', '#7a1c5a'], ['#ffe27a', '#8fd05a', '#2f8a5a'])[k];
    c.save(); c.rotate(0.5);
    for (let i = 0; i < 26; i++) { const t = i / 25, y = 16 - t * 60, l = Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) * 17 + 2; for (const s of [-1, 1]) flick(c, 0, y, s * l, y - 10 - t * 5, s * 0.18, 3.2, t > 0.72 ? d : i % 3 ? b : a); }
    oval(c, 0, -34, 6, 9, 0, '#fff0b8'); oval(c, 0, -33, 3.6, 5.6, 0, d); line(c, [0, 26, 0.6, -4, 0, -44], '#fff6e0', 2); c.restore();
  } },
};
export const PRETTY_ORDER = ['bow', 'clip', 'flower', 'star', 'butterfly', 'crown', 'cherry', 'feather'];
