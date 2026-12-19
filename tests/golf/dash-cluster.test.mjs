import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES, puncture, repairTyres } from '../../public/golf/js/vehicle.js';
import { signalLit, SIGNAL_PERIOD } from '../../public/golf/js/car-signals.js';
import { buildVehicleCockpit, vehicleCockpitMount } from '../../public/golf/js/vehicle-cockpit.js';

function fixture(t) {
  const cabin = buildVehicleCockpit('pickup');
  t.after(() => cabin.dispose());
  const panel = cabin.group.getObjectByName('cockpit instrument atlas');
  const { uv, position } = panel.geometry.attributes;
  // Identify the six annunciators by their physical slots, in order top to bottom.
  function column(side) {
    const cells = [];
    for (let i = 4; i < position.count; i += 4) {
      if (side * position.getX(i) > .12) cells.push(i);
    }
    return cells.sort((a, b) => position.getY(b) - position.getY(a));
  }
  const [left, beam, engine] = column(-1), [right, park, tyre] = column(1);
  const lamps = { left, right, beam, engine, park, tyre };
  const dark = uv.getX(left) + ',' + uv.getY(left);
  const tile = lamp => uv.getX(lamps[lamp]) + ',' + uv.getY(lamps[lamp]);
  const on = lamp => tile(lamp) !== dark;
  return { cabin, uv, position, panel, tile, on };
}

test('cabin indicators stay on the exterior clock through turns, hazards, cancellation and wrecks', t => {
  const { cabin, on, tile, uv, panel } = fixture(t);
  const stamp = panel.material.map, array = uv.array;
  for (const signal of [-1, 1, 2, 0, 3]) {
    for (const time of [.06, .21, .46, .65, SIGNAL_PERIOD + .08, 90.285]) {
      cabin.update({}, { signal, time });
      assert.equal(on('left'), signalLit(time) && (signal === -1 || signal === 2));
      assert.equal(on('right'), signalLit(time) && (signal === 1 || signal === 2));
      if (on('left') && on('right')) assert.notEqual(tile('left'), tile('right'));
      const version = uv.version;
      cabin.update({}, { signal, time, night: .8 });
      assert.equal(uv.version, version);
    }
  }
  cabin.update({ wrecked: true }, { time: .1, highBeams: true });
  assert.ok(on('left') && on('right') && on('engine') && !on('beam'));
  cabin.update({ wrecked: true }, { time: .56, highBeams: true });
  assert.ok(!on('left') && !on('right') && on('engine'));
  assert.equal(panel.material.map, stamp);
  assert.equal(uv.array, array);
});

test('automatic beam, high beam, parking brake, body condition and tire lamps track their independent inputs', t => {
  const { cabin, tile, on } = fixture(t);
  const pickup = { kind: 'pickup', health: VEHICLES.pickup.health };
  cabin.update(pickup, { headlights: true, braking: true });
  assert.ok(on('beam') && !on('park') && !on('engine') && !on('tyre'));
  const low = tile('beam');
  cabin.update(pickup, { headlights: true, highBeams: true, handbrake: true });
  assert.ok(on('beam') && on('park'));
  assert.notEqual(tile('beam'), low);
  assert.ok(puncture(pickup, 'rr'));
  pickup.deflation[3] = .24;
  cabin.update(pickup, {});
  assert.ok(!on('tyre') && !on('park') && !on('beam'));
  pickup.deflation[3] = .25;
  pickup.health *= .24;
  cabin.update(pickup, {});
  assert.ok(on('tyre') && on('engine'));
  repairTyres(pickup);
  cabin.update(pickup, {});
  assert.ok(!on('tyre') && on('engine'));
  cabin.update({ kind: 'pickup', health: 130 }, {});
  assert.ok(!on('engine'));
});

test('all four corners of every lamp and digital readout clear the wheel and trim in every road cabin', () => {
  const truck = { ...VEHICLES, truck: { ...VEHICLES.truck, length: 15.2, height: 4 } };
  const fleet = ['car','suv','pickup','coupe','rally','roadster','police','truck'].map(kind => [kind, VEHICLES]);
  for (const [kind, dims] of [...fleet, ['truck', truck]]) {
    const cabin = buildVehicleCockpit(kind, dims);
    const panel = cabin.group.getObjectByName('cockpit instrument atlas');
    const eye = new THREE.Vector3(...vehicleCockpitMount(kind, dims));
    const foreground = [];
    cabin.group.updateMatrixWorld(true);
    cabin.group.traverseVisible(o => { if (o.isMesh && o !== panel) foreground.push(o); });
    const p = panel.geometry.attributes.position;
    assert.equal(p.count, 44); // static face, 3 digits, 6 lamps, gear
    for (let i = 4; i < p.count; i++) {
      const delta = panel.localToWorld(new THREE.Vector3().fromBufferAttribute(p, i)).sub(eye);
      const ray = new THREE.Raycaster(eye, delta.clone().normalize(), .065, delta.length() - .001);
      assert.deepEqual(ray.intersectObjects(foreground).map(hit => hit.object.name), [], kind);
    }
    cabin.dispose();
  }
});
