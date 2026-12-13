// Skate-O-Rama, 813 Webster, Chillicothe — interior layout (local frame, metres, +Z = south entrance).
export const ROLLER_ID = 235620253;

const W = 7.25, N = -16.3, S = 16.3;
const barrierZ = 9.5, gapHalf = 1.6;          // half-wall between rental strip and rink
const wallHeight = 4.2, ridge = 5.45;
const bays = [-16.3, -10.86, -5.43, 0, 5.43, 10.86, 16.3]; // truss / pilaster lines
const rink = { x0: -6.4, x1: 6.4, z0: -15.6, z1: barrierZ - .6 };

const prop = (kind, x, z, w, d, h, fixture, rot = 0) => ({ kind, x, z, w, d, h, fixture, rot });

export function isRoller(building) {
  return building?.id === ROLLER_ID && building.venue === 'roller rink';
}

export function rollerLayout(building, frame = {}) {
  const origin = frame.origin ?? (Number.isFinite(frame.cx) ? [frame.cx, frame.cz] : [84.75, 1603.74]);
  const doorX = Array.isArray(building?.door) ? +(building.door[0] - origin[0]).toFixed(2) : .05;
  const entry = { x: doorX, z: S, width: 1.84, height: 2.30, heading: 0, exit: true };
  const counter = prop('counter', -4.35, 12.7, .78, 3.9, 1.08, 'skate rental counter, black top, pairs ready on top');
  const props = [
    counter,
    prop('skate-cubbies', -6.88, 12.7, .62, 5.2, 2.05, 'sized rental skate cubbies, tan, white and black pairs'),
    prop('rental-skates', -4.35, 12.7, .40, 3.2, .22, 'rental pairs set out on counter'),
    prop('bench', 3.6, 10.45, 3.2, .62, .74, 'black lace-up bench along barrier'),
    prop('bench', 5.05, 13.4, .62, 2.4, .46, 'low black lace-up bench'),
    prop('lockers', 6.92, 13.8, .46, 3.0, 1.82, 'blue coin lockers'),
    prop('trash-can', 2.25, 10.25, .56, .56, .86, 'black lined trash can'),
    prop('trash-can', -2.55, 15.65, .56, .56, .86, 'black lined trash can'),
    prop('floor-fan', 6.85, -3.2, .62, .5, 1.45, 'pedestal floor fan against east wall'),
    prop('floor-fan', -6.85, -11.0, .62, .5, 1.45, 'pedestal floor fan against west wall'),
  ];
  const walls = [
    [-W, N, W, N], [-W, N, -W, S], [W, N, W, S],
    [-W, S, entry.x - entry.width / 2, S], [entry.x + entry.width / 2, S, W, S],
    [-W, barrierZ, -gapHalf, barrierZ], [gapHalf, barrierZ, W, barrierZ],
  ];
  return {
    id: building?.id ?? ROLLER_ID, kind: 'commercial', venue: 'roller rink', venueKey: 'roller', profile: 'roller',
    frame: { origin, angle: 0 }, size: [2 * W, S - N],
    floor: 0, levelY: 0, height: ridge, wallHeight, parking: null, houseForm: null, noWeapons: false,
    entry: [entry.x, S - 1.1, 0], exit: [entry.x, S - .6, 0], doors: [entry], walls, props,
    rink: { ...rink },
    rooms: [
      { x: 0, z: (barrierZ + S) / 2, w: 2 * W, d: S - barrierZ, name: 'skate rental and lace-up strip' },
      { x: 0, z: (N + barrierZ) / 2, w: 2 * W, d: barrierZ - N, name: 'maple-white rink floor' },
    ],
    roller: { W, N, S, barrierZ, gapHalf, wallHeight, ridge, bays, counter: { x: counter.x, z: counter.z, serveX: counter.x + 1.05 } },
  };
}
