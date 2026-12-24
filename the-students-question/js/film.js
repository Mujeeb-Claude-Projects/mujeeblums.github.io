/* The film: a picture, subtitles, choices. */
import { SHOTS } from './shots.js';
import './shots2.js';
import { NAMES } from './script.js';
import { S, save } from './state.js';
import { sfx, wind } from './sound.js';
const $ = q => document.querySelector(q), cv = $('#shot'), g = cv.getContext('2d'), film = $('#film'), log = $('#log'), choices = $('#choices');
let W = 0, H = 0, dpr = 1, cur = null, layers = null, old = null, fade = 1, running = false, last = 0, t0 = performance.now(), slow = 0;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

function size() { W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
const layer = fn => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d'); q.scale(dpr, dpr); fn(q); return c; };
function paint() { const s = SHOTS[cur]; layers = { still: layer(q => s.still(q, W, H, S)), over: s.over ? layer(q => s.over(q, W, H, S)) : null }; }
export function setShot(name) {
  if (!cv.width || cv.width !== Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))) size();
  if (name === cur && layers && name !== 'night') { start(); return; }
  if (layers && !calm) { old = document.createElement('canvas'); old.width = cv.width; old.height = cv.height; old.getContext('2d').drawImage(cv, 0, 0); fade = 0; } else { old = null; fade = 1; }
  cur = name; paint(); start(); wind(name === 'storm' ? .5 : 0);
}
function frame(now) {
  if (!running) return; requestAnimationFrame(frame);
  if (now - last < 31 + slow) return; const dt = Math.min(.1, (now - last) / 1000), b = performance.now(); last = now; const t = (now - t0) / 1000, s = SHOTS[cur];
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(layers.still, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (s.live) { g.save(); s.live(g, W, H, calm ? 0 : t, S); g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); if (layers.over) g.drawImage(layers.over, 0, 0);
  if (fade < 1 && old) { fade = Math.min(1, fade + dt / .6); g.globalAlpha = 1 - fade; g.drawImage(old, 0, 0); g.globalAlpha = 1; if (fade >= 1) old = null; }
  if (performance.now() - b > 14) slow = Math.min(40, slow + 4);
  if (calm && fade >= 1) running = false;
}
export function start() { if (!running && !document.hidden) { running = true; last = 0; requestAnimationFrame(frame); } }
export function stop() { running = false; }
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (!document.body.classList.contains('ondesk') && layers) start(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (cur && !document.body.classList.contains('ondesk')) { size(); paint(); start(); } else cv.width = 0; }, 160); });

/* ---------- subtitles ---------- */
let advance = null, lock = 0, lastWho = null;
export function clearFilm() { log.textContent = ''; choices.textContent = ''; film.classList.remove('wait'); advance = null; lastWho = null; film.hidden = false; document.body.classList.add('scr'); }
export function hideFilm() { film.hidden = true; document.body.classList.remove('scr'); stop(); advance = null; }
export function say(who, text, quick) {
  const p = document.createElement('p'), dir = who === '', cap = who === 'cap'; p.className = 'ln' + (dir ? ' dir' : '') + (cap ? ' cap' : '') + (who === 'YOU' ? ' you' : '') + (quick ? '' : ' new');
  if (!dir && !cap && who !== lastWho) { const b = document.createElement('b'); b.textContent = NAMES[who] || who; p.append(b); }
  p.append(text); lastWho = dir || cap ? null : who; [...log.children].forEach(c => c.classList.add('old')); log.append(p); while (log.children.length > 60) log.firstChild.remove(); log.scrollTop = 1e6;
}
export function wait(fn) { film.classList.add('wait'); advance = fn; }
function tap() { const now = performance.now(); if (!advance || now - lock < 170) return; lock = now; const f = advance; advance = null; film.classList.remove('wait'); f(); }
film.addEventListener('click', e => { if (!e.target.closest('button')) tap(); }); cv.addEventListener('click', tap);
addEventListener('keydown', e => { if (e.repeat || film.hidden || !document.querySelector('#over').hidden) return; if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') && advance && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); tap(); } });
export function choose(q, opts, pick, o = {}) {
  const prev = log.lastElementChild; if (q) say('', q); prev?.classList.remove('old'); choices.textContent = ''; choices.className = opts.length > 5 ? 'many' : ''; choices.scrollTop = 0;
  opts.forEach((op, i) => { const b = document.createElement('button'); if (op.n) { b.append(op.n); if (op.d) { const s = document.createElement('small'); s.textContent = op.d; s.style.cssText = 'display:block;font-size:14px;font-weight:400;color:#c3cccb'; b.append(s); } } else b.textContent = o.quote === false ? op.t : op.t; if (op.hot) b.className = 'hot'; b.onclick = () => { choices.textContent = ''; pick(i); }; choices.append(b); });
  requestAnimationFrame(() => { log.scrollTop = 1e6; });
}

/* ---------- a scene, resumable at every line ---------- */
const beat = who => { if (who === 'YOU') sfx('tick'); };
export function play(id, lines, done, tools) {
  clearFilm(); const mem = (S.sc[id] ||= { i: 0, picks: [] }), queue = [...lines]; let pos = 0, pk = 0, alive = true, shot = null;
  const target = mem.i, quietFrom = Math.max(0, target - 3);
  const next = () => {
    if (!alive) return;
    if (pos >= queue.length) { mem.done = 1; S.seen[id] = 1; delete S.sc[id]; save(); alive = false; done(); return; }
    const it = queue[pos], replay = pos < target; mem.i = pos;
    if (typeof it === 'function') { queue.splice(pos, 1, ...it(S)); return next(); }
    if (it.shot) { shot = it.shot; pos++; if (!replay || pos >= target - 0) setShot(shot); return next(); }
    if (it.ask !== undefined) {
      if (replay && mem.picks[pk] !== undefined) { const op = it.opts[mem.picks[pk++]]; if (pos >= quietFrom && !it.ex) say('YOU', op.t, 1); queue.splice(pos + 1, 0, ...(op.then || [])); pos++; return next(); }
      if (shot) setShot(shot); save();
      return choose(it.ask, it.opts, i => { const op = it.opts[i]; mem.picks[pk++] = i; if (op.set) op.set(S); if (!it.ex) say('YOU', op.t); else say('', it.said ? it.said(op) : op.n); beat('YOU'); queue.splice(pos + 1, 0, ...(op.then || [])); pos++; mem.i = pos; save(); wait(next); });
    }
    if (it.insert) { pos++; if (replay) return next(); save(); return tools.insert(it.insert, next); }
    if (it.c) { if (!replay || pos >= quietFrom) say('cap', it.c, replay); } else if (!replay || pos >= quietFrom) { say(it[0], it[1], replay); if (!replay) beat(it[0]); }
    pos++; if (replay) return next();
    save(); wait(next);
  };
  if (target > 0) { // find the shot in force
    next();
  } else next();
  return { stop() { alive = false; }, skip() { alive = false; delete S.sc[id]; S.seen[id] = 1; choices.textContent = ''; done(); }, canSkip: () => !!S.seen[id] };
}
