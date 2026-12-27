// Where the survey has a tree that has stepped back from a street (treesOffStreets in roadside-posts.js). Crown shapes,
// species and photo notes are filed under the surveyed spot, so whoever looks a tree up by its place asks here first.
const key = (x, z) => x * 262144 + z;
const homes = new WeakMap();

/** (x, z) => the surveyed [x, z] of the tree standing there. */
export function treeHome(course) {
  const rows = course?.steppedTrees;
  if (!rows?.length) return (x, z) => [x, z];
  if (!homes.has(rows)) homes.set(rows, new Map(rows.map(([x, z, u, v]) => [key(u, v), [x, z]])));
  const home = homes.get(rows);
  return (x, z) => home.get(key(x, z)) ?? [x, z];
}
