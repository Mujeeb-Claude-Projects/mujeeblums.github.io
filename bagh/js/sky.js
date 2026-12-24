/* Sun, moon and calendar for Mardan. Low-precision formulas: good to a fraction of a degree, which is all a painting needs. */
export const LAT = 34.198, LON = 72.05, TZ = 5;
const R = Math.PI / 180, sin = x => Math.sin(x * R), cos = x => Math.cos(x * R);
const days = t => t / 864e5 + 2440587.5 - 2451545;
const altaz = (ra, dec, d) => {
  const st = (280.46062 + 360.98564737 * d + LON) % 360, H = st - ra;
  const alt = Math.asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H)) / R;
  return { alt, H: ((H + 540) % 360) - 180 };
};
export function sun(t) {
  const d = days(t), g = 357.529 + .98560028 * d, l = 280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g), e = 23.439;
  return { ...altaz(Math.atan2(cos(e) * sin(l), cos(l)) / R, Math.asin(sin(e) * sin(l)) / R, d), l };
}
export function moon(t) {
  const d = days(t), L = 218.316 + 13.176396 * d, M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.850 + 12.190749 * d, Ms = 357.529 + .9856 * d;
  const l = L + 6.289 * sin(M) + 1.274 * sin(2 * D - M) + .658 * sin(2 * D) - .186 * sin(Ms), b = 5.128 * sin(F), e = 23.439;
  const ra = Math.atan2(sin(l) * cos(e) - Math.tan(b * R) * sin(e), cos(l)) / R, dec = Math.asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l)) / R;
  const el = (((l - sun(t).l) % 360) + 360) % 360;               // 0 new, 90 first quarter, 180 full
  return { ...altaz(ra, dec, d), el, lit: (1 - Math.cos(el * R)) / 2 };
}
export const local = t => new Date(t + TZ * 36e5);              // read with getUTC*
export const dayNo = t => Math.floor((t / 36e5 + TZ - 3) / 24); // a new day begins at three in the morning
export function hijri(t) {   // Pakistan usually starts a month a day after the Umm al-Qura calendar
  try { const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'Asia/Karachi', month: 'numeric', day: 'numeric' }).formatToParts(new Date(t - 864e5)); const g = k => +p.find(x => x.type === k).value; return { m: g('month'), d: g('day') }; } catch (e) { return { m: 0, d: 0 }; }
}
