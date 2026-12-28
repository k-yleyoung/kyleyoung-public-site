// Barnabas Home, registered to the Walnut and Normal Street views and the 2020 roof returns.
export const BARNABAS_HOME_ID = 847;
export const BARNABAS_FOOTPRINT = [
  [-96.35, 1024.22], [-103.77, 1024.13], [-103.75, 1037.25], [-113.97, 1037.21],
  [-114.14, 1071.39], [-101.50, 1071.36], [-101.43, 1037.86], [-96.42, 1037.89],
];

const MAIN = { west: -114.04, east: -101.48, north: 1037.25, south: 1071.38, ridgeX: -107.23,
  eave: 244.17, ridge: 247.99 };
const LOWER_WING = { west: -103.77, east: -96.42, north: 1024.18, south: 1037.90, top: 235.92 };
const EAST_BAYS = [
  [1039.81, [[240.06, .84, 1.07, 1], [242.69, .83, 1.09, 1]]],
  [1044.09, [[240.30, 1.93, .79, 2], [242.85, 1.89, .77, 2]]],
  [1048.45, [[240.08, 2.16, 1.22, 2], [242.61, 2.12, 1.22, 2]]],
  [1052.67, [[239.95, 2.15, 1.23, 2], [242.52, 2.14, 1.18, 2]]],
  [1055.98, [[238.56, 2.22, 1.26, 2], [241.29, 2.18, 1.22, 2], [242.93, 2.17, .67, 2]]],
  [1061.20, [[237.40, 1.77, .80, 2], [240.15, 1.78, .87, 2], [242.69, 1.76, .84, 2]]],
  [1065.21, [[237.47, 1.67, .79, 2], [240.20, 1.70, .82, 2], [242.69, 1.69, .84, 2]]],
  [1069.49, [[234.68, .87, 1.03, 1], [237.19, .86, 1.07, 1], [240.10, .85, 1.08, 1], [242.68, .84, 1.08, 1]]],
];

// Floors behind the three doors on the south stair.
const DOOR_LEVELS = [236.2, 238.87, 241.62];

function wallFrame(x, z, nx, nz) {
  return (along, y, depth = 0) => [x + along * nz + depth * nx, y, z - along * nx + depth * nz];
}

export function buildBarnabasHome(W, { base, floor, ground, detail, mat, colour }) {
  const { west, east, north, south, ridgeX, eave, ridge } = MAIN;
  const block = colour('#8d949b');
  const foundation = colour('#969792');
  const white = colour('#e9e7dd');
  const roof = colour('#958678');
  const metal = colour('#a3abb0');
  const vents = colour('#777d79');
  const frameEast = wallFrame(east, 0, 1, 0);
  const frameWest = wallFrame(west, 0, -1, 0);
  const frameNorth = wallFrame(0, north, 0, -1);
  const frameSouth = wallFrame(0, south, 0, 1);

  function face(points, color, material, uv) {
    W.face(points.map(([x, y, z]) => {
      const [u, v] = W.fr.toLocal(x, z);
      return [u, y, v];
    }), color, material, uv);
  }
  function panel(frame, a, b, lower, upper, depth, color, material = mat.PLAIN) {
    face([frame(a, lower, depth), frame(b, lower, depth), frame(b, upper, depth), frame(a, upper, depth)],
      color, material, [[0, lower], [b - a, lower], [b - a, upper], [0, upper]]);
  }
  function top(points, color, material) {
    face(points, color, material, points.map(([x, , z]) => [x, z]));
  }
  function box(x0, x1, y0, y1, z0, z1, color, material = mat.METAL) {
    panel(wallFrame(x1, 0, 1, 0), -z1, -z0, y0, y1, 0, color, material);
    panel(wallFrame(x0, 0, -1, 0), z0, z1, y0, y1, 0, color, material);
    panel(wallFrame(0, z1, 0, 1), x0, x1, y0, y1, 0, color, material);
    panel(wallFrame(0, z0, 0, -1), -x1, -x0, y0, y1, 0, color, material);
    top([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], color, material);
  }
  function window(frame, at, cy, w, h, columns, lintel = false) {
    const left = at - w / 2, right = at + w / 2;
    const lower = cy - h / 2, upper = cy + h / 2;
    panel(frame, left - .04, right + .04, lower - .035, upper + .035, .042, white);
    const width = w / columns;
    for (let i = 0; i < columns; i++) {
      const a = left + i * width, b = a + width;
      const tint = lintel ? .48 : .25 + (i % 2) * .11;
      panel(frame, a + .065, b - .065, lower + .07, upper - .07, .055, [0, h > .92 ? .2 : 0, tint], mat.GLASS);
    }
    panel(frame, left - .10, right + .10, lower - .055, lower + .015, .083, white);
  }

  const groundBand = 235.12;
  for (const [frame, a, b] of [[frameEast, -south, -north], [frameWest, north, south],
    [frameNorth, -east, -west], [frameSouth, west, east]]) {
    panel(frame, a, b, base, groundBand, 0, block, mat.BLOCK);
    panel(frame, a, b, groundBand, eave, 0, block, mat.BLOCK);
    panel(frame, a, b, eave - .13, eave, .055, white, mat.METAL);
  }
  // The south gable is a parapet with low curved shoulders and a raised middle (0929, 1067).
  const profile = [[0, eave], [east - west, eave], [east - west, 245.05], [11.5, 245.05], [10.9, 244.95], [10.1, 245.4], [8.3, 247.5], [7.9, 248.4], [5.8, 248.4], [5.4, 247.5], [2.5, 245.4], [1.7, 244.95], [1.05, 245.05], [0, 245.05]];
  // Preserve both shoulders and the raised centre at distance. The six
  // intermediate bends need only be drawn on the close mesh.
  const crest = detail ? profile : [0, 1, 2, 5, 7, 8, 10, 13].map(i => profile[i]);
  const centre = [6.8, 246.2];
  for (let i = 0; i < crest.length; i++) {
    const p = crest[i], q = crest[(i + 1) % crest.length];
    for (const [d, turn] of [[0, false], [-.35, true]]) {
      const tri = [centre, p, q].map(([u, y]) => [west + u, y, south + d]), uv = [centre, p, q];
      face(turn ? tri.reverse() : tri, block, mat.BLOCK, turn ? uv.reverse() : uv);
    }
    if (i > 0 && i < crest.length - 1) face([[west + p[0], p[1], south], [west + q[0], q[1], south], [west + q[0], q[1], south - .35], [west + p[0], p[1], south - .35]], block, mat.BLOCK);
  }
  face([[east, eave, north], [west, eave, north], [ridgeX, ridge, north]], block, mat.BLOCK,
    [[0, 0], [east - west, 0], [east - ridgeX, ridge - eave]]);
  const w = west - .33, e = east + .34, n = north - .37, s = south - .1;
  top([[w, eave, n], [w, eave, s], [ridgeX, ridge, s], [ridgeX, ridge, n]], roof, mat.SHINGLE);
  top([[ridgeX, ridge, n], [ridgeX, ridge, s], [e, eave, s], [e, eave, n]], roof, mat.SHINGLE);

  const wing = LOWER_WING;
  box(wing.west, wing.east, base, wing.top, wing.north, wing.south, foundation, mat.BLOCK);
  top([[wing.west - .13, wing.top + .06, wing.north - .14], [wing.west - .13, wing.top + .06, wing.south],
    [wing.east + .12, wing.top + .06, wing.south], [wing.east + .12, wing.top + .06, wing.north - .14]],
  colour('#aaa8a0'), mat.MEMBRANE);
  box(-104.08, -102.83, eave - .35, 248.57, 1036.61, 1037.46, block, mat.BLOCK);
  box(-107.22, -105.78, 247.10, 248.85, 1051.20, 1052.42, block, mat.BLOCK);
  box(-108.81, -107.63, 247.10, 248.64, 1071.02, 1071.83, block, mat.BLOCK);

  if (detail) {
    for (const [z, openings] of EAST_BAYS) for (const dimensions of openings) window(frameEast, -z, ...dimensions);
    for (const x of [-111.35, -104.45]) for (const y of [234.95, 237.25, 239.92, 242.70]) window(frameSouth, x, y, .86, y < 236 ? .55 : 1.2, 1);
    window(frameSouth, -107.95, 234.95, .86, .55, 1);
    for (const y of DOOR_LEVELS) {
      panel(frameSouth, -108.47, -107.43, y, y + 2.12, .03, white);
      panel(frameSouth, -108.39, -107.51, y + .02, y + 2.04, .045, colour('#e4e6e6'), mat.DOOR);
    }
    // Two half-round attic vents.
    for (const x of [-109.4, -105.7]) {
      const half = Array.from({ length: 7 }, (_, k) => [x + .5 * Math.cos(k * Math.PI / 6), 245.75 + .72 * Math.sin(k * Math.PI / 6), south + .03]);
      face(half, vents, mat.LOUVER, half.map(([u, y]) => [u - x, y - 245.75]));
      box(x - .56, x + .56, 245.66, 245.75, south, south + .07, white);
    }
    for (const z of [1040.64, 1045.47, 1049.59, 1054.20, 1058.50, 1062.34, 1067.04]) {
      box(ridgeX + .41, ridgeX + .70, ridge - .44, ridge - .24, z - .22, z + .22, vents);
    }
    for (const z of [1038.44, 1053.76, 1070.57]) {
      box(east + .02, east + .12, groundBand, eave, z - .053, z + .052, white);
    }
    buildFireEscape({ box, face, ground, mat, metal, slab: colour('#a8806a') });
  }
  return { eave: eave - floor, ridge: ridge - floor, allowance: 4.2 };
}

// Steel stair before the south wall (5921, 0929): a landing at each of the three white doors, two flights a storey meeting at a landing
// toward the east corner, square posts, and a slab at its foot.
function buildFireEscape({ box, face, ground, mat, metal, slab }) {
  const doorA = -108.75, doorB = -107.2, midA = -104.4, midB = -103.2, z0 = 1071.42, z1 = 1074.4, lane = 1.0;
  const foot = ground(-105.6, 1074) + .1;
  const rail = (a, b) => {
    const sides = [a, b, [b[0], b[1] + .05, b[2]], [a[0], a[1] + .05, a[2]]];
    face(sides, metal, mat.METAL);
    face(sides.reverse(), metal, mat.METAL);
  };
  box(-109.1, -102.6, foot - .8, foot, z0, 1075.3, slab, mat.CONCRETE);
  for (const x of [doorA, doorB, midA, midB]) for (const z of x === midB || x === midA ? [z1 - 2.2, z1] : [z1]) {
    box(x - .07, x + .07, foot, x < -106 ? 242.75 : 241.35, z - .07, z + .07, metal);
  }
  const flight = (low, high, out) => {
    const n = 8, z = out ? z1 - .05 : z1 - lane - .15, run = midA - doorB;
    // Outer flights fall from a door to the landing at the east end, inner ones on from there back toward the wall.
    const at = t => (out ? doorB + run * t : midA - run * t);
    for (let i = 0; i < n; i++) {
      const a = at(i / n), b = at((i + 1) / n), y = high - (high - low) * ((i + 1) / n);
      box(Math.min(a, b), Math.max(a, b), y - .05, y, z - lane + .06, z - .06, metal);
    }
    for (const side of [z - lane, z]) {
      for (const h of [-.12, .5, .95]) rail([at(0), high + h, side], [at(1), low + h, side]);
    }
  };
  for (const [i, y] of DOOR_LEVELS.entries()) {
    box(doorA, doorB, y - .22, y, z0, z1, metal);
    for (const h of [.5, .95]) {
      rail([doorA, y + h, z1], [doorB, y + h, z1]);
      rail([doorA, y + h, z0], [doorA, y + h, z1]);
    }
    if (!i) {
      flight(foot, y, true);
      continue;
    }
    const middle = (y + DOOR_LEVELS[i - 1]) / 2;
    box(midA, midB, middle - .22, middle, z1 - 2.2, z1, metal);
    for (const h of [.5, .95]) {
      rail([midA, middle + h, z1], [midB, middle + h, z1]);
      rail([midB, middle + h, z1 - 2.2], [midB, middle + h, z1]);
    }
    flight(middle, y, true);
    flight(DOOR_LEVELS[i - 1], middle, false);
  }
}
