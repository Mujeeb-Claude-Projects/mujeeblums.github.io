// WebGL2 drawing of the scene. Nothing here knows about nights or people: it is given a sky, a view and a few dials.

import * as G from './shaders.js';
import { RAD, DEG, dot, cross, norm, transpose, mulMV, refract, altOf, azOf, airmass, clamp, smooth, moonBrightness } from './astro.js';

export const SUN_SLICES = [-19, -18, -17, -16, -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4.5, -4, -3.5, -3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 10, 12, 15, 19, 24, 30, 38, 48, 60, 75, 90];
const NS = SUN_SLICES.length, NV = 48, NA = 24;
const S_TOTAL = 2.4;          // faintest star that a total eclipse uncovers
/** Faintest star the eye can find with the Sun at an altitude (degrees). */
const REACH = [[-18, 6.5], [-15, 5.9], [-12, 4.8], [-9, 3.3], [-6, 1.5], [-3, -0.6], [0, -2.6], [6, -3.7], [90, -4.0]];
export function reach(alt) { for (let i = 0; i < REACH.length - 1; i++) { const [a, m] = REACH[i], [b, n] = REACH[i + 1]; if (alt <= a) return m; if (alt < b) return m + (n - m) * (alt - a) / (b - a); } return -4; }
export function sliceFor(alt) {
  const a = clamp(alt, SUN_SLICES[0], 90); let i = 0; while (i < NS - 2 && SUN_SLICES[i + 1] < a) i++;
  return (i + (a - SUN_SLICES[i]) / (SUN_SLICES[i + 1] - SUN_SLICES[i]) + 0.5) / NS;
}

/** The baked twilight table, for the processor's use: colour (linear) at view altitude, angle from the Sun, Sun altitude. */
export class Twilight {
  constructor(bytes) { this.b = bytes; }
  at(alt, fromSun, sunAlt, out = [0, 0, 0]) {
    const z = sliceFor(sunAlt) * NS - 0.5, v = Math.pow(clamp(alt, 0, 90) / 90, 1 / 1.8) * (NV - 1), a = Math.pow(clamp(fromSun, 0, 180) / 180, 0.8) * (NA - 1);
    const z0 = Math.floor(z), v0 = Math.min(NV - 2, Math.floor(v)), a0 = Math.min(NA - 2, Math.floor(a)), z1 = Math.min(NS - 1, z0 + 1);
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (const [zi, zw] of [[z0, 1 - z + z0], [z1, z - z0]]) for (const [vi, vw] of [[v0, 1 - v + v0], [v0 + 1, v - v0]]) for (const [ai, aw] of [[a0, 1 - a + a0], [a0 + 1, a - a0]])
        if (zw * vw * aw) s += zw * vw * aw * this.b[((zi * NV + vi) * NA + ai) * 4 + c];
      out[c] = Math.pow(s / 255, 2.4) * 2.6;
    }
    return out;
  }
}

/** Colour index B-V to a gentle, believable star colour. */
export function starColor(bv) {
  const x = clamp(bv, -0.4, 2.0), T = 4600 * (1 / (0.92 * x + 1.7) + 1 / (0.92 * x + 0.62)), t = T / 100;      // Ballesteros 2012
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = [r, g, b].map(v => Math.pow(clamp(v, 0, 255) / 255, 1.25)), m = Math.max(...c);
  return c.map(v => v / m);
}

const PLANET_COLOR = { Mercury: [1, 0.93, 0.84], Venus: [1, 0.985, 0.92], Mars: [1, 0.66, 0.42], Jupiter: [1, 0.95, 0.84], Saturn: [1, 0.90, 0.68] };

export class Renderer {
  static reachOf(alt) { return reach(alt); }
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.dprCap = 2; this.skyScale = 0.5; this.w = this.h = 0;
    this.rings = new Float32Array(16); this.shown = new Float32Array(88); this.starCount = 0; this.faintCount = 0; this.lampCount = 0;
    this.programs = {
      sky: this.program(G.fullscreen, G.skyFrag), scene: this.program(G.fullscreen, G.sceneFrag),
      star: this.program(G.starVert, G.starFrag), lamp: this.program(G.lampVert, G.lampFrag),
      moon: this.program(G.moonVert, G.moonFrag), line: this.program(G.lineVert, G.lineFrag), meteor: this.program(G.meteorVert, G.meteorFrag),
    };
    this.tri = this.vao(this.programs.sky, { aPos: [new Float32Array([-1, -1, 3, -1, -1, 3]), 2] });
    this.triScene = this.vao(this.programs.scene, { aPos: [new Float32Array([-1, -1, 3, -1, -1, 3]), 2] });
    this.quad = this.vao(this.programs.moon, { aPos: [new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2] });
    const strip = []; for (let i = 0; i <= 14; i++) strip.push(i / 14, -1, i / 14, 1);
    this.strip = new Float32Array(strip);
    this.meteorVao = this.vao(this.programs.meteor, { aStrip: [this.strip, 2] });
    this.planetBuf = new Float32Array(5 * 8);
    this.planetGl = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.planetGl); gl.bufferData(gl.ARRAY_BUFFER, this.planetBuf, gl.DYNAMIC_DRAW);
    this.planetVao = gl.createVertexArray(); gl.bindVertexArray(this.planetVao);
    this.pointer(this.programs.star, 'aDir', 3, gl.FLOAT, false, 32, 0); this.pointer(this.programs.star, 'aMag', 1, gl.FLOAT, false, 32, 12); this.pointer(this.programs.star, 'aColor', 3, gl.FLOAT, false, 32, 16); this.pointer(this.programs.star, 'aSteady', 1, gl.FLOAT, false, 32, 28);
    gl.bindVertexArray(null);
    this.placeholders();
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); s.src = src; (p.parts ||= []).push(s); }
    gl.linkProgram(p); p.u = {}; return p;
  }
  /** Finish linking lazily, so that the browser can compile the programs side by side. */
  use(p) {
    const gl = this.gl;
    if (!p.ready) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + p.parts.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); p.u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
      p.ready = true;
    }
    gl.useProgram(p); return p.u;
  }
  pointer(p, name, size, type, normalized, stride, offset, divisor = 0) {
    const gl = this.gl, at = gl.getAttribLocation(p, name); if (at < 0) return;
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, normalized, stride, offset); if (divisor) gl.vertexAttribDivisor(at, divisor);
  }
  vao(p, attrs) {
    const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v);
    for (const [name, [data, size, type = gl.FLOAT, normalized = false, divisor = 0]] of Object.entries(attrs)) {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); this.pointer(p, name, size, type, normalized, 0, 0, divisor);
    }
    gl.bindVertexArray(null); return v;
  }
  texture(unitName, { wrapS, wrapT, min, mag, target }) {
    const gl = this.gl, t = gl.createTexture(), k = target || gl.TEXTURE_2D; gl.bindTexture(k, t);
    gl.texParameteri(k, gl.TEXTURE_WRAP_S, wrapS ?? gl.CLAMP_TO_EDGE); gl.texParameteri(k, gl.TEXTURE_WRAP_T, wrapT ?? gl.CLAMP_TO_EDGE);
    gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, min ?? gl.LINEAR); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, mag ?? gl.LINEAR);
    if (this[unitName]) gl.deleteTexture(this[unitName]); this[unitName] = t; return t;
  }
  placeholders() {
    const gl = this.gl, black = new Uint8Array([0, 0, 0, 255]);
    for (const n of ['texMilky', 'texWarm', 'texFace', 'texLand', 'texTone']) { this.texture(n, {}); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, black); }
    this.texture('texRidge', { wrapS: gl.REPEAT }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, 1, 1, 0, gl.RG, gl.FLOAT, new Float32Array([0.08, 0.05]));
    this.texture('texTwilight', { target: gl.TEXTURE_3D }); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, black);
  }

  // ---------- material ----------
  setTwilight(bytes) {
    const gl = this.gl; this.twilight = new Twilight(bytes);
    this.texture('texTwilight', { target: gl.TEXTURE_3D }); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, NA, NV, NS, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  }
  setImage(name, image, repeat = true) {
    const gl = this.gl; this.texture(name, { wrapS: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR });
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
  }
  setLand(land) {
    const gl = this.gl;
    for (const [name, img] of [['texLand', land.cover], ['texTone', land.tone]]) {
      this.texture(name, { wrapS: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR }); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    }
    this.landTexel = land.cover.width / 8192;
    this.texture('texRidge', { wrapS: gl.REPEAT }); const f = Float32Array.from(land.heights.data, v => v / 65535);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, land.heights.width, 1, 0, gl.RG, gl.FLOAT, f);
    this.lampVao = this.vao(this.programs.lamp, { aLamp: [new Float32Array(land.lamps.flat()), 4] }); this.lampCount = land.lamps.length;
    land.cover.width = land.tone.width = 1;                  // give the memory back
  }
  starVao(pos, pm, mag, bv) {
    const gl = this.gl, n = mag.length, col = new Uint8Array(n * 3), m = new Float32Array(n);
    for (let i = 0; i < n; i++) { const c = starColor(bv[i] / 100 - 0.5); for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.round(c[k] * 255); m[i] = mag[i] / 1000; }
    const at = { aDir: [pos, 3, gl.SHORT, true], aMag: [m, 1], aColor: [col, 3, gl.UNSIGNED_BYTE, true] };
    // motion: milliarcseconds a year become radians a year times 32767 * 0.0001 (see uYears)
    if (pm) at.aMotion = [pm, 3, gl.SHORT, true];
    return this.vao(this.programs.star, at);
  }
  setStars(s) { this.stars = this.starVao(s.pos, s.pm, s.mag, s.bv); this.starCount = s.mag.length; this.starMags = s.mag; }
  setFaintStars(s) { this.faint = this.starVao(s.pos, null, s.mag, s.bv); this.faintCount = s.mag.length; this.faintMags = s.mag; }
  setFigures(segments) {                                       // [{ a, b, figure }]
    const gl = this.gl, from = [], to = [], fig = [];
    for (const s of segments) { from.push(...s.a); to.push(...s.b); fig.push(s.figure); }
    this.lineVao = this.vao(this.programs.line, { aStrip: [this.strip, 2], aFrom: [new Float32Array(from), 3, gl.FLOAT, false, 1], aTo: [new Float32Array(to), 3, gl.FLOAT, false, 1], aFigure: [new Float32Array(fig), 1, gl.FLOAT, false, 1] });
    this.lineCount = segments.length;
  }

  // ---------- size ----------
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap), w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    const sw = Math.ceil(w * this.skyScale), sh = Math.ceil(h * this.skyScale);
    if (w === this.w && h === this.h && sw === this.sw) return;
    const gl = this.gl; Object.assign(this, { w, h, sw, sh, dpr, cssW, cssH }); this.canvas.width = w; this.canvas.height = h;
    this.texture('texSky', {}); const f = this.float;
    gl.texImage2D(gl.TEXTURE_2D, 0, f ? gl.RGBA16F : gl.RGBA8, sw, sh, 0, gl.RGBA, f ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    this.fbo ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texSky, 0);
    if (f && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.float = false; this.w = 0; this.resize(cssW, cssH); return; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  bind(unit, tex, loc, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); }

  /**
   * Work out how bright everything is. `dial` holds what the page controls:
   *   daylight 0..1 (the Sun turned down), rim (sunset ring while it darkens), sunAlt (the altitude used for the daylight),
   *   limit (magnitudes added to or taken from what the eye can reach), glow (0..1 overall reveal of the night)
   */
  light(sky, dial) {
    const L = this.L ||= {}, tw = this.twilight, sun = refract(sky.sun), moon = refract(sky.moon);
    const sunAlt = dial.sunAlt ?? sky.sunAlt, hid = sky.sunHidden || 0;
    const day = dial.daylight * (hid > 0 ? Math.pow(Math.max(0, 1 - hid), 0.22) * 0.9 + 0.1 * (1 - hid) : 1);
    const rim = Math.max(dial.rim || 0, hid > 0.97 ? smooth(0.97, 1, hid) * 0.55 : 0);
    L.sun = sun; L.moon = moon; L.sunSlice = sliceFor(sunAlt); L.day = day; L.rim = rim; L.rimSlice = sliceFor(-6.2);
    // how much daylight is about, 0 = astronomical night, 1 = broad day
    const zen = tw.at(60, 90, sunAlt), lum = (0.2126 * zen[0] + 0.7152 * zen[1] + 0.0722 * zen[2]) * day; L.lum = lum;
    // Moon
    const mAlt = altOf(moon), phase = moonBrightness(sky.moonPhaseAngle) * (sky.lunar ? 1 - 0.985 * smooth(0, 1, sky.lunar.depth) : 1);
    const mUp = smooth(-0.8, 3, mAlt), mT = Math.exp(-0.16 * (Math.min(airmass(Math.max(mAlt, 0)), 30) - 1));
    L.moonAlt = mAlt; L.moonSlice = sliceFor(Math.max(mAlt, -3)); L.moonSky = 0.030 * Math.pow(phase, 0.85) * mUp * (0.4 + 0.6 * mT) * dial.glow; L.moonGlow = 0.16 * Math.pow(phase, 0.62) * mUp * mT * dial.glow / (1 + 24 * lum);
    const mx = Math.min(airmass(Math.max(mAlt, -0.3)), 32) - 1; L.moonTint = [Math.exp(-0.022 * mx), Math.exp(-0.055 * mx), Math.exp(-0.115 * mx)];
    L.moonColor = L.moonTint.map((v, i) => v * [1, 0.95, 0.86][i] * Math.pow(phase, 0.7) * dial.glow * 1.1 / (1 + 10 * lum));
    // Sun
    const sx = Math.min(airmass(Math.max(altOf(sun), -0.4)), 34); L.sunColor = [1.0 * Math.exp(-0.012 * sx), 0.97 * Math.exp(-0.052 * sx), 0.93 * Math.exp(-0.125 * sx)];
    L.sunUp = smooth(-1.2, 0.8, altOf(sun)) * (sunAlt < sky.sunAlt - 2 ? 0 : 1);
    // what the eye can reach: 6.5 on a moonless night, less and less through twilight, about -4 at noon
    const natural = reach(sunAlt), eye = Math.min(6.5 - (6.5 - natural) * Math.pow(day, 0.34), hid > 0.9 && dial.daylight > 0.5 ? S_TOTAL : 9);
    L.wash = 1.05 * Math.pow(phase, 0.45) * mUp * (0.5 + 0.5 * mT); L.limit = eye + (dial.limit || 0); L.dusk = clamp(lum * 60, 0, 1);
    L.night = dial.glow * clamp(1 - lum * 6, 0.0, 1); L.milky = 0.128 * dial.glow * Math.exp(-lum * 260) * (1 - 0.86 * clamp(Math.pow(phase, 0.45) * mUp, 0, 1)) * smooth(2.5, 6.2, eye + Math.min(0, dial.limit || 0));
   
    L.earthshine = 0.016 * Math.pow(1 - sky.moonLit, 2) * (1 - clamp(lum * 14, 0, 1));
    // light falling on the land
    const hor = tw.at(8, 60, sunAlt), up = tw.at(45, 110, sunAlt), direct = L.sunUp * Math.pow(Math.max(0, sun[1]), 0.45) * day * (1 - hid);
    const mdir = L.moonSky / 0.03 * 0.10 * (0.3 + 0.7 * Math.max(0, moon[1]));
    L.light = [0, 1, 2].map(i => (hor[i] * 0.40 + up[i] * 0.85) * day + direct * 2.1 * L.sunColor[i] + mdir * [0.80, 0.94, 1.10][i] + 0.012 * dial.glow * [0.9, 1, 1][i] + rim * [0.10, 0.075, 0.075][i]);
    L.body = [0.014, 0.036, 0.036].map((v, i) => v * (up[i] * 1.6 * day + direct * 0.9 + mdir * 0.35) + [0.0012, 0.0019, 0.0021][i] * dial.glow);
    L.dark = clamp(1.15 - lum * 9, 0, 1);
    return L;
  }

  // ---------- one picture ----------
  draw(view, sky, dial, time) {
    const gl = this.gl, L = this.light(sky, dial), P = this.programs, u0 = [view.half[0], view.half[1]], pixel = view.pixel / this.dpr;
    const rot = new Float32Array(sky.rot), toJ = new Float32Array(transpose(sky.rot)), cam = view.cam, dith = (this.tick = ((this.tick || 0) + 1) % 64) * 5.588238;
    const common = u => { gl.uniformMatrix3fv(u.uCam, false, cam); gl.uniform2f(u.uHalf, u0[0], u0[1]); if (u.uTime) gl.uniform1f(u.uTime, time); if (u.uPixel) gl.uniform1f(u.uPixel, pixel); if (u.uRing) gl.uniform4fv(u.uRing, this.rings); };
    const landU = (u, from) => { this.bind(from, this.texLand, u.uLand); if (u.uTone) this.bind(from + 1, this.texTone, u.uTone); this.bind(from + 2, this.texRidge, u.uRidge); gl.uniform1f(u.uDrop, dial.drop || 0); };
    gl.disable(gl.BLEND);

    // sky light, small
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.sw, this.sh);
    let u = this.use(P.sky); common(u); gl.uniform1f(u.uPixel, pixel / this.skyScale);
    this.bind(0, this.texTwilight, u.uTwilight, gl.TEXTURE_3D); this.bind(1, this.texMilky, u.uMilky); this.bind(2, this.texWarm, u.uMilkyWarm);
    gl.uniformMatrix3fv(u.uToJ, false, toJ); gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uMoon, L.moon); gl.uniform1f(u.uSunSlice, L.sunSlice); gl.uniform1f(u.uMoonSlice, L.moonSlice);
    gl.uniform1f(u.uDay, L.day); gl.uniform1f(u.uRim, L.rim); gl.uniform1f(u.uRimSlice, L.rimSlice); gl.uniform1f(u.uMoonSky, L.moonSky); gl.uniform1f(u.uMoonGlow, L.moonGlow); gl.uniform1f(u.uMilkyGain, L.milky); gl.uniform1f(u.uNight, L.night);
    gl.uniform3fv(u.uBody, L.body); gl.uniform1i(u.uFloat, this.float ? 1 : 0); gl.uniform1f(u.uDither, dith);
    gl.bindVertexArray(this.tri); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // land, water, Sun
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    const cssPerDeg = RAD / (view.pixel);                       // css pixels per degree near the centre
    // Sun and Moon are drawn larger than life when zoomed out. Close together, they share one scale and the gap between
    // them is stretched by the same amount, so that an eclipse looks the way it did.
    const near = 1 - smooth(1.5, 5, sky.sunMoonSep), sunR = Math.max(sky.sunRadius, 8.5 / cssPerDeg + sky.sunRadius * 0.4), alone = Math.max(sky.moonRadius, 10.5 / cssPerDeg + sky.moonRadius * 0.45), kin = sunR / sky.sunRadius, moonR = alone + (sky.moonRadius * kin - alone) * near;
    if (near > 0) L.moon = norm([0, 1, 2].map(i => L.moon[i] + (L.moon[i] - L.sun[i]) * (kin - 1) * near));
    this.moonShownRadius = moonR; this.sunShownRadius = sunR;
    u = this.use(P.scene); common(u); this.bind(0, this.texSky, u.uSky); landU(u, 1); gl.uniform1i(u.uFloat, this.float ? 1 : 0);
    gl.uniform3fv(u.uSun, L.sun); gl.uniform3fv(u.uMoon, L.moon); gl.uniform3fv(u.uSunColor, L.sunColor); gl.uniform3fv(u.uMoonColor, L.moonColor); gl.uniform3fv(u.uLight, L.light); gl.uniform3fv(u.uBody, L.body);
    gl.uniform1f(u.uDay, L.day * L.sunUp); gl.uniform1f(u.uSunR, sunR); gl.uniform1f(u.uMoonR, moonR); gl.uniform1f(u.uHidden, sky.sunHidden); gl.uniform1f(u.uMark, dial.mark || 0); gl.uniform1f(u.uDither, dith); gl.uniform1f(u.uTexel, this.landTexel || 1); gl.uniform1f(u.uFade, dial.fade ?? 1); gl.uniform1f(u.uMist, dial.mist ?? 1); gl.uniform2f(u.uRes, this.w, this.h);
    gl.bindVertexArray(this.triScene); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    // constellation figures under the stars
    let any = 0; for (let i = 0; i < 88; i++) any = Math.max(any, this.shown[i]);
    if (any > 0.004 && this.lineVao) {
      u = this.use(P.line); common(u); gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform2f(u.uRes, this.w, this.h); gl.uniform1f(u.uWidth, 0.95 * this.dpr); gl.uniform1f(u.uGap, 0.004 + 6.5 * view.pixel); gl.uniform1fv(u.uShown, this.shown);
      const v = 0.36 + 0.2 * clamp(L.lum * 8, 0, 1); gl.uniform3f(u.uColor, v * 0.80, v * 0.98, v * 0.90); gl.bindVertexArray(this.lineVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 30, this.lineCount);
    }
    // stars, then their reflections
    if (this.stars) {
      u = this.use(P.star); common(u); landU(u, 1); gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform3fv(u.uMoon, L.moon); gl.uniform3fv(u.uSun, L.sun);
      const zoom = clamp(Math.pow(95 / view.fov, 0.42), 0.9, 1.6), more = clamp((78 - view.fov) / 40, 0, 1) * 1.6;
      gl.uniform1f(u.uLimit, L.limit + more); gl.uniform1f(u.uMoonR, altOf(L.moon) > -3 ? moonR : -1); gl.uniform1f(u.uWash, L.wash); gl.uniform1f(u.uDusk, L.dusk); gl.uniform1f(u.uScale, this.dpr); gl.uniform1f(u.uBoost, zoom * (dial.starSize || 1)); gl.uniform1f(u.uTwinkle, dial.twinkle ?? 1);
      // 1 mas = 4.8481e-9 rad; attributes arrive divided by 32767, positions too
      gl.uniform1f(u.uYears, (sky.ms - 946728000000) / 31557600000 * 4.8481368e-9 * 32767);
      this.reach = L.limit + more; const lim = (L.limit + more + 0.3) * 1000, count = upTo(this.starMags, lim), mirror = upTo(this.starMags, Math.min(lim, 4300));
      const at = this.gl.getAttribLocation(P.star, 'aSteady'), am = this.gl.getAttribLocation(P.star, 'aMotion');
      for (const m of [0, 1]) {
        gl.uniform1f(u.uMirror, m); gl.bindVertexArray(this.stars); gl.vertexAttrib1f(at, 1); if (m ? mirror : count) gl.drawArrays(gl.POINTS, 0, m ? mirror : count);
        if (!m && this.faint && more > 0) { const n = upTo(this.faintMags, lim); if (n) { gl.bindVertexArray(this.faint); gl.vertexAttrib1f(at, 1); gl.vertexAttrib3f(am, 0, 0, 0); gl.drawArrays(gl.POINTS, 0, n); } }
        if (!m) sky.planets.forEach((p, i) => { this.planetBuf.set(p.j, i * 8); this.planetBuf[i * 8 + 3] = p.mag; this.planetBuf.set(PLANET_COLOR[p.name], i * 8 + 4); this.planetBuf[i * 8 + 7] = 0.28; });
        gl.bindVertexArray(this.planetVao); if (!m) { gl.bindBuffer(gl.ARRAY_BUFFER, this.planetGl); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.planetBuf); } gl.vertexAttrib3f(am, 0, 0, 0); gl.drawArrays(gl.POINTS, 0, 5);
      }
    }
    // meteor
    if (dial.meteor) {
      u = this.use(P.meteor); common(u); const m = dial.meteor; gl.uniform3fv(u.uFromDir, m.tail); gl.uniform3fv(u.uToDir, m.head); gl.uniform2f(u.uRes, this.w, this.h); gl.uniform1f(u.uWidth, 2.6 * this.dpr * m.size); gl.uniform1f(u.uAlpha, m.alpha);
      gl.bindVertexArray(this.meteorVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 30);
    }
    // Moon over the stars it hides
    if (altOf(L.moon) > -3 && dial.glow > 0.01 && !(sky.sunHidden > 0)) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = this.use(P.moon); common(u); landU(u, 1); this.bind(0, this.texFace, u.uFace);
      const m = L.moon, f = this.screenFrame(view, m);
      gl.uniform3fv(u.uMoon, m); gl.uniform3fv(u.uRight, f.right); gl.uniform3fv(u.uUp, f.up); gl.uniform3fv(u.uSunlight, this.follow(sky.moon, m, sky.moonLight)); gl.uniform3fv(u.uTint, L.moonTint);
      const ax = [0, 3, 6].flatMap(i => this.follow(sky.moon, m, [sky.moonAxes[i], sky.moonAxes[i + 1], sky.moonAxes[i + 2]])); gl.uniformMatrix3fv(u.uAxes, false, ax);
      gl.uniform1f(u.uMoonR, moonR); gl.uniform1f(u.uGain, dial.glow * (1 - 0.52 * clamp(L.lum * 5, 0, 1))); gl.uniform1f(u.uEarthshine, L.earthshine);
      gl.uniform1i(u.uEclipsed, sky.lunar ? 1 : 0); if (sky.lunar) { gl.uniform3fv(u.uShadow, sky.lunar.off); gl.uniform2f(u.uShadowR, sky.lunar.umbra, sky.lunar.penumbra); }
      gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.ONE, gl.ONE);
    }
    // lamps
    if (this.lampCount && L.dark > 0.02 && !(dial.drop > 0.02)) {
      u = this.use(P.lamp); common(u); gl.uniform1f(u.uScale, this.dpr); gl.uniform1f(u.uHour, dial.hour ?? 22); gl.uniform1f(u.uDark, L.dark * (dial.fade ?? 1)); gl.bindVertexArray(this.lampVao);
      for (const m of [0, 1]) { gl.uniform1f(u.uMirror, m); gl.drawArrays(gl.POINTS, 0, this.lampCount); }
    }
    gl.bindVertexArray(null);
  }
  /** World directions that point right and up on the screen at a place in the sky. */
  screenFrame(view, d) {
    const c = view.cam, R = [c[0], c[1], c[2]], U = [c[3], c[4], c[5]], F = [c[6], c[7], c[8]], x = dot(d, R), y = dot(d, U), z = dot(d, F), k = 1 / (1 + z);
    // stereographic projection is a rotation from the view axis: carry the screen axes along the great circle to d
    const carry = v => { const s = dot(v, d) * k; return [0, 1, 2].map(i => v[i] - s * (d[i] + F[i])); };
    return { right: norm(carry(R)), up: norm(carry(U)), x, y };
  }
  /** Turn v by the small rotation that refraction gave to direction a. */
  follow(a, b, v) { const ax = cross(a, b), c = dot(a, b), k = 1 / (1 + c), d = dot(ax, v), t = cross(ax, v); return [0, 1, 2].map(i => v[i] * c + t[i] + ax[i] * d * k); }
}

/** How many of a list sorted from bright to faint are no fainter than a limit (in millimagnitudes). */
export function upTo(mags, limit) { let lo = 0, hi = mags.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (mags[mid] <= limit) lo = mid + 1; else hi = mid; } return lo; }

// ---------- the view ----------
export class View {
  constructor() { this.az = 180; this.alt = 22; this.fov = 100; this.half = [1, 1]; this.cam = new Float32Array(9); this.w = 400; this.h = 800; this.shift = 0; }
  update(w, h) {
    this.w = w; this.h = h; const big = 2 * Math.tan(this.fov * RAD / 4), long = Math.max(w, h);
    this.half[0] = big * w / long; this.half[1] = big * h / long; this.pixel = big * 2 / long;             // radians per css pixel at the centre
    const a = this.az * RAD, p = this.alt * RAD, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p);
    this.cam.set([ca, 0, sa, -sa * sp, cp, ca * sp, sa * cp, sp, -ca * cp]);
    return this;
  }
  /** Direction to css pixels; null when behind the view. */
  project(d) {
    const c = this.cam, x = c[0] * d[0] + c[1] * d[1] + c[2] * d[2], y = c[3] * d[0] + c[4] * d[1] + c[5] * d[2], z = c[6] * d[0] + c[7] * d[1] + c[8] * d[2];
    if (z < -0.6) return null; const k = 2 / (1 + z);
    return { x: (x * k / this.half[0] * 0.5 + 0.5) * this.w, y: (0.5 - y * k / this.half[1] * 0.5) * this.h, z };
  }
  /** Css pixels to direction. */
  unproject(px, py) {
    const x = (px / this.w * 2 - 1) * this.half[0], y = (1 - py / this.h * 2) * this.half[1], r2 = x * x + y * y, k = 4 / (4 + r2), f = (4 - r2) / (4 + r2), c = this.cam;
    return [c[0] * x * k + c[3] * y * k + c[6] * f, c[1] * x * k + c[4] * y * k + c[7] * f, c[2] * x * k + c[5] * y * k + c[8] * f];
  }
}
