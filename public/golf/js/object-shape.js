// The engine compiles fast code for the exact property list of the objects it meets, and throws that code away when a
// car or a person turns up with another list: one property added later, in another order, or deleted. With thirty cars
// and thirty people that cost more than the simulation itself. So each family is made with every property it will ever
// have, `undefined` until used, and nothing is deleted from it.

// The samples below are kept: the engine forgets a property list that no object has any more, and the first cars and
// people come long after loading.
const settled = [];

/**
 * Store a fraction in every number of one throwaway object, so the engine keeps the family's numbers as fractions from
 * the start instead of finding out in the middle of a drive.
 * @param {object} sample a fresh object of the family
 * @param {string[]} [whole] properties that only ever hold whole numbers (ids, indices)
 */
export function settleShape(sample, whole = []) {
  for (const k of Object.keys(sample)) if (typeof sample[k] === 'number' && !whole.includes(k)) sample[k] = 0.5;
  settled.push(sample);
}

/**
 * Math.hypot(x, y), the same to the last bit, but ten times faster: the engine's own takes any number of arguments,
 * so it lists them in a throwaway array, and the simulation asks a thousand times a frame.
 */
export function hypot(x, y) {
  const a = Math.abs(x), b = Math.abs(y), max = a > b ? a : b;
  if (!(max > 0 && max < Infinity) || a !== a || b !== b) return Math.hypot(x, y); // zero, NaN or infinite
  const p = a / max, q = b / max;
  return Math.sqrt(p * p + q * q) * max;
}

/** Math.hypot(x, y, z), likewise: with the engine's correction for what adding the first two squares rounded off. */
export function hypot3(x, y, z) {
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), max = a > b ? (a > c ? a : c) : b > c ? b : c;
  if (!(max > 0 && max < Infinity) || a !== a || b !== b || c !== c) return Math.hypot(x, y, z);
  const p = a / max, q = b / max, r = c / max, pp = p * p, qq = q * q, s = pp + qq;
  return Math.sqrt(s + (r * r - (s - pp - qq))) * max;
}
