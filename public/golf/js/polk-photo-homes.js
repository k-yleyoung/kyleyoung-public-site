// Maple Street at West Polk, then east along the north and south sides of
// West Polk. Chillicothe Street References 2462-2474; the first listed view
// is the principal one. Footprints are retained, with a roof correction at the twin gables.
// Not fitted: 822557099 (hidden behind the Maple trees in 2463/2466),
// 113592257 (only seen through foliage), 557833332 and 243591894 (beyond the
// street fit's distance guard in every frame).
import { frontage as plkFrontage, applyStreetFit as plkApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, glass, sash as kitSash, door as kitDoor, lights, stack } from './photo-kit.js';

const { white: plkWhite, coal: plkCoal, sash: plkSash, door: plkDoor, lamp: plkLamp,
  drain: plkDrain, porch: plkPorch, cladding: plkCladding, bed: plkBed,
  bush: plkBush, siding: plkSiding } = plkFrontage;

const plkPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const plkFootpath = path => plkPave(path, path.map(() => 1.05));
const plkLights = (face, us, w = .9, y = .92, h = 1.22) => us.map(u => plkSash(u, w, null, y, h, face));
const plkGableLight = (u, w, y, h, shutters = null, face = 'front') =>
  ({ ...plkSash(u, w, shutters, y, h, face), gable: true });
const plkVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .44, h: .48 });
const plkStack = (pos, datum, height, w = .66) => ({ kind: 'chimney', pos, datum, height, w, d: .58,
  material: 'brick', colour: '#8f4f3e', capColour: '#a3a097' });
const plkMetal = (wall, roof) => ({ ...plkSiding(wall, roof), roofMaterial: 'metal', metalPanelWidth: .4 });

const plkHomes = new Map();
function plkSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) plkHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// West side of Maple, south of Polk (frames 2462/2460/2469).
plkSurvey('Maple Street', [697.31, 1383.93], [
  // White vinyl cottage facing Maple. Black-trimmed gable entry porch on the
  // south half with dark posts, half-lite white door, and a black-shuttered
  // window north of it. Weathered brown-grey shingles.
  [910308541, [2462, 2460, 2469], {
    style: plkSiding('#eef0ec', '#6b665c'),
    fit: { foundation: { height: .32, material: 'concrete', colour: '#9c998f' } },
    add: [plkPorch(.33, .73, 1.8, 'gable', 2, { roofRise: .75, postWidth: .14, colour: plkCoal,
        postColour: '#2e2d2c', deckColour: '#8f8b82', gableMaterial: 'siding', gableColour: '#eceee9', gableFill: true }),
      plkDoor(.45, plkWhite, .3), plkLamp(.55), plkSash(.16, .86, plkCoal, .92, 1.2), plkSash(.87, .86, plkCoal, .92, 1.2),
      plkGableLight(.5, .6, 3.55, .7, null, 'left'), plkVent(.5, 3.7, 'right'),
      plkDrain(.01), plkDrain(.99),
      ...plkLights('left', [.35, .72]), ...plkLights('right', [.405, .7])],
    planting: [plkBush(.9, 1.0, .8, '#4f6d36', .8), plkBed(.52, 1.0, .5, 3, '#d9d36a', .45)],
    entryWalk: plkFootpath([[688.9, 1385.3], [692.6, 1385.3], [695.6, 1385.3]]),
  }],
  // Long tan ranch behind the white vinyl privacy fence, brown shingle roof.
  // 2462 shows the east gable end with a single small window; the north
  // front is inferred from the regular window rhythm.
  [560239664, [2462, 2469], {
    style: plkSiding('#e6d7ae', '#95847c'),
    fit: { foundation: { height: .26, material: 'concrete', colour: '#a29c8e' } },
    add: [plkSash(.12, 1.0, null, .95, 1.15), plkSash(.27, 1.0, null, .95, 1.15),
      plkDoor(.4, plkWhite, .3), plkLamp(.43), plkSash(.55, 1.4, null, .95, 1.15),
      plkSash(.72, 1.0, null, .95, 1.15), plkSash(.88, 1.0, null, .95, 1.15),
      plkGableLight(.5, .5, 3.3, .45, null, 'right'), plkVent(.5, 3.9, 'left'),
      plkSash(.5, .62, null, 1.1, .7, 'right'),
      plkDrain(.01), plkDrain(.5), plkDrain(.99), ...plkLights('back', [.2, .45, .7, .88], .9)],
  }],
]);

// North-west corner of Maple and Polk (frame 2467). South front on Polk.
plkSurvey('West Polk Street', [702.37, 1338.93], [
  // White bungalow, brown shingles and a brick chimney. Gabled stoop with
  // white posts, railings and lattice skirt to the west; black-shuttered
  // paired window under the east front gable.
  [671708179, [2467, 2465], {
    style: plkSiding('#f0f0ea', '#94776a'),
    fit: { foundation: { height: .5, material: 'concrete', colour: '#8f8d86' }, parts: sections(1.5612, 239.55, [672.1, 1319.43, 9.2, 12.1, 3, 5.6, 'gable', 'd'], [671.76, 1326.38, 7.6, 2.4, 2.55, 4.55, 'gable', 'd'], [675.5, 1319.59, 3.2, 4.1, 3.05, 4.25]), roofOutline: [[667.44, 1313.42], [676.64, 1313.33], [676.68, 1317.53], [677.08, 1317.53], [677.12, 1321.63], [676.72, 1321.63], [676.75, 1325.43], [675.55, 1325.44], [675.57, 1327.54], [667.97, 1327.62], [667.95, 1325.52], [667.55, 1325.52]] },
    add: [plkPorch(.03, .83, 2.1, 'main', 2, { surveyedSupports: true, eave: 2.3, datum: 239.55, stepAt: .4, postBase: { colour: '#ecebe4', material: 'concrete', width: .62, height: 1.15, toGrade: true }, railing: true, stepRails: false, postWidth: .36,
        colour: plkWhite, postColour: plkWhite, deckColour: '#8c8880', skirt: 'lattice', skirtColour: '#efeee8' }),
      plkSash(.24, .85, plkCoal, .95, 1.3), plkDoor(.5, plkWhite, .5), plkLamp(.42),
      { ...plkSash(.74, 1.4, plkCoal, .95, 1.3), layout: 'double-vertical' },
      plkVent(.5, 4.6), plkStack([672.9, 1319.4], 239.42, 6.6),
      plkDrain(.01), plkDrain(.99),
      ...plkLights('left', [.3, .65], .86, 1.0, 1.25), plkSash(.2, .85, plkCoal, .95, 1.35, 'right'), { ...plkSash(.48, 1.4, plkCoal, .95, 1.35, 'right'), layout: 'double-vertical' }, plkSash(.77, .85, plkCoal, 1.55, .75, 'right')],
    planting: [plkBush(.48, 1.2, .9, '#4a6834', .8), plkBed(.6, 2.2, .7, 5, '#e08aa0', .5)],
    entryWalk: plkFootpath([[669.4, 1328.6], [669.4, 1331.5], [669.4, 1334.2]]),
    outline: [[667.64, 1313.62], [676.44, 1313.53], [676.48, 1317.83], [676.88, 1317.83], [676.91, 1321.33], [676.51, 1321.33], [676.55, 1325.23], [667.75, 1325.32]],
  }],
]);

// South side of Polk east of Maple (frame 2470, north fronts).
plkSurvey('West Polk Street', [712.88, 1339.66], [
  // Pale grey cottage under a grey standing-seam roof. Enclosed front
  // porch with a ribbon of six white sashes and a brown door, timber ramp.
  [898035865, [2470, 2473, 2468], {
    style: plkMetal('#9fa09a', '#8e989c'),
    fit: { foundation: { height: .42, material: 'concrete', colour: '#9a978f' }, parts: sections(-1.587, 240.73, [720.22, 1359.52, 8.6, 7.3, 3.1, 5.8], [720.19, 1363.97, 8.2, 8.2, 2.6, 5.7, 'gable', 'd'], [721.3, 1355.5, 5.1, 6.7, 2.5, 4.1, 'gable', 'd']) },
    add: [
      
      
      ...plkLights('left', [.35, .7]), ...plkLights('right', [.3, .65]),
      ...[.13, .27, .41, .56].map(u => plkSash(u, .78, null, 1.05, .78)), plkSash(.1, .8, null, 1.05, .78, 'right'), plkDoor(.72, '#7d4f3a', .42), plkSash(.88, .85, null, .95, 1.15), plkPorch(.66, .98, 1.6, 'none', 0, { railing: true, colour: '#7d6248', deckColour: '#7d6248' }), plkDrain(.99)],
    planting: [plkBush(.95, 1.4, 1.2, '#4d6b33', 1.1), plkBush(.03, 1.0, .9, '#557236', .8)],
    outline: [[724.35, 1367.8], [716.35, 1367.93], [716.17, 1356.23], [718.96, 1356.19], [718.9, 1352.49], [723.7, 1352.41], [723.76, 1356.11], [724.16, 1356.1]],
  }],
  // Small grey-tan gable cottage with a brick chimney. Shed porch with
  // white posts across the west half, brown door, block steps.
  [48558875, [2470, 2473], {
    style: { ...plkSiding('#b9b4a2', '#4f524e'), wallColour: '#e6e5df', roofColour: '#6d5a4e' },
    fit: { foundation: { height: .36, material: 'concrete', colour: '#8c897f' }, parts: sections(-1.587, 241.96, [744.42, 1359.54, 8.3, 9.9, 3.4, 5.25, 'gable', 'd'], [745.94, 1354.56, 4.7, 4.2, 3.1, 4.3, 'gable', 'd']) },
    add: [glass('front', .31, 4, 1, 1.35, '#e9e8e2', [6, 3]), kitSash(.77, 1.1, '#8a3a2c', .95, 1.25), glass('left', .91, 1.7, 1, 1.35, '#e9e8e2', [3, 3]), glass('left', .68, 2.2, 1, 1.35, '#e9e8e2', [4, 3]), kitSash(.42, .8, null, 1, 1.5, 'left'), kitDoor(.09, '#efefe8', .5, 'right'), ...lights('right', [.35, .65], .9), ...lights('back', [.3, .7], .9), stack([744.91, 1362.18], 241.85, 6.2, '#7c4a3c', .6)],
    planting: [plkBush(.9, 1.1, .9, '#4a6633', .9)],
    outline: [[748.65, 1364.42], [740.35, 1364.55], [740.19, 1354.65], [743.59, 1354.6], [743.55, 1352.5], [748.25, 1352.42], [748.29, 1354.52], [748.49, 1354.52]],
  }],
]);

// North side of Polk (frames 2474/2472/2475). South front.
plkSurvey('West Polk Street', [744.83, 1340.15], [
  // White 1.5-storey frame house with twin front gables and a low porch
  // (shed form stands in for the shallow hip) on brick piers across the
  // low west wing.
  [691228425, [2474, 2472, 2475], {
    style: plkSiding('#f1f1ec', '#8e9597'),
    // The low porch eave was being extended across both upper floors.
    // Keep the surveyed ridge height and draw the two forward peaks separately.
    fit: { parts: [
      { c:[759.15,1318.73], w:13.44,d:7.8, angle:3.13, type:'gable', ridgeDir:1.559, eave:5.86,ridge:8.4,datum:241.812 },
      { c:[763.68,1322.87], w:5.05,d:5.22, angle:3.13, type:'gable', ridgeDir:3.13,eave:5.85,ridge:7.55,datum:241.812 },
      { c:[761.65,1310.8], w:7.4,d:10.1, angle:3.13, type:'gable', ridgeDir:1.559,eave:5.83,ridge:8.3,datum:241.812 }
    ], foundation: { height: .55, material: 'brick', colour: '#8a5444' } },
    add: [plkPorch(.04, .64, 2.2, 'shed', 3, { postWidth: .2, roofRise: .4, colour: plkWhite,
        postColour: plkWhite, roofColour: '#7f8789', deckColour: '#8c877e', datum:242.15,eave:2.58,
        postBase:{colour:'#a48d73',material:'stone',width:.58,height:.89,toGrade:true}, skirtColour:'#aa9a86' }),
      { ...plkCladding(.04, .64, 'brick', '#8a5444', .75), face: 'front' },
      plkDoor(.32, plkWhite, .55), plkLamp(.38), plkSash(.15, .82, null, 1.05, 1.3),
      plkSash(.52, .82, null, 1.05, 1.3), plkSash(.82, .82, null, 1.05, 1.35),
      plkSash(.77, .8, null, 3.7, 1.15), plkSash(.33, .93, null, 3.59, 1.22),
      plkPorch(.1,.52,.26,'gable',0,{ roofOnly:true,roofRise:1.45,roofTieIn:3.6,gableSiding:true }),
      plkDrain(.01), plkDrain(.64), plkDrain(.99),
      ...plkLights('left', [.15, .55], .82, 1.05, 1.3), ...plkLights('left', [.15,.56], .8, 3.7, 1.1),
      ...plkLights('right', [.405, .7], .82, 1.05, 1.3)],
    planting: [plkBush(.66, 1.3, .9, '#47632f', .9), plkBush(.02, 1.0, .8, '#4e6a35', .8)],
    entryWalk: plkFootpath([[758.6, 1326.4], [758.6, 1330.6], [758.6, 1334.6]]),
  }],
]);

export const polkPhotoIds = [...plkHomes.keys()];

export function polkPhotoFit(b) {
  const spec = plkHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  const base = Number.isFinite(spec.front) ? { ...b, front: spec.front } : b;
  const revised = plkApplyStreetFit(base, spec);
  return revised === base ? b : revised;
}
