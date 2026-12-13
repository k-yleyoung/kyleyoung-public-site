// How the people inside an interior react to a drawn gun and to gunfire. A seen weapon makes them
// wary; a gun pointed at someone gets their hands up (a clerk at the till hands over the cash);
// gunfire sends patrons running for the exit, behind cover or to the floor, staff duck behind their
// counters, and performers run backstage. Without new threats the room settles: people get up,
// stay nervous for a while and go back to what they were doing. Those who left the building stay
// gone; performers come back out from backstage once the room is calm and nobody is down.
// Pure module: no DOM, no three.js, no clock; randomness only through a passed-in rng.

/** Tuning (metres, seconds, radians, m/s). */
export const PANIC = Object.freeze({
  notice: 11, // a drawn gun is noticed this close, in clear sight
  spread: 14, // word of a drawn gun spreads to people this close
  aimCone: 0.13,
  aimRange: 18,
  aimMemory: 0.6, // seconds a pointed gun keeps counting as pointed
  calmAfter: 16, // seconds after the last threat before people get up
  settle: 10, // nervous seconds before going back to normal
  surrenderHold: 3.2,
  handoverAfter: 0.9,
  handoverTime: 2.4,
  fleeSpeed: 3.6,
  hideSpeed: 2.8,
  leaveSpeed: 1.45,
  backSpeed: 0.8,
  exitReach: 0.9,
  radius: 0.28,
  screamsPerShot: 4,
});

export const PANIC_STATES = Object.freeze(['calm', 'alert', 'surrender', 'handover', 'cower', 'duck', 'flee', 'hide', 'gone', 'down']);
const BUSY = new Set(['cower', 'duck', 'flee', 'hide', 'gone', 'down']);
const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const finite = (...v) => v.every(Number.isFinite);

/** A small non-negative integer from any id, for per-person variety. */
export function seedOf(id) {
  if (Number.isFinite(id)) return Math.abs(Math.floor(id)) % 100003;
  let h = 7;
  for (const ch of String(id ?? '')) h = (h * 31 + ch.charCodeAt(0)) % 100003;
  return h;
}

/**
 * An occupant. role: 'staff' | 'patron' | 'child' | 'performer'. `till` marks the clerk who
 * keeps the register; `counter` staff behind a counter; `seated` people who stay in their seats
 * (club booths); `fixed` people who react where they are (skaters on a rink); `escape` an optional
 * private way out (a stage's back door); `protect` people who can never be hurt.
 */
export function newPerson({ id, role = 'patron', x, z, y = 0, heading = 0, till = false, counter = false, seated = false,
  fixed = false, escape = null, child = false, protect = false, health = 60 } = {}) {
  return {
    id, role, x, z, y, heading, home: { x, z, heading }, till, counter, seated, fixed: fixed || seated, escape,
    child: child || role === 'child', protected: protect || child || role === 'child', stunUntil: -Infinity, away: false,
    seed: seedOf(id),
    state: 'calm', since: 0, react: Infinity, next: null, fear: 0, seen: false, aimedAt: -Infinity, screamAt: -Infinity,
    health, hurtAt: -Infinity, stagger: 0, target: null, stuck: 0, brave: 0, moving: 0, pose: null, poseW: 0, prevPose: null,
    prevW: 0, anim: 'idle', fall: null, released: true,
  };
}

/**
 * The reaction state of one interior.
 * @param {object} layout interiors.js layout (doors, size)
 * @param {object[]} people from newPerson
 */
export function newCrowd(layout, people = []) {
  const exit = (layout?.doors ?? []).find((d) => d.exit) ?? null;
  const [W, D] = layout?.size ?? [10, 10];
  return {
    people, time: 0, alarm: 0, lastThreat: -Infinity, lastShot: -Infinity, shots: 0, screams: 0, handed: false,
    exit: exit ? { x: exit.x, z: exit.z } : null, size: [W, D], field: null, events: [],
  };
}

/** Add a person to a crowd (late joiners: a visitor first drawn after the crowd was made). */
export function joinCrowd(crowd, person) {
  if (!crowd.people.includes(person)) crowd.people.push(person);
  // People who walk into a room that is already in uproar are frightened at once.
  if (crowd.alarm >= 3 && !BUSY.has(person.state)) { person.react = crowd.time + 0.3; person.next = 'shot'; }
  return person;
}

function setState(crowd, p, state) {
  if (p.state === state) return;
  p.state = state;
  p.since = crowd.time;
  p.stuck = 0;
  p.released = state === 'calm';
}

function scream(crowd, p, rng, force = false) {
  if (p.state === 'down' || p.state === 'gone') return;
  if (!force && (crowd.screams >= PANIC.screamsPerShot || crowd.time - p.screamAt < 2.6 || rng() > 0.72)) return;
  crowd.screams++;
  p.screamAt = crowd.time;
  crowd.events.push({ type: 'scream', id: p.id, x: p.x, z: p.z, pitch: 0.82 + 0.4 * rng() + (p.child ? 0.35 : 0) });
}

/** Can a person run for the exit without passing the shooter? */
export function exitRouteClear(crowd, p, player) {
  const e = crowd.exit;
  if (!e) return false;
  if (!player || !finite(player.x, player.z)) return true;
  const toExit = Math.hypot(e.x - p.x, e.z - p.z);
  const playerExit = Math.hypot(e.x - player.x, e.z - player.z);
  if (playerExit < 2.6) return false;
  const px = player.x - p.x, pz = player.z - p.z, pd = Math.hypot(px, pz);
  if (pd > toExit + 1.5) return true;
  const ex = e.x - p.x, ez = e.z - p.z;
  const cos = (px * ex + pz * ez) / Math.max(1e-6, pd * toExit);
  return cos < Math.cos(0.75) || pd < 0.8;
}

/** Choose how a person responds to gunfire. */
function frighten(crowd, p, player, rng) {
  if (p.state === 'down' || p.state === 'gone') return;
  scream(crowd, p, rng);
  const aimed = crowd.time - p.aimedAt < PANIC.aimMemory;
  if (p.role === 'performer') { setState(crowd, p, 'flee'); return; }
  if (p.fixed) { setState(crowd, p, aimed ? 'surrender' : 'cower'); return; }
  if (p.role === 'staff' && p.counter) { setState(crowd, p, aimed ? 'surrender' : 'duck'); return; }
  if (aimed && rng() < 0.7) { setState(crowd, p, 'surrender'); return; }
  const route = exitRouteClear(crowd, p, player);
  const r = rng();
  if (p.child) setState(crowd, p, route ? 'flee' : 'hide');
  else if (route) setState(crowd, p, r < 0.62 ? 'flee' : r < 0.86 ? 'hide' : 'cower');
  else setState(crowd, p, r < 0.6 ? 'hide' : 'cower');
}

/**
 * A shot was fired inside: everyone hears it. `at` is the shooter's local [x, z].
 * @param {object} crowd
 * @param {{x: number, z: number}} shooter
 */
export function crowdShot(crowd, shooter, rng) {
  crowd.alarm = 3;
  crowd.lastShot = crowd.lastThreat = crowd.time;
  // Another player's shot: people react to where it came from rather than to the local player.
  crowd.shooter = shooter?.remote && finite(shooter.x, shooter.z) ? { x: shooter.x, z: shooter.z } : null;
  crowd.shots++;
  crowd.screams = 0;
  for (const p of crowd.people) {
    if (p.state === 'down' || p.state === 'gone') continue;
    p.fear = 1;
    // Already running or hiding: keep going. Others react after a startle.
    if (p.state === 'flee' || p.state === 'hide' || p.state === 'cower' || p.state === 'duck') continue;
    const d = shooter ? Math.hypot(p.x - shooter.x, p.z - shooter.z) : 8;
    // A rapid string of shots must not keep postponing the startle: keep the earliest.
    p.react = Math.min(p.react, crowd.time + 0.06 + Math.min(0.5, d * 0.02) + 0.22 * rng());
    p.next = 'shot';
  }
}

/**
 * A person was struck. `kill` puts them down for good; otherwise they stagger and run.
 * @returns {boolean} whether the person went down
 */
export function crowdHit(crowd, p, { damage = 0, kill = false, dir = null } = {}, rng = Math.random) {
  if (!p || p.protected || p.child || p.state === 'gone' || p.state === 'down') return false;
  p.health = Math.max(0, (p.health ?? 60) - Math.max(0, damage));
  p.hurtAt = crowd.time;
  if (kill || p.health <= 0) {
    p.health = 0;
    setState(crowd, p, 'down');
    p.fall = dir && finite(dir[0], dir[2]) ? { vx: dir[0] * 2.6, vz: dir[2] * 2.6 } : { vx: 0, vz: 0 };
    p.anim = 'down';
    return true;
  }
  p.stagger = 1;
  p.stunUntil = crowd.time + 0.55;
  scream(crowd, p, rng, true);
  if (!p.fixed && p.role !== 'staff') setState(crowd, p, exitRouteClear(crowd, p, null) ? 'flee' : 'hide');
  else setState(crowd, p, p.seated ? 'cower' : p.fixed ? 'cower' : 'duck');
  return false;
}

/**
 * A distance field over the interior from its exit (cells of `cell` metres, -1 where blocked or
 * unreachable). Built a slice at a time by fieldStep so the first scare does not stall a frame.
 */
export function newField(crowd, cell) {
  const [W, D] = crowd.size;
  const size = Math.max(0.3, cell ?? Math.max(0.35, Math.sqrt((W * D) / 9000)));
  const nx = Math.max(1, Math.ceil(W / size)), nz = Math.max(1, Math.ceil(D / size));
  return { cell: size, nx, nz, x0: -W / 2, z0: -D / 2, open: new Uint8Array(nx * nz), dist: new Float32Array(nx * nz).fill(-1), row: 0, ready: false };
}

/** Advance the field build by up to `budget` cells; true when it is complete. */
export function fieldStep(crowd, blocked, budget = 3000) {
  const f = crowd.field ??= newField(crowd);
  if (f.ready) return true;
  const { nx, nz, cell, x0, z0, open } = f;
  let done = 0;
  while (f.row < nz && done < budget) {
    const j = f.row++;
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
      open[j * nx + i] = blocked(x, z, PANIC.radius) ? 0 : 1;
    }
    done += nx;
  }
  if (f.row < nz) return false;
  // Breadth-first from the cells nearest the exit (8-connected, diagonal steps cost √2 cells).
  const e = crowd.exit;
  const dist = f.dist;
  const queue = new Int32Array(nx * nz);
  let head = 0, tail = 0;
  if (e) {
    const ei = Math.min(nx - 1, Math.max(0, Math.floor((e.x - x0) / cell)));
    const ej = Math.min(nz - 1, Math.max(0, Math.floor((e.z - z0) / cell)));
    for (let r = 0; r <= 3 && tail === 0; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = ei + di, j = ej + dj;
        if (i < 0 || j < 0 || i >= nx || j >= nz || !open[j * nx + i] || dist[j * nx + i] >= 0) continue;
        dist[j * nx + i] = 0;
        queue[tail++] = j * nx + i;
      }
    }
  }
  // Breadth-first: every cell is visited once, which is close enough for steering downhill.
  while (head < tail) {
    const k = queue[head++];
    const i = k % nx, j = (k - i) / nx, base = dist[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a;
      if (!open[n] || dist[n] >= 0) continue;
      // No corner cutting past a blocked cell.
      if (di && dj && (!open[j * nx + a] || !open[b * nx + i])) continue;
      dist[n] = base + (di && dj ? 1.4142 : 1);
      queue[tail++] = n;
    }
  }
  f.ready = true;
  return true;
}

const WAY = [0, 0, 0];

/**
 * The next waypoint toward the exit from (x, z) as [x, z, cells from the exit] (a shared array,
 * valid until the next call), or null where the field does not reach.
 */
export function fieldNext(field, x, z) {
  if (!field?.ready) return null;
  const { nx, nz, cell, x0, z0, dist } = field;
  let i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell);
  if (i < 0 || j < 0 || i >= nx || j >= nz) return null;
  let k = j * nx + i;
  if (dist[k] < 0) {
    // Standing on a blocked cell edge: step to the nearest reachable neighbour.
    let best = -1, bd = Infinity;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a;
      if (dist[n] >= 0 && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = n; }
    }
    if (best < 0) return null;
    WAY[0] = x0 + ((best % nx) + 0.5) * cell; WAY[1] = z0 + (Math.floor(best / nx) + 0.5) * cell; WAY[2] = dist[best];
    return WAY;
  }
  // Look two cells ahead for a smoother line (never diagonally past a blocked corner).
  for (let hop = 0; hop < 2; hop++) {
    const ci = k % nx, cj = (k - ci) / nx;
    let best = k, bd = dist[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = ci + di, b = cj + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a;
      if (di && dj && (dist[cj * nx + a] < 0 || dist[b * nx + ci] < 0)) continue;
      if (dist[n] >= 0 && dist[n] < bd - 1e-4) { bd = dist[n]; best = n; }
    }
    if (best === k) break;
    k = best;
  }
  WAY[0] = x0 + ((k % nx) + 0.5) * cell; WAY[1] = z0 + (Math.floor(k / nx) + 0.5) * cell; WAY[2] = dist[k];
  return WAY;
}

const OPEN_FLOOR = { blocked: () => false, player: null };
const NO_THREATS = Object.freeze([]);

/** The nearest armed threat to a person, else the player (who may be unarmed), else null. */
function nearestThreat(threats, p, player) {
  let best = null, bd = Infinity;
  for (const T of threats) {
    if (!T?.armed || !finite(T.x, T.z)) continue;
    const d = Math.hypot(p.x - T.x, p.z - T.z);
    if (d < bd) { bd = d; best = T; }
  }
  return best ?? player;
}

function turnTo(p, yaw, dt, rate = 7) {
  p.heading = wrap(p.heading + Math.max(-rate * dt, Math.min(rate * dt, wrap(yaw - p.heading))));
}

/** Can a person step to (x, z)? Someone already wedged against furniture may step out of it. */
function free(ctx, p, x, z, wedged) {
  return (wedged || !ctx.blocked(x, z, PANIC.radius)) && !nearPlayer(ctx.player, x, z, p);
}

/** Step toward (tx, tz); slides along obstacles. Returns the distance moved. */
function moveToward(p, tx, tz, speed, dt, ctx) {
  const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
  if (!(dist > 1e-4) || !(dt > 0)) return 0;
  const step = Math.min(dist, speed * dt);
  const ux = dx / dist, uz = dz / dist;
  const wedged = ctx.blocked(p.x, p.z, PANIC.radius * 0.6);
  let nx = p.x + ux * step, nz = p.z + uz * step, moved = 0;
  if (free(ctx, p, nx, nz, wedged)) { p.x = nx; p.z = nz; moved = step; }
  else if (free(ctx, p, p.x + ux * step, p.z, wedged)) { p.x += ux * step; moved = Math.abs(ux * step); }
  else if (free(ctx, p, p.x, p.z + uz * step, wedged)) { p.z += uz * step; moved = Math.abs(uz * step); }
  else {
    // Sidestep around the obstacle, alternating sides by person.
    const side = p.seed % 2 ? 1 : -1;
    for (let k = 0; k < 2 && !moved; k++) {
      const sg = k ? -side : side;
      nx = p.x - uz * step * sg; nz = p.z + ux * step * sg;
      if (free(ctx, p, nx, nz, wedged)) { p.x = nx; p.z = nz; moved = step * 0.7; }
    }
    // Sidestepping is not progress: someone who only shuffles sideways is cornered.
    if (moved) { p.stuck += dt * 0.6; turnTo(p, Math.atan2(ux, -uz), dt, 9); p.away = true; return moved; }
  }
  if (moved > 0) { turnTo(p, Math.atan2(ux, -uz), dt, 9); p.away = true; }
  p.stuck = moved > step * 0.25 ? Math.max(0, p.stuck - dt) : p.stuck + dt;
  return moved;
}

function nearPlayer(player, x, z, p) {
  if (!player || !finite(player.x, player.z)) return false;
  const now = Math.hypot(p.x - player.x, p.z - player.z);
  const next = Math.hypot(x - player.x, z - player.z);
  return next < 0.62 && next < now;
}

/** A spot behind the nearest large furniture, on the far side from the shooter. */
export function coverSpot(layout, p, player, blocked) {
  let best = null, score = Infinity;
  for (const q of layout?.props ?? []) {
    if (!(q.h >= 0.85) || q.kind === 'dancer') continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
    if (d > 11) continue;
    // Away from the shooter across the prop.
    let ax = q.x - (player?.x ?? p.x), az = q.z - (player?.z ?? p.z);
    const al = Math.hypot(ax, az) || 1;
    ax /= al; az /= al;
    const reach = Math.abs(ax) * q.w / 2 + Math.abs(az) * q.d / 2 + PANIC.radius + 0.22;
    const x = q.x + ax * reach, z = q.z + az * reach;
    if (blocked(x, z, PANIC.radius)) continue;
    const s = Math.hypot(x - p.x, z - p.z) - Math.min(1.5, q.h);
    if (s < score) { score = s; best = [x, z]; }
  }
  return best;
}

function poseFor(p, crowd) {
  switch (p.state) {
    case 'alert': return p.role === 'performer' ? null : 'wary';
    case 'surrender': return p.seated ? 'hands-up-seated' : 'hands-up';
    case 'handover': return 'handover';
    case 'cower': return p.fixed ? 'duck-seated' : 'cower'; // the seated and skaters hunch where they are
    case 'duck': return 'duck';
    case 'calm': return crowd.time - p.hurtAt < 0.45 ? 'flinch' : null;
    default: return null;
  }
}

/**
 * Advance every person by dt. ctx: { dt, rng, layout, blocked(x, z, r), player: {x, z, armed,
 * aimYaw (null when not aiming), atTill}, sees(person) → whether that person can see the player,
 * threats?: everyone with a gun to watch, the player first (other players inside: {x, z, armed,
 * aimYaw}), seesFrom?(person, threat) → whether that person can see that threat }.
 * Events are appended to crowd.events (the caller drains them): scream, fled, handover, calm.
 */
export function crowdStep(crowd, ctx) {
  const dt = Math.max(0, Math.min(0.1, ctx.dt || 0));
  const rng = ctx.rng ?? Math.random;
  const player = ctx.player ?? null;
  crowd.time += dt;
  const t = crowd.time;
  const threats = ctx.threats ?? (player ? [player] : NO_THREATS);
  let armed = false;
  for (const T of threats) armed ||= !!T?.armed;
  // Threat: who sees a gun, and at whom it points.
  for (const p of crowd.people) {
    if (p.state === 'gone' || p.state === 'down') continue;
    for (const T of threats) {
      if (!T?.armed || !finite(T.x, T.z)) continue;
      const dx = p.x - T.x, dz = p.z - T.z, d = Math.hypot(dx, dz);
      const looks = d < PANIC.aimRange && (T === player ? (ctx.sees ? ctx.sees(p) : true) : ctx.seesFrom ? ctx.seesFrom(p, T) : true);
      if (looks && d < PANIC.notice) {
        if (!p.seen) { p.seen = true; p.react = Math.min(p.react, t + 0.25 + 0.45 * rng()); p.next ??= 'gun'; }
        crowd.lastThreat = t;
        crowd.alarm = Math.max(crowd.alarm, 1);
      }
      if (looks && Number.isFinite(T.aimYaw) && d > 0.2) {
        const off = Math.abs(wrap(Math.atan2(dx, -dz) - T.aimYaw));
        if (off < PANIC.aimCone + Math.atan2(0.32, d)) {
          p.aimedAt = t;
          p.aimBy = T;
          crowd.lastThreat = t;
          crowd.alarm = Math.max(crowd.alarm, 2);
        }
      }
    }
  }
  // Word of a gun spreads through the room.
  if (crowd.alarm >= 1) {
    for (const p of crowd.people) {
      if (p.seen || p.state !== 'calm') continue;
      let near = !!player && Math.hypot(p.x - player.x, p.z - player.z) < PANIC.spread;
      for (const T of threats) near ||= T !== player && !!T?.armed && Math.hypot(p.x - T.x, p.z - T.z) < PANIC.spread;
      if (near) {
        p.seen = true;
        p.react = Math.min(p.react, t + 0.9 + 1.4 * rng());
        p.next ??= 'gun';
      }
    }
  }
  const quiet = t - crowd.lastThreat;
  let active = 0;
  let anyDown = null;
  for (const p of crowd.people) {
    p.moving = 0;
    if (p.stagger > 0) p.stagger = Math.max(0, p.stagger - dt * 1.6);
    // Performers wait backstage until the room is calm again, then walk back out to their places.
    if (p.state === 'gone' && p.escape && p.role === 'performer' && crowd.alarm === 0 && !armed
      && t - crowd.lastShot > PANIC.calmAfter + 4 && quiet > PANIC.settle + 2 + (p.seed % 4)
      && !(anyDown ??= crowd.people.some((q) => q.state === 'down'))) {
      setState(crowd, p, 'calm');
      p.x = p.escape[0]; p.z = p.escape[1];
      p.heading = Math.atan2(p.home.x - p.x, p.z - p.home.z);
      p.away = true; p.seen = false; p.react = Infinity; p.next = null;
      crowd.events.push({ type: 'return', id: p.id });
    }
    if (p.state === 'gone' || p.state === 'down') continue;
    const aimed = t - p.aimedAt < PANIC.aimMemory;
    // Whom they watch: whoever pointed a gun at them, else the nearest gun, else the player.
    const src = aimed && p.aimBy ? p.aimBy : nearestThreat(threats, p, player);
    const d = src ? Math.hypot(p.x - src.x, p.z - src.z) : Infinity;
    const facePlayer = src ? Math.atan2(src.x - p.x, p.z - src.z) : p.heading;
    // Pending startle reactions.
    if (t >= p.react) {
      const next = p.next;
      p.react = Infinity;
      p.next = null;
      if (next === 'shot') frighten(crowd, p, crowd.shooter && t - crowd.lastShot < 2 ? crowd.shooter : src, rng);
      else if (next === 'gun' && p.state === 'calm') {
        if (p.role === 'performer' && crowd.alarm >= 1) setState(crowd, p, 'flee');
        else setState(crowd, p, aimed ? 'surrender' : 'alert');
      }
    }
    if (aimed && (p.state === 'calm' || p.state === 'alert') && p.role !== 'performer') setState(crowd, p, 'surrender');
    // A clerk crouched behind the till gets up, hands raised, when the gun is on them across it.
    if (aimed && p.till && player?.atTill && !crowd.handed && (p.state === 'duck' || p.state === 'cower') && t - p.since > 0.6) setState(crowd, p, 'surrender');
    const stunned = t < p.stunUntil;
    switch (stunned ? 'stunned' : p.state) {
      case 'stunned':
        active++;
        break;
      case 'alert': {
        active++;
        turnTo(p, facePlayer, dt, 4);
        if (!p.fixed && armed && d < 3.4) {
          const ax = p.x - src.x, az = p.z - src.z, al = Math.hypot(ax, az) || 1;
          p.moving = moveToward(p, p.x + ax / al, p.z + az / al, PANIC.backSpeed, dt, ctx);
          p.heading = wrap(facePlayer);
        }
        // Some quietly leave when a gun stays out.
        if (!p.fixed && armed && p.role === 'patron' && t - p.since > 2.5 + 3 * ((p.seed * 0.618) % 1) && (p.seed % 3 === 0 || p.child)
          && exitRouteClear(crowd, p, src)) { setState(crowd, p, 'flee'); p.calmLeave = true; }
        if (quiet > PANIC.settle || (!armed && quiet > 3 && crowd.alarm < 3)) { setState(crowd, p, 'calm'); p.seen = false; }
        break;
      }
      case 'surrender': {
        active++;
        turnTo(p, facePlayer, dt, 6);
        if (p.till && aimed && player?.atTill && !crowd.handed && t - p.since > PANIC.handoverAfter) {
          crowd.handed = true;
          setState(crowd, p, 'handover');
          crowd.events.push({ type: 'handover', id: p.id });
          break;
        }
        const released = t - p.aimedAt > PANIC.surrenderHold && (!armed || d > 7);
        if (released) setState(crowd, p, crowd.alarm >= 3 && quiet < PANIC.calmAfter ? (p.counter ? 'duck' : 'cower') : 'alert');
        else if (crowd.alarm >= 3 && !aimed && t - p.aimedAt > 1.6 && !p.fixed && !p.counter && p.role !== 'staff'
          && t - crowd.lastShot < 1 && exitRouteClear(crowd, p, src)) setState(crowd, p, 'flee');
        break;
      }
      case 'handover':
        active++;
        turnTo(p, facePlayer, dt, 6);
        if (t - p.since > PANIC.handoverTime) setState(crowd, p, 'surrender');
        break;
      case 'cower':
      case 'duck': {
        active++;
        // Face away, shielding the head; a cornered person may bolt once the shooter looks away.
        if (src && !p.fixed && p.state === 'cower') turnTo(p, facePlayer + Math.PI, dt, 3);
        if (!p.fixed && p.role !== 'staff' && !aimed && d > 7 && quiet > 3 && t - p.since > 4.5
          && exitRouteClear(crowd, p, src) && ((p.seed * 7) % 5) < 2) setState(crowd, p, 'flee');
        else if (quiet > PANIC.calmAfter) setState(crowd, p, 'alert');
        break;
      }
      case 'hide': {
        active++;
        if (!p.target) p.target = coverSpot(ctx.layout, p, src, ctx.blocked) ?? [p.x, p.z];
        p.moving = moveToward(p, p.target[0], p.target[1], PANIC.hideSpeed, dt, ctx);
        if (Math.hypot(p.target[0] - p.x, p.target[1] - p.z) < 0.25 || p.stuck > 0.9) {
          p.target = null;
          setState(crowd, p, 'cower');
        }
        break;
      }
      case 'flee': {
        active++;
        const speed = p.calmLeave && crowd.alarm < 3 ? PANIC.leaveSpeed : p.role === 'performer' ? 2.4 : PANIC.fleeSpeed;
        if (p.calmLeave && crowd.alarm >= 3) p.calmLeave = false;
        if (p.escape) {
          p.moving = moveToward(p, p.escape[0], p.escape[1], speed, dt, OPEN_FLOOR);
          if (Math.hypot(p.escape[0] - p.x, p.escape[1] - p.z) < 0.3) { setState(crowd, p, 'gone'); crowd.events.push({ type: 'fled', id: p.id }); }
          break;
        }
        const e = crowd.exit;
        if (!e) { setState(crowd, p, 'cower'); break; }
        fieldStep(crowd, ctx.blocked, ctx.fieldBudget ?? 3000);
        const way = fieldNext(crowd.field, p.x, p.z);
        const far = way && way[2] > 1.2;
        p.moving = moveToward(p, far ? way[0] : e.x, far ? way[1] : e.z, speed, dt, ctx);
        if (Math.hypot(e.x - p.x, e.z - p.z) < PANIC.exitReach + 0.4) {
          setState(crowd, p, 'gone');
          crowd.events.push({ type: 'fled', id: p.id });
        } else if (p.stuck > 1.4) {
          setState(crowd, p, exitRouteClear(crowd, p, src) ? 'hide' : 'cower');
        } else if (!exitRouteClear(crowd, p, src) && d < 3 && !p.calmLeave) setState(crowd, p, aimed ? 'surrender' : 'cower');
        break;
      }
      default: // calm: someone who was moved by the scare walks back to their place
        if (p.away && !p.fixed && quiet > 2) {
          const hx = p.home.x, hz = p.home.z;
          // Performers cross their own stage, clear of the room's furniture.
          p.moving = moveToward(p, hx, hz, PANIC.leaveSpeed * 0.85, dt, p.escape ? OPEN_FLOOR : ctx);
          if (Math.hypot(hx - p.x, hz - p.z) < 0.3 || p.stuck > 3) {
            p.away = false; p.stuck = 0;
            if (p.escape) { p.x = hx; p.z = hz; p.heading = p.home.heading; }
          } else p.away = true;
        }
        break;
    }
    // Pose and animation for drawing.
    const pose = poseFor(p, crowd);
    if (pose !== p.pose) {
      if (p.pose && p.poseW > 0.05) { p.prevPose = p.pose; p.prevW = p.poseW; }
      p.pose = pose;
      p.poseW = 0;
    }
    p.poseW = Math.min(1, p.poseW + dt / (pose === 'flinch' ? 0.08 : 0.24));
    p.prevW = Math.max(0, p.prevW - dt / 0.24);
    if (p.prevW <= 0) p.prevPose = null;
    const speed = p.moving / Math.max(1e-4, dt);
    p.anim = p.state === 'down' ? 'down' : stunned || p.stagger > 0.5 && speed < 0.25 ? 'stagger' : speed > 2.1 ? 'flee' : speed > 0.25 ? 'walk' : 'idle';
    p.fear = Math.max(0, p.fear - dt / 30);
  }
  // The room settles.
  if (crowd.alarm >= 3 && quiet > PANIC.calmAfter) crowd.alarm = 1;
  if (crowd.alarm > 0 && crowd.alarm < 3 && quiet > PANIC.settle && !active) {
    crowd.alarm = 0;
    crowd.handed = false;
    crowd.events.push({ type: 'calm' });
  }
  return crowd;
}

/** Whether anyone is still reacting (not calm, not gone, not down). */
export function crowdActive(crowd) {
  return crowd.people.some((p) => !['calm', 'gone', 'down'].includes(p.state));
}
