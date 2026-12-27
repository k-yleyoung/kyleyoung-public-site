// Round six, batch A: buildings photographed at capture stops 0 to 159 that no earlier round matched to their pictures, one by one.
import { photoPass, siding, base, overhead } from './photo-kit.js';
import { group } from './north-washington-fronts.js';
import { lot } from './dec21c-route11-photo-homes.js';
import { none, plain, shop, inside, steel, front } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra].
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// Buildings the map lacks, each beside a mapped one: [the neighbour's id, the building, scan returns of it that had been taken for trees].
const missing = [];
let P;

// ================================================= Dickinson Street, Jackson Street

P = lot(-442.35, 1683.9, 1.5708, 230.569, 230.6, 34);
picture(4761, 'Dickinson Street', [-406.67, 1699.94], [], [
  // The house behind the garden trees: only its white south gable shows between the leaves. The aerial picture gives the two roofs, a pale steel
  // gable that runs north and south, and a lower one behind it, almost white on its sunny side.
  [781188528, { ...siding('#ecedea', '#bcc3c7'), roofMaterial: 'metal' }, { parts: [P(-4.7, 4.7, -.1, 8, 3.2, 4.4, 'gable', 'u'), P(-3.7, 4.2, -8.1, 0, 2.6, 3.5, 'gable', 'v', { roofColour: '#dfe2e2' })] }],
]);

P = lot(-464.9, 1697.25, 3.1416, 229.3, 229.22, 36);
missing.push([781188528, { id: -2127001, kind: 'garage', name: '', height: 2.95, ridge: 4.5, roof: 'gable', storeys: 1, front: 3.1416, ...P.outline([-2.1, -4.95], [2.1, -4.95], [2.1, 4.95], [-2.1, 4.95]) }, []]);
picture(4751, 'Jackson Street', [-467.91, 1742.43], [], [
  // Narrow white lap garage at the end of the drive beside the Cape Cod, its steep gable and one plain white door to the street.
  [-2127001, siding('#ecedec', '#59605f'), {
    parts: [P(-2.1, 2.1, -4.95, 4.95, 2.95, 4.5, 'gable', 'v')], driveway: { path: [P.world(0, 4.95), P.world(.05, 10), P.world(0, 15.3)], widths: [3, 3, 3], material: 'concrete' },
    fit: { ...inside(base(.08)), ...shop, streetDetails: [front(P, -2.1, 2.1, 4.95, (g, f) => g.box(f, 3.72, 1.95, .16, .28, .1, .1, '#3a3d3e', 'METAL'))] },
    add: [overhead(.485, 2.5, 2.08, 'front', '#e8eaea')],
  }],
]);

// ================================================= Graves Street

// Brown ribbed steel behind Sonic (5091, sized by the aerial picture): a fenced yard for the refuse bins, open above, and beside it a small gabled
// shed, both on one concrete slab that stands clear of the gravel to the south.
const brown = '#857566', slab = '#b9b2a5', YARD = [106.6, 3026.4, 113.5, 3031.6];
const ring = ([x0, z0, x1, z1], out = 0) => [[x0 - out, z0 - out], [x1 + out, z0 - out], [x1 + out, z1 + out], [x0 - out, z1 + out]];
function binYard() {
  const [x0, z0, x1, z1] = YARD, far = group({ at: null }), near = group({ near: true }), t = .1;
  far.prism([[x0 - .3, z0 - .2], [120, z0 - .2], [120, z1 + .7], [x0 - .3, z1 + .7]], -1.6, -.5, slab, 'CONCRETE');
  for (const w of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0 + t, x0 + t, z1 - t], [x1 - t, z0 + t, x1, z1 - t]]) far.prism(ring(w), -.9, 2.3, brown, 'METAL');
  for (const w of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) near.prism(ring(w, .03), 2.24, 2.33, '#94867a', 'METAL');
  return { industrialSite: { district: 'street-view', model: 'bin-yard', floorAt: [x0, z1], step: 0, groups: [far.data(), near.data()] } };
}
missing.push([818711154, { id: -2127002, kind: 'shed', name: '', height: 2.3, ridge: 2.3, roof: 'flat', storeys: 1, front: 3.1416, poly: ring(YARD), style: { source: 'seen', wall: 'metal', wallColour: brown, roofColour: brown },
  fit: { streetReference: { street: 'Olive Street', camera: [91.3, 3060.24], views: [5091] } }, ...binYard() }, []]);
P = lot(117.25, 3029.1, 3.1416, 229.67, 229.2, 30);
missing.push([818711154, { id: -2127003, kind: 'shed', name: '', height: 2.75, ridge: 3.3, roof: 'gable', storeys: 1, front: 3.1416, ...P.outline([-2.45, -2.4], [2.45, -2.4], [2.45, 2.4], [-2.45, 2.4]) }, [[116.5, 3028.5, 4.1222, 3, 0]]]);
picture(5091, 'Olive Street', [91.3, 3060.24], [
  [-2127003, { parts: [P(-2.45, 2.45, -2.4, 2.4, 2.75, 3.3, 'gable', 'v', { minEave: 2.6 })], style: steel(brown, '#8c8176', '#6e6156'), fit: { ...inside(P.raise(.45, slab)), ...shop }, add: [] }],
]);

const pass = photoPass({ name: 'Batch A buildings (round six)', homes, light, gone });
/** The buildings the map lacks go in beside their neighbours, and the trees the scan made of them come out. */
export const dec27APass = { ...pass, finish(course) {
  pass.finish(course);
  const have = new Set((course?.buildings ?? []).map(b => b?.id)), trees = [];
  for (const [beside, building, crowns] of missing) {
    if (!have.has(beside) || have.has(building.id)) continue;
    course.buildings.push(building.industrialSite ? building : pass.fit(building)); trees.push(...crowns);
  }
  if (!trees.length) return;
  const old = course.photoTreeExclusions ?? [], keys = new Set(old.map(String));
  course.photoTreeExclusions = [...old, ...trees.filter(c => !keys.has(String(c)))];
} };
