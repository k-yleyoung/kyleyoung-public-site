// Real-world handling figures for the tyre model (drive-tyres.js through vehicle.js), and the impact contract the
// destruction and fire systems consume. Ranges are those of road cars of each class, measured the way a road test
// would: 0-60 mph, 60-0 mph braking, steady skidpad, step steer, braking in a bend.
import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { LAYOUT, chassisOf, tyreCurve } from '../../public/golf/js/drive-tyres.js';
import { packVehicle } from '../../public/golf/js/roam-sync.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';

const G = 9.81;
const EAST = Math.PI / 2;
const dt = 1 / 60;
const MPH60 = 26.82;
const worlds = new Map();
const flat = (code = SURFACE.ROAD) => {
  if (!worlds.has(code)) worlds.set(code, makeWorld({ paint: () => code }));
  return worlds.get(code);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const velocity = (s) => {
  const fx = Math.sin(s.heading), fz = -Math.cos(s.heading);
  return [s.speed * fx - (s.lat || 0) * fz, s.speed * fz + (s.lat || 0) * fx];
};
// Drive on an endless flat pad: the car is wrapped back before it reaches the edge.
function run(v, input, world, seconds, each, near) {
  for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
    const before = { heading: v.heading, speed: v.speed, lat: v.lat, x: v.x };
    vehicleStep(v, typeof input === 'function' ? input(i * dt) : input, world, dt, near);
    if (Math.abs(v.x) > 110) v.x -= Math.sign(v.x) * 220;
    if (Math.abs(v.z) > 110) v.z -= Math.sign(v.z) * 220;
    if (each && each(before, i * dt) === false) break;
  }
}

function zeroToSixty(kind) {
  const v = newVehicle(kind, [0, 0], EAST, { id: 't' });
  let t = 0;
  run(v, { throttle: 1 }, flat(), 40, () => { t += dt; return v.speed < MPH60; });
  return t;
}

function sixtyToZero(kind, wetness = 0, code = SURFACE.ROAD) {
  const v = newVehicle(kind, [0, 0], EAST, { id: 't' });
  v.speed = MPH60;
  let distance = 0;
  run(v, { brake: true }, flat(code), 20, (b) => {
    let dx = v.x - b.x;
    if (Math.abs(dx) > 100) dx -= Math.sign(dx) * 220;
    distance += Math.abs(dx);
    return v.speed > 0.01;
  }, { wetness });
  return distance;
}

// Steady state on a circle at full lock, holding speed: lateral g, yaw against the wheels' kinematic yaw, rear slip.
function skidpad(kind, speed, wetness = 0) {
  const v = newVehicle(kind, [0, 0], 0, { id: 't' });
  v.speed = speed;
  const s = VEHICLES[kind];
  let lat = 0, yaw = 0, kin = 0, slip = 0, n = 0;
  run(v, { throttle: Math.min(1, speed / s.topSpeed + 0.05), steer: 1 }, flat(), 4, (b, t) => {
    if (t < 2.5) return;
    const [ax, az] = velocity(b), [bx, bz] = velocity(v);
    lat += Math.hypot(bx, bz) * Math.abs(wrap(Math.atan2(bx, -bz) - Math.atan2(ax, -az))) / dt;
    yaw += Math.abs(wrap(v.heading - b.heading)) / dt;
    kin += Math.abs(Math.hypot(bx, bz) * Math.tan(v.steer) / s.wheelbase);
    slip += Math.abs(v.slip);
    n++;
  }, { wetness });
  return { g: lat / n / G, balance: yaw / kin, slip: slip / n };
}

test('the tyre curve rises steeply, peaks at the given slip angle and falls away gently beyond it', () => {
  const peak = 0.12;
  assert.ok(Math.abs(tyreCurve(peak, peak) - 1) < 1e-9);
  assert.ok(tyreCurve(peak / 4, peak) > 0.5 && tyreCurve(peak / 4, peak) < 0.7);
  assert.ok(tyreCurve(peak / 2, peak) > tyreCurve(peak / 4, peak) && tyreCurve(peak / 2, peak) < 1);
  assert.ok(tyreCurve(3 * peak, peak) < 1 && tyreCurve(3 * peak, peak) > 0.75);
  assert.equal(tyreCurve(-0.05, peak), -tyreCurve(0.05, peak));
  for (const kind of Object.keys(LAYOUT)) {
    const ch = chassisOf(VEHICLES[kind], kind);
    assert.ok(Math.abs(ch.a + ch.b - ch.L) < 1e-9 && ch.iz > 0 && ch.nf > 0 && ch.nr > 0, kind);
    // Every road car understeers in the linear range (positive understeer gradient), as built.
    assert.ok(ch.understeer > 0, `${kind} understeer gradient ${ch.understeer}`);
  }
});

test('0-60 mph and 60-0 mph braking fall in the range of each class of road vehicle', () => {
  const range = {
    car: [[7, 9], [36, 42]], suv: [[8, 10.5], [38, 45]], pickup: [[8.5, 11], [40, 47]], truck: [[18, 30], [52, 68]],
    police: [[5.8, 7.2], [35, 40]], coupe: [[3.8, 5], [30, 34]], roadster: [[4.2, 5.5], [31, 35]], rally: [[4.8, 6], [33, 38]],
  };
  for (const [kind, [[a0, a1], [b0, b1]]] of Object.entries(range)) {
    const t = zeroToSixty(kind), d = sixtyToZero(kind);
    assert.ok(t > a0 && t < a1, `${kind} 0-60 mph ${t.toFixed(2)} s`);
    assert.ok(d > b0 && d < b1, `${kind} 60-0 mph ${d.toFixed(1)} m`);
  }
  // A wet road adds a quarter to a half to the stop, grass more again.
  const dry = sixtyToZero('car'), wet = sixtyToZero('car', 1), grass = sixtyToZero('car', 0, SURFACE.ROUGH);
  assert.ok(wet > 1.25 * dry && wet < 1.5 * dry, `wet ${wet} vs dry ${dry}`);
  assert.ok(grass > wet, `grass ${grass}`);
});

test('skidpad grip ranks the classes like real cars and rain costs a fifth to a third of it', () => {
  const range = { car: [0.74, 0.9], suv: [0.64, 0.78], pickup: [0.62, 0.76], truck: [0.42, 0.58], police: [0.82, 0.96],
    coupe: [0.95, 1.12], roadster: [0.9, 1.06], rally: [0.82, 0.96] };
  const g = {};
  for (const [kind, [lo, hi]] of Object.entries(range)) {
    g[kind] = skidpad(kind, 25).g;
    assert.ok(g[kind] > lo && g[kind] < hi, `${kind} skidpad ${g[kind].toFixed(2)} g`);
  }
  assert.ok(g.coupe > g.police && g.police > g.car && g.car > g.suv && g.suv > g.truck);
  const wet = skidpad('car', 25, 1).g;
  assert.ok(wet < 0.85 * g.car && wet > 0.66 * g.car, `wet skidpad ${wet} vs ${g.car}`);
});

test('at the limit a road car runs wide on its front tyres rather than spinning', () => {
  for (const kind of ['car', 'suv', 'police', 'coupe']) {
    const pad = skidpad(kind, 25);
    assert.ok(pad.balance < 0.8, `${kind} turns at ${pad.balance.toFixed(2)} of its wheels' kinematic yaw`);
    assert.ok(pad.slip < 0.07, `${kind} rear slip ${pad.slip}`);
  }
});

test('the body takes a moment to turn in: step steer settles in 0.1-0.4 s with little overshoot', () => {
  for (const kind of ['car', 'suv', 'truck', 'coupe']) {
    const v = newVehicle(kind, [0, 0], 0, { id: 't' });
    v.speed = 22;
    const rates = [];
    run(v, { throttle: 22 / VEHICLES[kind].topSpeed, steer: 0.5 }, flat(), 2, (b) => { rates.push(Math.abs(wrap(v.heading - b.heading)) / dt); });
    const final = rates.at(-1);
    const t90 = rates.findIndex((r) => r >= 0.9 * final) * dt;
    assert.ok(t90 > 0.1 && t90 < 0.4, `${kind} step steer t90 ${t90.toFixed(2)} s`);
    assert.ok(Math.max(...rates) < 1.15 * final, `${kind} overshoot`);
  }
});

test('braking in a bend shares the tyres: grip for turning falls while the car stops', () => {
  const v = newVehicle('car', [0, 0], 0, { id: 't' });
  v.speed = 20;
  run(v, { throttle: 20 / VEHICLES.car.topSpeed, steer: 0.7 }, flat(), 2);
  const samples = [];
  run(v, { brake: true, steer: 0.7 }, flat(), 0.6, (b) => {
    const [ax, az] = velocity(b), [bx, bz] = velocity(v);
    const total = Math.hypot(bx - ax, bz - az) / dt;
    const along = (Math.hypot(ax, az) - Math.hypot(bx, bz)) / dt;
    samples.push({ total: total / G, lateral: Math.sqrt(Math.max(0, total * total - along * along)) / G });
  });
  const settled = samples.slice(15);
  // Once the weight has moved forward the combined load stays on the friction circle (ABS keeps a little steering).
  for (const s of settled) assert.ok(s.total < 1.06, `combined ${s.total.toFixed(2)} g`);
  assert.ok(settled.at(-1).lateral < 0.6 * samples[0].lateral, `lateral ${settled.at(-1).lateral} vs ${samples[0].lateral}`);
  assert.ok(settled.at(-1).lateral > 0.15, 'ABS keeps some steering');
});

test('throttle steers a rear-drive coupe, while the front-drive car and stability control hold the line', () => {
  const powerOn = (kind) => {
    const v = newVehicle(kind, [0, 0], 0, { id: 't' });
    v.speed = 9;
    run(v, { throttle: 9 / VEHICLES[kind].topSpeed, steer: 1 }, flat(), 1.5);
    let slip = 0;
    run(v, { throttle: 1, steer: 1 }, flat(), 1.5, () => { slip = Math.max(slip, Math.abs(v.slip)); });
    return slip;
  };
  const coupe = powerOn('coupe'), car = powerOn('car');
  assert.ok(car < 0.07, `front drive power-on slip ${car}`);
  assert.ok(coupe > 3 * car && coupe < 0.4, `rear drive power-on slip ${coupe} vs ${car}`);
});

test('lifting off mid-corner shifts weight forward and tucks the nose in', () => {
  const v = newVehicle('car', [0, 0], 0, { id: 't' });
  v.speed = 22;
  const hold = { throttle: 22 / VEHICLES.car.topSpeed + 0.05, steer: 1 };
  run(v, hold, flat(), 2.5);
  const before = Math.abs(v.slip);
  run(v, { throttle: 0, steer: 1 }, flat(), 0.6);
  assert.ok(Math.abs(v.slip) > 1.2 * before && Math.abs(v.slip) < 0.2, `lift-off slip ${v.slip} from ${before}`);
});

test('the wire format is unchanged: yaw rate and weight transfer stay local', () => {
  const v = newVehicle('car', [0, 0], 0, { id: 7 });
  v.speed = 20;
  run(v, { throttle: 0.5, steer: 1 }, flat(), 1);
  assert.ok(v.yawRate !== 0 && Number.isFinite(v.axleLoad));
  const plain = { ...v };
  delete plain.yawRate;
  delete plain.axleLoad;
  assert.deepEqual(packVehicle(v), packVehicle(plain));
  assert.ok(packVehicle(v).length <= 12);
});

// ---------- impacts for the destruction and fire systems ----------

const thinWall = (finish = 'brick') => paintedWorld({
  buildings: [{ ...building(rect(-22, -8.6, 22, -8), 4, 'garage'), style: { wall: finish } }],
});
const solidBlock = () => paintedWorld({ buildings: [{ ...building(rect(-22, -16, 22, -8), 6, 'bank'), style: { wall: 'brick' } }] });

function ram(world, speed, near, seconds = 1.5, heading = 0, at = [0, 0]) {
  const v = newVehicle('car', at, heading, { id: 'ram' });
  v.y = world.heightAt(v.x, v.z);
  v.speed = speed;
  const hits = [];
  let after = null;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const out = vehicleStep(v, {}, world, dt, near);
    for (const h of out.hits) { hits.push(h); after ??= { speed: v.speed }; }
  }
  return { v, hits, after };
}

test('a wall impact reports a clean event: closing speed, energy, mass, contact point, normal and vehicle', () => {
  const events = [];
  const { v, hits } = ram(solidBlock(), 15, { onImpact: (e) => { events.push({ ...e }); } });
  assert.equal(events.length >= 1, true);
  const e = events[0];
  assert.equal(e.kind, 'wall');
  assert.equal(e.id, 'bank');
  assert.equal(e.vehicleId, 'ram');
  assert.equal(e.vehicleKind, 'car');
  assert.equal(e.mass, VEHICLES.car.mass);
  assert.equal(e.material, 'masonry');
  assert.ok(Math.abs(e.speed - 15) < 0.5, `closing ${e.speed}`);
  assert.ok(Math.abs(e.nz - 1) < 1e-6 && Math.abs(e.nx) < 1e-6, 'normal points out of the wall, at the car');
  assert.ok(Math.abs(e.z + 8) < 0.1 && Math.abs(e.x) < 0.3, `contact ${e.x},${e.z}`);
  assert.ok(e.along > 2 && Math.abs(e.across) < 0.3, 'front bumper centre');
  // A square hit on the bumper's centre meets the whole car: the energy is that of its full mass.
  assert.ok(Math.abs(e.energy - 0.5 * e.mass * e.speed * e.speed) < 0.01 * e.energy, `energy ${e.energy}`);
  // Declined (masonry): the rigid response stops the car hard, as before.
  assert.ok(v.speed <= 0.5 && v.z > -8, `speed ${v.speed}, z ${v.z}`);
  assert.equal(hits[0].broke, undefined);
  assert.equal(hits[0].vehicleId, 'ram');
  assert.ok(hits[0].along > 2);
});

test('a part that gives way lets the car through with the speed left after the energy it took', () => {
  const m = VEHICLES.car.mass;
  for (const energy of [0, 40000, 90000]) {
    const openings = [];
    const { v, hits, after } = ram(thinWall('siding'), 15, {
      openings,
      onImpact: (e) => {
        openings.push({ x: e.x, z: e.z, r: 1.6 });
        return { broke: true, energy };
      },
    });
    const closing = hits[0].speed;
    const expected = Math.sqrt(Math.max(0, closing * closing - 2 * energy / m));
    assert.equal(hits[0].broke, true);
    assert.equal(hits[0].material, 'timber');
    assert.ok(Math.abs(after.speed - expected) < 0.3, `energy ${energy}: ${after.speed} vs ${expected}`);
    // Carried on through the breach and out of the far side of the wall.
    assert.ok(v.z < -12, `through: z ${v.z}`);
    assert.equal(hits.filter((h) => h.kind === 'wall').length, 1);
  }
  // Too much to tear free: the part breaks but the car stops in the gap.
  const stuck = ram(thinWall('siding'), 8, { onImpact: () => ({ broke: true, energy: 1e6 }) }, 1.2);
  assert.ok(Math.abs(stuck.after.speed) < 0.3, `stopped ${stuck.after.speed}`);
});

test('a heavy loose part costs momentum: shoving a 400 kg door slows the car by the mass ratio', () => {
  const m = VEHICLES.car.mass;
  const openings = [];
  const { after, hits } = ram(thinWall('metal'), 15, {
    openings,
    onImpact: (e) => { openings.push({ x: e.x, z: e.z, r: 1.6 }); return { broke: true, mass: 400 }; },
  });
  const expected = hits[0].speed * m / (m + 400);
  assert.ok(Math.abs(after.speed - expected) < 0.3, `${after.speed} vs ${expected}`);
});

test('a callback that throws or declines leaves a rigid wall rigid', () => {
  const thrown = ram(solidBlock(), 12, { onImpact: () => { throw new Error('not ready'); } });
  const declined = ram(solidBlock(), 12, { onImpact: () => ({ broke: false }) });
  const none = ram(solidBlock(), 12, {});
  for (const r of [thrown, declined]) {
    assert.ok(Math.abs(r.v.speed - none.v.speed) < 1e-9 && Math.abs(r.v.z - none.v.z) < 1e-9);
  }
});

test('posts, hydrants and fence runs are solid fixtures that can be knocked down', () => {
  const road = flat();
  const hydrant = { id: 'hydrant-1', x1: 0, z1: -6, r: 0.2, material: 'metal' };
  const rigid = ram(road, 10, { fixtures: [hydrant] });
  assert.equal(rigid.hits[0].kind, 'fixture');
  assert.equal(rigid.hits[0].id, 'hydrant-1');
  assert.ok(rigid.v.z > -6 && rigid.v.speed <= 0.5, 'a hydrant that holds stops the car');

  const fence = { id: 'fence-3', x1: -5, z1: -6, x2: 5, z2: -6, r: 0.08, material: 'timber' };
  const fixtures = [fence];
  const events = [];
  const broken = ram(road, 10, {
    fixtures,
    onImpact: (e) => {
      events.push(e);
      fixtures.length = 0; // the destruction side removes the broken run
      return { broke: true, energy: 8000 };
    },
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, 'fixture');
  assert.equal(events[0].material, 'timber');
  assert.ok(broken.hits[0].broke && broken.v.z < -12, `through the fence: ${broken.v.z}`);
  assert.ok(broken.after.speed < 10 && broken.after.speed > 8.5, `fence took ${10 - broken.after.speed} m/s`);
});

test('a rear hit is placed at the back of the car for the fuel-tank check', () => {
  const { hits } = ram(solidBlock(), -6, {}, 1.5, Math.PI);
  assert.equal(hits[0].kind, 'wall');
  assert.ok(hits[0].along < -2, `along ${hits[0].along}`);
  assert.equal(hits[0].vehicleMass, VEHICLES.car.mass);
});
