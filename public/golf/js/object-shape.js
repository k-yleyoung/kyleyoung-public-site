// The engine compiles fast code for the exact property list of the objects it meets, and throws that code away when a
// car or a person turns up with another list: one property added later, in another order, or deleted. With thirty cars
// and thirty people that cost more than the simulation itself. So each family is made with every property it will ever
// have, `undefined` until used, and nothing is deleted from it.

/**
 * Store a fraction in every number of one throwaway object, so the engine keeps the family's numbers as fractions from
 * the start instead of finding out in the middle of a drive.
 * @param {object} sample a fresh object of the family
 * @param {string[]} [whole] properties that only ever hold whole numbers (ids, indices)
 */
export function settleShape(sample, whole = []) {
  for (const k of Object.keys(sample)) if (typeof sample[k] === 'number' && !whole.includes(k)) sample[k] = 0.5;
}
