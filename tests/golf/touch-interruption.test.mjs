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
