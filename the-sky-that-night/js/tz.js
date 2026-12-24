// Civil time in any place, on any date, through the IANA zones that the browser carries.

const formatters = new Map();
function formatter(zone) {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', era: 'short',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formatters.set(zone, f);
  }
  return f;
}

// In 2026 several places stopped changing their clocks (tzdata 2026b to 2026f).
// Phones with older zone data would be an hour out, so those rules are written down here.
// zone: [instant from which it holds, minutes east of UTC]
const NEW_RULES = {
  'America/Vancouver': [Date.UTC(2026, 10, 1, 9), -420],
  'America/Edmonton': [Date.UTC(2026, 10, 1, 8), -360],
  'America/Inuvik': [Date.UTC(2026, 10, 1, 8), -360],
  'America/Winnipeg': [Date.UTC(2026, 10, 1, 7), -300],
  'Africa/Casablanca': [Date.UTC(2026, 8, 20, 1), 0],
};

/** Minutes east of UTC in `zone` at the instant `ms`. */
export function offsetAt(zone, ms) {
  const fixed = /^UTC([+-]\d+(?:\.\d+)?)$/.exec(zone);     // our own notation for bare coordinates at sea
  if (fixed) return Number(fixed[1]) * 60;
  const rule = NEW_RULES[zone];
  if (rule && ms >= rule[0]) return rule[1];
  const p = {};
  for (const { type, value } of formatter(zone).formatToParts(new Date(ms))) p[type] = value;
  const year = p.era === 'BC' ? 1 - Number(p.year) : Number(p.year);
  const wall = Date.UTC(year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (wall - Math.floor(ms / 1000) * 1000) / 60000;
}

/**
 * Wall-clock time in a zone to an instant.
 * Returns { ms, note } where note is 'gap' (the clocks skipped that hour; moved on by the size of the jump),
 * 'twice' (the hour happened twice; the first is used) or ''.
 */
export function toInstant(zone, y, mo, d, h, mi) {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const before = offsetAt(zone, wall - 86400000), after = offsetAt(zone, wall + 86400000);
  const fits = [];
  for (const off of new Set([before, after, offsetAt(zone, wall - before * 60000), offsetAt(zone, wall - after * 60000)])) {
    const ms = wall - off * 60000;
    if (offsetAt(zone, ms) === off) fits.push(ms);
  }
  fits.sort((a, b) => a - b);
  if (fits.length) return { ms: fits[0], note: fits.length > 1 && fits[1] !== fits[0] ? 'twice' : '' };
  return { ms: wall - before * 60000, note: 'gap' };
}

/** Calendar parts of an instant as read on a wall in `zone`. */
export function wallTime(zone, ms) {
  const t = new Date(Math.round(ms + offsetAt(zone, ms) * 60000));
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), dow: t.getUTCDay() };
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function clock(zone, ms) {
  const w = wallTime(zone, ms + 30000);
  const h12 = w.h % 12 || 12;
  return `${h12}:${String(w.mi).padStart(2, '0')} ${w.h < 12 ? 'am' : 'pm'}`;
}
export function longDate(zone, ms) {
  const w = wallTime(zone, ms);
  return `${DAYS[w.dow]} ${w.d} ${MONTHS[w.mo - 1]} ${w.y}`;
}
export function utcLabel(zone, ms) {
  const off = offsetAt(zone, ms), a = Math.abs(off), m = Math.round(a % 60);
  return `UTC${off < 0 ? '\u2212' : '+'}${Math.floor(a / 60)}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}
