// Game-controller input: reads objects shaped like the browser Gamepad interface
// ({axes: number[], buttons: [{pressed, value}], mapping}) into a plain state. Pure: no DOM.

/** Button indices of the W3C "standard" gamepad mapping (Xbox names; A is the bottom face button). */
export const BUTTONS = Object.freeze({
  a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15,
});

/** Digital buttons in a pad state, in the order PadEdges reports them. Triggers count as pressed past half travel. */
const DIGITAL = ['a', 'b', 'x', 'y', 'lb', 'rb', 'back', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];
const TRIGGER_PRESS = 0.5;

const axis = (pad, i) => {
  const v = pad.axes?.[i];
  return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
};

const button = (pad, i) => pad.buttons?.[i] ?? null;

function pressed(pad, i) {
  const b = button(pad, i);
  if (!b) return false;
  return Boolean(b.pressed) || (Number.isFinite(b.value) && b.value > TRIGGER_PRESS);
}

function analog(pad, i) {
  const b = button(pad, i);
  if (!b) return 0;
  if (Number.isFinite(b.value)) return Math.max(0, Math.min(1, b.value));
  return b.pressed ? 1 : 0;
}

/**
 * Radial dead zone with rescaling: tilts under `deadzone` read 0, the output then rises from 0 to 1
 * between the dead zone and full tilt, and the direction is kept. Magnitude never exceeds 1.
 */
function stick(x, y, deadzone) {
  const m = Math.hypot(x, y);
  if (m <= deadzone || m === 0) return [0, 0];
  const scaled = Math.min(1, (m - deadzone) / (1 - deadzone));
  return [(x / m) * scaled, (y / m) * scaled];
}

/**
 * Read a gamepad into a plain state.
 * @param {{axes?: number[], buttons?: Array<{pressed: boolean, value: number}|null>, mapping?: string}|null} pad
 *   a browser Gamepad or an object shaped like one; null or undefined reads as an idle pad.
 * @param {number} [deadzone=0.15] radial stick dead zone, 0..1
 * @returns {{lx:number, ly:number, rx:number, ry:number, lt:number, rt:number,
 *   a:boolean, b:boolean, x:boolean, y:boolean, lb:boolean, rb:boolean, start:boolean, back:boolean,
 *   l3:boolean, r3:boolean, up:boolean, down:boolean, left:boolean, right:boolean}}
 *   Sticks are -1..1 in the browser convention: +x right, +y DOWN (so "forward" is -ly).
 *   Triggers lt/rt are 0..1. Non-standard mappings are read with the standard indices as a best guess.
 */
export function readPad(pad, deadzone = 0.15) {
  const p = pad ?? {};
  const [lx, ly] = stick(axis(p, 0), axis(p, 1), deadzone);
  const [rx, ry] = stick(axis(p, 2), axis(p, 3), deadzone);
  const state = { lx, ly, rx, ry, lt: analog(p, BUTTONS.lt), rt: analog(p, BUTTONS.rt) };
  for (const name of DIGITAL) state[name] = pressed(p, BUTTONS[name]);
  return state;
}

/** Turns successive pad states into press and release events. */
export class PadEdges {
  constructor() {
    /** @type {Set<string>} buttons down in the previous state */
    this.down = new Set();
  }

  /**
   * Compare a state from readPad with the previous one.
   * @param {ReturnType<typeof readPad>} state
   * @returns {{pressed: Set<string>, released: Set<string>}} button names (as in readPad, plus 'lt'/'rt'
   *   past half travel) that went down or up since the last call
   */
  update(state) {
    const now = new Set();
    for (const name of DIGITAL) if (state?.[name]) now.add(name);
    if ((state?.lt ?? 0) > TRIGGER_PRESS) now.add('lt');
    if ((state?.rt ?? 0) > TRIGGER_PRESS) now.add('rt');
    const pressedNow = new Set();
    const released = new Set();
    for (const name of now) if (!this.down.has(name)) pressedNow.add(name);
    for (const name of this.down) if (!now.has(name)) released.add(name);
    this.down = now;
    return { pressed: pressedNow, released };
  }
}

/**
 * The first connected gamepad, or null.
 * @param {{getGamepads?: () => ArrayLike<object|null>|null}|undefined} nav usually `navigator`
 * @returns {object|null} tolerates a missing getGamepads, one that throws, null slots and array-like lists
 */
export function firstPad(nav) {
  let list;
  try {
    list = nav?.getGamepads?.();
  } catch {
    return null;
  }
  if (!list) return null;
  for (let i = 0; i < (list.length ?? 0); i++) {
    const p = list[i];
    if (p && p.connected !== false) return p;
  }
  return null;
}
