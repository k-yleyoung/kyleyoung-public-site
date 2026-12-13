import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRE, GROUND, GroundFire, newStructure, stepStructure, igniteStructure, waterStructure, heatStructure,
  exposure, windFactor, fluxAt, newPoint, stepPoint, waterPoint, pointPower,
} from '../../public/golf/js/fire-grid.js';

// A 10 x 8 m two-storey frame house with a porch on its +z side.
const house = (extra = {}) => newStructure({
  id: 1, poly: [[0, 0], [10, 0], [10, 8], [0, 8]], floor: 0, eave: 5.8, ridge: 8, storeys: 2, front: [0, 1], porch: true, ...extra,
});

/** Run a structure forward, collecting its events. */
function burn(s, seconds, env = {}, dt = 0.1) {
  const events = [];
  const at = {};
  let rng = 1;
  const random = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < seconds; t += dt) {
    stepStructure(s, dt, env, random);
    for (const e of s.events) { events.push(e.type); at[e.type] ??= t; }
    s.events.length = 0;
  }
  return { events, at };
}

test('a house fire grows part by part: windows go, the roof falls, then the walls, then it burns out', () => {
  const s = house();
  assert.ok(s.porch.length > 0, 'a porch on the front');
  igniteStructure(s, s.porch[0].x, 0.5, s.porch[0].z, 1.5);
  const { events, at } = burn(s, 900);
  assert.ok(events.includes('window'), 'windows break');
  assert.ok(events.includes('roof'), 'the roof comes down');
  assert.ok(events.includes('collapse'), 'the walls come down');
  assert.ok(at.window < at.roof && at.roof < at.collapse, `order: window ${at.window}, roof ${at.roof}, collapse ${at.collapse}`);
  assert.ok(at.roof > 60 && at.roof < 480, `roof falls after minutes, not seconds (${at.roof.toFixed(0)} s)`);
  assert.ok(s.charred > 0.9, 'charred through');
});

test('a fire left alone grows; water on it knocks it down and wets the cells', () => {
  const s = house();
  igniteStructure(s, 5, 1, 4, 1.5);
  burn(s, 90);
  const before = s.power;
  assert.ok(before > 1, `it took hold (${before})`);
  for (let k = 0; k < 400; k++) {
    for (let x = 1; x < 10; x += 3) for (let z = 1; z < 8; z += 3) for (const y of [1.4, 4.2]) waterStructure(s, x, y, z, 0.05, 3.5);
    stepStructure(s, 0.1, {}, () => 0.5);
  }
  assert.ok(s.power < before * 0.2, `knocked down (${before.toFixed(1)} -> ${s.power.toFixed(1)})`);
});

test('masonry walls take less of the heat that lands on them', () => {
  const frame = house(), brick = house({ masonry: true });
  heatStructure(frame, 5, 1.2, -0.1, 0.3);
  heatStructure(brick, 5, 1.2, -0.1, 0.3);
  const sum = (s) => s.heat.reduce((a, b) => a + b, 0);
  assert.ok(sum(brick) < sum(frame) * 0.7);
});

test('radiant exposure falls off with the gap and leans downwind', () => {
  assert.equal(exposure(0, 1), 0);
  assert.ok(exposure(1, 0, 4) > exposure(1, 4, 4) && exposure(1, 4, 4) > exposure(1, 10, 4));
  // Equilibrium heat of an exposed wall is exposure / cool: a neighbour sharing a wall catches, one across a street does not.
  const settle = (gap, wind = 1) => exposure(1, gap, 4, wind) / FIRE.cool;
  assert.ok(settle(0) > FIRE.ti, 'attached neighbour catches');
  assert.ok(settle(12, 2) < FIRE.ti, 'a house across the street does not, even downwind');
  assert.ok(windFactor(10, 0, 4, 0) > 1 && windFactor(-10, 0, 4, 0) < 1, 'downwind more, upwind less');
  assert.ok(fluxAt(5, 1) > fluxAt(5, 6));
});

test('petrol poured as a trail carries a flame along it; dry grass burns slowly; water puts it out', () => {
  const g = new GroundFire((x) => (x > 30 ? 0.3 : 0));
  for (let x = 0; x <= 12; x += 0.5) g.pour(x, 0.7, 0.25);
  g.ignite(0, 0.7, 1);
  let reached = -1;
  for (let t = 0; t < 30; t += 0.1) {
    g.step(0.1, {});
    if (reached < 0 && (g.cell(12, 0.7, false)?.flame ?? 0) > 0.05) reached = t;
  }
  assert.ok(reached > 0 && reached < 15, `the flame ran the 12 m trail (${reached.toFixed(1)} s)`);
  // Bare road with no petrol does not burn.
  assert.ok(!(g.cell(6, 20, false)?.flame > 0));
  const burnt = (fuel, wind) => {
    const f = new GroundFire(() => fuel);
    f.ignite(0, 0, 1);
    for (let t = 0; t < 40; t += 0.1) f.step(0.1, { windX: wind });
    return [f, [...f.cells.values()].filter(c => c.scorch > 0.05).length];
  };
  const [grass, field] = burnt(0.35, 0);
  assert.ok(field > 4 && field < 400, `a dry field spreads, slowly (${field} cells in 40 s)`);
  assert.ok(burnt(0.2, 0)[1] <= 2, 'a mown lawn does not carry a flame in calm air');
  assert.ok(burnt(0.2, 4)[1] > 2, 'but does downwind in a breeze');
  for (const c of [...grass.cells.values()]) grass.water(c.x, c.z, 1, 2);
  for (let t = 0; t < 2; t += 0.1) grass.step(0.1, {});
  assert.equal([...grass.burning()].filter(Boolean).length, 0, 'water puts it out');
  assert.ok(GROUND.grassSpread < 0.2);
});

test('a point fire (car, tree) catches from heat, burns its fuel down and goes out under water', () => {
  const p = newPoint('car', 0, 1, 0, { power: 8, ti: 0.5 });
  p.heat = 0.8;
  for (let t = 0; t < 20; t += 0.1) stepPoint(p, 0.1);
  assert.ok(p.flame > 0.4 && pointPower(p) > 3, 'well alight');
  for (let k = 0; k < 20; k++) waterPoint(p, 0.2);
  assert.equal(p.flame, 0);
  const tree = newPoint('tree', 0, 4, 0, { ti: 0.7 });
  tree.heat = 0.6;
  stepPoint(tree, 0.1);
  assert.equal(tree.flame, 0, 'a living tree needs more heat');
});
