// Short visits off the sidewalk: sitting down on a bench or stool, and going in and out of shops.
// Host side only: a guest sees the walk through the ordinary positions, and works out who is sitting
// from where they stand (seatAt). No randomness of its own, so the crowd stays repeatable for a seed.
import { exitPoint } from './interiors.js';
import { SEATING } from './person-gait.js';
import { KINGDOM_DOOR, KINGDOM_FIXTURES, patioCounters, COUNTER_D } from './webster-square.js';
import { hypot } from './object-shape.js';

const { atan2, sin, cos, PI, abs, min, max } = Math;
const wrap = (a) => atan2(sin(a), cos(a));
const EMPTY = [];
const NONE = 0, PAUSE = 1; // peds.js reasons for standing

/** Real places to sit beside a sidewalk: `kind` is a SEATING entry, `heading` the way a sitter faces,
 * `via` the corners on the way in from the walk. */
function streetSeats() {
  const seats = [];
  for (const f of KINGDOM_FIXTURES) {
    // The art court's bench (kingdom-corner.js) looks north at the sculpture; stools face the counter.
    if (f.kind === 'art-court') for (const dx of [-.4, .4]) seats.push({ x: f.x + 1.6 + dx, z: f.z + 1.36, kind: 'bench', heading: 0, via: [[f.x + 5, f.z + 4.3], [f.x + 5, f.z + .75]] });
    if (f.kind === 'patio') for (const [a, b] of patioCounters(f)) {
      for (let x = a + .35; x < b - .2; x += .62) seats.push({ x, z: f.z1 - COUNTER_D / 2 - .55, kind: 'stool', heading: PI, via: [[KINGDOM_DOOR[0], f.z1 + .7], [KINGDOM_DOOR[0], f.z1 - 1.4]] });
    }
  }
  // The two concrete benches at the Jackson and Cherry entry (dec21b-sites.js), facing the street.
  for (const z of [1677.6, 1673]) for (const dz of [-.36, .36]) seats.push({ x: 40.56, z: z + dz, kind: 'bench', heading: PI / 2, via: [] });
  return Object.freeze(seats.map((s, id) => Object.freeze({ id, h: SEATING[s.kind].h, ...s })));
}
export const SEATS = streetSeats();
const SIT_REACH = .2; // someone standing still this close to a seat is sitting on it

/** The seat under someone standing still at (x, z), if any. */
export function seatAt(x, z) {
  for (const s of SEATS) if (abs(s.x - x) < SIT_REACH && abs(s.z - z) < SIT_REACH) return s;
  return null;
}

const SEAT_RANGE = 10; // how far off the walk people go for a seat
const DOOR_RANGE = 13;
const STRIDE = 1.2; // m/s off the sidewalk
const INSIDE = 1.5; // how far past the door someone goes before they are out of sight
const KINDS = new Set(['commercial', 'civic', 'church']); // where the public walks in; never a home or a school
const RISE = .8; // seconds to get up
const LOST = 90; // someone indoors with nobody near is forgotten

export class StreetVisits {
  constructor(world) {
    this.world = world;
    /** People inside a shop: {p, wait}. */
    this.indoors = [];
    this._taken = new Map(); // seat id -> the person on or on the way to it
    this._doors = new Map();
    for (const b of world?.course?.buildings ?? EMPTY) {
      if (b.closed === true || !KINDS.has(b.kind) || !(b.poly?.length > 2)) continue;
      const d = exitPoint(b); // where the player comes out, and the heading of someone leaving
      const door = { b, x: d[0], z: d[1], heading: wrap(d[2] + PI) };
      const key = (d[0] >> 4) * 65536 + (d[1] >> 4);
      if (this._doors.has(key)) this._doors.get(key).push(door);
      else this._doors.set(key, [door]);
    }
  }

  /** Doors within reach of a point, nearest first. */
  doorNear(crowd, x, z) {
    let best = DOOR_RANGE ** 2, found = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const d of this._doors.get(((x >> 4) + i) * 65536 + (z >> 4) + j) ?? EMPTY) {
        const r = (d.x - x) ** 2 + (d.z - z) ** 2;
        if (r < best && this._reach(crowd, x, z, this._outside(d))) { best = r; found = d; }
      }
    }
    return found;
  }

  _outside(d, out = .75) {
    return { x: d.x - sin(d.heading) * out, z: d.z + cos(d.heading) * out };
  }

  // Whether every leg of a way is a straight walk from the one before.
  _route(crowd, x, z, way) {
    for (const [a, b] of way) { if (!this._reach(crowd, x, z, { x: a, z: b })) return false; x = a; z = b; }
    return true;
  }

  // A straight walk that keeps out of the road, walls, parked cars and planters.
  _reach(crowd, x, z, to) {
    if (!crowd._clearLine(x, z, to.x, to.z)) return false;
    const n = max(1, Math.ceil(hypot(to.x - x, to.z - z)));
    for (let k = 1; k <= n; k++) if (crowd._onStreet(x + (to.x - x) * k / n, z + (to.z - z) * k / n)) return false;
    return true;
  }

  /** The step in front of a seat, where someone turns round and sits. */
  _front(seat, out) {
    return { x: seat.x + sin(seat.heading) * out, z: seat.z - cos(seat.heading) * out };
  }

  seatNear(crowd, x, z) {
    let best = SEAT_RANGE ** 2, found = null;
    for (const s of SEATS) {
      const r = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (r >= best || !this._free(crowd, s) || !this._route(crowd, x, z, this._way(s))) continue;
      best = r; found = s;
    }
    return found;
  }

  _free(crowd, s) {
    const p = this._taken.get(s.id);
    return !p || p._visit?.seat !== s || !crowd.peds.includes(p);
  }

  // Counter stools are reached from behind, benches from the front.
  _way(s) {
    const f = this._front(s, s.kind === 'stool' ? -.6 : .62);
    return [...s.via, [f.x, f.z]];
  }

  /** Someone on the walk may go and sit down, or go into a shop. @returns {boolean} whether they set off */
  offer(crowd, p, dry = true) {
    if (p._friend || p._pace >= 2 || p._visit) return false;
    const mood = (Math.imul(p.id, 2654435761) >>> 8 ^ (p._outings = (p._outings || 0) + 1) * 37) % 8;
    // Nobody balances their shopping on a stool.
    const seat = dry && mood < 5 && !p._errand ? this.seatNear(crowd, p.x, p.z) : null;
    if (seat) {
      this._taken.set(seat.id, p);
      p._visit = { seat, door: null, way: this._way(seat), leg: 0, phase: 0, t: 16 + (p.id * 7) % 23, stuck: 0, x: p.x, z: p.z };
      return true;
    }
    const door = mood % (dry ? 4 : 2) === 0 ? this.doorNear(crowd, p.x, p.z) : null;
    if (door) p._visit = { seat: null, door, way: undefined, leg: 0, phase: 0, t: 0, stuck: 0, x: p.x, z: p.z };
    return !!door;
  }

  /** Leave whatever they were doing (running from danger, struck, stuck). */
  cancel(p) {
    const seat = p._visit?.seat;
    if (seat && this._taken.get(seat.id) === p) this._taken.delete(seat.id);
    if (p._seat && !p._body) {
      const at = this._front(seat, SEATING[seat.kind].out);
      p.x = at.x; p.z = at.z; p.y = this.world.heightAt(at.x, at.z);
    }
    const v = p._visit;
    if (v?.door && (v.phase === 1 || v.phase === 2) && !p._body) {
      // Half way through the wall beside the door: back out onto the walk.
      const at = this._outside(v.door);
      p.x = at.x; p.z = at.z; p.y = this.world.heightAt(at.x, at.z);
    }
    p._seat = p._visit = null;
  }

  // One straight step toward (x, z). `through` ignores the wall they are walking into through its door.
  _go(crowd, p, x, z, h, through) {
    const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz);
    if (d < .03) { p.speed = 0; return true; }
    const want = atan2(dx, -dz), turn = wrap(want - p.heading);
    p.heading = wrap(p.heading + max(-4.5 * h, min(4.5 * h, turn)));
    if (abs(turn) > 1) { p.speed = 0; return false; }
    const step = min(d, STRIDE * h * (d < .5 ? .6 : 1));
    const nx = p.x + dx / d * step, nz = p.z + dz / d * step;
    const held = !through && (crowd._blocked(nx, nz) || this._someone(crowd, p, nx, nz));
    p._visit.stuck = held ? p._visit.stuck + h : 0;
    if (held) { p.speed = 0; return false; }
    p.x = nx; p.z = nz;
    p.y = this.world.heightAt(through && p._visit.door ? p._visit.ox : nx, through && p._visit.door ? p._visit.oz : nz);
    p.speed = step / h;
    return d - step < .03;
  }

  _someone(crowd, p, x, z) {
    const near = (q) => (q.x - x) ** 2 + (q.z - z) ** 2 < .5 ** 2 && (q.x - x) * (x - p.x) + (q.z - z) * (z - p.z) > 0;
    for (const q of crowd.peds) if (q !== p && q.state !== 'gone' && !q._inside && near(q)) return true;
    for (const q of crowd._ctx.players) if (q?.onFoot && near(q)) return true;
    return false;
  }

  /** Advance one person's visit; it ends when they are back on the walk. */
  step(crowd, p, h) {
    const v = p._visit;
    if (v.stuck > 2.5) { this.cancel(p); crowd._rejoin(p, false); return; }
    if (v.seat) {
      const s = v.seat, stand = this._front(s, SEATING[s.kind].out);
      if (v.phase === 0) {
        p.state = 'walk';
        const [x, z] = v.way[v.leg];
        if (this._go(crowd, p, x, z, h, false) && ++v.leg === v.way.length) v.phase = 1;
      } else if (v.phase === 1) {
        // Up to the seat, round, then down onto it.
        p.state = 'walk';
        if (this._go(crowd, p, stand.x, stand.z, h, true)) v.phase = 2;
      } else if (v.phase === 2) {
        p.speed = 0; p.state = 'stand';
        const turn = wrap(s.heading - p.heading);
        p.heading = wrap(p.heading + max(-3.4 * h, min(3.4 * h, turn)));
        if (abs(turn) < .06) {
          v.phase = 3; p.x = s.x; p.z = s.z; p.heading = s.heading; p._seat = s.kind; p._why = PAUSE;
          p.y = this.world.heightAt(stand.x, stand.z) + s.h;
        }
      } else if (v.phase === 3) {
        p.state = 'stand'; p.speed = 0;
        v.t = crowd.rhythm.rain > .15 ? min(v.t, 1) : v.t;
        v.t -= h;
        if (v.t <= 0) {
          // Up again; people.js draws the rise while they stand in front of the seat.
          this._taken.delete(s.id);
          v.phase = 4; v.t = RISE; v.leg = v.way.length;
          p.x = stand.x; p.z = stand.z; p.y = this.world.heightAt(p.x, p.z); p._seat = null;
        }
      } else if (v.phase === 4) {
        p.state = 'stand'; p.speed = 0;
        if ((v.t -= h) <= 0) { v.phase = 5; p._why = NONE; }
      } else if (v.leg > 0) {
        p.state = 'walk';
        const [x, z] = v.way[v.leg - 1];
        if (this._go(crowd, p, x, z, h, v.leg === v.way.length)) v.leg--;
      } else { this._home(crowd, p, h); return; }
      p._timer = max(.1, v.t);
      return;
    }
    const d = v.door, out = this._outside(d);
    v.ox = out.x; v.oz = out.z;
    p.state = 'walk';
    if (v.phase === 0) {
      if (this._go(crowd, p, out.x, out.z, h, false)) v.phase = 1;
    } else if (v.phase === 1) {
      const into = this._outside(d, -INSIDE);
      if (this._go(crowd, p, into.x, into.z, h, true)) {
        p._inside = true; p.speed = 0;
        this.indoors.push({ p, wait: 14 + (p.id * 11) % 37 });
      }
    } else if (v.phase === 2) {
      if (this._go(crowd, p, out.x, out.z, h, true)) v.phase = 3;
    } else this._home(crowd, p, h);
  }

  _home(crowd, p, h) {
    p.state = 'walk';
    if (!this._go(crowd, p, p._visit.x, p._visit.z, h, false)) return;
    this.cancel(p);
    p._walkFor = 14 + p.id % 17;
    p._visitIn = 40 + p.id % 30;
  }

  /** Send people out of the shops again once their errand is done and there is room for them. */
  tick(crowd, h) {
    for (let i = this.indoors.length - 1; i >= 0; i--) {
      const e = this.indoors[i], { p } = e;
      e.wait -= h;
      if (e.wait > 0) continue;
      const out = p._visit && this._outside(p._visit.door);
      if (!out || e.wait < -LOST || crowd._playerDist2(p.x, p.z) > 110 ** 2) { this.indoors.splice(i, 1); continue; }
      if (crowd.peds.length >= crowd.max || this._someone(crowd, p, out.x, out.z)) continue;
      this.indoors.splice(i, 1);
      p._inside = false;
      p._visit.phase = 2;
      p.heading = wrap(p._visit.door.heading + PI);
      crowd.peds.push(p);
    }
  }
}
