import test from 'node:test';
import assert from 'node:assert/strict';
import { ThreeBall, TABLE } from '../../public/golf/js/town-billiards.js';
import { DEALER_STOCK, emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';

const stop = (game) => {
  for (let i = 0; i < 1000 && game.phase === 'rolling'; i++) game.step(1 / 60);
  assert.notEqual(game.phase, 'rolling');
};
test('a real break transfers momentum, a cushion reflects, and a scratch re-spots outside other balls', () => {
  const g = new ThreeBall();
  g.action();
  g.action();
  stop(g);
  assert.equal(g.strokes, 1);
  assert.ok(g.balls[2].sunk || Math.hypot(g.balls[2].x - 1.43, g.balls[2].y - 0.475) > 0.08);
  const rail = { id: 3, x: 0.63, y: 0.026, vx: 0, vy: -1, sunk: false };
  g.roll(rail, 0.01);
  assert.ok(rail.vy > 0 && rail.y >= TABLE.radius);
  Object.assign(g.balls[0], { x: 0.09, y: 0.09, vx: 0, vy: 0 });
  Object.assign(g.balls[1], { x: 0.49, y: 0.5, sunk: false });
  g.aimAt(0, 0);
  g.action();
  stop(g);
  assert.equal(g.strokes, 3);
  assert.equal(g.balls[0].sunk, false);
  assert.ok(Math.hypot(g.balls[0].x - 0.49, g.balls[0].y - 0.5) > TABLE.radius * 2);
});
test('both players take the same break and the lower stroke total wins a three-ball match', () => {
  const g = new ThreeBall(2),
    rack = g.balls.slice(1).map((b) => [b.x, b.y]);
  function finish(strokes) {
    g.strokes = strokes;
    for (const b of g.balls.slice(1)) {
      b.sunk = true;
    }
    const b = g.balls[1];
    Object.assign(b, { x: 1, y: 0.038, vx: 0, vy: -0.35, sunk: false });
    g.phase = 'rolling';
    g.potted = 0;
    g.step(1 / 60);
  }
  finish(5);
  assert.equal(g.phase, 'change');
  g.action();
  assert.deepEqual(
    g.balls.slice(1).map((b) => [b.x, b.y]),
    rack
  );
  assert.equal(g.player, 1);
  finish(4);
  assert.equal(g.done, true);
  assert.deepEqual(g.results, [5, 4]);
  assert.match(g.message, /Player 2 wins/);
});
test('a purchased car and its price commit once, survive reload and can be checked back in after service', async () => {
  const data = new Map([[WALLET_KEY, JSON.stringify({ cash: 300 })]]);
  let queue = Promise.resolve();
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const wallet = () => new LocalWallet(storage, (fn) => (queue = queue.then(fn)));
  const a = wallet(),
    b = wallet();
  const order = { type: 'buy-car', slot: 1, kind: 'roadster' };
  assert.deepEqual(
    (await Promise.all([a.updateTown(order), b.updateTown(order)])).map((r) => r.status),
    ['purchased', 'unavailable']
  );
  const saved = wallet(),
    car = saved.town.bays[1];
  assert.equal(saved.cash, 300 - DEALER_STOCK.roadster.price);
  assert.match(car.id, /^dealer:/);
  assert.equal((await saved.updateTown({ ...order, slot: 2 })).status, 'insufficient');
  await saved.updateTown({ type: 'paint', slot: 1, id: car.id, paint: 'Sunflower' });
  assert.equal(
    (await saved.keepCar(1, { ...saved.town.bays[1], condition: 61 }, () => true)).status,
    'stored'
  );
  const reloaded = wallet().town.bays[1];
  assert.equal(reloaded.condition, 61);
  assert.notEqual(reloaded.colour, car.colour);
  const t = emptyTown();
  assert.equal(townAction(t, 500, { ...order, kind: 'garbage' }).status, 'unavailable');
  assert.equal(readTown({ bays: [{ ...car, id: 'dealer:' }] }).bays[0], null);
});
