import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { canEnter, exteriorAccess, layoutFor } from '../../public/golf/js/interiors.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { designedHome, readProperty, PLOT_ID } from '../../public/golf/js/property.js';
import { emptyTown, townAction } from '../../public/golf/js/town-progress.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { gameDay } from '../../public/golf/js/game-day.js';
import { EscapeRun, gates } from '../../public/golf/js/skyline.js';
import { shuffledTokens } from '../../public/golf/js/arcade-vault.js';
import { nearbyPhotos } from '../../public/golf/js/street-photos.js';
import { canRide } from '../../public/golf/js/city-line.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';
import { streetWeatherAt } from '../../public/golf/js/street-weather.js';

test('street photos group crops by site before matching wraparound direction', () => {
  const data = [
    { x: 5, z: 0, heading: 90 },
    { x: 5, z: 0, heading: 359 },
    { x: 0, z: 6, heading: 1 },
  ];
  const sites = nearbyPhotos(data, 0, 0, 0.01);
  assert.deepEqual(
    sites.map((s) => s.distance),
    [5, 6]
  );
  assert.equal(sites[0].shots[0].heading, 359);
  assert.equal(nearbyPhotos([], 0, 0, 0).length, 0);
});
test('weather selection keeps the room clock and shared surface state intact', () => {
  const shared = streetWeatherAt(205);
  for (const option of ['snow', 'dusk', 'funnel', 'night', 'clear']) {
    const sky = localForecast(shared, option);
    assert.equal(sky.time, 205);
    assert.deepEqual(shared, streetWeatherAt(205));
  }
  assert.equal(localForecast(shared, 'snow').rain, 0);
  assert.strictEqual(localForecast(shared, 'invalid'), shared);
  assert.strictEqual(localForecast(shared, 'auto'), shared);
});
test('house and land purchases survive reload and cannot debit twice or create invalid plans', async () => {
  let save;
  const storage = {
    getItem: () => save,
    setItem: (_, v) => {
      save = v;
    },
  };
  const open = () => new LocalWallet(storage, (fn) => fn());
  const charge = (item, props = {}) => open().updateTown({ type: 'property', item, ...props }).delta;
  assert.equal(charge('build', { plan: [0, 1, 0] }), 0);
  assert.equal(charge('land'), -35);
  assert.equal(charge('land'), 0);
  assert.equal(charge('build', { plan: [2, 1, 0] }), 0);
  assert.equal(charge('build', { plan: [0, 9, 0] }), 0);
  assert.equal(charge('build', { plan: [1, 2, 0] }), -50);
  assert.equal(charge('build', { plan: [1, 2, 0] }), 0);
  assert.equal(open().cash, 15);
  assert.deepEqual(open().town.property.plan, [1, 2, 0]);
  save = null;
  assert.equal(charge('house', { id: 447 }), -90);
  assert.equal(charge('house', { id: 447 }), 0);
  assert.deepEqual(open().town.property.homes, [447]);
  assert.deepEqual(readProperty({ homes: [-1, 12, '1', 12, PLOT_ID], land: 1, plan: [2, 0, 1] }), {
    homes: [12],
    land: false,
    plan: null,
  });
});
test('all 24 Adam Drive designs are outside existing footprints and trees and have usable entrances', async () => {
  const url = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));
  const env = worldEnv(world);
  for (let x = -103; x <= -87; x++)
    for (let z = -876; z <= -864; z++) {
      assert.equal(env.blocked(x, z, 0.75), false);
      assert.equal(world.waterAt(x, z), null);
    }
  for (let i = 0; i < 24; i++) {
    const b = designedHome([i % 3, Math.floor(i / 3) % 4, Math.floor(i / 12)]);
    assert.ok(exteriorAccess(b, env) && canEnter(world, b));
    assert.ok(layoutFor(b, b.id).doors.some((d) => d.exit));
    const buf = new GeoBuffer();
    const result = buildBuilding(buf, b, { ground: (x, z) => world.heightAt(x, z) });
    assert.deepEqual(result.warnings, []);
    assert.ok(buf.triangles > 100 && buf.pos.every(Number.isFinite));
  }
});
test('City Line permits free travel only between activities on foot or indoors', () => {
  const t = { r: { player: { mode: 'foot' } }, state: {} };
  assert.ok(canRide(t));
  for (const mode of ['vehicle', 'swim', 'golf', 'down']) {
    t.r.player.mode = mode;
    assert.ok(!canRide(t));
  }
  t.r.player.mode = 'interior';
  assert.ok(canRide(t));
  t.state.active = {};
  assert.ok(!canRide(t));
  t.state.active = null;
  t.r.roadside = { runs: [{ active: true }] };
  assert.ok(!canRide(t));
});
test('broadcast score changes only after the play and resets after four quarters', () => {
  for (const football of [true, false]) {
    const count = football ? 16 : 32,
      duration = football ? 11 : 8;
    let expected = [0, 0];
    for (let i = 0; i < count; i++) {
      const play = gameDay(i * duration, football);
      assert.deepEqual(play.score, expected);
      assert.equal(play.quarter, Math.floor((i * 4) / count) + 1);
      assert.equal(play.players.length, football ? 22 : 10);
      expected[play.side] += play.result;
      const end = gameDay((i + 0.98) * duration, football);
      assert.deepEqual(end.score, expected);
      assert.ok(end.ball.every(Number.isFinite));
    }
    assert.deepEqual(gameDay(count * duration, football).score, [0, 0]);
  }
});
test('bank cabinet contains eight pairs, jetpack has a playable solution and a shield absorbs one miss', () => {
  const cards = shuffledTokens();
  assert.equal(new Set(cards).size, 8);
  for (const c of cards) assert.equal(cards.filter((v) => v === c).length, 2);
  const run = new EscapeRun();
  run.step(0.02, true);
  for (let i = 0; i < 2000 && run.status === 'flying'; i++) {
    const gate = gates[run.next];
    run.step(1 / 60, gate && run.y + run.v * 0.28 < gate.y);
  }
  assert.equal(run.status, 'escaped');
  assert.ok(run.collected > 10);
  // short taps hold a height: within a metre for five seconds, looking ten times a second
  const hover = new EscapeRun();
  hover.shield = true;
  let on = true, high = 0, low = 99;
  for (let i = 0; i < 90; i++) { if (i % 6 === 0) on = hover.y + hover.v * 0.12 < 10; hover.step(1 / 60, on); if (i > 20) { high = Math.max(high, hover.y); low = Math.min(low, hover.y); } }
  assert.ok(high - low < 1.6, `hovers within ${(high - low).toFixed(2)} m`);
  const missed = new EscapeRun();
  missed.shield = true;
  for (let i = 0; i < 128; i++) missed.step(1 / 60, true);
  assert.equal(missed.status, 'flying');
  assert.equal(missed.shield, false);
  for (let i = 0; i < 160; i++) missed.step(1 / 60, true);
  assert.equal(missed.status, 'caught');
  const town = emptyTown();
  assert.equal(townAction(town, 100, { type: 'skyline', count: 16 }).delta, 80);
  assert.equal(townAction(town, 100, { type: 'skyline', count: 17 }).delta, 0);
});
