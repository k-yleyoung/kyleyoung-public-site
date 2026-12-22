// A house's surveyed drive may be carried on to the road's edge (carryDrives in paving-survey.js); nothing else of it may change.
import assert from 'node:assert/strict';

const WIDEST = 8.6; // m, a verge of 8.5
const BEND = Math.tan(21 * Math.PI / 180);

/** `drive` is `source`, or `source` with its street end further out on its own line, or with one point in front at a bend of up to 20 degrees. */
export function assertSameDrive(drive, source, note = '') {
  const { path, widths, ...rest } = drive, { path: old, widths: oldWidths, ...oldRest } = source;
  assert.deepEqual(rest, oldRest, note);
  const added = path.length - old.length;
  assert.ok(added === 0 || added === 1, `${note} ${path.length} points instead of ${old.length}`);
  assert.deepEqual(path.slice(1), old.slice(1 - added), note);
  assert.deepEqual(widths, added && Array.isArray(oldWidths) ? [oldWidths[0], ...oldWidths] : oldWidths, note);
  const [[x, z]] = path, [[a, b], [c, d]] = old, length = Math.hypot(a - c, b - d), u = (a - c) / length, v = (b - d) / length;
  const along = (x - a) * u + (z - b) * v, aside = Math.abs((x - a) * v - (z - b) * u);
  assert.ok(along >= -1e-9 && Math.hypot(x - a, z - b) <= WIDEST, `${note} street end ${along.toFixed(2)} m further out`);
  assert.ok(aside <= (added ? along * BEND : 1e-6), `${note} street end ${aside.toFixed(2)} m beside its line`);
}
