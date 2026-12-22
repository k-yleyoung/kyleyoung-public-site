import { frame, group } from './corridor-photo-fronts.js';

// What stands on the lawn round the Livingston County Courthouse: the poster kiosk on the red brick walk from Washington
// Street, the clipped shrubs, tall grass and small trees of the west strip, and the veterans' memorial with its five flags.
// All of it is in photo 4540 (October 2025). Its heading is corrected by 1.7 degrees, so that both corners of the building
// fit; the strip, the walk, the kiosk and the round pad then agree with the 2024 aerial within half a metre.
// Only the photo shows the memorial, from 57 m: the directions and heights of poles and stones are measured, how deep each
// stands on the pad is not. The stones' text and the service flags' emblems cannot be read and are left out.
export const COURTHOUSE = 204437145;
export const KIOSK = Object.freeze([165.2, 1689.7]);
const PAD = [189.6, 1720.4], PAD_R = 3.55;

const circle = ([x, z], r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * Math.PI * 2), z + r * Math.sin(i / n * Math.PI * 2)]);
const square = ([x, z], w) => [[x - w / 2, z - w / 2], [x + w / 2, z - w / 2], [x + w / 2, z + w / 2], [x - w / 2, z + w / 2]];

export const LAWN_PAVING = [
  { material: 'concrete', colour: '#a77e70', driveable: true, source: 'courthouse-lawn', poly: [[164.8, 1688.3], [182.2, 1688.3], [182.2, 1692], [164.8, 1692]] },
  { material: 'concrete', traction: 'path', colour: '#bdb8ae', source: 'courthouse-lawn', poly: circle(PAD, PAD_R, 20) },
  { material: 'concrete', traction: 'path', colour: '#bdb8ae', source: 'courthouse-lawn', poly: [[192.6, 1719.3], [197.4, 1719.3], [197.4, 1721.5], [192.6, 1721.5]] },
];

const shrub = (x, z, width, height, colour) => ({ kind: 'yard-shrub', c: [x, z], width, height, colour });
/** Two low shrubs against the wall, right of the doors. */
export const LAWN_SHRUBS = [shrub(185.2, 1697.5, 1.2, .6, '#3d5229'), shrub(185.2, 1699, 1.2, .6, '#3d5229')];
/** The big clipped evergreens and the clumps of tall grass on the strip: [x, z, width, height, colour]. */
export const LAWN_BUSHES = [[166.1, 1685.4, 3.9, 1.45, '#3f5628'], [166.2, 1694.9, 2.8, 1.25, '#364a24'], [166.2, 1697.3, 3, 1.4, '#3c5127']];
export const LAWN_GRASS = [[166, 1680.7, 3.2, 1.45], [167.2, 1699.8, 2.2, 1.6]];
/** The trees either side of the one the laser scan has at (166, 1673): [x, z, height, crown radius, kind]. */
export const LAWN_TREES = [[166, 1669.4, 5.7, 2.5, 0], [166, 1679.5, 4.6, 2.4, 0]];

const noise = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

/** A clipped evergreen: a low dome with a lumpy surface, widest near the ground. */
function bush([cx, cz, w, h, colour]) {
  const g = group({ near: true, at: [cx, cz] }), sides = 11, rows = [[-.03, .84], [.24, 1], [.56, .91], [.83, .6]];
  const at = (i, k) => {
    const a = k % sides / sides * Math.PI * 2, [y, r] = rows[i], lump = 1 + .1 * (noise(i * 31 + k % sides + cz) - .5) * 2;
    return [cx + Math.cos(a) * w / 2 * r * lump, h * (y + (i ? .05 * (noise(i * 17 + k % sides + cx) - .5) : 0)), cz + Math.sin(a) * w / 2 * r * lump];
  };
  const face = (pts, k, up) => { const a = (k + .5) / sides * Math.PI * 2; g.face(pts, shade(colour, .88 + .24 * noise(k * 7 + up * 13 + cz)), 'LEAF', [Math.cos(a), up, Math.sin(a)]); };
  for (let k = 0; k < sides; k++) {
    for (let i = 0; i < 3; i++) face([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], k, [.05, .3, .9][i]);
    face([at(3, k), at(3, k + 1), [cx, h, cz]], k, 3);
  }
  return g.data();
}

/** Tall ornamental grass: green blades that turn to straw above the middle and lean out of the clump. */
function grass([cx, cz, w, h]) {
  const g = group({ near: true, at: [cx, cz] }), straw = ['#b09a5c', '#a08a4c', '#bda768', '#8f8148'], n = Math.round(w * 17);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, far = Math.sqrt((i + .5) / n), tall = h * (.72 + .28 * noise(i + cz)) * (1 - .22 * far), r = w * .33 * far, lean = (.12 + .3 * far) * w * .5;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, turn = a + 1.57 + (noise(i * 3 + cx) - .5) * 2, [bx, bz] = [Math.cos(turn) * .05, Math.sin(turn) * .05];
    const p = (t, side) => [x + Math.cos(a) * lean * t * t + bx * side, tall * t - .04, z + Math.sin(a) * lean * t * t + bz * side];
    g.face([p(0, -1), p(0, 1), p(.5, 1.1), p(.5, -1.1)], i % 3 ? '#6d7440' : '#586b36');
    g.face([p(.5, -1.1), p(.5, 1.1), p(1, 0)], straw[i % 4]);
  }
  return g.data();
}

function kiosk() {
  const g = group({ near: true, at: KIOSK }), stone = '#b9ac92', dark = '#4b463f', plaque = '#6a4738';
  const ring = w => square(KIOSK, w);
  g.prism(ring(.95), -.3, .13, dark, 'CONCRETE').prism(ring(.83), .1, .73, stone, 'STUCCO').prism(ring(.93), .73, .8, stone, 'STUCCO', { bottom: true })
    .prism(ring(.83), .8, 1.98, stone, 'STUCCO', { top: false }).prism(ring(1.05), 1.98, 2.12, stone, 'STUCCO', { bottom: true }).prism(ring(.9), 2.12, 2.2, stone, 'STUCCO')
    .post(...KIOSK, .06, 2.18, 2.36, '#33302c');
  const [nw, ne, se, sw] = ring(.83);
  for (const [a, b] of [[nw, sw], [sw, se], [se, ne], [ne, nw]]) {
    const f = frame(a, b), panel = (y, w, h, d, c, at = 0) => g.quad(f, f.L / 2 + at - w / 2, y, w, h, d, c);
    panel(.32, .37, .15, .02, plaque); panel(.47, .17, .11, .02, plaque);
    panel(.82, .7, .87, .03, '#24262a'); panel(.89, .54, .73, .04, '#e6e4dc');
    // The posters change, so they are only a heading, two rows of pictures and a line of text.
    panel(1.51, .38, .05, .05, '#5b5d63');
    for (const at of [-.13, 0, .13]) { panel(1.29, .1, .16, .05, '#8d7a5c', at); panel(1.09, .1, .16, .05, '#6f7f86', at); }
    panel(.96, .43, .04, .05, '#7a7c80');
    panel(1.75, .6, .16, .03, plaque);
  }
  return g.data();
}

// The camera looks along (.69, .72); (-.72, .69) is to its right. Each pole and stone: metres to the right of the pad's middle.
const spot = (right, deep) => [PAD[0] - .72 * right + .69 * deep, PAD[1] + .69 * right + .72 * deep];
const RED = '#a5242c', WHITE = '#ecebe6', NAVY = '#26325c';
export const FLAGS = [
  { c: spot(-0.68, -2.9), h: 8, to: -1, colour: '#2f63d6' },
  { c: spot(1.7, 2.6), h: 11, to: 1, colour: 'US' },
  { c: spot(2.29, 1.6), h: 8.3, to: -1, colour: '#59626d' },
  { c: spot(2.56, -0.2), h: 8.1, to: 1, colour: '#2d3a5b' },
  { c: spot(4.08, -0.6), h: 8.2, to: -1, colour: '#c4482f' },
];
export const STONES = [
  { c: spot(1, .5), w: 1.8, h: 2.4, turn: 0, colour: '#6d6259' }, { c: spot(2.5, .6), w: 1.8, h: 2.4, turn: .9, colour: '#6d6259' },
  ...[-2.3, -1.6, -.9].map(right => ({ c: spot(right, -.6), w: .6, h: 1.5, turn: 0, colour: '#35363a' })),
];

/** A stone's footprint, .22 m thick, its face turned to the street. */
const slabOf = ({ c: [x, z], w, turn }) => {
  const a = Math.atan2(.69, -.72) + turn, [ux, uz] = [Math.cos(a) * w / 2, Math.sin(a) * w / 2], [vx, vz] = [-Math.sin(a) * .11, Math.cos(a) * .11];
  return [[x - ux - vx, z - uz - vz], [x + ux - vx, z + uz - vz], [x + ux + vx, z + uz + vz], [x - ux + vx, z - uz + vz]];
};

function memorial() {
  const g = group({ near: true, at: PAD });
  for (const s of STONES) {
    const [a, b, c, d] = slabOf(s), rise = s.w * .16, n = 6;
    g.prism([a, b, c, d], -.3, s.h - rise, s.colour, 'STONE', { top: false });
    // The rounded head: a strip over the thickness and one gable on each side.
    const at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, s.h - rise + rise * Math.sin(Math.PI * t), p[1] + (q[1] - p[1]) * t];
    const front = Array.from({ length: n + 1 }, (_, i) => at(a, b, i / n)), back = Array.from({ length: n + 1 }, (_, i) => at(d, c, i / n));
    g.face(front, s.colour, 'STONE').face(back, s.colour, 'STONE');
    for (let i = 0; i < n; i++) g.face([front[i], front[i + 1], back[i + 1], back[i]], s.colour, 'STONE', [0, 1, 0]);
  }
  for (const { c: [x, z], h, to, colour } of FLAGS) {
    g.post(x, z, .11, -.3, h, '#c9cbca', 'METAL').post(x, z, .2, h, h + .14, '#b9b28f');
    const cloth = (top, w, tall, paint) => {
      const p = (u, v) => [x - .72 * to * (.06 + u * w), top - v * tall - .45 * u * w, z + .69 * to * (.06 + u * w)];
      const patch = (u, v, u1, v1, tone) => g.face([p(u, v1), p(u1, v1), p(u1, v), p(u, v)], tone);
      if (paint !== 'US') { patch(0, 0, 1, 1, paint); return; }
      for (let i = 0; i < 13; i++) patch(i < 7 ? .4 : 0, i / 13, 1, (i + 1) / 13, i % 2 ? WHITE : RED);
      patch(0, 0, .4, 7 / 13, NAVY);
    };
    cloth(h - .1, colour === 'US' ? 1.4 : 1.05, .9, colour);
    if (colour === 'US') cloth(h - 1.6, .6, .8, '#23262b'); // the black flag under it
  }
  return g.data();
}

let details, solids;
/** Puts the lawn's things on the map once the courthouse is on it. */
export function withCourthouseLawn(course) {
  const i = course.buildings.findIndex(b => b?.id === COURTHOUSE);
  const b = course.buildings[i];
  if (!b || b.fit?.streetDetails || Math.hypot(b.poly[0][0] - 210.5, b.poly[0][1] - 1675.1) > 3) return;
  details ??= [kiosk(), memorial(), ...LAWN_BUSHES.map(bush), ...LAWN_GRASS.map(grass)];
  solids ??= [square(KIOSK, .95), ...STONES.map(slabOf), ...FLAGS.map(f => square(f.c, .16))].map(poly => ({ id: COURTHOUSE, poly }));
  course.buildings[i] = { ...b, fit: { ...b.fit, features: [...(b.fit?.features ?? []), ...LAWN_SHRUBS], streetDetails: details }, venueSolids: [...(b.venueSolids ?? []), ...solids] };
  course.photoTrees = [...(course.photoTrees ?? []), ...LAWN_TREES];
  course.features = { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...LAWN_PAVING] };
}
