import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { KINGDOM_ANCHOR, KINGDOM_FIXTURES, buildKingdomCornerDetail, fixtureCentre, planKingdomCorner } from '../../public/golf/js/kingdom-corner.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const sloped = { terrainHeightAt: (x, z) => 240 + x * .012 - z * .008 };
const capture = () => ({ faces: [], face(p) { this.faces.push(p); } });

function inside([x, z], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}
function segDist([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

test('plans fixtures only when the Kingdom and bank footprints are mapped', () => {
  const items = [];
  assert.equal(planKingdomCorner({ buildings: [] }, i => items.push(i)), 0);
  const n = planKingdomCorner({ buildings: [{ id: KINGDOM_ANCHOR.kingdom }, { id: KINGDOM_ANCHOR.bank }] }, i => items.push(i));
  assert.equal(n, KINGDOM_FIXTURES.length);
  assert.ok(items.every(i => i.type === 'kingdom-corner' && Number.isFinite(i.x) && Number.isFinite(i.z)));
  assert.equal(new Set(items.map(i => `${i.kind}:${i.x.toFixed(1)}:${i.z.toFixed(1)}`)).size, items.length, 'no duplicates');
});

test('every fixture builds finite, grounded geometry on a graded street', () => {
  for (const f of KINGDOM_FIXTURES) {
    const buf = capture();
    assert.ok(buildKingdomCornerDetail(buf, sloped, { ...f, ...fixtureCentre(f) }), f.kind);
    assert.ok(buf.faces.length > 0, f.kind);
    const verts = buf.faces.flat();
    assert.ok(verts.every(v => v.every(Number.isFinite)), `${f.kind} finite`);
    const gap = Math.min(...verts.map(([x, y, z]) => y - sloped.terrainHeightAt(x, z)));
    if (f.kind === 'crossing' || f.kind === 'accessible') {
      for (const [x, y, z] of verts) {
        const lift = y - sloped.terrainHeightAt(x, z);
        assert.ok(lift > .10 && lift < .125, `${f.kind} paint lift ${lift}`);
      }
    } else {
      assert.ok(gap <= .005, `${f.kind} touches ground (gap ${gap})`);
    }
  }
});

test('solid fixtures keep clear of mapped buildings and road pavement', async () => {
  const nearby = ([x, z]) => x > 155 && x < 305 && z > 1570 && z < 1700;
  const buildings = world.course.buildings.filter(b => b.poly.some(nearby));
  const roads = world.course.roads.filter(r => r.pts.some(nearby)).map(r => [r.name, r.kind, r.width, r.pts]);
  for (const f of KINGDOM_FIXTURES.filter(f => f.kind !== 'crossing' && f.kind !== 'accessible')) {
    const buf = capture();
    buildKingdomCornerDetail(buf, sloped, { ...f, ...fixtureCentre(f) });
    for (const [x, , z] of buf.faces.flat()) {
      for (const b of buildings) assert.ok(!inside([x, z], b.poly), `${f.kind} intrudes into building ${b.id}`);
      for (const [, , width, pts] of roads)
        for (let i = 1; i < pts.length; i++)
          assert.ok(segDist([x, z], pts[i - 1], pts[i]) > width / 2 + .2, `${f.kind} encroaches on the road at ${x},${z}`);
    }
  }
});

test('Kingdom Coffee keeps a 1.7 m clear walk from Webster to the centred door', async () => {
  const { KINGDOM_DOOR, patioCounters, squareObstacle } = await import('../../public/golf/js/webster-square.js');
  const { worldEnv } = await import('../../public/golf/js/avatar.js');
  const env = worldEnv(world);
  const patio = KINGDOM_FIXTURES.find(f => f.kind === 'patio');
  const [[, westEnd], [eastStart]] = patioCounters(patio);
  const [dx, dz] = KINGDOM_DOOR;
  assert.ok(eastStart - westEnd >= 1.7 && westEnd < dx - .85 && eastStart > dx + .85);
  for (let z = dz + .1; z <= 1637.5; z += .25) {
    assert.ok(!squareObstacle(dx, z), `square obstacle on entry walk at ${z}`);
    assert.ok(!env.blocked(dx, z, .26), `entry walk blocked at ${z}`);
  }
  // No geometry sits in the walk below head height.
  const buf = capture();
  buildKingdomCornerDetail(buf, sloped, { ...patio, ...fixtureCentre(patio) });
  for (const [x, y, z] of buf.faces.flat())
    if (Math.abs(x - dx) < .85 && z > dz && y - sloped.terrainHeightAt(x, z) < 2.1) assert.fail(`patio geometry in walk at ${x},${z}`);
});

test('crossings span the full carriageway of Locust and Webster', () => {
  const [locust, webster] = KINGDOM_FIXTURES.filter(f => f.kind === 'crossing');
  assert.ok(locust.a0 <= 244.6 - 3.4 && locust.a1 >= 244.6 + 3.4);
  assert.ok(webster.a0 <= 1646.1 - 3.1 && webster.a1 >= 1646.1 + 3.4);
});

test('the live block emits finite detail within the street mesh budget', () => {
  const mesh = new GeoBuffer();
  const count = planKingdomCorner(world.course, it => assert.ok(buildKingdomCornerDetail(mesh, world, it)));
  assert.equal(count, KINGDOM_FIXTURES.length);
  assert.ok(mesh.triangles > 0 && mesh.triangles < 5000, String(mesh.triangles));
  for (const key of ['pos', 'nrm', 'uv', 'col', 'mat']) assert.ok(mesh[key].every(Number.isFinite), key);
});

test('Webster bays allow entry and reversing, with a walkable arch and solid cafe rail', async () => {
  const { worldEnv } = await import('../../public/golf/js/avatar.js');
  const { WEBSTER_BAYS, squareObstacle } = await import('../../public/golf/js/webster-square.js');
  const { newVehicle, vehicleStep, doorPosition } = await import('../../public/golf/js/vehicle.js');
  const env = worldEnv(world);
  for (const p of [[229.5,1634.5],[233,1634.5],[209,1629.4],[236,1635.6],[212.6,1631.8]]) {
    assert.ok(env.blocked(...p,.26), String(p));
    assert.ok(squareObstacle(...p));
  }
  assert.ok(!env.blocked(214,1631.8,.34));
  assert.ok(!squareObstacle(214,1631.8));
  const cars=WEBSTER_BAYS.map(([x,z,heading,kind,colour],i)=>newVehicle(kind,[x,z],heading,{id:'park:'+(91000+i),colour}));
  for (const v of cars) {
    const [x,z] = doorPosition(v,'left');
    assert.equal(env.blocked(x,z,.5),false);
    const start = v.z;
    for (let j=0;j<12;j++) assert.deepEqual(vehicleStep(v, {throttle:-.7}, world, .1, {others:cars.filter(c=>v!==c)}).hits,[]);
    assert.ok(v.z > start+.5);
  }
});
