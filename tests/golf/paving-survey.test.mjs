import { reconcileTrackApproaches } from '../../public/golf/js/paving-survey.js';
// The traced lots, lanes, sidewalks, drives and walks: the row format, the builder, and what paving must never cover.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decodeInts, decodeLine, decodePaving, encodeInts, encodeLine, pavingSurvey, stripPolygon } from '../../public/golf/js/paving-survey.js';
import { PAVING_TREES } from '../../public/golf/js/paving-survey-data.js';
import { streetEdge, streetFirst } from '../../public/golf/js/drive-direction.js';
import { roadAhead } from '../../public/golf/js/paving-clear.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { firstTeeRoute } from '../../public/golf/js/first-tee-route.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { buildDrivewaySurface } from '../../public/golf/js/driveways.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { DRIVE_TRACKS } from '../../public/golf/js/drive-tracks.js';
import { dec21cRoute1Pass } from '../../public/golf/js/dec21c-route1-photo-homes.js';
import { LAWN, TO_SIDEWALK } from '../../public/golf/js/paving-lawn.js';
import { PHOTO_FRONTS } from '../../tools/golf/paving/photo-fronts.mjs';
import { GeoBuffer } from '../../public/golf/js/houses.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const load = () => loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
let town;
const world = () => town ??= load();
const area = p => Math.abs(p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0) / 2);
const inside = (x, z, row) => pointInPolygon(x, z, row.poly) && !(row.holes ?? []).some(h => pointInPolygon(x, z, h));
/** Points through a polygon, `step` apart and at least `margin` from its edges. */
function* within(row, step, margin = 0) {
  const xs = row.poly.map(p => p[0]), zs = row.poly.map(p => p[1]);
  const sides = [row.poly, ...(row.holes ?? [])].flatMap(ring => ring.map((p, i) => [...p, ...ring[(i + 1) % ring.length]]));
  const close = (x, z, [a, b, c, e]) => {
    if (x < Math.min(a, c) - margin || x > Math.max(a, c) + margin || z < Math.min(b, e) - margin || z > Math.max(b, e) + margin) return false;
    const u = c - a, v = e - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
    return Math.hypot(x - a - u * t, z - b - v * t) < margin;
  };
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    if (inside(x, z, row) && !(margin && sides.some(side => close(x, z, side)))) yield [x, z];
  }
}
const rowsOf = w => w.course.features.surveyedPavement.filter(row => row.source === 'paving-survey');

test('numbers and lines survive the compact text', () => {
  const ints = [0, 1, -1, 15, -16, 16, 31, -32, 1023, -5000, 57344];
  assert.deepEqual(decodeInts(encodeInts(ints)), ints);
  const line = [[-1200.4, 33.1], [-1198.2, 33.1], [5321.9, -2600.7]];
  assert.deepEqual(decodeLine(encodeLine(line)), line);
});

test('each kind of row decodes to paving with a finish', () => {
  const lot = decodePaving(`la0${encodeLine([[0, 0], [9, 0], [9, 9], [0, 9]])} ${encodeLine([[3, 3], [4, 3], [4, 4]])}`);
  assert.equal(lot.material, 'asphalt');
  assert.equal(lot.holes.length, 1);
  const drive = decodePaving(`Dc1${encodeLine([[0, 0], [0, 12]])} ${encodeInts([40, 30])} ${encodeInts([77])}`);
  assert.deepEqual([drive.id, drive.likely, drive.widths], [77, true, [4, 3]]);
  const lane = decodePaving(`ka2${encodeLine([[0, 0], [20, 0]])} ${encodeLine([[0, 4], [20, 4]])} -`);
  assert.deepEqual([lane.side, area(lane.poly)], [-1, 80]);
  assert.equal(area(stripPolygon([[0, 0], [10, 0]], [2, 2])), 20);
  const walk = [[0, 0], [10, 0]];
  assert.ok(Math.abs(area(decodePaving(`sc1${encodeLine(walk)} ${encodeInts([12])}`).poly) - 12) < 1e-9, 'a sidewalk as wide as measured');
  assert.ok(Math.abs(area(decodePaving(`sc1${encodeLine(walk)}`).poly) - 13.5) < 1e-9, 'or the usual width');
});

test('a forecourt 23 m wide and a lane 70 m long are drives; nothing much larger is', () => {
  const stations = (length, width) => pavementStations({ path: [[0, 0], [0, length / 2], [0, length]], widths: [width, width, width], material: 'gravel' }, 1.6).length;
  assert.ok(stations(40, 22.6) && stations(70, 5) && stations(12, 6));
  assert.equal(stations(40, 25), 0);
  assert.equal(stations(90, 5), 0);
});

test('every row of the table is a sound shape', () => {
  for (const row of pavingSurvey()) {
    assert.ok(/^#[0-9a-f]{6}$/.test(row.colour) && row.material, 'finish');
    if (row.poly) assert.ok(row.poly.length >= 3 && area(row.poly) > .5 && row.poly.flat().every(Number.isFinite), `ring near ${row.poly[0]}`);
    else assert.ok(row.path.length >= 2 && row.path.length <= 12 && row.path.length === row.widths.length && row.widths.every(w => w >= .7 && w <= 14), `strip at ${row.path[0]}`);
  }
});

test('traced paving never lies on a building, a road or a surveyed tree', async () => {
  const w = await world(), rows = rowsOf(w);
  assert.ok(rows.length > 2500, `${rows.length} rows`);
  let points = 0;
  const edge = streetEdge(w.course.roads); // the ground map has cells of a metre: a piece laid along a road's edge touches some of the road's
  const wall = [], road = [], tree = [];
  // Every piece as the town has it (paving-clear.js cuts the table back from what was built since the tracing), the
  // drives of houses included. A drive's mouth meets the road's edge, often at an angle: its corners may tuck under the
  // road there and nowhere else.
  const homes = w.course.buildings.flatMap(b => [b.driveway, b.entryWalk].filter(spec => spec?.source === 'paving-survey'));
  assert.ok(homes.length > 900, `${homes.length} drives and walks`);
  for (const row of [...rows, ...homes]) {
    const strip = row.poly ? row : { ...row, poly: stripPolygon(row.path, row.widths) };
    const mouth = row.widths ? [...row.path[0], Math.max(...row.widths) / 2 + .6] : [0, 0, -1];
    for (const [x, z] of within(strip, 1.5, .45)) {
      points++;
      if (w.buildingAt(x, z)) wall.push([x, z]);
      if (w.surfaceAt(x, z) === SURFACE.ROAD && edge([x, z]) < -.15 && Math.hypot(x - mouth[0], z - mouth[1]) > mouth[2]) road.push([x, z]);
    }
  }
  const boxes = rows.map(row => [Math.min(...row.poly.map(p => p[0])), Math.min(...row.poly.map(p => p[1])), Math.max(...row.poly.map(p => p[0])), Math.max(...row.poly.map(p => p[1]))]);
  for (let i = 0; i < w.trees.length; i += 5) {
    const x = w.trees[i], z = w.trees[i + 1];
    if (rows.some((row, k) => x > boxes[k][0] && x < boxes[k][2] && z > boxes[k][1] && z < boxes[k][3] && inside(x, z, row))) tree.push([x, z]);
  }
  assert.ok(points > 200000, `${points} points`);
  assert.deepEqual({ wall: wall.slice(0, 5), road: road.slice(0, 5), tree: tree.slice(0, 5) }, { wall: [], road: [], tree: [] }, `${wall.length} on walls, ${road.length} on roads, ${tree.length} trees`);
});

test('feet, tyres and lawns read every traced piece as paving', async () => {
  const w = await world();
  let checked = 0;
  for (const row of rowsOf(w)) for (const [x, z] of within(row, 3, .3)) {
    if (w.surfaceAt(x, z) !== SURFACE.ROUGH) continue;
    checked++;
    // (a street that widens at its signal lies over the pad beside it: side-paving.js)
    assert.ok([SURFACE.PATH, SURFACE.ROAD].includes(w.streetSurfaceAt(x, z)), `${x},${z}`);
  }
  assert.ok(checked > 50000, `${checked} points`);
});

test('a house keeps the drive it had, and none gains two', async () => {
  const w = await world(), laid = w.course.buildings.filter(b => b.driveway?.source === 'paving-survey');
  // Photo-matched homes bring their own drives, so the count is held against the houses that still have none.
  const byId = new Map(w.course.buildings.map(b => [b.id, b])), plain = b => !b.fit && !b.door && !b.frontage && !b.venue && !b.style?.source;
  const owed = pavingSurvey().filter(row => 'dD'.includes(row.kind) && row.id != null).filter(row => {
    const b = byId.get(row.id);
    return b?.kind === 'house' && (b.driveway?.source === 'paving-survey' || !b.driveway && !b.driveways?.length && (!row.likely || plain(b)));
  });
  assert.ok(laid.length > 400 && laid.length > owed.length * .9, `${laid.length} drives of ${owed.length}`);
  assert.ok(laid.every(b => b.kind === 'house' && !b.driveways?.length));
  const again = await load(); // a second world from the same files is not built on the first
  assert.equal(rowsOf(again).length, rowsOf(w).length);
});

test('no kerb stands across the mouth of a traced lot', async () => {
  const w = await world(), rows = rowsOf(w).filter(row => row.driveable), grid = new Map();
  for (const row of rows) for (const [x, z] of within(row, .5)) { const k = `${Math.floor(x)},${Math.floor(z)}`; if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(row); }
  const across = [];
  for (const items of planStreets(w, () => 'all').values()) for (const item of items) {
    if (item.type !== 'kerb' || !(item.half > 0)) continue;
    const [ax, az] = item.a, [bx, bz] = item.b, l = Math.hypot(bx - ax, bz - az);
    for (const side of item.sides ?? [-1, 1]) {
      const x = (ax + bx) / 2 - (bz - az) / l * (item.half + .4) * side, z = (az + bz) / 2 + (bx - ax) / l * (item.half + .4) * side;
      if ([...grid.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []].some(row => inside(x, z, row))) across.push([x, z]);
    }
  }
  assert.deepEqual(across.slice(0, 4), [], `${across.length} kerbs across lots`);
});

test('clearing inferred sidewalks keeps the First Tee Favor stop paved in the full city', async () => {
  const w = await world();
  const stop = [-22.6, 333];
  const lot = w.course.features.parking.find(poly => pointInPolygon(...stop, poly));
  assert.ok(lot);
  assert.equal(w.surfaceAt(...stop), SURFACE.PATH);
  assert.equal(w.streetSurfaceAt(...stop), SURFACE.PATH);
  // Inside the bounding box but across the diagonal edge of the lot.
  assert.ok(!pointInPolygon(-32.5, 338.5, lot));
  assert.equal(w.surfaceAt(-32.5, 338.5), SURFACE.ROUGH, 'the verge outside the lot stays grass');
  const route = firstTeeRoute(w);
  assert.equal(route?.loanerId, 'park:5');
  assert.deepEqual(route.parkStop, stop);
  assert.deepEqual(route.outbound.at(-1), stop);
  assert.deepEqual(route.inbound[0], stop);
  const broken = Object.create(w);
  broken.surfaceAt = (x, z) => x === stop[0] && z === stop[1] ? SURFACE.ROUGH : w.surfaceAt(x, z);
  assert.equal(firstTeeRoute(broken), null, 'an unpaved stop still fails the route check');
});

test('no street has a sidewalk only because the road map says so', async () => {
  const w = await world(), items = planStreets(w, (x, z) => `${Math.floor(x / 64)},${Math.floor(z / 64)}`), slabs = [...items.values()].flat().filter(item => item.type === 'sidewalk');
  const tagged = w.course.roads.filter(road => road.bareSides), beside = [];
  assert.ok(tagged.length > 100, `${tagged.length} streets`);
  assert.ok(slabs.length > 1500, `the photo surveys keep theirs: ${slabs.length}`);
  let ground = 0, path = 0;
  for (const road of tagged) {
    assert.ok(road.bareSides.every(side => !road.sidewalkSurvey?.[side]), 'a surveyed walk stays');
    for (const side of road.bareSides) for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], l = Math.hypot(bx - ax, bz - az), off = (road.width / 2 + 1.05) * (side === 'left' ? -1 : 1);
      for (let t = 2; t < l - 2; t += 4) {
        const x = ax + (bx - ax) * t / l - (bz - az) / l * off, z = az + (bz - az) * t / l + (bx - ax) / l * off;
        ground++;
        if (w.streetSurfaceAt(x, z) === SURFACE.PATH && !w.course.features.surveyedPavement.some(row => (row.driveable || row.traction) && inside(x, z, row))) path++;
        beside.push([x, z]);
      }
    }
  }
  // Drives, front walks, surveyed walks and golf paths still cross the verge.
  assert.ok(path / ground < .12, `${path} of ${ground} points beside the kerb are still path`);
  const cells = new Set(beside.map(([x, z]) => `${Math.round(x / 2)},${Math.round(z / 2)}`)), left = slabs.filter(({ x, z }) => cells.has(`${Math.round(x / 2)},${Math.round(z / 2)}`));
  assert.ok(left.length < 40, `${left.length} slabs left beside the kerb, one at ${left[0]?.x},${left[0]?.z}`);
});

test('a traced front walk climbs a bank in level concrete steps', () => {
  for (const uphill of [1, -1]) {
    const world = { heightAt: (x, z) => uphill * z * .2 };
    const [a, b] = pavementStations({ path: [[0, 0], [0, .9]], widths: [1, 1], material: 'concrete' }, .65);
    const buf = new GeoBuffer();
    buildDrivewaySurface(buf, world, { a, b, type: 'entry-walk', material: 'concrete', steps: true });
    const treads = new Set();
    for (let i = 0; i < buf.pos.length / 3; i++) {
      const [x, y, z] = buf.pos.slice(i * 3, i * 3 + 3), up = buf.nrm[i * 3 + 1];
      assert.ok(Math.abs(x) <= .501 && z >= -.001 && z <= .901);
      assert.ok(up === 0 || up > .999, 'treads are level and face up, risers stand');
      if (up) { treads.add(y.toFixed(3)); assert.ok(y >= world.heightAt(x, z) && y - world.heightAt(x, z) < .2, 'no tread is buried or floats'); }
      else assert.ok(Math.abs(buf.nrm[i * 3]) > .99 || Math.sign(buf.nrm[i * 3 + 2]) === -uphill, 'risers face down the bank');
    }
    assert.equal(treads.size, 2);
  }
});

test('roof edges scanned as trees are gone, and every tree left keeps its survey id', async () => {
  const w = await world(), gone = new Set(decodeLine(PAVING_TREES).map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`));
  // Why the floor is 40 and no longer 60: this list only holds what no other step takes out. clearRoofReturns
  // (survey-alignment.js) took over 106 of its 171 trees, the ones enclosed by a wall. A new trace then listed 120, and
  // the tree survey (FALSE_RETURNS in veg-survey-check.js, 99c56c5f) has since taken out 60 of those itself, 59 as roof
  // edges and one as an object: looked up one by one. The list shrinks because the town got cleaner, not the check looser.
  assert.ok(gone.size > 40 && gone.size < 400, `${gone.size}`);
  for (let i = 0; i < w.trees.length; i += 5) assert.ok(!gone.has(`${w.trees[i].toFixed(1)},${w.trees[i + 1].toFixed(1)}`));
  assert.ok(!w.treeSourceIds || w.treeSourceIds.length === w.trees.length / 5);
});

test('traced drives run from the street to the house, short of the walls', async () => {
  const w = await world(), edge = streetEdge(w.course.roads);
  for (const b of w.course.buildings) {
    const drive = b.driveway;
    if (drive?.source !== 'paving-survey') continue;
    assert.equal(streetFirst(drive, edge), drive, String(b.id));
    // The last half metre may meet the garage door.
    const [[ax, az], [bx, bz]] = drive.path.slice(-2), l = Math.hypot(bx - ax, bz - az), t = 1 - Math.min(1, .5 / l);
    assert.ok(drive.path.length <= 12 && [...drive.path.slice(0, -1), [ax + (bx - ax) * t, az + (bz - az) * t]].every(([x, z]) => !w.buildingAt(x, z)), `${b.id} ends in a wall`);
  }
});

const ownDrives = w => w.course.buildings.flatMap(b => (b.driveways ?? (b.driveway ? [b.driveway] : []))
  .filter(d => d.path?.length > 1 && d.streetEntrance !== false).map(d => [b.id, d]));

test('no drive stops on the verge in front of its road', async () => {
  const w = await world(), short = [];
  let met = 0;
  for (const [id, drive] of ownDrives(w)) {
    const road = roadAhead(drive.path, w, 8.5);
    if (road?.r > .7) short.push(`${id} ${road.r.toFixed(1)} m`);
    else if (road) met++;
  }
  assert.deepEqual(short, []);
  // 2,373 since the photos and the aerial's own width were asked: 65 "drives" were lawn there and about 35 were front walks.
  assert.ok(met > 2300, `${met} drives meet a road`);
});

test('seven drives lie where the aerial and their photo show them', async () => {
  // [building, photo, a point on the real drive near the road, a point where the drive was drawn before]
  const w = await world(), rows = [[330059265, 4674, [976.4, 953.5], [986, 955.5]], [925428991, 4751, [-465.7, 1732], [-471.6, 1731]], [2312709459, 5209, [1461, 1334.3], [1443, 1337.2]],
    [1525218132, 4704, [-1001.4, 2070.5], [-1006.4, 2070.3]], [2255464113, 5667, [2673.7, 3513.8], [2680.6, 3507.5]], [82316443, 5439, [-137.2, -2461], [-136.4, -2452.8]], [1630349442, 5219, [-1365.7, 1870.5], [-1372, 1870.4]]];
  const beside = ([x, z], path) => Math.min(...path.slice(1).map(([c, d], i) => {
    const [a, b] = path[i], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
    return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
  }));
  for (const [id, photo, real, old] of rows) {
    const { path } = w.course.buildings.find(b => b.id === id).driveway;
    assert.ok(beside(real, path) < .8 && beside(old, path) > 3, `${id}, photo ${photo}`);
  }
});

test('no mailbox stands in a drive or in front of its mouth', async () => {
  const w = await world(), blocked = [];
  const mailboxes = [...planStreets(w, () => 'all').values()].flat().filter(i => i.type === 'mailbox');
  assert.ok(mailboxes.length > 500, `${mailboxes.length} mailboxes`);
  for (const [id, { path: [[x, z], [a, b]], widths, width }] of ownDrives(w)) {
    const l = Math.hypot(a - x, b - z), u = (a - x) / l, v = (b - z) / l, half = (widths?.[0] ?? width ?? 3) / 2;
    for (const m of mailboxes) {
      const along = (m.x - x) * u + (m.z - z) * v;
      if (along > -1.4 && along < 1.9 && Math.abs((m.x - x) * v - (m.z - z) * u) < half) blocked.push(`${id} ${m.x.toFixed(1)},${m.z.toFixed(1)}`);
    }
  }
  assert.deepEqual(blocked, []);
});

test('the fitted Jansen drive clears its transformer pole', () => {
  const fit = (id, x, z) => dec21cRoute1Pass.fit({ id, kind: 'house',
    poly: [[x, z], [x + 8, z], [x + 8, z + 8], [x, z + 8]] });
  const { path, widths } = fit(2027753620, -1504, 1460).driveway;
  assert.deepEqual(widths, [5, 5, 5]);
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], dx = path[i][0] - x, dz = path[i][1] - z;
    const t = Math.max(0, Math.min(1, ((-1514.1 - x) * dx + (1475.18 - z) * dz) / (dx * dx + dz * dz)));
    assert.ok(Math.hypot(x + dx * t + 1514.1, z + dz * t - 1475.18) >= 2.5 + .45);
  }
});

test('drives photographed as two wheel tracks have lawn between the tracks, and a slab at the street', async () => {
  const w = await world(), edge = streetEdge(w.course.roads), parts = [];
  for (const b of w.course.buildings) for (const [use, spec] of buildingPavements(b)) if (use === 'driveway') parts.push(spec);
  for (const { path, widths, driveable } of w.course.features.surveyedPavement) if (driveable && path) parts.push({ path, widths });
  for (const [photo, x, z, gap = .75] of DRIVE_TRACKS) {
    const at = `photo ${photo} at ${x},${z}`;
    const tracks = parts.filter(({ path: [[a, b]] }) => Math.abs(Math.hypot(a - x, b - z) - gap) < .35);
    assert.equal(tracks.length, 2, at);
    // Two metres on, in the middle and on either track; the drive leads away from the street.
    const ahead = tracks.map(({ path: [[a, b], [c, d]] }) => { const l = Math.hypot(c - a, d - b), t = Math.min(1, 2 / l); return [a + (c - a) * t, b + (d - b) * t]; });
    const middle = [0, 1].map(k => (ahead[0][k] + ahead[1][k]) / 2);
    for (const p of ahead) assert.equal(w.streetSurfaceAt(...p), SURFACE.PATH, `${at}: a track`);
    assert.equal(w.streetSurfaceAt(...middle), SURFACE.ROUGH, `${at}: the lawn between`);
    assert.ok(edge([x, z]) < edge(middle) + .2, `${at}: from the street`);
  }
});

test('front walks and drives read off the street photos are there to walk and drive on', async () => {
  const w = await world(), missing = [];
  for (const [use, photo, , width, [ax, az], [bx, bz]] of PHOTO_FRONTS) {
    // A third of the way in: past the sidewalk, before the walk turns to the door. A track of a drive counts as the drive.
    const l = Math.hypot(bx - ax, bz - az), x = ax + (bx - ax) / 3, z = az + (bz - az) / 3, nx = -(bz - az) / l, nz = (bx - ax) / l;
    if (![0, -.4, .4, -.75, .75].some(d => w.streetSurfaceAt(x + nx * d, z + nz * d) === SURFACE.PATH)) missing.push(`${use} ${photo} ${x.toFixed(1)},${z.toFixed(1)}`);
    assert.ok(width >= .9 && width <= 6 && l > 1 && l < 30, `${use} ${photo}`);
  }
  assert.ok(missing.length <= PHOTO_FRONTS.length * .03, missing.join('; ')); // a post or a trunk may leave no room
});

test('where a photo shows lawn under a front walk there is lawn, and walks that end at the sidewalk reach it', async () => {
  const w = await world(), byId = new Map(w.course.buildings.map(b => [b.id, b])), laid = [], open = [];
  // Some other paving may cross the point: a drive, a lot, or the walk's true line read off the photo.
  for (const [photo, id, x, z] of LAWN) { assert.ok(byId.has(id), `house ${id}`); if (w.streetSurfaceAt(x, z) === SURFACE.PATH) laid.push(`${photo} ${x},${z}`); }
  for (const [photo, id, x, z] of TO_SIDEWALK) { assert.ok(byId.has(id), `house ${id}`); if (w.streetSurfaceAt(x, z) !== SURFACE.PATH) open.push(`${photo} ${x},${z}`); }
  assert.ok(laid.length <= LAWN.length * .1, `${laid.length} still paved: ${laid.join('; ')}`);
  assert.ok(open.length <= TO_SIDEWALK.length * .1, `${open.length} without a walk: ${open.join('; ')}`);
});

test('a neighbouring photo cannot erase an approach without the matching tracks and both entries', () => {
  const approach = { overlapsDrive:106251454 };
  const cottage = { id:311626602, driveway:approach, entryWalk:{} };
  const pair = photo => ({ path:[[0,0],[0,10]], widths:[3,3], tracks:{ from:3, gap:.75, photo } });
  const neighbour = { id:106251454, driveway:pair(3176), entryWalk:{} };
  for (const other of [null, { ...neighbour, id:1 }, { ...neighbour, entryWalk:null }, { ...neighbour, driveway:pair(3186) }]) {
    const course = { buildings:[cottage, ...(other ? [other] : [])] };
    reconcileTrackApproaches(course, []);
    assert.equal(course.buildings[0].driveway, approach);
  }
  const course = { buildings:[cottage, neighbour] };
  reconcileTrackApproaches(course, []);
  assert.equal(course.buildings[0].overlappingApproach.original, approach);
  assert.equal(course.buildings[0].driveway, undefined);
  assert.equal(course.buildings[0].entryWalk, cottage.entryWalk);
  const walk = { source:'paving-survey', traction:'path', path:[[-42.5,1199.3], [-25.7,1200.6]] };
  const house = { id:950, driveway:pair(1102), entryWalk:{} };
  for (const b of [{ ...house, id:1 }, { ...house, entryWalk:null }, { ...house, driveway:pair(3186) }]) {
    const rows = [walk];
    reconcileTrackApproaches({ buildings:[b] }, rows);
    assert.deepEqual(rows, [walk]);
  }
  const drive = { ...walk, driveable:true }, separate = { ...walk, path:[[-42.5,1198], [-25.7,1200.6]] };
  const rows = [drive, walk, separate];
  reconcileTrackApproaches({ buildings:[house] }, rows);
  assert.deepEqual(rows, [drive, separate]);
});
