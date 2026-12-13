// Pursuit driving for police units on the real car model. Pure: no DOM, no three.js, no clock
// (dt is passed in); no randomness.
//
// wanted.js Police drives every unit along the road graph. While a unit can see its suspect these
// tactics take over the close-quarters driving through the same controls a player uses:
//  - intercept: route to where the suspect will be, not where they are (lead by speed and range),
//  - follow: hold a chase gap behind the suspect, matching speed,
//  - PIT: the nearest unit behind lines its front wheel up with the suspect's rear wheel, matches
//    speed, steers into the rear quarter and backs off; vehicle.js turns the contact into a spin,
//  - ram: at four stars and above, drive through the suspect's predicted position,
//  - box in: when the suspect slows to a crawl, units take the slots in front, behind and beside,
//  - block: a unit that can beat the suspect to the junction ahead goes there and parks across it.
// Units hand back to the road graph whenever the line of sight is blocked or the range opens up.

export const PURSUIT = Object.freeze({
  close: 42, // m: tactics drive within this range with a clear line
  gap: 9, // m: follow distance
  lead: 2.2, // s: the longest intercept lead
  wheelbase: 2.85,
  assumedSteer: 0.55, // wheel angle (rad) for steer = 1 (policeVehicleApi scales it to vehicle.js)
  pitMin: 7, // m/s: PIT only between these suspect speeds (about 25 to 120 km/h)
  pitMax: 34,
  pitSide: 0.25, // m: set-up gap between the two cars' flanks
  pitBack: 1.65, // m: set-up position of the unit's front bumper behind the suspect's centre
  pitTurn: 1.1, // s at most of steering into the suspect
  pitPush: 1.0, // s of pushing on after contact
  pitSteer: 1,
  pitOver: 0.5, // m/s faster than the suspect while turning in
  pitSwing: 0.75, // rad: the suspect's heading swung this far ends the push
  pitHold: 1.9, // s: the longest push after contact
  pitRecover: 1.3,
  pitCooldown: 6,
  boxSpeed: 4, // m/s: a suspect slower than this gets boxed in
  boxOffset: 6.4, // m ahead/behind
  boxSide: 3.6,
  blockAhead: [38, 170], // m ahead of the suspect: junctions considered for a block
  blockCone: 0.42, // rad half-angle of the cone ahead
  blockTime: 16, // s a block assignment lasts
  ramStars: 4,
  pitStars: 2,
  blockStars: 2,
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const headingOf = (dx, dz) => Math.atan2(dx, -dz);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** Suspect velocity [vx, vz] from heading and signed speed. */
function velocity(s) {
  const sp = finite(s.speed) ? s.speed : 0;
  const h = finite(s.heading) ? s.heading : 0;
  return [Math.sin(h) * sp, -Math.cos(h) * sp];
}

/** A point in the suspect's frame: `along` metres forward, `side` metres to the right. */
function framePoint(s, along, side) {
  const h = s.heading ?? 0;
  return [s.x + Math.sin(h) * along + Math.cos(h) * side, s.z - Math.cos(h) * along + Math.sin(h) * side];
}

/** Where (x, z) sits in the suspect's frame: {along, side}. */
function inFrame(s, x, z) {
  const h = s.heading ?? 0;
  const dx = x - s.x, dz = z - s.z;
  return { along: dx * Math.sin(h) - dz * Math.cos(h), side: dx * Math.cos(h) + dz * Math.sin(h) };
}

/**
 * Controls that drive vehicle `v` toward (tx, tz) at `speed`: pure-pursuit steering on the
 * policeVehicleApi scale and a proportional throttle/brake.
 */
export function driveToward(v, tx, tz, speed) {
  const dx = tx - v.x, dz = tz - v.z;
  const dist = Math.max(0.5, Math.hypot(dx, dz));
  const alpha = wrap(headingOf(dx, dz) - v.heading);
  const wheel = Math.atan((2 * PURSUIT.wheelbase * Math.sin(alpha)) / dist);
  const steer = clamp(wheel / PURSUIT.assumedSteer, -1, 1);
  // Turning hard: no more than a cornering speed.
  const want = Math.abs(alpha) > 1.2 ? Math.min(speed, 9) : speed;
  // Proportional speed control with a cruise feed-forward, so a matched speed holds at highway pace.
  const sp = v.speed ?? 0;
  const err = want - sp;
  const cruise = want > 3 ? 0.011 * want : 0;
  if (err > -0.4) return { throttle: clamp(cruise + err / 1.6, 0, 1), brake: 0, steer, handbrake: false };
  return { throttle: 0, brake: clamp(-err / 2.5, 0, 1), steer, handbrake: false };
}

/**
 * Tactics for wanted.js Police (`police.tactics = new PursuitTactics(...)`). Call `assign()` once
 * a frame before `police.step()` so units share out the roles.
 */
export class PursuitTactics {
  /**
   * @param {{starsOf?: (s) => number, clear?: (ax, az, bx, bz) => boolean, specOf?: (kind) => {length, width}}} [opts]
   *   clear: no building between two points; specOf: a vehicle kind's dimensions (vehicle.js VEHICLES)
   */
  constructor({ starsOf = (s) => (finite(s?.stars) ? s.stars : s?.level ?? 0), clear = () => true, specOf = () => null } = {}) {
    this.starsOf = starsOf;
    this.clear = clear;
    this.specOf = specOf;
    this.time = 0;
    this.events = []; // {type: 'pit'|'ram'|'block'|'box', unit, suspect, at: [x, z]} since the last take
  }

  /** Events since the last call (radio chatter, evidence). */
  take() {
    const out = this.events;
    this.events = [];
    return out;
  }

  _event(type, u, s) {
    if (this.events.length < 16) this.events.push({ type, unit: u.id, suspect: s.id, at: [u.vehicle.x, u.vehicle.z] });
  }

  /**
   * Share out roles among the units chasing each suspect: the nearest unit behind a fast suspect
   * may PIT, one unit that can beat the suspect to a junction ahead blocks it, and a slow suspect
   * is boxed in.
   * @param {object} police wanted.js Police
   * @param {Array<object>} suspects the suspects passed to police.step
   * @param {number} dt
   */
  assign(police, suspects, dt) {
    this.time += dt > 0 ? dt : 0;
    const nodes = police.graph?.nodes ?? [];
    for (const s of suspects ?? []) {
      if (!s || !finite(s.x) || !finite(s.z)) continue;
      const stars = this.starsOf(s);
      const units = police.units.filter((u) => u.suspectId === s.id && !u.parked && u.state === 'chase'
        && !u.vehicle.wrecked && u.vehicle.health > 0);
      if (!units.length) continue;
      const speed = Math.abs(s.speed ?? 0);
      // Box in a suspect who has slowed right down.
      if (s.inVehicle && speed < PURSUIT.boxSpeed) {
        const near = units.map((u) => [u, Math.hypot(u.vehicle.x - s.x, u.vehicle.z - s.z)]).filter(([, d]) => d < 70)
          .sort((a, b) => a[1] - b[1]);
        near.forEach(([u], i) => {
          if (i < 4) {
            if (u.role !== 'box') this._event('box', u, s);
            u.role = 'box';
            u.slot = i;
          } else u.role = 'follow';
        });
        continue;
      }
      // The PIT candidate: closest unit behind the suspect.
      let pit = null, pitD = Infinity;
      for (const u of units) {
        if (u.role === 'block' || u.vehicle.kind === 'truck') continue; // a heavy truck rams instead
        const f = inFrame(s, u.vehicle.x, u.vehicle.z);
        const d = Math.hypot(f.along, f.side);
        if (f.along < 2 && d < pitD) { pit = u; pitD = d; }
      }
      for (const u of units) {
        if (u.role === 'block') {
          const f = u.blockAt ? inFrame(s, u.blockAt[0], u.blockAt[1]) : null;
          if (!f || f.along < -8 || this.time - (u.blockSince ?? 0) > PURSUIT.blockTime || stars < PURSUIT.blockStars) {
            u.role = 'follow';
            u.blockAt = null;
          }
          continue;
        }
        u.role = u === pit && stars >= PURSUIT.pitStars && pitD < 60 ? 'pit' : 'follow';
      }
      // One unit blocks the junction ahead when it can get there first.
      if (stars >= PURSUIT.blockStars && speed > 6 && units.length > 1 && !units.some((u) => u.role === 'block')) {
        const junction = this._junctionAhead(s, nodes);
        if (junction) {
          const eta = Math.hypot(junction.x - s.x, junction.z - s.z) / Math.max(speed, 5);
          let best = null, bestEta = Infinity;
          for (const u of units) {
            if (u.role === 'pit') continue;
            const d = Math.hypot(junction.x - u.vehicle.x, junction.z - u.vehicle.z);
            const mine = d / Math.max(6, (u.cap ?? 25) * 0.7);
            if (mine < eta * 0.85 && mine < bestEta) { best = u; bestEta = mine; }
          }
          if (best) {
            best.role = 'block';
            best.blockAt = [junction.x, junction.z];
            best.blockSince = this.time;
            this._event('block', best, s);
          }
        }
      }
    }
  }

  _junctionAhead(s, nodes) {
    const [lo, hi] = PURSUIT.blockAhead;
    let best = null, bestAlong = Infinity;
    for (const n of nodes) {
      const dx = n.x - s.x, dz = n.z - s.z;
      if (Math.abs(dx) > hi || Math.abs(dz) > hi) continue;
      const f = inFrame(s, n.x, n.z);
      if (f.along < lo || f.along > hi || Math.abs(f.side) > f.along * Math.tan(PURSUIT.blockCone)) continue;
      if (f.along < bestAlong) { best = n; bestAlong = f.along; }
    }
    return best;
  }

  /** Road goal while in sight: the junction to block, a box slot, or an intercept point ahead. */
  goal(u, s) {
    if (!s || !finite(s.x)) return null;
    if (u.role === 'block' && u.blockAt) return u.blockAt;
    if (!s.inVehicle) return null;
    if (u.role === 'box') return this._slot(u, s);
    const speed = Math.abs(s.speed ?? 0);
    if (speed < 3) return null;
    const v = u.vehicle;
    const d = Math.hypot(s.x - v.x, s.z - v.z);
    const lead = clamp(d / Math.max(8, Math.abs(v.speed ?? 0) + 4), 0.2, PURSUIT.lead);
    const [vx, vz] = velocity(s);
    return [s.x + vx * lead, s.z + vz * lead];
  }

  _slot(u, s) {
    const i = u.slot ?? 0;
    if (i === 0) return framePoint(s, PURSUIT.boxOffset, 0);
    if (i === 1) return framePoint(s, -PURSUIT.boxOffset, 0);
    return framePoint(s, 0.4, (i === 2 ? -1 : 1) * PURSUIT.boxSide);
  }

  /**
   * Close-quarters controls, or null to keep the road-graph driving.
   * @param {object} u unit
   * @param {object} s suspect {x, z, heading, speed, inVehicle, stars}
   * @param {object} input the road-graph controls
   * @param {{dt: number, visible: boolean, bodies?: Array<{x, z, r}>}} ctx
   */
  steer(u, s, input, ctx) {
    const v = u.vehicle;
    const dt = ctx?.dt > 0 ? ctx.dt : 0;
    u.pitCool = Math.max(0, (u.pitCool ?? 0) - dt);
    if (!ctx?.visible || !s?.inVehicle) { this._resetPit(u); return null; }
    const d = Math.hypot(s.x - v.x, s.z - v.z);
    const stars = this.starsOf(s);
    if (u.role === 'block') return this._block(u, input);
    if (d > PURSUIT.close || !this.clear(v.x, v.z, s.x, s.z)) { this._resetPit(u); return null; }
    let out = null;
    if (u.role === 'box') out = this._box(u, s);
    else if (u.role === 'pit' && (u.pit || (u.pitCool <= 0 && Math.abs(s.speed) >= PURSUIT.pitMin && Math.abs(s.speed) <= PURSUIT.pitMax))) {
      out = this._pit(u, s, dt);
    }
    if (!out && stars >= PURSUIT.ramStars) out = this._ram(u, s);
    if (!out) out = this._follow(u, s, d);
    return this._yieldToPeople(v, out, ctx.bodies);
  }

  _resetPit(u) {
    if (u.pit) { u.pit = null; u.pitCool = PURSUIT.pitCooldown * 0.5; }
  }

  _follow(u, s, d) {
    const [vx, vz] = velocity(s);
    const speed = Math.abs(s.speed ?? 0);
    const f = inFrame(s, u.vehicle.x, u.vehicle.z);
    if (f.along > 2) return null; // ahead of the suspect: the road graph knows better
    const lead = 0.6;
    const behind = framePoint(s, -PURSUIT.gap * 0.4, 0);
    const want = speed + clamp(0.55 * (d - PURSUIT.gap), -7, 9);
    return driveToward(u.vehicle, behind[0] + vx * lead, behind[1] + vz * lead, Math.max(0, Math.min(want, (u.cap ?? 30) + 2)));
  }

  _ram(u, s) {
    const [vx, vz] = velocity(s);
    const speed = Math.abs(s.speed ?? 0);
    const d = Math.hypot(s.x - u.vehicle.x, s.z - u.vehicle.z);
    const lead = clamp(d / Math.max(6, Math.abs(u.vehicle.speed) + 2), 0.1, 0.8);
    if (!u.ramming) this._event('ram', u, s);
    u.ramming = true;
    return driveToward(u.vehicle, s.x + vx * lead, s.z + vz * lead, Math.min((u.cap ?? 30) + 4, speed + 11));
  }

  /** PIT: set up beside the rear quarter, match speed, turn in, back off. */
  _pit(u, s, dt) {
    const v = u.vehicle;
    const f = inFrame(s, v.x, v.z);
    const side = u.pit?.side ?? (f.side >= 0 ? 1 : -1);
    const speed = Math.abs(s.speed ?? 0);
    const dh = wrap(v.heading - (s.heading ?? 0));
    u.pit ??= { phase: 'setup', t: 0, side };
    const p = u.pit;
    p.t += dt;
    if (p.phase === 'setup') {
      const mine = this.specOf(v.kind) ?? { length: 4.9, width: 1.9 };
      const theirs = this.specOf(s.kind) ?? { length: 4.6, width: 1.8 };
      const along = -(PURSUIT.pitBack + mine.length / 2);
      const lat = side * ((mine.width + theirs.width) / 2 + PURSUIT.pitSide);
      const errAlong = along - f.along;
      const errSide = lat - f.side;
      const [ax, az] = framePoint(s, along + 9, lat);
      const out = driveToward(v, ax, az, Math.max(0, speed + clamp(errAlong * 1.8, -6, 7)));
      if (Math.abs(errAlong) < 1.1 && Math.abs(errSide) < 0.8 && Math.abs(dh) < 0.14 && Math.abs(v.speed - speed) < 2.8) {
        p.phase = 'turn';
        p.t = 0;
        p.h0 = s.heading ?? 0;
        this._event('pit', u, s);
      } else if (p.t > 9) { u.pit = null; u.pitCool = PURSUIT.pitCooldown; }
      return out;
    }
    if (p.phase === 'turn') {
      // Contact once the bodies overlap side to side; push on through it, then let go.
      // Keep pushing (up to pitHold) until the suspect's tail has been swung round.
      if (p.contact == null && Math.abs(f.side) < 2.05) p.contact = p.t;
      const swung = Math.abs(wrap((s.heading ?? 0) - (p.h0 ?? 0))) > PURSUIT.pitSwing;
      const pushed = p.contact != null && p.t - p.contact > PURSUIT.pitPush;
      if ((p.contact == null && p.t > PURSUIT.pitTurn) || swung || (pushed && p.t > PURSUIT.pitHold)) { p.phase = 'recover'; p.t = 0; }
      const want = speed + PURSUIT.pitOver;
      const err = want - v.speed;
      return { throttle: clamp(0.6 + err / 3, 0, 1), brake: 0, steer: -side * PURSUIT.pitSteer, handbrake: false };
    }
    // Recover: straighten, ease off and let the suspect's car rotate away.
    if (p.t > PURSUIT.pitRecover) { u.pit = null; u.pitCool = PURSUIT.pitCooldown; }
    return { throttle: 0, brake: 0.55, steer: side * 0.22 - clamp(dh, -0.4, 0.4), handbrake: false };
  }

  _box(u, s) {
    const [tx, tz] = this._slot(u, s);
    const d = Math.hypot(tx - u.vehicle.x, tz - u.vehicle.z);
    // In the slot (or wedged against the suspect): stop and stay put so the crew can get out.
    const touching = Math.hypot(s.x - u.vehicle.x, s.z - u.vehicle.z) < 4.2;
    if (d < 2.6 || touching || (u.boxed && d < 6)) {
      u.boxed = true;
      return { throttle: 0, brake: 1, steer: 0, handbrake: Math.abs(u.vehicle.speed) < 2 };
    }
    u.boxed = false;
    return driveToward(u.vehicle, tx, tz, clamp(d * 0.7, 1.5, 9));
  }

  /** At the junction: stop in it, nose swung across the suspect's way. */
  _block(u, input) {
    if (!u.blockAt) return null;
    const v = u.vehicle;
    const d = Math.hypot(u.blockAt[0] - v.x, u.blockAt[1] - v.z);
    if (d > 14) return null;
    if (d > 3) return driveToward(v, u.blockAt[0], u.blockAt[1], clamp(d * 0.8, 2, 10));
    return { throttle: 0, brake: 1, steer: input?.steer ?? 0, handbrake: Math.abs(v.speed) < 3 };
  }

  /** Never drive a tactic through a person on foot. */
  _yieldToPeople(v, out, bodies) {
    if (!out || !bodies?.length) return out;
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const stop = (v.speed * v.speed) / (2 * 8) + 5;
    for (const b of bodies) {
      const dx = b.x - v.x, dz = b.z - v.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 0 && ahead < stop && Math.abs(dx * -fz + dz * fx) < 1.4 + (b.r ?? 0.35)) {
        return { ...out, throttle: 0, brake: 1 };
      }
    }
    return out;
  }
}
