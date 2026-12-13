// The drive pilot (drive-pilot.js): AI controls for vehicles on the full tyre model, for police and chase drivers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { pilot, cornerSpeed, stoppingDistance, gripOf } from '../../public/golf/js/drive-pilot.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

const dt = 1 / 60;
const world = makeWorld({ paint: () => SURFACE.ROAD });

/** A road: north 40 m, a right-hand bend of radius r, east, a left-hand bend, north again. */
function sBend(r) {
  const pts = [];
  for (let z = 95; z > 55; z -= 2) pts.push([-60, z]);
  const arc = (cx, cz, a0, a1, rad) => {
    for (let k = 0; k <= 24; k++) {
      const a = a0 + (a1 - a0) * (k / 24);
      pts.push([cx + rad * Math.cos(a), cz + rad * Math.sin(a)]);
    }
  };
  arc(-60 + r, 55, Math.PI, 1.5 * Math.PI, r); // north, turning right to east
  for (let x = -60 + r + 2; x < 10; x += 2) pts.push([x, 55 - r]);
  arc(10, 55 - 2 * r, 0.5 * Math.PI, 0, r); // east, turning left to north
  for (let z = 55 - 2 * r - 2; z > -95; z -= 2) pts.push([10 + r, z]);
  return { pts };
}

function distTo(pts, x, z) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(ax + dx * u - x, az + dz * u - z));
  }
  return best;
}

function drive(kind, path, { wetness = 0, seconds = 40 } = {}) {
  const v = newVehicle(kind, path.pts[0], 0, { id: 'pilot' });
  vehicleStep(v, {}, world, dt);
  let s = 0, worst = 0, peakLat = 0;
  const out = {};
  for (let i = 0; i < seconds / dt; i++) {
    const c = pilot(v, path, { s, wetness, out });
    s = c.s;
    const h0 = v.heading;
    vehicleStep(v, c, world, dt, { wetness });
    worst = Math.max(worst, distTo(path.pts, v.x, v.z));
    peakLat = Math.max(peakLat, Math.abs(v.speed * (v.heading - h0) / dt));
    if (c.left < 1 && Math.abs(v.speed) < 0.05) break;
  }
  return { v, worst, peakLat, s };
}

test('pilot: grip-limited bend speeds and stopping distances by class', () => {
  assert.ok(cornerSpeed('coupe', 40) > cornerSpeed('car', 40));
  assert.ok(cornerSpeed('car', 40) > cornerSpeed('truck', 40));
  assert.ok(cornerSpeed('car', 40, { wetness: 1 }) < cornerSpeed('car', 40));
  // 60 mph to rest in a road car, flat out on the brakes: 36-45 m; a truck takes far longer.
  const car = stoppingDistance('car', 26.82);
  assert.ok(car > 36 && car < 45, `car ${car.toFixed(1)} m`);
  assert.ok(stoppingDistance('truck', 26.82) > 1.4 * car);
  assert.ok(stoppingDistance('car', 26.82, { reaction: 1 }) - car > 26);
  assert.equal(gripOf('car'), VEHICLES.car.grip);
});

test('pilot: follows an S-bend on the tyre model and stops at the end', () => {
  for (const kind of ['car', 'police', 'suv', 'truck']) {
    const path = sBend(30);
    const { v, worst, peakLat } = drive(kind, path);
    assert.ok(worst < 1.6, `${kind} strayed ${worst.toFixed(2)} m from the line`);
    assert.ok(peakLat < VEHICLES[kind].grip * 0.95, `${kind} cornered at ${peakLat.toFixed(1)} m/s²`);
    const end = path.pts.at(-1);
    assert.ok(Math.hypot(v.x - end[0], v.z - end[1]) < 4, `${kind} stopped ${Math.hypot(v.x - end[0], v.z - end[1]).toFixed(1)} m from the end`);
    assert.ok(Math.abs(v.speed) < 0.1 && !v.wrecked);
  }
});

test('pilot: slows more for a tight bend and on a wet road', () => {
  const peak = (r, wetness) => {
    const path = sBend(r);
    const v = newVehicle('police', path.pts[0], 0, { id: 'p' });
    vehicleStep(v, {}, world, dt);
    let s = 0, inBend = Infinity;
    for (let i = 0; i < 30 / dt; i++) {
      const c = pilot(v, path, { s, wetness });
      s = c.s;
      vehicleStep(v, c, world, dt, { wetness });
      if (s > 45 && s < 45 + r) inBend = Math.min(inBend, v.speed);
    }
    return inBend;
  };
  const wide = peak(30, 0), tight = peak(15, 0), wet = peak(30, 1);
  assert.ok(tight < wide - 2, `tight ${tight.toFixed(1)} vs wide ${wide.toFixed(1)} m/s`);
  assert.ok(wet < wide - 0.8, `wet ${wet.toFixed(1)} vs dry ${wide.toFixed(1)} m/s`);
});
