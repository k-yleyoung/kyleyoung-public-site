// Lines and points drawn on the picture by hand, moved to where the game has that ground (shift.py).
import { existsSync, readFileSync } from 'node:fs';
import { M } from './base.mjs';
const file = new URL('./shift.json', import.meta.url), table = existsSync(file) ? JSON.parse(readFileSync(file)) : {};
const beyond = (t, x, z) => Math.max(t.x0 - x, x - t.x1, 0) + Math.max(t.z0 - z, z - t.z1, 0);
const nearest = (x, z) => M.tiles.reduce((best, t) => (beyond(t, x, z) < beyond(best, x, z) ? t : best));
/** A point of the picture (what follows its two numbers is kept). */
export function toGame([x, z, ...rest]) {
  const [east, south] = table[nearest(x, z).file] ?? [0, 0];
  return [+(x - east).toFixed(2), +(z - south).toFixed(2), ...rest];
}
/** A box [x0, z0, x1, z1]. */
export const boxToGame = ([a, b, c, d]) => [...toGame([a, b]), ...toGame([c, d])];
