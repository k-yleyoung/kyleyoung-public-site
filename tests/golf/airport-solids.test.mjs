// Aircraft on the ground are solid to cars and to people on foot (airport-solids.js through airport-life.js), and the
// country roads out to the airport have no lidar notches left where creeks cross them (road-culverts.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLEET, aircraft } from '../../public/golf/js/airshow-fleet.js';
import { SOLID, SOLID_PARTS, placeSolids, ramDamage, solidOwner, solidsNear } from '../../public/golf/js/airport-solids.js';
import { local } from '../../public/golf/js/airport-ground-roll.js';
import { AirportLife, frameHealth } from '../../public/golf/js/airport-life.js';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { AVATAR, avatarStep, newAvatar } from '../../public/golf/js/avatar.js';
import { CULVERT, culvertFills, fillRoadNotches } from '../../public/golf/js/road-culverts.js';
import { flatWorld } from './physics-helpers.mjs';

const pool = () => Object.assign([], { n: 0 });
const distToBox = (b, x, z) => {
  const fx = Math.sin(b.heading), fz = -Math.cos(b.heading), dx = x - b.x, dz = z - b.z;
  return Math.hypot(Math.max(0, Math.abs(dx * fx + dz * fz) - b.length / 2), Math.max(0, Math.abs(-dx * fz + dz * fx) - b.width / 2));
};

test('every fleet model is covered to head height by its solids, placed in the world frame', () => {
  for (const spec of FLEET) {
    const parts = SOLID_PARTS[spec.id];
    assert.ok(parts?.length, spec.id);
    // the boxes follow the aircraft: the fuselage centre sits where the model frame puts it
    const list = [], p = pool();
    placeSolids(list, p, 'x', spec.id, 100, 200, 0.7, 240);
    assert.equal(list.length, parts.length);
    const [right, aft] = parts[0];
    const [x, z] = local(100, 200, 0.7, right, aft);
    assert.ok(Math.hypot(list[0].x - x, list[0].z - z) < 1e-9 && list[0].heading === 0.7);
    for (const o of list) assert.ok(o.protected && o.bottom >= o.y && o.top > o.bottom && o.id.startsWith('plane:x:'));
    // every bit of the parked model below head height is inside a box (half a metre of slack)
    const m = aircraft(spec, true);
    m.update?.(0, 0, 0, true);
    m.root.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    let low = 0, outside = 0;
    m.root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (v.y > SOLID.head) continue;
        low++;
        if (!parts.some(([cx, cz, hw, hl, bottom]) => v.y >= bottom - 0.2 && Math.abs(v.x - cx) <= hw + 0.5 && Math.abs(v.z - cz) <= hl + 0.5)) outside++;
      }
    });
    assert.ok(low > 20 && outside === 0, `${spec.id}: ${outside} of ${low} low vertices outside the solids`);
  }
  assert.equal(solidOwner('plane:twin#3:0'), 'twin#3');
  assert.equal(solidOwner('plane:air:12:4'), 'air:12');
  assert.equal(solidOwner('park:12'), null);
  assert.equal(ramDamage(2), 0);
  assert.ok(ramDamage(10) > 0 && ramDamage(20) > ramDamage(10) && ramDamage(20, 9000) > ramDamage(20));
});

test('a car driven into a parked airliner stops against the fuselage and takes the crash; a walker cannot pass', () => {
  const world = flatWorld();
  const list = [], p = pool();
  // a Meridian lying east-west 40 m north of the car; the car comes in behind its wing, at the rear fuselage
  placeSolids(list, p, 'test#1', 'twin', 0, -40, Math.PI / 2, 10);
  const car = newVehicle('car', [-10, 0], 0, { id: 'park:test-car' });
  car.speed = 16;
  const others = solidsNear(list, car.x, car.z, VEHICLES.car.height, []);
  assert.ok(others.length && others.every((o) => o.bottom - o.y < VEHICLES.car.height), 'only what a car can reach');
  assert.ok(solidsNear(list, car.x, car.z, VEHICLES.truck.height, []).length > others.length, 'a truck also meets the wings');
  const hits = [];
  let nearest = Infinity;
  for (let t = 0; t < 4; t += 1 / 60) {
    hits.push(...vehicleStep(car, { throttle: 1 }, world, 1 / 60, { others }).hits);
    nearest = Math.min(nearest, car.z);
  }
  const edge = -40 + 2.0 + VEHICLES.car.length / 2;
  assert.ok(nearest > edge - 0.3, `car centre reached ${nearest.toFixed(2)}, fuselage edge plus half a car is ${edge}`);
  const hit = hits.find((h) => h.kind === 'vehicle' && solidOwner(h.id) === 'test#1');
  assert.ok(hit && hit.speed > 10, 'the crash is reported against the aircraft');
  assert.ok(car.health < VEHICLES.car.health, 'the car is damaged');
  assert.ok(ramDamage(hit.speed, VEHICLES.car.mass) > 20, 'and so is the aircraft');

  // on foot: walking at the fuselage from 8 m out stops at its side
  const floor = { floorAt: () => 10, waterAt: () => null, inBounds: () => true };
  const env = { ...floor, blocked: (x, z, r, y) => list.some((o) => o.bottom - o.y < SOLID.head && (y ?? 10) < o.top - 0.15 && distToBox(o, x, z) < r) };
  const a = newAvatar([-10, -32], 0, env, 10);
  for (let t = 0; t < 4; t += 1 / 60) avatarStep(a, { move: [0, -1], run: true }, env, 1 / 60);
  assert.ok(a.z > -40 + 2.0 + AVATAR.radius - 0.05 && a.z < -36, `walker stopped at ${a.z.toFixed(2)}`);
});

test('parked, taxiing and wrecked aircraft are solid in the living airport; rams damage and wreck them', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.5, 7000);
  camera.position.set(5150, 260, 3400);
  camera.lookAt(5150, 240, 3000);
  const calls = [];
  const vehicles = new Map([['park:ram', { id: 'park:ram', kind: 'car' }]]);
  const r = {
    scene, camera, time: 0, paused: false, player: { x: 5180, z: 3420, mode: 'vehicle' }, playerId: 'me', heatState: { value: 0, level: 0, quiet: 0 },
    world: { terrainHeightAt: () => 240, heightAt: () => 240, buildingAt: () => null, course: { destructibles: [] }, surfaceAt: () => 0, inBounds: () => true },
    game: { sound: null }, hud: { toast: () => {} }, renderer: null, focusXZ: () => [5180, 3420], myVehicle: () => null, vehicles,
    blaze: { pourAt: (...a) => calls.push(['pour', ...a]), igniteAt: (...a) => calls.push(['ignite', ...a]) },
    reportHeat: (...a) => calls.push(['heat', ...a]), systems: { police: { noteIncident: () => {} } },
  };
  const life = new AirportLife(r, { active: false, state: null, spec: null });
  life.traffic.enabled = false;
  const visitor = life.traffic.spawnDeparture('turboprop', {});
  visitor.wait = 1e9;
  life.step(0.1);
  const owners = new Set(life.solids.map((o) => o.owner));
  for (const f of life.fleet.book.frames) {
    if (Math.abs(f.x - 5180) < 400 && Math.abs(f.z - 3420) < 400) assert.ok(owners.has(f.id), `${f.spec.id} parked is solid`);
  }
  assert.ok(owners.has(`air:${visitor.id}`), 'the visitor on the ramp is solid');
  // handed to a car beside the Meridian, by height; to a walker, only what is under head height
  const twin = life.fleet.book.frames.find((f) => f.spec.id === 'twin');
  const carNear = life.appendOthers({ x: twin.x + 8, z: twin.z, kind: 'car' }, []);
  assert.ok(carNear.some((o) => o.owner === twin.id) && carNear.every((o) => o.bottom - o.y < VEHICLES.car.height));
  const walker = life.footObstacles({ x: twin.x + 3, z: twin.z }, []);
  assert.ok(walker.some((o) => o.owner === twin.id) && walker.every((o) => o.bottom - o.y < SOLID.head));
  assert.ok(life.appendSolids([], (o) => Math.abs(o.x - twin.x) < 45).some((o) => o.owner === twin.id), 'police cars meet it too');

  // a ram dents the airliner; a hard one wrecks the light single, whose wreck is solid and takes no more
  life.rammed({ by: 'me', weapon: 'vehicle', id: `plane:${twin.id}:0`, speed: 12, vehicleId: 'park:ram' });
  assert.ok(life.health.get(twin.id) < frameHealth(twin.spec) && twin.state === 'parked');
  const sky = life.fleet.book.frames.find((f) => f.spec.id === 'sky');
  life.rammed({ by: 'me', weapon: 'vehicle', id: `plane:${sky.id}:0`, speed: 30, vehicleId: 'park:ram' });
  assert.equal(sky.state, 'gone');
  assert.equal(life.wrecks.length, 1);
  assert.ok(calls.some((c) => c[0] === 'heat' && c[1] === 'hitCar') && calls.some((c) => c[0] === 'ignite'));
  r.focusXZ = () => [sky.x, sky.z];
  life.step(0.1);
  const wreck = life.solids.filter((o) => o.owner.startsWith('wreck:'));
  assert.ok(wreck.length && wreck.every((o) => o.top - o.y < SOLID_PARTS.sky[0][5]), 'the wreck is solid, flattened');
  life.rammed({ by: 'me', weapon: 'vehicle', id: wreck[0].id, speed: 30, vehicleId: 'park:ram' });
  assert.equal(life.wrecks.length, 1);
  // the visitor on the ramp: dented by a ram, set alight by a hard one
  const h0 = visitor.health;
  life.rammed({ by: 'me', weapon: 'vehicle', id: `plane:air:${visitor.id}:0`, speed: 10, vehicleId: 'park:ram' });
  assert.ok(visitor.health < h0);
  // nothing from police rams or gunfire events through this path
  const before = life.health.get(twin.id);
  life.rammed({ by: 'police', weapon: 'vehicle', id: `plane:${twin.id}:0`, speed: 30 });
  life.rammed({ by: 'me', weapon: 'rifle', id: `plane:${twin.id}:0`, speed: 30 });
  assert.equal(life.health.get(twin.id), before);
  life.dispose();
});

test('creek notches under country roads are filled to grade; real valleys and the channel beside the road are not', () => {
  // a 3 m V notch 14 m across in an otherwise gentle grade (LIV 238 east of town), sampled every 2 m
  const notch = Array.from({ length: 100 }, (_, i) => 216 + 0.002 * i * 2 - Math.max(0, 3.1 - Math.abs(i * 2 - 100) * 0.45));
  const fill = culvertFills(notch, 2);
  const deepest = fill.reduce((a, b) => Math.max(a, b), 0);
  assert.ok(Math.abs(deepest - 3.1) < 0.15, `filled ${deepest}`);
  for (let i = 0; i < 100; i++) assert.ok(Math.abs(notch[i] + fill[i] - (216 + 0.004 * i)) < 0.2, 'to the grade either side');
  // a broad valley the road follows is left alone, and so is a shallow dip
  const valley = Array.from({ length: 100 }, (_, i) => 216 - 1.8 * Math.exp(-(((i * 2 - 100) / 25) ** 2)));
  assert.equal(culvertFills(valley, 2).reduce((a, b) => Math.max(a, b), 0), 0);
  const dip = Array.from({ length: 100 }, (_, i) => 216 - Math.max(0, 0.5 - Math.abs(i * 2 - 100) * 0.08));
  assert.equal(culvertFills(dip, 2).reduce((a, b) => Math.max(a, b), 0), 0);
  assert.ok(CULVERT.span >= 30 && CULVERT.depth <= 1);

  // on a height grid: a channel running north-south across an east-west road; the road is filled, the channel
  // stays open 15 m either side of it
  const grid = { x0: 0, z0: 0, cell: 2, w: 101, h: 61, offset: 0 }, datum = 200, scale = 0.01;
  const heights = new Uint16Array(grid.w * grid.h);
  const ground = (x) => 16 - Math.max(0, 3 - Math.abs(x - 100) * 0.42);
  for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) heights[j * grid.w + i] = Math.round((ground(i * 2)) / scale);
  const at = (x, z) => datum + scale * heights[Math.round(z / 2) * grid.w + Math.round(x / 2)];
  const road = { id: 7, width: 7, pts: [[10, 60], [190, 60]] };
  const made = fillRoadNotches(heights, grid, datum, scale, [road]);
  assert.equal(made.length, 1);
  assert.ok(Math.abs(made[0].x - 100) < 3 && made[0].road === 7);
  assert.ok(Math.abs(at(100, 60) - 216) < 0.05, `road over the channel at ${at(100, 60)}`);
  assert.ok(Math.abs(at(100, 64) - 216) < 0.05, 'the full carriageway and shoulder');
  assert.ok(at(100, 90) < 213.1 && at(100, 30) < 213.1, 'the channel stays open away from the road');
  assert.deepEqual(fillRoadNotches(heights, grid, datum, scale, [road]), [], 'nothing left to fill');
});
