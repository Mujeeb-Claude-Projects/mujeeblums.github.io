// Loading and unpacking the bundled data.

const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const shorts = b64 => new Int16Array(bytes(b64).buffer);
const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r.json(); };

function unpackStars(j) { return { pos: shorts(j.pos), pm: j.pm ? shorts(j.pm) : null, mag: shorts(j.mag), bv: bytes(j.bv) }; }
export const loadStars = async () => unpackStars(await json('data/stars.json'));
export const loadFaintStars = async () => unpackStars(await json('data/stars-faint.json'));

export async function loadImage(url) {
  const img = new Image(); img.decoding = 'async'; img.src = url; await img.decode().catch(() => new Promise((ok, no) => { if (img.complete && img.naturalWidth) ok(); img.onload = ok; img.onerror = no; })); return img;
}
export function pixels(img) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data;
}
/** The twilight table must come through untouched, so it is unpacked without any colour management. */
export async function loadTwilight() {
  const blob = await (await fetch('data/twilight.png')).blob(); let src;
  try { src = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { src = await loadImage('data/twilight.png'); }
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
  return new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
}
export const loadStarInfo = () => json('data/star-info.json');
export const loadCities = () => json('data/cities.json');
export const loadFigures = () => json('data/figures.json');
