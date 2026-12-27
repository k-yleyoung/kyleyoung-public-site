// Lots, forecourts, parking lanes, sidewalks, drives and front walks traced from the aerial survey and the street
// photos (tools/golf/paving). One row a piece in paving-survey-data.js; this module turns the rows into the paving the
// rest of the game already knows: `features.surveyedPavement`, `building.driveway` and `building.entryWalk`.
import { PAVING_ROWS, PAVING_TREES } from './paving-survey-data.js';
import { clearPaving, roadAhead, stripPolygon } from './paving-clear.js';
import { inside } from './kerb-parking.js';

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


const SIDEWALK_WIDTH = 1.35;

/**
 * One data row. The first letter is the kind, then the finish letter and shade digit, then fields split by spaces:
 * `l` lot (outer ring, then any holes), `k` parking lane (road-side line, kerb-side line, road side ±), `s` sidewalk
 * (centre line), `d` drive and `w` front walk (centre line from the street, widths, building id if it has one owner).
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
  if (kind === 's') { const path = decodeLine(fields[0]); return { ...base, path, poly: stripPolygon(path, path.map(() => SIDEWALK_WIDTH)) }; }
  const path = decodeLine(fields[0]), widths = decodeInts(fields[1]).map(w => w / 10);
  return { ...base, path, widths, id: fields[2] ? decodeInts(fields[2])[0] : null, likely: kind === 'D' || kind === 'W' };
}

let table;
export const pavingSurvey = () => table ??= PAVING_ROWS.split('\n').filter(Boolean).map(decodePaving);

const SOURCE = 'paving-survey';
const plainHouse = b => !b.fit && !b.door && !b.frontage && !b.venue && !b.style?.source;
const hasDrive = b => !!(b.driveway || b.driveways?.length);
const hasWalk = b => !!(b.entryWalk || b.entryWalks?.length);

/** Adds the surveyed paving to a world's course. Call once the buildings and trees are settled. */
export function applyPavingSurvey(world, rows = pavingSurvey()) {
  const course = world.course;
  if (!course.outerEastAtlas) return; // the full town only
  clearRoofEdges(world);
  course.buildings = course.buildings.map(b => carryDrives(b, world));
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
  const cleared = clearPaving(world, pavement, strips, SOURCE), laid = new Map();
  strips.forEach(({ use, row, house }, i) => {
    const spec = cleared.specs[i];
    if (!spec) return;
    if (house !== undefined) laid.set(house, { ...laid.get(house), [use === 'drive' ? 'driveway' : 'entryWalk']: spec });
    else cleared.rows.push({ poly: stripPolygon(spec.path, spec.widths), path: spec.path, widths: spec.widths, material: row.material, colour: row.colour, source: SOURCE, broad: true,
      ...(use === 'drive' ? { lift: 0.052, driveable: true } : { lift: 0.05, traction: 'path' }) });
  });
  course.buildings = course.buildings.map(b => (laid.has(b.id) && b.kind === 'house' ? { ...b, ...laid.get(b.id) } : b));
  // Older rows that draw paving without saying so: feet, tyres and lawns read them as paving too. The edging of a
  // planted bed (chips laid over it) stays a bed.
  const older = course.features?.surveyedPavement ?? [], beds = older.filter(row => row.material === 'park-chips' && !row.traction && !row.driveable);
  const bed = ({ poly }) => beds.some(b => inside(poly.reduce((sum, p) => sum + p[0], 0) / poly.length, poly.reduce((sum, p) => sum + p[1], 0) / poly.length, b.poly));
  const drawn = older.map(row => row.driveable || row.traction || !['asphalt', 'concrete', 'gravel'].includes(row.material) || bed(row) ? row : { ...row, traction: 'path' });
  course.features = { ...course.features, surveyedPavement: [...drawn, ...cleared.rows] };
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
  const false_ = new Set(decodeLine(PAVING_TREES).map(([x, z]) => `${Math.round(x * 10)},${Math.round(z * 10)}`));
  const { trees, treeSourceIds } = world;
  let to = 0;
  for (let i = 0; i < trees.length; i += 5) {
    if (false_.has(`${Math.round(trees[i] * 10)},${Math.round(trees[i + 1] * 10)}`)) continue;
    if (to !== i) { trees.copyWithin(to, i, i + 5); if (treeSourceIds) treeSourceIds[to / 5] = treeSourceIds[i / 5]; }
    to += 5;
  }
  if (to === trees.length) return;
  world.trees = trees.subarray(0, to);
  if (treeSourceIds) world.treeSourceIds = treeSourceIds.subarray(0, to / 5);
}
