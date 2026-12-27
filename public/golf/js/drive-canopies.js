// Canopies over a drive that the map draws as part of the building, with walls across the drive: the two entrances of
// Hedrick Medical Center, the white building on North Washington Street (street photo 3681) and the long one east of it.
// Each becomes an open cover on posts and the wall behind it closes. Heights from the laser scan.
// Two outlines are corrected as well where they reach into a road that the aerial shows open. Coordinates only.
const cover = (roofColour, trim) => ({ source: 'seen', form: 'carport', roof: 'flat', roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .6 });

// `drop`: corners of the outline that belong to the canopy; `add`: the wall's new corners in their place.
export const DRIVE_CANOPIES = Object.freeze([
  { of: 92, id: -2122201, height: 4.8, drop: [[359.6, -949.4], [355.7, -954.7], [351.8, -950.6], [354.8, -946.5]], add: [[358.4, -942.2]],
    poly: [[363, -946], [359.6, -949.4], [355.7, -954.7], [351.8, -950.6], [354.8, -946.5], [358.4, -942.2]],
    posts: [[355.6, -953.9], [352.5, -950.5], [357, -943.9], [361.8, -947.1]], style: cover('#dcdad3', '#d3cbbb') },
  { of: 92, id: -2122202, height: 5, drop: [[359.2, -890.2], [353.7, -889.3], [350.5, -887.7], [353, -880.9], [356.7, -882], [359.7, -882.4]], add: [],
    poly: [[363.6, -889.9], [359.2, -890.2], [353.7, -889.3], [350.5, -887.7], [353, -880.9], [356.7, -882], [359.7, -882.4], [364.3, -883.1]],
    posts: [[354, -888.7], [354.6, -882], [362.9, -889.3], [363.5, -883.6]], style: cover('#dcdad3', '#d3cbbb') },
  { of: 582586354, id: -2122203, height: 5.3, drop: [[699.6, -1850.1], [698.2, -1853.9], [712.5, -1859.1], [713.9, -1855.4]], add: [],
    poly: [[700.3, -1848.2], [698.2, -1853.9], [712.5, -1859.1], [714.8, -1853.1]],
    posts: [[698.8, -1853.5], [703.4, -1855.2], [707.7, -1856.8], [712.2, -1858.4]], style: cover('#ecebe6', '#4b443d') },
  { of: 553158212, id: -2122204, height: 3.4, drop: [[823.1, -1810.8], [823, -1807.5], [814.4, -1807.6], [814.5, -1811], [814.5, -1815.9]], add: [[823.2, -1816.1]],
    poly: [[814.5, -1816], [823.2, -1816.1], [823, -1807.5], [814.4, -1807.6]],
    posts: [[814.8, -1808], [822.6, -1807.9], [814.9, -1815.6], [822.8, -1815.7]], style: cover('#7f9a8c', '#dedad0') },
]);
export const OUTLINE_FIXES = Object.freeze([
  { id: 639948248, move: [[810.2, 2527.5], [814, 2527.4]] }, // the feed mill: its corner stood in South Brunswick Street
  { id: 2360023994, move: [[4735.4, 3794.9], [4726.9, 3794.6]], drop: [[4735.2, 3803.6], [4726.5, 3803.3]] }, // a long shed; the arm is the bare yard beside it
]);

const same = ([a, b], [x, z]) => Math.hypot(a - x, b - z) < .15;

/** World-build hook: opens the canopies and corrects the outlines. Another map, or an outline already changed, is left alone. */
export function openDriveCanopies(course) {
  if (!course.buildings?.length) return course;
  const has = (b, points) => points.every((p) => b.poly?.some((q) => same(p, q)));
  let list = course.buildings;
  const change = (id, points, next) => {
    const at = list.findIndex((b) => b.id === id && has(b, points));
    if (at < 0) return false;
    if (list === course.buildings) list = list.slice();
    list[at] = { ...list[at], poly: next(list[at].poly) };
    return true;
  };
  for (const { of, drop, add, height, posts, ...row } of DRIVE_CANOPIES) {
    const opened = change(of, drop, (poly) => {
      const first = poly.findIndex((p, i) => drop.some((q) => same(p, q)) && !drop.some((q) => same(poly.at(i - 1), q)));
      return poly.flatMap((p, i) => [...(i === first ? add : []), ...(drop.some((q) => same(p, q)) ? [] : [p])]);
    });
    if (opened) list.splice(list.findIndex((b) => b.id === of) + 1, 0, { kind: 'carport', name: '', front: 0, roof: 'flat', height, ridge: height, door: null, closed: true, coverPosts: posts, coverPostWidth: .4, coverThickness: .7, fit: { continuousCover: true }, ...row });
  }
  for (const { id, move: [from, to], drop = [] } of OUTLINE_FIXES) {
    change(id, [from, ...drop], (poly) => poly.filter((p) => !drop.some((q) => same(p, q))).map((p) => (same(p, from) ? to : p)));
  }
  course.buildings = list;
  return course;
}
