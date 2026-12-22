import * as THREE from 'three';
import { addLettering, Mesher, towerMaterial } from './calhoun-tower.js';

// White pedestal water tower beside the school track on Miller Street: CHILLICOTHE toward the town, HORNETS over a small
// hornet toward the west. Position crossed from views 4683, 0345 and 5132 (they agree within two metres), sizes read
// from 4683 and 0345 (June 2026). It is missing from the map data and from the survey returns.
export const HORNETS_TOWER = Object.freeze({
  center: Object.freeze([-389.5, 1208.5]),
  height: 48.9,
  tankRadius: 9.7,
  // [radius, height above grade] up the flared base, stem, bowl and dome.
  profile: Object.freeze([[4.3, -.6], [4.25, 0], [3.8, 1.8], [3.05, 5.2], [2.3, 8.6], [1.97, 10.4], [1.95, 32], [2.3, 32.5]]),
  bowl: Object.freeze([[2.3, 32.5], [4.6, 34.7], [6.8, 36.8], [8.3, 38.3], [8.9, 39.1]]),
  dome: Object.freeze([[8.9, 39.1], [9.45, 40.4], [9.7, 41.9], [9.65, 43.2], [9.3, 44.5], [8.5, 45.8], [7.2, 47], [5.4, 47.9], [3.2, 48.5], [1.2, 48.8], [.35, 48.9], [.3, 49.5], [0, 49.5]]),
  east: -.075, west: -2.53,
});
const WHITE = [.93, .94, .925], SHADE = [.42, .40, .34], MAROON = [.42, .1, .12], INK = [.1, .11, .14], WING = [.62, .64, .66];

/** Radius of the painted tank wall at a height above grade. */
export function tankRadiusAt(h) {
  const rows = HORNETS_TOWER.dome;
  for (let i = 1; i < rows.length; i++) {
    const [r0, h0] = rows[i - 1], [r1, h1] = rows[i];
    if (h <= h1) return r0 + (r1 - r0) * Math.max(0, h - h0) / (h1 - h0);
  }
  return 0;
}

export function buildHornetsTower(world, lighting) {
  const T = HORNETS_TOWER, [cx, cz] = T.center, h = world?.heightAt?.(cx, cz), datum = Number.isFinite(h) ? h : 236.3;
  const steel = new Mesher(), paint = new Mesher(), letters = [], at = h => tankRadiusAt(h) + .035;
  steel.lathe(T.profile, 28, cx, datum, cz, WHITE);
  steel.lathe(T.bowl, 36, cx, datum, cz, SHADE);
  steel.lathe(T.dome, 36, cx, datum, cz, WHITE);
  // Vent, rail and the aerials round the crown.
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = cx + 2.4 * Math.cos(a), z = cz + 2.4 * Math.sin(a); steel.tube([x, datum + 48.4, z], [x, datum + (i % 2 ? 50.1 : 51.6), z], .05, 4, WHITE); }
  addLettering(paint, 'CHILLICOTHE', cx, cz, datum, T.east, 0, letters, { height: 2.3, xScale: 1.5, stroke: .36, gap: .36, radius: 9.7, centre: 43.6, radiusAt: at });
  addLettering(paint, 'HORNETS', cx, cz, datum, T.west, 1, letters, { height: 2.1, xScale: 1.3, stroke: .32, gap: .34, radius: 9.7, centre: 44, radiusAt: at });
  const spot = (u, v, k = 0) => { const a = T.west - u / 9.7, r = at(v) + k; return [cx + r * Math.cos(a), datum + v, cz + r * Math.sin(a)]; };
  const blob = (u, v, ru, rv, turn, colour, k) => {
    const p = i => { const t = i * Math.PI / 6, x = ru * Math.cos(t), y = rv * Math.sin(t); return spot(u + x * Math.cos(turn) - y * Math.sin(turn), v + x * Math.sin(turn) + y * Math.cos(turn), k); };
    const n = [Math.cos(T.west), 0, Math.sin(T.west)];
    for (let i = 1; i < 11; i++) for (const q of [p(0), p(i), p(i + 1)]) paint.vert(q, n, colour);
  };
  // The hornet: two raised wings, a striped maroon body and a head.
  blob(.35, 41.95, 1.15, .4, .75, WING, 0); blob(1.05, 41.75, 1.0, .36, .3, WING, .005);
  blob(-.1, 40.75, 1.35, .62, -.35, MAROON, .01); blob(-1.45, 41.25, .55, .5, 0, MAROON, .012);
  for (const u of [.25, .75]) blob(u, 40.75 - u * .36, .12, .5, -.35, INK, .02);
  blob(1.35, 40.2, .4, .14, -.5, INK, .015); blob(-1.6, 41.35, .13, .13, 0, WHITE, .022);

  const group = new THREE.Group(), site = { center: T.center, datum };
  group.name = 'hornets-tower';
  const body = new THREE.Mesh(steel.geometry(), towerMaterial(lighting, false, site)), sign = new THREE.Mesh(paint.geometry(), towerMaterial(lighting, true, site));
  body.name = 'hornets-tower-steel'; sign.name = 'hornets-tower-lettering'; sign.renderOrder = 1;
  group.add(body, sign); group.userData.letters = letters;
  return group;
}
