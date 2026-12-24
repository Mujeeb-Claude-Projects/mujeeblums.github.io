// The little sun in the corner. A tap makes it beam; holding it for two seconds opens one short note for the grown-up.
export class GrownUp {
  constructor({ sound, onAgain, onSun }) {
    this.sun = document.getElementById('sun'); this.ring = document.getElementById('ring'); this.hint = document.getElementById('hint'); this.card = document.getElementById('card'); this.mute = document.getElementById('mute');
    let raf = 0, held = 0, prev = 0; const HOLD = 2000;
    // count only time the page was really awake, so a short tap during a slow frame never opens the note
    const tick = () => { const now = performance.now(); held += Math.min(250, now - prev); prev = now; const u = Math.min(1, held / HOLD); this.ring.style.strokeDashoffset = String(289 * (1 - u)); if (u < 1) raf = requestAnimationFrame(tick); else { end(); this.open(); } };
    const begin = e => { e.preventDefault(); cancelAnimationFrame(raf); held = 0; prev = performance.now(); this.sun.classList.add('held'); onSun(); raf = requestAnimationFrame(tick); };
    const end = () => { cancelAnimationFrame(raf); this.ring.style.strokeDashoffset = '289'; this.sun.classList.remove('held'); };
    this.sun.addEventListener('pointerdown', begin); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) this.sun.addEventListener(n, end); this.sun.addEventListener('contextmenu', e => e.preventDefault());
    this.sun.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.open(); } });
    const label = () => { this.mute.textContent = sound.muted ? 'Turn sound on' : 'Turn sound off'; }; label();
    this.mute.addEventListener('click', () => { sound.wake(); sound.setMuted(!sound.muted); label(); });
    document.getElementById('again').addEventListener('click', () => { this.close(); onAgain(); }); document.getElementById('back').addEventListener('click', () => this.close());
    this.card.addEventListener('pointerdown', e => { if (e.target === this.card) this.close(); }); addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); });
  }
  open() { this.card.hidden = false; this.isOpen = true; document.getElementById('back').focus({ preventScroll: true }); }
  close() { this.card.hidden = true; this.isOpen = false; }
  showHint(on) { this.hint.classList.toggle('off', !on); }
}
