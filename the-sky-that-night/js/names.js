// Turning catalogue entries into plain sentences.
import { DEG, RAD, vecFromRaDec, distanceAu, KM_AU, wind, clamp } from './astro.js';
import { wallTime, MONTHS } from './tz.js';

const GREEK = { Alp: 'Alpha', Bet: 'Beta', Gam: 'Gamma', Del: 'Delta', Eps: 'Epsilon', Zet: 'Zeta', Eta: 'Eta', The: 'Theta', Iot: 'Iota', Kap: 'Kappa', Lam: 'Lambda', Mu: 'Mu', Nu: 'Nu', Xi: 'Xi', Omi: 'Omicron', Pi: 'Pi', Rho: 'Rho', Sig: 'Sigma', Tau: 'Tau', Ups: 'Upsilon', Phi: 'Phi', Chi: 'Chi', Psi: 'Psi', Ome: 'Omega' };
const SUPER = ['', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
const BETTER = { 71683: 'Alpha Centauri', 71681: 'Alpha Centauri', 104214: '61 Cygni', 16537: 'Epsilon Eridani', 8102: 'Tau Ceti', 108870: 'Epsilon Indi', 57939: 'Groombridge 1830' };

export const YEAR = 31557600000;                         // a Julian year, the year in "light-year"

export class Stars {
  constructor(info, figures) { this.info = info; this.byCon = Object.fromEntries(figures.map(f => [f.id, f])); this.index = new Map(info.map((r, i) => [r[0], i])); }
  con(i) { return this.byCon[this.info[i][4]]; }
  distance(i) { return this.info[i][5]; }
  /** A name a person would use, or a catalogue name if there is no other. */
  name(i) {
    const [hip, proper, bayer, flam, con] = this.info[i], gen = this.byCon[con]?.gen || '';
    if (BETTER[hip]) return BETTER[hip];
    if (proper) return proper;
    if (bayer) { const m = /^([A-Z][a-z]{1,2})-?(\d)?/.exec(bayer); if (m && GREEK[m[1]]) return `${GREEK[m[1]]}${m[2] ? SUPER[+m[2]] : ''} ${gen}`; }
    if (flam) return `${flam} ${gen}`;
    return this.byCon[con] ? `A star in ${this.byCon[con].name}` : 'A star';
  }
  hasName(i) { const r = this.info[i]; return !!(r[1] || BETTER[r[0]]); }
  /** How little a name would mean to anyone: 0 for Vega, more for Xi Bootis, a lot for a number. */
  obscurity(i) { const r = this.info[i]; return this.hasName(i) ? 0 : r[2] ? 0.9 : r[3] ? 2 : 6; }
  /** What kind of star: colour and stage of life from its spectrum and true brightness. */
  kind(i, mag) {
    const [, , , , , ly, sp] = this.info[i], abs = ly ? mag - 5 * Math.log10(ly / 32.6156) : null, lum = abs === null ? null : Math.pow(10, 0.4 * (4.83 - abs));
    const m = /[OBAFGKM]/.exec(sp), c = m ? m[0] : '', colour = { O: 'blue', B: 'blue-white', A: 'white', F: 'yellow-white', G: 'yellow', K: 'orange', M: 'red' }[c] || '';
    const l = /(Ia|Iab|Ib|III|II|IV|V|I)(?![A-Z])/.exec(sp.replace(/^[^OBAFGKM]*/, '').slice(1))?.[1] || '';
    let stage = 'star';
    if (/^I(a|ab|b)?$/.test(l)) stage = 'supergiant'; else if (l === 'II') stage = 'bright giant'; else if (l === 'III') stage = 'giant';
    else if (!l && abs !== null) { if (abs < -4.5) stage = 'supergiant'; else if ('GKM'.includes(c) && c && abs < 2.8) stage = 'giant'; }
    return { colour, stage, lum, giant: stage !== 'star' };
  }
}

export const aOrAn = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
export const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
const group = n => Math.round(n).toLocaleString('en-US');

/** Light-years, said no more exactly than they are known. */
export function sayDistance(ly) {
  if (ly < 20) return ly.toFixed(1);
  if (ly < 100) return String(Math.round(ly));
  if (ly < 1000) return 'about ' + group(Math.round(ly / 10) * 10);
  return 'roughly ' + group(Math.round(ly / 100) * 100);
}
/** The year in which light left, for a distance and the night it was seen on. */
export function sayDeparture(ly, ms, zone) {
  const w = wallTime(zone, ms), when = w.y + (w.mo - 0.5) / 12 - ly;
  if (ly < 30) return `in ${Math.floor(when)}`;
  if (ly < 250) return `around ${Math.round(when)}`;
  if (when > 1000) return `around the year ${Math.round(when / 10) * 10}`;
  if (when > 100) return `around the year ${Math.round(when / 50) * 50}`;
  return `about ${group(Math.round(ly / 100) * 100)} years earlier`;
}
export function sayTimes(l) {
  if (l < 0.02) return 'It gives off far less light than the Sun.';
  if (l < 0.75) return `It gives off about ${l < 0.15 ? 'a tenth of' : l < 0.29 ? 'a quarter of' : l < 0.42 ? 'a third of' : 'half'} the light of the Sun.`;
  if (l < 1.4) return 'It gives off about as much light as the Sun.';
  if (l < 10) return `It gives off about ${l.toFixed(l < 3 ? 1 : 0).replace('.0', '')} times the light of the Sun.`;
  const p = Math.pow(10, Math.floor(Math.log10(l)) - (l < 100 ? 0 : 1)); return `It gives off about ${group(Math.round(l / p) * p)} times the light of the Sun.`;
}

// A few words about stars that have a story. Keyed by Hipparcos number.
export const NOTES = {
  32349: 'The brightest star in the night sky. A white dwarf keeps it company: as heavy as the Sun, as small as the Earth, and lost in the glare.',
  30438: 'Second only to Sirius. Spacecraft find their way by it.',
  71683: 'The nearest neighbours the Sun has. What looks like one star is two, circling each other every eighty years.',
  71681: 'The nearest neighbours the Sun has. What looks like one star is two, circling each other every eighty years.',
  69673: 'An ageing giant about 25 times as wide as the Sun. Our own Sun will look something like this near the end.',
  91262: 'About fourteen thousand years ago this was the pole star, and in about twelve thousand it will be again.',
  24608: 'Two golden giants so close together that they circle each other every 104 days.',
  24436: 'A young supergiant, burning so fast that it will be gone while the Sun is still middle-aged.',
  37279: 'Its name means “before the dog”. In northern skies it rises a little ahead of Sirius.',
  27989: 'So wide that, put in the Sun’s place, it would swallow the Earth. It will end as a supernova, and nobody knows which century.',
  7588: 'It spins so fast that it bulges: much wider around the middle than from pole to pole.',
  97649: 'It turns once in about nine hours, and is flattened by its own spin.',
  21421: 'The eye of the bull. It only happens to stand in front of the V of stars around it, which is more than twice as far away.',
  80763: 'The name means “rival of Mars”, for the colour. A supergiant close to the end of its life.',
  65474: 'Two hot stars almost touching, circling each other every four days.',
  37826: 'An orange giant with at least one planet, about twice the mass of Jupiter.',
  113368: 'A young star with a wide ring of dust around it, left over from making planets.',
  102098: 'One of the farthest things a person can see unaided. Its distance is hard to pin down: somewhere between 1,400 and 2,600 light-years.',
  49669: 'The heart of the lion. It turns once in about sixteen hours, close to the speed that would tear it apart.',
  36850: 'It looks like one star. It is six, in three pairs.',
  11767: 'Not the brightest star, only the stillest. The rest of the sky turns around it.',
  65378: 'Look for the faint star right beside it, Alcor. The pair was an old test of eyesight.',
  65477: 'The faint companion of Mizar, and an old test of eyesight.',
  14576: 'Every 2 days and 21 hours a dimmer star passes in front of it, and for a few hours it loses two thirds of its light.',
  17702: 'The brightest of the Pleiades, sisters born from one cloud about a hundred million years ago.',
  26311: 'The middle star of Orion’s belt, and probably the farthest of the three.',
  25930: 'The belt star that sits almost exactly over the equator: it rises due east and sets due west wherever you are.',
  95947: 'In even a small telescope it splits in two, one gold and one blue.',
  10826: 'The first star known to change. For a few weeks in most years it is easy to see; the rest of the time it is not there at all.',
  68756: 'The pole star when the pyramids were being built.',
  104214: 'The first star whose distance was ever measured, by Friedrich Bessel in 1838.',
  16537: 'One of the nearest stars that you can see, much like the Sun but younger.',
  8102: 'The nearest single star like the Sun.',
  113357: 'In 1995 it became the first star like the Sun found to have a planet.',
  107259: 'William Herschel called it the garnet star. One of the largest stars known.',
  61084: 'The top of the Southern Cross, and the nearest giant of its deep red kind.',
  60718: 'The foot of the Southern Cross. Follow the long arm through it to find the south.',
  68702: 'With Alpha Centauri it points the way to the Southern Cross.',
  54061: 'The lip of the Big Dipper. A line from Merak through it leads to the North Star.',
  53910: 'With Dubhe it points the way to the North Star.',
  677: 'It belongs to Andromeda, and lends itself as the fourth corner of the square of Pegasus.',
  33579: 'Nearly five million years ago it stood much closer to us, and was the brightest star in the sky by far.',
  85927: 'The sting in the scorpion’s tail.',
  1000001: 'A giant pair on the edge of blowing up. For a while in the 1840s it was the second brightest star in the sky.',
  67301: 'The end of the Big Dipper’s handle. It is not travelling with the others: in a hundred thousand years the dipper will have come apart.',
};

// Things that are not single stars. ra, dec in degrees; mag decides when they can be seen.
export const THINGS = [
  { id: 'm31', name: 'The Andromeda Galaxy', at: [10.68, 41.27], mag: 3.9, ly: 2500000, text: 'The farthest thing most people will ever see with their own eyes: hundreds of billions of stars, seen as one soft smudge.', light: 'Its light set out about two and a half million years ago, before there were people.' },
  { id: 'm42', name: 'The Orion Nebula', at: [83.82, -5.39], mag: 4.2, ly: 1340, text: 'A cloud of glowing gas where stars are being born right now. Binoculars show it as a small grey-green flower.' },
  { id: 'pleiades', name: 'The Pleiades', at: [56.75, 24.12], mag: 1.8, ly: 444, near: 0.55, text: 'A family of stars born together about a hundred million years ago. Most people can count six. How many can you?' },
  { id: 'm44', name: 'The Beehive', at: [130.1, 19.67], mag: 3.9, ly: 610, text: 'A swarm of about a thousand stars. To the eye alone it is a small patch of mist; binoculars turn it into a swarm.' },
  { id: 'double', name: 'The Double Cluster', at: [34.9, 57.14], mag: 4.0, ly: 7500, text: 'Two clusters of young stars side by side, in the arm of the galaxy beyond our own.' },
  { id: 'omega', name: 'Omega Centauri', at: [201.7, -47.48], mag: 3.9, ly: 17000, text: 'Ten million stars packed into a ball, perhaps the heart of a small galaxy that ours swallowed long ago.' },
  { id: 'lmc', name: 'The Large Magellanic Cloud', at: [80.0, -69.2], mag: 1.5, ly: 163000, near: 2.6, text: 'A small galaxy travelling with ours. It never rises over most of the northern half of the world.' },
  { id: 'smc', name: 'The Small Magellanic Cloud', at: [13.2, -72.8], mag: 2.6, ly: 200000, near: 1.4, text: 'A small galaxy on the outskirts of ours, two hundred thousand light-years off.' },
  { id: 'centre', name: 'The centre of the Milky Way', at: [266.42, -29.01], mag: 3.6, ly: 26700, near: 1.2, text: 'Behind these clouds, at the middle of everything we orbit, lies a black hole four million times as heavy as the Sun.' },
  { id: 'eta', name: 'The Carina Nebula', at: [160.9, -59.7], mag: 4.1, ly: 7500, text: 'A bigger, brighter Orion Nebula, for people who live farther south.' },
];
for (const t of THINGS) t.v = vecFromRaDec(...t.at);

const PLANET_TEXT = {
  Mercury: 'The smallest planet and the quickest. It never strays far from the Sun, so it only shows in twilight.',
  Venus: 'The brightest thing in the night sky after the Moon. What you see is sunlight on a lid of white cloud.',
  Mars: 'The colour is rust: iron in the dust, lit by the Sun.',
  Jupiter: 'Ordinary binoculars, held steady, show up to four of its moons as tiny points in a line.',
  Saturn: 'The rings need a small telescope. To the eye it is a calm, slightly golden star that does not twinkle.',
};
export function planetWords(name, ms) {
  const au = distanceAu(name, ms), min = au * KM_AU / 299792.458 / 60;
  return { kind: 'Planet', text: PLANET_TEXT[name], far: `${group(au * KM_AU / 1e6)} million km away on this date. Its light took ${min < 60 ? Math.round(min) + ' minutes' : `${Math.floor(min / 60)} hour${min >= 120 ? 's' : ''} and ${Math.round(min % 60)} minutes`} to arrive.` };
}

/** Everything the card says about a star. */
export function starWords(stars, i, mag, ms, zone, isNow) {
  const ly = stars.distance(i), k = stars.kind(i, mag), con = stars.con(i), hip = stars.info[i][0];
  const what = capital(aOrAn([k.colour, k.stage].filter(Boolean).join(' '))) + (con ? ` in ${con.name}` : '');
  const kind = k.lum && k.lum > 0 ? `${what}. ${sayTimes(k.lum)}` : `${what}.`;
  if (!ly) return { kind, note: NOTES[hip], far: 'Its distance has not been well measured.' };
  if (hip === 102098) return { kind, note: NOTES[hip], far: `The light ${isNow ? 'you see tonight' : 'in this sky'} left it well over a thousand years earlier.` };
  const n = sayDistance(ly);
  const left = sayDeparture(ly, ms, zone);
  const far = `${capital(n)} light-years away. The light ${isNow ? 'you see tonight' : 'in this sky'} left it ${left}.`;
  return { kind, note: NOTES[hip], far };
}

// What a child could be shown, by constellation: how to find it, and how much it stands out.
export const TO_SHOW = {
  Ori: [10, 'Find three stars in a short, straight row: that is his belt. The bright orange star on one side is a shoulder, the bright white one on the other a knee.'],
  UMa: [8.5, 'Seven bright stars in the shape of a big saucepan. The two at the far end of the pan point to the North Star.'],
  Cas: [7.5, 'Five stars in a wide W, or an M, depending on the hour.'],
  Cyg: [7.5, 'A long cross, with its brightest star at the tail. It flies along the Milky Way with its wings out.'],
  Sco: [9, 'A long hooked tail and a deep orange star for a heart. One of the few that look like their name.'],
  Leo: [7.5, 'A hook of stars for the mane, with the brightest at the bottom of it, and a triangle some way behind for the tail.'],
  Tau: [7.5, 'A small V of stars with one orange eye. Close by is a tiny huddle, the Pleiades. Ask how many they can count.'],
  Gem: [7, 'Two bright stars side by side: the heads of twins, standing with their arms around each other.'],
  Cru: [9, 'Four bright stars, small and neat, like a kite. The long way of the kite points south.'],
  Lyr: [6.5, 'One brilliant blue-white star, Vega, with a small slanted box hanging from it.'],
  Peg: [6, 'A big square with almost nothing in it. Count the stars you can see inside: in a city there may be none.'],
  Boo: [6.5, 'Follow the curve of the Big Dipper’s handle away from the pan and you arrive at Arcturus, the orange star at the foot of a kite.'],
  CMa: [7, 'Find the brightest star of all. That is Sirius, and the dog hangs from it.'],
  Aql: [5.5, 'A bright star with a fainter one close on either side, like a bird seen from below.'],
  Sgr: [6.5, 'It is meant to be an archer, but everyone sees a teapot. The Milky Way rises from the spout like steam.'],
  CrB: [5, 'A small half circle of stars, like a crown, or a smile.'],
  Del: [4.5, 'A tiny diamond with a tail, leaping. Small, but once seen it is easy to find again.'],
};

// Yearly meteor showers: peak as longitude of the Sun, radiant (ra, dec), meteors an hour at best, width in days either side.
export const SHOWERS = [
  { name: 'Quadrantids', lon: 283.2, at: [230, 49], rate: 110, width: 1.2 }, { name: 'Lyrids', lon: 32.3, at: [271, 34], rate: 18, width: 2.5 },
  { name: 'Eta Aquariids', lon: 45.5, at: [338, -1], rate: 50, width: 6 }, { name: 'Southern Delta Aquariids', lon: 127, at: [340, -16], rate: 25, width: 8 },
  { name: 'Perseids', lon: 140, at: [48, 58], rate: 100, width: 4 }, { name: 'Orionids', lon: 208, at: [95, 16], rate: 20, width: 5 },
  { name: 'Leonids', lon: 235.3, at: [152, 22], rate: 12, width: 2.5 }, { name: 'Geminids', lon: 262.2, at: [112, 33], rate: 150, width: 2.2 },
  { name: 'Ursids', lon: 270.7, at: [217, 76], rate: 10, width: 1.5 },
];
export function showersFor(sunLon) {
  return SHOWERS.map(s => { const d = Math.abs(((sunLon - s.lon + 540) % 360) - 180) * 1.0146; return { ...s, now: s.rate * Math.exp(-((d / s.width) ** 2)) }; }).filter(s => s.now > 2).sort((a, b) => b.now - a.now);
}
