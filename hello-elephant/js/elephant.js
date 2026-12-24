// The elephant's body: loads the sculpt, owns every joint, solves the trunk, answers "what did that finger touch?".
// It knows nothing about the story. Each frame someone sets the targets in `pose`, then calls update(dt).
import * as THREE from 'three';
import { shared, MAX_OCC } from './light.js';
import { skinMaterial, skinDepth, eyeMaterial, MAX_PRESS } from './skin.js';
import { Spring, Spring3, clamp, mix, smooth } from './spring.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

export const PARTS = ['head', 'cheek', 'mouth', 'trunk', 'ear', 'ear', 'tummy', 'hand', 'hand', 'foot', 'foot', 'tail', 'tummy', 'eye', 'eye'];

function geometry(d) {
  const g = new THREE.BufferGeometry(), p = new Int16Array(bytes(d.pos)), f = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) f[i] = p[i] * d.q;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(d.nor)), 3, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(d.idx)), 1));
  g.setAttribute('aBI', new THREE.BufferAttribute(new Uint8Array(bytes(d.bi)), 4));
  g.setAttribute('aBW', new THREE.BufferAttribute(new Uint8Array(bytes(d.bw)), 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(bytes(d.col)), 4, true));
  g.setAttribute('aInf', new THREE.BufferAttribute(new Uint8Array(bytes(d.inf)), 4, true));
  g.boundingSphere = new THREE.Sphere(V(0, 0.8, 0), 6);
  return g;
}
function proxy(d) {
  const p = new Int16Array(bytes(d.pos)), rest = new Float32Array(p.length), n8 = new Int8Array(bytes(d.nor));
  for (let i = 0; i < p.length; i++) rest[i] = p[i] * d.q;
  const nor = Float32Array.from(n8, v => v / 127);
  return { rest, nor, idx: new Uint16Array(bytes(d.idx)), bi: new Uint8Array(bytes(d.bi)), bw: Float32Array.from(new Uint8Array(bytes(d.bw)), v => v / 255), part: new Uint8Array(bytes(d.part)), pos: new Float32Array(p.length), n: d.n };
}

export class Elephant {
  constructor(data, opts = {}) {
    this.data = data;
    this.group = new THREE.Group();
    const mk = d => {
      const n = d.bones.length, o = { n, names: {}, piv: d.bones.map(b => V(...b[1])), M: Array.from({ length: n }, () => new THREE.Matrix4()), u: Array.from({ length: n * 3 }, () => new THREE.Vector4()) };
      d.bones.forEach((b, i) => o.names[b[0]] = i);
      o.press = Array.from({ length: MAX_PRESS }, () => new THREE.Vector4(0, 0, 0, 1)); o.push = Array.from({ length: MAX_PRESS }, () => new THREE.Vector4(0, 0, 0, 0));
      o.uniforms = { uB: { value: o.u }, uPress: { value: o.press }, uPush: { value: o.push }, uTint: { value: new THREE.Color(1, 1, 1) }, uTrunkLen: { value: data.trunk.len }, uWet: { value: 0 }, uThroat: { value: 0 }, uHead: { value: new THREE.Matrix4() }, uJaw: { value: new THREE.Matrix4() } };
      o.mesh = new THREE.Mesh(geometry(d), skinMaterial(n, o.uniforms)); o.mesh.frustumCulled = false;
      o.depth = skinDepth(n, { uB: o.uniforms.uB, uPress: o.uniforms.uPress, uPush: o.uniforms.uPush });
      return o;
    };
    this.H = mk(data.head); this.B = mk(data.body);
    this.Hp = proxy(data.headP); this.Bp = proxy(data.bodyP);
    this.group.add(this.H.mesh, this.B.mesh);
    this.B.uniforms.uThroat.value = 1;
    // eyes
    const e = data.eye; this.eyeP = V(...e.p); this.eyeD = V(...e.d);
    this.eyeU = [-1, 1].map(() => ({ uGaze: { value: V(0, 0, 1) }, uPupil: { value: 0.50 }, uLid: { value: 1 }, uUp: { value: V(0, 1, 0) } }));
    const eg = new THREE.SphereGeometry(e.r, 40, 28);
    this.eyes = [-1, 1].map((s, i) => { const m = new THREE.Mesh(eg, eyeMaterial(this.eyeU[i])); m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); return m; });
    // lid hinge axes, matching build.py
    this.lidAxis = [-1, 1].map(sd => {
      const f = V(e.d[0] * sd, e.d[1], e.d[2]), r = Y.clone().cross(f).normalize(), u = f.clone().cross(r), a = THREE.MathUtils.degToRad(-7 * sd);
      return r.multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a));
    });
    this.neckHead = V(0, -0.36, -0.10); this.neckBody = V(0, 1.315, -0.03);
    this.TL = data.trunk.len; this.TS = V(...data.trunk.start); this.TD = V(...data.trunk.dir); this.TU = V(0, this.TD.z, -this.TD.y);
    this.ts = data.trunk.s; this.NT = this.ts.length;
    this.bindInv = new THREE.Matrix4().makeBasis(X, this.TU, this.TD).transpose();
    this.trunkP = Array.from({ length: this.NT }, () => V()); this.trunkT = Array.from({ length: this.NT }, () => V()); this.trunkFat = new Float32Array(this.NT).fill(1);
    this.trunkBase = V(); this.trunkTip = V(); this.trunkTipDir = V(0, 0, 1);
    this.tailAx = V(0.64, 0, 0.77); // level, square to the tail as sculpted: + lifts it when she sits
    this.springs();
    this.root = new THREE.Matrix4();
    this.presses = [];
    this.scratch();
  }

  // ------------------------------------------------------------ joints
  springs() {
    const S = (x, f, z) => new Spring(x, f, z), P = this.pose = {
      x: S(0, 1.6, 0.9), y: S(0, 3.2, 0.5), z: S(0, 1.6, 0.9), yaw: S(0, 1.4, 0.85), pitch: S(0, 1.5, 0.9), squash: S(1, 3.6, 0.32),
      hipsX: S(0, 2, 0.7), hipsZ: S(0, 2, 0.7), spineX: S(0, 1.8, 0.7), spineY: S(0, 1.8, 0.7), spineZ: S(0, 1.8, 0.65),
      headX: S(0, 2.1, 0.62), headY: S(0, 2.1, 0.66), headZ: S(0, 1.8, 0.6), jaw: S(0, 5, 0.55), tongue: S(0, 4, 0.7),
      foldL: S(0, 2.6, 0.34), foldR: S(0, 2.6, 0.34), droopL: S(0, 2.4, 0.36), droopR: S(0, 2.4, 0.36), curlL: S(0, 2.2, 0.36), curlR: S(0, 2.2, 0.36),
      lidL: S(1, 7, 0.9), lidR: S(1, 7, 0.9), lowL: S(0, 6, 0.9), lowR: S(0, 6, 0.9),
      browL: S(0, 4, 0.7), browR: S(0, 4, 0.7), browTL: S(0, 4, 0.7), browTR: S(0, 4, 0.7), pupil: S(0.50, 2.5, 0.9),
      hideL: S(0, 2.2, 0.55), hideR: S(0, 2.2, 0.55), curl: S(0, 2.6, 0.55), stretch: S(1, 3, 0.5),
    };
    // limbs: directions of the upper and lower segments, in chest / hip space
    const D = (a, f, z) => new Spring3(a[0], a[1], a[2], f, z);
    this.REST = { aU: [0.46, -0.83, 0.32], aL: [-0.10, -0.34, 0.93], lU: [0.36, -0.10, 0.93], lL: [0.30, -0.10, 0.95] };
    const R = this.REST;
    this.limb = {}; for (const [k, s] of [['L', -1], ['R', 1]]) {
      this.limb['aU' + k] = D([R.aU[0] * s, R.aU[1], R.aU[2]], 2.6, 0.5); this.limb['aL' + k] = D([R.aL[0] * s, R.aL[1], R.aL[2]], 2.9, 0.45);
      this.limb['lU' + k] = D([R.lU[0] * s, R.lU[1], R.lU[2]], 2.8, 0.5); this.limb['lL' + k] = D([R.lL[0] * s, R.lL[1], R.lL[2]], 3.0, 0.42);
    }
    this.footBend = { L: S(0, 3.4, 0.35), R: S(0, 3.4, 0.35) };
    this.tail = Array.from({ length: 6 }, (_, i) => ({ y: S(0, 2.6 - i * 0.15, 0.4), x: S(0, 2.6 - i * 0.15, 0.4) }));
    this.tailCurl = { y: 0.42, x: -0.16 }; // per-segment bend
    this.gaze = new Spring3(0, 1.6, 6, 6.5, 0.95); // point in the world the eyes rest on
    this.tip = new Spring3(-0.2, 0.5, 0.9, 3.0, 0.62); this.tipDir = new Spring3(0, 0.3, 1, 2.6, 0.7); this.mid1 = new Spring3(0, 1.4, 1, 4.2, 0.5); this.mid2 = new Spring3(0, 0.8, 1, 3.6, 0.48);
    this.gazeDir = [V(0, 0, 1), V(0, 0, 1)];
    // soft masses that lag behind: tummy, ears, hair
    this.lag = { belly: this.mass(3.4, 0.17), earL: this.mass(2.6, 0.20), earR: this.mass(2.6, 0.20), hair: this.mass(3.2, 0.16) };
  }
  mass(f, z) { return { p: null, v: V(), o: V(), f, z }; }
  scratch() { this.m1 = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.v1 = V(); this.v2 = V(); this.v3 = V(); this.v4 = V(); this.e1 = new THREE.Euler(); this.bez = Array.from({ length: 33 }, () => V()); this.bezL = new Float32Array(33); }

  // bone = parent * turn about its own pivot (bind axes are the world axes, so this is all it takes)
  joint(out, parent, piv, q, scale, off) {
    const m = this.m1; m.makeRotationFromQuaternion(q); if (scale) m.scale(scale);
    const t = this.v1.copy(piv).multiplyScalar(-1).applyMatrix4(m).add(piv); if (off) t.add(off);
    m.setPosition(t); return out.multiplyMatrices(parent, m);
  }
  euler(x, y, z, order = 'YXZ') { return this.q1.setFromEuler(this.e1.set(x, y, z, order)); }

  lagStep(L, target, dt, invRot, max) {
    if (!L.p) L.p = target.clone();
    const w = L.f * 6.2832, k = 1 + 2 * dt * L.z * w + dt * dt * w * w;
    if (L.p.distanceToSquared(target) > 1) { L.p.copy(target); L.v.set(0, 0, 0); }
    L.v.addScaledVector(L.o.copy(target).sub(L.p), dt * w * w).divideScalar(k); L.p.addScaledVector(L.v, dt);
    L.o.copy(L.p).sub(target); const l = L.o.length(); if (l > max) L.o.multiplyScalar(max / l);
    return L.o.applyQuaternion(invRot);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    const P = this.pose, H = this.H, B = this.B, h = H.names, b = B.names, L = this.limb;
    for (const k in P) P[k].step(dt);
    for (const k in L) L[k].step(dt);
    this.footBend.L.step(dt); this.footBend.R.step(dt);
    // ---- root: turn, tip (walking on all fours is the sitting body tipped forward a quarter turn), squash
    const sq = clamp(P.squash.x, 0.7, 1.3), wide = 1 / Math.sqrt(sq), pivotY = 0.42;
    this.q2.setFromEuler(this.e1.set(P.pitch.x, P.yaw.x, 0, 'YXZ'));
    this.root.makeRotationFromQuaternion(this.q2);
    this.v1.set(0, -pivotY, 0).applyQuaternion(this.q2); this.v1.y += pivotY;
    this.root.setPosition(P.x.x + this.v1.x, P.y.x + this.v1.y * 1, P.z.x + this.v1.z);
    this.m2.makeScale(wide, sq, wide); this.root.multiply(this.m2);
    // the group itself may be scaled/moved (mother)
    // ---- trunk of the body
    this.joint(B.M[b.hips], this.root, B.piv[b.hips], this.euler(P.hipsX.x, 0, P.hipsZ.x));
    this.breath = 1 + 0.012 * Math.sin(shared.uTime.value * 1.75);
    this.joint(B.M[b.spine], B.M[b.hips], B.piv[b.spine], this.euler(P.spineX.x, P.spineY.x, P.spineZ.x), this.v2.set(1, 1, 1));
    // tummy: breath plus lag
    this.v3.copy(B.piv[b.belly]).applyMatrix4(B.M[b.spine]); this.q2.setFromRotationMatrix(B.M[b.spine]).invert();
    const bo = this.lagStep(this.lag.belly, this.v3, dt, this.q2, 0.11), br = this.breath;
    this.joint(B.M[b.belly], B.M[b.spine], B.piv[b.belly], this.euler(-bo.y * 0.8, bo.x * 0.8, 0), this.v2.set(1 + (br - 1) * 1.2, br, 1 + (br - 1) * 2.4), bo);
    // ---- limbs
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const a0 = b['arm' + k + 0], a1 = a0 + 1, a2 = a0 + 2, l0 = b['leg' + k + 0], l1 = l0 + 1, l2 = l0 + 2;
      this.limbPose(B, B.M[b.spine], a0, a1, a2, L['aU' + k], L['aL' + k], this.handBend ? this.handBend[k] : 0, s);
      this.limbPose(B, B.M[b.hips], l0, l1, l2, L['lU' + k], L['lL' + k], this.footBend[k].x, s);
    }
    // ---- tail
    let par = B.M[b.hips];
    for (let i = 0; i < 6; i++) {
      const t = this.tail[i]; t.y.step(dt); t.x.step(dt);
      this.joint(B.M[b.tail0 + i], par, B.piv[b.tail0 + i], this.euler(0, t.y.x, 0).multiply(this.q2.setFromAxisAngle(this.tailAx, t.x.x))); par = B.M[b.tail0 + i];
    }
    // ---- head
    this.m2.makeRotationFromQuaternion(this.euler(P.headX.x, P.headY.x, P.headZ.x, this.upright ? 'XYZ' : 'YXZ'));
    this.v1.copy(this.neckHead).multiplyScalar(-(this.headK || 1)).applyMatrix4(this.m2).add(this.neckBody); this.m2.setPosition(this.v1);
    if (this.headK) this.m2.scale(this.v1.setScalar(this.headK));
    H.M[0].multiplyMatrices(B.M[b.spine], this.m2);
    const HM = H.M[0]; this.q2.setFromRotationMatrix(HM).invert();
    const headInv = this.headInv = (this.headInv || new THREE.Quaternion()).copy(this.q2);
    this.joint(H.M[h.jaw], HM, H.piv[h.jaw], this.euler(mix(-0.115, 0.30, P.jaw.x), 0, 0));
    this.joint(H.M[h.tongue], H.M[h.jaw], H.piv[h.tongue], this.euler(-0.12 * P.tongue.x, 0, 0), null, this.v4.set(0, 0.01 * P.tongue.x, 0.05 * P.tongue.x));
    // ears: fold (+ = forward over the face), droop (+ = down), curl of the outer half; springy lag on top
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const e0 = h['ear' + k + 0], e1 = e0 + 1, e2 = e0 + 2, eT = e0 + 3, eB = e0 + 4;
      this.v3.copy(H.piv[e2]).applyMatrix4(HM);
      const o = this.lagStep(this.lag['ear' + k], this.v3, dt, headInv, 0.30);
      const fl = o.z * 1.1, dl = -o.y * 1.0, f = P['fold' + k].x, d = P['droop' + k].x, c = P['curl' + k].x;
      const hd = P['hide' + k].x, es = 1 + 0.26 * hd;                          // hiding: the ear wraps round the cheek and over the eye
      this.joint(H.M[e0], HM, H.piv[e0], this.euler(0, -s * (f * 0.55 + fl * 0.5 + hd * 1.62), -s * (d * 0.6 + dl * 0.6), 'ZYX'), this.v2.set(es, es, es), this.v4.set(s * 0.15 * hd, -0.02 * hd, 0.10 * hd));
      this.joint(H.M[e1], H.M[e0], H.piv[e1], this.euler(0, -s * (f * 0.45 + c * 0.5 + fl * 0.8 + hd * 0.70), -s * (d * 0.4 + dl * 0.5), 'ZYX'));
      this.joint(H.M[e2], H.M[e1], H.piv[e2], this.euler(0, -s * (c + fl * 1.1 + hd * 0.72), -s * dl * 0.3, 'ZYX'));
      this.joint(H.M[eT], H.M[e1], H.piv[eT], this.euler(c * 0.45 + fl * 0.7, -s * (c * 0.7 + fl * 0.8), 0, 'ZYX'));
      this.joint(H.M[eB], H.M[e1], H.piv[eB], this.euler(-c * 0.30 - fl * 0.8, -s * (c * 0.5 + fl * 0.6), -s * dl * 0.4, 'ZYX'));
      // lids: 1 open, 0 shut; lower lid rises for a smile
      const i = s < 0 ? 0 : 1, up = P['lid' + k].x, lo = P['low' + k].x;
      const meet = mix(-0.36, 0.10, clamp(lo, 0, 1));                         // where the lids meet when shut: low = asleep, high = laughing
      const au = mix(meet, 0.80, clamp(up, 0, 1.3)), ad = Math.min(mix(-0.95, meet, clamp(Math.max(lo * 0.42, 1 - up * 1.6), 0, 1)), au - 0.03);
      const ax = this.lidAxis[i];
      this.joint(H.M[h['lidU' + k]], HM, H.piv[h['lidU' + k]], this.q1.setFromAxisAngle(ax, -au));
      this.joint(H.M[h['lidD' + k]], HM, H.piv[h['lidD' + k]], this.q1.setFromAxisAngle(ax, -ad));
      this.joint(H.M[h['brow' + k]], HM, H.piv[h['brow' + k]], this.euler(-P['brow' + k].x * 0.08, 0, P['browT' + k].x * -s * 0.5), null, this.v4.set(0, P['brow' + k].x * 0.05, -P['brow' + k].x * 0.012));
      this.eyeU[i].uLid.value = Math.sin(au); this.eyeU[i].uPupil.value = P.pupil.x;
      const em = this.eyes[i]; em.matrix.copy(HM).multiply(this.m2.makeTranslation(this.eyeP.x * s, this.eyeP.y, this.eyeP.z)); em.matrixWorld.multiplyMatrices(this.group.matrixWorld, em.matrix);
    }
    // hair
    this.v3.copy(H.piv[h.hair1]).applyMatrix4(HM); const ho = this.lagStep(this.lag.hair, this.v3, dt, headInv, 0.16);
    this.joint(H.M[h.hair0], HM, H.piv[h.hair0], this.euler(ho.z * 2.2, 0, -ho.x * 2.2)); this.joint(H.M[h.hair1], H.M[h.hair0], H.piv[h.hair1], this.euler(ho.z * 3.4, 0, -ho.x * 3.4));
    this.solveTrunk(dt); this.look(dt); this.pressStep(dt); this.upload();
  }

  limbPose(B, par, i0, i1, i2, up, low, bend, s) {
    const d0 = B['d' + i0] || (B['d' + i0] = B.piv[i1].clone().sub(B.piv[i0]).normalize()), d1 = B['d' + i1] || (B['d' + i1] = B.piv[i2].clone().sub(B.piv[i1]).normalize());
    const qa = this.q1.setFromUnitVectors(d0, up.out(this.v2).normalize());
    this.joint(B.M[i0], par, B.piv[i0], qa);
    const elbow = this.v3.copy(B.piv[i1]).sub(B.piv[i0]).applyQuaternion(qa).add(B.piv[i0]);
    const qb = this.q1.setFromUnitVectors(d1, low.out(this.v2).normalize());
    this.m1.makeRotationFromQuaternion(qb); this.v1.copy(B.piv[i1]).multiplyScalar(-1).applyMatrix4(this.m1).add(elbow); this.m1.setPosition(this.v1);
    B.M[i1].multiplyMatrices(par, this.m1);
    this.joint(B.M[i2], B.M[i1], B.piv[i2], this.euler(-bend, 0, 0));
  }

  // ------------------------------------------------------------ trunk: a springy curve of constant length from face to target
  solveTrunk(dt) {
    const P = this.pose, HM = this.H.M[0], base = this.trunkBase.copy(this.TS).applyMatrix4(HM), bd = this.v2.copy(this.TD).transformDirection(HM);
    const T = this.tip.step(dt).out(this.v3), E = this.tipDir.step(dt).out(this.v4).normalize();
    const sc = this.scaleOf(HM), TL = this.TL * sc * P.stretch.x;
    const far = T.distanceTo(base), reach = TL * 1.24; if (far > reach) T.sub(base).multiplyScalar(reach / far).add(base);
    // find handle length that gives the right arc length
    let lo = 0.02, hi = 3.2 * sc; const p1 = this.p1 || (this.p1 = V()), p2 = this.p2 || (this.p2 = V());
    const len = k => { p1.copy(base).addScaledVector(bd, Math.min(k, 0.62 * sc)); p2.copy(T).addScaledVector(E, -k); return this.bezier(base, p1, p2, T); };
    for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (len(k) > TL) hi = k; else lo = k; }
    len((lo + hi) / 2);
    this.mid1.setV(p1).step(dt).out(p1); this.mid2.setV(p2).step(dt).out(p2);
    if (this.snapTrunk) { this.mid1.snap(p1.x, p1.y, p1.z); }
    const Lc = this.bezier(base, p1, p2, T), st = Lc / this.TL, R = this.trunkP, D = this.trunkT;
    for (let i = 0; i < this.NT; i++) {
      const s = this.ts[i] * st;
      if (s <= 0) { R[i].copy(base).addScaledVector(bd, s); D[i].copy(bd); continue; }
      let j = 1; while (j < 32 && this.bezL[j] < s) j++;
      const f = clamp((s - this.bezL[j - 1]) / (this.bezL[j] - this.bezL[j - 1]), 0, 1.6);
      R[i].copy(this.bez[j]).sub(this.bez[j - 1]); D[i].copy(R[i]).normalize(); R[i].multiplyScalar(f).add(this.bez[j - 1]);
    }
    // stay outside head and tummy
    this.collide(R, sc);
    // extra curl of the end (holding things, waving)
    const c = P.curl.x; if (Math.abs(c) > 0.01) this.curlTip(R, D, c, sc);
    for (let i = 1; i < this.NT; i++) { D[i].copy(R[Math.min(i + 1, this.NT - 1)]).sub(R[i - 1]).normalize(); }
    D[0].copy(bd);
    // frames, carried along without twisting
    const u = this.v1.copy(this.TU).transformDirection(HM), side = this.v2, M = this.H.M, k0 = this.H.names.trunk0;
    for (let i = 0; i < this.NT; i++) {
      u.addScaledVector(D[i], -u.dot(D[i])).normalize(); side.crossVectors(u, D[i]);
      const f = this.trunkFat[i] * sc * (1 / Math.sqrt(clamp(st, 0.8, 1.5)) * 0.6 + 0.4);
      const m = this.m1.makeBasis(side, u, D[i]); m.scale(this.v3.set(f, f, st)); m.multiply(this.bindInv);
      const pv = this.H.piv[k0 + i], e = m.elements, x = pv.x, y = pv.y, z = pv.z;
      m.setPosition(R[i].x - (e[0] * x + e[4] * y + e[8] * z), R[i].y - (e[1] * x + e[5] * y + e[9] * z), R[i].z - (e[2] * x + e[6] * y + e[10] * z));
      M[k0 + i].copy(m);
    }
    this.trunkTip.copy(R[this.NT - 1]); this.trunkTipDir.copy(D[this.NT - 1]); this.trunkUp = (this.trunkUp || V()).copy(u);
  }
  scaleOf(m) { const e = m.elements; return Math.hypot(e[0], e[1], e[2]); }
  bezier(a, b, c, d) {
    let L = 0; const B = this.bez;
    for (let i = 0; i <= 32; i++) {
      const t = i / 32, s = 1 - t, w0 = s * s * s, w1 = 3 * s * s * t, w2 = 3 * s * t * t, w3 = t * t * t;
      B[i].set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3);
      if (i) L += B[i].distanceTo(B[i - 1]); this.bezL[i] = L;
    }
    return L;
  }
  collide(R, sc) {
    const n = this.NT, cs = this.cols || (this.cols = [V(), V(), V(), V()]), rs = [0.50, 0.53, 0.30, 0.30], w = this.v1;
    const b = this.B, h = this.H.M[0];
    cs[0].set(0, 0.60, 0.13).applyMatrix4(b.M[b.names.belly]); cs[1].set(0, 0.05, -0.02).applyMatrix4(h); cs[2].set(-0.33, -0.18, 0.175).applyMatrix4(h); cs[3].set(0.33, -0.18, 0.175).applyMatrix4(h);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 5; i < n; i++) for (let j = 0; j < 4; j++) {
        if (j > 0 && i < 8) continue;
        w.copy(R[i]).sub(cs[j]); const d = w.length(), r = (rs[j] + mix(0.15, 0.105, i / n)) * sc;
        if (d < r) R[i].addScaledVector(w, (r - d) / Math.max(d, 1e-3) * 0.8);
      }
      for (let i = 2; i < n - 1; i++) R[i].multiplyScalar(0.6).addScaledVector(R[i - 1], 0.2).addScaledVector(R[i + 1], 0.2);
    }
  }
  curlTip(R, D, c, sc) {
    // rotate the last third progressively about the sideways axis, rebuilding positions
    const n = this.NT, from = Math.round(n * 0.52), ax = this.v1, step = c / (n - from), q = this.q1, t = this.v3;
    this.v4.set(0, 1, 0).transformDirection(this.H.M[0]);
    ax.crossVectors(D[from], this.v4); if (ax.lengthSq() < 0.05) ax.set(1, 0, 0); ax.normalize();
    let prev = R[from].clone(), old = R[from].clone();
    for (let i = from + 1; i < n; i++) {
      t.copy(R[i]).sub(old); old.copy(R[i]); q.setFromAxisAngle(ax, step * (i - from)); t.applyQuaternion(q); R[i].copy(prev).add(t); prev.copy(R[i]);
    }
  }

  // ------------------------------------------------------------ gaze
  look(dt) {
    const g = this.gaze.step(dt).out(this.v3);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, e = this.v1.set(this.eyeP.x * s, this.eyeP.y, this.eyeP.z).applyMatrix4(this.H.M[0]);
      const d = this.v2.copy(g).sub(e).applyQuaternion(this.headInv).normalize();
      const f = this.v4.set(this.eyeD.x * s * 0.45, 0, 1).normalize();
      // keep the iris on the visible part of the eye
      const c = d.dot(f), lim = 0.86; if (c < lim) { d.addScaledVector(f, -c).normalize().multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(f, lim); }
      this.gazeDir[i].copy(d); this.eyeU[i].uGaze.value.copy(d);
    }
  }

  // ------------------------------------------------------------ finger dents
  // hit: {mesh:'H'|'B', rest, normal}; returns a handle whose depth is a spring
  press(hit, radius = 0.17, depth = 0.10) {
    const P = { mesh: hit.mesh, c: hit.rest.clone(), n: hit.normal.clone().multiplyScalar(-1), r: radius, d: new Spring(0, 5.5, 0.55), alive: true }; P.d.t = depth;
    const list = this.presses.filter(p => p.mesh === P.mesh); if (list.length >= MAX_PRESS) this.presses.splice(this.presses.indexOf(list[0]), 1);
    this.presses.push(P); return P;
  }
  release(p) { if (!p) return; p.alive = false; p.d.t = 0; p.d.f = 3.4; p.d.z = 0.16; p.age = 0; }
  pressStep(dt) {
    for (const m of [this.H, this.B]) for (let i = 0; i < MAX_PRESS; i++) m.push[i].w = 0;
    const n = { H: 0, B: 0 };
    for (let i = this.presses.length - 1; i >= 0; i--) {
      const p = this.presses[i]; p.d.step(dt); if (!p.alive && (p.age += dt) > 1.6) { this.presses.splice(i, 1); continue; }
      const m = p.mesh === 'H' ? this.H : this.B, k = n[p.mesh]++; if (k >= MAX_PRESS) continue;
      m.press[k].set(p.c.x, p.c.y, p.c.z, p.r); m.push[k].set(p.n.x, p.n.y, p.n.z, p.d.x);
    }
  }

  upload() {
    const G = this.group.matrixWorld, m = this.m2;
    this.group.updateMatrixWorld();
    for (const o of [this.H, this.B]) for (let i = 0; i < o.n; i++) {
      const e = m.multiplyMatrices(G, o.M[i]).elements, u = o.u, k = i * 3;
      u[k].set(e[0], e[4], e[8], e[12]); u[k + 1].set(e[1], e[5], e[9], e[13]); u[k + 2].set(e[2], e[6], e[10], e[14]);
    }
    for (const em of this.eyes) em.matrixWorld.multiplyMatrices(G, em.matrix);
    this.B.uniforms.uHead.value.multiplyMatrices(G, this.H.M[0]).invert(); this.B.uniforms.uJaw.value.multiplyMatrices(G, this.H.M[this.H.names.jaw]).invert();   // for the throat, see skin.js
  }
  occluders(out) {
    const n = this.NT, G = this.group.matrixWorld, sc = this.scaleOf(G);
    for (let i = 0; i < 5; i++) { const k = Math.round(mix(6, n - 1, i / 4)); this.v1.copy(this.trunkP[k]).applyMatrix4(G); out[i].set(this.v1.x, this.v1.y, this.v1.z, mix(0.155, 0.115, i / 4) * sc); }
    const b = this.B; for (let i = 0; i < 2; i++) { const a = b.names[i ? 'armR2' : 'armL2']; this.v1.copy(b.piv[a]).applyMatrix4(b.M[a]).applyMatrix4(G); out[5 + i].set(this.v1.x, this.v1.y, this.v1.z, 0.15 * sc); }
  }
  // world position of a point given in a bone's bind space
  at(mesh, bone, x, y, z, out) { const o = this[mesh]; return out.set(x, y, z).applyMatrix4(o.M[o.names[bone]]).applyMatrix4(this.group.matrixWorld); }

  // ------------------------------------------------------------ what is under the finger?
  skinProxy(p, o) {
    const u = o.u, r = p.rest, out = p.pos;
    for (let i = 0; i < p.n; i++) {
      const x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2]; let a = 0, b = 0, c = 0;
      for (let k = 0; k < 4; k++) {
        const w = p.bw[i * 4 + k]; if (w === 0) continue; const j = p.bi[i * 4 + k] * 3, X = u[j], Y = u[j + 1], Z = u[j + 2];
        a += w * (X.x * x + X.y * y + X.z * z + X.w); b += w * (Y.x * x + Y.y * y + Y.z * z + Y.w); c += w * (Z.x * x + Z.y * y + Z.z * z + Z.w);
      }
      out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = c;
    }
  }
  pick(ray, skipTrunk = false) {
    this.skinProxy(this.Hp, this.H); this.skinProxy(this.Bp, this.B);
    let best = null, bt = 1e9; const o = ray.origin, d = ray.direction;
    for (const [p, name] of [[this.Hp, 'H'], [this.Bp, 'B']]) {
      const q = p.pos, I = p.idx;
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        if (skipTrunk && name === 'H' && p.part[I[i]] === 3) continue;
        const e1x = q[b] - q[a], e1y = q[b + 1] - q[a + 1], e1z = q[b + 2] - q[a + 2], e2x = q[c] - q[a], e2y = q[c + 1] - q[a + 1], e2z = q[c + 2] - q[a + 2];
        const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det < 1e-9) continue; const inv = 1 / det, tx = o.x - q[a], ty = o.y - q[a + 1], tz = o.z - q[a + 2], u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d.x * qx + d.y * qy + d.z * qz) * inv;
        if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t < 0.01 || t >= bt) continue;
        bt = t; best = { p, name, i, u, v };
      }
    }
    // eyes sit in their sockets: a simple sphere test
    for (let i = 0; i < 2; i++) {
      const c = this.v1.setFromMatrixPosition(this.eyes[i].matrixWorld), r = 0.182 * this.scaleOf(this.eyes[i].matrixWorld), oc = this.v2.copy(o).sub(c), b = oc.dot(d), dd = b * b - oc.lengthSq() + r * r;
      if (dd > 0) { const t = -b - Math.sqrt(dd); if (t > 0 && t < bt + 0.03) { const pt = o.clone().addScaledVector(d, t); return { part: 'eye', side: i ? 1 : -1, id: 13 + i, t, point: pt, mesh: null, normal: V(0, 0, 1), rest: V(this.eyeP.x * (i ? 1 : -1), this.eyeP.y, this.eyeP.z) }; } }
    }
    if (!best) return null;
    const { p, i, u, v } = best, I = p.idx, a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, w = 1 - u - v, f = (A, k) => A[a + k] * w + A[b + k] * u + A[c + k] * v;
    const id = p.part[w > u && w > v ? I[i] : u > v ? I[i + 1] : I[i + 2]], rest = V(f(p.rest, 0), f(p.rest, 1), f(p.rest, 2));
    return { part: PARTS[id], id, side: [4, 7, 9].includes(id) ? -1 : [5, 8, 10].includes(id) ? 1 : rest.x < 0 ? -1 : 1, t: bt, mesh: best.name, rest, normal: V(f(p.nor, 0), f(p.nor, 1), f(p.nor, 2)).normalize(), point: V(f(p.pos, 0), f(p.pos, 1), f(p.pos, 2)) };
  }
  occ() { return MAX_OCC; }
}
