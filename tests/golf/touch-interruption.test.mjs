import test from 'node:test';
import assert from 'node:assert/strict';
import { TouchControls } from '../../public/golf/js/touch.js';

// Use the actual CSS positions from place(), including the bottom anchor.
class El extends EventTarget {
  style = {};
  dataset = {};
  attrs = {};
  captured = new Set();
  classList = { add() {}, remove() {}, toggle() {} };
  append(...children) { for (const child of children) child.parent = this; }
  contains(node) { return node === this || !!node?.parent && this.contains(node.parent); }
  closest(selector) { return selector === 'button[data-pedal]' && this.dataset.pedal ? this : null; }
  setAttribute(key, value) { this.attrs[key] = value; }
  getAttribute(key) { return this.attrs[key] ?? null; }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  getBoundingClientRect() {
    const [left, width, bottom, height] = ['left', 'width', 'bottom', 'height'].map(k => parseFloat(this.style[k]));
    return { left, width, height, top: this.parent.parent.clientHeight - bottom - height };
  }
}

function phone(t) {
  const win = new EventTarget(), root = new El();
  Object.assign(root, { clientWidth: 844, clientHeight: 390 });
  const globals = {
    addEventListener: win.addEventListener.bind(win),
    document: Object.assign(new EventTarget(), { createElement: () => new El() }),
    getComputedStyle: () => ({ paddingLeft: '47px', paddingRight: '47px', paddingBottom: '21px' }),
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key]; });
  }
  const touch = new TouchControls(root);
  t.after(() => clearTimeout(touch.refitTimer));
  return { touch, resize(height) { root.clientHeight = height; win.dispatchEvent(new Event('resize')); } };
}

function pointer(target, type, pointerId, clientX = 0, clientY = 0) {
  const event = Object.assign(new Event(type, { cancelable: true }), { pointerId, pointerType: 'touch', button: 0, clientX, clientY });
  Object.defineProperty(event, 'target', { value: target });
  for (let node = target; node; node = node.parent) node.dispatchEvent(event);
  if (type !== 'pointerdown' && type !== 'pointermove') target.captured.delete(pointerId);
}

function center(base) {
  const r = base.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

for (const hand of ['right', 'left']) {
  test(`a held turn recenters after a landscape resize with the ${hand}-handed layout`, t => {
    const { touch, resize } = phone(t);
    touch.setComfort({ hand });
    touch.setMode('vehicle', 'Exit', 'car');
    const { base, pad, buttons: { gas } } = touch;
    const [x, y] = center(base);
    pointer(base, 'pointerdown', 1, x + 50, y);
    pointer(gas, 'pointerdown', 2);
    const turn = touch.take();
    assert.equal(turn.stick.x, 1);
    assert.ok(turn.held.has('gas'));

    resize(320); // Browser chrome changes the available height without a rotation.
    const [cx, cy] = center(base);
    assert.notEqual(cx, x);
    assert.equal(touch.take().stick.x, 1, 'a refit alone does not interrupt steering');
    pointer(base, 'pointermove', 1, cx, cy);
    const straight = touch.take();
    assert.equal(straight.stick.x, 0, 'the visible center must drive straight');
    assert.ok(straight.held.has('gas'));

    pointer(base, 'pointermove', 1, cx - 50, cy);
    pointer(pad, 'pointercancel', 2);
    const coast = touch.take();
    assert.equal(coast.stick.x, -1);
    assert.ok(!coast.held.has('gas'));
    assert.ok(base.hasPointerCapture(1));
    pointer(gas, 'pointerdown', 2);
    pointer(base, 'pointercancel', 1);
    pointer(base, 'pointermove', 1, cx + 50, cy);
    const resume = touch.take();
    assert.deepEqual(resume.stick, { x: 0, y: 0 });
    assert.ok(resume.held.has('gas'));
    assert.ok(pad.hasPointerCapture(2));
  });
}

test('returning to the new center on foot stops movement after a height change', t => {
  const { touch, resize } = phone(t);
  const [x, y] = center(touch.base);
  pointer(touch.base, 'pointerdown', 1, x, y - 50);
  assert.equal(touch.take().stick.y, -1);
  resize(320);
  pointer(touch.base, 'pointermove', 1, ...center(touch.base));
  const state = touch.take();
  assert.deepEqual(state.stick, { x: 0, y: 0 });
  assert.ok(!state.held.has('run'));
});

function car(t) {
  const { touch, resize } = phone(t);
  touch.setMode('vehicle', 'Exit', 'car');
  const frame = () => {
    const { stick, held, pressed } = touch.take();
    return { steer: stick.x, held: [...held], pressed: [...pressed] };
  };
  return { touch, resize, frame };
}

test('a completed Gas tap survives another thumb cancelling on the same pedal for exactly one frame', t => {
  const { touch, frame } = car(t);
  const { base, pad, buttons: { gas } } = touch;
  const [x, y] = center(base);
  pointer(base, 'pointerdown', 1, x + 50, y);
  pointer(gas, 'pointerdown', 2);
  pointer(gas, 'pointerdown', 3);
  pointer(pad, 'pointerup', 2);
  pointer(pad, 'pointercancel', 3);
  assert.deepEqual(frame(), { steer: 1, held: ['gas'], pressed: ['gas'] });
  assert.deepEqual(frame(), { steer: 1, held: [], pressed: [] });
  pointer(base, 'pointerup', 1);
  assert.equal(frame().steer, 0);
});

test('after app re-entry a released Gas hold cannot turn a cancelled second touch into a tap', t => {
  const { touch, resize, frame } = car(t);
  const { base, pad, buttons: { gas } } = touch;
  const [x, y] = center(base);
  pointer(base, 'pointerdown', 1, x + 50, y);
  pointer(gas, 'pointerdown', 2);
  assert.deepEqual(frame(), { steer: 1, held: ['gas'], pressed: ['gas'] });

  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  resize(320);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  pointer(pad, 'pointerup', 2);
  assert.deepEqual(frame(), { steer: 0, held: [], pressed: [] });

  const [cx, cy] = center(base);
  pointer(base, 'pointerdown', 1, cx - 50, cy);
  pointer(gas, 'pointerdown', 2);
  assert.deepEqual(frame(), { steer: -1, held: ['gas'], pressed: ['gas'] });
  // Thumb 2 has already driven a frame. Only thumb 3 is new, and it never completed a tap.
  pointer(gas, 'pointerdown', 3);
  pointer(pad, 'pointerup', 2);
  pointer(pad, 'pointercancel', 3);
  assert.deepEqual(frame(), { steer: -1, held: [], pressed: [] });
  assert.ok(base.hasPointerCapture(1));
});

test('losing capture after sliding onto a held pedal leaves the hold without a new press', t => {
  const { touch, frame } = car(t);
  const { pad, buttons: { gas, brake } } = touch;
  pointer(gas, 'pointerdown', 1);
  assert.deepEqual(frame(), { steer: 0, held: ['gas'], pressed: ['gas'] });
  pointer(brake, 'pointerdown', 2);
  document.elementFromPoint = () => gas;
  pointer(pad, 'pointermove', 2);
  pointer(pad, 'lostpointercapture', 2);
  assert.deepEqual(frame(), { steer: 0, held: ['gas'], pressed: [] });
  assert.ok(pad.hasPointerCapture(1));

  document.elementFromPoint = () => brake;
  pointer(pad, 'pointermove', 1);
  assert.deepEqual(frame(), { steer: 0, held: ['brake'], pressed: ['brake'] });
  assert.deepEqual(frame(), { steer: 0, held: ['brake'], pressed: [] });
  pointer(pad, 'pointerup', 1);
  assert.deepEqual(frame(), { steer: 0, held: [], pressed: [] });
});

test('releasing a focused pedal key cannot complete a cancelled touch on the same pedal', t => {
  const { touch, frame } = car(t);
  const { pad, buttons: { gas } } = touch;
  const key = type => gas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { key: ' ' }));
  key('keydown');
  assert.deepEqual(frame(), { steer: 0, held: ['gas'], pressed: ['gas'] });
  pointer(gas, 'pointerdown', 1);
  key('keyup');
  pointer(pad, 'pointercancel', 1);
  assert.deepEqual(frame(), { steer: 0, held: [], pressed: [] });
  key('keydown');
  key('keyup');
  assert.deepEqual(frame(), { steer: 0, held: ['gas'], pressed: ['gas'] });
  assert.deepEqual(frame(), { steer: 0, held: [], pressed: [] });
});
