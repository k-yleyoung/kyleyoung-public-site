import { CityNavigation } from './city-navigation.js';
import { SURFACE } from './config.js';
import { STREET_JOBS } from './street-jobs.js';

// Stops lie on existing parking aprons. Staging points are outside the stopping ring.
const STOPS = {
  club: { name: 'Country Club', pos: [169, 199], contact: [166.5, 193.9], driveway: [[179.8, 205.9], [175, 204]] },
  park: { name: 'Simpson Park', pos: [-22.6, 333], contact: [-28.6, 331.6], driveway: [[-23, 340.5]] },
  coffee: { name: 'Missouri Coffee Company', pos: [385.98, 284.92], contact: [389.4, 280.4] },
  greenHills: { name: 'Green Hills', pos: [553, -1007.5], contact: [547.5, -1007.1] },
  downtown: { name: 'Locust Street', pos: [202.27, 1576.56], contact: [207.6, 1577.2] },
  // Surveyed on the assembled city (loadCityWorld): the nearest clear, level, paved bay to each place.
  hyvee: { name: 'Hy-Vee', pos: [4, 1130], contact: [8.5, 1130] },
  slicedBread: { name: 'Home of Sliced Bread', pos: [330, 2332], contact: [325.7, 2330.8] },
  hedrick: { name: 'Hedrick Medical Center', pos: [269, -961], contact: [267.8, -956.7] },
  jobCenter: { name: 'Chillicothe Job Center', pos: [382, -1135], contact: [386.3, -1133.8] },
  fastLane: { name: 'The Fast Lane', pos: [162, -1275], contact: [158.8, -1271.8] },
  airport: { name: 'Chillicothe Municipal Airport', pos: [5152, 3415], contact: [5155.2, 3418.2] },
};

/** Every point a street job needs open: its bay, the contact and the drive in ([x, z] each). */
export function streetJobPoints() {
  return Object.values(STOPS).flatMap((s) => [s.pos, s.contact, ...(s.driveway ?? [])].map(([x, z]) => [x, z]));
}

/** A stop's surveyed bay by id ({name, pos, contact}), or null. */
export function streetJobStop(id) {
  return Object.hasOwn(STOPS, id) ? STOPS[id] : null;
}

const PAVING = new Set([SURFACE.ROAD, SURFACE.PATH]);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const routeLength = (path) => path.slice(1).reduce((sum, point, i) => sum + distance(path[i], point), 0);

function approachClear(path, open) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const samples = Math.ceil(distance(a, b));
    for (let k = 0; k <= samples; k++) {
      const t = k / samples;
      if (!open(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
  }
  return true;
}

function clearStop(world, env, source) {
  if (!source) return null;
  const { pos: [x, z], contact } = source;
  const suitable = (a, b) => world.inBounds(a, b) && PAVING.has(world.surfaceAt(a, b)) && !world.waterAt(a, b);
  if (!suitable(x, z) || world.safeZoneAt(x, z) || env.blocked(x, z, 3.6) || env.blocked(...contact, 0.42)) return null;
  const y = world.heightAt(x, z);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const a = x + Math.cos(angle) * 3;
    const b = z + Math.sin(angle) * 3;
    if (!suitable(a, b) || Math.abs(world.heightAt(a, b) - y) > 0.72) return null;
  }
  const approach = source.driveway ? [...source.driveway, source.pos] : null;
  if (approach && !approachClear(approach, (a, b) => suitable(a, b) && !env.blocked(a, b, 1.3))) return null;
  return { ...source, y, approach };
}

export function streetJobPlans(world, env) {
  const { course } = world;
  if (course.origin?.e !== 452450 || course.origin?.n !== 4406715) return [];
  const nav = new CityNavigation(course.roads.filter(road => !['footway', 'path', 'steps'].includes(road.kind) && !road.closed));
  const stops = Object.fromEntries(Object.entries(STOPS).map(([id, stop]) => [id, clearStop(world, env, stop)]));
  return Object.entries(STREET_JOBS).flatMap(([id, spec]) => {
    const route = spec.stops.map(stop => stops[stop]);
    if (route.some(stop => !stop)) return [];
    const lengths = route.slice(1).map((stop, index) => {
      const from = route[index];
      const start = from.approach?.[0] ?? from.pos;
      const end = stop.approach?.[0] ?? stop.pos;
      const drive = nav.between(start, end);
      return drive ? drive.distance + routeLength(from.approach ?? [from.pos]) + routeLength(stop.approach ?? [stop.pos]) : null;
    });
    if (!lengths.every(distance => Number.isFinite(distance) && distance >= 140)) return [];
    const distance = lengths.reduce((sum, metres) => sum + metres, 0);
    const speed = spec.type === 'ride' ? 10 : 12;
    const limit = Math.round(distance / speed + 26 + lengths.length * 12);
    return [{ ...spec, id, stops: route, distance, limit }];
  });
}

// The last turn should use the driveway, even when the bay is closer to a different road segment.
export function streetJobJourney(atlas, player, stop) {
  if (player.mode !== 'vehicle' || !stop.approach) return atlas.routeFor(player, stop.pos);
  const from = [player.x, player.z];
  const path = stop.approach;
  let closest = null;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = ((from[0] - a[0]) * dx + (from[1] - a[1]) * dz) / (dx * dx + dz * dz);
    if (!(t >= 0 && t <= 1)) continue;
    const at = [a[0] + dx * t, a[1] + dz * t];
    const gap = distance(from, at);
    if (gap <= 3.1 && (!closest || gap < closest.gap)) closest = { at, i, gap };
  }
  if (closest) {
    const route = [from, closest.at, ...path.slice(closest.i)];
    return { route, distance: routeLength(route) };
  }
  const approach = atlas.routeFor(player, path[0]);
  if (!approach) return null;
  const streetEnd = approach.street?.at(-1);
  return { ...approach, route: [...approach.route, ...path.slice(1)], access: streetEnd ? [streetEnd, ...path] : path,
    distance: approach.distance + routeLength(path) };
}
