// Small performances for the brain to play. Each is (t, dt, stage) => true when finished.
// stage: P joint targets, T/D trunk tip and its direction, set(f,z) trunk speed, curl(a).
import * as THREE from 'three';
import { mix, smooth, clamp } from './spring.js';

const env = (t, a, b, inn = 0.35, out = 0.45) => smooth(a, a + inn, t) * smooth(b, b - out, t);
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const arms = (B, k, up, low, w) => { // blend both arms toward mirrored directions
  for (const [n, s] of [['L', -1], ['R', 1]]) { const u = B.E.limb['aU' + n].a, l = B.E.limb['aL' + n].a; for (let i = 0; i < 3; i++) { const m = i ? 1 : s; u[i].t = mix(u[i].t, up(n, s)[i] * m, w); l[i].t = mix(l[i].t, low(n, s)[i] * m, w); } }
};

export const Acts = {
  // the trunk touches the elephant's own ear and gives it a little shake
  ownEar: (B, sec = 4, side = 1) => (t, dt, S) => {
    const w = env(t, 0, sec); const k = side < 0 ? 'L' : 'R';
    B.E.at('H', 'ear' + k + 1, 0.80 * side, 0.02, -0.12, tmp); tmp.z += 0.17; tmp.y += Math.sin(t * 6) * 0.05; tmp.x += Math.cos(t * 6) * 0.03 * side;
    if (w > 0.02) { S.T.lerp(tmp, Math.min(1, w * 1.3)); S.D.lerp(new THREE.Vector3(side * 0.5, 0.2, -0.75), w); S.set(2.6, 0.7); }
    S.P['fold' + k].t += w * (0.45 + Math.sin(t * 12) * 0.12); S.P.headZ.t += side * 0.14 * w; S.P['brow' + k].t += 0.6 * w; S.P.headY.t *= 1 - 0.6 * w; S.P.stretch.t = 1 + 0.10 * w;
    return t > sec;
  },
  // the whole long trunk held out to the side, curled up at the end, wiggling. Never point the tip at the child: head-on it is a snout.
  ownNose: (B, sec = 4) => (t, dt, S) => {
    const w = env(t, 0, sec); S.T.lerp(tmp.set(0.55 + Math.sin(t * 5) * 0.05, 1.40 + Math.sin(t * 10) * 0.05, 1.12), w); S.D.lerp(tmp.set(0.20 + Math.sin(t * 5) * 0.45, 0.9, -0.12), w); S.set(2.8, 0.6); S.P.headX.t -= 0.06 * w; S.P.headZ.t -= 0.07 * w; S.P.stretch.t = 1 + 0.05 * w; return t > sec;
  },
  patTummy: (B, sec = 4) => (t, dt, S) => {
    const w = env(t, 0, sec), a = Math.sin(t * 8); arms(B, 0, () => [0.55, -0.62, 0.55], (n, s) => [-0.98, -0.02, 0.46 + a * s * 0.22], w);
    if (t > 0.4 && t < sec - 0.4) { const b = B.E.lag.belly; if (Math.sin(t * 8) * Math.sin((t - dt) * 8) < 0) b.v.z -= 0.55; }
    S.T.lerp(tmp.set(-0.78, 1.10, 1.05), w); S.D.lerp(tmp.set(-0.7, 0.8, 0.2), w); S.P.headX.t += 0.10 * w; return t > sec;
  },
  stompFeet: (B, sec = 4) => (t, dt, S) => { const n = Math.floor(t / 0.62); if (t < sec - 0.5 && n !== B._n) { B._n = n; B.r['foot' + (n % 2 ? 'L' : 'R')] = 0.4; B.stomp = { k: n % 2 ? 'L' : 'R', t: 0, hit: false }; } const w = env(t, 0, sec); S.T.lerp(tmp.set(-0.70, 1.15, 1.05), w); S.D.lerp(tmp.set(-0.7, 0.8, 0.2), w); if (t > sec) B._n = -1; return t > sec; },
  // paws together, ears flap in time
  clap: (B, sec = 4) => (t, dt, S) => {
    const w = env(t, 0, sec, 0.5), p = t * 1.7 * 6.2832, c = 0.5 + 0.5 * Math.cos(p);                            // 1 = together
    arms(B, 0, () => [mix(0.62, 0.06, c), mix(-0.26, -0.16, c), mix(0.78, 0.98, c)], () => [mix(0.05, -1.0, c), mix(0.20, 0.0, c), mix(0.95, 0.42, c)], w);
    const L = B.E.limb; for (const n of ['L', 'R']) { L['aL' + n].tune(7, 0.8); L['aU' + n].tune(7, 0.8); if (t > sec - 0.1) { L['aL' + n].tune(2.9, 0.45); L['aU' + n].tune(2.6, 0.5); } }
    // the sound comes when the palms really meet: at the moment the gap stops closing
    const gap = B.E.at('B', 'armR2', 0.985, 0.665, 0.40, tmp).x - B.E.at('B', 'armL2', -0.985, 0.665, 0.40, tmp2).x, closing = gap < (B._gap ?? 9); B._gap = gap;
    if (!closing && !B._c && c > 0.5 && w > 0.8) { B._c = true; B.on.clap?.(); B.E.lag.belly.v.z -= 0.25; } if (c < 0.4) B._c = false;
    for (const n of ['L', 'R']) S.P['fold' + n].t += w * (0.1 + 0.75 * c); S.P.headX.t += (c - 0.5) * 0.05 * w;
    S.T.lerp(tmp.set(-0.72, 1.75, 1.15), w); S.D.lerp(tmp.set(-0.6, 0.9, 0.2), w); S.P.browL.t = S.P.browR.t = 0.6 * w; S.P.jaw.t += 0.35 * w; return t > sec;
  },
  // trunk up high, swinging side to side
  wave: (B, sec = 4) => (t, dt, S) => {
    const w = env(t, 0, sec, 0.4, 0.5), a = Math.sin(t * 6.2); S.T.lerp(tmp.set(0.30 + a * 0.34, 2.32 - Math.abs(a) * 0.08, 1.42), w); S.D.lerp(tmp.set(a * 0.75, 0.75, 0.55), w); S.set(3.4, 0.6); S.curl(a * 0.25 * w);
    S.P.headZ.t += a * 0.06 * w; S.P.jaw.t += 0.35 * w; S.P.foldL.t += (0.25 + a * 0.2) * w; S.P.foldR.t += (0.25 - a * 0.2) * w; S.P.browL.t = S.P.browR.t = 0.6 * w; S.P.stretch.t = 1 + 0.08 * w; return t > sec;
  },
  // standing far off, half turned: trunk out to the side and up, waving clear of the eyes
  farWave: (B, sec = 3, side = 1) => (t, dt, S) => { const w = env(t, 0, sec, 0.4, 0.4), a = Math.sin(t * 6.5), b = B.E.trunkBase; S.T.lerp(tmp.set(b.x + side * (0.80 + a * 0.10), b.y + 0.40, b.z + 0.45), w); S.D.lerp(tmp.set(side * (0.20 + a * 0.75), 0.9, 0.1), w); S.set(3.2, 0.6); S.P.jaw.t += 0.5 * w; S.P.foldL.t += 0.4 * w + a * 0.2; S.P.foldR.t += 0.4 * w - a * 0.2; return t > sec; },
  // toot!
  trumpet: (B, sec = 1.9) => (t, dt, S) => {
    const back = env(t, 0, 0.5, 0.25, 0.2), up = env(t, 0.35, sec, 0.22, 0.5); S.P.squash.t -= 0.05 * back; S.P.headX.t += 0.10 * back - 0.22 * up;
    S.T.lerp(tmp.set(-0.35, 0.95, 1.25), back); S.T.lerp(tmp.set(0.34, 2.62, 1.35), up); S.D.lerp(tmp.set(0.35, 0.85, 0.45), up); S.set(3.6, 0.5); S.P.stretch.t = 1 + 0.12 * up; S.P.jaw.t += 0.5 * up; S.P.foldL.t += 0.65 * up; S.P.foldR.t += 0.65 * up; S.P.lowL.t = S.P.lowR.t = 0.7 * up;
    if (t > 0.45 && !B._t) { B._t = true; B.on.toot?.(); B.wiggle.v += 8; } if (t > sec) B._t = false; return t > sec;
  },
  // ah... ah... choo
  sneeze: (B, sec = 3.0) => (t, dt, S) => {
    const a = env(t, 0, 0.75, 0.3, 0.2), b = env(t, 0.75, 1.65, 0.3, 0.12), c = env(t, 1.62, 2.4, 0.06, 0.6), up = Math.max(a * 0.6, b);
    S.P.headX.t += -0.26 * up + 0.24 * c; S.P.spineX.t += -0.08 * up + 0.10 * c; S.P.jaw.t = mix(S.P.jaw.t, 0.75, up); S.P.lidL.t = S.P.lidR.t = Math.min(S.P.lidL.t, 1 - 0.6 * up - c * 0.95); S.P.browL.t = S.P.browR.t = up; S.P.lowL.t = S.P.lowR.t = c;
    S.T.lerp(tmp.set(-0.42, 1.50, 1.30), up); S.T.lerp(tmp.set(-0.66, 0.98, 1.50), c); S.D.lerp(tmp.set(-0.35, 0.9, 0.15), up); S.D.lerp(tmp.set(-0.85, -0.30, 0.30), c);   // off to the side, not at the child
    S.set(c > 0.1 ? 6 : 2.4, 0.5); S.P.stretch.t = 1 - 0.05 * up + 0.18 * c; S.P.foldL.t += -0.2 * up + 1.1 * c; S.P.foldR.t += -0.2 * up + 1.1 * c;
    if (t > 1.62 && !B._s) { B._s = true; B.on.sneeze?.(); B.wiggle.v += 14; S.P.squash.v -= 1.2; } if (t > sec) B._s = false; return t > sec;
  },
  // head to one side, brows up, waiting for the child
  ask: (B, sec = 7) => (t, dt, S) => { const w = env(t, 0, sec, 0.5, 0.4), s = Math.sin(t * 0.9) > 0 ? 1 : -1; S.P.headZ.t += 0.17 * s * w; S.P.browL.t += (s > 0 ? 1 : 0.5) * w; S.P.browR.t += (s > 0 ? 0.5 : 1) * w; S.P.foldL.t += (0.4 + 0.1 * Math.sin(t * 7)) * w; S.P.foldR.t += (0.4 - 0.1 * Math.sin(t * 7)) * w; S.P.pupil.t += 0.07 * w; S.P.headX.t += 0.04 * w; S.P.spineX.t += 0.07 * w; return t > sec; },
  nod: (B, sec = 1.4) => (t, dt, S) => { S.P.headX.t += Math.sin(t * 11) * 0.12 * env(t, 0, sec, 0.1, 0.4); return t > sec; },
};
