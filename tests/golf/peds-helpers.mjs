// Helpers for the pedestrian tests: a small synthetic town on the test world.
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { pointInPolygon } from '../../public/golf/js/world.js';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const road = (over) => ({
  id: 1, name: '', kind: 'residential', lanes: 2, width: 7, speed: 11.2, oneway: false, turnLane: false, a: -1, b: -1, ...over,
});

/** Distance from a point to a segment. */
function segDist(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/**
 * A 3 x 3 grid of residential streets 100 m apart (centre lines at -100, 0 and 100 on both axes), split at the
 * nine junctions, plus a primary road at x = -170, a service road and a golf cart path, a footpath, houses in each
 * block, one building and one pond that reach over a sidewalk, and a school zone over another sidewalk.
 */
export function townWorld() {
  const lines = [-100, 0, 100];
  const junctions = [];
  const jid = (x, z) => junctions.findIndex((p) => p[0] === x && p[1] === z);
  for (const z of lines) for (const x of lines) junctions.push([x, z]);
  const roads = [];
  let id = 10;
  for (const x of lines) {
    const zs = [-190, ...lines, 190];
    for (let k = 0; k + 1 < zs.length; k++) {
      roads.push(road({ id: id++, name: `NS${x}`, pts: [[x, zs[k]], [x, zs[k + 1]]], a: jid(x, zs[k]), b: jid(x, zs[k + 1]) }));
    }
  }
  for (const z of lines) {
    const xs = [-150, ...lines, 190];
    for (let k = 0; k + 1 < xs.length; k++) {
      roads.push(road({ id: id++, name: `EW${z}`, kind: z === 0 ? 'tertiary' : 'residential', width: z === 0 ? 7.5 : 7,
        pts: [[xs[k], z], [xs[k + 1], z]], a: jid(xs[k], z), b: jid(xs[k + 1], z) }));
    }
  }
  roads.push(road({ id: id++, name: 'Highway', kind: 'primary', width: 12, lanes: 4, speed: 24, pts: [[-170, -190], [-170, 190]] }));
  roads.push(road({ id: id++, kind: 'service', width: 5, lanes: 1, speed: 4, pts: [[-85, 140], [-70, 140]] }));

  const buildings = [];
  const blocks = [-200, ...lines, 200];
  let bid = 1;
  for (let i = 0; i + 1 < blocks.length; i++) {
    for (let j = 0; j + 1 < blocks.length; j++) {
      const x0 = Math.max(blocks[i], -160) + 15;
      const x1 = blocks[i + 1] - 15;
      const z0 = blocks[j] + 15;
      const z1 = blocks[j + 1] - 15;
      if (i === 1 && j === 3) continue; // a park: footpath, cart path, pond and a service road
      if (x1 - x0 < 10 || z1 - z0 < 10 || x0 < -150 || x1 > 185 || z0 < -185 || z1 > 185) continue;
      buildings.push({ id: bid++, poly: rect(x0, z0, x1, z1), height: 6, ridge: 8, roof: 'flat', kind: 'house' });
    }
  }
  // Reaches over the south sidewalk of the tertiary street (z = 0) between x = 20 and 40.
  const intruder = { id: bid++, poly: rect(20, 3, 40, 30), height: 6, ridge: 8, roof: 'flat', kind: 'commercial' };
  buildings.push(intruder);
  const pond = { poly: Array.from({ length: 24 }, (_, k) => [-50 + 6 * Math.cos(k * Math.PI / 12), 105.1 + 6 * Math.sin(k * Math.PI / 12)]),
    level: 10.5, kind: 'pond' };
  const school = { kind: 'school', name: 'A school', poly: rect(40, -140, 80, -103) };
  const church = { kind: 'church', name: 'A church', poly: rect(-80, -140, -40, -103) };
  const cartPath = [[-60, 150], [-20, 150]];
  const footpath = [[-60, 160], [-20, 160], [-20, 180]];

  const world = makeWorld({
    buildings, zones: [school, church], water: [pond],
    paint: (x, z) => {
      for (const b of buildings) if (pointInPolygon(x, z, b.poly)) return SURFACE.BUILDING;
      if (pointInPolygon(x, z, pond.poly)) return SURFACE.WATER;
      for (const r of roads) if (segDist(x, z, r.pts[0], r.pts[1]) <= r.width / 2) return SURFACE.ROAD;
      if (segDist(x, z, cartPath[0], cartPath[1]) <= 1.2) return SURFACE.PATH;
      return SURFACE.ROUGH;
    },
  });
  world.course.roads = roads;
  world.course.junctions = junctions;
  world.course.features = { water: [], path: [cartPath], footpath: [footpath] };
  return { world, course: world.course, roads, junctions, intruder, pond, school, church, cartPath, footpath };
}

/** Points every `step` metres along a polyline, with the index of the segment each lies on. */
export function samples(pts, step = 0.5) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

export { segDist };
