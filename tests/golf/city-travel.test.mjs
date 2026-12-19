import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalMenu } from '../../public/golf/js/local-menu.js';

function driver({ online = true, hint = '' } = {}) {
  const events = [], menu = Object.create(LocalMenu.prototype);
  const vehicle = { x: 2, z: 3 };
  menu.panel = { style: { display: 'block' } };
  menu.roam = {
    course: { roads: [{ pts: [[100, 200], [100, 160]] }] },
    net: { online }, myVehicle: () => vehicle, vehicleExitHint: () => hint,
    exitVehicle: () => { events.push('exit'); return true; },
    hud: { toast: message => events.push(message) },
    town: { atlas: { active: true }, close: () => events.push('close') },
    teleport: (...at) => events.push(at),
  };
  return { menu, events, vehicle };
}

test('fast travel releases a shared car in place before the player moves', () => {
  const { menu, events, vehicle } = driver();
  menu.spot = [105, 200];
  menu.press();
  assert.deepEqual(events, ['exit', 'close', 'Vehicle parked. Arriving on foot.', [100, 200, 0]]);
  assert.deepEqual(vehicle, { x: 2, z: 3 });
  assert.equal(menu.spot, null);
  assert.equal(menu.panel.style.display, 'none');
});

test('a moving vehicle keeps its driver and selected destination', () => {
  for (const hint of ['Slow down to exit', 'Land on open ground to exit']) {
    const { menu, events } = driver({ hint });
    menu.spot = [105, 200];
    menu.press();
    assert.deepEqual(events, [hint]);
    assert.deepEqual(menu.spot, [105, 200]);
  }
});

test('offline road travel keeps the car and foot travel keeps the precise pin', () => {
  const { menu, events } = driver({ online: false });
  menu.go([105, 200]);
  assert.deepEqual(events, ['close', [100, 200, 0]]);
  menu.roam.myVehicle = () => null;
  menu.roam.net.online = true;
  menu.spot = [106, 199];
  menu.press();
  assert.deepEqual(events.slice(2), ['close', [106, 199]]);
});
