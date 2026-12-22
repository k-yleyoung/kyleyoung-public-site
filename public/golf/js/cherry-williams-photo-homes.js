// Cherry, Williams, East and Frederick Streets (southwest), fitted to
// Chillicothe Street References. The first listed view of each house is the
// principal one, compared against a render. Houses keep their measured
// footprints and roof sections; u runs from the viewer's left facing a wall.
import { frontage as cwFrontage, applyStreetFit as cwApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: cwWhite, cream: cwCream, sash: cwSash, door: cwDoor, lamp: cwLamp, drain: cwDrain,
  porch: cwPorch, picture: cwPicture, garage: cwGarage, cladding: cwCladding, bed: cwBed, bush: cwBush,
  row: cwRow, siding: cwSiding, brick: cwBrick } = cwFrontage;

const cwPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const cwWalk = path => cwPave(path, 1.0);
const cwLights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => cwSash(u, w, shutters, y, h, face));
const cwVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .42, h: .46, colour: cwWhite });
const cwStack = (pos, datum, height, w = .6, colour = '#8c4f3e') => ({ kind: 'chimney', pos, datum, height, w, d: .56,
  material: 'brick', colour, capColour: '#9b978f' });
const cwMetal = (wall, roof, trim = cwWhite) => ({ ...cwSiding(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: .4 });
const cwBase = (material, colour, height) => ({ foundation: { height, material, colour } });
const cwGreen = '#56703a';
// A sash whose casing stays white when the trim (fascia, porch beams) is darker.
const cwFramed = (u, w, y, h, face = 'front', shutters = null, frame = cwWhite) => ({ ...cwSash(u, w, shutters, y, h, face), frame });

const cwHomes = new Map();
function cwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) cwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// East Street, west end (the stretch toward Samuel), from the 1684 position.
cwSurvey('East Street', [-172.46, 2957.06], [
  // Grey-tan vinyl house under a low tan metal roof that runs down over a
  // full-width front porch on seven rough-sawn brown posts; dark stacked
  // stone skirt, single sash, brown entry door, paired sash to the right.
  // Two sash and a gable louvre on the west gable wall.
  [180705675, [1684, 1686, 1687, 1689], {
    style: { ...cwMetal('#b4aa90', '#a49d8e', '#8a7a66'), porch: 'full', porchPosts: '#5e4c3b' },
    fit: { ...cwBase('concrete', '#8f8a80', .2), outlineWalls: false },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.4, u0: .1, u1: 1, columns: 7, surveyedSupports: true,
        postWidth: .16, colour: '#5e4c3b', deckColour: '#7d7468' },
      cwFramed(.332, .84, .9, 1.3), cwDoor(.52, '#4b3c31', .2), cwFramed(.697, .8, .9, 1.3), cwFramed(.773, .8, .9, 1.3),
      cwCladding(.01, .99, 'stone', '#5a534d', .55),
      cwFramed(.216, .8, .95, 1.2, 'right'), cwFramed(.45, .85, .95, 1.2, 'right'), cwVent(.5, 2.75, 'right')],
  }],
  // Cream vinyl cottage under a brown standing-seam roof. A brown metal
  // shed porch on two dark posts covers the white four-lite door between
  // two coach lanterns; black board-and-batten shutters flank a sash either
  // side; dark stacked-stone skirt. House number 1122 on the left post.
  [39062072, [1684, 1605, 1606], {
    style: cwMetal('#e3d9bd', '#735c49', '#3a302a'),
    fit: { ...cwBase('concrete', '#8f8a80', .18), outlineWalls: false, partsFromRoof: true },
    add: [cwPorch(.27, .67, 3.0, 'shed', 2, { postWidth: .18, postColour: '#2f2924', colour: '#2f2924',
        roofColour: '#735c49', roofRise: .35, deckColour: '#8e8a82' }),
      cwFramed(.207, 1.13, .78, 1.42, 'front', '#2c2724'), { ...cwDoor(.49, '#f2f1ec', .25), lites: 4 }, cwLamp(.413), cwLamp(.564),
      cwFramed(.761, 1.06, .78, 1.42, 'front', '#2c2724'), cwCladding(.01, .99, 'stone', '#4f4a46', .45), cwDrain(.01), cwDrain(.99)],
    planting: [cwBush(.06, .8, .7, cwGreen, .5)],
    entryWalk: cwWalk([[-177.4, 2966.2], [-177.4, 2963], [-177.4, 2960.2]]),
  }],
]);

// East Street at the Samuel corner, from the 1609 position.
cwSurvey('East Street', [-211.89, 2962.61], [
  // Light blue-grey ribbed-metal single-wide, its end to the street under a
  // low gable, dark green fascia, corner boards and bottom rail over a white
  // skirt; one sash with dark green shutters. A flat dark green carport with
  // a maroon corner post stands on its left.
  [762250856, [1609, 1607, 1604], {
    style: { ...cwMetal('#dbe1e3', '#c9cdca', '#2e4a3d'), wall: 'metal', form: 'mobile', storeys: 1 },
    fit: { outlineWalls: false, foundation: { material: 'metal', colour: '#e2e4df', height: .8 }, parts: [
      { c: [-221.88, 2941.55], angle: .837, w: 4.51, d: 17.5, eave: 3.05, ridge: 3.4, datum: 231.17, type: 'gable', ridgeDir: 2.408 },
    ] },
    add: [cwFramed(.83, .86, .95, 1.25, 'front', '#2e4a3d'),
      { kind: 'awning', roofColour: '#2f4c3e', trim: '#2e4a3d',
        poly: [[-222.46, 2951.02], [-219.1, 2948], [-225.19, 2941.24], [-228.55, 2944.26]],
        plane: { origin: [-222.46, 2951.02], elevation: 233.6, gradient: [0, 0] },
        supports: [[-222.2, 2950.6], [-219.5, 2948.2]] }],
    driveway: cwPave([[-213.6, 2960.4], [-217.2, 2955.2], [-220.6, 2950.4]], 3.2),
  }],
]);

// Frederick Street, west end, from the 1582 position.
cwSurvey('Frederick Street', [-167.05, 3159.1], [
  // Grey vertical-panel double-wide under a charcoal metal roof with a low
  // centre cross gable; white trim and a darker skirt. Tall sash at the
  // left, a pair of sash, a white storm door under a coach lamp, then one
  // more sash; a brown wood deck with side stairs and a lattice skirt, and a
  // long clipped hedge across the right half. Two sash and a louvre on the
  // east gable wall.
  [1011776432, [1582, 1581, 1579], {
    style: { ...cwMetal('#8b8e8f', '#46484b'), wall: 'metal', form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#66696b', height: .7 }, parts: [
      { c: [-182, 3180], angle: 1.553, w: 15.6, d: 11.5, eave: 3.5, ridge: 4.4, datum: 228.817, type: 'gable', ridgeDir: 1.553 },
      { c: [-181.63, 3177.13], angle: -1.589, w: 8.44, d: 5.76, eave: 3.5, ridge: 4.25, datum: 228.82, type: 'gable', ridgeDir: -.018 },
    ] },
    add: [cwSash(.135, .8, null, .95, 1.45), cwSash(.419, .62, null, 1.05, 1.15), cwSash(.471, .8, null, 1.05, 1.15),
      cwDoor(.632, '#f1f0ea', .35), cwLamp(.585), cwSash(.86, .75, null, 1.05, 1.15),
      cwPorch(.43, .89, 2.2, 'none', 0, { railing: true, railPattern: 'open', stepAt: .12, stepRails: true,
        deckColour: '#76583f', colour: '#76583f', skirt: 'lattice', skirtColour: '#6e5240' }),
      cwVent(.5, 2.45, 'left'), cwSash(.356, .9, null, 1.05, 1.15, 'left'), cwSash(.77, .8, null, 1.05, 1.15, 'left'),
      cwDrain(.012)],
    planting: [cwBush(.79, 3.6, 1.45, '#4a6a2e', 3.1), cwBush(.97, .8, .9, cwGreen, .6)],
  }],
]);

// Frederick Street, west end, from the 1578 position.
cwSurvey('Frederick Street', [-202.64, 3160.93], [
  // White vinyl manufactured home with grey shingles and a small front
  // gable. Shuttered picture window under a black eyebrow at the left, a
  // pair of sash, white storm door, then a shuttered sash with a window AC
  // unit; dark stained deck with lattice skirt and stairs running right
  // along the wall; white skirt.
  [923756377, [1578, 1577], {
    style: { ...cwSiding('#ecece6', '#8a8780'), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#e7e7e1', height: .7 }, parts: [
      { c: [-182.195, 3141.43], angle: 2.949, w: 13.258, d: 9.018, eave: 3.03, ridge: 3.89, datum: 229.47, type: 'gable', ridgeDir: 2.949 },
      { c: [-184.79, 3142.27], angle: -3.334, w: 5.17, d: 3.61, eave: 3.03, ridge: 3.65, datum: 229.47, type: 'gable', ridgeDir: -1.764 },
    ] },
    add: [cwSash(.157, 1.25, '#222221', .95, 1.45), cwSash(.423, .66, null, 1.05, 1.2), cwSash(.474, .66, null, 1.05, 1.2),
      cwDoor(.612, '#f1f0ea', .35), cwSash(.72, .7, '#222221', 1.05, 1.2),
      cwPorch(.35, .62, 1.9, 'none', 0, { railing: true, railPattern: 'open', stepAt: .9, stepRails: true,
        deckColour: '#45382f', colour: '#45382f', skirt: 'lattice', skirtColour: '#3e332b' }),
      cwVent(.45, 2.35), cwDrain(.005)],
  }],
]);

// Frederick Street, middle, from the 1585/1587 position.
cwSurvey('Frederick Street', [-136.4, 3158.2], [
  // Pale grey-blue lap-sided cottage, grey shingles and a red brick chimney
  // with a metal cap. Triple window, then a white door under a shallow white
  // metal shed porch on one white and one bare wood post, with raw wood
  // railings each side of the centre steps; house number 102. Two sash on
  // the east gable wall.
  [82727700, [1585, 1584], {
    style: cwSiding('#c8ccd1', '#8e8c87'),
    fit: cwBase('concrete', '#9c988f', .25),
    add: [cwSash(.06, .8, null, .9, 1.3), cwSash(.507, .7, null, .9, 1.3), cwSash(.598, 1.0, null, .9, 1.3), cwSash(.687, .7, null, .9, 1.3),
      cwDoor(.851, '#eeeeea', 1.5), cwLamp(.76),
      cwPorch(.58, .995, 1.7, 'shed', 2, { postWidth: .13, postColour: '#d9d6cc', colour: '#b49b79', roofColour: '#d6d6d0',
        roofRise: .3, railing: true, railPattern: 'open', stepAt: .65, stepRails: true, deckColour: '#a88f70' }),
      { kind: 'chimney', at: 'ridge', u: .6, colour: '#a4523f' },
      cwSash(.33, .75, null, 1.0, 1.15, 'right'), cwSash(.77, .65, null, 1.0, 1.15, 'right'), cwDrain(.57)],
  }],
  // Cream vinyl attached garage under dark green shingles and brown
  // gutters: brown eight-panel double door with a top row of lights, a
  // black lantern, and a black barn star in the street gable.
  [76652495, [1587, 1586, 1583], {
    style: cwSiding('#e8deb9', '#4f594b', '#6b4a33'),
    fit: { ...cwBase('concrete', '#a7a294', .12), blankFaces: ['left'] },
    add: [cwGarage(.504, 5.0, '#7a4a2d'), cwLamp(.093), cwDrain(.995), cwSash(.3, .8, '#2d4b38', .95, 1.2, 'right')],
    driveway: cwPave([[-136.6, 3173.2], [-137.6, 3166.2], [-138.4, 3160.2]], 6.2),
  }],
  // Cream vinyl wing with a blank street gable, dark green shingles and
  // brown gutters and downspouts; the side door between two small sash is
  // fenced by a white picket porch rail with capped square posts.
  [310341956, [1587, 1445], {
    style: cwSiding('#e8deb9', '#4f594b', '#6b4a33'),
    fit: { ...cwBase('concrete', '#a7a294', .12), blankFaces: ['front'] },
    add: [cwDrain(.686), cwDrain(.974), { ...cwDoor(.255, '#f0eee6', .5, 'right'), w: .9 }, cwLamp(.33, 'right'),
      cwSash(.46, .7, '#2d4b38', 1.0, 1.1, 'right'), cwSash(.68, .7, null, 1.0, 1.1, 'right'),
      cwPorch(.04, .8, 1.9, 'none', 4, { face: 'right', railing: true, railPattern: 'open', colour: cwWhite,
        postColour: cwWhite, postWidth: .16, deckColour: '#bdb8ad' })],
  }],
]);

// Williams Street at Frederick, from the 1723/1724 position. Both houses
// show their long east walls to Williams Street.
cwSurvey('Williams Street', [-2.18, 3170.78], [
  // White lap-sided cottage under a grey standing-seam hip roof with a capped
  // brick chimney. Black-shuttered sash either side of a white storm door
  // with a black lantern; bare wood steps with side rails up to the door.
  [97360947, [1723, 1719], {
    style: cwMetal('#ecece8', '#8e8d89'),
    fit: { ...cwBase('concrete', '#a5a39b', .35), parts: sections(-1.583, 226.71, [17.36, 3174.05, 8.6, 8, 3.4, 4.7, 'gable', 'd'], [21.85, 3174, 8, 8, 3.3, 4.65]) },
    add: [cwSash(.33, .95, '#1d1d1f', .95, 1.35, 'right'), cwDoor(.63, '#f2f2ee', .45, 'right'), cwLamp(.71, 'right'),
      cwSash(.84, .85, '#1d1d1f', .95, 1.35, 'right'), cwDrain(.99, 'right'),
      cwPorch(.52, .77, 1.4, 'none', 0, { face: 'right', stepAt: .5, stepRails: true, deckColour: '#a99474', colour: '#a99474' }),
      cwStack([17.89, 3173.81], 226.45, 5.9, .62, '#9a4b3a')],
    planting: [cwBush(.33, .6, .5, cwGreen, .5)],
    outline: [[25.9, 3177.95], [13.3, 3178.1], [13.21, 3170.1], [25.81, 3169.95]],
  }],
  // Pale grey corrugated single-wide under a blue standing-seam roof, with
  // pale blue shutters on a slider, two sash, a triple window and the white
  // storm door (number 600) under a lantern; a weathered wood deck with a
  // lattice skirt and side steps covers the north end; white metal skirt.
  [568834001, [1724, 1717, 1721], {
    style: { ...cwMetal('#dcdedc', '#4e5f7b'), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#e3e5e2', height: .85 } },
    add: [cwSash(.283, 1.2, '#a9b4c6', 1.2, .85, 'left'), cwSash(.465, 1.4, '#a9b4c6', 1.2, .85, 'left'),
      cwSash(.623, .72, '#a9b4c6', 1.15, .9, 'left'), cwSash(.79, .62, null, 1.0, 1.15, 'left'), cwSash(.833, .62, null, 1.0, 1.15, 'left'),
      cwSash(.876, .62, null, 1.0, 1.15, 'left'), { ...cwDoor(.945, '#eeeeea', .5, 'left'), w: .8 }, cwLamp(.978, 'left'),
      cwPorch(.7, .985, 2.4, 'none', 0, { face: 'left', railing: true, railPattern: 'open', stepSide: 'left', skirt: 'lattice',
        deckColour: '#a39883', colour: '#a39883', skirtColour: '#8f8573' })],
  }],
]);

// Williams Street, the 693 block, from the 1730 position.
cwSurvey('Williams Street', [-2.53, 3201.47], [
  // White lap-sided cottage with a front cross gable, brown-grey shingles
  // and a pale stone chimney. A white storm door under a striped aluminium
  // awning at the gable end, one sash, then a recessed corner porch behind a
  // second striped awning.
  [759853734, [1730, 1723, 1726], {
    style: cwSiding('#ecebe6', '#8f8679'),
    fit: { ...cwBase('concrete', '#a5a39b', .3), parts: [
      { c: [19.985, 3192.28], angle: 3.049, w: 11.148, d: 10.604, eave: 3.01, ridge: 4.71, datum: 226.14, type: 'gable', ridgeDir: 3.049 },
      { c: [17.34, 3189.56], angle: -3.234, w: 5.24, d: 5.84, eave: 3.01, ridge: 4.68, datum: 226.14, type: 'gable', ridgeDir: -1.663 },
    ] },
    add: [cwDoor(.2, '#efefea', .45), cwPorch(.14, .27, .95, 'shed', 0, { roofColour: '#eeeee8', roofRise: .3, deckColour: '#b9b5ab' }),
      cwSash(.326, .78, null, .9, 1.3), cwDrain(.47),
      cwPorch(.48, .76, 1.5, 'shed', 2, { postWidth: .1, postColour: cwWhite, colour: cwWhite, roofColour: '#eeeee8', roofRise: .25 }),
      cwVent(.235, 3.1), { kind: 'chimney', at: 'ridge', u: .4, colour: '#a9a398', material: 'stone' }],
  }],
  // White lap-sided house: a front gable with a short brick chimney over
  // black-shuttered sash either side of the storm door under a white
  // aluminium awning, a third shuttered sash, and a side-gabled garage wing
  // with a white overhead door in black trim; wood deck and long ramp in
  // front on a red brick foundation.
  [219714188, [1730, 1726, 1729, 1731], {
    style: cwSiding('#eeeeea', '#5f5f5f'),
    fit: { ...cwBase('brick', '#9c5a46', .45), parts: [
      { c: [20.59, 3206.91], angle: -3.071, w: 7.78, d: 12.75, eave: 3.0, ridge: 4.6, datum: 225.9, type: 'gable', ridgeDir: -1.5 },
      { c: [17.91, 3213.05], angle: -3.071, w: 5.1, d: 8.29, eave: 2.95, ridge: 3.9, datum: 225.94, type: 'gable', ridgeDir: -3.071 },
    ] },
    add: [cwSash(.153, .75, '#1d1d1f', .95, 1.3), cwDoor(.307, '#f1f1ec', .45), cwSash(.455, .65, '#1d1d1f', .95, 1.3),
      cwSash(.644, .69, '#1d1d1f', .95, 1.3), cwGarage(.864, 2.45, '#eeeeea'),
      cwPorch(.24, .41, .8, 'shed', 0, { roofColour: '#ecece6', roofRise: .25, deckColour: '#a28d6f' }),
      cwPorch(.25, .62, 1.6, 'none', 0, { railing: true, railPattern: 'open', stepAt: .2, deckColour: '#a28d6f', colour: '#a28d6f',
        ramp: { side: 'right', length: 6 } }),
      cwVent(.312, 3.4), cwStack([17.77, 3206.12], 225.9, 5.5, .5, '#9a4b3a')],
  }],
]);

// Williams Street, the 606 block, from the 1732 position.
cwSurvey('Williams Street', [-2.16, 3232.01], [
  // Blue-grey cottage under dark grey shingles with a shallow sided front
  // gable over a picture window with sidelights. White storm door (606)
  // with a lantern, black shutters, a small sash and a shuttered sash to the
  // right; a bare wood deck with rails and centre steps onto a brick walk.
  [617578922, [1732, 1727], {
    style: cwSiding('#9aa4ab', '#5b5b5b'),
    fit: { ...cwBase('concrete', '#8d8c86', .25), parts: [
      { c: [-21.435, 3225.483], angle: 3.117, w: 12.204, d: 9.553, eave: 2.46, ridge: 4.9, datum: 227.08, type: 'gable', ridgeDir: 3.117 },
      { c: [-17.97, 3226.68], angle: -.025, w: 3.29, d: 2.67, eave: 2.46, ridge: 3.45, datum: 227.08, type: 'gable', ridgeDir: 1.546 },
    ] },
    add: [cwDoor(.183, '#f2f2ee', .4), cwLamp(.244), { ...cwPicture(.394, 2.4, .85, 1.3), shutters: '#1d1d1f' },
      cwSash(.589, .66, null, 1.1, .9), cwSash(.775, .65, '#1d1d1f', 1.0, 1.15),
      cwPorch(.03, .34, 1.9, 'none', 0, { railing: true, railPattern: 'open', stepAt: .62, deckColour: '#a69479', colour: '#a69479' }),
      cwDrain(.995)],
    entryWalk: cwPave([[-14.6, 3229.2], [-12.2, 3229.6], [-9.6, 3229.8]], 1.1, 'brick'),
  }],
]);

// Cherry Street, the 300 block, from the 1316-1318 position.
cwSurvey('Cherry Street', [47.99, 2095.26], [
  // Pale mint-cream vinyl hip-roofed house with a front cross gable; a
  // small white gabled portico on two posts with white picket rails shelters
  // the door with its fan light (312) and a coach lamp; centre picture
  // window between narrow sash; brown-grey shingles; concrete drive north.
  [484212104, [1316, 1314], {
    style: cwSiding('#d9dbbd', '#7e766c'),
    fit: { ...cwBase('concrete', '#a5a297', .35), parts: [
      { c: [22.547, 2110.48], angle: -1.635, w: 17.507, d: 9.55, eave: 3.47, ridge: 4.89, datum: 233.36, type: 'hip', ridgeDir: -1.635 },
      { c: [28.36, 2108.1], angle: -.064, w: 5.54, d: 5.6, eave: 3.47, ridge: 4.6, datum: 233.36, type: 'gable', ridgeDir: 1.506 },
    ] },
    add: [cwSash(.24, .6, null, .95, 1.25), cwDoor(.46, '#2f3a52', .5), cwLamp(.6),
      cwSash(.69, .5, null, .9, 1.35), cwPicture(.786, 1.3, .9, 1.35), cwSash(.885, .5, null, .9, 1.35),
      cwPorch(.12, .5, 1.9, 'gable', 2, { postWidth: .14, postColour: cwWhite, colour: cwWhite, roofColour: '#7e766c',
        roofRise: .9, railing: true, railPattern: 'open', stepAt: .78, deckColour: '#b4b0a6', gableColour: '#d9dbbd' }),
      cwSash(.2, .75, null, 1.0, 1.2, 'right'), cwSash(.8, .75, null, 1.0, 1.2, 'right'), cwDrain(.995)],
    driveway: cwPave([[35.6, 2102.6], [31.8, 2102.8], [27.4, 2103]], 3.2),
  }],
  // Taupe lap-sided foursquare with a brown shingled hip roof and a hipped
  // front dormer with paired sash; maroon-shuttered sash upstairs; full
  // front porch on tapered white columns over rough stone piers with white
  // picket rails, a lattice skirt and red steps; stone foundation.
  [161684716, [1320, 1316, 1317, 1314], {
    style: { ...cwSiding('#9b8e7f', '#6c625a'), form: 'two-storey', storeys: 2 },
    fit: { ...cwBase('stone', '#8b7f6e', .6), outlineWalls: false, parts: [
      { c: [30.22, 2092.18], angle: -.049, w: 10.6, d: 12.77, eave: 6.0, ridge: 8.8, datum: 233.79, type: 'hip', ridgeDir: -.049 },
    ] },
    add: [cwSash(.28, .85, '#6a2a2a', 3.4, 1.4), cwSash(.72, .85, '#6a2a2a', 3.4, 1.4),
      cwSash(.3, 1.0, null, .85, 1.55), cwDoor(.64, '#eeeee8', .5), cwSash(.84, .8, null, .9, 1.5),
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.4, wallHeight: 1.0 },
      cwPorch(.0, 1, 2.5, 'shed', 4, { postWidth: .34, postColour: cwWhite, colour: cwWhite, roofColour: '#6c625a', roofRise: .5,
        postBase: { colour: '#8b7f6e', material: 'stone', width: .62, height: .95, toGrade: true },
        railing: true, railPattern: 'open', stepAt: .28, skirt: 'lattice', deckColour: '#9c9a93', stepMaterial: 'brick' }),
      cwSash(.1, .85, null, .85, 1.55, 'right'), cwSash(.22, .85, null, 3.4, 1.4, 'right'),
      { ...cwDoor(.3, '#eeeee8', 1.4, 'right'), w: .85 }, cwSash(.42, .8, null, 3.4, 1.4, 'right'), cwDrain(.995)],
  }],
  // Cream vinyl hip-roof bungalow under dark grey-brown shingles with the
  // porch inset under the main roof: square white posts (313 on one), dark
  // stained rails, white lattice skirt and broad wood steps to the white
  // storm door, rough stone wainscot and stone piers.
  [284021386, [1318, 1319], {
    style: { ...cwSiding('#ece6d6', '#5e5956'), porch: 'full' },
    outline: [[78.29, 2090.34], [80.58, 2090.32], [80.51, 2083.69], [65.56, 2083.86], [65.67, 2094.15], [78.32, 2094]],
    fit: { ...cwBase('stone', '#8d8273', .95), roofOutline: [[78.29, 2090.34], [80.58, 2090.32], [80.51, 2083.69], [63.06, 2083.86], [63.17, 2094.15], [78.32, 2094]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.5, u0: 0, u1: 1, columns: 5, surveyedSupports: true,
        postWidth: .15, postColour: cwWhite, colour: '#6c5d4c', railing: true, railPattern: 'open', stepAt: .36, stepRails: true,
        stepRailColour: '#8a7458', skirt: 'lattice', skirtColour: cwWhite, deckColour: '#8f8a80' },
      cwSash(.165, .6, null, 1.1, 1.0), cwDoor(.35, '#f1f0ea', .4), cwSash(.6, .9, null, .95, 1.3),
      cwCladding(.02, .98, 'stone', '#8b8070', .8)],
  }],
]);

// Cherry Street, the 200 block, from the 1292 position.
cwSurvey('Cherry Street', [50.98, 2185.6], [
  // Weathered white one-and-a-half storey house with brown shingles: a
  // front gable with an upper sash and a louvre, a hipped front wing with a
  // tall sash, and a porch on round white columns before the door (214)
  // and a single sash.
  [81800330, [1292, 1293], {
    style: { ...cwSiding('#e9e9e3', '#7c6a5c'), form: 'one-and-half' },
    fit: { ...cwBase('concrete', '#9e9a90', .4), outlineWalls: false, parts: [
      { c: [30.44, 2193.82], angle: -.031, w: 10.61, d: 12.33, eave: 3.12, ridge: 6.16, datum: 233.95, type: 'gable', ridgeDir: 1.54 },
      { c: [36.81, 2190.7], angle: -.031, w: 4.77, d: 4.46, eave: 3.0, ridge: 4.3, datum: 233.95, type: 'hip', ridgeDir: -.031 },
    ] },
    add: [cwSash(.3, .75, null, .95, 1.35), cwDoor(.48, '#e6e6e0', 1.3),
      cwPorch(.0, .54, 2.4, 'shed', 3, { postWidth: .2, postColour: cwWhite, colour: cwWhite, roofColour: '#7c6a5c', roofRise: .4,
        deckColour: '#9e9a90' }),
      cwSash(.8, 1.1, null, .8, 1.5), { ...cwSash(.5, .75, null, 3.2, 1.05), gable: true }, cwVent(.38, 3.7),
      cwSash(.35, .8, null, .9, 1.3, 'right'), cwSash(.7, .8, null, .9, 1.3, 'right')],
  }],
]);

// Cherry Street, the 100 block, from the 1295 position.
cwSurvey('Cherry Street', [49.35, 2275.27], [
  // Pale sage vinyl cottage under a white metal roof with a wide front entry
  // gable roofed in rust-brown metal and a small gabled hood over the
  // stained wood door; black-shuttered paired sash at the left and a
  // shuttered sash at the right.
  [792908086, [1295, 1296], {
    style: cwMetal('#b9c2a3', '#e3e1da'),
    fit: { ...cwBase('concrete', '#9c998f', .25), outlineWalls: false, parts: [
      { c: [28.93, 2282.39], angle: -.031, w: 11.45, d: 8.36, eave: 2.7, ridge: 5.3, datum: 235.83, type: 'gable', ridgeDir: -.031 },
      { c: [32.63, 2282.04], angle: -.031, w: 3.89, d: 2.79, eave: 2.6, ridge: 4.4, datum: 235.83, type: 'gable', ridgeDir: 1.539,
        roofColour: '#8b5134' },
    ] },
    add: [cwSash(.198, .6, null, .9, 1.3), cwSash(.28, .6, null, .9, 1.3),
      { kind: 'window', face: 'front', u: .145, w: .26, y: .9, h: 1.3, style: 'picture', frame: '#222222' },
      { kind: 'window', face: 'front', u: .333, w: .26, y: .9, h: 1.3, style: 'picture', frame: '#222222' },
      cwDoor(.496, '#6a4630', 1.5), cwPorch(.4, .6, .7, 'gable', 0, { roofOnly: true, roofRise: .55, roofColour: '#7d7468' }),
      cwSash(.81, .8, '#1f1f20', .9, 1.3), cwSash(.4, .7, null, .95, 1.2, 'right')],
  }],
]);

// Cherry Street at the storage yard, from the 1249 position.
cwSurvey('Cherry Street', [52.12, 2380.19], [
  // White vinyl cottage under dark grey shingles with a capped brick chimney
  // and a satellite dish; a gabled entry vestibule holds the white door with
  // a lantern over it; a sash and window AC unit to the left and a pair of
  // sash in a broad white surround to the right.
  [935871582, [1249, 1247, 1252], {
    style: cwSiding('#efefea', '#55575a'),
    fit: { ...cwBase('concrete', '#a6a49c', .2), outlineWalls: false, parts: [
      { c: [71.34, 2373.68], angle: -3.145, w: 10.75, d: 11.16, eave: 2.75, ridge: 5.3, datum: 233.58, type: 'gable', ridgeDir: -3.145 },
      { c: [65.13, 2371.28], angle: -3.145, w: 2.26, d: 1.24, eave: 2.65, ridge: 3.95, datum: 233.58, type: 'gable', ridgeDir: -1.574 },
    ] },
    add: [cwSash(.08, .6, null, .95, 1.2), { ...cwDoor(.317, '#f2f2ee', .5), w: .8 }, cwLamp(.255),
      cwSash(.497, .56, null, .8, 1.35), cwSash(.552, .56, null, .8, 1.35),
      cwStack([70.71, 2371.18], 233.58, 6.0, .55, '#8e5546')],
    planting: [cwBush(.52, 1.6, 1.0, '#557a35', .8), cwBush(.24, 1.2, .5, '#5f7f3a', .5)],
  }],
]);

// East Street, east end by the commercial yard, from the 2057-2062 positions.
cwSurvey('East Street', [85.37, 2962.9], [
  // Weathered white clapboard: a two-storey hip-roofed block with a capped
  // brick chimney, a hipped bay window, paired and single upper sash and a
  // side stoop under a small gabled hood; a one-storey west wing with a
  // porch on turned posts with sawn brackets before the door and two sash.
  // Rough stone foundation.
  [601518979, [2062, 2061, 2053], {
    style: { ...cwSiding('#e9e9e4', '#a9a8a2'), form: 'two-storey', storeys: 2 },
    fit: { ...cwBase('stone', '#9b9384', .45), outlineWalls: false, parts: [
      { c: [78.97, 2939.25], angle: -4.684, w: 8.47, d: 8.93, eave: 5.4, ridge: 8.0, datum: 232.38, type: 'hip', ridgeDir: -4.684 },
      { c: [69.65, 2938.99], angle: -4.684, w: 10.55, d: 8.93, eave: 3.0, ridge: 4.7, datum: 232.38, type: 'gable', ridgeDir: -4.684 },
    ] },
    add: [cwPorch(.0, .27, 1.9, 'shed', 3, { postWidth: .14, postColour: '#dedcd4', colour: '#dedcd4', roofColour: '#a9a8a2',
        roofRise: .35, braces: true, deckColour: '#9b978e' }),
      { ...cwDoor(.232, '#e4e2da', 1.3), w: .8 }, cwSash(.375, .82, null, .7, 1.55), cwSash(.513, .8, null, .7, 1.55),
      { kind: 'window', face: 'front', u: .668, w: 2.3, y: .55, h: 1.7, style: 'bay' },
      cwSash(.655, .55, null, 3.4, 1.35), cwSash(.69, .55, null, 3.4, 1.35), cwSash(.937, .66, null, 3.4, 1.35),
      cwSash(.959, .66, null, .7, 1.4), cwDrain(.555),
      cwStack([78.84, 2939.32], 232.38, 8.9, .6, '#8f4a3a')],
  }],
]);

// East Street, the hip-roofed ranch west of the yard, from the 2059 position.
cwSurvey('East Street', [65.29, 2958.6], [
  // Pale grey vinyl hip-roofed ranch, brown-grey shingles, white trim. On
  // the east side three sash and a glazed white side door over a broad
  // concrete stoop by the drive; on the street front a wide double window,
  // the white storm door with a lantern and a sash, small shrubs.
  [1066753321, [2059, 2060, 2055, 2052], {
    style: cwSiding('#cbcacb', '#7d716a'),
    fit: cwBase('concrete', '#a3a199', .25),
    add: [cwPicture(.182, 1.8, .75, 1.35), cwDoor(.483, '#f1f1ee', .45), cwLamp(.613), cwSash(.845, .8, null, .9, 1.25),
      cwPorch(.42, .8, 1.3, 'none', 0, { stepAt: .22, deckColour: '#b1aea5' }),
      cwSash(.236, .7, null, .95, 1.2, 'left'), cwSash(.476, .75, null, .95, 1.2, 'left'),
      { ...cwDoor(.557, '#f1f1ee', .45, 'left'), w: .85 }, cwSash(.698, .9, null, .95, 1.2, 'left'),
      cwPorch(.45, .62, 1.3, 'none', 0, { face: 'left', deckColour: '#b1aea5' }), cwDrain(.983, 'left')],
    planting: [...cwRow([.2, .35], .8, .7, cwGreen, .6), cwBush(.95, .9, .8, '#4b6a30', .6)],
  }],
]);

// Frederick Street at Williams, from the 1716 position.
cwSurvey('Frederick Street', [-8.75, 3156.59], [
  // Royal blue lap-sided bungalow, white trim, grey-brown shingles: a front
  // gable over a full-width gabled porch on square white posts set on
  // concrete-block piers, white balustrade and steps at the left; two sash
  // and the door behind; red shutters with white diamond cut-outs on the
  // east wall.
  [568267427, [1716, 1714, 1720], {
    style: cwSiding('#3c57a5', '#8a7c6e'),
    fit: { ...cwBase('concrete', '#b6b1a5', .55), outlineWalls: false, parts: [
      { c: [-19.49, 3137.54], angle: 1.504, w: 7.43, d: 11.89, eave: 3.0, ridge: 5.5, datum: 227.57, type: 'gable', ridgeDir: 3.074 },
    ] },
    add: [cwPorch(.0, 1, 2.4, 'gable', 4, { postWidth: .2, postColour: cwWhite, colour: cwWhite, roofColour: '#8a7c6e', roofRise: 1.5,
        gableColour: '#3c57a5', gableMaterial: 'siding', gableFill: true, railing: true, railPattern: 'open', stepAt: .27, stepRails: true,
        postBase: { colour: '#b9b3a6', material: 'block', width: .5, height: .95, toGrade: true }, deckColour: '#a9a59b' }),
      cwSash(.145, .9, null, .8, 1.45), { ...cwDoor(.425, '#3a3d44', .5), w: .85 }, cwSash(.65, .9, null, .8, 1.45),
      cwSash(.16, .9, '#9c2f2f', .85, 1.35, 'right'), cwSash(.435, .9, '#9c2f2f', .85, 1.35, 'right'), cwDrain(.995)],
  }],
]);

// Williams Street south of Frederick, from the 1743 position.
cwSurvey('Williams Street', [-1.75, 3297.89], [
  // White metal-sided home end-on to the street under a low green metal roof
  // with a dark gable; black-shuttered jalousie pair and a narrow sash on the
  // gable end, a shuttered sash on the north side, a dark tarp lean-to on the
  // south and a big shrub at the corner.
  [521815865, [1743, 1750], {
    style: { ...cwMetal('#e9ebe5', '#5f7c69', '#e9ebe5'), wall: 'metal', storeys: 1,
      wall2: { material: 'plain', colour: '#2f2a25', where: 'gables' } },
    fit: { ...cwBase('metal', '#7f827c', .35), outlineWalls: false, parts: [
      { c: [22.87, 3307.18], angle: -3.229, w: 5.41, d: 11.85, eave: 2.85, ridge: 3.65, datum: 225.11, type: 'gable', ridgeDir: -1.658, continuous: true },
    ] },
    add: [cwSash(.265, 1.5, '#1d2420', 1.0, 1.05), cwSash(.673, .64, '#1d2420', 1.0, 1.05),
      cwSash(.885, .75, '#1d2420', 1.0, 1.05, 'left'),
      { kind: 'awning', roofColour: '#3d4247', trim: '#3d4247',
        poly: [[17.19, 3310.51], [17.4, 3312.88], [22.73, 3312.42], [22.52, 3310.05]],
        plane: { origin: [17.19, 3310.51], elevation: 227.6, gradient: [0, 0] } }],
    planting: [cwBush(.02, 2.2, 1.5, '#4d6a35', 1.0),
      { kind: 'privacy-screen', face: 'right', u: .02, out: 0, w: 2.4, h: 2.3, colour: '#41464b' }],
  }],
]);

// Williams Street, the long ranch south of the green-roofed home, from the
// 1750 position (gable end) with the front read from 1743.
cwSurvey('Williams Street', [-1.42, 3357.45], [
  // White-sided ranch under grey-brown shingles: low gable roofs along the
  // street, a front-gabled garage wing at the south with a dark open bay and
  // a coach lamp, a flat aluminium door canopy on slim posts over a concrete
  // stoop, black shutters on the sash and picture window, a white storm
  // door, one shuttered sash in the south gable and a globe lamp post.
  [736743634, [1750, 1743], {
    style: cwSiding('#eeeeea', '#78726c'),
    fit: { ...cwBase('concrete', '#a6a29a', .25), parts: [
      { c: [22.26, 3331.77], angle: -2.671, w: 12.16, d: 9.17, eave: 2.45, ridge: 3.6, datum: 225.07, type: 'gable', ridgeDir: -2.671, continuous: true },
      { c: [27.16, 3322.47], angle: -2.671, w: 8.6, d: 5.37, eave: 2.45, ridge: 3.4, datum: 225.07, type: 'gable', ridgeDir: -2.671, continuous: true },
      { c: [17.05, 3337.25], angle: -2.671, w: 5.65, d: 6.91, eave: 2.45, ridge: 3.45, datum: 225.07, type: 'gable', ridgeDir: -2.671, continuous: true },
    ] },
    add: [cwSash(.265, .62, '#1e1f1f', .65, .95), cwDoor(.39, '#f0f0ea'),
      { ...cwPicture(.48, 1.25, .62, .95), shutters: '#1e1f1f' },
      cwPorch(.353, .573, 1.7, 'shed', 2, { postWidth: .07, postColour: '#e4e6e2', colour: '#e4e6e2',
        roofColour: '#c4cfcf', railing: false, deckColour: '#b5b1a8' }),
      { ...cwGarage(.83, 2.4, '#2a2724'), panel: 'flush' }, { ...cwLamp(.885), y: 1.45 },
      cwSash(.347, .6, '#1e1f1f', .9, .85, 'right')],
    planting: [{ kind: 'lamp-post', u: .93, out: 2.5 }, { ...cwBush(.2, .9, .55, '#4c6633', .6), face: 'right' },
      cwBush(.34, 1.8, 1.6, '#4d6a35', 1.2)],
  }],
]);

// Williams Street at Olive, the house behind the Olive Street corner, from the
// 1421 position (north side) with the south gable checked in 724.
cwSurvey('Williams Street', [-2.63, 3069.32], [
  // Pale grey-white vinyl story-and-a-half: a steep side-gabled block with an
  // attic window, air-conditioner and small louvre in the north gable, a low
  // front-gabled wing with a round vent toward the street, three sash along
  // the north wall, a lower rear wing, grey-green shingles, and a wooden stoop
  // with a rail at the door, a red-leaf shrub at the wing and a big shrub on
  // the north side.
  [447790908, [1421, 724], {
    style: cwSiding('#e3e6e2', '#8f918a'),
    fit: { ...cwBase('concrete', '#a9a69f', .3), parts: [
      { c: [-21.96, 3100.14], angle: .006, w: 9.49, d: 8.31, eave: 2.6, ridge: 5.2, datum: 228.01, type: 'gable', ridgeDir: .006, continuous: true },
      { c: [-17.53, 3097.38], angle: .006, w: 3.93, d: 3.68, eave: 2.55, ridge: 3.6, datum: 228.01, type: 'gable', ridgeDir: 1.577, continuous: true },
      { c: [-16.77, 3102.13], angle: .006, w: 5.57, d: 2.11, eave: 2.6, ridge: 2.6, datum: 228.01, type: 'flat' },
      { c: [-28.03, 3100.1], angle: .006, w: 9.49, d: 3.82, eave: 2.5, ridge: 3.8, datum: 228.01, type: 'gable', ridgeDir: 1.577, continuous: true },
    ] },
    add: [cwSash(.095, .55, null, .85, 1.15, 'right'), cwSash(.275, .62, null, .8, 1.2, 'right'),
      cwSash(.528, .66, null, .8, 1.2, 'right'), { ...cwSash(.43, .7, null, 3.2, .8, 'right'), gable: true },
      { kind: 'gable-vent', face: 'right', u: .568, y: 3.35, w: .25, h: .25, colour: cwWhite },
      cwSash(.44, .8, null, .85, 1.1, 'left'), cwSash(.695, .8, null, .85, 1.1, 'left'),
      { ...cwSash(.47, .7, null, 3.2, .8, 'left'), gable: true },
      { kind: 'window', style: 'round-louvre', face: 'front', u: .789, y: 2.6, w: .4, h: .4, gable: true },
      { kind: 'lantern', face: 'front', u: .7, y: 1.9 }, cwDoor(.48, '#eeeee8'),
      cwPorch(.42, .54, 1.1, 'none', 0, { railing: true, railPattern: 'open', stepSide: 'right', stepRails: true,
        deckColour: '#9b8b76', colour: '#9b8b76' })],
    planting: [cwBush(.47, 1.4, 1.6, '#7a3a3e', 1.4), cwBush(.7, 1.3, 1.5, '#7c2f2c', .9),
      { ...cwBush(.06, 1.6, 1.3, '#4c6633', .8), face: 'right' },
      { ...cwBush(.33, 2.4, 1.6, '#55703a', 1.2), face: 'right' }],
  }],
]);

// Williams Street at Olive, the brick ranch east of the corner, from the 274
// position (west gable) with colours and shutters checked in 1416.
cwSurvey('Williams Street', [-3.4, 3048.76], [
  // Red-brown brick ranch under brown shingles: a side gable to Williams
  // Street faced in pale khaki siding with a louvre at the peak, two sash
  // with white louvred shutters in the brick below, a brick chimney on the
  // ridge, a low hipped north wing, a downspout at the south-west corner and,
  // on the south front, two shuttered sash and a white door behind a white
  // railed stoop.
  [249196300, [274, 1416], {
    style: { ...cwBrick('#86443a', '#84705f'), wall2: { material: 'siding', colour: '#cfc9b3', where: 'gables' } },
    fit: { ...cwBase('concrete', '#a7a39b', .15), parts: [
      { c: [29.82, 3038.19], angle: 1.555, w: 11.34, d: 8.47, eave: 2.4, ridge: 3.8, datum: 230.57, type: 'gable', ridgeDir: 1.555, continuous: true },
      { c: [35.81, 3031.05], angle: 1.555, w: 12.99, d: 5.63, eave: 2.45, ridge: 3.3, datum: 230.57, type: 'hip', ridgeDir: 1.555, continuous: true },
      { c: [26.71, 3033.37], angle: 1.555, w: 5.27, d: 1.28, eave: 2.45, ridge: 2.45, datum: 230.57, type: 'flat' },
      { c: [38.9, 3035.02], angle: 1.555, w: 6.93, d: 2.41, eave: 2.4, ridge: 3.3, datum: 230.57, type: 'gable', ridgeDir: 1.555, continuous: true },
    ] },
    add: [cwSash(.522, .8, '#f2f2ee', .9, .95, 'left'), cwSash(.808, .8, '#f2f2ee', .9, .95, 'left'),
      cwVent(.66, 2.85, 'left'), cwDrain(.93, 'left'),
      cwStack([31.4, 3037.7], 230.57, 4.7, .7, '#8f4637'),
      cwSash(.095, .8, '#f2f2ee', .9, .95), cwSash(.3, 1.0, '#f2f2ee', .9, .95), cwDoor(.44, '#f2f2ee'),
      cwPorch(.41, .56, 1.4, 'none', 0, { railing: true, railPattern: 'open', colour: cwWhite, deckColour: '#b9b4aa', stepAt: .5 })],
  }],
]);

// East Street, the gabled outbuilding between the hip ranch and the Williams
// Street corner, from the 2056 position (2052 and 2055 agree, July 2023).
cwSurvey('East Street', [30.78, 2956.34], [
  // Recorded as a house but photographed as a detached garage: white lap
  // siding, a low front gable in dark shingles, one white raised-panel door
  // with a lamp over it (set just under the eave, where the renderer keeps
  // lanterns on the wall; the photo has it a little higher), blank walls and
  // a concrete apron to the street.
  [194682955, [2056, 2055, 2052], {
    style: cwSiding('#efefea', '#4f4744'),
    fit: { ...cwBase('concrete', '#b5b2a9', .12), outlineWalls: false, blankFaces: ['left', 'right', 'back'], parts: [
      { c: [31.77, 2981.18], angle: -1.578, w: 5.57, d: 14.09, eave: 2.55, ridge: 3.65, datum: 231.46, type: 'gable', ridgeDir: -.007, continuous: true },
    ] },
    add: [{ ...cwGarage(.505, 2.8, '#f1f1ec'), h: 1.95 }, { ...cwLamp(.505), y: 2.05 }],
    driveway: cwPave([[31.8, 2973.7], [31.8, 2966.5], [31.6, 2961.5]], 3.6),
  }],
]);

// Frederick Street, the two single-wides end-on to the street west of
// Williams, from the 724 position (1709 and 1712 for the sides).
cwSurvey('Frederick Street', [-50.23, 3156.84], [
  // White twelve-wide end-on to the street under a white low-crowned metal
  // roof: a small window holding an air-conditioner in the street end, and
  // along the east side four small sash and a white door, over a pale skirt.
  [325364086, [724, 1709, 1712], {
    style: { ...cwMetal('#eceeea', '#d9dbd7'), wall: 'metal', form: 'mobile', storeys: 1 },
    fit: { ...cwBase('metal', '#cfd2cd', .45), outlineWalls: false, parts: [
      { c: [-69.07, 3133.38], angle: 1.554, w: 3.78, d: 13.97, eave: 2.5, ridge: 2.7, datum: 229.24, type: 'gable', ridgeDir: 3.125, continuous: true },
    ] },
    add: [cwFramed(.457, .6, 1.0, .6), cwFramed(.065, .6, .55, 1.0, 'right'), cwFramed(.165, .45, .65, .8, 'right'),
      { ...cwDoor(.265, '#e9ebe6', .5, 'right'), w: .8, h: 1.85 },
      cwFramed(.405, .8, .55, 1.0, 'right'), cwFramed(.563, .8, .55, 1.0, 'right')],
  }],
  // White fourteen-wide end-on to the street: a wide three-by-two window
  // with an air-conditioner in its lower sash in the street end, one sash
  // near the front of the west side, and a long lean-to porch on that side
  // framed in unpainted timber with plywood half walls under a white metal
  // shed roof.
  [31310599, [724, 1709, 1712], {
    style: { ...cwMetal('#f0f0ec', '#dcdedb'), wall: 'metal', form: 'mobile', storeys: 1 },
    fit: { ...cwBase('metal', '#e2e3df', .45), outlineWalls: false, parts: [
      { c: [-54.15, 3131.38], angle: -4.671, w: 4.09, d: 18.99, eave: 2.55, ridge: 2.75, datum: 228.55, type: 'gable', ridgeDir: -3.101, continuous: true },
    ] },
    add: [{ ...cwFramed(.445, 1.55, .55, 1.0), panes: [3, 2] }, cwFramed(.955, .8, .55, 1.0, 'left'),
      cwPorch(.39, .84, 2.0, 'shed', 4, { face: 'left', postWidth: .1, postColour: '#8e7457', colour: '#9a7f60',
        roofColour: '#dcdedb', railing: true, railPattern: 'horizontal', deckColour: '#8e7457' })],
  }],
]);

// Cherry Street, the lavender two-storey on the west side, from the 1114
// position (Cherry Street front) with the north side read from 1111.
cwSurvey('Cherry Street', [48.14, 1520.42], [
  // Periwinkle lap-sided two-storey under dark grey shingles: a hipped front
  // block toward Cherry Street, a north cross gable with an arched attic
  // window over paired sash, a lower hipped rear block, a tall arched sash on
  // the north wall, and a full-width porch on square red-brick piers over a
  // pierced brick knee wall with a low shingled roof; two glazed entry doors
  // and an upper pair on the street front, on a grey block foundation.
  [542865930, [1114, 1111], {
    style: { ...cwSiding('#a7aedb', '#5b5b5d'), storeys: 2, roofColour: '#958e85', wallColour: '#a9b2de' },
    fit: { ...cwBase('block', '#9d978c', .7), outlineWalls: false, wallEaves: 'split', parts: sections(1.5662, 238.68, [24.97, 1529.01, 12.66, 7.9, 6.6, 10, 'hip'], [23.36, 1531.91, 3.2, 5.7, 6.6, 8.8, 'gable', 'd'], [28.1, 1530.79, 6.5, 4.3, 6.6, 8.7], [17.83, 1529.39, 7.78, 8.6, 3, 4.1, 'gable', 'd']) },
    add: [{ ...cwDoor(.232, '#f2f2ee', .5, 'right'), w: .85, h: 2.2 }, { ...cwDoor(.681, '#f2f2ee', .5, 'right'), w: .9, h: 2.2 },
      
      cwPorch(.2, 1, 2.4, 'shed', 3, { face: 'right', postWidth: .55, postColour: '#8a4535', colour: '#8a4535',
        railing: true, railPattern: 'lattice', roofColour: '#5b5b5d', roofRise: .7, eave: 3.0, datum: 238.43,
        deckColour: '#8f8a80', skirt: 'lattice', skirtColour: '#8a4535' }),
      { ...cwSash(.226, .78, null, 3.3, 1.4, 'back'), style: 'round-arch' },
      cwSash(.406, 1.6, null, 3.3, 1.4, 'back'), cwSash(.406, 1.6, null, .5, 1.6, 'back'),
      { ...cwSash(.418, .55, null, 5.5, .85, 'back'), style: 'round-arch', gable: true },
      cwSash(.585, .6, null, 3.3, 1.2, 'back'), cwSash(.57, .5, null, .6, 1.2, 'back'),
      cwSash(.12, .7, null, 1.3, .95), cwSash(.335, 1.6, null, .8, 1.7), { ...cwSash(.54, 1.8, null, .7, 1.95), style: 'bay' },
      { ...cwSash(.54, 1.8, null, 4.0, 1.6), style: 'bay' }, cwSash(.665, .6, null, 1.0, 1.5), cwSash(.82, .95, null, .8, 1.9), cwSash(.82, .95, null, 4.1, 1.75),
      cwSash(.27, 1.45, null, 4.1, 1.7, 'right'), cwSash(.7, .9, null, 4.1, 1.7, 'right')],
    outline: [[13.92, 1525.11], [31.3, 1525.03], [31.32, 1532.93], [24.96, 1532.96], [24.97, 1534.76], [21.77, 1534.77], [21.76, 1533.67], [13.96, 1533.71]],
  }],
]);

// Cherry Street, the mint cottage on the corner, from the 1100 position
// (south-east), with the east and north walls read from 1097 (north-east).
// The two views place the east-wall features about 4 m apart along the
// wall; each was normalised to its own visible corner and the two averaged.
cwSurvey('Cherry Street', [49.17, 1349.27], [
  // Pale mint lap-sided cottage under brown shingles, on a blue-grey block
  // base: a north-south main gable with a lower front gable toward the side
  // street (a pair and a single sash), a cross gable toward Cherry Street with a round louvre
  // vent over a paired sash, a single sash further north, an inset corner
  // porch on square white posts with a white storm door, a small north gable
  // on the west wing, and rose and hosta beds along both street walls.
  [266849956, [1100, 1097], {
    style: { ...cwSiding('#c6d3c8', '#8c6d50'), storeys: 1 },
    fit: { ...cwBase('block', '#6e7780', .5), outlineWalls: false, parts: [
      { c: [32.36, 1340.28], angle: 1.515, w: 5.3, d: 3.91, eave: 2.9, ridge: 4.6, datum: 239.89, type: 'gable', ridgeDir: 3.086, continuous: true },
      { c: [33.04, 1333.66], angle: 1.515, w: 7.4, d: 9.22, eave: 2.9, ridge: 4.85, datum: 239.89, type: 'gable', ridgeDir: 3.086, continuous: true },
      { c: [34.99, 1335.12], angle: 1.515, w: 3.68, d: 5.04, eave: 2.9, ridge: 4.75, datum: 239.89, type: 'gable', ridgeDir: 1.515, continuous: true },
      { c: [27.72, 1332.96], angle: 1.515, w: 3.15, d: 7.23, eave: 2.6, ridge: 4.0, datum: 239.89, type: 'gable', ridgeDir: 3.086, continuous: true },
    ] },
    add: [cwSash(.43, .45, null, .6, 1.25), cwSash(.472, .45, null, .6, 1.25), cwSash(.654, .7, null, .6, 1.25),
      cwPorch(.01, .29, 2.1, 'shed', 3, { face: 'right', postWidth: .14, colour: cwWhite, roofColour: '#8c6d50',
        railing: false, deckColour: '#a9a8a0', eave: 2.75, datum: 239.89, roofRise: 1.0 }),
      { ...cwDoor(.22, '#f2f2ee', .45, 'right'), w: .9, h: 2.05 },
      cwSash(.548, .62, null, .65, 1.3, 'right'), cwSash(.594, .62, null, .65, 1.3, 'right'),
      { kind: 'window', style: 'round-louvre', face: 'right', u: .53, y: 3.5, w: .45, h: .45, gable: true },
      cwSash(.905, .65, null, .75, 1.2, 'right'), cwDrain(.995, 'right'),
      cwSash(.4, .65, null, .7, 1.3, 'back'), cwSash(.94, .5, null, 1.5, .7, 'back')],
    planting: [{ ...cwBed(.62, 5.5, .9, 8, '#cf3f5c'), face: 'right' }, { ...cwBed(.5, 4.5, .9, 6, '#cf3f5c'), face: 'front' },
      { ...cwBush(.32, .9, .5, '#7f9a4a', .6), face: 'right' }],
  }],
]);

// Cherry Street, the white cottage north of the mint corner house, from the
// 1098 position (July 2023, the newest and only usable view: 1096 carries the
// same date but was taken from this spot facing south, so it shows the mint
// house and its garage instead).
cwSurvey('Cherry Street', [46.04, 1319.55], [
  // White lap-sided cottage under weathered grey-brown shingles: a narrow
  // east gable to Cherry Street with a small vent over a black-shuttered sash,
  // the main ridge set toward the north so its long south slope runs down
  // over a deep porch inset in the south-east corner (one white corner post,
  // door on the back wall), and a south side gable with a louvre vent and a
  // sash holding a window air-conditioner on its east side.
  [473307990, [1098], {
    style: { ...cwSiding('#ecece8', '#5e564f'), storeys: 1 },
    fit: { ...cwBase('concrete', '#a5a29b', .4), outlineWalls: false, parts: [
      { c: [31.81, 1294.83], angle: -.012, w: 4.11, d: 4.09, eave: 2.9, ridge: 5.0, datum: 237.92, type: 'gable', ridgeDir: 1.559, continuous: true },
      { c: [24.98, 1295.92], angle: -.012, w: 6.13, d: 9.6, eave: 2.9, ridge: 5.0, datum: 237.92, type: 'gable', ridgeDir: 1.559,
        ridgeAt: [25, 1294.87], continuous: true },
      { c: [28.12, 1300.67], angle: -.012, w: 3.43, d: 3.44, eave: 2.6, ridge: 4.5, datum: 237.92, type: 'gable', ridgeDir: -.012, continuous: true },
    ] },
    add: [cwSash(.72, .75, '#1c1c1c', .9, 1.2), cwVent(.785, 3.6), cwSash(.14, .7, null, .8, 1.1),
      cwVent(.575, 3.1, 'left'),
      cwPorch(.705, .995, 3.0, 'shed', 2, { face: 'left', postWidth: .12, colour: cwWhite, roofColour: '#5e564f',
        railing: false, deckColour: '#9a8b76', eave: 2.4, datum: 237.92, roofRise: .5 }),
      { ...cwDoor(.82, '#3a3a38', .4, 'left'), w: .8, h: 2.0 }],
    planting: [{ ...cwBush(.88, .9, .6, '#5f7f3a', .6), face: 'left' }],
  }],
]);

// Not fitted, with reasons (see the pass report):
// Garages and outbuildings: 748545867, 58837924, 749788184, 279772007, 392055558,
// 299054384, 823000877, 823002186, 823003980, 823003518, 34335090, 128063801,
// 277459375, 410869824, 930215928. Commercial or civic: 10121912, 478049675,
// 264941344, 677286834, 299869075, 474015004, 1025194482. Owned by other passes:
// 88011048 (cherry-first-christian.js), 171422117 and 515764910 (cherry-corridor.js).
// Gone from the photos (lawn or slab only): 395112647, 695487713, 987417300, 207748271.
// Hidden behind trees: 672181935, 82281490. Not seen in any usable view: 643818372
// (1097 and 1098 show dense trees, a fence and sheds over its footprint) and
// 548053076 (behind 473307990 in 1098); 1096, listed for both, was taken from
// the 1097/1098 spot facing south, not from its indexed position.
// Footprint disagrees with the photos: 260294624 (south gable in 2057 against a
// scanned east-west ridge), 534688565 (outline takes in a set-back wing behind
// the fence), 851705355 (protruding block narrower than the home end in 1609),
// 723161206 (L outline does not match the garage wing in 1409, cars in front).
// Too little seen: 74911754 (frame edge of 1295), 35145713 (tree and privacy
// fence in 1248), 621464016 (front cut by the frame edge, 2023 views only),
// 606308432 (rear over a fence), 263695230 (under construction in housewrap),
// 438779736 (behind a large tree), 729126613, 932522546, 181786665 and
// 115009470 (mostly trees). 194682955 is fitted although it is a detached
// gabled garage: the map records it as a house.

export const cherryWilliamsIds = [...cwHomes.keys()];

export const cherryWilliamsPass = {
  name: 'Cherry and Williams Streets (southwest)',
  fit(b) {
    const spec = cwHomes.get(b?.id);
    if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
    const revised = cwApplyStreetFit(b, spec);
    return revised === b ? b : revised;
  },
};
