/* Part 2. The file room: eighteen documents, seven claims. */
import { h } from './dom.js';
import { DOC, CLAIMS } from './docs.js';
import { sfx } from './sound.js';
const ORDER = ['hall', 'minutes', 'insp', 'tessier', 'prize', 'calc', 'code', 'accept', 'spec', 'coffee', 'route', 'bids', 'holm73', 's417', 'telex', 'damper', 'shop', 'invoice'];   // nobody refiled them properly
export function docEl(id, proved) { const d = DOC[id], e = h('article', { cls: 'doc ' + d.kind + (proved ? ' proved' : ''), html: d.html }); if (proved) e.querySelectorAll(`mark[data-c="${proved}"]`).forEach(m => m.classList.add('on')); return e; }
export function files(desk, c) {
  const st = c.st; st.got ??= {}; st.read ??= {}; st.now ??= 1; const over = document.querySelector('#over');
  const pad = h('div', { cls: 'note chain' }), dr = h('div', { cls: 'left' }), drawer = h('div', { cls: 'drawer' }), foot = h('div', { cls: 'note foot' });
  desk.append(h('div', { cls: 'tool two flip filesT' }, pad, dr, foot)); dr.append(drawer);
  const open = () => CLAIMS.filter(k => !st.got[k.n]);
  function hint() { const k = CLAIMS[st.now - 1]; if (st.got[st.now]) return c.hints([]); c.hints(H[st.now]); void k; }
  const H = { 1: ['What did we ask for, before anybody changed anything? Look for the earliest thing with our name on it that uses words.', 'Specification 5A, clause 14.'], 2: ['Money and time, in one place, from the people who’d do the work.', 'Tessier’s own letter, August 1974.'], 3: ['An approval is a letter. It would be on our paper, and all we’d have is the carbon.', 'A&V to Tessier, 23 September.'], 4: ['Somebody did a sum, with a W and a D in it.', 'Calculation 212.'], 5: ['It was settled quickly, in capital letters.', 'The telex.'], 6: ['When you’re away, paper waits for you. Where does it wait?', 'The routing slip. Look at the last line.'], 7: ['This line says nobody. See if that’s true. Somebody whose job is wind.', 'Dr. Holm, 1973. Read the margin.'] };
  function draw() {
    pad.textContent = foot.textContent = ''; pad.append(h('h2', {}, 'How did a weld become a bolt?'), h('p', { cls: 'sm' }, 'Seven lines. Prove each one from the file, in any order.'));
    const ol = h('ol'); CLAIMS.forEach(k => { const g = st.got[k.n], li = h('li', { cls: (k.n === st.now && !g ? 'now' : '') + (g ? ' got' : ''), onclick: () => { if (g) return show(g, k.n); st.now = k.n; c.save(); draw(); if (innerWidth < 820) drawer.scrollIntoView({ behavior: 'smooth' }); } }, h('span', {}, String(k.n)), h('span', {}, g && k.struck ? h('s', {}, k.t) : k.t, g && k.struck ? h('span', { cls: 're' }, k.struck) : null, g ? h('div', {}, h('span', { cls: 'src' }, DOC[g].tab + ', ' + DOC[g].date)) : null)); ol.append(li); }); pad.append(ol);
    drawer.textContent = ''; ORDER.map(i => DOC[i]).forEach(d => { const used = Object.values(st.got).includes(d.id); drawer.append(h('button', { cls: 'fold' + (st.read[d.id] ? ' read' : '') + (used ? ' used' : ''), onclick: () => show(d.id) }, h('b', {}, d.tab), h('small', {}, d.date), h('small', {}, d.from))); });
    const left = open().length; if (!left) foot.append(h('p', { cls: 'pc' }, 'Six people, seven sheets of paper, and every one of them did their job. The last sheet’s addressed to you.'), h('button', { cls: 'act', onclick: () => c.done() }, 'Take it upstairs')); hint();
  }
  function show(id, seen) {
    st.read[id] = 1; c.save(); over.hidden = false; over.className = 'in'; over.textContent = ''; over.onclick = null; sfx('paper'); over.scrollTop = 0;
    const el = docEl(id, seen), close = () => { over.hidden = true; draw(); }, bar = h('div', { cls: 'pinbar' }), n = h('div', { cls: 'note' }); bar.append(n);
    over.append(h('button', { cls: 'closeX', onclick: close }, 'Back in the drawer'), el); if (!open().length || seen) return; over.append(bar);
    let msg = null, good = false;
    const paint = () => {
      n.textContent = ''; const k = CLAIMS[st.now - 1]; if (msg) n.append(h('p', { cls: 'say' + (good ? ' ok' : '') }, msg));
      if (good) { n.append(h('button', { cls: 'act', onclick: close }, open().length ? 'Next' : 'That’s all of them')); return; }
      const mv = d => { const o = open(), i = o.findIndex(x => x.n === st.now); st.now = o[(i + d + o.length) % o.length].n; msg = null; c.save(); paint(); };
      n.append(h('div', { cls: 'q' }, h('button', { onclick: () => mv(-1), 'aria-label': 'Previous line' }, '‹'), h('p', {}, `${k.n}. ${k.t}`), h('button', { onclick: () => mv(1), 'aria-label': 'Next line' }, '›')), h('button', { cls: 'act', style: 'width:100%;margin-top:6px', onclick: pin }, 'This proves it')); hint();
    };
    const pin = () => {
      const k = CLAIMS[st.now - 1];
      if (k.ok.includes(id)) { st.got[k.n] = id; st.pins = (st.pins || 0) + 1; good = true; sfx('stamp'); el.classList.add('proved'); el.querySelectorAll(`mark[data-c="${k.n}"]`).forEach(m => m.classList.add('on'));
        msg = k.n === 7 ? 'That’s your handwriting. You don’t remember writing it. It took you, by the look of it, about four seconds.' : k.win; const o = open(); if (o.length) st.now = o[0].n; c.save(); paint(); (el.querySelector('mark.on') || el).scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      else { st.miss = (st.miss || 0) + 1; msg = k.no[id] || DOC[id].says; good = false; sfx('tick'); c.save(); paint(); }
    };
    if (!CLAIMS[st.now - 1] || st.got[st.now]) st.now = open()[0].n; paint();
  }
  draw();
}
