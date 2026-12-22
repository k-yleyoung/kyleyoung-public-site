// kerb-parking.js: downtown's surveyed kerb stalls lie outside every traffic lane, off the walks, clear of junctions,
// alleys and marked crossings, and leave the roads' own width as the survey gives it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { buildRoads, styleOf, pavementSections } from '../../public/golf/js/roads.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { washingtonCrosswalks } from '../../public/golf/js/washington-crossings.js';
import { KERBS, BAY_DEPTH, PAINTED_STALLS, PARKING_LINE, inside, outside, withKerbParking } from '../../public/golf/js/kerb-parking.js';
import { WIDTH_SURVEY } from '../../public/golf/js/street-widths.js';
import { kerbParking } from '../../public/golf/js/parked-streets.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const course = world.course;
const stalls = course.kerbStalls;
const allLanes = buildLanes(course.roads, course.junctions, course.bounds);
const area = (p) => Math.abs(p.reduce((a, [x, z], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0)) / 2;

test('every surveyed kerb has numbered stalls, and most of the downtown blocks have some', () => {
  assert.equal(new Set(KERBS.map((k) => k.id)).size, KERBS.length);
  for (const k of KERBS) {
    const own = stalls.filter((s) => s.kerb === k.id);
    assert.ok(own.length >= 5, `${k.street} ${k.side}: ${own.length} stalls`);
    assert.ok(own.length < 100, 'the save ids give each kerb 100');
    assert.deepEqual(own.map((s) => s.n), own.map((_, i) => i));
  }
  assert.ok(stalls.length >= 300 && stalls.length < 380, `${stalls.length} stalls`);
});

test('North Washington has two lanes each way between Polk and Clay, where the 2023 orthophoto and the photos show them', () => {
  // The world x of each lane's middle, west to east, block by block; the parked cars stand outside them.
  const BLOCKS = [[1447, [139.9, 143, 148.5, 152.4]], [1600, [140.6, 143.3, 149, 152.8]], [1690, [141.1, 144.2, 151.2, 154.7]], [1790, [141.7, 145, 151.7, 155.3]]];
  for (const [z, expected] of BLOCKS) {
    const found = [];
    for (const l of allLanes.filter((q) => q.roadId === 550181764)) for (let i = 0; i + 1 < l.pts.length; i++) {
      const [ax, az] = l.pts[i], [bx, bz] = l.pts[i + 1];
      if ((az - z) * (bz - z) <= 0 && az !== bz) found.push([ax + (bx - ax) * (z - az) / (bz - az), Math.sign(bz - az)]);
    }
    found.sort((p, q) => p[0] - q[0]);
    assert.deepEqual(found.map(([, way]) => way), [1, 1, -1, -1], `southbound on the west side at z ${z}`);
    found.forEach(([x], i) => assert.ok(Math.abs(x - expected[i]) < .35, `lane ${i} at z ${z}: x ${x.toFixed(2)}`));
  }
  const parked = (side, z0, z1) => stalls.filter((s) => s.street === 'Washington' && s.side === side && s.z > z0 && s.z < z1);
  for (const [z0, z1] of [[1549, 1644], [1644, 1741], [1741, 1839]]) assert.ok(parked('w', z0, z1).every((s) => s.x < 139.75), 'the west stalls lie behind the lanes');
  assert.ok(parked('e', 1549, 1644).every((s) => Math.abs(s.x - 148.2 - PARKING_LINE) < .7));
  assert.ok(parked('e', 1644, 1741).every((s) => s.x > 159.5), 'the right-turn lane by the courthouse stays free');
  assert.equal(parked('e', 1741, 1839).length, 0, 'nobody parks on the east side south of Jackson');
});

test('no stall reaches into a traffic lane, a building, an alley mouth or a marked crossing', () => {
  const lanes = allLanes.filter((l) => l.pts.some(([x, z]) => x > 0 && x < 520 && z > 1480 && z < 1930));
  const distance = (x, z) => {
    let best = Infinity;
    for (const l of lanes) {
      if (l.kind === 'service') continue;
      for (let i = 0; i + 1 < l.pts.length; i++) {
        const [ax, az] = l.pts[i], dx = l.pts[i + 1][0] - ax, dz = l.pts[i + 1][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
    }
    return best;
  };
  for (const s of stalls.filter((q) => q.style !== 'square')) {
    for (const d of [.1, s.depth / 2, s.depth - .5]) {
      const x = s.x + s.nx * d, z = s.z + s.nz * d;
      assert.ok(distance(x, z) >= 1.6, `${s.street} ${s.side} ${s.n} in a lane`);
      assert.notEqual(world.streetSurfaceAt(x, z), SURFACE.BUILDING);
      assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROAD, `${s.street} ${s.side} ${s.n} is paved`);
      for (const w of washingtonCrosswalks(course)) assert.ok(x < w.west - 2 || x > w.east + 2 || Math.abs(z - w.z) > w.halfWidth + 3, 'clear of the crosswalk');
    }
  }
});

test('the cars in them stand inside the bay, and no kerb is fuller than the photos', () => {
  const cars = kerbParking(world, worldEnv(world));
  for (const v of cars) {
    const id = Number(v.id.slice(5)) - 600000, s = stalls.find((q) => q.kerb === Math.floor(id / 100) && q.n === id % 100);
    if (s.style === 'square') continue;
    const { length, width } = VEHICLES[v.kind], turn = Math.atan2(s.nx, -s.nz) - v.heading;
    const half = Math.abs(Math.cos(turn)) * length / 2 + Math.abs(Math.sin(turn)) * width / 2;
    const across = (v.x - s.x) * s.nx + (v.z - s.z) * s.nz;
    assert.ok(across - half > -.05, `${v.id} ${v.kind} sticks ${(half - across).toFixed(2)} m into the lane`);
    assert.ok(across + half < s.depth + 1.1, `${v.id} ${v.kind} is over the walk`); // a pickup's bumper overhangs the kerb
  }
  for (const k of KERBS) {
    const own = stalls.filter((s) => s.kerb === k.id).length, taken = cars.filter((v) => Math.floor((Number(v.id.slice(5)) - 600000) / 100) === k.id).length;
    assert.ok(taken <= Math.ceil(own * k.share) + 1, `${k.street} ${k.side}: ${taken} of ${own}`);
  }
});

test('the carriageway keeps its surveyed width and gives up its kerb only along the bays', () => {
  // Turning bays and shoulders (side-paving.js) open a kerb as well: street-lanes.test.mjs has those.
  for (const r of course.roads.filter((q) => KERBS.some((k) => k.road === q.id) && q.surfaceChanges?.some((c) => c.kerbSides))) {
    assert.ok(r.width <= 7.5 || r.id === 550181764 || WIDTH_SURVEY.some(([, id, width]) => id === r.id && width === r.width), `${r.name} ${r.width}`);
    const open = pavementSections(r).filter((s) => s.kerbSides);
    assert.ok(open.length);
    for (const s of open) assert.ok(s.kerbSides.every((q) => q === 1 || q === -1));
  }
  const depths = [BAY_DEPTH.parallel, BAY_DEPTH.angle, ...KERBS.filter((k) => k.lane).flatMap((k) => [k.lane, BAY_DEPTH[k.style] + k.lane])];
  assert.ok(course.parkingBays.every((b) => b.markings === 'none' && depths.some((d) => Math.abs(b.width - d) < .1)));
});

test('cars park inside the width of a street with a parking lane, and traffic keeps to what they leave', () => {
  const lanes = KERBS.filter((k) => k.style === 'lane' && k.street !== 'Washington');
  assert.ok(lanes.length >= 12);
  for (const k of lanes) for (const r of course.roads.filter((q) => q.id === k.road && q.travelWidth && q.pts.some(([x, z]) => Math.hypot(x - (k.from[0] + k.to[0]) / 2, z - (k.from[1] + k.to[1]) / 2) < 45))) {
    assert.ok(r.width >= 9.5 && Math.abs(r.width - r.travelWidth - 4.8) < .01, `${r.name} ${r.width} ${r.travelWidth}`);
    for (const s of stalls.filter((q) => q.kerb === k.id)) {
      const [x, z] = [s.x + s.nx * (s.depth - .2), s.z + s.nz * (s.depth - .2)];
      assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROAD, `${k.street} ${k.side} ${s.n}`);
    }
  }
});

test('no signal mast, lamp, pole or hydrant stands in a downtown street or parking bay', () => {
  const streets = [...course.roads.filter((r) => !['service', 'track', 'footway', 'path', 'steps', 'cycleway'].includes(r.kind)), ...course.parkingBays];
  const inside = (x, z) => streets.find(({ pts, width }) => pts.some((b, i) => {
    if (!i) return false;
    const a = pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1);
    return t > 0 && t < 1 && Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < width / 2 - .1;
  }));
  const downtown = ({ x, z }) => x > 0 && x < 450 && z > 1530 && z < 1860;
  const posts = [...planStreets(world, () => 'all').values()].flat().filter((it) => ['signal', 'light', 'pole', 'hydrant', 'stop', 'stop-fixture', 'road-sign', 'mailbox'].includes(it.type) && downtown(it));
  assert.ok(posts.length > 40, `${posts.length} posts`);
  assert.deepEqual(posts.filter((p) => inside(p.x, p.z)).map((p) => `${p.type} ${p.x.toFixed(1)},${p.z.toFixed(1)} in ${inside(p.x, p.z).name ?? 'a bay'}`), []);
});

test('paving is cut round a bay without losing or doubling any of it, and other towns are left alone', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]], bay = [[4, -1], [12, -1], [12, 5], [4, 5]];
  const left = outside(square, bay);
  assert.ok(Math.abs(left.reduce((a, p) => a + area(p), 0) - 70) < 1e-6);
  const bare = { roads: [{ id: 1, width: 7, pts: [[0, 0], [50, 0]] }], junctions: [] };
  assert.equal(withKerbParking(bare), bare);
  assert.equal(bare.kerbStalls, undefined);
});

test('stall lines lie just above the paving they are painted on', () => {
  const lines = course.surveyedStreetProps.filter((it) => it.type === 'parking-paint' && it.kerb);
  assert.ok(lines.length >= 300, `${lines.length} lines`);
  // Those on a street or bay are part of the road mesh: it is drawn nearer to the camera than it lies, and would hide
  // a line of any other mesh from a few metres off.
  const onRoad = course.surveyedStreetProps.filter((it) => it.type === 'parking-paint' && it.road), found = new Set(), { group, dispose } = buildRoads(world, {});
  for (const { geometry: { attributes: { position: p, aStyle, aRoad } } } of group.children) for (let i = 0; i < p.count; i++) if (aStyle.getX(i) === 13) {
    const x = p.getX(i), z = p.getZ(i), above = p.getY(i) - world.heightAt(x, z);
    assert.ok(above > .07 && above < .15, `${above.toFixed(3)} at ${x.toFixed(1)},${z.toFixed(1)}`);
    assert.ok(Math.abs(aRoad.getX(i)) < aStyle.getY(i) + .35, 'on the ribbon whose pavement it repeats');
    for (const line of onRoad) if (Math.hypot(line.a[0] - x, line.a[1] - z) < (line.width ?? .134) / 2 + .245) found.add(line);
  }
  dispose();
  assert.ok(onRoad.length >= 305 && onRoad.some((line) => line.width), `${onRoad.length} lines on roads`);
  assert.equal(found.size, onRoad.length, 'every line on a street or bay is painted, and the crossing on Ryan');
  for (const line of lines) {
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, [line]);
    if (line.road) { assert.equal(buf.triangles, 0, 'and only once'); continue; }
    assert.ok(buf.triangles);
    for (let i = 0; i < buf.pos.length; i += 3) {
      const above = buf.pos[i + 1] - world.heightAt(buf.pos[i], buf.pos[i + 2]);
      assert.ok(above > .07 && above < .15, `${above.toFixed(3)} at ${line.x.toFixed(1)},${line.z.toFixed(1)}`);
    }
  }
});

test('cars reach the painted stalls on Webster straight off the street, and people pass along the shop fronts', () => {
  const lots = PAINTED_STALLS.filter((lot) => lot.open);
  assert.equal(lots.length, 2);
  for (const lot of lots) for (let x = lot.open[0] + 1; x < lot.open[1] - 1; x += 2) {
    const beside = (pts) => pts.slice(1).map((b, i) => [pts[i], b]).find(([a, b]) => (a[0] - x) * (b[0] - x) <= 0 && Math.abs(a[1] - lot.z) < 13);
    const road = course.roads.find((r) => r.id === 18570239 && beside(r.pts));
    const piece = pavementSections(road).find((s) => beside(s.pts)), [a, b] = beside(piece.pts), z = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
    const right = Math.sign(b[0] - a[0]) * Math.sign(lot.z - z); // an eastward line has the south on its right
    assert.ok(!(piece.kerbSides ?? [-1, 1]).includes(right), `a kerb before the stalls at ${x}`);
    const edge = z + Math.sign(lot.z - z) * (road.width / 2 + .1);
    assert.ok((course.features.surveyedPavement ?? []).some((row) => row.poly?.length >= 3 && inside(x, edge, row.poly)), `grass between street and stalls at ${x}`);
    const walk = beside(road.sidewalkSurvey[right < 0 ? 'left' : 'right'].pts), at = walk[0][1] + (walk[1][1] - walk[0][1]) * (x - walk[0][0]) / (walk[1][0] - walk[0][0]);
    assert.ok(Math.abs(at - z) > road.width / 2 + 5, `the walk lies in the stalls at ${x}`);
  }
  const lamps = [...planStreets(world, () => 'all').values()].flat().filter((it) => it.type === 'light' && it.x > 200 && it.x < 232 && it.z > 1636.6 && it.z < 1656);
  assert.deepEqual(lamps.map((p) => [p.x, p.z]), [], 'no lamp in a stall');
});
