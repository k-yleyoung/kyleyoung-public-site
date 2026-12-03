// the surveyed house. Local +X is west and +Z is toward the back of the house.
// Room sequence and finishes follow the owner photos. Wall spacing is approximate.
export const DALE_INTERIOR = 'dale-drive';

const STAIR = { x: -1.33, w: 1.66, bottom: -4.78, top: -0.66, rise: 2.79, steps: 15 };
const FRAME = { origin: [201.27, -472.05], angle: Math.PI };
const SOUTH = Math.PI;
const WEST = Math.PI / 2;

function room(name, x0, z0, x1, z1, finish, detail = null) {
  return { name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, finish, detail };
}

function prop(kind, x, z, w, d, h, rot = 0, colour = null) {
  return { kind, x, z, w, d, h, rot, colour };
}

// [axis along wall, fixed coordinate, start, end, finish, optional openings].
function wallsFrom(runs) {
  const walls = [], finishes = [], doors = [];
  for (const [axis, fixed, start, end, finish, gaps = []] of runs) {
    const horizontal = axis === 'x';
    const point = (n) => horizontal ? [n, fixed] : [fixed, n];
    const segment = (a, b) => {
      if (b <= a) return;
      walls.push([...point(a), ...point(b)]);
      finishes.push(finish);
    };
    let cursor = start;
    for (const [center, width, kind] of gaps) {
      segment(cursor, center - width / 2);
      const [x, z] = point(center);
      if (kind !== 'open') doors.push({ x, z, width, heading: horizontal ? SOUTH : WEST, exit: kind === 'entry', finish, kind });
      cursor = center + width / 2;
    }
    segment(cursor, end);
  }
  return { walls, wallFinishes: finishes, doors };
}

const GROUND = {
  rooms: [
    room('front vestibule', -0.50, -6.72, 2.12, -4.42, 'walnut', 'hall'),
    room('main hall', -0.50, -4.42, 1.38, 2.92, 'walnut', 'hall'),
    room('stair approach', -2.16, -6.72, -0.50, -4.78, 'walnut'),
    room('stair', -2.16, -4.78, -0.50, -0.66, 'walnut'),
    room('bedroom vestibule', -2.16, -0.66, -0.50, 2.92, 'walnut'),
    room('front sitting room', -8.90, -6.72, -2.16, -1.98, 'wheat-carpet', 'sitting'),
    room('front sitting room alcove', -8.90, -8.77, -4.20, -6.72, 'wheat-carpet', 'sitting'),
    room('main-floor bedroom', -8.90, -1.98, -2.16, 2.92, 'wheat-carpet', 'bedroom'),
    room('utility room', 1.38, -4.42, 5.30, -0.80, 'walnut', 'utility'),
    room('garage', 5.30, -2.78, 11.43, 9.35, 'concrete', 'garage'),
    room('garage work area', 2.88, -0.80, 5.30, 9.35, 'concrete'),
  ],
  ...wallsFrom([
    ['x', -6.72, -4.2, 2.12, 'cream', [[0.89, 1.40, 'entry']]],
    ['x', -8.77, -8.90, -4.20, 'cream'],
    ['z', -4.20, -8.77, -6.72, 'cream'],
    ['z', -8.90, -8.77, 2.92, 'cream'],
    ['x', -1.98, -8.90, -2.16, 'cream'],
    ['z', -2.16, -6.72, 2.92, 'cream', [[-5.74, 1.33, 'door'], [0.85, 1.36, 'door']]],
    ['z', -0.50, -6.72, 2.92, 'cream', [[-5.72, 1.45, 'open'], [-3.13, 2.75, 'open'], [0.80, 1.40, 'open']]],
    ['x', 2.92, -8.90, 1.38, 'cream'],
    ['z', 2.12, -6.72, -4.42, 'cream'],
    ['z', 1.38, -4.42, 2.92, 'cream', [[-2.78, 1.29, 'door']]],
    ['x', -4.42, 1.38, 5.30, 'cream'],
    ['x', -0.80, 1.38, 5.30, 'cream'],
    ['z', 5.30, -4.42, -0.80, 'cream', [[-1.83, 1.33, 'door']]],
    ['z', 2.88, -0.80, 9.35, 'garage'],
    ['z', 11.43, -2.78, 9.35, 'garage'],
    ['x', -2.78, 5.30, 11.43, 'garage'],
    ['x', 9.35, 2.88, 11.43, 'garage', [[4.55, 2.65, 'garage'], [8.64, 4.40, 'garage']]],
  ]),
  windows: [
    { x: -6.37, z: -8.77, axis: 'x', side: 1, width: 1.22, height: 1.48, sill: 0.68, trim: 'oak' },
    { x: -8.90, z: -4.65, axis: 'z', side: 1, width: 1.10, height: 1.36, sill: 0.88, trim: 'oak', blind: 'wood' },
    { x: -8.90, z: 0.42, axis: 'z', side: 1, width: 1.08, height: 1.44, sill: 0.82, trim: 'oak', blind: 'wood' },
    { x: 3.71, z: -4.42, axis: 'x', side: 1, width: 1.10, height: 1.11, sill: 1.04, trim: 'oak', blind: 'wood', muntins: true },
  ],
  props: [
    prop('sofa', -5.68, -4.63, 0.87, 1.98, 0.92, WEST, 0x654739),
    prop('wood-bed', -7.28, -4.62, 2.15, 1.71, 1.11, WEST, 0xe1d6c0),
    prop('nightstand', -8.23, -3.35, 0.46, 0.55, 0.65, WEST),
    prop('dresser', -6.25, -6.37, 1.52, 0.50, 0.89, SOUTH),
    prop('posted-bed', -6.04, 1.50, 1.79, 2.21, 1.88, 0, 0xc9bba1),
    prop('nightstand', -7.24, 2.49, 0.53, 0.44, 0.62),
    prop('nightstand', -4.85, 2.49, 0.53, 0.44, 0.62),
    prop('window-desk', -8.42, 0.42, 0.60, 1.12, 0.73, WEST),
    prop('closet', -3.51, 2.45, 1.01, 0.69, 2.08, 0, 0x573827),
    prop('utility-counter', 3.85, -4.015, 2.71, 0.65, 0.91, SOUTH, 0x5b3623),
    prop('utility-cabinets', 3.13, -1.17, 1.10, 0.57, 2.35, 0, 0x62402d),
    prop('laundry-washer', 1.99, -3.92, 0.79, 0.78, 1.04, SOUTH),
    prop('tool-bench', 9.40, -2.28, 2.53, 0.78, 1.52),
    prop('garage-shelf', 11.10, 0.18, 0.49, 2.65, 1.93, -WEST),
    prop('garage-shelf', 11.10, 4.90, 0.49, 2.70, 1.85, -WEST),
    prop('garage-shelf', 3.19, 5.11, 0.49, 2.90, 1.83, WEST),
    prop('support-post', 6.11, 1.02, 0.17, 0.17, 2.58),
    prop('support-post', 6.11, 5.32, 0.17, 0.17, 2.58),
    prop('golf-cart', 8.48, 5.75, 1.23, 2.40, 1.9, 0, 0x252956),
  ],
};

const UPPER = {
  rooms: [
    room('upper landing', -4.50, -0.66, 2.12, 1.98, 'oak'),
    room('stair-side hall', -0.50, -4.28, 2.12, -0.66, 'oak'),
    room('bonus room hall', 2.12, -1.80, 4.75, 1.98, 'oak'),
    room('dormer office', -0.50, -6.88, 4.75, -4.28, 'oak', 'office'),
    room('dormer office alcove', 2.12, -4.28, 4.75, -1.80, 'oak'),
    room('green dormer bedroom', -7.30, -6.88, -2.16, -0.66, 'bedroom', 'dormer-bedroom'),
    room('upstairs bathroom', -7.30, -0.66, -4.50, 3.13, 'hex', 'bath'),
    room('blue-carpet bonus room', 4.75, -2.62, 10.85, 8.86, 'blue', 'bonus'),
  ],
  ...wallsFrom([
    ['x', -6.88, -7.30, -2.16, 'green-eave'],
    ['z', -7.30, -6.88, -0.66, 'green'],
    ['z', -2.16, -6.88, -4.78, 'green'],
    ['x', -0.66, -7.30, -2.16, 'green', [[-3.45, 1.34, 'white']]],
    ['z', -7.30, -0.66, 3.13, 'bath'],
    ['z', -4.50, -0.66, 1.98, 'bath', [[0.78, 1.31, 'white']]],
    ['x', 3.13, -7.30, -4.50, 'bath'],
    ['z', -4.50, 1.98, 3.13, 'bath'],
    ['x', 1.98, -4.50, 4.75, 'cream'],
    ['x', -6.88, -0.50, 4.75, 'cream-eave'],
    ['z', -0.50, -6.88, -4.28, 'cream'],
    ['x', -4.28, -0.50, 2.12, 'cream', [[0.80, 1.29, 'door']]],
    ['z', 2.12, -4.28, -1.80, 'cream'],
    ['x', -1.80, 2.12, 4.75, 'cream'],
    ['z', 4.75, -6.88, 8.86, 'cream', [[0.72, 1.37, 'white']]],
    ['x', -2.62, 4.75, 10.85, 'cream'],
    ['z', 10.85, -2.62, 8.86, 'cream-eave'],
    ['x', 8.86, 4.75, 10.85, 'cream'],
  ]),
  windows: [
    { x: -4.74, z: -6.88, axis: 'x', side: 1, width: 1.12, height: 1.02, sill: 0.71, trim: 'white', blind: true, dormer: true },
    { x: 1.72, z: -6.88, axis: 'x', side: 1, width: 1.15, height: 1.03, sill: 0.72, trim: 'white', dormer: true },
    { x: 6.86, z: 8.86, axis: 'x', side: -1, width: 0.81, height: 1.26, sill: 0.77, trim: 'white', blind: true },
  ],
  props: [
    prop('bed', -6.03, -3.71, 1.91, 1.53, 0.68, WEST, 0xdfded6),
    prop('nightstand', -6.86, -2.56, 0.54, 0.49, 0.56, WEST),
    prop('closet', -2.51, -5.59, 0.64, 1.60, 1.9, -WEST, 0xeee9df),
    prop('built-in-shelf', 0.68, -6.57, 0.65, 0.45, 2.04, SOUTH),
    prop('built-in-shelf', 2.78, -6.57, 0.65, 0.45, 2.04, SOUTH),
    prop('office-desk', 1.72, -6.21, 1.62, 0.62, 0.75, SOUTH),
    prop('chair', 1.73, -5.56, 0.49, 0.49, 0.86),
    prop('shelf', 4.35, -2.61, 0.43, 1.08, 1.55, -WEST),
    prop('bath-vanity', -6.86, 0.43, 0.62, 1.92, 0.89, WEST, 0xeeeae2),
    prop('toilet', -6.81, 1.83, 0.58, 0.51, 0.82, WEST),
    prop('dale-shower', -5.92, 2.61, 2.49, 0.82, 2.11, SOUTH),
    prop('closet', 9.97, -0.89, 0.52, 1.32, 1.44, -WEST, 0x654635),
    prop('shelf', 5.05, 4.33, 0.42, 1.56, 1.49, WEST),
    prop('sofa', 9.57, 5.86, 0.90, 2.12, 0.84, -WEST, 0x837c6f),
    prop('table', 8.03, 5.83, 0.60, 1.13, 0.48, WEST),
    prop('office-desk', 9.67, 2.80, 0.62, 1.63, 0.72, -WEST),
    prop('chair', 8.91, 2.66, 0.55, 0.54, 0.94, WEST),
  ],
};

export function daleLayout(building, level) {
  const floor = level === 1 ? 1 : 0;
  return {
    ...(floor === 1 ? UPPER : GROUND),
    id: building.id,
    kind: 'house',
    profile: DALE_INTERIOR,
    height: 2.6,
    size: [23.2, 19.1],
    entry: floor ? [STAIR.x, STAIR.top + 0.43, SOUTH] : [0.89, -5.80, SOUTH],
    frame: FRAME,
    floor,
    levelY: floor * STAIR.rise,
    stair: STAIR,
  };
}

// Both cut-away views share the same continuous walking surface across the stair.
export function stairFloor(layout, x, z) {
  const s = layout.stair;
  if (!s || Math.abs(x - s.x) > s.w / 2) return layout.levelY ?? 0;
  const at = (z - s.bottom) / (s.top - s.bottom);
  if (at >= 0 && at <= 1) return at * s.rise;
  if (layout.floor === 0 && z > s.top && z < s.top + 0.45) return s.rise;
  if (layout.floor === 1 && z < s.bottom && z > s.bottom - 0.45) return 0;
  return layout.levelY;
}

export function stairLanding(layout, wasZ, x, z) {
  const s = layout.stair;
  if (!s || Math.abs(x - s.x) >= s.w / 2) return layout.floor;
  if (layout.floor === 0 && wasZ <= s.top && z > s.top) return 1;
  if (layout.floor === 1 && wasZ >= s.bottom && z < s.bottom) return 0;
  return layout.floor;
}

// Railings on both sides of the floor opening constrain the avatar to the stair.
export function stairRails(layout) {
  if (!layout.stair) return [];
  const { x, w, bottom, top } = layout.stair;
  return [x - w / 2, x + w / 2].map((edge) => [edge, bottom, edge, top]);
}
