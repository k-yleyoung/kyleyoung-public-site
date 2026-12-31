// The player on a motorcycle or bicycle: where roam.js, ride-along.js, vehicle-boarding.js and roam-net.js meet the riding
// rules (bike-dynamics.js) and the rider's body (bike-pose.js). Weight from every device, the first-person view, getting
// on and coming off.
import { cockpitFov } from './cockpit-view.js';
import { Rider } from './bike-pose.js';
import { BIKES, BIKE_SPECS, isBike } from './bike-designs.js';
import { lookOf } from './traffic-drivers.js';
import { newAvatar, knockAvatar } from './avatar.js';
import * as core from './roam-core.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NONE = new Set();

/**
 * The rider's weight, -1 back (lifts the front) to 1 forward (loads it, or lifts the rear on the brakes). Keys: hold X,
 * and S with it for forward. Sticks: up and down, past a wide dead zone so steering alone never does it.
 */
export function bikeWeight({ keys = NONE, pad = null, touch = null } = {}) {
  if (keys.has('KeyX')) return keys.has('KeyS') || keys.has('ArrowDown') ? 1 : -1;
  const stick = (x, y, dead) => (Math.abs(y) > dead && Math.abs(y) > Math.abs(x) ? -Math.sign(y) * Math.min(1, (Math.abs(y) - dead) / (0.92 - dead)) : 0);
  return stick(pad?.lx ?? 0, pad?.ly ?? 0, 0.45) || stick(touch?.stick?.x ?? 0, touch?.stick?.y ?? 0, 0.6);
}

/** How to lift the front wheel, in the words of the device in hand; '' for a bike that will not. */
export function bikeHint(spec, device) {
  if (spec?.pedals) return device === 'touch' ? 'Hold Turbo to sprint' : device === 'pad' ? 'Hold the turbo button to sprint' : 'Hold Shift to sprint';
  if (!(spec?.wheelie > 0.3)) return '';
  return device === 'touch' ? 'Pull the stick back to lift the front wheel' : device === 'pad' ? 'Left stick back lifts the front wheel, forward loads it'
    : 'Hold X to lift the front wheel, X and S to load it';
}

const riders = new WeakMap(); // vehicle -> [rider, passenger]
/** Whoever sits in that seat of a bike, kept between frames so the body moves smoothly. */
export function riderOf(v, seat = 0) {
  let both = riders.get(v);
  if (!both) riders.set(v, (both = []));
  return (both[seat] ??= new Rider(seat));
}

/** Place and pose of the person in a seat, as fields for people.add, or null for anything but a bike. */
export const onBike = (v, seat, time) => (v && isBike(v.kind) ? riderOf(v, seat).ride(v, time) : null);

/** Through the rider's eyes: the bars and hands in view, the horizon tipping with part of the lean. */
export function rideCamera(roam, v, dt, reduced) {
  const { cam, camera } = roam, eye = (roam._rideEye ??= [0, 0, 0]);
  riderOf(v, roam.player.seat ?? 0).sight(v, eye);
  if (roam.solidAt(eye[0], eye[1], eye[2])) return false;
  roam.updateMountedLook(!cam.hoodActive, dt);
  cam.hoodActive = true; // roam.js: a mounted view, put away like the hood's
  cam.fresh = cam.hideAvatar = false;
  cam.yaw = wrap(v.heading + cam.mountYaw);
  const pitch = reduced ? 0 : clamp(0.7 * (v.pitch ?? 0), -0.5, 0.6), tip = reduced ? 0 : 0.5 * (v.roll ?? 0) * Math.cos(cam.mountYaw);
  camera.position.set(eye[0], eye[1], eye[2]);
  camera.rotation.set(pitch - 0.21 - cam.mountPitch, -cam.yaw, -tip, 'YXZ');
  roam.setRoamFov(cockpitFov(camera.aspect, v.speed, reduced));
  return true;
}

const traffic = new WeakMap(); // traffic record -> how its bike is ridden
const FAR_RIDER = 150; // m: beyond it a rider is a pixel or two

/**
 * A motorcycle in the traffic is simulated flat along the road, as the cars are. Its slope, its lean, the turn of its bars
 * and a foot down at the lights are worked out here once a frame, for the body and the rider alike. Null for a car.
 */
export function trafficRide(roam, car) {
  if (!isBike(car.kind)) return null;
  const s = BIKE_SPECS[car.kind], time = roam.time, y = car.y ?? roam.world.heightAt(car.x, car.z);
  let q = traffic.get(car);
  if (!q) traffic.set(car, (q = { kind: car.kind, heading: car.heading, roll: 0, steer: 0, foot: 0, stand: 0, pitch: 0, shock: 0, time: -1 }));
  if (q.time === time) return q;
  q.rig = q;
  const dt = clamp(time - q.time, 0, 0.1), turned = wrap(car.heading - q.heading), speed = Math.max(0, car.speed || 0), ease = (rate) => 1 - Math.exp(-dt * rate);
  const yaw = dt > 0 && Math.abs(turned) < 0.4 ? turned / dt : 0, ridden = !car.driver && !car.abandoned, waits = ridden && speed < 0.8;
  q.foot += ((waits ? -1 : 0) - q.foot) * ease(8);
  q.stand += ((ridden ? 0 : 1) - q.stand) * ease(8);
  q.roll += ((ridden ? clamp(Math.atan(yaw * speed / 9.81), -0.8, 0.8) - (waits ? 0.055 : 0) : BIKES[car.kind].standLean) - q.roll) * ease(6);
  q.steer += (clamp(Math.atan(s.wheelbase * yaw / Math.max(speed, 1.5)), -s.maxSteer, s.maxSteer) - q.steer) * ease(8);
  const half = s.wheelbase / 2, dx = Math.sin(car.heading) * half, dz = -Math.cos(car.heading) * half;
  q.pitch = Math.atan2(roam.world.heightAt(car.x + dx, car.z + dz) - roam.world.heightAt(car.x - dx, car.z - dz), s.wheelbase);
  return Object.assign(q, { time, x: car.x, y, z: car.z, heading: car.heading, speed });
}

/** The riders of the bikes in the traffic near (x, z), and one being robbed of theirs. */
export function drawRiders(roam, people, x, z) {
  for (const c of roam.systems.traffic.cars) {
    if (!isBike(c.kind) || c.driver || c.abandoned || c.wrecked || Math.hypot(c.x - x, c.z - z) > FAR_RIDER) continue;
    people.add({ id: `rider:traffic:${c.id}`, t: roam.time, look: (c._look ??= lookOf(c.id)), ...onBike(trafficRide(roam, c), 0, roam.time) });
  }
  for (const [v, look] of roam.together?.race.field.riders() ?? NONE) { // in a street race
    if (Math.hypot(v.x - x, v.z - z) < FAR_RIDER) people.add({ id: `rider:${v.id}`, t: roam.time, look, ...onBike(v, 0, roam.time) });
  }
  roam.carTheft?.drawRider(people);
}

const pickups = new WeakMap(); // A remote rider can let go halfway through lifting a fallen bike.

/** Another player has got on: what it did while it stood here ends, and its stand, feet and cranks follow from how it moves. */
export function takenOver(v) {
  if (!isBike(v.kind)) return;
  if (v.fallen) pickups.set(v, { side: v.fallen, x: v.x, z: v.z });
  Object.assign(v, { stand: undefined, foot: undefined, crank: undefined, fork: 0, shock: 0, wheelie: 0, fallen: 0, unsettled: false });
}

/** Another player let go of a bike, or it has just appeared: only its roll came over the network. It falls or stands from there. */
export function leftAlone(v) {
  if (!isBike(v.kind)) return;
  const lean = Number.isFinite(v.roll) ? v.roll : 0, pickup = pickups.get(v);
  pickups.delete(v);
  // Match the lifting threshold in bike-dynamics. Settling back onto the same side is not another fall.
  const fallen = pickup && pickup.side * lean >= 0.1 && Math.abs(v.speed) < 0.6 &&
    Math.hypot(v.x - pickup.x, v.z - pickup.z) < 0.1 ? pickup.side : 0;
  Object.assign(v, { lean, leanRate: 0, stand: 0, fallen, unsettled: true });
}

/** Health lost in coming off at `speed` m/s: a scare and a few scrapes, never the end of the ride. */
export function spillDamage(why, speed) {
  const share = { crash: 0.8, nose: 0.7, landing: 0.6, loop: 0.5 }[why] ?? 0.3;
  return Math.round(Math.min(25, Math.max(0, speed - 4) * share));
}

/**
 * The rider has come off (`v.spill`): the bike goes on without them, and they fly, tumble and get up through the same
 * knockAvatar as anyone hit on foot. Works for the passenger too.
 */
export function throwRider(roam, v) {
  const p = roam.player, seat = p.seat ?? 0, at = riderOf(v, seat).ride(v, roam.time), why = v.spill, [vx, vy, vz] = v.flung ?? [0, 1, 0];
  const speed = Math.hypot(vx, vz);
  roam.indicators.clear();
  roam.highBeams = false;
  if (!seat) { v.driver = null; roam.circuit?.thrown?.(v.id); } // circuit.js: time to get back on
  const a = roam.avatar = newAvatar([at.x, at.z], v.heading, roam.env, v.y);
  if (!a.swimming) a.y = Math.max(a.y, at.y);
  core.transition(p, a.swimming ? 'swim' : 'foot');
  knockAvatar(a, [vx, vy, vz]);
  if (why === 'crash' || why === 'nose') a.sweep = -1; // over the bars, head first (avatar.js, tumble.js)
  roam.syncFromAvatar();
  roam.seatMotion = null;
  roam.touchingMe.add(v.id); // the bike sliding along beside its rider is not a second accident
  roam.cam.alignUntil = 0;
  roam.game.sound?.leave?.(v);
  roam.emit('exit', { vehicleId: v.id, kind: v.kind, thrown: why });
  const hurt = Math.min(spillDamage(why, speed), p.health - 10); // coming off never kills by itself
  if (hurt > 0) roam.damage(hurt, 'crash');
}
