// The First Tee Favor route follows CTA's existing club drive and Simpson Park access roads.
import { worldEnv } from './avatar.js';
import { SURFACE } from './config.js';
import { distToBox } from './roam-core.js';
import { doorPosition, parkedVehicleKind, VEHICLES } from './vehicle.js';
import { pointInPolygon } from './world.js';

const BOARD = [156, 210];
const PICKUP = [-22, 325];
const PARK_STOP = [-22.6, 333];
const BAY = [169, 199];
const BAY_RADIUS = 4;
const LOANER_INDEX = 5;
const LOANER_POSITION = [157, 221.5];

const CLUB_DRIVE = [179.8, 205.9];
const CLUB_JUNCTION = [239.2, 206.1];
const PARK_JUNCTION = [225.1, 432.1];
const PARK_DRIVE = [-23, 340.5];

const CLUB_ROAD = [[18570343, CLUB_DRIVE, CLUB_JUNCTION]];
const SOUTHBOUND = [
  [550181767, CLUB_JUNCTION, [239.1, 269.4]],
  [550181767, [239.1, 269.4], [239.1, 312.1]],
  [550181767, [239.1, 312.1], PARK_JUNCTION],
];
const NORTHBOUND = [
  [550181766, PARK_JUNCTION, [264, 297.3]],
  [550181766, [264, 297.3], [265.5, 206]],
  [18570343, [265.5, 206], CLUB_JUNCTION],
];
const PARK_ROADS = [
  [18568334, PARK_JUNCTION, [172.7, 356.2]],
  [18568502, [172.7, 356.2], [94.8, 354.4]],
  [18568502, [94.8, 354.4], [54.4, 374.6]],
  [18568502, [54.4, 374.6], [-2.2, 398.8]],
  [18570074, [-2.2, 398.8], PARK_DRIVE],
];

const near = (a, b, within = 0.15) => Array.isArray(a) && Math.hypot(a[0] - b[0], a[1] - b[1]) < within;
const reverse = (points) => points.slice().reverse();

/** Reuse the live road polylines, including their curves and permitted one-way direction. */
function followRoads(roads, legs) {
  const path = [];
  for (const [id, from, to] of legs) {
    const edges = new Map();
    const add = (a, b) => {
      const key = a.join(',');
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push(b);
    };
    for (const road of roads) {
      if (road.id !== id) continue;
      for (let i = 1; i < road.pts.length; i++) {
        const a = road.pts[i - 1], b = road.pts[i];
        add(a, b);
        if (!road.oneway) add(b, a);
      }
    }
    // The streets lie a little beside the marks (street-lines.js): each leg runs between the road's own points next to them.
    const nodes = roads.filter((road) => road.id === id).flatMap((road) => road.pts);
    const at = (mark) => nodes.reduce((best, p) => (Math.hypot(p[0] - mark[0], p[1] - mark[1]) < Math.hypot(best[0] - mark[0], best[1] - mark[1]) ? p : best), [Infinity, 0]);
    const start = at(from), goal = at(to);
    if (!near(start, from, 6) || !near(goal, to, 6)) return null;
    const queue = [start], previous = new Map([[start.join(','), null]]);
    let end;
    for (let i = 0; i < queue.length; i++) {
      const point = queue[i];
      if (near(point, goal)) { end = point; break; }
      for (const next of edges.get(point.join(',')) ?? []) {
        if (previous.has(next.join(','))) continue;
        previous.set(next.join(','), point);
        queue.push(next);
      }
    }
    const points = [];
    for (let point = end; point; point = previous.get(point.join(','))) points.push(point);
    points.reverse();
    if (!points.length || (path.length && !near(path.at(-1), points[0]))) return null;
    path.push(...(path.length ? points.slice(1) : points));
  }
  return path;
}

function join(...legs) {
  return legs.flatMap((points, index) => (index ? points.slice(1) : points)).map(([x, z]) => [x, z]);
}

function clearPath(points, check, world) {
  if (!check(points[0])) return false;
  let previousHeight = world.heightAt(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1];
    const dx = points[i][0] - x;
    const dz = points[i][1] - z;
    const distance = Math.hypot(dx, dz);
    if (!Number.isFinite(distance)) return false;
    const samples = Math.ceil(distance);
    for (let step = 1; step <= samples; step++) {
      const point = [x + dx * step / samples, z + dz * step / samples];
      const height = world.heightAt(...point);
      if (!check(point) || !(Math.abs(height - previousHeight) <= 0.35 * distance / samples)) return false;
      previousHeight = height;
    }
  }
  return true;
}

/** A verified route for the current CTA course, or null when its map or access is unavailable. */
export function firstTeeRoute(world) {
  const course = world?.course;
  if (course?.version !== 2 || course.origin?.e !== 452450 || course.origin?.n !== 4406715 || course.origin?.zone !== 15) return null;
  const { parked, roads, spawn, features } = course;
  if (!Array.isArray(roads) || !Array.isArray(parked) || !Array.isArray(spawn?.pos)) return null;
  if (!parked.every((row) => Array.isArray(row) && row.length >= 4
      && row.slice(0, 3).every(Number.isFinite) && parkedVehicleKind(row[3]))) return null;
  const loaner = parked[LOANER_INDEX];
  if (parkedVehicleKind(loaner?.[3]) !== 'pickup' || !near(loaner, LOANER_POSITION)) return null;
  if (!['inBounds', 'heightAt', 'surfaceAt', 'waterAt', 'safeZoneAt', 'treesNear'].every((key) => typeof world[key] === 'function')) return null;

  const pavedLot = (point, polygons) => Array.isArray(polygons)
    && polygons.some((poly) => Array.isArray(poly) && pointInPolygon(...point, poly));
  if (!pavedLot(BOARD, features?.paved) || !pavedLot(BAY, features?.paved)
      || !pavedLot(PICKUP, features?.parking) || !pavedLot(PARK_STOP, features?.parking)) return null;

  const clubRoad = followRoads(roads, CLUB_ROAD);
  const southbound = followRoads(roads, SOUTHBOUND);
  const northbound = followRoads(roads, NORTHBOUND);
  const parkRoad = followRoads(roads, PARK_ROADS);
  if (!clubRoad || !southbound || !northbound || !parkRoad) return null;

  // Back out of the pickup's stall, cross the paved apron and join Park Lane past the parked cars.
  const launch = [loaner.slice(0, 2), [153.4, 215.5], [160, 209], [166, 204.8], [175, 204], CLUB_DRIVE];
  const parkLot = [PARK_DRIVE, PARK_STOP];
  const outbound = join(launch, clubRoad, southbound, parkRoad, parkLot);
  const inbound = join(reverse(parkLot), reverse(parkRoad), northbound, reverse(clubRoad), [CLUB_DRIVE, BAY]);

  const env = worldEnv(world);
  const vehicles = parked.map(([x, z, heading, kind]) => {
    const { length, width } = VEHICLES[parkedVehicleKind(kind)];
    return { x, z, heading, length, width };
  });
  const pavedAt = ([x, z]) => {
    if (!world.inBounds(x, z) || world.waterAt(x, z) || world.safeZoneAt(x, z)) return false;
    const surface = world.surfaceAt(x, z);
    return surface === SURFACE.ROAD || surface === SURFACE.PATH;
  };
  const clearAt = (point, radius, ignore = -1) => pavedAt(point)
    && !env.blocked(...point, radius)
    && vehicles.every((vehicle, index) => index === ignore || distToBox(vehicle, ...point) >= radius);
  const clearPad = (point, radius) => clearAt(point, radius) && Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 4;
    return [point[0] + radius * Math.cos(angle), point[1] + radius * Math.sin(angle)];
  }).every(pavedAt);

  const driverDoor = doorPosition({ x: loaner[0], z: loaner[1], heading: loaner[2], kind: 'pickup' }, 'left');
  if (!clearPad(BOARD, 0.6) || !clearPad(PICKUP, 3.5) || !clearPad(PARK_STOP, 3.1) || !clearPad(BAY, BAY_RADIUS)
    || !clearPath([spawn.pos, BOARD, driverDoor], (p) => clearAt(p, 0.5), world)
      || !clearPath([PARK_STOP, PICKUP], (p) => clearAt(p, 0.5), world)
    || !clearPath(outbound, (p) => clearAt(p, 1.3, LOANER_INDEX), world)
    || !clearPath(inbound, (p) => clearAt(p, 1.3), world)) return null;

  return {
    board: [...BOARD],
    pickup: [...PICKUP],
    parkStop: [...PARK_STOP],
    bay: [...BAY],
    bayRadius: BAY_RADIUS,
    loanerId: `park:${LOANER_INDEX}`,
    outbound,
    inbound,
  };
}
