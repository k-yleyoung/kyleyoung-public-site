import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FLEET, aircraft, disposeAircraft } from '../../public/golf/js/airshow-fleet.js';
import {
  municipalField, FIELD, BOARDING, TAXI_LENGTH, boardingCandidate, fieldAt, fieldLevel, taxiStart,
} from '../../public/golf/js/municipal-ramp.js';
import { FAMILY_HANGAR, STANDS, runwayFrame } from '../../public/golf/js/airport-ground-layout.js';
import { onPavement } from '../../public/golf/js/airport-ground-view.js';
import { takeoff, fly, lineUp } from '../../public/golf/js/airshow-pilot.js';
import { pilot, departure } from '../../public/golf/js/river-air.js';

test('all seven aircraft have unique flight and ground silhouettes with finite geometry', () => {
  assert.equal(FLEET.length, 7);
  const counts = new Set();
  for (const spec of FLEET) {
    for (const parked of [true, false]) {
      const a = aircraft(spec, parked);
      const g = a.body.geometry;
      assert.equal(a.root.name, spec.name);
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
      assert.ok(g.boundingBox.getSize(new Vector3()).x > spec.span * 0.95);
      if (parked) {
        assert.ok(Math.abs(g.boundingBox.min.y) < 0.04);
        counts.add(g.attributes.position.count);
      }
      assert.equal(a.rotors.length, spec.id === 'sky' ? 1 : spec.id === 'cargo' ? 4 : 0);
      a.update(2, 0.77, 0.1, false);
      for (const { prop, disc } of a.rotors) {
        assert.equal(prop.rotation.z, 2);
        assert.ok(disc.visible);
      }
      a.update(4, 0.77, 0.1, true);
      for (const { prop } of a.rotors) assert.ok(!prop.visible);
      disposeAircraft(a.root);
    }
  }
  assert.equal(counts.size, FLEET.length);
});
// The air show now uses the real Chillicothe Municipal Airport: the old fictional east-west runway, ramp and HOME_BAY
// are gone. Visitors park at surveyed stands; N5807R lives in its hangar bay in the open world (airport-ground-view.js).
const RUNWAY_14 = runwayFrame('14', '32');
const onRunway = (f, margin = 0) => {
  const [s, t] = RUNWAY_14.local(f.x, f.z);
  return s >= -margin && s <= RUNWAY_14.length + margin && Math.abs(t) <= 11.43 + margin;
};
test('visiting aircraft park at their apron and turf stands; the flown one and N5807R stay out', () => {
  const chosen = FLEET[1],
    field = municipalField(chosen, () => 234);
  assert.ok(!field.getObjectByName(chosen.name));
  assert.ok(!field.getObjectByName('N5807R'));
  for (const spec of FLEET) {
    if (spec === chosen || spec.id === 'sky') continue;
    const plane = field.getObjectByName(spec.name);
    const [x, z, nose] = STANDS[spec.id];
    assert.deepEqual([plane.position.x, plane.position.z], [x, z]);
    assert.ok(Math.abs(plane.position.y - 234.045) < 1e-9);
    assert.ok(Math.abs(plane.rotation.y + (nose * Math.PI) / 180) < 1e-9);
  }
  disposeAircraft(field);
  // Without a terrain sampler the stands fall back to the surveyed runway profile.
  const fallback = municipalField(FLEET[0]);
  assert.ok(fallback.children.every((o) => Number.isFinite(o.position.y)));
  disposeAircraft(fallback);
});
function move(f, seconds, input = {}, fps = 40) {
  for (let i = 0; i < seconds * fps; i++) fly(f, 1 / fps, input);
}
test('all aircraft rotate inside the runway, climb, bank freely and complete a scored landing', () => {
  for (const spec of FLEET) {
    const f = takeoff(spec);
    move(f, 5, { strafe: 1 });
    assert.equal(f.phase, 'roll');
    assert.ok(Math.abs(RUNWAY_14.local(f.x, f.z)[1]) < 1e-6 && onRunway(f));
    assert.ok(Math.abs(f.heading - FIELD.heading) < 1e-12);
    move(f, 11);
    assert.equal(f.phase, 'cruise');
    assert.ok(f.altitude > 78);
    const { altitude, heading } = f;
    move(f, 1, { forward: 1, strafe: 1 });
    assert.ok(f.bank > 0 && f.heading > heading && f.altitude > altitude);
    move(f, 3, { run: true });
    assert.ok(f.speed > spec.speed);
    lineUp(f);
    assert.equal(f.phase, 'final');
    const { x } = f;
    fly(f, 0);
    assert.equal(f.x, x);
    assert.ok(Number.isFinite(f.climb));
    move(f, 1.25, { strafe: 1 }); // final starts 10 m left of the real runway centreline
    move(f, 38);
    assert.equal(f.phase, 'parked');
    assert.equal(f.speed, 0);
    assert.equal(f.altitude, 0);
    assert.ok(f.score > 95);
    assert.ok(Math.abs(f.side) < 1);
    assert.ok(onRunway(f), spec.id + ' stops on runway 32');
  }
});
test('automatic return keeps an unattended fast aircraft near the city across frame rates', () => {
  for (const spec of FLEET) {
    const f = takeoff(spec);
    for (let i = 0; i < 250 * 20; i++) {
      fly(f, 0.05, { run: true, forward: 1 });
      assert.ok(f.altitude <= 550 && f.speed >= 0);
      assert.ok(f.x >= -3730 && f.x < 7950 && f.z >= -3900 && f.z < 6000, JSON.stringify(f));
    }
    assert.equal(f.phase, 'cruise');
    fly(f, 0.05, { beams: true });
    move(f, 45);
    assert.equal(f.phase, 'parked');
    assert.ok(f.score < 50);
  }
});
test('tour keeps the chosen speed, cameras wrap and climbing does not drift outside the guided corridor', () => {
  for (const spec of FLEET) {
    const f = { ...departure(), tour: spec, speed: spec.speed };
    for (let i = 0; i < 900; i++) pilot(f, 1 / 30, { forward: -1, strafe: 1 });
    assert.ok(f.side <= 175 && f.altitude >= 117 && Math.abs(f.speed - spec.speed) < 1);
    for (let i = 0; i < 4; i++) pilot(f, 1 / 60, { camera: true });
    assert.equal(f.view, 0);
  }
});
test('every aircraft lifts off within the runway 32 pavement', () => {
  for (const spec of FLEET) {
    const f = takeoff(spec);
    assert.ok(onRunway(f) && RUNWAY_14.local(f.x, f.z)[0] > RUNWAY_14.length - 50);
    while (f.phase === 'roll') fly(f, 1 / 40);
    assert.equal(f.phase, 'rotate');
    assert.ok(onRunway(f), spec.id + ' rotates on the runway');
  }
});
test('N5807R taxis out of its bay along TL1 and taxiway A and lines up on runway 32', () => {
  const f = { ...takeoff(FLEET[0]), ...taxiStart() };
  assert.equal(f.phase, 'start'); // engine start first (airport-ground-flight.test.mjs), then the taxi
  while (f.phase === 'start') fly(f, 1 / 30, {});
  assert.equal(f.phase, 'taxi');
  assert.ok(Math.hypot(f.x - FAMILY_HANGAR.parked[0], f.z - FAMILY_HANGAR.parked[1]) < 1e-6);
  assert.ok(Math.abs(fieldLevel(f, () => 234.16) - 234.23) < 1e-9);
  const n = (spec, h) => [Math.cos(h), Math.sin(h)];
  let seconds = 0;
  while (f.phase === 'taxi' && seconds < 120) {
    fly(f, 1 / 30, {});
    seconds += 1 / 30;
    assert.ok(f.speed <= 11.5 && f.altitude === 0);
    if (f.taxi > 9) {
      // Wheels and both wingtips stay on paving once clear of the hangar door.
      const [rx, rz] = n(f, f.heading);
      assert.ok(onPavement(f.x, f.z, 0.5), JSON.stringify([f.taxi, f.x, f.z]));
      for (const side of [-5.5, 5.5]) assert.ok(onPavement(f.x + rx * side, f.z + rz * side, 6), JSON.stringify([f.taxi, side]));
    }
  }
  assert.equal(f.phase, 'roll');
  assert.ok(seconds > 20 && seconds < 60, String(seconds));
  const start = fieldAt(-793, 0);
  assert.ok(Math.hypot(f.x - start.x, f.z - start.z) < 1e-6 && f.heading === FIELD.heading);
  assert.ok(TAXI_LENGTH > 200 && TAXI_LENGTH < 320);
  move(f, 16);
  assert.equal(f.phase, 'cruise');
  // Holding W taxis faster.
  const quick = { ...takeoff(FLEET[0]), ...taxiStart() };
  while (quick.phase === 'start') fly(quick, 1 / 30, {});
  let t = 0;
  while (quick.phase === 'taxi') {
    fly(quick, 1 / 30, { forward: 1 });
    t += 1 / 30;
  }
  assert.ok(t < seconds - 5);
});
test('the boarding prompt appears only beside N5807R with the airport on the map', () => {
  const world = { inBounds: () => true };
  const at = { x: BOARDING[0] + 0.5, z: BOARDING[1] };
  const c = boardingCandidate(at, world);
  assert.equal(c.kind, 'plane');
  assert.equal(c.label, 'Fly N5807R');
  assert.ok(Math.hypot(c.x - FAMILY_HANGAR.parked[0], c.z - FAMILY_HANGAR.parked[1]) < 2);
  assert.equal(boardingCandidate({ x: BOARDING[0] + 20, z: BOARDING[1] }, world), null);
  assert.equal(boardingCandidate(at, { inBounds: () => false }), null);
});
test('jets light metallic paint, anti-collision strobes and afterburner plumes under boost', () => {
  const dart = FLEET.find((s) => s.id === 'dart');
  const jet = aircraft(dart, false);
  assert.ok(jet.body.material.shininess >= 70);
  const cones = jet.root.children.filter((c) => c.geometry?.type === 'CylinderGeometry');
  assert.equal(cones.length, 4, 'two nozzles each have an outer and inner afterburner cone');
  jet.update(1, 0.9, 0.2, true, 0.48, false);
  assert.ok(cones.every((c) => !c.visible), 'parked still display keeps plumes off');
  jet.update(2, 0.95, 0.2, false, 0.48, true);
  assert.ok(cones.every((c) => c.visible && c.scale.z > 3), 'boosted jet extends afterburner plumes');
  disposeAircraft(jet.root);
});
