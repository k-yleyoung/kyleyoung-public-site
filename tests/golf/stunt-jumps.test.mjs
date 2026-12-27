// Stunt jumps: the player's say in the air (vehicle-tumble.js airControl), the list and what it pays (stunt-jumps.js,
// town-progress.js), and that every listed crest really throws a car into the air in the real town.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { HOLES, JUMP, SPOTS, isJump, placeAt, readStunts, recordStunt, streetNear, stuntCount, stuntName, stuntPlace } from '../../public/golf/js/stunt-jumps.js';
import { emptyTown, readTown } from '../../public/golf/js/town-progress.js';
import { DrivePlay } from '../../public/golf/js/drive-play.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { makeWorld } from './helpers.mjs';

const MPH = 0.44704;
// A road over a brow: 8 % up, then 16 % down. North is -z.
const brow = makeWorld({ paint: () => SURFACE.ROAD, height: (x, z) => (z > 0 ? 14 - .08 * Math.min(z, 60) : Math.max(10, 14 + .16 * z)) });

function jump(input, { assist = true } = {}) {
  const v = newVehicle('coupe', [0, 40], 0, { id: 'x' });
  v.y = brow.heightAt(0, 40);
  v.speed = 24;
  let time = 0, nose = 0, from = null, before = 0;
  for (let i = 0; i < 240; i++) {
    vehicleStep(v, v.air > 0 ? input : { throttle: .3 }, brow, 1 / 60, { assist });
    if (v.air > 0) { from ??= [v.x, v.z]; time += 1 / 60; nose = v.airPitch; before = v.speed; } else if (from) return { v, time, nose, from, scrub: before - v.speed };
  }
  return { v, time, nose, from };
}

test('in the air the throttle lifts the nose, the brake drops it and the wheel turns the car but not its path', () => {
  const free = jump({}), up = jump({ throttle: 1 }), down = jump({ brake: true }), turned = jump({ steer: 1 });
  assert.ok(free.time > .4, `${free.time}`);
  assert.ok(up.nose > free.nose + .02 && down.nose < free.nose - .02, `${down.nose} ${free.nose} ${up.nose}`);
  assert.ok(turned.v.heading > .12, `${turned.v.heading}`);
  assert.ok(Math.abs(turned.v.x) < .8, `it flew on the way it was going: ${turned.v.x}`);
  assert.ok(turned.v.lat < -1, 'and comes down sideways');
});

test('a level landing costs half the speed of a nose-first one, and other drivers fly as before', () => {
  const clean = jump({}), nosedive = jump({ brake: true });
  assert.equal(clean.v.cleanly, true);
  assert.equal(nosedive.v.cleanly, false);
  assert.ok(clean.scrub < .7 * nosedive.scrub, `${clean.scrub} ${nosedive.scrub}`);
  const plain = jump({ steer: 1, throttle: 1 }, { assist: false });
  assert.ok(Math.abs(plain.v.heading) < .02);
  assert.equal(plain.v.cleanly, undefined);
});

test('a place pays once for being found, a little for going further, and next to nothing over and over', () => {
  const stunts = {}, [x, z] = SPOTS[0].at;
  const first = recordStunt(stunts, { x: x + 20, z, metres: 30 });
  assert.deepEqual([first.status, first.id, first.delta], ['stunt-found', SPOTS[0].id, JUMP.spot + 30]);
  assert.deepEqual([recordStunt(stunts, { x, z, metres: 30.4 }).status, recordStunt(stunts, { x, z, metres: 12 }).delta], ['stunt-again', JUMP.again]);
  const further = recordStunt(stunts, { x, z, metres: 45, clean: true });
  assert.ok(further.status === 'stunt-best' && further.delta > JUMP.best && further.delta < 100);
  assert.equal(stunts[SPOTS[0].id], 45);
  const own = recordStunt(stunts, { x: 5000, z: -100, metres: 20 });
  assert.deepEqual([own.status, own.id], ['stunt-found', '5000,-100']);
  assert.equal(stuntPlace(stunts, 5020, -110), '5000,-100');
  assert.deepEqual(stuntCount(stunts), { spots: 1, own: 1 });
  assert.equal(recordStunt(stunts, { x, z, metres: 30 }, 4).delta, 4, 'never past the most a wallet holds');
  for (const bad of [{ x: NaN, z, metres: 30 }, { x, z, metres: 2 }, { x, z, metres: 1e6 }]) assert.equal(recordStunt(stunts, bad).status, 'unavailable');
  assert.ok(!isJump(.3, 30) && !isJump(1, 5) && isJump(.5, 12));
  assert.ok(!isJump(1, 30, HOLES[0][0] + 5, HOLES[0][1]) && isJump(1, 30, ...SPOTS[0].at), 'a hole in the street is no stunt');
  for (const spot of SPOTS) assert.ok(isJump(1, 30, ...spot.at), spot.id);
  // Streets that fell into their creek until they got a bridge or a culvert: a jump there counts like any other.
  for (const [street, x, z] of [['Polk Street west', -1698, 1391], ['West Polk Street over the railway', 1062, 1337], ['Old Highway 190', -704, 670],
    ['Liv 239', -145, -2650], ['Liv 249', 4002, 4040], ['Walnut Street', -8, 494]]) assert.ok(isJump(1, 30, x, z), street);
});

test('the list survives a save, and a broken one is cleaned up', () => {
  assert.deepEqual(emptyTown().stunts, {});
  const town = readTown({ ...emptyTown(), stunts: { [SPOTS[1].id]: 33.24, '12,-40': 15, nowhere: 9, '1,2,3': 9, '7,7': -4, [SPOTS[2].id]: 'far' } });
  assert.deepEqual(town.stunts, { [SPOTS[1].id]: 33.2, '12,-40': 15 });
  assert.deepEqual(readStunts(null), {});
  assert.deepEqual(readStunts([1, 2]), {});
  const many = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`${i * 100},0`, 10]));
  assert.equal(Object.keys(readStunts(many)).length, JUMP.places);
  assert.equal(recordStunt(readStunts(many), { x: -900, z: 900, metres: 20 }).delta, 0);
});

test('a landed jump is written down once the car has held its line, not after a crash, and not when switched off', async () => {
  const world = makeWorld({ paint: () => SURFACE.ROAD });
  const kept = [], said = [];
  const r = { world, course: { roads: [{ name: 'Test Street', pts: [[0, 0], [0, -200]] }] }, comfort: { bonus: 'on' }, game: {}, hud: { showNotice: (t) => said.push(t), setCash() {} },
    town: { update: async (a) => { kept.push(a); return recordStunt({}, a); } }, driftChain: { view: () => null } };
  const play = new DrivePlay(r);
  const fly = (hit) => {
    const v = { kind: 'car', id: 'x', x: 0, z: 0, y: 0, speed: 25, lat: 0, heading: 0, air: 1, boost: 0, cleanly: true, health: 100 };
    play.reset();
    for (let i = 0; i < 90; i++) { v.z -= .4; v.air = i < 40 ? 1 : 0; play.step(v, 1 / 60, [], hit && i === 50 ? [{ kind: 'building', speed: 9 }] : []); }
    return v;
  };
  const v = fly(false);
  await new Promise((done) => setTimeout(done));
  assert.equal(kept.length, 1);
  assert.ok(kept[0].type === 'stunt' && Math.abs(kept[0].metres - 16) < .5 && kept[0].clean);
  assert.match(said[0], /^New stunt jump · Test Street · 5\d ft in 0\.7 s · clean landing · \+\$\d+$/);
  assert.ok(v.boost > .4);
  fly(true);
  r.comfort.bonus = 'off';
  fly(false);
  assert.equal(kept.length, 1);
  assert.equal(play.view(), null);
});

test('every listed crest is on a street and throws a coupe into the air, and it lands on its wheels', async () => {
  const world = await loadCityWorld(new URL('../../public/golf/data2/', import.meta.url).href, null, async (p) => new Response(await readFile(new URL(p))));
  const { roads } = world.course;
  for (const spot of SPOTS) {
    assert.ok(streetNear(roads, ...spot.at), `${spot.id} is on a street`);
    assert.equal(stuntName(spot.id, roads), spot.name);
    assert.deepEqual(placeAt(spot.id), spot.at);
    // Along the street through it, both ways.
    let way = null, near = 25;
    for (const r of roads) for (let i = 1; r.name && i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, l = Math.hypot(dx, dz);
      if (l < 1) continue;
      const t = Math.max(0, Math.min(l, ((spot.at[0] - ax) * dx + (spot.at[1] - az) * dz) / l)), px = ax + dx / l * t, pz = az + dz / l * t;
      const d = Math.hypot(px - spot.at[0], pz - spot.at[1]);
      if (d < near) { near = d; way = [px, pz, dx / l, dz / l]; }
    }
    let best = { time: 0, metres: 0 };
    for (const s of [1, -1]) for (const mph of [62, 100]) {
      const [px, pz, wx, wz] = [way[0], way[1], way[2] * s, way[3] * s];
      const v = newVehicle('coupe', [px - wx * 75, pz - wz * 75], Math.atan2(wx, -wz), { id: 'x' });
      v.y = world.heightAt(v.x, v.z);
      v.speed = mph * MPH;
      let from = null, time = 0;
      for (let i = 0; i < 60 * 5 && !v.wrecked; i++) {
        // Hold the line of the street.
        const across = (v.x - px) * -wz + (v.z - pz) * wx, off = Math.atan2(wx, -wz) - v.heading;
        vehicleStep(v, { throttle: v.speed < mph * MPH ? 1 : 0, steer: Math.max(-1, Math.min(1, 4 * Math.atan2(Math.sin(off), Math.cos(off)) - .25 * across)) }, world, 1 / 60, { assist: true });
        if (v.air > 0) { from ??= [v.x, v.z]; time += 1 / 60; } else if (from) {
          const metres = Math.hypot(v.x - from[0], v.z - from[1]);
          if (Math.hypot(from[0] - spot.at[0], from[1] - spot.at[1]) < JUMP.place && time > best.time && v.health > 60 && !v.tip) best = { time, metres };
          from = null; time = 0;
        }
      }
    }
    assert.ok(isJump(best.time, best.metres), `${spot.id}: ${best.time.toFixed(2)} s, ${best.metres.toFixed(0)} m`);
  }
});
