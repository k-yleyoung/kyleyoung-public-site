// Round five: buildings along capture route 9, matched to the 2026 street pictures, one by one.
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
// Bunting on a stair rail: a red, white and blue half round. Dark screens over a half wall.
const bunting = (g, f) => { const u = f.L / 2; for (const [r, c, d] of [[.68, '#a8343c', .02], [.48, '#eceae4', .03], [.3, '#2c3a5e', .04]]) disc(g, f, u, 1.95, r, d, c, Math.PI, 2 * Math.PI, 10); };
const screen = (g, f) => { g.quad(f, .1, 1.35, f.L - .2, 1.35, .04, '#363c3f', 'GLASS'); const n = Math.max(2, Math.round(f.L / 1.05)); for (let i = 0; i <= n; i++) g.quad(f, .05 + (f.L - .16) * i / n, 1.35, .06, 1.35, .06, trim); g.quad(f, 0, 1.28, f.L, .08, .07, trim); };
let P, Q, S, U;

// ================================================= Commercial Street and Clay Street

P = lot(1240.78, 1487.62, 4.7267, 240.38, 27, [1240.8, 1487.6]);
picture(4806, 'Commercial Street', [1206.55, 1511.03], [
  // Tan ribbed-metal shed behind the white house, one low gable under a pale grey metal roof with a flue near the ridge.
  [359885967, {
    parts: [P(-5.1, 5.1, -7.7, 7.7, 3.4, 4.9, 'gable', 'v')], style: steel('#d9cfbb', '#cdd0d0', '#d9cfbb'), maxDistance: 45, fit: { ...inside(base(.1)), ...shop }, add: [overhead(.676, 3, 2.5, 'front', '#d6d2c6'), man(.216, 'front', '#d3ccbb'), P.chimney(-1.5, 4, 5.3, '#aeb2b3', .3, .3, 'metal')],
  }, 5481],
]);
P = lot(87.85, 1862.37, 6.2898, 239.26, 19, [90.3, 1864.8]);
picture(5449, 'Clay Street', [98.94, 1839.28], [
  // Low flat brick office on the alley: a deep white fascia, grey panels over the dark glazed door in the corner, two black
  // shield plaques, and the tax office's white board hanging from a tall post at the kerb.
  [188854912, {
    kind: 'commercial', from: 'house', parts: [P(-5.2, 5.2, -8.5, 12.1, 2.95, 2.95, 'flat', 'u'), P(-1.4, 5.2, -12, -8.46, 2.95, 2.95, 'flat', 'u')], style: brick('#9c5a49', '#bdb9b1', '#dedbd3'),
    fit: { ...inside(base(.08)), ...shop, streetDetails: [front(P, -5.2, 5.2, 12.12, (g, f) => {
      const w = '#e2dfd7', k = '#26282a'; g.box(f, -.35, 3.4, f.L + .7, .36, .35, 1, w, 'PLAIN', { bottom: true }); g.quad(f, 1.05, 2.55, f.L - 1.05, .85, .03, '#7d7a74'); for (const u of [2.7, 4.3, 5.9, 7.5, 9.1]) g.quad(f, u, 2.55, .06, .85, .04, '#5f5d59');
      for (const [u, a, b] of [[3.45, 'WELCOME', 'TAX SERVICES'], [4.55, 'BY APPT', 'ACCOUNTING']]) { g.quad(f, u, 1.1, .85, 1.05, .05, k); g.label(f, u + .08, 1.72, .69, .2, .06, a, '#e8e6dd'); g.label(f, u + .08, 1.4, .69, .16, .06, b, '#e8e6dd'); }
      g.box(f, 6.4, 0, .16, 4.6, 1.5, .16, k, 'METAL', { back: true }); g.box(f, 6.4, 3.98, 1.5, .07, 1.46, .07, k, 'METAL'); g.box(f, 6.72, 2.3, 1.25, 1.62, 1.48, .12, '#efeee8', 'PLAIN', { back: true, bottom: true }); [['Financial', 3.52, '#3d5f9e'], ['& Tax Services', 3.2, '#3d5f9e'], ['Tax', 2.8, '#44464a'], ['Accounting', 2.48, '#44464a']].forEach(([t, y, c]) => g.label(f, 6.8, y, 1.09, .26, 1.5, t, c)); }),
      side(P, 'left', -5.22, -8.5, 12.1, (g, f) => g.box(f, 0, 3.4, f.L, .36, .35, 1, '#e2dfd7', 'PLAIN', { bottom: true }))] },
    add: [glass('front', .207, 2.1, .05, 2.45, '#26282a', [2, 1]), framed(pair(.872, 1.5, 1.75, .7, 'left'), '#e5e3da'), boards('left', .676, .73, .9, 2.4, '#8a5a48', 'wood', { projection: .04 }), door(.606, white, .1, 'left'), framed(pair(.506, 1.2, 1.75, .7, 'left'), '#e5e3da'), framed(pair(.249, 1.2, 1.75, .7, 'left'), '#e5e3da'), stoop(.573, .639, 1.1)].map(p => p.kind === 'porch' ? { ...p, face: 'left' } : p),
  }],
]);

// ================================================= Timberlane Drive and Dorney Drive

P = lot(-442.85, 127.05, 6.2769, 234.11, 21.5, [-449.3, 126.2]);
picture(5451, 'Timberlane Drive', [-444.98, 99.35], [
  // Sage-green shingled garage gable with two black carriage openings at the left of a long red-brick ranch, slate roof, near
  // black shutters, a deep planted bed along the front.
  [362, {
    parts: [P(-12.6, -3.3, -5, 7.6, 3.1, 5.45, 'gable', 'v'), P(-3.34, 12.6, -5.1, 4.5, 3, 5, 'gable', 'u'), P(-3.6, 1.9, -7.8, -5.06, 3, 4.2, 'gable', 'v')], style: { ...siding('#959d8b', '#6d6e76', '#8a917f') }, driveway: P.drive(-8, 7.6, 8.6), fit: { ...inside(base(.2)) },
    add: [boards('front', .369, 1, 0, 2.75, '#9b5c4a', 'brick'), boards('right', .201, .825, 0, 2.75, '#9b5c4a', 'brick'), overhead(.101, 3.6, 2.25, 'front', '#2a2a2c'), overhead(.264, 3.6, 2.25, 'front', '#2a2a2c'), ...[.012, .183, .355].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.75 })), { ...pair(.47, 2, .9, 1.55), shutters: '#2f2927' }, door(.597, '#2f3331', .15), ...[[.712, 1.25], [.841, 1.15]].map(([u, w]) => shut(pair(u, w, .9, 1.55), '#2f2927')), stoop(.397, .643, 1.4), drain(.994)],
    planting: [bush(.476, 1.3, .8, '#87a052', 1.8), bush(.536, 1.1, .9, '#a4b05a', 1.7), bush(.675, 1.2, .5, '#6f8d49', 1.1), bush(.778, 1.6, .4, '#7f8f52', 1.1), bush(.921, 1.8, .5, '#6f8d49', 1.1)],
  }],
]);
P = lot(-194.9, 500.9, 5.5374, 220.56, 35.5, [-192.9, 502.4]);
picture(5452, 'Dorney Drive', [-239.81, 497.67], [
  // White clapboard park house beyond its concrete lot: brown roof, dark green shutters, a big red-brick chimney up the
  // middle of the end gable with a small green plaque.
  [547, {
    kind: 'house', from: 'civic', parts: [P(-8, 8, -4.7, 4.7, 2.7, 4.7, 'gable', 'u')], style: siding('#eceeec', '#937669', trim), maxDistance: 48, fit: { ...inside(base(.2)), streetDetails: [side(P, 'right', 8.02, -.9, 1.5, (g, f) => { g.box(f, 0, 0, 2.4, 4, .6, .6, '#a9654f', 'BRICK'); g.box(f, .4, 4, 1.6, 1.75, .6, .85, '#a9654f', 'BRICK', { back: true }); g.box(f, .32, 5.75, 1.76, .14, .68, 1, '#8b5546', 'BRICK', { back: true, bottom: true }); g.quad(f, .8, 4.35, .85, .42, .63, '#2d4a3a'); })] },
    add: [...[.131, .319, .769, .919].map(u => shut(sash(u, 1.1, null, 1.3, .95), '#2f4538')), door(.547, '#e4e6e2', .2), stoop(.506, .588, 1.1), ...[.17, .83].map(v => shut(sash(v, .9, null, 1.3, .95, 'right'), '#2f4538')), { kind: 'service-meter', face: 'front', u: .4 }],
  }],
]);
P = lot(-261.65, 514.6, 1.61, 221.81, 21.75, [-260.9, 520.5]);
picture(5453, 'Dorney Drive', [-239.81, 497.67], [
  // Low taupe board-and-batten ranch, broad hipped roofs over two forward wings, a bay of five tall lights set in red brick
  // between them; clipped spruces on the lawn.
  [551, {
    parts: [P(-11.5, 11.7, -5.2, 5.5, 2.7, 4.7, 'hip', 'u', roofed), P(3.9, 11.7, -5.1, 7.7, 2.7, 4.8, 'hip', 'v'), P(-11.6, -3.4, -5.1, 7.7, 2.7, 4.8, 'hip', 'v'), P(-2.2, 1, -7.9, -5.1, 2.5, 2.7, 'flat', 'v'), ...rooms(P, 2.7, [-3.44, 3.94, -5.1, 5.4])], style: { wall: 'wood', wallColour: '#7d7466', roofColour: '#8f8984', trim: '#6b6256' },
    fit: { ...inside(base(.15)), streetDetails: [front(P, 3.9, 11.7, 7.72, (g, f) => { for (let u = .3; u < 7.7; u += 1.2) g.quad(f, u, .1, .07, 2.55, .04, '#6b6256'); }), side(P, 'right', 11.72, -5, 7.7, (g, f) => { for (let u = .3; u < 12.6; u += 1.2) g.quad(f, u, .1, .07, 2.55, .04, '#6b6256'); })] },
    add: [overhead(.733, 4.9, 2.05, 'left', '#e6e2d8'), boards('front', .352, .665, 0, 2.4, '#8d5142', 'brick'), glass('front', .515, 2.9, .55, 1.75, '#8b8273', [5, 1]), door(.391, '#5a4438', .15), sash(.781, .85, null, .85, 1.5), sash(.927, 1.05, null, .75, 1.55), ...[.096, .263].map(v => sash(v, .75, null, .85, 1.45, 'right')), { kind: 'service-meter', face: 'right', u: .048 }, sash(.176, 1.6, null, .85, 1.4), P.chimney(-1.4, -1.5, 5.3, '#8d5142', .9, .6)],
    planting: [{ kind: 'cone', u: .824, w: 2.6, h: 2.5, colour: '#7f9b3f', out: 5.5 }, bush(.199, 1.8, 1, '#8a5c4c', 1, 'right'), bush(.824, 1, 1.2, '#4f6b33', .8), { kind: 'cone', u: .112, w: 3, h: 5, colour: '#3d5535', out: 3 }],
  }],
]);

// ================================================= Thompson Drive and Walnut Street

P = lot(21.4, -559.15, 1.565, 237.86, 23.25, [20.9, -559.1]);
picture(5455, 'Thompson Drive', [48.66, -577.09], [
  // Cream lap house of nested gables under a brown roof: a front bay with twin dark sashes, the tall main gable behind it, a
  // corner porch on a painted slate-grey block base, and the garage gable set well back at the left.
  [191, {
    parts: [P(-1.2, 10.4, -7.8, 3.6, 3.05, 7.5, 'gable', 'v'), P(-9.6, -1.16, -7.8, 0, 3.05, 5.7, 'gable', 'v'), P(6, 9.9, 3.5, 7.8, 3.05, 5.15, 'gable', 'v'), P(-1.4, 6.04, 3.5, 6.5, 3, 3.9, 'hip', 'u', roofed)], style: siding('#e6dfca', '#94705f', trim), driveway: P.drive(-5.3, 0, 5.4, 15),
    fit: { ...inside(P.raise(.75, '#565b5f', 'block')), streetDetails: [posts(P, [[-1.1, 6.35], [2, 6.35]], .6, 2.95, '#d8d5c9', .13)] },
    add: [{ ...overhead(.215, 4.9, 2.25, 'front', '#e2dac3'), sill: -.65 }, ...[.055, .36].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.3 })), { ...framed(pair(.878, 1.55, .75, 1.45), '#4d5560') }, { ...glass('front', .61, 1.05, .2, 2, trim, [2, 3]), wallAt: P.world(2.6, 3.6) }, { ...door(.7, white, .3), wallAt: P.world(4.4, 3.6) }, { ...porch(.42, .778, 2.9, 'none', 0, { railing: false, deckColour: '#5b6064', colour: '#5b6064', stepAt: .9 }), wallAt: P.world(2.4, 3.6) }, { ...shut(pair(.578, 1.1, .7, 1.5, 'right'), '#4d5560') }, drain(.968), drain(.283, 'right')],
    planting: [bush(.815, 1, .7, '#5d7a3c', .8), bush(.92, 1.1, .8, '#6f8d49', .8), bush(.18, 1.4, .8, '#5d7a3c', .8, 'right')],
  }],
]);
P = lot(-26.75, 873.15, 4.748, 227.06, 16, [-30.3, 875.9]);
picture(5456, 'Walnut Street', [-51.27, 898.28], [
  // A log cabin in town: dark brown half-log walls, taupe metal roof with a log end gable, a boxed white bay, and a flat
  // carport joined on at the right, its near end closed in logs behind a grey awning edge.
  [739, {
    parts: [P(-8, 1.5, -4.4, 4.4, 2.9, 4.95, 'gable', 'u'), P(5.2, 8, -4.3, 4.4, 2.55, 2.6, 'flat', 'u'), P(1.46, 5.24, -4.3, -1.5, 2.55, 2.6, 'flat', 'u'), P(1.46, 8, -4.3, 4.4, 2.62, 2.7, 'flat', 'u', roofed)], style: { wall: 'wood', wallColour: '#6b4a3a', roofColour: '#8f867e', trim: '#5a3f32', roofMaterial: 'metal' },
    fit: { ...inside(base(.1)), streetDetails: [front(P, -8, 1.5, 4.42, (g, f) => { for (let y = .35; y < 2.9; y += .28) g.quad(f, 0, y, f.L, .035, .02, '#4a3228'); for (const u of [0, 3.1, 5.9, 9.2]) g.box(f, u, 0, .28, 2.75, .12, .12, '#5a3d30', 'WOOD'); g.box(f, 4.9, .85, 1.55, 1.75, .3, .3, '#efeee9', 'PLAIN', { bottom: true }); g.quad(f, 5.2, 1.1, .95, 1.3, .32, '#59656b', 'GLASS'); }), front(P, 1.5, 8, 4.42, (g, f) => { g.face([f.p(-.3, 2.05, .55), f.p(f.L + .1, 2.1, .55), f.p(f.L + .1, 2.72, .05), f.p(-.3, 2.72, .05)], '#9b948a', 'METAL', f.n); for (let y = .35; y < 2.1; y += .28) g.quad(f, 3.75, y, f.L - 3.75, .035, .02, '#4a3228'); }),
      side(P, 'right', 8.02, -4.3, 4.4, (g, f) => { for (let y = .35; y < 2.4; y += .28) g.quad(f, 0, y, f.L, .035, .02, '#4a3228'); g.box(f, 0, 2.45, f.L, .28, .08, .2, '#f0f0ec'); }), side(P, 'right', 1.52, -4.4, 4.4, (g, f) => { for (let y = 3.05; y < 4.7; y += .28) { const h = (4.95 - y) / 2.05 * 4.4; g.quad(f, 4.4 - h, y, h * 2, .035, .02, '#4a3228'); } g.quad(f, 4.2, 3.75, .4, .5, .04, '#33241d'); })] },
    add: [sash(.069, .8, null, 1, 1.2), door(.544, '#5a3d30', .1), framed(sash(.925, .85, null, 1.1, .95), white)], driveway: P.drive(3.3, 2, 3.6), planting: [bush(.188, 1.2, .5, '#d58ba0', .7), bush(.438, 1.2, .5, '#8aa35f', .7), bush(.575, .8, .7, '#7f9b57', .8)],
  }],
]);
P = lot(-6.65, 904.25, 4.7375, 226.11, 37, [-13.7, 904.3]);
picture(5457, 'Walnut Street', [-51.27, 898.28], [
  // Tall white metal garage at the end of a gravel drive: grey wainscot and trim, one wide overhead door and a plain side door.
  [757, {
    kind: 'garage', from: 'house', parts: [P(-4.7, 4.7, -7.9, 7.8, 4.1, 5.7, 'gable', 'v')], style: steel('#eceeec', '#b9bcbc', '#a9abab'), maxDistance: 48, fit: { ...inside(P.raise(.15)), ...shop }, driveway: P.gravel(.4, 7.8, 6.5, 37),
    add: [boards('front', 0, .261, 0, .95, '#b3b3b4', 'metal'), boards('front', .814, 1, 0, .95, '#b3b3b4', 'metal'), boards('left', 0, 1, 0, .95, '#b3b3b4', 'metal'), boards('right', 0, 1, 0, .95, '#b3b3b4', 'metal'), overhead(.537, 5.1, 3.2, 'front', '#eceeec'), man(.181, 'front', '#e9eae8'), { kind: 'service-meter', face: 'front', u: .053 }],
  }],
]);

// ================================================= Trenton Road and Litton Road

P = lot(936.64, 753.35, 6.3057, 241.79, 22, [940.1, 753.4]);
picture(5459, 'Trenton Road', [951.88, 725.84], [
  // Tan lap garage wing with three clipped-corner openings, brown doors in white frames, a brick base and garden wall, wide
  // brown eaves and downpipes, a square brick chimney on the low hipped roof.
  [285911705, {
    extra: { front: 6.3057, roof: 'hip' }, parts: [P(-6, 4.7, -.4, 11.7, 3.5, 4.8, 'hip', 'v'), P(-3.8, 6, -11.8, -.36, 3.5, 4.9, 'hip', 'v')], style: siding('#cfc4b2', '#8c8b8a', '#5e4437'), driveway: P.drive(-.6, 11.7, 9.5),
    fit: { ...inside(base(.1)), streetDetails: [front(P, -6, 6.2, 11.72, (g, f) => { for (const [u, c] of [[.75, '#4d352c'], [4.1, '#2a2b2d'], [7.35, '#4d352c']]) { const cut = (m, h, k, d, colour) => g.face([[u - m, 0], [u + 2.6 + m, 0], [u + 2.6 + m, h - k], [u + 2.6 + m - k, h], [u + k - m, h], [u - m, h - k]].map(([a, y]) => f.p(a, y, d)), colour, 'PLAIN', f.n); cut(.13, 2.48, .38, .13, '#eeede8'); cut(0, 2.35, .33, .15, c); if (c !== '#2a2b2d') for (const y of [.5, 1, 1.5]) g.quad(f, u, y, 2.6, .03, .165, '#38261f'); } g.box(f, 10.75, 0, 1.6, 1.75, -1, .3, '#96604e', 'BRICK', { back: true }); }), front(P, -3, -1.9, 1.5, (g, f) => g.box(f, 0, 4, 1.1, 1.45, 0, .8, '#96604e', 'BRICK', { back: true }))] },
    add: [overhead(.45, 2.3, 2.1, 'front', '#2a2b2d'), { kind: 'lantern', u: .45, face: 'front', y: 2.75 }, drain(.013), drain(.879), boards('left', .485, 1, 0, .85, '#96604e', 'brick'), boards('left', 0, .485, 0, .85, '#96604e', 'brick'), shut(sash(.74, 1, null, 1.15, 1.2, 'left'), '#46352d'), ...[.374, .272].map(v => pair(v, 1.6, 1.15, 1.3, 'left'))],
    planting: [...[.928, .843, .757, .655, .562].map((v, i) => bush(v, 1.1, [.6, .8, .5, .7, .6][i], ['#9ab04e', '#c2694f', '#6f8d49'][i % 3], 1, 'left'))],
  }],
]);
P = lot(1272.73, -1208.37, 1.5527, 239.49, 30.5, [1281, -1211.8]);
picture(5460, 'Litton Road', [1302.09, -1248.49], [
  // New grey ranch far back on its lawn: a wide porch gable on three white posts at one end, dark single sashes along the
  // middle, and the garage gable at the other with two white doors and a half-glazed side door.
  [225252113, {
    parts: [P(-12.7, 12.7, -5, 5.5, 3.9, 6.6, 'gable', 'u', roofed), P(-4.2, 5.3, 5, 8.9, 3.9, 6.4, 'gable', 'v', roofed), ...rooms(P, 3.9, [-12.7, -4.2, -5, 5.5], [-4.24, 1.3, -5, 8.8], [1.26, 8, -5, 5.4], [7.96, 12.7, -5, 5.5]), P(-4.4, 1.6, -8.9, -4.96, 3.8, 5.2, 'gable', 'v')], style: siding('#8d8c8a', '#6c6e73', trim), maxDistance: 52,
    fit: { ...inside(P.raise(.2)), streetDetails: [front(P, -4.2, 8, 8.85, (g, f) => g.box(f, 0, 0, f.L, .16, 0, 3.4, '#c9c4b8', 'CONCRETE')), posts(P, [[-4, 8.7], [1.3, 8.7], [5.1, 8.7]], .1, 3.3, trim, .32), front(P, -4.3, 5.4, 8.94, (g, f) => { peakFace(3.35, 5.75, '#8d8c8a')(g, f); g.box(f, 0, 3, f.L, .32, .08, .2, trim, 'PLAIN', { bottom: true }); }), side(P, 'right', 12.72, -5, 5.5, (g, f) => { peakFace(3.35, 5.8, '#8d8c8a')(g, f); g.quad(f, 0, 3.05, f.L, .22, .07, trim); })] },
    add: [sash(.37, .8, null, .7, 1.55), { ...three(.606, 2, .6, 1.6), wallAt: P.world(2.7, 5.4) }, { ...door(.724, '#26282a', .1), wallAt: P.world(5.7, 5.4) }, ...[.854, .949].map(u => sash(u, .85, null, .6, 1.6)), man(.243, 'right', '#eceeea'), overhead(.401, 3, 2.3, 'right', '#2d2f31'), overhead(.61, 3, 2.3, 'right'), drain(.992)], driveway: { path: [P.world(12.7, 0), P.world(20, 0), P.world(30, 6)], widths: [7, 7, 4], material: 'gravel' },
  }],
]);
P = lot(1275.03, -1250.31, 1.6049, 240.62, 27.75, [1273.9, -1247.5]);
picture(5461, 'Litton Road', [1302.09, -1248.49], [
  // Old white farmhouse behind a leaning picket fence: steep hipped roof with a front dormer, and a deep porch on tapered
  // white posts over red-painted brick piers, a dark plank door between paired sashes.
  [18414727, {
    extra: { front: 1.6049 }, parts: [P(-3.8, 5.9, -3.9, 6.6, 4.2, 7.6, 'hip', 'v'), P(-3.8, .9, -8.8, -3.86, 3.8, 5.4, 'gable', 'v'), P(-2.9, 5, 6.5, 8.8, 3.45, 4.1, 'hip', 'u', roofed), P(-6, -3.76, -3, 1.4, 2.9, 3.6, 'gable', 'v')], style: siding('#e3e4df', '#8f8a84', '#ebebe6'),
    fit: { ...inside(P.raise(.9, '#a39a86', 'stone')), streetDetails: [front(P, -2.9, 5, 8.72, (g, f) => { const r = '#8e4238'; for (const u of [.3, 2.65, 4.75, 7.1]) { g.box(f, u, 0, .55, 1.65, 0, .55, r, 'BRICK', { back: true }); g.box(f, u - .06, 1.65, .67, .14, .06, .67, '#e4e4de', 'PLAIN', { back: true }); g.box(f, u + .08, 1.79, .39, 1.3, -.08, .39, '#e6e6e0', 'PLAIN', { back: true }); } g.box(f, 0, 3.05, f.L, .38, 0, .3, '#e6e6e0', 'PLAIN', { bottom: true, back: true }); })] },
    add: [{ kind: 'dormer', face: 'front', u: .622, style: 'hip', w: 2.4, wallHeight: 1, rise: .8, layout: 'double-vertical' }, sash(.37, .8, null, .5, 1.5), sash(.454, .8, null, .5, 1.5), sash(.765, .8, null, .5, 1.5), sash(.849, .8, null, .5, 1.5), door(.605, '#54382d', .3), porch(.269, .916, 2.2, 'none', 0, { deckColour: '#7a7469', colour: '#7a7469', stepAt: .55 }), ...[.896, .688].map(v => sash(v, .8, null, .6, 1.5, 'left')), ...[.104, .299, .494].map(v => sash(v, .8, null, .6, 1.5, 'right'))],
    planting: [bush(.336, 1.6, .8, '#4a6b33', 2.9), bush(.555, 1.3, .8, '#567a3b', 2.9), bush(.79, 1, 1.2, '#567a3b', 2.9), bush(.701, 3.2, 2.4, '#4f6b3a', 2.6, 'left')],
  }],
]);
empty(507574586, 5462, 'open mown lawn and three young trees where the map had a house, the next street plain behind them', [1169.75, 1366.14]);
empty(389074943, 5464, 'open mown grove beside Lily Street where the map had a cottage', [648.75, 2861.3]);

// ================================================= East 3rd Street, Highway 36 and the Hornet field

P = lot(1406.04, 2114.19, 3.2242, 232.29, 19.25, [1406.5, 2114.2]);
picture(5465, 'East 3rd Street', [1387.77, 2136.4], [
  // Tall white farmhouse with a clipped front gable: triple sash over a hip-roofed porch that runs past the corner, picket
  // rail on white lattice, white stair rail, little square attic light.
  [166764090, {
    extra: { front: 3.2242 }, storeys: 2, parts: [P(-5.2, 2.3, -5.9, 3.6, 5.5, 5.52, 'flat', 'u'), P(2.26, 5.2, -5.9, -1.4, 3, 3.6, 'hip', 'u'), P(-5.4, 3.1, 3.5, 6.2, 3.05, 3.75, 'hip', 'u', roofed)], style: siding('#e9eae5', '#5f6167', trim),
    fit: { ...inside(P.raise(.9, '#d9dad4', 'block')), streetDetails: [front(P, -5.2, 2.3, 3.6, (g, f) => {
      const c = 3.75, w = '#e9eae5', r = '#5f6167'; for (const s of [-1, 1]) { const q = [f.p(c + s * 4.3, 5.12, .5), f.p(c + s * 1.45, 7.45, .5), f.p(c, 8.62, -1.1), f.p(c, 8.62, -10), f.p(c + s * 4.3, 5.12, -10)]; g.face(q, r, 'SHINGLE'); g.face([f.p(c + s * 4.3, 5.12, .52), f.p(c + s * 1.45, 7.45, .52), f.p(c + s * 1.45, 7.24, .52), f.p(c + s * 4.3, 4.92, .52)], trim, 'PLAIN', f.n); g.box(f, s < 0 ? -.55 : 6.75, 4.98, 1.3, .2, .5, .5, trim, 'PLAIN', { bottom: true }); }
      g.face([f.p(c - 1.45, 7.45, .5), f.p(c + 1.45, 7.45, .5), f.p(c, 8.62, -1.1)], r, 'SHINGLE'); g.quad(f, c - 1.5, 7.27, 3, .18, .52, trim); g.face([f.p(0, 5.4, .01), f.p(7.5, 5.4, .01), f.p(c + 1.5, 7.4, .01), f.p(c - 1.5, 7.4, .01)], w, 'SIDING', f.n); g.face([f.p(0, 5.4, -9.5), f.p(7.5, 5.4, -9.5), f.p(c, 8.5, -9.5)], w, 'SIDING'); g.quad(f, c - .42, 6.2, .84, .84, .03, trim); g.quad(f, c - .3, 6.32, .6, .6, .05, '#5c6a73', 'GLASS'); }, { near: undefined }),
      posts(P, [[-5.1, 6], [-2.7, 6], [-.3, 6], [2.9, 6]], .85, 3, trim, .16), front(P, -5.2, 1.6, 6.05, (g, f) => { g.quad(f, 0, .02, f.L, .85, .02, '#8f938d'); for (let u = 0; u < f.L; u += .34) g.face([f.p(u, .02, .04), f.p(u + .1, .02, .04), f.p(u + .44, .86, .04), f.p(u + .34, .86, .04)], trim, 'PLAIN', f.n); for (let u = .34; u < f.L; u += .34) g.face([f.p(u, .02, .05), f.p(u + .1, .02, .05), f.p(u - .24, .86, .05), f.p(u - .34, .86, .05)], trim, 'PLAIN', f.n); })] },
    add: [three(.375, 2.4, 2.9, 1.4), door(.587, white, .4), sash(.385, .85, null, .5, 1.6), sash(.173, 1.1, null, .5, 1.6), { ...porch(0, .712, 2.5, 'none', 0, { railing: true, colour: trim, deckColour: '#c9cac4', stepAt: .93 }) }, sash(.821, .8, null, 2.9, 1.4, 'left'), sash(.43, .65, null, 3.2, 1, 'left'), sash(.705, .6, null, .6, .8, 'left'), three(.24, 2, .7, 1.2, 'left'), ...[.274, .443].map(v => sash(v, .8, null, 2.9, 1.4, 'right'))],
    planting: [bush(.077, 1.5, 1.6, '#54713a', 3.1), bush(.462, 1.6, 1.8, '#54713a', 3.1), bush(.692, 1.4, 1.6, '#5f7d3f', 3.4), bush(.599, 3, 1.2, '#3f5a33', 1.2, 'left')],
  }],
]);
P = lot(1363.03, 2100.52, 3.1286, 231.89, 34.25, [1363, 2100.5]);
picture(5466, 'East 3rd Street', [1387.77, 2136.4], [
  // Very low cream ranch under a wide tan hipped roof, a dusky red garage door at the right behind a raking white fin wall,
  // slim posts along a shaded porch.
  [791765722, {
    extra: { front: 3.1286 }, parts: [P(-9.6, 9.6, -4.7, 4.7, 2.3, 3.9, 'hip', 'u', roofed), ...rooms(P, 2.3, [-9.5, -6, -4.7, 4.5], [-6.04, 3, -4.7, 3.1], [2.96, 9.4, -4.7, 4.5])], style: { wall: 'stucco', wallColour: '#e4dcc9', roofColour: '#b08d74', trim: '#7a5b4b' }, maxDistance: 42, driveway: P.gravel(6.9, 4.5, 4.5, 34),
    fit: { ...inside(base(.1)), streetDetails: [posts(P, [[-4.6, 4.5], [-1.4, 4.5], [1.6, 4.5]], 0, 2.2, '#e4dcc9', .12), side(P, 'right', 9.45, 4.4, 6.6, (g, f) => { for (const d of [0, -.2]) g.face([f.p(2.2, 0, d), f.p(0, 0, d), f.p(2.2, 2.05, d)], '#e9e4d6', 'STUCCO' in g ? 'STUCCO' : 'PLAIN'); g.face([f.p(0, 0, 0), f.p(0, 0, -.2), f.p(2.2, 2.05, -.2), f.p(2.2, 2.05, 0)], '#e9e4d6', 'PLAIN'); })] },
    add: [overhead(.878, 2.6, 1.95, 'front', '#a5695d'), boards('front', .683, .788, .1, 1.95, '#efe9dc', 'wood', { projection: .04 }), sash(.095, 1.2, null, .8, 1.1), { ...door(.333, '#6b4a3c', .1), wallAt: P.world(-3.2, 3.1) }, { ...pair(.513, 1.8, .7, 1.2), wallAt: P.world(.2, 3.1) }],
    planting: [bush(.037, 1.8, .8, '#7f8f4a', .9), bush(.619, 2, 1.3, '#6d8a3e', 1.2)],
  }],
]);
P = lot(-1075.33, -85.87, 4.7472, 224.75, 27.75, [-1080.3, -85.9]);
picture(5467, 'Old Highway 190', [-1106.69, -89.12], [
  // Beige lap ranch, brown hipped roof rising to a high centre: garage gable at the left with a round louvre and one wide
  // white door, a small entry gable with its own round louvre, sidelights, white porch rails and white shutters.
  [70213624, {
    parts: [P(-9.4, -1, -8.2, 8.5, 2.85, 5.8, 'gable', 'v'), P(-9.4, 9.5, -8.2, 3.6, 2.85, 7, 'hip', 'u', roofed), P(1.35, 5.2, 1.5, 4.5, 2.85, 4.2, 'gable', 'v', roofed), ...rooms(P, 2.85, [-1.04, 7.9, -8.1, 2], [7.86, 9.4, -8.1, 3.5])], style: siding('#e0d4bb', '#97796c', trim), driveway: P.drive(-4.85, 8.5, 6),
    fit: { ...inside(base(.2)), streetDetails: [posts(P, [[-.8, 3.45], [1.5, 4.35], [5.05, 4.35], [7.6, 3.45]], .1, 2.75, trim, .16), front(P, 1.35, 5.2, 4.52, (g, f) => { peakFace(2.88, 4.1, '#e0d4bb')(g, f); disc(g, f, 1.92, 3.4, .32, .08, trim); disc(g, f, 1.92, 3.4, .22, .1, '#d9d9d3'); }), front(P, -9.4, -1, 8.52, (g, f) => { disc(g, f, 4.2, 4.65, .34, .05, trim); disc(g, f, 4.2, 4.65, .24, .07, '#d9d9d3'); })] },
    add: [overhead(.237, 5.2, 2.15), ...[.064, .407].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.75 })), ...[[.598, 1.85], [.673, 3.25]].map(([f, u]) => ({ ...glass('front', f, .35, .25, 1.9, trim), wallAt: P.world(u, 2) })), { ...door(.636, white, .1), wallAt: P.world(2.55, 2) }, { ...shut(sash(.519, .85, null, .75, 1.35), '#efeee6'), wallAt: P.world(.35, 2) }, { ...shut(sash(.814, .9, null, .75, 1.35), '#efeee6'), wallAt: P.world(5.9, 2) }, shut(sash(.965, .8, null, .75, 1.35), '#efeee6'), { ...porch(.452, .915, 1.6, 'none', 0, { railing: true, colour: trim, deckColour: '#c9c4b8', stepAt: .47 }), wallAt: P.world(3.4, 2) }],
    planting: [bush(.489, .9, .6, '#6f8d49', 2.4), bush(.543, .9, .7, '#a05048', 2.4), bush(.606, .9, .6, '#7f9b57', 3), bush(.777, 1, .5, '#5f7d3f', 2.6), bush(.851, 1, .6, '#6f8d49', 2.4), bush(.947, 1.3, .7, '#5f7d3f', 1)],
  }],
]);
P = lot(-1147.43, -95.73, 1.597, 227.7, 40, [-1145.3, -97.9]);
picture(5468, 'Old Highway 190', [-1106.69, -89.12], [
  // Cream bi-level under a grey hipped roof: a gabled bay with a tall arched window over the first of two garage doors, dark
  // shutters upstairs, grey stone at the corners, a black iron arbour by the lower window.
  [78182644, {
    storeys: 2, parts: [P(-8.4, 8.4, -6, 5.1, 5.1, 7.4, 'hip', 'u'), P(.9, 4.9, 1, 5.9, 5.1, 7, 'gable', 'v', roofed), P(.9, 4.9, 5.06, 5.9, 4.85, 4.85, 'flat', 'u')], style: siding('#e8e2cd', '#8a8783', trim), maxDistance: 42, driveway: P.drive(4.4, 5.6, 6.4, 38),
    fit: { ...inside(base(.1)), streetDetails: [front(P, .9, 4.9, 5.92, (g, f) => { const c = 2, k = '#56626a'; g.quad(f, c - 1.05, 3.1, 2.1, 1.35, .03, trim); disc(g, f, c, 4.45, 1.05, .03, trim, 0, Math.PI, 12); for (const u of [c - .95, c + .04]) g.quad(f, u, 3.2, .91, 1.2, .05, k, 'GLASS'); disc(g, f, c, 4.52, .92, .05, k, 0, Math.PI, 12); }), front(P, -7.4, -4.9, 6.6, (g, f) => { for (const u of [0, 2.4]) g.box(f, u, 0, .07, 2.3, 0, .07, '#2d2e30', 'METAL', { back: true }); g.box(f, 0, 2.3, 2.47, .07, 0, .07, '#2d2e30', 'METAL', { back: true, bottom: true }); for (const y of [.5, 1.2]) g.box(f, 0, y, 2.47, .05, 0, .05, '#2d2e30', 'METAL'); })] },
    add: [overhead(.664, 2.8, 2.2, 'front', '#dfe3e6'), overhead(.872, 2.8, 2.2, 'front', '#dfe3e6'), { kind: 'lantern', u: .771, face: 'front', y: 1.8 }, boards('front', .97, 1, 0, 1.1, '#8f9298', 'stone', { projection: .05 }), boards('front', .429, .554, 0, 1.3, '#8f9298', 'stone', { projection: .05 }), shut(pair(.863, 1.8, 3.2, 1.4), '#6a737b'), shut(pair(.101, 1.9, 3.2, 1.45), '#6a737b'), pair(.149, 1.7, .8, 1.15), sash(.286, .8, null, .8, 1.1), shut(pair(.321, 1.6, 3.2, 1.4), '#6a737b'), door(.482, white, 1.3), stoop(.423, .548, 2, { concreteColour: '#8f9298' })],
    planting: [bush(0, 2.6, 3.4, '#7c5a58', 1.5), bush(.226, 1, .8, '#4f6b33', 1)],
  }],
]);
P = lot(-1133.52, -255.59, 4.6922, 228.64, 34.5, [-1135.5, -256.1]);
picture(5469, 'Old Highway 190', [-1178.66, -245.07], [
  // Tan lap ranch, pale grey roof: a broad garage gable with two white doors under rows of small arched lights, a recessed
  // white-railed porch in the middle, hipped wing to the right.
  [78974366, {
    extra: { front: 4.6922 }, parts: [P(-8.6, .2, -11, 11, 3.2, 5.5, 'gable', 'v'), P(.16, 8.8, -8.2, 3.9, 3.2, 6, 'hip', 'u'), P(-.5, 4.9, 1, 7.5, 3.15, 4.9, 'hip', 'v', roofed)], style: siding('#d2c4ab', '#9da0a5', trim), maxDistance: 42, driveway: P.gravel(-4.6, 11, 8, 40),
    fit: { ...inside(base(.3)), streetDetails: [posts(P, [[.4, 7.4], [2.3, 7.4], [3.6, 7.4], [4.8, 7.4]], .1, 3.05, trim, .16), front(P, -8.6, .2, 11.02, (g, f) => { for (const c of [2.25, 5.7]) for (const k of [-.95, -.32, .32, .95]) disc(g, f, c + k, 1.98, .24, .1, '#4c565c', 0, Math.PI, 8); })] },
    add: [overhead(.13, 2.7, 2.15), overhead(.328, 2.7, 2.15), ...[.023, .432].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.9 })), { ...pair(.57, 1.25, .5, 1.5), wallAt: P.world(1.3, 3.9) }, { ...door(.703, white, .2), wallAt: P.world(3.6, 3.9) }, sash(.818, 1, null, .6, 1.4), { ...porch(.513, .772, 3.5, 'none', 0, { railing: true, colour: trim, deckColour: '#c9c4b8', stepAt: .72 }), wallAt: P.world(2.55, 3.9) }],
    planting: [bush(.922, 2.6, 2.4, '#b9bd86', 1.4)],
  }],
]);
P = lot(-1178.28, -276.31, 3.8859, 230.37, 21, [-1184.6, -274.6]);
picture(5470, 'Old Highway 190', [-1178.66, -245.07], [
  // Red-and-cream metal garage on a gravel yard: red roof, wainscot and trim, three tall white doors with dark lights along
  // the side, a half-glazed walk door, two gridded windows in the end.
  [77436322, {
    from: 'house', kind: 'garage', extra: { front: 3.8859, workshop: null }, parts: [P(-5, 5, -9.2, 9.2, 3.8, 5.7, 'gable', 'v')], style: steel('#e2dac7', '#c44d50', '#c44d50'),
    fit: { ...inside(base(.08)), ...shop, streetDetails: [side(P, 'right', 5.02, -9.2, 9.2, (g, f) => { const r = '#c44d50'; for (const c of [2.15, 6.1, 10.1]) { for (const u of [c - 1.68, c + 1.5]) g.quad(f, u, 0, .18, 3.28, .06, r); g.quad(f, c - 1.68, 3.1, 3.36, .18, .06, r); for (const k of [-.95, 0, .95]) g.quad(f, c + k - .3, 1.45, .6, .28, .1, '#3a4146', 'GLASS'); } for (const u of [0, f.L - .15]) g.quad(f, u, 0, .15, 3.7, .05, r); }), front(P, -5, 5, 9.22, (g, f) => { for (const u of [0, f.L - .15]) g.quad(f, u, 0, .15, 3.7, .05, '#c44d50'); })] },
    add: [boards('front', 0, 1, 0, 1, '#c44d50', 'metal'), boards('right', 0, .033, 0, 1, '#c44d50', 'metal'), boards('right', .201, .248, 0, 1, '#c44d50', 'metal'), boards('right', .416, .465, 0, 1, '#c44d50', 'metal'), boards('right', .633, 1, 0, 1, '#c44d50', 'metal'), boards('left', 0, 1, 0, 1, '#c44d50', 'metal'), ...[.117, .332, .549].map(v => overhead(v, 3, 3.1, 'right', '#e6e9ea')), door(.802, white, .05, 'right'), ...[.69, .32].map(u => grid(pair(u, .95, 1, 1), [2, 3])), { kind: 'lantern', u: .728, face: 'right', y: 2.8 }], driveway: { path: [P.world(5, 2), P.world(12, 3), P.world(20, 9)], widths: [12, 10, 5], material: 'gravel' },
  }],
]);
P = lot(1561.77, 1917.51, -1.6105, 238.09, 25, [1561.8, 1910]);
picture(5471, 'Saint Louis Avenue', [1531.03, 1924.06], [
  // Long low duplex in mottled tan brick, pictured in 2013: one wide brown hipped roof over a recessed centre with two dark
  // doors, bronze windows, golden round shrubs at the corners.
  [2287439639, {
    extra: { front: -1.6105 }, parts: [P(-10.1, 10.1, -6.1, 6, 2.4, 4.05, 'hip', 'u', roofed), ...rooms(P, 2.4, [-10, -5.2, -6.1, 5.4], [-5.24, 5.9, -6.1, 4.3], [5.86, 10, -6.1, 5.4])], style: brick('#9f8a79', '#87756a', '#54433b'),
    fit: { ...inside(base(.1)), streetDetails: [posts(P, [[-2.2, 5.6]], 0, 2.3, '#54433b', .1)] },
    add: [framed(pair(.095, 1.3, .7, 1.15), '#54433b'), { ...door(.273, '#2b2623', .1), wallAt: P.world(-4.55, 4.3) }, { ...framed(three(.403, 2.4, .7, 1.1), '#54433b'), wallAt: P.world(-1.95, 4.3) }, { ...framed(three(.62, 2.2, .7, 1.1), '#54433b'), wallAt: P.world(2.4, 4.3) }, { ...door(.765, '#2b2623', .1), wallAt: P.world(5.3, 4.3) }, framed(pair(.9, 1.3, .7, 1.15), '#54433b'), P.chimney(-4, 0, 4.4, '#54433b', .15, .15, 'metal')],
    entryWalk: P.walk(5.3, 5), planting: [bush(.01, 1.5, 1.2, '#b59a4c', 1), bush(.98, 1.7, 1.4, '#a9974c', 1)],
  }],
]);
P = lot(1487.94, 1915.72, .0983, 237.2, 37.5, [1487.9, 1915.7]);
picture(5472, 'Saint Louis Avenue', [1531.03, 1924.06], [
  // The long open shelter by the ball field: a flat brown roof on two rows of thin brown posts, a low board back.
  [2298885232, {
    extra: { front: .0983 }, from: 'house', kind: 'shed', parts: [P(-12.4, 12.4, -1.9, 1.9, 3.4, 3.5, 'flat', 'u', roofed)], style: { wall: 'wood', wallColour: '#6d4d3d', roofColour: '#7d6557', trim: '#6d4d3d' }, maxDistance: 42, fit: { ...inside(base(.05)), ...shop, streetDetails: [posts(P, [-12.2, -10.5, -8.7, -7, -5.2, -3.5, -1.7, 0, 1.7, 3.5, 5.2, 7, 8.7, 10.5, 12.2].flatMap(u => [[u, 1.75], [u, -1.75]]), 0, 3.4, '#6d4d3d', .13)] },
    add: [],
  }],
]);
P = lot(4780.85, 3759.15, -.0094, 227.58, 26.5, [4780.9, 3759.2]);
picture(5474, 'Chicago-Kansas City Expressway', [4774.04, 3728.88], [
  // Taupe display home still up on its blocks: maroon shutters, white door at the head of a raw timber stair, grey roof, a dark
  // gap under the skirting.
  [2364579889, {
    kind: 'house', from: 'commercial', parts: [P(-7.4, 7.4, -4.7, 4.7, 3.55, 4.6, 'gable', 'u')], style: siding('#a89f92', '#8d8c8b', trim), fit: inside(P.raise(1.05, '#2c2a28', 'wood')),
    add: [...[.27, .895].map(u => shut(sash(u, .9, null, .75, 1.4), '#6e2f33')), shut(pair(.514, 1.95, .75, 1.4), '#6e2f33'), door(.723, white, .8), { ...porch(.655, .797, 1.5, 'none', 0, { railing: true, colour: '#9c8567', deckColour: '#9c8567', stepAt: .8 }) }, { kind: 'lantern', u: .672, face: 'front', y: 1.9 }],
  }],
]);
empty(2513145065, 5474, 'open gravel behind the display homes where the map had a T-shaped building', [4769.6, 3775.2]);
P = lot(-1100.77, 1892.55, -.0067, 218.8, 30.75, [-1102.6, 1893.3]);
picture(5475, 'Clay Street', [-1090.67, 1857.36], [
  // Long cream board-and-batten ranch behind a maple: dark roof and shutters, a four-light window by the drive, a stone planter
  // wall round the front step, a dark gate where the garage steps back.
  [1515344001, {
    parts: [P(-11.1, 6.04, -5.8, 5.5, 2.75, 4.95, 'gable', 'u'), P(6, 11.1, -5.6, 1.2, 2.7, 4, 'gable', 'u')], style: { wall: 'wood', wallColour: '#ddd4c1', roofColour: '#676a72', trim: '#d9d0bd' }, driveway: { path: [P.world(-13.2, -1), P.world(-13.2, 12), P.world(-11, 30)], widths: [3.6, 4, 4.4], material: 'asphalt' },
    fit: { ...inside(base(.15)), streetDetails: [front(P, -11.1, 6, 5.52, (g, f) => { for (let u = .25; u < f.L; u += .55) if ((u < 1 || u > 4.1) && (u < 8.2 || u > 10.6) && (u < 11.6 || u > 13.6)) g.quad(f, u, .1, .05, 2.55, .025, '#c3b9a4'); g.quad(f, 0, 2.62, f.L, .16, .06, '#4c423b'); g.box(f, 7.1, 0, 3.6, .65, 2, .35, '#93714f', 'STONE', { back: true }); g.box(f, 10.7, 0, 2.5, .95, 2, .35, '#93714f', 'STONE', { back: true }); g.box(f, 12.85, 0, .35, .95, 1.65, 1.65, '#93714f', 'STONE', { back: true }); })] },
    add: [{ ...glass('front', .113, 2.6, 1.05, 1.05, trim, [4, 1]), shutters: '#3a3b40' }, door(.428, '#5a4033', .15), sash(.374, .6, null, .9, 1.2), shut(three(.568, 1.75, .95, 1.15), '#3a3b40'), stoop(.392, .509, 1.5), boards('front', .892, 1, 0, 2.1, '#3f3d3e', 'wood', { projection: .04 }), P.chimney(3.4, -1.5, 5.7, '#a7a9aa', .4, .4, 'metal')],
    planting: [{ kind: 'lamp-post', u: .032, out: 1.4 }, bush(.122, 2.6, .4, '#6f8d49', .8), bush(.257, 2.2, .4, '#7f9b57', .8), bush(.338, 1, .9, '#a4b05a', 1.6), bush(.631, 1.3, 1.1, '#a9b56a', 1.8)],
  }],
]);

// ================================================= Mobile-home sales lot, Highway 36

P = lot(4756.32, 3759.69, -.0206, 227.92, 20, [4756.3, 3759.7]);
picture(5326, 'Chicago-Kansas City Expressway', [4745.95, 3729.58], [
  // Navy display home on its blocks beside the taupe one: blue shutters, a triple window, a white door and a raw timber stair
  // hung with bunting, taupe siding on the end gable.
  [2382083236, {
    kind: 'house', from: 'commercial', extra: { front: -.0206, ...P.outline([-7.4, -4.3], [9.6, -4.3], [9.6, 4.5], [-7.4, 4.5]) }, parts: [P(-7.4, 9.6, -4.3, 4.5, 3.75, 5.3, 'gable', 'u')], style: siding('#444a50', '#8b8a84', '#dcddd8'), fit: { ...inside(P.raise(1.05, '#2c2a28', 'wood')), blankFaces: ['left'], streetDetails: [front(P, 3.3, 5.6, 6.1, bunting), side(P, 'left', -7.42, -4.3, 4.5, (g, f) => { peakFace(3.62, 5.16, '#a89f92')(g, f); g.quad(f, 3.4, 1.1, .95, 2.1, .06, '#dcdcd6'); g.quad(f, 3.48, 1.14, .79, 2, .08, '#eeeeea'); })] },
    add: [boards('left', 0, 1, 0, 2.6, '#a89f92', 'siding'), ...[.076, .265].map(u => shut(sash(u, .85, null, .9, 1.4), '#2c3f5e')), { ...three(.544, 2.85, .9, 1.4), shutters: '#2c3f5e' }, door(.715, white, .85), shut(pair(.871, 1.75, .9, 1.4), '#2c3f5e'), { ...porch(.629, .765, 1.6, 'none', 0, { railing: true, colour: '#9c8567', deckColour: '#9c8567', stepAt: .5 }) }],
  }, 5474],
]);
P = lot(4731.41, 3762.72, -.0206, 228.35, 20, [4731.7, 3763.2]);
picture(5326, 'Chicago-Kansas City Expressway', [4745.95, 3729.58], [
  // White display home with black shutters and a charcoal roof, a wide timber deck with bunting at the black door, and the
  // dealer's tall double sign on a black post in front.
  [2354345650, {
    kind: 'house', from: 'commercial', extra: { front: -.0206, ...P.outline([-7.4, -4.2], [11.4, -4.2], [11.4, 4.5], [-7.4, 4.5]) }, parts: [P(-7.4, 11.4, -4.2, 4.5, 3.6, 5.2, 'gable', 'u')], style: siding('#eceeee', '#5d5b5e', '#2f2f31'), fit: { ...inside(P.raise(.9, '#2c2a28', 'wood')), blankFaces: ['left'], streetDetails: [front(P, 1.2, 4.6, 6.7, bunting), side(P, 'left', -7.42, -4.2, 4.5, (g, f) => { g.quad(f, .75, .95, .95, 2.1, .03, '#c9cbcb'); g.quad(f, .82, .98, .81, 2.02, .05, '#e9ebeb'); }), front(P, -5.2, -3, 6.4, (g, f) => {
      const k = '#1f2733'; g.box(f, .95, 0, .28, 3.9, 0, .28, k, 'METAL', { back: true }); g.box(f, .35, 3.9, 1.5, 2.9, .1, .45, k, 'METAL', { back: true, bottom: true }); g.quad(f, .43, 5.1, 1.34, 1.6, .12, '#e6e2d8'); g.label(f, .5, 5.75, 1.2, .5, .14, 'Keehler', '#8a5f48'); g.quad(f, .62, 5.5, .95, .1, .13, '#8a5f48'); g.quad(f, .43, 4.55, 1.34, .48, .12, '#27382f'); g.label(f, .47, 4.62, 1.26, .34, .14, 'HOMESALES', '#cfe0c8'); g.quad(f, .43, 3.98, 1.34, .5, .12, '#c49a72'); })] },
    add: [ ...[.106, .309].map(u => shut(sash(u, .95, null, .85, 1.35), '#232527')), door(.487, '#2a2f2c', .5), shut(pair(.625, 1.55, .85, 1.35), '#232527'), ...[.835, .941].map(u => shut(sash(u, .95, null, .85, 1.35), '#232527')), { ...porch(.452, .644, 2.2, 'none', 0, { railing: true, colour: '#9c8567', deckColour: '#9c8567', stepAt: .55 }) }, { kind: 'lantern', u: .532, face: 'front', y: 2.1 }],
  }],
]);

// ================================================= Midwest Quality Gloves

P = lot(760.5, 3232.4, 1.5708, 232.26, 20, [746.6, 3224.4]);
picture(5477, 'South Brunswick Street', [808.3, 3225.36], [
  // The glove company's long pale-grey ribbed-metal warehouse on a shallow gable: four black-sealed dock doors above a raised
  // concrete base, two louvres, the red hand and MIDWEST lettering, a grey side door on a railed concrete ramp.
  [1045310295, {
    parts: [P(-33.7, 33.7, -22.4, 22.4, 8.9, 10.4, 'gable', 'v')], style: steel('#d5d3cc', '#d9d9d5', '#c9c6bd'), maxDistance: 55, extra: { workshop: null },
    fit: { ...inside(P.raise(1, '#aeaca5', 'weathered-concrete')), ...shop, streetDetails: [front(P, -20, 12, 22.75, (g, f) => {
      const k = '#242527', o = u => u + 20; for (const c of [-4.2, -.5, 3.2, 6.9]) { for (const u of [c - 1.5, c + 1.1]) g.box(f, o(u), 1, .4, 3.4, .5, .5, k, 'PLAIN'); g.box(f, o(c - 1.5), 4.15, 3, .5, .6, .6, k, 'PLAIN', { bottom: true }); g.quad(f, o(c - .2), 4.32, .4, .18, .62, '#d9d9d5'); g.box(f, o(c - 1.1), .72, 2.2, .3, .25, .25, '#3a3b3d', 'METAL', { bottom: true }); g.box(f, o(c - 1.2), -.8, 2.4, 1.8, .06, .4, '#9f9d96', 'CONCRETE'); g.quad(f, o(c - 1.1), 1, 2.2, 3.16, .04, '#eceded'); for (let y = 1.4; y < 4.1; y += .45) g.quad(f, o(c - 1.1), y, 2.2, .025, .05, '#c4c7c8'); }
      for (const [u, y, w, h] of [[-5.75, 7.4, 1.3, 1.1], [7.2, 7.4, 1.2, 1.3]]) { g.quad(f, o(u), y, w, h, .05, '#8d8d8a'); for (let q = .12; q < h; q += .2) g.quad(f, o(u) + .05, y + q, w - .1, .07, .07, '#6a6a68'); }
      const r = '#b3252b'; for (const [u, y, h] of [[-.15, 8.75, .85], [.28, 8.85, 1], [.7, 8.85, 1], [1.12, 8.75, .85]]) g.quad(f, o(u), y, .36, h, .05, r); g.face([f.p(o(-.15), 8.8, .05), f.p(o(0), 8, .05), f.p(o(.4), 7.8, .05), f.p(o(1), 7.9, .05), f.p(o(1.48), 8.8, .05)], r, 'PLAIN', f.n); g.face([f.p(o(-.15), 8.8, .05), f.p(o(-.6), 8.45, .05), f.p(o(-.5), 8.1, .05), f.p(o(0), 8, .05)], r, 'PLAIN', f.n);
      g.label(f, o(.75), 7.75, 1.9, .85, .09, 'MID', k); g.label(f, o(.05), 6.85, 2.9, .95, .09, 'WEST', k); g.quad(f, o(.1), 6.76, 2.8, .05, .08, k); g.label(f, o(.1), 6.42, 2.8, .32, .08, 'QUALITY GLOVES, INC.', k);
      for (const u of [-2.1, 5.2]) g.box(f, o(u), 6.6, .55, .28, .35, .35, '#e7e5dd', 'PLAIN', { bottom: true });
      const c = '#b7b5ad', m = '#a3a5a6'; g.box(f, o(-9), 0, 2.6, 1, 2.4, 2.4, c, 'CONCRETE'); g.face([f.p(o(-17), 0, 2.4), f.p(o(-9), 0, 2.4), f.p(o(-9), 1, 2.4)], c, 'CONCRETE', f.n); g.face([f.p(o(-17), .01, 2.4), f.p(o(-9), 1, 2.4), f.p(o(-9), 1, .9), f.p(o(-17), .01, .9)], '#c6c4bc', 'CONCRETE'); for (const [u, y] of [[-14, .37], [-11.5, .7], [-9, 1], [-6.45, 1]]) g.box(f, o(u), y, .06, 1, 2.4, .06, m, 'METAL', { back: true }); for (const h of [.5, .95]) { g.face([f.p(o(-14), .37 + h, 2.4), f.p(o(-9), 1 + h, 2.4), f.p(o(-9), 1.05 + h, 2.4), f.p(o(-14), .42 + h, 2.4)], m, 'METAL', f.n); g.quad(f, o(-9), 1 + h, 2.6, .05, 2.4, m); } })] },
    add: [...[.438, .493, .547, .602].map(u => overhead(u, 2.25, 2.95, 'front', '#e6e8e8')), man(.393, 'front', '#8d9092'), { kind: 'lantern', u: .144, face: 'front', y: 5.4 }, { kind: 'service-meter', face: 'front', u: .307 }],
  }],
]);

// ================================================= 3rd Street and Vine Street

P = lot(-908.04, 2142.81, 3.1254, 229.66, 32, [-905.6, 2145.3]);
picture(5478, '3rd Street', [-885.35, 2181.43], [
  // Tan-orange brick ranch with a bright blue shingled front gable: matching shutters round the broad windows, a brick planter
  // wall across the recessed entry, single white garage door, low brick chimney.
  [882363865, {
    parts: [P(-9, 9, -5, 5, 3, 5.35, 'gable', 'u', roofed), P(-7.7, -.5, 0, 5.05, 3, 4.95, 'gable', 'v', roofed), ...rooms(P, 3, [-9, -.7, -5, 5], [-.74, 4.7, -5, 3.6], [4.66, 9, -5, 5])], style: brick('#b27b56', '#9b9a9b', '#d9d7d0'), maxDistance: 47, driveway: P.gravel(7.2, 5, 4, 26),
    fit: { ...inside(base(.1)), streetDetails: [front(P, -7.7, -.5, 5.08, (g, f) => { peakFace(3.05, 4.9, '#2c4a94')(g, f); for (let y = 3.35; y < 4.7; y += .3) { const h = (4.9 - y) / 1.85 * 3.6; g.quad(f, 3.6 - h, y, h * 2, .03, .02, '#1f3873'); } }), front(P, -1.1, 4.4, 5.9, (g, f) => { g.box(f, 0, 0, 1.1, .9, -.9, .3, '#a4573f', 'BRICK', { back: true }); g.box(f, 1.6, 0, 3.9, .95, 0, .3, '#a4573f', 'BRICK', { back: true }); g.box(f, 1.55, .95, 4, .07, .04, .38, '#c98f76', 'BRICK', { back: true }); g.box(f, 5.2, 0, .3, .95, -.3, 1.4, '#a4573f', 'BRICK', { back: true }); for (const u of [1.9, 2.7, 4.6]) g.box(f, u, 1, .22, .3, -.05, .22, '#c4703f', 'PLAIN', { back: true }); })] },
    add: [{ ...glass('front', .271, 2.9, .95, 1.6, trim, [3, 1]), shutters: '#2c4a94' }, { ...door(.491, '#24304a', .2), wallAt: P.world(-.15, 3.6) }, { ...glass('front', .631, 2.9, 1, 1.6, trim, [3, 1]), shutters: '#2c4a94', wallAt: P.world(2.35, 3.6) }, overhead(.896, 2.6, 2.1), shut(sash(.8, .9, null, 1, 1.3, 'left'), '#2c4a94'), sash(.4, .9, null, 1, 1.3, 'left'), ...[.3, .7].map(v => sash(v, .9, null, 1.2, 1.1, 'right')), P.chimney(-.6, -.6, 5.75, '#9a5f48', 1.5, .7), drain(.991)],
  }],
]);
P = lot(-884.16, 2143.07, 3.1703, 230.19, 31.25, [-883.2, 2143.5]);
picture(5478, '3rd Street', [-885.35, 2181.43], [
  // Tan-orange brick house with a brown hipped roof: a white pediment over the triple window and its broad white shutters, a
  // tall square brick chimney in front of the ridge, and a white gabled carport standing forward at the left.
  [865786372, {
    extra: { front: 3.1703, ...P.outline([-4.9, -3.9], [10.6, -3.9], [10.6, 3.9], [-2.3, 3.9], [-2.3, 8.6], [-7.7, 8.6], [-7.7, 3.6], [-4.9, 3.6]) }, parts: [P(-4.9, 10.6, -3.9, 3.9, 3.25, 5.2, 'hip', 'u', roofed), P(1.7, 6.3, 1, 4.1, 3.25, 4.5, 'gable', 'v', roofed), P(-7.7, -2.3, 3.6, 8.6, 2.25, 3.4, 'gable', 'v', roofed), ...rooms(P, 3.25, [-4.8, -1.8, -3.9, 3.8], [-1.84, 1.6, -3.9, 2.9], [1.56, 10.5, -3.9, 3.8])], style: brick('#b27b56', '#8d6a5d', trim), driveway: P.drive(-5, 8.6, 5.6, 24),
    fit: { ...inside(base(.35)), streetDetails: [front(P, 1.7, 6.3, 4.12, peakFace(3.3, 4.4, '#eceeed')), posts(P, [[-7.55, 8.5], [-2.45, 8.5], [-7.55, 6], [-2.45, 6], [-7.55, 3.8]], -.2, 2.2, trim, .16), front(P, -7.7, -2.3, 8.62, (g, f) => { peakFace(2.2, 3.3, '#eceeed')(g, f); for (const [a, b] of [[.15, .5], [f.L - .15, f.L - .5]]) g.face([f.p(a, 1.8, -.05), f.p(b, 2.2, -.05), f.p(a, 2.2, -.05)], trim, 'PLAIN', f.n); }), side(P, 'left', -7.6, 3.65, 8.3, (g, f) => g.box(f, 0, 0, f.L, 2.2, 0, .08, '#e4e5e2', 'SIDING', { back: true })), front(P, -7.55, -2.45, 3.75, (g, f) => { g.quad(f, 0, 0, f.L, 2.2, .02, '#5d5148', 'PLAIN'); }), front(P, 1.35, 2.05, 4.35, (g, f) => { g.box(f, 0, 0, .75, 5.85, 0, .7, '#b27b56', 'BRICK', { back: true }); g.box(f, -.06, 5.85, .87, .12, .06, .82, '#a5a099', 'CONCRETE', { back: true, bottom: true }); }), front(P, -1.9, 1.3, 4.4, (g, f) => { g.box(f, 0, 0, f.L, .62, 0, 1.6, '#a9694f', 'BRICK'); g.box(f, .9, 0, 1.7, .32, .4, .4, '#a9694f', 'BRICK'); })] },
    add: [{ ...door(.33, white, .3), wallAt: P.world(.25, 2.9) }, { ...glass('front', .378, .3, .6, 1.4, trim), wallAt: P.world(.98, 2.9) }, { ...three(.588, 2.5, 1.15, 1.25), shutters: '#f2f2ee' }, pair(.928, 1.45, 1, 1.35), sash(.364, .9, null, 1, 1.3, 'right'), drain(.993)],
    planting: [...[.484, .575, .68, .81, .915].map(u => bush(u, .9, .6, '#c0586a', .9))],
  }],
]);
P = lot(-1425.27, 1545.12, 3.086, 221.5, 28.25, [-1424.5, 1545.7]);
picture(5479, 'West Calhoun Street', [-1428.31, 1573.34], [
  // Cream-tan split level: a two-storey hipped block with paired maroon-shuttered sashes over two garage doors, a lower gabled
  // wing with a triple window, red brick steps to the double-shuttered white entry, brick chimney at the join.
  [1622102053, {
    storeys: 2, extra: { front: 3.086, ...P.outline([-10, -5.6], [10.2, -5.6], [10.2, 3.6], [-2.9, 3.6], [-2.9, 5.6], [-10, 5.6]) }, parts: [P(-10, -2.9, -5.6, 5.6, 4.35, 5.7, 'hip', 'u'), P(-2.94, 10.2, -5.6, 3.6, 2.85, 4.85, 'gable', 'u')], style: siding('#d8cdb8', '#6e655f', '#dcd2bf'), driveway: P.drive(-6.4, 5.6, 7, 23),
    fit: { ...inside(base(.1)), streetDetails: [front(P, 1.1, 5, 5.6, (g, f) => { for (let i = 0; i < 4; i++) g.box(f, i * .12, 0, 3.9 - i * .24, .2 + i * .2, -i * .38, .6, '#a5553f', 'BRICK'); g.box(f, .5, 0, 2.9, .82, -1.4, .6, '#a5553f', 'BRICK'); })] },
    add: [...[.092, .255].map(u => overhead(u, 2.75, 2.1, 'front', '#ded5c4', { windows: 4 })), ...[.04, .121, .2, .28].map(u => shut(sash(u, .8, null, 2.55, 1.3), '#4f2a2a')), { kind: 'lantern', u: .334, face: 'front', y: 1.75 }, boards('front', .351, .545, 0, .7, '#9c8370', 'brick', { projection: .06 }), { ...glass('front', .436, 2.75, .95, 1.4, trim, [3, 1]), shutters: '#4f2a2a' }, { ...shut(door(.614, white, .7), '#4f2a2a') }, boards('front', .554, .582, .6, 2.6, '#4f2a2a', 'wood', { projection: .05 }), boards('front', .646, .673, .6, 2.6, '#4f2a2a', 'wood', { projection: .05 }), pair(.832, 1.8, 1, 1.3), P.chimney(-3.4, -.6, 6.3, '#a77d5f', .8, .7)],
    planting: [bush(.376, 1, .7, '#5d3b3b', .9), bush(.465, 1.4, .7, '#7f9b57', 1), bush(.762, 1.6, 1.1, '#5f7d3f', 1.2)],
  }],
]);
picture(5479, 'West Calhoun Street', [-1428.31, 1573.34], [], [
  [1600030205, siding('#e4e5e1', '#77767a', trim), { roofType: 'gable' }],
]);
P = lot(1213.3, 1419.65, 3.1318, 238.55, 18.75, [1213.3, 1419.7]);
picture(5480, 'Commercial Street', [1208.26, 1458.88], [
  // Small pale-blue house at the end of Commercial Street: rust-red shutters, a little gabled hood on brackets over the dark
  // glazed door, and a lower garage joined on with a brown-trimmed white door.
  [42580958, {
    parts: [P(-6.5, 2.2, -3.7, 3.7, 3.05, 4.75, 'gable', 'u'), P(2.16, 6.5, -3.6, 3.7, 2.55, 4.05, 'gable', 'u')], style: siding('#cbd5de', '#6f727a', '#dfe5ea'), maxDistance: 42,
    fit: { ...inside(base(.35)), streetDetails: [front(P, -3, -1, 3.72, (g, f) => { for (const s of [0, 2]) g.face([f.p(s, 2.72, 0), f.p(s, 2.72, .8), f.p(1, 3.35, .8), f.p(1, 3.35, 0)], '#6f727a', 'SHINGLE'); g.face([f.p(.05, 2.72, .78), f.p(1.95, 2.72, .78), f.p(1, 3.3, .78)], '#dfe5ea', 'PLAIN', f.n); for (const u of [.15, 1.75]) g.face([f.p(u, 2, .02), f.p(u + .08, 2, .02), f.p(u + .08, 2.7, .7), f.p(u, 2.7, .7)], '#dfe5ea', 'PLAIN'); })] },
    add: [shut(framed(pair(.142, 1.75, .95, 1.5), '#e6eaee'), '#74342a'), door(.338, '#3a4148', .15), shut(framed(pair(.527, 1.45, 1.35, 1.1), '#e6eaee'), '#74342a'), { ...overhead(.842, 2.35, 1.95, 'front', '#e9ecee'), frame: '#5a3d36' }, stoop(.277, .4, 1), { kind: 'service-meter', face: 'left', u: .635 }],
    planting: [bush(.962, .8, .5, '#8f4a3f', .5)],
  }],
]);

// ================================================= Primrose Lane, Manor Drive and the south end

P = lot(-521.65, 221.3, 1.596, 232.98, 21.75, [-520.6, 221.3]);
picture(5482, 'Lambert Drive', [-557.31, 196.9], [
  // Pale-grey lap ranch on a corner under dark hipped roofs, seen from behind: a screened porch on a half wall with its own hip,
  // small high windows on the end wall, a low brick foundation.
  [391, {
    parts: [P(-11.6, 11.7, -3.4, 6.7, 2.9, 5, 'hip', 'u', roofed), P(-.6, 5.6, -7, -1, 2.85, 4.1, 'hip', 'v', roofed), ...rooms(P, 2.9, [-11.5, 11.6, -3.4, 6.7])], style: siding('#c9d1d8', '#4b4e57', trim),
    fit: { ...inside(P.raise(.35, '#a3694f', 'brick')), streetDetails: [side(P, 'right', 5.62, -7, -3.4, screen), side(P, 'left', -.62, -7, -3.4, screen), front(P, 5.6, -.6, -7.02, screen)] },
    add: [sash(.208, .8, null, 1.35, .75, 'right'), sash(.832, .8, null, 1.35, .95, 'right'), drain(.545, 'right'), door(.524, white, .1), pair(.325, 1.9, .8, 1.3), pair(.714, 1.9, .8, 1.3), sash(.126, 1, null, .9, 1.2), sash(.887, 1, null, .9, 1.2)],
  }],
]);
P = lot(-598.25, 177.9, 1.771, 226.68, 19.25, [-592.2, 181.4]);
picture(5483, 'Lambert Drive', [-557.31, 196.9], [
  // Mottled tan-brick ranch under one big plain grey hipped roof: a long recessed porch faced in dark boards, dark sashes, tall
  // clipped hedges all along the front. The back and west end are cream boards over a tall white block basement (5960).
  [378, {
    parts: [P(-10.3, 10.4, -6.4, 6.4, 2.75, 6, 'hip', 'u', roofed), ...rooms(P, 2.75, [-9.8, -2.9, -6.4, 6.1], [-2.94, 5.9, -6.4, 4.6], [5.86, 9.9, -6.4, 6.1])], style: brick('#a08673', '#8f8f93', '#6e6156'), maxDistance: 47,
    fit: { ...inside({ ...base(2.2, '#dcdad2', 'stone'), floor: 226.9 }), streetDetails: [posts(P, [[1, 6.1], [3.9, 6.1]], 0, 2.7, '#d9d3c7', .12), front(P, -2.9, 5.86, 4.64, (g, f) => { for (const [a, b] of [[0, 3.05], [4.9, 6.2]]) g.quad(f, a, .1, b - a, 2.6, .02, '#5a463d', 'WOOD'); })] },
    add: [boards('back', 0, 1, -.05, 2.65, '#ddd7c6', 'wood'), boards('left', 0, 1, -.05, 2.65, '#ddd7c6', 'wood'), shut(sash(.79, .9, null, .95, 1.2, 'back'), '#3b3a38'), glass('back', .81, .95, -1.75, 1.1, trim), glass('back', .907, .9, -2.2, 1.95, trim), sash(.3, .9, null, .95, 1.2, 'back'), ...[.14, .36].map(v => shut(sash(v, .9, null, .95, 1.2, 'left'), '#3b3a38')), framed(pair(.213, 1.9, .85, 1.4), '#5d4c41'), { kind: 'cladding', face: 'front', u: [.114, .145], y: [.4, 1.9], material: 'wood', colour: '#4c3f39', projection: .05 }, { ...framed(pair(.553, 1.6, .85, 1.4), '#5d4c41'), wallAt: P.world(1.1, 4.6) }, { ...door(.731, '#33302e', .05), wallAt: P.world(4.6, 4.6) }, framed(pair(.893, 1.6, .85, 1.4), '#5d4c41')],
    planting: [{ kind: 'hedge', u: .071, w: 2.6, h: 1.3, out: 1, colour: '#3f4d38' }, { kind: 'hedge', u: .497, w: 6.2, h: 1.45, out: 1, colour: '#3a4836' }, { kind: 'hedge', u: .904, w: 4, h: 1.2, out: 1, colour: '#3a4836' }], entryWalk: P.walk(4.6, 4.6),
  }],
]);
P = lot(-887.4, -1411.3, 4.2684, 235.01, 29.5, [-890.4, -1409.5]);
picture(5484, 'Liv 237', [-903.98, -1374.26], [
  // White-painted brick ranch on a country lot: dark brown garage door at the left with clipped corners, a shaded porch with
  // wall plaques, black shutters and a white French door, low stone edging and dwarf conifers.
  [17, {
    parts: [P(-9, 9, -4.5, 4.6, 2.75, 4.35, 'gable', 'u', roofed), ...rooms(P, 2.75, [-9, -5.2, -4.5, 4.5], [-5.24, 1.4, -4.5, 3.2], [1.36, 9, -4.5, 4.5])], style: brick('#e5e4de', '#86786c', '#e9e8e2'), maxDistance: 42,
    fit: { ...inside(base(.3)), streetDetails: [front(P, -5.2, 1.4, 3.24, (g, f) => { for (const [u, y] of [[.7, 1.6], [.95, 1.95], [.7, 2.3], [1.2, 1.6], [1.2, 2.3], [1.45, 1.95]]) g.quad(f, u, y, .17, .24, .04, '#4a4038'); }), front(P, -5.8, 2.6, 5.6, (g, f) => { for (let i = 0; i < 9; i++) g.box(f, i * .95, 0, .85, .22 + (i % 3) * .05, (i % 2) * .15, .4, '#b3a48d', 'STONE', { back: true }); }), posts(P, [[-5, 4.45], [1.2, 4.45]], .1, 2.7, '#e9e8e2', .14)] },
    add: [overhead(.094, 2.7, 2.2, 'front', '#4a332c'), { ...shut(pair(.339, 1.5, .6, 1.4), '#232325'), wallAt: P.world(-2.9, 3.2) }, { ...door(.483, white, .1), wallAt: P.world(-.3, 3.2) }, shut(pair(.772, 1.6, .7, 1.4), '#232325'), { ...stoop(.244, .567, 1.2), wallAt: P.world(-2, 3.2) }, sash(.5, .9, null, .8, 1.2, 'right')],
    planting: [{ kind: 'cone', u: .406, w: .95, h: 1.5, colour: '#5d7a3c', out: 1.4 }, { kind: 'cone', u: .017, w: 1, h: 1.5, colour: '#4a6b33', out: 1.2 }, { kind: 'cone', u: .167, w: 1.1, h: 1.3, colour: '#5d7a3c', out: 1.2 }, bush(.222, 1.4, .5, '#8aa35f', 1.4), bush(.867, 2, .8, '#6f8d49', 1)],
  }],
]);
P = lot(-938.35, -1347.05, 1.56, 235.79, 44.25, [-936.6, -1342.9]);
picture(5485, 'Liv 237', [-903.98, -1374.26], [
  // Long white ranch and joined garage on a gravel drive: black shutters, a white-railed deck with a small glazed porch, brick
  // edging, two white garage doors, a side door in the gable end.
  [23, {
    parts: [P(-12.7, 3.7, -4.4, 4, 2.65, 3.75, 'gable', 'u'), P(3.66, 12.7, -4.4, 4.4, 2.75, 4.05, 'gable', 'u')], style: siding('#e6e8e6', '#86878a', trim), maxDistance: 46,
    fit: { ...inside(base(.2)) },
    add: [...[.083, .453, .567].map(u => shut(sash(u, .9, null, .7, 1.4), '#232527')), pair(.209, 2, .8, 1.2), sash(.283, .8, null, .8, 1.2), door(.358, white, .4), overhead(.76, 2.6, 2.15), overhead(.909, 2.6, 2.15, 'front', '#33363a'), ...[.681, .98].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.9 })), man(.727, 'right', '#eceeec'), { ...porch(.157, .402, 2, 'none', 0, { railing: true, colour: trim, deckColour: '#c9cac4', stepAt: .93 }) }, drain(.634), drain(.994)],
    planting: [bush(.13, 1.6, 1, '#4f6b33', .9), bush(.264, 4.4, .6, '#6f8d49', 2.6), bush(.488, 1, .9, '#6b4a45', .8), bush(.539, 1.1, .9, '#6b4a45', .8), bush(.61, .9, .5, '#b06a5a', .8)], driveway: { path: [P.world(8, 4.4), P.world(8.6, 12), P.world(14, 24)], widths: [8.6, 9, 5], material: 'gravel' },
  }],
]);
P = lot(-872.08, 1724.84, 3.1333, 225.06, 34.5, [-875.8, 1726.4]);
picture(5486, 'Jackson Street', [-840.67, 1760.88], [
  // Red-brown brick house, photographed in 2013, a broad front gable with a round louvre over three sashes in pale shutters, a
  // long low wing with a deep dark porch, weathered grey-brown shingles, a wide brick chimney.
  [441795799, {
    extra: { front: 3.1333 }, parts: [P(-1.9, 8.4, -1.9, 9.1, 2.5, 4.75, 'gable', 'v'), P(-8.5, -1.86, -1.7, 9, 2.45, 4.4, 'gable', 'u', roofed), ...rooms(P, 2.45, [-8.5, -1.86, -1.7, 6.8]), P(-6.4, .9, -9.2, -1.66, 2.45, 4, 'gable', 'v')], style: brick('#8d5140', '#857669', '#5f5148'), maxDistance: 49,
    fit: { ...inside(base(.12)), streetDetails: [posts(P, [[-8.3, 8.8], [-5.3, 8.8], [-2.4, 8.8]], 0, 2.4, '#4c3b33', .16), front(P, -1.9, 8.4, 9.12, (g, f) => { disc(g, f, 5.15, 3.75, .32, .04, '#5f5148'); disc(g, f, 5.15, 3.75, .24, .06, '#2c2623'); })] },
    add: [...[.526, .686, .84].map(u => shut(sash(u, .95, null, .5, 1.55), '#c9c4b8')), { ...door(.313, '#2f4a45', .05), wallAt: P.world(-3.2, 6.8) }, { ...pair(.135, 1.8, .6, 1.4), wallAt: P.world(-6.2, 6.8) }, ...[.115, .246, .388].map(v => sash(v, .75, null, .75, 1.3, 'right')), P.chimney(1.2, 1.2, 5.2, '#94604c', 1.7, .8)],
    planting: [bush(.597, 2, 1.1, '#2f4128', 1), bush(.893, 1.8, 1.3, '#334a2c', 1), { kind: 'hedge', u: .739, w: 11, h: 1.2, out: 9, colour: '#6d7440' }],
  }],
]);

// ================================================= South Washington, Graves Street and the industrial park

picture(5490, 'Waterworks Road', [-149.76, 2630.32], [], [
  [454731337, brick('#a5604a', '#d9d9d4', '#d5d1c6'), { roofType: 'flat' }],
]);
P = lot(123.09, 3509.81, 4.7038, 223.06, 18.5, [125.3, 3511.1]);
picture(5491, 'Graves Street', [102.29, 3577.16], [
  // Windowless back building below the road bank: tan ribbed metal, a white roof climbing in one slope away from the street,
  // rust-red corner and rake trim.
  [955693207, {
    parts: [P(-17.5, 17.5, -7.4, 7.3, 3.5, 5.6, 'gable', 'u', { ridgeAt: P.world(0, -6.95), eaves: [5.4, 3.5] })], style: steel('#dccbb8', '#eeeeea', '#a3594a'), maxDistance: 58, extra: { workshop: null }, fit: { ...inside(base(.08)), ...shop, streetDetails: [side(P, 'right', 17.52, -7.4, 7.3, (g, f) => { for (const [u, h] of [[0, 3.4], [f.L - .18, 5.3]]) g.quad(f, u, 0, .18, h, .05, '#a3594a'); }), front(P, -17.5, 17.5, 7.32, (g, f) => { g.quad(f, f.L - .18, 0, .18, 3.4, .05, '#a3594a'); g.quad(f, 0, 3.3, f.L, .2, .05, '#a3594a'); })] },
    add: [{ kind: 'service-meter', face: 'right', u: .701 }],
  }],
]);
P = lot(133.52, 3603.61, 4.5249, 222.85, 29, [133.5, 3603.6]);
picture(5492, 'Graves Street', [102.29, 3577.16], [
  // The station's little blue car wash: tan see-through panels in bright blue frames, a pale panelled roof with blue ribs that
  // runs lower over the pump room, a drive-through opening under a CAR WASH sign, a black roof vent.
  [471776637, {
    kind: 'garage', from: 'house', parts: [P(-6.9, -.6, -3.7, 3.7, 2.9, 4.75, 'gable', 'u', { ridgeAt: P.world(-3, -.7), eaves: [3.4, 2.45] }), P(-.64, 6.9, -3.7, 2, 3.4, 4.75, 'gable', 'u', { ridgeAt: P.world(3, -.7), eaves: [3.4, 3.4] })], style: steel('#2f6db0', '#dedfd6', '#2250b4'), maxDistance: 45, extra: { front: 4.5249, workshop: null },
    fit: { ...inside(base(.06)), ...shop, streetDetails: [front(P, -6.9, -.6, 3.72, (g, f) => { for (let i = 0; i < 4; i++) g.quad(f, .1 + i * 1.56, .15, 1.42, 2.15, .03, '#8b8440', 'GLASS'); for (let i = 0; i < 5; i++) g.quad(f, i * 1.55, 0, .12, 2.4, .05, '#2250b4'); g.quad(f, 0, 0, f.L, .14, .05, '#2250b4'); }), front(P, -.6, 6.9, 2.02, (g, f) => { for (let i = 1; i < 5; i++) g.quad(f, i * 1.5, 0, .1, 3.3, .04, '#2250b4'); }),
      side(P, 'left', -6.92, -3.7, 3.7, (g, f) => { const b = '#2250b4', t = '#b99f77'; g.quad(f, .1, .1, 1.3, 3.1, .03, t, 'GLASS'); g.quad(f, 4.9, .1, 1.2, 3, .03, '#5d86bd'); g.quad(f, 6.1, .1, 1.2, 2.4, .03, t, 'GLASS'); g.quad(f, 1.5, .02, 2.6, 2.75, .04, '#5e6a68', 'GLASS'); for (const u of [0, 1.4, 4.1, 4.85, 6, 7.28]) g.quad(f, u, 0, .12, u > 5 ? 2.6 : 3.2, .06, b); g.quad(f, 1.4, 2.75, 2.8, .45, .06, b); g.quad(f, 1.5, 3.25, 3.1, .6, .06, '#e6d9b8'); g.label(f, 1.6, 3.32, 2.9, .46, .08, 'CAR WASH', '#3a3430'); }),
      front(P, -6.9, 6.9, -.7, (g, f) => { for (const u of [0, 1.6, 3.2, 4.8, 6.15]) g.face([f.p(u, 4.8, 0), f.p(u + .12, 4.8, 0), f.p(u + .12, 2.5, 4.42), f.p(u, 2.5, 4.42)], '#2250b4', 'PLAIN'); for (const u of [7.8, 9.4, 11, 12.6, 13.7]) g.face([f.p(u, 4.8, 0), f.p(u + .12, 4.8, 0), f.p(u + .12, 3.44, 2.72), f.p(u, 3.44, 2.72)], '#2250b4', 'PLAIN'); g.box(f, 4.1, 3.3, .5, .6, 2.6, .5, '#232425', 'METAL', { back: true }); })] },
    add: [],
  }],
]);
P = lot(1295.73, 3291.12, 1.551, 228.34, 17.5, [1295.7, 3286.1]);
picture(5494, 'South Mitchell Avenue', [1343.58, 3245.03], [], [
  // SkillPath's long low office, 50 m off: pale-grey ribbed metal, silver standing-seam roof, charcoal fascia, an entry gable.
  [946557962, steel('#c4c7c8', '#a9aeb2', '#4a4e53'), { extra: { workshop: null }, parts: [P(-17.4, 17.4, -10.2, 7.1, 3.5, 6.2, 'gable', 'u'), P(2.6, 8.9, 2, 10.6, 3.5, 5.3, 'gable', 'v')] }],
]);
P = lot(955.63, 3468.14, 6.255, 231.54, 12, [956.1, 3471.6]);
picture(5495, 'Harvester Road', [928.45, 3502.73], [
  // White metal line shop behind the reel yard, seen from behind: rust-stained white roof carried out over a long loading apron,
  // plain end gable with two little blue shades, three small windows beyond the canopy.
  [692999342, {
    extra: { workshop: null }, parts: [P(-12.6, 12.5, -4.4, 6.7, 3.4, 5.6, 'gable', 'u', { ridgeAt: P.world(0, .3), eaves: [3.5, 2.9] }), P(-.6, 12.55, -6.75, -4.36, 2.85, 3.5, 'gable', 'u', { ...roofed, ridgeAt: P.world(0, -4.42), eaves: [2.8, 3.4] })], style: steel('#e8e4de', '#e4e0d8', '#ece8e1'), maxDistance: 50,
    fit: { ...inside(base(.08)), ...shop, streetDetails: [side(P, 'left', -12.62, -4.4, 6.7, (g, f) => g.box(f, 3.9, 0, 3.5, 3.5, .05, .05, '#d5d2cc').quad(f, 4.02, 0, 3.26, 3.4, .06, '#efefec', 'ROLL_UP')), posts(P, [[-.4, -6.6], [3.2, -6.6], [6.8, -6.6], [10.4, -6.6], [12.4, -6.6]], 0, 2.8, '#d9d5cd', .12), side(P, 'right', 12.52, -4.4, 6.7, (g, f) => { for (const u of [2.2, 8.2]) { g.quad(f, u, 1.2, 1.3, .8, .03, '#4d5a66', 'GLASS'); g.face([f.p(u - .1, 2.15, .02), f.p(u + 1.4, 2.15, .02), f.p(u + 1.4, 1.65, .75), f.p(u - .1, 1.65, .75)], '#68809a', 'METAL'); } }), front(P, 11.5, 1, -5.2, (g, f) => { for (const [u, h, c] of [[0, 1.5, '#d8d5cf'], [2.4, 1.1, '#e4e2dd'], [4.2, 1.6, '#8a7867'], [5.7, 1.6, '#8a7867'], [7.2, 1.6, '#93816f'], [8.7, 1.6, '#8a7867']]) g.box(f, u, 0, 1.1, h, .6, .9, c, 'WOOD', { back: true }); })] },
    add: [...[.06, .315].map(u => pair(u, 1.3, 1, 1, 'back')), man(.203, 'back', '#c9c7c2'), man(.474, 'back', '#c9c7c2'), ...[.633, .737, .888].map(u => pair(u, 1.3, 1.1, .95, 'back')), { kind: 'service-meter', face: 'right', u: .91 }],
  }],
]);
P = lot(1275.42, 3553.61, 1.5537, 224.53, 20, [1281.7, 3555.3]);
picture(5498, 'South Mitchell Avenue', [1351.34, 3565.93], [
  // Brick utility office on a wide lawn: pale stone base and banded corners, tall dark windows under pale lintels, a grey metal
  // upper storey set back on the flat roof, a stone-legged entry canopy on a low arch.
  [351058926, {
    extra: { workshop: null }, parts: [P(-9.8, 9.7, -20.6, 16.9, 3.15, 3.15, 'flat', 'u'), P(-9.7, 5.2, -20.5, 14.6, 4.45, 4.45, 'flat', 'u')], style: brick('#9c6653', '#b9bbb9', '#8f8578'), maxDistance: 62,
    fit: { ...inside(base(.12)), ...shop, streetDetails: [front(P, -9.8, 9.7, 16.92, (g, f) => { const s = '#d8c8b4'; g.quad(f, 0, 0, f.L, 1.05, .05, s, 'STONE'); for (const u of [0, f.L - 1.5]) for (const y of [1.3, 1.85, 2.4]) g.quad(f, u, y, 1.5, .27, .05, s, 'STONE'); for (const u of [2.4, 5.4, 7.35, 14.7, 17.7]) { const w = u === 7.35 ? .9 : 1.5; g.quad(f, u - w / 2 - .1, 2.55, w + .2, .18, .06, '#e4dbcc'); g.quad(f, u - w / 2, 1.05, w, 1.5, .06, '#262c33', 'GLASS'); g.quad(f, u - .02, 1.05, .04, 1.5, .08, '#54504a'); } g.quad(f, 0, 2.85, f.L, .75, .03, '#7d4b3e', 'BRICK'); g.box(f, -.3, 3.7, f.L + .6, .22, .35, .4, '#8f8d88', 'METAL', { bottom: true }); for (const u of [11.4, 13.1]) g.quad(f, u, 1.35, .55, .75, .06, '#3f62a8'); }), front(P, -9.7, 5.2, 14.62, (g, f) => { g.quad(f, 0, 3.9, f.L, 1.3, .03, '#c9ccca', 'METAL'); g.box(f, -.1, 5.12, f.L + .2, .18, .15, .3, '#d5d7d5', 'METAL', { bottom: true }); }), side(P, 'left', -9.82, -20.6, 16.9, (g, f) => { g.quad(f, 0, 0, f.L, 1.05, .05, '#d8c8b4', 'STONE'); g.quad(f, 0, 3.9, f.L - 2.3, 1.3, .1, '#c9ccca', 'METAL'); }), side(P, 'right', 9.72, -20.6, 16.9, (g, f) => g.quad(f, 0, 0, f.L, 1.05, .05, '#d8c8b4', 'STONE')),
      front(P, -2.2, 1.9, 20.6, (g, f) => { const s = '#d8c8b4', b = '#9c6653', m = '#a5a39d'; for (const u of [.15, 3.35]) { g.box(f, u, 0, .6, 1.05, .04, .66, s, 'STONE', { back: true }); g.box(f, u, 1.05, .6, 1.8, 0, .6, b, 'BRICK', { back: true }); } const c = f.L / 2, y = u => 3.7 - ((u - c) / (c + .5)) ** 2 * .75, n = 6, q = i => -.5 + (f.L + 1) * i / n; for (let i = 0; i < n; i++) { const [a, z] = [q(i), q(i + 1)]; g.face([f.p(a, y(a), .4), f.p(z, y(z), .4), f.p(z, y(z), -3.7), f.p(a, y(a), -3.7)], m, 'METAL'); g.face([f.p(a, y(a) - .2, .4), f.p(z, y(z) - .2, .4), f.p(z, y(z), .4), f.p(a, y(a), .4)], '#d9d6cd', 'PLAIN', f.n); g.face([f.p(a, Math.min(2.85, y(a) - .2), .02), f.p(z, Math.min(2.85, y(z) - .2), .02), f.p(z, y(z) - .2, .02), f.p(a, y(a) - .2, .02)], b, 'BRICK', f.n); } g.quad(f, .75, 2.55, 2.6, .3, .06, '#e4dbcc'); })] },
    add: [{ ...glass('front', .493, 2.5, .02, 2.5, '#2b2c2e', [2, 1]) }], entryWalk: P.walk(-.15, 20),
    planting: [...[.058, .161, .254, .707, .81, .933].map((u, i) => bush(u, .9, .5, i % 2 ? '#c29a4a' : '#8fa35a', .8))],
  }],
]);

// ================================================= Highway 190

P = lot(-1285.4, -824.56, 4.6993, 234.14, 28, [-1286.5, -823.5]);
picture(5499, 'MO 190', [-1320.93, -782.39], [], [
  // White lap ranch behind a pin oak: broad green-grey hipped roof and one narrow red-brick front gable near the left end, with an
  // arched window.
  [73387287, siding('#e6e8e6', '#767b74', trim), { parts: [P(-13, 13, -6.6, 5.7, 3, 6.6, 'hip', 'u'), P(-11.6, -6.2, 1.5, 6.6, 3, 4.9, 'gable', 'v')],
    extra: { fit: { streetDetails: [front(P, -11.6, -6.2, 6.6, (g, f) => {
      const c = f.L / 2, tall = [[-.42, .95], [.42, .95], [.42, 2.15], [.3, 2.42], [0, 2.55], [-.3, 2.42], [-.42, 2.15]];
      g.face([[0, 0], [f.L, 0], [f.L, 3], [c, 4.74], [0, 3]].map(([u, y]) => f.p(u, y, .1)), '#8f4a3c', 'BRICK', f.n);
      g.face(tall.map(([u, y]) => f.p(c + u * 1.3, 1.7 + (y - 1.7) * 1.14, .12)), trim, 'PLAIN', f.n).face(tall.map(([u, y]) => f.p(c + u, y, .14)), '#39424a', 'GLASS', f.n);
      g.quad(f, c - .02, .95, .04, 1.55, .15, trim).quad(f, c - .42, 1.6, .84, .04, .15, trim);
    }, { near: undefined })] } } }],
]);
P = lot(-1278.05, -780.59, 4.7331, 234.24, 38.5, [-1278.2, -779.1]);
picture(5500, 'MO 190', [-1320.93, -782.39], [
  // Blue-grey metal shop square to the road: a tall white overhead door under a dark track rail, slate wainscot and trim, a
  // nine-light walk door at the left and one white sash at the right.
  [74117819, {
    kind: 'garage', from: 'house', parts: [P(-6.2, 6.2, -10.6, 10.6, 4.5, 6.6, 'gable', 'v')], style: steel('#a7b2b4', '#5f676e', '#474e57'), maxDistance: 45, extra: { front: 4.7331, workshop: null },
    fit: { ...inside(base(.06)), ...shop, streetDetails: [front(P, -6.2, 6.2, 10.62, (g, f) => { const k = '#474e57'; g.box(f, 1.35, 4.12, 10.2, .14, .16, .16, k, 'METAL', { bottom: true }); for (const u of [3.65, 8.7]) g.quad(f, u, 0, .16, 4.05, .06, k); for (const u of [0, f.L - .18]) g.quad(f, u, 0, .18, 4.45, .05, k); g.box(f, 6.05, 6.05, .3, .22, .2, .2, '#e6e7e5', 'PLAIN', { bottom: true }); })] },
    add: [boards('front', 0, .055, 0, .92, '#474e57', 'metal'), boards('front', .136, .298, 0, .92, '#474e57', 'metal'), boards('front', .702, 1, 0, .92, '#474e57', 'metal'), boards('left', 0, 1, 0, .92, '#474e57', 'metal'), boards('right', 0, 1, 0, .92, '#474e57', 'metal'), overhead(.5, 4.85, 3.85, 'front', '#e4e5e3'), door(.096, white, .04), framed(sash(.832, .85, null, .95, 1.25), white), { kind: 'service-meter', face: 'front', u: .977 }], driveway: P.gravel(0, 10.6, 10, 36),
  }],
]);
P = lot(-1175.78, -981.27, 4.7275, 234.11, 37.25, [-1182.5, -974.6]);
picture(5501, 'MO 190', [-1216.09, -976.81], [
  // Big country house: steep dark shingles with two tall gabled dormers and arched windows, a full porch on white columns, pale
  // siding behind it, tan ledgestone on the left end and on the garage gable at the right.
  [72666054, {
    storeys: 1, parts: [P(-10.8, 7.9, -10.6, 7.4, 3.1, 8.1, 'gable', 'u', roofed), P(3.2, 10.95, -1, 10.5, 3.1, 6.2, 'gable', 'v', roofed), ...rooms(P, 3.1, [-10.8, -6, -7.8, 7.3], [-6.04, 3.24, -10.6, 5.2], [3.2, 10.9, -1, 10.45], [3.2, 7.9, -10.6, -.96])], style: siding('#dcdbd3', '#635c58', trim), maxDistance: 45,
    fit: { ...inside(P.raise(.25)), streetDetails: [posts(P, [[-6.7, 7.1], [-2.4, 7.1], [-.05, 7.1]], .1, 3, trim, .3), front(P, 3.2, 10.95, 10.52, peakFace(2.8, 6, '#a9a193', 'STONE')), side(P, 'left', -10.82, -7.8, 7.3, (g, f) => g.face([f.p(0, 2.8, .02), f.p(f.L, 2.8, .02), f.p(f.L, 3.1, .02), f.p(6.1, 7.9, .02), f.p(0, 4.5, .02)], '#dcdbd3', 'SIDING', f.n)), ...[-3.95, .75].map(c => front(P, c - 1.3, c + 1.3, 5.45, (g, f) => { g.quad(f, .72, 4.35, 1.16, 1.75, .06, trim); disc(g, f, 1.3, 6.08, .58, .06, trim, 0, Math.PI, 10); g.quad(f, .8, 4.43, 1, 1.62, .08, '#59646a', 'GLASS'); disc(g, f, 1.3, 6.1, .48, .08, '#59646a', 0, Math.PI, 10); g.quad(f, 1.27, 4.43, .05, 2.1, .1, trim); g.quad(f, .8, 5.2, 1, .06, .1, trim); }))] },
    add: [boards('front', 0, .221, 0, 2.6, '#a9a193', 'stone'), boards('front', .645, 1, 0, 2.55, '#a9a193', 'stone'), boards('left', .133, .85, 0, 2.6, '#a9a193', 'stone'), ...[P.world(-3.95, 5.4), P.world(.75, 5.4)].map(pos => ({ kind: 'dormer', face: 'front', pos, style: 'gable', w: 2.7, wallHeight: 2.2, rise: 1.05, windowWidth: .9, windowHeight: 1.5, colour: '#dcdbd3', material: 'siding' })), sash(.115, .8, null, .95, 1.1), { ...pair(.313, 1.7, .4, 1.85), wallAt: P.world(-4, 5.2) }, { ...door(.452, '#26272a', .1), wallAt: P.world(-1, 5.2) }, { ...glass('front', .412, .35, .3, 1.9, trim), wallAt: P.world(-1.85, 5.2) }, { ...pair(.571, 1.7, .4, 1.85), wallAt: P.world(1.6, 5.2) }, { ...stoop(.221, .645, 2.1), wallAt: P.world(-1.4, 5.2) }, pair(.82, 1.8, .7, 1.5)],
    planting: [bush(.157, 1.1, .6, '#2f4a30', .7), bush(.71, 1.6, .8, '#5f7d3f', 1)],
  }],
]);
P = lot(-1274.07, -1009.59, 6.228, 237.25, 20, [-1271.9, -1008.3]);
picture(5502, 'MO 190', [-1216.09, -976.81], [], [
  // Rambling white house: an enormous dark hipped roof, a tall window wall under its high eave, a lower porch wing.
  [79170931, siding('#eceeeb', '#51525a', trim), { parts: [P(-14, 4.9, -4.9, 9.2, 2.95, 8.2, 'hip', 'u'), P(4.86, 13.9, -5.4, 7, 2.95, 6.4, 'hip', 'u'), P(-4.4, 4.9, 5, 10.4, 2.95, 4.9, 'hip', 'v'), P(.6, 9.6, -10.1, -4.8, 2.8, 5, 'hip', 'v'), P(-6.8, .4, -4.95, 1.5, 5, 7.4, 'hip', 'u')] }],
]);
P = lot(-1234.37, 208.9, .4437, 219.55, 31.75, [-1239, 210.8]);
picture(5503, 'Old Highway 190', [-1207.47, 173.71], [
  // Tan metal three-bay garage by the drive: chocolate wainscot, trim and roof, three dark doors with a lamp between each.
  [74300218, {
    kind: 'garage', from: 'house', parts: [P(-6.5, 6.5, -8.3, 8.3, 3.2, 5.3, 'gable', 'v')], style: steel('#cfc4b0', '#7d655c', '#6b4a40'), maxDistance: 45, extra: { front: .4437, workshop: null }, driveway: P.drive(0, 8.3, 12, 22),
    fit: { ...inside(base(.06)), ...shop, streetDetails: [front(P, -6.5, 6.5, 8.32, (g, f) => { for (const u of [0, f.L - .16]) g.quad(f, u, 0, .16, 3.1, .05, '#6b4a40'); })] },
    add: [boards('front', 0, .115, 0, 1.3, '#6b4438', 'metal'), boards('front', .346, .415, 0, 1.3, '#6b4438', 'metal'), boards('front', .646, .727, 0, 1.3, '#6b4438', 'metal'), boards('front', .958, 1, 0, 1.3, '#6b4438', 'metal'), boards('left', 0, 1, 0, 1.3, '#6b4438', 'metal'), boards('right', 0, 1, 0, 1.3, '#6b4438', 'metal'), ...[.231, .531, .842].map(u => overhead(u, 2.9, 2.5, 'front', '#4c423e')), ...[.381, .688].map(u => ({ kind: 'lantern', u, face: 'front', y: 2 }))],
  }],
]);
P = lot(-1252.33, 179.47, .5085, 220.06, 30.5, [-1249.8, 179.5]);
picture(5503, 'Old Highway 190', [-1207.47, 173.71], [
  // Long ranch in mottled rose-brown brick, brown roof: a wide open garage bay beside the end gable with two narrow white
  // sashes, a white-framed entry set back, a second gable at the far end.
  [70195168, {
    extra: { front: .5085 }, parts: [P(-11.9, -6.2, -5.6, 5.6, 2.7, 5.5, 'gable', 'u'), P(-6.24, 11.9, -5.6, 3.6, 2.7, 5.4, 'gable', 'u'), P(3.4, 11.3, 0, 5, 2.7, 4.6, 'gable', 'v', roofed), P(3.4, 11.3, 3.56, 5, 2.45, 2.45, 'flat', 'u')], style: brick('#a2836f', '#87786c', trim), maxDistance: 46,
    fit: { ...inside(base(.1)), streetDetails: [front(P, 3.4, 11.3, 5.02, peakFace(2.45, 4.35, '#a2836f', 'BRICK')), posts(P, [[-1.2, 5.2], [2.9, 5.2]], 0, 2.6, trim, .16), front(P, -6.2, 3.4, 5.4, (g, f) => g.box(f, 0, 2.5, f.L, .2, 0, 1.8, trim, 'PLAIN', { bottom: true }))] },
    add: [{ ...overhead(.118, 4.5, 2.2, 'front', '#39332f'), frame: trim }, { ...three(.37, 1.8, .75, 1.4), wallAt: P.world(-3.1, 3.6) }, { ...door(.542, '#5d4033', .1), wallAt: P.world(1, 3.6) }, pair(.807, 1.4, .75, 1.35), ...[.643, .339].map(v => sash(v, .65, null, .55, 1.4, 'left')), { kind: 'service-meter', face: 'left', u: .464 }, drain(.006)], driveway: { path: [P.world(-9.1, 5.6), P.world(-10, 12), P.world(-16, 20)], widths: [5.4, 7, 6], material: 'concrete' },
  }],
]);
P = lot(-655.84, -2643.06, 6.2593, 252.19, 28.75, [-652.3, -2645.8]);
picture(5504, 'Liv 228', [-687.63, -2672.4], [
  // Pale lilac-grey lap farmhouse under a grey metal roof: tall front gable with a lower porch gable before it, one blue-shuttered
  // window, a shallow cross gable on the long side, forsythia and spirea all round.
  [84137320, {
    extra: { front: 6.2593 }, parts: [P(-6, 6, -7.3, 5.1, 3.05, 5.9, 'gable', 'v'), P(-6, 1.6, 5.06, 7.3, 2.8, 4.3, 'gable', 'v', roofed), P(2.5, 6, -.8, 2.4, 3, 3.8, 'gable', 'u', roofed)], style: { ...siding('#d9dbe0', '#8d9096', trim), roofMaterial: 'metal' }, maxDistance: 43,
    fit: { ...inside(base(.25)), streetDetails: [posts(P, [[-5.8, 7.1], [-2.2, 7.1], [1.4, 7.1]], 0, 2.75, trim, .16), front(P, -6, 1.6, 7.32, peakFace(2.8, 4.15, '#d9dbe0')), side(P, 'right', 6.2, -.8, 2.4, peakFace(3, 3.7, '#d9dbe0'))] },
    add: [shut(pair(.811, 1.5, .95, 1.3), '#6d84a3'), { ...door(.4, white, .2), wallAt: P.world(-1.2, 5.1) }, sash(.182, .9, null, .8, 1.3), sash(.395, .85, null, .8, 1.35, 'right'), pair(.685, 1.4, .8, 1.3, 'right'), sash(.105, .85, null, .8, 1.3, 'right'), { kind: 'service-meter', face: 'right', u: .032 }],
    planting: [bush(.249, 2.8, 1.7, '#7d9440', 2.8), bush(.601, 2.6, 1.9, '#b3b13f', 2.8), bush(.153, 2.4, 1.8, '#a9b04c', 1.2, 'right'), bush(.298, 1.2, 1, '#4d2f3a', .9, 'right'), bush(.621, 3.2, 1.7, '#4d6b3a', 1.2, 'right'), bush(.895, 2, 1.3, '#4d6b3a', 1.1, 'right')],
  }],
]);
P = lot(-694.22, -2715.77, 3.1144, 252.84, 39.5, [-694.6, -2714.8]);
picture(5505, 'Liv 228', [-687.63, -2672.4], [
  // Pale yellow ranch behind two big maples: tan brick to the sills, maroon shutters, dark front door in the corner of the
  // step-back, a wide four-light window, a scrap of white lattice.
  [86724443, {
    parts: [P(-12.5, 12.5, -6.2, 3, 2.68, 4.7, 'hip', 'u'), P(-12.5, -2.7, -2, 6.2, 2.75, 4.5, 'hip', 'v')], style: siding('#e6dfbb', '#7c7773', trim), maxDistance: 48,
    fit: { ...inside(base(.15)), streetDetails: [front(P, 5.2, 6.1, 3.1, (g, f) => { g.quad(f, 0, .1, .9, 2.3, .02, '#dcdcd2'); for (let y = .2; y < 2.3; y += .3) for (const s of [0, 1]) g.face([f.p(s * .9, y, .04), f.p(s * .9, y + .07, .04), f.p((1 - s) * .9, y + .37, .04), f.p((1 - s) * .9, y + .3, .04)], '#a9aa9f', 'PLAIN', f.n); })] },
    add: [boards('front', 0, 1, 0, .8, '#cbab84', 'brick'), boards('left', 0, 1, 0, .8, '#cbab84', 'brick'), shut(sash(.159, 1, null, .85, 1.2), '#5b2c2c'), pair(.327, 1.8, .85, 1.2), door(.419, '#3a2b27', .1), glass('front', .559, 2.9, .55, 1.6, trim, [4, 1]), shut(pair(.852, 1.5, .85, 1.2), '#5b2c2c'), stoop(.391, .507, 1.3)],
    planting: [bush(.459, .9, .6, '#b4863f', 1), bush(.659, 1.6, .6, '#4f6b33', .8), bush(.86, 3.6, .6, '#4f6b33', .8)],
  }],
]);
P = lot(-562.74, -2710.49, 3.1133, 246.4, 29.75, [-562.4, -2710.1]);
picture(5506, 'Liv 228', [-597.8, -2675.75], [
  // Long cream ranch on a slope: grey-brown hipped roof, small dark single sashes set high, a broken stone edging along the
  // base, white storm door up a few steps, small brick chimney.
  [84368695, {
    parts: [P(-10.7, 10.8, -4.1, 4.1, 3.05, 5.1, 'hip', 'u')], style: siding('#ecebe0', '#7d7672', trim), maxDistance: 52, fit: { ...inside(P.raise(.6, '#8d7f74', 'stone')) },
    add: [...[.144, .34, .786, .931].map(u => sash(u, .85, null, .95, 1.05)), pair(.519, 1.75, .75, 1.25), door(.642, white, .25), stoop(.6, .693, 1.3), sash(.671, .8, null, 1.1, .85, 'left'), P.chimney(-.2, -.4, 5.6, '#9a6656', .5, .5)],
    planting: [bush(.423, 1.2, .4, '#8a8478', 1), bush(.572, 1.4, .5, '#8a8478', 1)],
  }],
]);
P = lot(-606.53, -2718.71, 3.0987, 248.85, 39, [-605.9, -2713.8]);
picture(5507, 'Liv 228', [-597.8, -2675.75], [
  // Blue-grey ranch under a warm brown roof: triple window in black shutters, a brick-red door in a recess below a small
  // off-centre porch gable on one white post, pale foundation.
  [88530607, {
    extra: { front: 3.0987 }, parts: [P(-7, 7, -4.7, 4.7, 3, 4.75, 'gable', 'u', roofed), P(-4.6, 1.6, 0, 4.75, 3, 4.3, 'gable', 'v', roofed), ...rooms(P, 3, [-7, -3.1, -4.7, 4.65], [-3.14, .9, -4.7, 3.1], [.86, 7, -4.7, 4.65])], style: siding('#8b9297', '#97745c', trim), maxDistance: 45,
    fit: { ...inside(P.raise(.5, '#c3b7a3', 'weathered-concrete')), streetDetails: [posts(P, [[-3, 4.6]], .3, 2.9, trim, .2), front(P, -4.6, 1.6, 4.78, peakFace(3, 4.2, '#8b9297'))] },
    add: [{ ...three(.16, 2.1, .7, 1.45), shutters: '#26272a' }, { ...door(.414, '#9a4b30', .1), wallAt: P.world(-1.2, 3.1) }, pair(.657, 1.1, .9, 1.2), shut(sash(.829, .95, null, .95, 1.15), '#26272a'), { ...stoop(.285, .557, 1.6), wallAt: P.world(-1.2, 3.1) }],
    planting: [bush(.1, 1, .4, '#6f8d49', .7), bush(.743, 1.2, .4, '#6f8d49', .7)],
  }],
]);
P = lot(830.0, -2102.27, 4.7379, 251.97, 25.25, [830.9, -2102.7]);
picture(5508, 'North Washington Street', [796.2, -2101.82], [
  // Dark navy ranch on a high basement: a broad white entry with two square lights at the head of a wide timber stair, cedar
  // panels either side of the picture window, tan roof.
  [82443617, {
    extra: { front: 4.7379 }, parts: [P(-5.5, 5.5, -4.4, 4.4, 3.4, 4.85, 'gable', 'u')], style: siding('#39415a', '#b18f78', '#d6cdbf'), fit: { ...inside(P.raise(1.05, '#4a4448', 'block')), streetDetails: [front(P, -1.1, 1.55, 4.42, (g, f) => { g.quad(f, .62, 1.05, 1.5, 2.05, .06, '#dfe3e8'); g.quad(f, 2.12, 1.05, .3, 2.05, .05, '#2a2f3f'); for (const u of [.86, 1.42]) g.quad(f, u, 2.55, .48, .36, .08, '#49555c', 'GLASS'); g.quad(f, 1.98, 1.85, .06, .18, .1, '#26282a'); for (let i = 0; i < 6; i++) g.box(f, 0, 0, f.L, 1.02 - i * .17, .5 + i * .28, .5, '#a89a88', 'WOOD'); for (const u of [.02, f.L - .1]) { g.box(f, u, 0, .08, 1.95, 1.9, .08, '#cfd0ce', 'WOOD', { back: true }); g.box(f, u, 1, .08, .95, .2, .08, '#cfd0ce', 'WOOD', { back: true }); g.face([f.p(u + .04, 1.98, .15), f.p(u + .04, 1.88, .15), f.p(u + .04, 1.85, 1.9), f.p(u + .04, 1.95, 1.9)], '#cfd0ce', 'WOOD'); } })] },
    add: [boards('front', .604, .645, 0, 2.2, '#a5673f', 'wood', { projection: .04 }), boards('front', .873, .923, 0, 2.2, '#a5673f', 'wood', { projection: .04 }), glass('front', .759, 2.35, .6, 1.4, trim, [3, 1]), pair(.19, 1.4, .7, 1.2), sash(.443, .9, null, .8, 1.2, 'right')],
  }],
]);
P = lot(817.16, -2065.84, 4.6997, 250.18, 34.5, [811.2, -2063.4]);
picture(5509, 'North Washington Street', [796.2, -2101.82], [
  // Pale yellow lap ranch, wide sandy hipped roof with a broad low black-capped chimney: a dark red panelled door at the very
  // corner, a front porch on slim white posts under the same roof.
  [84663793, {
    extra: { front: 4.6997 }, parts: [P(-12.2, 12.2, -5.8, 3.55, 2.75, 4.5, 'hip', 'u'), P(-4.2, 4.5, -1, 5.9, 2.7, 3.9, 'hip', 'v', roofed)], style: siding('#ebe3c6', '#b99f83', trim), maxDistance: 46,
    fit: { ...inside(base(.3)), streetDetails: [posts(P, [[-4, 5.7], [-1.4, 5.7], [1.6, 5.7], [4.3, 5.7]], .1, 2.65, trim, .18)] },
    add: [door(.027, '#5e2a2c', .1), ...[.074, .197].map(u => sash(u, .8, null, .85, 1.3)), { ...pair(.393, 1.6, .7, 1.4), wallAt: P.world(-2.6, 3.55) }, { ...door(.492, white, .1), wallAt: P.world(-.2, 3.55) }, { ...pair(.598, 1.6, .7, 1.4), wallAt: P.world(2.4, 3.55) }, { ...stoop(.332, .68, 2.2), wallAt: P.world(0, 3.55) }, pair(.828, 1.6, .85, 1.3), ...[.717, .428].map(v => sash(v, .8, null, .85, 1.3, 'left')), P.chimney(-.6, -1.1, 5, '#4c4645', 1.7, .7)],
    planting: [bush(.135, 1.5, .7, '#8f8a6b', .9), bush(.279, 1.4, .7, '#6f7d56', .9)],
  }],
]);
P = lot(1757.24, 1755.28, -.0215, 227.96, 27, [1758, 1753.4]);
picture(5510, 'East Street', [1732.51, 1722.98], [
  // Pale sage-green ranch under oaks: two garage bays at the left, one standing open, a small high window, a white storm door
  // and a three-light window, dark grey roof with a stub of brick chimney.
  [2463591149, {
    extra: { front: -.0215 }, kind: 'house', parts: [P(-10.2, 10.2, -5, 5, 2.85, 4.5, 'gable', 'u')], style: siding('#ccd5c3', '#5f6266', trim), maxDistance: 42, driveway: P.gravel(-5, 5, 6, 26), fit: inside(base(.2)),
    add: [overhead(.159, 2.9, 2.2, 'front', '#2c2d2e'), overhead(.368, 2.95, 2.2), sash(.544, .75, null, 1.4, .95), sash(.618, .95, null, 1, 1.35), door(.694, white, .2), { ...glass('front', .868, 2.95, 1, 1.4, trim, [3, 1]) }, stoop(.662, .725, 1), { kind: 'lantern', u: .657, face: 'front', y: 1.9 }, { kind: 'lantern', u: .262, face: 'front', y: 2.35 }, ...[.3, .66].map(v => sash(v, .9, null, .9, 1.35, 'right')), P.chimney(8.2, -.6, 4.95, '#9a5f4c', .5, .5)],
    planting: [bush(.804, 2.6, .5, '#4a5f36', .8), bush(.926, 2, .5, '#4a5f36', .8)],
  }],
]);
P = lot(1913.47, 1285.81, 3.1263, 224.13, 31.75, [1915, 1285.8]);
picture(5511, 'State Route V', [1880.99, 1318.5], [
  // Old white lap house with a rust-red roof: brown-shuttered pairs either side of a plain white door on brick steps, white metal
  // awnings over two end windows, a set-back wing at the right.
  [2301783038, {
    kind: 'house', parts: [P(-8.5, 1.95, -5.6, 5.6, 3, 4.75, 'gable', 'u'), P(1.9, 8.5, -5.6, 2.4, 2.92, 4.6, 'gable', 'u')], style: siding('#e4e6e6', '#94614b', trim), maxDistance: 45, fit: inside(P.raise(.3, '#a59b90', 'weathered-concrete')),
    add: [shut(pair(.174, 1.75, 1.05, 1.2), '#75635a'), door(.356, white, .1), shut(pair(.512, 1.65, 1.05, 1.2), '#75635a'), shut(sash(.918, .95, null, 1.05, 1.2), '#75635a'), stoop(.312, .4, .9), ...[.875, .571].map(v => ({ ...shut(sash(v, .85, null, 1, 1.1, 'left'), '#75635a'), awning: { colour: '#e6e8e8', depth: .55, drop: .4 } })), drain(.009)],
  }],
]);
P = lot(1881.4, 1285.9, 3.1691, 223.97, 32.25, [1878.9, 1286.2]);
picture(5511, 'State Route V', [1880.99, 1318.5], [
  // Trim white lap cottage: black shutters, grey roof, a forward gable with a big paired sash and a square louvre, its eave
  // carried over an olive-green door on one white post.
  [2390477065, {
    extra: { front: 3.1691 }, kind: 'house', parts: [P(-6.6, 6.5, -5.1, 3.1, 3, 4.1, 'gable', 'u'), P(.4, 6.5, -1.5, 5.2, 3.05, 4.5, 'gable', 'v', roofed), P(1.95, 6.5, 3.06, 5.2, 2.78, 2.78, 'flat', 'u')], style: siding('#eceeee', '#808186', trim), fit: { ...inside(P.raise(.4, '#c6ab93', 'weathered-concrete')), streetDetails: [front(P, .4, 6.5, 5.22, (g, f) => { peakFace(2.78, 4.35, '#eceeee')(g, f); g.quad(f, 2.85, 3.5, .4, .6, .08, '#7d8084'); }), posts(P, [[1.75, 5.05]], 0, 2.9, trim, .14)] },
    add: [shut(sash(.193, .85, null, 1.2, 1.15), '#26272a'), shut(pair(.442, 2, 1.05, 1.3), '#26272a'), { ...door(.606, '#5b6339', .15), wallAt: P.world(1.35, 3.1) }, shut(pair(.824, 2.05, .7, 1.75), '#26272a'), drain(.01), drain(.989)],
    planting: [bush(.405, 1.8, 1.1, '#a3563f', 1, 'right')],
  }],
]);

export const dec21cRoute9Pass = photoPass({ name: 'Route 9 homes (round five)', homes, light, gone });
