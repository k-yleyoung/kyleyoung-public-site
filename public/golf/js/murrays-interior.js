export const MURRAYS_ID = 646269775;
const ENTRY_X = -17.69;
const WALL_HEIGHT = 2.76;

// The registered shell is almost axis-aligned in its local frame. Round the wall runs at the
// inside face, preserving the entrance projection, both front wings and the window-side bay.
const boundary = [
  [ENTRY_X, -5.26], [-14.61, -5.26], [-14.61, -7.87], [-7.40, -7.87],
  [-7.40, -2.32], [10.04, -2.32], [10.04, -7.88], [17.67, -7.88],
  [17.67, 6.27], [3.10, 6.27], [3.10, 7.91], [-7.63, 7.91],
  [-7.63, 6.37], [-15.14, 6.37], [-15.14, 3.11], [ENTRY_X, 3.11],
];

const rectangle = (x0, x1, z0, z1, name, finish) => ({
  x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, name, finish,
});

const TABLES = [
  // The service aisle runs along the open north edge of the window-side dining bay.
  [-13.34, -5.97], [-10.60, -5.97], [-13.34, -3.62], [-10.58, -3.62],
  [-12.78, 4.51, 'two'], [-10.19, 4.56],
  [-6.44, 4.52], [-3.66, 4.54], [-.84, 4.54], [1.85, 4.54],
  [-6.44, 6.78], [-3.66, 6.78], [-.84, 6.78], [1.85, 6.78],
  [5.43, 4.62], [8.17, 4.62], [11.96, 4.62], [14.78, 4.62],
  [12.68, -.14], [15.66, -.14], [12.68, -2.55], [15.66, -2.55],
  [12.68, -5.25], [15.66, -5.25],
];

const BUFFETS = [
  { kind: 'steam-table', fixture: 'salad island', x: -5.83, z: .10, w: 4.25, d: 1.51, h: 1.86, rot: 0 },
  { kind: 'steam-table', fixture: 'left hot table', x: -1.80, z: -.61, w: 2.75, d: 1.27, h: 1.83, rot: 0 },
  { kind: 'steam-table', fixture: 'carving station', x: .65, z: -.57, w: 2.15, d: 1.25, h: 2.60, rot: 0 },
  { kind: 'steam-table', fixture: 'right hot table', x: 3.31, z: -.62, w: 3.10, d: 1.29, h: 1.82, rot: 0 },
  { kind: 'pie-counter', fixture: 'dessert station', x: 7.65, z: -.13, w: 3.07, d: 1.32, h: 1.80, rot: 0 },
];

export function isMurrays(building, frame) {
  return building.id === MURRAYS_ID && building.venue === 'buffet restaurant'
    && frame.L > 34 && frame.L < 39 && frame.D > 15.5 && frame.D < 18.5
    && building.door?.length === 3 && building.door.every(Number.isFinite);
}

export function murraysLayout(building, frame) {
  const dx = building.door[0] - frame.cx;
  const dz = building.door[1] - frame.cz;
  const doorZ = -dx * Math.sin(frame.angle) + dz * Math.cos(frame.angle);
  const entryDoor = { x: ENTRY_X, z: doorZ, heading: Math.PI / 2, width: 1.46, height: 2.08, exit: true };
  const walls = boundary.slice(0, -1).map(([x, z], i) => [x, z, ...boundary[i + 1]]);
  const doorHalf = entryDoor.width / 2;
  walls.push([ENTRY_X, 3.11, ENTRY_X, doorZ + doorHalf], [ENTRY_X, doorZ - doorHalf, ENTRY_X, -5.26]);

  const rooms = [
    rectangle(ENTRY_X, -14.61, -5.26, 3.11, 'Washington Street entry', 'entry'),
    rectangle(-14.61, -7.40, -7.87, -1.79, 'front dining', 'carpet'),
    rectangle(-14.61, -7.40, -1.79, 2.83, 'check-in and buffet approach', 'tile'),
    rectangle(-14.61, -7.63, 2.83, 3.11, 'front dining threshold', 'carpet'),
    rectangle(-15.14, -7.63, 3.11, 6.37, 'front seating', 'carpet'),
    rectangle(-7.40, 10.04, -2.32, -1.34, 'visible kitchen pass', 'kitchen'),
    rectangle(-7.40, 10.04, -1.34, 2.83, 'buffet counters', 'tile'),
    rectangle(-7.63, 3.10, 2.83, 7.91, 'buffet dining', 'carpet'),
    rectangle(3.10, 10.04, 2.83, 6.27, 'buffet dining extension', 'carpet'),
    rectangle(10.04, 17.67, -7.88, 6.27, 'side dining', 'carpet'),
  ];
  const props = [
    { kind: 'sales-desk', fixture: 'host counter', x: -13.01, z: 1.67, w: 1.89, d: .65, h: 1.08, rot: 0 },
    { kind: 'counter', fixture: 'kitchen pass', x: 1.45, z: -1.92, w: 17.16, d: .66, h: .98, rot: 0 },
    ...BUFFETS,
    ...TABLES.map(([x, z, seats]) => ({ kind: 'dining-set', fixture: 'dining table', x, z,
      w: seats ? 1.20 : 1.64, d: 1.69, h: .94, rot: 0, ...(seats ? { seats } : {}) })),
  ];
  return {
    id: building.id, kind: 'commercial', venue: building.venue, profile: 'murrays-buffet',
    frame: { origin: [frame.cx, frame.cz], angle: frame.angle }, size: [35.6, 16.0],
    height: WALL_HEIGHT, wallHeight: WALL_HEIGHT, floor: 0, levelY: 0, houseForm: null, parking: null, noWeapons: false,
    entry: [entryDoor.x + .8, doorZ, entryDoor.heading], doors: [entryDoor], rooms, walls, props,
    murrays: {
      boundary,
      windowBays: [{ x0: -7.10, x1: 2.64, z: 7.91, count: 6 }],
      aisle: { x0: -14.61, x1: 10.04, z0: -1.34, z1: 2.83 },
      kitchen: { x0: -7.40, x1: 10.04, z: -1.37 },
    },
  };
}
