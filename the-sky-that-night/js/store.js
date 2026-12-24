// Her nights: kept in the page's database when there is one, and always mirrored in localStorage.

const KEY = 'sky.nights.v1', WAIT = 'sky.pending.v1', SET = 'sky.settings.v1';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: the page still works, it just forgets */ } };

export const settings = { all: read(SET, {}), get(k, d) { return this.all[k] ?? d; }, set(k, v) { this.all[k] = v; write(SET, this.all); } };

const sound = n => n && typeof n.name === 'string' && /^\d{4}-\d\d-\d\d$/.test(n.date) && n.place && Number.isFinite(n.place.lat) && Number.isFinite(n.place.lon) && typeof n.place.zone === 'string';

export class Nights {
  constructor(changed) {
    this.changed = changed; this.db = null;
    this.map = new Map(read(KEY, []).filter(sound).map(n => [n.id, n]));
    this.pending = read(WAIT, {});              // id: 'set' | 'delete', until the database has confirmed it
    this.connect();
  }
  list() { return [...this.map.values()].sort((a, b) => (a.date + (a.time || '22:00')).localeCompare(b.date + (b.time || '22:00')) || a.id.localeCompare(b.id)); }
  get(id) { return this.map.get(id); }
  save(night) {
    const n = { ...night, id: night.id || 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) };
    this.map.set(n.id, n); this.pending[n.id] = 'set'; this.keep(); this.push(n.id); return n;
  }
  remove(id) { const n = this.map.get(id); this.map.delete(id); this.pending[id] = 'delete'; this.keep(); this.push(id); return n; }
  keep() { write(KEY, [...this.map.values()]); write(WAIT, this.pending); }
  async connect() {
    let db = null; try { db = await window.claude?.use?.('db'); } catch { db = null; }
    if (!db) return; this.db = db;
    try {
      db.collection('nights').onSnapshot(s => {
        const remote = new Map(); s.docs.forEach(d => { const n = { ...d.data(), id: d.id }; if (sound(n)) remote.set(d.id, n); });
        for (const [id, what] of Object.entries(this.pending)) { if (what === 'delete') remote.delete(id); else if (this.map.has(id)) remote.set(id, this.map.get(id)); }
        const before = JSON.stringify(this.list()); this.map = remote; this.keep(); if (JSON.stringify(this.list()) !== before) this.changed();
        if (!this.synced) { this.synced = true; for (const id of Object.keys(this.pending)) this.push(id); }
      }, () => { /* offline or refused: the local copy carries on */ });
    } catch { /* same */ }
  }
  async push(id) {
    if (!this.db || !this.synced) return; const what = this.pending[id], n = this.map.get(id), sent = JSON.stringify(n);
    try { if (what === 'delete') await this.db.doc('nights/' + id).delete(); else if (what === 'set' && n) { const { id: _, ...rest } = n; await this.db.doc('nights/' + id).set(rest); } else return; } catch { return; }
    if (this.pending[id] === what && JSON.stringify(this.map.get(id)) === sent) { delete this.pending[id]; this.keep(); }
  }
}
