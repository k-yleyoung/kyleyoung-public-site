// Small rewards for driving well while you are just driving: close passes in traffic, clean fast stretches, and wheelies
// and stoppies on two wheels (slides have the drift chain in drive-dynamics.js, jumps have stunt-jumps.js). A pure state
// machine: no DOM, no renderer, no clock. The comfort setting "Driving bonuses" switches all of them off (drive-play.js).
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
  lift: .12,         // rad a wheel is up before it counts...
  down: .4,          // ...and s back on the road without a fall
  wheelie: 15, stoppie: 4, // m, the shortest that count
});

export class DriveRewards {
  constructor() { this.longest = { 1: 0, [-1]: 0 }; this.reset(); } // the longest wheelie and stoppie so far, m

  reset() {
    this.pending = null;
    this.chain = 0; this.chainTime = 0;
    this.metres = 0; this.next = REWARD.first; this.idle = 0; this.off = 0;
    this.shown = null; this.shownFor = 0;
    this.last = null; this.lastFor = 0;
    this.up = 0; this.upMetres = 0; this.settled = 0; // which wheel is in the air (1 front, -1 rear), how far, and s since it came down
  }

  /** The stretch and the chain are over: something was hit, the car was left or put elsewhere. */
  break() { this.pending = null; this.chain = 0; this.chainTime = 0; this.metres = 0; this.next = REWARD.first; this.idle = 0; this.off = 0; this.up = 0; this.upMetres = 0; }

  /**
   * @param {object} v the car after its step @param {number} dt seconds
   * @param {{near?: object[], impact?: number, road?: boolean}} seen what drive-passes.js reported, the hardest hit of
   *   this frame (m/s) and whether the car is on a street
   * @returns {null|{type:'near', chain:number, gap:number, boost:number, pay:number}|{type:'clean', miles:number, boost:number, pay:number}
   *   |{type:'lift', way:1|-1, metres:number, best:boolean, boost:number, pay:number}}
   */
  step(v, dt, { near = [], impact = 0, road = true } = {}) {
    if (!(dt > 0) || !v) return null;
    if (this.shownFor > 0 && (this.shownFor -= dt) <= 0) this.shown = null;
    if (this.lastFor > 0 && (this.lastFor -= dt) <= 0) this.last = null;
    if (this.chainTime > 0 && (this.chainTime -= dt) <= 0) this.chain = 0;
    if (v.wrecked || v.spill || v.fallen || impact > 1.5) { this.break(); return null; }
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
    const lifted = this.#lift(v, speed, dt);
    if (lifted) return lifted;
    this.idle = speed < REWARD.slow ? this.idle + dt : 0;
    this.off = road || v.air > 0 ? 0 : this.off + dt;
    if (this.idle > REWARD.pause || this.off > .6) { this.metres = 0; this.next = REWARD.first; return null; }
    if (speed >= REWARD.fast) this.metres += speed * dt;
    if (this.metres < this.next) return null;
    const miles = this.next / REWARD.mile, whole = Math.round(miles);
    this.next = miles < .9 ? REWARD.mile : this.next + REWARD.mile;
    return this.#show({ type: 'clean', miles: miles < .9 ? .5 : whole, boost: .25, pay: miles < .9 ? 10 : Math.min(40, 20 * whole) });
  }

  /** One wheel in the air: how far it is held, told once it is down again and the rider still on. */
  #lift(v, speed, dt) {
    const way = Math.abs(v.wheelie || 0) > REWARD.lift && !(v.air > 0) ? Math.sign(v.wheelie) : 0;
    if (way) {
      if (this.up !== way) this.upMetres = 0;
      this.up = way; this.settled = 0;
      this.upMetres += speed * dt;
      return null;
    }
    if (!this.up || (this.settled += dt) < REWARD.down) return null;
    const front = this.up > 0, metres = this.upMetres, before = this.longest[this.up];
    this.up = 0; this.upMetres = 0;
    if (metres < (front ? REWARD.wheelie : REWARD.stoppie)) return null;
    this.longest[front ? 1 : -1] = Math.max(metres, before);
    return this.#show({ type: 'lift', way: front ? 1 : -1, metres, best: before > 0 && metres > before, boost: front ? Math.min(.3, metres / 300) : .15, pay: front ? Math.min(25, 5 * Math.floor(metres / 15)) : Math.min(15, 5 * Math.floor(metres / 4)) });
  }

  #show(event) {
    this.shown = event;
    this.shownFor = event.type === 'near' ? 1.5 : 2.6;
    return event;
  }

  /** What the small readout under the speed says about it (hud-roam.js setDrift), or null. */
  view() {
    const e = this.shown;
    if (this.up && this.upMetres > (this.up > 0 ? 6 : 1.5)) return { tone: 'live', text: this.up > 0 ? 'Wheelie' : 'Stoppie', sub: `${Math.round(this.upMetres * 3.28084)} ft`, progress: Math.min(1, this.upMetres / Math.max(this.longest[this.up], this.up > 0 ? 60 : 10)) };
    if (!e) return null;
    if (e.type === 'lift') return { tone: 'bank', text: `${e.best ? 'Best ' : ''}${e.way > 0 ? 'wheelie' : 'stoppie'}`.replace(/^./, (c) => c.toUpperCase()), sub: `${Math.round(e.metres * 3.28084)} ft`, progress: 0 };
    return e.type === 'near' ? { tone: 'live', text: e.chain > 1 ? `Near miss ×${e.chain}` : 'Near miss', sub: `${(e.gap * 3.28084).toFixed(1)} ft`, progress: Math.max(0, this.chainTime / REWARD.chain) }
      : { tone: 'bank', text: 'Clean run', sub: e.miles === .5 ? 'half a mile' : e.miles === 1 ? '1 mile' : `${e.miles} miles`, progress: 0 };
  }
}
