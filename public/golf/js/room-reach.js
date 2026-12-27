// Where somebody can walk in a furnished room, and what they get to: homes (dwelling-plan.js) and shops (place-rooms.js)
// ask it before they keep a piece of furniture nobody strictly needs. Pure module: no DOM, no three.js, no clock.

/**
 * Walk a room on a grid from a point, keeping `body` metres from everything.
 * @param {{x, z, w, d}} room
 * @param {{x, z}} start a doorway
 * @param {{x, z, w, d}[]} props what stands in the room
 * @returns {{at: (x: number, z: number) => boolean, beside: (p: object, arm: number) => boolean}|null} null when the doorway itself is blocked
 */
export function reachOf(room, start, props, { step = 0.17, body = 0.4 } = {}) {
  const W = room.w - 2 * (body + 0.075), D = room.d - 2 * (body + 0.075), nx = Math.max(1, Math.floor(W / step) + 1), nz = Math.max(1, Math.floor(D / step) + 1);
  const x0 = room.x - (nx - 1) * step / 2, z0 = room.z - (nz - 1) * step / 2, cells = new Uint8Array(nx * nz); // 0 free, 1 taken, 2 reached
  const range = (mid, half, from, n) => [Math.max(0, Math.ceil((mid - half - from) / step)), Math.min(n - 1, Math.floor((mid + half - from) / step))];
  for (const p of props) { const [i0, i1] = range(p.x, p.w / 2 + body, x0, nx), [j0, j1] = range(p.z, p.d / 2 + body, z0, nz); for (let j = j0; j <= j1; j++) cells.fill(1, i0 + j * nx, Math.max(i0, i1 + 1) + j * nx); }
  const cell = (x, z) => Math.min(nx - 1, Math.max(0, Math.round((x - x0) / step))) + nx * Math.min(nz - 1, Math.max(0, Math.round((z - z0) / step)));
  const todo = [cell(start.x, start.z)];
  if (cells[todo[0]]) return null;
  cells[todo[0]] = 2;
  while (todo.length) {
    const c = todo.pop(), i = c % nx;
    for (const n of [i + 1 < nx ? c + 1 : -1, i ? c - 1 : -1, c + nx, c - nx]) if (n >= 0 && n < cells.length && !cells[n]) { cells[n] = 2; todo.push(n); }
  }
  return {
    at: (x, z) => cells[cell(x, z)] === 2,
    beside: (p, arm) => {
      const [i0, i1] = range(p.x, p.w / 2 + arm, x0, nx), [j0, j1] = range(p.z, p.d / 2 + arm, z0, nz);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (cells[i + j * nx] === 2) return true;
      return false;
    },
  };
}
