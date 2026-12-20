import assert from 'node:assert/strict';
import test from 'node:test';
import { devTravel } from '../../public/golf/js/city-atlas.js';

// The developer-only teleport on the city map (shown on the street-view host only). Players travel by cab.
function driver({ online = true, hint = '' } = {}) {
  const events = [];
  const vehicle = { x: 2, z: 3 };
  const r = {
    course: { roads: [{ pts: [[100, 200], [100, 160]] }] },
    net: { online }, myVehicle: () => vehicle, vehicleExitHint: () => hint,
    exitVehicle: () => { events.push('exit'); return true; },
    hud: { toast: message => events.push(message) },
    town: { atlas: { active: true }, close: () => events.push('close') },
    teleport: (...at) => events.push(at),
  };
  return { r, events, vehicle };
}

test('developer travel releases a shared car in place before the player moves', () => {
  const { r, events, vehicle } = driver();
  devTravel(r, [105, 200]);
  assert.deepEqual(events, ['exit', 'close', 'Vehicle parked. Arriving on foot.', [100, 200, 0]]);
  assert.deepEqual(vehicle, { x: 2, z: 3 });
});

test('a moving vehicle keeps its driver', () => {
  for (const hint of ['Slow down to exit', 'Land on open ground to exit']) {
    const { r, events } = driver({ hint });
    assert.equal(devTravel(r, [105, 200]), null);
    assert.deepEqual(events, [hint]);
  }
});

test('offline road travel keeps the car and foot travel keeps the precise pin', () => {
  const { r, events } = driver({ online: false });
  devTravel(r, [105, 200]);
  assert.deepEqual(events, ['close', [100, 200, 0]]);
  r.myVehicle = () => null;
  r.net.online = true;
  devTravel(r, [106, 199], true);
  assert.deepEqual(events.slice(2), ['close', [106, 199]]);
});
