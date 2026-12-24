/* The wall of portraits: an ordinary scrolling page of framed pictures. */
import { wall } from './store.js';
import { invite } from './main.js';
import { paintChairBack } from './scene.js';
import { seeded, lin, rad, oval, line, grain, blob } from './draw.js';
import { play } from './audio.js';

const FRAMES = [['#ffe39a', '#dba03a', '#8a581c'], ['#ff8a6a', '#d9452f', '#8c2426'], ['#9fe6d6', '#3aa597', '#17605e']];
/** A carved frame, 92 by 110 units, open in the middle. */
export function paintFrame(c, i) {
  const [a, b, d] = FRAMES[i % 3], r = seeded(i + 40);
  c.save(); c.beginPath(); c.roundRect(-45, -54, 90, 108, 8); c.roundRect(-33, -41, 66, 82, 3); c.clip('evenodd');
  c.fillStyle = lin(c, -40, -50, 40, 50, a, b, d); c.fillRect(-46, -55, 92, 110);
  for (let k = 0; k < 26; k++) line(c, [r(-46, 46), r(-55, 55), r(-46, 46), r(-55, 55)], k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(70,20,10,.10)', 1.4); c.restore();
  c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = a; c.beginPath(); c.roundRect(-43, -52, 86, 104, 7); c.stroke(); c.lineWidth = 2.4; c.strokeStyle = d; c.beginPath(); c.roundRect(-34, -42, 68, 84, 3); c.stroke();
  for (let k = 0; k < 4; k++) { const x = k % 2 ? 38 : -38, y = k > 1 ? 47 : -47; if (i === 0) { oval(c, x, y, 7, 7, 0, lin(c, x - 6, y - 6, x + 6, y + 6, a, d)); oval(c, x, y, 3, 3, 0, b); } if (i === 1) for (const q of [0, 1.05, 2.1]) oval(c, x, y, 7, 2.8, q, '#ffe3a8'); if (i === 2) { oval(c, x, y, 5.4, 5.4, 0, '#fff0cf'); oval(c, x - 1, y - 1, 3, 3, 0, '#fff'); } }
  c.fillStyle = lin(c, 0, -41, 0, -30, 'rgba(30,0,20,.35)', 'rgba(30,0,20,0)'); c.fillRect(-33, -41, 66, 11); grain(c, -46, -55, 92, 110, 0.12);
}
const drawn = (w, h, k, f) => { const e = document.createElement('canvas'); e.width = w * k; e.height = h * k; const c = e.getContext('2d'); c.scale(k, k); f(c); return e; };

let built = false, G;
export function openGallery(g) {
  G = g; const el = document.getElementById('wall'), list = document.getElementById('pictures');
  if (!built) {
    built = true; const paper = drawn(88, 88, 2, (c) => { c.fillStyle = '#5a2146'; c.fillRect(0, 0, 88, 88); for (const [x, y] of [[22, 22], [66, 66]]) { c.save(); c.translate(x, y); c.strokeStyle = 'rgba(255,170,190,.17)'; c.lineWidth = 3.4; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i < 34; i++) { const a = i * 0.2, q = 11 - i * 0.27; c.lineTo(s * (9 - Math.cos(a) * q), -4 + Math.sin(a) * q); } c.stroke(); } oval(c, 0, 12, 3, 4, 0, 'rgba(255,170,190,.17)'); c.restore(); } grain(c, 0, 0, 88, 88, 0.1); });
    list.style.backgroundImage = `url(${paper.toDataURL()})`;
    document.getElementById('back').append(drawn(112, 112, 2, (c) => { c.fillStyle = rad(c, 40, 34, 90, '#fff2c6', '#f7cd77'); c.fillRect(0, 0, 112, 112); c.translate(56, 24); c.scale(0.265, 0.265); paintChairBack(c); }));
    document.getElementById('back').addEventListener('click', () => { play('pop', 0.8); closeGallery(); });
  }
  list.textContent = ''; const shown = wall.slice().reverse(), r = seeded(shown.length + 2);
  const n = Math.max(shown.length, Math.min(24, Math.ceil((shown.length + 1) / 2) * 2, shown.length + 2), 6);
  for (let i = 0; i < n; i++) {
    const p = shown[i], b = document.createElement(p ? 'button' : 'div'); b.className = 'picture' + (p ? '' : ' empty'); b.style.transform = `rotate(${r(-2.6, 2.6).toFixed(2)}deg) translateY(${r(-6, 8).toFixed(1)}px)`;
    const f = drawn(92, 110, 3, (c) => { c.translate(46, 55); if (!p) { c.fillStyle = 'rgba(30,6,30,.35)'; c.fillRect(-33, -41, 66, 82); } else { c.fillStyle = 'rgba(30,6,30,.0)'; } paintFrame(c, i); }); f.className = 'frame';
    if (p) { b.type = 'button'; b.setAttribute('aria-label', 'Portrait of the ' + p.who); const im = new Image(); im.alt = ''; im.draggable = false; im.src = p.img; b.append(im); b.addEventListener('click', () => { play('hop'); closeGallery(); invite(p.who, { who: p.who, hair: p.hair, things: p.things, sees: p.sees, found: true }); }); }
    b.append(f); list.append(b);
  }
  list.scrollTop = 0; el.classList.remove('leaving'); el.hidden = false; document.body.dataset.wall = '1'; play('whoosh', 0.3);
}
export function closeGallery() { const el = document.getElementById('wall'); if (el.hidden) return; el.classList.add('leaving'); delete document.body.dataset.wall; setTimeout(() => { el.hidden = true; el.classList.remove('leaving'); }, 340); }
