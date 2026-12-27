// Easton Street south through Mechanic and Maple. Street references 2413–2459.
// Each survey lists the principal view first and the obliques after it.
// u runs from the viewer's left along the front face. Measured footprints
// are retained. A hip roof and two front bearings are corrected from the views.
import { frontage as eastonKit, applyStreetFit as applyEastonFit } from './neighborhood-photo-fits.js';
import { sections, sash as kitSash, vent as kitVent, overhead, door as kitDoor, glass, porch as kitPorch, pair, lights, dormer } from './photo-kit.js';

const { white, coal, sash, picture, door, lamp, drain, garage, porch,
  cladding, bed, bush, row, siding } = eastonKit;
const blockGrey = '#a8a69c';
const redBrick = '#8e5240';
const navy = '#3d4a63';
const pave = (path, widths, material = 'concrete') => ({ path, widths, material });
const walk = path => pave(path, path.map(() => 1.1));
const found = (height, colour, material = 'concrete') => ({ height, colour, material });
const upper = (u, w, y, h = 1.12, face = 'front') => sash(u, w, null, y, h, face);
const chimney = (pos, datum, height) => ({ kind: 'chimney', pos, datum, height, w: .62, d: .55,
  material: 'brick', colour: '#8c4c3a', capColour: '#b2aea4' });
const vent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .46, h: .5 });
const rails = { railing: true, stepRails: true, stepRailColour: white };

// Footprints whose recorded front is a side wall. The photos show the entry
// and porch on the Easton Street face, so the front is turned to face the street.
const turned = { 806299605: 1.335, 342994442: 1.292 };

const easton = new Map();
function survey(camera, rows) {
  for (const [id, views, spec] of rows)
    easton.set(id, { ...spec, streetReference: { street: id === 600401235 ? 'Maple Street' : 'Easton Street', views, camera } });
}

// North block, east side. Gravel aprons and grade-level sidewalk.
survey([593.92, 1249.42], [
  // Grey 1.5-storey gable front on a split-face block base, with lit basement windows.
  [804619519, [2420, 2419, 2413, 2426], {
    style: siding('#c9ccc8', '#8c7e6b'),
    fit: { foundation: found(.92, blockGrey) },
    add: [sash(.11, .94, null, .95, 1.36), { ...sash(.42, 1.62, null, 1.02, 1.1), panes: [2, 2] },
      sash(.73, .62, null, 1.32, .78), { ...upper(.235, .75, 3.65, .83), gable:true },
      { ...upper(.48, 1.42, 3.78, 1.12), gable:true, panes: [2, 2] }, { ...upper(.72, .62, 3.57, .78), gable:true },
      sash(.11, .9, null, -.62, .52), sash(.5, .78, null, -.62, .52), drain(.985), drain(.015),
      sash(.21, 1.1, null, .92, 1.25, 'left'), door(.45, white, .64, 'left'),
      lamp(.54,'left'), sash(.75, 1.52, null, .92, 1.25, 'left'),
      porch(.02,.98,2.1,'shed',4,{face:'left',skirt:'lattice',railing:true,stepAt:.45,
        stepRails:true,stepRailColour:white,colour:white,roofRise:.9,deckColour:'#817163'}),
      {kind:'dormer',face:'left',pos:[608.91,1247.3],style:'gable',w:2.9,wallHeight:1.5,windowPanes:[2,2]}],
    entryWalk: walk([[609.1,1234.2],[609.1,1239.8],[609.2,1243.6]]),
    planting:[...row([.15,.28,.63,.78],.94,.77,'#49613a',1.1).map(p=>({...p,face:'left',out:2.86})),
      bed(.54,5.6,.92,8,'#dd8290',1.15),bush(.86,1.3,1.1,'#355530',1.26)],
  }],
]);
survey([594.13, 1309.23], [
  // Grey gable front with a tan shingle roof; centred door on a concrete stoop.
  [609472257, [2428, 2426, 2420, 2419], {
    style: { ...siding('#a9b0b0', '#c29a6c'), wallColour: '#bcc2c4', roofColour: '#a6a6a3' },
    fit: { foundation: found(.48, '#9d9a92') },
    add: [kitSash(.44, .85, null, 1.1, .95), kitVent(.5, 3.2), overhead(.58, 4.9, 2.2, 'right', '#eeeeea'), kitDoor(.2, '#eeeeea', .3, 'left')],
    }],
  // Dark hipped ranch behind the gable garage; only the roof and street end read clearly.
  [63924921, [2423, 2426], {
    style: siding('#aea699', '#8f8576'),
    fit: { foundation: found(.34, '#9a978f'), parts: sections(3.1332, 238.43, [617.93, 1322.51, 7.9, 8.1, 2.6, 5, 'gable', 'w', { eaves: [2.7, 3.45], ridgeAt: [618.88, 1322.45] }], [617.88, 1316.66, 7.4, 8.1, 3.2, 5.8, 'hip'], [617.83, 1310.56, 6, 7.9, 2.65, 3.7]), wallEaves: 'split' },
    add: [kitDoor(.03, '#efeeea', .5), glass('front', .135, 2.2, 1.0, 1.35, '#e9e8e2', [2, 1]), kitPorch(0, .215, 1.2, 'none', 0, { railing: true, colour: '#2f5a45', deckColour: '#a19e96', stepAt: .08 }), kitSash(.36, .9, null, .8, 1.35), kitSash(.5, .9, null, .8, 1.35), kitSash(.82, .9, null, .8, 1.35), kitDoor(.12, '#e8e7e2', .65, 'right'), kitPorch(.03, .23, 1.1, 'none', 0, { face: 'right', deckColour: '#8b8d90' }), pair(.62, 1.9, .8, 1.6, 'right'), kitPorch(.44, .8, .55, 'shed', 0, { face: 'right', roofOnly: true, eave: 2.55, datum: 238.43, roofRise: .4, roofColour: '#8f8576', colour: '#efeeea' }), kitVent(.62, 3.8, 'right', .5, .5), ...lights('back', [.3, .7])],
  }],
  // Two views show a single broad sectional door and a street-facing gable
  // on the detached garage. The survey flattened this small roof.
  [951318621, [2426, 2428], {
    kind: 'garage',
    style: { ...siding('#bcb5a3', '#948573', '#eeeae0'), roof: 'gable' },
    fit: { foundation: found(.15, '#b3afa5'), parts: [
      { c:[609.125,1302.445], w:7.423, d:7.423, angle:-.15, eave:2.59, ridge:4.27,
        type:'gable', ridgeDir:Math.PI / 2 - .15, datum:238.15 },
    ] },
    add: [{ ...garage(.5, 5.55, '#ecebe2'), panel:'flush', panels:[1,5], h:2.14 }, drain(.019), drain(.981)],
    driveway: pave([[598.59,1304.16],[602.73,1303.61],[605.64,1303.09]],[4.68,5.1,5.62]),
  }],
  // Long blue-grey ranch: entry and picture pair south, two-car garage north.
  [469053877, [2425, 2431], {
    style: siding('#93a4bb', '#8b8a86'),
    fit: { foundation: found(.24, '#8f8f8a'), parts: sections(-0.0088, 239.25, [574.08, 1308.01, 30.9, 8.9, 2.35, 4, 'hip']) },
    add: [sash(.14, .86, null, .9, 1.1), door(.27, white, .56), lamp(.30),
      { ...sash(.36, 1.68, null, .86, 1.12), panes: [2, 2] }, garage(.48, 2.86, white),
      garage(.6, 2.86, '#4a4744'), sash(.86, .9, null, .9, 1.1),
      porch(.22, .32, .9, 'none', 0), drain(.012), drain(.99)],
    planting: [bush(.94, 2.2, 1.9, '#4c6d2f', 1.4), bush(.03, .9, .7)],
    driveway: pave([[591.75, 1307.6], [586.1, 1307.6], [578.8, 1307.6]], [5.8, 5.9, 6]),
    entryWalk: walk([[588.5, 1314.4], [580.6, 1315.0], [578.8, 1315.1]]),
  }],
]);

// The set-back side-gabled grey building with a wide white overhead door.
// The 2423 camera is the only frame position inside the fit distance.
survey([594.97, 1279.66], [
  [222606205, [2428, 2426, 2419, 2413, 2423], {
    style: siding('#a9adab', '#677870'),
    fit: { foundation: found(.22, '#9c9a93') },
    add: [{ ...garage(.52, 3.12, white), h: 2.04 }, sash(.13, .74, null, .98, .9),
      drain(.02), drain(.98)],
    driveway: pave([[624.8, 1284.6], [624.6, 1279.4], [625.3,1276.2], [627.34,1275.9]], [3.1, 3, 2.93, 2.9]),
  }],
]);

// Middle block, west side.
survey([593.04, 1342.39], [
  // Ranch with a front gable over the garage, dark shake gable and round vent,
  // a raised cedar deck to the south and a brick-trimmed stoop by the garage.
  [1068982003, [2430, 2433, 2434], {
    style: { ...siding('#76808f', '#8a746a'), gableColour: '#47506a' },
    fit: { floor:238.41, foundation: found(.47, '#7d7466', 'stone') },
    add: [sash(.16, .74, null, .82, 1.32), sash(.27, .62, null, .82, 1.32), sash(.36, .62, null, .82, 1.32),
      door(.6, '#5b4838', .7), lamp(.66), garage(.83, 2.95, white),
      cladding(.68, .71, 'brick', redBrick, 2.3),
      porch(.02, .43, 2.2, 'none', 0, { colour: '#8b5a3b', deckColour: '#8b5a3b', railing: true, skirt:'lattice',
        stepRailColour: '#8b5a3b', stepAt: .5 }),
      porch(.66, .986, .32, 'gable', 0, { roofOnly:true, roofRise:1.42, roofTieIn:3.8, gableSiding:true, gableColour:'#47506a',vent:.43 }),
      porch(.55, .7, 1.2, 'none', 0, { colour: '#8b5a3b', deckColour: '#8b5a3b', railing: [0, 1] }),
      drain(.012), drain(.985)],
    planting: [bush(.46, 1.6, 1.7, '#3f5a2c', 1.6), bush(.52, 1.3, 1.1, '#5d7c3a', 1.7),
      bed(.3, 2.8, .9, 4, '#c56b62', 1.1)],
    driveway: pave([[592.25, 1359.6], [588.9, 1359.7], [585, 1359.8]], [3.1, 3.1, 3]),
    entryWalk: walk([[592.2, 1362.7], [588.6, 1362.7], [585, 1362.8]]),
  }],
  // White side-gable cottage with black shutters, a railed porch at the west end, brick base.
  [737856591, [2433, 2430, 2434], {
    style: siding('#ecebe4', '#917c6b'),
    fit: { foundation: found(.62, redBrick, 'brick') },
    add: [sash(.12, .9, coal), sash(.31, .9, coal), sash(.5, .9, coal), door(.74, white, .62),
      lamp(.8), porch(.64, .985, 1.9, 'none', 0, { colour: white, ...rails, railing: [0, 1] }),
      drain(.015), drain(.985), sash(.4, .88, coal, .86, 1.2, 'right')],
    planting: [...row([.22, .4], 1, .8, '#4a6532', .8), bush(.6, 1.2, .9, '#5b7a37', .8)],
  }],
]);

// Two-storey brown block across from the ranches: brick ground floor, sided
// upper floor and a continuous shed porch roof on dark posts.
survey([592.46, 1363.69], [
  [489155911, [2435, 2440, 2441], {
    style: siding('#755240', '#8d7667', '#f0ece2'),
    fit: { floor: 237.22, foundation: found(.22, '#b4b2aa'), blankFaces: ['left'] },
    add: [cladding(0, 1, 'brick', '#6a5146', 2.62), sash(.22, 1.38, null, .82, 1.18),
      sash(.45, 1.24, null, .82, 1.18), door(.62, white, .7), lamp(.66), sash(.78, 1.18, null, .82, 1.18),
      sash(.9, 1.1, null, .82, 1.18), ...[.22, .45, .78, .91].map(u => upper(u, 1.38, 3.42, 1.12)),
      porch(.09, .97, 1.55, 'shed', 6, { colour: '#4b3226', postWidth: .16, roofRise: .38, eave:2.39, datum:237.22,
        roofColour: '#7f6a5a', concreteColour: '#a7a39b' }),
      drain(.012), drain(.988)],
    planting: [{ kind: 'flagpole', u: .98, h: 7.6, out: 3.2 }],
    entryWalk: walk([[603.4, 1391.2], [605, 1391.7], [607.8, 1391.9]]),
  }],
]);

// South block toward Mechanic.
survey([592.48, 1394.42], [
  // Grey sided house under a salmon standing-seam roof, picket-fenced front yard,
  // dark steps at the street end and a gravel drive to the south.
  [374086092, [2437, 2443, 2446], {
    style: { ...siding('#a9a8a2', '#b48d85'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { foundation: found(.55, '#8d8a83') },
    add: [sash(.24, .86, null, .9, 1.18), door(.5, '#4d4440', .66), sash(.78, .86, null, .9, 1.18),
      porch(.38, .62, 1.35, 'none', 0, { deckColour: '#3e3734', stepRailColour: coal, stepRails: true }),
      {...upper(.5, .72, 3.6, .9), gable:true}, drain(.02), drain(.98),
      sash(.52, .72, null, .96, 1.22, 'right'), sash(.66, .72, null, .96, 1.22, 'right')],
    planting: [bush(.06, 1.4, 1.2, '#4f6c33', 1.5), bed(.7, 2.2, .7, 4, '#d9a0b0', 1)],
    entryWalk:walk([[589.3,1419.6],[584.1,1419.4]]),
    driveway: pave([[592.7, 1426.6], [586.4, 1426.4], [579.6, 1426.2], [571.9, 1426.2]], [3.4, 3.4, 3.3, 3.2], 'gravel'),
  }],
]);
survey([593.22, 1454.15], [
  // Grey foursquare under a hip roof with a front dormer and an enclosed, gabled
  // sun porch; red door, lattice skirt and white concrete steps.
  [806299605, [2443, 2446, 2437], {
    style: siding('#c3c6c7', '#8b8a84'),
    fit: { parts: [{ c:[575.52,1436.71], w:9.02,d:9.02,angle:1.335,eave:6.36,ridge:8.63,type:'hip',ridgeDir:1.335,datum:236.54 }], foundation: found(.62, '#a19f98') },
    add: [{ ...picture(.32, 1.62, .9, 1.22) }, door(.55, '#a3342f', .66), lamp(.62),
      { kind:'dormer',face:'front',u:.53,style:'hip',w:2.04,wallHeight:1.25 },
      porch(.18, .98, 2.15, 'gable', 3, { colour: white, datum:236.67, eave:2.67, roofRise: .92, skirt: 'lattice',
        screen:[0,.44], deckColour: '#b9b5ac', stepAt: .64, stepRails: true, stepRailColour: white }),
      upper(.22, .86, 3.62, 1.3), upper(.66, .86, 3.62, 1.3),
      drain(.012), drain(.988), sash(.18, .86, null, .9, 1.3, 'left'),
      upper(.2, .86, 3.62, 1.3, 'left'), upper(.62, .86, 3.62, 1.3, 'left'), upper(.84, .7, 3.62, 1.05, 'left'),
      { ...sash(.36, 1.6, null, .9, 1.26, 'left'), panes: [2, 2] }],
    planting: [bush(.86, 2.2, 1.5, '#3e5e2c', 1.7), bed(.15, 1.8, .6, 3, '#c85a56', .8)],
    entryWalk: walk([[589.6, 1435.4], [586.1, 1435.4], [581.4, 1434.9]]),
  }],
  // White hipped bungalow; inset corner porch with brick pier, dark railing,
  // navy base band, black-shuttered side lights.
  [342994442, [2445, 2444], {
    style: siding('#eeeeea', '#767771'),
    fit: { foundation: found(.72, navy), parts: sections(-0.2788, 236.6, [576.37, 1469.82, 10.6, 12.4, 3.55, 6.5, 'hip', 'd']), roofOutline: [[572.07, 1476.26], [569.35, 1466.74], [580.79, 1463.46], [583.51, 1472.98]] },
    add: [door(.38, white, .62), lamp(.3), sash(.2, .86, coal), sash(.75, .92, coal),
      
      drain(.985), drain(.015),
      sash(.42, .86, coal, .9, 1.22, 'right'), sash(.72, .86, coal, .9, 1.22, 'right'),
      sash(.5, .7, null, -.44, .42, 'right'),
      porch(0, 1, 2.2, 'main', 4, { surveyedSupports: true, colour: white, postWidth: .2, railing: [0, 1], postBase: { colour: '#a9a69e', material: 'stone', width: .5, height: 1.02, toGrade: true }, deckColour: '#7b6a5c', stepAt: .3, stepRailColour: coal })],
    entryWalk:walk([[592.91,1466.8],[586,1467.4],[583.6,1469.5]]),
    planting: [bush(.6, 1.1, .7, '#4f6a33', 1)],
    outline: [[572.07, 1476.26], [569.35, 1466.74], [578.67, 1464.07], [581.4, 1473.59]],
  }],
  // Two-storey grey gable front toward Mechanic, mostly behind a privacy fence and cedars.
  [297023477, [2448, 2447], {
    style: siding('#b9bdb6', '#768a7f'),
    fit: { foundation: found(.5, '#9c9990') },
    add: [sash(.3, .86), door(.62, white, .6), lamp(.68), porch(.54, .82, 1.4, 'shed', 2, { roofRise: .34 }),
      drain(.02), drain(.98),
      {kind:'board-fence', finish:'panel', path:[[605.3,1462.71],[626.4,1463.64]],height:1.79,colour:'#bda282'},
      {kind:'board-fence', finish:'panel', path:[[605.3,1462.71],[605.5,1473.51]],height:1.79,colour:'#b49a79'}],
    planting: [],
  }],
]);

// Maple Street east of Mechanic: dark scalloped cottage with arched gable window,
// metal shed hood on one white post and a stone-edged flower bed.
survey([695.5, 1437.47], [
  [600401235, [2456,2459], {
    style: siding('#68778a', '#736a62', '#e0dacb'),
    fit: { floor:239.59, foundation: found(.74, '#7b8082', 'block') },
    add: [sash(.13, .74, null, .88, 1.27), { ...picture(.48, 1.28, .85, 1.29), style:'arched', archRise:.23, panes:[2,1], frame:'#e4dccc' },
      ...[.18,.51,.79].flatMap((u,i)=>[sash(u,.78,null,i===1?1.29:.88,i===1?.95:1.31,'right'),
        sash(u,.62,null,-.46,.34,'right')]),
      door(.82, '#3a2e28', .7), lamp(.74),
      porch(.711, .956, 1.31, 'gable', 2, { colour: white, postWidth:.13, roofColour: '#777770', roofMaterial: 'metal',
        roofRise:.47, eaveDrop:.71, roofTieIn:.15, gableColour:'#774937', concreteColour:'#77706a', skirtColour:'#63574c' }),
      drain(.015), sash(.5, .72, null, .98, 1.2, 'left')],
    planting: [bed(.41, 4.1, 1.08, 8, '#e3e0d8', 1.12), ...row([.19,.32,.54], .51, .46, '#6a8b3e', .9)],
    entryWalk: walk([[696.2, 1427.5], [692.5, 1427.6], [689.8, 1427.2]]),
  }],
]);
// North end, west side: white hipped bungalow on a brick base, with the gabled
// porch and railed steps at the north end and the chimney to the rear. From the
// north-west (2637, June 2026) the porch also runs along the north side under
// the main eave: white rails over a white lattice skirt, posts on stone piers.
survey([592.07, 1233.48], [
  [827678029, [2637, 2638, 2639], {
    style: siding('#efeee8', '#5f625f'),
    fit: { foundation: found(.7, '#8f8a80', 'concrete'), parts: sections(-0.0068, 240.48, [558.91, 1254.08, 15.9, 9.4, 3.55, 6.9, 'hip', 'w', { ridgeEnds: [[558.93, 1257.33], [558.89, 1250.83]] }]), roofOutline: [[554.26, 1262.06], [554.15, 1246.16], [563.55, 1246.1], [563.66, 1262.0]] },
    add: [sash(.09, .78), sash(.23, .86), sash(.4, .86), { ...door(.56, '#4a443e', .6), face: 'right' }, { ...sash(.24, 1.2), face: 'right' }, { ...sash(.83, .8), face: 'right' },
      dormer(.5, 2.2, 'hip', { face: 'right', pos: [558.87, 1248.53], wallHeight: .9 }),
      porch(0, 1, 2, 'main', 3, { face: 'right', surveyedSupports: true, eave: 3.2, datum: 240.48, postWidth: .3, stepAt: .56, stepRails: true, colour: white, railing: true, balusterColour: white,
        skirt: 'lattice', skirtColour: white, postBase: { colour: '#8c8170', material: 'stone', width: .42, height: .9, toGrade: true } }), drain(.012), drain(.988)],
    planting: [bush(.62, 2.4, 1.3, '#4d6a31', 1.6), bush(.92, 1.2, .9, '#45602d', 1.2)],
    outline: [[554.76, 1261.36], [554.67, 1248.56], [563.07, 1248.5], [563.16, 1261.3]],
  }],
]);

export const eastonPhotoIds = [...easton.keys()];

export function eastonPhotoFit(b) {
  const spec = easton.get(b?.id);
  if (!spec || b.kind !== (spec.kind ?? 'house') || b.fit?.streetReference || !b.roofParts?.length) return b;
  if (spec.kind === 'garage' && (b.roofParts[0].type !== 'flat' || b.roofParts.length !== 1 ||
      !b.poly?.[0] || Math.hypot(b.poly[0][0] - 613.35, b.poly[0][1] - 1305.56) > .05)) return b;
  const turn = turned[b.id];
  const base = turn && Math.abs(b.front - turn) > .3
    ? { ...b, front: turn } : b;
  const fitted = applyEastonFit(base, spec);
  return fitted === base ? b : fitted;
}
