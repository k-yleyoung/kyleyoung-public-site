// Stealing cars, played. Parked cars are locked, unlocked or have the keys in them; the thief walks to the door,
// tries the handle, drives an elbow through a locked car's window, reaches in for the lock, opens up and hotwires it
// kneeling at the sill, then gets in and shuts the door. Alarms sound the horn and flash the lamps, and the
// neighbours come out. A car stopped in traffic can be jacked: the driver is hauled out and thrown down (a real
// pedestrian from then on, through peds.js victimOfCrime), the passengers bail; with a gun drawn they get out with
// their hands up. Thefts are reported to the police with the car's description and plate; police who later see the
// car start a chase (police-chase.js lookouts). A driveway car's owner runs out as a real pedestrian (peds.js: they
// can be hit, shot or run down) and fights, chases, phones it in or backs off by temperament. Stolen cars sell at
// the chop shop, or get new paint and plates at the body shop, which clears the heat (car-theft-garage.js). In a
// shared room glass, doors, alarms, hotwiring and the thief at the door are synced (car-theft-net.js).
//
// Hooks into roam.js: step() filters the intent at the top of Roam.step (the walk to the door, holding still,
// cancelling with a movement key), avatarPose() is spread into the local avatar's People.add. Everything else is
// through roam's own objects: a wrapper on this Roam's People.add (an owner's fists, a remote thief kneeling at a
// door), on its VehicleViews.add (glass, alarm lamps, the doors swinging open and shut, who is in the seat) and on
// its HUD prompt ("Steal", "Carjack"), and roam-net.js's 'remote-theft' event.
import { VEHICLES, CRAWLER_DEMO_ID, seatPosition, vehicleTrim } from './vehicle.js';
import { AVATAR } from './avatar.js';
import { LOOK_SIZES } from './peds.js';
import { WEAPONS } from './combat.js';
import { neutralIntent, distToBox } from './roam-core.js';
import { DEMO_ID } from './town-progress.js';
import { hasCarBody } from './car-body.js';
import { plateFor } from './owned-vehicles.js';
import { PUNCH_SECONDS } from './street-encounters.js';
import * as R from './car-theft-rules.js';
import { theftOffset, theftPose } from './car-theft-pose.js';
import { TheftView } from './car-theft-view.js';
import { TheftSound } from './car-theft-audio.js';
import { TheftNet } from './car-theft-net.js';
import { Garages } from './car-theft-garage.js';

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const NEUTRAL = Object.freeze(neutralIntent());
const KEY_SPOTS = ['The keys were in the cup holder', 'Keys tucked behind the sun visor', 'Keys left in the ignition', 'Spare key in the door pocket'];
const REACTS = ['flee', 'cower', 'call', 'confront'];
// Chassis bodies whose front doors car-theft-glass.js cuts so they swing open (lofted car-body.js bodies have their own).
const CUT_DOORS = new Set(['coupe', 'rally']);
const swingsDoors = (kind) => hasCarBody(kind) || CUT_DOORS.has(kind);

/** Seat [along, lateral] in a vehicle's frame, from vehicle.js seatPosition. */
const seatCache = new Map();
function seats(kind) {
  let list = seatCache.get(kind);
  if (list) return list;
  list = [];
  const v0 = { kind, x: 0, y: 0, z: 0, heading: 0 };
  for (let i = 0; i < 6; i++) {
    const [x, , z] = seatPosition(v0, i);
    if (list.some(([a, c]) => Math.abs(a + z) < 1e-6 && Math.abs(c - x) < 1e-6)) break;
    list.push([-z, x]);
  }
  seatCache.set(kind, list);
  return list;
}

export class CarTheft {
  /** @param {object} roam the Roam game */
  constructor(roam) {
    this.roam = roam;
    this.view = new TheftView(roam);
    this.audio = new TheftSound(roam);
    /** @type {Map<string, object>} per car: how it was left, its glass, alarm, who sits in it */
    this.cars = new Map();
    this.alarming = new Set();
    this.swinging = new Set();
    this.hot = new R.HotList();
    this.job = null;
    this.victims = [];
    this.timers = [];
    this.owners = [];
    this.remotePoses = new Map();
    this.out = { ...NEUTRAL };
    this.offset = [0, 0];
    this.rural = new Map();
    this.rng = Math.random;
    // ?theft=off (or carTheft.enabled = false) gives back the plain instant get-in, for capture scripts.
    this.enabled = !/(?:^|[?&])theft=off(?:&|$)/.test(globalThis.location?.search ?? '');
    this.pose = { x: 0, y: 0, z: 0, heading: 0, anim: 'idle', t: 0, weapon: null, guard: 0, punch: 1, pitch: 0, hidden: false, greeting: 0, ringPose: null };
    this.pose.ringPose = (p) => this.ringPose(p);
    const vv = roam.vviews;
    if (vv?.add) { const add = vv.add.bind(vv); vv.add = (v) => add(this.dress(v)); }
    const hud = roam.hud;
    if (hud?.setPrompt) { const set = hud.setPrompt.bind(hud); hud.setPrompt = (text) => set(this.relabel(text)); }
    const people = roam.people;
    if (people?.add) { const add = people.add.bind(people); people.add = (s) => add(this.decorate(s)); }
    this.net = new TheftNet(this);
    this.garage = new Garages(this);
  }

  // ---------- per step ----------

  /**
   * Called at the top of Roam.step with the frame's intent; returns the intent the rest of the step uses.
   * Idle, it only claims an interact press aimed at a car that has to be stolen.
   */
  step(dt, intent) {
    const r = this.roam;
    this.#timers();
    this.#alarms();
    this.#victims();
    this.#owners(dt);
    this.hot.prune(r.time);
    this.#doors(dt);
    this.view.step(dt);
    this.net.step(dt);
    if (r.player.mode === 'vehicle') return this.garage.step(dt, intent);
    this.garage.idle();
    if (!this.job) {
      if (this.enabled && intent.interact && r.player.mode === 'foot' && !r.hud.overlayOpen && r.target?.kind === 'vehicle' && this.start(r.target.target ?? r.target)) {
        Object.assign(this.out, intent);
        this.out.interact = false;
        return this.out;
      }
      return intent;
    }
    return this.#stepJob(dt, intent);
  }

  /** Begin stealing the candidate `c` (a roam.js vehicle candidate). False leaves it to the plain get-in. */
  start(c) {
    const r = this.roam;
    const traffic = c.traffic != null;
    const id = traffic ? `traffic:${c.traffic}` : String(c.id ?? '');
    const carKind = c.vehicleKind;
    if (!VEHICLES[carKind]) return false;
    if (!traffic && (this.exempt(id) || this.cars.get(id)?.hotwired)) return false; // hotwired already (someone else): just get in
    const st = traffic ? null : this.car(id, carKind);
    const gun = traffic && this.gunDrawn();
    const kind = R.theftKind({ id, kind: carKind, traffic, lock: st?.lock, broken: st?.broken, armed: gun });
    if (!kind) return false;
    let v;
    if (traffic) {
      v = r.systems.traffic.cars.find((o) => o.id === c.traffic);
      if (!v) return false;
      if (!R.canJack(v.speed)) { r.hud.showNotice('Too fast to pull the driver out', 1.6); return true; }
    } else {
      v = r.vehicles.get(id);
      if (!v || v.driver || v.wrecked) return false;
    }
    const spec = VEHICLES[carKind];
    const seatAlong = seats(carKind)[0][0];
    const pick = this.#side(v, spec, seatAlong, traffic);
    if (!pick) { r.hud.showNotice(traffic ? 'No room at the driver\'s door' : 'No room to get to a door', 1.8); return true; }
    const look = traffic ? R.occupants(c.traffic, LOOK_SIZES, seats(carKind).length) : null;
    this.job = {
      kind, id, carKind, traffic: traffic ? c.traffic : null, vehicle: traffic ? null : v, st: st ?? this.car(id, carKind),
      spec, seatAlong, side: pick.side, stand: pick.stand, phase: 'approach', index: -1, t: 0, k: 0, plan: R.plan(kind, swingsDoors(carKind)),
      gun, crew: look, react: traffic ? R.victimReaction(c.traffic, { gunpoint: gun }) : null,
      approachFor: 0, best: Infinity, since: 0, fired: new Set(), looked: -Infinity, victim: null,
      zoom0: r.zoom?.foot, pitch0: r.cam.pitch,
    };
    this.job.beats = R.BEATS[this.job.plan];
    this.job.seated = this.job.plan !== kind; // hotwired from the seat, door shut
    this.job.resists = traffic && !gun && this.job.react === 'confront';
    return true;
  }

  /** Cars that are simply got into: the player's own, borrowed, demo and already-taken cars. */
  exempt(id) {
    const r = this.roam;
    if (!id.startsWith('park:')) return true;
    if (id === DEMO_ID || id === CRAWLER_DEMO_ID) return true;
    if (r.vehicles.get(id)?.licence) return true; // home-life.js: your own car (a park: alias in a shared room)
    if (r.teeFavor?.active && id === r.teePlan?.loanerId) return true;
    if (r.streetJobs?.canBorrow?.(id)) return true;
    return !!r.stolen?.has(id);
  }

  gunDrawn() {
    const l = this.roam.loadout;
    return !!l && !l.holstered && l.weapon !== 'fist' && !!WEAPONS[l.weapon] && !WEAPONS[l.weapon].melee;
  }

  /** Per-car state, made on first use. */
  car(id, kind) {
    let s = this.cars.get(id);
    if (s) return s;
    const n = Number(id.slice(5));
    const driveway = id.startsWith('park:') && n >= 1000000;
    s = {
      id, kind, lock: id.startsWith('park:') ? R.parkedLock(id, { kind, driveway, rural: this.#rural(id) }) : 'locked',
      glass: { left: 0, right: 0 }, broken: false, hotwired: false, alarm: null, occupied: null,
      doors: [0, 0, 0, 0], doorTo: [0, 0, 0, 0], doorView: [0, 0, 0, 0], doorsMoving: false,
      driveway, house: driveway ? n - 1000000 : null, tripped: false,
    };
    this.cars.set(id, s);
    return s;
  }

  #rural(id) {
    const r = this.roam;
    const v = r.vehicles.get(id);
    if (!v) return false;
    let n = 0;
    for (const d of r.doors ?? []) if (Math.abs(d.x - v.x) < 150 && Math.abs(d.z - v.z) < 150 && Math.hypot(d.x - v.x, d.z - v.z) < 150) n++;
    return R.isRural(n);
  }

  #side(v, spec, seatAlong, traffic) {
    const r = this.roam;
    const a = r.avatar;
    const [, lat] = R.carLocal(v, a.x, a.z);
    const order = traffic ? [-1] : lat > 0.4 ? [1, -1] : [-1, 1];
    const gun = traffic && this.gunDrawn();
    for (const side of order) {
      const door = R.standPoint(v, spec, { side, seatAlong });
      if (!this.#free(door[0], door[1], v)) continue;
      const stand = gun ? this.#gunStand(v, spec, seatAlong, side) : door;
      return { side, stand: this.#free(stand[0], stand[1], v) ? stand : door };
    }
    return null;
  }

  #gunStand(v, spec, seatAlong, side) {
    const [x, z] = R.carWorld(v, seatAlong - 1.0, side * (spec.width / 2 + R.THEFT.gunpointOut));
    const [sx, sz] = R.carWorld(v, seatAlong, side * 0.4);
    return [x, z, R.headingTo(x, z, sx, sz)];
  }

  #free(x, z, v) {
    const r = this.roam;
    const y = Number.isFinite(v.y) ? v.y : r.world.heightAt(x, z);
    if (r.env.blocked(x, z, AVATAR.radius, y)) return false;
    if (r.world.waterAt?.(x, z)) return false;
    return !r.vehicleAt(x, z, r.vehicles.get(v.id) ?? v, y);
  }

  /** The car being stolen: the traffic car until it is taken, then the roam vehicle. */
  #vehicleOf(job) {
    if (job.vehicle) return job.vehicle;
    return this.roam.systems.traffic.cars.find((o) => o.id === job.traffic) ?? null;
  }

  #stepJob(dt, intent) {
    const r = this.roam, job = this.job, p = r.player;
    const v = this.#vehicleOf(job);
    if (p.mode !== 'foot' || r.flight?.active || r.boat?.active) { this.cancel(null); return intent; }
    if (!v || v.wrecked || (job.vehicle && v.driver)) { this.cancel(v?.wrecked ? 'The car is wrecked' : null); return intent; }
    const out = this.out;
    Object.assign(out, NEUTRAL);
    out.pause = intent.pause;
    out.lookX = intent.lookX;
    out.lookY = intent.lookY;
    if (intent.lookX || intent.lookY) job.looked = r.time;
    const moving = Math.abs(intent.forward || 0) > 0.35 || Math.abs(intent.strafe || 0) > 0.35 || intent.jump;
    if (moving && R.cancellable(job.plan, job.phase)) {
      this.cancel(job.phase === 'approach' ? null : 'Backed off');
      return intent;
    }
    if (r.hud.overlayOpen) return out;
    if (job.phase === 'approach' || job.phase === 'walkin') this.#approach(dt, v, out);
    else this.#beats(dt, v);
    if (this.job === job) {
      this.#frame(dt, v);
      if (job.gun && job.phase !== 'getin' && job.phase !== 'close') { out.aim = true; this.#aimAt(v); }
    }
    return out;
  }

  /** Walk to the stand point, round the car's nearer end. */
  #approach(dt, v, out) {
    const r = this.roam, job = this.job, a = r.avatar;
    if (job.traffic != null && !job.vehicle) {
      if (Math.abs(v.speed) > R.THEFT.jackSpeed + 0.6) { this.cancel('The car pulled away'); return; }
      job.stand = job.gun ? this.#gunStand(v, job.spec, job.seatAlong, job.side) : R.standPoint(v, job.spec, { side: job.side, seatAlong: job.seatAlong });
    }
    const stand = job.stand;
    const d = Math.hypot(stand[0] - a.x, stand[1] - a.z);
    if (d < 0.14) { this.#arrive(v); return; }
    job.approachFor += dt;
    if (d < job.best - 0.04) { job.best = d; job.since = 0; } else job.since += dt;
    if (job.since > 0.45 || job.approachFor > R.THEFT.approachTimeout || job.sliding) {
      if (d < 1.8) {
        // The last steps past a kerb or mirror: glide in.
        job.sliding = true;
        const step = Math.min(d, 2.2 * dt);
        a.x += (stand[0] - a.x) / d * step;
        a.z += (stand[1] - a.z) / d * step;
        a.heading = wrap(a.heading + wrap(Math.atan2(stand[0] - a.x, -(stand[1] - a.z)) - a.heading) * Math.min(1, 10 * dt));
        job.walkPose = true;
        if (d - step < 0.14) this.#arrive(v);
        return;
      }
      this.cancel('Can\'t get to the door');
      return;
    }
    job.walkPose = false;
    const path = R.approachPath(v, job.spec, a.x, a.z, stand);
    const [tx, tz] = path[0];
    const w = R.walkIntent(tx - a.x, tz - a.z, r.cam.yaw);
    const ease = path.length > 1 ? 1 : clamp(d / 0.55, 0.4, 1);
    out.forward = w.forward * ease;
    out.strafe = w.strafe * ease;
    out.run = d > 6 && !job.gun;
  }

  #arrive(v) {
    const r = this.roam, job = this.job, a = r.avatar;
    job.sliding = false;
    job.walkPose = false;
    if (job.phase === 'walkin') {
      job.stand = R.standPoint(v, job.spec, { side: job.side, seatAlong: job.seatAlong });
      a.x = job.stand[0]; a.z = job.stand[1]; a.heading = job.stand[2];
      job.t = R.beatStart(job.beats, 'walkin') + 1e-6;
      job.phase = 'walked';
      return;
    }
    a.x = job.stand[0]; a.z = job.stand[1]; a.heading = job.stand[2];
    job.t = 0;
    job.index = -1;
    job.phase = 'arrived';
    this.#beats(0, v);
  }

  #beats(dt, v) {
    const job = this.job, a = this.roam.avatar;
    job.t += dt;
    const b = R.beatAt(job.beats, job.t);
    if (b.phase == null) { this.#finish(v); return; }
    if (b.index !== job.index) {
      for (let i = job.index + 1; i <= b.index && this.job === job; i++) this.#enter(job.beats[i][0], v);
      if (this.job !== job) return;
      job.index = b.index;
    }
    job.phase = b.phase;
    job.k = b.k;
    if (b.phase === 'walkin') { job.t = b.start; return; }
    this.#during(b.phase, b.k, v);
    if (this.job !== job) return;
    a.x = job.stand[0]; a.z = job.stand[1]; a.heading = job.stand[2];
  }

  #once(key) {
    const f = this.job.fired;
    if (f.has(key)) return false;
    f.add(key);
    return true;
  }

  /** Window centre, the outward and forward directions, and the ground under it. */
  #window(v) {
    const job = this.job, s = job.spec;
    const [x, z] = R.carWorld(v, job.seatAlong + 0.3, job.side * (s.width / 2 - 0.06));
    const out = [Math.cos(v.heading) * job.side, Math.sin(v.heading) * job.side];
    const along = [Math.sin(v.heading), -Math.cos(v.heading)];
    const floor = this.roam.world.heightAt(x, z);
    return { at: [x, (v.y ?? floor) + Math.min(s.height - 0.38, 1.12), z], out, along, floor };
  }

  #enter(phase, v) {
    const r = this.roam, job = this.job, st = job.st, a = r.avatar;
    const sideKey = job.side < 0 ? 'left' : 'right';
    switch (phase) {
      case 'handle': this.audio.handle(a.x, a.z, job.kind === 'locked'); break;
      case 'strike': {
        st.glass[sideKey] = 0.5; // crazes for a frame or two, then goes
        st.broken = true;
        this.net.mark(st);
        const w = this.#window(v);
        this.view.glass(w.at, w.out, w.along, w.floor);
        this.audio.smash(w.at[0], w.at[2]);
        if (R.alarmTrips(job.id, job.carKind, 'smash')) this.trip(st, v);
        else {
          // Someone close turned at the crash of glass: they phone it in, and that call joins this report.
          const seen = this.net.ask('startle', [v.x, v.z, 14]) ? Math.min(2, this.#near(v.x, v.z, 14)) : this.#startle(v.x, v.z, 14, r.playerId);
          if (seen) { st.reported = true; this.report('carTheft', v.x, v.z, 1, { civilians: seen, officers: 0 }, {}, v); }
        }
        break;
      }
      case 'recoil': st.glass[sideKey] = 1; this.net.mark(st); break;
      case 'open': {
        if (job.traffic != null && !job.vehicle) {
          const taken = r.takeTraffic(job.traffic, false);
          if (!taken) { this.cancel('The car pulled away'); return; }
          job.vehicle = taken;
          job.st = this.car(taken.id, taken.kind);
          job.st.occupied = true;
          v = taken;
        }
        this.audio.doorOpen(a.x, a.z);
        this.swing(job.st, job.side < 0 ? 0 : 1, 1);
        break;
      }
      case 'hotwire':
        if (job.seated) job.st.occupied = true;
        this.audio.strip(a.x, a.z);
        if (!st.tripped && R.alarmTrips(job.id, job.carKind, 'hotwire')) this.trip(st, v);
        break;
      case 'rise':
      case 'started':
        this.view.cue(null);
        this.audio.catchEngine(a.x, a.z);
        break;
      case 'close':
        this.swing(job.st, job.side < 0 ? 0 : 1, 0);
        this.#later(0.22, () => this.audio.doorClose(v.x, v.z));
        job.st.occupied = true;
        break;
      case 'ignition':
        this.audio.keys(a.x, a.z);
        this.audio.crank(a.x, a.z, 0.3);
        break;
      case 'yank': this.#pullOut(v); break;
      case 'standoff': {
        const taken = job.vehicle ?? r.takeTraffic(job.traffic, false);
        if (!taken) { this.cancel('The car pulled away'); return; }
        job.vehicle = taken;
        job.st = this.car(taken.id, taken.kind);
        job.st.occupied = true;
        // Passengers bail at the sight of the gun, before the driver steps out (anyone already running would
        // set the driver running too, peds.js witnessIncident).
        this.#bail(taken, true);
        break;
      }
      case 'surrender': this.#surrender(job.vehicle); break;
      case 'walkin':
        job.stand = R.standPoint(v, job.spec, { side: job.side, seatAlong: job.seatAlong });
        job.best = Infinity; job.since = 0; job.approachFor = 0;
        break;
      default:
    }
  }

  #during(phase, k, v) {
    const r = this.roam, job = this.job, a = r.avatar;
    if (phase === 'reach' && k > 0.7 && this.#once('pop')) this.audio.lockPop(a.x, a.z);
    else if (phase === 'hotwire') {
      this.view.cue('Hotwiring', k);
      for (const at of [0.22, 0.41, 0.57, 0.66]) {
        if (k > at && this.#once('spark' + at)) {
          const out = [Math.cos(v.heading) * job.side, Math.sin(v.heading) * job.side];
          if (!job.seated) {
            const [x, z] = R.carWorld(v, job.seatAlong + 0.16, job.side * (job.spec.width / 2 - 0.12));
            this.view.sparks([x, (v.y ?? a.y) + 0.62, z], out, 5 + (this.rng() * 5 | 0));
          } else if (job.st.broken) {
            // From the seat, under the column: a few out through the broken window.
            const w = this.#window(v);
            this.view.sparks([w.at[0], w.at[1] - 0.18, w.at[2]], out, 3 + (this.rng() * 3 | 0));
          }
          this.audio.spark(a.x, a.z);
        }
      }
      if (k > 0.74 && this.#once('crank')) this.audio.crank(a.x, a.z, 0.8);
    } else if (phase === 'ignition' && k > 0.55 && this.#once('catch')) this.audio.catchEngine(a.x, a.z);
    else if (phase === 'grab' && job.resists && k > 0.5 && this.#once('punch')) {
      // This one fights back: a fist from the seat before they are hauled out.
      const [x, z] = R.carWorld(v, job.seatAlong, job.side * 0.45);
      r.sfx?.('punch', 0.9);
      r.damage?.(6, 'punch', [x, a.y + 1.5, z]);
    }
  }

  /** Carjacking: the driver hauled out and down onto the road; the passengers bail out of their doors. */
  #pullOut(v) {
    const r = this.roam, job = this.job;
    job.st.occupied = false;
    this.#reportJack(v, 'jack');
    this.#bail(v, false);
    const s = job.spec;
    // Out through the door gap (peds.js keeps people 0.34 m clear of a parked body) and flung out and back.
    const [sx, sz] = R.carWorld(v, job.seatAlong + 0.35, job.side * 0.1);
    const [px, pz] = R.carWorld(v, job.seatAlong + 0.05, job.side * (s.width / 2 + 0.42));
    const heading = wrap(v.heading + job.side * Math.PI / 2);
    const look = job.crew?.driver ?? [0, 0, 0, 0];
    const react = Math.max(0, REACTS.indexOf(job.react ?? 'flee'));
    if (this.net.ask('jack', [px, pz, sx, sz, ...look, heading, react, v.x, v.z, v.heading])) return; // the host throws them
    const id = this.serve('jack', [px, pz, sx, sz, ...look, heading, react, v.x, v.z, v.heading], r.playerId);
    if (id != null) job.victim = id;
  }

  /**
   * Host: people a theft brings out, for this client's thief or a guest's (car-theft-net.js requests). Returns the
   * ped id when one is made.
   * @param {string} kind 'startle' | 'alarm' | 'jack' | 'gun' | 'bail'
   * @param {number[]} q the request's numbers
   * @param {string} offender the thief's player id
   */
  serve(kind, q, offender) {
    const r = this.roam, peds = r.systems.peds;
    if (r.systems.authority !== 'host' || !peds?.victimOfCrime) return null;
    const look = (k) => q.slice(k, k + 4).map((n, i) => clamp(Math.round(n), 0, LOOK_SIZES[i] - 1));
    const near = (x, z) => { const th = this.#thiefAt(offender); return !th || Math.hypot(th.x - x, th.z - z) < 40; };
    if (kind === 'startle' && q.length >= 3 && near(q[0], q[1])) return void this.#startle(q[0], q[1], clamp(q[2], 1, 30), offender);
    if (kind === 'alarm' && q.length >= 3 && near(q[1], q[2])) {
      const st = this.car('park:' + Math.round(q[0]), r.vehicles.get('park:' + Math.round(q[0]))?.kind ?? 'car');
      const v = r.vehicles.get(st.id) ?? { x: q[1], z: q[2] };
      this.#startle(q[1], q[2], 26, offender);
      this.#neighbours(st, v, offender);
      return null;
    }
    if (kind === 'jack' && q.length >= 14 && near(q[0], q[1])) {
      const [px, pz, sx, sz] = q;
      const id = peds.victimOfCrime(px, pz, { from: [sx, sz], offender, crime: 'carjack', look: look(4), heading: q[8], react: 'flee' });
      if (id == null) return null;
      // Thrown by the pull: human-body.js tumbles the body to the road; they are up again in a couple of seconds.
      peds.hit(id, { from: [sx, sz], force: 0.7, vehicle: { speed: 4.7, mass: 320, height: 1.5, x: q[10], z: q[11], heading: q[12] } });
      const ped = peds.peds.find((o) => o.id === id);
      if (ped) ped.downFor = Math.min(ped.downFor, 1.5 + this.rng() * 1.1);
      this.victims.push({ id, react: REACTS[clamp(Math.round(q[9]), 0, 3)], crime: 'carjack', from: [q[10], q[11]], up: null, thief: offender });
      return id;
    }
    if (kind === 'gun' && q.length >= 9 && near(q[0], q[1])) {
      return peds.victimOfCrime(q[0], q[1], { from: [q[2], q[3]], offender, crime: 'carjack', look: look(4), heading: q[8], react: 'confront' });
    }
    if (kind === 'bail' && q.length >= 10 && near(q[0], q[1])) {
      return peds.victimOfCrime(q[0], q[1], { from: [q[2], q[3]], offender, crime: 'carjack', look: look(4), heading: q[8], react: REACTS[clamp(Math.round(q[9]), 0, 3)] });
    }
    return null;
  }

  /** Gunpoint: the driver gets out on the near side and stands with their hands up while the gun is on them. */
  #surrender(v) {
    const r = this.roam, job = this.job;
    this.audio.doorOpen(v.x, v.z);
    this.swing(job.st, job.side < 0 ? 0 : 1, 1);
    job.st.occupied = false;
    this.#reportJack(v, 'gunpoint');
    const a = r.avatar;
    const [px, pz] = R.carWorld(v, job.seatAlong + 0.75, job.side * (job.spec.width / 2 + 1.35)); // out and round the open door
    const q = [px, pz, a.x, a.z, ...(job.crew?.driver ?? [0, 0, 0, 0]), R.headingTo(px, pz, a.x, a.z)];
    r.cam.yaw = R.headingTo(a.x, a.z, px, pz); // the gun on them from the first moment, or they bolt
    job.victimAt = [px, pz];
    if (this.net.ask('gun', q)) return;
    const id = this.serve('gun', q, r.playerId);
    if (id != null) job.victim = id;
  }

  #bail(v, gunpoint) {
    const r = this.roam, job = this.job;
    const list = seats(job.carKind);
    const crew = job.crew?.passengers ?? [];
    const a = r.avatar;
    crew.forEach((look, k) => {
      const seat = list[k + 1];
      if (!seat) return;
      this.#later((gunpoint ? 0.05 + 0.17 * k : 0.2 + 0.28 * k) + this.rng() * (gunpoint ? 0.05 : 0.2), () => {
        const side = seat[1] >= 0 ? 1 : -1;
        const [x, z] = R.carWorld(v, seat[0] - 0.1, side * (job.spec.width / 2 + 0.6));
        const react = R.victimReaction(`${job.id}:${k + 1}`, { gunpoint, passenger: true });
        const door = (seat[0] < job.seatAlong - 0.3 ? 2 : 0) + (side > 0 ? 1 : 0);
        this.swing(job.st, door, 1);
        this.audio.doorOpen(x, z);
        this.#later(2.4, () => this.swing(job.st, door, 0));
        const q = [x, z, a.x, a.z, ...look, wrap(v.heading + side * Math.PI / 2), Math.max(0, REACTS.indexOf(react))];
        if (!this.net.ask('bail', q)) this.serve('bail', q, r.playerId);
      });
    });
  }

  #finish(v) {
    const r = this.roam, job = this.job;
    this.view.cue(null);
    this.#restoreCamera(job);
    this.job = null;
    const st = job.st;
    st.hotwired = true;
    this.net.mark(st);
    r.stolen?.add(st.id); // roam.js reportTheft would report it a second time
    if (!r.enterVehicle({ id: st.id })) { st.occupied = null; return; }
    this.plate(v);
    this.garage.hint();
    r.seatMotion = null; // already seated by the sequence
    st.occupied = null;
    if (job.kind === 'keys') r.hud.showNotice(KEY_SPOTS[R.hash32(st.id) % KEY_SPOTS.length], 2.2);
    if ((job.kind === 'locked' || job.kind === 'unlocked' || job.kind === 'keys') && !st.reported) {
      // Anyone who saw it phones it in (the police agent looks round for witnesses; an alarm was reported already).
      const w = r.chase ? null : this.#witnesses(v.x, v.z);
      let res = null;
      if (!w || w.officers || w.civilians) {
        res = this.report('carTheft', v.x, v.z, R.severity(job.kind, { witnesses: w?.civilians ?? 0, police: w?.officers > 0 }), w, {}, v);
        if (!res || res.status === 'calling' || res.status === 'radioed') this.hot.mark(st.id, r.time);
      }
      if (!this.hot.isHot(st.id, r.time) && (!res || res.status === 'unseen')) this.#ownerFindsItGone(st, v);
    } else if (st.reported) this.hot.mark(st.id, r.time);
  }

  /** Stop: the thief steps back; a smashed window stays smashed, an alarm keeps going. */
  cancel(message) {
    const job = this.job;
    if (!job) return;
    this.view.cue(null);
    this.#restoreCamera(job);
    if (job.st && job.st.occupied === false && job.kind !== 'jack' && job.kind !== 'gunpoint') job.st.occupied = null;
    if (job.st?.doorTo[job.side < 0 ? 0 : 1] > 0 && job.kind !== 'jack' && job.kind !== 'gunpoint') {
      this.#later(0.35, () => { this.swing(job.st, job.side < 0 ? 0 : 1, 0); this.audio.doorClose(job.stand[0], job.stand[1]); });
    }
    this.job = null;
    if (message) this.roam.hud.showNotice(message, 1.6);
  }

  // ---------- camera ----------

  #frame(dt, v) {
    const r = this.roam, job = this.job, c = r.cam;
    if (job.phase === 'approach' && !job.gun) return;
    if (r.time - job.looked < 1.8) return;
    const k = 1 - Math.exp(-3.2 * dt);
    let yaw, pitch = 0.3, zoom = 3.6;
    const ph = job.phase;
    if (job.gun && ph !== 'getin' && ph !== 'close') return; // the aim camera follows the gun (aimAt)
    if (ph === 'crouch' || ph === 'hotwire' || ph === 'rise') { pitch = job.seated ? 0.24 : 0.36; zoom = job.seated ? 3.3 : 3.1; }
    if (job.kind === 'jack') { zoom = 4.6; pitch = 0.34; }
    if ((ph === 'getin' || ph === 'close') && job.seated) yaw = wrap(job.stand[2] - job.side * 0.72);
    else if (ph === 'getin' || ph === 'close' || ph === 'ignition' || ph === 'started' || ph === 'walked') { yaw = v.heading; zoom = 5.2; pitch = 0.3; }
    if (yaw == null) yaw = wrap(job.stand[2] - job.side * 0.72);
    c.yaw = wrap(c.yaw + wrap(yaw - c.yaw) * k);
    c.pitch = lerp(c.pitch, pitch, k);
    if (r.zoom && Number.isFinite(r.zoom.foot)) r.zoom.foot = lerp(r.zoom.foot, zoom, k);
    c.idle = 0;
  }

  /** Point the gun (and so the aim camera) at the driver, then at the person standing with their hands up. */
  #aimAt(v) {
    const r = this.roam, job = this.job, a = r.avatar, c = r.cam;
    let tx, tz;
    if (job.victim == null && job.victimAt) {
      // A guest: the host made the driver; find them where they got out.
      let best = 2.5;
      for (const q of r.systems.peds.peds) {
        const d = Math.hypot(q.x - job.victimAt[0], q.z - job.victimAt[1]);
        if (d < best && q.state !== 'down' && q.state !== 'gone') { best = d; job.victim = q.id; }
      }
    }
    const ped = job.victim != null ? r.systems.peds.peds.find((o) => o.id === job.victim) : null;
    if (ped && ped.state !== 'gone') { tx = ped.x; tz = ped.z; }
    else [tx, tz] = R.carWorld(v, job.seatAlong, job.side * 0.4);
    const want = R.headingTo(a.x, a.z, tx, tz);
    c.yaw = wrap(c.yaw + wrap(want - c.yaw) * (ped ? 1 : 0.35));
    c.pitch = lerp(c.pitch, 0.08, 0.2);
  }

  #restoreCamera(job) {
    const r = this.roam;
    if (r.zoom && Number.isFinite(job.zoom0)) r.zoom.foot = job.zoom0;
  }

  // ---------- the thief's body ----------

  /** Fields spread into the local avatar's People.add while a theft is under way (null otherwise). */
  avatarPose() {
    const job = this.job;
    if (!job) return null;
    const ph = job.phase;
    if (ph === 'approach' || ph === 'arrived' || ph === 'walkin') return job.walkPose ? this.#walkPose() : null;
    if (job.gun && (ph === 'standoff' || ph === 'surrender' || ph === 'walked')) return null;
    const r = this.roam, a = r.avatar;
    const P = this.#poseAt(job, a.x, a.y, a.z, this.#vehicleOf(job), this.pose);
    P.hidden = P.hidden || r.cam.hideAvatar;
    return P;
  }

  /** The thief's body for `job` with their feet at (x, y, z): the offsets, kneeling, sitting in. */
  #poseAt(job, x, y, z, v, P) {
    const r = this.roam, ph = job.phase;
    const H = job.stand[2];
    const [f, rr0] = theftOffset(ph, job.k, this.offset);
    const rr = rr0 * -job.side;
    P.x = x + Math.sin(H) * f + Math.cos(H) * rr;
    P.z = z - Math.cos(H) * f + Math.sin(H) * rr;
    P.y = y;
    P.heading = H;
    P.t = r.time;
    P.hidden = false;
    P.anim = ph === 'crouch' || ph === 'hotwire' || ph === 'rise' ? 'kneel' : 'idle';
    P.floorAt = null;
    if ((ph === 'getin' || ph === 'close' || ph === 'ignition' || (job.seated && (ph === 'hotwire' || ph === 'started'))) && v) {
      // Step in backside first and drop onto the seat; past the sill the body hides the rest.
      const k = ph === 'getin' ? job.k : 1;
      const s = job.spec;
      const [ix, iz] = R.carWorld(v, job.seatAlong, job.side * (s.width / 2 - 0.42));
      const e = smooth(k / 0.85);
      P.x = lerp(x, ix, e);
      P.z = lerp(z, iz, e);
      P.y = lerp(y, (v.y ?? y) + (VEHICLES[job.carKind].seatHeight ?? 0.5), smooth((k - 0.3) / 0.6)); // onto the cushion
      P.heading = wrap(H + wrap(v.heading - H) * smooth(k / 0.5));
      P.anim = k < 0.45 ? 'idle' : 'sit';
      P.hidden = k > 0.9;
    }
    return P;
  }

  #walkPose() {
    const r = this.roam, a = r.avatar, P = this.pose;
    P.x = a.x; P.y = a.y; P.z = a.z; P.heading = a.heading; P.t = r.time; P.hidden = r.cam.hideAvatar;
    P.anim = 'walk';
    P.floorAt = r.env?.floorAt ?? null;
    return P;
  }

  ringPose(p) {
    const job = this.job;
    if (!job || job.phase === 'approach' || job.walkPose) return;
    this.#ring(p, job);
  }

  #ring(p, job) {
    const ph = job.phase;
    const crouch = ph === 'crouch' ? smooth(job.k) : ph === 'rise' ? 1 - smooth(job.k) : 1;
    if (ph === 'getin' && job.k >= 0.45) return;
    theftPose(p, ph, job.k, this.roam.time, { locked: job.kind === 'locked', crouch });
  }

  /** The theft under way, for the wire (car-theft-net.js `j`); null while walking up or with none. */
  netJob() {
    const job = this.job;
    if (!job || job.phase === 'approach' || job.phase === 'arrived' || !job.st) return null;
    return { carId: job.vehicle?.id ?? (job.traffic != null ? `traffic:${job.traffic}` : job.id), plan: job.plan, t: job.t, side: job.side, gun: job.gun };
  }

  /** A remote thief's body at the door (People.add fields), from their theft on the wire and their drawn feet. */
  remotePose(rid, s) {
    const r = this.roam, rj = this.net.jobOf(rid);
    if (!rj) { this.remotePoses.delete(rid); return null; }
    const v = r.vehicles.get(rj.carId) ?? (rj.carId.startsWith('traffic:') ? r.systems.traffic.cars.find((o) => `traffic:${o.id}` === rj.carId) : null);
    const spec = v && VEHICLES[v.kind];
    const b = R.beatAt(rj.beats, rj.t);
    if (!spec || b.phase == null || b.phase === 'walkin' || (rj.gun && (b.phase === 'standoff' || b.phase === 'surrender'))) return null;
    let e = this.remotePoses.get(rid);
    if (!e) {
      e = { job: { phase: null, k: 0, stand: null, side: 1, seatAlong: 0, spec: null, carKind: null, kind: null, seated: false }, P: { ringPose: null } };
      e.P.ringPose = (p) => this.#ring(p, e.job);
      this.remotePoses.set(rid, e);
    }
    const job = e.job;
    job.phase = b.phase; job.k = b.k; job.side = rj.side; job.kind = rj.plan; job.carKind = v.kind; job.spec = spec;
    job.seatAlong = seats(v.kind)[0][0];
    job.seated = rj.plan === 'lockedIn' || rj.plan === 'unlockedIn';
    job.stand = R.standPoint(v, spec, { side: rj.side, seatAlong: job.seatAlong });
    return this.#poseAt(job, s.x, s.y, s.z, v, e.P);
  }

  /** A car as another player left it (car-theft-net.js row): glass, doors, alarm, hotwired, sold, resprayed. */
  applyRemote(c) {
    const r = this.roam;
    const v = r.vehicles.get(c.id);
    const st = this.car(c.id, v?.kind ?? 'car');
    for (const [k, side] of [['left', -1], ['right', 1]]) {
      if (c.glass[k] > st.glass[k] && c.glass[k] >= 0.5 && st.glass[k] < 0.5 && v && VEHICLES[v.kind]) {
        // The window going in, seen and heard from here too.
        const spec = VEHICLES[v.kind], along = seats(v.kind)[0][0];
        const [x, z] = R.carWorld(v, along + 0.3, side * (spec.width / 2 - 0.06));
        const floor = r.world.heightAt(x, z);
        this.view.glass([x, (v.y ?? floor) + Math.min(spec.height - 0.38, 1.12), z], [Math.cos(v.heading) * side, Math.sin(v.heading) * side], [Math.sin(v.heading), -Math.cos(v.heading)], floor);
        this.audio.smash(x, z);
      }
      st.glass[k] = c.glass[k];
    }
    st.broken = st.broken || c.broken;
    st.hotwired = c.hotwired;
    c.doors.forEach((to, n) => {
      if (st.doorTo[n] === to) return;
      st.doorTo[n] = to;
      st.doorsMoving = true;
      this.swinging.add(st);
      if (v) (to ? this.audio.doorOpen(v.x, v.z) : this.#later(0.22, () => this.audio.doorClose(v.x, v.z)));
    });
    if (c.alarm != null && !st.alarm && c.alarm < R.THEFT.alarmSeconds) {
      st.alarm = { t0: r.time - c.alarm, on: false, lamps: false };
      st.tripped = true;
      this.alarming.add(st);
    } else if (c.alarm == null && st.alarm) { st.alarm = null; this.alarming.delete(st); }
    if (c.sprayed && v) { v.colour = c.colour; v.plate = c.plate; st.sprayed = true; st.colour = c.colour; st.plate = c.plate; }
    if (c.gone && v && !v.driver) { r.vehicles.delete(c.id); st.gone = true; }
    st.local = false;
  }

  // ---------- alarms, witnesses, owners ----------

  /** A car alarm goes off: horn and lamps pulse, people nearby turn, the neighbours (and the owner) come out. */
  trip(st, v) {
    const r = this.roam;
    if (st.alarm) return;
    st.tripped = true;
    st.reported = true;
    st.alarm = { t0: r.time, on: false, lamps: false };
    this.alarming.add(st);
    this.net.mark(st);
    let seen;
    // A guest asks the host, who runs the people, to bring them out; it counts the houses itself.
    if (this.net.ask('alarm', [Number(st.id.slice(5)) || 0, v.x, v.z])) seen = Math.min(2, this.#near(v.x, v.z, 26)) + this.#houses(st, v).length;
    else seen = this.#startle(v.x, v.z, 26, r.playerId) + this.#neighbours(st, v, r.playerId);
    // The neighbours phone it in (their 911 calls through peds.takeCalls bring this report forward).
    this.report('carTheft', v.x, v.z, 1, seen ? { civilians: seen, officers: 0 } : null, {}, v);
    this.#later(12, () => this.hot.mark(st.id, r.time));
  }

  #alarms() {
    const r = this.roam;
    for (const st of this.alarming) {
      const al = st.alarm;
      const v = r.vehicles.get(st.id);
      const pulse = R.alarmPulse(r.time - al.t0);
      if (!pulse || !v || v.wrecked) { st.alarm = null; this.alarming.delete(st); if (st.local) this.net.mark(st); continue; }
      if (pulse.horn && !al.on) this.audio.alarm(v);
      al.on = pulse.horn;
      al.lamps = pulse.lamps;
    }
  }

  /** People on their feet within `range` of (x, z) with a clear line (the host's peds or a guest's copy of them). */
  #near(x, z, range) {
    const r = this.roam;
    let n = 0;
    for (const q of r.systems.peds?.peds ?? []) {
      if (q.state === 'down' || q.state === 'gone' || Math.abs(q.x - x) > range || Math.abs(q.z - z) > range) continue;
      if (Math.hypot(q.x - x, q.z - z) < range && !r.world.buildingAt?.((q.x + x) / 2, (q.z + z) / 2)) n++;
    }
    return n;
  }

  /** Host: people near a smash or an alarm: the nearest turn on it (one calls 911), the rest react through peds.js. */
  #startle(x, z, range, offender) {
    const r = this.roam, peds = r.systems.peds;
    if (r.systems.authority !== 'host' || !peds?.victimOfCrime) return 0;
    const near = [];
    for (const q of peds.peds) {
      if (q.state === 'down' || q.state === 'gone') continue;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < range && !r.world.buildingAt?.((q.x + x) / 2, (q.z + z) / 2)) near.push([d, q]);
    }
    near.sort((a, b) => a[0] - b[0]);
    near.slice(0, 2).forEach(([, q], k) => {
      peds.victimOfCrime(q.x, q.z, { id: q.id, from: [x, z], offender, crime: 'carTheft', react: k === 0 ? 'call' : R.unit(q.id, 'startle') < 0.5 ? 'flee' : 'confront' });
    });
    return Math.min(2, near.length);
  }

  /** The nearest two houses to a car, not counting its owner's. */
  #houses(st, v) {
    const r = this.roam;
    return (r.doors ?? []).filter((d) => d.b?.kind === 'house' && d.b?.id !== st.house && Math.hypot(d.x - v.x, d.z - v.z) < 48)
      .sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z)).slice(0, 2);
  }

  /** Host: someone comes to the door of the nearest houses to look; a driveway car's owner may come running. */
  #neighbours(st, v, offender) {
    const r = this.roam;
    const own = st.house != null ? r.doorById?.get(st.house) : null;
    const home = own && R.unit(st.id, 'home') < 0.72;
    if (home) this.#later(1.4 + this.rng() * 1.2, () => this.#owner(own, v, st, offender));
    const near = this.#houses(st, v);
    const peds = r.systems.peds;
    if (r.systems.authority === 'host' && peds?.victimOfCrime) near.forEach((d, k) => {
      this.#later(2 + k * 1.3 + this.rng() * 1.5, () => {
        peds.victimOfCrime(d.x, d.z, { from: [v.x, v.z], offender, crime: 'carTheft', heading: R.headingTo(d.x, d.z, v.x, v.z), react: k === 0 ? 'confront' : 'call' });
      });
    });
    return near.length + (home ? 1 : 0);
  }

  /** Where a thief is: the local player or a remote one (roam-net.js), on foot or at the wheel. */
  #thiefAt(id) {
    const r = this.roam;
    if (id === r.playerId) {
      const p = r.player;
      const v = p.mode === 'vehicle' ? r.myVehicle?.() : null;
      const a = r.avatar;
      return v ? { x: v.x, z: v.z, foot: false, down: false } : { x: a.x, z: a.z, y: a.y, foot: p.mode === 'foot', down: p.mode === 'down' };
    }
    const rem = r.net?.remote?.get?.(id);
    const d = rem?.drawn;
    if (!rem?.connected || !d) return null;
    const v = rem.vehicleId ? r.vehicles.get(rem.vehicleId) : null;
    return v ? { x: v.x, z: v.z, foot: false, down: false } : { x: d.x, z: d.z, y: d.y, foot: rem.state?.mode === 0, down: rem.state?.mode === 5 };
  }

  /**
   * Host: the owner runs out of the house after the car. From here on they are an ordinary adult pedestrian (peds.js),
   * so they can be punched, shot, knocked down or run over, with the usual gore; how they take it is their temper.
   */
  #owner(door, v, st, offender) {
    const r = this.roam, peds = r.systems.peds;
    if (r.systems.authority !== 'host' || !peds?.victimOfCrime || this.owners.some((o) => o.car === st.id)) return;
    const look = LOOK_SIZES.map((size, i) => Math.floor(R.unit(st.id, 'owner' + i) * size));
    const id = peds.victimOfCrime(door.x, door.z, { from: [v.x, v.z], offender, crime: 'carTheft', look, heading: R.headingTo(door.x, door.z, v.x, v.z), react: 'confront' });
    if (id == null) return;
    this.owners.push({ id, car: st.id, thief: offender, temper: R.ownerTemper(st.id), state: 'out', t: 0, chase: 0, landed: 0, swing: 0.3, hold: 0, punchAt: -Infinity, called: false });
  }

  #owners(dt) {
    const r = this.roam, peds = r.systems.peds;
    if (!this.owners.length) return;
    if (r.systems.authority !== 'host' || !peds) { this.owners.length = 0; return; }
    for (let i = this.owners.length - 1; i >= 0; i--) {
      const o = this.owners[i];
      const ped = peds.peds.find((q) => q.id === o.id);
      // Knocked down, shot or run over: peds.js has them now (they get up and run, or not).
      if (!ped || ped.state === 'gone' || ped.state === 'down') { this.#ownerCalls(o, ped); this.owners.splice(i, 1); continue; }
      o.t += dt;
      const th = this.#thiefAt(o.thief);
      if (!th) { this.owners.splice(i, 1); continue; }
      const d = Math.hypot(th.x - ped.x, th.z - ped.z);
      const give = () => { o.state = 'call'; o.t = 0; };
      if (o.state === 'out') {
        // Stood in the doorway taking it in (victimOfCrime 'confront'), then by temper.
        if (o.t > 1.1) {
          o.t = 0;
          if (o.temper === 'caller' || o.temper === 'timid') give();
          else { o.state = 'chase'; peds.victimOfCrime(ped.x, ped.z, { id: o.id, from: [2 * ped.x - th.x, 2 * ped.z - th.z], offender: o.thief, crime: 'carTheft', react: 'flee' }); }
        }
      } else if (o.state === 'chase') {
        o.chase += dt;
        if ((!th.foot && d > R.OWNER.gone) || o.chase > R.OWNER.chaseFor || th.down) { give(); continue; }
        if (th.foot && d < R.OWNER.close) {
          o.state = 'fight'; o.t = 0; o.hold = 0; o.swing = 0.25;
          continue;
        }
        if (ped.state !== 'flee') peds.victimOfCrime(ped.x, ped.z, { id: o.id, from: [2 * ped.x - th.x, 2 * ped.z - th.z], offender: o.thief, crime: 'carTheft', react: 'flee' });
        const [gx, gz] = this.#goal(o, ped, th);
        this.#pursue(ped, gx, gz);
      } else if (o.state === 'fight') {
        // Square up and swing (victimOfCrime 'confront' again keeps them standing and facing the thief).
        o.hold -= dt;
        if (o.hold <= 0) {
          o.hold = 1.1;
          peds.victimOfCrime(ped.x, ped.z, { id: o.id, from: [th.x, th.z], offender: o.thief, crime: 'carTheft', react: 'confront' });
        }
        ped.heading = R.headingTo(ped.x, ped.z, th.x, th.z);
        if (d > R.OWNER.reach) this.#stepIn(o, ped, th, d, dt);
        o.swing -= dt;
        if (o.swing <= 0 && th.foot && d < R.OWNER.lands + 0.3) {
          o.swing = R.OWNER.swing + this.rng() * 0.3;
          o.punchAt = r.time;
          this.#later(0.16, () => this.#ownerLands(o));
        }
        const chaser = o.temper === 'chaser';
        if (o.landed >= (chaser ? 1 : R.OWNER.punches) || !th.foot || th.down || o.t > R.OWNER.chaseFor) give();
        else if (d > R.OWNER.close + 1.2) { o.state = 'chase'; o.t = 0; }
      } else if (o.state === 'call') {
        this.#ownerCalls(o, ped);
        this.owners.splice(i, 1);
      }
    }
  }

  /**
   * Run a pedestrian at (tx, tz). peds.js has no "go to" for its people, so the owner is run as someone fleeing a
   * danger that always stands just behind them (FLEE steering, round obstacles; the flee clock held at zero so they
   * neither rejoin the pavement nor stop to phone).
   */
  #pursue(ped, tx, tz) {
    const dx = tx - ped.x, dz = tz - ped.z, d = Math.hypot(dx, dz) || 1;
    ped._fx = ped.x - (dx / d) * 6;
    ped._fz = ped.z - (dz / d) * 6;
    ped._src = true;
    ped._fleeT = 0;
    ped._reported = true;
    ped._react = 0;
  }

  /**
   * Step in to arm's length (they stand while fighting, so peds.js leaves their feet to us): straight at the thief,
   * else sliding along whatever is in the way (a parked car's flank), else round it on one side.
   */
  #stepIn(o, ped, th, d, dt) {
    const r = this.roam;
    const [gx, gz] = this.#goal(o, ped, th);
    const gd = Math.hypot(gx - ped.x, gz - ped.z) || 1;
    const step = Math.min(gx === th.x && gz === th.z ? d - R.OWNER.reach : gd, 2.2 * dt);
    const ux = (gx - ped.x) / gd, uz = (gz - ped.z) / gd;
    // A person's width clear of walls and car bodies (roam.js vehicleAt keeps the player's wider margin).
    const clear = (x, z) => {
      for (const v of r.vehicles.values()) {
        const sp = VEHICLES[v.kind];
        if (sp && Math.abs(v.x - x) < 8 && Math.abs(v.z - z) < 8 && distToBox({ x: v.x, z: v.z, heading: v.heading, length: sp.length, width: sp.width }, x, z) < 0.22) return false;
      }
      return true;
    };
    const free = (x, z) => !r.env.blocked(x, z, 0.22, ped.y) && clear(x, z);
    o.side ??= R.unit(o.id, 'side') < 0.5 ? 1 : -1;
    const tries = [[ux, uz], [ux, 0], [0, uz], [ux * 0.4 - uz * o.side, uz * 0.4 + ux * o.side], [-uz * o.side, ux * o.side]];
    for (const [mx, mz] of tries) {
      const l = Math.hypot(mx, mz);
      if (l < 1e-3) continue;
      const nx = ped.x + mx / l * step, nz = ped.z + mz / l * step;
      if (!free(nx, nz)) continue;
      ped.x = nx; ped.z = nz; ped.y = r.world.heightAt(nx, nz);
      o.stuck = 0;
      return;
    }
    if ((o.stuck = (o.stuck ?? 0) + dt) > 0.8) { o.side = -o.side; o.stuck = 0; }
  }

  /** Where the owner heads next: round the near end of their car when the thief is on its far side. */
  #goal(o, ped, th) {
    const car = this.roam.vehicles.get(o.car);
    const sp = car && VEHICLES[car.kind];
    if (!sp || !th.foot) return [th.x, th.z];
    return R.approachPath(car, sp, ped.x, ped.z, [th.x, th.z])[0];
  }

  /** The punch arrives: on the local thief, or sent to a remote one. */
  #ownerLands(o) {
    const r = this.roam, peds = r.systems.peds;
    const ped = peds?.peds.find((q) => q.id === o.id);
    const th = this.#thiefAt(o.thief);
    if (!ped || ped.state !== 'stand' || !th?.foot || Math.hypot(th.x - ped.x, th.z - ped.z) > R.OWNER.lands) return;
    o.landed++;
    if (o.thief === r.playerId) this.ownerHit(R.OWNER.damage, ped.x, ped.z);
    else this.net.punch(o.thief, R.OWNER.damage, ped.x, ped.z);
  }

  /** The owner's fist landed on this player. */
  ownerHit(damage, x, z) {
    const r = this.roam;
    r.sfx?.('punch', 0.85);
    r.damage?.(damage, 'punch', [x, (r.avatar?.y ?? 0) + 1.5, z]);
    if (this.job && R.cancellable(this.job.plan, this.job.phase)) this.cancel('The owner caught you');
  }

  /** The owner gives up and phones it in (peds.js runs them clear, then they call); dispatch hears the car too. */
  #ownerCalls(o, ped) {
    if (o.called) return;
    o.called = true;
    const r = this.roam, peds = r.systems.peds;
    const v = r.vehicles.get(o.car);
    if (ped && ped.state !== 'down' && ped.state !== 'gone') {
      peds.victimOfCrime(ped.x, ped.z, { id: o.id, from: v ? [v.x, v.z] : [ped.x, ped.z + 1], offender: o.thief, crime: 'carTheft', react: 'call' });
    }
    if (o.thief === r.playerId && ped) {
      this.report('carTheft', ped.x, ped.z, 1, { civilians: 1, officers: 0 }, {}, v);
      this.hot.mark(o.car, r.time);
    }
  }

  /** Owners squaring up, for the host's wire (car-theft-net.js `o`). */
  netOwners() {
    const r = this.roam, out = [];
    for (const o of this.owners) if (o.state === 'fight') out.push([o.id, 1, Math.min(6000, Math.round((r.time - (o.punchAt === -Infinity ? r.time - 60 : o.punchAt)) * 100))]);
    return out;
  }

  /** People.add wrapper: an owner's guard and punches, a remote thief's pose at the door. */
  decorate(s) {
    const id = s?.id;
    if (typeof id === 'number') {
      this.roam.streetEvents?.decorate(s); // street-events-view.js: two people fighting
      if (!this.owners.length && !this.net.fists.size) return s;
      const r = this.roam;
      let since = null;
      const o = this.owners.find((q) => q.id === id && q.state === 'fight');
      if (o) since = r.time - o.punchAt;
      else {
        const f = this.net.fists.get(id);
        if (f && r.time - f.seen < 1.2 && f.fight) since = r.time - f.at;
        else if (f && r.time - f.seen >= 1.2) this.net.fists.delete(id);
      }
      if (since === null) return s;
      s.anim = 'idle';
      s.guard = 1;
      s.punch = since / PUNCH_SECONDS;
      return s;
    }
    if (typeof id === 'string' && id.startsWith('remote:') && this.net.jobs.size) {
      const pose = this.remotePose(id.slice(7), s);
      if (pose) Object.assign(s, pose);
    }
    return s;
  }

  /** Drivers thrown down in a carjacking: once on their feet they flee, phone it in, or square up first. */
  #victims() {
    const r = this.roam;
    if (!this.victims.length) return;
    const peds = r.systems.peds;
    for (let i = this.victims.length - 1; i >= 0; i--) {
      const vic = this.victims[i];
      const ped = peds.peds.find((o) => o.id === vic.id);
      if (!ped || ped.state === 'gone') { this.victims.splice(i, 1); continue; }
      if (ped.state === 'down') { vic.up = null; continue; }
      vic.up ??= r.time;
      if (r.time - vic.up < 1.15) continue; // getting up (peds.js GET_UP)
      const th = this.#thiefAt(vic.thief ?? r.playerId);
      const from = th?.foot ? [th.x, th.z] : vic.from;
      peds.victimOfCrime(ped.x, ped.z, { id: vic.id, from, offender: vic.thief ?? r.playerId, crime: vic.crime, react: vic.react ?? 'flee' });
      this.victims.splice(i, 1);
    }
  }

  // ---------- police ----------

  /** Who saw it: civilians with a clear line within 30 m, police cars within 45 m. */
  #witnesses(x, z) {
    const r = this.roam;
    let civilians = 0, officers = 0;
    for (const q of r.systems.peds.peds) {
      if (q.state === 'down' || q.state === 'gone' || Math.abs(q.x - x) > 30 || Math.abs(q.z - z) > 30) continue;
      if (Math.hypot(q.x - x, q.z - z) < 30 && !r.world.buildingAt?.((q.x + x) / 2, (q.z + z) / 2)) civilians++;
    }
    for (const u of r.systems.police.units ?? []) {
      const pv = u.vehicle;
      if (pv && Math.hypot(pv.x - x, pv.z - z) < 45 && !r.world.buildingAt?.((pv.x + x) / 2, (pv.z + z) / 2)) officers++;
    }
    return { civilians, officers };
  }

  /**
   * Report a theft to the police: through the police agent's reportCrime(kind, x, z, severity, witnesses, opts) when
   * the game has one, otherwise as roam.js heat ('theft', or 'robbery' for a carjacking). With the car `v`, the caller
   * describes it and gives the plate: dispatch reads both out and police look out for it (police-chase.js lookouts:
   * a unit that sees it with the thief at the wheel starts a chase).
   */
  report(kind, x, z, severity, witnesses, opts = {}, v = null) {
    const r = this.roam;
    const chase = [r.chase, r].find((o) => typeof o?.reportCrime === 'function');
    if (!chase) {
      r.reportHeat?.(kind === 'carjack' ? 'robbery' : 'theft', [x, z]);
      return null;
    }
    const vehicle = v && v.kind ? this.describe(v) : undefined;
    return chase.reportCrime(kind, x, z, severity, witnesses, { offender: r.playerId, ...(vehicle ? { vehicle } : {}), ...opts });
  }

  /** A car as a caller or an officer would give it: {kind, colour, plate, id} (police-chase.js `vehicle`). */
  describe(v) {
    return { kind: v.kind, colour: v.colour, plate: this.plate(v), id: v.id };
  }

  /** The car's plate (owned-vehicles.js style), given to it the first time anyone needs it. */
  plate(v) {
    if (!v) return null;
    if (typeof v.plate !== 'string' || !v.plate) v.plate = plateFor(v.id);
    return v.plate;
  }

  /**
   * A parked car taken without anyone seeing: the owner finds the space empty a few minutes later and reports it by
   * plate. Barely any heat, but every unit is looking out for that plate from then on.
   */
  #ownerFindsItGone(st, v) {
    const r = this.roam, plate = this.plate(v), at = [v.x, v.z];
    this.#later(60 + R.unit(st.id, 'notice') * 120, () => {
      const car = r.vehicles.get(st.id);
      if (!car || st.gone || car.plate !== plate) return; // sold, or new plates on it
      this.report('carTheft', at[0], at[1], 0.25, { civilians: 1, officers: 0 }, { immediate: true }, car);
      this.hot.mark(st.id, r.time);
    });
  }

  /** A carjacking: the driver, the passengers and whoever is round about saw it all. */
  #reportJack(v, how) {
    const r = this.roam, job = this.job;
    const w = this.#witnesses(v.x, v.z);
    const civilians = 1 + (job.crew?.passengers?.length ?? 0) + w.civilians;
    this.report('carjack', v.x, v.z, R.severity(how, { witnesses: civilians, police: w.officers > 0 }), { civilians, officers: w.officers }, {}, v);
    this.hot.mark(job.st.id, r.time);
  }

  // ---------- vehicles and the prompt ----------

  /** VehicleViews.add wrapper: broken door glass, the alarm's hazard flashers and lamps, who sits in the seat. */
  dress(v) {
    const s = this.cars.get(v.id);
    if (!s) return v;
    if (s.glass.left || s.glass.right) v.glass = s.glass;
    if (s.occupied != null) v.occupied = s.occupied;
    if (s.doorsMoving || s.doors[0] || s.doors[1] || s.doors[2] || s.doors[3]) v.doorOpen = s.doorView;
    const al = s.alarm;
    if (al) { v.signal = 2; v.lights = al.lamps; }
    return v;
  }

  /** The interact prompt for a car that would be stolen: "Steal …", "Carjack …". */
  relabel(text) {
    const r = this.roam;
    if (this.job) return '';
    const t = r.target;
    if (!text || t?.kind !== 'vehicle' || r.player.mode !== 'foot' || !t.prompt) return text;
    if (t === this._lastTarget && text === this._lastText) return this._lastOut;
    const c = t.target ?? t;
    let label = null;
    const name = vehicleTrim(c.vehicleKind, c.trimId ?? c.id)?.name ?? VEHICLES[c.vehicleKind]?.name ?? 'car';
    if (c.traffic != null) {
      const car = r.systems.traffic.cars.find((o) => o.id === c.traffic);
      label = car && !R.canJack(car.speed) ? `Carjack ${name} (wait for it to stop)` : this.gunDrawn() ? `Carjack ${name} at gunpoint` : `Carjack ${name}`;
    } else if (!this.exempt(String(c.id)) && R.theftKind({ id: c.id, kind: c.vehicleKind }) && !this.cars.get(c.id)?.hotwired) label = `Steal ${name}`;
    const i = label ? text.lastIndexOf(t.prompt) : -1;
    this._lastTarget = t;
    this._lastText = text;
    this._lastOut = i < 0 ? text : text.slice(0, i) + label;
    return this._lastOut;
  }

  /** Swing door `n` (0 front left, 1 front right, 2 rear left, 3 rear right) of a car toward `to` (0 shut, 1 open). */
  swing(st, n, to) {
    if (!st) return;
    if (st.doorTo[n] !== to) this.net.mark(st);
    st.doorTo[n] = to;
    st.doorsMoving = true;
    this.swinging.add(st);
  }

  #doors(dt) {
    for (const st of this.swinging) {
      let moving = false;
      for (let n = 0; n < 4; n++) {
        const to = st.doorTo[n], d = st.doors[n];
        if (d !== to) {
          // Pulled open over about half a second; shut in a quarter, the last of it a slam.
          st.doors[n] = to > d ? Math.min(to, d + dt * 2.3) : Math.max(to, d - dt * (d > 0.3 ? 3.2 : 5.5));
          moving = true;
        }
        const e = st.doors[n];
        st.doorView[n] = e * e * (3 - 2 * e);
      }
      st.doorsMoving = moving;
      if (!moving && !st.doors.some((d) => d > 0)) this.swinging.delete(st);
      else if (!moving) this.swinging.delete(st); // resting open: dress() keeps drawing it
    }
  }

  // ---------- small scheduler ----------

  #later(seconds, fn) { this.timers.push({ at: this.roam.time + seconds, fn }); }

  #timers() {
    if (!this.timers.length) return;
    const now = this.roam.time;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      if (t.at > now) continue;
      this.timers.splice(i, 1);
      try { t.fn(); } catch (err) { console.error(err); }
    }
  }

  /** Debug and test state (window.__golf.roam.carTheft.state()). */
  state() {
    const j = this.job;
    return {
      job: j ? { kind: j.kind, id: j.id, phase: j.phase, k: +j.k.toFixed(2), side: j.side } : null,
      cars: [...this.cars.values()].map((s) => ({ id: s.id, lock: s.lock, glass: { ...s.glass }, alarm: !!s.alarm, hotwired: s.hotwired })),
      owners: this.owners.map((o) => ({ id: o.id, state: o.state, temper: o.temper, landed: o.landed })), victims: this.victims.length,
      hot: [...this.hot.cars.keys()], garage: this.garage.state(), remoteJobs: this.net.jobs.size,
    };
  }
}
