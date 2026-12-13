// The library plan follows the operator's four-room panorama and the surveyed Washington/Polk shell.
// https://www.hotspots.midwestpano.com/F12j9SgQUN
export const YOUTH_LIBRARY = 'youth library';
export const YOUTH_LIBRARY_ID = 895386089;
export const YOUTH_LIBRARY_NAME = 'Lillian DesMarias Youth Library';
export const FAST_LANE = 'fast lane';
export const PARK_CENTER = 'park center';

// USBC foul line to headpin, plus the deck and tail plank behind it.
export const HEADPIN_DISTANCE = 60 * 0.3048;
export const BOWLING_DECK_LENGTH = HEADPIN_DISTANCE + 1.02;

export function isFastLane(building) {
  return building.id === 25 && building.venue === 'bowling alley' && building.venueName === 'The Fast Lane';
}

export const LIBRARY_WALL_HEIGHT = 3.3;
const RIGHT_ANGLE = Math.PI / 2;

export function youthLibraryLayout(building, box, entryInset) {
  const angle = box.angle + (box.angle < 0 ? RIGHT_ANGLE : -RIGHT_ANGLE);
  const origin = [box.cx, box.cz];
  const width = box.D - 0.64, depth = box.L - 0.64;
  const left = -width / 2, right = width / 2, front = -depth / 2;
  const back = 10.7;
  // The north-west vestibule follows the chamfer in the library footprint.
  const run = 4.65, rise = 4.12, chamfer = Math.hypot(run, rise);
  const [tx, tz] = [run / chamfer, -rise / chamfer];
  const [nx, nz] = [-tz, tx];
  const a = [left, front + rise], b = [left + run, front];
  const fittedDoor = building.fit?.features?.find(feature => feature.kind === 'door' && feature.wallAt)?.wallAt;
  const [doorWorldX, doorWorldZ] = fittedDoor ?? building.door;
  const dx = doorWorldX - box.cx, dz = doorWorldZ - box.cz;
  const doorX = dx * Math.cos(angle) + dz * Math.sin(angle);
  const doorZ = -dx * Math.sin(angle) + dz * Math.cos(angle);
  const along = Math.max(1.25, Math.min(chamfer - 1.25, (doorX - a[0]) * tx + (doorZ - a[1]) * tz));
  const x = a[0] + along * tx, z = a[1] + along * tz;
  const heading = Math.atan2(nx, -nz);
  const doors = [{ x, z, heading, width: 2.18, height: 2.47, exit: true }];

  const rooms = [];
  const room = (name, x0, x1, z0, z1) => rooms.push({
    name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0,
  });
  room('front desk circulation', left, -4.3, front, -5.5);
  room('children’s area', -4.3, right, front, -5.5);
  room('public computers', left, -8.6, -5.5, back);
  room('book stacks', -8.6, 4, -5.5, 1.5);
  room('middle reader area', 4, right, -5.5, 3.2);
  room('young adult area', -8.6, -0.8, 1.5, back);
  room('storytime', -0.8, 4, 1.5, back);
  room('program room', 4, right, 3.2, back);

  const walls = [], wallFinishes = [];
  function wall(x0, z0, x1, z1, finish = 'white') {
    walls.push([x0, z0, x1, z1]);
    wallFinishes.push(finish);
  }
  wall(...a, x - tx * 1.09, z - tz * 1.09);
  wall(x + tx * 1.09, z + tz * 1.09, ...b);
  wall(...b, right, front);
  wall(right, front, right, back);
  wall(right, back, left, back);
  wall(left, back, ...a);
  const vestibule = front + 5.05;
  wall(left, vestibule, left + 1.55, vestibule);
  wall(left + 3.35, vestibule, left + 5.80, vestibule);
  wall(left + 5.80, front, left + 5.80, front + 1.28);
  wall(left + 5.80, front + 3.06, left + 5.80, vestibule);
  doors.push(
    { x: left + 2.45, z: vestibule, heading: Math.PI, width: 1.8, height: 2.31, kind: 'white', exit: false },
    { x: left + 5.80, z: front + 2.17, heading: RIGHT_ANGLE, width: 1.78, height: 2.31, kind: 'white', exit: false },
  );
  wall(-8.6, 1.5, -7.65, 1.5, 'charcoal');
  wall(-1.75, 1.5, -0.8, 1.5, 'charcoal');
  wall(-8.6, 1.5, -8.6, back, 'charcoal');
  wall(-0.8, 4.8, -0.8, back);
  wall(4, 3.2, 4, back);
  wall(4, 3.2, 6.45, 3.2);
  wall(8.32, 3.2, right, 3.2);
  doors.push({ x: 7.385, z: 3.2, heading: Math.PI, width: 1.87, height: 2.26, kind: 'white', exit: false });

  const props = [];
  function prop(kind, x, z, w, d, h, rot = 0, details = {}) {
    const sideways = Math.abs(Math.sin(rot)) > 0.5;
    props.push({ kind, x, z, w: sideways ? d : w, d: sideways ? w : d, h, rot, ...details });
  }
  prop('library-desk', -7.6, -8.35, 4.8, 1.26, 1.26);
  prop('library-cabinets', -7.6, -6.10, 4.55, 0.57, 0.91);
  prop('library-stack', -7.9, front + 0.31, 3.05, 0.43, 1.04, Math.PI);
  for (const x of [-3.06, 0.28, 3.62, 6.96, 10.30, 13.34]) {
    prop('library-stack', x, front + 0.31, 2.66, 0.43, 1.12, Math.PI);
  }
  for (const z of [-12.2, -8.95, -5.70, -1.92]) {
    prop('library-stack', right - 0.34, z, 2.75, 0.46, 1.12, -RIGHT_ANGLE);
  }
  for (const [index, x] of [0.95, 5.15, 9.35].entries()) {
    prop('library-nook', x, -10.1, 1.95, 1.52, 2.11, -RIGHT_ANGLE, { accent: index });
    prop('library-stack', x, -7.83, 1.97, 0.76, 1.14, -RIGHT_ANGLE, { double: true });
  }
  for (const [x, z] of [[-3.45, -4.15], [3.12, -4.05], [10.3, -4.0]]) {
    prop('library-tree', x, z, 0.31, 0.31, 1.88);
  }
  for (const x of [-6.82, -2.42, 1.58]) {
    prop('library-stack', x, -2.05, 2.62, 0.84, 1.68, RIGHT_ANGLE, { double: true });
  }
  for (const z of [-3.15, 2.40]) {
    prop('library-computers', left + 0.69, z, 3.35, 1.06, 1.22, RIGHT_ANGLE);
  }
  prop('library-stack', left + 0.37, 6.85, 3.05, 0.46, 1.25, RIGHT_ANGLE);
  prop('library-sofa', 9.60, -1.85, 2.26, 0.79, 1.14, Math.PI);
  prop('library-sofa', 11.30, 1.49, 2.26, 0.79, 1.14);
  prop('library-table', 10.3, -0.35, 0.77, 0.66, 0.59);
  prop('library-stack', right - 0.32, 1.25, 2.71, 0.45, 1.32, -RIGHT_ANGLE);
  prop('library-nook', 1.52, 6.03, 1.88, 1.28, 2.07, 0, { accent: 2 });
  prop('library-sofa', -5.54, 3.3, 2.42, 0.82, 0.91, Math.PI);
  prop('library-sofa', -5.54, 6.32, 2.42, 0.82, 0.91);
  prop('library-table', -5.54, 4.81, 0.86, 0.70, 0.57);
  prop('library-slat-screen', -5.34, 7.45, 3.16, 0.27, 2.54);
  prop('library-stack', -3.0, 9.55, 2.61, 0.49, 1.36);
  for (const x of [7.1, 11.55]) {
    prop('library-table', x, 6.97, 1.82, 0.90, 0.73);
    for (const z of [6.02, 7.92]) prop('chair', x, z, 0.48, 0.48, 0.84, z < 7 ? Math.PI : 0);
  }
  for (const [index, [x, z]] of [[-2.82, -11.1], [7.70, -12.55], [7.4, -1.3], [-7.17, 5.2], [1.58, 3.81]].entries()) {
    prop('library-ottoman', x, z, 0.60, 0.60, 0.45, 0, { accent: index % 3 });
  }
  return {
    id: building.id, kind: building.kind, venue: YOUTH_LIBRARY, profile: YOUTH_LIBRARY,
    noWeapons: false,
    frame: { origin, angle }, size: [width, depth], height: LIBRARY_WALL_HEIGHT, wallHeight: LIBRARY_WALL_HEIGHT,
    entry: [x + nx * entryInset, z + nz * entryInset, heading], rooms, walls, wallFinishes, doors, props,
    library: { left, right, front, back, run, rise, vestibule },
  };
}
