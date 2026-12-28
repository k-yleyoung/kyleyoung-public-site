// Walnut at Normal and Springhill. Positions are estimates from the paired
// street views and the line of narrow LiDAR returns, in local map metres.
const walnut = 199051757;
const normal = [-53.44, 1087.50, 'service loops'];
const service = [-41.64, 1087.47];
const springhill = [-53.36, 1178.52, 'service loops'];
const brick = [-52.68, 1207.47];
const garage = [-3.74, 1179.10];
const branch = [-27.04, 1179.26];
const fixture = (kind, [x, z]) => ({ type: 'walnut-fixture', kind, x, z });

export const WALNUT_SURVEY = [
  {
    road: walnut, from: [-47, 1080], to: [-47.3, 974.3],
    // 1062–63: the narrow walk continues past the blue garage.
    walks: [[1.07, [[-39.38, 1038.80], [-39.32, 1050.5], [-39.27, 1060.55]]]],
  },
  {
    road: walnut, from: [-46.7, 1172.2], to: [-47, 1080],
    // 1066 / 1070 / 1076: the west run is in the grass strip, well
    // behind the curb and on the street side of the mapped sidewalk.
    poles: [normal, [-53.40, 1114.00], [-53.45, 1141.58], [-53.42, 1165.5]],
    props: [
      fixture('normal', service),
      { type: 'hydrant', x: -40.30, z: 1091.53, heading: -Math.PI / 2, detail: 'flanged' },
    ],
    walks: [
      [1.23, [[-56.52, 1163.23], [-56.54, 1167.0]]],
      [1.08, [[-39.4, 1163.22], [-39.44, 1167.0]]],
    ],
  },
  {
    road: walnut, from: [-46.5, 1240], to: [-46.7, 1172.2],
    poles: [springhill, brick, [-52.63, 1229.47]],
    props: [fixture('springhill', springhill), fixture('parking', brick)],
  },
  {
    road: 18569551, from: [0, 1172.2], to: [-46.7, 1172.2],
    // 1074 / 1078: branch between the detached garage and the corner house.
    poles: [branch, garage],
    props: [fixture('marker', [-41.13, 1179.38]), fixture('fence', [-19.43, 1183.17])],
  },
];

const concrete = (widths, ...path) => ({ material: 'concrete', widths, path });
const aprons = new Map([
  // Garage, gravel approach and porch visible behind the tree in 1063.
  [845, {
    driveways: [
      concrete([3.9, 3.52, 3.22], [-43.68, 1055.75], [-41.72, 1055.81], [-38.86, 1055.88]),
      { material: 'gravel', streetEntrance: false, widths: [3.22, 3.02, 3.06, 3.01],
        path: [[-38.86, 1055.88], [-36.41, 1055.86], [-33.12, 1055.02], [-25.67, 1053.99]] },
    ],
    entryWalks: [concrete([.93, .95, 1.03], [-38.86, 1050.38], [-32.53, 1050.53], [-26.75, 1050.54])],
  }],
  [873, { entryWalks: [concrete([.74, .79], [-42.65, 1095.7], [-39.5, 1095.7])] }],
  // 1070–71: flare into the carport, retaining the existing concrete drive
  // and the gravel access behind the screened porch next door.
  [890, {
    driveways: [{ ...concrete([2.02, 3.23, 3.27], [-54.11, 1125.56], [-57.43, 1126.80],
      [-62.01, 1126.78]), streetEntrance: false }],
  }],
  [900, { entryWalks: [concrete([.91, .94, 1.04], [-50.64, 1139.45], [-56.18, 1139.34], [-59.18, 1139.23])] }],
  [936, {
    entryWalks: [
      concrete([1.13, 1.12, 1.13], [-38.68, 1190.93], [-37.10, 1190.94], [-35.53, 1190.94]),
      concrete([1.06, 1.06], [-31.17, 1177.41], [-31.06, 1182.38]),
    ],
  }],
  // 1086: gravel pad off the west curb underneath the brick home's canopy.
  [952, { driveways: [{ material: 'gravel', widths: [3.89, 3.39, 3.38, 3.49],
    path: [[-49.93, 1216.67], [-53.90, 1216.56], [-57.30, 1216.43], [-61.71, 1216.32]] }] }],
]);

// Use the same strips for mesh generation, surface lookups and curb cuts.
// Keep registered walks/drives intact and decline reused building IDs.
export function walnutApproaches(b) {
  const extra = aprons.get(b.id);
  if (!extra || !b.door) return b;
  const end = (extra.driveways ?? extra.entryWalks).at(-1).path.at(-1);
  if (Math.hypot(end[0] - b.door[0], end[1] - b.door[1]) > 13) return b;
  const fit = { ...b };
  if (extra.driveways && !b.driveways) fit.driveways = b.driveway ? [b.driveway, ...extra.driveways] : extra.driveways;
  if (extra.entryWalks && !b.entryWalks) fit.entryWalks = extra.entryWalks;
  return fit;
}

// The short spans across the junctions link the surveyed runs without
// building a second pole at either end. All details share the street batch.
export function buildWalnutFixture(buf, ground, { kind, x, z }, signs, box, MAT, lin) {
  const y = ground(x, z);
  const black = lin('#27292a'), zinc = lin('#959b99'), yellow = lin('#efb738');
  const wire = ([ax, az], [bx, bz], height, end = height, sag = .31) => {
    const ay = ground(ax, az) + height, by = ground(bx, bz) + end;
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
    const point = (t, d) => [ax + (bx - ax) * t, ay + (by - ay) * t - 4 * t * (1 - t) * sag - d, az + (bz - az) * t];
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n;
      buf.face([point(a, 0), point(b, 0), point(b, .029), point(a, .029)], black, MAT.PLAIN);
    }
  };
  const link = (a, b) => {
    wire(a, b, 7.25);
    for (const d of [-.94, .94]) wire([a[0] + d, a[1]], [b[0] + d, b[1]], 9.41);
  };
  const stay = (ax, az, colour) => {
    const base = ground(ax, az);
    const p = (t, u, v) => [ax + (x - ax) * t + u, base + (y + 7.25 - base) * t, az + (z - az) * t + v];
    for (const [a, b, r, tint] of [[0, 1, .01, black], [.023, .34, .034, colour]]) {
      buf.face([p(a, r, 0), p(b, r, 0), p(b, -r, 0), p(a, -r, 0)], tint, MAT.METAL);
      buf.face([p(a, 0, r), p(b, 0, r), p(b, 0, -r), p(a, 0, -r)], tint, MAT.METAL);
    }
  };
  if (kind === 'normal') {
    // 1065, 1068: slim, unbraced service mast with a dark guy guard.
    link([-52.984, 1075.661], normal);
    box(buf, x, y - .12, z, .19, 7.72, .19, 0, lin('#827160'), MAT.WOOD);
    box(buf, x, y + 7.18, z, .23, .11, .23, 0, zinc, MAT.METAL);
    wire(normal, service, 7.25);
    wire(service, [-32.07, 1091.94], 7.25, 3.11, .46);
    stay(-39.89, 1086.16, zinc);
  } else if (kind === 'springhill') {
    link([-53.42, 1165.5], springhill);
    wire(springhill, branch, 7.25, 7.25, .51);
    wire(springhill, branch, 8.42, 8.42, .35);
    // Black splice case suspended between the two loops in 1075.
    box(buf, x + .62, y + 6.97, z, .72, .19, .16, 0, black, MAT.METAL);
    for (const d of [.38, .86]) box(buf, x + d, y + 6.95, z, .028, .31, .17, 0, zinc, MAT.METAL);
    stay(-55.32, 1178.64, yellow);
  } else if (kind === 'parking') {
    box(buf, x, y + 1.41, z - .145, .33, .5, .03, 0, zinc, MAT.METAL);
    const p = (d, h) => [x - d, y + h, z - .17];
    const corners = [p(-.16, 1.42), p(.16, 1.42), p(.16, 1.9), p(-.16, 1.9)];
    signs.push({ lines: ['NO', 'PARKING', 'ANY TIME'], ink: '#a12d2a', painted: true,
      corners });
    buf.face(corners.map(([a, b, c]) => [a, b, c + .006]), lin('#f5f2eb'), MAT.PLAIN);
  } else if (kind === 'marker') {
    box(buf, x, y - .09, z, .045, 1.74, .045, 0, zinc, MAT.METAL);
    box(buf, x, y + .94, z, .15, .72, .035, 0, yellow, MAT.PLAIN);
    const p = (u, v) => [x + u, y + .94 + v, z - .019];
    for (const h of [.01, .19, .37, .55]) {
      buf.face([p(-.074, h), p(.074, h + .087), p(.074, h + .16), p(-.074, h + .073)], black, MAT.PLAIN);
    }
  } else if (kind === 'fence') {
    // 1074 / 1078: staggered cedar dog-ear boards and exposed rails.
    for (let i = 0; i < 6; i++) {
      const cx = x - 5.5 + i * 2.2;
      box(buf, cx, ground(cx, z) - .07, z, .11, 1.77, .11, 0, lin('#53382d'), MAT.WOOD);
    }
    for (const h of [.29, 1.31]) box(buf, x, y + h, z, 11, .1, .095, 0, lin('#75513c'), MAT.WOOD);
    const stains = ['#79513d', '#633e32', '#724335', '#674135'].map(lin);
    for (let i = 0; i < 64; i++) {
      const cx = x - 5.5 + (i + .5) * 11 / 64;
      const base = ground(cx, z), cz = z + (i % 2 ? .067 : -.067);
      const p = (u, h) => [cx + u, base + h, cz];
      buf.face([p(-.079, .04), p(-.079, 1.62), p(-.048, 1.66), p(.048, 1.66), p(.079, 1.62), p(.079, .04)],
        stains[(i * 7 + Math.floor(i / 5)) % stains.length], MAT.WOOD);
    }
  }
}
