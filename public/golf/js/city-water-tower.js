import * as THREE from 'three';
import { addLettering, Mesher, towerMaterial } from './calhoun-tower.js';
import { frame, group } from './corridor-photo-fronts.js';

// The city's pale blue water tower north of Liv 230: a wide drum on a fluted steel column. Sizes come from laying the shape over
// street photos 3590, 4094, 4089, 3840, 3942 and 3854 (220 to 615 m away; radii agree within 0.2 m, heights within 0.4 m); the 2020
// laser scan puts the dome at 34.3 m, and the column stands on its mapped outline. Foot, gate and fence: 3826 (June 2026), whose camera
// stood 3.5 m east of its recorded place by the tower's two edges; that puts the gate on the drive in the aerial and the
// door under the sign.
export const CITY_TOWER = Object.freeze({
  id: 328123465,
  center: Object.freeze([620.66, -1105.62]),
  flutes: 48, valley: 8, crest: 8.24, neck: 22.9,
  tankRadius: 11.25, shellBottom: 26.2, shellTop: 32.7,
  dome: Object.freeze([[11.25, 32.7], [11.1, 32.86], [8.6, 33.75], [6, 34.5], [3, 35.05], [0, 35.2]]),
  // Bearings (0 = east, toward south) of the middle of the town's name, of the utility's sign and of the door.
  name: THREE.MathUtils.degToRad(-110), sign: THREE.MathUtils.degToRad(118.5), door: THREE.MathUtils.degToRad(118.5),
});
const T = CITY_TOWER, [CX, CZ] = T.center, TURN = Math.PI * 2, rad = THREE.MathUtils.degToRad;
const lin = hex => new THREE.Color(hex).toArray();
const BLUE = lin('#b3cbd8'), DOME = lin('#cfdfe7'), UNDER = lin('#6f8583'), STEEL = lin('#5d6468'), INK = lin('#16263a'), GREY = lin('#4c6478');
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

/** How deep the flutes are pressed: smooth at the foot and round the service door, full depth above. */
function pressed(angle, y) {
  const off = Math.abs(Math.atan2(Math.sin(angle - T.door), Math.cos(angle - T.door)));
  return Math.min(smooth(.25, 2, y), Math.max(smooth(3.9, 5.4, y), smooth(rad(11), rad(16), off)));
}

/** Radius of the folded column wall: flat crest, slope, flat valley, slope. `k` counts quarters of a flute. */
const columnRadius = (k, angle, y) => {
  const mean = (T.valley + T.crest) / 2, half = (T.crest - T.valley) / 2;
  return mean + (k % 4 < 2 ? half : -half) * pressed(angle, y);
};

function column(m, datum) {
  const n = T.flutes * 4, levels = [-.5, .25, 1.1, 2, 3.9, 5.4, 14], slope = (T.shellBottom - T.neck) / (T.tankRadius - 8.12);
  // Each fold ends where it meets the cone, which gives the scalloped edge seen under the drum.
  const at = (k, y) => { const a = k / n * TURN, r = columnRadius(k, a, y ?? 14), h = y ?? T.neck + (r - 8.12) * slope; return [CX + r * Math.cos(a), datum + h, CZ + r * Math.sin(a)]; };
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let k = 0; k < n; k++) for (let i = 0; i < levels.length; i++) {
    const lo = levels[i], hi = levels[i + 1], [a, b, c, d] = [at(k, lo), at(k + 1, lo), at(k + 1, hi), at(k, hi)];
    const normal = u.fromArray(d).sub(v.fromArray(a)).cross(v.fromArray(b).sub(new THREE.Vector3(...a))).normalize().toArray();
    m.quad(a, b, c, d, normal, normal, normal, normal, BLUE);
  }
}

/** Rail, aerials and the tall mast on the crown (3590 and 4089 place the mast; the smaller aerials are only seen as a cluster). */
function crown(m, datum) {
  const at = (r, a, h) => [CX + r * Math.cos(a), datum + h, CZ + r * Math.sin(a)], base = 35;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TURN, b = (i + 1) / 12 * TURN;
    m.tube(at(2.55, a, base), at(2.55, a, base + 1.1), .035, 4, STEEL);
    for (const h of [.55, 1.1]) m.tube(at(2.55, a, base + h), at(2.55, b, base + h), .03, 4, STEEL);
    if (i % 4 !== 3) m.tube(at(2.62, a, base + .5), at(2.62, a, base + 1.9 + .35 * (i % 3)), i % 2 ? .06 : .11, 5, STEEL, true);
  }
  m.tube([CX, datum + 35, CZ], [CX, datum + 35.9, CZ], .62, 10, STEEL, true);
  m.tube([CX - 1.16, datum + 34.9, CZ + 1.55], [CX - 1.16, datum + 39.2, CZ + 1.55], .05, 5, STEEL);
}

/** The red and orange streak through the utility's letters: [bearing in degrees, height, half width]. */
const STREAK = [[141.5, 28.65, .03], [137, 29.2, .07], [132, 29.75, .16], [127, 30.1, .13], [123.5, 30.55, .07], [119.5, 30.9, .13], [115.5, 30.6, .27], [111, 30.48, .25], [107, 30.65, .16], [102, 31, .04]];

function streak(m, datum) {
  const r = T.tankRadius + .07, point = ([deg, h], w) => [CX + r * Math.cos(rad(deg)), datum + h + w, CZ + r * Math.sin(rad(deg))], n = ([deg]) => [Math.cos(rad(deg)), 0, Math.sin(rad(deg))];
  STREAK.slice(1).forEach((q, i) => {
    const p = STREAK[i];
    m.quad(point(p, -p[2]), point(q, -q[2]), point(q, q[2]), point(p, p[2]), n(p), n(q), n(q), n(p), lin(i < 1 ? '#43525e' : i < 4 ? '#b03038' : '#c8603a'));
  });
}

export function buildCityTower(world, lighting) {
  const h = world?.heightAt?.(CX, CZ), datum = Number.isFinite(h) ? h : 251.36, steel = new Mesher(), paint = new Mesher(), letters = [];
  column(steel, datum);
  // Cone, drum and dome apart, so that the edges between them stay sharp.
  steel.lathe([[7.9, T.neck - .24], [T.tankRadius, T.shellBottom]], 72, CX, datum, CZ, UNDER);
  steel.lathe([[T.tankRadius, T.shellBottom], [T.tankRadius, T.shellTop]], 72, CX, datum, CZ, BLUE);
  steel.lathe([...T.dome], 72, CX, datum, CZ, DOME);
  crown(steel, datum);
  const write = (text, bearing, side, spec) => addLettering(paint, text, CX, CZ, datum, bearing, side, letters, { radius: T.tankRadius + .04, ink: INK, ...spec });
  write('CHILLICOTHE', T.name, 0, { height: 1.35, xScale: 1.17, stroke: .3, gap: .36, centre: 30.3 });
  write('HOME OF THE HORNETS', T.name, 1, { height: .8, xScale: .74, stroke: .17, gap: .2, centre: 27.5 });
  for (const [ch, deg, xScale] of [['C', 134.7, 1.79], ['M', 117.3, 2.08], ['U', 101, 2]]) write(ch, rad(deg), 2, { height: 1.78, xScale, stroke: .42, gap: 0, centre: 30.1 });
  // Only "Your Commun..." can be read (3590). The rest is what the utility calls itself, and it fills the measured 84 degrees.
  write('Your Community Owned Utility', T.sign, 3, { height: .85, xScale: .66, stroke: .1, gap: .13, centre: 27.35, ink: GREY });
  streak(paint, datum);

  const result = new THREE.Group(), site = { center: T.center, datum };
  result.name = 'city-water-tower';
  const body = new THREE.Mesh(steel.geometry(), towerMaterial(lighting, false, site)), sign = new THREE.Mesh(paint.geometry(), towerMaterial(lighting, true, site));
  body.name = 'city-water-tower-steel'; body.castShadow = true;
  sign.name = 'city-water-tower-lettering'; sign.renderOrder = 1;
  result.add(body, sign); result.userData.letters = letters;
  return result;
}

// ---- the foot: footing, service door, gate and chain-link fence with barbed wire
const ZINC = '#a5a8a6', WIRE = '#5d6361', POST = 3.2, HIGH = 1.9;

/** One fence panel in its own group, so that it follows the ground: rail, mesh (a strand every `gap` metres), and three wires on a leaning arm. */
function panel(a, b, gate = false, gap = .46) {
  const f = frame(a, b), g = group({ near: true, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });
  const w = gate ? .07 : .05, line = (u, y, v, h, c, d0 = 0, d1 = d0, t = .008) => g.face([f.p(u, y - t, d0), f.p(v, h - t, d1), f.p(v, h + t, d1), f.p(u, y + t, d0)], c);
  for (const u of gate ? [0, f.L - w] : [0]) g.box(f, u, -.1, w, HIGH + .15, w / 2, w, ZINC, 'METAL');
  for (const y of gate ? [.12, HIGH] : [HIGH]) line(0, y, f.L, y, ZINC, 0, 0, .025);
  const run = HIGH - .1, step = f.L / Math.ceil(f.L / gap);
  for (let u = -Math.ceil(run / step) * step; u < f.L - 1e-6; u += step) {
    const lo = Math.max(0, u), hi = Math.min(f.L, u + run);
    if (hi - lo > .02) { line(lo, .06 + lo - u, hi, .06 + hi - u, WIRE, 0, 0, .004); line(lo, HIGH - lo + u, hi, HIGH - hi + u, WIRE, 0, 0, .004); }
  }
  if (!gate) {
    g.face([f.p(0, HIGH, 0), f.p(w, HIGH, 0), f.p(w, HIGH + .32, .28), f.p(0, HIGH + .32, .28)], ZINC, 'METAL');
    for (const k of [.3, .62, .95]) line(0, HIGH + .32 * k, f.L, HIGH + .32 * k, WIRE, .28 * k);
  }
  return g.data();
}
const along = (a, b, step) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, i) => [i, i + 1].map(k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])); };

function foot() {
  const ring = (n) => Array.from({ length: n }, (_, k) => [CX + 8.36 * Math.cos(k / n * TURN), CZ + 8.36 * Math.sin(k / n * TURN)]);
  const far = group({ far: true }).prism(ring(16), -.5, .04, '#b3b1a8', 'CONCRETE'), near = group({ near: true }).prism(ring(24), -.5, .04, '#b3b1a8', 'CONCRETE');
  // Service door in the smooth part of the wall, its arch above it and the lamp over that.
  const r = 8.17, on = (u, h, d = 0) => { const a = T.door - u / r; return [CX + (r + d) * Math.cos(a), h, CZ + (r + d) * Math.sin(a)]; }, n = [Math.cos(T.door), 0, Math.sin(T.door)];
  const strip = (u, v, y, h, d, c, m = 'METAL') => { for (let i = 0; i < 4; i++) { const p = u + (v - u) * i / 4, q = u + (v - u) * (i + 1) / 4; near.face([on(p, y, d), on(q, y, d), on(q, h, d), on(p, h, d)], c, m, n); } };
  strip(-.6, .6, .05, 2.2, .03, '#8d9fa9'); strip(-.55, .55, .07, 2.15, .05, '#b9ced9');
  for (const y of [.35, 1.1, 1.85]) strip(-.6, -.52, y, y + .12, .07, '#77858d');
  strip(.38, .5, 1, 1.06, .09, '#3a4147'); strip(-.09, .11, 1.45, 1.55, .06, '#d3a63a', 'PLAIN');
  const arch = Array.from({ length: 11 }, (_, i) => { const t = Math.PI * i / 10; return [-.64 * Math.cos(t), 2.2 + .46 * Math.sin(t)]; });
  arch.slice(1).forEach(([u, y], i) => { const [p, q] = arch[i]; near.face([on(p, q - .025, .05), on(u, y - .025, .05), on(u, y + .025, .05), on(p, q + .025, .05)], '#92a5b0', 'METAL', n); });
  strip(-.13, .13, 3.15, 3.35, .2, '#8b979d');
  const W = 606.4, E = 641, F = -1093.4, B = -1116.5, G = 610.4;
  const side = [...along([W, B], [W, F], POST), ...along([E, F], [E, B], POST)].map(([a, b]) => panel(a, b, false, .95));
  const fence = [...along([G, F], [E, F], POST).map(([a, b]) => panel(a, b)), ...side];
  return { floorAt: [CX, CZ], step: 0, groups: [far.data(), near.data(), ...fence, panel([W, F], [608.38, F], true), panel([608.42, F], [G, F], true)] };
}
let site;
/** The mapped outline stays, to walk into; only its plain round wall gives way to the tower above and this foot. */
export function cityTowerFoot(b) {
  if (b?.id !== T.id || b.industrialSite || Math.abs(b.poly[0][0] - CX) > 12 || Math.abs(b.poly[0][1] - CZ) > 12) return b;
  site ??= { district: 'street-view', model: 'tower-foot', ...foot() };
  const { workshop, roofParts, ...rest } = b;
  return { ...rest, kind: 'industrial', name: b.name || 'Water tower', industrialSite: site };
}
