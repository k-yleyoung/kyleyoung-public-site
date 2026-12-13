// Bloody footprints and tyre tracks. Anyone who walks or drives through a wet pool carries the
// blood onward: shoe prints that alternate left and right, a pair of tread marks behind a car,
// each fainter than the last until the soles or tyres run dry (about ten steps on foot, twenty
// metres or so on tyres). HitEffects (hit-effects.js) owns the marks; this only decides where
// they go. Checks run ten times a second against the few wet pools, and nothing allocates once
// a walker has been seen.

const CHECK = .1; // seconds between pool checks
const STEP = .7; // metres from one footprint to the next (alternating feet)
const FOOT_KEEP = .8; // strength kept from one print to the next
const TYRE_STEP = .6; // metres between tread segments
const TYRE_KEEP = .92; // per segment: dry after about 18 m
const DRY = .08; // below this strength nothing more is printed
const MAX_WALKERS = 48;
const STILL = 8; // s without moving or treading in a pool: a carrier that left the game (despawned) lets go of its slot

const finite = (o) => o && Number.isFinite(o.x) && Number.isFinite(o.z);

export class GoreTracks {
  /**
   * @param {{place: (kind: 'print'|'tyre', x: number, z: number, y: number, angle: number,
   *   strength: number, tile: number, time: number) => void, pools: (out: number[]) => number,
   *   walkers?: () => Iterable<object>, vehicles?: () => Iterable<object>, player?: () => object|null,
   *   dims?: (v: object) => {length: number, width: number}}} o
   *   pools writes wet pools as flat [x, z, radius, y, ...] and returns how many.
   */
  constructor({ place, pools, walkers = null, vehicles = null, player = null, dims = null }) {
    this.place = place;
    this.poolsOf = pools;
    this.walkersOf = walkers;
    this.vehiclesOf = vehicles;
    this.playerOf = player;
    this.dimsOf = dims;
    this.pools = new Float32Array(4 * 64);
    this.poolCount = 0;
    this.carriers = new Map(); // walker or vehicle -> state
    this.spare = [];
    this.checkAt = 0;
    this.box = [0, 0, 0, 0];
  }

  get count() { return this.carriers.size; }

  update(time) {
    if (!Number.isFinite(time)) return;
    if (time >= this.checkAt) {
      this.checkAt = time + CHECK;
      this.poolCount = Math.min(64, this.poolsOf(this.pools) | 0);
      if (this.poolCount) this.#soak(time);
    }
    if (this.carriers.size) this.#walk(time);
  }

  // Who is standing or rolling in a wet pool right now: they pick up blood.
  #soak(time) {
    const P = this.pools, n = this.poolCount, box = this.box;
    box[0] = box[1] = Infinity; box[2] = box[3] = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = P[i * 4], z = P[i * 4 + 1], r = P[i * 4 + 2];
      box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], z - r);
      box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], z + r);
    }
    const player = this.playerOf?.();
    if (finite(player) && player.mode !== 'down' && player.mode !== 'vehicle' && player.state !== 'down') this.#check(player, 'foot', 0, time);
    const walkers = this.walkersOf?.();
    if (walkers) {
      for (const q of walkers) {
        if (!finite(q) || q.state === 'down' || q.state === 'gone' || q.dead || q._hard || q.seated) continue;
        this.#check(q, 'foot', 0, time);
      }
    }
    const vehicles = this.vehiclesOf?.();
    if (vehicles) for (const v of vehicles) if (finite(v) && v.kind !== 'heli') this.#check(v, 'tyre', this.dimsOf?.(v)?.width ?? 1.8, time);
  }

  #check(o, kind, width, time) {
    const box = this.box, pad = kind === 'tyre' ? width * .5 : .15;
    if (o.x < box[0] - pad || o.x > box[2] + pad || o.z < box[1] - pad || o.z > box[3] + pad) return;
    const P = this.pools;
    for (let i = 0; i < this.poolCount; i++) {
      const dx = o.x - P[i * 4], dz = o.z - P[i * 4 + 1], r = P[i * 4 + 2] + pad;
      if (dx * dx + dz * dz > r * r) continue;
      let c = this.carriers.get(o);
      if (!c) {
        if (this.carriers.size >= MAX_WALKERS) return;
        c = this.spare.pop() ?? { kind, load: 0, x: 0, z: 0, travel: 0, foot: 0, inside: 0, y: 0, width: 0, seen: 0, moved: 0 };
        c.kind = kind; c.x = o.x; c.z = o.z; c.travel = 0; c.foot = 0; c.width = width; c.moved = time;
        this.carriers.set(o, c);
      }
      c.load = 1;
      c.inside = time + CHECK * 1.5; // no prints while still standing in the pool
      c.y = P[i * 4 + 3];
      c.seen = time;
      return;
    }
  }

  #walk(time) {
    for (const [o, c] of this.carriers) {
      const gone = !finite(o) || o.state === 'gone' || (c.kind === 'foot' && (o.state === 'down' || o.mode === 'vehicle'));
      const dx = gone ? 0 : o.x - c.x, dz = gone ? 0 : o.z - c.z, d = Math.hypot(dx, dz);
      if (gone || d > 6 || c.load < DRY || time - Math.max(c.moved, c.seen) > STILL) { this.#drop(o, c); continue; }
      if (d < 1e-4) continue;
      c.moved = time;
      const step = c.kind === 'tyre' ? TYRE_STEP : STEP;
      c.travel += d;
      const ux = dx / d, uz = dz / d, angle = Math.atan2(uz, ux);
      if (time < c.inside) { c.x = o.x; c.z = o.z; c.travel = Math.min(c.travel, step * .7); continue; }
      while (c.travel >= step && c.load >= DRY) {
        c.travel -= step;
        // Where along this frame's move the print falls.
        const back = c.travel;
        const x = o.x - ux * back, z = o.z - uz * back;
        if (c.kind === 'tyre') {
          // Both rear tyres, a little behind the car's middle.
          const half = Math.max(.5, c.width * .5 - .22), rx = -uz * half, rz = ux * half;
          const bx = x - ux * 1.1, bz = z - uz * 1.1;
          const tile = c.load > .45 ? 2 : 3;
          this.place('tyre', bx + rx, bz + rz, c.y, angle, c.load, tile, time);
          this.place('tyre', bx - rx, bz - rz, c.y, angle, c.load, tile, time);
          c.load *= TYRE_KEEP;
        } else {
          // Right and left feet a hand's width either side of the line of travel.
          c.foot ^= 1;
          const side = c.foot ? .095 : -.095;
          this.place('print', x - uz * side, z + ux * side, c.y, angle, c.load, c.foot ? 0 : 1, time);
          c.load *= FOOT_KEEP;
        }
      }
      c.x = o.x; c.z = o.z;
    }
  }

  #drop(o, c) {
    this.carriers.delete(o);
    this.spare.push(c);
  }

  clear() {
    for (const [o, c] of this.carriers) this.#drop(o, c);
    this.poolCount = 0;
  }
}
