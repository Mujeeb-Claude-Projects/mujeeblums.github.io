// All the GLSL. Directions are unit vectors: x east, y up, z south. The view is a stereographic projection,
// which keeps constellations in their true shapes even when the view is very wide.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
const float PI = 3.14159265;
const float RAD = PI / 180.0;
`;

const VIEW = `
uniform mat3 uCam;        // columns: right, up, forward
uniform vec2 uHalf;       // half extents of the projection plane
vec3 dirFromPlane(vec2 p) { float r2 = dot(p, p), k = 4.0 / (4.0 + r2); return uCam * vec3(p * k, (4.0 - r2) / (4.0 + r2)); }
vec3 planeFromDir(vec3 d) { vec3 c = d * uCam; return vec3(c.xy * 2.0 / max(1.0 + c.z, 1e-3), c.z); }   // d * M = transpose(M) * d
`;

const RIPPLES = `
uniform float uTime;
uniform float uPixel;     // radians per pixel near the centre of the view
uniform vec4 uRing[4];    // rings from a finger on the water: x, z, age, strength
const float EYE = 1.55;   // metres above the water
vec2 wave(vec2 P, vec2 dir, float k, float w, float a, float foot) {
  float f = k * foot; return dir * a * cos(dot(dir, P) * k + uTime * w) * exp(-f * f * 0.09);
}
// slope of the water surface at a point on it
vec2 ripples(vec2 P, float dist) {
  float foot = dist * dist / EYE * uPixel;
  float calm = 0.55 + 0.45 * sin(P.x * 0.045 + uTime * 0.05) * sin(P.y * 0.038 - uTime * 0.04 + 1.7);
  vec2 s = wave(P, vec2(0.93, 0.37), 1.7, 0.80, 0.0050, foot);
  s += wave(P, vec2(-0.45, 0.89), 2.9, 1.10, 0.0044, foot);
  s += wave(P, vec2(0.64, -0.77), 5.3, 1.62, 0.0040, foot) * calm;
  s += wave(P, vec2(-0.98, -0.20), 8.9, 2.10, 0.0034, foot) * calm;
  s += wave(P, vec2(0.21, 0.98), 15.0, 2.90, 0.0026, foot) * calm;
  for (int i = 0; i < 4; i++) if (uRing[i].w > 0.0) {
    vec2 q = P - uRing[i].xy; float r = length(q) + 1e-4, front = uRing[i].z * 0.62, x = r - front;
    s += q / r * uRing[i].w * cos(x * 17.0) * exp(-x * x * 5.0) * exp(-uRing[i].z * 0.75) / (1.0 + r * 0.5);
  }
  return s;
}
float fresnel(float c) { return 0.03 + 0.97 * pow(1.0 - clamp(c, 0.0, 1.0), 3.3); }
`;

const LAND = `
uniform sampler2D uLand;   // tree and hill silhouettes: r = far shore, g = nearer, b = nearest
uniform sampler2D uTone;   // light and dark within them
uniform sampler2D uRidge;  // heights of two mountain ranges by azimuth
uniform float uDrop;       // degrees the land has sunk, while one shore is exchanged for another
const float LAND_LO = -0.6, LAND_HI = 15.0;
vec2 landUV(float az, float alt) { return vec2(az / 360.0, (alt - LAND_LO) / (LAND_HI - LAND_LO)); }
float azimuth(vec3 d) { return mod(atan(d.x, -d.z) / RAD + 360.0, 360.0); }
`;

export const fullscreen = HEAD + `
in vec2 aPos; out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// ---- pass 1: the light of the sky itself, and its reflection, at reduced resolution ----
export const skyFrag = HEAD + VIEW + RIPPLES + `
in vec2 vUv; out vec4 outColor;
uniform sampler3D uTwilight;     // daylight as a function of azimuth from the Sun, altitude, Sun's altitude
uniform sampler2D uMilky, uMilkyWarm;
uniform mat3 uToJ;               // horizon frame to J2000
uniform vec3 uSun, uMoon;
uniform float uSunSlice, uMoonSlice, uDay, uRim, uRimSlice, uMoonSky, uMoonGlow, uMilkyGain, uNight, uDither;
uniform vec3 uBody;              // colour of light coming up out of the water
uniform bool uFloat;

vec3 twilight(vec3 d, vec3 s, float slice) {
  float v = pow(asin(clamp(d.y, 0.0, 1.0)) / (PI * 0.5), 1.0 / 1.8);
  float c = dot(normalize(d.xz + vec2(1e-5, 0.0)), normalize(s.xz + vec2(1e-5, 0.0)));
  float a = pow(acos(clamp(c, -1.0, 1.0)) / PI, 0.8);
  vec3 e = texture(uTwilight, vec3((a * 23.0 + 0.5) / 24.0, (v * 47.0 + 0.5) / 48.0, slice)).rgb;
  return pow(e, vec3(2.4)) * 2.6;
}
float air(float y) { float h = asin(clamp(y, 0.0, 1.0)) / RAD; return 1.0 / (y + 0.50572 * pow(h + 6.07995, -1.6364)); }

vec3 skyLight(vec3 d) {
  float X = air(d.y), alt = asin(clamp(d.y, 0.0, 1.0)) / RAD;
  vec3 c = vec3(0.0);
  if (uDay > 0.001) c += twilight(d, uSun, uSunSlice) * uDay;
  if (uRim > 0.001) {                       // the all-round sunset that stands under a darkened Sun
    vec3 q = normalize(vec3(uSun.x, 0.0, uSun.z) * 0.35 + vec3(d.x, 0.0, d.z)); c += twilight(d, q, uRimSlice) * uRim;
  }
  // airglow: thin overhead, thick towards the horizon, then swallowed by the air
  float vr = 1.0 / sqrt(1.0 - pow(0.9861 * cos(alt * RAD), 2.0));
  vec3 T = exp(-vec3(0.095, 0.115, 0.185) * X);
  vec2 g = d.xz / (d.y + 0.16);
  float bands = 0.92 + 0.10 * sin(g.x * 1.3 + g.y * 0.7 + 0.6 * sin(g.y * 0.9 + uTime * 0.013)) + 0.06 * sin(g.y * 2.1 - g.x * 0.8 + uTime * 0.010);
  vec3 glow = vec3(0.0027, 0.0042, 0.0033) * vr * bands * T * 1.25;
  // far-off places and dust: brown and plum low down
  float az = atan(d.x, -d.z);
  float towns = 0.75 + 0.35 * sin(az + 1.1) + 0.25 * sin(az * 2.0 - 0.7);
  glow += vec3(0.0165, 0.0112, 0.0115) * exp(-alt / 6.0) * towns + vec3(0.0052, 0.0036, 0.0050) * exp(-alt / 22.0);
  glow += vec3(0.0021, 0.0030, 0.0050);
  c += glow * uNight;
  // Milky Way
  if (uMilkyGain > 0.001) {
    vec3 j = uToJ * d;
    vec2 uv = vec2(atan(j.y, j.x) / (2.0 * PI), 0.5 - asin(clamp(j.z, -1.0, 1.0)) / PI);
    float m = textureLod(uMilky, uv, 0.0).r, w = textureLod(uMilkyWarm, uv, 0.0).r;
    m = pow(m, 1.8) * 1.6;
    c += m * uMilkyGain * mix(vec3(0.80, 0.90, 1.04), vec3(1.16, 0.94, 0.74), clamp(w * 1.25, 0.0, 1.0)) * exp(-vec3(0.17, 0.21, 0.30) * (X - 1.0));
  }
  // moonlight in the air: the same scattering as daylight, a few hundred thousand times fainter
  if (uMoonSky > 0.0001) {
    c += twilight(d, uMoon, uMoonSlice) * uMoonSky * vec3(0.92, 0.98, 1.05);
    float r = acos(clamp(dot(d, uMoon), -1.0, 1.0)) / RAD;
    c += vec3(1.0, 0.95, 0.87) * uMoonGlow * (0.30 * exp(-r / 2.6) + 0.085 * exp(-r / 8.0) + 0.022 * exp(-r / 24.0));
  }
  return c;
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 d = dirFromPlane((vUv * 2.0 - 1.0) * uHalf), c;
  if (d.y >= 0.0) c = skyLight(d);
  else {
    float dist = EYE / max(-d.y, 0.004); vec2 P = d.xz * dist;
    vec2 s = ripples(P, dist); vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), r = reflect(d, n);
    r.y = abs(r.y); c = skyLight(normalize(r)) * fresnel(dot(-d, n)) + uBody * (0.6 + 0.4 * -d.y);
  }
  if (!uFloat) c = sqrt(clamp(c / 4.0, 0.0, 1.0)) + (ign(gl_FragCoord.xy + uDither) - 0.5) / 255.0;
  outColor = vec4(c, 1.0);
}`;

// ---- pass 2: land, water, Sun, tone ----
export const sceneFrag = HEAD + VIEW + RIPPLES + LAND + `
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSky; uniform bool uFloat;
uniform vec3 uSun, uMoon, uSunColor, uMoonColor, uLight, uBody;
uniform float uDay, uSunR, uMoonR, uHidden, uMark, uDither, uTexel, uFade, uMist;
uniform vec2 uRes;
vec3 skyTex(vec2 uv) { vec3 c = texture(uSky, uv).rgb; return uFloat ? c : c * c * 4.0; }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// lay the land over a sky colour; soft = extra blur in degrees for reflections
vec3 withLand(vec3 sky, vec3 haze, float az, float alt, float soft, out float cover) {
  cover = 0.0; float real = alt; alt += uDrop; if (alt > LAND_HI - 0.5) return sky;
  float px = uPixel / RAD + soft;
  vec2 ridge = textureLod(uRidge, vec2(az / 360.0, 0.5), 0.0).rg * vec2(14.0);
  vec3 c = sky; float m;
  m = smoothstep(px, -px, alt - ridge.x);
  c = mix(c, mix(vec3(0.120, 0.150, 0.170) * uLight, haze, 0.66), m); cover = m;
  m = smoothstep(px, -px, alt - ridge.y);
  c = mix(c, mix(vec3(0.090, 0.125, 0.115) * uLight, haze, 0.46), m); cover = max(cover, m);
  vec2 uv = landUV(az, alt);
  float lod = log2(max(1.0, px * 8192.0 / 360.0 * uTexel));
  vec3 cov = textureLod(uLand, uv, lod).rgb; float tone = textureLod(uTone, uv, max(0.0, lod - 1.0)).r;
  float w = clamp(px * 14.0, 0.10, 0.5); cov = smoothstep(vec3(0.5 - w), vec3(0.5 + w), cov);
  float low = exp(-max(real, 0.0) / 1.3) * uMist;                     // breath of mist on the water
  c = mix(c, mix(vec3(0.085, 0.120, 0.070) * uLight * tone * 1.25, haze, 0.27 + 0.10 * low), cov.r);
  c = mix(c, mix(vec3(0.070, 0.105, 0.048) * uLight * tone * 1.20, haze, 0.10 + 0.16 * low), cov.g);
  c = mix(c, mix(vec3(0.050, 0.078, 0.034) * uLight * tone * 1.10, haze, 0.02 + 0.10 * low), cov.b);
  cover = max(cover, max(cov.r, max(cov.g, cov.b)));
  return c;
}
vec3 sunLook(vec3 d, out float disc) {
  float a = acos(clamp(dot(d, uSun), -1.0, 1.0)) / RAD, shown = 1.0;
  float edge = uPixel / RAD;
  disc = smoothstep(uSunR + edge, uSunR - edge, a);
  if (uHidden > 0.0) { float b = acos(clamp(dot(d, uMoon), -1.0, 1.0)) / RAD; disc *= smoothstep(uMoonR - edge, uMoonR + edge, b); }
  float up = uDay * (1.0 - uHidden * 0.985);
  vec3 c = uSunColor * up * (0.75 * exp(-a / 1.1) + 0.26 * exp(-a / 4.0) + 0.09 * exp(-a / 14.0));
  c += uSunColor * disc * mix(3.2, 14.0, smoothstep(0.10, 0.45, uSun.y)) * uDay;
  if (uHidden > 0.995) {                    // corona
    vec3 o = d - uSun; float th = atan(dot(o, vec3(0.0, 1.0, 0.0)), dot(o, cross(uSun, vec3(0.0, 1.0, 0.0))));
    float ray = 0.80 + 0.24 * sin(th * 2.0 + 0.8) + 0.09 * sin(th * 7.0 + 2.0) + 0.04 * sin(th * 13.0);
    c += vec3(0.95, 0.97, 1.0) * ray * step(uMoonR, a + edge) * 1.6 * pow(uSunR / max(a, uSunR), 3.2);
  }
  return c;
}
void main() {
  vec3 d = dirFromPlane((vUv * 2.0 - 1.0) * uHalf), c; float cover, disc;
  vec3 base = skyTex(vUv);
  if (d.y >= 0.0) {
    vec3 s = sunLook(d, disc);
    c = withLand(base + s, base + s * 0.35, azimuth(d), asin(d.y) / RAD, 0.0, cover);
    c += s * cover * 0.12 * (1.0 - disc);
    // where the Sun is, when it has been turned off
    float a = acos(clamp(dot(d, uSun), -1.0, 1.0)) / RAD, e = uPixel / RAD;
    c += vec3(1.0, 0.86, 0.66) * uMark * (1.0 - cover) * 0.34 * smoothstep(e * 1.5, 0.0, abs(a - max(uSunR * 1.25, e * 14.0)));
  } else {
    float dist = EYE / max(-d.y, 0.004); vec2 P = d.xz * dist;
    vec2 s = ripples(P, dist); vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), r = reflect(d, n); r.y = abs(r.y); r = normalize(r);
    float F = fresnel(dot(-d, n)), alt = asin(clamp(r.y, 0.0, 1.0)) / RAD;
    vec3 body = uBody * (0.6 + 0.4 * -d.y), haze = max(base - body, 0.0);
    c = withLand(haze, haze, azimuth(r), alt, 0.03 + 0.10 * smoothstep(0.0, 0.2, -d.y), cover);
    c = mix(haze, mix(c * F, c, 0.35 * exp(d.y * 14.0)), cover) + body;
    float open = 1.0 - cover;
    float a = acos(clamp(dot(r, uSun), -1.0, 1.0)) / RAD, b = acos(clamp(dot(r, uMoon), -1.0, 1.0)) / RAD;
    c += uSunColor * uDay * (1.0 - uHidden) * F * open * (9.0 * mix(0.22, 1.0, exp(d.y * 7.0)) * smoothstep(uSunR * 1.7, uSunR * 0.5, a) + 0.5 * exp(-a / 1.6) + 0.12 * exp(-a / 6.0));
    c += uMoonColor * sqrt(F) * open * (0.80 * smoothstep(uMoonR * 1.35, uMoonR * 0.45, b) + 0.05 * exp(-b / 2.2));
    c *= mix(1.0, 0.80, smoothstep(0.035, 0.0, -d.y));                 // darker right under the shore
    c += haze * 0.10 * uMist * exp(d.y * 60.0);
  }
  c = 1.0 - exp(-c * 1.25);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float n1 = ign(gl_FragCoord.xy + uDither), n2 = ign(gl_FragCoord.yx + 47.0 + uDither);
  c += (n1 + n2 - 1.0) / 255.0;
  outColor = vec4(c * uFade, 1.0);
}`;

// ---- stars and planets ----
export const starVert = HEAD + VIEW + RIPPLES + LAND + `
in vec3 aDir; in vec3 aMotion; in float aMag; in vec3 aColor; in float aSteady;
uniform mat3 uRot; uniform float uYears, uLimit, uScale, uMirror, uWash, uTwinkle, uDusk, uBoost;
uniform vec3 uMoon, uSun; uniform float uMoonR;
out vec3 vColor; out float vCore, vHalo, vStretch;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vec3 j = normalize(aDir + aMotion * uYears), h = uRot * j;
  // refraction
  float alt = asin(clamp(h.y, -1.0, 1.0)) / RAD, q = max(alt, -1.0);
  float lift = 1.02 / tan((q + 10.3 / (q + 5.11)) * RAD) / 60.0; float up = alt + lift;
  float k = cos(up * RAD) / max(cos(alt * RAD), 1e-4); h = vec3(h.x * k, sin(up * RAD), h.z * k);
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 1.0; vColor = vec3(0.0); vCore = vHalo = 0.0; vStretch = uMirror;
  if (up < 0.0) return;
  float X = 1.0 / (h.y + 0.50572 * pow(up + 6.07995, -1.6364));
  vec3 p = planeFromDir(uMirror > 0.5 ? vec3(h.x, -h.y, h.z) : h);
  if (p.z < -0.6) return;
  vec2 ndc = p.xy / uHalf; if (abs(ndc.x) > 1.06 || abs(ndc.y) > 1.06) return;
  // what stands in front of it
  float az = azimuth(h); vec2 ridge = textureLod(uRidge, vec2(az / 360.0, 0.5), 0.0).rg * 14.0;
  float open = smoothstep(-0.06, 0.06, up + uDrop - max(ridge.x, ridge.y));
  if (up + uDrop < LAND_HI - 0.5) { vec3 c = textureLod(uLand, landUV(az, up + uDrop), 0.0).rgb; open *= 1.0 - smoothstep(0.25, 0.75, max(c.r, max(c.g, c.b))); }
  if (open < 0.02) return;
  // the air dims and reddens what is low; the Moon and the last light hide what is faint
  float m = aMag + 0.19 * (X - 1.0);
  float sep = acos(clamp(dot(h, uMoon), -1.0, 1.0)) / RAD;
  if (sep < uMoonR * 0.98 && aSteady > 0.0) return;                      // behind the Moon
  float limit = uLimit - uWash * (0.55 + 1.5 * exp(-sep / 13.0) + 1.8 * exp(-sep / 4.0));
  float sunSide = dot(normalize(h.xz + 1e-5), normalize(uSun.xz + 1e-5)) * 0.5 + 0.5;
  limit -= uDusk * (sunSide * sunSide * 1.6 * exp(-up / 24.0));
  // scintillation: slow and slight overhead, quick and coloured near the horizon
  float seed = hash(dot(aDir, vec3(12.9, 78.2, 37.7)) + 3.1), t = uTime * (2.2 + 3.0 * seed) + seed * 90.0;
  float amp = uTwinkle * aSteady * min(0.045 * pow(X, 1.15), 0.50);
  float tw = sin(t * 1.9 + 2.0 * sin(t * 0.7)) * 0.6 + sin(t * 4.3 + seed * 20.0) * 0.4;
  float b = limit - m + tw * amp * 1.7;
  if (b < -0.25) return;
  vec3 col = aColor * exp(-vec3(0.010, 0.045, 0.115) * min(X - 1.0, 14.0)); col /= max(col.r, max(col.g, col.b));
  col *= 1.0 + 0.62 * amp * vec3(sin(t * 3.1), sin(t * 3.1 + 2.1), sin(t * 3.1 + 4.2)) * smoothstep(1.6, 4.0, X);
  float size = 0.66 + 0.25 * pow(max(b, 0.0), 1.18);
  float light = clamp(0.26 + 0.30 * b, 0.0, 1.0) * open * smoothstep(-0.25, 0.35, b);
  if (uMirror > 0.5) {
    vec3 d = vec3(h.x, -h.y, h.z); float dist = EYE / max(h.y, 0.004); vec2 s = ripples(d.xz * dist, dist);
    vec2 f = normalize(d.xz); vec2 g = vec2(dot(s, f), dot(s, vec2(-f.y, f.x)));
    vec3 e = normalize(d + vec3(-f.y * g.y * h.y, -g.x * 1.0, f.x * g.y * h.y) * 2.0); if (e.y > -0.004) return;
    p = planeFromDir(e); ndc = p.xy / uHalf;
    light *= pow(fresnel(h.y), 0.62) * 0.85 * (0.8 + 0.4 * tw); size *= 1.12;
    if (light < 0.02) return;
  }
  size *= uScale * uBoost; vCore = size;
  vHalo = smoothstep(4.2, 9.5, b) * 0.55; 
  float r = size * (1.9 + vHalo * 6.5) + 1.0;
  if (uMirror > 0.5) r *= 1.7;
  gl_PointSize = min(2.0 * r, 220.0); vCore = size / r * 1.0; vColor = col * light;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;
export const starFrag = HEAD + `
in vec3 vColor; in float vCore, vHalo, vStretch; out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; if (vStretch > 0.5) { q.x *= 1.9; q.y *= 0.82; }
  float r = length(q), x = r / vCore;
  float core = exp(-x * x * 1.35), halo = vHalo * (0.20 * exp(-x * 0.95) + 0.05 * exp(-x * 0.36)) * smoothstep(1.0, 0.55, r);
  vec3 c = mix(vColor, vec3(max(vColor.r, max(vColor.g, vColor.b))), core * core * 0.45) * core + vColor * halo;
  outColor = vec4(c, 0.0);
}`;

// ---- lamps in far windows ----
export const lampVert = HEAD + VIEW + RIPPLES + `
in vec4 aLamp;              // azimuth, altitude, size, bedtime
uniform float uScale, uMirror, uHour, uDark; out float vCore, vLight, vStretch;
void main() {
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 1.0; vStretch = uMirror;
  float on = smoothstep(0.02, -0.02, uHour - aLamp.w) * uDark; if (on < 0.02) return;
  float a = aLamp.x * RAD, h = aLamp.y * RAD; vec3 d = vec3(sin(a) * cos(h), sin(h), -cos(a) * cos(h));
  if (uMirror > 0.5) { d.y = -d.y; float dist = EYE / max(h, 0.006); vec2 s = ripples(d.xz * dist, dist); d.y -= dot(s, normalize(d.xz)) * 1.2; d = normalize(d); if (d.y > -0.002) return; }
  vec3 p = planeFromDir(d); if (p.z < -0.6) return;
  float size = max(aLamp.z * RAD / uPixel, 0.75 * uScale), r = size * 5.0 + 2.0;
  if (uMirror > 0.5) r *= 1.8;
  gl_PointSize = 2.0 * r; vCore = size / r; vLight = on * (uMirror > 0.5 ? 0.42 : 0.9); gl_Position = vec4(p.xy / uHalf, 0.0, 1.0);
}`;
export const lampFrag = HEAD + `
in float vCore, vLight, vStretch; out vec4 outColor;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; if (vStretch > 0.5) { q.x *= 4.2; q.y *= 0.9; }
  float x = length(q) / vCore, y = max(abs(q.x), abs(q.y) * 0.8) / vCore;
  float core = vStretch > 0.5 ? exp(-x * x * 0.5) : smoothstep(1.2, 0.8, y);
  float g = core + 0.16 * exp(-x * 0.9) * smoothstep(1.0, 0.4, length(q));
  outColor = vec4(vec3(1.0, 0.72, 0.40) * g * vLight, 0.0); }`;

// ---- the Moon ----
export const moonVert = HEAD + VIEW + `
in vec2 aPos; uniform vec3 uMoon; uniform float uMoonR; out vec2 vQ;
void main() { vec3 p = planeFromDir(uMoon); vQ = aPos * 1.08; float r = tan(uMoonR * RAD * 0.5) * 2.0;
  float grow = 2.0 / max(1.0 + p.z, 0.05); vec2 xy = p.xy + vQ * r * grow; gl_Position = p.z < -0.5 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(xy / uHalf, 0.0, 1.0); }`;
export const moonFrag = HEAD + VIEW + LAND + `
in vec2 vQ; out vec4 outColor;
uniform sampler2D uFace; uniform vec3 uMoon, uRight, uUp, uSunlight, uTint; uniform mat3 uAxes;
uniform float uMoonR, uPixel, uGain, uEarthshine; uniform vec3 uShadow; uniform vec2 uShadowR; uniform bool uEclipsed;
void main() {
  float r = length(vQ), edge = uPixel / (uMoonR * RAD); float a = smoothstep(1.0 + edge, 1.0 - edge, r); if (a <= 0.0) discard;
  vec2 q = vQ * min(1.0, 0.999 / max(r, 1e-4)); float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 flat3 = q.x * uRight + q.y * uUp, n = flat3 - z * uMoon, b = n * uAxes;
  vec2 uv = vec2(atan(b.y, b.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(b.z, -1.0, 1.0)) / PI);
  float px = 2.0 * edge * 512.0 / PI; float alb = textureLod(uFace, uv, log2(max(px, 1.0))).r; alb = pow(alb, 1.7) * 1.18;
  float mu0 = dot(n, uSunlight), lit = smoothstep(-0.015, 0.09, mu0) * (2.0 * max(mu0, 0.0) / (max(mu0, 0.0) + z * 0.9 + 0.10));
  lit = min(lit, 1.15);
  vec3 c = vec3(1.0, 0.975, 0.925) * alb * lit;
  if (uEclipsed) {
    float s = length(flat3 - uShadow); float pen = smoothstep(uShadowR.y, uShadowR.x, s), um = smoothstep(uShadowR.x + 0.05, uShadowR.x - 0.10, s);
    c *= mix(1.0, 0.45, pen); c = mix(c, alb * lit * mix(vec3(0.30, 0.085, 0.040), vec3(0.42, 0.30, 0.26), smoothstep(uShadowR.x * 0.45, uShadowR.x, s)) * 0.75, um);
  }
  c += vec3(0.62, 0.74, 0.95) * alb * uEarthshine * (1.0 - smoothstep(-0.1, 0.1, mu0));
  c *= uTint * uGain;
  vec3 d = normalize(uMoon + (flat3) * uMoonR * RAD); float alt = asin(clamp(d.y, -1.0, 1.0)) / RAD + uDrop, az = azimuth(d);
  vec2 ridge = textureLod(uRidge, vec2(az / 360.0, 0.5), 0.0).rg * 14.0; float pe = uPixel / RAD;
  float open = smoothstep(-pe, pe, alt - max(ridge.x, ridge.y));
  if (alt < LAND_HI - 0.5) { vec3 k = textureLod(uLand, landUV(az, alt), 0.0).rgb; open *= 1.0 - smoothstep(0.3, 0.7, max(k.r, max(k.g, k.b))); }
  c = 1.0 - exp(-c * 1.7); c = pow(c, vec3(1.0 / 2.2));
  // bright ground covers what is behind it; the dark side only adds to the air in front, and so is never darker than the sky
  outColor = vec4(c, clamp(max(c.r, max(c.g, c.b)) * 1.15, 0.0, 1.0)) * a * open;
}`;

// ---- constellation lines, meteors ----
export const lineVert = HEAD + VIEW + `
in vec2 aStrip;             // position along 0..1, side -1..1
in vec3 aFrom, aTo; in float aFigure;
uniform mat3 uRot; uniform vec2 uRes; uniform float uWidth, uGap; uniform float uShown[88];
out float vSide, vA, vT;
vec3 lift(vec3 h) { float alt = asin(clamp(h.y, -1.0, 1.0)) / RAD, q = max(alt, -1.0), up = alt + 1.02 / tan((q + 10.3 / (q + 5.11)) * RAD) / 60.0; float k = cos(up * RAD) / max(cos(alt * RAD), 1e-4); return vec3(h.x * k, sin(up * RAD), h.z * k); }
void main() {
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0); vSide = aStrip.y; vA = uShown[int(aFigure + 0.5)]; vT = 0.0;
  if (vA < 0.004) return;
  float w = acos(clamp(dot(aFrom, aTo), -1.0, 1.0)), g = min(uGap / w, 0.3), grow = 0.30 + 0.70 * smoothstep(0.0, 0.8, vA);
  float mid = 0.5, t = mid + (aStrip.x - mid) * (1.0 - 2.0 * g) * grow, dt = 0.01;
  float s = sin(w);
  vec3 a = lift(uRot * ((sin((1.0 - t) * w) * aFrom + sin(t * w) * aTo) / s)), b = lift(uRot * ((sin((1.0 - t - dt) * w) * aFrom + sin((t + dt) * w) * aTo) / s));
  vec3 p = planeFromDir(a), q = planeFromDir(b); if (min(p.z, q.z) < -0.35) vA = 0.0;            // behind the view: keep the shape, lose the ink
  vec2 dir = normalize((q.xy - p.xy) / uHalf * uRes + 1e-6), off = vec2(-dir.y, dir.x) * aStrip.y * uWidth;
  vA *= smoothstep(-0.2, 1.5, asin(clamp(a.y, -1.0, 1.0)) / RAD);
  gl_Position = vec4(p.xy / uHalf + off * 2.0 / uRes, 0.0, 1.0); vT = aStrip.x;
}`;
export const lineFrag = HEAD + `
in float vSide, vA, vT; out vec4 outColor; uniform vec3 uColor;
void main() { float a = smoothstep(1.0, 0.25, abs(vSide)) * vA; outColor = vec4(uColor * a, 0.0); }`;

export const meteorVert = HEAD + VIEW + `
in vec2 aStrip; uniform vec3 uFromDir, uToDir; uniform vec2 uRes; uniform float uWidth; out float vSide, vT;
void main() { vec3 a = normalize(mix(uFromDir, uToDir, aStrip.x)), b = normalize(mix(uFromDir, uToDir, aStrip.x + 0.02)); vec3 p = planeFromDir(a), q = planeFromDir(b);
  vec2 dir = normalize((q.xy - p.xy) / uHalf * uRes + 1e-6), off = vec2(-dir.y, dir.x) * aStrip.y * uWidth; vSide = aStrip.y; vT = aStrip.x;
  gl_Position = (p.z < -0.3 || a.y < 0.0) ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(p.xy / uHalf + off * 2.0 / uRes, 0.0, 1.0); }`;
export const meteorFrag = HEAD + `
in float vSide, vT; out vec4 outColor; uniform float uAlpha;
void main() { float t = pow(vT, 2.2), a = exp(-vSide * vSide * (9.0 - 6.0 * t)) * t * smoothstep(1.0, 0.975, vT) * uAlpha; outColor = vec4(mix(vec3(0.55, 0.85, 0.72), vec3(1.0, 0.98, 0.93), t) * a, 0.0); }`;
