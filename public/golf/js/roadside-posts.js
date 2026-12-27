// Poles, lamps, signs, hydrants and mailboxes were placed a set distance from the streets as the road map has them. Where a
// street now lies elsewhere or is wider (street-lines.js, street-widths.js, kerb-parking.js) they step out of it, with
// their lamps, and the wires hang between the poles where they stand now.
import { paving } from './street-lines.js';

export const POSTS = new Set(['light', 'pole', 'steel-pole', 'hydrant', 'road-sign', 'stop-fixture', 'mailbox']);

const SMALL = new Set(['footway', 'path', 'steps', 'cycleway']);
// Metres from the edge of the paving: what a post keeps at least, a pole with its lamp more than a sign, and what is usual.
const ALLEY = .35, NEAR = .6, POLE = .95, USUAL = 1.35;
const onPole = (item) => item.type === 'pole' || item.mount === 'pole' || item.post === 'pole';

/** The props with every post at `to(x, z, item)`, or where it was if that is null. Items that change are copies. */
export function movePosts(props, to) {
  const copies = new Map();
  const copy = (item) => {
    if (!item || typeof item !== 'object') return item;
    const known = copies.get(item);
    if (known) return known;
    const next = { ...item };
    copies.set(item, next);
    const at = Number.isFinite(item.x) && to(item.x, item.z, item);
    if (at) [next.x, next.z] = at;
    if (item.prev) next.prev = copy(item.prev); // the pole its wire comes from
    return next;
  };
  return props.map((item) => (POSTS.has(item?.type) ? copy(item) : item));
}

const inside = (x, z, poly) => {
  let within = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) within = !within;
  }
  return within;
};

/** Where the point of the line nearest to x, z is: distance along no matter, only the offset and the way out of the street. */
function beside(pts, x, z) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, square = dx * dx + dz * dz;
    if (!square) continue;
    const t = ((x - ax) * dx + (z - az) * dz) / square, u = Math.max(0, Math.min(1, t)), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) {
      const side = (x - ax) * -dz + (z - az) * dx < 0 ? -1 : 1, length = Math.sqrt(square);
      best = { d, on: t >= 0 && t <= 1, px, pz, nx: -dz / length * side, nz: dx / length * side };
    }
  }
  return best;
}

/** World-build hook: `before` are the roads as the map has them. Changes `course.surveyedStreetProps` and the roads' own poles. */
export function postsOffStreets(course, before) {
  const was = new Map(course.movedStreets?.map((row) => [row.index, row.was])), changed = [];
  course.roads.forEach((road, index) => {
    if (SMALL.has(road.kind) || !(road.pts?.length > 1) || !(was.has(index) || road.width > before[index].width + .2)) return;
    const xs = road.pts.map(([x]) => x), zs = road.pts.map(([, z]) => z), room = road.width / 2 + 1;
    changed.push({ road, moved: was.has(index), old: was.get(index) ?? road.pts, mapped: before[index].width / 2, box: [Math.min(...xs) - room, Math.min(...zs) - room, Math.max(...xs) + room, Math.max(...zs) + room] });
  });
  if (!changed.length) return;
  const covered = paving(course.roads);
  const to = (x, z, item) => {
    const pole = onPole(item);
    for (const { road, moved, old, mapped, box: [a, b, c, d] } of changed) {
      if (x < a || x > c || z < b || z > d) continue;
      const now = beside(road.pts, x, z), half = road.width / 2, near = road.kind === 'service' ? ALLEY : pole ? POLE : NEAR;
      if (!now.on || now.d >= half + (pole ? near : .35)) continue;
      const own = moved ? beside(old, x, z).d - mapped : 0; // it keeps its distance from the edge of a street that moved
      const gaps = [Math.max(near, Math.min(USUAL, own)), near, 2, 2.6];
      for (const [gap, room] of [...gaps.map((gap) => [gap, near - .05]), ...gaps.map((gap) => [gap, .1]), [.15, .1]]) {
        const at = [now.px + now.nx * (half + gap), now.pz + now.nz * (half + gap)];
        if (!covered(...at, room) && !course.buildings?.some(({ poly }) => poly && Math.abs(poly[0][0] - at[0]) < 150 && Math.abs(poly[0][1] - at[1]) < 150 && inside(...at, poly))) return at;
      }
    }
    return null;
  };
  const POLES = { type: 'pole' };
  if (course.surveyedStreetProps) course.surveyedStreetProps = movePosts(course.surveyedStreetProps, to);
  course.roads = course.roads.map((road) => {
    if (!road.utilityPoles?.some(([x, z]) => to(x, z, POLES))) return road;
    return { ...road, utilityPoles: road.utilityPoles.map(([x, z, ...detail]) => [...(to(x, z, POLES) ?? [x, z]), ...detail]) };
  });
}
