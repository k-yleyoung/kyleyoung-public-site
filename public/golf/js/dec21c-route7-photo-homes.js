// Round five: buildings along capture route 7, matched to the 2026 street pictures, one by one.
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
let P, Q, S;


// ================================================= US 65 north

P = lot(1049.42, -2567.24, 2.156, 255.449, 255.44, 13.5);
empty(86830075, 5315, 'open grass beside the highway, a trailer home stands farther back', [1127.1, -2570.8]);
picture(5316, 'US 65', [1111.61, -2576.55], [
  // White ribbed steel truck shop: a gabled shed with a dark open bay in the end, a long low brown-roofed wing running on to the left.
  [80253883, {
    maxDistance: 70, parts: [P(1.3, 22.8, -7.6, 4.4, 4, 5.9, 'gable', 'u'), P(-24.8, 1.4, -3.1, 4.5, 3.2, 3.9, 'gable', 'u')], style: steel('#e2e4e6', '#e8eaeb', '#979ca1'), fit: { ...inside(base(.1)), ...shop },
    add: [overhead(.42, 3.7, 3.7, 'right', '#34373b'), glass('front', .37, 1.4, 1.1, .8, '#8d9297', [2, 1]), overhead(.465, 3, 2.7, 'front', '#8f4b48'), overhead(.62, 3, 2.7, 'front', '#d7d9da'), boards('front', 0, .55, 2.95, 3.2, '#7d5f52', 'plain')],
  }],
]);

// ================================================= Polk Street west

P = lot(-2401.59, 1442.15, -1.6049, 227.04, 227.04, 19.25);
Q = lot(-2446.92, 1445.01, 1.5367, 226.96, 226.96, 17.5);
S = lot(-2461.32, 1442.40, -0.0488, 226.68, 226.68, 19.75);
picture(5318, 'Polk Street', [-2436.02, 1418.87], [
  // Tan lap house over red brick wainscot, rose-brown roof: a broad gabled garage wing with two white doors, a posted recess and a second small gable
  // on the street side.
  [1883302380, {
    maxDistance: 46, parts: [P(-5, 5, 2.9, 11, 3.2, 6.4, 'gable', 'u'), P(-3.4, 5, -11, 3, 3.1, 6, 'gable', 'v'), P(-5, -3.3, -9.6, -4.6, 3.05, 4.6, 'gable', 'u')], style: siding('#cfc2a2', '#a28f80', trim), fit: inside(base(.3)), driveway: P.drive(.5, 11, 6.4, undefined, -1),
    add: [overhead(.33, 2.7, 2.15), overhead(.645, 2.7, 2.15), man(.87), ...['left', 'right'].map(f => wainscot(f, 0, 1, 1.15, '#8a675b')), ...[[0, .185], [.475, .505], [.785, .82], [.925, 1]].map(([a, b]) => wainscot('front', a, b, 1.3, '#9a7060')),
      sash(.71, .95, null, 1.2, 1.35, 'left'), sash(.9, .95, null, 1.2, 1.35, 'left'), pair(.18, 1.7, 1.2, 1.2, 'left'), porch(.31, .61, 1.5, 'shed', 3, { face: 'left', roofRise: .2, colour: trim, postWidth: .16, postTrim: false, steps: 0 }), door(.42, '#5b4a42', .4, 'left'), grid(three(.53, 2, .6, 1.5, 'left'), [2, 2]), vent(.816, 4.7, 'left')],
    planting: [bush(.12, 1.2, 2.6, '#6c8a3c', 2.2), ...[.68, .78, .88].map(u => ({ ...bush(u, 1, .8, '#55703a', 1.8), face: 'left' }))],
  }],
]);
picture(5319, 'Polk Street', [-2436.02, 1418.87], [
  // Cream lap two-storey, brown roof: a hipped tower with paired sashes over a wrapped porch with white balusters, a shingled gable wing at the back
  // and a low gabled garage wing in front.
  [2030604388, {
    storeys: 2, parts: [Q(1.4, 7.6, -1.9, 4.9, 5.6, 7.7, 'hip', 'u'), Q(-2.2, 1.5, -4.6, -.1, 5.3, 6.9, 'gable', 'u'), Q(1.4, 10.5, -8, -1.9, 5.5, 7.6, 'gable', 'u'), Q(-10.5, -2.1, -.1, 8.1, 2.9, 5.1, 'gable', 'v'), Q(-2.2, 1.5, -.15, 4.9, 2.8, 4.6, 'gable', 'u'), Q(-1.5, 10.2, -2, 6.6, 2.85, 5, 'hip', 'u', roofed)],
    style: siding('#ddd4b6', '#94837a', '#f0efe8'), fit: { ...inside(base(.4)), streetDetails: [side(Q, 'right', 10.52, -8, -1.9, peakFace(5.45, 7.45, '#7f7a78'))] }, driveway: Q.drive(-6.3, 8.1, 5.6),
    add: [overhead(.2, 4.9, 2.15), ...[.32, .43].flatMap(u => [sash(u, .8, null, .9, 1.2, 'right'), sash(u, .8, null, 3.55, 1.35, 'right')].map(w => ({ ...w, wallAt: Q.world(7.6, 8.1 - u * 16.1) }))), ...[.7, .8].map(u => sash(u, .9, null, .7, 1.6, 'right')), sash(.74, .95, null, 3.3, 1.45, 'right'), door(.545, '#4a3f3c', .4, 'right', { wallAt: Q.world(7.2, -1) }),
      porch(.205, .615, 2.5, 'none', 5, { face: 'right', wallAt: Q.world(7.6, 1.5), surveyedSupports: true, colour: '#f0efe8', postWidth: .14, postTrim: false, railing: true, steps: 0 }), ...[.68, .78].flatMap(u => [sash(u, .8, null, .9, 1.4), sash(u, .8, null, 3.55, 1.35)].map(w => ({ ...w, wallAt: Q.world(u * 21 - 10.5, 4.9) })))],
    planting: [.2, .3, .4, .5].map(u => ({ ...bush(u, 3.1, .5, '#5d7a40', 1.6), face: 'right' })),
  }],
  // The cream lap garage beside it: one broad white door.
  [2041947614, {
    from: 'house', kind: 'garage', parts: [S(-3.6, 3.6, -6, 6, 2.9, 4.6, 'gable', 'u')], style: siding('#ddd0a6', '#94837a', '#f0efe8'), fit: { ...base(.2), ...shop }, driveway: S.drive(.2, 6, 5), add: [overhead(.55, 4.9, 2.2)],
  }],
]);

// ================================================= West Old Highway 36

P = lot(157.53, 3726.77, 4.692, 220.903, 220.1, 20);
Q = lot(139.68, 3718.66, 4.692, 222.009, 221.47, 34.25);
picture(5320, 'West Old Highway 36', [157.09, 3784.2], [
  // Days Inn guest block: three storeys of grey-tan lap with red brick stair ends and a brick gabled bay, white double sashes over wall units, the
  // lowest floor set back under a ledge behind the vinyl fence.
  [831041775, {
    maxDistance: 62, parts: [P(-9.8, 9.5, -11, 11.8, 6.5, 9.2, 'gable', 'v'), P(4, 12.3, -11.6, -5.4, 6.7, 8.2, 'gable', 'u'), P(-11.9, -4, -11.1, -4.6, 6.7, 8.2, 'gable', 'u'), P(-3.8, 5, 11.7, 14, 6.1, 7, 'hip', 'u'), P(-4.4, 5.4, -14, -10.9, 6.1, 7, 'hip', 'u')],
    style: siding('#b7b0a2', '#7d7974', trim), fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [side(P, 'right', 9.52, -5.3, 11.8, (g, f) => {
      g.box(f, 0, 1.15, 17.1, .3, .55, .55, '#a39c8e').quad(f, 0, .1, 17.1, 1.05, .03, '#5d5751'); for (const u of [1, 4.2, 7.4, 10.6, 13.8]) g.quad(f, u, .15, 2.2, 1, .06, '#39424a');
      for (const u of [2.65, 5.35, 10.6, 13.2]) for (const y of [2, 4.7]) g.box(f, u - .5, y, 1, .42, .16, .16, '#d9d7d0');
    }), side(P, 'right', 12.32, -11.6, -5.4, (g, f) => { for (const y of [2, 4.7]) g.box(f, 2.6, y, 1, .42, .16, .16, '#8e918f'); })] },
    add: [...['right', 'left'].flatMap(f => [boards(f, .008, .072, -.2, 6.2, '#a4604c', 'brick', f === 'right' ? { wallAt: P.world(5, 13) } : { wallAt: P.world(-4.4, -13) })]), boards('right', .695, .915, -.3, 6.4, '#a4604c', 'brick', { wallAt: P.world(12.3, -8.5) }), boards('left', .1, .33, -.3, 6.4, '#a4604c', 'brick'),
      ...[.234, .33, .517, .61].flatMap(u => [2.3, 5].map(y => framed({ ...pair(u, 1.5, y, 1.3, 'right'), wallAt: P.world(9.5, 14 - u * 28) }, trim))), ...[2.3, 5].map(y => framed(shut(pair(.803, 1.5, y, 1.3, 'right'), '#6f6f6c'), trim)), sash(.79, .8, null, .5, .95, 'right'), man(.86, 'right', '#b9ab96')],
  }],
  // The motel's front block, blue-grey lap over tan stucco: a two-storey hipped office, a stone-piered drive-through under a slate gable, the long
  // two-storey room wing with white gallery rails behind.
  [109158777, {
    maxDistance: 75, parts: [Q(13.3, 34.8, 19.2, 30.3, 5.2, 7.2, 'hip', 'u'), Q(-34.9, -26.9, -31.4, 30.2, 5.6, 6.9, 'gable', 'v'), Q(-27, 13.4, 23.3, 30.3, 3, 4.6, 'gable', 'u'), Q(13.4, 25.8, 5.4, 19.3, 4.4, 6.4, 'gable', 'v', roofed)],
    style: siding('#a3a9ae', '#8d8c8b', trim), fit: { ...inside(base(.15)), ...shop, streetDetails: [
      ...[13.9, 19.4, 24.9].map(u => front(Q, u, u + .7, 5.6, (g, f) => g.box(f, 0, 0, .7, 4.3, 0, .7, '#cbbfae', 'STONE'))),
      side(Q, 'right', -26.88, -31, 23, (g, f) => { g.box(f, 0, 2.65, 54, .16, 1.3, 1.3, '#d9d8d3').box(f, 0, 3.6, 54, .08, 1.3, .06, '#f0f0ec'); for (let u = 0; u <= 54; u += 1.8) g.box(f, u, 2.8, .06, .8, 1.3, .06, '#f0f0ec'); for (let u = 2; u < 52; u += 4) g.quad(f, u, .1, .95, 2.05, .03, '#5d6e7a').quad(f, u + 1.3, .8, 1.4, 1.3, .03, '#46525c').quad(f, u, 2.85, .95, 2.05, .03, '#5d6e7a').quad(f, u + 1.3, 3.5, 1.4, 1.3, .03, '#46525c'); }),
    ] },
    add: [wainscot('right', 0, .2, 2.6, '#b8ab98', 'stucco'), ...[.03, .09, .15].map(u => pair(u, 1.7, 3.3, 1.35, 'right')), glass('right', .24, 3.4, .7, 1.7, '#5d6166', [3, 1]), man(.285, 'right', '#5d6166'), ...[.72, .82, .92].map(u => pair(u, 1.8, 3.3, 1.35)), ...[.74, .9].map(u => glass('front', u, 2.2, .5, 1.8, '#e6e4dd', [2, 1]))],
  }],
]);

// ================================================= East Polk Street

P = lot(1677.01, 1355.03, -1.5797, 226.77, 226.77, 9.25);
Q = lot(1625.70, 1347.17, -0.023, 229.9, 229.9, 17.75);
S = lot(1676.25, 1300.12, 3.1213, 225.35, 225.35, 20.5);
picture(5321, 'East Polk Street', [1642.01, 1325.11], [], [
  // Deep in the brush: white lap walls, a bright blue steel roof and a red brick stack.
  [2295499601, { ...steelRoof(siding('#e4e7ea', '#5f79b4', trim)), chimney: 'brick' }, { parts: [S(-3.85, 3.85, -6.35, 6.35, 4.2, 6.6, 'gable', 'v')] }],
]);
picture(5322, 'East Polk Street', [1642.01, 1325.11], [
  // White lap ranch, slate hip roof, black shutters: a recessed blue-grey entry with a railed step, a grey garage door in the end bay.
  [2362410874, {
    maxDistance: 50, parts: [P(-10.9, 10.9, -5.2, 5.2, 3.1, 4.7, 'hip', 'u', roofed), ...rooms(P, 3.1, [-10.9, 1.7, -5.2, 5.2], [5.8, 10.9, -5.2, 5.2]), P(1.6, 5.9, -5.2, 3.6, 2.7, 2.7, 'flat', 'u')], style: siding('#e8eaee', '#85888d', trim), fit: inside(base(.35)),
    add: [...[.085, .25].map(u => shut(sash(u, 1.05, null, .8, 1.35), '#3f4547')), shut(three(.49, 2.4, .8, 1.35), '#3f4547'), door(.64, '#8fa3ad', .5), overhead(.875, 2.6, 2.1, 'front', '#8b939b'), stoop(.6, .76, 1.5, { concreteColour: '#b9b9b6', railing: true, ...iron('#e9e9e6') }), ...[.4, .73].map(u => shut(sash(u, .95, null, .85, 1.2, 'left'), '#3f4547'))],
    planting: [bush(.1, 1.3, 1, '#6d8a4a', 2), ...[.25, .5, .75].map(u => ({ ...bush(u, 1.6, 1, '#64823f', 2.4), face: 'left' }))],
  }],
]);
picture(5323, 'East Polk Street', [1642.01, 1325.11], [
  // Weathered white lap cottage, dark brown shingles: a steep cross gable over the entry, a second gable carried out over the porch on plain posts.
  [2439652181, {
    extra: { poly: [[-4, -5.3], [5.8, -5.3], [5.8, 5.6], [-4, 5.6]].map(p => Q.world(...p)) }, parts: [Q(-4, 5.8, -3.2, 5.6, 3.15, 5.95, 'gable', 'u'), Q(-4, 5.8, -5.3, -3.1, 2.2, 3.1, 'shed', 'u'), Q(.4, 5.8, .8, 5.6, 3.2, 5.8, 'gable', 'v')],
    style: siding('#dcdcd2', '#7d706a', '#e9e9e2', { condition: 'worn' }), fit: inside(base(.65, '#9d9a90', 'block')),
    add: [Q.chimney(-1.4, 1, 7.7, '#9a5146', .85, .65), pair(.235, 1.9, .65, 1.35), door(.57, '#dcdad0', .4), sash(.86, .95, null, .6, 1.4), porch(.45, .995, 1.9, 'gable', 3, { roofRise: 1.7, gableSiding: true, colour: '#dcdcd2', postWidth: .18, postTrim: false, steps: 2, stepAt: .2, deckColour: '#8d5a4e' }), gableLight(.725, .6, 4, .7), pair(.8, 1.7, .65, 1.4, 'left'), sash(.46, .8, null, .65, 1.3, 'left')],
  }],
]);

// ================================================= West Calhoun Street

P = lot(-186.51, 1524.88, 3.139, 237.119, 236.94, 21);
Q = lot(-173.03, 1522.28, 3.139, 236.921, 236.95, 23.5);
picture(5324, 'West Calhoun Street', [-191.78, 1549.97], [
  // Cream shingle cottage, red roof: a tall stepped brick stack up the street gable, brown shutters, brick steps with white rails, two garage doors
  // in the wing.
  [650698274, {
    extra: { poly: [[-8.3, -5.8], [9.4, -6.1], [9.4, 1.5], [3.1, 1.5], [3.1, 6], [-6.8, 6], [-6.8, 3], [-8.3, 3]].map(p => P.world(...p)) },
    parts: [P(-6.8, 3.1, 1.2, 6, 3.3, 6, 'gable', 'v'), P(-8.3, 3.2, -5.9, 3, 3.45, 6, 'gable', 'u'), P(3.1, 9.4, -6, 1.5, 3, 5.6, 'gable', 'u')], style: siding('#d6c5a7', '#9f665e', '#eceae2'),
    fit: { ...inside(base(.5, '#9b5546', 'brick')), streetDetails: [front(P, -6.8, 3.1, 6.02, (g, f) => {
      g.box(f, 2.2, 0, 2, 2.5, .42, .42, '#b05a41', 'BRICK').box(f, 2.45, 2.5, 1.65, 1, .4, .4, '#b05a41', 'BRICK').box(f, 2.7, 3.5, 1.3, 3.5, .38, .75, '#b05a41', 'BRICK').box(f, 2.62, 7, 1.46, .22, .46, .91, '#a05039', 'BRICK');
    })] }, driveway: P.drive(6.2, 1.5, 6),
    add: [shut(sash(.155, .95, null, .85, 1.35), '#7d4e3c'), shut(sash(.353, .95, null, .75, 1.35), '#7d4e3c'), shut(gableLight(.365, .75, 3.6, 1), '#7d4e3c'), shut(pair(.52, 1.5, .95, 1.2), '#7d4e3c'), door(.435, '#5a3f36', .45), stoop(.4, .475, 1.3, { concreteColour: '#9b5546', railing: true, ...iron('#eeeeea') }), overhead(.745, 2.7, 2.1), overhead(.92, 2.6, 2.1, 'front', '#4d4a48'), { ...sash(.045, .8, null, .7, 1.4), wallAt: P.world(-7.5, 3) }],
  }],
], [
  // Open carport on white posts: white steel roof with a rust-brown edge.
  [714874011, { roof: 'gable', roofMaterial: 'metal', roofColour: '#eceae6', trim: '#e6e4df', form: 'carport' }, { kind: 'carport', from: 'garage', extra: { door: null, coverThickness: .14, coverPosts: [[-2.6, 3.1], [2.7, 3.1], [-2.6, 0], [2.7, 0], [-2.6, -3.1], [2.7, -3.1]].map(q => Q.world(...q)) } }],
]);
P = lot(-184.44, 1570.36, 6.28, 235.969, 236.0, 17.25);
Q = lot(-194.88, 1588.41, 6.28, 234.857, 234.88, 35.25);
picture(5325, 'West Calhoun Street', [-191.78, 1549.97], [
  // Pale lap house under a big elm, silver-grey roof: a dark paired window, a white one, a low brick wall at the corner.
  [906825530, {
    parts: [P(-5.1, 5, -4.7, 4.7, 2.75, 5.3, 'gable', 'u')], style: siding('#dddde0', '#a9adb0', trim), fit: base(.3),
    add: [framed(pair(.2, 1.35, .8, 1.15), '#d9d3c4'), framed(pair(.65, 1.25, .85, 1.1), '#d9d3c4'), sash(.35, .9, null, .8, 1.2, 'left'), sash(.5, .9, null, .8, 1.2, 'right')], planting: [bush(.2, 1.4, 1.2, '#7d9a4a', 1.4), bush(.72, 1.5, 1.6, '#3f5a30', 1.6), bush(.42, 1.2, .8, '#4a5f38', 2)],
  }, 4597],
  // White two-door garage at the back: a tan door on the left, the right bay open and dark.
  [616478561, {
    parts: [Q(-4, 4, -3.7, 3.7, 2.55, 3.7, 'gable', 'v')], style: siding('#e6e8ea', '#9aa0a3', trim), fit: { ...base(.12), ...shop }, driveway: Q.gravel(1, 3.7, 3.4),
    add: [overhead(.25, 2.7, 2.05, 'front', '#c3b9a6'), overhead(.65, 2.7, 2.05, 'front', '#2e3033'), glass('front', .92, .4, 1, .9, '#8d9499'), vent(.5, 2.85, 'front', .3, .3, '#a9adb0')],
  }, 4597],
]);

// ================================================= Highway 36 east, the home lot

P = lot(4756.32, 3759.69, 3.2117, 227.8, 227.8, 24.75);
Q = lot(4731.41, 3762.72, 3.2212, 228.23, 228.23, 22.25);
picture(5326, 'Chicago-Kansas City Expressway', [4745.95, 3729.58], [
  // Charcoal lap display home on blocks, grey roof: white sashes with navy shutters, a timber landing at the white door.
  [2382083236, {
    from: 'commercial', kind: 'house', extra: { front: 3.2117 }, parts: [P(-9.4, 9.4, -4.9, 4.9, 3.5, 5.3, 'gable', 'u')], style: siding('#55585a', '#8b8d88', trim), fit: base(.9, '#5f5b55', 'block'),
    add: [...[.092, .3].map(u => shut(sash(u, 1, null, .9, 1.35, 'back'), '#2b3a55')), shut(three(.575, 2.9, .9, 1.35, 'back'), '#2b3a55'), door(.741, '#eceeee', .6, 'back'), shut(pair(.89, 1.8, .9, 1.35, 'back'), '#2b3a55'), porch(.69, .8, 1.6, 'none', 0, { face: 'back', railing: true, colour: '#a99a85', deckColour: '#a99a85', stepAt: .5 })],
  }],
  // White lap display home beside it, charcoal roof: dark sashes with navy shutters, a timber deck at the door.
  [2354345650, {
    from: 'commercial', kind: 'house', extra: { front: 3.2212 }, parts: [Q(-8.9, 8.4, -9, 2.3, 3.5, 5.6, 'gable', 'u'), Q(3.9, 8.4, 2.2, 9, 3.4, 4.6, 'gable', 'v')], style: siding('#eceded', '#6b6b6d', '#3a3c40'), fit: base(.9, '#5f5b55', 'block'),
    add: [...[.1, .26, .66, .79, .92].map(u => framed(shut(sash(u, 1.1, null, .9, 1.3, 'back'), '#2b3a4d'), '#33363b')), framed(shut(pair(.51, 1.8, .9, 1.3, 'back'), '#2b3a4d'), '#33363b'), door(.39, '#33363b', .6, 'back'), porch(.34, .54, 2, 'none', 0, { face: 'back', railing: true, colour: '#a08d78', deckColour: '#a08d78', stepAt: .1 })],
  }],
]);
empty(2326924251, 5326, 'bare gravel between the display homes', [4745.8, 3777.3]);

// ================================================= Trenton Road

P = lot(1348.26, 748.29, 6.276, 234.951, 234.98, 20);
Q = lot(1284.78, 756.34, 6.275, 236.177, 236.2, 27.5);
S = lot(1373.24, 773, 6.275, 235.034, 235.03, 20);
picture(5327, 'Trenton Road', [1316.72, 722.8], [], [
  // Flat drive-through canopy: deep cream fascia on buff stone piers.
  [971013103, { roof: 'flat', wall: 'stucco', form: 'carport', wallColour: '#d9cfbd', roofColour: '#cdc6b9', trim: '#ddd3c2' }, { kind: 'carport', from: 'house', extra: { door: null, coverThickness: .7, fit: { streetDetails: [3.7, -3.1].map(v => front(P, -4.7, 4.7, v, (g, f) => { for (const u of [.25, 2.9, 5.6, 8.5]) g.box(f, u, 0, .62, 3.2, 0, .62, '#cbb09a', 'BRICK'); })) } } }],
  // The nursing home behind it: long low wings in buff brick, rose-tan hip roofs.
  [337934641, { wall: 'brick', wallColour: '#c9b8a5', roofColour: '#b5a094', trim: '#e0d8cc' }, { parts: [
    S(-31.9, 31.9, -.5, 13, 3, 5.2, 'gable', 'u'), S(-5, 8.8, -23.6, -.4, 2.9, 5.2, 'gable', 'v'), S(18.6, 29.75, -20, -.7, 3.1, 5, 'hip', 'v'), S(-4.85, 9.15, 13.5, 27.9, 2.9, 5.3, 'hip', 'v'),
  ] }],
]);
picture(5328, 'Trenton Road', [1316.72, 722.8], [
  // White ribbed steel shop with a dark green base, corners and eave line, tan roof, one broad white overhead door.
  [625852114, {
    maxDistance: 50, from: 'house', kind: 'industrial', parts: [Q(-9.7, 9.6, -6.6, 6.6, 3.9, 5.7, 'gable', 'u')], style: steel('#dde3e8', '#bdb69f', '#43584c'), fit: { ...base(.1), ...shop },
    add: [...['front', 'left', 'right', 'back'].map(f => boards(f, 0, 1, -.05, 1.05, '#40564a', 'metal')), overhead(.744, 5.5, 3), ...['front', 'left'].flatMap(f => [[0, .012], [.988, 1]].map(([a, b]) => boards(f, a, b, 1.05, 3.6, '#40564a', 'plain')))],
  }],
]);

// ================================================= West Polk Street

P = lot(-651.49, 1340.21, 3.116, 232.236, 232.18, 21.75);
Q = lot(-668.52, 1345.08, 3.116, 232.048, 232.1, 17.25);
S = lot(-664.49, 1325.59, 3.116, 232.342, 232.39, 36.75);
picture(5329, 'West Polk Street', [-651.96, 1363.1], [
  // Greige lap bungalow, grey roof: a white-edged porch gable set into the street gable, black shutters, dark storm door over a red-brown deck
  // with flower pots.
  [243542711, {
    extra: { poly: [[-2.5, -8.5], [4.4, -8.5], [4.4, 8.4], [-2.5, 8.4]].map(p => P.world(...p)) }, parts: [P(-2.5, 4.4, -8.5, 8.4, 3.2, 4.7, 'gable', 'v')], style: siding('#aca596', '#8f8b86', trim), fit: { ...base(.6, '#8d877c', 'block'), wallEaves: 'split' }, driveway: P.drive(-4.3, 3, 3.1),
    add: [shut(sash(.17, .75, null, 1.45, .85), '#3b3a38'), door(.41, '#33383b', .6), shut(sash(.66, .95, null, .9, 1.4), '#3b3a38'), porch(.23, .9, 1.9, 'gable', 2, { roofRise: 1, gableSiding: true, colour: trim, postWidth: .2, postTrim: false, steps: 3, stepAt: .28, deckColour: '#80503f', skirtColour: '#80503f' })],
    planting: [bush(.12, 1, .5, '#a34d49', 1.4), bush(.62, 2.6, .5, '#c0603f', 2), bush(.93, 1.3, .8, '#b0607a', 1)],
  }, 4895, 4870],
  // White lap house, weathered red-brown roof: a full front porch under the main roof, screened on the drive side behind white rails.
  [841763492, {
    parts: [Q(-4, 4, -8.7, 8.7, 3.4, 5.6, 'hip', 'v')], style: mainPorch(siding('#e8eae8', '#94786b', trim)), fit: inside(Q.raise(.7, '#d9d8d3', 'plain')),
    add: [under(.02, .98, 2.5, 4, { postWidth: .26, postTrim: false, railing: true, steps: 3, deckColour: '#a39c92' }), sash(.25, 1, null, .6, 1.5), door(.5, '#e4e2da', .5), sash(.76, 1, null, .6, 1.5), pair(.3, 1.6, .75, 1.35, 'right'), sash(.55, .8, null, 1.1, .95, 'right'), sash(.78, .85, null, .8, 1.3, 'right')],
  }, 4870],
  // White garage behind, faded red roof: two bays hung with grey tarps.
  [797630834, {
    parts: [S(-3.1, 3.1, -4.1, 4.1, 2.25, 3.5, 'gable', 'v')], style: siding('#e6e6e3', '#a8705f', trim), fit: { ...base(.1), ...shop }, add: [overhead(.29, 2.3, 1.85, 'front', '#a5a09b'), overhead(.74, 2.3, 1.85, 'front', '#8f8a86')],
  }],
]);

// ================================================= Waterworks Road and East Ryan Lane

empty(191772802, 5330, 'mown grass in front of the tree line', [-379.5, 2706.9]);
empty(396495666, 5330, 'mown grass up to the road and tree line', [-342.8, 2700.6]);
empty(1013778452, 5330, 'mown grass behind the chain-link fence', [-399.3, 2711.3]);
empty(485152749, 5330, 'mown grass up to the tree line', [-378.6, 2682.1]);
P = lot(1274.65, 2990.41, 6.267, 233.151, 232.99, 24.75);
picture(5332, 'East Ryan Lane', [1329.05, 2963.05], [], [
  // White lap house deep under the locust trees, grey-tan roof.
  [159550771, { wall: 'siding', wallColour: '#dfe2e3', roofColour: '#a9a096', trim, garage: doors(1, 'left') }],
]);
picture(5334, 'East Ryan Lane', [1329.05, 2963.05], [
  // SMC: white ribbed steel over tan brick, low white gable to the lot: a brick-piered entry under its own small gable, dark office windows, red
  // letters on the wall.
  [4100704, {
    maxDistance: 66, parts: [P(-18.6, 18.6, -11.3, 11.3, 4.6, 6.5, 'gable', 'u')], style: steel('#d9dcde', '#e3e5e6', '#dfe1e2'), extra: { workshop: null },
    fit: { ...base(.12), ...shop, noSign: true, streetDetails: [side(P, 'left', -18.62, -11.3, 11.3, (g, f) => { g.box(f, 14.8, 2.95, 3.5, .14, .05, .05, '#2f3134'); ['S', 'M', 'C'].forEach((t, i) => g.label(f, 14.7 + 1.25 * i, 3.02, 1.5, 1.75, .06, t, '#a8493c')); })] },
    add: [boards('left', 0, 1, -.05, 2.35, '#c79f80', 'brick'), boards('front', 0, .2, -.05, 2.35, '#c79f80', 'brick'), glass('left', .11, 2.3, .95, 1.15, '#6e5f52', [2, 1]), glass('left', .57, 1.1, .95, 1.15, '#6e5f52'), porch(.28, .52, 1.9, 'gable', 2, { face: 'left', roofRise: .55, gableSiding: true, colour: '#c79f80', postColour: '#c79f80', postWidth: .45, postTrim: false, steps: 0, concreteColour: '#c9c1b4' }),
      { ...man(.43, 'left', '#4b3a36'), glazedPanel: .15 }, glass('front', .055, 2.4, .95, 1.15, '#6e5f52', [2, 1]), ...[.135, .335, .53, .73].map(u => boards('front', u, u + .009, 0, 4.4, '#7d858c', 'plain'))],
    planting: [[.19, '#7a4a4a'], [.24, '#c2b84a'], [.6, '#c2b84a'], [.74, '#7a4a4a']].map(([u, c]) => ({ ...bush(u, 1, .8, c, 1.4), face: 'left' })),
  }],
]);

// ================================================= Old Highway 190

P = lot(-1161.94, 266.58, -.0683, 224.033, 224.1, 41.5);
Q = lot(-1164.08, 252.60, 1.4225, 223.986, 224.07, 32.25);
S = lot(-1179.34, 225.74, .6079, 222.694, 222.97, 21);
picture(5335, 'Old Highway 190', [-1138.01, 230.09], [
  // Tan lap ranch above the road bank, light brown roof with a small cupola: dark timber pergola before the entry, white shuttered windows.
  [73646106, {
    maxDistance: 47, extra: { front: -.0683 }, parts: [P(-4.5, 4.5, -8, 8, 3.1, 5.4, 'gable', 'v')], style: siding('#cdc0ac', '#b9ab9b', trim), fit: { ...base(.3), streetDetails: [front(P, -.45, .45, .9, (g, f) => g.box(f, 0, 5.2, .9, .95, 0, .9, '#d3d4d2').box(f, -.12, 6.15, 1.14, .14, .12, 1.14, '#8b8f95').box(f, .2, 6.29, .5, .3, -.2, .5, '#8b8f95')) ] },
    add: [porch(.38, .64, 2.6, 'none', 3, { face: 'left', surveyedSupports: true, colour: '#6a564b', postColour: '#6a564b', postWidth: .13, postTrim: false, steps: 0, concreteColour: '#a99f92' }), boards('left', .37, .65, 2.45, 2.62, '#4c3d36', 'wood'), door(.53, '#d9cdb8', .4, 'left'), ...[.68, .79].map(u => sash(u, 1, null, .8, 1.4, 'left')), sash(.12, 1, null, .8, 1.4, 'left'), sash(.3, .9, null, .8, 1.3, 'left')],
    planting: [.15, .45, .85].map(u => ({ ...bush(u, 3, 1.2, '#8aa04c', 2.2), face: 'left' })),
  }],
  // Its garage wing: a tan gable with one wide dark opening between white posts.
  [74021715, {
    from: 'house', kind: 'garage', extra: { front: 1.4225 }, parts: [Q(-4.6, 4.6, -5.1, 5.1, 2.85, 5, 'gable', 'v')], style: siding('#cdc0ac', '#b9ab9b', trim), fit: { ...base(.2), ...shop }, add: [overhead(.5, 4.9, 2.25, 'front', '#3f3c3a'), sash(.55, .9, null, 1, 1, 'right')],
  }],
]);
picture(5336, 'Old Highway 190', [-1138.01, 230.09], [
  // Tan steel barn in the brush, dark brown trim, white overhead door in the gable end.
  [70187067, {
    maxDistance: 46, from: 'house', kind: 'shed', extra: { front: .6079 }, parts: [S(-4.9, 4.9, -5.8, 5.8, 3.3, 5.4, 'gable', 'u')], style: steel('#c9b9a2', '#77695f', '#6a5046'), fit: { ...base(.1), ...shop }, add: [overhead(.5, 4.6, 2.7, 'left', '#e4e1da')],
  }],
]);


// ================================================= East Jackson Street

P = lot(1615.36, 1756.25, -0.0213, 231.27, 231.27, 19);
Q = lot(1595.75, 1764.88, -0.0213, 231.69, 231.69, 27.25);
picture(5337, 'East Jackson Street', [1595.8, 1732.38], [
  // Dark red brick court unit under a low brown hip roof: dark window and door frames, two entries tucked beneath the eave where the wings meet.
  [2313073507, {
    parts: [P(-6.5, 2.3, -9, 9, 2.55, 4, 'hip', 'v'), P(-1, 6.8, -9, -2.2, 2.6, 3.8, 'hip', 'u'), P(2.2, 4, -2.3, 4.8, 2.5, 2.5, 'flat', 'v', open('#4a3b34', 1, .1))], style: brick('#9a5848', '#8c8077', '#4a3b34'), fit: base(.15),
    add: [framed(sash(.316, .9, null, .8, 1.25), '#3a302c'), framed(sash(.155, .8, null, .8, 1.25, 'right'), '#3a302c'), door(.6, '#33302e', .15, 'front', { wallAt: P.world(1.45, 4.8) }), framed(pair(.275, 1.3, .7, 1.35, 'right'), '#3a302c'), framed(pair(.385, 1.3, .7, 1.35, 'right'), '#3a302c'), door(.515, '#33302e', .15, 'right'),
      framed({ ...pair(.72, 1.3, .7, 1.35), wallAt: P.world(3.6, -2.2) }, '#3a302c'), framed(sash(.66, .8, null, .8, 1.25, 'right'), '#3a302c')],
    planting: [bush(.86, 1.6, 1.7, '#5f7c3a', 2.6)],
  }],
  // Its neighbour in buff-grey brick: the recessed middle holds the door and two broad windows, a wing comes forward on the right.
  [2292884694, {
    extra: { poly: [[-7.4, -6.4], [9, -6.4], [9.1, 6.6], [2.2, 6.6], [2.2, 2.3], [-4.9, 2.3], [-4.9, .6], [-7.4, .6]].map(p => Q.world(...p)) },
    parts: [Q(-7.4, 3, -6.4, 2.1, 2.55, 3.9, 'hip', 'u'), Q(2.2, 9.1, -6.4, 6.6, 2.6, 3.9, 'hip', 'v'), Q(-5.4, 2.3, .5, 4, 2.5, 2.5, 'flat', 'u', open('#4a3b34', 1, .1))], style: brick('#a89c8e', '#8c8077', '#4a3b34'), fit: base(.15),
    add: [framed(sash(.127, .8, null, .75, 1.3), '#3a302c'), door(.276, '#3a3634', .15), framed(pair(.397, 1.7, .75, 1.25), '#3a302c'), framed(pair(.54, 1.5, .75, 1.25), '#3a302c'), framed(sash(.78, .85, null, .75, 1.3), '#3a302c')],
    planting: [bush(.03, 1.2, 1.4, '#7c9a4a', 2), bush(.93, 1.5, 1.8, '#5f7c3a', 3)],
  }],
]);

// ================================================= Sunset Avenue north

P = lot(-1053.97, 1456.89, 4.712, 230.06, 229.87, 35.75);
picture(5338, 'Sunset Avenue', [-1091.98, 1443.64], [
  // Red brick ranch, light brown hip roof: white double garage door with arched lights, a broad three-part picture window, railed entry recess, a
  // hipped wing with small-paned windows and white shutters.
  [77359736, {
    parts: [P(-10.6, 10.4, -4.9, 5.4, 2.75, 5, 'hip', 'u', roofed), ...rooms(P, 2.75, [-10.6, .2, -4.9, 5.4], [4.6, 10.4, -4.9, 5.3]), P(.1, 4.7, -4.9, 3.8, 2.4, 2.4, 'flat', 'u'), P(4.6, 10.4, 0, 6.2, 2.75, 4.2, 'hip', 'v'), P(-4.3, 3.7, -8.8, -4.8, 2.65, 3.9, 'hip', 'u')],
    style: brick('#a9705c', '#b7a797', trim), fit: inside(base(.25)), driveway: P.drive(-8, 5.4, 4.8),
    add: [P.chimney(-5.4, .4, 6.1, '#9d5a48', .8, .6), overhead(.122, 4.1, 2.15), shut(three(.395, 2.7, .45, 1.65), '#e4e4e2'), door(.595, '#4a3f3b', .4), shut(three(.843, 1.9, .85, 1.3), '#e4e4e2'), stoop(.515, .72, 1.6, { railing: true, ...iron('#eeeeec'), stepAt: .1 })],
    planting: [[.25, '#4e6a38'], [.33, '#a35d63'], [.42, '#4e6a38'], [.5, '#a35d63'], [.8, '#3f5a30'], [.9, '#3f5a30']].map(([u, c]) => bush(u, 1, .7, c, 1.3)),
  }],
]);
P = lot(-1137.95, 1459.20, 1.571, 230.529, 230.57, 42.5);
picture(5339, 'Sunset Avenue', [-1091.98, 1443.64], [
  // Long white house behind a wide lawn: a gabled two-door garage wing with an attic window, a short link, then a full-length front porch on slim
  // white posts with a broad brick stack rising through its roof.
  [79214916, {
    maxDistance: 48, parts: [P(-11.5, -3.7, -5.7, 9.4, 3.1, 6.2, 'gable', 'v'), P(-3.8, -.15, -5.8, 6, 2.95, 5, 'gable', 'u'), P(-.2, 11.7, -5.8, 10, 2.85, 5.6, 'gable', 'u', roofed), P(-.1, 11.6, -5.7, 7.5, 2.55, 2.55, 'flat', 'u'), P(1.8, 11.3, -10, -5.7, 2.8, 4.2, 'gable', 'v')],
    style: siding('#e8e8ea', '#94939a', white), fit: inside(base(.45)), driveway: P.drive(-7.6, 9.4, 7),
    add: [P.chimney(3.6, 6.4, 6.9, '#a4634f', 1.3, .8), overhead(.235 * 7.8 / 23.2, 2.7, 2.15), overhead(.71 * 7.8 / 23.2, 2.7, 2.15), shut({ ...gableLight(.168, 1, 3.9, 1.1) }, '#7b3b3a'), shut(sash(.43, 1, null, .8, 1.35), '#7b3b3a'),
      shut(three(.585, 2.3, .8, 1.4), '#7b3b3a'), door(.79, '#5b4038', .45), pair(.9, 1.9, .8, 1.4), porch(.492, .998, 2.4, 'none', 8, { surveyedSupports: true, colour: white, postWidth: .14, postTrim: false, railing: [.3, 1], steps: 1, stepAt: .6 })],
    planting: [.53, .58, .63, .68, .86, .91, .96].map(u => bush(u, 3.4, .9, '#33502e', 1.1)),
  }],
]);

// ================================================= Shagbark Drive

P = lot(2872.36, 3434.93, -2.7487, 226.88, 226.88, 26.25);
Q = lot(2839.80, 3427.10, -2.8985, 224.42, 224.42, 28.75);
picture(5340, 'Shagbark Drive', [2857.28, 3462.39], [
  // Split-level in taupe lap, pale grey roof: the left half a storey up over a garage and a brick-faced lower level, the entry in the angle, sage
  // green shutters.
  [2366272914, {
    extra: { front: -2.7487 }, parts: [P(-9.5, -1.1, -4.5, 4.5, 4.9, 6.7, 'gable', 'u'), P(-1.2, 9.5, -4.5, 4.2, 3.4, 5.3, 'gable', 'u')], style: siding('#bfb3a0', '#bab7ad', trim), fit: inside(base(.3)), driveway: P.drive(-7.2, 4.5, 3.4),
    add: [P.chimney(8.7, -.6, 6.3, '#83604f', .9, .7), overhead(.12, 2.9, 2.1), wainscot('front', .205, .44, 1.35, '#b0725a'), grid(pair(.325, 1.5, .55, 1.1), [2, 2]), ...[.115, .32].map(u => shut(grid(pair(u, 1.5, 3.1, 1.25), [2, 2]), '#6f7763')), door(.5, '#e8e6e0', 1), stoop(.462, .54, 1.4, { deckColour: '#a98564', skirtColour: '#a98564', railing: true, ...iron('#e4e0d8') }), shut(grid(three(.67, 2.4, 1.25, 1.3), [2, 2]), '#6f7763'), shut(sash(.92, .9, null, 1.25, 1.3), '#6f7763')],
    planting: [bush(.45, 2, .8, '#7ca04a', 1.2), bush(.58, 1.2, .7, '#7ca04a', 1.2)],
  }],
]);
picture(5341, 'Shagbark Drive', [2857.28, 3462.39], [], [
  // Raised ranch behind the maples: cream lap over a garage level, dark grey roof.
  [2354225911, { wall: 'siding', wallColour: '#cfc4aa', roofColour: '#75706a', trim: '#e2dccb', garage: doors(2) }],
]);
picture(5342, 'Shagbark Drive', [2857.28, 3462.39], [
  // Long cream lap garage: two overhead doors and a man door toward the gravel yard, brown shingles, two small windows in the gable end.
  [2269859812, {
    from: 'house', kind: 'garage', extra: { front: -2.8985 }, parts: [Q(-6.4, 6.4, -4.1, 4.1, 2.6, 4.3, 'gable', 'u')], style: siding('#e6e1d4', '#b3a08f', trim), fit: { ...base(.15), ...shop }, driveway: Q.gravel(1.8, 4.1, 7.5),
    add: [man(.09, 'front', '#dcd6ca'), overhead(.46, 2.9, 2.15, 'front', '#e4ddcf'), overhead(.8, 2.9, 2.15, 'front', '#e4ddcf'), sash(.33, .9, null, .95, 1, 'right'), sash(.79, .8, null, .8, 1.2, 'right')],
  }],
]);

// ================================================= East Third Street

P = lot(1509.01, 2103.24, 3.1084, 232.62, 232.62, 26.75);
Q = lot(1478.54, 2102.47, 3.1084, 232.27, 232.27, 28.5);
S = lot(1461.78, 2099.33, 3.153, 232.06, 232.06, 32.25);
picture(5343, 'East 3rd Street', [1487.49, 2133.87], [
  // White lap cottage with sage green end walls, grey hip roof: black shutters, a storm door in a grey frame.
  [2437101501, {
    parts: [P(-5.2, 5.2, -4.2, 4.2, 2.65, 4, 'hip', 'u')], style: siding('#e9eaed', '#9b9894', trim), fit: base(.35), add: [...['left', 'back'].map(f => boards(f, 0, 1, -.05, 2.5, '#a3ae9f', 'siding')), shut(pair(.215, 1.45, .75, 1.25), '#3d4247'), framed(door(.45, '#dfe2e4', .35), '#8e9296'), shut(sash(.72, .85, null, .95, 1.1), '#3d4247'), sash(.35, .9, null, .8, 1.25, 'left')],
    planting: [bush(.3, 1, .5, '#6d8f45', 1.2), bush(.64, 1, .5, '#7d9f50', 1.8), bush(.88, 1.3, 1.1, '#7a9a55', 1.8)],
  }],
], [
  // The white garage behind it, a panelled door in its gable.
  [2442390601, { wall: 'siding', wallColour: '#e9eaed', roofColour: '#c9c9c6', trim, garage: doors(1) }, { kind: 'garage', from: 'shed' }],
]);
picture(5344, 'East 3rd Street', [1487.49, 2133.87], [
  // Brown brick ranch, burgundy steel hip roof: a wide garage opening at the left, tall windows over cream panels, a white storm door on two steps.
  [2431534440, {
    parts: [Q(-11.8, 11.8, -5, 5, 2.85, 4.5, 'hip', 'u')], style: steelRoof(brick('#9c7564', '#93636b', trim)), fit: base(.3), driveway: Q.gravel(-7.9, 5, 5.2),
    add: [overhead(.165, 4.9, 2.2, 'front', '#34312f'), ...[.35, .45, .735].map(u => sash(u, .95, null, .95, 1.35)), ...[.35, .45, .735].map(u => boards('front', u - .021, u + .021, .28, 1.15, '#cfc5b0', 'plain')), door(.578, '#e6e4dc', .3), stoop(.55, .61, 1.1, { railing: true, ...iron() })], planting: [bush(.84, 2, 2.6, '#6f8f42', 2.8)],
  }],
  // The garage beside it: cream lap, the same burgundy steel, a dark open bay and a brick corner toward the house.
  [2247568825, {
    from: 'house', kind: 'garage', extra: { front: 3.153 }, parts: [S(-4.5, 4.5, -5.6, 5.6, 2.75, 4.3, 'hip', 'v')], style: steelRoof(siding('#d3c9b2', '#93636b', trim)), fit: { ...base(.12), ...shop }, driveway: S.gravel(1, 5.6, 3.6), add: [overhead(.61, 2.7, 2.1, 'front', '#34312f'), boards('front', .88, 1, -.05, 2.5, '#9c7564', 'brick')],
  }],
]);

// ================================================= Grandview Street

P = lot(-1256.45, 1113.93, 5.4641, 217.733, 217.87, 20.5);
Q = lot(-1265.83, 1135.41, 5.09, 217.922, 218.05, 21.5);
picture(5345, 'Grandview Street', [-1287.49, 1115.85], [
  // Grey-tan brick ranch, light brown hip roof: a cream double garage door in the end, a tan side door by the corner, dark sashes down the long wall.
  [78888322, {
    extra: { front: 5.4641 }, parts: [P(-4.7, 4.7, -9.8, 9.8, 2.7, 4.7, 'hip', 'v')], style: brick('#c6bdb0', '#b39a88', trim), fit: base(.15), driveway: P.drive(-.1, 9.8, 5.4),
    add: [overhead(.48, 4.7, 2.15, 'front', '#cdc0ad'), man(.032, 'right', '#d3c9bb'), framed(pair(.185, 1, .85, 1.3, 'right'), '#4d4640'), door(.365, '#cfc5b5', .15, 'right'), framed(pair(.505, 1.5, .7, 1.4, 'right'), '#4d4640'), framed(pair(.72, 1, .95, 1.1, 'right'), '#4d4640')],
    planting: [bush(.92, 1, 1.3, '#b5ad4c', 1.8), ...[.12, .2, .26].map(u => ({ ...bush(u, 1, .9, '#a9ad4e', 1.7), face: 'right' }))],
  }],
  // Twin house in red-brown brick, grey hip roof: a dark storm door beside hanging baskets, two single garage doors under a shallow hipped bay.
  [70043942, {
    extra: { front: 5.09 }, parts: [Q(-12.4, 12.4, -5.9, 5.6, 2.7, 4.9, 'hip', 'u'), Q(-2.8, 4.4, 0, 5.9, 2.72, 4.3, 'hip', 'v')], style: brick('#9a7a68', '#a9a7a1', trim), fit: base(.15), driveway: Q.drive(.8, 5.9, 6.6),
    add: [sash(.12, .85, null, .85, 1.25), pair(.24, 1.5, .75, 1.35), door(.325, '#55514d', .15), overhead(.462, 2.7, 2.1), overhead(.6, 2.7, 2.1), boards('front', .4, .665, 2.15, 2.68, '#ecece8', 'siding'), door(.735, '#e4e4e0', .15), pair(.82, 1.5, .75, 1.35), sash(.94, .85, null, .85, 1.25)],
    planting: [bush(.15, .7, .4, '#8a5f45', .8), bush(.24, .7, .4, '#7d9a4a', .9)],
  }, 4929],
]);

// ================================================= Highway 36 service road

P = lot(1596.43, 3675.31, .0143, 226.35, 226.35, 20);
picture(5348, 'Chicago-Kansas City Expressway', [1629.91, 3731.95], [
  // Cream ribbed steel warehouse beside the bypass: blank walls, a low-pitched gable end and grey-white trim.
  [1465172213, {
    maxDistance: 60, extra: { front: .0143 }, parts: [P(-13.2, 13.2, -22.7, 22.7, 6.1, 8, 'gable', 'v')], style: steel('#e4e0cd', '#d9d8d2', '#d3cfc0'), fit: { ...base(.12), ...shop, noSign: true }, add: [.33, .66].map(u => boards('left', u, u + .004, 0, 6, '#cbc7b8', 'plain')),
  }],
]);

// ================================================= Montgomery Street, east end

P = lot(1624.84, 1604.65, -0.0265, 229.3, 229.3, 17.5);
Q = lot(1617.59, 1621.76, -0.0265, 229.19, 229.19, 34.5);
S = lot(1593.12, 1607.13, -0.0265, 230.65, 230.65, 19.25);
picture(5349, 'Montgomery Street', [1597.56, 1586.04], [
  // White lap house, grey shingles: gable end to the lane with a tan-framed triple window, a long glazed porch under a lean-to roof on the north side.
  [2278135696, {
    parts: [P(-5.2, 5.2, -5.6, 3.4, 2.95, 5.5, 'gable', 'u'), P(-5.2, 4.3, 3.3, 5.7, 2.4, 3.1, 'shed', 'u')], style: siding('#e1e2e3', '#7f8083', trim), fit: inside(base(.35)), driveway: P.gravel(-1, 5.7, 3.2),
    add: [glass('front', .52, 7.4, .85, 1.2, '#55595d', [7, 1]), door(.105, '#74787c', .35, 'right'), framed(three(.407, 2.4, .8, 1.3, 'right'), '#b9a98f'), sash(.79, .9, null, .8, 1.3, 'right')], planting: [.35, .55, .9].map(u => ({ ...bush(u, 1.1, 1, '#6d8f45', 1.6), face: 'right' })),
  }],
  // Weathered board shed, its lane side painted white: a wide dark opening in the gable, tall weeds in front.
  [2450814791, {
    parts: [Q(-3.3, 3.3, -4, 4, 2.4, 3.6, 'gable', 'v')], style: siding('#938d86', '#92949a', '#8a857f', { condition: 'worn' }), fit: { ...base(.08), ...shop }, add: [overhead(.53, 1.8, 2, 'front', '#34312f'), boards('right', 0, 1, -.05, 2.35, '#cbcdcb', 'siding')], planting: [.2, .45, .75].map(u => bush(u, 1, 1.4, '#6f8f3f', 2)),
  }],
]);
picture(5350, 'Montgomery Street', [1597.56, 1586.04], [
  // Old white shingle cottage under the pines, brown roof: two tall sashes and a barred dark storm door, paint flaking along the sill.
  [2363506756, {
    parts: [S(-3.6, 3.6, -4.4, 4.4, 3, 4.9, 'gable', 'u')], style: siding('#dddcd4', '#aa9b8c', '#d9d7ce', { condition: 'worn' }), fit: base(.35, '#8f8a81', 'block'), add: [sash(.335, .75, null, .65, 1.6), sash(.72, .75, null, .65, 1.6), door(.873, '#38332f', .35), pair(.35, 1.4, .7, 1.5, 'right')],
  }],
]);

// ================================================= Peacher Street

P = lot(-1150.12, 1916.49, -1.6738, 219.71, 219.64, 20);
Q = lot(-1194.90, 1918.39, 1.546, 221.386, 221.6, 18.5);
picture(5351, 'Peacher Street', [-1174.32, 1926.17], [
  // White lap ranch, grey hip roof, dark green shutters: a brown railed deck at the door and an arched white steel carport over the drive.
  [1530769426, {
    extra: { front: -1.6738 }, parts: [P(-9.5, 9.5, -4.2, 4.2, 2.6, 4.3, 'hip', 'u')], style: siding('#e3e4e8', '#939699', trim), fit: { ...base(.35), streetDetails: [front(P, 4.9, 9.4, 4.7, (g, f) => {
      const ring = [[0, 1.95], [.35, 2.35], [2.25, 2.85], [4.15, 2.35], [4.5, 1.95]];
      ring.slice(1).forEach(([u, y], i) => { const [a, b] = ring[i]; for (const [k, c] of [[0, '#dfe1e1'], [-.03, '#a9adae']]) g.face([f.p(a, b + k, 0), f.p(u, y + k, 0), f.p(u, y + k, 5.4), f.p(a, b + k, 5.4)][k ? 'reverse' : 'slice'](), c, 'METAL'); });
      for (const d of [.06, 2.7, 5.4]) { for (const u of [0, 4.44]) g.box(f, u, 0, .06, 1.97, d, .06, '#ececea'); ring.slice(1).forEach(([u, y], i) => { const [a, b] = ring[i]; g.face([f.p(a, b - .09, d), f.p(u, y - .09, d), f.p(u, y, d), f.p(a, b, d)], '#f1f1ef', 'PLAIN', f.n); }); }
    })] }, driveway: P.drive(7.1, 4.6, 5.4, undefined, 5.6),
    add: [shut(pair(.1, 1.1, .75, 1.3), '#46584f'), shut(three(.445, 2.1, .75, 1.35), '#46584f'), door(.6, '#e8e8e4', .4), sash(.72, .95, null, .85, 1.25), porch(.52, .74, 1.8, 'none', 0, { railing: true, colour: '#6d4f3e', deckColour: '#6d4f3e', stepAt: .1 })],
    planting: [bush(.03, 1, 1.8, '#4e6b35', 1.2), bush(.14, 1.1, 1.6, '#a9b04a', 1.4), bush(.27, 1.1, 1.8, '#b3b34c', 1.6), bush(.4, 1, 1.2, '#7d9a4a', 1.2)],
  }],
]);
picture(5352, 'Peacher Street', [-1174.32, 1926.17], [
  // Sage-grey lap ranch, grey roof: a gabled double garage comes forward at the left with a round vent, railed wooden steps climb to the door in the
  // angle, dark shutters and a clipped hedge along the front.
  [1645816424, {
    extra: { poly: [[-9.65, -2.45], [-4.85, -2.45], [-4.85, -8.45], [2.65, -8.45], [2.65, -2.45], [9.35, -2.45], [9.35, 6.55], [-2.55, 6.55], [-2.55, 8.25], [-9.65, 8.25]].map(p => Q.world(...p)) },
    parts: [Q(-9.6, -2.6, -2.4, 8.2, 3.05, 4.7, 'gable', 'v'), Q(-5, 9.3, -2.4, 6.5, 2.95, 4.8, 'gable', 'u'), Q(-4.8, 2.6, -8.4, -2.3, 2.6, 3.3, 'shed', 'u')], style: siding('#b7bfba', '#999794', trim), fit: inside(base(.5)), driveway: Q.drive(-6.1, 8.2, 5.4),
    add: [overhead(.185, 4.5, 2.2), vent(.185, 3.5, 'front', .5, .5), door(.4, '#c3c9c5', .6), stoop(.385, .455, 1.7, { railing: true, colour: '#6f5f54', deckColour: '#6f5f54', skirtColour: '#6f5f54' }), shut(sash(.49, .95, null, .85, 1.25), '#3c4a52'), shut(pair(.58, 1.6, .85, 1.25), '#3c4a52'), shut(sash(.78, .95, null, .85, 1.25), '#3c4a52'), shut(sash(.92, .95, null, .85, 1.25), '#3c4a52')],
    planting: [.5, .57, .65, .73, .8, .88].map(u => bush(u, .9, .7, '#3a4f33', 1.4)),
  }, 4664],
]);

// ================================================= Boyd Street

P = lot(-562.40, 275.15, 4.735, 230.064, 229.76, 19);
Q = lot(-607.85, 249.85, 1.592, 227.013, 227.47, 20);
S = lot(-603.25, 243.20, 1.619, 227.68, 227.68, 15.5);
picture(5354, 'Boyd Street', [-585.34, 264.3], [
  // Tan board house, slate-blue hip roof: brick-red shutters, a broad picture window, a white garage door in the right-hand bay.
  [418, {
    parts: [P(-9.1, 9.1, -6.4, 2.8, 2.75, 4.7, 'hip', 'u'), P(-9.1, -1.4, -1, 6.6, 2.75, 4.2, 'hip', 'v')], style: siding('#bdb09d', '#757982', trim), fit: base(.3), driveway: P.drive(6, 2.7, 3.4),
    add: [shut(pair(.19, 1.9, .85, 1.25), '#9c4038'), shut(three(.59, 2.7, .85, 1.25), '#9c4038'), door(.47, '#6b4a3e', .3), overhead(.833, 2.7, 2.1)], planting: [bush(.06, 1.2, 1.9, '#5d7c3c', 2), bush(.34, 1, .8, '#4d6a35', 1.4), bush(.56, 1.1, .8, '#3e5a30', 1.6)],
  }, 4697],
]);
picture(5355, 'Boyd Street', [-585.34, 264.3], [
  // White lap house, brown-grey hip roof, slate shutters: a deep railed porch on white posts fills the angle beside the front wing.
  [405, {
    parts: [Q(-10.6, 4.7, -4.9, 5, 2.85, 5, 'hip', 'u', roofed), ...rooms(Q, 2.85, [-10.6, -4.2, -4.9, 5]), Q(-4.3, 4.6, -4.9, 2.5, 2.5, 2.5, 'flat', 'u'), Q(4.5, 10.6, -4.9, .6, 2.42, 3.8, 'gable', 'u')], style: siding('#e0e0de', '#867e80', trim), fit: inside(base(.45)),
    add: [Q.chimney(-.8, -.5, 5.9, '#a45a48', .7, .6), ...[.11, .255].map(u => shut(sash(u, .95, null, .75, 1.3), '#73747f')), door(.375, '#5b4a45', .45), pair(.475, 1.5, .8, 1.3), pair(.6, 1.6, .8, 1.3), porch(.305, .715, 2.4, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .15, postTrim: false, railing: true, steps: 1, stepAt: .55 })],
    planting: [bush(.02, 1.3, 1.8, '#3f5a38', 2), ...[[.15, '#7d9a4a'], [.24, '#8aa050'], [.4, '#a35d73'], [.5, '#7d9a4a'], [.62, '#b0607a']].map(([u, c]) => bush(u, 3.2, .7, c, 1.5))],
  }, 5059],
], [
  // The open carport at its drive end: white ribbed steel gable roof on white posts.
  [398, { roof: 'gable', roofMaterial: 'metal', roofColour: '#dfe2e4', trim: '#dfe0dd', form: 'carport' }, { kind: 'carport', from: 'garage', extra: { door: null, coverThickness: .12, coverPosts: [-3.1, 0, 3.1].flatMap(u => [-3.9, 3.9].map(v => S.world(u, v))) } }, 5059],
]);

// ================================================= East Bridge Street

P = lot(1460.22, 1457.35, -0.022, 235.76, 235.76, 16.75);
Q = lot(1459.78, 1411.30, 3.1196, 237.3, 237.3, 22.5);
picture(5356, 'East Bridge Street', [1457.14, 1436.59], [
  // Cream lap ranch, burgundy steel roof: an open garage bay at the left, grey shutters, a wooden stoop at the storm door, clipped yews.
  [2345362716, {
    parts: [P(-6.9, 6.9, -5, 5, 2.95, 4.9, 'gable', 'u')], style: steelRoof(siding('#dfd4ac', '#96686d', trim)), fit: base(.5, '#d8d6cf', 'plain'), driveway: P.gravel(-4.9, 5, 3.4), entryWalk: P.walk(1.9, 6.3, 1.1),
    add: [overhead(.145, 2.6, 2.4, 'front', '#34312f'), shut(pair(.465, 1.6, .85, 1.35), '#71757c'), door(.64, '#d3d7da', .5), shut(sash(.83, 1, null, .85, 1.35), '#71757c'), stoop(.56, .73, 1.4, { deckColour: '#8e5f43', skirtColour: '#8e5f43', railing: true, colour: '#7b5a45' })],
    planting: [bush(.79, 1, 1, '#37522f', 1.4), bush(.89, 1, 1, '#37522f', 1.6), bed(.25, .54, 1, '#8a4a3a')],
  }, 4709],
]);
empty(2301706589, 5357, 'open lawn beside the house, no shed', [1455, 1418.75]);
picture(5357, 'East Bridge Street', [1457.14, 1436.59], [
  // White board cottage, blue-grey steel roof: a tall gable with paired shuttered sashes, a lower hipped front on the right with a dark recessed
  // door above weathered deck steps.
  [2416951107, {
    extra: { poly: [[-6.45, -5.55], [-.65, -5.55], [-.65, -11.75], [6.65, -11.75], [6.65, 2.1], [4.15, 2.1], [4.15, 10.05], [-6.45, 10.05]].map(p => Q.world(...p)) }, parts: [Q(-6.4, -.7, -5.5, 10, 3.05, 5.8, 'gable', 'v'), Q(-.8, 4.1, 2.05, 10, 2.9, 4.4, 'hip', 'u'), Q(-.6, 6.6, -11.7, 2, 2.6, 4.4, 'gable', 'v')],
    style: steelRoof(siding('#e6e8ea', '#8ea2b3', trim)), fit: inside(base(.7, '#b9b9b4', 'block')), entryWalk: Q.walk(.5, 11.8, 1.1),
    add: [...[.15, .285].map(u => shut(sash(u, .75, null, .75, 1.45), '#8b959b')), vent(.22, 4.7, 'front', .5, .3), door(.525, '#4a4d52', .7), shut(sash(.68, .95, null, .75, 1.45), '#8b959b'), porch(.42, .66, 1.8, 'none', 0, { railing: true, colour: '#6f5645', deckColour: '#7a6250', skirtColour: '#7a6250', steps: 3, stepAt: .4 })],
    planting: [bush(.1, .8, .5, '#7d9a4a', 1), bush(.3, .8, .4, '#6d8f45', 1)],
  }, 4710],
]);

// ================================================= Asher Street, the depot

P = lot(380.29, 2398.34, 4.431, 233.764, 233.67, 23.5);
Q = lot(328.21, 2390.58, 1.251, 233.997, 234.08, 17.5);
picture(5358, 'Asher Street', [352.48, 2418.56], [
  // The old railway depot: long dark brick house under a sweeping grey-green hip roof with deep eaves, stone belts at sill and lintel, green window
  // frames and door, a telegraph bay toward the track.
  [964479242, {
    parts: [P(-6.7, 6.3, -16.3, 16.3, 3.75, 7.8, 'hip', 'v', roofed), P(-4.9, 4.3, -13.8, 13.9, 3.45, 3.45, 'flat', 'v'), P(4.2, 5.4, -1.2, 2.6, 3.3, 3.3, 'flat', 'v')], style: brick('#86604f', '#a9a894', '#4f675b'), extra: { workshop: null }, fit: { ...inside(base(.2)), ...shop, noSign: true },
    add: [P.chimney(.5, -7, 8.7, '#86604f', .8, .6), ...['front', 'right', 'left', 'back'].flatMap(f => [[.72, .87], [2.85, 3]].map(([a, b]) => boards(f, 0, 1, a, b, '#c2a27c', 'plain'))), ...[.285, .69].map(u => framed(grid(pair(u, 1.9, .9, 1.9), [2, 2]), '#48635a')), door(.487, '#4a6656', .2), ...[.13, .24, .56, .68, .8, .9].map(u => framed(sash(u, 1.2, null, .9, 1.9, 'right'), '#48635a')), framed(pair(.478, 2, .9, 1.9, 'right'), '#48635a'),
      ...[.15, .3, .7, .85].map(u => framed(sash(u, 1.2, null, .9, 1.9, 'left'), '#48635a')), man(.5, 'left', '#4a6656')],
  }],
], [
  // The long steel warehouse across the tracks: tan ribbed walls, pale roof.
  [403559470, { wall: 'metal', wallColour: '#d6caa3', roofMaterial: 'metal', roofColour: '#d8d8d3', trim: '#cdbf98' }],
]);
picture(5359, 'Asher Street', [352.48, 2418.56], [
  // Scale-house shelter by the track: a small weathered board room under a brown hip roof that runs on over two brick piers.
  [844411351, {
    parts: [Q(-2.6, 2.6, -3.9, 3.8, 2.5, 4.3, 'hip', 'v', roofed), Q(-1.9, 1.9, -3.3, .5, 2.25, 2.25, 'flat', 'v')], style: siding('#bdbab3', '#a3917f', '#c9c7c0', { condition: 'worn' }), fit: { ...inside(base(.15)), ...shop, streetDetails: [
      front(Q, -1.9, 1.9, 3.3, (g, f) => { for (const u of [0, 3.25]) g.box(f, u, 0, .55, 1.35, 0, .55, '#86685a', 'BRICK').box(f, u + .18, 1.35, .2, 1.2, -.18, .2, '#5d5550'); }),
    ] },
    add: [sash(.3, .8, null, .85, 1.3, 'left'), sash(.27, .7, null, .85, 1.3), man(.62, 'front', '#c4c1ba')],
  }],
]);

// ================================================= Wilson Street

P = lot(-249.11, 1971.88, 4.633, 237.09, 237.09, 16.25);
Q = lot(-250.73, 1990.38, 4.7327, 236.572, 236.63, 13.25);
S = lot(-237.37, 2001.41, -1.6507, 235.98, 235.98, 25.5);
picture(5360, 'Wilson Street', [-269.94, 1993.54], [
  // White shingle ranch, dark slate roof: a wide three-part window, and a lower garage wing set back at the right, four lights across its door.
  [299342070, {
    parts: [P(-8, 3.7, -5.6, 5.3, 2.6, 5, 'gable', 'u'), P(3.6, 8.1, -5.3, 1.8, 2.5, 4.1, 'gable', 'u')], style: siding('#e8e9e6', '#777982', trim), fit: inside(base(.35)), driveway: P.drive(5.2, 1.8, 3.6),
    add: [sash(.135, .85, null, .75, 1.35), three(.335, 2.9, .75, 1.35), door(.6, '#55504c', .35), overhead(.79, 2.5, 2.1), pair(.165, 1.3, .8, 1.3, 'right'), sash(.68, .8, null, .95, 1, 'right')], planting: [{ ...bush(.45, 1.1, 1.6, '#7d9a55', 2), face: 'right' }],
  }],
]);
empty(487128229, 5361, 'one garage beside the house, no shed in front of it', [-245.89, 2000.15]);
picture(5361, 'Wilson Street', [-269.94, 1993.54], [
  // White shingle cottage under a white standing-seam roof: black shutters, a three-part window, a lavender-grey door up four grey steps.
  [730714171, {
    extra: { front: 4.7327 }, parts: [Q(-5.7, 5.6, -4.9, 5, 2.85, 5, 'gable', 'u')], style: steelRoof(siding('#e9e9e6', '#ecedee', trim)), fit: inside(base(.6, '#e2e2de', 'plain')), entryWalk: Q.walk(1.85, 6.3, 1.1),
    add: [...[.137, .888].map(u => shut(sash(u, .85, null, .75, 1.35), '#4a4a52')), shut(three(.475, 2.5, .75, 1.35), '#4a4a52'), door(.665, '#9c9ca8', .6), stoop(.63, .715, 1.4, { concreteColour: '#8f8f92', railing: true, ...iron('#e4e4e2') }), shut(pair(.3, 1.6, .75, 1.35, 'right'), '#4a4a52')],
    planting: [bush(.55, 1.6, 1.1, '#9aa84a', 2), bush(.79, 1.4, 1.7, '#7d9a4a', 1.7), bush(.05, 1, .5, '#8fa06a', 1.2)],
  }],
  // Cream lap garage behind, low dark bowed gable, pale lavender door.
  [823002787, {
    parts: [S(-2.7, 2.3, -3.2, 6.4, 2.35, 3.2, 'gable', 'v')], style: siding('#dccfb6', '#77787a', trim), fit: { ...inside(base(.1)), ...shop }, add: [overhead(.47, 2.6, 1.9, 'front', '#c5c4d0')],
  }],
]);

// ================================================= South Mitchell Avenue, storage units

P = lot(1351.60, 2392.62, 4.699, 229.498, 229.49, 15.75);
Q = lot(1369.80, 2392.65, 4.699, 229.306, 229.31, 34);
S = lot(1303.76, 2413.11, 1.5576, 229.07, 229.07, 24.75);
// Two rows of storage units: twelve white roll-up doors in a dark green front, olive ribbed end walls, white steel roof.
const units = L => ({
  from: 'house', kind: 'industrial', maxDistance: 60, parts: [L(-18.4, 18.4, -4.8, 4.8, 3.05, 5, 'gable', 'u')], style: steel('#bbb9a1', '#eceded', '#dfe2e0'), fit: { ...base(.1), ...shop, noSign: true },
  add: [...['front', 'back'].map(f => boards(f, 0, 1, -.05, 3.05, '#465e55', 'metal')), ...['front', 'back'].flatMap(f => Array.from({ length: 12 }, (_, i) => ({ ...overhead((i + .5) / 12, 2.35, 2.35, f, '#e6e9ea'), panels: [1, 5] })))],
});
picture(5362, 'South Mitchell Avenue', [1333.14, 2421.79], [[356286462, units(P)], [638982432, units(Q)]]);
picture(5363, 'South Mitchell Avenue', [1333.14, 2421.79], [
  // Low grey steel lean-to behind the board fence, its roof falling to one side, blank toward the yard.
  [823000003, { parts: [S(-2.1, 2.1, -8, 8, 2.4, 2.9, 'shed', 'v')], style: steel('#b0b3ba', '#d3d5d5', '#d9dadb'), fit: { ...base(.1), ...shop }, add: [] }],
]);

// ================================================= West Calhoun Street

P = lot(-458.37, 1572.08, 6.258, 231.265, 231.32, 17);
picture(5364, 'West Calhoun Street', [-454.15, 1552.69], [
  // Narrow white lap gable-front, dark roof, brick stack: a boxed bay window behind the dogwood, a side porch with red-brown rails.
  [593679487, {
    parts: [P(-2.9, 2.9, -6.3, 6.3, 3.3, 5.5, 'gable', 'v')], style: siding('#e8e8e2', '#646468', trim), fit: { ...base(.5), ...shop, streetDetails: [front(P, -1.3, 1.3, 6.3, (g, f) => { g.box(f, 0, .7, 2.6, 2.5, .6, .6, '#e8e8e2', 'SIDING', { bottom: true }).box(f, -.1, 3.2, 2.8, .16, .75, .75, '#646468'); for (const u of [.15, .95, 1.75]) g.quad(f, u, 1.35, .7, 1.6, .62, '#5a656b'); })] },
    add: [P.chimney(-.4, -1, 6.3, '#8d5a4c', .6, .6), porch(.54, .93, 2.1, 'shed', 3, { face: 'left', roofRise: .4, surveyedSupports: true, colour: '#8a5546', postColour: trim, postWidth: .15, postTrim: false, railing: true, steps: 0, deckColour: '#7d4a3c', skirtColour: '#7d4a3c' }), door(.75, '#8b8d8c', .5, 'left'), sash(.62, .75, null, .75, 1.4, 'left')],
    planting: [bush(.8, 1.4, 2.4, '#d9d6c8', 2.4)],
  }, 5028],
]);

// ================================================= Clay Street

P = lot(-828.41, 1882.24, 6.251, 229.419, 229.59, 28);
picture(5366, 'Clay Street', [-830.3, 1850.43], [
  // White lap Cape Cod, dark brown roof: two gabled dormers, a big brick stack on the ridge, grey shutters, brick steps with white rails, a sunroom
  // wing at the left and clipped hedges.
  [1058143931, {
    parts: [P(-5, 5.8, 1, 9.6, 3, 6.1, 'gable', 'u'), P(-7.5, -4.9, 2, 8.9, 2.65, 4, 'gable', 'u'), P(-2.5, 5.8, -9.7, 1.1, 2.9, 5.4, 'gable', 'v')], style: siding('#e6e8ed', '#766b66', trim), driveway: P.drive(-9.9, 1, 3), fit: { ...inside(base(.5)), streetDetails: [front(P, -1.45, -.35, 5.4, stackOf('#97594a', 5.2, 7.3))] }, entryWalk: P.walk(.3, 11.4, .9, 11.4, -8.4),
    add: [pair(.105, 1.5, .85, 1.35), ...[.355, .695].map(u => shut(grid(sash(u, 1.05, null, .8, 1.55), [2, 2]), '#7f7f85')), door(.52, '#e4e6ea', .5), stoop(.48, .565, 1.4, { concreteColour: '#97594a', railing: true, ...iron('#eeeeec') }), ...[.365, .69].map(u => ({ kind: 'dormer', face: 'front', u, style: 'gable', w: 1.7, wallHeight: 1.25, layout: 'single', windowHeight: 1.1 }))],
    planting: [...[.02, .1, .2, .29, .38, .45].map(u => bush(u, 1.4, 1, '#3c5233', 1.5)), ...[.6, .69, .78, .87].map(u => bush(u, 1.4, .9, '#3c5233', 1.5))],
  }, 5053, 5054],
], [
  // Its garage behind: cream lap gable with a white door, the same brown roof.
  [827900986, { wall: 'siding', wallColour: '#ddd4c6', roofColour: '#766b66', trim }, null, 5053, 5054],
]);

// ================================================= Montgomery Street west

P = lot(1141.61, 1557.11, 3.1322, 239.45, 239.26, 28.5);
Q = lot(1165.86, 1552.87, 3.1282, 239.662, 239.69, 34.75);
S = lot(1161.64, 1575.71, 3.174, null, 239.7, 14);
empty(86070952, 5368, 'open lawn with a swing set', [1163.4, 1624.4]);
picture(5369, 'Montgomery Street', [1171.35, 1591.43], [
  // Tan ribbed shop with a white gable and louvre: white overhead door, half-glazed door, a big steel-sash window, two plain windows down the side.
  [200470035, {
    from: 'house', kind: 'garage', parts: [S(-3.9, 4, -6.6, 6.65, 2.75, 4.5, 'gable', 'v')], style: steel('#bd9a7a', '#d5d8d9', '#eceeee'), fit: { ...base(.1), ...shop, streetDetails: [front(S, -3.9, 4, 6.67, peakFace(2.72, 4.42, '#e6e9ee', 'METAL')), front(S, -3.9, 4, 6.65, (g, f) => g.quad(f, 2.1, 1.35, 1.35, .45, .1, '#4d5357'))] },
    add: [overhead(.355, 2.8, 2.25, 'front', '#eceae4'), man(.63, 'front', '#e4e6e6', .85), grid(framed(sash(.823, 1.75, null, .65, 1.8), '#dfe2e2'), [4, 5]), vent(.48, 3.35, 'front', .55, .8, '#9ea3a6'), sash(.265, 1, null, .75, 1.4, 'right'), sash(.508, .9, null, .6, 1.6, 'right')],
  }],
  // Tall cream ribbed steel building with blue corner trim, pale roof.
  [684616886, {
    from: 'house', kind: 'industrial', maxDistance: 60, extra: { front: 3.1322 }, parts: [P(-10.8, 10.8, -22.1, 22.1, 4.6, 7.7, 'gable', 'v')], style: steel('#e2dcc3', '#dcdcd9', '#4f6f98'), fit: { ...base(.12), ...shop, noSign: true }, add: [],
  }],
  // White ribbed steel shed behind, black roof edge, one small slider window.
  [543100282, {
    from: 'house', kind: 'garage', extra: { front: 3.1282 }, parts: [Q(-4, 4, -5.4, 5.4, 2.85, 4.1, 'gable', 'v')], style: steel('#e9ebee', '#63666b', '#34363b'), fit: { ...base(.1), ...shop }, add: [glass('front', .51, 1.25, 1.3, .75, '#5a6066', [2, 1])],
  }, 4808],
]);

// ================================================= Springhill Street

picture(5370, 'Springhill Street', [-301.08, 1172.08], [], [
  // White lap house deep in the maple shade, brick below at the low end.
  [912, { wall: 'siding', wallColour: '#e6e7e7', roofColour: '#a19a94', trim }],
]);

// ================================================= Garr Field Avenue

P = lot(-1002.86, 2234.52, 1.557, 225.923, 225.97, 21.75);
empty(549052738, 5373, 'a bare concrete foundation in the lawn, the house gone', [-957.4, 2241.6]);
picture(5374, 'Garr Field Avenue', [-975.78, 2235.74], [
  // Slate-blue lap house, brown roof: a tall gabled garage wing with one wide open bay, a shuttered attic window above, the body of the house set
  // back behind the pear tree.
  [1618486554, {
    parts: [P(-8.9, 8.9, -7.9, 5.6, 3.1, 6.6, 'gable', 'u'), P(.5, 8.4, 5, 11.2, 3.1, 6.4, 'gable', 'v'), P(-1.2, 5.4, -11.1, -7.8, 2.9, 4.6, 'gable', 'v')], style: siding('#747d8e', '#95857a', trim), fit: inside(base(.3)), driveway: P.drive(4.4, 11.2, 5.8),
    add: [overhead(.747, 4.7, 2.2, 'front', '#4a4543'), shut(gableLight(.747, .85, 3.9, 1.35), '#3f3f45'), pair(.16, 1.6, .8, 1.4), door(.42, '#d9d9d6', .3), sash(.33, .9, null, .8, 1.4)], planting: [bush(.3, 1.6, .7, '#d9d3cd', 1.8), bush(.42, 2, .7, '#8aa050', 1.8)],
  }],
]);

// ================================================= Old Highway 190 south

P = lot(-1074.67, 118.67, 4.7236, 223.331, 222.7, 35.5);
Q = lot(-1148.67, 144.01, 1.0604, 225.005, 225.15, 32);
picture(5375, 'Old Highway 190', [-1110.49, 134.53], [
  // White lap ranch on the rise, brown roof: a gabled brick bay with a white grid window, a railed porch beside it, red-brown shutters.
  [79336610, {
    maxDistance: 45, extra: { front: 4.7236 }, parts: [P(-11, 11, -4.6, 6, 3.1, 6.1, 'gable', 'u'), P(-1.4, 4.4, 5, 7.7, 3, 5.1, 'gable', 'v'), P(-3.2, 11, -7.9, -4.5, 2.7, 3.6, 'shed', 'u')], style: siding('#e9e9e6', '#8e8173', trim),
    fit: { ...inside(base(.4)), streetDetails: [front(P, -1.4, 4.4, 7.72, peakFace(3.05, 5, '#97796a', 'BRICK'))] }, driveway: P.drive(-8.2, 6, 5),
    add: [boards('front', .437, .7, -.05, 3.1, '#97796a', 'brick'), grid(sash(.555, 1.7, null, 1, 1.6), [4, 4]), porch(.3, .437, 1.7, 'shed', 3, { roofRise: .35, colour: white, postWidth: .16, postTrim: false, railing: true, steps: 1, stepAt: .1 }), door(.33, '#dfdfdb', .4), sash(.4, 1, null, .8, 1.5), overhead(.13, 4.8, 2.2, 'front', '#4a4745'),
      shut(sash(.845, .95, null, .85, 1.5), '#80503f'), ...[.32, .58].map(u => shut(sash(u, .95, null, .85, 1.4, 'right'), '#80503f'))],
    planting: [[.44, '#a35d73', .6], [.48, '#b3b34c', .9], [.55, '#b3b34c', .9], [.73, '#3e5a30', .6], [.78, '#a9b04a', 1.1], [.88, '#8aa050', .6]].map(([u, c, h]) => bush(u, 1.4, h, c, 1.4)),
  }],
]);
picture(5376, 'Old Highway 190', [-1110.49, 134.53], [
  // Long cream lap ranch, grey roof: a timber ramp deck at the side door, brown shutters, a big gable crossing toward the road.
  [78808611, {
    maxDistance: 45, extra: { front: 1.0604 }, parts: [Q(-13, -1.7, .8, 9.1, 3, 5.2, 'gable', 'u'), Q(-1.9, 5.2, -12, 9.1, 3.05, 6, 'gable', 'v'), Q(5.1, 8, -6, 8.7, 2.9, 4.2, 'gable', 'u'), Q(-6.4, -1.8, -12, .9, 2.9, 4.6, 'gable', 'u')], style: siding('#ddd6c6', '#8f8e8f', trim), fit: inside(base(.35)),
    add: [door(.198, '#a3988c', .4), shut(sash(.355, 1, null, .85, 1.3), '#8a5a3c'), shut(sash(.512, .95, null, .85, 1.3), '#8a5a3c'), shut(sash(.745, 1, null, .85, 1.4), '#8a5a3c'), shut(pair(.815, 1.4, .85, 1.4), '#8a5a3c'), porch(.155, .43, 1.9, 'none', 0, { railing: true, colour: '#a26d49', deckColour: '#9b6a48', skirtColour: '#9b6a48', stepAt: .97 })],
  }],
]);
P = lot(-1141.94, 102.50, 1.5304, 225.204, 225.25, 28.5);
picture(5377, 'Old Highway 190', [-1110.49, 134.53], [], [
  // Small open shelter behind the new garage: tan-grey roof on posts.
  [70167103, { roof: 'gable', wall: 'siding', roofColour: '#b7aba1', trim: '#a9a29a', form: 'carport' }, { kind: 'carport', from: 'garage', extra: { door: null, coverThickness: .14, coverPosts: [-2.5, 2.5].flatMap(u => [-3.2, 3.2].map(v => P.world(u, v))) } }],
]);

// ================================================= Peacher Street south

P = lot(-1167.60, 1795.26, -1.549, 224.139, 224.43, 14.5);
Q = lot(-1204.62, 1795.64, 1.5498, 225.522, 225.57, 16.25);
picture(5378, 'Peacher Street', [-1186.38, 1808.18], [
  // Cream lap ranch, pale grey-brown hip roof: a wide gabled porch on white posts with a round vent, maroon shutters, a white double garage at the
  // left end.
  [1735081116, {
    parts: [P(-10.1, 10.1, -5.4, 4.7, 2.75, 5, 'hip', 'u')], style: siding('#d6cfbf', '#b9b4ab', trim), fit: inside(base(.4)), driveway: P.drive(-7.4, 4.7, 5.6),
    add: [overhead(.13, 4.7, 2.15), shut(sash(.375, .95, null, .75, 1.4), '#7c4450'), door(.61, '#ece9e2', .4), shut(sash(.7, .9, null, .75, 1.4), '#7c4450'), shut(sash(.875, 1.05, null, .75, 1.5), '#7c4450'), shut(sash(.3, 1, null, .75, 1.4, 'right'), '#4a4550'),
      porch(.275, .745, 2.3, 'gable', 3, { roofRise: 1.6, gableSiding: true, colour: white, postWidth: .24, postTrim: false, steps: 0, concreteColour: '#cfcbc3' })], planting: [[.35, '#a35d73'], [.78, '#8aa050'], [.86, '#8a5a50'], [.95, '#8aa050']].map(([u, c]) => bush(u, 1, .5, c, 1.2)),
  }],
]);
picture(5379, 'Peacher Street', [-1186.38, 1808.18], [
  // Blue lap cottage, grey roof: a gabled porch with white rails and lattice under it, white-framed sashes, an open breezeway roof on posts to the
  // right.
  [1672305740, {
    extra: { front: 1.5498 }, parts: [Q(-8.1, .4, -5.8, 5.9, 2.7, 5, 'gable', 'u'), Q(.3, 8.1, -5.8, -.5, 2.55, 3.9, 'gable', 'u'), Q(.4, 5.8, -.6, 3.2, 2.35, 2.8, 'shed', 'u', open(trim, 1, .14))], style: siding('#9aadbb', '#8b8d92', trim), fit: { ...base(.45), streetDetails: [front(Q, .8, 2.7, -.48, (g, f) => g.box(f, -.06, .35, 2.02, 2.1, .05, .05, trim).quad(f, 0, .4, .92, 1.98, .06, '#4c4f52').quad(f, .98, .4, .92, 1.98, .06, '#4c4f52'))] },
    add: [framed(pair(.105, 1.25, .75, 1.45), trim), porch(.225, .455, 1.9, 'gable', 2, { roofRise: 1.2, gableSiding: true, colour: white, postWidth: .22, postTrim: false, railing: true, steps: 0, skirtColour: '#dcdcd8' }), door(.29, '#dfe2e2', .45), three(.385, 1.9, .75, 1.4), sash(.475, .6, null, .85, 1.3), ...[.36, .62].map(u => sash(u, .65, null, .8, 1.4, 'left'))],
    planting: [bush(.15, 1, .4, '#8aa050', 1), bush(.24, 2.4, .5, '#a35d73', 1), bush(.47, 1.2, .9, '#7d9a4a', 1.1)],
  }, 4639],
]);

// ================================================= Polk Street west end

P = lot(-1320.69, 1407.20, 5.9162, 225.103, 224.74, 23.5);
Q = lot(-1354.64, 1406.65, 6.255, 223.625, 223.58, 22);
picture(5380, 'Polk Street', [-1343.54, 1381.62], [
  // Dark plum brick ranch, brown hip roof: white-framed windows high in the end wall over a low brick garden wall.
  [79857045, {
    extra: { front: 5.9162 }, parts: [P(-5.9, 5.8, -12.3, 11.8, 2.75, 5.3, 'hip', 'v'), P(4.6, 9.2, -2.3, 4.3, 2.6, 3.7, 'hip', 'u')], style: brick('#6c5653', '#7d6a60', trim), fit: inside(base(.35)),
    add: [...[.265, .61].map(u => framed(pair(u, 1.75, 1.1, 1.35), trim)), ...[.12, .3, .7, .86].map(u => framed(pair(u, 1.5, 1, 1.35, 'left'), trim)), door(.5, '#dcdad4', .35, 'left'), sash(.16, .95, null, 1.1, 1.3, 'right'), sash(.3, .95, null, 1.1, 1.3, 'right')],
  }, 4917],
]);
picture(5381, 'Polk Street', [-1343.54, 1381.62], [
  // Red brick house, grey roof, sea-green trim: a deep front porch between two brick ends on green posts, white shutters, green lap in the gables.
  [70670807, {
    parts: [Q(-11.3, 11.3, -6.5, 6.5, 2.9, 6.2, 'gable', 'u', roofed), ...rooms(Q, 2.9, [-11.3, -3.2, -6.5, 6.5], [4.6, 11.3, -6.5, 6.5]), Q(-3.3, 4.7, -6.5, 4.3, 2.5, 2.5, 'flat', 'u')], style: brick('#9c7361', '#9a9692', '#b3cabd'), fit: { ...inside(base(.4)), streetDetails: ['left', 'right'].map(w => side(Q, w, w === 'left' ? -11.33 : 11.33, -6.5, 6.5, peakFace(2.9, 6.05, '#b3cabd'))) },
    add: [boards('front', .36, .705, .35, 2.62, '#b3cabd', 'siding', { wallAt: Q.world(.7, 4.3) }), shut(sash(.185, 1.1, null, .85, 1.35), '#ecece8'), three(.45, 2.1, .7, 1.6), door(.55, '#dfe6e0', .4), pair(.635, 1.4, .7, 1.6), shut(grid(pair(.81, 1.75, .85, 1.35), [2, 2]), '#ecece8'), porch(.36, .705, 2.15, 'none', 4, { surveyedSupports: true, colour: '#b3cabd', postWidth: .16, postTrim: false, steps: 0 })],
    planting: [[.5, '#6d8f45'], [.56, '#7d9a4a'], [.62, '#6d8f45'], [.68, '#a9bf8a'], [.94, '#8aa050']].map(([u, c]) => bush(u, 3, .5, c, 1.4)),
  }, 4920],
]);

// ================================================= Sunset Avenue

P = lot(-1070.88, 1299.16, 4.708, 233.5, 233.46, 24.75);
Q = lot(-1124.90, 1312.07, 1.542, 232.943, 233.01, 23.5);
picture(5382, 'Sunset Avenue', [-1099.22, 1308.82], [
  // White wide-lap house, grey roof: gable end to the drive, black shutters on small sashes, a garage wing set back beyond a clipped hedge.
  [72851299, {
    extra: { poly: [[-6.45, 2.5], [-4.85, 2.5], [-4.85, -6.35], [-3.65, -6.35], [-3.65, -12.65], [6.45, -12.65], [6.45, -6.35], [4.15, -6.35], [4.15, 2.5], [3.95, 2.5], [3.95, 12.85], [-6.45, 12.85]].map(p => P.world(...p)) },
    parts: [P(-6.4, 3.9, 2.55, 12.8, 2.75, 5.1, 'gable', 'u'), P(-4.8, 4.1, -6.35, 2.5, 2.65, 4.8, 'gable', 'v'), P(-3.6, 6.4, -12.6, -6.4, 2.8, 4.7, 'gable', 'u')], style: siding('#ebebe8', '#a3a4a7', trim), fit: inside(base(.3)), driveway: P.drive(6.7, -6, 3.2),
    add: [...[.15, .547].map(u => shut(sash(u, .9, null, .75, 1.5), '#43454a')), gableLight(.2, .7, 3.4, .9, 'right'), door(.32, '#e4e4e0', .3, 'right'), overhead(.906, 2.1, 2.1, 'front', '#ecece8', { wallAt: P.world(5.2, -6.4) })],
    planting: [.05, .12, .19].map(u => ({ ...bush(u, 1.6, 1.7, '#3f6a30', 2), face: 'right' })),
  }, 4688],
]);
picture(5383, 'Sunset Avenue', [-1099.22, 1308.82], [
  // Pale grey ranch, brown-grey hip roof: a massive red-brown brick chimney on the front wall, a high strip window, a tall picture window, dark
  // shutters round the glazed entry, a white double garage door.
  [77230336, {
    parts: [Q(-12, 12, -2.9, 6.8, 2.85, 4.8, 'hip', 'u'), Q(-4.4, 1.3, -6.8, -2.8, 2.7, 4, 'hip', 'v')], style: siding('#c6cdd3', '#a5a09f', trim), fit: { ...inside(base(.25)), streetDetails: [front(Q, -6.4, -4.2, 6.8, (g, f) => g.box(f, 0, 0, 2.2, 5.4, .55, 1.2, '#9a6654', 'BRICK').box(f, -.08, 5.4, 2.36, .14, .63, 1.36, '#b7aca2'))] }, driveway: Q.drive(7.4, 6.8, 6),
    add: [shut(three(.147, 2.2, 1.6, .6), '#4f565e'), shut(three(.42, 3, .45, 1.95), '#4f565e'), shut(door(.6, '#e2e2de', .25), '#4f565e'), sash(.637, .4, null, .3, 1.95), overhead(.8, 4.6, 2.15)], planting: [[.1, 1.1], [.16, .9], [.36, .5], [.42, .5], [.49, .5]].map(([u, h]) => bush(u, 1, h, '#4d6a45', 1.7)),
  }, 4921],
]);

// ================================================= Third Street at Woodrow

P = lot(-721.50, 2199.35, 1.558, 227.27, 227.18, 13.25);
Q = lot(-739.72, 2195.05, 6.265, 227.774, 227.77, 16);
picture(5384, '3rd Street', [-717.14, 2174.09], [
  // Grey-taupe lap cottage, brown roof, dark red shutters: a white storm door under a small hood, a run of three sashes and a pair below a little
  // gable, a lower wing behind.
  [236801148, {
    parts: [P(.8, 7.4, -6, 5.2, 2.7, 4.5, 'gable', 'v'), P(-7.5, .9, -5.8, 5.6, 2.35, 3.7, 'gable', 'u')], style: siding('#a19a8f', '#8f8373', trim), fit: { ...inside(base(.3)), blankFaces: ['back', 'left'] },
    add: [door(.27, '#ecebe6', .3, 'right'), porch(.225, .335, .7, 'shed', 0, { face: 'right', roofOnly: true, roofRise: .25 }), shut(three(.475, 2.5, .8, 1.35, 'right'), '#7c3a36'), shut(pair(.81, 1.7, .8, 1.35, 'right'), '#7c3a36'), { ...peak(.71, .93, .75, .25), face: 'right' }, stoop(.235, .31, .9, { face: 'right', concreteColour: '#6d6a68' }), shut(sash(.8, .8, null, .8, 1.35), '#7c3a36')],
    planting: [bush(.95, 3.4, .9, '#8a6a4c', .6)],
  }, 4890],
  // White lap ranch next door, sage green roof: a garage in the lower left wing, a dark storm door, a three-part window and a pair.
  [783852053, {
    parts: [Q(-6.9, -3.3, -4, 3.5, 2.5, 4, 'gable', 'u'), Q(-3.4, 6.9, -4, 4, 2.8, 4.8, 'gable', 'u')], style: siding('#eceeea', '#a0b3a7', trim), fit: inside(base(.35)), driveway: Q.drive(-5.1, 3.5, 3),
    add: [overhead(.135, 2.6, 2.1), sash(.31, .95, null, .85, 1.25), door(.425, '#4d5250', .4), three(.56, 2.3, .8, 1.35), pair(.835, 1.6, .8, 1.35), stoop(.385, .62, 1.2, { concreteColour: '#8f8d89' })],
  }, 4890],
]);

// ================================================= Monroe Street

P = lot(-105.75, 2056.85, 4.7668, 234.12, 233.99, 15.5);
Q = lot(-105.44, 2084.22, 4.69, 232.77, 232.77, 16);
picture(5385, 'Monroe Street', [-124.98, 2071.34], [
  // Long lap duplex, gable end to the street, slate roof: a railed porch under the eave at each end of the side wall, two garage doors in between.
  [107224903, {
    extra: { front: 4.7668 }, parts: [P(-5.6, 5.9, -10.5, 10.5, 2.9, 5.6, 'gable', 'v', roofed), ...rooms(P, 2.9, [-5.6, 4.4, -10.5, 10.5]), P(4.3, 5.8, -3, 3, 2.52, 2.52, 'flat', 'v')], style: siding('#d3d0c2', '#6f7480', trim), fit: { ...inside(base(.45, '#a9a49a', 'block')), blankFaces: ['front', 'back', 'left'] }, driveway: P.drive(9.6, -2.5, 6.4, undefined, 11.5),
    add: [sash(.11, .95, null, .75, 1.35, 'right'), door(.225, '#5a5a5a', .45, 'right'), pair(.315, 1.6, .75, 1.35, 'right'), overhead(.435, 2.5, 2.1, 'right'), overhead(.565, 2.5, 2.1, 'right'), pair(.685, 1.6, .75, 1.35, 'right'), door(.775, '#5a5a5a', .45, 'right'), sash(.89, .95, null, .75, 1.35, 'right'), vent(.5, 4.4, 'front', .4, .5),
      ...[[.01, .35], [.65, .99]].map(([a, b]) => porch(a, b, 1.4, 'none', 0, { face: 'right', railing: true, colour: '#85756a', concreteColour: '#b7b1a6', steps: 0 }))],
  }],
]);
picture(5386, 'Monroe Street', [-124.98, 2071.34], [
  // Its twin across the drive in white lap, taupe roof, the porches and garage doors on the left-hand wall.
  [304745421, {
    parts: [Q(-6.3, 5.5, -11.4, 11.4, 2.9, 5.6, 'gable', 'v', roofed), ...rooms(Q, 2.9, [-5, 5.5, -11.4, 11.4]), Q(-6.2, -4.9, -5.2, 3.1, 2.52, 2.52, 'flat', 'v')], style: siding('#e8e4d9', '#a0968f', trim), fit: { ...inside(base(.45, '#b9b5ac', 'block')), blankFaces: ['front', 'back', 'right'] },
    add: [sash(.88, .95, null, .75, 1.35, 'left'), door(.765, '#c9c5ba', .45, 'left'), pair(.67, 1.7, .75, 1.35, 'left'), overhead(.535, 2.6, 2.1, 'left'), overhead(.365, 2.6, 2.1, 'left'), pair(.215, 1.6, .75, 1.35, 'left'), door(.12, '#c9c5ba', .45, 'left'), vent(.5, 4.4, 'front', .4, .5),
      ...[[.645, .99], [.01, .265]].map(([a, b]) => porch(a, b, 1.3, 'none', 0, { face: 'left', railing: true, colour: '#9a8876', concreteColour: '#c4bfb4', steps: 0 }))],
  }],
]);

// Shops and motel blocks the map calls houses. The pictures take them from across a highway, and a fit reaches that far only
// for their real kind, so that is put right first.
const realKind = new Map([[80253883, 'industrial'], [831041775, 'commercial'], [109158777, 'commercial']]);
const pass = photoPass({ name: 'Route 7 homes (round five)', homes, light, gone });
export const dec21cRoute7Pass = { ...pass, fit: b => pass.fit(b?.kind === 'house' && realKind.has(b.id) ? { ...b, kind: realKind.get(b.id) } : b) };
