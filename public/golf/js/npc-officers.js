// Police officers on foot. Pure: no DOM, no three.js, no clock (the caller passes time).
//
// Each police unit (wanted.js) carries a crew of two: the driver on the left, a partner on the
// right. Crews are derived only from the shared units and their suspects, so every client shows
// the same response without any new network data, and the police rules (sight, arrests) stay in
// wanted.js. When a cruiser stops near a wanted suspect the doors open: officers take cover behind
// them with pistols drawn, the partner flanks, the driver walks up to make an arrest when the
// suspect stands still, and either chases a suspect who runs on foot. When the cruiser needs to
// move again they run back and climb in.
//
// Wanted level shapes the response: at 1 the driver gives chase on foot with the pistol low; at 1
// and 2 the first crew's driver walks up to make the arrest while partners flank; at 3 drivers stay
// in cover, kneeling behind the doors, and partners flank wider. Later crews on the same suspect
// cover and fan out further round.
//
// The unit type (wanted.js unitType, from the id) sets the crew: two in a patrol car or a sheriff's
// SUV (the partner with a shotgun), one trooper, four in a tactical truck with rifles. Officers are
// real participants: they have health, go down when shot or run over (hit()), and report who is
// ready to fire (`canShoot`, the suspect's `shoot` flag set by the pursuit controller) and who has
// reached the suspect for an arrest on foot (`reach`). The firing itself goes through combat.js in
// the controller (police-chase.js).

import { SURFACE } from './config.js';
import { unitType, UNIT_TYPES } from './wanted.js';
import { REACTION, reactionTo } from './combat-reaction.js';
import { HIDE, pickCover } from './combat-tactics.js';

export const CREW = Object.freeze({
  dismountSpeed: 1.1, // m/s: the cruiser must be about this slow
  dismountAfter: 0.35, // s: for this long before the doors open
  engage: 46, // m: and the suspect this close to it
  stay: 72, // m: officers already out stay engaged up to this far from the car
  exitTime: 0.75,
  enterTime: 0.55,
  walk: 1.5,
  jog: 3.3,
  run: 5.7,
  arrestGap: 1.3, // the arresting officer stops this close to a still suspect
  flank: 6.5, // m from the suspect at levels 1 and 2 (wider at 3)
  flankAngle: 1.15, // rad off the car-suspect line
  catchUp: 2.2, // a chasing officer holds this far behind a suspect
  board: 4.5, // the car pulls away: officers this close to their door climb in, the rest are left behind
  stranded: 40, // m: an officer left this far behind by the car gives up running after it and walks
  still: 0.8, // m/s: a suspect slower than this is standing still
  running: 2.2, // m/s: a suspect faster than this on foot is running
  turn: 9, // rad/s
  health: 100, // an officer's health (body armour included)
  fallen: 90, // s a downed officer stays where they fell after their unit has gone
  rearm: 2.6, // s to draw the sidearm after losing the weapon in hand
  limp: 0.45, // limping more than this, an officer no longer runs
  shaken: 45, // health below this: back to the car, or to cover further off
  move: [6, 11], // s in one place under fire before going round to another
  blind: 2.5, // s without a line to the suspect before coming round
  round: 0.3, // rad/s a flanker comes round while they have none, up to `farRound`
  farRound: 2,
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const headingTo = (dx, dz) => Math.atan2(dx, -dz);

/** A stable 32-bit hash of a unit id and seat. */
function hash(text, seat) {
  let n = 0x811c9dc5 ^ seat;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 0x01000193);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  return (n ^ (n >>> 13)) >>> 0;
}

/** Look indices for People: [skin, top, bottom, hair]; short crop (cut 1), mostly dark or brown hair. */
function officerLook(seed) {
  const colour = [0, 1, 2, 0, 1, 2, 3, 4][(seed >>> 4) & 7];
  return [seed % 6, 4, 1, 5 + colour];
}

function newOfficer(unitId, seat, type = 'patrol') {
  const seed = hash(unitId, seat);
  const spec = UNIT_TYPES[type] ?? UNIT_TYPES.patrol;
  return {
    id: `officer:${unitId}:${seat}`, seat, seed, state: 'seated', role: null, t: 0,
    x: 0, y: 0, z: 0, heading: 0, speed: 0, visible: false, drawn: false, kneel: false,
    pitch: 0, look: officerLook(seed), face: 16 + (seed % 97), anim: 'idle', uniform: true, dept: type,
    type, gun: seat === 0 && type !== 'tactical' ? 'pistol' : spec.weapon, health: CREW.health, down: false,
    reel: 0, reelFor: 0, reelAt: -Infinity, stagger: 0, // staggered: seconds left, how long, when it began, how far through (people.js)
    fell: 0, rise: 0, vx: 0, vz: 0, slide: 0, // off their feet: seconds left, getting up 0..1, carried along the blow
    limp: 0, rearm: 0, hurt: null, up: false, hid: false, spot: null, spotAt: 0, spotFor: null, reloadProgress: 0, blind: 0, round: 0, canShoot: false, reach: Infinity, unit: unitId,
  };
}

/** The suspect a unit is after, from a list of `{id, x, z, level, inVehicle, speed, protected, indoors}`. */
function suspectFor(unit, suspects) {
  for (const s of suspects ?? []) {
    if (s && s.id === unit.suspectId && finite(s.x) && finite(s.z)) return s;
  }
  return null;
}

export class PoliceCrews {
  /**
   * @param {object} world World (heightAt, surfaceAt, inBounds; optional)
   * @param {{length?: number, width?: number}} [car] police car size in metres
   */
  constructor(world, { length = 5, width = 1.95 } = {}, { sizeOf = null } = {}) {
    this.world = world;
    this.half = length / 2;
    this.halfWidth = width / 2;
    /** Optional `(kind) => {length, width}` for units that are not patrol cars. */
    this.sizeOf = sizeOf;
    /** Officers who went down, kept where they fell after their unit has gone. */
    this.fallen = [];
    /** Optional rule from the pursuit controller: may officers fire at this suspect? */
    this.shootAt = null;
    /** Parked cars near the suspect ({x, z, heading, length, width}, from the pursuit controller): cover, and in the way. */
    this.parked = null;
    /**
     * Optional `(unit) => {x, z, call: true, urgent, level} | null`: the scene of a call for
     * service (wanted.js respondTo) a unit is on. Its crew gets out and checks the area.
     */
    this.sceneOf = null;
    /**
     * Optional `(x, z) => boolean`: could a player see this spot (despawn-sight.js inSight)? An officer the car
     * left behind is put back in their seat only when neither they nor the car can be seen; until then they run
     * (then walk) after it. Without it they are put back at once, as before.
     */
    this.seen = null;
    /** @type {Map<string, {officers: object[], still: number, out: boolean}>} */
    this.crews = new Map();
    this.time = null;
    this.list = [];
    this._pt = { x: 0, z: 0 };
  }

  /**
   * Advance every crew to `time` (seconds; the step is clamped to 0.1 s) and return the officers out
   * of their cars, as objects People.add accepts (`uniform: true`, `weapon: 'pistol'|null`).
   * @param {number} time
   * @param {Array<{id: string, vehicle: object, state: string, suspectId: *}>} units wanted.js Police.units
   * @param {Array<object>} suspects the same suspects wanted.js steps with
   */
  update(time, units, suspects) {
    const dt = this.time === null || !finite(time) ? 0 : clamp(time - this.time, 0, 0.1);
    if (finite(time)) this.time = time;
    const live = this._live ??= new Set();
    const ranks = this._ranks ??= new Map();
    live.clear();
    ranks.clear();
    for (const unit of units ?? []) {
      if (!unit?.vehicle || typeof unit.id !== 'string') continue;
      live.add(unit.id);
      let crew = this.crews.get(unit.id);
      if (!crew) {
        const type = unitType(unit.id);
        const n = UNIT_TYPES[type]?.crew ?? 2;
        const officers = [];
        for (let seat = 0; seat < n; seat++) officers.push(newOfficer(unit.id, seat, type));
        crew = { officers, still: 0, out: false, rank: 0, suspect: null, type };
        this.crews.set(unit.id, crew);
      }
      const size = this.sizeOf?.(unit.vehicle.kind);
      crew.half = size?.length ? size.length / 2 : this.half;
      crew.hw = size?.width ? size.width / 2 : this.halfWidth;
      crew.suspect = suspectFor(unit, suspects) ?? this.sceneOf?.(unit) ?? null;
      this._crewState(crew, unit, crew.suspect, dt);
      // Crews on the same suspect share the work: the first makes the arrest, the rest cover and fan out.
      if (crew.out) {
        crew.rank = ranks.get(unit.suspectId) ?? 0;
        ranks.set(unit.suspectId, crew.rank + 1);
      }
    }
    for (const unit of units ?? []) {
      const crew = unit?.vehicle && this.crews.get(unit.id);
      if (!crew) continue;
      const speed = Math.abs(finite(unit.vehicle.speed) ? unit.vehicle.speed : 0);
      for (const o of crew.officers) this._stepOfficer(o, crew, unit, crew.suspect, units, dt, speed);
    }
    for (const [id, crew] of this.crews) {
      if (live.has(id)) continue;
      for (const o of crew.officers) if (o.down && o.visible) { o.until = this.time + CREW.fallen; this.fallen.push(o); }
      this.crews.delete(id);
    }
    if (this.fallen.length) this.fallen = this.fallen.filter((o) => o.until > (this.time ?? 0)).slice(-24);
    const list = this.list;
    list.length = 0;
    for (const crew of this.crews.values()) for (const o of crew.officers) if (o.visible) list.push(o);
    for (const o of this.fallen) list.push(o);
    return list;
  }

  /** Every officer out of a car, alive or down (the same objects update() returns). */
  get officers() {
    return this.list;
  }

  /**
   * An officer is hit (gunfire, a vehicle, a punch): combat-reaction.js decides whether they stagger,
   * limp, lose their weapon, are knocked off their feet or go down for good. Returns {down, killed, hit,
   * dropped: the weapon id they let go of, or null} or null for an unknown id.
   * @param {string} id officer id (`officer:<unit>:<seat>`)
   * @param {number} damage
   * @param {{from?: [number, number], part?: string, weapon?: string, heavy?: boolean}} [opts]
   */
  hit(id, damage, { from = null, part = 'torso', weapon = null, heavy = false } = {}) {
    const o = this.find(id);
    if (!o || o.down || !(damage > 0)) return o ? { down: o.down, killed: false, hit: false, dropped: null } : null;
    const now = this.time ?? 0;
    o.health = Math.max(0, o.health - damage);
    const r = reactionTo({ part, damage, health: o.health, max: CREW.health, speed: o.speed, weapon, heavy, tough: o.type === 'tactical', since: now - o.reelAt }, this._reaction ??= {});
    const car = weapon === 'vehicle' && o.health > 0;
    if (car) { r.act = 'fall'; r.seconds = 3.2; }
    let dropped = null;
    if (r.drop && o.drawn && o.state === 'engage') {
      dropped = o.gun;
      o.gun = 'pistol';
      o.rearm = CREW.rearm;
      o.drawn = false;
      o.weapon = null;
    }
    if (from && finite(from[0]) && finite(from[1])) {
      const dx = o.x - from[0], dz = o.z - from[1], l = Math.hypot(dx, dz) || 1;
      o.vx = (dx / l) * r.push;
      o.vz = (dz / l) * r.push;
    } else o.vx = o.vz = 0;
    if (r.act === 'down') {
      o.down = true;
      o.state = 'down';
      o.drawn = false;
      o.weapon = null;
      o.kneel = false;
      o.speed = 0;
      o.canShoot = false;
      o.fell = o.rise = o.reel = 0;
      o.anim = 'down';
      o.slide = 0.35;
      return { down: true, killed: true, hit: true, dropped };
    }
    if (r.limp > o.limp) {
      o.limp = r.limp;
      o.hurt = { part: 'thigh', side: o.seed & 1 ? 1 : -1, lateral: 0, height: 0.5, weight: r.limp };
    }
    if (o.fell > 0) return { down: false, killed: false, hit: true, dropped };
    if (r.act === 'fall') {
      o.fell = r.seconds;
      o.rise = o.reel = 0;
      o.kneel = false;
      o.canShoot = false;
      o.slide = 0.35;
    } else if (r.act === 'stagger') {
      o.reel = o.reelFor = r.seconds;
      o.reelAt = now;
      o.stagger = 0.02;
      o.slide = 0.2;
    }
    return { down: false, killed: false, hit: true, dropped };
  }

  /** The officer with this id, or null. */
  find(id) {
    if (typeof id !== 'string' || !id.startsWith('officer:')) return null;
    const unitId = id.slice(8, id.lastIndexOf(':'));
    const crew = this.crews.get(unitId);
    return crew?.officers.find((o) => o.id === id) ?? this.fallen.find((o) => o.id === id) ?? null;
  }

  /** Door (outside) or seat (inside) position for a seat: driver left (-1), partner right (+1), rear seats behind. */
  _door(v, seat, outward, out = this._pt, hw = this.halfWidth) {
    const side = seat % 2 ? 1 : -1;
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
    const lat = side * (hw + outward);
    const fwd = seat > 1 ? -1.1 : 0.25;
    out.x = v.x + rx * lat + fx * fwd;
    out.z = v.z + rz * lat + fz * fwd;
    return out;
  }

  _crewState(crew, unit, s, dt) {
    const v = unit.vehicle;
    const speed = Math.abs(finite(v.speed) ? v.speed : 0);
    const wrecked = !!v.wrecked || v.health <= 0;
    const wanted = !!s && !s.protected && !s.indoors && (s.level | 0) > 0;
    const d = wanted ? Math.hypot(s.x - v.x, s.z - v.z) : Infinity;
    const fleeingByCar = wanted && s.inVehicle && Math.abs(s.speed ?? 0) > 4;
    crew.still = speed < CREW.dismountSpeed ? crew.still + dt : 0;
    const active = !wrecked && unit.state !== 'leave' && wanted && !fleeingByCar;
    if (!crew.out) {
      crew.out = active && crew.still >= CREW.dismountAfter && d < CREW.engage;
    } else {
      crew.out = active && speed < 2.5 && d < CREW.stay;
    }
  }

  _stepOfficer(o, crew, unit, s, units, dt, carSpeed) {
    const v = unit.vehicle;
    o.t += dt;
    o.canShoot = false;
    o.reach = Infinity;
    if (o.slide > 0) this._slide(o, dt, units, unit);
    if (o.down) return; // where they fell
    if (o.rearm > 0) o.rearm = Math.max(0, o.rearm - dt);
    if (o.fell > 0) {
      // Off their feet: on the ground, then up again over the last second.
      o.fell = Math.max(0, o.fell - dt);
      o.rise = o.fell > 0 ? clamp(1 - o.fell / REACTION.getUp, 0, 1) : 0;
      o.speed = 0;
      o.weapon = null;
      o.anim = o.fell > 0 ? 'down' : 'idle';
      return;
    }
    const hw = crew.hw ?? this.halfWidth;
    const door = this._door(v, o.seat, 0.55, { x: 0, z: 0 }, hw);
    if (o.state === 'seated') {
      o.visible = false;
      if (!crew.out) return;
      // Doors open at slightly different moments.
      if (crew.still < CREW.dismountAfter + o.seat * 0.25) return;
      const from = this._door(v, o.seat, -0.05, this._pt, hw);
      o.x = from.x;
      o.z = from.z;
      o.y = this.world?.heightAt?.(o.x, o.z) ?? v.y ?? 0;
      o.heading = wrap(v.heading + (o.seat ? 1 : -1) * Math.PI / 2);
      o.state = 'exit';
      o.t = 0;
    }
    o.visible = true;
    if (v.wrecked || v.health <= 0) {
      // Their car is a wreck: nobody climbs back in. With a suspect still about they fight on foot; otherwise they
      // wait by it (the wreck and its crew are cleared together, out of sight: wanted.js).
      crew.out = true;
      if (o.state === 'return' || o.state === 'enter') { o.state = 'engage'; o.t = 0; }
      if (!s || s.call || (s.level | 0) <= 0 || s.protected) {
        o.drawn = false;
        o.kneel = false;
        o.speed = 0;
        return;
      }
    }
    if (!crew.out && o.state !== 'enter' && o.state !== 'return') {
      o.state = 'return';
      o.t = 0;
    }
    const level = Math.max(1, Math.min(3, (s?.level | 0) || 2));
    switch (o.state) {
      case 'exit': {
        const k = Math.min(1, o.t / CREW.exitTime);
        this._move(o, door.x, door.z, CREW.walk * 1.4, dt, units, unit);
        o.drawn = false;
        o.kneel = false;
        if (k >= 1) { o.state = 'engage'; o.t = 0; }
        break;
      }
      case 'return': {
        o.drawn = false;
        o.kneel = false;
        const gap = Math.hypot(door.x - o.x, door.z - o.z);
        if (carSpeed > 3 && gap > CREW.board) {
          // Left behind as the car pulls away: back in their seat only where nobody would see them vanish.
          if (!this.seen || (!this.seen(o.x, o.z) && !this.seen(v.x, v.z))) { this._seat(o); return; }
          this._move(o, door.x, door.z, gap > CREW.stranded ? CREW.walk : CREW.run, dt, units, unit);
          break;
        }
        if (gap < 0.45 || carSpeed > 3) { o.state = 'enter'; o.t = 0; }
        else this._move(o, door.x, door.z, gap > 3 ? CREW.run : CREW.jog, dt, units, unit);
        break;
      }
      case 'enter': {
        o.drawn = false;
        const inside = this._door(v, o.seat, -0.1, this._pt, hw);
        this._move(o, inside.x, inside.z, CREW.walk * 1.4, dt, null, null);
        if (o.t >= CREW.enterTime || carSpeed > 6) { this._seat(o); return; }
        break;
      }
      default:
        if (o.reel > 0) { o.reel = Math.max(0, o.reel - dt); o.speed = 0; break; }
        if (s?.call) { this._investigate(o, unit, s, dt, units); break; }
        this._engage(o, unit, s, level, crew.rank, dt, units, hw);
        if (s) {
          o.reach = Math.hypot(s.x - o.x, s.z - o.z);
          const free = s.shoot ?? this.shootAt?.(s) ?? false;
          o.canShoot = o.drawn && !!free && !s.protected && !s.indoors && o.speed < CREW.jog + 0.2; // not at a run
        }
    }
    o.stagger = o.reel > 0 ? 1 - o.reel / o.reelFor : 0;
    o.anim = o.reel > 0 ? 'stagger' : o.kneel ? 'kneel' : o.speed > 2.6 ? 'run' : 'walk';
    if (o.rearm > 0) o.drawn = o.canShoot = false; // reaching for the sidearm
    o.weapon = o.drawn ? o.gun ?? 'pistol' : null;
    if (o.drawn && s && !s.call) {
      const sy = (this.world?.heightAt?.(s.x, s.z) ?? o.y) + (s.inVehicle ? 0.9 : 1.15);
      const dist = Math.max(0.5, Math.hypot(s.x - o.x, s.z - o.z));
      o.pitch = clamp(Math.atan2(sy - (o.y + (o.kneel ? 1.0 : 1.42)), dist), -0.9, 0.9);
    } else o.pitch = 0;
  }

  /** Carried a little along the blow, stopping at walls and cars. */
  _slide(o, dt, units, unit) {
    const k = o.slide / 0.35;
    o.slide = Math.max(0, o.slide - dt);
    const x = o.x + o.vx * k * dt, z = o.z + o.vz * k * dt;
    if (this._blocked(x, z, units, unit)) { o.slide = 0; return; }
    o.x = x;
    o.z = z;
    const h = this.world?.heightAt?.(x, z);
    if (finite(h)) o.y = h;
  }

  _seat(o) {
    o.state = 'seated';
    o.visible = false;
    o.speed = 0;
    o.t = 0;
  }

  /** Cover, flank, arrest or chase, by seat and wanted level. */
  _engage(o, unit, s, level, rank, dt, units, hw = this.halfWidth) {
    const v = unit.vehicle;
    if (!s) { o.state = 'return'; o.t = 0; return; }
    const sSpeed = Math.abs(s.speed ?? 0);
    const onFoot = !s.inVehicle;
    const fromCar = Math.hypot(s.x - v.x, s.z - v.z);
    const toSuspect = Math.hypot(s.x - o.x, s.z - o.z);
    const driver = o.seat === 0;
    let role;
    if (onFoot && sSpeed > CREW.running && (!driver || level === 1)) role = 'chase';
    else if (driver && !rank && onFoot && sSpeed < CREW.still && fromCar < 16 && level < 3) role = 'arrest';
    else if (driver || !onFoot) role = 'cover';
    else role = 'flank';
    // A chase never runs far from the car; a partner past the leash falls back to cover.
    if (role === 'chase' && fromCar > CREW.stay - 6) role = 'cover';
    const fight = !!(s.shoot ?? this.shootAt?.(s)), shaken = o.health < CREW.shaken;
    if (fight && shaken) role = 'cover';
    o.role = role;
    o.drawn = (role !== 'chase' || level > 1) && !s.calm;
    o.hid = false;
    if (!fight) o.blind = o.round = 0;
    else if (role === 'flank' && o.blind > CREW.blind) o.round = Math.min(CREW.farRound, o.round + CREW.round * dt);
    const spot = fight && onFoot && (role === 'flank' || shaken) ? this._hide(o, s, shaken, units, unit) : null;
    let tx = o.x, tz = o.z, pace = 0;
    if (spot) {
      tx = spot.x;
      tz = spot.z;
      pace = Math.hypot(tx - o.x, tz - o.z) > 3 ? CREW.run : CREW.jog;
    } else if (role === 'cover') {
      const spot = this._door(v, o.seat, 0.62, this._pt, hw);
      // Behind the open door: a little behind the hinge, toward the rear.
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      tx = spot.x - fx * 0.2;
      tz = spot.z - fz * 0.2;
      pace = Math.hypot(tx - o.x, tz - o.z) > 2 ? CREW.run : CREW.jog;
    } else if (role === 'arrest') {
      const k = CREW.arrestGap / Math.max(toSuspect, 1e-3);
      tx = s.x + (o.x - s.x) * k;
      tz = s.z + (o.z - s.z) * k;
      pace = CREW.walk;
    } else if (role === 'flank') {
      const base = headingTo(v.x - s.x, v.z - s.z);
      // Alternate sides crew by crew, each further round and further out.
      const side = (o.seed + rank) & 1 ? 1 : -1;
      const a = base + side * CREW.flankAngle * (level > 2 ? 1.25 : 1) * (1 + 0.35 * Math.floor(rank / 2)) + side * o.round;
      const r = CREW.flank * (level > 2 ? 1.4 : 1) + 1.5 * rank;
      tx = s.x + Math.sin(a) * r;
      tz = s.z - Math.cos(a) * r;
      pace = Math.hypot(tx - o.x, tz - o.z) > 4 ? CREW.jog : CREW.walk;
    } else {
      const k = CREW.catchUp / Math.max(toSuspect, 1e-3);
      tx = s.x + (o.x - s.x) * k;
      tz = s.z + (o.z - s.z) * k;
      pace = CREW.run;
    }
    const gap = Math.hypot(tx - o.x, tz - o.z);
    const face = headingTo(s.x - o.x, s.z - o.z);
    if (gap > 0.12) {
      // Weapons up: keep facing the suspect when walking, face the way of travel when running.
      this._move(o, tx, tz, Math.min(pace, gap / Math.max(dt, 1e-3)), dt, units, unit, pace >= CREW.jog && !o.drawn ? null : face);
      if (pace >= CREW.jog && o.drawn && gap > 3) this._turn(o, headingTo(tx - o.x, tz - o.z), dt);
    } else {
      o.speed = 0;
      this._turn(o, face, dt);
    }
    o.hid = !!spot && gap < 0.45;
    o.kneel = o.hid ? !o.up : !spot && role === 'cover' && level > 2 && gap < 0.3;
  }

  /**
   * A parked car to fight from behind, kept until the suspect has moved round it or a while has passed; then another
   * one, on a different side when there is one: they come round while the others fire. Null when there is none.
   */
  _hide(o, s, shaken, units, unit) {
    if (!this.parked?.length) { o.spot = null; return null; }
    const now = this.time ?? 0, from = o.spotFor;
    if (from && o.hid && o.blind > CREW.blind) { o.spotAt = Math.min(o.spotAt, now); o.blind = 0; }
    if (from && now < o.spotAt && Math.hypot(s.x - from.x, s.z - from.z) < HIDE.keep) return o.spot;
    const taken = this._taken ??= [];
    taken.length = 0;
    for (const q of this.list) if (q !== o && q.spot && !q.down) taken.push(q.spot);
    if (o.spot && from && now >= o.spotAt) taken.push(o.spot);
    const next = pickCover(o, s, this.parked, taken, { near: shaken ? 16 : HIDE.near, blocked: (x, z) => this._blocked(x, z, units, unit) });
    o.spot = next ?? (from && Math.hypot(s.x - from.x, s.z - from.z) < HIDE.keep ? o.spot : null);
    o.spotFor = { x: s.x, z: s.z };
    const [lo, hi] = CREW.move;
    o.spotAt = now + lo + (((o.seed + Math.floor(now)) % 7) / 6) * (hi - lo);
    return o.spot;
  }

  /**
   * A call with no suspect: walk a slow loop round the scene, looking about (weapons at the ready
   * when shots were reported, holstered otherwise), and never arrest or fire at the empty spot.
   */
  _investigate(o, unit, s, dt, units) {
    o.role = 'check';
    o.drawn = !!s.urgent;
    o.kneel = false;
    const a = (o.seed % 628) / 100 + o.t * 0.09 * (o.seat % 2 ? 1 : -1);
    const r = 5 + (o.seat % 3) * 3;
    const tx = s.x + Math.sin(a) * r, tz = s.z - Math.cos(a) * r;
    const gap = Math.hypot(tx - o.x, tz - o.z);
    if (gap > 0.3) this._move(o, tx, tz, gap > 6 ? CREW.jog : CREW.walk, dt, units, unit);
    else o.speed = 0;
    // Glance round now and then.
    if (o.speed < 0.2) this._turn(o, wrap(a + Math.PI / 2 + Math.sin(o.t * 0.7 + o.seat) * 1.2), dt);
  }

  _turn(o, want, dt) {
    const diff = wrap(want - o.heading);
    o.heading = wrap(o.heading + clamp(diff, -CREW.turn * dt, CREW.turn * dt));
  }

  _blocked(x, z, units, own) {
    const w = this.world;
    if (w) {
      if (w.inBounds && !w.inBounds(x, z)) return true;
      const surface = w.surfaceAt?.(x, z);
      if (surface === SURFACE.BUILDING || surface === SURFACE.WATER || surface === SURFACE.OB) return true;
    }
    for (const u of units ?? []) {
      const v = u?.vehicle;
      if (!v) continue;
      const dx = x - v.x, dz = z - v.z;
      if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const along = dx * fx + dz * fz, side = dx * fz * -1 + dz * fx;
      if (Math.abs(along) < this.half + 0.2 && Math.abs(side) < this.halfWidth + 0.22) return true;
    }
    for (const c of this.parked ?? []) {
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      const fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
      if (Math.abs(dx * fx + dz * fz) < c.length / 2 + 0.25 && Math.abs(dz * fx - dx * fz) < c.width / 2 + 0.25) return true;
    }
    return false;
  }

  /**
   * Walk toward (tx, tz) at `speed`, sliding round buildings and police cars. With `face`, keep that
   * heading (stepping sideways or backwards with weapons up); otherwise turn toward the way of travel.
   */
  _move(o, tx, tz, speed, dt, units, unit, face = null) {
    const dx = tx - o.x, dz = tz - o.z;
    const d = Math.hypot(dx, dz);
    if (!(dt > 0) || d < 1e-4) {
      o.speed = 0;
      if (face !== null) this._turn(o, face, dt);
      return;
    }
    if (o.limp > 0) speed = Math.min(speed * (1 - o.limp), o.limp > CREW.limp ? CREW.jog : Infinity);
    const step = Math.min(d, speed * dt);
    let want = headingTo(dx, dz);
    // Only check obstacles once clear of the car body (leaving or entering through the door).
    const check = units && (o.state === 'engage' || o.state === 'return');
    if (check && this._blocked(o.x + Math.sin(want) * (step + 0.25), o.z - Math.cos(want) * (step + 0.25), units, unit)) {
      let found = false;
      for (let k = 1; k <= 5 && !found; k++) {
        for (const side of [1, -1]) {
          const a = want + side * k * 0.5;
          if (!this._blocked(o.x + Math.sin(a) * (step + 0.25), o.z - Math.cos(a) * (step + 0.25), units, unit)) {
            want = a;
            found = true;
            break;
          }
        }
      }
      if (!found) {
        o.speed = 0;
        if (face !== null) this._turn(o, face, dt);
        return;
      }
    }
    o.x += Math.sin(want) * step;
    o.z -= Math.cos(want) * step;
    o.speed = step / dt;
    const h = this.world?.heightAt?.(o.x, o.z);
    if (finite(h)) o.y = h;
    this._turn(o, face ?? want, dt);
  }
}
