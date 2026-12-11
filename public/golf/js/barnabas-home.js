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

function wallFrame(x, z, nx, nz) {
  return (along, y, depth = 0) => [x + along * nz + depth * nx, y, z - along * nx + depth * nz];
}

export function buildBarnabasHome(W, { base, floor, ground, detail, mat, colour }) {
  const { west, east, north, south, ridgeX, eave, ridge } = MAIN;
  const block = colour('#8292a1');
  const foundation = colour('#969792');
  const white = colour('#e9e7dd');
  const roof = colour('#958678');
  const metal = colour('#777d79');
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
    panel(frame, a, b, base, groundBand, 0, foundation, mat.BLOCK);
    panel(frame, a, b, groundBand, eave, 0, block, mat.BLOCK);
    panel(frame, a, b, eave - .13, eave, .055, white, mat.METAL);
  }
  face([[west, eave, south], [east, eave, south], [ridgeX, ridge, south]], block, mat.BLOCK,
    [[0, 0], [east - west, 0], [ridgeX - west, ridge - eave]]);
  face([[east, eave, north], [west, eave, north], [ridgeX, ridge, north]], block, mat.BLOCK,
    [[0, 0], [east - west, 0], [east - ridgeX, ridge - eave]]);
  const w = west - .33, e = east + .34, n = north - .37, s = south + .43;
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
    for (const [x, heights] of [[-111.65, [237.25, 239.92, 242.70]], [-106.62, [235.05, 237.72, 240.49, 243.12]]]) {
      for (const y of heights) window(frameSouth, x, y, .82, y < 236 ? .73 : 1.03, 1);
    }
    for (const z of [1040.64, 1045.47, 1049.59, 1054.20, 1058.50, 1062.34, 1067.04]) {
      box(ridgeX + .41, ridgeX + .70, ridge - .44, ridge - .24, z - .22, z + .22, metal);
    }
    for (const z of [1038.44, 1053.76, 1070.57]) {
      box(east + .02, east + .12, groundBand, eave, z - .053, z + .052, white);
    }
    buildFireEscape({ box, face, ground, mat, metal });
  }
  return { eave: eave - floor, ridge: ridge - floor, allowance: 4.2 };
}

function buildFireEscape({ box, face, ground, mat, metal }) {
  const x0 = -111.65, x1 = -105.17, z0 = 1071.40, z1 = 1074.44;
  const bottom = ground(-109.02, 1074.07) + .24;
  const platformHeights = [bottom, 236.87, 239.66, 242.44];
  const platformWidth = .99;
  const rail = (a, b) => {
    const sides = [a, b, [b[0], b[1] + .043, b[2]], [a[0], a[1] + .043, a[2]]];
    face(sides, metal, mat.METAL);
    face(sides.reverse(), metal, mat.METAL);
  };
  for (const x of [x0, x1]) for (const z of [z0 + .12, z1 - .07]) box(x - .045, x + .045, bottom - .27, 243.50,
    z - .045, z + .045, metal);
  for (const [index, y] of platformHeights.entries()) {
    const end = index % 2 ? x1 : x0;
    const start = end === x0 ? x0 : x1 - platformWidth;
    box(start, start + platformWidth, y - .105, y, z0, z1, metal);
    for (const rise of [.50, .99]) rail([start, y + rise, z1], [start + platformWidth, y + rise, z1]);
    if (index === platformHeights.length - 1) break;
    const rise = platformHeights[index + 1] - y;
    const width = x1 - x0 - 2 * platformWidth;
    const travel = end === x0 ? 1 : -1;
    const first = end + travel * platformWidth;
    const treadCount = 15;
    for (let i = 0; i < treadCount; i++) {
      const a = first + travel * width * (i / treadCount);
      const b = a + travel * width / treadCount;
      const level = y + rise * ((i + 1) / treadCount);
      box(Math.min(a, b), Math.max(a, b), level - .062, level, z1 - 1.10, z1 - .11, metal);
      if (i % 4 === 0) for (const z of [z1 - 1.10, z1 - .12]) box(a - .025, a + .025, level, level + .97, z - .024, z + .024, metal);
    }
    for (const z of [z1 - 1.10, z1 - .12]) for (const top of [.54, 1.00]) {
      rail([first, y + top, z], [first + travel * width, y + rise + top, z]);
    }
  }
}
