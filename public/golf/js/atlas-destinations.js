export const GREEN_HILLS_PARKING = [565, -991.5];

// The parking-side approach and cart bay join the path centerlines in
// data2/green-hills/area.json (features.path), surveyed from MSDIS and NAIP imagery.
const GREEN_HILLS_PATH = [
  GREEN_HILLS_PARKING,
  [572.9, -986.45],
  [575.67, -981.29],
  [579.87, -974.11],
  [586.77, -963.2],
  [593.53, -950],
  [600.97, -945.71],
  [612.98, -947.77],
];

export function greenHillsPracticePath(access, range = false) {
  return range ? [...GREEN_HILLS_PATH, [631.56, -950.5], access] : [...GREEN_HILLS_PATH, access];
}

const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pathLength = (path) => path.slice(1).reduce((sum, point, i) => sum + metres(path[i], point), 0);

function openConnector(world, a, b, length) {
  const steps = Math.max(1, Math.ceil(length / 0.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    if (!world.inBounds(x, z) || world.buildingAt(x, z) || world.waterAt(x, z)) return false;
  }
  return true;
}

// Once on foot beside the practice path, follow the remaining section without
// walking back to the car park. Test the connector as well as the nearest position.
export function nearbyWalkingAccess(world, origin, path) {
  if (!world) return null;
  let nearest = null, best = 14;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
    if (!length2) continue;
    const along = ((origin[0] - a[0]) * dx + (origin[1] - a[1]) * dz) / length2;
    const t = Math.max(0, Math.min(1, along));
    const point = [a[0] + t * dx, a[1] + t * dz];
    const gap = metres(origin, point);
    if (gap < best && openConnector(world, origin, point, gap)) {
      best = gap;
      nearest = [origin, point, ...path.slice(i)];
    }
  }
  if (!nearest) return null;
  return { street: [], route: nearest, access: nearest, distance: pathLength(nearest) };
}

export function joinWalkingAccess(journey, walkingPath) {
  if (!journey) return null;
  const tail = walkingPath.slice(1);
  return {
    ...journey,
    route: [...journey.route, ...tail],
    access: [journey.street.at(-1), ...walkingPath],
    distance: journey.distance + pathLength(walkingPath),
  };
}
