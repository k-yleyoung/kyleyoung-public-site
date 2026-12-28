import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../../public/golf/js/input.js';
import { TouchControls } from '../../public/golf/js/touch.js';
import { BUTTONS, firstPad, PadEdges, readPad } from '../../public/golf/js/gamepad.js';
import { driveControl, intentFrom } from '../../public/golf/js/roam-core.js';

// The EventTarget double from touch-input.test.mjs, with a canvas and a fresh window per interruption.
class El extends EventTarget {
  constructor(tag) {
    super();
    Object.assign(this, { tag, hidden: false, dataset: {}, style: {}, attrs: {}, captured: new Set() });
    const classes = new Set();
    this.classList = {
      add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
      toggle: (c, on = !classes.has(c)) => (on ? classes.add(c) : classes.delete(c), on),
    };
  }
  append(...kids) { for (const kid of kids) kid.parent = this; }
  hasAttribute(k) { return k in this.attrs; }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  contains(other) { for (let e = other; e; e = e.parent) if (e === this) return true; return false; }
  closest(sel) {
    for (let e = this; e; e = e.parent) {
      if (e.tag === 'button' && (!sel.includes('data-pedal') || e.dataset.pedal)) return e;
    }
    return null;
  }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  getBoundingClientRect() {
    const [left, width, bottom, height] = ['left', 'width', 'bottom', 'height'].map(k => parseFloat(this.style[k]));
    return { left, width, height, top: innerHeight - bottom - height };
  }
}

function send(target, type, fields = {}) {
  const e = Object.assign(new Event(type, { cancelable: true }), fields);
  Object.defineProperty(e, 'target', { value: target });
  for (let el = target; el; el = el.parent) {
    el.dispatchEvent(e);
    if (type === 'blur') break;
  }
  return e;
}

function pointer(target, type, id, x = 0, y = 0) {
  if (type === 'lostpointercapture') target.captured.delete(id);
  send(target, type, { pointerType: 'touch', pointerId: id, button: 0, clientX: x, clientY: y });
  if (type === 'pointerup' || type === 'pointercancel') target.captured.delete(id);
}

function withPad({ axes = [0, 0, 0, 0], ...values }) {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const [name, value] of Object.entries(values)) buttons[BUTTONS[name]] = { pressed: value > 0.5, value };
  const raw = { mapping: 'standard', connected: true, axes, buttons };
  return { getGamepads: () => [null, raw] };
}

function controls(t) {
  const win = new EventTarget(), orientation = new EventTarget();
  const doc = Object.assign(new EventTarget(), { createElement: tag => new El(tag), hidden: false, elementFromPoint: () => null });
  const globals = {
    innerWidth: 390, innerHeight: 844, Element: El, document: doc, getComputedStyle: () => ({}),
    addEventListener: win.addEventListener.bind(win),
    matchMedia: query => query === '(orientation: landscape)' ? orientation : { matches: true },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => { if (old) Object.defineProperty(globalThis, name, old); else delete globalThis[name]; });
  }
  const root = new El('div'), canvas = new El('canvas');
  root.parent = canvas.parent = win;
  const input = new Input(canvas), touch = new TouchControls(root);
  t.after(() => clearTimeout(touch.refitTimer));
  // Roam.gatherIntent samples a browser pad and its edges separately from input.golfPad.
  const edges = new PadEdges();
  const frame = (nav) => {
    const raw = firstPad(nav);
    const pad = raw ? readPad(raw) : null;
    const padPressed = edges.update(pad).pressed;
    const state = touch.take();
    state.look = touch.look(input.takeDrag());
    return intentFrom({ touch: state, keys: input.keys, pressed: input.takePressed(), look: input.takeLook(), pad, padPressed }, 1 / 60);
  };
  return { input, touch, canvas, win, doc, orientation, frame };
}

for (const interruption of ['blur', 'pagehide', 'visibilitychange', 'orientationchange', 'landscape']) {
  test(`${interruption} releases steering, pedals, aim, canvas gestures and keyboard before resuming`, t => {
    const { input, touch, canvas, win, doc, orientation, frame } = controls(t);
    const { gas, aim, fire } = touch.buttons;
    touch.setMode('vehicle', 'Exit', 'car');
    touch.setCombat({ show: false, seatGun: true });
    const r = touch.base.getBoundingClientRect();
    pointer(touch.base, 'pointerdown', 1, r.left + r.width, r.top + r.height / 2);
    pointer(gas, 'pointerdown', 2);
    pointer(aim, 'pointerdown', 3);
    touch.setCombat({ show: false, seatGun: true });
    assert.equal(fire.hidden, false);
    assert.deepEqual(driveControl(frame()), { steer: 1, throttle: 1, brake: false, handbrake: false });
    send(gas, 'keydown', { key: 'ArrowLeft', code: 'ArrowLeft' });
    send(canvas, 'keydown', { key: 'w', code: 'KeyW' });
    pointer(fire, 'pointerdown', 4);
    pointer(fire, 'pointermove', 4, 15, 7);
    pointer(canvas, 'pointerdown', 5);
    pointer(canvas, 'pointermove', 5, 4, 6);
    pointer(canvas, 'pointerdown', 6, 40, 6);
    pointer(canvas, 'pointermove', 6, 65, 6);
    pointer(touch.pauseBtn, 'pointerdown', 7);
    assert.ok(touch.pauseBtn.hasPointerCapture(7));
    send(canvas, 'wheel', { deltaY: 80 });

    if (interruption === 'visibilitychange') {
      doc.hidden = true;
      send(doc, interruption);
      doc.hidden = false;
      send(doc, interruption);
    } else if (interruption === 'landscape') send(orientation, 'change');
    else send(win, interruption);

    for (const el of [canvas, touch.base, touch.pad, aim, fire, touch.pauseBtn]) assert.equal(el.captured.size, 0);
    pointer(touch.pauseBtn, 'pointerup', 7);
    pointer(touch.pad, 'pointerup', 2);
    pointer(fire, 'lostpointercapture', 4);
    pointer(canvas, 'pointermove', 5, 200, 300);
    assert.equal(input.takePinch(), 0);
    assert.deepEqual(input.takeWheel(), { pixels: 0, notches: 0 });
    assert.equal(frame().device, null);
    assert.equal(aim.getAttribute('aria-pressed'), 'false');
    pointer(gas, 'pointerdown', 2);
    pointer(canvas, 'pointerdown', 5, 10, 20);
    pointer(canvas, 'pointermove', 5, 11, 22);
    assert.deepEqual(input.takeDrag(), { dx: 1, dy: 2 });
    assert.equal(driveControl(frame()).throttle, 1);
  });
}

for (const end of ['pointercancel', 'lostpointercapture']) {
  test(`${end} on Pause leaves roam with the active controller and its original edges`, t => {
    const { touch, frame } = controls(t);
    const nav = withPad({ axes: [0.6, -0.8, -0.8, 0.6], lt: 0.625, rt: 0.75, lb: 1, rb: 1 });
    pointer(touch.pauseBtn, 'pointerdown', 1);
    pointer(touch.pauseBtn, end, 1);
    pointer(touch.pauseBtn, 'pointerup', 1);
    for (const first of [true, false]) {
      const i = frame(nav);
      assert.equal(i.device, 'pad');
      assert.equal(i.pause, false);
      assert.ok(Math.abs(i.strafe - 0.6) < 1e-6 && Math.abs(i.forward - 0.8) < 1e-6);
      assert.ok(i.lookX < 0 && i.lookY > 0);
      assert.deepEqual([i.brake, i.throttle], [0.625, 0.75]);
      assert.ok(i.aim && i.fire && i.driveAim && i.driveFire);
      assert.deepEqual([i.firePressed, i.driveFirePressed, i.weaponNext], [first, first, first ? 1 : 0]);
    }
  });

  test(`${end} removes only the active canvas drag, including when a pointer ID is reused`, t => {
    const { input, canvas, touch, frame } = controls(t);
    pointer(canvas, 'pointerdown', 1, 10, 20);
    pointer(canvas, 'pointermove', 1, 30, 40);
    pointer(canvas, end, 1);
    assert.deepEqual(input.takeDrag(), { dx: 0, dy: 0 });

    pointer(canvas, 'pointerdown', 1, 10, 20);
    pointer(canvas, 'pointermove', 1, 13, 15);
    pointer(canvas, end, 99); // never owned a gesture on this canvas
    pointer(canvas, 'pointerup', 1);
    pointer(canvas, 'lostpointercapture', 1);
    touch.setCombat({ show: true });
    pointer(touch.buttons.fire, 'pointerdown', 2);
    pointer(touch.buttons.fire, 'pointermove', 2, 7, 8);
    pointer(canvas, 'pointerdown', 1, 30, 40);
    pointer(canvas, 'pointermove', 1, 0, 0);
    pointer(canvas, end, 1);
    pointer(canvas, 'pointermove', 1, 150, 180);
    assert.deepEqual(input.takeDrag(), { dx: 3, dy: -5 });
    assert.deepEqual(touch.look(input.takeDrag()), { dx: 7, dy: 8 });
    assert.equal(frame().fire, true);
  });

  test(`${end} drops a pinch but leaves wheel input and the remaining thumb alone`, t => {
    const { input, canvas } = controls(t);
    pointer(canvas, 'pointerdown', 1);
    pointer(canvas, 'pointerdown', 2, 20);
    pointer(canvas, 'pointermove', 2, 60);
    send(canvas, 'wheel', { deltaY: 75 });
    pointer(canvas, end, 1);
    pointer(canvas, 'pointermove', 2, 200, 50);
    assert.deepEqual(input.takeDrag(), { dx: 0, dy: 0 });
    assert.equal(input.takePinch(), -30);
    assert.deepEqual(input.takeWheel(), { pixels: 75, notches: 1 });
    pointer(canvas, 'pointerup', 2);
    pointer(canvas, 'pointerdown', 3);
    pointer(canvas, 'pointermove', 3, 4, 6);
    assert.deepEqual(input.takeDrag(), { dx: 4, dy: 6 });
    pointer(canvas, 'pointermove', 3, 8, 12);
    pointer(canvas, end, 3);
    assert.deepEqual(input.takeDrag(), { dx: 0, dy: 0 }, 'no replay or reversal of the last frame');
    assert.equal(input.takePinch(), 0);
  });

  test(`${end} preserves a completed slide and tap on the same button`, t => {
    const { touch, input, frame } = controls(t);
    const { fire } = touch.buttons;
    touch.setCombat({ show: true });
    pointer(fire, 'pointerdown', 1, 11, 12);
    pointer(fire, 'pointermove', 1, 17, 8);
    pointer(fire, 'pointerup', 1);
    pointer(fire, 'lostpointercapture', 1);
    pointer(fire, 'pointerdown', 2);
    pointer(fire, 'pointermove', 2, 50, 100);
    pointer(fire, end, 2);
    assert.deepEqual(touch.look(input.takeDrag()), { dx: 6, dy: -4 });
    const tap = frame();
    assert.ok(tap.fire && tap.firePressed);
    assert.equal(frame().device, null);
  });

  test(`${end} retracts only the interrupted thumb's action and camera movement`, t => {
    const { touch, frame } = controls(t);
    const { aim, fire, run } = touch.buttons;
    touch.setCombat({ show: true, guns: true });
    pointer(aim, 'pointerdown', 1);
    pointer(aim, 'pointermove', 1, 20, 0);
    pointer(fire, 'pointerdown', 2);
    pointer(fire, 'pointermove', 2, 0, 25);
    pointer(fire, end, 2);
    pointer(fire, 'pointerup', 2);
    const i = frame();
    assert.deepEqual([i.fire, i.firePressed, i.aim], [false, false, true]);
    assert.ok(i.lookX > 0 && i.lookY === 0);
    assert.equal(fire.classList.contains('on'), false);
    pointer(aim, end, 1);
    pointer(run, 'pointerdown', 3);
    pointer(run, end, 3);
    assert.equal(frame().device, null);
    for (const button of [aim, run]) assert.equal(button.getAttribute('aria-pressed'), 'false');

    pointer(fire, 'pointerdown', 2);
    pointer(fire, 'pointerup', 2);
    pointer(fire, 'lostpointercapture', 2);
    const tap = frame();
    assert.ok(tap.fire && tap.firePressed, 'normal release still delivers a sub-frame tap');
    assert.equal(frame().device, null);
  });

  test(`${end} respects other pedal owners and the pad's capture transfer`, t => {
    const { touch, frame, doc } = controls(t);
    touch.setMode('vehicle', 'Exit', 'car');
    const { gas, brake } = touch.buttons;
    pointer(gas, 'pointerdown', 1);
    pointer(gas, 'lostpointercapture', 1); // implicit child capture transferred to the pad
    pointer(gas, 'pointerdown', 2);
    pointer(touch.pad, end, 2);
    assert.equal(driveControl(frame()).throttle, 1);
    doc.elementFromPoint = () => brake;
    pointer(touch.pad, 'pointermove', 1);
    pointer(touch.pad, end, 1);
    assert.equal(frame().device, null, 'no queued reverse tap');
    assert.equal(brake.classList.contains('on'), false);
    pointer(gas, 'pointerdown', 3);
    pointer(touch.pad, 'pointerup', 3);
    pointer(touch.pad, 'lostpointercapture', 3);
    assert.equal(driveControl(frame()).throttle, 1);
    assert.equal(frame().device, null);
    pointer(gas, 'pointerdown', 4);
    send(gas, 'blur'); // no key owned this pedal
    pointer(touch.pad, 'pointermove', 4);
    pointer(touch.pad, end, 4);
    assert.equal(frame().device, null, 'crossing pedals before cancellation leaves neither edge');
  });
}

test('only the owning pointer can finish Pause, and a successful tap pauses once', t => {
  const { touch, frame } = controls(t);
  const pause = touch.pauseBtn;
  const nav = withPad({ rt: 0.4 });
  assert.equal(pause.getAttribute('aria-label'), 'Pause');
  pointer(pause, 'pointerdown', 1);
  pointer(pause, 'pointerdown', 2);
  pointer(pause, 'pointerup', 2);
  const pending = frame(nav);
  assert.deepEqual([pending.pause, pending.device], [false, 'pad']);
  pointer(pause, 'pointerup', 1);
  pointer(pause, 'lostpointercapture', 1);
  const tap = frame(nav);
  assert.deepEqual([tap.pause, tap.device, tap.throttle], [true, 'touch', 0.4]);
  send(pause, 'click', { detail: 1 }); // a delayed compatibility click must not pause again
  const next = frame(nav);
  assert.deepEqual([next.pause, next.device], [false, 'pad']);
  pointer(pause, 'pointerdown', 1);
  assert.equal(frame(nav).pause, false);
  pointer(pause, 'pointercancel', 1);
  const cancelled = frame(nav);
  assert.deepEqual([cancelled.pause, cancelled.device], [false, 'pad']);
});

test('cancelling Pause preserves a completed tap, assistive click, Escape or controller Start', t => {
  const { touch, frame } = controls(t);
  const pause = touch.pauseBtn;
  const cancel = () => {
    pointer(pause, 'pointerdown', 2);
    pointer(pause, 'pointercancel', 2);
  };
  pointer(pause, 'pointerdown', 1);
  pointer(pause, 'pointerup', 1);
  cancel();
  assert.ok(frame().pause);
  assert.equal(frame().device, null);
  send(pause, 'click', { detail: 0 });
  cancel();
  assert.ok(frame().pause);
  assert.equal(frame().device, null);
  send(pause, 'keydown', { key: 'Escape', code: 'Escape' });
  cancel();
  const key = frame();
  assert.deepEqual([key.pause, key.device], [true, 'keys']);
  send(pause, 'keyup', { key: 'Escape', code: 'Escape' });
  const nav = withPad({ start: 1, lt: 0.65 });
  cancel();
  const start = frame(nav);
  assert.deepEqual([start.pause, start.device, start.aim], [true, 'pad', true]);
  assert.equal(frame(nav).pause, false, 'holding Start does not generate another edge');
});

test('a genuine touch still takes priority while keyboard and controller inputs combine', t => {
  const { canvas, touch, frame } = controls(t);
  const nav = withPad({ axes: [0.575, 0, 0, 0], rt: 0.8, lb: 1 });
  send(canvas, 'keydown', { key: 'w', code: 'KeyW' });
  pointer(touch.buttons.jump, 'pointerdown', 1);
  pointer(touch.pauseBtn, 'pointerdown', 2);
  pointer(touch.pauseBtn, 'lostpointercapture', 2);
  const i = frame(nav);
  assert.deepEqual([i.device, i.pause, i.jump, i.jumpHeld, i.forward], ['touch', false, true, true, 1]);
  assert.ok(Math.abs(i.strafe - 0.5) < 1e-6);
  assert.deepEqual([i.firePressed, i.aim, i.driveAim, i.driveFire, i.roll], [true, false, true, false, -1]);
  pointer(touch.buttons.jump, 'pointerup', 1);
  const next = frame(nav);
  assert.deepEqual([next.device, next.jumpHeld, next.firePressed, next.forward], ['pad', false, false, 1]);
});

test('pinch ownership survives an unrelated third contact and changes with the pair', t => {
  const { canvas, input } = controls(t);
  pointer(canvas, 'pointerdown', 1);
  pointer(canvas, 'pointerdown', 2, 20);
  pointer(canvas, 'pointermove', 2, 30); // +10
  pointer(canvas, 'pointerdown', 3, 100);
  pointer(canvas, 'pointermove', 2, 60); // zoom paused while three fingers touch
  pointer(canvas, 'pointercancel', 3);
  pointer(canvas, 'pointermove', 2, 65); // +5 from the new baseline
  pointer(canvas, 'pointerup', 2);
  pointer(canvas, 'lostpointercapture', 2);
  pointer(canvas, 'pointerdown', 4, 80);
  pointer(canvas, 'pointermove', 4, 10);
  pointer(canvas, 'lostpointercapture', 4);
  assert.equal(input.takePinch(), 15, 'the earlier pair finished normally before this cancellation');
  pointer(canvas, 'pointerdown', 5, 40);
  pointer(canvas, 'pointermove', 5, 30);
  assert.equal(input.takePinch(), -10);
  pointer(canvas, 'pointermove', 5, 20);
  pointer(canvas, 'pointercancel', 1);
  assert.equal(input.takePinch(), 0, 'only motion since the last poll can be cancelled');
});

test('a frame boundary and change of input owner cannot replay motion or drop keyboard and pad controls', t => {
  const { canvas, input, touch, frame } = controls(t);
  input.golfPad = { lx: -0.5, rt: 0.75 };
  send(canvas, 'keydown', { code: 'KeyW', key: 'w' });
  pointer(canvas, 'pointerdown', 1);
  pointer(canvas, 'pointermove', 1, 90, 90);
  pointer(canvas, 'pointercancel', 1);
  assert.deepEqual(input.driving(), { steer: -0.5, throttle: 1, brake: false });
  assert.ok(input.takePressed().has('KeyW'));
  send(canvas, 'keyup', { code: 'KeyW', key: 'w' });
  assert.deepEqual(input.driving(), { steer: -0.5, throttle: 0.75, brake: false });

  touch.setCombat({ show: true });
  const { fire } = touch.buttons;
  pointer(fire, 'pointerdown', 2);
  pointer(fire, 'pointermove', 2, 10, 5);
  pointer(fire, 'pointerup', 2);
  pointer(fire, 'pointerdown', 3);
  pointer(fire, 'pointermove', 3, 3, 7);
  const enter = { key: 'Enter', code: 'Enter' };
  send(fire, 'keydown', enter);
  assert.deepEqual(touch.look(input.takeDrag()), { dx: 13, dy: 12 });
  assert.equal(frame().firePressed, true);
  pointer(fire, 'pointermove', 3, 80, 90);
  pointer(fire, 'lostpointercapture', 3);
  const keyboard = frame();
  assert.deepEqual([keyboard.fire, keyboard.firePressed, keyboard.lookX, keyboard.lookY], [true, false, 0, 0]);
  send(fire, 'keyup', enter);
  assert.equal(frame().device, null);
});

test('a cancelled contact preserves focused keyboard holds and assistive clicks', t => {
  const { touch, input, frame } = controls(t);
  const { fire, gas } = touch.buttons;
  touch.setCombat({ show: true });
  const space = { key: ' ', code: 'Space' };
  send(fire, 'keydown', space);
  send(fire, 'blur');
  send(fire, 'keyup', space);
  assert.equal(frame().device, null, 'focus lost before keyup cannot fire a queued shot');
  assert.ok(send(fire, 'keydown', space).defaultPrevented);
  pointer(fire, 'pointerdown', 1);
  pointer(fire, 'pointercancel', 1);
  const shot = frame();
  assert.ok(shot.fire && shot.firePressed && !shot.jump && !shot.jumpHeld);
  assert.equal(frame().fire, true);
  send(fire, 'keyup', space);
  assert.equal(frame().device, null);
  send(fire, 'click', { detail: 0 });
  pointer(fire, 'pointerdown', 2);
  pointer(fire, 'lostpointercapture', 2);
  assert.equal(frame().firePressed, true);
  assert.equal(frame().device, null);
  pointer(fire, 'pointerdown', 3);
  send(fire, 'keydown', space);
  send(fire, 'keyup', space);
  pointer(fire, 'pointercancel', 3);
  const tap = frame();
  assert.ok(tap.fire && tap.firePressed, 'a completed key tap survives cancellation of the other owner');
  assert.equal(frame().device, null);

  touch.setMode('vehicle', 'Exit', 'car');
  send(gas, 'keydown', space);
  send(gas, 'keydown', { key: 'ArrowRight', code: 'ArrowRight' });
  pointer(gas, 'pointerdown', 3);
  pointer(touch.pad, 'pointercancel', 3);
  assert.equal(input.keys.size, 0);
  assert.deepEqual(driveControl(frame()), { throttle: 1, steer: 1, brake: false, handbrake: false });
  send(gas, 'blur');
  send(gas, 'focusout', { relatedTarget: null });
  assert.equal(frame().device, null);
});

test('hiding a button or the HUD and changing modes discard pending slides and presses', t => {
  const { touch, frame } = controls(t);
  const { fire } = touch.buttons;
  for (const hide of [
    () => touch.setCombat({ show: false }),
    () => { touch.visible = false; touch.visible = true; },
    () => touch.setMode('vehicle', 'Exit', 'car'),
  ]) {
    touch.setCombat({ show: true });
    pointer(fire, 'pointerdown', 1);
    pointer(fire, 'pointermove', 1, 20, -10);
    hide();
    pointer(fire, 'pointermove', 1, 30, -20);
    pointer(fire, 'pointerup', 1);
    assert.equal(fire.hasPointerCapture(1), false);
    assert.equal(frame().device, null);
  }
});

test('social panel blocks game input until it closes, including the asynchronous pointer unlock', t => {
  const { input, touch, canvas, win, doc, frame } = controls(t);
  let open = false;
  input.controlsBlocked = () => open;
  pointer(canvas, 'pointerdown', 1);
  send(canvas, 'keydown', { key: 'w', code: 'KeyW' });
  open = true;
  input.release();
  touch.release();
  doc.pointerLockElement = canvas;
  send(canvas, 'mousedown', { button: 0 });
  send(win, 'mousemove', { movementX: 13, movementY: 11 });
  assert.equal(frame().device, null);
  doc.pointerLockElement = null;
  send(doc, 'pointerlockchange');
  send(canvas, 'keydown', { key: 'w', code: 'KeyW', repeat: true });
  pointer(canvas, 'pointerdown', 2);
  pointer(canvas, 'pointermove', 2, 4, 8);
  assert.equal(send(canvas, 'wheel', { deltaY: 45 }).defaultPrevented, false);
  open = false;
  pointer(canvas, 'pointermove', 2, 40, 80);
  assert.equal(frame().device, null);
  assert.equal(input.takePinch(), 0);
  assert.deepEqual(input.takeWheel(), { pixels: 0, notches: 0 });
  send(canvas, 'wheel', { deltaY: 10 });
  assert.deepEqual(input.takeWheel(), { pixels: 10, notches: 0 });
  send(canvas, 'keydown', { key: 'w', code: 'KeyW', repeat: true });
  assert.equal(frame().forward, 1);
  send(win, 'keyup', { key: 'w', code: 'KeyW' });
  assert.equal(frame().device, null);
});

test('losing mouse lock clears even a released shot and leaves keyboard input alone', t => {
  const { canvas, win, doc, frame } = controls(t);
  doc.pointerLockElement = canvas;
  send(canvas, 'keydown', { key: 'w', code: 'KeyW' });
  send(canvas, 'mousedown', { button: 0 });
  send(win, 'mouseup', { button: 0 });
  send(canvas, 'mousedown', { button: 2 });
  send(win, 'mousemove', { movementX: 12, movementY: 13 });
  doc.pointerLockElement = null;
  send(doc, 'pointerlockchange');
  const i = frame();
  assert.deepEqual([i.forward, i.fire, i.firePressed, i.aim, i.lookX, i.lookY], [1, false, false, false, 0, 0]);
  send(win, 'keyup', { code: 'KeyW' });
  doc.pointerLockElement = canvas;
  send(canvas, 'mousedown', { button: 0 });
  send(canvas, 'pointercancel', { pointerId: 1, pointerType: 'mouse' });
  assert.equal(frame().device, null);
  send(canvas, 'mousedown', { button: 0 });
  pointer(canvas, 'pointercancel', 2);
  assert.equal(frame().firePressed, true, 'a different pointer cannot cancel the mouse');
});

test('rejected captures leave no orphaned gesture, pedal or action', t => {
  const { touch, canvas, frame } = controls(t);
  const { gas, fire } = touch.buttons;
  for (const el of [touch.base, touch.pad, fire, canvas, touch.pauseBtn]) {
    el.setPointerCapture = () => { throw new Error('inactive pointer'); };
  }
  touch.setCombat({ show: true });
  pointer(fire, 'pointerdown', 1);
  pointer(touch.base, 'pointerdown', 2);
  pointer(canvas, 'pointerdown', 3);
  pointer(canvas, 'pointermove', 3, 100, 100);
  pointer(touch.pauseBtn, 'pointerdown', 5);
  pointer(touch.pauseBtn, 'pointerup', 5);
  assert.equal(frame().device, null);
  touch.setMode('vehicle', 'Exit', 'car');
  pointer(gas, 'pointerdown', 4);
  assert.equal(frame().device, null);
  delete touch.pad.setPointerCapture;
  pointer(gas, 'pointerdown', 4);
  assert.equal(driveControl(frame()).throttle, 1);
});
