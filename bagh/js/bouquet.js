/* Her flowers as a picture to send. The greeting is already painted, so every phone shows the Urdu correctly. */
import { S, save, now } from './state.js';
import { local, hijri } from './sky.js';
import { draw, bouquet } from './art.js';
import * as snd from './sound.js';
const $ = i => document.getElementById(i), CW = 1080, CH = 1440, words = {}; let made = 0, ready = null; let card, back, list = [], close = null;
const img = n => words[n] || (words[n] = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `img/w-${n}.webp`; }));
function greetings() { const t = local(now()), h = t.getUTCHours(), j = hijri(now()), a = [], e = hijri(now() + 864e5), eve = e.m === 9 && j.m === 8 ? 'ramzan' : e.m === 10 && e.d === 1 && j.m === 9 ? 'eid' : 0;   /* eve: a day some may already be keeping, before the moon is certain here */ if (j.m === 10 && j.d <= 3 || j.m === 12 && j.d >= 10 && j.d <= 12) a.push('eid'); if (j.m === 9 && !eve) a.push('ramzan'); if (t.getUTCDay() === 5) a.push('juma'); a.push('salam'); if (eve) a.push(eve); if (h >= 4 && h < 12) a.push('subh'); if (h >= 19 || h < 4) a.push('shab'); a.push('dua', 'khush', ''); return a; }
async function paint() {
  ready = null;
  const n = list[S.word % list.length], w = n && await img(n), g = card.getContext('2d'); g.dpr = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0);
  const cx = CW / 2, my = 985; g.fillStyle = 'rgba(20,8,4,.35)'; g.beginPath(); g.ellipse(cx + 30, 1372, 250, 34, 0, 0, 7); g.fill();
  const vw = 560; draw(g, 'vase', cx, my + 190, vw); bouquet(g, S.vase, cx, my + 4, 380, null); if (w) { const k = Math.min(1, 900 / w.width, 250 / w.height), W2 = w.width * k, H2 = w.height * k; g.drawImage(w, cx - W2 / 2, 150 - H2 / 2, W2, H2); } show(); const me = ++made; card.toBlob(b => { if (me === made) ready = b; }, 'image/jpeg', .9);
}
function show() { const c = $('bqc'), W = innerWidth, H = innerHeight, k = Math.min(W / CW, (H - 118) / CH); const D = Math.min(2, devicePixelRatio || 1); c.style.width = W + 'px'; c.style.height = H + 'px'; c.width = W * D; c.height = H * D; const g = c.getContext('2d'); g.scale(D, D); g.imageSmoothingQuality = 'high'; const z = Math.max(W / CW, H / 1235) * 1.05; g.drawImage(back, 0, 0, CW, 1235, (W - CW * z) / 2, -10, CW * z, 1235 * z); g.fillStyle = 'rgba(14,10,16,.66)'; g.fillRect(0, 0, W, H); const w = CW * k * .95, h = CH * k * .95, x = (W - w) / 2, y = Math.max(10, (H - 142 - h) / 2); g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.fillStyle = '#402010'; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 16) : g.rect(x, y, w, h); g.fill(); g.restore(); g.save(); g.clip(); g.drawImage(card, x, y, w, h); g.restore(); }
export function openBouquet({ M, shot }) {
  card = card || Object.assign(document.createElement('canvas'), { width: CW, height: CH }); const s = shot(135, 180), g0 = document.createElement('canvas'); g0.width = CW; g0.height = CH; const b = g0.getContext('2d'); b.imageSmoothingQuality = 'high'; const m = document.createElement('canvas'); m.width = 34; m.height = 45; m.getContext('2d').drawImage(s, 0, 0, 34, 45); b.filter = 'blur(22px)'; b.drawImage(m, -60, -60, CW + 120, CH + 120); b.filter = 'none';
  // evening light on the picture, whatever the hour, so the flowers are always clear
  const v = b.createRadialGradient(CW / 2, 760, 120, CW / 2, 760, 980); v.addColorStop(0, `rgba(255,236,200,${.30 + .25 * M.night})`); v.addColorStop(.5, 'rgba(120,70,40,.12)'); v.addColorStop(1, 'rgba(16,8,14,.62)'); b.fillStyle = v; b.fillRect(0, 0, CW, CH); const tp = b.createLinearGradient(0, 0, 0, 330); tp.addColorStop(0, 'rgba(20,10,16,.55)'); tp.addColorStop(1, 'rgba(20,10,16,0)'); b.fillStyle = tp; b.fillRect(0, 0, CW, 330);
  const tb = b.createLinearGradient(0, 1235, 0, CH); tb.addColorStop(0, '#8a4a28'); tb.addColorStop(.06, '#a3603a'); tb.addColorStop(1, '#4f2613'); b.fillStyle = tb; b.fillRect(0, 1235, CW, CH - 1235); b.strokeStyle = 'rgba(40,16,6,.25)'; for (let i = 0; i < 26; i++) { b.lineWidth = 1 + i % 3; const y = 1245 + i * 7.6; b.beginPath(); b.moveTo(0, y); b.bezierCurveTo(300, y + (i % 5) * 3 - 6, 700, y - (i % 4) * 3 + 5, CW, y + 2); b.stroke(); }
  back = g0; list = greetings(); S.word = 0; $('bq').hidden = false; history.pushState({ p: 1 }, ''); paint(); addEventListener('resize', show); close = () => { $('bq').hidden = true; removeEventListener('resize', show); close = null; };
}
addEventListener('popstate', () => close && close());
$('bqBack').onclick = () => history.back();
$('bqWord').onclick = $('bqc').onclick = () => { S.word = (S.word + 1) % list.length; snd.tick(); paint(); };
let sending = false; $('bqShare').onclick = async () => { if (sending) return; sending = true; try { await send(); } finally { setTimeout(() => { sending = false; }, 900); } };
async function send() {
  const blob = ready || await new Promise(r => card.toBlob(r, 'image/jpeg', .9)), file = new File([blob], 'phool.jpg', { type: 'image/jpeg' }); S.done.send = 1; save();
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { const d = window.claude && await window.claude.use('downloads'); if (d) { await d.save({ filename: 'phool.jpg', data: blob }); return; } } catch (e) { /* fall through to a plain download */ }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'phool.jpg'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
