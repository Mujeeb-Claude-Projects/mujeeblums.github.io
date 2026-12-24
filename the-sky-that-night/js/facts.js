// The sums behind the two things the page says in words: whose light is arriving now, and what is up tonight.
import * as S from './astro.js';
import { YEAR, capital, TO_SHOW, showersFor, sayDistance } from './names.js';
import { clock, toInstant, wallTime, MONTHS } from './tz.js';

const HOUR = 3600000, DAY = 86400000;

// ---------- the star whose light is just arriving ----------
/** Highest a declination ever climbs at a latitude. */
const summit = (dec, lat) => 90 - Math.abs(lat - dec);
const decOf = v => Math.asin(S.clamp(v[2], -1, 1)) * S.DEG;

/** Typical uncertainty of a naked-eye star's distance (Hipparcos parallax error near 0.35 mas), in light-years. */
export const wobble = ly => ly * ly * 0.35 / 3261.56;

/**
 * For a night, the star that best answers "what left then and is here now?"
 * stars: { count, vec(i), mag(i), names }  place: where she is; returns null for nights beyond reach.
 */
export function lightOf(nightMs, nowMs, stars, home, there = home) {
  const N = (nowMs - nightMs) / YEAR, n = stars.names, seen = i => summit(decOf(stars.vec(i)), home.lat) > 9;
  const rot = S.skyAt(nightMs, there.lat, there.lon).rot, wasUp = i => S.altOf(S.mulMV(rot, stars.vec(i))) > 6;   // better a star that stood in the sky that night
  if (N < 0) {            // still to come: whose light will be landing then
    let best = null, bestScore = 1e9; const sky = S.skyAt(nightMs, there.lat, there.lon);
    for (let i = 0; i < stars.count; i++) { const m = stars.mag(i); if (m > 1.7) break; const ly = n.distance(i); if (!ly || ly > 120) continue; const alt = S.altOf(S.mulMV(sky.rot, stars.vec(i))); const s = m + (alt < 12 ? 6 : 0); if (s < bestScore) { bestScore = s; best = i; } }
    return best === null ? null : { type: 'coming', star: best, ly: n.distance(best), N };
  }
  if (N < 0.02) return null;
  const tol = Math.max(0.45, 0.014 * N); let best = null, score = 1e9;
  for (let i = 0; i < stars.count; i++) {
    const m = stars.mag(i); if (m > 5.2) break; const ly = n.distance(i); if (!ly) continue;
    const err = Math.abs(ly - N); if (err > tol) continue;
    const s = err / tol * 1.6 + Math.max(0, m - 1) * 0.55 + n.obscurity(i) + (seen(i) ? 0 : 5) + (wasUp(i) ? 0 : 1.1);
    if (s < score) { score = s; best = i; }
  }
  if (best !== null && score < 6) return { type: 'arriving', star: best, ly: n.distance(best), N, late: N - n.distance(best) };
  // nothing at that distance: the next bright star outward, whose light is still on the road
  best = null; score = 1e9;
  for (let i = 0; i < stars.count; i++) {
    const m = stars.mag(i); if (m > 4.6) break; const ly = n.distance(i); if (!ly || ly <= N) continue;
    const s = (ly - N) * 0.55 + Math.max(0, m) * 0.7 + n.obscurity(i) + (seen(i) ? 0 : 6) + (wasUp(i) ? 0 : 1.1);
    if (s < score) { score = s; best = i; }
  }
  return best === null ? null : { type: 'travelling', star: best, ly: n.distance(best), N };
}

const part = f => (f < 0.29 ? 'early in' : f < 0.71 ? 'around the middle of' : 'late in');
const spell = y => { const mo = Math.abs(y) * 12; return mo < 1.5 ? 'a few weeks' : mo < 11 ? `about ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'][Math.round(mo)] || 'two'} months` : 'about a year'; };
const years = y => (y < 20 ? y.toFixed(1) : String(Math.round(y)));

/** The sentence, and the longer explanation. */
export function sayLight(L, nightMs, names, daytime = false) {
  const w = lightWords(L, nightMs, names); if (w && daytime) for (const k in w) w[k] = w[k].replace(/\bnight\b/g, 'day'); return w;
}
function lightWords(L, nightMs, names) {
  if (!L) return null;
  const name = names.name(L.star).replace(/^A star/, 'a star'), ly = L.ly;
  if (L.type === 'coming') return { line: `The light you will see from ${name} on this night has been on its way for ${sayDistance(ly)} years.`, more: '' };
  if (L.type === 'travelling') {
    const t = new Date(nightMs + ly * YEAR), y = t.getUTCFullYear(), f = (t.getUTCMonth() + 0.5) / 12;
    return { line: `Light that left ${name} on this night is still on its way. It arrives ${part(f)} ${y}.`, more: `It has come ${years(L.N)} of its ${sayDistance(ly).replace('about ', '')} light-years.${L.N < 4.34 ? ' Apart from the Sun’s, no starlight from that night has reached us yet.' : ''}` };
  }
  const w = wobble(ly), late = L.late;
  const line = Math.abs(late) < Math.max(0.13, w) ? `Light that left ${name} on this night is arriving about now.`
    : late > 0 ? `Light that left ${name} on this night reached us ${spell(late)} ago.` : `Light that left ${name} on this night will reach us in ${spell(late)}.`;
  const give = w < 0.04 ? 'a couple of weeks' : w < 0.12 ? 'a month or so' : w < 0.3 ? 'a few months' : w < 0.7 ? 'half a year' : w < 1.5 ? 'a year' : 'a year or two';
  return { line, more: `${capital(name)} is ${ly < 100 ? ly.toFixed(1) : Math.round(ly)} light-years away, give or take ${give}. This night was ${L.N.toFixed(1)} years ago.` };
}

/** When a star can next be seen from a place in a dark sky: { ms, alt, az, soon } or null if it never rises there. */
export function whenUp(vJ, fromMs, home, need = 14) {
  if (summit(decOf(vJ), home.lat) < 6) return null;
  const want = Math.min(need, summit(decOf(vJ), home.lat) - 2);
  for (let day = 0; day < 366; day += day < 2 ? 1 : 4) {
    let best = null;
    for (let k = 0; k < 96; k++) {
      const ms = fromMs + day * DAY + k * HOUR / 4, sun = S.bodyAltAz('Sun', ms, home.lat, home.lon).alt; if (sun > -11) { if (best) break; continue; }
      const p = S.altAzOf(vJ, ms, home.lat, home.lon); if (p.alt < want) { if (best && best.alt > want + 12) break; continue; }
      const w = wallTime(home.zone, ms), late = w.h >= 12 && w.h < 23 ? 0 : w.h === 23 ? 10 : w.h === 0 ? 20 : 28; const s = Math.min(p.alt, 50) - late;
      if (!best || s > best.s) best = { ms, alt: p.alt, az: p.az, s, soon: day < 1, day };
    }
    if (best) return best;
  }
  return null;
}
export const monthOf = (ms, zone) => { const w = wallTime(zone, ms); return MONTHS[w.mo - 1]; };

// ---------- tonight ----------
/** The moment that "tonight" opens on: now, if it is dark; otherwise ten in the evening, or the first properly dark moment after. */
export function tonightMoment(now, home) {
  const alt = ms => S.bodyAltAz('Sun', ms, home.lat, home.lon).alt;
  if (alt(now) < -10) return { ms: now, live: true };
  const w = wallTime(home.zone, now); let ms = toInstant(home.zone, w.y, w.mo, w.d, 22, 0).ms; if (ms < now - HOUR) ms += DAY;
  let best = ms, low = 99; for (let k = 0; k <= 20; k++) { const t = ms + k * HOUR / 4, a = alt(t); if (a < -13) return { ms: t, live: false }; if (a < low) { low = a; best = t; } }
  return { ms: best, live: false };
}

/** The night around a moment: sunset, darkness, dawn. Any of them may be null near the poles. */
export function nightAround(ms, home) {
  const noon = (() => { const w = wallTime(home.zone, ms - 12 * HOUR); return toInstant(home.zone, w.y, w.mo, w.d, 12, 0).ms; })();
  const set = S.sunCrossing(noon, home.lat, home.lon, 0, -1), dusk = S.sunCrossing(noon, home.lat, home.lon, -9, -1);
  const dawn = S.sunCrossing(noon + 4 * HOUR, home.lat, home.lon, -9, 1), rise = S.sunCrossing(noon + 4 * HOUR, home.lat, home.lon, 0, 1);
  return { noon, set, dusk, dawn, rise };
}

const height = a => (a > 62 ? 'almost overhead' : a > 38 ? 'high' : a > 17 ? 'halfway up' : 'low');
const placeOf = p => (p.alt > 62 ? 'almost overhead' : `${height(p.alt)} in the ${S.wind(p.az)}`);

/** Everything the "tonight" panel says. */
export function tonight(now, home, figures) {
  const T = tonightMoment(now, home), z = home.zone, night = nightAround(T.ms, home), say = ms => clock(z, ms), near = ms => clock(z, Math.round(ms / 300000) * 300000);
  const sky = S.skyAt(T.ms, home.lat, home.lon), out = { ms: T.ms, live: T.live, night, planets: [], sky };
  // the dark hours
  if (!night.set && night.dusk) out.dark = `The Sun does not rise here at this time of year. It is fully dark from about ${say(night.dusk)}.`;
  else if (night.dusk && night.dawn && night.dawn > night.dusk) out.dark = `The Sun ${night.set && night.set < now ? 'set' : 'sets'} at ${say(night.set)}. The stars are out by ${near(night.dusk)}, and stay until about ${near(night.dawn)}.`;
  else out.dark = sky.sunAlt > -9 ? 'At this time of year the sky here never gets properly dark.' : 'At this time of year it is dark here for most of the day.';
  const from = night.dusk || T.ms - 5 * HOUR, to = night.dawn && night.dawn > from ? night.dawn : T.ms + 6 * HOUR;
  // Moon
  const lit = Math.round(sky.moonLit * 100), mr = S.riseSet('Moon', from - 14 * HOUR, home.lat, home.lon, 1, 1.6);
  let moonSet = mr && S.riseSet('Moon', mr, home.lat, home.lon, -1, 1.2), rise = mr;
  if (mr && moonSet && moonSet < from) { rise = S.riseSet('Moon', moonSet, home.lat, home.lon, 1, 1.4); moonSet = rise && S.riseSet('Moon', rise, home.lat, home.lon, -1, 1.2); }
  const name = S.phaseName(sky); out.moonName = name; out.moonLit = lit;
  const at = S.bodyAltAz('Moon', Math.max(now, from), home.lat, home.lon);
  if (!rise || !moonSet || rise > to) out.moon = `${name}. It does not show itself in the dark hours tonight, which leaves the sky to the stars.`;
  else {
    const verb = rise < now ? 'rose' : 'rises', set = moonSet < now ? 'set' : 'sets', next = moonSet > to ? (wallTime(z, moonSet).d !== wallTime(z, to).d || wallTime(z, moonSet).h > 11 ? ' tomorrow' : '') : '';
    out.moon = `${name}${lit < 98 ? `, ${lit}% lit` : ''}. It ${verb} at ${say(rise)} and ${set} at ${say(moonSet)}${next}.` + (lit > 80 && moonSet > to ? ' Bright enough to walk by, and to hide the fainter stars.' : lit < 40 && moonSet < from + 4 * HOUR ? ' After that the sky is properly dark.' : '');
    if (at.alt > 0) out.moonAt = at;
  }
  // planets
  for (const p of S.PLANETS) {
    let first = null, last = null, best = null; const vis = p === 'Venus' || p === 'Jupiter' ? -4 : p === 'Mercury' ? -7 : -8;
    const s0 = Math.ceil((night.set || from) / 600000) * 600000, s1 = night.rise && night.rise > s0 ? night.rise : to;
    for (let ms = s0; ms <= s1; ms += 10 * 60000) {
      const a = S.bodyAltAz(p, ms, home.lat, home.lon); if (a.alt < 6) continue; if (S.bodyAltAz('Sun', ms, home.lat, home.lon).alt > vis) continue;
      first ??= ms; last = ms; const w = wallTime(z, ms), awake = w.h >= 16 && w.h < 23 ? 0 : w.h === 23 ? 10 : w.h === 0 ? 22 : 30; const sc = Math.min(a.alt, 45) - awake; if (!best || sc > best.sc) best = { ...a, ms, sc };
    }
    if (!first) continue;
    const early = first < from + 40 * 60000, dawnish = last > to - 40 * 60000;
    const span = early && dawnish ? 'all night' : early ? `until about ${near(last)}` : dawnish ? `from about ${near(first)} until dawn` : `from about ${near(first)} until ${near(last)}`;
    const mag = sky.planets.find(q => q.name === p).mag;
    out.planets.push({ name: p, text: `${capital(placeOf(best))} ${best.ms < from + 60 * 60000 ? 'as it gets dark' : best.ms > to - 50 * 60000 ? 'just before sunrise' : `at ${near(best.ms)}`}. Up ${span}.`, best, mag });
  }
  const missing = S.PLANETS.filter(p => !out.planets.some(q => q.name === p));
  out.missing = missing.length === 5 ? 'None of the bright planets is up in the dark tonight.' : missing.length ? `${missing.length > 1 ? missing.slice(0, -1).join(', ') + ' and ' + missing.at(-1) : missing[0]} ${missing.length > 1 ? 'are' : 'is'} too close to the Sun to see.` : '';
  // one to show a child: early evening, high enough, bright enough
  const w = wallTime(z, from + 30 * 60000), kid0 = Math.max(from + 20 * 60000, Math.min(toInstant(z, w.y, w.mo, w.d, 19, 15).ms, to));
  let pick = null; for (const wait of [0, 45, 90]) { const kidMs = Math.min(kid0 + wait * 60000, to), kid = S.skyAt(kidMs, home.lat, home.lon); for (const f of figures) {
    const t = TO_SHOW[f.id]; if (!t) continue; let low = 90, n = 0, sum = [0, 0, 0];
    for (const l of f.lines) for (let k = 0; k < l.length; k += 2) { const d = S.mulMV(kid.rot, S.vecFromRaDec(l[k], l[k + 1])); low = Math.min(low, S.altOf(d)); for (let c = 0; c < 3; c++) sum[c] += d[c]; n++; }
    const d = S.norm(sum), alt = S.altOf(d); if (low < (f.id === 'UMa' ? 4 : 6) || alt < 16) continue;
    const near = S.angleBetween(d, kid.moon) < 14 && kid.moonLit > 0.6 ? 2 : 0, score = t[0] + Math.min(alt, 50) / 22 - near - (kid.moonLit > 0.6 && kid.moonAlt > 0 && t[0] < 7 ? 1.5 : 0) - wait / 110;
    if (!pick || score > pick.score) pick = { f, score, alt, az: S.azOf(d), ms: kidMs, text: t[1] };
  } }
  if (pick && night.dusk) out.show = { figure: pick.f, text: pick.text, where: `At ${near(pick.ms)} it is ${placeOf(pick)}.`, ms: pick.ms, az: pick.az, alt: pick.alt };
  // meteors
  const el = S.Astronomy.SunPosition(new Date(T.ms)).elon, sh = showersFor(el)[0];
  if (sh && sh.now > 6) { const r = S.altOf(S.mulMV(sky.rot, S.vecFromRaDec(...sh.at))); if (r > 5) out.shower = `The ${sh.name} are falling this week, a yearly shower of shooting stars. ${sky.moonLit > 0.6 && sky.moonAlt > 0 ? 'The Moon will drown most of them, but not all.' : 'Lie back, look anywhere dark, and give it twenty minutes.'}`; }
  return out;
}
