/* The painted courtyard. Light was painted in separate layers, so any hour of the day can be mixed from them. */
const VS = `attribute vec2 a;varying vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p;
uniform sampler2D uB,uL,uK,uG,uN,uP;
uniform vec2 uS;             // stage size in scene widths: (1, height/width)
uniform float uT,uLamp,uStar,uWind;
uniform vec3 uA,uNo,uW,uE,uLc,uSkyT,uSkyB,uGlow,uHaze;
uniform vec4 uSun,uMoon;     // xy place, z size, w brightness
uniform vec3 uPh;            // moon: phase cos, side, lit
vec3 lin(vec3 c){return pow(c,vec3(2.2))*2.6;}
vec3 cell(sampler2D s,vec2 u,float k){return texture2D(s,vec2((clamp(u.x,.0012,.9988)+k)/3.,clamp(u.y,.001,.999))).rgb;}
float cloud(vec2 q){float n=texture2D(uN,q).r*.55+texture2D(uN,q*2.3+.37).r*.29+texture2D(uN,q*5.1+.11).r*.16;return n;}
void main(){
  vec2 q=vec2(p.x,1.-(p.y*uS.y)/2.);           // scene picture: 1 wide, 2 high, standing on the bottom edge
  vec3 sky; float a=0.; vec3 c=vec3(0.);
  vec2 g=vec2(p.x,p.y*uS.y);                   // widths from the bottom left
  float up=clamp((g.y-1.36)/max(.45,uS.y-1.36),0.,1.);
  if(q.y>0.){
    float sw=cell(uK,q,2.).b; float gust=.6+.4*sin(uT*.37+q.x*3.); float w=sin(uT*1.7+q.x*9.+q.y*7.)+.5*sin(uT*2.9+q.x*21.-q.y*15.);
    vec2 u=q+vec2(w*.0030,w*.0008)*sw*gust*uWind;
    vec4 gr=texture2D(uG,u); float n=texture2D(uN,u*vec2(1.7,3.4)).r;
    float g1=smoothstep(0.,.35,gr.r*1.36-n*.36*step(.001,gr.r)-.0), g2=smoothstep(0.,.3,gr.g*1.31-n*.31);
    g1=max(g1*step(.002,gr.r),step(.995,gr.r)); g2=max(g2*step(.002,gr.g),step(.995,gr.g));
    vec3 b=lin(cell(uB,u,0.)),l=cell(uL,u,0.),k=cell(uK,u,0.);
    vec3 b1=lin(cell(uB,u,1.)),l1=cell(uL,u,1.),k1=cell(uK,u,1.),b2=lin(cell(uB,u,2.)),l2=cell(uL,u,2.),k2=cell(uK,u,2.);
    b=mix(mix(b,b1,g1),b2,g2); l=mix(mix(l,l1,g1),l2,g2); k=mix(mix(k,k1,g1),k2,g2);
    l*=l; vec3 pl=texture2D(uP,clamp(u,.001,.999)).rgb; float lp=mix(mix(pl.r,pl.g,g1),pl.b,g2); lp*=lp; float am=max(0.,1.-l.r-l.g-l.b-lp);
    c=b*(uA*am+uNo*l.r*1.11+uW*l.g*1.67+uE*l.b*1.67+uLc*uLamp*lp*8.3);
    a=k.g*k.g*(3.-2.*k.g);
    c=mix(c,uHaze,k.r*.27);
  }
  if(a<.995){
    sky=mix(uSkyB,uSkyT,pow(up,.62));
    float ds=distance(g,uSun.xy); sky+=uGlow*(exp(-ds*2.4)*.55+exp(-ds*9.)*.5); sky+=vec3(1.,.93,.78)*smoothstep(uSun.z,uSun.z*.72,ds)*uSun.w;
    if(uStar>.01){vec2 s=g*vec2(46.,46.)+vec2(uT*.004,0.);vec2 i=floor(s),f=fract(s)-.5;float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),h2=fract(h*91.7);vec2 o=vec2(h2,fract(h*37.3))-.5;float d=length(f-o*.7);sky+=vec3(.8,.88,1.)*step(.80,h)*smoothstep(.11*(.4+h2),0.,d)*(.45+.75*h2)*(.75+.25*sin(uT*(1.+h2*2.)+h*40.))*uStar*up;}
    vec2 m=(g-uMoon.xy)/uMoon.z; float dm=length(m);
    sky+=vec3(.55,.62,.8)*exp(-dm*.75)*.35*uMoon.w*uPh.z;
    if(dm<1.05){float x=m.x*uPh.y; float edge=sqrt(max(0.,1.-m.y*m.y)); float lit=smoothstep(-.05,.05,x+edge*uPh.x); float crat=texture2D(uN,m*.16+.4).r; vec3 mc=vec3(1.,.97,.88)*(.74+.42*crat); sky=mix(sky,mix(sky*1.05+vec3(.012,.014,.02),mc,lit),smoothstep(1.05,.96,dm)*uMoon.w);}
    float cl=cloud(vec2(g.x*.16+uT*.0011,g.y*.42)); float cm=smoothstep(.50,.72,cl)*smoothstep(1.35,1.62,g.y)*.8; vec3 cc=mix(uSkyB*1.15+.05,uHaze*1.25+uGlow*.25,smoothstep(.5,.8,cl)); sky=mix(sky,cc,cm*(1.-uStar*.62));
    c=mix(sky,c,a);
  }
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
export async function scene(canvas, small) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
  if (!gl) return null;
  const pic = src => new Promise(ok => { const go = n => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => setTimeout(go, 3000, n + 1); i.src = src + (n ? '?r=' + n : ''); }; go(0); });   // a weak connection: keep trying
  const sfx = small || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 2700 ? '-s' : '', imgs = await Promise.all(['base' + sfx, 'light' + sfx, 'mask', 'lamp'].map(n => pic(`img/${n}.webp`)));
  let prog, loc, tex, dirty = null;
  const ut = 'uS uT uLamp uStar uWind uA uNo uW uE uLc uSkyT uSkyB uGlow uHaze uSun uMoon uPh'.split(' ');
  function build() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    loc = Object.fromEntries(ut.map(n => [n, gl.getUniformLocation(prog, n)]));
    const T = (unit, name, rep) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.uniform1i(gl.getUniformLocation(prog, name), unit); return t; };
    tex = {}; imgs.forEach((im, i) => { T([0, 1, 2, 5][i], ['uB', 'uL', 'uK', 'uP'][i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); });
    T(3, 'uG'); T(4, 'uN', true); const n = 128, d = new Uint8Array(n * n * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, base = [8, 16, 32].map(k => [k, Array.from({ length: k * k }, r)]);
    let lo = 9, hi = 0; const v = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let q = 0, am = .55; for (const [k, a] of base) { const X = x * k / n, Y = y * k / n, i = X | 0, j = Y | 0, f = t => t * t * (3 - 2 * t), u = f(X - i), w = f(Y - j), A = (a1, b1) => a[(b1 % k) * k + a1 % k]; q += am * ((A(i, j) * (1 - u) + A(i + 1, j) * u) * (1 - w) + (A(i, j + 1) * (1 - u) + A(i + 1, j + 1) * u) * w); am *= .5; } v.push(q); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    v.forEach((q, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (q - lo) / (hi - lo) * 255; d[i * 4 + 3] = 255; }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    if (dirty) grow(dirty.d, dirty.w, dirty.h);
  }
  const grow = (d, w, h) => { dirty = { d, w, h }; gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); };
  build(); let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { build(); lost = false; });
  return { grow, imgs, draw(u) { if (lost) return; gl.viewport(0, 0, canvas.width, canvas.height); for (const k in u) { const v = u[k]; if (!loc[k]) continue; Array.isArray(v) ? gl[`uniform${v.length}fv`](loc[k], v) : gl.uniform1f(loc[k], v); } gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
