/* WebGL2 plumbing: context, textures, a batched sprite drawer and a bendable "puppet" quad.
   Everything on screen goes through one canvas, so hair, faces, tools and props can be layered freely. */

export function getGL(canvas) {
  return canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance',
  });
}

export function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src.trim());
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

/** Upload a canvas (or image) as a premultiplied texture. */
export function canvasTexture(gl, src, tex, mip = false) {
  const fresh = !tex;
  tex = tex || gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (fresh) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  }
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

/**
 * A drawing turned into a texture. `draw(ctx)` paints in the sprite's own units inside the box
 * x0..x1, y0..y1; `density` is pixels per unit.
 */
export class Sprite {
  constructor(gl, box, density, draw, mip = true) {
    [this.x0, this.y0, this.x1, this.y1] = box;
    this.w = this.x1 - this.x0; this.h = this.y1 - this.y0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(1, Math.ceil(this.w * density));
    this.canvas.height = Math.max(1, Math.ceil(this.h * density));
    this.density = density; this.gl = gl; this.mip = mip; this.tex = null;
    this.ctx = this.canvas.getContext('2d');
    if (draw) this.paint(draw);
  }
  paint(draw) {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const kx = this.canvas.width / this.w, ky = this.canvas.height / this.h;
    c.setTransform(kx, 0, 0, ky, -this.x0 * kx, -this.y0 * ky);
    draw(c);
    this.tex = canvasTexture(this.gl, this.canvas, this.tex, this.mip);
    return this;
  }
  /** Forget the pixels but keep the texture (saves memory for drawings that never change). */
  freeze() { this.canvas.width = this.canvas.height = 1; return this; }
  free() { if (this.tex) this.gl.deleteTexture(this.tex); this.tex = null; }
}

const SPRITE_VS = `#version 300 es
layout(location=0) in vec4 aM;   // a b c d
layout(location=1) in vec4 aP;   // e f w h
layout(location=2) in vec4 aUV;
layout(location=3) in vec4 aCol; // rgb multiply, alpha
layout(location=4) in vec4 aMix; // rgb, amount: paint the shape in one colour
uniform vec4 uView;              // clip = world*xy + zw
out vec2 vUV; out vec4 vCol; out vec4 vMix;
void main(){
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 l = q * aP.zw;
  vec2 w = vec2(aM.x*l.x + aM.z*l.y, aM.y*l.x + aM.w*l.y) + aP.xy;
  vUV = mix(aUV.xy, aUV.zw, q); vCol = aCol; vMix = aMix;
  gl_Position = vec4(w*uView.xy + uView.zw, 0., 1.);
}`;
const SPRITE_FS = `#version 300 es
precision mediump float;
in vec2 vUV; in vec4 vCol; in vec4 vMix; uniform sampler2D uTex; out vec4 o;
void main(){
  vec4 t = texture(uTex, vUV);
  t.rgb = mix(t.rgb*vCol.rgb, vMix.rgb*t.a, vMix.a);
  o = t * vCol.a;
}`;

const PUPPET_VS = `#version 300 es
precision highp float;
uniform vec4 uView, uM; uniform vec4 uP; uniform vec4 uBox; // e f, -, - ; x0 y0 w h
uniform vec4 uWind;  // direction x y (sprite space), strength, time
uniform vec4 uBend;  // spare: jelly wobble x y, centre y, -
uniform ivec2 uGrid;
out vec2 vUV;
void main(){
  int cell = gl_VertexID / 6, k = gl_VertexID % 6;
  ivec2 g = ivec2(cell % uGrid.x, cell / uGrid.x);
  ivec2 c = ivec2(k==1||k==2||k==4 ? 1:0, k==2||k==4||k==5 ? 1:0);
  vec2 q = vec2(g + c) / vec2(uGrid);
  vUV = q;
  vec2 l = uBox.xy + q*uBox.zw;
  // cheeks and ears flap in the wind: stronger at the edges and low down, nothing at the centre
  float edge = smoothstep(26., 96., length(l*vec2(1.,1.15)));
  float side = .5 + .5*dot(normalize(l + 1e-3), -uWind.xy);
  float rip = sin(uWind.w*34. - dot(l, uWind.xy)*.11) * .6 + sin(uWind.w*51. - l.y*.13)*.4;
  l += uWind.xy * uWind.z * edge * (3.5 + 5.*rip*side + 3.*side);
  l += vec2(-uWind.y, uWind.x) * uWind.z * edge * rip * 2.2;
  l.x += uBend.x * sin(l.y*.028 + uBend.w) * edge;
  l.y += uBend.y * edge;
  vec2 w = vec2(uM.x*l.x + uM.z*l.y, uM.y*l.x + uM.w*l.y) + uP.xy;
  gl_Position = vec4(w*uView.xy + uView.zw, 0., 1.);
}`;
const PUPPET_FS = `#version 300 es
precision mediump float;
in vec2 vUV; uniform sampler2D uTex; uniform vec4 uTone; out vec4 o;
void main(){ vec4 t = texture(uTex, vUV); t.rgb *= uTone.rgb; o = t*uTone.a; }`;

const MAX = 1200, STRIDE = 20;

export class Painter {
  constructor(gl) {
    this.gl = gl;
    this.sprite = program(gl, SPRITE_VS, SPRITE_FS);
    this.puppet = program(gl, PUPPET_VS, PUPPET_FS);
    this.data = new Float32Array(MAX * STRIDE);
    this.n = 0; this.tex = null;
    this.vbo = gl.createBuffer();
    this.vao = gl.createVertexArray();
    this.empty = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    this.view = [1, 1, 0, 0];
    this.white = canvasTexture(gl, (() => {
      const c = document.createElement('canvas'); c.width = c.height = 2;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 2, 2); return c;
    })());
  }
  /** scale: pixels per unit; ox, oy: where unit (0,0) lands, in pixels; w,h: target size. flip: for off-screen targets. */
  setView(scale, ox, oy, w, h, flip = false) {
    this.flush();
    const f = flip ? -1 : 1;
    this.view = [2 * scale / w, -2 * scale / h * f, 2 * ox / w - 1, (1 - 2 * oy / h) * f];
    this.px = { scale, ox, oy, w, h, flip };
  }
  /** General quad: matrix a b c d e f maps the sprite's own units to the current view's units. */
  quad(tex, a, b, c, d, e, f, w, h, u0 = 0, v0 = 0, u1 = 1, v1 = 1, alpha = 1, r = 1, g = 1, bl = 1, mr = 0, mg = 0, mb = 0, ma = 0) {
    if (tex !== this.tex || this.n >= MAX) { this.flush(); this.tex = tex; }
    const D = this.data, o = this.n++ * STRIDE;
    D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d; D[o + 4] = e; D[o + 5] = f; D[o + 6] = w; D[o + 7] = h;
    D[o + 8] = u0; D[o + 9] = v0; D[o + 10] = u1; D[o + 11] = v1;
    D[o + 12] = r; D[o + 13] = g; D[o + 14] = bl; D[o + 15] = alpha;
    D[o + 16] = mr; D[o + 17] = mg; D[o + 18] = mb; D[o + 19] = ma;
  }
  /** Draw a Sprite at x,y, turned and scaled about its own origin. */
  draw(sp, x, y, rot = 0, sx = 1, sy = sx, alpha = 1, mix = null) {
    if (!sp || !sp.tex) return;
    const c = Math.cos(rot), s = Math.sin(rot);
    const a = c * sx, b = s * sx, cc = -s * sy, d = c * sy;
    this.quad(sp.tex, a, b, cc, d, x + a * sp.x0 + cc * sp.y0, y + b * sp.x0 + d * sp.y0, sp.w, sp.h,
      0, 0, 1, 1, alpha, 1, 1, 1, mix ? mix[0] : 0, mix ? mix[1] : 0, mix ? mix[2] : 0, mix ? mix[3] : 0);
  }
  rect(x, y, w, h, r, g, b, a) { this.quad(this.white, 1, 0, 0, 1, x, y, w, h, 0, 0, 1, 1, a, r, g, b); }
  flush() {
    if (!this.n) return;
    const gl = this.gl;
    gl.useProgram(this.sprite.p);
    gl.uniform4fv(this.sprite.u.uView, this.view);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.sprite.u.uTex, 0);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
    this.n = 0;
  }
  /** A sprite on a fine grid that the wind can ripple. m = [a,b,c,d,e,f]. */
  drawPuppet(sp, m, wind, bend, tone = [1, 1, 1, 1]) {
    this.flush();
    const gl = this.gl, u = this.puppet.u;
    gl.useProgram(this.puppet.p);
    gl.uniform4fv(u.uView, this.view);
    gl.uniform4f(u.uM, m[0], m[1], m[2], m[3]);
    gl.uniform4f(u.uP, m[4], m[5], 0, 0);
    gl.uniform4f(u.uBox, sp.x0, sp.y0, sp.w, sp.h);
    gl.uniform4f(u.uWind, wind[0], wind[1], wind[2], wind[3]);
    gl.uniform4f(u.uBend, bend[0], bend[1], 0, bend[2] || 0);
    gl.uniform2i(u.uGrid, 14, 14);
    gl.uniform4fv(u.uTone, tone);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sp.tex);
    gl.uniform1i(u.uTex, 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 14 * 14 * 6);
    gl.bindVertexArray(null);
  }
}

/** Off-screen picture (for the mirror, the portraits). */
export class Target {
  constructor(gl, w, h) {
    this.gl = gl; this.w = w; this.h = h;
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  begin(r = 0, g = 0, b = 0, a = 0) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  end(w, h) { this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.gl.viewport(0, 0, w, h); }
  /** Copy the pixels into a 2D canvas (used for portraits only: slow). */
  toCanvas() {
    const gl = this.gl, { w, h } = this, px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let i = 0; i < px.length; i += 4) { // un-premultiply
      const a = px[i + 3];
      im.data[i + 3] = a;
      if (a) for (let k = 0; k < 3; k++) im.data[i + k] = Math.min(255, px[i + k] * 255 / a);
    }
    x.putImageData(im, 0, 0);
    return c;
  }
}
