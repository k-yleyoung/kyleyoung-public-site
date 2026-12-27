// Small rewards for driving well while you are just driving: close passes in traffic and clean fast stretches (slides
// have the drift chain in drive-dynamics.js, jumps have stunt-jumps.js). A pure state machine: no DOM, no renderer, no
// clock. The comfort setting "Driving bonuses" switches all of them off (drive-play.js).
export const REWARD = Object.freeze({
  gap: .95,          // m between the two cars for a near miss
  closing: 17,       // m/s past each other
  wait: .5,          // s without a touch before it counts
  chain: 5,          // s to the next one for it to add up
  most: 5,           // the longest chain that still adds
  same: 12,          // s before the same car counts again
  fast: 20.1,        // m/s (45 mph) that count as fast...
  slow: 15.6,        // ...and below 35 mph for...
  pause: 2.5,        // ...this many seconds ends the stretch
  first: 804.7,      // m, half a mile; then every whole mile
  mile: 1609.34,
});

export class DriveRewards {
  constructor() { this.reset(); }

  reset() {
    this.pending = null;
    this.chain = 0; this.chainTime = 0;
    this.metres = 0; this.next = REWARD.first; this.idle = 0; this.off = 0;
    this.shown = null; this.shownFor = 0;
    this.last = null; this.lastFor = 0;
  }

  /** The stretch and the chain are over: something was hit, the car was left or put elsewhere. */
  break() { this.pending = null; this.chain = 0; this.chainTime = 0; this.metres = 0; this.next = REWARD.first; this.idle = 0; this.off = 0; }

  /**
   * @param {object} v the car after its step @param {number} dt seconds
   * @param {{near?: object[], impact?: number, road?: boolean}} seen what drive-passes.js reported, the hardest hit of
   *   this frame (m/s) and whether the car is on a street
   * @returns {null|{type:'near', chain:number, gap:number, boost:number, pay:number}|{type:'clean', miles:number, boost:number, pay:number}}
   */
  step(v, dt, { near = [], impact = 0, road = true } = {}) {
    if (!(dt > 0) || !v) return null;
    if (this.shownFor > 0 && (this.shownFor -= dt) <= 0) this.shown = null;
    if (this.lastFor > 0 && (this.lastFor -= dt) <= 0) this.last = null;
    if (this.chainTime > 0 && (this.chainTime -= dt) <= 0) this.chain = 0;
    if (v.wrecked || impact > 1.5) { this.break(); return null; }
    for (const p of near) {
      // Only cars that are being driven: a row of parked ones is not a near miss.
      if (p.kind !== 'car' || p.gap > REWARD.gap || p.closing < REWARD.closing || p.speed < 3 || p.object === this.last) continue;
      this.pending = { gap: p.gap, wait: REWARD.wait };
      this.last = p.object; this.lastFor = REWARD.same;
    }
    const speed = Math.hypot(v.speed || 0, v.lat || 0);
    if (this.pending && (this.pending.wait -= dt) <= 0) {
      const { gap } = this.pending;
      this.pending = null;
      this.chain = Math.min(REWARD.most, this.chain + 1);
      this.chainTime = REWARD.chain;
      return this.#show({ type: 'near', chain: this.chain, gap, boost: .06 * this.chain, pay: 5 * this.chain });
    }
    this.idle = speed < REWARD.slow ? this.idle + dt : 0;
    this.off = road || v.air > 0 ? 0 : this.off + dt;
    if (this.idle > REWARD.pause || this.off > .6) { this.metres = 0; this.next = REWARD.first; return null; }
    if (speed >= REWARD.fast) this.metres += speed * dt;
    if (this.metres < this.next) return null;
    const miles = this.next / REWARD.mile, whole = Math.round(miles);
    this.next = miles < .9 ? REWARD.mile : this.next + REWARD.mile;
    return this.#show({ type: 'clean', miles: miles < .9 ? .5 : whole, boost: .25, pay: miles < .9 ? 10 : Math.min(40, 20 * whole) });
  }

  #show(event) {
    this.shown = event;
    this.shownFor = event.type === 'near' ? 1.5 : 2.6;
    return event;
  }

  /** What the small readout under the speed says about it (hud-roam.js setDrift), or null. */
  view() {
    const e = this.shown;
    if (!e) return null;
    return e.type === 'near' ? { tone: 'live', text: e.chain > 1 ? `Near miss ×${e.chain}` : 'Near miss', sub: `${(e.gap * 3.28084).toFixed(1)} ft`, progress: Math.max(0, this.chainTime / REWARD.chain) }
      : { tone: 'bank', text: 'Clean run', sub: e.miles === .5 ? 'half a mile' : e.miles === 1 ? '1 mile' : `${e.miles} miles`, progress: 0 };
  }
}
