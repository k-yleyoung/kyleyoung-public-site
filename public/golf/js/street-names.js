// Green crossing blades like those on Wise at Martin. Positions outside the
// surveyed fixtures are inferred from road centerlines and available verge.
import { SURFACE } from './config.js';

const abbreviations = {
  NORTH: 'N', EAST: 'E', SOUTH: 'S', WEST: 'W', AVENUE: 'AVE', ROAD: 'RD',
  STREET: 'ST', DRIVE: 'DR', LANE: 'LN', CIRCLE: 'CIR', COURT: 'CT',
  HIGHWAY: 'HWY', TERRACE: 'TER', PLACE: 'PL',
};

function label(name) {
  const words = name.toUpperCase().trim().split(/\s+/);
  // "South Street" and "East Street" use the compass word as the street name.
  if (words.length > 2) words[0] = abbreviations[words[0]] ?? words[0];
  words[words.length - 1] = abbreviations[words.at(-1)] ?? words.at(-1);
  return words.join(' ');
}

function streetPair(arms) {
  const names = new Map();
  for (const { road, dir, end } of arms) {
    if (!road.name || road.kind === 'trunk' || road.kind?.endsWith('_link')) continue;
    const text = road.bladeLabels?.[end] ?? label(road.name);
    const blade = names.get(text);
    if (!blade) names.set(text, { text, dir, half: road.width / 2 });
    else blade.half = Math.max(blade.half, road.width / 2);
  }
  if (names.size !== 2) return null;
  const [a, b] = names.values();
  // Avoid renames along a straight stretch, ramps and shallow forks.
  const cross = a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0];
  return Math.abs(cross) > 0.75 ? { blades: [a, b], cross } : null;
}

export function clearVerge(world, x, z) {
  const surface = world.streetSurfaceAt?.(x, z) ?? world.surfaceAt?.(x, z);
  return (surface == null || surface === SURFACE.ROUGH) && !world.buildingAt?.(x, z);
}

export function planStreetNames(world, byJunction, nearest, items, add) {
  const { course } = world;
  const occupied = new Map();
  const stops = new Map();
  const namePoles = new Map();
  const reserve = item => {
    const key = Math.floor(item.x / 8) + ',' + Math.floor(item.z / 8);
    if (!occupied.has(key)) occupied.set(key, []);
    occupied.get(key).push(item);
  };
  const obstacles = new Set(['pole', 'signal', 'stop', 'light', 'mailbox', 'hydrant', 'place', 'school-crossing-sign']);
  for (const list of items.values()) for (const item of list) {
    if (obstacles.has(item.type) || item.type.endsWith('-fixture')) reserve(item);
    if (item.type === 'pole' && item.nameJunction != null) namePoles.set(item.nameJunction, item);
    if (item.type === 'stop') {
      if (!stops.has(item.junction)) stops.set(item.junction, []);
      stops.get(item.junction).push(item);
    }
  }
  // `photo`: a post read off a street photo also stands on a paved corner, and as close to a pole or STOP as it really is.
  const clear = (x, z, except, photo = false) => {
    if (photo ? world.streetSurfaceAt?.(x, z) === SURFACE.ROAD || world.buildingAt?.(x, z) : !clearVerge(world, x, z)) return false;
    if (world.treesNear?.(x, z, 1.25).length) return false;
    for (let i = Math.floor((x - 2) / 8); i <= Math.floor((x + 2) / 8); i++) {
      for (let j = Math.floor((z - 2) / 8); j <= Math.floor((z + 2) / 8); j++) {
        for (const item of occupied.get(i + ',' + j) ?? []) {
          if (item !== except && Math.hypot(x - item.x, z - item.z) < (photo ? 1 : 1.65)) return false;
        }
      }
    }
    const near = nearest(x, z, 16);
    return !near || near.d >= near.road.width / 2 + 0.65;
  };
  const surveyed = course.features?.wiseStreetFixtures?.filter(f => f.kind === 'crossing') ?? [];
  for (const [junction, arms] of byJunction) {
    if (arms.length < 2 || !course.junctions[junction]) continue;
    const pair = streetPair(arms);
    if (!pair) continue;
    const [jx, jz] = course.junctions[junction];
    if (surveyed.some(s => Math.hypot(s.x - jx, s.z - jz) < 16)) continue;
    const { blades, cross } = pair;
    // A sign clamped to a surveyed utility pole shares its location and
    // breakaway behaviour. Keep the labels derived from the road names.
    const pole = namePoles.get(junction);
    if (pole && clear(pole.x, pole.z, pole)) {
      pole.blades = blades.reverse();
      pole.junction = junction;
      continue;
    }
    // A photographed crossing post can stand directly opposite the stem of a T.
    const measured = arms.find(({ road, end }) => road.bladePosts?.[end]);
    if (measured) {
      const [x, z] = measured.road.bladePosts[measured.end];
      if (clear(x, z, undefined, true)) {
        // At both surveyed T junctions the stem's blade sits above the through street.
        if (blades[0].dir === measured.dir) blades.reverse();
        const post = { type: 'street-name', x, z, blades, junction };
        // Only the accepted survey post inherits the key from this end of the road.
        const origin = measured.road.bladePostOrigins?.[measured.end];
        if (origin) post.legacyDamageId = `street-name:${origin[0].toFixed(2)},${origin[1].toFixed(2)}`;
        reserve(post);
        add(post);
        continue;
      }
    }
    // A single post carries both blades. Reuse an unobstructed stop post
    // where possible without changing any stop line used by traffic.
    const stop = stops.get(junction)?.find(s => clear(s.x, s.z, s));
    if (stop) {
      stop.blades = blades;
      continue;
    }
    const [a, b] = blades;
    // Intersect the two offset curb lines, including at oblique corners.
    for (const [sa, sb] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const da = sa * (a.half + 1.35), db = sb * (b.half + 1.35);
      const x = jx + (b.dir[0] * da - a.dir[0] * db) / cross;
      const z = jz + (b.dir[1] * da - a.dir[1] * db) / cross;
      if (!clear(x, z)) continue;
      const post = { type: 'street-name', x, z, blades, junction };
      reserve(post);
      add(post);
      break;
    }
  }
}
