// Live air traffic over Chillicothe: airliners crossing at cruise level on the north-Missouri routes (Kansas City to
// Chicago and the like) with contrails, small aircraft and business jets using CHT itself (taxi out, take off and land
// on runway 14/32 into the wind, park on the ramp), a rare B-2 style bomber passing low on its way to or from Whiteman
// (150 km south) and pairs of fighters passing through. Every callsign and marking is fictional.
//
// Bounded: at most MAX planes, a few of each kind; they despawn well beyond the map or, parked, out of view. They give
// way to the player's aircraft (turn and climb away, or go around), collide with it, take damage from gunfire (smoke,
// fire, engine out, a spiral down) and crash; military crews eject. Pure: no three.js, no DOM, no clock; rng passed in.
// airport-life.js steps it and turns its events into explosions, wrecks, radio calls and police.
import { RUNWAY, TAXIWAYS, runwayFrame, runwayLevel } from './airport-ground-layout.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rad = (d) => (d * Math.PI) / 180;
const G = 9.81;

/** Field elevation (m) and the map's middle, the point the cruise routes and passers-by are laid out around. */
export const FIELD_Y = 238.75;
export const CENTRE = Object.freeze([1500, 1000]);

/**
 * Aircraft kinds. span (m); speeds m/s (vr rotation, approach, climb-out); climb m/s; alt [lo, hi] m above the field
 * (cruise traffic: above sea level); health; model: what airport-air-view.js draws; loud: relative source level.
 */
export const KINDS = Object.freeze({
  airliner: Object.freeze({ span: 35, cruise: 236, alt: [10000, 11300], health: 300, model: 'airliner', loud: 0.7, jet: true, cruiseLevel: true }),
  heavy: Object.freeze({ span: 62, cruise: 246, alt: [10700, 11900], health: 420, model: 'heavy', loud: 0.85, jet: true, cruiseLevel: true }),
  bizjet: Object.freeze({ span: 16, cruise: 120, approach: 64, vr: 56, climb: 13, roll: 2.4, health: 120, model: 'bizjet', loud: 0.6, jet: true, local: true }),
  turboprop: Object.freeze({ span: 17, cruise: 88, approach: 52, vr: 46, climb: 9, roll: 2.0, health: 110, model: 'turboprop', loud: 0.5, prop: true, local: true }),
  single: Object.freeze({ span: 11, cruise: 52, approach: 33, vr: 28, climb: 4.5, roll: 1.7, health: 60, model: 'single', loud: 0.3, prop: true, local: true }),
  bomber: Object.freeze({ span: 52, cruise: 165, alt: [650, 1350], health: 520, model: 'wing', loud: 1.0, jet: true, military: true, eject: 2 }),
  fighter: Object.freeze({ span: 13, cruise: 232, alt: [700, 2300], health: 170, model: 'falcon', loud: 1.0, jet: true, military: true, eject: 1 }),
  // the player's own plane after a mid-air collision falls through here as debris (model: its FLEET id)
  debris: Object.freeze({ span: 12, cruise: 60, health: 1, model: 'sky', loud: 0.2 }),
});

/** Limits: planes at once, of each group, parachutes, and how far out traffic lives. */
export const AIR = Object.freeze({
  max: 8, cruise: 3, local: 2, military: 2, chutes: 4,
  cruiseEvery: [28, 75], localEvery: [55, 140], fightersEvery: [300, 640], bomberEvery: [420, 900],
  firstLocal: 12, firstFighters: 150, firstBomber: 300,
  despawn: 42000, // m from CENTRE: nothing lives beyond this
  localExit: 11000, // m from the airport: departures and go-arounds leave the scene
});

/** Cruise routes over north Missouri: track bearing (deg), lateral offset of the airway from CENTRE (m, + right). */
export const ROUTES = Object.freeze([
  Object.freeze({ name: 'Kansas City–Chicago', bearing: 58, offset: -7500 }),
  Object.freeze({ name: 'Chicago–Kansas City', bearing: 238, offset: 9000 }),
  Object.freeze({ name: 'Kansas City–Des Moines', bearing: 12, offset: -14000 }),
  Object.freeze({ name: 'Des Moines–Kansas City', bearing: 192, offset: 16000 }),
  Object.freeze({ name: 'St. Louis–Omaha', bearing: 296, offset: 18000 }),
  Object.freeze({ name: 'Denver–St. Louis', bearing: 97, offset: 4000 }),
  Object.freeze({ name: 'Memphis–Minneapolis', bearing: 336, offset: -11000 }),
]);

const AIRLINE = ['Bluestem', 'Riverline', 'Plainsway', 'Prairie Star', 'Loess Air'];
const LETTERS = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'Kilo', 'Lima', 'Mike', 'November', 'Papa', 'Romeo', 'Sierra', 'Tango', 'Victor', 'Whiskey', 'Yankee', 'Zulu'];
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const LOCAL_TYPE = { bizjet: 'Swiftjet', turboprop: 'Prairie Twin', single: 'Larkspur' }; // fictional type names on the radio
const spoken = (n) => String(n).split('').map((d) => DIGITS[+d]).join(' ');

// ---------------------------------------------------------------- runway and taxi graph

const MAIN = runwayFrame('14', '32');
const LANDING = Object.freeze({
  // landing toward 14 (heading 143.6): threshold at s = 0, rolling toward s = length
  '14': Object.freeze({ id: '14', heading: MAIN.heading, sign: 1, threshold: 0 }),
  '32': Object.freeze({ id: '32', heading: wrap(MAIN.heading + Math.PI), sign: -1, threshold: MAIN.length }),
});
/** Runway in use: land and take off into the wind ([x, z] the air moves toward). */
export function activeRunway(wind = [0, 0]) {
  const [wx, wz] = wind;
  const along = wx * MAIN.f[0] + wz * MAIN.f[1]; // wind blowing toward +s (from 14 toward 32) is a tailwind on 14
  return along > 0.3 ? LANDING['32'] : LANDING['14'];
}
/** Where (x, z) is on runway 14/32: [s along from the 14 end, t across]. */
export const runwayLocal = (x, z) => MAIN.local(x, z);
/** True when (x, z) is on the runway or within `margin` metres of its paving. */
export function onRunwayArea(x, z, margin = 0) {
  const [s, t] = MAIN.local(x, z);
  return s > -margin && s < MAIN.length + margin && Math.abs(t) < RUNWAY.width / 2 + margin;
}

/** Ramp spots for visiting traffic, clear of the air-show stands: [x, z, nose bearing deg, node it joins]. */
export const RAMP = Object.freeze([
  Object.freeze({ id: 'north', at: [5127.5, 3221.5], nose: 56, join: [5143.4, 3230.9] }),
  Object.freeze({ id: 'main', at: [5178.6, 3345.6], nose: 56, join: [5199.7, 3333.1] }),
]);

/** Taxi graph: taxiway centreline vertices, the ramp spots and runway 14/32 between its connectors. */
export function taxiGraph() {
  const nodes = [], edges = [];
  const node = (x, z, runway = false) => {
    for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 2) return i;
    nodes.push({ x, z, runway, s: runway ? MAIN.local(x, z)[0] : null });
    edges.push([]);
    return nodes.length - 1;
  };
  const link = (a, b, k = 1) => {
    const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) * k;
    edges[a].push([b, d]);
    edges[b].push([a, d]);
  };
  for (const t of TAXIWAYS) {
    if (t.id === 'X' || t.id === 'TL1' || t.id === 'TL2') continue;
    let prev = null;
    for (const [x, z] of t.pts) {
      const [s, off] = MAIN.local(x, z);
      const i = node(x, z, Math.abs(off) < 3 && s > -5 && s < MAIN.length + 5);
      if (prev !== null && prev !== i) link(prev, i);
      prev = i;
    }
  }
  const runway = nodes.map((n, i) => [n, i]).filter(([n]) => n.runway).sort((a, b) => a[0].s - b[0].s);
  for (let k = 1; k < runway.length; k++) link(runway[k - 1][1], runway[k][1], 3); // taxi on the runway only when needed
  for (const spot of RAMP) {
    const j = node(...spot.join), i = node(...spot.at);
    link(i, j);
  }
  return { nodes, edges, runway: runway.map(([, i]) => i) };
}
const GRAPH = taxiGraph();
const nearestNode = (x, z, filter = () => true) => {
  let best = -1, d = Infinity;
  GRAPH.nodes.forEach((n, i) => { const e = Math.hypot(n.x - x, n.z - z); if (e < d && filter(n, i)) { d = e; best = i; } });
  return best;
};
/** Shortest taxi path between graph nodes, as [x, z] points. */
export function taxiPath(from, to) {
  const n = GRAPH.nodes.length, dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const [v, w] of GRAPH.edges[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  if (dist[to] === Infinity) return null;
  const out = [];
  for (let i = to; i >= 0; i = prev[i]) out.unshift([GRAPH.nodes[i].x, GRAPH.nodes[i].z]);
  return out;
}
/** Departure end of the active runway: [graph node, x, z]. */
function departureEnd(rw) {
  const ends = GRAPH.runway;
  const i = rw.sign > 0 ? ends[0] : ends[ends.length - 1];
  return i;
}
/** The runway exit ahead of a rolling plane at s (direction sign): the next connector node at least `ahead` m on. */
function exitAhead(s, sign, ahead = 0) {
  const ends = GRAPH.runway.map((i) => [i, GRAPH.nodes[i].s]);
  const list = sign > 0 ? ends : ends.slice().reverse();
  for (const [i, ns] of list) if ((ns - s) * sign >= ahead) return i;
  return list[list.length - 1][0];
}

// ---------------------------------------------------------------- the traffic

export class AirTraffic {
  /**
   * @param {{rng?: () => number, groundAt?: (x, z) => number}} opts groundAt: terrain height, for crashes away from the
   *   field (defaults to the field elevation)
   */
  constructor({ rng = Math.random, groundAt = null } = {}) {
    this.rng = rng;
    this.groundAt = groundAt ?? (() => FIELD_Y);
    this.planes = [];
    this.chutes = [];
    this.events = [];
    this.time = 0;
    this.nextId = 1;
    this.runwayOwner = null;
    this.timers = { cruise: 4 + rng() * 10, local: AIR.firstLocal, fighters: AIR.firstFighters + rng() * 120, bomber: AIR.firstBomber + rng() * 240 };
    this.enabled = true;
  }

  /** Events since the last call: {type: 'radio'|'crash'|'eject'|'collide'|'hit'|'stricken', ...}. */
  takeEvents() {
    // two buffers swapped each call: read the result before the next step
    const out = this.events;
    this.events = this.spent ?? [];
    this.events.length = 0;
    this.spent = out;
    return out;
  }
  radio(text, from = null) { this.events.push({ type: 'radio', text, from }); }
  count(test) { let n = 0; for (const p of this.planes) if (test(p)) n++; return n; }
  get(id) { return this.planes.find((p) => p.id === id) ?? null; }
  range(a, b) { return a + (b - a) * this.rng(); }
  pick(list) { return list[Math.floor(this.rng() * list.length) % list.length]; }

  /** A new plane of `kind` (KINDS) with state fields. */
  make(kind, fields) {
    const k = KINDS[kind];
    const p = {
      id: this.nextId++, kind, model: k.model, span: k.span, x: 0, y: FIELD_Y, z: 0, heading: 0, pitch: 0, bank: 0, speed: k.cruise,
      vy: 0, phase: 'transit', health: k.health, max: k.health, smoke: 0, fire: false, engineOut: false, stricken: false,
      contrail: false, age: 0, avoid: 0, avoidTurn: 0, avoidClimb: 0, path: null, along: 0, wait: 0, callsign: '', leader: null,
      ejected: false, power: 0.7, gear: false, onGround: false, ...fields,
    };
    this.planes.push(p);
    return p;
  }

  /** Spawn now (also the debug and test hook). Returns the plane (the lead of a fighter pair) or null when full. */
  spawn(kind, opts = {}) {
    if (this.planes.length >= AIR.max) return null;
    const k = KINDS[kind];
    if (!k) return null;
    if (k.cruiseLevel) return this.spawnCruise(kind, opts);
    if (kind === 'bomber') return this.spawnPass('bomber', opts);
    if (kind === 'fighter') return this.spawnPass('fighter', opts);
    if (k.local) return opts.depart ? this.spawnDeparture(kind, opts) : this.spawnArrival(kind, opts);
    return null;
  }

  /** Straight line across: from `L` m before the point nearest CENTRE to `L` m past it. */
  line(bearing, offset, L) {
    const h = rad(bearing), f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)];
    const c = [CENTRE[0] + r[0] * offset, CENTRE[1] + r[1] * offset];
    return { heading: wrap(h), from: [c[0] - f[0] * L, c[1] - f[1] * L], to: [c[0] + f[0] * L, c[1] + f[1] * L] };
  }

  spawnCruise(kind, { route = null, along = null } = {}) {
    const R = route ?? this.pick(ROUTES);
    const L = 36000;
    const { heading, from, to } = this.line(R.bearing, R.offset + this.range(-2500, 2500), L);
    const k = KINDS[kind];
    const p = this.make(kind, { phase: 'transit', heading, x: from[0], z: from[1], y: Math.round(this.range(...k.alt) / 300) * 300 + 30,
      to, route: R.name, contrail: this.rng() < 0.78, persist: this.range(35, 110), callsign: `${this.pick(AIRLINE)} ${100 + Math.floor(this.rng() * 2800)}` });
    if (along != null) { p.x += Math.sin(heading) * along; p.z -= Math.cos(heading) * along; }
    return p;
  }

  /** Bomber or fighter pair passing over or near the town. */
  spawnPass(kind, { bearing = null, offset = null, along = null, over = null, before = 4000 } = {}) {
    const k = KINDS[kind];
    if (kind === 'fighter' && this.planes.length > AIR.max - 2) return null;
    const b = bearing ?? (kind === 'bomber' ? (this.rng() < 0.5 ? 0 : 180) + this.range(-18, 18) : this.range(0, 360));
    const L = kind === 'bomber' ? 22000 : 25000;
    if (over) {
      // a pass straight over a point (the player's stolen jet, a screenshot): start `before` metres short of it
      const h = rad(b), dx = over[0] - CENTRE[0], dz = over[1] - CENTRE[1];
      offset = dx * Math.cos(h) + dz * Math.sin(h);
      along = L + (dx * Math.sin(h) - dz * Math.cos(h)) - before;
    }
    const { heading, from, to } = this.line(b, offset ?? this.range(-1, 1) * (kind === 'bomber' ? 2500 : 4500), L);
    const y = FIELD_Y + this.range(...k.alt);
    const call = kind === 'bomber' ? `Raven ${11 + Math.floor(this.rng() * 30)}` : `Thunder ${21 + Math.floor(this.rng() * 40)}`;
    const lead = this.make(kind, { phase: 'transit', heading, x: from[0], z: from[1], y, to, callsign: call, weave: this.range(0, 6.28) });
    if (along != null) { lead.x += Math.sin(heading) * along; lead.z -= Math.cos(heading) * along; }
    if (kind === 'fighter') {
      const wing = this.make(kind, { phase: 'transit', heading, x: lead.x, z: lead.z, y, to, callsign: call + ' two', leader: lead.id, slot: [42, 26, -6] });
      this.formation(wing, lead, 1);
    }
    return lead;
  }

  /** A visitor on an 8 km final for the runway in use (shorter for the light single). */
  spawnArrival(kind, { runway = null, wind = [0, 0], distance = null } = {}) {
    const rw = runway ? LANDING[runway] : activeRunway(wind);
    const k = KINDS[kind];
    const d = distance ?? (kind === 'single' ? 4200 : kind === 'turboprop' ? 6500 : 8500);
    const td = this.touchdownS(rw, kind);
    const [x, z] = MAIN.at(td - rw.sign * d, 0);
    const reg = `${this.pick(['Two', 'Four', 'Six', 'Seven', 'Niner'])} ${this.pick(LETTERS)} ${this.pick(LETTERS)}`;
    const p = this.make(kind, { phase: 'final', runway: rw.id, heading: rw.heading, x, z, speed: k.approach, gear: true, power: 0.35,
      y: this.glide(rw, kind, d), callsign: `${LOCAL_TYPE[kind]} ${reg}` });
    this.radio(`Chillicothe traffic, ${p.callsign}, ${Math.round(d / 1609)} mile final runway ${spoken(rw.id)}, full stop, Chillicothe.`, p.id);
    return p;
  }

  /** A visitor parked on the ramp, about to start up and depart. */
  spawnDeparture(kind, { spot = null, wind = [0, 0], seen = null } = {}) {
    const free = RAMP.filter((r) => !this.planes.some((p) => p.spot === r.id) && !(seen?.(r.at[0], FIELD_Y + 2, r.at[1], 20)));
    const s = spot ? RAMP.find((r) => r.id === spot) : this.pick(free.length ? free : [null]);
    if (!s) return null;
    const reg = `${this.pick(['Three', 'Five', 'Eight', 'One'])} ${this.pick(LETTERS)} ${this.pick(LETTERS)}`;
    const p = this.make(kind, { phase: 'parked', spot: s.id, x: s.at[0], z: s.at[1], y: runwayLevel(...s.at), heading: rad(s.nose), speed: 0, power: 0,
      gear: true, onGround: true, wait: this.range(4, 12), next: 'start', callsign: `${LOCAL_TYPE[kind]} ${reg}`, wind });
    return p;
  }

  /** Touchdown point (s along the runway) for a kind landing on runway `rw`. */
  touchdownS(rw, kind) { return rw.threshold + rw.sign * (kind === 'single' ? 140 : kind === 'turboprop' ? 230 : 300); }
  /** Height on the 3 degree glidepath `d` m before touchdown (crossing the threshold at 15 m). */
  glide(rw, kind, d) {
    const [x, z] = MAIN.at(this.touchdownS(rw, kind), 0);
    return runwayLevel(x, z) + Math.max(0, d) * Math.tan(rad(3));
  }

  /** Hold a wingman in its slot off the leader ([right, behind, up] m). */
  formation(p, lead, dt) {
    const [right, back, up] = p.slot;
    const s = Math.sin(lead.heading), c = Math.cos(lead.heading);
    const tx = lead.x + c * right - s * back, tz = lead.z + s * right + c * back;
    const k = Math.min(1, dt * 2);
    p.x += (tx - p.x) * k;
    p.z += (tz - p.z) * k;
    p.y += (lead.y + up - p.y) * k;
    p.heading = lead.heading;
    p.bank = lead.bank;
    p.pitch = lead.pitch;
    p.speed = lead.speed;
  }

  /**
   * One step. ctx: {wind: [x, z], player: {flying, x, y, z, heading, speed, vy, span} | null, blockRunway: bool,
   * obstacles: [[x, z, r]...] on the ground (the player, their car, parked aircraft), seen(x, y, z, r) -> bool,
   * focus: [x, z] the camera or player (spawn and despawn decisions)}.
   */
  step(dt, ctx = {}) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.2);
    this.time += dt;
    if (this.enabled) this.schedule(dt, ctx);
    for (const p of this.planes) {
      p.age += dt;
      if (p.stricken) this.fall(p, dt);
      else if (p.leader != null) {
        const lead = this.get(p.leader);
        if (lead && !lead.stricken && lead.phase === 'transit') { this.formation(p, lead, dt); this.avoidPlayer(p, ctx, dt); }
        else p.leader = null;
      } else if (p.phase === 'transit') this.transit(p, dt, ctx);
      else this.local(p, dt, ctx);
      if (!p.stricken && p.health < p.max * 0.72) p.smoke = clamp(1 - p.health / (p.max * 0.72), 0.15, 1);
      this.collide(p, ctx);
    }
    let spent = false;
    for (const c of this.chutes) { this.drift(c, dt, ctx); spent ||= c.gone; }
    if (spent) this.chutes = this.chutes.filter((c) => !c.gone);
    this.cull(ctx);
  }

  schedule(dt, ctx) {
    const t = this.timers;
    t.cruise -= dt; t.local -= dt; t.fighters -= dt; t.bomber -= dt;
    if (t.cruise <= 0) {
      t.cruise = this.range(...AIR.cruiseEvery);
      if (this.count((p) => KINDS[p.kind].cruiseLevel) < AIR.cruise) this.spawn(this.rng() < 0.2 ? 'heavy' : 'airliner');
    }
    if (t.local <= 0) {
      t.local = this.range(...AIR.localEvery);
      if (this.count((p) => KINDS[p.kind].local) < AIR.local) {
        const kind = this.pick(['single', 'single', 'turboprop', 'bizjet']);
        if (this.rng() < 0.5 || ctx.blockRunway) this.spawn(kind, { depart: true, wind: ctx.wind, seen: ctx.seen });
        else this.spawn(kind, { wind: ctx.wind });
      }
    }
    if (t.fighters <= 0) {
      t.fighters = this.range(...AIR.fightersEvery);
      if (this.count((p) => KINDS[p.kind].military) === 0) this.spawn('fighter');
    }
    if (t.bomber <= 0) {
      t.bomber = this.range(...AIR.bomberEvery);
      if (this.rng() < 0.6 && this.count((p) => p.kind === 'bomber') === 0) {
        const b = this.spawn('bomber');
        if (b) this.radio(`${b.callsign}, Kansas City Center, descend and maintain four thousand, report Chillicothe.`, b.id);
      }
    }
  }

  /** Straight and level toward `to`, with a gentle weave for the fighters; out of the way of the player first. */
  transit(p, dt, ctx) {
    if (this.avoidPlayer(p, ctx, dt)) return this.fly(p, dt);
    const want = Math.atan2(p.to[0] - p.x, -(p.to[1] - p.z));
    let turn = wrap(want - p.heading);
    if (p.kind === 'fighter') turn += Math.sin(this.time * 0.12 + (p.weave ?? p.id)) * 0.05;
    p.bank += (clamp(turn * 1.6, -0.6, 0.6) - p.bank) * Math.min(1, dt * 1.5);
    p.vy += (0 - p.vy) * Math.min(1, dt);
    this.fly(p, dt);
  }

  /** Coordinated flight: bank turns the heading, vy changes height; the nose follows the climb. */
  fly(p, dt) {
    p.heading = wrap(p.heading + (G * Math.tan(p.bank) / Math.max(30, p.speed)) * dt);
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z -= Math.cos(p.heading) * p.speed * dt;
    p.y += p.vy * dt;
    p.pitch += (Math.atan2(p.vy, p.speed) + (p.gear && !p.onGround ? 0.04 : 0.02) - p.pitch) * Math.min(1, dt * 2);
  }

  /**
   * Give way to the player's aircraft: when the closest approach in the next 12 s is under 220 m, turn away and climb or
   * dive away from it for a while (an arrival goes around instead). Returns true while avoiding.
   */
  avoidPlayer(p, ctx, dt) {
    const me = ctx.player;
    if (p.avoid > 0) {
      p.avoid -= dt;
      p.bank += (p.avoidTurn * 0.6 - p.bank) * Math.min(1, dt * 2.5);
      p.vy += (p.avoidClimb * Math.min(25, p.speed * 0.2) - p.vy) * Math.min(1, dt * 2);
      return true;
    }
    if (!me?.flying || p.onGround) return false;
    const rx = p.x - me.x, ry = p.y - me.y, rz = p.z - me.z;
    const d = Math.hypot(rx, ry, rz);
    if (d > 3000) return false;
    const vx = Math.sin(p.heading) * p.speed - Math.sin(me.heading) * me.speed;
    const vz = -Math.cos(p.heading) * p.speed + Math.cos(me.heading) * me.speed;
    const vy = p.vy - (me.vy ?? 0);
    const v2 = vx * vx + vy * vy + vz * vz;
    const t = v2 > 1 ? -(rx * vx + ry * vy + rz * vz) / v2 : 0;
    if (!(t > 0 && t < 12)) return false;
    const miss = Math.hypot(rx + vx * t, ry + vy * t, rz + vz * t);
    if (miss > 220) return false;
    if (p.phase === 'final') { this.goAround(p, 'traffic ahead'); return true; }
    // turn away from the side the player is on, and climb if above it (dive if well below)
    const side = Math.sin(p.heading) * -rz - -Math.cos(p.heading) * -rx; // >0: player to the right
    p.avoid = 7;
    p.avoidTurn = side > 0 ? -1 : 1;
    p.avoidClimb = ry > -30 ? 1 : -1;
    p.avoided = (p.avoided ?? 0) + 1;
    return true;
  }

  goAround(p, why) {
    const rw = LANDING[p.runway];
    const h = rw.heading;
    const [x, z] = [p.x + Math.sin(h) * AIR.localExit, p.z - Math.cos(h) * AIR.localExit];
    Object.assign(p, { phase: 'transit', to: [x, z], gear: false, power: 1, vy: KINDS[p.kind].climb, leaving: true });
    if (this.runwayOwner === p.id) this.runwayOwner = null;
    this.radio(`Chillicothe traffic, ${p.callsign}, going around runway ${spoken(rw.id)}, ${why}.`, p.id);
  }

  /** Visitors at CHT: final, rollout, taxi in, park, start, taxi out, line up, takeoff, climb out. */
  local(p, dt, ctx) {
    const k = KINDS[p.kind];
    if (p.phase === 'final') {
      const rw = LANDING[p.runway];
      const [s] = MAIN.local(p.x, p.z);
      const td = this.touchdownS(rw, p.kind);
      const d = (td - s) * rw.sign;
      if (this.avoidPlayer(p, ctx, dt)) return;
      if (d < 2600 && d > 400 && (ctx.blockRunway || (this.runwayOwner != null && this.runwayOwner !== p.id))) return this.goAround(p, ctx.blockRunway ? 'traffic on the runway' : 'traffic');
      if (d < 3000 && this.runwayOwner == null) this.runwayOwner = p.id;
      // track the centreline and the glidepath; flare over the last 60 m
      const [, off] = MAIN.local(p.x, p.z);
      p.heading = wrap(rw.heading + clamp(-off * rw.sign * 0.004, -0.2, 0.2));
      p.bank += (0 - p.bank) * Math.min(1, dt * 2);
      const want = this.glide(rw, p.kind, d) + (d < 60 ? -d * 0.02 : 0);
      p.vy = clamp((want - p.y) * 0.8, -6, 3);
      p.speed += (k.approach - p.speed) * Math.min(1, dt * 0.5);
      this.fly(p, dt);
      const ground = runwayLevel(p.x, p.z);
      if (d <= 0 || p.y <= ground) {
        Object.assign(p, { phase: 'rollout', y: ground, vy: 0, onGround: true, pitch: 0.03, power: 0.15, touchdown: this.time });
        this.events.push({ type: 'touchdown', id: p.id, x: p.x, z: p.z });
      }
      return;
    }
    if (p.phase === 'rollout') {
      const rw = LANDING[p.runway];
      const [s] = MAIN.local(p.x, p.z);
      if (!p.exit) p.exit = exitAhead(s, rw.sign, (p.speed * p.speed) / (2 * 2.2) + 30);
      const n = GRAPH.nodes[p.exit];
      const left = (n.s - s) * rw.sign;
      p.speed = Math.max(left > 60 ? 9 : 5, p.speed - 2.4 * dt);
      if (this.blocked(p, ctx)) p.speed = Math.max(0, p.speed - 6 * dt);
      p.heading = rw.heading;
      p.pitch += (0 - p.pitch) * Math.min(1, dt * 2);
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z -= Math.cos(p.heading) * p.speed * dt;
      p.y = runwayLevel(p.x, p.z);
      if (left <= 2) {
        const spot = RAMP.find((r) => !this.planes.some((q) => q !== p && q.spot === r.id)) ?? RAMP[0];
        const path = taxiPath(p.exit, nearestNode(...spot.at)) ?? [[n.x, n.z], spot.at];
        Object.assign(p, { phase: 'taxi', path, along: 0, spot: spot.id, next: 'parked', parkNose: rad(spot.nose) });
        if (this.runwayOwner === p.id) this.runwayOwner = null;
        this.radio(`Chillicothe traffic, ${p.callsign}, clear of runway ${spoken(rw.id)}, taxiing to the ramp.`, p.id);
      }
      return;
    }
    if (p.phase === 'taxi') return this.taxi(p, dt, ctx);
    if (p.phase === 'parked') {
      p.speed = 0;
      p.power = Math.max(0, p.power - dt * 0.3);
      if ((p.wait -= dt) > 0) return;
      if (p.next === 'leave') { p.gone = 'parked'; return; }
      // turnaround: after its stop a visitor starts up and departs from the runway in use
      Object.assign(p, { phase: 'start', wait: 6 });
      return;
    }
    if (p.phase === 'start') {
      p.power = Math.min(0.3, p.power + dt * 0.1);
      if ((p.wait -= dt) > 0) return;
      const rw = activeRunway(ctx.wind);
      const end = departureEnd(rw);
      const path = taxiPath(nearestNode(p.x, p.z), end);
      if (!path) { p.gone = 'parked'; return; }
      path.unshift([p.x, p.z]);
      Object.assign(p, { phase: 'taxi', path, along: 0, runway: rw.id, next: 'lineup', spot: null });
      this.radio(`Chillicothe traffic, ${p.callsign}, taxiing to runway ${spoken(rw.id)}, Chillicothe.`, p.id);
      return;
    }
    if (p.phase === 'lineup') {
      const rw = LANDING[p.runway];
      p.speed = 0;
      const turn = wrap(rw.heading - p.heading);
      p.heading = wrap(p.heading + clamp(turn, -0.5 * dt, 0.5 * dt));
      const free = this.runwayOwner == null || this.runwayOwner === p.id;
      if (Math.abs(turn) < 0.02 && free && !ctx.blockRunway && (p.wait -= dt) <= 0) {
        this.runwayOwner = p.id;
        Object.assign(p, { phase: 'takeoff', power: 1 });
        this.radio(`Chillicothe traffic, ${p.callsign}, departing runway ${spoken(rw.id)}, straight out, Chillicothe.`, p.id);
      }
      return;
    }
    if (p.phase === 'takeoff') {
      const rw = LANDING[p.runway];
      if (ctx.blockRunway && p.speed < k.vr * 0.6) { p.speed = Math.max(0, p.speed - 4 * dt); if (!p.speed) Object.assign(p, { phase: 'lineup', wait: 4 }); return; }
      p.speed += k.roll * dt;
      p.heading = rw.heading;
      p.x += Math.sin(p.heading) * p.speed * dt;
      p.z -= Math.cos(p.heading) * p.speed * dt;
      p.y = runwayLevel(p.x, p.z);
      if (p.speed >= k.vr) {
        const out = rw.heading + rad(this.range(-40, 40));
        Object.assign(p, { phase: 'transit', onGround: false, vy: k.climb, leaving: true, gear: false, pitch: 0.12,
          to: [p.x + Math.sin(out) * AIR.localExit * 1.2, p.z - Math.cos(out) * AIR.localExit * 1.2], climbTo: FIELD_Y + this.range(600, 1100) });
        if (this.runwayOwner === p.id) this.runwayOwner = null;
      }
    }
  }

  /** Something stands in the plane's way on the ground (within 2.2 spans ahead). */
  blocked(p, ctx) {
    const s = Math.sin(p.heading), c = Math.cos(p.heading);
    const near = (x, z, r) => {
      const dx = x - p.x, dz = z - p.z, along = dx * s - dz * c, side = Math.abs(dx * c + dz * s);
      return along > 0 && along < p.span * 1.2 + r + 6 && side < p.span * 0.5 + r;
    };
    for (const [x, z, r] of ctx.obstacles ?? []) if (near(x, z, r)) return true;
    for (const q of this.planes) if (q !== p && q.onGround && near(q.x, q.z, q.span * 0.45)) return true;
    return false;
  }

  /** Follow the taxi path at taxi speed, slower in the turns; stop for anything in the way. */
  taxi(p, dt, ctx) {
    const path = p.path;
    let i = 0, acc = 0;
    while (i < path.length - 1) {
      const len = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
      if (acc + len >= p.along) break;
      acc += len;
      i++;
    }
    if (i >= path.length - 1) {
      const [x, z] = path[path.length - 1];
      Object.assign(p, { x, z, speed: 0 });
      if (p.next === 'parked') Object.assign(p, { phase: 'parked', heading: p.parkNose ?? p.heading, wait: this.range(45, 110), next: this.rng() < 0.55 ? 'start' : 'leave' });
      else Object.assign(p, { phase: 'lineup', wait: 2 });
      return;
    }
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = (p.along - acc) / len;
    const toEnd = len - (p.along - acc);
    const nextTurn = i + 2 < path.length ? Math.abs(wrap(Math.atan2(path[i + 2][0] - b[0], -(path[i + 2][1] - b[1])) - Math.atan2(b[0] - a[0], -(b[1] - a[1])))) : 1;
    const want = this.blocked(p, ctx) ? 0 : toEnd < 25 && nextTurn > 0.5 ? 4 : 8;
    p.speed += clamp(want - p.speed, -3 * dt, 1.2 * dt);
    p.along += p.speed * dt;
    p.x = a[0] + (b[0] - a[0]) * t;
    p.z = a[1] + (b[1] - a[1]) * t;
    p.y = runwayLevel(p.x, p.z);
    const h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    p.heading = wrap(p.heading + clamp(wrap(h - p.heading), -1.2 * dt, 1.2 * dt));
    p.power = 0.2 + 0.1 * (p.speed / 8);
  }

  /** Shot or rammed: the engines quit, the plane rolls into a descending spiral and comes down. */
  fall(p, dt) {
    if (p.onGround) { p.gone = 'crashed'; return; }
    p.power = 0;
    p.bank += ((p.spin ?? 0.75) - p.bank) * Math.min(1, dt * 0.6);
    p.vy = Math.max(p.vy - 6 * dt, p.kind === 'debris' ? -55 : -38);
    p.speed = Math.max(KINDS[p.kind].cruiseLevel ? 140 : 45, p.speed - 3 * dt);
    p.heading = wrap(p.heading + (G * Math.tan(p.bank) / Math.max(30, p.speed)) * dt);
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z -= Math.cos(p.heading) * p.speed * dt;
    p.y += p.vy * dt;
    p.pitch += (Math.atan2(p.vy, p.speed) - p.pitch) * Math.min(1, dt * 1.5);
    const k = KINDS[p.kind];
    if (k.eject && !p.ejected && p.age - p.struckAt > 1.6) this.eject(p);
    const ground = this.groundAt(p.x, p.z);
    if (p.y <= ground + 0.5) {
      p.y = ground;
      p.onGround = true;
      p.gone = 'crashed';
      this.events.push({ type: 'crash', id: p.id, kind: p.kind, model: p.model, x: p.x, y: ground, z: p.z, heading: p.heading, speed: p.speed, vy: p.vy, span: p.span, crew: !p.ejected && p.kind !== 'debris' });
    }
  }

  /** The crew of a stricken military jet bail out: one parachute each, drifting with the wind. */
  eject(p) {
    p.ejected = true;
    const crew = KINDS[p.kind].eject ?? 1;
    for (let i = 0; i < crew && this.chutes.length < AIR.chutes; i++) {
      this.chutes.push({ x: p.x + i * 6, y: p.y + 30, z: p.z + i * 4, vy: 14, open: 0, t: 0, landed: 0, from: p.callsign, gone: false });
    }
    this.events.push({ type: 'eject', id: p.id, x: p.x, y: p.y, z: p.z, crew, callsign: p.callsign });
  }

  drift(c, dt, ctx) {
    c.t += dt;
    const ground = this.groundAt(c.x, c.z);
    if (c.landed) { if ((c.landed += dt) > 40) c.gone = true; return; }
    c.open = Math.min(1, Math.max(0, c.t - 1.5) / 1.2);
    c.vy += ((c.open > 0.5 ? -5.5 : -30) - c.vy) * Math.min(1, dt * (c.open > 0.5 ? 1.5 : 0.8));
    const [wx, wz] = ctx.wind ?? [0, 0];
    c.x += wx * dt * c.open;
    c.z += wz * dt * c.open;
    c.y += c.vy * dt;
    if (c.y <= ground) { c.y = ground; c.landed = dt; this.events.push({ type: 'chute-landed', x: c.x, y: c.y, z: c.z }); }
  }

  /** The player's plane and this one meet: both are destroyed. */
  collide(p, ctx) {
    const me = ctx.player;
    if (!me?.flying || p.gone || p.kind === 'debris') return;
    const d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
    if (d > (p.span + (me.span ?? 11)) * 0.36) return;
    this.strike(p, 'collision');
    p.vy = -20;
    this.events.push({ type: 'collide', id: p.id, x: (p.x + me.x) / 2, y: (p.y + me.y) / 2, z: (p.z + me.z) / 2 });
  }

  /**
   * Damage from gunfire (or anything else). Under 72 % health it smokes; at 35 % the engines catch fire and quit and
   * it goes down. Returns the plane's health.
   */
  hit(id, damage, source = 'gunfire') {
    const p = typeof id === 'object' ? id : this.get(id);
    if (!p || p.gone || !(damage > 0)) return p?.health ?? 0;
    p.health = Math.max(0, p.health - damage);
    this.events.push({ type: 'hit', id: p.id, damage, health: p.health });
    if (!p.stricken && p.health <= p.max * 0.35) this.strike(p, source);
    return p.health;
  }

  strike(p, why) {
    if (p.stricken) return;
    Object.assign(p, { stricken: true, fire: true, engineOut: true, smoke: 1, struckAt: p.age, leader: null, spin: (this.rng() < 0.5 ? -1 : 1) * this.range(0.45, 0.95) });
    if (p.onGround) { p.speed = 0; p.gone = 'crashed'; this.events.push({ type: 'crash', id: p.id, kind: p.kind, model: p.model, x: p.x, y: p.y, z: p.z, heading: p.heading, speed: 0, vy: 0, span: p.span, crew: true }); }
    if (this.runwayOwner === p.id) this.runwayOwner = null;
    this.events.push({ type: 'stricken', id: p.id, why, x: p.x, y: p.y, z: p.z });
    const mayday = p.kind === 'bomber' || p.kind === 'fighter'
      ? `Mayday, mayday, ${p.callsign}, engine fire, ejecting.` : `Mayday, mayday, mayday, ${p.callsign}, engine failure, going down.`;
    this.radio(mayday, p.id);
  }

  /** A falling remnant of the player's own aircraft after a collision (model: its FLEET id). */
  debris(model, f, span, y) {
    const p = this.make('debris', { model, span, x: f.x, y, z: f.z, heading: f.heading, speed: Math.max(30, f.speed * 0.6), vy: -8, phase: 'transit', to: [f.x, f.z] });
    p.stricken = true;
    p.fire = true;
    p.smoke = 1;
    p.struckAt = 0;
    return p;
  }

  /** Remove what has left: past the despawn ring, a departure well away, a crash, a parked visitor out of view. */
  cull(ctx) {
    const [fx, fz] = ctx.focus ?? CENTRE;
    for (const p of this.planes) {
      if (p.gone) continue;
      const fromCentre = Math.hypot(p.x - CENTRE[0], p.z - CENTRE[1]);
      if (fromCentre > AIR.despawn) p.gone = 'away';
      if (p.phase === 'transit' && p.to && !p.stricken) {
        const ahead = (p.to[0] - p.x) * Math.sin(p.heading) - (p.to[1] - p.z) * Math.cos(p.heading);
        if (ahead < 0 || Math.hypot(p.to[0] - p.x, p.to[1] - p.z) < 200) p.gone = 'away';
        if (p.climbTo && p.y < p.climbTo) p.vy = Math.max(p.vy, KINDS[p.kind].climb * 0.6);
        else if (p.climbTo && p.leaving) p.vy = 0;
      }
      // a parked visitor at its spot leaves the scene only out of sight, or when the player is far away
      if (p.gone === 'parked' && ctx.seen?.(p.x, p.y + 2, p.z, p.span) && Math.hypot(p.x - fx, p.z - fz) < 2500) { p.gone = false; p.wait = 20; p.phase = 'parked'; p.next = 'leave'; }
    }
    let gone = false;
    for (const p of this.planes) if (p.gone) { gone = true; if (this.runwayOwner === p.id) this.runwayOwner = null; }
    if (gone) {
      this.planes = this.planes.filter((p) => !p.gone);
    }
  }

  /** Clear everything (a fresh session). */
  clear() { this.planes = []; this.chutes = []; this.events = []; this.runwayOwner = null; }
}

export { MAIN as RUNWAY_FRAME, GRAPH as TAXI_GRAPH, LANDING };
