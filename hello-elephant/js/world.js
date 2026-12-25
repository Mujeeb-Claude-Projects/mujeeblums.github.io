// The meadow: a sunny knoll, hills behind it, clouds that can be squeezed, flowers that come up where you touch.
import * as THREE from 'three';
import { shared, GLSL } from './light.js';
import { clay, clayDepth, propGeometry, paint, hex, mix3, AIR, poke } from './clay.js';
import { Spring, clamp, smooth, mix } from './spring.js';

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Vv = new THREE.Vector3(), Sc = new THREE.Vector3(), Eu = new THREE.Euler();
const place = (x, y, z, rx, ry, rz, s, sy = s) => M.compose(Vv.set(x, y, z), Qn.setFromEuler(Eu.set(rx, ry, rz, 'YXZ')), Sc.set(s, sy, s));

export const groundY = (x, z) => { const d = Math.hypot(x * 0.55, Math.min(z, 0) + Math.max(z, 0) * 0.35), u = Math.max(0, d - 2.5); return -0.018 * u * u; };

// the hills one can walk over, matching the first two in land()
const HILLS = [[-6.5, -3.4, -13.5, 9.5, 3.55, 5], [6.8, -3.3, -14.5, 9.0, 3.75, 5]];
export const landY = (x, z) => { let y = groundY(x, z); for (const [a, b, c, sx, sy, sz] of HILLS) { const q = 1 - ((x - a) / sx) ** 2 - ((z - c) / sz) ** 2; if (q > 0) y = Math.max(y, b + sy * Math.sqrt(q)); } return y; };

export class World {
  constructor(scene, shadow, props, quality = 1) {
    this.scene = scene; this.shadow = shadow; this.geo = {}; for (const k in props) this.geo[k] = propGeometry(props[k]);
    this.sky(); this.land(); this.trees(); this.grass(Math.round(5200 * quality)); this.flowers(); this.clouds(); this.frame();
  }
  sky() {
    this.sunAt = { value: new THREE.Vector2(0.16, 0.92) }; this.aspect = { value: 1 }; this.sunPulse = { value: 0 };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, uniforms: { ...shared, uSunAt: this.sunAt, uAspect: this.aspect, uHor: this.horizon = { value: 0.55 }, uPulse: this.sunPulse },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: GLSL + /* glsl */`
      varying vec2 u; uniform vec2 uSunAt; uniform float uAspect, uHor, uPulse;
      void main() {
        float y = (u.y - uHor) / (1.0 - uHor);
        vec3 a = vec3(1.00, 0.77, 0.51), b = vec3(1.00, 0.89, 0.67), m = vec3(0.90, 0.93, 0.82), c = vec3(0.53, 0.81, 0.87), d = vec3(0.24, 0.61, 0.81);
        vec3 col = mix(a, b, smoothstep(-0.05, 0.22, y)); col = mix(col, m, smoothstep(0.14, 0.40, y)); col = mix(col, c, smoothstep(0.30, 0.72, y)); col = mix(col, d, smoothstep(0.55, 1.15, y));
        // long brushed strokes of high cloud
        float n = texture(uNoise, vec3(u.x * uAspect * 0.055 + uTime * 0.0006, u.y * 0.30, 0.3)).w * 0.62 + texture(uNoise, vec3(u.x * uAspect * 0.13 - uTime * 0.0008, u.y * 0.75, 0.7)).w * 0.38;
        col = mix(col, vec3(1.0, 0.95, 0.86), smoothstep(0.50, 0.80, n) * 0.50 * smoothstep(0.05, 0.4, y));
        vec2 p = (u - uSunAt) * vec2(uAspect, 1.0) / max(1.0, uAspect * 0.9); float r = length(p);
        float glow = 0.45 * exp(-r * r * 30.0) + 0.45 * exp(-r * 3.4);
        col = mix(col, vec3(1.0, 0.90, 0.60), clamp(glow * (1.0 + uPulse * 0.35), 0.0, 1.0));
        gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
      }` }));
    m.frustumCulled = false; m.renderOrder = -100; this.scene.add(m);
  }
  land() {
    // the knoll: a fan that is fine near the elephant and coarse far away
    const nr = 46, na = 72, pos = [], idx = [];
    for (let i = 0; i <= nr; i++) { const r = 26 * Math.pow(i / nr, 2.0); for (let j = 0; j < na; j++) { const a = j / na * 6.28319, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, groundY(x, z), z); } }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.contact = { value: new THREE.Vector4(0, 0.15, 1, 1) }; this.contact2 = { value: new THREE.Vector4(0, -50, 1, 1) };
    const m = this.groundMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...shared, uContact: this.contact, uContact2: this.contact2, uPoke: poke },
      vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normal.y < 0.0 ? -normal : normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: GLSL + AIR + /* glsl */`
      varying vec3 vP, vN; uniform vec4 uContact, uContact2;
      void main() {
        vec3 N = normalize(vN);
        vec4 n1 = texture(uNoise, vec3(vP.xz * 0.045, 0.2)), n2 = texture(uNoise, vec3(vP.xz * vec2(0.35, 0.16), 0.6)), n3 = texture(uNoise, vec3(vP.xz * vec2(1.6, 0.8), 0.1));
        vec3 a = lin(vec3(0.44, 0.67, 0.22)), b = lin(vec3(0.66, 0.79, 0.27)), c = lin(vec3(0.27, 0.55, 0.27));
        vec3 alb = mix(a, b, smoothstep(0.42, 0.72, n1.w)); alb = mix(alb, c, smoothstep(0.56, 0.30, n1.w * 0.6 + n2.w * 0.4) * 0.75);
        float near = smoothstep(16.0, 7.0, distance(uCam, vP));
        alb *= 1.0 + ((n2.w - 0.5) * 0.35 + (n3.w - 0.5) * 0.40) * mix(0.25, 1.0, near);
        N = normalize(N + vec3(n3.x - 0.5, 0.0, n3.y - 0.5) * 0.5 * near);
        float sh = shadowAt(vP, vec3(0.0, 1.0, 0.0), hash12(gl_FragCoord.xy) * 6.28);
        float dif = clamp((dot(N, uSunDir) + 0.3) / 1.3, 0.0, 1.0);
        vec2 q = (vP.xz - uContact.xy) / vec2(0.80, 0.70) / uContact.z; float ct = 1.0 - 0.62 * exp(-dot(q, q) * 1.5) * uContact.w;
        q = (vP.xz - uContact2.xy) / uContact2.z; ct *= 1.0 - 0.55 * exp(-dot(q, q) * 1.5) * uContact2.w;
        vec3 col = alb * SUN * dif * mix(sh, 1.0, 0.06) * mix(1.0, ct, 0.6) + alb * ambient(vec3(0.0, 1.0, 0.0)) * ct * 1.35;
        col = air(col, vP);
        gl_FragColor = vec4(tone(col), 1.0);
      }` })); this.scene.add(m);
    // hills: big soft forms, each further one bluer
    const hill = (x, y, z, sx, sy, sz, lo, hi) => {
      const h = paint(new THREE.SphereGeometry(1, 48, 24, 0, 6.2832, 0, 1.75), (a, b, c, nx, ny) => [...mix3(hex(lo), hex(hi), smooth(0.1, 0.95, ny)), 1]);
      const mesh = new THREE.Mesh(h, clay({ bump: 0.25, scale: 1.1, shaded: false })); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); this.scene.add(mesh); return mesh;
    };
    hill(-6.5, -3.4, -13.5, 9.5, 3.55, 5, '#4f9a52', '#9ccb4e'); hill(6.8, -3.3, -14.5, 9.0, 3.75, 5, '#3f8f5a', '#8cc152');
    hill(15, -4, -20, 13, 5.2, 6, '#3d8a6a', '#7dba68'); hill(-17, -4, -19, 12, 5.4, 6, '#3d8a6a', '#7dba68');
    hill(-1.5, -5.5, -25, 14, 6.05, 6, '#4f9f95', '#8cc9ae'); hill(-14, -7, -36, 18, 9.0, 7, '#6fa9c0', '#a5d0d3'); hill(12, -7, -38, 20, 9.6, 7, '#6d9fc4', '#a4c6dc');
  }
  trees() {
    const put = (k, list, mat) => { const m = new THREE.InstancedMesh(this.geo[k], mat, list.length); list.forEach((p, i) => m.setMatrixAt(i, place(p[0], p[1], p[2], 0, p[4] || 0, p[5] || 0, p[3]))); m.frustumCulled = false; this.scene.add(m); return m; };
    const mt = clay({ bump: 0.75, scale: 0.55, sway: 0.012, shaded: false });
    put('tree1', [[-2.35, -0.10, -11.5, 1.05, 0.4], [3.15, 0.0, -12.2, 1.25, 2.1], [4.7, 0.08, -13.0, 0.95, 1.2], [-6.4, 0.0, -11.6, 1.35, 2.9], [8.6, 0.05, -13.5, 1.4, 0.2], [-9.8, -0.2, -12.5, 1.1, 4], [-0.9, 0.45, -24, 1.5, 1], [2.6, 0.35, -24, 1.2, 3], [12, -0.6, -15, 1.4, 2]], mt);
    put('tree2', [[-3.35, -0.12, -12.3, 1.15, 1], [2.25, -0.08, -11.4, 0.9, 2], [-7.7, -0.05, -12.2, 1.3, 3], [6.3, 0.10, -13.2, 1.3, 1], [1.2, 0.42, -24.2, 1.3, 1], [-3.4, 0.35, -24, 1.6, 0], [-11.3, -0.6, -13, 1.2, 1]], mt);
    put('bush', [[-1.9, -0.32, -6.2, 0.95, 0.5], [2.45, -0.36, -6.6, 1.2, 2.4], [-4.1, -0.42, -6.4, 1.3, 1.4], [4.6, -0.5, -6.9, 1.0, 0], [-7.2, -0.8, -7.0, 1.5, 0], [7.4, -0.9, -7.2, 1.5, 3]], clay({ bump: 0.75, scale: 0.6, sway: 0.01, shaded: false }));
  }
  grass(n) {
    // one blade: five points, a soft bend; thousands of them, thick round the edges and thin where she sits
    const g = new THREE.BufferGeometry(), P = [], N = [], w = 0.021;
    for (const [y, k] of [[0, 1], [0.45, 0.85], [0.8, 0.5]]) for (const s of [-1, 1]) { P.push(s * w * k, y, 0.28 * y * y); }
    P.push(0, 1, 0.28); const cnt = P.length / 3, col = new Uint8Array(cnt * 4);
    for (let i = 0; i < cnt; i++) { const y = P[i * 3 + 1], t = mix3(hex('#5a9c38'), hex('#b9d95a'), Math.pow(y, 0.8)); col.set([t[0] * 255, t[1] * 255, t[2] * 255, 255 * (0.25 + 0.75 * y)], i * 4); N.push(0, 0.92, 0.38); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
    const m = this.grassMesh = new THREE.InstancedMesh(g, clay({ bump: 0, sway: 0.16, sss: 0.55, gloss: 0, side: THREE.DoubleSide }), n + 420), c = new THREE.Color();
    let i = 0, guard = 0;
    // a strip right at the front, which only a tall phone can see (its own dice, so the rest of the meadow stays as it was)
    let sd = 7; const f = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * sd / 2147483647; };
    for (let q = 0; q < 60; q++) { const cx = f(-1.5, 1.5), cz = 2.75 + 2.5 * q / 60, tall = f(0.07, 0.14), tint = f(0.80, 1.14); for (let j = 0; j < 7; j++, i++) { const x = cx + f(-0.13, 0.13), z = cz + f(-0.10, 0.10), h = tall * f(0.65, 1.2); M.compose(Vv.set(x, groundY(x, z) - 0.01, z), Qn.setFromEuler(Eu.set(f(-0.25, 0.35), f(-1.1, 1.1), f(-0.45, 0.45), 'YXZ')), Sc.set(f(0.8, 1.3), h, h)); m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(tint * f(0.92, 1.1), tint, tint * f(0.75, 1.0))); } }
    n += i;
    while (i < n && guard++ < 60000) {
      // tufts
      const a = rr(0, 6.2832), r = 0.95 + Math.pow(rnd(), 1.4) * 5.8, cx = Math.cos(a) * r * 1.15, cz = Math.sin(a) * r * 0.95 + 0.1; if (cz > 3.4) continue;
      const inFront = smooth(0.2, 1.4, cz) * smooth(1.5, 0.3, Math.abs(cx)); if (rnd() < inFront * 0.55) continue;
      const k = 5 + Math.floor(rnd() * 9), tall = mix(0.08, 0.19, rnd()) * (1 - 0.45 * inFront) * (r > 3 ? 1.15 : 1), tint = rr(0.78, 1.16);
      for (let j = 0; j < k && i < n; j++) {
        const x = cx + rr(-0.13, 0.13), z = cz + rr(-0.10, 0.10); if ((x / 0.92) ** 2 + ((z - 0.25) / 0.98) ** 2 < 1) continue;
        const h = tall * rr(0.65, 1.2); M.compose(Vv.set(x, groundY(x, z) - 0.01, z), Qn.setFromEuler(Eu.set(rr(-0.25, 0.35), rr(-1.1, 1.1), rr(-0.45, 0.45), 'YXZ')), Sc.set(rr(0.8, 1.3), h, h));
        m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(tint * rr(0.92, 1.1), tint, tint * rr(0.75, 1.0))); i++;
      }
    }
    m.count = i; m.frustumCulled = false; this.scene.add(m);
  }
  flowers() {
    // stems and heads are separate instanced meshes that grow together
    const N = 64, kinds = ['daisy', 'pink', 'poppy']; this.fl = []; this.flMesh = {};
    const st = paint(new THREE.CylinderGeometry(0.0085, 0.012, 1, 6, 1).translate(0, 0.5, 0), (x, y) => [...mix3(hex('#4b8d3b'), hex('#8dc04c'), y), 0.5 + y * 0.5]);
    this.stems = new THREE.InstancedMesh(st, clay({ bump: 0, sway: 0.10, sss: 0.3 }), N); this.stems.frustumCulled = false; this.scene.add(this.stems);
    for (const k of kinds) { const m = this.flMesh[k] = new THREE.InstancedMesh(this.geo[k], clay({ bump: 0.18, scale: 2, sway: 0.0, sss: 0.25 }), N); m.frustumCulled = false; this.scene.add(m); this.shadow?.add; }
    const add = (x, z, k, h, s, grown = 1) => { const f = { x, z, k, h, s, g: new Spring(grown, 2.0, 0.36), ph: rnd() * 6, ry: rr(-3, 3), tilt: rr(0.55, 0.95), side: rr(-0.3, 0.3), born: 0 }; f.g.t = 1; this.fl.push(f); return f; };
    this.addFlower = add;
    // sown ones: groups, not a sprinkle
    for (const [cx, cz, k, n, sp] of [[-0.98, 1.35, 'daisy', 5, 0.24], [1.06, 1.12, 'poppy', 4, 0.22], [-1.55, 0.25, 'pink', 4, 0.26], [1.75, 0.0, 'daisy', 4, 0.3], [-2.9, 0.9, 'poppy', 5, 0.35], [2.8, 1.3, 'pink', 5, 0.3], [-3.9, -0.6, 'daisy', 4, 0.4], [3.9, -0.4, 'poppy', 4, 0.4]])
      for (let i = 0; i < n; i++) add(cx + rr(-sp, sp), cz + rr(-sp, sp) * 0.8, k, rr(0.15, 0.32), rr(0.78, 1.15));
    this.sown = this.fl.length; this.max = Math.min(N, this.sown + 18);
  }
  // a flower comes up at a point; returns false if there is already one very near (that one nods instead)
  bloom(x, z) {
    let near = null, nd = 0.14; for (const f of this.fl) { const d = Math.hypot(f.x - x, f.z - z); if (d < nd) { nd = d; near = f; } }
    if (near) { near.g.v += 5.5; return near; }
    if (this.fl.length >= this.max) this.fl.splice(this.sown, 1);
    this.kind = ((this.kind ?? -1) + 1) % 3; return this.addFlower(x, z, ['poppy', 'daisy', 'pink'][this.kind], rr(0.16, 0.30), rr(0.9, 1.25), 0);
  }
  // planted flowers sink back to make room for a toy, so nothing hides it
  clear(x, z, r = 0.5) { this.fl.forEach((f, i) => { if (i >= this.sown && Math.abs(f.x - x) < r && f.z > z - 0.2) { f.g.t = 0; f.g.z = 1; f.gone = true; } }); }
  clouds() {
    const mat = clay({ bump: 0.28, scale: 0.5, lift: 0.34, shaded: false, sss: 0.3 }); mat.fragmentShader = mat.fragmentShader.replace('col = air(col, vP);', 'col = mix(col, vec3(1.35, 1.12, 0.88), 0.18);');
    this.cl = [['cloud1', 1.15, 3.32, -5.2, 0.86], ['cloud2', -1.05, 2.72, -7.5, 0.95], ['cloud1', -4.6, 3.35, -8, 1.3], ['cloud2', 3.9, 2.9, -7, 1.35], ['cloud1', 6.6, 3.7, -9, 1.35], ['cloud2', -7.6, 2.8, -8, 1.3]].map(([k, x, y, z, s], i) => {
      const m = new THREE.Mesh(this.geo[k], mat); m.position.set(x, y, z); m.scale.setScalar(s); this.scene.add(m); return { m, x, y, z, s, ph: i * 1.7, sq: new Spring(0, 1.7, 0.2), push: new Spring(0, 0.5, 0.8), lift: new Spring(0, 1.2, 0.35) };
    });
  }
  frame() { // big leaves at the very front corners give the picture depth
    const m = this.leaves = new THREE.InstancedMesh(this.geo.leaf, clay({ bump: 0.3, scale: 1.2, sway: 0.05, sss: 0.35, side: THREE.DoubleSide }), 14); m.frustumCulled = false; this.scene.add(m); this.leafSet(1.0);
  }
  leafSet(half, z = 3.05) { // half = half width of the view at the front plane, z = how near that plane is
    const L = [[-1.02, 0.75, 0.62, 0.62], [-0.90, 0.25, 0.80, 0.52], [-1.12, 1.15, 0.45, 0.70], [-0.84, -0.40, 1.02, 0.38], [1.04, -0.75, 0.62, 0.60], [0.93, -0.20, 0.82, 0.50], [1.14, -1.2, 0.45, 0.68], [0.86, 0.45, 1.02, 0.36]];
    L.forEach(([x, ry, tilt, s], i) => this.leaves.setMatrixAt(i, place(x * half, groundY(x * half, z - 0.35) - 0.10, z + (i % 3) * 0.07, tilt, ry, 0, s))); this.leaves.count = L.length; this.leaves.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    this.fl = this.fl.filter(f => !f.gone || f.g.x > 0.03); const t = shared.uTime.value; let n = { daisy: 0, pink: 0, poppy: 0 };
    this.fl.forEach((f, i) => {
      const g = clamp(f.g.step(dt), 0, 1.5), y = groundY(f.x, f.z), h = f.h * g, lean = f.side + Math.sin(t * 1.3 + f.x * 1.9) * 0.05 * 1; 
      this.stems.setMatrixAt(i, place(f.x, y, f.z, 0.10, 0, -lean * 0.5, Math.min(1, g * 1.5), Math.max(h, 0.001)));
      const hx = f.x + Math.sin(lean * 0.5) * h, hz = f.z + Math.sin(0.10) * h;
      this.flMesh[f.k].setMatrixAt(n[f.k]++, M.compose(Vv.set(hx, y + h, hz), Qn.setFromEuler(Eu.set(f.tilt, 0, -lean, 'YXZ')).multiply(this.qy || (this.qy = new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, f.ry)), Sc.setScalar(Math.max(0.001, f.s * smooth(0.25, 1.0, g) * (0.8 + 0.2 * g)))));
    });
    this.stems.count = this.fl.length; this.stems.instanceMatrix.needsUpdate = true; for (const k in n) { this.flMesh[k].count = n[k]; this.flMesh[k].instanceMatrix.needsUpdate = true; }
    for (const c of this.cl) { const q = c.sq.step(dt); c.push.step(dt); c.lift.step(dt); c.push.t *= Math.exp(-dt * 0.05); c.m.position.set(c.x + Math.sin(t * 0.05 + c.ph) * 0.35 + c.push.x, c.y + Math.sin(t * 0.4 + c.ph) * 0.03 + c.lift.x, c.z); c.m.scale.set(c.s * (1 + q * 0.5), c.s * (1 - q), c.s * (1 + q * 0.4)); }
    poke.value.z *= Math.exp(-dt * 4);
    this.sunPulse.value *= Math.exp(-dt * 2.5);
  }
  pokeAt(x, z, a = 0.9) { poke.value.set(x, z, a, 5); }
}
