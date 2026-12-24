// The panels: a night to add or change, tonight, the poster, the small print.
import * as S from './astro.js';
import { places, pack, placeLine, placeFull, parseCoordinates, sayCoordinates } from './places.js';
import { settings } from './store.js';
import { toInstant, wallTime, clock, longDate, MONTHS, DAYS } from './tz.js';
import { DESIGNS, drawPoster, exportPoster } from './poster.js';

const $ = id => document.getElementById(id);
/** Tiny element builder: h('p.hint', {onclick}, 'text', child, ...) */
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag); if (cls.length) e.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) { if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k); return e;
}
const button = (cls, text, onclick) => h('button' + cls, { type: 'button', onclick }, text);

const PROMPTS = ['The night we met', 'A wedding', 'The night someone was born', 'A night I couldn’t sleep'];

export class Sheets {
  constructor(app) { this.app = app; this.box = $('sheet'); $('shade').onclick = () => this.close(); this.draft = settings.get('draft', null); }
  open(cls, ...kids) {
    const b = this.box; this.app.deselect(); this.leave?.(); this.leave = null; b.className = cls || ''; b.textContent = ''; b.scrollTop = 0;
    const x = button('.close', '', () => this.close()); x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 22 22"><path d="m4 4 14 14M18 4 4 18"/></svg>';
    b.append(x, ...kids.flat().filter(k => k != null && k !== false && k !== '')); b.hidden = false; $('shade').hidden = false; document.body.classList.add('sheeted'); if (!this.from) this.from = document.activeElement; x.focus({ preventScroll: true });
    b.onkeydown = e => { if (e.key !== 'Tab') return; const f = [...b.querySelectorAll('button,input,select,textarea,a')].filter(n => !n.disabled && n.offsetParent); if (e.shiftKey && document.activeElement === f[0]) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { f[0].focus(); e.preventDefault(); } };
  }
  close() { if (this.box.hidden) return false; this.leave?.(); this.leave = null; this.box.hidden = true; $('shade').hidden = true; document.body.classList.remove('sheeted'); this.from?.focus?.({ preventScroll: true }); this.from = null; this.app.wake(); return true; }

  // ---------- a night ----------
  add() {
    if (this.draft && !this.draft.id) return this.form(this.draft);
    const any = this.app.nights.list().length;
    this.open('', h('h2', any ? 'Another night' : 'Which night?'), h('p', any ? 'Give it a name of your own, or start from one of these.' : 'Every night leaves a sky behind. With a date and a place, yours can be put back exactly as it was.'),
      h('ul.prompts', PROMPTS.map(t => h('li', button('', t, () => this.form({ name: t })))), h('li', button('', 'Some other night', () => this.form({ name: '' })))));
  }
  form(n) {
    const app = this.app, isNew = !n.id, d = n.date ? n.date.split('-').map(Number) : n.parts ? [n.parts[2], n.parts[1], n.parts[0]] : [], st = { place: n.place || app.home, time: n.time || '' };
    const name = h('input', { type: 'text', value: n.name || '', maxLength: 60, placeholder: 'What you call it', autocomplete: 'off', id: 'f-name' });
    const day = h('input', { inputMode: 'numeric', value: d[2] || '', maxLength: 2, placeholder: 'Day', 'aria-label': 'Day', autocomplete: 'off' });
    const month = h('select', { 'aria-label': 'Month' }, h('option', { value: '' }, 'Month'), MONTHS.map((m, i) => h('option', { value: i + 1 }, m))); month.value = d[1] || '';
    const year = h('input', { inputMode: 'numeric', value: d[0] || '', maxLength: 4, placeholder: 'Year', 'aria-label': 'Year', autocomplete: 'off' });
    const time = h('input', { type: 'time', value: n.time || '', id: 'f-time' }), unsure = h('input', { type: 'checkbox', checked: !isNew && !n.time });
    const line = h('textarea', { value: n.line || '', maxLength: 240, rows: 2, placeholder: 'Something to remember it by', id: 'f-line' });
    const note = h('p.hint'), wrong = h('p.hint.wrong', { role: 'alert' }), face = h('canvas', { width: 152, height: 152 });
    const picker = this.picker(st.place, p => { st.place = p; update(); }), go = h('button.main', { type: 'submit' }, isNew ? 'See that sky' : 'Save');
    time.disabled = unsure.checked;

    const value = () => {
      const D = +day.value, M = +month.value, Y = +year.value; if (!D || !M || !(Y >= 1000)) return { why: 'date' };
      const t = new Date(Date.UTC(Y, M - 1, D)); if (t.getUTCDate() !== D) return { why: `${MONTHS[M - 1]} ${Y} has no day ${D}.` }; if (Y < 1700 || Y > 2200) return { why: 'The sky can be worked out from 1700 to 2200.' };
      const p2 = v => String(v).padStart(2, '0'); return { id: n.id, name: name.value.trim() || 'That night', date: `${Y}-${p2(M)}-${p2(D)}`, time: unsure.checked ? null : time.value || null, place: pack(st.place), line: line.value.trim() };
    };
    let timer = 0, done = false; const update = () => {
      if (done) return; wrong.textContent = ''; const v = value(); if (isNew) { this.draft = { name: name.value, line: line.value, place: pack(st.place), time: time.value, date: v.why ? undefined : v.date, parts: [day.value, month.value, year.value] }; settings.set('draft', this.draft); }
      clearTimeout(timer); timer = setTimeout(() => {
        if (v.why) { note.textContent = v.why === 'date' ? '' : v.why; blank(face); return; }
        const [Y, M, D] = v.date.split('-').map(Number), [H, I] = (v.time || '22:00').split(':').map(Number), at = toInstant(v.place.zone, Y, M, D, H, I), sky = S.skyAt(at.ms, v.place.lat, v.place.lon), dow = DAYS[wallTime(v.place.zone, at.ms).dow];
        app.painter.portrait(face, sky, 152);
        let t = v.time ? `${dow}, ${S.phaseName(sky).toLowerCase().replace('moon', 'Moon').replace('quarter', 'quarter Moon').replace('crescent', 'crescent Moon').replace('gibbous', 'gibbous Moon')}.` : `A ${dow}. With no time given, this shows ten in the evening.`;
        if (v.time && H < 6) t += ` These are the early hours of ${dow}, the night that began on ${DAYS[(wallTime(v.place.zone, at.ms).dow + 6) % 7]}.`;
        if (at.note === 'gap') t += ' The clocks went forward and skipped that minute, so this is an hour later.'; if (at.note === 'twice') t += ' The clocks went back that night, so that time came twice. This is the first of them.';
        if (sky.sunAlt > -1) t += ' The Sun was up. You can turn it off.'; note.textContent = t;
      }, 160);
    };
    for (const i of [name, day, month, year, time, line]) i.addEventListener('input', update);
    day.addEventListener('input', () => { if (/^(\d\d|[4-9])$/.test(day.value)) month.focus(); }); unsure.onchange = () => { time.disabled = unsure.checked; if (unsure.checked) time.value = ''; update(); }; time.addEventListener('input', () => { unsure.checked = false; });

    const form = h('form', { noValidate: true, onsubmit: async e => {
      e.preventDefault(); if (done) return; if (!await picker.commit()) { wrong.textContent = 'That place is not in the list yet. Try the nearest larger town.'; return; } const v = value(); if (v.why) { wrong.textContent = v.why === 'date' ? 'The date is still missing a day, a month or a year.' : v.why; (+day.value ? (month.value ? year : month) : day).focus(); return; }
      done = true; const saved = app.nights.save(v); if (isNew) { this.draft = null; settings.set('draft', null); } this.from = null; this.close(); app.renderRow(); app.goNight(saved.id);
    } },
      h('div', h('label', { htmlFor: 'f-name' }, 'Name'), name),
      h('div', h('span.lab', 'Date'), h('div.date', day, month, year)),
      h('div', h('label', { htmlFor: 'f-time' }, 'Time, by the clocks there'), h('div.time', time, h('label.check', unsure, 'Not sure'))),
      h('div', h('label', { htmlFor: 'f-place' }, 'Place'), picker),
      h('div', h('label', { htmlFor: 'f-line' }, 'A line to go with it, if you like'), line), note, wrong,
      h('div.acts', go, isNew ? button('.plainb', 'Not now', () => { done = true; this.draft = null; settings.set('draft', null); this.close(); }) : button('.plainb.danger', 'Remove this night', () => this.remove(n))));
    this.open('', h('div.formhead', face, h('h2', isNew ? 'A night to go back to' : 'Change this night')), form); blank(face); update();
    name.addEventListener('focus', () => { if (PROMPTS.includes(name.value)) name.select(); }); if (isNew && !n.date && matchMedia('(hover: hover)').matches) name.focus();
  }
  /** Tapping the night that is already on screen: what can be done with it. */
  night(n) {
    this.open('', h('h2', n.name), h('p', `${longDate(n.place.zone, this.app.nightInstant(n))}, ${n.time ? clock(n.place.zone, this.app.nightInstant(n)) : 'about ten in the evening'}. ${placeFull(n.place)}.`),
      h('ul.menu', h('li', button('', 'Change the words, date or place', () => this.form(n))), h('li', button('', 'Make a poster of this sky', () => this.poster())), h('li', button('', 'Remove this night', () => this.remove(n)))));
  }
  remove(n) {
    const app = this.app; app.nights.remove(n.id); this.from = null; this.close(); app.renderRow(); if (app.mode === n.id) app.goTonight();
    const t = $('toast'); t.textContent = ''; t.append(h('span', 'Removed from your nights.'), button('', 'Undo', () => { app.nights.save(n); t.hidden = true; app.renderRow(); app.goNight(n.id); })); t.hidden = false; clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => { t.hidden = true; }, 9000);
  }

  // ---------- choosing a place ----------
  picker(current, chosen) {
    const input = h('input', { type: 'text', id: 'f-place', value: placeLine(current), autocomplete: 'off', spellcheck: false, role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'f-list', placeholder: 'A town, or latitude and longitude' }), list = h('ul', { id: 'f-list', role: 'listbox' }), hint = h('p.hint'); let at = -1, found = [], picked = current;
    const say = p => { hint.textContent = `${sayCoordinates(p)}. ${p.clock ? `Clock time as in ${p.clock}.` : p.name.includes('°') ? 'Clock time reckoned from the Sun.' : ''}`; };
    const take = p => { picked = p; input.value = placeLine(p); list.textContent = ''; found = []; at = -1; input.setAttribute('aria-expanded', 'false'); say(p); chosen(p); };
    const mark = () => [...list.children].forEach((li, i) => li.firstChild.setAttribute('aria-selected', i === at));
    const search = async () => {
      await places.load().catch(() => {}); const q = input.value, c = parseCoordinates(q); found = c ? [places.fromCoordinates(c.lat, c.lon)] : places.search(q, this.app.home); at = found.length ? 0 : -1; list.textContent = '';
      for (const p of found) { const b = h('button', { type: 'button', role: 'option', tabIndex: -1, onpointerdown: e => e.preventDefault(), onclick: () => take(p) }, p.name, h('span', p.clock !== undefined ? 'these coordinates' : [p.region, p.country].filter(Boolean).join(', '))); list.append(h('li', b)); }
      input.setAttribute('aria-expanded', found.length > 0); mark(); hint.textContent = q.trim().length > 1 && !found.length ? 'Not in the list. Try the nearest larger town, or type a latitude and longitude such as 34.20, 72.05.' : '';
    };
    input.addEventListener('focus', () => { input.select(); }); input.addEventListener('input', e => { e.stopPropagation(); search(); });
    input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = (at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1); mark(); e.preventDefault(); } else if (e.key === 'Enter' && found[at]) { take(found[at]); e.preventDefault(); } });
    input.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== input && found.length) take(found[Math.max(0, at)]); else if (!input.value.trim()) { input.value = placeLine(picked); say(picked); } }, 160); }); say(current);
    const box = h('div.pick', input, list, hint);
    /** Settles what was typed: true when there is a place to use, false (and it says so) when the words match nowhere. */
    box.commit = async () => { if (input.value.trim() && input.value !== placeLine(picked)) { await search(); if (!found.length) { input.focus(); return false; } take(found[Math.max(0, at)]); } return true; };
    return box;
  }
  place() {
    const app = this.app; let p = app.home, pick; const keep = async () => { if (!await pick.commit()) return; app.home = pack(p); settings.set('home', app.home); this.from = null; this.close(); app.renderRow(); app.goTonight(); };
    this.open('', h('h2', 'Where are you?'), h('p', 'Tonight’s sky is drawn for this place. It will be remembered.'), h('form', { onsubmit: e => { e.preventDefault(); keep(); } }, h('div', h('label', { htmlFor: 'f-place' }, 'Place'), pick = this.picker(p, q => { p = q; })), h('div.acts', h('button.main', { type: 'submit' }, 'Stand here')))); if (matchMedia('(hover: hover)').matches) this.box.querySelector('input').focus();
  }

  // ---------- tonight ----------
  tonight(T) {
    const app = this.app, z = app.home.zone, face = h('canvas', { width: 128, height: 128 }), show = (d, then) => { this.from = null; this.close(); if (app.mode !== 'tonight') return; app.scene.glance(d.az, S.clamp(d.alt - 4, 10, 84), Math.min(app.view.fov, 92), 2); then?.(); };
    const m = app.painter.moon(T.sky, 128, { gain: 2.4, dark: 0.05 }); face.getContext('2d').drawImage(m, 0, 0);
    const at = (ms, d, then) => () => { if (Math.abs(ms - app.scene.ms) < 25 * 60000) show(d, then); else { this.from = null; this.close(); app.depart(ms, app.home, { look: { az: d.az, alt: S.clamp(d.alt - 4, 10, 84), fov: Math.min(app.view.fov, 92) }, then }); } };
    this.open('', h('h2', 'If you stepped outside tonight'), h('p', `${placeLine(app.home)}, ${longDate(z, T.ms)}. Clouds permitting.`), h('p', T.dark),
      h('div.moonrow', face, h('p', T.moon)),
      T.shower && h('p', T.shower),
      T.show && [h('h3', `One to show a child: ${T.show.figure.name}, ${T.show.figure.en}`), h('p', `${T.show.where} ${T.show.text}`), button('.plainb', 'Show me', at(T.show.ms, T.show, () => { app.scene.showFigure(app.figures.indexOf(T.show.figure)); setTimeout(() => app.scene.hideFigures(), 9000); }))],
      h('h3', 'Planets'), T.planets.length ? h('ul.planets', T.planets.map(p => h('li', h('button', { type: 'button', onclick: at(p.best.ms, p.best, () => app.select({ kind: 'planet', name: p.name })) }, h('b', p.name), h('span', p.text))))) : null, T.missing && h('p', T.missing));
  }

  // ---------- the rest ----------
  menu() {
    const app = this.app, n = app.mode === 'tonight' ? null : app.nights.get(app.mode), li = (t, s, f) => h('li', h('button', { type: 'button', onclick: f }, t, h('small', s)));
    this.open('', h('h2', 'More'), h('ul.menu',
      li('Make a poster', n ? `Of “${n.name}”, ready to print` : 'Of tonight’s sky, ready to print', () => this.poster()), n && li('Change this night', 'Its name, date, place or line', () => this.form(n)), li('Add a night', 'Go back to one that mattered', () => this.add()), li('What to look for tonight', 'The Moon, the planets, and one to show a child', () => this.tonight(app.tonightFacts())),
      li('Change where you are', placeFull(app.home), () => this.place()), li('How to look around', 'And what is true here', () => this.about())));
  }
  about() {
    const p = t => h('p', t), a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
    this.open('', h('h2', 'About this sky'), h('h3', 'Looking around'), p('Drag to turn, pinch to come closer. Zoomed in, fainter stars appear, as they would in binoculars. Tap any star or planet to read about it. Hold a finger on the sky to see the constellation there, then slide to the next. Tap the date to turn the hours. Tap an empty patch of sky to clear the words away, and again to bring them back.'),
      h('h3', 'What is true'), p('The stars, the Moon, the Sun and the planets are where they really were or will be, for that place and that minute, to well under a tenth of a degree. Forty-one thousand stars are here with their measured brightness and colour, their own slow drift, the wobble of the Earth’s axis, the lift and the dimming that the air gives to whatever is low. The Moon’s phase, tilt and face are right, eclipses included.'),
      h('h3', 'What is not'), p('Clouds are not included, and neither are city lights. The Moon and the Sun are drawn several times larger than life when you are zoomed out, or their shapes could not be seen. Shooting stars come more often than they do outside, though on the nights of the great showers they do stream from the right place. If the Sun really went out, the Moon and the planets would go dark with it. Here they have been left on. The lake and its shore are imagined.'),
      h('h3', 'How far, how long ago'), p('Star distances are measured by how much a star shifts as the Earth goes round the Sun. For near stars that is good to a few weeks of light travel, at a hundred light-years to a year or so, and beyond a thousand it is an estimate. That is why this page says “about”.'),
      h('h3', 'With thanks to'), h('p', 'Stars: ', a('HYG Database 4.1', 'https://codeberg.org/astronexus/hyg'), ' by David Nash, from the Hipparcos, Yale and Gliese catalogues, ', a('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'), ', with a few distances corrected; the star files here are shared under the same licence. Constellation lines and Milky Way outlines: ', a('d3-celestial', 'https://github.com/ofrohn/d3-celestial'), ' by Olaf Frohn, BSD licence. Sun, Moon and planets: ', a('Astronomy Engine', 'https://github.com/cosinekitty/astronomy'), ' by Don Cross, MIT licence. Places: ', a('GeoNames', 'https://www.geonames.org'), ', CC BY 4.0. Type: Old Standard by Alexey Kryukov and Ysabeau by Christian Thalmann, SIL Open Font Licence.'));
  }

  // ---------- poster ----------
  poster() {
    const app = this.app, n = app.mode === 'tonight' ? null : app.nights.get(app.mode), s = app.scene, ms = s.ms, place = n ? n.place : app.home, dark = s.off > 0.5;
    const L = n && app.light ? app.light : null, info = { title: n ? n.name : Math.abs(ms - app.now()) < 20 * 3600000 ? 'Tonight' : `The sky in ${MONTHS[wallTime(place.zone, ms).mo - 1]}`, line: n?.line || '', ms, place, sky: s.trip ? s.trip.to.sky : s.sky, sunOff: dark || s.sky.sunAlt > -14, uncertain: n ? !n.time : false, star: L && app.stars.names ? { L, name: app.stars.names.name(L.star) } : null, home: app.home };
    let which = settings.get('poster', 'plate'), job = 0; if (!DESIGNS.some(d => d.id === which)) which = 'plate';
    const paper = h('canvas.paper', { role: 'img', 'aria-label': 'Poster preview' }), bar = h('div.bar', h('i')), msg = h('p.hint', { role: 'status' }, 'A3 at 300 dots to the inch, big enough to frame.'), save = button('.main', 'Save the poster', async () => {
      save.disabled = true; bar.hidden = false; const r = await exportPoster(app, info, which, f => { bar.firstChild.style.width = f * 100 + '%'; }, t => { msg.textContent = t; }); save.disabled = false; bar.hidden = true; bar.firstChild.style.width = 0; msg.textContent = r;
    });
    const styles = h('div.styles', { role: 'radiogroup', 'aria-label': 'Design' }, DESIGNS.map(d => h('button', { type: 'button', role: 'radio', 'aria-checked': d.id === which, onclick: e => { which = d.id; settings.set('poster', which); for (const b of styles.children) b.setAttribute('aria-checked', b === e.currentTarget); draw(); } }, d.name)));
    const draw = async () => { const j = ++job, w = Math.round(Math.min(720, (paper.clientWidth || 300) * Math.min(2, devicePixelRatio || 1))); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 4961 / 3508); await document.fonts.ready; app.frozen = true; await drawPoster(app, c, info, which, () => {}, () => j !== job); if (j !== job) return; app.frozen = false; paper.width = c.width; paper.height = c.height; paper.getContext('2d').drawImage(c, 0, 0); this.ready = which; };
    bar.hidden = true; this.open('poster', h('h2', 'A poster of this sky'), h('div.postergrid', paper, h('div', styles, h('div', { style: 'height:14px' }), h('div.acts', save), bar, msg, !n && h('p.hint', 'To have your own words on it, add the night first.')))); this.leave = () => { job++; app.frozen = false; }; draw();
  }
}
function blank(c) { const g = c.getContext('2d'), n = c.width; g.clearRect(0, 0, n, n); g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 2, 0, 7); g.fillStyle = '#1e2627'; g.fill(); g.setLineDash([6, 6]); g.strokeStyle = 'rgba(205,218,200,.45)'; g.lineWidth = 1.5; g.stroke(); }
