// What the car theft shows besides the people: cubes of broken side glass that spray, bounce and lie glittering on
// the road, sparks from bared ignition wires, paint mist round a car in the body shop (all in the town's one particle
// system, effect-particles.js), and the on-screen progress cue while hotwiring or respraying.
import { FX } from './effect-particles.js';
import { strikeSparks } from './effect-recipes.js';

export class TheftView {
  /** @param {object} roam the Roam game (roam.combatFx, roam.hud) */
  constructor(roam) {
    this.roam = roam;
    this.cueEl = null;
    this.cueShown = false;
    this.rng = Math.random;
    this.tint = { hex: -1, rgb: [0, 0, 0] };
  }

  get particles() { return this.roam.combatFx?.outdoors ?? null; }

  /**
   * A side window bursting: most of it falls into the car, a share sprays out over the sill and road.
   * @param {[number, number, number]} at window centre
   * @param {[number, number]} out unit vector away from the car
   * @param {[number, number]} along unit vector along the car (forward)
   * @param {number} floor ground height
   */
  glass(at, out, along, floor) {
    const P = this.particles, rng = this.rng, time = this.roam.time;
    if (!P) return;
    for (let k = 0, n = P.tier === 'low' ? 60 : 110; k < n; k++) {
      const u = (rng() - .5) * .8, h = (rng() - .5) * .34, inward = rng() < .4;
      const push = inward ? -(0.3 + rng() * 1.2) : 0.35 + rng() * 2.1, side = (rng() - .5) * 1.4, v = 0.8 + rng() * 0.2;
      P.emit(FX.GLINT, at[0] + along[0] * u + out[0] * .03, at[1] + h, at[2] + along[1] * u + out[1] * .03, out[0] * push + along[0] * side, 0.2 + rng() * 1.6, out[1] * push + along[1] * side,
        time, inward ? 0.5 : 6 + rng() * 6, 0.004 + rng() * 0.005, 0.004, 9.8, 0.2, 0.62 * v, 0.74 * v, 0.72 * v, 0.9, rng(), inward ? at[1] - 0.3 : floor + 0.004);
    }
  }

  /** A few sparks from the ignition wires at `at`, thrown out toward `out`. */
  sparks(at, out, count = 7) {
    const P = this.particles;
    if (P) strikeSparks(P, this.rng, at[0], at[1], at[2], out[0] * 1.9, 0.6, out[1] * 1.9, 1.8, count, this.roam.time, at[1] - 0.8);
  }

  /** A puff of paint mist from a spray gun at `at`, drifting off along `out`, in `colour` (0xRRGGBB). */
  mist(at, out, colour, count = 3) {
    const P = this.particles, rng = this.rng, { tint } = this;
    if (!P) return;
    if (tint.hex !== colour) {
      tint.hex = colour;
      for (let k = 0; k < 3; k++) tint.rgb[k] = ((colour >> (16 - 8 * k) & 255) / 255) ** 2.2;
    }
    const [r, g, b] = tint.rgb;
    for (let k = 0; k < count; k++) {
      const sp = 0.3 + rng() * 0.6;
      P.emit(FX.PUFF, at[0] + (rng() - .5) * .5, at[1] + (rng() - .5) * .4, at[2] + (rng() - .5) * .5, out[0] * sp + (rng() - .5) * .3, 0.1 + rng() * 0.25, out[1] * sp + (rng() - .5) * .3,
        this.roam.time, 1.4 + rng() * 1.6, 0.14 + rng() * 0.1, 0.55 + rng() * 0.35, 0.05, 1.6, r, g, b, 0.16, rng(), undefined, 1, 0, 1, 0.4);
    }
  }

  /** The hotwiring cue: a label and a bar, or hidden with `progress` null. */
  cue(label, progress) {
    if (progress == null) {
      if (this.cueShown && this.cueEl) { this.cueEl.hidden = true; this.cueShown = false; }
      return;
    }
    const el = this.#cue();
    if (!el) return;
    if (!this.cueShown) { el.hidden = false; this.cueShown = true; }
    if (this._label !== label) { this._label = label; this.labelEl.textContent = label; }
    const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
    if (this._pct !== pct) { this._pct = pct; this.fillEl.style.transform = `scaleX(${pct / 100})`; el.setAttribute('aria-valuenow', String(pct)); }
  }

  #cue() {
    if (this.cueEl) return this.cueEl;
    const doc = globalThis.document;
    if (!doc?.createElement) return null;
    if (!doc.getElementById('car-theft-style')) {
      const style = doc.createElement('style');
      style.id = 'car-theft-style';
      style.textContent = `
.ct-cue { position: absolute; left: 50%; bottom: 23%; transform: translateX(-50%); min-width: 210px; padding: 8px 12px 10px;
  border-radius: 10px; background: rgba(12, 16, 20, .72); color: #f1efe8; font: 600 13px/1.2 system-ui, sans-serif;
  letter-spacing: .02em; text-align: center; pointer-events: none; box-shadow: 0 2px 14px rgba(0,0,0,.35); z-index: 5; }
.ct-cue[hidden] { display: none; }
.ct-cue .ct-label { display: block; margin-bottom: 7px; }
.ct-cue .ct-track { display: block; height: 6px; border-radius: 3px; background: rgba(255,255,255,.16); overflow: hidden; }
.ct-cue .ct-fill { display: block; height: 100%; width: 100%; transform-origin: 0 50%; transform: scaleX(0);
  background: linear-gradient(90deg, #f6b048, #ffe08a); }`;
      doc.head?.appendChild(style);
    }
    const el = doc.createElement('div');
    el.className = 'ct-cue';
    el.hidden = true;
    el.setAttribute('role', 'progressbar');
    el.setAttribute('aria-valuemin', '0');
    el.setAttribute('aria-valuemax', '100');
    this.labelEl = doc.createElement('span');
    this.labelEl.className = 'ct-label';
    const track = doc.createElement('span');
    track.className = 'ct-track';
    this.fillEl = doc.createElement('span');
    this.fillEl.className = 'ct-fill';
    track.appendChild(this.fillEl);
    el.append(this.labelEl, track);
    (this.roam.hud?.root ?? doc.body)?.appendChild(el);
    this.cueEl = el;
    return el;
  }
}
