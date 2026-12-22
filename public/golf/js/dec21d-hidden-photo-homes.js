// Buildings whose own photo stop was written off as "hidden", but which a street picture does show: beside the target, across a
// car park, or further along the same street. Each was matched by the order of the buildings along the picture, by the roof in
// the 2023 aerial and by the 2020 LiDAR, whose heights agree with those measured in the pictures to about 20 cm.
// The Clay Street pictures date from May 2008; their roofs are the ones the aerial shows today.
import { group } from './north-washington-fronts.js';
import { photoPass, siding, brick, steelRoof, base, lights, overhead, man, vent, gableLight, sash, door, drain, porch, bush } from './photo-kit.js';
import { trim, none, plain, triple, pair, glass, shut, framed, boards, shop, inside, steel, lot, front, side } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: rows are [id, row]. `far` is the reach in metres for a camera across a lot or a wide road (photo-kit's guard).
const picture = (photo, street, camera, rows) => {
  for (const [id, row] of rows) homes.push([id, { street, camera, views: [photo], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
};
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
// A window, door or panel set on a wall that stands back from the outline: L's (u, v) in metres.
const on = (L, u, v, part) => ({ ...part, wallAt: L.world(u, v) });
const DARK = '#34393c';
// Wall details are drawn up from the ground in front of the wall; `dy` is how far the lot's datum, over which the picture was measured,
// lies above that ground.
const lifted = (dy, fill) => (g, f) => fill(g, { ...f, p: (u, y, d) => f.p(u, y + dy, d) });
let P;

// Lots the pictures show empty.
empty(330970783, 5046, 'mown lawn on the corner beyond the taupe house; bare ground in the 2023 aerial too', [-391.1, 1286.4]);
empty(51664005, 5309, 'open mown field behind a row of trees; the same in the 2023 aerial', [-561.7, 2237.9]);
empty(572000915, 5017, 'lawn between two rows of new cottages, whose slabs already cross the old outline in the 2023 aerial', [-402.5, 2239.8]);

// ================================================= Clay Street

P = lot(-494.57, 1822.82, 3.1538, 231.67, 231.77, 20);
picture(4628, 'Clay Street', [-482.11, 1842.09], [
  // White lap story-and-a-half: a steep dark roof sweeping down over the full front porch, a long shed dormer with black-shuttered
  // windows, tan balustrade.
  [629272749, {
    parts: [P(-5.3, 5.3, -4.9, 4.4, 3.2, 7.4, 'gable', 'u'), P(-4.6, 1.2, -7.4, -4.6, 2.5, 3.3, 'gable', 'v')],
    style: siding('#eceeec', '#5d6163', trim), fit: inside(base(.45, '#a8a49b', 'block')),
    add: [shut(pair(.27, 1.35, .75, 1.35), '#2d3032'), door(.485, '#6b4a3a', .3), shut(sash(.72, .9, null, .75, 1.35), '#2d3032'), sash(.12, .6, null, .8, 1.35, 'right'), sash(.5, .5, null, 1.2, .8, 'right'),
      ...[-3.33, -1.38, .57, 2.52].map(u => ({ kind: 'dormer', face: 'front', pos: P.world(u, 3.05), style: 'shed', w: 1.95, wallHeight: 1.4, windowWidth: .72, windowShutters: '#2d3032', roofColour: '#5d6163' })),
      porch(0, 1, 2.9, 'shed', 4, { roofRise: .75, colour: trim, postWidth: .16, railing: true, railColour: '#cbbfae', stepAt: .48, skirt: 'lattice', roofColour: '#5d6163' })],
    planting: [bush(.9, .9, .8, '#4f6a3a', 3.4)],
  }],
]);
P = lot(-515.91, 1820.51, 3.1180, 231.466, 231.6, 22);
picture(4628, 'Clay Street', [-482.11, 1842.09], [
  // White bungalow under pale grey shingles: a smaller gabled porch steps out to the left, dark shutters on every window.
  [835532518, {
    parts: [P(-4.1, 4.1, -6.4, 4.4, 3.4, 5.3, 'gable', 'v')], style: siding('#eceeed', '#8c9294', trim), fit: inside(base(.5, '#a8a49b', 'block')),
    add: [shut(sash(.84, .85, null, .8, 1.35), '#3a3336'), door(.45, '#eeeeea', .5), shut(sash(.18, .8, null, .8, 1.35), '#3a3336'),
      ...[.16, .52].map(u => shut(pair(u, 1.3, .8, 1.3, 'right'), '#3a3336')), sash(.8, .75, null, 1.1, .95, 'right'),
      porch(0, .7, 2.1, 'gable', 3, { roofRise: 1, gableSiding: true, colour: trim, postWidth: .16, railing: true, stepAt: .7, roofColour: '#8c9294' })],
    planting: [bush(.86, 1, .7, '#4f6a3a')],
  }],
]);
P = lot(-479.05, 1821.90, 3.1322, 231.527, 231.75, 21);
picture(4624, 'Clay Street', [-482.11, 1842.09], [
  // Long red-brick ranch, pale hipped roof with white eaves: green-black shutters, a recessed entry on one iron post, a white garage
  // door with three lights at the right end, a clipped hedge along the front.
  [217080209, {
    style: brick('#8a5a4b', '#9a968c', trim, { garage: none }), fit: base(.25),
    add: [shut(sash(.215, 1.05, null, .75, 1.3), '#2f3a38'), shut({ ...triple(.63, 1.95, .75, 1.3), frame: trim }, '#2f3a38'), door(.5, '#5d5148', .5), overhead(.875, 2.6, 2.05, 'front', '#ecebe4', { lights: 3 }), drain(.45),
      ...lights('left', [.3, .7], .9, .9, 1.1)],
    planting: [bush(.06, 1.9, 1.3, '#55683d'), bush(.17, 1.7, .7, '#4c6235'), bush(.27, 1.7, .7, '#4c6235'), bush(.37, 1.7, .75, '#4c6235'), bush(.45, 1.3, 1.35, '#4c6235'), bush(.73, .7, .45, '#8a8f3f')],
    driveway: P.drive(6.2, 5.2, 3),
  }],
]);
P = lot(-460.03, 1822.14, 3.1263, 231.8, 231.85, 21);
picture(4624, 'Clay Street', [-482.11, 1842.09], [
  // Yellow lap two-storey with its gable to the street: a tall brick chimney climbing the front beside the ridge, and a steep little
  // gabled entry at its left with a brown door.
  [241526987, {
    storeys: 2, parts: [P(-5.9, 3.6, -5.6, 5.3, 5.3, 7.7, 'gable', 'v'), P(3.5, 6.4, -5.4, 4.8, 2.7, 3.5, 'gable', 'v'), P(-4.9, -1.9, 3.6, 7, 2.7, 4.6, 'gable', 'v', { annex: true })],
    style: siding('#e2d6a4', '#6d7274', '#ece6cf'), fit: inside(base(.35, '#8f7a6c', 'brick')),
    add: [on(P, -3.4, 7, door(.21, '#8a5a3c', .3)), { ...P.chimney(-.55, 5.4, 8.6, '#7d5548', 1.05, .6), base: 231.7 }, sash(.12, .75, null, 1, 1.4, 'left'), ...[.3, .72].map(u => sash(u, .75, null, 3.65, 1.25, 'left')), sash(.66, .8, null, 1, 1.4, 'left'), sash(.52, .8, null, 1, 1.4), sash(.84, .9, null, .9, 1.2)],
    planting: [bush(.5, 1.8, 1.9, '#5a7040', 1.3), bush(.68, 2, 2.2, '#4f6638', 1.4)],
  }],
]);
P = lot(-498.99, 1865.94, 6.2534, 232.998, 233.2, 21);
picture(4627, 'Clay Street', [-482.11, 1842.09], [
  // White lap cottage, dark grey roof, its gable to the street: a wide lower gabled porch over a clipped hedge, tall narrow windows
  // down the drive side.
  [451611916, {
    parts: [P(-3.85, 3.85, -7.2, 6.1, 3, 4.9, 'gable', 'v'), P(-3.4, 3, -8.4, -7.1, 2.4, 2.9, 'flat')], style: siding('#edf0ee', '#565b5e', trim), fit: inside(base(.4, '#a8a49b', 'block')),
    add: [door(.45, '#d9d7d0', .5), sash(.2, .8, null, .7, 1.45), sash(.78, .85, null, .7, 1.45), ...[.2, .53, .8].map(u => sash(u, .6, null, .75, 1.65, 'left')), P.chimney(0, -3.6, 5.7, '#83503f', .55, .55),
      porch(.1, 1, 2.3, 'gable', 3, { roofRise: 1.05, gableSiding: true, colour: trim, postWidth: .15, stepAt: .5, roofColour: '#565b5e' })],
    planting: [bush(.12, 1.6, .95, '#465c33', 2.7), bush(.32, 1.7, 1, '#465c33', 2.7), bush(.75, 1.7, .95, '#465c33', 2.7), bush(.94, 1.5, .9, '#465c33', 2.7)],
  }],
]);
P = lot(-441.04, 1822.42, 3.1660, 231.68, 231.9, 21);
picture(4625, 'Clay Street', [-482.11, 1842.09], [
  // White lap house in two wings: a steep gable to the street with one tall window at the left, the long side of the other wing with a
  // porch on slim posts beside it.
  [548341649, {
    parts: [P(-6.3, -1.7, -4.9, 5.2, 3.7, 6.3, 'gable', 'v'), P(-1.8, 6.1, -7.2, 4.7, 3.5, 6.3, 'gable', 'u'), P(2.6, 6.1, .5, 6.6, 3.5, 5.6, 'gable', 'v')], style: siding('#eceeec', '#6b6f70', trim), fit: inside(base(.4, '#a8a49b', 'block')),
    add: [on(P, -4, 5.2, sash(.18, .8, null, .75, 1.7)), on(P, .6, 4.7, door(.54, '#6d5a4b', .4)), on(P, 4.35, 6.6, sash(.86, .85, null, .8, 1.6)), ...[.35, .7].map(u => sash(u, .75, null, .8, 1.4, 'left')),
      porch(.38, .71, 1.8, 'shed', 2, { roofRise: .7, colour: trim, postWidth: .13, stepAt: .4, roofColour: '#6b6f70' })],
  }],
]);
P = lot(-462.53, 1865.73, 6.2590, 233.164, 233.3, 22);
picture(4626, 'Clay Street', [-482.11, 1842.09], [
  // Pale grey clapboard house under a steep hipped roof with a brick chimney at its peak: a deep porch across the front with a solid
  // boarded rail and square white posts.
  [60642391, {
    parts: [P(-3.9, 3.9, -7.1, 5, 3.6, 7, 'hip', 'v')], style: siding('#d9dcda', '#63696a', trim), fit: inside(base(.45, '#a19c92', 'block')),
    add: [door(.45, '#6b4a3a', .5), sash(.18, .85, null, .75, 1.5), sash(.8, .85, null, .75, 1.5), sash(.16, .9, null, .75, 1.55, 'left'), man(.45, 'left', '#8d8f8c', .85), sash(.72, .6, null, 1.3, .9, 'left'), P.chimney(.3, -1, 7.9, '#7b4a3c', .6, .6),
      porch(0, 1, 2.2, 'hip', 3, { roofRise: .8, colour: trim, postWidth: .2, railing: true, solidRail: true, stepAt: .5, roofColour: '#63696a' })],
  }],
]);
P = lot(-480.58, 1865.45, 6.2497, 233.112, 233.3, 21);
picture(4626, 'Clay Street', [-482.11, 1842.09], [
  // Cream lap cottage: a glazed porch in white sashes fills most of the front, white storm door up three wooden steps.
  [761782064, {
    parts: [P(-4.1, 4.1, -6.4, 4.3, 2.8, 5.3, 'gable', 'u'), P(-4.1, 2.4, 4.3, 6.35, 2.55, 3.2, 'shed', 'u', { annex: true, eaves: [3.2, 2.55] })], style: siding('#e4dfce', '#5b6062', trim), fit: inside(base(.4, '#a19c92', 'block')),
    add: [sash(.9, .8, null, .8, 1.3), ...[.3, .7].map(u => sash(u, .75, null, .8, 1.3, 'left')), ...[.3, .7].map(u => sash(u, .75, null, .8, 1.3, 'right')),
      ...[.13, .33, .5].map(u => on(P, -4.1 + 8.2 * u, 6.35, { ...sash(u, 1.15, null, .8, 1.15), frame: trim })), on(P, 1.6, 6.35, door(.69, '#eeeeea', .5))],
  }],
]);

// ================================================= Dickinson Street

P = lot(-378.80, 1893.19, 4.7319, 235.327, 235.45, 22);
picture(4599, 'Dickinson Street', [-403.72, 1901.94], [
  // Cream-white lap bungalow: a broad low gable on brackets faces the street, a wide window under a swept awning hood, the entry set back
  // in the left corner, a flat-roofed garage with a white balustrade on top behind the right side (in the 2023 aerial, not on the map).
  [141578844, {
    parts: [P(-5.2, 5.2, -9.4, 9.3, 2.85, 4.6, 'gable', 'v'), P(4.4, 9.2, -11.7, -2.95, 3, 3, 'flat', 'u', { annex: true, roofColour: '#e6e6e2' })], style: siding('#eeeade', '#b39a80', trim),
    fit: { ...base(.3, '#c9c4b8', 'concrete'), streetDetails: [front(P, 5.2, 9.2, -2.95, (g, f) => {
      g.quad(f, .05, .05, 2.6, 2.05, .05, '#f1efe8', 'SECTIONAL_GARAGE').box(f, 0, 3.32, f.L, .07, .06, .07, '#f1efe8', 'PLAIN', { back: true, bottom: true });
      for (let u = .02; u < f.L; u += .22) g.quad(f, u, 2.95, .07, .37, .03, '#f1efe8');
    })] },
    add: [{ ...framed(triple(.448, 3.4, .85, 1.1), '#d9d3c4'), awning: { colour: '#f0eee6', stripe: '#f0eee6' } }, boards('front', 0, .173, .05, 2.45, '#d6cfbd', 'siding'), door(.137, '#8d7a63', .5), glass('front', .058, .8, 1.35, .7, '#d9d3c4', [2, 1]),
      ...[.1, .27, .45].map((u, i) => framed(sash(u, .75, null, i > 1 ? 1.2 : .85, i > 1 ? .9 : 1.4, 'right'), trim)), P.chimney(4.1, 1.5, 4.4, '#d8d6d0', .25, .25)],
    planting: [bush(.145, 2.9, 1.5, '#5b7a3c', 3), bush(.02, 1.4, 1, '#6f8a4a', 2)],
    driveway: P.drive(7.2, -3.6, 3),
  }],
]);

// ================================================= Downtown and Washington Street

// Shop bays between brick piers: dark glass set into the wall every `step` metres.
const bays = (g, f, u0, u1, step, pier, y0, y1, glassColour = DARK) => { for (let u = u0; u + step - pier <= u1 + .01; u += step) g.quad(f, u, y0, step - pier, y1 - y0, .04, glassColour, 'GLASS'); };

P = lot(185.90, 1214.40, 4.7040, 237.46, 237.6, 20);
picture(5171, 'North Washington Street', [136.98, 1292.51], [
  // Long one-storey row of offices: brown brick piers between dark glass, a deep tan steel fascia the whole length, white roof.
  [956, {
    maxDistance: 66, parts: [P(-35.8, 35.8, -7.1, 7.1, 3.4, 3.4, 'flat')], style: brick('#77604f', '#ecebe6', '#a99c88', { roofMaterial: 'membrane' }), extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -35.8, 35.8, 7.12, (g, f) => {
      g.box(f, -.2, 2.45, f.L + .4, 1.05, 1.5, 1.5, '#a99c88', 'METAL', { bottom: true });
      bays(g, f, 1.2, f.L - 1, 4.4, 1.5, .1, 2.42);
    }), { ...front(P, -35.8, 35.8, 7.12, (g, f) => { for (let u = 3.9; u < f.L - 2; u += 8.8) g.quad(f, u, .15, .07, 2.2, .06, '#8b8c8a').quad(f, u - 1.05, .15, .07, 2.2, .06, '#8b8c8a'); g.quad(f, 44, 1.1, 1.4, .95, .07, '#e7e5dd').quad(f, 40.5, 2.78, 2.2, .34, 1.52, '#5b564e'); }) }] },
    add: [],
  }],
]);

P = lot(311.30, 1511.38, 1.5653, 240.898, 240.95, 20);
picture(4769, 'West Calhoun Street', [376.71, 1546.30], [
  // Old brick warehouse on the corner: a stepped parapet on Calhoun Street, a white metal eave the length of the side, and pale
  // boarded windows with arched heads between two doors. White steel roofs behind it.
  [317086958, {
    maxDistance: 56, storeys: 1,
    parts: [P(-27.6, -7.8, .2, 17, 4.9, 4.9, 'flat', 'u', { roofColour: '#e4e4e0' }), P(-7.8, 9, .2, 17, 4.9, 4.9, 'flat', 'u', { roofColour: '#e9e9e6' }), P(-27.6, 9, -17, .2, 4.8, 6.2, 'gable', 'u', { roofColour: '#dfe3e3' }), P(9, 27.8, -17, 17, 6.3, 6.3, 'flat', 'u', { roofColour: '#e4e4de' })],
    style: brick('#7f5147', '#e4e4de', '#e8e8e6', { roofMaterial: 'metal' }), extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -27.6, -7.8, 17.02, lifted(.57, (g, f) => {
      g.face([f.p(1.4, 4.85, .06), f.p(f.L, 4.85, .06), f.p(f.L, 4.5, .55), f.p(1.4, 4.5, .55)], '#eceded', 'METAL').box(f, 0, 4.9, 1.2, .75, 0, .4, '#7f5147', 'BRICK', { back: true }).box(f, 1.2, 4.9, f.L - 1.2, .3, 0, .3, '#7f5147', 'BRICK', { back: true });
      for (const [u, w, y0, y1] of [[1, 1, .95, 2.75], [4.2, 1, .95, 2.75], [6.9, 1, .1, 2.8], [9.9, 1, .95, 2.75], [12.9, 1, .95, 2.75], [15.8, 1, .95, 2.75], [18.3, 1.1, .1, 2.8]]) {
        g.quad(f, u, y0, w, y1 - y0, .04, '#d9d6d2').face([f.p(u, y1, .04), f.p(u + w, y1, .04), f.p(u + w * .8, y1 + .2, .04), f.p(u + w * .2, y1 + .2, .04)], '#d9d6d2');
        if (y0 > .5) g.quad(f, u - .08, y0 - .14, w + .16, .14, .09, '#cfc9c1', 'CONCRETE');
        else g.box(f, u - .25, -.7, w + .5, .8, 1.1, 1.1, '#bdb8ae', 'CONCRETE');
      }
    })), side(P, 'left', -27.62, .2, 17, lifted(.51, (g, f) => { for (const [a, b, h] of [[0, 4.4, .55], [4.4, 12.4, 1.2], [12.4, 16.8, .75]]) g.box(f, a, 4.9, b - a, h, 0, .35, '#7f5147', 'BRICK', { back: true }); }), {})] },
    add: [],
  }],
]);
P = lot(311.61, 1577.06, 1.5681, 240.889, 240.95, 20);
picture(4769, 'West Calhoun Street', [376.71, 1546.30], [
  // The grey-painted grocery: a stepped parapet over a long red awning, dark shop windows framed in red, and a plain wall running south.
  // Of the name over the awning only the end shows past another shop's sign, so only GROCERY is lettered.
  [125468624, {
    maxDistance: 58, storeys: 1,
    parts: [P(-18, -.3, -16.9, 16.9, 4.3, 4.3, 'flat', 'u', { roofColour: '#cfc8b8' }), P(-.3, 18, -16.9, -5.2, 5, 5, 'flat', 'u', { roofColour: '#3f4447' }), P(-.3, 18, -5.2, 16.9, 4.6, 4.6, 'flat', 'u', { roofColour: '#99a0a5' })],
    style: brick('#868a92', '#cfc8b8', '#6d727a', { roofMaterial: 'membrane', wall: 'block' }), extra: { workshop: null },
    fit: { ...inside(base(.08)), ...shop, noSign: true, streetDetails: [front(P, -.3, 18, 16.92, lifted(.6, (g, f) => {
      const grey = '#868a92', red = '#a2394a';
      for (const [a, b, y0, y1] of [[6.1, 15.5, 5, 5.55], [8.9, 12.7, 5.55, 6.05]]) g.box(f, a, y0, b - a, y1 - y0, .02, .35, grey, 'BLOCK', { back: true });
      g.box(f, 9.4, -.75, 2.1, .85, 1.1, 1.1, '#bdb8ae', 'CONCRETE');
      g.face([f.p(4, 3.3, .05), f.p(17, 3.3, .05), f.p(17, 2.35, 1.3), f.p(4, 2.35, 1.3)], red, 'FABRIC').quad(f, 4, 2.05, 13, .3, 1.3, red, 'FABRIC');
      g.quad(f, 4.3, .55, 4.4, 1.65, .03, red).quad(f, 4.4, .65, 4.2, 1.45, .05, DARK, 'GLASS').quad(f, 12.2, .55, 4.2, 1.65, .03, red).quad(f, 12.3, .65, 4, 1.45, .05, DARK, 'GLASS').quad(f, 9.6, .08, 1.7, 2.2, .03, red).quad(f, 9.7, .12, 1.5, 2.05, .05, DARK, 'GLASS');
      g.label(f, 11.8, 3.6, 4.8, .65, .06, 'GROCERY', '#eceae4');
    })), front(P, -18, -.3, 16.92, (g, f) => { g.quad(f, 4.2, .1, 1, 2.1, .03, '#5f636a'); })] },
    add: [],
  }],
]);
P = lot(106.70, 1970.23, 1.5710, 236.711, 236.9, 30);
picture(4610, 'North Washington Street', [149.91, 1901.51], [
  // Shopping row end-on to the street: brown board fascias over brick and glass shopfronts, and a taller pale steel gable with a
  // glazed strip under its eaves across the middle.
  [806135876, {
    maxDistance: 70, parts: [P(-24.6, -4.6, -7, 6.9, 4.05, 4.95, 'gable', 'u', { roofColour: '#e6e6e3' }), P(1.8, 24.6, -7, 7, 4.05, 4.95, 'gable', 'u', { roofColour: '#a8adad' }), P(-4.6, 1.8, -7, 5.1, 5.3, 6.9, 'gable', 'v', { roofColour: '#c1c6bf' })],
    style: steelRoof(brick('#8a6d59', '#c9ccc8', '#6f5d4d')), extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [...[[-24.6, -2.8], [1.5, 24.6]].map(([a, b]) => front(P, a, b, 6.98, (g, f) => {
      g.box(f, 0, 2.75, f.L, 1.35, 1.6, 1.6, '#75624f', 'WOOD', { bottom: true });
      bays(g, f, .7, f.L - .4, 4.1, 1.1, .25, 2.6);
    })), front(P, -4.6, 1.8, 5.14, (g, f) => { g.quad(f, 0, 4.1, f.L, 1.1, .03, DARK, 'GLASS').quad(f, 0, 3.75, f.L, .4, .06, '#6f5d4d', 'WOOD').quad(f, 2.2, .1, 3.7, 2.6, .04, DARK, 'GLASS'); for (let u = 0; u <= f.L; u += 1.06) g.quad(f, u, 4.1, .08, 1.1, .05, '#c9ccc8', 'METAL'); })] },
    add: [],
  }],
]);

// ================================================= The brick church on Locust Street

P = lot(202.51, 2192.24, 6.2741, 238.813, 239.0, 30);
picture(5180, 'Locust Street', [244.35, 2118.02], [
  // Red-brick church: the sanctuary's gable to the north with slate-blue steel roof, tall windows between cream panels, a cream canopy on
  // the steps; a flat-roofed two-storey block behind its left side, and the pale blue steel hall over a low brick wing at the right.
  [418936353, {
    maxDistance: 60, storeys: 1,
    parts: [P(-26.4, -11.1, 5.8, 25.8, 5.4, 9.9, 'gable', 'v', { roofColour: '#3a4a59' }), P(-33.4, -2.4, -10.8, 6.2, 6.7, 6.7, 'flat', 'u', { roofColour: '#e6e4de' }), P(-11.1, 4, 1.6, 8.9, 3.7, 3.7, 'flat', 'u', { roofColour: '#c3c8cb' }), P(-4.4, 33.4, 4.9, 12.5, 3.6, 3.6, 'flat', 'u', { roofColour: '#c3c8cb' }), P(4, 33.4, -25.8, 5, 6.7, 10, 'gable', 'v', { roofColour: '#37475a' })],
    style: steelRoof(brick('#93513f', '#37475a', '#3c4b58')),
    fit: { ...inside(base(.2)), ...shop, noSign: true, streetDetails: [front(P, -26.4, -11.1, 25.84, (g, f) => {
      const cream = '#d5cdb9', c = f.L / 2;
      for (const s of [-1, 1]) {
        const at = (a, b) => s < 0 ? [c - b, b - a] : [c + a, b - a];
        const [u1, w1] = at(1.05, 2.05), [u2, w2] = at(2.05, 3.15), [u3, w3] = at(3.15, 4.15);
        g.quad(f, u1, 3.4, w1, 4.1, .04, DARK, 'GLASS').quad(f, u2, 3.2, w2, 4.8, .05, cream, 'STUCCO').quad(f, u3, 3.9, w3, 2.6, .04, DARK, 'GLASS').quad(f, u3, .75, w3, 1.6, .04, DARK, 'GLASS').quad(f, u2, .2, w2, 2.6, .05, cream, 'STUCCO');
      }
      g.box(f, c - .95, 0, 1.9, 9.3, .18, .4, '#93513f', 'BRICK', { back: true }).box(f, c - 1, 9.3, 2, .18, .22, .5, '#d5cdb9', 'STUCCO', { back: true });
      g.box(f, c - 2.6, 2.75, 5.2, .35, 1.7, 1.7, '#e3ddce', 'STUCCO', { bottom: true }).quad(f, c - 1.2, .2, 2.4, 2.4, .2, DARK, 'GLASS');
      for (const u of [c - 2.4, c + 2.2]) g.box(f, u, .1, .2, 2.65, 1.6, .2, '#e3ddce', 'STUCCO', { back: true });
      g.box(f, c - 3, -.3, 6, .45, 2.4, 2.4, '#c9c4b9', 'CONCRETE');
    }), front(P, 4, 33.4, 5.04, lifted(.24, (g, f) => { g.quad(f, 0, 3.6, f.L, 3.1, .03, '#bccadb', 'METAL').quad(f, 0, 3.6, f.L, .25, .06, '#3a4a5c', 'METAL').face([f.p(0, 6.7, .03), f.p(f.L, 6.7, .03), f.p(f.L / 2, 9.8, .03)], '#bccadb', 'METAL', f.n); })),
    front(P, -4.4, 33.4, 12.54, lifted(.27, (g, f) => { for (let u = 11; u < f.L - 1; u += 2.75) g.quad(f, u, 1, .5, 1.5, .04, DARK, 'GLASS'); g.quad(f, .6, -.2, 7.4, 2.9, .04, '#2c3134').box(f, 0, 3.15, f.L, .4, .12, .2, '#d9d8d1', 'METAL', { back: true }); })),
    side(P, 'left', -26.44, 6.2, 25.8, (g, f) => { for (let u = 7.6; u < f.L - 1; u += 2.9) g.quad(f, u, 1, .9, 3.4, .04, DARK, 'GLASS'); g.quad(f, .3, .1, 4.4, 2.5, .04, '#2c3134').box(f, 0, 2.9, 5, .3, 1.4, 1.4, '#e3ddce', 'STUCCO', { bottom: true }); })] },
    add: [],
  }],
]);

// ================================================= South: works, sheds and halls

P = lot(951.00, 3040.18, 4.6979, 234.186, 234.3, 24);
picture(5310, 'Harvester Road', [926.30, 3114.61], [
  // White steel hall under a green steel roof, its broad low gable to the south: a small gabled entry with a dark glass door, a framed
  // notice board, two more low wings on the back.
  [775221644, {
    maxDistance: 66, storeys: 1,
    parts: [P(-24.8, 22.8, -8.2, 15.8, 3.7, 7.7, 'gable', 'u'), P(20.5, 24.8, 2, 7.1, 2.5, 3.8, 'gable', 'u'), P(-24.8, -19.6, -15.8, -7.8, 2.7, 3.3, 'gable', 'v'), P(-10.4, -5.3, -15.8, -7.8, 2.7, 3.3, 'gable', 'v'), P(1.7, 9.4, -12.7, -5, 2.7, 3.3, 'gable', 'v')],
    style: steel('#e9eceb', '#3f7d68', '#3f7d68'), extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [side(P, 'right', 24.84, 2, 7.1, (g, f) => { g.quad(f, 1.85, .1, 1.25, 2.15, .03, '#8b9a98').quad(f, 1.93, .15, 1.08, 2.02, .05, DARK, 'GLASS'); }),
      side(P, 'right', 22.84, -8.2, 15.8, (g, f) => { g.box(f, 4, 1.65, 2.4, 1.3, .06, .06, '#7f8a88').quad(f, 4.1, 1.75, 2.2, 1.1, .07, '#e9e9e2').quad(f, 4.4, 2, .9, .55, .08, '#6c706d').quad(f, 5.45, 2.3, .65, .1, .08, '#6c706d').quad(f, 5.45, 2.05, .65, .1, .08, '#6c706d').quad(f, .7, .1, .45, .85, .1, '#5d6361', 'METAL').quad(f, 11.6, 5.3, .35, .6, .1, '#c4c8c6', 'METAL'); g.box(f, 1.3, 0, .95, .8, .95, .8, '#5f6668', 'METAL', { back: true }).box(f, 21, 0, .95, .8, .95, .8, '#5f6668', 'METAL', { back: true }); })] },
    planting: [bush(.02, 1.6, 1.5, '#4f7040'), { ...bush(.93, 1.5, 1.6, '#4f7040'), face: 'right' }],
    add: [],
  }],
]);

P = lot(1389.43, 3001.48, 6.2607, 230.542, 230.6, 24);
picture(5333, 'East Ryan Lane', [1329.05, 2963.05], [
  // Big plain warehouse in pale grey ribbed steel, not a window in it: two brown doors in the long west wall and downspouts along the north.
  [238401379, {
    from: 'house', kind: 'industrial', maxDistance: 60, storeys: 1,
    parts: [P(-24.7, 24.7, -27.5, 27.4, 7, 7, 'flat')], style: steel('#bcc0bc', '#a9adab', '#8b908e'), extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [side(P, 'right', 24.72, -27.5, 27.4, (g, f) => { for (const [u, w] of [[20.5, .95], [25.2, 1.9], [43.5, .95]]) g.quad(f, u, .05, w, 2.15, .05, '#7d6f5c', 'METAL'); g.quad(f, 28.5, .05, .95, 2.15, .05, '#7d6f5c', 'METAL').quad(f, 0, 6.35, f.L, .22, .05, '#8b908e', 'METAL'); }),
      front(P, -24.7, 24.7, 27.42, (g, f) => { for (let u = 8; u < f.L; u += 8.2) g.box(f, u, .1, .14, 6.4, .14, .14, '#6f7573', 'METAL'); g.quad(f, 44.5, .05, .95, 2.15, .05, '#7d6f5c', 'METAL').quad(f, 0, 6.35, f.L, .22, .05, '#8b908e', 'METAL'); })] },
    add: [],
  }],
]);

P = lot(121.04, 3345.02, 4.7070, 222.716, 222.9, 24);
picture(5187, 'Graves Street', [102.19, 3272.80], [
  // Low tan steel offices, long side to the parking: brown edge trim, doors and small windows down the front, a row of grey rooftop units.
  [803554956, {
    maxDistance: 60, storeys: 1,
    parts: [P(-29.5, 29.5, -5.8, 5.8, 4, 4, 'flat')], style: { ...steel('#b6a58e', '#a9aeaf', '#5d4f43'), roofMaterial: 'membrane' }, extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -29.5, 29.5, 5.82, (g, f) => {
      g.quad(f, 0, 3.55, f.L, .2, .06, '#5d4f43', 'METAL').quad(f, 0, 0, .16, 3.55, .06, '#5d4f43', 'METAL');
      for (const u of [1.6, 14.5, 27.5, 41]) g.quad(f, u, .1, .95, 2.1, .04, '#e6e4dc');
      for (const u of [8.5, 20.5, 34, 47, 53]) g.quad(f, u, 1, 1.2, 1.1, .04, '#6d6257').quad(f, u + .08, 1.08, 1.04, .94, .05, DARK, 'GLASS');
      g.quad(f, 10.8, 2.6, .8, .6, .1, '#8d8f8d', 'METAL');
    }), side(P, 'left', -29.52, -5.8, 5.8, (g, f) => { g.quad(f, 0, 3.3, f.L, .2, .06, '#5d4f43', 'METAL').quad(f, f.L - .16, 0, .16, 3.3, .06, '#5d4f43', 'METAL'); }),
    front(P, -29.5, 29.5, 2, lifted(-.25, (g, f) => { for (const u of [3.2, 11, 13.6, 17.4, 21, 34, 46]) g.box(f, u, 4.45, 1.9, 1, 0, 1.4, '#b9b8ac', 'METAL', { back: true }); }))] },
    add: [],
  }],
]);

P = lot(962.73, 3653.97, 4.6980, 229.875, 229.95, 24);
picture(5148, 'Harvester Road', [931.90, 3718.28], [
  // Tan ribbed steel shed behind the green-roofed offices: white roof, a tall white sliding door in the middle of its gable.
  [324568306, {
    maxDistance: 66, parts: [P(-7.6, 7.6, -18, 18, 4.1, 5.5, 'gable', 'v')], style: steel('#cdb99c', '#e4e6e5', '#c6b291'), extra: { workshop: null },
    fit: { ...inside(base(.05)), ...shop, noSign: true }, add: [overhead(.47, 3.4, 4, 'front', '#eceeed'), man(.15, 'front', '#8d7f6b')],
  }],
]);

P = lot(1701.50, 3644.00, Math.PI, 221.84, 224.0, 40);
picture(5346, 'Industrial Road', [1629.91, 3731.95], [
  // Big steel plant in pale grey-cream ribbed panels: a tall white-roofed west half with an open loading door, a man door and a dock on
  // its south wall, a wing sloping down beside the dock, and the lower grey-roofed east half with its rooftop units. No LiDAR covers it:
  // the heights are measured in the picture on the south wall (8.9 and 6.4 m over the yard).
  // Two orange containers stand by the wall in the picture and in the 2024 aerial alike.
  [1465172214, {
    maxDistance: 70, kind: 'industrial', storeys: 1,
    parts: [P(-61.2, -.4, -38.4, 37.4, 9.9, 9.9, 'flat', 'u', { roofColour: '#ecedeb' }), P(-.4, 61.2, -38.4, 38.1, 7.4, 7.4, 'flat', 'u', { roofColour: '#b3b1af' }), P(-17.2, -.4, 37.4, 48.4, 8.8, 8.8, 'flat', 'u', { annex: true, roofColour: '#ecedeb' })],
    style: steel('#d6d6cb', '#ecedeb', '#c3c3b8'), extra: { workshop: null, front: 3.1369 }, // the walls run square to the compass; the mapped front was 11 degrees off
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -61.2, -17.2, 37.42, (g, f) => {
      g.quad(f, 14.7, 0, 4.4, 3.85, .05, '#25282a').quad(f, 14.5, 3.85, 4.8, .2, .07, '#c3c3b8', 'METAL').quad(f, 32.6, .05, .95, 2.1, .05, '#efeeea');
      g.quad(f, 35.6, 1.1, 2.9, 2.6, .05, '#25282a').box(f, 35.3, 3.7, 3.5, .3, .5, .5, '#3a3d40', 'METAL', { bottom: true });
      for (const [u, c] of [[6.4, '#b5573f'], [20.6, '#a94f39']]) g.box(f, u, 0, 6.1, 2.6, 5, 2.4, c, 'ROLL_UP', { back: true });
      for (const u of [19.4, 27.6]) g.quad(f, u, 0, .16, 8.7, .06, '#b9b9ae', 'METAL');
      g.quad(f, 0, 8.55, f.L, .22, .08, '#c3c3b8', 'METAL');
    }), front(P, -61.2, 61.2, 0, (g, f) => {
      for (const [u, d, w] of [[14.6, 21, 2.6], [39.6, 21, 2.6], [39.6, -9, 2.6], [14.6, -9, 2.6], [44.4, -26, 3]]) g.box(f, u, 9, w, 1.3, d, 1.8, '#b9bbba', 'METAL', { back: true });
      for (const [u, d, w] of [[74, -20, 4], [92, -18, 4], [92, 3, 4], [92, 21, 4], [110, 21, 4], [67.5, -15, 2.6], [67.5, 1, 2.6]]) g.box(f, u, 6.5, w, 1.5, d, 2.6, '#c6c1b6', 'METAL', { back: true });
    })] },
    add: [],
  }],
]);

// White steel quonset on a concrete kerb. The house builder has no barrel roof, so it is drawn face by face.
function quonset(id, [cx, cz], angle, half, reach, spring, crown, skin, floorAt) {
  const world = (l, t, y) => [cx + l * Math.cos(angle) - t * Math.sin(angle), y, cz + l * Math.sin(angle) + t * Math.cos(angle)];
  const shell = (g, n) => {
    const arc = Array.from({ length: n + 1 }, (_, i) => [-half * Math.cos(Math.PI * i / n), spring + (crown - spring) * Math.sin(Math.PI * i / n)]);
    for (let i = 0; i < n; i++) {
      const [ta, ya] = arc[i], [tb, yb] = arc[i + 1], a = Math.PI * (i + .5) / n, out = world(0, -Math.cos(a), Math.sin(a)), o = world(0, 0, 0);
      g.face([world(-reach, ta, ya), world(reach, ta, ya), world(reach, tb, yb), world(-reach, tb, yb)], skin, 'ROLL_UP', out.map((v, k) => v - o[k]));
    }
    for (const s of [-1, 1]) {
      const n0 = world(s, 0, 0), o = world(0, 0, 0), n3 = n0.map((v, k) => v - o[k]);
      g.face([world(s * reach, -half, -.5), ...arc.map(([t, y]) => world(s * reach, t, y)), world(s * reach, half, -.5)], '#d5d9d9', 'METAL', n3);
      const across = world(0, s, 0).map((v, k) => v - o[k]);
      g.face([world(-reach, s * (half + .06), -.5), world(reach, s * (half + .06), -.5), world(reach, s * (half + .06), spring), world(-reach, s * (half + .06), spring)], '#c4c0b7', 'CONCRETE', across);
    }
    return g;
  };
  const near = shell(group({ near: true }), 16), far = shell(group({ far: true }), 6);
  // A pair of sliding doors in the west end.
  const n = world(-1, 0, 0).map((v, k) => v - world(0, 0, 0)[k]), door = (t0, t1, c, d) => near.face([[t0, 0], [t1, 0], [t1, 4], [t0, 4]].map(([t, y]) => world(-reach - d, t, y)), c, 'METAL', n);
  door(-2.6, -.03, '#c3c8c9', .05); door(.03, 2.6, '#c3c8c9', .05);
  return { height: 4.2, ridge: crown, industrialSite: { district: 'street-view', model: 'dec21d-hidden-' + id, floorAt, step: .05, groups: [near.data(), far.data()] } };
}
light.push([1022702077, { street: 'Waterworks Road', camera: [-383.53, 2749.27], views: [5331], from: 'house', kind: 'industrial',
  style: { ...steel('#dfe2e2', '#e3e6e6', '#d5d9d9'), condition: 'good', garage: none, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' }, form: 'commercial', roof: 'gable' },
  extra: quonset(1022702077, [-432.79, 2699.11], 2.7310 + Math.PI, 7.35, 25.9, .35, 6.5, '#e3e6e6', [-420, 2712]) }]);

// ================================================= Stops of capture route 16 whose own house was not built yet

P = lot(-196.74, 1332.76, 3.123, 239.873, 239.87, 20);
picture(5932, 'West Polk Street', [-189.81, 1353.71], [
  // Cream craftsman bungalow: a white-framed gable on brick piers over the right two thirds of the front, brick-walled steps up to it,
  // a white balustrade with a second band below, a smaller bracketed gable on the left.
  [265524031, {
    parts: [P(-5, 5, -8.2, 5.2, 4.1, 6.6, 'gable', 'v'), P(-5, -.9, 3, 5.8, 4.1, 5.9, 'gable', 'v')],
    style: siding('#e9dda9', '#878b8c', trim), fit: inside(P.raise(1.3, '#8c4a3a', 'brick')),
    add: [sash(.15, .8, null, .85, 1.55), door(.5, '#5d3226', .3), sash(.645, .95, null, 1, 1.35), sash(.82, .95, null, 1, 1.35), vent(.5, 4.35, 'front', .4, .5), sash(.2, .8, null, 1, 1.3, 'right'), sash(.55, .8, null, 1, 1.3, 'right'), sash(.3, .8, null, 1, 1.3, 'left'), sash(.68, .8, null, 1, 1.3, 'left'),
      porch(.39, .995, 2.9, 'gable', 2, { roofRise: 1.35, gableSiding: true, gableColour: '#e9dda9', colour: trim, trim, postWidth: .5, postColour: '#94483a', postTrim: false, railing: [.45, 1], stepAt: .26, treadWidth: 1.4, concreteColour: '#8f8a82', skirtColour: '#8c4a3a', roofColour: '#878b8c', postBase: { colour: '#94483a', material: 'brick', width: .72, height: .95, toGrade: true } })],
    planting: [bush(.3, 1.6, 1.2, '#46652f', 3.6), bush(.93, 1.7, 1.2, '#4e7032', 4.4)],
  }],
]);

P = lot(-736.12, 1996.81, 4.706, 233.016, 233.03, 24);
picture(5934, 'Woodrow Avenue', [-761.42, 1998.92], [
  // Long tan house, its gable to the street: paler siding in the gables, white trim, a gabled porch on the left with a white column on
  // a brick foot, a white picket rail and a tall evergreen on each side of the walk. The garage end faces the back lane.
  [417872602, {
    again: true,
    parts: [P(-4.7, 7.3, -1.6, 10.5, 2.9, 5.6, 'gable', 'v'), P(-4.7, 5.7, -6.3, -1.6, 2.9, 5.6, 'gable', 'v', { ridgeAt: P.world(1.3, -4) }), P(-4.6, 3.8, -12.8, -6.3, 2.9, 5.6, 'gable', 'v', { ridgeAt: P.world(1.3, -9.5) }), P(-7.3, -4.6, -4.1, 1.4, 2.6, 2.9, 'gable', 'v', { roofColour: '#a39c92' })],
    style: siding('#cba974', '#73706c', trim, { wall2: { where: 'gables', material: 'siding', colour: '#e3d5bd' } }), fit: inside(base(.15, '#cfccc4')), entryWalk: P.walk(.6, 12.9, 1.5),
    add: [{ ...pair(.37, 1.85, .55, 1.75), frame: trim }, door(.54, '#eceae4', .4), { ...pair(.81, 1.95, .5, 1.85), frame: trim }, vent(.59, 4.2, 'front', .45, .45), overhead(.52, 4.8, 2.15, 'back', '#eeeeea'), sash(.35, .9, null, .9, 1.3, 'right'), sash(.55, .9, null, .9, 1.3, 'right'), sash(.82, .9, null, .9, 1.3, 'right'),
      porch(.185, .7, 2.3, 'gable', 2, { roofRise: 1.65, gableFill: true, gableColour: '#e3d5bd', gableMaterial: 'siding', colour: trim, trim, postWidth: .26, postShape: 'round', postColour: trim, railing: [.02, .55], concreteColour: '#cfccc4', stepAt: .7, postBase: { colour: '#a05f48', material: 'brick', width: .52, height: .85, toGrade: true } })],
    planting: [bush(.41, 1.15, 2.9, '#3d5c33', 3.2), bush(.61, 1.15, 2.9, '#3d5c33', 3.2), bush(.75, .9, .5, '#8c9a4a', .9), bush(.27, .8, .5, '#6d7a3d', 3.1)],
  }],
]);

P = lot(-2398.24, 1474.68, 3.0918, 227.64, 227.7, 30);
picture(5933, 'Fairlane Drive', [-2424.64, 1470.94], [
  // Brown-brick ranch from its driveway end: low hipped roof with deep white eaves, white shutters, a double garage standing open, a
  // brick chimney at the north-west corner.
  [1877789581, {
    again: true,
    parts: [P(-12.2, 12, -4, 7.2, 2.6, 4.9, 'hip', 'u'), P(-6.1, 1.7, -7.7, 3, 2.6, 4.7, 'hip', 'v'), P(1.7, 6.6, -7.3, 1, 2.6, 4, 'hip', 'v')],
    style: brick('#96694f', '#85706a', trim), fit: base(.1), entryWalk: { material: 'concrete', path: [[-2394.1, 1492.9], [-2394.4, 1487.6], [-2394.8, 1481.6]], widths: [1.13, 1.04, 1.12] },
    add: [overhead(.755, 5, 2.1, 'left', '#2a2826', { panels: [1, 1] }), shut(sash(.405, .95, null, .95, 1.4, 'left'), '#eeeeea'), shut({ ...pair(.18, 1.7, 1.4, .95, 'left') }, '#eeeeea'), P.chimney(-5.6, -7.15, 4.6, '#96604a', .75, .6),
      sash(.2, 1.2, '#eeeeea'), { ...triple(.42, 2.2), frame: trim }, door(.6), sash(.78, 1.2, '#eeeeea')],
    planting: [bush(.455, 1.5, 1, '#5d7a35', .9, 'left')],
    driveway: { material: 'concrete', path: [[-2421.5, 1478.8], [-2416.1, 1478.8], [-2410.3, 1479.2]], widths: [6.6, 5.8, 5.1] },
  }],
]);

P = lot(460.33, 1892.51, 4.724, 236.345, 236.8, 27);
picture(5944, 'Vine Street', [431.55, 1890.31], [
  // White two-storey house behind big trees: a narrow gable to the street with brown shutters, a dark-posted porch across the front, a
  // single-storey garage with a black door on the left.
  [102817113, {
    storeys: 2, parts: [P(-1.9, 8.1, -1.5, 7.3, 5.8, 7.7, 'hip', 'u'), P(4.3, 8.1, 2, 7.3, 5.8, 7.7, 'gable', 'v'), P(-6.9, -1.9, -1.8, 7.3, 2.95, 4.5, 'gable', 'u'), P(-1.5, 4.3, -7.3, -1.5, 2.9, 4.2, 'gable', 'v')],
    style: siding('#e9ebec', '#6a6f63', trim), fit: inside(P.raise(.35, '#a09c93')), entryWalk: P.walk(3.6, 9.3),
    add: [overhead(.2, 4.3, 2.1, 'front', '#2b2b2e'), man(.381, 'front', '#3a3c3e'), sash(.55, .8, '#6b4436', .9, 1.35), door(.7, '#5a3f33', .5), sash(.88, .8, '#6b4436', .9, 1.35), sash(.88, .8, '#6b4436', 3.4, 1.4), ...[.18, .42].flatMap(u => [sash(u, .8, null, .9, 1.35, 'right'), sash(u, .8, null, 3.4, 1.35, 'right')]), sash(.75, .8, null, .9, 1.2, 'right'),
      porch(.47, 1, 1.9, 'shed', 4, { roofRise: .6, colour: '#3a302b', trim: '#3a302b', postWidth: .16, postColour: '#3a302b', stepAt: .45, roofColour: '#55524c', deckColour: '#6d655c' })],
    planting: [bush(.45, 1.2, 1, '#4f6d36'), bush(.64, 1.8, 1.7, '#5d7d3c', 2.6)],
  }],
]);

// ================================================= Seen from afar or between trees: the walls and what the roof sections show

const seen = (photo, street, camera, rows) => { for (const [id, style, row] of rows) light.push([id, { street, camera, views: [photo], ...row, style: { ...plain, trim, ...style } }]); };
const walls = (wallColour, roofColour, extra) => ({ wall: 'siding', wallColour, roofColour, ...extra });
const bricks = (wallColour, roofColour, extra) => ({ wall: 'brick', wallColour, roofColour, ...extra });
const metal = (wallColour, roofColour, extra) => ({ wall: 'metal', wallColour, roofColour, roofMaterial: 'metal', form: 'commercial', ...extra });

// Two more of the brick twin houses, built like the one route 4 matched (677699076) and drawn with its measured sections.
const twin = L => ({ parts: [L(-13.6, 13.6, -8.3, 5.6, 3, 7, 'hip', 'u'), L(-13.6, -6.1, -3, 8.2, 3, 5.3, 'gable', 'v'), L(5.6, 13.6, -3, 8.5, 3, 5.3, 'gable', 'v'), L(-2.4, 5, 0, 5.7, 3, 6.3, 'gable', 'v')] });
const twinStyle = bricks('#8b7364', '#a3917f', { garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#cfc0b2' } });
seen(5010, 'Litton Road', [1306.09, -38.42], [[130249552, twinStyle, twin(lot(1279.26, 34.76, 1.57, 246.153, 246.3, 20))]]);
seen(4860, 'Litton Road', [1305.11, 131.91], [[403468244, twinStyle, { storeys: 1, ...twin(lot(1279.15, 66.77, 1.57, 245.616, 245.7, 20)) }]]);

// Brown-brick house, a tall chimney on its steep front gable.
seen(4564, 'West Polk Street', [-533.39, 1359.75], [[663247950, bricks('#8a6652', '#7a7268', { chimney: 'brick', frontGable: true })]]);
// Long low hall in cream siding, a small gabled entry to the north. No LiDAR there: ordinary heights.
P = lot(1662.18, 1895.35, -.0139, 234.64, 234.7, 40);
seen(5279, 'Mack Street', [1600.03, 1859.43], [[2351775836, walls('#e6e2d6', '#92867b'), { parts: [P(-12.7, 12.7, -10.2, 7.7, 3.1, 6.2, 'gable', 'u'), P(-4, 1.4, 2, 10.4, 3.1, 5, 'gable', 'v')] }]]);
// Red-brown brick works along Ann Street: a tall flat-roofed west wing, lower dark-roofed blocks to the north and a grey one to the east.
P = lot(379.12, 2081.95, 4.7030, 240.471, 240.6, 40);
seen(4854, 'Ann Street', [309.14, 2036.72], [[225278338, bricks('#8a5646', '#dcd3c2', { roofMaterial: 'membrane', form: 'commercial' }), { from: 'house', kind: 'commercial', parts: [
  P(-21, 35.2, 2, 25.1, 7.4, 7.4, 'flat', 'u', { roofColour: '#dcd3c2' }), P(-35.2, -21, -14, 7, 5.4, 5.4, 'flat', 'u', { roofColour: '#3f4d4b' }), P(-35.2, -21, 7, 25, 4, 4, 'flat', 'u', { roofColour: '#3f4d4b' }),
  P(-34.4, -21, -22.2, -14, 4, 4, 'flat', 'u', { roofColour: '#e2ddd4' }), P(-21.4, 1.8, -25.2, -6, 4.5, 4.5, 'flat', 'u', { roofColour: '#a9a6a5' }), P(-21, -13.9, -6.2, 2.1, 3.7, 3.7, 'flat', 'u', { roofColour: '#a9a6a5' })] }]]);

// Steel buildings and shops behind others.
seen(5306, 'Williams Street', [-7.68, 2673.30], [[794225726, metal('#dcdfe0', '#cbcaca'), { from: 'house', kind: 'industrial', storeys: 1 }]]);
seen(4771, 'Graves Street', [101.74, 3171.11], [[523767340, metal('#cfd0cc', '#dcd5cd')]]);
seen(5317, 'US 65', [1111.61, -2576.55], [[89261869, metal('#e6e8e8', '#e3e5e4'), { from: 'house', kind: 'commercial' }]]);

// Houses and garages behind trees.
seen(4619, 'Miller Street', [-504.75, 1263.71], [[970, walls('#e0d8c2', '#787871', { garage: { type: 'attached', doors: 1, faces: 'street', colour: '#eeeeea' } })]]);
seen(4869, 'Edgewood Drive', [-714.91, 1320.61], [[716245663, walls('#ebecea', '#8b8f8e')]]);
seen(4577, 'Burnam Road', [538.14, 815.07], [[1033117583, walls('#c2bb9f', '#5f625f')]]);
seen(5299, 'Clay Street', [-919.92, 1852.40], [[146484941, walls('#eceeec', '#73746f', { shutters: '#2b2d30' })]]);
seen(4824, 'Saint Louis Avenue', [1529.82, 1631.76], [[2215199671, walls('#ebece9', '#999a96')]]);
seen(4710, 'East Bridge Street', [1518.11, 1435.50], [[2365549307, walls('#a08c74', '#6f6962', { porch: 'full', porchPosts: '#d8d2c6' })]]);
seen(5364, 'West Calhoun Street', [-454.15, 1552.69], [[88354601, walls('#e9e9e6', '#737a7c')]]);

// Shops and halls mapped as houses whose photo stands beyond 39 m: a fit reaches that far only for their real kind.
const REAL_KIND = new Map([[317086958, 'commercial'], [125468624, 'commercial'], [775221644, 'commercial'], [803554956, 'commercial']]);
const pass = photoPass({ name: 'Buildings a neighbour\'s photo shows (round five)', homes, light, gone });

export const dec21dHiddenPass = {
  ...pass,
  fit(b) {
    const kind = REAL_KIND.get(b?.id);
    if (!kind || b.kind === kind) return pass.fit(b);
    const real = { ...b, kind }, fitted = pass.fit(real);
    return fitted === real ? b : fitted;
  },
};
