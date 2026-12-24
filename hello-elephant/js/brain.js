// How the elephant feels and moves. Every frame the targets are rebuilt from scratch, layer by layer:
// being alive (breath, blink, sway) -> feelings -> what a finger just did -> the act it is playing. Springs in elephant.js do the rest.
import * as THREE from 'three';
import { shared } from './light.js';
import { clamp, mix, smooth, wander, Spring } from './spring.js';
import { groundY } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SIDES = [['L', -1], ['R', 1]], REST = 2;

// Walking on all fours. In the body's own space +z is down and +y is ahead (the sitting body tipped forward).
export function walkLimbs(E, phase, amount, stride = 0.42) {
  const set = (k, ph, s, inn) => {
    const c = Math.sin(ph) * stride * amount, up = Math.max(0, Math.cos(ph)) * amount;           // swing, and lift while swinging forward
    E.limb[(k === 'a' ? 'aU' : 'lU') + s[0]].set(inn * s[1], c + up * 0.16, 1); E.limb[(k === 'a' ? 'aL' : 'lL') + s[0]].set(inn * 0.4 * s[1], c - up * 0.55, 1);
    if (k === 'l') E.footBend[s[0]].t = up * 0.5; else E.handBend[s[0]] = up * 0.5;
  };
  set('l', phase, SIDES[0], 0.03); set('a', phase + 1.57, SIDES[0], -0.10); set('l', phase + 3.14, SIDES[1], 0.03); set('a', phase + 4.71, SIDES[1], -0.10);
}

export class Brain {
  constructor(E, cam, on = {}) {
    this.E = E; this.cam = cam; this.on = on; E.handBend = { L: 0, R: 0 };
    this.t = 0; this.fingers = new Map(); this.act = null; this.stand = 0; this.walkPhase = 0; this.walkAmt = 0;
    this.feel = { laugh: 0, happy: 0.2, wonder: 0, bliss: 0 };           // 0..1, fade by themselves
    this.r = { earL: 0, earR: 0, handL: 0, handR: 0, footL: 0, footR: 0, tail: 0, tummy: 0, hair: 0, mouth: 0, cheekL: 0, cheekR: 0, eyeL: 0, eyeR: 0 };
    this.blink = 0; this.nextBlink = 1.5; this.focus = null; this.focusOn = V(); this.hide = 0; this.chew = 0; this.puffL = null;
    this.restSide = -1; this.nextRest = 9; this.tipT = V(-0.42, 0.62, 1.12); this.tipD = V(-0.5, 0.7, 0.35); this.held = null; this.away = 0; this.lean = V(); this.leanT = V();
    this.trunkCurl = 0; this.stretch = 1; this.lookV = V(0, 1.5, 6); this.flap = 0; this.wiggle = new Spring(0, 2, 0.3); this.leanS = [new Spring(0, 1.6, 0.8), new Spring(0, 1.6, 0.8), new Spring(0, 1.6, 0.8)];
    this.base = V(0, 1.55, 0.45); this.water = 0;
  }
  // ---------------------------------------------------------------- fingers
  // Where along the finger's line of sight should the trunk meet it? As close to the glass as the trunk can manage.
  meet(ray, hit, out) {
    const o = ray.origin, d = ray.direction, B = this.E.trunkBase, R = this.E.TL * 1.12;
    if (hit) { out.copy(hit.point).addScaledVector(d, -0.10); const l = out.distanceTo(B); if (l > R * 0.35 || hit.part === 'eye') return out; }
    // sphere of reach against the line of sight: take the nearer crossing, or the closest point if it misses
    const bx = o.x - B.x, by = o.y - B.y, bz = o.z - B.z, b = bx * d.x + by * d.y + bz * d.z, l2 = bx * bx + by * by + bz * bz, aside = Math.sqrt(Math.max(0, l2 - b * b));
    const Rk = this.E.TL * mix(0.66, 1.12, smooth(0.25, 1.0, aside)), c = l2 - Rk * Rk, q = b * b - c;   // straight ahead of the face she stays closer, so that there is trunk to spare for a curl
    let t = q > 0 ? -b - Math.sqrt(q) : -b; out.copy(o).addScaledVector(d, t);
    if (q > 0 && out.z > 1.75) { const k = (1.75 - o.z) / d.z, p = this.tmp || (this.tmp = V()); p.copy(o).addScaledVector(d, k); if (p.distanceTo(B) < R) out.copy(p); }
    const gy = groundY(out.x, out.z) + 0.10; if (out.y < gy) { const k = (gy - o.y) / d.y; out.copy(o).addScaledVector(d, k); }
    return out;
  }
  down(id, ray, hit) {
    const f = { hit, ray, target: this.meet(ray, hit, V()), press: null, boop: false, t: 0, part: hit?.part, speed: 0, side: hit?.side, late: 0, woke: this.t };
    if (hit?.mesh) f.press = this.E.press(hit, ...({ tummy: [0.24, 0.150], cheek: [0.17, 0.10], ear: [0.18, 0.09], trunk: [0.11, 0.045], head: [0.20, 0.085], foot: [0.16, 0.07], hand: [0.13, 0.055], tail: [0.08, 0.03], mouth: [0.12, 0.05] }[hit.part] || [0.16, 0.08]));
    this.fingers.set(id, f); if (hit) this.touched(hit, f); this.nextBlink = Math.max(this.nextBlink, this.t + 0.5); return f;
  }
  move(id, ray, hit) {
    const f = this.fingers.get(id); if (!f) return; const old = V().copy(f.target); f.ray = ray; f.hit = hit; this.meet(ray, hit, f.target); f.speed = mix(f.speed, old.distanceTo(f.target) * 60, 0.3); f.moved = (f.moved || 0) + old.distanceTo(f.target);
    if (f.press && hit?.mesh === f.press.mesh) { f.press.c.lerp(hit.rest, 0.65); f.press.n.lerp(hit.normal.multiplyScalar(-1), 0.4).normalize(); f.press.d.t = Math.max(f.press.d.t, 0.05); }
    else if (f.press) { this.E.release(f.press); f.press = null; }
    if (!f.press && hit?.mesh) f.press = this.E.press(hit, 0.17, 0.08);
    if (hit && hit.part !== f.part) { f.part = hit.part; f.side = hit.side; this.touched(hit, f, true); }
  }
  up(id) { const f = this.fingers.get(id); if (!f) return; this.E.release(f.press); this.fingers.delete(id); this.lastUp = this.t; this.lastTarget = f.target.clone(); }
  // A thumb left on the glass (a parent holding the phone) is not a wish. After REST seconds without moving, a finger no longer
  // holds the elephant's attention at the edge of the screen, or anywhere while a scene is playing; the programme never waits for it.
  get lead() { let l = null; for (const f of this.fingers.values()) if (this.t - f.woke < REST || !(f.edge || this.onStage || this.act)) l = f; return l; }
  get stirring() { for (const f of this.fingers.values()) if (this.t - f.woke < REST) return true; return false; }

  touched(hit, f, dragging) {
    const r = this.r, k = hit.side < 0 ? 'L' : 'R', F = this.feel, lag = this.E.lag;
    switch (hit.part) {
      case 'ear': r['ear' + k] = 1; this.tiltTo = hit.side; lag['ear' + k].v.z -= 2.2; F.happy = 1; break;
      case 'tummy': r.tummy = 1; F.laugh = Math.max(F.laugh, dragging ? 0.75 : 1); lag.belly.v.z -= 1.6; lag.belly.v.y += 0.6; break;
      case 'head': r.hair = 1; F.bliss = 1; lag.hair.v.x += hit.side * 2.5; break;
      case 'cheek': r['cheek' + k] = 1; F.happy = 1; break;
      case 'mouth': r.mouth = 1; F.happy = 1; break;
      case 'eye': r['eye' + k] = 1; F.happy = 1; break;
      case 'trunk': F.happy = 1; this.flap = 1; this.trunkCurl += 0.8; break;
      case 'hand': r['hand' + k] = 1; F.happy = 1; break;
      case 'foot': r['foot' + k] = 1; F.happy = 1; this.stomp = { k, t: 0, hit: false }; break;
      case 'tail': r.tail = 1; F.happy = 1; F.wonder = 0.6; break;
    }
    this.on.touch?.(hit.part, k, dragging, hit);
  }

  // ---------------------------------------------------------------- acts: small performances. fn(t, dt) returns true when it is over.
  play(fn, { trunk = true, name = '' } = {}) { this.act?.done?.(); return new Promise(res => { this.act = { fn, t: 0, trunk, name, done: res }; }); }
  stop() { const a = this.act; this.act = null; a?.done?.(); }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.t += dt; const t = this.t, E = this.E, P = E.pose, F = this.feel, r = this.r, lead = this.lead, st = this.stand;
    const decay = (o, k, s) => { o[k] = Math.max(0, o[k] - dt / s); };
    decay(F, 'laugh', 1.5); F.happy = Math.max(0.2, F.happy - dt / 5); decay(F, 'wonder', 2.5); decay(F, 'bliss', lead?.part === 'head' ? 9 : 2.2);
    for (const k in r) decay(r, k, k[0] === 'e' && k[1] === 'a' ? 1.0 : k === 'tail' ? 1.6 : 1.3); this.flap = Math.max(0, this.flap - dt / 1.2);
    if (lead && lead.part === 'tummy' && lead.speed > 0.4) F.laugh = Math.max(F.laugh, 0.8);
    const laugh = smooth(0, 0.55, F.laugh), bliss = smooth(0, 0.5, F.bliss) * (1 - laugh), happy = F.happy, bob = Math.sin(t * 21) * laugh;

    // ---- eyes choose something to rest on
    const cp = this.cam.position, g = this.lookV;
    if (lead) g.copy(lead.target); else if (this.focus) g.copy(this.focus); else if (this.lastTarget && t - this.lastUp < 0.9) g.copy(this.lastTarget);
    else g.set(cp.x + wander(t * 0.55, 1) * 1.5, cp.y - 0.15 + wander(t * 0.5, 4) * 0.7, cp.z);
    if (E.group.scale.x !== 1 || E.group.position.y !== 0) g.sub(E.group.position).divideScalar(E.group.scale.x);
    if (this.lookedAt && this.lookedAt.distanceTo(g) > 1.4 && t > this.nextBlink - 1.2 && !this.hide) this.nextBlink = t; (this.lookedAt || (this.lookedAt = V())).copy(g);
    E.gaze.setV(g);
    const hx = g.x - P.x.x, hy = g.y - 1.65, hz = Math.max(0.6, g.z - 0.1), turn = st ? clamp(Math.atan2(Math.sin(Math.atan2(hx, g.z - P.z.x) - P.yaw.x), Math.cos(Math.atan2(hx, g.z - P.z.x) - P.yaw.x)), -1.1, 1.1) : clamp(Math.atan2(hx, hz), -1.1, 1.1), tip = clamp(Math.atan2(hy, hz), -0.9, 0.9);

    // ---- base pose
    this.turnK = mix(this.turnK ?? 0.5, lead?.hit ? 0.10 : 0.52, 1 - Math.exp(-dt * 8)); const TK = this.turnK;
    const sway = wander(t * 0.8, 2), br = Math.sin(t * 1.75);
    P.squash.t = 1 + br * 0.006 + (laugh ? bob * 0.012 : 0); P.hipsX.t = 0; P.hipsZ.t = sway * 0.025; P.spineX.t = -tip * 0.10 + 0.015 * br; P.spineY.t = turn * 0.30 * TK; P.spineZ.t = -sway * 0.03;
    P.headY.t = turn * TK + wander(t * 0.4, 7) * 0.05; P.headX.t = -tip * (0.18 + 0.46 * TK) + 0.02 * br - 0.02; P.headZ.t = (lead || this.focus ? turn * -0.10 : 0) + wander(t * 0.33, 3) * 0.085;
    P.jaw.t = 0.10 + happy * 0.26; P.tongue.t = 0;
    P.foldL.t = P.foldR.t = -0.80; P.droopL.t = P.droopR.t = 0.30; P.curlL.t = P.curlR.t = 0.25;
    P.foldL.t += Math.sin(t * 0.9) * 0.10; P.foldR.t += Math.sin(t * 0.9 + 0.5) * 0.10;
    P.hideL.t = P.hideR.t = this.hide; for (const k of ['foldL', 'foldR', 'droopL', 'droopR', 'curlL', 'curlR']) P[k].t *= 1 - this.hide; if (this.hide && this.peekW) { P.hideL.t -= this.peekW[0] * 0.62; P.hideR.t -= this.peekW[1] * 0.62; P.headZ.t += (this.peekW[0] - this.peekW[1]) * 0.13; P.lowL.t = P.lowR.t = 0.5; P.headX.t += 0.10; }
    P.lidL.t = P.lidR.t = 1 + clamp(tip, 0, 0.7) * 0.42 - clamp(-tip, 0, 0.8) * 0.10; P.lowL.t = P.lowR.t = 0.05 + happy * 0.20; P.browL.t = P.browR.t = 0.05; P.browTL.t = P.browTR.t = 0.22 + clamp(-tip, 0, 0.8) * 0.7; P.pupil.t = 0.50 + 0.05 * happy;
    const R = E.REST;
    for (const [k, s] of SIDES) {
      const w = wander(t * 0.7, s * 3) * 0.05;
      E.limb['aU' + k].set(R.aU[0] * s, R.aU[1], R.aU[2] + w); E.limb['aL' + k].set(R.aL[0] * s, R.aL[1] + w, R.aL[2]);
      E.limb['lU' + k].set(R.lU[0] * s, R.lU[1], R.lU[2]); E.limb['lL' + k].set(R.lL[0] * s, R.lL[1] + Math.max(0, wander(t * 0.6, s * 5)) * 0.05, R.lL[2]);
      E.footBend[k].t = wander(t * 0.8, s * 8) * 0.12; E.handBend[k] = 0;
    }
    const wag = Math.sin(t * 1.6) * 0.10, out = this.tailOut ?? smooth(-0.45, 0.05, Math.sin(t * 0.42 + 0.6));   // for most of the time the tail peeps out beside her, where it can be caught
    for (let i = 0; i < 6; i++) { E.tail[i].y.t = mix(0.38, i < 1 ? 0.10 : -0.20, out) + wag * (0.4 + i * 0.22) + r.tail * Math.sin(t * 13 - i * 0.7) * 0.26; E.tail[i].x.t = 0.05 + out * 0.12 + Math.sin(t * 0.8 - i * 0.4) * 0.04 + r.tail * 0.10; }

    // ---- feelings
    P.jaw.t += laugh * (0.62 + bob * 0.10) + F.wonder * 0.30 + bliss * 0.05;
    P.headX.t -= laugh * 0.13 - bob * 0.025; P.spineX.t -= laugh * 0.05; P.headZ.t += laugh * 0.05 * Math.sin(t * 5.2);
    for (const s of ['L', 'R']) { P['low' + s].t = mix(P['low' + s].t, 1, laugh); P['lid' + s].t = Math.min(P['lid' + s].t, mix(1, 0.0, laugh), mix(1, 0.05, bliss * 0.92)); P['brow' + s].t += laugh * 0.9 + F.wonder * 1.1 + bliss * 0.5; P['browT' + s].t += laugh * 0.15 + F.wonder * 0.25; }
    P.foldL.t += laugh * (0.35 + Math.sin(t * 17) * 0.16) + F.wonder * 0.55 + this.flap * (0.3 + Math.sin(t * 15) * 0.45); P.foldR.t += laugh * (0.35 + Math.sin(t * 17 + 0.6) * 0.16) + F.wonder * 0.55 + this.flap * (0.3 + Math.sin(t * 15 + 0.4) * 0.45);
    P.droopL.t -= (F.wonder + this.flap) * 0.28; P.droopR.t -= (F.wonder + this.flap) * 0.28; P.pupil.t += F.wonder * 0.10;
    P.headZ.t += bliss * 0.10 * (lead ? Math.sign(lead.target.x || 1) : 1); P.headX.t -= bliss * 0.05;
    if (laugh > 0) for (const [k, s] of SIDES) { const a = Math.sin(t * 12 + s) * 0.10 * laugh; E.limb['aU' + k].set(mix(R.aU[0], 0.42, laugh) * s, mix(R.aU[1], -0.70, laugh) + a, mix(R.aU[2], 0.55, laugh)); E.limb['aL' + k].set(mix(R.aL[0], -0.42, laugh) * s, mix(R.aL[1], 0.18, laugh) + a, mix(R.aL[2], 0.88, laugh)); E.limb['lL' + k].a[1].t += (0.10 + 0.16 * Math.sin(t * 11 + s * 1.6)) * laugh; E.footBend[k].t -= 0.25 * laugh * Math.sin(t * 11 + s); }
    if (laugh > 0.3 && t > (this.nextShake || 0)) { E.lag.belly.v.y += 0.55 * laugh; this.nextShake = t + 0.30; }

    // ---- what fingers did
    for (const [k, s] of SIDES) {
      const er = r['ear' + k]; if (er) { P['fold' + k].t += er * (0.35 + Math.sin(t * 24) * 0.5 * er); P['droop' + k].t -= er * 0.25; P.headZ.t -= s * 0.13 * smooth(0, 0.5, er); }
      const hr = smooth(0, 0.35, r['hand' + k]); if (hr) { const w = Math.sin(t * 11) * 0.22; E.limb['aU' + k].set(mix(R.aU[0], 0.78, hr) * s, mix(R.aU[1], -0.10, hr), mix(R.aU[2], 0.62, hr)); E.limb['aL' + k].set((mix(R.aL[0], 0.10, hr) + w * hr) * s, mix(R.aL[1], 0.82, hr), mix(R.aL[2], 0.55, hr)); }
      const fr = r['foot' + k]; if (fr) E.footBend[k].t += Math.sin(t * 16) * 0.40 * fr;
      const yr = smooth(0, 0.3, r['eye' + k]); if (yr || (lead?.part === 'eye' && lead.side === s)) { P['lid' + k].t = 0; P['low' + k].t = 0.75; P.headZ.t += 0.06 * s; }
      const ck = r['cheek' + k]; if (ck) { P['low' + k].t = Math.max(P['low' + k].t, 0.6 * smooth(0, .4, ck)); P.headZ.t -= 0.07 * s * ck; P.jaw.t += 0.12 * ck; }
    }
    if (r.mouth) { P.jaw.t += 0.75 * smooth(0, 0.5, r.mouth); P.tongue.t = 1; }
    if (this.stomp) { const s = this.stomp, u = (s.t += dt); const k = s.k, up = smooth(0, 0.20, u) * smooth(0.40, 0.30, u); E.limb['lU' + k].a[1].t += up * 0.42; E.limb['lL' + k].a[1].t += up * 0.62; if (u > 0.36 && !s.hit) { s.hit = true; P.squash.v -= 1.0; E.lag.belly.v.y -= 1.0; E.lag.earL.v.y -= 1; E.lag.earR.v.y -= 1; this.on.stomp?.(k); } if (u > 0.7) this.stomp = null; }
    // chewing: jaw circles, a cheek fills
    if (this.chew > 0) { const c = t * 9; P.jaw.t = 0.12 + 0.20 * (0.5 + 0.5 * Math.sin(c)); P.headX.t += 0.02 * Math.sin(c); P.lowL.t = P.lowR.t = 0.45; P.lidL.t = P.lidR.t = Math.min(P.lidL.t, 0.75); }
    this.cheeks(this.chew);

    // ---- trunk at rest: now one side, now the other, now curled up
    if (t > this.nextRest) { this.nextRest = t + 7 + Math.random() * 7; const p = Math.random(); this.restSide = p < 0.4 ? -1 : p < 0.8 ? 1 : 0; }
    const T = this.tipT, D = this.tipD, rs = this.restSide; let f = 1.5, z = 0.75, curl = 0;
    if (rs) { T.set(rs * (0.42 + 0.06 * wander(t, 5)), 0.62 + 0.05 * wander(t, 6), 1.10); D.set(rs * 0.6, 0.75, 0.02); } else { T.set(-0.30 + 0.10 * wander(t, 5), 1.02 + 0.04 * wander(t, 6), 1.28); D.set(-0.60, 0.80, -0.10); }
    if (laugh > 0.05) { const s = rs || 1; T.lerp(this.e || (this.e = V()).set(0, 0, 0), 0); T.set(s * 0.66, 1.15 + bob * 0.03, 1.12); D.set(s * 0.7, 0.8, 0.1); f = 2.4; }
    P.stretch.t = 1; this.trunkCurl *= Math.exp(-dt * 3); curl = this.trunkCurl; this.leanT.set(0, 0, 0);

    // ---- standing up / walking overrides the sitting pose
    E.upright = st > 0; P.pitch.t = st * Math.PI / 2; if (st > 0) this.standing(dt, turn, tip, T, D);

    // ---- the act on stage
    if (this.act) { const a = this.act; a.t += dt; const over = a.fn(a.t, dt, { P, T, D, set: (F_, Z_) => { f = F_; z = Z_ ?? z; }, curl: c => { curl = c; } }); if (over && this.act === a) { this.act = null; a.done(); } }

    // ---- a finger always wins the trunk (unless the act needs it)
    if (lead && !(this.act?.trunk) && !this.busyTrunk && st === 0) {
      lead.t += dt; T.copy(lead.target); const B = E.trunkBase;
      // the finger meets the side of the tip: curled up when it is high, hanging when it is low. Pointed straight at the glass, a trunk looks like a snout.
      const rise = smooth(0.80, 1.40, T.y), own = smooth(1.30, 0.80, T.z), sx = T.x - B.x; D.set(sx / (Math.abs(sx) + 0.12) * mix(0.75, 0.45, Math.abs(rise * 2 - 1)), mix(-0.9, mix(0.9, 0.25, own), rise), mix(0.10, mix(-0.30, -0.75, own), rise)).normalize();   // own = on her own face or ear: she reaches back to it f = lead.t < 0.5 ? 4.2 : 6.0; z = 0.62;
      const over = T.distanceTo(B) / (E.TL); P.stretch.t = clamp(over * 1.02, 1, 1.42); this.leanT.set(clamp((T.x - B.x) * 0.10, -0.16, 0.16), 0, clamp((over - 0.9) * 0.3, 0, 0.16)); P.spineX.t += clamp((over - 0.95) * 0.35, 0, 0.16); P.spineZ.t -= clamp((T.x - B.x) * 0.10, -0.12, 0.12);
      if (T.y > 2.2) P.headX.t -= 0.08;
      lead.near = E.trunkTip.distanceTo(T); if (!lead.boop && lead.near < 0.16) { lead.boop = true; this.wiggle.v += 9; this.on.boop?.(T, lead); }
    }
    const ls = this.leanS; ls[0].t = this.leanT.x; ls[1].t = this.leanT.y; ls[2].t = this.leanT.z; this.off = this.off || V(); this.off.set(ls[0].step(dt), ls[1].step(dt), ls[2].step(dt));
    if (this.wipe_) { this.off.x += this.wipe_.x; this.off.z += this.wipe_.z; P.y.t = this.wipe_.y; }
    if (st === 0) { P.x.t = this.off.x; P.z.t = this.off.z; P.yaw.t = 0; if (!this.wipe_) P.y.t = 0; }

    // ---- blink last, so nothing keeps the eyes from it
    if (t > this.nextBlink) { this.blinkT = t; this.nextBlink = t + 2.2 + Math.random() * 3.4; if (Math.random() < 0.18) this.nextBlink = t + 0.32; }
    const b = t - (this.blinkT ?? -9), shut = b < 0.17 ? 1 - Math.abs(b / 0.085 - 1) : 0; P.lidL.f = P.lidR.f = 12;
    if (b < 0.13) { P.lidL.t = P.lidR.t = 0; P.lidL.f = P.lidR.f = 15; }

    E.tip.tune(f, z); E.tipDir.tune(Math.min(f, 3.4), 0.75); E.tip.setV(T); E.tipDir.setV(D); P.curl.t = curl;
    // little ripple through the trunk (boop, swallow, water going up)
    const w = this.wiggle.step(dt); for (let i = 0; i < E.NT; i++) { const u = i / (E.NT - 1); let k = 1 + w * 0.16 * Math.sin(u * 9 - 1) * u + Math.max(0, w) * 0.22 * smooth(0.75, 1, u); if (this.gulps) for (const gq of this.gulps) { const x = (u - gq.u) / 0.10; k += 0.42 * Math.exp(-x * x); } E.trunkFat[i] = clamp(k, 0.7, 1.6); }
    if (this.gulps) { for (const gq of this.gulps) gq.u += gq.v * dt; this.gulps = this.gulps.filter(q => q.u > -0.2 && q.u < 1.2); }
    E.update(dt);
  }

  standing(dt, turn, tip, T, D) {
    const E = this.E, P = E.pose, w = this.walkAmt, ph = (this.walkPhase += dt * 5.2 * (this.walkSpeed ?? 1) * (w > 0.02 ? 1 : 0));
    P.headX.t = -P.pitch.x + 0.06 - tip * 0.3 + Math.sin(ph * 2) * 0.03 * w + (this.headUp || 0); P.headY.t = (this.headTurn ?? turn * 0.5); P.headZ.t = Math.sin(ph) * 0.04 * w + (this.headTilt || 0);
    P.spineX.t = 0.04; P.spineY.t = 0; P.spineZ.t = Math.sin(ph) * 0.05 * w; P.hipsZ.t = -Math.sin(ph) * 0.05 * w; P.hipsX.t = 0;
    walkLimbs(E, ph, w); P.y.t = 0.46 + Math.abs(Math.sin(ph)) * 0.022 * w;
    for (let i = 0; i < 6; i++) { E.tail[i].y.t = (i ? 0 : 0.88) + Math.sin(this.t * 3.4 - i * 0.5) * 0.10; E.tail[i].x.t = (i > 3 ? -0.22 : -0.50) * (this.tailUp ?? 1); }
    P.foldL.t = P.foldR.t = -0.55 + Math.sin(ph) * 0.06; P.foldR.t = -0.55 - Math.sin(ph) * 0.06;
    // trunk hangs ahead of the face
    const yaw = P.yaw.x, fx = Math.sin(yaw), fz = Math.cos(yaw), B = E.trunkBase; T.set(B.x + fx * 0.62 + Math.cos(yaw) * Math.sin(ph) * 0.06, B.y - 0.92, B.z + fz * 0.62); D.set(fx * 0.35, -0.85, fz * 0.35);
    if (this.holdTail) { const h = this.holdTail; T.lerp(h.p, h.w); D.lerp(this.dn || (this.dn = V(0, 1, 0)), h.w * 0.6); }
  }

  cheeks(a) {
    const E = this.E; if (a > 0.01 && !this.ck) { this.ck = [-1, 1].map(s => E.press({ mesh: 'H', rest: V(0.44 * s, -0.20, 0.36), normal: V(0.62 * s, -0.05, 0.78).normalize() }, 0.21, 0)); for (const c of this.ck) { c.d.f = 3.2; c.d.z = 0.5; } }
    if (this.ck) { const w = Math.sin(this.t * 9); this.ck[0].d.t = -a * (0.085 + 0.035 * w); this.ck[1].d.t = -a * (0.085 - 0.035 * w); if (a <= 0.01) { for (const c of this.ck) { c.alive = false; c.age = 0.9; c.d.t = 0; } this.ck = null; } }
  }
  gulp(v = -1.1) { (this.gulps || (this.gulps = [])).push({ u: v < 0 ? 1.05 : -0.05, v }); }
}
