import test from 'node:test';
import assert from 'node:assert/strict';
import { newVehicle, vehicleStep, puncture, repairTyres, wheelPoint, WHEELS, PUNCTURE, CRAWLER_DEMO_ID } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

// Punctured tyres (spike strips, shots): per-wheel deflation that cuts grip, drags, pulls to the flat side, lets the
// corner down and scrapes the rim.

const WORLD = makeWorld({ paint: () => SURFACE.ROAD });
const DT = 1 / 60;

/** A car heading north (−z) from z = 190 at `speed`, with `wheels` punctured, driven `seconds` with no steering. */
function drive(wheels, { speed = 20, seconds = 4, throttle = null, blowout = false, steer = 0 } = {}) {
  const v = newVehicle('car', [0, 190], 0, { id: 'me' });
  v.speed = speed;
  vehicleStep(v, {}, WORLD, DT);
  for (const w of wheels) assert.ok(puncture(v, w, { blowout }));
  let rimAt = null, scraped = 0;
  for (let i = 0; i < seconds * 60; i++) {
    vehicleStep(v, { throttle: throttle ?? (v.speed < speed ? 0.6 : 0.2), steer }, WORLD, DT);
    if (rimAt === null && v.onRim) rimAt = (i + 1) * DT;
    scraped = Math.max(scraped, v.rimScrape || 0);
  }
  return { v, rimAt, scraped };
}

test('tyres: a punctured tyre goes down over a couple of seconds at speed, slower at rest, at once when blown', () => {
  const moving = drive(['fl']);
  assert.ok(moving.rimAt > 1.5 && moving.rimAt < 3.5, `on the rim after ${moving.rimAt} s`);
  assert.deepEqual(moving.v.deflation, [1, 0, 0, 0]);
  assert.equal(moving.v.onRim, 1);
  assert.ok(moving.scraped > 15, `rim scraping at ${moving.scraped} m/s (sparks)`);
  const still = drive(['fl'], { speed: 0, throttle: 0, seconds: 8 });
  assert.ok(still.rimAt > 4, `leaks slower standing: ${still.rimAt} s`);
  assert.equal(still.scraped, 0, 'no sparks standing still');
  const blown = drive(['rr'], { blowout: true, seconds: 0.1 });
  assert.equal(blown.v.deflation[3], 1);
});

test('tyres: a flat pulls toward its side, a front more than a rear; none runs straight', () => {
  const x = (w) => drive(w).v.x;
  assert.ok(Math.abs(x([])) < 0.01);
  const fl = x(['fl']), fr = x(['fr']), rl = x(['rl']);
  assert.ok(fl < -1.5, `front left pulls left: ${fl.toFixed(2)} m`);
  assert.ok(fr > 1.5, `front right pulls right: ${fr.toFixed(2)} m`);
  assert.ok(rl < 0 && Math.abs(rl) < Math.abs(fl), `rear left pulls less: ${rl.toFixed(2)} m`);
  assert.ok(Math.abs(x(['fl', 'fr'])) < 0.05, 'both fronts: no pull');
});

test('tyres: flats cut cornering grip, drag the car down, and on four rims it barely gets going', () => {
  const heading = (wheels) => drive(wheels, { speed: 14, seconds: 1.5, blowout: true, steer: 1 }).v.heading;
  assert.ok(heading(['fl', 'fr']) < heading([]) * 0.92, 'front flats push wide');
  const top = (wheels) => drive(wheels, { speed: 0, throttle: 1, seconds: 8, blowout: true }).v.speed;
  const none = top([]), fronts = top(['fl', 'fr']), all = top(WHEELS);
  assert.ok(none > 25 && fronts < none * 0.7 && all < 9 && all > 2, `${none.toFixed(1)} ${fronts.toFixed(1)} ${all.toFixed(1)} m/s`);
});

test('tyres: the flat corner sinks; repair puts it right; carts and tracked carriers have none to puncture', () => {
  const { v } = drive(['fl'], { seconds: 3 });
  assert.ok(v.pitch < -0.01, `nose down ${v.pitch}`);
  assert.ok(v.roll < -0.02, `left side low ${v.roll}`);
  assert.ok(Math.abs(v.rideDrop - PUNCTURE.drop / 4) < 1e-9);
  repairTyres(v);
  for (let i = 0; i < 60; i++) vehicleStep(v, { throttle: 0.2 }, WORLD, DT); // the body eases back up
  assert.equal(v.deflation, undefined);
  assert.equal(v.rimScrape, 0);
  assert.ok(Math.abs(v.roll) < 0.01);
  assert.equal(puncture(v, 'xx'), false);
  assert.equal(puncture(v, 4), false);
  assert.equal(puncture(newVehicle('cart', [0, 0], 0), 'fl'), false);
  assert.equal(puncture(newVehicle('suv', [0, 0], 0, { id: CRAWLER_DEMO_ID }), 'fl'), false);
});

test('tyres: wheelPoint gives each tyre\'s contact point (for spike strips)', () => {
  const v = newVehicle('car', [10, 20], Math.PI / 2, { id: 'me' }); // facing east: forward +x, right +z
  const [fx, fz] = wheelPoint(v, 'fl');
  assert.ok(fx > 10 + 1.3 && fz < 20 - 0.5, `${fx} ${fz}`);
  const [rx, rz] = wheelPoint(v, 3);
  assert.ok(rx < 10 - 1.3 && rz > 20 + 0.5, `${rx} ${rz}`);
});
