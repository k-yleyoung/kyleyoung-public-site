// Surveyed freight tracks and bridge structures share the streamed street meshes.
import { Color } from 'three';
import { MAT } from './houses.js';
import { SURFACE } from './config.js';
import { PARAPET_WIDTH } from './bridge.js';
import { corporateTrackBed } from './outer-roadside-survey.js';
import { drawRail } from './bridge-rails.js';
import { railBed } from './train-corridor.js'; // trains agent: one rail bed for the drawing and the trains

const colour = (hex) => new Color(hex).toArray();
const BALLAST = colour(0x8f8477);
const TIES = [colour(0x5d5146), colour(0x695747), colour(0x514841)];
const RUST = colour(0x71574b);
const STEEL = colour(0x9e9f9b);
const CONCRETE = colour(0xaaa599);
const FASCIA = colour(0x827e74);
const GRADE_PANEL = colour(0x514d49);
const LIMESTONE = colour(0xb6ada1);
const CONCRETE_GRADE_PANEL = colour(0xbcb4a6);
function stations(points, maxStep) {
  const split = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    if (length < .001) continue;
    const count = Math.ceil(length / maxStep);
    for (let n = 1; n <= count; n++) split.push([ax + dx * n / count, az + dz * n / count]);
  }
  let along = 0;
  return split.map(([x, z], i) => {
    const a = split[Math.max(0, i - 1)], b = split[Math.min(i + 1, split.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    along += Math.hypot(x - a[0], z - a[1]);
    return { x, z, along, nx: -dz / length, nz: dx / length };
  });
}

const point = (s, w, h, offset = 0) => {
  const x = s.x + s.nx * w, z = s.z + s.nz * w;
  return [x, h(x, z, s) + offset, z];
};

function ribbon(buf, a, b, left, right, height, offset, tone, material) {
  const at = (station, width) => point(station, typeof width === 'function' ? width(station) : width, height, offset);
  const quad = [at(a, left), at(a, right), at(b, right), at(b, left)];
  buf.face(quad, tone, material, quad.map(([x, , z]) => [x, z]));
  return quad;
}

function sides(buf, top, thickness, colour, mat, underside = false) {
  const base = top.map(([x, y, z]) => [x, y - thickness, z]);
  for (const [i, j] of [[1, 2], [3, 0]]) {
    const width = Math.hypot(base[j][0] - base[i][0], base[j][2] - base[i][2]);
    buf.face([top[j], top[i], base[i], base[j]], colour, mat, [[0, thickness], [width, thickness], [width, 0], [0, 0]]);
  }
  if (underside) buf.face(base.reverse(), colour, mat, base.map(([x, , z]) => [x, z]));
}

export function planRailDistrict(world, add) {
  const terrain = (x, z) => world.terrainHeightAt(x, z);
  const runs = (points, render) => {
    const path = stations(points, 3);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      add({ type: 'rail-district', x, z, a, b, render });
    }
    return path.at(-1).along;
  };
  const beds = railBed(world); // dips filled, bridges level, crossings in the road (train-corridor.js)
  for (const line of world.course.railway ?? []) {
    const first = line.pts[0], last = line.pts.at(-1);
    const length = line.pts.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line.pts[i][0], z - line.pts[i][1]), 0);
    const base = terrain(...first), slope = (terrain(...last) - base) / length;
    const height = beds.get(line.pts) ?? (line.bridge ? (x, z, s) => base + s.along * slope : terrain);
    runs(line.pts, (buf, a, b) => {
      const bed = line.corporateCrossing ? corporateTrackBed((a.z + b.z) / 2) : null;
      drawTrack(buf, world, a, b, height, line.bridge, bed);
    });
  }
  for (const bridge of world.course.drivableBridges ?? []) {
    const height = (x, z) => world.roadHeightAt(x, z, bridge.road);
    const length = Math.hypot(bridge.b[0] - bridge.a[0], bridge.b[1] - bridge.a[1]);
    runs([bridge.a, bridge.b], (buf, a, b) => drawOverpass(buf, a, b, bridge, length, height));
    for (const t of bridge.piers ?? [.14, .86]) {
      const [a, b] = [bridge.a, bridge.b];
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const along = (b[0] - a[0]) / length, across = (b[1] - a[1]) / length;
      const center = { x, z, nx: -across, nz: along, along: length * t };
      const near = { ...center, x: x - along * .55, z: z - across * .55 };
      const far = { ...center, x: x + along * .55, z: z + across * .55 };
      add({ type: 'rail-district', x, z, a: near, b: far, render(buf, a, b) {
        for (const side of [-1, 0, 1]) {
          const off = side * bridge.half * .68;
          const top = ribbon(buf, a, b, off - .55, off + .55, height, -.75, CONCRETE, MAT.CONCRETE);
          const bottom = top.map(([x, , z]) => [x, terrain(x, z) - .25, z]);
          for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
            buf.face([top[j], top[i], bottom[i], bottom[j]], FASCIA, MAT.CONCRETE);
          }
        }
      } });
    }
  }
}

function drawTrack(buf, world, a, b, height, bridge, bed) {
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  const onRoad = world.surfaceAt(x, z) === SURFACE.ROAD && !world.bridgeAt(x, z);
  if (bridge) {
    const deck = ribbon(buf, a, b, -2.05, 2.05, height, -.04, CONCRETE, MAT.CONCRETE);
    sides(buf, deck, .65, FASCIA, MAT.CONCRETE, true);
  }
  if (onRoad && bed?.crossingPanel) {
    for (const [left, right] of [[-1.22, -.79], [-.62, .62], [.79, 1.22]]) {
      ribbon(buf, a, b, left, right, height, .080, CONCRETE_GRADE_PANEL, MAT.CONCRETE);
    }
  } else if (onRoad) {
    ribbon(buf, a, b, -1.19, 1.19, height, .076, GRADE_PANEL, MAT.WOOD);
  } else {
    const gutter = (x, z, s) => height(x, z, s) - .02;
    const crown = (x, z, s) => height(x, z, s) + .10;
    const tone = bed ? BALLAST.map((value, i) => value + (LIMESTONE[i] - value) * bed.blend) : BALLAST;
    const west = bed ? s => -(corporateTrackBed(s.z)?.left ?? 2) : -2;
    const east = bed ? s => corporateTrackBed(s.z)?.right ?? 2 : 2;
    for (const [left, right, rise] of [[west, -1.26, -1], [-1.26, 1.26, 0], [1.26, east, 1]]) {
      const ground = (x, z, s) => (x - s.x) * s.nx * rise + (z - s.z) * s.nz * rise > 1.8
        ? gutter(x, z, s) : crown(x, z, s);
      ribbon(buf, a, b, left, right, ground, 0, tone, MAT.GRAVEL);
    }
    const step = .68;
    const station = (along) => {
      const t = (along - a.along) / (b.along - a.along);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, along,
        nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t };
    };
    for (let i = Math.ceil(a.along / step); i * step < b.along; i++) {
      const dist = i * step;
      ribbon(buf, station(dist - .106), station(dist + .106), -1.24, 1.24, height, .145, TIES[i % TIES.length], MAT.WOOD);
    }
  }
  for (const edge of [-.718, .718]) {
    const rail = ribbon(buf, a, b, edge - .038, edge + .038, height, onRoad ? .093 : .207, STEEL, MAT.METAL);
    sides(buf, rail, onRoad ? .014 : .076, RUST, MAT.PLAIN);
  }
}

function drawOverpass(buf, a, b, bridge, length, height) {
  const { half, rail = 'parapet', fence } = bridge;
  const deck = ribbon(buf, a, b, -half, half, height, -.035, CONCRETE, MAT.CONCRETE);
  sides(buf, deck, .82, FASCIA, MAT.CONCRETE, true);
  for (const edge of [-1, 1]) {
    if (rail !== 'parapet' || fence === edge) drawRail(buf, a, b, bridge, edge, length, height); // bridge-rails.js
    if (rail !== 'parapet') continue;
    const left = edge < 0 ? -half : half - PARAPET_WIDTH;
    const top = ribbon(buf, a, b, left, left + PARAPET_WIDTH, height, .91, CONCRETE, MAT.CONCRETE);
    sides(buf, top, .98, FASCIA, MAT.CONCRETE);
  }
}
