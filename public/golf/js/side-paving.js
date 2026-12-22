// Paving beside the drawn width of the main streets: turning bays, wide shoulders and the points of the medians, and the
// true line of Washington Street's one-way pair where it leaves the two-way street and comes back to it. Measured on the
// public orthophoto of 2023 (3 px/m). Coordinates only, no picture data.
//
// Places across a street are metres east of the drawn middle, as in LANE_SURVEY (street-lanes.js): what lies beside the
// lanes keeps its distance to them, not to the map.

import { stationOf } from './street-lanes.js';

/**
 * `edge` is the outer edge of the paving, [z, e], from north to south; negative e lies on the west. It begins at the edge
 * of the drawn street. `surface` if it differs from the street's, `kerb` the kind of kerb along the outer edge
 * ('none' leaves the kerb of the street out as well), `under` if a side street's paving lies over it. With `along: 'x'` the street runs east: [x, metres south of its middle].
 */
export const SIDE_PAVING = Object.freeze([
  // The one-way pair: the point of the median at each end, the southbound left bay, the northbound shoulder and right bay.
  { ids: [550181767], edge: [[48.7, 7.4], [62, 8.4], [76, 8.2]] },
  { ids: [550181767], edge: [[418, 8.2], [432.1, 6.7]] },
  // Between them the way through the median at Park Lane, with a signal mast on each point (photo 6055).
  { ids: [550181767], edge: [[218, 5], [240, 7.4], [283, 9.8], [287.5, 12.5], [289, 13], [301.2, 13], [303.4, 10.4], [307, 6.8], [312.1, 5]] },
  { ids: [550181766], edge: [[287, -4.9], [289, -13], [301.2, -13], [302.6, -4.9]] },
  // The southbound street keeps its kerb and concrete gutter as far as the first drive (photos 6116, 6117).
  { ids: [550181767], edge: [[48.7, -5.6], [160, -5.6]], surface: 'concrete', kerb: 'square' },
  { ids: [550181767], edge: [[160, -5], [166, -6.4], [197, -6.4]] },
  { ids: [550181767], edge: [[214, -6.4], [405, -6.4], [413, -5]] },
  { ids: [550181766], edge: [[48.7, 4.9], [75, 7.1], [197, 7.1]] },
  { ids: [550181766], edge: [[213, 7.1], [284, 7.1]] },
  { ids: [550181766], edge: [[284, 7.1], [303, 9.6]], under: true }, // past the mouth of Park Lane, whose concrete begins on it
  { ids: [550181766], edge: [[303, 9.6], [312, 9.9], [360, 10], [385, 7.6], [413, 5]] },
  // Where the pair joins, open shoulders run on past the edge lines to the first drives (photos 6088, 6089).
  { ids: [550181765], edge: [[432.1, 10.9], [470, 10.5], [483, 10.2]], kerb: 'none' },
  { ids: [550181765], edge: [[432.1, -11.5], [500, -11.2], [537, -11]], kerb: 'none' },
  // Park Lane widens to three lanes at its signal (photo 6054).
  { ids: [18570342], along: 'x', edge: [[269, -11.2], [271, -9.4], [274, -8.3], [279, -7.7], [300, -7.2], [312, -4.4]], surface: 'concrete', kerb: 'square' },
  { ids: [18570342], along: 'x', edge: [[269, 11], [271, 9.8], [274.5, 8.4], [280, 7.6], [295, 7.4], [306, 4.9]], surface: 'concrete', kerb: 'square' },
  // The shops' signal at the north end: a right-turn lane of concrete.
  { ids: [550181770], edge: [[-2022, -9.4], [-1998, -13.3], [-1961, -13.4]], surface: 'concrete', kerb: 'roll' },
  // South of the last drive the east side has an open shoulder in place of a kerb (photos 3930, 3932).
  { ids: [550181770], edge: [[-262, 9.4], [-256, 13], [48.7, 13.2]], kerb: 'none' },
  // Business 36: the lanes that lead to the right-turn slips.
  { ids: [550181761], edge: [[3664, -9.3], [3686, -11.6], [3730, -13.2], [3752, -13.6]] },
  // Parking strip by the school on Cooper Street (6198, 6199).
  { ids: [18568186], along: 'x', edge: [[-399, -3.5], [-396, -6.4], [-309, -6.4], [-306, -3.5]], surface: 'concrete', kerb: 'square' },
  // MO 190 by the high school: paved shoulders, and the right-turn lane for Hornet Road in the northern one.
  { ids: [18570528], along: 'x', edge: [[-120, -7.3], [130, -7.2], [150, -7.5], [247, -7.6]] },
  { ids: [18570528], along: 'x', edge: [[-120, 6.6], [0, 6.7], [140, 6.9], [160, 7.4], [247, 9]] },
  // US 65 at the interchange with US 36: concrete medians and shoulders.
  { ids: [550179264], edge: [[3936, 6.4], [3965.8, 6]], surface: 'concrete' },
  { ids: [550179267], edge: [[4017.2, 6.4], [4052, 5.4]], surface: 'concrete' },
  { ids: [550179264], edge: [[3945, -7], [3965.8, -7]], surface: 'concrete' },
  { ids: [550179267], edge: [[4017.2, -7], [4043, -7]], surface: 'concrete' },
  { ids: [550179266], edge: [[3945, 7], [3966.1, 7]], surface: 'concrete' },
  { ids: [550179263], edge: [[4017.6, 7], [4043, 7]], surface: 'concrete' },
  { ids: [550179261, 550179262], edge: [[4078, 11.5], [4304, 11.5]], surface: 'concrete' },
  { ids: [550179261, 550179262], edge: [[4078, -11.5], [4304, -11.5]], surface: 'concrete' },
]);

// The concrete beside a highway carries no traffic: no broken slabs, and no manholes.
const WHOLE = Object.freeze({ tone: .05, sewers: false });

/** Concrete strips along the middle of a street: the flush median of US 65 south of the interchange. */
const MEDIANS = Object.freeze([{ ids: [550179261, 550179262], from: 4068, to: 4304, width: 2.6 }]);

/** The middle of the one-way carriageways, between their two lanes, near their ends: it replaces the map's points between the two z. */
const PAIR_LINE = Object.freeze({
  550181767: [
    { from: 48.6, to: 150, pts: [[240.4, 48.7], [240.2, 70], [239.9, 90], [239.6, 115]] },
    { from: 312.2, to: 432.2, pts: [[238.9, 325], [237.4, 345], [234.8, 362], [231, 379.5], [226.6, 402.6], [223.6, 414.5], [219.4, 432.1]] },
  ],
  550181766: [
    { from: 48.6, to: 150, pts: [[252.4, 48.7], [253.2, 62], [254.6, 76], [256.4, 90], [258.6, 102], [261.4, 118]] },
    { from: 366, to: 432.2, pts: [[248, 372.5], [245.2, 384], [242.3, 395.7], [239.2, 407], [236.1, 416.5], [233, 426], [230.9, 432.1]] },
  ],
  // US 65 on both sides of the bridge over US 36.
  550179264: [{ from: 3926, to: 3964, pts: [[213.2, 3927], [213.6, 3945]] }],
  550179266: [{ from: 3926, to: 3964, pts: [[223.6, 3927], [223.5, 3945]] }],
  550179267: [{ from: 4019, to: 4061, pts: [[214.3, 4035], [215.1, 4060.7]] }],
  550179263: [{ from: 4019, to: 4061, pts: [[224.2, 4035], [224.3, 4060.7]] }],
});

// The way out of the southbound left bay: the map cuts across the grass of the median.
const LEFT_TURN = Object.freeze({ id: 550181769, pts: [[239.1, 269.4], [243, 276.5], [245.4, 284], [249, 290], [255, 294], [264, 297.3]] });

/** The ways through the median of US 36 at Mitchell Avenue: bare paving, not ramps with edge lines. */
const MEDIAN_LINKS = new Set([1483981362, 1483981363]);

/** Concrete between the slips and the street at the signal of Business 36, with the masts on it. */
export const ISLANDS = Object.freeze([
  [[206.6, 3763], [206.8, 3780.3], [191.5, 3780.3], [198, 3776], [203, 3770]],
  [[225.6, 3762], [229, 3767], [234, 3772], [241, 3776], [246, 3779.2], [240, 3779.9], [225.8, 3779.9]],
  [[206.8, 3793.6], [206.8, 3807.5], [203, 3801], [196.5, 3795.5], [193, 3793.6]],
  [[226, 3792.8], [237.5, 3792.8], [232, 3797.5], [228.5, 3802.5], [226, 3807]],
].map((poly) => ({ material: 'concrete', traction: 'path', colour: '#c3b7a3', poly })));

/** Roads with the true line of the pair. The other roads are reused. */
export function straightenPair(roads) {
  return roads.map((road) => {
    if (road.id === LEFT_TURN.id && road.pts?.length > 2) return { ...road, pts: LEFT_TURN.pts, surface: 'asphalt', kerb: 'none' };
    if (road.id === 550181768) return { ...road, surface: 'asphalt', kerb: 'none' }; // and the way in from the cross street
    if (MEDIAN_LINKS.has(road.id)) return { ...road, surface: 'asphalt', markings: 'none' };
    const parts = PAIR_LINE[road.id];
    if (!parts || !(road.pts?.length >= 2)) return road;
    const down = road.pts.at(-1)[1] > road.pts[0][1], own = down ? road.pts : road.pts.slice().reverse();
    const z0 = own[0][1], z1 = own.at(-1)[1];
    let pts = own;
    for (const { from, to, pts: line } of parts) {
      // The map cuts the road into pieces: each keeps its own two ends, moved onto the line.
      const ends = [z0, z1].filter((z) => z > line[0][1] + .2 && z < line.at(-1)[1] - .2).map((z) => {
        const i = line.findIndex((p) => p[1] >= z), [a, b] = [line[i - 1], line[i]];
        return [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), z];
      });
      const inside = [...line.filter(([, z]) => z > z0 - .2 && z < z1 + .2 && !ends.some((p) => Math.abs(p[1] - z) < .5)), ...ends].sort((a, b) => a[1] - b[1]);
      if (!inside.length) continue;
      pts = [...pts.filter(([, z]) => z < from), ...inside, ...pts.filter(([, z]) => z > to)].sort((a, b) => a[1] - b[1]);
    }
    return pts === own ? road : { ...road, pts: down ? pts : pts.reverse() };
  });
}

/**
 * The strips beside the drawn roads: `{ road, side, sections: [[inner, outer], ...], ribbon }`. `ribbon` is drawn like a
 * parking bay, with its own half width at each point.
 */
export function sideStrips(roads, table = SIDE_PAVING) {
  const strips = [];
  for (const { ids, along, edge, surface, kerb, under } of table) {
    const turned = (list) => (along === 'x' ? list.map(([x, z]) => [z, x]) : list); // an eastward street is read as one that runs south
    const side = edge.some(([, e]) => e < 0) ? -1 : 1, from = edge[0][0], to = edge.at(-1)[0];
    for (const [index, road] of roads.entries()) {
      if (!ids.includes(road.id)) continue;
      const own = turned(road.pts), pts = own.at(-1)[1] > own[0][1] ? own : own.slice().reverse();
      const a = Math.max(from, pts[0][1]), b = Math.min(to, pts.at(-1)[1]);
      if (b - a < .5) continue;
      const stops = [...new Set([a, ...pts.map((p) => p[1]), ...edge.map((p) => p[0]), b].filter((z) => z >= a && z <= b))].sort((p, q) => p - q);
      const sections = stops.map((z) => {
        const i = Math.max(1, pts.findIndex((p) => p[1] >= z)), [p, q] = [pts[i - 1], pts[i]], t = (z - p[1]) / (q[1] - p[1] || 1);
        // Across the street at a bend: halfway between the directions of the pieces that meet there.
        const u = pts[Math.max(0, t < .001 ? i - 2 : i - 1)], v = pts[Math.min(pts.length - 1, t > .999 ? i + 1 : i)], d = Math.hypot(v[0] - u[0], v[1] - u[1]);
        const nx = (v[1] - u[1]) / d, nz = -(v[0] - u[0]) / d; // to the east of a line that runs south
        let k = 1;
        while (k < edge.length - 1 && z > edge[k][0]) k++;
        const s = (z - edge[k - 1][0]) / (edge[k][0] - edge[k - 1][0]), out = edge[k - 1][1] + (edge[k][1] - edge[k - 1][1]) * s;
        const x = p[0] + (q[0] - p[0]) * t, inner = side * (road.width / 2 - .04), outer = side * Math.max(Math.abs(inner) + .06, Math.abs(out));
        return turned([[x + nx * inner, z + nz * inner], [x + nx * outer, z + nz * outer]]);
      });
      const widths = sections.map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]));
      // Where the street's own kerb is open: stations along its line, and the side seen along it. An eastward street read
      // as a southward one is a mirror image, so left and right change places.
      const mirror = along === 'x' ? -1 : 1, [s0, s1] = [stationOf(own, a), stationOf(own, b)].sort((p, q) => p - q);
      strips.push({ open: { s0, s1, sign: (own === pts ? -side : side) * mirror }, facing: -side * mirror, road, index, side, from: a, to: b, whole: b - a > .7 * (pts.at(-1)[1] - pts[0][1]), kerb, sections, ribbon: { id: road.id, kind: road.kind, markings: 'none', surface: surface ?? road.surface,
        tone: road.tone, ...(surface === 'concrete' && !kerb ? WHOLE : {}), raised: under ? -.012 : surface && surface !== road.surface ? .012 : 0, a: -1, b: -1, width: Math.max(...widths), halves: widths.map((w) => w / 2), pts: sections.map(([p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]) } });
    }
  }
  return strips;
}

/** Ribbons of the concrete medians, drawn just over the street they divide. */
export function medianRibbons(roads) {
  return MEDIANS.flatMap(({ ids, from, to, width }) => roads.filter((road) => ids.includes(road.id)).flatMap((road) => {
    const down = road.pts.at(-1)[1] > road.pts[0][1] ? road.pts : road.pts.slice().reverse();
    const pts = down.flatMap((p, i) => {
      const q = down[i - 1];
      return [...(q && q[1] < from && p[1] > from ? [[q[0] + (p[0] - q[0]) * (from - q[1]) / (p[1] - q[1]), from]] : []), ...(p[1] >= from && p[1] <= to + .1 ? [p] : [])];
    });
    return pts.length < 2 ? [] : [{ id: road.id, kind: road.kind, markings: 'none', surface: 'concrete', ...WHOLE, raised: .02, a: -1, b: -1, width, pts }];
  }));
}
