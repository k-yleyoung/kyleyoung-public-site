// The other drivers in a street race (street-race.js): who they are, the line they take round a course, and what
// each one decides from moment to moment. They steer with drive-pilot.js and move by vehicleStep, with the same
// inputs, turbo and tyres as the player, so a change to how cars handle is a change to them too. Nothing here gives
// a rival speed or grip a car does not have: one who has fallen behind drives closer to the car's limit, one far
// ahead eases off. Pure: no DOM, no three.js, no clock; the race's id decides everything random.
import { PILOT, pilot } from './drive-pilot.js';
import { VEHICLES } from './vehicle.js';
import { hypot } from './object-shape.js';

export const RIVALS = Object.freeze({ min: 3, max: 7, usual: 5 });
export const LINE_STEP = 3; // m between two points of a racing line
const BACK = 84; // m of line behind the start, for the grid (street-race.js gridSlots)
const EDGE = 1.35; // m from the middle of a car to the edge of the road it keeps to
const TURN = 0.35; // rad within 24 m: a corner, where the whole road is used
const CORNER = 30; // m before and after one
const PASSES = 110;
const ON = 450; // m of line past the finish of a course that goes round

/** Nicknames only: nobody from the town, and nobody real. */
const NAMES = ['Ratchet', 'Clover', 'Biscuit', 'Tumbleweed', 'Moth', 'Deuce', 'Pepper', 'Gravy', 'Boots', 'Cricket', 'Sledge', 'Comet', 'Marbles', 'Juniper'];
const PAINT = [0xb3322c, 0x1f4f8f, 0xe0a526, 0x2f7a4a, 0x2a2c31, 0xd9dcdf, 0xc65a1e, 0x5b3a86];
/** What a rival may drive: cars and motorcycles anybody can find in town. Rows on the network count in this order. */
export const RIVAL_KINDS = ['car', 'suv', 'pickup', 'rally', 'roadster', 'coupe', 'cruiser', 'standard', 'dirtbike', 'sportbike'];
/** The two classes a race is run in; nobody races a bicycle for money. */
export const CLASSES = Object.freeze({ cars: 'drivers', bikes: 'riders' });
/** The class a vehicle races in, or null. */
export function raceClass(kind) {
  const s = VEHICLES[kind];
  return !s || s.pedals || s.rotorRadius || s.cart ? null : s.bike ? 'bikes' : 'cars';
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** A number in [0, 1) at a time, always the same ones for the same text. */
export function dice(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pace = (spec) => spec.topSpeed / 10 + spec.accel; // one number to compare cars by

/** Kinds that make a fair race against a car, the three nearest to it, or against a motorcycle: its own and any close to it. */
export function fairKinds(spec) {
  const mine = pace(spec), off = (kind) => Math.abs(pace(VEHICLES[kind]) - mine);
  const near = RIVAL_KINDS.filter((kind) => !VEHICLES[kind].bike === !spec.bike).sort((a, b) => off(a) - off(b));
  return spec.bike ? near.filter((kind, n) => n < 1 || n < 2 && off(kind) < 0.2 * mine) : near.slice(0, 3);
}

/**
 * The drivers of one race, best first. `skill` 0 to 1: how much of the car they use; `temper`: how readily they
 * lean on somebody; `nerve`: how late they brake and how often they reach for the turbo.
 */
export function rivalCast(raceId, n, spec = VEHICLES.car) {
  const roll = dice(raceId), kinds = fairKinds(spec), names = [...NAMES], out = [];
  for (let i = 0; i < n; i++) {
    const skill = clamp(1 - 0.75 * (n > 1 ? i / (n - 1) : 0.3) + (roll() - 0.5) * 0.16, 0.1, 1);
    const [name] = names.splice(Math.floor(roll() * names.length), 1);
    out.push({ name, skill, temper: roll(), nerve: 0.35 + 0.65 * roll(), kind: kinds[Math.floor(roll() * kinds.length)], colour: PAINT[Math.floor(roll() * PAINT.length)] });
  }
  return out;
}

// ---------- entry and prizes ----------

const SHARES = [[], [1], [0.9], [0.65, 0.25], [0.5, 0.25, 0.15]];

/** What finishing `place` (from 1) of `field` pays when everybody put in `entry` dollars. */
export function racePrize(entry, field, place) {
  const share = SHARES[Math.min(field, SHARES.length - 1)]?.[place - 1] ?? 0;
  return Math.round(entry * field * share);
}

// ---------- the line ----------

/** The course's own streets as rows of ax, az, dx, dz, length², half width, one-way. */
function streetRows(streets) {
  const rows = [];
  for (const road of streets) {
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], dx = road.pts[i][0] - ax, dz = road.pts[i][1] - az;
      rows.push(ax, az, dx, dz, dx * dx + dz * dz || 1, (road.width ?? 7) / 2, road.oneway ? 1 : 0);
    }
  }
  return Float64Array.from(rows);
}

/** How wide and how one-sided the road is at (x, z). */
function roadAt(rows, x, z, out) {
  let best = Infinity;
  for (let i = 0; i < rows.length; i += 7) {
    const px = x - rows[i], pz = z - rows[i + 1], dx = rows[i + 2], dz = rows[i + 3];
    const u = clamp((px * dx + pz * dz) / rows[i + 4], 0, 1), ex = px - dx * u, ez = pz - dz * u, d = ex * ex + ez * ez;
    if (d < best) { best = d; out.half = rows[i + 5]; out.oneway = rows[i + 6] === 1; }
  }
  return out;
}

/** A polyline as points `step` apart: [x, z] each. */
function even(pts, step) {
  const out = [[pts[0][0], pts[0][1]]];
  let need = step;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, len = hypot(dx, dz);
    let d = need;
    for (; d <= len; d += step) out.push([ax + dx * d / len, az + dz * d / len]);
    need = d - len;
  }
  return out;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Each point of the line towards the smoothest place between its neighbours, and back inside the road. */
function bendPass(line, middle, lo, hi, smooth) {
  const n = line.length;
  for (let i = 2; i < n - 2; i++) {
    if (!smooth[i]) continue;
    const p = line[i], a = line[i - 1], b = line[i + 1], aa = line[i - 2], bb = line[i + 2];
    for (const k of [0, 1]) p[k] += 0.7 * ((0.8 * (4 * (a[k] + b[k]) - aa[k] - bb[k])) / 6 + 0.1 * (a[k] + b[k]) - p[k]);
    let best = Infinity, at = i, u = 0;
    for (let j = Math.max(1, i - 3); j <= Math.min(n - 1, i + 4); j++) {
      const [ax, az] = middle[j - 1], dx = middle[j][0] - ax, dz = middle[j][1] - az;
      const t = clamp(((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = (ax + dx * t - p[0]) ** 2 + (az + dz * t - p[1]) ** 2;
      if (d < best) { best = d; at = j; u = t; }
    }
    const [ax, az] = middle[at - 1], dx = middle[at][0] - ax, dz = middle[at][1] - az, x = ax + dx * u, z = az + dz * u;
    const side = Math.sign(dx * (p[1] - z) - dz * (p[0] - x)) * Math.sqrt(best), keep = clamp(side, lo[i], hi[i]);
    if (Math.abs(side) > 1e-6 && keep !== side) {
      if (Math.sign(keep) === Math.sign(side)) { p[0] = x + (p[0] - x) * (keep / side); p[1] = z + (p[1] - z) * (keep / side); }
      else { const l = hypot(dx, dz) || 1; p[0] = x - dz / l * keep; p[1] = z + dx / l * keep; }
    }
  }
}

/**
 * The line good drivers take round a course: to the right on the straights, where traffic comes the other way, and
 * the whole width of the road through the corners. It starts BACK metres before the start line.
 * @param {object} plan circuit-route.js
 * @param {(x: number, z: number) => number} [holdAt] share of the pavement's grip there (vehicle.js groundHold)
 * @returns {{pts, cum, step, bends, hold, room, gates: number[], finish: number}} room: metres free on the right and
 *   on the left of the line at each point; gates: how far along the line each gate stands
 */
export function raceLine(plan, holdAt) {
  const work = lineWork(plan, holdAt);
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}

/** The same, a little at a time: each next() is a fraction of a millisecond, for a line laid while the game goes on. */
export function* lineWork(plan, holdAt = () => 1) {
  const first = plan.gates[0], street = plan.route ?? plan.gates.map((g) => g.pos);
  const back = [first.pos[0] - first.forward[0] * BACK, first.pos[1] - first.forward[1] * BACK];
  // Past the finish: the run-off, or round again from the first bend beyond it.
  const last = plan.gates.at(-1), past = ([x, z]) => (x - last.pos[0]) * last.forward[0] + (z - last.pos[1]) * last.forward[1] > 4;
  const on = plan.after?.slice(1) ?? street.slice(Math.max(1, street.findIndex(past)));
  const middle = even([back, ...street, ...on], LINE_STEP);
  if (!plan.after) middle.length = Math.min(middle.length, Math.ceil((BACK + plan.distance + ON) / LINE_STEP));
  const n = middle.length, streets = streetRows(plan.streets ?? []), road = { half: 3.5, oneway: false };
  const lo = new Float32Array(n), hi = new Float32Array(n), heading = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = middle[Math.max(0, i - 1)], b = middle[Math.min(n - 1, i + 1)];
    heading[i] = Math.atan2(b[0] - a[0], a[1] - b[1]);
    roadAt(streets, middle[i][0], middle[i][1], road);
    hi[i] = Math.max(0.3, road.half - EDGE);
    lo[i] = road.oneway || hi[i] < 1.4 ? -hi[i] : Math.min(hi[i] - 0.4, 0.5);
    if (i % 48 === 47) yield;
  }
  const span = Math.round(12 / LINE_STEP), reach = Math.round(CORNER / LINE_STEP), corner = new Uint8Array(n);
  for (let i = span; i < n - span; i++) {
    if (Math.abs(wrap(heading[i + span] - heading[i - span])) < TURN) continue;
    corner.fill(1, Math.max(0, i - reach), Math.min(n, i + reach));
  }
  for (let i = 0; i < n; i++) if (corner[i]) lo[i] = -hi[i];
  // Only bends, and the road on either side of them, need smoothing.
  const smooth = new Uint8Array(n);
  for (let i = 2; i < n - 2; i++) {
    if (corner[i] || hi[i] !== hi[i - 1] || Math.abs(wrap(heading[i + 1] - heading[i - 1])) > 0.01) smooth.fill(1, Math.max(2, i - reach), Math.min(n - 2, i + reach));
  }

  // Bend the line as little as the road allows.
  const line = middle.map(([x, z], i) => {
    const side = (lo[i] + hi[i]) / 2;
    return [x + Math.cos(heading[i]) * side, z + Math.sin(heading[i]) * side];
  });
  for (let pass = 1; pass <= PASSES; pass++) {
    bendPass(line, middle, lo, hi, smooth);
    if (pass % 4 === 0) yield;
  }

  const pts = even(line, LINE_STEP), m = pts.length, cum = new Array(m);
  const bends = new Float32Array(m), hold = new Float32Array(m), room = [new Float32Array(m), new Float32Array(m)];
  const turnOver = Math.round(6 / LINE_STEP), at = (i) => pts[clamp(i, 0, m - 1)];
  let near = 0;
  for (let i = 0; i < m; i++) {
    cum[i] = i * LINE_STEP;
    hold[i] = holdAt(pts[i][0], pts[i][1]);
    if (i >= turnOver && i < m - turnOver) {
      const a = at(i - turnOver), b = pts[i], c = at(i + turnOver);
      bends[i] = Math.abs(wrap(Math.atan2(c[0] - b[0], b[1] - c[1]) - Math.atan2(b[0] - a[0], a[1] - b[1]))) / (turnOver * LINE_STEP);
    }
    let best = Infinity;
    for (let j = Math.max(0, near - 4); j < Math.min(n, near + 9); j++) {
      const d = (middle[j][0] - pts[i][0]) ** 2 + (middle[j][1] - pts[i][1]) ** 2;
      if (d < best) { best = d; near = j; }
    }
    const side = (pts[i][0] - middle[near][0]) * Math.cos(heading[near]) + (pts[i][1] - middle[near][1]) * Math.sin(heading[near]);
    room[0][i] = Math.max(0, hi[near] - side);
    room[1][i] = Math.max(0, hi[near] + side);
    if (i % 64 === 63) yield;
  }
  const gates = [];
  let from = 0, reachTo = BACK + 40;
  plan.gates.forEach((gate, g) => {
    if (g) { from = gates[g - 1] + LINE_STEP; reachTo = from + (plan.legs?.[g - 1].distance ?? hypot(gate.pos[0] - plan.gates[g - 1].pos[0], gate.pos[1] - plan.gates[g - 1].pos[1])) * 1.15 + 30; }
    let best = Infinity, s = from;
    for (let i = Math.floor(from / LINE_STEP); i < m && cum[i] <= reachTo; i++) {
      const d = (pts[i][0] - gate.pos[0]) ** 2 + (pts[i][1] - gate.pos[1]) ** 2;
      if (d < best) { best = d; s = cum[i]; }
    }
    // The crossing itself, between two points of the line.
    const i = clamp(Math.round(s / LINE_STEP), 0, m - 1);
    gates.push(s - ((pts[i][0] - gate.pos[0]) * gate.forward[0] + (pts[i][1] - gate.pos[1]) * gate.forward[1]));
  });
  return { pts, cum, step: LINE_STEP, bends, hold, room, gates, finish: gates.at(-1), length: cum[m - 1] };
}

/** How far along the line (x, z) is, looked for near `s`. */
export function lineAt(line, x, z, s, behind = 30, ahead = 60) {
  const { pts, step } = line;
  let best = Infinity, at = s;
  for (let i = Math.max(1, Math.floor((s - behind) / step)); i < pts.length && i * step <= s + ahead; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2;
    if (d < best) { best = d; at = (i - 1 + u) * step; }
  }
  return at;
}

/** Point and heading `s` metres along the line, `side` metres to its right: written to out {x, z, heading}. */
export function linePose(line, s, side = 0, out = {}) {
  const { pts, step } = line, i = clamp(Math.floor(s / step) + 1, 1, pts.length - 1);
  const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, u = s / step - (i - 1);
  out.heading = Math.atan2(dx, -dz);
  out.x = ax + dx * u + Math.cos(out.heading) * side;
  out.z = az + dz * u + Math.sin(out.heading) * side;
  return out;
}

// ---------- one driver ----------

const LOOK_EVERY = 0.12; // s between two looks at the cars around
const TRIED = [0, -1.7, 1.7, -3.2, 3.2, -4.8, 4.8]; // m beside the line
const BEND = 1 / 45; // 1/m: a corner somebody can get wrong
const TAIL = 24; // m: a player this close behind makes a driver nervous
const PATIENCE = 0.4; // of the time held up by others counts as being stuck
const YANK = [0.8, 1.1]; // s of handbrake in a corner overdone, and up to so much more: a slide, or right round

/** The sharpest the line turns between `s` and `reach` metres on, 1/m. */
function bendWithin({ bends, step }, s, reach) {
  let most = 0;
  for (let i = Math.max(0, Math.floor(s / step)), to = Math.min(bends.length - 1, Math.ceil((s + reach) / step)); i <= to; i++) if (bends[i] > most) most = bends[i];
  return most;
}

const FACE = { x: 0, z: 0, heading: 0 };

/** How hard to try when the nearest player is `lead` metres ahead (+) or behind (-): 1 everything, -1 at ease. */
export function effort(lead) {
  return lead > 0 ? clamp((lead - 25) / 160, 0, 1) : -clamp((-lead - 35) / 190, 0, 1);
}

export class Rival {
  constructor(cast, slot, roll) {
    Object.assign(this, cast);
    this.slot = slot;
    this.roll = roll;
    this.s = 0; // metres along the line
    this.side = this.want = 0; // beside the line: now, and where to
    this.slowTo = Infinity; // for something in the way
    this.lookIn = roll() * LOOK_EVERY;
    this.slip = null; // the mistake being made
    this.slipLeft = this.yank = 0;
    this.slipIn = 6 + roll() * 12;
    this.turned = false; // facing the wrong way
    this.news = null; // what just happened to them, for the race to tell: 'spun', 'fell'
    this.still = this.reversing = 0;
    this.tries = 0;
    this.time = null; // ms, once finished
    this.out = false;
    this.control = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, s: 0, target: 0, left: 0 };
  }

  /**
   * A mistake now and then, more often with less skill or a player on their tail. It waits for the next corner, where it
   * costs something and can be seen: braking too late, too much gas and the tail comes round, running wide. With no
   * corner in sight, a missed gear.
   */
  #slips(dt, v, line, lead) {
    if (this.slip) {
      this.slipLeft -= dt;
      if (this.slipLeft <= 0) { this.slip = null; this.yank = 0; }
      return;
    }
    this.slipIn -= lead < 0 && lead > -TAIL ? 2.2 * dt : dt;
    if (this.slipIn > 0) return;
    const corner = bendWithin(line, this.s, 12 + v.speed * 2.2) > BEND;
    if (!corner && this.slipIn > -7) return;
    const n = this.roll();
    this.slip = !corner ? 'lift' : n < 0.42 ? 'late' : n < 0.8 - 0.25 * this.skill ? 'spin' : 'wide';
    this.slipLeft = this.slip === 'late' ? 3.5 : this.slip === 'spin' ? 5 : this.slip === 'lift' ? 0.7 : 1.6;
    this.slipIn = (9 + 16 * this.roll()) * (0.6 + this.skill);
  }

  /** The handbrake and all the gas in the middle of a bend. */
  #spins(dt, v, line, c) {
    if (!this.yank) {
      if (v.speed < 5.5 || bendWithin(line, this.s, 3) < BEND || Math.abs(c.steer) < 0.2) return;
      this.yank = YANK[0] + YANK[1] * this.roll();
      this.yankSteer = Math.sign(c.steer);
    }
    this.yank -= dt;
    if (this.yank <= 0) { this.slip = null; this.yank = 0; return; }
    c.steer = this.yankSteer;
    c.throttle = 1;
    c.brake = 0;
    c.handbrake = true;
  }

  /** Spun round, or knocked round: the news of it, and the way back when standing with the nose to the field behind. */
  #facing(v, line) {
    const off = Math.abs(wrap(linePose(line, this.s + 5, 0, FACE).heading - v.heading));
    if (off < 0.6) this.turned = false;
    else if (off > 1.5 && !this.turned) { this.turned = true; if (this.time === null) this.news = 'spun'; }
    return off;
  }

  /**
   * Which side to pass on, or how much to slow. `near`: cars and people around, {x, z, heading, speed, length, width,
   * person, racer} each.
   */
  look(v, line, near) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), i = clamp(Math.round(this.s / line.step), 0, line.pts.length - 1);
    const verge = this.tries ? Math.min(5, 1.5 + this.tries) : 0; // held up: over the edge of the road if need be
    const right = line.room[0][i] + verge, left = line.room[1][i] + verge, reach = v.speed * 2.6 + 14, brake = PILOT.brakeUse * VEHICLES[v.kind].brake * line.hold[i];
    const berth = VEHICLES[v.kind].bike ? 0.75 : 0.35; // handlebars catch
    let best = Infinity, want = 0, slow = Infinity;
    for (const c of TRIED) {
      if (c > right + 0.2 || -c > left + 0.2) continue;
      let cost = Math.abs(c) * 0.35 + Math.abs(c - this.side) * 0.3, held = Infinity;
      for (const o of near) {
        const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz;
        if (ahead < 0.5 || ahead > reach) continue;
        const across = dx * -fz + dz * fx - (c - this.side), wide = ((o.width ?? 0.9) + VEHICLES[v.kind].width) / 2 + (o.person ? 0.9 : berth);
        if (Math.abs(across) >= wide) continue;
        const along = o.person ? 0 : (o.speed ?? 0) * (Math.sin(o.heading ?? 0) * fx - Math.cos(o.heading ?? 0) * fz), closing = v.speed - along;
        const gap = Math.max(0.1, ahead - ((o.length ?? 0.8) + VEHICLES[v.kind].length) / 2);
        if (closing < 0.5 && gap > 3) continue;
        cost += (o.person ? 30 : along < -2 ? 16 : o.racer ? 7 - 4 * this.temper : 10) / (gap / Math.max(closing, 1) + 0.35);
        held = Math.min(held, Math.sqrt(Math.max(0, along) ** 2 + 2 * brake * Math.max(0, gap - (o.person ? 4 : o.racer ? 0.6 - this.temper : 2))));
      }
      if (cost < best) { best = cost; want = c; slow = held; }
    }
    this.want = want;
    this.slowTo = slow;
  }

  /**
   * What the driver does this step: inputs for vehicleStep.
   * @param {object} v their car
   * @param {{line: object, lead: number, near: object[], wetness?: number, stopping?: boolean}} view lead: metres
   *   the nearest player is ahead of this driver
   */
  think(dt, v, { line, lead, near, wetness = 0, stopping = false }) {
    const c = this.control;
    if (this.reversing > 0) { // out of whatever it ran into
      this.reversing -= dt;
      c.throttle = -1; c.brake = 0; c.steer = -Math.sign(this.stuckSteer || 1); c.handbrake = c.boost = false;
      return c;
    }
    this.#slips(dt, v, line, lead);
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      this.lookIn += LOOK_EVERY;
      this.look(v, line, near);
    }
    const rate = (1.2 + Math.min(VEHICLES[v.kind].bike ? 1.4 : 4, v.speed * 0.16)) * dt, wide = this.slip === 'wide' ? 1.5 : 0;
    this.side += clamp(this.want + wide - this.side, -rate, rate);
    const push = effort(lead), spec = VEHICLES[v.kind];
    // Level with a player the best of them drives about as fast as a gold medal asks (circuit-awards.js), the last a fifth
    // slower. Behind, they use more of the same car, never more than it has.
    const margin = clamp(0.21 + 0.16 * this.skill + (push < 0 ? 0.1 : 0.34) * push + (this.slip === 'late' ? spec.bike ? 0.25 : 0.75 : this.slip === 'spin' && !spec.bike ? 0.3 : 0), 0.18, this.slip === 'late' && !spec.bike ? 1.7 : spec.bike ? 0.85 : 1.1);
    let cap = this.cruise ?? spec.topSpeed * (0.47 + 0.18 * this.skill + (push < 0 ? 0.13 : 0.36) * push);
    if (spec.bike) cap = Math.min(cap, 30 + 4 * this.skill + (push < 0 ? 4 : 7) * push); // between houses nobody sane rides faster
    pilot(v, line, { s: this.s, speed: Math.min(cap, this.slowTo), wetness, margin, brakeUse: 0.62 + 0.2 * this.nerve, side: this.side, stop: false, out: c });
    this.s = c.s;
    if (stopping) { c.throttle = Math.min(c.throttle, 0.35); if (v.speed > 14) { c.throttle = 0; c.brake = v.speed > 20 ? 1 : 0; } }
    if (this.slip === 'lift') c.throttle = Math.min(c.throttle, 0.25);
    if (this.slip === 'spin') this.#spins(dt, v, line, c);
    // The same turbo the player has: down a straight with nothing in the way, readily when behind and hardly when ahead.
    const clear = !stopping && c.throttle > 0.95 && Math.abs(c.steer) < 0.3 && c.target > v.speed + 3 && this.slowTo > c.target;
    c.boost = clear && ((v.boost ?? 1) > (c.boost ? 0.04 : 0.95 - 0.5 * Math.max(0, push) - 0.25 * this.nerve)) && push > -0.35;
    if (Math.abs(v.speed) < 0.8) this.still += this.slowTo < 1.5 ? PATIENCE * dt : dt; // stuck, or behind somebody who will not move
    else { this.still = 0; if (v.speed > 8) this.tries = 0; }
    const round = this.#facing(v, line) > 2 && Math.abs(v.speed) < 3 && !(this.yank > 0);
    if (this.still > 1.3 || round) {
      this.still = 0;
      this.tries += round ? 0.5 : 1;
      this.stuckSteer = c.steer;
      this.reversing = 1.1 + 0.4 * Math.min(3, this.tries);
    }
    return c;
  }

  /** The gate this driver heads for next, like CircuitTrial.next. */
  gate(line) {
    let n = 0;
    while (n < line.gates.length && this.s >= line.gates[n]) n++;
    return n;
  }
}
