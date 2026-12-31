import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { building, paintedWorld, rect } from './vehicle-helpers.mjs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { drawRail } from '../../public/golf/js/bridge-rails.js';
import { planSurveyedYards, surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import { FixtureView, fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { DestructionState } from '../../public/golf/js/destruct-state.js';
import { DestructionView } from '../../public/golf/js/destruct-view.js';
import { FireSystem } from '../../public/golf/js/fire-system.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { PHOTO_SOURCE, photoYards } from '../../public/golf/js/street-photo-fixtures.js';
import { PHOTO_FENCES } from '../../public/golf/js/street-photo-rows.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { newVehicle, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';

// Host, survey and directed endpoints. Several stretches share a host and photo.
const survey = [
  [328123465, 6427, -1712.5, 1385.75, -1717, 1386.2],
  [328123465, 6425, -1673, 1385.2, -1681.5, 1384.95],
  [328123465, 6427, -1723, 1396.9, -1712.5, 1396.4],
  [328123465, 6425, -1681.5, 1395.65, -1677, 1395.7],
  [225252113, 6466, 2568.5, 2930.1, 2556.5, 2930.1],
  [225252113, 6466, 2556.5, 2938.4, 2568.5, 2938.3],
  [225252113, 6504, 1769, 2953.2, 1782, 2953.2],
  [1603415499, 6530, -1114, 1863.3, -1105, 1863.1],
  [1603415499, 6531, -1101.5, 1855.1, -1111, 1855.3],
  [632, 6106, -312.1, 677, -312.1, 669.6],
  [453, 5974, 459.9, 182.6, 456.4, 174.2],
  [453, 5974, 448.6, 182.2, 449.9, 187.2],
];
const retired = [
  [[-310.1, 668.05], [-310.07, 671.05]],
  [[464.69, 178.69], [461.55, 184.01]],
  [[449, 188.35], [445.74, 186.06]],
];
const yards = photoYards();
const fences = [...yards.values()].flat().filter(f => f.kind === 'board-fence');
const beams = fences.filter(f => f.finish === 'beam');
const key = path => path.map(String).sort().join(':');
const damageId = p => `surveyed-yard:${p.x.toFixed(2)},${p.z.toFixed(2)}:${p.feature.panel}`;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
function plan(features) {
  const items = [];
  planSurveyedYards([{ fit: { features } }], p => items.push(p));
  return items;
}

test('only the 12 directed survey rows at five sites, each attached once, replace the three old rails', () => {
  const rows = PHOTO_FENCES.filter(r => r[2] === 'beam');
  assert.equal(rows.length, 12);
  assert.equal(beams.length, 12);
  assert.equal(new Set(rows.map(r => r[0])).size, 5);
  for (const [id, photo, x, z, u, v] of survey) {
    const path = [[x, z], [u, v]];
    assert.deepEqual(yards.get(id).filter(f => f.path && key(f.path) === key(path)),
      [{ kind: 'board-fence', path, height: .75, colour: '#979d9d', source: PHOTO_SOURCE, photo, finish: 'beam' }]);
    assert.equal(fences.filter(f => key(f.path) === key(path)).length, 1);
  }
  for (const path of retired) assert.ok(!fences.some(f => key(f.path) === key(path)));
  assert.deepEqual(PHOTO_FENCES.filter(r => [6106, 5974].includes(r[1])).map(r => r[2]), ['beam', 'beam', 'beam']);
});

// Check welded edges after conversion to the tile's Float32 coordinates.
function closedPlate(edges, triangle) {
  for (let i = 0; i < 3; i++) {
    const a = triangle[i], b = triangle[(i + 1) % 3];
    assert.notEqual(a, b);
    const edge = `${a}:${b}`;
    assert.ok(!edges.has(edge), `duplicate oriented edge ${edge}`);
    edges.add(edge);
  }
}

test('graded bays form one closed traffic-facing plate with a single grounded post at each station', () => {
  let triangles = 0, posts = 0;
  for (const f of beams) {
    const [[x, z], [u, v]] = f.path, length = Math.hypot(u - x, v - z);
    const dx = (u - x) / length, dz = (v - z) / length;
    const along = (a, b) => (a - x) * dx + (b - z) * dz;
    const across = (a, b) => (b - z) * dx - (a - x) * dz;
    const heightAt = (a, b) => 220 + .12 * along(a, b) - .55 * across(a, b);
    const items = plan([f]), n = Math.ceil(length / 2.45);
    assert.equal(items.length, n);
    const [solid] = surveyedYardSolids({ fit: { features: [f] } });
    assert.equal(solid.material, 'metal');
    assert.equal(solid.top, .75);
    for (const [i, [a, b]] of solid.poly.entries()) {
      near(along(a, b), i === 1 || i === 2 ? length : 0);
      near(across(a, b), i < 2 ? .105 : -.105);
    }
    const buf = new GeoBuffer();
    buildStreetItems(buf, { heightAt }, JSON.parse(JSON.stringify(items)));
    assert.ok([buf.pos, buf.nrm, buf.uv, buf.col].every(a => a.every(Number.isFinite)));
    assert.ok(buf.mat.every(m => m === MAT.METAL));
    const vertices = buf.mat.map((_, i) => {
      const xyz = buf.pos.slice(i * 3, i * 3 + 3), [a, y, b] = xyz;
      const s = along(a, b), w = across(a, b);
      assert.ok(s >= -1e-6 && s <= length + 1e-6 && Math.abs(w) <= .105001);
      return { s, w, y, ground: heightAt(a, b), key: xyz.map(Math.fround).join(',') };
    });
    const stations = [], edges = new Set();
    let front = 0;
    for (let i = 0; i < buf.idx.length; i += 3) {
      const t = buf.idx.slice(i, i + 3).map(j => vertices[j]);
      // A post has an outside face at +.105 and its front sinks 5 mm into the plate.
      if (t.some(p => p.w > 0 || Math.abs(p.w + .04) < 1e-6)) {
        for (const p of t) if (p.y < p.ground + .3) assert.ok(p.y <= p.ground, 'floating foot');
        if (t.every(p => p.w > 0)) {
          const foot = t.filter(p => p.y <= p.ground);
          assert.ok(foot.length === 1 || foot.length === 2);
          if (foot.length === 2) stations.push((foot[0].s + foot[1].s) / 2);
        }
      } else {
        closedPlate(edges, t.map(p => p.key));
        for (const p of t) {
          const h = p.y - 220 - .12 * p.s;
          assert.ok(h >= .43 - 1e-6 && h <= .74 + 1e-6);
        }
        if (t.every(p => Math.abs(p.w + .105) < 1e-6)) {
          const j = buf.idx[i] * 3;
          near(buf.nrm[j] * dz - buf.nrm[j + 2] * dx, 1);
          front++;
        }
      }
    }
    assert.equal(front, 4 * n);
    for (const edge of edges) assert.ok(edges.has(edge.split(':').reverse().join(':')), `open edge ${edge}`);
    assert.equal(stations.length, n + 1);
    stations.sort((a, b) => a - b).forEach((s, i) => near(s, i === 0 ? .07 : i === n ? length - .07 : length * i / n));
    posts += stations.length;
    triangles += buf.triangles;
  }
  assert.equal(posts, 60);
  assert.ok(triangles <= 1512, `${triangles} steel triangles`);
});

function damageView(world, items) {
  const dv = Object.assign(Object.create(DestructionView.prototype), {
    world, state: new DestructionState(world), view: { streetItems: new Map([['tile', items]]) }, time: 0,
  });
  dv.fixtures = new FixtureView(dv);
  return dv;
}

test('steel and retired panels have no damage keys or fuel, ordinary fence keys still break', () => {
  const world = { heightAt: () => 10, course: { buildings: [{ ...building(rect(0, 0, 3, 4)), fit: { features: fences } }] } };
  const items = plan(fences), { state, fixtures } = damageView(world, items);
  for (const p of items) {
    if (p.feature.finish === 'beam') {
      assert.equal(fixtureType(p), null);
      assert.equal(state.fixture(damageId(p)), null);
      assert.equal(fixtures.gapAt(p.x, p.z, .25), false);
    } else {
      assert.equal(fixtureType(p), 'fence');
      assert.equal(state.fixture(damageId(p))?.type, 'fence');
    }
  }
  const old = plan(retired.map(path => ({ kind: 'board-fence', finish: 'rail', height: .8, path })));
  assert.equal(old.length, 7);
  for (const p of old) assert.ok(!fixtures.items.has(damageId(p)), damageId(p));
  const ordinary = items.find(p => p.feature.finish === 'rail');
  const id = damageId(ordinary);
  assert.equal(state.damageFixture(id, [ordinary.x, 10, ordinary.z], 1e5, 'vehicle').broke, true);
  assert.equal(state.fixtureState(id), 'down');

  const wood = fences.find(f => f.finish === 'rail' && Math.hypot(f.path[1][0] - f.path[0][0], f.path[1][1] - f.path[0][1]) > 2);
  const fireWorld = { heightAt: world.heightAt, course: { buildings: [{ poly: rect(0, 0, 3, 4), fit: { features: [...beams, wood] } }] } };
  const fire = Object.assign(Object.create(FireSystem.prototype), { world: fireWorld });
  for (const { path: [[x, z], [u, v]] } of beams) {
    const reach = Math.hypot(u - x, v - z) / 2;
    assert.equal(fire.fencesNear((x + u) / 2, (z + v) / 2, reach).length, 0);
  }
  const [[x, z]] = wood.path;
  assert.ok(fire.fencesNear(x, z, 1.3).some(p => p.kind === 'fence'));
});

test('a car rebounds from metal without damaging the host and the same outline blocks feet', () => {
  // Translate the straight 12 m stretch to the flat vehicle test world.
  const f = { ...beams.find(b => b.photo === 6466), path: [[6, -8], [-6, -8]] };
  const host = { ...building(rect(24, 20, 30, 29), 6, 225252113), fit: { features: [f] } };
  const world = paintedWorld({ buildings: [host] }), dv = damageView(world, plan([f]));
  world.footprintGapAt = (x, z, r) => dv.fixtures.gapAt(x, z, r);
  const env = worldEnv(world), y = world.heightAt(0, -8);
  for (const x of [-6, -3, 0, 3, 6]) {
    assert.ok(env.blocked(x, -7.71, .2, y));
    assert.equal(env.topAt(x, -8, .2, y), y + .75);
    assert.ok(!env.blocked(x, -7.68, .2, y));
  }
  assert.ok(!env.blocked(6.21, -8, .2, y));
  assert.deepEqual(dv.fixtures.capsules(0, -8, 20, []), []);
  const car = newVehicle('car', [0, 0], 0);
  car.speed = 10;
  let hit, impacts = 0;
  const onImpact = e => {
    const result = dv.vehicleImpact(e);
    impacts++;
    return result;
  };
  for (let i = 0; i < 90 && !hit; i++) [hit] = vehicleStep(car, {}, world, 1 / 60, { onImpact }).hits;
  assert.ok(hit && impacts > 0);
  assert.equal(hit.material, 'metal');
  assert.equal(hit.id, 'beam:6,-8:-6,-8');
  assert.ok(car.speed < 0 && car.z > -8 && !hit.broke);
  assert.equal(dv.state.buildings.size, 0);
  assert.equal(dv.state.fixtures.size, 0);
  assert.ok(env.blocked(0, -8, .2, y));
});

test('a broken wooden panel opens a gap only up to the adjacent steel', () => {
  const steel = { ...beams[0], path: [[0, 0], [5, 0]] };
  const wood = { ...steel, finish: 'rail', path: [[-2, 0], [0, 0]] };
  const features = [wood, steel], items = plan(features);
  const world = { course: { buildings: [{ ...building(rect(20, 20, 28, 29)), fit: { features } }] } };
  const { state, fixtures } = damageView(world, items);
  assert.ok(state.damageFixture(damageId(items[0]), [-1, .5, 0], 1e5, 'vehicle').broke);
  assert.equal(fixtures.gapAt(-1, 0, .2), true);
  assert.equal(fixtures.gapAt(-.1, 0, .2), false);
});

test('a bumper on steel neither breaks adjacent wood nor passes through its break disc', () => {
  const steel = { ...beams[0], path: [[0, 0], [5, 0]] };
  const wood = { ...steel, finish: 'rail', path: [[-2, 0], [0, 0]] };
  const features = [wood, steel], items = plan(features);
  const host = { ...building(rect(20, 20, 28, 29), 6, 123), fit: { features } };
  const world = paintedWorld({ buildings: [host] }), dv = damageView(world, items);
  const panel = dv.state.fixture(damageId(items[0]));
  dv.physics = { bodies: [] };
  const impacts = [];
  dv.nearOpts = { fixtures: [], openings: [], onImpact(event) {
    const result = dv.vehicleImpact(event);
    impacts.push({ event, result });
    return result;
  } };

  function strikeSteel(condition) {
    // Aim the front left corner at (.1, .105). The bumper clears the wooden
    // panel, but the impact is inside both fenceAt's reach and the break disc.
    const car = newVehicle('car', [0, 0]);
    const { length, width } = vehicleSpec(car);
    car.heading = Math.atan2(width, length);
    car.x = .1 - .04 * Math.sin(car.heading);
    car.z = .105 + Math.hypot(length, width) / 2 + .04 * Math.cos(car.heading);
    car.speed = 10;
    const options = dv.near(car);
    assert.equal(panel.state, condition);
    assert.equal(dv.fenceAt(.1, .105, true), panel);
    if (condition === 'down') {
      assert.deepEqual(options.openings, [{ x: -1, z: 0, r: 1.4 }]);
      assert.ok(Math.hypot(.1 - panel.gap.x, .105 - panel.gap.z) < panel.gap.r);
    } else assert.deepEqual(options.openings, []);
    const dealt = panel.dealt;
    impacts.length = 0;
    const { hits } = vehicleStep(car, {}, world, 1 / 60, options);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, 'beam:0,0:5,0');
    assert.equal(hits[0].material, 'metal');
    assert.ok(!hits[0].broke && hits[0].absorbed > 0);
    assert.ok(impacts.length > 0);
    const { event, result } = impacts[0];
    assert.equal(event.id, hits[0].id);
    assert.ok(Math.hypot(event.x - .1, event.z - .105) < .01);
    assert.equal(result, null);
    assert.equal(panel.state, condition);
    assert.equal(panel.dealt, dealt);
    assert.equal(dv.state.buildings.size, 0);
    assert.ok(car.z - Math.hypot(length, width) / 2 >= .105 - 1e-6);
  }

  strikeSteel('standing');
  const atWood = () => {
    const car = newVehicle('car', [-1, 0]);
    car.z = vehicleSpec(car).length / 2 + .12;
    car.speed = 10;
    const { hits } = vehicleStep(car, {}, world, .06, dv.near(car));
    assert.ok(car.z - vehicleSpec(car).length / 2 < -.075, 'bumper clears the far side of the wood');
    return hits;
  };
  assert.ok(atWood().some(hit => hit.id === host.id && hit.broke));
  assert.deepEqual(atWood(), [], 'the wooden opening still works');
  strikeSteel('down');
  // The very same contact with the ordinary host id still routes to the down panel.
  assert.equal(dv.vehicleImpact({ ...impacts[0].event, id: host.id })?.broke, true);
});

test('an ordinary metal wall still admits a vehicle through a breach', () => {
  const wall = { ...building(rect(-5, -1, 5, 0), 6, 'beam:workshop'), style: { wall: 'metal' }, material: 'metal' };
  const world = paintedWorld({ buildings: [wall] });
  const strike = openings => {
    const car = newVehicle('car', [0, 0]);
    car.z = vehicleSpec(car).length / 2 + .04;
    car.speed = 10;
    return vehicleStep(car, {}, world, 1 / 60, { openings }).hits;
  };
  assert.equal(strike([])[0].material, 'metal');
  assert.deepEqual(strike([{ x: 0, z: 0, r: 1.4 }]), []);
});

test('both bridge edges retain the deck datum, 1.9 m spacing and inset terminals across stations', () => {
  const station = along => ({ x: along, z: 0, nx: 0, nz: 1, along });
  const height = (x, z) => 25 + .08 * x + .3 * z;
  for (const side of [-1, 1]) {
    const buf = new GeoBuffer();
    for (const s of [0, 3.8]) drawRail(buf, station(s), station(s + 3.8), { half: 5.5, rail: 'beam' }, side, 7.6, height);
    assert.equal(buf.triangles, 86); // two open sections of three bands, five posts
    assert.ok(buf.mat.every(m => m === MAT.METAL));
    const ends = new Set();
    for (let i = 0; i < buf.pos.length; i += 3) {
      const [x, y, z] = buf.pos.slice(i, i + 3), h = y - height(x, side * 5.5);
      assert.ok(side * z >= 5.2 - 1e-6 && side * z <= 5.41 + 1e-6);
      if (Math.abs(h + .05) < 1e-6) ends.add(Math.round(x * 100));
      else assert.ok([.43, .55, .62, .7, .74].some(v => Math.abs(h - v) < 1e-6));
    }
    assert.deepEqual([...ends].sort((a, b) => a - b), [1, 13, 184, 196, 374, 386, 564, 576, 747, 759]);
  }
});
