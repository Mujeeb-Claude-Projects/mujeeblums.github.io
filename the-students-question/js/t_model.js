/* Part 1. Swing the wind. */
import { h, svg, working, drag } from './dom.js';
import { B, BRACES, L30, braceForces, amplification, fmt, kN, shearAbove, z } from './model.js';
import { N } from './numbers.js';
import { Frame3D } from './tower3d.js';
import { sfx } from './sound.js';
const V = L30.W * 4 * B.cos, sg = v => (Math.abs(v) < .5 ? '0' : (v > 0 ? '+' : '−') + fmt(Math.abs(v)));
const col = (f, max) => Math.abs(f) < max * .02 ? '#b9b8dc' : f > 0 ? '#c5452b' : '#3b3999';

/** A little plan of the tower with its eight braces, coloured by force. */
export function planSVG(forces, max, o = {}) {
  const s = 60, g = svg('svg', { viewBox: '-112 -100 224 200', role: 'img', 'aria-label': o.label || 'Plan of the eight braces' });
  g.append(svg('rect', { x: -s, y: -s, width: 2 * s, height: 2 * s, fill: 'rgba(255,255,255,.4)', stroke: '#6d7f69', 'stroke-width': 1 }));
  BRACES.forEach((b, i) => { const f = forces[i], m = Math.abs(f) / max; g.append(svg('line', { x1: b.from[0] * s, y1: -b.from[1] * s, x2: b.to[0] * s, y2: -b.to[1] * s, stroke: col(f, max), 'stroke-width': 2 + 9 * m })); const mx = (b.from[0] + b.to[0]) / 2 * s, my = -(b.from[1] + b.to[1]) / 2 * s, side = b.from[0]; g.append(svg('text', { x: side ? side * (s + 9) : mx, y: side ? my + 6 : my - b.from[1] * 19 + 6, 'text-anchor': side ? (side > 0 ? 'start' : 'end') : 'middle', 'font-size': 17.5, 'font-family': 'var(--draft)', 'font-weight': 600, fill: Math.abs(f) < max * .02 ? '#7f7fae' : col(f, max) }, o.text ? o.text(f) : sg(f))); });
  for (const [x, y] of [[-s, 0], [s, 0], [0, -s], [0, s]]) g.append(svg('rect', { x: x - 5, y: y - 5, width: 10, height: 10, fill: '#2b3037' }));
  if (o.from !== undefined) { const a = o.from * Math.PI / 180, l = o.len || 30, x0 = o.from % 90 ? 122 : 108, x = x0 * Math.cos(a), y = -Math.min(x0, 98 * (o.from % 90 ? 1.25 : 1)) * Math.sin(a), ux = -Math.cos(a), uy = Math.sin(a); g.append(svg('path', { d: `M${x} ${y}l${ux * l} ${uy * l}`, stroke: '#2b3037', 'stroke-width': 4 }), svg('path', { d: `M${x + ux * (l + 9)} ${y + uy * (l + 9)}l${-ux * 12 - uy * 7} ${-uy * 12 + ux * 7}l${uy * 14} ${-ux * 14}z`, fill: '#2b3037' })); }
  return g;
}

export function model(desk, c) {
  const st = c.st; st.a ??= 90 - 0; st.step ??= 0; st.trace ??= {};
  const sheet = h('div', { cls: 'sheet modelsheet' }), box = h('div', { cls: 'model3' }), note = h('div', { cls: 'note lead' }), foot = h('div', { cls: 'note foot' });
  const wrap = h('div', { cls: 'tool two' }, note, sheet, foot); desk.append(wrap); sheet.append(h('div', { style: 'position:relative;min-width:0' }, box));
  const f3 = new Frame3D(box, { yaw: .3 }); const labs = BRACES.map(() => { const e = h('span', { cls: 'brl' }); box.append(e); return e; }); box.style.position = 'relative';
  f3.after = () => { // number the braces that face us; on a narrow sheet only the outer two, moved clear of the frame
    const p = labs.map((_, i) => f3.place(2, i)), vis = p.map((q, i) => i).filter(i => p[i].front).sort((a, b) => p[a].x - p[b].x), wide = f3.w > 470;
    labs.forEach((e, i) => { const k = vis.indexOf(i), end = k === 0 ? -1 : k === vis.length - 1 ? 1 : 0, on = k >= 0 && (wide || end); e.style.display = on ? '' : 'none'; if (on) { e.style.left = p[i].x + end * (wide ? 46 : 40) + 'px'; e.style.top = p[i].y + 'px'; } });
  };

  /* the plan, with the wind on a ring round it. Everything on the ring is where the wind comes FROM. */
  const R0 = 118, sR = R0 / L30.W, dial = svg('svg', { cls: 'dial', viewBox: '-196 -196 392 392', role: 'slider', tabindex: 0, 'aria-label': 'Wind direction', 'aria-valuemin': 0, 'aria-valuemax': 359 }); sheet.append(dial);
  dial.append(svg('circle', { r: 190, fill: 'rgba(255,255,255,0)' }), svg('circle', { r: R0, fill: 'none', stroke: '#3b3999', 'stroke-width': 1.1, 'stroke-dasharray': '5 4' }));
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, r1 = i % 9 ? 187 : 180; dial.append(svg('line', { x1: r1 * Math.cos(a), y1: r1 * Math.sin(a), x2: 191 * Math.cos(a), y2: 191 * Math.sin(a), stroke: '#6e6cba', 'stroke-width': i % 9 ? .7 : 1.6 })); }
  const s = 74, tr = svg('path', { fill: 'none', stroke: '#2b3037', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), lines = BRACES.map(b => svg('line', { x1: b.from[0] * s, y1: -b.from[1] * s, x2: b.to[0] * s, y2: -b.to[1] * s })), txt = BRACES.map(b => { const mx = (b.from[0] + b.to[0]) / 2 * s, my = -(b.from[1] + b.to[1]) / 2 * s; return svg('text', { x: mx - (b.from[0] ? b.from[0] * 27 : 0), y: my + (b.from[1] ? b.from[1] * 18 : 0) + 5, 'text-anchor': 'middle', 'font-size': 15.5, 'font-weight': 650, 'font-family': 'var(--draft)' }); });
  dial.append(svg('rect', { x: -s, y: -s, width: 2 * s, height: 2 * s, fill: 'rgba(255,255,255,.45)', stroke: '#6e6cba', 'stroke-width': .8 }), ...lines, ...txt, tr);
  for (const [x, y] of [[-s, 0], [s, 0], [0, -s], [0, s]]) dial.append(svg('rect', { x: x - 6, y: y - 6, width: 12, height: 12, fill: '#3b3999' }));
  dial.append(svg('path', { d: 'M0 -13V13M0 -13l-4 8M0 -13l4 8', stroke: '#54529c', 'stroke-width': 1.3, fill: 'none' }), svg('text', { x: 0, y: -17, 'text-anchor': 'middle', 'font-size': 12, fill: '#54529c', 'font-family': 'var(--draft)', 'font-weight': 600 }, 'N'));
  const arrow = svg('g', {}, svg('circle', { cx: 162, r: 30, fill: 'rgba(197,69,43,.001)' }), svg('path', { d: 'M188 -8H152V-17L127 0L152 17V8H188Z', fill: '#20242c', stroke: '#e7eaf5', 'stroke-width': 2 })); dial.append(arrow);
  const deg = a => ((a % 360) + 360) % 360;
  function setWind(from, silent) {
    from = deg(from); st.a = from; const F = braceForces(V, from + 180), mx = Math.max(...F.map(Math.abs)); f3.set(from + 180);
    lines.forEach((l, i) => { l.setAttribute('stroke', col(F[i], N.cW)); l.setAttribute('stroke-width', 2 + 12 * Math.abs(F[i]) / N.cW); }); txt.forEach((t, i) => { t.textContent = sg(F[i]); t.setAttribute('fill', col(F[i], N.cW)); }); labs.forEach((e, i) => { e.textContent = sg(F[i]); e.className = 'brl' + (Math.abs(F[i]) < 15 ? ' z' : F[i] > 0 ? ' t' : ''); });
    arrow.setAttribute('transform', `rotate(${-from})`); dial.setAttribute('aria-valuenow', Math.round(from));
    const key = Math.round(from / 3) % 120; if (!st.trace[key] && !silent) { st.trace[key] = 1; if (key % 3 === 0) sfx('pencil'); }
    drawTrace(); read?.(mx); return mx;
  }
  function drawTrace() { let d = '', pen = false; for (let k = 0; k <= 120; k++) { if (st.trace[k % 120]) { const a = k * 3 * Math.PI / 180, r = R0 * amplification(k * 3); d += `${pen ? 'L' : 'M'}${(r * Math.cos(a)).toFixed(1)} ${(-r * Math.sin(a)).toFixed(1)}`; pen = true; } else pen = false; } tr.setAttribute('d', d); }
  let lastA = null; drag(dial, (e, first) => { const b = dial.getBoundingClientRect(), a = Math.atan2(-(e.clientY - b.top - b.height / 2), e.clientX - b.left - b.width / 2) * 180 / Math.PI; if (!first && lastA !== null) { let q = a - lastA; q = ((q + 540) % 360) - 180; const n = Math.ceil(Math.abs(q) / 3); for (let i = 1; i < n; i++) st.trace[Math.round(deg(lastA + q * i / n) / 3) % 120] = 1; } lastA = a; let snap = a; const n45 = Math.round(a / 45) * 45; if (Math.abs(a - n45) < 1.6) snap = n45; setWind(snap); }, () => c.save());
  dial.addEventListener('keydown', e => { const d = { ArrowLeft: 3, ArrowUp: 3, ArrowRight: -3, ArrowDown: -3 }[e.key]; if (d) { setWind(st.a + d); e.preventDefault(); c.save(); } });

  let read = null;
  const steps = [
    () => { // find the worst direction
      const ASK = 'Red pulls, violet pushes. Drag the wind round until one brace has the worst of it.', n1 = h('b', {}), n2 = h('b', {}), sml = h('small', {}), msg = h('p', { cls: 'pc' }, ASK);
      note.append(h('h2', {}, 'The frame, with the glass off'), h('p', { cls: 'long' }, 'Five tiers. In each, eight braces: two to a face, from a leg at the middle of the side up to the corners. Red is pulling, violet is pushing. The numbers are for the tier at thirty.'),
        h('div', { cls: 'nums' }, h('span', { cls: 'red' }, n1, sml), h('span', {}, n2, h('small', {}, `against ${N.W}, wind square on`))));
      foot.append(msg, h('button', { cls: 'act', onclick: () => { const off = Math.abs(deg(st.a) % 90 - 45); if (off <= 2.6) { st.step = 1; sfx('stamp'); c.save(); draw(); } else { msg.innerHTML = off > 40 ? 'Square on is what everybody checks. You checked it yourself, in 1973. Swing it round.' : `That’s <em>${n2.textContent}</em>. It’s still climbing. Keep going.`; } } }, 'This is the worst of it'));
      read = m => { n1.textContent = `${fmt(m)} k`; sml.textContent = `worst brace (${fmt(kN(m))} kN)`; const p = Math.round((m / L30.W - 1) * 100); n2.textContent = `+${p}%`; if (msg.textContent !== ASK) msg.textContent = ASK; };
      c.hints(['The dashed circle is what we designed for. The pencil follows the worst brace as you swing.', 'It bulges outside the circle four times on the way round. Go to the top of a bulge.', 'Put the wind exactly on a corner, at 45 degrees.']);
    },
    () => { // why
      const u = [0, 90].map(f => braceForces(4 * B.cos, f + 180).map(x => x * Math.SQRT1_2)), sum = u[0].map((x, i) => x + u[1][i]), fm = x => (Math.abs(x) < .01 ? '0' : (x > 0 ? '+' : '−') + Math.abs(x).toFixed(2));
      note.append(h('h2', { html: `${N.cW} on the corner. ${N.up} percent up, and the code never asks.` }),
        h('div', { cls: 'plans' }, h('span', {}, planSVG(u[0], 1.4, { from: 0, text: fm, label: 'Seven tenths of the wind from the east' }), h('small', {}, '0.71 of it from the east')), h('i', {}, '+'), h('span', {}, planSVG(u[1], 1.4, { from: 90, text: fm, label: 'Seven tenths of the wind from the north' }), h('small', {}, '0.71 of it from the north')), h('i', {}, '='), h('span', { cls: 'sum' }, planSVG(sum, 1.4, { from: 45, text: fm, label: 'The whole wind from the north-east' }), h('small', {}, 'all of it, from the corner'))),
        h('p', {}, 'A corner has nothing under it but two braces, one on each face. If one pulls, the other has to push. So wind on any face strains all eight.'),
        h('p', {}, 'Wind on the corner is two face winds at once, each seven tenths as strong. In four braces they add up. In the other four they cancel.'),
        working(`<p>Tier shear at floor 30, code pressures on everything above ${fmt(z(30))} ft, mast included: V = ${fmt(shearAbove(z(30)))} k.</p><p>Brace slope: ${fmt(B.tierH)} up, ${fmt(B.half)} across. L = ${B.len.toFixed(1)} ft, cos β = ${B.cos.toFixed(3)}.</p><p>Square on: two faces, two braces each. F = V ÷ (4 cos β) = ${fmt(L30.W, 1)} k. The corners force the same F into the other four braces, and those four, through the windward and leeward legs, carry the overturning: 2 F sin β × 150 ft = V × 104 ft. It balances exactly.</p><p>At angle θ: F = V (± cos θ ± sin θ) ÷ (4 cos β). At 45° that’s √2 or nothing: ${fmt(L30.W, 1)} × 1.4142 = ${fmt(L30.W * Math.SQRT2, 1)} k.</p><p>Checked twice: by hand, and as a pin-jointed space frame with 120 degrees of freedom, solved by stiffness. They agree to the last figure.</p>`),
        );
      foot.append(h('button', { cls: 'act', onclick: () => { st.step = 2; c.save(); draw(); } }, 'Write it up'));
      c.hints(['Read the top edge of each plan from left to right, then add.', 'Nothing to solve here. When it makes sense, write it up.']); setWind(45, 1);
    },
    () => { // three assumptions, to be initialled
      st.ini ??= [0, 0, 0]; const L = ['The wind pushes just as hard whichever way it comes.', 'The braces carry all of it. Floors, walls and core don’t help.', 'Weather isn’t my department. I use the wind the code gives me.'];
      const go = h('button', { cls: 'act', disabled: !st.ini.every(Boolean), onclick: () => { st.step = 3; c.save(); draw(); } }, 'And is there enough steel?');
      note.append(h('h2', {}, 'Assumed, for this sheet'), h('p', {}, 'You were taught to list them and put your initials against each. Then, whatever happens later, at least you know who said so.'));
      L.forEach((t, i) => { const b = h('button', { cls: 'initial' + (st.ini[i] ? ' done' : ''), 'aria-label': 'Initial: ' + t }, h('i', {}, st.ini[i] ? 'J.A.' : ''), h('span', {}, t)); b.onclick = () => { if (st.ini[i]) return; st.ini[i] = 1; b.classList.add('done'); b.firstChild.textContent = 'J.A.'; sfx('pencil'); sfx('pencil', .12); c.save(); if (st.ini.every(Boolean)) go.disabled = false; }; note.append(b); });
      foot.append(go); c.hints(['Tap each box to initial it.']);
    },
    () => { // margin as specified
      note.append(h('h2', {}, 'As specified, there’s plenty'), h('p', {}, 'Every brace is made in pieces and spliced five times on its way up. We asked for the splices to be welded right through, so each one is as strong as the brace itself.'),
        h('div', { cls: 'bars' }, `Corner wind, floor 30: ${N.cW} kips`, h('div', { cls: 'b r', style: `width:${100 * N.cW / N.weldCap}%` }), `Welded splice: ${fmt(N.weldCap)} kips (${fmt(kN(N.weldCap))} kN)`, h('div', { cls: 'b', style: 'width:100%' })),
        h('p', { cls: 'pc' }, `Three times what’s needed. You could put it in a footnote and send Miss Marsh a copy.`),
        working(`<p>Brace at floor 30: 80 sq in of steel at ${B.weldYield} ksi = ${fmt(N.weldCap)} k. A complete-penetration weld develops all of it. ${N.cW} ÷ ${fmt(N.weldCap)} = ${(N.cW / N.weldCap).toFixed(2)}.</p>`),
        );
      foot.append(h('button', { cls: 'act', onclick: () => c.done() }, 'Turn out the lamp')); c.hints(['There’s nothing wrong on this sheet. Go home.']); setWind(45, 1);
    }];
  function draw() { note.textContent = foot.textContent = ''; note.classList.toggle('lead', st.step === 0); read = null; steps[st.step](); setWind(st.a, 1); if (innerWidth < 820) desk.scrollTop = 0; }
  if (st.first === undefined) { st.first = 1; st.a = 180; st.trace = { 60: 1 }; } draw(); if (st.step > 0) for (let i = 0; i < 120; i++) st.trace[i] = 1, drawTrace();
  return () => f3.kill();
}
