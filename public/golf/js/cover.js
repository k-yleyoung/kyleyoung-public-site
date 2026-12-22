// Taking cover on foot: the back to a wall, a car, a fence or a trunk, moving along it, and looking round or over it.
// Pure: no DOM, no three.js. avatar.js enters it on the crouch press and hands its steps to coverStep; human-body.js
// draws it, foot-moves.js moves the camera, and the fighting asks coverMuzzle and lineBlocked.
import { contact, squareOn } from './climb.js';

/** Metres and seconds. `least`: too low to hide behind; `over`: higher than this one can only look round it. */
export const COVER = Object.freeze({ reach: 0.95, least: 0.7, over: 1.5, gap: 0.03, pace: 2.1, accel: 16, leave: 0.14, edge: 0.75, past: 0.3, ease: 0.15, blind: 0.55 });
const TALL = 1.8, LOW = 0.62; // the standing body, and how much lower a crouched one is (avatar.js)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const WAYS = [[0, COVER.reach], [0.6, 0.8], [-0.6, 0.8], [1.57, 0.5], [-1.57, 0.5], [Math.PI, 0.5]];
const DEEP = 0.4; // how far into it its height is taken: a car's roof counts, not only the sill beside it
const RIGHT = (c) => [c.nz, -c.nx]; // to the right of someone looking at the wall

/** What stands at (x, z) in the way of something `r` thick: its height over `y`, or -1 for nothing. */
function heightAt(env, x, z, r, y) {
  if (!env.blocked(x, z, r, y)) return -1;
  return (env.topAt(x, z, r, y) ?? Infinity) - y;
}

/**
 * Something to hide behind within reach of the body: straight ahead first, then (not with `ahead`) beside and behind.
 * @returns {{nx: number, nz: number, d: number, top: number}|null} (nx, nz) points from it to the player
 */
export function findCover(a, env, r, ahead = false) {
  if (!env.topAt || !a.onGround) return null;
  for (const [turn, reach] of ahead ? WAYS.slice(0, 3) : WAYS) {
    const ux = Math.sin(a.heading + turn), uz = -Math.cos(a.heading + turn), d = contact(env, a, ux, uz, r, reach);
    if (d == null) continue;
    const face = squareOn(env, a.x + ux * d, a.z + uz * d, r, a.y);
    if (!face || face[0] * ux + face[1] * uz < 0.5) continue;
    const near = contact(env, a, face[0], face[1], r, reach + 0.2);
    if (near == null) continue;
    const top = heightAt(env, a.x + face[0] * (near + DEEP), a.z + face[1] * (near + DEEP), r, a.y);
    if (top >= COVER.least) return { nx: -face[0], nz: -face[1], d: near, top };
  }
  return null;
}

/** Put the back to what findCover found. The body still has to get there: coverStep walks it. */
export function enterCover(a, found) {
  a.cover = { nx: found.nx, nz: found.nz, high: found.top > COVER.over, peek: 0, top: found.top, out: 0, want: 0, blind: 0, side: 1, along: 0, away: 0, home: null, edges: [0, 0], t: 0 };
  a.crouched = false;
  a.slide = a.dodge = null;
  return a.cover;
}

/** How far to the left and right of the body the cover ends, metres, or Infinity beyond COVER.edge. */
function findEdges(c, x, z, env, r, y) {
  const [rx, rz] = RIGHT(c), deep = r + COVER.gap + 0.1;
  return [-1, 1].map((s) => {
    for (let d = 0.05; d <= COVER.edge; d += 0.05) {
      const px = x + rx * s * d, pz = z + rz * s * d;
      if (env.blocked(px, pz, r, y)) return Infinity; // an inside corner
      if (heightAt(env, px - c.nx * deep, pz - c.nz * deep, 0.02, y) < COVER.least) return d;
    }
    return Infinity;
  });
}

/** Which way to look past it when facing `yaw`: 2 over, -1 or 1 round its left or right end, 0 none. */
function peekFor(c, yaw) {
  const lx = Math.sin(yaw), lz = -Math.cos(yaw), [rx, rz] = RIGHT(c), across = lx * rx + lz * rz;
  if (lx * c.nx + lz * c.nz > 0.35) return 0; // looking away from it
  const [left, right] = c.edges, side = left === Infinity && right === Infinity ? 0 : left === Infinity ? 1 : right === Infinity ? -1
    : Math.abs(across) > 0.25 ? Math.sign(across) : left < right ? -1 : 1;
  if (!c.high && !(side && Math.min(left, right) < 0.3)) return 2;
  return side;
}

/** Crouched far enough to be hidden by something `top` metres high, 0..1; `show`: metres of the body above it. */
const lowFor = (top, show) => clamp((TALL - (top + show)) / LOW, 0, 1);

/**
 * One step in cover. Leaves it (a.cover = null) when the player walks away from it, sprints or it is gone; the caller
 * goes on with an ordinary step then.
 * @param {{move: number[], ml: number, sprint: boolean, aim: boolean, blind: boolean, look: number}} i
 */
export function coverStep(a, i, env, r, h) {
  const c = a.cover, [mx, mz] = i.move, [rx, rz] = RIGHT(c);
  const quit = () => { a.cover = null; a.crouched = false; };
  c.t += h;
  const off = mx * c.nx + mz * c.nz;
  c.away = off > 0.6 && !i.aim ? c.away + h : 0;
  if (c.away > COVER.leave || (i.sprint && i.ml > 0.3 && off > -0.5)) return quit();

  // Still behind something? Its face may turn (a car's corner, a round trunk) and its height change along it.
  const at = c.home ?? [a.x, a.z], spot = { x: at[0], y: a.y, z: at[1] };
  const d = contact(env, spot, -c.nx, -c.nz, r, c.t < 0.5 ? COVER.reach + 0.2 : 0.45);
  if (d == null) return quit();
  const behind = (x, z) => heightAt(env, x - c.nx * (r + COVER.gap + 0.1), z - c.nz * (r + COVER.gap + 0.1), 0.02, a.y) >= COVER.least;
  const face = [-0.2, 0.2].every((s) => behind(spot.x + rx * s, spot.z + rz * s)) && squareOn(env, spot.x - c.nx * d, spot.z - c.nz * d, r, a.y); // not at an end, where a corner would turn it
  if (face && -face[0] * c.nx - face[1] * c.nz > 0.5) {
    const k = 1 - Math.exp(-14 * h), nx = c.nx + (-face[0] - c.nx) * k, nz = c.nz + (-face[1] - c.nz) * k, l = Math.hypot(nx, nz);
    c.nx = nx / l; c.nz = nz / l;
  }
  const top = heightAt(env, spot.x - c.nx * (d + DEEP), spot.z - c.nz * (d + DEEP), r, a.y);
  if (top < COVER.least) return quit();
  c.top = top;
  c.high = top > COVER.over;

  // Aiming, or firing blind, looks past it; letting go comes back. With the aim already up, the back gets there first.
  if ((i.aim || i.blind) && (c.home || c.t >= 0.5 || d <= 0.1 + COVER.gap)) {
    if (c.out === 0) { c.edges = findEdges(c, spot.x, spot.z, env, r, a.y); c.peek = peekFor(c, i.look); c.home = [spot.x, spot.z]; }
    c.want = c.peek ? 1 : 0;
  } else c.want = 0;
  c.blind = clamp(c.blind + (i.blind && !i.aim ? h : -h) / COVER.ease, 0, 1);
  c.out = clamp(c.out + clamp(c.want - c.out, -h / COVER.ease, h / COVER.ease), 0, 1);
  if (c.out === 0 && !c.want && c.home) { [a.x, a.z] = c.home; c.peek = 0; c.home = null; }
  const part = smooth(c.out) * (1 - (1 - COVER.blind) * c.blind);

  const before = [a.x, a.z];
  if (c.home) {
    c.along = 0;
    const far = Math.abs(c.peek) === 1 ? c.peek * ((c.edges[c.peek < 0 ? 0 : 1] || 0) + COVER.past) * part : 0;
    const x = c.home[0] + rx * far, z = c.home[1] + rz * far;
    if (!env.blocked(x, z, r, a.y) && env.inBounds(x, z)) { a.x = x; a.z = z; }
  } else {
    const want = i.ml > 0.1 ? clamp(mx * rx + mz * rz, -1, 1) * COVER.pace * (c.high ? 1 : 0.8) : 0;
    c.along += clamp(want - c.along, -COVER.accel * h, COVER.accel * h);
    if (Math.abs(want) > 0.2) c.side = Math.sign(want);
    // In towards it, and along it as far as there is something to be behind.
    const into = clamp(d - 0.05 - COVER.gap, 0, (c.t < 0.5 ? 4.5 : 2) * h), x = a.x - c.nx * into, z = a.z - c.nz * into;
    if (!env.blocked(x, z, r, a.y)) { a.x = x; a.z = z; }
    const s = c.along * h, sx = a.x + rx * s, sz = a.z + rz * s;
    const open = !env.blocked(sx, sz, r, a.y) && env.inBounds(sx, sz) && Math.abs(env.floorAt(sx, sz, a.y) - a.y) < 0.35;
    if (open && behind(sx, sz)) { a.x = sx; a.z = sz; } else c.along = 0;
  }
  a.vx = (a.x - before[0]) / h;
  a.vz = (a.z - before[1]) / h;
  a.vy = 0;
  a.y = env.floorAt(a.x, a.z, a.y);

  // Down behind something low, up far enough to shoot over it.
  const hidden = lowFor(c.top, -0.04), low = c.peek === 2 ? hidden + (lowFor(c.top, 0.55) - hidden) * part : hidden;
  a.crouch += clamp(low - a.crouch, -h / 0.14, h / 0.14);

  // The back to it when still, along it when moving, to the view when looking past it or away from it.
  const facing = c.out > 0.05 || i.aim || i.blind ? i.look : Math.abs(c.along) > 0.3 ? Math.atan2(rx * c.along, -rz * c.along) : Math.atan2(c.nx, -c.nz);
  const turn = Math.atan2(Math.sin(facing - a.heading), Math.cos(facing - a.heading));
  a.heading += clamp(turn, -15 * h, 15 * h);
  a.heading = Math.atan2(Math.sin(a.heading), Math.cos(a.heading));
}

/**
 * Where a shot leaves from in cover, world metres, or null for the ordinary place: past the end, or just over the top,
 * so that a blind shot does not go into what the player hides behind.
 */
export function coverMuzzle(a, yaw) {
  const c = a?.cover;
  if (!c?.peek || !c.home) return null;
  const [rx, rz] = RIGHT(c), fx = Math.sin(yaw), fz = -Math.cos(yaw);
  if (c.peek === 2) return [a.x + fx * 0.45, a.y + Math.max(c.top + 0.12, 1.4 - LOW * a.crouch), a.z + fz * 0.45];
  const far = c.peek * ((c.edges[c.peek < 0 ? 0 : 1] || 0) + COVER.past);
  return [c.home[0] + rx * far + fx * 0.35, a.y + 1.4 - LOW * a.crouch, c.home[1] + rz * far + fz * 0.35];
}

/**
 * How much of the way from one point to another is free, 0..1, before a wall, fence, parked car, trunk or anything else
 * solid that is high enough there; null when nothing is in the way.
 * @param {object} env avatar.js Env (roam.footEnv near the player: it has the parked cars in it)
 * @param {number[]} from [x, y, z], y absolute metres
 */
export function lineBlocked(env, from, to, step = 0.15) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / step));
  for (let k = 1; k < n; k++) {
    const t = k / n, x = from[0] + dx * t, z = from[2] + dz * t, y = from[1] + dy * t;
    if (!env.blocked(x, z, 0.03)) continue; // nothing of any height
    if ((env.topAt?.(x, z, 0.03, y) ?? Infinity) > y) return t;
  }
  return null;
}
