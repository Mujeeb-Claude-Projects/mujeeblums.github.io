/* The one source of truth. Every number shown anywhere in this piece is computed here.
   Pure functions, no DOM, runs in node as well (see the checks described in "show the working").

   Units: kips (1,000 lbf), feet, psf, mph. Metric is for display only.

   THE STRUCTURE (a deliberately simple, statically determinate model)
   - Square plan 150 ft. 52 storeys of 13 ft. Four legs at the MIDDLE of each side, nine storeys tall.
   - Above the legs, five tiers of eight storeys. In every tier each face carries one big V:
     two diagonals run from the foot of the V at mid-side up to the two corners.
   - Corner columns are interrupted at the head of every tier, so a corner has nothing under it
     but the two diagonals that meet there, one in each adjacent face.
     Vertical equilibrium of the corner therefore ties the two faces together.
   - Each diagonal is made in pieces and spliced at five levels: 5 tiers x 5 levels x 8 diagonals = 200 joints. */

export const B = {
  side: 150, storey: 13, floors: 52, legStoreys: 9, tierStoreys: 8, tiers: 5,
  // the city's code wind, pressure on the projected face, psf, by height
  code: [[0, 100, 20], [100, 300, 25], [300, 600, 30], [600, 1e4, 35]],
  mastKips: .9,              // drag on the roof mast
  // dead load collected by one corner at one floor: 37.5 x 37.5 ft of floor at 55 psf + 37.5 ft of wall at 370 lb/ft
  bay: 37.5, slabPsf: 55, wallPlf: 370,
  // the quarter-point post stands on the diagonal at mid-tier; 18 kips a floor (wall and an edge strip)
  postKips: 18,
  crownFloors: 4.8,          // three crown floors, heavy with plant and the damper: counted as 4.8 ordinary ones
  boltAllow: 40, boltBreak: 100, minBolts: 4,   // kips per bolt, wind increase included; and what one really breaks at
  codeSpeed: 80,             // airport wind (mph) whose pressures match the code's
  gustOn: 1.06, gustOff: 1.32,  // Holm: peak brace force / static brace force, damper running and dead
  anchorKips: 2330,          // uplift the leg anchorage can take beyond dead load
  weldYield: 36
};
B.roof = B.floors * B.storey;
B.half = B.side / 2;
B.tierH = B.tierStoreys * B.storey;
B.len = Math.hypot(B.half, B.tierH);
B.cos = B.half / B.len;
B.sin = B.tierH / B.len;
B.cornerFloor = (B.bay * B.bay * B.slabPsf + B.bay * B.wallPlf) / 1000;    // kips
B.bearing = Math.atan2(B.tierH, B.half) * 180 / Math.PI;

export const z = n => B.storey * (n - 1);     // height of floor n above the street, ft

/** Wind shear (kips) carried at height h: code pressure on everything above. */
export function shearAbove(h) {
  let s = 0;
  for (const [a, b, p] of B.code) { const lo = Math.max(a, h), hi = Math.min(b, B.roof); if (hi > lo) s += (hi - lo) * p; }
  return s * B.side / 1000 + B.mastKips;
}
/** Overturning moment about the leg tops' foot (street), kip-ft. */
export function momentBase() {
  let m = 0; const h = z(B.legStoreys + 1);
  for (const [a, b, p] of B.code) { const lo = Math.max(a, h), hi = Math.min(b, B.roof); if (hi > lo) m += p * (hi * hi - lo * lo) / 2; }
  return m * B.side / 1000 + B.mastKips * (B.roof + 65);
}

/** The eight diagonals of a tier. x = east, y = north. Name: face, then the corner it climbs to. */
export const BRACES = [
  { id: 'We-n', face: 'W', to: [-1, 1], from: [-1, 0], c: [1, 1] },
  { id: 'We-s', face: 'W', to: [-1, -1], from: [-1, 0], c: [1, -1] },
  { id: 'So-w', face: 'S', to: [-1, -1], from: [0, -1], c: [-1, 1] },
  { id: 'So-e', face: 'S', to: [1, -1], from: [0, -1], c: [1, 1] },
  { id: 'Ea-s', face: 'E', to: [1, -1], from: [1, 0], c: [-1, -1] },
  { id: 'Ea-n', face: 'E', to: [1, 1], from: [1, 0], c: [-1, 1] },
  { id: 'No-e', face: 'N', to: [1, 1], from: [0, 1], c: [1, -1] },
  { id: 'No-w', face: 'N', to: [-1, 1], from: [0, 1], c: [-1, -1] }
];
/** Wind forces in the eight diagonals. V: tier shear (kips); a: angle in degrees the wind blows TOWARDS,
    measured from east, anticlockwise; r: force at this angle relative to face-on (the "assumption").
    Tension is positive. */
export function braceForces(V, a, r = 1) {
  const t = a * Math.PI / 180, vx = V * r * Math.cos(t), vy = V * r * Math.sin(t), k = 1 / (4 * B.cos);
  return BRACES.map(b => k * (b.c[0] * vx + b.c[1] * vy));
}
/** Largest brace force at angle a over the face-on value. */
export const amplification = a => { const t = a * Math.PI / 180; return Math.abs(Math.cos(t)) + Math.abs(Math.sin(t)); };

/** The splice schedule: 25 levels, eight joints at each. */
export const LEVELS = (() => {
  const out = [];
  for (let k = 0; k < B.tiers; k++) {
    const head = B.legStoreys + 1 + B.tierStoreys * (k + 1);
    const floorsAbove = k < B.tiers - 1 ? B.tierStoreys : B.crownFloors;
    const Dhead = B.cornerFloor * floorsAbove / (2 * B.sin);
    for (let j = 0; j < 5; j++) {
      const fl = head - 2 * j;
      const W = shearAbove(z(fl)) / (4 * B.cos);
      const D = Dhead + (j >= 3 ? B.postKips * B.tierStoreys / B.sin : 0);
      const T = W - D;
      const bolts = Math.max(B.minBolts, 2 * Math.ceil(Math.max(0, T) / B.boltAllow / 2 - 1e-9));
      out.push({
        id: `${k + 1}-${fl}`, tier: k + 1, floor: fl, pos: j, where: j === 0 ? 'head' : j === 4 ? 'foot' : '',
        W, D, T, bolts, need: Math.max(0, T) / B.boltAllow,
        breakW: bolts * B.boltBreak + D        // the wind force at which the bolts let go
      });
    }
  }
  return out;
})();
export const levelName = l => l.floor + (l.where && l.floor % 8 === 2 && l.floor > 10 && l.floor < 50 ? (l.where === 'head' ? ' head' : ' foot') : '');
export const L30 = LEVELS.find(l => l.id === '3-30');

/** Ratio D/W at the 30th floor and the hinge of the whole story. */
export const net = (w, d = L30.D / L30.W) => (w - d) / (1 - d);      // net tension relative to the original, for wind w x original

/** Airport wind (mph) at which a level lets go. dir: 'corner' | 'face'. */
export function breakSpeed(l, damper, dir = 'corner') {
  const g = damper ? B.gustOn : B.gustOff, q = dir === 'corner' ? Math.SQRT2 : 1;
  return B.codeSpeed * Math.sqrt(l.breakW / (l.W * q * g));
}
/** Net tension at a level for airport wind u. */
export function demand(l, u, damper, dir = 'corner') {
  const g = damper ? B.gustOn : B.gustOff, q = dir === 'corner' ? Math.SQRT2 : 1;
  return l.W * q * g * (u / B.codeSpeed) ** 2 - l.D;
}
/** Once every splice is plated, the next thing to go is the leg anchorage, and that is a face-on question. */
export const legDead = (() => {
  const perFloor = (B.side * B.side * B.slabPsf + 4 * B.side * B.wallPlf) / 1000;          // kips, whole floor
  const n = B.floors - B.legStoreys - 3 + B.crownFloors;
  return perFloor * n / 2 / 4;                                                              // half goes to the outside frame, four legs
})();
export function frameSpeed(damper) {
  const g = damper ? B.gustOn : B.gustOff;
  return B.codeSpeed * Math.sqrt((legDead + B.anchorKips) / (momentBase() / B.side * g));
}
/** Weakest link: the lowest breaking speed among levels not yet plated. done: Set of level ids. */
export function weakest(done, damper) {
  let u = frameSpeed(damper), who = null;
  for (const l of LEVELS) if (!done.has(l.id)) { const s = breakSpeed(l, damper); if (s < u) { u = s; who = l; } }
  return { u, who };
}

/* ---------- the forty years at the airport ---------- */
// Annual maximum wind, Calder Point airport, fastest mile at 30 ft, mph. [year, mph, month]
export const RECORD = [
  [1938, 70, 9], [1939, 56, 9], [1940, 51, 3], [1941, 51, 1], [1942, 69, 9], [1943, 55, 9], [1944, 53, 2], [1945, 55, 11],
  [1946, 53, 10], [1947, 45, 4], [1948, 66, 10], [1949, 52, 1], [1950, 53, 9], [1951, 51, 3], [1952, 48, 12], [1953, 51, 8],
  [1954, 81, 9], [1955, 56, 9], [1956, 45, 2], [1957, 47, 1], [1958, 46, 3], [1959, 46, 12], [1960, 47, 10], [1961, 59, 9],
  [1962, 55, 8], [1963, 55, 11], [1964, 59, 3], [1965, 64, 9], [1966, 49, 2], [1967, 59, 9], [1968, 58, 8], [1969, 49, 1],
  [1970, 75, 9], [1971, 65, 9], [1972, 60, 10], [1973, 73, 8], [1974, 49, 6], [1975, 54, 9], [1976, 47, 3], [1977, 65, 10]
];
export const speeds = RECORD.map(r => r[1]);
/** The calendar of the winds that matter. Counting every annual maximum would mix two kinds of weather: winter gales, which fill the
    bottom of the record and stop at 59 mph, and hurricanes, which are the whole of the top. So the months are counted over the big ones only. */
export const BIG = 60;
export const monthCounts = (() => { const m = Array(13).fill(0); RECORD.forEach(r => { if (r[1] >= BIG) m[r[2]]++; }); return m; })();
export const bigYears = monthCounts.reduce((a, b) => a + b, 0);
/** How many of the forty annual maxima, large or small, fell in months a to b. */
export const maximaIn = (a, b) => RECORD.filter(r => r[2] >= a && r[2] <= b).length;
const DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const seasonShare = (a, b) => { let s = 0; for (let m = a; m <= b; m++) s += monthCounts[m]; return s / bigYears; };

/** Gumbel: y is the reduced variate, T the return period in years. */
export const yOfT = T => -Math.log(-Math.log(1 - 1 / T));
export const TofY = y => 1 / (1 - Math.exp(-Math.exp(-y)));
/** Maximum likelihood by a safeguarded Newton on the scale. */
export function gumbelFit(x) {
  const n = x.length, mean = x.reduce((a, b) => a + b, 0) / n; let s = Math.sqrt(x.reduce((a, b) => a + (b - mean) ** 2, 0) / n) * 0.78;
  for (let i = 0; i < 60; i++) {
    let a = 0, b = 0, c = 0; for (const v of x) { const e = Math.exp(-(v - mean) / s); a += e; b += (v - mean) * e; c += (v - mean) ** 2 * e; }
    const f = -b / a - s, fp = -(c / a - (b / a) ** 2) / (s * s) - 1, ns = s - f / fp; if (!(ns > 0)) { s /= 2; continue; }
    if (Math.abs(ns - s) < 1e-10) { s = ns; break; } s = ns;
  }
  let a = 0; for (const v of x) a += Math.exp(-(v - mean) / s);
  return { mu: mean - s * Math.log(a / n), s, n };
}
export const logLik = (x, mu, s) => { let l = 0; for (const v of x) { const q = (v - mu) / s; l -= Math.log(s) + q + Math.exp(-q); } return l; };
export const FIT = gumbelFit(speeds);
export const returnPeriod = (u, f = FIT) => TofY((u - f.mu) / f.s);
export const speedAt = (T, f = FIT) => f.mu + f.s * yOfT(T);
/** Large-sample standard error of the fitted speed at reduced variate y. */
export const seAt = (y, f = FIT) => f.s / Math.sqrt(f.n) * Math.sqrt(1.10867 + 0.51404 * y + 0.60793 * y * y);
/** 95% profile-likelihood interval on the return period of speed u. */
export function profileInterval(u, x = speeds) {
  const f = gumbelFit(x), top = logLik(x, f.mu, f.s), y0 = (u - f.mu) / f.s;
  const prof = y => { // best scale with the line pinned at (u, y)
    let lo = f.s * .4, hi = f.s * 2.6; const g = .381966; let a = lo + g * (hi - lo), b = hi - g * (hi - lo);
    let fa = logLik(x, u - a * y, a), fb = logLik(x, u - b * y, b);
    for (let i = 0; i < 48; i++) { if (fa > fb) { hi = b; b = a; fb = fa; a = lo + g * (hi - lo); fa = logLik(x, u - a * y, a); } else { lo = a; a = b; fa = fb; b = hi - g * (hi - lo); fb = logLik(x, u - b * y, b); } }
    return Math.max(fa, fb);
  };
  const edge = dir => { let a = y0, b = y0 + dir * .1; while (2 * (top - prof(b)) < 3.8415 && Math.abs(b - y0) < 8) b += dir * .2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (2 * (top - prof(m)) < 3.8415) a = m; else b = m; } return (a + b) / 2; };
  return [TofY(edge(-1)), TofY(edge(1))];
}
export const survive = (T, years) => (1 - 1 / T) ** years;

/* ---------- random numbers, seeded ---------- */
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const gumbelDraw = (r, f = FIT) => f.mu - f.s * Math.log(-Math.log(r() * .999998 + 1e-6));

/* ---------- risk while the work goes on ---------- */
/** Yearly chance of a failing wind for a given state, blending damper on and off by the chance the mains fail in such a storm. */
export const POWER_LOSS = { none: .5, gen: .05 };
export function yearlyRisk(done, gen) {
  const p = gen ? POWER_LOSS.gen : POWER_LOSS.none;
  return p / returnPeriod(weakest(done, false).u) + (1 - p) / returnPeriod(weakest(done, true).u);
}
/** Share of a year's risk that falls on one day of month m, from the calendar of the big winds. */
export const dayShare = m => monthCounts[m] / bigYears / DAYS[m];
/** The hurricane months fitted on their own: Gumbel on their maxima, with every other year known only to have stayed below its winter one. */
export const SEASON_FIT = (() => {
  const seen = [], under = []; for (const r of RECORD) (r[2] >= 8 && r[2] <= 10 ? seen : under).push(r[1]);
  const ll = (m, s) => { let l = logLik(seen, m, s); for (const v of under) l -= Math.exp(-(v - m) / s); return l; };
  let m = 47, s = 10, best = ll(m, s); for (let d = 4; d > 1e-4; d /= 2) for (let go = true; go;) { go = false; for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (s + b > 1) { const q = ll(m + a, s + b); if (q > best + 1e-12) { best = q; m += a; s += b; go = true; } } }
  return { mu: m, s };
})();

/* ---------- Corinne ----------
   A storm south of Calder Point, coming north. A trough will turn her out to sea; the only real question is when.
   The turning time is a Weibull variable; everything else is a little noisy. Positions are nautical miles from
   Calder Point (x east, y north), time in hours from the first advisory. Forecast and truth use this same process,
   so the probabilities on the chart are honest. */
export const STORM = { x: 100, y: -640, head: 346, kt: 10.6, vmax: 90, k: 2.8, lam: 32, dt: 3, hours: 108, rm: 24, decay: .5 };
export function stormStart() { return { t: 0, x: STORM.x, y: STORM.y, head: STORM.head, kt: STORM.kt, v: STORM.vmax, turned: false, bend: 1, tau: null }; }
const drawTau = (r, t) => STORM.lam * ((t / STORM.lam) ** STORM.k - Math.log(1 - r())) ** (1 / STORM.k);   // given no turn by t
/** One step of the process; mutates and returns s. */
export function stormStep(s, r) {
  if (s.tau == null) s.tau = drawTau(r, s.t);
  const dt = STORM.dt; s.t += dt;
  if (s.t >= s.tau) s.turned = true;
  if (s.turned) { // the trough has her: she swings towards the north-east and speeds up, some storms harder than others
    s.bend = 1 + (s.bend - 1) * .9 + .22 * gauss(r); const want = 414;
    s.head += Math.min(5, (want - s.head) * .13) * s.bend; s.kt = Math.min(34, s.kt + 1.0 + .5 * gauss(r)); s.v -= .9;
  }
  else { s.head += 1.5 * gauss(r) + (348 - s.head) * .08; s.kt += .35 * gauss(r); s.v += -.5 + .9 * gauss(r); }
  const a = s.head * Math.PI / 180; s.x += Math.sin(a) * s.kt * dt; s.y += Math.cos(a) * s.kt * dt;
  if (s.y > 10) s.v -= 2.2;       // cold water and land
  return s;
}
/** Wind at the airport (mph, fastest mile) from a storm centred at x, y. */
export function siteWind(s) { const d = Math.hypot(s.x, s.y), c = d < STORM.rm ? 1 : (STORM.rm / d) ** STORM.decay; return Math.max(14, s.v * c * .98); }
export function runStorm(from, r) {
  const s = { ...from }; const path = [[s.x, s.y, s.t, siteWind(s)]]; let peak = path[0][3], at = s.t, near = Math.hypot(s.x, s.y);
  while (s.t < STORM.hours) { stormStep(s, r); const w = siteWind(s); path.push([s.x, s.y, s.t, w]); if (w > peak) { peak = w; at = s.t; } near = Math.min(near, Math.hypot(s.x, s.y)); }
  return { path, peak, at, near, tau: s.tau };
}
/** The storm as it really goes in this play: states every 3 h, so that a forecast can start from any of them. */
export function trueStorm(seed) {
  const r = rng(seed), s = stormStart(), states = [{ ...s }];
  while (s.t < STORM.hours) { stormStep(s, r); states.push({ ...s }); }
  let peak = 0, at = 0, near = 1e9; states.forEach(q => { const w = siteWind(q); if (w > peak) { peak = w; at = q.t; } near = Math.min(near, Math.hypot(q.x, q.y)); });
  return { states, peak, at, near, tau: s.tau };
}
/** Kwan's forecast: n storms run forward from what can be seen now (position, motion, turned or not; never tau). */
export function ensemble(state, n, seed) {
  const r = rng(seed), out = []; for (let i = 0; i < n; i++) out.push(runStorm({ ...state, tau: state.turned ? 0 : null }, r)); return out;
}
/** Chance the building's weakest joint lets go, over an ensemble. */
export function failChance(ens, uOff, uOn, gen) {
  const p = gen ? POWER_LOSS.gen : POWER_LOSS.none; let s = 0; for (const e of ens) s += e.peak >= uOn ? 1 : e.peak >= uOff ? p : 0; return s / ens.length;
}
export const chanceOver = (ens, u) => ens.reduce((a, e) => a + (e.peak >= u), 0) / ens.length;

/* ---------- small formatters ---------- */
export const kN = k => k * 4.44822;
export const ms = mph => mph * .44704;
export const m = ft => ft * .3048;
export const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
