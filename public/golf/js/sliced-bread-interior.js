// 100 Elm Street, Sliced Bread Welcome Center. The south entrance and footprint
// use the atlas survey. The public gallery follows the door, ceiling grid and
// shared landmarks in the reception and machine-case photographs.
// https://www.thehomeofslicedbread.com/about
export const SLICED_BREAD_WELCOME_CENTER_ID = 43831549;

const QUARTER_TURN = Math.PI / 2;
const WALL_INSET = 0.30;

export function isSlicedBreadWelcomeCenter(building, box) {
  return building.id === SLICED_BREAD_WELCOME_CENTER_ID && building.kind === 'commercial'
    && building.venue === 'welcome center' && building.door?.length === 3 && building.door.every(Number.isFinite)
    && box.L >= 34 && box.D >= 32;
}

function room(name, x0, z0, x1, z1, height, finish) {
  return { name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, height, finish };
}

function prop(kind, x, z, w, d, h, detail) {
  return { kind, x, z, w, d, h, rot: 0, detail };
}

function partitions(runs) {
  const walls = [], wallFinishes = [], doors = [];
  for (const [axis, fixed, start, end, finish, openings = []] of runs) {
    const alongX = axis === 'x';
    const point = at => alongX ? [at, fixed] : [fixed, at];
    function addWall(lo, hi, style = finish) {
      if (hi - lo < 0.005) return;
      walls.push([...point(lo), ...point(hi)]);
      wallFinishes.push(style);
    }
    let cursor = start;
    for (const [centre, width, style, height] of openings) {
      const low = centre - width / 2, high = centre + width / 2;
      addWall(cursor, low);
      if (['window', 'tall-window', 'wood-glass'].includes(style)) {
        addWall(low, high, style);
      } else {
        const [x, z] = point(centre);
        doors.push({
          x, z, width, height, style,
          heading: alongX ? 0 : QUARTER_TURN,
          exit: style === 'entry',
        });
      }
      cursor = high;
    }
    addWall(cursor, end);
  }
  return { walls, wallFinishes, doors };
}

export function slicedBreadLayout(building, box) {
  // Align X along the front elevation with positive Z pointing back to First Street.
  const angle = box.angle - QUARTER_TURN;
  const width = box.D - 2 * WALL_INSET, depth = box.L - 2 * WALL_INSET;
  const left = -width / 2, right = width / 2, north = -depth / 2, south = depth / 2;
  const dx = building.door[0] - box.cx, dz = building.door[1] - box.cz;
  const entryX = Math.cos(angle) * dx + Math.sin(angle) * dz;
  const publicWest = right - 6.72;
  const galleryNorth = south - 12.25;
  const hallEntryNorth = galleryNorth - 4.12;
  const openingX = right - 0.92, openingWidth = 1.28;
  const galleryHeight = 2.73, hallHeight = 3.42;
  const notch = left + 7.03, notchZ = 0.28;

  const rooms = [
    room('visitor exhibit', publicWest, galleryNorth, right, south, galleryHeight, 'carpet'),
    room('community hall entrance', publicWest, hallEntryNorth, right, galleryNorth, galleryHeight, 'carpet'),
    room('community hall east end', publicWest, north, right, hallEntryNorth, hallHeight, 'hall'),
    room('community hall', notch, north, publicWest, south, hallHeight, 'hall'),
    room('community hall alcove', left, notchZ, notch, south, hallHeight, 'hall'),
  ];
  const openings = partitions([
    ['x', south, left, publicWest, 'hall'],
    ['x', south, publicWest, right, 'gallery', [
      [publicWest + 1.67, 2.43, 'window'],
      [entryX, 1.72, 'entry', 2.12],
    ]],
    ['z', right, north, hallEntryNorth, 'hall'],
    ['z', right, hallEntryNorth, galleryNorth, 'gallery'],
    ['z', right, galleryNorth, south, 'gallery', [
      [galleryNorth + 1.49, 1.71, 'tall-window'],
    ]],
    ['x', north, notch, publicWest, 'hall'],
    ['x', north, publicWest, right, 'hall'],
    ['z', notch, north, notchZ, 'hall'],
    ['x', notchZ, left, notch, 'hall'],
    ['z', left, notchZ, south, 'hall'],
    ['z', publicWest, north, hallEntryNorth, 'hall', [[-6.34, 2.35, 'hall', 2.28]]],
    ['z', publicWest, hallEntryNorth, galleryNorth, 'gallery', [
      [galleryNorth - 2.27, 1.82, 'hall', 2.14],
    ]],
    ['x', hallEntryNorth, publicWest, right, 'hall'],
    ['z', publicWest, galleryNorth, south, 'gallery', [
      [south - 6.62, 1.75, 'wood-glass'],
    ]],
    ['x', galleryNorth, publicWest, right, 'gallery', [
      [openingX, openingWidth, 'gallery', 2.08],
    ]],
  ]);

  const props = [
    prop('bread-slicer-exhibit', publicWest + 1.96, south - 1.60, 1.72, .93, 2.14),
    prop('slicer-interpretation-panel', publicWest + .53, south - 2.08, .72, .07, 1.63),
    prop('sales-desk', publicWest + 1.42, south - 5.33, 2.71, 1.67, 1.03),
    prop('office-chair', publicWest + 0.88, south - 6.63, .55, .59, 1.04),
    prop('guide-rack', publicWest + 0.20, south - 2.98, .32, .74, 1.59),
    prop('guide-rack', right - 0.24, galleryNorth + 3.90, .33, .64, 1.08, 'wall'),
    prop('museum-sign', publicWest + 2.22, galleryNorth + 1.16, .47, .55, 1.19, 'reading stand'),
    prop('museum-sign', openingX - 1.13, galleryNorth + .28, .42, .40, .82, 'chalkboard'),
    prop('highway-cabinet', right - .22, (galleryNorth + south) / 2 + 1.21, .41, 6.86, .97),
    ...[-5.32, .24, 5.80].flatMap(x => [-6.34, 3.22].map(z => prop('meeting table', x, z, 2.13, 1.08, .78))),
  ];

  return {
    ...openings, rooms, props,
    id: building.id, kind: building.kind, venue: building.venue, profile: 'sliced-bread-welcome-center',
    noWeapons: false, houseForm: null, size: [width, depth], height: hallHeight, wallHeight: galleryHeight,
    entry: [entryX, south - .80, 0], frame: { origin: [box.cx, box.cz], angle }, parking: null,
    slicedBread: {
      left, right, north, south, publicWest, galleryNorth, galleryHeight, hallHeight,
      openingX, openingWidth, bannerZ: south - 3.83,
    },
  };
}
