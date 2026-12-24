/* Remembering: portraits, visits, and a half-finished hairdo. localStorage first; the shared
   database (if this page has one) keeps the portraits safe as well. */
const KEY = 'fluff-salon.', MAX = 24;
const get = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const del = (k) => { try { localStorage.removeItem(KEY + k); } catch (e) { /* fine */ } };

export const state = Object.assign({ visits: {}, current: null, queue: null, muted: false, wig: null }, get('state', {}));
export const saveState = () => put('state', state);
export const saveNow = (v) => put('now', v);
export const loadNow = () => get('now', null);

export const wall = [];           // {id, who, at, img, hair, things}
let db = null, tell = () => {};
const sort = () => wall.sort((a, b) => a.at - b.at);
function keepIndex() { put('wall', wall.map((p) => p.id)); }

export async function openWall(onChange) {
  tell = onChange;
  for (const id of get('wall', [])) { const p = get('p.' + id, null); if (p && p.img) wall.push(p); }
  sort(); tell();
  try {
    db = await window.claude?.use?.('db');
    if (!db) return;
    db.collection('portraits').onSnapshot((s) => {
      const there = new Set();
      s.docs.forEach((d) => { const v = d.data(); if (!v || !v.img) return; there.add(d.id); const i = wall.findIndex((p) => p.id === d.id); if (i < 0) wall.push({ ...v, id: d.id }); else if ((v.rev || 0) > (wall[i].rev || 0)) wall[i] = { ...v, id: d.id }; });
      for (const p of wall) if (!there.has(p.id) && !p.sent) { p.sent = true; send(p); }
      sort(); trim(); wall.forEach((p) => put('p.' + p.id, p)); keepIndex(); tell();
    }, () => {});
  } catch (e) { db = null; }
}
function send(p) { if (!db) return; const { sent, ...v } = p; try { const q = db.doc('portraits/' + p.id).set(v); q && q.catch && q.catch(() => {}); } catch (e) { /* kept locally */ } }
function trim() { while (wall.length > MAX) { const p = wall.shift(); del('p.' + p.id); if (db) try { const q = db.doc('portraits/' + p.id).delete(); q && q.catch && q.catch(() => {}); } catch (e) { /* fine */ } } }

export function hang(p) {
  const i = wall.findIndex((q) => q.id === p.id);
  if (i >= 0) wall[i] = { ...p, rev: (wall[i].rev || 0) + 1 }; else wall.push({ ...p, rev: 1 });
  sort(); trim(); const q = wall.find((w) => w.id === p.id); if (!q) return;
  q.sent = true;
  if (!put('p.' + p.id, q)) { const old = wall[0]; if (old && old !== q) { del('p.' + old.id); put('p.' + p.id, q); } }
  keepIndex(); send(q); tell();
}
