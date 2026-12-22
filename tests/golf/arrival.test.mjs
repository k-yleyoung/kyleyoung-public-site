// The dark moment while the city far away is built (arrival.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Arrival } from '../../public/golf/js/arrival.js';
import { Roam } from '../../public/golf/js/roam.js';

/** A game whose city is finished when the test says so. */
function game({ hop = 900 } = {}) {
  const calls = [], r = Object.assign(Object.create(Roam.prototype), {
    player: { mode: 'foot', x: 0, z: 0, health: 100 }, inside: null, paused: false, time: 5,
    emit: name => calls.push(name), hud: { setFade: f => calls.push(`fade ${f}`), setFadeText: text => calls.push(`text ${text}`) },
    view: { ready: (x, z, radius, { cover }) => new Promise(resolve => { calls.push(`ready ${x},${z}`); cover.begin(hop); r.finish = () => { cover.built(); return resolve; }; }) },
  });
  r.systems = { arrived: () => calls.push('cars and people') };
  r.arrival = new Arrival(r);
  return { r, calls };
}

test('far away: the world waits and nothing is drawn while the city is built, then frames run in the dark until it is up', async () => {
  const { r, calls } = game();
  const there = r.arrival.to(900, 0);
  assert.deepEqual(calls, ['ready 900,0', 'text ', 'fade 1']);
  assert.ok(r.arrival.building && r.arrival.dark);
  calls.length = 0;
  r.step(1 / 60, {}); // would throw on anything but the shared world's tick
  assert.deepEqual(calls, ['tick']);
  assert.equal(r.time, 5);
  assert.equal(r.render(1 / 60), undefined);
  assert.deepEqual(r.damage(80, 'shot'), { health: 100, down: false }, 'nobody is hurt where they cannot see');
  calls.length = 0;
  const resolve = r.finish();
  assert.deepEqual(calls, ['cars and people']);
  assert.ok(!r.arrival.building && r.arrival.dark);
  assert.deepEqual(r.damage(80, 'shot'), { health: 100, down: false });
  resolve();
  await there;
  assert.equal(r.arrival.dark, false);
});

test('a short hop stays in the light, and so does one that takes too long', async () => {
  const near = game({ hop: 60 });
  const there = near.r.arrival.to(60, 0);
  assert.deepEqual(near.calls, ['ready 60,0']);
  assert.equal(near.r.arrival.dark, false);
  near.r.finish()();
  await there;

  const { r } = game(), now = performance.now;
  const slow = r.arrival.to(900, 0);
  try {
    assert.ok(!r.arrival.enough(true) && !r.arrival.enough(false), 'all of it, while that takes no longer than a moment');
    performance.now = () => now.call(performance) + 2000;
    assert.ok(r.arrival.enough(true) && !r.arrival.enough(false) && r.arrival.dark, 'then what is near has to be there');
    performance.now = () => now.call(performance) + 5500;
    assert.ok(r.arrival.enough(false), 'and after five seconds nothing has to');
    performance.now = () => now.call(performance) + 6100;
    assert.ok(!r.arrival.building && !r.arrival.dark, 'the screen is never dark for longer than it takes to look broken');
    r.arrival.begin(900);
    assert.equal(r.arrival.dark, false, 'and does not go dark again');
    const resolve = r.finish();
    assert.equal(r.arrival.dark, false);
    resolve();
    await slow;
  } finally { performance.now = now; }
});

test('the next journey takes over from one that is not finished, and a failure lets the light in', async () => {
  const { r } = game();
  const first = r.arrival.to(900, 0), end = r.finish();
  const second = r.arrival.to(0, 900);
  end();
  await first;
  assert.ok(r.arrival.dark, 'the first one arriving does not end the second');
  r.finish()();
  await second;
  assert.equal(r.arrival.dark, false);
  r.view.ready = (x, z, radius, { cover }) => { cover.begin(900); return Promise.reject(new Error('no city')); };
  await assert.rejects(r.arrival.to(1, 1), /no city/);
  assert.equal(r.arrival.dark, false);
});

test('cars and people are there in the first step after a journey', async () => {
  const { Systems } = await import('../../public/golf/js/roam.js');
  const { readFile } = await import('node:fs/promises');
  const { loadCityWorld } = await import('../../public/golf/js/world.js');
  const { QUALITY } = await import('../../public/golf/js/config.js');
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
  let seed = 7;
  const systems = new Systems({ world, quality: QUALITY.high, tier: 'high', rng: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
  const step = (x, z) => systems.update(1 / 60, { players: [{ id: 'me', x, z, heading: 0, view: 0 }], obstacles: [], movers: [], sirens: [], suspects: [], idle: [] });
  for (let i = 0; i < 90; i++) step(148, 1500);
  const near = (list, x, z) => list.filter(q => Math.hypot(q.x - x, q.z - z) < 130).length;
  assert.ok(near(systems.traffic.cars, 148, 1500) && near(systems.peds.peds, 148, 1500));
  step(148, 1500);
  systems.arrived();
  step(149, 300);
  assert.ok(near(systems.traffic.cars, 149, 300) > 1, `${near(systems.traffic.cars, 149, 300)} cars`);
  assert.ok(near(systems.peds.peds, 149, 300) > 1, `${near(systems.peds.peds, 149, 300)} people`);
});
