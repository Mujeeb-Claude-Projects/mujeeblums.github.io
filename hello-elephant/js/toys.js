// Things that come to visit: banana, bucket, ball, butterflies, leaves for a hat, a bird who brings and carries.
// Each toy knows how to move and whether a finger is on it. When they come and go is the director's business.
import * as THREE from 'three';
import { shared, GLSL } from './light.js';
import { clay, clayDepth, propGeometry, paint, hex, mix3 } from './clay.js';
import { Spring, Spring3, clamp, mix, smooth, wander } from './spring.js';
import { groundY } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

export class Toys {
  constructor(scene, shadow, props, view, cam) {
    Object.assign(this, { scene, shadow, view, cam }); this.g = {}; for (const k of ['banana', 'bird', 'wing', 'bwing', 'leaf', 'daisy', 'poppy', 'pink']) this.g[k] = propGeometry(props[k]);
    this.t = 0; this.make();
  }
  get top() { return this.view.cy + this.view.vis / 2; }
  leavesHome() { const top = this.top, wide = this.view.half > 1.35; this.drift.forEach((d, i) => d.home.set(wide ? [-1.38, 1.30, -1.62][i] : [-0.56, 0.52, -0.08][i] * Math.min(1.25, this.view.half), wide ? top - [0.75, 0.95, 1.35][i] : top - [1.02, 0.78, 0.62][i], wide ? 0.6 : [1.0, 0.8, 0.5][i])); }
  mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; this.scene.add(m); if (cast) this.shadow.add(m, this.dm || (this.dm = clayDepth())); return m; }
  make() {
    // ---- banana
    this.banana = { m: this.mesh(this.g.banana, clay({ bump: 0.2, scale: 1.5, gloss: 0.18 })), p: V(0.74, 0, 1.25), y: 0, vy: 0, state: 'off', r: 0.3 }; this.banana.m.scale.setScalar(0.95);
    // ---- bucket: a tin pail, turned on a lathe, with a wire handle and water in it
    const prof = [[0, 0], [0.19, 0], [0.205, 0.012], [0.2275, 0.139], [0.2282, 0.143], [0.2425, 0.222], [0.2432, 0.226], [0.262, 0.34], [0.278, 0.352], [0.280, 0.368], [0.264, 0.374], [0.250, 0.362], [0.222, 0.18], [0.190, 0.03], [0, 0.03]].map(p => new THREE.Vector2(...p));
    const lathe = paint(new THREE.LatheGeometry(prof, 40), (x, y, z, nx) => { const r = Math.hypot(x, z), out = nx * x >= 0; return [...(out && y > 0.141 && y < 0.224 ? hex('#fff0d8') : hex('#e8553d')), out ? 0.7 + 0.3 * smooth(0, 0.1, y) : 0.35 + 0.65 * smooth(0.1, 0.36, y)]; });
    const b = this.bucket = { m: this.mesh(lathe, clay({ bump: 0.12, scale: 1, gloss: 0.35, side: THREE.DoubleSide })), p: V(0.66, 0, 1.42), s: new Spring(0, 2.2, 0.35), tilt: new Spring(0, 2.4, 0.25), level: new Spring(1, 1.4, 0.9), state: 'off', r: 0.34 };
    b.handle = this.mesh(paint(new THREE.TorusGeometry(0.265, 0.013, 8, 32, Math.PI), () => [0.75, 0.72, 0.70, 1]), clay({ bump: 0, gloss: 0.5 }));
    b.water = this.mesh(new THREE.CircleGeometry(0.245, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: 'varying vec3 vP; varying vec2 q; void main(){ q = position.xz; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
      fragmentShader: GLSL + 'varying vec3 vP; varying vec2 q; void main(){ float r=length(q); float w=sin(r*70.-uTime*5.)*.5+.5; vec3 c=mix(vec3(.18,.55,.72),vec3(.62,.88,.93),.35+.3*w+q.y*1.2); float s=smoothstep(.93,1.,sin(q.x*30.+uTime*1.3)*sin(q.y*34.-uTime)); gl_FragColor=vec4(mix(c,vec3(1.),s*.7)*mix(.75,1.,smoothstep(.245,.2,r)),1.); }' }), false);
    // ---- ball: six soft panels
    const cols = ['#e8553d', '#fff1dc', '#f7b733', '#fff1dc', '#2f9aa0', '#fff1dc'].map(hex);
    const bg = paint(new THREE.SphereGeometry(0.27, 48, 32), (x, y, z) => { const a = (Math.atan2(z, x) / 6.28319 + 1) % 1 * 6, i = Math.floor(a) % 6, f = a - Math.floor(a), cap = Math.abs(y) > 0.248; const c = cap ? hex('#e8553d') : cols[i]; const seam = Math.min(f, 1 - f) * Math.hypot(x, z); return [...c, seam < 0.006 && !cap ? 0.6 : 1]; });
    this.ball = { m: this.mesh(bg, clay({ bump: 0.14, scale: 1.2, gloss: 0.22 })), p: V(3, 0.27, 1.3), from: V(), to: V(), u: 1, dur: 1, hop: 0, state: 'off', r: 0.36, sq: new Spring(0, 5, 0.25), q: new THREE.Quaternion() };
    // ---- butterflies
    this.fly = [0, 1, 2].map(i => {
      const g = new THREE.Group(), tint = [[1, 1, 1], [0.78, 1.0, 1.9], [1.05, 1.25, 0.6]][i], geo = this.g.bwing.clone(); if (i) { const c = geo.attributes.aCol.clone(); for (let k = 0; k < c.count; k++) { const a = [c.getX(k), c.getY(k), c.getZ(k)], n = i === 1 ? [a[2] * 1.1, a[1] * 1.05, a[0]] : [a[0] * 1.0, a[1] * 1.25, a[2] * 0.8]; c.setXYZ(k, Math.min(1, n[0]), Math.min(1, n[1]), Math.min(1, n[2])); } geo.setAttribute('aCol', c); }
      const mat = clay({ bump: 0, gloss: 0.05, sss: 0.4, side: THREE.DoubleSide }), body = new THREE.Mesh(paint(new THREE.CapsuleGeometry(0.014, 0.12, 6, 10).rotateZ(Math.PI / 2), () => [...hex('#3f2c45'), 1]), clay({ bump: 0 }));
      const w = [1, -1].map(s => { const m = new THREE.Mesh(geo, mat); m.scale.z = s; const h = new THREE.Group(); h.add(m); g.add(h); return h; });
      const ant = [1, -1].map(s => { const c = new THREE.CatmullRomCurve3([V(0.065, 0.005, 0), V(0.10, 0.045, 0.012 * s), V(0.135, 0.06, 0.035 * s)]); const m = new THREE.Mesh(paint(new THREE.TubeGeometry(c, 8, 0.0035, 5), () => [...hex('#3f2c45'), 1]), body.material); g.add(m); return m; });
      g.add(body); g.visible = false; this.scene.add(g); return { g, w, p: V(2, 2, 1), v: V(), goal: V(0, 2, 1), mode: 'off', ph: i * 2.1, size: [1, 0.72, 0.62][i], r: 0.24, head: 0, i, next: 0 };
    });
    // ---- bird
    { const g = new THREE.Group(), body = new THREE.Mesh(this.g.bird, clay({ bump: 0.3, scale: 1.6, gloss: 0.03 })), w = [1, -1].map(s => { const m = new THREE.Mesh(this.g.wing, clay({ bump: 0.2, scale: 1.4, side: THREE.DoubleSide })); m.scale.z = s; const h = new THREE.Group(); h.position.set(0.01, 0.05, 0.085 * s); h.add(m); g.add(h); return h; }); g.add(body); g.visible = false; this.scene.add(g); this.bird = { g, w, u: 1, dur: 5, path: null, r: 0.3, carry: null }; }
    // ---- leaves for the hat
    const lm = clay({ bump: 0.3, scale: 1.2, sss: 0.3, side: THREE.DoubleSide });
    this.hat = Array.from({ length: 9 }, (_, i) => ({ m: this.mesh(i === 8 ? this.g.poppy : i === 7 ? this.g.daisy : this.g.leaf, i > 6 ? clay({ bump: 0.18, scale: 2, sss: 0.25 }) : lm), on: false, k: 0, from: V() })); this.hatOn = 0;
    this.drift = [0, 1, 2].map(i => ({ m: this.mesh(this.g.leaf, lm), p: V(), state: 'off', ph: i * 2.2, r: 0.26, home: V() })); this.leavesHome();
    // ---- loose bits: drops, petals, dust
    const N = 130; this.pm = new THREE.InstancedMesh(paint(new THREE.IcosahedronGeometry(1, 2), () => [1, 1, 1, 1]), clay({ bump: 0, gloss: 0.5, sss: 0.4, shaded: false, lift: 0.15 }), N); this.pm.frustumCulled = false; this.pm.setColorAt(0, new THREE.Color(1, 1, 1)); this.scene.add(this.pm);
    this.pp = Array.from({ length: N }, () => ({ on: false, p: V(), v: V(), s: 0, life: 0, max: 1, g: 0, drag: 0 })); this.pi = 0;
    // ---- rainbow
    this.rain = { a: new Spring(0, 0.35, 1), m: new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 q; uniform float uA; void main(){ float r=length(q); float t=clamp((r-.70)/.26,0.,1.); vec3 c=mix(vec3(.62,.50,.86),vec3(.36,.68,.92),smoothstep(.0,.22,t)); c=mix(c,vec3(.45,.82,.52),smoothstep(.22,.42,t)); c=mix(c,vec3(1.,.87,.38),smoothstep(.42,.62,t)); c=mix(c,vec3(1.,.62,.30),smoothstep(.62,.80,t)); c=mix(c,vec3(.96,.40,.36),smoothstep(.80,1.,t)); float e=smoothstep(.68,.74,r)*smoothstep(.98,.92,r)*smoothstep(-.02,.22,q.y); gl_FragColor=vec4(c, e*uA*.80); }' })) }; this.rain.m.visible = false; this.rain.m.renderOrder = -50; this.scene.add(this.rain.m);
    // ---- drops on the glass
    const G = 30; this.dm2 = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uAsp: { value: 1 }, uTime: shared.uTime },
      vertexShader: 'varying vec2 q; varying float k; uniform float uAsp; void main(){ q=position.xy; vec4 c=instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); k=instanceMatrix[1][1]; gl_Position=vec4(c.x+position.x*s/uAsp, c.y+position.y*s*1.12, 0., 1.); }',
      fragmentShader: 'varying vec2 q; varying float k; void main(){ vec2 p=q; p.x*=1.+.18*p.y; float r=length(p); float a=smoothstep(1.,.93,r); if(a<.01) discard; vec3 n=vec3(p,sqrt(max(0.,1.-r*r))); vec3 up=vec3(.62,.80,.60), dn=vec3(.86,.96,.98); vec3 c=mix(dn,up,smoothstep(-.6,.7,p.y)); c=mix(c,c*vec3(.50,.64,.74),smoothstep(.66,1.,r)*.70); c+=vec3(.35)*smoothstep(.25,.95,-p.y)*smoothstep(1.,.7,r); float h=smoothstep(.30,.20,length((p-vec2(-.34,.42))*vec2(1.,1.4))); c=mix(c,vec3(1.),h*.95); gl_FragColor=vec4(c, a*mix(.26,.80,smoothstep(.40,1.,r)+h)); }' }), G); this.dm2.frustumCulled = false; this.dm2.renderOrder = 100; this.dm2.count = 0; this.scene.add(this.dm2);
    this.drops = [];
  }

  // ---------------------------------------------------------------- loose bits
  puff(p, { n = 10, col = '#ffffff', speed = 1, up = 1, size = 0.02, g = 3, life = 0.9, spread = 1, dir = null } = {}) {
    const c = new THREE.Color(), cs = Array.isArray(col) ? col : [col];
    for (let i = 0; i < n; i++) { const q = this.pp[this.pi = (this.pi + 1) % this.pp.length], a = Math.random() * 6.283; q.on = true; q.p.copy(p); q.v.set(Math.cos(a) * spread, up * (0.5 + Math.random()), Math.sin(a) * spread).multiplyScalar(speed * (0.5 + Math.random() * 0.7)); if (dir) q.v.add(dir); q.s = size * (0.6 + Math.random() * 0.9); q.max = q.life = life * (0.7 + Math.random() * 0.6); q.g = g; const h = hex(cs[i % cs.length]); this.pm.setColorAt(this.pi, c.setRGB(...h)); }
    this.pm.instanceColor.needsUpdate = true;
  }
  splash(n = 14) { for (let i = 0; i < n; i++) if (this.drops.length < 30) this.drops.push({ x: (Math.random() * 2 - 1) * 0.92, y: (Math.random() * 1.8 - 0.8), s: 0, to: mix(0.030, 0.085, Math.random() ** 2), d: Math.random() * 0.9, v: 0, die: false }); }
  wipe(x0, x1) { for (const d of this.drops) if (d.x >= Math.min(x0, x1) && d.x <= Math.max(x0, x1)) d.die = true; }

  // ---------------------------------------------------------------- is a finger on something? (sx, sy in pixels)
  at(p, r, sx, sy) { const v = V().copy(p).project(this.cam), px = (v.x + 1) / 2 * this.view.w, py = (1 - v.y) / 2 * this.view.h, k = this.view.h / this.view.vis * (this.view.D / Math.max(1, this.cam.position.z - p.z)); return Math.hypot(px - sx, py - sy) < Math.max(34, r * k); }
  hit(sx, sy) {
    if (this.banana.state === 'wait' && this.at(this.banana.m.position, 0.32, sx, sy)) return 'banana';
    for (const d of this.drift) if (d.state === 'wait' && this.at(d.c || d.p, d.r, sx, sy)) return d;
    if (this.bucket.state === 'wait' && this.at(V().copy(this.bucket.m.position).setY(this.bucket.m.position.y + 0.18), 0.34, sx, sy)) return 'bucket';
    if (this.ball.state !== 'off' && this.at(this.ball.p, 0.34, sx, sy)) return 'ball';
    for (const f of this.fly) if (f.mode !== 'off' && this.at(f.p, f.r * f.size, sx, sy)) return f;
    if (this.bird.path && this.at(this.bird.g.position, 0.28, sx, sy)) return 'bird';
    return null;
  }

  // ---------------------------------------------------------------- comings and goings
  birdFly(from, to, dur, { arc = 0.3, carry = null, drop = 0.5, onDrop } = {}) { Object.assign(this.bird, { path: [from, to], u: 0, dur, arc, carry, drop, onDrop }); this.bird.g.visible = true; }
  rollBall(to, dur = 1.0, hop = 0.12) { const b = this.ball; b.from.copy(b.p); b.to.copy(to); b.u = 0; b.dur = dur; b.hop = hop; b.m.visible = true; return b; }

  update(dt, E, B) {
    const t = this.t += dt, v = this.vv || (this.vv = V());
    // banana: falls, bounces, waits; or is held by the trunk
    { const b = this.banana, m = b.m; m.visible = b.state !== 'off';
      if (b.state === 'fall') { b.vy -= 7 * dt; b.y += b.vy * dt; if (b.y < 0) { b.y = 0; if (Math.abs(b.vy) < 0.7) { b.state = 'wait'; b.t0 = t; } else this.onThud?.(Math.min(1, -b.vy / 3)); b.vy *= -0.42; } }
      if (b.state === 'fall' || b.state === 'wait') { const w = b.state === 'wait' ? Math.max(0, Math.sin((t - b.t0) * 2.6)) ** 6 : 0; m.position.set(b.p.x, groundY(b.p.x, b.p.z) + 0.10 + b.y + w * 0.05, b.p.z); m.quaternion.copy(quat(-0.25, -0.35, 0.12 + Math.sin(t * 13) * 0.10 * w)); m.scale.setScalar(0.95); }
      if (b.state === 'held') { const x = v.copy(E.trunkTip).addScaledVector(E.trunkTipDir, 0.05); m.position.lerp(x, 1 - Math.exp(-dt * 26)); m.quaternion.slerp(quat(0.2, 0.3, 0.5), 1 - Math.exp(-dt * 8)); }
      if (b.state === 'eaten') { b.k = Math.max(0, b.k - dt * 1.9); E.at('H', 'head', 0, -0.36, 0.40, v); m.position.lerp(v, 1 - Math.exp(-dt * 14)); m.scale.setScalar(0.95 * b.k); if (b.k <= 0) b.state = 'off'; } }
    // bucket
    { const b = this.bucket, on = b.state !== 'off', s = b.s.step(dt); b.s.t = b.state === 'off' || b.state === 'leave' ? 0 : 1; b.tilt.step(dt); b.level.step(dt); if (b.state === 'leave' && s < 0.02) b.state = 'off';
      b.m.visible = b.handle.visible = b.water.visible = on; const y = groundY(b.p.x, b.p.z), hop = Math.max(0, Math.sin(t * 2.4)) ** 10 * 0.035 * (b.state === 'wait' ? 1 : 0), k = Math.max(0.001, s);
      b.m.position.set(b.p.x, y + hop - (1 - Math.min(1, s)) * 0.1, b.p.z); b.m.scale.set(k, k * (1 + hop), k); b.m.quaternion.copy(quat(0.05, 0.3, b.tilt.x)); b.handle.position.copy(v.set(0, 0.345, 0).applyQuaternion(b.m.quaternion).multiplyScalar(k)).add(b.m.position); b.handle.quaternion.copy(b.m.quaternion).multiply(quat(1.25, 0.5, 0)); b.handle.scale.setScalar(k);
      b.water.position.copy(v.set(0, mix(0.08, 0.30, b.level.x), 0).applyQuaternion(b.m.quaternion).multiplyScalar(k)).add(b.m.position); b.water.quaternion.copy(b.m.quaternion); b.water.scale.setScalar(k * mix(0.84, 1.0, b.level.x)); }
    // ball: rolls the way real balls do, turning as far as it travels
    { const b = this.ball; if (b.state !== 'off') { const old = v.copy(b.p); if (b.u < 1) { b.u = Math.min(1, b.u + dt / b.dur); const e = 1 - (1 - b.u) ** 2.2; b.p.lerpVectors(b.from, b.to, e); const h = Math.abs(Math.sin(e * Math.PI * 2)) * b.hop * (1 - e * 0.6); b.p.y = 0.27 + groundY(b.p.x, b.p.z) + h; if (b.u >= 1) b.arrived?.(); }
        const dx = b.p.x - old.x, dz = b.p.z - old.z, d = Math.hypot(dx, dz); if (d > 1e-5) b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(v.set(dz / d, 0, -dx / d), d / 0.27));
        const q = b.sq.step(dt), nudge = b.u >= 1 ? Math.max(0, Math.sin(t * 2.2)) ** 12 * 0.05 : 0; b.m.position.copy(b.p); b.m.position.y += nudge - Math.abs(q) * 0.05; b.m.quaternion.copy(b.q); b.m.scale.set(1 + q * 0.4, 1 - q * 0.5, 1 + q * 0.4); b.m.visible = true; } else b.m.visible = false; }
    // butterflies: wander toward a goal in little lurches; wings beat faster when climbing
    for (const f of this.fly) { f.g.visible = f.mode !== 'off'; if (f.mode === 'off') continue;
      let beat = 13;
      if (f.mode === 'perch') { f.p.lerp(v.copy(f.perch()), 1 - Math.exp(-dt * 9)); f.v.set(0, 0, 0); beat = 2.6; f.head += (1.2 - f.head) * dt * 2; }
      else { if (f.mode === 'free' && t > f.next) { f.next = t + 1.6 + Math.random() * 2.5; const h = this.view.half; f.goal.set((Math.random() * 1.7 - 0.85) * h, 0.6 + Math.random() * (this.top - 1.1), 1.1 + Math.random() * 0.8); }
        const dx = f.goal.x - f.p.x + Math.sin(t * 5 + f.ph) * 0.22, dy = f.goal.y - f.p.y + Math.sin(t * 8.3 + f.ph) * 0.26, dz = f.goal.z - f.p.z; const k = f.mode === 'leave' ? 3.2 : 2.6; f.v.x += (dx * k - f.v.x * 2.2) * dt; f.v.y += (dy * k - f.v.y * 2.2) * dt; f.v.z += (dz * k - f.v.z * 2.2) * dt; f.p.addScaledVector(f.v, dt); f.head += (Math.atan2(-f.v.z, f.v.x) - f.head) * Math.min(1, dt * 3); beat = 11 + f.v.y * 5; if (f.mode === 'leave' && f.p.distanceTo(f.goal) < 0.7) f.mode = 'off'; }
      f.bt = (f.bt || 0) + dt * beat; const a = f.mode === 'perch' ? 0.55 + 0.50 * Math.sin(f.bt) : 0.35 + 0.85 * Math.sin(f.bt); f.w[0].rotation.x = -a; f.w[1].rotation.x = a; f.g.position.copy(f.p); f.g.quaternion.copy(quat(0.75, f.head, 0.15)); f.g.scale.setScalar(f.size * 1.15); }
    // bird
    { const b = this.bird; if (b.path) { b.u += dt / b.dur; const u = clamp(b.u, 0, 1), g = b.g.position; g.lerpVectors(b.path[0], b.path[1], u); g.y += -Math.sin(u * Math.PI) * b.arc + Math.sin(t * 9) * 0.02; const dir = Math.sign(b.path[1].x - b.path[0].x) || 1; b.g.rotation.set(0, dir > 0 ? -0.35 : Math.PI + 0.35, 0.12 - 0.35 * Math.cos(u * Math.PI) * -Math.sign(b.arc)); const a = Math.sin(t * 17) * 0.8; b.w[0].rotation.x = -a - 0.1; b.w[1].rotation.x = a + 0.1;
        if (b.carry) { b.carry.m.visible = true; b.carry.m.position.copy(g).add(v.set(0.02, -0.26, 0)); b.carry.m.quaternion.copy(quat(0, 0, Math.sin(t * 6) * 0.15)); if (u >= b.drop) { const c = b.carry; b.carry = null; b.onDrop?.(c, g); } }
        if (b.u >= 1) { b.path = null; b.g.visible = false; } } }
    // leaves drifting down for the hat
    for (const d of this.drift) { d.m.visible = d.state === 'fall' || d.state === 'wait'; if (!d.m.visible) continue; d.u = Math.min(1, (d.u || 0) + dt / 3.2); const e = 1 - (1 - d.u) ** 2; const sw = Math.sin(t * 1.5 + d.ph); d.p.set(d.home.x + sw * mix(0.4, 0.07, e), mix(d.home.y + 2.2, d.home.y, e) + Math.sin(t * 3 + d.ph) * 0.03, d.home.z); if (d.u >= 1 && d.state === 'fall') d.state = 'wait'; d.m.position.copy(d.p); d.m.quaternion.copy(quat(0.9, d.ph + t * 0.35, sw * 0.5)); d.m.scale.setScalar(0.42); (d.c || (d.c = V())).set(0, 0.45, 0.05).multiplyScalar(0.42).applyQuaternion(d.m.quaternion).add(d.p); }
    this.updateHat(dt, E);
    // loose bits
    { const M = this.mm || (this.mm = new THREE.Matrix4()); let n = 0; this.pp.forEach((q, i) => { let s = 0; if (q.on) { q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < groundY(q.p.x, q.p.z)) { q.life = Math.min(q.life, 0.08); q.v.set(0, 0, 0); } if (q.life <= 0) q.on = false; s = q.s * Math.min(1, q.life / q.max * 3); n++; } M.makeScale(s, s, s); M.setPosition(q.p); this.pm.setMatrixAt(i, M); }); this.pm.visible = n > 0; if (n) this.pm.instanceMatrix.needsUpdate = true;
      const r = this.rain, a = r.a.step(dt); r.m.visible = a > 0.01; r.m.material.uniforms.uA.value = clamp(a, 0, 1); const h = Math.min(this.view.half * 1.28, 2.3); r.m.position.set(0, 1.35, -3); r.m.scale.setScalar(h * 1.28);
      // water on the glass, sliding a little
      this.dm2.material.uniforms.uAsp.value = this.view.w / this.view.h; this.drops = this.drops.filter(d => !(d.die && d.s < 0.002) && d.y > -1.2); this.drops.forEach((d, i) => { if (d.d > 0) d.d -= dt; else d.s += ((d.die ? 0 : d.to) - d.s) * Math.min(1, dt * (d.die ? 16 : 9)); d.v = d.to > 0.055 ? Math.min(0.10, d.v + dt * 0.012) : 0; d.y -= d.v * dt; M.makeScale(Math.max(d.s, 1e-4), 1, 1); M.setPosition(d.x, d.y, 0); this.dm2.setMatrixAt(i, M); }); this.dm2.count = this.drops.length; this.dm2.instanceMatrix.needsUpdate = true; }
  }
  popDrop(sx, sy) { const x = sx / this.view.w * 2 - 1, y = 1 - sy / this.view.h * 2, a = this.view.w / this.view.h; let hit = false; for (const d of this.drops) if (!d.die && Math.hypot((d.x - x) * a, d.y - y) < d.s + 0.05) { d.die = true; hit = true; } return hit; }

  // seven leaves round the crown, then two flowers
  addHat(from, n = 3) { for (let i = 0; i < n && this.hatOn < 9; i++) { const h = this.hat[this.hatOn++]; h.on = true; h.k = -i * 0.12; h.from.copy(from); } }
  updateHat(dt, E) {
    const M = E.H.M[0];
    this.hat.forEach((h, i) => { h.m.visible = h.on; if (!h.on) return; h.k = Math.min(1, h.k + dt / 0.75); const u = smooth(0, 1, Math.max(0, h.k)), n = 7, order = [3, 4, 2, 5, 1, 6, 0][i] ?? 0, a = i < 7 ? (order / n) * 6.283 + 0.45 : i === 7 ? 1.95 : 1.12, rad = i < 7 ? 0.335 : 0.40, y = i < 7 ? 0.50 : 0.475;
      const p = this.hp || (this.hp = V()); p.set(Math.cos(a) * rad, y - 0.02 * Math.sin(a), 0.07 + Math.sin(a) * rad * 0.92).applyMatrix4(M); const lag = E.lag.hair.o;
      h.m.position.lerpVectors(h.from, p, u); h.m.position.y += Math.sin(u * Math.PI) * 0.35;
      const q = this.hq || (this.hq = new THREE.Quaternion()); q.setFromRotationMatrix(M); q.multiply(quat(0, Math.PI / 2 - a, 0)).multiply(quat((i < 7 ? 0.50 : 1.05) - lag.z * 1.5, 0, lag.x * 1.2)); h.m.quaternion.copy(q); const s = (i < 7 ? 0.50 : 1.08) * (0.9 + 0.1 * Math.sin(this.t * 2 + i)) * Math.min(1, u * 3 + 0.3); h.m.scale.setScalar(s); });
  }
  clearAll() { this.banana.state = this.ball.state = 'off'; if (this.bucket.state !== 'off') this.bucket.state = 'leave'; for (const d of this.drift) d.state = 'off'; for (const d of this.drops) d.die = true; this.rain.a.t = 0; }
}
