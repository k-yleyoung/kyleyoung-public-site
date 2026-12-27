// Trains in free roam: the scheduled freights on the drawn track, their crossings, sound and lights, collisions
// with cars and people, riding on the cars, and driving the locomotive. The schedule comes from the shared game
// clock (the host's traffic clock), so every player sees the same train in the same place with no new messages.
// A train the local player drives is local to this browser.
import { railLines, chainLines, RailPath, gradeCrossings } from './train-track.js';
import { railBed } from './train-corridor.js';
import { TrainSchedule, LINES, profileAt, timeAtProgress, trainSignals, stepSlack, tractive, resistance, MPH } from './train-schedule.js';
import { TrainBody, deckHeight, climbSpot } from './train-pose.js';
import { protectionFor, crossingWarning, mergeWarning, deviceSpots, laneStops, trackSpans, WARN_LEAD } from './train-crossings.js';
import { TrainView } from './train-view.js';
import { CrossingView } from './train-crossing-view.js';
import { TrackView } from './train-track-view.js';
import { TrainAudio } from './train-audio.js';
import { CAR, SLACK } from './train-consist.js';
import { resolveImpact } from './vehicle-impact.js';
import { VEHICLES } from './vehicle.js';
import { struckByVehicle, AVATAR } from './avatar.js';
import { vehicleHitDamage, canDamage } from './combat.js';
import { fixturesNear, impactAt } from './destruct-state.js';
import { hypot } from './object-shape.js';

const TRAIN_MASS = 2.0e5; // what a car feels: the train never gives
const CAB = { x: 0.82, y: 1.95, a: 6.75, eye: 3.45 }; // engineer's seat (locomotive frame) and seated eye height
const HIT_COOLDOWN = 1.3;
const NOTCHES = 8;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Overlap of two oriented boxes in the ground plane: minimal push for B out of A as {nx, nz, depth}, or null. */
function boxOverlap(ax, az, ah, al, aw, bx, bz, bh, bl, bw, out) {
  let best = Infinity;
  const dx = bx - ax, dz = bz - az;
  for (let k = 0; k < 4; k++) {
    const h = (k < 2 ? ah : bh) + (k % 2) * Math.PI / 2, ux = Math.sin(h), uz = -Math.cos(h);
    const ra = Math.abs(Math.sin(ah) * ux - Math.cos(ah) * uz) * al / 2 + Math.abs(Math.cos(ah) * ux + Math.sin(ah) * uz) * aw / 2;
    const rb = Math.abs(Math.sin(bh) * ux - Math.cos(bh) * uz) * bl / 2 + Math.abs(Math.cos(bh) * ux + Math.sin(bh) * uz) * bw / 2;
    const d = dx * ux + dz * uz, depth = ra + rb - Math.abs(d);
    if (depth <= 0) return null;
    if (depth < best) { best = depth; const s = d >= 0 ? 1 : -1; out.nx = ux * s; out.nz = uz * s; }
  }
  out.depth = best;
  return out;
}

export class TrainRoam {
  constructor(r) {
    this.r = r;
    const world = r.world;
    const lines = railLines(world.course);
    const bed = railBed(world);
    this.paths = {};
    for (const line of Object.values(LINES)) {
      const chain = chainLines(lines, line.from);
      if (chain.length) this.paths[line.id] = new RailPath(world, chain, { name: line.id, bed });
    }
    this.schedule = new TrainSchedule(this.paths);
    // Crossings on each line, with their real protection, device spots and the lanes that stop for them.
    this.sites = [];
    this.lineCrossings = {};
    for (const [id, path] of Object.entries(this.paths)) {
      this.lineCrossings[id] = [];
      for (const c of gradeCrossings(world, path)) {
        const track = path.at(c.s);
        trackSpans(c, track, lines);
        const site = {
          key: `${id}:${Math.round(c.s)}`, line: id, crossing: c, protection: protectionFor(id, c.name),
          spots: deviceSpots(c, track), stops: laneStops(c, track, r.systems?.traffic?.lanes ?? []),
          state: { flash: false, gate: 0, bell: false, hold: false }, lastOccupied: -Infinity,
        };
        this.sites.push(site);
        this.lineCrossings[id].push({ s: c.s, horn: true, site });
      }
    }
    this.view = new TrainView(r.scene, r.view?.addPicture);
    this.crossView = new CrossingView(r.scene, this.sites, this.view.material,
      (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z));
    try { this.adoptSurveyed(); } catch (err) { console.warn('Train crossings: surveyed signal masts left as drawn.', err); }
    this.crossView.join();
    // Track details on the drawn rails: shoulders, fills, spans, crossing panels, plates, spikes and joint bars.
    try {
      const terrain = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
      const panels = this.sites.filter((s) => s.protection === 'gates' || s.protection === 'flashers').map((s) => ({
        x: s.crossing.x, z: s.crossing.z, heading: this.paths[s.line].at(s.crossing.s).heading, width: s.crossing.width,
        skew: s.crossing.skew, y: terrain(s.crossing.x, s.crossing.z), panels: true }));
      this.trackView = new TrackView(r.scene, world, { crossings: panels });
    } catch (err) { console.warn('Train track details are off:', err); this.trackView = null; }
    this.audio = new TrainAudio(r.game?.sound);
    this.trains = new Map(); // key -> entry
    this.list = [];
    this.clock = null;
    this.lastT = null;
    this.since = 0;
    this.player = null; // the train the local player drives
    this.cab = null; // {entry} while in the cab
    this.cabView = true;
    this.rider = { entry: null, index: -1, along: 0, across: 0, dy: 0, heading: 0 };
    this.hitAt = new Map();
    this._w = { flash: false, gate: 0, bell: false, hold: false };
    this._sig = {};
    this._st = {};
    this._c = {};
    this._o = { nx: 0, nz: 0, depth: 0 };
    this._candidates = [];
    this._intent = {};
    this._bells = [];
    this._audio = [];
    this._ear = { x: 0, y: 0, z: 0, yaw: 0, inCab: null };
    this.hud = null;
    // People walk on the cars and cannot walk through them.
    const base = r.env;
    this.baseEnv = base;
    r.env = {
      ...base,
      floorAt: (x, z, y) => this.floorAt(base.floorAt(x, z, y), x, z, y),
      blocked: (x, z, radius, y) => base.blocked(x, z, radius, y) || this.blockedAt(x, z, radius, y),
    };
  }

  /**
   * The street kit already draws the photo-surveyed signal masts at West 3rd Street (streetscape-photo-fixtures.js),
   * with their gate arm fixed upright. Keep those masts, take only that fixed arm out of the street mesh (through the
   * destruction module's fixture hiding, destruct-fixtures.js) and animate this module's arm and lamps on them.
   */
  adoptSurveyed() {
    const items = this.r.view?.streetItems, fv = this.r.destruct?.fixtures;
    if (typeof items?.entries !== 'function' || typeof fv?.hide !== 'function' || typeof fv?.geometryOf !== 'function') return;
    for (const [tile, list] of items) {
      for (const it of list ?? []) {
        if (it?.type !== 'road-sign' || it.sign !== 'crossbuck' || !it.flashers) continue;
        this.sites.forEach((site, si) => site.protection === 'gates' && site.spots.forEach((spot, di) => {
          if (hypot(spot.x - it.x, spot.z - it.z) > 3) return;
          const h = Number.isFinite(it.heading) ? it.heading : spot.facing;
          const fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
          const gx = it.x - rx * 0.55 - fx * 0.25, gz = it.z - rz * 0.55 - fz * 0.25; // their gate mechanism (road-signs.js)
          const pos = fv.geometryOf(it)?.pos ?? [];
          let low = Infinity;
          for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]);
          const y = low + 0.6, arm = [];
          for (let i = 0; i < pos.length; i += 3) {
            if (hypot(pos[i] - gx, pos[i + 2] - gz) < 0.09 && pos[i + 1] > y + 1.19) arm.push(pos[i], pos[i + 1], pos[i + 2]);
          }
          if (arm.length < 6 * 8 * 3) return; // not the shape expected: leave both as they are
          fv.hide(tile, { pos: arm });
          this.crossView.adopt(si, di, { x: it.x, z: it.z, facing: h, y, pivot: [gx, y + 1.25, gz], arm: spot.arm + 0.95,
            lamps: [{ x: -0.66, y: 2.75, a: 0.19, dir: 1 }, { x: 0.66, y: 2.75, a: 0.19, dir: 1 },
              { x: -0.66, y: 2.75, a: -0.53, dir: -1 }, { x: 0.66, y: 2.75, a: -0.53, dir: -1 }] });
        }));
      }
    }
  }

  /** The shared clock: exact on the host, carried on between snapshots on clients. */
  gameTime(dt) {
    const traffic = this.r.systems?.traffic;
    const t = Number.isFinite(traffic?.time) ? traffic.time : (this.clock ?? 0) + dt;
    if (t !== this.lastT) { this.lastT = t; this.since = 0; } else this.since += dt;
    const est = this.r.systems?.authority === 'client' ? t + Math.min(this.since, 2) : t;
    if (this.clock == null || Math.abs(est - this.clock) > 5) this.clock = est;
    else this.clock += dt + (est - this.clock) * Math.min(1, dt * 1.5);
    return this.clock;
  }

  // ---------- simulation ----------

  step(dt) {
    if (!(dt > 0)) return;
    const time = this.gameTime(dt);
    const a = this.r.avatar;
    this.noteRider(a);
    // Scheduled trips under way (the line the local player drives on runs only that train here).
    const live = this._live ??= new Set();
    live.clear();
    for (const trip of this.schedule.active(time)) {
      if (this.player?.line === trip.line) continue;
      let e = this.trains.get(trip.id);
      if (!e) {
        e = this.enter(trip.id, trip.line, trip.consist, trip.dir);
        e.trip = trip;
        e.cross = trip.cross ??= this.crossTimes(trip);
      }
      const st = profileAt(trip.profile, time, this._st);
      stepSlack(e.slack, st.v, st.a, dt);
      e.body.remember();
      e.body.update(e.path, trip.dir, st.p, e.slack, st.v, st.a);
      e.p = st.p; e.v = st.v;
      e.throttle = st.a > 0.01 ? 0.9 : st.v > 1 ? 0.45 : 0.1;
      const sig = trainSignals(trip, e.path, this.lineCrossings[trip.line], time, st, this._sig);
      e.horn = sig.horn; e.bell = sig.bell; e.flash = sig.flash;
      live.add(trip.id);
    }
    if (this.player) {
      this.drive(this.player, dt, time);
      live.add(this.player.key);
    }
    for (const key of this.trains.keys()) if (!live.has(key)) this.trains.delete(key);
    this.list.length = 0;
    for (const e of this.trains.values()) { this.list.push(e); this.updateSolids(e); }
    this.crossings(time);
    this.carryRider(a);
    if (this.cab) this.seatDriver();
    this.collide(dt);
    this.retirePlayerTrain(dt);
  }

  /** When the front of a planned trip reaches each crossing and when its last car clears it. */
  crossTimes(trip) {
    const L = this.paths[trip.line].length;
    return this.lineCrossings[trip.line].map((c) => {
      const pc = trip.dir > 0 ? c.s : L - c.s;
      return { site: c.site, arrive: timeAtProgress(trip.profile, pc), clear: timeAtProgress(trip.profile, pc + trip.consist.length) };
    });
  }

  enter(key, line, consist, dir) {
    const body = new TrainBody(consist);
    const slack = new Float32Array(consist.cars.length).fill(SLACK * 0.55);
    const e = { key, line, path: this.paths[line], consist, dir, body, slack, p: 0, v: 0, horn: false, bell: false, flash: false,
      throttle: 0, cross: [], solids: [], trip: null, bbox: [0, 0, 0, 0] };
    this.trains.set(key, e);
    return e;
  }

  /** Physical boxes for car physics (protected: they push, nothing pushes them), and the train's extent. */
  updateSolids(e) {
    const b = e.body, box = e.bbox;
    box[0] = box[2] = Infinity; box[1] = box[3] = -Infinity;
    for (let i = 0; i < b.count; i++) {
      const car = e.consist.cars[i];
      const o = e.solids[i] ??= { id: `train:${e.key}:${i}`, kind: 'train', protected: true, mass: TRAIN_MASS, train: e, index: i,
        length: car.length - 0.6, width: CAR[car.type].width, height: car.type === 'well' ? 2.8 : CAR[car.type].height };
      o.x = b.x[i]; o.z = b.z[i]; o.y = b.y[i]; o.heading = b.heading[i];
      o.speed = (e.reverser ?? 1) * b.speed; o.lat = 0;
      o.live = b.inside[i] === 1;
      if (!o.live) continue;
      if (o.x < box[0]) box[0] = o.x; if (o.x > box[1]) box[1] = o.x;
      if (o.z < box[2]) box[2] = o.z; if (o.z > box[3]) box[3] = o.z;
    }
  }

  /** Crossing warnings from every train on each line. */
  crossings(time) {
    for (const site of this.sites) {
      const s = site.state;
      s.flash = false; s.gate = 0; s.bell = false; s.hold = false;
    }
    for (const e of this.list) {
      if (e === this.player) continue;
      for (const c of e.cross) {
        if (c.arrive == null) continue;
        const arrive = c.arrive, clear = c.clear ?? Infinity;
        mergeWarning(c.site.state, crossingWarning(time, arrive, clear, c.site.protection, this._w));
      }
    }
    // A train about to come in from the end of the drawn track warns the crossings before it appears.
    for (const id of Object.keys(this.lineCrossings)) {
      if (this.player?.line === id) continue;
      const next = this.schedule.upcoming(id, time, WARN_LEAD + 10);
      if (!next) continue;
      next.cross ??= this.crossTimes(next);
      for (const c of next.cross) {
        if (c.arrive != null) mergeWarning(c.site.state, crossingWarning(time, c.arrive, c.clear ?? Infinity, c.site.protection, this._w));
      }
    }
    const pl = this.player;
    if (pl) {
      const L = pl.path.length, len = pl.consist.length;
      for (const c of this.lineCrossings[pl.line]) {
        const pc = pl.dir > 0 ? c.s : L - c.s, site = c.site;
        let w;
        if (pc <= pl.p + 2 && pc >= pl.p - len - 2) {
          site.lastOccupied = time;
          w = crossingWarning(time, time - WARN_LEAD - 20, Infinity, site.protection, this._w);
        } else {
          const ahead = (pc - pl.p) * pl.reverser;
          const toward = pl.reverser > 0 ? pc > pl.p : pc < pl.p - len;
          const dist = pl.reverser > 0 ? pc - pl.p : pl.p - len - pc;
          if (toward && dist < 600 && (dist / Math.max(0.3, pl.v) < WARN_LEAD + 2 || dist < 40) && ahead !== 0) {
            w = crossingWarning(time, time + dist / Math.max(0.5, pl.v), Infinity, site.protection, this._w);
          } else if (time - site.lastOccupied < 20) {
            w = crossingWarning(time, site.lastOccupied - WARN_LEAD - 20, site.lastOccupied, site.protection, this._w);
          }
        }
        if (w) mergeWarning(site.state, w);
      }
    }
  }

  // ---------- driving the locomotive ----------

  /** Read the driving controls while in the cab; everything else of the intent passes through. */
  intercept(dt, intent) {
    if (!this.cab) return intent;
    const pl = this.player, out = Object.assign(this._intent, intent);
    if (intent.forward > 0.3) pl.handle = Math.min(1, pl.handle + dt * 0.55);
    else if (intent.forward < -0.3) {
      if (pl.handle <= -0.999 && pl.v < 0.05 && !pl.flipped) {
        pl.reverser = -pl.reverser;
        pl.flipped = true;
        this.r.hud?.showNotice(pl.reverser > 0 ? 'Reverser forward' : 'Reverser reverse', 1.6);
      }
      pl.handle = Math.max(-1, pl.handle - dt * 0.7);
    } else pl.flipped = false;
    pl.emergency = !!intent.jumpHeld && pl.v > 0.05 ? true : pl.emergency && pl.v > 0.05;
    if (intent.horn) pl.hornUntil = Math.max(pl.hornUntil ?? 0, (this.clock ?? 0)) + 1.4;
    if (intent.camera) {
      this.cabView = !this.cabView;
      this.r.hud?.showNotice(this.cabView ? "Engineer's view" : 'Train camera', 1.3);
    }
    if (this.cabView) {
      this.cabYaw = Math.max(-1.7, Math.min(1.7, (this.cabYaw ?? 0) + (intent.lookX || 0)));
      this.cabPitch = Math.max(-0.55, Math.min(0.45, (this.cabPitch ?? -0.04) - (intent.lookY || 0)));
    }
    if (intent.interact) this.leaveCab();
    out.forward = 0; out.strafe = 0; out.jump = false; out.jumpHeld = false; out.run = false;
    out.interact = false; out.camera = false; out.horn = false;
    return out;
  }

  drive(pl, dt, time) {
    const notch = pl.handle > 0 ? Math.round(pl.handle * NOTCHES) / NOTCHES : 0;
    const brake = pl.emergency ? 1.0 : pl.handle < 0 ? -pl.handle : 0;
    let a = notch * Math.max(0, tractive(pl.consist, pl.v) + resistance(pl.v)) - resistance(pl.v) * (pl.v > 0.01 ? 1 : 0)
      - brake * (pl.emergency ? 0.55 : 0.32);
    // Gravity along the grade under the train.
    const b = pl.body;
    if (b.count > 1) a -= 9.81 * Math.sin(b.pitch[0]) * pl.reverser * 0.5;
    let v = pl.v + a * dt;
    if (v < 0) v = 0;
    if (notch === 0 && brake === 0 && v < 0.02) v = 0;
    // End of the track: stop short of it.
    const L = pl.path.length, len = pl.consist.length;
    const frontS = pl.dir > 0 ? pl.p : L - pl.p, rearS = pl.dir > 0 ? pl.p - len : L - pl.p + len;
    const leadS = pl.reverser > 0 ? frontS : rearS;
    const room = pl.dir * pl.reverser > 0 ? L - 4 - leadS : leadS - 4;
    if (room < 0.5 && v > 0) {
      if (v > 2) this.r.hud?.showNotice('End of track', 2);
      v = 0;
      pl.handle = Math.min(pl.handle, 0);
    } else if (room < 40) v = Math.min(v, Math.sqrt(2 * 0.5 * Math.max(0, room)));
    pl.accel = (v - pl.v) / dt;
    pl.v = v;
    pl.p += v * dt * pl.reverser;
    pl.throttle = notch;
    stepSlack(pl.slack, v * pl.reverser, pl.accel * pl.reverser, dt);
    b.remember();
    b.update(pl.path, pl.dir, pl.p, pl.slack, v, pl.accel);
    pl.horn = (pl.hornUntil ?? 0) > time;
    pl.flash = pl.horn || (pl.flashUntil ?? 0) > time;
    if (pl.horn) pl.flashUntil = time + 8;
    pl.bell = v > 0.05 && v < 4 && notch > 0;
    this.updateHud(pl, notch, brake);
  }

  enterCab(e) {
    const r = this.r;
    if (this.cab || !e || e.consist.cars[0].type !== 'loco') return;
    let pl = e;
    if (e !== this.player) {
      // The scheduled train becomes this player's: it carries on from where it is, as it is.
      this.trains.delete(e.key);
      pl = this.enter(`player:${e.line}`, e.line, e.consist, e.dir);
      pl.body = e.body;
      pl.slack = e.slack;
      pl.p = e.p;
      pl.v = e.v;
      pl.cross = [];
      pl.reverser = 1;
      pl.handle = e.v > 0.5 ? 0.25 : -0.4;
      pl.scheduled = e.trip?.id ?? null;
      this.player = pl;
      this.crime('trainHijack', e.body.x[0], e.body.z[0], 1, { civilians: 1 }); // the crew put off the engine call it in
    }
    this.cab = { entry: pl };
    this.cabView = true;
    pl.abandoned = 0;
    r.hud?.showNotice('W/S throttle and brake · Space emergency · B horn · V view · E leave the cab', 4);
    this.seatDriver();
  }

  leaveCab() {
    const pl = this.cab?.entry;
    this.cab = null;
    this.cabView = true;
    if (this.r.cam) this.r.cam.fresh = true;
    if (this.hud) this.hud.hidden = true;
    if (!pl) return;
    pl.handle = -1; // set the brakes
    // Out of the cab door onto the walkway.
    const a = this.r.avatar, b = pl.body;
    const side = -1;
    this.toWorld(b, 0, side * (CAR.loco.width / 2 - 0.25), 4.7, this._c);
    a.x = this._c.x; a.z = this._c.z; a.y = b.y[0] + 1.645;
    a.vx = a.vz = a.vy = 0;
    a.onGround = true;
    this.r.syncFromAvatar?.();
  }

  /** Keep the engineer at the controls (beside the seat, so the camera sits in the seat). */
  seatDriver() {
    const pl = this.cab.entry, b = pl.body, a = this.r.avatar;
    if (!a || !b.count) return;
    this.toWorld(b, 0, -CAB.x, CAB.a - 0.2, this._c);
    a.x = this._c.x; a.z = this._c.z; a.y = b.y[0] + CAB.y;
    a.vx = a.vz = a.vy = 0;
    a.onGround = true;
    a.heading = b.heading[0];
    this.r.syncFromAvatar?.();
  }

  /** A player train left alone: it waits, then the timetable takes the line back once nobody is near. */
  retirePlayerTrain(dt) {
    const pl = this.player;
    if (!pl || this.cab) return;
    pl.abandoned = (pl.abandoned ?? 0) + dt;
    const p = this.r.player;
    let near = Infinity;
    for (let i = 0; i < pl.body.count; i += 4) near = Math.min(near, hypot(pl.body.x[i] - p.x, pl.body.z[i] - p.z));
    if ((pl.abandoned > 240 && near > 400) || near > 1200) {
      this.trains.delete(pl.key);
      this.player = null;
    }
  }

  /** Car-frame point (across, along from the centre) of car i to world x, z. */
  toWorld(b, i, across, along, out) {
    const h = b.heading[i], fx = Math.sin(h), fz = -Math.cos(h);
    const car = b.consist.cars[i];
    const a = car.type === 'loco' && car.reverse ? -along : along, x = car.type === 'loco' && car.reverse ? -across : across;
    out.x = b.x[i] + fx * a - fz * x;
    out.z = b.z[i] + fz * a + fx * x;
    return out;
  }

  // ---------- people on the cars ----------

  /** The car under a point, with the deck height there (world y), or null. */
  deckAt(x, z, y, pad = 0) {
    for (const e of this.list) {
      const box = e.bbox;
      if (x < box[0] - 30 || x > box[1] + 30 || z < box[2] - 30 || z > box[3] + 30) continue;
      const c = this._c;
      const i = e.body.carAt(x, z, pad, c);
      if (i < 0 || !e.solids[i]?.live) continue;
      let top = deckHeight(e.consist.cars[i], c.across, c.along);
      if (this.cab?.entry === e && i === 0) {
        // Inside the cab while driving: the cab floor.
        const car = e.consist.cars[0], al = car.reverse ? -c.along : c.along;
        if (al > 5.2 && al < 8.5 && Math.abs(c.across) < 1.45) top = CAB.y;
      }
      if (top === -Infinity) return null;
      return { e, i, top: e.body.y[i] + top, along: c.along, across: c.across };
    }
    return null;
  }

  floorAt(ground, x, z, y) {
    if (!this.list.length) return ground;
    const d = this.deckAt(x, z, y);
    if (!d || !(Number.isFinite(y)) || d.top > y + AVATAR.step + 0.05) return ground;
    return Math.max(ground, d.top);
  }

  blockedAt(x, z, radius, y) {
    if (!this.list.length || !Number.isFinite(y)) return false;
    const d = this.deckAt(x, z, y, radius * 0.7);
    return !!d && y < d.top - AVATAR.step - 0.05 && y > d.e.body.y[d.i] - 1.5;
  }

  /** Before the trains move: which car the avatar stands on, in that car's frame. */
  noteRider(a) {
    const rd = this.rider;
    rd.entry = null;
    if (!a || this.cab || a.knocked || a.swimming || !this.list.length || this.r.player?.mode !== 'foot') return;
    const d = this.deckAt(a.x, a.z, a.y);
    // Standing on it, or in the air just above it (a jump on a moving train keeps up with it).
    if (!d || a.y < d.top - 0.12 || a.y > d.top + (a.onGround ? 0.12 : 2.5)) return;
    rd.entry = d.e; rd.index = d.i; rd.along = d.along; rd.across = d.across; rd.dy = a.y - d.e.body.y[d.i];
    rd.heading = wrap(a.heading - d.e.body.heading[d.i]);
  }

  /** After they move: carry the rider with the car. */
  carryRider(a) {
    const rd = this.rider;
    if (!rd.entry || !this.trains.has(rd.entry.key)) return;
    const b = rd.entry.body, i = rd.index, h = b.heading[i], fx = Math.sin(h), fz = -Math.cos(h);
    a.x = b.x[i] + fx * rd.along - fz * rd.across;
    a.z = b.z[i] + fz * rd.along + fx * rd.across;
    a.y = b.y[i] + rd.dy;
    a.heading = wrap(h + rd.heading);
    this.r.syncFromAvatar?.();
  }

  // ---------- collisions ----------

  collide(dt) {
    const r = this.r;
    const host = r.systems?.authority !== 'client';
    for (const [k, t] of this.hitAt) if (t < r.time - 5) this.hitAt.delete(k);
    for (const e of this.list) {
      const speed = Math.abs(e.body.speed);
      const box = e.bbox;
      const inBox = (x, z, m = 6) => x > box[0] - 30 - m && x < box[1] + 30 + m && z > box[2] - 30 - m && z < box[3] + 30 + m;
      // Cars: the player's, parked and wrecked ones, police; on the host also traffic, taken over when struck.
      for (const v of r.vehicles?.values() ?? []) if (inBox(v.x, v.z)) this.vehicleContact(e, v, false);
      for (const u of r.systems?.police?.units ?? []) if (u.vehicle && inBox(u.vehicle.x, u.vehicle.z)) this.vehicleContact(e, u.vehicle, false);
      if (host && speed > 0.3) {
        for (const c of r.systems?.traffic?.cars ?? []) {
          if (!inBox(c.x, c.z) || !this.touching(e, c.x, c.z, c.heading, c.length, c.width, c.y)) continue;
          const v = r.takeTraffic?.(c.id);
          if (v) this.vehicleContact(e, v, true);
        }
      }
      if (speed < 0.8) continue;
      // The avatar on foot, in the way.
      const a = r.avatar, p = r.player;
      if (a && (p.mode === 'foot' || p.mode === 'swim') && !this.cab && inBox(a.x, a.z) && !(this.hitAt.get('me') > r.time - HIT_COOLDOWN)) {
        const d = this.deckAt(a.x, a.z, a.y, AVATAR.radius);
        if (d && d.e === e && a.y < d.top - 0.6) {
          this.hitAt.set('me', r.time);
          const o = e.solids[d.i];
          struckByVehicle(a, { x: o.x, z: o.z, heading: o.heading, speed: o.speed }, speed);
          if (canDamage(r.world, p)) {
            r.damage?.(Math.min(200, vehicleHitDamage(speed) * 1.6 + 15), 'vehicle', [o.x, (o.y ?? 0) + 1, o.z]);
            r.hud?.toast?.('Hit by a train', 'bad');
          }
        }
      }
      // People on the street (the host owns them).
      if (host) {
        for (const q of r.systems?.peds?.peds ?? []) {
          if (q.state === 'down' || q.state === 'gone' || !inBox(q.x, q.z)) continue;
          const key = `ped:${q.id}`;
          if (this.hitAt.get(key) > r.time - HIT_COOLDOWN) continue;
          const i = e.body.carAt(q.x, q.z, 0.35, this._c);
          if (i < 0 || !e.solids[i].live) continue;
          this.hitAt.set(key, r.time);
          const o = e.solids[i];
          r.systems.peds.hit(q.id, { from: [o.x, o.z], force: speed / 12,
            vehicle: { mass: TRAIN_MASS, height: 4.6, length: o.length, width: o.width, speed, x: o.x, z: o.z, heading: o.heading } });
          if (e === this.player) this.crime(speed >= 12 ? 'kill' : 'hitPed', q.x, q.z);
        }
      }
      // Anything standing on the track in front of the lead car.
      this.clearTrack(e, speed);
    }
  }

  touching(e, x, z, heading, length, width, y) {
    const near = e.body.near(x, z, 6);
    if (!near) return false;
    for (let i = near[0]; i < near[1]; i++) {
      const o = e.solids[i];
      if (!o.live || (Number.isFinite(y) && Math.abs(y - o.y) > 3)) continue;
      if (boxOverlap(o.x, o.z, o.heading, o.length, o.width, x, z, heading, length, width, this._o)) return true;
    }
    return false;
  }

  /** A train car pushing into a free vehicle: the car physics impact, then crushed and thrown if hard enough. */
  vehicleContact(e, v, fromTraffic) {
    const r = this.r, spec = VEHICLES[v.kind];
    if (!spec || v.kind === 'heli' && !v.landed) return;
    const near = e.body.near(v.x, v.z, 6);
    if (!near) return;
    for (let i = near[0]; i < near[1]; i++) {
      const o = e.solids[i];
      if (!o.live || (Number.isFinite(v.y) && Math.abs(v.y - o.y) > 3)) continue;
      const hit = boxOverlap(o.x, o.z, o.heading, o.length, o.width, v.x, v.z, v.heading, spec.length, spec.width, this._o);
      if (!hit) continue;
      // Contact on the vehicle's face toward the train; the normal points into the vehicle.
      const nx = hit.nx, nz = hit.nz;
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      const reach = Math.abs(fx * nx + fz * nz) * spec.length / 2 + Math.abs(-fz * nx + fx * nz) * spec.width / 2;
      const c = { nx, nz, x: v.x - nx * reach, z: v.z - nz * reach, material: 'vehicle', other: o };
      const res = resolveImpact(v, spec, c, { length: o.length, width: o.width, mass: TRAIN_MASS }, 0);
      // Out of the train's way.
      v.x += nx * (hit.depth + 0.04);
      v.z += nz * (hit.depth + 0.04);
      v.moved = true;
      if (!res || res.speed < 1.2) continue;
      const strength = Math.min(1, res.speed / 14);
      if (res.speed > 8) {
        // Crushed: the struck side caves in and the car is finished; it spins away along the train.
        const zones = v.damageZone ??= { front: 0, rear: 0, left: 0, right: 0 };
        const along = (c.x - v.x) * fx + (c.z - v.z) * fz, across = (c.x - v.x) * -fz + (c.z - v.z) * fx;
        const sideOn = Math.abs(across) / spec.width > Math.abs(along) / spec.length;
        const key = sideOn ? (across >= 0 ? 'right' : 'left') : (along >= 0 ? 'front' : 'rear');
        zones[key] = 1;
        for (const k of Object.keys(zones)) zones[k] = Math.max(zones[k], 0.35);
        v.health = 0;
        v.wrecked = true;
        v.crashYaw = Math.max(-4.2, Math.min(4.2, (v.crashYaw || 0) + (across >= 0 ? 1 : -1) * Math.min(3.5, res.speed * 0.22)));
        const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
        m.rollRate = (across >= 0 ? -1 : 1) * 2.4;
        m.pitchRate = 1.6;
        // Thrown clear to the side of the track it was sitting toward, rather than pushed down the line.
        if (!(v.trainThrownAt > r.time - 1)) {
          v.trainThrownAt = r.time;
          const tx = Math.cos(o.heading), tz = Math.sin(o.heading);
          let side = Math.sign((v.x - o.x) * tx + (v.z - o.z) * tz);
          if (!side) side = (String(v.id).length & 1) ? 1 : -1;
          const push = Math.min(10, 0.5 * Math.abs(o.speed)) * side, dvx = tx * push, dvz = tz * push;
          v.speed += dvx * fx + dvz * fz;
          v.lat = (v.lat || 0) + dvx * -fz + dvz * fx;
        }
      }
      const ev = { ...res, along: 0, across: 0, kind: 'vehicle', id: o.id, absorbed: res.absorbed };
      if (r.time >= (this.crashAt ?? -1) + 0.2) {
        this.crashAt = r.time;
        r.sfx?.('impact', Math.max(0.6, strength), ev);
        r.crashEffects?.hit?.(v, ev, r.time, r.systems?.weather?.wetness ?? 0);
      }
      if (v === r.myVehicle?.()) {
        r.crashKick = { strength: 1, side: nx * Math.cos(r.cam?.yaw ?? 0) + nz * Math.sin(r.cam?.yaw ?? 0) };
        r.impactAt = r.time;
        if (canDamage(r.world, r.player)) r.damage?.(Math.min(200, vehicleHitDamage(res.speed) * 0.75), 'crash');
        r.hud?.toast?.('Hit by a train', 'bad');
      }
      if (e === this.player && (fromTraffic || v.driver == null)) this.crime('hitCar', v.x, v.z);
      else if (e !== this.player && v === r.myVehicle?.() && !(this.hitAt.get('blocked') > r.time - 20)) {
        this.hitAt.set('blocked', r.time);
        this.crime('reckless', v.x, v.z, 2, { civilians: 1 }); // the engineer reports a car fouling the line
      }
      r.emit?.('hit', { by: 'train', target: 'vehicle', id: v.id, speed: res.speed, kind: 'vehicle', damage: 0, weapon: 'train',
        point: [c.x, (v.y ?? 0) + 1, c.z], from: [o.x, (o.y ?? 0) + 1, o.z] });
      return;
    }
  }

  /** Signs, posts and poles fouling the track go down in front of the train (destruction API). */
  clearTrack(e, speed) {
    if (speed < 2) return;
    const b = e.body, o = e.solids[0];
    if (!o?.live) return;
    const h = b.heading[0], fx = Math.sin(h) * (e.reverser ?? 1), fz = -Math.cos(h) * (e.reverser ?? 1);
    const end = e.reverser === -1 ? b.count - 1 : 0;
    const len = e.consist.cars[end].length;
    const x = b.x[end] + fx * (len / 2 + 1), z = b.z[end] + fz * (len / 2 + 1);
    for (const f of fixturesNear(x, z, 3)) {
      const across = Math.abs((f.x - x) * -fz + (f.z - z) * fx);
      if (across > 1.9 + (f.r ?? 0.1)) continue;
      const key = `fx:${f.id}`;
      if (this.hitAt.has(key)) continue;
      this.hitAt.set(key, this.r.time);
      impactAt([f.x, b.y[end] + 1, f.z], 0.5 * 4e4 * speed * speed, { kind: 'train', normal: [-fx, -fz], dir: [fx, fz], radius: 1.5 });
    }
  }

  // ---------- roam hooks ----------

  /** Traffic waits at crossings in use and for train cars across the road; people keep off the track. */
  appendContext(obstacles, movers) {
    for (const site of this.sites) {
      if (!site.state.hold) continue;
      for (const s of site.stops) obstacles.push({ x: s.x, z: s.z, r: 0.9 });
    }
    for (const e of this.list) {
      const box = e.bbox;
      for (const site of this.sites) {
        if (site.line !== e.line) continue;
        const c = site.crossing;
        if (c.x < box[0] - 80 || c.x > box[1] + 80 || c.z < box[2] - 80 || c.z > box[3] + 80) continue; // miles away, mostly
        const near = e.body.near(c.x, c.z, 25);
        if (!near) continue;
        for (let i = near[0]; i < near[1]; i++) {
          const o = e.solids[i];
          if (!o.live) continue;
          obstacles.push({ x: o.x, z: o.z, y: o.y, r: o.length / 2, heading: o.heading, width: o.width + 0.6 });
          movers.push({ x: o.x, y: o.y, z: o.z, heading: o.heading, speed: o.speed, r: o.length / 2, width: o.width });
        }
      }
    }
  }

  /** Train cars as solids for car physics near vehicle v. */
  appendOthers(v, out) {
    for (const e of this.list) {
      const box = e.bbox;
      if (v.x < box[0] - 50 || v.x > box[1] + 50 || v.z < box[2] - 50 || v.z > box[3] + 50) continue;
      const near = e.body.near(v.x, v.z, 30);
      if (!near) continue;
      for (let i = near[0]; i < near[1]; i++) if (e.solids[i].live) out.push(e.solids[i]);
    }
    return out;
  }

  candidates() {
    const out = this._candidates;
    out.length = 0;
    const p = this.r.player, a = this.r.avatar;
    if (this.cab || p.mode !== 'foot' || !a) return out;
    const on = this.deckAt(a.x, a.z, a.y);
    const riding = on && Math.abs(a.y - on.top) < 0.15;
    for (const e of this.list) {
      const near = e.body.near(p.x, p.z, 4);
      if (!near) continue;
      for (let i = near[0]; i < near[1]; i++) {
        const o = e.solids[i], car = e.consist.cars[i];
        if (!o.live) continue;
        const h = o.heading, fx = Math.sin(h), fz = -Math.cos(h);
        const dx = p.x - o.x, dz = p.z - o.z;
        const along = dx * fx + dz * fz, across = dx * -fz + dz * fx;
        const halfW = CAR[car.type].width / 2;
        if (Math.abs(along) > car.length / 2 + 0.5 || Math.abs(across) > halfW + 2.6) continue;
        // The driver's controls: the lead engine's cab, from the walkway or the ground beside it.
        if (i === 0 && car.type === 'loco') {
          const cabA = car.reverse ? -along : along;
          if (cabA > 3.6 && cabA < 9.5) {
            out.push({ kind: 'train', id: `cab:${e.key}`, action: 'cab', entry: e, index: i, x: p.x, z: p.z, reach: 3,
              label: e === this.player ? 'Drive the train' : 'Take the controls' });
          }
        }
        if (riding && on.e === e && on.i === i) {
          out.push({ kind: 'train', id: `down:${e.key}:${i}`, action: 'down', entry: e, index: i, side: across >= 0 ? 1 : -1, x: p.x, z: p.z, reach: 3, label: 'Climb down' });
        } else if (!riding && Math.abs(across) > halfW - 0.2 && Math.abs(e.body.speed) < 9) {
          const spot = climbSpot(car, along);
          out.push({ kind: 'train', id: `climb:${e.key}:${i}`, action: 'climb', entry: e, index: i, along, x: o.x + fx * along - fz * Math.sign(across) * halfW,
            z: o.z + fz * along + fx * Math.sign(across) * halfW, reach: 2.4, label: spot.label });
        }
      }
    }
    return out;
  }

  interact(c) {
    const e = c?.entry, r = this.r, a = r.avatar;
    if (!e || !this.trains.has(e.key) || !a) return;
    const b = e.body, i = c.index, car = e.consist.cars[i];
    if (c.action === 'cab') return this.enterCab(e);
    if (c.action === 'climb') {
      const spot = climbSpot(car, c.along ?? 0);
      this.toWorld(b, i, spot.across, spot.along, this._c);
      const top = deckHeight(car, car.type === 'loco' && car.reverse ? -spot.across : spot.across, car.type === 'loco' && car.reverse ? -spot.along : spot.along);
      if (top === -Infinity) return;
      a.x = this._c.x; a.z = this._c.z; a.y = b.y[i] + top;
      // Riding a freight is trespassing on railroad property: whoever sees it may call it in.
      if (e !== this.player && !e.rideReported) { e.rideReported = true; this.crime('trainHijack', a.x, a.z, 0.25); }
    } else if (c.action === 'down') {
      const h = b.heading[i], fx = Math.sin(h), fz = -Math.cos(h), side = c.side ?? 1, w = CAR[car.type].width / 2 + 0.9;
      const dx = a.x - b.x[i], dz = a.z - b.z[i], along = dx * fx + dz * fz;
      a.x = b.x[i] + fx * along - fz * side * w;
      a.z = b.z[i] + fz * along + fx * side * w;
      a.y = this.baseEnv.floorAt(a.x, a.z, b.y[i] + 1);
    } else return;
    a.vx = a.vz = a.vy = 0;
    a.onGround = true;
    a.air = 0;
    r.syncFromAvatar?.();
  }

  /** Report a crime to the police (police-chase.js), or through the older heat route. */
  crime(kind, x, z, severity = 1, witnesses = null) {
    const r = this.r;
    try {
      if (r.chase?.reportCrime) return r.chase.reportCrime(kind, x, z, severity, witnesses);
      return r.reportHeat?.(kind === 'trainHijack' ? 'theft' : kind, [x, z]);
    } catch (err) { console.warn('Train crime report failed:', err); }
  }

  // ---------- drawing and sound ----------

  /** After the game camera is placed: the cab camera, then the trains, crossings and sounds for this frame. */
  camera(dt) {
    const r = this.r, cam = r.camera;
    if (!cam) return;
    if (this.cab) this.placeCabCamera(dt);
    const night = r.visibleWeather?.night ?? r.systems?.weather?.night ?? 0;
    const time = this.clock ?? 0;
    try { this.trackView?.update(cam); } catch (err) { console.error('Train track details are off:', err); this.trackView?.dispose(); this.trackView = null; }
    this.view.begin(cam);
    this.crossView.update(this._states ??= this.sites.map((s) => s.state), time, night, cam, this._glow ??= (x, y, z, size, cr, cg, cb, k) => this.view.glow(x, y, z, size, cr, cg, cb, k));
    for (const e of this.list) {
      e.look ??= { night: 0, flash: false, time: 0, cab: false };
      e.look.night = night; e.look.flash = e.flash; e.look.time = time;
      e.look.cab = !!this.cab && this.cab.entry === e && this.cabView;
      this.view.draw(e.body, e.look);
    }
    this.view.end();
    // Sound: listener at the camera.
    const ear = this._ear;
    ear.x = cam.position.x; ear.y = cam.position.y; ear.z = cam.position.z;
    cam.getWorldDirection(this._dir ??= cam.position.clone());
    ear.yaw = Math.atan2(this._dir.x, -this._dir.z);
    ear.inCab = this.cab && this.cabView ? this.cab.entry.body : null;
    const sounds = this._audio;
    sounds.length = 0;
    const sorted = this._sorted ??= [];
    sorted.length = 0;
    for (const e of this.list) sorted.push(e);
    sorted.sort((u, w) => this.distance(u, ear) - this.distance(w, ear));
    for (const e of sorted) {
      if (sounds.length >= 2) break;
      sounds.push(e.sound ??= { key: e.key, body: e.body, horn: false, bell: false, throttle: 0 });
      e.sound.horn = e.horn; e.sound.bell = e.bell; e.sound.throttle = e.throttle; e.sound.body = e.body;
    }
    const bells = this._bells;
    bells.length = 0;
    for (let k = 0; k < this.sites.length; k++) {
      const site = this.sites[k];
      if (!site.state.bell) continue;
      const devices = this.crossView.sites[k].devices;
      for (const d of devices) if (d.lamps.length) bells.push(d.bellPoint ??= { key: `${site.key}:${d.spot.x.toFixed(1)}`, x: d.spot.x, y: d.y + 4.6, z: d.spot.z });
    }
    try { this.audio.update(Math.min(0.1, dt || 0), ear, sounds, bells); } catch (err) { this.audio = { update() {} }; console.error('Train sound is off:', err); }
  }

  distance(e, ear) {
    const b = e.body;
    let best = Infinity;
    for (let i = 0; i < b.count; i += 3) best = Math.min(best, Math.abs(b.x[i] - ear.x) + Math.abs(b.z[i] - ear.z));
    return best;
  }

  placeCabCamera(dt) {
    const r = this.r, cam = r.camera, e = this.cab.entry, b = e.body;
    if (!b.count) return;
    const car = e.consist.cars[0];
    const h = b.heading[0] + (car.reverse ? Math.PI : 0), pitch = car.reverse ? -b.pitch[0] : b.pitch[0];
    const fx = Math.sin(h), fz = -Math.cos(h);
    if (this.cabView) {
      const ex = b.x[0] + fx * CAB.a + Math.cos(h) * CAB.x, ez = b.z[0] + fz * CAB.a + Math.sin(h) * CAB.x;
      cam.position.set(ex, b.y[0] + CAB.eye, ez);
      const yaw = h + (this.cabYaw ?? 0), pt = pitch + (this.cabPitch ?? -0.04);
      cam.rotation.set(0, 0, 0);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = -yaw;
      cam.rotation.x = pt;
      cam.rotation.z = b.roll[0] * (car.reverse ? -1 : 1) * 0.6;
      if (r.cam) r.cam.hideAvatar = true;
      r.setRoamFov?.(cam.aspect < 1 ? 80 : 66);
    } else {
      // Behind and above the engine, turning with the mouse.
      const yaw = (r.cam?.yaw ?? h);
      const back = 21, up = 6.2;
      const tx = b.x[0], tz = b.z[0], ty = b.y[0] + 3.4;
      cam.position.set(tx - Math.sin(yaw) * back, ty + up, tz + Math.cos(yaw) * back);
      cam.lookAt(tx, ty, tz);
    }
    cam.updateMatrixWorld();
  }

  updateHud(pl, notch, brake) {
    if (!this.cab) return;
    if (!this.hud && typeof document !== 'undefined') {
      const el = document.createElement('div');
      el.className = 'train-cab-hud';
      el.style.cssText = 'position:fixed;right:18px;bottom:96px;padding:9px 13px;border-radius:9px;background:rgba(18,20,22,.72);'
        + 'color:#f2efe6;font:600 13px/1.45 system-ui,sans-serif;letter-spacing:.02em;pointer-events:none;z-index:30;min-width:168px';
      (document.getElementById('roam-hud') ?? document.body).append(el);
      this.hud = el;
    }
    if (!this.hud) return;
    this.hud.hidden = false;
    const mph = Math.round(pl.v / MPH);
    const handle = pl.emergency ? 'EMERGENCY' : notch > 0 ? `Throttle ${Math.round(notch * NOTCHES)}` : brake > 0 ? `Brake ${Math.round(brake * 100)}%` : 'Idle';
    const text = `${mph} mph · ${handle}${pl.reverser < 0 ? ' · reverse' : ''}`;
    if (this.hud.textContent !== text) this.hud.textContent = text;
  }

  dispose() {
    this.view.dispose();
    this.trackView?.dispose();
    this.crossView.dispose();
    this.audio.dispose?.();
    this.hud?.remove();
    this.r.env = this.baseEnv;
  }
}
