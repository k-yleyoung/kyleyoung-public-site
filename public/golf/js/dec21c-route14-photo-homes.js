// Round five: buildings along capture route 14, matched to the 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { group, frame as wall } from './north-washington-fronts.js';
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
// Upper half of a barn-shaped shop front over a flat lower storey: lap end walls with two raised blocks each, steep shingled slopes
// and a flat deck between them, drawn near and far. a and b: the walls' ends; v1 the street wall and v0 the back one.
function barnRoof(L, a, b, v1, v0) {
  const f = wall(L.world(a, v1), L.world(b, v1)), back = wall(L.world(b, v0), L.world(a, v0)), w = b - a, d = v1 - v0, g = group({ at: L.world((a + b) / 2, v1) }), lap = '#dfe3e5', top = '#54575c';
  const r = [(f.p(1, 0, 0)[0] - f.p(0, 0, 0)[0]), (f.p(1, 0, 0)[2] - f.p(0, 0, 0)[2])], end = q => g.face([q.p(.35, 3.4, .02), q.p(w - .35, 3.4, .02), q.p(w - 2.95, 6.05, .02), q.p(2.55, 6.05, .02)], lap, 'SIDING', q.n);
  end(f); end(back);
  g.face([f.p(.35, 3.4, 0), f.p(2.55, 6.05, 0), f.p(2.55, 6.05, -d), f.p(.35, 3.4, -d)], top, 'SHINGLE', [-r[0] * .77, .64, -r[1] * .77]).face([f.p(w - .35, 3.4, 0), f.p(w - 2.95, 6.05, 0), f.p(w - 2.95, 6.05, -d), f.p(w - .35, 3.4, -d)], top, 'SHINGLE', [r[0] * .77, .64, r[1] * .77]);
  g.face([f.p(2.55, 6.05, 0), f.p(w - 2.95, 6.05, 0), f.p(w - 2.95, 6.05, -d), f.p(2.55, 6.05, -d)], top, 'SHINGLE', [0, 1, 0]);
  for (const u of [2.55, w - 4.25]) g.box(f, u, 6, 1.28, .72, .04, .7, lap, 'SIDING', { back: true });
  return g.data();
}
// A square glazed cupola with a low pyramid roof at u, v; y0: the height of the main ridge under it.
function cupola(L, u, v, y0) {
  const g = group({ at: L.world(u, v) }), sq = r => [[u - r, v + r], [u + r, v + r], [u + r, v - r], [u - r, v - r]].map(p => L.world(...p)), base = sq(1.15), eave = sq(1.5), faces = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]];
  g.prism(sq(1.3), y0 - .7, y0 + .45, '#e9e6da', 'PLAIN'); g.prism(base, y0 + .45, y0 + 1.6, '#e9e6da', 'PLAIN');
  for (const [a, b, c, d] of faces) {
    const f = wall(L.world(u + a * 1.15, v + b * 1.15), L.world(u + c * 1.15, v + d * 1.15)), e = wall(L.world(u + a * 1.5, v + b * 1.5), L.world(u + c * 1.5, v + d * 1.5));
    for (const s of [.25, 1.25]) g.quad(f, s, y0 + .65, .8, .8, .02, '#5d7280', 'GLASS');
    g.face([e.p(0, y0 + 1.6, 0), e.p(3, y0 + 1.6, 0), e.p(1.5, y0 + 2.6, -1.5)], '#94796a', 'SHINGLE', [e.n[0] * .55, .83, e.n[2] * .55]);
  }
  return g.data();
}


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


// ================================================= The west and north edges, Springhill Road and North Washington Street

P = lot(-782.35, -1234.9, 4.763, 225.56, 225.56, 20);
picture(5709, 'Liv 237', [-820.28, -1206.35], [
  // Tan board-sided house on a red-brown brick base under low brown hip roofs: a lower wing toward the road with shuttered
  // windows, and the taller part set back behind it with the door, a railed landing and steps, and a wide window.
  [26, {
    extra: { ...P.outline([-3.3, -8.2], [1, -8.2], [1, 5.2], [1.9, 5.2], [1.9, 12], [-3.3, 12]) }, parts: [P(-3.3, 1.9, 5.1, 12, 2.95, 3.6, 'hip', 'v'), P(-3.3, 1, -8.2, 5.15, 3.5, 4.15, 'hip', 'v')], style: { ...siding('#aea78e', '#94897a', '#8f8772'), wall: 'wood' },
    fit: { ...inside(base(.75, '#9b5a47', 'brick')), streetDetails: [side(P, 'right', 1, -1.6, 3.3, (g, f) => {
      g.box(f, 0, 0, 1.7, .78, 1.3, 1.3, '#8b8273', 'WOOD'); for (let i = 0; i < 4; i++) g.box(f, 1.7 + i * .34, 0, .34, .62 - i * .16, 1.3, 1.3, '#a9a294', 'CONCRETE');
      for (const d of [.06, 1.28]) { g.box(f, .02, .78, .07, .95, d, .07, '#3a3733', 'PLAIN'); g.face([f.p(1.7, 1.66, d), f.p(3.2, .95, d), f.p(3.2, 1.02, d), f.p(1.7, 1.73, d)], '#d8d6cd', 'PLAIN', f.n); }
    })] },
    add: [shut(sash(.375, .75, null, .95, 1), '#98906f'), shut(sash(.012, .45, null, .95, 1, 'right'), '#98906f'), shut(sash(.121, .45, null, .95, .9, 'right'), '#98906f'), sash(.161, .3, null, 1.1, .5, 'right'), { ...drain(.3), face: 'right' }, shut({ ...sash(.319, .6, null, .95, .8, 'right') }, '#98906f'),
      { ...man(.48, 'right', '#4b4943', .85), wallAt: P.world(1, 2.3) }, { ...shut(three(.616, 1.9, .85, 1.1, 'right'), '#98906f'), wallAt: P.world(1, -.45) }],
  }],
]);
P = lot(-934.6, -1497.7, 4.256, 238.46, 238.46, 30.25);
picture(5710, 'Liv 237', [-945.29, -1450.79], [
  // Long red-brown brick ranch under a brown hip roof, the yard falling away to the right: two garage doors at the left end, a
  // recessed brick entry, and at the low end a brick wall with two white windows over a pale block basement.
  [14, {
    extra: { ...P.outline([-11.9, -3.2], [11, -3.2], [11, 5.6], [-11.9, 5.6]) }, parts: [P(-11.9, 11, -3.2, 5.6, 4, 5.6, 'hip', 'u', roofed), ...rooms(P, 4, [-11.9, -3.2, -3.2, 5.6], [-3.3, .1, -3.2, 4], [0, 11, -3.2, 5.6])], style: brick('#8f5d47', '#8c7467', '#e6e2d8'),
    fit: inside(P.raise(1.2, '#d2cbb4', 'block')),
    add: [overhead(.153, 2.8, 2.15), overhead(.306, 2.6, 2.15, 'front', '#3c3a3a'), { ...door(.467, '#7c2f31', .4), wallAt: P.world(-1.2, 4) }, sash(.576, 1, null, .95, 1.3), sash(.764, 1, null, .95, 1.3), sash(.952, .85, null, .95, 1.3), sash(.398, .75, null, 1.15, 1.2, 'right'), sash(.824, .75, null, 1.15, 1.2, 'right'), drain(.996)],
    planting: [bush(.41, 3, .9, '#4b5a33', 1.6), bush(.878, 3, 1.3, '#475c31', 1.5), shrub(.273, 3.4, 1.4, 'right', '#5a4a38', 1.3), shrub(.909, 1.8, .9, 'right', '#48602f', 1.2)],
  }],
]);
P = lot(-724.05, 0.7, 1.548, 222.47, 222.47, 44.25);
picture(5712, 'Woodcrest Drive', [-679.75, -3.23], [
  // Two-storey grey house with red-brown brick fronts: a brick bay with a tall arched window, a recessed entry with an arched
  // light, a peaked grey bay with a taller arched window, and a brick garage gable in front of a wide grey one.
  [332, {
    extra: { ...P.outline([-11.3, -6.2], [-.4, -6.2], [-.4, -9.7], [8.6, -9.7], [8.6, 0], [11.2, 0], [11.2, 9.5], [7.55, 9.5], [7.55, 9.95], [.9, 9.95], [.9, 6], [-2.95, 6], [-2.95, 5], [-4.85, 5], [-4.85, 6.4], [-11.3, 6.4]) },
    parts: [P(-11.3, -4.85, -6.2, 5, 5.9, 9, 'gable', 'u'), P(-4.9, -2.95, -6.2, 5, 5.9, 9, 'gable', 'u'), P(-3, 1.25, -6.2, 5, 5.9, 9, 'gable', 'u'), P(1.2, 8.9, -6.2, 5, 5.9, 9, 'gable', 'u'), P(.9, 11.2, -.2, 9.5, 3.2, 8.1, 'gable', 'v', roofed), P(1.2, 7.55, 8.4, 9.95, 3.2, 6.45, 'gable', 'v'), P(-2.95, 1.3, 0, 6, 5.9, 8.2, 'gable', 'v'), P(-11.3, -4.85, 2, 6.4, 4.6, 7.2, 'gable', 'v'), ...rooms(P, 3.4, [.9, 7.55, 4.9, 8.5], [7.5, 11.2, -.2, 9.5]), P(-.4, 8.6, -9.7, -4, 3.2, 8.6, 'gable', 'v')],
    style: siding('#97928d', '#a59a8e', '#ece8de'),
    fit: { ...inside(base(.3)), streetDetails: [front(P, .9, 11.2, 9.5, peakFace(3.1, 8, '#97928d'), { near: false }), front(P, 1.2, 7.55, 9.95, (g, f) => { peakFace(3.2, 6.4, '#935a47', 'BRICK')(g, f); g.box(f, .3, 0, 5.5, 2.5, .07, .07, '#d9d0bd', 'STONE'); for (const u of [1, 4.6]) g.box(f, u, 3.35, .5, .28, .07, .04, '#ddd6c6', 'STONE'); }), front(P, -11.3, -4.85, 6.4, peakFace(4.6, 7.15, '#935a47', 'BRICK')),
      front(P, -4.85, -2.95, 5.02, (g, f) => { g.box(f, 0, 4.1, f.L, .28, .9, .9, '#ece8de'); g.box(f, .18, .3, 1.55, 3.3, .06, .06, '#ece8de'); })] },
    add: [boards('front', .556, .838, 0, 3.2, '#935a47', 'brick'), boards('front', 0, .287, 0, 4.6, '#935a47', 'brick'), { ...overhead(.689, 5, 2.15), wallAt: P.world(4.2, 9.95) }, { ...overhead(.9, 2.65, 2.15), wallAt: P.world(8.95, 9.5) }, { ...framed(sash(.696, 1.1, null, 3.85, 1.4), '#ddd6c6'), layout: 'double-vertical', gable: true, wallAt: P.world(4.35, 9.95) },
      { ...glass('front', .467, 1.55, 1.2, 3.9, '#ece8de', [3, 4]), style: 'arched', wallAt: P.world(-.8, 6) }, { ...glass('front', .151, 1.55, 1.45, 3.1, '#ddd6c6', [2, 4]), style: 'arched', wallAt: P.world(-7.9, 6.4) }, { ...door(.329, '#e4e2da', .3), wallAt: P.world(-3.9, 5) }, { ...glass('front', .329, 1.5, 2.3, .95, '#ece8de'), style: 'arched', wallAt: P.world(-3.9, 5) }],
    planting: [bush(.151, 4.4, 1.1, '#3c5230', 1.2), bush(.307, 1.8, 1.7, '#8aa83e', 1.9), bush(.476, 3, 1.4, '#8a4a3c', 1.8), bush(.467, 1.7, 2.2, '#33422d', .9), bush(.982, 1.8, 2.6, '#53713a', 1.3)],
  }],
]);
P = lot(-853.4, 504.95, .665, 219.67, 219.67, 27.75);
picture(5713, 'Old Highway 190', [-806.52, 508.26], [
  // Long single trailer in pale tan steel over white skirting, white roof, its end wall with one narrow window; tall clumps of
  // ornamental grass stand in a row across the yard.
  [548, {
    extra: { ...P.outline([-9.3, 0], [13.6, 0], [13.6, 4.8], [-9.3, 4.8]) }, parts: [P(-9.3, 13.6, 0, 4.8, 3.2, 3.85, 'gable', 'u')], style: steel('#d5d3c0', '#eceeed', '#dcdcd2'), fit: inside(base(.9, '#dfe2e3', 'metal')),
    add: [framed(sash(.155, .95, null, .85, 1.1), '#8d8f8b'), framed(sash(.317, .65, null, .5, 1.4), '#8d8f8b'), framed(sash(.566, .8, null, .65, .8), '#8d8f8b'), man(.679, 'front', '#8f938f', .8), framed(sash(.878, 1.2, null, .7, .8), '#8d8f8b'), framed(sash(.219, .4, null, .9, 1, 'left'), '#6d6f6b'), boards('front', 0, 1, .42, .5, '#b9c0c6', 'metal', { projection: .03 })],
    planting: [[-.4, 5.2], [1.9, 6.3], [4.3, 6.8], [6.4, 7.2], [8.2, 7.4]].map(([u, out]) => ({ ...bush(0, 1.9, 1.6, '#8fa45a', out), u: (u + 9.3) / 22.9 })),
  }],
]);
P = lot(-416.6, -1025.95, 6.261, 241.21, 241.21, 36.75);
picture(5714, 'Mohawk Road', [-401.93, -1066.39], [
  // Long low white lap stable under a white steel roof, open eaves; a dark door in the end wall, a tall gate of rough pales at the
  // corner and a low rack along the wall.
  [43, {
    extra: { ...P.outline([-12.7, -4.2], [14.5, -4.2], [14.5, 4.25], [-12.7, 4.25]) }, parts: [P(-12.7, 14.5, -4.2, 4.25, 2.65, 4, 'gable', 'u')], style: steelRoof(siding('#e9eae6', '#dfe2e3', '#e4e5e0')),
    fit: { ...inside(base(.25)), streetDetails: [front(P, -12.7, 14.5, 4.27, (g, f) => {
      for (let i = 0; i < 9; i++) g.box(f, .75 + i * .17, .1, .12, 1.7 + (i % 3) * .08, .35, .04, i % 2 ? '#8f897e' : '#7b766b', 'WOOD'); g.box(f, .7, .5, 1.6, .1, .32, .04, '#6f6a60', 'WOOD').box(f, .7, 1.4, 1.6, .1, .32, .04, '#6f6a60', 'WOOD');
      for (const y of [.62, 1.12]) g.box(f, 6.2, y, 6.3, .06, .3, .05, '#7d8180', 'METAL'); for (let i = 0; i < 13; i++) g.box(f, 6.2 + i * .52, .62, .04, .54, .3, .04, '#7d8180', 'METAL');
    })] },
    add: [boards('left', .426, .568, .1, 2.3, '#3a3a38', 'wood', { projection: .04 }), man(.636, 'front', '#e4e5e0')],
  }],
]);
P = lot(-565.7, 897.1, .555, 230.91, 230.91, 40.75);
picture(5716, 'Springhill Road', [-522.88, 878.41], [
  // Cream lap house on a slope under a brown roof: the left end taller with a wide dark window and two in its gable, a dark red
  // door where the walls meet, a three-part picture window, and a weathered deck with flaring rails on posts.
  [753, {
    extra: { front: .555, ...P.outline([-6.8, -3.3], [-1.9, -3.3], [-1.9, -5.3], [7, -5.3], [7, 5.1], [-1.9, 5.1], [-1.9, 4.75], [-6.8, 4.75]) }, parts: [P(-6.8, -1.85, -3.3, 4.75, 3.2, 4.95, 'gable', 'u'), P(-1.9, 7, -4.2, 5.1, 2.95, 4.35, 'gable', 'u')], style: siding('#e6e3d0', '#8a776c', '#e9e8de'),
    fit: { ...inside(P.raise(.45, '#a19c90', 'block')), streetDetails: [front(P, -6.3, -2.1, 4.8, (g, f) => {
      const c = '#8b7a5c'; g.box(f, .3, .42, 3.7, .16, 2.6, 2.6, c, 'WOOD', { bottom: true });
      for (const u of [.3, 1.5, 2.8, 3.9]) { g.box(f, u, -.4, .11, .85, 2.6, .11, c, 'WOOD', { back: true }); g.face([f.p(u, .55, 2.6), f.p(u + .11, .55, 2.6), f.p(u + (u < 1 ? -.35 : u > 3 ? .3 : 0) + .11, 1.6, 3), f.p(u + (u < 1 ? -.35 : u > 3 ? .3 : 0), 1.6, 3)], c, 'WOOD', f.n); }
      for (const [y, d] of [[.85, 2.75], [1.2, 2.88], [1.52, 3]]) g.box(f, -.05, y, 4.35, .1, d, .05, c, 'WOOD', { back: true });
      g.box(f, .2, 1.52, .06, .1, 3, 2.9, c, 'WOOD', { back: true }).box(f, 4, 1.52, .06, .1, 3, 2.9, c, 'WOOD', { back: true });
    })] },
    add: [{ ...glass('front', .149, 1.75, .95, 1.2, '#75706a', [2, 1]), wallAt: P.world(-4.75, 4.75) }, { ...man(.322, 'front', '#6d2a2c', .8), wallAt: P.world(-2.35, 4.75), coveredByPorch: true }, glass('front', .518, 1.25, .8, 1.3, '#f1f1ea'), sash(.446, .5, null, .8, 1.3), sash(.591, .5, null, .8, 1.3), sash(.848, .8, null, .8, 1.2), { ...sash(.413, .55, null, 1.05, .95, 'left'), wallAt: P.world(-6.8, -.5) }, { ...sash(.764, .7, null, 1.05, 1.05, 'left'), wallAt: P.world(-6.8, 2.85) }],
    planting: [bush(.681, 2.2, 1.8, '#8fae4f', 1.3)],
  }],
]);
P = lot(285.65, 382.9, 4.7, 226.33, 226.33, 13.25);
picture(5718, 'North Washington Street', [244.38, 390.44], [
  // Old drive-in turned trading post: pale lap over dark shop windows and brick, a barn-shaped false front with two raised
  // blocks and a rail between them, a round lamp and a long banner with a bison for barbed wire, Western and Indian art.
  [482, {
    from: 'commercial', parts: [P(-6, 5.5, -7.5, 7.5, 3.4, 3.4, 'flat', 'u')], style: { ...siding('#dfe3e5', '#54575c', '#eef0ef'), form: 'commercial' },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [barnRoof(P, -6, 5.5, 7.52, -7.52), front(P, -6, 5.5, 7.56, (g, f) => {
      g.box(f, 0, 2.12, 11.5, .2, .06, .06, '#eef0ef'); for (let i = 0; i < 9; i++) g.box(f, 3.95 + i * .4, 6.1, .04, .55, -.05, .04, '#e4e6e6'); g.box(f, 3.8, 6.62, 3.4, .05, -.05, .05, '#e4e6e6'); disc(g, f, 7.2, 5.5, .32, .08, '#f2f3f0');
      g.box(f, 2.95, 3.95, 4.95, 1.15, .06, .05, '#f0f1ef').label(f, 3, 3.98, 4.85, 1.09, .08, 'BARB WIRE', '#b3403c', { drawLettering: (c, w, h) => {
        c.textAlign = 'left'; c.fillStyle = '#b3403c'; c.font = `bold ${h * .19}px Georgia, serif`; for (const [t, y] of [['• BARB WIRE •', .18], ['• WESTERN ART', .43], ['• INDIAN ART & ARTIFACTS', .68]]) c.fillText(t, w * .47, h * y, w * .52);
        c.strokeStyle = '#26262a'; c.lineWidth = h * .035; c.beginPath(); [[.03, .55], [.06, .3], [.16, .28], [.24, .12], [.32, .2], [.35, .3], [.38, .22], [.38, .36], [.43, .75], [.36, .76], [.34, .97], [.29, .74], [.22, .78], [.2, .92], [.14, .92], [.13, .7], [.06, .72], [.03, .55]].forEach(([x, y], i) => i ? c.lineTo(w * x, h * y) : c.moveTo(w * x, h * y)); c.stroke();
      } });
    }), side(P, 'right', 5.5, -7.5, 7.5, (g, f) => { g.box(f, 0, 0, 15, .1, 1.7, 1.7, '#cdbb98', 'CONCRETE').box(f, 0, 2.12, 15, .2, .06, .06, '#eef0ef'); })] },
    add: [wainscot('front', .039, .37, 1, '#7d4b3e'), wainscot('front', .591, .943, 1, '#7d4b3e'), glass('front', .204, 3.8, .92, 1.1, '#eef0ef', [2, 1]), glass('front', .765, 4.05, .92, 1.1, '#eef0ef', [2, 1]), glass('front', .409, .8, .05, 1.95, '#eef0ef', [1, 2]), { kind: 'door', face: 'front', u: .546, w: .92, h: 1.98, colour: '#d5d8d8', glass: true }, glass('right', .127, 1.6, .9, 1.1, '#eef0ef'), glass('right', .287, 1.6, .9, 1.1, '#eef0ef')],
  }],
]);

// ================================================= South of the tracks, Webster Street and the business route

P = lot(-47.62, 2824.03, 3.1222, 233.84, 233.84, 29.75);
picture(5725, 'Jameson Street', [-71.13, 2858.27], [
  // Weathered white board barn under a big tree, steep dark roof, its gable end to the yard: a low square opening hangs half shut.
  [183031846, {
    extra: { front: 3.1222, ...P.outline([-4.2, -4.4], [3.8, -4.4], [3.8, 5.7], [-4.2, 5.7]) }, parts: [P(-4.2, 3.8, -4.4, 5.7, 3.3, 7.4, 'gable', 'v')], style: { ...siding('#c9ced4', '#4a4f4d', '#d3d7d9', { condition: 'worn' }), wall: 'wood' }, fit: { ...inside(base(.1)), ...shop },
    add: [boards('front', .4, .575, 0, 1.5, '#4a4b48', 'wood', { projection: .02 }), boards('front', .547, .575, 0, 1.45, '#8d9296', 'wood', { projection: .05 }), boards('left', .139, .673, 0, 2.6, '#54544f', 'wood', { projection: .02 })],
  }],
]);
P = lot(1075.62, 1653.12, 4.7035, 237.68, 237.68, 20);
picture(5723, 'Webster Street', [1017.94, 1637.92], [
  // Long open-fronted shed across the tracks from the railroad office: rusty red tin roof on dark posts, the back boarded, and
  // the south end closed with dark boards.
  [167564247, {
    extra: { front: 4.7035, workshop: undefined }, maxDistance: 60, parts: [P(-30.3, 0, -4.8, 4.8, 4.4, 6, 'gable', 'u', open('#5a4c43', 6, .22)), P(0, 30.3, -4.8, 4.8, 4.4, 6, 'gable', 'u', open('#5a4c43', 6, .22)), ...rooms(P, 4.4, [23, 30.2, -4.7, 4.7], [-30.2, 23.1, -4.75, -3.8])], style: { ...steelRoof(siding('#6f6259', '#a2604f', '#6b4a41')), wall: 'wood' }, fit: { ...inside(base(.05)), ...shop }, add: [],
  }],
]);
P = lot(870.11, 2848.65, 4.704, 234.39, 234.39, 20);
picture(5727, 'South Brunswick Street', [807.11, 2866.78], [], [
  // Behind S&B Hinnen's building: slate-grey ribbed steel under a white roof edge.
  [717840910, { wall: 'metal', wallColour: '#838d95', roofColour: '#e6e7e5', trim: '#eceeec' }],
]);
P = lot(637.13, 3833.78, 6.262, 218.12, 218.12, 20);
picture(5731, 'US 36 Business', [668.1, 3772.59], [
  // Cream bank beside the hotel: grey stone to the sills, one big brown hip roof meeting under a white cupola, a gabled entry on
  // stone piers toward the road, and a drive-through roof behind.
  [339525867, {
    extra: { workshop: undefined }, maxDistance: 60, parts: [P(-10.1, 10.1, -3.2, 7.8, 3.4, 8, 'hip', 'u', roofed), P(-7.9, 8.75, -7.2, 12.4, 3.4, 8, 'hip', 'v', roofed), P(-3.4, 4.5, 11, 15.1, 3.4, 5.7, 'gable', 'v', roofed), P(-3.8, 4.5, -15.1, -7, 3.7, 6.1, 'gable', 'v', open('#d9d2bd', 1, .45)), ...rooms(P, 3.4, [-7.9, 8.75, 7.7, 12.4], [-10.1, 10.1, -3.2, 7.8], [-7.9, 8.75, -7.2, -3.1])], style: { ...siding('#e6dfc6', '#94796a', '#eceadf'), form: 'commercial' },
    fit: { ...inside(base(.2)), ...shop, noSign: true, streetDetails: [cupola(P, .3, 2, 7.75), front(P, -3.4, 4.5, 15.1, (g, f) => {
      for (const u of [.15, 7]) { g.box(f, u, 0, .75, 1.7, -.1, .75, '#a8a196', 'STONE', { back: true }); g.box(f, u + .1, 1.7, .55, 1.6, -.2, .55, '#8d8a86', 'STONE', { back: true }); }
      g.box(f, 0, 3.2, 7.9, .3, 0, .4, '#eceadf', 'PLAIN', { back: true }); peakFace(3.5, 5.6, '#e6dfc6')(g, f); g.box(f, 3, 4.1, 1.9, .5, .07, .05, '#8b7d72', 'PLAIN');
    })] },
    add: [...[['front', 0, 1], ['left', 0, 1], ['right', 0, 1], ['back', 0, 1]].map(([f, a, b]) => wainscot(f, a, b, 1, '#6f7076', 'stone')), ...[.158, .812].map(u => glass('front', u, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2])), { kind: 'door', face: 'front', u: .52, w: 1.8, h: 2.1, colour: '#e6e6e0', glass: true, double: true }, glass('front', .52, 1.8, 2.2, .5, '#e6e6e0', [2, 1]), glass('front', .599, .8, .3, 2.4, '#4b4c50', [1, 2]), glass('left', .495, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2]), glass('right', .505, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2])],
    planting: [bush(.252, 2.6, .9, '#6d8f45', 1.3), bush(.797, 3, .9, '#6d8f45', 1.3)],
  }],
]);

// ================================================= Old Highway 190 and Route 190, west of town (the map's outlines stand a few metres east of the aerial and the photos)

P = lot(-1345.62, -367.34, 1.25, 228.39, 228.39, 36.5);
picture(5735, 'Old Highway 190', [-1306.01, -369.16], [
  // Pale grey lap ranch behind the maples: a white-railed porch step at the corner, a grey roof, and a garage wing toward the road
  // with a wide white door.
  [74055769, {
    extra: { front: 1.25, ...P.outline([-12, -10.5], [7.9, -10.5], [7.9, 0], [11.4, 0], [11.4, 9.3], [.5, 9.3], [.5, 0], [-12, 0]) }, parts: [P(-12, 7.9, -10.5, 0, 2.95, 5.6, 'gable', 'u'), P(.5, 11.4, -1.5, 9.3, 2.8, 5, 'gable', 'u')], style: siding('#d8d8d4', '#8b8681', '#f0f0ec'), fit: inside(base(.35)),
    add: [{ ...overhead(.855, 4.9, 2.15), wallAt: P.world(8, 9.3) }, { ...sash(.641, 1, null, .8, 1.25), wallAt: P.world(3, 9.3) }, { ...door(.444, '#e9e9e4', .4), wallAt: P.world(-1.6, 0) }, porch(.359, .5, 1.4, 'none', 0, { railing: true, colour: '#f0f0ec' }), ...[.256, .094].map(u => ({ ...pair(u, 1.7, .8, 1.25), wallAt: P.world((u * 23.4) - 12, 0) }))],
    planting: [bush(.299, 1.6, 1, '#b08a3c', 1.2)],
  }],
]);
P = lot(-1277.27, -692.22, 4.7239, 235.05, 235.05, 39);
picture(5737, 'MO 190', [-1321.12, -671.79], [
  // Grey lap and red-brown brick house with a steep grey hip roof: a two-storey brick gable at the garage end, a tall evergreen, an
  // arched dormer, and a porch under a big grey gable with a brick bay and an oval window in front of it.
  [79234056, {
    extra: { front: 4.7239, ...P.outline([-10.6, -5.8], [11.8, -5.8], [11.8, 6], [9.3, 6], [9.3, 11.4], [1.7, 11.4], [1.7, 6.6], [-2, 6.6], [-2, 14.6], [-10.6, 14.6]) },
    parts: [P(-10.6, 9.3, -5.8, 6.6, 3.4, 8.1, 'hip', 'u'), P(-10.6, -2, 0, 12.5, 3.4, 6.6, 'gable', 'v', roofed), P(-8.6, -3.9, 12.4, 14.6, 4.7, 6.55, 'gable', 'v'), P(1.7, 9.2, 3, 11, 3.2, 6.5, 'gable', 'v', roofed), P(4.4, 8.7, 9, 11.4, 3.2, 5.3, 'gable', 'v'), P(8.2, 11.8, -5, 6, 3.2, 5, 'hip', 'v'), P(.7, 3.2, 1.5, 6.1, 4.75, 5.85, 'gable', 'v'), ...rooms(P, 3.4, [-10.6, -8.5, 6.5, 12.5], [-4, -2, 6.5, 12.5]), ...rooms(P, 3.2, [2.5, 4.5, 6.5, 8.8], [4.4, 9.2, 6.5, 10.9])],
    style: siding('#b9b6af', '#7f7d73', '#efeee8'),
    fit: { ...inside(base(.3, '#8b5f50', 'brick')), streetDetails: [front(P, -10.6, -2, 12.5, peakFace(3.1, 6.55, '#b9b6af'), { near: false }), front(P, -8.6, -3.9, 14.6, peakFace(4.7, 6.5, '#8f6a5b', 'BRICK')), front(P, 4.4, 8.7, 11.4, (g, f) => { peakFace(3.2, 5.25, '#8f6a5b', 'BRICK')(g, f); g.face([f.p(.3, 3.15, .5), f.p(4, 3.15, .5), f.p(3.4, 3.95, .06), f.p(.9, 3.95, .06)], '#7f7d73', 'SHINGLE', f.n); disc(g, f, 2.15, 4.45, .36, .08, '#efeee8'); disc(g, f, 2.15, 4.45, .26, .1, '#4a5358'); }),
      front(P, 1.7, 4.4, 10.9, (g, f) => { g.box(f, .1, .1, .22, 3, 0, .22, '#efeee8', 'PLAIN', { back: true }); g.box(f, 0, 0, 2.7, .28, 0, 2.2, '#bdb6aa', 'CONCRETE'); }), front(P, 1.7, 9.2, 11, (g, f) => { g.face([f.p(0, 3.2, .03), f.p(2.7, 3.2, .03), f.p(3.75, 6.45, .03)], '#b9b6af', 'SIDING', f.n); g.face([f.p(3.75, 6.45, .03), f.p(2.7, 3.2, .03), f.p(7.5, 3.2, .03)], '#b9b6af', 'SIDING', f.n); })] },
    add: [boards('front', .089, .299, 0, 4.7, '#8f6a5b', 'brick'), { ...boards('front', .67, .862, 0, 3.2, '#8f6a5b', 'brick') }, { ...pair(.196, 1.5, .65, 1.45), wallAt: P.world(-6.2, 14.6) }, { ...sash(.196, .8, null, 3.3, 1.15), wallAt: P.world(-6.2, 14.6) }, { ...pair(.79, 1.7, .55, 1.6), wallAt: P.world(7.1, 11.4) }, { ...sash(.694, .5, null, .55, 1.6), wallAt: P.world(4.95, 11.4) }, { ...door(.629, '#4a2f2a', .3), wallAt: P.world(3.5, 8.8) },
      { ...three(.482, 2.6, .55, 1.6), wallAt: P.world(.2, 6.6) }, { ...glass('front', .56, .95, 3.65, 1, '#efeee8', [2, 2]), style: 'arched', gable: true, wallAt: P.world(1.95, 6.1) }, { ...sash(.544, .7, null, .65, 1.45, 'right') }, { ...sash(.691, .7, null, .65, 1.45, 'right') }],
    planting: [bush(.33, 1.9, 4.3, '#2f4129', 1.2), bush(.143, 2, .9, '#4b3532', 1), bush(.241, 1.8, .9, '#5a3a33', 1), bush(.446, 1.5, 1, '#56733a', 1), bush(.527, 1.4, .6, '#c9b53e', 1.3), bush(.857, 3, 2.6, '#4c6b33', 1.6)],
  }],
]);
P = lot(-1373.6, -585.61, 1.57, 232.18, 232.18, 20);
picture(5736, 'MO 190', [-1320.73, -552.1], [], [
  // Light brown brick ranch under an orange-brown hip roof, a pale stone gable over the arched entry and a wide brick gable at
  // the right end.
  [71505583, { wall: 'brick', wallColour: '#a5806c', roofColour: '#b07a55', trim: '#eceae2' }, { outline: P.outline([-13.6, -10.6], [12.6, -10.6], [12.6, 6.5], [3.3, 6.5], [3.3, .5], [-13.6, .5]).poly, parts: [P(-13.6, 12.6, -10.6, .5, 3.1, 6.7, 'hip', 'u'), P(3.3, 12.6, -10.6, 6.5, 3, 6.2, 'gable', 'v'), P(-5.4, -1.2, -4, 1.3, 3.7, 5.6, 'gable', 'v'), P(-13.6, -6.9, -6, 1.4, 3, 5.4, 'gable', 'v')] }],
]);
P = lot(886.1, 1180.45, 1.5647, 244.4, 244.4, 27);
picture(5720, 'Broadway Street', [917.23, 1202.01], [], [
  // Only the low pale tin roof and a weathered open end show behind the bushes and a parked truck.
  [274335522, { wall: 'wood', wallColour: '#8f897c', roofColour: '#d3d6d5', trim: '#9a9488', roofMaterial: 'metal' }],
]);

// Buildings the map calls houses that are pictured from farther off than a house may be: their real kind is put right first.
const realKind = new Map([[829285725, 'industrial'], [759264141, 'industrial'], [870747610, 'industrial'], [167564247, 'industrial'], [339525867, 'commercial']]);
const pass = photoPass({ name: 'Route 14 homes (round five)', homes, light, gone });
export const dec21cRoute14Pass = { ...pass, fit: b => pass.fit(b?.kind === 'house' && realKind.has(b.id) ? { ...b, kind: realKind.get(b.id) } : b) };
