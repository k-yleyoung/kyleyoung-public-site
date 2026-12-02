import test from 'node:test';
import { Input } from '../../public/golf/js/input.js';
import assert from 'node:assert/strict';
import { BUTTONS, readPad, PadEdges, firstPad } from '../../public/golf/js/gamepad.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

/** A plain object shaped like the browser Gamepad interface. */
function pad({ axes = [0, 0, 0, 0], down = [], values = {}, mapping = 'standard', connected = true } = {}) {
  const buttons = [];
  for (let i = 0; i < 17; i++) {
    const value = values[i] ?? (down.includes(i) ? 1 : 0);
    buttons.push({ pressed: down.includes(i) || value > 0.5, value });
  }
  return { axes, buttons, mapping, connected };
}

const NAMES = ['a', 'b', 'x', 'y', 'lb', 'rb', 'back', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];

test('readPad(null) is an all-zero state with every field', () => {
  const s = readPad(null);
  for (const k of ['lx', 'ly', 'rx', 'ry', 'lt', 'rt']) assert.equal(s[k], 0, k);
  for (const k of NAMES) assert.equal(s[k], false, k);
  assert.deepEqual(readPad(undefined), s);
});

test('standard-mapping button indices', () => {
  const expected = {
    a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15,
  };
  assert.deepEqual({ ...BUTTONS }, expected);
  for (const name of NAMES) {
    const s = readPad(pad({ down: [expected[name]] }));
    for (const other of NAMES) assert.equal(s[other], other === name, `${name} pressed, reading ${other}`);
  }
  assert.equal(readPad(pad({ values: { 6: 0.4 } })).lt, 0.4);
  assert.equal(readPad(pad({ values: { 7: 1 } })).rt, 1);
});

test('stick axes: left 0/1, right 2/3, browser sign convention (+y is down)', () => {
  const s = readPad(pad({ axes: [1, 0, 0, -1] }));
  assert.ok(near(s.lx, 1) && near(s.ly, 0));
  assert.ok(near(s.rx, 0) && near(s.ry, -1));
  const t = readPad(pad({ axes: [0, 1, -1, 0] }));
  assert.ok(near(t.ly, 1) && near(t.rx, -1));
});

test('radial dead zone: small tilts read 0 in every direction', () => {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const s = readPad(pad({ axes: [0.14 * Math.cos(a), 0.14 * Math.sin(a), 0.1 * Math.cos(a), 0.1 * Math.sin(a)] }));
    assert.equal(s.lx, 0);
    assert.equal(s.ly, 0);
    assert.equal(s.rx, 0);
    assert.equal(s.ry, 0);
  }
  // Radial, not per-axis: a diagonal whose components are each under the dead zone still reads 0,
  // and a push along one axis keeps its other component (no snapping to the axis).
  const diag = readPad(pad({ axes: [0.1, 0.1, 0, 0] }));
  assert.equal(diag.lx, 0);
  const off = readPad(pad({ axes: [0.9, 0.1, 0, 0] }));
  assert.ok(off.ly > 0.05, `ly ${off.ly}`);
  // A custom dead zone.
  assert.equal(readPad(pad({ axes: [0.25, 0, 0, 0] }), 0.3).lx, 0);
  assert.ok(readPad(pad({ axes: [0.25, 0, 0, 0] }), 0.1).lx > 0);
});

test('radial scaling: starts at 0 just past the dead zone, reaches 1 at full tilt, keeps direction', () => {
  const just = readPad(pad({ axes: [0.151, 0, 0, 0] }));
  assert.ok(just.lx > 0 && just.lx < 0.01, `just past ${just.lx}`);
  const half = readPad(pad({ axes: [0.575, 0, 0, 0] }));
  assert.ok(near(half.lx, 0.5, 1e-9), `half ${half.lx}`);
  const full = readPad(pad({ axes: [1, 0, 0, 0] }));
  assert.ok(near(full.lx, 1));
  // Full tilt on a diagonal (pads report up to ~(0.75, 0.75) or even (1, 1)): magnitude capped at 1.
  for (const v of [Math.SQRT1_2, 0.85, 1]) {
    const s = readPad(pad({ axes: [v, -v, 0, 0] }));
    assert.ok(Math.hypot(s.lx, s.ly) <= 1 + 1e-12, `diag ${v}`);
    assert.ok(near(s.lx, -s.ly), 'direction kept');
  }
  // Monotonic in tilt.
  let last = -1;
  for (let m = 0; m <= 1; m += 0.01) {
    const v = readPad(pad({ axes: [0, m, 0, 0] })).ly;
    assert.ok(v >= last, `monotonic at ${m}`);
    last = v;
  }
});

test('tolerates short or odd arrays and non-standard mappings', () => {
  const s = readPad({ axes: [0.9], buttons: [{ pressed: true, value: 1 }], mapping: '' });
  assert.ok(s.lx > 0.8);
  assert.equal(s.ly, 0);
  assert.equal(s.a, true);
  assert.equal(s.b, false);
  assert.equal(s.rt, 0);
  const n = readPad({ axes: [NaN, 0.5], buttons: [null, { pressed: false, value: 0.9 }] });
  assert.equal(n.lx, 0);
  assert.ok(n.ly > 0);
  assert.equal(n.a, false);
  assert.equal(n.b, true, 'an analog value over half counts as pressed');
  const t = readPad({ axes: [], buttons: [] });
  assert.equal(t.lt, 0);
});

test('PadEdges reports presses and releases once', () => {
  const edges = new PadEdges();
  let e = edges.update(readPad(pad({ down: [0, 12] })));
  assert.deepEqual([...e.pressed].sort(), ['a', 'up']);
  assert.equal(e.released.size, 0);
  e = edges.update(readPad(pad({ down: [0, 12] })));
  assert.equal(e.pressed.size, 0, 'held is not a new press');
  assert.equal(e.released.size, 0);
  e = edges.update(readPad(pad({ down: [12, 5] })));
  assert.deepEqual([...e.pressed], ['rb']);
  assert.deepEqual([...e.released], ['a']);
  e = edges.update(readPad(null));
  assert.deepEqual([...e.released].sort(), ['rb', 'up']);
  assert.equal(e.pressed.size, 0);
});


test('round cart pedals keep trigger pressure and hold when both pedals are down', () => {
  const driving = (keys, rt, lt, pedals = {}) => Input.prototype.driving.call({
    keys: new Set(keys), golfPad: { rt, lt, lx: 0.4 }, stick: { active: false },
    pedal: { go: false, back: false, brake: false, ...pedals },
  });
  assert.deepEqual(driving([], 0, 0.3), { throttle: -0.3, steer: 0.4, brake: false });
  assert.deepEqual(driving([], 0.55, 0.3), { throttle: 0, steer: 0.4, brake: true });
  assert.equal(driving(['KeyW', 'KeyS'], 0, 0).brake, true);
  assert.equal(driving([], 0, 0, { go: true, back: true }).brake, true);
});

test('PadEdges treats a trigger pulled past half as a button press', () => {
  const edges = new PadEdges();
  assert.equal(edges.update(readPad(pad({ values: { 7: 0.3 } }))).pressed.size, 0);
  assert.deepEqual([...edges.update(readPad(pad({ values: { 7: 0.8 } }))).pressed], ['rt']);
  assert.deepEqual([...edges.update(readPad(pad({ values: { 7: 0.2 } }))).released], ['rt']);
});

test('firstPad finds the first connected pad and tolerates missing APIs and nulls', () => {
  const p = pad();
  const q = pad();
  assert.equal(firstPad({ getGamepads: () => [null, p, q] }), p);
  assert.equal(firstPad({ getGamepads: () => [pad({ connected: false }), q] }), q);
  assert.equal(firstPad({ getGamepads: () => [null, null, null, null] }), null);
  assert.equal(firstPad({ getGamepads: () => null }), null);
  assert.equal(firstPad({}), null);
  assert.equal(firstPad(undefined), null);
  assert.equal(firstPad({ getGamepads: () => { throw new Error('blocked by permissions policy'); } }), null);
  // Older browsers return an array-like GamepadList.
  assert.equal(firstPad({ getGamepads: () => ({ length: 2, 0: null, 1: p }) }), p);
});
