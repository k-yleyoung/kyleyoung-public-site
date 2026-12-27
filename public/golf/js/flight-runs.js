// Short things to do in the air, each over within a minute or so and restartable at once: low along the old river channel
// and US 36, under the real bridges, loops and rolls, landings on a mark, an engine-out glide, rooftop landings with the
// helicopter and a parachute jump onto a green. Every place is one that exists in town. This file is the rules only: it
// reads where the craft is and keeps the score. No three.js, no DOM, no clock; flight-runs-view.js starts them and shows them.
import { APPROACHES, TOUCH_POINT } from './airshow-pilot.js';
import { AIR } from './flight-model.js';

const FT = 3.281;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const course = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);

/** What there is to do. `craft`: who can fly it; `better`: which way the best value goes. */
export const RUNS = Object.freeze([
  { id: 'river', name: 'River run', craft: ['plane', 'heli'], unit: 'points', better: 'more', brief: 'Along the old river channel. Lower pays more, up to ×3 under 25 ft' },
  { id: 'highway', name: 'Highway run', craft: ['plane', 'heli'], unit: 'points', better: 'more', brief: 'West along US 36. Lower pays more, and a small one gets 1,500 for going under US 65' },
  { id: 'bridges', name: 'Under the bridges', craft: ['plane', 'heli'], unit: 'time', better: 'less', brief: 'Under North Washington Street, then under US 65, against the clock' },
  { id: 'show', name: 'Loops and rolls', craft: ['plane'], unit: 'points', better: 'more', brief: '60 seconds. Mix the tricks, and fly them low for more' },
  { id: 'spot', name: 'Runway landing', craft: ['plane'], unit: 'points', better: 'more', brief: 'Touch down softly on the mark and on the centerline' },
  { id: 'grass', name: 'Grass strip landing', craft: ['plane'], unit: 'points', better: 'more', brief: 'The short way in: touch down softly on the mark' },
  { id: 'glide', name: 'Engine out', craft: ['plane'], unit: 'points', better: 'more', brief: 'The engine quits. Glide to runway 32 or the grass strip' },
  { id: 'drop', name: 'Parachute jump', craft: ['plane', 'chute'], unit: 'distance', better: 'less', brief: 'Land in the middle of the green. Open late and you fall short' },
  { id: 'roofs', name: 'Rooftop round', craft: ['heli'], unit: 'time', better: 'less', brief: 'Set down on three flat roofs and come back to the pad' },
].map(Object.freeze));
export const runById = (id) => RUNS.find((r) => r.id === id) ?? null;

/** The two arms of the old river channel with a hop over the bank between them, west to east (centre of the water). */
export const RIVER = [[-1691, 4206], [-1675, 4175], [-1662, 4134], [-1632, 4101], [-1593, 4085], [-1547, 4084], [-1501, 4084], [-1458, 4091], [-1416, 4102], [-1377, 4118], [-1339, 4137], [-1300, 4154],
  [-1260, 4168], [-1217, 4177], [-1174, 4177], [-1132, 4167], [-1091, 4155], [-1051, 4141], [-1009, 4129], [-967, 4124], [-925, 4135], [-888, 4165], [-850, 4210], [-812, 4256], [-770, 4288], [-728, 4310],
  [-688, 4326], [-651, 4353], [-618, 4386], [-584, 4419], [-544, 4435], [-500, 4428], [-458, 4417], [-423, 4407]];
/** US 36 between the two roadways, east to west, on under the US 65 bridges. */
export const HIGHWAY = [[2900, 3750], [2600, 3749], [2320, 3750], [2196, 3766], [2050, 3808], [1850, 3867], [1663, 3923], [1560, 3947], [1440, 3967], [1218, 3979], [850, 3985], [511, 3988], [300, 3991], [219, 3991], [120, 3992]];
/** US 36 where it runs straight, from the airport toward town: for whatever cannot follow the bends lower down the road. */
export const STRAIGHT = [[5300, 3699], [5182, 3703], [4835, 3711], [4628, 3716], [4157, 3728], [3806, 3735], [3392, 3743], [2997, 3750], [2600, 3749], [2320, 3750]];
/** The openings one can fly through: [x, z], and how far from it still counts. */
export const OPENINGS = [{ name: 'North Washington Street', at: [181, 2486], near: 26 }, { name: 'US 65', at: [219, 3991], near: 28 }];
/** Flat roofs with room for the helicopter, and the pad it starts from (course.helipads[0]). */
export const ROOFS = [{ name: 'Curnow Chevrolet', at: [351, 199] }, { name: 'the YMCA', at: [366, 463] }, { name: 'Hy-Vee', at: [41, 1118] }];
export const PAD = { name: 'the helipad', at: [226, 172] };
/** A green on the golf course with nothing tall around it. */
export const GREEN = { name: 'the green', at: [674, -137], radius: 18 };

/** A line to follow: how far along it something is, and how far off. */
export class Track {
  constructor(points) {
    this.points = points;
    this.sums = [0];
    for (let i = 1; i < points.length; i++) this.sums.push(this.sums[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    this.length = this.sums[this.sums.length - 1];
  }
  /** The nearest place on the line, looked for from `from` - 80 to `from` + 400 m along it: {s, off}. */
  locate(x, z, from = 0) {
    let best = { s: from, off: Infinity };
    for (let i = 1; i < this.points.length; i++) {
      if (this.sums[i] < from - 80 || this.sums[i - 1] > from + 400) continue;
      const [ax, az] = this.points[i - 1], [bx, bz] = this.points[i], L = this.sums[i] - this.sums[i - 1];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L)));
      const off = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      if (off < best.off) best = { s: this.sums[i - 1] + L * t, off };
    }
    return best;
  }
  at(s) {
    let i = 1;
    while (i < this.points.length - 1 && this.sums[i] < s) i++;
    const a = this.points[i - 1], b = this.points[i], t = (s - this.sums[i - 1]) / (this.sums[i] - this.sums[i - 1]);
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: course(a, b) };
  }
}

/** What a height above the ground is worth on a low run. */
export const lowPays = (h) => (h < 25 / FT ? 3 : h < 50 / FT ? 2 : h < 100 / FT ? 1 : 0);

/** Loops, rolls and flying upside down, read from how the nose and the wings turn (the airframe's quaternion). */
export class Tricks {
  constructor() { this.last = null; this.clear(); this.over = 0; this.name = null; this.same = 0; }
  clear() { this.pitch = this.roll = 0; this.calm = this.still = 0; this.up = this.down = this.back = false; this.low = Infinity; }
  /** One step at height `h`: what was just finished ({name, points, low}), or null. */
  step(q, h, dt) {
    const p = this.last;
    this.last = [q[0], q[1], q[2], q[3]];
    if (!p || !(dt > 0)) return null;
    // the turn since the last step, in the airframe's own axes: x lifts the nose, z rolls it
    const x = 2 * (-p[0] * q[3] + p[3] * q[0] - p[1] * q[2] + p[2] * q[1]), z = 2 * (-p[2] * q[3] + p[3] * q[2] - p[0] * q[1] + p[1] * q[0]);
    const same = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1, dp = x * same, dr = z * same;
    const nose = -2 * (q[1] * q[2] - q[3] * q[0]), up = 1 - 2 * (q[0] * q[0] + q[2] * q[2]);
    if (Math.sign(dp) !== Math.sign(this.pitch) || Math.abs(dp) < 0.1 * dt) { if ((this.calm += dt) > 0.5) { this.pitch = 0; this.up = this.down = this.back = false; } } else this.calm = 0;
    if (Math.sign(dr) !== Math.sign(this.roll) || Math.abs(dr) < 0.35 * dt) { if ((this.still += dt) > 0.4) this.roll = 0; } else this.still = 0;
    this.pitch += dp;
    this.roll += dr;
    if (Math.abs(this.pitch) < 0.2 && Math.abs(this.roll) < 0.2) this.low = h;
    this.low = Math.min(this.low, h);
    if (nose > 0.72) this.up = true;
    if (nose < -0.72) this.down = true;
    if (up < -0.6) this.back = true;
    if (Math.abs(this.pitch) > 5.7 && this.up && this.down && this.back) return this.done(this.pitch > 0 ? 'Loop' : 'Outside loop', this.pitch > 0 ? 500 : 900);
    if (Math.abs(this.roll) > 6 && Math.abs(nose) < 0.75) return this.done('Roll', 250);
    // held upside down and level: every second counts, up to five at a time
    if (up < -0.75 && Math.abs(nose) < 0.35 && Math.abs(dr) < 0.5 * dt) {
      const was = Math.floor(this.over);
      this.over += dt;
      if (Math.floor(this.over) > was && this.over < 6) return { name: 'Upside down', points: 60, low: 1 };
    } else if (up > 0) this.over = 0;
    return null;
  }
  done(name, points) {
    this.same = name === this.name ? this.same + 1 : 0;
    this.name = name;
    const low = this.low < 60 ? 2 : this.low < 150 ? 1.5 : 1;
    this.clear();
    return { name, points: Math.round((points * low * Math.max(0.25, 0.7 ** this.same)) / 10) * 10, low };
  }
}

/** How a landing on a mark scores: metres past or short of it, metres off the centreline, and the sink rate. */
export function landingScore(along, side, sink, bounces = 0) {
  return Math.max(0, Math.round((1000 - Math.abs(along) * 4 - Math.abs(side) * 25 - Math.max(0, sink - 1) * 160 - bounces * 120) / 5) * 5);
}

export const showValue = (run, v) => (run.unit === 'time' ? `${v.toFixed(2)} s` : run.unit === 'distance' ? `${Math.round(v * FT).toLocaleString('en-US')} ft` : `${Math.round(v).toLocaleString('en-US')} points`);

const strip = (id) => APPROACHES.find((a) => a.id === id);
const slow = (craft) => { const a = AIR[craft.id] ?? AIR.sky; return Math.min(craft.speed ?? 60, Math.max(a.stall * 2, 58)); };

/**
 * A run under way. `from`: where the craft is put ({x, z, heading, speed, height above the ground or `y`}); `step(m, dt)`
 * takes how the craft moves and returns true once it is over: then `value` (null when it does not count) and `note` say
 * how it went. `aim` is the next place to go ({x, z, y above the ground, name}) and `line` what to show meanwhile.
 * `m`: {x, z, height, speed, q, under (true below a bridge deck), landed, touch ({sink, side, along, strip} once the
 * wheels meet the ground), roof, building}.
 */
class Run {
  constructor(def, craft) { Object.assign(this, { def, craft, time: 0, value: null, note: '', line: '', aim: null, said: null, over: false }); }
  end(value, note) { this.over = true; this.value = value; this.note = note; this.aim = null; return true; }
}

class LowRun extends Run {
  constructor(def, craft, track, bridge = null) {
    super(def, craft);
    const a = track.at(0);
    Object.assign(this, { track, bridge, along: 0, points: 0, lost: 0, under: false });
    const back = craft.kind === 'heli' ? 40 : 260;
    this.from = { x: a.x - Math.sin(a.heading) * back, z: a.z + Math.cos(a.heading) * back, heading: a.heading, height: craft.kind === 'heli' ? 18 : 32, speed: craft.kind === 'heli' ? 0 : slow(craft) };
    this.limit = track.length / (craft.kind === 'heli' ? 18 : 24) + 12;
    this.look(0);
  }
  look(s) {
    const ahead = this.track.at(Math.min(this.track.length, s + 170));
    this.aim = { x: ahead.x, z: ahead.z, y: 5, name: '' };
  }
  step(m, dt) {
    this.time += dt;
    const { s, off } = this.track.locate(m.x, m.z, this.along), pays = off < 45 ? lowPays(m.height) : 0;
    if (s > this.along) {
      if (off < 45) this.points += (s - this.along) * pays;
      this.along = s;
    }
    this.lost = off > 140 ? this.lost + dt : 0;
    if (this.bridge && m.under && !this.under && Math.hypot(m.x - this.bridge[0], m.z - this.bridge[1]) < 34) {
      this.under = true;
      this.points += 1500;
      this.said = 'Under the bridge · +1,500';
    }
    this.look(s);
    this.line = `${Math.round(this.points).toLocaleString('en-US')} points · ${this.along <= 0 && this.time < 8 ? 'Straight ahead' : off >= 45 ? 'Back to the line' : pays ? `×${pays}` : 'Lower'} · ${Math.round((this.along / this.track.length) * 100)}%`;
    if (this.along >= this.track.length - 12) return this.end(this.points, this.bridge ? (this.under ? 'Under the bridge as well' : 'Over the bridge: under it pays 1,500') : this.def.id === 'river' ? 'The whole channel' : 'As far as town');
    if (this.lost > 6) return this.end(null, 'Too far from the line');
    if (this.time > this.limit) return this.end(null, 'Out of time');
    return false;
  }
}

class BridgeRun extends Run {
  constructor(def, craft) {
    super(def, craft);
    this.next = 0;
    // out over the rail yard, in line with the tracks that lead under the first one
    this.from = { x: 1156, z: 2412, heading: course([1156, 2412], [754, 2368]), height: craft.kind === 'heli' ? 20 : 45, speed: craft.kind === 'heli' ? 0 : slow(craft) };
    this.look();
  }
  look() { const o = OPENINGS[this.next]; this.aim = { x: o.at[0], z: o.at[1], y: 2.5, name: o.name }; }
  step(m, dt) {
    this.time += dt;
    const o = OPENINGS[this.next];
    if (m.under && Math.hypot(m.x - o.at[0], m.z - o.at[1]) < o.near) {
      this.next++;
      if (this.next === OPENINGS.length) return this.end(this.time, 'Under both bridges');
      this.said = `${o.name} · ${this.time.toFixed(1)} s`;
      this.look();
    }
    this.line = `${this.time.toFixed(1)} s · ${this.next + 1} of ${OPENINGS.length} · ${OPENINGS[this.next].name}`;
    return this.time > 240 ? this.end(null, 'Out of time') : false;
  }
}

class ShowRun extends Run {
  constructor(def, craft) {
    super(def, craft);
    this.points = 0;
    this.count = 0;
    this.tricks = new Tricks();
    this.full = true; // no loops with the simple controls
    this.from = { x: 3950, z: 3900, heading: 0.35, height: 330, speed: Math.min(craft.speed * 1.12, (AIR[craft.id] ?? AIR.sky).top * 0.93) };
  }
  step(m, dt) {
    this.time += dt;
    const t = m.q ? this.tricks.step(m.q, m.height, dt) : null;
    if (t) {
      this.points += t.points;
      if (t.name !== 'Upside down') this.count++;
      this.said = `${t.name} +${t.points}${t.low > 1 ? ` · low ×${t.low}` : ''}`;
    }
    this.line = `${Math.max(0, 60 - this.time).toFixed(0)} s · ${this.points.toLocaleString('en-US')} points${this.said ? ` · ${this.said}` : ''}`;
    return this.time >= 60 ? this.end(this.points || null, this.points ? `${this.count} loops and rolls` : 'Pull all the way round for a loop, or roll all the way over') : false;
  }
}

class LandingRun extends Run {
  constructor(def, craft, id) {
    super(def, craft);
    this.strip = strip(id);
    this.by = null;
    this.bounces = 0;
    this.from = { approach: id, out: 1500 };
    const [x, z] = this.strip.frame.at(this.strip.displaced + TOUCH_POINT);
    this.mark = [x, z];
    this.aim = { x, z, y: 0, name: 'Touch down here' };
  }
  step(m, dt) {
    this.time += dt;
    const [s, t] = this.strip.frame.local(m.x, m.z), past = s - this.strip.displaced - TOUCH_POINT;
    if (m.touch) {
      if (this.by) this.bounces++;
      this.by = { past, side: t, sink: m.touch.sink };
      this.since = 0;
    }
    if (this.by) {
      if (Math.abs(this.by.side) > this.strip.width / 2 + 3 || s < -5 || s > this.strip.frame.length) return this.end(null, 'Beside the strip');
      const score = landingScore(this.by.past, this.by.side, this.by.sink, this.bounces);
      this.line = `${score.toLocaleString('en-US')} points`;
      if ((this.since += dt) > (m.landed ? 0.6 : 4)) return this.end(score, `${Math.round(Math.abs(this.by.past) * FT)} ft ${this.by.past < 0 ? 'short' : 'long'} · ${Math.round(Math.abs(this.by.side) * FT)} ft off center · ${Math.round(this.by.sink * FT * 60)} ft/min`);
      return false;
    }
    this.line = past < 0 ? `${Math.round((-past * FT) / 50) * 50} ft to the mark` : `${Math.round(past * FT)} ft past the mark`;
    return past > 650 || this.time > 150 ? this.end(null, 'Flew past the strip') : false;
  }
}

class GlideRun extends Run {
  constructor(def, craft) {
    super(def, craft);
    this.dead = true;
    this.strip = strip('32');
    const a = AIR[craft.id] ?? AIR.sky, high = 460, far = Math.min(4300, a.glide * high * 0.62), frame = this.strip.frame;
    const [x, z] = frame.at(this.strip.displaced + TOUCH_POINT - far * 0.84, -far * 0.5);
    this.from = { x, z, heading: frame.heading, height: high, speed: a.stall * 1.6 };
    const [mx, mz] = frame.at(this.strip.displaced + 260);
    this.aim = { x: mx, z: mz, y: 0, name: 'Runway 32' };
  }
  step(m, dt) {
    this.time += dt;
    this.line = `${Math.round((m.height * FT) / 10) * 10} ft left · ${Math.round(Math.hypot(m.x - this.aim?.x, m.z - this.aim?.z) * FT / 100) * 100} ft to go`;
    if (m.touch) this.by = { sink: m.touch.sink, on: APPROACHES.find((a) => { const [s, t] = a.frame.local(m.x, m.z); return s > 0 && s < a.frame.length && Math.abs(t) < a.width / 2 + 2; }) ?? null, x: m.x, z: m.z };
    if (this.by && m.landed && (this.since = (this.since ?? 0) + dt) > 0.8) {
      const { on, sink } = this.by, off = on ? Math.abs(on.frame.local(this.by.x, this.by.z)[1]) : 0;
      return this.end(Math.max(50, Math.round(((on ? 1000 - off * 12 : 350) - Math.max(0, sink - 1) * 130) / 5) * 5), on ? `Down on ${on.grass ? 'the grass strip' : 'the runway'}` : 'Down in a field, in one piece');
    }
    return this.time > 200 ? this.end(null, 'Out of time') : false;
  }
}

class DropRun extends Run {
  constructor(def, craft) {
    super(def, craft);
    this.from = { x: GREEN.at[0] - 420, z: GREEN.at[1] + 330, heading: course([-420, 330], [0, 0]), height: 950, speed: 50 };
    this.aim = { x: GREEN.at[0], z: GREEN.at[1], y: 0, name: 'The green' };
  }
  step(m, dt) {
    this.time += dt;
    const d = Math.hypot(m.x - GREEN.at[0], m.z - GREEN.at[1]);
    this.line = `${Math.round(d * FT).toLocaleString('en-US')} ft from the middle of the green`;
    if (m.landed) return this.end(d, d < 3 ? 'Dead center' : d < GREEN.radius ? 'On the green' : 'Missed the green');
    return false;
  }
}

class RoofRun extends Run {
  constructor(def, craft) {
    super(def, craft);
    this.places = [...ROOFS, PAD];
    this.next = 0;
    this.sat = 0;
    this.from = { x: PAD.at[0], z: PAD.at[1], heading: Math.PI / 2, height: 0, speed: 0 };
    this.look();
  }
  look() { const p = this.places[this.next]; this.aim = { x: p.at[0], z: p.at[1], y: null, name: p.name }; }
  step(m, dt) {
    this.time += dt;
    const p = this.places[this.next], d = Math.hypot(m.x - p.at[0], m.z - p.at[1]), on = m.landed && d < (p === PAD ? 9 : 24) && (p === PAD || m.roof);
    this.sat = on ? this.sat + dt : 0;
    if (this.sat > 0.4) {
      this.next++;
      this.sat = 0;
      if (this.next === this.places.length) return this.end(this.time, 'All three roofs and back');
      this.said = `${p.name[0].toUpperCase()}${p.name.slice(1)} · ${this.time.toFixed(1)} s`;
      this.look();
    }
    this.line = `${this.time.toFixed(1)} s · ${this.next + 1} of ${this.places.length} · Land on ${this.places[this.next].name}`;
    return this.time > 420 ? this.end(null, 'Out of time') : false;
  }
}

/** Start run `id` with `craft` ({kind: 'plane' | 'heli' | 'chute', id, speed}): a Run, or null when there is none. */
export function beginRun(id, craft) {
  const def = runById(id);
  if (!def || !def.craft.includes(craft.kind)) return null;
  if (id === 'river') return new LowRun(def, craft, new Track(RIVER));
  if (id === 'highway') return goesUnder(craft) ? new LowRun(def, craft, new Track(HIGHWAY), OPENINGS[1].at) : new LowRun(def, craft, new Track(tightest(craft) > 150 ? STRAIGHT : HIGHWAY.slice(0, 12)));
  if (id === 'bridges') return new BridgeRun(def, craft);
  if (id === 'show') return new ShowRun(def, craft);
  if (id === 'spot') return new LandingRun(def, craft, '32');
  if (id === 'grass') return new LandingRun(def, craft, '20');
  if (id === 'glide') return new GlideRun(def, craft);
  if (id === 'drop') return new DropRun(def, craft);
  return new RoofRun(def, craft);
}

/** Its tightest turn at a speed that is safe low down (m). */
const tightest = (craft) => { const a = craft.kind === 'plane' ? AIR[craft.id] ?? AIR.sky : null; return a ? (a.stall * 2) ** 2 / (9.81 * Math.sqrt(a.pull ** 2 - 1)) : 0; };
/** The lowest of the bridges leaves 14 ft: only something small goes under it. */
const goesUnder = (craft) => craft.kind !== 'plane' || ((craft.height ?? 1.4) * 1.85 < 3.6 && (craft.span ?? 11) < 14);
/** What `craft` can fly, in the order of the list: nothing is offered that its size or its turns make impossible. */
export function runsFor(craft) {
  return RUNS.filter((r) => r.craft.includes(craft.kind) && (r.id !== 'river' || tightest(craft) < 90) && (r.id !== 'bridges' || goesUnder(craft)));
}

const KEY = 'cta.flight-runs.v1';
/** The best values, one for each run and craft, in this browser. */
export class Bests {
  constructor(storage = () => globalThis.localStorage) {
    this.storage = storage;
    this.all = {};
    try { const v = JSON.parse(storage()?.getItem(KEY) ?? '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) this.all = v; } catch { /* private mode, or not ours */ }
  }
  get(run, craft) { const v = this.all[run]?.[craft]; return Number.isFinite(v) && v >= 0 ? v : null; }
  /** True when `value` beats what was there (it is kept then). */
  offer(def, craft, value) {
    if (!Number.isFinite(value)) return false;
    const was = this.get(def.id, craft);
    if (was !== null && (def.better === 'less' ? value >= was : value <= was)) return false;
    (this.all[def.id] = typeof this.all[def.id] === 'object' && this.all[def.id] ? this.all[def.id] : {})[craft] = Math.round(value * 100) / 100;
    try { this.storage()?.setItem(KEY, JSON.stringify(this.all)); } catch { /* it still counts until the page closes */ }
    return true;
  }
}
/** Bearing to `aim` from the craft, relative to its nose (radians, right positive). */
export const offNose = (m, aim) => wrap(course([m.x, m.z], [aim.x, aim.z]) - m.heading);
