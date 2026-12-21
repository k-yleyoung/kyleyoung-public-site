import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry } from '../../public/golf/js/ambient-audio.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { Fireflies, fireflyHours } from '../../public/golf/js/fireflies.js';
import { TownBirds, birdGeometry, birdHours, perch } from '../../public/golf/js/town-birds.js';
import { YardLife, mowerAt, yardHash, yardHour, yardPlan, yardSpot } from '../../public/golf/js/yard-life.js';
import { AmbientLife } from '../../public/golf/js/ambient-life.js';

const day = { time: 60, night: 0, twilight: 0, rain: 0, wetness: 0, morning: false, snow: 0 };
const dusk = { ...day, night: 0.42, twilight: 1 };
const night = { ...day, night: 1 };
// Lawns everywhere except a road along z = 0 and a sidewalk at z = 3.
const lawnWorld = {
  surfaceAt: (x, z) => (Math.abs(z) < 2 ? SURFACE.ROAD : Math.abs(z - 3) < 0.8 ? SURFACE.PATH : SURFACE.ROUGH),
  heightAt: () => 100, waterAt: () => false,
};

test('the bird mesh is one small instanced batch with flapping wings', () => {
  const g = birdGeometry();
  assert.ok(g.index.count / 3 <= 24);
  const wing = g.getAttribute('aWing').array;
  assert.ok([...wing].some((v) => v > 0.5) && [...wing].some((v) => v === 0));
  const scene = new THREE.Scene();
  const birds = new TownBirds(scene, lawnWorld, { rng: mulberry(1) });
  assert.equal(scene.children.length, 1);
  assert.equal(birds.mesh.count, 0);
});

test('birds keep to lawns, are out by day, and bats come out at dusk in summer', () => {
  assert.ok(perch(lawnWorld, 0, 20));
  assert.ok(!perch(lawnWorld, 0, 0));
  assert.ok(!perch(lawnWorld, 0, 3) && perch(lawnWorld, 0, 3, true), 'only pigeons on sidewalks');
  assert.ok(birdHours(day).day > 0.9 && birdHours(day).bats === 0);
  assert.ok(birdHours(dusk).bats > 0.5);
  assert.ok(birdHours(night).day < 0.05);
  assert.equal(birdHours({ ...dusk, snow: 0.5 }).bats, 0);
  assert.equal(birdHours({ ...dusk, rain: 0.6 }).bats, 0);
  assert.equal(birdHours({ ...dusk, morning: true }).bats, 0);
});

test('ground flocks gather round the player and burst away when walked at, with a flutter', () => {
  const birds = new TownBirds(null, lawnWorld, { rng: mulberry(7) });
  const focus = { x: 0, z: 40 };
  for (let i = 0; i < 200; i++) birds.update(1 / 30, { focus, weather: day });
  const flock = birds.flocks.find((f) => f.state === 'ground');
  assert.ok(flock, 'a flock landed');
  for (const b of flock.birds) assert.ok(perch(lawnWorld, b.x, b.z));
  assert.ok(birds.mesh.count > 0 && birds.mesh.visible);
  const heard = [];
  // Walk straight at them.
  birds.update(1 / 30, { focus, weather: day, movers: [{ x: flock.x + 2, z: flock.z, speed: 1.4 }], cue: (...a) => heard.push(a) });
  assert.equal(flock.state, 'flushed');
  assert.equal(heard[0][0], 'flutter');
  const y0 = flock.birds[0].y;
  for (let i = 0; i < 30; i++) birds.update(1 / 30, { focus, weather: day });
  assert.ok(flock.birds[0].y > y0 + 2, 'they climb away');
  assert.ok(Math.hypot(flock.birds[0].x - (flock.x + 2), flock.birds[0].z - flock.z) > 4, 'and away from the walker');
});

test('a car flushes birds from further than a walker, and gunfire scatters every flock', () => {
  const birds = new TownBirds(null, lawnWorld, { rng: mulberry(9) });
  const focus = { x: 0, z: 40 };
  for (let i = 0; i < 200; i++) birds.update(1 / 30, { focus, weather: day });
  const ground = birds.flocks.filter((f) => f.state === 'ground');
  assert.ok(ground.length >= 2);
  const f = ground[0];
  const b = f.birds[0];
  birds.update(1 / 30, { focus, weather: day, movers: [{ x: b.x + 11, z: b.z, speed: 0.2 }] });
  assert.equal(f.state, 'ground', 'a person standing 11 m off does not bother them');
  birds.update(1 / 30, { focus, weather: day, movers: [{ x: b.x + 11, z: b.z, speed: 9, vehicle: true }] });
  assert.equal(f.state, 'flushed');
  birds.update(1 / 30, { focus, weather: day, alarm: true });
  assert.ok(birds.flocks.every((x) => x.state !== 'ground'));
  for (let i = 0; i < 60; i++) birds.update(1 / 30, { focus, weather: day });
  assert.equal(birds.flocks.filter((x) => x.state === 'ground').length, 0, 'none land again soon after');
});

test('bird counts stay within the pool and nothing is left behind far from the player', () => {
  const birds = new TownBirds(null, lawnWorld, { rng: mulberry(4), limit: 20 });
  let focus = { x: 0, z: 40 };
  for (let i = 0; i < 3000; i++) {
    focus = { x: i * 0.3, z: 40 };
    birds.update(1 / 30, { focus, weather: i > 1500 ? dusk : day });
    assert.ok(birds.mesh.count <= 20);
  }
  for (const b of birds.birds) if (b.mode !== 'off') assert.ok(Math.hypot(b.x - focus.x, b.z - focus.z) < 160);
  assert.ok(birds.stats().bat > 0, 'bats at dusk');
});

test('fireflies glow over lawns from dusk into the night, never by day, in rain or in winter', () => {
  assert.equal(fireflyHours(day), 0);
  assert.ok(fireflyHours(dusk) > 0.5);
  assert.ok(fireflyHours(night) > 0.5);
  assert.equal(fireflyHours({ ...dusk, rain: 0.5 }), 0);
  assert.equal(fireflyHours({ ...dusk, snow: 0.5 }), 0);
  assert.equal(fireflyHours({ ...dusk, morning: true }), 0);
  const flies = new Fireflies(new THREE.Scene(), lawnWorld, { rng: mulberry(2), count: 40 });
  flies.update(1 / 30, { focus: { x: 0, z: 30 }, weather: day });
  assert.equal(flies.mesh.visible, false);
  for (let i = 0; i < 20; i++) flies.update(1 / 30, { focus: { x: 0, z: 30 }, eye: { yaw: Math.PI }, weather: dusk });
  assert.ok(flies.mesh.visible);
  const a = flies.anchors.array;
  let placed = 0;
  for (let i = 0; i < 40; i++) {
    if (!flies.placed[i]) continue;
    placed++;
    assert.equal(lawnWorld.surfaceAt(a[i * 4], a[i * 4 + 2]), SURFACE.ROUGH);
    assert.ok(a[i * 4 + 1] > 100.2 && a[i * 4 + 1] < 102.3);
  }
  assert.ok(placed > 30);
});

test('who is out in a yard is the same for everyone in the room and changes every two game hours', () => {
  assert.equal(yardHash(12345, 3), yardHash(12345, 3));
  assert.notEqual(yardHash(12345, 3), yardHash(12345, 4));
  assert.equal(yardHour(day), 'midday');
  assert.equal(yardHour({ ...dusk }), 'evening');
  assert.equal(yardHour({ ...dusk, morning: true }), 'morning');
  assert.equal(yardHour(night), 'night');
  let out = 0, mow = 0, chairs = 0;
  for (let id = 1; id <= 4000; id++) {
    const plan = yardPlan(id, 5, day);
    if (plan) { out++; if (plan.act === 'mow') mow++; }
    if (yardPlan(id, 5, dusk)?.act === 'chair') chairs++;
    assert.deepEqual(yardPlan(id, 5, day), yardPlan(id, 5, day));
  }
  assert.ok(out > 150 && out < 450, `${out} of 4000 houses have someone out`);
  assert.ok(mow > 30);
  assert.ok(chairs > 100, 'summer evenings in lawn chairs');
  for (let id = 1; id <= 2000; id++) {
    assert.equal(yardPlan(id, 5, { ...day, rain: 0.6 }), null, 'nobody out in the rain');
    assert.notEqual(yardPlan(id, 5, { ...day, wetness: 0.6 })?.act, 'mow', 'no mowing a wet lawn');
    assert.notEqual(yardPlan(id, 5, night)?.act, 'mow');
  }
});

test('yard activities stay on the front lawn and mowers stripe it', () => {
  // A door at (0, 10) facing south (+z, outward heading PI) toward the street at z = 0? Put the street north instead.
  const door = [0, 10, Math.PI]; // outward: [sin PI, -cos PI] = [0, 1] -> lawn toward +z
  const spot = yardSpot(lawnWorld, door, { act: 'mow', hash: 5 });
  assert.ok(spot);
  const seen = new Set();
  for (let t = 0; t < 120; t += 0.5) {
    const at = mowerAt(spot, t);
    assert.equal(lawnWorld.surfaceAt(at.x, at.z), SURFACE.ROUGH);
    assert.ok(at.z > 10 + 3 && at.z < 10 + 8, 'between the house and the street');
    seen.add(Math.round((at.z - 10) / 0.55));
  }
  assert.ok(seen.size >= 5, 'row after row');
  for (const act of ['garden', 'chair', 'stand']) {
    const s = yardSpot(lawnWorld, door, { act, hash: 77 });
    assert.ok(s && lawnWorld.surfaceAt(s.x, s.z) === SURFACE.ROUGH, act);
  }
  // A door facing the road directly has no lawn to mow.
  assert.equal(yardSpot(lawnWorld, [0, 2.5, 0], { act: 'mow', hash: 5 }), null);
});

function yardScene(weather = dusk) {
  const doors = Array.from({ length: 60 }, (_, i) => ({ b: { id: 1000 + i, kind: 'house' }, x: i * 18, z: 10, heading: 0, exit: [i * 18, 10, Math.PI] }));
  const scene = new THREE.Scene();
  const yards = new YardLife(scene, lawnWorld, doors);
  const added = [];
  const people = { add: (s) => added.push(s) };
  return { yards, people, added, scene, weather };
}

test('residents are drawn through the shared crowd batch, wave at a neighbour and go inside at a drawn gun', () => {
  const { yards, people, added } = yardScene();
  const focus = { x: 300, z: 20 };
  let weather = dusk;
  for (let slot = 0; slot < 60 && !yards.residents.size; slot++) {
    weather = { ...dusk, time: slot * 80 + 1 };
    yards.update(0.6, { focus, player: { x: 300, z: 20, mode: 'foot' }, weather });
  }
  yards.draw(people, 10, focus);
  assert.ok(added.length > 0 && added.length <= 10, `${added.length} out`);
  for (const s of added) {
    assert.ok(Number.isInteger(s.id) && s.id >= 1_600_000_000 && s.civilian);
    assert.ok(Math.hypot(s.x - focus.x, s.z - focus.z) < 70);
  }
  const r = [...yards.residents.values()][0];
  yards.update(0.1, { focus, player: { x: r.x + 3, z: r.z, mode: 'foot' }, weather });
  for (let i = 0; i < 12; i++) yards.update(0.1, { focus, player: { x: r.x + 3, z: r.z, mode: 'foot' }, weather });
  assert.ok(r.greet > 0.3, 'a wave');
  yards.update(0.1, { focus, player: { x: r.x + 3, z: r.z, mode: 'foot', armed: true }, weather });
  assert.equal(r.state, 'leaving');
  for (let i = 0; i < 60; i++) yards.update(0.1, { focus, player: { x: r.x + 3, z: r.z, mode: 'foot', armed: true }, weather });
  assert.ok(![...yards.residents.values()].includes(r), 'gone indoors');
  added.length = 0;
  yards.update(0.6, { focus, player: { x: 300, z: 20, mode: 'foot' }, weather });
  yards.draw(people, 20, focus);
  assert.ok(!added.some((s) => s.id === r.id), 'and stays in for the rest of the slot');
});

test('mowers sound where they are and nobody mows at night', () => {
  let found = null;
  for (let slot = 0; slot < 40 && !found; slot++) {
    const { yards, people } = yardScene();
    const weather = { ...day, time: slot * 80 + 1 };
    for (let x = 0; x < 1080 && !found; x += 60) {
      yards.update(0.6, { focus: { x, z: 20 }, weather });
      const sources = yards.draw(people, 5, { x, z: 20 });
      if (sources.length) found = { sources, yards };
    }
  }
  assert.ok(found, 'someone mows on a dry summer day');
  assert.equal(found.sources[0].kind, 'mower');
  assert.ok(found.yards.mowers.count > 0);
  const { yards, people } = yardScene();
  for (let x = 0; x < 1080; x += 60) {
    yards.update(0.6, { focus: { x, z: 20 }, weather: night });
    assert.equal(yards.draw(people, 5, { x, z: 20 }).length, 0);
  }
});

test('ambient life hooks onto the draw-people seam and adds a few small draw calls at most', () => {
  const handlers = new Map();
  const scene = new THREE.Scene();
  const roam = {
    tier: 'medium', scene, world: lawnWorld, doors: [], time: 0, player: { mode: 'foot', x: 0, z: 40 }, avatar: { vx: 0, vz: 0 },
    camera: { position: new THREE.Vector3(0, 2, 45) }, cam: { yaw: 0 }, visibleWeather: dusk, systems: { traffic: { cars: [] }, peds: { peds: [] } },
    focusXZ: () => [0, 40], myVehicle: () => null, loadout: { holstered: true, weapon: 'fist' }, game: { sound: null },
    on(name, fn) { handlers.set(name, fn); },
  };
  const life = new AmbientLife(roam);
  assert.ok(handlers.has('draw-people'));
  const added = [];
  for (let i = 0; i < 90; i++) { roam.time += 1 / 30; handlers.get('draw-people')({ add: (s) => added.push(s) }); }
  const meshes = scene.children.filter((c) => c.isMesh);
  assert.equal(scene.children.length, 6, 'birds, fireflies, chairs, mowers, dogs, leads');
  assert.ok(scene.children.filter((m) => m.visible).length <= 4);
  assert.ok(life.fireflies.mesh.visible, 'fireflies at dusk');
  roam.player.mode = 'interior';
  handlers.get('draw-people')({ add: () => {} });
  assert.equal(life.fireflies.mesh.visible, false);
});

test('about one walker in six away from downtown has a dog on a lead, the same dog for everyone', async () => {
  const { DogWalkers, walksDog, dogGeometry, BREEDS } = await import('../../public/golf/js/dog-walkers.js');
  let dogs = 0;
  for (let id = 1; id <= 3000; id++) if (walksDog({ id, x: 0, z: 40, state: 'walk' }, day)) dogs++;
  assert.ok(dogs > 350 && dogs < 650, `${dogs} of 3000`);
  const owner = Array.from({ length: 200 }, (_, i) => i + 1).find((id) => walksDog({ id, x: 0, z: 40, state: 'walk' }, day));
  assert.equal(walksDog({ id: owner, x: 232, z: 1650, state: 'walk' }, day), false, 'no dogs on the downtown sidewalks');
  assert.equal(walksDog({ id: owner, x: 0, z: 40, state: 'walk' }, { ...day, rain: 0.6 }), false);
  assert.equal(walksDog({ id: owner, x: 0, z: 40, state: 'down' }, day), false);
  const g = dogGeometry();
  assert.ok(g.getAttribute('position').count <= 11 * 36);
  assert.ok(BREEDS.length >= 5);

  const scene = new THREE.Scene();
  const walkers = new DogWalkers(scene, lawnWorld, { limit: 4 });
  assert.equal(scene.children.length, 2, 'dogs and leads');
  const ped = { id: owner, x: 0, z: 40, heading: Math.PI / 2, state: 'walk' };
  const others = Array.from({ length: 400 }, (_, i) => ({ id: 1000 + i, x: (i % 20) * 3, z: 30 + (i % 7), heading: 0, state: 'walk' }));
  for (let i = 0; i < 90; i++) {
    ped.x += 1.3 / 30;
    assert.ok(walkers.update(1 / 30, { focus: { x: 0, z: 40 }, peds: [ped, ...others], weather: day }) <= 4);
  }
  const dog = walkers.dogs.get(owner);
  assert.ok(dog, 'the owner keeps their dog');
  assert.ok(Math.hypot(dog.x - ped.x, dog.z - ped.z) < 1.4, 'at heel');
  assert.ok(Math.abs(Math.atan2(Math.sin(dog.heading - ped.heading), Math.cos(dog.heading - ped.heading))) < 0.5, 'walking the same way');
  assert.ok(walkers.mesh.visible && walkers.leads.visible);
  // The owner walks out of range: the dog goes with them.
  ped.x = 500;
  walkers.update(1 / 30, { focus: { x: 0, z: 40 }, peds: [ped], weather: day });
  assert.equal(walkers.dogs.size, 0);
  assert.equal(walkers.mesh.visible, false);
});
