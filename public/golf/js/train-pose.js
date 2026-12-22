// Where every car, truck and coupler of a train is, from the front coupler's progress along a route.
// Pure: no DOM, no three.js. Each car rides on its two trucks: the trucks follow the rails, the body spans the
// chord between their centre pins, so long cars overhang curves the way real ones do.
import { CAR } from './train-consist.js';
import { hypot } from './object-shape.js';

const COUPLER_REACH = 0.94; // draft gear pivot to the knuckle face

/**
 * Poses for one train. Arrays are per car (index 0 leads); trucks are two per car (front, rear).
 * Headings are of the direction of travel (0 north, + east), pitch + nose up, roll + left side up.
 */
export class TrainBody {
  constructor(consist) {
    this.consist = consist;
    const n = consist.cars.length;
    this.count = n;
    this.x = new Float64Array(n); this.y = new Float32Array(n); this.z = new Float64Array(n);
    this.heading = new Float32Array(n); this.pitch = new Float32Array(n); this.roll = new Float32Array(n);
    this.s = new Float64Array(n); // route s of the car centre
    this.front = new Float64Array(n); // progress of the front coupler face
    this.tx = new Float64Array(n * 2); this.ty = new Float32Array(n * 2); this.tz = new Float64Array(n * 2);
    this.th = new Float32Array(n * 2); this.tr = new Float32Array(n * 2); this.ts = new Float64Array(n * 2);
    this.curv = new Float32Array(n);
    this.inside = new Uint8Array(n);
    this.speed = 0;
    this.accel = 0;
    this.dir = 1;
    this.path = null;
    this._at = {};
    this.prev = null; // last poses, for carrying riders
  }

  /** Copy the current poses into `prev` (x, y, z, heading per car). */
  remember() {
    const n = this.count;
    const p = this.prev ??= { x: new Float64Array(n), y: new Float32Array(n), z: new Float64Array(n), heading: new Float32Array(n), valid: false };
    p.x.set(this.x); p.y.set(this.y); p.z.set(this.z); p.heading.set(this.heading);
    p.valid = true;
    return p;
  }

  /**
   * @param {import('./train-track.js').RailPath} path
   * @param {number} dir +1 when travel runs with increasing route s
   * @param {number} pFront progress of the front coupler (route s when dir is +1, length - s when -1)
   * @param {Float32Array|null} slack per coupling (metres, + stretched)
   */
  update(path, dir, pFront, slack, speed = 0, accel = 0) {
    this.path = path;
    this.dir = dir;
    this.speed = speed;
    this.accel = accel;
    const cars = this.consist.cars, L = path.length, at = this._at;
    const sOf = (p) => dir > 0 ? p : L - p;
    const turn = dir > 0 ? 0 : Math.PI;
    let p = pFront;
    for (let i = 0; i < cars.length; i++) {
      const spec = CAR[cars[i].type], len = cars[i].length;
      this.front[i] = p;
      const centre = p - len / 2, half = spec.trucks / 2;
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k, s = sOf(centre + (k === 0 ? half : -half));
        path.at(s, at);
        this.tx[j] = at.x; this.ty[j] = at.y; this.tz[j] = at.z;
        this.th[j] = at.heading + turn;
        // Seen in the direction of travel, the rail on the left changes sides when running against s.
        this.tr[j] = dir > 0 ? at.roll : -at.roll;
        this.ts[j] = s;
      }
      const a = i * 2, b = a + 1;
      const dx = this.tx[a] - this.tx[b], dz = this.tz[a] - this.tz[b], dy = this.ty[a] - this.ty[b];
      const flat = hypot(dx, dz) || 1e-6;
      this.x[i] = (this.tx[a] + this.tx[b]) / 2;
      this.z[i] = (this.tz[a] + this.tz[b]) / 2;
      this.y[i] = (this.ty[a] + this.ty[b]) / 2;
      this.heading[i] = Math.atan2(dx, -dz);
      this.pitch[i] = Math.atan2(dy, flat);
      this.roll[i] = (this.tr[a] + this.tr[b]) / 2;
      this.s[i] = sOf(centre);
      path.at(this.s[i], at);
      this.curv[i] = at.curv;
      this.inside[i] = at.inside ? 1 : 0;
      p -= len + (slack ? slack[i] ?? 0 : 0);
    }
    return this;
  }

  /** World point of car i's coupler pivot at its front (end = 1) or rear (end = -1), into out [x, y, z]. */
  couplerPivot(i, end, out) {
    const len = this.consist.cars[i].length, reach = len / 2 - COUPLER_REACH;
    const h = this.heading[i], c = Math.cos(this.pitch[i]);
    const fx = Math.sin(h) * c, fy = Math.sin(this.pitch[i]), fz = -Math.cos(h) * c;
    out[0] = this.x[i] + fx * reach * end;
    out[1] = this.y[i] + fy * reach * end + 0.876;
    out[2] = this.z[i] + fz * reach * end;
    return out;
  }

  /** The car whose footprint holds (x, z), within `pad` metres: its index, or -1. Also its local frame in out. */
  carAt(x, z, pad = 0, out = null, from = 0, to = this.count) {
    for (let i = from; i < to; i++) {
      const len = this.consist.cars[i].length;
      const dx = x - this.x[i], dz = z - this.z[i];
      if (Math.abs(dx) > len && Math.abs(dz) > len) continue;
      const h = this.heading[i], fx = Math.sin(h), fz = -Math.cos(h);
      const along = dx * fx + dz * fz, across = dx * -fz + dz * fx;
      const w = CAR[this.consist.cars[i].type].width / 2;
      if (Math.abs(along) <= len / 2 - 0.25 + pad && Math.abs(across) <= w + pad) {
        if (out) { out.along = along; out.across = across; out.index = i; }
        return i;
      }
    }
    return -1;
  }

  /** Index range of cars whose centres lie within `range` metres of (x, z), as [from, to), or null. */
  near(x, z, range) {
    let from = -1, to = -1;
    for (let i = 0; i < this.count; i++) {
      const reach = range + this.consist.cars[i].length / 2;
      if (Math.abs(this.x[i] - x) < reach && Math.abs(this.z[i] - z) < reach) {
        if (from < 0) from = i;
        to = i + 1;
      }
    }
    return from < 0 ? null : [from, to];
  }
}

/**
 * The top surface a person can stand on, in a car's own frame (across: metres right of the centreline, along:
 * metres forward of the centre), or -Infinity where there is nothing to stand on. Heights are above the rail top.
 * Ends without a platform drop to the coupler.
 */
export function deckHeight(car, across, along) {
  const spec = CAR[car.type], half = car.length / 2, w = spec.width / 2;
  const a = car.type === 'loco' && car.reverse ? -along : along;
  const x = Math.abs(across), end = half - Math.abs(a);
  if (x > w || end < 0.6) return -Infinity;
  switch (car.type) {
    case 'loco': {
      // Walkways round the long hood and the nose; the hood, cab and nose themselves are taller than a step.
      if (end < 0.95) return 1.2; // pilot steps
      const cab = a > 5.15 - 0.05 && a < 8.55 + 0.05, nose = a >= 8.55 && a < half - 1.05;
      if (cab) return 4.72;
      if (nose) return x < 1.3 ? 3.0 : 1.645;
      if (a <= 5.15 && a > -half + 0.95) return x < 1.2 ? (a < -6.2 ? 4.7 : 4.3) : 1.645;
      return 1.645;
    }
    case 'hopper': return end < 0.95 ? 1.22 : x < 1.0 ? 4.6 : 4.42;
    case 'boxcar': return end < 0.75 ? 1.18 : 4.5 + (spec.height - 4.5) * (1 - Math.min(1, x / w));
    case 'tank': {
      if (end < 1.15) return 1.22;
      const r = 1.5, cy = 2.86;
      if (x < 0.95 && Math.abs(a) < 0.95) return cy + r + 0.04;
      return x < r ? cy + Math.sqrt(r * r - x * x) : 1.3;
    }
    case 'well': {
      if (end < 2.65) return 1.4;
      const stacked = car.boxes?.[1] != null;
      if (x < 1.3 && Math.abs(a) < 8.07) return car.boxes?.[0] != null ? (stacked ? 6.14 : 3.24) : 0.34;
      return x > w - 0.15 ? 1.56 : 0.34;
    }
    case 'autorack': return end < 0.85 ? 1.15 : spec.height;
    case 'gondola': {
      if (end < 0.95) return 1.08;
      if (x > w - 0.08 || end < 1.02) return spec.height;
      return car.load === 'coil' ? 1.25 : car.load === 'scrap' ? 1.25 + 0.6 * (1 - Math.abs(a) / half) : 1.25;
    }
    default: return -Infinity;
  }
}

/** Where a climb onto a car puts you: its top for freight, the walkway for engines (car frame, like deckHeight). */
export function climbSpot(car, along) {
  switch (car.type) {
    case 'loco': return { across: car.reverse ? 1.45 : -1.45, along: Math.max(-car.length / 2 + 1.2, Math.min(4.6, along)), label: 'Climb onto the engine' };
    case 'well': return { across: 0, along: Math.max(-7.6, Math.min(7.6, along)), label: car.boxes?.[0] != null ? 'Climb onto the containers' : 'Climb into the well' };
    case 'gondola': return { across: 0, along: Math.max(-6, Math.min(6, along)), label: 'Climb into the gondola' };
    case 'tank': return { across: 0, along: 0, label: 'Climb onto the tank car' };
    default: return { across: 0, along: Math.max(-car.length / 2 + 2, Math.min(car.length / 2 - 2, along)), label: `Climb onto the ${car.type === 'autorack' ? 'autorack' : car.type === 'hopper' ? 'hopper' : 'boxcar'}` };
  }
}
