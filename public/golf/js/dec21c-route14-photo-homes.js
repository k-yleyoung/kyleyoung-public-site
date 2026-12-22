// Round five: buildings along capture route 14, matched to the 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { lot, cover, cooler, louvre, along, level } from './dec21c-route11-photo-homes.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, front, side, disc, peakFace } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, Q, S, U;

// ================================================= Three big sheds the map calls houses, south of the tracks

P = lot(-377.73, 3688.65, 1.5533, 212.56, 212.56, 20);
picture(1525, 'Gilbert Street', [-319.22, 3719.5], [
  // Long pale blue-grey ribbed-steel shed, dark trim on its east end wall, two dark windows there; white panels down the
  // south side with two steel doors, three white sash windows and a dark strip of clerestory. A lower wing at the back.
  [829285725, {
    extra: { front: 1.5533, workshop: undefined }, maxDistance: 60, parts: [P(.7, 13.6, -22.8, 22.9, 5.1, 7.2, 'gable', 'v'), P(-13.9, .7, -22.6, -2.7, 3, 4.5, 'gable', 'u')], style: steel('#c6ced6', '#d3d8dc', '#454b52'),
    fit: { ...inside(base(.4)), ...shop, streetDetails: [side(P, 'left', .68, -2.7, 22.9, (g, f) => {
      for (const u of [12.5, 23.9]) { g.box(f, u - .06, .35, 1.12, 2.2, .05, .06, '#9aa1a8', 'PLAIN'); g.box(f, u, .38, 1, 2.1, .08, .05, '#d9dde0', 'PLAIN'); }
      for (const u of [15.3, 18.1, 21.1]) { g.box(f, u - .07, 1.78, .94, 1.6, .05, .06, '#eeeeea', 'PLAIN'); for (const y of [1.85, 2.62]) g.box(f, u, y, .8, .69, .07, .04, '#39444d', 'GLASS'); }
      g.box(f, .2, 4.2, 3.7, .7, .04, .05, '#54483f', 'PLAIN');
    })] },
    add: [.686, .87].map(u => glass('front', u, 1.7, 1.35, 1.35, '#e2e4e3', [2, 1])),
  }],
]);
P = lot(81.28, 3864.15, 6.2527, 212.41, 212.41, 20);
picture(5728, 'Graves Street', [105.85, 3789.5], [
  // Flat-roofed dark red brick warehouse behind the truck stop's sign: a blank north wall with one white-framed opening and
  // a small boarded one, wide dark doors between white posts at the near end of the east side, two roof fans at the front.
  [759264141, {
    extra: { front: 6.2527, workshop: undefined }, maxDistance: 60, parts: [P(-11.8, 11.8, -21.1, 21.1, 6.3, 6.3, 'flat', 'u')], style: brick('#8c4637', '#8b8478', '#7a4a3e'), fit: { ...inside(base(.15)), ...shop },
    add: [glass('front', .754, 1.9, .7, 1.5, '#d8d8d2', [2, 1]), glass('front', .559, .9, .8, 1.1, '#6d4a40'), overhead(.908, 3.6, 3.5, 'left', '#4a4744'), overhead(.799, 3.6, 3.5, 'left', '#4a4744'), ...[.855, .955, .751].map(u => boards('left', u - .004, u + .004, 0, 3.7, '#e4e4de', 'metal', { projection: .1 }))],
  }],
]);
P = lot(-9.82, 3902.42, 3.1071, 212.07, 212.07, 20);
picture(5655, 'Ramp to Hamilton', [18.77, 3962.68], [
  // Long red-brick dock building under a white metal roof: brick end wall on a concrete base with a patched-in square of
  // paler brick, rusty grey ribbed steel in the gable, white dock doors all down the east side with bumpers under them.
  [870747610, {
    extra: { front: 3.1071, workshop: undefined }, maxDistance: 60, parts: [P(-11.7, 10.5, -8.1, 42.8, 4.6, 7.4, 'gable', 'v'), P(-6.2, 6.7, -43.1, -8.1, 4.4, 6.6, 'gable', 'v')],
    style: { ...brick('#a5604f', '#e3e5e3', '#dfe1de'), roofMaterial: 'metal', metalPanelWidth: .42, wall2: { material: 'metal', colour: '#b9bdba', where: 'gables' } },
    fit: { ...inside(P.raise(.75, '#b3ab9b')), ...shop, streetDetails: [side(P, 'right', 10.52, -8.1, 42.8, (g, f) => {
      for (const [v, w, h] of [[41.3, 2.3, 2.6], [38.6, 2.4, 2.6], [35.7, 2.3, 2.6], [32.4, 3, 2.6], [28.4, 2, 2.6], [25.3, 1.8, 2.5], [22.4, 1.5, 2.1], [19.5, 1.5, 2.1], [16.5, 1.5, 2.1], [13.5, 1.5, 2.1], [10.6, 1.5, 2.1], [7.6, 1.5, 2.1], [4.7, 1.5, 2.1], [2.2, 1.5, 2.1]]) {
        const u = 42.8 - v - w / 2; g.box(f, u - .08, .92, w + .16, h + .1, .04, .05, '#6f5a50', 'PLAIN'); g.box(f, u, .95, w, h, .07, .05, '#ecedeb', 'METAL'); g.box(f, u + .1, .5, w - .2, .3, .3, .3, '#6b4a3c', 'WOOD', { back: true });
      }
      g.box(f, 41.6, .8, 8.6, 3.1, .03, .05, '#4b3f39', 'PLAIN'); for (let i = 0; i < 5; i++) g.box(f, 42 + i * 1.95, .3, .16, 4, .75, .16, '#6a6058', 'WOOD', { back: true });
    })] },
    add: [boards('front', .41, .581, .02, 3.82, '#a98272', 'brick', { projection: .03 })],
  }],
]);

// Buildings the map calls houses that are pictured from farther off than a house may be: their real kind is put right first.
const realKind = new Map([[829285725, 'industrial'], [759264141, 'industrial'], [870747610, 'industrial']]);
const pass = photoPass({ name: 'Route 14 homes (round five)', homes, light, gone });
export const dec21cRoute14Pass = { ...pass, fit: b => pass.fit(b?.kind === 'house' && realKind.has(b.id) ? { ...b, kind: realKind.get(b.id) } : b) };
