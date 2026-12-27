// Getting in and out of a car, as drawn. The driver has the wheel and the walker has their feet from the first
// frame (roam.js enterVehicle, exitVehicle): this only shows the body catching up, and gives way at once when the
// car pulls off.
import { VEHICLES, seatPosition } from './vehicle.js';
import { BESIDE } from './bike-pose.js';
import { riderOf } from './bike-ride.js';

const SIT_IN = 0.5, STEP_OUT = 0.4, SHUT = 0.3;
const RUN = 5.5; // m/s round to the door
const PULLED_OFF = 2.5; // m/s
const LEG_OVER = 0.7, LEG_BACK = 0.5; // a bike, s
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/** [along, across] of a world point in the car's frame, across positive to its right. */
function carFrame(v, x, z) {
  const c = Math.cos(v.heading), s = Math.sin(v.heading), dx = x - v.x, dz = z - v.z;
  return [dx * s - dz * c, dx * c + dz * s];
}

/** A sports car's cushion: the legs go out ahead rather than down. */
export const lowSeat = (kind) => VEHICLES[kind].seatHeight < 0.4;

/**
 * Start getting in from `at` [x, y, z]: round to the nearer front door, then hips first onto the seat. A rider
 * (`place` above 0, ride-along.js) goes to the door by their own seat, front or back.
 */
export function getIn(v, at, time, place = 0) {
  const [along, across] = carFrame(v, at[0], at[2]);
  const [sx, , sz] = seatPosition(v, place), seat = carFrame(v, sx, sz);
  const side = place ? (seat[1] < -0.1 || (seat[1] < 0.1 && across < 0) ? -1 : 1) : across < 0 ? -1 : 1;
  const { width, bike } = VEHICLES[v.kind], sill = side * (bike ? BESIDE : width / 2 + 0.34), door = seat[0] - (bike ? 0 : 0.1);
  const walk = Math.min(0.42, Math.hypot(along - door, across - sill) / RUN);
  return { car: v, vehicle: v.id, out: false, start: time, walk, until: time + walk + SIT_IN + SHUT, ground: at[1],
    from: [along, across], door, sill, seat, side, place };
}

/** Start stepping out toward where the walker already stands. */
export function getOut(v, walker, time, place = 0) {
  const [, across] = carFrame(v, walker.x, walker.z), [sx, sy, sz] = seatPosition(v, place);
  return { car: v, vehicle: null, out: true, start: time, walk: 0, until: time + STEP_OUT + SHUT, seat: [sx, sy, sz],
    side: across < 0 ? -1 : 1, place };
}

/**
 * The body at `time`: fields to spread into People.add (`board` runs 0 standing to 1 seated), or null once it is
 * in the seat or on its own feet. `walker` is the avatar, for getting out.
 */
export function boardingPose(m, time, walker) {
  const t = time - m.start, v = m.car;
  if (VEHICLES[v.kind].bike) return legOver(m, t, time, walker);
  if (m.out) {
    const e = 1 - smooth(t / STEP_OUT);
    if (e <= 0) return null;
    return { x: lerp(walker.x, m.seat[0], e), y: lerp(walker.y, m.seat[1], e), z: lerp(walker.z, m.seat[2], e),
      anim: 'walk', floorAt: null, body: null, board: e, boardSide: m.side, lowSeat: lowSeat(v.kind),
      ...(!VEHICLES[v.kind].openCabin && e > 0.96 ? { hidden: true } : null) };
  }
  if (t >= m.walk + SIT_IN || Math.abs(v.speed) > PULLED_OFF) return null;
  const round = m.walk ? clamp(t / m.walk) : 1, e = smooth((t - m.walk) / SIT_IN);
  const open = VEHICLES[v.kind].openCabin;
  // Clear of the corner first, then along to the door; a closed car's body sits down inside the door it came by.
  const across = lerp(lerp(m.from[1], m.sill, clamp(round * 1.6)), open ? m.seat[1] : m.side * Math.abs(m.seat[1]), e);
  const along = lerp(lerp(m.from[0], m.door, round), m.seat[0], e);
  const c = Math.cos(v.heading), s = Math.sin(v.heading);
  return { x: v.x + along * s + across * c, z: v.z - along * c + across * s, y: lerp(lerp(m.ground, v.y, round), v.y + VEHICLES[v.kind].seatHeight, e),
    heading: v.heading, anim: 'walk', board: e, boardSide: m.side, lowSeat: lowSeat(v.kind), hidden: !open && e > 0.96 };
}

/** Onto a bike or off it: walk to its side, take the bars, a leg over the back; the other way round to get off. */
function legOver(m, t, time, walker) {
  const v = m.car, c = Math.cos(v.heading), s = Math.sin(v.heading), rider = riderOf(v, m.place);
  const beside = (along, across) => ({ x: v.x + along * s + across * c, z: v.z - along * c + across * s, y: v.y, heading: v.heading, anim: 'walk', floorAt: null, body: null });
  if (m.out) {
    if (t < LEG_BACK) return { ...rider.ride(v, time, 1 - t / LEG_BACK, m.side), floorAt: null, body: null };
    const e = smooth((t - LEG_BACK) / 0.25);
    if (e >= 1) return null;
    const from = beside(carFrame(v, m.seat[0], m.seat[2])[0], m.side * BESIDE);
    return { ...from, x: lerp(from.x, walker.x, e), y: walker.y, z: lerp(from.z, walker.z, e) };
  }
  if (t < m.walk) {
    const round = clamp(t / m.walk);
    return { ...beside(lerp(m.from[0], m.door, round), lerp(m.from[1], m.sill, clamp(round * 1.6))), y: lerp(m.ground, v.y, round) };
  }
  // Riding off hurries the leg over instead of cutting to the saddle.
  const on = 1 - (1 - clamp((t - m.walk) / LEG_OVER)) * (1 - clamp(Math.abs(v.speed) / PULLED_OFF));
  return on < 1 ? rider.ride(v, time, on, m.side) : null;
}

/** How far that door stands open, as VehicleViews takes it, or undefined. */
export function boardingDoor(m, id, time) {
  if (!m || m.car.id !== id || time >= m.until) return undefined;
  const t = time - m.start, swing = m.out ? 0.14 : Math.max(0.16, m.walk), done = m.out ? STEP_OUT : m.walk + SIT_IN;
  const pulledOff = clamp((Math.abs(m.car.speed) - PULLED_OFF) / 3);
  const amount = smooth(Math.min(t / swing, 1 - (t - done) / SHUT)) * (1 - pulledOff);
  const door = (m.place > 1 ? 2 : 0) + (m.side < 0 ? 0 : 1);
  return [0, 1, 2, 3].map((n) => (n === door ? amount : 0));
}

/** Whether the driver's seat is still empty while its driver gets in. */
export const stillOutside = (m, id, time) => !!m && !m.out && !m.place && m.car.id === id && boardingPose(m, time)?.hidden === false;
