// Round five: buildings along capture route 13, matched to the street pictures taken at stops 480 to 560, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, lot, front, side, disc, peakFace, stackOf } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P;

// Six lots the pictures show empty.
empty(788051165, 5642, 'open mown lawn between the sidewalk and Calhoun Street', [947.5, 1565.1]);
empty(623136175, 5643, 'young fruit trees, a birdhouse and a vegetable patch on mown grass below the road', [1005.6, 1362.3]);
empty(137879611, 5647, 'bare paved parking lot with rows of lamp posts', [435.5, 2778.1]);
empty(169058434, 5649, 'bare gravel and dry weeds', [400.6, 2530.7]);
empty(820973050, 5652, 'mown lawn south of the car dealer’s display row', [175.3, 2914]);
empty(454019371, 5654, 'open grass field beside the highway', [434.8, 3836.3]);
empty(2432683460, 5666, 'fenced hay field with a few trees', [1613.6, 1145.9]);

// ================================================= Saint Louis Avenue

P = lot(1495.74, 1662.74, 1.5688, 234.71, 234.71, 34.5);
picture(5702, 'Saint Louis Avenue', [1530.46, 1691.95], [
  // White ribbed steel garage, pale grey-green roof: the gable to the street with one broad white roll door left of centre.
  [2221444690, {
    from: 'house', kind: 'garage', parts: [P(-5, 5, -5, 5.1, 3, 4.95, 'gable', 'v')], style: steel('#dde1e4', '#bfcac3', trim), fit: { ...base(.1), ...shop }, driveway: P.gravel(-1, 5, 5), add: [overhead(.31, 4.7, 2.4)],
  }],
]);

// ================================================= Woodward Street

P = lot(823.29, 1512.67, 1.554, 241.859, 241.84, 21.25);
picture(5639, 'Woodward Street', [846.17, 1522.56], [
  // White vertical-ribbed two-car garage: dark blue roof edge and door surrounds, two white doors, an octagon vent in the low gable.
  [332812896, {
    from: 'house', kind: 'garage', parts: [P(-4.1, 4.1, -3.9, 4, 3, 4.3, 'gable', 'v')], style: steel('#dfe2de', '#55616f', '#3d4a5c'), fit: { ...base(.1), ...shop }, driveway: P.drive(.2, 4, 6.8),
    add: [...[[.095, .135], [.46, .545], [.885, .925]].map(([a, b]) => boards('front', a, b, 0, 1, '#3d4a5c', 'plain')), ...[[.115, .48], [.525, .905]].map(([a, b]) => boards('front', a, b, 2.42, 2.56, '#3d4a5c', 'plain')), overhead(.2975, 2.7, 2.35), overhead(.715, 2.8, 2.35), vent(.505, 3.45, 'front', .4, .4)],
  }],
]);

// ================================================= Jefferson Street

P = lot(746.14, 1429.49, 1.562, 241.484, 241.64, 22.25);
picture(5640, 'Jefferson Street', [770.51, 1411.53], [
  // Tall red-brick house swallowed by ivy: steep white tin roof with its gable to the street, white upper sashes, a fan light, the wreck of a hipped
  // porch at the left.
  [716635130, {
    storeys: 2, parts: [P(-4.3, 4.2, -5.7, 5.7, 6.7, 10.8, 'gable', 'v')], style: steelRoof(brick('#8d6455', '#d3d6d8', '#d9d6cc', { condition: 'worn' })), fit: { ...base(.4, '#8f8a80', 'stone'), blankFaces: ['front', 'right'], streetDetails: [front(P, -4.3, 4.2, 5.76, (g, f) => {
      for (const [c, d, ...q] of [['#5b7544', .02, [4.7, 6.9], [7.9, 6.75], [4.7, 9.6]], ['#4f6839', .02, [.1, 5.1], [2.4, 5.6], [2.7, 7.9], [.1, 6.8]], ['#53693a', .05, [2.9, 7.6], [5.2, 7.2], [4.9, 8.6], [3.5, 8.9]]]) g.face(q.map(([u, y]) => f.p(u, y, d)), c, 'STONE', f.n);
    })] }, driveway: P.drive(7.4, -1, 3.2),
    add: [boards('right', 0, 1, 0, 6.55, '#53693a', 'stone'), boards('front', .54, 1, 0, 6.65, '#577040', 'stone'), boards('front', .24, .54, 0, 4.1, '#4f6638', 'stone'), framed(sash(.36, .95, null, 4.2, 1.75), '#e8e6de'), framed(sash(.485, .7, null, 4.2, 1.6), '#e8e6de'), gableLight(.44, .75, 6.9, .7), door(.2, '#5d5148', .4), sash(.07, .8, null, .8, 1.6),
      porch(.0, .46, 1.9, 'shed', 3, { roofRise: .7, hipped: true, colour: '#d5d2c8', postWidth: .16, postTrim: false, steps: 1 })],
    planting: [bush(.62, .9, 1.9, '#5b7542', 2.6), bush(.88, .8, 1.5, '#4f6839', 2.4), bush(.3, 2.4, 1.2, '#5f7a44', 2.6), bush(.05, 2.6, 1.3, '#5f7a44', 2.4), ...[.12, .4, .68].map((u, i) => ({ ...bush(u, .8, [1.3, 1, 1.5][i], '#4f6839', 2.4), face: 'right' }))],
  }],
]);

// ================================================= East Jackson Street

P = lot(1117.93, 1767.46, 0.002, 237.894, 237.82, 24.25);
picture(5641, 'East Jackson Street', [1098.6, 1741.44], [
  // Long white tin-clad warehouse, rusted corrugated roof, its gable to the street: a whitewashed block corner with a boarded front, a recessed door
  // under an old red sign, a grey plank sliding door and two slate-blue doors down the side.
  [45978720, {
    from: 'house', kind: 'commercial', parts: [P(-5.3, 5.3, -17.1, 17.1, 4.75, 6.5, 'gable', 'v')], style: steelRoof(siding('#dfe2e3', '#99796c', '#d9dbdb', { wall: 'metal', condition: 'worn' })), fit: { ...base(.5, '#b7a68c'), ...shop, noSign: true, streetDetails: [front(P, -5.3, 5.3, 17.12, (g, f) => {
      g.quad(f, 3.5, .7, 2.1, 2.45, .05, '#4c4b49').quad(f, 3.65, 2.35, 1.8, .55, .08, '#b7544a').quad(f, 3.8, 1.1, .7, .85, .08, '#77797a').quad(f, 4.65, 1.1, .7, .85, .08, '#77797a').quad(f, 3.55, .75, 2, .28, .08, '#c9c9c4');
      g.quad(f, 5.75, 1.65, 2.65, 1.35, .05, '#8a7265').box(f, 2.2, -.45, 7.6, .5, 1.6, 1.6, '#8d8980');
    })] },
    add: [boards('front', .53, 1, 0, 3.1, '#c3c4c0', 'block'), boards('right', 0, .13, 0, 3.1, '#cbccc8', 'block'), man(.86, 'front', '#50555c', .8), glass('right', .03, .95, 2.1, .42, '#7d7f7c', [2, 1]), glass('right', .08, 1.2, 1.4, 1.05, '#7d7f7c', [4, 3]), boards('right', .272, .4, .15, 3.4, '#85827c', 'wood', { vertical: true }), boards('right', .405, .54, .15, 3.35, '#cfcfc8', 'metal'),
      boards('right', .545, .59, .15, 3.1, '#7e909f', 'plain'), boards('right', .648, .7, .2, 3.1, '#7e909f', 'plain'), P.chimney(0, 14.4, 7.3, '#8d9091', .28, .28)],
    planting: [bush(.06, 1, 2.2, '#6a8050', 1.8)],
  }],
]);

// ================================================= Church Street

P = lot(325.12, 2563.74, 4.708, 235.196, 235.19, 23.75);
picture(5645, 'Church Street', [295.22, 2587.28], [
  // Rhodes Repairs: light grey ribbed steel shop with white corner trim, an open bay, the black sign, small white windows, a low white canopy along the
  // left half and a rear bay under the long back slope.
  [712639676, {
    from: 'house', kind: 'commercial', parts: [P(-10, 9.9, -5.35, 10.7, 3.85, 6, 'gable', 'u'), P(2.5, 9.9, -10.7, -5.3, 3, 3.85, 'shed', 'u', { eaves: [3, 3.85] })], style: steel('#b9bec4', '#a5abb0', '#e4e6e7'),
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, 2.3, 4.7, 10.72, (g, f) => { g.box(f, 0, 1.75, 2.4, 1.75, .07, .07, '#24242a'); g.label(f, .15, 2.78, 2.1, .5, .09, 'RHODES', '#e9e9e6').label(f, .4, 2.55, 1.6, .2, .09, 'REPAIRS LLC', '#d9d9d6').label(f, .1, 1.85, 2.2, .32, .09, 'RHODES AUTO LLC', '#e9e9e6').quad(f, .3, 3.3, 1.7, .06, .09, '#b13a34'); })] }, driveway: P.gravel(.2, 10.7, 9),
    add: [boards('front', .43, .59, 0, 3.4, '#3a3a3c', 'plain'), ...[.715, .805].map(u => glass('front', u, .95, .8, .85, '#eceeec', [2, 1])), glass('right', .18, 1.05, .8, .85, '#eceeec', [2, 1]), glass('right', .42, 1.05, .8, .85, '#eceeec', [2, 1]), door(.2, '#e4e6e7', .5), glass('front', .1, 1.2, .9, 1, '#eceeec', [2, 1]),
      porch(.01, .41, 2.3, 'shed', 4, { roofRise: .3, colour: '#e2e4e3', roofColour: '#c9cdce', postWidth: .12, postTrim: false, steps: 0 })],
  }],
]);

// ================================================= Jameson Street

P = lot(-228.47, 2877.66, 6.3237, 230.527, 230.68, 15.25);
picture(5646, 'Jameson Street', [-245.85, 2860.27], [
  // White lap cottage in deep shade, dark plum-brown shingles: a gabled wing steps out with its door in the side, a hipped wing runs right with a high
  // slider under a metal awning.
  [787226628, {
    extra: { front: 6.3237 }, parts: [P(-6.85, 6.85, -3.5, 1.9, 3.25, 4.75, 'hip', 'u'), P(-1.7, 2.9, .4, 3.5, 3.15, 5, 'gable', 'v'), P(-1.7, 2.9, -3.4, .45, 3.15, 5, 'gable', 'v', roofed)], style: siding('#e4e6e6', '#615557', trim), fit: { ...inside(base(.5, '#9a938a', 'block')), blankFaces: ['right', 'front'] },
    add: [sash(.61, .8, null, .7, 1.45), sash(.48, .8, null, .7, 1.45), door(.13, '#eceeee', .55, 'right', { wallAt: P.world(2.9, 2.7) }), { ...glass('right', .5, 1.35, 1.35, .5, '#5c5f60', [3, 1]), awning: { colour: '#c9ccce', depth: .6, drop: .45 } }, sash(.12, .9, null, .8, 1.3)],
    planting: [bush(.7, .7, 1.2, '#5b6f47', 1), bush(.1, 2.4, 4.2, '#3c4330', 4.5)],
  }],
]);

// ================================================= Storey Street

P = lot(1004.53, 2792.90, 6.2727, 236.053, 235.96, 43.25);
picture(5650, 'Storey Street', [969.52, 2748.25], [
  // Ready-mix plant (2023): a blank sand-coloured steel tower with a truck bay in its foot, its roof falling to the rear, a long belt conveyor climbing to it
  // from the left on trestles, a batch bin and a silver tank beside it, a low steel shop behind.
  [649957116, {
    maxDistance: 60, extra: { front: 6.2727 }, parts: [P(5.9, 17.6, 4.2, 17.3, 21.5, 26, 'shed', 'u', { eaves: [21.5, 26] }), P(-17.6, 7.8, -17.2, 4.7, 5.6, 7, 'gable', 'u')], style: steel('#d6cbae', '#d5d2c6', '#cfc5a9'),
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -28, 5.9, 13, (g, f) => {
      const bar = (a, b, w, d, c) => g.face([f.p(a[0] - w, a[1], d), f.p(a[0] + w, a[1], d), f.p(b[0] + w, b[1], d), f.p(b[0] - w, b[1], d)], c, 'PLAIN', f.n), L = f.L, y = u => .8 + 16.6 * u / L, pale = '#dcd5c2';
      const belt = (lift, h, d, c) => g.face([f.p(0, y(0) + lift, d), f.p(L, y(L) + lift, d), f.p(L, y(L) + lift + h, d), f.p(0, y(0) + lift + h, d)], c, 'PLAIN', f.n);
      belt(0, .22, .5, pale); belt(1.3, .22, .5, pale); belt(1.5, .75, .6, '#4a4744'); g.face([[0, .6], [L, .6], [L, -.6], [0, -.6]].map(([u, d]) => f.p(u, y(u) + 2.25, d)), '#4a4744', 'PLAIN');
      for (let i = 0; i < 14; i++) { const [a, b] = [L * i / 14, L * (i + 1) / 14]; bar([a, y(a) + (i % 2 ? 1.4 : .1)], [b, y(b) + (i % 2 ? .1 : 1.4)], .1, .45, pale); }
      for (const s of [.45, .76]) { const u = L * s, h = y(u); for (const d of [.5, -.5]) bar([u - 1.7, 0], [u - .75, h], .14, d, pale), bar([u + 1.7, 0], [u + .75, h], .14, d, pale); for (let i = 0; i < 4; i++) { const [p, q] = [i / 4, (i + 1) / 4], x = t => 1.7 - .95 * t, m = i % 2 ? -1 : 1; bar([u - m * x(p), h * p], [u + m * x(q), h * q], .08, .5, pale); } }
    }), front(P, 2.9, 5.9, 15.5, (g, f) => { g.box(f, 0, 2.6, 3, 4.6, 0, 3, '#c2baa4', 'METAL').box(f, .2, 1.4, 2.6, 1.2, -.2, 2.6, '#6d6a62').box(f, .1, 0, .2, 2.6, 0, .2, '#a39d8c').box(f, 2.6, 0, .2, 2.6, 0, .2, '#a39d8c'); }), front(P, -3.4, 0, 16.5, (g, f) => {
      const n = 12, q = i => [1.7 + 1.55 * Math.cos(2 * Math.PI * i / n), 2.2 + 1.55 * Math.sin(2 * Math.PI * i / n)];
      disc(g, f, 1.7, 2.2, 1.55, 0, '#b4b9bb', 0, 2 * Math.PI, 12); for (let i = 0; i < n; i++) { const [a, b] = [q(i), q(i + 1)]; g.face([f.p(...a, 0), f.p(...a, -5), f.p(...b, -5), f.p(...b, 0)], '#aab0b3', 'PLAIN'); } g.box(f, .5, 0, 2.4, .9, -.6, .5, '#8f8b80');
    })] },
    add: [boards('front', .765, .915, 0, 5.4, '#39362f', 'plain'), boards('front', .925, .97, 0, 2.3, '#c0b596', 'plain'), overhead(.2, 3.6, 4, 'front', '#e9e8e2')],
  }],
]);

// ================================================= 2nd Street

P = lot(-230.15, 2264.32, 6.273, 227.821, 227.84, 13.25);
picture(5651, '2nd Street', [-251.48, 2247.38], [
  // Small tan vinyl L, light grey shingles: twin sashes in the low front gable, a white door on the step-back, two more sashes and a door along the
  // right end.
  [626130436, {
    parts: [P(-5.9, 5.8, -5.2, 1.55, 2.4, 3.65, 'gable', 'u'), P(1, 5.85, 1.4, 5.3, 2.35, 3.2, 'gable', 'v')], style: siding('#b7ab95', '#9d9fa6', '#f1f1ee'), fit: { ...inside(base(.15)), blankFaces: ['front', 'right'] }, driveway: P.gravel(9, -3, 3.6),
    add: [sash(.68, .95, null, .85, 1.05), sash(.9, .95, null, .85, 1.05), man(.08), ...on('right', sash(.535, .75, null, .9, 1), sash(.74, .75, null, .9, 1), man(.86))],
  }],
]);

// ================================================= Williams Street

P = lot(28.53, 3476.79, 4.6289, 228.22, 228.22, 22.5);
picture(5653, 'Williams Street', [-0.21, 3476.7], [
  // White ranch, green shingle hips: a double garage bay with two raised-panel doors under a strip of lights, a shaded brick entry at the left, dark
  // patio doors on the porch at the right.
  [671171048, {
    extra: { front: 4.6289, poly: [[5.45, 7.2], [5.45, 10.45], [-1.75, 10.45], [-1.75, 6.2], [-10, 6.2], [-9.95, -9.8], [6.5, -9.8], [6.5, -6.1], [10.2, -6.1], [10.2, 7.2]].map(p => P.world(...p)) },
    parts: [P(-10, 6.5, -9.8, 6.2, 2.75, 5.1, 'gable', 'u'), P(6.4, 10.2, -6.1, 7.2, 2.65, 4.1, 'hip', 'v', roofed), P(6.35, 10.1, -6, 5.2, 2.6, 2.6, 'flat', 'u'), P(-1.75, 5.45, 3, 10.45, 2.8, 4.3, 'hip', 'v')], style: siding('#e4e3de', '#6f8274', trim), fit: inside(base(.15)), driveway: P.drive(1.8, 10.45, 6.6, undefined, .6),
    add: [...[.507, .665].map(u => overhead(u, 2.8, 2.1, 'front', '#e9e8e3', { windows: 4 })), boards('front', .3, .4, 0, 2.6, '#7d5648', 'brick', { wallAt: P.world(-2.9, 6.2) }), door(.36, '#5c4038', .4), three(.2, 2.2, .7, 1.35), ...[.865, .955].map(u => glass('front', u, 1.3, .05, 2, '#e4e3de', [2, 1])),
      porch(.82, .99, 1.9, 'none', 2, { surveyedSupports: true, colour: trim, postWidth: .12, postTrim: false, steps: 0, concreteColour: '#a2705d' })],
    planting: [bush(.12, 3, 2.6, '#6c6a3f', 5), { ...bush(.38, 1.4, .8, '#5f7a44', .8) }],
  }],
]);

// ================================================= Old Highway 190

P = lot(-1074.03, 17.32, 4.6745, 223.787, 224.69, 30.75);
picture(5656, 'Old Highway 190', [-1109.76, 22.58], [
  // Tan vinyl farmhouse, steep taupe shingles: twin gabled dormers over a white-railed porch with a red door, the ridge stepping down to the right to a
  // broad gabled garage wing with shuttered windows.
  [77063282, {
    extra: { front: 4.6745 }, parts: [P(-11.3, -1.5, -3.4, 9.2, 3.1, 7.9, 'gable', 'u', roofed), P(-1.55, 1.5, -3.4, 7.2, 3.1, 7.1, 'gable', 'u', roofed), P(1.42, 3.53, -1, 7, 3, 5.5, 'gable', 'u'), P(3.5, 11.1, -9.2, 9.2, 2.95, 6, 'gable', 'v'), P(-11.25, 1.45, -3.35, 7.2, 2.95, 2.95, 'flat', 'u')],
    style: siding('#cbc1ab', '#a29080', trim), fit: inside(base(.4)), driveway: P.drive(13.5, 0, 5),
    add: [...[.13, .31].map(u => ({ kind: 'dormer', face: 'front', u, w: 1.75, style: 'gable', wallHeight: 1.5, rise: .8, windowHeight: 1.05, colour: '#cbc1ab' })), porch(.085, .435, 1.9, 'none', 4, { wallAt: P.world(-5.5, 7.2), surveyedSupports: true, colour: trim, postWidth: .16, postTrim: false, railing: true, steps: 1, stepAt: .56, concreteColour: '#b9a99b' }),
      shut(pair(.05, 1.1, .6, 1.5), '#4d5156'), shut(pair(.185, 1.25, .6, 1.5), '#4d5156'), door(.3, '#93222c', .3, 'front', { sidelights: true }), shut(pair(.392, 1.25, .6, 1.5), '#4d5156'), shut(pair(.52, 1.3, .6, 1.5), '#4d5156'), sash(.625, .75, null, .9, 1.2), ...[.735, .895].map(u => shut(grid(pair(u, 1.3, .85, 1.2), [4, 3]), '#4d5156')), vent(.83, 4.3, 'front', .5, .5, trim)],
    planting: [bush(.02, 1, .9, '#6f8a45', 1.6), bush(.46, 1.2, .5, '#6f8a45', 2.2), bush(.52, 1.1, 1.5, '#8d7b62', .9), bush(.63, 1.4, 1.5, '#5f8038', 1.7), bush(.85, 1.1, .8, '#b3b04e', 1.6)],
  }],
]);
P = lot(-1273.14, -286.96, .6822, 228.066, 228.07, 29.75);
picture(5657, 'Old Highway 190', [-1243.74, -303.4], [
  // Its cousin farther out: tan vinyl under a steep chocolate roof stepped down at both ends, five white posts and rails on the porch, a white door with a
  // fan light, the garage wing behind a big maple.
  [74519620, {
    extra: { front: .6822 }, parts: [P(-9.9, -1.9, -5.1, 6.7, 3.25, 7.3, 'gable', 'u', roofed), P(-12.2, -9.85, -5.05, 5, 3.2, 6.5, 'gable', 'u'), P(-1.95, .35, -5.05, 5, 3.2, 6.5, 'gable', 'u'), P(.3, 3.63, -5, 3.4, 3.1, 4.7, 'gable', 'u'), P(3.6, 10.3, -9.05, 6.7, 3, 5.8, 'gable', 'v'), P(-9.95, -1.8, -5, 5, 3.1, 3.1, 'flat', 'u')],
    style: siding('#cbbd9f', '#735950', trim), fit: inside(base(.4)), driveway: P.drive(12.5, 0, 5),
    add: [porch(.1, .4, 1.65, 'none', 5, { wallAt: P.world(-6.5, 5), surveyedSupports: true, colour: trim, postWidth: .16, postTrim: false, railing: true, steps: 1, stepAt: .69 }), shut(sash(.055, 1.1, null, .5, 1.6), '#5d5f62'), shut(sash(.19, 1, null, .5, 1.6), '#5d5f62'), door(.315, '#eceae4', .35, 'front', { sidelights: true }), shut(sash(.385, .85, null, .5, 1.6), '#5d5f62'), shut(sash(.485, 1, null, .5, 1.6), '#5d5f62'), pair(.82, 1.4, .9, 1.2)],
    planting: [bush(.53, 1.4, .8, '#7d9a45', 2), ...[.62, .69].map(u => bush(u, 1.8, .5, '#5f7a3c', 1.6)), bush(.02, 1.4, 2.4, '#4c5f3c', .9)],
  }],
]);

// ================================================= Grandview Street

P = lot(-1264.74, 2135.74, -1.4733, 216.07, 216.07, 17.75);
picture(5658, 'Grandview Street', [-1288.49, 2167.16], [
  // Grey lap ranch, charcoal hips: a taupe garage door in the front bay, a tall window wall beside it, and a new open timber porch at the left, its truss
  // gable to the street under black steel.
  [1648383442, {
    extra: { front: -1.4733, poly: [[-9, -5.95], [8.95, -5.95], [8.95, 6.05], [-6.05, 6.05], [-6.05, -1.5], [-9, -1.5]].map(p => P.world(...p)) }, parts: [P(-6.05, 8.95, -5.95, 6, 2.6, 4.7, 'hip', 'u'), P(-9, -6, -5.95, -1.55, 2.55, 3.4, 'gable', 'u')], style: siding('#8b9096', '#50535a', trim), fit: { ...inside(base(.3)), blankFaces: ['front', 'right'] }, driveway: P.drive(5.6, 6, 6),
    add: [overhead(.8, 4.8, 2.15, 'front', '#a89c97'), three(.475, 2.5, .2, 1.95), door(.3, '#3c4046', .5), pair(.205, 1.2, .9, .9), glass('right', .27, 1.8, 1.25, .65, '#e6e6e2', [2, 1]), glass('right', .62, .5, 1.1, .6, '#e6e6e2'),
      porch(.17, .42, 3.7, 'gable', 3, { roofRise: 1.6, colour: '#b98a55', roofColour: '#3b3d42', postWidth: .2, postTrim: false, railing: true, deckColour: '#b98a55', steps: 2, stepAt: .2 })],
  }],
]);
P = lot(-1253.58, 2033.96, -1.581, 218.676, 218.71, 28.75);
picture(5659, 'Grandview Street', [-1288.74, 2038.15], [
  // White lap over whitewashed brick, grey-brown hip roof: black shutters, a pale door with six small lights, clipped round shrubs and spreading juniper.
  [1723605183, {
    parts: [P(-4.7, 4.7, -7.8, 7.8, 2.75, 4.35, 'hip', 'v')], style: siding('#eceff1', '#7f7a79', trim), fit: { ...base(.35, '#b5b2ab'), blankFaces: ['front'] }, driveway: P.gravel(6.7, -4, 4.2, undefined, 5.4),
    add: [boards('front', 0, 1, -.1, 1, '#e3e5e8', 'brick'), shut(three(.265, 1.85, .75, 1.25), '#26282c'), door(.55, '#e0e4df', .3), ...[[.61, .64], [.905, .935]].map(([a, b]) => boards('front', a, b, .7, 2.1, '#26282c', 'plain')), triple(.775, 2.3, .7, 1.35), stoop(.49, .61, 1)],
    planting: [...[.1, .19, .285, .38].map(u => bush(u, .9, .85, '#55702f', .85)), bush(.5, 1.7, .55, '#6a8a35', 2.4), bush(.64, 1.6, .55, '#6a8a35', 1.6)],
  }],
]);

// ================================================= Liv 228

P = lot(12.26, -2701.27, 3.1653, 238.179, 238.03, 15.5);
picture(5660, 'Liv 228', [-12.91, -2682.4], [
  // Old white lap farmhouse, grey pyramid roof: a railed porch across the front on square posts with wooden steps, and a low wing at the right behind a
  // ribbon of small windows and a clipped hedge.
  [89814507, {
    extra: { front: 3.1653 }, parts: [P(-9.05, .2, -5.25, 3.6, 2.7, 5.5, 'hip', 'u'), P(.1, 2.75, -5.2, 3.55, 2.65, 4.3, 'gable', 'u'), P(2.7, 9.1, -3.7, 3.6, 2.3, 3.2, 'gable', 'u')], style: siding('#dfe0db', '#6b6e6a', '#e9e8e2'), fit: { ...inside(base(.5, '#8d7a6c', 'block')), blankFaces: ['front', 'left'] },
    add: [porch(.005, .485, 1.95, 'shed', 4, { roofRise: .55, hipped: true, colour: '#e6e5df', postWidth: .18, postTrim: false, railing: [0, .62], steps: 3, stepAt: .78, deckColour: '#c9c7be' }), sash(.075, .85, null, .6, 1.35), sash(.2, .85, null, .6, 1.35), door(.3, '#b9b8b2', .6), door(.42, '#dcdbd5', .6), ...[.715, .83, .943].map(u => framed(three(u, 1.9, .95, .8), '#5a5c5b')), boards('front', .565, 1, 1.75, 1.95, '#a9aba8', 'plain'),
      sash(.37, .75, null, .75, 1.2, 'left'), { ...sash(.79, .75, null, .75, 1.2, 'left'), awning: { colour: '#c9c9c4', depth: .55, drop: .4 } }],
    planting: [bush(.72, 1.2, 1.1, '#3f5432', 3.4), bush(.9, 1.2, 1.1, '#3f5432', 3)],
  }],
]);

// ================================================= Magnolia Street

P = lot(-2568.62, 1665.11, -0.0086, 226.39, 226.39, 18.5);
picture(5661, 'Magnolia Street', [-2549.02, 1643.85], [
  // Dark mixed-brick ranch, grey steel hips: paired white sashes, a brick entry arcade in the recess, a charcoal garage door in the right wing, rust-red
  // boarded end with three slim windows and a deck behind.
  [1981866065, {
    parts: [P(-12.1, -2.75, -6.4, 6.45, 2.8, 5.1, 'hip', 'v'), P(-3, 8, -3.7, 1.95, 2.65, 4.3, 'gable', 'u'), P(3.55, 12.2, -3.7, 4.85, 2.8, 4.8, 'hip', 'v')], style: steelRoof(brick('#75594f', '#8d9196', '#5a4a44')), fit: { ...inside(base(.15)), blankFaces: ['front', 'left'], streetDetails: [front(P, -2.7, 3.5, 2.02, (g, f) => { for (const u of [1.1, 2.9, 4.7]) { g.quad(f, u - .5, .1, 1, 1.6, .05, '#2e2624'); disc(g, f, u, 1.7, .5, .05, '#2e2624', 0, Math.PI, 8); } }), side(P, 'left', -12.12, -8.4, -5.2, (g, f) => { g.box(f, 0, .5, f.L, .18, 1.6, 1.6, '#8a5a45').box(f, 0, 1.35, f.L, .1, 1.6, .08, '#8a5a45').box(f, 0, .7, f.L, .55, 1.58, .04, '#9a6a52', 'WOOD'); })] },
    driveway: P.drive(8.9, 4.85, 5.4), add: [boards('left', 0, 1, -.1, 2.75, '#99533f', 'siding', { vertical: true, wallAt: P.world(-12.1, 0) }), pair(.095, 1.4, .8, 1.25), pair(.225, 1.4, .8, 1.25), overhead(.86, 4.4, 2.15, 'front', '#54595f'), ...[.3, .445, .6].map(u => sash(u, .5, null, 1.4, .8, 'left')), stoop(.4, .63, 1.1)],
    planting: [bush(.13, .8, .5, '#5f7a3c', 1.8), bush(.3, .8, .5, '#5f7a3c', 2), bush(.4, 1.8, .9, '#7c8a4a', 1.2)],
  }],
]);

// ================================================= Polk Street

P = lot(-2568.57, 1452.24, -0.0488, 227.96, 227.96, 24.25);
picture(5662, 'Polk Street', [-2549.36, 1426.08], [
  // Pale yellow Cape, steep brown roof: two broad gabled dormers with paired sashes, black shutters, a glazed entry with side lights, dark-stained decks
  // either side of the steps, a lower garage wing with two white doors.
  [1896783155, {
    parts: [P(-10.7, 2.7, .3, 7.4, 3.15, 6.75, 'gable', 'u'), P(-6.3, .5, -7.7, .4, 3, 4.9, 'gable', 'v'), P(2.67, 10.3, -1.4, 7.45, 2.9, 5, 'gable', 'u')], style: siding('#e8e2ba', '#857469', trim), fit: { ...inside(base(.45)), blankFaces: ['front', 'left'] }, driveway: P.drive(5.8, 7.5, 5.6),
    add: [...[.157, .535].map(u => ({ kind: 'dormer', face: 'front', u, w: 3.2, style: 'gable', setback: .55, wallHeight: 2, rise: 1.25, layout: 'double-vertical', windowWidth: 1.6, windowHeight: 1.15, colour: '#e8e2ba' })), shut(pair(.14, 1.6, .8, 1.35), '#2c2d30'), door(.326, '#e9eaec', .7, 'front', { sidelights: true }), shut(pair(.51, 1.6, .8, 1.35), '#2c2d30'), overhead(.713, 2.3, 2.1), overhead(.843, 2.3, 2.1),
      porch(.16, .62, 2.3, 'none', 0, { colour: '#4a3d3b', deckColour: '#5b4c48', railing: true, steps: 3, stepAt: .45, treadWidth: 2 })],
    planting: [bush(.03, 2.2, 3.6, '#41592f', .75), bush(.085, 1.9, 3.9, '#41592f', .75)],
  }],
]);

// ================================================= Liv 2384

picture(5663, 'Liv 2384', [3226.62, 3708.04], [], [
  // Low brick ranch deep in the trees, brown-red shingles and a wide brick stack.
  [2347030138, { ...brick('#a06b52', '#8f6f63', '#e4e0d6'), chimney: 'brick', porch: 'stoop' }],
]);

// ================================================= Liv 238

P = lot(2758.89, 2900.61, 3.1689, 224.97, 224.97, 20);
picture(5664, 'Liv 238', [2754.76, 2929.49], [
  // White lap bungalow (2013), grey-green shingles: the gable faces the road over a hipped porch closed in with tan lattice, a lean-to garage with a white
  // door set back at the left.
  [2305383659, {
    extra: { front: 3.1689 }, parts: [P(-1.8, 5.45, -8.1, 6.1, 3, 5.8, 'gable', 'v'), P(-5.7, -1.75, -8.05, -.1, 2.3, 3, 'shed', 'v', { eaves: [2.3, 3] })], style: siding('#e3e4e0', '#676c66', '#ecebe5'), driveway: P.gravel(-3.8, -.1, 3),
    fit: { ...inside(base(.55, '#8f8b82', 'block')), blankFaces: ['front'], streetDetails: [front(P, -.9, 4.7, 8.08, (g, f) => g.quad(f, 0, .05, f.L, 1.95, .06, '#ad9374', 'LATTICE')), front(P, 1.1, 1.7, -2, stackOf('#8d5a4c', 4.6, 6.5))] },
    add: [overhead(.175, 3.3, 2.05, 'front', '#dfe3e8', { wallAt: P.world(-3.75, -.1) }), porch(.43, .94, 2, 'shed', 3, { roofRise: .75, hipped: true, colour: '#d9d6cc', postWidth: .14, postTrim: false, steps: 0 }), sash(.49, .7, null, .7, 1.3), door(.66, '#8d8a80', .6), sash(.85, .8, null, .7, 1.3), gableLight(.665, .7, 3.65, .95)],
  }],
]);

// ================================================= Hawthorne Avenue

P = lot(2699.70, 3526.29, -.2631, 223.58, 223.58, 27.25);
picture(5667, 'Hawthorne Avenue', [2666.05, 3509.18], [
  // Brown-orange brick ranch, light grey hips: picture windows between dark curtains, a pale stucco entry set back between the wings, a broad brick stack,
  // and three white doors in the garage end facing the drive.
  [2255464113, {
    extra: { front: -.2631 }, parts: [P(-11.4, -1.9, -6.8, 7.6, 2.8, 4.7, 'hip', 'v'), P(2.5, 11.4, -6.5, 6.9, 2.8, 4.6, 'hip', 'v'), P(-6, 6.5, -5, 3.7, 2.68, 4.55, 'hip', 'u'), P(-5.2, 3.1, -9.8, -4, 2.7, 4, 'hip', 'v')], style: brick('#98735c', '#b0aaa1', trim), fit: { ...inside(base(.2)), blankFaces: ['front', 'right'] }, driveway: P.drive(16.5, 1.5, 7, undefined, 13),
    add: [boards('front', .43, .59, -.1, 2.7, '#c9c9c3', 'stucco', { wallAt: P.world(.3, 3.7) }), framed(triple(.18, 2.4, .6, 1.5), '#d6cfc0'), framed(triple(.815, 2.6, .5, 1.65), '#d6cfc0'), door(.525, '#6d3f33', .5, 'front', { wallAt: P.world(.6, 3.7) }), overhead(.24, 4.7, 2.1, 'right', undefined, { sill: -.15 }), man(.46, 'right'), overhead(.645, 2.7, 2.1, 'right', undefined, { sill: -.3 }), P.chimney(1.4, 1, 5.3, '#86594a', 1.6, .7)],
    planting: [bush(.52, 1.2, .5, '#c08f5a', .7), bush(.46, 1.4, .6, '#6d8a45', 1)],
  }],
]);

// ================================================= South Mitchell Avenue

P = lot(1464.82, 3772.50, -.1292, 222.63, 222.63, 30);
picture(5669, 'South Mitchell Avenue', [1440.61, 3739.61], [
  // Navy steel commercial building, grey standing-seam roof: three dark windows along the side, a whitewashed brick front with slit windows under a deep
  // lean-to porch on navy posts, the bare motel sign still standing on the lawn.
  [1465172215, {
    from: 'house', kind: 'commercial', extra: { front: -.1292 }, parts: [P(-16.6, 13.9, -12, 12.05, 3.8, 7.3, 'gable', 'u'), P(13.8, 16.6, -12, 12.05, 2.95, 3.9, 'shed', 'v', { eaves: [3.9, 2.95], ...open('#313d50', 3, .3) })], style: steel('#37455c', '#8f9499', '#2f3b4e'),
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -25.7, -22.1, 17.2, (g, f) => { g.box(f, .25, 0, .3, 3.9, 0, .3, '#7d8a8f').box(f, 3.05, 0, .3, 3.9, 0, .3, '#7d8a8f').box(f, 0, 3.8, 3.6, 3.3, .1, .5, '#a9b2b8', 'PLAIN', { back: true }); g.quad(f, .1, 3.9, 3.4, 3.1, .12, '#b4bcc1').label(f, .5, 5.9, 2.4, .7, .14, 'Super', '#5d6870').label(f, 1, 4.2, 1.6, 1.6, .14, '8', '#8d979d'); })] }, driveway: P.drive(22, 5, 8),
    add: [...[.52, .673, .825].map(u => glass('front', u, 1.8, 1.35, 1, '#2b3442', [2, 1])), ...[.02, .33, .62, .905].map(u => ({ ...drain(u), colour: '#2b3648' })), boards('right', 0, 1, 0, 3.75, '#cdc7ba', 'brick', { wallAt: P.world(13.9, 0) }), ...[.08, .16, .34, .42, .56, .7, .84, .92].map(u => glass('right', u, .4, .4, 2, '#2f3540', [1, 1])).map(o => ({ ...o, wallAt: P.world(13.9, 12.05 - o.u * 24) })), door(.25, '#3a4048', .9, 'right', { wallAt: P.world(13.9, 6), w: 1.8 })],
  }],
]);

// ================================================= State Highway CC

P = lot(2967.39, 3868.53, 1.5651, 227.39, 227.39, 27);
picture(5670, 'State Highway CC', [2995.36, 3869.89], [
  // White lap ranch, grey shingles: green shutters on wide paired sashes, a white door over a railed concrete stoop, an iris bed along the wall.
  [2410368676, {
    parts: [P(-5.3, 5.35, -3.75, 6.15, 3.15, 5.05, 'gable', 'u'), P(.35, 5.35, -6.15, -3.7, 2.6, 3.15, 'shed', 'u', { eaves: [2.6, 3.15] })], style: siding('#e9ebec', '#908e8a', trim), fit: { ...inside(base(.5)), blankFaces: ['front'] },
    add: [shut(pair(.155, 1.6, .85, 1.2), '#2f6050'), door(.385, '#eef0f0', .55), shut(pair(.655, 1.8, .75, 1.35), '#3a6a5e'), stoop(.33, .47, 1.1, { railing: [0, 1], ...iron('#8d9a96'), concreteColour: '#a08f82', steps: 2 }), boards('front', .43, .465, 1.25, 1.4, '#2f3a38', 'plain')],
    planting: [bush(.12, .7, .55, '#6f8a4c', 2.4), bush(.26, .7, .55, '#7b9455', 2), bush(-.01, .8, 2, '#5b7a3c', 2.2)],
  }],
]);

// ================================================= Chicago-Kansas City Expressway

P = lot(2930.12, 3793.48, 0.0061, 228.01, 228.01, 25);
picture(5671, 'Chicago-Kansas City Expressway', [2939.85, 3765.23], [
  // White board barn on a low block footing, weathered brown-grey shingles, windowless to the highway: one plank door in the left end, a small vent above.
  [2262050957, {
    from: 'house', kind: 'shed', parts: [P(-3.7, 6, -4, 4, 3.4, 6.1, 'gable', 'u')], style: siding('#dfe7ec', '#807872', '#dfe4e6', { condition: 'worn' }), fit: { ...inside(base(.35, '#7d756c', 'block')), ...shop },
    add: [...['front', 'left'].map(f => boards(f, 0, 1, 0, 3.35, '#dfe7ec', 'siding', { vertical: true })), boards('left', .52, .72, .1, 2.4, '#e9eef1', 'wood', { vertical: true }), vent(.5, 4.8, 'left', .5, .6, '#c9d2d6')],
  }],
]);

export const dec21cRoute13Pass = photoPass({ name: 'Route 13 homes (round five)', homes, light, gone });
