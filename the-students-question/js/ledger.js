/* The risk actually run, day by day, from the phone call to the end of October. */
import * as M from './model.js';
const D = (m, d) => new Date(Date.UTC(1978, m - 1, d)), DAY = 864e5;
export const long = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth() + 1];
export function doneSet(S) { return new Set((S.t.nights?.done || []).concat(S.t.storm?.extra || [])); }
/** S: the player's state. Returns the summed chance of a breaking wind as things were done (risk) and had nobody asked (bare), and the day of the last plate. */
export function ledger(S) {
  const nt = S.t.nights || { done: [], hist: [], gen: S.gen }, slip = S.slip || 0, counts = (nt.hist || []).map(q => q.n).concat(nt.done.length);
  const rate = 3 + (S.crew3 ? 1 : 0), all = doneSet(S), left = M.LEVELS.filter(l => !all.has(l.id)).sort((a, b) => M.breakSpeed(a, false) - M.breakSpeed(b, false)).map(l => l.id);
  const finish = new Date(D(9, 10).getTime() + (Math.ceil(left.length / rate) * 7 - 3) * DAY), none = new Set(), start8 = D(8, 7 + 7 * slip).getTime(); let risk = 0, bare = 0;
  for (let t = D(6, 29).getTime(); t <= Math.max(finish.getTime(), D(10, 31).getTime()); t += DAY) {
    const m = new Date(t).getUTCMonth() + 1, w = Math.floor((t - start8) / (7 * DAY)), s = new Set(); let gen = false;
    if (w >= 0) { nt.done.slice(0, counts[Math.min(w, counts.length - 1)] ?? nt.done.length).forEach(i => s.add(i)); gen = !!S.gen && (w > 0 || (S.talk?.haldane?.e ?? 0) > 1); }
    if (t > D(9, 8).getTime()) { all.forEach(i => s.add(i)); left.slice(0, Math.max(0, Math.floor((t - D(9, 10).getTime()) / (7 * DAY)) * rate)).forEach(i => s.add(i)); }
    if (t >= finish.getTime()) M.LEVELS.forEach(l => s.add(l.id));
    risk += M.dayShare(m) * M.yearlyRisk(s, gen); bare += M.dayShare(m) * M.yearlyRisk(none, false);
  }
  return { risk, bare, finish, left: left.length };
}
