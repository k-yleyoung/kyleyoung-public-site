// Buildings no street photo was taken of: 599 of them stand where no street sees them. Their roofs come from the imagery
// the game ships (public/golf/data2: Missouri 2023 leaf-off along the south and in the old town, NAIP 2024 elsewhere)
// and from the 2020 LiDAR: form, ridge, colour, wings, where the building really stands, and whether it still stands.
//
// The air shows no walls. So a row sets only the kind, the outline and the roof, and marks the building with
// `aerial: { imagery, lidar?, by, place }`. Its walls are then dressed like the matched buildings around it (neighbour-style.js),
// since the row leaves `style.source` unset. The few that show in the distance in a neighbour's photo (dec21d-far-photos.js)
// also get the walls seen there, and count as seen.
//
// `place` says what puts it where it stands: 'scan' the 2020 laser survey (within about .3 m), 'picture' the imagery with the
// lean of its roofs taken out (within about 1 m), 'map' the mapped outline (1.6 m off in the middle of a check of 19). A
// later laser survey may move the last two.
//
// This pass runs after every photo pass: a later street photo of one of these buildings, given a row in any of those,
// takes its place without touching this file.
import { photoPass } from './photo-kit.js';
import { applyStreetFit } from './neighborhood-photo-fits.js';
import { airRows, airGone } from './dec21d-air-rows.js';
import { farPhotos } from './dec21d-far-photos.js';

const KINDS = { i: 'industrial', c: 'commercial', v: 'civic', h: 'house', g: 'garage', s: 'shed', p: 'pavilion' };
const TYPES = { g: 'gable', h: 'hip', f: 'flat', b: 'gambrel' };
const IMAGERY = { m: 'MSDIS 2023', n: 'NAIP 2024' };
const PLACES = { s: 'scan', p: 'picture', m: 'map' };
const plain = { condition: 'good', garage: { type: 'none', doors: 0 }, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };

// One roof section: w runs along `angle` (a compass heading), d across it, eave and ridge in metres over the datum.
function section([type, x, z, w, d, angle, eave, ridge, across, roofColour, ridgeAt], datum) {
  return { c: [x, z], w, d, angle, datum, eave, ridge, type: TYPES[type], ridgeDir: +(angle + (across & 1 ? Math.PI / 2 : 0)).toFixed(4),
    heading: 'compass', continuous: true, ...(across & 2 ? { annex: true } : {}), ...(across & 4 ? { turned: true } : {}), ...(type === 'b' ? { gambrelBreak: [.34, .68] } : {}),
    ...(roofColour ? { roofColour } : {}), ...(ridgeAt ? { ridgeAt } : {}) };
}

const REDRAWN = new Set(['house', 'school', 'church', 'civic', 'hospital']);
const GUESSES = ['form', 'wall', 'wallColour', 'wall2', 'trim', 'roofMaterial'];
const rows = new Map(airRows.map(row => [row[0], row]));
const nearby = (poly, [x, z]) => poly?.length > 2 && Math.hypot(poly[0][0] - x, poly[0][1] - z) < 1.5;

function cornerPosts(poly) {
  const [x, z] = poly.reduce(([u, v], p) => [u + p[0] / poly.length, v + p[1] / poly.length], [0, 0]);
  return poly.map(p => [+(p[0] + .12 * Math.sign(x - p[0])).toFixed(2), +(p[1] + .12 * Math.sign(z - p[1])).toFixed(2)]);
}

// A door is a point .6 m in front of its wall and a heading (0 south, a quarter turn west): it goes to the nearest wall on that side.
function doorBeside(poly, door) {
  const [x, z, heading] = door, way = [-Math.sin(heading), Math.cos(heading)], turn = Math.sign(poly.reduce((sum, [a, c], i) => { const [p, q] = poly[(i + 1) % poly.length]; return sum + a * q - p * c; }, 0));
  let best = null;
  poly.forEach(([a, c], i) => {
    const [p, q] = poly[(i + 1) % poly.length], l = Math.hypot(p - a, q - c), out = [turn * (q - c) / l, -turn * (p - a) / l];
    if (l < 1.2 || out[0] * way[0] + out[1] * way[1] < .8) return;
    const s = Math.min(l - .6, Math.max(.6, ((x - a) * (p - a) + (z - c) * (q - c)) / l)), at = [a + (p - a) * s / l + out[0] * .6, c + (q - c) * s / l + out[1] * .6], d = Math.hypot(at[0] - x, at[1] - z);
    if (!best || d < best.d) best = { d, at };
  });
  return best && best.d < 8 ? [+best.at[0].toFixed(2), +best.at[1].toFixed(2), heading] : door;
}

function fromTheAir(b, [, at, by, imagery, kindKey, roofColour, metal, outline, datum, parts, place]) {
  if (!nearby(b.poly, at)) return b; // another atlas revision: the row was measured for this outline
  const kind = KINDS[kindKey] ?? b.kind, { source, ...given } = b.style ?? {};
  // A guess made for a house says nothing of the shop it turned out to be.
  const style = kind === b.kind ? given : { condition: 'good' };
  // A rule written before there were photos guessed its walls. For homes and public buildings neighbour-style.js knows such
  // a guess by its source and draws it afresh; the rest lose it here.
  if (source === 'rule' && kind === b.kind) {
    if (REDRAWN.has(kind)) style.source = source;
    else for (const key of GUESSES) delete style[key];
  }
  if (roofColour) style.roofColour = roofColour;
  if (metal) { style.roofMaterial = 'metal'; if (kind === 'industrial') style.wall = 'metal'; }
  else if (metal === 0) delete style.roofMaterial;
  const next = { ...b, kind, style, aerial: { imagery: IMAGERY[imagery], ...(by === 'l' ? { lidar: 2020 } : {}), by: by === 'e' ? 'eye' : 'script, checked by eye', place: PLACES[place] } };
  if (outline) {
    // either corners, or how far the mapped outline moves east and south
    next.poly = Array.isArray(outline[0]) ? outline : b.poly.map(([x, z]) => [+(x + outline[0]).toFixed(2), +(z + outline[1]).toFixed(2)]);
    if (Array.isArray(b.door) && b.door.length === 3 && b.door.every(Number.isFinite)) next.door = doorBeside(next.poly, b.door);
  }
  if (parts?.length) {
    const roof = parts.map(part => section(part, datum));
    const main = roof.reduce((a, p) => p.w * p.d > a.w * a.d ? p : a);
    next.roofParts = roof;
    next.roof = style.roof = main.type === 'gambrel' ? 'gable' : main.type;
    next.height = main.eave;
    next.ridge = Math.max(...roof.map(p => p.ridge));
  }
  // The air shows no posts either, but the roof of a carport stands on some: one at each corner.
  if (kind === 'carport' && !next.coverPosts) next.coverPosts = cornerPosts(next.poly);
  return next;
}

// The roof of an open shelter needs something under it: a post at each corner and, on longer sides, one every four metres or so.
// Where they really stand no picture shows.
function onPosts(b) {
  if (b.kind !== 'pavilion' || b.coverPosts || b.pavilion) return b;
  const turn = Math.sign(b.poly.reduce((sum, [x, z], i) => { const [p, q] = b.poly[(i + 1) % b.poly.length]; return sum + x * q - p * z; }, 0)), coverPosts = [];
  const way = i => { const [x, z] = b.poly.at(i), [p, q] = b.poly[(i + 1 + b.poly.length) % b.poly.length], l = Math.hypot(p - x, q - z); return [(p - x) / l, (q - z) / l, l]; };
  for (let i = 0; i < b.poly.length; i++) {
    const [x, z] = b.poly[i], [a, c, length] = way(i), [e, g] = way(i - 1), inset = .3, n = Math.ceil(length / 4.6);
    const corner = [x + inset * (a - e), z + inset * (c - g)];
    coverPosts.push(corner);
    for (let k = 1; k < n; k++) coverPosts.push([x + a * length * k / n - turn * c * inset, z + c * length * k / n + turn * a * inset]);
  }
  return { ...b, coverPosts: coverPosts.map(p => p.map(v => +v.toFixed(2))), coverPostWidth: .14, coverThickness: .12 };
}

function fit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
  const row = rows.get(b.id), far = farPhotos.get(b.id);
  const drawn = row ? fromTheAir(b, row) : b;
  if (!far || (row && drawn === b)) return row && drawn !== b ? onPosts(drawn) : drawn;
  const { street, camera, view, distance, add, fit: walls } = far, photoReference = { street, camera, views: [view], distance };
  const seen = { ...drawn, ...(far.kind ? { kind: far.kind } : {}), ...(far.storeys ? { storeys: far.storeys } : {}) }, style = { ...plain, ...far.style };
  if (!add) return onPosts({ ...seen, style: { ...drawn.style, ...style, source: 'seen', photoReference } });
  // The picture shows the doors and windows too: they replace the ones guessed for its kind.
  const { workshop, ...shown } = applyStreetFit(seen, { keep: () => false, style, add, fit: walls, streetReference: { street, camera, views: [view] } }, distance + 15);
  return { ...shown, style: { ...shown.style, photoReference } };
}

const empty = photoPass({ name: 'Lots empty from the air', gone: airGone.map(([id, at, imagery, seen]) => [id, { views: [], imagery: IMAGERY[imagery], seen, at }]) });

export const dec21dAirPass = { name: 'Buildings seen from the air only, or in the distance', fit, finish: empty.finish,
  airIds: [...rows.keys()], farIds: [...farPhotos.keys()], goneIds: empty.goneIds };
