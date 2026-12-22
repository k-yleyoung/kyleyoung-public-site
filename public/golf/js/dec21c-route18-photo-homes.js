// Round five: buildings along capture route 18, matched to the street pictures, one by one; four houses that other modules drew
// differently; and the houses along stops 0 to 559 that had only an outline and a roof from the air.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, posts, rooms, roofed, steel, lot, cover, front, side, disc, peakFace } from './dec21c-route8-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, Q, S;

// ================================================= Litton Road and Jennifer Lane

P = lot(1328.87, 595.61, 4.7356, 240.14, 19.25);
picture(6152, 'Litton Road', [1303.81, 616.49], [
  // New slate-blue house under tan shingles: garage gable toward the road with a shingled pent roof on timber brackets, two brown
  // carriage doors with arched lights, a shuttered pair of windows above, and a timber-railed porch beside it under two small gables.
  [814223330, {
    extra: { front: 4.7356 }, parts: [P(-6.8, .4, -1.4, 8.6, 3.75, 6.9, 'gable', 'v'), P(-7.4, 7.4, -8.8, 7.3, 3.6, 8, 'gable', 'u', { open: true, ridgeAt: P.world(0, -1.4), eaves: [3.6, 2.9] }), ...rooms(P, 3.6, [.35, 7.3, -1.4, 4.4], [-7.3, 7.3, -6.2, -1.36], [-7.3, 3.6, -8.7, -6.16])], style: siding('#4b575f', '#b39d88', trim),
    fit: { ...inside(P.raise(.3, '#b9b2a4', 'stone')), streetDetails: [front(P, -6.8, .4, 8.62, (g, f) => {
      g.face([f.p(-.1, 3, .85), f.p(7.3, 3, .85), f.p(7.3, 3.62, .02), f.p(-.1, 3.62, .02)], '#3f4146', 'SHINGLE', [0, 1, 0]); g.box(f, -.1, 2.86, 7.4, .16, .72, .14, trim);
      for (const u of [.1, 6.96]) { g.box(f, u, 2.1, .14, .78, .02, .14, '#8a5637', 'WOOD', { back: true }); for (const t of [0, .14]) g.face([f.p(u + t, 2.1, .1), f.p(u + t, 2.3, .1), f.p(u + t, 2.86, .72), f.p(u + t, 2.72, .72)], '#8a5637', 'WOOD', [t ? 1 : -1, 0, 0]); }
      for (const [a, b] of [[.85, 3.3], [4.05, 6.5]]) { g.quad(f, a - .2, 0, .18, 2.4, .05, trim); g.quad(f, b + .02, 0, .18, 2.4, .05, trim); g.quad(f, a - .2, 2.24, b - a + .4, .16, .05, trim); g.box(f, (a + b) / 2 - .2, 2.52, .4, .14, 0, .22, '#d9d9d5', 'METAL');
        for (const u of [a + .28, b - 1.08]) { g.quad(f, u, 1.78, .8, .16, .1, '#2c3033', 'GLASS'); g.quad(f, u + .12, 1.94, .56, .08, .1, '#2c3033', 'GLASS'); } }
      g.box(f, 7.08, 0, .12, 3.6, .02, .1, trim, 'PLAIN', { back: true });
      g.box(f, 2.85, 4.3, 1.5, .12, 0, .08, trim); g.face([f.p(2.9, 5.6, .05), f.p(4.3, 5.6, .05), f.p(3.6, 6.2, .05)], trim, 'PLAIN', f.n); g.face([f.p(3.27, 5.7, .07), f.p(3.93, 5.7, .07), f.p(3.6, 5.98, .07)], '#4b575f', 'SIDING', f.n);
      for (const u of [2.6, 4.28]) g.box(f, u, 4.45, .32, 1.1, .02, .05, '#a98a63', 'WOOD');
    }), posts(P, [[.95, 6.9], [2.9, 6.9], [5.1, 6.9], [7.1, 6.9]], .3, 2.95, '#8d6f52', .16)] },
    add: [overhead(.177, 2.45, 2.24, 'front', '#6d4433'), overhead(.395, 2.45, 2.24, 'front', '#6d4433'), { ...pair(.281, 1.2, 4.12, 1.15), gable: true },
      sash(.637, .9, null, .8, 1.4), door(.781, '#6d4433', .4), sash(.925, .9, null, .8, 1.4),
      porch(.551, .993, 2.7, 'none', 0, { railing: true, colour: '#8d6f52', deckColour: '#8a6c50', stepAt: .55 }),
      ...[P.world(2.7, 3.4), P.world(6, 3.4)].map(pos => ({ kind: 'dormer', face: 'front', pos, style: 'gable', w: 2.3, wallHeight: 1, rise: .85, windowWidth: .7, windowHeight: .75, colour: '#4b575f', material: 'siding' }))],
    driveway: P.drive(-3.2, 8.6, 6.4), planting: [bush(.565, .8, .8, '#6f9a3c', 3.4)],
  }, 5580],
]);
P = lot(1292.68, 1189.49, -.0208, 231.19, 19.5);
Q = lot(1295.76, 1145.3, 3.1623, 232.02, 18);
picture(6166, 'Jennifer Lane', [1309.58, 1169.36], [
  // Older trailer end-on to the lane: bowed roof with a deep rust-red band and flared corner fins, white ribbed panels over a tan
  // band, rust shutters, a white skirt.
  [746195145, {
    extra: { front: -.0208 }, parts: [P(-2.3, 2.3, -10.4, 10.4, 3.05, 3.4, 'gable', 'v', { fasciaColour: '#b4553f' })], style: { ...steel('#e4e5e0', '#b17468', '#b4553f') },
    fit: { ...inside(P.raise(.7, '#dfe1dc', 'metal')), streetDetails: [front(P, -2.3, 2.3, 10.42, (g, f) => {
      g.quad(f, 0, .72, f.L, .68, .02, '#cdb898', 'METAL'); g.quad(f, 0, 1.38, f.L, .05, .035, '#b4553f'); g.box(f, -.02, 2.72, f.L + .04, .26, 0, .4, '#b4553f', 'METAL');
      for (const u of [0, f.L]) { const s = [f.p(u, 1.42, .02), f.p(u, 2.74, .02), f.p(u, 2.74, .4)]; g.face(s, '#b4553f', 'METAL'); g.face([...s].reverse(), '#b4553f', 'METAL'); } g.quad(f, 0, 1.4, .16, 1.42, .035, '#b4553f'); g.quad(f, f.L - .16, 1.4, .16, 1.42, .035, '#b4553f');
    }), side(P, 'left', -2.32, -10.4, 10.4, (g, f) => { g.quad(f, 0, .72, f.L, .68, .04, '#cdb898', 'METAL'); g.quad(f, 0, 1.38, f.L, .05, .07, '#b4553f'); g.box(f, 0, 2.62, f.L, .3, 0, .3, '#b4553f', 'METAL'); })] },
    add: [shut(sash(.457, 1.05, null, 1, 1.05), '#b4553f'), sash(.085, 1.5, null, 1.05, .8, 'left'), shut(sash(.44, .55, null, 1.1, .7, 'left'), '#a5483a'), shut(sash(.616, .65, null, 1.1, .7, 'left'), '#a5483a'), shut(sash(.765, .8, null, 1, .9, 'left'), '#a5483a'),
      { ...door(.838, white, .2), face: 'left', w: .75 }, shut(sash(.932, .8, null, 1.05, .8, 'left'), '#b4553f')],
  }, 6168],
  // Next lane side: a white-roofed trailer with an open metal carport on its west side, closed with grey sheet on the far side only.
  [644038431, {
    parts: [Q(-.5, 4.2, -10.4, 10.4, 3.05, 3.35, 'gable', 'v'), Q(-4.3, -.55, 4.2, 10.4, 1.7, 2.4, 'gable', 'v', roofed)], style: steel('#dfe0dc', '#e9eae7'),
    fit: { ...inside(Q.raise(.6, '#c9cac5', 'metal')), streetDetails: [side(Q, 'left', -4.22, 4.25, 10.35, (g, f) => { g.box(f, 0, .08, f.L, 1.72, -.02, .04, '#bcc0c0', 'METAL', { back: true }); }),
      posts(Q, [[-4.2, 10.25], [-.7, 10.25], [-4.2, 7.3], [-.7, 7.3], [-4.2, 4.35], [-.7, 4.35]], 0, 1.8, '#dcdedc', .07)] },
    add: [sash(.503, 1.5, null, .9, 1.05), { ...door(.621, white, .2), face: 'left', w: .8 }, sash(.26, .8, null, 1, .9, 'left'), sash(.788, .8, null, 1, .9, 'right'), sash(.355, .8, null, 1, .9, 'right')],
    driveway: Q.gravel(-2.4, 9.8, 2.8),
  }, 970],
]);
// ================================================= Elm, Walnut and Fifteenth streets, Westview Avenue

P = lot(362.41, 1362.32, 4.727, 242.71, 20.5);
picture(6207, 'Elm Street', [339.82, 1349.02], [
  // Big white two-storey under sage metal hips: a deep porch across the front with square white columns, tan lap behind it, white
  // rails over lattice, stone piers and wide painted steps.
  [28126706, {
    storeys: 2, again: true, parts: [P(-5.2, 5.2, -6, 4, 6.7, 9.3, 'hip', 'u'), P(-5.2, 2.3, 3.9, 8.9, 6.6, 8.9, 'hip', 'v'), P(-5.2, .34, -8.9, -5.9, 6.6, 8.2, 'hip', 'v'), P(2.26, 5.2, 3.9, 8.9, 3.3, 3.3, 'flat', 'u')], style: steelRoof(siding('#e9eae8', '#8fa297', trim)),
    fit: { ...inside(P.raise(.7, '#b3a68e', 'stone')), streetDetails: [front(P, -5.2, 5.2, 10.4, (g, f) => {
      g.box(f, 0, .58, f.L, .14, -1.5, 1.5, '#d8d6cc', 'WOOD', { back: true }); g.box(f, 0, 2.98, f.L, .34, -.22, .22, trim, 'PLAIN', { back: true });
      for (const u of [0, 3.35, 6.8, 10.16]) { g.box(f, u, .72, .24, 2.28, -.24, .24, trim, 'PLAIN', { back: true }); g.box(f, u - .16, 0, .56, .62, -.4, .5, '#b3a68e', 'STONE'); }
      for (const [a, b] of [[.24, 3.35], [7.04, 10.16]]) { g.quad(f, a, .06, b - a, .5, -.06, '#e9ebe8', 'LATTICE'); for (const y of [.84, 1.56]) g.box(f, a, y, b - a, .07, -.16, .07, trim, 'PLAIN', { back: true }); for (let u = a + .1; u < b; u += .17) g.quad(f, u, .9, .06, .68, -.12, trim, 'PLAIN'); }
      for (let k = 0; k < 4; k++) g.box(f, 3.6, 0, 3.2, .56 - k * .14, .02 + k * .36, .36, '#c9c9c3', 'WOOD');
      for (const u of [3.5, 6.75]) for (const d of [-1, 1]) g.face((q => d > 0 ? q : q.reverse())([f.p(u, 1.5, .05), f.p(u, 1.6, .05), f.p(u, 1, 1.45), f.p(u, .9, 1.45)]), trim, 'PLAIN', [d, 0, 0]);
    }), front(P, -5.2, 5.2, 10.4, (g, f) => {
      // The hipped porch roof runs round the south corner and up to the narrower second storey.
      const y0 = 3.34, y1 = 4.25, tip = f.p(10.85, y0, .3), top = f.p(7.5, y1, -1.5); g.face([f.p(-.3, y0, .3), tip, top, f.p(-.3, y1, -1.5)], '#8fa297', 'METALROOF', [0, 1, 0]); g.face([tip, f.p(10.85, y0, -6.6), f.p(7.5, y1, -6.5), top], '#8fa297', 'METALROOF', [0, 1, 0]);
      g.box(f, -.3, y0 - .16, 11.15, .16, .22, .08, trim); g.box(f, 10.72, y0 - .16, .13, .16, -6.6, 6.9, trim, 'PLAIN', { back: true });
    }, { near: undefined })] },
    add: [boards('front', 0, 1, 0, 2.75, '#dccfb4', 'siding'), door(.499, '#e4e4df', .9), sash(.172, .8, null, .8, 1.4), sash(.807, .8, null, .8, 1.4), sash(.933, .65, null, .8, 1.4), sash(.172, .85, null, 3.9, 1.4), sash(.547, .85, null, 3.9, 1.4),
      ...lights('right', [.219, .584], .8, .8, 1.4), ...lights('right', [.416, .697], .8, 3.9, 1.4), ...lights('left', [.781, .387], .8, .8, 1.4), ...lights('left', [.781, .387], .8, 3.9, 1.4), sash(.655, .75, null, .8, 1.1, 'back'), sash(.655, .75, null, 3.9, 1.2, 'back'),
      P.chimney(-1.8, -2.5, 9.9, '#8a4c3d', .5, .5)],
    entryWalk: P.walk(0, 12.6), planting: [bush(.094, 1.3, .8, '#4f7a35', 2.4)],
  }, 5527],
]);
P = lot(360.39, 1376.74, 4.752, 242.54, 18.25);
picture(6207, 'Elm Street', [339.82, 1349.02], [
  // White cottage next door behind its lilac: steep grey-shingled gable to the street on a tan stone foundation, a hipped block
  // behind it, a clipped round shrub and a tall arborvitae.
  [466345755, {
    again: true, parts: [P(-2.8, 2.4, -.6, 6.5, 3.8, 6.6, 'gable', 'v'), P(-4.6, 4.6, -6.5, -.5, 3.6, 6.9, 'hip', 'u', roofed), ...rooms(P, 3.6, [-4.6, -2.76, -6.5, -.5], [-2.8, 2.4, -6.5, -.55], [2.36, 4.6, -6.5, -.5]), P(2.36, 4.6, -.6, 6.1, 2.9, 3.75, 'shed', 'v', { open: true, eaves: [3.75, 2.9] })], style: siding('#eceeec', '#8b8883', trim),
    fit: { ...inside(P.raise(.7, '#b79f80', 'stone')), streetDetails: [posts(P, [[4.45, 5.95], [4.45, 2.7]], .7, 2.95, trim, .14), front(P, 2.4, 4.55, 6.05, (g, f) => { g.box(f, 0, 0, f.L, .7, -6.4, 6.4, '#b9b3a6', 'CONCRETE'); for (const [k, h] of [[0, .47], [1, .24]]) g.box(f, .5, 0, 1.2, h, k * .3, .3, '#b9b3a6', 'CONCRETE'); })] },
    add: [sash(.537, .95, null, 1.05, 1.2), { ...door(.237, '#dcdcd6', .85), face: 'right' }, sash(.431, .8, null, .8, 1.3, 'right'), sash(.763, .8, null, .8, 1.3, 'left'), sash(.237, .8, null, .8, 1.3, 'left'), sash(.501, .8, null, .8, 1.2, 'back'),
      ...[[-3.2, 7.95, 4, 4.7, '#5d8040'], [-7.7, 10.8, 1.35, 1.2, '#6d9340'], [-4.1, 11.1, 1.8, 4.4, '#3c5f2c', 'cone'], [0, 11.4, 3, 3.9, '#4b7233'], [-3.2, 13.2, 2.1, 1.2, '#46702f']].map(([u, v, width, height, colour, shape]) => ({ kind: 'yard-shrub', c: P.world(u, v), width, height, colour, ...(shape ? { shape } : {}) }))],
    entryWalk: P.walk(3.4, 6.8),
  }],
]);
P = lot(-64.97, 1699.35, 1.6172, 237.19, 17);
picture(6231, 'Walnut Street', [-45.74, 1682.02], [
  // Dark-shingled hipped cottage behind a full screened porch: white-painted brick piers, green tapered posts, white boarded rails
  // over lattice, curved concrete steps with green pipe rails, a dark board fence behind.
  [387063945, {
    extra: { front: 1.6172 }, parts: [P(-4.1, 4.1, -8.6, 5.4, 4.6, 7.2, 'hip', 'v'), P(-4.15, 4.15, 5.36, 8.62, 3.55, 4.5, 'shed', 'u', { open: true, eaves: [4.5, 3.55] })], style: siding('#dedcd0', '#85786d', trim),
    fit: { ...inside(P.raise(.85, '#e4e5e1', 'brick')), streetDetails: [front(P, -4.1, 4.1, 8.6, (g, f) => {
      g.box(f, 0, .7, f.L, .15, -3.2, 3.2, '#9a988f', 'CONCRETE'); g.box(f, 0, 3.12, f.L, .42, -.32, .3, trim);
      for (const u of [0, 3.1, 5.1, 7.5]) { g.box(f, u, 0, .7, 1.95, -.7, .7, '#e4e5e1', 'BRICK'); g.box(f, u - .06, 1.95, .82, .09, -.76, .82, '#eceeea'); g.box(f, u + .16, 2.04, .38, 1.1, -.54, .38, '#456044'); }
      for (const [a, b] of [[.7, 3.1], [5.8, 7.5]]) { g.box(f, a, .95, b - a, .98, -.4, .1, '#eceeea', 'PLAIN', { back: true }); g.quad(f, a, .1, b - a, .78, -.32, '#e3e4df', 'LATTICE'); g.quad(f, a, 2.04, b - a, 1.08, -.36, '#3a3230'); g.quad(f, (a + b) / 2 - .03, 2.04, .06, 1.08, -.34, '#456044'); }
      for (const [k, h] of [[0, .68], [1, .51], [2, .34], [3, .17]]) g.box(f, 3.75, 0, 1.4, h, k * .32, .32, '#a9acab', 'CONCRETE');
      for (const u of [3.6, 5.1]) { g.box(f, u, 0, .16, .72, 0, .5, '#9fa3a2', 'CONCRETE'); g.box(f, u, 0, .16, .4, .5, .8, '#9fa3a2', 'CONCRETE'); for (const [d, h] of [[.1, 1.55], [1.2, 1]]) g.box(f, u + .05, 0, .05, h, d, .05, '#456044', 'METAL', { back: true }); g.face([f.p(u + .08, 1.5, .1), f.p(u + .08, 1.56, .1), f.p(u + .08, 1.01, 1.25), f.p(u + .08, .95, 1.25)], '#456044', 'METAL'); g.face([f.p(u + .07, .95, 1.25), f.p(u + .07, 1.01, 1.25), f.p(u + .07, 1.56, .1), f.p(u + .07, 1.5, .1)], '#456044', 'METAL'); }
    })] },
    add: [door(.537, '#3a3a37', .2), pair(.207, 1.6, .7, 1.35), pair(.817, 1.4, .7, 1.35), ...lights('left', [.829, .543, .221], .8, .75, 1.3), ...lights('right', [.171, .457, .779], .8, .75, 1.3), sash(.5, .8, null, .9, 1, 'back'), fence([P.world(-9.2, 7.6), P.world(-9.2, -13)], 1.85, '#4b3b33')],
    entryWalk: P.walk(.35, 10.1),
  }],
]);
P = lot(560.76, 747.6, 4.7022, 241.06, 15.75);
picture(6149, '15th Street', [581.41, 727.85], [
  // White lap ranch under grey-brown shingles: a lower garage wing to the north with a blank gable end and a white back door; on the
  // street side a white metal canopy over the entry and paired windows between black shutters.
  [11003, {
    again: true, parts: [P(-3.9, 8.4, -6.2, 6.1, 2.85, 4.55, 'gable', 'u'), P(-8.4, -3.84, -1.5, 6.2, 2.35, 3.75, 'gable', 'u')], style: siding('#eceeee', '#8d857a', trim),
    fit: { ...inside(P.raise(.3, '#c9c8c2')), blankFaces: ['left', 'right', 'back'], streetDetails: [side(P, 'left', -3.92, -.3, .3, (g, f) => { g.quad(f, .08, 3.62, .44, .5, .03, trim); g.quad(f, .13, 3.67, .34, .4, .05, '#8b8f90', 'LOUVER'); }), front(P, -1.9, .4, 6.12, (g, f) => { g.face([f.p(0, 2.25, 1.15), f.p(f.L, 2.25, 1.15), f.p(f.L, 2.55, .03), f.p(0, 2.55, .03)], '#eef0f0', 'METAL', [0, 1, 0]); g.box(f, 0, 2.17, f.L, .08, 1.12, .04, '#eef0f0', 'METAL'); g.box(f, .55, 1.3, .3, .2, 0, .12, '#2f3133', 'METAL'); })] },
    add: [sash(.409, .8, null, .8, 1.15), door(.472, white, .85), sash(.555, .8, null, .75, 1.2), sash(.618, .8, null, .75, 1.2), boards('front', .512, .53, .7, 2, '#2f3133', 'wood', { projection: .04 }), boards('front', .646, .664, .7, 2, '#2f3133', 'wood', { projection: .04 }), sash(.861, .9, null, .8, 1.15), overhead(.13, 2.7, 2),
      man(.774, 'back', '#e6e8e8'), sash(.439, .9, null, .8, 1.15, 'back'), sash(.163, .9, null, .8, 1.15, 'back'), sash(.5, .9, null, .8, 1.15, 'right'), stoop(.436, .508, 1.1, { concreteColour: '#bdbab1' })],
    driveway: P.drive(-6.2, 6.2, 3), planting: [bush(.645, 1, .6, '#a5595a', .9), bush(.741, 1.5, .8, '#8f5b4e', .9), shrub(.76, .8, 1.5, 'left', '#5d8040', .4)],
  }, 425],
]);
P = lot(-916.75, 1730.85, 3.1256, 224.21, 25.25);
picture(6204, 'Westview Avenue', [-945.2, 1761.69], [
  // Pale grey-green ranch under a low brown roof: wide laps, white fascia, sliding windows between black shutters on the end and the front.
  [791638582, {
    extra: { front: 3.1256 }, parts: [P(-8.2, 8.2, -4.2, 4.2, 2.65, 3.8, 'gable', 'u')], style: siding('#c6d0cb', '#8d8076', trim),
    fit: { ...inside(P.raise(.4, '#d3d4cf')), streetDetails: [side(P, 'left', -8.22, -4.2, 4.2, (g, f) => { g.box(f, 5.6, .3, .45, .45, 0, .2, '#8f9490', 'METAL'); g.box(f, 5.8, 0, .06, .4, .05, .06, '#8f9490', 'METAL', { back: true }); })] },
    add: [...[.262, .732].map(u => shut(sash(u, 1.1, null, 1.1, 1, 'left'), '#3b4043')), shut(sash(.107, 1.1, null, 1.1, 1), '#3b4043'), shut(sash(.293, 1.1, null, 1.1, 1), '#3b4043'), door(.555, white, .85), triple(.756, 2.1, .85, 1.25), drain(.006), P.chimney(-5.6, -.6, 4.4, '#e4e4e1', .18, .18, 'metal'),
      stoop(.421, .689, 1.6, { concreteColour: '#d5d3ca' }), cover(P, 8.35, 10.6, -3.4, 3.3, 2.45)],
    driveway: P.drive(3.4, 5.9, 3.4),
  }],
]);
// ================================================= Washington Street

P = lot(171.45, 1479.15, 4.6931, 242.59, 20);
picture(6214, 'North Washington Street', [150.07, 1497.32], [
  // Marines recruiting office: brown brick under a deep pale fascia, a steep teal steel slope to the street and a long low one behind,
  // plate windows on white sills, a glass door, a lit box sign on a pole in the shrub bed.
  [-920, {
    extra: { front: 4.6931 }, kind: 'commercial', again: true, parts: [P(-10.6, 10.6, -5, 6.2, 3, 6.2, 'gable', 'u', { ridgeAt: P.world(0, 3), eaves: [3.9, 3] })], style: steelRoof(brick('#7d5548', '#5f7f7a', '#aeb6ba')),
    fit: { ...inside(P.raise(.12, '#9b978e')), blankFaces: ['front', 'left', 'right', 'back'], streetDetails: [front(P, -10.6, 10.6, 6.22, (g, f) => {
      g.box(f, -.4, 2.5, f.L + .8, .34, 0, .42, '#aeb6ba', 'PLAIN');
      for (const [a, b] of [[1.3, 2.5], [4.1, 5.8], [9, 10.8], [11.8, 13.6], [15.2, 16.9], [18.7, 19.9]]) { g.box(f, a - .1, .68, b - a + .2, .1, 0, .12, '#d9dad5', 'CONCRETE'); g.quad(f, a - .06, .78, b - a + .12, 1.72, .03, '#c3c7c6'); g.quad(f, a, .84, b - a, 1.6, .05, '#39424a', 'GLASS'); }
      g.quad(f, 6.85, .05, 1.1, 2.42, .03, '#c3c7c6'); g.quad(f, 6.93, .08, .94, 2.32, .05, '#39424a', 'GLASS'); g.box(f, 7, 1.05, .06, .3, .05, .05, '#d6d8d6', 'METAL'); g.box(f, .1, 0, .1, 2.5, .02, .08, '#c9cdcd', 'METAL');
    }), ...['right', 'left'].map(which => side(P, which, which === 'right' ? 2 : 1.86, 10.8, 13.05, (g, f) => {
      if (which === 'right') g.box(f, 1.02, 0, .2, 3.9, -.17, .2, '#5b6165', 'METAL', { back: true });
      g.box(f, 0, 3.85, f.L, 1.16, -.14, .14, '#7d8386', 'METAL'); g.quad(f, .07, 3.91, f.L - .14, 1.04, .02, '#f0f2f1');
      disc(g, f, f.L / 2, 4.62, .19, .035, '#74797c'); disc(g, f, f.L / 2, 4.62, .12, .045, '#e2e5e4', 0, 2 * Math.PI, 12); disc(g, f, f.L / 2 + .02, 4.63, .07, .055, '#74797c', 0, 2 * Math.PI, 10);
      g.label(f, f.L / 2, 4.16, 1.95, .3, .04, 'MARINES', '#6d7275');
    }))] },
    add: [...[[162, 1471, 1.8, 1, '#56702f'], [161.2, 1474, 1.3, .8, '#a09a3c'], [163.6, 1477.6, 1.5, .9, '#4d6b2c'], [161.2, 1478.6, 1.4, .8, '#a09a3c'], [162.3, 1482, 1.9, 1.1, '#3f3a33'], [161.1, 1486.4, 1.5, .8, '#6d7f34'], [163.2, 1487, 1.5, .8, '#8b8f38']].map(([x, z, width, height, colour]) => ({ kind: 'yard-shrub', c: [x, z], width, height, colour }))],
  }],
]);
P = lot(1206.54, 830.92, 3.1167, 233.35, 20);
picture(6130, '10th Street', [1211.95, 914.34], [], [
  // Brick apartment row: white gable end over red brick with a pale porch recess in the middle, brown-grey shingles.
  [1018312702, brick('#9b5342', '#8f867c'), { extra: { front: 3.1167, fit: { streetDetails: [front(P, -8.2, 8.2, 11.87, (g, f) => { peakFace(2.62, 5.55, '#e9ebea')(g, f); g.quad(f, 5.3, .1, 5.2, 2.5, .03, '#dedbd0', 'SIDING'); for (const u of [6, 8.6]) g.quad(f, u, .9, 1, 1.3, .05, '#3a4248', 'GLASS'); })] } } }],
]);
Q = lot(1268.67, 363.56, .0433, 243.62, 9.25);
picture(6157, 'Litton Road', [1305.5, 325.92], [], [
  // Tennis-court shed: pale blue-grey steel over a dark green lower band, green trim, light grey-green roof.
  [823001124, steel('#b9c6cc', '#c5cfc6', '#2f5b49'), { extra: { fit: { streetDetails: [side(Q, 'left', -7.52, -4.5, 4.5, (g, f) => g.quad(f, 0, 0, f.L, .8, .03, '#2f5b49', 'METAL'))] } } }],
]);
S = lot(1284.43, 1510.54, 1.5863, 241.41, 27.25);
picture(6201, 'Missouri Avenue', [1314.92, 1474.81], [], [
  // Round-shouldered steel carport, closed on the sides, open and dark toward the avenue.
  [500087621, steel('#dcdfe0', '#e3e5e5', '#4a4e51'), { extra: { fit: { streetDetails: [front(S, -2.7, 2.7, 3.27, (g, f) => { g.quad(f, .1, 0, f.L - .2, 2, .03, '#4a4e51', 'METAL'); g.face([f.p(.25, 0, .05), f.p(f.L - .25, 0, .05), f.p(f.L - .25, 1.7, .05), f.p(f.L - .7, 2.05, .05), f.p(.7, 2.05, .05), f.p(.25, 1.7, .05)], '#25292d', 'PLAIN', f.n); })] } } }],
]);
// Mown lawn along the overpass where the map has a house; the aerial picture shows grass there too.
empty(273523647, 6229, 'open lawn', [1201.6, 1358.6]);

// ================================================= Two buildings the map lacks

P = lot(230, 2414.9, 0, 237.45, 12);
picture(6232, 'Lot east of North Washington Street', [235.97, 2404.76], [
  // Little white sales office on the gravel lot: steel gable roof, a pair of wide windows, a nine-light door, a barred slider and a window air conditioner.
  [-23022415, {
    parts: [P(-3.3, 3.3, -2, 2, 2.7, 3.2, 'gable', 'u')], style: steelRoof(siding('#eeefed', '#c9c5b8', trim)),
    fit: { ...inside(P.raise(.15, '#e4e4df')), blankFaces: ['left', 'right', 'back'], streetDetails: [side(P, 'left', -3.32, -2, 2, (g, f) => { g.box(f, 1, 1.9, .65, .45, 0, .42, '#a5a59d', 'METAL'); g.quad(f, 1.06, 1.95, .53, .35, .43, '#5b5d5a', 'LOUVER'); }), front(P, 1.55, 3.08, 2.02, (g, f) => { g.quad(f, .4, 1.26, .42, .36, .07, '#232425'); g.label(f, .61, 1.33, .36, .12, .075, 'CLOSED', '#eceeea'); })] },
    add: [pair(.182, 1.95, .62, 1.45), { ...door(.503, white, .05), panes: [3, 3] }, { ...sash(.848, 1.45, null, 1.03, .95), panes: [4, 1] }],
  }],
]);
P = lot(1285.35, 1183.75, 0, 231.54, 12);
picture(6166, 'Jennifer Lane', [1309.58, 1169.36], [
  // Blue-grey gambrel shed between the trailers, charcoal steel roof, white corner trim.
  [-12851184, {
    kind: 'shed', parts: [{ ...P(-1.35, 1.35, -3.75, 3.75, 2.15, 3.35, 'gambrel', 'v'), gambrelBreak: [.3, .7] }], style: steelRoof(siding('#7c93a3', '#74797c', trim)),
    fit: { ...inside(base(.1)), blankFaces: ['front', 'left', 'right'], streetDetails: [front(P, -1.35, 1.35, 3.77, (g, f) => { g.quad(f, 0, 2.1, f.L, .08, .03, trim); g.box(f, 1.22, 2.75, .26, .26, 0, .04, trim); })] },
    add: [{ ...man(.5, 'back', '#7c93a3'), w: 1.5 }],
  }, 6168],
]);

// ================================================= Four houses that other modules drew differently

P = lot(361.3, 2506.1, 1.5708, 234.53, 18);
picture(5924, 'Asher Street', [382.88, 2507.07], [
  // Plain white side-gabled cottage under pale shingles: the door in the middle behind a small railed porch whose roof runs on from
  // the main one, one tan-framed window with a striped awning on each side, lower rooms at the back.
  [553206425, {
    extra: { ...P.outline([-1.7, -6.9], [3.9, -6.9], [3.9, .1], [5.5, .1], [5.5, 6.9], [-5.5, 6.9], [-5.5, -4.1], [-1.7, -4.1]) },
    parts: [P(-5.5, 5.5, .1, 6.9, 3, 4.4, 'gable', 'u'), P(-5.5, 3.9, -4.1, .15, 2.55, 3.2, 'shed', 'u', { eaves: [2.55, 3.2] }), P(-1.7, 3.9, -6.9, -4.08, 2.5, 3.1, 'gable', 'v')], style: siding('#eeeeea', '#b3aea5', trim), fit: inside(P.raise(.45, '#7f8a94', 'block')),
    add: [...[.073, .818].map(u => ({ ...framed(sash(u, .85, null, .8, 1.15), '#a58d72'), awning: { colour: '#cdbfa8', depth: .5, drop: .4 } })), framed(sash(.414, .8, null, .8, 1.15), '#a58d72'), door(.586, white, .75),
      porch(.359, .723, 1.6, 'shed', 3, { roofRise: .3, roofColour: '#b3aea5', colour: '#b99f82', postWidth: .1, railing: true, skirt: 'lattice', skirtColour: '#e8e6df', deckColour: '#8d8378', stepAt: .56 }),
      sash(.761, .85, null, .85, 1.15, 'left'), sash(.239, .85, null, .85, 1.15, 'right'), sash(.674, .7, null, .9, 1, 'right'), sash(.391, .8, null, .9, 1, 'back'), P.chimney(-4.2, 2.2, 4.6, '#8d9092', .25, .25)],
    entryWalk: P.walk(.6, 9),
  }, 1997, 2000, 2001, 2094],
]);
P = lot(402.46, 1323.88, 3.1444, 241.2, 18);
picture(5528, 'West Polk Street', [393.89, 1342.48], [
  // Three small homes in one long charcoal building: ribbed roof, board-and-batten, and for each a white door under a little open
  // timber gable with a paired window beside it. The aerial picture shows all three porches and walks.
  [823004367, {
    extra: { workshop: undefined }, parts: [P(-12.5, 12.5, -5, 5, 3, 4.75, 'gable', 'u')], style: { ...steelRoof(siding('#564f4b', '#77787a', '#3b3735'), .5), wall: 'wood' },
    fit: { ...base(.12), streetDetails: [front(P, -12.5, 12.5, 5.02, (g, f) => {
      for (const c of [4.4, 12.2, 20]) {
        g.box(f, c - 1.4, 0, 2.8, .14, 0, 1.9, '#c9c8c2'); for (const u of [c - 1.3, c + 1.12]) g.box(f, u, .14, .18, 2.3, 1.6, .18, '#b0703f', 'WOOD', { back: true });
        g.box(f, c - 1.42, 2.44, 2.84, .2, 1.6, .18, '#b0703f', 'WOOD', { back: true }); g.box(f, c - .08, 2.64, .16, .72, 1.64, .1, '#b0703f', 'WOOD', { back: true });
        for (const d of [-1, 1]) { const at = (u, y, o) => f.p(c + d * u, y, o), turn = q => d < 0 ? q : [...q].reverse();
          g.face(turn([at(1.35, 2.62, 1.76), at(1.12, 2.62, 1.76), at(0, 3.32, 1.76), at(0, 3.5, 1.76)].reverse()), '#b0703f', 'WOOD', f.n);
          const top = [at(1.65, 2.55, 1.95), at(0, 3.62, 1.95), at(0, 3.62, -1.7), at(1.65, 2.55, -.1)]; g.face(turn(top), '#4b4b4d', 'METALROOF', [0, 1, 0]); g.face(turn(top.map(([x, y, z]) => [x, y - .06, z])).reverse(), '#8a5b38', 'WOOD', [0, -1, 0]); }
      }
    })] },
    add: [...[.175, .488, .801].map(u => door(u, white, .12)), ...[.071, .384, .697].map(u => framed({ ...pair(u, 1.9, .8, 1.3), panes: [2, 3] }, '#f1f1ee')), sash(.151, 1, null, .95, 1.1, 'back'), man(.32, 'back', white), sash(.468, 1, null, .95, 1.1, 'back'), man(.636, 'back', white), sash(.781, 1, null, .95, 1.1, 'back'), man(.941, 'back', white)],
    entryWalk: P.walk(-8.1, 6.9),
  }, 4973],
]);
P = lot(359.6, 1324.89, 4.6917, 242.23, 18);
picture(6206, 'Elm Street', [339.82, 1349.02], [
  // Yellow two-storey with dark green window trim under a grey-green hipped roof. A deep porch runs round the street corner: white
  // square posts with green caps, white rails on a brick base, a little gable over the steps at the far end.
  [142910267, {
    extra: { front: 4.6917 }, storeys: 2, parts: [P(-5.6, 3.5, -6.4, 4.3, 6.8, 9.4, 'hip', 'u', { fasciaColour: trim }), P(0, 5.6, -3.4, .3, 6.8, 8.4, 'hip', 'u', { open: true, fasciaColour: trim }), P(-5.6, 5.7, -3.3, 6.6, 3.65, 5.2, 'hip', 'u', { open: true, fasciaColour: trim }), ...rooms(P, 6.8, [3.47, 5.6, -3.4, .3])], style: siding('#edc27a', '#8f948a', '#43524a'),
    fit: { ...inside(P.raise(.95, '#a9a597', 'stone')), streetDetails: [front(P, -5.6, 5.7, 6.5, (g, f) => {
      g.box(f, 1.9, 0, f.L - 1.9, .84, -.12, .12, '#a5583f', 'BRICK', { back: true }); g.box(f, 0, .84, f.L, .12, -2.2, 2.24, '#a9a397', 'WOOD', { back: true }); g.box(f, 0, 3.02, f.L, .24, -.24, .24, trim, 'PLAIN', { back: true });
      for (const u of [0, 1.75, 4.9, 8, 11.02]) { g.box(f, u, .96, .28, 2.06, -.28, .28, trim, 'PLAIN', { back: true }); g.box(f, u - .04, 2.94, .36, .12, -.32, .36, '#43524a', 'PLAIN', { back: true }); }
      for (const [a, b] of [[2.03, 4.9], [5.18, 8], [8.28, 11.02]]) { for (const y of [1.08, 1.78]) g.box(f, a, y, b - a, .07, -.17, .07, trim, 'PLAIN', { back: true }); for (let u = a + .1; u < b; u += .18) g.quad(f, u, 1.15, .06, .63, -.13, trim, 'PLAIN'); }
      for (let k = 0; k < 5; k++) g.box(f, .2, 0, 1.5, .8 - k * .16, k * .3, .3, '#b7b09f', 'STONE');
      for (const u of [.1, 1.72]) g.face([f.p(u, 1.84, 0), f.p(u, 1.76, 0), f.p(u, .86, 1.5), f.p(u, .94, 1.5)], trim, 'PLAIN', [0, 0, 1]);
      g.face([f.p(-.15, 3.3, .3), f.p(2.05, 3.3, .3), f.p(.95, 4.1, .3)], '#edc27a', 'SIDING', f.n); g.face([f.p(-.35, 3.18, .42), f.p(.95, 4.12, .42), f.p(.95, 4.12, -2), f.p(-.35, 3.18, -2)], '#8f948a', 'SHINGLE', [0, 1, 0]); g.face([f.p(.95, 4.12, .42), f.p(2.25, 3.18, .42), f.p(2.25, 3.18, -2), f.p(.95, 4.12, -2)], '#8f948a', 'SHINGLE', [0, 1, 0]);
    }), side(P, 'right', 5.6, .3, 6.5, (g, f) => {
      g.box(f, 0, 0, f.L, .84, -.12, .12, '#a5583f', 'BRICK', { back: true }); g.box(f, 0, .84, f.L, .12, -2.1, 2.14, '#a9a397', 'WOOD', { back: true }); g.box(f, 0, 3.02, f.L, .24, -.24, .24, trim, 'PLAIN', { back: true });
      for (const u of [3, 5.9]) { g.box(f, u, .96, .28, 2.06, -.28, .28, trim, 'PLAIN', { back: true }); g.box(f, u - .04, 2.94, .36, .12, -.32, .36, '#43524a', 'PLAIN', { back: true }); }
      for (const [a, b] of [[.28, 3], [3.28, 5.9]]) { for (const y of [1.08, 1.78]) g.box(f, a, y, b - a, .07, -.17, .07, trim, 'PLAIN', { back: true }); for (let u = a + .1; u < b; u += .18) g.quad(f, u, 1.15, .06, .63, -.13, trim, 'PLAIN'); }
    })] },
    add: [door(.303, '#4a5560', .95), sash(.598, .85, null, .6, 1.5), sash(.303, .85, null, 3.55, 1.5), sash(.598, .85, null, 3.55, 1.5), sash(.196, .85, null, .6, 1.5, 'right'), sash(.196, .85, null, 3.55, 1.5, 'right'), sash(.551, .85, null, .6, 1.5, 'right'), sash(.551, .85, null, 3.55, 1.5, 'right'),
      ...lights('left', [.822, .467, .15], .85, .6, 1.5), ...lights('left', [.822, .467, .15], .85, 3.55, 1.5), ...lights('back', [.357, .768], .85, .6, 1.5), ...lights('back', [.357, .768], .85, 3.55, 1.5)],
    entryWalk: P.walk(-4.7, 8.6),
  }, 5528, 4583],
]);
P = lot(509.91, 1524.04, 4.7058, 237.05, 18);
picture(5532, 'Trenton Street', [498.99, 1485.61], [
  // Tall pale Victorian: a steep brown hipped roof with gables to three sides, a brick chimney behind the north one, a one-storey wing
  // with a tiny dormer, and a hipped entry porch on brick piers in the angle; toward Calhoun Street a porch on brick piers (4428).
  [247699902, {
    storeys: 2, extra: { front: 4.7058, ...P.outline([-8.3, -5.5], [8.3, -5.5], [8.3, 5.5], [-3.95, 5.5], [-3.95, 3.4], [-8.3, 3.4]) }, parts: [P(-3.95, 8.3, -5.5, 5.5, 6.1, 10.3, 'hip', 'u'), P(2.6, 8.3, 0, 5.55, 6.1, 9, 'gable', 'v', roofed), P(1, 8.35, -4.7, -.3, 6.1, 8.7, 'gable', 'u', roofed), P(-8.3, 0, -5.5, 3.4, 3.4, 5.4, 'hip', 'v')], style: siding('#dcd6ca', '#7d7066', '#f1f0eb'),
    fit: { ...inside(P.raise(.55, '#8c8378', 'stone')), streetDetails: [side(P, 'left', -6.4, 3.4, 5.6, (g, f) => {
      // Entry porch in the angle.
      g.box(f, 0, 0, f.L, .5, -2.4, 2.4, '#8e4a3a', 'BRICK'); g.box(f, 0, 3, f.L, .22, -.2, .2, trim, 'PLAIN', { back: true }); for (const u of [.02, f.L - .4]) g.box(f, u, .5, .38, 2.5, -.38, .38, '#8e4a3a', 'BRICK', { back: true });
      const a = f.p(-.25, 3.2, .25), b = f.p(f.L + .25, 3.2, .25), c = f.p(f.L + .25, 3.2, -2.45), d = f.p(1.1, 4, -2.45), e = f.p(-.25, 4, -2.45); g.face([a, b, d, e], '#7d7066', 'SHINGLE', [0, 1, 0]); g.face([b, c, d], '#7d7066', 'SHINGLE', [0, 1, 0]);
      g.box(f, f.L - .1, 3, .1, .22, -2.4, 2.4, trim, 'PLAIN', { back: true }); for (let k = 0; k < 3; k++) g.box(f, .5, 0, 1.2, .38 - k * .13, .02 + k * .3, .3, '#b9b2a6', 'STONE');
    }), side(P, 'left', -4, -.9, 3.1, (g, f) => {
      // North gable over the wing.
      const q = (u, y, d) => f.p(u, y, d); g.face([q(0, 6.05, .04), q(4, 6.05, .04), q(2, 8.15, .04)], '#dcd6ca', 'SIDING', f.n); for (const d of [-1, 1]) { const w = (...p) => d < 0 ? p : p.reverse(), u = t => 2 + d * t;
        g.face(w(q(u(2.4), 5.8, .3), q(u(0), 8.32, .3), q(u(0), 8.32, -2.9), q(u(2.4), 5.8, .3 - .1)), '#7d7066', 'SHINGLE', [0, 1, 0]); g.face(w(q(u(2.4), 5.62, .31), q(u(0), 8.14, .31), q(u(0), 8.33, .31), q(u(2.4), 5.81, .31)), trim, 'PLAIN', f.n); }
    }), side(P, 'left', -7.3, .5, 1.9, (g, f) => {
      // Tiny dormer on the wing.
      const q = (u, y, d) => f.p(u, y, d), c = '#dcd6ca'; g.face([q(.1, 3.7, 0), q(1.3, 3.7, 0), q(1.3, 4.45, 0), q(.7, 4.85, 0), q(.1, 4.45, 0)], c, 'SIDING', f.n); g.quad(f, .4, 3.92, .6, .48, .02, trim); g.quad(f, .47, 3.98, .46, .36, .04, '#2c3033', 'GLASS');
      g.face([q(.1, 4.45, 0), q(.1, 3.7, 0), q(.1, 4.45, -1.6)], c, 'SIDING', [0, 0, -1]); g.face([q(1.3, 3.7, 0), q(1.3, 4.45, 0), q(1.3, 4.45, -1.6)], c, 'SIDING', [0, 0, 1]);
      g.face([q(-.1, 4.32, .2), q(.7, 4.9, .2), q(.7, 4.9, -2.7), q(-.1, 4.32, -2.7)], '#7d7066', 'SHINGLE', [0, 1, 0]); g.face([q(.7, 4.9, .2), q(1.5, 4.32, .2), q(1.5, 4.32, -2.7), q(.7, 4.9, -2.7)], '#7d7066', 'SHINGLE', [0, 1, 0]);
    })] },
    add: [shut(sash(.618, .75, null, .8, 1.5, 'left'), '#efeee9'), shut(sash(.891, .85, null, 3.5, 1.5, 'left'), '#efeee9'), { ...door(.9, '#5b4a40', .55), face: 'left' },
      sash(.307, .7, null, .7, 1.6), sash(.307, .7, null, 3.5, 1.5), sash(.536, .75, null, .7, 1.6), sash(.536, .75, null, 3.5, 1.5), sash(.825, .75, null, .7, 1.6), sash(.825, .75, null, 3.5, 1.5), gableLight(.825, .55, 6.4, .8),
      sash(.136, .75, null, .7, 1.6, 'right'), sash(.355, .75, null, 3.5, 1.5, 'right'), sash(.727, .75, null, 3.5, 1.5, 'right'), gableLight(.727, .55, 6.4, .8, 'right'), { ...door(.645, '#efeee9', .55), face: 'right', w: .9 },
      porch(.464, .882, 2.2, 'shed', 2, { face: 'right', hipped: true, roofRise: .45, postWidth: .38, colour: '#efeee9', roofColour: '#7d7066', deckColour: '#8d8a83', stepAt: .5, postBase: { colour: '#8e4234', material: 'brick', width: .45, height: 1.1, toGrade: true } }),
      ...lights('back', [.831, .44, .199], .75, .8, 1.5), ...lights('back', [.44, .199], .75, 3.5, 1.5), P.chimney(-1.2, .9, 10.6, '#9a4a3c', .7, .7), fence([[501, 1535.1], [531, 1535.6]], 1.1, '#f1f1ee', 'picket')],
  }, 4428],
]);

// ================================================= Houses of stops 0 to 559 that had only an outline and a roof from the air

P = lot(-153.8, 2119.3, 4.7124, 231.62, 10);
picture(4877, 'Mansur Street', [-171.74, 2123.94], [
  // Small white house with very wide lap boards, end-on to the walk: brown gable edge, one little shuttered window, a grey storm door
  // up brick steps, a red chimney, a big evergreen at the right corner. The map had only a strip of its front, as a shed.
  [437621517, {
    kind: 'house', from: 'shed', extra: { ...P.outline([-5.3, -6.6], [5.3, -6.6], [5.3, 6.6], [-5.3, 6.6]), height: 2.75, ridge: 4.5 }, parts: [P(-5.3, 5.3, -6.6, 6.6, 2.75, 4.5, 'gable', 'v', { fasciaColour: '#7d5145' })], style: siding('#efefeb', '#84695f', trim), fit: inside(P.raise(.4, '#e4e4df', 'block')),
    add: [shut(sash(.236, .75, null, 1.4, .65), '#8a4d3a'), framed(door(.443, '#b9bcbe', .45), '#7d5145'), stoop(.373, .519, 1, { concreteColour: '#9a6353' }), sash(.727, .8, null, .95, 1.1, 'left'), sash(.311, .8, null, .95, 1.1, 'left'), sash(.311, .8, null, .95, 1.1, 'right'), sash(.727, .8, null, .95, 1.1, 'right'), sash(.311, .8, null, .95, 1.1, 'back'), man(.642, 'back', white),
      P.chimney(-.2, 3.2, 5.3, '#a5533f', .5, .5), { kind: 'yard-shrub', c: P.world(3.9, 8.2), width: 3, height: 3.8, colour: '#66753a', shape: 'cone' }],
    entryWalk: P.walk(-.6, 8.6), planting: [bush(.321, .6, .5, '#6f8f45', .4)],
  }],
]);
P = lot(-977.17, 2042.74, 3.133, 226.12, 17.5);
picture(4706, 'Rosewood Lane', [-990.1, 2064.87], [
  // Long ranch with a red brick front and white lap ends under slate-grey shingles; the front eave comes down lower and further out
  // along the right half, over the entry.
  [1651361747, {
    extra: { ...P.outline([-8.8, -4.5], [8.8, -4.5], [8.8, 4.5], [6.4, 4.5], [6.4, 5.8], [-3.3, 5.8], [-3.3, 4.5], [-8.8, 4.5]) },
    parts: [P(-8.8, 8.8, -4.5, 4.5, 3.1, 5, 'gable', 'u'), P(-3.3, 6.4, 4.4, 5.8, 2.5, 3.1, 'shed', 'u', { open: true, eaves: [3.1, 2.5] })], style: siding('#efefec', '#858a91', trim), fit: inside(P.raise(.6, '#b3afa5', 'block')),
    add: [boards('front', 0, 1, -.6, 2.42, '#a24e38', 'brick'), pair(.077, 1.7, .75, 1.4), door(.409, white, .5), triple(.58, 2.2, .75, 1.35), pair(.864, 1.5, .95, 1.15), sash(.911, .7, null, .7, 1.4, 'left'), sash(.333, .7, null, .7, 1.4, 'left'), vent(.5, 3.55, 'left', .5, .35), sash(.333, .8, null, .8, 1.2, 'right'), vent(.5, 3.55, 'right', .5, .35),
      ...lights('back', [.784, .443, .188], .85, .9, 1.1), man(.614, 'back', white), drain(.011), stoop(.324, .5, 1.3), fence([P.world(-8.9, -4.3), P.world(-10.8, -4.3)], 1.5, '#a39a8c')],
    entryWalk: P.walk(-1.6, 7),
  }],
]);
P = lot(-582.24, 1252.41, 3.1084, 234.03, 18);
picture(5200, 'Bryan Street', [-574.29, 1274.05], [
  // White lap cottage under dark grey shingles: a street gable at the left lost behind a big bush, a sagging porch on dark brown posts
  // with a board rail, and a narrow lean-to with one tall window at the right end.
  [368001002, {
    extra: { ...P.outline([-5.1, -7.8], [1.4, -7.8], [1.4, -5.4], [5.6, -5.4], [5.6, 7.9], [-3.1, 7.9], [-3.1, -5.4], [-5.1, -5.4]) },
    parts: [P(-3.1, 3.3, -5.4, 6, 3.4, 6.8, 'hip', 'v', roofed), P(-3, 4.7, -.4, 6, 3.4, 5.8, 'gable', 'u', roofed), P(-3.1, .3, 2, 7.9, 3.4, 5.3, 'gable', 'v', roofed), P(-5.1, 1.4, -7.8, -5.2, 3.35, 4.3, 'gable', 'u', roofed), P(4.62, 5.6, .6, 5.95, 3, 3.6, 'shed', 'v', { eaves: [3.6, 3] }),
      ...rooms(P, 3.4, [-3.1, 3.3, -5.4, -.4], [-3.1, 4.65, -.44, 6], [-3.1, .3, 5.96, 7.9], [-5.1, 1.4, -7.8, -5.36])], style: siding('#ecece6', '#6d6e72', trim), fit: inside(P.raise(.65, '#8d8a84', 'block')),
    add: [pair(.346, 1.5, .7, 1.4), door(.575, white, .7), sash(.757, .75, null, .7, 1.5), sash(.953, .5, null, .75, 1.6), porch(.509, .907, 2, 'shed', 3, { roofRise: .3, colour: '#4b382e', postWidth: .18, railing: true, deckColour: '#5a4a40', stepAt: .12 }),
      sash(.752, .8, null, .8, 1.4, 'left'), sash(.268, .8, null, .8, 1.4, 'left'), ...lights('right', [.299, .694], .8, .8, 1.4), sash(.71, .8, null, .8, 1.3, 'back'), man(.523, 'back', white)],
    entryWalk: P.walk(1, 9.2), planting: [bush(.383, 3.6, 2.5, '#6d8f42', 2.8), bush(.935, 1.8, .8, '#7f9d52', 1.6)],
  }, 5889],
]);
P = lot(-205.35, 1620.05, 3.14, 233.57, 21);
picture(5406, 'Webster Street', [-210.54, 1644.6], [
  // Narrow white lap house end-on to the street with a louvred vent in the gable: a dark-shingled porch across the front on white
  // posts, a rough wooden rail, white lattice below; dark-shuttered side windows under metal awnings.
  [880284554, {
    parts: [P(-3.5, 3.5, -2.4, 6.5, 3.4, 6.1, 'gable', 'v'), P(-3.4, 3.4, -8.3, -2.3, 3.2, 4.6, 'gable', 'v')], style: siding('#dfe1e1', '#7f8587', trim), fit: inside(P.raise(.6, '#a59c8b', 'block')),
    add: [vent(.5, 4.1, 'front', .5, .55), grid(glass('front', .305, 1, .85, 1.15, trim), [2, 2]), door(.514, '#3b3a3c', .6), sash(.789, .85, null, .85, 1.3), { kind: 'lantern', u: .161, face: 'front', y: 1.8 },
      porch(.038, .991, 2, 'shed', 3, { roofRise: .5, colour: trim, roofColour: '#4c4f5a', postWidth: .16, railing: true, railColour: '#7a5a42', balusterColour: '#7a5a42', skirt: 'lattice', skirtColour: '#eeeeea', deckColour: '#8a6a50', stepAt: .82 }),
      ...[.892, .628].map(u => ({ ...shut(sash(u, .8, null, .8, 1.3, 'left'), '#33383a'), awning: { colour: '#d9dbd9', depth: .55, drop: .4 } })), sash(.223, .8, null, .8, 1.2, 'left'), ...lights('right', [.169, .439, .777], .8, .8, 1.3), man(.5, 'back', white)],
    entryWalk: P.walk(2, 9.2),
  }],
]);
P = lot(-1320.3, 1279.78, 1.5535, 222.89, 24.5);
picture(5610, 'Grandview Street', [-1292.61, 1253.81], [
  // Taupe lap ranch on a tall grey basement under hipped brown shingles: white-framed windows with dark plum shutters along the north
  // wall, small basement lights below them, a compressor at the back corner.
  [75442200, {
    parts: [P(.5, 8.7, -1.5, 10.1, 3.35, 5.3, 'hip', 'v'), P(-8.7, 4.6, -1.4, 7.9, 3.35, 5.3, 'hip', 'u', roofed), ...rooms(P, 3.35, [-8.7, .53, -1.4, 7.9]), P(-8.6, 5.6, -6.4, -1.3, 3.2, 3.2, 'flat', 'u'), P(-8.7, -.4, -10.1, -6.3, 3.05, 3.05, 'flat', 'u')], style: siding('#a3968b', '#85776f', trim),
    fit: { ...inside(P.raise(.95, '#8c9094', 'concrete')), streetDetails: [side(P, 'right', 8.72, -1.5, 10.1, (g, f) => { for (const u of [2.1, 6.9]) g.quad(f, u - .4, .28, .8, .3, .03, '#2e3338', 'GLASS'); g.box(f, 10.7, .1, .8, .85, .15, .75, '#5f6568', 'METAL'); })] },
    add: [shut(pair(.104, 1.6, 1.15, 1.1, 'right'), '#584a4c'), shut(sash(.312, .8, null, 1.15, 1.1, 'right'), '#584a4c'), shut(sash(.416, .7, null, 1.15, 1, 'right'), '#584a4c'), drain(.983),
      shut(sash(.902, .9, null, 1, 1.2), '#584a4c'), shut(pair(.649, 1.4, 1, 1.2), '#584a4c'), door(.42, white, 1), shut(triple(.224, 2.4, .8, 1.4), '#584a4c'), stoop(.362, .477, 1.4), sash(.698, .8, null, 1.1, 1.1, 'left'), sash(.328, .8, null, 1.1, 1.1, 'back'), man(.672, 'back', white)],
    planting: [bush(.943, 1.7, 1.2, '#3f5a35', .9)],
  }],
]);
P = lot(-15.4, 2314.15, 3.1416, 235.7, 20.5);
picture(1240, '1st St', [-11.24, 2340.48], [
  // Old two-bay garage, wider than the map had it: grey-green shingles in the gable, white boards and trim below, a pair of panelled
  // swing doors with small lights at the left, a white overhead door at the right, weathered brown side walls.
  [414534830, {
    extra: { ...P.outline([-3, -3.75], [3, -3.75], [3, 3.75], [-3, 3.75]), height: 2.35, ridge: 4.1 }, parts: [P(-3, 3, -3.75, 3.75, 2.35, 4.1, 'gable', 'v')], style: siding('#7c6a5b', '#83878a', trim),
    fit: { ...inside(base(.06)), streetDetails: [front(P, -3, 3, 3.76, (g, f) => { g.quad(f, 0, 0, f.L, 2.4, .02, '#ecece8', 'WOOD'); peakFace(2.4, 4.02, '#6e7265', 'SHINGLE')(g, f);
      g.quad(f, .3, .05, 2.15, 2.1, .04, '#e4e5e1', 'WOOD'); for (const u of [.36, .9, 1.44, 1.98]) { g.quad(f, u, 1.15, .42, .4, .06, '#2c3033', 'GLASS'); g.quad(f, u + .45, .05, .03, 2.1, .06, '#c9cac5'); } })] },
    add: [overhead(.713, 2.8, 2.08, 'front', '#eeeeeb')], driveway: P.gravel(1.3, 4, 2.6),
  }, 1269],
]);
P = lot(-785.77, 1899.18, 1.5522, 230.38, 18.75);
picture(5575, 'Woodrow Avenue', [-761.92, 1928.27], [
  // Beige house on a high basement under red-brown shingles: a hipped main roof with a brick chimney, and a deep porch under its own
  // big gable with a round vent, white posts and rails, a broad white stair, shrubs along the lattice.
  [23575205, {
    extra: { ...P.outline([-4.8, -8.7], [4.7, -8.7], [4.7, 3.6], [3, 3.6], [3, 6.2], [-4.8, 6.2]) },
    parts: [P(-4.8, 4.7, -8.7, 3.6, 4.2, 7, 'hip', 'v'), P(-4.8, 3, 0, 6.2, 3.95, 6.1, 'gable', 'v', roofed)], style: siding('#cfc2a9', '#8c625a', trim),
    fit: { ...inside(P.raise(1.6, '#b9b3a4', 'block')), streetDetails: [front(P, -4.8, 3, 6.22, (g, f) => { 
      // Deck 1.15 m over the lawn, lattice below, four posts, rails and the broad stair.
      disc(g, f, 3.9, 4.85, .24, .07, trim); g.box(f, 0, .98, f.L, .17, -2.6, 2.62, '#d5d5ce', 'WOOD', { back: true }); g.quad(f, 0, .03, f.L, .95, -.03, '#e6e7e2', 'LATTICE'); g.box(f, 0, 3.2, f.L, .26, -.2, .2, trim, 'PLAIN', { back: true });
      for (const u of [0, 2.25, 4.05, 7.6]) g.box(f, u, 1.15, .2, 2.1, -.2, .2, trim, 'PLAIN', { back: true });
      for (const [a, b] of [[.2, 2.25], [4.25, 7.6]]) { for (const y of [1.25, 1.98]) g.box(f, a, y, b - a, .07, -.13, .07, trim, 'PLAIN', { back: true }); for (let u = a + .08; u < b; u += .16) g.quad(f, u, 1.3, .05, .7, -.09, trim, 'PLAIN'); }
      for (let k = 0; k < 6; k++) g.box(f, 2.4, 0, 1.7, 1 - k * .165, .02 + k * .29, .29, '#d2d2cb', 'WOOD');
      for (const u of [2.36, 4.1]) { for (const y of [2, 1.3]) for (const n of [1, -1]) g.face((q => n > 0 ? q : q.reverse())([f.p(u, y, 0), f.p(u, y - .08, 0), f.p(u, y - 1.13, 1.8), f.p(u, y - 1.05, 1.8)]), trim, 'PLAIN', [0, 0, n]); g.box(f, u - .04, 0, .08, 1, 1.76, .08, trim, 'PLAIN', { back: true }); }
    }), side(P, 'left', -4.8, 3.6, 6.2, (g, f) => {
      g.quad(f, 0, .03, f.L, .95, 0, '#e6e7e2', 'LATTICE'); g.box(f, 0, 3.2, f.L, .26, -.2, .2, trim, 'PLAIN', { back: true }); for (const y of [1.25, 1.98]) g.box(f, 0, y, f.L, .07, -.13, .07, trim, 'PLAIN', { back: true }); for (let u = .1; u < f.L - .2; u += .16) g.quad(f, u, 1.3, .05, .7, -.09, trim, 'PLAIN');
    })] },
    add: [sash(.095, .85, null, .75, 1.4), glass('front', .432, 1.9, .7, 1.4, trim), door(.726, '#e6e2d4', 0),      sash(.886, .8, null, .8, 1.3, 'left'), pair(.545, 1.5, .8, 1.3, 'left'), sash(.22, .8, null, .8, 1.3, 'left'), ...lights('right', [.211, .537, .821], .8, .8, 1.3), sash(.284, .8, null, .8, 1.2, 'back'), man(.653, 'back', white), P.chimney(-1.2, -.4, 7.5, '#7b4c42', .7, .55)],
    planting: [bush(.084, 1.7, 1.3, '#5c6f33', 3.4), bush(.263, .9, 1.2, '#6c7a38', 3.4), bush(.737, 1.6, 1.4, '#566b34', 3.4)], entryWalk: P.walk(-1.8, 8.4),
  }],
]);
P = lot(2673.11, 3434.95, 3.2886, 221.97, 13.25);
picture(5281, 'Shagbark Drive', [2697.67, 3407.04], [
  // White lap garage behind the ranch, tan shingles: its plain gable end toward the lane has a round vent and one wide dark slider.
  [2316407478, {
    kind: 'garage', extra: { front: 3.2886 }, parts: [P(-3.7, 3.7, -5.2, 5.2, 3, 4.3, 'gable', 'v')], style: siding('#ecede4', '#b3a698', trim),
    fit: inside(P.raise(.5, '#c9c7bd', 'block')), add: [vent(.493, 2.8, 'back', .5, .5), glass('back', .493, 1.2, 1.1, .85, trim, [2, 1]), overhead(.5, 4.8, 2.1), man(.865, 'right', white)],
  }],
]);
P = lot(-215.58, 1685.42, .1316, 232.5, 37.75);
picture(5405, 'Webster Street', [-210.54, 1644.6], [
  // Low white garage at the end of the asphalt drive, its bay standing open.
  [267099418, {
    kind: 'garage', extra: { front: .1316 }, parts: [P(-5.3, 5.2, -3.7, 3.7, 2.75, 4.1, 'gable', 'v')], style: siding('#eeeeea', '#8c8f91', trim), fit: inside(base(.08)), add: [overhead(.197, 3, 2.25, 'front', '#262728')],
  }],
]);
P = lot(-281.05, 1315.33, 4.7414, 237.69, 35.25);
picture(5691, 'West Polk Street', [-269.46, 1353.09], [
  // White garage beside the gravel lane under tan hipped shingles, one tan sectional door at the lane end.
  [833497414, {
    kind: 'garage', parts: [P(-4.6, 4.5, -5.5, 5.5, 3.1, 4.9, 'hip', 'v')], style: siding('#ecece8', '#ab998c', trim), fit: inside(base(.12)), add: [overhead(.845, 2.8, 2.1, 'right', '#c9b78f'), man(.502, 'front', white)],
  }],
]);
P = lot(-984.34, 1076.91, 3.1718, 230.45, 36);
picture(5682, 'Hillside Drive', [-983.75, 1116.71], [
  // Two-bay garage in dark brown boards with white posts and trim, a small louvred vent; the left bay stood open, the right one is white.
  [76728471, {
    kind: 'garage', parts: [P(-4, 4, -3.8, 3.8, 2.6, 3.75, 'gable', 'v')], style: { ...siding('#4d3429', '#a59c90', trim), wall: 'wood' }, fit: { ...inside(base(.06)), streetDetails: [front(P, -4, 4, 3.82, (g, f) => { for (const u of [.3, 3.92, 7.52]) g.quad(f, u, 0, .2, 2.2, .04, trim); g.quad(f, .3, 2.14, 7.42, .1, .04, trim); })] },
    add: [overhead(.267, 3, 2.1, 'front', '#262523'), overhead(.745, 3, 2.1, 'front', '#ecece8'), vent(.5, 2.95, 'front', .4, .4)],
  }],
]);
P = lot(1165.36, 1503.97, 1.5708, 239.92, 41.5);
picture(4808, 'Commercial Street', [1206.55, 1511.03], [
  // Long grey steel building with ribs running lengthwise under a low pale roof: one small dark slider and a white door.
  [63526448, {
    kind: 'shed', extra: { ...P.outline([-6.9, -3.9], [6.9, -3.9], [6.9, 2.4], [-6.9, 2.4]) }, parts: [P(-6.9, 6.9, -3.9, 2.4, 3.3, 3.95, 'gable', 'u')], style: steelRoof(siding('#7d848a', '#a9abad', '#8d9398')), fit: inside(base(.15, '#b1ada4')),
    add: [glass('front', .268, .95, 1.4, .8, '#e2e3e0', [2, 1]), man(.486, 'front', white), overhead(.492, 3, 2.6, 'left', '#8d9398')],
  }, 4809],
]);
P = lot(1400.67, 2094.99, 3.1556, 232.6, 38.75);
picture(5465, 'East 3rd Street', [1387.77, 2136.4], [
  // White lap barn-like garage under a big red ribbed roof, its long side blank; the concrete apron lies at its east end.
  [228721389, {
    kind: 'garage', extra: { front: 3.1556 }, parts: [P(-5.3, 5.2, -3.7, 3.7, 2.1, 4.25, 'gable', 'u')], style: steelRoof(siding('#e3e4de', '#b4503f', trim)), fit: { ...inside(base(.1)), blankFaces: ['front', 'left', 'back'] }, add: [overhead(.5, 2.8, 1.95, 'right', '#e9e9e5')],
  }],
]);
P = lot(647.41, 575.02, 4.7292, 242.83, 15.75);
picture(4719, 'Hickory Drive', [627.07, 621.19], [
  // White lap ranch under grey hipped shingles, dark shutters, a wide pale garage door at the south end of the front, a brick chimney.
  [245714377, {
    parts: [P(-10.4, 10.4, -5.1, 5.1, 3.15, 5, 'hip', 'u')], style: siding('#e9ebeb', '#8a8b90', trim), fit: { ...inside(P.raise(.35, '#a9a59c', 'block')), blankFaces: ['right'] },
    add: [shut(pair(.188, 1.5, .85, 1.3), '#3f4448'), door(.303, white, .35), shut(pair(.423, 1.6, .85, 1.3), '#3f4448'), shut(pair(.596, 1.6, .85, 1.3), '#3f4448'), overhead(.841, 4.8, 2.1, 'front', '#e3ded3'), drain(.99), sash(.598, .8, null, .95, 1.1, 'left'), ...lights('back', [.837, .62, .356], .85, .95, 1.1), man(.212, 'back', white), P.chimney(-4.2, -.4, 5.8, '#8c5444', .8, .6)],
    planting: [bush(.481, 1.5, .8, '#3f5a35', .9), bush(.673, 1.2, .8, '#4a6336', .9)],
  }],
]);

// The map lacks these two: outlines from the aerial picture, checked against the street pictures. Each stands only with its named neighbour.
const ADDED = [
  [732743013, { id: -23022415, kind: 'commercial', name: '', height: 2.7, ridge: 3.2, roof: 'gable', storeys: 1, front: 0, style: {}, poly: [[226.7, 2412.9], [233.3, 2412.9], [233.3, 2416.9], [226.7, 2416.9]] }],
  [746195145, { id: -12851184, kind: 'shed', name: '', height: 2.15, ridge: 3.45, roof: 'gable', storeys: 1, front: 0, style: {}, poly: [[1284, 1180], [1286.7, 1180], [1286.7, 1187.5], [1284, 1187.5]] }],
];
const pass = photoPass({ name: 'Route 18 homes (round five)', homes, light, gone });
export const dec21cRoute18Pass = { ...pass, finish(course) {
  pass.finish(course);
  const has = id => course.buildings?.some(b => b?.id === id);
  for (const [near, added] of ADDED) if (has(near) && !has(added.id)) course.buildings.push(pass.fit(added));
} };
