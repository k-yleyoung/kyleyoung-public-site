// Pure helpers that shape raw analogue input into comfortable control values. No DOM.

/**
 * Radial dead zone with an outer saturation ring. Tilts inside `deadZone` read 0, tilts beyond
 * `outer` read full, and the range between is rescaled so output rises smoothly from 0 to 1.
 * Direction is kept and magnitude never exceeds 1.
 * @param {number} x
 * @param {number} y
 * @param {{deadZone?: number, outer?: number}} [o]
 * @returns {{x: number, y: number}}
 */
export function shapeStick(x, y, { deadZone = 0.1, outer = 1 } = {}) {
  x = Number.isFinite(x) ? x : 0;
  y = Number.isFinite(y) ? y : 0;
  const m = Math.hypot(x, y);
  if (m <= deadZone || m === 0) return { x: 0, y: 0 };
  const span = Math.max(1e-6, outer - deadZone);
  const scaled = Math.min(1, (m - deadZone) / span);
  return { x: x / m * scaled, y: y / m * scaled };
}

/** Touch-stick profiles. Steering keeps its established feel; walking ignores thumb tremor and
 * reaches full tilt a little inside the ring so running needs no edge-of-glass stretch. */
export const TOUCH_STICK = Object.freeze({
  steer: Object.freeze({ deadZone: 0.13, outer: 1 }),
  move: Object.freeze({ deadZone: 0.1, outer: 0.9 }),
});

/** Keys whose keyup macOS drops while Command is held; cleared when Command is released. */
export function isModifier(code) {
  return /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/.test(code);
}
