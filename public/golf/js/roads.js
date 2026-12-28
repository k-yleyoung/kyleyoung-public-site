// Road surfaces and lane markings, draped on the terrain.
import * as THREE from 'three';
import { WET_PAVEMENT_GLSL } from './surface-material.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SCENIC_GLSL, SKY, sunDirection } from './terrain.js';
import { HEADLIGHT_GLSL } from './headlight-shader.js';
import { STREET_LIGHT_GLSL } from './street-lights.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { buildLanes, Traffic } from './traffic.js';
import { mergeGeometries } from './scenery.js';
import { NORTH_WASHINGTON, washingtonMarkings } from './washington-crossings.js';
import { arrowShapes, streetMarkings } from './street-markings.js';
import { lanePaint, surveyedStretches } from './street-lanes.js';
import { MAT_CLOCK, MAT_PBR_GLSL, matDefines, matEnvironmentGLSL } from './mat-pbr.js';
import { MAT_ROAD_GLSL } from './mat-road.js';
import { roadRed, roadTone } from './road-tones.js';
import { PAVING, paveVec } from './paving-colours.js';
import { roadDefaults } from './streetkit.js';
import { SURFACE, discard } from './config.js';
import { MAT_WET_GLSL, matWetUniforms } from './mat-wet.js';
import { MAT_LIGHTS_GLSL, matCollectLights, matLightUniforms } from './mat-lights.js';

/**
 * Marking styles: 0 five lanes with a centre turn lane, 1 one-way pair, 2 two lanes with a centre line, 3 unmarked,
 * 8 rural two-lane (double yellow and white edge lines), 9 dashed yellow centre line, 10 dashed yellow and white edges.
 * 11 is 0 with narrower lanes; on a street too narrow for five, 0 is one lane either way and the turn lane. 13 is a painted line across a ribbon: a parking stall's, a crossing's bar.
 * 14 and up are surveyed lane lines (street-lanes.js): 14 plus the pattern, and 8 more for yellow.
 * Surveyed markings come from road-survey.js and the area surveys.
 */
export function styleOf(road) {
  if (road.markings === 'none') return 3;
  if (road.markings === 'narrow-five') return 11;
  if (road.markings === 'centre-turn') return 0;
  if (road.markings === 'rural-two-lane') return 8;
  if (road.markings === 'yellow-dashed') return 9;
  if (road.markings === 'yellow-dashed-edges') return 10;
  if (road.kind === 'trunk') return 5;
  if (road.kind === 'trunk_link') return 6;
  if (road.markings === 'two-lane' || road.markings === 'double-yellow') return 2;
  if (road.kind === 'primary') return road.oneway ? 1 : 0;
  if (road.kind === 'secondary' || road.kind === 'tertiary') return 2;
  return 3;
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

/** Points of a line with one more at each station (m along it). */
function withStations(pts, stations) {
  if (!stations.length) return pts;
  const out = [pts[0]];
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], length = Math.hypot(bx - ax, bz - az);
    for (const s of stations) if (s > along + 0.01 && s < along + length - 0.01) out.push([ax + (bx - ax) * (s - along) / length, az + (bz - az) * (s - along) / length]);
    out.push(pts[i]);
    along += length;
  }
  return out;
}

const cumulativeLength = (pts) => pts.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - pts[i][0], z - pts[i][1]), 0);

/** The part of a line between two stations. */
function between(pts, from, to) {
  if (from <= 0 && to >= cumulativeLength(pts) - 1e-6) return pts;
  const at = (s) => { // the station as a point of the line
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], length = Math.hypot(bx - ax, bz - az);
      if (s <= along + length || i === pts.length - 1) return [ax + (bx - ax) * (s - along) / length, az + (bz - az) * (s - along) / length];
      along += length;
    }
    return pts[0];
  };
  let along = 0;
  const inner = pts.filter((p, i) => { if (i) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return along > from + 0.05 && along < to - 0.05; });
  return [at(from), ...inner, at(to)];
}

const ACROSS = [-1, -0.5, 0, 0.5, 1];
const DRAW_CELL = 512;

// The entire road network shares its shader, not its visibility. Keep continuous world
// coordinates, distances and paint across the culling cells; only the index batches change.
// Farther than this from the camera a chunk draws its second index list: the same vertices, without the cross-sections
// and columns that a straight line replaces to within FAR_BEND across and FAR_DIP up and down (a pixel is 15 to 25 cm there).
const FAR_ROADS = 160;
const FAR_BEND = 0.1;
const FAR_DIP = 0.07; // the height the road lies above the ground

/** Whether the vertices between a and b (every `step`) stay on the straight line from a to b. */
function straightRun(pos, a, b, step, bend = FAR_BEND, dip = FAR_DIP) {
  for (let v = a + step; v < b; v += step) {
    const f = (v - a) / (b - a);
    if (Math.abs(pos[v * 3 + 1] - pos[a * 3 + 1] - f * (pos[b * 3 + 1] - pos[a * 3 + 1])) > dip) return false;
    const dx = pos[b * 3] - pos[a * 3], dz = pos[b * 3 + 2] - pos[a * 3 + 2];
    if (Math.abs((pos[v * 3] - pos[a * 3]) * dz - (pos[v * 3 + 2] - pos[a * 3 + 2]) * dx) > bend * Math.hypot(dx, dz)) return false;
  }
  return true;
}

/**
 * The far index of a ribbon of cross-sections of `columns` vertices from vertex `base`: spans as long as every column
 * stays straight, broken where the ribbon passes into another chunk. `listAt(i)` is the index list of section i-1 to i.
 */
function farRibbon(pos, base, sections, columns, listAt) {
  for (let from = 0; from < sections - 1;) {
    const list = listAt(from + 1);
    let to = from + 1;
    while (to + 1 < sections && to - from < 64 && listAt(to + 1) === list) {
      let straight = true;
      for (let c = 0; straight && c < columns; c++) straight = straightRun(pos, base + from * columns + c, base + (to + 1) * columns + c, columns);
      if (!straight) break;
      to++;
    }
    const a = base + from * columns, b = base + to * columns, last = columns - 1;
    const flat = straightRun(pos, a, a + last, 1) && straightRun(pos, b, b + last, 1);
    for (let c = 0; c < last; c += flat ? last : 1) {
      const d = c + (flat ? last : 1);
      list.push(a + c, b + c, a + d, a + d, b + c, b + d);
    }
    from = to;
  }
}

const LINE_MARGIN = 0.23; // metres of pavement drawn on either side of a painted line, to hold its soft edge far away

/** Where (x, z) lies on a ribbon: metres along it and across it, or null when it is farther out than `half`. */
function onRibbon(pts, half, x, z) {
  let best = null, along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, l = Math.hypot(dx, dz) || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const off = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (off < (best?.off ?? half)) best = { off, along: along + t * l, across: (-(x - ax) * dz + (z - az) * dx) / l };
    along += l;
  }
  return best;
}

/** The first station (m along `pts`) at which the ribbon still lies wholly on another road, `margin` inside its edge. */
function hiddenUnder(pts, half, over, margin) {
  let hidden = 0, along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], length = Math.hypot(pts[i][0] - ax, pts[i][1] - az) || 1, dx = (pts[i][0] - ax) / length, dz = (pts[i][1] - az) / length;
    for (let s = 0; s < length; s += 0.25) {
      for (const side of [-half, half]) if (!onRibbon(over.pts, over.width / 2 - margin, ax + dx * s - dz * side, az + dz * s + dx * side)) return hidden;
      hidden = along + s;
    }
    along += length;
  }
  return 0; // the whole road: leave it as it is
}

/** The first station from which both lines, `reach` either side of the middle, stay farther than `limit` from another road's middle. */
function clearOf(pts, reach, over, limit) {
  let within = 0, along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], length = Math.hypot(pts[i][0] - ax, pts[i][1] - az) || 1, dx = (pts[i][0] - ax) / length, dz = (pts[i][1] - az) / length;
    for (let s = 0; s < length; s += 0.5) for (const side of [-reach, reach]) if (onRibbon(over.pts, limit, ax + dx * s - dz * side, az + dz * s + dx * side)) within = along + s + 0.5;
    along += length;
  }
  return within;
}

function buildRoadChunks(group, cells, material, attributes) {
  const remap = new Int32Array(attributes.position[0].length / 3).fill(-1);
  for (const { key, near, far } of cells.values()) {
    const vertices = [], indices = near.concat(far);
    for (let i = 0; i < indices.length; i++) {
      const source = indices[i];
      if (remap[source] === -1) {
        remap[source] = vertices.length;
        vertices.push(source);
      }
      indices[i] = remap[source];
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, [source, size, Type = Float32Array]] of Object.entries(attributes)) {
      const values = new Type(vertices.length * size), from = source instanceof Column ? source.values : source;
      for (let i = 0; i < vertices.length; i++) {
        for (let j = 0; j < size; j++) values[i * size + j] = from[vertices[i] * size + j];
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(values, size));
    }
    const IndexArray = vertices.length > 65536 ? Uint32Array : Uint16Array;
    geometry.setIndex(new THREE.BufferAttribute(IndexArray.from(indices), 1));
    geometry.setDrawRange(0, near.length);
    geometry.userData.near = near.length;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `roads ${key}`;
    group.add(mesh);
    for (const source of vertices) remap[source] = -1;
  }
  discard(remap);
  for (const [column] of Object.values(attributes)) if (column instanceof Column) discard(column.values); else column.length = 0;
}

/** Four numbers for every vertex. A plain list of this length is copied dozens of times while it grows. */
class Column {
  constructor(Type) { this.length = 0; this.values = new Type(1 << 19); }
  push(a, b, c, d) {
    const at = this.length;
    if (at === this.values.length) {
      const { values } = this;
      this.values = new values.constructor(2 * at);
      this.values.set(values);
      discard(values);
    }
    const { values } = this;
    values[at] = a; values[at + 1] = b; values[at + 2] = c; values[at + 3] = d;
    this.length = at + 4;
  }
}

const SURFACES = { asphalt: 0, concrete: 1, gravel: 2, brick: 5 };

/** Town streets carry manholes and inlet grates; county roads (OSM unclassified) do not (photo 226, Litton Road). */
export function hasSewers(road) {
  return road.sewers ?? road.kind !== 'unclassified';
}

export function surfaceOf(road) {
  if (road.vergeProfile === 'county-gravel') return 3;
  if (road.vergeProfile === 'worn-seal') return 4;
  if (road.seal === 'chip' && (road.surface ?? 'asphalt') === 'asphalt') return 4;
  return SURFACES[road.surface] ?? 0;
}

// How far (m) the edge of each surface code frays past its mapped width where no kerb holds it.
const FRAY = [0.17, 0.05, 0.3, 0.34, 0.24, 0.05];

// One byte for a junction's paving: surface code, four bits of its street's tone (0: unknown, the middle) and one for red stone.
function joinCode(road) {
  const surf = surfaceOf(road), tone = surf === 5 ? null : roadTone(road);
  return surf + 8 * (tone === null ? 0 : Math.max(1, Math.round(15 * tone))) + (surf !== 5 && roadRed(road) >= 0.5 ? 128 : 0);
}

/** Roads drawn as ribbons: the ground material covers service ways and lots, and surveyed drives have their own surfaces. */
export function drawnRoads(course) {
  return course.roads.filter((r) => r.kind !== 'service' && r.kind !== 'track' && r.kind !== 'footway' && r.kind !== 'path');
}

/** Split the road mesh and curb at a paving change while keeping the original traffic junctions. */
export function pavementSections(road) {
  if (!Array.isArray(road.surfaceChanges) || !road.surfaceChanges.length) return [road];
  const sections = [];
  let start = 0;
  let section = road;
  for (const { at, surface, kerb, gutter, kerbSides, markings } of road.surfaceChanges) {
    if (!Number.isInteger(at) || at <= start || at >= road.pts.length - 1 || !Object.hasOwn(SURFACES, surface)) continue;
    const [ax, az] = road.pts[at - 1];
    const [bx, bz] = road.pts[at + 1];
    const tangent = [bx - ax, bz - az];
    sections.push({ ...section, pts: road.pts.slice(start, at + 1), b: -1, endTangent: tangent });
    section = { ...section, a: -1, surface, kerb: kerb ?? section.kerb,
      gutter: gutter ?? section.gutter, kerbSides: kerbSides ?? section.kerbSides, markings: markings ?? section.markings, startTangent: tangent };
    start = at;
  }
  sections.push({ ...section, pts: road.pts.slice(start) });
  return sections;
}

function bridgeJoins(course, junctionRoads, signals) {
  const bridges = new Map((course.drivableBridges ?? []).map(bridge => [bridge.road, bridge]));
  const joins = new Map();
  for (const [junction, arms] of junctionRoads) {
    if (arms.length !== 2 || arms[0].width !== arms[1].width || signals.has(junction)) continue;
    const deck = arms.find(road => bridges.has(road.id));
    const bridge = bridges.get(deck?.id);
    const approach = arms.find(road => road !== deck);
    if (!bridge?.approach || !bridge.approaches?.includes(approach.id)) continue;
    const point = course.junctions[junction];
    if (![bridge.a, bridge.b].some(([x, z]) => Math.hypot(x - point[0], z - point[1]) <= .05)) continue;

    const outward = road => {
      const start = road.a === junction;
      const [x, z] = start ? road.pts[0] : road.pts.at(-1);
      const [nextX, nextZ] = start ? road.pts[1] : road.pts.at(-2);
      const length = Math.hypot(nextX - x, nextZ - z) || 1;
      return [(nextX - x) / length, (nextZ - z) / length];
    };
    const [ax, az] = outward(deck);
    const [bx, bz] = outward(approach);
    if (ax * bx + az * bz > -.98) continue;
    // The grade and cross-section meet here. A separate infill disc would overlap both surfaces.
    joins.set(junction, { point, dx: ax - bx, dz: az - bz, road: bridge.road });
  }
  return joins;
}

export function buildRoads(world, tex) {
  const { junctions, bounds } = world.course;
  const roadHeight = (x, z, id) => world.roadHeightAt?.(x, z, id) ?? world.heightAt(x, z);
  const roads = drawnRoads(world.course).flatMap(pavementSections);
  const washington = washingtonMarkings(world.course);
  const junctionWidth = new Map();
  const junctionRoads = new Map();
  for (const road of roads) for (const j of new Set([road.a, road.b])) {
    if (j < 0 || !junctions[j]) continue;
    if (!junctionRoads.has(j)) junctionRoads.set(j, []);
    junctionRoads.get(j).push(road);
  }
  // The widest road paves the junction; of ones within a metre and a half the street that runs on, not the one that ends there.
  for (const [j, arms] of junctionRoads) {
    const runs = (road) => arms.filter((arm) => arm.id === road.id || (arm.name && arm.name === road.name)).length;
    junctionWidth.set(j, arms.reduce((best, road) => (Math.abs(road.width - best.width) > 1.5 ? road.width > best.width : runs(road) > runs(best) || (runs(road) === runs(best) && road.width > best.width)) ? road : best));
  }
  const signals = new Set(world.course.signals ?? []);
  const deckJoins = bridgeJoins(world.course, junctionRoads, signals);
  // Washington Street's lines run past the side streets that end at it: there it is drawn whole, without an infill, and
  // the side street begins at its edge. At a signal, and at a bend, the junction is paved as anywhere else.
  // A highway's lanes run past its ramps in the same way.
  const through = new Map();
  for (const [j, arms] of junctionRoads) {
    const main = junctionWidth.get(j), own = arms.filter((road) => road.id === main.id || (main.name && road.name === main.name));
    if (!([0, 11].includes(styleOf(main)) || (styleOf(main) === 5 && arms.some((road) => styleOf(road) === 6))) || signals.has(j) || own.length !== 2 || own.some((road) => road.width !== main.width || surfaceOf(road) !== surfaceOf(main))) continue;
    const away = own.map(({ a, pts }) => {
      const [p, q] = a === j ? [pts[0], pts[1]] : [pts.at(-1), pts.at(-2)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    });
    if (away[0][0] * away[1][0] + away[0][1] * away[1][1] > -0.985) continue;
    const line = (road, back) => (back === (road.b === j) ? road.pts : road.pts.slice().reverse());
    through.set(j, { arms: own, width: main.width, pts: [...line(own[0], true), ...line(own[1], false).slice(1)] });
  }
  // The infill also overlaps unmarked street ends and bends. Preserve
  // paint through two-arm junctions and exclude continuous bridge decks.
  const paintClearance = (j, style, road) => {
    const width = junctionWidth.get(j)?.width ?? 0;
    if (width === 0 || deckJoins.has(j) || through.get(j)?.arms.includes(road)) return 0;
    return style === 3 || junctionRoads.get(j).length >= 3 || signals.has(j) ? width / 2 : 0;
  };
  const pos = [];
  const uv = new Column(Float32Array);
  const style = new Column(Float32Array);
  const joinSurface = new Column(Uint8Array);
  const cells = new Map();
  const cellAt = (x, z) => {
    const col = Math.floor((x - bounds.minX) / DRAW_CELL), row = Math.floor((z - bounds.minZ) / DRAW_CELL);
    const number = row * 4096 + col;
    let cell = cells.get(number);
    if (!cell) cells.set(number, cell = { key: `${col},${row}`, near: [], far: [] });
    return cell;
  };
  const lift = 0.07;
  const bays = [...(world.course.parkingBays ?? []), ...(world.course.sidePaving ?? [])];
  // Lines painted across a ribbon: parking stalls and a school crossing. They are drawn here because the ribbons are
  // pulled towards the camera (polygonOffset below), which hid any line that another mesh laid a centimetre over them.
  const lines = (world.course.surveyedStreetProps ?? []).filter(({ type, road }) => type === 'parking-paint' && road);
  const lined = new Map(); // line -> the ribbon under it, the topmost one
  const surveyed = [], arrows = [], shapes = [];
  for (const road of [...roads, ...bays]) {
    // Where a street begins under Washington Street's lines, its hidden first metres are left out.
    const under = [road.a, road.b].map((j) => (through.has(j) && !through.get(j).arms.includes(road) ? through.get(j) : null));
    const whole = cumulativeLength(road.pts);
    // A ramp is as wide as half the highway: it begins a little farther out, where it no longer covers the lane line in the middle.
    const ramp = styleOf(road) === 6, margin = ramp ? -0.25 : 0.4;
    const cut = [under[0] ? hiddenUnder(road.pts, road.width / 2, under[0], margin) : 0,
      whole - (under[1] ? hiddenUnder(road.pts.slice().reverse(), road.width / 2, under[1], margin) : 0)];
    // Its line on the highway's side begins where the two roads part; the outer one begins with the ramp.
    const gore = ramp ? under.map((over, end) => (over ? clearOf(end ? road.pts.slice().reverse() : road.pts, 1.82, over, 3.75) : 0)) : [0, 0];
    const bay = bays.includes(road), stretches = bay ? [] : surveyedStretches(road); // the lanes street-lanes.js paints
    const drawn = cut[0] < cut[1] - 1 ? cut : [0, whole];
    const pts = resample(between(withStations(road.pts, stretches.flat()), ...drawn), 3);
    const st = styleOf(road);
    const half = road.width / 2;
    const surf = surfaceOf(road);
    // aStyle.w: the concrete edge strip on brick streets; elsewhere 1 marks a county road without sewers.
    // Its fraction is the street's tone, dark new asphalt to bleached old (road-tones.js).
    const concreteEdge = surf === SURFACES.brick
      ? (Number.isFinite(road.concreteEdge) ? Math.max(-road.width, Math.min(road.width, road.concreteEdge)) : 0)
      : (hasSewers(road) ? 0 : 1) + 0.45 * (roadTone(road) ?? 0.5);
    // aStyle.z: the surface; its fraction is how red the asphalt's stone is.
    const stone = surf === 0 || surf === 4 ? surf + 0.4 * roadRed(road) : surf;
    // Bays stand inside their own kerb (kerb-parking.js); a road without one ends in a broken edge.
    const fray = !bay && roadDefaults(road).kerb === 'none' ? FRAY[surf] : 0;
    let open = [0, 0];
    const length = whole;
    const clearStart = paintClearance(road.a, st, road);
    const clearEnd = paintClearance(road.b, st, road);
    // How far (m) inside a surveyed stretch a station lies: there the shader leaves its own paint off.
    const inSurvey = (s) => (stretches.length ? Math.max(...stretches.map(([a, b]) => Math.min(a <= 0.02 ? 99 : s - a, b >= length - 0.02 ? 99 : b - s))) : 0);
    // Different streets used to repeat the same patch and drain at identical
    // distances from each junction. Shift wear by whole 4.5 m pours, keeping
    // the same joint spacing, paint phase and brick bonds.
    const rampClear = gore.map((at, end) => {
      if (!at) return null;
      const pts = end ? road.pts.slice().reverse() : road.pts, [px, pz] = between(pts, at, whole)[0], over = onRibbon(under[end].pts, Infinity, px, pz);
      const [qx, qz] = between(pts, at + 1, whole)[0], a = [px - (qz - pz), pz + (qx - px)]; // a metre to the right of the way out
      const right = Math.abs(onRibbon(under[end].pts, Infinity, ...a).across) > Math.abs(over.across) ? 1 : -1;
      return { at, outer: end ? -right : right, from: end ? whole - cut[1] : cut[0] };
    });
    const clearance = (end, t, s) => {
      const ramp = rampClear[end], from = ramp ? (t * ramp.outer > 0 ? ramp.from : ramp.at) : end ? clearEnd : clearStart;
      return from ? (end ? length - s : s) - from : 4;
    };
    const [ox, oz] = road.pts[0];
    const phase = st === 3 && surf <= 1
      ? 4.5 * ((Math.imul(Math.round(ox * 10), 31) ^ Math.round(oz * 10)) & 511) : 0;
    const startSurface = joinCode(junctionWidth.get(road.a) ?? road);
    const endSurface = joinCode(junctionWidth.get(road.b) ?? road);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const [minX, maxX, minZ, maxZ] = lines.length ? [Math.min(...xs) - half, Math.max(...xs) + half, Math.min(...zs) - half, Math.max(...zs) + half] : [0, 0, 0, 0];
    for (const line of lines) {
      if (line.x < minX || line.x > maxX || line.z < minZ || line.z > maxZ) continue;
      const at = onRibbon(pts, half, line.x, line.z);
      if (at) lined.set(line, { road, pts, half, stone, concreteEdge, phase, length, clearStart, clearEnd });
    }
    let along = drawn[0];
    const base = pos.length / 3, sections = [];
    // A turning bay or shoulder has its own half width at each of its points (side-paving.js).
    const own = road.halves && road.pts.map((p, i) => [cumulativeLength(road.pts.slice(0, i + 1)), road.halves[i]]);
    const halfAt = (s) => {
      if (!own) return half;
      const i = Math.max(1, own.findIndex(([at], k) => k && at >= s - .001)), [[a, u], [b, v]] = [own[i - 1], own[i]];
      return u + (v - u) * Math.max(0, Math.min(1, (s - a) / (b - a || 1)));
    };
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const tangent = i === 0 ? road.startTangent : i === pts.length - 1 ? road.endTangent : null;
      const join = deckJoins.get(i === 0 ? road.a : i === pts.length - 1 ? road.b : -1);
      let [dx, dz] = tangent ?? [b[0] - a[0], b[1] - a[1]];
      if (join) {
        const direction = dx * join.dx + dz * join.dz < 0 ? -1 : 1;
        dx = join.dx * direction;
        dz = join.dz * direction;
      }
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      if (i > 0) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const [centerX, centerZ] = join?.point ?? p;
      sections.push({ x: centerX, z: centerZ, nx, nz, along });
      const surveyedHere = Math.max(-0.2, Math.min(0.2, inSurvey(along) / 16)), reach = halfAt(along);
      // Beside other paving the edge is a worn joint, not a ragged one over soil.
      if (fray && i % 2 === 0) open = [-1, 1].map((side) => {
        const at = side * (half + 0.45);
        const beside = world.streetSurfaceAt?.(centerX + nx * at, centerZ + nz * at);
        return beside === SURFACE.ROAD || beside === SURFACE.PATH ? 80 : 255;
      });
      for (const t of ACROSS) {
        // Open edges run a little wide; the shader breaks them up inside that margin.
        // Where the paving changes along a street both parts end on one line, so neither runs wide there.
        const across = Math.abs(t) === 1 && !tangent ? (reach + fray) * t : reach * t;
        const x = centerX + nx * across;
        const z = centerZ + nz * across;
        pos.push(x, roadHeight(x, z, join?.road ?? road.id) + lift + (road.raised ?? 0), z);
        uv.push(across, along + phase, clearance(0, t, along), clearance(1, t, along));
        style.push(st + surveyedHere, half, stone, concreteEdge);
        joinSurface.push(startSurface, endSurface, open[0], open[1]);
      }
      if (i > 0) {
        const previous = pts[i - 1];
        const index = cellAt((p[0] + previous[0]) / 2, (p[1] + previous[1]) / 2).near;
        for (let c = 0; c < ACROSS.length - 1; c++) {
          const q = base + (i - 1) * ACROSS.length + c;
          index.push(q, q + ACROSS.length, q + 1, q + 1, q + ACROSS.length, q + ACROSS.length + 1);
        }
      }
    });
    farRibbon(pos, base, pts.length, ACROSS.length, i => cellAt((pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2).far);
    if (bay) continue;
    const paint = lanePaint(road, half, sections);
    arrows.push(...paint.arrows);
    shapes.push(...paint.shapes);
    for (const line of paint.lines) surveyed.push({ line, road, half, stone, concreteEdge, phase, length, clearStart, clearEnd });
  }
  // Surveyed lane lines, stop bars and median bars: strips of the street like the parking lines below, near and far.
  for (const { line, road, half, stone, concreteEdge, phase, length, clearStart, clearEnd } of surveyed) {
    const half255 = Math.min(255, Math.round(line.width * 255)), strip255 = Math.min(255, Math.round((line.width + 2 * line.reach + 2 * LINE_MARGIN) * 127.5));
    const base = pos.length / 3, count = line.at.length;
    for (const { x, z, across, along, ox, oz, side } of line.at) for (const t of [-1, 1]) {
      const o = t * strip255 / 255, px = x + ox * o, pz = z + oz * o, s = along + (line.bar ? o : 0);
      pos.push(px, roadHeight(px, pz, road.id) + lift + (line.bar ? 0.04 : 0.032), pz); // a bar's strip covers the margin of the line it meets
      uv.push(across + (line.bar ? 0 : side * o), s + phase, clearStart ? s - clearStart : 4, clearEnd ? length - s - clearEnd : 4);
      style.push(14 + line.kind, half, stone, concreteEdge);
      joinSurface.push(t > 0 ? 255 : 0, joinCode(road), half255, strip255);
    }
    const up = (pos[(base + 2) * 3 + 2] - pos[base * 3 + 2]) * (pos[(base + 1) * 3] - pos[base * 3]) - (pos[(base + 2) * 3] - pos[base * 3]) * (pos[(base + 1) * 3 + 2] - pos[base * 3 + 2]) > 0;
    for (let from = 0; from < count - 1;) {
      const list = cellAt(line.at[from].x, line.at[from].z);
      let to = from + 1;
      while (to + 1 < count && to - from < 24 && cellAt(line.at[to].x, line.at[to].z) === list
        && [0, 1].every((c) => straightRun(pos, base + 2 * from + c, base + 2 * (to + 1) + c, 2, 0.02, 0.012))) to++;
      const q = base + 2 * from, w = base + 2 * to;
      for (const index of [list.near, list.far]) up ? index.push(q, w, q + 1, q + 1, w, w + 1) : index.push(q, q + 1, w, q + 1, w + 1, w);
      from = to;
    }
  }
  for (const [{ a, b, width = 0.134 }, { road, pts, half, stone, concreteEdge, phase, length, clearStart, clearEnd }] of lined) {
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(1, Math.ceil(span / 1.25)), base = pos.length / 3;
    const half255 = Math.round(width * 255), strip255 = Math.round((width + 2 * LINE_MARGIN) * 127.5), strip = strip255 / 127.5; // bytes: half the line per 0.5 m, the strip per 2 m
    const nx = -(b[1] - a[1]) / span * strip / 2, nz = (b[0] - a[0]) / span * strip / 2, index = cellAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).near;
    for (let i = 0; i <= steps; i++) for (const side of [-1, 1]) {
      const x = a[0] + (b[0] - a[0]) * i / steps + side * nx, z = a[1] + (b[1] - a[1]) * i / steps + side * nz;
      const { across, along } = onRibbon(pts, Infinity, x, z);
      // The strip has the lane coordinates of the ribbon under it, so its pavement is the same to the last stone.
      pos.push(x, roadHeight(x, z, road.id) + lift + 0.032, z);
      uv.push(across, along + phase, clearStart ? along - clearStart : 4, clearEnd ? length - along - clearEnd : 4);
      style.push(13, half, stone, concreteEdge);
      joinSurface.push(side > 0 ? 255 : 0, joinCode(road), half255, strip255);
      if (i > 0 && side > 0) { const q = base + 2 * i; index.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  }
  // Discs at junctions close the wedges where road strips meet at an angle.
  for (const [j, road] of junctionWidth) {
    const { id, width } = road;
    if (deckJoins.has(j) || through.has(j) || (junctionRoads.get(j)?.length === 2
      && junctionRoads.get(j).every(road => road.markings === 'rural-two-lane'))) continue;
    const [cx, cz] = junctions[j];
    const { near: index, far } = cellAt(cx, cz);
    const surf = surfaceOf(road);
    const join = joinCode(road);
    const base = pos.length / 3;
    const segs = 14;
    pos.push(cx, roadHeight(cx, cz, id) + lift, cz);
    uv.push(0, 0, 0, 0);
    style.push(4, width / 2, surf, 0);
    joinSurface.push(join, join, 0, 0);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = cx + (Math.cos(a) * width) / 2;
      const z = cz + (Math.sin(a) * width) / 2;
      pos.push(x, roadHeight(x, z, id) + lift, z);
      uv.push(0, 0, 0, 0);
      style.push(4, width / 2, surf, 0);
      joinSurface.push(join, join, 0, 0);
      if (s > 0) index.push(base, base + s + 1, base + s);
      if (s > 0 && s % 2 === 0) far.push(base, base + s + 1, base + s - 1);
    }
  }
  if (washington.length) {
    const paint = (west, east, z, width) => {
      const segments = Math.ceil((east - west) / 1.25);
      const { near: index, far } = cellAt((west + east) / 2, z);
      const base = pos.length / 3;
      for (let i = 0; i <= segments; i++) {
        const x = west + (east - west) * i / segments;
        for (const dz of [-width / 2, width / 2]) {
          pos.push(x, roadHeight(x, z + dz, NORTH_WASHINGTON) + lift + 0.032, z + dz);
          uv.push(dz, 0, 4, 4);
          style.push(7, width / 2, 0, 0);
          joinSurface.push(0, 0, 0, 0);
        }
        if (i > 0) {
          const q = base + (i - 1) * 2;
          index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
      // The same winding as the near stripes: its two columns run the other way.
      const start = far.length;
      farRibbon(pos, base, segments + 1, 2, () => far);
      for (let i = start; i < far.length; i += 3) [far[i + 1], far[i + 2]] = [far[i + 2], far[i + 1]];
    };
    for (const { west, east, crossings } of washington) for (const { stripes } of crossings) for (const z of stripes) paint(west, east, z, 0.16);
  }
  for (const { poly, yellow } of [...streetMarkings(world.course, [...roads, ...bays]), ...arrows.flatMap((arrow) => arrowShapes(arrow)).map((poly) => ({ poly })), ...shapes]) {
    const { near, far } = cellAt(...poly[0]), base = pos.length / 3;
    const worn = 45 * Math.floor((poly[0][0] + poly[0][1]) / 14); // each corner was last painted in its own year
    for (const [x, z] of poly) {
      pos.push(x, roadHeight(x, z) + lift + 0.032, z);
      uv.push(0, worn, 4, 4);
      style.push(12, 0.08, 0, yellow ? 1 : 0);
      joinSurface.push(0, 0, 0, 0);
    }
    for (let i = 2; i < poly.length; i++) for (const index of [near, far]) index.push(base, base + i, base + i - 1);
  }
  const scenic = tex.scenic?.bounds;
  const material = new THREE.ShaderMaterial({
    defines: {
      ...(tex.scenic?.photo ? { SCENIC_PHOTO: 1 } : {}),
      ...(tex.canopyShadows ? { CANOPY_SHADOWS: 1 } : {}),
      ...(washington.length ? { WASHINGTON_CROSSINGS: 1 } : {}),
      ...matDefines(),
    },
    uniforms: {
      ...tex.canopyShadows?.uniforms,
      tScenic: { value: tex.scenic?.photo ?? null },
      uScenic: { value: scenic ? new THREE.Vector4(scenic.minX, scenic.minZ, scenic.maxX - scenic.minX, scenic.maxZ - scenic.minZ) : null },
      tGrain: { value: tex.pavementGrain }, tShade: { value: tex.shade }, uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity }, uSunDir: { value: sunDirection() },
      uWorld: { value: new THREE.Vector4(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
      uSunColor: { value: new THREE.Color(0.82, 0.77, 0.67) }, uAmbient: { value: new THREE.Color(0.40, 0.46, 0.54) },
      uSnow:{value:0}, uWetness: { value: 0 }, uCloud: { value: 0 }, uNight: { value: 0 },
      uZenith: { value: SKY.zenith.clone() }, uHorizon: { value: SKY.horizon.clone() },
      ...tex.weatherUniforms,
      ...matWetUniforms(tex.weatherUniforms),
      ...matLightUniforms(),
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRoad;
      attribute vec4 aStyle;
      attribute vec4 aJoinSurface;
      varying vec4 vRoad;
      varying vec4 vStyle;
      varying vec3 vWorld;
      varying vec4 vJoinSurface;
      void main() { vRoad = aRoad; vStyle = aStyle; vJoinSurface = aJoinSurface; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tShade, tGrain;
      uniform vec4 uWorld;
      uniform vec3 uFogColor, uSunDir, uSunColor, uAmbient;
      uniform float uFogDensity, uNight, uSnow;
      varying vec4 vRoad;
      varying vec4 vStyle;
      varying vec3 vWorld;
      varying vec4 vJoinSurface;
      ${NOISE_GLSL}
      ${SCENIC_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      ${HEADLIGHT_GLSL}
      ${STREET_LIGHT_GLSL}
      ${WET_PAVEMENT_GLSL}
      ${MAT_PBR_GLSL}
      ${matEnvironmentGLSL()}
      ${MAT_ROAD_GLSL}
      ${MAT_WET_GLSL}
      ${MAT_LIGHTS_GLSL}
      // Integrate each marking over a pixel, including subpixel paint on the horizon.
      float stripeSpan(float x, float at, float halfWidth, float span) {
        vec2 ends = clamp(x - at + vec2(-0.5, 0.5) * span, -halfWidth, halfWidth);
        return (ends.y - ends.x) / span;
      }
      float stripe(float x, float at, float halfWidth) {
        return stripeSpan(x, at, halfWidth, max(fwidth(x), 0.001));
      }
      float paintOver(float a, float b) {
        return a + b - a * b;
      }
      float dash(float v, float len, float gap) {
        float period = len + gap;
        float span = max(fwidth(v), 0.001);
        vec2 ends = v + vec2(-0.5, 0.5) * span;
        vec2 lengths = floor(ends / period) * len + min(mod(ends, period), vec2(len));
        return clamp((lengths.y - lengths.x) / span, 0.0, 1.0);
      }
      // Base colours, before matRoadSurface adds stones, wear and stains. Measured against concrete in
      // the same 2026 street photos: dark brown-grey new asphalt, pale warm old asphalt, dusty limestone.
      vec3 pavement(float surface, float tone, float red, vec3 brick) {
        if (surface > 4.5) return brick;
        // Chip seal: grey chips in dark binder on the county roads, bare pale limestone once worn (photos 4654, 4824).
        if (surface > 3.5) return mix(${paveVec(PAVING.sealDark)}, ${paveVec(PAVING.sealBare)}, smoothstep(0.55, 0.85, tone)) * mix(vec3(1.0), vec3(1.16, 0.97, 0.87), red);
        if (surface > 2.5) return ${paveVec(PAVING.countyGravel)};
        if (surface > 1.5) return ${paveVec(PAVING.gravel)};
        if (surface > 0.5) return ${paveVec(PAVING.concrete)} * mix(1.16, 1.0, smoothstep(0.1, 0.4, tone)); // new concrete is nearly white
        return mix(${paveVec(PAVING.asphaltNew)}, ${paveVec(PAVING.asphaltOld)}, tone) * mix(0.6, 1.0, smoothstep(0.0, 0.05, tone)) * mix(vec3(1.0), vec3(1.16, 0.97, 0.87), red);
      }
      void main() {
        float x = vRoad.x, v = vRoad.y, hw = vStyle.y;
        // The street's direction in world xz, from the screen gradients of the along coordinate.
        vec2 roadAxis = vec2(0.0);
        {
          vec2 px = dFdx(vWorld.xz), py = dFdy(vWorld.xz);
          float det = px.x * py.y - px.y * py.x;
          vec2 g = vec2(py.y * dFdx(vRoad.y) - px.y * dFdy(vRoad.y), -py.x * dFdx(vRoad.y) + px.x * dFdy(vRoad.y));
          if (abs(det) > 1e-12 && dot(g, g) > 1e-12) roadAxis = normalize(g * sign(det));
        }
        matPavingRead(tGrain, vWorld.xz);
        vec3 grit = matP1.rgb;
        float weathering = matP3.g + 0.5 * matP4.g;
        float surf = floor(vStyle.z + 0.5);
        float style = floor(vStyle.x + 0.5);
        // 13 is a strip of the street with a painted line along its middle, measured over the width of a pixel.
        // From 14 on the line is one of the surveyed lane lines, which run on past the side streets.
        bool lined = style > 12.5;
        float lane = style - 14.0, ownPaint = 1.0 - step(0.0005, vStyle.x - style) * step(style, 11.5);
        float lineAt = (vJoinSurface.x / 255.0 - 0.5) * vJoinSurface.w / 127.5, lineSpan = max(fwidth(lineAt), 0.001);
        if (lined) style = 3.0;
        float dist = distance(cameraPosition, vWorld);
        float clearance = min(vRoad.z, vRoad.w);
        float paintFade = smoothstep(0.0, 2.5, clearance);
        float joinCode = floor((vRoad.z <= vRoad.w && !lined ? vJoinSurface.x : vJoinSurface.y) + 0.5);
        float joinRed = step(127.5, joinCode);
        joinCode -= 128.0 * joinRed;
        float joinTone = floor(joinCode * 0.125), join = joinCode - 8.0 * joinTone;
        joinTone = joinTone < 0.5 ? 0.5 : joinTone / 15.0;
        vec2 uvWorld = (vWorld.xz - uWorld.xy) / uWorld.zw;
        vec2 worldStep = fwidth(vWorld.xz);
        float fw = max(max(worldStep.x, worldStep.y), 1e-4);
        float laneFade = smoothstep(0.35, 4.0, clearance);
        // Where no kerb holds the pavement its edge is broken: leave the ragged margin to the ground.
        float fray = 9.0;
        float beside = (x < 0.0 ? vJoinSurface.z : vJoinSurface.w) / 255.0, openEdge = beside * smoothstep(0.0, 1.5, clearance);
        if (!lined && openEdge > 0.02 && style != 4.0 && style != 7.0) {
          float loose = surf > 1.5 && surf < 4.5 ? (surf < 2.5 ? 0.30 : surf < 3.5 ? 0.34 : 0.24) : surf < 0.5 ? 0.17 : 0.05;
          // Against other paving (a lot, a drive) it keeps its whole width: that paving ends at the mapped edge.
          loose = mix(0.03, loose, smoothstep(0.35, 0.95, beside));
          fray = matFray(hw - abs(x), loose, fw);
          if (fray < 0.0) discard;
          fray = mix(3.0, fray, openEdge);
        }
        float ownTone = surf > 4.5 ? 0.5 : (vStyle.w - step(0.7, vStyle.w)) / 0.45;
        float tone = mix(joinTone, ownTone, paintFade);
        // Both overlapping ribbons and the junction infill use the same material at the join.
        vec3 brick = vec3(0.292, 0.196, 0.157);
        if (surf > 4.5 || join > 4.5) {
          brick = matBrick(style == 4.0 ? vWorld.xz : vec2(x, v), (1.0 - smoothstep(0.2, 0.8, abs(abs(x) - 0.5 * hw + 0.4) - 0.3)) * laneFade);
        }
        float red = mix(0.65 * joinRed, clamp((vStyle.z - surf) * 2.5, 0.0, 1.0), paintFade);
        vec3 joined = pavement(join, tone, red, brick);
        vec3 finish = pavement(surf, tone, red, brick);
        if (surf > 4.5 && abs(vStyle.w) > 0.05 && style != 4.0) {
          float threshold = x * sign(vStyle.w) - hw + abs(vStyle.w);
          float edge = smoothstep(-0.028 - fwidth(x) * 0.24, 0.028 + fwidth(x) * 0.24, threshold);
          float joints = dash(v + 0.02, 0.016, 3.82) * (1.0 - smoothstep(21.0, 77.0, dist));
          vec3 concrete = pavement(1.0, tone, 0.0, brick);
          matBrickH *= 1.0 - edge;
          matBrickGap *= 1.0 - edge;
          finish = mix(finish, concrete * (1.0 - 0.17 * joints), edge);
        }
        vec3 col = mix(joined, finish, paintFade);
        float asphalt = 1.0 - smoothstep(0.15, 0.55, mix(join, surf, paintFade));
        // Physically based surface: albedo, roughness, bump height and where water pools.
        float surface = paintFade > 0.5 ? surf : join;
        // At the join, use only world-space wear. Neither lane coordinates nor
        // the local road axis are shared between the overlapping strips.
        matCovers = surf < 4.5 && vStyle.w > 0.7 ? 0.0 : 1.0;
        matRoadSurface(col, vWorld.xz, x, v, hw, surface, style, laneFade, dist, fw, tone, fray);
        #if defined(WASHINGTON_CROSSINGS) && !defined(MAT_OFF)
        // Dated ground photography shows longitudinal paving seams near the lane stripes.
        // Stylize their weathering, not their exact course; retain the surveyed marking layout.
        float sealFootprint = max(fwidth(x), 0.001);
        if ((style < 0.5 || style > 10.5) && abs(vWorld.x - 148.8) < 11.0
            && vWorld.z > 1600.0 && vWorld.z < 1870.0 && dist < 146.0) {
          float sway = 0.5 * matP3.g + 0.4 * matP4.g;
          float across = abs(x);
          float seal = max(stripeSpan(across, 2.19 + sway, 0.019, sealFootprint), stripeSpan(across, 5.30 - sway, 0.022, sealFootprint));
          float shoulderOxidation = max(stripeSpan(across, 2.19 + sway, 0.11, sealFootprint), stripeSpan(across, 5.30 - sway, 0.13, sealFootprint));
          float continuity = smoothstep(-0.10, 0.16, matP4.g + 0.3 * matP2.g);
          float nearSeal = (1.0 - smoothstep(44.0, 146.0, dist)) * paintFade * asphalt;
          col *= 1.0 + nearSeal * continuity * (0.085 * shoulderOxidation - 0.43 * seal);
        }
        #endif
        // Rain soaks the surface and fills the low spots.
        float porosity = surface > 4.5 ? 0.36 : surface > 3.5 ? 0.46 : surface > 1.5 ? 0.30 : surface > 0.5 ? 0.38 : 0.50;
        float puddle = matWetness(col, matRough, matF0, porosity, matPool, dist);
        // Paint stays above the shaded aggregate, preserving its contrast across the wet film.
        vec3 white = vec3(0.70, 0.69, 0.65), yellow = vec3(0.68, 0.435, 0.085);
        white *= 1.0 - 0.32 * clamp(uWetness, 0.0, 1.0);
        yellow *= 1.0 - 0.32 * clamp(uWetness, 0.0, 1.0);
        // Thin film: aggregate peaks, cracks and repaint age break it up at walking distance.
        float paintWear = !lined && (style == 3.0 || style == 4.0) ? 1.0 : matPaintWear(vWorld.xz, v, fw, dist);
        paintFade = clamp((lane > -0.5 ? 1.0 : paintFade * ownPaint) * (0.96 + 0.06 * weathering) * mix(paintWear, 1.0, 0.35 * smoothstep(60.0, 160.0, dist)), 0.0, 1.0);
        float w = 0.07;
        float yellowPaint = 0.0;
        float whitePaint = 0.0;
        if (style < 0.5 || (style > 10.5 && style < 11.5)) {
          // Centre turn lane and two lanes either way; the edge is a concrete gutter without a line (street-lanes.js).
          float dashes = dash(v, 3.0, 9.0), aside = abs(x);
          vec2 at = style < 0.5 ? vec2(1.95, 5.8) : vec2(1.45, 4.9);
          yellowPaint = paintOver(stripe(aside, at.x + 0.15, 0.055), stripe(aside, at.x - 0.15, 0.055) * dashes) * paintFade;
          whitePaint = stripe(aside, at.y, w) * dashes * paintFade * step(at.y + 1.0, hw); // no second lanes on a narrow street
        } else if (style < 1.5) {
          yellowPaint = stripe(x, -hw + 0.45, w) * paintFade;
          whitePaint = paintOver(stripe(x, 0.0, w) * dash(v, 3.0, 9.0) * paintFade,
            stripe(x, hw - 0.45, w) * paintFade);
        } else if (style < 2.5) {
          yellowPaint = max(stripe(x, 0.14, 0.05), stripe(x, -0.14, 0.05)) * paintFade;
        } else if (style > 11.5) {
          // Crossings, arrows and centre stubs (street-markings.js); the street shows where they have worn off.
          if (paintFade < 0.3) discard;
          col = mix(col, vStyle.w > 0.5 ? yellow : white * 0.96, paintFade);
        } else if (style > 8.5) {
          // A single dashed centre line where passing is allowed; white edge lines on the open road.
          yellowPaint = stripe(x, 0.0, 0.057) * dash(v, 3.0, 9.0) * paintFade;
          float edgeLine = min(3.60, hw - 0.30);
          if (style > 9.5) whitePaint = max(stripe(x, edgeLine, 0.064), stripe(x, -edgeLine, 0.064)) * paintFade;
        } else if (style > 7.5) {
          // Edge lines sit inside narrow ribbons (MO 190 is mapped at 7.3 m).
          float edgeLine = min(3.60, hw - 0.30);
          yellowPaint = max(stripe(x, 0.128, 0.057), stripe(x, -0.128, 0.057)) * paintFade;
          whitePaint = max(stripe(x, edgeLine, 0.064), stripe(x, -edgeLine, 0.064)) * paintFade;
        } else if (style > 6.5) {
          if (paintFade < 0.3) discard;
          col = mix(col, vec3(0.74, 0.73, 0.67), paintFade);
        } else if (style > 4.5) {
          float edge = style < 5.5 ? 3.62 : min(hw - .35, 1.82);
          float shoulder = smoothstep(edge, edge + .22, abs(x));
          col *= 1.0 - shoulder * (.15 + .1 * grit.b) * paintFade;
          yellowPaint = stripe(x, -edge, .084) * paintFade;
          whitePaint = stripe(x, edge, .084) * paintFade;
          if (style < 5.5) {
            whitePaint = paintOver(whitePaint, stripe(x, 0.0, .074) * dash(v, 3.05, 9.15) * paintFade);
            float rumble = max(stripe(x, edge + .27, .085), stripe(x, -edge - .27, .085));
            col *= 1.0 - .37 * rumble * dash(v, .18, .29) * paintFade * (1.0 - smoothstep(22.0, 65.0, dist));
          }
        }
        if (lined) {
          float halfLine = vJoinSurface.z / 510.0, gold = step(7.5, lane), pattern = lane - 8.0 * gold;
          float line = 0.0;
          if (pattern < 2.5) {
            line = stripeSpan(lineAt, 0.0, halfLine, lineSpan);
            if (pattern > 1.5) line *= dash(v, 0.9, 2.75);
            else if (pattern > 0.5) line *= dash(v, 3.0, 9.0);
          } else {
            // Two lines: both solid, or a turn lane's, broken on the side of the lane.
            float apart = pattern < 3.5 ? 0.13 : 0.15, dashes = pattern < 3.5 ? 1.0 : dash(v, 3.0, 9.0);
            float west = stripeSpan(lineAt, -apart, halfLine, lineSpan), east = stripeSpan(lineAt, apart, halfLine, lineSpan);
            line = pattern > 4.5 ? paintOver(west * dashes, east) : paintOver(west, east * dashes);
          }
          line *= paintFade;
          yellowPaint = line * gold;
          whitePaint = line * (1.0 - gold);
        }
        // Water over paint darkens it less than bare pavement; a raised film catches low sun.
        float paint = max(yellowPaint, whitePaint) * (1.0 - 0.5 * puddle);
        col = mix(mix(col, yellow, yellowPaint * (1.0 - 0.5 * puddle)), white, whitePaint * (1.0 - 0.5 * puddle));
        matHeight += 0.0012 * paint;
        matRough = mix(matRough, mix(0.58, 0.2, clamp(uWetness, 0.0, 1.0)), paint);
        matCavity *= 1.0 - paint;
        float snowCover = 0.0;
        if (uSnow > 0.) {
          // Packed snow between and outside the wheel paths and brown slush in them; a light
          // fall leaves frost on the crown and glassy black ice in the polished paths.
          float tracks = 1.0 - smoothstep(0.06, 0.95, abs(abs(x) - (hw > 5.0 ? min(5.4, hw * 0.75) : hw * 0.50)));
          float wheelPath = mix(0.36 + 0.18 * weathering, tracks, laneFade);
          float packed = .25+.42*smoothstep(hw-1.8,hw,abs(x))*laneFade+.15*weathering+.3*matP2.g;
          float depth = smoothstep(0.15, 0.7, uSnow);
          snowCover = clamp(uSnow * 1.2 * clamp(packed, 0., .9) * (1. - .9 * wheelPath) + depth * .35 * (1. - wheelPath), 0., 1.);
          float slush = wheelPath * smoothstep(0.1, 0.6, uSnow) * (1.0 - snowCover);
          float frost = smoothstep(0.0, 0.15, uSnow) * (1.0 - smoothstep(0.25, 0.55, uSnow));
          col = mix(col, vec3(.30, .29, .27) * (1. + .7 * matP2.g), slush * .8);
          col = mix(col, mix(col, vec3(.62, .67, .73), .3), frost * (1.0 - wheelPath) * smoothstep(-.12, .3, matP3.g + .5 * matP2.g));
          col = mix(col, vec3(.70, .75, .81) * (.98 + .2 * matP2.g + .06 * weathering), snowCover);
          matRough = mix(matRough, 0.22, slush);
          matRough = mix(matRough, 0.06, clamp(1.5 * wheelPath * frost, 0., 1.));
          matRough = mix(matRough, 0.85, snowCover);
          matHeight += 0.01 * snowCover;
          matCavity *= 1.0 - snowCover;
          puddle *= 1.0 - snowCover;
        }
        // Lighting: the bump modulates direct sun against the flat ribbon; cracks lose sky.
        #ifdef MAT_OFF
        const vec3 flatNormal = vec3(0.0, 1.0, 0.0), N = flatNormal; // the cheap path has no bumps
        #else
        vec3 flatNormal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (flatNormal.y < 0.0) flatNormal = -flatNormal;
        vec3 N = matBump(flatNormal, vWorld, matHeight * (1.0 - puddle));
        N = matWaterNormal(N, vWorld.xz, puddle, dist);
        #endif
        float sh = clamp((texture2D(tShade, uvWorld).r - 0.41) / 0.59, 0.0, 1.0);
        float cloud = clamp(uCloud, 0.0, 1.0);
        float open = canopyLight(vWorld);
        float sun = mix(0.44 + 0.35 * cloud, 1.0, sh) * mix(0.16 + 0.60 * cloud, 1.0, open);
        float relief = clamp(dot(N, uSunDir) / max(dot(flatNormal, uSunDir), 0.12), 0.0, 2.2);
        vec3 lamps = vec3(0.0);
        if (uHeadlightCount > 0 || uStreetNight > 0.001) {
          // Water over the beads weakens the paint return. Bare asphalt has no bead layer.
          float returnStrength = paintOver(0.30 * yellowPaint, 0.45 * whitePaint) * mix(1.0, 0.33, uWetness);
          lamps = streetLightAt(vWorld, N) + headlightAt(vWorld, N, returnStrength);
        }
        col *= uAmbient * (1.0 - 0.6 * matCavity) + uSunColor * sun * relief + lamps;
        vec3 V = normalize(cameraPosition - vWorld);
        #ifndef MAT_OFF
        col += uSunColor * sun * matFresnel(matF0, max(dot(N, V), 0.0)) * matGGX(N, V, uSunDir, matRough);
        #endif
        matCorridor = roadAxis * laneFade;
        col = matReflect(col, vWorld, N, V, matRough, matF0, puddle, dist, mix(0.45, 1.0, open) * (1.0 - 0.6 * matCavity));
        // Lamps, signals and oncoming headlights streak across the wet film at night.
        col += matLampStreaks(vWorld, N, V, matRough, clamp(uWetness, 0.0, 1.0) * mix(0.2, 1.0, clamp(uNight, 0.0, 1.0)) * (1.0 - snowCover));
        float grazing = 1.0 - clamp(abs(cameraPosition.y - vWorld.y) / max(0.1, dist), 0.0, 1.0);
        col += lamps * ((0.014 * uWetness + 0.3 * puddle) * grazing * grazing);
        #ifdef SCENIC_PHOTO
        vec2 edges = min(uvWorld, 1.0 - uvWorld) * uWorld.zw;
        float toEdge = min(edges.x, edges.y);
        if (toEdge < 0.0) discard;
          if (toEdge < 18.0) {
            vec3 boundary = scenicColor(vWorld.xz) * mix(vec3(1.0), vec3(0.075, 0.10, 0.15), uNight);
            col = mix(boundary, col, smoothstep(0.0, 18.0, toEdge));
          }
        #endif
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  group.name = 'roads';
  group.matrixAutoUpdate = false;
  buildRoadChunks(group, cells, material, {
    position: [pos, 3], aRoad: [uv, 4], aStyle: [style, 4], aJoinSurface: [joinSurface, 4, Uint8Array],
  }); // gives the columns back: the chunks have their own copies
  cells.clear();
  // Rain ripples share one clock with the ground and paving materials.
  // Night reflections read the lamps nearest the camera from the scene, once per frame.
  const tick = (renderer, scene, camera) => { MAT_CLOCK.value = performance.now() / 1000; matCollectLights(renderer, scene, camera); };
  const eye = new THREE.Vector3();
  const chunks = group.children.map((mesh) => {
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.onBeforeRender = function (renderer, scene, camera) {
      tick(renderer, scene, camera);
      const { geometry } = this, near = geometry.userData.near, far = geometry.index.count - near;
      if (far && geometry.boundingBox.distanceToPoint(eye.setFromMatrixPosition(camera.matrixWorld)) > FAR_ROADS) geometry.setDrawRange(near, far);
      else geometry.setDrawRange(0, near);
    };
    const s = mesh.geometry.boundingSphere;
    return { mesh, cx: s?.center.x ?? 0, cz: s?.center.z ?? 0, r: s?.radius ?? 0 };
  });
  let lastX = Infinity;
  let lastZ = Infinity;
  function update(x, z, farRange = 1750) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if ((x - lastX) ** 2 + (z - lastZ) ** 2 < 1225) return;
    lastX = x;
    lastZ = z;
    for (const c of chunks) {
      const limit = farRange + c.r;
      c.mesh.visible = (c.cx - x) ** 2 + (c.cz - z) ** 2 <= limit * limit;
    }
  }
  return {
    group, material, update,
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      material.dispose();
    },
  };
}

// ---------- traffic ----------


/** A box with one flat vertex colour, as part of a vehicle. Forward is -Z. */
function part(w, h, d, x, y, z, shade) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(shade, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const PAINT = [1, 1, 1];
const GLASS = [0.1, 0.13, 0.16];
const TYRE = [0.06, 0.06, 0.06];
const TRIM = [0.55, 0.55, 0.55];

function wheels(track, front, rear, r = 0.33) {
  return [[-track, front], [track, front], [-track, rear], [track, rear]].map(([x, z]) => part(0.24, r * 2, r * 2, x, r, z, TYRE));
}

const VEHICLES = {
  car: () => [part(1.8, 0.62, 4.5, 0, 0.62, 0, PAINT), part(1.62, 0.52, 2.3, 0, 1.19, 0.2, GLASS), part(1.66, 0.06, 2.2, 0, 1.47, 0.2, PAINT), ...wheels(0.82, -1.4, 1.35)],
  suv: () => [part(1.95, 0.82, 4.8, 0, 0.78, 0, PAINT), part(1.8, 0.6, 3.1, 0, 1.49, 0.45, GLASS), part(1.84, 0.07, 3.0, 0, 1.82, 0.45, PAINT), ...wheels(0.9, -1.5, 1.45, 0.38)],
  pickup: () => [part(2.0, 0.78, 5.7, 0, 0.82, 0, PAINT), part(1.86, 0.66, 1.9, 0, 1.54, -0.75, GLASS), part(1.9, 0.07, 1.8, 0, 1.9, -0.75, PAINT),
    part(1.8, 0.5, 2.3, 0, 1.3, 1.55, [0.25, 0.25, 0.25]), ...wheels(0.92, -1.85, 1.8, 0.4)],
  truck: () => [part(2.45, 1.5, 2.6, 0, 1.55, -6.5, PAINT), part(2.3, 0.9, 1.2, 0, 2.6, -6.6, GLASS), part(2.45, 0.5, 2.4, 0, 0.75, -6.5, TRIM),
    part(2.5, 2.8, 12.4, 0, 2.6, 1.2, [0.86, 0.86, 0.84]), part(2.3, 0.3, 12.2, 0, 1.0, 1.2, TRIM),
    ...wheels(1.05, -7.2, -5.2, 0.5), ...wheels(1.05, 5.2, 6.5, 0.5)],
};

/**
 * Cars on the streets.
 * @returns {{group: THREE.Group, update: (dt: number) => void, traffic: Traffic}}
 */
export function buildTraffic(world, quality) {
  const { roads, junctions, bounds } = world.course;
  const parked = world.course.parked ?? [];
  const capacity = quality.cars + parked.length;
  const traffic = new Traffic(buildLanes(roads, junctions, bounds), { maxCars: quality.cars });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  const meshes = {};
  for (const [kind, make] of Object.entries(VEHICLES)) {
    const geo = mergeGeometries(make(), ['position', 'normal', 'color']);
    const mesh = new THREE.InstancedMesh(geo, material, capacity);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    mesh.frustumCulled = false;
    mesh.count = 0;
    meshes[kind] = mesh;
    group.add(mesh);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const colour = new THREE.Color();
  // Parked cars never move: they take the first instance slots of each kind, written once.
  const base = { car: 0, suv: 0, pickup: 0, truck: 0 };
  const place = (kind, slot, x, z, heading, hex) => {
    p.set(x, world.heightAt(x, z) + 0.08, z);
    q.setFromAxisAngle(up, -heading);
    meshes[kind].setMatrixAt(slot, m.compose(p, q, one));
    meshes[kind].setColorAt(slot, colour.setHex(hex));
  };
  for (const [x, z, heading, k, hex] of parked) {
    const kind = ['car', 'suv', 'pickup'][k] ?? 'car';
    place(kind, base[kind]++, x, z, heading, hex);
  }
  function update(dt) {
    traffic.step(dt);
    const n = { ...base };
    for (const car of traffic.cars) {
      const kind = meshes[car.kind] ? car.kind : 'car';
      if (n[kind] >= capacity) continue;
      place(kind, n[kind]++, car.x, car.z, car.heading, car.color);
    }
    for (const [kind, mesh] of Object.entries(meshes)) {
      mesh.count = n[kind];
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return { group, update, traffic };
}
