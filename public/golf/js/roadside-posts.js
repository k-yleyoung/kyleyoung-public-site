// Poles, lamps, signs, hydrants and mailboxes were placed a set distance from the streets as the road map has them. Where a
// street now lies elsewhere or is wider (street-lines.js, street-widths.js, kerb-parking.js) they step out of it, with
// their lamps, and the wires hang between the poles where they stand now.
import { SURFACE } from './config.js';
import { turnDrives } from './drive-direction.js';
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
  course.changedStreets = changed.map(({ road }) => road);
  if (!changed.length) return;
  const covered = paving(course.roads);
  const to = (x, z, item) => {
    const pole = onPole(item);
    for (const { road, moved, old, mapped, box: [a, b, c, d] } of changed) {
      if (x < a || x > c || z < b || z > d) continue;
      const now = beside(road.pts, x, z), half = road.width / 2, near = road.kind === 'service' ? ALLEY : pole ? POLE : NEAR;
      if (!now.on || now.d >= half + (pole ? near : .35)) continue;
      const own = moved ? beside(old, x, z).d - mapped : 0; // it keeps its distance from the edge of a street that moved
      const gaps = [Math.max(near, Math.min(USUAL, own)), ...(near < POLE ? [POLE, .7, .5] : []), near, 2, 2.6];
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
    if (road.bladePosts?.some((p) => p && to(...p, POLES))) road = { ...road, bladePosts: road.bladePosts.map((p) => (p && to(...p, POLES)) ?? p) }; // the post with the street names
    if (!road.utilityPoles?.some(([x, z]) => to(x, z, POLES))) return road;
    return { ...road, utilityPoles: road.utilityPoles.map(([x, z, ...detail]) => [...(to(x, z, POLES) ?? [x, z]), ...detail]) };
  });
}

const streetsNear = (course) => (course.changedStreets ?? []).map((road) => {
  const xs = road.pts.map(([x]) => x), zs = road.pts.map(([, z]) => z), room = road.width / 2 + 2;
  return { pts: road.pts, half: road.width / 2, box: [Math.min(...xs) - room, Math.min(...zs) - room, Math.max(...xs) + room, Math.max(...zs) + room] };
});

/** Trunks a street now runs over step back on to its verge. `course.steppedTrees` lists them: from x, z to x, z. Call it when the ground is known. */
export function treesOffStreets(world) {
  const streets = streetsNear(world.course), stepped = [];
  if (!streets.length) return;
  const posts = [...(world.course.surveyedStreetProps ?? []).filter((p) => POSTS.has(p?.type)).map((p) => [p.x, p.z]), ...world.course.roads.flatMap((road) => road.utilityPoles ?? [])];
  const open = (x, z) => !posts.some((p) => Math.abs(p[0] - x) < 1.1 && Math.abs(p[1] - z) < 1.1) && world.streetSurfaceAt(x, z) === SURFACE.ROUGH && !world.buildingAt(x, z);
  let trees = world.trees;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1];
    for (const { pts, half, box: [a, b, c, d] } of streets) {
      if (x < a || x > c || z < b || z > d) continue;
      const now = beside(pts, x, z);
      if (now.d >= half + .1) continue;
      const at = [.6, 1, 1.5, 2.2].map((gap) => [now.px + now.nx * (half + gap), now.pz + now.nz * (half + gap)]).find((p) => open(...p));
      if (!at) continue;
      if (trees === world.trees) trees = trees.slice();
      [trees[i], trees[i + 1]] = at;
      stepped.push([x, z, ...at]);
      break;
    }
  }
  world.trees = trees;
  world.course.steppedTrees = stepped;
}

/** Drives were measured to the street's old edge: where that lies further off now, they go on to the new one. */
export function drivesToStreets(course) {
  const streets = streetsNear(course);
  if (!streets.length || !course.buildings) return;
  course.buildings = course.buildings.slice();
  turnDrives(course); // the end that meets the street first, for the streets as they lie now
  const reach = (drive) => {
    if (!(drive?.path?.length > 1) || drive.streetEntrance === false) return drive;
    const [[x, z], [a, b]] = drive.path, length = Math.hypot(x - a, z - b) || 1, u = (x - a) / length, v = (z - b) / length;
    for (const { pts, half, box: [x0, z0, x1, z1] } of streets) {
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const now = beside(pts, x, z), gap = now.d - half, towards = -(u * now.nx + v * now.nz);
      if (now.on && gap > .1 && gap < 1.8 && towards > .6) return { ...drive, path: [[x + u * (gap + .05) / towards, z + v * (gap + .05) / towards], ...drive.path.slice(1)] };
    }
    return drive;
  };
  course.buildings = course.buildings.map((b) => {
    const driveway = reach(b.driveway), driveways = b.driveways?.map(reach);
    if (driveways?.some((d, i) => d !== b.driveways[i])) return { ...b, driveways, ...(b.driveway ? { driveway } : {}) };
    return driveway === b.driveway ? b : { ...b, driveway };
  });
}
