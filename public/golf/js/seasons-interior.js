// Joyful Seasons, 443 Locust Street. Ground-floor public event room only:
// a ~5.5 m x 20.3 m brick shop running east from the Locust storefront.
// Local frame: origin [267.75, 1897.2], angle 0, +X east (into the room), +Z south.
export const SEASONS_ID = 104326408;
export const SEASONS_ORIGIN = [267.75, 1897.2];

const QUARTER_TURN = Math.PI / 2;
const DEPTH = 20.3, WIDTH = 5.5, HEIGHT = 3.62;

const prop = (kind, x, z, w, d, h, detail) => ({ kind, x, z, w, d, h, rot: 0, detail });

export function seasonsLayout(building, frame) {
  const west = -DEPTH / 2, east = DEPTH / 2, north = -WIDTH / 2, south = WIDTH / 2;
  const door = building?.door ?? [256.84, 1896.5, QUARTER_TURN];
  const doorZ = door[1] - SEASONS_ORIGIN[1]; // -0.70
  const doorW = 1.06, doorH = 2.24;
  const walls = [], wallFinishes = [], doors = [];
  const wall = (x0, z0, x1, z1, f = 'hall') => { walls.push([x0, z0, x1, z1]); wallFinishes.push(f); };
  // Storefront: north display window, entry gap, south display window.
  const winN = [north + 0.32, doorZ - doorW / 2 - 0.22], winS = [doorZ + doorW / 2 + 0.22, south - 0.32];
  wall(west, north, west, winN[0]);
  wall(west, winN[0], west, winN[1], 'window');
  wall(west, winN[1], west, doorZ - doorW / 2);
  doors.push({ x: west, z: doorZ, width: doorW, height: doorH, style: 'entry', heading: QUARTER_TURN, exit: true });
  wall(west, doorZ + doorW / 2, west, winS[0]);
  wall(west, winS[0], west, winS[1], 'window');
  wall(west, winS[1], west, south);
  wall(west, north, east, north);
  wall(west, south, east, south);
  wall(east, north, east, south);

  // Three linen rounds on the north half leave a 2 m aisle from door to the lit nook.
  const tableZ = 0.62, tableR = 0.76, chairR = 1.12;
  const tables = [-5.6, -1.2, 3.2];
  const props = [
    ...tables.map(x => prop('linen table', x, tableZ, tableR * 2, tableR * 2, 0.76, 'candle centrepiece')),
    ...tables.flatMap(x => Array.from({ length: 6 }, (_, i) => {
      const a = (i + 0.5) / 6 * Math.PI * 2;
      return { ...prop('ring chair', x + Math.cos(a) * chairR, tableZ + Math.sin(a) * chairR, 0.44, 0.44, 0.9), rot: -a };
    })).filter(c => c.z < tableZ + 1.25),
    prop('bench', east - 0.62, -0.2, 0.52, 1.5, 0.48, 'lit photo nook'),
    prop('console', 0.9, south - 0.24, 1.5, 0.4, 0.8, 'mirror and lamp pair'),
    prop('console', -6.9, north + 0.22, 1.3, 0.36, 0.8, 'lamp pair'),
    prop('gift table', west + 1.0, south - 0.62, 0.9, 0.7, 0.78, 'display window'),
  ];

  return {
    walls, wallFinishes, doors, props,
    rooms: [{ name: 'event room', x: 0, z: 0, w: DEPTH, d: WIDTH, height: HEIGHT, finish: 'hall' }],
    id: building?.id ?? SEASONS_ID, kind: 'commercial', venue: 'event hall', venueKey: 'seasons', profile: 'seasons',
    noWeapons: false, floor: 0, houseForm: null, size: [DEPTH, WIDTH], height: HEIGHT, wallHeight: HEIGHT, levelY: 0,
    entry: [west + 0.85, doorZ, QUARTER_TURN],
    frame: { origin: [...SEASONS_ORIGIN], angle: 0, source: frame ?? null }, parking: null,
    seasons: { west, east, north, south, doorZ, doorW, doorH, winN, winS, tableZ, tables, tableR, height: HEIGHT,
      nook: [east, -0.2], clockX: -1.2, mirrorX: 0.9 },
  };
}
