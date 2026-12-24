/* A sentence into a draft. No drawing here.
   Every letter gets one of 8 blocks (a, i, q, y -> 0; b, j, r, z -> 1; ...), an old handweavers' game called a name draft.
   The same sequence is used for the threads that hang and the threads that cross ("tromp as writ").
   An 8 x 8 square of yes/no, the tie-up, says what happens when block a meets block b:
       cloth = letters x square x letters (turned on its side)
   Yes: a 3/1 twill, so the hanging thread shows. No: a 1/3 twill, so the crossing thread shows. */
export const SMALL = new Set('a an and are as at be but by for from had has have he her his i if in is it its me my no not of on or our she so than that the their them then there they this to us was we were what when which who will with would you your'.split(' '));
export const DYES = [
  { n: 'Madder and weld', g: '#eadfc9', d: ['#a3301d', '#1f3d63', '#d49a1c', '#52693a'], l: '#33261e' },
  { n: 'Dark fleece', g: '#3a2e28', d: ['#e4d6bd', '#b3294c', '#7fa3b5', '#d6a53a'], l: '#12100f' },
  { n: 'Indigo, three dips', g: '#e6e4dc', d: ['#142c4c', '#4f7f9f', '#8db4c0', '#b5472a'], l: '#142c4c' },
  { n: 'Cochineal', g: '#f0d7c4', d: ['#8e1537', '#d9596a', '#4a2a4d', '#e59a4e'], l: '#4a1226' },
  { n: 'Weld over woad', g: '#e9e2b4', d: ['#2f5d48', '#d8b21f', '#1f4a5c', '#8a5a2b'], l: '#1d3a30' }];
const sq = f => Array.from({ length: 64 }, (_, i) => f(i >> 3, i & 7) ? 1 : 0), dist = (a, b) => Math.min((a - b + 8) % 8, (b - a + 8) % 8);
export const SQUARES = [['Neighbours', sq((a, b) => dist(a, b) < 2)], ['Same meets same', sq((a, b) => a == b)], ['Twill', sq((a, b) => (b - a + 8) % 8 < 4)], ['Odd and even', sq((a, b) => (a + b) % 2 == 0)], ['Opposites', sq((a, b) => dist(a, b) > 2)]];
export const clean = s => String(s).replace(/[\u2018\u2019]/g, "'").normalize('NFKD').replace(/[^\w\s',.?!:;-]/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110);
export const block = c => { const n = c.toLowerCase().charCodeAt(0); return n >= 97 && n <= 122 ? (n - 97) % 8 : n >= 48 && n <= 57 ? (n - 48) % 8 : -1; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function draft(text, pal, PER = 4) {
  const s = clean(text), words = s.split(' '), P = DYES[pal], th = [], seen = new Map(); let at = 0;
  words.forEach((w, wi) => { const key = w.toLowerCase().replace(/[^a-z0-9]/g, ''); let col; if (!key || SMALL.has(key)) col = P.g; else { if (!seen.has(key)) seen.set(key, P.d[seen.size % P.d.length]); col = seen.get(key); }
    if (wi) for (let k = 0; k < 2; k++) th.push({ k: -1, c: P.l, w: -1, ch: at - 1 });
    for (const ch of w) { const b = block(ch); if (b >= 0) for (let k = 0; k < PER; k++) th.push({ k: b, c: col, w: wi, ch: at }); at++; } at++; });
  return { s, words, th };
}
/* forwards, then backwards, then forwards: the way a tartan turns at its edges */
export function mirror(th, min) { const out = []; let f = true; do { const a = f ? th : [...th].reverse(); for (const t of a) out.push(t); f = !f; } while (out.length < min || f === false && out.length < th.length * 2 && out.length < 760); return out.length > 1500 ? out.slice(0, 1500) : out; }
export const over = (a, b, i, j, S) => (a.k < 0 || b.k < 0) ? (i + j) % 2 == 0 : S[a.k * 8 + b.k] ? (i + j) % 4 != 0 : (i + j) % 4 == 0;
/* a flat picture of the cloth, one pixel per crossing */
export function pixels(W, F, S) { const n = W.length, m = F.length, d = new Uint8ClampedArray(n * m * 4), cw = W.map(t => rgb(t.c)), cf = F.map(t => rgb(t.c)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = over(W[i], F[j], i, j, S), c = o ? cw[i] : cf[j], q = ((m - 1 - j) * n + i) * 4, h = o ? 1 : .93; d[q] = c[0] * h; d[q + 1] = c[1] * h; d[q + 2] = c[2] * h; d[q + 3] = 255; } return { d, n, m }; }
export function threads(T) { const d = new Uint8Array(T.length * 4); T.forEach((t, i) => { const c = rgb(t.c); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = t.k < 0 ? 255 : t.k * 16; }); return d; }
export function make(text, pal, S, min = 300) { const D = draft(text, pal), W = mirror(D.th, min), H = []; const L = Math.round(W.length * 1.42); let f = true; while (H.length < L) { for (const t of f ? D.th : [...D.th].reverse()) H.push(t); f = !f; } H.length = Math.min(L, 2000); return { ...D, W, F: H, S, pal }; }
/* the sentence picks its own dyes and square, unless told otherwise */
export const choose = s => { let h = 7; for (const c of clean(s).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { pal: h % DYES.length, sq: 0 }; };
