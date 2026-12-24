/* The braced frame in three dimensions, drawn in the colours of a diazo print. Red pulls, violet pushes, pale carries nothing. */
import * as THREE from 'three';
import { B, BRACES, braceForces, LEVELS } from './model.js';
const k = .01, S = B.half * k, st = B.storey * k, z = n => st * (n - 1);
export class Frame3D {
  constructor(host, o = {}) {
    this.host = host; this.yaw = o.yaw ?? .62; this.pitch = o.pitch ?? .16; this.a = 0; this.r = 1; this.labels = []; this.dirty = true;
    this.shear = LEVELS.filter(l => l.pos === 2).map(l => l.W * 4 * B.cos);         // tier shears at mid height, kips
    this.maxF = this.shear[0] * Math.SQRT2 / (4 * B.cos);
    try { this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { this.fail = true; host.textContent = 'This browser can’t draw the 3D frame. The plan beside it has all eight numbers.'; return; }
    this.gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); host.append(this.gl.domElement); this.gl.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
    const sc = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(27, 1, .1, 60);
    sc.add(new THREE.HemisphereLight(0xffffff, 0xb7b8dc, 2.1)); const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-3, 5, 4); sc.add(sun);
    const seg = (pts, color, op) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op })); sc.add(m); return m; };
    const ring = (p, y, s = S) => p.push(-s, y, -s, s, y, -s, s, y, -s, s, y, s, s, y, s, -s, y, s, -s, y, s, -s, y, -s);
    const fine = [], bold = []; for (let n = 10; n <= 52; n++) ring((n - 10) % 8 === 0 && n <= 50 ? bold : fine, z(n)); ring(bold, z(53));
    for (const [x, y] of [[-S, -S], [S, -S], [S, S], [-S, S]]) bold.push(x, z(10), y, x, z(53), y);
    seg(fine, 0x6e6cba, .28); seg(bold, 0x3b3999, .8);
    // ground: city grid, compass circle, the market hall in the corner
    const gr = []; for (let i = -4; i <= 4; i++) { const q = i * .62; const e = Math.sqrt(Math.max(0, 2.5 * 2.5 - q * q)); gr.push(-e, 0, q, e, 0, q, q, 0, -e, q, 0, e); } seg(gr, 0x6e6cba, .22);
    const ci = []; for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * Math.PI, b = (i + 1) / 96 * 2 * Math.PI; ci.push(2.5 * Math.cos(a), 0, 2.5 * Math.sin(a), 2.5 * Math.cos(b), 0, 2.5 * Math.sin(b)); } seg(ci, 0x3b3999, .5);
    const hx0 = -1.62, hx1 = -.46, hz0 = .52, hz1 = 1.7, e = .34, rf = .62, xm = (hx0 + hx1) / 2, hl = [];
    const L = (...p) => hl.push(...p); for (const q of [hz0, hz1]) { L(hx0, 0, q, hx0, e, q, hx0, e, q, xm, rf, q, xm, rf, q, hx1, e, q, hx1, e, q, hx1, 0, q, hx0, 0, q, hx1, 0, q, hx0, e, q, hx1, e, q); } for (const [x, y] of [[hx0, 0], [hx1, 0], [hx0, e], [hx1, e], [xm, rf]]) L(x, y, hz0, x, y, hz1); for (let i = 1; i < 6; i++) { const q = hz0 + (hz1 - hz0) * i / 6; L(hx0, e, q, xm, rf, q, xm, rf, q, hx1, e, q); } seg(hl, 0x3b3999, .75);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8482c4 });
    const col = (x, y, w, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, z1 - z0, w), mat); m.position.set(x, (z0 + z1) / 2, y); sc.add(m); };
    for (const [x, y] of [[-S, 0], [S, 0], [0, -S], [0, S]]) { col(x, y, .20, 0, z(10)); col(x, y, .055, z(10), z(50)); }
    { const m = new THREE.Mesh(new THREE.BoxGeometry(.6, z(10), .6), new THREE.MeshLambertMaterial({ color: 0xc6c7e2 })); m.position.y = z(10) / 2; sc.add(m); }
    // forty braces
    const cg = new THREE.CylinderGeometry(1, 1, 1, 10, 1); this.im = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: 0xffffff }), 40); this.im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120), 3); sc.add(this.im);
    this.br = []; for (let t = 0; t < 5; t++) BRACES.forEach(b => { const p = new THREE.Vector3(b.from[0] * S, z(10 + 8 * t), -b.from[1] * S), q = new THREE.Vector3(b.to[0] * S, z(18 + 8 * t), -b.to[1] * S), d = q.clone().sub(p); this.br.push({ mid: p.clone().add(q).multiplyScalar(.5), len: d.length(), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), n: new THREE.Vector3(b.from[0], 0, -b.from[1]), tier: t }); });
    // the wind: three flat arrows and some streaks
    this.wind = new THREE.Group(); const am = new THREE.MeshLambertMaterial({ color: 0x2b2e4a }), cy1 = new THREE.CylinderGeometry(.045, .045, .72, 10), cn = new THREE.ConeGeometry(.15, .36, 16);
    for (const [y, l] of [[1.9, .85], [3.6, 1.05], [5.3, 1.25]]) { const q = new THREE.Group(), m1 = new THREE.Mesh(cy1, am), m2 = new THREE.Mesh(cn, am); m1.rotation.z = m2.rotation.z = -Math.PI / 2; m2.position.x = .52; q.add(m1, m2); q.position.set(-2.15, y, 0); q.scale.setScalar(l); this.wind.add(q); }
    const sp = []; this.streaks = Array.from({ length: 26 }, (_, i) => ({ x: Math.random() * 6 - 3, y: .5 + (i / 26) * 6.2, z: (i % 2 ? 1 : -1) * (1.0 + Math.random() * 1.1), v: .8 + Math.random() * .8 })); this.streaks.forEach(() => sp.push(0, 0, 0, 0, 0, 0)); this.sg = new THREE.BufferGeometry(); this.sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const sl = new THREE.LineSegments(this.sg, new THREE.LineBasicMaterial({ color: 0x3b3999, transparent: true, opacity: .35 })); sl.frustumCulled = false; this.wind.add(sl); sc.add(this.wind);
    // turning the frame with a finger
    const el = this.gl.domElement; let px = 0, on = false; el.addEventListener('pointerdown', e => { on = true; px = e.clientX; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; }); el.addEventListener('pointermove', e => { if (on) { this.yaw -= (e.clientX - px) * .008; px = e.clientX; this.dirty = true; } }); const up = () => { on = false; el.style.cursor = 'grab'; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size(); this.set(0); this.last = 0; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.loop = this.loop.bind(this); this.alive = true; requestAnimationFrame(this.loop);
  }
  size() { const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.w = w; this.h = h; this.dirty = true; }
  /** a: direction the wind blows towards, degrees from east; r: force relative to face-on */
  set(a, r = 1) {
    this.a = a; this.r = r; if (this.fail) return; const M = new THREE.Matrix4(), c = new THREE.Color(), v = new THREE.Vector3(), red = new THREE.Color(0xc5452b), vio = new THREE.Color(0x35339b), pale = new THREE.Color(0xd9daee);
    this.F = this.shear.map(V => braceForces(V, a, r));
    this.br.forEach((b, i) => { const f = this.F[b.tier][i % 8], m = Math.min(1, Math.abs(f) / this.maxF), rad = .012 + .062 * m; v.set(rad, b.len, rad); M.compose(b.mid, b.quat, v); this.im.setMatrixAt(i, M); c.copy(pale).lerp(f > 0 ? red : vio, Math.min(1, m * 1.9)); this.im.setColorAt(i, c); });
    this.im.instanceMatrix.needsUpdate = true; this.im.instanceColor.needsUpdate = true; this.wind.rotation.y = a * Math.PI / 180; this.dirty = true;
  }
  loop(now) {
    if (!this.alive) return; requestAnimationFrame(this.loop); if (document.hidden || now - this.last < 30) return; const dt = Math.min(.06, (now - this.last) / 1000); this.last = now;
    if (this.calm && !this.dirty) return; this.dirty = false;
    const p = this.sg.attributes.position.array; this.streaks.forEach((s, i) => { s.x += dt * s.v * 2.4; if (s.x > 3) s.x = -3; const l = .34 * s.v; p.set([s.x, s.y, s.z, s.x + l, s.y, s.z], i * 6); }); this.sg.attributes.position.needsUpdate = true;
    const tall = this.w < this.h * 1.05, R = tall ? 17.6 * Math.max(1, .60 * this.h / this.w) : 16.6; const cy = tall ? 3.3 : 3.42; this.cam.position.set(R * Math.sin(this.yaw) * Math.cos(this.pitch) * -1, cy + R * Math.sin(this.pitch), R * Math.cos(this.yaw) * Math.cos(this.pitch)); this.cam.lookAt(0, cy, 0); this.gl.render(this.scene, this.cam); this.after?.();
  }
  /** Screen position of the middle of brace i of a tier, and whether its face is turned to us. */
  place(tier, i) { const b = this.br[tier * 8 + i], v = b.mid.clone().project(this.cam); const to = this.cam.position.clone().setY(0).normalize(); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, front: b.n.dot(to) > .22 }; }
  kill() { this.alive = false; this.ro?.disconnect(); if (this.gl) { this.gl.dispose(); this.gl.forceContextLoss?.(); this.gl.domElement.remove(); } }
}
