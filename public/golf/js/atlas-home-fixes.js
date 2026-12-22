// Corrections to homes whose photo fit is baked into the area data (data2/*/area.json, course.json), found by
// comparing every matched home with its street photo. Homes with a row of their own are corrected in that row.
import { sections } from './photo-kit.js';

// Nineteen homes north of the square whose mapped outline takes in the open front porch.
// Their photo fits were measured against the enclosed rooms: every front opening names the wall it stands on
// (`wallAt`), up to 2.9 m behind the outline's edge. Drawn on the whole outline, the front wall stood out at the
// porch steps as a blank slab and the doors and windows fell away. This cuts the outline back to the measured
// wall; the porch stays, drawn open in front of it. On five of them the front heading pointed at a side wall;
// the surveyed door gives the street side.
const PORCH_MAPPED = new Set([198549072, 148480647, 83606714, 73497937, 28126706, 779884660, 1013821918, 922737534,
  466345755, 287077671, 349993376, 870790218, 301024547, 1033728684, 844189854, 437392258, 650334777, 524410793, 858714675]);

const round = v => +v.toFixed(2);

export function encloseHome(b) {
  if (!PORCH_MAPPED.has(b?.id) || !b.door || !(b.poly?.length > 2)) return b;
  const walls = (b.fit?.features ?? []).filter(f => f.wallAt && (f.kind === 'door' || f.kind === 'window') && !f.face).map(f => f.wallAt);
  if (walls.length < 2) return b;
  const front = (b.door[2] + Math.PI) % (2 * Math.PI), out = ([x, z]) => x * Math.sin(front) - z * Math.cos(front);
  const wall = Math.max(...walls.map(out)), turned = { ...b, front: +front.toFixed(3) };
  if (Math.max(...b.poly.map(out)) - wall < .8) return turned; // mapped without the porch: only the heading was off
  const poly = [];
  b.poly.forEach((p, i) => {
    const q = b.poly[(i + 1) % b.poly.length], a = out(p) - wall, c = out(q) - wall;
    if (a <= 0) poly.push(p);
    if (a * c < 0) poly.push([round(p[0] + (q[0] - p[0]) * a / (a - c)), round(p[1] + (q[1] - p[1]) * a / (a - c))]);
  });
  return { ...turned, poly };
}

// id -> { views, style?, parts?, keep?: which baked features stay, add?: features the photo shows }
const REVISED = new Map([
  // Wall and roof colours measured in the street photos, for homes without a row of their own.
  [65, { views: [3404], style: { roofColour: '#8f9594' } }],
  [282, { views: [3902], style: { roofColour: '#686867' } }],
  [297, { views: [3879], style: { roofColour: '#86776c' } }],
  [326, { views: [100], style: { roofColour: '#675d56' } }],
  [486, { views: [72], style: { roofColour: '#9c968a' } }],
  [567, { views: [5865], style: { roofColour: '#a19587' } }],
  [609, { views: [605], style: { wallColour: '#8d948f' } }],
  [752, { views: [5457], style: { roofColour: '#99938e' } }],
  [826, { views: [2257], style: { wallColour: '#865f3c' } }],
  [859, { views: [2295], style: { roofColour: '#a19284' } }],
  [882, { views: [2276], style: { roofColour: '#afada8' } }],
  [20776239, { views: [867], style: { roofColour: '#7a7977' } }],
  [187596463, { views: [64], style: { roofColour: '#8a908f' } }],
  [196821727, { views: [2148], style: { wallColour: '#5d392d' } }],
  [199723700, { views: [3112], style: { roofColour: '#c58a74' } }],
  [311576048, { views: [57], style: { roofColour: '#959b96' } }],
  [556236692, { views: [2801], style: { roofColour: '#9c9c93' } }],
  [620336373, { views: [62], style: { roofColour: '#867f7b' } }],
  [848147204, { views: [55], style: { roofColour: '#6c6a67' } }],
  // One storey under a steep hip, with a lower gabled wing behind the porch.
  [524410793, { views: [2625, 2626], style: { roofColour: '#605b52' }, parts: sections(-1.5698, 240.58, [460.03, 1363.36, 13.9, 10.1, 3.4, 7.8, 'hip'], [451.73, 1363.26, 7.9, 8.7, 3.3, 6.2]) }],
  // Grey-green standing-seam metal.
  [28126706, { views: [5527], style: { roofColour: '#8b9c98', roofMaterial: 'metal' } }],
  // Mid-blue siding.
  [11002, { views: [4830], style: { wallColour: '#5b7c9c', roofColour: '#8b8a88' } }],
  // Pale cream siding, weathered light roof.
  [799, { views: [2258], style: { wallColour: '#dedac6', roofColour: '#b3a597' } }],
  // Saltbox with a tall cross gable and one small dormer on the street side; grey siding, faded red-brown roof.
  [645, { views: [4956], style: { form: 'one-and-half', wallColour: '#8d8f86', roofColour: '#9c7b6c' },
    parts: sections(-3.107, 234.85, [220.54, 689.48, 11.3, 9.9, 2.9, 6.9, 'gable', 'w', { eaves: [2.9, 5.3], ridgeAt: [220.22, 688.62] }],
      [222.75, 692.91, 4.6, 5.35, 4.9, 6.8, 'gable', 'd'], [223.06, 681.87, 4.7, 4.4, 3, 4.4]),
    keep: f => f.kind !== 'dormer' && f.kind !== 'porch',
    add: [{ kind: 'porch', face: 'back', u0: .605, u1: .7, colour: '#e3dec9', depth: .86, roof: 'gable', columns: 2 },
      { kind: 'dormer', face: 'back', pos: [223.87, 687.15], style: 'gable', w: 1.7, wallHeight: 1.1, rise: .9 },
      { kind: 'window', style: 'double-hung', face: 'back', u: .15, w: 1.5, y: 3.4, h: 1.3, panes: [2, 2], shutters: '#383c40', gable: true },
      { kind: 'window', style: 'double-hung', face: 'back', u: .15, w: 1.6, y: .8, h: 1.4, panes: [2, 2] }] }],
  // Jackson Street: a bay on the upper floor and a brick chimney up the outside of the same wall. Fitted here, after the
  // survey alignment, which leaves a home that already has a fit on its older outline.
  [985554065, { views: [54], add: [
    { kind: 'window', style: 'bay', face: 'right', u: .31, w: 2.5, h: 2, y: 3.4 },
    ...[[.14, 5.3], [.48, 5.3], [.7, 5.3], [.48, 2.5], [.7, 1.4]].map(([u, y]) => ({ kind: 'window', style: 'double-hung', face: 'right', u, w: .8, h: 1.35, y })),
    { kind: 'chimney', pos: [-625.85, 1664.9], w: .85, d: .6, datum: 227.86, height: 10.6, material: 'brick', colour: '#8d5a48' }] }],
]);

export function reviseHome(b) {
  const row = REVISED.get(b?.id);
  if (!row || b.style?.source !== 'seen') return b;
  const features = [...(b.fit?.features ?? []).filter(row.keep ?? (() => true)), ...(row.add ?? [])];
  return { ...b, style: { ...b.style, ...row.style }, fit: { ...b.fit, features, ...(row.parts ? { parts: row.parts } : {}) } };
}

export const atlasHomeFixesPass = {
  name: 'Homes fitted in the area data, corrected from their photos',
  fit(b) { return b; },
  finish(course) {
    course.buildings.forEach((b, i) => { course.buildings[i] = reviseHome(encloseHome(b)); });
  },
};
export const enclosedHomeIds = [...PORCH_MAPPED], revisedHomeIds = [...REVISED.keys()];
