// Lots, forecourts, parking lanes, sidewalks, drives and front walks traced from the aerial survey and the street
// photos (tools/golf/paving). One row a piece in paving-survey-data.js; this module turns the rows into the paving the
// rest of the game already knows: `features.surveyedPavement`, `building.driveway` and `building.entryWalk`.
import { PAVING_ROWS, PAVING_TREES } from './paving-survey-data.js';
import { clearPaving, roadAhead, stripPolygon } from './paving-clear.js';
import { inside } from './kerb-parking.js';
import { surveyedSidewalk } from './sidewalk-survey.js';
import { SURFACE } from './config.js';
import { onTracedLine, ownPieces, reversed, withPiece } from './paving-own.js';
import { trimJoinedWalks, withoutLawn } from './paving-lawn.js';
import { tracksOf, withTracks } from './drive-tracks.js';
import { wheelTracks } from './pavement.js';
import { washingtonCrosswalks } from './washington-crossings.js';

export { stripPolygon };

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Map([...DIGITS].map((c, i) => [c, i]));
const UNIT = 0.1; // metres

/** Signed integers, five bits a digit, low digits first: the sixth bit says another digit follows. */
export function encodeInts(list) {
  let out = '';
  for (const n of list) {
    let v = n < 0 ? -n * 2 - 1 : n * 2;
    do { const d = v % 32; v = (v - d) / 32; out += DIGITS[v ? d + 32 : d]; } while (v);
  }
  return out;
}
export function decodeInts(text) {
  const out = [];
  let v = 0, scale = 1;
  for (const c of text) {
    const d = VALUE.get(c);
    v += (d & 31) * scale;
    if (d & 32) { scale *= 32; continue; }
    out.push(v % 2 ? -(v + 1) / 2 : v / 2);
    v = 0; scale = 1;
  }
  return out;
}
/** A line of points in decimetres, each from the one before. */
export function encodeLine(points) {
  let px = 0, pz = 0;
  return encodeInts(points.flatMap(([x, z]) => {
    const a = Math.round(x / UNIT), b = Math.round(z / UNIT), step = [a - px, b - pz];
    px = a; pz = b;
    return step;
  }));
}
export function decodeLine(text) {
  const n = decodeInts(text), out = [];
  let x = 0, z = 0;
  for (let i = 0; i + 1 < n.length; i += 2) { x += n[i]; z += n[i + 1]; out.push([x / 10, z / 10]); }
  return out;
}

// Finish letter → material, and how worn or pale it looks from the air, darkest first.
const FINISH = {
  a: { material: 'asphalt', colours: ['#4c4e52', '#62646a', '#717277', '#85857f'] },
  c: { material: 'concrete', colours: ['#aaa599', '#b9b3a7', '#c6c1b7'] },
  g: { material: 'gravel', colours: ['#a89f8d', '#b7af9f', '#c0b8a6'] },
  b: { material: 'concrete', colours: ['#8d5646', '#99604e'] }, // brick paving
};
// How far each lies above the lawn: a few centimetres, a little apart so that two finishes that meet do not flicker.
const LIFT = { gravel: 0.042, asphalt: 0.047, concrete: 0.056 };
const finish = (letter, shade) => ({ material: FINISH[letter].material, colour: FINISH[letter].colours[shade] });


const SIDEWALK_WIDTH = 1.35; // where the aerial is too dark to measure one

/**
 * One data row. The first letter is the kind, then the finish letter and shade digit, then fields split by spaces:
 * `l` lot (outer ring, then any holes), `k` parking lane (road-side line, kerb-side line, road side ±), `s` sidewalk
 * (centre line, width), `d` drive and `w` front walk (centre line from the street, widths, building id if it has one owner).
 * `D` and `W` are likely ones for houses that no picture shows.
 */
export function decodePaving(row) {
  const kind = row[0], [, letter, shade] = row, fields = row.slice(3).split(' ');
  const base = { kind, ...finish(letter, +shade) };
  if (kind === 'l') { const [poly, ...holes] = fields.map(decodeLine); return { ...base, poly, ...(holes.length ? { holes } : {}) }; }
  if (kind === 'k') {
    const inner = decodeLine(fields[0]), outer = decodeLine(fields[1]);
    return { ...base, inner, outer, side: fields[2] === '-' ? -1 : 1, poly: [...inner, ...outer.slice().reverse()] };
  }
  if (kind === 's') { const path = decodeLine(fields[0]), width = fields[1] ? decodeInts(fields[1])[0] / 10 : SIDEWALK_WIDTH; return { ...base, path, poly: stripPolygon(path, path.map(() => width)) }; }
  const path = decodeLine(fields[0]), widths = decodeInts(fields[1]).map(w => w / 10);
  return { ...base, path, widths, id: fields[2] ? decodeInts(fields[2])[0] : null, likely: kind === 'D' || kind === 'W' };
}

let table;
export const pavingSurvey = () => table ??= PAVING_ROWS.split('\n').filter(Boolean).map(decodePaving);

const SOURCE = 'paving-survey';
const plainHouse = b => !b.fit && !b.door && !b.frontage && !b.venue && !b.style?.source;
const hasDrive = b => !!(b.driveway || b.driveways?.length);
const hasWalk = b => !!(b.entryWalk || b.entryWalks?.length);

const partsOf = (use, spec) => { const tracks = use === 'drive' && tracksOf(spec.path); return tracks ? wheelTracks({ ...spec, tracks }) : [spec]; };

/** Adds the surveyed paving to a world's course. Call once the buildings and trees are settled. */
export function applyPavingSurvey(world, rows = pavingSurvey()) {
  const course = world.course;
  if (!course.outerEastAtlas) return; // the full town only
  clearRoofEdges(world);
  course.buildings = course.buildings.map(b => withoutLawn(carryDrives(b, world)));
  clearKerbsideWalks(world);
  const pavement = [], owned = new Map(), strips = [];
  for (const row of rows) {
    const { kind, material, colour } = row;
    if (kind === 'l') pavement.push({ poly: row.poly, ...(row.holes ? { holes: row.holes } : {}), material, colour, driveable: true, venueLot: true, source: SOURCE, lift: LIFT[material] });
    else if (kind === 'k') pavement.push({ poly: row.poly, material, colour, driveable: true, source: SOURCE, broad: true, lift: LIFT[material], lane: { outer: row.outer, side: row.side } });
    else if (kind === 's') pavement.push({ poly: row.poly, material, colour, traction: 'path', source: SOURCE, broad: true, lift: 0.045 });
    else {
      const drive = kind === 'd' || kind === 'D', spec = { path: row.path, widths: row.widths, material, source: SOURCE, ...(row.likely ? { likely: true } : {}) };
      const use = drive ? 'drive' : 'walk';
      if (row.id == null) strips.push({ use, spec, row, poly: stripPolygon(row.path, row.widths) });
      else { const own = owned.get(row.id) ?? {}; owned.set(row.id, { ...own, [use]: spec }); }
    }
  }
  // Which houses take their traced drive or walk: never one that has its own.
  for (const b of course.buildings) {
    const own = b.kind === 'house' && owned.get(b.id);
    if (!own) continue;
    const plain = plainHouse(b);
    for (const use of ['drive', 'walk']) {
      const spec = own[use];
      if (spec && !(use === 'drive' ? hasDrive(b) : hasWalk(b)) && (!spec.likely || plain)) strips.push({ use, spec, house: b.id, poly: stripPolygon(spec.path, spec.widths) });
    }
  }
  // A house's own drive or walk beside a traced one is the same: one piece on the traced line, to the house's own door.
  const joins = [];
  for (const { i, index, spec: old, rest } of ownPieces(course.buildings, strips)) {
    const strip = strips[i], { spec, turned } = onTracedLine(strip.use, strip.spec, old) ?? {};
    if (!spec || spec.path.slice(1, -1).some(([x, z]) => world.buildingAt(x, z))) continue;
    joins.push({ strip, index, old, rest, turned, house: course.buildings[index] });
    Object.assign(strip, { spec, poly: stripPolygon(spec.path, spec.widths), joined: true });
  }
  const swap = (b, { strip, old, rest }, spec) => rest.reduce((house, piece) => withPiece(house, strip.use, piece, null), withPiece(b, strip.use, old, spec));
  for (const join of joins) course.buildings[join.index] = swap(course.buildings[join.index], join, null); // out of the way while the ground is cleared
  const cleared = clearPaving(world, pavement, strips, SOURCE), laid = new Map();
  strips.forEach(({ use, row, house, joined }, i) => {
    const spec = cleared.specs[i];
    if (!spec || joined) return;
    if (house !== undefined) laid.set(house, { ...laid.get(house), [use === 'drive' ? 'driveway' : 'entryWalk']: spec });
    else for (const part of partsOf(use, spec)) cleared.rows.push({ poly: stripPolygon(part.path, part.widths), path: part.path, widths: part.widths, material: row.material, colour: row.colour, source: SOURCE, broad: true,
      ...(use === 'drive' ? { lift: 0.052, driveable: true } : { lift: 0.05, traction: 'path' }) });
  });
  for (const { index, house } of joins) course.buildings[index] = house;
  for (const join of joins) {
    const spec = cleared.specs[strips.indexOf(join.strip)];
    if (!spec) continue;
    const house = swap(course.buildings[join.index], join, join.turned ? reversed(spec) : spec);
    course.buildings[join.index] = join.strip.use === 'walk' ? trimJoinedWalks(house) : house;
  }
  course.buildings = course.buildings.map(b => (laid.has(b.id) && b.kind === 'house' ? { ...b, ...laid.get(b.id) } : b)).map(withTracks);
  // Older rows that draw paving without saying so: feet, tyres and lawns read them as paving too. The edging of a
  // planted bed (chips laid over it) stays a bed.
  const older = course.features?.surveyedPavement ?? [], beds = older.filter(row => row.material === 'park-chips' && !row.traction && !row.driveable);
  const bed = ({ poly }) => beds.some(b => inside(poly.reduce((sum, p) => sum + p[0], 0) / poly.length, poly.reduce((sum, p) => sum + p[1], 0) / poly.length, b.poly));
  const drawn = older.map(row => row.driveable || row.traction || !['asphalt', 'concrete', 'gravel'].includes(row.material) || bed(row) ? row : { ...row, traction: 'path' });
  reconcileTrackApproaches(course, cleared.rows);
  course.features = { ...course.features, surveyedPavement: [...drawn, ...cleared.rows] };
}

/** Reconcile measured tracks only where a later trace duplicates the same paving. */
export function reconcileTrackApproaches(course, rows) {
  const byId = id => course.buildings.find(b => b.id === id);
  const hasTracks = (b, photo) => b && (b.driveways ?? [b.driveway]).some(d =>
    d?.tracks?.photo === photo && wheelTracks(d).length === 3);

  // Two adjacent Clay Street fits include the same gravel approach. Keep the
  // original cottage fit available if the neighbouring survey is absent.
  const clay = byId(106251454), cottage = byId(311626602);
  if (hasTracks(clay, 3176) && cottage?.driveway?.overlapsDrive === clay.id &&
      !cottage.driveways?.length && !cottage.driveway.branches?.length &&
      !cottage.driveway.tracks && hasWalk(cottage) && hasWalk(clay)) {
    const { driveway, ...rest } = cottage;
    course.buildings[course.buildings.indexOf(cottage)] = {
      ...rest, overlappingApproach: { neighbour: clay.id, photo: 3176, original: driveway },
    };
  }

  // These long traces coincide with the grass between tracks. Check both the
  // measured driveway and a separate entrance before dropping a duplicate.
  const pairs = [
    [3186, 1071439756, 713.4, 1836.3, 713.5, 1810.1],
    [1102, 950, -42.5, 1199.3, -25.7, 1200.6],
  ];
  for (const [photo,id,x,z,u,v] of pairs) {
    const house = byId(id);
    if (!hasTracks(house, photo) || !hasWalk(house)) continue;
    const index = rows.findIndex(r => r.source === SOURCE && r.traction === 'path' && !r.driveable &&
      r.path?.length === 2 && Math.hypot(r.path[0][0]-x, r.path[0][1]-z, r.path[1][0]-u, r.path[1][1]-v) < .1);
    if (index >= 0) rows.splice(index, 1);
  }
}

/**
 * The road map only says that a street has a sidewalk, not where: the street kit laid one 1.05 m off the kerb, 10 km in
 * all. The aerial shows grass there. The real walks, 2 to 7 m out, are `s` rows, or a photo survey's, which stay. The
 * tag stays too, for the people who walk that side; `bareSides` tells the street kit to lay nothing.
 */
function clearKerbsideWalks(world) {
  const { course } = world, bare = [], kept = (course.features?.footpath ?? []).concat(course.features?.path ?? []).map(line => [line, 1.6]);
  for (const { path } of washingtonCrosswalks(course)) kept.push([path, 1.7]);
  course.roads = course.roads.map(road => {
    for (const { path, width } of road.sidewalkPaths ?? []) kept.push([path, width / 2 + 0.7]);
    const sides = ['left', 'right'], mapped = sides.filter(side => surveyedSidewalk(road, side));
    for (const side of mapped) { const { pts, width } = surveyedSidewalk(road, side); kept.push([pts, width / 2 + 0.7]); }
    const bareSides = road.sidewalkPaths ? [] : sides.filter(side => (road.sidewalk === side || road.sidewalk === 'both') && !mapped.includes(side));
    for (const side of bareSides) bare.push([road.pts, road.width / 2, side === 'left' ? -1 : 1]);
    return bareSides.length ? { ...road, bareSides } : road;
  });
  // A tagged verge can cross an actual paved lot, as at the Simpson Park entrance.
  // The same PATH cells represent both. Keep the lot on both ground grids.
  const lots = [];
  for (const poly of [...(course.features?.parking ?? []), ...(course.features?.paved ?? [])]) {
    if (!Array.isArray(poly) || poly.length < 3 || !poly.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    lots.push({ poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  const inLot = (x, z) => {
    for (const lot of lots) {
      if (x >= lot.x0 && x <= lot.x1 && z >= lot.z0 && z <= lot.z1 && inside(x, z, lot.poly)) return true;
    }
    return false;
  };
  // The ground map was painted from the same tag, up to three metres past the kerb.
  for (const [grid, cells] of [[course.surface, world.surface], [course.surfaceInner, world.surfaceInner]]) {
    if (!grid || !cells) continue;
    const strip = new Set();
    const each = (line, from, to, use) => {
      const step = grid.cell / 2;
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1], [bx, bz] = line[i], length = Math.hypot(bx - ax, bz - az);
        if (!length) continue;
        const tx = (bx - ax) / length, tz = (bz - az) / length;
        for (let along = 0; along <= length; along += step) for (let off = from; off <= to; off += step) {
          const c = Math.floor((ax + tx * along - tz * off - grid.x0) / grid.cell), r = Math.floor((az + tz * along + tx * off - grid.z0) / grid.cell);
          if (c >= 0 && r >= 0 && c < grid.w && r < grid.h) use(r * grid.w + c);
        }
      }
    };
    for (const [line, half, side] of bare) each(line, side < 0 ? -half - 3.2 : half, side < 0 ? -half : half + 3.2, k => { if (cells[k] === SURFACE.PATH) strip.add(k); });
    for (const [line, half] of kept) each(line, -half, half, k => strip.delete(k));
    for (const k of strip) {
      const x = grid.x0 + (k % grid.w + .5) * grid.cell, z = grid.z0 + (Math.floor(k / grid.w) + .5) * grid.cell;
      if (!inLot(x, z)) cells[k] = SURFACE.ROUGH;
    }
  }
}

const WIDE_VERGE = 8.5; // the widest verge between a photographed drive's mouth and the road the game draws
const BENDS = [0, 10, 20].map(d => d * Math.PI / 180); // at a curve or the round end of a street the road lies beside the drive's line
/** Drives a house brought along were measured against an older road edge; some stopped on the verge. They go on to the road too. */
function carryDrives(b, world) {
  const carry = drive => {
    const { path, widths } = drive ?? {};
    if (!(path?.length > 1) || drive.streetEntrance === false) return drive;
    for (const bend of BENDS) {
      const road = [bend, -bend].map(by => roadAhead(path, world, WIDE_VERGE, by)).filter(Boolean).sort((a, b) => a.r - b.r)[0];
      if (!road) continue;
      if (!(road.r > .5)) return drive; // there already
      if (!bend) return { ...drive, path: [road.point, ...path.slice(1)] };
      return { ...drive, path: [road.point, ...path], ...(Array.isArray(widths) ? { widths: [widths[0], ...widths] } : {}) };
    }
    return drive;
  };
  const driveway = carry(b.driveway), driveways = b.driveways?.map(carry);
  if (driveways?.some((d, i) => d !== b.driveways[i])) return { ...b, driveways, ...(b.driveway ? { driveway } : {}) };
  return driveway === b.driveway ? b : { ...b, driveway };
}

/** Scanned "trees" that are the edges of commercial roofs over paved ground: photos 4554 to 4559 show bare walls there. */
function clearRoofEdges(world) {
  const { trees, treeSourceIds } = world, key = (x, z) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  const false_ = new Set(decodeLine(PAVING_TREES).map(([x, z]) => key(x, z))), missing = new Set(false_);
  for (let i = 0; i < trees.length; i += 5) missing.delete(key(trees[i], trees[i + 1]));
  // The list is read off the finished town, where a crown over a drive has been set back to its trunk (clearSurveyedDrives).
  for (const [x, z] of [...missing].map(k => k.split(',').map(v => v / 10))) {
    let near = 1.5, found = null;
    for (let i = 0; i < trees.length; i += 5) { const d = Math.hypot(trees[i] - x, trees[i + 1] - z); if (d < near) { near = d; found = key(trees[i], trees[i + 1]); } }
    if (found) false_.add(found);
  }
  let to = 0;
  for (let i = 0; i < trees.length; i += 5) {
    if (false_.has(key(trees[i], trees[i + 1]))) continue;
    if (to !== i) { trees.copyWithin(to, i, i + 5); if (treeSourceIds) treeSourceIds[to / 5] = treeSourceIds[i / 5]; }
    to += 5;
  }
  if (to === trees.length) return;
  world.trees = trees.subarray(0, to);
  if (treeSourceIds) world.treeSourceIds = treeSourceIds.subarray(0, to / 5);
}
