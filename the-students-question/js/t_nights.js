/* Part 6. Two hundred joints: which ones first? The weakest joint left is what the building's worth. */
import { h, svg, working } from './dom.js';
import * as M from './model.js';
import { N } from './numbers.js';
import { SCENES } from './script.js';
import { sfx } from './sound.js';
const { fmt, LEVELS, levelName } = M, BY = Object.fromEntries(LEVELS.map(l => [l.id, l]));
export const yrs = u => { const T = M.returnPeriod(u); return T > 950 ? '1,000+' : fmt(T); };
export const inN = p => fmt(1 / p);
const WE = { '3-30': 'the exchange desk', '3-26': 'the computers', '2-26': 'the computers', '2-20': 'cheque clearing' };
const DATES = [['7', 'August'], ['14', 'August'], ['21', 'August'], ['28', 'August']];
export const weeksLeft = S => 4 - (S.slip || 0);
export function nights(desk, c) {
  const { S, st } = c; if (st.week === undefined) { if (S.slip === undefined) { S.slip = 0; S.start = '7 August'; S.crew3 = 0; S.ahead = 0; } Object.assign(st, { week: 0, done: [], pick: [], gen: S.gen ? 1 : 0, hist: [], dbl: 0, owe: 0 }); }
  const total = weeksLeft(S); let alive = true;
  const weOnly = id => WE[id] && !(id === '3-30' && S.crew3);
  const caps = () => ({ wk: 2 + (S.crew3 ? 1 : 0) + (st.week === 0 && S.ahead ? 1 : 0) + (st.dbl ? 1 : 0) - (st.owe ? 1 : 0), we: 1 });
  const place = pick => { const cap = caps(); let wk = [], we = []; if (pick.includes('gen')) we.push('gen'); pick.filter(i => i !== 'gen').forEach(i => { if (weOnly(i)) we.push(i); }); pick.filter(i => i !== 'gen' && !weOnly(i)).forEach(i => { wk.length < cap.wk ? wk.push(i) : we.push(i); }); return { wk, we, ok: wk.length <= cap.wk && we.length <= cap.we, cap }; };
  const sheet = h('div', { cls: 'sheet' }), note = h('div', { cls: 'note lead' }), foot = h('div', { cls: 'note foot' }); desk.append(h('div', { cls: 'tool two' }, note, sheet, foot));
  const date = i => DATES[i + (S.slip || 0)];
  const state = (done, gen) => { const s = new Set(done), a = M.weakest(s, false), b = M.weakest(s, true); return { a, b, p: M.yearlyRisk(s, gen) }; };
  let msg = '';
  function draw() {
    const now = state(st.done, st.gen), pl = place(st.pick), nx = state([...st.done, ...st.pick.filter(i => i !== 'gen')], st.gen || st.pick.includes('gen')), cap = pl.cap;
    note.textContent = foot.textContent = sheet.textContent = '';
    note.append(h('h2', {}, `Week of ${date(st.week).join(' ')}`), h('div', { cls: 'nums' }, h('span', { cls: 'red' }, h('b', {}, `1 in ${yrs(now.a.u)}`), h('small', {}, 'damper dead')), h('span', {}, h('b', {}, `1 in ${yrs(now.b.u)}`), h('small', {}, 'running')), h('span', {}, h('b', {}, `1 in ${inN(now.p)}`), h('small', {}, 'all told'))),
      h('p', { cls: 'long' }, 'Eight joints to a level, twenty-five levels. A level counts only when all eight are done, and the building’s only as good as the worst one left. “All told” allows for the mains failing in half of the storms that matter.'),
      h('div', { cls: 'long' }, climb(nx)));
    // the schedule
    const box = h('div', { cls: 'sched' }); sheet.append(box);
    if (!st.gen) { const on = st.pick.includes('gen'); box.append(h('div', { cls: 'tierh' }, 'Roof'), h('button', { cls: 'lrow roof' + (on ? ' picked' : ''), 'aria-pressed': on, onclick: () => pick('gen') }, h('span', {}, '52'), h('span', {}, 'Two generators, so that the damper outlives the mains', h('span', { cls: 'we' }, 'Weekend only, for the crane')), h('span', { cls: 'yr' }, 'mains only'))); }
    for (let t = 5; t >= 1; t--) { box.append(h('div', { cls: 'tierh' }, `Floors ${10 + 8 * t} to ${2 + 8 * t}`)); LEVELS.filter(l => l.tier === t).forEach(l => {
      const u = M.breakSpeed(l, false), dn = st.done.includes(l.id), pk = st.pick.includes(l.id), lim = u >= M.frameSpeed(false), low = u < 76.5; const b = h('button', { cls: 'lrow' + (dn ? ' done' : '') + (pk ? ' picked' : '') + (low && !dn ? ' low' : ''), disabled: dn, 'aria-pressed': pk }, h('span', {}, levelName(l)), h('span', {}, h('div', { cls: 'bar' }, h('i', { style: `width:${Math.max(4, Math.min(100, (u - 62) / (90 - 62) * 100))}%` })), weOnly(l.id) && !dn ? h('span', { cls: 'we' }, 'Weekend only, for ' + WE[l.id]) : null), h('span', { cls: 'yr' }, dn ? 'plated' : lim ? 'no hurry' : '1 in ' + yrs(u))); b.onclick = () => pick(l.id); box.append(b); }); }
    // the week
    const slots = h('div', { cls: 'slots' }), slot = (i, lab) => { const id = i, g = id === 'gen'; return h('button', { cls: 'slot' + (id ? ' full' : ''), onclick: () => { if (id) pick(id); } }, h('small', {}, lab), id ? (g ? 'Generators' : levelName(BY[id])) : '—', id ? h('span', { cls: 'x' }, '×') : null); };
    for (let i = 0; i < Math.max(cap.wk, pl.wk.length); i++) slots.append(slot(pl.wk[i], 'Weeknights')); slots.append(slot(pl.we[0], 'Weekend'));
    const full = pl.wk.length >= cap.wk && pl.we.length >= cap.we; foot.append(h('p', { cls: 'pc', html: msg || (st.pick.length ? `After this week: <em>1 in ${yrs(nx.a.u)}</em> dead, 1 in ${yrs(nx.b.u)} running, 1 in ${inN(nx.p)} all told.` : 'Tap the floors you want done this week.') }), slots);
    const dbl = h('button', { cls: 'act ' + (st.dbl ? 'on' : 'lite'), 'aria-pressed': !!st.dbl, onclick: () => { if (st.dbl) { st.dbl = 0; while (!place(st.pick).ok) st.pick.pop(); msg = ''; } else if (st.owe) msg = 'They worked a double last week. Ray says no.'; else { st.dbl = 1; msg = 'A double: one more floor this week, and one fewer the next.'; } c.save(); draw(); } }, st.dbl ? 'Double: on' : 'Work a double');
    foot.append(h('div', { cls: 'runrow' }, dbl, h('button', { cls: 'act', disabled: !st.pick.length || !pl.ok, onclick: run }, full ? 'Start the week' : st.pick.length ? 'Start, slots to spare' : 'Start the week')));
    c.hints(['Look at the red bars. The lowest number on the sheet is what the building’s worth until you deal with it.', S.gen ? 'The weekend slot’s the scarce one. Spend it on a floor that can only be done then.' : 'The weekend slot’s the scarce one. Try the generators in it (top of the sheet) and watch “all told”, then try a floor.', S.gen ? 'Weekends: 30 or 26 foot, then 20. Weeknights: 32, 28, 12, 18 foot, 24, in that order.' : 'Generators first, this weekend: they halve the risk in one go. Then 30, 26 foot and 20 at weekends; 32, 28, 12, 18 foot, 24 on weeknights.']);
  }
  function pick(id) { msg = ''; if (st.pick.includes(id)) st.pick = st.pick.filter(x => x !== id); else { const t = place([...st.pick, id]); if (!t.ok) { const g = id === 'gen'; if (g) st.pick = st.pick.filter(x => !place(st.pick).we.includes(x)).concat('gen'); else { msg = weOnly(id) ? 'There’s one weekend in the week, and it’s taken.' : 'Ray hasn’t the hands for another. Take something off first.'; sfx('tick'); return draw(); } } else st.pick.push(id); } sfx('pencil'); c.save(); draw(); }
  function climb(nx) { // what has been bought so far, week by week
    const g = svg('svg', { cls: 'climb', viewBox: '0 0 360 118', role: 'img', 'aria-label': 'Years between breaking winds, by week' }), lx = i => 40 + i * 300 / (total), ly = T => 100 - (Math.log(T) - Math.log(12)) / (Math.log(1300) - Math.log(12)) * 90; [16, 50, 100, 200, 1000].forEach(t => g.append(svg('line', { x1: 40, x2: 350, y1: ly(t), y2: ly(t), stroke: '#a9bf9f', 'stroke-width': .9 }), svg('text', { x: 34, y: ly(t) + 4.5, 'text-anchor': 'end', 'font-size': 13, 'font-family': 'var(--sans)', fill: '#59635e' }, fmt(t))));
    const H = [...st.hist, { a: M.returnPeriod(state(st.done, st.gen).a.u), p: state(st.done, st.gen).p }]; const line = (f, col, w) => { let d = ''; H.forEach((q, i) => { const y = ly(Math.min(1300, f(q))); d += i ? `V${y}` : `M${lx(0)} ${y}`; d += `H${lx(i + (i < H.length - 1 ? 1 : 0))}`; }); g.append(svg('path', { d, fill: 'none', stroke: col, 'stroke-width': w })); }; line(q => q.a, '#c5452b', 2.4); line(q => 1 / q.p, '#2b3037', 2.4);
    const x = lx(H.length - 1), x2 = lx(H.length); g.append(svg('circle', { cx: x2, cy: ly(Math.min(1300, M.returnPeriod(nx.a.u))), r: 4.5, fill: 'none', stroke: '#c5452b', 'stroke-width': 2 }), svg('circle', { cx: x2, cy: ly(Math.min(1300, 1 / nx.p)), r: 4.5, fill: 'none', stroke: '#2b3037', 'stroke-width': 2 }), svg('text', { x: 40, y: 115, 'font-size': 13, 'font-family': 'var(--sans)', fill: '#a93319' }, 'damper dead'), svg('text', { x: 132, y: 115, 'font-size': 13, 'font-family': 'var(--sans)', fill: '#2b3037' }, 'all told; rings: after this week')); void x; return g;
  }
  function run() {
    const s0 = state(st.done, st.gen); st.hist.push({ a: M.returnPeriod(s0.a.u), b: M.returnPeriod(s0.b.u), p: s0.p, n: st.done.length }); S.lastWeek = st.pick.filter(i => i !== 'gen'); st.done.push(...S.lastWeek); if (st.pick.includes('gen')) { st.gen = 1; S.gen = 1; } st.pick = []; st.owe = st.dbl; st.dbl = 0; st.week++; S.left = N.joints - 8 * st.done.length; c.save(); sfx('weld');
    const seq = { 4: ['week1', 'week2', 'ferrante', 'week4'], 3: ['week1', 'week2', 'ferrante'], 2: ['week1', 'ferrante'] }[total], id = seq[st.week - 1], s1 = state(st.done, st.gen);
    st.between = id; c.save(); between(id, s1);
  }
  function between(id, s1) {
    const rep = [{ shot: 'night' }, { c: `End of week ${['one', 'two', 'three', 'four'][st.week - 1]}. ${N.joints - S.left} joints plated, ${S.left} to go.` }, ['', `One in ${yrs(s1.a.u)} with the damper dead. One in ${inN(s1.p)}, all told.`]];
    c.play('between-' + st.week, [...rep, ...SCENES[id]], () => { st.between = null; if (!alive) return; if (st.week >= total) { const u = state(st.done, st.gen); S.uOff = Math.round(u.a.u); S.uOn = Math.round(u.b.u); c.save(); c.done(); } else { c.save(); c.toDesk(); desk.append(h('div', { cls: 'tool two' }, note, sheet, foot)); draw(); } });
  }
  if (st.week >= total && !st.between) { st.week = total; setTimeout(() => c.done(), 0); return; } // finished before a reload
  if (st.between) between(st.between, state(st.done, st.gen)); else draw(); return () => { alive = false; };
}
void working;
