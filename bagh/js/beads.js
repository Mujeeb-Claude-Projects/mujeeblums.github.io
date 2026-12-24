/* The tasbeeh: 100 or 33 at a time. A bead for each touch anywhere, a light buzz (or none), a longer one at the end. Each count keeps its own place. It never earns or unlocks anything. */
import { S, save, buzz } from './state.js';
import { draw } from './art.js';
import * as snd from './sound.js';
const $ = i => document.getElementById(i), c = $('tbc'), g = c.getContext('2d'); let W, H, D, back, pos = 0, raf = 0, last = 0, close = null, lock = null, grab = null;
const AM = [.96, .74, .52], num = n => S.latin ? String(n) : String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
// the two strings: 100 beads with a marker after 33 and 66, as on a real tasbeeh, or 33 beads; both close with the long piece
const make = N => { const a = []; for (let i = 1; i <= N; i++) { a.push(i); if (N === 100 && (i === 33 || i === 66)) a.push('m'); } a.push('i'); return a; }, STR = { 33: make(33), 100: make(100) };
let string, L; const at = n => n ? string.indexOf(n) : -1, use = () => { string = STR[S.mode]; L = string.length; turns = 0; pos = at(S.beads[S.mode]); $('tbMode').dataset.n = S.mode; $('tbBuzz').classList.toggle('no', !S.buzz); $('tbNum').dataset.n = S.latin ? 'en' : 'ur'; const [a, b] = $('tbMode').children; a.textContent = num(33); b.textContent = num(100); };
function size() { W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1); c.style.width = W + 'px'; c.style.height = H + 'px'; c.width = W * D; c.height = H * D; g.dpr = D; }
function paint(ts) {
  raf = requestAnimationFrame(paint); const dt = Math.min(.05, (ts - last) / 1000); last = ts; const goal = turns * L + at(S.beads[S.mode]); pos += (goal - pos) * Math.min(1, dt * 13);
  g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(back, 0, 0, W, H); const s = Math.min(W * .27, 118), cx = W * .60, hold = H * .40, gap = s * .80, px = y => cx + Math.sin((y - hold) / H * 2.6) * W * .16;
  g.strokeStyle = '#5a0f16'; g.lineWidth = 3; g.beginPath(); for (let y = -20; y < H + 20; y += 12) y < 0 ? g.moveTo(px(y), y) : g.lineTo(px(y), y); g.stroke();
  for (let k = Math.floor(pos) - 9; k <= pos + 9; k++) { const it = string[((k % L) + L) % L], d = k - pos, y = hold + (d <= 0 ? -d * gap + ss(-d) * s * .62 : -d * gap - ss(d) * s * .30); if (y < -s * 2 || y > H + s * 2) continue; const x = px(y), sl = Math.atan(Math.cos((y - hold) / H * 2.6) * W * .16 * 2.6 / H); if (it === 'i') { g.strokeStyle = '#5a0f16'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * .35, y - s * .12, x + s * .60, y); g.stroke(); draw(g, 'imam', x + s * .60, y + s * .60, s * .56, null, 0); } else draw(g, it === 'm' ? 'mark' : 'bead', x, y, it === 'm' ? s * .74 : s, it === 'm' ? null : AM, -sl); }
  const f = g.createLinearGradient(0, 0, 0, 120); f.addColorStop(0, 'rgba(24,31,43,.96)'); f.addColorStop(.6, 'rgba(24,31,43,.7)'); f.addColorStop(1, 'rgba(24,31,43,0)'); g.fillStyle = f; g.fillRect(0, 0, W, 120);
  const n = S.beads[S.mode], r = S.rounds[S.mode], tx = W * .21; g.fillStyle = 'rgba(255,240,215,.94)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.min(76, W * (n > 99 ? .155 : .19))}px "Noto Naskh Arabic","Noto Nastaliq Urdu",Tahoma,sans-serif`; g.fillText(num(n), tx, hold);
  const dots = r ? (r - 1) % 10 + 1 : 0; for (let i = 0; i < dots; i++) { const row = i / 5 | 0, m = Math.min(5, dots - row * 5); g.beginPath(); g.arc(tx + (i % 5 - (m - 1) / 2) * 19, hold + Math.min(62, W * .15) + row * 19, 5.5, 0, 7); g.fill(); }   // one dot for every full round
}
const ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }; let turns = 0;
function next() { if (before) was(0); const N = S.mode; if (S.beads[N] >= N) { S.beads[N] = 0; turns++; } S.beads[N]++; if (S.beads[N] === N) { S.rounds[N]++; snd.end(); buzz([35, 60, 55]); } else { snd.tick(); buzz(10); } save(); }
export function openBeads({ shot }) {
  size(); const b = document.createElement('canvas'); b.width = 360; b.height = Math.round(360 * H / W); const k = b.getContext('2d'), s = shot(24, Math.round(24 * H / W)); k.imageSmoothingQuality = 'high'; k.filter = 'blur(9px)'; k.drawImage(s, -20, -20, 400, b.height + 40); k.filter = 'none'; k.fillStyle = 'rgba(10,12,20,.74)'; k.fillRect(0, 0, 400, b.height); back = b; was(0); use();
  $('tb').hidden = false; history.pushState({ p: 2 }, ''); last = performance.now(); raf = requestAnimationFrame(paint); addEventListener('resize', size); navigator.wakeLock?.request('screen').then(l => { lock = l; if (!close) l.release(); }).catch(() => {});
  close = () => { $('tb').hidden = true; cancelAnimationFrame(raf); removeEventListener('resize', size); lock?.release?.().catch?.(() => {}); lock = null; close = null; };
}
addEventListener('popstate', () => close && close()); $('tbBack').onclick = () => history.back(); let before = 0; const nw = $('tbNew'), was = v => { before = v; nw.classList.toggle('undo', !!v); };   // start again, and a second touch brings the count back
nw.onclick = () => { const N = S.mode; if (before) { [S.beads[N], S.rounds[N]] = before; was(0); } else if (S.beads[N] || S.rounds[N]) { was([S.beads[N], S.rounds[N]]); S.beads[N] = S.rounds[N] = 0; } use(); save(); snd.tick(); };
$('tbMode').onclick = () => { S.mode = S.mode === 100 ? 33 : 100; was(0); use(); save(); snd.tick(); };
$('tbNum').onclick = () => { S.latin = S.latin ? 0 : 1; use(); save(); snd.tick(); };
$('tbBuzz').onclick = () => { S.buzz = S.buzz ? 0 : 1; use(); save(); buzz(25); };
c.addEventListener('pointerdown', e => { grab = { y: e.clientY, id: e.pointerId, n: 0 }; }); c.addEventListener('pointermove', e => { if (grab && e.pointerId === grab.id && e.clientY - grab.y > 62) { grab.y = e.clientY; grab.n++; next(); } }); c.addEventListener('pointerup', e => { if (grab && e.pointerId === grab.id) { if (!grab.n) next(); grab = null; } }); c.addEventListener('pointercancel', () => { grab = null; });
