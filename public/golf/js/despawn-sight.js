// Despawn sight: could anything at (x, z) be on someone's screen? Things that spawn (bodies, wrecks, tow-aways,
// emergency vehicles leaving, drivers who ran off) only vanish when this says no, so nothing pops out in plain view.
// Pure: no three.js, no DOM, no clock.
//
// Players are {x, z, view?, heading?}. `view` is the camera yaw (forward = [sin, -cos], the game's heading
// convention); without it the heading stands in. A player with neither only "sees" what is within `close`.
import { hypot } from './object-shape.js';

export const SIGHT = Object.freeze({
  far: 460, // m: beyond this nothing is drawn (the vehicle draw square is 450 m)
  close: 30, // m: this close it is on screen as soon as the camera swings round
  halfAngle: (62 * Math.PI) / 180, // the camera's half field of view across the screen, with a margin
});

const COS2 = Math.cos(SIGHT.halfAngle) ** 2;

/**
 * @param {Iterable<{x:number, z:number, view?:number, heading?:number}>|null|undefined} players
 * @param {number} x
 * @param {number} z
 * @param {number} [far] beyond this from every player it is out of sight
 * @param {number} [close] within this of a player it counts as seen whatever the view
 * @returns {boolean}
 */
export function inSight(players, x, z, far = SIGHT.far, close = SIGHT.close) {
  if (!players || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  for (const p of players) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const dx = x - p.x, dz = z - p.z;
    if (dx > far || dx < -far || dz > far || dz < -far) continue;
    const d2 = dx * dx + dz * dz;
    if (d2 > far * far) continue;
    if (d2 < close * close) return true;
    const yaw = Number.isFinite(p.view) ? p.view : p.heading;
    if (!Number.isFinite(yaw)) continue;
    const ahead = dx * Math.sin(yaw) - dz * Math.cos(yaw);
    if (ahead > 0 && ahead * ahead >= COS2 * d2) return true;
  }
  return false;
}

/** Nearest distance from (x, z) to any player (Infinity with none). */
export function nearestPlayer(players, x, z) {
  let best = Infinity;
  for (const p of players ?? []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const d = hypot(p.x - x, p.z - z);
    if (d < best) best = d;
  }
  return best;
}
