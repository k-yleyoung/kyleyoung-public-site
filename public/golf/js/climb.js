// Getting over things on foot: a vault up to about 1.1 m, a climb up to about 2.2 m, and up onto what is wide enough
// to stand on. Pure: no DOM, no three.js. avatar.js asks planClimb when jump is pressed and then follows climbStep;
// human-body.js draws it. The whole width of the body is checked along the whole way, so nobody passes through or
// into a building, a tree, a bridge's parapet or the edge of the town: whatever has no known height is not climbed.

/** Heights above the feet, thicknesses and drops, metres. */
export const CLIMB = Object.freeze({ least: 0.45, vault: 1.12, most: 2.2, thick: 1.3, slide: 2.1, onto: 1.6, drop: 3 });
const STEP = 0.05;
const smooth = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** The way straight at what the body has met at (x, z), or null when that is a corner with no clear face. */
export function squareOn(env, x, z, r, y) {
  let nx = 0, nz = 0;
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    if (!env.blocked(x + c * 0.12, z + s * 0.12, r, y)) { nx += c; nz += s; }
  }
  const l = Math.hypot(nx, nz);
  return l > 1 ? [-nx / l, -nz / l] : null;
}

/** How far along (ux, uz) the body can go before it meets something, or null within `reach`. */
export function contact(env, a, ux, uz, r, reach) {
  for (let d = STEP; d <= reach; d += STEP) if (env.blocked(a.x + ux * d, a.z + uz * d, r, a.y)) return d;
  return null;
}

/**
 * Can the body at `a` get over or onto what is in front of it?
 * @param {{x: number, y: number, z: number, vx: number, vz: number}} a
 * @param {[number, number]} dir unit direction it is heading for
 * @param {object} env avatar.js Env with topAt(x, z, radius, y): the highest solid there, absolute metres; Infinity
 *   for what can never be climbed, null for nothing
 * @param {number} r the body's radius
 * @returns {object|null} the climb, for climbStep
 */
export function planClimb(a, [ux, uz], env, r) {
  if (!env.topAt) return null;
  const speed = Math.hypot(a.vx, a.vz), reach = 0.55 + 0.2 * speed;
  let near = contact(env, a, ux, uz, r, reach);
  if (near == null) return null;
  const face = squareOn(env, a.x + ux * near, a.z + uz * near, r, a.y);
  if (!face || face[0] * ux + face[1] * uz < 0.6) return null;
  // Go straight over from here, not along the slant of the run.
  [ux, uz] = face;
  near = contact(env, a, ux, uz, r, reach + 0.3);
  if (near == null) return null;
  let top = -Infinity, onto = null;
  const ground = a.y;
  for (let d = near; d <= near + CLIMB.slide + 2 * r + 0.1; d += STEP) {
    const x = a.x + ux * d, z = a.z + uz * d;
    if (!env.inBounds(x, z)) break;
    const here = env.blocked(x, z, r, ground) ? env.topAt(x, z, r, ground) ?? Infinity : -Infinity;
    if (!(here - ground <= CLIMB.most)) break; // a wall, a tree, too high, or something of unknown height
    top = Math.max(top, here);
    const rise = top - ground;
    if (rise < CLIMB.least) { if (here === -Infinity) return null; continue; } // a jump clears that
    const land = env.floorAt(x, z, top + 0.02);
    if (!Number.isFinite(land) || ground - land > CLIMB.drop || env.blocked(x, z, r, land)) continue;
    const plan = { d, land, top, rise };
    if (land > ground + CLIMB.least) { if (!onto && d - near <= CLIMB.onto) onto = plan; continue; }
    const thick = d - near - 2 * r;
    if (thick <= CLIMB.thick || (rise <= CLIMB.vault && speed > 5 && thick <= CLIMB.slide)) return start(a, ux, uz, near, plan, speed, r, false);
    break;
  }
  return onto ? start(a, ux, uz, near, onto, speed, r, true) : null;
}

function start(a, ux, uz, near, { d, land, top, rise }, speed, r, onto) {
  const vault = rise <= CLIMB.vault && !onto, pace = Math.max(speed, 3);
  const c = { kind: onto ? 'onto' : vault ? 'vault' : 'climb', t: 0, x: a.x, y: a.y, z: a.z, ux, uz, near, edge: near + r, d, land, top, rise,
    heading: Math.atan2(ux, -uz), from: a.heading, onto };
  if (vault) {
    c.reach = c.pull = 0;
    c.over = Math.max(0.3, Math.min(0.9, d / Math.max(0.9 * pace, 3.8)));
    c.exit = Math.max(3, speed * 0.92);
  } else {
    c.reach = 0.12 + near / pace;
    c.pull = 0.2 + 0.26 * Math.max(0, rise - 0.7);
    c.over = onto ? 0.34 : 0.42;
    c.exit = onto ? 0.8 : 1.6;
  }
  c.T = c.reach + c.pull + c.over;
  // Where the hands let go: on what was climbed, or a short drop above the ground, which the ordinary fall finishes.
  c.end = onto ? land : Math.max(land, vault ? a.y + Math.max(0, rise - 0.4) - 0.25 : top - 1.15);
  return c;
}

/** Where the feet are `t` seconds into a climb: [metres along, height]. */
export function climbAt(c, t) {
  if (c.kind === 'vault') {
    const u = Math.min(1, t / c.over), mid = Math.min(0.8, (c.near + c.d) / 2 / c.d), lift = Math.max(0, c.rise - 0.4);
    const up = c.y + lift;
    return [c.d * u, u < mid ? mix(c.y, up, smooth(u / mid)) : mix(up, Math.min(up, c.end), smooth((u - mid) / (1 - mid)))];
  }
  const at = Math.max(0, c.near - 0.04), hang = c.y + Math.min(0.18, 0.1 * c.rise), hold = Math.max(hang, c.top - 0.8);
  if (t < c.reach) return [at * smooth(t / c.reach), mix(c.y, hang, smooth(t / c.reach) ** 3)];
  if (t < c.reach + c.pull) return [at, mix(hang, hold, smooth((t - c.reach) / c.pull))];
  const u = Math.min(1, (t - c.reach - c.pull) / c.over);
  const peak = c.onto && c.land > c.top - 0.1 ? c.land : c.top - 0.38; // a truck bed: over its wall, then down inside
  return [mix(at, c.d, smooth((u - 0.12) / 0.88)), u < 0.55 ? mix(hold, peak, smooth(u / 0.55)) : mix(peak, c.end, smooth((u - 0.55) / 0.45))];
}

/** Carry the avatar `h` seconds along its climb. At the end it is on its feet again, or a short drop above the ground. */
export function climbStep(a, h) {
  const c = a.climb, before = climbAt(c, c.t);
  c.t = Math.min(c.T, c.t + h);
  const [s, y] = climbAt(c, c.t), v = (s - before[0]) / h;
  a.x = c.x + c.ux * s;
  a.z = c.z + c.uz * s;
  a.y = y;
  a.vx = c.ux * v;
  a.vz = c.uz * v;
  a.vy = 0;
  a.onGround = false;
  a.air = 0;
  const turn = Math.atan2(Math.sin(c.heading - c.from), Math.cos(c.heading - c.from));
  a.heading = Math.atan2(Math.sin(c.from + turn * smooth(c.t / 0.16)), Math.cos(c.from + turn * smooth(c.t / 0.16)));
  if (c.t < c.T) return;
  a.climb = null;
  a.vx = c.ux * c.exit;
  a.vz = c.uz * c.exit;
  a.onGround = y - c.land < 0.02;
  if (!a.onGround) a.vy = -1.6;
}
