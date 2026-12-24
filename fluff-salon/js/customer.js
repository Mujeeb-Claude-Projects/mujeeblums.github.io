/* One customer in the chair: posture, looks, blinks, moods, and the order in which hair and face are layered. */
import { Sprite, Target } from './gl.js';
import { blankFace } from './face.js';
import { clamp, mix, ease, rnd, repeatably, lin, rad, rgb, hex, mixc, TAU, box, grain, seeded } from './draw.js';
import { paintBody, paintCape, paintCollar } from './scene.js';
import * as audio from './audio.js';

/* What each mood does to a face. Anything not named stays neutral. */
const MOODS = {
  calm: { smile: 0.55, browL: 0.2, browR: 0.2 },
  happy: { smile: 0.95, happy: 0.35, browL: 0.4, browR: 0.4, blush: 0.4 },
  joy: { smile: 1, happy: 0.55, browL: 0.7, browR: 0.7, open: 0.35, blush: 0.6, shine: 0.6 },
  laugh: { smile: 1, happy: 1, browL: 0.5, browR: 0.5, open: 0.55, blush: 0.9 },
  bliss: { smile: 0.8, happy: 0.9, blush: 0.5 },
  wow: { wide: 1, open: 0.6, round: 1, browL: 1, browR: 1, shine: 1, smile: 0.3 },
  love: { wide: 0.45, shine: 1, smile: 1, open: 0.22, blush: 1, browL: 0.6, browR: 0.6 },
  curious: { wide: 0.45, browL: 0.9, browR: 0.35, smile: 0.7 },
  windy: { squint: 0.9, smile: 0.7, open: 0.3, puff: 1, browL: -0.2, browR: -0.2 },
  brr: { squint: 1, smile: 0.1, puff: 0.6, worry: 0.6 },
  sniff: { squint: 0.7, open: 0.5, round: 0.7, browL: 0.9, browR: 0.9, smile: 0 },
  choo: { squint: 1, happy: 1, open: 0.9, smile: 0.2 },
  peep: { blinkL: 1, blinkR: 1, smile: 0.9, blush: 0.5 },
  proud: { smile: 1, sleepy: 0.5, browL: 0.5, browR: 0.2, nod: -0.5, blush: 0.4 },
  cross: { smile: 0.7, browL: 0.7, browR: 0.7, wide: 0.3 },
};

export class Customer {
  constructor(gl, hair, hairPaint, A, density) {
    Object.assign(this, { gl, hair, hp: hairPaint, A });
    this.parts = A.parts ??= A.build();
    this.face = blankFace(); this.aim = blankFace();
    this.T = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, flip: 1, spin: 0 };
    this.at = { x: 0, y: 0 };      // away from the chair by this much
    this.leg = 0; this.sit = 1; this.cape = 1; this.kick = 0;
    this.rv = 0; this.lean = 0; this.squash = 0; this.sqv = 0; this.shakeT = 0; this.danceT = 0; this.nudge = 0;
    this.mood = 'calm'; this.moodEnd = 0; this.t = rnd(100); this.blink = 0; this.nextBlink = 1.5; this.ear = [0, 0]; this.nextEar = 2;
    this.look = null; this.idleLook = [0, 0]; this.nextIdle = 0; this.gust = 0; this.windDir = [1, 0]; this.canSee = !A.hidesEyes;
    this.wetFeel = 0; this.stare = 0;
    this.headSp = new Sprite(gl, [-130, -130, 130, 135], density, null, false);
    this.bodySp = new Sprite(gl, [-175, 30, 175, 285], density * 0.8, null, false);
    if (A.cape) {
      this.capeSp = new Sprite(gl, [-140, 40, 140, 232], density, (c) => paintCape(c, A)).freeze();
      this.collarSp = new Sprite(gl, [-70, 44, 70, 130], density, (c) => paintCollar(c, A)).freeze();
    }
    this.key = ''; this.bodyKey = '';
  }
  dispose() { for (const s of [this.headSp, this.bodySp, this.capeSp, this.collarSp]) s && s.free(); }

  growHair() {
    const h = this.hair, back = [], front = [];
    h.clearHead(); h.maxLen = this.A.maxLen;
    repeatably(this.A.seed, () => { // every visit the same roots, or a saved hairdo would not fit its head
      this.A.hair((where, o) => (where === 'back' ? back : front).push(o));
      back.forEach((o) => h.addLock(o)); h.back = h.count; front.forEach((o) => h.addLock(o));
    });
    this.pose(); h.settle(0, h.count, this.T);
    // how thickly uncut hair lies over the eyes: what is left later is measured against this
    if (this.A.hidesEyes) this.cover0 = Math.max(8, Math.min(...this.eyeCover()));
  }

  /** How much hair lies over each eye. */
  eyeCover() { const h = this.hair; return this.A.eyes.map(([x, y, r]) => h.cover(...this.toWorld(x, y), r * 0.7, h.back)); }

  feel(name, seconds) { this.mood = name; this.moodEnd = this.t + seconds; }
  is(name) { return this.mood === name && this.t < this.moodEnd; }
  /** Local point on the head to world. */
  toWorld(x, y) { const T = this.T, c = Math.cos(T.rot), s = Math.sin(T.rot), X = x * T.sx * T.flip, Y = y * T.sy; return [T.x + X * c - Y * s, T.y + X * s + Y * c]; }
  toLocal(x, y) { const T = this.T, c = Math.cos(T.rot), s = Math.sin(T.rot), dx = x - T.x, dy = y - T.y, f = Math.abs(T.flip) < 0.1 ? 0.1 : T.flip; return [(dx * c + dy * s) / (T.sx * f), (-dx * s + dy * c) / T.sy]; }

  pose() {
    const { T, A, at } = this, n = A.neck, id = A.id, t = this.t;
    let bx = 0, by = Math.sin(t * 1.9) * 1.3;
    if (id === 'dog' && this.sit) { bx += Math.sin(t * 5.3) * 2.2; by += Math.abs(Math.sin(t * 5.3)) * -2.4; }
    if (id === 'puff' && this.sit) by += Math.abs(Math.sin(t * 2.2)) * -2;
    if (this.danceT > 0) { const b = this.danceT / 0.4 * Math.PI; bx += Math.sin(b) * 13; by -= Math.abs(Math.sin(b)) * 10; }
    this.bodyX = at.x + bx; this.bodyY = at.y + by * 0.6;
    const px = A.seat[0] + at.x + bx + this.nudge, py = A.seat[1] + at.y + by + n;
    T.sx = 1 - this.squash * 0.5; T.sy = 1 + this.squash;
    T.x = px + Math.sin(T.rot) * n; T.y = py - Math.cos(T.rot) * n * (1 + this.squash * 0.6);
  }

  /** One frame. o: {look: [x,y] or null, tug, wind} */
  update(dt) {
    this.t += dt; const { t, A, face, aim, T } = this, id = A.id;
    if (t > this.moodEnd) this.mood = 'calm';
    const M = MOODS[this.mood] || MOODS.calm;
    for (const k in aim) aim[k] = M[k] || 0;
    // where it looks
    if (t > this.nextIdle) { this.nextIdle = t + rnd(1.2, 3.8); this.idleLook = rnd() < 0.35 ? [0, 0.1] : [rnd(-0.8, 0.8), rnd(-0.4, 0.5)]; if (id === 'yeti' && rnd() < 0.5) this.idleLook = [rnd() < 0.5 ? -0.9 : 0.9, 0.5]; }
    let lx = this.idleLook[0], ly = this.idleLook[1];
    if (this.look) { const dx = this.look[0] - T.x, dy = this.look[1] - T.y; lx = clamp(dx / 130, -1, 1); ly = clamp(dy / 130, -1, 1); }
    if (!this.canSee) { lx = Math.sin(t * 0.7) * 0.6; ly = Math.sin(t * 0.43) * 0.3; }
    if (this.mood === 'cross') { lx = 0; ly = 0.8; }
    const quick = 1 - Math.exp(-dt * 16), slow = 1 - Math.exp(-dt * 5);
    face.lookX += (lx - face.lookX) * quick; face.lookY += (ly - face.lookY) * quick;
    face.turn += (lx * 0.72 - face.turn) * slow; face.nod += ((aim.nod || ly * 0.6) + (id === 'lion' ? -0.18 : 0) - face.nod) * slow;
    // blinking, ears
    if (t > this.nextBlink) { this.blink = 1; this.nextBlink = t + (rnd() < 0.2 ? 0.25 : rnd(1.8, 5)); }
    this.blink = Math.max(0, this.blink - dt * 6.5); const bl = Math.sin(Math.min(1, this.blink) * Math.PI);
    if (t > this.nextEar) { this.nextEar = t + rnd(1.5, 5); this.ear[rnd() < 0.5 ? 0 : 1] = 1; }
    for (const i of [0, 1]) this.ear[i] = Math.max(0, this.ear[i] - dt * 2.6);
    const twitch = (i) => Math.sin(this.ear[i] * Math.PI * 4) * this.ear[i] * 0.28 - this.gust * 0.5 * (1 + Math.sin(t * 40 + i) * 0.3) + aim.wide * 0.2;
    face.earL = twitch(0); face.earR = twitch(1);
    // talking
    const m = audio.mouthNow(); let open = aim.open, round = aim.round;
    if (m && m.who === id) { open = Math.max(open * 0.35, m.open * 0.95); round = m.bright > 0.16 ? 0 : m.open < 0.35 ? 0.8 : 0.25; aim.happy = Math.min(aim.happy, 0.6); this.talking = true; } else this.talking = false;
    const f = 1 - Math.exp(-dt * 12);
    for (const k of ['wide', 'happy', 'squint', 'sleepy', 'browL', 'browR', 'worry', 'smile', 'puff', 'blush', 'shine']) face[k] += (aim[k] - face[k]) * f;
    face.open += (open - face.open) * (1 - Math.exp(-dt * 30)); face.round += (round - face.round) * f;
    face.blinkL = Math.max(bl, aim.blinkL); face.blinkR = Math.max(bl, aim.blinkR);
    let tongue = id === 'dog' ? 0.75 : id === 'alpaca' ? (Math.sin(t * 0.6) > 0.2 ? 1 : 0) : 0;
    face.tongue += (tongue - face.tongue) * f; face.t = t;
    // head: a sprung neck
    let aimRot = this.lean + Math.sin(t * 0.8) * 0.02 + face.turn * 0.05;
    if (id === 'dog') aimRot += Math.sin(t * 3.1) * 0.035; if (!this.canSee) aimRot += Math.sin(t * 0.9) * 0.05;
    if (this.danceT > 0) aimRot += Math.sin(this.danceT / 0.4 * Math.PI) * 0.16;
    if (this.shakeT > 0) { this.shakeT -= dt; const e = Math.min(1, this.shakeT * 2.2) * Math.min(1, (1.5 - this.shakeT) * 5); T.rot = Math.sin(this.shakeT * 34) * 0.42 * e; this.nudge = Math.sin(this.shakeT * 34 + 1) * 12 * e; this.rv = 0; } else {
      this.rv += ((aimRot - T.rot) * 130 - this.rv * 13) * dt; T.rot += this.rv * dt; this.nudge *= Math.exp(-dt * 10);
    }
    this.sqv += (-this.squash * 420 - this.sqv * 15) * dt; this.squash += this.sqv * dt;
    this.lean *= Math.exp(-dt * 3); this.kick = Math.max(0, this.kick - dt * 1.4); this.gust *= Math.exp(-dt * 9);
    this.pose();
  }
  bump(v) { this.sqv += v; }

  /** Repaint face and body if anything in them moved. */
  paint(rear) {
    const p = this.face; p.rear = rear;
    let key = rear ? 'r' : ''; for (const k in p) if (k !== 't' && k !== 'rear') key += ((p[k] * 60) | 0) + ',';
    if (p.tongue > 0.05) key += (p.t * 24) | 0;
    this.beat = !this.beat; if (key !== this.key && (this.beat || rear !== this.wasRear)) { this.key = key; this.wasRear = rear; this.headSp.paint((c) => this.A.head(c, p, this.parts)); }
    const lively = this.A.id === 'dog' ? 20 : this.sit && !this.kick ? 7 : 40, bk = ((this.t * lively) | 0) + (this.sit ? 's' : 'w') + (this.cape > 0.9);
    if (bk !== this.bodyKey) { this.bodyKey = bk; this.bodySp.paint((c) => paintBody(c, this.A, { leg: this.leg, sit: this.sit ? 1 : 0, bare: this.cape < 0.9, kick: this.kick, t: this.t })); }
  }

  /** Draw everybody's layers in the painter's present view. o: kids, segs, hidden (draws what hides in the hair), plain */
  draw(P, o) {
    const { hair: h, hp, T, A } = this, f = T.flip, rear = f < 0, ball = [T.x, T.y - 6, A.radius + 74, 1];
    const look = { kids: o.kids, segs: o.segs, ball, dark: A.dark, tone: o.tone };
    this.paint(rear);
    if (A.id === 'puff' && o.fx) { // the thick of the fluff, behind the hairs one can see
      let s = 0; for (let r = 0; r < h.count; r += 11) s += h.len[r]; const R = A.radius + 0.62 * s / Math.ceil(h.count / 11), k = h.col, q = (6 * 12 + 7) * 4; o.fx.quad(P, 12, T.x, T.y, R * 1.12, 0, 0.62, k[q] / 270, k[q + 1] / 290, k[q + 2] / 330);
    }
    hp.draw(P, 0, h.back, look);
    const bx = this.bodyX, by = this.bodyY;
    P.draw(this.bodySp, bx, by, 0, f, 1);
    if (this.capeSp && this.cape > 0.01) {
      const t = this.cape, w = this.gust, k = mix(0.4, 1, ease(t));
      P.draw(this.capeSp, bx + this.bodySway(), by + (1 - t) * -60, w * Math.sin(this.t * 21) * 0.02, f * k, mix(0.3, 1, t), Math.min(1, t * 3));
      P.draw(this.collarSp, bx + (T.x - A.seat[0] - this.at.x) * 0.25, by + (1 - t) * -60, T.rot * 0.25, f * k, k, Math.min(1, t * 3));
    }
    const c = Math.cos(T.rot), s = Math.sin(T.rot), sx = T.sx * f, sy = T.sy;
    const wl = [this.windDir[0] * c + this.windDir[1] * s, -this.windDir[0] * s + this.windDir[1] * c];
    P.drawPuppet(this.headSp, [c * sx, s * sx, -s * sy, c * sy, T.x, T.y], [wl[0] * Math.sign(f), wl[1], this.gust, this.t], [this.jelly || 0, 0, this.t * 20], o.tone);
    if (o.hidden) o.hidden();
    hp.draw(P, h.back, h.count, { ...look, tone: [0.10, 0.04, 0.12, 1], shadow: [4, 7, A.id === 'puff' ? 0.12 : 0.26] });
    hp.draw(P, h.back, h.count, look);
  }
  bodySway() { return Math.sin(this.t * 1.3) * 0.8; }

  /** How far the hair reaches from the middle of the head. */
  reach() { const h = this.hair, T = this.T; let m = this.A.radius + 34; for (let r = 0; r < h.count; r += 3) { const k = r * 12 + 11; m = Math.max(m, Math.abs(h.x[k] - T.x), Math.abs(h.y[k] - T.y) * 0.92); } return Math.min(m, 250); }
}

/** A framed photograph: the customer in front of a painted sunburst. Returns a canvas. */
export function photograph(gl, P, cust, w, h, extras, bg = true, zoom = 1) {
  const T = cust.T, tg = new Target(gl, w, h), R = clamp(cust.reach() * (bg ? 0.88 : 1) + 14, 112, bg ? 205 : 250) / zoom, s = Math.min(w, h) / 2 / R;
  const oy = bg ? h * 0.46 : h * 0.5;
  let sp = null;
  tg.begin();
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (bg) {
    const pal = { lion: ['#1d6f86', '#2b8aa0'], calf: ['#f3c95c', '#f8da83'], alpaca: ['#4f8f5e', '#66a873'], yeti: ['#e8795a', '#f19674'], dog: ['#d9574a', '#e87563'], puff: ['#7a4f9a', '#9068b0'] }[cust.A.id];
    P.setView(1, 0, 0, w, h, true);
    sp = new Sprite(gl, [0, 0, w, h], 1, (c) => { c.fillStyle = pal[0]; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.beginPath(); c.moveTo(w / 2, oy); c.lineTo(w / 2 + Math.cos(a) * 900, oy + Math.sin(a) * 900); c.lineTo(w / 2 + Math.cos(a + 0.2) * 900, oy + Math.sin(a + 0.2) * 900); c.fillStyle = pal[1]; c.fill(); } c.fillStyle = rad(c, w * 0.4, oy * 0.8, w * 0.9, 'rgba(255,250,220,.32)', 'rgba(255,250,220,0)', 'rgba(20,0,40,.28)'); c.fillRect(0, 0, w, h); grain(c, 0, 0, w, h, 0.12, 0.5); }, false);
    P.draw(sp, 0, 0);
  }
  P.setView(s, w / 2 - T.x * s, oy - T.y * s, w, h, true);
  cust.hp.upload();
  cust.draw(P, { kids: 7, segs: extras.segs || 20, hidden: extras.hidden, fx: extras.fx });
  if (extras.over) extras.over();
  P.flush(); tg.end(gl.drawingBufferWidth, gl.drawingBufferHeight);
  const out = tg.toCanvas(); gl.deleteTexture(tg.tex); gl.deleteFramebuffer(tg.fb); if (sp) sp.free();
  return out;
}
