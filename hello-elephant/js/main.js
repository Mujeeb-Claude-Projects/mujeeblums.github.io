// Sets the stage, runs the clock, turns fingers into touches.
import * as THREE from 'three';
import { shared, makeNoise, Shadow } from './light.js';
import { Elephant } from './elephant.js';
import { World, groundY } from './world.js';
import { Brain } from './brain.js';
import { Acts } from './acts.js';
import { Toys } from './toys.js';
import { Sound } from './sound.js';
import { Director } from './director.js';
import { GrownUp } from './grownup.js';
import { Spring } from './spring.js';

const Q = new URLSearchParams(location.search), canvas = document.getElementById('c'), bar = document.querySelector('#load i'), load = document.getElementById('load');
const fail = () => { load.hidden = true; load.classList.add('off'); document.getElementById('sorry').hidden = false; };

// rays of the little sun
{ const g = document.getElementById('rays'); let s = ''; for (let i = 0; i < 11; i++) s += `<path d="M55.5 27 Q60 ${i % 2 ? 6 : 12} 64.5 27 Q60 30 55.5 27Z" transform="rotate(${i * 32.73} 60 60)"/>`; g.innerHTML = s; }

let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { fail(); throw new Error('no WebGL'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true;

// download with honest progress
const parts = { 'data/elephant.json': 1.48e6, 'data/props.json': 0.35e6 }, got = {}, total = Object.values(parts).reduce((a, b) => a + b);
async function grab(u) {
  const r = await fetch(u); if (!r.ok) throw new Error(u); if (!r.body) return r.json(); const rd = r.body.getReader(), cs = []; let n = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; cs.push(value); n += value.length; got[u] = Math.min(n, parts[u]); bar.style.width = 6 + 90 * Object.values(got).reduce((a, b) => a + b, 0) / total + '%'; }
  return JSON.parse(await new Blob(cs).text());
}
const sound = new Sound(); const soundReady = sound.load().catch(() => { });
let data, props; try { [data, props] = await Promise.all(Object.keys(parts).map(grab)); } catch (e) { load.classList.add('off'); const s = document.getElementById('sorry'); s.textContent = 'The elephant could not be loaded. Please check the connection and open the page again.'; s.hidden = false; throw e; }

makeNoise();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 120), shadow = new Shadow(), view = { w: 1, h: 1, vis: 3, half: 1, cy: 1.2, D: 9, pull: new Spring(0, 0.085, 1) };
const E = new Elephant(data); scene.add(E.group); shadow.add(E.H.mesh, E.H.depth); shadow.add(E.B.mesh, E.B.depth);
const W = new World(scene, shadow, props), B = new Brain(E, cam), T = new Toys(scene, shadow, props, view, cam);
sound.clock = () => D.t;

// ---------------------------------------------------------------- frame and camera
let quality = +(Q.get('q') || 0), pr = 1;
function size() {
  const w = view.w = innerWidth, h = view.h = innerHeight, a = w / h; pr = Math.min(devicePixelRatio || 1, [2, 1.5, 1.15, 0.85][quality]);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = a;
  const near = Math.max(1.92 / a, a < 0.8 ? 3.45 : 3.3); view.base = Math.max(2.62 / a, near);   // on a phone held upright, both ears fit from side to side
  view.far = Math.max(view.base * 1.28, near * 1.42, 5.7);   // and this is how far back it steps for Mama
  view.low = a < 0.8 ? 0.205 : 0.155; frame(); W.leafSet(view.base * a / 2 * 0.70, Math.max(3.05, view.front + 0.73)); W.aspect.value = a; cam.updateProjectionMatrix(); aim(0);
  const s = document.getElementById('sun').getBoundingClientRect(); W.sunAt.value.set((s.left + s.width / 2) / w, 1 - (s.top + s.height / 2) / h);
}
// view.pull (0..1) steps the camera back, very slowly, to make room for Mama
function frame() { view.vis = view.base + (view.far - view.base) * view.pull.x; view.D = view.vis / 2 / Math.tan(13 * Math.PI / 180); view.half = view.vis * view.w / view.h / 2; view.cy = view.vis * (0.5 - view.low);
  const eye = view.cy + 0.55; view.front = view.D * (1 - eye / (eye - view.cy + view.vis / 2)); }   // front = how near the glass the ground can still be seen
const par = new THREE.Vector2(), parT = new THREE.Vector2();   // the camera drifts a hair with the finger: depth without dizziness
const still = matchMedia('(prefers-reduced-motion: reduce)');
function aim(dt) {
  if (still.matches) parT.set(0, 0);
  if (Math.abs(view.pull.t - view.pull.x) > 1e-4) { view.pull.step(dt); frame(); }
  par.lerp(parT, 1 - Math.exp(-dt * 2)); cam.position.set(par.x * 0.16, view.cy + 0.55 + par.y * 0.08, view.D); cam.lookAt(0, view.cy, 0);
  const st = window.__test?.still; if (st) { cam.position.set(...st.from); cam.lookAt(...st.at); }   // for the paper book's pictures
  cam.updateMatrixWorld(); shared.uCam.value.copy(cam.position);
  // where the far meadow meets the sky, for the gradient
  const v = tmp.set(0, -0.2, -14).project(cam); W.horizon.value = (v.y + 1) / 2;
}
const tmp = new THREE.Vector3();

// Mama is the same sculpt grown up: bigger, a smaller head for her size, a deeper blue
let mama = null;
function makeMama() {
  if (!mama) { const m = new Elephant(data); m.K = 2.6; m.headK = 0.80; m.group.scale.setScalar(m.K); m.group.visible = false; for (const o of [m.H, m.B]) o.uniforms.uTint.value.setRGB(0.50, 0.53, 0.66); scene.add(m.group); shadow.add(m.H.mesh, m.H.depth); shadow.add(m.B.mesh, m.B.depth); const MB = new Brain(m, cam); mama = { mama: m, MB }; D.mama = m; }
  return mama;
}
const D = new Director({ E, B, W, T, S: sound, cam, view, makeMama });

// ---------------------------------------------------------------- fingers
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const rayAt = (x, y) => { ndc.set(x / view.w * 2 - 1, 1 - y / view.h * 2); ray.setFromCamera(ndc, cam); return ray.ray.clone(); };
function groundHit(r) { if (r.direction.y > -0.01) return null; let t = -r.origin.y / r.direction.y; for (let i = 0; i < 5; i++) t = (groundY(r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t) - r.origin.y) / r.direction.y; const p = r.at(t, new THREE.Vector3()); return t > 0 && p.z > -6.2 ? p : null; }
const here = () => E.group.visible && D.phase !== 'leaving' && D.phase !== 'gone';
// remember where a finger settled: small tremors do not count as moving, and the rim of the glass is where phones are held
const rests = (f, x, y) => { f.px = x; f.py = y; f.woke = B.t; f.edge = Math.min(x, y, view.w - x, view.h - y) < 26; };
// the tail is thin and a small finger is not: near enough counts
function tailNear(x, y) { const p = E.at('B', 'tail5', 0.80, 0.30, -1.0, new THREE.Vector3()), v = p.clone().project(cam); return Math.hypot((v.x + 1) / 2 * view.w - x, (1 - v.y) / 2 * view.h - y) < 36 ? { part: 'tail', side: 1, id: 11, t: p.distanceTo(cam.position), point: p, mesh: null, normal: new THREE.Vector3(0, 0, 1), rest: new THREE.Vector3(0.80, 0.30, -1.0) } : null; }
function down(x, y, id) {
  sound.wake(); const r = rayAt(x, y); parT.set(ndc.x, ndc.y);
  if (D.touch(x, y, r, id)) { if (here()) rests(B.down(id, r, null), x, y); return; }
  let hit = here() ? E.pick(r) || tailNear(x, y) : null; const m = D.mama, mh = m?.group.visible && (D.phase === 'bye' || D.phase === 'leaving') ? m.pick(r) : null, hers = mh && (!hit || mh.t < hit.t); if (hers) hit = null;
  if (here()) rests(B.down(id, r, hit), x, y); if (hers) { D.onMama(mh); return; }
  if (!hit) { const g = groundHit(r); if (g) D.onGround(g); else D.onSky(r); }
}
function move(x, y, id) { const f = B.fingers.get(id); if (!f) return;
  if (Math.hypot(x - f.px, y - f.py) > 12) rests(f, x, y); else if (B.t - f.woke > 1.5) return;
  const r = rayAt(x, y); parT.set(ndc.x, ndc.y); D.lastTouch = D.t; if (T.drops.length && T.popDrop(x, y)) sound.fx('drip', { v: 0.4 }); B.move(id, r, E.pick(r)); if (!f.hit && f.moved > 0.5) { const g = groundHit(r); if (g) { f.moved = 0; D.onGround(g); } else f.moved = 0; } }
canvas.addEventListener('pointerdown', e => { e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { } if (B.fingers.size < 6) down(e.clientX, e.clientY, e.pointerId); });
canvas.addEventListener('pointermove', e => { if (B.fingers.has(e.pointerId)) (moves || (moves = new Map())).set(e.pointerId, [e.clientX, e.clientY]); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => { B.up(e.pointerId); if (!B.fingers.size) parT.set(0, 0); });
for (const n of ['contextmenu', 'selectstart', 'dblclick', 'gesturestart']) addEventListener(n, e => e.preventDefault()); addEventListener('touchmove', e => { if (e.target === canvas) e.preventDefault(); }, { passive: false });
let moves = null;

const G = new GrownUp({ sound, onAgain: () => D.start(true), onSun: () => { sound.wake(); W.sunPulse.value = 1; sound.fx('sunny', { v: 0.5 }); if (D.phase !== 'gone' && !sound.talking && D.phase === 'play') D.quiet = D.t + sound.say('sun1') + 1; } });

// ---------------------------------------------------------------- the clock
function step(dt) {
  if (moves) { for (const [id, [x, y]] of moves) move(x, y, id); moves = null; }
  shared.uTime.value += dt; aim(dt); D.update(dt); if (E.group.visible) B.update(dt); W.update(dt); T.update(dt, E, B);
  G.showHint(D.phase === 'peek' || D.phase === 'gone');
}
function draw() { if (E.group.visible) E.occluders(shared.uOcc.value); shadow.render(renderer); renderer.render(scene, cam); }
let last = 0, slow = 0, seen = 0, prev = 0;
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden || window.__test.frozen || G.isOpen) { last = now; return; }
  const raw = (now - last) / 1000 || 0.016; last = now; step(Math.min(0.05, raw)); draw();
  // if frames run long for a while, draw fewer pixels
  if (++seen > 40 && raw < 0.5) { slow = slow * 0.95 + raw * 0.05; if (slow > 0.0235 && quality < 3) { quality++; slow = 0.014; seen = 0; if (quality === 2) W.grassMesh.count = Math.round(W.grassMesh.count * 0.55); size(); } }
}
// screen lock, app switch: everything stops where it is, and no finger stays stuck on the glass
const letGo = () => { for (const id of [...B.fingers.keys()]) B.up(id); moves = null; parT.set(0, 0); };
document.addEventListener('visibilitychange', () => { sound.pause(document.hidden); if (document.hidden) letGo(); }); addEventListener('blur', letGo); addEventListener('resize', size);
canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());

window.__test = {
  frozen: !!Q.get('freeze'), E, W, B, T, D, G, S: sound, Acts, THREE, view, cam, scene, renderer, shadow, down, move, up: id => B.up(id), step, draw, size,
  // run the clock forward without drawing; awaits let the programme's promises settle
  async run(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { step(1 / 60); await 0; await 0; await 0; await 0; } draw(); },
  async runq(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { step(1 / 60); await 0; await 0; await 0; await 0; } },
  screen(v) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * view.w, (1 - p.y) / 2 * view.h]; },
};
size(); D.start(!!Q.get('fresh')); await 0; for (let i = 0; i < 30; i++) step(1 / 60); draw();
// rehearse the touch test until the browser has made it fast, so the very first finger is answered at once
{ ray.setFromCamera(ndc.set(0, 0), cam); const t0 = performance.now(); for (let b = t0, n = 0; b - t0 < 450;) { E.pick(ray.ray); const c = performance.now(); if (c - b < 2 && ++n > 3) break; b = c; } }
bar.style.width = '100%'; load.classList.add('off'); canvas.classList.add('on');
if (!window.__test.frozen) requestAnimationFrame(loop); setTimeout(() => load.remove(), 600);
