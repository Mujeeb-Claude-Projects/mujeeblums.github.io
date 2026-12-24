// Where everything is. Positions come from astronomy-engine (Don Cross, MIT);
// this file turns them into directions in one simple frame that the renderer, the portraits and the posters share:
//   x = east, y = straight up, z = south     (so north is -z)
// Matrices are column-major arrays of nine numbers, ready for WebGL.

const A = window.Astronomy;
export const Astronomy = A;
export const RAD = Math.PI / 180, DEG = 180 / Math.PI;
export const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const KM_AU = 149597870.7;

// ---------- small vector kit ----------
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mulMV = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const mulMM = (a, b) => { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
export const transpose = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const angleBetween = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b)) * DEG;
export function slerp(a, b, t) {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 1e-5) return norm([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
  const s = Math.sin(w), p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}
function orthonormal(m) {                       // tidy a nearly-rotation matrix
  const x = norm([m[0], m[1], m[2]]); let y = [m[3], m[4], m[5]];
  const d = dot(x, y); y = norm([y[0] - d * x[0], y[1] - d * x[1], y[2] - d * x[2]]);
  return [...x, ...y, ...cross(x, y)];
}

// ---------- directions ----------
export const dirFromAltAz = (alt, az) => { const c = Math.cos(alt * RAD); return [Math.sin(az * RAD) * c, Math.sin(alt * RAD), -Math.cos(az * RAD) * c]; };
export const altOf = d => Math.asin(clamp(d[1] / Math.hypot(d[0], d[1], d[2]), -1, 1)) * DEG;
export const azOf = d => (Math.atan2(d[0], -d[2]) * DEG + 360) % 360;
export const vecFromRaDec = (raDeg, dec) => [Math.cos(dec * RAD) * Math.cos(raDeg * RAD), Math.cos(dec * RAD) * Math.sin(raDeg * RAD), Math.sin(dec * RAD)];

/** Atmospheric refraction in degrees for a true altitude (Saemundsson, as used by astronomy-engine's 'normal'). */
export function refraction(alt) {
  const h = Math.max(alt, -1);
  let r = (1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD)) / 60;
  if (alt < -1) r *= (alt + 90) / 89;
  return r;
}
export function refract(d) {
  const alt = altOf(d);
  return dirFromAltAz(Math.min(90, alt + refraction(alt)), azOf(d));
}
/** Air mass (Kasten & Young 1989) for an apparent altitude in degrees. */
export const airmass = alt => { const h = Math.max(alt, -0.5); return 1 / (Math.sin(h * RAD) + 0.50572 * Math.pow(h + 6.07995, -1.6364)); };
export const EXTINCTION = 0.19;                 // magnitudes per air mass on a clear night near sea level

const fromEngine = r => [r.rot[0][0], r.rot[0][1], r.rot[0][2], r.rot[1][0], r.rot[1][1], r.rot[1][2], r.rot[2][0], r.rot[2][1], r.rot[2][2]];

/** Equator of date to our horizon frame, for a sidereal angle (degrees) and latitude. */
function horizonMatrix(lst, lat) {
  const sl = Math.sin(lat * RAD), cl = Math.cos(lat * RAD), st = Math.sin(lst * RAD), ct = Math.cos(lst * RAD);
  // rows: east, up, south
  const E = [-st, ct, 0], U = [cl * ct, cl * st, sl], S = [sl * ct, sl * st, -cl];
  return [E[0], U[0], S[0], E[1], U[1], S[1], E[2], U[2], S[2]];
}

/**
 * Everything about the sky at one instant and place, before refraction.
 * Vectors named *J are J2000 equatorial; the rest are in the horizon frame.
 */
export function skyAt(ms, lat, lon) {
  const time = A.MakeTime(new Date(ms));
  const obs = new A.Observer(lat, lon, 0);
  const lst = A.SiderealTime(time) * 15 + lon;
  const pn = fromEngine(A.Rotation_EQJ_EQD(time));
  const topo = body => { const v = A.Equator(body, time, obs, false, true).vec; return [v.x, v.y, v.z]; };
  const sunV = topo('Sun'), moonV = topo('Moon');
  const geoMoonV = (v => [v.x, v.y, v.z])(A.GeoVector('Moon', time, true));
  const ax = A.RotationAxis('Moon', time);
  const a0 = ax.ra * 15 * RAD, n = [ax.north.x, ax.north.y, ax.north.z];
  const Q = [-Math.sin(a0), Math.cos(a0), 0], M = cross(n, Q), W = ax.spin * RAD;
  const prime = [0, 1, 2].map(i => Q[i] * Math.cos(W) + M[i] * Math.sin(W));
  const moonJ = norm(moonV);
  const s = {
    ms, lat, lon, lst, pn,
    sunJ: norm(sunV), sunDist: Math.hypot(...sunV),
    moonJ, moonDist: Math.hypot(...moonV) * KM_AU,
    moonAxesJ: [...prime, ...cross(n, prime), ...n],      // columns: lon 0, lon 90 east, north
    geoMoonJ: norm(geoMoonV), geoMoonDist: Math.hypot(...geoMoonV) * KM_AU,
    planets: PLANETS.map(name => ({ name, j: norm(topo(name)), mag: A.Illumination(name, time).mag })),
  };
  return finish(s);
}

function finish(s) {
  s.rot = mulMM(horizonMatrix(s.lst, s.lat), s.pn);
  s.sun = mulMV(s.rot, s.sunJ);
  s.moon = mulMV(s.rot, s.moonJ);
  s.moonAxes = mulMM(s.rot, s.moonAxesJ);
  for (const p of s.planets) p.d = mulMV(s.rot, p.j);
  // direction of sunlight arriving at the Moon, and how much of the face is lit
  const k = s.moonDist / KM_AU, S = s.sunDist;
  s.moonLight = norm([0, 1, 2].map(i => s.sun[i] * S - s.moon[i] * k));
  s.moonPhaseAngle = Math.acos(clamp(-dot(s.moonLight, s.moon), -1, 1)) * DEG;     // 0 = full
  s.moonLit = (1 + Math.cos(s.moonPhaseAngle * RAD)) / 2;
  s.sunAlt = altOf(s.sun); s.moonAlt = altOf(s.moon);
  s.moonRadius = Math.asin(1737.4 / s.moonDist) * DEG;
  s.sunRadius = Math.asin(695700 / (s.sunDist * KM_AU)) * DEG;
  eclipses(s);
  return s;
}

function eclipses(s) {
  // Earth's shadow at the Moon's distance, as seen from the centre of the Earth
  const px = Math.asin(6378 / s.geoMoonDist) * DEG, ps = 0.00244, rs = s.sunRadius;
  const umbra = 1.02 * (px + ps - rs), penumbra = 1.02 * (px + ps + rs);
  const anti = mulMV(s.rot, s.sunJ).map(x => -x), gm = mulMV(s.rot, s.geoMoonJ);
  const off = [0, 1, 2].map(i => (anti[i] - gm[i]) * DEG / s.moonRadius);
  const d = Math.hypot(...off) * s.moonRadius;
  s.lunar = d < penumbra + s.moonRadius ? { off, umbra: umbra / s.moonRadius, penumbra: penumbra / s.moonRadius, depth: clamp((umbra + s.moonRadius - d) / (2 * s.moonRadius), 0, 1) } : null;
  // the Moon in front of the Sun
  s.sunMoonSep = angleBetween(s.sun, s.moon);
  const R = s.sunRadius, r = s.moonRadius, q = s.sunMoonSep;
  let hidden = 0;
  if (q < R + r) {
    if (q <= Math.abs(R - r)) hidden = r >= R ? 1 : (r * r) / (R * R);
    else {
      const a = Math.acos(clamp((q * q + R * R - r * r) / (2 * q * R), -1, 1)), b = Math.acos(clamp((q * q + r * r - R * R) / (2 * q * r), -1, 1));
      hidden = (R * R * (a - Math.sin(2 * a) / 2) + r * r * (b - Math.sin(2 * b) / 2)) / (Math.PI * R * R);
    }
  }
  s.sunHidden = hidden;
}

/** Brightness of the Moon relative to full (Krisciunas & Schaefer 1991). */
export const moonBrightness = phaseAngle => Math.pow(10, -0.4 * (0.026 * phaseAngle + 4e-9 * phaseAngle ** 4));

// ---------- travelling from one night to another ----------
const turn = x => ((x % 360) + 540) % 360 - 180;
const eclLon = v => { const e = 23.43928 * RAD; return Math.atan2(v[1] * Math.cos(e) + v[2] * Math.sin(e), v[0]) * DEG; };
const eclLat = v => { const e = 23.43928 * RAD; return Math.asin(clamp(v[2] * Math.cos(e) - v[1] * Math.sin(e), -1, 1)) * DEG; };
const fromEcl = (lon, lat) => { const e = 23.43928 * RAD, c = Math.cos(lat * RAD), x = c * Math.cos(lon * RAD), y = c * Math.sin(lon * RAD), z = Math.sin(lat * RAD); return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)]; };

/**
 * A path between two skies. at(0) is exactly the first and at(1) exactly the second; between them the stars wheel
 * about the pole in the true sense of time, the Moon runs through its phases, and Sun and planets slide along the zodiac.
 */
export function journey(a, b, turns = 1) {
  const sense = b.ms >= a.ms ? 1 : -1;
  let dLst = turn(b.lst - a.lst); if (dLst * sense < 0) dLst += 360 * sense; dLst += 360 * sense * (turns - 1);
  const sunA = eclLon(a.sunJ), dSun = turn(eclLon(b.sunJ) - sunA);
  const elA = eclLon(a.moonJ) - sunA; let dEl = turn(eclLon(b.moonJ) - eclLon(b.sunJ) - elA);
  if (Math.abs(b.ms - a.ms) > 12 * 86400000) { if (dEl * sense < 0) dEl += 360 * sense; if (Math.abs(dEl) < 200) dEl += 360 * sense; }
  const latA = eclLat(a.moonJ), latB = eclLat(b.moonJ), sLatA = eclLat(a.sunJ), sLatB = eclLat(b.sunJ);
  // how the Moon's face sits relative to our line of sight, at both ends
  const sight = s => { const d = s.moonJ, n = [0, 0, 1], e = norm(cross(n, d)); return [...e, ...cross(d, e), ...d]; };
  const relA = mulMM(transpose(sight(a)), a.moonAxesJ), relB = mulMM(transpose(sight(b)), b.moonAxesJ);
  return {
    ms: t => lerp(a.ms, b.ms, t),
    at(t, wheel = t) {
      if (t <= 0) return a; if (t >= 1) return b;
      const lonS = sunA + dSun * t;
      const s = {
        ms: lerp(a.ms, b.ms, t), lat: lerp(a.lat, b.lat, t), lon: b.lon, lst: a.lst + dLst * wheel,
        pn: orthonormal(a.pn.map((x, i) => lerp(x, b.pn[i], t))),
        sunJ: fromEcl(lonS, lerp(sLatA, sLatB, t)), sunDist: lerp(a.sunDist, b.sunDist, t),
        moonJ: fromEcl(lonS + elA + dEl * t, lerp(latA, latB, t)), moonDist: lerp(a.moonDist, b.moonDist, t), geoMoonDist: lerp(a.geoMoonDist, b.geoMoonDist, t),
        planets: a.planets.map((p, i) => ({ name: p.name, j: slerp(p.j, b.planets[i].j, t), mag: lerp(p.mag, b.planets[i].mag, t) })),
      };
      s.geoMoonJ = s.moonJ;
      s.moonAxesJ = mulMM(sight(s), orthonormal(relA.map((x, i) => lerp(x, relB[i], t))));
      finish(s); s.lunar = t < 0.02 ? a.lunar : t > 0.98 ? b.lunar : null; if (t > 0.03 && t < 0.97) s.sunHidden = 0;
      return s;
    },
  };
}

// ---------- plain facts for the panels ----------
const AU_LY = 63241.077;
export const kmPerLightSecond = 299792.458;

export function phaseName(s) {
  // elongation east of the Sun along the ecliptic, 0..360
  const el = (eclLon(s.moonJ) - eclLon(s.sunJ) + 720) % 360;
  if (el < 7 || el > 353) return 'New Moon';
  if (el < 83) return 'Waxing crescent';
  if (el <= 97) return 'First quarter';
  if (el < 173) return 'Waxing gibbous';
  if (el <= 187) return 'Full Moon';
  if (el < 263) return 'Waning gibbous';
  if (el <= 277) return 'Last quarter';
  return 'Waning crescent';
}

export const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const wind = az => WINDS[Math.round(az / 45) % 8];

export function observer(lat, lon) { return new A.Observer(lat, lon, 0); }

/** Next time after ms (within `days`) that the Sun's centre passes `alt` degrees, rising (+1) or setting (-1). */
export function sunCrossing(ms, lat, lon, alt, dir, days = 1.2) {
  const r = alt === 0
    ? A.SearchRiseSet('Sun', observer(lat, lon), dir, new Date(ms), days)
    : A.SearchAltitude('Sun', observer(lat, lon), dir, new Date(ms), days, alt);
  return r ? r.date.getTime() : null;
}
export function riseSet(body, ms, lat, lon, dir, days = 1.2) {
  const r = A.SearchRiseSet(body, observer(lat, lon), dir, new Date(ms), days);
  return r ? r.date.getTime() : null;
}
export function bodyAltAz(body, ms, lat, lon) {
  const t = A.MakeTime(new Date(ms)), o = observer(lat, lon), e = A.Equator(body, t, o, true, true), h = A.Horizon(t, o, e.ra, e.dec, 'normal');
  return { alt: h.altitude, az: h.azimuth };
}
export const distanceAu = (body, ms) => { const v = A.GeoVector(body, new Date(ms), true); return Math.hypot(v.x, v.y, v.z); };
export { AU_LY, KM_AU };
/** IAU constellation (three letters) that contains a J2000 direction. */
export function constellationAt(vJ) {
  const ra = ((Math.atan2(vJ[1], vJ[0]) * DEG + 360) % 360) / 15, dec = Math.asin(clamp(vJ[2], -1, 1)) * DEG;
  return A.Constellation(ra, dec).symbol;
}
/** Altitude and azimuth of a J2000 direction at an instant (refracted). */
export function altAzOf(vJ, ms, lat, lon) {
  const t = A.MakeTime(new Date(ms)), rot = mulMM(horizonMatrix(A.SiderealTime(t) * 15 + lon, lat), fromEngine(A.Rotation_EQJ_EQD(t)));
  const d = refract(mulMV(rot, vJ)); return { alt: altOf(d), az: azOf(d) };
}
