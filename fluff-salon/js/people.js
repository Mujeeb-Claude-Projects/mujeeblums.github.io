/* What the customers say, and when. The words themselves are recordings; voices/words.txt lists them all.
   A line is only spoken if nobody is speaking, and small talk leaves long quiet gaps for hers. */
import { rnd } from './draw.js';
import * as audio from './audio.js';

const MANY = ['hello', 'sees', 'tickle', 'short', 'long', 'bright', 'bows', 'plain'];
export class Talker {
  constructor() { this.t = 0; this.quietUntil = 0; this.said = {}; this.turn = {}; this.queue = []; this.who = null; this.lastTickle = -9; }
  arrive(who) { this.who = who; this.said = {}; this.clear(); }
  clear() { this.queue.length = 0; }
  file(cat) {
    if (!MANY.includes(cat)) return cat;
    const key = this.who + cat; this.turn[key] = (this.turn[key] ?? (Math.random() * 2) | 0) + 1; const f = cat + (1 + this.turn[key] % 2); return audio.has(this.who, f) ? f : cat + 1; // some have only one
  }
  /** Something that must be heard: waits for the present line to finish. Two can wait; a third pushes the first out. */
  must(cat, then) { this.queue.push({ cat, then, until: this.t + (this.queue.length ? 9 : 6) }); if (this.queue.length > 2) this.queue.shift(); }
  /** Small talk about a tool: once per visit for each, and never two in a row (unless it will soon be too late for it). */
  maybe(cat, soon = false) {
    if (this.said[cat] || this.queue.length || (!soon && this.t < this.quietUntil) || audio.isSpeaking()) return false;
    if (!this.say(cat)) return false; this.said[cat] = true; this.quietUntil = this.t + rnd(11, 16); return true;
  }
  tickle() { if (this.t - this.lastTickle < 3.2 || audio.isSpeaking() || this.queue.length) return false; if (!this.say('tickle', 0.95)) return false; this.lastTickle = this.t; this.quietUntil = Math.max(this.quietUntil, this.t + 5); return true; }
  say(cat, v = 1) { const f = this.file(cat), len = audio.speak(this.who, f, v); if (len) this.quietUntil = Math.max(this.quietUntil, this.t + len + 6); return len; }
  update(dt) {
    this.t += dt;
    if (this.queue.length && !audio.isSpeaking()) { const n = this.queue[0]; if (this.t > n.until) this.queue.shift(); else { const len = this.say(n.cat); if (len || !audio.ready()) { this.queue.shift(); n.then && n.then(len); } } }
  }
}
/** Which ta-da line suits what was done? Somebody whose eyes are still covered does not admire their looks. */
export function verdict(look, worn, c) {
  const what = praise(look, worn); if (!c || c.canSee) return what;
  if (c.A.id === 'calf') return what === 'short' ? 'short1' : what === 'plain' || what === 'bright' ? 'long2' : what; // "I can't see a thing. It's perfect."
  return what === 'short' ? 'short1' : what === 'plain' ? 'long' : what;
}
function praise(look, worn) {
  const o = [];
  if (worn >= 4) o.push(['bows', 3 + worn * 0.2]);
  if (look.dyed + look.glitter * 0.8 > 0.22) o.push(['bright', 2 + (look.dyed + look.glitter) * 2.4]);
  if (look.length < 0.55) o.push(['short', 2 + (0.55 - look.length) * 5]);
  if (look.length > 1.35) o.push(['long', 2 + (look.length - 1.35) * 2]);
  if (look.curl > 0.16) o.push(['curly', 1.8 + look.curl * 3]);
  if (!o.length) return worn >= 2 ? 'bows' : 'plain';
  o.sort((a, b) => b[1] - a[1]); return o[0][0];
}
