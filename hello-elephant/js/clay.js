// The clay everything else is made of: vertex colours with baked shade, same sun, same air.
import * as THREE from 'three';
import { shared, GLSL } from './light.js';

const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export function propGeometry(d) {
  const g = new THREE.BufferGeometry(), p = new Int16Array(bytes(d.pos)), f = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) f[i] = p[i] * d.q;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(d.nor)), 3, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(bytes(d.col)), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(d.idx)), 1));
  return g;
}
export function paint(geo, fn) { // fn(x,y,z,nx,ny,nz) -> [r,g,b,ao] in 0..1
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); for (let k = 0; k < 4; k++) c[i * 4 + k] = Math.round(255 * Math.max(0, Math.min(1, v[k] ?? 1))); }
  geo.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); return geo;
}
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// colour fades into the morning with distance
export const AIR = /* glsl */`
vec3 air(vec3 col, vec3 wp) {
  float d = distance(uCam, wp);
  float k = 1.0 - exp(-pow(max(d - 11.0, 0.0) * 0.034, 1.35));
  return mix(col, vec3(1.02, 0.86, 0.62), k * 0.62);
}`;

const VERT = /* glsl */`
precision highp float;
uniform float uTime; uniform float uSway; uniform vec4 uPoke;
attribute vec4 aCol;
varying vec3 vP, vN, vR; varying vec4 vC;
void main() {
  vec3 p = position; vec3 n = normal; mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 w = m * vec4(p, 1.0); vec3 o = m[3].xyz;
  #ifdef SWAY
    float h = max(w.y - o.y, 0.0);
    float a = sin(uTime * 1.3 + o.x * 1.9 + o.z * 1.3) * 0.6 + sin(uTime * 2.1 + o.x * 4.0) * 0.4;
    w.x += a * h * uSway; w.z += a * h * uSway * 0.4;
    vec2 dv = w.xz - uPoke.xy; float dd = dot(dv, dv); w.xz += normalize(dv + 1e-4) * h * uPoke.z * exp(-dd * uPoke.w);
  #endif
  vP = w.xyz; vR = p; vN = normalize(mat3(m) * (n / vec3(dot(m[0].xyz, m[0].xyz), dot(m[1].xyz, m[1].xyz), dot(m[2].xyz, m[2].xyz))));
  vC = aCol;
  #ifdef USE_INSTANCING_COLOR
    vC.rgb *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = GLSL + AIR + /* glsl */`
varying vec3 vP, vN, vR; varying vec4 vC;
uniform vec4 uMat;   // bump, translucency, gloss, light lift
uniform float uBump;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vP), alb = lin(vC.rgb);
  #ifndef PLAIN
  vec4 n1 = texture(uNoise, vR * uBump);
  N = normalize(N + (n1.xyz - 0.5) * uMat.x); alb *= 1.0 + (n1.w - 0.5) * 0.16;
  #endif
  float NL = dot(N, uSunDir), fr = 1.0 - max(dot(N, V), 0.0);
  float sh = 1.0;
  #ifdef SHADED
  sh = shadowAt(vP, normalize(vN), hash12(gl_FragCoord.xy) * 6.28);
  #endif
  vec3 wrap = vec3(0.45, 0.40, 0.34); vec3 dif = clamp((NL + wrap) / (1.0 + wrap), 0.0, 1.0); dif *= dif;
  vec3 col = alb * SUN * dif * mix(sh, 1.0, 0.08);
  float ao = vC.a;
  col += alb * ambient(N) * ao * 1.45;
  col += alb * vec3(1.0, 0.86, 0.45) * uMat.y * pow(clamp(dot(-N, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) * 1.5 * mix(sh, 1.0, 0.4);
  col += vec3(1.0, 0.82, 0.58) * fr * fr * fr * smoothstep(-0.2, 0.7, dot(N, uBackDir)) * 0.7 * ao;
  col += vec3(1.0, 0.92, 0.80) * uMat.z * pow(max(dot(N, normalize(uSunDir + V)), 0.0), 60.0) * sh;
  col += alb * uMat.w;
  col = air(col, vP);
  gl_FragColor = vec4(tone(col), 1.0);
}`;
export const poke = { value: new THREE.Vector4(0, 0, 0, 2.2) };
export function clay({ bump = 0.35, scale = 0.6, sss = 0, gloss = 0.05, lift = 0, sway = 0, shaded = true, side = THREE.FrontSide } = {}) {
  const defines = {}; if (sway) defines.SWAY = 1; if (shaded) defines.SHADED = 1; if (!bump) defines.PLAIN = 1;
  return new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: FRAG, side, uniforms: { ...shared, uSway: { value: sway }, uPoke: poke, uMat: { value: new THREE.Vector4(bump, sss, gloss, lift) }, uBump: { value: scale } } });
}
export function clayDepth({ sway = 0 } = {}) {
  return new THREE.ShaderMaterial({ defines: sway ? { SWAY: 1 } : {}, vertexShader: VERT, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', uniforms: { ...shared, uSway: { value: sway }, uPoke: poke } });
}
