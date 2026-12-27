// Free-roam rules that need no browser: the local player's mode machine, choosing what E / Y /
// the interact button acts on, third-person camera maths, mapping keyboard, gamepad and touch to
// one intent, vehicle controls, health, getting out of vehicles and respawning.
// Pure: no DOM, no three.js, no clock. Imports only other pure modules.
import { applyDamage, fallDamage, vehicleHitDamage, MAX_HEALTH } from './combat.js';
import { packPlayer } from './roam-sync.js';
import { storefrontFor } from './storefronts.js';
import { VEHICLES, vehicleTrim } from './vehicle.js';

/** Player modes, in wire order (roam-sync MODES). */
export const MODES = Object.freeze(['foot', 'vehicle', 'swim', 'interior', 'golf', 'down']);
export const MODE_CODE = Object.freeze(Object.fromEntries(MODES.map((m, i) => [m, i])));

/** Which mode may follow which. Golfers can only walk off the course; the downed only get up. */
const NEXT = {
  foot: new Set(['vehicle', 'swim', 'interior', 'golf', 'down']),
  swim: new Set(['foot', 'down']),
  vehicle: new Set(['foot', 'swim', 'down']),
  interior: new Set(['foot', 'golf', 'down']),
  golf: new Set(['foot']),
  down: new Set(['foot']),
};

/** Seconds spent down (fading out) before the respawn. */
export const DOWN_TIME = 3.0;
/** Seconds after the last hurt before health starts coming back, and how fast (per second). */
export const REGEN_DELAY = 4.2;
export const REGEN_RATE = 12;

/** How close (metres) the player must be to use each kind of target. Vehicles: from the body's outline. */
export const REACH = Object.freeze({ vehicle: 1.8, door: 2.2, golf: 3, exit: 1.2 });
const PRIORITY = { mission: -3, 'street-event': -1, roadside: 0, shelter: 0, activity: 0, golf: 0, range: 0, putting: 0, exit: 0, register: 0, armory: 0, ride: 0, vehicle: 1, door: 2 };

export const MOUSE_SENS = 0.0025; // rad per pixel
export const TOUCH_SENS = 0.006; // rad per pixel
export const PAD_LOOK = [2.8, 1.8]; // rad/s at full right-stick tilt (yaw, pitch)
export const WHEEL_SENS = 0.0025; // log-distance per wheel pixel

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

// ---------- player and modes ----------

/**
 * The local player. `x, y, z` are always world coordinates (inside a building they are its door);
 * `local` holds the position inside an interior.
 */
export function newPlayer({ pos: [x, z], heading = 0, name = 'Player' } = { pos: [0, 0] }) {
  return {
    name, mode: 'foot', x, y: 0, z, heading, anim: 'idle', health: MAX_HEALTH, protected: false, armed: false,
    vehicleId: null, seat: null, sinceHurt: 99, downFor: 0, fade: 0, interior: null,
  };
}

export function canTransition(from, to) {
  return NEXT[from]?.has(to) ?? false;
}

/**
 * Change mode if the rules allow it. Leaving a vehicle clears the seat; golf sets `protected`
 * for the whole round. Returns false and changes nothing when refused.
 * @param {object} p player
 * @param {string} to mode
 * @param {{vehicleId?: string, seat?: number, interior?: *}} [patch]
 */
export function transition(p, to, patch = {}) {
  if (!canTransition(p.mode, to)) return false;
  const from = p.mode;
  p.mode = to;
  if (to === 'vehicle') {
    p.vehicleId = patch.vehicleId ?? null;
    p.seat = patch.seat ?? 0;
    p.anim = 'sit';
  } else {
    p.vehicleId = null;
    p.seat = null;
  }
  if (to === 'interior') p.interior = patch.interior ?? p.interior;
  else if (from === 'interior' && to !== 'golf') p.interior = null;
  p.protected = to === 'golf';
  if (to === 'down') { p.anim = 'down'; p.downFor = 0; p.fade = 0; }
  if (to === 'foot' || to === 'interior') { if (p.anim === 'sit' || p.anim === 'down' || p.anim === 'swing') p.anim = 'idle'; }
  if (to === 'swim') p.anim = 'swim';
  return true;
}

/** Back on foot at full health at [x, z, heading]. Refused (false) during a golf round. */
export function respawn(p, [x, z, heading]) {
  if (p.mode === 'golf') return false;
  Object.assign(p, {
    mode: 'foot', x, z, heading, health: MAX_HEALTH, vehicleId: null, seat: null, anim: 'idle', downFor: 0, fade: 0,
    protected: false, interior: null, sinceHurt: 99,
  });
  return true;
}

export function golfAllowed(p) {
  return (p.mode === 'foot' || p.mode === 'interior') && p.health > 0;
}

/** A live invitation can move an available player to the course from their current activity. */
export function golfTravelAllowed(p) {
  return golfAllowed(p) || ((p.mode === 'vehicle' || p.mode === 'swim') && p.health > 0);
}

// ---------- interaction ----------

/** Distance from a point to a vehicle's footprint ({x, z, heading, length, width}); 0 inside. */
export function distToBox(v, px, pz) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const dx = px - v.x;
  const dz = pz - v.z;
  const a = dx * fx + dz * fz;
  const c = dx * -fz + dz * fx;
  const ea = Math.max(0, Math.abs(a) - v.length / 2);
  const ec = Math.max(0, Math.abs(c) - v.width / 2);
  return Math.hypot(ea, ec);
}

const LABELS = {
  house: 'house', garage: 'garage', shed: 'shed', apartments: 'apartments', commercial: 'shop', industrial: 'building',
  civic: 'building', clubhouse: 'clubhouse', school: 'school', church: 'church', hospital: 'hospital',
};

export function buildingLabel(b) {
  return storefrontFor(b)?.name ?? (b?.venueName || b?.venue || LABELS[b?.kind] || 'building');
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function promptFor(c) {
  switch (c.kind) {
    case 'vehicle': {
      const name = vehicleTrim(c.vehicleKind, c.trimId ?? c.id)?.name ?? VEHICLES[c.vehicleKind]?.name;
      return name ? `${VEHICLES[c.vehicleKind].bike ? 'Ride' : 'Drive'} ${name}` : c.vehicleKind === 'heli' ? 'Fly' : 'Get in';
    }
    case 'door': return c.allowed === false ? `${cap(c.label ?? 'building')} is closed` : `Enter ${c.label ?? 'building'}`;
    case 'golf': return c.label ?? 'Play golf';
    case 'range':
    case 'putting': return c.label;
    case 'exit': return 'Leave';
    case 'pedestrian': return 'Rob pedestrian';
    case 'register': return c.label;
    case 'armory': return 'Shop for weapons';
    case 'elevator':
    case 'activity':
    case 'shelter':
    case 'roadside': case 'street-event':
    case 'moonlight':
    case 'boat':
    case 'plane':
    case 'train': // train-roam.js
    case 'ride': // ride-along.js
    case 'mission': return c.label;
    default: return '';
  }
}

/**
 * What the interact control acts on right now, or null.
 * @param {object} p player (mode, x, z; in an interior pass candidates in its local frame and p.local)
 * @param {Array<{kind: 'vehicle'|'door'|'golf'|'range'|'putting'|'exit'|'register'|'armory'|'mission'|'elevator'|'roadside'|'moonlight'|'boat', id: *, x: number, z: number, reach?: number,
 *   heading?: number, length?: number, width?: number, vehicleKind?: string, label?: string, allowed?: boolean}>} candidates
 * @param {number} [viewYaw] horizontal camera angle in radians
 * @param {string} [leave] what leaving the vehicle is called: 'Get off' on a bike
 * @returns {{kind, id, prompt, allowed, target}|null}
 */
export function pickInteraction(p, candidates, viewYaw, leave = 'Get out') {
  if (p.mode === 'vehicle') return { kind: 'exit-vehicle', id: p.vehicleId, prompt: leave, allowed: true, target: null };
  if (p.mode !== 'foot' && p.mode !== 'interior') return null;
  const px = p.mode === 'interior' && p.local ? p.local[0] : p.x;
  const pz = p.mode === 'interior' && p.local ? p.local[1] : p.z;
  let best = null;
  let bestKey = Infinity;
  let facing = null, facingKey = Infinity;
  const useView = p.mode === 'foot' && finite(viewYaw);
  const fx = useView ? Math.sin(viewYaw) : 0, fz = useView ? -Math.cos(viewYaw) : 0;
  for (const c of candidates ?? []) {
    if (!c || !finite(c.x) || !finite(c.z)) continue;
    const indoor = c.kind === 'register' || c.kind === 'armory' || c.kind === 'activity' || c.kind === 'elevator';
    if (p.mode === 'interior' ? (c.kind !== 'exit' && c.kind !== 'golf' && !indoor) : indoor) continue;
    const d = c.kind === 'vehicle' ? distToBox(c, px, pz) : Math.hypot(c.x - px, c.z - pz);
    if (d > (c.reach ?? REACH[c.kind] ?? 2)) continue;
    const key = d + (PRIORITY[c.kind] ?? 3) * 0.75;
    if (key < bestKey) { bestKey = key; best = c; }
    if (useView && c.kind === 'vehicle' && key < facingKey) {
      const dx = c.x - px, dz = c.z - pz;
      if (dx * fx + dz * fz > .5 * Math.hypot(dx, dz)) { facingKey = key; facing = c; }
    }
  }
  if (!best) return null;
  // Between adjacent bays the closest door can be just behind the player.
  // Break close vehicle ties only after resolving all other prompt priorities.
  if (best.kind === 'vehicle' && facing && facingKey <= bestKey + .55 &&
      (best.x - px) * fx + (best.z - pz) * fz < 0) best = facing;
  return { kind: best.kind, id: best.id, prompt: promptFor(best), allowed: best.allowed !== false, target: best };
}

/** The prompt line with the key for the device in use ('keys' | 'pad' | 'touch'). */
export function promptLine(target, device) {
  if (!target?.prompt) return '';
  if (device === 'pad') return `Y  ${target.prompt}`;
  if (device === 'touch') return target.prompt;
  return `E  ${target.prompt}`;
}

// ---------- input ----------

export function neutralIntent() {
  return {
    forward: 0, strafe: 0, dpadSteer: 0, run: false, walk: false, jump: false, jumpHeld: false, crouch: false, handbrake: false, horn: false, greet: false, camera: false, beams: false, interact: false, pause: false,
    lookX: 0, lookY: 0, zoom: 0, throttle: 0, brake: 0, roll: 0, device: null,
    aim: false, fire: false, firePressed: false, reload: false, weaponNext: 0, weaponSlot: 0,
    driveAim: false, driveFire: false, driveFirePressed: false, // shooting from a vehicle seat
  };
}

const EMPTY = new Set();

/**
 * Merge keyboard and mouse, a gamepad and touch controls into one intent for this frame.
 * @param {{keys?: Set<string>, pressed?: Set<string>, look?: {dx, dy}, wheel?: number,
 *   pad?: object|null, padPressed?: Set<string>,
 *   touch?: {stick: {x, y}, look: {dx, dy}, held: Set<string>, pressed: Set<string>}|null}} src
 *   keys/pressed are KeyboardEvent codes held / newly pressed; look is mouse movement in pixels;
 *   wheel is wheel pixels (+ away from the scene); pad is a readPad() state, padPressed its new presses;
 *   touch held/pressed use 'run', 'jump', 'crouch', 'gas', 'brake', 'handbrake', 'horn', 'camera', 'beams', 'interact', 'pause', 'fire', 'aim', 'reload', 'weapon';
 *   weaponWheel is mouse-wheel notches meant for weapon switching (the caller decides when the wheel switches).
 * @param {number} dt seconds this intent covers (for stick look rates)
 */
export function intentFrom(src = {}, dt = 0) {
  const i = neutralIntent();
  const k = src.keys ?? EMPTY;
  const kp = src.pressed ?? EMPTY;
  const has = (...codes) => codes.some((c) => k.has(c));
  const hit = (...codes) => codes.some((c) => kp.has(c));
  const keyForward = Number(has('KeyW', 'ArrowUp'));
  const keyReverse = Number(has('KeyS', 'ArrowDown'));
  let fwd = keyForward - keyReverse;
  let str = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  // Stick Y is for walking or helicopter pitch. Road vehicles steer with X and use keys or pedals for speed.
  i.driveForward = keyForward;
  i.driveReverse = keyReverse;
  i.run = has('ShiftLeft', 'ShiftRight');
  i.walk = has('AltLeft', 'AltRight');
  i.jumpHeld = has('Space');
  i.jump = hit('Space');
  i.crouch = hit('KeyC'); // on foot; in a car C is the right-turn signal (roam.js)
  i.horn = hit('KeyB');
  i.greet = hit('KeyH');
  i.camera = hit('KeyV');
  i.beams = hit('KeyL');
  i.interact = hit('KeyE', 'KeyF');
  i.pause = hit('Escape', 'KeyP');
  i.lookX = (src.look?.dx ?? 0) * MOUSE_SENS;
  i.lookY = (src.look?.dy ?? 0) * MOUSE_SENS;
  i.zoom = (src.wheel ?? 0) * WHEEL_SENS;
  // Combat: right mouse aims, left mouse fires (held and the new press), R reloads, 1-4 pick a slot,
  // and wheel notches (src.weaponWheel, + toward you) cycle weapons.
  i.aim = has('Mouse2');
  i.fire = has('Mouse0');
  i.firePressed = hit('Mouse0');
  i.reload = hit('KeyR');
  for (let n = 1; n <= 8; n++) if (hit(`Digit${n}`, `Numpad${n}`)) i.weaponSlot = n; // the wheel's categories (combat.js CATEGORIES)
  i.weaponNext = Math.sign(src.weaponWheel ?? 0);
  // From a vehicle seat the mouse buttons still aim and fire; a pad uses the bumpers (triggers drive).
  i.driveAim = i.aim;
  i.driveFire = i.fire;
  i.driveFirePressed = i.firePressed;
  const keysActive = k.size > 0 || kp.size > 0 || i.lookX !== 0 || i.lookY !== 0 || i.zoom !== 0 || i.weaponNext !== 0;

  let padActive = false;
  const pad = src.pad;
  if (pad) {
    const pp = src.padPressed ?? EMPTY;
    fwd += -(pad.ly ?? 0);
    str += pad.lx ?? 0;
    if (!pad.lx) i.dpadSteer = Number(!!pad.right) - Number(!!pad.left);
    i.lookX += (pad.rx ?? 0) * PAD_LOOK[0] * dt;
    i.lookY += (pad.ry ?? 0) * PAD_LOOK[1] * dt;
    i.run ||= !!pad.b;
    i.jumpHeld ||= !!pad.a;
    i.jump ||= pp.has('a');
    i.horn ||= pp.has('l3');
    i.crouch ||= pp.has('l3');
    i.greet ||= pp.has('left');
    i.camera ||= pp.has('r3');
    i.beams ||= pp.has('back');
    i.interact ||= pp.has('y');
    i.pause ||= pp.has('start');
    i.throttle = Math.max(i.throttle, pad.rt ?? 0);
    i.brake = Math.max(i.brake, pad.lt ?? 0);
    i.roll += (pad.rb ? 1 : 0) - (pad.lb ? 1 : 0);
    // On foot the triggers aim and fire, X reloads and the bumpers cycle weapons.
    i.aim ||= (pad.lt ?? 0) > 0.5;
    i.fire ||= (pad.rt ?? 0) > 0.5;
    i.firePressed ||= pp.has('rt');
    i.driveAim ||= !!pad.lb;
    i.driveFire ||= !!pad.rb;
    i.driveFirePressed ||= pp.has('rb');
    i.reload ||= pp.has('x');
    if (pp.has('rb')) i.weaponNext = 1;
    else if (pp.has('lb')) i.weaponNext = -1;
    if (pp.has('up')) i.zoom -= 0.25;
    if (pp.has('down')) i.zoom += 0.25;
    padActive = Math.abs(pad.lx) + Math.abs(pad.ly) + Math.abs(pad.rx) + Math.abs(pad.ry) > 0 || pad.lt > 0.05 || pad.rt > 0.05
      || i.dpadSteer !== 0 || pp.size > 0 || ['a', 'b', 'x', 'y', 'lb', 'rb', 'start'].some((b) => pad[b]);
  }

  let touchActive = false;
  const t = src.touch;
  if (t) {
    const held = t.held ?? EMPTY;
    const tp = t.pressed ?? EMPTY;
    fwd += -(t.stick?.y ?? 0);
    str += t.stick?.x ?? 0;
    i.lookX += (t.look?.dx ?? 0) * TOUCH_SENS;
    i.lookY += (t.look?.dy ?? 0) * TOUCH_SENS;
    i.run ||= held.has('run');
    i.jumpHeld ||= held.has('jump');
    i.jump ||= tp.has('jump');
    i.crouch ||= tp.has('crouch');
    i.handbrake = held.has('handbrake');
    i.horn ||= tp.has('horn');
    i.camera ||= tp.has('camera');
    i.beams ||= tp.has('beams');
    i.interact ||= tp.has('interact');
    i.pause ||= tp.has('pause');
    i.fire ||= held.has('fire');
    i.firePressed ||= tp.has('fire');
    i.aim ||= held.has('aim');
    i.driveAim ||= held.has('aim');
    i.driveFire ||= held.has('fire');
    i.driveFirePressed ||= tp.has('fire');
    i.reload ||= tp.has('reload');
    if (tp.has('weapon')) i.weaponNext = 1;
    if (held.has('gas')) i.throttle = 1;
    if (held.has('brake')) i.brake = 1;
    touchActive = Math.abs(t.stick?.x ?? 0) + Math.abs(t.stick?.y ?? 0) > 0 || held.size > 0 || tp.size > 0
      || (t.look?.dx ?? 0) !== 0 || (t.look?.dy ?? 0) !== 0;
  }

  // Each axis on its own (W + D drives at full throttle and full lock); walking clamps the length
  // itself (avatar.js moveFromInput).
  i.forward = clamp(fwd, -1, 1);
  i.strafe = clamp(str, -1, 1);
  i.roll = clamp(i.roll, -1, 1);
  i.device = touchActive ? 'touch' : padActive ? 'pad' : keysActive ? 'keys' : null;
  return i;
}

/** Road vehicle and cart controls for vehicle.js vehicleStep. */
export function driveControl(i) {
  // Scripted intents can use the signed forward axis directly, as before.
  const forward = i.driveForward ?? i.forward ?? 0;
  const gas = clamp(Math.max(forward, i.throttle ?? 0), 0, 1);
  const reverse = clamp(Math.max(i.driveReverse ?? -forward, i.brake ?? 0), 0, 1);
  // The reverse control slows a moving car before backing up. Both pedals hold the brakes.
  const brake = gas > 0.01 && reverse > 0.01;
  const throttle = reverse > 0.01 ? (brake ? 0 : -reverse) : gas;
  return {
    throttle,
    steer: clamp(i.strafe || i.dpadSteer || 0, -1, 1),
    brake,
    handbrake: !!(i.handbrake || i.jumpHeld),
  };
}

/** Helicopter controls for vehicle.js heliStep. */
export function heliControl(i) {
  return {
    lift: clamp((i.jumpHeld ? 1 : 0) + i.throttle - (i.run ? 1 : 0) - i.brake, -1, 1),
    pitch: clamp(i.forward, -1, 1),
    roll: clamp(i.roll, -1, 1),
    yaw: clamp(i.strafe, -1, 1),
    assist: true, // vehicle.js ASSIST: it hovers when let go and sets down softly
  };
}

// ---------- camera ----------

/**
 * Where an orbit camera sits relative to what it looks at: behind the look direction `yaw`
 * (heading convention), raised by `pitch`, `dist` metres away.
 * @returns {[number, number, number]}
 */
export function orbitOffset(yaw, pitch, dist) {
  const c = Math.cos(pitch) * dist;
  return [-Math.sin(yaw) * c, Math.sin(pitch) * dist, Math.cos(yaw) * c];
}

/**
 * How far along `offset` from `focus` the camera can go before it would be inside something.
 * @param {[number, number, number]} focus
 * @param {[number, number, number]} offset full-distance offset (from orbitOffset)
 * @param {(x: number, y: number, z: number) => boolean} solidAt true inside ground, walls or roofs
 * @returns {number} metres, at most |offset|
 */
export function cameraDistance(focus, offset, solidAt, { step = 0.15, margin = 0.25, min = 0.5 } = {}) {
  const len = Math.hypot(offset[0], offset[1], offset[2]);
  if (!(len > 0)) return 0;
  const ux = offset[0] / len;
  const uy = offset[1] / len;
  const uz = offset[2] / len;
  for (let d = step; d < len + step; d += step) {
    const t = Math.min(d, len);
    if (solidAt(focus[0] + ux * t, focus[1] + uy * t, focus[2] + uz * t)) return Math.max(Math.min(min, len), t - margin);
  }
  return len;
}

/** The over-the-shoulder aim camera's pivot: `side` metres to the right of `focus` for a yaw. */
export function shoulderPoint(focus, yaw, side) {
  return [focus[0] + Math.cos(yaw) * side, focus[1], focus[2] + Math.sin(yaw) * side];
}

/** Wheel / pinch zoom: `zoom` is a log step (+ further away). */
export function zoomDist(dist, zoom, min, max) {
  return clamp(dist * Math.exp(zoom), min, max);
}

export function clampPitch(p, lo = -0.4, hi = 1.3) {
  return clamp(p, lo, hi);
}

/**
 * Chase camera: once the player has not looked around for a second and the vehicle is moving,
 * swing the camera yaw back behind the vehicle (the short way round).
 * @param {number} yaw current camera yaw @param {number} target vehicle heading
 * @param {number} idle seconds since the player last looked @param {number} dt @param {number} speed m/s
 */
export function chaseYaw(yaw, target, idle, dt, speed) {
  if (idle < 1 || Math.abs(speed) < 1.5) return yaw;
  const d = wrap(target - yaw);
  return wrap(yaw + d * (1 - Math.exp(-2.5 * dt)));
}

// ---------- health ----------

/** Take damage (none while protected). Returns {health, down}. */
export function hurt(p, amount) {
  const before = p.health;
  const r = applyDamage(p, amount);
  if (r.health < before) p.sinceHurt = 0;
  return r;
}

/** Damage for the landing an avatar has just made (avatar.impact and avatar.air from avatarStep). */
export function landingDamage(a) {
  if (!(a?.impact > 0)) return 0;
  return fallDamage(a.air ?? 0, a.impact);
}

/** Damage to the people inside from this step's vehicle hits; hitting a person costs the driver nothing. */
export function crashDamage(hits) {
  let total = 0;
  for (const h of hits ?? []) {
    if (h.kind === 'body') continue;
    // A single crash can touch several adjacent colliders in one simulation tick.
    const change = Number.isFinite(h.absorbed) ? h.absorbed : h.speed;
    total = Math.max(total, vehicleHitDamage(change) * (h.kind === 'ground' ? 0.6 : 0.35));
  }
  return Math.min(MAX_HEALTH, total);
}

export function regen(p, dt) {
  p.sinceHurt = (p.sinceHurt ?? 0) + dt;
  if (p.mode === 'down' || p.health <= 0 || p.health >= MAX_HEALTH) return;
  const over = p.sinceHurt - REGEN_DELAY;
  if (over <= 0) return;
  p.health = Math.min(MAX_HEALTH, p.health + REGEN_RATE * Math.min(dt, over));
}

/** Advance the down state; true when it is time to respawn. `fade` goes 0..1 for the screen. */
export function stepDown(p, dt) {
  p.downFor += dt;
  p.fade = clamp(p.downFor / DOWN_TIME, 0, 1);
  return p.downFor >= DOWN_TIME - 1e-9;
}

// ---------- never trapped ----------

/**
 * Places to stand on getting out of a vehicle ({x, z, heading, length, width}): the driver's
 * (left) door, the other door, behind, in front, then rings out to 12 m.
 * @returns {Array<[number, number]>}
 */
export function exitSpots(v) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const rx = Math.cos(v.heading);
  const rz = Math.sin(v.heading);
  const side = v.width / 2 + 1.1;
  const end = v.length / 2 + 1.2;
  const out = [
    [v.x - rx * side, v.z - rz * side], [v.x + rx * side, v.z + rz * side],
    [v.x - fx * end, v.z - fz * end], [v.x + fx * end, v.z + fz * end],
  ];
  for (let r = Math.max(side, end) + 1; r <= 12; r += 1.5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      out.push([v.x + Math.cos(a) * r, v.z + Math.sin(a) * r]);
    }
  }
  return out;
}

/** The first free exit spot; the driver's door when everything is blocked (the avatar pushes itself out). */
export function chooseExit(v, blocked) {
  const spots = exitSpots(v);
  return spots.find(([x, z]) => !blocked(x, z)) ?? spots[0];
}

/**
 * The verge of the nearest road: [x, z, heading along the road], or null if no road is within
 * `maxDist`. Prefers the side the player is on; skips a blocked side; the road itself when both are.
 * @param {Array<{width?: number, pts: number[][]}>} roads
 */
export function nearestRoadSpot(roads, x, z, blocked, maxDist = 400) {
  let best = null;
  let bestD = maxDist;
  for (const r of roads ?? []) {
    const pts = r.pts ?? [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      if (!(len2 > 0)) continue;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
      const qx = ax + dx * t;
      const qz = az + dz * t;
      const d = Math.hypot(x - qx, z - qz);
      if (d < bestD) { bestD = d; best = { qx, qz, dx, dz, width: r.width ?? 6 }; }
    }
  }
  if (!best) return null;
  const l = Math.hypot(best.dx, best.dz);
  const ux = best.dx / l;
  const uz = best.dz / l;
  const heading = Math.atan2(ux, -uz);
  const off = best.width / 2 + 1.2;
  // Normal pointing to the player's side first.
  let nx = -uz;
  let nz = ux;
  if ((x - best.qx) * nx + (z - best.qz) * nz < 0) { nx = -nx; nz = -nz; }
  for (const s of [1, -1]) {
    const px = best.qx + nx * off * s;
    const pz = best.qz + nz * off * s;
    if (!blocked(px, pz)) return [px, pz, heading];
  }
  return [best.qx, best.qz, heading];
}

// ---------- wire and helpers ----------

/** The local player in the plan's wire shape `[x, y, z, heading, mode, anim, vehicleId, seat, health, flags]`. */
export function wireState(p) {
  return packPlayer({ ...p, mode: MODE_CODE[p.mode] ?? 0 });
}

/** Small fast repeatable random numbers in [0, 1). */
export function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function speedText(mps) {
  return `${Math.round(Math.abs(mps) * 2.23694)} mph`;
}
