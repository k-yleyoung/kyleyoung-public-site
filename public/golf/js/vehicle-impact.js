// Horizontal rigid-body contact in the game's X/Z plane. The normal points
// into A, the moving vehicle. Positive angular velocity turns north to east.
// Material coefficients are gameplay tuning, not material strength data.
import { crashParts } from './crash-damage.js';

const FINISH = {
  masonry: { bounce: .11, friction: .29, damage: 1 },
  timber:  { bounce: .07, friction: .35, damage: .68 },
  metal:   { bounce: .17, friction: .18, damage: .82 },
  bark:    { bounce: .05, friction: .44, damage: 1.1 },
  vehicle: { bounce: .19, friction: .27, damage: .85 },
};
const clamp = (x, limit) => Math.max(-limit, Math.min(x, limit));
const MAX_SPIN = 4.25;

// Low two bits are the headlights (left 1, right 2), next two the tail lights.
// Use the paint shader's normalized byte threshold. Old snapshots have only
// panel damage (or just health), so they retain the whole-end failure.
const SMASHED = 89.5 / 255;
export function brokenLampMask(v, maxHealth = v.maxHealth ?? 100) {
  if (v.kind === 'heli' || v.kind === 'cart' || v.health >= maxHealth) return 0;
  const zones = v.damageZone;
  const front = zones ? zones.front : (1 - v.health / maxHealth) * .65;
  const lost = v.lastHit?.lamps ?? 0;
  return ((lost & 3) || (front >= SMASHED ? 3 : 0))
    | ((lost & 12) || (zones?.rear >= SMASHED ? 12 : 0));
}

export function wallMaterial(building) {
  switch (building?.style?.wall ?? building?.material) {
    case 'wood':
    case 'siding': return 'timber';
    case 'metal': return 'metal';
    default: return 'masonry';
  }
}

// Project each bumper's contact patch onto the common tangent. A straight
// impact has an entire face in contact, a diagonal one only a corner. Allow
// 6 cm of compliance to avoid a switch of corner on nearly parallel faces.
function patch(b, nx, nz, side) {
  const forward = b.fx * nx + b.fz * nz;
  const across = b.rx * nx + b.rz * nz;
  const f = side * b.hl * clamp(forward * b.hl / .06, 1);
  const r = side * b.hw * clamp(across * b.hw / .06, 1);
  const center = b.z * nx - b.x * nz + r * forward - f * across;
  const extent = (b.hl - Math.abs(f)) * Math.abs(across) + (b.hw - Math.abs(r)) * Math.abs(forward);
  const depth = b.x * nx + b.z * nz + side * (b.hl * Math.abs(forward) + b.hw * Math.abs(across));
  return { lo: center - extent, hi: center + extent, depth };
}

export function vehicleContact(a, b, nx, nz) {
  const mine = patch(a, nx, nz, -1);
  const theirs = patch(b, nx, nz, 1);
  const t = (Math.max(mine.lo, theirs.lo) + Math.min(mine.hi, theirs.hi)) * .5;
  const d = (mine.depth + theirs.depth) * .5;
  return { x: nx * d - nz * t, z: nz * d + nx * t };
}

export function wallContact(a, contact, solid) {
  const { nx, nz, px, pz } = contact;
  const { lo, hi, depth } = patch(a, nx, nz, -1);
  // Filling a wall sample from the first corner detected would spin even
  // a centred frontal hit. Clip the patch against the actual wall length.
  if (hi - lo < .04) return { x: px, z: pz };
  if (contact.face) {
    const t = .5 * (Math.max(lo, contact.face.lo) + Math.min(hi, contact.face.hi));
    return { x: nx * depth - nz * t, z: nz * depth + nx * t };
  }
  // Raster-only obstacles, bridge rails and boundaries have no face to clip.
  const d = depth - .018;
  let start, end;
  for (let i = 0; i <= 12; i++) {
    const t = lo + (hi - lo) * i / 12;
    if (!solid(nx * d - nz * t, nz * d + nx * t)) continue;
    start ??= t;
    end = t;
  }
  if (start == null) return { x: px, z: pz };
  const t = .5 * (start + end);
  return { x: nx * depth - nz * t, z: nz * depth + nx * t };
}

// Parameters of one body in the contact basis. Static world objects and
// protected vehicles have zero inverse mass and inverse inertia.
function body(target, spec, contact, turnRate = 0) {
  const fx = Math.sin(target.heading ?? 0), fz = -Math.cos(target.heading ?? 0);
  const rx = contact.x - target.x, rz = contact.z - target.z;
  const along = rx * fx + rz * fz, across = -rx * fz + rz * fx;
  const speed = Number.isFinite(target.speed) ? target.speed : 0;
  const lat = Number.isFinite(target.lat) ? target.lat : 0;
  const omega = (target.crashYaw || 0) + turnRate;
  const invMass = target.protected || !Number.isFinite(target.speed) ? 0 : 1 / spec.mass;
  // Moment of inertia of a uniform rectangular footprint about its centre.
  const invI = 12 * invMass / (spec.length ** 2 + spec.width ** 2);
  return { target, spec, invMass, invI, fx, fz, along, across,
    vx: speed * fx - lat * fz - rz * omega,
    vz: speed * fz + lat * fx + rx * omega,
    rn: rx * contact.nz - rz * contact.nx,
    rt: rx * contact.nx + rz * contact.nz };
}

function damage(b, absorbed, scale, normalForward, normalRight) {
  const { target, spec, along, across } = b;
  const cart = target.kind === 'cart';
  const deadZone = cart ? 2 : 2.5;
  if (absorbed <= deadZone || !Number.isFinite(target.health) || target.health <= 0) return;
  // A small bumper scuff, a repairable dent, then rapidly increasing losses
  // once the normal change in speed exceeds 12 m/s. Sliding past a wall
  // doesn't count as hitting it at the full road speed.
  const excess = absorbed ** 2 - deadZone ** 2;
  const loss = scale * (cart ? .30 * excess : .07 * excess + 1.22 * Math.max(0, absorbed - 12) ** 2);
  target.health = Math.max(0, target.health - loss);
  if (!target.health) target.wrecked = true;

  const zones = target.damageZone ??= { front: 0, rear: 0, left: 0, right: 0 };
  const dent = Math.min(1, loss * 1.7 / (spec.health ?? 100) + .012 * (absorbed - deadZone));
  const end = along >= 0 ? 'front' : 'rear';
  const prior = zones[end];
  // A corner can crease two panels. A full-width hit shouldn't also
  // crumple a random side depending on which bumper corner was tested first.
  const add = (key, axis, offset) => {
    const contribution = Math.min(1, axis ** 2 + .34 * Math.max(0, (Math.abs(offset) - .68) / .32));
    zones[key] = Math.min(1, zones[key] + dent * contribution);
  };
  add(end, normalForward, 2 * along / spec.length);
  add(across >= 0 ? 'right' : 'left', normalRight, 2 * across / spec.width);
  // Where the latest damaging blow landed, in the car's own frame (x metres right of centre, z metres forward), so
  // dents and cracks can start there. energy is the kinetic energy of the speed change, in joules.
  const last = target.lastHit ??= { x: 0, z: 0, side: 'front', energy: 0 };
  last.x = across;
  last.z = along;
  last.side = Math.abs(normalForward) >= Math.abs(normalRight) ? (along >= 0 ? 'front' : 'rear') : (across >= 0 ? 'right' : 'left');
  last.energy = 0.5 * spec.mass * absorbed * absorbed;
  crashParts(target, spec, along, across, absorbed, Math.abs(normalForward));
  // Remember which clip and lens gave way on this end. A later glancing
  // scrape must neither move the damage nor take out the remaining lamp.
  if (!cart && Math.abs(along) > spec.length * .36 && zones[end] >= SMASHED && absorbed > 7 && (prior < SMASHED || dent > .24)) {
    const shift = end === 'front' ? 0 : 2;
    const pair = 3 << shift;
    const broad = Math.abs(across) < .16 * spec.width;
    const inherited = prior >= SMASHED && !(last.lamps & pair);
    last.lamps |= broad || inherited ? pair : (across < 0 ? 1 : 2) << shift;
  }
}

function apply(b, nx, nz, normal, tangent, absorbed, scale) {
  if (!b.invMass) return;
  const { target, fx, fz, rn, rt } = b;
  const nf = nx * fx + nz * fz, nr = -nx * fz + nz * fx;
  const forward = (normal * nf - tangent * nr) * b.invMass;
  const right = (normal * nr + tangent * nf) * b.invMass;
  target.speed += forward;
  target.lat = (target.lat || 0) + right;
  const spin = (target.crashYaw || 0) + (rn * normal + rt * tangent) * b.invI;
  target.crashYaw = Math.abs(spin) < .005 ? 0 : clamp(spin, MAX_SPIN);
  if (Number.isFinite(target.lane)) {
    // Traffic remains a lane follower. It can recoil and briefly yaw, but
    // must never acquire a negative path speed or an invalid network state.
    target.speed = Math.max(0, Math.min(90, target.speed));
    target.lat = clamp(target.lat, 5);
    target.crashYaw = clamp(target.crashYaw, 1.3);
  } else if (absorbed > 1.25 && target.kind !== 'heli') {
    const m = target.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
    m.pitchRate = clamp(m.pitchRate + forward * .135, 2.1);
    m.rollRate = clamp(m.rollRate - right * .18, 2.5);
  }
  damage(b, absorbed, scale, nf, nr);
}

const FIXED = { vx: 0, vz: 0, invMass: 0, invI: 0, rn: 0, rt: 0 };

/** Solve normal rebound and tangential friction together at a single
 * contact. Returns the incident velocities for sound, camera and effects. */
export function resolveImpact(v, spec, c, otherSpec, turnRate) {
  const { nx, nz, material } = c;
  const finish = FINISH[material];
  const a = body(v, spec, c, turnRate);
  const b = c.other ? body(c.other, otherSpec, c) : FIXED;
  const x = a.vx - b.vx, z = a.vz - b.vz;
  const speed = -(nx * x + nz * z);
  const inv = a.invMass + b.invMass;
  if (speed <= 1e-6 || !inv) return null;
  const slide = nx * z - nz * x;

  // 2x2 effective inverse mass. The cross term matters for a corner hit:
  // friction can change the normal velocity by rotating either vehicle.
  const nn = inv + a.rn ** 2 * a.invI + b.rn ** 2 * b.invI;
  const tt = inv + a.rt ** 2 * a.invI + b.rt ** 2 * b.invI;
  const nt = a.rn * a.rt * a.invI + b.rn * b.rt * b.invI;
  const det = nn * tt - nt * nt;
  const rebound = finish.bounce * Math.min(1, Math.max(0, (speed - 1) / 4)) / (1 + .032 * speed);
  const rhs = (1 + rebound) * speed;
  let normal = (tt * rhs + nt * slide) / det;
  let tangent = -(nn * slide + nt * rhs) / det;
  // Sticking would demand more friction than available. Re-solve at the
  // slip limit so the impulse still satisfies the rebound condition.
  if (Math.abs(tangent) > finish.friction * normal) {
    const ratio = Math.sign(tangent) * finish.friction;
    normal = rhs / (nn + nt * ratio);
    tangent = ratio * normal;
  }
  const crush = Math.min(normal / (1 + rebound), speed / inv);
  const absorbed = crush * a.invMass;
  apply(a, nx, nz, normal, tangent, absorbed, finish.damage);
  apply(b, nx, nz, -normal, -tangent, crush * b.invMass, finish.damage);
  return { speed, absorbed, scrape: Math.abs(slide), x: c.x, z: c.z, nx, nz, material };
}

/** A short suspension response layered on terrain orientation, never on
 * terrain height or collision dimensions. Stable at the 1/60 s physics step. */
/**
 * How hard the vehicle meets a static obstacle at contact c, before any response: the closing speed of the contact
 * point (m/s, along the normal), its sliding speed, and the effective mass the obstacle feels there (kg, lower for a
 * glancing corner hit that spins the car). 0.5·mass·speed² is the energy a rigid stop would take out of the car.
 */
export function contactSpeed(v, spec, c, turnRate) {
  const a = body(v, spec, c, turnRate);
  const speed = -(c.nx * a.vx + c.nz * a.vz);
  const slide = c.nx * a.vz - c.nz * a.vx;
  const nn = a.invMass + a.rn ** 2 * a.invI;
  return { speed: Math.max(0, speed), slide, mass: nn > 0 ? 1 / nn : spec.mass };
}

/**
 * The obstacle at c gave way. The car shoves the broken part (mass kg, if given) up to its own speed and spends
 * energy J breaking it; whatever normal speed survives both carries on through the gap. Returns a hit like
 * resolveImpact's, with broke: true, or null if the car was not closing on it.
 * @param {{mass?:number, energy?:number}} part what the destruction side reports about the piece that broke
 */
export function breakThrough(v, spec, c, part, turnRate) {
  const { nx, nz, material } = c;
  const finish = FINISH[material] ?? FINISH.timber;
  const a = body(v, spec, c, turnRate);
  const speed = -(nx * a.vx + nz * a.vz);
  if (speed <= 1e-6 || !a.invMass) return null;
  const slide = nx * a.vz - nz * a.vx;
  const nn = a.invMass + a.rn ** 2 * a.invI;
  const m = 1 / nn;
  const debris = Number.isFinite(part?.mass) && part.mass > 0 ? part.mass : 0;
  const spent = Number.isFinite(part?.energy) && part.energy > 0 ? part.energy : 0;
  // Inelastic shove of the loose piece, then the work of tearing it free, both along the normal.
  const shoved = speed * m / (m + debris);
  const left = Math.sqrt(Math.max(0, shoved * shoved - 2 * spent / m));
  const normal = (speed - left) * m;
  // A little scrape along the face, never enough to reverse the slide.
  const tt = a.invMass + a.rt ** 2 * a.invI;
  const tangent = -Math.sign(slide) * Math.min(finish.friction * .5 * normal, Math.abs(slide) / tt);
  const absorbed = normal * a.invMass;
  apply(a, nx, nz, normal, tangent, absorbed, finish.damage * .35);
  return { speed, absorbed, scrape: Math.abs(slide), x: c.x, z: c.z, nx, nz, material, broke: true, through: left };
}

export function settleImpact(v, dt) {
  const m = v.impactMotion;
  if (!m) return;
  m.pitchRate -= (184 * m.pitch + 13.5 * m.pitchRate) * dt;
  m.rollRate -= (153 * m.roll + 12.2 * m.rollRate) * dt;
  m.pitch += m.pitchRate * dt;
  m.roll += m.rollRate * dt;
  if (Math.abs(m.pitchRate) + Math.abs(m.rollRate) + 12 * (Math.abs(m.pitch) + Math.abs(m.roll)) < .008) {
    v.impactMotion = undefined;
  }
}

// Use the analytic critically damped solution so a traffic driver eases back
// to its lane even with irregular frame spacing. These transient offsets
// never enter the route, lane distance or network snapshot.
export function trafficRecoil(car, dt, laneWidth) {
  const rate = 4.5;
  const decay = Math.exp(-rate * dt);
  const offset = car._sideOffset || 0;
  const angle = car._yawOffset || 0;
  const v = (car.lat || 0) + rate * offset, w = (car.crashYaw || 0) + rate * angle;
  car._sideOffset = (offset + v * dt) * decay;
  car._yawOffset = (angle + w * dt) * decay;
  car.lat = (v - rate * (offset + v * dt)) * decay;
  car.crashYaw = (w - rate * (angle + w * dt)) * decay;
  if (Math.abs(car.lat) + Math.abs(car.crashYaw) + rate * (Math.abs(car._sideOffset) + Math.abs(car._yawOffset)) < .005) {
    car.lat = car.crashYaw = car._sideOffset = car._yawOffset = 0;
    return;
  }
  // A series of side contacts must not push a lane follower into a parallel
  // stream. Reserve space for the end of the bumper as the chassis turns.
  const margin = Math.max(.1, (laneWidth - car.width) * .5 - .035);
  const reach = Math.abs(car._sideOffset) + car.length * Math.abs(car._yawOffset) * .5;
  if (reach > margin) {
    const scale = margin / reach;
    car._sideOffset *= scale;
    car._yawOffset *= scale;
    car.lat *= scale;
    car.crashYaw *= scale;
  }
  car.x += Math.cos(car.heading) * car._sideOffset;
  car.z += Math.sin(car.heading) * car._sideOffset;
  car.heading += car._yawOffset;
}
