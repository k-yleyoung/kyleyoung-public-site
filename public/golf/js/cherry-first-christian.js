// Cherry Street exterior. The 1048 rays register against the surveyed OpenStreetMap
// walls and the 3DEP roof; NAIP and final laser returns locate the low wing.
export const CHERRY_FIRST_CHRISTIAN_ID = 306905338;
export const CHERRY_FORECOURT_WING_ID = 88011048;

const WING = {
  id: CHERRY_FORECOURT_WING_ID,
  kind: 'garage',
  closed: true,
  front: Math.PI / 2,
  height: 3.17,
  ridge: 4.84,
  roof: 'gable',
  poly: [[20.27, 1798.68], [24.91, 1798.62], [24.92, 1813.37], [20.16, 1813.46]],
};

const SOUTH_BAYS = [
  [5.74, 9.47], [9.47, 13.48], [13.48, 17.61], [17.61, 21.80],
  [21.80, 25.90], [25.90, 30.06], [30.06, 34.06], [34.06, 37.76],
];

const SOUTH_PAIRS = [
  [6.80, 8.19], [10.89, 12.34], [15.02, 16.43], [19.15, 20.57],
  [23.29, 24.70], [27.80, 29.20], [31.48, 32.88], [35.43, 36.85],
];

const EAST_PAIRS_Z = [[1790.47, 1788.81], [1786.02, 1784.67], [1782.07, 1780.21]];
const SASH_ROWS = [[241.08, 242.66], [244.12, 245.84], [247.36, 249.05]];
const SASH_WIDTH = 1.03;
const STONE_BELT = 242.97;
const FACADE_CORNICE = 251.47;

const UPPER_LANDING = { min: 26.22, max: 28.52, y: 246.48 };
const LOWER_LANDING = { min: 30.06, max: 34.21, y: 243.12 };
const UPPER_DOOR = 27.75;
const LOWER_DOOR = 31.54;

const PALE_CONCRETE = {
  material: 'concrete',
  colour: '#d3caba',
  traction: 'path',
  lift: .073,
};

const WALK_NORTH = 1776.22;
const WALK_SOUTH = 1811.86;
const CHERRY_STREET_ID = 18569507;

const FORECOURT = [
  { ...PALE_CONCRETE, poly: [[4.96, 1793.21], [39.54, 1793.1], [43.6, 1793.58],
    [45.21, 1792.9], [45.32, 1797.78], [43.77, 1797.41], [38.72, 1797.49],
    [14.10, 1797.65], [12.35, 1796.69], [4.97, 1796.72]] },
  { ...PALE_CONCRETE, lift: .075, poly: [[25.06, 1797.60], [38.72, 1797.45],
    [37.42, 1799.75], [37.63, 1807.17], [43.68, 1807.62], [45.43, 1807.25],
    [45.39, 1811.88], [43.77, 1811.12], [38.89, 1810.55], [26.72, 1810.79]] },
  { ...PALE_CONCRETE, poly: [[37.64, 1778.98], [39.36, 1778.95], [39.48, 1793.14],
    [37.72, 1793.16]] },
  { ...PALE_CONCRETE, colour: '#c8c2b5', poly: [[39.37, WALK_NORTH], [40.55, WALK_NORTH],
    [40.76, WALK_SOUTH], [39.56, WALK_SOUTH]] },
];

// These scan returns are roof edges or utility poles. The matching 2026
// close view and 2024 orthophoto both show open grass, pavement, or roofing.
const FALSE_CROWNS = [
  [20.5, 1771.5, 13.080, 2, 1], [20.5, 1767.5, 13.144, 2, 1],
  [38.5, 1786.5, 12.644, 2, 1], [38.5, 1780.5, 12.688, 2, 1],
  [8.5, 1794.5, 12.951, 1.5, 1], [43.5, 1803.5, 11.813, 2, 0],
  [42.5, 1797.5, 11.661, 2, 0], [42.5, 1773.5, 11.895, 2, 0],
  [43.5, 1776.5, 11.761, 2, 0], [22.5, 1800.5, 4.235, 3.5, 0],
];

function isMainChurch(building) {
  return building?.id === CHERRY_FIRST_CHRISTIAN_ID && building.poly?.length === 6
    && Math.abs(building.poly[1][0] - 5) < .05 && Math.abs(building.poly[1][1] - 1793.21) < .05;
}

export function isCherryFirstChristian(building) {
  return isMainChurch(building) || building?.id === CHERRY_FORECOURT_WING_ID;
}

const sectionZ = section => (section[0][1] + section[1][1]) / 2;

function keepCherryWalkOutsideForecourt(paving) {
  const { sections } = paving;
  // Keep the already surveyed sidewalk past the two adjoining driveways.
  if (paving.kind !== 'sidewalk' || paving.road !== CHERRY_STREET_ID
    || !sections?.length || !sections.every(([point]) => point[0] >= 44 && point[0] < 45.2)
    || sectionZ(sections[0]) <= WALK_SOUTH || sectionZ(sections.at(-1)) >= WALK_NORTH) return [paving];
  const at = z => {
    const next = sections.findIndex(section => sectionZ(section) <= z);
    const a = sections[next - 1], b = sections[next];
    const mix = (z - sectionZ(a)) / (sectionZ(b) - sectionZ(a));
    return a.map(([x, y], i) => [x + (b[i][0] - x) * mix, y + (b[i][1] - y) * mix]);
  };
  return [
    { ...paving, sections: [...sections.filter(section => sectionZ(section) > WALK_SOUTH), at(WALK_SOUTH)] },
    { ...paving, sections: [at(WALK_NORTH), ...sections.filter(section => sectionZ(section) < WALK_NORTH)] },
  ];
}

export function withCherryFirstChristian(course) {
  const index = course.buildings?.findIndex(isMainChurch);
  if (!(index >= 0) || course.buildings.some(b => b.id === CHERRY_FORECOURT_WING_ID)) return course;
  return {
    ...course,
    buildings: [...course.buildings.slice(0, index + 1), WING, ...course.buildings.slice(index + 1)],
    frontagePavement: (course.frontagePavement ?? []).flatMap(keepCherryWalkOutsideForecourt),
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...FALSE_CROWNS],
    features: { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...FORECOURT] },
  };
}

function facePlane(frame, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  const at = (s, y, out = 0) => {
    const [u, v] = frame.toLocal(a[0] + (s * dx - out * dz) / length,
      a[1] + (s * dz + out * dx) / length);
    return [u, y, v];
  };
  return { at, length, along: (x, z) => ((x - a[0]) * dx + (z - a[1]) * dz) / length };
}

function rectangle(W, at, left, right, bottom, top, out, colour, mat, uvOrigin = 0) {
  if (right - left < .004 || top - bottom < .004) return;
  W.face([at(left, bottom, out), at(right, bottom, out), at(right, top, out), at(left, top, out)],
    colour, mat, [[left - uvOrigin, bottom], [right - uvOrigin, bottom],
      [right - uvOrigin, top], [left - uvOrigin, top]]);
}

function horizontal(W, at, left, right, y, rear, outer, colour, mat, upper = true) {
  const face = [at(left, y, rear), at(left, y, outer), at(right, y, outer), at(right, y, rear)];
  W.face(upper ? face : face.reverse(), colour, mat, [[0, 0], [0, outer - rear],
    [right - left, outer - rear], [right - left, 0]]);
}

function box(W, at, left, right, bottom, top, rear, outer, colour, mat) {
  rectangle(W, at, left, right, bottom, top, outer, colour, mat);
  W.face([at(right, bottom, rear), at(left, bottom, rear), at(left, top, rear), at(right, top, rear)], colour, mat);
  W.face([at(left, bottom, rear), at(left, bottom, outer), at(left, top, outer), at(left, top, rear)], colour, mat);
  W.face([at(right, bottom, outer), at(right, bottom, rear), at(right, top, rear), at(right, top, outer)], colour, mat);
  horizontal(W, at, left, right, top, rear, outer, colour, mat);
  horizontal(W, at, left, right, bottom, rear, outer, colour, mat, false);
}

function diagonalSteel(W, at, a, b, half, rear, outer, colour, mat) {
  const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const sx = (a[1] - b[1]) * half / span;
  const sy = (b[0] - a[0]) * half / span;
  const points = [[a[0] + sx, a[1] + sy], [a[0] - sx, a[1] - sy],
    [b[0] - sx, b[1] - sy], [b[0] + sx, b[1] + sy]];
  const front = points.map(([x, y]) => at(x, y, outer));
  const back = points.map(([x, y]) => at(x, y, rear));
  W.face(front, colour, mat);
  W.face([...back].reverse(), colour, mat);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    W.face([front[j], front[i], back[i], back[j]], colour, mat);
  }
}

function drawStair(W, at, along, paint, mat, detail) {
  const near = .38;
  const far = 1.61;
  const upperX = along(UPPER_LANDING.max);
  const lowerX = along(LOWER_LANDING.min);
  // Both landings are parallel to the south wall. The outer platform extends
  // farther in the photo than the adjacent door width.
  for (const landing of [UPPER_LANDING, LOWER_LANDING]) {
    const left = along(landing.min);
    const right = along(landing.max);
    box(W, at, left, right, landing.y - .125, landing.y, .015, far + .045, paint.deck, mat.PLAIN);
    for (const y of [landing.y + .47, landing.y + 1.025]) {
      box(W, at, left, right, y - .024, y + .024, far - .022, far + .022, paint.steel, mat.PLAIN);
    }
    for (const u of [left, (left + right) / 2, right]) {
      box(W, at, u - .025, u + .025, landing.y, landing.y + 1.027, far - .03, far + .03, paint.steel, mat.PLAIN);
    }
    const edge = landing === UPPER_LANDING ? left : right;
    for (const y of [landing.y + .47, landing.y + 1.025]) {
      box(W, at, edge - .022, edge + .022, y - .024, y + .024, .15, far, paint.steel, mat.PLAIN);
    }
    for (const u of [left + .22, right - .22]) {
      const bracket = (out, y, across) => at(u + across, y, out);
      diagonalSteel(W, bracket, [far - .08, landing.y - .12], [.08, landing.y - .83], .034,
        -.034, .034, paint.steel, mat.PLAIN);
    }
  }

  const high = UPPER_LANDING.y;
  const low = LOWER_LANDING.y;
  // The lower deck tucks under the last tread.
  const start = upperX - .05;
  const end = lowerX + 1.25;
  const rise = high - low;
  const run = end - start;
  const steps = detail ? 17 : 9;
  for (let i = 0; i < steps; i++) {
    const x = start + i * run / steps;
    const y = high - i * rise / steps;
    box(W, at, x - .036, x + run / steps, y - .047, y, near, far, paint.deck, mat.PLAIN);
    if (detail) box(W, at, x - .039, x - .01, y - .018, y + .006, near, far, paint.steel, mat.PLAIN);
  }
  for (const out of [near, far]) {
    diagonalSteel(W, at, [start, high - .12], [end, low - .13], .095, out - .04, out + .04, paint.steel, mat.PLAIN);
    for (const height of [.47, 1.02]) {
      diagonalSteel(W, at, [start, high + height], [end, low + height], .024,
        out - .023, out + .023, paint.steel, mat.PLAIN);
    }
    for (let i = 0; i <= 4; i++) {
      const x = start + run * i / 4;
      const y = high - rise * i / 4;
      box(W, at, x - .025, x + .025, y - .11, y + 1.02, out - .025, out + .025, paint.steel, mat.PLAIN);
    }
  }
}

function openingsInRow(pairCenters, rowIndex, doors = new Map()) {
  const [bottom, top] = SASH_ROWS[rowIndex];
  return pairCenters.map((center, index) => {
    const door = doors.get(index);
    return { left: center - SASH_WIDTH / 2, right: center + SASH_WIDTH / 2,
      bottom: door?.bottom ?? bottom, top: door?.top ?? top, door: !!door };
  });
}

function wallWithOpenings(W, at, left, right, y0, y1, out, openings, paint, mat, detail) {
  const brick = mat.BRICK;
  let end = left;
  for (const { left, right, bottom, top, door } of openings) {
    rectangle(W, at, end, left, y0, y1, out, paint.brick, brick);
    rectangle(W, at, left, right, y0, bottom, out, paint.brick, brick);
    rectangle(W, at, left, right, top, y1, out, paint.brick, brick);
    const jamb = detail ? .076 : .049;
    const inset = out - (detail ? .094 : .034);
    box(W, at, left - .026, right + .026, bottom - .065, bottom + .002, inset, out + .085, paint.stone, mat.CONCRETE);
    rectangle(W, at, left, right, bottom, top, inset, door ? paint.door : paint.sash, mat.PLAIN);
    if (detail) {
      W.face([at(left, bottom, out), at(left, bottom, inset), at(left, top, inset), at(left, top, out)], paint.return, brick);
      W.face([at(right, bottom, inset), at(right, bottom, out), at(right, top, out), at(right, top, inset)], paint.return, brick);
      horizontal(W, at, left, right, top, inset, out, paint.return, brick, false);
    }
    const a = left + jamb, b = right - jamb;
    const low = bottom + jamb, high = top - jamb;
    const split = low + (high - low) * (door ? .76 : .50);
    const panes = door ? [[split + .027, high]] : [[low, split - .029], [split + .029, high]];
    for (const [i, [low, high]] of panes.entries()) {
      const z = inset + .004;
      const shade = door ? .33 : i === 0 ? .49 : .69;
      W.face([at(a, low, z), at(b, low, z), at(b, high, z), at(a, high, z)],
        [0, 0, shade], mat.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    end = right;
  }
  rectangle(W, at, end, right, y0, y1, out, paint.brick, brick);
}

function drawFacade(W, face, centers, bays, doors, base, roof, paint, mat, detail) {
  const { length, at } = face;
  const gaps = [base, STONE_BELT + .04, 246.45, 250.13];
  for (let row = 0; row < SASH_ROWS.length; row++) {
    const opens = openingsInRow(centers, row, doors[row]);
    wallWithOpenings(W, at, 0, length, gaps[row], gaps[row + 1], 0, opens, paint, mat, detail);
  }
  rectangle(W, at, 0, length, gaps[3], roof, .003, paint.brick, mat.BRICK);
  box(W, at, 0, length, STONE_BELT - .038, STONE_BELT + .071, -.015, .108, paint.stone, mat.CONCRETE);
  box(W, at, 0, length, FACADE_CORNICE - .056, FACADE_CORNICE + .033, -.017, .142, paint.stone, mat.CONCRETE);
  for (const [left, right] of bays) {
    const width = .36;
    const reach = .17;
    box(W, at, left, Math.min(left + width, right), STONE_BELT + .12, 250.30, 0, reach, paint.brick, mat.BRICK);
    box(W, at, left + width, right - .14, 249.98, 250.30, 0, reach, paint.brick, mat.BRICK);
    // Create the narrow, nonuniform reveal shade beneath the projecting jambs.
    rectangle(W, at, left + width, left + width + .14, STONE_BELT + .15, 249.98, .016, paint.reveal, mat.BRICK);
    rectangle(W, at, left + width, right - .14, 249.80, 249.98, .014, paint.reveal, mat.BRICK);
  }
}

function flatRoof(W, frame, ring, y, paint, mat) {
  const [nw, sw, se, notch, inner, ne] = ring;
  const t = (inner[1] - nw[1]) / (sw[1] - nw[1]);
  const split = [nw[0] + (sw[0] - nw[0]) * t, inner[1]];
  for (const quad of [[nw, split, inner, ne], [split, sw, se, notch]]) {
    const pts = quad.map(([x, z]) => {
      const [u, v] = frame.toLocal(x, z);
      return [u, y, v];
    });
    W.face(pts, paint.membrane, mat.MEMBRANE, quad);
  }
}

function drawCherryLamp(W, frame, ground, mat, colour, detail) {
  // The two class-18 returns at 43.49, 1803.29 pin the photographed pole,
  // under the three high line traces. The photo resolves the cantilever arm.
  const x = 43.49, z = 1803.29;
  const base = ground(x, z) - .035;
  const top = 252.40;
  const wood = colour('#877865');
  const steel = colour('#9b9c95');
  const glass = colour('#e3dcc4');
  const pole = (i, y, radius) => {
    const angle = i * Math.PI / 5;
    const [u, v] = frame.toLocal(x + radius * Math.cos(angle), z + radius * Math.sin(angle));
    return [u, y, v];
  };
  for (let i = 0; i < 10; i++) {
    W.face([pole(i + 1, base, .145), pole(i, base, .145), pole(i, top, .088), pole(i + 1, top, .088)],
      wood, mat.BARK, [[0, base], [.15, base], [.15, top], [0, top]]);
  }
  const { at } = facePlane(frame, [x, z], [x + 2, z]);
  const curve = [[.09, 248.02], [.36, 248.45], [.73, 248.78], [1.14, 248.98],
    [1.62, 249.10], [1.95, 249.08]];
  for (let i = 1; i < curve.length; i++) {
    diagonalSteel(W, at, curve[i - 1], curve[i], .034, -.044, .044, steel, mat.PLAIN);
  }
  box(W, at, 1.76, 2.13, 249.01, 249.122, -.118, .115, steel, mat.PLAIN);
  box(W, at, 1.83, 2.11, 248.968, 249.027, -.088, .090, glass, mat.PLAIN);
  if (detail) {
    box(W, at, -.137, .137, 242.27, 242.73, .139, .168, colour('#b7ada0'), mat.PLAIN);
    rectangle(W, at, -.132, .132, 242.618, 242.715, .171, colour('#64788c'), mat.PLAIN);
  }
}

function drawChurch(W, church, frame, options) {
  const { base, floor, ground, detail, mat, colour } = options;
  const paint = {
    brick: colour('#ad8874'), reveal: colour('#8a6757'), return: colour('#866859'), stone: colour('#d4c9b6'),
    sash: colour('#aeaea3'), door: colour('#ebe8db'), membrane: colour('#bcbcb2'),
    steel: colour('#a47760'), deck: colour('#796058'),
  };
  const ring = church.poly;
  const roofSurvey = church.roofParts?.[0];
  const roof = Number.isFinite(roofSurvey?.datum + roofSurvey?.eave) ? roofSurvey.datum + roofSurvey.eave : floor + church.height;
  const south = facePlane(frame, ring[1], ring[2]);
  const east = facePlane(frame, ring[2], ring[3]);
  const sx = x => south.along(x, ring[1][1]);
  const ez = z => east.along(ring[2][0], z);
  const southern = SOUTH_PAIRS.flatMap(pair => pair.map(sx));
  const doors = [
    new Map(), new Map([[12, { bottom: LOWER_LANDING.y, top: 245.78 }]]),
    new Map([[10, { bottom: UPPER_LANDING.y, top: 249.031 }]]),
  ];
  southern[10] = sx(UPPER_DOOR);
  southern[12] = sx(LOWER_DOOR);
  drawFacade(W, south, southern, SOUTH_BAYS.map(([a, b]) => [sx(a), sx(b)]), doors, base, roof, paint, mat, detail);
  const eastern = EAST_PAIRS_Z.flatMap(pair => pair.map(ez));
  drawFacade(W, east, eastern, [[0, ez(1787.96)], [ez(1787.96), ez(1783.16)],
    [ez(1783.16), east.length]], [], base, roof, paint, mat, detail);
  drawStair(W, south.at, sx, paint, mat, detail);

  for (const i of [0, 3, 4, 5]) {
    const plane = facePlane(frame, ring[i], ring[(i + 1) % ring.length]);
    rectangle(W, plane.at, 0, plane.length, base, roof, 0, paint.brick, mat.BRICK);
  }
  flatRoof(W, frame, ring, roof - .135, paint, mat);
  for (const [i, point] of ring.entries()) {
    const plane = facePlane(frame, point, ring[(i + 1) % ring.length]);
    box(W, plane.at, 0, plane.length, roof - .12, roof + .079, -.12, .094, paint.stone, mat.CONCRETE);
  }
  const chimney = facePlane(frame, [17.95, 1789.37], [19.68, 1789.34]);
  box(W, chimney.at, 0, chimney.length, roof - .13, 255.65, -.93, 0, paint.brick, mat.BRICK);
  box(W, chimney.at, -.06, chimney.length + .06, 255.65, 255.87, -1.02, .09, paint.brick, mat.BRICK);
  drawCherryLamp(W, frame, ground, mat, colour, detail);
  return { allowance: 10.5 };
}

function drawWing(W, wing, frame, { base, floor, ground, detail, mat, colour }) {
  const siding = colour('#e8e7e2');
  const fascia = colour('#f0eee6');
  const roof = colour('#a3a09a');
  const garageFrame = colour('#c8bc9e');
  const garageDoor = colour('#ad9c72');
  const ring = wing.poly;
  const east = facePlane(frame, ring[2], ring[1]);
  const eave = 243.98;
  for (const [i, point] of ring.entries()) {
    const plane = facePlane(frame, point, ring[(i + 1) % ring.length]);
    rectangle(W, plane.at, 0, plane.length, base, eave, 0, siding, mat.SIDING);
  }
  const doorX = east.along(24.9, 1801.26);
  const doorY = Math.max(floor - .22, ground(25, 1801.26) + .025);
  rectangle(W, east.at, doorX - 1.43, doorX + 1.43, doorY, doorY + 2.72, .021, garageFrame, mat.PLAIN);
  const [u0, u1] = [doorX - 1.29, doorX + 1.29];
  const doorTop = doorY + 2.57;
  W.face([east.at(u0, doorY, .032), east.at(u1, doorY, .032), east.at(u1, doorTop, .032), east.at(u0, doorTop, .032)],
    garageDoor, mat.GARAGE, [[0, 0], [2.58, 0], [2.58, 2.57], [0, 2.57]]);

  // White overhead door, man door and transom in the taller south half (0140).
  if (detail) {
    const white = colour('#f1f1ec'), shade = colour('#c9c8c2'), glass = colour('#4a5257');
    const low = Math.max(floor - .22, ground(25, 1809) + .025), at = z => east.along(24.9, z);
    rectangle(W, east.at, at(1810.0), at(1806.95) - .1, low, low + 2.55, .02, shade, mat.PLAIN);
    const [a, b] = [at(1809.9), at(1807.1)];
    W.face([east.at(a, low, .032), east.at(b, low, .032), east.at(b, low + 2.42, .032), east.at(a, low + 2.42, .032)], white, mat.GARAGE,
      [[0, 0], [2.8, 0], [2.8, 2.42], [0, 2.42]]);
    rectangle(W, east.at, at(1811.95), at(1810.85), low, low + 2.15, .02, shade, mat.PLAIN);
    rectangle(W, east.at, at(1811.87), at(1810.93), low, low + 2.07, .032, white, mat.DOOR ?? mat.PLAIN);
    rectangle(W, east.at, at(1811.85), at(1810.75), low + 2.45, low + 3.0, .02, shade, mat.PLAIN);
    rectangle(W, east.at, at(1811.77), at(1810.83), low + 2.52, low + 2.93, .032, glass, mat.PLAIN);
  }

  const point = (x, y, z) => {
    const [u, v] = frame.toLocal(x, z);
    return [u, y, v];
  };
  for (const [a, b, max] of [[1798.39, 1806.97, 245.13], [1806.97, 1813.79, 245.88]]) {
    const west = 19.22, ridge = 23.96, outer = 27.18;
    const low = a === 1798.39 ? 243.98 : 244.58;
    for (const [left, right, lY, rY] of [[west, ridge, low, max], [ridge, outer, max, low]]) {
      W.face([point(left, lY, b), point(right, rY, b), point(right, rY, a), point(left, lY, a)],
        roof, mat.SHINGLE, [[left, b], [right, b], [right, a], [left, a]]);
      W.face([point(left, lY - .15, a), point(right, rY - .15, a), point(right, rY, a), point(left, lY, a)],
        fascia, mat.PLAIN);
    }
    const southEnd = b === 1813.79;
    for (const end of southEnd ? [b] : [a]) {
      const north = end === a;
      const gable = [point(20.27, eave - .01, end), point(24.92, eave - .01, end),
        point(24.92, max - .28, end), point(23.96, max, end)];
      W.face(north ? gable.reverse() : gable, siding, mat.SIDING);
    }
    const rail = facePlane(frame, [outer, b], [outer, a]);
    rectangle(W, rail.at, 0, rail.length, low - .145, low, .005, fascia, mat.PLAIN);
    if (low > eave) rectangle(W, east.at, east.along(24.9, b), east.along(24.9, a),
      eave - .007, low, 0, siding, mat.SIDING);
    if (detail) for (const z of a === 1798.39 ? [1799.2, 1801.9, 1804.65, 1807.0] : [b - .31]) {
      const post = facePlane(frame, [26.93, z + .085], [26.93, z - .085]);
      box(W, post.at, 0, post.length, ground(26.85, z) - .02, low - .13, -.087, .087, a === 1798.39 ? colour('#8a8074') : fascia, mat.PLAIN);
    }
  }
  return { allowance: 2.3 };
}

export function buildCherryFirstChristianExterior(W, building, frame, options) {
  return building.id === CHERRY_FORECOURT_WING_ID ? drawWing(W, building, frame, options)
    : drawChurch(W, building, frame, options);
}
