/* The order of things: nine parts, each a list of scenes and instruments. */
import { S, T, save, load, reset, replace, cloud, letGo } from './state.js';
import * as film from './film.js';
import { SCENES, TALKS, EXHIBITS, LAST, POST } from './script.js';
import { papers } from './paper.js';
import { setSound, soundOn, sfx, wind } from './sound.js';
import { rng } from './model.js';
import { TOOLS, INSERTS } from './tools.js';
const $ = q => document.querySelector(q), desk = $('#desk'), over = $('#over');

/* ---------- a conversation, turned into a scene ---------- */
const mixed = (arr, seed) => { const r = rng(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const talkScore = id => { const t = S.talk[id]; return t ? t.x * 2 + t.e : 0; };       // three statements (2 each) and the exhibits
const talkGood = id => talkScore(id) >= (id === 'duarte' || id === 'voss' ? 6 : 7);
function talkLines(id) {
  const k = TALKS[id], out = [{ shot: k.shot }, { c: `${['Monday 17 July', 'Tuesday 18 July', 'Thursday 20 July'][S.told.length]}. ${k.at}.` }, ...k.open(S)];
  k.rounds.forEach((r, n) => {
    out.push(...r.ask);
    out.push({ ask: n === 0 ? 'Say it plainly.' : n === 1 ? 'Say what you don’t know, too.' : 'Say what you want.', opts: mixed(r.opts, S.seed + n * 7 + id.length).map(o => ({ t: o.t, set: s => { const q = (s.talk[id] ||= { x: 0, e: 0, log: [] }); if (n === 0) { q.x = 0; q.e = 0; q.log = []; } if (o.k === 'x') q.x++; q.log.push(o.k); }, then: o.re })) });
    if (r.ex) {
      const shown = ['splice', 'gumbel', 'chain', 'holm', 'damper', 'plate', 'code', 'bolts'].filter(e => r.ex.good[e] || r.ex.ok[e] || r.ex.bad[e]);
      out.push({ ex: 1, ask: 'Put one sheet of paper on the desk.', said: o => `You put down ${o.p}.`,
        opts: mixed(shown, S.seed + n * 13 + 5).map(e => ({ n: EXHIBITS[e].n, d: EXHIBITS[e].d, p: EXHIBITS[e].p, set: s => { if (r.ex.good[e]) s.talk[id].e++; if (r.ex.set && r.ex.set[e]) r.ex.set[e](s); }, then: r.ex.good[e] || r.ex.ok[e] || r.ex.bad[e] })) });
    }
  });
  if (k.policy) out.push(...k.policy.ask, { ask: 'It’s your answer they’ll use.', opts: k.policy.opts.map(o => ({ t: o.t, set: s => { s.policy = o.v; if (o.v === 'open') s.public = 1; }, then: o.re })) });
  out.push(s => k.close(s, talkGood(id) ? 1 : 0));
  return out;
}
/** What the three conversations bought, in weeks and crews. */
export function settle() {
  const g = { voss: talkGood('voss'), haldane: talkGood('haldane'), duarte: talkGood('duarte') };
  S.slip = (g.haldane ? 0 : 1) + (g.duarte ? 0 : 1); S.slip = Math.min(2, S.slip);
  S.start = ['7 August', '14 August', '21 August'][S.slip]; S.crew3 = g.haldane ? 1 : 0; S.ahead = g.voss ? 1 : 0;
}

/* ---------- parts ---------- */
const scene = (id, lines) => ({ kind: 'scene', id, lines: lines || (() => SCENES[id]) });
const tool = id => ({ kind: 'tool', id });
const who = { kind: 'fn', id: 'who', run(done) {
  if (S.next) return play('talk-' + S.next, talkLines(S.next), () => { S.told.push(S.next); S.next = null; save(); S.told.length < 3 ? this.run(done) : (settle(), save(), done()); });
  film.clearFilm(); film.setShot(S.told.length ? 'officeDay' : 'officeDay'); const left = Object.keys(TALKS).filter(k => !S.told.includes(k));
  film.say('cap', S.told.length ? 'Who’s next?' : 'Monday 17 July, 7.50 am. Three people have to be told, and somebody has to be first.');
  film.choose('', left.map(k => ({ n: TALKS[k].name, d: TALKS[k].role })), i => { S.next = left[i]; save(); this.run(done); });
} };
export const CHAPTERS = [
  { t: 'The question', d: '29 June 1978', steps: [scene('call'), tool('model'), scene('footnote')] },
  { t: 'Same as Meridian', d: '3 July', steps: [scene('files'), tool('files'), scene('abbott')] },
  { t: 'What’s left over', d: '3 July', steps: [tool('slice'), scene('afterSlice')] },
  { t: 'Forty points', d: '12 July', steps: [scene('holm'), tool('breaker'), scene('kwan'), tool('gumbel'), scene('three')] },
  { t: 'Who’s told', d: '17 July', steps: [who, scene('due')] },
  { t: 'Two hundred joints', d: 'August', steps: [scene('castellan'), tool('nights')] },
  { t: 'Corinne', d: '5 September', steps: [scene('corinne'), tool('trigger'), tool('storm')] },
  { t: 'After', d: 'October', steps: [scene('last', () => LAST), tool('account'), scene('post', () => POST), tool('letter')] },
  { t: 'What really happened', d: 'New York, 1978', steps: [tool('truth')] }
];

/* ---------- running them ---------- */
let current = null, cleanup = null, run = 0;
const play = (id, lines, done) => { const me = run; current = film.play(id, lines, () => { current = null; if (me === run) done(); }, { insert }); $('#bSkip').hidden = !current?.canSkip(); };
function insert(id, next) { over.hidden = false; over.className = 'in'; over.textContent = ''; const el = INSERTS[id](); over.append(el); sfx('paper'); const close = () => { over.hidden = true; over.onclick = null; next(); }; setTimeout(() => { over.onclick = close; }, 350); }
export function toFilm() { desk.hidden = true; desk.textContent = ''; document.body.classList.remove('ondesk'); $('#bHint').hidden = true; }
export function toDesk() { film.hideFilm(); desk.hidden = false; desk.className = 'in'; desk.textContent = ''; desk.scrollTop = 0; document.body.classList.add('ondesk'); $('#bSkip').hidden = true; $('#bHint').hidden = true; sfx('paper'); }
function where() { $('#where').textContent = CHAPTERS[S.ch] ? CHAPTERS[S.ch].t : ''; }
export function go(ch, st, replay) { // replay: opened from the list, so the snapshot it came from stands
  atTitle = false; run++; current?.stop?.(); current = null; cleanup?.(); cleanup = null; wind(0);
  if (ch >= CHAPTERS.length) { ch = CHAPTERS.length - 1; st = 0; }
  S.ch = ch; S.st = st; S.max = Math.max(S.max || 0, ch);
  if (st === 0 && !(replay && S.snaps[ch])) { const c = JSON.parse(JSON.stringify(S)); delete c.snaps; c.sc = {}; S.snaps[ch] = c; }
  save(); where();
  const me = run, begin = () => { if (me === run) runStep(ch, st); };
  if (st === 0 && !S.t['card' + ch] && ch > 0) { S.t['card' + ch] = 1; card(ch, begin); } else begin();
}
function runStep(ch, st) {
  const step = CHAPTERS[ch].steps[st], me = run; const done = () => { if (me !== run) return; st + 1 < CHAPTERS[ch].steps.length ? go(ch, st + 1) : go(ch + 1, 0); };
  if (step.kind === 'tool') { toDesk(); cleanup = TOOLS[step.id](desk, { S, st: T(step.id), save, done, hints, film, play: (id, lines, fn) => { toFilm(); play(id, lines, () => fn()); }, toDesk, toFilm, go, again: i => { jump(i); S.seed = 1 + Math.floor(Math.random() * 1e9); for (const k in S.snaps) if (+k === i) S.snaps[k].seed = S.seed; save(); } }) || null; }
  else if (step.kind === 'fn') { toFilm(); step.run(done); }
  else { toFilm(); play(step.id, step.lines(S), done); }
}
function card(ch, next) { // the title of a part, over the picture
  toFilm(); film.clearFilm(); film.setShot(['office', 'files', 'officeDay', 'tunnel', 'officeDay', 'night', 'storm', 'after', 'after'][ch]); const l = $('#log'), h = document.createElement('h2'); h.className = 'chap'; h.textContent = CHAPTERS[ch].t; l.append(h); film.say('cap', CHAPTERS[ch].d); film.wait(next);
}

/* ---------- hints: a short ladder, one rung at a time ---------- */
let ladder = null;
export function hints(list) { ladder = { list, n: 0, key: list.join('|') }; $('#bHint').hidden = !list.length; }
$('#bHint').onclick = () => {
  if (!ladder) return; over.hidden = false; over.className = 'in'; over.textContent = '';
  const d = document.createElement('div'); d.className = 'hintslip'; const draw = () => { d.innerHTML = ladder.list.slice(0, ladder.n + 1).map(x => `<p>${x}</p>`).join('') + `<div class="r">${ladder.n + 1 < ladder.list.length ? '<button class="act lite" data-m>A bit more</button>' : ''}<button class="act" data-c>Thanks</button></div>`; d.querySelector('[data-c]').onclick = () => { over.hidden = true; if (ladder.n + 1 < ladder.list.length) ladder.n++; }; const m = d.querySelector('[data-m]'); if (m) m.onclick = () => { ladder.n++; draw(); }; }; draw(); over.append(d); over.onclick = e => { if (e.target === over) over.hidden = true; };
};

/* ---------- the index: a drawing list ---------- */
$('#bIndex').onclick = () => {
  over.hidden = false; over.className = 'in'; over.textContent = ''; const d = document.createElement('div'); d.className = 'index';
  d.innerHTML = `<h2>The student’s question</h2><table>${CHAPTERS.map((c, i) => `<tr class="${i === S.ch ? 'now' : ''}${i > S.max ? ' off' : ''}"><td><button data-i="${i}" ${i > S.max ? 'disabled' : ''}>${i > S.max ? '—' : c.t}</button></td><td>${i > S.max ? '' : c.d}</td></tr>`).join('')}</table><p>Your place is kept at every step. Any part opens as things stood when you last reached it. Play on from there and what follows is written again.</p><div class="r"><button class="act" data-c>Carry on</button><button class="act lite" data-n>Start again</button></div>`;
  d.querySelector('[data-c]').onclick = () => { over.hidden = true; };
  const nb = d.querySelector('[data-n]'); nb.onclick = () => { if (nb.dataset.sure) { over.hidden = true; letGo(); reset(); save(); title(); } else { nb.dataset.sure = 1; nb.textContent = 'Really? Tap again'; } };
  d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => jump(+b.dataset.i)); over.append(d); over.onclick = e => { if (e.target === over) over.hidden = true; };
};
export function jump(i, st = 0) { over.hidden = true; const snap = S.snaps[i], snaps = S.snaps, max = S.max, seen = S.seen; if (snap) { replace(JSON.parse(JSON.stringify(snap))); S.snaps = snaps; S.max = max; S.seen = seen; } S.t['card' + i] = 1; go(i, st, true); }
$('#bSkip').onclick = () => { $('#bSkip').hidden = true; current?.skip?.(); };
$('#bSound').onclick = e => { const v = !soundOn(); setSound(v); e.currentTarget.setAttribute('aria-pressed', v); try { localStorage.setItem('students-question.sound', v ? '1' : ''); } catch (x) { /* fine */ } if (v) sfx('ring', .05); };

/* ---------- opening ---------- */
let atTitle = false, elsewhere = null;       // elsewhere: a copy from another device that has got further
function title() {
  atTitle = true; run++; current?.stop?.(); cleanup?.(); cleanup = null; toFilm(); film.clearFilm(); film.setShot('office'); $('#where').textContent = '';
  const l = $('#log'), going = S.ch > 0 || S.st > 0 || Object.keys(S.sc).length; l.innerHTML = `<h1 class="title">The student’s question</h1><p class="sub">Calder Point, summer 1978. A year ago you opened the finest tower in the city. There’s somebody on line two.</p><p class="sub" style="color:#98a19f;margin-top:8px;font-size:14.500px">About forty minutes. It keeps your place, and the arithmetic is real.</p>`;
  const more = elsewhere, opts = more ? [{ t: `Go on from your other device: ${CHAPTERS[more.ch].t}`, hot: 1 }, { t: `Stay with this one: ${CHAPTERS[S.ch].t}` }] : going ? [{ t: `Go on: ${CHAPTERS[S.ch].t}`, hot: 1 }, { t: 'Start again' }] : [{ t: 'Answer the phone', hot: 1 }];
  film.choose('', opts, i => { if (soundOn()) sfx('hang'); if (more) { elsewhere = null; if (i === 0) { replace(more); save(); } else letGo(); } else if (going && i === 1) { letGo(); reset(); save(); } go(S.ch, S.st); });
}
papers(); load(); title(); // the painted lettering needs its fonts before the brush does
Promise.all(['26px "Architects Daughter"', '600 20px "Libre Franklin"', '600 13px Drafting'].map(f => document.fonts?.load(f))).catch(() => {}).then(() => { if (!document.body.classList.contains('ondesk')) dispatchEvent(new Event('resize')); });
try { if (localStorage.getItem('students-question.sound')) { const f = () => { setSound(true); $('#bSound').setAttribute('aria-pressed', 'true'); removeEventListener('pointerdown', f); }; addEventListener('pointerdown', f); } } catch (e) { /* fine */ }
cloud(o => { if (!atTitle || !CHAPTERS[o.ch]) return; if (S.ch === 0 && S.st === 0) { replace(o); save(); } else elsewhere = o; title(); });
addEventListener('pagehide', save);
window.__test = { S, go, jump, save, CHAPTERS, settle, set: o => { Object.assign(S, o); save(); }, tap: () => $('#film').click() };
