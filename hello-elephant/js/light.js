// One light for the whole world: a low morning sun from the upper left, a warm sky, a green bounce from the grass.
// Every material pulls these shared uniforms and this GLSL, so everything sits in the same air.
import * as THREE from 'three';

export const MAX_OCC = 7;

export const shared = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.52, 0.70, 0.50).normalize() },
  uBackDir: { value: new THREE.Vector3(-0.62, 0.50, -0.60).normalize() },
  uShadow: { value: null },
  uShadowM: { value: new THREE.Matrix4() },
  uShadowOn: { value: 1 },
  uOcc: { value: Array.from({ length: MAX_OCC }, () => new THREE.Vector4(0, -50, 0, 0.1)) },
  uNoise: { value: null },
  uCam: { value: new THREE.Vector3() },
};

// A small tiling 3D noise (value + gradient) baked once: one fetch gives a bump for the clay.
export function makeNoise() {
  const n = 32, r = new Float32Array(n * n * n);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < r.length; i++) r[i] = rnd();
  const at = (a, x, y, z) => a[((x + n) % n) + n * (((y + n) % n) + n * ((z + n) % n))];
  let a = r;
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(a.length);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      b[x + n * (y + n * z)] = at(a, x, y, z) * 0.4 + 0.1 * (at(a, x + 1, y, z) + at(a, x - 1, y, z) + at(a, x, y + 1, z) + at(a, x, y - 1, z) + at(a, x, y, z + 1) + at(a, x, y, z - 1));
    }
    a = b;
  }
  let lo = 1, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const d = new Uint8Array(a.length * 4), c = v => Math.max(0, Math.min(255, Math.round(v)));
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (x + n * (y + n * z)) * 4, k = 255 / (hi - lo);
    d[i] = c(127.5 + (at(a, x + 1, y, z) - at(a, x - 1, y, z)) * k * 0.6);
    d[i + 1] = c(127.5 + (at(a, x, y + 1, z) - at(a, x, y - 1, z)) * k * 0.6);
    d[i + 2] = c(127.5 + (at(a, x, y, z + 1) - at(a, x, y, z - 1)) * k * 0.6);
    d[i + 3] = c((at(a, x, y, z) - lo) * k);
  }
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  shared.uNoise.value = t;
}

export const GLSL = /* glsl */`
precision highp float;
precision highp sampler3D;
precision highp sampler2DShadow;
uniform float uTime;
uniform vec3 uSunDir, uBackDir, uCam;
uniform sampler2DShadow uShadow;
uniform mat4 uShadowM;
uniform float uShadowOn;
uniform vec4 uOcc[${MAX_OCC}];
uniform sampler3D uNoise;

const vec3 SUN = vec3(1.0, 0.86, 0.66) * 1.95;
const vec3 SKY = vec3(0.60, 0.78, 1.0) * 0.62;
const vec3 HORIZON = vec3(1.0, 0.80, 0.56) * 0.62;
const vec3 GRASS = vec3(0.50, 0.54, 0.34) * 0.62;

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

// soft shoulder, keeps colour strong, then display encoding
vec3 tone(vec3 c) {
  c = max(c, 0.0);
  c = c * (1.0 + c * 0.10) / (1.0 + c * 0.38);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(l), c, 1.10);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

vec3 ambient(vec3 n) {
  vec3 side = HORIZON * (0.75 + 0.25 * n.z);
  vec3 a = n.y > 0.0 ? mix(side, SKY, n.y * 0.85) : mix(side, GRASS, -n.y);
  return a;
}

float shadowAt(vec3 wp, vec3 n, float rot) {
  if (uShadowOn < 0.5) return 1.0;
  vec4 p = uShadowM * vec4(wp + n * 0.022, 1.0);
  vec3 q = p.xyz / p.w;
  if (q.x < 0.01 || q.x > 0.99 || q.y < 0.01 || q.y > 0.99 || q.z > 0.999) return 1.0;
  q.z -= 0.0012;
  float c = cos(rot), s = sin(rot);
  mat2 m = mat2(c, s, -s, c) * 0.0042;
  float a = 0.0;
  a += texture(uShadow, vec3(q.xy + m * vec2(0.95, 0.15), q.z));
  a += texture(uShadow, vec3(q.xy + m * vec2(-0.55, 0.80), q.z));
  a += texture(uShadow, vec3(q.xy + m * vec2(-0.45, -0.85), q.z));
  a += texture(uShadow, vec3(q.xy + m * vec2(0.35, -0.45), q.z));
  a += texture(uShadow, vec3(q.xy + m * vec2(0.20, 0.50), q.z));
  a += texture(uShadow, vec3(q.xy + m * vec2(-0.30, 0.0), q.z));
  return a / 6.0;
}

// soft contact shade from the trunk and paws, which move
float occlude(vec3 wp, vec3 n) {
  float o = 1.0;
  for (int i = 0; i < ${MAX_OCC}; i++) {
    vec3 d = uOcc[i].xyz - wp;
    float d2 = dot(d, d), r = uOcc[i].w;
    float c = clamp(dot(n, d) / sqrt(d2) * 0.75 + 0.25, 0.0, 1.0);
    o *= 1.0 - clamp(c * r * r / (d2 + r * r * 0.25), 0.0, 0.62);
  }
  return o;
}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

// ---------------------------------------------------------------- shadow map (drawn from a parallel scene of depth-only twins)
export class Shadow {
  constructor(size = 1024) {
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-2.4, 2.4, 2.4, -2.4, 0.5, 14);
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
    this.rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.rt.depthTexture.compareFunction = THREE.LessEqualCompare;
    this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.LinearFilter;
    shared.uShadow.value = this.rt.depthTexture;
    this.focus = new THREE.Vector3(0, 0.9, 0.1);
    this.twins = [];
  }
  add(mesh, material) {
    const t = new THREE.Mesh(mesh.geometry, material);
    t.matrixAutoUpdate = false; t.matrixWorldAutoUpdate = false; t.matrixWorld = mesh.matrixWorld; t.frustumCulled = false;
    this.scene.add(t); this.twins.push([mesh, t]);
    return t;
  }
  render(renderer) {
    for (const [m, t] of this.twins) { let v = m.visible, p = m.parent; while (v && p) { v = p.visible; p = p.parent; } t.visible = v; }
    this.cam.position.copy(shared.uSunDir.value).multiplyScalar(7).add(this.focus);
    this.cam.lookAt(this.focus); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
    shared.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(this.cam.projectionMatrix).multiply(this.cam.matrixWorldInverse);
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
  }
}
