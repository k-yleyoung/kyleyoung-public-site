import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDOOR, flammable, newIndoorFire, pourIndoor, igniteIndoor, stepIndoor, smokeBase, harmAt, biggestSpot,
} from '../../public/golf/js/fire-interior.js';
import { StreamBatch } from '../../public/golf/js/fire-fx.js';
import { ENGINE_SIZE, FireBrigade, gearGeometry } from '../../public/golf/js/fire-response.js';
import { FireSystem, scorchTree } from '../../public/golf/js/fire-system.js';
import { FIRE, GROUND, GroundFire, newPoint } from '../../public/golf/js/fire-grid.js';

const room = () => ({
  size: [10, 8],
  height: 2.6,
  props: [
    { kind: 'sofa', x: 0, z: 0, w: 2, d: 0.9, h: 0.8 },
    { kind: 'table', x: 1.9, z: 0.4, w: 1, d: 0.6, h: 0.75 },
    { kind: 'bed', x: 3.6, z: -1.6, w: 2, d: 1.6, h: 0.6 },
    { kind: 'toilet', x: -1.4, z: 0.3, w: 0.5, d: 0.7, h: 0.8 },
  ],
});

/** Deterministic rng. */
function rng(seed = 7) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('furniture burns but metal and ceramic fittings do not', () => {
  assert.ok(flammable({ kind: 'sofa' }));
  assert.ok(flammable({ kind: 'bed' }));
  assert.ok(flammable({ kind: 'shelf' }));
  assert.ok(!flammable({ kind: 'toilet' }));
  assert.ok(!flammable({ kind: 'fridge' }));
  assert.ok(!flammable({ kind: 'tub' }));
  assert.ok(!flammable(null));
});

test('petrol pools merge and a flame near the trail sends it up', () => {
  const f = newIndoorFire(), L = room();
  pourIndoor(f, 4, 2, 0.3);
  pourIndoor(f, 4.3, 2.1, 0.3);
  assert.equal(f.gas.length, 1);
  assert.ok(Math.abs(f.gas[0].amount - 0.6) < 1e-9);
  pourIndoor(f, 5.4, 2, 0.3);
  assert.equal(f.gas.length, 2);
  assert.equal(pourIndoor(f, NaN, 0, 1), null);
  const n = igniteIndoor(f, L, 4.2, 2.3, 0.5);
  assert.equal(n, 1, 'the nearest pool takes; the far one waits for the flames');
  assert.ok(f.spots[0].gas);
  for (let i = 0; i < 20; i++) stepIndoor(f, L, 0.5, rng());
  assert.ok(f.spots.filter(s => s.gas).length >= 2, 'the fire ran along the spilt petrol');
});

test('a lit sofa grows, spreads to the furniture nearby but never to the toilet, and smoke banks down', () => {
  const f = newIndoorFire(), L = room();
  igniteIndoor(f, L, 0.2, 0.2, 0.6);
  assert.equal(f.spots.length, 1);
  assert.equal(f.spots[0].prop.kind, 'sofa');
  const r = rng(3);
  let maxFlame = 0, minBase = Infinity;
  for (let t = 0; t < 240; t += 0.5) {
    stepIndoor(f, L, 0.5, r);
    maxFlame = Math.max(maxFlame, f.spots[0].flame);
    minBase = Math.min(minBase, smokeBase(f, L.height));
  }
  assert.ok(maxFlame > 0.85, `the sofa is fully alight (${maxFlame})`);
  const kinds = new Set(f.spots.map(s => s.prop?.kind));
  assert.ok(kinds.has('table'), 'the table next to it caught');
  assert.ok(!kinds.has('toilet'));
  assert.ok(f.spots.length <= INDOOR.maxSpots);
  assert.ok(minBase < 1.6, `smoke down below head height (${minBase.toFixed(2)} m)`);
  assert.ok(biggestSpot(f) || f.spots.every(s => s.flame <= 0.05));
});

test('heat is worst in the flames and the smoke chokes once it reaches head height', () => {
  const f = newIndoorFire();
  f.spots.push({ x: 0, z: 0, y: 0.8, r: 1, fuel: 1, fuel0: 1, flame: 1, prop: null, gas: false });
  const near = harmAt(f, 0.2, 0, 2.6), far = harmAt(f, 6, 0, 2.6);
  assert.ok(near.heat > 0.8 && far.heat < 0.1, `${near.heat} ${far.heat}`);
  assert.equal(near.choke, 0);
  f.smoke = 0.8;
  assert.ok(smokeBase(f, 2.6) < 1.6);
  assert.ok(harmAt(f, 6, 0, 2.6).choke > 0.2);
});

test('radiant heat browns a tree in proportion and never un-scorches it', () => {
  const p = newPoint('tree', 0, 0, 0, { ti: 0.7 });
  const ignite = FIRE.cool * p.ti;
  for (let i = 0; i < 400; i++) scorchTree(p, ignite * 0.3, 0.25);
  const mild = p.scorch;
  assert.ok(mild > 0.15 && mild < 0.3, `mild ${mild}`);
  for (let i = 0; i < 400; i++) scorchTree(p, ignite * 0.95, 0.25);
  assert.ok(p.scorch > 0.55 && p.scorch <= 0.62, `heavy ${p.scorch}`);
  const heavy = p.scorch;
  scorchTree(p, 0, 0.25);
  assert.equal(p.scorch, heavy);
});

test('a hose stream ribbon runs from the nozzle to where it lands and widens as it breaks up', () => {
  const mat = { dispose() {} };
  const b = new StreamBatch('t', 2, mat, 0, 10);
  b.begin();
  const T = 1, v = [10, 4.9, 0];
  assert.ok(b.add(0, 1, 0, v[0], v[1], v[2], T, { x: 5, y: 1.6, z: 12 }));
  b.end();
  const P = b.pos.array, N = 10;
  const mid = (i) => [(P[i * 6] + P[i * 6 + 3]) / 2, (P[i * 6 + 1] + P[i * 6 + 4]) / 2, (P[i * 6 + 2] + P[i * 6 + 5]) / 2];
  const w = (i) => Math.hypot(P[i * 6] - P[i * 6 + 3], P[i * 6 + 1] - P[i * 6 + 4], P[i * 6 + 2] - P[i * 6 + 5]);
  assert.deepEqual(mid(0).map(x => +x.toFixed(6)), [0, 1, 0]);
  const end = mid(N);
  assert.ok(Math.abs(end[0] - 10) < 1e-6 && Math.abs(end[1] - 1) < 1e-6, `lands at ${end}`);
  assert.ok(w(N) > w(0) * 5);
  assert.equal(b.mesh.geometry.drawRange.count, N * 6);
  assert.ok(b.mesh.visible);
  assert.ok(b.add(0, 0, 0, 1, 1, 1, 1, { x: 0, y: 0, z: 5 }));
  assert.equal(b.add(0, 0, 0, 1, 1, 1, 1, { x: 0, y: 0, z: 5 }), false, 'full');
});

test('firefighter kit: helmet on the head, air cylinder on the back, coat bands round the body', () => {
  const g = gearGeometry();
  g.computeBoundingBox();
  const bb = g.boundingBox;
  assert.ok(bb.max.y > 1.75 && bb.max.y < 1.85, `helmet top ${bb.max.y}`);
  assert.ok(bb.min.y > 0.85 && bb.min.y < 0.97, `cylinder foot and lowest band ${bb.min.y}`);
  assert.ok(bb.max.z > 0.28 && bb.max.z < 0.34, 'cylinder behind the back');
  assert.ok(Math.abs(bb.min.x) < 0.25 && bb.max.x < 0.25, 'no wider than the coat');
  assert.equal(g.attributes.color.count, g.attributes.position.count);
});

test('advance() steps the fire department along with the fire', () => {
  const calls = [];
  const fake = {
    time: 0, env: () => ({ windX: 0, windZ: 0, rain: 0 }), simulate() {}, interact() {},
    brigade: { step: (dt) => calls.push(dt) },
  };
  FireSystem.prototype.advance.call(fake, 2, 0.5);
  assert.equal(calls.length, 4);
  assert.ok(calls.every(dt => dt === 0.5));
  assert.equal(fake.time, 2);
});

test('a full ground grid makes room, so petrol can still be poured late in a session', () => {
  const g = new GroundFire(() => 0.4, { max: 40 });
  // Warm cells all over a lawn (radiant heat round a fire) and a few scorched ones.
  // They left the active set just under its threshold, still a little warm.
  for (let k = 0; k < 40; k++) { const c = g.cellAt(k, 0); c.scorch = k < 6 ? 0.5 : 0; c.heat = 0.029; }
  // One still burning: never dropped.
  const live = g.cellAt(39, 0); live.flame = 0.5; g.active.add(live);
  assert.equal(g.cells.size, 40);
  const c = g.pour(500, 500, 1, 'me');
  assert.ok(c && c.gas > 0.9, 'the petrol cell was made');
  assert.ok(g.cells.size <= 40);
  for (let k = 0; k < 6; k++) assert.ok(g.cells.has(g.key(k, 0)), 'scorch marks are kept while there is room');
  assert.ok(g.cells.has(g.key(39, 0)), 'a burning cell is kept');
  assert.ok(g.cells.size < 20, 'the warm idle cells went');
  // Full of scorch marks: the lightest go first.
  const h = new GroundFire(() => 0.4, { max: 20 });
  for (let k = 0; k < 20; k++) h.cellAt(k, 0).scorch = 0.1 + k * 0.01;
  assert.ok(h.pour(900, 900, 1));
  assert.ok(!h.cells.has(h.key(0, 0)) && h.cells.has(h.key(19, 0)));
  assert.equal(GROUND.cell > 0, true);
});

test('engines on their way join the siren list; all engines are obstacles for traffic', () => {
  const engines = [
    { x: 10, y: 0, z: 20, heading: 0.5, speed: 12, state: 'driving' },
    { x: 40, y: 0, z: 60, heading: 1.2, speed: 0, state: 'parked' },
  ];
  const brigade = { engines };
  const ctx = { obstacles: [], movers: [] };
  FireBrigade.prototype.context.call(brigade, ctx);
  assert.equal(ctx.sirens.length, 1);
  assert.equal(ctx.sirens[0], engines[0]);
  assert.equal(ctx.obstacles.length, 2);
  assert.equal(ctx.movers.length, 2);
  assert.equal(ctx.obstacles[0].r, ENGINE_SIZE.length / 2);
  assert.deepEqual([ctx.movers[0].x, ctx.movers[0].z, ctx.movers[0].speed], [10, 20, 12]);
  // Next frame: the same objects are reused (no allocation per frame).
  engines[0].x = 11;
  const again = { obstacles: [], movers: [] };
  FireBrigade.prototype.context.call(brigade, again);
  assert.equal(again.obstacles[0], ctx.obstacles[0]);
  assert.equal(again.obstacles[0].x, 11);
  // No engines: the context is left alone.
  const none = { obstacles: [] };
  FireBrigade.prototype.context.call({ engines: [] }, none);
  assert.equal(none.sirens, undefined);
});
