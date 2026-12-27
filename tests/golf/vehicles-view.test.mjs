import assert from 'node:assert/strict';
import test from 'node:test';
import { PARKED_TRIMS, VEHICLES } from '../../public/golf/js/vehicle.js';
import { VEHICLE_BURNT, VEHICLE_FIRE, VEHICLE_LAMP, VEHICLE_TRIM } from '../../public/golf/js/vehicle-paint.js';
import { VehicleViews, vehicleGeometry, wheelGeometry } from '../../public/golf/js/vehicles-view.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';

test('nearby traffic steers into its actual arc, holds at rest and unwinds on the straight', t => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  t.after(() => views.dispose());
  let clock = 0;
  function angles(pose, detail = true) {
    const { x, z, heading } = pose;
    views.begin({ x, y: 1, z: z + (detail ? 0 : 40) });
    views.add(Object.freeze({ kind: 'car', speed: 8, y: 0, ...pose }));
    views.end(clock += 0.05);
    const mesh = detail ? [...views.detailWheels.values()].find(m => m.count) : views.wheels;
    // The first matrix column is the axle direction, independent of tyre
    // spin. Remove body yaw and the half-turn on left-hand detail wheels.
    const m = mesh.instanceMatrix.array;
    return Array.from({ length: mesh.count }, (_, i) =>
      Math.atan(Math.tan(Math.atan2(m[16 * i + 2], m[16 * i]) - heading)));
  }
  const straight = a => Math.abs(a) < 1e-5;
  for (const sign of [1, -1]) {
    // Turn through the +/-pi heading seam on an eight-metre radius.
    const id = 'traffic:' + (sign + 5);
    let pose, wheels;
    for (let i = 0; i <= 10; i++) {
      const h = sign * (3 + i * 0.05);
      pose = { id, x: -8 * sign * Math.cos(h), z: -8 * sign * Math.sin(h), heading: Math.atan2(Math.sin(h), Math.cos(h)) };
      wheels = angles(pose);
      assert.equal(wheels.length, 4);
      assert.ok(wheels.slice(2).every(straight));
      if (i === 0) assert.ok(wheels.every(straight));
      else assert.ok(wheels[1] > wheels[0] && wheels[0] * sign > 0 && wheels[1] * sign > 0);
    }
    assert.ok(wheels.slice(0, 2).every(a => Math.abs(a) > .23 && Math.abs(a) < .46));
    const stopped = angles({ ...pose, speed: 0 }, false);
    assert.ok(stopped.every((a, i) => Math.abs(a - wheels[i]) < 1e-5));
    for (let i = 1; i <= 10; i++) {
      pose.x += .4 * Math.sin(pose.heading);
      pose.z -= .4 * Math.cos(pose.heading);
      wheels = angles(pose);
    }
    assert.ok(wheels.every(straight));
    assert.ok(angles({ ...pose, x: 100, heading: 0 }).every(straight), 'snapshot jump resets steering');
    assert.ok(angles({ ...pose, x: 100.05, heading: .1, steer: 0 }).every(straight), 'driver input wins');
  }
  // The kingpin articulates independently. In an 18 m turn, the tractor
  // steers around its tandem, not the midpoint of all four rear axles.
  let rig;
  for (let i = 0; i <= 12; i++) {
    const heading = i * .025;
    rig = angles({ id: 'traffic:90', kind: 'truck', length: 19.6, speed: 9, heading,
      x: -18 * Math.cos(heading), z: -18 * Math.sin(heading) });
  }
  assert.equal(rig.length, 10);
  assert.ok(Math.abs(rig[0] - Math.atan(4.65 / (18 + 1.03))) < .005);
  assert.ok(Math.abs(rig[1] - Math.atan(4.65 / (18 - 1.03))) < .005);
  assert.ok(rig.slice(2, 6).every(straight));
  assert.ok(rig.slice(6).every(a => a < -.1));
});

test('road fleet lenses are authored into bounded body meshes', () => {
  for (const kind of ['car', 'pickup', 'police', 'suv', 'truck']) {
    const geometry = vehicleGeometry(kind, VEHICLES);
    const kinds = [...geometry.getAttribute('aFinish').array];
    assert.equal(kinds.filter(k => k === 4).length, 12, `${kind} has two headlamp faces`);
    assert.equal(kinds.filter(k => k === 5).length, 12, `${kind} has two tail lamp faces`);
    assert.ok(geometry.getAttribute('position').count / 3 < 540, `${kind} chassis triangle budget`);
    assert.ok(geometry.boundingBox.max.z <= VEHICLES[kind].length / 2 + 0.07);
    assert.ok(geometry.boundingBox.min.z >= -VEHICLES[kind].length / 2 - 0.07);
    if (kind === 'suv' || kind === 'truck') {
      const halfWidth = VEHICLES[kind].width / 2, halfLength = VEHICLES[kind].length / 2;
      assert.ok(geometry.boundingBox.max.x <= halfWidth + 1e-6);
      assert.ok(geometry.boundingBox.min.x >= -halfWidth - 1e-6);
      assert.ok(Math.abs(geometry.boundingBox.max.z - halfLength) < 1e-6);
      assert.ok(Math.abs(geometry.boundingBox.min.z + halfLength) < 1e-6);
      assert.ok(geometry.boundingBox.max.y <= VEHICLES[kind].height + 1e-6);
    }
    geometry.dispose();
  }
  const wheel = wheelGeometry();
  assert.ok(wheel.getAttribute('position').count / 3 <= 100);
  wheel.dispose();
});

test('white reverse pairs and red center stop lenses are fitted to the rear body batch', () => {
  const passenger = new Set(['car', 'police', 'suv', 'pickup', 'coupe', 'rally', 'roadster']);
  for (const kind of Object.keys(VEHICLES)) {
    const geometry = vehicleGeometry(kind, VEHICLES);
    const finishes = geometry.getAttribute('aFinish'), points = geometry.getAttribute('position');
    const reverse = [], brake = [];
    for (let i = 0; i < finishes.count; i++) {
      if (finishes.getX(i) === 6) reverse.push([points.getX(i), points.getY(i), points.getZ(i)]);
      if (finishes.getX(i) === 7) brake.push([points.getX(i), points.getY(i), points.getZ(i)]);
    }
    assert.equal(reverse.length, passenger.has(kind) || kind === 'truck' ? 12 : 0, kind);
    assert.equal(brake.length, passenger.has(kind) ? 6 : 0, kind);
    assert.ok(reverse.every(([, , z]) => z > VEHICLES[kind].length * 0.45), kind);
    assert.equal(reverse.filter(([x]) => x < 0).length, reverse.length / 2, kind);
    assert.ok(brake.every(([x, y, z]) =>
      Math.abs(x) < VEHICLES[kind].width * 0.1 && z > 0 && reverse.every(([, lower]) => y > lower)), kind);
    geometry.dispose();
  }
});

test('visible vehicles upload two state bytes each and signal braking and reversing independently', () => {
  const views = new VehicleViews(VEHICLES, { max: 12 });
  const origin = { x: 0, y: 0, z: 0, heading: 0 };
  const { RUNNING, BRAKE, REVERSE } = VEHICLE_LAMP;
  views.begin();
  views.add({ ...origin, kind: 'car', braking: true });
  views.add({ ...origin, kind: 'car', lights: true });
  views.add({ ...origin, kind: 'car', speed: 0, driveLoad: -1 });
  views.add({ ...origin, kind: 'car', speed: 0.3, driveLoad: -1, braking: true });
  views.add({ ...origin, kind: 'car', speed: -.2, lights: true, braking: true });
  views.add({ ...origin, kind: 'car', speed: -1.4 });
  views.add({ ...origin, kind: 'pickup', speed: -1, lights: true, braking: true, wrecked: true });
  views.add({ ...origin, kind: 'police', siren: true });
  views.add({ ...origin, kind: 'suv', lights: true, braking: true });
  views.add({ ...origin, kind: 'truck', lights: true });
  views.end(1);

  const car = views.kinds.car.mesh, pickup = views.kinds.pickup.mesh;
  const states = car.geometry.getAttribute('aVehicleState');
  assert.equal(states.normalized, true);
  assert.equal(states.itemSize, 2);
  assert.deepEqual([...states.array.slice(0, 12)],
    [255, BRAKE, 255, RUNNING, 255, REVERSE, 255, BRAKE, 255, RUNNING | BRAKE | REVERSE, 255, REVERSE]);
  // A wreck shows as a burnt-out shell with every lamp dark.
  assert.deepEqual([...pickup.geometry.getAttribute('aVehicleState').array.slice(0, 2)], [48, VEHICLE_BURNT]);
  assert.deepEqual([...views.kinds.suv.mesh.geometry.getAttribute('aVehicleState').array.slice(0, 2)], [255, RUNNING | BRAKE]);
  assert.deepEqual([...views.kinds.truck.mesh.geometry.getAttribute('aVehicleState').array.slice(0, 2)], [255, RUNNING]);
  assert.equal(views.glow.count, 2, 'only the cruiser light bar uses the lamp instance batch');
  assert.deepEqual(car.instanceMatrix.updateRanges, [{ start: 0, count: 6 * 16 }]);
  assert.deepEqual(states.updateRanges, [{ start: 0, count: 6 * 2 }]);
  assert.deepEqual(views.wheels.instanceMatrix.updateRanges, [{ start: 0, count: 40 * 16 }]);
  assert.equal(views.rotors.instanceMatrix.version, 0, 'empty rotor batch needs no upload');
  views.dispose();
});

test('factory livery and roof gear share the existing instance state and chassis draws', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  const origin = { x: 0, y: 0, z: 0, heading: 0 };
  views.begin();
  for (const [id, { kind }] of Object.entries(PARKED_TRIMS)) {
    views.add({ ...origin, kind, id, colour: 0x563003 });
    views.add({ ...origin, kind, id: 'stock', speed: -1 });
  }
  views.end(0);
  for (const [kind, finish, triangles] of [['roadster', 8, 16], ['suv', 9, 64], ['rally', 9, 42]]) {
    const { mesh } = views.kinds[kind];
    assert.equal(mesh.count, 2);
    // The batch shares equal vertices (weld-vertices.js), so count the corners through its index.
    const finishes = mesh.geometry.getAttribute('aFinish').array, corners = mesh.geometry.index.array;
    assert.equal(corners.filter(i => finishes[i] === finish).length / 3, triangles);
    assert.deepEqual([...mesh.geometry.getAttribute('aVehicleState').array.slice(0, 4)],
      [255, VEHICLE_TRIM, 255, VEHICLE_LAMP.REVERSE]);
  }
  views.dispose();
});

test('driver view skips only the local shell and still draws the vehicle shadow and engine smoke', () => {
  const views = new VehicleViews(VEHICLES, { max: 12 });
  const shaded = [];
  views.contacts = { vehicle: v => shaded.push(v.id) };
  views.begin();
  const pose = { kind: 'car', x: 12, y: 20, z: 16, heading: 0, speed: 9 };
  views.add({ ...pose, id: 'mine', cockpit: true, health: 22, braking: true });
  views.add({ ...pose, id: 'traffic:6', braking: true });
  assert.deepEqual(shaded, ['mine', 'traffic:6']);
  assert.equal(views.kinds.car.mesh.count, 1);
  assert.equal(views.nWheels, 4);
  assert.equal(views.emitCount, 1, 'the first-person vehicle still produces smoke when damaged');
  assert.ok(views.spins.has('mine'));
  views.end(1);
  views.dispose();
});

test('crash and fire damage reach the paint shader and the lamp halos', () => {
  const views = new VehicleViews();
  const origin = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, wheelSpin: 0 };
  views.begin(1);
  views.add({ ...origin, kind: 'car', lights: true, braking: true });
  views.add({ ...origin, kind: 'car', lights: true, braking: true, health: 40, maxHealth: 100, damageZone: { front: .8, rear: 0, left: .2, right: 0 } });
  views.add({ ...origin, kind: 'car', lights: true, damageZone: { front: 0, rear: .9, left: 0, right: 0 }, health: 50, maxHealth: 100 });
  views.add({ ...origin, kind: 'car', lights: true, burning: true });
  views.add({ ...origin, kind: 'car', lights: true, burnt: true });
  views.end(1);
  const car = views.kinds.car.mesh;
  const flags = car.geometry.getAttribute('aVehicleState').array;
  assert.equal(flags[7] & VEHICLE_FIRE, VEHICLE_FIRE, 'burning cars scorch');
  assert.equal(flags[9], VEHICLE_BURNT, 'a burnt shell has no lamps');
  const dent = car.geometry.getAttribute('aDentZone');
  assert.deepEqual([dent.getX(1), dent.getY(1), dent.getZ(1), dent.getW(1)].map(n => +n.toFixed(2)), [.8, 0, .2, 0]);
  // Two head and two tail halos for each intact end, plus the centre stop lamp when braking.
  const intact = views.lampGlow.count;
  assert.ok(intact > 0);
  views.begin(2);
  views.add({ ...origin, kind: 'car', lights: true, braking: true });
  views.end(2);
  const one = views.lampGlow.count;
  views.begin(3);
  views.add({ ...origin, kind: 'car', lights: true, braking: true, health: 40, maxHealth: 100, damageZone: { front: .8, rear: 0, left: 0, right: 0 } });
  views.end(3);
  assert.equal(views.lampGlow.count, one - 2, 'smashed headlamps lose their halos');
  views.begin(4);
  views.add({ ...origin, kind: 'car', lights: true, burnt: true });
  views.add({ ...origin, kind: 'car', lights: true, wrecked: true });
  views.end(4);
  assert.equal(views.lampGlow.count, 0, 'wrecks and burnt shells never glow');
});

test('turbo boost emits rear exhaust sparks and puffs without colliding with engine damage', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 }), P = new EffectParticles(256);
  views.effects = () => P;
  const origin = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, wheelSpin: 0, speed: 24, boosting: true };
  views.begin(0.1);
  views.end(0.1);
  views.begin(0.2);
  views.add({ ...origin, kind: 'car' });
  assert.equal(views.sparkEmitCount, 1);
  assert.equal(views.emitCount, 1);
  assert.ok(views.sparkEmit[2] > 1.5 && views.sparkEmit[4] > 10, 'sparks trail behind tailpipe');
  views.end(0.2);
  assert.ok(P.alive(0.2, FX.SPARK) > 0 && P.alive(0.2, FX.PUFF) > 0);
  views.dispose();
  P.dispose();
});

test('a fallen motorcycle strikes sparks where it slides, beside a car that does too', () => {
  const views = new VehicleViews(VEHICLES, { max: 4 }), P = new EffectParticles(256);
  views.effects = () => P;
  const slide = (id, x, more) => views.add({ id, x, y: 5, z: 0, heading: 0, pitch: 0, roll: 0, speed: 14, ...more });
  for (let f = 1; f <= 12; f++) {
    views.begin({ x: 0, y: 7, z: 9 });
    slide('car', -4, { kind: 'car', boosting: true });
    slide('bike', 4, { kind: 'cruiser', fallen: 1 });
    views.end(f / 60);
  }
  const at = [];
  for (let i = P.sharpStart; i < P.nextSharp; i++) if (P.store[i * 24 + 16] === FX.SPARK) at.push([P.store[i * 24], P.store[i * 24 + 1], P.store[i * 24 + 18]]);
  const bike = at.filter(([x]) => x > 2);
  assert.ok(bike.length > 4 && bike.length < at.length, `${bike.length} of ${at.length}`);
  assert.ok(at.every(([x, y, floor]) => Math.abs(Math.abs(x) - 4) < 1.2 && y > 4.9 && y < 6 && Math.abs(floor - 5) < 0.1), JSON.stringify(at.slice(0, 3)));
  views.dispose();
  P.dispose();
});

test('a hurt engine steams, then smokes; a wreck smoulders; a burning car leaves its smoke to the fire', () => {
  const smoke = (state, seconds = 4) => {
    const views = new VehicleViews(VEHICLES, { max: 4 }), P = new EffectParticles(512);
    views.effects = () => P;
    for (let f = 0; f <= seconds * 30; f++) {
      views.begin({ x: 0, y: 2, z: 20 });
      views.add({ id: 'a', kind: 'car', x: 0, y: 0, z: 0, heading: 0, speed: 0, maxHealth: 100, health: 100, ...state });
      views.end(f / 30);
    }
    let shade = 0;
    for (let i = 0; i < P.nextSoft; i++) shade += P.store[i * 24 + 12] / P.nextSoft;
    const out = { puffs: P.nextSoft, shade };
    views.dispose();
    P.dispose();
    return out;
  };
  assert.equal(smoke({}).puffs, 0);
  const steam = smoke({ health: 32 }), black = smoke({ health: 3 }), wreck = smoke({ health: 0, wrecked: true });
  assert.ok(steam.puffs > 4 && steam.shade > 0.4, `steam ${steam.shade}`);
  assert.ok(black.puffs > steam.puffs && black.shade < 0.2, `oil smoke ${black.shade}`);
  assert.ok(wreck.puffs > 4 && wreck.shade < 0.1);
  assert.equal(smoke({ health: 0, wrecked: true, burning: true }).puffs, 0);
});

test('an idling car breathes white in the snow, not in summer, empty, wrecked or at speed', () => {
  const breath = (state = {}, snow = 0.6) => {
    const views = new VehicleViews(VEHICLES, { max: 4 }), P = new EffectParticles('high');
    views.effects = () => P;
    views.dust = { snow, drive() {}, wash() {} };
    for (let f = 0; f <= 60; f++) {
      views.begin({ x: 0, y: 2, z: 20 });
      views.add({ id: 'a', kind: 'car', x: 0, y: 0, z: 0, heading: 0, speed: 0, maxHealth: 100, health: 100, occupied: true, ...state });
      views.end(f / 30);
    }
    const out = { puffs: P.nextSoft, z: P.store[2] };
    views.dispose();
    P.dispose();
    return out;
  };
  const idle = breath();
  assert.ok(idle.puffs > 6 && idle.puffs < 24, `${idle.puffs}`);
  assert.ok(idle.z > 1.5, 'behind the car');
  for (const still of [breath({}, 0), breath({ occupied: false }), breath({ health: 0, wrecked: true, burning: true }), breath({ speed: 15 }), breath({ z: -80 })]) assert.equal(still.puffs, 0);
});

test('an indoor view builds no distant bodies, and still paints every kind of vehicle', t => {
  const views = new VehicleViews(VEHICLES, { max: 2, indoor: true });
  t.after(() => views.dispose());
  const road = Object.values(views.kinds).filter(K => K.variant);
  assert.ok(road.length >= 7);
  for (const lamps of [{}, { lights: true, braking: true }]) { // only a turn signal, which no car on a floor gives, is placed from the distant body
    views.begin();
    for (const kind of Object.keys(views.kinds)) views.add({ kind, id: 'display:' + kind, x: 0, y: 0, z: 0, heading: 0, colour: 0x439991, health: 100, maxHealth: 100, ...lamps });
    views.end(1);
    for (const K of road) assert.ok(K.mesh === null, `${K.kind} has a distant body`);
  }
  for (const K of Object.values(views.kinds)) {
    const drawn = views.chassisBatches.filter(m => m.count && (m === K.mesh || m === K.close || [...K.variants?.values() ?? []].some(V => V.close === m)));
    assert.ok(drawn.length, `${K.kind} is not drawn`);
    for (const mesh of drawn) assert.ok(mesh.material === K.material, `${K.kind} is not in the shared paint`);
  }
});
