// The scene: which sky is overhead, where she is looking, and how one night turns into another.
import * as S from './astro.js';
import { landPainter, randomFrom } from './land.js';
import { showersFor } from './names.js';
import { wallTime } from './tz.js';
import { View } from './renderer.js';

const ease = t => t * t * t * (t * (t * 6 - 15) + 10), out = t => 1 - (1 - t) ** 3;
const wrap = a => ((a % 360) + 540) % 360 - 180;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Scene {
  constructor(renderer, view, figures, stars) {
    Object.assign(this, { r: renderer, view, figures, stars });
    this.dial = { daylight: 1, rim: 0, glow: 1, mark: 0, hour: 22, twinkle: calm() ? 0.35 : 1, fade: 1, drop: 0, limit: 0, meteor: null, mist: 1 };
    this.off = 0; this.offWanted = 0; this.trip = null; this.pan = null; this.spin = { az: 0, alt: 0 }; this.ms = 0; this.place = null; this.live = false; this.landKey = ''; this.time = 0;
    this.shownWanted = new Float32Array(88); this.allFigures = false; this.rings = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; this.nextMeteor = 20; this.rnd = randomFrom(Date.now() & 0xffff);
    this.figureHeart = figures.map(f => S.vecFromRaDec(...f.at));
  }

  /** Where a J2000 direction appears now, lifted by the air. */
  refracted(vJ) { return S.refract(S.mulMV(this.sky.rot, vJ)); }

  // ---------- setting and moving through time ----------
  set(ms, place, live = false) { this.trip = null; this.ms = ms; this.place = place; this.live = live; this.sky = S.skyAt(ms, place.lat, place.lon); this.lastSky = performance.now(); this.hourNow(); }
  hourNow() { const w = wallTime(this.place.zone, this.ms), h = w.h + w.mi / 60; this.dial.hour = h < 12 ? h + 24 : h; }
  /** Slide the clock by hand (the night dial); follows smoothly. */
  slide(ms) { this.live = false; this.slideTo = ms; }
  /** Travel. onMid runs when half way, onEnd when the new sky is still. */
  travel(ms, place, { live = false, sunOff = false, look = null, seconds = 4.6, onEnd } = {}) {
    const to = S.skyAt(ms, place.lat, place.lon), from = this.sky, moved = Math.abs(place.lat - this.place.lat) + Math.abs(place.lon - this.place.lon) > 0.3 || this.dial.drop > 0.1 || !!this.painter || !!this.land;
    if (calm()) seconds = 1.2;
    const near = Math.abs(ms - from.ms) < 2 * 86400000 && !moved;
    this.slideTo = null; this.spin.az = this.spin.alt = 0; this.offWanted = sunOff ? 1 : 0;
    this.trip = { j: S.journey(from, to), t: 0, seconds: near ? Math.min(seconds, 3.2) : seconds, to: { ms, place, live, sky: to }, moved, sunk: this.dial.drop, onEnd, day0: from.sunAlt, day1: to.sunAlt, fade: calm() };
    if (moved) this.wantLand(place);
    const v = look || this.bestView(to); this.glance(v.az, v.alt, v.fov, this.trip.seconds * 0.96);
  }
  /** Turn to look at an azimuth and altitude. */
  glance(az, alt, fov = this.view.fov, seconds = 1.6) {
    const v = this.view; this.spin.az = this.spin.alt = 0; const da = wrap(az - v.az);
    if (calm()) seconds = Math.min(seconds, 0.5);
    this.pan = { az: v.az, alt: v.alt, fov: v.fov, da, dalt: alt - v.alt, dfov: fov - v.fov, t: 0, seconds };
  }
  lookAt(d, seconds) { const alt = S.altOf(d); this.glance(S.azOf(d), S.clamp(alt - (alt < 60 ? 6 : 0), 8, 90), Math.min(this.view.fov, 88), seconds); }
  turnSun(off) { this.offWanted = off ? 1 : 0; }

  // ---------- land ----------
  wantLand(place) { const key = place.lat.toFixed(1) + ',' + place.lon.toFixed(1); if (key === this.landKey && !this.painter) return; this.landKey = key; this.land = null; this.painter = landPainter(place.lat, place.lon, Math.min(8192, this.r.gl.getParameter(this.r.gl.MAX_TEXTURE_SIZE))); }
  paintSome(budget) {
    if (!this.painter) return true; const end = performance.now() + budget; let s; do s = this.painter.next(); while (!s.done && performance.now() < end);
    if (s.done) { this.land = s.value; this.painter = null; } return s.done;
  }
  layLand() { if (this.land) { this.r.setLand(this.land); this.land = null; } }

  // ---------- composition: which way is loveliest ----------
  homeView() { const v = this.view, wide = v.w > v.h, fov = wide ? 104 : 100, big = 2 * Math.tan(fov * S.RAD / 4), hy = big * v.h / Math.max(v.w, v.h); return { alt: 2 * Math.atan((wide ? 0.44 : 0.42) * hy / 2) * S.DEG, fov}; }
  bestView(sky) {
    const h = this.homeView(), v = this.view, t = this.trial ||= new View(), wide = v.w > v.h, spots = [], day = sky.sunAlt > -1;
    const add = (d, k) => { if (d[1] > 0.09) spots.push([d, k]); };
    for (let i = 0; i < this.stars.count; i++) { const m = this.stars.mag(i); if (m > 2.7) break; const d = S.mulMV(sky.rot, this.stars.vec(i)); add(d, (3.3 - m) ** 1.25 * (d[1] > 0.24 ? 1 : 0.6) * (day ? 0.12 : 1)); }
    for (const p of sky.planets) add(p.d, (4.5 - p.mag * 0.9) * (day ? 0.12 : 1));
    if (sky.moonLit > 0.03) add(sky.moon, 13); if (day) add(sky.sun, 30); else if (sky.sunAlt > -14) spots.push([S.dirFromAltAz(3, S.azOf(sky.sun)), 22]);
    if (sky.sunAlt < -14 && (sky.moonAlt < 0 || sky.moonLit < 0.25)) add(S.mulMV(sky.rot, S.vecFromRaDec(268, -27)), 14);      // the heart of the Milky Way
    // the words sit at the upper left, the tools at the upper right: keep the Sun and a big Moon clear of them
    const aim = (az, alt) => Object.assign(t, { az, alt, fov: h.fov }).update(v.w, v.h), at = d => { const p = t.project(d); return p && p.x > 6 && p.x < v.w - 6 && p.y > -v.h * 0.12 && p.y < v.h ? p : null; };
    const behind = p => p && p.x < v.w * (wide ? 0.44 : 0.78) && p.y < v.h * (wide ? 0.42 : 0.27), big = [[sky.sun, day, 26], [sky.moon, sky.moonAlt > 0 && sky.moonLit > 0.05, 8]];
    let best = 180, score = -99;
    for (let az = 0; az < 360; az += 6) {
      aim(az, h.alt); let s = 0; for (const [d, k] of spots) { const p = at(d); if (p) s += k * (1 - 0.45 * (p.x / v.w * 2 - 1) ** 2) * (p.y < 0 ? 0.6 : 1); }
      for (const [d, up, k] of big) if (up && behind(at(d))) s -= k; if (s > score) { score = s; best = az; }
    }
    let alt = h.alt; for (const [d, up] of big) if (up) for (let k = 0; k <= 13; k++) { const p = (aim(best, alt + k), at(d)); if (!p) break; if (p.y > (wide ? 90 : v.h * 0.235) || p.x < v.w * 0.7 && p.y > 40) { alt += k; break; } }
    return { az: best, alt, fov: h.fov };
  }

  // ---------- figures ----------
  showFigure(i) { this.shownWanted.fill(0); if (i >= 0) this.shownWanted[i] = 1; }
  hideFigures() { this.shownWanted.fill(0); }

  /** A finger on the water. */
  touchWater(d, strength = 0.05) { if (d[1] > -0.03) return; const k = 1.55 / -d[1], slot = this.rings.reduce((b, r, i, a) => (r[2] > a[b][2] || !r[3] ? i : b), 0); this.rings[slot] = [d[0] * k, d[2] * k, 0, strength]; }

  // ---------- each frame ----------
  frame(dt) {
    const D = this.dial, v = this.view; this.time += dt;
    // time
    if (this.trip) this.travelOn(dt);
    else if (this.slideTo != null) { const d = this.slideTo - this.ms; this.ms = Math.abs(d) < 400 ? this.slideTo : this.ms + d * Math.min(1, dt * 9); this.sky = S.skyAt(this.ms, this.place.lat, this.place.lon); this.hourNow(); if (this.ms === this.slideTo) this.slideTo = null; }
    else if (this.live) { const now = performance.now(); if (now - this.lastSky > 1000) { this.ms = Date.now(); this.sky = S.skyAt(this.ms, this.place.lat, this.place.lon); this.lastSky = now; this.hourNow(); } }
    // turning the Sun down and up again
    if (this.off !== this.offWanted) { const s = calm() ? 1.2 : this.offWanted ? 6.0 : 4.0; this.off = S.clamp(this.off + Math.sign(this.offWanted - this.off) * dt / s, 0, 1); }
    const o = this.off, high = S.smooth(-7, 4, this.sky.sunAlt);
    D.daylight = Math.pow(1 - o, 2.4); D.rim = high * 0.75 * Math.sin(Math.PI * Math.pow(o, 0.8)) ** 1.5; D.mark = this.sky.sunAlt > -2 ? S.smooth(0.75, 1, o) : 0;
    // opening dusk
    if (this.dusk) { this.dusk.t += dt / this.dusk.seconds; const p = Math.min(1, this.dusk.t), real = this.sky.sunAlt; D.sunAlt = p >= 1 ? undefined : S.lerp(this.dusk.from, Math.min(real, Math.max(real, -19.5)), Math.pow(p, 0.92)); D.fade = Math.min(1, this.dusk.t * this.dusk.seconds / 0.9); if (p >= 1) { this.dusk = null; D.fade = 1; this.settled?.(); } }
    // looking
    if (this.pan) { const p = this.pan; p.t = Math.min(1, p.t + dt / p.seconds); const e = ease(p.t); v.az = (p.az + p.da * e + 360) % 360; v.alt = p.alt + p.dalt * e; v.fov = p.fov + p.dfov * e; if (p.t >= 1) this.pan = null; }
    else if (Math.abs(this.spin.az) + Math.abs(this.spin.alt) > 0.02) { v.az = (v.az + this.spin.az * dt + 360) % 360; v.alt = this.holdAlt(v.alt + this.spin.alt * dt); const f = Math.exp(-dt * 2.6); this.spin.az *= f; this.spin.alt *= f; if (v.alt >= 90 || v.alt <= -4) this.spin.alt = 0; }
    // land, painted a little at a time
    if (this.painter) this.paintSome(5);
    // figures fade
    const shown = this.r.shown; for (let i = 0; i < 88; i++) { const w = Math.max(this.shownWanted[i], this.allFigures ? 0.8 : 0); if (shown[i] !== w) shown[i] += S.clamp(w - shown[i], -dt / 1.1, dt / 0.55); }
    // rings on the water
    this.rings.forEach((q, i) => { if (q[3]) { q[2] += dt; if (q[2] > 7) q[3] = 0; } this.r.rings.set(q, i * 4); });
    this.meteors(dt);
    this.r.draw(v, this.sky, D, this.time);
  }
  holdAlt(a) { return S.clamp(a, -4, 90); }

  travelOn(dt) {
    const T = this.trip, D = this.dial; T.t = Math.min(1, T.t + dt / T.seconds); const e = ease(T.t);
    if (T.fade) { D.fade = Math.abs(1 - 2 * T.t); if (T.t > 0.5) this.sky = T.to.sky; } else this.sky = T.j.at(e);
    // keep the days that flash past down to a glow along the horizon
    const cap = -6.5 + 100 * (1 - S.smooth(0, 0.30, T.t)) ** 1.4 + 100 * S.smooth(0.70, 1, T.t) ** 1.8; D.sunAlt = this.sky.sunAlt > cap ? cap : undefined;
    this.ms = S.lerp(T.j.ms(0), T.to.ms, e);
    if (T.moved) {
      const down = S.smooth(0, 0.42, T.t); if (T.t < 0.5) D.drop = Math.max(T.sunk, 16 * down ** 1.5); else if (this.painter) this.paintSome(10); if (T.t >= 0.5) { if (this.land || (!this.painter && T.rise == null)) { this.layLand(); T.rise = T.t; } if (T.rise != null) D.drop = 16 * (1 - S.smooth(T.rise, Math.max(1, T.rise + 0.4), T.t)) ** 1.5; }
      if (T.t >= 1 && T.rise == null) { while (!this.paintSome(50)); this.layLand(); D.drop = 0; }
    }
    if (T.t >= 1) { const { ms, place, live, sky } = T.to; D.drop = 0; D.fade = 1; D.sunAlt = undefined; this.trip = null; this.ms = ms; this.place = place; this.live = live; this.sky = sky; this.lastSky = performance.now(); this.hourNow(); T.onEnd?.(); }
  }

  /** Shooting stars: rare and random on most nights, streaming from the true radiant when a shower is on. */
  meteors(dt) {
    const D = this.dial, L = this.r.L; if (D.meteor) { const m = D.meteor; m.t += dt / m.seconds; if (m.t >= 1.25) D.meteor = null; else { const h = Math.min(1, m.t), t = Math.max(0, m.t * 1.1 - 0.34); m.head = S.slerp(m.a, m.b, h); m.tail = S.slerp(m.a, m.b, Math.min(t, h - 0.001)); m.alpha = m.peak * Math.min(1, m.t * 6) * (1 - S.smooth(0.8, 1.25, m.t)); } return; }
    if (this.trip || this.dusk || !L || L.limit - L.wash < 3.6) return; this.nextMeteor -= dt; if (this.nextMeteor > 0) return;
    const el = S.Astronomy.SunPosition(new Date(this.sky.ms)).elon, sh = showersFor(el)[0], rad = sh && S.mulMV(this.sky.rot, S.vecFromRaDec(...sh.at)), up = rad ? Math.max(0, rad[1]) : 0, rate = 9 + (sh ? sh.now * up : 0);
    this.nextMeteor = S.clamp(-Math.log(1 - this.rnd()) * 3600 / rate / 5, 4, 240); this.launch(rad && this.rnd() < (rate - 9) / rate ? rad : null);
  }
  launch(radiant) {
    const v = this.view, x = this.rnd.range(0.12, 0.88) * v.w, y = this.rnd.range(0.08, 0.5) * v.h, a = v.unproject(x, y); if (a[1] < 0.2) return;
    const len = this.rnd.range(9, 21) * S.RAD; let dir; if (radiant) dir = [0, 1, 2].map(i => a[i] * S.dot(a, radiant) - radiant[i]); else { const p = v.unproject(x + this.rnd.range(-60, 60), y + this.rnd.range(20, 70)); dir = p.map((q, i) => q - a[i]); }
    const k = S.dot(dir, a); dir = S.norm(dir.map((q, i) => q - a[i] * k)); const b = a.map((q, i) => q * Math.cos(len) + dir[i] * Math.sin(len));
    this.dial.meteor = { a, b, t: 0, seconds: this.rnd.range(0.45, 0.95), peak: this.rnd.range(0.5, 1), size: this.rnd.range(0.7, 1.25), head: a, tail: a, alpha: 0 };
  }

  /** Start of the page: dusk drains and the stars come out in order of brightness. */
  openWithDusk(seconds = 6.5) { if (this.sky.sunAlt > -4) { this.settled?.(); return; } this.dusk = { t: 0, seconds: calm() ? 1.5 : seconds, from: Math.min(-2.2, this.sky.sunAlt + 6) > -2.2 ? -2.2 : -2.6 }; }
}
