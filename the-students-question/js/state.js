/* Everything the player has done, saved after every step. localStorage first; the artifact database, if there is one, as a second copy. */
const KEY = 'students-question.v1';
export const S = {};
const fresh = () => ({ v: 1, seed: 1 + Math.floor(Math.random() * 1e9), ch: 0, st: 0, max: 0, sc: {}, t: {}, told: [], talk: {}, snaps: {}, seen: {}, policy: 'partial' });
export function reset(keep) { for (const k in S) delete S[k]; Object.assign(S, fresh(), keep || {}); }
export function replace(o) { for (const k in S) delete S[k]; Object.assign(S, fresh(), o); }
let timer = null, db = null, asked = false, other = null;          // other: how far the copy in the database has got
export const far = o => o ? (o.fin ? 1e6 : 0) + (o.max || 0) * 100 + ((o.ch || 0) === (o.max || 0) ? o.st || 0 : 99) : 0;
/** Called when the player chooses to begin again: the old copy may go. */
export const letGo = () => { other = null; };
export function save() {
  S.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: the piece still runs */ }
  if (db && asked && !(other && far(other) > far(S))) { other = null; clearTimeout(timer); timer = setTimeout(() => { const c = JSON.parse(JSON.stringify(S)); db.doc('tower/progress').set({ json: JSON.stringify(c), at: S.at }).catch(() => {}); }, 2500); }
}
export function load() {
  let ok = false; try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) { replace(j); ok = true; } } catch (e) { /* start clean */ }
  if (!ok) reset(); return ok;
}
/** Later, if the host has a database: offer a copy that has got further than ours. Nothing is written until we have looked. */
export async function cloud(found) {
  try {
    db = await window.claude?.use?.('db'); if (!db) return;
    const stop = db.collection('tower').onSnapshot(s => { s.docs.forEach(d => { if (d.id !== 'progress') return; const x = d.data(); try { const o = JSON.parse(x.json); if (o && o.v === 1 && far(o) > far(S)) { other = o; found(o); } } catch (e) { /* unreadable copy */ } }); asked = true; if (typeof stop === 'function') stop(); }, () => {});
  } catch (e) { db = null; }
}
export const T = id => (S.t[id] ||= {});     // a tool's own notes
