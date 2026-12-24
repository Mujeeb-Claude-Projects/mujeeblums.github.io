/* Fluff salon. This file runs the day: the clock, the fingers, the customers coming and going, the ta-da,
   and the order in which everything is drawn. How each tool behaves is in tools.js. */
import { getGL, Painter, Sprite, Target, canvasTexture } from './gl.js';
import { Hair, HairPainter, N, WIG0, LOOSE0 } from './hair.js';
import { ANIMALS, ORDER } from './animals.js';
import { Customer, photograph } from './customer.js';
import { Effects } from './fx.js';
import { Things } from './things.js';
import { Mouse } from './mouse.js';
import { Talker, verdict } from './people.js';
import { Hand } from './tools.js';
import * as S from './scene.js';
import * as A from './toolart.js';
import { HIDING, LOST } from './lostart.js';
import * as audio from './audio.js';
import * as store from './store.js';
import { openGallery, paintFrame, closeGallery } from './gallery.js';
import { clamp, mix, ease, outBack, rnd, pick, oval, rad, lin, line, blob, TAU, grain } from './draw.js';

const cv = document.getElementById('stage'), gl = getGL(cv);
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FIRST = 'calf';

/** Everything the other files need to reach. */
export const G = {
  gl, cv, L: null, dpr: 1, kids: 7, segs: 20, level: 0, hair: null, hp: null, P: null, cust: null, things: null, fx: null, mouse: null, talk: null, hand: null,
  busy: null, tray: 'tools', time: 0, hiding: null, parked: {}, waiters: {}, calmMotion,
};
/* Painted things, each painted the first time it is needed. */
const recipes = {}, painted = {}, sprites = new Proxy(painted, { get: (o, k) => (o[k] ??= recipes[k] && recipes[k]()) });
let room, windowFrame, density = 0, pointers = new Map(), scripts = [], lastTouch = 0, dim = 0, flash = 0, spot = 0, spin = 0, spinV = 0, booster = 0, chairJolt = 0;
let bellSwing = 0, mirrorShow = 0, mirrorHop = 0, reflect = null, card = null, frameTex = {}, doneMark = -1, portraitId = null, danced = {}, veiled = { mirror: false, frames: [] }, trayPop = 1, dirty = false, shownWall = [], hinted = 0;


/* ------------------------------------------------------------------ setting up */

function start() {
  G.hair = new Hair(); G.hair.floor = { y: S.FLOOR_Y, d: S.FLOOR_D };
  G.P = new Painter(gl); G.hp = new HairPainter(gl, G.hair); G.fx = new Effects(gl, G.hair); G.talk = new Talker(); G.hand = new Hand(G);
  resize();
  G.things = new Things(gl, G.hair, G.fx, density); G.things.onBounce = (t) => audio.play(t.kind === 'lost' ? LOST[t.id].sound : 'put');
  G.mouse = new Mouse(gl, G.hair, density); G.mouse.onWig = (s, cols) => { store.state.wig = [s, cols.slice(0, 12)]; store.saveState(); };
  if (store.state.wig) try { G.mouse.wear(store.state.wig[0], store.state.wig[1]); } catch (e) { /* bareheaded */ }
  audio.setMuted(store.state.muted); muteButton();
  const now = store.loadNow(), first = ANIMALS[store.state.current] ? store.state.current : FIRST;
  store.state.queue = queueWithout(first); loadWaiters();
  if (now && now.who === first && now.hair) { seat(first, now); G.cust.feel('happy', 2); } else run(enter(first));
  store.openWall(refreshFrames);
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => { audio.setHidden(document.hidden); if (document.hidden) { keep(); G.hand.releaseAll(); pointers.clear(); } last = 0; });
  addEventListener('pagehide', keep);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); keep(); setTimeout(() => location.reload(), 400); });
  listen();
  requestAnimationFrame(frame);
}
const queueWithout = (id) => { const q = (store.state.queue || []).filter((x) => ANIMALS[x] && x !== id); for (const x of ORDER) if (x !== id && !q.includes(x)) q.push(x); return q.slice(0, 5); };

function resize() {
  const W = innerWidth || 360, H = innerHeight || 640, cap = [2, 1.6, 1.35, 1.1][Math.min(3, G.level)];
  const dpr = Math.min(devicePixelRatio || 1, cap);
  if (G.L && G.L.W === W && G.L.H === H && G.dpr === dpr) return;
  const old = G.L; G.L = S.layout(W, H); G.dpr = dpr; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const d = clamp(G.L.s * dpr, 0.9, 2.4);
  if (Math.abs(d / (density || 0.01) - 1) > 0.12) { density = d; buildSprites(); }
  paintRoom(); document.getElementById('mute').style.right = (W - G.L.sc.w + 4) + 'px';
  if (old) { G.hand.home(); refreshFrames(); }
}

function buildSprites() {
  for (const k in painted) { painted[k].free(); delete painted[k]; }
  const mk = (name, box, paint, d = density) => { recipes[name] = () => new Sprite(gl, box, d, paint).freeze(); };
  for (const k in A.TOOL_ART) if (A.TOOL_ART[k]) mk(k, A.TOOL_ART[k].box, A.TOOL_ART[k].paint);
  mk('bladeL', [-46, -84, 46, 88], (c) => A.paintBlade(c, -1)); mk('bladeR', [-46, -84, 46, 88], (c) => A.paintBlade(c, 1)); mk('pivot', [-9, -9, 9, 9], A.paintPivot);
  A.CANS.forEach((q, i) => mk('can' + i, [-26, -10, 28, 100], (c) => A.paintCan(c, i))); mk('cans', [-54, -72, 54, 48], A.paintCrate);
  mk('chair', [-142, -20, 142, 302], S.paintChairBack); mk('chairRear', [-142, -26, 142, 230], S.paintChairRear); mk('booster', [-104, 96, 104, 206], S.paintBooster);
  mk('glass', [-37, -40, 37, 40], (c) => { oval(c, 0, 0, 36, 39, 0, lin(c, -26, -34, 26, 34, '#e9fbf6', '#9fd8d6', '#4d9aa6')); c.save(); c.beginPath(); c.ellipse(0, 0, 36, 39, 0, 0, TAU); c.clip(); c.globalAlpha = 0.5; for (const [x, w] of [[-20, 9], [-4, 4]]) { c.beginPath(); c.moveTo(x + 24, -44); c.lineTo(x + 24 + w, -44); c.lineTo(x - 14 + w, 44); c.lineTo(x - 14, 44); c.fillStyle = '#fff'; c.fill(); } c.restore(); });
  mk('glare', [-37, -40, 37, 40], (c) => { c.beginPath(); c.ellipse(0, 0, 36, 39, 0, 0, TAU); c.clip(); c.globalAlpha = 0.22; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, -44); c.lineTo(15, -44); c.lineTo(-24, 44); c.lineTo(-38, 44); c.fill(); c.globalAlpha = 1; c.lineWidth = 5; c.strokeStyle = 'rgba(60,30,10,.35)'; c.beginPath(); c.ellipse(0, 1.5, 36, 39, 0, 0, TAU); c.stroke(); });
  mk('mask', [-37, -40, 37, 40], (c) => oval(c, 0, 0, 36, 39, 0, '#fff'));
  mk('hook', [-14, -10, 14, 14], (c) => { oval(c, 0, 0, 6, 6, 0, '#98641f'); oval(c, -0.6, -0.6, 4.4, 4.4, 0, lin(c, -4, -4, 4, 4, '#fff0b8', '#d99a34')); });
  mk('bell', [-22, -6, 22, 46], (c) => { line(c, [0, -4, 0, 8], '#98641f', 3); blob(c, [-6, 6, 6, 6, 11, 18, 14, 30, 20, 37, -20, 37, -14, 30, -11, 18], lin(c, -14, 6, 16, 38, '#fff0b8', '#e8b04a', '#96601e')); oval(c, 0, 37, 20, 3.4, 0, '#ffdf94'); oval(c, 0, 41, 4.6, 4, 0, '#7d4d18'); line(c, [-6, 13, -9, 29], 'rgba(255,255,255,.75)', 2.6); });
  mk('spot', [-200, -200, 200, 200], (c) => { c.fillStyle = rad(c, 0, 0, 200, 'rgba(255,240,196,.9)', 'rgba(255,232,170,.5)', 'rgba(255,226,150,.12)', 'rgba(255,226,150,0)'); c.fillRect(-200, -200, 400, 400); }, 0.5);
  for (let i = 0; i < 3; i++) mk('frame' + i, [-46, -55, 46, 55], (c) => paintFrame(c, i), density * 1.4);
  mk('blank', [-32, -40, 32, 40], (c) => { c.fillStyle = '#2f8f86'; c.fillRect(-32, -40, 64, 80); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#ffd772'; for (const [y, k] of [[-4, 1], [12, 0.8]]) { c.beginPath(); for (let i = 0; i < 46; i++) { const a = i * 0.22 - 2, r = 16 * k - i * 0.26; c.lineTo((k < 1 ? 7 : -5) + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); } line(c, [-20, 26, 0, 31, 20, 26], '#ffd772', 5); grain(c, -32, -40, 64, 80, 0.14); }, density * 1.4);
  if (G.things) { for (const k in G.things.sprites) G.things.sprites[k].free(); G.things.sprites = {}; G.things.density = density; }
}

function paintRoom() {
  const L = G.L, k = L.s * G.dpr;
  room ??= new Sprite(gl, [0, 0, 1, 1], 1, null, false);
  room.canvas.width = cv.width; room.canvas.height = cv.height; const c = room.ctx;
  c.setTransform(k, 0, 0, k, L.cx * G.dpr, L.cy * G.dpr);
  c.save(); c.beginPath(); c.rect(L.x0, L.y0, L.x1 - L.x0, L.y1 - L.y0); c.clip(); S.paintRoom(c, L); S.paintStreet(c, L.win);
  if (L.tall) S.paintSign(c, L.sign, 'Chango, "Arial Black", sans-serif', true); c.restore();
  c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); S.paintCabinet(c, L);
  room.tex = canvasTexture(gl, room.canvas, room.tex); room.canvas.width = room.canvas.height = 1;
  if (windowFrame) windowFrame.free();
  const w = L.win; windowFrame = new Sprite(gl, [w.x - 22, w.y - 70, w.x + w.w + 22, w.y + w.h + 24], k, (q) => { S.paintWindow(q, w); if (!L.tall) S.paintSign(q, L.sign, 'Chango, "Arial Black", sans-serif', false); }, false).freeze();
}

/* the five who are waiting, looking in through the window */
function loadWaiters() {
  for (const id of ORDER) {
    const w = G.waiters[id] = { tex: null, blink: null, hop: 0, v: 0, t: rnd(9), wink: 0, next: rnd(2, 6), own: null };
    for (const [k, f] of [['tex', id], ['blink', id + '-blink']]) { const im = new Image(); im.onload = () => { w[k] = canvasTexture(gl, im, null, true); }; im.src = `img/${f}.webp`; }
  }
}

/* ------------------------------------------------------------------ scripts: things that take time */

const run = (g) => { scripts.push(g); g.next(0); return g; };
function* wait(s) { while (s > 0) s -= yield; }
function* over(s, fn) { let t = 0; while (t < s) { t += yield; fn(Math.min(1, t / s)); } }

const standing = (A_) => (A_.id === 'puff' ? 186 : 42);

/** Put somebody straight into the chair (used when the page is opened again). */
function seat(who, saved) {
  if (G.cust) G.cust.dispose();
  const c = G.cust = new Customer(gl, G.hair, G.hp, ANIMALS[who], Math.max(1.4, density));
  G.things.clear(); G.fx.foam.length = 0; c.growHair(); G.hair.wind = null;
  if (saved && saved.hair) { G.hair.unpack(saved.hair); c.pose(); G.hair.settle(0, G.hair.count, c.T); G.things.load(saved.things, c); G.hair.changed = 1; }
  store.state.current = who; store.saveState(); audio.loadVoices(who); G.talk.arrive(who);
  const visits = store.state.visits[who] || 0, list = HIDING[who];
  G.hiding = saved && saved.found ? null : saved && saved.hid ? hidden(list[visits % list.length], ...saved.hid) : hideSomething(c, list[visits % list.length]);
  c.canSee = !c.A.hidesEyes || !!(saved && saved.sees); c.seeTime = 0; c.greeted = false; doneMark = -1; portraitId = null; veiled = { mirror: false, frames: [] }; booster = who === 'puff' ? 1 : 0;
  return c;
}

/** Find a place under plenty of hair, away from the eyes and the nose, and from any fringe that is sure to be cut first. */
function hideSomething(c, id) {
  const h = G.hair, R = c.A.radius, under = (x, y, r) => h.cover(...c.toWorld(x, y), r, h.back); let best = null, most = -1;
  const spots = [[0, -36], [0, -22], [0, -8], [0, 8], [-14, -30], [14, -30], [-22, -10], [22, -10], [-22, 8], [22, 8]];
  for (let i = 0; i < 90; i++) {
    const a = rnd(TAU), d = R * (c.A.hidesEyes ? rnd(0.72, 1.08) : rnd(0.84, 1.3)), x = Math.cos(a) * d, y = Math.sin(a) * d - 6;
    if (y > R * 0.45 || (c.A.hidesEyes && Math.abs(x) < 58) || c.A.eyes.some(([ex, ey, er]) => Math.hypot(ex - x, ey - y + 14) < er + 24) || Math.hypot(c.A.nose[0] - x, c.A.nose[1] - y + 14) < c.A.nose[2] + 30) continue;
    let n = 1e9; for (const [dx, dy] of spots) { n = Math.min(n, under(x + dx, y + dy, 7)); if (n <= most) break; } if (n > most) { most = n; best = [x, y]; }
  }
  best ??= [R * 0.6, -R * 0.7]; return hidden(id, ...best, Math.max(5, under(best[0], best[1] - 12, 20)));
}
const hidden = (id, x, y, start) => ({ id, x, y, start, heat: 0, wait: rnd(5, 8), jiggle: 0 });

function* enter(who, saved, greeting) {
  G.busy = 'enter';
  const c = seat(who, saved), L = G.L, x0 = L.x0 - 190, up = standing(c.A);
  c.sit = 0; c.cape = c.A.cape ? 0 : 1; c.at.x = x0; c.at.y = up; c.pose(); G.hair.settle(0, G.hair.count, c.T); booster = 0; G.things.list.forEach((t) => { if (t.home) [t.x, t.y] = c.toWorld(...t.home); });
  bellSwing = 1; audio.play('bell'); if (greeting) c.feel('happy', 4);
  const steps = 6, time = clamp(-x0 / 210, 1.5, 2.4); let foot = 0;
  yield* over(time, (q) => {
    const e = q < 0.12 ? q * q / 0.24 : q > 0.86 ? 1 - (1 - q) ** 2 / 0.28 * 1.0 : (q - 0.06); c.at.x = mix(x0, -4, clamp(e / 0.99, 0, 1)); c.leg = q * steps * Math.PI; c.at.y = up - Math.abs(Math.sin(c.leg)) * (who === 'puff' ? 16 : 8);
    if ((c.leg / Math.PI | 0) !== foot) { foot = c.leg / Math.PI | 0; audio.play('step'); c.bump(-1.1); }
    c.look = [0, 60];
  });
  c.leg = 0; c.at.x = 0; if (who === 'puff') { audio.play('put'); run(over(0.4, (q) => { booster = outBack(q); })); yield* wait(0.3); }
  c.bump(-3.4); yield* wait(0.17); audio.play('hop');
  yield* over(0.46, (q) => { c.at.y = up * (1 - q) - Math.sin(q * Math.PI) * 58; c.squash = 0.10 * Math.sin(q * Math.PI); });
  c.at.y = 0; c.sit = 1; c.bump(-4.2); chairJolt = 1; audio.play('land'); G.hair.burst(c.T.x, c.T.y, 0.6, 1.4);
  if (c.A.cape) { yield* wait(0.12); audio.play('whoosh', 0.3); yield* over(0.34, (q) => { c.cape = q; }); c.cape = 1; }
  c.look = null; G.busy = null; c.feel('happy', 2.6); if (!greeting) greet();
}
/** The first hello may have to wait until a finger has allowed sound. */
function greet() { const c = G.cust; if (!c || c.greeted || G.busy || !audio.ready()) return; c.greeted = true; G.talk.must(G.regrown ? 'back' : c.A.hidesEyes && c.canSee ? 'sees' : 'hello'); G.regrown = false; }

function* leave(parked) {
  G.busy = 'leave'; const c = G.cust, L = G.L, up = standing(c.A), x1 = L.x0 - 200;
  G.fx.dropFoam(); audio.hush(); G.talk.clear();
  if (!parked) { c.feel('happy', 6); G.talk.must('bye'); yield* wait(0.5); let g = 0; while (audio.isSpeaking() && g < 2.6) g += yield; } else c.feel('curious', 3);
  if (c.A.cape) { audio.play('whoosh', 0.25); yield* over(0.22, (q) => { c.cape = 1 - q; }); c.cape = 0; }
  c.sit = 0; audio.play('hop'); yield* over(0.36, (q) => { c.at.y = up * q - Math.sin(q * Math.PI) * 34; }); c.bump(-3); audio.play('land'); if (booster) run(over(0.2, (q) => { booster = 1 - q; }));
  let foot = 0; const time = clamp(-x1 / 330, 0.9, 1.5);
  yield* over(time, (q) => { c.at.x = x1 * q * q * (1.6 - 0.6 * q); c.leg = q * 6 * Math.PI; c.at.y = up - Math.abs(Math.sin(c.leg)) * 9; c.look = [-600, 40]; if ((c.leg / Math.PI | 0) !== foot) { foot = c.leg / Math.PI | 0; audio.play('step'); } });
  bellSwing = 0.7;
}

/** Somebody in the window (or on the wall) was asked in. */
function* swap(who, saved) {
  const c = G.cust, id = c.A.id, done = G.hair.changed <= doneMark + 0.02 && doneMark >= 0, w = G.waiters[id], seatNo = store.state.queue.indexOf(who);
  G.busy = 'swap'; if (w.own) { gl.deleteTexture(w.own); w.own = null; }
  if (done || G.hair.changed < 0.05) { G.parked[id] = null; if (done) store.state.visits[id] = (store.state.visits[id] || 0) + 1; }
  else { G.parked[id] = snapshot(); w.own = canvasTexture(gl, thumb(), null, true); }
  if (G.waiters[who]) { G.waiters[who].v = -260; G.waiters[who].away = true; }
  yield* leave(!done);
  if (who !== id) { const q = store.state.queue; if (seatNo >= 0) q[seatNo] = id; store.state.queue = queueWithout(who); } w.away = false; w.hop = 40;
  const back = saved || G.parked[who]; G.parked[who] = null; const visited = store.state.visits[who] > 0 && !back; G.regrown = visited && rnd() < 0.6;
  yield* enter(who, back); if (G.waiters[who]) G.waiters[who].away = false;
}
export function invite(who, saved) { if (G.busy || !ANIMALS[who]) return false; run(swap(who, saved)); return true; }

const snapshot = () => ({ who: G.cust.A.id, hair: G.hair.pack(), things: G.things.save(G.cust), found: !G.hiding, hid: G.hiding && [G.hiding.x, G.hiding.y, G.hiding.start].map(Math.round), sees: G.cust.canSee });
function keep() { if (!G.cust || G.busy === 'enter' || G.busy === 'swap' || G.busy === 'leave') return; if (G.hair.changed > 0.05 || G.things.list.length) store.saveNow(snapshot()); else store.saveNow(null); dirty = false; }
function thumb() { return photograph(gl, G.P, G.cust, 240, 240, { fx: G.fx, over: () => G.things.draw(G.P, 'worn') }, false); }

/* the big moment */
function* tada() {
  const c = G.cust, L = G.L, calm = calmMotion, again = !!danced[c.A.id]; danced[c.A.id] = true; // the whole show once for everybody, then a short one
  G.busy = 'tada'; G.hand.rest(); G.fx.dropFoam(); audio.hush(); G.talk.clear();
  c.feel('peep', 9); c.look = null; mirrorHop = 1; audio.play('whoosh', 0.3); audio.play('roll', again ? 13 : 26);
  run(over(0.4, (q) => { dim = q; }));
  yield* wait(0.25);
  if (!calm) { // round and round goes the chair
    const turns = again ? 1 : 2, time = again ? 0.8 : 1.55; let last_ = 0; audio.play('whoosh', 0.9);
    yield* over(time, (q) => { const e = q < 0.5 ? 2 * q * q : 1 - (1 - q) * (1 - q) * 2, a = e * turns * TAU; spinV = Math.abs(a - last_) * 1.1; last_ = a; spin = a; });
    spin = 0; spinV = 0;
  } else yield* wait(again ? 0.5 : 0.9);
  c.bump(-2); audio.play('tada'); chairJolt = 1; spot = 1; waitersCheer();
  if (!calm) for (const s of [-1, 1]) G.fx.burst('paper', s * 150, -120, 22, 240, { up: 60, g: 260, drag: 0.965, size: 7, life: 2.4, spin: 7, cs: [[255, 214, 90], [255, 120, 96], [130, 224, 200], [255, 160, 200], [255, 250, 230]] });
  yield* over(0.42, (q) => { mirrorShow = outBack(q, 1.3); });
  c.look = [mirrorSpot()[0], mirrorSpot()[1]]; c.feel('wow', 1.5); audio.play('sparkle'); yield* wait(again ? 0.5 : 0.85);
  const look = G.hair.look(), worn = G.things.list.filter((t) => t.home || t.hang).length, what = verdict(look, worn, c); let spoken = false, guard = 0;
  c.feel(what === 'plain' && c.A.id === 'lion' ? 'proud' : 'love', 6); G.talk.must(what, () => { spoken = true; });
  while ((!spoken || audio.isSpeaking()) && guard < (audio.voiceReady(c.A.id) ? 6 : 1.4)) guard += yield; yield* wait(0.25);
  run(over(0.3, (q) => { mirrorShow = 1 - q * q; })); c.look = null; c.feel('joy', 9); if (again) { c.bump(-1.6); waitersCheer(0.5); }
  const m = again ? { beat: 1, length: 0 } : audio.dance(); let t = 0, beat = 0; if (!again) c.danceT = 0.001;
  while (t < m.length - 0.7) { const dt = yield; t += dt; c.danceT = t / m.beat * 0.4; if ((t / m.beat | 0) !== beat) { beat = t / m.beat | 0; c.bump(-1.6); if (beat % 2 === 0) waitersCheer(0.5); if (!calm) G.fx.add('note', c.T.x + pick([-1, 1]) * rnd(90, 150), rnd(-60, 60), { vy: -55, vx: rnd(-16, 16), size: 10, life: 1.6, sway: 26, c: pick([[255, 214, 90], [130, 224, 200], [255, 150, 170]]) }); } if (beat % 4 === 3) c.feel('laugh', 0.3); else if (c.mood !== 'joy') c.feel('joy', 9); }
  c.danceT = 0; c.feel('happy', 3); c.look = [0, 40]; yield* wait(again ? 0.2 : 0.55);
  c.feel(pick(['joy', 'love', 'happy', c.A.id === 'yeti' ? 'love' : 'proud']), 2); yield* wait(0.35);
  // the photograph
  const pic = photograph(gl, G.P, c, 300, 360, { fx: G.fx, segs: c.A.id === 'alpaca' || curlLevel() > 0.05 ? 36 : 20, over: () => G.things.draw(G.P, 'worn') }); audio.play('shutter'); if (!calm) flash = 1; spot = 0; run(over(0.7, (q) => { dim = 1 - q; }));
  yield* hangPicture(pic, again ? 0.6 : 1); doneMark = G.hair.changed; G.busy = null; c.feel('happy', 3); if (!G.talk.said.thanks) { G.talk.said.thanks = true; } knock();
}
const mirrorSpot = () => (G.L.tall ? [Math.min(118, G.L.x1 - 82), 118] : [176, 86]);
function waitersCheer(k = 1) { for (const id of store.state.queue) { const w = G.waiters[id]; w.v = -rnd(120, 200) * k; } }
/** One of those waiting asks, by hopping, whether it is their turn. */
function knock() { const id = store.state.queue[(hinted++) % 5], w = G.waiters[id]; run((function* () { for (let i = 0; i < 3; i++) { w.v = -210; audio.play('put'); yield* wait(0.42); } })()); }

function* hangPicture(pic, shown) {
  const c = G.cust, url = (() => { const u = pic.toDataURL('image/webp', 0.82); return u.startsWith('data:image/webp') ? u : pic.toDataURL('image/jpeg', 0.84); })();
  const id = portraitId && G.hair.changed - doneMark < 0.25 ? portraitId : c.A.id + '-' + Date.now().toString(36); portraitId = id;
  const tex = canvasTexture(gl, pic, null, true), f = G.L.frames[0]; card = { tex, x: 0, y: -10, k: 0, rot: -0.3, n: store.wall.length % 3 };
  yield* over(0.42, (q) => { card.k = 2.5 * outBack(q); card.rot = mix(-0.35, 0.05, q); }); yield* wait(shown);
  audio.play('whoosh', 0.35); yield* over(0.5, (q) => { const e = ease(q); card.x = mix(0, f.x, e); card.y = mix(-10, f.y, e) - Math.sin(e * Math.PI) * 50; card.k = mix(2.5, f.w / 92, e); card.rot = mix(0.05, 0, e); });
  store.hang({ id, who: c.A.id, at: Date.now(), img: url, ...((s) => ({ hair: s.hair, things: s.things, sees: s.sees }))(snapshot()) });
  audio.play('put'); audio.play('glint'); G.fx.burst('spark', f.x, f.y, 10, 90, { size: 8, life: 0.6, drag: 0.92, c: [255, 236, 170] }); yield* wait(0.35); card = null; gl.deleteTexture(tex);
}

function refreshFrames() {
  if (!G.L) return; shownWall = store.wall.slice(-G.L.frames.length).reverse();
  const live = new Set(shownWall.map((p) => p.id + (p.rev || 0)));
  for (const k in frameTex) if (!live.has(k)) { if (frameTex[k].t) gl.deleteTexture(frameTex[k].t); delete frameTex[k]; }
  for (const p of shownWall) { const k = p.id + (p.rev || 0); if (frameTex[k]) continue; const o = frameTex[k] = { t: null }, im = new Image(); im.onload = () => { if (frameTex[k] === o) o.t = canvasTexture(gl, im, null, true); }; im.src = p.img; }
}

/* ------------------------------------------------------------------ fingers */

const world = (e) => { const L = G.L; return [(e.clientX - L.cx) / L.s, (e.clientY - L.cy) / L.s]; };
function cellAt(x, y) { return G.L.cells.findIndex((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h); }
const TOOLS = ['comb', 'scissors', 'potion', 'dryer', 'curler', 'sponge', 'shower', 'cans', 'pretty', 'mouse'];
export const cellTools = () => (G.tray === 'cans' ? [...A.CANS.map((_, i) => 'can' + i), 'tools', 'mouse'] : G.tray === 'pretty' ? [...A.PRETTY_ORDER, 'tools', 'mouse'] : TOOLS);

function listen() {
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up);
  for (const n of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'contextmenu', 'dblclick', 'wheel']) document.addEventListener(n, (e) => { if (!e.target.closest?.('#wall, button')) e.preventDefault(); }, { passive: false });
  document.getElementById('mute').addEventListener('click', () => { audio.unlock(); store.state.muted = !store.state.muted; audio.setMuted(store.state.muted); store.saveState(); muteButton(); });
  addEventListener('pointerdown', wake, true); addEventListener('pointerup', wake, true); addEventListener('keydown', wake, true);
}
function wake() { audio.unlock(); lastTouch = G.time; if (G.cust && !G.cust.greeted) setTimeout(greet, 260); }
function muteButton() { document.getElementById('mute').setAttribute('aria-pressed', String(!!store.state.muted)); }

function down(e) {
  e.preventDefault(); if (e.pointerType === 'mouse' && e.button) return; if (pointers.size > 5) return;
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ }
  const [x, y] = world(e), p = { id: e.pointerId, x, y, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, t0: G.time, moved: 0, mode: 'pet', touch: e.pointerType !== 'mouse', lx: x, ly: y,
    alone: !pointers.size, wide: Math.max(e.width || 1, e.height || 1), mx: e.clientX, my: e.clientY, tm: G.time, ax: e.clientX, ay: e.clientY };
  for (const q of pointers.values()) q.alone = false;
  pointers.set(e.pointerId, p); const L = G.L, inCab = L.side ? e.clientX > L.cab.x : e.clientY > L.cab.y;
  if (inCab) { p.mode = 'shelf'; p.cell = working() ? -1 : cellAt(e.clientX, e.clientY); if (p.cell >= 0) G.nudge = { i: p.cell, t: 0.5, press: true }; return; }
  // a pretty thing (or a lost one) under the finger?
  const t = G.things.at(x, y, p.touch ? 9 : 3); if (t && !t.fly) { p.mode = 'thing'; p.thing = t; grab(t, p); return; }
  if (!G.hand.id) p.mode = 'pet'; else if (G.hand.down) { p.mode = 'spare'; p.over = still(G.hand.down); } else p.mode = 'tool';
  if (p.mode === 'tool' && spotUnder(x, y)) p.mode = 'maybe'; // mirror, picture, window: wait to see whether it is a tap
  if (p.mode === 'tool') G.hand.press(p); else if (p.mode === 'pet') G.hand.petStart(p);
}
function move(e) {
  const p = pointers.get(e.pointerId); if (!p) return; const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], q = list[list.length - 1] || e;
  [p.x, p.y] = world(q); p.moved += Math.hypot(q.clientX - p.cx, q.clientY - p.cy); p.cx = q.clientX; p.cy = q.clientY; lastTouch = G.time;
  const far = Math.hypot(p.cx - p.sx, p.cy - p.sy);
  if (Math.hypot(p.cx - p.mx, p.cy - p.my) > 3) { p.mx = p.cx; p.my = p.cy; p.tm = G.time; }
  if (p.mode === 'maybe' && far > 14) { if (!G.hand.down) { p.mode = 'tool'; G.hand.press(p); } else p.mode = 'spare'; }
  if (p.mode === 'shelf' && p.cell >= 0 && !working()) { const out = G.L.side ? p.sx - p.cx : p.sy - p.cy; if (out > 22 || (far > 26 && cellAt(p.cx, p.cy) !== p.cell)) pickFrom(p.cell, p, true); }
  if (p.mode === 'pet' || p.mode === 'spare') relieve(p, far);
}

/* A small hand brings its palm along, and a palm lies still. So the shelf gives a tool only to a short tap or to a finger
   that pulls it out, and to nobody while another finger is at work; and a finger that moves takes the tool over from one that does not. */
const still = (p) => G.time - p.tm > 0.3, working = () => !!G.hand.down && G.time - G.hand.down.tm < 1;
function relieve(p, far) {
  const q = G.hand.down; if (q && q !== p && G.hand.id) {
    if (!p.over && !still(q)) { p.ax = p.cx; p.ay = p.cy; } // only what it moves while the other one rests counts
    else if (Math.hypot(p.cx - p.ax, p.cy - p.ay) > (p.rested ? 24 : 8) && p.wide < q.wide * 1.8) {
      G.hand.pets.delete(p); G.hand.lift(q); Object.assign(q, { mode: 'spare', over: false, rested: true, ax: q.cx, ay: q.cy, sx: q.cx, sy: q.cy }); p.mode = 'tool'; p.over = p.rested = false; G.hand.press(p); return;
    }
  }
  if (p.mode === 'spare' && far > (p.rested ? 24 : 8)) G.hand.petStart(p);
}
function up(e) {
  const p = pointers.get(e.pointerId); if (!p) return; pointers.delete(e.pointerId); const tap = p.moved < 16 && G.time - p.t0 < 0.55 && e.type === 'pointerup';
  if (p.mode === 'tool') G.hand.lift(p);
  else if (p.mode === 'thing') { const t = p.thing; if (t.held === p.hold) letGo(t, p); }
  else if (p.mode === 'shelf') { if (p.cell >= 0 && e.type === 'pointerup' && G.time - p.t0 < (p.alone ? 1.2 : 0.6) && cellAt(p.cx, p.cy) === p.cell && !working()) pickFrom(p.cell, p); }
  else if (p.mode === 'maybe') { const s = spotUnder(p.x, p.y); if (s) s(); }
  else if (p.mode === 'pet' || p.mode === 'spare') { const s = tap && !p.rested && !working() && spotUnder(p.x, p.y); G.hand.petEnd(p, tap && !p.rested && !s); if (s) s(); }
}

function grab(t, p) { // things follow a point a little above the finger, so that they can be seen
  p.hold = { get x() { return p.x; }, get y() { return p.y + (p.touch ? -26 / G.L.s : 0) + (t.kind === 'lost' ? 20 : 0); } };
  G.things.hold(t, p.hold); audio.play('pick'); if (t.kind === 'lost') { t.pulse = 1; audio.play(LOST[t.id].sound); }
}
function letGo(t, p) {
  if (!G.things.list.includes(t)) return; // its customer has gone home meanwhile, and the thing with them
  const L = G.L, inCab = L.side ? p.cx > L.cab.x : p.cy > L.cab.y;
  if (inCab && t.kind === 'pretty') { // tapped, or put back on the shelf: a tap sends it up into the hair
    if (p.fresh) { const c = G.cust, a = rnd(-2.5, -0.65), R = c.A.radius * 0.98, lx = Math.cos(a) * R, ly = Math.sin(a) * R - (c.A.id === 'alpaca' ? 10 : 0), crown = t.id === 'crown'; t.held = null; t.fly = { x: t.x, y: t.y, t: 0, d: 0.5, h: 90, spin: 4, to: () => c.toWorld(crown ? 0 : lx, crown ? -c.A.radius * 0.88 : ly), done: (q) => { settle(q); } }; audio.play('whoosh', 0.3); return; }
    G.things.remove(t); audio.play('put'); return;
  }
  settle(t);
}
function settle(t) {
  if (!G.things.list.includes(t)) return;
  const c = G.cust; if (t.kind === 'pretty' && t.id === 'crown') { const d = Math.hypot(t.x - c.T.x, t.y - (c.T.y - c.A.radius * 0.88)); if (d < 60) { [t.x, t.y] = c.toWorld(0, -c.A.radius * 0.88); t.rot = c.T.rot; } }
  if (!G.busy && t.kind === 'pretty' && !G.hair.pins.some((q) => q.thing === t)) { // near is near enough: it hops across to the hair
    const dx = t.x - c.T.x, dy = t.y - c.T.y, d = Math.hypot(dx, dy), R = c.A.radius * 0.95; if (d > R + 16 && d < R + 95 && G.hair.cover(t.x, t.y, 22, 0) < 3) { const l = c.toLocal(c.T.x + dx / d * R, c.T.y + dy / d * R); t.held = null; t.fly = { x: t.x, y: t.y, t: 0, d: 0.22, h: 16, spin: 0, to: () => c.toWorld(...l), done: settle }; return; }
  }
  if (G.things.drop(t, c)) { audio.play('glint'); audio.play('put'); G.fx.burst('spark', t.x, t.y, 7, 70, { size: 7, life: 0.5, drag: 0.92, c: [255, 240, 190] }); c.bump(-0.7); if (!G.busy) { c.feel('happy', 1.6); G.talk.maybe('pretty'); } dirty = true; G.hair.changed += 0.06; } else { audio.play('pop', 0.7); }
}

/** What stands behind a point of the scene, as a function to call when it is tapped. */
function spotUnder(x, y) {
  const L = G.L, m = L.mirror;
  if (Math.abs(x - m.x) < 48 && y > m.y - 62 && y < m.y + 104 && mirrorShow < 0.02) return () => { if (G.busy || !G.cust) { audio.play('glint'); mirrorHop = 1; return; } run(tada()); };
  for (const f of L.frames) if (Math.abs(x - f.x) < f.w * 0.62 && Math.abs(y - f.y) < f.h * 0.6) return () => { if (G.busy) return; G.hand.rest(); audio.setLoops({}); keep(); audio.play('pop', 0.9); openGallery(G); };
  if (Math.hypot(x - L.bell.x, y - L.bell.y - 22) < 30) return () => { bellSwing = 1; audio.play('bell'); };
  const w = L.win; if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h && !nearHead(x, y)) {
    let best = -1, bd = 1e9; L.seats.forEach((s, i) => { const d = Math.hypot(x - s.x, y - (s.y - 100 * s.k)); if (d < bd) { bd = d; best = i; } });
    if (best >= 0 && bd < Math.max(46, 130 * L.seats[best].k)) return () => { const id = store.state.queue[best]; if (G.busy) { G.waiters[id].v = -200; audio.play('put'); return; } audio.play('hop'); invite(id); };
  }
  return null;
}
/** Is this point on the customer (hair included)? Then it belongs to them, not to the window behind. */
function nearHead(x, y) { const c = G.cust; return !!c && !G.busy && (Math.hypot(x - c.T.x, y - c.T.y) < c.A.radius * 0.9 || G.hair.cover(x, y, 12, 0) > 5); }

/** Something on the shelf was tapped, or pulled out by finger p. */
function pickFrom(i, p, pulled = false) {
  const id = cellTools()[i], cell = G.L.cells[i]; if (pulled && ['mouse', 'tools', 'cans', 'pretty'].includes(id)) return;
  if (id === 'mouse') { if (!G.mouse.busy) G.mouse.call(mouseHome, { left: G.L.x0, right: G.L.x1, floor: S.FLOOR_Y + 52 }); else audio.play('mouse'); return; }
  if (id === 'tools') { setTray('tools'); audio.play('pop', 0.8); return; }
  if (id === 'cans' || id === 'pretty') { setTray(id); audio.play('pop', 1.2); if (id === 'pretty') G.hand.putBack(); return; }
  if (G.tray === 'pretty') { const [x, y] = world({ clientX: cell.x + cell.w / 2, clientY: cell.y + cell.h / 2 }); G.variant = (G.variant || 0) + 1; const t = G.things.add('pretty', id, G.variant % 3, x, y); p.mode = 'thing'; p.thing = t; p.fresh = !pulled; grab(t, p); if (!pulled) letGo(t, p); return; }
  if (G.hand.id !== id) G.hand.take(id, cell); else if (pulled) audio.play('pick'); else { G.hand.putBack(); return; }
  if (pulled) { p.mode = 'tool'; G.hand.press(p); }
}
function setTray(t) { G.tray = t; trayPop = 0; if (t === 'tools' && G.hand.id?.startsWith('can')) { /* the can stays in the hand */ } }
export function mouseHome() { const L = G.L, q = L.cells[9], k = Math.min(q.w * 0.84 / 84, q.h * 0.84 / 82) / L.s; return [(q.x + q.w * 0.54 - L.cx) / L.s, (q.y + q.h * 0.9 - L.cy) / L.s, k]; }

/* ------------------------------------------------------------------ what hides in the hair */

function* discover() {
  const h = G.hiding, c = G.cust; G.hiding = null; const [x, y] = c.toWorld(h.x, h.y), t = G.things.add('lost', h.id, 0, x, y); t.scale = 0.7; dirty = true;
  audio.play('sparkle'); G.hair.burst(x, y, 3.2, 1); G.fx.burst('star', x, y, 12, 170, { size: 9, life: 0.8, g: 220, drag: 0.95, spin: 5, cs: [[255, 214, 90], [255, 246, 200], [150, 232, 214]] });
  c.look = [x, y - 60]; c.feel('wow', 1.4); G.hand.pause = 0.8;
  const R = c.A.radius; t.fly = { x, y, t: 0, d: 0.85, h: 110, spin: 6.283, to: () => c.toWorld(R * 0.16, -R * 0.94), done: (q) => { q.pulse = 1; audio.play(LOST[q.id].sound); q.home = c.toLocal(q.x, q.y); G.hair.burst(q.x, q.y, 1.4); c.bump(-1.6); } };
  yield* wait(0.95); c.look = null; c.feel('joy', 2.6); G.talk.must(h.id, (len) => c.feel('joy', (len || 1) + 0.8));
}

function watchHair() { // a few times a second: can they see yet? has the lost thing been uncovered?
  const c = G.cust, h = G.hair; if (!c || G.busy) return;
  if (!c.canSee) {
    const n = c.eyeCover();
    c.seeTime = Math.min(...n) < c.cover0 * 0.24 ? c.seeTime + 0.2 : 0;
    if (c.seeTime > 0.35) { c.canSee = true; run((function* () { c.feel('wow', 1.7); c.bump(3); c.look = [0, 60]; G.hand.pause = 0.4; audio.play('sparkle'); G.hair.burst(c.T.x, c.T.y + 40, 1.6, 0.6); G.talk.must('sees', (len) => c.feel('love', (len || 1.5) + 0.6)); yield* wait(3.2); c.look = null; })()); }
  } else if (c.A.hidesEyes) { if (Math.min(...c.eyeCover()) > c.cover0 * 0.8) { c.canSee = false; c.seeTime = 0; } }
  const L = G.L, thick = (x, y, was) => h.cover(x, y, 26, 0) > (was ? 14 : 22); // hair so long that it hides the mirror or a picture?
  veiled = { mirror: thick(L.mirror.x, L.mirror.y, veiled.mirror), frames: L.frames.map((f, i) => thick(f.x, f.y, veiled.frames[i])) };
  const q = G.hiding; if (q) {
    q.wait -= 0.2; const [x, y] = c.toWorld(q.x, q.y); q.now = h.cover(x, y - 12, 20, h.back);
    if (q.wait < 0) { q.wait = rnd(7, 11); q.jiggle = 1; h.near(x, y - 8, 46, (k, r, i, w) => { h.py[k] += rnd(1.5, 4) * w; h.px[k] += rnd(-2, 2) * w; }); audio.play('glint'); } // it moves about in there
    if (q.now < q.start * 0.35 && h.changed > 0.05) q.heat += 0.45; if (q.heat > 1.1) run(discover());
  }
}

/* ------------------------------------------------------------------ the clock */

let every_ = 0, last = 0, acc = 0, slow = 0, count = 0, every = 0;
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden || G.frozen || document.body.dataset.wall) { last = 0; return; }
  if (!last) last = t; const ms = t - last; last = t; const dt = Math.min(0.1, ms / 1000); acc += dt; let n = 0; while (acc >= 1 / 60 && n < 3) { step(1 / 60); acc -= 1 / 60; n++; } if (n === 3) acc = Math.min(acc, 1 / 60);
  render(); if (!count && !every_) { every_ = 1; performance.mark('first-picture'); } measure(ms);
}
/** If frames run long, draw fewer hairs, then fewer pixels. */
function measure(ms) {
  if (ms > 500 || G.time < 3) return; slow += ((ms > 21.5 ? 1 : 0) - slow) * 0.02; if (++count < 90) return;
  if (slow > 0.55 && G.level < 6) { G.level++; count = 0; slow = 0; G.kids = [7, 7, 6, 5, 5, 4, 3][G.level]; G.segs = [20, 18, 16, 15, 14, 12, 12][G.level]; if (G.level <= 3) { G.L.W = -1; resize(); } }
}

export function step(dt) {
  G.time += dt; const c = G.cust, h = G.hair;
  for (const s of [...scripts]) if (s.next(dt).done) scripts.splice(scripts.indexOf(s), 1);
  if (!c) return;
  const T = c.T; T.flip = Math.cos(spin); if (Math.abs(T.flip) < 0.07) T.flip = T.flip < 0 ? -0.07 : 0.07; T.spin = spinV * 60 * 0.012;
  if (!G.busy) c.look = G.hand.focus() || heldThing() || null;
  c.update(dt); G.hand.update(dt); h.step(T);
  const wetNow = h.count ? h.dry(0.0007, h.wind, T) : 0;
  G.fx.update(dt); G.things.update(dt, c, S.FLOOR_Y, [G.L.x0, G.L.x1]); G.mouse.update(dt, mouseHome); G.talk.update(dt);
  if (++every % 12 === 0) watchHair(); if (every % 300 === 0 && (h.changed > 0.05 || dirty)) keep();
  chairJolt *= 0.86; flash = Math.max(0, flash - dt * 2.6); trayPop = Math.min(1, trayPop + dt * 2.6); bellSwing *= 0.985; mirrorHop = Math.max(0, mirrorHop - dt * 1.5); if (!spot) G.spotA = Math.max(0, (G.spotA || 0) - dt * 2); else G.spotA = Math.min(1, (G.spotA || 0) + dt * 4);
  for (const id in G.waiters) { const w = G.waiters[id]; w.t += dt; w.v += 900 * dt; w.hop += w.v * dt; if (w.away) { w.hop = Math.min(w.hop, 400); } else if (w.hop > 0) { w.hop = 0; if (w.v > 90) w.v *= -0.3; else w.v = 0; } if (w.t > w.next) { w.next = w.t + rnd(1.6, 5); w.wink = 0.13; if (rnd() < 0.18 && !w.away) w.v = -90; } w.wink -= dt; }
  // nobody has touched anything for a while: the comb and the scissors get restless
  if (G.time - lastTouch > 9 && !G.busy) { lastTouch = G.time - 4.5; G.nudge = { i: G.hand.id ? pick([0, 1, 2, 5]) : pick([0, 1]), t: 1 }; } if (G.nudge && (G.nudge.t -= dt * 1.2) <= 0) G.nudge = null;
}
function heldThing() { const t = G.things.list.find((q) => q.held); return t ? [t.x, t.y] : null; }

/* ------------------------------------------------------------------ drawing it all */

function sceneView() { const L = G.L, d = G.dpr; G.P.setView(L.s * d, L.cx * d, L.cy * d, cv.width, cv.height); }
function pageView() { G.P.setView(G.dpr, 0, 0, cv.width, cv.height); }

export function render() {
  const { P, L, dpr, hair: h, hp, cust: c, fx } = G, W = cv.width, H = cv.height; if (!room || !c || gl.isContextLost()) return;
  hp.upload();
  if (mirrorShow > 0.02) paintReflection();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
  P.setView(1, 0, 0, W, H); P.quad(room.tex, 1, 0, 0, 1, 0, 0, W, H); P.flush();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  sceneView(); drawWindow();
  // pictures on the wall, the bell, the mirror on its hook
  const picture = (f, i) => { const p = shownWall[i], k = f.w / 92, tilt = [0.03, -0.045, 0.02, -0.02, 0.05][i % 5], t = p && frameTex[p.id + (p.rev || 0)]?.t; if (t) P.quad(t, k * 66 / 300, 0, 0, k * 82 / 360, f.x - 33 * k, f.y - 41 * k, 300, 360); else P.draw(sprites.blank, f.x, f.y, 0, k); P.draw(sprites['frame' + (i % 3)], f.x, f.y, 0, k); }; L.frames.forEach(picture);
  P.draw(sprites.bell, L.bell.x, L.bell.y, Math.sin(G.time * 11) * bellSwing * 0.5, 1.05);
  const handMirror = () => { const m = L.mirror, a = Math.sin(G.time * 1.2) * 0.02 + Math.sin(G.time * 22) * mirrorHop * 0.12 + (idleHint() ? Math.sin(G.time * 9) * 0.05 : 0); P.draw(sprites.hook, m.x, m.y - 58 * m.k, 0, 1.2); P.draw(sprites.mirror, m.x, m.y, a, m.k); P.draw(sprites.glass, m.x, m.y, a, m.k); P.draw(sprites.hook, m.x, m.y - 57 * m.k, 0, 0.9); }; if (mirrorShow < 0.02) handMirror();
  const front = c.T.flip > 0, jx = Math.sin(G.time * 60) * chairJolt * 1.6, jy = chairJolt * 3;
  if (front || c.at.x) P.draw(sprites.chair, jx, jy, 0, c.at.x ? 1 : Math.max(0.12, Math.abs(c.T.flip)), 1);
  if (dim > 0.01) { P.rect(L.x0 - 5, L.y0 - 5, L.x1 - L.x0 + 10, L.y1 - L.y0 + 10, 0.02, 0.04, 0.12, dim * 0.42); if (G.spotA) P.draw(sprites.spot, 0, 20, 0, 1.25, 1.35, G.spotA * 0.5); if (front) P.draw(sprites.chair, jx, jy, 0, Math.max(0.12, Math.abs(c.T.flip)), 1); }
  if (booster > 0.01) P.draw(sprites.booster, 0, 200 * (1 - booster) + jy, 0, booster * Math.max(0.2, Math.abs(c.T.flip)), booster);
  const wooly = c.A.id === 'alpaca' || curlLevel() > 0.05;
  const o = { fx, kids: G.kids, segs: wooly ? Math.round(G.segs * 1.8) : G.segs, hidden: drawHidden };
  if (G.busy === 'spinrear') return; c.draw(P, o);
  if (!front && !c.at.x) P.draw(sprites.chairRear, jx, jy, 0, Math.abs(c.T.flip), 1);
  fx.drawFoam(P); G.things.draw(P, 'worn');
  if (dim < 0.01 && !c.at.x) { if (veiled.mirror && mirrorShow < 0.02) handMirror(); L.frames.forEach((f, i) => { if (veiled.frames[i]) picture(f, i); }); }
  if (h.looseTop) { hp.draw(P, LOOSE0, LOOSE0 + h.looseTop, { shadow: [2.5, 3.5, 0.11], kids: 1, segs: 8, tone: [0.02, 0.10, 0.14, 1] }); hp.draw(P, LOOSE0, LOOSE0 + h.looseTop, { kids: Math.min(6, G.kids), segs: wooly ? 20 : 10, dark: [0.72, 0.62, 0.66], loose: true }); }
  G.things.draw(P, 'floor'); if (!G.mouse.home) G.mouse.draw(P, hp, G); fx.draw(P);
  drawCabinet();
  sceneView(); if (mirrorShow > 0.02) drawBigMirror(); G.hand.draw(P, sprites, G.time); G.things.draw(P, 'held');
  if (flash > 0) P.rect(L.x0 - 5, L.y0 - 5, L.x1 - L.x0 + 10, L.y1 - L.y0 + 10, 1, 1, 0.96, flash * flash * 0.7);
  if (card) { P.quad(card.tex, Math.cos(card.rot) * card.k * 66 / 300, Math.sin(card.rot) * card.k * 66 / 300, -Math.sin(card.rot) * card.k * 82 / 360, Math.cos(card.rot) * card.k * 82 / 360, card.x + (-33 * Math.cos(card.rot) + 41 * Math.sin(card.rot)) * card.k, card.y + (-33 * Math.sin(card.rot) - 41 * Math.cos(card.rot)) * card.k, 300, 360); P.draw(sprites['frame' + card.n], card.x, card.y, card.rot, card.k); }
  P.flush();
}
const idleHint = () => !G.busy && G.hair.changed > 2.5 && G.hair.changed > doneMark + 2.5 && (G.time % 9) < 1.1;
let curlC = 0, curlV = 0; function curlLevel() { if (++curlC % 20 === 0) { const h = G.hair; let s = 0, n = 0; for (let r = 0; r < h.count; r += 7) { s += Math.max(0, h.cu[r * N + 6] - 0.15); n++; } curlV = s / (n || 1); } return curlV; }
function drawHidden() { const q = G.hiding, c = G.cust; if (!q || !c || c.T.flip < 0) return; const [x, y] = c.toWorld(q.x, q.y); q.jiggle *= 0.95; G.P.draw(G.things.sprite('lost', q.id), x, y + 8, c.T.rot + Math.sin(G.time * 30) * q.jiggle * 0.25, 0.8); }

function drawWindow() {
  const { P, L } = G, w = L.win, d = G.dpr * L.s; P.flush();
  gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round((L.cx / L.s + w.x) * d), Math.round(cv.height - (L.cy / L.s + w.y + w.h) * d), Math.round(w.w * d), Math.round(w.h * d));
  const order = L.seats.map((s, i) => [s, i]).sort((a, b) => (b[0].back ? 1 : 0) - (a[0].back ? 1 : 0));
  for (const [s, i] of order) { const id = store.state.queue[i], q = G.waiters[id]; if (!q) continue; const tex = q.own || (q.wink > 0 && q.blink) || q.tex; if (!tex) continue; const k = s.k * 230 / 240, r = Math.sin(q.t * 1.3 + i) * 0.045, y = s.y + q.hop * s.k * 0.9 + 4, cs = Math.cos(r) * k, sn = Math.sin(r) * k; P.quad(tex, cs, sn, -sn, cs, s.x - 120 * cs + 232 * sn, y - 120 * sn - 232 * cs, 240, 240); }
  P.flush(); gl.disable(gl.SCISSOR_TEST); P.draw(windowFrame, 0, 0);
}

function drawCabinet() {
  const { P, L, dpr } = G, W = cv.width, H = cv.height, cab = L.cab, pad = L.side ? 0 : 0; P.setView(1, 0, 0, W, H);
  const x0 = cab.x * dpr, y0 = cab.y * dpr; P.quad(room.tex, 1, 0, 0, 1, x0, y0, W - x0, H - y0, x0 / W, y0 / H, 1, 1);
  pageView(); const ids = cellTools();
  L.cells.forEach((q, i) => {
    const id = ids[i]; if (id === 'mouse') return; const pop = clamp(trayPop * 2.2 - i * 0.09, 0, 1), e = G.tray === 'tools' && trayPop >= 1 ? 1 : outBack(pop), inHand = G.hand.id === id, cx = q.x + q.w / 2, cy = q.y + q.h * 0.5; let hop = 0, rr = 0;
    if (G.nudge && G.nudge.i === i && (G.nudge.press || G.tray === 'tools')) { hop = Math.abs(Math.sin(G.nudge.t * 9.4)) * 9 * G.nudge.t; rr = Math.sin(G.nudge.t * 19) * 0.12 * G.nudge.t; }
    if (e <= 0.02) return; const mixIn = inHand ? [0.35, 0.16, 0.1, 1] : null, alpha = inHand ? 0.16 : 1;
    shelfItem(P, id, cx, cy - hop, q, e, rr, alpha, mixIn);
  });
  sceneView(); if (G.mouse.home) G.mouse.draw(P, G.hp, G);
}
const LAY = { comb: [0.5, 1.2], scissors: [0.36, 1.16], potion: [0, 0.98], dryer: [0, 1], curler: [0.5, 1.2], sponge: [0, 0.98], shower: [0, 1], cans: [0, 1.02], pretty: [0, 1], bow: [0, 0.92], clip: [-0.3, 0.9], flower: [0, 0.8], star: [0, 0.76], butterfly: [0, 0.88], crown: [0, 1.02], cherry: [0, 0.8], feather: [0, 0.96] };
function boxOf(id) { if (id === 'scissors') return [-40, -84, 40, 88]; if (id.startsWith('can') && id !== 'cans') return [-24, -6, 26, 98]; if (A.TOOL_ART[id]) return A.TOOL_ART[id].box; return { bow: [-38, -24, 38, 36], clip: [-34, -14, 34, 14], flower: [-29, -29, 29, 29], star: [-28, -29, 28, 27], butterfly: [-38, -34, 38, 30], crown: [-76, -36, 76, 40], cherry: [-28, -34, 30, 30], feather: [-24, -60, 44, 30] }[id] || [-46, -72, 46, 48]; }
function shelfItem(P, id, x, y, q, e, rr, alpha, mixIn) {
  if (id === 'tools') { const k = Math.min(q.w, q.h) / 170 * e; for (const [n, dx, a] of [['comb', -34, -0.35], ['scissors', 30, 0.35]]) drawTool(P, n, x + dx * k, y - 8 * k, a, k * 0.92, 1, null, 0.24); return; }
  const [rot, big] = LAY[id] || [0, 0.94], b = boxOf(id), w = b[2] - b[0], h = b[3] - b[1], c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), k = Math.min(q.w * 0.84 / (w * c + h * s), q.h * 0.86 / (h * c + w * s)) * big * e;
  const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, a = rot + rr, dx = (mx * Math.cos(a) - my * Math.sin(a)) * k, dy = (mx * Math.sin(a) + my * Math.cos(a)) * k;
  if (!mixIn) drawTool(P, id, x - dx + 2, y - dy + 3.5, a, k, 0.28, [0.35, 0.12, 0.08, 1]); drawTool(P, id, x - dx, y - dy, a, k, alpha, mixIn);
}
/** Any tool or pretty thing at a point, whatever the view. */
export function drawTool(P, id, x, y, rot, k, alpha = 1, mixIn = null, open = 0.2, flipX = 1) {
  if (id === 'scissors') { P.draw(sprites.bladeR, x, y, rot + open, k, k, alpha, mixIn); P.draw(sprites.bladeL, x, y, rot - open, k, k, alpha, mixIn); P.draw(sprites.pivot, x, y, rot, k, k, alpha, mixIn); return; }
  const sp = sprites[id] || (A.PRETTY[id] && G.things.sprite('pretty', id, ((G.variant || 0) + 1) % 3)); if (sp) P.draw(sp, x, y, rot, k * flipX, k, alpha, mixIn);
}

function paintReflection() {
  reflect ??= new Target(gl, 256, 278); const { P, cust: c } = G, R = clamp(c.reach() * 0.8, 100, 190), s = 128 / R;
  reflect.begin(0.36, 0.62, 0.62, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  P.setView(s, 128 - c.T.x * s, 139 - (c.T.y + 6) * s, 256, 278, true); P.view[0] *= -1; P.view[2] *= -1; // a mirror swaps left and right
  c.draw(P, { fx: G.fx, kids: Math.min(5, G.kids), segs: 16 }); G.things.draw(P, 'worn'); P.flush();
  P.setView(1, 0, 0, 256, 278, true); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); P.quad(sprites.mask.tex, 1, 0, 0, 1, 0, 0, 256, 278); P.flush(); reflect.end(cv.width, cv.height);
}
function drawBigMirror() {
  const { P, L } = G, [mx, my] = mirrorSpot(), q = mirrorShow, x = mix(L.x1 + 90, mx, q), y = mix(L.y1 + 60, my, q), k = 1.62, a = mix(0.9, 0.16, q) + Math.sin(G.time * 2) * 0.02, c = Math.cos(a) * k, s = Math.sin(a) * k;
  P.draw(sprites.mirror, x, y, a, k); P.quad(reflect.tex, c, s, -s, c, x - 37 * c + 40 * s, y - 37 * s - 40 * c, 74, 80); P.draw(sprites.glare, x, y, a, k);
}

/* ------------------------------------------------------------------ for tests */
window.__test = {
  G, store, audio, step: (n = 1) => { for (let i = 0; i < n; i++) step(1 / 60); }, render, freeze: (v = true) => { G.frozen = v; }, invite, tada: () => run(tada()), scripts, photo: (w, h, bg, zoom) => photograph(gl, G.P, G.cust, w, h, { fx: G.fx, segs: G.cust.A.id === 'alpaca' ? 38 : 24, over: () => G.things.draw(G.P, 'worn') }, bg, zoom),
  seat: (who) => { scripts.length = 0; G.busy = null; seat(who); }, discover: () => run(discover()), setTray, cell: (i) => { const q = G.L.cells[i]; return [q.x + q.w / 2, q.y + q.h / 2]; }, toPage: (x, y) => [G.L.cx + x * G.L.s, G.L.cy + y * G.L.s], mouseHome, info: () => ({ busy: G.busy, who: G.cust?.A.id, scripts: scripts.length, loose: G.hair.looseTop, tray: G.tray, hand: G.hand.id, level: G.level, wall: store.wall.length }),
};

if (!gl) { document.getElementById('sorry').hidden = false; cv.hidden = true; document.getElementById('mute').hidden = true; }
else {
  // the sign wants its own letters, but nobody waits long for them
  const letters = document.fonts?.load ? document.fonts.load('40px Chango').catch(() => {}) : null; let late = false;
  Promise.race([letters, new Promise((r) => setTimeout(r, 500, 'late'))]).then((r) => { late = r === 'late'; start(); if (late) letters.then(() => paintRoom()); });
}
