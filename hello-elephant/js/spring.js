// Damped springs, stable at any frame rate (implicit step). f = bounces per second, z = damping (1 = no overshoot).
export class Spring {
  constructor(x = 0, f = 3, z = 0.7) { this.x = x; this.v = 0; this.t = x; this.f = f; this.z = z; }
  step(dt) {
    const w = this.f * 6.2832;
    this.v = (this.v + dt * w * w * (this.t - this.x)) / (1 + 2 * dt * this.z * w + dt * dt * w * w);
    return this.x += this.v * dt;
  }
  snap(x) { this.x = this.t = x; this.v = 0; }
}
export class Spring3 {
  constructor(x = 0, y = 0, z = 0, f = 3, d = 0.7) { this.a = [new Spring(x, f, d), new Spring(y, f, d), new Spring(z, f, d)]; }
  set(x, y, z) { this.a[0].t = x; this.a[1].t = y; this.a[2].t = z; return this; }
  setV(v) { return this.set(v.x, v.y, v.z); }
  tune(f, z) { for (const s of this.a) { s.f = f; s.z = z; } return this; }
  step(dt) { this.a[0].step(dt); this.a[1].step(dt); this.a[2].step(dt); return this; }
  snap(x, y, z) { this.a[0].snap(x); this.a[1].snap(y); this.a[2].snap(z); }
  get x() { return this.a[0].x; } get y() { return this.a[1].x; } get z() { return this.a[2].x; }
  out(v) { return v.set(this.a[0].x, this.a[1].x, this.a[2].x); }
}
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// slow, never-repeating wander in -1..1
export const wander = (t, k = 0) => (Math.sin(t * 0.61 + k * 1.7) + Math.sin(t * 1.03 + k * 4.1) * 0.6 + Math.sin(t * 0.27 + k * 9.2) * 0.8) / 2.4;
