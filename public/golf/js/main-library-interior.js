// 450 Locust, Livingston County Library, Main Branch. The published library tour
// gives room relationships and visible fixtures. The atlas footprint gives the
// perimeter and the Locust entrance. Interior offsets use door and shelf scale.
// https://www.livcolib.org/main-library-building-virtual-tour/
export const MAIN_LIBRARY = 'livingston-main-library';
export const MAIN_LIBRARY_ID = 855101782;
const VENUE_NAME = 'Livingston County Library';
const LEVELS = Object.freeze([
  { floor: -1, label: 'Lower level', elevation: -3.12, height: 2.63 },
  { floor: 0, label: 'First floor', elevation: 0, height: 3.66 },
  { floor: 1, label: 'Second floor', elevation: 4.25, height: 4.32 },
]);
const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;

export function isMainLibrary(building, box) {
  return building.id === MAIN_LIBRARY_ID && building.kind === 'civic' && building.venue === 'library'
    && building.venueName === VENUE_NAME && building.door?.length === 3 && building.door.every(Number.isFinite)
    && box.L >= 28 && box.D >= 19;
}

function room(name, left, front, right, back, finish, ceiling) {
  return { name, x: (left + right) / 2, z: (front + back) / 2, w: right - left, d: back - front, finish, ceiling };
}

function fixture(kind, x, z, width, depth, h, rot = 0, detail) {
  const sideways = Math.abs(Math.sin(rot)) > .5;
  return { kind, x, z, w: sideways ? depth : width, d: sideways ? width : depth, h, rot, detail };
}

// [axis along run, fixed coordinate, start, end, finish, openings]. A glass
// partition is a solid wall for walking. A cased opening and a door use the
// same recorded gap in the masonry mesh and in the collision segments.
function partition(runs) {
  const walls = [], wallStyles = [], doors = [];
  for (const [axis, fixed, start, end, finish, openings = []] of runs) {
    const horizontal = axis === 'x';
    const point = v => horizontal ? [v, fixed] : [fixed, v];
    function solid(from, to) {
      if (to - from <= 0.001) return;
      walls.push([...point(from), ...point(to)]);
      wallStyles.push(finish);
    }
    let from = start;
    for (const [middle, width, style = 'oak', height = 2.25] of openings) {
      solid(from, middle - width / 2);
      const [x, z] = point(middle);
      doors.push({ x, z, width, height, heading: horizontal ? HALF_TURN : QUARTER_TURN, style, finish,
        ...(style === 'entry' ? { exit: true, kind: 'entry' } : { exit: false }) });
      from = middle + width / 2;
    }
    solid(from, end);
  }
  return { walls, wallStyles, doors };
}

function liftWalls(lift) {
  const [left, front, right, back] = lift.bounds;
  return [
    ['z', left, front, back, 'lift'],
    ['x', front, left, right, 'lift'],
    ['x', back, left, right, 'lift'],
    ['z', right, front, back, 'stone', [[lift.z, 1.18, 'lift', 2.17]]],
  ];
}

function mainFloor({ left, front, right, back, doorX, lift }) {
  const galleryEdge = -5.57, glassEdge = -4.61, collectionsStart = .78;
  const rooms = [
    room('Locust Street entrance gallery', left, front, right, galleryEdge, 'gallery', 3.63),
    room('public computer room', left, galleryEdge, glassEdge, collectionsStart, 'computer', 2.84),
    room('large print collection', left, collectionsStart, glassEdge, back, 'large-print', 2.86),
    room('first-floor circulation desk', glassEdge, galleryEdge, right, .1, 'circulation', 3.05),
    room('reading room', glassEdge, .1, right, back, 'reading', 3.05),
  ];
  const floorPlan = partition([
    ['x', front, left, right, 'gallery', [[doorX, 2.02, 'entry', 2.43]]],
    ['x', back, left, right, 'reading'],
    ['z', left, front, back, 'reading'],
    ['z', right, front, back, 'reading'],
    ['x', galleryEdge, left, right, 'gallery', [[-8.73, 1.50], [doorX, 3.04, 'oak', 2.57], [8.47, 1.72, 'oak', 2.33]]],
    ['z', glassEdge, galleryEdge, -1.88, 'oak-glass'],
    ['z', glassEdge, -1.88, back, 'reading', [[.28, 1.58], [7.66, 1.82]]],
    ['x', collectionsStart, left, glassEdge, 'computer', [[-8.75, 1.62]]],
    ...liftWalls(lift),
  ]);
  const props = [
    fixture('curved circulation desk', doorX, -2.69, 4.85, 1.97, 1.04),
    fixture('new-book display', .02, 1.44, 1.26, .86, 1.43),
    fixture('brochure cabinet', -3.73, galleryEdge + .28, .98, .52, 1.17, HALF_TURN),
    fixture('oak counter terminal', -7.14, -6.03, 1.25, .58, 1.33),
    fixture('book shelving', 6.72, -4.69, 2.34, .44, 1.78, HALF_TURN),
    fixture('book shelving', 11.83, -4.88, 1.98, .42, 1.79, HALF_TURN),
    fixture('waiting bench', 7.15, front + .42, 1.97, .52, .93, HALF_TURN),
    fixture('waiting bench', 11.55, front + .42, 1.94, .50, .93, HALF_TURN),
    ...[-2.81, 2.81].flatMap(x => [-1.1, 4.05].map(z => fixture('library pier', x, z, .58, .61, 2.86))),
    ...[-12.20, -9.38, -6.65].map(x => fixture('computer carrels', x, -2.18, 3.12, .78, 1.38, QUARTER_TURN, 3)),
    fixture('computer pier', -8.38, -.86, .105, .108, 2.83),
    fixture('printer unit', -13.40, -4.32, 1.04, .66, 1.11, QUARTER_TURN),
    ...[-10.64, -7.92].map(x => fixture('book shelving', x, 5.13, 4.56, .74, 1.57, QUARTER_TURN, 'large print')),
    fixture('book shelving', -9.54, back - .35, 7.87, .43, 1.94),
    fixture('book shelving', left + .33, 4.47, 6.42, .43, 1.91, QUARTER_TURN),
    fixture('book shelving', glassEdge - .34, 4.26, 4.12, .42, 1.90, -QUARTER_TURN),
    ...[4.65, 7.06, 9.42, 11.85].map(x => fixture('book shelving', x, 3.12, 4.12, .72, 1.83, QUARTER_TURN, true)),
    fixture('book shelving', -3.45, 5.77, 2.59, .71, 1.82, QUARTER_TURN, true),
    fixture('book shelving', 5.33, back - .39, 6.24, .46, 2.05),
    fixture('book shelving', 11.27, back - .39, 3.82, .43, 2.05),
    fixture('oak reading table', .20, 6.44, 1.49, 2.09, .74),
    fixture('study chair', -.64, 6.42, .47, .49, .92, QUARTER_TURN),
    fixture('study chair', 1.06, 6.46, .47, .49, .92, -QUARTER_TURN),
    fixture('oak counter terminal', 12.86, 5.61, 1.18, .64, 1.49, -QUARTER_TURN),
  ];
  return { rooms, props, ...floorPlan };
}

function upperFloor({ left, front, right, back, lift }) {
  const corridorFront = -2.28, corridorBack = .38, landingEdge = -9.58;
  const courtWest = -8.80, courtEast = 11.68, archiveWest = -6.70, archiveEast = -1.01;
  const rooms = [
    room('second-floor elevator landing', left, front, landingEdge, corridorBack, 'upper-hall', 3.22),
    room('second-floor corridor', landingEdge, corridorFront, right, corridorBack, 'upper-hall', 3.22),
    room('former federal courtroom', courtWest, front, courtEast, corridorFront, 'courtroom', 4.30),
    room('local history room', archiveWest, corridorBack, archiveEast, back, 'genealogy', 2.63),
    room('Ruddy Smithson Room', 2.52, corridorBack, 11.98, 7.18, 'smithson', 2.91),
  ];
  const floorPlan = partition([
    ['x', front, left, landingEdge, 'upper-hall'],
    ['z', left, front, corridorBack, 'upper-hall'],
    ['z', landingEdge, front, corridorFront, 'upper-hall'],
    ['x', corridorFront, landingEdge, right, 'upper-hall', [[-5.90, 1.56, 'dark oak'], [8.77, 1.44, 'dark oak']]],
    ['x', corridorBack, left, right, 'upper-hall', [[-3.95, 1.36, 'dark oak'], [6.32, 1.48, 'dark oak']]],
    ['z', right, corridorFront, corridorBack, 'upper-hall'],
    ['x', front, courtWest, courtEast, 'courtroom'],
    ['z', courtWest, front, corridorFront, 'courtroom'],
    ['z', courtEast, front, corridorFront, 'courtroom'],
    ['z', archiveWest, corridorBack, back, 'genealogy'],
    ['z', archiveEast, corridorBack, back, 'genealogy'],
    ['x', back, archiveWest, archiveEast, 'genealogy'],
    ['z', 2.52, corridorBack, 7.18, 'smithson'],
    ['z', 11.98, corridorBack, 7.18, 'smithson'],
    ['x', 7.18, 2.52, 11.98, 'smithson'],
    ...liftWalls(lift),
  ]);
  const props = [
    fixture('oak courtroom screen', -8.09, -5.80, 3.72, .49, 2.64, QUARTER_TURN),
    fixture('book shelving', archiveWest + .34, 5.45, 6.36, .45, 2.10, QUARTER_TURN),
    fixture('card drawers', archiveEast - .33, 2.17, 1.49, .51, 1.31, -QUARTER_TURN),
    fixture('card drawers', archiveEast - .33, 4.19, 1.58, .56, 1.26, -QUARTER_TURN, true),
    fixture('card drawers', archiveEast - .33, 6.26, 1.60, .56, 1.54, -QUARTER_TURN, true),
    fixture('oak reading table', -3.91, 5.48, 1.22, 2.33, .77),
    fixture('study chair', -3.89, 4.04, .47, .48, .92, HALF_TURN),
    fixture('study chair', -3.91, 6.82, .47, .48, .92),
    fixture('oak counter terminal', -3.45, back - .46, 1.49, .62, 1.25, HALF_TURN),
    fixture('meeting table', 7.25, 4.69, 3.33, 1.35, .77),
    fixture('meeting table', 9.50, -5.59, 3.49, .73, .76, QUARTER_TURN),
    ...[-3.94, -1.92, .10, 2.12, 4.14, 6.16, 8.18].flatMap((x, index) => [-6.98, -4.18].flatMap(z => [
      fixture('meeting table', x, z, 1.94, .73, .76),
      fixture('meeting chair', x, z + (z < -5.4 ? -.63 : .63), .48, .48, .88,
        z < -5.4 ? HALF_TURN : 0, index % 3),
    ])),
  ];
  return { rooms, props, ...floorPlan };
}

function lowerFloor({ left, front, right, back, lift }) {
  const hallBack = -4.59, nookEdge = -5.44;
  const rooms = [
    room('lower-level elevator landing', left, front, -9.43, hallBack, 'lower-hall', 2.63),
    room('lower-level hallway', -9.43, -7.20, right, hallBack, 'lower-hall', 2.63),
    room('DVD and Blu-ray collection', left, hallBack, nookEdge, 1.71, 'lower-reading', 2.59),
    room('audiobook room', left, 1.71, nookEdge, back, 'lower-reading', 2.58),
    room('lower-level circulation and non-fiction', nookEdge, hallBack, right, back, 'lower-reading', 2.60),
  ];
  const floorPlan = partition([
    ['x', front, left, -9.43, 'lower-hall'],
    ['z', left, front, back, 'lower'],
    ['z', -9.43, front, -7.20, 'lower-hall'],
    ['x', -7.20, -9.43, right, 'lower-hall'],
    ['z', right, -7.20, back, 'lower'],
    ['x', back, left, right, 'lower'],
    ['x', hallBack, left, right, 'lower-hall', [[-8.78, 1.68], [1.63, 2.18, 'light oak']]],
    ['z', nookEdge, hallBack, back, 'lower', [[-.70, 1.55], [4.35, 1.55]]],
    ['x', 1.71, left, nookEdge, 'lower', [[-8.76, 1.43, 'light oak']]],
    ...liftWalls(lift),
  ]);
  const props = [
    fixture('lower circulation counter', .09, -.96, 4.10, 1.83, 1.03),
    ...[4.95, 7.42, 9.84, 12.20].map(x => fixture('book shelving', x, 3.79, 5.18, .68, 1.78, QUARTER_TURN, true)),
    ...[-11.29, -7.87].map(x => fixture('book shelving', x, -.64, 2.70, .69, 1.57, QUARTER_TURN, true)),
    fixture('book shelving', left + .32, 5.43, 5.47, .43, 1.89, QUARTER_TURN),
    fixture('book shelving', -9.77, back - .32, 6.82, .41, 1.90),
    fixture('book shelving', .21, back - .38, 7.18, .43, 1.84),
    fixture('meeting table', -.46, 4.52, 1.45, 2.46, .76),
    fixture('study chair', .51, 4.16, .45, .49, .90, -QUARTER_TURN),
    fixture('study chair', .51, 4.86, .45, .49, .90, -QUARTER_TURN),
    fixture('study chair', -1.39, 4.51, .45, .49, .90, QUARTER_TURN),
    fixture('oak counter terminal', 7.11, -3.77, 1.28, .54, 1.40, HALF_TURN),
  ];
  return { rooms, props, ...floorPlan };
}

export function mainLibraryLayout(building, box, floor) {
  const level = LEVELS.find(item => item.floor === floor) ?? LEVELS[1];
  const angle = box.angle + (Math.sin(box.angle) < 0 ? Math.PI : 0);
  const [width, depth] = [box.L - .76, box.D - .76];
  const [dx, dz] = [building.door[0] - box.cx, building.door[1] - box.cz];
  const doorX = dx * Math.cos(angle) + dz * Math.sin(angle);
  const [left, front] = [-width / 2, -depth / 2];
  const lift = {
    x: left + 1.31, z: front + 1.73,
    bounds: [left + .14, front + .71, left + 2.13, front + 2.75],
    landing: [left + 2.88, front + 1.73, QUARTER_TURN],
    floors: LEVELS,
  };
  const plan = { left, front, right: -left, back: -front, doorX, lift };
  const layout = (level.floor === 0 ? mainFloor : level.floor === 1 ? upperFloor : lowerFloor)(plan);
  return {
    ...layout,
    id: building.id, kind: building.kind, venue: 'library', profile: MAIN_LIBRARY, noWeapons: false,
    size: [width, depth], height: level.height, wallHeight: level.height,
    levelY: level.elevation, floor: level.floor,
    frame: { origin: [box.cx, box.cz], angle },
    entry: level.floor === 0 ? [doorX, front + .82, HALF_TURN] : lift.landing,
    mainLibrary: { ...plan, level },
  };
}
