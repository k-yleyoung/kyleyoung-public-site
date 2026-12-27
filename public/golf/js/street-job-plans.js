import { CityNavigation } from './city-navigation.js';
import { SURFACE } from './config.js';
import { RIDERS } from './street-riders.js';
import { STREET_JOBS } from './street-jobs.js';
import { SITUATIONS } from './street-job-events.js';
import { drivableStreets } from './drivable-streets.js';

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
  hedrick: { name: 'Hedrick Medical Center', pos: [267.9, -961], contact: [267.8, -956.7] },
  jobCenter: { name: 'Chillicothe Job Center', pos: [382, -1135], contact: [386.3, -1133.8] },
  fastLane: { name: 'The Fast Lane', pos: [162, -1275], contact: [158.8, -1271.8] },
  airport: { name: 'Chillicothe Municipal Airport', pos: [5152, 3415], contact: [5155.2, 3418.2] },
  library: { name: 'Livingston County Library', pos: [228, 1825], contact: [229.1, 1830.5] },
  resale: { name: 'Trader Jon’s', pos: [153, 1172], contact: [157.7, 1171.1] },
  drivein: { name: 'Hicks Hometown Drive-In', pos: [152, 981], contact: [157.5, 979.9] },
  caseys: { name: 'Casey’s General Store', pos: [211, -852], contact: [205.4, -852] },
  museum: { name: 'Historical Society Museum', pos: [-230, 977], contact: [-226.9, 972.3] },
  waples: { name: 'Waples Street', pos: [197.2, 2669.7], contact: [193.2, 2673.7] },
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

/** Each city's bays and road network, kept for fitting a situation to a route. */
const surveys = new WeakMap();

function legLength(nav, from, stop) {
  const drive = nav.between(from.approach?.[0] ?? from.pos, stop.approach?.[0] ?? stop.pos);
  return drive ? drive.distance + routeLength(from.approach ?? [from.pos]) + routeLength(stop.approach ?? [stop.pos]) : null;
}

const targetTime = (type, distance, legs) => Math.round(distance / (type === 'ride' ? 10 : 12) + 26 + legs * 12);

/** The stop that adds least to a plan's last leg, or null when nothing is near the way. */
function detourStop({ stops }, plan) {
  const [from, to] = plan.stops.slice(-2);
  const direct = distance(from.pos, to.pos);
  let best = null, least = Infinity;
  for (const stop of Object.values(stops)) {
    if (!stop || plan.stops.some((s) => s.id === stop.id)) continue;
    const a = distance(from.pos, stop.pos), b = distance(stop.pos, to.pos);
    if (Math.min(a, b) < 180) continue;
    if (a + b - direct < least) { least = a + b - direct; best = stop; }
  }
  return best && least < 500 + direct * 0.4 ? best : null;
}

/** A plan as today's trip: its route, target time and rules under a situation (street-job-events.js). */
export function situatedPlan(world, plan, id) {
  const rule = id ? SITUATIONS[id] : null;
  if (!rule) return plan;
  let { stops, distance: length, limit } = plan;
  if (rule.detour) {
    const survey = surveys.get(world);
    const extra = survey && detourStop(survey, plan);
    const from = plan.stops.at(-2), to = plan.stops.at(-1);
    const legs = extra ? [legLength(survey.nav, from, extra), legLength(survey.nav, extra, to), legLength(survey.nav, from, to)] : [];
    if (!extra || !legs.every(Number.isFinite)) return plan;
    stops = [...plan.stops.slice(0, -1), extra, to];
    length = plan.distance + legs[0] + legs[1] - legs[2];
    if (length > plan.distance * 1.6 + 250) return plan; // by road it is not on the way at all
    limit = targetTime(plan.type, length, stops.length - 1);
  }
  return { ...plan, stops, distance: length, limit: Math.max(30, Math.round(limit * (rule.time ?? 1))), situation: id,
    wear: rule.wear ?? 1, hot: !!rule.hot };
}

/** True when this city has the stop, so a rider can ask for it. */
export const hasStop = (world, id) => !!surveys.get(world)?.stops[id];

/** A rider's plan for one visit (street-riders.js): its own destination, if it has one, then its situation. */
export function visitPlan(world, plan, visit) {
  let base = plan;
  if (visit.to) {
    const survey = surveys.get(world), to = survey?.stops[visit.to];
    const drive = to ? survey.drives.get(plan.stops[0].id + '>' + visit.to) : null;
    if (!Number.isFinite(drive)) return null;
    base = { ...plan, stops: [plan.stops[0], to], distance: drive, limit: targetTime(plan.type, drive, 1) };
  }
  return { ...situatedPlan(world, base, visit.situation ?? null), visit: visit.id, share: visit.share ?? 1 };
}

export function streetJobPlans(world, env) {
  const { course } = world;
  if (course.origin?.e !== 452450 || course.origin?.n !== 4406715) return [];
  const nav = new CityNavigation(drivableStreets(course.roads));
  const stops = Object.fromEntries(Object.entries(STOPS).map(([id, stop]) => {
    const clear = clearStop(world, env, stop);
    return [id, clear && { ...clear, id }];
  }));
  // Where riders ask to go instead: measured now, so no route is searched for during play.
  const drives = new Map();
  for (const { job, visits, usual } of Object.values(RIDERS)) for (const { to } of [...visits, ...usual]) {
    const from = STREET_JOBS[job].stops[0], key = from + '>' + to;
    if (to && !drives.has(key) && stops[from] && stops[to]) drives.set(key, legLength(nav, stops[from], stops[to]));
  }
  surveys.set(world, { nav, stops, drives });
  return Object.entries(STREET_JOBS).flatMap(([id, spec]) => {
    const route = spec.stops.map(stop => stops[stop]);
    if (route.some(stop => !stop)) return [];
    const lengths = route.slice(1).map((stop, index) => legLength(nav, route[index], stop));
    if (!lengths.every(distance => Number.isFinite(distance) && distance >= 140)) return [];
    const distance = lengths.reduce((sum, metres) => sum + metres, 0);
    const limit = targetTime(spec.type, distance, lengths.length);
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
