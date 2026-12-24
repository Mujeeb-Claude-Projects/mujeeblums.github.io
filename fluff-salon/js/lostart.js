/* Things that were lost in the hair. (0,0) is where they sit; they are about 50 units tall. */
import { TAU, seeded, curve, blob, oval, line, box, lin, rad, inside, flick, fur, grain } from './draw.js';

const eyes = (c, x, y, d, r = 3, up = 0) => { for (const s of [-1, 1]) { oval(c, x + s * d, y, r, r * 1.1, 0, '#22141f'); oval(c, x + s * d - r * 0.3, y - r * 0.4 - up, r * 0.34, r * 0.34, 0, '#fff'); } };
const smile = (c, x, y, w, col = '#5a2a30') => { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + w * 0.9, x + w, y); c.strokeStyle = col; c.lineWidth = 1.8; c.lineCap = 'round'; c.stroke(); };

/* sound: what it does when touched. alive: it blinks, hops about and looks pleased. */
export const LOST = {
  bird: { alive: true, sound: 'cheep', paint(c) {
    const r = seeded(4);
    blob(c, [-16, -8, -20, -26, -8, -42, 8, -42, 19, -28, 16, -8], lin(c, -14, -40, 16, -6, '#8fd8ff', '#3f9fe0', '#2467a8')); oval(c, -2, -18, 11, 11, 0, '#fff0d0'); flick(c, 17, -22, 29, -33, -0.2, 6, '#2467a8'); flick(c, 12, -26, 15, -9, 0.4, 6, '#2f7fc4');
    eyes(c, -4, -31, 6, 3); blob(c, [-4, -29, -13, -24, -4, -22, -1, -25], '#ffab36'); for (let i = 0; i < 3; i++) flick(c, 2 + i * 2, -41, 4 + i * 5, -52 + i * 2, 0.2, 2, '#3f9fe0');
    for (let i = 0; i < 74; i++) { const x = r(-25, 25); flick(c, x, r(-8, 6) + Math.abs(x) * -0.12, x + r(-18, 18), r(-9, 8), r(-0.3, 0.3), 1.5, ['#a9713a', '#d3a05a', '#7a4a24', '#ecc77f'][i % 4]); }
  } },
  snail: { alive: true, sound: 'pop', paint(c) {
    blob(c, [-30, 4, -32, -14, -27, -22, -20, -14, -16, -3, 20, -4, 32, 5, 10, 8, -20, 8], lin(c, 0, -22, 0, 8, '#ffe2b0', '#e0ac74')); for (const x of [-30, -23]) { line(c, [x + 2, -20, x - 1, -33], '#e8bc84', 3); oval(c, x - 1, -34, 3.6, 3.6, 0, '#22141f'); oval(c, x - 2, -35, 1.2, 1.2, 0, '#fff'); } smile(c, -27, -12, 3);
    oval(c, 4, -18, 21, 20, 0, rad(c, -3, -26, 34, '#ff9fc0', '#d94f8a', '#7f2360')); c.lineWidth = 3.6; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,236,214,.85)'; c.beginPath(); for (let i = 0; i < 46; i++) { const a = i * 0.27, q = 17 - i * 0.36; c.lineTo(4 + Math.cos(a) * q, -18 + Math.sin(a) * q); } c.stroke();
  } },
  brush: { sound: 'ding', paint(c) {
    c.save(); c.rotate(0.35); box(c, -5, -44, 10, 52, 5, lin(c, -5, 0, 5, 0, '#8ff0d8', '#2fb09a')); box(c, -6, -56, 12, 15, 4, '#2fb09a'); for (let i = 0; i < 4; i++) box(c, -18, -54 + i * 3.2, 13, 2.6, 1, i % 2 ? '#ffffff' : '#ff9fb0'); blob(c, [-20, -57, -10, -61, -6, -56, -9, -52, -18, -53], '#fff'); oval(c, -13, -58, 4, 3, 0, '#d9f3ff'); line(c, [-2.4, -36, -2.4, 2], 'rgba(255,255,255,.8)', 1.8); c.restore();
  } },
  frog: { alive: true, sound: 'croak', paint(c) {
    for (const s of [-1, 1]) blob(c, [s * 12, -12, s * 27, -16, s * 31, 0, s * 20, 7, s * 8, 4], lin(c, 0, -14, 0, 6, '#58b84a', '#2f7f3c'));
    blob(c, [-19, -4, -22, -20, -12, -34, 12, -34, 22, -20, 19, -4, 0, 5], lin(c, -14, -34, 16, 6, '#a8ec62', '#5fc24a', '#2f8f44')); oval(c, 0, -8, 13, 9, 0, '#e6f7ae');
    for (const s of [-1, 1]) { oval(c, s * 11, -36, 8, 8, 0, '#7fd450'); oval(c, s * 11, -37, 5.6, 5.8, 0, '#fffbe6'); oval(c, s * 10.4, -36.4, 3.4, 3.8, 0, '#22141f'); oval(c, s * 10.4 - 1.2, -38, 1.2, 1.2, 0, '#fff'); oval(c, s * 15, -20, 3.6, 2.4, 0, 'rgba(255,120,110,.6)'); for (let i = 0; i < 3; i++) oval(c, s * (15 + i * 5), 6, 3, 2.2, 0, '#58b84a'); }
    c.beginPath(); c.moveTo(-12, -23); c.quadraticCurveTo(0, -13, 12, -23); c.strokeStyle = '#1c5a30'; c.lineWidth = 2.2; c.lineCap = 'round'; c.stroke();
  } },
  sock: { sound: 'pop', paint(c) {
    const s = [-12, -48, 10, -48, 9, -18, 24, -8, 27, 4, 14, 9, -4, 4, -13, -10]; blob(c, s, lin(c, -10, -46, 20, 8, '#ff7a5a', '#d9452f')); inside(c, () => curve(c, s), () => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffe08a' : '#fff6e0'; c.fillRect(-20, -38 + i * 9, 34, 4.4); } oval(c, 25, 3, 12, 10, 0, '#2f8f86'); oval(c, -10, 0, 9, 9, 0, '#2f8f86'); }); box(c, -14, -52, 26, 9, 4, '#2f8f86'); line(c, [-8, -42, -8, -14], 'rgba(255,255,255,.4)', 2.4); oval(c, 5, -27, 4, 5, 0.3, '#7a2430');
  } },
  carrot: { sound: 'pop', paint(c) {
    c.save(); c.rotate(-0.4); for (const [x, b] of [[-9, 0.2], [0, 0], [9, -0.2], [-4, 0.1], [5, -0.1]]) flick(c, 0, -34, x * 1.6, -58 + Math.abs(x) * 0.6, b, 4, x % 2 ? '#3f9a45' : '#7ccf5a'); blob(c, [-12, -32, 0, -37, 12, -32, 10, -14, 3, 8, 0, 13, -3, 8, -10, -14], lin(c, -11, 0, 11, 0, '#ffb14a', '#f5812a', '#c9541a')); for (const [x, y, w] of [[-9, -24, 8], [2, -16, 7], [-6, -6, 6], [1, 1, 4]]) line(c, [x, y, x + w, y + 1.4], 'rgba(140,50,10,.5)', 1.6); c.restore();
  } },
  spoon: { sound: 'ding', paint(c) {
    c.save(); c.rotate(-0.3); box(c, -3, -30, 6, 40, 3, lin(c, -3, 0, 3, 0, '#ffffff', '#8fa4b6')); oval(c, 0, 9, 5, 5, 0, '#a9bccb'); oval(c, 0, -40, 12.5, 17, 0, lin(c, -10, -54, 10, -26, '#ffffff', '#c4d3df', '#6f879b')); oval(c, 1, -39, 8.6, 12.6, 0, lin(c, -8, -50, 8, -28, '#90a6b8', '#eef5fa')); oval(c, -4, -46, 2.4, 5, 0.3, '#fff'); c.restore();
  } },
  yarn: { sound: 'boing', paint(c) {
    for (const s of [-1, 1]) { c.save(); c.translate(0, -18); c.rotate(s * 0.7); box(c, -1.8, -36, 3.6, 62, 1.8, '#c98a4a'); oval(c, 0, -37, 4.4, 4.4, 0, s < 0 ? '#ff7a5a' : '#ffc83a'); c.restore(); }
    oval(c, 0, -14, 21, 20, 0, rad(c, -7, -22, 32, '#a4d8ff', '#4f8fe0', '#28489a')); for (let i = 0; i < 5; i++) { c.lineWidth = 2; c.strokeStyle = i % 2 ? 'rgba(210,236,255,.8)' : 'rgba(30,60,140,.45)'; c.beginPath(); c.ellipse(0, -14, 19, 6 + i * 2.8, 0.5 + i * 0.12, 0.2, 2.9); c.stroke(); c.beginPath(); c.ellipse(0, -14, 5 + i * 3, 19, 0.5, 3.4, 5.9); c.stroke(); } line(c, [16, 0, 28, 6, 22, 11, 34, 9], '#4f8fe0', 2.6);
  } },
  hedgehog: { alive: true, sound: 'snore', paint(c) {
    const r = seeded(5); blob(c, [-25, 2, -28, -14, -14, -34, 10, -34, 25, -14, 24, 3], '#6a4434'); fur(c, 90, () => { const a = r(-3.1, 0.05), q = r(6, 20); return [Math.cos(a) * q * 1.1, -8 + Math.sin(a) * q, a, r(12, 18)]; }, 1.9, ['#8a5a40', '#c99a6a', '#4f3028', '#e8c896'], r);
    blob(c, [-14, 4, -33, 2, -38, -4, -28, -14, -14, -16, -4, -4], lin(c, -30, -14, -10, 4, '#ffe6c2', '#e2b48a')); oval(c, -37, -4, 3.6, 3.2, 0, '#3a2030'); c.beginPath(); c.arc(-23, -7, 3.6, 0.2, 2.9); c.strokeStyle = '#3a2030'; c.lineWidth = 2; c.stroke(); oval(c, -19, -1, 3.4, 2.2, 0, 'rgba(255,120,110,.55)');
  } },
  penguin: { alive: true, sound: 'cheep', paint(c) {
    for (const s of [-1, 1]) { oval(c, s * 8, 5, 7, 3.6, s * 0.2, '#ff9a36'); flick(c, s * 16, -28, s * 25, -6, s * 0.3, 6, '#2f3f6a'); }
    blob(c, [-17, -4, -19, -26, -12, -44, 0, -49, 12, -44, 19, -26, 17, -4, 0, 5], lin(c, -14, -46, 14, 4, '#5a74b0', '#3a4a7c', '#232c54')); blob(c, [-12, -3, -13, -20, -10, -36, 0, -31, 10, -36, 13, -20, 12, -3, 0, 2], '#fffaf0'); eyes(c, 0, -34, 6, 2.8); blob(c, [-4, -30, 0, -32, 4, -30, 0, -24], '#ff9a36'); for (const s of [-1, 1]) oval(c, s * 9, -27, 3, 2, 0, 'rgba(255,120,130,.6)');
    blob(c, [-14, -20, 0, -15, 14, -20, 13, -14, 0, -9, -13, -14], '#ffc83a'); box(c, 5, -15, 7, 14, 2, '#e09a1c');
  } },
  lolly: { sound: 'ding', paint(c) { box(c, -3, -14, 6, 24, 3, '#e9c48a'); box(c, -13, -54, 26, 43, 12, '#ff8a5a'); inside(c, () => { c.beginPath(); c.roundRect(-13, -54, 26, 43, 12); }, () => { c.fillStyle = '#ffd34a'; c.fillRect(-13, -40, 26, 14); c.fillStyle = '#6fd06a'; c.fillRect(-13, -26, 26, 16); }); line(c, [-7, -45, -7, -20], 'rgba(255,255,255,.65)', 3.4); blob(c, [14, -58, 4, -56, 2, -48, 9, -46, 16, -50], '#fbe2a6'); } },
  teddy: { sound: 'squeak', paint(c) {
    const fur_ = (x, y, a, b) => lin(c, x - a, y - b, x + a, y + b, '#e2a566', '#b87436', '#8a4f24'); for (const s of [-1, 1]) { oval(c, s * 13, 2, 8, 6.4, s * 0.3, fur_(s * 13, 2, 8, 6)); oval(c, s * 14, 3, 4, 3.4, 0, '#f3d3a2'); oval(c, s * 17, -19, 5.4, 9, s * -0.7, fur_(s * 17, -19, 6, 9)); oval(c, s * 11, -46, 6.4, 6.4, 0, fur_(s * 11, -46, 6, 6)); oval(c, s * 11, -45.4, 3.4, 3.4, 0, '#f3d3a2'); }
    oval(c, 0, -10, 15, 15, 0, fur_(0, -10, 15, 15)); oval(c, 0, -8, 9, 9.6, 0, '#f3d3a2'); oval(c, 0, -34, 15, 13.4, 0, fur_(0, -34, 15, 13)); oval(c, 0, -29.6, 7.4, 5.8, 0, '#f7dfb6'); eyes(c, 0, -36, 6, 2.2); oval(c, 0, -32, 2.8, 2, 0, '#3a2030'); smile(c, 0, -29, 3); line(c, [-3, -12, 3, -6], 'rgba(120,70,30,.6)', 1.4); line(c, [3, -12, -3, -6], 'rgba(120,70,30,.6)', 1.4);
  } },
  ball: { sound: 'boing', paint(c) { oval(c, 0, -18, 19, 19, 0, rad(c, -6, -25, 30, '#eaff8a', '#b9e03a', '#7a9a1c')); c.lineWidth = 3; c.strokeStyle = '#fffbe6'; c.beginPath(); c.arc(-23, -18, 17, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(23, -18, 17, 2.24, 4.04); c.stroke(); const r = seeded(3); fur(c, 60, () => { const a = r(TAU), q = r(4, 18); return [Math.cos(a) * q, -18 + Math.sin(a) * q, a, 4]; }, 0.8, ['rgba(255,255,255,.4)', 'rgba(90,120,10,.35)'], r); } },
  duck: { alive: true, sound: 'squeak', paint(c) { blob(c, [-25, -12, -14, -22, 6, -18, 24, -28, 27, -10, 14, 5, -12, 5], lin(c, -10, -24, 10, 6, '#fff08a', '#ffcf2e', '#e09a14')); oval(c, -11, -33, 13.5, 13, 0, rad(c, -15, -38, 20, '#fff6a8', '#ffd63a')); blob(c, [-22, -32, -34, -31, -31, -25, -20, -25], '#ff8a2a'); oval(c, -14, -37, 2.6, 3, 0, '#22141f'); oval(c, -15, -38, 1, 1, 0, '#fff'); flick(c, 0, -14, 18, -14, -0.4, 8, '#f2b01e'); oval(c, -8, -29, 3.4, 2.4, 0, 'rgba(255,120,60,.5)'); } },
  slipper: { sound: 'pop', paint(c) { blob(c, [-30, 2, -28, -8, -6, -10, 26, -8, 33, 1, 22, 8, -20, 8], '#8a4a2a'); blob(c, [-30, -1, -31, -15, -14, -24, 4, -20, 8, -6, -4, 1], lin(c, -20, -24, 0, 0, '#d98ae0', '#8a4ab0')); oval(c, 14, -5, 16, 4, 0, '#ffe0ee'); const r = seeded(2); fur(c, 40, () => [r(-2, 9), r(-18, -4), r(-1, 1), 8], 2, ['#fff', '#ffe0ee'], r); oval(c, -20, -20, 7, 7, 0, '#fff6e0'); for (const s of [-1, 1]) oval(c, -20 + s * 5, -26, 2.6, 5, s * 0.3, '#fff6e0'); eyes(c, -20, -20, 2.6, 1.3); } },
  bee: { alive: true, sound: 'boing', paint(c) {
    const r = seeded(6); for (const [x, y, q] of [[-3, -40, -0.5], [9, -41, 0.35]]) { oval(c, x, y, 7, 13, q, 'rgba(226,246,255,.85)'); c.lineWidth = 1.4; c.strokeStyle = 'rgba(110,160,190,.7)'; c.stroke(); }
    const body = [-23, -16, -17, -29, 0, -34, 18, -27, 26, -14, 17, -2, 0, 3, -17, -3]; blob(c, body, lin(c, -14, -32, 14, 2, '#ffe57a', '#f7c22e', '#d08f18')); inside(c, () => curve(c, body), () => { for (const x of [-1, 13]) flick(c, x + 2, -38, x + 2, 8, -0.12, 9, '#4a2c30'); });
    fur(c, 90, () => { const a = r(TAU), q = r(0.55, 1); return [1 + Math.cos(a) * 21 * q, -15 + Math.sin(a) * 16 * q, a, r(4, 8)]; }, 1.2, ['rgba(255,246,190,.8)', 'rgba(120,70,20,.35)'], r);
    eyes(c, -15, -19, 4, 2.4); smile(c, -15, -12, 3); oval(c, -9, -13, 3, 2, 0, 'rgba(255,120,90,.6)'); for (const d of [-4, 3]) { line(c, [-14 + d, -27, -17 + d * 1.6, -36], '#4a2c30', 1.7); oval(c, -17 + d * 1.6, -37, 2.2, 2.2, 0, '#4a2c30'); }
  } },
  key: { sound: 'ding', paint(c) { c.save(); c.rotate(0.4); c.lineWidth = 7; c.strokeStyle = '#98641f'; oval(c, 0.8, -39, 11, 11); c.stroke(); c.lineWidth = 5; c.strokeStyle = lin(c, -12, -50, 12, -28, '#fff0b8', '#e0a83c'); oval(c, 0, -40, 11, 11); c.stroke(); box(c, -3, -29, 6, 38, 2, lin(c, -3, 0, 3, 0, '#ffe39a', '#b8772a')); box(c, 2, -3, 11, 5, 1.5, '#d99a34'); box(c, 2, 4, 8, 5, 1.5, '#d99a34'); c.restore(); } },
  baby: { alive: true, sound: 'cheep', paint(c) { const r = seeded(6); fur(c, 170, () => { const a = r(TAU), q = r(4, 14); return [Math.cos(a) * q, -20 + Math.sin(a) * q, a + r(-0.3, 0.3), r(10, 15)]; }, 1.5, ['#ffe98a', '#fff8d0', '#f4c53a', '#ffd95a'], r); oval(c, 0, -19, 9, 9, 0, '#ffd95a'); eyes(c, 0, -21, 3.8, 2.2); blob(c, [-2.6, -17.5, 0, -19, 2.6, -17.5, 0, -14.6], '#ff8a2a'); for (const s of [-1, 1]) line(c, [s * 4, 2, s * 5, 8, s * 9, 8], '#ee7a2c', 2.2); } },
};
/** Who is hiding what: a different one on each visit. */
export const HIDING = {
  lion: ['bird', 'snail', 'brush'], calf: ['frog', 'sock', 'carrot'], alpaca: ['spoon', 'yarn', 'hedgehog'],
  yeti: ['penguin', 'lolly', 'teddy'], dog: ['ball', 'duck', 'slipper'], puff: ['bee', 'key', 'baby'],
};
