import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { HomeLife } from '../../public/golf/js/home-life.js';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { LANDMARKS } from '../../public/golf/js/city-goals.js';
import { streetJobPlans, streetJobStop } from '../../public/golf/js/street-job-plans.js';
import { STREET_JOBS } from '../../public/golf/js/street-jobs.js';
import { dealerLot } from '../../public/golf/js/town-dealer-lot.js';
import { venueKey } from '../../public/golf/js/town-stations.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async (path) => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const course = world.course;

test('every landmark sits on a real mapped Chillicothe place', () => {
  for (const l of LANDMARKS) {
    if (l.place) {
      const place = course.places.find((p) => p.name === l.place);
      assert.ok(place && (place.access ?? place.pos), l.id + ' · ' + l.place);
    } else assert.equal(l.atlas, 'airport');
  }
  assert.ok(course.airportMap?.lot, 'the airport landmark uses the terminal car park');
});

test('Randy’s Auto Sales runs from its gravel lot now that the old outline is gone', () => {
  assert.ok(!course.buildings.some((b) => b.venue === 'showroom'), 'map-corrections.js removed the showroom outline');
  const lot = dealerLot({ course, world, env });
  assert.ok(lot, 'a sales desk on the lot');
  assert.equal(venueKey(lot.b), 'dealer');
  assert.ok(lot.openAir && lot.allowed && lot.lot);
  assert.ok(!env.blocked(lot.x, lot.z, 0.7), 'the desk spot is clear to stand on');
  const place = course.places.find((p) => p.kind === 'auto_dealer');
  assert.ok(Math.hypot(lot.x - place.pos[0], lot.z - place.pos[1]) < 16, 'on Randy’s lot');
  // The demonstrators park east of the desk, into the lot (town-life parkingSpot: outward = heading + π).
  const outward = lot.heading + Math.PI;
  assert.ok(Math.sin(outward) > 0.9);
});

test('street jobs reach real places across town, with a ladder of unlocks', () => {
  const plans = streetJobPlans(world, env);
  assert.deepEqual(plans.map((p) => p.id), Object.keys(STREET_JOBS), 'every street job has clear stops and a road route');
  assert.ok(plans.every((p) => p.limit >= 50 && p.distance > 300 && p.pay > 0 && p.bonus > 0));
  const unlocks = plans.map((p) => p.unlock);
  assert.deepEqual(unlocks, [...unlocks].sort((a, b) => a - b), 'listed in unlock order');
  assert.ok(new Set(unlocks).size >= 5, 'a new route opens every trip or two');
  // Longer routes pay more per trip.
  const byDistance = [...plans].sort((a, b) => a.distance - b.distance);
  assert.ok(byDistance.at(-1).pay > byDistance[0].pay * 2);
  for (const id of ['hyvee', 'hedrick', 'slicedBread', 'airport', 'jobCenter', 'fastLane']) assert.ok(streetJobStop(id), id);
});

test('on foot at Randy’s lot, E talks to Randy, or hands in the Dealer’s Loop slip', () => {
  const lot = dealerLot({ course, world, env });
  const calls = [];
  const town = {
    doors: { dealer: lot }, waypoint: 'dealer', task: null,
    r: { neighbor: { arrive: (_, key) => calls.push('arrive:' + key) } },
    showroom: () => calls.push('showroom'),
    advance: () => calls.push('advance'),
  };
  assert.deepEqual(TownLife.prototype.lotCandidates.call(town, { x: lot.x + 9, z: lot.z }), []);
  const [desk] = TownLife.prototype.lotCandidates.call(town, { x: lot.x + 1, z: lot.z });
  assert.equal(town.waypoint, null, 'arriving clears a neighbour’s tip to the lot');
  // roam.js picks it on foot like the other outdoor property prompts…
  const pick = pickInteraction({ mode: 'foot', x: lot.x + 1, z: lot.z }, [desk], 0);
  assert.equal(pick.prompt, 'Talk to Randy · cars for sale');
  assert.ok(pick.target.home, 'roam.js hands home-flagged prompts to home-life.js');
  // …and home-life.js routes the press back to the town.
  const homes = { byId: new Map(), r: { inside: null, town: { use: (t) => TownLife.prototype.use.call(town, t) } } };
  assert.equal(HomeLife.prototype.interact.call(homes, pick.target), true);
  town.task = ['dealer', 'counter', 'Pick up the demonstration route at the sales desk.', 'Collect route slip'];
  const [slip] = TownLife.prototype.lotCandidates.call(town, { x: lot.x, z: lot.z + 1 });
  assert.equal(slip.label, 'Collect route slip');
  assert.equal(HomeLife.prototype.interact.call(homes, slip), true);
  assert.deepEqual(calls, ['arrive:dealer', 'showroom', 'advance']);
});
