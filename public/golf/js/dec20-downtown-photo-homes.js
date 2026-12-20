// Downtown area (December 20 pass): the Springhill Hy-Vee, the car lot
// office on North Washington and the Irving Avenue church outbuildings,
// fitted to Chillicothe Street References. The first listed view of each building is the principal photo it was compared
// against. Footprints, measured roof parts and fronts are kept; where the
// photos show massing the single scanned roof part cannot (a raised entry
// pavilion, a false front) the fit gives its own parts over the outline.
// u runs from the viewer's left while facing each wall; heights are metres
// above the fitted floor. Sign boards are left blank in their own colour.
//
// Not fitted here (reason in brackets): the Locust Street row 813781062,
// 695738044, 547011969, 396332311, 1036534371 (also the Kingdom Coffee
// venue), 430161160, 782667166, 691970257, 180556277, 332030351 (the
// locust-row facade renderer already matches 2174-2180 closely, down to the
// bank columns, oriels and storefront bays); the Washington district
// facades 743911827, 842188272 and 275700734 (washington-district matches
// 1118, 1119-1120 and 1121/1141); 458498309 dental office (cherry-corridor
// matches 1115); 625987948 telephone exchange (landmark module matches 138);
// 235620253 roller rink (hidden behind the temple in 1121, 1141 and 1124).
// Measured but held back because existing tests pin what they carry:
// 426380081 (washington-south site), 893 (the Orbit Goods arcade tenant
// needs an unfitted lot) and 55682955 (cherry-corridor shed); see
// local/fleet-dec20/downtown/held-fits.mjs.
import { applyStreetFit } from './neighborhood-photo-fits.js';

const DT = new Map();
const dtSurvey = (street, camera, rows, maxDistance) => {
  for (const [id, views, spec] of rows) {
    if (DT.has(id)) throw new Error('dec20 downtown: ' + id + ' listed twice');
    DT.set(id, { ...spec, streetReference: { street, camera, views, ...(maxDistance ? { maxDistance } : {}) } });
  }
};

// Steel doors have no glazing.
const dtPlain = f => (f.plain ? { glazedPanel: null } : null);
const dtBand = (face, u0, u1, y0, y1, colour, material = 'stucco', projection) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...(projection ? { projection } : {}) });
// A small box on the wall (light fittings, cameras): a projecting cladding square.
const dtBox = (face, t, len, w, y, h, colour, out = .12) =>
  dtBand(face, t - w / len / 2, t + w / len / 2, y, y + h, colour, 'stucco', out);
const dtJoint = (face, t, y0, y1, colour) => ({ kind: 'wall-trim', face, from: [t, y0], to: [t, y1], w: .04, colour });

// ---- Hy-Vee, Springhill Street (892) ----
// Parts in the store's own frame: u east along the south wall, v south,
// from the scanned roof part's centre.
const HV_F = 3.131, HV_O = [40.9, 1122], HV_DATUM = 234.79;
const hvPart = (u0, u1, v0, v1, eave, extra) => {
  const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
  const r = [-Math.cos(HV_F), -Math.sin(HV_F)], f = [Math.sin(HV_F), -Math.cos(HV_F)];
  return { c: [+(HV_O[0] + r[0] * uc + f[0] * vc).toFixed(3), +(HV_O[1] + r[1] * uc + f[1] * vc).toFixed(3)],
    w: +(v1 - v0).toFixed(2), d: +(u1 - u0).toFixed(2), angle: HV_F, type: 'flat', eave, ridge: eave, datum: HV_DATUM, ...extra };
};
// South walls as fractions of the front face: left block 8.3 m, main wall
// 36.3 m, entry pavilion 14.9 m (metres from each wall's west end).
const hvL = m => +(.002 + m / 8.3 * .139).toFixed(4);
const hvM = m => +(.142 + m / 36.3 * .607).toFixed(4);
const hvP = m => +(.751 + m / 14.9 * .249).toFixed(4);
// East return of the west block (4.4 m, metres from its south corner).
const hvR = m => +(.0013 + m / 66.77).toFixed(4);
// wallAt points on that return, from its south corner.
const hvDock = m => [19.8, +(1155.4 - m).toFixed(2)];
const hvWall = '#ddd6c6', hvBand = '#d3c5a8', hvCap = '#cbbb98', hvStucco = '#e3dccc', hvBrick = '#ccbb9c', hvBlack = '#262524';
const hvSeal = (m, w, y, h) => ({ kind: 'window', face: 'right', u: hvR(m), w, y, h, style: 'picture', panes: [1, 1],
  frame: hvBlack, casingColour: hvBlack, wallAt: hvDock(m) });

dtSurvey('Springhill Street', [40.37, 1178.15], [
  // Cream split-face block supermarket under a flat roof, its south wall
  // facing the Springhill lot (1084, 1077 from the west). The long main
  // wall is blank: a tan block band at mid height, a base course, a tan
  // coping, small wall-pack lights and two cameras up near the top, and
  // vertical control joints. The west block projects forward with a truck
  // dock (black seal round a white roll door) on its east return; a taller
  // back-room block with an outside stair rises behind it on the west side,
  // and two grey rooftop units show over the parapet. At the south-east
  // corner a taller stucco entry pavilion: round cream columns at both
  // ends, a cornice band over a beige band, four white-framed windows
  // between tan brick piers above a brick base, and an open passage
  // between the window wall and the east column.
  [892, [1084, 1077], {
    style: { wall: 'block', wallColour: hvWall, trim: hvCap, roof: 'flat', roofColour: '#efefe9', roofMaterial: 'membrane', form: 'commercial', condition: 'good' },
    fit: {
      noSign: true, wallEaves: 'split', blankFaces: ['back'],
      foundation: { height: .1, material: 'concrete', colour: '#d6cebd' },
      parts: [
        // The 6.1 m parapet line over most of the store, in pieces round
        // the two raised blocks (the outline walls stop at each piece's eave).
        hvPart(-30.3, 30.4, -33.8, 11.0, 6.08),
        hvPart(-30.3, -22.6, 24.5, 33.7, 6.08),
        hvPart(-22.6, 14.93, 11.0, 33.7, 6.08),
        hvPart(14.93, 30.4, 11.0, 25.74, 6.08),
        hvPart(-29.6, -28.0, 11.0, 24.5, 6.08, { continuous: true }),
        // Back-room block, set back a little from the west wall (1084 left,
        // 1077), and the entry pavilion, about 6.5 m deep.
        hvPart(-28.0, -22.6, 11.0, 24.5, 7.4, { stepWalls: true, continuous: true }),
        hvPart(14.93, 30.4, 25.74, 33.7, 7.56, { stepWalls: true }),
      ],
    },
    add: [
      // Main wall: tan band, base course, coping, joints, lights.
      dtBand('front', hvM(0), hvM(36.3), 2.86, 3.94, hvBand, 'block', .02),
      dtBand('front', hvM(0), hvM(36.3), .78, .92, '#d4ccba', 'block', .03),
      dtBand('front', hvL(0), hvM(36.3), 5.86, 6.08, hvCap, 'stucco', .05),
      ...[8.6, 15.6, 22.6, 29.4].map(m => dtJoint('front', hvM(m), .2, 5.8, '#c9c1b0')),
      ...[8.35, 15.0, 20.65, 31.4, 34.8].map(m => dtBox('front', hvM(m), 59.78, .34, 4.72, .26, '#8c877c')),
      ...[33.5, 34.0].map(m => dtBox('front', hvM(m), 59.78, .16, 4.75, .2, '#f2f2ee', .1)),
      // West block: plain lighter block, the dock on its east return.
      dtBand('front', hvL(0), hvL(8.3), -.08, 5.86, '#e2dccf', 'block', .015),
      { kind: 'garage-door', face: 'right', u: hvR(1.9), w: 2.3, h: 2.9, sill: 235.18, colour: '#efefea', panels: [4, 6], wallAt: hvDock(1.9) },
      hvSeal(.39, .44, .45, 3.0), hvSeal(3.405, .43, .45, 3.0), hvSeal(1.895, 3.45, 3.5, .55),
      // Entry pavilion: columns, cornice, bands, piers, windows, the open passage.
      ...[[0, 2.05], [12.5, 14.9]].flatMap(([a, b]) => [
        dtBand('front', hvP(a), hvP(b), -.45, 1.0, '#d2c6ae', 'block', .18),
        dtBand('front', hvP(a), hvP(b), 1.0, 7.3, '#e6e0d2', 'stucco', .17)]),
      dtBand('front', hvP(0), hvP(14.9), 7.3, 7.56, '#ddd5c3', 'stucco', .12),
      dtBand('front', hvP(2.05), hvP(12.5), 4.65, 7.3, hvStucco, 'stucco', .02),
      dtBand('front', hvP(2.05), hvP(12.5), 4.0, 4.65, '#e7e0d0', 'stucco', .15),
      dtBand('front', hvP(2.05), hvP(11.7), 2.9, 4.0, '#ddd3bf', 'stucco', .03),
      dtBand('front', hvP(2.05), hvP(4.1), -.45, 2.9, hvBrick, 'brick', .03),
      dtBand('front', hvP(10.5), hvP(11.7), -.45, 2.9, hvBrick, 'brick', .03),
      dtBand('front', hvP(4.1), hvP(10.5), -.45, 1.07, hvBrick, 'brick', .03),
      dtBand('front', hvP(4.1), hvP(10.5), 1.07, 1.3, '#e3dccc', 'stucco', .06),
      ...[4.9, 6.5, 8.1, 9.7].map(m => ({ kind: 'window', face: 'front', u: hvP(m), w: 1.5, y: 1.3, h: 1.6,
        style: 'picture', panes: [1, 1], frame: '#f2f2ee', casingColour: '#f2f2ee' })),
      dtBand('front', hvP(11.72), hvP(12.48), -.45, 4.0, '#4c4e4b', 'stucco', .012),
      // Customer door on the west wall, where the store is entered.
      { kind: 'door', face: 'left', u: .717, double: true, w: 1.8, h: 2.15, colour: '#d6cfbf', plain: true },
      // Rooftop units behind the south parapet (1084).
      { kind: 'chimney', pos: [22.6, 1145.2], aboveRoof: 1.55, w: 2.4, d: 1.8, material: 'stucco', colour: '#c4c6c2', capColour: '#a9aba7' },
      { kind: 'chimney', pos: [26.4, 1145.6], aboveRoof: 1.3, w: 2.2, d: 1.6, material: 'stucco', colour: '#bfc1bd', capColour: '#a9aba7' },
    ],
    amend: dtPlain,
  }],
]);

// ---- S&T Auto Sales office, North Washington Street (866) ----
dtSurvey('North Washington Street', [136.79, 1074.6], [
  // Pale lavender-grey sided single-wide used as the car lot office, on a
  // grey skirt under a white roof edge. Washington wall from the north: a
  // wide low window with white side panels, the orange lot sign board, then
  // a flat white canopy on a thin post over the entry steps (black pipe
  // rails), a glazed door and a small window, a conifer by the canopy, a
  // wide window, and a small window in the south end (2232, 2230).
  [866, [2232, 2230], {
    style: { wall: 'siding', wallColour: '#cbc9ce', trim: '#efefea', roof: 'flat', roofColour: '#dcdcd6', roofMaterial: 'membrane',
      form: 'mobile', storeys: 1, condition: 'fair' },
    fit: {
      noSign: true, outlineWalls: false, floor: 234.85, blankFaces: ['back', 'left'],
      foundation: { height: .6, material: 'siding', colour: '#8f918b' },
      parts: [{ c: [180.9, 1083.2], w: 15.3, d: 4.9, angle: 3.122, type: 'flat', eave: 2.7, ridge: 2.7, datum: 234.2 }],
    },
    add: [
      { kind: 'window', face: 'front', u: .115, w: 2.3, y: 1.2, h: .66, style: 'picture', panes: [2, 1], shutters: '#efefea' },
      dtBand('front', .243, .397, .78, 1.98, '#e39a2c', 'stucco', .04),
      { kind: 'porch', face: 'front', u0: .48, u1: .715, depth: 2.1, roof: 'flat', columns: 2, postWidth: .08,
        colour: '#f0f0ec', postColour: '#2e2e2c', deckColour: '#a9a69e', stepAt: .5, stepRails: true, stepRailColour: '#262626' },
      { kind: 'door', face: 'front', u: .545, w: .9, h: 1.95, colour: '#efeee8' },
      { kind: 'window', face: 'front', u: .612, w: .7, y: .95, h: .95, style: 'picture', panes: [1, 2] },
      { kind: 'window', face: 'front', u: .80, w: 2.3, y: 1.2, h: .66, style: 'picture', panes: [2, 1], shutters: '#efefea' },
      { kind: 'window', face: 'right', u: .42, w: .65, y: 1.15, h: .6, style: 'picture', panes: [1, 1] },
    ],
    planting: [{ kind: 'cone', face: 'front', u: .72, w: 1.4, h: 2.2, colour: '#4c6b34', out: 2.4 }],
  }],
], 42);

// ---- Irving Avenue church outbuildings (777, 776) ----
dtSurvey('Irving Avenue', [-72.97, 973.55], [
  // Cream ribbed-steel pole building under a pale grey steel gable roof,
  // mostly behind trees and a trailer: a meter on the east gable, white
  // downspouts at the south corners, a white west gable (1053, 1051, 1082).
  [777, [1053, 1051, 1082], {
    style: { wall: 'metal', wallColour: '#e6e1cc', trim: '#f1f0ea', roof: 'gable', roofColour: '#c4c7c5', roofMaterial: 'metal',
      form: 'other', metalPanelWidth: .3, condition: 'good' },
    fit: { noSign: true, blankFaces: ['front', 'back', 'left', 'right'], foundation: { height: .15, material: 'concrete', colour: '#a29f96' } },
    add: [{ kind: 'service-meter', face: 'right', u: .22 }, { kind: 'downspout', face: 'front', u: .99 },
      { kind: 'downspout', face: 'front', u: .005 }],
  }],
]);
dtSurvey('Irving Avenue', [-136.07, 974.28], [
  // White lap-sided garage under a grey shingle gable roof: plain south
  // wall; on the east gable a white overhead door glazed in three-light
  // rows and a small sash behind a tree (1049).
  [776, [1049], {
    style: { wall: 'siding', wallColour: '#eeeeea', trim: '#f2f2ee', roof: 'gable', roofColour: '#6f6f6c', roofMaterial: 'shingle', form: 'other', condition: 'good' },
    fit: { noSign: true, blankFaces: ['front', 'back', 'left'], foundation: { height: .12, material: 'concrete', colour: '#a29f96' } },
    add: [
      { kind: 'garage-door', face: 'right', u: .27, w: 2.6, h: 2.45, colour: '#f2f2ee', panels: [3, 4], windows: 3 },
      { kind: 'window', face: 'right', u: .78, w: .7, y: 1.0, h: 1.0, style: 'double-hung', panes: [1, 2] },
    ],
  }],
]);

const KINDS = { 892: 'commercial', 866: 'commercial', 777: 'church', 776: 'church' };

export const dec20DowntownIds = [...DT.keys()];

// A scanned "tree" standing on the Hy-Vee pavilion's roof edge (its height
// is the pavilion's); 1084 shows bare pavement and the pavilion there.
const DT_TREE_RETURNS = [[65.5, 1154.5, 7.8398590087890625, 2.5, 0]];

export const dec20DowntownPass = {
  name: 'Downtown commercial fronts: Locust, Cherry, Washington, Calhoun, Irving',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = DT.get(b.id);
    if (!spec || b.kind !== KINDS[b.id]) return b;
    const fitted = applyStreetFit(b, spec);
    return fitted.fit?.streetReference ? fitted : b;
  },
  finish(course) {
    const hyVee = DT.get(892).streetReference;
    if (!course.buildings?.some(b => b.id === 892 && b.fit?.streetReference?.camera === hyVee.camera)) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.includes(DT_TREE_RETURNS[0])) return;
    course.photoTreeExclusions = [...excluded, ...DT_TREE_RETURNS];
  },
};
