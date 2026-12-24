/* Part 3. T = W - D. The whole story turns on this one drag. */
import { h, svg, working, drag } from './dom.js';
import { B, L30, net, fmt, kN } from './model.js';
import { N } from './numbers.js';
import { sfx } from './sound.js';
export function slice(desk, c) {
  const st = c.st; st.w ??= 1; st.d ??= 1; st.step ??= 0;
  const host = h('div', { cls: 'sheet slicew' }), note = h('div', { cls: 'note' }), foot = h('div', { cls: 'note foot' });
  desk.append(h('div', { cls: 'tool two' }, host, note, foot));
  const VW = 388, VH = 500, y0 = 468, sc = 404 / (L30.W * 1.5), Y = k => y0 - k * sc, x0 = 22, bw = 132;
  const g = svg('svg', { viewBox: `0 0 ${VW} ${VH}`, preserveAspectRatio: 'xMidYMid meet', role: 'slider', tabindex: 0, 'aria-label': 'Wind force in the brace', 'aria-valuemin': 100, 'aria-valuemax': 150 }); host.append(g);
  const D0 = L30.D, W0 = L30.W; const F = { 'font-family': 'var(--draft)', fill: '#3b3999' };
  const defs = svg('defs', {}, svg('pattern', { id: 'hD', width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, svg('rect', { width: 9, height: 9, fill: '#c9cae6' }), svg('line', { x1: 0, y1: 0, x2: 0, y2: 9, stroke: '#8482c4', 'stroke-width': 2.4 })));
  const rD = svg('rect', { x: x0, width: bw, fill: 'url(#hD)', stroke: '#3b3999', 'stroke-width': 1.6 }), rT = svg('rect', { x: x0, width: bw, fill: '#c5452b' }), ghost = svg('rect', { x: x0 - 7, width: bw + 14, y: Y(W0), height: (W0 - D0) * sc, fill: 'none', stroke: '#2b3037', 'stroke-width': 1.3, 'stroke-dasharray': '6 4' });
  const lip = svg('g', {}, svg('rect', { x: x0 - 12, y: -17, width: bw + 24, height: 34, rx: 3, fill: '#20242c' }), svg('path', { d: `M${x0 + bw / 2 - 9} -3l9 -8l9 8M${x0 + bw / 2 - 9} 4l9 8l9 -8`, stroke: '#fff', 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  const tD1 = svg('text', { x: x0 + bw + 14, 'font-size': 15, 'font-weight': 600, ...F }), tD2 = svg('text', { x: x0 + bw + 14, 'font-size': 14, 'font-weight': 500, ...F }, 'dead load, pushing'), corner = svg('g', {}, svg('line', { x1: x0 - 14, x2: x0 + bw + 14, y1: Y(N.cW), y2: Y(N.cW), stroke: '#2b3037', 'stroke-width': 1 }), svg('text', { x: x0 + bw + 18, y: Y(N.cW) - 6, 'font-size': 14, 'font-weight': 600, ...F, fill: '#2b3037' }, `corner wind, ${N.cW}`));
  const pT = svg('text', { x: x0 + bw + 14, 'font-weight': 700, 'font-family': 'var(--draft)', fill: '#c5452b' }), pL = svg('text', { x: x0 + bw + 14, 'font-size': 15, 'font-weight': 600, 'font-family': 'var(--draft)', fill: '#a93319' });
  const base = svg('line', { x1: 8, x2: VW - 8, y1: y0, y2: y0, stroke: '#3b3999', 'stroke-width': 2 }), bolts = svg('g', { transform: `translate(${x0 + bw + 26} 418)` });
  const wTxt = svg('text', { x: x0 + bw / 2, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, 'font-family': 'var(--draft)', fill: '#fff' });
  g.append(defs, rD, rT, ghost, corner, base, tD1, tD2, pT, pL, bolts, lip, wTxt);
  let lastB = 0, lastStep = 0;
  function set(w) {
    st.w = w; const W = W0 * w, D = D0 * st.d, T = Math.max(0, W - D), rel = T / (W0 - D0);
    rD.setAttribute('y', Y(Math.min(W, D))); rD.setAttribute('height', Math.min(W, D) * sc); rT.setAttribute('y', Y(W)); rT.setAttribute('height', T * sc); lip.setAttribute('transform', `translate(0 ${Y(W) - 17})`); wTxt.setAttribute('y', Y(W) - 40);
    tD1.setAttribute('y', Y(D * .55)); tD1.textContent = `${fmt(D)} kips`; tD2.setAttribute('y', Y(D * .55) + 18);
    const fs = 21 + 15 * Math.min(2.2, rel - 1), my = Math.max(76, Y(D + T / 2) + fs * .3); pT.setAttribute('y', my); pT.setAttribute('font-size', fs); pT.textContent = `${fmt(T)} kips`; pL.setAttribute('y', my + 19); pL.textContent = 'left for the bolts';
    // bolts: the four that are there, and the ones that would be needed
    const need = Math.max(4, 2 * Math.ceil(T / B.boltAllow / 2 - 1e-9)); if (need !== lastB || !bolts.childNodes.length) { bolts.textContent = ''; for (let i = 0; i < need; i++) { const x = (i >> 1) * 27, y = (i % 2) * 27, real = i < 4; const a = []; for (let k = 0; k < 6; k++) a.push(`${(x + 10.5 * Math.cos(k * Math.PI / 3)).toFixed(1)},${(y + 10.5 * Math.sin(k * Math.PI / 3)).toFixed(1)}`); bolts.append(svg('polygon', { points: a.join(' '), fill: real ? '#3b3999' : 'none', stroke: real ? '#3b3999' : '#c5452b', 'stroke-width': 1.6, 'stroke-dasharray': real ? '0' : '3.500 2.500' })); } bolts.append(svg('text', { x: -10, y: -18, 'font-size': 14, 'font-weight': 600, ...F }, need > 4 ? `4 bolts there, ${need} needed` : '4 bolts, and enough')); if (need > lastB && lastB) sfx('bolt'); lastB = need; }
    g.setAttribute('aria-valuenow', Math.round(w * 100)); const q = Math.floor(w * 25); if (q !== lastStep) { if (w > 1.02) sfx('creak'); lastStep = q; } nums(w, rel);
  }
  const a = h('b', {}), b = h('b', {}), row = h('div', { cls: 'nums' }, h('span', {}, a, h('small', {}, 'wind')), h('span', { cls: 'red' }, b, h('small', {}, 'on the bolts')));
  const nums = (w, r) => { const p = Math.round((w - 1) * 100), q = Math.round((r - 1) * 100); a.textContent = (p >= 0 ? '+' : '−') + Math.abs(p) + '%'; b.textContent = (q >= 0 ? '+' : '−') + Math.abs(q) + '%'; b.style.fontSize = 27 + Math.min(26, Math.max(0, q) * .15) + 'px'; };
  let mode = 'w'; drag(g, (e, first) => {
    const r = g.getBoundingClientRect(), s = Math.min(r.width / VW, r.height / VH), y = (e.clientY - (r.top + (r.height - VH * s) / 2)) / s, k = (y0 - (y + 17)) / sc; if (first) mode = st.step >= 2 && y > Y(D0 * st.d) + 26 ? 'd' : 'w';
    if (mode === 'd') { st.d = Math.max(.8, Math.min(1.1, (y0 - y) / sc / D0)); if (Math.abs(st.d - 1) < .012) st.d = 1; set(st.w); return; }
    let w = Math.max(1, Math.min(1.5, k / W0)); if (Math.abs(w - Math.SQRT2) < .013) w = Math.SQRT2; if (Math.abs(w - 1) < .012) w = 1; set(w); if (st.step === 0 && w >= Math.SQRT2 - .001) { st.step = 1; st.w = Math.SQRT2; c.save(); draw(); }
  }, () => c.save());
  g.addEventListener('keydown', e => { const d = { ArrowUp: .02, ArrowRight: .02, ArrowDown: -.02, ArrowLeft: -.02 }[e.key]; if (!d) return; e.preventDefault(); let w = Math.max(1, Math.min(1.5, st.w + d)); if (Math.abs(w - Math.SQRT2) < .011) w = Math.SQRT2; set(w); if (st.step === 0 && w >= Math.SQRT2 - .001) { st.step = 1; c.save(); draw(); } });
  function draw() {
    note.textContent = foot.textContent = '';
    if (st.step === 0) {
      note.append(h('h2', {}, 'Floor 30. One brace, four bolts.'), h('p', {}, `Wind square on pulls the brace with ${N.W} kips. The weight of the building pushes back with ${N.D}. The bolts only have to hold what’s left over: ${N.T}. Nolan gave it four, and four is right.`), row);
      foot.append(h('p', { cls: 'pc' }, `Now turn the wind to the corner. Drag the black handle up to ${N.cW}.`)); c.hints(['Put a thumb on the black handle at the top of the bar and push it up, slowly.', 'The hatched part is the weight of the building. Watch what it does. Then watch the red.']);
    } else {
      note.append(row, h('p', { cls: 'pc arrive', html: `<em>The weight didn’t go up with the wind.</em>` }),
        h('p', {}, `Three quarters of the pull was being held down for nothing, by the building just standing there. That share is fixed. So all of the extra wind, every kip, goes to the bolts: ${N.T} becomes ${N.cT}.`),
        h('p', {}, `Four of them are good for ${N.allowGroup}. In the laboratory, four of them break at about ${N.breakGroup}.`),
        ...(st.step > 1 ? [h('p', {}, 'You can pull the dead load about too, if you like, by the hatching. Nobody has ever weighed a building.')] : []),
        working(`<p>T = W − D. At floor 30 dead load is ${(100 * L30.D / L30.W).toFixed(0)}% of the wind, so with d = ${(L30.D / L30.W).toFixed(4)} and the wind up by a factor w:</p><p>T ÷ T₀ = (w − d) ÷ (1 − d)</p><table><tr><th>wind</th><th>bolts</th><th>kips</th></tr>${[1, 1.1, 1.2, 1.3, 1.4, Math.SQRT2].map(w => `<tr><td>+${Math.round((w - 1) * 100)}%</td><td>+${Math.round((net(w) - 1) * 100)}%</td><td>${fmt(net(w) * L30.T)}</td></tr>`).join('')}</table><p>One percent on the wind is four percent on the bolts, because 1 ÷ (1 − 0.75) = 4.</p><p>1″ A325 in double shear: ${B.boltAllow} k allowed, wind increase included, and about ${B.boltBreak} k at failure. ${N.cT} ÷ ${B.boltAllow} = ${(N.cT / B.boltAllow).toFixed(1)}, so ${N.boltsCorner} bolts. With the column rule as well (count only 75% of D): ${N.cW} − ${Math.round(.75 * L30.D)} = ${N.colT} k, so ${N.boltsColumn}.</p><p>${N.cT} k = ${fmt(kN(N.cT))} kN.</p>`));
      foot.append(st.step === 1 ? h('button', { cls: 'act lead', onclick: () => { st.step = 2; c.save(); draw(); note.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, `${N.cT} on ${N.breakGroup}`) : h('button', { cls: 'act', onclick: () => c.done() }, 'Put the pencil down')); c.hints(st.step === 1 ? ['That’s the load on the bolts, and what breaks them. Tap it when you’ve taken it in.'] : ['Nothing more to find here. It’s all found.']);
      if (st.step > 1) foot.prepend(h('p', { cls: 'pc arrive', html: `No decimal point in the wrong place. No villain. ${N.up} percent on the wind is ${N.upT} on the bolts. There are four bolts. Square on, there should have been four. On the corner there should have been ${N.boltsCorner}, or by the column rule <em>${N.boltsColumn}</em>.` }));
    }
    set(st.w);
  }
  draw();
}
