import test from 'node:test';
import assert from 'node:assert/strict';
import { BUTTONS, PadEdges, readPad } from '../../public/golf/js/gamepad.js';
import { driveControl, heliControl, intentFrom, neutralIntent } from '../../public/golf/js/roam-core.js';
import { TouchControls } from '../../public/golf/js/touch.js';

const pad = ({ axes = [0, 0, 0, 0], buttons = {} } = {}) => readPad({
  axes,
  buttons: Array.from({ length: 16 }, (_, index) => ({ pressed: (buttons[index] ?? 0) > 0.5, value: buttons[index] ?? 0 })),
});
const right = BUTTONS.right, left = BUTTONS.left, lt = BUTTONS.lt, rt = BUTTONS.rt, a = BUTTONS.a;

test('the D-pad can steer road vehicles and never walks, aims or yaws a helicopter', () => {
  const steer = intentFrom({ pad: pad({ buttons: { [right]: 1, [rt]: 0.65 } }) });
  assert.equal(steer.device, 'pad');
  assert.equal(steer.strafe, 0);
  assert.equal(heliControl(steer).yaw, 0);
  assert.deepEqual(driveControl(steer), { throttle: 0.65, steer: 1, brake: false, handbrake: false });

  const analogue = intentFrom({ pad: pad({ axes: [-0.575, 0, 0, 0], buttons: { [right]: 1, [lt]: 0.45, [a]: 1 } }) });
  assert.ok(Math.abs(driveControl(analogue).steer + 0.5) < 1e-6);
  assert.equal(driveControl(analogue).throttle, -0.45);
  assert.equal(driveControl(analogue).handbrake, true);
  assert.equal(driveControl(intentFrom({ pad: pad({ buttons: { [left]: 1, [right]: 1 } }) })).steer, 0);
  assert.equal(driveControl({ ...neutralIntent(), strafe: 0.27 }).steer, 0.27);
});

test('headlamp switching uses single keyboard, controller and touch presses', () => {
  assert.equal(intentFrom({ pressed: new Set(['KeyL']) }).beams, true);
  assert.equal(intentFrom({ keys: new Set(['KeyL']) }).beams, false);

  const edges = new PadEdges();
  const held = pad({ buttons: { [BUTTONS.back]: 1, [rt]: 0.7, [right]: 1 } });
  const first = intentFrom({ pad: held, padPressed: edges.update(held).pressed });
  assert.equal(first.beams, true);
  assert.equal(first.device, 'pad');
  assert.equal(first.zoom, 0);
  assert.deepEqual(driveControl(first), { throttle: 0.7, steer: 1, brake: false, handbrake: false });
  assert.equal(intentFrom({ pad: held, padPressed: edges.update(held).pressed }).beams, false);
  edges.update(pad());
  assert.equal(intentFrom({ pad: held, padPressed: edges.update(held).pressed }).beams, true);

  const touch = { stick: { x: 0, y: 0 }, held: new Set(), pressed: new Set(['beams']),
    steerKeys: new Set(), pedalPointers: new Map(), clickHeld: new Set() };
  const take = () => intentFrom({ touch: TouchControls.prototype.take.call(touch) });
  assert.equal(take().beams, true);
  assert.equal(take().beams, false);
});

test('touch state merges held pedals and focused steering keys without latching released controls', () => {
  const touch = {
    stick: { x: -0.6, y: 0 }, steerOnly: true, steerKeys: new Set(), held: new Set(),
    pedalPointers: new Map([[4, 'gas']]), pressed: new Set(['gas']), clickHeld: new Set(),
  };
  const take = () => driveControl(intentFrom({ touch: TouchControls.prototype.take.call(touch) }));
  assert.deepEqual(take(), { throttle: 1, steer: -0.6, brake: false, handbrake: false });
  touch.pedalPointers.set(4, 'handbrake');
  assert.deepEqual(take(), { throttle: 0, steer: -0.6, brake: false, handbrake: true });
  touch.pedalPointers.set(4, 'brake');
  assert.deepEqual(take(), { throttle: -1, steer: -0.6, brake: false, handbrake: false });
  touch.pedalPointers.set(4, null);
  assert.equal(take().throttle, 0);
  touch.pedalPointers.set(7, 'gas');
  touch.pedalPointers.set(8, 'brake');
  assert.equal(take().brake, true);
  touch.steerKeys.add('ArrowRight');
  assert.equal(take().steer, 1);
  touch.steerKeys.clear();
  touch.pedalPointers.clear();
  touch.clickHeld.add('brake');
  assert.equal(take().throttle, -1);
  assert.equal(take().throttle, 0);
});
