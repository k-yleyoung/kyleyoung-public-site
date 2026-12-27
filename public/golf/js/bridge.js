// Deck height and guardrail tests use the same cross section as rendering.
const ABUTMENT = 4;
export const PARAPET_WIDTH = .38;

export function deckHeight(bridge, fraction) {
  const profile = bridge.deck;
  // The first profile point at or past `fraction` (a plain loop: this runs for every height query on a bridge).
  let next = -1;
  for (let i = 0; i < profile.length; i++) if (profile[i][0] >= fraction) { next = i; break; }
  if (next <= 0) return profile[next < 0 ? profile.length - 1 : 0][1];
  const [t0, y0] = profile[next - 1];
  const [t1, y1] = profile[next];
  return y0 + (y1 - y0) * (fraction - t0) / (t1 - t0);
}

export function bridgeFrame(bridge) {
  const dx = bridge.b[0] - bridge.a[0], dz = bridge.b[1] - bridge.a[1];
  const length = Math.hypot(dx, dz);
  const reach = bridge.half + 1 + (bridge.approach ?? 0);
  return { ...bridge, dx: dx / length, dz: dz / length, length,
    box: [Math.min(bridge.a[0], bridge.b[0]) - reach, Math.min(bridge.a[1], bridge.b[1]) - reach,
          Math.max(bridge.a[0], bridge.b[0]) + reach, Math.max(bridge.a[1], bridge.b[1]) + reach] };
}

export function bridgeCoordinates(bridge, x, z) {
  const box = bridge.box;
  if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) return null;
  const dx = x - bridge.a[0], dz = z - bridge.a[1];
  return { along: dx * bridge.dx + dz * bridge.dz, across: -dx * bridge.dz + dz * bridge.dx };
}

const NEAR = 64; // metres a side

/** The squares of the map that any bridge's box touches. Every height query asks about bridges, and hardly one is near any. */
export function bridgeSquares(bridges) {
  const x0 = Math.min(...bridges.map(b => b.box[0])), z0 = Math.min(...bridges.map(b => b.box[1]));
  const x1 = Math.max(...bridges.map(b => b.box[2])), z1 = Math.max(...bridges.map(b => b.box[3]));
  const columns = bridges.length ? Math.floor((x1 - x0) / NEAR) + 1 : 0, rows = bridges.length ? Math.floor((z1 - z0) / NEAR) + 1 : 0;
  const near = new Uint8Array(columns * rows);
  for (const { box } of bridges) {
    for (let j = Math.floor((box[1] - z0) / NEAR); j <= Math.floor((box[3] - z0) / NEAR); j++) {
      for (let i = Math.floor((box[0] - x0) / NEAR); i <= Math.floor((box[2] - x0) / NEAR); i++) near[j * columns + i] = 1;
    }
  }
  return { bridges, x0, z0, x1, z1, columns, near }; // no bridges: x0 is Infinity, so nothing is inside
}

/** False where no bridge can be. */
export function nearBridge(squares, x, z) {
  return x >= squares.x0 && x <= squares.x1 && z >= squares.z0 && z <= squares.z1
    && squares.near[((z - squares.z0) / NEAR | 0) * squares.columns + ((x - squares.x0) / NEAR | 0)] === 1;
}

/** bridgeCoordinates written into `out` ({along, across}) without allocating; false outside the bridge's box. */
export function bridgeCoordinatesInto(bridge, x, z, out) {
  const box = bridge.box;
  if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) return false;
  const dx = x - bridge.a[0], dz = z - bridge.a[1];
  out.along = dx * bridge.dx + dz * bridge.dz;
  out.across = -dx * bridge.dz + dz * bridge.dx;
  return true;
}

export function bridgeSurface(bridge, along, ground) {
  const end = Math.min(along, bridge.length - along);
  const approach = bridge.approach ?? 0;
  const t = Math.max(0, Math.min(1, approach ? 1 + end / approach : end / ABUTMENT));
  const grade = deckHeight(bridge, along / bridge.length);
  return ground + (grade - ground) * t * t * (3 - 2 * t);
}
