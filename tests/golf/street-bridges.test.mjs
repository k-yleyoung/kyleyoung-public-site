import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { STREET_BANKS, STREET_BRIDGES, bankStreets, withStreetBridges } from '../../public/golf/js/street-bridges.js';
import { culvertFills } from '../../public/golf/js/road-culverts.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const bridges = STREET_BRIDGES.map((row) => ({ row, bridge: world.course.drivableBridges.find((b) => b.road === row.road && b.deck === row.deck) }));

test('every missing bridge is in the town once, with its street on it', () => {
  for (const { row, bridge } of bridges) {
    assert.ok(bridge, row.street);
    assert.equal(world.course.drivableBridges.filter((b) => b.road === row.road).length, 1, row.street);
    const x = (bridge.a[0] + bridge.b[0]) / 2, z = (bridge.a[1] + bridge.b[1]) / 2;
    assert.ok(world.bridgeAt(x, z), row.street);
    assert.ok(world.course.roads.some((r) => r.id === row.road && r.width / 2 <= row.half), `${row.street}: the street fits between the rails`);
  }
});

test('a car meets no step or dip on the way over, and the creek or cutting stays below', () => {
  for (const { row, bridge: { a, b, approach } } of bridges) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / length, v = (b[1] - a[1]) / length;
    const y = (s) => world.heightAt(a[0] + u * s, a[1] + v * s);
    for (let s = -approach - 6; s < length + approach + 6; s += .5) assert.ok(Math.abs(y(s + .5) - y(s)) < .09, `${row.street} at ${s} m: ${((y(s + .5) - y(s)) * 200).toFixed(0)} %`);
    const under = Math.min(...Array.from({ length: 21 }, (_, i) => world.terrainHeightAt(a[0] + u * length * i / 20, a[1] + v * length * i / 20) - y(length * i / 20)));
    assert.ok(under < -1, `${row.street}: ${under.toFixed(1)} m`);
  }
});

test('the rails hold a car on the deck', () => {
  for (const { row, bridge: { a, b, half } } of bridges) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = world.heightAt(x, z);
    for (const side of [-1, 1]) assert.ok(world.bridgeGuardAt(x + nx * side * half, z + nz * side * half, .5, y), row.street);
    assert.ok(!world.bridgeGuardAt(x, z, 1, y), row.street);
  }
});

test('West Polk Street climbs to its bridge on banks as the scan has them, and trains pass below', () => {
  // Metres above the map's datum: along the street, and beside it at x 1000 (the scan's ground, north to south).
  for (const [x, z, y] of [[960, 1337.5, 53.8], [980, 1337.3, 54.5], [1000, 1337.1, 55.8], [1000, 1328, 54.7], [1000, 1321, 52.1], [1000, 1353, 52.9], [1262, 1334, 46.4], [1300, 1333, 46.1]])
    assert.ok(Math.abs(world.heightAt(x, z) - 189.97 - y) < .7, `${x},${z}: ${(world.heightAt(x, z) - 189.97).toFixed(1)} for ${y}`);
  for (let x = 930; x < 1330; x += 4) assert.ok(Math.abs(world.heightAt(x + 4, 1337) - world.heightAt(x, 1337)) < .4, `${x}: ${world.heightAt(x + 4, 1337) - world.heightAt(x, 1337)}`);
  // The track runs at x 1053: its bed is as the map has it, 7 m and more under the deck's underside.
  assert.ok(world.terrainHeightAt(1053, 1337) - 189.97 < 49);
  assert.ok(world.heightAt(1053, 1337) - .82 - world.terrainHeightAt(1053, 1337) > 7);
});

test('the banks leave the land beside them alone, and a map without these streets as it is', () => {
  const grid = { x0: 900, z0: 1200, cell: 2, w: 220, h: 140, offset: 0 }, heights = new Uint16Array(grid.w * grid.h).fill(6000);
  bankStreets({ height: { min: 190, scale: .01, outer: grid } }, heights);
  assert.ok(heights.some((v) => v !== 6000));
  for (let j = 0; j < 40; j++) assert.equal(heights[j * grid.w + 50], 6000, 'more than 28 m off');
  const far = new Uint16Array(100).fill(6000);
  bankStreets({ height: { min: 190, scale: .01, outer: { x0: -9000, z0: 0, cell: 2, w: 10, h: 10, offset: 0 } } }, far);
  assert.ok(far.every((v) => v === 6000));
  assert.ok(STREET_BANKS.every(({ line }) => line.length > 1));
  const elsewhere = { roads: [{ id: 1, pts: [[0, 0], [9, 0]], width: 7 }] };
  assert.equal(withStreetBridges(elsewhere), elsewhere);
  assert.equal(elsewhere.drivableBridges, undefined);
});

test('streets in town go straight on over a creek in a pipe', () => {
  for (const [id, x, z] of [[18569392, -658, 27], [18568502, 45, 379], [1331559238, -813, -664]]) {
    const road = world.course.roads.find((r) => r.id === id && r.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 90)), line = [];
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], l = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < l; s += 2) line.push([ax + (bx - ax) * s / l, az + (bz - az) * s / l]);
    }
    const fills = culvertFills(line.map(([a, b]) => world.heightAt(a, b)), 2);
    assert.ok(Math.max(...fills) < .4, `${road.name ?? id}: ${Math.max(...fills)}`);
  }
});
