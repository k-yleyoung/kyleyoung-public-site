// Round five: buildings along capture route 10, matched to the 2026 street pictures, one by one.
import { word } from './shop-photo-details.js';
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
// Broad corner boards and a frieze under the eave, for a wall that is up to 4.3 m tall.
const band = (g, f) => { for (const u of [0, f.L - .28]) g.quad(f, u, 0, .28, 4, .04, '#ece9da'); g.quad(f, 0, 3.92, f.L, .34, .05, '#ece9da'); };
let P, Q, S, U;

// ================================================= Highway 190 South and the farm-implement strip on Highway 36

P = lot(1713.62, 2168.44, -.0174, 235.05, 39.5, [1714.6, 2168.4]);
picture(5512, 'East 3rd Street', [1693.81, 2126.71], [
  // White metal machine shed at the end of a gravel drive: broad front gable, one tall sliding door hung left of centre under a
  // dark rail, a yard light, no windows.
  [2431051995, {
    kind: 'garage', from: 'house', parts: [P(-4.7, 4.7, -7.8, 7.8, 3.7, 5.3, 'gable', 'v')], style: steel('#e3e6e6', '#dfe2e2', '#f0f1ef'), extra: { front: -.0174, workshop: null }, driveway: P.gravel(-1.6, 7.8, 6, 30),
    fit: { ...inside(base(.05)), ...shop, streetDetails: [front(P, -4.7, 4.7, 7.82, (g, f) => { g.quad(f, .05, .1, 6, 3.35, .05, '#d5d9da', 'METAL'); g.box(f, 0, 3.42, 6.3, .12, .14, .14, '#54585c', 'METAL', { bottom: true }); for (const u of [.05, 6.02]) g.quad(f, u, .1, .05, 3.35, .07, '#8d9396'); g.box(f, 4.3, 3.62, .26, .2, .2, .2, '#8d9396', 'METAL', { bottom: true }); })] },
    add: [],
  }],
]);
P = lot(1669.99, 2152.67, -.0299, 236.43, 21.25, [1670, 2152.7]);
picture(5513, 'East 3rd Street', [1693.81, 2126.71], [
  // Cream lap cottage end-on to the road: cedar-coloured shutters, a black glazed storm door, a round louvre in the gable and a
  // low timber deck across the front.
  [2449099868, {
    kind: 'house', parts: [P(-4.1, 4.1, -7, 7, 2.85, 5.4, 'gable', 'v')], style: siding('#ebe7dc', '#8b827b', trim), fit: { ...inside(base(.4)), streetDetails: [front(P, -4.1, 4.1, 7.02, (g, f) => { disc(g, f, 3.75, 4.35, .3, .04, trim); disc(g, f, 3.75, 4.35, .2, .06, '#c9c6bd'); g.quad(f, 3, .8, .16, 1.9, .06, '#232425'); })] },
    add: [shut(sash(.183, .85, null, .95, 1.1), '#b8713a'), door(.433, '#232527', .1), shut(sash(.665, .85, null, .95, 1.1), '#b8713a'), porch(.305, .988, 1.9, 'none', 0, { colour: '#b98a5c', deckColour: '#b98a5c', stepAt: .4 }), shut(sash(.193, .8, null, .95, 1.1, 'left'), '#b8713a'), ...[.393, .679, .886].map(v => sash(v, .85, null, .95, 1.15, 'left')), { kind: 'service-meter', face: 'left', u: .95 }],
  }],
]);
P = lot(4817.83, 1305.3, .0342, 232.1, 33.75, [4819.2, 1305.9]);
Q = lot(4789.74, 1309.34, -.0586, 233.64, 37, [4794.5, 1306.6]);
picture(5514, 'State Route V', [4802.91, 1268.23], [
  // Rusty white metal shed under a maple by the lane: a blank wall to the road, two open bays down the right side.
  [2528844245, {
    kind: 'garage', from: 'house', parts: [P(-3.7, 3.7, -4.2, 4.2, 2.45, 3.4, 'gable', 'v')], style: steel('#dfe0dc', '#e2e3df', '#eceeea'), extra: { front: .0342, workshop: null }, fit: { ...inside(base(.05)), ...shop, streetDetails: [side(P, 'right', 3.72, -4.2, 4.2, (g, f) => { for (const u of [.4, 3.2]) g.quad(f, u, 0, 2.5, 2.15, .04, '#2a2725'); for (const u of [0, 2.9, 5.75, 8.05]) g.quad(f, u, 0, .32, 2.4, .06, '#eceeea'); })] },
    add: [],
  }],
  // Brown brick ranch above the lane: white three-light picture window, one small high sash, white storm door, and a lower
  // white-sided porch end where the swing stands.
  [2357159369, {
    extra: { front: -.0586 }, kind: 'house', parts: [Q(-3.75, 7.4, -4.9, 5, 2.65, 4.2, 'gable', 'u'), Q(-7.4, -3.71, -4.9, 5, 2.6, 3.3, 'gable', 'u', roofed), ...rooms(Q, 2.6, [-7.3, -3.72, -4.9, 3.3])], style: brick('#694f47', '#94867f', trim), driveway: Q.gravel(-10, 2, 4, 30),
    fit: { ...inside(Q.raise(.25)), streetDetails: [posts(Q, [[-7.25, 4.85]], 0, 2.55, trim, .16), front(Q, -6.6, -5.1, 4.4, (g, f) => { for (const u of [0, 1.45]) g.box(f, u, 0, .06, 1.7, 0, .06, '#3a3633', 'METAL', { back: true }); g.box(f, 0, 1.66, 1.5, .06, .1, .5, '#4a443e', 'WOOD', { back: true, bottom: true }); g.box(f, .2, .5, 1.1, .5, -.1, .4, '#6b5343', 'WOOD', { back: true, bottom: true }); })] },
    add: [boards('front', 0, .238, 0, 2.1, '#eceeea'), boards('left', 0, .831, 0, 2.1, '#eceeea'), { ...door(.296, white, .1), wallAt: Q.world(-2.95, 5) }, { ...glass('front', .507, 2.5, .75, 1.35, trim, [3, 1]), wallAt: Q.world(.15, 5) }, sash(.864, 1, null, 1.1, 1.05), drain(.248), drain(.99), { kind: 'service-meter', face: 'left', u: .598 },
      { ...Q.chimney(7.6, -1.45, 5.3, '#85503d', .6, .95), base: 232.7 }, ...[.27, .755].map(u => grid(sash(u, 1.05, null, .95, 1.2, 'right'), [2, 2]))],
    planting: [bush(.401, 1.1, .4, '#6b6a55', .6), bush(.537, 1.2, .4, '#6b6a55', .6)],
  }],
]);
P = lot(3905.02, 3811.85, .0125, 218.78, 27, [3900.5, 3804.1]);
picture(5515, 'Chicago-Kansas City Expressway', [3927.82, 3745.9], [
  // Long sage-grey metal shop beside the implement dealer: chocolate eave band and corners, three small windows between barn-red
  // shutters, a brick-faced office at the right behind a deep brown shed awning.
  [2346179729, {
    parts: [P(-15.6, 15.6, -10, 10, 5.1, 7.5, 'gable', 'u')], style: steel('#a9aca1', '#cabfb0', '#4a413a'), maxDistance: 62, extra: { workshop: null },
    fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -15.6, 15.6, 10.1, (g, f) => { const r = '#8c4f42', k = '#4a413a'; g.quad(f, 0, 4.72, f.L, .36, .05, k); for (const u of [0, f.L - .2]) g.quad(f, u, 0, .2, 4.75, .04, k); g.quad(f, 24.9, 0, 6.1, 2.95, .04, r, 'BRICK'); g.quad(f, 28.8, .05, 1.9, 2.4, .06, '#26282a'); for (const u of [29.7]) g.quad(f, u, .05, .06, 2.4, .08, '#8d8f90'); for (const u of [25.6, 27.2]) { g.quad(f, u, 1.25, .95, 1, .06, trim); g.quad(f, u + .07, 1.32, .81, .86, .08, '#4d575c', 'GLASS'); } g.face([f.p(24.3, 3.55, .02), f.p(31.4, 3.55, .02), f.p(31.7, 2.75, 1.5), f.p(24.1, 2.75, 1.5)], '#5b504a', 'METAL'); g.box(f, 24.1, 2.55, 7.6, .2, 1.52, .08, k, 'PLAIN', { bottom: true }); }), front(P, 5, 8.5, 5.5, (g, f) => { for (const u of [1.2, 2.7]) g.box(f, u, 6, .12, .75, 0, .12, '#6c6660', 'METAL', { back: true }); })] },
    add: [...[.353, .524, .721].map(u => ({ ...shut(pair(u, 1.1, 1.65, .85), '#94503f') })), { kind: 'service-meter', face: 'left', u: .652 }],
  }],
]);
P = lot(4881.07, 3756.97, -3.1751, 226.2, 12, [4882.1, 3757.1]);
Q = lot(4858.49, 3790.45, -.0737, 225.88, 22.75, [4858.2, 3791.4]);
picture(5516, 'Chicago-Kansas City Expressway', [4848.9, 3727.9], [
  // Low pale-blue metal sales office on the grass: white roof and corner boards, a glass corner of tall white-framed panes, tan
  // patches where the gable sign came off.
  [2394504644, {
    parts: [P(-9.5, 9.5, -5.7, 5.7, 2.65, 4.1, 'gable', 'u')], style: steel('#bcc8d0', '#e6e5df', '#eeefeb'), extra: { front: -3.1751, workshop: null },
    fit: { ...inside(base(.15)), ...shop, streetDetails: [side(P, 'left', -9.52, -5.7, 5.7, (g, f) => { const pane = (u, w, n, y, h) => { g.quad(f, u, y, w, h, .05, trim); const s = (w - .2) / n; for (let i = 0; i < n; i++) g.quad(f, u + .1 + i * s + .04, y + .12, s - .08, h - .24, .07, i < 1 ? '#cdbf92' : '#9da79f', 'GLASS'); }; pane(.35, 3, 4, .3, 2.2); g.quad(f, 4.4, 2.45, 2.5, 1, .03, '#cbbd9a', 'METAL'); g.quad(f, 0, 0, .2, 2.6, .06, trim); g.quad(f, f.L - .2, 0, .2, 2.6, .06, trim); }), front(P, 9.5, -9.5, -5.72, (g, f) => { g.quad(f, 16.2, .3, 2.75, 2.2, .05, trim); for (const u of [16.35, 17.2, 18.05]) g.quad(f, u, .42, .75, 1.96, .07, '#a4b0a9', 'GLASS'); for (const u of [0, 18.8]) g.quad(f, u, 0, .2, 2.6, .06, trim); }), front(P, -6, 4, -3.2, (g, f) => { for (const u of [3, 7.4]) g.box(f, u, 3.2, .16, .75, 0, .16, '#5e5f5e', 'METAL', { back: true }); })] },
    add: [door(.513, white, .02, 'left'), sash(.807, .85, null, 1.05, 1.1, 'left')],
    planting: [bush(.482, .9, .6, '#6d8250', .5, 'left')],
  }],
  // The old roadside store in weathered boards: a shake mansard on braced posts across the shopfront, boarded picture windows
  // either side of a white screen door, and a long blank signboard on the roof with its red letters worn away.
  [2479904712, {
    parts: [Q(-9.2, 9.2, -11, 8.4, 2.75, 4.4, 'gable', 'v'), Q(-3.4, 9.3, 6.2, 11.05, 2.7, 4.3, 'hip', 'u', roofed)], style: { ...siding('#8f857a', '#7e756c', '#7d7368'), wall: 'wood' }, maxDistance: 58, extra: { front: -.0737, workshop: null },
    fit: { ...inside(base(.15)), ...shop, streetDetails: [posts(Q, [[-3, 10.8], [1.2, 10.8], [5, 10.8], [9, 10.8]], 0, 2.6, '#6f655a', .18), front(Q, -3.4, 9.3, 10.85, (g, f) => { for (const c of [.4, 4.6, 8.4, 12.4]) for (const s of [-1, 1]) { if (c + s * .7 < 0 || c + s * .7 > f.L) continue; g.face([f.p(c, 1.75, .05), f.p(c, 1.95, .05), f.p(c + s * .65, 2.65, .05), f.p(c + s * .65, 2.45, .05)], '#6f655a', 'WOOD', f.n); } g.box(f, 0, .35, f.L, .1, 0, .08, '#6f655a', 'WOOD', { back: true }); }),
      { ...front(Q, -1.9, 6.4, 8.6, (g, f) => { g.box(f, 0, 4.25, f.L, 1.45, 0, .15, '#b7a695', 'WOOD', { back: true, bottom: true }); for (let i = 0; i < 9; i++) g.quad(f, .55 + i * .85, 4.7 + (i % 3) * .1, .1, .62, .02, i % 2 ? '#a4594c' : '#9c8878'); }), near: undefined }] },
    add: [{ ...glass('front', .446, 3.6, .6, 1.75, '#c9c4b6', [2, 1]), wallAt: Q.world(-1, 8.4) }, { ...door(.649, white, .1), wallAt: Q.world(2.75, 8.4) }, { ...glass('front', .88, 3.5, .6, 1.75, '#c9c4b6', [2, 1]), wallAt: Q.world(7, 8.4) }],
  }],
]);
P = lot(4958.73, 3778.32, .0245, 227.0, 20, [4958.7, 3778.3]);
picture(5518, 'Chicago-Kansas City Expressway', [4959.9, 3725.72], [
  // Grey-green metal shop at the wood's edge: a broad plain gable with four small sliding windows in a row, dark brown trim, one
  // little vent near the peak.
  [2511757523, {
    parts: [P(-8.5, 8.5, -15.1, 15.1, 4.3, 7, 'gable', 'v')], style: steel('#a4a89c', '#5d554e', '#4d463f'), extra: { front: .0245, workshop: null },
    fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -8.5, 8.5, 15.12, (g, f) => { for (const u of [0, f.L - .2]) g.quad(f, u, 0, .2, 4.25, .05, '#4d463f'); g.quad(f, 0, 1.02, f.L, .04, .03, '#8c9085'); g.quad(f, 8.3, 5.75, .38, .38, .05, '#4a5560', 'GLASS'); })] },
    add: [.121, .351, .652, .882].map(u => ({ ...pair(u, 1.35, 1.15, .95), frame: '#5b534b' })), driveway: P.gravel(-10.5, 6, 5, 18),
  }],
]);
P = lot(3512.07, 3794.2, -1.5708, 230.16, 19.75, [3512.1, 3794.2]);
picture(5519, 'Chicago-Kansas City Expressway', [3482.68, 3751.63], [
  // Blue-grey machine shed up on the bank: slate wainscot, corner boards and door edges, pale ribbed roof, a pair of tall sliding
  // doors filling the gable end.
  [2330426931, {
    parts: [P(-7.4, 7.4, -13.2, 13.2, 4.9, 7.4, 'gable', 'v')], style: steel('#a3adb6', '#b9bfc2', '#4c5866'), maxDistance: 48, extra: { front: -1.5708, workshop: null },
    fit: { ...inside(base(.05)), ...shop, streetDetails: [front(P, -7.4, 7.4, 13.22, (g, f) => { const k = '#4c5866'; g.quad(f, 4, .1, 9.4, 4.5, .06, '#a9b3bb', 'METAL'); for (const u of [3.95, 8.65, 13.3]) g.quad(f, u, .1, .14, 4.5, .08, k); g.box(f, 1, 4.62, 13.6, .14, .16, .16, k, 'METAL', { bottom: true }); for (const u of [0, f.L - .3]) g.quad(f, u, 0, .3, 4.85, .05, k); }), side(P, 'left', -7.42, -13.2, 13.2, (g, f) => { for (const u of [0, f.L - .3]) g.quad(f, u, 0, .3, 4.85, .05, '#4c5866'); })] },
    add: [boards('left', 0, 1, 0, .9, '#4c5866', 'metal'), boards('front', 0, 1, 0, .9, '#4c5866', 'metal'), boards('right', 0, 1, 0, .9, '#4c5866', 'metal')],
  }],
]);

// ================================================= West side: Dickinson, Polk and the alleys

P = lot(-375.57, 1300.85, 4.6819, 235.48, 28, [-375.6, 1300.8]);
Q = lot(-436.29, 1320.93, 1.5449, 234.2, 26, [-436.3, 1320.9]);
picture(5521, 'Dickinson Street', [-409.51, 1295.95], [
  // Little portable cabin on the lawn: sea-green metal roof carried over a railed corner porch, putty boards, one white sash and a
  // heat pump on the wall.
  [622129278, {
    extra: { front: 4.6819 }, parts: [P(-3.8, 3.8, -2.5, 2.5, 2.55, 3.4, 'gable', 'u', roofed), ...rooms(P, 2.6, [-2.75, 3.75, -2.45, 2.45])], style: steelRoof(siding('#cfc8bd', '#8fae9d', trim)), fit: { ...inside(base(.3)), streetDetails: [posts(P, [[-3.7, 2.4], [-2.85, 2.4], [-3.7, -2.4]], .05, 2.5, trim, .13), side(P, 'left', -2.77, -2.45, 2.45, (g, f) => { g.face([f.p(0, 2.3, 0), f.p(f.L, 2.3, 0), f.p(f.L, 2.55, 0), f.p(f.L / 2, 3.35, 0), f.p(0, 2.55, 0)], '#cfc8bd', 'SIDING', f.n); }), front(P, -3.8, -2.75, 2.45, (g, f) => { g.box(f, 0, .05, f.L, .22, 0, 4.9, '#8f6f55', 'WOOD'); for (const y of [.42, 1.1]) g.box(f, .1, y, .9, .06, 0, .05, trim, 'PLAIN', { back: true }); for (let u = .2; u < .95; u += .15) g.box(f, u, .45, .04, .66, 0, .04, trim, 'PLAIN', { back: true }); }), side(P, 'left', -3.72, -2.4, 2.4, (g, f) => { for (const [a, b] of [[0, 1.6], [3, 4.8]]) { for (const y of [.42, 1.1]) g.box(f, a, y, b - a, .06, 0, .05, trim, 'PLAIN', { back: true }); for (let u = a + .1; u < b; u += .17) g.box(f, u, .45, .04, .66, 0, .04, trim, 'PLAIN', { back: true }); } }), front(P, -1, .7, 2.47, (g, f) => { g.quad(f, .1, .35, .14, 1.9, .05, trim); g.box(f, .7, .5, .85, .6, .36, .34, '#e3e5e4', 'METAL', { bottom: true }); disc(g, f, 1.02, .8, .22, .38, '#4d5254'); })] },
    add: [sash(.538, .75, null, 1.2, .95), { ...door(.561, white, .02, 'left'), wallAt: P.world(-2.75, .3) }],
  }],
]);
empty(625885320, 5521, 'Open mown lawn beside the gravel lane; no garage', [-390, 1308.3]);
picture(5522, 'Dickinson Street', [-409.51, 1295.95], [
  // Low white metal shed beside the new loft garage: plain walls, white roof, one small sign on the end.
  [479410871, {
    kind: 'garage', from: 'house', parts: [Q(-3.4, 3.4, -4.6, 4.6, 2.45, 3.4, 'gable', 'u')], style: steel('#e6e8e4', '#f0f1ee', '#eeefec'), extra: { front: 1.5449, workshop: null }, fit: { ...inside(base(.05)), ...shop, streetDetails: [side(Q, 'right', 3.42, -4.6, 4.6, (g, f) => { g.quad(f, 3, 1.5, .32, .2, .04, '#55585a'); for (const u of [5.2, 6.15]) g.quad(f, u, .05, .03, 2.05, .03, '#bfc2be'); })] },
    add: [],
  }],
]);
empty(1038657030, 5523, 'Shrubs, a white picket fence and open lawn; no garage', [-90.82, 1338.26]);
P = lot(-96.3, 1376.8, 6.4152, 240.96, 23.5, [-95.2, 1375.7]);
picture(5524, 'West Polk Street', [-117.89, 1352.27], [
  // Tall carriage garage behind the board fence: mint-green lap, broad white corner and frieze boards, grey hipped roof.
  [350087900, {
    extra: { front: 6.4152 }, parts: [P(-3.4, 3.4, -3.4, 3.4, 4.3, 6.1, 'hip', 'u')], style: siding('#a5c4a0', '#918f8c', '#ece9da'), fit: { ...inside(base(.1)), streetDetails: [front(P, -3.4, 3.4, 3.42, band), side(P, 'right', 3.42, -3.4, 3.4, band), side(P, 'left', -3.42, -3.4, 3.4, band)] },
    add: [sash(.662, .8, null, .6, 1.25)],
  }],
]);

// ================================================= The alley garages off Cherry and Locust

P = lot(391.25, 1383.15, 6.277, 241.47, 34.75, [390.9, 1383.5]);
Q = lot(389.22, 1361.81, 6.277, 241.59, 13.25, [389.2, 1361.8]);
S = lot(377.71, 1360.89, 6.2753, 241.9, 12.25, [377.7, 1360.9]);
picture(5527, 'West Polk Street', [393.89, 1342.48], [
  // Two-car garage in dark red tile brick: pale metal hipped roof, both old tilt-up doors standing open over a flaking white post.
  [572719686, {
    parts: [Q(-3.6, 3.6, -3.3, 3.3, 2.45, 3.95, 'hip', 'u')], style: { ...brick('#8d5043', '#bcbeb9', '#e9e7df'), roofMaterial: 'metal' }, driveway: Q.gravel(0, 3.3, 5.6, 13),
    fit: { ...inside(base(.02)), streetDetails: [front(Q, -3.6, 3.6, 3.32, (g, f) => { const w = '#e9e7df'; for (const u of [.98, 3.95]) { g.quad(f, u, .02, 2.45, 2.12, .03, '#262321'); g.box(f, u, 2.02, 2.45, .07, .55, .6, '#dcd9d0', 'WOOD', { bottom: true }); } for (const u of [.82, 3.45, 6.4]) g.quad(f, u, 0, u === 3.45 ? .5 : .16, 2.35, .06, w, 'WOOD'); g.quad(f, .82, 2.14, 5.74, .22, .06, w, 'WOOD'); g.quad(f, .02, 0, .12, 2.35, .05, w); })] },
    add: [], planting: [bush(.864, 1, .9, '#5c7443', .8, 'left'), bush(.227, 1.5, 1.3, '#4e6b37', 1.6, 'right')],
  }],
  // Flat-roofed garage in bright brick red, metal parapet cap, a wide plain white overhead door.
  [301246926, {
    parts: [S(-3.55, 3.5, -3.8, 3.8, 2.1, 2.1, 'flat', 'u')], style: { ...brick('#b0513a', '#c3c5c4', '#c9ccca') }, fit: { ...inside(base(.02)), streetDetails: [front(S, -3.55, 3.5, 3.82, (g, f) => { g.quad(f, .85, .02, 4.75, 1.95, .04, '#e9ebea'); for (const y of [.5, .98, 1.46]) g.quad(f, .85, y, 4.75, .03, .05, '#c6c9c8'); g.quad(f, 5.62, .02, .35, 1.95, .04, '#dedbd0', 'WOOD'); })] },
    add: [], driveway: S.drive(-.4, 3.8, 5, 12),
  }],
], [
  // Low grey-shingled garage behind the flower bed, brick flue on the ridge.
  [22034548, siding('#dcd6c6', '#7d7470', trim), { parts: [P(-4.6, 4.6, -2.5, 2.5, 2.9, 4.2, 'gable', 'u')] }],
]);
P = lot(376.99, 1326.0, 3.1352, 241.86, 15.5, [377, 1326]);
picture(5528, 'West Polk Street', [393.89, 1342.48], [
  // White lap garage at the head of the alley: green shingles, front gable, wide pale-grey door, a blanked-off window on the side.
  [1061996436, {
    parts: [P(-3.65, 3.65, -3.9, 3.9, 2.75, 4.45, 'gable', 'v')], style: siding('#eeeeec', '#587262', trim), fit: { ...inside(base(.05)), streetDetails: [side(P, 'right', 3.67, -3.9, 3.9, (g, f) => { g.quad(f, 3.7, .95, 1, 1.35, .05, '#dfe2e4'); })] },
    add: [overhead(.515, 4.6, 2.05, 'front', '#dfe3e6')], driveway: P.drive(.1, 3.9, 6, 15),
  }],
]);
P = lot(318.35, 1158.2, 1.5708, 241.18, 16.75, [320.5, 1161]);
Q = lot(317.7, 1143.0, 1.5512, 240.79, 17.5, [322.9, 1146]);
picture(5529, 'Elm Street', [338.99, 1160.29], [
  // White lap ranch under a rosy brown roof: an arched gable porch on black iron posts, black glazed door, plum shutters, a black
  // paired sash at the right and three clipped boxwood blocks.
  [919, {
    parts: [P(-6.8, 6.75, -5.3, 5.3, 3, 5.3, 'gable', 'u')], style: siding('#eeeeec', '#a47e70', trim), entryWalk: P.walk(-1.5, 7),
    fit: { ...inside(P.raise(.6, '#a3957f', 'weathered-concrete')), streetDetails: [front(P, -3.2, .15, 6.72, (g, f) => { const m = '#4a2630'; for (const u of [.1, 2.65]) g.box(f, u, 2.55, .6, .5, .02, .1, m, 'PLAIN', { back: true, bottom: true }); for (const s of [0, 1]) g.face([f.p(s ? f.L + .15 : -.15, 3.02, .1), f.p(s ? f.L + .15 : -.15, 2.86, .1), f.p(f.L / 2, 3.88, .1), f.p(f.L / 2, 4.05, .1)], trim, 'PLAIN', f.n); })] },
    add: [{ ...porch(.266, .513, 1.4, 'gable', 2, { ...iron('#2b2b2e'), roofRise: .95, concreteColour: '#b3aa9c' }) }, door(.395, '#2a2427', .2), ...[.328, .458].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.7 })), shut(sash(.21, .75, null, .95, 1.2), '#4a2630'), shut(sash(.587, .75, null, .95, 1.15), '#4a2630'), { ...shut(framed(pair(.856, 1.45, .65, 1.4), '#2a2427'), '#4a2630') }, P.chimney(-2.5, -.4, 5.95, '#a5604f', .5, .5), drain(.993)],
    planting: [{ kind: 'hedge', u: .199, w: 2.4, h: 1.05, out: 1.3, colour: '#5d7440' }, { kind: 'hedge', u: .598, w: 2.3, h: 1, out: 1.6, colour: '#5d7440' }, { kind: 'hedge', u: .79, w: 2.9, h: .95, out: .9, colour: '#5d7440' }],
  }],
  // Pale lap garage set back beside it: grey front gable roof, wide door standing open.
  [908, {
    extra: { ...Q.outline([-3.2, 1.4], [3, 1.4], [3, -5.1], [-3.2, -5.1]) }, parts: [Q(-3.2, 3, -5.1, 1.4, 2.55, 4.05, 'gable', 'v')], style: siding('#e6e6e0', '#bab8b3', trim), fit: { ...inside(base(.02)), streetDetails: [front(Q, -3.2, 3, 1.42, (g, f) => { g.quad(f, .4, .02, 5.2, 2.28, .04, '#4a2b24'); g.quad(f, .4, .02, 5.2, .5, .05, '#2c211e'); for (const u of [.28, 5.6]) g.quad(f, u, 0, .12, 2.42, .06, trim); g.quad(f, .28, 2.3, 5.44, .14, .06, trim); g.box(f, 2.95, 3.1, .3, .16, .16, .16, '#d8d9d6', 'PLAIN', { bottom: true }); })] },
    add: [], driveway: Q.drive(0, 1.4, 5.4, 17),
  }],
]);
P = lot(1178.94, 1214.74, .1732, 235.0, 22, [1178.5, 1215]);
picture(5530, 'Jennifer Lane', [1200.92, 1171.62], [], [
  // Derelict red-brown panelled house at the wood's edge: very low front gable, white skirt, a deep porch cut from the left side.
  [101639103, siding('#8f5548', '#8d8379', '#6f625a'), { parts: [P(-4, 4, -8.2, 8.2, 2.9, 3.7, 'gable', 'v')] }],
]);
empty(850947847, 5530, 'Mown grass and a heap of scrap in front of the old house; no shed', [1181.36, 1202.24]);
P = lot(511.2, 1473.1, 4.7338, 237.65, 8, [510.1, 1470.3]);
picture(5531, 'Trenton Street', [498.99, 1485.61], [
  // Greige lap ranch beside the lane: slate-blue shutters, light grey roof with a metal stove pipe, tan foundation turning to
  // white lattice where the ground drops at the right.
  [237342882, {
    kind: 'house', extra: { front: 4.7338, ...P.outline([-5.9, 4], [5.8, 4], [5.8, -4], [-5.9, -4]) }, parts: [P(-5.9, 5.8, -4, 4, 2.95, 4.25, 'gable', 'u')], style: siding('#d0c8bb', '#a2a3a6', trim), fit: { ...inside(P.raise(.4, '#c9a97f', 'weathered-concrete')), streetDetails: [front(P, 2.6, 5.8, 4.03, (g, f) => { g.quad(f, 0, 0, f.L, .42, .02, '#e9eae6'); for (let u = 0; u < f.L - .3; u += .3) for (const s of [0, 1]) g.face([f.p(u + s * .3, .02, .03), f.p(u + s * .3 + .05, .02, .03), f.p(u + (1 - s) * .3 + .05, .4, .03), f.p(u + (1 - s) * .3, .4, .03)], '#a9a79f', 'PLAIN', f.n); })] },
    add: [shut(pair(.197, 1.35, .85, 1.35), '#4f6072'), shut(sash(.726, .95, null, .95, 1.2), '#4f6072'), P.chimney(.9, -.2, 5.1, '#8f969b', .24, .24, 'metal'), drain(.013), drain(.987), { kind: 'service-meter', face: 'front', u: .051 }],
  }],
]);
P = lot(512.68, 1506.61, 4.6899, 237.33, 9.5, [512.4, 1507]);
picture(5532, 'Trenton Street', [498.99, 1485.61], [
  // Narrow two-storey carriage house in white lap: an old overhead door with a row of painted-out lights, a plain walk door
  // tight beside it, a small loft window above.
  [344875846, {
    extra: { ...P.outline([-4.05, 3.5], [.3, 3.5], [.3, -3.5], [-4.05, -3.5]) }, parts: [P(-4.05, .3, -3.5, 3.5, 4.1, 5.7, 'gable', 'v')], style: siding('#e9e7dc', '#7f7a74', trim), fit: { ...inside(base(.05)), streetDetails: [front(P, -4.05, .3, 3.52, (g, f) => { g.quad(f, .1, .02, 2.5, 2.2, .03, trim); g.quad(f, .2, .02, 2.3, 2.1, .05, '#e4e4dc'); for (const y of [.55, 1.08, 1.6]) g.quad(f, .2, y, 2.3, .03, .06, '#bdbdb4'); for (let i = 0; i < 4; i++) g.quad(f, .3 + i * .55, 1.17, .45, .34, .07, i > 2 ? '#3f4447' : '#d2a294'); g.quad(f, 3.15, .02, .95, 2.15, .04, trim); g.quad(f, 3.23, .02, .8, 2.05, .06, '#f0f0ec'); g.quad(f, 2.75, 1.5, .28, .2, .05, '#b5483d'); })] },
    add: [sash(.563, .75, null, 2.95, .75)], driveway: P.drive(-2.4, 3.5, 3.6, 9),
  }],
]);
empty(1043808258, 5533, 'Open gravel yard with parked trailers and two blue shipping containers; no building', [675.04, 2302.39]);

// ================================================= West Calhoun, Simpson Park and Samuel Street

P = lot(-738.18, 1807.66, 4.7159, 227.79, 26, [-738.7, 1807.8]);
picture(5537, 'Highland Avenue', [-767.94, 1796.52], [
  // Long flat-topped white garage: two overhead doors, each with four small dark lights, one tall dark window on the end wall.
  [107175182, {
    extra: { front: 4.7159 }, parts: [P(-4.25, 4.2, -3.2, 3.2, 2.05, 2.05, 'flat', 'u')], style: siding('#eeeeec', '#c9c9c4', trim), fit: { ...inside(base(.1)), streetDetails: [front(P, -4.25, 4.2, 3.22, (g, f) => { for (const u of [.6, 4.15]) { g.quad(f, u - .1, 0, 3.15, 2.2, .03, trim); g.quad(f, u, .02, 2.95, 1.98, .05, '#e9ebea'); for (const y of [.5, 1, 1.5]) g.quad(f, u, y, 2.95, .025, .06, '#c6c9c8'); for (let i = 0; i < 4; i++) g.quad(f, u + .3 + i * .64, 1.12, .44, .24, .07, '#2c3133', 'GLASS'); } })] },
    add: [{ ...sash(.436, .85, null, .45, 1.6, 'left') }], driveway: P.drive(0, 3.2, 7, 24),
  }],
]);
P = lot(-792.8, 1812.82, 1.4264, 225.27, 22, [-795.3, 1812.8]);
picture(5538, 'Highland Avenue', [-767.94, 1796.52], [
  // Park picnic shelter: burgundy metal gable roof with boarded ends on eight timber posts with paired braces, a slab, tables in
  // rows, a brown board bin enclosure at the left corner.
  [208077322, {
    extra: { front: 1.4264 }, kind: 'shed', from: 'house', parts: [P(-5.6, 5.6, -3.6, 3.6, 2.45, 3.8, 'gable', 'u', roofed)], style: steelRoof(siding('#6d4a42', '#843f4a', '#5d3d38')),
    fit: { ...inside(base(.02)), streetDetails: [posts(P, [-5.2, -1.75, 1.75, 5.2].flatMap(u => [[u, 3.2], [u, -3.2]]), 0, 2.5, '#6a4f42', .2), front(P, -5.6, 5.6, 3.5, (g, f) => { g.box(f, 0, 0, f.L, .06, 0, 7, '#aaa69c', 'CONCRETE'); }), ...[3.2, -3.2].map(v => front(P, -5.6, 5.6, v, (g, f) => { g.box(f, 0, 2.28, f.L, .16, .06, .12, '#5d3d38', 'WOOD', { back: true, bottom: true }); for (const c of [.4, 3.85, 7.35, 10.8]) for (const s of [-1, 1]) if (c + s * .7 > 0 && c + s * .7 < f.L) for (const d of [.04]) g.face([f.p(c, 1.5, d), f.p(c, 1.72, d), f.p(c + s * .68, 2.35, d), f.p(c + s * .68, 2.13, d)], '#6a4f42', 'WOOD', f.n); })),
      ...['right', 'left'].map(k => side(P, k, k === 'right' ? 5.6 : -5.6, -3.6, 3.6, (g, f) => g.face([f.p(.1, 2.45, 0), f.p(f.L - .1, 2.45, 0), f.p(f.L / 2, 3.72, 0)], '#7c4a45', 'WOOD', f.n))),
      ...[1.4, -1.4].flatMap(v => [-3.4, 0, 3.4].map(u => front(P, u - 1.1, u + 1.1, v, (g, f) => { g.box(f, 0, .7, f.L, .06, 0, .8, '#8f8a80', 'METAL', { back: true, bottom: true }); for (const d of [.55, -.9]) g.box(f, 0, .4, f.L, .05, d, .28, '#8f8a80', 'METAL', { back: true, bottom: true }); for (const w of [.3, 1.85]) g.box(f, w, .06, .06, .64, -.1, .5, '#5b5852', 'METAL', { back: true }); }))),
      front(P, -7.1, -5.7, 3.6, (g, f) => g.box(f, 0, 0, f.L, 1.3, 0, 1.3, '#4d3a33', 'WOOD', { back: true }))] },
    add: [],
  }],
]);
P = lot(-534.86, 1820.51, 3.0771, 231.62, 19.5, [-534.9, 1820.5]);
picture(5539, 'Clay Street', [-535.27, 1843.31], [
  // White lap bungalow with a deep front porch: red brick piers with stone caps, tapered white columns at the corners, lap half
  // walls over lattice, brown steps, tall brick chimney through a brown hipped roof.
  [426798872, {
    extra: { front: 3.0771, ...P.outline([-5, 8.2], [3.5, 8.2], [3.5, -8.2], [-5, -8.2]) }, parts: [P(-5, 3.5, -8.2, 8.2, 3.3, 5.9, 'hip', 'v', roofed), ...rooms(P, 3.3, [-4.9, 3.4, -8.1, 5.6])], style: siding('#eceeea', '#8f7f74', trim), entryWalk: P.walk(-.85, 9.6),
    fit: { ...inside(P.raise(.75, '#8f8a82', 'block')), streetDetails: [front(P, -4.95, 3.45, 8.1, (g, f) => { const b = '#9a4b3c', cap = '#d9d6cc'; g.box(f, .4, .62, f.L - .8, .12, -.1, 2.4, '#8d8a84', 'WOOD', { bottom: true }); for (const u of [0, 2.45, 4.75, 7.8]) { g.box(f, u, 0, .6, 1.42, .04, .6, b, 'BRICK', { back: true }); g.box(f, u - .05, 1.42, .7, .1, .1, .7, cap, 'STONE', { back: true, bottom: true }); } for (const u of [.1, 7.9]) { g.face([f.p(u, 1.52, 0), f.p(u + .4, 1.52, 0), f.p(u + .32, 3.05, -.05), f.p(u + .08, 3.05, -.05)], trim, 'PLAIN', f.n); for (const s of [0, .4]) g.face([f.p(u + s, 1.52, 0), f.p(u + s, 1.52, -.4), f.p(u + (s ? .32 : .08), 3.05, -.3), f.p(u + (s ? .32 : .08), 3.05, -.05)], trim, 'PLAIN'); } g.box(f, 0, 3, f.L, .3, 0, .25, '#e6e3d8', 'PLAIN', { back: true, bottom: true }); for (const [a, z] of [[.6, 2.45], [5.35, 7.8]]) { g.quad(f, a, 0, z - a, .68, -.08, '#c9cbc7'); for (let u = a; u < z - .25; u += .27) for (const s of [0, 1]) g.face([f.p(u + s * .27, .04, -.07), f.p(u + s * .27 + .05, .04, -.07), f.p(u + (1 - s) * .27 + .05, .64, -.07), f.p(u + (1 - s) * .27, .64, -.07)], '#eceeea', 'PLAIN', f.n); g.box(f, a, .68, z - a, .7, -.05, .14, '#d3d7d6', 'SIDING', { back: true }); } for (let i = 0; i < 4; i++) g.box(f, 3.05, 0, 1.7, .74 - i * .18, i * .28, .28, '#6b3f36', 'WOOD'); })] },
    add: [{ ...door(.524, white, .1), wallAt: P.world(-.55, 5.6) }, { ...pair(.819, 1.6, .6, 1.45), wallAt: P.world(1.9, 5.6) }, { ...pair(.205, 1.5, .6, 1.45), wallAt: P.world(-3.2, 5.6) }, ...[.226, .591].map(v => sash(v, .9, null, .6, 1.4, 'right')), ...[.774, .409].map(v => sash(v, .9, null, .6, 1.4, 'left')), P.chimney(2.3, 3.4, 6.3, '#a5543f', .55, .55)],
  }],
]);
P = lot(-1239.49, 1840.47, 3.1808, 224.66, 18, [-1236.7, 1841.6]);
Q = lot(-1248.12, 1832.36, 3.1162, 225.06, 26.25, [-1248.1, 1832.4]);
picture(5540, 'Clay Street', [-1241.05, 1861.41], [
  // Small white lap house with grey shingles: a forward wing with a paired sash at the left, a front gable behind the maple, and a
  // blue-skirted deck with broad white rail boards and steps up to the storm door.
  [1523904215, {
    extra: { front: 3.1808, ...P.outline([-5.75, 4.5], [5.8, 4.5], [5.8, -4.5], [-5.75, -4.5]) }, parts: [P(-5.7, -1.9, -4.5, 4.45, 3.15, 5.5, 'gable', 'u'), P(-1.94, 5.75, -4.5, 3.6, 3.1, 5.2, 'gable', 'v')], style: siding('#eff0ee', '#8d9194', trim), entryWalk: P.walk(.45, 7.4),
    fit: { ...inside(P.raise(.45, '#3d5870', 'block')), streetDetails: [front(P, -1.85, 2.8, 5.5, (g, f) => { const b = '#3d5870', w = trim; g.box(f, 0, 0, f.L, .5, 0, 1.85, b, 'WOOD'); for (let i = 0; i < 3; i++) g.box(f, 1.35, 0, 1.9, .42 - i * .14, .28 + i * .28, .28, b, 'WOOD'); for (const [a, z] of [[0, 1.3], [3.3, 4.65]]) { for (const y of [.72, 1.05, 1.38]) g.box(f, a, y, z - a, .2, 0, .05, w, 'WOOD', { back: true, bottom: true }); for (const u of [a, z - .1]) g.box(f, u, .5, .1, 1.12, .05, .05, w, 'WOOD', { back: true }); } g.box(f, 3.25, 0, .1, 1.5, .85, .1, w, 'WOOD', { back: true }); })] },
    add: [{ ...pair(.166, 1.75, .65, 1.6), wallAt: P.world(-3.8, 4.45) }, { ...door(.524, white, .05), wallAt: P.world(.3, 3.6) }, { ...sash(.847, .85, null, .85, 1.3), wallAt: P.world(4, 3.6) }],
  }],
], [
  [1727589927, siding('#eceeea', '#8d9194', trim)],
]);

// ================================================= North-west lanes and Fair Street

P = lot(-622.25, 920.05, 3.3627, 229.75, 28.5, [-609.3, 920]);
picture(5541, 'Miller Street', [-638.57, 943.1], [
  // White lap ranch on the bank among oaks: midnight-blue roof, amber three-light window at the left, a sunflower-yellow door at
  // the head of a railed timber deck.
  [764, {
    kind: 'house', parts: [P(-6.6, 6.6, -4.7, 4.7, 2.75, 4.2, 'gable', 'u')], style: siding('#eceeef', '#4a5162', trim), fit: { ...inside(base(.4)), streetDetails: [front(P, -6.4, -1.9, 4.72, (g, f) => { g.quad(f, 0, -2, f.L, 2.5, .03, trim); g.quad(f, .15, -2, f.L - .3, 2.35, .05, '#e3e5e4'); for (let i = 0; i < 6; i++) g.quad(f, .38 + i * .66, -.12, .48, .3, .07, '#39424a', 'GLASS'); g.quad(f, .15, -.35, f.L - .3, .03, .07, '#c3c7c7'); })] },
    add: [{ ...three(.167, 2.4, .7, 1.25), frame: '#8a5f42' }, door(.364, '#e0a32c', .1), pair(.606, 1, .85, 1.1), pair(.856, 1, .85, 1.1), porch(.265, .659, 2, 'none', 0, { railing: true, colour: '#94694a', deckColour: '#94694a', stepAt: .86 }), drain(.989)],
    planting: [bush(.742, 1.8, .7, '#5f7f45', 1.4), bush(.909, 1.4, .8, '#55763f', 1.2)],
  }],
]);
P = lot(-625.35, 979.25, .7289, 228.34, 12, [-624.3, 983.1]);
picture(5542, 'Miller Street', [-638.57, 943.1], [
  // Low cream garage beside the lane: ribbed tan boards on the long front, white gable end, pale metal roof edged in slate.
  [801, {
    parts: [P(-3.7, 3.75, -2.55, 2.5, 2.45, 3.4, 'gable', 'u')], style: steelRoof(siding('#e9e6da', '#e3e5e4', '#8b9aa8')), fit: { ...inside(base(.05)), streetDetails: [front(P, -3.7, 3.75, 2.52, (g, f) => { for (let u = .4; u < f.L; u += .4) g.quad(f, u, .05, .04, 2.3, .02, '#cdc3a0'); g.quad(f, 6.1, .75, .34, .95, .08, '#8f9599'); })] },
    add: [boards('front', 0, .993, 0, 2.38, '#ddd3b0'), door(.094, white, .05)],
    planting: [bush(.416, 1.7, .7, '#4f7038', .8), bush(.725, 1.5, .6, '#4f7038', .8), bush(.374, 2.6, 1.5, '#5d8040', 1.6, 'right')],
  }],
]);
P = lot(873.44, -2665.4, 6.2693, 250.61, 32, [880.8, -2668.5]);
Q = lot(878.32, -2686.92, 6.2708, 251.16, 10.75, [878.3, -2686.9]);
picture(5543, 'Liv 228', [889.91, -2699.04], [
  // Long grey-sided home end-on to its deck: white gable end with a dark glass door and coach lamps, black-shuttered paired sash,
  // charcoal roof, pale block skirting.
  [82276015, {
    kind: 'house', parts: [P(-10.4, 10.35, -4.25, 4.2, 2.8, 4.05, 'gable', 'u')], style: siding('#a3a6a4', '#5c5f62', trim),
    fit: { ...inside(P.raise(.5, '#c4c0b4', 'block')), streetDetails: [side(P, 'left', -10.42, -4.25, 4.2, (g, f) => g.face([f.p(0, 2.7, .05), f.p(f.L, 2.7, .05), f.p(f.L, 2.85, .05), f.p(f.L / 2, 3.95, .05), f.p(0, 2.85, .05)], '#eceeec', 'SIDING', f.n)), side(P, 'left', -13.3, -3.6, 3.4, (g, f) => { g.box(f, 0, 0, f.L, .42, 0, 2.8, '#8a6a50', 'WOOD', { back: true }); g.box(f, 2.4, .42, 1.6, .72, -.6, .8, '#3c3f42', 'METAL', { back: true }); for (const u of [.6, 5]) g.box(f, u, .42, .6, .85, -.9, .6, '#6f6257', 'WOOD', { back: true }); })] },
    add: [boards('left', 0, 1, 0, 2.3, '#eceeec'), shut(pair(.125, 1.6, .6, 1.35), '#26282b'), sash(.429, .9, null, .75, 1.15), pair(.723, 1.5, .75, 1.15), shut(sash(.147, .7, null, .75, 1.2, 'left'), '#26282b'), { ...door(.668, '#2b2d30', .05, 'left'), w: 1.5 }, ...[.515, .893].map(u => ({ kind: 'lantern', u, face: 'left', y: 1.75 }))],
    planting: [bush(.053, 1, .7, '#55763f', .8), bush(.202, 1.2, .5, '#55763f', .7)],
  }],
  // Sage-green steel carport: rounded-shouldered roof sheet, ribbed sides, open front with dark arched frames.
  [85946558, {
    parts: [Q(-2.8, 2.8, -3.2, 3.2, 2.2, 2.85, 'gable', 'v', roofed)], style: steel('#c3c8c4', '#84998c', '#5d7467'),
    fit: { ...inside(base(.02)), streetDetails: [side(Q, 'left', -2.76, -3.2, 3.2, (g, f) => { g.box(f, 0, 0, f.L, 1.75, 0, .05, '#d2d6d2', 'METAL', { back: true }); g.box(f, 0, 1.72, f.L, .5, .02, .08, '#84998c', 'METAL', { back: true }); }), side(Q, 'right', 2.76, -3.2, 3.2, (g, f) => g.box(f, 0, 0, f.L, 2.2, 0, .05, '#a7ada9', 'METAL', { back: true })), ...[3.1, 1, -1.1, -3.1].map(v => front(Q, -2.76, 2.76, v, (g, f) => { const k = v > 3 ? '#5d7467' : '#6d7672'; for (const u of [0, f.L - .1]) g.box(f, u, 0, .1, 2.2, 0, .1, k, 'METAL', { back: true }); for (const s of [0, 1]) g.face([f.p(s * f.L, 2.12, .02), f.p(s * f.L, 2.24, .02), f.p(f.L / 2, 2.82, .02), f.p(f.L / 2, 2.68, .02)], k, 'METAL', f.n); }))] },
    add: [],
  }],
]);
P = lot(487.75, 992.05, 3.1166, 241.6, 12, [486.9, 991.5]);
picture(5544, '11th Street', [458.97, 1006.04], [
  // White garage by the road: narrow overhead door in the end gable, grey walk door and a little black-shuttered slider on the
  // long side, a satellite dish on the shingles.
  [810, {
    parts: [P(-3.5, 3.45, -4, 4, 2.5, 3.75, 'gable', 'v')], style: siding('#eeefec', '#8f8e8d', trim), fit: { ...inside(base(.05)), streetDetails: [side(P, 'left', -2.7, -4, 4, (g, f) => { g.box(f, 1.95, 2.7, .06, .5, 0, .06, '#54585a', 'METAL', { back: true }); disc(g, f, 2, 3.35, .34, .1, '#e3e5e4', 0, 2 * Math.PI, 12); })] },
    add: [overhead(.633, 2.5, 2.05), { ...glass('left', .225, 1, 1.45, .6, trim, [2, 1]), shutters: '#2e3032' }, { ...door(.762, '#9aa1a5', .02, 'left') }, drain(.981, 'left')], driveway: P.gravel(.9, 4, 4, 11),
  }],
]);
P = lot(451.65, 964.85, .0315, 240.66, 20, [446.6, 962.7]);
picture(5545, '11th Street', [458.97, 1006.04], [
  // Tall white Colonial seen across its back lawn: rosy grey roof carried out over a two-storey porch on square white posts, slate
  // shutters, a glazed door under a lantern, clipped shrubs along the slab.
  [794, {
    storeys: 2, parts: [P(-6.3, 6.35, -5.95, 5.9, 5.4, 9, 'gable', 'u', roofed), ...rooms(P, 5.4, [-6.25, 6.3, -4.1, 5.85])], style: siding('#ecedea', '#a89d97', trim),
    fit: { ...inside(base(.3)), streetDetails: [front(P, 2.5, -6.25, -5.7, (g, f) => { g.box(f, 0, 0, f.L, .28, .1, 1.7, '#b9b6ae', 'CONCRETE'); for (const u of [.02, 2.75, 8.5]) g.box(f, u, .28, .24, 5, 0, .24, trim, 'PLAIN', { back: true }); })] },
    add: [shut(pair(.167, 1.6, 1, 1.15, 'back'), '#565c62'), shut(pair(.151, 1.5, 3.55, 1.25, 'back'), '#565c62'), { ...shut(door(.43, white, .2, 'back'), '#565c62') }, shut(sash(.669, .95, null, .75, 1.45, 'back'), '#565c62'), shut(sash(.884, .95, null, .75, 1.45, 'back'), '#565c62'), ...[.542, .789].map(u => shut(sash(u, .9, null, 3.5, 1.25, 'back'), '#565c62')), { kind: 'lantern', u: .335, face: 'back', y: 1.75 },
      door(.498, '#3e4a55', .2), ...[.147, .323, .673, .849].flatMap(u => [shut(sash(u, .95, null, .8, 1.4), '#565c62'), shut(sash(u, .95, null, 3.5, 1.3), '#565c62')])],
    planting: [...[.255, .375, .518, .693].map((u, i) => bush(u, 1.2, i % 2 ? .6 : .75, '#7f9a4b', 2.4, 'back'))],
  }],
]);
P = lot(1070.81, -2260.52, 6.2709, 254.61, 30.5, [1077.7, -2256.5]);
Q = lot(1050.33, -2248.14, 6.2844, 255.14, 20, [1048.8, -2248.3]);
picture(5546, 'West Sioux Drive', [1035.47, -2293.66], [], [
  // Low dark brick house almost lost behind maples and clipped yews.
  [87852182, brick('#7a5549', '#75655c', '#cfc4b0')],
  // Brown board garage across the gravel: front gable, two chocolate overhead doors.
  [89556709, siding('#84695a', '#85827a', '#6f5648', { garage: doors(2, 'front', '#54332b') }), { kind: 'garage', roofType: 'gable' }],
]);
P = lot(1035.11, -2316.17, 3.1327, 254.8, 20, [1036.6, -2316.2]);
picture(5547, 'West Sioux Drive', [1035.47, -2293.66], [
  // Small old white lap garage: a very low gable edged with rusty shingles, white overhead door, half-glazed walk door at the right.
  [84878591, {
    parts: [P(-3.05, 3.05, -3.9, 3.9, 2.05, 2.7, 'gable', 'v')], style: siding('#e6e8e6', '#9d6f5f', trim), fit: inside(base(.03)),
    add: [overhead(.377, 3.3, 1.9, 'front', '#e9ebea'), { ...door(.82, white, .02), h: 1.9 }], planting: [bush(.077, .5, .4, '#8f4a3c', .5, 'right')],
  }],
]);
P = lot(-236.35, 2191.78, 4.7308, 229.41, 25, [-236.3, 2191.8]);
picture(5548, 'West 3rd Street', [-226.21, 2161.18], [
  // White lap cottage behind the board fence, end-on to the yard: silver roof, a grey louvre under the peak, one brown window.
  [453184479, {
    extra: { front: 4.7308 }, kind: 'house', parts: [P(-4.1, 4.1, -4, 4, 2.95, 4.5, 'gable', 'u')], style: steelRoof(siding('#e6e7e4', '#dadcd9', trim)), fit: { ...inside(base(.3)), streetDetails: [side(P, 'left', -4.12, -4, 4, (g, f) => { g.quad(f, 3.45, 3.1, .9, .65, .05, '#aeb1b0'); for (let y = 3.18; y < 3.7; y += .13) g.quad(f, 3.5, y, .8, .04, .06, '#8d9191'); })] },
    add: [framed(sash(.275, .85, null, .9, 1.25, 'left'), '#8b7563'), door(.5, white, .15), pair(.206, 1.3, .85, 1.25), pair(.795, 1.3, .85, 1.25), P.chimney(1.9, .3, 5.1, '#96604e', .5, .5)],
  }],
]);
P = lot(21.8, 1977.1, 1.5411, 236.93, 24.25, [20, 1976.3]);
Q = lot(8.4, 1957.66, 1.6041, 237.57, 37.5, [7.9, 1957.7]);
picture(5549, 'Cherry Street', [48.81, 1941.4], [
  // Big tan clapboard Victorian: rose-brown roof with butter-yellow gables to the street and to the side, cream casings, a low
  // gabled entry wing with a plum roof, a hooded side porch and a dark deck.
  [769908284, {
    extra: { front: 1.5411 }, storeys: 2, parts: [P(-4.75, 4.75, -7.85, 6.1, 5.7, 8.9, 'hip', 'v'), P(-4.75, 1.6, 1, 6.5, 5.7, 8.5, 'gable', 'v', roofed), P(-.5, 4.8, -4.9, -.2, 5.7, 8.5, 'gable', 'u', roofed), P(-4.5, -.6, 6.06, 7.9, 4.4, 5.9, 'gable', 'v')], style: siding('#b59f8b', '#957a6e', '#ecdcb6'),
    fit: { ...inside(base(.5)), streetDetails: [front(P, -4.75, 1.6, 6.5, peakFace(5.75, 8.3, '#dfc48f')), side(P, 'right', 4.8, -4.9, -.2, peakFace(5.75, 8.3, '#dfc48f')), front(P, -4.5, -.6, 7.92, peakFace(4.45, 5.75, '#dfc48f')), front(P, -5.9, 3.9, 8.6, (g, f) => { const b = '#59352d'; g.box(f, 0, 0, f.L, .5, 0, 2.4, '#6a4237', 'WOOD', { back: true }); g.box(f, 0, 1.3, f.L, .08, 0, .08, b, 'WOOD', { back: true, bottom: true }); for (let u = 0; u < f.L; u += .35) g.box(f, u, .5, .06, .82, 0, .06, b, 'WOOD', { back: true }); }), front(P, -4.3, -1, 8.9, (g, f) => { g.face([f.p(-.2, 3, .1), f.p(f.L + .2, 3, .1), f.p(f.L + .1, 3.6, -.95), f.p(-.1, 3.6, -.95)], '#6a5653', 'SHINGLE'); g.box(f, -.2, 2.85, f.L + .4, .15, .1, .12, '#ecdcb6', 'PLAIN', { bottom: true, back: true }); for (const u of [0, f.L - .14]) g.box(f, u, .5, .14, 2.4, 0, .14, '#ecdcb6', 'PLAIN', { back: true }); })] },
    add: [{ ...door(.226, '#7a4b36', .1), wallAt: P.world(-2.6, 7.9) }, { ...pair(.805, 1.4, 3.5, 1.55), wallAt: P.world(2.9, 6.1) }, { ...pair(.805, 1.5, .4, 2), wallAt: P.world(2.9, 6.1) }, { ...sash(.226, .9, null, 2.55, 1.1), wallAt: P.world(-2.6, 7.9) }, sash(.248, 1.1, null, 3.4, 1.5, 'right'), sash(.248, 1.1, null, .6, 1.6, 'right'), sash(.463, .9, null, 3.6, 1.3, 'right'), sash(.667, 1, null, 3.4, 1.5, 'right'), sash(.667, 1, null, .6, 1.6, 'right'), sash(.895, .9, null, .7, 1.5, 'right'), ...[.721, .467, .181].flatMap(v => [sash(v, .9, null, .7, 1.5, 'left'), sash(v, .9, null, 3.5, 1.4, 'left')])],
  }],
  // Bright blue flat-roofed garage: white walk door at the left, a run of cream doors down the side.
  [525961143, {
    extra: { front: 1.6041 }, parts: [Q(-3.4, 3.35, -3.9, 3.85, 2.35, 2.35, 'flat', 'u')], style: siding('#4f74aa', '#a08c80', '#e9e9e2'), fit: { ...inside(base(.03)), streetDetails: [side(Q, 'right', 3.37, -3.9, 3.85, (g, f) => { for (const u of [.4, 4]) { g.quad(f, u, .03, 3.2, 2.4, .04, '#ece8d2'); g.quad(f, u + 1.57, .03, .05, 2.4, .06, '#b9b49d'); } g.quad(f, 0, .03, .25, 2.9, .05, '#ece8d2'); })] },
    add: [door(.094, white, .02), { kind: 'service-meter', face: 'front', u: .22 }],
  }],
]);
P = lot(-633.35, 1684.97, 6.2819, 226.85, 35.5, [-633.4, 1685]);
picture(5550, 'Webster Street', [-636.27, 1646.7], [
  // White two-door garage at the head of a concrete drive: steep slate-grey pyramid roof, a row of eight small lights across each
  // door, a white lean-to on the left.
  [97129355, {
    parts: [P(-3.35, 3.3, -3.9, 3.9, 2.6, 4.9, 'hip', 'v')], style: siding('#eceeef', '#6c717a', trim), fit: { ...inside(base(.03)), streetDetails: [front(P, -3.35, 3.3, 3.92, (g, f) => { for (const u of [.42, 3.5]) { g.quad(f, u - .1, 0, 2.95, 2.25, .03, trim); g.quad(f, u, .02, 2.75, 2.13, .05, '#e6e9eb'); for (let i = 0; i < 8; i++) g.quad(f, u + .12 + i * .32, 1.62, .25, .36, .07, '#33383d', 'GLASS'); for (const x of [.68, 1.37, 2.06]) g.quad(f, u + x, .05, .03, 1.5, .06, '#c3c8cc'); } })] },
    add: [], driveway: P.drive(.1, 3.9, 5.4, 30),
  }],
]);
P = lot(-668.34, 1621.86, 3.0158, 227.55, 21, [-668.3, 1621.9]);
picture(5551, 'Webster Street', [-636.27, 1646.7], [
  // Long charcoal ranch turning the corner under a black spruce: two offset gables with pale rakes, black shutters, cream-framed
  // windows, a recessed entry where the wings meet.
  [273744259, {
    extra: { front: 3.0158 }, parts: [P(-5.3, 4.8, 3.6, 12.5, 2.85, 4.9, 'gable', 'u'), P(-5.3, 4.8, -11.9, 3.64, 2.95, 5.1, 'gable', 'v')], style: siding('#646c6e', '#56585f', '#dde3e8'), maxDistance: 38,
    fit: { ...inside(P.raise(.35, '#7a6a62', 'brick')), streetDetails: [front(P, -.5, 4.8, 12.52, (g, f) => g.quad(f, 0, .35, f.L, 2.45, .02, '#aab3ba', 'SIDING'))] },
    add: [shut(sash(.216, .95, null, .8, 1.15, 'right'), '#26282b'), shut(sash(.064, .9, null, .8, 1.15, 'right'), '#26282b'), { ...triple(.508, 2.8, .65, 1.5, 'right'), frame: '#e6dfc6', shutters: '#26282b' }, shut(sash(.713, .95, null, .85, 1.1, 'right'), '#26282b'), shut(sash(.84, .95, null, .85, 1.1, 'right'), '#26282b'), door(.393, '#3b2f2c', .1, 'right'), { ...shut(sash(.861, .95, null, .75, 1.3), '#26282b'), wallAt: P.world(3.4, 12.5) }, { ...door(.583, white, .1), wallAt: P.world(.6, 12.5) }, { ...pair(.226, 1.6, .75, 1.3), wallAt: P.world(-3, 9.8) }],
    planting: [bush(.722, 2, .6, '#6d8a4c', 1), bush(.142, 1.8, .5, '#4d6338', .8, 'right')],
  }],
]);
P = lot(-13.66, 1366.32, 6.2861, 241.43, 14.5, [-12.8, 1365.8]);
picture(5552, 'West Polk Street', [24.05, 1349.52], [
  // White metal garage with a charcoal wainscot and white ribbed roof: two plain white doors along the lane side, blank gable to
  // the street.
  [692374478, {
    kind: 'garage', from: 'house', parts: [P(-5.3, 5.3, -6.9, 6.9, 3.2, 4.75, 'gable', 'v')], style: steel('#eceeee', '#e6e6e0', '#f0f1ef'), extra: { front: 6.2861, workshop: null },
    fit: { ...inside(base(.05)), ...shop, streetDetails: [side(P, 'left', -5.32, -6.9, 6.9, (g, f) => { for (const u of [5.6, 9.7]) { g.quad(f, u, .03, 3, 2.5, .06, '#e6e7e5'); for (const y of [.6, 1.2, 1.85]) g.quad(f, u, y, 3, .025, .07, '#c6c9c8'); } })] },
    add: [boards('left', 0, 1, 0, .95, '#5a565c', 'metal'), boards('front', 0, 1, 0, .95, '#5a565c', 'metal'), boards('right', 0, 1, 0, .95, '#5a565c', 'metal'), drain(.989, 'left')],
  }],
]);
P = lot(10.12, 1319.99, 3.1227, 239.42, 27.25, [10.1, 1320]);
picture(5553, 'West Polk Street', [24.05, 1349.52], [
  // Old garage behind the blue house: hipped grey shingles, stained white boarding with a patch of bare weathered planks at the
  // right, pale lap end wall, a dish on a post.
  [58837924, {
    parts: [P(-4, 4, -2.4, 2.4, 2.75, 3.85, 'hip', 'u')], style: siding('#dcd9cf', '#a7a39f', trim), fit: { ...inside(base(.03)), streetDetails: [front(P, -4, 4, 2.44, (g, f) => { g.quad(f, .05, .05, 6.8, 2.65, .02, '#ddd9ce', 'PLAIN'); g.quad(f, 6.85, .1, .95, 2.2, .04, '#8d8378', 'WOOD'); g.quad(f, .05, .05, 6.8, .3, .03, '#b7ab9a', 'PLAIN'); g.quad(f, 7.82, 0, .16, 2.7, .05, trim); }), front(P, -1.6, -.6, 3.1, (g, f) => { g.box(f, .5, 0, .05, 1.2, 0, .05, '#4f5457', 'METAL', { back: true }); disc(g, f, .5, 1.3, .32, .1, '#8f9598', 0, 2 * Math.PI, 12); })] },
    add: [], planting: [bush(.664, .8, .7, '#a4574f', .7), bush(.815, 1.3, .6, '#5d7440', .7)],
  }],
]);
P = lot(1059.07, 2199.11, 3.1946, 234.09, 37, [1059.1, 2199.6]);
picture(5554, '2nd Street', [1044.03, 2233.99], [
  // Little shed inside the utility yard fence: white panels down the long side, bright corrugated metal on the end, one flat roof
  // climbing away from the fence.
  [1071198270, {
    parts: [P(-1.6, 1.6, -4.3, 4.3, 2.05, 2.8, 'gable', 'v', { ridgeAt: P.world(1.2, 0), eaves: [2.05, 2.7] })], style: steel('#eceeec', '#b9bfc3', '#c3c8ca'), extra: { front: 3.1946, workshop: null }, fit: { ...inside(base(.03)), ...shop, streetDetails: [front(P, -1.6, 1.6, 4.32, (g, f) => { g.face([f.p(0, .03, .02), f.p(f.L, .03, .02), f.p(f.L, 2.66, .02), f.p(2.8, 2.76, .02), f.p(0, 2.02, .02)], '#b3babd', 'METAL', f.n); for (let u = .2; u < f.L; u += .3) g.quad(f, u, .03, .05, 1.98 + u * .22, .04, '#8f979b', 'METAL'); })] },
    add: [],
  }],
]);

// ================================================= East Third, Mitchell Avenue and the southern lanes

P = lot(1968.72, 2902.86, 3.1148, 228.23, 38, [1968.7, 2902.9]);
Q = lot(1942.34, 2917.38, 3.1238, 226.94, 24, [1942.3, 2917.4]);
picture(5556, 'Liv 238', [1963.8, 2942.42], [
  // Grey-green shed under the pines: long pale shingled roof, one window between brick-red shutters.
  [2204867415, {
    extra: { ...P.outline([-4.5, 4], [4.4, 4], [4.4, -4], [-4.5, -4]) }, parts: [P(-4.5, 4.4, -4, 4, 2.4, 3.65, 'gable', 'u')], style: siding('#74807b', '#a5aaac', '#8a948f'), fit: inside(base(.05)),
    add: [shut(sash(.607, 1, null, 1, 1), '#7c3b35'), man(.865, 'front', '#8a948f'), { kind: 'service-meter', face: 'front', u: .337 }],
  }],
  // Old farm barn made over in pieces: red tile-brick middle with a boarded loft hatch, white gable and white lap flank running
  // out under one long roof slope, a galvanised lean-to on the left.
  [2360622823, {
    kind: 'shed', from: 'house', parts: [Q(-.4, 9.45, -3.95, 3.95, 1.8, 4.9, 'gable', 'v', { ridgeAt: Q.world(2.35, 0), eaves: [3.7, 1.8] }), Q(-9.45, -.36, -3.95, 3.5, 1.2, 2.95, 'gable', 'v', { ridgeAt: Q.world(-.8, 0), eaves: [1.2, 2.85] })], style: siding('#e6e8e6', '#75716c', trim),
    fit: { ...inside(base(.05)), streetDetails: [front(Q, -.4, 9.45, 3.97, (g, f) => { g.quad(f, .05, .05, 5.35, 3.55, .04, '#a9503d', 'BRICK'); g.quad(f, 1.85, 1.6, 1.45, 1.35, .07, '#e3ddc9', 'WOOD'); g.quad(f, .2, .05, 1.3, 1.05, .07, '#dcd9cc', 'WOOD'); g.quad(f, 3.4, 1.85, 4.6, .14, .08, '#dcd9cc', 'WOOD'); g.face([f.p(3.25, .05, .5), f.p(3.45, .05, .5), f.p(3.2, 2.5, .1), f.p(3, 2.5, .1)], '#c9a477', 'WOOD', f.n); g.quad(f, 6.1, 2.15, .95, .28, .06, '#9a8f7d'); g.quad(f, 6.05, 2.6, 1, .25, .06, '#aab3b6', 'METAL'); g.quad(f, 8.6, .85, .5, .7, .06, '#4d575c', 'GLASS'); }), front(Q, -9.45, -.4, 3.52, (g, f) => { g.quad(f, 0, .05, f.L, 1.1, .02, '#a9b2b6', 'METAL'); g.face([f.p(0, 1.15, .02), f.p(f.L, 1.15, .02), f.p(f.L, 2.75, .02), f.p(8.6, 2.85, .02)], '#a9b2b6', 'METAL', f.n); g.quad(f, 6.4, .05, 2.3, .95, .05, '#2b2a28'); g.quad(f, .4, .05, 4.2, .95, .05, '#3a3632'); for (const u of [.3, 2.4, 4.6]) g.quad(f, u, .05, .14, 1.05, .07, '#8a7a68', 'WOOD'); })] },
    add: [],
  }],
]);
P = lot(-1265.79, 1808.69, -1.5832, 226.6, 18.75, [-1260.2, 1811]);
picture(5557, 'Grandview Street', [-1290.76, 1832.48], [
  // Beige lap ranch: a small cream false gable on the front slope, slate-blue shutters, dark storm door above a new timber ramp
  // and steps, a lean-to workshop at the right with a white door.
  [1501807262, {
    parts: [P(-9.5, 5.9, -2.2, 6.65, 3.1, 4.8, 'gable', 'u'), P(5.25, 9.5, -6.65, -.5, 2.45, 3.4, 'gable', 'v', { ridgeAt: P.world(5.8, -3.5), eaves: [3.2, 2.45] }), P(-3.5, .9, 2.6, 6.3, 3.3, 4.25, 'gable', 'v', roofed)], style: siding('#d6cdba', '#aeb0b3', trim),
    fit: { ...inside(P.raise(.45, '#e6e4dc', 'block')), streetDetails: [front(P, -3.5, .9, 6.34, peakFace(3.25, 4.1, '#e9dcb9')), side(P, 'right', 5.95, 1.9, 2.3, (g, f) => g.box(f, .15, .6, .07, 5.1, 0, .07, '#9aa0a3', 'METAL', { back: true })), front(P, -9, .7, 8.25, (g, f) => { const w = '#bb9170'; g.box(f, 6.4, 0, 2.1, .46, 0, 1.55, w, 'WOOD'); g.face([f.p(0, .06, 0), f.p(6.4, .46, 0), f.p(6.4, .46, -1.5), f.p(0, .06, -1.5)], w, 'WOOD'); g.face([f.p(0, 0, 0), f.p(6.4, 0, 0), f.p(6.4, .46, 0), f.p(0, .06, 0)], '#a37c5c', 'WOOD', f.n); for (const y of [.12, .95]) g.face([f.p(0, y, .03), f.p(6.4, y + .4, .03), f.p(6.4, y + .48, .03), f.p(0, y + .08, .03)], w, 'WOOD', f.n); for (let u = 0; u < 6.4; u += .32) g.box(f, u, .1 + u * .062, .07, .92, .02, .05, w, 'WOOD', { back: true }); for (let i = 0; i < 3; i++) g.box(f, 8.5 + i * .3, 0, .3, .36 - i * .13, -.1, 1.3, w, 'WOOD'); for (const u of [8.45, 9.4]) g.box(f, u, 0, .09, 1.3 - (u > 9 ? .3 : 0), 0, .09, w, 'WOOD', { back: true }); g.face([f.p(8.45, 1.22, .02), f.p(8.45, 1.32, .02), f.p(9.45, 1.02, .02), f.p(9.45, .92, .02)], w, 'WOOD', f.n); })] },
    add: [shut(sash(.083, .8, null, .85, 1.3), '#566273'), shut(pair(.307, 1.5, .85, 1.3), '#566273'), door(.428, '#3f4c55', .02), shut(pair(.539, 1.45, .85, 1.3), '#566273'), shut(glass('front', .689, 1.35, .85, 1.3, trim), '#566273'), sash(.154, .85, null, .9, 1.5, 'right'), sash(.425, .85, null, 1.3, 1.1, 'right'), { ...door(.879, white, .02), wallAt: P.world(7.2, -.5) }, drain(.802), { kind: 'service-meter', face: 'right', u: .32 }],
  }],
]);
P = lot(2602.45, 3657.45, 1.5555, 223.52, 20.75, [2600.5, 3658]);
picture(5558, 'Hawthorne Avenue', [2629.8, 3664.04], [
  // Greige lap ranch with a double garage at the right: warm brown hipped roof, sage shutters, three-light picture window, white
  // storm door on a low ramp with a black rail.
  [2396485434, {
    extra: { front: 1.5555 }, parts: [P(-11.1, 11.1, -4.9, 4.9, 2.8, 4.4, 'hip', 'u')], style: siding('#b9b1a6', '#a3917f', trim), driveway: P.drive(7.3, 4.9, 6, 16),
    fit: { ...inside(base(.3)), streetDetails: [front(P, -3.2, -.8, 6.6, (g, f) => { const k = '#3a3230'; g.box(f, -1.8, 0, f.L + 1.8, .25, 0, 1.6, '#a59f94', 'CONCRETE'); for (const y of [.32, 1.1]) g.box(f, 0, y, f.L, .06, 0, .06, k, 'METAL', { back: true, bottom: true }); for (let u = 0; u < f.L; u += .26) g.box(f, u, .25, .05, .9, 0, .05, k, 'METAL', { back: true }); })] },
    add: [shut(triple(.135, 1.85, .65, 1.35), '#5f6e66'), door(.32, white, .05), { kind: 'lantern', u: .356, face: 'front', y: 1.75 }, shut(triple(.561, 2.95, .65, 1.35), '#5f6e66'), overhead(.759, 2.8, 2.1), overhead(.903, 2.8, 2.1), drain(.007), drain(.993)],
    planting: [bush(.094, 2.4, .6, '#7d8465', .8), bush(.221, 1.2, .5, '#7d8465', .8), bush(.617, 2.4, .4, '#5f7f45', .7)],
  }],
]);
P = lot(-1487.47, 1660.55, 3.111, 215.81, 18.25, [-1489.4, 1655.9]);
picture(5560, 'Webster Street', [-1497.76, 1683.72], [
  // Low brick ranch behind a white picket fence: mottled red-brown brick, pale grey hipped roof that drops a step at the left,
  // wide white three-light window, half-glazed door, black shutters, clipped box along the wall.
  [1818428122, {
    parts: [P(-3.8, 11.55, -3, 6.1, 2.75, 4.4, 'hip', 'u'), P(-11.6, -3.76, -3, 6.1, 2.6, 3.9, 'hip', 'u'), P(-5.9, 1, -6.45, -2.96, 2.6, 3.6, 'hip', 'v')], style: brick('#93604f', '#a4a7aa', trim), fit: inside(base(.2)),
    add: [{ ...shut(triple(.4, 3, .85, 1.45), '#222427') }, door(.564, white, .1), { kind: 'lantern', u: .523, face: 'front', y: 1.8 }, shut(sash(.64, .9, null, 1.15, 1.15), '#222427'), shut(sash(.83, .9, null, 1.15, 1.15), '#222427'), shut(pair(.16, 1.2, 1.1, 1.1), '#222427'), drain(.328)],
    planting: [{ kind: 'hedge', u: .54, w: 3, h: .85, out: 1.4, colour: '#4d7334' }, { kind: 'hedge', u: .717, w: 4, h: .8, out: 1.4, colour: '#4d7334' }, { kind: 'hedge', u: .346, w: 2.4, h: .8, out: 1.2, colour: '#4d7334' }, { kind: 'lamp-post', u: .761, out: 6 }],
  }],
]);
P = lot(-2368.16, 1435.76, -.013, 226.93, 17.25, [-2368.2, 1435.8]);
picture(5561, 'Polk Street', [-2366.07, 1416.25], [
  // Raised ranch in two halves under one brown roof: cream lap over the garage with a slate pent roof across it, red brick at the
  // right behind four tall square white columns, a varnished door with a sidelight, brick-walled steps.
  [1819593831, {
    extra: { front: -.013 }, storeys: 2, parts: [P(-7.7, 7.65, -5.7, 5.65, 4.3, 6.4, 'gable', 'u', roofed), ...rooms(P, 4.3, [-7.65, .5, -5.65, 5.6], [.46, 7.6, -5.65, 3.8])], style: siding('#ece6d6', '#8d7f78', trim), driveway: P.drive(-3.4, 5.6, 5.6, 14),
    fit: { ...inside(base(.03, '#a3503f', 'brick')), streetDetails: [front(P, .5, 7.6, 3.82, (g, f) => { g.quad(f, .42, 1.05, 1.75, 2.2, .06, trim); g.quad(f, .52, 1.05, .9, 2.08, .08, '#8a4a33', 'WOOD'); g.quad(f, .72, 1.7, .5, 1.1, .1, '#c08a5c', 'GLASS'); g.quad(f, 1.55, 1.95, .5, 1.1, .08, '#4d575c', 'GLASS'); g.quad(f, 1.78, 1.95, .04, 1.1, .1, trim); }), front(P, .5, 7.6, 5.6, (g, f) => { g.box(f, 0, 0, f.L, 1.03, 0, 1.8, '#b0aba0', 'CONCRETE'); for (const u of [.02, 2, 4.4, 6.78]) g.box(f, u, 1.03, .32, 3, 0, .32, trim, 'PLAIN', { back: true }); g.box(f, 0, 3.95, f.L, .32, .04, .3, trim, 'PLAIN', { back: true, bottom: true }); for (let i = 0; i < 4; i++) g.box(f, 1.3, 0, 1.9, .82 - i * .2, .34 + i * .34, .34, '#b9b2a4', 'CONCRETE'); g.box(f, .3, 0, 1, 1.45, 1.1, 1.1, '#b0583f', 'BRICK', { back: true }); }),
      front(P, -7.85, .95, 5.62, (g, f) => { const s = '#4e545c'; g.face([f.p(-.05, 1.98, 1.3), f.p(f.L + .05, 1.98, 1.3), f.p(f.L - .75, 2.72, .02), f.p(.75, 2.72, .02)], s, 'SHINGLE'); for (const e of [0, 1]) g.face([f.p(e ? f.L + .05 : -.05, 1.98, 1.3), f.p(e ? f.L + .05 : -.05, 1.98, 0), f.p(e ? f.L - .75 : .75, 2.72, .02)], s, 'SHINGLE'); g.box(f, -.05, 1.84, f.L + .1, .15, 1.32, .08, trim, 'PLAIN', { bottom: true, back: true }); g.quad(f, 0, 1.85, f.L, .02, .5, '#e6e2d6'); for (const u of [6.3, 8.55]) g.box(f, u, -1.2, .14, 3.04, 1.28, .14, trim, 'PLAIN', { back: true }); g.quad(f, 6.75, -1.3, 1.1, 3.02, .05, '#a3503f', 'BRICK'); g.quad(f, 6.82, -1.3, .98, 2.5, .07, trim); g.quad(f, 6.88, -1.3, .86, 2.44, .09, '#2c2a2a'); })] },
    add: [boards('front', .534, 1, 0, 4, '#a3503f', 'brick'), boards('right', 0, 1, 0, 4, '#a3503f', 'brick'), boards('front', .403, .531, 0, 1.85, '#a3503f', 'brick'), { ...overhead(.246, 4.6, 2.5, 'front', '#ece6d6'), wallAt: P.world(-3.9, 5.6) }, man(.498, 'back', white), ...[.148, .4].map(u => shut(sash(u, .9, null, 2.8, 1.15), '#5d666e')), { ...shut(pair(.833, 1.35, 2.75, 1.15), '#5d666e'), wallAt: P.world(5.05, 3.8) }, { ...pair(.833, 1.7, 1.15, .7), wallAt: P.world(5.05, 3.8) }, P.chimney(5.8, -.9, 7.1, '#a3503f', .95, .6)],
  }],
]);
P = lot(-1242.13, 1042.82, 2.7047, 218.33, 21, [-1240.4, 1047]);
picture(5562, 'Grandview Street', [-1236.86, 1061.87], [
  // Taupe ranch among sweetgums: denim-blue shutters, white half-glazed door on a dark stained deck with steps and rails, wide
  // white three-light window at the right, tan foundation.
  [79970571, {
    extra: { front: 2.7047 }, parts: [P(-7, 7, -5.9, 5.9, 3, 4.9, 'gable', 'u')], style: siding('#b1a08a', '#a18c80', trim), fit: { ...inside(P.raise(.5, '#b5a38f', 'weathered-concrete')), streetDetails: [] },
    add: [...[.075, .204, .443].map(u => shut(sash(u, .9, null, .8, 1.4), '#345a78')), door(.611, white, .1), { kind: 'lantern', u: .671, face: 'front', y: 1.9 }, { ...shut(three(.829, 2.05, .8, 1.4), '#345a78') }, porch(.493, .757, 1.6, 'none', 0, { railing: true, colour: '#43322b', deckColour: '#43322b', stepAt: .47 }), drain(.989)], entryWalk: P.walk(1.6, 9),
    planting: [bush(.436, 1.5, .7, '#4f6b33', 1), bush(.807, 1.2, .8, '#5f7f45', 1), bush(.271, 1.2, .4, '#7f9a4b', .8), bush(.143, 1.2, .4, '#7f9a4b', .8)],
  }],
]);
P = lot(257.0, 3195.41, 4.7023, 227.82, 36, [252.4, 3200]);
picture(5563, 'South Washington Street', [203.92, 3176.38], [
  // Chillicothe Ford: long blue-grey sided front, a stepped parapet capped in Ford blue over big blue capitals, blue walk doors,
  // white-framed windows toward the right, a round blue service sign by the drive-in bay and the blue oval on its pylon.
  [106411089, {
    parts: [P(-15, 14.9, .4, 26.15, 3.7, 3.7, 'flat', 'u'), P(-10.55, 14.75, -14.35, .44, 3.7, 3.7, 'flat', 'u'), P(-5.95, 12.05, -22.35, -14.31, 3.1, 4.7, 'gable', 'u')], style: siding('#a9b3bc', '#d9dcda', '#2c579f'),
    fit: { ...inside(P.raise(.12)), ...shop, noSign: true, streetDetails: [{ ...front(P, -15, 14.9, 26.17, (g, f) => { const w = '#a9b3bc', b = '#2c579f'; for (const [u0, u1, y0, y1] of [[11.9, 29.9, 4.3, 5.5], [13.9, 28.1, 5.5, 6.1], [16.5, 25.4, 6.1, 6.7]]) g.box(f, u0, y0, u1 - u0, y1 - y0, .02, .3, w, 'SIDING', { back: true }); for (const [u0, u1, y] of [[11.86, 13.9, 5.5], [28.1, 29.94, 5.5], [13.86, 16.5, 6.1], [25.4, 28.14, 6.1], [16.46, 25.44, 6.7]]) g.box(f, u0, y, u1 - u0, .14, .06, .36, b, 'PLAIN', { back: true }); g.box(f, -.05, 4.36, 11.95, .16, .06, .3, b, 'PLAIN', { back: true }); word(g, f, 12.4, 3.6, 17.2, 1.05, .08, 'CHILLICOTHE FORD', b); }), near: undefined },
      front(P, -15, 14.9, 26.17, (g, f) => { const b = '#2c579f', t = '#e9ecee'; g.quad(f, 1.45, .05, 1.1, 2.25, .06, b); g.quad(f, 17.75, .05, 1, 2.2, .06, b); g.quad(f, 17.98, 1.1, .54, .95, .08, '#b9d3ea', 'GLASS'); for (const [u, w, n] of [[20.5, 1.85, 3], [24.4, 1.4, 2], [26.35, 1.5, 3], [28.15, 1.55, 3]]) { g.quad(f, u, .75, w, 1.35, .05, t); const s = (w - .08) / n; for (let i = 0; i < n; i++) g.quad(f, u + .08 + i * s, .83, s - .08, 1.19, .07, '#44505a', 'GLASS'); } disc(g, f, .72, 2.95, .5, .07, t); disc(g, f, .72, 2.95, .42, .09, '#3f83c8'); disc(g, f, .72, 2.95, .2, .1, t); g.quad(f, .3, 1.95, .75, .42, .07, '#cda95a'); }),
      side(P, 'left', -15.02, .4, 26.15, (g, f) => { g.quad(f, 1.6, .05, 4.4, 3.6, .05, '#2c579f'); g.quad(f, 1.85, .05, 3.9, 3.35, .07, '#4b5257', 'METAL'); g.box(f, 0, 4.36, f.L, .16, .06, .3, '#2c579f', 'PLAIN', { back: true }); }),
      { ...front(P, 15.2, 19.4, 25, (g, f) => { const oval = (a, b, d, c, s = 1) => g.face(Array.from({ length: 18 }, (_, i) => i * s * Math.PI / 9).map(t => f.p(2.1 + a * Math.cos(t), 7.6 + b * Math.sin(t), d)), c, 'PLAIN', f.n); g.box(f, 1.65, 0, .9, 6.9, -.1, .3, '#c9ced2', 'METAL', { back: true }); oval(2.1, .84, .1, '#eef1f3'); oval(1.96, .72, .13, '#22478f'); g.label(f, 1, 7.15, 2.2, .9, .16, 'Ford', '#f2f5f7'); }), near: undefined }] },
    add: [],
  }],
]);

export const dec21cRoute10Pass = photoPass({ name: 'Route 10 homes (round five)', homes, light, gone });
