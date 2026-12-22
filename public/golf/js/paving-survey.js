// Lots, forecourts, parking lanes, sidewalks, drives and front walks traced from the aerial survey and the street
// photos (tools/golf/paving). One row a piece in paving-survey-data.js; this module turns the rows into the paving the
// rest of the game already knows: `features.surveyedPavement`, `building.driveway` and `building.entryWalk`.
import { PAVING_ROWS, PAVING_TREES } from './paving-survey-data.js';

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
const finish = (letter, shade) => ({ material: FINISH[letter].material, colour: FINISH[letter].colours[shade] });

/** Both edges of a strip of given widths along a path, as one ring. */
export function stripPolygon(path, widths) {
  const left = [], right = [];
  path.forEach(([x, z], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = widths[i] / 2;
    const nx = (a[1] - b[1]) / l * h, nz = (b[0] - a[0]) / l * h;
    left.push([x + nx, z + nz]);
    right.push([x - nx, z - nz]);
  });
  return [...left, ...right.reverse()];
}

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
  const pavement = [], owned = new Map();
  for (const row of rows) {
    const { kind, material, colour } = row;
    if (kind === 'l') pavement.push({ poly: row.poly, ...(row.holes ? { holes: row.holes } : {}), material, colour, driveable: true, venueLot: true, source: SOURCE });
    else if (kind === 'k') pavement.push({ poly: row.poly, material, colour, driveable: true, source: SOURCE, lane: { outer: row.outer, side: row.side } });
    else if (kind === 's') pavement.push({ poly: row.poly, material, colour, traction: 'path', source: SOURCE, lift: 0.045 });
    else {
      const drive = kind === 'd' || kind === 'D', spec = { path: row.path, widths: row.widths, material, source: SOURCE };
      if (row.id == null) pavement.push({ poly: stripPolygon(row.path, row.widths), material, colour, source: SOURCE, lift: drive ? 0.052 : 0.05, ...(drive ? { driveable: true } : { traction: 'path' }) });
      else { const own = owned.get(row.id) ?? {}; owned.set(row.id, { ...own, [drive ? 'driveway' : 'entryWalk']: spec, [drive ? 'likelyDrive' : 'likelyWalk']: row.likely }); }
    }
  }
  course.buildings = course.buildings.map(b => {
    const own = b.kind === 'house' && owned.get(b.id);
    if (!own) return b;
    const plain = plainHouse(b), fitted = { ...b };
    if (own.driveway && !hasDrive(b) && (!own.likelyDrive || plain)) fitted.driveway = own.driveway;
    if (own.entryWalk && !hasWalk(b) && (!own.likelyWalk || plain)) fitted.entryWalk = own.entryWalk;
    return fitted.driveway === b.driveway && fitted.entryWalk === b.entryWalk ? b : fitted;
  });
  // Older rows that draw paving without saying so: feet, tyres and lawns read them as paving too.
  const drawn = (course.features?.surveyedPavement ?? []).map(row => row.driveable || row.traction || !['asphalt', 'concrete', 'gravel'].includes(row.material) ? row : { ...row, traction: 'path' });
  course.features = { ...course.features, surveyedPavement: [...drawn, ...pavement] };
  clearRoofEdges(world);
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
