// Poles, lamps, signs, hydrants and mailboxes were placed a set distance from the streets as the road map has them. Where a
// street now lies elsewhere or is wider (street-lines.js, street-widths.js, kerb-parking.js) they step out of it, with
// their lamps, and the wires hang between the poles where they stand now.
import { SURFACE } from './config.js';
import { streetEdge, turnDrives } from './drive-direction.js';
import { paving } from './street-lines.js';
import { boxGrid, boxOf } from './box-grid.js';

export const POSTS = new Set(['light', 'pole', 'steel-pole', 'hydrant', 'road-sign', 'stop-fixture', 'mailbox']);

const SMALL = new Set(['footway', 'path', 'steps', 'cycleway']);
// Metres from the edge of the paving: what a post keeps at least, a pole with its lamp more than a sign, and what is usual.
const ALLEY = .35, NEAR = .6, POLE = .95, USUAL = 1.35;
const onPole = (item) => item.type === 'pole' || item.mount === 'pole' || item.post === 'pole';

/** The props with every post at `to(x, z, item)`, or where it was if that is null. Items that change are copies. */
export function movePosts(props, to) {
  const copies = new Map(), standing = new Map(props.filter((item) => item?.type === 'pole' || item?.type === 'steel-pole').map((item) => [`${item.x},${item.z}`, item]));
  const copy = (item, wired = false) => {
    if (!item || typeof item !== 'object') return item;
    const known = copies.get(item);
    if (known) return known;
    const next = { ...item };
    copies.set(item, next);
    // A lamp or a sign on a pole, and the far end of a wire, go wherever that pole goes.
    const pole = (wired || onPole(item)) && (standing.get(`${item.x},${item.z}`) ?? { type: 'pole', ...item });
    const at = Number.isFinite(item.x) && to(item.x, item.z, pole || item);
    if (at) [next.x, next.z] = at;
    if (item.prev) next.prev = copy(item.prev, true); // the pole its wire comes from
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
    if (SMALL.has(road.kind) || !(road.pts?.length > 1) || !(was.has(index) || Math.abs(road.width - before[index].width) > .2)) return;
    const xs = road.pts.map(([x]) => x), zs = road.pts.map(([, z]) => z), room = road.width / 2 + 1;
    changed.push({ road, moved: was.has(index), old: was.get(index) ?? road.pts, mapped: before[index].width / 2, box: [Math.min(...xs) - room, Math.min(...zs) - room, Math.max(...xs) + room, Math.max(...zs) + room] });
  });
  course.changedStreets = changed.map(({ road }) => road);
  streetsBefore.set(course.changedStreets, changed.map(({ old, mapped }) => ({ old, mapped })));
  if (!changed.length) return;
  // On the other streets only what stands in the roadway steps aside, and poles read from photos within .9 m of the paving.
  course.roads.forEach((road) => {
    if (SMALL.has(road.kind) || !(road.pts?.length > 1) || course.changedStreets.includes(road)) return;
    const xs = road.pts.map(([x]) => x), zs = road.pts.map(([, z]) => z), room = road.width / 2 + 1;
    changed.push({ road, still: true, box: [Math.min(...xs) - room, Math.min(...zs) - room, Math.max(...xs) + room, Math.max(...zs) + room] });
  });
  const covered = paving(course.roads), streetsAt = boxGrid(changed.map(({ box }) => box));
  const buildings = course.buildings ?? [], built = boxGrid(buildings.map(({ poly }) => boxOf(poly)));
  const to = (x, z, item) => {
    const pole = onPole(item);
    for (const n of streetsAt(x, z)) {
      const { road, moved, still, old, mapped, box: [a, b, c, d] } = changed[n];
      if (x < a || x > c || z < b || z > d) continue;
      const now = beside(road.pts, x, z), half = road.width / 2, near = road.kind === 'service' ? ALLEY : pole ? POLE : NEAR;
      if (!now.on || now.d >= half + (item === NAMES ? .05 : still ? (near === ALLEY || item.survey !== 'street-photos' ? 0 : .9) : pole ? near : .35)) continue;
      const own = moved ? beside(old, x, z).d - mapped : 0; // it keeps its distance from the edge of a street that moved
      const gaps = [Math.max(near, Math.min(USUAL, own)), ...(near < POLE ? [POLE, .7, .5] : []), near, 2, 2.6];
      for (const [gap, room] of [...gaps.map((gap) => [gap, near - .05]), ...gaps.map((gap) => [gap, .1]), [.15, .1]]) {
        const at = [now.px + now.nx * (half + gap), now.pz + now.nz * (half + gap)];
        if (!covered(...at, room) && !built(...at).some((k) => { const { poly } = buildings[k]; return Math.abs(poly[0][0] - at[0]) < 150 && Math.abs(poly[0][1] - at[1]) < 150 && inside(...at, poly); })) return at;
      }
    }
    return null;
  };
  const POLES = { type: 'pole' };
  const NAMES = { type: 'street-name' }; // read off a photo: it may stand on a paved corner, at the very edge, but not in the roadway
  if (course.surveyedStreetProps) course.surveyedStreetProps = movePosts(course.surveyedStreetProps, to);
  course.roads = course.roads.map((road) => {
    if (road.bladePosts?.some((p) => p && to(...p, NAMES))) road = { ...road, bladePosts: road.bladePosts.map((p) => (p && to(...p, NAMES)) ?? p) }; // the post with the street names
    if (!road.utilityPoles?.some(([x, z]) => to(x, z, POLES))) return road;
    return { ...road, utilityPoles: road.utilityPoles.map(([x, z, ...detail]) => [...(to(x, z, POLES) ?? [x, z]), ...detail]) };
  });
}

const streetsBefore = new WeakMap(); // the changed streets' lines and half widths on the road map
const streetsNear = (course) => (course.changedStreets ?? []).map((road, i) => {
  const before = streetsBefore.get(course.changedStreets)?.[i];
  const xs = road.pts.map(([x]) => x), zs = road.pts.map(([, z]) => z), room = road.width / 2 + 2;
  return { pts: road.pts, half: road.width / 2, before, box: [Math.min(...xs) - room, Math.min(...zs) - room, Math.max(...xs) + room, Math.max(...zs) + room] };
});

/** Trunks a street now runs over step back on to its verge. `course.steppedTrees` lists them: from x, z to x, z. Call it when the ground is known. */
export function treesOffStreets(world) {
  const streets = streetsNear(world.course), stepped = [];
  if (!streets.length) return;
  const posts = [...(world.course.surveyedStreetProps ?? []).filter((p) => POSTS.has(p?.type)).map((p) => [p.x, p.z]), ...world.course.roads.flatMap((road) => road.utilityPoles ?? [])];
  const open = (x, z) => !posts.some((p) => Math.abs(p[0] - x) < 1.1 && Math.abs(p[1] - z) < 1.1) && world.streetSurfaceAt(x, z) === SURFACE.ROUGH && !world.buildingAt(x, z);
  const near = boxGrid(streets.map(({ box }) => box));
  let trees = world.trees;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1];
    for (const n of near(x, z)) {
      const { pts, half, box: [a, b, c, d] } = streets[n];
      if (x < a || x > c || z < b || z > d) continue;
      const now = beside(pts, x, z);
      if (now.d >= half + .1) continue;
      const at = [.6, 1, 1.5, 2.2].map((gap) => [now.px + now.nx * (half + gap), now.pz + now.nz * (half + gap)]).find((p) => open(...p));
      if (!at) continue;
      if (trees === world.trees) trees = trees.slice();
      [trees[i], trees[i + 1]] = at;
      stepped.push([x, z, trees[i], trees[i + 1]]);
      break;
    }
  }
  world.trees = treesOffWires(world, trees, stepped, open);
  world.course.steppedTrees = stepped;
}

// Trees of the scan in a line that the planner strings between its own poles (utility-lines.js) later on: x, z and the way out.
const IN_LINE = [[-442.7, 200.3, 0, 1.7], [-165.2, 1951.4, 1.7, 0], [283.2, -2683.6, 0, 1.7]];

/** No pole line runs through a trunk: one the scan has in the wires stands beside them. Returns the trees, changed ones in a copy. */
function treesOffWires(world, trees, stepped, open) {
  const spans = [], add = ([ax, az], [bx, bz], arm, reach = 70) => {
    const l = Math.hypot(bx - ax, bz - az);
    if (l > 2 && l <= reach) spans.push({ ax, az, u: (bx - ax) / l, v: (bz - az) / l, l, arm });
  };
  for (const p of world.course.surveyedStreetProps ?? []) if (p?.type === 'pole' && p.prev) add([p.prev.x, p.prev.z], [p.x, p.z], p.profile !== 'pin' && p.profile !== 'low', p.maxSpan);
  for (const { utilityPoles: row = [] } of world.course.roads) row.forEach((p, i) => i && add(row[i - 1], p, true, 80));
  // How far the tree (trunk radius as in avatar.js) is from the middle of a span; the wires hang within .2 m of it and, with a crossarm, at 1.02 m.
  const beside = ({ ax, az, u, v, l }, x, z) => { const t = (x - ax) * u + (z - az) * v; return t > -.2 && t < l + .2 ? (z - az) * u - (x - ax) * v : null; };
  const hit = (span, x, z, r) => { const d = beside(span, x, z); return d !== null && (Math.abs(d) < .25 + r || (span.arm && Math.abs(Math.abs(d) - 1.02) < .05 + r)); };
  let out = trees;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], tall = trees[i + 2];
    if (tall < 9) continue; // the wires pass over it
    const r = .07 + .016 * tall, near = spans.filter(({ ax, az, l }) => Math.abs(x - ax) < l + 2 && Math.abs(z - az) < l + 2), on = near.find((span) => hit(span, x, z, r));
    const way = !on && IN_LINE.find(([a, b]) => Math.hypot(a - x, b - z) < 1);
    if (!on && !way) continue;
    const from = on && beside(on, x, z);
    const steps = on ? [.3, 1.1, 1.7, 2.3].flatMap((d) => [d + r - from, -d - r - from]).sort((a, b) => Math.abs(a) - Math.abs(b)).map((d) => [-on.v * d, on.u * d]) : [[way[2], way[3]], [-way[2], -way[3]]];
    const at = steps.map(([a, b]) => [x + a, z + b]).find((q) => open(...q) && !near.some((span) => hit(span, ...q, r)));
    if (!at) continue;
    if (out === trees) out = trees.slice();
    [out[i], out[i + 1]] = at;
    const before = stepped.find((row) => row[2] === x && row[3] === z);
    if (before) [before[2], before[3]] = [out[i], out[i + 1]];
    else stepped.push([x, z, out[i], out[i + 1]]);
  }
  return out;
}

/** A corner's surveyed kerb lay on the old edges of its two streets: it moves out with each of them that is wider now. */
function returnToStreet(curb, streets) {
  const shift = [0, 0], done = new Set();
  for (const [x, z] of [curb.path[0], curb.path.at(-1)]) for (const { pts, half, before, box: [x0, z0, x1, z1] } of streets) {
    if (!before || done.has(pts) || x < x0 || x > x1 || z < z0 || z > z1 || Math.abs(beside(before.old, x, z).d - before.mapped) > .8) continue;
    const now = beside(pts, x, z), out = half - now.d;
    if (!now.on || out < .3) continue;
    done.add(pts);
    shift[0] += now.nx * out; shift[1] += now.nz * out;
  }
  return done.size ? { ...curb, path: curb.path.map(([x, z]) => [x + shift[0], z + shift[1]]) } : curb;
}

/**
 * Drives, and front walks that ran to the street itself, were measured to its old edge: they go on to the new one. Along
 * the streets that stayed, a drive that ends a step short of the paving is taken up to it as well.
 */
export function drivesToStreets(course) {
  const streets = streetsNear(course);
  if (!streets.length || !course.buildings) return;
  const edge = streetEdge(course.roads), near = boxGrid(streets.map(({ box }) => box));
  if (course.surveyedCurbReturns) course.surveyedCurbReturns = course.surveyedCurbReturns.map((curb) => returnToStreet(curb, streets));
  course.buildings = course.buildings.slice();
  turnDrives(course, edge); // the end that meets the street first, for the streets as they lie now
  const reach = (drive, walk = false) => {
    if (!(drive?.path?.length > 1) || drive.streetEntrance === false) return drive;
    const [[x, z], [a, b]] = drive.path, length = Math.hypot(x - a, z - b) || 1, u = (x - a) / length, v = (z - b) / length;
    for (const n of near(x, z)) {
      const { pts, half, before, box: [x0, z0, x1, z1] } = streets[n];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      if (walk && !(before && Math.abs(beside(before.old, x, z).d - before.mapped) < .6)) continue; // it ends at the public walk
      const now = beside(pts, x, z), gap = now.d - half, towards = -(u * now.nx + v * now.nz);
      if (!now.on || gap < .1 || gap > 1.8 || towards < .6) continue;
      const step = (gap + .05) / towards;
      return { ...drive, path: [[x + u * step, z + v * step], ...drive.path.slice(1)] };
    }
    const short = walk ? 0 : edge([x, z]);
    if (short > .3 && short < 1.8) for (let step = short; step < short / .6; step += .05) {
      if (edge([x + u * step, z + v * step]) <= 0) return { ...drive, path: [[x + u * (step + .05), z + v * (step + .05)], ...drive.path.slice(1)] };
    }
    return drive;
  };
  const all = (list, walk) => { // the same list where none changes
    const next = list?.map((row) => reach(row, walk));
    return next?.some((row, i) => row !== list[i]) ? next : list;
  };
  course.buildings = course.buildings.map((b) => {
    const next = { driveway: reach(b.driveway), driveways: all(b.driveways), entryWalk: reach(b.entryWalk, true), entryWalks: all(b.entryWalks, true) };
    const changed = Object.entries(next).filter(([name, value]) => value !== b[name]);
    return changed.length ? { ...b, ...Object.fromEntries(changed) } : b;
  });
}
