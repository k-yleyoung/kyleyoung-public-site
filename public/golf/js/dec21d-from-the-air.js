// Buildings no street photo was taken of: 599 of them stand where no street sees them. Their roofs come from the imagery
// the game ships (public/golf/data2: Missouri 2023 leaf-off along the south and in the old town, NAIP 2024 elsewhere)
// and from the 2020 LiDAR: form, ridge, colour, wings, where the building really stands, and whether it still stands.
//
// The air shows no walls. So a row sets only the kind, the outline and the roof, and marks the building with
// `aerial: { imagery, lidar?, by }`. Its walls are then dressed like the matched buildings around it (neighbour-style.js),
// since the row leaves `style.source` unset. The few that show in the distance in a neighbour's photo (dec21d-far-photos.js)
// also get the walls seen there, and count as seen.
//
// This pass runs after every photo pass: a later street photo of one of these buildings, given a row in any of those,
// takes its place without touching this file.
import { photoPass } from './photo-kit.js';
import { airRows, airGone } from './dec21d-air-rows.js';
import { farPhotos } from './dec21d-far-photos.js';

const KINDS = { i: 'industrial', c: 'commercial', v: 'civic', h: 'house', g: 'garage', s: 'shed' };
const TYPES = { g: 'gable', h: 'hip', f: 'flat', b: 'gambrel' };
const IMAGERY = { m: 'MSDIS 2023', n: 'NAIP 2024' };
const REDRAWN = new Set(['house', 'civic', 'school', 'church', 'hospital']);
const plain = { condition: 'good', garage: { type: 'none', doors: 0 }, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };

// One roof section: w runs along `angle` (a compass heading), d across it, eave and ridge in metres over the datum.
function section([type, x, z, w, d, angle, eave, ridge, across, roofColour, ridgeAt], datum) {
  return { c: [x, z], w, d, angle, datum, eave, ridge, type: TYPES[type], ridgeDir: +(angle + (across & 1 ? Math.PI / 2 : 0)).toFixed(4),
    heading: 'compass', continuous: true, ...(across & 2 ? { annex: true } : {}), ...(type === 'b' ? { gambrelBreak: [.34, .68] } : {}),
    ...(roofColour ? { roofColour } : {}), ...(ridgeAt ? { ridgeAt } : {}) };
}

const rows = new Map(airRows.map(row => [row[0], row]));
const nearby = (poly, [x, z]) => poly?.length > 2 && Math.hypot(poly[0][0] - x, poly[0][1] - z) < 1.5;

function fromTheAir(b, [, at, by, imagery, kindKey, roofColour, metal, outline, datum, parts]) {
  if (!nearby(b.poly, at)) return b; // another atlas revision: the row was measured for this outline
  const kind = KINDS[kindKey] ?? b.kind, { source, ...given } = b.style ?? {};
  // A look written by rule before there were photos is a guess: neighbour-style.js draws homes and public buildings of
  // that kind afresh, and here the rest lose it too. Nor does a house's look say anything of the shop it turned out to be.
  const ruled = source === 'rule' || source === 'aerial', afresh = ruled && kind === b.kind && REDRAWN.has(kind);
  const style = kind === b.kind && (!ruled || afresh) ? given : { condition: 'good', ...(given.roofColour ? { roofColour: given.roofColour } : {}) };
  if (roofColour) style.roofColour = roofColour;
  if (metal) { style.roofMaterial = 'metal'; if (kind === 'industrial') style.wall = 'metal'; }
  else if (metal === 0) delete style.roofMaterial;
  if (afresh) style.source = source;
  const next = { ...b, kind, style, aerial: { imagery: IMAGERY[imagery], ...(by === 'l' ? { lidar: 2020 } : {}), by: by === 'e' ? 'eye' : 'script, checked by eye' } };
  if (outline) next.poly = outline;
  if (parts?.length) {
    const roof = parts.map(part => section(part, datum));
    const main = roof.reduce((a, p) => p.w * p.d > a.w * a.d ? p : a);
    next.roofParts = roof;
    next.roof = style.roof = main.type === 'gambrel' ? 'gable' : main.type;
    next.height = main.eave;
    next.ridge = Math.max(...roof.map(p => p.ridge));
  }
  return next;
}

function fit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
  const row = rows.get(b.id), far = farPhotos.get(b.id);
  const drawn = row ? fromTheAir(b, row) : b;
  if (!far || (row && drawn === b)) return drawn;
  const { street, camera, view, distance } = far;
  return { ...drawn, ...(far.kind ? { kind: far.kind } : {}),
    style: { ...drawn.style, ...plain, ...far.style, source: 'seen', photoReference: { street, camera, views: [view], distance } } };
}

const empty = photoPass({ name: 'Lots empty from the air', gone: airGone.map(([id, at, imagery, seen]) => [id, { views: [], imagery: IMAGERY[imagery], seen, at }]) });

export const dec21dAirPass = { name: 'Buildings seen from the air only, or in the distance', fit, finish: empty.finish,
  airIds: [...rows.keys()], farIds: [...farPhotos.keys()], goneIds: empty.goneIds };
