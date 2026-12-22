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
import { KERBS, BAY_DEPTH, PARKING_LINE, DOWNTOWN_LANE, outside, withKerbParking } from '../../public/golf/js/kerb-parking.js';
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

test('North Washington runs two lanes each way between Calhoun and Clay, with a parking lane outside them', () => {
  const block = course.roads.filter((r) => r.markings === 'downtown-parking');
  assert.ok(block.length >= 1);
  for (const r of block) {
    assert.equal(r.width, 18.6);
    assert.equal(styleOf(r), 11);
    const lanes = allLanes.filter((l) => l.segment === course.roads.indexOf(r));
    assert.equal(lanes.length, 4);
    for (const l of lanes) {
      const [x, z] = l.pts[l.pts.length >> 1];
      let off = Infinity;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], dx = r.pts[i + 1][0] - ax, dz = r.pts[i + 1][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        off = Math.min(off, Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
      assert.ok(Math.abs(off - DOWNTOWN_LANE * (l.index + .5)) < .05, `lane ${l.index} ${off.toFixed(2)} m out`);
      assert.ok(off + DOWNTOWN_LANE / 2 <= PARKING_LINE + .05);
    }
  }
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
    assert.ok(r.width <= 7.5 || r.markings === 'downtown-parking');
    const open = pavementSections(r).filter((s) => s.kerbSides);
    assert.ok(open.length);
    for (const s of open) assert.ok(s.kerbSides.every((q) => q === 1 || q === -1));
  }
  assert.ok(course.parkingBays.every((b) => b.markings === 'none' && Math.abs(b.width - BAY_DEPTH.parallel) < .1 || Math.abs(b.width - BAY_DEPTH.angle) < .1));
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
