// A wheel that has come off a car (crash-damage.js): it leaves with the car's speed, bounces, rolls on, leans over and
// falls flat. vehicles-view.js draws it in the place the car's own wheel had in the batch, so it costs no draw call.
const G = 9.81;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class LooseWheel {
  /** World position of its middle, velocity (m/s), radius and width (m), and the side of the car it was on (-1, 1). */
  constructor(x, y, z, vx, vy, vz, radius, width, side = 1) {
    Object.assign(this, { x, y, z, vx, vy, vz, radius, width, side, yaw: Math.atan2(vx, -vz), lean: 0, leanRate: 0, spin: 0, rest: false, floor: y - radius });
  }

  /** Height of its middle above the ground at this lean. */
  get stand() { return this.radius * Math.abs(Math.cos(this.lean)) + this.width / 2 * Math.abs(Math.sin(this.lean)); }

  /** @param {number} dt seconds @param {(x, z, y) => number} [groundAt] @param {(x, z) => boolean} [wallAt] */
  step(dt, groundAt = null, wallAt = null) {
    if (this.rest || !(dt > 0)) return;
    const n = Math.min(6, Math.ceil(dt * 60)), h = Math.min(dt, .1) / n;
    for (let i = 0; i < n && !this.rest; i++) this.#move(h, groundAt, wallAt);
  }

  #move(h, groundAt, wallAt) {
    const nx = this.x + this.vx * h, nz = this.z + this.vz * h;
    if (wallAt?.(nx, nz)) { this.vx *= -.35; this.vz *= -.35; } else { this.x = nx; this.z = nz; }
    const under = groundAt ? groundAt(this.x, this.z, this.y) : this.floor;
    const floor = Number.isFinite(under) ? under : this.floor, slope = (floor - this.floor) / h;
    this.floor = floor;
    this.vy -= G * h;
    this.y += this.vy * h;
    let speed = Math.hypot(this.vx, this.vz);
    const low = floor + this.stand, down = this.y <= low;
    if (down) {
      this.y = low;
      this.vy = this.vy < -1.1 ? -.45 * this.vy : clamp(slope, -4, 4);
      const flat = Math.abs(this.lean) > 1.2;
      // Rolling costs little, sliding on its side a lot; a slope feeds or eats the speed.
      const left = Math.max(0, speed - (flat ? 6.5 : .9) * h - (flat ? 0 : G * clamp(slope / Math.max(2, speed), -.3, .3) * h));
      if (speed > 0) { this.vx *= left / speed; this.vz *= left / speed; }
      speed = left;
      if (!flat) {
        // Upright while it is quick; below a brisk walk it leans further and further and turns as it goes down.
        const topple = clamp((3.4 - speed) / 3.4, 0, 1);
        this.leanRate += ((topple ? topple * 5 * (Math.sign(this.lean) || this.side) : -30 * this.lean) - (topple ? 0 : 3) * this.leanRate) * h;
        const turn = Math.sin(this.lean) * 1.6 * h, c = Math.cos(turn), s = Math.sin(turn);
        [this.vx, this.vz] = [this.vx * c - this.vz * s, this.vx * s + this.vz * c];
      } else if (speed < .06 && Math.abs(this.vy) < .5) this.rest = true;
    }
    this.lean += this.leanRate * h;
    if (Math.abs(this.lean) >= Math.PI / 2) { this.lean = Math.sign(this.lean) * Math.PI / 2; this.leanRate = 0; }
    if (speed > .2 && Math.abs(this.lean) < 1.2) this.yaw = Math.atan2(this.vx, -this.vz);
    this.spin = (this.spin + speed / this.radius * Math.cos(this.lean) * h) % (Math.PI * 2);
  }
}
