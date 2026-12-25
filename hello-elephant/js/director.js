// The five minutes. A small programme of visits and questions, each waiting its turn and waiting to be touched.
// It only moves on while someone is playing; left alone, the elephant just breathes and looks about.
import * as THREE from 'three';
import { Acts } from './acts.js';
import { clamp, mix, smooth, wander } from './spring.js';
import { groundY, landY } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), KEY = 'hello-elephant';
const NEVER = new Promise(() => {});
const HUSH = 2.6;   // seconds of quiet after every line, so that the child can say it too
// what the voice says when a part is touched; each list is walked in order, then round again
export const NAMES = {
  ear: ['ear1', 'ear2', 'ear3', 'ear4'], tummy: ['tummy1', 'tummy2', 'tummy3', 'tummy4'], head: ['head1', 'head2', 'head3'], cheek: ['cheek1', 'cheek2', 'cheek3'], mouth: ['mouth1', 'mouth2', 'mouth3'],
  eye: ['eye1', 'eye2', 'eye3'], trunk: ['trunk1', 'trunk2', 'trunk3', 'trunk4'], hand: ['hand1', 'hand2', 'hand3'], foot: ['foot1', 'foot2', 'foot3', 'foot4'], tail: ['tail1', 'tail2', 'tail3'],
  flower: ['flower1', 'flower2', 'flower3', 'boop1'], sky: ['boop2', 'sky1', 'boop1', 'sky2', 'boop3'], cloud: ['cloud1', 'cloud2', 'cloud3'], bird: ['bird1', 'bird2'], butterfly: ['bfly1', 'bfly2', 'bfly3'], ball: ['ball1', 'ball2'], mama: ['mama1', 'mama2'], leafhat: ['hat5', 'hat4'],
};

export class Director {
  constructor(o) {
    Object.assign(this, o); this.t = 0; this.waits = []; this.gen = 0; this.lastTouch = -99; this.playT = 0; this.due = 1e9; this.beat = 0; this.busy = false; this.phase = 'start'; this.idx = {}; this.pending = null; this.quiet = 0; this.listeners = new Map(); this.walkers = [];
    const B = this.B, S = this.S; B.on = {
      touch: (part, k, drag, hit) => this.onBody(part, k, drag, hit), boop: (p, f) => { S.fx('boop', { v: f.hit ? 0.35 : 0.8 }); if (!f.hit) this.T.puff(p, { n: 7, col: ['#ffffff', '#ffe3a8', '#ffc9c9'], speed: 0.55, up: 0.3, size: 0.016, g: 0.3, life: 0.6 }); },
      stomp: k => { S.fx('stomp', { v: 0.8 }); const p = this.E.at('B', 'leg' + k + 2, k === 'L' ? -0.53 : 0.53, 0.05, 0.86, V()); this.T.puff(p.setY(0.05), { n: 7, col: ['#9ccb4e', '#7dba3f'], speed: 0.8, up: 0.9, size: 0.018, g: 5, life: 0.6 }); this.W.pokeAt(p.x, p.z, 0.7); },
      clap: () => S.fx('clap', { v: 0.7 }), toot: () => S.fx('toot', { v: 0.75 }), sneeze: () => { S.fx('sneeze', { v: 0.8 }); const p = this.E.trunkTip; this.T.puff(p, { n: 16, col: ['#ffffff', '#cfeef5'], speed: 0.7, up: 0.2, size: 0.012, g: 1.5, life: 0.7, dir: V().copy(this.E.trunkTipDir).multiplyScalar(1.3) }); this.scatter?.(); },
    };
    this.T.onThud = v => S.fx('thud', { v: 0.5 * v });
  }
  // ---------------------------------------------------------------- time, all on the page's own clock
  wait(s) { const g = this.gen; return new Promise(r => this.waits.push({ at: this.t + s, r, g })); }
  until(f, max = 1e9) { const g = this.gen; return new Promise(r => this.waits.push({ f, at: this.t + max, r, g })); }
  async play(act, o) { const g = this.gen; await this.B.play(act, o); return g === this.gen ? undefined : NEVER; }
  async say(k, gap = 0.25) { const g = this.gen; await this.until(() => !this.S.talking); const d = this.S.say(k); this.quiet = this.t + d + HUSH; await this.wait(d + gap); return g === this.gen ? undefined : NEVER; }
  get playing() { return this.t - this.lastTouch < 13; }

  // ---------------------------------------------------------------- touches
  next(part) { const l = NAMES[part]; if (!l) return null; const i = this.idx[part] = ((this.idx[part] ?? -1) + 1) % l.length; return l[i]; }
  name(part) { this.pending = { part, t: this.t }; }
  onBody(part, k, drag, hit) {
    const S = this.S, B = this.B; if (this.phase === 'peek') return;
    const fx = { ear: 'flap', tummy: 'squish', head: 'hum', cheek: 'squish', mouth: 'pop', eye: 'tink', trunk: 'tootlet', hand: 'pop', foot: null, tail: 'swish' }[part]; if (fx && !(drag && fx === 'hum')) S.fx(fx, { v: drag ? 0.35 : 0.6 });
    if (part === 'tummy' && this.t > (this.nextGiggle || 0)) { this.nextGiggle = this.t + 1.5; S.fx('giggle', { v: 0.75, d: 0.10 }); }
    if (!drag || this.t - (this.lastNamed || 0) > 3) this.name(part);
  }
  // returns true if the touch was used up by something other than the elephant
  touch(x, y, ray, id) {
    this.lastTouch = this.t; const T = this.T, S = this.S;
    if (this.phase === 'end' || this.phase === 'gone') return false;
    if (T.drops.length && T.popDrop(x, y)) { S.fx('drip', { v: 0.6 }); return this.phase !== 'peek' ? false : false; }
    if (this.phase === 'peek' || this.phase === 'bye') return false;
    const h = T.hit(x, y); if (!h) return false;
    if (h === 'banana' || h === 'bucket') { S.fx('pop', { v: 0.6 }); this.fire(h); return true; }
    if (h === 'ball') { this.ballTap(); return true; }
    if (h === 'bird') { S.fx('chirp', { v: 0.7 }); this.name('bird'); T.bird.u = Math.min(T.bird.u, 0.9); T.puff(T.bird.g.position, { n: 5, col: ['#ffb59e', '#fff1dc'], speed: 0.5, size: 0.014, g: 0.6 }); return false; }
    if (h.home) { this.fire('leaf', h); return true; }
    if (h.goal) { S.fx('flutter', { v: 0.6 }); if (h.mode === 'perch') this.fire('butterfly', h); else { h.goal.set((Math.random() - 0.5) * 1.4 * this.view.half, 1.2 + Math.random() * 2, 1.4); h.v.y += 1.6; h.next = this.t + 2; this.name('butterfly'); } return false; }
    return false;
  }
  onSky(ray) { // clouds squash, or a bird goes by
    const S = this.S; let best = null; for (const c of this.W.cl) { const p = c.m.position, o = ray.origin, d = ray.direction, k = (p.z - o.z) / d.z, x = o.x + d.x * k - p.x, y = o.y + d.y * k - p.y - 0.15 * c.s; if ((x / (1.15 * c.s)) ** 2 + (y / (0.62 * c.s)) ** 2 < 1.2) best = c; }
    if (best) { best.sq.v += 3.2; best.push.t += (Math.random() < 0.5 ? -1 : 1) * 0.12; best.lift.v += 0.5; S.fx('cloud', { v: 0.6 }); this.name('cloud'); return; }
    this.name('sky'); if (!this.T.bird.path && this.t > (this.nextBird || 0) && this.phase !== 'peek') { this.nextBird = this.t + 9; const s = Math.random() < 0.5 ? -1 : 1, h = this.view.half * 1.5 + 0.5, y = clamp(ray.origin.y + ray.direction.y * 9, 2.5, 3.3); this.T.birdFly(V(-s * h, y, -1), V(s * h, y + 0.3, -1), 4.6, { arc: 0.22 }); S.fx('chirp', { v: 0.45, d: 0.5 }); }
  }
  // Mama answers too: a low hum, a flap or a blink, and her name once we have met her
  onMama(hit) {
    const S = this.S, m = this.mama; S.fx('hum', { v: 0.65, r: 0.70 }); this.MB.touched(hit, {}); this.MB.feel.happy = 1; if (hit.mesh) { const p = m.press(hit, 0.17, 0.08); this.wait(0.35).then(() => m.release(p)); }
    if (this.met && !S.talking && this.t > this.quiet) this.quiet = this.t + S.say(this.next('mama')) + HUSH;
  }
  onGround(p) { const f = this.W.bloom(p.x, p.z); this.W.pokeAt(p.x, p.z); this.S.note(); this.name('flower'); this.T.puff(V(p.x, groundY(p.x, p.z) + 0.05, p.z), { n: 5, col: ['#9ccb4e', '#c7dd6a'], speed: 0.5, up: 1.1, size: 0.014, g: 4, life: 0.5 }); return f; }
  fire(k, v) { const l = this.listeners.get(k); if (l) { this.listeners.delete(k); l(v); } }
  // wait for a finger on something. After a while of play the elephant looks at it; later still it helps itself.
  touched(k, { look = null, nudge = null, at = 7, auto = 20 } = {}) {
    const g = this.gen, t0 = this.playT; let nudged = false;
    return new Promise(r => { let done = false; const end = v => { if (!done && g === this.gen) { done = true; this.B.focus = null; r(v); } }; this.listeners.set(k, end);
      this.until(() => { if (done) return true; const u = this.playT - t0, idle = this.t - this.lastTouch; if (look) this.B.focus = !this.B.lead && (Math.sin(this.t * 0.8) > 0.1 || u < 2.5) ? look() : null; if (u > at && !nudged) { nudged = true; nudge?.(); } return u > auto; }).then(() => { if (!done) { this.listeners.delete(k); end(null); } }); });
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.t += dt; const t = this.t; if (this.phase === 'play' && this.playing) this.playT += dt;
    for (let i = 0; i < this.waits.length; i++) { const w = this.waits[i]; if (w.g !== this.gen) { this.waits.splice(i--, 1); continue; } if (t >= w.at || (w.f && w.f())) { this.waits.splice(i--, 1); w.r(); } }
    // naming: never over another word, never late, and a breath in between so that the child can say it too
    const due = this.phase === 'play' && !this.busy && this.playT > this.due;   // a visit that is due goes before naming, or a busy child would never get one
    const p = this.pending; if (p) { if (t - p.t > 0.55) this.pending = null; else if (!this.S.talking && t > this.quiet && t - p.t > 0.12 && ['play', 'hello'].includes(this.phase) && !this.asking && !due) { const k = this.next(p.part); this.pending = null; if (k) { this.quiet = t + this.S.say(k) + HUSH; this.lastNamed = t; } } }
    if (due && !this.S.talking && t > this.quiet - 1 && t - this.lastTouch > 0.8 && !this.B.stirring) this.runBeat();
    for (const w of this.walkers) w(dt);
    this.B.onStage = this.busy;
    if (this.phase === 'peek') this.peek(dt);
    this.ambience(dt);
  }
  ambience() { if (this.t > (this.nextTweet ??= 4)) { this.nextTweet = this.t + 5 + Math.random() * 9; this.S.fx(Math.random() < 0.5 ? 'tweet1' : 'tweet2', { v: 0.16 + Math.random() * 0.10, pan: Math.random() * 1.4 - 0.7, r: 0.94 + Math.random() * 0.12 }); } }

  save() { try { localStorage.setItem(KEY, JSON.stringify({ phase: this.phase, beat: this.beat, hat: this.T.hatOn, at: Date.now() })); } catch { } }
  load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Date.now() - s.at < 30 * 60e3 ? s : null; } catch { return null; } }
  reset() {
    this.gen++; this.waits = []; this.listeners.clear(); this.walkers = []; this.view.pull.snap(0); this.view.pull.t = 1e-3; this.S.hush(); const B = this.B, E = this.E, P = E.pose; B.stop(); B.stand = 0; B.focus = null; B.busyTrunk = false; B.chew = 0; B.hide = 0; B.walkAmt = 0; B.headTurn = undefined; B.headUp = 0; B.headTilt = 0; this.asking = false; this.busy = false; this.scatter = null; this.pending = null;
    // whatever was cut short (the walk home, the ear on the glass, a spray) must leave nothing behind
    E.group.position.y = 0; B.wipe_ = null; B.holdTail = null; B.tiltTo = 0; B._sp = B._t = B._s = B._c = false; B.wiggle.snap(0); B.act = null; this.turnBack = false; this.T.ball.arrived = null; this.T.ball.k_ = false;
    P.x.snap(0); P.y.snap(0); P.z.snap(0); P.yaw.snap(0); P.pitch.snap(0); P.headX.snap(0); E.group.visible = true; this.T.clearAll(); for (const h of this.T.hat) { h.on = false; h.m.visible = false; } this.T.hatOn = 0; for (const f of this.T.fly) f.mode = 'off'; for (const c of this.W.cl) { c.lift.f = 1.2; c.lift.z = 0.35; c.lift.t = 0; } if (this.mama) this.mama.group.visible = false; this.W.contact.value.set(0, 0.15, 1, 1); this.W.contact2.value.w = 0;
  }
  start(fresh = false) {
    this.reset(); const s = fresh ? null : this.load();
    if (s?.phase === 'gone') { this.phase = 'gone'; this.E.group.visible = false; this.W.contact.value.w = 0; return; }
    if (s && (s.phase === 'play' || s.phase === 'bye') && s.beat > 0) {   // a reload during the goodbye comes back just before Mama does
      this.beat = s.beat; for (let i = 0; i < s.hat; i += 3) this.T.addHat(V(0, 2.6, 0.3), 3); this.free(5); return; }
    this.beat = 0; this.opening();
  }

  // ---------------------------------------------------------------- peekaboo
  peek(dt) { const B = this.B, u = (this.pk = (this.pk ?? 0) + dt) % 5.2, w = smooth(2.6, 2.95, u) * smooth(4.5, 4.2, u), s = Math.floor(this.pk / 5.2) % 2; B.hide = 1; const P = this.E.pose; B.peekW = [s ? 0 : w, s ? w : 0]; if (u > 2.6 && u - dt <= 2.6) this.S.fx('hoo', { v: 0.35 }); }
  async opening() {
    this.phase = 'peek'; this.pk = 0; this.B.hide = 1; const B = this.B, P = this.E.pose; P.hideL.snap(1); P.hideR.snap(1);
    await this.until(() => this.lastTouch > this.t - 0.1 && this.lastTouch > 0);
    this.phase = 'boo'; B.hide = 0; B.feel.wonder = 1; B.feel.happy = 1; P.hideL.v -= 6; P.hideR.v -= 6; this.S.fx('whoosh', { v: 0.6 }); P.squash.v += 0.9; this.save();
    await this.wait(0.12); await this.say('peek1', 0); B.feel.laugh = 1; this.S.fx('giggle', { v: 0.8 }); await this.wait(1.7);
    this.phase = 'hello'; await this.say('hello1', 0.1); this.play(Acts.wave(B, 3.0), { trunk: false }); await this.wait(2.6); await this.wait(0.7); this.free(13);
  }
  free(sec) { this.phase = 'play'; this.busy = false; this.due = this.playT + sec; this.B.focus = null; this.save(); }

  // ---------------------------------------------------------------- the programme
  get programme() { return ['banana', 'ears', 'bucket', 'nose', 'ball', 'tummy', 'butterfly', 'feet', 'hat', 'hands', 'home']; }
  async runBeat(name = this.programme[this.beat]) {
    this.busy = true; const g = this.gen; this.now = name;
    await (this['do_' + name] ? this['do_' + name]() : this.ask(name)); if (g !== this.gen) return; this.beat++; this.now = null; if (name !== 'home') this.free(6.5 + Math.random() * 2);
  }
  // elephant shows its own, then turns the question outward and leaves a good long silence
  async ask(what) {
    const B = this.B, S = this.S, A = { ears: ['ownEar', 'ears'], nose: ['ownNose', 'nose'], tummy: ['patTummy', 'tum'], feet: ['stompFeet', 'feet'], hands: ['clap', 'hands'] }[what]; this.asking = true; this.pending = null;
    const show = this.play(Acts[A[0]](B, 4.0, 1), { trunk: what !== 'hands' }); await this.wait(0.5); await this.say(A[1] + 'A', 0); await show; await this.wait(0.3);
    B.feel.wonder = 0.8; const q = this.play(Acts.ask(B, 8.6), { trunk: false }); await this.say(A[1] + 'B', 0); this.asking = false; this.quiet = this.t + 6; await this.wait(6.6);
    this.asking = true; B.feel.happy = 1; B.stop(); if (what === 'hands' || what === 'feet') this.play(Acts.clap(B, 2.6), { trunk: false }); else B.feel.laugh = 0.8; S.fx('giggle', { v: 0.6, d: 0.7 }); await this.say(A[1] + 'C', 0.8); this.asking = false; await this.wait(0.8);
  }
  async do_banana() {
    const { T, B, E, S } = this, b = T.banana; const bz = Math.min(1.35, this.view.front - 0.36); b.p.set(Math.min(0.72, this.view.half * 0.72), 0, bz); this.W.clear(0.1, bz, 0.8); const h = this.view.half * 1.4 + 0.5;
    S.fx('chirp', { v: 0.5 }); T.birdFly(V(h, 3.2, 1.2), V(-h, 3.0, 0.6), 5.2, { arc: 1.55, carry: b, drop: 0.42 - 0.0, onDrop: (c, p) => { b.state = 'fall'; b.p.x = clamp(p.x, -0.8, 0.8); b.p.z = bz; b.y = p.y - 0.35; b.vy = 0; } }); b.state = 'carried'; b.m.scale.setScalar(0.95);
    B.focus = T.bird.g.position; B.feel.wonder = 1; await this.until(() => b.state === 'wait', 7); B.focus = b.m.position; this.say('ban1');
    await this.touched('banana', { look: () => b.m.position, nudge: () => this.say('ban2') });
    // reach, take, lift, eat
    B.busyTrunk = true; let grabbed = false; const mouth = V(); B.focus = b.m.position;
    await this.play((t, dt, A) => {
      if (!grabbed) { A.T.copy(b.m.position); A.T.z += 0.04; A.D.set(0.1, -0.75, 0.5); A.set(2.6, 0.75); A.P.spineX.t += 0.10; A.P.headX.t += 0.10; if (E.trunkTip.distanceTo(b.m.position) < 0.19 || t > 1.4) { grabbed = true; b.state = 'held'; S.fx('pop', { v: 0.5 }); B.t1 = t; } }
      else { const u = t - B.t1; E.at('H', 'head', 0.06, -0.42, 0.62, mouth); A.curl(-0.4 * smooth(0, 0.5, u)); A.T.lerpVectors(V(0.5, 1.05, 1.7), mouth, smooth(0.25, 1.0, u)); A.D.set(-0.1, 0.5, -0.5 - 0.3 * smooth(0.4, 1, u)); A.set(2.2, 0.8); A.P.jaw.t = mix(A.P.jaw.t, 1.05, smooth(0.35, 0.9, u)); A.P.headX.t += 0.05; if (u > 1.25 && b.state === 'held') { b.state = 'eaten'; b.k = 1; } return u > 1.8; }
    });
    B.focus = null; B.busyTrunk = false; S.fx('munch', { v: 0.8 }); B.feel.happy = 1; const c = this.until(() => { B.chew = Math.min(1, B.chew + 0.08); return false; }, 2.9); this.wait(0.3).then(() => this.say('ban3')); await c; this.until(() => (B.chew = Math.max(0, B.chew - 0.07)) <= 0, 2); S.fx('gulp', { v: 0.6 }); await this.wait(0.5); this.T.puff(E.at('H', 'head', 0, 0.1, 0.6, V()), { n: 0 }); await this.say('ban4', 0); this.play(Acts.trumpet(B), { trunk: false }); await this.wait(2.0);
  }
  async do_bucket() {
    const { T, B, E, S } = this, b = T.bucket; if (this.view.half > 1.35) b.p.set(1.12, 0, 0.98); else b.p.set(Math.min(0.50, this.view.half * 0.50), 0, Math.min(1.72, this.view.front - 0.34)); this.W.clear(b.p.x, b.p.z); b.state = 'wait'; b.level.snap(1); S.fx('tin', { v: 0.5 }); B.feel.wonder = 0.8; B.focus = V(b.p.x, 0.3, b.p.z); this.wait(0.5).then(() => this.say('buc1'));
    await this.touched('bucket', { look: () => V(b.p.x, 0.3, b.p.z), nudge: () => this.say('buc2') }); b.state = 'used'; b.tilt.v += 1.6;
    B.busyTrunk = true; const dip = V(b.p.x, 0.27, b.p.z), up = V(-0.10, 2.62, 1.15); let slurped = 0, phase = 0, t1 = 0, sprayed = 0;
    await this.play((t, dt, A) => {
      if (phase === 0) { B.focus = dip; A.T.copy(dip).setY(mix(0.75, 0.27, smooth(0.3, 0.9, t))); A.D.set(0.05, -0.95, 0.15); A.set(2.4, 0.8); A.P.spineX.t += 0.10; A.P.headX.t += 0.10; if (t > 1.1) { if (!slurped) { S.fx('slurp', { v: 0.7 }); b.level.t = 0.25; } if (t > 1.1 + slurped * 0.24 && slurped < 7) { slurped++; B.gulp(-1.5); } B.chew = Math.min(0.75, (t - 1.1) * 0.5); } if (t > 3.1) { phase = 1; t1 = t; B.focus = null; } }
      else { const u = t - t1; A.T.copy(up); A.D.set(-0.05, 0.78, 0.62); A.set(2.5, 0.6); A.P.headX.t -= 0.12; B.chew = mix(0.75, 0, smooth(0.9, 2.6, u)); if (u > 0.95 && !B._sp) { B._sp = true; S.fx('spray', { v: 0.75 }); this.say('buc3', 0); T.rain.a.t = 1; }
        if (u > 0.95 && u < 2.9) { A.P.foldL.t += 0.7; A.P.foldR.t += 0.7; A.P.lowL.t = A.P.lowR.t = 0.8; const p = E.trunkTip, d = E.trunkTipDir; for (let i = 0; i < 2; i++) { const a = Math.sin(u * 5.2 + i * 0.5) * 1.5 + (Math.random() - 0.5) * 0.7; T.puff(p, { n: 1, col: ['#d9f4fb', '#a9e0f2'][i], speed: 0.16, up: 0.6, size: 0.030, g: 4.6, life: 1.35, dir: V(d.x + a, 2.0 - Math.abs(a) * 0.35, 1.2 + Math.random() * 0.9) }); } T.pm.material.uniforms.uMat.value.w = 0.25; if (u > 1.5 && sprayed < 4 && u > 1.5 + sprayed * 0.3) { sprayed++; T.splash(7); S.fx('drip', { v: 0.4, d: 0.1 * sprayed }); } }
        if (u > 3.1) { B._sp = false; return true; } }
    });
    B.chew = 0; B.busyTrunk = false; b.state = 'leave'; B.feel.laugh = 0.9; S.fx('giggle', { v: 0.7 }); await this.wait(0.6); await this.say('buc4', 0.4); await this.wait(2.6);
    // the glass is all wet: lean in and wipe it with an ear
    if (T.drops.length) { const show = this.say('buc5', 0); let wx = 1.2; const P = E.pose, k = 2.6; B.busyTrunk = true; S.fx('wipe', { v: 0.6, d: 0.5 });
      await this.play((t, dt, A) => { const w = smooth(0, 0.6, t) * smooth(k + 0.5, k - 0.1, t), s = clamp((t - 0.55) / (k - 1.0), 0, 1), e = Math.sin(s * Math.PI * 1.5 - Math.PI / 2) * -1; B.leanT.set(0, 0, 0); this.wipeLean = w; A.P.headY.t = -0.95 * w; A.P.headZ.t = (0.10 + e * 0.22) * w; A.P.foldR.t = 0.35 * w + Math.sin(t * 9) * 0.12; A.P.droopR.t = 0.05; A.P.spineX.t += 0.24 * w; A.P.lidL.t = A.P.lidR.t = 0.2; A.P.lowL.t = A.P.lowR.t = 0.9; A.T.set(-0.7, 1.1, 1.0 + w); B.wipe_ = { z: 1.45 * w, x: (e * 0.95 - 0.40) * w * clamp(this.view.half, 0.9, 1.7), y: 0.1 * w };
        if (w > 0.6) { const p = E.at('H', 'earR2', 0.98, 0.05, -0.25, V()).project(this.cam), nx = clamp(p.x, -1, 1); T.wipe(wx - 0.32, nx + 0.32); wx = nx; } return t > k + 0.5; });
      B.wipe_ = null; T.wipe(-2, 2); B.busyTrunk = false; await show; B.feel.laugh = 0.7; S.fx('giggle', { v: 0.55 }); }
    this.wait(5).then(() => { T.rain.a.t = 0; }); await this.wait(1.6);
  }
  ballTap() {
    const { T, B, S } = this, b = T.ball; if (b.u < 0.85 || b.bye) { b.sq.v += 3; S.fx('boing', { v: 0.4 }); return; } b.sq.v += 5; S.fx('boing', { v: 0.7 }); const near = b.p.z > (this.ballZ[0] + this.ballZ[1]) / 2; b.count = (b.count || 0) + 1; this.fire('ball');
    if (near) { T.rollBall(V((Math.random() - 0.5) * 0.2, 0, this.ballZ[0]), 0.9, 0.10); this.rollCall('ball4'); b.arrived = () => { b.arrived = null; B.stomp = null; this.kick(); }; } else this.kick();
  }
  kick() { const { T, B, E, S } = this, b = T.ball; B.busyTrunk = true; const x = clamp((Math.random() - 0.5) * 0.9, -0.4, 0.4) * Math.min(1, this.view.half); B.play((t, dt, A) => { const u = t < 0.35 ? 0 : 1; A.T.set(b.p.x * (1 - u), 0.52 - 0.1 * u, u ? 1.75 : 0.95); A.D.set(0, -0.8, 0.45); A.set(4.5, 0.55); A.P.headX.t += 0.10; if (t > 0.42 && !b.k_) { b.k_ = true; b.sq.v += 4; S.fx('bonk', { v: 0.6 }); T.rollBall(V(x, 0, this.ballZ[1]), 1.05, 0.13); this.rollCall('ball3'); } return t > 0.95; }).then(() => { b.k_ = false; B.busyTrunk = false; }); }
  // the voice does not call every roll: one, then two in silence
  rollCall(k) { const n = this.T.ball.rolls = (this.T.ball.rolls ?? -1) + 1; if (n % 3 || this.S.talking) return; this.quiet = this.t + this.S.say(k) + HUSH; }
  // where the ball rests: beside the elephant, and on the child's side of the glass
  get ballZ() { const n = Math.min(2.42, this.view.front - 0.42); return [Math.min(1.28, n - 0.42), n]; }
  async do_ball() {
    const { T, B, S } = this, b = T.ball; b.p.set(this.view.half * 1.7 + 0.6, 0.27, 1.0); this.W.clear(0, this.ballZ[0], 0.75); b.state = 'play'; b.count = 0; b.rolls = -1; b.bye = false; T.rollBall(V(0.16 * Math.min(1, this.ballZ[0]), 0, this.ballZ[0]), 2.1, 0.22); B.focus = b.p; B.feel.wonder = 1; S.fx('boing', { v: 0.35, d: 0.5 }); S.fx('boing', { v: 0.25, d: 1.1 }); this.wait(0.4).then(() => this.say('ball1'));
    await this.touched('ball', { look: () => b.p, nudge: () => this.say('ball2'), auto: 16 }); if (!b.count) { b.count = 1; this.kick(); }
    const t0 = this.playT; B.focus = b.p; await this.until(() => (b.count >= 6 && b.u >= 1 && !B.act) || this.playT - t0 > 30 || this.t - this.lastTouch > 40); await this.wait(0.3); B.focus = b.p; b.arrived = null; b.bye = true; b.sq.v += 5; S.fx('boing', { v: 0.7 }); T.rollBall(V(-this.view.half * 1.8 - 0.8, 0, 1.2), 2.2, 0.45); await this.wait(0.4); await this.say('ball5'); await this.wait(1.0); b.state = 'off'; B.focus = null;
  }
  async do_butterfly() {
    const { T, B, E, S } = this, f = T.fly[0]; f.p.set(-this.view.half * 1.5, 2.9, 1.2); f.v.set(0, 0, 0); f.goal.set(0.2, 2.5, 1.5); f.mode = 'goal'; f.perch = () => V().copy(E.trunkTip).addScaledVector(E.trunkUp, 0.13).add(V(0, 0.02, 0.03)); S.fx('flutter', { v: 0.4 }); B.focus = f.p; B.feel.wonder = 1; await this.wait(1.6);
    let on = true; B.busyTrunk = true; const hold = this.play((t, dt, A) => { A.T.set(-0.52 + 0.03 * Math.sin(t), 1.08, 1.36); A.D.set(-0.62, 0.72, 0.0); A.set(1.7, 0.85); A.P.headX.t += 0.03; A.P.headY.t *= 0.4; A.P.pupil.t = 0.44; A.P.lidL.t = A.P.lidR.t = 1.1; return !on; }); await this.wait(0.7); f.goal.copy(f.perch()).y += 0.2; await this.wait(1.1); f.mode = 'perch'; this.say('bfly0'); await this.touched('butterfly', { look: () => f.p, at: 1e9, auto: 10 });
    B.focus = f.p; S.fx('ah', { v: 0.5, d: 0.1 }); S.fx('ah', { v: 0.6, d: 0.85, r: 1.10 }); this.scatter = () => { this.scatter = null; f.mode = 'free'; f.v.set(-0.6, 3.6, 0.8); f.next = this.t + 1.2; f.goal.set(-0.3, 3.0, 1.2); [1, 2].forEach(i => { const q = T.fly[i]; q.p.copy(E.trunkTip).add(V(0.12 * (i * 2 - 3), 0, 0)); q.v.set((i * 2 - 3) * 2, 3 + i * 0.4, 0.6); q.mode = 'free'; q.next = this.t + 1.0 + i * 0.4; q.goal.set((i * 2 - 3) * 0.6, 2.7, 1.2); }); };
    on = false; B.stop(); await hold; await this.play(Acts.sneeze(B)); B.busyTrunk = false; B.feel.wonder = 1; await this.say('bfly4', 0); B.feel.laugh = 0.9; S.fx('giggle', { v: 0.7 }); await this.wait(1.5); B.focus = null;
  }
  async do_hat() {
    const { T, B, E, S } = this; T.leavesHome(); T.drift.forEach((d, i) => { d.state = 'fall'; d.u = -0.12 * i; }); S.fx('leaves', { v: 0.5 }); B.feel.wonder = 1; B.focus = T.drift[2].p; this.wait(1.2).then(() => this.say('hat0'));
    for (let i = 0; i < 3; i++) { let d = await this.touched('leaf', { look: () => (T.drift.find(q => q.state === 'wait') || T.drift[0]).p, nudge: i ? null : () => this.say('hat6'), at: 7, auto: i ? 12 : 18 }); d = d || T.drift.find(q => q.state === 'wait') || T.drift.find(q => q.state === 'fall'); if (d) { d.state = 'off'; T.addHat(d.p.clone(), 3); } S.fx('leafpop', { v: 0.6, r: 1 + i * 0.12 }); S.note(i * 2); B.feel.happy = 1; B.r.hair = 1; this.wait(0.6).then(() => { E.lag.hair.v.y -= 1.5; E.pose.squash.v -= 0.4; }); if (!S.talking) this.quiet = this.t + S.say('hat' + (i + 1)) + HUSH; }
    B.focus = null; await this.wait(1.1); B.feel.wonder = 1; this.play(Acts.wave(B, 2.6), { trunk: false }); await this.say('hat4'); await this.wait(1.2);
  }

  // ---------------------------------------------------------------- Mama, and home
  async do_home() {
    const { T, B, E, S, W } = this, P = E.pose; this.phase = 'bye'; this.save(); for (const f of T.fly) if (f.mode === 'free') { f.mode = 'leave'; f.goal.set(3 * this.view.half, 3.5, 0); }
    const { mama, MB } = this.makeMama(); const K = mama.K; this.MB = MB; this.met = false; MB.busyTrunk = false; MB.headTurn = undefined; MB.headTilt = 0; MB.walkAmt = 0; mama.group.visible = true; MB.stand = 1; mama.pose.pitch.snap(Math.PI / 2); mama.pose.headX.snap(-Math.PI / 2); MB.stop();
    this.view.pull.t = 1; for (const c of W.cl) if (Math.abs(c.x) < 2) { c.lift.f = 0.12; c.lift.z = 1; c.lift.t = 1.35; } const x0 = this.view.half * this.view.far / this.view.vis + 5.8, M = { p: V(x0, 0, -3.5), yaw: -Math.PI / 2, v: 0, step: 0 }; this.M = M; const put = () => { mama.pose.x.snap(M.p.x / K); mama.pose.z.snap(M.p.z / K); mama.pose.yaw.snap(M.yaw); mama.group.position.y = landY(M.p.x, M.p.z); W.contact2.value.set(M.p.x, M.p.z, 1.9, 1); }; put();
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turnTo = (o, want, max, dt) => { const d = wrap(want - o.yaw); o.yaw += clamp(d, -max * dt, max * dt); return Math.abs(d); };
    const steer = (o, x, z, max, sp, dt) => { const d = turnTo(o, Math.atan2(x - o.p.x, z - o.p.z), max, dt), f = clamp(1.15 - d * 0.75, 0.12, 1); o.p.x += Math.sin(o.yaw) * sp * f * dt; o.p.z += Math.cos(o.yaw) * sp * f * dt; return Math.hypot(x - o.p.x, z - o.p.z); };
    MB.focus = V(0, 1.6, 0); const stepSound = () => { const s = Math.floor(MB.walkPhase / Math.PI); if (s !== M.step) { M.step = s; if (M.v > 0.1) S.fx('step', { v: clamp(0.55 - Math.abs(M.p.z + 1.7) * 0.03, 0.12, 0.5), r: 0.95 + (s % 2) * 0.08 }); } };
    let camera = mama; const drive = dt => { MB.walkAmt += ((M.v > 0.05 ? 1 : 0) - MB.walkAmt) * Math.min(1, dt * 3); MB.walkSpeed = 0.62 * Math.max(M.v, 0.35) / 1.1; MB.update(dt); put(); stepSound(); }; this.walkers = [drive];
    // footsteps first, then she walks in behind her little one
    B.feel.wonder = 1; B.focus = V(2.2, 2.4, -0.6); for (let i = 0; i < 3; i++) S.fx('step', { v: 0.22 + i * 0.08, d: 0.2 + i * 0.62 }); await this.wait(0.7); await this.say('home1'); let there = false; M.v = 1.45; this.walkers.unshift(dt => { const d = Math.hypot(2.0 - M.p.x, -3.0 - M.p.z); if (!there && d > 0.12) { M.v = clamp(d * 1.3, 0.35, 1.45); steer(M, 2.0, -3.0, 1.2, M.v, dt); } else { there = true; M.v = turnTo(M, -0.65, 0.75, dt) > 0.05 ? 0.45 : 0; } });
    B.focus = V(1.0, 2.9, -0.8); await this.until(() => there && M.v === 0, 11); this.walkers = [drive];
    // her trunk comes down round the little one's side and strokes the tummy: a hug, with both faces left clear
    const hug = V(); MB.busyTrunk = true; MB.play((t, dt, A) => { const w = smooth(0, 1.4, t); E.at('B', 'spine', -0.46 + 0.07 * Math.sin(t * 1.9), 0.76 + 0.05 * Math.cos(t * 1.9), 0.54, hug); hug.x -= 0.35 * Math.sin(w * Math.PI); hug.sub(mama.group.position).divideScalar(K); A.T.lerp(hug, w); A.D.lerp(V(0.85, 0.22, 0.25), smooth(0, 0.5, t)); A.set(1.5, 0.9); A.P.headX.t -= 0.15 * w; A.P.stretch.t = mix(1, 0.92, w); MB.headTurn = -0.15; MB.headTilt = 0.12; MB.feel.happy = 1; return false; });
    B.focus = V(0.45, 3.1, -0.6); B.feel.happy = 1; await this.wait(0.8); await this.say('home2', 0.2); this.met = true; B.feel.bliss = 1; S.fx('hum', { v: 0.6 }); await this.wait(1.6); B.focus = null; await this.say('home3', 0.5);
    // wave, and wait for the child
    B.focus = V(0, this.cam.position.y, this.cam.position.z); this.play(Acts.wave(B, 9.5), { trunk: false }); await this.say('home4', 0); await this.wait(7.4); await this.say('home5', 0.2); S.fx('toot', { v: 0.5 }); await this.wait(1.0);
    // up on four feet, turn, find Mama's tail
    B.stop(); B.fingers.clear(); this.phase = 'leaving'; MB.stop(); MB.busyTrunk = false; MB.headTurn = undefined; MB.headTilt = 0; B.focus = null; MB.focus = V(0, 2, -20); P.squash.v -= 1.3; await this.wait(0.18); P.y.v += 2.6; B.stand = 1; S.fx('whoosh', { v: 0.35 }); await this.wait(0.8); S.fx('stomp', { v: 0.4 });
    const C = this.C = { p: V(0, 0, 0), yaw: 0, v: 0 };
    const path = [V(0.3, 0, -6.4), V(0.2, 0, -10.5), V(0.4, 0, -15.5), V(0.4, 0, -26)]; let wp = 0, go = 1.0, hold = 0; const tail = V(), rear = V();
    const lead = dt => { M.v = go * 1.25; if (go > 0.02 && wp < path.length && steer(M, path[wp].x, path[wp].z, 0.85, M.v, dt) < 0.8) wp++; };
    const follow = dt => { rear.set(M.p.x - Math.sin(M.yaw) * 2.8, 0, M.p.z - Math.cos(M.yaw) * 2.8); const lim = this.view.half * 0.28; rear.x = clamp(rear.x, -lim, lim); const d = Math.hypot(rear.x - C.p.x, rear.z - C.p.z), sp = go < 0.02 ? 0 : clamp(d * 1.6, 0, 1.75); C.v = sp; if (sp > 0.05) steer(C, rear.x, rear.z, 1.7, sp, dt); B.walkAmt += ((sp > 0.06 ? 1 : 0) - B.walkAmt) * Math.min(1, dt * 5); B.walkSpeed = 0.55 + sp * 0.75; P.x.snap(C.p.x); P.z.snap(C.p.z); P.yaw.snap(C.yaw); E.group.position.y = landY(C.p.x, C.p.z); W.contact.value.set(C.p.x, C.p.z, 0.9, 1);
      hold += ((d < 0.75 && !this.turnBack ? 1 : 0) - hold) * Math.min(1, dt * 2.5); if (hold > 0.02) { mama.at('B', 'tail5', 0.80, 0.30, -1.0, tail); tail.y -= E.group.position.y; B.holdTail = { p: tail, w: hold }; } else B.holdTail = null; };
    this.walkers = [lead, follow, drive]; await this.until(() => C.p.z < -2.9, 14);
    // one look back
    go = 0; this.turnBack = true; await this.wait(0.3); const way = C.p.x > 0.1 ? -1 : 1; B.headTurn = -0.95 * way; B.headTilt = 0.1; B.feel.happy = 1; B.flap = 1; const y0 = C.yaw; const spin = dt => { turnTo(C, 1.0 * way, 1.7, dt); }; this.walkers.push(spin); await this.wait(1.4); B.focus = V(0, 1.8, 9); this.play(Acts.farWave(B, 3.0, -way)); S.fx('toot', { v: 0.32 }); await this.wait(0.5); await this.say('home6', 0); await this.wait(1.6); B.stop();
    this.walkers = [lead, follow, drive]; B.headTurn = 0; B.headTilt = 0; B.focus = null; this.turnBack = false; go = 1.15; await this.until(() => C.p.z < -19.4, 30); 
    this.phase = 'gone'; this.save(); this.walkers = []; E.group.visible = false; mama.group.visible = false; W.contact.value.w = 0; W.contact2.value.w = 0; E.group.position.y = 0; B.holdTail = null; B.stand = 0; B.headTurn = undefined; T.clearAll(); await this.wait(0.8); await this.say('home7', 0.6); this.S.fx('tweet1', { v: 0.3 }); await this.wait(2.2); T.birdFly(V(-this.view.half * 1.6 - 0.5, 2.7, -2), V(this.view.half * 1.6 + 0.5, 3.1, -3), 6.5, { arc: 0.3 });
  }
}
