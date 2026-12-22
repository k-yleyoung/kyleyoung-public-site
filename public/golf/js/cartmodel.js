// Golf-cart vehicle model, obstacle rules and auto-drive routing. Pure: no DOM, no three.js.
//
// Coordinates are metres, X east, Y up, Z south. A heading h points along [sin h, 0, -cos h]:
// 0 is north, +pi/2 east, and steering right increases it.
import { SURFACE } from './config.js';
import { nearEntranceRail } from './green-hills-frontage.js';
import { surfaceCode } from './surface-tiles.js';

/** Cart dimensions (metres, radians) and speed limits (m/s). */
export const CART = Object.freeze({
  length: 2.4, width: 1.2, wheelbase: 1.7, maxSteer: 0.58,
  topSpeed: 14.4, fairwaySpeed: 11.4, roughSpeed: 7.8, maxSpeed: 15.6, reverseSpeed: 3.2,
  accel: 5, roughAccel: 3.1, brake: 9.4, reverseAccel: 2.1, taper: 1,
  engineBrake: 1.55, roughDrag: 0.9, overSpeed: 4.4, slopePull: 0.3,
  steerLat: 5.3, steerRate: 2, steerReturn: 2.8,
});

const G = 9.81;
const MAX_DT = 0.25;
const SUB_DT = 1 / 60;
const HALF_W = CART.width / 2;
const PROBE = 1.05; // surface probes in front of and behind the centre
const CAPSULE = CART.length / 2 - HALF_W; // the cart is a capsule of radius HALF_W for trees

const NO_GO = new Uint8Array(256);
for (const s of [SURFACE.WATER, SURFACE.BUILDING, SURFACE.GREEN, SURFACE.SAND, SURFACE.TEE, SURFACE.OB]) NO_GO[s] = 1;
const FAST = new Uint8Array(256);
for (const s of [SURFACE.PATH, SURFACE.ROAD, SURFACE.FAIRWAY, SURFACE.FRINGE]) FAST[s] = 1;

const trunkRadius = (h) => 0.07 + 0.016 * h;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * A new cart at rest. Its y, pitch and roll are filled in from the ground by `settle` or the first `cartStep`.
 * @param {[number, number]} pos [x, z]
 * @param {number} heading radians, 0 = north, +pi/2 = east
 * @returns {{x:number, z:number, y:number, heading:number, speed:number, pitch:number, roll:number, steer:number}}
 *   speed is signed (negative when reversing); steer is the front-wheel angle in radians (+ right);
 *   pitch is positive nose up; roll is positive when the left side is higher than the right.
 */
export function newCart([x, z], heading = 0) {
  return { x, z, y: 0, heading, speed: 0, pitch: 0, roll: 0, steer: 0 };
}

/**
 * Put a cart on the ground: y from the height under its centre, pitch and roll from the heights under its wheels.
 * @param {object} cart from newCart
 * @param {import('./world.js').World} world
 * @returns {object} the same cart
 */
export function settle(cart, world) {
  const fx = Math.sin(cart.heading);
  const fz = -Math.cos(cart.heading);
  const rx = -fz; // right-hand side
  const rz = fx;
  const hw = CART.wheelbase / 2;
  const ht = 0.5; // half the wheel track
  const front = world.heightAt(cart.x + fx * hw, cart.z + fz * hw);
  const rear = world.heightAt(cart.x - fx * hw, cart.z - fz * hw);
  const right = world.heightAt(cart.x + rx * ht, cart.z + rz * ht);
  const left = world.heightAt(cart.x - rx * ht, cart.z - rz * ht);
  cart.y = world.heightAt(cart.x, cart.z);
  cart.pitch = Math.atan2(front - rear, CART.wheelbase);
  cart.roll = Math.atan2(left - right, 2 * ht);
  return cart;
}

// ---------- obstacles ----------

const treeCache = new WeakMap();

/** Bucket the trees on a 4 m grid so trunk queries touch only a few of them. */
function treeIndex(world) {
  let idx = treeCache.get(world);
  if (idx) return idx;
  const t = world.trees ?? new Float32Array(0);
  const n = Math.floor(t.length / 5);
  const b = world.bounds;
  const cell = 4;
  const nx = Math.max(1, Math.ceil((b.maxX - b.minX) / cell) + 1);
  const nz = Math.max(1, Math.ceil((b.maxZ - b.minZ) / cell) + 1);
  const key = (x, z) => clamp(Math.floor((z - b.minZ) / cell), 0, nz - 1) * nx + clamp(Math.floor((x - b.minX) / cell), 0, nx - 1);
  const start = new Int32Array(nx * nz + 1);
  let maxR = 0;
  for (let i = 0; i < n; i++) {
    start[key(t[i * 5], t[i * 5 + 1]) + 1]++;
    maxR = Math.max(maxR, trunkRadius(t[i * 5 + 2]));
  }
  for (let k = 0; k < nx * nz; k++) start[k + 1] += start[k];
  const fill = start.slice(0, nx * nz);
  const items = new Int32Array(n);
  for (let i = 0; i < n; i++) items[fill[key(t[i * 5], t[i * 5 + 1])]++] = i;
  idx = { t, cell, nx, nz, x0: b.minX, z0: b.minZ, start, items, maxR };
  treeCache.set(world, idx);
  return idx;
}

/** True when a trunk, grown by `pad`, touches the segment a-b. */
function trunkOnSegment(world, ax, az, bx, bz, pad) {
  const idx = treeIndex(world);
  if (idx.items.length === 0) return false;
  const reach = pad + idx.maxR;
  const i0 = clamp(Math.floor((Math.min(ax, bx) - reach - idx.x0) / idx.cell), 0, idx.nx - 1);
  const i1 = clamp(Math.floor((Math.max(ax, bx) + reach - idx.x0) / idx.cell), 0, idx.nx - 1);
  const j0 = clamp(Math.floor((Math.min(az, bz) - reach - idx.z0) / idx.cell), 0, idx.nz - 1);
  const j1 = clamp(Math.floor((Math.max(az, bz) + reach - idx.z0) / idx.cell), 0, idx.nz - 1);
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const { t, items, start, nx } = idx;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      for (let m = start[k]; m < start[k + 1]; m++) {
        const o = items[m] * 5;
        const tx = t[o];
        const tz = t[o + 1];
        const u = l2 > 0 ? clamp(((tx - ax) * dx + (tz - az) * dz) / l2, 0, 1) : 0;
        const ex = ax + u * dx - tx;
        const ez = az + u * dz - tz;
        const r = trunkRadius(t[o + 2]) + pad;
        if (ex * ex + ez * ez < r * r) return true;
      }
    }
  }
  return false;
}

/**
 * Whether a cart centred at (x, z) would be somewhere it may not go: water, a building, a green, a bunker,
 * a tee, outside the modelled world, or within half a cart's width of a tree trunk.
 * @param {import('./world.js').World} world
 * @param {number} x
 * @param {number} z
 * @returns {boolean}
 */
export function isBlocked(world, x, z) {
  return blockedGround(world, x, z) || trunkOnSegment(world, x, z, x, z, HALF_W);
}

function blockedGround(world, x, z) {
  return NO_GO[world.surfaceAt(x, z)] === 1 || nearEntranceRail(world.course, x, z, HALF_W);
}

/** How many parts of a cart pose are blocked: front, centre and rear surface probes, and trunks along the body. */
function poseScore(world, x, z, heading) {
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  let n = Number(blockedGround(world, x, z));
  n += Number(blockedGround(world, x + fx * PROBE, z + fz * PROBE));
  n += Number(blockedGround(world, x - fx * PROBE, z - fz * PROBE));
  if (trunkOnSegment(world, x - fx * CAPSULE, z - fz * CAPSULE, x + fx * CAPSULE, z + fz * CAPSULE, HALF_W)) n += 1;
  return n;
}

/** Check the footprint along the first few metres a parked cart would drive. */
export function cartCanPullForward(world, x, z, heading) {
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  for (const d of [0, 2, 4]) if (poseScore(world, x + fx * d, z + fz * d, heading)) return false;
  return true;
}

// ---------- driving ----------

/** Largest front-wheel angle at a speed, so cornering stays gentle. */
function steerLimit(speed) {
  const v2 = speed * speed;
  return v2 < 1e-6 ? CART.maxSteer : Math.min(CART.maxSteer, Math.atan((CART.steerLat * CART.wheelbase) / v2));
}

function topSpeedOn(code) {
  if (code === SURFACE.FAIRWAY || code === SURFACE.FRINGE) return CART.fairwaySpeed;
  if (FAST[code]) return CART.topSpeed;
  return code === SURFACE.ROUGH ? CART.roughSpeed : CART.roughSpeed * 0.6;
}

/** Both carts share the motor and surface governor. Town driving can supply tire grip factors for wet surfaces. */
export function cartSpeedStep(speed, input, code, grade, h, speedShare = 1, driveGrip = 1, brakeGrip = 1) {
  const throttle = clamp(Number(input.throttle) || 0, -1, 1);
  const rough = !FAST[code];
  const top = topSpeedOn(code) * speedShare;
  const pull = -G * CART.slopePull * (grade / Math.sqrt(1 + grade * grade));
  let v = speed;
  const brake = CART.brake * brakeGrip;
  if (input.brake) {
    v = v > 0 ? Math.max(0, v - brake * h) : Math.min(0, v + brake * h);
  } else if (throttle > 0.01) {
    if (v < -0.05) {
      const decel = CART.engineBrake + (brake - CART.engineBrake) * throttle;
      v = Math.min(0, v + decel * h);
    } else {
      const cap = clamp(top * (1 - 2 * grade), 0.35 * top, CART.maxSpeed) * throttle;
      if (v < cap) {
        const a = (rough ? CART.roughAccel : CART.accel) * driveGrip * throttle * Math.min(1, (cap - v) / CART.taper) + Math.min(0, pull);
        v = Math.min(cap, v + a * h);
      } else {
        v = Math.max(cap, v - CART.overSpeed * h);
      }
    }
  } else if (throttle < -0.01) {
    if (v > 0.05) {
      const decel = CART.engineBrake + (brake * 0.8 - CART.engineBrake) * -throttle;
      v = Math.max(0, v - decel * h);
    } else {
      const cap = -CART.reverseSpeed * -throttle;
      if (v > cap) v = Math.max(cap, v - CART.reverseAccel * driveGrip * -throttle * Math.min(1, (v - cap) / CART.taper) * h);
      else v = Math.min(cap, v + CART.overSpeed * h);
    }
  } else {
    // Coasting: motor drag, plus a little of the slope; carts hold still when nearly stopped.
    const drag = CART.engineBrake + (rough ? CART.roughDrag : 0);
    if (Math.abs(v) < 0.15 && Math.abs(pull) < drag) v = 0;
    else {
      const next = v + (pull - Math.sign(v) * drag) * h;
      v = Math.sign(next) !== Math.sign(v) && v !== 0 ? 0 : next;
    }
  }
  if (speedShare < 1 && Math.abs(v) > top) v -= Math.sign(v) * Math.min(Math.abs(v) - top, 5 * h);
  return clamp(v, -CART.reverseSpeed, CART.maxSpeed);
}

function substep(cart, input, world, h) {
  const steerIn = clamp(Number(input.steer) || 0, -1, 1);
  const code = world.surfaceAt(cart.x, cart.z);
  const fx = Math.sin(cart.heading), fz = -Math.cos(cart.heading), half = CART.wheelbase / 2;
  const grade = (world.heightAt(cart.x + fx*half, cart.z + fz*half)
    - world.heightAt(cart.x - fx*half, cart.z - fz*half)) / CART.wheelbase;
  const v = cartSpeedStep(cart.speed, input, code, grade, h);

  // Steering eases toward the input, which is scaled to what is safe at this speed.
  const target = steerIn * steerLimit(Math.abs(v));
  const rate = (steerIn === 0 ? CART.steerReturn : CART.steerRate) * h;
  cart.steer += clamp(target - cart.steer, -rate, rate);

  // Bicycle model, midpoint integration.
  const yawRate = (v * Math.tan(cart.steer)) / CART.wheelbase;
  const mid = cart.heading + yawRate * h * 0.5;
  const nx = cart.x + v * h * Math.sin(mid);
  const nz = cart.z - v * h * Math.cos(mid);
  const nh = cart.heading + yawRate * h;

  const here = poseScore(world, cart.x, cart.z, cart.heading);
  const centreFree = !isBlocked(world, cart.x, cart.z);
  const ok = (x, z, hd) => {
    if (centreFree && isBlocked(world, x, z)) return false;
    const s = poseScore(world, x, z, hd);
    return s === 0 || (here > 0 && s <= here);
  };

  if (ok(nx, nz, nh)) {
    cart.x = nx;
    cart.z = nz;
    cart.heading = nh;
    cart.speed = v;
    return;
  }
  // Blocked: slide along whichever axis is free, turning a little to follow the obstacle; otherwise stop.
  let best = null;
  for (const [x, z, hd] of [[nx, cart.z, nh], [cart.x, nz, nh], [nx, cart.z, cart.heading], [cart.x, nz, cart.heading]]) {
    const d = Math.hypot(x - cart.x, z - cart.z);
    if (d > 1e-5 && (!best || d > best.d + 1e-9) && ok(x, z, hd)) best = { x, z, hd, d };
  }
  if (!best) {
    cart.speed = 0;
    return;
  }
  const along = Math.atan2(best.x - cart.x, -(best.z - cart.z)) + (v < 0 ? Math.PI : 0);
  const turn = Math.atan2(Math.sin(along - best.hd), Math.cos(along - best.hd));
  const aligned = best.hd + clamp(turn, -1.5 * h, 1.5 * h);
  cart.x = best.x;
  cart.z = best.z;
  cart.heading = ok(best.x, best.z, aligned) ? aligned : best.hd;
  cart.speed = v * Math.max(0, 1 - 4 * h);
}

/**
 * Advance a cart. Mutates and returns the same object.
 * @param {object} cart from newCart
 * @param {{throttle:number, steer:number, brake?:boolean}} input throttle -1..1 (negative reverses),
 *   steer -1..1 (+ = right), brake
 * @param {import('./world.js').World} world
 * @param {number} dt seconds; values above 0.25 s are clamped, and the step is split into 1/60 s pieces
 * @returns {object} the cart
 */
export function cartStep(cart, input, world, dt) {
  cart.braking = !!input?.brake || cart.speed * (input?.throttle || 0) < -0.05;
  const total = clamp(Number.isFinite(dt) ? dt : 0, 0, MAX_DT);
  const n = Math.max(1, Math.ceil(total / SUB_DT - 1e-9));
  const h = total / n;
  if (h > 0) for (let i = 0; i < n; i++) substep(cart, input ?? {}, world, h);
  cart.heading = Math.atan2(Math.sin(cart.heading), Math.cos(cart.heading));
  return settle(cart, world);
}

// ---------- finding places ----------

/** Nearest 0.5 m surface cell centre within maxRadius that satisfies `pred`, or null. */
function nearestCell(world, x, z, maxRadius, pred) {
  const s = world.course.surface;
  const ci = Math.floor((x - s.x0) / s.cell);
  const cj = Math.floor((z - s.z0) / s.cell);
  const maxR = Math.ceil(maxRadius / s.cell);
  let best = null;
  let bestD = Infinity;
  for (let r = 0; r <= maxR; r++) {
    if ((r - 1) * s.cell > bestD) break;
    for (let dj = -r; dj <= r; dj++) {
      const edge = dj === -r || dj === r;
      for (let di = -r; di <= r; di += edge ? 1 : 2 * r) {
        const i = ci + di;
        const j = cj + dj;
        if (i < 0 || j < 0 || i >= s.w || j >= s.h) {
          if (r === 0) break;
          continue;
        }
        const px = s.x0 + (i + 0.5) * s.cell;
        const pz = s.z0 + (j + 0.5) * s.cell;
        const d = Math.hypot(px - x, pz - z);
        if (d < bestD && d <= maxRadius && pred(surfaceCode(world.surface, j * s.w + i), px, pz)) {
          best = [px, pz];
          bestD = d;
        }
        if (r === 0) break;
      }
    }
  }
  return best;
}

/** A spot a cart can sit on with a little room round it. */
function roomy(world, x, z) {
  const m = 0.7;
  return !isBlocked(world, x, z) && !isBlocked(world, x + m, z) && !isBlocked(world, x - m, z)
    && !isBlocked(world, x, z + m) && !isBlocked(world, x, z - m);
}

/**
 * The nearest cart-path cell centre to a point (for "Reset cart"); falls back to the nearest fairway, then to any
 * drivable spot. Returns null when nothing drivable lies within maxRadius.
 * @param {import('./world.js').World} world
 * @param {[number, number]} pos [x, z]
 * @param {number} [maxRadius=200] metres
 * @returns {[number, number] | null}
 */
export function nearestPath(world, [x, z], maxRadius = 200) {
  return nearestCell(world, x, z, maxRadius, (code, px, pz) => code === SURFACE.PATH && roomy(world, px, pz))
    ?? nearestCell(world, x, z, maxRadius, (code, px, pz) => code === SURFACE.FAIRWAY && roomy(world, px, pz))
    ?? nearestCell(world, x, z, maxRadius, (code, px, pz) => !NO_GO[code] && roomy(world, px, pz));
}

// ---------- routing ----------

const GRID = 3; // metres per routing cell
const CLEAR = 1.75; // a routing cell is open only when nothing is blocked within this of its centre
const COST = new Float32Array(256).fill(2.6); // rough and anything unlisted
COST[SURFACE.PATH] = 1;
COST[SURFACE.ROAD] = 1.4;
COST[SURFACE.FAIRWAY] = 1.5;
COST[SURFACE.FRINGE] = 1.6;
const OFF_PROPERTY = 1.5; // extra cost per metre in other people's yards

const gridCache = new WeakMap();

/** Coarse routing grid: per-cell cost per metre, Infinity where a cart cannot go. Cached per world. */
function routeGrid(world) {
  let g = gridCache.get(world);
  if (g) return g;
  const b = world.bounds;
  const s = world.course.surface;
  // Keep the same routing cells when an atlas extension changes the world bounds.
  const base = world.course.westBounds ?? b;
  const x0 = base.minX + Math.ceil((b.minX - base.minX) / GRID) * GRID;
  const z0 = base.minZ + Math.ceil((b.minZ - base.minZ) / GRID) * GRID;
  const nx = Math.floor((b.maxX - x0) / GRID);
  const nz = Math.floor((b.maxZ - z0) / GRID);
  const cost = new Float32Array(nx * nz);
  const pathy = new Uint8Array(nx * nz);
  const surf = world.surface;
  const sub = GRID / s.cell;
  // Property mask by scanline, one row of routing cells at a time.
  const boundary = world.course.boundary;
  const inside = new Uint8Array(nx * nz).fill(boundary && boundary.length > 2 ? 0 : 1);
  if (boundary && boundary.length > 2) {
    for (let j = 0; j < nz; j++) {
      const cz = z0 + (j + 0.5) * GRID;
      const xs = [];
      for (let p = 0, q = boundary.length - 1; p < boundary.length; q = p++) {
        const [x1, z1] = boundary[p];
        const [x2, z2] = boundary[q];
        if ((z1 > cz) !== (z2 > cz)) xs.push(x1 + ((cz - z1) * (x2 - x1)) / (z2 - z1));
      }
      xs.sort((a, c) => a - c);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - x0) / GRID - 0.5));
        const i1 = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / GRID - 0.5));
        for (let i = i0; i <= i1; i++) inside[j * nx + i] = 1;
      }
    }
  }
  const counts = new Float32Array(256);
  for (let j = 0; j < nz; j++) {
    const cz = z0 + (j + 0.5) * GRID;
    const fj0 = Math.floor((cz - CLEAR - s.z0) / s.cell);
    const fj1 = Math.floor((cz + CLEAR - s.z0) / s.cell - 1e-9);
    const cj0 = Math.floor((cz - GRID / 2 - s.z0) / s.cell);
    for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * GRID;
      const fi0 = Math.floor((cx - CLEAR - s.x0) / s.cell);
      const fi1 = Math.floor((cx + CLEAR - s.x0) / s.cell - 1e-9);
      const ci0 = Math.floor((cx - GRID / 2 - s.x0) / s.cell);
      let blocked = fi0 < 0 || fj0 < 0 || fi1 >= s.w || fj1 >= s.h;
      for (let fj = fj0; fj <= fj1 && !blocked; fj++) {
        const row = fj * s.w;
        for (let fi = fi0; fi <= fi1; fi++) if (NO_GO[surfaceCode(surf, row + fi)]) { blocked = true; break; }
      }
      const c = j * nx + i;
      if (blocked) { cost[c] = Infinity; continue; }
      // Cheapest surface covering at least a fifth of the cell sets its cost.
      counts.fill(0);
      for (let fj = cj0; fj < cj0 + sub; fj++) for (let fi = ci0; fi < ci0 + sub; fi++) counts[surfaceCode(surf, fj * s.w + fi)]++;
      let best = COST[SURFACE.ROUGH];
      for (let code = 0; code < 16; code++) if (counts[code] >= sub * sub * 0.2 && COST[code] < best) best = COST[code];
      cost[c] = best + (inside[c] ? 0 : OFF_PROPERTY);
      if (counts[SURFACE.PATH] >= sub * sub * 0.2) pathy[c] = 1;
    }
  }
  // Trees: close every cell whose clearance square a trunk (plus half a cart) reaches into.
  const t = world.trees ?? new Float32Array(0);
  for (let k = 0; k + 4 < t.length; k += 5) {
    const r = trunkRadius(t[k + 2]) + HALF_W + CLEAR - GRID / 2;
    const i0 = Math.max(0, Math.floor((t[k] - r - x0) / GRID));
    const i1 = Math.min(nx - 1, Math.floor((t[k] + r - x0) / GRID));
    const j0 = Math.max(0, Math.floor((t[k + 1] - r - z0) / GRID));
    const j1 = Math.min(nz - 1, Math.floor((t[k + 1] + r - z0) / GRID));
    const rr = trunkRadius(t[k + 2]) + HALF_W;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = x0 + (i + 0.5) * GRID;
        const cz = z0 + (j + 0.5) * GRID;
        const dx = Math.max(0, Math.abs(t[k] - cx) - CLEAR);
        const dz = Math.max(0, Math.abs(t[k + 1] - cz) - CLEAR);
        if (dx * dx + dz * dz < rr * rr) cost[j * nx + i] = Infinity;
      }
    }
  }
  const n = nx * nz;
  g = {
    nx, nz, x0, z0, cost, pathy,
    g: new Float64Array(n), came: new Int32Array(n), stamp: new Uint32Array(n), closed: new Uint32Array(n), gen: 0,
    heap: new Int32Array(n + 16), heapF: new Float64Array(n + 16),
  };
  gridCache.set(world, g);
  return g;
}

const cellOf = (g, x, z) => {
  const i = Math.floor((x - g.x0) / GRID);
  const j = Math.floor((z - g.z0) / GRID);
  return i < 0 || j < 0 || i >= g.nx || j >= g.nz ? -1 : j * g.nx + i;
};
const centreOf = (g, c) => [g.x0 + ((c % g.nx) + 0.5) * GRID, g.z0 + (Math.floor(c / g.nx) + 0.5) * GRID];

/** Nearest open routing cell to a point, searching outwards up to `rings` cells. */
function nearestOpenCell(g, x, z, rings = 40) {
  const ci = clamp(Math.floor((x - g.x0) / GRID), 0, g.nx - 1);
  const cj = clamp(Math.floor((z - g.z0) / GRID), 0, g.nz - 1);
  let best = -1;
  let bestD = Infinity;
  for (let r = 0; r <= rings; r++) {
    if ((r - 1) * GRID > bestD) break;
    for (let j = cj - r; j <= cj + r; j++) {
      for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
        const c = j * g.nx + i;
        if (g.cost[c] === Infinity) continue;
        const [px, pz] = centreOf(g, c);
        const d = Math.hypot(px - x, pz - z);
        if (d < bestD) { bestD = d; best = c; }
      }
    }
  }
  return best;
}

/**
 * Walk the routing cells a segment passes through. Returns the cost of driving it, or Infinity if it crosses a
 * closed cell.
 */
function segmentCost(g, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(len / (GRID * 0.25)));
  let total = 0;
  let prev = -2;
  for (let k = 0; k <= n; k++) {
    const x = ax + ((bx - ax) * k) / n;
    const z = az + ((bz - az) * k) / n;
    const c = cellOf(g, x, z);
    if (c < 0 || g.cost[c] === Infinity) return Infinity;
    if (prev >= 0 && c !== prev && (c % g.nx) !== (prev % g.nx) && Math.floor(c / g.nx) !== Math.floor(prev / g.nx)) {
      // Diagonal step between samples: both corner cells must be open too.
      const a = Math.floor(prev / g.nx) * g.nx + (c % g.nx);
      const d = Math.floor(c / g.nx) * g.nx + (prev % g.nx);
      if (g.cost[a] === Infinity || g.cost[d] === Infinity) return Infinity;
    }
    prev = c;
    if (k > 0) total += (g.cost[c] * len) / n;
  }
  return total;
}

/** Fine check that the cart's centre line, and a little either side, stays clear. */
function clearLine(world, ax, az, bx, bz, side = 0.6) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(len / 0.5));
  const px = len > 0 ? -(bz - az) / len : 0;
  const pz = len > 0 ? (bx - ax) / len : 0;
  for (let k = 0; k <= n; k++) {
    const x = ax + ((bx - ax) * k) / n;
    const z = az + ((bz - az) * k) / n;
    if (isBlocked(world, x, z)) return false;
    if (side > 0 && (isBlocked(world, x + px * side, z + pz * side) || isBlocked(world, x - px * side, z - pz * side))) return false;
  }
  return true;
}

/** Join the routing grid through short, clear approaches when the closest cell is isolated. */
function nearbyGridStarts(world, g, [x, z]) {
  const ci = Math.floor((x - g.x0) / GRID);
  const cj = Math.floor((z - g.z0) / GRID);
  const starts = [];
  for (let j = Math.max(0, cj - 2); j <= Math.min(g.nz - 1, cj + 2); j++) {
    for (let i = Math.max(0, ci - 2); i <= Math.min(g.nx - 1, ci + 2); i++) {
      const cell = j * g.nx + i;
      if (g.cost[cell] === Infinity) continue;
      const [px, pz] = centreOf(g, cell);
      const distance = Math.hypot(px - x, pz - z);
      if (distance <= 7 && clearLine(world, x, z, px, pz, 0.5)) starts.push([cell, distance * g.cost[cell]]);
    }
  }
  return starts;
}

/** A* to the destination or the reachable cell nearest it. Starts carry their cost to join the grid. */
function astar(g, starts, e) {
  const { nx, cost, came, stamp, closed } = g;
  let { heap, heapF } = g;
  const gs = g.g;
  g.gen = (g.gen + 1) >>> 0 || 1;
  const gen = g.gen;
  const ex = e % nx;
  const ez = Math.floor(e / nx);
  const hOf = (c) => {
    const dx = Math.abs((c % nx) - ex);
    const dz = Math.abs(Math.floor(c / nx) - ez);
    return GRID * (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz));
  };
  let size = 0;
  const push = (c, f) => {
    if (size === heap.length) {
      const h2 = new Int32Array(heap.length * 2);
      const f2 = new Float64Array(heap.length * 2);
      h2.set(heap);
      f2.set(heapF);
      g.heap = heap = h2;
      g.heapF = heapF = f2;
    }
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heap[i] = heap[p];
      heapF[i] = heapF[p];
      i = p;
    }
    heap[i] = c;
    heapF[i] = f;
  };
  const pop = () => {
    const top = heap[0];
    const lc = heap[--size];
    const lf = heapF[size];
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= size) break;
      if (m + 1 < size && heapF[m + 1] < heapF[m]) m++;
      if (heapF[m] >= lf) break;
      heap[i] = heap[m];
      heapF[i] = heapF[m];
      i = m;
    }
    heap[i] = lc;
    heapF[i] = lf;
    return top;
  };
  let nearest = starts[0][0];
  let nearestH = hOf(nearest);
  for (const [cell, joinCost] of starts) {
    stamp[cell] = gen;
    gs[cell] = joinCost;
    came[cell] = -1;
    push(cell, joinCost + hOf(cell));
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (size > 0) {
    const c = pop();
    if (closed[c] === gen) continue;
    closed[c] = gen;
    const h = hOf(c);
    if (h < nearestH) { nearest = c; nearestH = h; }
    if (c === e) break;
    const ci = c % nx;
    const cj = Math.floor(c / nx);
    for (const [di, dj] of DIRS) {
      const i = ci + di;
      const j = cj + dj;
      if (i < 0 || j < 0 || i >= nx || j >= g.nz) continue;
      const nb = j * nx + i;
      if (cost[nb] === Infinity || closed[nb] === gen) continue;
      if (di !== 0 && dj !== 0 && (cost[cj * nx + i] === Infinity || cost[j * nx + ci] === Infinity)) continue;
      const step = (di !== 0 && dj !== 0 ? Math.SQRT2 : 1) * GRID * 0.5 * (cost[c] + cost[nb]);
      const ng = gs[c] + step;
      if (stamp[nb] !== gen || ng < gs[nb]) {
        stamp[nb] = gen;
        gs[nb] = ng;
        came[nb] = c;
        push(nb, ng + hOf(nb));
      }
    }
  }
  const chain = [];
  for (let c = closed[e] === gen ? e : nearest; c !== -1; c = came[c]) chain.push(c);
  return chain.reverse();
}

/** Drop points while the straight line between the survivors is open and no dearer than the way it replaces. */
function smooth(g, pts) {
  if (pts.length < 3) return pts;
  const seg = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + segmentCost(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = Math.min(pts.length - 1, i + 60);
    for (; j > i + 1; j--) {
      const c = segmentCost(g, pts[i][0], pts[i][1], pts[j][0], pts[j][1]);
      if (c <= seg[j] - seg[i] + 0.05) break;
    }
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/**
 * A drivable polyline from `from` to the drivable point nearest `to`, preferring cart paths, then fairways and
 * roads, over rough. A* on a 3 m grid (cached per world) with blocked surfaces and trees as obstacles.
 * The route starts at `from` when a cart can stand there, otherwise at the nearest spot where it can.
 * @param {import('./world.js').World} world
 * @param {[number, number]} from [x, z]
 * @param {[number, number]} to [x, z]
 * @returns {Array<[number, number]>} at least one point
 */
export function routeTo(world, from, to) {
  const g = routeGrid(world);
  // On a tee or green, join the nearby cart path before looking for open turf. A tiny pocket
  // between protected tee boxes can otherwise look like the nearest drivable starting point.
  const start = isBlocked(world, ...from)
    ? nearestCell(world, ...from, 12, (code, x, z) => code === SURFACE.PATH && roomy(world, x, z))
      ?? nearestCell(world, ...from, 40, (code, x, z) => roomy(world, x, z)) ?? from
    : from;
  const s = nearestOpenCell(g, start[0], start[1]);
  if (s < 0) return [start.slice()];
  const e0 = nearestOpenCell(g, to[0], to[1], 80);
  const e = e0 < 0 ? s : e0;
  let chain = astar(g, [[s, 0]], e);
  if (chain.length < 3 && chain.at(-1) !== e) {
    const starts = nearbyGridStarts(world, g, start);
    if (starts.some(([cell]) => cell !== s)) {
      const retry = astar(g, starts, e);
      const gap = ([x, z]) => Math.hypot(x - to[0], z - to[1]);
      if (gap(centreOf(g, retry.at(-1))) < gap(centreOf(g, chain.at(-1)))) chain = retry;
    }
  }
  const sc = centreOf(g, chain[0]);
  let pts = chain.map((c) => centreOf(g, c));
  // Pull points on path cells onto the painted path itself.
  for (let k = 1; k < pts.length - 1; k++) {
    if (!g.pathy[chain[k]]) continue;
    const p = nearestCell(world, pts[k][0], pts[k][1], GRID / 2, (code, x, z) => code === SURFACE.PATH && !isBlocked(world, x, z));
    if (p && segmentCost(g, pts[k - 1][0], pts[k - 1][1], p[0], p[1]) < Infinity) pts[k] = p;
  }
  pts = smooth(g, pts);
  // Join the real start and end to the grid route where the line is clear.
  if (Math.hypot(start[0] - sc[0], start[1] - sc[1]) > 0.01) {
    if (clearLine(world, start[0], start[1], pts[0][0], pts[0][1], 0)) {
      if (pts.length > 1 && clearLine(world, start[0], start[1], pts[1][0], pts[1][1], 0.6)) pts[0] = start.slice();
      else pts.unshift(start.slice());
    }
  }
  const last = pts[pts.length - 1];
  let end = null;
  if (!isBlocked(world, to[0], to[1]) && clearLine(world, last[0], last[1], to[0], to[1], 0)) end = [to[0], to[1]];
  else {
    const near = nearestCell(world, to[0], to[1], Math.hypot(to[0] - last[0], to[1] - last[1]) + 1, (code, x, z) => roomy(world, x, z));
    if (near && clearLine(world, last[0], last[1], near[0], near[1], 0)) end = near;
  }
  if (end && Math.hypot(end[0] - last[0], end[1] - last[1]) > 0.01) {
    const prev = pts[pts.length - 2];
    if (prev && pts.length > 2 && clearLine(world, prev[0], prev[1], end[0], end[1], 0.6)) pts[pts.length - 1] = end;
    else pts.push(end);
  }
  return pts.map((p) => [p[0], p[1]]);
}

const progress = new WeakMap();

/**
 * Pure-pursuit controller: the inputs that drive a cart along a route and bring it to a stop near its end.
 * Remembers its progress along each route (keyed by the route array), so pass the same array every frame.
 * @param {object} cart
 * @param {Array<[number, number]>} route from routeTo
 * @param {number} [lookAhead=5] metres, grown with speed
 * @param {number} [stopRadius=3] stopping tolerance in metres
 * @returns {{throttle:number, steer:number, brake:boolean, done:boolean}} done once parked near the end
 */
export function followRoute(cart, route, lookAhead = 5, stopRadius = 3) {
  const n = route.length;
  const end = route[n - 1];
  const toEnd = Math.hypot(end[0] - cart.x, end[1] - cart.z);
  const v = cart.speed;
  if (n < 2 || toEnd < stopRadius) {
    const stopped = Math.abs(v) < 0.3;
    return { throttle: 0, steer: 0, brake: true, done: stopped && toEnd < stopRadius };
  }
  let st = progress.get(route);
  if (!st) {
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    st = { k: 0, cum, reverse: false };
    progress.set(route, st);
  }
  const { cum } = st;
  // Closest point, searching a little way on from last time.
  let bestD = Infinity;
  let bestS = cum[st.k];
  let bestK = st.k;
  for (let k = st.k; k < Math.min(n - 1, st.k + 30); k++) {
    const [ax, az] = route[k];
    const [bx, bz] = route[k + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const u = l2 > 0 ? clamp(((cart.x - ax) * dx + (cart.z - az) * dz) / l2, 0, 1) : 0;
    const d = Math.hypot(ax + u * dx - cart.x, az + u * dz - cart.z);
    if (d < bestD - 1e-9) { bestD = d; bestS = cum[k] + u * Math.sqrt(l2); bestK = k; }
  }
  st.k = bestK;
  const total = cum[n - 1];
  const remaining = Math.max(total - bestS, toEnd);
  const look = lookAhead + 0.4 * Math.abs(v);
  const sT = Math.min(total, bestS + look);
  let k = bestK;
  while (k < n - 2 && cum[k + 1] < sT) k++;
  const segLen = cum[k + 1] - cum[k];
  const u = segLen > 0 ? clamp((sT - cum[k]) / segLen, 0, 1) : 1;
  const tx = route[k][0] + (route[k + 1][0] - route[k][0]) * u;
  const tz = route[k][1] + (route[k + 1][1] - route[k][1]) * u;
  const dx = tx - cart.x;
  const dz = tz - cart.z;
  const fwd = dx * Math.sin(cart.heading) - dz * Math.cos(cart.heading);
  const lat = dx * Math.cos(cart.heading) + dz * Math.sin(cart.heading);
  const dist = Math.max(1, Math.hypot(dx, dz));
  const alpha = Math.atan2(lat, fwd);
  // Back out when the route starts behind the cart. Separate thresholds prevent gear changes
  // from oscillating while the cart turns along the path.
  if (Math.abs(alpha) > 1.9) st.reverse = true;
  else if (Math.abs(alpha) < 1.13) st.reverse = false;
  const direction = st.reverse ? -1 : 1;
  const kappa = (2 * Math.sin(alpha)) / dist;
  const delta = Math.atan(kappa * CART.wheelbase);
  const steer = clamp(delta / steerLimit(Math.abs(v)), -1, 1);
  let vt = Math.min(CART.topSpeed, Math.sqrt(2 * 1.2 * Math.max(0, remaining - 1.5)), Math.sqrt(3 / Math.max(Math.abs(kappa), 1e-3)));
  if (st.reverse) vt = Math.min(vt, CART.reverseSpeed);
  if (Math.abs(fwd / dist) < 0.36) vt = Math.min(vt, 1.7);
  vt = Math.max(vt, remaining > 2 ? 0.8 : 0);
  let throttle = 0;
  let brake = false;
  const speed = v * direction;
  const cap = st.reverse ? CART.reverseSpeed : CART.topSpeed;
  if (speed < -0.2 || speed > vt + 1.2) brake = true;
  else if (speed < vt - 0.1) throttle = clamp(vt / cap + (vt - speed) * 0.5, 0.12, 1);
  else if (speed <= vt + 0.3) throttle = clamp(vt / cap, 0, 1);
  return { throttle: throttle * direction, steer, brake, done: false };
}
