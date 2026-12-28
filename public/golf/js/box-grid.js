// Which of many boxes may hold a point, without asking each: streets, outlines, whatever is looked up for every tree or post.
const NONE = Object.freeze([]);
const key = (i, j) => (i + 32768) * 65536 + j + 32768;

/** @param {Iterable<number[]>} boxes [x0, z0, x1, z1], edges included @returns {(x, z) => number[]} their numbers, lowest first */
export function boxGrid(boxes, size = 64) {
  const cells = new Map();
  let n = 0;
  for (const [x0, z0, x1, z1] of boxes) {
    for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
      const list = cells.get(key(i, j));
      if (list) list.push(n); else cells.set(key(i, j), [n]);
    }
    n++;
  }
  return (x, z) => cells.get(key(Math.floor(x / size), Math.floor(z / size))) ?? NONE;
}

/** The box around an outline; an empty one for none, which no point finds. */
export function boxOf(poly) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of poly ?? []) {
    if (x < box[0]) box[0] = x;
    if (z < box[1]) box[1] = z;
    if (x > box[2]) box[2] = x;
    if (z > box[3]) box[3] = z;
  }
  return box;
}
