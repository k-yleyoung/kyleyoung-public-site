// John F Kennedy Avenue from Broadway west to Maple. Chillicothe Street
// References 2571-2607; the first listed view is the principal one. Measured
// footprints and roof parts are retained; only fronts, finishes and frontage
// details are surveyed. South-side homes face north onto JFK (front 0).
// Not fitted: 186054660 and 622702815 (hidden behind street trees in every
// frame), 821104371 and 777885536 (not clearly separable from outbuildings).
import { frontage as kfkFrontage, applyStreetFit as kfkApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: kfkWhite, coal: kfkCoal, sash: kfkSash, door: kfkDoor, lamp: kfkLamp,
  drain: kfkDrain, porch: kfkPorch, picture: kfkPicture, garage: kfkGarage, bed: kfkBed,
  bush: kfkBush, siding: kfkSiding } = kfkFrontage;

const kfkWalk = path => ({ path, widths: path.map(() => 1.05), material: 'concrete' });
const kfkLights = (face, us, w = .86, y = .92, h = 1.2) => us.map(u => kfkSash(u, w, null, y, h, face));
const kfkVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .42, h: .46 });
const kfkStack = (pos, datum, height) => ({ kind: 'chimney', pos, datum, height, w: .62, d: .56,
  material: 'brick', colour: '#8a4c3c', capColour: '#9f9c94' });
const kfkMetal = (wall, roof) => ({ ...kfkSiding(wall, roof), roofMaterial: 'metal', metalPanelWidth: .4 });
const kfkBase = (height, colour = '#9a978e', material = 'concrete') => ({ foundation: { height, material, colour } });

const kfkHomes = new Map();
function kfkSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) kfkHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Broadway corners (frames 2575/2576).
kfkSurvey('North Broadway Street', [908.87, 1229.81], [
  // Pale cream two-storey foursquare under a light grey roof facing
  // Broadway. Full-width shed porch with white posts, railings and a lattice
  // skirt; two upper sashes left of centre, a pair to the right.
  [612693807, [2575, 2571], {
    style: { ...kfkSiding('#e4e1d2', '#99a3a3'), form: 'two-storey', storeys: 2 },
    fit: { ...kfkBase(.5, '#8f8c84'), parts: sections(-0.0108, 244.99, [892.23, 1202.43, 8, 10, 6.5, 9.2, 'hip'], [889.96, 1196.35, 5, 6.4, 3.1, 4.7]) },
    add: [kfkPorch(.01, .63, 2.3, 'shed', 5, { roofRise: 1.05, railing: true, postWidth: .14, colour: kfkWhite,
        postColour: kfkWhite, roofColour: '#8f989a', deckColour: '#7d7468', skirtColour: '#e8e6df', hipped: true, eave: 2.8, datum: 244.99 }),
      kfkDoor(.45, kfkWhite, .5), kfkLamp(.52), kfkSash(.2, .9), kfkSash(.72, .9), kfkSash(.88, .9),
      
      
      kfkDrain(.01), kfkDrain(.99),
      
      ...kfkLights('right', [.2, .7]),
      kfkPorch(.05, 1, 2.1, 'shed', 4, { face: 'left', hipped: true, roofRise: 1.05, eave: 2.8, datum: 244.99, postWidth: .14, colour: kfkWhite,
        postColour: kfkWhite, roofColour: '#8f989a', deckColour: '#7d7468', skirtColour: '#e8e6df' }),
      kfkSash(.17, .75, null, 4.15, 1.5, 'left'), kfkSash(.42, .8, null, 4.8, .9, 'left'), kfkSash(.68, .9, null, 4.05, 1.7, 'left'),
      ...kfkLights('left', [.2, .5, .8], .85, .9, 1.5), kfkSash(.17, .7, null, 4.1, 1.5), kfkSash(.5, .7, null, 4.1, 1.5),
      kfkSash(.2, .8, null, 4.1, 1.4, 'right')],
    planting: [kfkBush(.12, 1.4, 1.1, '#46632f', 1.2), kfkBush(.95, 1.0, .8, '#4c6a34', 1.0)],
    outline: [[887.27, 1206.48], [887.19, 1198.48], [886.79, 1198.49], [886.74, 1193.89], [893.14, 1193.82], [893.19, 1198.42], [897.19, 1198.37], [897.27, 1206.37]],
  }],
  // White front-gable bungalow facing Broadway. Deep porch under the main
  // gable with a solid white parapet trimmed in dark red, square piers and
  // side steps; dark grey roof, shrubs along the parapet.
  [83417808, [2576, 2574], {
    style: kfkSiding('#efefea', '#4d5656'),
    fit: { ...kfkBase(.4, '#a19e96'), roofOutline: [[938.37, 1235.87], [938.37, 1236.89], [931.71, 1236.88], [931.71, 1246.95], [947.56, 1246.95], [947.55, 1240.32], [948.02, 1240.32], [948.02, 1235.87]] },
    add: [kfkPorch(0, 1, 2.8, 'main', 3, { surveyedSupports: true, eave: 2.95, datum: 244.97, solidRail: true, railing: true, postWidth: .5, postTrim: false, colour: kfkWhite,
        postColour: kfkWhite, deckColour: '#8f8a80', stepAt: .06 }),
      kfkDoor(.5, kfkWhite, .45), kfkLamp(.58), kfkSash(.24, .95), kfkSash(.76, .95),
      kfkVent(.5, 4.6), kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.3, .55, .8]), ...kfkLights('right', [.25, .6])],
    planting: [kfkBed(.5, 5.2, .7, 6, '#d65d6a', .6), kfkBush(.1, 1.0, .7, '#4a6833', .7)],
    entryWalk: kfkWalk([[928.4, 1238.9], [924.6, 1238.9], [920.9, 1238.9]]),
    outline: [[938.37, 1235.87], [938.37, 1236.89], [934.51, 1236.85], [934.51, 1246.92], [947.56, 1246.95], [947.55, 1240.32], [948.02, 1240.32], [948.02, 1235.87]],
  }],
]);

// South side of JFK between Broadway and Locust (frames 2579/2583/2584).
kfkSurvey('John F Kennedy Avenue', [883.23, 1227.4], [
  // Beige steel garage building, pale metal roof, white roll-up door on the
  // left of the north gable end and a meter box on the east wall.
  [690595645, [2579, 2577, 2578], {
    front: 0,
    style: { ...kfkMetal('#b3ada3', '#d5d6d2'), trim: '#5a5350' },
    fit: { ...kfkBase(.12, '#a8a59c'), blankFaces: ['front', 'right', 'back'] },
    add: [{ ...kfkGarage(.42, 3.4, '#cdcac2'), face: 'left' }, { kind: 'gable-vent', face: 'front', u: .5, y: 2.66, w: .4, h: .36 },
      kfkDrain(.99, 'left')],
  }],
]);

kfkSurvey('John F Kennedy Avenue', [851.91, 1226.99], [
  // White vinyl ranch (house no. 116). Front-gable porch on the right with a
  // single white post, nine-lite half door, lamp and dark wall mailbox; a
  // large dark-framed window under the main gable to the left.
  [387999266, [2584, 2583, 2581], {
    front: 0,
    style: kfkSiding('#eceee9', '#7d8075'),
    fit: { ...kfkBase(.22, '#9b988f'), parts: sections(1.5634, 244.66, [850.39, 1253.07, 10.33, 22.05, 2.45, 4.6, 'gable', 'd'], [852.98, 1254.28, 5.17, 8.5, 2.45, 4.2], [852.95, 1249.48, 5.17, 8.5, 2.45, 4.2]) },
    add: [kfkPorch(.42, .98, 2.0, 'gable', 2, { roofRise: .9, postWidth: .15, colour: kfkWhite, postColour: kfkWhite,
        deckColour: '#a29f97', gableMaterial: 'siding', gableColour: '#eceee9', gableFill: true }),
      kfkSash(.2, 1.0, null, .9, 1.25), kfkDoor(.6, kfkWhite, 1.15), kfkLamp(.7), kfkSash(.84, .95, null, .9, 1.2),
      kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.2, .45, .75]), ...kfkLights('right', [.3, .6, .85])],
    planting: [kfkBush(.02, .9, .7, '#4b6a35', .7)],
    entryWalk: kfkWalk([[851.2, 1240.6], [851.2, 1236.8], [851.2, 1233.2]]),
  }],
]);

kfkSurvey('John F Kennedy Avenue', [815.94, 1226.62], [
  // White vinyl front-gable house on a block foundation, charcoal shingles.
  // Two sashes and an attic vent in the street gable; triple window and a
  // small rear stoop down the east side.
  [1018958409, [2584, 2585, 2591], {
    front: 0,
    style: kfkSiding('#eceeea', '#5f6563'),
    fit: { ...kfkBase(.48, '#8e8b84'), parts: sections(-1.5708, 244.35, [827.77, 1252.47, 6.6, 17.4, 3.5, 6.2, 'gable', 'd'], [827.92, 1251.22, 8.1, 5.7, 3.5, 6.2]) },
    add: [kfkVent(.5, 4.9),
      kfkDrain(.01), kfkDrain(.99),
      
      
      ...kfkLights('right', [.2, .5, .8]),
      { ...kfkSash(.4, 2.1, null, .8, 1.6), panes: [3, 1] }, kfkDoor(.82, kfkWhite, .5), kfkPorch(.7, .92, 1.5, 'gable', 2, { roofRise: .8, postWidth: .12, colour: kfkWhite, postColour: kfkWhite, deckColour: '#8a857b' }),
      ...kfkLights('left', [.47, .62, .87], .8, .85, 1.45)],
    planting: [kfkBush(.95, .9, .7, '#4e6b35', .7)],
    outline: [[831.07, 1261.17], [824.47, 1261.17], [824.47, 1254.07], [823.87, 1254.07], [823.87, 1248.37], [824.47, 1248.37], [824.47, 1243.77], [831.07, 1243.77], [831.07, 1248.37], [831.97, 1248.37], [831.97, 1254.07], [831.07, 1254.07]],
  }],
]);

// Middle block (frames 2592-2597).
kfkSurvey('John F Kennedy Avenue', [778.32, 1228.85], [
  // White cottage with a glazed sunporch across the street side (a ribbon
  // of six sashes), grey roof.
  [992376628, [2596, 2592, 2593], {
    front: 0,
    style: kfkSiding('#f0f0eb', '#8c9693'),
    fit: kfkBase(.4, '#9a978f'),
    add: [...[.12, .24, .36, .48].map(u => kfkSash(u, .78, null, 1.0, .95)),
      kfkDoor(.64, kfkWhite, .5), kfkSash(.84, .9, null, .95, 1.15), kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.35, .7]), ...kfkLights('right', [.3, .7])],
    planting: [kfkBush(.5, 1.6, .9, '#4b6a33', .9)],
  }],
]);

kfkSurvey('John F Kennedy Avenue', [748.48, 1228.9], [
  // Pale yellow hip-roofed house raised on a high concrete base. Full-width
  // porch under the main hip with square posts, brown timber railings and
  // steps toward the left; half-lite door and one sash under the porch,
  // three sashes (centre pair) down the east side.
  [407320550, [2596, 2595, 2597], {
    front: 0,
    style: kfkSiding('#ebe5c6', '#8d8c86'),
    fit: kfkBase(.85, '#9d998e'),
    add: [kfkPorch(.02, .98, 2.4, 'shed', 5, { roofRise: .3, railing: true, stepAt: .28, postWidth: .16,
        colour: '#ece6cc', postColour: '#7a5a3e', deckColour: '#7d5b40', stepRailColour: '#6f523a',
        roofColour: '#8d8c86' }),
      kfkDoor(.44, kfkWhite, .5), kfkLamp(.36), kfkSash(.72, .86, null, 1.0, 1.25),
      kfkDrain(.01), kfkDrain(.99), kfkSash(.24, .8, null, 1.0, 1.2, 'left'),
      { ...kfkSash(.5, 1.4, null, 1.0, 1.2, 'left'), panes: [2, 2] }, kfkSash(.76, .7, null, 1.2, .9, 'left'),
      ...kfkLights('right', [.3, .7])],
    planting: [kfkBed(.7, 3.2, .7, 4, '#d84a5a', .55), kfkBush(.95, 1.2, 1.0, '#4a6a32', 1.0)],
    entryWalk: kfkWalk([[761.0, 1238.4], [760.2, 1235.2], [758.0, 1232.6]]),
  }],
  // Tan vinyl ranch: front gable on the east with a large three-part picture
  // window, recessed entry with a small sash, and a white two-car door in the
  // west wing beside the concrete drive.
  [1061107593, [2594, 2595, 2597], {
    front: 0,
    style: kfkSiding('#e2d4a8', '#7e8379'),
    fit: kfkBase(.28, '#8f8c83'),
    add: [kfkPicture(.2, 2.3, .8, 1.25), kfkLamp(.36), kfkDoor(.46, kfkWhite, .5), kfkSash(.55, .7, null, 1.0, 1.0),
      kfkGarage(.8, 2.6, '#f2f1ec'), kfkVent(.2, 3.5), kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.35, .75]), ...kfkLights('right', [.6])],
    planting: [kfkBush(.05, 1.1, .8, '#55743a', .8)],
    entryWalk: kfkWalk([[739.9, 1243.6], [739.9, 1238.4], [741.0, 1233.0]]),
  }],
  // White 1.5-storey house with a front-gable single garage on the east, a
  // porch with white posts across the west half, and a brick chimney.
  [797449564, [2594, 2598, 2602], {
    front: 0,
    style: kfkSiding('#efefe9', '#8a8a80'),
    fit: { ...kfkBase(.35, '#9b988f'), parts: sections(1.5432, 240.97, [721.55, 1250.65, 9.99, 16.01, 2.23, 6.33, 'hip', 'd'], [722.91, 1258.22, 7.5, 10.4, 4.43, 7.09, 'gable', 'd'], [721.84, 1261.05, 9.99, 4.79, 5.89, 6.49, 'gable', 'd']) },
    add: [kfkGarage(.25, 2.5, '#f2f2ec'), kfkPorch(.5, .98, 2.0, 'shed', 3, { roofRise: .35, postWidth: .14,
        colour: kfkWhite, postColour: kfkWhite, deckColour: '#8f8b83' }),
      kfkSash(.6, .86), kfkDoor(.76, kfkWhite, .5), kfkLamp(.84),
      kfkStack([721.9, 1250.6], 240.56, 8.4), kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.25, .55, .8]), ...kfkLights('right', [.3, .65])],
    entryWalk: kfkWalk([[718.9, 1240.6], [718.9, 1236.6], [718.9, 1232.6]]),
  }],
]);

// Maple Street, west end (frames 2599-2606). East fronts on Maple.
kfkSurvey('North Maple Street', [707.35, 1228.14], [
  // White vinyl ranch with black shutters and a brown shingle roof, south
  // gable to the left, attached garage at the north end. Mulched bed with
  // low plants along the front, AC unit, white vinyl privacy fence.
  [516491493, [2600, 2599, 2604], {
    style: kfkSiding('#f1f1ec', '#6b6356'),
    fit: kfkBase(.25, '#a29e95'),
    add: [kfkSash(.12, .9, kfkCoal), { ...kfkSash(.36, 1.3, kfkCoal), panes: [2, 2] }, { ...kfkSash(.5, 1.3, kfkCoal), panes: [2, 2] },
      kfkDoor(.64, kfkWhite, .5), kfkLamp(.69), kfkGarage(.777, 2.6, '#f2f2ec'),
      kfkVent(.5, 2.3, 'left'), kfkDrain(.01), kfkDrain(.99),
      ...kfkLights('left', [.35, .65]), ...kfkLights('back', [.2, .5, .8])],
    planting: [kfkBed(.42, 6.0, .9, 8, '#c94a5c', .6), kfkBush(.6, .7, .6, '#4c6a34', .6)],
  }],
]);

kfkSurvey('North Maple Street', [700.24, 1282.98], [
  // Small white cottage: black-shuttered sashes, gabled stoop with a door
  // on the right half, timber deck and rail to the north, brick chimney.
  [262093971, [2603, 2605, 2606], {
    style: kfkSiding('#f2f2ee', '#696155'),
    fit: kfkBase(.32, '#999690'),
    add: [kfkSash(.18, .82, kfkCoal), { ...kfkSash(.42, 1.2, kfkCoal), panes: [2, 2] },
      kfkPorch(.6, .9, 1.4, 'gable', 2, { roofRise: .7, postWidth: .13, colour: kfkWhite, postColour: kfkWhite,
        railing: true, deckColour: '#7c6a55', gableMaterial: 'siding', gableColour: '#f2f2ee' }),
      kfkDoor(.75, kfkWhite, .5), kfkLamp(.66), kfkStack([672.0, 1291.2], 239.9, 5.4),
      kfkDrain(.01), kfkDrain(.99), ...kfkLights('left', [.5]), ...kfkLights('right', [.35, .7])],
    planting: [kfkBush(.1, .9, .7, '#4c6a34', .7)],
    entryWalk: kfkWalk([[679.2, 1291.5], [682.6, 1291.5], [686.0, 1291.5]]),
  }],
]);

export const kennedyPhotoIds = [...kfkHomes.keys()];

export function kennedyPhotoFit(b) {
  const spec = kfkHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || !b.roofParts?.length || b.fit?.streetReference) return b;
  const base = Number.isFinite(spec.front) ? { ...b, front: spec.front } : b;
  const revised = kfkApplyStreetFit(base, spec);
  return revised === base ? b : revised;
}
