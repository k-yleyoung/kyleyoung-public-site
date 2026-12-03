// Deck height and guardrail tests use the same cross section as rendering.
const ABUTMENT = 4;
export const PARAPET_WIDTH = .38;

export function deckHeight(bridge, fraction) {
  const profile = bridge.deck;
  const next = profile.findIndex(([at]) => at >= fraction);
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
  const [x0, z0, x1, z1] = bridge.box;
  if (x < x0 || x > x1 || z < z0 || z > z1) return null;
  const dx = x - bridge.a[0], dz = z - bridge.a[1];
  return { along: dx * bridge.dx + dz * bridge.dz, across: -dx * bridge.dz + dz * bridge.dx };
}

export function bridgeSurface(bridge, along, ground) {
  const end = Math.min(along, bridge.length - along);
  const approach = bridge.approach ?? 0;
  const t = Math.max(0, Math.min(1, approach ? 1 + end / approach : end / ABUTMENT));
  const grade = deckHeight(bridge, along / bridge.length);
  return ground + (grade - ground) * t * t * (3 - 2 * t);
}
