// The poster: the whole sky as a disc, in three designs. Everything is drawn in units of the full A3 sheet
// at 300 dots to the inch (3508 by 4961) and scaled to whatever canvas it is given.
import * as S from './astro.js';
import { onChart } from './chart.js';
import { treeRing, randomFrom } from './land.js';
import { clock, longDate, wallTime, MONTHS, DAYS } from './tz.js';
import { placeFull, sayCoordinates } from './places.js';
import { sayDistance, YEAR } from './names.js';

const W = 3508, H = 4961, SERIF = "'Old Standard', 'Old Standard TT', Georgia, serif", SANS = "'Ysabeau', 'Gill Sans', Candara, sans-serif";
export const DESIGNS = [{ id: 'plate', name: 'Engraving' }, { id: 'night', name: 'Night' }, { id: 'dusk', name: 'Dusk' }];
const pause = () => new Promise(r => setTimeout(r, 0));

// ---------- words ----------
function words(info) {
  const { ms, place, sky, uncertain, star } = info, z = place.zone, w = wallTime(z, ms), up = sky.planets.filter(p => p.d[1] > 0.05).map(p => p.name);
  const lit = Math.round(sky.moonLit * 100), moon = sky.moonAlt > 0 ? (lit > 97 ? 'A full Moon' : lit < 2 ? 'A new Moon, dark' : `The Moon, ${lit}% lit`) : 'The Moon below the horizon';
  const list = up.length > 1 ? up.slice(0, -1).join(', ') + ' and ' + up.at(-1) : up[0];
  const sun = sky.sunAlt > -1 ? ' The Sun was up; these are the stars behind the daylight.' : sky.sunAlt > -13 ? ' The sky was still light; these are the stars behind it.' : '';
  let light = ''; if (star && star.L.N > 0) { const y = new Date(ms + star.L.ly * YEAR).getUTCFullYear(); light = `The light that left ${star.name.replace(/^A star/, 'a star')} on this ${sky.sunAlt > -1 ? 'day' : 'night'} reaches the Earth ${star.L.ly > 60 ? 'around' : 'in'} ${y}.`; }
  return { date: `${w.d} ${MONTHS[w.mo - 1]} ${w.y}`, day: DAYS[w.dow], full: `${longDate(z, ms)}, ${uncertain ? 'about ' + clock(z, ms).replace(':00', '') : clock(z, ms)}`, clock: uncertain ? 'about ' + clock(z, ms).replace(':00', '') : clock(z, ms), place: placeFull(place), coords: sayCoordinates(place), sky: `${moon}. ${list ? `${list} above the horizon.` : ''}${sun}`.trim(), light };
}
function wrap(g, text, width) {
  const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const word of para.split(/\s+/)) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > width && line) { out.push(line); line = word; } else line = t; } out.push(line); } return out;
}
/** Set type as large as fits in a width and a number of lines; returns the y after it. */
function setText(g, text, x, y, { size, min = size * 0.55, width, lines = 1, font = SERIF, style = '', weight = 400, lead = 1.2, align = 'left', color, spacing = '0px' }) {
  if (!text) return y; let s = size, rows; g.textAlign = align; g.fillStyle = color; if ('letterSpacing' in g) g.letterSpacing = spacing;
  for (;;) { g.font = `${style} ${weight} ${s}px ${font}`; rows = wrap(g, text, width); if ((rows.length <= lines && rows.every(r => g.measureText(r).width <= width)) || s <= min) break; s *= 0.96; }
  if (rows.length > 1) for (let w = width * 0.97; w > width * 0.5; w *= 0.97) { const t = wrap(g, text, w); if (t.length > rows.length || t.some(r => g.measureText(r).width > w)) break; rows = t; }      // even lines, no lonely last word
  rows = rows.slice(0, lines + 2); for (const r of rows) { y += s * lead; g.fillText(r, x, y - s * (lead - 1) * 0.5 - s * 0.12); } if ('letterSpacing' in g) g.letterSpacing = '0px'; return y;
}

// ---------- the contents of the disc ----------
function figureLines(app, sky, visit) {
  const steps = 7; for (const f of app.figures) for (const l of f.lines) for (let k = 0; k + 3 < l.length; k += 2) {
    const a = S.vecFromRaDec(l[k], l[k + 1]), b = S.vecFromRaDec(l[k + 2], l[k + 3]), w = Math.acos(S.clamp(S.dot(a, b), -1, 1)), gap = Math.min(0.0125 / w, 0.3); let path = [];
    for (let i = 0; i <= steps; i++) { const t = gap + (1 - 2 * gap) * i / steps, d = S.refract(S.mulMV(sky.rot, S.slerp(a, b, t))); if (d[1] < 0.0) { if (path.length > 1) visit(path); path = []; } else path.push(onChart(d)); } if (path.length > 1) visit(path);
  }
}
/** Names that do not run into each other: tries a few sides of each point, and leaves out what will not fit. */
class Labels {
  constructor(cx, cy, R) { Object.assign(this, { cx, cy, R, boxes: [] }); }
  block(x, y, r) { this.boxes.push([x - r, y - r, x + r, y + r]); }
  fits(b) { for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) if (Math.hypot(x - this.cx, y - this.cy) > this.R * 0.985) return false; return !this.boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]); }
  place(g, text, x, y, size, off, centred = false) {
    const w = g.measureText(text).width, h = size * 0.78, spots = centred ? [[-w / 2, h / 2], [-w / 2, h / 2 + size * 1.3], [-w / 2, h / 2 - size * 1.3], [-w / 2 + size * 1.6, h / 2 + size * 0.7], [-w / 2 - size * 1.6, h / 2 - size * 0.7]] : [[off, h / 2], [-off - w, h / 2], [-w / 2, -off], [-w / 2, off + h], [off * 0.8, -off * 0.6], [off * 0.8, off * 0.6 + h]];
    for (const [dx, dy] of spots) { const b = [x + dx - 8, y + dy - h - 6, x + dx + w + 8, y + dy + 10]; if (this.fits(b)) { this.boxes.push(b); g.textAlign = 'left'; g.fillText(text, x + dx, y + dy); return true; } } return false;
  }
}
function names(app, g, sky, cx, cy, R, { starSize, conSize, starColor, conColor, moonR, starMag = 1.45, conStyle = 'italic' }) {
  const L = new Labels(cx, cy, R), at = d => { const p = onChart(d); return [cx + p[0] * R, cy + p[1] * R]; }; if (sky.moonAlt > 0) { const p = at(sky.moon); L.block(p[0], p[1], moonR * 1.25); }
  app.painter.eachStar(sky, 2.9, (x, y, m) => L.block(cx + x * R, cy + y * R, 26 - m * 4)); g.fillStyle = starColor; g.font = `400 ${starSize}px ${SANS}`;
  for (const p of sky.planets) if (p.d[1] > 0.03) { const q = at(S.refract(p.d)); g.font = `italic 560 ${starSize * 1.08}px ${SANS}`; L.place(g, p.name, q[0], q[1], starSize, starSize * 0.95); }
  if (sky.moonAlt > 2) { const p = at(sky.moon); g.font = `italic 560 ${starSize * 1.08}px ${SANS}`; L.boxes.shift(); L.place(g, 'Moon', p[0], p[1], starSize, moonR * 1.22); L.block(p[0], p[1], moonR * 1.2); }
  if (app.stars.names) { g.font = `460 ${starSize}px ${SANS}`; const seen = new Set(); app.painter.eachStar(sky, starMag, (x, y, m, b, i) => { const n = app.stars.names.name(i); if (seen.has(n) || !app.stars.names.hasName(i)) return; seen.add(n); L.place(g, n, cx + x * R, cy + y * R, starSize, starSize * 0.9); }); }
  g.fillStyle = conColor; for (const f of [...app.figures].sort((a, b) => a.rank - b.rank)) { const d = S.mulMV(sky.rot, S.vecFromRaDec(...f.at)); if (d[1] < 0.10) continue; const p = at(d), s = conSize * (f.rank === 1 ? 1 : f.rank === 2 ? 0.86 : 0.74); g.font = `${conStyle} 400 ${s}px ${SERIF}`; L.place(g, f.name, p[0], p[1], s, 0, true); }
}
function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
function rayed(g, x, y, r, n, inner, turn = 0) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = turn - Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
const WINDS = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
const rim = (cx, cy, r, az) => { const a = az * S.RAD; return [cx - Math.sin(a) * r, cy - Math.cos(a) * r]; };    // north up, east left

// ---------- one: an engraved plate ----------
async function plate(app, g, info, tick, stopped) {
  const ink = '#1b2b29', paper = '#dde2da', soft = '#4a5b55', { sky } = info, T = words(info), cx = W / 2, cy = 1790, R = 1392, rnd = randomFrom(5);
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  // plate mark and frame
  g.strokeStyle = ink; g.lineWidth = 7; g.strokeRect(150, 150, W - 300, H - 300); g.lineWidth = 2; g.strokeRect(172, 172, W - 344, H - 344);
  g.fillStyle = '#e8ece4'; dot(g, cx, cy, R);
  // the Milky Way, cut as lines that follow the turning of the sky, each one swelling where the light is
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.fillStyle = ink; const back = S.transpose(sky.pn), H0 = S.mulMM(sky.rot, S.transpose(sky.pn));
  for (let dec = -89.4, n = 0; dec < 89.5; dec += 0.80, n++) {
    const cd = Math.cos(dec * S.RAD), sd = Math.sin(dec * S.RAD), stepDeg = Math.min(3, 0.42 / Math.max(cd, 0.14)); let run = [];
    const flush = () => { if (run.length > 1) { g.beginPath(); for (let i = 0; i < run.length; i++) g.lineTo(run[i][0] + run[i][2] * run[i][4], run[i][1] + run[i][3] * run[i][4]); for (let i = run.length - 1; i >= 0; i--) g.lineTo(run[i][0] - run[i][2] * run[i][4], run[i][1] - run[i][3] * run[i][4]); g.closePath(); g.fill(); } run = []; };
    let last = null; for (let ra = 0; ra <= 360 + stepDeg; ra += stepDeg) {
      const e = [cd * Math.cos(ra * S.RAD), cd * Math.sin(ra * S.RAD), sd], d = S.mulMV(H0, e); if (d[1] < -0.01) { flush(); last = null; continue; }
      const m = app.painter.milkyAt(S.mulMV(back, e)), w = Math.max(0, Math.pow(m, 0.80) * 13.5 - 0.95), p = onChart(d), x = cx + p[0] * R, y = cy + p[1] * R; if (w < 0.10) { flush(); last = [x, y]; continue; }
      const q = last || [x - 1, y], l = Math.hypot(x - q[0], y - q[1]) || 1; run.push([x, y, -(y - q[1]) / l, (x - q[0]) / l, Math.min(w, 7.4) * (0.94 + rnd() * 0.12)]); last = [x, y];
    } flush(); if (n % 24 === 0) { tick(0.05 + n / 224 * 0.5); await pause(); if (stopped()) return; }
  }
  // altitude circles and the meridian, barely there
  g.strokeStyle = ink; g.globalAlpha = 0.32; g.lineWidth = 1.6; g.setLineDash([3, 15]); for (const alt of [30, 60]) { g.beginPath(); g.arc(cx, cy, R * Math.tan((90 - alt) / 2 * S.RAD), 0, 7); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
  // figures: a pale bed first, so the lines read across the engraving
  for (const [c, w] of [['#e8ece4', 13], [ink, 3.6]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; figureLines(app, sky, p => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(cx + q[0] * R, cy + q[1] * R) : g.moveTo(cx + q[0] * R, cy + q[1] * R))); g.stroke(); }); }
  tick(0.65); await pause(); if (stopped()) return;
  // stars by magnitude, in the manner of the old atlases
  const list = []; app.painter.eachStar(sky, 6.0, (x, y, m, b, i, m0) => { if (y * y + x * x < 0.999) list.push([cx + x * R, cy + y * R, m0]); }); list.reverse();
  const star = (x, y, m, knock) => { const r = 5 + 5.1 * Math.pow(Math.max(0, 6.3 - m), 1.12); if (knock) { g.fillStyle = '#e8ece4'; dot(g, x, y, r * (m < 4 ? 0.86 : 0.75) + 7); } g.fillStyle = ink; if (m < 1.5) rayed(g, x, y, r * 1.16, 8, 0.44); else if (m < 2.5) rayed(g, x, y, r * 1.14, 6, 0.46); else if (m < 3.5) rayed(g, x, y, r * 1.1, 5, 0.46); else dot(g, x, y, m < 4.5 ? r * 0.56 : r * 0.52); };
  for (const [x, y, m] of list) star(x, y, m, m < 5.2);
  for (const p of sky.planets) if (p.d[1] > 0.01) { const q = onChart(S.refract(p.d)), x = cx + q[0] * R, y = cy + q[1] * R, r = 20 - p.mag * 2.6; g.fillStyle = '#e8ece4'; dot(g, x, y, r + 15); g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.stroke(); g.fillStyle = ink; dot(g, x, y, r * 0.52); }
  const moonR = 74; if (sky.moonAlt > 0) inkMoon(app, g, sky, cx, cy, R, moonR, ink, '#e8ece4');
  if (sky.sunAlt > 0) { const q = onChart(sky.sun), x = cx + q[0] * R, y = cy + q[1] * R; g.fillStyle = '#e8ece4'; dot(g, x, y, 74); g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 34, 0, 7); g.stroke(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.beginPath(); g.moveTo(x + Math.cos(a) * 44, y + Math.sin(a) * 44); g.lineTo(x + Math.cos(a) * (i % 2 ? 58 : 68), y + Math.sin(a) * (i % 2 ? 58 : 68)); g.stroke(); } }
  g.lineJoin = 'round'; const bed = (fn) => { const f = g.fillText.bind(g); g.fillText = (t, x, y) => { g.strokeStyle = 'rgba(232,236,228,.92)'; g.lineWidth = 12; g.strokeText(t, x, y); f(t, x, y); }; fn(); delete g.fillText; };
  bed(() => names(app, g, sky, cx, cy, R, { starSize: 36, conSize: 50, starColor: ink, conColor: '#33534c', moonR })); g.restore();
  // the graduated ring
  g.strokeStyle = ink; for (const [r, w] of [[R, 5], [R + 16, 2], [R + 62, 2], [R + 70, 7]]) { g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
  for (let a = 0; a < 360; a++) { const p = rim(cx, cy, R + 16, a), q = rim(cx, cy, R + (a % 10 === 0 ? 62 : a % 5 === 0 ? 48 : 34), a); g.lineWidth = a % 10 === 0 ? 3.4 : 2; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let a = 0; a < 360; a += 30) { const c = WINDS.find(w => w[1] === a), p = rim(cx, cy, R + (c ? 134 : 112), a); g.save(); g.translate(...p); const up = a > 90 && a < 270; g.rotate((-a + (up ? 180 : 0)) * S.RAD); g.font = c ? `400 104px ${SERIF}` : `480 44px ${SANS}`; g.fillText(c ? c[0] : `${a}°`, 0, c ? 6 : 0); g.restore(); }
  g.textBaseline = 'alphabetic'; tick(0.9);
  // words
  let y = setText(g, info.title, cx, 3420, { size: 236, width: W - 640, lines: 1, min: 120, align: 'center', color: ink, spacing: '-3px' });
  if (info.line) y = setText(g, info.line, cx, y + 24, { size: 96, min: 66, width: 2350, lines: 3, style: 'italic', align: 'center', color: ink, lead: 1.32 });
  const base = 4430; g.lineWidth = 3; g.strokeStyle = ink; y = Math.max(y + 56, base - 210); g.beginPath(); g.moveTo(cx - 190, y); g.lineTo(cx + 190, y); g.stroke(); rayPaper(g, cx, y, paper, ink);
  y = setText(g, T.full, cx, y + 38, { size: 72, width: 2700, font: SANS, weight: 520, align: 'center', color: ink }); y = setText(g, `${T.place}   ${T.coords}`, cx, y - 2, { size: 58, min: 40, width: 2800, font: SANS, weight: 460, align: 'center', color: soft });
  y = setText(g, T.sky, cx, y + 8, { size: 46, min: 38, width: 2760, lines: 2, font: SANS, weight: 440, align: 'center', color: soft, lead: 1.28 }); if (T.light) setText(g, T.light, cx, y - 2, { size: 46, min: 38, width: 2760, font: SANS, weight: 440, align: 'center', color: soft });
  // key to the magnitudes, and how to hold it
  g.textAlign = 'left'; for (let m = 1; m <= 5; m++) { const x = 268 + (m - 1) * 92; star(x, 3330, m, false); g.fillStyle = soft; g.font = `480 38px ${SANS}`; g.textAlign = 'center'; g.fillText(String(m), x, 3404); } g.textAlign = 'left'; g.font = `460 38px ${SANS}`; g.fillText('Magnitudes', 236, 3462);
  g.textAlign = 'right'; g.fillText('Hold it overhead with the', W - 236, 3404); g.fillText('top to the north.', W - 236, 3456);
}
function rayPaper(g, x, y, paper, ink) { g.fillStyle = paper; dot(g, x, y, 34); g.fillStyle = ink; rayed(g, x, y, 24, 8, 0.42); }
function inkMoon(app, g, sky, cx, cy, R, r, ink, paper) {
  const p = onChart(sky.moon), x = cx + p[0] * R, y = cy + p[1] * R, n = 240, c = app.painter.moon(sky, n, { gain: 2.3, dark: 0 }), k = c.getContext('2d'), im = k.getImageData(0, 0, n, n), a = im.data, I = [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16));
  for (let i = 0; i < a.length; i += 4) { const v = a[i] / 255, row = Math.floor(i / 4 / n); const cut = v < 0.12 ? (row % 7 < 4 ? 1 : 0.25) : Math.pow(1 - v, 1.25) * 0.95; a[i + 3] = a[i + 3] * Math.min(1, cut); a[i] = I[0]; a[i + 1] = I[1]; a[i + 2] = I[2]; } k.putImageData(im, 0, 0);
  g.fillStyle = paper; dot(g, x, y, r + 16); g.drawImage(c, x - r, y - r, 2 * r, 2 * r); g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
}

// ---------- two: lying on your back in a clearing ----------
async function clearing(app, g, info, tick, stopped, scale) {
  const { sky } = info, T = words(info), cx = W / 2, cy = 1800, R = 1660, land = '#0d1112', day = !info.sunOff && sky.sunAlt > -14;
  g.fillStyle = land; g.fillRect(0, 0, W, H); const n = Math.min(860, Math.round(R * 2 * scale)), opts = { daylight: day ? 1 : 0, gain: 1.9, milky: 0.19 };
  const sheet = await app.painter.discSlowly(sky, n, opts, f => tick(f * 0.7), stopped); if (stopped()) return;
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sheet, cx - R, cy - R, 2 * R, 2 * R); grain(g, cx - R, cy - R, 2 * R, 0.05);
  const eye = day ? app.renderer.constructor.reachOf(sky.sunAlt) : 6.4; g.strokeStyle = 'rgba(200,216,206,.30)'; g.lineWidth = 3; g.lineCap = 'round'; if (!day) figureLines(app, sky, p => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(cx + q[0] * R, cy + q[1] * R) : g.moveTo(cx + q[0] * R, cy + q[1] * R))); g.stroke(); });
  g.globalCompositeOperation = 'lighter'; const wash = S.moonBrightness(sky.moonPhaseAngle) ** 0.45 * S.smooth(-1, 4, sky.moonAlt) * 0.9;
  const shine = (x, y, m, rgb) => { const b = eye - wash - m; if (b < 0) return; const r = 2.4 + 1.55 * Math.pow(b, 1.12), a = S.clamp(0.24 + 0.24 * b, 0, 1); if (b > 3.6) { const q = r * 5.2, h = g.createRadialGradient(x, y, 0, x, y, q); h.addColorStop(0, `rgba(${rgb},${0.34 * Math.min(1, (b - 3.6) / 3)})`); h.addColorStop(0.35, `rgba(${rgb},${0.07 * Math.min(1, (b - 3.6) / 3)})`); h.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = h; g.fillRect(x - q, y - q, 2 * q, 2 * q); } g.fillStyle = `rgba(${rgb},${a})`; dot(g, x, y, r); g.fillStyle = `rgba(255,255,255,${a * 0.55})`; dot(g, x, y, r * 0.62); };
  app.painter.eachStar(sky, eye, (x, y, m, b) => shine(cx + x * R, cy + y * R, m, app.painter.colors[b].map(v => Math.round(v * 255)).join(',')));
  for (const p of sky.planets) if (p.d[1] > 0.01) { const q = onChart(S.refract(p.d)); shine(cx + q[0] * R, cy + q[1] * R, p.mag, p.name === 'Mars' ? '255,170,112' : p.name === 'Saturn' ? '255,232,184' : '255,246,226'); } g.globalCompositeOperation = 'source-over';
  const moonR = 62; if (sky.moonAlt > 0) { const p = onChart(sky.moon), r = moonR; g.drawImage(app.painter.moon(sky, 260, { gain: 2.4, dark: 0.03 }), cx + p[0] * R - r, cy + p[1] * R - r, 2 * r, 2 * r); }
  if (sky.sunAlt > 0) { const p = onChart(sky.sun), x = cx + p[0] * R, y = cy + p[1] * R; if (day) { const h = g.createRadialGradient(x, y, 0, x, y, 520); h.addColorStop(0, 'rgba(255,252,240,1)'); h.addColorStop(0.09, 'rgba(255,250,232,1)'); h.addColorStop(0.12, 'rgba(255,246,222,.55)'); h.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = h; g.fillRect(x - 520, y - 520, 1040, 1040); } else { g.strokeStyle = 'rgba(255,224,180,.8)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 38, 0, 7); g.stroke(); } }
  if (!day) names(app, g, sky, cx, cy, R * 0.93, { starSize: 34, conSize: 46, starColor: 'rgba(232,236,226,.82)', conColor: 'rgba(196,212,200,.62)', moonR, starMag: 1.3 });
  g.restore(); tick(0.8); await pause(); if (stopped()) return;
  // the trees that stand around
  g.fillStyle = land; const deg = R * S.RAD * 1.12; const height = treeRing(info.place.lat, info.place.lon, (shape, az, base) => { const p = rim(cx, cy, R, az); g.save(); g.translate(...p); g.rotate((-az + 180) * S.RAD); g.scale(deg, -deg); g.translate(0, base); g.fill(shape); g.restore(); });
  g.beginPath(); g.arc(cx, cy, R + 60, 0, 6.2832); for (let a = 360; a >= 0; a -= 0.5) { const p = rim(cx, cy, R - height(a) * deg, a); if (a === 360) g.moveTo(...p); else g.lineTo(...p); } g.closePath(); g.fill('evenodd');
  g.fillStyle = 'rgba(226,232,220,.72)'; g.textBaseline = 'middle'; for (const [t, a] of WINDS) { const p = rim(cx, cy, R + 2, a); g.save(); g.translate(...p); g.rotate((-a + (a === 180 ? 180 : 0)) * S.RAD); g.font = `400 72px ${SERIF}`; g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); } g.textBaseline = 'alphabetic';
  // words
  const pale = '#e6ebdf', dim = '#a5b0a3', x = 236, wide = W - 2 * x; let y = setText(g, info.title, x, 3600, { size: 270, min: 130, width: wide, lines: 1, color: pale, spacing: '-4px' });
  if (info.line) y = setText(g, info.line, x, y + 26, { size: 104, min: 70, width: 2500, lines: 3, style: 'italic', color: pale, lead: 1.32 });
  const b = 4520; setText(g, T.full, x, b, { size: 64, width: 1700, font: SANS, weight: 540, color: pale }); setText(g, T.place, x, b + 82, { size: 56, min: 38, width: 1560, font: SANS, weight: 440, color: dim }); setText(g, T.coords, x, b + 156, { size: 56, width: 1560, font: SANS, weight: 440, color: dim });
  setText(g, [T.sky, T.light].filter(Boolean).join('\n'), W - x, b + 4, { size: 46, min: 36, width: 1340, lines: 4, font: SANS, weight: 430, color: dim, align: 'right', lead: 1.4 });
}
function grain(g, x, y, size, a) { const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d'), im = k.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255 * a * Math.random(); } k.putImageData(im, 0, 0); g.save(); g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(x, y, size, size); g.restore(); }

// ---------- three: printed on the last light ----------
async function dusk(app, g, info, tick, stopped) {
  const { sky } = info, T = words(info), cx = W / 2, cy = 1700, R = 1400, deep = '#1a2430', pale = '#f4eadb', rose = '#d9a593', plum = '#33202c', rnd = randomFrom(11);
  const s = g.createLinearGradient(0, 0, 0, H); for (const [t, c] of [[0, '#3c5668'], [0.26, '#64768a'], [0.46, '#958c9d'], [0.62, '#c39d9d'], [0.78, '#dfb296'], [1, '#ecca9f']]) s.addColorStop(t, c); g.fillStyle = s; g.fillRect(0, 0, W, H); grain(g, 0, 0, H, 0.045);
  g.fillStyle = deep; dot(g, cx, cy, R); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
  // the Milky Way as grains of light, more of them where it is brighter
  const toJ = S.transpose(sky.rot); let k = 0; for (let i = 0; i < 190000; i++) { const u = rnd() * 2 - 1, v = rnd() * 2 - 1, r2 = u * u + v * v; if (r2 > 1) continue; const q = 2 / (1 + r2), m = app.painter.milkyAt(S.mulMV(toJ, [-u * q, (1 - r2) / (1 + r2), v * q])); if (rnd() > m * 1.25 - 0.014) continue; const a = 0.24 + rnd() * 0.46; g.fillStyle = rnd() < 0.22 ? `rgba(217,165,147,${a})` : `rgba(206,214,222,${a})`; dot(g, cx + u * R, cy + v * R, 1.7 + rnd() * 2.5); if (++k % 6000 === 0) { tick(0.1 + 0.5 * i / 190000); await pause(); if (stopped()) return; } }
  g.strokeStyle = rose; g.globalAlpha = 0.72; g.lineWidth = 4; g.lineCap = 'round'; figureLines(app, sky, p => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(cx + q[0] * R, cy + q[1] * R) : g.moveTo(cx + q[0] * R, cy + q[1] * R))); g.stroke(); }); g.globalAlpha = 1;
  app.painter.eachStar(sky, 5.6, (x, y, m, b, i, m0) => { const e = Math.max(0, 5.9 - m0); g.fillStyle = pale; g.globalAlpha = S.clamp(0.45 + e * 0.22, 0, 1); dot(g, cx + x * R, cy + y * R, 2.6 + 3.7 * Math.pow(e, 1.1)); }); g.globalAlpha = 1;
  for (const p of sky.planets) if (p.d[1] > 0.01) { const q = onChart(S.refract(p.d)), x = cx + q[0] * R, y = cy + q[1] * R, r = 27 - p.mag * 2.6; g.fillStyle = rose; dot(g, x, y, r); g.strokeStyle = rose; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, r + 13, 0, 7); g.stroke(); }
  const moonR = 88; if (sky.moonAlt > 0) { const p = onChart(sky.moon), x = cx + p[0] * R, y = cy + p[1] * R; g.fillStyle = '#2b3846'; dot(g, x, y, moonR); g.drawImage(app.painter.moon(sky, 260, { gain: 3.2, dark: 0, flat: true }), x - moonR, y - moonR, 2 * moonR, 2 * moonR); }
  if (sky.sunAlt > 0) { const p = onChart(sky.sun); g.strokeStyle = '#ecca9f'; g.lineWidth = 7; g.beginPath(); g.arc(cx + p[0] * R, cy + p[1] * R, 46, 0, 7); g.stroke(); }
  names(app, g, sky, cx, cy, R, { starSize: 34, conSize: 0.01, starColor: 'rgba(244,234,219,.86)', conColor: 'rgba(0,0,0,0)', moonR, starMag: 1.45 }); g.restore(); tick(0.8);
  g.fillStyle = pale; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, a] of WINDS) { const p = rim(cx, cy, R + 78, a); g.font = `400 80px ${SERIF}`; g.fillText(t, ...p); } g.textBaseline = 'alphabetic';
  // the date is the headline here
  const x = 214, wide = W - 2 * x; let y = setText(g, T.date, x - 10, 3240, { size: 470, min: 250, width: wide + 20, lines: 1, color: plum, spacing: '-12px', lead: 1.08 });
  y = setText(g, info.title, x, y + 40, { size: 158, min: 92, width: wide, lines: 1, style: 'italic', color: plum }); if (info.line) y = setText(g, info.line, x, y + 10, { size: 92, min: 64, width: 2620, lines: 3, color: plum, lead: 1.34 });
  const b = 4560, ink = 'rgba(51,32,44,.86)'; setText(g, `${T.day}, ${T.clock}`, x, b, { size: 60, width: 1500, font: SANS, weight: 600, color: ink }); setText(g, T.place, x, b + 78, { size: 54, min: 36, width: 1560, font: SANS, weight: 520, color: ink }); setText(g, T.coords, x, b + 148, { size: 54, width: 1500, font: SANS, weight: 520, color: ink });
  setText(g, [T.sky, T.light].filter(Boolean).join('\n'), W - x, b + 4, { size: 45, min: 36, width: 1360, lines: 4, font: SANS, weight: 520, color: ink, align: 'right', lead: 1.4 });
}

/** Draw a design into a canvas of any size. */
export async function drawPoster(app, canvas, info, which, tick = () => {}, stopped = () => false) {
  const g = canvas.getContext('2d'), k = canvas.width / W; if (!g) throw new Error('no canvas'); g.setTransform(k, 0, 0, canvas.height / H, 0, 0); g.lineJoin = 'round';
  await (which === 'night' ? clearing : which === 'dusk' ? dusk : plate)(app, g, info, tick, stopped, k);
}

/** Draw at full size (or the largest that the phone allows) and hand the file over. Resolves to a sentence about what happened. */
export async function exportPoster(app, info, which, progress, say) {
  await Promise.all([document.fonts.load(`400 40px 'Old Standard'`), document.fonts.load(`italic 400 40px 'Old Standard'`), document.fonts.load(`500 40px 'Ysabeau'`)]).catch(() => {});
  let blob = null, size = null; app.frozen = true;
  for (const [w, h, label] of [[W, H, 'A3 at 300 dots to the inch'], [2480, 3508, 'A4 at 300 dots to the inch'], [1754, 2480, 'A4 at 210 dots to the inch']]) {
    try {
      say(`Drawing it at ${w} by ${h}.`); progress(0.02); const c = document.createElement('canvas'); c.width = w; c.height = h; const t = c.getContext('2d'); if (!t) throw 0; t.fillStyle = '#fff'; t.fillRect(w - 2, h - 2, 1, 1); if (t.getImageData(w - 2, h - 2, 1, 1).data[0] !== 255) throw 0;
      await drawPoster(app, c, info, which, f => progress(f * 0.92)); blob = await new Promise(r => c.toBlob(r, 'image/png')); c.width = c.height = 1; if (blob && blob.size > 20000) { size = label; break; } blob = null;
    } catch { blob = null; }
  }
  app.frozen = false; if (!blob) return 'This phone ran out of room to draw it. Try again on a computer.'; progress(1); app.lastPoster = blob;
  const name = `the-sky-that-night-${info.title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'poster'}.png`;
  let dl = null; try { dl = await window.claude?.use?.('downloads'); } catch { dl = null; }
  if (dl) { try { await dl.save({ filename: name, data: blob }); return `Saved. ${size}.`; } catch (e) { if (e?.code !== 'host_unavailable' && !/host_unavailable/.test(String(e?.message || e))) return 'It was not saved.'; } }
  // no way to hand over a file here: show the finished picture, which most phones can save from a long press
  const box = document.querySelector('#sheet .paper'); if (box) { const img = new Image(); img.className = 'paper'; img.alt = 'The finished poster'; img.src = URL.createObjectURL(blob); box.replaceWith(img); }
  return 'This app cannot save files. Press and hold the picture to save it, or open this page in a web browser and try again there.';
}
