// The ambulance service for free roam. A 911 call for an ambulance (the phone's `emergency-call`), or an adult
// lying hurt or dead in the street that a witness phones in (officers nearby radio it at once), sends an
// ambulance from Hedrick Medical Center's emergency bay. It drives the road graph (police RoadGraph in wanted.js)
// on vehicle.js physics with lights and siren; traffic pulls over for it (Traffic.setSirens through roam.js's
// systems context) and it crawls through red lights. At the scene two paramedics in navy (people.js, the NPC
// agent's crowd renderer) bring the jump bag and the cot, assess and treat a living patient, lift them onto the
// cot, wheel it back and load it, then run to the hospital; for someone who has died they confirm it and cover
// the body with a sheet. With no patient they check on the caller (and patch up a hurt player).
//
// Rules are pure in ems-core.js; drawing is ems-view.js, sound ems-audio.js. Hooks on the Roam: events 'tick',
// 'draw-people' and 'emergency-call'; roam.js calls `context(ctx)` while building the systems context (traffic
// obstacles and sirens) and `appendOthers(v, out)` for the player's car; the phone calls `render(dt)`.
// Casualties come from peds.js (state 'down', `_hard` for the dead), roam.pedHealth and the gore agent's
// HitEffects.hurtOf()/woundOf(). Simulated by the host (single player is the host); other clients only send
// an ambulance to check on their own caller.
import { newVehicle, vehicleStep, VEHICLES } from './vehicle.js';
import { pedestrianLook } from './peds.js';
import { MAX_HEALTH } from './combat.js';
import {
  EMS, SCENE, drive, backUp, cumulative, pointAt, offsetPath, kerbOffset, skirtKerb, casualty, callDelay, woundWords,
  newScene, sceneStep, sceneStepName, headingOf,
} from './ems-core.js';
import { EmsView } from './ems-view.js';
import { EmsAudio } from './ems-audio.js';
import { inSight } from './despawn-sight.js';

const KIND = 'pickup'; // a van chassis: the closest physics body to a Type III ambulance
const MEDIC_LOOKS = [[1, 4, 1, 2], [3, 4, 1, 0]];
const MEDIC_TINT = 0x1f2a44;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const P = [0, 0];

/** Arm and torso poses layered on people.js animations (ringPose hooks), made once. */
export const MEDIC_POSES = Object.freeze({
  tend: (p) => { p.torsoRx = -0.5; p.headRx = -0.35; p.armR[0] = 0.78; p.armL[0] = 0.72; p.armR[1] = 0.12; p.armL[1] = -0.12; p.elbowR = 0.45; p.elbowL = 0.55; },
  push: (p) => { p.torsoRx = -0.12; p.armR[0] = 0.62; p.armL[0] = 0.62; p.armR[1] = 0.1; p.armL[1] = -0.1; p.elbowR = 0.55; p.elbowL = 0.55; },
  lift: (p) => { p.torsoRx = -0.38; p.armR[0] = 0.5; p.armL[0] = 0.5; p.armR[1] = 0.16; p.armL[1] = -0.16; p.elbowR = 0.3; p.elbowL = 0.3; },
  carry: (p) => { p.armR[0] = 0.05; p.armR[1] = 0.08; p.elbowR = 0.08; },
});

/**
 * Red lights along a route: the lanes of traffic.js that end at a signal, found by where the lane ends
 * and which way it runs. Shared with the cab (phone-taxi.js).
 */
export class StopLines {
  constructor(traffic) {
    this.traffic = traffic;
    this.lines = [];
    for (const l of traffic?.lanes ?? []) {
      if (traffic.signalAt?.(l.id) == null || !l.pts?.length || l.pts.length < 2) continue;
      const a = l.pts.at(-2), b = l.pts.at(-1);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.lines.push({ id: l.id, x: b[0], z: b[1], dx: (b[0] - a[0]) / d, dz: (b[1] - a[1]) / d });
    }
  }

  /**
   * The next red stop line ahead of `v` within `range` m: its distance along the route, or NaN.
   * `committed` (a lane id) is a light the vehicle was already too close to stop for.
   */
  redAhead(v, route, range = 55, state = null) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    let best = NaN, bestD = Infinity, bestId = -1;
    for (const s of this.lines) {
      const dx = s.x - v.x, dz = s.z - v.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < -1 || ahead > range || Math.abs(dx * -fz + dz * fx) > 6) continue;
      if (s.dx * fx + s.dz * fz < 0.8) continue;
      if (ahead >= bestD) continue;
      bestD = ahead; bestId = s.id;
      best = route.progress + Math.max(0, ahead) + 1.2;
    }
    if (bestId < 0) { if (state) state.committed = -1; return NaN; }
    const red = this.traffic.signalAt(bestId) === 'red';
    if (!red) { if (state && state.committed === bestId) state.committed = -1; return NaN; }
    if (state) {
      if (state.committed === bestId) return NaN;
      // Just turned red and too close to stop gently: carry on through.
      const speed = Math.max(0, v.speed || 0);
      if (state.lastId !== bestId || !state.lastRed) {
        if (bestD < (speed * speed) / (2 * 3.2) - 2) { state.committed = bestId; state.lastId = bestId; state.lastRed = true; return NaN; }
      }
      state.lastId = bestId; state.lastRed = true;
    }
    return best;
  }
}

/**
 * A driving route over the police road graph (wanted.js RoadGraph) between road points nearest to A and B:
 * streets only (no footways), outside school and golf zones when there is a way round. A centre-line polyline.
 */
export function roadRoute(g, ax, az, bx, bz) {
  if (!g) return null;
  const from = g.nearest(ax, az, true) ?? g.nearest(ax, az);
  const to = g.nearest(bx, bz, true) ?? g.nearest(bx, bz);
  if (!from || !to) return null;
  let raw = null;
  try {
    raw = g.roadPath([from.x, from.z], [to.x, to.z], from, to, 1e6) ?? g.roadPath([from.x, from.z], [to.x, to.z], from, to);
  } catch { raw = null; }
  return raw && raw.length >= 2 ? { raw, from, to } : null;
}

/** Reusable discs for vehicleStep's bodies. */
class Discs {
  constructor() { this.items = []; this.n = 0; }
  reset() { this.n = 0; }
  take(id, x, z, r) {
    let o = this.items[this.n];
    if (!o) this.items.push((o = { id: 0, x: 0, z: 0, r: 0 }));
    this.n++;
    o.id = id; o.x = x; o.z = z; o.r = r;
    return o;
  }
}

/** A reusable pool of small obstacle records (no allocation per frame). */
export class Pool {
  constructor() { this.items = []; this.n = 0; this.list = []; }
  reset() { this.n = 0; this.list.length = 0; }
  push(x, z, r, heading, speed, halfWidth, person) {
    let o = this.items[this.n];
    if (!o) this.items.push((o = { x: 0, z: 0, r: 0, heading: 0, speed: 0, halfWidth: 1, person: false }));
    this.n++;
    o.x = x; o.z = z; o.r = r; o.heading = heading; o.speed = speed; o.halfWidth = halfWidth; o.person = person;
    this.list.push(o);
    return o;
  }
}

/**
 * Gather what a service vehicle must not hit: obstacles for drive() (cars, people) and vehicleStep's
 * `others` and `bodies`. Shared with the cab.
 */
export function gatherAround(r, v, pool, others, bodies, { skip = null, extra = null } = {}) {
  pool.reset();
  const discs = (pool.discs ??= new Discs());
  discs.reset();
  others.length = 0;
  bodies.length = 0;
  const R = 70;
  const near = (x, z) => Math.abs(x - v.x) < R && Math.abs(z - v.z) < R;
  for (const c of r.systems?.traffic?.cars ?? []) {
    if (!near(c.x, c.z)) continue;
    pool.push(c.x, c.z, (c.length ?? 4.6) / 2, c.heading, c.speed ?? 0, (c.width ?? 1.8) / 2, false);
    if (Math.abs(c.x - v.x) < 25 && Math.abs(c.z - v.z) < 25) others.push(c);
  }
  for (const u of r.systems?.police?.units ?? []) {
    const o = u.vehicle;
    if (!o || !near(o.x, o.z)) continue;
    pool.push(o.x, o.z, 2.45, o.heading, o.speed ?? 0, 0.95, false);
    if (Math.abs(o.x - v.x) < 25 && Math.abs(o.z - v.z) < 25) others.push(o);
  }
  for (const o of r.vehicles?.values?.() ?? []) {
    if (o === v || o === skip || o.kind === 'heli' || !near(o.x, o.z)) continue;
    const s = VEHICLES[o.kind];
    pool.push(o.x, o.z, (s?.length ?? 4.6) / 2, o.heading, o.speed ?? 0, (s?.width ?? 1.8) / 2, false);
    if (Math.abs(o.x - v.x) < 25 && Math.abs(o.z - v.z) < 25) others.push(o);
  }
  for (const o of extra ?? []) {
    if (o === v || !near(o.x, o.z)) continue;
    pool.push(o.x, o.z, EMS.length / 2, o.heading, o.speed ?? 0, EMS.width / 2, false);
    if (Math.abs(o.x - v.x) < 25 && Math.abs(o.z - v.z) < 25) others.push(o);
  }
  for (const q of r.systems?.peds?.peds ?? []) {
    if (q.state === 'gone' || !near(q.x, q.z)) continue;
    pool.push(q.x, q.z, q.state === 'down' ? 0.9 : 0.35, q.heading, 0, 0.35, true);
    if (q.state !== 'down' && Math.abs(q.x - v.x) < 20 && Math.abs(q.z - v.z) < 20) bodies.push(discs.take(q.id, q.x, q.z, 0.35));
  }
  const p = r.player;
  if (p && (p.mode === 'foot' || p.mode === 'down') && near(p.x, p.z)) {
    pool.push(p.x, p.z, 0.4, p.heading ?? 0, 0, 0.4, true);
  }
  for (const b of r.net?.bodies ?? []) if (near(b.x, b.z)) pool.push(b.x, b.z, 0.4, 0, 0, 0.4, true);
  return pool.list;
}

export class EmsSystem {
  constructor(roam) {
    this.r = roam;
    this.units = [];
    this.queue = [];
    this.waiting = new Map(); // ped id -> casualty
    this.handled = new Set(); // ped ids already seen to (covered or taken away)
    this.sheets = new Map(); // ped id -> {id, x, y, z, heading, k, part}
    this.time = 0;
    this.scanIn = 0;
    this.serial = 0;
    this.view = null;
    this.audio = null;
    this.pool = new Pool();
    this.others = [];
    this.bodies = [];
    this.drawList = [];
    this.sheetList = [];
    this._seen = new Set();
    this.stops = null;
    // A fault here must never stop the game loop: report it once and carry on.
    const safe = (fn) => (arg) => { try { fn(arg); } catch (err) { if (!this.faulted) { this.faulted = true; console.warn('Ambulance service:', err); } } };
    roam.on?.('tick', safe((dt) => this.tick(dt)));
    roam.on?.('draw-people', safe((people) => this.drawPeople(people)));
    roam.on?.('emergency-call', safe((call) => this.onCall(call)));
  }

  get host() { return this.r.systems?.authority !== 'client'; }

  rand() { return (this.r.rng ?? Math.random)(); }

  // ---------- calls ----------

  /** The phone's 911 (phone-system.js): an ambulance call. Marks the call handled with the unit and ETA. */
  onCall(call) {
    if (!call || call.service !== 'ambulance' || call.handled) return;
    if (!finite(call.x) || !finite(call.z)) return;
    if (this.host) this.scan(0);
    let best = null, bd = Infinity;
    if (this.host) for (const c of this.waiting.values()) {
      if (c.unit) continue;
      const d = Math.hypot(c.x - call.x, c.z - call.z) + (c.kind === 'dead' ? 25 : 0); // the living first
      if (d < EMS.caller + 25 && d < bd) { bd = d; best = c; }
    }
    const place = call.place || 'at your location';
    const req = best ? { patient: best, from: 'phone' } : { x: call.x, z: call.z, caller: true, from: 'phone' };
    if (best) best.called = true;
    const res = this.request(req);
    call.handled = true;
    if (!res) {
      call.line = 'I have your location but cannot route an ambulance there. Get to Hedrick Medical Center if you can.';
      return;
    }
    if (res.queued) {
      call.line = 'Both of our ambulances are out on calls. You are next in line; one is coming as soon as it clears.';
      call.units = [];
      return;
    }
    const u = res.unit;
    call.units = [u.callsign];
    call.eta = Math.round(u.eta);
    call.line = best ? `${u.callsign} from Hedrick Medical Center is on the way for ${woundWords(best.part, best.kind === 'dead')} ${place}, lights and siren.`
      : `${u.callsign} from Hedrick Medical Center is on the way to you ${place}, lights and siren.`;
  }

  /** Queue or send. Returns {unit} or {queued: true}, or null when no route exists. */
  request(req) {
    if (this.units.length >= EMS.units) {
      // One place in the queue per casualty, and only the most recent few calls wait.
      if (!req?.patient || !this.queue.some((q) => q.patient?.id === req.patient.id)) this.queue.push(req);
      if (this.queue.length > 8) this.queue.shift();
      return { queued: true };
    }
    const unit = this.dispatch(req);
    return unit ? { unit } : null;
  }

  witnesses(q) {
    const r = this.r;
    let witnesses = 0, officers = 0;
    for (const o of r.systems?.peds?.peds ?? []) {
      if (o === q || o.state === 'down' || o.state === 'gone') continue;
      if (Math.abs(o.x - q.x) < EMS.witness && Math.abs(o.z - q.z) < EMS.witness && Math.hypot(o.x - q.x, o.z - q.z) < EMS.witness) witnesses++;
    }
    for (const u of r.systems?.police?.units ?? []) {
      const v = u.vehicle;
      if (v && !v.wrecked && Math.hypot(v.x - q.x, v.z - q.z) < 110) officers++;
    }
    for (const o of r.policeCrews?.list ?? []) if (!o.down && Math.hypot(o.x - q.x, o.z - q.z) < 60) officers++; // officers out of their cars (npc-officers.js)
    return { witnesses, officers };
  }

  /** Look for people down in the street: track, keep the badly hurt down, and phone them in. */
  scan(dt) {
    const r = this.r;
    const peds = r.systems?.peds?.peds ?? [];
    const seen = this._seen;
    seen.clear();
    for (const q of peds) {
      if (q.state !== 'down') continue;
      const hp = r.pedHealth?.get(q.id) ?? 100;
      let kind;
      try { kind = casualty(q, hp, r.hitEffects?.hurtOf?.(q) ?? null); } catch { kind = casualty(q, hp, null); }
      if (!kind) continue;
      seen.add(q.id);
      let c = this.waiting.get(q.id);
      if (!c) {
        if (this.handled.has(q.id)) continue;
        let part = null;
        try { part = r.hitEffects?.woundOf?.(q)?.part ?? null; } catch { part = null; }
        c = { id: q.id, kind, at: this.time, callAt: this.time + callDelay(this.witnesses(q), this.rand()), called: false, unit: null,
          x: q.x, z: q.z, heading: q.heading, part };
        this.waiting.set(q.id, c);
      }
      c.kind = kind; c.x = q.x; c.z = q.z; c.heading = q.heading; c.hp = hp;
      // The badly hurt stay down for the ambulance; the dead stay until they are covered and taken.
      const waitingFor = this.time - c.at < EMS.holdDown || c.unit;
      if (waitingFor && q.downFor > 0.5) q.downFor = Math.max(q.downFor, kind === 'dead' ? 12 : 3);
      if (!c.called && this.time >= c.callAt) { c.called = true; this.request({ patient: c, from: 'witness' }); }
    }
    for (const [id, c] of this.waiting) if (!seen.has(id) && !c.unit) this.waiting.delete(id);
    // People already seen to who have since left the crowd will not come back (ids are never reused).
    if (this.handled.size > 32) {
      const live = new Set(peds.map((q) => q.id));
      for (const id of this.handled) if (!live.has(id)) this.handled.delete(id);
    }
  }

  // ---------- units ----------

  graph() { return this.r.systems?.police?.graph ?? null; }

  /** A route along the roads from (ax, az) to (bx, bz), kept right of the centre line and pulling in to stop. */
  route(ax, az, bx, bz, lane, kerb) {
    const found = roadRoute(this.graph(), ax, az, bx, bz);
    if (!found) return null;
    const path = skirtKerb(offsetPath(found.raw, kerbOffset(lane, kerb, 30)), this.r.parkedFleet?.inLane, EMS.width);
    return { path, cum: cumulative(path), progress: 0, end: [found.to.x, found.to.z] };
  }

  dispatch(req) {
    const r = this.r;
    const tx = req.patient ? req.patient.x : req.x, tz = req.patient ? req.patient.z : req.z;
    const route = this.route(EMS.bay[0], EMS.bay[1], tx, tz, EMS.sirenLane, EMS.kerb);
    if (!route) return null;
    const n = (this.serial++ % 8) + 1;
    pointAt(route.path, route.cum, 0, P);
    const [ax, az] = pointAt(route.path, route.cum, 6, [0, 0]);
    const v = newVehicle(KIND, [P[0], P[1]], headingOf(ax - P[0], az - P[1]), { id: `ems-${n}`, colour: 0xf2f3f0 });
    v.y = r.world?.heightAt?.(P[0], P[1]) ?? 0;
    try { vehicleStep(v, {}, r.world, 1 / 60); } catch { /* settles next step */ }
    const total = route.cum.at(-1);
    const u = {
      id: v.id, n, callsign: `Medic ${n + 1}`, v, route, phase: 'chute', t: 0, siren: false, lights: true, mode: 'wail', horn: false,
      task: req.patient ? (req.patient.kind === 'dead' ? 'cover' : 'treat') : 'check', patient: req.patient ?? null, caller: !!req.caller,
      callerAt: req.patient ? null : [tx, tz], scene: null, input: { throttle: 0, brake: 1, steer: 0, handbrake: true, desired: 0, left: total },
      stuck: 0, backing: 0, tries: 0, still: 0, waitFor: 0, phaseOffset: this.rand(), lightState: { committed: -1, lastId: -1, lastRed: false },
      eta: EMS.chute + total / (EMS.emergency * 0.62) + 4, carried: null, cap: EMS.emergency, draw: null,
    };
    if (req.patient) req.patient.unit = u.id;
    this.units.push(u);
    return u;
  }

  tick(dt) {
    const r = this.r;
    if (r.paused || !(dt > 0) || dt > 0.5) return;
    this.time += dt;
    if (this.host) {
      this.scanIn -= dt;
      if (this.scanIn <= 0) { this.scanIn = 0.5; this.scan(0.5); }
      if (this.queue.length && this.units.length < EMS.units) {
        const req = this.queue.shift();
        if (!req.patient || this.waiting.has(req.patient.id) || req.caller) this.dispatch(req);
      }
    }
    for (const u of this.units) this.stepUnit(u, dt);
    for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i].gone) this.units.splice(i, 1);
    // Sheets stay on the dead until the body is taken away.
    if (this.sheets.size) {
      for (const [id, s] of this.sheets) {
        const q = this.ped(id);
        if (!q || q.state !== 'down') this.sheets.delete(id);
        else { s.x = q.x; s.z = q.z; s.heading = q.heading; if (q.downFor > 0.5) q.downFor = Math.max(q.downFor, 2); s.age = (s.age ?? 0) + dt; if (s.age > 240) this.sheets.delete(id); }
      }
    }
  }

  ped(id) {
    for (const q of this.r.systems?.peds?.peds ?? []) if (q.id === id) return q;
    return null;
  }

  stepUnit(u, dt) {
    const r = this.r;
    const v = u.v;
    u.t += dt;
    u.horn = false;
    if (u.phase === 'chute') {
      this.hold(u, dt);
      if (u.t >= EMS.chute) { u.phase = 'enroute'; u.t = 0; u.siren = true; }
      return;
    }
    if (u.phase === 'scene') {
      this.hold(u, dt);
      this.stepScene(u, dt);
      return;
    }
    // Driving: to the scene, to the hospital, or back to base.
    const cap = u.phase === 'enroute' || (u.phase === 'transport' && u.siren) ? EMS.emergency : EMS.routine;
    const obstacles = gatherAround(r, v, this.pool, this.others, this.bodies, { extra: this.vehiclesExcept(u) });
    const red = this.stopLines()?.redAhead(v, u.route, 55, u.lightState) ?? NaN;
    const o = this._opts ??= { cap: 0, stopAt: NaN, crawl: NaN, obstacles: null, halfLength: EMS.length / 2, halfWidth: EMS.width / 2 };
    o.cap = cap; o.obstacles = obstacles; o.stopAt = red; o.crawl = u.siren ? EMS.junction : NaN;
    const input = drive(u.route, v, o, u.input);
    // Yelp and the horn through red lights and over the last stretch, the wail on the open road.
    if (u.siren) {
      const nearEnd = input.left < 120;
      u.mode = finite(red) || nearEnd ? 'yelp' : 'wail';
      u.horn = finite(red) && red - u.route.progress < 30 && red - u.route.progress > 4;
    }
    // A jam: back up a little and try again; out of sight, skip past it. Someone in the way gets the horn.
    const speed = Math.abs(v.speed || 0);
    if (input.blocked && speed < 0.4) u.waitFor += dt; else u.waitFor = 0;
    if (input.blocked === 'person' && u.waitFor > 2.5) u.horn = u.waitFor % 3 < 0.5;
    if (input.blocked === 'car' && u.waitFor > (u.siren ? 4 : 9)) { u.waitFor = 0; u.stuck = EMS.stuck + 1; }
    if (u.backing > 0) {
      u.backing -= dt;
      backUp(input.steer, this._back ??= { throttle: 0, brake: 0, steer: 0, handbrake: false });
      this.physics(v, this._back, dt, true);
    } else {
      if (speed < 0.4 && input.desired > 2) u.stuck += dt; else if (u.stuck <= EMS.stuck) u.stuck = Math.max(0, u.stuck - dt * 2);
      if (u.stuck > EMS.stuck) {
        u.stuck = 0;
        u.tries++;
        const cam = r.camera?.position;
        const far = !cam || Math.hypot(cam.x - v.x, cam.z - v.z) > 90;
        if (u.tries > 2 && far) this.hop(u, 14);
        else u.backing = 1.6;
      }
      this.physics(v, input, dt, true);
    }
    // Arrived?
    const left = u.route.cum.at(-1) - u.route.progress;
    if (speed < 0.5) u.still += dt; else u.still = 0;
    const arrived = (left < 2.5 && speed < 0.6) || (left < 26 && u.still > 2.5 && input.desired < 1);
    if (u.phase === 'enroute' && arrived) this.arrive(u);
    else if ((u.phase === 'transport' || u.phase === 'return') && (arrived || this.outOfMind(u))) {
      if (!this.inView(u)) u.gone = true;
      else if (arrived) { u.siren = false; u.lights = false; } // parked at the bay until the player looks away
    }
  }

  /** Sitting still with the brakes on (it can still be shoved). */
  hold(u, dt) {
    const i = this._park ??= { throttle: 0, brake: 1, steer: 0, handbrake: true };
    this.physics(u.v, i, dt);
  }

  /** vehicleStep with what is around; `gathered` when gatherAround just filled this.others and this.bodies. */
  physics(v, input, dt, gathered = false) {
    const r = this.r;
    const opts = this._step ??= { others: null, bodies: null, wetness: 0 };
    opts.others = gathered ? this.others : this.othersFor(v);
    opts.bodies = gathered ? this.bodies : this.bodiesFor(v);
    opts.wetness = r.systems?.weather?.wetness ?? 0;
    try {
      vehicleStep(v, input, r.world, dt, opts);
    } catch (err) {
      if (!this.warned) { this.warned = true; console.warn('Ambulance physics:', err); }
    }
  }

  othersFor(v) {
    const r = this.r, out = this.others;
    out.length = 0;
    const near = (o) => Math.abs(o.x - v.x) < 25 && Math.abs(o.z - v.z) < 25;
    for (const c of r.systems?.traffic?.cars ?? []) if (near(c)) out.push(c);
    for (const u of r.systems?.police?.units ?? []) if (u.vehicle && near(u.vehicle)) out.push(u.vehicle);
    for (const o of r.vehicles?.values?.() ?? []) if (o !== v && o.kind !== 'heli' && near(o)) out.push(o);
    for (const u of this.units) if (u.v !== v && near(u.v)) out.push(u.v);
    return out;
  }

  bodiesFor(v) {
    const r = this.r, out = this.bodies;
    const discs = (this.pool.discs ??= new Discs());
    discs.reset();
    out.length = 0;
    for (const q of r.systems?.peds?.peds ?? []) {
      if (q.state === 'down' || q.state === 'gone') continue;
      if (Math.abs(q.x - v.x) < 15 && Math.abs(q.z - v.z) < 15) out.push(discs.take(q.id, q.x, q.z, 0.35));
    }
    return out;
  }

  vehiclesExcept(u) {
    const out = this._extra ??= [];
    out.length = 0;
    for (const w of this.units) if (w !== u) out.push(w.v);
    if (this.r.phone?.cab?.v) out.push(this.r.phone.cab.v);
    return out;
  }

  stopLines() {
    const t = this.r.systems?.traffic;
    if (!t) return null;
    if (!this.stops || this.stops.traffic !== t) this.stops = new StopLines(t);
    return this.stops;
  }

  /** Move a jammed unit on along its route (only when nobody is watching). */
  hop(u, metres) {
    const v = u.v, route = u.route;
    route.progress = Math.min(route.cum.at(-1) - 1, route.progress + metres);
    pointAt(route.path, route.cum, route.progress, P);
    const [ax, az] = pointAt(route.path, route.cum, route.progress + 4, [0, 0]);
    v.x = P[0]; v.z = P[1]; v.heading = headingOf(ax - P[0], az - P[1]);
    v.y = this.r.world?.heightAt?.(v.x, v.z) ?? v.y;
    v.speed = 0; v.lat = 0;
    u.tries = 0;
  }

  /** Whether the player could see this unit: it only goes once out of sight (despawn-sight.js), parked at the bay till then. */
  inView(u) {
    const p = this.r.player;
    if (!p || u.t > 600) return false;
    return inSight([{ x: p.x, z: p.z, heading: p.heading, view: this.r.cam?.yaw }], u.v.x, u.v.z);
  }

  /** A unit leaving with nothing more to do is dropped once well away from the player. */
  outOfMind(u) {
    const p = this.r.player;
    return !p || Math.hypot(p.x - u.v.x, p.z - u.v.z) > EMS.despawn;
  }

  arrive(u) {
    const r = this.r;
    u.phase = 'scene';
    u.t = 0;
    u.siren = false;
    u.mode = 'wail';
    const v = u.v;
    let target;
    if (u.patient) {
      const q = this.ped(u.patient.id);
      if (q && q.state === 'down') {
        target = { x: q.x, z: q.z, heading: q.heading };
        if (q._hard) u.task = 'cover'; // they died while the ambulance was on its way
      }
      else { u.task = 'check'; target = { x: u.patient.x, z: u.patient.z }; }
    } else {
      const p = r.player;
      const near = p && Math.hypot(p.x - v.x, p.z - v.z) < 60 && p.mode !== 'vehicle' && p.mode !== 'interior';
      target = near ? { x: p.x, z: p.z } : { x: u.callerAt[0], z: u.callerAt[1] };
      u.task = 'check';
    }
    u.scene = newScene(u.task, { x: v.x, z: v.z, heading: v.heading, length: EMS.length }, target);
    if (u.task === 'check' && !u.patient && u.caller) r.hud?.showNotice?.(`${u.callsign} is here`, 2.5);
  }

  stepScene(u, dt) {
    const r = this.r;
    const sc = u.scene;
    let target = null;
    if (u.task === 'check') {
      const p = r.player;
      if (u.caller && p && p.mode !== 'vehicle' && p.mode !== 'interior') {
        target = this._tgt ??= { x: 0, z: 0, heading: 0 };
        target.x = p.x; target.z = p.z; target.heading = NaN;
      }
    } else if (u.patient && !sc.cot.loaded) {
      const q = this.ped(u.patient.id);
      if (q && q.state === 'down') { target = this._tgt ??= { x: 0, z: 0, heading: 0 }; target.x = q.x; target.z = q.z; target.heading = q.heading; }
      else if (!sc.cot.loaded && sc.step > 0) {
        // They faded away or were taken before the crew could lift them: pack up and go.
        sc.done = true;
        sc.cot.shown = false;
        sc.bag.shown = false;
        u.carried = null;
      }
    }
    sceneStep(sc, dt, target);
    for (const e of sc.events) this.onSceneEvent(u, e);
    sc.events.length = 0;
    if (sc.done) {
      sc.cot.shown = false;
      sc.bag.shown = false;
      u.scene = sc.task === 'treat' ? sc : null; // keeps the doors drawn shut
      if (u.task === 'treat' && u.carried) {
        // Lights and siren back for the critical (low health, head or chest wounds); otherwise a routine run.
        const hp = u.patient?.hp ?? 50;
        u.siren = hp < 40 || u.carried.part === 'head' || u.carried.part === 'torso';
        u.lights = u.siren;
        u.phase = 'transport';
      } else { u.phase = 'return'; u.lights = false; }
      u.t = 0;
      const v = u.v;
      u.route = this.route(v.x + Math.sin(v.heading) * 8, v.z - Math.cos(v.heading) * 8, EMS.bay[0], EMS.bay[1], u.siren ? EMS.sirenLane : EMS.lane, u.phase === 'transport' ? EMS.kerb : EMS.lane)
        ?? { path: [[v.x, v.z], [v.x + Math.sin(v.heading) * 200, v.z - Math.cos(v.heading) * 200]], cum: [0, 200], progress: 0 };
      if (u.patient) { this.waiting.delete(u.patient.id); this.handled.add(u.patient.id); }
    }
  }

  onSceneEvent(u, e) {
    const r = this.r;
    const q = u.patient ? this.ped(u.patient.id) : null;
    if (e === 'lift' && q) {
      // The patient leaves the street and rides on the cot (drawn below with the same look and clothes).
      u.carried = { id: q.id, look: [...(pedestrianLook(q) ?? [0, 0, 0, 0])], part: u.patient.part };
      q.state = 'gone';
      q.downFor = 0;
      q.speed = 0;
    } else if (e === 'covered' && q) {
      this.sheets.set(q.id, { id: q.id, x: q.x, y: 0, z: q.z, heading: q.heading, k: 0, part: u.patient.part === 'head' ? 'head' : u.patient.part === 'legs' ? 'legs' : 'torso', unit: u });
      this.handled.add(q.id);
      if (q.downFor > 0.5) q.downFor = Math.max(q.downFor, 90);
    } else if (e === 'checked') {
      const p = r.player;
      if (p && Math.hypot(p.x - u.scene.target.x, p.z - u.scene.target.z) < 6 && p.mode !== 'down' && p.health < MAX_HEALTH) {
        p.health = MAX_HEALTH;
        r.hud?.toast?.('The paramedic patched you up', 'good');
      } else if (u.caller) r.hud?.showNotice?.('The paramedics found nobody hurt', 2.6);
    }
  }

  // ---------- hooks for roam.js ----------

  /** Systems context (host): ambulances are obstacles for traffic and pedestrians, and their sirens clear the road. */
  context(ctx) {
    if (!ctx) return;
    // The cab (phone-taxi.js) is a roam vehicle with a driver, which roam leaves out of traffic's obstacles.
    const cab = this.r.phone?.cab?.v;
    if (cab) {
      ctx.obstacles?.push({ x: cab.x, y: cab.y, z: cab.z, r: VEHICLES.car.length / 2, width: VEHICLES.car.width, heading: cab.heading });
      ctx.movers?.push({ x: cab.x, y: cab.y, z: cab.z, heading: cab.heading, speed: cab.speed ?? 0, width: VEHICLES.car.width, r: VEHICLES.car.length / 2 });
    }
    if (!this.units.length) return;
    for (const u of this.units) {
      const v = u.v;
      ctx.obstacles?.push({ x: v.x, y: v.y, z: v.z, r: EMS.length / 2, width: EMS.width, heading: v.heading });
      ctx.movers?.push({ x: v.x, y: v.y, z: v.z, heading: v.heading, speed: v.speed ?? 0, width: EMS.width, r: EMS.length / 2 });
      if (u.siren) (ctx.sirens ??= []).push(v);
    }
  }

  /** The player's car collides with ambulances (roam.js othersNear). */
  appendOthers(v, out) {
    for (const u of this.units) if (u.v !== v && Math.abs(u.v.x - v.x) < 30 && Math.abs(u.v.z - v.z) < 30) out.push(u.v);
  }

  // ---------- drawing ----------

  drawPeople(people) {
    const r = this.r;
    if (!people || r.player?.mode === 'interior') return;
    const h = (x, z) => r.world?.heightAt?.(x, z) ?? 0;
    for (const u of this.units) {
      const sc = u.scene;
      if (!sc) continue;
      for (let k = 0; k < 2; k++) {
        const m = sc.crew[k];
        if (!m.visible) continue;
        const spec = (m.spec ??= { id: `ems:${u.id}:${k}`, look: MEDIC_LOOKS[k], tint: MEDIC_TINT, x: 0, y: 0, z: 0, heading: 0, anim: 'idle', t: 0, ringPose: null });
        spec.x = m.x; spec.z = m.z; spec.y = h(m.x, m.z); spec.heading = m.heading; spec.anim = m.anim;
        spec.t = this.time + k * 0.41 + u.n;
        spec.ringPose = m.pose ? MEDIC_POSES[m.pose] : (k === 0 && sc.bag.shown && sc.bag.held ? MEDIC_POSES.carry : null);
        people.add(spec);
      }
      // The patient on the cot until the doors close on them.
      const c = sc.cot;
      if (u.carried && c.shown && c.loaded && c.inside < 0.75) {
        const ground = c.inside > 0 ? u.v.y + (h(c.x, c.z) - u.v.y) * (1 - c.inside) : h(c.x, c.z);
        const s = (u.patientSpec ??= { id: u.carried.id, civilian: true, staticPose: true, anim: 'down', look: u.carried.look, x: 0, y: 0, z: 0, heading: 0, t: 0 });
        s.x = c.x; s.z = c.z; s.y = ground + c.y + 0.05; s.heading = c.heading + Math.PI;
        people.add(s);
      }
    }
  }

  /** Per frame from the phone's render hook: the vehicles, cots, sheets and sirens. */
  render(dt) {
    const r = this.r;
    if (!r.scene) return;
    if (!this.units.length && !this.sheets.size && !this.view) return;
    if (!this.view) {
      try { this.view = new EmsView(r.scene); this.audio = new EmsAudio(r); } catch (err) { console.error('Ambulance view is off:', err); this.render = () => {}; return; }
    }
    const night = r.visibleWeather?.night ?? 0;
    const list = this.drawList;
    list.length = 0;
    const inside = r.player?.mode === 'interior';
    const groundAt = this._groundAt ??= (x, z) => r.world?.heightAt?.(x, z) ?? 0;
    if (!inside) for (const u of this.units) {
      const d = (u.draw ??= { id: u.id, v: u.v, lights: true, braking: false, scene: null, phase: u.phaseOffset, groundAt });
      d.lights = u.lights;
      d.braking = ((u.input.braking ?? 0) > 0.15 || (u.phase !== 'scene' && u.input.brake > 0)) && Math.abs(u.v.speed || 0) > 0.3;
      d.scene = u.scene;
      list.push(d);
    }
    this.view.update(list, { time: this.time, night });
    const sheets = this.sheetList;
    sheets.length = 0;
    if (!inside) for (const s of this.sheets.values()) {
      const sc = s.unit?.scene;
      s.k = sc && sc.task === 'cover' && !sc.done ? sc.sheet : 1;
      s.y = groundAt(s.x, s.z);
      sheets.push(s);
    }
    this.view.sheetsUpdate(sheets);
    try { this.audio?.update(this.soundUnits(this.units), this.time); } catch { /* sound is optional */ }
  }

  soundUnits(units) {
    const out = this._sound ??= [];
    out.length = 0;
    for (const u of units) {
      const s = (u.sound ??= { id: u.id, v: u.v, siren: false, mode: 'wail', horn: false });
      s.siren = u.siren && !this.r.paused; s.mode = u.mode; s.horn = u.horn && !this.r.paused;
      out.push(s);
    }
    return out;
  }

  /** For tests and the evidence script. */
  stats() {
    return {
      units: this.units.map((u) => ({ id: u.id, callsign: u.callsign, phase: u.phase, task: u.task, step: u.scene ? sceneStepName(u.scene) : null,
        x: Math.round(u.v.x), z: Math.round(u.v.z), speed: +(u.v.speed || 0).toFixed(1), siren: u.siren, left: Math.round(u.route.cum.at(-1) - u.route.progress) })),
      waiting: [...this.waiting.values()].map((c) => ({ id: c.id, kind: c.kind, called: c.called, unit: c.unit, in: Math.max(0, Math.round(c.callAt - this.time)) })),
      sheets: this.sheets.size, queue: this.queue.length,
    };
  }
}

export { EMS, SCENE };
