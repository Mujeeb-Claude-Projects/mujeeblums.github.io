// Puts the page together: loads, opens on tonight, listens to fingers, keeps the words in step with the sky.
import * as D from './data.js';
import * as S from './astro.js';
import { Renderer, View } from './renderer.js';
import { Scene, calm } from './scene.js';
import { SkyPainter } from './chart.js';
import { Stars, THINGS, starWords, planetWords } from './names.js';
import * as F from './facts.js';
import { Nights, settings } from './store.js';
import { places, VANCOUVER, placeLine, placeFull } from './places.js';
import { clock, longDate, toInstant, wallTime, MONTHS } from './tz.js';
import { NightSound } from './sound.js';
import { Sheets } from './sheets.js';

const $ = id => document.getElementById(id), body = document.body, HOUR = 3600000;
const app = { mode: 'tonight', home: settings.get('home', VANCOUVER), selected: null, now: () => Date.now() + (app.skew || 0), skew: 0 };
window.__sky = app;

boot().catch(e => { console.error(e); const p = document.createElement('p'); p.className = 'fail'; p.textContent = e.message === 'webgl2' ? 'This browser cannot draw the sky (it needs WebGL 2). A newer browser, or another phone, will.' : 'The sky did not load. Closing the page and opening it again usually helps.'; body.append(p); $('opening').hidden = true; });

async function boot() {
  const renderer = app.renderer = new Renderer($('sky'));
  const need = [D.loadStars(), D.loadTwilight(), D.loadFigures()], pictures = [D.loadImage('data/milkyway.webp'), D.loadImage('data/milkyway-warm.webp'), D.loadImage('data/moon.webp')];
  const [stars, twilight, figures] = await Promise.all(need), [milky, warm, face] = await Promise.all(pictures);
  renderer.setStars(stars); renderer.setTwilight(twilight); renderer.setImage('texMilky', milky); renderer.setImage('texWarm', warm); renderer.setImage('texFace', face);
  const segments = []; figures.forEach((f, i) => f.lines.forEach(l => { for (let k = 0; k + 3 < l.length; k += 2) segments.push({ a: S.vecFromRaDec(l[k], l[k + 1]), b: S.vecFromRaDec(l[k + 2], l[k + 3]), figure: i }); })); renderer.setFigures(segments);
  app.figures = figures;
  app.stars = { count: stars.mag.length, mag: i => stars.mag[i] / 1000, vec: i => S.norm([stars.pos[i * 3], stars.pos[i * 3 + 1], stars.pos[i * 3 + 2]]), names: null };
  app.painter = new SkyPainter({ twilight: renderer.twilight, milky, stars, face, figures });
  app.view = new View(); app.scene = new Scene(renderer, app.view, figures, app.stars); app.sheets = new Sheets(app); app.sound = new NightSound();
  measure();

  // tonight, over the place she last chose
  const T = F.tonightMoment(app.now(), app.home); app.scene.set(T.ms, app.home, T.live && !app.skew);
  const v = app.scene.bestView(app.scene.sky); Object.assign(app.view, { az: v.az, alt: v.alt, fov: v.fov }); app.view.update(innerWidth, innerHeight);
  app.scene.wantLand(app.home); while (!app.scene.paintSome(24)) await new Promise(requestAnimationFrame); app.scene.layLand();
  // keep the title off the Moon
  { const m = app.view.project(S.refract(app.scene.sky.moon)), hh = innerHeight; if (m && app.scene.sky.moonAlt > 0) { const best = [0.24, 0.36, 0.13, 0.46].map(f => [f, Math.abs(f * hh + 24 - m.y)]); const ok = best.find(b => b[1] > 74) || best[1]; $('opening').style.top = ok[0] * 100 + '%'; } }
  app.scene.settled = () => { body.classList.remove('opening'); fresh(); wake(); };
  app.scene.openWithDusk(); if (!app.scene.dusk) setTimeout(() => body.classList.remove('opening'), calm() ? 100 : 1800); else setTimeout(() => { body.classList.remove('opening'); fresh(); }, calm() ? 600 : 5200);
  makeLabels(); gestures(); controls(); raf = requestAnimationFrame(loop);

  // everything that can wait
  app.nights = new Nights(() => { renderRow(); if (app.mode !== 'tonight' && !app.nights.get(app.mode)) goTonight(); else if (app.mode !== 'tonight') writeWords(); else writeFoot(); });
  writeWords(); renderRow();
  D.loadStarInfo().then(info => { app.stars.names = new Stars(info, figures); app.ready = true; writeFoot(); });
  setTimeout(() => D.loadFaintStars().then(s => renderer.setFaintStars(s)).catch(() => {}), 2500); setTimeout(() => places.load().catch(() => {}), 1200);
  const last = settings.get('night'); if (last && app.nights.get(last) && Date.now() - settings.get('nightAt', 0) < 20 * 60000) { app.scene.dusk = null; app.scene.dial.sunAlt = undefined; app.scene.dial.fade = 1; body.classList.remove('opening'); goNight(last, 0.01); }   // the page was reloaded under her
}

// ---------- the loop, and stepping down on slow machines ----------
let raf = 0, before = 0, slow = 0, frames = 0, spent = 0;
const LEVELS = [[2, 0.5], [1.5, 0.5], [1.25, 0.42], [1, 0.4]]; app.level = 0;
function loop(t) {
  if (document.hidden) { before = 0; return; } raf = requestAnimationFrame(loop);
  const raw = before ? (t - before) / 1000 : 0.016, dt = Math.min(0.05, raw); before = t;
  if (app.frozen) return;
  app.scene.frame(dt); app.view.update(innerWidth, innerHeight); placeLabels();
  if (app.scene.trip) tickWords();
  body.classList.toggle('bright', app.renderer.L.lum > 0.03);
  // judge speed over ninety frames at a time, leaving out hiccups
  if (raw < 0.2 && !app.lockQuality) { spent += raw; if (++frames >= 90) { const ms = spent / frames * 1000; frames = 0; spent = 0; slow = ms > 24 ? slow + 1 : 0; if ((slow >= 2 || ms > 40) && app.level < 3) { app.level++; slow = 0; measure(); } } }
}
document.addEventListener('visibilitychange', () => { app.sound?.hush(document.hidden); if (!document.hidden && app.scene) { before = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); if (app.mode === 'tonight' && !app.scene.trip) refreshTonight(); } });
function measure() { const [dpr, sky] = LEVELS[app.level]; app.renderer.dprCap = dpr; app.renderer.skyScale = sky; app.renderer.resize(innerWidth, innerHeight); app.view?.update(innerWidth, innerHeight); }
app.measure = measure;
addEventListener('resize', () => { if (!app.scene) return; const wide = app.view.w > app.view.h; measure(); if (wide !== innerWidth > innerHeight) { const h = app.scene.homeView(); app.view.fov = h.fov; if (Math.abs(app.view.alt - h.alt) < 25) app.view.alt = h.alt; } });

// ---------- going places ----------
export function nightInstant(n) { const [y, mo, d] = n.date.split('-').map(Number), [h, mi] = (n.time || '22:00').split(':').map(Number); return toInstant(n.place.zone, y, mo, d, h, mi).ms; }
app.nightInstant = nightInstant;
function goNight(id, seconds) {
  const n = app.nights.get(id); if (!n) return; app.opened = true; deselect(); closeDial(false); app.mode = id; settings.set('night', id); settings.set('nightAt', Date.now()); depart(nightInstant(n), n.place, { seconds });
}
function goTonight() { deselect(); closeDial(false); app.mode = 'tonight'; settings.set('night', null); const T = F.tonightMoment(app.now(), app.home); depart(T.ms, app.home, { live: T.live && !app.skew }); }
function refreshTonight() { const T = F.tonightMoment(app.now(), app.home); if (T.live !== app.scene.live || Math.abs(T.ms - app.scene.ms) > 6 * HOUR) goTonight(); else writeFoot(); }
function depart(ms, place, opts = {}) {
  body.classList.add('travelling'); body.classList.remove('fresh', 'bare'); app.facts = null; markRow(); $('title').textContent = titleNow(); $('line').textContent = ''; $('where').textContent = placeFull(place);
  app.scene.travel(ms, place, { ...opts, onEnd: () => { body.classList.remove('travelling'); writeWords(); fresh(); wake(); season(); opts.then?.(); } });
}
app.tonightFacts = () => app.facts || F.tonight(app.now(), app.home, app.figures);
Object.assign(app, { goNight, goTonight, depart, deselect, writeWords, renderRow, wake });
const fresh = () => { body.classList.remove('fresh'); void body.offsetWidth; body.classList.add('fresh'); };
const season = () => app.sound.season(app.scene.place.lat, wallTime(app.scene.place.zone, app.scene.ms).mo, app.scene.sky.sunAlt < -5);

// ---------- words ----------
const night = () => (app.mode === 'tonight' ? null : app.nights?.get(app.mode));
const titleNow = () => night()?.name || 'Tonight';
function whenWords(ms, zone) { return `${longDate(zone, ms)}, ${clock(zone, ms)}`; }
function tickWords() {
  const s = app.scene, z = s.trip ? s.trip.to.place.zone : s.place.zone, n = night(), unsure = n && !n.time && !s.trip && Math.abs(s.ms - nightInstant(n)) < 1000;
  $('when').textContent = unsure ? `${longDate(z, s.ms)}, about 10 pm` : whenWords(s.ms, z);
}
function writeWords() {
  const n = night(), s = app.scene, w = $('where'); $('title').textContent = titleNow(); tickWords(); w.textContent = '';
  if (n) { w.append(placeFull(n.place)); $('line').textContent = n.line || ''; $('line').hidden = !n.line; }
  else { const b = document.createElement('button'); b.type = 'button'; b.textContent = placeLine(app.home); b.title = 'Change the place'; b.onclick = () => app.sheets.place(); w.append(b); $('line').hidden = true; }
  writeFoot(); markRow();
}
function writeFoot() {
  const n = night(), s = app.scene, box = $('light'), go = $('lightgo'); if (s.trip) return;
  const sun = $('sunswitch'); sun.hidden = !(s.sky.sunAlt > -13); sun.classList.toggle('off', s.offWanted === 1); sun.lastElementChild.textContent = s.offWanted ? 'Bring back the Sun' : 'Turn off the Sun';
  if (!app.stars.names) { box.hidden = true; return; }
  if (n) {
    const L = app.light = F.lightOf(nightInstant(n), app.now(), app.stars, app.home, n.place), w = F.sayLight(L, nightInstant(n), app.stars.names, s.sky.sunAlt > -1); box.hidden = !w; if (!w) return;
    $('lighttext').textContent = w.line; go.textContent = isUp(L) ? 'Take me to it' : 'Where is it now?'; go.onclick = () => takeMeToIt(L, w);
  } else {
    const kept = app.nights?.list() || [];
    if (kept.length && !app.opened) {   // she may not know that someone has put nights here for her
      box.hidden = false; $('lighttext').textContent = kept.length > 1 ? `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][kept.length] || 'Some'} nights are kept here, each with the sky it had.` : 'A night is kept here, with the sky it had.';
      go.textContent = kept.length > 1 ? 'Begin with the first' : 'Go to it'; go.onclick = () => { if (!s.trip) goNight(kept[0].id); }; return;
    }
    const T = app.facts = F.tonight(app.now(), app.home, app.figures), up = T.planets.filter(p => S.altOf(s.sky.planets.find(q => q.name === p.name).d) > 5 && s.sky.sunAlt < -4).map(p => p.name);
    const moon = s.sky.moonAlt > 1 ? `${T.moonName}${/Moon/.test(T.moonName) ? '' : ' Moon'}` : null;
    $('lighttext').textContent = [moon && `${moon} in the ${S.wind(S.azOf(s.sky.moon))}`, up.length ? `${up.length > 1 ? up.slice(0, -1).join(', ') + ' and ' + up.at(-1) : up[0]} ${up.length > 1 ? 'are' : 'is'} up` : null].filter(Boolean).join('. ').replace(/$/, '.') .replace(/^\.$/, 'No Moon, and no planets just now. Only stars.');
    box.hidden = false; go.textContent = 'What to look for tonight'; go.onclick = () => app.sheets.tonight(app.facts);
  }
}
function renderRow() {
  const row = $('row'), list = app.nights.list(), items = [{ id: 'tonight', name: 'Tonight' }, ...list]; row.textContent = '';
  for (const n of items) {
    const b = document.createElement('button'), f = document.createElement('span'), c = document.createElement('canvas'), t = document.createElement('span'); b.type = 'button'; b.dataset.id = n.id; f.className = 'face'; t.className = 'name'; t.textContent = n.name; c.width = c.height = 1; f.append(c); b.append(f, t); row.append(b);
    b.onclick = () => { if (app.scene.trip) return; if (n.id === app.mode) { if (n.id === 'tonight') { const T = F.tonightMoment(app.now(), app.home); if (Math.abs(app.scene.ms - T.ms) > 60000) goTonight(); else home(); } else if (Math.abs(app.scene.ms - nightInstant(app.nights.get(n.id))) > 1000) goNight(n.id); else app.sheets.night(app.nights.get(n.id)); } else n.id === 'tonight' ? goTonight() : goNight(n.id); };
  }
  const add = document.createElement('button'); add.type = 'button'; add.className = 'add'; add.innerHTML = '<span class="face"><svg viewBox="0 0 32 32"><path d="M16 9v14M9 16h14"/></svg></span><span class="name"></span>'; add.lastElementChild.textContent = list.length ? 'Add a night' : 'Choose a night'; add.onclick = () => app.sheets.add(); row.append(add);
  row.classList.toggle('first', !list.length); markRow(); paintRow(items);
}
const home = () => { const v = app.scene.bestView(app.scene.sky); app.scene.glance(v.az, v.alt, v.fov, 1.8); };
let rowJob = 0;
async function paintRow(items) {
  const job = ++rowJob, dpr = Math.min(2, devicePixelRatio || 1);
  for (const n of items) { await new Promise(r => setTimeout(r, app.scene?.trip ? 400 : 16)); while (app.scene?.dusk) await new Promise(r => setTimeout(r, 300)); if (job !== rowJob) return; const el = $('row').querySelector(`[data-id="${n.id}"] canvas`); if (!el) continue; const p = n.id === 'tonight' ? app.home : n.place, ms = n.id === 'tonight' ? F.tonightMoment(app.now(), app.home).ms : nightInstant(n); app.painter.portrait(el, S.skyAt(ms, p.lat, p.lon), Math.round(62 * dpr)); }
}
function markRow() { for (const b of $('row').children) { const on = b.dataset.id === app.mode; if (on) { b.setAttribute('aria-current', 'true'); const r = $('row'); r.scrollTo?.({ left: b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); } }

// ---------- the star whose light is arriving ----------
const isUp = L => S.altOf(app.scene.refracted(app.stars.vec(L.star))) > 5;
function takeMeToIt(L, words) {
  const s = app.scene; if (!isUp(L)) { select({ kind: 'star', i: L.star, extra: words.more, light: L, unseen: true }); return; }
  if (s.sky.sunAlt > -13 && !s.offWanted) { s.turnSun(true); writeFoot(); }   // the star is there, behind the daylight
  s.lookAt(s.refracted(app.stars.vec(L.star)), 2.6); select({ kind: 'star', i: L.star, extra: words.more, light: L });
}
function seeTonight(L) {
  const v = app.stars.vec(L.star), up = F.whenUp(v, app.now(), app.home); if (!up) return; app.mode = 'tonight'; settings.set('night', null);
  depart(up.ms, app.home, { look: { az: up.az, alt: S.clamp(up.alt - 6, 12, 80), fov: Math.min(app.view.fov, 88) }, then: () => { $('title').textContent = up.soon ? 'Tonight' : `${MONTHS[wallTime(app.home.zone, up.ms).mo - 1]}, when it is up`; select({ kind: 'star', i: L.star, light: null, arrived: L }); } });
}

// ---------- choosing a star ----------
function select(sel) { app.selected = sel; writeCard(); $('ring').hidden = !!sel.unseen; const r = $('ring'); r.innerHTML = '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="15"/><path d="M22 1.500v5M22 37.500v5M1.500 22h5M37.500 22h5"/></svg>'; body.classList.add('carded'); body.classList.remove('bare'); }
function deselect() { if (!app.selected) return; app.selected = null; $('card').hidden = true; $('ring').hidden = true; body.classList.remove('carded'); }
app.select = select;
function el(tag, text, cls) { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
function writeCard() {
  const s = app.scene, q = app.selected, c = $('card'), z = s.place.zone, ms = s.ms, isNow = app.mode === 'tonight'; c.textContent = ''; const links = el('div', '', 'links'); const link = (t, f) => { const b = el('button', t); b.type = 'button'; b.onclick = f; links.append(b); };
  const x = el('button', '', 'close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 22 22"><path d="m4 4 14 14M18 4 4 18"/></svg>'; x.onclick = deselect; c.append(x);
  if (q.kind === 'star') {
    const n = app.stars.names, w = starWords(n, q.i, app.stars.mag(q.i), ms, z, isNow); c.append(el('h3', n.name(q.i)));
    if (q.arrived && night() === null) { const L = q.arrived; c.append(el('p', L.type === 'arriving' ? 'This is the light that left on, or very near, that date.' : 'The light from that date is still on its way here from this star.', 'key')); }
    if (q.extra) c.append(el('p', q.extra, 'key'));
    c.append(el('p', w.kind)); if (w.note) c.append(el('p', w.note)); if (!q.extra) c.append(el('p', w.far, 'key'));
    if (q.light) {
      const v = app.stars.vec(q.i), up = F.whenUp(v, app.now(), app.home), name = app.home.name; let t;
      if (!up) t = `It never rises over ${name}. You would have to look from farther ${app.home.lat > 0 ? 'south' : 'north'}.`;
      else if (up.soon) t = `You can see it tonight from ${name}: ${up.alt > 60 ? 'almost overhead' : `in the ${S.wind(up.az)}`} at ${clock(app.home.zone, Math.round(up.ms / 300000) * 300000)}.`;
      else t = `It is hidden in daylight just now. From ${name} it returns to the dark sky in ${F.monthOf(up.ms, app.home.zone)}.`;
      if (q.unseen) c.append(el('p', `On this ${s.sky.sunAlt > -1 ? 'day' : 'night'} it was ${S.altOf(s.refracted(v)) > 5 ? 'up, but lost in the light' : 'below the horizon'}.`)); c.append(el('p', t)); if (up) link(up.soon ? 'See it tonight' : `See it in ${F.monthOf(up.ms, app.home.zone)}`, () => seeTonight(q.light));
    }
  } else if (q.kind === 'planet') { const w = planetWords(q.name, ms); c.append(el('h3', q.name), el('p', w.text), el('p', w.far, 'key')); }
  else if (q.kind === 'moon') {
    const k = app.renderer.moonShownRadius / s.sky.moonRadius, lit = Math.round(s.sky.moonLit * 100), e = s.sky.lunar?.depth > 0.02;
    c.append(el('h3', e ? 'The Moon, in eclipse' : 'The Moon'), el('p', e ? 'It is passing through the shadow of the Earth. The red is the light of every sunrise and sunset in the world, bent around the edge of the planet.' : `${S.phaseName(s.sky)}, ${lit}% lit.`, 'key'), el('p', `${Math.round(s.sky.moonDist / 1000).toLocaleString('en-US')},000 km away. Its light takes ${(s.sky.moonDist / S.kmPerLightSecond).toFixed(1)} seconds to reach you.`), el('p', k > 1.3 ? `It is drawn about ${k < 3 ? k.toFixed(1) : Math.round(k)} times larger than life so that you can read its face. Its place, phase and tilt are exact.` : 'Its size, place, phase and tilt are exact.'));
  } else if (q.kind === 'sun') { const con = app.stars.names?.byCon[S.constellationAt(s.sky.sunJ)]; c.append(el('h3', 'The Sun'), el('p', s.offWanted ? `The ring marks its place. ${isNow ? 'Today' : 'That day'} it stood in front of the stars of ${con?.name || 'the zodiac'}.` : `Behind it, hidden by daylight, ${isNow ? 'are' : 'were'} the stars of ${con?.name || 'the zodiac'}.`, 'key'), el('p', `${Math.round(s.sky.sunDist * S.KM_AU / 1e5) / 10} million km away. Its light takes eight minutes and ${Math.round(s.sky.sunDist * 499.005 - 480)} seconds to arrive.`)); }
  else if (q.kind === 'thing') { const t = q.thing; c.append(el('h3', t.name), el('p', t.text), el('p', t.light || `${t.ly > 20000 ? 'About ' + Math.round(t.ly / 1000).toLocaleString('en-US') + ',000' : 'About ' + t.ly.toLocaleString('en-US')} light-years away. Its light has been travelling since ${t.ly > 9000 ? 'the last ice age or before' : t.ly > 3000 ? 'before the pyramids' : `around the year ${Math.round((wallTime(z, ms).y - t.ly) / 10) * 10}`}.`, 'key')); }
  if (links.children.length) c.append(links); c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
}
/** The thing nearest a tap, preferring what is bright. */
function whatIsAt(x, y) {
  const s = app.scene, v = app.view, L = app.renderer.L, touch = 30; let best = null, score = 1e9; const near = (d, reach = touch) => { if (d[1] < -0.002) return null; const p = v.project(d); if (!p) return null; const r = Math.hypot(p.x - x, p.y - y); return r < reach ? r : null; };
  const offer = (r, w, what) => { if (r !== null && r + w < score) { score = r + w; best = what; } };
  const mp = app.renderer.moonShownRadius * S.RAD / v.pixel; offer(near(L.moon, Math.max(touch, mp + 8)), -30, { kind: 'moon' });
  if (s.sky.sunAlt > -1) offer(near(L.sun, Math.max(touch, app.renderer.sunShownRadius * S.RAD / v.pixel + 10)), -28, { kind: 'sun' });
  const lim = app.renderer.reach - L.wash * 0.5;
  for (const p of s.sky.planets) if (p.mag < lim) offer(near(S.refract(p.d)), -16, { kind: 'planet', name: p.name });
  if (s.sky.sunAlt > -8 && s.off < 0.8) { for (let i = 0; i < app.stars.count && app.stars.mag(i) < lim; i++) offer(near(s.refracted(app.stars.vec(i))), app.stars.mag(i) * 4, { kind: 'star', i }); return best; }
  for (let i = 0; i < app.stars.count; i++) { const m = app.stars.mag(i); if (m > lim) break; const d = S.mulMV(s.sky.rot, app.stars.vec(i)); if (d[1] < 0) continue; const r = near(S.refract(d)); if (r !== null) offer(r, m * 4.6, { kind: 'star', i }); }
  for (const t of THINGS) if (t.mag < lim - 0.6) { const d = S.refract(S.mulMV(s.sky.rot, t.v)); if (d[1] < 0.05) continue; const wide = (t.near || 0.4) * S.RAD / v.pixel; offer(near(d, Math.max(wide, 16)), t.near ? -4 : 9, { kind: 'thing', thing: t }); }
  return best;
}
app.whatIsAt = whatIsAt;

// ---------- labels that live in the sky ----------
const WIND = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]]; let windEls = [], figEls = [];
function makeLabels() {
  const box = $('labels'); for (const [t, az] of WIND) { const e = el('span', t, t.length > 1 ? 'wind half' : 'wind'); e.d = S.dirFromAltAz(-2.0, az); box.append(e); windEls.push(e); }
  for (const f of app.figures) { const e = el('span', '', 'figure'); e.append(el('b', f.name), el('i', f.en)); e.style.opacity = 0; e.style.display = 'none'; box.append(e); figEls.push(e); }
  const r = el('span'); r.id = 'ring'; r.hidden = true; box.append(r);
}
const put = (e, p) => { e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; };
let words = [], wordsAge = 0;
function placeLabels() {
  if (--wordsAge < 0) { wordsAge = 12; words = ['light', 'sunswitch', 'words', 'row'].map($).filter(e => !e.hidden).map(e => e.getBoundingClientRect()); }
  const under = p => words.some(r => p.x > r.left - 16 && p.x < r.right + 16 && p.y > r.top - 12 && p.y < r.bottom + 12);
  const v = app.view, s = app.scene, hide = e => { if (e.style.display !== 'none') e.style.display = 'none'; }, show = e => { if (e.style.display === 'none') e.style.display = ''; };
  for (const e of windEls) { const p = v.project(e.d); if (p && p.x > -30 && p.x < v.w + 30 && p.y > 0 && p.y < v.h - 20 && !(s.dial.drop > 0.5) && !under(p)) { show(e); put(e, p); } else hide(e); }
  const shown = app.renderer.shown; body.classList.toggle('all', s.allFigures);
  for (let i = 0; i < 88; i++) { const e = figEls[i], a = shown[i]; if (a < 0.02) { hide(e); continue; } const d = S.mulMV(s.sky.rot, s.figureHeart[i]), p = d[1] > 0.06 ? v.project(d) : null; if (p && p.x > -60 && p.x < v.w + 60 && p.y > -20 && p.y < v.h + 20) { show(e); e.style.opacity = Math.min(1, a * 1.2); put(e, p); } else hide(e); }
  const q = app.selected; if (q && !q.unseen) { const d = q.kind === 'star' ? s.refracted(app.stars.vec(q.i)) : q.kind === 'moon' ? app.renderer.L.moon : q.kind === 'sun' ? app.renderer.L.sun : q.kind === 'planet' ? S.refract(s.sky.planets.find(p => p.name === q.name).d) : S.refract(S.mulMV(s.sky.rot, q.thing.v)), p = v.project(d), r = $('ring'); const big = q.kind === 'moon' || q.kind === 'sun'; if (p && d[1] > -0.01) { r.hidden = false; r.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${big ? Math.max(1, app.renderer[q.kind + 'ShownRadius'] * S.RAD / v.pixel / 11) : 1})`; } else r.hidden = true; }
}

// ---------- fingers ----------
let idle = 0; function wake() { clearTimeout(idle); body.classList.remove('resting'); idle = setTimeout(() => body.classList.add('resting'), 7000); }
function gestures() {
  const c = $('sky'), pts = new Map(); let start = null, holding = 0, held = false, pinch = null, trail = [];
  const s = app.scene, v = app.view, figureAt = (x, y) => { const d = v.unproject(x, y); if (d[1] < 0.02) return -1; const id = S.constellationAt(S.mulMV(S.transpose(s.sky.rot), d)); return app.figures.findIndex(f => f.id === id); };
  const release = () => { clearTimeout(holding); if (held) { held = false; setTimeout(() => { if (!held) s.hideFigures(); }, 1700); } c.classList.remove('held'); };
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); wake(); s.pan = s.trip ? s.pan : null; s.spin.az = s.spin.alt = 0; clearTimeout(holding);
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]; c.classList.add('held'); holding = setTimeout(() => { if (start && !start.moved && pts.size === 1) { const f = figureAt(start.x, start.y); if (f >= 0) { held = true; s.showFigure(f); try { navigator.vibrate?.(8); } catch { /* not allowed here */ } } } }, 330); }
    else { if (start) start.moved = true; if (held) release(); const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), fov: v.fov, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  });
  c.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (s.trip) return;
    if (pts.size >= 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; zoomAbout(pinch.fov * pinch.d / Math.max(20, d), x, y); turn(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; return; }
    if (start && !start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) { start.moved = true; clearTimeout(holding); }
    if (held) { const f = figureAt(e.clientX, e.clientY); if (f >= 0 && !s.shownWanted[f]) s.showFigure(f); return; }
    if (start?.moved) { turn(dx, dy); trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); if (trail.length > 6) trail.shift(); }
  });
  const up = e => {
    const had = pts.delete(e.pointerId); if (!had) return; if (pts.size) { pinch = null; start = null; return; } const wasHeld = held; release(); pinch = null; if (!start || e.type === 'pointercancel') { start = null; return; }
    const now = performance.now(); if (!start.moved && !wasHeld && now - start.t < 420) tap(e.clientX, e.clientY);
    else if (start.moved && !wasHeld && !s.trip) { const b = trail.at(-1), a = trail.find(p => b.t - p.t < 130) || b, t = (b.t - a.t) / 1000; if (t > 0.012 && e.timeStamp - b.t < 110) { const k = v.pixel * S.DEG; s.spin.az = S.clamp(-(b.x - a.x) / t * k / Math.max(0.35, Math.cos(v.alt * S.RAD)), -160, 160); s.spin.alt = S.clamp((b.y - a.y) / t * k, -90, 90); } } start = null;
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  function turn(dx, dy) { const k = v.pixel * S.DEG; v.az = (v.az - dx * k / Math.max(0.35, Math.cos(v.alt * S.RAD)) + 360) % 360; v.alt = s.holdAlt(v.alt + dy * k); }
  function zoomAbout(fov, x, y) { fov = S.clamp(fov, 30, 120); const a = v.unproject(x, y); v.fov = fov; v.update(v.w, v.h); const b = v.project(a); if (b) { turn(x - b.x, y - b.y); v.update(v.w, v.h); } }
  c.addEventListener('wheel', e => { e.preventDefault(); wake(); if (s.trip) return; s.pan = null; zoomAbout(v.fov * Math.exp(S.clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * 0.0016), e.clientX, e.clientY); }, { passive: false });
  c.addEventListener('keydown', e => { const step = v.fov / 9, k = e.key; wake(); if (s.trip) return; const g = (a, b) => s.glance(v.az + a, s.holdAlt(v.alt + b), v.fov, 0.35); if (k === 'ArrowLeft') g(-step, 0); else if (k === 'ArrowRight') g(step, 0); else if (k === 'ArrowUp') g(0, step); else if (k === 'ArrowDown') g(0, -step); else if (k === '+' || k === '=') zoomAbout(v.fov / 1.15, v.w / 2, v.h / 2); else if (k === '-') zoomAbout(v.fov * 1.15, v.w / 2, v.h / 2); else return; e.preventDefault(); });
  function tap(x, y) {
    if (s.trip) return; const d = v.unproject(x, y); if (d[1] < -0.03) { s.touchWater(d); if (app.selected) deselect(); return; }
    const hit = app.stars.names ? whatIsAt(x, y) : null; if (hit) select(hit); else if (app.selected) deselect(); else body.classList.toggle('bare');
  }
  app.tap = tap;
}

// ---------- buttons ----------
function controls() {
  const s = app.scene;
  $('t-up').onclick = () => { wake(); if (app.view.alt > 70) home(); else s.glance(app.view.az, 86, Math.max(app.view.fov, 100), 2.2); };
  $('t-lines').onclick = e => { wake(); s.allFigures = !s.allFigures; e.currentTarget.setAttribute('aria-pressed', s.allFigures); };
  $('t-sound').onclick = e => { wake(); if (app.sound.on) app.sound.stop(); else { app.sound.start(); season(); } e.currentTarget.setAttribute('aria-pressed', app.sound.on); };
  $('t-more').onclick = () => { wake(); app.sheets.menu(); };
  $('sunswitch').onclick = () => { wake(); deselect(); s.turnSun(!s.offWanted); writeFoot(); };
  $('when').onclick = () => { if (!s.trip) openDial(); };
  $('dialdone').onclick = () => closeDial(true);
  $('dialrange').oninput = e => { wake(); const ms = app.dial.from + e.target.value * 60000; s.slide(ms); $('dialtime').textContent = clock(s.place.zone, ms); $('when').textContent = whenWords(ms, s.place.zone); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!app.sheets.close()) { if (app.selected) deselect(); else closeDial(true); } } });
  addEventListener('pointermove', wake, { passive: true });
}
// The night dial: noon to noon, coloured by what the sky was doing.
function openDial() {
  const s = app.scene, z = s.place.zone, w = wallTime(z, s.ms - 12 * HOUR), from = toInstant(z, w.y, w.mo, w.d, 12, 0).ms; deselect(); app.dial = { from, back: s.ms, live: s.live };
  const r = $('dialrange'); r.value = Math.round((s.ms - from) / 60000); $('dialtime').textContent = clock(z, s.ms); $('light').hidden = true; $('sunswitch').hidden = true; $('row').hidden = true; $('dial').hidden = false;
  const c = $('dialsky'), W = c.width = 480, H = c.height = 40, g = c.getContext('2d'), tw = app.renderer.twilight;
  for (let x = 0; x < W; x++) { const ms = from + x / W * 24 * HOUR, a = S.bodyAltAz('Sun', ms, s.place.lat, s.place.lon).alt, t = tw.at(24, 50, a), k = t.map((q, i) => { const l = 1 - Math.exp(-(q + [0.006, 0.0085, 0.010][i]) * 1.7); return Math.round(255 * Math.pow(l, 1 / 2.2)); }); g.fillStyle = `rgb(${k})`; g.fillRect(x, 0, 1, H); if (a < -10) { const n = Math.sin(x * 127.1) * 43758.5453 % 1; if (Math.abs(n) > 0.62) { g.fillStyle = `rgba(236,240,228,${0.25 + 0.6 * Math.abs(n)})`; g.fillRect(x, 3 + Math.abs(n * 977 % 1) * 34, 1.2, 1.2); } } }
  for (let x = 0; x < W; x += 2) { const a = S.bodyAltAz('Moon', from + x / W * 24 * HOUR, s.place.lat, s.place.lon).alt; if (a > 0) { g.fillStyle = 'rgba(255,246,222,.8)'; g.fillRect(x, H - 3 - a / 90 * (H - 6), 2, 1.6); } }
  const e = $('dialends'); e.textContent = ''; for (const h of [0, 6, 12, 18, 24]) e.append(el('span', h === 0 || h === 24 ? 'noon' : h === 12 ? 'midnight' : h === 6 ? '6 pm' : '6 am'));
  r.focus({ preventScroll: true });
}
function closeDial(put) { if ($('dial').hidden) return; $('dial').hidden = true; $('row').hidden = false; const d = app.dial, s = app.scene; if (put && d.live && Math.abs(s.ms - d.back) < 4 * 60000) { s.slideTo = null; s.set(app.now(), s.place, true); } if (put) { writeWords(); season(); } }

// small doors for the test script
window.__test = {
  app, freeze(on) { app.frozen = on; }, step(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) app.scene.frame(dt); app.view.update(innerWidth, innerHeight); placeLabels(); if (app.scene.trip) tickWords(); }, skip() { const s = app.scene; let g = 0; while ((s.trip || s.dusk || s.pan || s.off !== s.offWanted) && g++ < 900) { if (s.painter) s.paintSome(200); s.frame(0.05); } this.step(0.01); body.classList.remove('opening'); }, look(az, alt, fov) { Object.assign(app.view, { az, alt, fov }); app.scene.pan = null; this.step(0.01); },
  setNow(iso) { app.skew = Date.parse(iso) - Date.now(); }, quality(l) { app.level = l; app.lockQuality = true; measure(); }, S, F, places,
};
