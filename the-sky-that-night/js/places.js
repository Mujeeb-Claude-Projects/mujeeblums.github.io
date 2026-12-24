// The bundled list of places, and a forgiving search over it.
import { loadCities } from './data.js';

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øØ]/g, 'o').replace(/[ıİ]/g, 'i').replace(/[łŁ]/g, 'l').replace(/[ßẞ]/g, 'ss').replace(/[æÆ]/g, 'ae').replace(/[’'`]/g, '').toLowerCase();
export const VANCOUVER = { name: 'Vancouver', region: 'British Columbia', country: 'Canada', lat: 49.25, lon: -123.119, zone: 'America/Vancouver' };
const ALSO = { 'New York': 'nyc', 'Los Angeles': 'la', Mumbai: 'bombay', Kolkata: 'calcutta', Chennai: 'madras', Istanbul: 'constantinople', 'Mingora, Swat': 'swat', Kyiv: 'kiev', Yangon: 'rangoon', 'Ho Chi Minh City': 'saigon', Faisalabad: 'lyallpur', Beijing: 'peking' };

class Places {
  async load() {
    return this.ready ||= loadCities().then(j => {
      let names = null; try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* codes will do */ }
      const seen = {}, country = c => seen[c] ||= (names?.of(c) || c).replace('Myanmar (Burma)', 'Myanmar').replace('Türkiye', 'Turkey').replace(' - ', ', ');
      this.list = j.cities.map(([name, cc, region, lat, lon, z, pop]) => ({ name, region: region === name ? '' : region, country: country(cc), lat, lon, zone: j.zones[z], pop, key: plain(name) + ' ' + plain(ALSO[name] || ''), whole: plain(`${name} ${region} ${country(cc)} ${ALSO[name] || ''}`) }));
      return this;
    });
  }
  search(text, near, max = 7) {
    const q = plain(text).replace(/,/g, ' ').trim(); if (!q || !this.list) return []; const words = q.split(/\s+/), hits = [];
    for (const p of this.list) {
      let s = 0; if (p.key.startsWith(q)) s = 100; else if (p.key.split(/[\s(-]+/).some(w => w.startsWith(words[0]))) s = 60; else if (p.whole.split(/[\s(-]+/).some(w => w.startsWith(words[0]))) s = 20; else continue;
      if (words.length > 1 && !words.every(w => p.whole.includes(w))) continue;
      s += Math.log10(p.pop + 1) * 9; if (p.key.trim() === q) s += 22; if (near && p.country === near.country) s += 10; hits.push([s, p]);
    }
    return hits.sort((a, b) => b[0] - a[0]).slice(0, max).map(h => h[1]);
  }
  nearest(lat, lon) {
    let best = null, d = 1e9; const c = Math.cos(lat * Math.PI / 180);
    for (const p of this.list || []) { const dl = ((p.lon - lon + 540) % 360 - 180) * c, e = Math.hypot(p.lat - lat, dl) * 111; if (e < d) { d = e; best = p; } }
    return best && { place: best, km: d };
  }
  /** A place from bare coordinates: clock time borrowed from the nearest town, or from the Sun when there is none within 500 km. */
  fromCoordinates(lat, lon) {
    const n = this.nearest(lat, lon), here = `${Math.abs(lat).toFixed(3)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(3)}° ${lon < 0 ? 'W' : 'E'}`;
    if (n && n.km < 500) return { name: here, region: '', country: '', lat, lon, zone: n.place.zone, clock: n.place.name };
    return { name: here, region: '', country: '', lat, lon, zone: 'UTC' + (lon < 0 ? '-' : '+') + Math.abs(Math.round(lon / 15)), clock: '' };
  }
}
export const places = new Places();
export const pack = p => ({ name: p.name, region: p.region || '', country: p.country || '', lat: p.lat, lon: p.lon, zone: p.zone, ...(p.clock ? { clock: p.clock } : {}) });
export const placeLine = p => [p.name, p.region || (p.country !== p.name ? p.country : '')].filter(Boolean).join(', ');
export const placeFull = p => [p.name, p.region, p.country !== p.name ? p.country : ''].filter(Boolean).join(', ');
/** "49.25, -123.1" or "34.2 N 72.05 E" to numbers. */
export function parseCoordinates(t) {
  const m = /^\s*([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i.exec(t); if (!m) return null;
  let lat = +m[1], lon = +m[3]; if (/s/i.test(m[2] || '')) lat = -Math.abs(lat); if (/w/i.test(m[4] || '')) lon = -Math.abs(lon);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
export function sayCoordinates(p) {
  const f = (v, a, b) => { const t = Math.round(Math.abs(v) * 60), d = Math.floor(t / 60); return `${d}°\u200a${String(t % 60).padStart(2, '0')}′\u200a${v < 0 ? b : a}`; };
  return `${f(p.lat, 'N', 'S')}  ${f(p.lon, 'E', 'W')}`;
}
