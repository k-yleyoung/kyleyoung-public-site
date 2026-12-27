// Random moments on the street in the game (street-events.js holds the rules): where they are staged, the people and
// things in them, the blip on the map, the card and the reward. People in them are ordinary pedestrians (peds.js place
// and _cue): they can be knocked over, the police come for them and the ambulance treats them. In a city another
// player's game runs, only the kinds without a crowd take place, seen by this player alone.
//
// roam.js calls step(dt), candidates(), interact(), objective(), render(people) and context(ctx).
import * as THREE from 'three';
import { cityStreets } from './city-navigation.js';
import { arcadeTenant } from './retail.js';
import { noCombatZoneAt } from './combat.js';
import { SURFACE } from './config.js';
import { inSight } from './despawn-sight.js';
import { hypot } from './object-shape.js';
import { gameClock } from './phone-core.js';
import { holdOf, RaceField } from './race-field.js';
import { lineWork } from './race-rivals.js';
import { beginMoment, EventClock, partOfTown } from './street-events.js';
import { streetJobTime, streetJobVehicle } from './street-jobs.js';
import { streetJobStop } from './street-job-plans.js';
import { PUNCH_SECONDS } from './street-encounters.js';
import { areaAt } from './town-clock.js';
import { doorPosition, newVehicle, VEHICLES, vehicleStep } from './vehicle.js';

const COLOUR = '#ff9f6b';
const BLIP = 260; // m within which the blip shows
const NEAR = 45; // m within which people are heard and the card shows
const RESULT = 5; // s the last card stays
const SHOW = 120; // m
const CARS = ['car', 'suv', 'pickup', 'car'];
const COLOURS = [0x8a8f96, 0x2f4a6d, 0x7c2f2b, 0xd9d6cc, 0x3b3f42, 0x5d6b4f];
const PROPS = { bag: 1, wallet: 1, box: 5 };
const MINE = 'event';
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Somebody of the city's own crowd (peds.js). */
class Walker {
  constructor(ped, r) { this.ped = ped; this.r = r; this.peds = r.systems.peds; this.punchAt = -Infinity; }
  get id() { return this.ped.id; }
  get x() { return this.ped.x; }
  get z() { return this.ped.z; }
  get down() { return this.ped.state === 'down'; }
  get gone() { return this.ped.state === 'gone' || !this.peds.peds.includes(this.ped); }
  cue(what, x, z, pace = 0, anim = null) {
    const cue = this.ped._cue;
    if (cue) { cue.do = what; cue.x = x; cue.z = z; cue.pace = pace; cue.anim = anim; }
  }
  swing() { this.punchAt = this.r.time; }
}

/** Somebody only this player's game knows. In danger they become an ordinary pedestrian, or run where there is no crowd to join. */
class Figure {
  constructor(id, r, x, z, heading, look) {
    Object.assign(this, { id, r, x, z, heading, look, speed: 0, anim: 'idle', down: false, gone: false, hidden: false, wave: false });
    this.part = { do: 'stand', x: x + Math.sin(heading), z: z - Math.cos(heading), pace: 0, anim: null };
  }
  cue(what, x, z, pace = 0, anim = null) {
    if (this.gone) return;
    const { part } = this;
    part.do = what; part.x = x; part.z = z; part.pace = pace; part.anim = anim;
  }
  /** Into a car, and out of the player's again on the curb side. */
  board() { this.hidden = true; }
  alight() {
    const v = this.r.myVehicle();
    if (v) [this.x, this.z] = doorPosition(v, 'right');
    this.hidden = false;
  }
  step(dt) {
    const { part } = this, { env } = this.r, away = part.do === 'flee' ? -1 : 1, dx = (part.x - this.x) * away, dz = (part.z - this.z) * away, d = hypot(dx, dz);
    const want = d > 0.05 ? Math.atan2(dx, -dz) : this.heading;
    this.heading = wrap(this.heading + Math.max(-6 * dt, Math.min(6 * dt, wrap(want - this.heading))));
    const step = part.do === 'stand' || (away > 0 && d < 0.5) ? 0 : part.pace * dt;
    const x = this.x + Math.sin(this.heading) * step, z = this.z - Math.cos(this.heading) * step;
    const free = step > 0 && !env.blocked(x, z, 0.35);
    if (free) { this.x = x; this.z = z; }
    this.anim = part.anim ?? (free ? (part.pace > 2.6 ? 'run' : 'walk') : 'idle');
  }
}

/** What the rules in street-events.js can do to this city. */
class Stage {
  constructor(events) {
    this.events = events;
    this.r = events.r;
    this.rng = Math.random;
    this.player = { x: 0, z: 0, foot: true, speed: 0, down: false };
    this.car = null;
    this.serial = 0;
  }

  update() {
    const { r, player } = this, p = r.player, v = p.mode === 'vehicle' ? r.myVehicle() : null;
    player.x = p.x;
    player.z = p.z;
    player.foot = p.mode === 'foot';
    player.down = p.mode === 'down';
    player.speed = v ? Math.abs(v.speed) : hypot(r.avatar?.vx ?? 0, r.avatar?.vz ?? 0);
    this.car = v;
    this.wanted = !!r.heatState?.level;
  }

  get time() { return this.r.time; }

  // ---------- places ----------

  /** Not by a school, not in the water, not inside anything. */
  quiet(x, z) {
    const { world, env } = this.r;
    return world.inBounds(x, z) && areaAt(x, z) !== 'school' && !noCombatZoneAt(world, x, z) && !world.waterAt(x, z) && !env.blocked(x, z, 0.5);
  }

  /** Whether something may appear there: out of the player's view, or a good way off. */
  unseen(x, z) {
    const { player, r } = this;
    return hypot(x - player.x, z - player.z) > 58 || !inSight([{ x: player.x, z: player.z, heading: r.player.heading, view: r.cam?.yaw }], x, z);
  }

  /** `find(x, z)` tried round the player, `min` to `max` metres off. */
  around(min, max, find, tries = 7) {
    const { player, rng } = this, start = rng() * Math.PI * 2;
    for (let n = 0; n < tries; n++) {
      const a = start + n * 2.4, d = min + (max - min) * rng(), at = find(player.x + Math.sin(a) * d, player.z - Math.cos(a) * d);
      if (!at) continue;
      const far = hypot(at.x - player.x, at.z - player.z);
      if (far > min * 0.8 && far < max * 1.2 && this.quiet(at.x, at.z) && this.unseen(at.x, at.z)) return at;
    }
    return null;
  }

  walk(min, max) {
    const { peds } = this.r.systems;
    return this.around(min, max, (x, z) => {
      const s = peds.sidewalk(x, z);
      if (s && this.rng() < 0.5) { s.tx = -s.tx; s.tz = -s.tz; }
      return s;
    });
  }

  /** The nearest street's middle there, which way it runs and how far its right edge is. */
  street(x, z) {
    const at = cityStreets(this.r.world.course).snap([x, z]);
    if (!at) return null;
    const { segment, t } = at, nav = cityStreets(this.r.world.course), a = nav.nodes[segment.a], b = nav.nodes[segment.b];
    const k = segment.oneWay || this.rng() < 0.5 ? 1 : -1, tx = (b[0] - a[0]) / segment.len * k, tz = (b[1] - a[1]) / segment.len * k;
    let edge = 0;
    while (edge < 9 && this.r.world.streetSurfaceAt(at.pos[0] - tz * (edge + 0.25), at.pos[1] + tx * (edge + 0.25)) === SURFACE.ROAD) edge += 0.25;
    return { x: at.pos[0], z: at.pos[1], tx, tz, edge, ends: Math.min(t, 1 - t) * segment.len };
  }

  road(min, max) {
    const { r } = this;
    return this.around(min, max, (px, pz) => {
      const s = this.street(px, pz);
      if (!s || s.edge < 2.4 || s.edge > 8 || s.ends < 11) return null;
      const side = s.edge - 0.7, x = s.x - s.tz * side, z = s.z + s.tx * side;
      for (const k of [-4, 0, 4]) if (r.env.blocked(x + s.tx * k, z + s.tz * k, 1)) return null;
      for (const v of r.vehicles.values()) if (Math.abs(v.x - x) < 8 && Math.abs(v.z - z) < 8) return null;
      return { x, z, heading: Math.atan2(s.tx, -s.tz) };
    });
  }

  /** On a sidewalk with a street right next to it: {x, z, y, stop: where a car stops}. */
  curb(min, max) {
    const s = this.walk(min, max), road = s && this.street(s.x, s.z), d = road ? hypot(s.x - road.x, s.z - road.z) : 0;
    if (!road || d < 3 || d > 12) return null;
    const k = Math.min(d - 2.4, Math.max(1.2, road.edge - 1.3)) / d, stop = [road.x + (s.x - road.x) * k, road.z + (s.z - road.z) * k];
    if (this.r.world.streetSurfaceAt(...stop) !== SURFACE.ROAD) return null;
    return { ...s, stop, y: this.r.world.heightAt(...stop) };
  }

  /** Shops and clubs that exist only in this game (retail.js, nightlife.js): no real one is ever robbed. */
  shop(min, max) {
    const { r, player } = this;
    this.shops ??= r.course.buildings.flatMap((b) => {
      const name = arcadeTenant(b)?.name ?? (b.nightclub ? b.venueName : null);
      return name && b.door ? [{ name, x: b.door[0], z: b.door[1] }] : [];
    });
    for (const s of this.shops) {
      const far = hypot(s.x - player.x, s.z - player.z);
      if (far < min || far > max) continue;
      for (let n = 0; n < 12; n++) {
        const a = n * Math.PI / 6, x = s.x + Math.sin(a) * 2.6, z = s.z - Math.cos(a) * 2.6;
        if (this.quiet(x, z) && !r.world.buildingAt(x, z)) return { x, z, name: s.name };
      }
    }
    return null;
  }

  /** A parked car near the player; with `from`, near that spot and one that somebody can drive away. */
  parked(min, max, from = null) {
    const { r } = this, near = from ?? this.player, found = [];
    for (const v of r.vehicles.values()) {
      if (typeof v.id !== 'string' || !v.id.startsWith('park:') || v.driver || v.licence || v.foreignOwner || v.wrecked || !streetJobVehicle(v, 'ride')) continue;
      const far = hypot(v.x - near.x, v.z - near.z);
      if (far > min && far < max && this.quiet(v.x + Math.cos(v.heading) * 1.6, v.z + Math.sin(v.heading) * 1.6)) found.push(v);
    }
    for (let n = 0; n < 6 && found.length; n++) {
      const v = pick(found, this.rng);
      if (!from || r.streetJobs.canPullOut(v)) return v;
    }
    return null;
  }

  /** Where a passenger wants to go: {name, pos, y, x, z, distance}. */
  destination(kind, from) {
    const { r } = this, nav = cityStreets(r.world.course);
    const there = (name, [x, z], min, max) => {
      const way = nav.between(from.stop, [x, z]);
      return way && way.streetDistance > min && way.streetDistance < max ? { name, pos: [x, z], x, z, y: r.world.heightAt(x, z), distance: way.streetDistance } : null;
    };
    if (kind === 'hospital') {
      const stop = streetJobStop('hedrick');
      return stop && there(stop.name, stop.pos, 500, 6000);
    }
    this.homes ??= r.course.roads.filter((q) => q.kind === 'residential' && q.name && q.pts.length > 1);
    for (let n = 0; n < 4 && this.homes.length; n++) {
      const { name, pts } = pick(this.homes, this.rng), at = this.street(...pts[pts.length >> 1]);
      if (!at || at.edge < 2.4 || !this.quiet(at.x, at.z)) continue;
      const side = Math.max(1, at.edge - 1.4), to = there(name, [at.x - at.tz * side, at.z + at.tx * side], 600, 2600);
      if (to) return to;
    }
    return null;
  }

  // ---------- people ----------

  person(x, z, { heading = this.rng() * 6.28, crowd = false } = {}) {
    const { events, r } = this, { peds } = r.systems, look = [6, 10, 8, 7].map((n) => Math.floor(this.rng() * n));
    let actor;
    if (crowd) {
      const ped = peds.place(x, z, { look, heading });
      if (!ped) return null;
      actor = new Walker(ped, r);
    } else {
      if (r.env.blocked(x, z, 0.35)) return null;
      actor = new Figure('event:' + ++this.serial, r, x, z, heading, look);
    }
    events.actors.push(actor);
    return actor;
  }

  /** Run into, or caught by the arm: down for a few seconds, not hurt. */
  knock(actor) {
    const { r, player } = this;
    r.systems.peds.hit(actor.id, { from: [player.x, player.z], force: 0.6 });
    r.sfx('punch', 0.7);
  }

  stagger(actor, from) { this.r.systems.peds.hit(actor.id, { from: [from.x, from.z], force: 0.4, stagger: true }); }

  /** Down and in need of an ambulance: ems-system.js finds them like anybody else who is hurt. */
  injure(actor, from = null) {
    const { r } = this, { ped } = actor;
    r.pedHealth.set(ped.id, 12);
    r.systems.peds.hit(ped.id, { from: from ? [from.x, from.z] : undefined, force: 0.4 });
    ped.downFor = Math.max(ped.downFor, 210);
  }

  free(actor, from = null) { if (actor.ped) this.r.systems.peds.letGo(actor.ped, from); }

  say(text, at) { if (hypot(at.x - this.player.x, at.z - this.player.z) < NEAR * 2) this.r.hud.showNotice(text, 4.5); }
  sound(name, at = null) {
    if (at && hypot(at.x - this.player.x, at.z - this.player.z) > 30) return;
    this.r.sfx(name === 'blow' ? 'punch' : name, at ? 0.35 : 0.5);
  }

  // ---------- police and ambulance ----------

  police(x, z, nature) { this.r.chase?.dispatchCall?.(x, z, { nature }); }
  officer(x, z, reach) { return this.r.systems.police.units.some((u) => u.suspectId !== this.r.playerId && hypot(u.vehicle.x - x, u.vehicle.z - z) < reach); }
  ambulance(x, z) { this.r.emit('emergency-call', { service: 'ambulance', x, z }); }
  treated(actor) { return !!this.r.ems?.units.some((u) => u.scene && hypot(u.v.x - actor.x, u.v.z - actor.z) < 24); }

  // ---------- things and cars ----------

  prop(kind, x, z) {
    const prop = { kind, x, z, shown: true, turn: this.rng() * 6.28 };
    this.events.props.push(prop);
    return prop;
  }

  standing(x, z, heading, kind = pick(CARS, this.rng)) {
    const { r } = this, v = newVehicle(kind, [x, z], heading, { id: 'event:car' + ++this.serial, colour: pick(COLOURS, this.rng) });
    v.y = r.world.heightAt(x, z);
    vehicleStep(v, {}, r.world, 1 / 60); // settles on its wheels
    v.foreignOwner = MINE; // its owner is standing there: locked
    this.events.cars.push(r.addVehicle(v));
    return v;
  }

  /** A car standing right next to `car` with nobody in it. */
  donor(car) {
    for (const v of this.r.vehicles.values()) {
      if (v !== car && !v.driver && !v.wrecked && !v.foreignOwner && Math.abs(v.speed) < 0.3 && streetJobVehicle(v, 'cargo') && hypot(v.x - car.x, v.z - car.z) < 6.8) return v;
    }
    return null;
  }

  lend(car) { this.r.streetJobs.lentCars.add(car.id); }

  /** A line along the streets for a car to follow, laid a little each step: `back` metres of way before (x, z), then `on` metres ahead. */
  line(x, z, heading, back, on, turn) {
    const { r, rng } = this, nav = cityStreets(r.world.course), opts = { turn, rng, against: back > 0 };
    const ahead = nav.ahead(x, z, heading, on, opts), behind = back && ahead ? nav.ahead(x, z, heading + Math.PI, back, opts) : null;
    if (!ahead || ahead.length < on * 0.6 || (back && (!behind || behind.length < back * 0.7))) return null;
    if (back && ahead.pts.concat(behind.pts).some(([px, pz]) => areaAt(px, pz) === 'school')) return null; // no chase goes past a school
    const route = behind ? [...behind.pts.slice(1).reverse(), ...ahead.pts] : ahead.pts, ways = new Set([...ahead.ways, ...(behind?.ways ?? [])]);
    const gate = (a, b, pos) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { pos, forward: f, right: [-f[1], f[0]] }; };
    // The last piece of the way is room to slow down in.
    const plan = { route: route.slice(0, -1), after: route.slice(-2), distance: ahead.length + (behind?.length ?? 0), streets: r.course.roads.filter((q) => ways.has(q.id)),
      gates: [gate(route[0], route[1], route[0]), gate(route.at(-3) ?? route[0], route.at(-2), route.at(-2))] };
    return route.length > 3 ? lineWork(plan, holdOf(r.world)) : null;
  }

  /** The owner gets in, and drives off once the way is clear to them. */
  depart(car, actor) {
    const { events } = this;
    actor.board?.();
    events.cars = events.cars.filter((v) => v !== car);
    const work = events.field.own || events.leaver ? null : this.line(car.x, car.z, car.heading, 0, 500, 0.2);
    if (work) events.leaver = { car, work };
    else events.left.push(car);
  }

  drive({ car }, line) {
    const { field, left } = this.events;
    if (field.own || car.wrecked) { left.push(car); return; }
    car.driver = MINE;
    const [driver] = field.open('event' + ++this.serial, line, [{ name: '', skill: 0.4, temper: 0, nerve: 0.3, kind: car.kind, colour: car.colour, car }], [[car.x, car.z, 0]], car.heading);
    driver.cruise = 11;
    driver.slipIn = Infinity;
    field.release();
  }

  /** The way of somebody running from the police: it comes past the player. Laid before the moment begins. */
  escape() {
    const { events, r, player } = this, here = this.street(player.x, player.z);
    if (!here || events.field.own || hypot(here.x - player.x, here.z - player.z) > 60) return null;
    return this.line(here.x, here.z, Math.atan2(here.tx, -here.tz), 330, 1100, 0.5);
  }

  chase() {
    const { events, r, rng, way: line } = this;
    this.way = null;
    if (!line || events.field.own) return null;
    const s = line.gates[0], n = Math.round(s / line.step), [x, z] = line.pts[n], [ax, az] = line.pts[n + 1];
    if (!this.quiet(x, z) || !this.unseen(x, z)) return null;
    const kind = pick(['car', 'coupe', 'pickup', 'rally'], rng), id = 'event' + ++this.serial;
    const [driver] = events.field.open(id, line, [{ name: '', skill: 0.55, temper: 0.6, nerve: 0.7, kind, colour: pick(COLOURS, rng) }], [[x, z, 0]], Math.atan2(ax - x, z - az));
    const v = r.vehicles.get('race:' + id + ':0');
    v.speed = 14;
    const run = { car: v, driver, still: 0, stopped: false, get x() { return v.x; }, get z() { return v.z; }, get away() { return driver.s >= line.finish; } };
    return (events.runaway = run);
  }
}

/** The things that lie about. Made with the city, so that no shader is compiled when one first shows. */
class Props {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'Street events';
    this.group.visible = false;
    const paint = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
    const box = (w, h, d, y, material) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.y = y; return mesh; };
    const kraft = paint(0xa87442), tape = paint(0xe5cba4, 0.74), leather = paint(0x5b3420, 0.6), strap = paint(0x2c1b12, 0.6);
    const make = { bag: () => [box(0.36, 0.24, 0.15, 0.12, leather), box(0.3, 0.05, 0.03, 0.27, strap)], wallet: () => [box(0.13, 0.03, 0.1, 0.02, leather)],
      box: () => [box(0.5, 0.36, 0.42, 0.18, kraft), box(0.06, 0.012, 0.422, 0.364, tape)] };
    this.pool = {};
    for (const [kind, count] of Object.entries(PROPS)) {
      this.pool[kind] = Array.from({ length: count }, () => { const g = new THREE.Group(); g.add(...make[kind]()); this.group.add(g); return g; });
    }
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.27, 4), new THREE.MeshBasicMaterial({ color: COLOUR }));
    this.marker.rotation.z = Math.PI;
    this.group.add(this.marker);
    scene.add(this.group);
  }

  update(events, r, visible) {
    const { moment, props } = events;
    this.group.visible = visible && !!moment;
    if (!this.group.visible) return;
    for (const [kind, meshes] of Object.entries(this.pool)) {
      let n = 0;
      for (const p of props) {
        if (p.kind !== kind || !p.shown || n >= meshes.length) continue;
        const mesh = meshes[n++];
        mesh.visible = true;
        mesh.position.set(p.x, p.y ??= r.env.floorAt?.(p.x, p.z) ?? r.world.heightAt(p.x, p.z), p.z);
        mesh.rotation.y = p.turn;
      }
      for (; n < meshes.length; n++) meshes[n].visible = false;
    }
    const { at } = moment;
    this.marker.visible = !!at;
    if (!at) return;
    const over = at.kind === 'wallet' || at.kind === 'bag' || at.kind === 'box' ? 0.9 : at.colour !== undefined || at.car ? 2.3 : 2.12;
    this.marker.position.set(at.x, (at.y ?? r.world.heightAt(at.x, at.z)) + over + (r.reducedMotion?.matches ? 0 : 0.075 * Math.sin(r.time * 3)), at.z);
  }
}

export class StreetEvents {
  constructor(r) {
    this.r = r;
    this.clock = new EventClock();
    this.moment = null;
    this.actors = [];
    this.props = [];
    this.cars = [];
    this.left = []; // cars still standing about after it is over, until nobody looks
    this.runaway = null;
    this.leaver = null; // {car, work}: somebody about to drive off
    this.escape = null; // the way of a getaway, being laid
    this.leaving = []; // people of the last one, where there is no crowd for them to join
    this.held = []; // hands up until the police have seen to them
    this.result = null;
    this.field = new RaceField(r);
    this.stage = new Stage(this);
    this.things = new Props(r.scene);
    this.blip = { kind: 'place', pos: [0, 0], colour: COLOUR, mark: '!' };
    r.on('horn', () => { if (this.moment && !this.moment.over) this.moment.horn(); });
  }

  /** Whether the player has nothing else on. */
  free() {
    const { r } = this, { mode } = r.player;
    return (mode === 'foot' || mode === 'vehicle') && !r.heatState.level && !r.circuit?.active && !r.together?.race.state && !r.streetJobs?.active && !r.teeFavor?.active
      && !r.town?.state.active && !r.town?.heist?.run && !r.flight?.active && !r.boat?.active && !r.phone?.cab?.active && !r.trains?.active && r.myVehicle()?.kind !== 'heli' && !(r.player.seat > 0);
  }

  step(dt) {
    const { r, stage, moment } = this;
    if (this.field.own) this.#drive(dt);
    if (this.leaver) {
      const line = this.#lay(this.leaver.work);
      if (line) { stage.drive(this.leaver, line); this.leaver = null; }
    }
    if (this.escape && !moment) {
      stage.way = this.#lay(this.escape);
      if (stage.way) { this.escape = null; this.#begin('getaway'); }
      return;
    }
    if (this.left.length || this.leaving.length || this.held.length) this.#sweep(dt);
    if (!moment) {
      if (this.clock.tick(dt, this.clock.wait <= dt ? this.free() : true)) this.#begin();
      return;
    }
    stage.update();
    if (r.player.mode === 'golf' || r.player.mode === 'interior') { this.#end(); return; }
    moment.step(dt);
    if (!moment.over && moment.culprits.some((q) => areaAt(q.x, q.z) === 'school')) { this.#end(); return; } // it ends short of a school
    for (const q of this.actors) if (q instanceof Figure && !q.hidden) this.#figure(q, dt);
    if (moment.over) void this.#settle(moment);
  }

  /** A few pieces of a line; the line itself once it is done. */
  #lay(work) {
    for (let n = 0; n < 3; n++) { const { done, value } = work.next(); if (done) return value; }
    return null;
  }

  #begin(ready = null) {
    const { r, stage, clock } = this, host = r.systems.authority === 'host';
    stage.update();
    const { x, z } = stage.player, part = partOfTown(x, z, !!r.systems.peds.sidewalk(x, z));
    // One kind a second or so: looking for a place costs a little time.
    this.tries ??= clock.order({ hour: gameClock(r.time, r.sky).hours, part, host });
    const kind = ready ?? this.tries.shift();
    if (kind === 'getaway' && !ready) {
      this.escape = stage.escape();
      if (!this.escape) this.clock.wait = 0.8;
      return;
    }
    const moment = kind ? beginMoment(kind, stage) : null;
    if (moment) {
      this.moment = moment;
      this.tries = null;
      clock.began(kind);
      (globalThis.localMapMarks ??= []).push(this.blip);
      return;
    }
    this.#clear();
    if (kind) clock.wait = 0.8;
    else { this.tries = null; clock.later(); }
  }

  /** Somebody only this game knows: out of the way of cars and shots, as an ordinary pedestrian if there is a crowd to join. */
  #figure(q, dt) {
    const { r } = this, v = this.stage.car, host = r.systems.authority === 'host';
    let from = v && Math.abs(v.speed) > 3 && hypot(v.x - q.x, v.z - q.z) < 3 + Math.abs(v.speed) * 0.25 && !this.moment.passenger ? v : null;
    for (const t of r.threats) if (t.kind !== 'drawn' && hypot(t.x - q.x, t.z - q.z) < t.r) from = t;
    if (from && !q.gone) {
      const ped = host ? r.systems.peds.place(q.x, q.z, { look: q.look, heading: q.heading }) : null;
      if (ped) { r.systems.peds.letGo(ped, from); q.hidden = true; }
      q.cue('flee', from.x, from.z, 4.4);
      q.gone = true;
    }
    q.step(dt);
  }

  #drive(dt) {
    const { runaway, field, r } = this;
    field.step(dt, { go: true, lead: runaway ? () => 220 : undefined });
    if (!runaway || runaway.stopped) return;
    const { car } = runaway;
    runaway.still = Math.abs(car.speed) < 1.2 ? runaway.still + dt : 0;
    if (!car.wrecked && !(car.health < 0.45 * VEHICLES[car.kind].health) && !runaway.driver.gaveUp && runaway.still < 5) return;
    runaway.stopped = true;
    field.give();
    car.foreignOwner = MINE;
    this.left.push(car);
    if (car.wrecked || r.systems.authority !== 'host') return;
    const [x, z] = doorPosition(car, 'left'), out = this.stage.person(x, z, { crowd: true });
    if (!out) return;
    out.cue('stand', this.stage.player.x, this.stage.player.z, 0, 'hands-up');
    this.actors = this.actors.filter((q) => q !== out);
    this.held.push({ actor: out, until: r.time + 25 });
  }

  /** Cars and people left behind go when nobody looks. */
  #sweep(dt) {
    for (const q of this.leaving) q.step(dt);
    if ((this.sweepIn = (this.sweepIn ?? 0) - dt) > 0) return;
    this.sweepIn = 1;
    const { stage } = this;
    stage.update();
    const { player } = stage;
    this.leaving = this.leaving.filter((q) => hypot(q.x - player.x, q.z - player.z) < 30 || !stage.unseen(q.x, q.z));
    this.held = this.held.filter(({ actor, until }) => { if (this.r.time < until) return true; stage.free(actor); return false; });
    this.left = this.left.filter((v) => {
      if (hypot(v.x - player.x, v.z - player.z) < 60 || !stage.unseen(v.x, v.z)) return true;
      this.r.dropVehicle(v.id);
      return false;
    });
  }

  async #settle(moment) {
    const { r } = this, { over, spec } = moment;
    this.#end();
    if (!over.text) return;
    this.result = { title: spec.title, text: over.text, pay: 0, until: r.time + RESULT };
    if (!over.pay) return;
    const { result } = this;
    result.pay = await r.wallet.awardCash(over.pay);
    r.hud.setCash(r.wallet.cash);
    if (over.won) r.sfx('pickup', 0.8);
  }

  /** Put everything away: people go about their day, cars go when nobody looks. */
  #end() {
    const { moment } = this;
    this.moment = null;
    this.clock.ended(moment?.joined);
    this.#clear(moment);
  }

  #clear(moment = null) {
    const { stage } = this, marks = globalThis.localMapMarks, n = marks?.indexOf(this.blip) ?? -1;
    if (n >= 0) marks.splice(n, 1);
    for (const q of this.actors) stage.free(q, moment?.culprits.includes(q) && !q.down ? stage.player : null);
    for (const q of moment ? this.actors : []) {
      if (!(q instanceof Figure) || q.hidden) continue;
      const { peds, authority } = this.r.systems, ped = authority === 'host' ? peds.place(q.x, q.z, { look: q.look, heading: q.heading }) : null;
      if (ped) peds.letGo(ped); // on with their day
      else { q.cue(q.gone ? 'flee' : 'stand', q.part.x, q.part.z, 4.4); this.leaving.push(q); }
    }
    this.left.push(...this.cars);
    this.escape = null;
    if (this.field.own && this.runaway) { if (moment) this.field.release(); else this.field.clear(); }
    this.runaway = null;
    this.actors = [];
    this.props = [];
    this.cars = [];
  }

  /** Whether stopping this person is no crime (roam.js): a thief, a vandal, two people fighting. */
  culprit(id) { return !!this.moment?.culprits.some((q) => q.id === id); }

  // ---------- for roam.js ----------

  candidates() {
    const { r, moment } = this, prompt = moment?.prompt, p = r.player;
    if (!prompt || moment.over || p.mode !== 'foot' || hypot(prompt.at.x - p.x, prompt.at.z - p.z) > prompt.reach) return [];
    return [{ kind: 'street-event', id: moment.spec.id, x: prompt.at.x, z: prompt.at.z, reach: prompt.reach, label: prompt.label }];
  }

  interact() { if (this.candidates().length) { this.moment.prompt.run(); this.r.mapClock = 0; } }

  /** The card: once the player takes part, or right next to it. */
  objective() {
    const { r, moment, result } = this;
    if (!moment) return result && r.time < result.until ? { title: result.title, colour: COLOUR, result: true, text: result.text, detail: result.pay ? '+$' + result.pay : '' } : null;
    const { at } = moment, far = hypot(at.x - r.player.x, at.z - r.player.z);
    this.blip.pos[0] = far < BLIP || moment.joined ? at.x : 1e6;
    this.blip.pos[1] = at.z;
    if (!moment.joined && far > NEAR) return null;
    return { title: moment.spec.title, colour: COLOUR, active: moment.joined, pos: [at.x, at.z], distance: far, text: moment.text, detail: moment.joined ? '' : 'Nearby',
      clock: moment.clock === undefined ? undefined : streetJobTime(Math.abs(moment.clock)) + (moment.clock >= 0 ? ' left' : ' late'), meter: moment.meter && { tone: 'good', ...moment.meter } };
  }

  render(people, x, z, visible) {
    const { r, moment } = this;
    this.things.update(this, r, visible);
    if (!visible) return;
    for (const list of [this.actors, this.leaving]) for (const q of list) {
      if (!(q instanceof Figure) || q.hidden || hypot(q.x - x, q.z - z) > SHOW) continue;
      people.add({ id: q.id, x: q.x, y: r.world.heightAt(q.x, q.z), z: q.z, heading: q.heading, look: q.look, anim: q.anim, greeting: q.wave ? 1 : 0, t: r.time });
    }
    const v = moment?.passenger ? r.vehicles.get(moment.passenger) : null, seat = v && VEHICLES[v.kind]?.openCabin && r.seatOffsets?.[v.kind]?.[1];
    if (!seat) return;
    const c = Math.cos(v.heading), s = Math.sin(v.heading);
    people.add({ id: 'event:rider', x: v.x + seat[0] * c - seat[2] * s, y: v.y + seat[1], z: v.z + seat[0] * s + seat[2] * c, heading: v.heading, look: moment.actors[0].look, anim: 'passenger', t: r.time });
  }

  /** Blows in a fight, drawn like any other (car-theft-play.js decorate, which every person passes through). */
  decorate(s) {
    for (const q of this.actors) {
      if (q.id !== s.id || !(this.r.time - q.punchAt < 1.6) || q.down) continue;
      s.guard = 1;
      s.punch = (this.r.time - q.punchAt) / PUNCH_SECONDS;
    }
  }

  /** The police go after the car that runs from them; traffic and walkers see the cars of a moment. */
  context(ctx) {
    this.field.context(ctx);
    const { runaway } = this;
    if (!runaway || runaway.stopped || !ctx.suspects) return;
    const { car } = runaway;
    ctx.suspects.push({ id: 'event:runaway', x: car.x, z: car.z, heading: car.heading, speed: car.speed, level: 1, inVehicle: true, grounded: true, indoors: false, protected: false });
  }
}
