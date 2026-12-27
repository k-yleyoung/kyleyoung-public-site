// Round six, batch E: buildings that no street picture had been matched to, each checked against its newest picture, the aerial picture and
// the 2020 laser scan. Most of the batch is drawn by its own site module already; these are the rest.
// u runs to the viewer's right facing the front, v toward the street, metres from the lot's own centre.
import { photoPass, siding, base, grid, sash, man } from './photo-kit.js';
import { trim, none, plain, doors, glass, shop, inside, open, steel, front, side } from './dec21c-route6-photo-homes.js';
import { lot } from './dec21c-route11-photo-homes.js';

const homes = [], light = [], gone = [];
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
// Buildings the map lacks, each beside a mapped one: [the neighbour's id, the building, scan returns of it that had been taken for trees].
const missing = [];
let P;

// ================================================= JFK Avenue

// The brick surround and white arched head of the cottage's door under its own steep gablet, which runs back into the main roof, and the
// brick steps. f starts at u 1.6 on the front wall.
function archedEntry(g, f) {
  const c = 1, half = .98, foot = 2.36, top = 3.55, back = -1.85, slope = Math.hypot(top - foot, half);
  for (const s of [-1, 1]) {
    const n = [f.t[0] * s * (top - foot) / slope, half / slope, f.t[2] * s * (top - foot) / slope];
    g.face([f.p(c + s * half, foot, .54), f.p(c, top, .54), f.p(c, top, back), f.p(c + s * half, foot, -.02)], '#59493f', 'SHINGLE', n);
  }
  g.face([f.p(c - half + .1, foot, .45), f.p(c + half - .1, foot, .45), f.p(c, top - .1, .45)], '#7d8078', 'SHINGLE', f.n);
  const arc = (r, y, k = 8) => Array.from({ length: k + 1 }, (_, i) => [c - r * Math.cos(Math.PI * i / k), y + r * .72 * Math.sin(Math.PI * i / k)]);
  const outer = arc(.72, 2.3), inner = arc(.54, 2.3);
  for (let i = 0; i < 8; i++) g.face([inner[i], inner[i + 1], outer[i + 1], outer[i]].map(([u, y]) => f.p(u, y, .48)), '#5c3b32', 'BRICK', f.n);
  g.face(inner.map(([u, y]) => f.p(u, y, .47)), '#e9e8e3', 'PLAIN', f.n);
  for (const u of [c - .72, c + .54]) g.box(f, u, .3, .18, 2, .46, .46, '#5c3b32', 'BRICK');
  for (const [k, y] of [[0, .35], [1, .22], [2, .1]]) g.box(f, c - .85 - k * .03, y - .3, 1.7 + k * .06, .3, .95 + k * .28, .95 + k * .28, '#6e4236', 'BRICK');
}
P = lot(858.9, 1208.55, 3.1335, 244.321, 244.33, 12);
picture(5957, 'John F Kennedy Avenue', [862.29, 1227.12], [
  // Fieldstone cottage under orange-brown shingles: the white storm door in the middle in a brick arch, one white grid window each side, a steel
  // flue at the ridge. The map had a shed of a quarter its size there; the outline is measured from the picture and the 2020 scan.
  [38908287, {
    from: 'shed', kind: 'house', storeys: 1, outline: P.outline([-1.5, -3.5], [6.7, -3.5], [6.7, 3.9], [-1.5, 3.9]).poly, extra: { front: 3.1335 },
    parts: [P(-1.5, 6.7, -3.5, 3.9, 2.5, 4.5, 'gable', 'u')],
    style: { wall: 'stone', wallColour: '#b2956c', roofColour: '#967562', trim },
    fit: { ...inside(P.raise(.32, '#8d7a62', 'stone')), ...shop, streetDetails: [front(P, 1.6, 3.6, 3.9, archedEntry),
      front(P, 2.1, 2.5, .2, (g, f) => g.box(f, .05, 4.2, .24, 1, .12, .24, '#a9adae', 'METAL', { back: true }).box(f, 0, 5.2, .34, .14, .17, .34, '#3a3c3e', 'METAL', { back: true }))] },
    add: [grid(sash(.22, .98, null, .36, 1.52), [3, 4]), man(.5, 'front', '#e4e6e4', .88), grid(sash(.805, .98, null, .36, 1.52), [3, 4])],
    entryWalk: P.walk(2.6, 5),
  }],
]);
// Open timber shelter with a railed deck on the lawn, dark brown steel roof (2489, the aerial picture and the 2020 scan).
P = lot(839, 1316.4, Math.PI, 244.43, 244.43, 40);
missing.push([841527944, { id: -2127501, kind: 'shed', name: '', height: 2.3, ridge: 3.2, roof: 'gable', storeys: 1, front: 3.1416, ...P.outline([-2.2, -2.6], [2.2, -2.6], [2.2, 2.6], [-2.2, 2.6]) }, []]);
const WOOD = '#6d4130', rail = (g, f) => {
  for (const y of [.35, 1]) g.box(f, 0, y, f.L, .08, .04, .06, WOOD, 'WOOD', { back: true });
  for (let u = .15; u < f.L; u += .3) g.quad(f, u, .4, .09, .62, .01, WOOD, 'WOOD').face([f.p(u + .09, .4, 0), f.p(u, .4, 0), f.p(u, 1.02, 0), f.p(u + .09, 1.02, 0)], WOOD, 'WOOD', f.n.map(c => -c));
};
// Three posts along each side with a pair of braces up to the beam.
const posts = (g, f) => {
  for (const u of [0, f.L / 2, f.L]) {
    g.box(f, u - .08, 0, .16, 2.3, .08, .16, '#5b3a2c', 'WOOD', { back: true, top: false });
    for (const s of [-1, 1]) if (u + s * .6 > 0 && u + s * .6 < f.L) for (const n of [1, -1]) g.face([f.p(u, 1.6, .02 * n), f.p(u, 1.76, .02 * n), f.p(u + s * .6, 2.3, .02 * n), f.p(u + s * .6, 2.14, .02 * n)], '#5b3a2c', 'WOOD', f.n.map(c => c * n));
  }
};
picture(2489, 'Polk Street', [816.97, 1340.22], [], [
  [-2127501, steel('#7a4a38', '#4a3f43', WOOD), { parts: [P(-2.2, 2.2, -2.6, 2.6, 2.3, 3.2, 'gable', 'v', open(WOOD, 1, .15))], extra: { fit: { ...inside(base(.04)), ...shop, streetDetails: [
    front(P, -2.1, 2.1, 2.45, rail), ...[-2.1, 2.1].map(u => side(P, 'right', u, -2.45, 2.45, posts)), side(P, 'left', -2.1, -2.45, 2.45, rail), side(P, 'right', 2.1, -2.45, 2.45, rail),
    front(P, -2.1, 2.1, 2.5, (g, f) => g.box(f, 0, 0, f.L, .16, 0, 5, '#7b5440', 'WOOD', { back: true }).face([f.p(0, 2.32, .04), f.p(f.L, 2.32, .04), f.p(f.L / 2, 3.14, .04)], '#7a4a38', 'WOOD', f.n)),
  ] } } }],
]);

// ================================================= Garage lots that are lawn now

// White lap-sided shed with a brown shingle roof behind the vanished garage (5939, the aerial picture and the 2020 scan).
P = lot(469.25, 2085.5, 0, 239.75, 239.75, 40);
missing.push([693825219, { id: -2127502, kind: 'shed', name: '', height: 2.05, ridge: 2.7, roof: 'gable', storeys: 1, front: 0, ...P.outline([-1.85, -4.3], [1.85, -4.3], [1.85, 1.5], [-1.85, 1.5]) }, []]);
picture(5939, 'Wise Street', [473.41, 2063.89], [], [
  [-2127502, siding('#dfe2de', '#65514a', trim), { parts: [P(-1.85, 1.85, -1.5, 1.5, 2.05, 2.7, 'gable', 'u'), P(-1.85, 1.85, -4.3, -1.5, 1.75, 2.1, 'shed', 'u', { eaves: [1.75, 2.1] })], extra: { fit: { ...inside(base(.08)), ...shop } } }],
]);

// ================================================= Springhill Road, West Calhoun, Green, Webster

P = lot(-508.6, 854.7, 1.772, 231.35, 231.35, 14);
picture(5947, 'Springhill Road', [-522.85, 878.49], [], [
  // Pale lap-sided outbuilding behind a cedar: brown shingles, white corners, a tall narrow opening in the gable end. Taller, narrower
  // and turned a little from the mapped outline: measured from the picture, as the tree crowns hide it from above.
  [72606138, siding('#d6d5cd', '#4c403d', trim), { outline: P.outline([-2.3, -3.8], [2.3, -3.8], [2.3, 3.8], [-2.3, 3.8]).poly, extra: { front: 1.772 }, parts: [P(-2.3, 2.3, -3.8, 3.8, 3.3, 4.3, 'gable', 'v')], fit: { ...inside(base(.12)), ...shop },
    add: [glass('back', .5, .55, .9, 1.55, '#e9e8e2', [1, 2])] }],
]);
P = lot(-1253.67, 1595.53, -.0307, 228.8, 228.86, 25);
picture(5941, 'West Calhoun Street', [-1260.47, 1569.67], [], [
  // Long brick ranch behind a tree: two dark overhead doors with a brick pier between them at its east end. Outline and roof from the scan.
  [1734711151, { wall: 'brick', wallColour: '#7c4a3b', roofColour: '#6e6058', trim: '#5d5048', garage: doors(2, 'left', '#4b4d50') }, {
    outline: P.outline([-13.6, -6.1], [5.9, -6.1], [5.9, -9.4], [13.3, -9.4], [13.3, 7.7], [-13.6, 7.7]).poly,
    parts: [P(-13.6, 13.3, -6.1, 7.7, 2.75, 5.65, 'gable', 'u'), P(5.9, 13.3, -9.4, .8, 2.75, 4.5, 'gable', 'v')] }],
]);
P = lot(-472.21, 3420.24, 6.2529, 214.19, 214.2, 25);
picture(1497, 'Green Street', [-455.32, 3401.66], [], [
  // White lap-sided cottage behind trees: brown shingles, a wing with its gable to the street at the east end, a white-capped brick chimney.
  [163182940, siding('#e6e8e6', '#7a6152', trim), {
    outline: P.outline([-11, -6.2], [4, -6.2], [4, 2.8], [-5.4, 2.8], [-5.4, 4.4], [-11, 4.4]).poly,
    parts: [P(-11, 4, -6.2, 2.8, 2.75, 4.4, 'gable', 'u'), P(-11, -5.4, -1.7, 4.4, 2.75, 4.3, 'gable', 'v')],
    extra: { fit: { streetDetails: [front(P, -7.4, -6.8, -1.2, (g, f) => g.box(f, 0, 3.7, .6, 1.3, .3, .6, '#8a4a3a', 'BRICK', { back: true }).box(f, -.05, 5, .7, .16, .35, .7, '#e4e2dc', 'CONCRETE', { back: true }))] } } }, 1495],
]);
// White steel garage with a white roof beside it, its open bay at the east end (1495, the aerial picture and the 2020 scan).
P = lot(-453.5, 3420.9, 0, 214.25, 214.25, 20);
missing.push([163182940, { id: -2127503, kind: 'garage', name: '', height: 2.45, ridge: 3.15, roof: 'gable', storeys: 1, front: 0, ...P.outline([-4.2, -2.2], [4.2, -2.2], [4.2, 2.2], [-4.2, 2.2]) }, []]);
picture(1495, 'Green Street', [-424.92, 3401.68], [], [
  [-2127503, steel('#e3e6e4', '#dfe4e6', '#4b4f52'), { parts: [P(-4.2, 4.2, -2.2, 2.2, 2.45, 3.15, 'gable', 'u')], extra: { fit: { ...inside(base(.05)), ...shop, streetDetails: [
    front(P, -4.2, 4.2, 2.2, (g, f) => g.box(f, 4.1, 1.15, 1.25, .75, .04, .04, trim).quad(f, 4.18, 1.22, .52, .6, .05, '#46525a', 'GLASS').quad(f, 4.75, 1.22, .52, .6, .05, '#46525a', 'GLASS')),
    side(P, 'left', -4.2, -2.2, 2.2, (g, f) => g.quad(f, .75, .05, 2.7, 1.85, .03, '#2b2624').box(f, .7, 1.9, 2.8, .35, .06, .06, '#a08468', 'METAL')),
  ] } } }],
]);
picture(4478, 'Webster Street', [535.04, 1642.16], [], [
  // Only a white wall and part of the blue-grey steel roof show between the trees; the aerial picture has the whole roof.
  [460378259, { ...steel('#e6e8e8', '#959ea4'), wall: 'siding' }, {}],
]);

// ================================================= No building any more

empty(114759349, 5939, 'lawn and a drive where the garage stood, a white shed behind it', [475.42, 2083.35]);
empty(128194941, 5940, 'a garden with a young tree', [-30.32, 2913.2]);
empty(208023759, 5945, 'mown lawn', [940.11, 1166.76]);
empty(964, 5943, 'lawn and gravel', [-206.9, 1226.65]);
empty(950939893, 2585, 'lawn seen straight through to the alley', [851.61, 1294.01]);

const pass = photoPass({ name: 'Batch E buildings (round six)', homes, light, gone });
export const dec27EPass = { ...pass, finish(course) { pass.finish(course); addMissing(course); } };

/** The buildings the map lacks go in beside their neighbours, and the trees the scan made of them come out. */
function addMissing(course) {
  const have = new Set((course?.buildings ?? []).map(b => b?.id)), trees = [];
  for (const [beside, building, crowns] of missing) {
    if (!have.has(beside) || have.has(building.id)) continue;
    course.buildings.push(pass.fit(building)); trees.push(...crowns);
  }
  if (!trees.length) return;
  const old = course.photoTreeExclusions ?? [], keys = new Set(old.map(String));
  course.photoTreeExclusions = [...old, ...trees.filter(c => !keys.has(String(c)))];
}
