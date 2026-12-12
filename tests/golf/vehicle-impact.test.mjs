import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, overlaps, vehicleStep } from '../../public/golf/js/vehicle.js';
import { resolveImpact } from '../../public/golf/js/vehicle-impact.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { packVehicle, unpackVehicle } from '../../public/golf/js/roam-sync.js';
import { seeded } from './drive-helpers.mjs';
import { paintedWorld, building, rect, footprintProblem } from './vehicle-helpers.mjs';

const road = paintedWorld();
const wall = (finish = 'brick') => paintedWorld({
  buildings: [{ ...building(rect(-22, -16, 22, -8), 6, 'wall'), style: { wall: finish } }],
});
const hz = 1 / 60;
const east = Math.PI / 2;
const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b);

function driveToHit(v, world, other) {
  for (let i = 0; i < 90; i++) {
    const { hits } = vehicleStep(v, {}, world, hz, other ? { others: [other] } : {});
    if (hits.length) return hits[0];
  }
  assert.fail('No collision detected');
}

function pair(offset, heading = 0, kind = 'car', speed = 18) {
  const a = newVehicle('car', [offset, 0], 0, { id: 'a' });
  const b = newVehicle(kind, [0, -6], heading, { id: 'b' });
  b.y = road.heightAt(b.x, b.z);
  a.speed = speed;
  const hit = driveToHit(a, road, b);
  return { a, b, hit };
}

test('a straight contact is centred on the bumper, including on oblique building raster edges', () => {
  for (const angle of [0, .3, .6, 1.2, 1.4, 2.6, 3.7, 4.4, 5.98]) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = (across, along) => [across*c + along*s, across*s - along*c];
    const poly = [p(-8,8), p(8,8), p(8,10), p(-8,10)];
    const world = paintedWorld({ buildings: [{ ...building(poly, 6, 'shop'), style: { wall: 'metal' } }] });
    const v = newVehicle('car', [0,0], angle);
    v.speed = 10;
    const hit = driveToHit(v, world);
    assert.equal(hit.material, 'metal');
    assert.equal(hit.id, 'shop');
    near(hit.nx, -s);
    near(hit.nz, c);
    near(hit.x*c + hit.z*s, 0);
    near(hit.x*s - hit.z*c, 8, .4);
    near(hit.scrape, 0);
    near(hit.absorbed, hit.speed);
    near(v.crashYaw, 0);
    near(v.lat, 0);
    assert.ok(v.speed < 0 && v.pitch < 0);
    assert.equal(footprintProblem(world, v.x, v.z, v.heading, 4.6, 1.8), null);
  }
});

test('low speed parking taps, ordinary crashes and severe impacts have distinct consequences', () => {
  const w = wall();
  function impact(speed) {
    const v = newVehicle('car', [0,-5.65], speed < 0 ? Math.PI : 0);
    v.speed = speed;
    driveToHit(v, w);
    return v;
  }
  const tap = impact(2);
  assert.equal(tap.health, 100);
  assert.equal(tap.damageZone, undefined);
  const town = impact(10);
  assert.ok(town.health > 92 && town.health < 95);
  assert.ok(town.damageZone.front > .15 && !town.damageZone.left && !town.damageZone.rear);
  const reverse = impact(-7);
  assert.ok(reverse.damageZone.rear > 0 && !reverse.damageZone.front);
  assert.ok(reverse.pitch > 0);
  assert.ok(impact(15).health > 65);
  assert.ok(impact(20).wrecked);
  const health = town.health;
  for (let i = 0; i < 240; i++) vehicleStep(town, { throttle: .08 }, w, hz);
  near(town.health, health);
  assert.equal(town.impactMotion, undefined);
  near(town.pitch, 0);
  near(town.roll, 0);
  town.health = VEHICLES.car.health;
  vehicleStep(town, {}, w, hz);
  assert.equal(town.damageZone, undefined);
});

test('rigid masonry, timber, metal and a trunk differ in rebound and panel damage', () => {
  const materials = new Map();
  for (const [surface, w] of [['masonry',wall()], ['timber',wall('siding')], ['metal',wall('metal')],
    ['bark',paintedWorld({ trees: [[0,-8.246,11,3]] })]]) {
    const v = newVehicle('car', [0,-5.65]);
    v.speed = 14;
    const hit = driveToHit(v,w);
    assert.equal(hit.material, surface);
    near(hit.z, -8, .01);
    materials.set(surface, v);
  }
  assert.ok(materials.get('timber').health > materials.get('metal').health);
  assert.ok(materials.get('metal').health > materials.get('masonry').health);
  assert.ok(materials.get('masonry').health > materials.get('bark').health);
  assert.ok(materials.get('metal').speed < materials.get('masonry').speed);
});

test('opposite offsets mirror the rotation, suspension and dented panels of both cars', () => {
  const left = pair(-1.65), right = pair(1.65), centered = pair(0);
  near(centered.a.crashYaw, 0);
  near(centered.b.crashYaw, 0);
  near(centered.a.health, centered.b.health);
  near(centered.hit.absorbed, centered.hit.speed / 2);
  near(centered.hit.x, 0);
  near(centered.hit.z, -3.7, .01);
  assert.ok(right.a.damageZone.left && !right.a.damageZone.right);
  assert.ok(right.b.damageZone.right && !right.b.damageZone.left);
  near(right.hit.x, .825, .01);
  for (const side of ['a','b']) {
    const a = left[side], b = right[side];
    assert.ok(Math.abs(a.crashYaw) > .75);
    near(a.crashYaw, -b.crashYaw);
    near(a.lat, -b.lat);
    near(a.roll, -b.roll);
    near(a.damageZone.left, b.damageZone.right);
    near(a.health, b.health);
    assert.ok(unpackVehicle(packVehicle(a), bounds));
  }
  for (let i = 0; i < 180; i++) {
    vehicleStep(right.a, {}, road, hz, { others: [right.b] });
    vehicleStep(right.b, {}, road, hz, { others: [right.a] });
    assert.ok(!overlaps(right.a, right.b));
  }
  for (const v of [right.a,right.b]) {
    assert.ok(Math.abs(v.heading) > .1);
    near(v.crashYaw, 0);
    near(v.lat, 0);
    assert.equal(v.impactMotion, undefined);
  }
});

test('a broadside moves the struck vehicle laterally and rotates it only when off centre', () => {
  const straight = pair(0,east);
  assert.ok(straight.b.damageZone.right > 0 && !straight.b.damageZone.rear);
  near(straight.b.speed, 0);
  near(straight.b.crashYaw, 0);
  const start = straight.b.z;
  vehicleStep(straight.b, {}, road, .2);
  assert.ok(straight.b.z < start - 1.5);
  assert.ok(straight.b.roll > 0);
  const nose = pair(.7,east), tail = pair(-.7,east);
  assert.ok(nose.b.crashYaw < -2 && tail.b.crashYaw > 2);
  near(nose.b.crashYaw, -tail.b.crashYaw);
});

test('a glancing scrape preserves travel along the wall, and reports its actual slip speed', () => {
  const w = wall(), v = newVehicle('car', [0,-5], 1.2);
  v.speed = 20;
  const hit = driveToHit(v,w);
  assert.ok(hit.scrape > 17 && hit.speed < 8 && hit.absorbed < hit.speed);
  assert.ok(v.speed > 15 && v.health > 98 && v.crashYaw > 1);
  for (let i = 0; i < 90; i++) {
    vehicleStep(v, {}, w, hz);
    assert.equal(footprintProblem(w, v.x, v.z, v.heading, 4.6, 1.8), null);
  }
});

test('countersteering catches a spin and wet pavement takes longer to settle', () => {
  function spin(steer, wetness, dt = hz) {
    const v = newVehicle('car', [0,0]);
    v.speed = 16;
    v.crashYaw = 2.8;
    for (let i = 0; i < Math.round(.3 / dt); i++) vehicleStep(v, { steer }, road, dt, { wetness });
    return v;
  }
  const dry = spin(0,0), wet = spin(0,1), caught = spin(-1,0);
  assert.ok(wet.crashYaw > dry.crashYaw && dry.crashYaw > caught.crashYaw);
  assert.ok(Math.abs(caught.lat) < Math.abs(dry.lat));
  const coarse = spin(0,1,.1);
  for (const key of ['x','z','heading','speed','lat','crashYaw']) near(coarse[key], wet[key]);
});

test('the rigid body solver preserves linear momentum and never adds kinetic energy', () => {
  const rng = seeded(9854);
  function sample(z) {
    const v = newVehicle(['car','truck','suv','pickup','rally'][Math.floor(rng()*5)], [0,z], rng()*Math.PI*2);
    v.speed = 40*rng();
    v.lat = 25*rng()-12.5;
    v.crashYaw = 4*rng()-2;
    return v;
  }
  function motion(a,b) {
    let x = 0, z = 0, energy = 0;
    for (const v of [a,b]) {
      const s = VEHICLES[v.kind], c = Math.cos(v.heading), d = Math.sin(v.heading);
      x += s.mass * (v.speed*d + v.lat*c);
      z += s.mass * (-v.speed*c + v.lat*d);
      energy += .5*s.mass*(v.speed**2 + v.lat**2 + v.crashYaw**2*(s.length**2+s.width**2)/12);
    }
    return { x, z, energy };
  }
  let count = 0;
  for (let i = 0; i < 1000; i++) {
    const a = sample(2), b = sample(-2);
    const contact = { x: rng()*2-1, z: 0, nx: 0, nz: 1, material: 'vehicle', other: b };
    const before = motion(a,b);
    const hit = resolveImpact(a, VEHICLES[a.kind], contact, VEHICLES[b.kind], 0);
    if (hit) count++;
    const after = motion(a,b);
    near(before.x, after.x);
    near(before.z, after.z);
    assert.ok(after.energy <= before.energy + 1e-6);
  }
  assert.ok(count > 400);
});

test('a protected vehicle never receives impulses, body motion, or damage', () => {
  const v = newVehicle('car', [.65,0]);
  const other = newVehicle('cart', [0,-5]);
  other.y = road.heightAt(0,-5);
  other.protected = true;
  v.speed = 12;
  Object.freeze(other);
  const hit = driveToHit(v,road,other);
  assert.ok(hit.absorbed > 8);
  assert.equal(other.health, VEHICLES.cart.health);
  assert.ok(!overlaps(v,other));
});

test('lane traffic deflects, eases back to its route and retains a legal host snapshot', () => {
  const lanes = buildLanes([{ id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4,
    oneway: false, turnLane: false, pts: [[0,100],[0,-100]], a: -1, b: -1 }], [], bounds);
  const options = { rng: seeded(41), maxCars: 0, roadHeight: () => road.heightAt(0,0) };
  const traffic = new Traffic(lanes,options);
  const car = traffic._newCar(lanes[0],100,0);
  const x = car.x;
  const v = newVehicle('car', [x-6,car.z-1], east, { id: 'a' });
  v.speed = 15;
  driveToHit(v,road,car);
  assert.ok(car.speed >= 0 && car.lat > 1);
  traffic.step(.2);
  assert.ok(car.x > x+.2 && car.x < x+.5 && car.heading > 0);
  const handoff = new Traffic(lanes,options);
  assert.ok(handoff.applySnapshot(traffic.snapshot(),traffic.time));
  assert.deepEqual(handoff.snapshot(),traffic.snapshot());
  for (let i = 0; i < 15; i++) {
    car.lat = 5;
    car.crashYaw = 1.3;
    traffic.step(.05);
    const reach = Math.abs(car.x-x) + .5*(Math.abs(Math.sin(car.heading))*car.length + car.width);
    assert.ok(reach < 1.75);
  }
  for (let i = 0; i < 30; i++) traffic.step(.1);
  near(car.x,x);
  near(car.heading,0);
  near(car.lat,0);
  near(car.crashYaw,0);
});

test('a queue transmits a diminishing impulse without overlap or repeated damage at rest', () => {
  const cars = [0,-5.2,-10.4,-15.6].map((z,id) => newVehicle('car',[0,z],0,{id}));
  for (const v of cars) vehicleStep(v,{},road,hz);
  cars[0].speed = 18;
  const arrivals = new Map();
  for (let i = 0; i < 240; i++) {
    for (const v of cars) {
      const { hits } = vehicleStep(v,{},road,hz,{ others: cars });
      for (const hit of hits) if (!arrivals.has(hit.id)) arrivals.set(hit.id,hit.speed);
      for (const o of cars) if (v !== o) assert.ok(!overlaps(v,o));
    }
  }
  assert.ok(arrivals.get(1) > arrivals.get(2) && arrivals.get(2) > arrivals.get(3));
  assert.ok(cars[1].damageZone.front > 0 && cars[1].damageZone.rear > 0);
  assert.ok(cars[3].z < -25);
  for (const v of cars) assert.ok(v.health > 90 && Math.abs(v.crashYaw) < .005);
});
