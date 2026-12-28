import { drivewayGoal } from './neighborhood-gardens.js';
// Street furniture and ground detail, built per tile: kerbs, mailboxes, wooden utility poles with
// sagging wires, street lights, stop signs, traffic signals, place signs and helipad markings.
// Everything goes into GeoBuffers drawn by the building material (one draw call per tile).
import { drawnRoads, pavementSections } from './roads.js';
import { MAT } from './houses.js';
import { clearVerge, planStreetNames } from './street-names.js';
import { SURFACE } from './config.js';
import * as THREE from 'three';
import { planMeasuredDriveways, buildDrivewaySurface, pavementStations } from './driveways.js';
import { curbRuns, pavementFaces } from './pavement.js';
import { streetEdge } from './drive-direction.js';
import { paintedLine } from './painted-lines.js';
import { pavementPolygon } from './world.js';
import { buildSurveyedYardItem, planSurveyedYards } from './dale-yard.js';
import { buildShawneeCourt } from './shawnee-details.js';
import { buildNorthApproachDetail } from './north-approach-detail.js';
import { buildMohawkCourts } from './mohawk-infill.js';
import { buildClubMarker } from './club-verges.js';
import { buildDaleDetail } from './dale-corridor.js';
import { daleService } from './dale-drive.js';
import { surveyedSidewalk } from './sidewalk-survey.js';
import { LINE_ROADS, buildWoodPole, planUtilityLines, poleTimber } from './utility-lines.js';
import { planRailDistrict } from './rail-district.js';
import { buildOuterEastLandmark } from './outer-east-street-details.js';
import { buildHighviewMilwaukeeFixture } from './highview-milwaukee.js';
import { buildWalnutPorchStar } from './barnabas-walnut.js';
import { buildWalnutFixture } from './walnut-street-details.js';
import { buildCorporateDriveFixture } from './corporate-drive-fixtures.js';
import { buildFairviewYardFixture } from './fairview-yard-fixtures.js';
import { buildSupercenterLot } from './retail-frontage.js';
import { buildGrandDriveFrontage } from './grand-drive-photo-fits.js';
import { buildButternutDetail } from './butternut-streetscape.js';
import { buildCulturalCornerFrontage } from './cultural-corner-frontage.js';
import { buildKingdomCornerDetail, planKingdomCorner } from './kingdom-corner.js';
import { buildWiseStreetFixture } from './wise-street-photo-fits.js';
import { buildBlackwaterFrontage } from './blackwater-frontage.js';
import { buildOuterRoadsideItem } from './outer-roadside-fixtures.js';
import { CIVIC_MAP } from './civic-data.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { NORTH_WASHINGTON, washingtonCrosswalks } from './washington-crossings.js';
import { streetLampHead } from './street-lights.js';
import { armReach, signalHeads, signalLensCenter, signalLensVertices } from './traffic-signals.js';
import { buildRoadSign } from './road-signs.js';
import { buildSignalSpan, buildSteelPole } from './transmission-poles.js';

import { buildSurveyedPavement, planSurveyedPavement } from './surveyed-pavement.js';
import { buildLibraryLandmark, planLibraryLandmark } from './youth-library-landmark.js';
import { buildSimpsonEntrance, buildSimpsonPlayground, planSimpsonPark } from './simpson-park.js';
import { surveyedStop } from './surveyed-stops.js';

const RANK = { primary: 4, trunk: 5, secondary: 3, primary_link: 3, secondary_link: 2, tertiary: 2, tertiary_link: 2, residential: 1, unclassified: 1, living_street: 1 };
const _c = new THREE.Color();
const lin = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
const C = {
  mulch: lin('#66513f'), gardenStone: lin('#a99b83'),
  kerb: lin('#c9c5bb'), walk: lin('#b9b5ad'), post: lin('#6b6b6b'), wood: lin('#6b5440'), wire: lin('#1e1e1e'),
  driveway: lin('#b4afa3'), apron: lin('#c4bfb3'), sidewalk: lin('#c0bcb2'),
  parkingPaint: lin('#dfdacd'),
  tactilePaving: lin('#a76148'), tactileStud: lin('#bd7759'),
  red: lin('#b3121b'), white: lin('#f2f2f0'), metal: lin('#8c9094'), lampIron: lin('#282c2b'), frosted: lin('#ede7d7'), yellow: lin('#d6a614'), black: lin('#1a1a1a'),
  green: lin('#2ad46a'), amber: lin('#f0a020'), lamp: lin('#fff4d0'), pad: lin('#b8b4aa'), brick: lin('#8a4a3a'), board: lin('#f4f1e8'),
};

const hash01 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Defaults the data does not give yet: kerbs on town streets, poles on the bigger roads. */
export function roadDefaults(road) {
  const kerb = road.kerb ?? (['residential', 'tertiary', 'primary', 'secondary', 'unclassified'].includes(road.kind) ? 'square' : 'none');
  const poles = road.poles ?? ['primary', 'secondary', 'primary_link'].includes(road.kind);
  const lights = road.lights ?? false;
  return { kerb, poles, lights, surface: road.surface ?? 'asphalt', sidewalk: road.sidewalk ?? 'none' };
}

function resample(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Segment index for "nearest road to a point" questions. */
export function roadIndex(roads, cell = 40) {
  const map = new Map();
  roads.forEach((r, ri) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      for (let x = Math.floor(Math.min(ax, bx) / cell); x <= Math.floor(Math.max(ax, bx) / cell); x++) {
        for (let z = Math.floor(Math.min(az, bz) / cell); z <= Math.floor(Math.max(az, bz) / cell); z++) {
          const k = (x + 32768) * 65536 + z + 32768;
          if (!map.has(k)) map.set(k, []);
          map.get(k).push([ri, i]);
        }
      }
    }
  });
  return (x, z, radius = 60) => {
    let best = null;
    for (let i = Math.floor((x - radius) / cell); i <= Math.floor((x + radius) / cell); i++) {
      for (let j = Math.floor((z - radius) / cell); j <= Math.floor((z + radius) / cell); j++) {
        const list = map.get((i + 32768) * 65536 + j + 32768);
        if (!list) continue;
        for (const [ri, si] of list) {
          const r = roads[ri];
          const [ax, az] = r.pts[si];
          const [bx, bz] = r.pts[si + 1];
          const dx = bx - ax;
          const dz = bz - az;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
          const px = ax + t * dx;
          const pz = az + t * dz;
          const d = Math.hypot(x - px, z - pz);
          if (d <= radius && (!best || d < best.d)) {
            const length = Math.hypot(dx, dz) || 1;
            best = { d, road: r, p: [px, pz], dir: [dx / length, dz / length] };
          }
        }
      }
    }
    return best;
  };
}

function endpointArms(roads) {
  const arms = new Map();
  for (const road of roads) {
    for (const [j, fromEnd] of [[road.a, false], [road.b, true]]) {
      if (!Number.isInteger(j) || j < 0) continue;
      const start = road.pts[fromEnd ? road.pts.length - 1 : 0];
      const end = road.pts[fromEnd ? road.pts.length - 2 : 1];
      if (!start || !end) continue;
      const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
      if (length < 0.05) continue;
      if (!arms.has(j)) arms.set(j, []);
      arms.get(j).push({ road, end: fromEnd ? 1 : 0, length,
        dir: [(end[0] - start[0]) / length, (end[1] - start[1]) / length] });
    }
  }
  return arms;
}

/**
 * Where a stop sign stands: at [x, z], or if a street that bends or joins there runs over that place, further back along
 * the verge of its own street, up to 12 m, and at most 2 m further out.
 */
function offCarriageways([x, z], road, end, back, verge, arms) {
  const free = (px, pz) => arms.every(({ road: { pts, width } }) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(px - ax - dx * u, pz - az - dz * u) < width / 2 + .3) return false;
    }
    return true;
  });
  if (free(x, z)) return { x, z };
  const pts = end ? [...road.pts].reverse() : road.pts;
  for (const out of [verge, verge + 1, verge + 2, -verge]) for (let more = 0; more <= 12; more += 1) { // on the left only where a ramp has no room
    let left = back + more, i = 1, length = 0;
    for (; i < pts.length; i++) {
      length = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (left <= length) break;
      left -= length;
    }
    if (i === pts.length) break;
    const dx = (pts[i][0] - pts[i - 1][0]) / length, dz = (pts[i][1] - pts[i - 1][1]) / length;
    const px = pts[i - 1][0] + dx * left + dz * out, pz = pts[i - 1][1] + dz * left - dx * out;
    if (free(px, pz)) return { x: px, z: pz };
  }
  return { x, z };
}

/** The same roadside stops feed both the street mesh and the approaching drivers. */
export function streetStopSigns(course, byJunction = endpointArms(drawnRoads(course)), seen = surveyedStop) {
  const signalSet = new Set(course.signals ?? []);
  const segmentOf = new Map(course.roads.map((road, index) => [road, index]));
  const signs = [];
  for (const [junction, arms] of byJunction) {
    if (signalSet.has(junction) || arms.length < 2 || !course.junctions[junction]) continue;
    const [jx, jz] = course.junctions[junction];
    const priority = Math.max(...arms.map(({ road }) => RANK[road.kind] ?? 1));
    const back = Math.max(...arms.map(({ road }) => Math.max(road.width / 2, road.verge ?? 0))) + 2.5; // `verge`: a turning lane beside the street
    for (const { road, end, length, dir: [dx, dz] } of arms) {
      if (road.oneway && !end) continue; // No vehicle can arrive at this end.
      // A street photo settles it where it shows the approach (surveyed-stops.js); elsewhere the smaller street stops.
      const shown = seen(junction, dx, dz);
      if (shown === false) continue;
      if (length < back + 2) {
        // A surveyed post must still fit on the first chord. Only its 2 m margin may
        // extend onto the next chord of this road, counting forward progress within 10°.
        if (shown !== true || length < back || road.pts.length < 3) continue;
        const a = road.pts.at(end ? -2 : 1), b = road.pts.at(end ? -3 : 2);
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const forward = ex * dx + ez * dz;
        if (!Number.isFinite(forward) || length + forward < back + 2) continue;
        if (forward < Math.cos(Math.PI / 18) * Math.hypot(ex, ez)) continue;
      }
      if (shown !== true) {
        if ((RANK[road.kind] ?? 1) >= priority) continue;
        // An on-ramp slides into the highway beside it: drivers merge there, nobody stops (traffic.js _buildMerges).
        if (road.oneway && /_link$/.test(road.kind) && arms.some(({ road: r, dir: [ex, ez] }) => r !== road
          && (RANK[r.kind] ?? 1) >= priority && ex * dx + ez * dz > 0.93)) continue;
      }
      const verge = road.width / 2 + 1;
      // The driver arrives along [-dx, -dz]; the sign stands on the driver's right-hand verge
      // (MUTCD 2A.16), as in the photos (10th & Broadway 2665/2676, Samuel & South 1600).
      signs.push({ segment: segmentOf.get(road), dir: end ? 1 : -1, junction,
        ...offCarriageways([jx + dx * back + dz * verge, jz + dz * back - dx * verge], road, end, back, verge, [...arms, ...(byJunction.get(end ? road.a : road.b) ?? [])]), heading: Math.atan2(dx, -dz) });
    }
  }
  return signs;
}

/**
 * A signal mast that would stand in a street, a turning bay or a shoulder steps back to the nearest verge: away from
 * the junction [dx, dz], or out to the driver's right with an arm that much longer, so its heads stay over their lane.
 */
function offStreet(world, signal, dx, dz) {
  const road = (x, z) => (world.streetSurfaceAt?.(x, z) ?? world.surfaceAt?.(x, z)) === SURFACE.ROAD;
  const clear = (x, z) => ![[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]].some(([a, b]) => road(x + a, z + b));
  if (!road(signal.x, signal.z)) return signal;
  for (let n = 1; n <= 16; n++) for (let aside = 0; aside <= n; aside++) {
    const back = (n - aside) / 2, x = signal.x + dx * back + dz * aside / 2, z = signal.z + dz * back - dx * aside / 2;
    if (back <= 5 && clear(x, z)) return { ...signal, x, z, reach: signal.reach + Math.sign(signal.reach) * aside / 2 };
  }
  return signal;
}

function junctionNeedsCurbGap(arms) {
  if (!arms || arms.length < 2) return false;
  if (arms.length > 2) return true;
  const [a, b] = arms;
  return a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1] > -0.72 || Math.abs(a.road.width - b.road.width) > 1.2;
}

function sidewalkFits(world, [a, b, c, d]) {
  // Check the slab triangles themselves: a centerline can stay on PATH while
  // one corner drifts onto a carriageway or building at map-cell boundaries.
  for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6 - i; j++) {
      const u = i / 6;
      const v = j / 6;
      const w = 1 - u - v;
      const surface = world.surfaceAt(p[0] * u + q[0] * v + r[0] * w, p[1] * u + q[1] * v + r[1] * w);
      if (surface !== SURFACE.PATH && surface !== SURFACE.ROUGH) return false;
    }
  }
  return true;
}

function planSidewalks(world, road, mode, add, surveyed = []) {
  if (mode === 'none' || typeof world.surfaceAt !== 'function') return;
  const surveyedSegments = surveyed.flatMap(sections => {
    const center = sections.map(([[x1, z1], [x2, z2]]) => [(x1 + x2) / 2, (z1 + z2) / 2]);
    return center.slice(1).map((q, i) => [center[i], q]);
  });
  const surfaceAt = (x, z) => world.streetSurfaceAt?.(x, z) ?? world.surfaceAt(x, z);
  const distance = road.width / 2 + 1.05;
  const mappedRuns = (road.sidewalkPaths ?? []).flatMap(({ path, width }) =>
    Array.isArray(path) && Number.isFinite(width) ? path.slice(1).map((p, i) => [path[i], p, width]) : []);
  const coveredByMappedRun = ([x, z]) => mappedRuns.some(([[ax, az], [bx, bz], width]) => {
    const dx = bx - ax, dz = bz - az;
    const span = dx * dx + dz * dz;
    if (span < 0.001) return false;
    const t = ((x - ax) * dx + (z - az) * dz) / span;
    return t >= 0 && t <= 1 && Math.hypot(x - ax - t * dx, z - az - t * dz) < width / 2;
  });
  const sides = (mode === 'both' ? ['left', 'right'] : [mode]).filter(side => !road.bareSides?.includes(side)); // paving-survey.js: the aerial shows no walk there
  const offset = (p, d) => [p.x + p.nx * d, p.z + p.nz * d];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const side of sides) {
    const sign = side === 'left' ? -1 : 1;
    const survey = surveyedSidewalk(road, side);
    const points = resample(survey?.pts ?? road.pts, 1.8);
    const stations = points.map(([x, z], i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x, z, nx: (a[1] - b[1]) / length, nz: (b[0] - a[0]) / length };
    });
    const d = survey ? 0 : distance * (side === 'left' ? -1 : 1);
    const half = survey ? survey.width / 2 : 0.7;
    const halfWidths = [half, half - 0.1, half - 0.2, half - 0.3].filter(w => w >= 0.3);
    const slabs = [];
    const cornersAt = (a, b, w0, w1, joint) => {
      const left = [offset(a, d - w0), offset(b, d - w1)];
      const right = [offset(a, d + w0), offset(b, d + w1)];
      return [lerp(...left, joint), lerp(...right, joint), lerp(...right, 1 - joint), lerp(...left, 1 - joint)];
    };
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1];
      const b = stations[i];
      const p = offset(a, d);
      const q = offset(b, d);
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (length < 0.35) continue;
      const center = lerp(p, q, 0.5);
      if (survey && coveredByMappedRun(center)) continue;
      // Intersect this station's outward normal with the measured walk. A survey along one
      // verge must keep the other verge, including on bends and repeated OSM road IDs.
      if (surveyedSegments.length) {
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
        const span = Math.hypot(b.x - a.x, b.z - a.z);
        const tx = (b.x - a.x) / span, tz = (b.z - a.z) / span;
        const covered = surveyedSegments.some(([[x0, z0], [x1, z1]]) => {
          const start = (x0 - cx) * tx + (z0 - cz) * tz;
          const run = (x1 - x0) * tx + (z1 - z0) * tz;
          if (Math.abs(run) < 0.001) return false;
          const t = -start / run;
          if (t < 0 || t > 1) return false;
          const lateral = ((z0 + t * (z1 - z0) - cz) * tx - (x0 + t * (x1 - x0) - cx) * tz) * sign;
          return lateral > 0 && lateral < road.width / 2 + 18;
        });
        if (covered) continue;
      }
      // The surface grid carries the mapped PATH strip and breaks for crossings.
      if (!survey && ![0.16, 0.5, 0.84].every(t => surfaceAt(...lerp(p, q, t)) === SURFACE.PATH)) continue;
      const [x, z] = center;
      const joint = 0.012 / length;
      for (const halfWidth of halfWidths) {
        const corners = cornersAt(a, b, halfWidth, halfWidth, joint);
        if (!sidewalkFits(world, corners)) continue;
        slabs[i] = { x, z, length, joint, halfWidth, corners };
        break;
      }
    }
    slabs.forEach(({ x, z, length, joint, halfWidth, corners }, i) => {
      // Neighboring slabs share their narrower width so cell edges do not make steps in the verge.
      const w0 = Math.min(halfWidth, slabs[i - 1]?.halfWidth ?? halfWidth);
      const w1 = Math.min(halfWidth, slabs[i + 1]?.halfWidth ?? halfWidth);
      if (w0 !== halfWidth || w1 !== halfWidth) {
        const tapered = cornersAt(stations[i - 1], stations[i], w0, w1, joint);
        if (sidewalkFits(world, tapered)) corners = tapered;
      }
      add({ type: 'sidewalk', x, z, length, width: halfWidth * 2, corners });
    });
  }
}

function planCurbReturn({ path, side, roll = false, gutter = 0, taper = false }, add) {
  const normals = path.map((_, i) => {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(a[1] - b[1]) / span, (b[0] - a[0]) / span];
  });
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const profile = taper ? [1 - (i - 1) / (path.length - 1), 1 - i / (path.length - 1)] : [1, 1];
    add({ type: 'kerb-return', x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2,
      a, b, half: 0, sides: [side], roll, gutter, normals: normals.slice(i - 1, i + 1), taper: profile });
  }
}

function planSurveyedCurbs(course, add) {
  for (const curb of course.surveyedCurbReturns ?? []) planCurbReturn(curb, add);
  if (!hasChillicotheCivicMap(course)) return [];
  const { inlet, returns } = CIVIC_MAP.lowerFairFrontage;
  const { x, z, width } = inlet;
  add({ type: 'storm-inlet', ...inlet });
  for (const curb of returns) planCurbReturn({ ...curb, roll: true, taper: true }, add);
  return [{ x, z, radius: width / 2, dx: -1, dz: 0 }];
}

function planSurveyedSidewalks(world, paths, add) {
  for (const { path, width } of paths) {
    if (!Array.isArray(path)) continue;
    const stations = pavementStations({ path, widths: path.map(() => width), material: 'concrete' }, 0.65);
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1];
      const b = stations[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const end = (p, q, side) => {
        const joint = 0.012 / length;
        return [p.x + (q.x - p.x) * joint + p.nx * width * side / 2,
          p.z + (q.z - p.z) * joint + p.nz * width * side / 2];
      };
      const corners = [end(a, b, -1), end(a, b, 1), end(b, a, 1), end(b, a, -1)];
      if (!sidewalkFits(world, corners)) continue;
      add({ type: 'sidewalk', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, length, width, corners });
    }
  }
}

function planUtilityRun(world, points, add) {
  let previous = null;
  for (const [i, [x, z, detail]] of points.entries()) {
    const ground = world.surfaceAt(x, z);
    if (ground === SURFACE.ROAD || ground === SURFACE.WATER || world.buildingAt(x, z)) {
      previous = null;
      continue;
    }
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const pole = { type: 'pole', x, z, heading: Math.atan2(b[0] - a[0], a[1] - b[1]), prev: previous, detail, maxSpan: 80 };
    if (detail === 'transformer') pole.transformer = 1;
    add(pole);
    previous = pole;
  }
}

/**
 * Work out where every piece of street furniture goes (cheap), bucketed by a tile key function.
 * @returns {Map<string, object[]>} items per tile key
 */
export function planStreets(world, keyOf) {
  const course = world.course;
  const roads = drawnRoads(course);
  const nearest = roadIndex(roads);
  const byJunction = endpointArms(roads);
  const connectedServices = course.roads.filter(r => r.kind === 'service' && (byJunction.has(r.a) || byJunction.has(r.b)));
  const nearestService = roadIndex(connectedServices);
  const items = new Map();
  const add = (item) => {
    const k = keyOf(item.x, item.z);
    if (k == null) return;
    if (!items.has(k)) items.set(k, []);
    items.get(k).push(item);
  };
  for (const lot of course.parkingMarkings ?? []) {
    for (const run of lot.curbs ?? []) {
      const path = resample(run, 1.3);
      let previous;
      for (let i = 0; i < path.length; i++) {
        const [x, z] = path[i], a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = (a[1] - b[1]) * 0.097 / length, nz = (b[0] - a[0]) * 0.097 / length;
        const section = [[x - nx, z - nz], [x + nx, z + nz]];
        if (previous) add({ type: 'parking-curb', x: (path[i - 1][0] + x) / 2, z: (path[i - 1][1] + z) / 2,
          a: previous, b: section });
        previous = section;
      }
    }
    for (const [ax, az, bx, bz] of lot.lines) {
      add({ type: 'parking-paint', x: (ax + bx) / 2, z: (az + bz) / 2, a: [ax, az], b: [bx, bz] });
    }
  }
  planSurveyedPavement(course, add);
  for (const item of course.features?.supercenterLot ?? []) add(item);
  for (const post of course.features?.southUs65SpeedSigns ?? []) add({ ...post, type: 'rural-speed-limit' });
  for (const prop of course.surveyedStreetProps ?? []) add(prop.nameJunction != null ? { ...prop } : prop);
  planLibraryLandmark(course, add);
  planSimpsonPark(course, add);
  const signalSet = new Set(course.signals ?? []);
  const aprons = new Map();
  const surveyedWalks = new Map(), inStreet = streetEdge(course.roads);
  const curbCuts = planSurveyedCurbs(course, add);
  const crosswalks = washingtonCrosswalks(course);
  if (crosswalks.length) {
    const openings = [];
    for (const { west, east, z, halfWidth, path } of crosswalks) {
      const half = halfWidth + 0.18;
      openings.push([[west - 1, z - half], [east + 1, z - half], [east + 1, z + half], [west - 1, z + half]]);
      for (const [edge, sidewalk] of [[path[1], path[0]], [path[2], path[3]]]) {
        add({ type: 'crosswalk-ramp', x: (edge[0] + sidewalk[0]) / 2, z: (edge[1] + sidewalk[1]) / 2, edge, sidewalk, half });
      }
    }
    aprons.set(NORTH_WASHINGTON, openings);
  }
  for (const paving of course.frontagePavement ?? []) {
    const byRoad = paving.kind === 'driveway' ? aprons : surveyedWalks;
    if (!byRoad.has(paving.road)) byRoad.set(paving.road, []);
    byRoad.get(paving.road).push(paving.kind === 'driveway' ? pavementPolygon(paving.sections) : paving.sections);
    // Retain cumulative distance so concrete joints continue across streamed survey intervals.
    let along = 0;
    for (let i = 1; i < paving.sections.length; i++) {
      const sections = paving.sections.slice(i - 1, i + 1);
      const [[a, b], [c, d]] = sections;
      const span = Math.hypot(c[0] + d[0] - a[0] - b[0], c[1] + d[1] - a[1] - b[1]) / 2;
      add({ type: 'pavement', kind: i === 1 && paving.apron ? 'apron' : paving.kind, sections, along, span,
        x: (a[0] + b[0] + c[0] + d[0]) / 4, z: (a[1] + b[1] + c[1] + d[1]) / 4 });
      along += span;
    }
  }

  for (const r of roads) {
    const d = roadDefaults(r);
    const half = r.width / 2;
    // Kerbs: short runs so each lands in one tile.
    for (const part of pavementSections(r)) {
      const kerb = part.kerb ?? d.kerb;
      if (kerb === 'none') continue;
      const pts = resample(part.pts, 4);
      const mouths = aprons.get(r.id);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        // Leave junction mouths open. The curb follows the road across a simple GIS segment join.
        const nearJunction = [r.a, r.b].some(j => {
          if (!junctionNeedsCurbGap(byJunction.get(j))) return false;
          const [x, z] = course.junctions[j];
          return Math.min(Math.hypot(ax - x, az - z), Math.hypot(bx - x, bz - z)) < half + 4;
        });
        if (nearJunction) continue;
        const x = (ax + bx) / 2;
        const z = (az + bz) / 2;
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.05) continue;
        const tx = (bx - ax) / length;
        const tz = (bz - az) / length;
        const sides = (part.kerbSides ?? [-1, 1]).filter(side => {
          if (inStreet([x - tz * half * side, z + tx * half * side]) < -.35) return false; // another street runs through here
          const sx = x - tz * (half + 0.25) * side;
          const sz = z + tx * (half + 0.25) * side;
          const hit = nearestService(sx, sz, 5);
          if (!hit || hit.d > hit.road.width / 2 + 0.35) return true;
          const crosses = Math.abs(hit.dir[0] * tx + hit.dir[1] * tz) < 0.82;
          if (!crosses || world.surfaceAt?.(sx, sz) !== SURFACE.ROAD) return true;
          const join = [hit.road.a, hit.road.b].find(j => j >= 0 && (j === r.a || j === r.b)
            && Math.hypot(x - course.junctions[j][0], z - course.junctions[j][1]) < half + 5);
          if (join === undefined) return true;
          const pts = hit.road.pts;
          const start = pts[join === hit.road.a ? 0 : pts.length - 1];
          const next = pts[join === hit.road.a ? 1 : pts.length - 2];
          const leavesThisSide = ((next[0] - start[0]) * -tz + (next[1] - start[1]) * tx) * side > 0.05;
          return !leavesThisSide;
        });
        if (!sides.length) continue;
        const profile = { type: 'kerb', half, roll: kerb === 'roll', low: kerb === 'low', gutter: part.gutter };
        if (!mouths) {
          add({ ...profile, x, z, a: [ax, az], b: [bx, bz], sides });
          continue;
        }
        for (const side of sides) {
          for (const [a, b] of curbRuns([ax, az], [bx, bz], half * side, mouths)) {
            add({ ...profile, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a, b, sides: [side] });
          }
        }
      }
    }
    if (Array.isArray(r.sidewalkPaths) && typeof world.surfaceAt === 'function') {
      planSurveyedSidewalks(world, r.sidewalkPaths, add);
      // A side can have a newer surveyed piece that meets the existing mapped paths.
      for (const side of ['left', 'right']) {
        if (surveyedSidewalk(r, side)) planSidewalks(world, r, side, add, surveyedWalks.get(r.id));
      }
    } else {
      planSidewalks(world, r, d.sidewalk, add, surveyedWalks.get(r.id));
    }
    if (r.utilityPoles) planUtilityRun(world, r.utilityPoles, add);
    // Pole lines along town streets come from the photo survey (planUtilityLines, below).
    const placePoles = d.poles && !r.utilityPoles && !LINE_ROADS.has(r.kind);
    if (placePoles || d.lights) {
      const pts = resample(r.pts, 1);
      let along = 0;
      let next = 20;
      let nextLight = 15;
      let prev = null;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1];
        const [bx, bz] = pts[i];
        along += Math.hypot(bx - ax, bz - az);
        const l = Math.hypot(bx - ax, bz - az) || 1;
        const nx = -(bz - az) / l;
        const nz = (bx - ax) / l;
        const heading = Math.atan2(bx - ax, -(bz - az));
        if (placePoles && along >= next) {
          next += 42;
          const off = half + 3.5;
          const x = bx + nx * off;
          const z = bz + nz * off;
          if (world.buildingAt(x, z)) { prev = null; continue; }
          const pole = { type: 'pole', x, z, heading, prev };
          add(pole);
          prev = pole;
        }
        if (d.lights && along >= nextLight) {
          const off = half + 1.2;
          const x = bx - nx * off, z = bz - nz * off;
          const paving = world.streetSurfaceAt?.(x, z) ?? world.surfaceAt?.(x, z); // turning bays and shoulders too
          // Nor at the very end of a parking bay: a surveyed surface within a step of the post.
          const surveyed = [-.7, .7].some(t => world.streetSurfaceAt?.(x - nz * t, z + nx * t) === SURFACE.ROAD && world.surfaceAt?.(x - nz * t, z + nx * t) !== SURFACE.ROAD);
          const near = nearest(x, z, 18);
          // A streetlight scheduled near a junction can land on the other street.
          // Keep looking along this verge until there is room for its post.
          if (paving === SURFACE.ROAD || surveyed || paving === SURFACE.WATER || world.buildingAt?.(x, z)
            || (near && near.d < near.road.width / 2 + 0.25)) continue;
          nextLight = along + 35;
          if (!course.noLamps?.(x, z)) add({ type: 'light', x, z, heading: heading + Math.PI / 2, style: r.lightStyle });
        }
      }
    }
  }

  for (const sign of streetStopSigns(course, byJunction)) add({ type: 'stop', ...sign });
  // Traffic signals at signalled junctions.
  const segmentOf = new Map(course.roads.map((road, index) => [road, index]));
  for (const [j, list] of byJunction) {
    if (!signalSet.has(j)) continue;
    const [jx, jz] = course.junctions[j];
    // Photo-surveyed signal plans (course.signalPlans[j]) place each approach's pole and arm, mark
    // span-wire rigs, and leave out approaches with no heads (one-way streets).
    const plan = course.signalPlans?.[j];
    for (const { road: r, end, dir: [dx, dz] } of list) {
      if (r.oneway && !end) continue;
      // The driver approaches along [-dx, -dz].
      const back = r.width / 2 + 5;
      const verge = r.width / 2 + 1.2;
      const heading = Math.atan2(dx, -dz);
      const signal = { type: 'signal', x: jx + dx * back + dz * verge, z: jz + dz * back - dx * verge,
        heading, reach: r.width * 0.6, segment: segmentOf.get(r), dir: end ? 1 : -1, junction: j };
      if (plan) {
        const turn = a => Math.abs(Math.atan2(Math.sin(a - heading), Math.cos(a - heading)));
        const arm = plan.arms?.filter(a => turn(a.face) < Math.PI / 4).sort((a, b) => turn(a.face) - turn(b.face))[0];
        // A strict plan names every mast: none is made up, and none serves a second approach.
        if (plan.strict && (!arm || list.some(({ road, end: arrives, dir: [ex, ez] }) => road !== r && (arrives || !road.oneway)
          && Math.cos(arm.face - Math.atan2(ex, -ez)) > Math.cos(arm.face - heading) + 1e-6))) continue;
        if (arm) Object.assign(signal, { x: arm.x, z: arm.z, reach: arm.reach ?? signal.reach,
          headCount: arm.heads, hang: arm.hang, mount: arm.mount, wire: arm.wire });
        if (arm?.street) signal.crossStreet = arm.street;
        // On Washington the green blade reads across the approach. Keep
        // the surveyed pair of names even on the one-way side streets.
        if (arm && plan.group === 'washington-downtown') {
          signal.crossStreet = plan.name.split(' & ')[Math.abs(dz) > Math.abs(dx) ? 1 : 0]?.toUpperCase();
        }
      }
      add(offStreet(world, signal, dx, dz));
    }
    if (plan?.span) add({ type: 'signal-span', x: jx, z: jz, junction: j, ...plan.span });
  }

  // Mailboxes on a post at the kerb in front of houses without a surveyed exception.
  for (const b of course.buildings ?? []) {
    if (b.kind !== 'house' || !Array.isArray(b.door) || b.fit?.mailbox === false) continue;
    const hit = nearest(b.door[0], b.door[1], 70);
    if (!hit || hit.road.kind === 'primary') continue;
    const nx = -hit.dir[1];
    const nz = hit.dir[0];
    const side = (b.door[0] - hit.p[0]) * nx + (b.door[1] - hit.p[1]) * nz >= 0 ? 1 : -1;
    const off = hit.road.width / 2 + 0.7;
    const x = hit.p[0] + nx * off * side + hit.dir[0] * 2.5;
    const z = hit.p[1] + nz * off * side + hit.dir[1] * 2.5;
    if (!clearVerge(world, x, z) || world.treesNear?.(x, z, .55).length) continue;
    add({ type: 'mailbox', x, z, heading: Math.atan2(-nx * side, nz * side) });
  }

  // Place signs: a low monument sign near the road for places without a named building close by.
  const byName = new Map();
  for (const b of course.buildings ?? []) if (b.name) byName.set(b.name, [...(byName.get(b.name) ?? []), b]);
  for (const p of course.places ?? []) {
    if (!p.name || !Array.isArray(p.pos) || p.monument === false) continue;
    const named = byName.get(p.name)?.some((b) => Math.hypot(b.poly[0][0] - p.pos[0], b.poly[0][1] - p.pos[1]) < 120);
    const hit = nearest(p.pos[0], p.pos[1], 90);
    if (!hit) continue;
    const nx = -hit.dir[1];
    const nz = hit.dir[0];
    const side = (p.pos[0] - hit.p[0]) * nx + (p.pos[1] - hit.p[1]) * nz >= 0 ? 1 : -1;
    const off = hit.road.width / 2 + 4;
    const x = hit.p[0] + nx * off * side;
    const z = hit.p[1] + nz * off * side;
    if (world.buildingAt(x, z)) continue;
    if (named && Math.hypot(x - p.pos[0], z - p.pos[1]) < 25) continue;
    // Face the road (pointing from the sign toward the road).
    add({ type: 'place', x, z, heading: Math.atan2(-nx * side, nz * side), name: p.name, kind: p.kind });
  }

  for (const h of course.helipads ?? []) add({ type: 'helipad', x: h[0], z: h[1], heading: h[2] ?? 0 });
  for (const { at: [x, z], face, lines } of course.roadGuides ?? []) add({ type: 'route-guide', x, z, face, lines });
  planRailDistrict(world, add);
  if (course.features?.parkDriveGoal) add(course.features.parkDriveGoal);
  for (const detail of course.features?.outerEastLandmarks ?? []) add(detail);
  for (const fixture of course.features?.highviewMilwaukeeFixtures ?? []) add(fixture);
  for (const fixture of course.features?.corporateDriveFixtures ?? []) add(fixture);
  for (const fixture of course.features?.fairviewYardFixtures ?? []) add(fixture);
  for (const fixture of course.features?.grandDriveFrontage ?? []) add(fixture);
  for (const fixture of course.features?.brunswickDetails ?? []) add(fixture);
  for (const fixture of course.features?.butternutDetails ?? []) add(fixture);
  for (const fixture of course.features?.culturalCornerFrontage ?? []) add(fixture);
  planKingdomCorner(course, add);
  for (const fixture of course.features?.wiseStreetFixtures ?? []) add(fixture);
  for (const fixture of course.features?.blackwaterFrontage ?? []) add(fixture);
  for (const roadside of course.features?.outerRoadside ?? []) add(roadside);
  planMeasuredDriveways(world, keyOf, items, curbCuts);
  // Model the cover and border of each surveyed planting bed.
  for (const building of course.buildings ?? []) {
    for (const bed of Array.isArray(building.fit?.gardenBeds) ? building.fit.gardenBeds : []) {
      const poly = bed?.poly;
      if (!['mulch', 'stone'].includes(bed?.cover) || !Array.isArray(poly) || poly.length < 3 ||
          poly.length > 24 || !poly.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) continue;
      const [x, z] = poly.reduce(([x, z], [a, b]) => [x + a / poly.length, z + b / poly.length], [0, 0]);
      add({ type: 'garden-bed', x, z, poly, cover: bed.cover, edge: bed.edge, edgeHeight: bed.edgeHeight, edgeWidth: bed.edgeWidth });
    }
  }

  planUtilityLines(world, { roads, items, add, nearest, byJunction, signals: signalSet });
  planSurveyedYards(course.buildings, add);
  planStreetNames(world, byJunction, nearest, items, add);
  return items;
}

// ---------- geometry ----------

/** A box centred at (x, z) on the ground y, turned to `heading` (its depth runs along the heading). */
function box(buf, x, y, z, w, h, d, heading, col, mat = MAT.PLAIN, { top = true } = {}) {
  const rx = Math.cos(heading);
  const rz = Math.sin(heading);
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  const P = (a, yy, b) => [x + rx * a + fx * b, yy, z + rz * a + fz * b];
  const a0 = -w / 2; const a1 = w / 2; const b0 = -d / 2; const b1 = d / 2; const y0 = y; const y1 = y + h;
  const quads = [
    [P(a0, y0, b1), P(a1, y0, b1), P(a1, y1, b1), P(a0, y1, b1)],
    [P(a1, y0, b1), P(a1, y0, b0), P(a1, y1, b0), P(a1, y1, b1)],
    [P(a1, y0, b0), P(a0, y0, b0), P(a0, y1, b0), P(a1, y1, b0)],
    [P(a0, y0, b0), P(a0, y0, b1), P(a0, y1, b1), P(a0, y1, b0)],
  ];
  for (const q of quads) buf.face(q, col, mat, [[0, 0], [w, 0], [w, h], [0, h]]);
  if (top) buf.face([P(a0, y1, b1), P(a1, y1, b1), P(a1, y1, b0), P(a0, y1, b0)], col, mat);
}

function disc(buf, x, y, z, r, n, col, mat) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    pts.push([x + Math.cos(a) * r, y, z - Math.sin(a) * r]);
  }
  buf.face(pts, col, mat);
}

const bladeGreen = lin('#236948');
const zinc = lin('#abb3b5');

// Galvanized mast, flanged base and control access panel. The shaft and
// tapered arm share the street mesh with the housing and hooded lenses.
function buildMast(buf, signs, item, head) {
  const { x, z, heading, crossStreet } = item;
  const { base:y, rx, rz, fx, fz } = head;
  const reach = armReach(item), way = Math.sign(reach);
  const point = (along, up, front) => [x + rx*along + fx*front, y + up, z + rz*along + fz*front];
  const tube = (sides, ring) => {
    let a = ring(0);
    for (let i=1; i<=sides; i++) {
      const b = ring(2*Math.PI*i/sides);
      buf.face([a[0], b[0], b[1], a[1]], C.metal, MAT.METAL);
      a = b;
    }
  };
  tube(10, a => [point(.15*Math.cos(a), .18, .15*Math.sin(a)), point(.096*Math.cos(a),6.76,.096*Math.sin(a))]);
  tube(8, a => [point(0,6.47+.116*Math.cos(a),-.116*way*Math.sin(a)),
    point(reach,6.39+.06*Math.cos(a),-.06*way*Math.sin(a))]);
  disc(buf,x,y+6.76,z,.097,10,zinc,MAT.METAL);
  box(buf,x,y-.15,z,.54,.34,.54,heading,C.kerb,MAT.CONCRETE);
  box(buf,x,y+.19,z,.43,.064,.43,heading,zinc,MAT.METAL);
  box(buf,x+fx*.15,y+.5,z+fz*.15,.135,.32,.026,heading,C.post,MAT.METAL);
  box(buf,x,y+6.29,z,.276,.34,.27,heading,zinc,MAT.METAL);
  if (!crossStreet) return;
  const near = .34, far = Math.min((item.headCount === 1 ? .9 : .45)*Math.abs(reach)-.33, near+.19*crossStreet.length+.47);
  const [left, right] = way < 0 ? [-far, -near] : [near, far];
  const width = right-left, centre = (right+left)/2;
  for (const a of [left+.19,right-.19]) {
    box(buf,x+rx*a,y+6.01,z+rz*a,.055,.42,.07,heading,zinc,MAT.METAL);
  }
  box(buf,x+rx*centre,y+5.54,z+rz*centre,width,.54,.08,heading,zinc,MAT.METAL);
  const panel = (inset, depth) => [point(right-inset,5.54+inset,depth),point(left+inset,5.54+inset,depth),
    point(left+inset,6.08-inset,depth),point(right-inset,6.08-inset,depth)];
  buf.face(panel(.017,.043),bladeGreen,MAT.PLAIN);
  signs.push({kind:'street-name', text:crossStreet, painted:true, ink:'#f6faf5', corners:panel(.055,.052)});
}

function buildSignalHead(buf, head, heading) {
  const {x, z, base:y, fx, fz, rx, rz} = head;
  box(buf,x,y+5.19,z,.366,1.12,.272,heading,C.yellow);
  box(buf,x+fx*.15,y+5.21,z+fz*.15,.33,1.08,.027,heading,C.black);
  box(buf,x,y+6.31,z,.094,.14,.094,heading,C.post,MAT.METAL);
  for (const [i,colour] of [C.red,C.amber,C.green].entries()) {
    buf.face(signalLensVertices(head,i),colour.map(v=>v*.055),MAT.PLAIN);
    const [cx, cy, cz] = signalLensCenter(head,i);
    // Cut the lower half of each visor away to keep a nearby driver's
    // sight line open. No transparent surfaces or separate draw calls.
    const rim = (j,d) => {
      const a = Math.PI*j/6, u = .132*Math.cos(a);
      return [cx + rx*u + fx*d, cy + .132*Math.sin(a), cz + rz*u + fz*d];
    };
    for (let j=0; j<6; ++j) {
      const q = [rim(j,-.01),rim(j+1,-.01),rim(j+1,.158),rim(j,.158)];
      buf.face(q,C.black,MAT.PLAIN); // street material is double sided
    }
  }
}

// Blades sit above the bracket, with a bevel at each corner and legible
// text on both faces. The atlas shares one row across all copies in a tile.
function buildStreetNames(buf, signs, { x, z, blades }, y) {
  box(buf, x, y - .065, z, .092, .08, .092, 0, zinc, MAT.METAL);
  box(buf, x, y + .265, z, .07, .045, .07, 0, zinc, MAT.METAL);
  for (const [index, { text, dir: [dx, dz] }] of blades.entries()) {
    const w = Math.min(.95, Math.max(.48, .055 * text.length + .09));
    const h = .13;
    const center = y + .14 + index * .29;
    const p = (u, v, d) => [x + dx * u - dz * d, center + v, z + dz * u + dx * d];
    const edge = [[-w + .03, -h], [w - .03, -h], [w, -h + .03], [w, h - .03],
      [w - .03, h], [-w + .03, h], [-w, h - .03], [-w, -h + .03]];
    for (const side of [-1, 1]) {
      const panel = edge.map(([u, v]) => p(u * side, v, .01 * side));
      buf.face(panel, bladeGreen, MAT.PLAIN);
      const face = (u, v) => p(u * side, v, .014 * side);
      const a = w - .035, b = h - .01;
      signs.push({ kind: 'street-name', text, painted: true, ink: '#f6faf5',
        corners: [face(-a, -b), face(a, -b), face(a, b), face(-a, b)] });
    }
    for (let j = 0; j < edge.length; j++) {
      const [u, v] = edge[j], [s, t] = edge[(j + 1) % edge.length];
      buf.face([p(u, v, -.01), p(s, t, -.01), p(s, t, .01), p(u, v, .01)], zinc, MAT.METAL);
    }
  }
}

function buildStop(buf, signs, item, y) {
  const { x, z, heading } = item;
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const point = (u, v, d) => [x + fz * u + fx * d, y + 2.25 + v, z - fx * u + fz * d];
  box(buf, x, y - .2, z, .063, item.blades ? 2.9 : 2.65, .06, heading, C.post, MAT.METAL);
  // Face the approach, perpendicular to the travel direction.
  const plate = (radius, depth, tint, mat) => {
    const outline = Array.from({ length: 8 }, (_, i) => {
      const a = (i + .5) * Math.PI / 4;
      return point(radius * Math.cos(a), radius * Math.sin(a), depth);
    });
    buf.face(outline, tint, mat);
  };
  plate(.414, .032, zinc, MAT.METAL);
  plate(.41, .038, C.white, MAT.PLAIN);
  plate(.387, .043, C.red, MAT.PLAIN);
  signs.push({ kind: 'stop', text: 'STOP', ink: '#fffcf4', painted: true,
    corners: [point(-.33, -.137, .049), point(.33, -.137, .049), point(.33, .137, .049), point(-.33, .137, .049)] });
  for (const h of [-.29, .29]) {
    buf.face([point(-.012, h, .046), point(0, h - .012, .046), point(.012, h, .046), point(0, h + .012, .046)], zinc, MAT.METAL);
  }
  if (item.blades) buildStreetNames(buf, signs, item, y + 2.68);
}

const mailboxPaint = ['#333737', '#424846', '#253231', '#d8d6cd', '#445867', '#4f5b47'].map(lin);
function buildMailbox(buf, { x, z, heading }, y) {
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const p = (u, h, d) => [x + fz * u + fx * d, y + h, z - fx * u + fz * d];
  // A stable finish and mounting style per verge, including after a tile reload.
  const seed = Math.abs(Math.round(x * 73 + z * 131));
  const paint = mailboxPaint[seed % mailboxPaint.length];
  const timber = seed % 5 !== 0;
  const r = .11 + (seed % 3) * .009;
  const base = 1.01 + (seed % 4) * .023;
  const top = base + .155;
  box(buf, x - fx * .12, y - .12, z - fz * .12, .096, base + .12, .096, heading,
    timber ? C.wood : zinc, timber ? MAT.WOOD : MAT.METAL, { top: false });
  box(buf, x, y + base - .055, z, 2 * r - .04, .055, .47, heading, timber ? C.wood : C.black, timber ? MAT.WOOD : MAT.METAL);
  const profile = [[-r, base], [r, base]];
  for (let j = 0; j <= 6; j++) profile.push([r * Math.cos(j * Math.PI / 6), top + r * Math.sin(j * Math.PI / 6)]);
  const front = profile.map(([u, h]) => p(u, h, .27));
  const back = profile.map(([u, h]) => p(u, h, -.27));
  for (let i = 0; i < front.length; i++) {
    const n = (i + 1) % front.length;
    buf.face([back[i], back[n], front[n], front[i]], paint, MAT.METAL);
  }
  buf.face(back.reverse(), paint, MAT.METAL);
  buf.face(front, C.black, MAT.METAL);
  buf.face(profile.map(([u, h]) => p(u * .92, top + (h - top) * .93, .276)), paint, MAT.METAL);
  box(buf, x + fx * .28, y + top + r - .053, z + fz * .28, .051, .025, .034, heading, zinc, MAT.METAL);
  // Thin stamped flag, usually stowed.
  const up = seed % 7 === 0;
  const flag = (u, v) => p(r + .008, top - .06 + (up ? u : v), .12 + (up ? v : -u));
  buf.face([flag(0, -.014), flag(.25, -.014), flag(.25, .014), flag(0, .014)], C.red, MAT.PLAIN);
  buf.face([flag(.17, .014), flag(.25, .014), flag(.25, .07), flag(.17, .07)], C.red, MAT.PLAIN);
}

function buildUtilityPole(buf, ground, pole) {
  const { x, z, heading, prev } = pole;
  const y = ground(x, z);
  const wood = poleTimber(pole.tone ?? ((Math.abs(Math.round(x * 7 + z * 13)) % 10) / 10));
  const shaft = (i, height, radius) => {
    const angle = (i / 8) * 2 * Math.PI;
    return [x + radius * Math.cos(angle), y + height, z + radius * Math.sin(angle)];
  };
  for (let i = 0; i < 8; i++) {
    buf.face([shaft(i + 1, -0.15, 0.145), shaft(i, -0.15, 0.145), shaft(i, 10.3, 0.085),
      shaft(i + 1, 10.3, 0.085)], wood, MAT.WOOD, [[0.5, 0], [0.5, 0], [0.5, 10.45], [0.5, 10.45]]);
  }
  disc(buf, x, y + 10.3, z, 0.085, 8, wood, MAT.WOOD);
  box(buf, x, y + 9.15, z, 2.2, 0.14, 0.15, heading, wood, MAT.WOOD);

  const attachments = [[-0.94, 9.41], [0.94, 9.41], [0, 7.25]];
  const attachment = (p, [across, above]) => [
    p.x + Math.cos(p.heading) * across, ground(p.x, p.z) + above, p.z + Math.sin(p.heading) * across,
  ];
  for (const [across, above] of attachments.slice(0, 2)) {
    const [ax, ay, az] = attachment(pole, [across, above]);
    box(buf, ax, ay - .12, az, .068, .14, .068, heading, C.black, MAT.METAL);
    box(buf, ax, ay - .07, az, .13, .036, .13, heading, zinc, MAT.METAL);
    // Paired crossarm braces visible against the sky on Woodrow.
    const brace = (offset, height) => [x + Math.cos(heading) * offset + Math.sin(heading) * .082,
      y + height, z + Math.sin(heading) * offset - Math.cos(heading) * .082];
    buf.face([brace(0, 8.54), brace(across * .75, 9.15), brace(across * .75, 9.22), brace(0, 8.61)], C.metal, MAT.METAL);
  }
  if (pole.detail === 'service loops') {
    const point = (center, radius, i) => {
      const angle = i * Math.PI / 8;
      const across = center + Math.cos(angle) * radius;
      return [x + Math.cos(heading) * across, y + 7.25 - 0.31 + Math.sin(angle) * radius, z + Math.sin(heading) * across];
    };
    for (const center of [-1.24, 1.24]) {
      for (let i = 0; i < 16; i++) {
        buf.face([point(center, 0.34, i), point(center, 0.34, i + 1), point(center, 0.30, i + 1),
          point(center, 0.30, i)], C.wire, MAT.PLAIN);
      }
    }
    box(buf, x, y + 7.19, z, 2.5, 0.04, 0.05, heading, C.wire, MAT.PLAIN);
  }
  if (pole.transformer) {
    // Opt-in pole-top transformer can below the crossarm (photo-fitted poles; 1 or -1 picks the side).
    const fx = Math.sin(heading) * pole.transformer, fz = -Math.cos(heading) * pole.transformer;
    const cx = x + fx * .4, cz = z + fz * .4;
    const rim = (i, h) => [cx + .26 * Math.cos(i * Math.PI / 5), y + h, cz + .26 * Math.sin(i * Math.PI / 5)];
    for (let i = 0; i < 10; i++) buf.face([rim(i + 1, 7.55), rim(i, 7.55), rim(i, 8.45), rim(i + 1, 8.45)], zinc, MAT.METAL);
    disc(buf, cx, y + 8.45, cz, .26, 10, zinc, MAT.METAL);
    buf.face(Array.from({ length: 10 }, (_, i) => rim(i, 7.55)), zinc, MAT.METAL);
    box(buf, x + fx * .12, y + 7.95, z + fz * .12, .1, .3, .24, heading, C.black, MAT.METAL);
  }
  if (!prev) return;
  const span = Math.hypot(x - prev.x, z - prev.z);
  if (span > 70) return;
  const sag = span * 0.018;
  const segments = Math.ceil(span / 5);
  for (const spec of attachments) {
    const a = attachment(prev, spec);
    const b = attachment(pole, spec);
    const diameter = spec[0] === 0 ? 0.032 : 0.022;
    const point = t => [
      a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t,
    ];
    for (let i = 0; i < segments; i++) {
      const p = point(i / segments);
      const q = point((i + 1) / segments);
      buf.face([p, q, [q[0], q[1] - diameter, q[2]], [p[0], p[1] - diameter, p[2]]], C.wire, MAT.PLAIN);
    }
  }
}

function buildFireHydrant(buf, ground, { x, z, heading, detail }) {
  const y = ground(x, z);
  const red = lin('#a72f28');
  const profile = [[0.17, 0.01], [0.17, 0.09], [0.112, 0.13], [0.112, 0.48], [0.152, 0.5],
    [0.152, 0.55], [0.121, 0.57], [0.086, 0.65], [0.045, 0.66]];
  const ring = ([radius, height], i) => {
    const angle = i * Math.PI / 5;
    return [x + radius * Math.cos(angle), y + height, z + radius * Math.sin(angle)];
  };
  for (let row = 1; row < profile.length; row++) {
    for (let i = 0; i < 10; i++) {
      buf.face([ring(profile[row - 1], i + 1), ring(profile[row - 1], i),
        ring(profile[row], i), ring(profile[row], i + 1)], red, MAT.METAL);
    }
  }
  disc(buf, x, y + 0.66, z, 0.045, 10, red, MAT.METAL);
  if (detail === 'flanged') {
    const dark = lin('#712420');
    const point = (d, radius, i) => {
      const u = radius * Math.cos(i * Math.PI / 5);
      return [x + u * Math.cos(heading) + d * Math.sin(heading), y + .31 + radius * Math.sin(i * Math.PI / 5),
        z + u * Math.sin(heading) - d * Math.cos(heading)];
    };
    for (const [a, b, r, tint] of [[.04, .15, .082, red], [.15, .166, .088, dark], [.166, .203, .084, red]]) {
      const cap = [];
      for (let i = 0; i < 10; i++) {
        cap.push(point(b, r, i));
        buf.face([point(a, r, i), point(b, r, i), point(b, r, i + 1), point(a, r, i + 1)], tint, MAT.METAL);
      }
      buf.face(cap.reverse(), tint, MAT.METAL);
    }
    box(buf, x, y + .65, z, .057, .055, .057, heading, dark, MAT.METAL);
    box(buf, x + .214 * Math.sin(heading), y + .281, z - .214 * Math.cos(heading), .055, .058, .042, heading, red, MAT.METAL);
  }
  for (const side of [-1, 1]) {
    const cx = x + side * 0.13 * Math.cos(heading);
    const cz = z + side * 0.13 * Math.sin(heading);
    box(buf, cx, y + 0.29, cz, 0.09, 0.124, 0.13, heading, red, MAT.METAL);
  }
}

function buildSchoolCrossingSign(buf, ground, { x, z, heading }) {
  const y = ground(x, z);
  const face = (u, v, offset) => [
    x + u * Math.cos(heading) + offset * Math.sin(heading),
    y + v,
    z + u * Math.sin(heading) - offset * Math.cos(heading),
  ];
  const badge = [[-0.29, 1.53], [0.29, 1.53], [0.29, 1.83], [0, 2.06], [-0.29, 1.83]];
  const inset = badge.map(([u, v]) => [u * 0.91, 1.76 + (v - 1.76) * 0.9]);
  box(buf, x, y - 0.1, z, 0.055, 2.07, 0.045, heading, C.post, MAT.METAL);
  buf.face(badge.map(([u, v]) => face(u, v, -0.025)).reverse(), C.metal, MAT.METAL);
  buf.face(badge.map(([u, v]) => face(u, v, 0.027)), C.black, MAT.PLAIN);
  buf.face(inset.map(([u, v]) => face(u, v, 0.03)), lin('#e4d567'), MAT.PLAIN);
  const person = [[-0.092, -0.120], [-0.050, -0.028], [-0.072, 0.013], [-0.051, 0.068],
    [0.036, 0.068], [0.093, -0.015], [0.067, -0.036], [0.027, 0.008], [0.012, -0.046],
    [0.076, -0.108], [0.053, -0.132], [-0.024, -0.068], [-0.056, -0.132]];
  for (const [u, v, scale] of [[-0.081, 1.735, 1], [0.101, 1.709, 0.8]]) {
    const silhouette = person.map(([dx, dy]) => [u + dx * scale, v + dy * scale]);
    const triangles = THREE.ShapeUtils.triangulateShape(silhouette.map(p => new THREE.Vector2(...p)), []);
    for (const tri of triangles) {
      buf.face(tri.map(i => face(...silhouette[i], 0.033)), C.black, MAT.PLAIN);
    }
    const head = Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 4;
      return face(u + 0.031 * scale * Math.cos(angle), v + scale * (0.111 + 0.032 * Math.sin(angle)), 0.033);
    });
    buf.face(head, C.black, MAT.PLAIN);
  }
}

function buildStormInlet(buf, heightAt, { x, z, width, depth }) {
  const pavement = heightAt(x, z) + .055;
  const heading = Math.PI / 2;
  // The slab and its round iron lid sit behind the opening in the street-facing curb.
  box(buf, x - depth / 2, pavement + .075, z, width, .085, depth, heading, C.kerb, MAT.CONCRETE);
  for (const side of [-1, 1]) {
    box(buf, x - .13, pavement - .015, z + side * (width / 2 - .16), .32, .1, .26, heading, C.kerb, MAT.CONCRETE);
  }
  box(buf, x - .085, pavement, z, width - .62, .075, .045, heading, C.black, MAT.PLAIN);
  const lid = x - depth * .57;
  disc(buf, lid, pavement + .163, z, .32, 18, C.post, MAT.METAL);
  for (const offset of [-.16, -.08, 0, .08, .16]) {
    const length = 2 * Math.sqrt(.25 ** 2 - offset ** 2);
    box(buf, lid + offset, pavement + .165, z, .011, .003, length, 0, C.black, MAT.PLAIN);
  }
}

function buildSidewalk(buf, world, item) {
  const halfWidth = item.width / 2;
  const halfLength = item.length / 2;
  const [a, b, c, d] = item.corners.map(([x, z]) => [x, world.heightAt(x, z) + 0.05, z]);
  const groundedMidpoint = (p, q) => {
    const x = (p[0] + q[0]) / 2;
    const z = (p[2] + q[2]) / 2;
    return [x, world.heightAt(x, z) + 0.05, z];
  };
  const pairs = [[a, b], [b, c], [c, d], [d, a], [a, c]];
  const mids = pairs.map(([p, q]) => groundedMidpoint(p, q));
  const rough = pairs.some(([p, q], i) => Math.abs((p[1] + q[1]) / 2 - mids[i][1]) > 0.035);
  // Walk slabs are drawn -1..1 across and one joint spacing long, at a place of their own so no two look alike.
  const seed = 1.5 * (Math.imul(Math.round(item.x * 10), 31) + Math.round(item.z * 10) & 1023);
  const u = v => 2 * v / item.width - 1, along = v => seed + 1.5 * v / item.length;
  const face = (points, u0, v0, u1, v1) => buf.face(points, C.walk, MAT.WALK_SLAB,
    [[u(u0), along(v0)], [u(u1), along(v0)], [u(u1), along(v1)], [u(u0), along(v1)]]);
  if (!rough) {
    face([a, b, c, d], 0, 0, item.width, item.length);
    return;
  }
  // Ground just the slabs that cross a sharp fold without adding a draw call.
  const [ab, bc, cd, da, center] = mids;
  const pieces = [[a, ab, center, da], [ab, b, bc, center], [center, bc, c, cd], [da, center, cd, d]];
  if (typeof world.surfaceAt === 'function'
    && !pieces.every(piece => sidewalkFits(world, piece.map(([x, , z]) => [x, z])))) {
    face([a, b, c, d], 0, 0, item.width, item.length);
    return;
  }
  face(pieces[0], 0, 0, halfWidth, halfLength);
  face(pieces[1], halfWidth, 0, item.width, halfLength);
  face(pieces[2], halfWidth, halfLength, item.width, item.length);
  face(pieces[3], 0, halfLength, halfWidth, item.length);
}

function buildGardenBed(buf, ground, { poly, cover, edge, edgeHeight, edgeWidth }) {
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  const xs = contour.map(p => p.x);
  const zs = contour.map(p => p.y);
  const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  const subdivisions = extent > 7 ? 3 : extent > 3 ? 2 : 1;
  const stone = cover === 'stone';
  const colour = stone ? C.gardenStone : C.mulch;
  const material = stone ? MAT.GRAVEL : MAT.PAVED;
  const measuredRim = edge === 'stone' && Number.isFinite(edgeHeight);
  const rimY = measuredRim
    ? poly.reduce((sum, [x, z]) => sum + ground(x, z), 0) / poly.length + THREE.MathUtils.clamp(edgeHeight, 0.11, 0.55)
    : null;
  const top = ([x, z]) => [x, Math.max(ground(x, z) + 0.039, rimY == null ? -Infinity : rimY - 0.075), z];
  const midpoint = ([x, z], [u, v]) => [(x + u) / 2, (z + v) / 2];
  const triangle = (a, b, c, depth) => {
    if (!depth) {
      const points = [a, c, b];
      buf.face(points.map(top), colour, material, points);
      return;
    }
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
    triangle(a, ab, ca, depth - 1);
    triangle(ab, b, bc, depth - 1);
    triangle(ca, bc, c, depth - 1);
    triangle(ab, bc, ca, depth - 1);
  };
  for (const [a, b, c] of faces) triangle(contour[a].toArray(), contour[b].toArray(), contour[c].toArray(), subdivisions);
  if (edge === 'stone') {
    const border = lin('#9c937f');
    const width = Number.isFinite(edgeWidth) ? THREE.MathUtils.clamp(edgeWidth, 0.12, 0.4) : 0.16;
    for (let i = 0; i < poly.length; i++) {
      const [x0, z0] = poly[i];
      const [x1, z1] = poly[(i + 1) % poly.length];
      const x = (x0 + x1) / 2;
      const z = (z0 + z1) / 2;
      const length = Math.hypot(x1 - x0, z1 - z0);
      if (length < 0.06) continue;
      const heading = Math.atan2(x1 - x0, z0 - z1);
      const tint = border.map(channel => channel * (i % 2 === 0 ? 0.94 : 1.06));
      const base = ground(x, z) - 0.025;
      const height = rimY == null ? 0.13 : Math.max(0.11, rimY - base);
      if (measuredRim && height >= 0.27) {
        const course = height * 0.55;
        box(buf, x, base, z, width, course, length + 0.05, heading, tint, MAT.STONE);
        box(buf, x, base + course, z, width * 0.90, height - course, length + 0.035, heading,
          tint.map(channel => channel * 1.07), MAT.STONE);
      } else {
        box(buf, x, base, z, width, height, length + 0.05, heading, tint, MAT.STONE);
      }
    }
  }
}

function buildGlobeLight(buf, light, ground) {
  const { x, z, heading } = light;
  const y = streetLampHead(light, ground).base;
  box(buf, x, y - 0.10, z, 0.31, 0.36, 0.31, heading, C.lampIron, MAT.METAL);
  box(buf, x, y + 0.22, z, 0.21, 0.62, 0.21, heading, C.lampIron, MAT.METAL);
  box(buf, x, y + 0.80, z, 0.11, 2.46, 0.11, heading, C.lampIron, MAT.METAL);
  // Two-sided street festival banners on Webster, with a sewn hem and
  // compass-star motif. The fabric bows out between its two support arms.
  if (light.banner) {
    for (const v of [2.03, 3.06]) box(buf,x-.30,y+v,z,.64,.028,.028,0,C.lampIron,MAT.METAL);
    const cloth = lin('#324665'), gold = lin('#eac283'), edge = lin('#b75d4a');
    const at = (u,v,d) => [x-.35+u, y+2.54+v, z+.047*Math.cos(v*3.05)+d];
    for (const side of [-1,1]) {
      const band = (a,b,m,n,t,c) => buf.face([at(side*a,m,side*t),at(side*b,m,side*t),
        at(side*b,n,side*t),at(side*a,n,side*t)],c,MAT.PLAIN);
      for (let j=0;j<8;j++) {
        const v=j*.125-.5;
        band(-.223,.223,v,v+.125,0,j===0||j===7?edge:cloth);
      }
      for (const v of [-.35,.32]) band(-.2,.2,v,v+.022,.004,gold);
      for(let j=0;j<8;j++){
        const pt=i=>at(side*(i%2?.066:.168)*Math.cos(i*Math.PI/4),
          (i%2?.09:.242)*Math.sin(i*Math.PI/4),side*.014);
        buf.face([at(0,0,side*.014),pt(j),pt(j+1)],gold,MAT.PLAIN);
      }
    }
  }
  const sections = [[3.18, 0.10], [3.32, 0.16], [3.54, 0.15], [3.68, 0.07], [3.73, 0.02]];
  const row = ([height, r]) => Array.from({ length: 8 }, (_, i) => [
    x + r * Math.cos(i * Math.PI / 4), y + height, z + r * Math.sin(i * Math.PI / 4),
  ]);
  const rings = sections.map(row);
  for (let r = 1; r < rings.length; r++) {
    const a = rings[r - 1], b = rings[r];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      buf.face([a[i], a[j], b[j], b[i]], r === 1 ? C.lampIron : C.frosted, r === 1 ? MAT.PLAIN : MAT.GLOBE_LAMP);
    }
  }
}

/** Build one tile's street furniture into `buf`; returns sign boards for the sign atlas. */
export function buildStreetItems(buf, world, items) {
  const h = (x, z) => world.heightAt(x, z);
  const signs = [];
  for (const it of items) {
    if (it.type === 'park-drive-goal') {
      drivewayGoal(buf, world, it, box, MAT, lin);
    } else if (it.type === 'surveyed-pavement') {
      buildSurveyedPavement(buf, world, it);
    } else if (it.type === 'library-read-sculpture') {
      buildLibraryLandmark(buf, it, h);
    } else if (it.type === 'simpson-playground') {
      buildSimpsonPlayground(buf, world, it, box);
    } else if (it.type === 'simpson-entrance') {
      buildSimpsonEntrance(buf, world, box, signs);
    } else if (it.type === 'rural-speed-limit') {
      const [fx, fz] = it.face;
      const heading = Math.atan2(fx, -fz);
      const y = h(it.x, it.z);
      box(buf, it.x, y - 0.06, it.z, 0.052, 2.32, 0.045, heading, C.metal, MAT.METAL);
      box(buf, it.x, y + 1.59, it.z, 0.61, 0.76, 0.035, heading, C.metal, MAT.METAL);
      const P = (along, height) => [it.x + fz * along + fx * 0.025, y + height, it.z - fx * along + fz * 0.025];
      signs.push({ lines: ['SPEED', 'LIMIT', String(it.mph)],
        corners: [P(-0.295, 1.60), P(0.295, 1.60), P(0.295, 2.34), P(-0.295, 2.34)] });
    } else if (it.type === 'route-guide') {
      const [fx, fz] = it.face;
      const heading = Math.atan2(fx, -fz);
      const length = 3.8, base = h(it.x, it.z);
      for (const off of [-1.27, 1.27]) {
        box(buf, it.x - fz * off, base - .1, it.z + fx * off, .12, 3.45, .12, heading, C.metal, MAT.METAL);
      }
      box(buf, it.x, base + 2.38, it.z, length, 1.38, .07, heading, C.metal, MAT.METAL);
      const P = (along, y) => [it.x + fz * along + fx * .046, base + y, it.z - fx * along + fz * .046];
      signs.push({ kind: 'route-guide', lines: it.lines, corners: [P(-length / 2, 2.39), P(length / 2, 2.39),
        P(length / 2, 3.74), P(-length / 2, 3.74)] });
    } else if (it.type === 'outer-east-landmark') {
      buildOuterEastLandmark(buf, world, it);
    } else if (it.type === 'highview-milwaukee-fixture') {
      buildHighviewMilwaukeeFixture(buf, world, it, signs);
    } else if (it.type === 'walnut-porch-star') {
      buildWalnutPorchStar(buf, it, MAT);
    } else if (it.type === 'walnut-fixture' || it.type === 'drainage-marker') {
      buildWalnutFixture(buf, h, it, signs, box, MAT, lin);
    } else if (it.type === 'corporate-drive-fixture') {
      buildCorporateDriveFixture(buf, world, it);
    } else if (it.type === 'fairview-yard-fixture') {
      buildFairviewYardFixture(buf, world, it);
    } else if (it.type === 'supercenter-lot') {
      buildSupercenterLot(buf, world, MAT, signs);
    } else if (it.type === 'grand-drive-frontage') {
      buildGrandDriveFrontage(buf, world, it, signs);
    } else if (it.type === 'butternut-detail' || it.type === 'brunswick-detail') {
      buildButternutDetail(buf, world, it);
    } else if (it.type === 'cultural-corner-frontage') {
      buildCulturalCornerFrontage(buf, world, it);
    } else if (it.type === 'kingdom-corner') {
      buildKingdomCornerDetail(buf, world, it);
    } else if (it.type === 'wise-street-fixture') {
      buildWiseStreetFixture(buf, world, it, signs);
    } else if (it.type === 'shawnee-court') {
      buildShawneeCourt(buf,world,it,MAT);
    } else if (it.type === 'north-approach') {
      buildNorthApproachDetail(buf,world,it,MAT);
    } else if (it.type === 'mohawk-courts') {
      buildMohawkCourts(buf,world,it,MAT);
    } else if (it.type === 'club-marker') {
      buildClubMarker(buf,it,h,MAT,lin,box);
    } else if (it.type === 'dale-detail' || (it.type === 'mailbox' && it.brickPier)) {
      buildDaleDetail(buf, world, it);
    } else if (it.type === 'dale-service') {
      daleService(buf, it, h, MAT, lin, box);
    } else if (it.type === 'blackwater-frontage') {
      buildBlackwaterFrontage(buf, world, it);
    } else if (it.type.startsWith('roadside-')) {
      buildOuterRoadsideItem(buf, world, it, signs);
    } else if (it.type === 'rail-district') {
      it.render(buf, it.a, it.b);
    } else if (it.type === 'sidewalk') {
      buildSidewalk(buf, world, it);
    } else if (it.type === 'crosswalk-ramp') {
      const [x0, z0] = it.edge, [x1, z1] = it.sidewalk;
      const length = Math.abs(x1 - x0);
      const point = (distance, across) => [
        x0 + (x1 - x0) * distance / length, z0 + (z1 - z0) * distance / length + across,
      ];
      const row = (at, left, right) => [point(at, left), point(at, right)];
      const ramp = [row(0, -it.half, it.half), row(1.15, -0.96, 0.96), row(length, -0.72, 0.72)];
      const face = color => quad => buf.face(quad, color, MAT.CONCRETE, quad.map(([x, , z]) => [x, z]));
      pavementFaces(ramp, h, 0.085, face(C.sidewalk));
      const pad = [row(0.23, -0.76, 0.76), row(0.83, -0.76, 0.76)];
      pavementFaces(pad, h, 0.094, face(C.tactilePaving));
      const stud = face(C.tactileStud);
      const radius = 0.023;
      for (let along = 0.34; along < 0.8; along += 0.13) {
        for (let across = -0.65; across <= 0.66; across += 0.13) {
          pavementFaces([row(along - radius, across - radius, across + radius),
            row(along + radius, across - radius, across + radius)], h, 0.102, stud);
        }
      }
    } else if (it.type === 'parking-curb') {
      const ring = [it.a[0], it.b[0], it.b[1], it.a[1]];
      const foot = ring.map(([x, z]) => [x, h(x, z) - 0.012, z]);
      const top = foot.map(([x, y, z]) => [x, y + 0.14, z]);
      // Reverse this ring so the cap receives sunlight on its upward face.
      buf.face([top[3], top[2], top[1], top[0]], C.kerb, MAT.CONCRETE, ring.slice().reverse());
      for (const [a, b] of [[0, 1], [2, 3]]) {
        buf.face([foot[b], foot[a], top[a], top[b]], C.kerb, MAT.CONCRETE);
      }
    } else if (it.type === 'parking-paint') {
      if (it.road) continue; // painted by roads.js
      paintedLine(buf, h, it.a, it.b, 0.067, it.lift ?? 0.046, C.parkingPaint, MAT.PARKING_PAINT);
    } else if (it.type === 'pavement') {
      const lift = it.kind === 'sidewalk' ? 0.039 : 0.048;
      pavementFaces(it.sections, h, lift, (quad, start, end, u0, u1) => {
        if (it.kind === 'sidewalk') {
          const v0 = it.along + start * it.span, v1 = it.along + end * it.span;
          buf.face(quad, C.sidewalk, MAT.WALK_SLAB, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
        } else {
          buf.face(quad, C[it.kind], MAT.CONCRETE, quad.map(([x, , z]) => [x, z]));
        }
      });
    } else if (it.type === 'storm-inlet') {
      buildStormInlet(buf, h, it);
    } else if (it.type === 'kerb' || it.type === 'kerb-return') {
      const [ax, az] = it.a;
      const [bx, bz] = it.b;
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / l;
      const nz = (bx - ax) / l;
      const [normalA, normalB] = it.normals ?? [[nx, nz], [nx, nz]];
      const [taperA, taperB] = it.taper ?? [1, 1];
      for (const side of it.sides ?? [-1, 1]) {
        const o0 = it.half * side;
        const outer = taper => (it.half + (it.roll ? .15 + .3 * taper : .18)) * side;
        const p = (x, z, [n0, n1], offset) => [x + n0 * offset, z + n1 * offset];
        const [a0x, a0z] = p(ax, az, normalA, o0);
        const [b0x, b0z] = p(bx, bz, normalB, o0);
        const [a1x, a1z] = p(ax, az, normalA, outer(taperA));
        const [b1x, b1z] = p(bx, bz, normalB, outer(taperB));
        const ya = h(a0x, a0z) + 0.06;
        const yb = h(b0x, b0z) + 0.06;
        const lift = it.roll ? 0.1 : 0.15;
        if (it.gutter > 0) {
          const a2 = p(ax, az, normalA, (it.half - it.gutter) * side);
          const b2 = p(bx, bz, normalB, (it.half - it.gutter) * side);
          pavementFaces([[a2, [a0x, a0z]], [b2, [b0x, b0z]]], h, 0.085, quad => {
            buf.face(quad, C.kerb, MAT.CONCRETE, quad.map(([x, , z]) => [x, z]));
          });
        }
        if (it.roll) {
          const face = [[a0x, ya, a0z], [b0x, yb, b0z], [b1x, yb + lift * taperB, b1z], [a1x, ya + lift * taperA, a1z]];
          const uv = [[0, 0], [l, 0], [l, 0.4], [0, 0.4]];
          if (it.type === 'kerb-return' && side === 1) { face.reverse(); uv.reverse(); }
          buf.face(face, C.kerb, MAT.CONCRETE, uv);
        } else if (it.low) {
          // An old kerb, sunk unevenly, chipped and here and there gone under the grass (photos 4692, 6231).
          const n = Math.max(1, Math.round(l / 1.3)), at = (p, q, t) => p + (q - p) * t;
          for (let i = 0; i < n; i++) {
            const t = i / n, u = (i + .97) / n, wear = hash01(ax + (bx - ax) * t + side, az + (bz - az) * t), up = .02 + .068 * wear, tint = .7 + .25 * hash01(az * 3 + i, ax);
            if (wear < .13) continue;
            const x0 = at(a0x, b0x, t), z0 = at(a0z, b0z, t), x1 = at(a0x, b0x, u), z1 = at(a0z, b0z, u), y0 = at(ya, yb, t), y1 = at(ya, yb, u), stone = C.kerb.map((c) => c * tint);
            buf.face([[x0, y0 - .02, z0], [x1, y1 - .02, z1], [x1, y1 + up, z1], [x0, y0 + up, z0]], stone, MAT.CONCRETE, [[0, 0], [l / n, 0], [l / n, .2], [0, .2]]);
            buf.face([[x0, y0 + up, z0], [x1, y1 + up, z1], [at(a1x, b1x, u), y1 + up, at(a1z, b1z, u)], [at(a1x, b1x, t), y0 + up, at(a1z, b1z, t)]], stone, MAT.CONCRETE, [[0, 0], [l / n, 0], [l / n, .2], [0, .2]]);
          }
        } else {
          buf.face([[a0x, ya - 0.02, a0z], [b0x, yb - 0.02, b0z], [b0x, yb + lift, b0z], [a0x, ya + lift, a0z]], C.kerb, MAT.CONCRETE, [[0, 0], [l, 0], [l, 0.2], [0, 0.2]]);
          buf.face([[a0x, ya + lift, a0z], [b0x, yb + lift, b0z], [b1x, yb + lift, b1z], [a1x, ya + lift, a1z]], C.kerb, MAT.CONCRETE, [[0, 0], [l, 0], [l, 0.2], [0, 0.2]]);
        }
      }
    } else if (it.type === 'driveway' || it.type === 'entry-walk') {
      buildDrivewaySurface(buf, world, it);
    } else if (it.type === 'garden-bed') {
      buildGardenBed(buf, h, it);
    } else if (it.type === 'surveyed-yard') {
      buildSurveyedYardItem(buf, it.feature, h, MAT, lin, box);
    } else if (it.type === 'mailbox') {
      buildMailbox(buf, it, h(it.x, it.z));
    } else if (it.type === 'pole') {
      if (it.source === 'utility-lines') buildWoodPole(buf, h, it);
      else buildUtilityPole(buf, h, it);
      if (it.blades) {
        const y = h(it.x, it.z) + 2.34;
        box(buf, it.x, y - .063, it.z + .422, .064, .071, .896, 0, zinc, MAT.METAL);
        buildStreetNames(buf, signs, { ...it, z: it.z + .84 }, y);
      }
      if (it.detail === 'dale guy') daleService(buf, it, h, MAT, lin, box);
    } else if (it.type === 'light' && it.form === 'lot') {
      const y = h(it.x, it.z);
      const fx = Math.sin(it.heading);
      const fz = -Math.cos(it.heading);
      box(buf, it.x, y - 0.04, it.z, 0.56, 0.48, 0.56, it.heading, lin('#366177'), MAT.CONCRETE);
      box(buf, it.x, y + 0.43, it.z, 0.14, 8.42, 0.14, it.heading, C.black, MAT.METAL);
      box(buf, it.x, y + 8.66, it.z, 0.10, 0.14, 1.2, it.heading, C.black, MAT.METAL);
      for (const side of [-1, 1]) {
        box(buf, it.x + side * fx * 0.66, y + 8.63, it.z + side * fz * 0.66, 0.3, 0.14, 0.46, it.heading, C.black, MAT.METAL);
        box(buf, it.x + side * fx * 0.66, y + 8.62, it.z + side * fz * 0.66, 0.24, 0.012, 0.40, it.heading, C.lamp, MAT.STREET_LAMP);
      }
    } else if (it.type === 'light' && it.style === 'globe') {
      buildGlobeLight(buf, it, h);
    } else if (it.type === 'light') {
      const { x, y, z, fx, fz, base } = streetLampHead(it, h);
      // mount 'pole': a cobra head bracketed to a wooden utility pole, which draws the shaft.
      if (it.mount !== 'pole') box(buf, it.x, base - 0.2, it.z, 0.16, 8.2, 0.16, it.heading, C.metal, MAT.METAL);
      box(buf, it.x + fx, base + 7.85, it.z + fz, 0.1, 0.1, 2.0, it.heading, C.metal, MAT.METAL);
      box(buf, x, y, z, 0.35, 0.18, 0.7, it.heading, C.lamp, MAT.PLAIN);
      const lens = (u, v) => [x - fz * u + fx * v, y - 0.002, z + fx * u + fz * v];
      buf.face([lens(-0.16, -0.32), lens(-0.16, 0.32), lens(0.16, 0.32), lens(0.16, -0.32)], C.lamp, MAT.STREET_LAMP);
    } else if (it.type === 'hydrant') {
      buildFireHydrant(buf, h, it);
    } else if (it.type === 'school-crossing-sign') {
      buildSchoolCrossingSign(buf, h, it);
    } else if (it.type === 'street-name') {
      const y = h(it.x, it.z);
      box(buf, it.x, y - .16, it.z, .064, 2.6, .064, 0, zinc, MAT.METAL);
      buildStreetNames(buf, signs, it, y + 2.43);
    } else if (it.type === 'road-sign') {
      buildRoadSign(buf, signs, it, h, { box, lin, zinc, C, buildStreetNames });
    } else if (it.type === 'steel-pole') {
      buildSteelPole(buf, h, it, { box, lin });
    } else if (it.type === 'signal-span') {
      buildSignalSpan(buf, h, it, { box, lin, C });
    } else if (it.type === 'stop' || it.type === 'stop-fixture') {
      // 'stop-fixture': a photo-surveyed STOP that traffic and the street-name planner leave alone.
      buildStop(buf, signs, it, h(it.x, it.z));
    } else if (it.type === 'signal') {
      const heads = signalHeads(it, h);
      const { base: y } = heads[0];
      if (it.mount !== 'span') buildMast(buf, signs, it, heads[0]);
      for (const head of heads) {
        // Span-wire heads hang on a hanger from the messenger wire above them.
        if (it.mount === 'span') box(buf, head.x, y + 6.3, head.z, 0.05, Math.max(0.1, (it.wire ?? 7.6) - 6.3), 0.05, it.heading, C.black, MAT.METAL);
        buildSignalHead(buf,head,it.heading);
      }
    } else if (it.type === 'place') {
      const y = h(it.x, it.z);
      box(buf, it.x, y - 0.3, it.z, 2.6, 0.8, 0.45, it.heading, C.brick, MAT.BRICK);
      box(buf, it.x, y + 0.5, it.z, 2.4, 0.95, 0.25, it.heading, C.board, MAT.PLAIN);
      const fx = Math.sin(it.heading);
      const fz = -Math.cos(it.heading);
      const rx = Math.cos(it.heading);
      const rz = Math.sin(it.heading);
      for (const side of [1, -1]) {
        const o = 0.14 * side;
        // Left to right as seen from this face. The other face uses its own outward winding.
        const a = [it.x + rx * 1.15 * side + fx * o, it.z + rz * 1.15 * side + fz * o];
        const c = [it.x - rx * 1.15 * side + fx * o, it.z - rz * 1.15 * side + fz * o];
        signs.push({ text: it.name, kind: 'place', corners: [[a[0], y + 0.58, a[1]], [c[0], y + 0.58, c[1]], [c[0], y + 1.37, c[1]], [a[0], y + 1.37, a[1]]] });
      }
    } else if (it.type === 'helipad') {
      const y = h(it.x, it.z) + 0.09;
      disc(buf, it.x, y, it.z, 9, 24, C.pad, MAT.CONCRETE);
      const rx = Math.cos(it.heading);
      const rz = Math.sin(it.heading);
      const fx = Math.sin(it.heading);
      const fz = -Math.cos(it.heading);
      const quad = (a0, a1, b0, b1, col) => {
        const P = (a, b) => [it.x + rx * a + fx * b, y + 0.02, it.z + rz * a + fz * b];
        buf.face([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)].reverse(), col, MAT.PLAIN);
      };
      quad(-2.2, -1.5, -3, 3, C.white);
      quad(1.5, 2.2, -3, 3, C.white);
      quad(-1.5, 1.5, -0.35, 0.35, C.white);
      // A ring painted near the rim.
      for (let i = 0; i < 24; i++) {
        const a0 = (i / 24) * Math.PI * 2;
        const a1 = ((i + 0.7) / 24) * Math.PI * 2;
        const P = (a, r) => [it.x + Math.cos(a) * r, y + 0.02, it.z + Math.sin(a) * r];
        buf.face([P(a0, 7.6), P(a0, 8.1), P(a1, 8.1), P(a1, 7.6)], C.yellow, MAT.PLAIN);
      }
    }
  }
  return signs;
}
