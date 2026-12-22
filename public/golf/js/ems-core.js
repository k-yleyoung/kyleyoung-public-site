// Ambulances (and the phone's cab): pure rules for driving a service vehicle along a road route with
// vehicle.js controls, and for a paramedic crew's work at a scene. Driving: pure pursuit on the route,
// corner, stop-line and end-of-route speeds, braking for cars and people ahead, parking at the kerb.
// The scene: two paramedics get out, take the jump bag and the stretcher (a wheeled cot) to the patient,
// assess and treat them, lift them onto the cot, wheel it back and load it head first; for someone who
// is dead they confirm it and cover the body with a sheet; for a caller with no patient they check on
// the caller. Pure: no DOM, no three.js, no clock, no randomness (dt and any random numbers come in).
//
// Coordinates follow the game: x east, z south; heading 0 faces north (-z) and turns clockwise,
// forward (sin h, -cos h), right (cos h, sin h).

export const EMS = Object.freeze({
  station: 'Hedrick Medical Center',
  bay: Object.freeze([350.7, -885.5]), // the emergency entrance (police-chase.js STATIONS.hospital.door)
  units: 2, // ambulances on the road at once
  callDelay: Object.freeze([14, 34]), // s for a witness to phone 911 and dispatch to send a unit
  radioDelay: 4, // s: officers nearby radio for EMS
  findDelay: 75, // s: nobody saw it, a passer-by finds them
  chute: 5, // s from the call to the ambulance rolling out of the bay
  serious: 55, // health at or below which a downed person stays down for an ambulance
  hurt: 0.6, // or a wound at least this heavy (HitEffects.hurtOf weight)
  witness: 45, // m from the casualty a witness can be
  holdDown: 300, // s a casualty waits for an ambulance at most
  caller: 60, // m: a phone call covers casualties this close
  emergency: 23, // m/s cap with lights and siren (about 51 mph)
  routine: 13.4, // m/s (30 mph)
  junction: 7, // m/s through a red light with the siren on
  decel: 4.6, lateral: 4.2, wheelbase: 3.9, maxSteer: 0.6,
  sirenLane: 0.6, // m right of the road centre line with the siren on (traffic pulls over)
  lane: 1.8, // m right of the centre line without it
  kerb: 2.6, // m right of the centre line to park
  length: 6.1, width: 2.25,
  walk: 1.45, push: 1.1, // m/s on foot, with the stretcher
  despawn: 320, // m from the player before a unit leaving the scene is removed
  stuck: 5, // s nearly still before backing up
});

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);

// ---------- polylines ----------

/** Distance along a polyline at each vertex. */
export function cumulative(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

/** The point `s` metres along (clamped to the ends), written into `out`. */
export function pointAt(pts, cum, s, out = [0, 0]) {
  const n = pts.length;
  if (!n) { out[0] = out[1] = 0; return out; }
  if (n === 1 || s <= 0) { out[0] = pts[0][0]; out[1] = pts[0][1]; return out; }
  const total = cum[n - 1];
  if (s >= total) { out[0] = pts[n - 1][0]; out[1] = pts[n - 1][1]; return out; }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
  const seg = cum[hi] - cum[lo];
  const k = seg > 1e-9 ? (s - cum[lo]) / seg : 0;
  out[0] = pts[lo][0] + (pts[hi][0] - pts[lo][0]) * k;
  out[1] = pts[lo][1] + (pts[hi][1] - pts[lo][1]) * k;
  return out;
}

/** Nearest point of the polyline to (x, z) between sMin and sMax: {s, d} in `out`, or null. */
export function project(pts, cum, x, z, sMin = -Infinity, sMax = Infinity, out = { s: 0, d: 0 }) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] < sMin || cum[i - 1] > sMax) continue;
    const ax = pts[i - 1][0], az = pts[i - 1][1];
    const dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 1e-9 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; out.s = cum[i - 1] + (cum[i] - cum[i - 1]) * t; out.d = d; }
  }
  return best < Infinity ? out : null;
}

/**
 * The polyline moved sideways: `offset(s, total)` metres to the right of travel at distance s. Corners
 * take the average of the two segment normals, scaled so the lane keeps its width round the bend.
 */
export function offsetPath(pts, offset) {
  const n = pts.length;
  if (n < 2) return pts.map((p) => [p[0], p[1]]);
  const cum = cumulative(pts);
  const total = cum[n - 1];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(n - 1, i + 1)];
    let ux = b[0] - a[0], uz = b[1] - a[1];
    let vx = c[0] - b[0], vz = c[1] - b[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if (lu > 1e-6) { ux /= lu; uz /= lu; } else { ux = vx / (lv || 1); uz = vz / (lv || 1); }
    if (lv > 1e-6) { vx /= lv; vz /= lv; } else { vx = ux; vz = uz; }
    // Right of travel (dx, dz) is (-dz, dx).
    let rx = -(uz + vz), rz = ux + vx;
    const lr = Math.hypot(rx, rz);
    if (lr < 1e-6) { rx = -uz; rz = ux; } else { rx /= lr; rz /= lr; }
    const cosHalf = Math.max(0.5, rx * -uz + rz * ux);
    const d = offset(cum[i], total) / cosHalf;
    out.push([b[0] + rx * d, b[1] + rz * d]);
  }
  return out;
}

const SKIRT = Object.freeze({ room: 0.4, beside: 5, ease: 12, step: 2 }); // m: left between, full shift each way, easing, new points

/**
 * A route bent to the left round the cars standing at its own kerb (parked-streets.js `inLane`), so that a vehicle
 * `width` metres wide passes each with room to spare. Cars that have been driven away are left out.
 */
export function skirtKerb(path, cars, width) {
  const cum = cumulative(path), total = cum[cum.length - 1], shifts = [];
  const at = { s: 0, d: 0 }, a = [0, 0], b = [0, 0];
  for (const c of cars ?? NONE) {
    if (c.car && (Math.abs(c.car.x - c.x) > 0.4 || Math.abs(c.car.z - c.z) > 0.4)) continue;
    const need = (width + c.width) / 2 + SKIRT.room;
    if (!project(path, cum, c.x, c.z, -Infinity, Infinity, at) || at.d >= need) continue;
    pointAt(path, cum, at.s - 1, a); pointAt(path, cum, at.s + 1, b);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    if (Math.sin(c.heading) * dx - Math.cos(c.heading) * dz < 0.7) continue; // at the other kerb
    pointAt(path, cum, at.s, a);
    const right = -(c.x - a[0]) * dz + (c.z - a[1]) * dx;
    shifts.push({ s: at.s, by: need - right, flat: SKIRT.beside + c.length / 2 });
  }
  if (!shifts.length) return path;
  const marks = [...cum];
  for (const { s, flat } of shifts) {
    for (let q = s - flat - SKIRT.ease; q <= s + flat + SKIRT.ease; q += SKIRT.step) if (q > 0 && q < total) marks.push(q);
  }
  marks.sort((p, q) => p - q);
  const spots = marks.filter((s, i) => !i || s - marks[i - 1] > 1e-3);
  const left = (s) => Math.max(0, ...shifts.map((h) => {
    const k = clamp((h.flat + SKIRT.ease - Math.abs(s - h.s)) / SKIRT.ease, 0, 1);
    return h.by * k * k * (3 - 2 * k);
  }));
  return offsetPath(spots.map((s) => pointAt(path, cum, s, [0, 0])), (s) => -left(s));
}

/** A lane offset that eases from `lane` to `kerb` over the last `over` metres (pulling in to stop). */
export function kerbOffset(lane, kerb, over = 28) {
  return (s, total) => {
    const k = clamp((s - (total - over)) / over, 0, 1);
    return lane + (kerb - lane) * k * k * (3 - 2 * k);
  };
}

// ---------- driving ----------

const AIM = [0, 0], CA = [0, 0], CB = [0, 0], CC = [0, 0], CD = [0, 0];
const NEAR = { s: 0, d: 0 };
const NONE = Object.freeze([]);

/**
 * Throttle, brake and steer to follow `route` ({path, cum, progress}) in vehicle `v` (vehicle.js:
 * x, z, heading, speed). Mutates route.progress and writes the controls into `out`.
 * @param {{cap: number, decel?: number, lateral?: number, wheelbase?: number, maxSteer?: number,
 *   halfLength?: number, halfWidth?: number, stopAt?: number, crawl?: number,
 *   obstacles?: Array<{x: number, z: number, r?: number, heading?: number, speed?: number, person?: boolean}>}} o
 *   stopAt: a distance along the route to stop short of (a red light); crawl: the speed allowed through it instead.
 * @returns {{throttle: number, brake: number, steer: number, handbrake: boolean, desired: number, left: number}}
 */
export function drive(route, v, o, out = { throttle: 0, brake: 0, steer: 0, handbrake: false, desired: 0, left: 0, braking: 0 }) {
  const { path, cum } = route;
  const total = cum[cum.length - 1];
  const decel = o.decel ?? EMS.decel;
  const lateral = o.lateral ?? EMS.lateral;
  const halfLength = o.halfLength ?? EMS.length / 2;
  const halfWidth = o.halfWidth ?? EMS.width / 2;
  const near = project(path, cum, v.x, v.z, route.progress - 5, route.progress + 30, NEAR);
  if (near) route.progress = Math.max(route.progress, near.s);
  const speed = Math.max(0, v.speed || 0);
  const L = clamp(3 + 0.5 * speed, 5, 16);
  pointAt(path, cum, route.progress + L, AIM);
  const alpha = wrap(headingOf(AIM[0] - v.x, AIM[1] - v.z) - v.heading);
  const dist = Math.max(1e-3, Math.hypot(AIM[0] - v.x, AIM[1] - v.z));
  const wheel = Math.atan(((o.wheelbase ?? EMS.wheelbase) * 2 * Math.sin(alpha)) / dist);
  const steer = clamp(wheel / (o.maxSteer ?? EMS.maxSteer), -1, 1);
  const reach = (d, vEnd = 0) => Math.sqrt(vEnd * vEnd + 2 * decel * Math.max(0, d));

  let desired = o.cap;
  // Corners ahead: the heading change over 10 m spans.
  const look = Math.min(total, route.progress + 70);
  for (let s = route.progress; s < look; s += 5) {
    pointAt(path, cum, s, CA); pointAt(path, cum, s + 5, CB); pointAt(path, cum, s + 10, CC); pointAt(path, cum, s + 15, CD);
    if (Math.hypot(CB[0] - CA[0], CB[1] - CA[1]) < 1 || Math.hypot(CD[0] - CC[0], CD[1] - CC[1]) < 1) continue;
    const turn = Math.abs(wrap(headingOf(CD[0] - CC[0], CD[1] - CC[1]) - headingOf(CB[0] - CA[0], CB[1] - CA[1])));
    if (turn > 0.05) desired = Math.min(desired, reach(s - route.progress, Math.sqrt(lateral / (turn / 10))));
  }
  // The end of the route, and a stop line (a red light) unless allowed to crawl through it.
  const left = total - route.progress;
  desired = Math.min(desired, reach(left - 0.4));
  if (finite(o.stopAt) && o.stopAt > route.progress - 1) {
    const toLine = o.stopAt - route.progress - halfLength;
    desired = Math.min(desired, finite(o.crawl) ? reach(Math.max(0, toLine + 3), o.crawl) : reach(toLine - 0.5));
  }
  if (Math.abs(alpha) > 1.6 && left < 15) desired = 0;
  // Whatever is ahead: follow a car at its speed, stop short of people.
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  const horizon = (speed * speed) / (2 * decel) + 18;
  let blocked = null;
  for (const b of o.obstacles ?? NONE) {
    const dx = b.x - v.x, dz = b.z - v.z;
    const ahead = dx * fx + dz * fz;
    if (ahead <= 0 || ahead > horizon + halfLength + 8) continue;
    const side = Math.abs(dx * -fz + dz * fx);
    const r = b.r ?? 0.4;
    if (side > halfWidth + (b.person ? r + 0.5 : Math.min(r, b.halfWidth ?? 1) + 0.3)) continue;
    const along = finite(b.heading) && finite(b.speed) ? Math.max(0, b.speed * Math.cos(b.heading - v.heading)) : 0;
    const gap = b.person ? 4 : 2.2;
    const limit = reach(ahead - halfLength - r - gap, b.person ? 0 : along * 0.95);
    if (limit < desired) { desired = limit; blocked = b.person ? 'person' : 'car'; }
  }
  desired = Math.max(0, desired);
  out.blocked = desired < 0.3 ? blocked : null;
  const err = desired - speed;
  out.steer = steer;
  out.handbrake = false;
  out.throttle = 0;
  out.brake = 0;
  // vehicle.js: `brake` is all or nothing (and holds at a stop); a negative throttle brakes in proportion.
  out.braking = 0;
  if (desired < 0.3 || (err < 0 && speed < 0.6)) { out.brake = 1; out.braking = 1; }
  else if (err > 0) out.throttle = Math.min(1, err / 3);
  else { out.braking = Math.min(1, -err / 3); out.throttle = -out.braking; }
  out.desired = desired;
  out.left = left;
  return out;
}

/** Controls for backing out of a jam: reverse with the wheel turned the other way. */
export function backUp(steer, out = { throttle: 0, brake: 0, steer: 0, handbrake: false, reverse: true }) {
  out.throttle = -0.55;
  out.brake = 0;
  out.steer = -Math.sign(steer || 1) * 0.8;
  out.handbrake = false;
  return out;
}

// ---------- casualties and calls ----------

/**
 * Does a person on the ground need an ambulance? Dead, badly hurt, or bleeding heavily. Children never
 * come to harm in this game, so they are never casualties.
 * @param {{state: string, _hard?: boolean, child?: boolean}} ped
 * @param {number} health 0..100 (roam.pedHealth)
 * @param {{weight?: number}|null} hurt gore's hurtOf(ped)
 * @returns {null|'dead'|'hurt'}
 */
export function casualty(ped, health, hurt) {
  if (!ped || ped.child || ped.state !== 'down') return null;
  if (ped._hard || health <= 0) return 'dead';
  if ((finite(health) && health <= EMS.serious) || (hurt?.weight ?? 0) >= EMS.hurt) return 'hurt';
  return null;
}

/**
 * Seconds until a casualty is called in: officers nearby radio at once, witnesses phone after a
 * moment (`roll` 0..1 picks within EMS.callDelay), and with nobody about a passer-by finds them.
 */
export function callDelay({ officers = 0, witnesses = 0 } = {}, roll = 0.5) {
  if (officers > 0) return EMS.radioDelay;
  if (witnesses > 0) return EMS.callDelay[0] + (EMS.callDelay[1] - EMS.callDelay[0]) * clamp(roll, 0, 1) / Math.min(2, witnesses);
  return EMS.findDelay;
}

/** What the dispatcher says about a patient's worst wound. */
export function woundWords(part, dead) {
  const where = part === 'head' ? 'head' : part === 'torso' ? 'chest' : part === 'arm' ? 'arm' : part === 'legs' ? 'leg' : null;
  if (dead) return where ? `an unresponsive person with a wound to the ${where}` : 'an unresponsive person';
  return where ? `a person down with a wound to the ${where}` : 'a person down and injured';
}

// ---------- the scene ----------

const STEPS = Object.freeze({
  treat: Object.freeze(['exit', 'approach', 'assess', 'treat', 'lift', 'wheel', 'load', 'close']),
  cover: Object.freeze(['exit', 'approach', 'assess', 'cover', 'stand', 'return', 'close']),
  check: Object.freeze(['exit', 'approach', 'talk', 'return', 'close']),
});
/** Seconds for the timed steps. */
export const SCENE = Object.freeze({ assess: 8, treat: 9, lift: 2.6, load: 3, close: 1.2, assessDead: 7, cover: 3.2, stand: 6, talk: 6, doors: 1.1,
  cotLow: 0.42, cotHigh: 0.86, cotHalf: 1.0, floor: 0.82 });

const member = () => ({ x: 0, z: 0, heading: 0, anim: 'idle', pose: null, visible: false, done: false });

/**
 * A crew job at a parked ambulance.
 * @param {'treat'|'cover'|'check'} task
 * @param {{x: number, z: number, heading: number, length?: number}} park the ambulance
 * @param {{x: number, z: number, heading?: number}} target the patient (lying along heading) or the caller
 */
export function newScene(task, park, target) {
  const scene = {
    task, steps: STEPS[task] ?? STEPS.check, step: 0, t: 0, done: false, events: [],
    park: { x: park.x, z: park.z, heading: park.heading, length: park.length ?? EMS.length },
    target: { x: target.x, z: target.z, heading: finite(target.heading) ? target.heading : 0 },
    crew: [member(), member()], doors: 0, sheet: 0,
    cot: { x: 0, z: 0, heading: 0, y: SCENE.cotHigh, shown: false, loaded: false, inside: 0 },
    bag: { x: 0, z: 0, y: 0, shown: false, held: true },
  };
  const [a, b] = scene.crew;
  place(a, cabDoor(scene, -1)); a.heading = park.heading;
  place(b, cabDoor(scene, 1)); b.heading = park.heading;
  return scene;
}

function place(m, p) { m.x = p[0]; m.z = p[1]; }

function cabDoor(scene, side) {
  const { x, z, heading, length } = scene.park;
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = Math.sin(heading);
  const a = length / 2 - 1.7;
  return [x + fx * a + rx * side * 1.55, z + fz * a + rz * side * 1.55];
}

function rearSpot(scene, side = 0, back = 0.9) {
  const { x, z, heading, length } = scene.park;
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = Math.sin(heading);
  const a = -(length / 2 + back);
  return [x + fx * a + rx * side * 0.7, z + fz * a + rz * side * 0.7];
}

/** The side of the patient nearer the ambulance (+1 right of their heading, -1 left). */
function nearSide(scene) {
  const t = scene.target;
  const rx = Math.cos(t.heading), rz = Math.sin(t.heading);
  return (scene.park.x - t.x) * rx + (scene.park.z - t.z) * rz >= 0 ? 1 : -1;
}

function besidePatient(scene, side, dist, along = 0) {
  const t = scene.target;
  const fx = Math.sin(t.heading), fz = -Math.cos(t.heading), rx = Math.cos(t.heading), rz = Math.sin(t.heading);
  return [t.x + rx * side * dist + fx * along, t.z + rz * side * dist + fz * along];
}

/** Walk toward (gx, gz); true once there. */
function walk(m, gx, gz, speed, dt) {
  const dx = gx - m.x, dz = gz - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.08) { m.x = gx; m.z = gz; m.anim = 'idle'; return true; }
  const step = Math.min(d, speed * dt);
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  m.heading = headingOf(dx, dz);
  m.anim = 'walk';
  return false;
}

function face(m, x, z) {
  if (Math.hypot(x - m.x, z - m.z) > 0.05) m.heading = headingOf(x - m.x, z - m.z);
}

function turnToward(cur, goal, rate, dt) {
  const d = wrap(goal - cur);
  return cur + clamp(d, -rate * dt, rate * dt);
}

/** Put the cot where the medic pushing it would hold it: `ahead` metres in front, along their heading. */
function cotAhead(scene, m, ahead) {
  const c = scene.cot;
  c.x = m.x + Math.sin(m.heading) * ahead;
  c.z = m.z - Math.cos(m.heading) * ahead;
}

/**
 * Advance the crew by dt. `target` (optional) is where the patient or caller is now. Events since the
 * last call land in scene.events: 'doors', 'assess', 'lift' (the patient is now on the cot), 'covered',
 * 'checked', 'loaded', 'gone' (the caller walked off). Returns scene.done.
 */
export function sceneStep(scene, dt, target = null) {
  if (scene.done || !(dt > 0)) return scene.done;
  const step = scene.steps[scene.step];
  const [a, b] = scene.crew;
  const T = scene.target;
  if (target && finite(target.x) && finite(target.z) && step !== 'lift' && !scene.cot.loaded) {
    T.x = target.x; T.z = target.z;
    if (finite(target.heading)) T.heading = target.heading;
  }
  scene.t += dt;
  const t = scene.t;
  const next = () => { scene.step++; scene.t = 0; if (scene.step >= scene.steps.length) scene.done = true; };
  const ev = (e) => scene.events.push(e);
  const rearDoors = scene.task !== 'check';
  const c = scene.cot;
  const sideN = nearSide(scene);
  switch (step) {
    case 'exit': {
      a.visible = t > 0.9;
      b.visible = t > 0.6;
      let there = true;
      if (b.visible) there = walk(b, ...rearSpot(scene, 1), EMS.walk, dt) && there; else there = false;
      if (a.visible) there = walk(a, ...rearSpot(scene, -1), EMS.walk, dt) && there; else there = false;
      if (!rearDoors) { if (a.visible && b.visible) next(); break; }
      if (there) {
        if (scene.doors === 0) ev('doors');
        scene.doors = Math.min(1, scene.doors + dt / SCENE.doors);
        face(a, scene.park.x, scene.park.z); face(b, scene.park.x, scene.park.z);
        if (scene.doors >= 1) {
          scene.bag.shown = true;
          if (scene.task === 'treat') {
            c.shown = true; c.inside = 0; c.y = SCENE.cotHigh;
            b.heading = scene.park.heading + Math.PI;
            cotAhead(scene, b, SCENE.cotHalf + 0.25);
            c.heading = b.heading;
          }
          next();
        }
      }
      break;
    }
    case 'approach': {
      let there;
      if (scene.task === 'check') {
        const dx = a.x - T.x, dz = a.z - T.z, d = Math.hypot(dx, dz) || 1;
        there = walk(a, T.x + (dx / d) * 1.3, T.z + (dz / d) * 1.3, EMS.walk, dt);
        const thereB = walk(b, T.x + (dx / d) * 2.2 + (dz / d) * 0.9, T.z + (dz / d) * 2.2 - (dx / d) * 0.9, EMS.walk, dt);
        if (there) face(a, T.x, T.z);
        if (thereB) face(b, T.x, T.z);
        if (there && thereB) { ev('assess'); next(); }
        break;
      }
      // Someone lying down has their head behind their heading (people.js 'down'): kneel by the chest.
      there = walk(a, ...besidePatient(scene, sideN, 0.62, -0.4), EMS.walk, dt);
      if (there) face(a, ...besidePatient(scene, 0, 0, -0.4));
      let thereB;
      if (scene.task === 'treat') {
        // The cot goes alongside on the far side, its head end by the patient's head; pushed from its foot.
        const cotH = T.heading + Math.PI;
        const [cx, cz] = besidePatient(scene, -sideN, 0.95);
        const footX = cx - Math.sin(cotH) * (SCENE.cotHalf + 0.25), footZ = cz + Math.cos(cotH) * (SCENE.cotHalf + 0.25);
        const left = Math.hypot(footX - b.x, footZ - b.z);
        thereB = walk(b, footX, footZ, EMS.push, dt);
        if (left < 2.5) b.heading = turnToward(b.heading, cotH, 2.2, dt);
        if (thereB) b.heading = cotH;
        cotAhead(scene, b, SCENE.cotHalf + 0.25);
        c.heading = b.heading;
      } else {
        thereB = walk(b, ...besidePatient(scene, -sideN, 0.75, -0.2), EMS.walk, dt);
        if (thereB) face(b, T.x, T.z);
      }
      if (there && thereB) { ev('assess'); next(); }
      break;
    }
    case 'assess': {
      a.anim = 'kneel'; a.pose = 'tend';
      if (scene.task === 'treat') {
        b.anim = 'idle'; b.pose = 'push';
        c.y = Math.max(SCENE.cotLow, c.y - dt * 0.35); // lowered beside the patient
      } else { b.anim = 'idle'; b.pose = null; face(b, T.x, T.z); }
      if (t >= (scene.task === 'cover' ? SCENE.assessDead : SCENE.assess)) next();
      break;
    }
    case 'treat': {
      a.anim = 'kneel'; a.pose = 'tend';
      // The second medic takes the head (the airway), the cot left alongside.
      if (walk(b, ...besidePatient(scene, 0, 0, -1.25), EMS.walk, dt)) { b.anim = 'kneel'; b.pose = 'tend'; face(b, T.x, T.z); }
      if (t >= SCENE.treat) { ev('treated'); next(); }
      break;
    }
    case 'lift': {
      if (t <= dt + 1e-9) ev('lift');
      c.loaded = true;
      a.anim = 'idle'; a.pose = 'lift'; b.anim = 'idle'; b.pose = 'lift';
      const k = clamp((t - 1.2) / (SCENE.lift - 1.2), 0, 1);
      c.y = SCENE.cotLow + (SCENE.cotHigh - SCENE.cotLow) * k;
      if (t >= SCENE.lift) {
        // Take the cot by its ends: the head end leads, toward the ambulance.
        place(a, cotEnd(c, 1, 0.35)); place(b, cotEnd(c, -1, 0.35));
        next();
      }
      break;
    }
    case 'wheel': {
      const [lx, lz] = rearSpot(scene, 0, SCENE.cotHalf + 1.0);
      const dx = lx - c.x, dz = lz - c.z, d = Math.hypot(dx, dz);
      const goal = d > 0.6 ? headingOf(dx, dz) : scene.park.heading;
      c.heading = turnToward(c.heading, goal, 1.6, dt);
      if (d > 0.05) {
        const s = Math.min(d, EMS.push * dt);
        c.x += (dx / d) * s; c.z += (dz / d) * s;
      }
      place(a, cotEnd(c, 1, 0.35)); a.heading = c.heading; a.anim = d > 0.05 ? 'walk' : 'idle'; a.pose = 'push';
      place(b, cotEnd(c, -1, 0.35)); b.heading = c.heading; b.anim = a.anim; b.pose = 'push';
      if (d <= 0.05 && Math.abs(wrap(c.heading - scene.park.heading)) < 0.05) { c.heading = scene.park.heading; next(); }
      break;
    }
    case 'load': {
      // The cot rolls in head first and its legs fold up under it; the second medic climbs in with the patient.
      const k = clamp(t / SCENE.load, 0, 1);
      const [rx, rz] = rearSpot(scene, 0, SCENE.cotHalf + 1.0);
      const into = (SCENE.cotHalf * 2 + 1.0) * k;
      c.x = rx + Math.sin(scene.park.heading) * into;
      c.z = rz - Math.cos(scene.park.heading) * into;
      c.y = SCENE.cotHigh + (SCENE.floor + 0.1 - SCENE.cotHigh) * Math.min(1, k * 2);
      c.inside = k;
      b.pose = 'push';
      if (k < 0.6) place(b, cotEnd(c, -1, 0.35)); else b.visible = false;
      a.pose = null;
      a.visible = !walk(a, ...cabDoor(scene, -1), EMS.walk, dt) || t < SCENE.load * 0.8;
      if (t >= SCENE.load && !a.visible) { ev('loaded'); next(); }
      break;
    }
    case 'cover': {
      if (t <= dt + 1e-9) ev('covered');
      b.anim = 'kneel'; b.pose = 'tend'; face(b, T.x, T.z);
      a.anim = 'idle'; a.pose = null;
      scene.sheet = clamp(t / SCENE.cover, 0, 1);
      if (t >= SCENE.cover) next();
      break;
    }
    case 'stand': {
      a.anim = 'idle'; b.anim = 'idle'; a.pose = b.pose = null;
      face(a, T.x, T.z); face(b, T.x, T.z);
      if (t >= SCENE.stand) next();
      break;
    }
    case 'talk': {
      a.anim = 'chat'; a.pose = null; b.anim = 'idle';
      face(a, T.x, T.z); face(b, T.x, T.z);
      if (scene.t - dt < 2 && t >= 2) ev('checked');
      if (t >= SCENE.talk) next();
      break;
    }
    case 'return': {
      a.pose = b.pose = null;
      const da = walk(a, ...cabDoor(scene, -1), EMS.walk, dt);
      const db = walk(b, ...cabDoor(scene, 1), EMS.walk, dt);
      if (scene.doors > 0 && Math.hypot(a.x - scene.park.x, a.z - scene.park.z) < scene.park.length) scene.doors = Math.max(0, scene.doors - dt / SCENE.doors);
      if (da) a.visible = false;
      if (db) b.visible = false;
      if (da && db) next();
      break;
    }
    case 'close': {
      scene.doors = Math.max(0, scene.doors - dt / SCENE.close);
      a.visible = b.visible = false;
      scene.bag.shown = false;
      if (scene.doors <= 0 && t >= SCENE.close * 0.5) next();
      break;
    }
    default: next();
  }
  // The jump bag: in the hand walking, on the ground beside the medic working.
  const bag = scene.bag;
  if (bag.shown) {
    const kneeling = a.anim === 'kneel';
    const h = a.heading, side = kneeling ? 0.5 : 0.3, ahead = kneeling ? 0.25 : 0.02;
    bag.x = a.x + Math.cos(h) * side + Math.sin(h) * ahead;
    bag.z = a.z + Math.sin(h) * side - Math.cos(h) * ahead;
    bag.y = kneeling || !a.visible ? 0.13 : 0.42;
    bag.held = !kneeling;
    if (!a.visible) bag.shown = false;
  }
  if (step === 'talk' && Math.hypot(T.x - scene.park.x, T.z - scene.park.z) > 40) { ev('gone'); scene.step = scene.steps.indexOf('return'); scene.t = 0; }
  return scene.done;
}

/** A point beyond one end of the cot (+1 the head end, -1 the foot end). */
export function cotEnd(c, end, extra = 0) {
  const d = (SCENE.cotHalf + extra) * end;
  return [c.x + Math.sin(c.heading) * d, c.z - Math.cos(c.heading) * d];
}

/** The scene's current step name. */
export function sceneStepName(scene) {
  return scene.steps[Math.min(scene.step, scene.steps.length - 1)];
}

export { TAU };
