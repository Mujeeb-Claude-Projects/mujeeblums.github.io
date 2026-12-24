// The whole sky as a disc: used for the small round portraits and as the base of the posters.
// Seen from below, as it hangs over you: north at the top, east on the LEFT, south at the bottom, west on the right.
import * as S from './astro.js';
import { starColor } from './renderer.js';

/** Horizon-frame direction to chart position, unit disc, y down. Stereographic, zenith at the centre. */
export function onChart(d) { const k = 1 / (1 + Math.max(d[1], -0.2)); return [-d[0] * k, d[2] * k]; }
/** And back again. */
export function fromChart(x, y) { const r2 = x * x + y * y, k = 2 / (1 + r2); return [-x * k, (1 - r2) / (1 + r2), y * k]; }

export class SkyPainter {
  constructor({ twilight, milky, stars, face, figures }) {
    Object.assign(this, { twilight, stars, face, figures });
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(milky, 0, 0, 1024, 512);
    const px = g.getImageData(0, 0, 1024, 512).data; this.mw = new Float32Array(1024 * 512); for (let i = 0; i < this.mw.length; i++) this.mw[i] = Math.pow(px[i * 4] / 255, 1.8) * 1.6;
    const f = document.createElement('canvas'); f.width = 512; f.height = 256; const h = f.getContext('2d', { willReadFrequently: true }); h.drawImage(face, 0, 0, 512, 256); this.facePx = h.getImageData(0, 0, 512, 256).data;
    this.colors = Array.from({ length: 256 }, (_, b) => starColor(b / 100 - 0.5));
  }
  /** Milky Way brightness (0 to about 1.5) in a J2000 direction, smoothly interpolated. */
  milkyAt(j) {
    const u = ((Math.atan2(j[1], j[0]) / (2 * Math.PI)) + 1) % 1 * 1024 - 0.5, v = S.clamp((0.5 - Math.asin(S.clamp(j[2], -1, 1)) / Math.PI) * 512 - 0.5, 0, 510.99);
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, a = (x0 + 1024) % 1024, b = (x0 + 1025) % 1024, m = this.mw, r = y0 * 1024;
    return (m[r + a] * (1 - fx) + m[r + b] * fx) * (1 - fy) + (m[r + 1024 + a] * (1 - fx) + m[r + 1024 + b] * fx) * fy;
  }
  /** Linear colour of the sky in a direction; the same recipe as the shader, without the fine detail. */
  skyColor(sky, d, toJ, { daylight = 1, milky = 0.13 } = {}, out = [0, 0, 0]) {
    const alt = Math.max(0, S.altOf(d)), X = S.airmass(alt), day = daylight, moonUp = S.smooth(-0.8, 3, sky.moonAlt), ph = S.moonBrightness(sky.moonPhaseAngle);
    const t = this.tmp ||= [0, 0, 0]; out[0] = out[1] = out[2] = 0; let lum = 0;
    if (day > 0 && sky.sunAlt > -18.5) { this.twilight.at(alt, this.azApart(d, sky.sun), sky.sunAlt, t); for (let i = 0; i < 3; i++) out[i] += t[i] * day; const z = this.twilight.at(60, 90, sky.sunAlt, t); lum = (0.2126 * z[0] + 0.7152 * z[1] + 0.0722 * z[2]) * day; }
    const night = S.clamp(1 - lum * 6, 0, 1), vr = 1 / Math.sqrt(1 - (0.9861 * Math.cos(alt * S.RAD)) ** 2);
    const g = [[0.0027, 0.095, 0.0165, 0.0052, 0.0021], [0.0042, 0.115, 0.0112, 0.0036, 0.0030], [0.0033, 0.185, 0.0115, 0.0050, 0.0050]];
    for (let i = 0; i < 3; i++) out[i] += night * (g[i][0] * vr * Math.exp(-g[i][1] * X) * 1.25 + g[i][2] * Math.exp(-alt / 6) + g[i][3] * Math.exp(-alt / 22) + g[i][4]);
    if (milky > 0) { const m = this.milkyAt(S.mulMV(toJ, d)) * milky * Math.exp(-lum * 260) * (1 - 0.86 * Math.pow(ph, 0.45) * moonUp) * Math.exp(-0.2 * (X - 1)); out[0] += m * 0.92; out[1] += m * 0.95; out[2] += m; }
    if (moonUp > 0) { this.twilight.at(alt, this.azApart(d, sky.moon), Math.max(sky.moonAlt, -3), t); const k = 0.030 * Math.pow(ph, 0.85) * moonUp; const r = S.angleBetween(d, sky.moon), glow = 0.16 * Math.pow(ph, 0.62) * moonUp / (1 + 24 * lum) * (0.30 * Math.exp(-r / 2.6) + 0.085 * Math.exp(-r / 8) + 0.022 * Math.exp(-r / 24)); for (let i = 0; i < 3; i++) out[i] += t[i] * k + glow * [1, 0.95, 0.87][i]; }
    return out;
  }
  azApart(a, b) { const p = Math.hypot(a[0], a[2]) || 1e-6, q = Math.hypot(b[0], b[2]) || 1e-6; return Math.acos(S.clamp((a[0] * b[0] + a[2] * b[2]) / (p * q), -1, 1)) * S.DEG; }

  /** The same as disc(), in slices, so that a big one does not freeze the page. */
  async discSlowly(sky, n, options, progress, stopped) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), step = Math.max(8, Math.round(26000 / n));
    for (let y = 0; y < n; y += step) { g.drawImage(this.disc(sky, n, { ...options, from: y, to: Math.min(n, y + step) }), 0, y); progress((y + step) / n); await new Promise(r => setTimeout(r, 0)); if (stopped()) return c; } return c;
  }
  /** Paint the glow of the whole sky as a disc into an n by n canvas (or only rows from..to of it). */
  disc(sky, n, options = {}) {
    const { from = 0, to = n } = options;
    const c = document.createElement('canvas'); c.width = n; c.height = to - from; const g = c.getContext('2d'), im = g.createImageData(n, to - from), px = im.data, toJ = S.transpose(sky.rot), col = [0, 0, 0], gain = options.gain || 1.25;
    for (let y = from, o = 0; y < to; y++) for (let x = 0; x < n; x++, o += 4) {
      const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, r2 = u * u + v * v; if (r2 > 1.03) continue;
      this.skyColor(sky, fromChart(u, v), toJ, options, col); const grain = (Math.random() + Math.random() - 1) * 1.1;
      for (let i = 0; i < 3; i++) { const q = 1 - Math.exp(-col[i] * gain); px[o + i] = (q < 0.0031308 ? q * 12.92 : 1.055 * Math.pow(q, 1 / 2.4) - 0.055) * 255 + grain; }
      px[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
  /** The Moon as it hung that night: phase, tilt and face, on a transparent canvas of n pixels. up = direction of the chart's upward side. */
  moon(sky, n, { gain = 1.9, dark = 0.02, flat = false, glass = false } = {}) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), px = im.data;
    const m = sky.moon, p = onChart(m), e = 1e-3, a = S.norm(fromChart(p[0] + e, p[1]).map((v, i) => v - m[i])), b = S.norm(fromChart(p[0], p[1] - e).map((v, i) => v - m[i])), ax = S.transpose(sky.moonAxes);
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      const u = ((x + 0.5) / n * 2 - 1) * 1.02, v = -((y + 0.5) / n * 2 - 1) * 1.02, r2 = u * u + v * v; if (r2 >= 1.02) continue;
      const z = Math.sqrt(Math.max(0, 1 - r2)), N = [0, 1, 2].map(i => u * a[i] + v * b[i] - z * m[i]), q = S.mulMV(ax, N);
      const fx = Math.floor((Math.atan2(q[1], q[0]) / (2 * Math.PI) + 0.5) * 512) & 511, fy = S.clamp(Math.floor((0.5 - Math.asin(S.clamp(q[2], -1, 1)) / Math.PI) * 256), 0, 255);
      const alb = Math.pow(this.facePx[(fy * 512 + fx) * 4] / 255, 1.7) * 1.18, mu = S.dot(N, sky.moonLight), lit = S.smooth(-0.015, 0.09, mu) * Math.min(1.15, 2 * Math.max(mu, 0) / (Math.max(mu, 0) + z * 0.9 + 0.1));
      const w = 1 - Math.exp(-(alb * lit + dark * alb) * gain), edge = S.clamp((1 - Math.sqrt(r2)) * n / 2 + 0.5, 0, 1);
      if (flat) { px[o] = px[o + 1] = px[o + 2] = 255; px[o + 3] = 255 * edge * Math.pow(w, 1 / 2.2); }
      else { px[o] = 255 * Math.pow(w, 1 / 2.2); px[o + 1] = 252 * Math.pow(w * 0.985, 1 / 2.2); px[o + 2] = 248 * Math.pow(w * 0.94, 1 / 2.2); px[o + 3] = 255 * edge * (glass ? Math.min(1, Math.pow(w, 1 / 2.2) * 1.6) : 1); }
    }
    g.putImageData(im, 0, 0); return c;
  }
  /** Stars above the horizon, brightest first: calls visit(x, y, magnitude after the air has dimmed it, colour index, i). */
  eachStar(sky, limit, visit) {
    const { pos, pm, mag, bv } = this.stars, yr = (sky.ms - 946728000000) / 31557600000 * 4.8481368e-9 * 32767, R = sky.rot;
    for (let i = 0; i < mag.length; i++) {
      const m = mag[i] / 1000; if (m > limit) break;
      const x = pos[i * 3] + pm[i * 3] * yr, y = pos[i * 3 + 1] + pm[i * 3 + 1] * yr, z = pos[i * 3 + 2] + pm[i * 3 + 2] * yr, l = Math.hypot(x, y, z), up = (R[1] * x + R[4] * y + R[7] * z) / l; if (up < 0) continue;
      const d = [(R[0] * x + R[3] * y + R[6] * z) / l, up, (R[2] * x + R[5] * y + R[8] * z) / l], a = S.altOf(d), q = onChart(d); visit(q[0], q[1], m + 0.19 * (S.airmass(a) - 1), bv[i], i, m);
    }
  }

  /** A small round portrait of a night. */
  portrait(canvas, sky, size) {
    const n = canvas.width = canvas.height = size, g = canvas.getContext('2d'), R = n / 2 - 1; g.clearRect(0, 0, n, n); g.save(); g.beginPath(); g.arc(n / 2, n / 2, R, 0, 7); g.clip();
    g.drawImage(this.disc(sky, Math.min(n, 112), { gain: 1.7, milky: 0.20 }), n / 2 - R, n / 2 - R, 2 * R, 2 * R);
    const at = ([x, y]) => [n / 2 + x * R, n / 2 + y * R], eye = sky.sunAlt > -1 ? -3 : sky.sunAlt > -15 ? 6 * S.smooth(-1, -15, sky.sunAlt) - 1 : 5.0, bright = S.moonBrightness(sky.moonPhaseAngle) * S.smooth(-1, 4, sky.moonAlt);
    g.globalCompositeOperation = 'lighter';
    this.eachStar(sky, Math.min(4.1, eye) - bright * 0.8, (x, y, m, b) => { const p = at([x, y]), s = S.clamp(4.6 - m, 0.2, 5.5), c = this.colors[b]; g.fillStyle = `rgba(${c.map(v => Math.round(v * 255)).join(',')},${S.clamp(0.25 + s * 0.22, 0, 1)})`; g.beginPath(); g.arc(p[0], p[1], n / 128 * (0.28 + 0.30 * s), 0, 7); g.fill(); });
    if (sky.sunAlt < -3) for (const q of sky.planets) if (q.d[1] > 0.02 && q.mag < eye - 0.5) { const p = at(onChart(q.d)); g.fillStyle = q.name === 'Mars' ? '#ffb27a' : '#fff4dc'; g.beginPath(); g.arc(p[0], p[1], n / 128 * (0.9 + 0.32 * (2 - q.mag)), 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    if (sky.sunAlt > -0.8) { const p = at(onChart(sky.sun)), r = n * 0.36, f = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); f.addColorStop(0, 'rgba(255,250,232,1)'); f.addColorStop(0.16, 'rgba(255,246,222,1)'); f.addColorStop(0.22, 'rgba(255,240,210,.55)'); f.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = f; g.fillRect(0, 0, n, n); }
    if (sky.moonAlt > 0) { const p = at(onChart(sky.moon)), r = n * 0.115, day = S.smooth(-9, 2, sky.sunAlt); g.globalAlpha = 1 - day * 0.45; if (day > 0.5) g.globalCompositeOperation = 'lighter'; g.drawImage(this.moon(sky, Math.round(2 * r), { gain: 2.8, dark: day > 0.5 ? 0 : 0.03, glass: true }), p[0] - r, p[1] - r, 2 * r, 2 * r); g.globalAlpha = 1; }
    g.restore();
  }
}
