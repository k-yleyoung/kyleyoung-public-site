import test from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { Mesher, VehicleViews, vehicleGeometry, vehicleWheelMounts, closeWheel } from '../../public/golf/js/vehicles-view.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { buildCarBody, carVariant, CAR_VARIANTS, BODY_VARIANTS, CAR_EXTRAS, CAR_PANE } from '../../public/golf/js/car-body.js';

const VARIANTS = Object.entries(CAR_VARIANTS).flatMap(([kind, list]) => list.map(([name]) => [kind, name]));
// Every body this module draws: the road models, the box truck and the semi.
const BODIES = [...Object.entries(BODY_VARIANTS).flatMap(([kind, list]) => list.map(([name]) => [kind, name])),
  ...Object.entries(CAR_EXTRAS).flatMap(([kind, list]) => list.map((name) => [kind, name]))];
const LENS = { head: [0.24, 0.28, 0.31], tail: [0.33, 0.025, 0.034], reverse: [0.214, 0.229, 0.236], stop: [0.185, 0.018, 0.026] };
const BUDGET = { near: 6100, mid: 2600, far: 540 };

function lensCounts(m) {
  const out = { head: 0, tail: 0, reverse: 0, stop: 0 };
  for (let i = 0; i < m.c.length; i += 3) {
    for (const [k, c] of Object.entries(LENS)) if (m.c[i] === c[0] && m.c[i + 1] === c[1] && m.c[i + 2] === c[2]) out[k]++;
  }
  return out;
}

test('every road model builds finite, budgeted bodies at real size with one lamp group per lens at distance', () => {
  for (const [kind, name] of BODIES) {
    for (const lod of ['near', 'mid', 'far']) {
      const m = new Mesher();
      const meta = buildCarBody(m, name, lod);
      const lens = lensCounts(m);
      const g = m.build();
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      const tris = g.attributes.position.count / 3;
      const label = `${kind}/${name}/${lod}`;
      assert.ok(tris < BUDGET[lod], `${label} ${tris} triangles`);
      assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite), label);
      assert.ok(-min.z <= meta.L / 2 + 0.06 && max.z <= meta.L / 2 + 0.03, `${label} length`);
      assert.ok(min.y > 0.1, `${label} ground clearance`);
      // Trucks have no centre stop lamp (vehicle.js has no third brake light on them either).
      assert.ok(lens.head >= 12 && lens.tail >= 12 && lens.reverse === 12 && lens.stop === (kind === 'truck' ? 0 : 6), `${label} lenses ${JSON.stringify(lens)}`);
      if (lod === 'far') {
        assert.deepEqual([lens.head, lens.tail], [12, 12], label);
        assert.ok(max.x <= meta.W / 2 + 1e-3 && max.y <= meta.H + 1e-3, `${label} envelope`);
        const door = g.getAttribute('aDoor');
        // Far bodies carry no door tags, except a semi's trailer, which swings at any distance.
        if (name === 'semi') assert.ok(Array.from({ length: door.count }, (_, i) => door.getX(i)).every((id) => id === 0 || id === 9), label);
        else assert.equal(door, undefined, `${label} far bodies carry no door tags`);
      } else assert.ok(g.getAttribute('aDoor'), `${label} door tags`);
      g.dispose();
    }
  }
});

test('road models have real proportions: wheelbase, track and tyre size per type', () => {
  const sizes = Object.fromEntries(VARIANTS.map(([, name]) => {
    const meta = buildCarBody(new Mesher(), name, 'far');
    const [fl, , rl] = meta.wheels;
    return [name, { L: meta.L, W: meta.W, H: meta.H, base: rl[1] - fl[1], r: fl[2], style: meta.wheelStyle }];
  }));
  for (const [name, s] of Object.entries(sizes)) {
    assert.ok(s.base > 2.6 && s.base < 3.75, name + ' wheelbase');
    assert.ok(s.base / s.L > 0.55 && s.base / s.L < 0.65, name + ' overhangs');
  }
  assert.ok(sizes.compact.r < sizes.midsuv.r && sizes.midsuv.r < sizes.crewcab.r && sizes.crewcab.r < sizes.lifted.r, 'tyres grow with the vehicle');
  assert.ok(sizes.lifted.H > sizes.crewcab.H && sizes.crewcab.H > sizes.midsuv.H && sizes.midsuv.H > sizes.midsize.H);
  assert.equal(sizes.sedan2000.style, 'hubcap');
  assert.equal(sizes.lifted.style, 'offroad');
  for (const style of ['hubcap', 'offroad']) {
    const wheel = closeWheel(style);
    assert.ok(wheel.attributes.position.count / 3 <= 1050, style);
    wheel.dispose();
  }
  // The base model fills its kind's footprint; the others are drawn at their own size, which the physics drives.
  for (const [name, length] of [['crewcab', VEHICLES.pickup.length], ['service', 5.85], ['extcab', 5.75], ['van', 5.72]]) {
    const g = vehicleGeometry('pickup', VEHICLES, 'mid', name);
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox.max.z - length / 2) < 0.05, name);
    const wheels = vehicleWheelMounts('pickup', VEHICLES, name);
    assert.equal(wheels.length, 4);
    g.dispose();
  }
});

test('parked and traffic cars spread over the models by id, trims and players keep the base model', () => {
  for (const [kind, list] of Object.entries(CAR_VARIANTS)) {
    const seen = Object.fromEntries(list.map(([n]) => [n, 0]));
    const total = list.reduce((a, [, w]) => a + w, 0);
    for (let i = 0; i < 3000; i++) seen[carVariant(kind, 'traffic:' + i)]++;
    for (const [n, w] of list) assert.ok(Math.abs(seen[n] / 3000 - w / total) < 0.05, `${kind} ${n} share`);
    assert.equal(carVariant(kind, 'park:3'), carVariant(kind, 'park:3'));
    assert.equal(carVariant(kind, 'park:3', null, true), list[0][0]);
    assert.equal(carVariant(kind, 'player-1'), list[0][0]);
    assert.equal(carVariant(kind, 'park:3', list.at(-1)[0]), list.at(-1)[0]);
  }
  assert.equal(carVariant('heli', 'park:1'), null);
});

test('doors hinge at their front edge and panes are tagged for the broken-glass state', () => {
  const g = vehicleGeometry('car', VEHICLES, true);
  const door = g.getAttribute('aDoor'), pos = g.getAttribute('position'), fin = g.getAttribute('aFinish');
  const hinge = new Set(), panes = new Set();
  let driverDoor = 0;
  for (let i = 0; i < door.count; i++) {
    const id = Math.round(door.getX(i));
    if (id === 1) {
      driverDoor++;
      assert.ok(pos.getX(i) < 0 && door.getY(i) < 0, 'driver door is on the left');
      hinge.add(door.getZ(i).toFixed(3));
    }
    const pane = Math.round(door.getW(i)) - 1;
    if (pane >= 0) {
      panes.add(pane);
      if (pane === CAR_PANE.FRONT_LEFT && fin.getX(i) === 2) assert.ok(pos.getX(i) < 0);
    }
  }
  assert.ok(driverDoor > 100, 'the driver door is a real panel');
  assert.equal(hinge.size, 1, 'one hinge line per door');
  for (const p of [CAR_PANE.WINDSCREEN, CAR_PANE.REAR, CAR_PANE.FRONT_LEFT, CAR_PANE.FRONT_RIGHT, CAR_PANE.REAR_LEFT, CAR_PANE.REAR_RIGHT]) assert.ok(panes.has(p), 'pane ' + p);
  g.dispose();
  // Minivan rear doors slide (ids 7 and 8) rather than swing.
  const van = vehicleGeometry('suv', VEHICLES, true, 'minivan');
  const ids = new Set(Array.from({ length: van.getAttribute('aDoor').count }, (_, i) => Math.round(van.getAttribute('aDoor').getX(i))));
  assert.ok(ids.has(7) && ids.has(8) && !ids.has(3) && !ids.has(4));
  van.dispose();
});

test('door swing, broken glass from guns or a thief, and the latest blow reach the instance attributes', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  views.begin({ x: 0, y: 1, z: 0 });
  // Driver door open, guns broke the left window and the windscreen, a thief is half way through the right one.
  views.add({ id: 'a', kind: 'car', x: 2, z: 0, health: 60, maxHealth: 100, doorOpen: 0.6, glassBroken: { left: true, front: true }, glass: { right: 0.5 },
    damageZone: { front: 0.4, rear: 0, left: 0, right: 0 }, lastHit: { x: 0.4, z: 2.2, side: 'front', energy: 3 } });
  views.add({ id: 'b', kind: 'car', x: -3, z: 0, doorOpen: [0, 1, 0.5, 0], glassBroken: { rear: true } });
  views.end();
  const car = views.kinds.car.close;
  assert.equal(car.count, 2);
  // Both are normalised bytes per car.
  const open = car.geometry.attributes.aDoorOpen.array, hit = car.geometry.attributes.aCarHit.array;
  assert.deepEqual(Array.from(open.slice(0, 8), (v) => Math.round((v / 255) * 20) / 20), [0.6, 0, 0, 0, 0, 1, 0.5, 0]);
  // Door panes: front-left gone (3), front-right crazed (2); other panes: windscreen bit.
  assert.equal(hit[2], 3 | (2 << 2));
  assert.equal(hit[3], 1);
  assert.ok(Math.abs(hit[0] / 255 - 0.54) < 0.003 && hit[1] === 51, 'front blow 0.4 m right of centre');
  // An undamaged car ignores a stale blow but still shows its broken rear glass.
  assert.equal(hit[5], 0);
  assert.equal(hit[7], 2);
  views.dispose();
});

test('mid-distance cars use the mid batch and older kinds still carry front-window pane tags', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  views.setPixelScale(600);
  views.begin({ x: 0, y: 1, z: 0 });
  views.add({ id: 'traffic:7', kind: 'car', variant: 'midsize', x: (views.bodyRadius + views.midRadius) / 2, z: 0 });
  views.add({ id: 'traffic:8', kind: 'car', variant: 'midsize', x: 200, z: 0 });
  views.add({ id: 't', kind: 'truck', x: 6, z: 0 });
  views.end();
  const mid = views.kinds.car.variants.get('midsize');
  assert.equal(mid.mid.count, 1);
  assert.equal(mid.mesh.count, 1);
  assert.equal(mid.close, undefined);
  const truck = views.kinds.truck.close ?? views.kinds.truck.mesh;
  const door = truck.geometry.getAttribute('aDoor');
  assert.ok(door);
  const panes = new Set(Array.from({ length: door.count }, (_, i) => Math.round(door.getW(i)) - 1));
  assert.ok(panes.has(CAR_PANE.FRONT_LEFT) && panes.has(CAR_PANE.FRONT_RIGHT));
  views.dispose();
});

test('trucks: the box truck fills the truck footprint and a semi is a 19.6 m tractor and trailer that swings on its kingpin', () => {
  // The truck kind is a box truck at the simulation's size; its cab doors open like the cars'.
  const box = vehicleGeometry('truck', VEHICLES, true);
  box.computeBoundingBox();
  assert.ok(Math.abs(box.boundingBox.max.z - VEHICLES.truck.length / 2) < 0.09 && box.boundingBox.max.y <= VEHICLES.truck.height + 0.032);
  const ids = new Set(Array.from({ length: box.getAttribute('aDoor').count }, (_, i) => Math.round(box.getAttribute('aDoor').getX(i))));
  assert.ok(ids.has(1) && ids.has(2) && !ids.has(9));
  box.dispose();
  assert.equal(carVariant('truck', 'traffic:4'), 'box');
  assert.equal(carVariant('truck', 'traffic:4', 'semi'), 'semi');

  // A semi: the trailer (door id 9) hinges at the kingpin over the drive axles, ten wheels on five axles.
  const m = new Mesher();
  const meta = buildCarBody(m, 'semi', 'near');
  assert.deepEqual([meta.L, meta.W, meta.H], [19.6, 2.6, 4.1]);
  assert.equal(meta.wheels.length, 10);
  assert.ok(meta.hitch > meta.wheels[2][1] && meta.hitch < meta.wheels[4][1], 'kingpin between the drive axles');
  const g = m.build();
  const door = g.getAttribute('aDoor'), pos = g.getAttribute('position');
  let trailer = 0;
  for (let i = 0; i < door.count; i++) {
    if (door.getX(i) !== 9) continue;
    trailer++;
    assert.ok(Math.abs(door.getZ(i) - meta.hitch) < 1e-5);
    assert.ok(pos.getZ(i) > meta.hitch - 1.2, 'only the trailer swings');
  }
  assert.ok(trailer > 300, 'the trailer is tagged');
  g.dispose();

  // Traffic sends a long truck: it is drawn as the semi at its real size, and its trailer trails the turn.
  const views = new VehicleViews(VEHICLES, { max: 4 });
  views.setPixelScale(600);
  for (let f = 0; f < 3; f++) {
    views.begin({ x: 0, y: 2, z: 0 });
    views.add({ id: 'traffic:9', kind: 'truck', length: 19.6, x: 40, z: 0, heading: f * 0.1, speed: 6 });
    views.end(f / 30);
  }
  const semi = views.kinds.truck.variants.get('semi');
  assert.ok(semi && semi.hitch === meta.hitch && semi.trailerArm > 10 && semi.trailerArm < 12);
  const batch = semi.mid ?? semi.mesh;
  const w = batch.geometry.attributes.aDoorOpen.getW(0);
  assert.ok(w > 0.5 + 0.1 / 2.2, `the trailer lags the tractor's turn (${w})`);
  batch.geometry.computeBoundingBox();
  assert.ok(batch.geometry.boundingBox.max.z > 9.7, 'drawn at 19.6 m, not scaled to the truck footprint');
  views.dispose();
});

test('near bodies are built ahead on idle frames before a car reaches the detail radius', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  views.setPixelScale(600);
  const step = (x) => {
    views.begin({ x: 0, y: 1, z: 0 });
    views.add({ id: 'traffic:3', kind: 'car', variant: 'compact', x, z: 0 });
    views.end();
  };
  step(views.bodyRadius + 12);
  const K = views.kinds.car.variants.get('compact');
  assert.equal(K.close, undefined, 'not built on the frame it was asked for');
  for (let f = 0; f < 8; f++) step(views.bodyRadius + 12);
  assert.ok(K.close, 'built on a later idle frame');
  assert.equal(K.close.count, 0, 'and still unused until the car comes close');
  step(4);
  assert.equal(K.close.count, 1);
  views.dispose();
});

test('split and blade alloys stay inside the close wheel budget', () => {
  for (const style of ['split', 'blade']) {
    const g = closeWheel(style);
    assert.ok(g.attributes.position.count / 3 <= 1050, style);
    assert.ok(g.attributes.position.array.every(Number.isFinite), style);
    g.dispose();
  }
});

test('a flat tyre sits its rim near the road, lets the body down and strikes sparks when it scrapes', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 }), P = new EffectParticles(256);
  views.effects = () => P;
  views.setPixelScale(600);
  const car = { id: 'player', kind: 'car', x: 0, z: 0, heading: 0, speed: 9, deflation: [1, 0, 0, 0], onRim: 1, rimScrape: 9, rideDrop: 0.021 };
  // vehicle.js tilts the body toward the flat corner; the same tilt is in the pose here.
  car.pitch = -Math.atan2(0.085 / 2, 2.7);
  car.roll = -Math.atan2(0.085 / 2, 1.55);
  for (let f = 0; f < 4; f++) {
    views.begin({ x: 0, y: 1.5, z: 30 });
    views.add(car);
    views.end(f / 30);
  }
  const wheels = views.wheels, m = new THREE.Matrix4(), p = new THREE.Vector3();
  const ys = [];
  for (let i = 0; i < 4; i++) {
    wheels.getMatrixAt(i, m);
    ys.push(p.setFromMatrixPosition(m).y);
  }
  // Front left is on its rim; the others stay on the road (within the tilt the wheels took back).
  assert.ok(ys[0] < ys[1] - 0.06, ys.join());
  assert.ok(Math.abs(ys[1] - ys[3]) < 0.02 && Math.abs(ys[2] - ys[3]) < 0.02, ys.join());
  assert.ok(P.alive(3 / 30, FX.SPARK) > 0, 'rim sparks');
  // Pumped up again: no sparks are struck and the old ones die out.
  let struck = 0;
  for (let f = 0; f < 30; f++) {
    views.begin({ x: 0, y: 1.5, z: 30 });
    views.add({ ...car, deflation: undefined, rimScrape: 0, rideDrop: 0, pitch: 0, roll: 0 });
    if (f === 0) struck = P.next;
    views.end(0.2 + f / 30);
  }
  assert.equal(P.next, struck, 'no more of them');
  assert.equal(P.alive(1.2), 0);
  views.dispose();
  P.dispose();
});
