// kerb-parking.js: downtown's surveyed kerb stalls lie outside every traffic lane, off the walks, clear of junctions,
// alleys and marked crossings, and leave the roads' own width (and so the traffic) as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { buildRoads, styleOf, pavementSections } from '../../public/golf/js/roads.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { washingtonCrosswalks } from '../../public/golf/js/washington-crossings.js';
import { KERBS, BAY_DEPTH, PARKING_LINE, outside, withKerbParking } from '../../public/golf/js/kerb-parking.js';
import { kerbParking } from '../../public/golf/js/parked-streets.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';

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
  const BLOCKS = [[1447, [139.9, 143, 148.5, 152.4]], [1600, [140.3, 143.1, 149, 152.8]], [1690, [141.1, 144.2, 151.2, 154.7]], [1790, [141.7, 145, 151.7, 155.3]]];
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
  for (const [z0, z1] of [[1549, 1644], [1644, 1741], [1741, 1839]]) assert.ok(parked('w', z0, z1).every((s) => s.x < 139.6), 'the west stalls lie behind the lanes');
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

test('the carriageway keeps its width and gives up its kerb only along the bays', () => {
  for (const r of course.roads.filter((q) => q.surfaceChanges?.some((c) => c.kerbSides))) {
    assert.ok(r.width <= 7.5 || r.id === 550181764);
    const open = pavementSections(r).filter((s) => s.kerbSides);
    assert.ok(open.length);
    for (const s of open) assert.ok(s.kerbSides.every((q) => q === 1 || q === -1));
  }
  const depths = [BAY_DEPTH.parallel, BAY_DEPTH.angle, BAY_DEPTH.parallel + KERBS.find((k) => k.lane).lane];
  assert.ok(course.parkingBays.every((b) => b.markings === 'none' && depths.some((d) => Math.abs(b.width - d) < .1)));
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
