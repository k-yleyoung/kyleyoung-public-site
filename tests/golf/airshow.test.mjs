import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FLEET, aircraft, disposeAircraft } from '../../public/golf/js/airshow-fleet.js';
import { municipalField, FIELD, HOME_BAY } from '../../public/golf/js/municipal-ramp.js';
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
test('airfield has a separate open family bay and no duplicate active plane', () => {
  const chosen = FLEET[1],
    field = municipalField(chosen);
  assert.ok(!field.getObjectByName(chosen.name));
  for (const spec of FLEET) if (spec !== chosen) assert.ok(field.getObjectByName(spec.name));
  assert.equal(field.getObjectByName('N5807R').position.x, HOME_BAY[0]);
  const lights = field.getObjectByName('Apron edge lights');
  assert.ok(lights);
  disposeAircraft(field);
});
function move(f, seconds, input = {}, fps = 40) {
  for (let i = 0; i < seconds * fps; i++) fly(f, 1 / fps, input);
}
test('all aircraft rotate inside the runway, climb, bank freely and complete a scored landing', () => {
  for (const spec of FLEET) {
    const f = takeoff(spec);
    move(f, 5, { strafe: 1 });
    assert.equal(f.phase, 'roll');
    assert.equal(f.z, FIELD.z);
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
    move(f, 1.5, { strafe: 1 });
    move(f, 38);
    assert.equal(f.phase, 'parked');
    assert.equal(f.speed, 0);
    assert.equal(f.altitude, 0);
    assert.ok(f.score > 95);
    assert.ok(Math.abs(f.side) < 1);
    assert.ok(Math.abs(f.x - FIELD.x) < 904);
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
