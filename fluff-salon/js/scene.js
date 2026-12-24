/* The salon itself: where everything stands, and how it is painted. World units, y down, the customer's
   head at (0,0) when seated, floor from y = 212 to about 320. The cabinet of tools is laid out in pixels. */
import { TAU, mix, clamp, seeded, curve, blob, oval, line, box, lin, rad, inside, flick, grain, fur, rgb, hex, mixc } from './draw.js';

export const WALL_Y = 212, FLOOR_Y = 246, FLOOR_D = 66;

export function layout(W, H) {
  const side = W > H * 1.2 && H < 560;              // phone on its side: cabinet at the right
  let cab, cell, cols, rows;
  if (side) {
    cols = 2; rows = 5; cell = { w: Math.min(96, W * 0.115), h: H / 5 - 2 };
    cab = { x: W - cols * cell.w - 16, y: 0, w: cols * cell.w + 16, h: H };
  } else {
    cols = W >= 1000 ? 10 : 5; rows = 10 / cols;
    cell = { w: Math.min(W / cols - 2, cols === 10 ? 124 : 150), h: 0 };
    cell.h = clamp(H * (rows === 1 ? 0.17 : 0.115), 74, rows === 1 ? 126 : 142);
    const h = rows * cell.h + 16; cab = { x: 0, y: H - h, w: W, h };
  }
  const sc = side ? { w: cab.x, h: H } : { w: W, h: cab.y };
  const tall = sc.w < sc.h * 1.12;
  const above = tall ? 300 : 206;                  // room wanted over the head
  const s = Math.min(sc.w / (tall ? 424 : 560), sc.h / (above + 318), 1.9);
  const spare = sc.h - (above + 318) * s, cx = sc.w / 2 + (tall ? 0 : Math.min(60, sc.w * 0.04)), cy = sc.h - 318 * s - spare * 0.4;
  const L = { W, H, side, tall, cab, cell, cols, rows, sc, s, cx, cy };
  L.x0 = -cx / s; L.x1 = (sc.w - cx) / s; L.y0 = -cy / s; L.y1 = (sc.h - cy) / s;
  L.cells = [];
  const gx = (cab.w - cols * cell.w) / 2;
  for (let i = 0; i < 10; i++) L.cells.push({ x: cab.x + gx + (i % cols) * cell.w, y: cab.y + 10 + ((i / cols) | 0) * cell.h - (side ? 4 : 0), w: cell.w, h: cell.h });
  if (tall) {
    const signH = 42, winH = Math.min(128, 84 + (-L.y0 - 300) * 0.4);
    L.sign = { x: L.x0, y: L.y0, w: L.x1 - L.x0, h: signH };
    L.win = { x: L.x0 + 12, y: L.y0 + signH + 15, w: L.x1 - L.x0 - 24, h: winH };
    L.mirror = { x: Math.min(172, L.x1 - 46), y: 122, k: 0.96 };
    L.frames = [{ x: Math.max(-172, L.x0 + 46), y: 112, w: 66, h: 80 }];
    L.bell = { x: L.x0 + 30, y: L.win.y + L.win.h + 6 };
  } else {
    const room = -L.x0 - 190, w = clamp(room - 24, 120, 380), top = L.y0 + 16;
    L.win = { x: L.x0 + Math.max(16, (room - w) * 0.45), y: top + 50, w, h: w > 330 ? 152 : 164 };
    L.sign = { x: L.win.x - 10, y: top, w: w + 20, h: 46 };
    L.mirror = { x: 186, y: 118, k: 1.08 };
    const fr = []; const fx0 = 262, room2 = L.x1 - fx0 + 26, n = clamp(Math.floor(room2 / 104), 0, 4);
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) fr.push({ x: fx0 + i * 102 + (j ? 14 : 0) + (i % 2) * 6, y: -96 + j * 128 + ((i * 7 + j * 3) % 5) * 4, w: 78, h: 96 });
    L.frames = fr.length ? fr : [{ x: Math.min(196, L.x1 - 42), y: -70, w: 66, h: 80 }];
    L.bell = { x: L.win.x + L.win.w + 34, y: L.y0 + 4 };
  }
  // who waits where, inside the window
  const n = 5, wi = L.win, two = !tall && wi.w <= 330;
  L.seats = [];
  for (let i = 0; i < n; i++) {
    if (two) { const back = i >= 3; L.seats.push({ x: wi.x + wi.w * (back ? [0.31, 0.69][i - 3] : [0.175, 0.5, 0.825][i]), y: wi.y + wi.h - (back ? 66 : 4), k: wi.w / 560, back }); }
    else L.seats.push({ x: wi.x + wi.w * (0.105 + i * 0.1975), y: wi.y + wi.h - 6, k: Math.min(wi.w / 5 / 215, wi.h / 230) * (tall ? 1 : 1.32), back: false });
  }
  return L;
}

export const C = {
  wall: ['#0f4d54', '#125a60', '#17686c', '#0d454d'], grout: '#0a3840', halo: ['#1f7f7d', '#2b938c', '#1a7274'],
  red: '#d9452f', redDark: '#9f2a27', redLight: '#f27a55', cream: '#fff0cf', brass: '#e0a83c', brassDark: '#98641f', brassLight: '#ffe39a',
  floorA: '#c9e6d3', floorB: '#2f7f7b', plum: '#4a1c36', ink: '#33202b',
};

function tile(c, r, pts, colour, glaze = 1) {
  c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath();
  c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = colour; c.fillStyle = colour; c.fill(); c.stroke();
  if (glaze) {
    const mx = (pts[0] + pts[4]) / 2, my = (pts[1] + pts[5]) / 2, k = 0.74;
    const q = pts.map((v, i) => (i % 2 ? my + (v - my) * k : mx + (v - mx) * k));
    c.lineCap = 'round'; c.lineWidth = 1.6; c.strokeStyle = `rgba(190,245,235,${0.10 + r(0.12)})`;
    c.beginPath(); c.moveTo(q[6], mix(q[7], q[1], 0.5)); c.lineTo(q[0], q[1]); c.lineTo(mix(q[0], q[2], 0.7), mix(q[1], q[3], 0.7)); c.stroke();
    c.strokeStyle = 'rgba(2,24,32,.20)'; c.beginPath(); c.moveTo(q[2], mix(q[3], q[5], 0.3)); c.lineTo(q[4], q[5]); c.lineTo(mix(q[4], q[6], 0.8), mix(q[5], q[7], 0.8)); c.stroke();
  }
}

/** The painted room. Everything here stands still, so it is painted once per screen size. */
export function paintRoom(c, L) {
  const r = seeded(5), { x0, x1, y0, y1 } = L, X0 = x0 - 6, X1 = x1 + 6;
  c.fillStyle = C.grout; c.fillRect(X0, y0 - 6, X1 - X0, y1 - y0 + 12);
  // glazed wall tiles, none quite square
  const T = 38, jig = () => r(-1.3, 1.3);
  const col0 = Math.floor(X0 / T), col1 = Math.ceil(X1 / T), row0 = Math.floor((y0 - 6 - 6) / T);
  for (let j = row0; j * T + 6 < WALL_Y; j++) for (let i = col0; i < col1; i++) {
    const x = i * T, y = j * T + 6, base = mixc(rgb(C.wall[(r() * 4) | 0]), rgb('#17686c'), r(0.5));
    tile(c, r, [x + 3 + jig(), y + 3 + jig(), x + T - 3 + jig(), y + 3 + jig(), x + T - 3 + jig(), y + T - 3 + jig(), x + 3 + jig(), y + T - 3 + jig()], hex(base));
    if (r() < 0.055) motif(c, r, x + T / 2, y + T / 2);
  }
  // a great fan of tiles behind the chair, like a shell
  c.save(); c.beginPath(); c.rect(X0, y0 - 6, X1 - X0, WALL_Y + 6 - y0); c.clip();
  const hx = 0, hy = 24, R = 196;
  oval(c, hx, hy, R + 9, R + 9, 0, C.grout);
  let ri = 26;
  for (const [ro, n, k] of [[62, 10, 0], [98, 16, 1], [132, 24, 0], [164, 32, 1], [R, 40, 0]]) {
    for (let i = 0; i < n; i++) {
      const a0 = (i + (k ? 0.5 : 0)) / n * TAU + 0.02, a1 = a0 + TAU / n - 0.02 * 90 / ro, p = (a, d) => [hx + Math.cos(a) * d, hy + Math.sin(a) * d];
      const base = mixc(rgb(C.halo[(i + k) % 2 ? 0 : 1]), rgb(C.halo[2]), r(0.55));
      tile(c, r, [...p(a0, ri + 3), ...p(a0, ro - 2), ...p(a1, ro - 2), ...p(a1, ri + 3)], hex(base), 0);
      line(c, [...p(a0 + 0.02, ro - 7), ...p((a0 + a1) / 2, ro - 6), ...p(a1 - 0.03, ro - 7)], 'rgba(210,255,240,.13)', 1.6);
    }
    ri = ro;
  }
  c.restore();
  // brass ring around the fan
  c.lineWidth = 5; c.strokeStyle = C.brassDark; c.beginPath(); c.arc(hx, hy + 1.5, R + 6, Math.PI * 0.93, Math.PI * 2.07); c.stroke();
  c.lineWidth = 3.4; c.strokeStyle = lin(c, -R, -R, R, R, C.brassLight, C.brass, C.brassDark); c.beginPath(); c.arc(hx, hy, R + 6, Math.PI * 0.93, Math.PI * 2.07); c.stroke();
  // lamplight
  c.fillStyle = rad(c, -60, -90, 330, 'rgba(255,226,150,.34)', 'rgba(255,214,130,.10)', 'rgba(255,214,130,0)'); c.fillRect(X0, y0 - 6, X1 - X0, WALL_Y - y0 + 6);
  const vg = c.createLinearGradient(X0, 0, X1, 0); vg.addColorStop(0, 'rgba(4,22,34,.42)'); vg.addColorStop(0.22, 'rgba(4,22,34,0)'); vg.addColorStop(0.8, 'rgba(4,22,34,0)'); vg.addColorStop(1, 'rgba(4,22,34,.5)');
  c.fillStyle = vg; c.fillRect(X0, y0 - 6, X1 - X0, WALL_Y - y0 + 6);

  paintFloor(c, r, X0, X1, y1 + 8);
  // skirting board
  box(c, X0, WALL_Y - 24, X1 - X0, 24, 0, lin(c, 0, WALL_Y - 24, 0, WALL_Y, '#f05f3f', C.red, '#a92f28'));
  c.fillStyle = 'rgba(255,214,170,.55)'; c.fillRect(X0, WALL_Y - 24, X1 - X0, 2.2);
  c.fillStyle = 'rgba(90,16,24,.4)'; c.fillRect(X0, WALL_Y - 8, X1 - X0, 1.6);
  if (!L.tall) extras(c, r, L);
  grain(c, X0, y0 - 6, X1 - X0, y1 - y0 + 14, 0.11, 0.6);
}

function motif(c, r, x, y) { // little hand-painted tiles
  const s = 'rgba(150,226,210,.42)'; c.save(); c.translate(x, y); c.rotate(r(-0.2, 0.2));
  const k = (r() * 4) | 0;
  if (k === 0) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; oval(c, Math.cos(a) * 7, Math.sin(a) * 7, 4.4, 2.6, a, s); } oval(c, 0, 0, 2.6, 2.6, 0, 'rgba(255,214,120,.55)'); }
  else if (k === 1) { line(c, [-9, -6, 9, -6], s, 3); for (let i = 0; i < 6; i++) line(c, [-8 + i * 3.2, -5, -8 + i * 3.2, 6], s, 1.5); }
  else if (k === 2) { line(c, [-9, 4, -4, -6, 1, 4, 6, -6, 10, 2], s, 2.2); line(c, [-9, 10, -4, 0, 1, 10, 6, 0, 10, 8], s, 2.2); }
  else { line(c, [-7, 9, 6, -9], s, 2); line(c, [7, 9, -6, -9], s, 2); oval(c, -8, 10, 3, 3); c.strokeStyle = s; c.stroke(); oval(c, 8, 10, 3, 3); c.stroke(); }
  c.restore();
}

function paintFloor(c, r, X0, X1, yb) {
  const vy = -190, y0 = WALL_Y;                    // vanishing height
  c.fillStyle = '#1f5f60'; c.fillRect(X0, y0, X1 - X0, yb - y0);
  const rows = [y0]; for (let h = 13; rows[rows.length - 1] < yb + 30; h *= 1.23) rows.push(rows[rows.length - 1] + h);
  const W = 62, at = (i, y) => i * W * (y - vy) / (300 - vy);
  const n = Math.ceil(Math.max(-X0, X1) / (W * (y0 - vy) / (300 - vy))) + 1;
  for (let j = 0; j < rows.length - 1; j++) for (let i = -n; i < n; i++) {
    const a = rows[j], b = rows[j + 1], light = (i + j) & 1;
    const base = mixc(rgb(light ? C.floorA : C.floorB), rgb(light ? '#a5cfbf' : '#25696a'), r(0.8)), w = () => r(-1, 1);
    c.beginPath(); c.moveTo(at(i, a) + 0.7 + w(), a + 0.6); c.lineTo(at(i + 1, a) - 0.7 + w(), a + 0.6); c.lineTo(at(i + 1, b) - 0.9 + w(), b - 0.6); c.lineTo(at(i, b) + 0.9 + w(), b - 0.6); c.closePath();
    c.fillStyle = hex(base); c.fill();
    if (light) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(at(i, b) + 4, b - 3); c.lineTo(at(i, a) + 3, a + 3); c.lineTo(mix(at(i, a), at(i + 1, a), 0.6), a + 3); c.stroke(); }
  }
  c.fillStyle = lin(c, 0, y0, 0, y0 + 44, 'rgba(6,30,40,.55)', 'rgba(6,30,40,0)'); c.fillRect(X0, y0, X1 - X0, 44);
  c.fillStyle = rad(c, -30, 262, 260, 'rgba(255,236,180,.32)', 'rgba(255,236,180,0)'); c.fillRect(X0, y0, X1 - X0, yb - y0);
  // shadow under the chair
  c.save(); c.translate(14, 283); c.scale(1, 0.2); c.fillStyle = rad(c, 0, 0, 150, 'rgba(6,34,44,.62)', 'rgba(6,34,44,.36)', 'rgba(6,34,44,0)'); c.beginPath(); c.arc(0, 0, 150, 0, TAU); c.fill(); c.restore();
}

/** Things for a wide room: a lamp, a plant. */
function extras(c, r, L) {
  if (L.x1 > 330) { // tall plant at the right
    const x = L.x1 - 58, y = 262;
    c.save(); c.translate(x, y);
    c.save(); c.scale(1, 0.22); oval(c, 8, 10, 60, 60, 0, 'rgba(6,34,44,.4)'); c.restore();
    for (let i = 0; i < 15; i++) {
      const a = -1.57 + (i - 7) * 0.2 + r(-0.08, 0.08), l = r(96, 168), ex = Math.cos(a) * l * 0.8, ey = -44 + Math.sin(a) * l;
      const g = ['#2f9a63', '#1f7d57', '#49b56b', '#176a50'][i % 4];
      flick(c, 0, -40, ex, ey, (i - 7) * 0.035, 14, g); line(c, [0, -40, ex * 0.5 + (i - 7) * 1.4, (ey - 40) / 2 + 2, ex, ey], 'rgba(200,255,190,.25)', 1.2);
    }
    blob(c, [-30, -44, 30, -44, 24, 2, 0, 8, -24, 2], lin(c, -30, 0, 30, 0, '#ffd27a', '#f0a93a', '#b8701f'));
    oval(c, 0, -44, 31, 7, 0, '#6a3b22'); c.lineWidth = 4; c.strokeStyle = '#ffdc93'; oval(c, 0, -44, 31, 7); c.stroke();
    for (let i = -2; i < 3; i++) line(c, [i * 11, -30, i * 9.5, -8], 'rgba(150,80,20,.4)', 3);
    c.restore();
  }
}

/** The street outside the window. */
export function paintStreet(c, w) {
  const { x, y, w: W, h } = w, r = seeded(8);
  inside(c, () => { c.beginPath(); c.roundRect(x, y, W, h, 14); }, () => {
    c.fillStyle = lin(c, 0, y, 0, y + h, '#9fdcf0', '#cdeedd', '#fdf0b8'); c.fillRect(x, y, W, h);
    oval(c, x + W * 0.8, y + h * 0.28, h * 0.13, h * 0.13, 0, '#fff6cf');
    const k = h / 100;
    for (let i = 0, bx = x - 10; bx < x + W; i++) { // houses across the road
      const bw = r(34, 54) * k, bh = r(38, 62) * k, col = ['#f3b48c', '#e98f7a', '#f6d38a', '#a7d3c4', '#f1c0b5'][i % 5];
      box(c, bx, y + h - bh, bw, bh + 4, 0, col);
      c.beginPath(); c.moveTo(bx - 3, y + h - bh); c.lineTo(bx + bw / 2, y + h - bh - 15 * k); c.lineTo(bx + bw + 3, y + h - bh); c.closePath(); c.fillStyle = ['#c65c4c', '#8c4a63', '#5a8f8c'][i % 3]; c.fill();
      for (let q = 0; q < 2; q++) box(c, bx + bw * (0.2 + q * 0.36), y + h - bh + 9 * k, bw * 0.2, 11 * k, 2, 'rgba(255,250,224,.85)');
      bx += bw + 2;
    }
    for (let i = 0; i < 5; i++) { const tx = x + W * (0.1 + i * 0.21) + r(-8, 8), th = r(15, 23) * k; oval(c, tx, y + h - th, th * 0.9, th, 0, i % 2 ? '#6fbf8b' : '#54a97e'); }
    c.fillStyle = 'rgba(255,248,220,.34)'; c.fillRect(x, y, W, h);
  });
}

/** Frame, bars and sill, painted over whoever is looking in. */
export function paintWindow(c, w) {
  const { x, y, w: W, h } = w;
  inside(c, () => { c.beginPath(); c.roundRect(x, y, W, h, 14); }, () => { // reflections
    c.globalAlpha = 0.20; c.fillStyle = '#fff';
    for (const [a, b] of [[0.04, 0.07], [0.13, 0.025], [0.62, 0.05]]) { c.beginPath(); c.moveTo(x + W * a + h * 0.4, y); c.lineTo(x + W * (a + b) + h * 0.4, y); c.lineTo(x + W * (a + b) - h * 0.2, y + h); c.lineTo(x + W * a - h * 0.2, y + h); c.fill(); }
    c.globalAlpha = 1;
    c.lineWidth = 10; c.strokeStyle = 'rgba(20,20,40,.28)'; c.beginPath(); c.roundRect(x + 2, y + 3, W, h, 14); c.stroke();
  });
  const frame = (o, col, lw) => { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.roundRect(x - o, y - o, W + 2 * o, h + 2 * o, 14 + o); c.stroke(); };
  frame(4, C.redDark, 11); frame(4.5, lin(c, x, y, x, y + h, '#f26a48', C.red, '#b8352b'), 8); frame(7, 'rgba(255,205,160,.55)', 1.6);
  box(c, x - 12, y + h + 1, W + 24, 11, 5, lin(c, 0, y + h, 0, y + h + 11, '#ffefc9', '#eac58a', '#c08c4d'));
  c.fillStyle = 'rgba(6,24,34,.28)'; c.beginPath(); c.roundRect(x - 6, y + h + 12, W + 14, 6, 3); c.fill();
}

/** The shop sign: letters that have been to the wrong end of a hairdryer. */
export function paintSign(c, S, font, tall) {
  const { x, y, w, h } = S, r = seeded(12);
  if (tall) { // a striped blind along the top edge
    const n = 11, sw = w / n;
    c.fillStyle = 'rgba(4,24,34,.35)'; c.fillRect(x, y, w, h + 4);
    for (let i = 0; i < n; i++) {
      const sx = x + i * sw; c.beginPath(); c.moveTo(sx, y - 8); c.lineTo(sx + sw + 0.5, y - 8); c.lineTo(sx + sw + 0.5, y + h - 10); c.arc(sx + sw / 2, y + h - 10, sw / 2, 0, Math.PI); c.closePath();
      c.fillStyle = i % 2 ? lin(c, 0, y, 0, y + h, '#e9d3a2', C.cream, '#f3dba8') : lin(c, 0, y, 0, y + h, '#b8352b', '#e0502f', '#b8352b'); c.fill();
    }
    c.fillStyle = 'rgba(70,12,30,.16)'; c.fillRect(x, y + h - 12, w, 2);
  } else {
    box(c, x + 2, y + 4, w, h, 16, 'rgba(4,24,34,.4)');
    box(c, x, y, w, h, 16, lin(c, x, y, x, y + h, '#ef6040', C.red, '#a92f28')); c.lineWidth = 2; c.strokeStyle = 'rgba(255,214,160,.7)'; c.beginPath(); c.roundRect(x + 4, y + 4, w - 8, h - 8, 12); c.stroke();
  }
  const text = 'Fluff salon', gap = tall ? 52 : 0; c.font = `100px ${font}`; const size = Math.min(h * 0.88, (w - gap - 22) / (c.measureText(text).width / 100 + 0.55));
  furryText(c, text, x + (w - gap) / 2, y + (tall ? h * 0.46 : h / 2), size, font, r);
}
/** Letters with a coat: a solid letter underneath, and short fur that follows it and sticks out a little at the edges. */
function furryText(c, text, x, y, size, font, r) {
  const k = 4, m = document.createElement('canvas'), g = m.getContext('2d', { willReadFrequently: true }); c.save(); c.translate(x, y);
  g.font = `${size * k}px ${font}`; g.letterSpacing = `${size * k * 0.05}px`; const tw = g.measureText(text).width; m.width = Math.ceil(tw + 40 * k); m.height = Math.ceil(size * 1.9 * k);
  g.font = `${size * k}px ${font}`; g.letterSpacing = `${size * k * 0.05}px`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, m.width / 2, m.height / 2);
  const d = g.getImageData(0, 0, m.width, m.height).data, on = (px, py) => px >= 0 && py >= 0 && px < m.width && py < m.height && d[(((py | 0) * m.width + (px | 0)) * 4) + 3] > 100;
  c.font = `${size}px ${font}`; c.letterSpacing = `${size * 0.05}px`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = size * 0.26; c.strokeStyle = '#5c1526'; c.strokeText(text, size * 0.02, size * 0.05); c.fillStyle = '#d99a2e'; c.fillText(text, 0, 0);
  const pts = []; for (let py = 0; py < m.height; py += 3) for (let px = 0; px < m.width; px += 3) if (on(px, py)) pts.push([px + r(-1.4, 1.4), py + r(-1.4, 1.4)]);
  for (const [cols, len, w] of [[['#c8872a', '#e0a63c'], 0.15, 0.030], [['#ffe08a', '#fff1be', '#f7c558', '#fffbe6'], 0.12, 0.024]]) for (const [px, py] of pts) {
    if (r() < 0.25) continue; const a = -2.1 + Math.sin(px * 0.017) * 0.6 + r(-0.5, 0.5), l = size * len * r(0.7, 1.4), X = (px - m.width / 2) / k, Y = (py - m.height / 2) / k;
    flick(c, X, Y, X + Math.cos(a) * l, Y + Math.sin(a) * l, r(-0.25, 0.25), w * size, cols[(r() * cols.length) | 0]);
  }
  c.restore();
}

/** Lacquered cabinet with ten pigeonholes, in pixels. */
export function paintCabinet(c, L) {
  const { cab, cells, side } = L, r = seeded(31), { x, y, w, h } = cab;
  c.fillStyle = 'rgba(4,24,34,.45)'; side ? c.fillRect(x - 5, y, 6, h) : c.fillRect(x, y - 5, w, 6);
  c.fillStyle = side ? lin(c, x, 0, x + w, 0, '#e4532f', '#c93c2c', '#a93029') : lin(c, 0, y, 0, y + h, '#e4532f', '#c93c2c', '#9c2a28'); c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,190,140,.75)'; side ? c.fillRect(x, y, 2.4, h) : c.fillRect(x, y, w, 2.4);
  c.strokeStyle = 'rgba(120,24,30,.22)'; c.lineWidth = 1.2; // brush marks in the lacquer
  for (let i = 0; i < 60; i++) { const px = x + r(w), py = y + r(h), l = r(20, 90); c.beginPath(); c.moveTo(px, py); side ? c.lineTo(px + r(-1, 1), py + l) : c.lineTo(px + l, py + r(-1, 1)); c.stroke(); }
  for (const q of cells) {
    const m = 4, X = q.x + m, Y = q.y + m, Wd = q.w - m * 2, Hd = q.h - m * 2, rr = Math.min(18, Wd * 0.2);
    box(c, X - 1.5, Y - 2.5, Wd + 3, Hd + 4, rr + 2, '#7a1f26'); box(c, X - 0.5, Y, Wd + 1, Hd + 2.5, rr + 1, 'rgba(255,170,120,.7)');
    box(c, X, Y, Wd, Hd, rr, lin(c, 0, Y, 0, Y + Hd, '#e9b866', '#fbe2a6', '#ffefc6'));
    inside(c, () => { c.beginPath(); c.roundRect(X, Y, Wd, Hd, rr); }, () => {
      c.fillStyle = lin(c, 0, Y, 0, Y + Hd * 0.35, 'rgba(126,60,20,.5)', 'rgba(126,60,20,0)'); c.fillRect(X, Y, Wd, Hd * 0.35);
      c.fillStyle = lin(c, X, 0, X + Wd * 0.16, 0, 'rgba(126,60,20,.26)', 'rgba(126,60,20,0)'); c.fillRect(X, Y, Wd * 0.2, Hd);
      c.fillStyle = 'rgba(190,120,50,.32)'; c.fillRect(X, Y + Hd * 0.86, Wd, Hd * 0.14); c.fillStyle = 'rgba(255,250,226,.7)'; c.fillRect(X, Y + Hd * 0.855, Wd, 1.4);
    });
  }
  grain(c, x, y, w, h, 0.1, 0.6);
}

/* ---------- the chair ---------- */
export function paintChairBack(c) {
  // column and foot
  const brass = lin(c, -20, 0, 20, 0, C.brassLight, C.brass, C.brassDark);
  box(c, -11, 200, 22, 78, 5, brass); c.fillStyle = 'rgba(80,40,10,.28)'; for (const y of [214, 226, 238]) c.fillRect(-11, y, 22, 2.4);
  blob(c, [-66, 280, -40, 270, 0, 267, 40, 270, 66, 280, 48, 291, 0, 295, -48, 291], lin(c, -60, 268, 60, 292, C.brassLight, C.brass, '#7d4d18'));
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,250,220,.7)'; c.beginPath(); c.ellipse(0, 279, 58, 9, 0, Math.PI * 1.02, Math.PI * 1.6); c.stroke();
  line(c, [11, 250, 54, 246, 66, 236], '#8a5a1c', 7); line(c, [11, 248.5, 54, 244.5, 66, 234.5], C.brass, 4); oval(c, 68, 233, 7, 5, -0.6, C.red);
  // back
  const back = [-92, 40, -76, 8, -40, -6, 0, -10, 40, -6, 76, 8, 92, 40, 96, 120, 90, 196, -90, 196, -96, 120];
  blob(c, back.map((v, i) => (i % 2 ? v + 4 : v * 1.02 + 3)), 'rgba(4,22,32,.35)');
  blob(c, back, lin(c, -90, 0, 90, 190, '#f2704a', C.red, '#9c2827'));
  inside(c, () => curve(c, back), () => {
    blob(c, [110, 0, 66, 40, 72, 150, 60, 210, 120, 210], 'rgba(100,14,34,.34)');
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,190,150,.4)'; curve(c, back.map((v, i) => (i % 2 ? (v - 100) * 0.9 + 101 : v * 0.88))); c.stroke();
    for (const [x, y] of [[-46, 60], [0, 52], [46, 60], [-50, 112], [0, 108], [50, 112]]) {
      for (const [dx, dy] of [[-24, 20], [24, 20], [-24, -20], [24, -20]]) flick(c, x, y, x + dx, y + dy, 0.12, 1.6, 'rgba(110,18,34,.4)');
      oval(c, x, y, 5, 5, 0, '#a72c2a'); oval(c, x - 1.4, y - 1.6, 2, 1.6, 0, 'rgba(255,200,170,.8)');
    }
  });
  // seat
  const seat = [-92, 186, -60, 178, 60, 178, 92, 186, 98, 202, 86, 216, 0, 220, -86, 216, -98, 202];
  blob(c, seat, lin(c, 0, 178, 0, 220, '#ee6643', C.red, '#8e2426'));
  line(c, [-92, 207, 0, 212, 92, 207], C.brassDark, 4); line(c, [-92, 205.8, 0, 210.8, 92, 205.8], C.brassLight, 1.8);
  // arms
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    line(c, [104, 132, 110, 168, 98, 198], C.brassDark, 9); line(c, [103, 132, 109, 168, 97, 198], s < 0 ? C.brassLight : C.brass, 5);
    blob(c, [84, 116, 104, 108, 124, 114, 130, 126, 118, 137, 94, 138, 82, 130], lin(c, 0, 108, 0, 138, s < 0 ? '#fb8a61' : '#ea6242', C.red, '#8e2426'));
    c.restore();
  }
  grain(c, -140, -14, 280, 316, 0.13);
}
/** The chair from behind, for the moment in a spin when it hides everybody. */
export function paintChairRear(c) {
  const back = [-96, 40, -80, 6, -42, -12, 0, -17, 42, -12, 80, 6, 96, 40, 102, 130, 96, 212, 0, 220, -96, 212, -102, 130];
  blob(c, back, lin(c, -96, 0, 96, 200, '#e8603f', '#c23a2b', '#84211f'));
  inside(c, () => curve(c, back), () => {
    blob(c, [-60, 60, 0, 44, 60, 60, 70, 130, 58, 184, 0, 194, -58, 184, -70, 130], lin(c, 0, 50, 0, 190, C.brassLight, C.brass, C.brassDark));
    blob(c, [-48, 70, 0, 57, 48, 70, 57, 130, 46, 174, 0, 182, -46, 174, -57, 130], '#b23529');
    c.save(); c.translate(0, 120); for (let i = 0; i < 3; i++) flick(c, -26 + i * 10, 26, 14 + i * 8, -30 + i * 6, -0.5, 6, '#ffd98c'); c.restore();
  });
  for (const s of [-1, 1]) blob(c, [s * 90, 116, s * 112, 110, s * 132, 122, s * 122, 138, s * 94, 138], '#a83029');
  grain(c, -140, -20, 280, 250, 0.13);
}

/* ---------- bodies and capes ---------- */
/** q: leg (walking phase), sit 0..1, bare (no cape on yet), kick (ticklish feet), t */
export function paintBody(c, A, q) {
  const f = A.fur, sit = q.sit, id = A.id;
  if (id === 'puff') { // two legs, that is all
    const y = 36, l = mix(40, 34, sit);
    for (const s of [-1, 1]) {
      const sw = sit ? Math.sin(q.t * 2.4 + s) * 3 : Math.sin(q.leg + (s > 0 ? Math.PI : 0)) * 12, up = sit ? 0 : Math.max(0, Math.cos(q.leg + (s > 0 ? Math.PI : 0))) * 8;
      const fx = s * 13 + sw, fy = y + l - up;
      line(c, [s * 11, y - 6, s * 12 + sw * 0.4, y + l * 0.5, fx, fy], '#d5611f', 5); line(c, [s * 10.2, y - 6, s * 11.2 + sw * 0.4, y + l * 0.5, fx - 1, fy], '#ff9d45', 2);
      for (const d of [-0.7, 0, 0.7]) line(c, [fx, fy, fx + Math.sin(d) * 13, fy + 4 + Math.cos(d) * 6], '#ee7a2c', 5.4);
    }
    return;
  }
  const k = A.cape.w || 1, legL = mix(64, 34, sit), hip = 196, walk = (s) => (sit ? 0 : Math.sin(q.leg + (s > 0 ? Math.PI : 0)));
  const swing = (s) => (sit ? Math.sin(q.t * (id === 'dog' ? 7 : 1.7) + (s > 0 ? 1.4 : 0)) * (id === 'dog' ? 6 : 2.5) : 0) + (q.kick || 0) * Math.sin(q.t * 26 + s) * 8;
  if (id === 'dog' || id === 'lion') { // tail
    const w = Math.sin(q.t * (id === 'dog' ? 16 : 3)) * (id === 'dog' ? 20 : 10);
    if (id === 'dog') { blob(c, [70, 170, 112, 150 + w * 0.3, 132 + w * 0.4, 118 + w, 146 + w * 0.3, 122 + w, 140, 156 + w * 0.4, 110, 186, 74, 194], lin(c, 70, 120, 140, 190, '#ffffff', '#b8b4c0')); const r = seeded(9); fur(c, 34, () => { const u = r(); return [mix(100, 138, u) + r(-9, 9), mix(172, 126 + w, u) + r(-10, 10), mix(-0.4, -1.3, u) + r(-0.5, 0.5), r(14, 24)]; }, 2.6, ['#ffffff', '#e6e2ea', '#c9c5d2'], r); }
    else { line(c, [66, 186, 112, 196, 138, 170 + w, 146, 138 + w], f.dark, 9); line(c, [66, 185, 112, 194, 137, 169 + w, 145, 138 + w], f.main, 6); const r = seeded(9); fur(c, 60, () => [145 + r(-5, 5), 140 + w + r(-6, 8), -1.35 + r(-0.75, 0.75) + w * 0.01, r(16, 36)], 3.4, ['#8a3a16', '#a5481a', '#d97a22', '#6a2912'], r); }
  }
  for (const s of [-1, 1]) { // legs and feet
    const wk = walk(s), x = s * 34 * k + swing(s) * 0.6, y = hip + legL - Math.max(0, wk) * 16, up = sit ? 0 : wk;
    line(c, [s * 32 * k, hip - 22, s * 33 * k, hip + legL * 0.4 - up * 5, x, y - 4], f.dark, 33 * k); line(c, [s * 32 * k - 2, hip - 22, s * 33 * k - 2, hip + legL * 0.4 - up * 5, x - 2, y - 5], f.main, 28 * k);
    foot(c, A, x, y, s, sit, swing(s));
  }
  const torso = [-26, 56, -56 * k, 84, -72 * k, 140, -70 * k, 190, -36, 212, 36, 212, 70 * k, 190, 72 * k, 140, 56 * k, 84, 26, 56];
  if (q.bare) {
    blob(c, torso, lin(c, -60, 60, 60, 210, f.main, f.main, f.dark));
    oval(c, -4, 150, 42 * k, 48, 0, id === 'dog' || id === 'alpaca' ? 'rgba(255,255,255,.4)' : 'rgba(255,240,206,.38)');
    for (const s of [-1, 1]) { const sw = walk(s) * 14; line(c, [s * 56 * k, 92, s * 78 * k, 126, s * 72 * k + sw, 160], f.dark, 27); line(c, [s * 56 * k - 1.5, 92, s * 78 * k - 1.5, 126, s * 72 * k + sw - 1.5, 159], f.main, 22); }
    const r = seeded(q.t * 0 + 3);
    fur(c, 46, () => { const s = r() < 0.5 ? -1 : 1, y = r(90, 200); return [s * mix(58, 70, (y - 90) / 110) * k, y, 1.57 - s * 0.5, r(10, 18)]; }, 2.6, [f.main, f.dark], r);
  }
}

function foot(c, A, x, y, s, sit, sw) {
  const id = A.id, p = A.fur.paw; c.save(); c.translate(x, y); c.rotate(sw * 0.03 + s * 0.08);
  if (id === 'calf' || id === 'alpaca') { // cloven hooves
    for (const d of [-1, 1]) blob(c, [d * 1.5, -12, d * 13, -12, d * 17, 4, d * 13, 11, d * 2, 11], lin(c, 0, -12, 0, 12, id === 'calf' ? '#6d4a4c' : '#8f6660', p));
    fur(c, 14, (i) => [(i - 7) * 2.4, -14, 1.57, 9], 2.4, [A.fur.main, A.fur.dark], seeded(4));
  } else {
    const w = id === 'yeti' ? 27 : 22, b = lin(c, 0, -14, 0, 16, p, A.fur.main);
    blob(c, [-w, 2, -w * 0.8, -12, 0, -17, w * 0.8, -12, w, 2, w * 0.7, 13, 0, 15, -w * 0.7, 13], b);
    const pad = { lion: '#b5634a', yeti: '#4a57a8', dog: '#6d6374' }[id];
    oval(c, 0, 3, w * 0.42, 6.4, 0, pad); for (const d of [-1, 0, 1]) oval(c, d * w * 0.44, -7 + Math.abs(d) * 2, 3.6, 4.2, d * 0.3, pad);
    if (id !== 'lion') fur(c, 13, (i) => [(i - 6) * w / 7.4, -21 + Math.abs(i - 6) * 0.9, 1.57 + (6 - i) * 0.09, 8.5], 3.4, [A.fur.main, p], seeded(6)); // fluff around the ankle
  }
  c.restore();
}

export function paintCape(c, A) {
  const K = A.cape, w = K.w || 1, ny = K.y || 0;
  c.save();
  const hem = [], n = 9;
  for (let i = 0; i <= n; i++) { const u = 1 - i / n * 2; hem.push(u * 112 * w, 206 + (i % 2 ? 7 : -3) - Math.abs(u) * 6); }
  const shape = [-24, 58 + ny, -48 * w, 72 + ny * 0.8, -76 * w, 98 + ny * 0.4, -98 * w, 150, ...hem.slice().reverse().reduce((a, v, i, h) => (i % 2 ? a : [...a, h[i + 1], v]), []), 98 * w, 150, 76 * w, 98 + ny * 0.4, 48 * w, 72 + ny * 0.8, 24, 58 + ny];
  blob(c, shape.map((v, i) => (i % 2 ? v + 5 : v + 3)), 'rgba(50,8,30,.25)');
  blob(c, shape, lin(c, -90, 60, 100, 200, K.main, K.main, K.dark));
  inside(c, () => curve(c, shape), () => {
    const ink = K.ink, top = 60 + ny;
    if (K.pattern === 'stripes') for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(i * 6 - 2, top); c.lineTo(i * 6 + 2, top); c.lineTo(i * 25 * w + 7, 230); c.lineTo(i * 25 * w - 7, 230); c.fillStyle = ink; c.fill(); }
    if (K.pattern === 'spots') { const r = seeded(17); for (let j = 0; j < 6; j++) for (let i = -5; i <= 5; i++) oval(c, (i + (j % 2) / 2) * (12 + j * 3.2) * w * 1.5 + r(-2, 2), top + 22 + j * 23 + r(-2, 2), 5.2 + r(1.6), 5 + r(1.4), 0, ink); }
    if (K.pattern === 'checks') { c.globalAlpha = 0.55; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(i * 5 - 1.5, top); c.lineTo(i * 5 + 1.5, top); c.lineTo(i * 20 * w + 4.5, 230); c.lineTo(i * 20 * w - 4.5, 230); c.fillStyle = ink; c.fill(); } for (let j = 0; j < 7; j++) line(c, [-120, top + 24 + j * 20, 0, top + 34 + j * 20, 120, top + 24 + j * 20], ink, 6); c.globalAlpha = 1; }
    if (K.pattern === 'zigzag') for (let j = 0; j < 5; j++) { const p = []; for (let i = -8; i <= 8; i++) p.push(i * 16 * w, top + 26 + j * 27 + (i % 2 ? 8 : -4)); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = ink; c.stroke(); }
    // folds
    for (const [x, b, a] of [[-70, -0.14, 0.2], [-40, -0.08, 0.16], [-8, 0.02, 0.13], [26, 0.07, 0.2], [58, 0.12, 0.26], [84, 0.15, 0.3]]) flick(c, x * 0.36 * w, top + 12, x * 1.16 * w, 216, b, 7, `rgba(60,10,46,${a})`);
    for (const [x, b] of [[-56, -0.1], [-24, -0.04], [12, 0.04]]) flick(c, x * 0.36 * w, top + 12, x * 1.16 * w, 212, b, 4, 'rgba(255,255,255,.28)');
    blob(c, [120, 60, 84, 100, 96, 170, 92, 220, 130, 220], 'rgba(60,10,46,.2)');
  });
  grain(c, -130, 40, 260, 200, 0.14);
  c.restore();
}
export function paintCollar(c, A) { // a ruffle that sits over the neck
  if (!A.cape) return;
  const w = A.cape.w || 1, y = 62 + (A.cape.y || 0), n = 13;
  for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, x = u * 40 * w, yy = y + 9 - u * u * 12; oval(c, x + 1.5, yy + 3, 9.5, 10, 0, 'rgba(50,8,30,.25)'); }
  for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, x = u * 40 * w, yy = y + 9 - u * u * 12; oval(c, x, yy, 9, 10, 0, lin(c, x - 8, yy - 9, x + 8, yy + 9, '#ffffff', '#f4ead9', '#c9b8b4')); line(c, [x - 2, yy - 6, x - 1, yy + 5], 'rgba(120,90,110,.28)', 1.6); }
}
/** Cushions, so that the smallest customer can be reached. */
export function paintBooster(c) {
  const pile = [[176, 84, 24, '#2f8f86', '#1c6a68'], [146, 74, 21, '#f6c24b', '#c98a22'], [118, 62, 19, '#8a4b8f', '#5c2c66']];
  for (const [y, w, h, a, b] of pile) {
    blob(c, [-w, y, -w * 0.9, y - h * 0.72, 0, y - h * 0.86, w * 0.9, y - h * 0.72, w, y, w * 0.9, y + h * 0.6, 0, y + h * 0.72, -w * 0.9, y + h * 0.6], lin(c, -w, y - h, w * 0.6, y + h, a, a, b));
    line(c, [-w * 0.97, y + 2, 0, y + 5, w * 0.97, y + 2], 'rgba(255,244,214,.75)', 2.4);
    oval(c, -w * 0.4, y - h * 0.45, w * 0.3, 3.6, -0.06, 'rgba(255,255,255,.28)');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) flick(c, s * w * 0.97, y + 2, s * (w + 11), y + 5 + i * 3, 0.1, 1.5, '#ffe9b8');
  }
  grain(c, -110, 90, 220, 120, 0.13);
}
