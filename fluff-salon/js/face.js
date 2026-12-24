/* Eyes, lids, brows and mouths, shared by all the customers. Each face passes its own shapes and colours. */
import { TAU, clamp, mix, curve, oval, line, flick, lin, rad } from './draw.js';

export const INK = '#33202b';

/** A neutral expression. Everything that moves in a face is one of these numbers. */
export const blankFace = () => ({
  turn: 0, nod: 0, lookX: 0, lookY: 0, blinkL: 0, blinkR: 0, wide: 0, happy: 0, squint: 0, sleepy: 0,
  browL: 0, browR: 0, worry: 0, open: 0, round: 0, smile: 0.4, tongue: 0, puff: 0, earL: 0, earR: 0, blush: 0, shine: 0, t: 0,
});

/**
 * One eye. side: -1 left, 1 right.
 * o: rx, ry, white, iris, rim, irisR, pupil (0..1 of the iris), lid, lidDark, lash (count), rest (how far the lid hangs), tilt
 */
export function eye(c, x, y, o, p, side) {
  const wide = p.wide, rx = o.rx * (1 + 0.08 * wide), ry = o.ry * (1 + 0.16 * wide);
  const blink = side < 0 ? p.blinkL : p.blinkR;
  const shut = clamp(Math.max(blink, p.squint * 0.62, (o.rest || 0) * (1 - wide) + p.sleepy * 0.5), 0, 1);
  const smileUp = clamp(p.happy, 0, 1);
  c.save(); c.translate(x, y); c.rotate((o.tilt || 0) * side);
  if (smileUp > 0.82 || shut > 0.93) { // shut: a laughing arch, or a sleepy one
    const up = smileUp > 0.82 ? -1 : 1, w = rx * 0.98;
    c.beginPath(); c.moveTo(-w, up < 0 ? ry * 0.28 : -ry * 0.02);
    c.quadraticCurveTo(0, up < 0 ? -ry * 0.95 : ry * 0.62, w, up < 0 ? ry * 0.28 : -ry * 0.02);
    c.strokeStyle = o.line || INK; c.lineWidth = o.lineW || 4; c.lineCap = 'round'; c.stroke();
    if (o.lash) for (let i = 0; i < o.lash; i++) {
      const q = 0.25 + i * 0.2, lx = side * w * q * 1.05, ly = up < 0 ? -ry * 0.3 + ry * 0.55 * q * q : ry * 0.28 - ry * 0.22 * q * q;
      flick(c, lx, ly, lx + side * (5 + i * 2), ly + (up < 0 ? -7 + i * 2 : 6 - i), 0.1 * side, 1.5, o.line || INK);
    }
    c.restore(); return;
  }
  c.save();
  oval(c, 0, 0, rx, ry); c.clip();
  c.fillStyle = o.white || '#fffaf0'; c.fillRect(-rx, -ry, rx * 2, ry * 2);
  const ir = o.irisR * (1 + 0.05 * wide), ix = clamp(p.lookX, -1, 1) * (rx - ir * 0.72), iy = clamp(p.lookY, -1, 1) * (ry - ir * 0.72);
  oval(c, ix, iy, ir, ir * 1.04, 0, o.rim || INK);
  c.fillStyle = rad(c, ix, iy + ir * 0.45, ir * 1.1, o.irisLight || o.iris, o.iris);
  c.beginPath(); c.arc(ix, iy, ir * 0.86, 0, TAU); c.fill();
  const pr = ir * o.pupil * (1 + 0.16 * p.shine + 0.08 * wide);
  oval(c, ix, iy, pr, pr * 1.05, 0, '#1d1220');
  // light from the upper left, always in the same place
  oval(c, ix - ir * 0.36, iy - ir * 0.40, ir * (0.27 + 0.08 * p.shine), ir * (0.31 + 0.08 * p.shine), -0.5, '#fff');
  oval(c, ix + ir * 0.38, iy + ir * 0.36, ir * (0.12 + 0.1 * p.shine), ir * (0.12 + 0.1 * p.shine), 0, 'rgba(255,255,255,.85)');
  if (p.shine > 0.5) oval(c, ix + ir * 0.44, iy - ir * 0.3, ir * 0.1, ir * 0.1, 0, '#fff');
  // shade under the upper lid
  c.fillStyle = lin(c, 0, -ry, 0, ry * 0.3, 'rgba(60,30,60,.34)', 'rgba(60,30,60,0)'); c.fillRect(-rx, -ry, rx * 2, ry * 1.3);
  // lower lid pushed up by a smile
  if (smileUp > 0.02 || p.squint > 0.02) {
    const up = Math.max(smileUp * 0.62, p.squint * 0.5) * ry * 1.5;
    c.beginPath(); c.moveTo(-rx - 2, ry + 3); c.lineTo(-rx - 2, ry - up * 0.55); c.quadraticCurveTo(0, ry - up * 1.35, rx + 2, ry - up * 0.55); c.lineTo(rx + 2, ry + 3);
    c.fillStyle = o.lid; c.fill();
  }
  const ly = mix(-ry * 1.05, ry * 0.82, shut);
  if (shut > 0.01) {
    c.beginPath(); c.moveTo(-rx - 3, -ry - 4); c.lineTo(-rx - 3, ly + ry * 0.24); c.quadraticCurveTo(0, ly - ry * 0.28 * (1 - 1.7 * shut), rx + 3, ly + ry * 0.24); c.lineTo(rx + 3, -ry - 4);
    c.fillStyle = lin(c, 0, -ry, 0, ly, o.lid, o.lidDark || o.lid); c.fill();
  }
  c.restore();
  // lid line, heavier on the outside
  c.beginPath();
  if (shut > 0.01) { const e = Math.sqrt(Math.max(0, 1 - ((ly + ry * 0.16) / ry) ** 2)) * rx + 1; c.moveTo(-e, ly + ry * 0.18); c.quadraticCurveTo(0, ly - ry * 0.28 * (1 - 1.7 * shut), e, ly + ry * 0.18); }
  else c.ellipse(0, 0, rx, ry, 0, Math.PI * 1.06, Math.PI * 1.94);
  c.strokeStyle = o.line || INK; c.lineWidth = o.lineW || 4; c.lineCap = 'round'; c.stroke();
  if (o.lash) for (let i = 0; i < o.lash; i++) {
    const q = 0.52 + i * 0.2, lx = side * rx * Math.min(1.02, q), base = shut > 0.01 ? ly + ry * 0.1 : -ry * Math.sqrt(Math.max(0, 1 - Math.min(1, q) ** 2));
    flick(c, lx, base, lx + side * (6 + i * 2.5), base - (9 - i * 3) * (1 - shut * 1.3), 0.16 * side, 1.7, o.line || INK);
  }
  c.restore();
}

/** A brow: thick, tapered, lifts and tilts. */
export function brow(c, x, y, w, side, p, colour, thick = 6) {
  const up = side < 0 ? p.browL : p.browR, dy = -up * 9 - p.wide * 7, tilt = side * (p.worry * 0.42 - (up < 0 ? up * 0.3 : 0));
  c.save(); c.translate(x, y + dy); c.rotate(tilt);
  c.beginPath(); c.moveTo(-w, 3); c.quadraticCurveTo(0, -thick * 1.25 - 3, w, 2); c.quadraticCurveTo(0, thick * 0.5, -w, 3);
  c.fillStyle = colour; c.fill(); c.restore();
}

/**
 * A simple mouth: a line that smiles and opens. o: w, line, inside, tongue, teeth (0 none, 1 top row, 2 two little fangs from below)
 * Returns how far the chin has dropped.
 */
export function mouth(c, x, y, o, p) {
  const w = o.w * (1 - 0.42 * p.round * Math.min(1, p.open * 2)) * (1 + 0.16 * p.smile), cup = o.w * 0.42 * p.smile, h = p.open * o.w * (o.drop || 0.95);
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (h < 1.6) {
    c.beginPath(); c.moveTo(x - w, y - cup * 0.5); c.quadraticCurveTo(x, y + cup * 1.2, x + w, y - cup * 0.5 - (o.lop || 0));
    c.strokeStyle = o.line; c.lineWidth = o.lineW || 3.4; c.stroke();
    if (o.teeth === 2) fangs(c, x, y + cup * 0.3, w, o);
    return 0;
  }
  const path = () => {
    c.beginPath(); c.moveTo(x - w, y - cup * 0.5);
    c.quadraticCurveTo(x, y + cup * 0.75, x + w, y - cup * 0.5);
    c.bezierCurveTo(x + w * 1.02, y + h * 0.75, x + w * 0.55, y + h + cup * 0.5, x, y + h + cup * 0.5);
    c.bezierCurveTo(x - w * 0.55, y + h + cup * 0.5, x - w * 1.02, y + h * 0.75, x - w, y - cup * 0.5);
    c.closePath();
  };
  path(); c.fillStyle = o.inside || '#6b1f2e'; c.fill();
  c.save(); path(); c.clip();
  oval(c, x, y + h * 0.98 + cup * 0.4, w * 0.72, h * 0.5 + 2, 0, o.tongue || '#e8726f');
  oval(c, x - w * 0.12, y + h * 0.82 + cup * 0.4, w * 0.3, h * 0.16, 0, 'rgba(255,255,255,.22)');
  if (o.teeth === 1) { c.beginPath(); c.moveTo(x - w, y - cup * 0.5 - 2); c.quadraticCurveTo(x, y + cup * 0.75, x + w, y - cup * 0.5 - 2); c.lineTo(x + w, y - cup * 0.5 + 4); c.quadraticCurveTo(x, y + cup * 0.75 + 7, x - w, y - cup * 0.5 + 4); c.fillStyle = '#fffaf0'; c.fill(); }
  c.restore();
  path(); c.strokeStyle = o.line; c.lineWidth = o.lineW || 3.4; c.stroke();
  if (o.teeth === 2) fangs(c, x, y + h + cup * 0.2, w, o);
  return h;
}
function fangs(c, x, y, w, o) {
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(x + s * w * 0.62 - 4, y + 1); c.quadraticCurveTo(x + s * w * 0.62 - 2, y - 9, x + s * w * 0.62 + s, y - 11); c.quadraticCurveTo(x + s * w * 0.62 + 4, y - 6, x + s * w * 0.62 + 4.5, y); c.closePath();
    c.fillStyle = '#fffaf0'; c.fill(); c.strokeStyle = o.line; c.lineWidth = 1.6; c.stroke();
  }
}
