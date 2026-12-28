// On-foot character controller: walking, running, jumping, falling, wading and swimming.
// Pure: no DOM, no three.js, no clock.
//
// Coordinates are metres, X east, Y up, Z south. A heading h points along [sin h, 0, -cos h]:
// 0 is north, +pi/2 east, and turning right increases it. The avatar's y is the soles of its feet.
//
// The controller moves through an Env rather than the World so the same code runs outdoors
// (worldEnv) and inside building interiors (an Env supplied by the interiors module).
import { SURFACE } from './config.js';
import { collisionBuildings } from './simpson-pavilions.js';
import { World, pointInPolygon } from './world.js';
import { SurfaceTiles } from './surface-tiles.js';
import { hypot } from './object-shape.js';
import { climbStep, planClimb } from './climb.js';
import { coverStep, enterCover, findCover } from './cover.js';

/** Body size (metres) and speeds (m/s; jump is the take-off speed). */
export const AVATAR = Object.freeze({ radius: 0.35, height: 1.8, walk: 2.45, run: 5.6, swim: 1.6, jump: 4.6, step: 0.45 });

const G = 9.81;
const TERMINAL = 50; // m/s, fastest fall
const RAMP = 0.15; // s: the reference for air control and steering across a slide
const ACCEL = 14; // m/s2 pushing off from a standstill
const ACCEL_FADE = 0.9; // 1/s: the push weakens as speed builds (walking pace in 0.2 s, a full run in 0.5 s)
const BRAKE = 14; // m/s2 slowing on the ground: a run stops in 0.4 s over about 1.1 m
const PLANT = 21; // m/s2 when a runner plants a foot to reverse
const PIVOT = 1.9; // rad: wanting to go this far from the way it is moving, faster than PIVOT_SPEED, stops first
const PIVOT_SPEED = 2.8; // m/s
const GRIP = 25; // m/s2 of sideways grip: how tightly a path can curve (about 4.5 rad/s at a run)
const SWIM_RAMP = 0.35; // s, the same in water
const AIR_CONTROL = 0.2; // share of the ground acceleration available in the air
const AIR_BRAKE = 31; // m/s2, scaled by AIR_CONTROL, when slowing or turning in the air
const MAX_SLOPE = 0.95; // tan of the steepest walkable slope (about 43.5 degrees)
const SLOPE_PROBE = 0.3; // m either side of the feet used to judge steepness
const SLIDE_MAX = 8; // m/s, fastest slide down a too-steep slope
const MAX_HSPEED = 12; // m/s, any horizontal motion
const MAX_KNOCK = 16; // m/s, horizontal speed of a body thrown by a vehicle or blast
const TURN_RATE = 12; // rad/s toward the direction of movement, standing or walking
const TURN_RUN = 7; // rad/s at a full run: the body follows its curving path
const LAND_HARD = 0.55; // landing severity (0 hop .. 1 about a 7 m drop) that ends in a roll or a deep crouch
const ROLL_SPEED = 2.2; // m/s across the ground that turns a hard landing into a forward roll
const ROLL_TIME = 0.75; // s
const KNOCK_FRICTION = 7.5; // m/s2 sliding and rolling along the ground (clothing on pavement or grass)
const KNOCK_BOUNCE = 0.28; // share of the downward speed a thrown body keeps as it bounces
const GET_UP = 1.15; // s from lying still to standing
const SWIM_DEPTH = 1.2; // water deeper than this is swum, shallower is waded
const FLOAT = 1.35; // a swimmer's feet hang this far below the surface (head above water)
const CLIMB_OUT = 0.6; // a swimmer can haul out onto ground up to this far above the water surface
const WADE_SLOW = 0.6; // speed lost wading at swimming depth (scaled down for shallower water)
const BUOYANCY = 3; // 1/s: vertical speed toward the floating height per metre away from it
const SINK_MAX = 2; // m/s, fastest vertical motion while swimming
const PUSH_OUT = 3; // m, furthest a stuck avatar is moved to free space
const SUB_DT = 1 / 60;
const MAX_DT = 1;

/**
 * How the player's own body answers the controls (`input.assist`): quicker off the mark, quicker to stop and turn
 * than the plain body above, a jump that comes down again, and presses that are kept for a moment.
 */
const FEEL = Object.freeze({
  accel: 34, fade: 2.4, least: 5, // m/s2 from a standstill, how it weakens with speed (1/s), and its least
  brake: 32, plant: 42, grip: 62, turn: 16, turnRun: 13, // m/s2 stopping, reversing and curving; rad/s
  leap: 6.3, rise: 17, drop: 22, // m/s off the ground and m/s2 up and down: 1.15 m high, 0.7 s in the air
  ask: 0.15, edge: 0.1, // s a jump pressed too early waits for the ground, and too late still counts after an edge
  flat: 11.8, flatRoll: 14, // m/s: a landing harder than this (7 m; 10 m rolling out of it) ends on the ground
  crouchWalk: 1.5, crouchRun: 2.9, crouchTime: 0.16,
  slideFrom: 7, slide: 9.8, slideDrag: 8.5, slideEnd: 3.4, slideTime: 0.85, slideTurn: 1.7,
  dodge: 7.8, dodgeEnd: 3.4, dodgeTime: 0.48, dodgeWait: 0.25,
});
/** Directions tried, in radians either side, to get round what is in the way: a wall at any angle, a corner's edge. */
const DEFLECT = [15, 30, 45, 60, 72].flatMap((d) => [d, -d]).map((d) => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]);

/** Something with a known top stops blocking, and can be stood on, from this far below it: stepping up, not teleporting. */
const EASE = 0.15;
/** Narrower than this and there is nothing to stand on: a fence, a net, a low wall's capping. */
const LEDGE = 0.24;

const trunkRadius = (h) => 0.07 + 0.016 * h;

/**
 * @typedef {object} Env What the controller needs to know about the space it moves through.
 * @property {(x: number, z: number) => number} floorAt height (m) of the walkable floor under a point
 * @property {(x: number, z: number, radius: number) => boolean} blocked true when a body of `radius`
 *   centred at the point overlaps anything solid (walls, trunks) or the edge of the space
 * @property {(x: number, z: number) => ({level: number, depth: number, kind: string}|null)} waterAt
 * @property {(x: number, z: number) => boolean} inBounds
 * @property {(x: number, z: number, radius: number, y: number) => number|null} [topAt] the highest solid the body
 *   overlaps, absolute metres: Infinity for what is never climbed (climb.js), null for nothing. Without it nothing is
 */

/**
 * @typedef {object} Avatar
 * @property {number} x
 * @property {number} y feet height, metres
 * @property {number} z
 * @property {number} vx m/s
 * @property {number} vy m/s, up positive
 * @property {number} vz m/s
 * @property {number} heading radians in (-pi, pi], the way the body faces
 * @property {boolean} onGround standing on the floor (also while sliding down a too-steep slope)
 * @property {boolean} swimming in water deeper than 1.2 m, or hauling out up a steep bank
 * @property {boolean} sliding on ground too steep to stand on, sliding down it
 * @property {'idle'|'walk'|'run'|'jump'|'fall'|'swim'|'down'} anim 'down' while knocked off its feet
 * @property {number} air seconds since leaving the ground; kept on the step that lands, 0 once standing
 * @property {number} impact downward speed (m/s) on the step it landed on solid floor, else 0; never set by water
 * @property {number|null} waterLevel surface height of the water last swum or waded in
 * @property {boolean} stuck true when it started a step inside something solid with no free spot within 3 m
 * @property {number} landing severity of the last landing, 0 (a hop) .. 1 (about a 7 m drop)
 * @property {number} recover seconds left absorbing that landing (slowed, no jumping)
 * @property {number} recoverFor the whole of that recovery, seconds
 * @property {boolean} rolling the recovery is a forward roll carrying the run's momentum
 * @property {boolean} knocked thrown off its feet (see knockAvatar): no control until it has got up
 * @property {number} knockT seconds since it was knocked
 * @property {number} knockSpeed launch speed, m/s
 * @property {number} knockX unit direction it was thrown, x
 * @property {number} knockZ unit direction it was thrown, z
 * @property {boolean} knockFront it was facing the blow (it tumbles forward; otherwise backward). While
 *   knocked, heading is the way the body squares up to the push
 * @property {number} knockHeading the heading held while knocked
 * @property {number} sweep how the throw turns the body (tumble.js): 1 the feet go first, below 0 the head does
 * @property {number} drop the downward speed it still has on hitting the ground, m/s
 * @property {number} restT seconds lying still after a knock
 * @property {number} rise 0..1 progress getting back up
 * @property {number} crouch 0 standing .. 1 crouched; `crouched` is what the player chose
 * @property {object|null} climb going over or onto something (climb.js); it takes no input meanwhile
 * @property {object|null} cover {nx, nz, high, peek, ..}: the back to something (cover.js). (nx, nz) points from it to
 *   the player; high: too tall to shoot over; peek: 0 hidden, -1 round its left end, 1 its right, 2 over it
 * @property {{t: number, T: number}|null} slide sliding on the ground out of a sprint
 * @property {{t: number, T: number, x: number, z: number}|null} dodge rolling aside (see dodgeAvatar)
 */

/**
 * A new avatar at rest.
 * @param {[number, number]} pos [x, z]
 * @param {number} [heading=0] radians, 0 = north, +pi/2 = east
 * @param {Env} [env] when given, the avatar is moved out of anything solid and placed on the floor,
 *   or floating if it starts in deep water; otherwise y is 0 until the first avatarStep lifts it to the floor
 * @returns {Avatar}
 */
export function newAvatar([x, z], heading = 0, env, elevation) {
  const a = {
    x, y: 0, z, vx: 0, vy: 0, vz: 0, heading, onGround: true, swimming: false, sliding: false,
    anim: 'idle', air: 0, impact: 0, waterLevel: null, stuck: false,
    landing: 0, recover: 0, recoverFor: 0, rolling: false,
    knocked: false, knockT: 0, knockSpeed: 0, knockX: 0, knockZ: 0, knockFront: false, knockHeading: 0, sweep: 1, drop: 0, restT: 0, rise: 0,
    jumpAsk: 0, edge: 0, leapY: null, leapExtra: 0, crouched: false, crouch: 0, slide: null, dodge: null, dodgeWait: 0, climb: null, cover: null,
  };
  if (env) {
    a.y = env.floorAt(x, z, elevation);
    pushOut(a, env);
    a.y = env.floorAt(a.x, a.z, elevation);
    const w = env.waterAt(a.x, a.z);
    if (w && w.depth > SWIM_DEPTH) {
      a.swimming = true;
      a.onGround = false;
      a.waterLevel = w.level;
      a.y = Math.max(a.y, w.level - FLOAT);
      a.anim = 'swim';
    }
  }
  return a;
}

/**
 * Turn stick or key input into a world-space move vector for avatarStep.
 * @param {{forward?: number, strafe?: number}} input forward -1..1 (+ away from the camera),
 *   strafe -1..1 (+ to the right)
 * @param {number} cameraHeading heading the camera looks along, radians
 * @returns {[number, number]} [x, z], length clamped to 1
 */
export function moveFromInput({ forward = 0, strafe = 0 } = {}, cameraHeading = 0) {
  const s = Math.sin(cameraHeading);
  const c = Math.cos(cameraHeading);
  let x = (forward || 0) * s + (strafe || 0) * c;
  let z = -(forward || 0) * c + (strafe || 0) * s;
  const l = hypot(x, z);
  if (l > 1) { x /= l; z /= l; }
  return [x, z];
}

/**
 * Adapt a World to the Env the controller moves through. `blocked` is true where any point of the
 * body circle is on a BUILDING cell or inside a building footprint, the body overlaps a tree trunk
 * (radius 0.07 + 0.016 * tree height), or any of it is outside the world.
 * @param {import('./world.js').World} world
 * @returns {Env}
 */
export function worldEnv(world) {
  const trees = world.trees ?? new Float32Array(0);
  let maxTrunk = 0;
  for (let n = 0; n + 4 < trees.length; n += 5) maxTrunk = Math.max(maxTrunk, trunkRadius(trees[n + 2]));
  const footprints = footprintIndex(collisionBuildings(world.course?.buildings ?? []));
  const buildingCells = cellTest(world);
  const ground = (x, z, y) => world.walkHeightAt?.(x, z, y) ?? world.heightAt(x, z, y);
  const trunkAt = (x, z, radius) => {
    if (!(maxTrunk > 0)) return false;
    for (const n of world.treesNear(x, z, radius + maxTrunk)) {
      const tx = trees[n * 5] - x;
      const tz = trees[n * 5 + 1] - z;
      const reach = radius + trunkRadius(trees[n * 5 + 2]);
      if (tx * tx + tz * tz < reach * reach) return true;
    }
    return false;
  };
  // The world is a rectangle, so its four axis points decide whether the whole body is inside.
  const outside = (x, z, r) => !world.inBounds(x, z) || !world.inBounds(x - r, z) || !world.inBounds(x + r, z) || !world.inBounds(x, z - r) || !world.inBounds(x, z + r);
  return {
    floorAt(x, z, y) {
      const floor = ground(x, z, y);
      return Number.isFinite(y) ? footprints.floor(x, z, y, floor) : floor;
    },
    topAt(x, z, radius, y) {
      if (outside(x, z, radius) || world.bridgeGuardAt?.(x, z, radius, y) || buildingCells(x, z, radius) || trunkAt(x, z, radius)) return Infinity;
      const top = footprints.top(x, z, radius);
      return top == null || (top !== Infinity && world.footprintGapAt?.(x, z, radius)) ? null : ground(x, z, y) + top;
    },
    waterAt: (x, z) => world.waterAt(x, z),
    inBounds: (x, z) => world.inBounds(x, z),
    blocked(x, z, radius, y) {
      if (outside(x, z, radius)) return true;
      // footprintGapAt (destruct-view.js): the body is only in a knocked-down yard fence panel's gap.
      if (world.bridgeGuardAt?.(x, z, radius, y) || (footprints.overlaps(x, z, radius, Number.isFinite(y) ? y + EASE - ground(x, z, y) : -Infinity) && !world.footprintGapAt?.(x, z, radius))) return true;
      if (buildingCells(x, z, radius)) return true;
      return trunkAt(x, z, radius);
    },
  };
}

/**
 * Building footprints bucketed on a 16 m grid, with an exact circle-polygon overlap test (sampling
 * the body's edge alone lets a wall corner slip between the samples). A solid with a `top` (its height above the
 * ground, metres) is only in the way below that, and carries a body when it is wide enough; a building has none.
 */
function footprintIndex(buildings) {
  const CELL = 16;
  const key = (i, j) => (i + 32768) * 65536 + (j + 32768);
  const buckets = new Map();
  const boxes = buildings.map((b) => {
    let x0 = Infinity; let z0 = Infinity; let x1 = -Infinity; let z1 = -Infinity;
    for (const [x, z] of b.poly) {
      x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
    }
    return [x0, z0, x1, z1];
  });
  boxes.forEach(([x0, z0, x1, z1], n) => {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(n);
      }
    }
  });
  const hits = (n, x, z, r) => {
    const [x0, z0, x1, z1] = boxes[n];
    if (x + r < x0 || x - r > x1 || z + r < z0 || z - r > z1) return false;
    const poly = buildings[n].poly;
    if (pointInPolygon(x, z, poly)) return true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if (segmentDist2(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]) < r * r) return true;
    }
    return false;
  };
  const tops = buildings.map((b) => (Number.isFinite(b.top) ? b.top : Infinity));
  const wide = buildings.map((b, n) => {
    if (tops[n] === Infinity || b.stand === false) return false;
    let area = 0, round = 0;
    b.poly.forEach(([x, z], i) => { const [u, v] = b.poly[(i + 1) % b.poly.length]; area += x * v - u * z; round += hypot(u - x, v - z); });
    return Math.abs(area) / round >= LEDGE; // 2 * area / outline: half the width of something long, the radius of something round
  });
  return {
    /** Anything here taller than `above` metres over the ground? */
    overlaps(x, z, r, above = -Infinity) {
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
          for (const n of buckets.get(key(i, j)) ?? []) if (tops[n] > above && hits(n, x, z, r)) return true;
        }
      }
      return false;
    },
    /** The tallest here, metres over the ground; Infinity without a height, null for nothing. */
    top(x, z, r) {
      let top = null;
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
          for (const n of buckets.get(key(i, j)) ?? []) if (!(tops[n] <= top) && hits(n, x, z, r)) top = tops[n];
        }
      }
      return top;
    },
    /** The floor for feet at height y: `ground`, or the top of what they stand on. */
    floor(x, z, y, ground) {
      let floor = ground;
      for (const n of buckets.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
        if (wide[n] && ground + tops[n] > floor && ground + tops[n] <= y + EASE && hits(n, x, z, 0)) floor = ground + tops[n];
      }
      return floor;
    },
  };
}

/**
 * A test for a body circle overlapping any painted BUILDING surface cell. When the surface grids
 * (course.surface and, in data v2, course.surfaceInner) nest on one lattice, every cell of the finest
 * lattice under the body is read at its centre and tested exactly as a rectangle; otherwise the body is
 * sampled at its centre and at 24 points on its edge.
 */
function cellTest(world) {
  const grids = [world.course?.surface, world.course?.surfaceInner].filter((g) => g && g.cell > 0);
  const fine = grids.reduce((best, g) => (!best || g.cell < best.cell ? g : best), null);
  const whole = (v) => Math.abs(v - Math.round(v)) < 1e-6;
  const nested = fine && grids.every((g) => whole(g.cell / fine.cell) && whole((g.x0 - fine.x0) / fine.cell) && whole((g.z0 - fine.z0) / fine.cell));
  const isBuilding = (x, z) => world.surfaceAt(x, z) === SURFACE.BUILDING;
  if (!nested) {
    const ring = [];
    for (let k = 0; k < 24; k++) ring.push([Math.cos((k / 24) * 2 * Math.PI), Math.sin((k / 24) * 2 * Math.PI)]);
    return (x, z, r) => isBuilding(x, z) || ring.some(([cx, cz]) => isBuilding(x + cx * r, z + cz * r));
  }
  const { x0, z0, cell } = fine;
  const { surface: plain, surfaceInner: inner } = world.course;
  // The square metres of the map itself, a quarter of the cells and no query, where the fine grid does not reach and no
  // site has been laid over the map (world.reshaped).
  let query = null, raster = false, boxes;
  const onMap = (x, z, r) => {
    if (query !== world.surfaceAt) { // at first, and when a site is laid over the map later
      query = world.surfaceAt;
      raster = !!plain && world instanceof World && (query === World.prototype.surfaceAt || query.pavedOver === true); // as vehicle.js rasterWorld
      boxes = [inner && [inner.x0, inner.z0, inner.x0 + inner.w * inner.cell, inner.z0 + inner.h * inner.cell], ...world.reshaped ?? []].filter(Boolean);
    }
    if (!raster) return false;
    const reach = r + 1;
    for (let b = 0; b < boxes.length; b++) { const box = boxes[b]; if (x + reach > box[0] && x - reach < box[2] && z + reach > box[1] && z - reach < box[3]) return false; }
    return x - reach > plain.x0 && z - reach > plain.z0 && x + reach < plain.x0 + plain.w * plain.cell && z + reach < plain.z0 + plain.h * plain.cell;
  };
  return (x, z, r) => {
    if (onMap(x, z, r)) {
      const codes = world.surface, packed = codes instanceof SurfaceTiles, size = plain.cell;
      const i1 = Math.floor((x + r - plain.x0) / size), j1 = Math.floor((z + r - plain.z0) / size);
      for (let j = Math.floor((z - r - plain.z0) / size); j <= j1; j++) for (let i = Math.floor((x - r - plain.x0) / size); i <= i1; i++) {
        if ((packed ? codes.at(i, j) : codes[j * plain.w + i]) !== SURFACE.BUILDING) continue;
        const cx0 = plain.x0 + i * size, cz0 = plain.z0 + j * size;
        const ex = x < cx0 ? cx0 - x : x > cx0 + size ? x - cx0 - size : 0, ez = z < cz0 ? cz0 - z : z > cz0 + size ? z - cz0 - size : 0;
        if (ex * ex + ez * ez < r * r) return true;
      }
      return false;
    }
    const i0 = Math.floor((x - r - x0) / cell);
    const i1 = Math.floor((x + r - x0) / cell);
    const j0 = Math.floor((z - r - z0) / cell);
    const j1 = Math.floor((z + r - z0) / cell);
    for (let j = j0; j <= j1; j++) {
      const cz0 = z0 + j * cell;
      const ez = z < cz0 ? cz0 - z : z > cz0 + cell ? z - cz0 - cell : 0;
      for (let i = i0; i <= i1; i++) {
        const cx0 = x0 + i * cell;
        const ex = x < cx0 ? cx0 - x : x > cx0 + cell ? x - cx0 - cell : 0;
        if (ex * ex + ez * ez < r * r && isBuilding(cx0 + cell / 2, cz0 + cell / 2)) return true;
      }
    }
    return false;
  };
}

/** Squared distance from a point to the segment a-b. */
function segmentDist2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  const ex = ax + t * dx - px;
  const ez = az + t * dz - pz;
  return ex * ex + ez * ez;
}

/** Free space for the body: inside the bounds and not overlapping anything solid. */
const clear = (env, x, z, y) => env.inBounds(x, z) && !env.blocked(x, z, AVATAR.radius, y);

/** Where each stuck avatar last searched for free space, so the search is not repeated every step. */
const stuckAt = new WeakMap();

/**
 * If the avatar is inside something solid, move it to the nearest free spot within PUSH_OUT metres
 * (searched in rings 5 cm apart). Sets `stuck` when there is none, and does not search again until it moves.
 */
function pushOut(a, env) {
  if (clear(env, a.x, a.z, a.y)) {
    a.stuck = false;
    return;
  }
  const last = stuckAt.get(a);
  if (a.stuck && last && last[0] === a.x && last[1] === a.z) return;
  for (let step = 1; step * 0.05 <= PUSH_OUT + 1e-9; step++) {
    const r = step * 0.05;
    const n = 2 * Math.max(4, Math.ceil((Math.PI * r) / 0.1));
    const free = [];
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * 2 * Math.PI;
      free.push(clear(env, a.x + r * Math.cos(ang), a.z + r * Math.sin(ang), a.y));
    }
    if (!free.includes(true)) continue;
    // Of this ring's free points, take the middle of the longest free arc: straight out of the obstacle.
    let bestStart = 0;
    let bestLen = 0;
    if (free.every(Boolean)) bestLen = n;
    else {
      const first = free.indexOf(false);
      for (let s = 0, len = 0, start = 0; s < n; s++) {
        const k = (first + 1 + s) % n;
        if (free[k]) {
          if (len === 0) start = k;
          len++;
          if (len > bestLen) { bestLen = len; bestStart = start; }
        } else len = 0;
      }
    }
    const k = (bestStart + Math.floor((bestLen - 1) / 2)) % n;
    const ang = (k / n) * 2 * Math.PI;
    a.x += r * Math.cos(ang);
    a.z += r * Math.sin(ang);
    a.stuck = false;
    return;
  }
  a.stuck = true;
  stuckAt.set(a, [a.x, a.z]);
}

/**
 * Downhill direction where the floor is too steep to stand on, else null. Judged from the floor
 * SLOPE_PROBE either side of the point along the slope: both the rise above and the drop below
 * must be steep, so standing at the foot of a wall or on the edge of a ledge is not a slope.
 */
function steepAt(env, x, z, y) {
  const e = SLOPE_PROBE;
  const gx = (env.floorAt(x + e, z, y) - env.floorAt(x - e, z, y)) / (2 * e);
  const gz = (env.floorAt(x, z + e, y) - env.floorAt(x, z - e, y)) / (2 * e);
  const s = hypot(gx, gz);
  if (!(s > MAX_SLOPE)) return null;
  const ux = gx / s;
  const uz = gz / s;
  const f0 = env.floorAt(x, z, y);
  const rise = env.floorAt(x + ux * e, z + uz * e, y) - f0;
  const drop = f0 - env.floorAt(x - ux * e, z - uz * e, y);
  if (Math.min(rise, drop) <= e * MAX_SLOPE) return null;
  return { dx: -ux, dz: -uz, s };
}

/** Move (vx, vz) toward (tx, tz) by at most `step`. */
function approach(a, tx, tz, step) {
  const dx = tx - a.vx;
  const dz = tz - a.vz;
  const d = hypot(dx, dz);
  if (d <= step) {
    a.vx = tx;
    a.vz = tz;
  } else {
    a.vx += (dx / d) * step;
    a.vz += (dz / d) * step;
  }
}

/** Can the body's centre go to (x, z) from where it is, given how it is moving (ground, air, water)? */
function canEnter(a, env, x, z) {
  if (!clear(env, x, z, a.y)) return false;
  if (a.stuck) return true;
  const floor = env.floorAt(x, z, a.y);
  const rise = floor - a.y;
  if (a.swimming) return rise <= AVATAR.step || floor <= (a.waterLevel ?? -Infinity) + CLIMB_OUT;
  if (rise > AVATAR.step + 1e-9) return false;
  if (a.onGround && rise > 1e-9 && steepAt(env, x, z, a.y)) return false;
  return true;
}

/** Keep only the part of the velocity along unit direction (ux, uz), and none of it backwards. */
function projectVelocity(a, ux, uz) {
  const along = Math.max(0, a.vx * ux + a.vz * uz);
  a.vx = ux * along;
  a.vz = uz * along;
}

/**
 * Move the body by (dx, dz), stopping at obstacles and sliding along them: the full move, else as far
 * as it goes then the rest along the best of each axis and the turns of DEFLECT. Every position
 * accepted has passed canEnter, so the body never ends inside anything.
 */
function moveBody(a, env, dx, dz) {
  const len = hypot(dx, dz);
  if (len === 0) return;
  const pieces = Math.ceil(len / (AVATAR.radius * 0.5));
  const px = dx / pieces;
  const pz = dz / pieces;
  const ux = px / hypot(px, pz);
  const uz = pz / hypot(px, pz);
  for (let p = 0; p < pieces; p++) {
    if (canEnter(a, env, a.x + px, a.z + pz)) {
      a.x += px;
      a.z += pz;
      continue;
    }
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      if (canEnter(a, env, a.x + px * mid, a.z + pz * mid)) lo = mid;
      else hi = mid;
    }
    a.x += px * lo;
    a.z += pz * lo;
    const rx = px * (1 - lo);
    const rz = pz * (1 - lo);
    const options = [[rx, 0], [0, rz], ...DEFLECT.map(([c, s]) => [(rx * c - rz * s) * c, (rx * s + rz * c) * c])];
    let best = null;
    let bestDot = 1e-12;
    for (const [ox, oz] of options) {
      const dot = ox * rx + oz * rz;
      if (dot <= bestDot) continue;
      if (canEnter(a, env, a.x + ox, a.z + oz)) {
        best = [ox, oz];
        bestDot = dot;
      }
    }
    if (best) {
      a.x += best[0];
      a.z += best[1];
      const bl = hypot(best[0], best[1]);
      projectVelocity(a, best[0] / bl, best[1] / bl);
    } else {
      // Blocked every way: lose the velocity into the obstacle, keep any moving away from it.
      const into = a.vx * ux + a.vz * uz;
      if (into > 0) {
        a.vx -= ux * into;
        a.vz -= uz * into;
      }
      return;
    }
  }
}

/** Speed share left wading in water of `depth` metres. */
const wadeFactor = (depth) => 1 - WADE_SLOW * Math.min(1, Math.max(0, (depth - 0.1) / (SWIM_DEPTH - 0.1)));

const wrapAngle = (r) => Math.atan2(Math.sin(r), Math.cos(r));

/**
 * Feet on the ground: speed and direction change like a person's. Speed builds with a push that
 * weakens as it rises and falls off at a braking rate; the path curves no tighter than the grip allows,
 * corners scrub some speed, and asking to go back the way it came at a run plants a foot and stops first.
 */
function groundVelocity(a, tx, tz, h, assist = false) {
  const v = hypot(a.vx, a.vz);
  const t = hypot(tx, tz);
  const brake = assist ? FEEL.brake : BRAKE;
  const accel = assist ? FEEL.accel : ACCEL;
  const fade = assist ? FEEL.fade : ACCEL_FADE * 0.72;
  const least = assist ? FEEL.least : 2.5;
  const plant = assist ? FEEL.plant : PLANT;
  const grip = assist ? FEEL.grip : GRIP;
  const turn = assist ? FEEL.turn : TURN_RATE;
  if (t < 1e-6) {
    const s = v > 0 ? Math.max(0, v - brake * h) / v : 0;
    a.vx *= s;
    a.vz *= s;
    return;
  }
  const want = Math.atan2(tx, -tz);
  let dir = v > 0.4 ? Math.atan2(a.vx, -a.vz) : want;
  const diff = wrapAngle(want - dir);
  let speed = v;
  if (v > PIVOT_SPEED && Math.abs(diff) > PIVOT) speed = Math.max(0, v - plant * h);
  else {
    const rate = grip / Math.max(v, grip / (2 * turn));
    dir += Math.max(-rate * h, Math.min(rate * h, diff));
    const target = t * (0.6 + 0.4 * Math.max(0, Math.cos(want - dir)));
    if (speed < target) speed = Math.min(target, speed + Math.max(least, accel - fade * speed) * h);
    else speed = Math.max(target, speed - brake * h);
  }
  a.vx = Math.sin(dir) * speed;
  a.vz = -Math.cos(dir) * speed;
}

/** Severity, slowing and any roll for a landing at `impact` m/s on solid floor. */
function land(a, impact) {
  const sev = Math.min(1, Math.max(0, (impact - 4) / 8));
  const hs = hypot(a.vx, a.vz);
  a.landing = sev;
  a.rolling = sev >= LAND_HARD && hs > ROLL_SPEED;
  if (a.rolling) {
    a.recover = ROLL_TIME;
  } else {
    a.recover = sev < 0.1 ? 0 : 0.1 + 0.9 * sev * sev;
    const keep = sev >= LAND_HARD ? 0.2 : 1 - 0.5 * sev;
    a.vx *= keep;
    a.vz *= keep;
  }
  a.recoverFor = a.recover;
}

/** Come down too hard to stay standing: the legs give way and the body goes on over them. */
function crumple(a) {
  const { impact, heading } = a;
  knockAvatar(a, [0.5 * a.vx + 0.9 * Math.sin(heading), 0, 0.5 * a.vz - 0.9 * Math.cos(heading)]);
  a.sweep = -0.8;
  a.drop = 0.7 * impact;
  a.knockSpeed = 0.4 * impact;
}

/** A thrown body: ballistic in the air, bouncing and sliding along the floor, then lying, then getting up. */
function knockStep(a, env, h, eager = false) {
  a.knockT += h;
  if (Number.isFinite(a.knockHeading)) a.heading = a.knockHeading; // a body on the ground does not turn to aim
  let floor = env.floorAt(a.x, a.z, a.y);
  if (!a.onGround) {
    a.vy = Math.max(a.vy - G * h, -TERMINAL);
    moveBody(a, env, a.vx * h, a.vz * h);
    floor = env.floorAt(a.x, a.z, a.y); // from above, so that a car or a table is landed on
    a.y += a.vy * h;
    a.air += h;
    const water = env.waterAt(a.x, a.z);
    if (water && water.depth > SWIM_DEPTH && a.y <= water.level - SWIM_DEPTH + 0.05) {
      a.knocked = false; // thrown into deep water: swim
      a.swimming = true;
      a.waterLevel = water.level;
      return;
    }
    if (a.y <= floor) {
      a.y = floor;
      a.impact = Math.max(a.impact, -a.vy);
      // Each contact scrubs speed along the ground, more the harder it comes down.
      const keep = Math.max(0.55, 0.9 - 0.05 * -a.vy);
      a.vx *= keep;
      a.vz *= keep;
      if (a.vy < -2.5) a.vy *= -KNOCK_BOUNCE;
      else {
        a.vy = 0;
        a.onGround = true;
      }
    }
    return;
  }
  const v = hypot(a.vx, a.vz);
  const s = v > 0 ? Math.max(0, v - KNOCK_FRICTION * h) / v : 0;
  a.vx *= s;
  a.vz *= s;
  moveBody(a, env, a.vx * h, a.vz * h);
  floor = env.floorAt(a.x, a.z, a.y);
  if (a.y - floor <= AVATAR.step) {
    a.y = floor;
    a.vy = 0;
  } else {
    a.onGround = false; // slid off a ledge
    a.vy = 0;
    return;
  }
  if (hypot(a.vx, a.vz) > 0.05) return;
  a.restT += h;
  // Lies still a moment; the player's own push on the controls gets it going sooner.
  if (a.rise === 0 && a.restT < (eager ? 0.3 : 0.6 + 0.5 * Math.min(1, a.knockSpeed / 12))) return;
  a.rise = Math.min(1, a.rise + h / (eager ? 0.95 : GET_UP));
  if (a.rise >= 1) {
    a.knocked = false;
    a.vx = a.vz = 0;
  }
}

/**
 * Throw the avatar off its feet, as a vehicle or a blast does: it flies at (vx, vy, vz) m/s
 * (horizontal speed capped at 16 m/s), bounces and slides to a stop, lies still for a moment and gets up.
 * It takes no input meanwhile, and its anim is 'down'. In deep water it is only shoved.
 * @param {Avatar} a
 * @param {[number, number, number]} velocity m/s, y up
 * @returns {Avatar} the same object
 */
export function knockAvatar(a, [vx, vy, vz]) {
  if (![vx, vy, vz].every(Number.isFinite)) return a;
  let hs = hypot(vx, vz);
  if (hs > MAX_KNOCK) { vx *= MAX_KNOCK / hs; vz *= MAX_KNOCK / hs; hs = MAX_KNOCK; }
  if (a.swimming) {
    a.vx += 0.3 * vx;
    a.vz += 0.3 * vz;
    return a;
  }
  a.knocked = true;
  a.sweep = 1;
  a.drop = 0;
  a.slide = a.dodge = a.leapY = a.climb = a.cover = null;
  a.crouched = false;
  a.crouch = a.leapExtra = 0;
  a.knockT = 0;
  a.restT = 0;
  a.rise = 0;
  a.recover = a.recoverFor = 0;
  a.rolling = false;
  a.sliding = false;
  a.vx = vx;
  a.vz = vz;
  a.knockSpeed = hypot(hs, Math.max(0, vy));
  if (hs > 1e-3) { a.knockX = vx / hs; a.knockZ = vz / hs; } else { a.knockX = -Math.sin(a.heading); a.knockZ = Math.cos(a.heading); }
  // The legs are swept along the push and the body pivots over them: it ends up square to the push,
  // facing whichever way (toward or away from the blow) is nearer to how it stood.
  const fx = Math.sin(a.heading);
  const fz = -Math.cos(a.heading);
  a.knockFront = fx * a.knockX + fz * a.knockZ < 0;
  a.heading = a.knockFront ? Math.atan2(-a.knockX, a.knockZ) : Math.atan2(a.knockX, -a.knockZ);
  a.knockHeading = a.heading;
  if (vy > 0) {
    a.vy = Math.max(a.vy, vy);
    a.onGround = false;
    a.air = 0;
  }
  a.anim = 'down';
  return a;
}

/**
 * React to being struck by a moving vehicle box `{x, z, heading, speed}` (speed m/s, negative when
 * reversing) at `speed` m/s of closing speed. Below 4.5 m/s it is a shove that keeps the avatar on its
 * feet; above, the bumper sweeps the legs and the body is thrown along the vehicle's travel, a little
 * away from its centreline, with an upward toss that grows with speed.
 * @returns {boolean} true when the avatar was knocked down
 */
export function struckByVehicle(a, vehicle, speed) {
  if (!vehicle || !(speed > 0)) return false;
  const sign = vehicle.speed < 0 ? -1 : 1;
  const h = Number.isFinite(vehicle.heading) ? vehicle.heading : 0;
  const fx = Math.sin(h) * sign;
  const fz = -Math.cos(h) * sign;
  const side = (a.x - vehicle.x) * Math.cos(h) + (a.z - vehicle.z) * Math.sin(h);
  const out = side >= 0 ? 1 : -1;
  if (speed < 4.5) {
    a.vx += fx * speed * 0.6 + Math.cos(h) * out * 0.8;
    a.vz += fz * speed * 0.6 + Math.sin(h) * out * 0.8;
    return false;
  }
  const along = 0.72 * speed;
  const across = 0.2 * speed;
  knockAvatar(a, [fx * along + Math.cos(h) * out * across, Math.min(4.2, Math.max(1.2, 0.16 * speed)),
    fz * along + Math.sin(h) * out * across]);
  return a.knocked;
}

/** How tall the body stands now, metres: what a shot, or something low to hide behind, has to reckon with. */
export function bodyHeight(a) {
  if (a?.knocked) return 0.5;
  if (a?.slide || a?.dodge) return 0.85;
  if (a?.climb) return 1.3;
  return AVATAR.height - 0.62 * (a?.crouch || 0);
}

/**
 * A quick roll aside along the world direction (dx, dz), about 2.7 m in half a second.
 * @returns {boolean} true when it started; not in the air, in water, off its feet, or straight after the last one
 */
export function dodgeAvatar(a, [dx, dz]) {
  const l = hypot(dx, dz);
  if (!(l > 0.1) || !a.onGround || a.swimming || a.knocked || a.sliding || a.dodge || a.dodgeWait > 0) return false;
  a.slide = a.cover = null;
  a.recover = 0;
  a.rolling = false;
  a.dodge = { t: 0, T: FEEL.dodgeTime, x: dx / l, z: dz / l };
  a.heading = Math.atan2(dx, -dz);
  a.vx = (dx / l) * FEEL.dodge;
  a.vz = (dz / l) * FEEL.dodge;
  return true;
}

/** The crouch control: a slide out of a sprint, otherwise down or up again. */
function askCrouch(a, env) {
  const v = hypot(a.vx, a.vz);
  if (a.swimming || a.knocked || a.dodge || a.slide || a.climb || !a.onGround) return;
  if (a.cover) { a.cover = null; return; }
  if (v >= FEEL.slideFrom && !a.sliding) {
    a.slide = { t: 0, T: FEEL.slideTime };
    a.crouched = false;
    a.vx *= Math.max(1, FEEL.slide / v);
    a.vz *= Math.max(1, FEEL.slide / v);
  } else if (!takeCover(a, env)) a.crouched = !a.crouched;
}

/** The back to whatever is in reach to hide behind, if anything is. */
function takeCover(a, env, ahead) {
  const found = !a.sliding && findCover(a, env, AVATAR.radius, ahead);
  return found ? enterCover(a, found) : null;
}

/** Velocity while sliding or rolling aside: the move carries itself, the stick only bends a slide. */
function carriedVelocity(a, env, mx, mz, h) {
  const v = hypot(a.vx, a.vz);
  if (a.dodge) {
    const d = a.dodge;
    d.t += h;
    const s = FEEL.dodge + (FEEL.dodgeEnd - FEEL.dodge) * Math.min(1, d.t / d.T) ** 2;
    if (v > 0.3) { a.vx = d.x * s; a.vz = d.z * s; } // a wall has already taken it out
    if (d.t >= d.T) { a.dodge = null; a.dodgeWait = FEEL.dodgeWait; }
    return;
  }
  const s = a.slide;
  s.t += h;
  let dir = Math.atan2(a.vx, -a.vz);
  if (hypot(mx, mz) > 0.1) dir += Math.max(-FEEL.slideTurn * h, Math.min(FEEL.slideTurn * h, wrapAngle(Math.atan2(mx, -mz) - dir)));
  const next = Math.max(0, v - FEEL.slideDrag * h);
  a.vx = Math.sin(dir) * next;
  a.vz = -Math.cos(dir) * next;
  a.heading = wrapAngle(dir);
  if (s.t < s.T && next > FEEL.slideEnd) return;
  a.slide = null;
  if (s.t < s.T && takeCover(a, env, true)) return; // it ended against something
  a.crouched = hypot(mx, mz) < 0.1; // still pushing on: straight back up into the run
}

function substep(a, input, env, h) {
  if (a.climb) {
    climbStep(a, h);
    return;
  }
  pushOut(a, env);
  if (a.knocked && !a.swimming) {
    knockStep(a, env, h, !!input?.assist && (a.jumpAsk > 0 || !!input.jump || hypot(input.move?.[0] ?? 0, input.move?.[1] ?? 0) > 0.3));
    return;
  }
  a.knocked = false;

  // Water: start swimming when deep water reaches the chest, stop on ground that is shallow and standable.
  let floor = env.floorAt(a.x, a.z, a.y);
  let water = env.waterAt(a.x, a.z);
  if (water) a.waterLevel = water.level;
  const deep = water && water.depth > SWIM_DEPTH;
  if (!a.swimming && deep && a.y <= water.level - SWIM_DEPTH + 0.05) {
    a.swimming = true;
    a.onGround = false;
    a.sliding = false;
  } else if (a.swimming && !deep && !steepAt(env, a.x, a.z, a.y)) {
    a.swimming = false;
    if (a.y <= floor + AVATAR.step) {
      a.y = floor;
      a.vy = 0;
      a.onGround = true;
    } else {
      a.onGround = false;
      a.air = 0;
    }
  }

  if (a.swimming || !a.onGround) a.slide = a.dodge = a.cover = null;
  if (a.swimming) a.crouched = false;

  // Target velocity from the input.
  let [mx, mz] = Array.isArray(input?.move) ? input.move : [0, 0];
  if (!Number.isFinite(mx) || !Number.isFinite(mz)) { mx = 0; mz = 0; }
  const ml = hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }
  const assist = !!input?.assist;
  if (assist && input.sprint && ml > 0.1) a.crouched = false; // sprinting stands up
  let past = null;
  if (a.cover) {
    if (a.jumpAsk > 0) { past = [-a.cover.nx, -a.cover.nz]; a.cover = null; } // over it, if it is low enough
    else coverStep(a, { move: [mx, mz], ml, sprint: !!input.sprint, aim: !!input.aim, blind: !!input.blind, look: input.look ?? a.heading }, env, AVATAR.radius, h);
    if (a.cover) {
      a.stuck = false;
      a.recover = Math.max(0, a.recover - h);
      return;
    }
  }
  const low = a.crouched ? 1 : 0;
  a.crouch += Math.max(-h / FEEL.crouchTime, Math.min(h / FEEL.crouchTime, low - a.crouch));
  a.dodgeWait = Math.max(0, a.dodgeWait - h);
  let speed;
  if (a.swimming) speed = assist ? 2.35 : AVATAR.swim;
  else {
    const base = input?.sprint ? 9.2 - (input.tired || 0) : input?.run ? (assist ? 6.6 : AVATAR.run) : (assist ? 2.65 : AVATAR.walk);
    speed = (low ? (input?.run ? FEEL.crouchRun : FEEL.crouchWalk) : base) * (water ? wadeFactor(water.depth) : 1);
  }
  // Absorbing a landing: slowed in proportion to how hard it was, easing off as the legs straighten.
  let rolling = false;
  if (a.recover > 0) {
    if (a.swimming || !a.onGround) a.recover = 0;
    else {
      rolling = a.rolling;
      const left = a.recoverFor > 0 ? a.recover / a.recoverFor : 0;
      speed *= 1 - 0.9 * a.landing * left;
      a.recover = Math.max(0, a.recover - h);
    }
  }
  if (!(a.recover > 0)) a.rolling = false;
  const face = Number.isFinite(input?.face) ? input.face : null; // squared to the view, whichever way the feet go
  if (face != null && ml > 0.1) speed *= 1 - 0.3 * Math.max(0, (mz * Math.cos(face) - mx * Math.sin(face)) / Math.min(1, ml));
  let tx = mx * speed;
  let tz = mz * speed;

  // Velocity.
  const v = hypot(a.vx, a.vz);
  const t = hypot(tx, tz);
  const slope = a.onGround && !a.swimming ? steepAt(env, a.x, a.z, a.y) : null;
  a.sliding = Boolean(slope);
  const carried = !slope && (a.slide || a.dodge);
  if (carried) carriedVelocity(a, env, mx, mz, h);
  else if (rolling && !slope) {
    // Tucked and rolling: momentum carries on along the ground, the input waits.
    const s = v > 0 ? Math.max(0, v - 3 * h) / v : 0;
    a.vx *= s;
    a.vz *= s;
  } else if (a.swimming) {
    approach(a, tx, tz, (Math.max(v, t, 1) / SWIM_RAMP) * h);
  } else if (slope) {
    // Too steep: slide downhill; the input only steers across the slope.
    const { dx, dz, s } = slope;
    const px = -dz;
    const pz = dx;
    let down = a.vx * dx + a.vz * dz;
    let side = a.vx * px + a.vz * pz;
    const targetSide = tx * px + tz * pz;
    const sideStep = (Math.max(v, t, 1) / RAMP) * AIR_CONTROL * h;
    side += Math.max(-sideStep, Math.min(sideStep, targetSide - side));
    down = Math.min(SLIDE_MAX, Math.max(down, 0) + G * (s / (1 + s * s)) * h);
    a.vx = dx * down + px * side;
    a.vz = dz * down + pz * side;
  } else if (a.onGround) {
    groundVelocity(a, tx, tz, h, assist);
  } else {
    // In the air only a share of the push is available: a jump keeps the run's momentum.
    const rate = (t > v ? Math.max(t, 1) / RAMP : AIR_BRAKE) * (assist ? AIR_CONTROL * 1.55 : AIR_CONTROL);
    approach(a, tx, tz, rate * h);
  }
  const hs = hypot(a.vx, a.vz);
  if (hs > MAX_HSPEED) {
    a.vx *= MAX_HSPEED / hs;
    a.vz *= MAX_HSPEED / hs;
  }

  // Facing: quick standing or walking, steadier at a run so the body follows its path.
  if ((ml > 0.05 || face != null) && !rolling && !carried) {
    const want = face ?? Math.atan2(mx, -mz);
    const diff = Math.atan2(Math.sin(want - a.heading), Math.cos(want - a.heading));
    const pace = Math.min(1, Math.max(0, (hs - AVATAR.walk) / (AVATAR.run - AVATAR.walk)));
    const tWalk = assist ? FEEL.turn : TURN_RATE;
    const tRun = assist ? FEEL.turnRun : TURN_RUN;
    const turn = (tWalk - (tWalk - tRun) * pace) * h;
    const next = Math.abs(diff) <= turn ? want : a.heading + Math.sign(diff) * turn;
    a.heading = Math.atan2(Math.sin(next), Math.cos(next));
  }

  // Jump (not while a landing is still being absorbed).
  // The player's own press waits a moment for the ground, and still counts just past an edge.
  const wants = assist ? a.jumpAsk > 0 : input?.jump;
  const stands = a.onGround || (assist && a.edge > 0);
  const absorbing = a.recover > 0 && !(assist && a.landing < 0.35);
  const free = wants && stands && !a.swimming && !a.sliding && !a.dodge && !absorbing;
  // Something in the way that can be got over: over it, rather than a jump against it.
  const climb = free && assist && env.topAt && planClimb(a, past ?? (ml > 0.3 ? [mx / Math.min(1, ml), mz / Math.min(1, ml)] : [Math.sin(a.heading), -Math.cos(a.heading)]), env, AVATAR.radius);
  if (climb) {
    a.climb = climb;
    a.crouched = false;
    a.slide = a.leapY = null;
    a.leapExtra = a.jumpAsk = a.edge = a.recover = 0;
    climbStep(a, h);
    return;
  }
  if (free) {
    a.vy = assist ? FEEL.leap : AVATAR.jump;
    a.onGround = false;
    a.air = 0;
    a.leapY = assist ? a.y : null;
    a.leapExtra = a.jumpAsk = a.edge = a.recover = 0;
    a.crouched = false;
    a.slide = null;
  }
  a.jumpAsk = Math.max(0, a.jumpAsk - h);
  a.edge = Math.max(0, a.edge - h);

  // Horizontal motion with collisions.
  const { vx, vz } = a;
  moveBody(a, env, a.vx * h, a.vz * h);
  if (assist && a.onGround && !a.slide && !a.dodge && (a.vx !== vx || a.vz !== vz)) {
    // Along a wall at nearly full pace, but pressing straight into it comes to a stop rather than drifting off sideways.
    const v = hypot(a.vx, a.vz), most = Math.min(hypot(tx, tz), 2.2 * Math.max(0, (tx * a.vx + tz * a.vz) / v));
    if (v > most) { const s = Math.max(most, v - FEEL.brake * h) / v; a.vx *= s; a.vz *= s; }
  }

  // Vertical motion.
  floor = env.floorAt(a.x, a.z, a.y);
  water = env.waterAt(a.x, a.z);
  if (a.swimming) {
    if (water) {
      a.waterLevel = water.level;
      const target = Math.max(floor, water.level - FLOAT);
      const want = Math.max(-SINK_MAX, Math.min(SINK_MAX, (target - a.y) * BUOYANCY));
      a.vy += (want - a.vy) * Math.min(1, 6 * h);
      a.y += a.vy * h;
    } else {
      // Hauling out up a bank: follow the ground.
      a.y = floor;
      a.vy = 0;
    }
  } else if (a.onGround) {
    if (a.y - floor <= AVATAR.step) {
      a.y = floor;
      a.vy = 0;
    } else {
      a.onGround = false; // walked off a ledge
      a.vy = 0;
      a.air = 0;
      a.edge = FEEL.edge;
      a.leapY = null;
      a.leapExtra = 0;
    }
  }
  if (!a.onGround && !a.swimming) {
    // The player's jump is pulled down harder than a fall. The extra is remembered, and left out of the landing.
    if (a.leapY != null && a.y < a.leapY - 0.3) a.leapY = null;
    const g = a.leapY == null ? G : a.vy > 0 ? FEEL.rise : FEEL.drop;
    a.vy = Math.max(a.vy - g * h, -TERMINAL);
    a.y += a.vy * h;
    if (a.vy < 0) a.leapExtra += 2 * (g - G) * -a.vy * h;
    a.air += h;
    if (water && water.depth > SWIM_DEPTH && a.y <= water.level - SWIM_DEPTH + 0.05) {
      a.swimming = true; // splashed down: buoyancy takes over from here
      a.waterLevel = water.level;
    } else if (a.y <= floor) {
      a.impact = Math.sqrt(Math.max(0, a.vy * a.vy - a.leapExtra));
      a.leapY = null;
      a.leapExtra = 0;
      a.y = floor;
      a.vy = 0;
      a.onGround = true;
      land(a, a.impact);
      if (assist && a.impact > (a.rolling ? FEEL.flatRoll : FEEL.flat)) crumple(a);
    }
  }
  if (a.y < floor) {
    a.y = floor;
    if (a.vy < 0) a.vy = 0;
  }
}

function animFor(a) {
  if (a.knocked) return 'down';
  if (a.swimming) return 'swim';
  if (a.climb) return 'jump';
  if (!a.onGround) return a.vy > 0 ? 'jump' : 'fall';
  if (a.sliding) return 'fall';
  const s = hypot(a.vx, a.vz);
  if (s < 0.15) return 'idle';
  return s <= (AVATAR.walk + AVATAR.run) / 2 ? 'walk' : 'run';
}

/**
 * Advance the avatar by `dt` seconds (internally in steps of 1/60 s; dt is capped at 1 s, and a zero,
 * negative or non-finite dt does nothing). Mutates and returns the avatar: position, velocity, heading
 * (turns toward the move direction at 12 rad/s), flags, anim, air and impact.
 *
 * A body found inside something solid (a teleport or spawn) is first pushed to the nearest free spot
 * within 3 m; with none, `stuck` is set and the caller should offer a respawn.
 *
 * On the ground, speed builds over about 0.5 s to a run and bleeds off over 0.4 s, paths curve no tighter
 * than the feet can grip, and reversing at a run plants and stops first. A landing harder than a hop is
 * absorbed (landing, recover; a forward roll at speed after a big drop). While `knocked` (knockAvatar)
 * the input is ignored until the body has landed, slid to rest and got up.
 * @param {Avatar} a
 * @param {{move?: [number, number], run?: boolean, sprint?: boolean, tired?: number, jump?: boolean, crouch?: boolean, assist?: boolean}} input move is a world-space
 *   vector of length 0..1 (see moveFromInput); jump while it is true and the avatar stands (so pass
 *   a press edge for one jump); run is ignored while swimming; crouch is a press; face: a heading to keep
 *   squared to while moving any way; assist: the player's own quicker body (FEEL)
 * @param {Env} env
 * @param {number} dt seconds
 * @returns {Avatar} the same object
 */
export function avatarStep(a, input, env, dt) {
  if (!(dt > 0)) return a;
  const span = Math.min(dt, MAX_DT);
  const n = Math.max(1, Math.ceil(span / SUB_DT - 1e-9));
  const h = span / n;
  a.impact = 0;
  if (input?.assist && input.jump) a.jumpAsk = FEEL.ask;
  if (input?.crouch) askCrouch(a, env);
  if (a.onGround || a.swimming) a.air = 0;
  for (let i = 0; i < n; i++) substep(a, input, env, h);
  a.anim = animFor(a);
  return a;
}
