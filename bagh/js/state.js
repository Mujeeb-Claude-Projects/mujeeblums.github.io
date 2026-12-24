const KEY = 'bagh.v1';
export const q = new URLSearchParams(location.search);
const shift = q.has('t') ? (() => { const n = Date.now(), d = new Date(n + 5 * 36e5); return (+q.get('t') - (d.getUTCHours() + d.getUTCMinutes() / 60)) * 36e5 + (+q.get('day') || 0) * 864e5; })() : (+q.get('day') || 0) * 864e5;   // ?t=18.5&day=60 for testing
export const now = () => Date.now() + shift;
export const S = { v: 1, day: 0, first: 0, open: [], g: { 4: 0, 5: 0 }, lamp: 1, mute: 0, vase: [], done: {}, mode: 100, beads: { 33: 0, 100: 0 }, rounds: { 33: 0, 100: 0 }, buzz: 1, latin: 0, word: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 1) Object.assign(S, o); } catch (e) { /* a private window keeps nothing */ }
let t = 0; const put = () => { t = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* full or private */ } };
if (S.bead) { S.beads[100] = S.bead; } delete S.bead;            // from the first version
/** every vibration goes through here, so one button can stop them all */
export const buzz = p => { if (S.buzz && navigator.vibrate) navigator.vibrate(p); };
export const save = () => { if (!t) t = setTimeout(put, 400); };
addEventListener('pagehide', put); document.addEventListener('visibilitychange', () => { if (document.hidden) put(); });
