// The elephant's skin: warm clay with a felt bloom, soft creases on the trunk, light glowing through the ears,
// and up to six places where a finger can press in (a dimple with a raised ring, normals included).
import * as THREE from 'three';
import { shared, GLSL } from './light.js';

export const MAX_PRESS = 6;

const VERT = bones => /* glsl */`
precision highp float;
uniform vec4 uB[${bones * 3}];
uniform vec4 uPress[${MAX_PRESS}];
uniform vec4 uPush[${MAX_PRESS}];
attribute vec4 aBI, aBW, aCol, aInf;
#ifndef DEPTH
varying vec3 vP, vN, vR, vRN; varying vec4 vC, vI; varying float vDent;
#endif
void main() {
  vec3 p = position, n = normal;
  float dent = 0.0;
  for (int i = 0; i < ${MAX_PRESS}; i++) {
    vec4 c = uPress[i], d = uPush[i];
    if (abs(d.w) < 0.0008) continue;
    vec3 q = position - c.xyz; float r = c.w, x2 = dot(q, q) / (r * r);
    if (x2 > 5.0) continue;
    float e = exp(-1.45 * x2), h = d.w * (1.0 - 0.92 * x2) * e;
    vec3 g = d.w * e * (-1.84 - 2.9 * (1.0 - 0.92 * x2)) * q / (r * r);
    p += d.xyz * h;
    n -= g * dot(d.xyz, normal) / max(1.0 + dot(d.xyz, g), 0.3);
    dent += h / r;
  }
  ivec4 b = ivec4(aBI + 0.5) * 3;
  vec4 X = uB[b.x] * aBW.x + uB[b.y] * aBW.y + uB[b.z] * aBW.z + uB[b.w] * aBW.w;
  vec4 Y = uB[b.x + 1] * aBW.x + uB[b.y + 1] * aBW.y + uB[b.z + 1] * aBW.z + uB[b.w + 1] * aBW.w;
  vec4 Z = uB[b.x + 2] * aBW.x + uB[b.y + 2] * aBW.y + uB[b.z + 2] * aBW.z + uB[b.w + 2] * aBW.w;
  vec4 h4 = vec4(p, 1.0);
  vec3 w = vec3(dot(X, h4), dot(Y, h4), dot(Z, h4));
#ifndef DEPTH
  vP = w; vN = normalize(vec3(dot(X.xyz, n), dot(Y.xyz, n), dot(Z.xyz, n)));
  vR = position; vRN = normal; vC = aCol; vI = aInf; vDent = dent;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = GLSL + /* glsl */`
varying vec3 vP, vN, vR, vRN; varying vec4 vC, vI; varying float vDent;
uniform vec3 uTint; uniform float uTrunkLen, uWet, uThroat; uniform mat4 uHead, uJaw;
// The top of the neck goes up inside the head. Seen through the open mouth it is dark throat; seen at the neck, when the head tilts, it is
// blue skin. So ask where the point lies in the head's own space (and in the jaw's, which swings): well inside means throat.
float throat(vec3 p) {
  vec3 h = (uHead * vec4(p, 1.0)).xyz, j = (uJaw * vec4(p, 1.0)).xyz; h.x = abs(h.x);
  float k = min(length((h - vec3(0.0, 0.06, -0.03)) / vec3(0.585, 0.545, 0.535)), length((h - vec3(0.33, -0.215, 0.165)) / vec3(0.315, 0.270, 0.310)));
  k = min(k, length((j - vec3(0.0, -0.385, 0.20)) / vec3(0.30, 0.150, 0.28)));
  return smoothstep(0.93, 0.84, k);
}
void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  float t = uThroat > 0.0 ? 0.0 : vI.x, isTrunk = smoothstep(0.02, 0.10, t);
  vec3 alb = lin(vC.rgb) * uTint;
  float deep = uThroat > 0.0 ? throat(vP) : 0.0; alb = mix(alb, vec3(0.045, 0.006, 0.010), deep);
  // ---- clay: slow thumb marks and a fine grain
  vec4 n1 = texture(uNoise, vR * 0.42), n2 = texture(uNoise, vR * 2.1 + 0.37);
  float far = smoothstep(9.0, 4.0, distance(uCam, vP));
  vec3 bump = (n1.xyz - 0.5) * 0.34 + (n2.xyz - 0.5) * 0.30 * far;
  alb *= 1.0 + ((n2.w - 0.5) * 0.10 + (n1.w - 0.5) * 0.10) * (1.0 - vI.z);
  // ---- trunk creases: uneven rings, deeper on top, fading out at the tip
  float s = t * uTrunkLen;
  float wob = (n1.w - 0.5) * 0.055;
  float dens = mix(9.0, 15.0, t);
  float ph = fract((s + wob) * dens);
  float w = min(ph, 1.0 - ph);
  float crease = exp(-w * w * 190.0) * isTrunk * smoothstep(0.985, 0.90, t) * smoothstep(0.05, 0.16, t) * (0.40 + 0.60 * n2.w) * smoothstep(-0.75, 0.25, vRN.y * 0.9 + abs(vRN.x) * 0.3 + 0.12);
  float slope = crease * w * (ph < 0.5 ? 1.0 : -1.0) * 9.0;
  N = normalize(N + bump * (1.0 - vI.z * 0.8));
  vec3 ax = normalize(cross(dFdy(vP) * dFdx(t) - dFdx(vP) * dFdy(t), N) + 1e-6);
  N = normalize(N + cross(N, ax) * slope * 0.35);
  float NL = dot(N, uSunDir), NV = max(dot(N, V), 0.0);
  float ao = vC.a * vC.a * 0.55 + vC.a * 0.45;
  ao *= (1.0 - 0.34 * crease) * (1.0 - 0.7 * deep);
  ao *= clamp(1.0 - vDent * 0.9, 0.55, 1.12);
  float occ = mix(occlude(vP, N), 1.0, smoothstep(0.12, 0.3, t));
  float sh = shadowAt(vP, normalize(vN), hash12(gl_FragCoord.xy) * 6.28);
  // ---- light wraps further in red: the warm edge of living skin
  vec3 wrap = vec3(0.52, 0.36, 0.30);
  vec3 dif = clamp((NL + wrap) / (1.0 + wrap), 0.0, 1.0); dif *= dif;
  float shw = mix(sh, 1.0, 0.10);
  vec3 col = alb * SUN * dif * vec3(max(shw, 0.16 * (1.0 - sh) + sh), shw, shw) * mix(1.0, occ, 0.45);
  vec3 aoc = pow(vec3(clamp(ao * occ, 0.02, 1.0)), vec3(0.93, 1.0, 1.0));
  vec3 am = mix(ambient(N), vec3(0.50, 0.56, 0.74) * (0.80 + 0.25 * N.y), 0.42);   // keep the shade on her blue, not grey
  col += alb * am * aoc * 1.50;
  // ---- sun through the ears
  float thru = vI.y * pow(clamp(dot(-N, uBackDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) * (0.35 + 0.65 * clamp(dot(-V, uBackDir) + 0.6, 0.0, 1.0));
  col += vec3(1.0, 0.42, 0.34) * alb * thru * 0.85 * (0.6 + 0.4 * vC.a);
  // ---- felt bloom and a sunlit edge
  float fr = 1.0 - NV; float f2 = fr * fr;
  col += (alb * 0.75 + 0.05) * f2 * (0.42 * ambient(N) + 0.10) * ao;
  float edge = f2 * fr * smoothstep(-0.25, 0.65, dot(N, uBackDir));
  col += vec3(1.0, 0.80, 0.55) * edge * 1.05 * smoothstep(0.30, 0.85, vC.a) * (1.0 - vI.z);
  // ---- shine: broad and faint on skin, tight on nails and lips
  vec3 H = normalize(uSunDir + V); float nh = max(dot(N, H), 0.0);
  float g = max(vI.z, uWet);
  col += vec3(1.0, 0.92, 0.80) * (pow(nh, 14.0) * 0.050 + g * pow(nh, 90.0) * 0.75) * sh * ao;
  gl_FragColor = vec4(tone(col), 1.0);
}`;

export function skinMaterial(bones, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: VERT(bones), fragmentShader: FRAG, uniforms: { ...shared, ...uniforms } });
}
export function skinDepth(bones, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: '#define DEPTH\n' + VERT(bones), fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', uniforms, side: THREE.DoubleSide });
}

// ---------------------------------------------------------------- eyes
export function eyeMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...u },
    vertexShader: /* glsl */`
    varying vec3 vP, vN, vL;
    void main() { vL = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL + /* glsl */`
    varying vec3 vP, vN, vL;
    uniform vec3 uGaze; uniform float uPupil, uLid; uniform vec3 uUp;
    void main() {
      vec3 N = normalize(vN), V = normalize(uCam - vP), L = normalize(vL);
      float a = acos(clamp(dot(L, normalize(uGaze)), -1.0, 1.0));     // angle from the centre of the iris
      float iris = 0.86, pupil = uPupil;
      float up = dot(normalize(L - uGaze * dot(L, uGaze)), uUp) * smoothstep(0.0, 0.2, a);
      vec3 white = lin(vec3(0.94, 0.955, 0.985));
      vec3 br = mix(lin(vec3(0.20, 0.10, 0.075)), lin(vec3(0.62, 0.36, 0.17)), smoothstep(0.35, -0.95, up) * smoothstep(pupil - 0.05, iris, a + 0.12));
      float streak = 0.5 + 0.5 * sin(atan(L.x - uGaze.x, L.y - uGaze.y) * 34.0 + sin(a * 21.0) * 2.0);
      br *= 0.86 + 0.24 * streak * smoothstep(pupil, iris, a);
      br = mix(br, lin(vec3(0.075, 0.045, 0.060)), smoothstep(iris - 0.17, iris - 0.02, a));
      vec3 pc = lin(vec3(0.055, 0.040, 0.075));
      vec3 c = mix(pc, br, smoothstep(pupil - 0.045, pupil + 0.055, a));
      c = mix(c, white, smoothstep(iris - 0.035, iris + 0.035, a));
      float NL = clamp(dot(N, uSunDir) * 0.6 + 0.4, 0.0, 1.0);
      // shade from the upper lid
      float lid = smoothstep(-0.05, 0.42, uLid - dot(L, vec3(0.0, 1.0, 0.0)));
      float sh = mix(0.45, 1.0, lid);
      vec3 col = c * (SUN * 0.45 * NL + ambient(N) * 1.25) * sh;
      // wet reflections: a big soft window from the sun, a small answer below, sky along the top
      vec3 R = reflect(-V, N);
      vec3 k1 = normalize(vec3(-0.50, 0.62, 0.80)), k2 = normalize(vec3(0.52, -0.42, 0.85));
      float w1 = smoothstep(0.944, 0.958, dot(R, k1)), w2 = smoothstep(0.984, 0.991, dot(R, k2));
      col = mix(col, vec3(1.9, 1.85, 1.75), w1 * mix(0.35, 1.0, lid));
      col += vec3(1.0, 0.95, 0.85) * w2 * 0.75;
      float f = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col += (SKY * smoothstep(-0.3, 1.0, R.y) * 0.13 + f * 0.35 * HORIZON) * sh;
      gl_FragColor = vec4(tone(col), 1.0);
    }`,
  });
}
