import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { blockedStreetIds, drivable, drivableStreets } from '../../public/golf/js/drivable-streets.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const CAR = 0.95; // m: half a car's width
const LANES = [0, -0.25, 0.25, -0.5, 0.5]; // tries across the road, as a share of its width

const EDGE = 4; // m: roads run on past the edge of the map
const inside = (x, z) => [[EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]].every(([dx, dz]) => env.inBounds(x + dx, z + dz));

/** Is there a gap for a car at every metre and a half of the road, somewhere across its width? */
function passes(road) {
  const { pts } = road, width = road.width ?? 5;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.01) continue;
    const nx = -(bz - az) / length, nz = (bx - ax) / length;
    for (let s = 0; s <= length; s += 1.5) {
      const x = ax + (bx - ax) * s / length, z = az + (bz - az) * s / length;
      if (!inside(x, z)) continue;
      const y = world.terrainHeightAt(x, z); // on the ground, so the rails of a bridge overhead do not count
      if (LANES.every((lane) => env.blocked(x + nx * lane * width, z + nz * lane * width, CAR, y))) return false;
    }
  }
  return true;
}

test('GPS never leads a car through a lane that buildings close', () => {
  const roads = world.course.roads.filter((road) => road.pts?.length > 1);
  const streets = drivableStreets(roads);
  assert.ok(streets.length > 1500 && streets.length < roads.length);
  const closed = streets.filter((road) => !passes(road)).map((road) => road.id ?? road.name);
  assert.deepEqual([...new Set(closed)], [], 'add these to BLOCKED in drivable-streets.js');
});

test('the closed list is only service lanes that are on the map, and foot paths were never streets', () => {
  const byId = new Map(world.course.roads.map((road) => [road.id, road]));
  const ids = blockedStreetIds();
  assert.ok(ids.length > 0);
  for (const id of ids) {
    assert.equal(byId.get(id)?.kind, 'service', String(id));
    assert.equal(drivable(byId.get(id)), false);
  }
  assert.equal(drivable({ kind: 'footway' }), false);
  assert.equal(drivable({ kind: 'residential', closed: true }), false);
  assert.equal(drivable({ kind: 'residential' }), true);
});
