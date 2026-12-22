// Broadway Street from Calhoun north to JFK Avenue. Chillicothe Street
// References 2547-2567; the first listed view is the principal one.
// Retain the measured footprints. The carport house uses a revised ridge from the scan.
// Not fitted: 646869463 and 347591014 (behind dense trees in 2545/2544),
// 614297, 404797611, 580910100, 249774141 and 1018454096 (no unobstructed
// frontal view with a confident identification), 423268321 (too distant).
import { frontage as bwyFrontage, applyStreetFit as bwyApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: bwyWhite, coal: bwyCoal, sash: bwySash, door: bwyDoor, lamp: bwyLamp,
  drain: bwyDrain, porch: bwyPorch, cladding: bwyCladding, bed: bwyBed, bush: bwyBush,
  siding: bwySiding, garage: bwyGarage } = bwyFrontage;

const bwyPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const bwyFootpath = path => bwyPave(path, path.map(() => 1.05));
const bwyDrive = (path, w = 3.2) => bwyPave(path, path.map(() => w));
const bwyLights = (face, us, w = .9, y = .92, h = 1.2, shutters = null) =>
  us.map(u => bwySash(u, w, shutters, y, h, face));
const bwyGableLight = (u, w, y, h, face = 'front') => ({ ...bwySash(u, w, null, y, h, face), gable: true });
const bwyVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .44, h: .48 });
const bwyMetal = (wall, roof) => ({ ...bwySiding(wall, roof), roofMaterial: 'metal', metalPanelWidth: .4 });
const bwyBase = (height, material = 'concrete', colour = '#99968d') => ({ foundation: { height, material, colour } });
const bwyRust = '#7a3a34';

const bwyHomes = new Map();
function bwySurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) bwyHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// West side, frame 2547 (east fronts; u runs south to north).
bwySurvey('Broadway Street', [925.21, 1454.55], [
  // Tan split-level. Brick lower storey, one-storey wing to the south with a
  // wide sash, white storm door at the split, two black-shuttered upper
  // windows over two small brick-wall basement lights. Drive on the south.
  [402052786, [2547, 2553], {
    style: bwySiding('#cfc3a8', '#6a6560'),
    fit: { ...bwyBase(.18, 'concrete', '#a4a095'), parts: sections(-0.0208, 242.7, [904.13, 1453.04, 5.7, 8.7, 2.7, 4.05], [903.99, 1446.19, 8.8, 8.7, 4.15, 5.35, 'gable', 'd', { stepWalls: true }]), wallEaves: 'split' },
    add: [bwyCladding(0, 1, 'brick', '#6a4b40', 1.25),
      bwySash(.185, 1.8, null, 1.2, 1.05), bwyDoor(.33, bwyWhite, .55), bwyLamp(.29),
      bwySash(.6, .7, bwyCoal, 2.35, .95), bwySash(.8, .7, bwyCoal, 2.35, .95),
      bwySash(.6, .62, null, .3, .55), bwySash(.8, .62, null, .3, .55),
      bwyVent(.7, 3.9), bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.35, .7]), ...bwyLights('right', [.4]), ...bwyLights('back', [.25, .7])],
    planting: [bwyBush(.08, .9, .5, '#58743a', .6)],
    driveway: bwyDrive([[921.5, 1457.4], [914.2, 1457.4], [906.5, 1457.4]], 3.1),
    entryWalk: bwyFootpath([[912.6, 1456.4], [911.2, 1449.8], [908.9, 1449.8]]),
  }],
]);

// West side, frames 2559/2549/2561 (east fronts; u runs south to north).
bwySurvey('Broadway Street', [924.16, 1382.83], [
  // White front-gable cottage under a grey standing-seam roof; gabled porch
  // nearly the width of the front on white posts, satellite dish to the side.
  [434577675, [2549, 2559, 2554], {
    style: bwyMetal('#eeeee8', '#8f979a'),
    fit: bwyBase(.45, 'concrete', '#9a968c'),
    add: [bwyPorch(.06, .94, 2.2, 'gable', 3, { roofRise: .9, postWidth: .14, colour: bwyWhite,
        postColour: bwyWhite, deckColour: '#8d8981', gableMaterial: 'siding', gableColour: '#eeeee8', gableFill: true }),
      bwyDoor(.5, bwyWhite, .45), bwyLamp(.57), bwySash(.24, .86, null, 1.0, 1.25), bwySash(.76, .86, null, 1.0, 1.25),
      bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.2, .45, .75]), ...bwyLights('right', [.25, .55, .8]), ...bwyLights('back', [.5])],
    planting: [bwyBush(.95, 1.0, .9, '#4c6a33', .7)],
    entryWalk: bwyFootpath([[921.5, 1410.5], [918.2, 1410.5], [915.1, 1410.5]]),
  }],
  // Cream bungalow, dark brown shingles with deep red trim and a brick
  // chimney. Recessed porch with a brick knee wall across the south part;
  // north gable end with two tall sashes.
  [900620413, [2559, 2555, 2557], {
    style: bwySiding('#ebe3c2', '#5a4e46', bwyRust),
    fit: bwyBase(.6, 'brick', '#84483a'),
    add: [bwyPorch(.02, .64, 2.1, 'shed', 3, { roofRise: 1.04, postWidth: .2, colour: bwyRust, postColour: '#3e3433',
        deckColour: '#7e7469', postBase: { colour: '#84483a', material: 'brick', width: .4, height: .95, toGrade: true }, eave: 2.16, datum: 243.89 }),
      { ...bwyCladding(.02, .64, 'brick', '#84483a', .95), face: 'front' },
      bwyDoor(.36, '#efe7cc', .5), bwyLamp(.28), bwySash(.14, .8, null, 1.05, 1.25), bwySash(.52, .8, null, 1.05, 1.25),
      bwySash(.82, .9, null, 1.0, 1.3), bwyDrain(.64),
      { kind: 'chimney', pos: [908.2, 1393.0], datum: 243.77, height: 6.6, w: .6, d: .55,
        material: 'brick', colour: '#7e4434', capColour: '#9e9a92' },
      ...bwyLights('right', [.42, .72], .78, 1.0, 1.4), ...bwyLights('left', [.3, .65]), ...bwyLights('back', [.5])],
    planting: [bwyBush(.9, 1.0, .8, '#4a6632', .7)],
    entryWalk: bwyFootpath([[921.5, 1397.6], [918.4, 1397.6], [915.6, 1397.6]]),
  }],
  // Cream siding cottage under a green standing-seam roof. Open porch with
  // white balusters, square white posts on block piers and a lattice skirt;
  // black-shuttered front window.
  [217299855, [2559, 2561, 2554], {
    style: bwyMetal('#ece6c6', '#6f8a72'),
    fit: bwyBase(.55, 'concrete', '#c9c6bd'),
    add: [bwyPorch(.02, .74, 2.3, 'shed', 3, { roofRise: .35, postWidth: .2, railing: true, skirt: 'lattice',
        colour: bwyWhite, postColour: bwyWhite, deckColour: '#9a8f82', roofColour: '#6f8a72',
        postBase: { colour: '#e8e6df', material: 'concrete', width: .42, height: .9, toGrade: true } }),
      bwyDoor(.3, bwyWhite, .5), bwySash(.53, 1.05, bwyCoal, 1.0, 1.3), bwySash(.88, .6, null, 1.3, .8),
      bwyLamp(.38), bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.3, .7]), ...bwyLights('right', [.3, .65]), ...bwyLights('back', [.4])],
    planting: [bwyBush(.62, 1.2, .6, '#557035', .5)],
    entryWalk: bwyFootpath([[921.5, 1380.1], [918.4, 1380.1], [915.3, 1380.1]]),
  }],
]);

// South-west corner of Polk and Broadway, frame 2566 (east front).
bwySurvey('Broadway Street', [926.32, 1338.8], [
  // Dark green cottage, tan-brown shingles, white trim. Porch on the south
  // half behind a green block knee wall with white posts; tall front sash.
  [765307680, [2566, 2561], {
    style: bwySiding('#4e5d47', '#8a6b4e'),
    fit: bwyBase(.5, 'concrete', '#4e5d47'),
    add: [bwyPorch(.02, .55, 2.0, 'shed', 2, { roofRise: .3, postWidth: .15, colour: bwyWhite, postColour: bwyWhite,
        deckColour: '#5b6a52', postBase: { colour: '#4e5d47', material: 'concrete', width: .5, height: .85, toGrade: true } }),
      bwyDoor(.3, bwyWhite, .5), bwySash(.14, .8, null, 1.0, 1.25), bwySash(.79, .9, null, 1.0, 1.3),
      bwyLamp(.37), bwyDrain(.56), bwyDrain(.99), bwyGableLight(.5, .55, 3.0, .6, 'right'),
      ...bwyLights('right', [.3, .7]), ...bwyLights('left', [.35, .7]), ...bwyLights('back', [.5])],
    planting: [bwyBush(.62, 1.6, 1.4, '#3f5f2e', 1.0), bwyBed(.3, 2.2, .5, 4, '#e8e3d0', .4)],
    entryWalk: bwyFootpath([[921.5, 1358.2], [917.2, 1358.2], [912.6, 1358.2]]),
  }],
]);

// East side, frames 2550/2556/2558 (west fronts; u runs north to south).
bwySurvey('Broadway Street', [924.16, 1382.83], [
  // Grey-blue ranch with a brick wainscot, black shutters, white door and
  // a white single garage at the south end. Hip roof in grey shingles.
  [984347466, [2558, 2560, 2556], {
    style: bwySiding('#b6c0c3', '#5d6264'),
    fit: bwyBase(.12, 'concrete', '#a09d95'),
    add: [bwyCladding(0, 1, 'brick', '#8a5446', .7),
      bwySash(.08, .9, bwyCoal, .95, 1.2), bwySash(.18, .9, bwyCoal, .95, 1.2), bwyDoor(.29, bwyWhite, .5), bwyLamp(.33),
      bwySash(.41, .9, bwyCoal, .95, 1.2), bwySash(.53, .9, bwyCoal, .95, 1.2),
      bwyGarage(.77, 2.6, bwyWhite), bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.5]), ...bwyLights('right', [.4]), ...bwyLights('back', [.2, .5, .8])],
    planting: [bwyBush(.06, 1.3, .7, '#4f6c37', .7)],
    driveway: bwyDrive([[925.6, 1381.1], [933.4, 1381.1], [941.1, 1381.1]], 3.1),
    entryWalk: bwyFootpath([[937.6, 1379.4], [937.6, 1372.5], [941.0, 1372.5]]),
  }],
  // White vinyl ranch, brown-grey shingles. Open single garage bay near the
  // north end, white door and a small railed stoop toward the south.
  [585058679, [2556, 2552], {
    style: bwySiding('#efefea', '#6b655f'),
    fit: bwyBase(.18, 'concrete', '#a9a59b'),
    add: [bwySash(.06, .6, null, 1.1, 1.0), bwySash(.16, .6, null, 1.1, 1.0),
      bwyGarage(.31, 2.5, '#5a5a58'), bwySash(.5, .7, null, 1.0, 1.15), bwySash(.56, .7, null, 1.0, 1.15),
      bwyDoor(.66, bwyWhite, .5), bwyLamp(.7), bwySash(.78, .8, null, 1.0, 1.15), bwySash(.9, .8, null, 1.0, 1.15),
      bwyPorch(.62, .74, 1.4, 'none', 0, { railing: true, colour: bwyWhite, deckColour: '#b8b4ab' }),
      bwyVent(.5, 3.4, 'left'), bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.4]), ...bwyLights('right', [.5]), ...bwyLights('back', [.3, .7])],
    driveway: bwyDrive([[925.6, 1397.9], [933.4, 1397.9], [941.6, 1397.9]], 3.4),
    entryWalk: bwyFootpath([[937.8, 1399.6], [937.8, 1403.6], [940.2, 1403.6]]),
  }],
]);

bwySurvey('Broadway Street', [924.84, 1444.4], [
  // Weathered grey board cottage under a green standing-seam roof; red-brown
  // window trim, a paired sash, white door left of centre and a white
  // service door at the north end.
  [479770713, [2550, 2556, 2552], {
    style: bwyMetal('#b8bcbb', '#3f6a4d'),
    fit: bwyBase(.25, 'concrete', '#9c988f'),
    add: [bwyDoor(.07, bwyWhite, 1.2), bwySash(.18, .7, null, 1.0, 1.15), bwySash(.24, .7, null, 1.0, 1.15),
      bwyDoor(.35, bwyWhite, .45), bwyLamp(.39), bwySash(.52, .75, null, 1.0, 1.15), bwySash(.68, .75, null, 1.0, 1.15),
      bwySash(.88, .6, null, 1.2, .9), bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('right', [.35, .7]), ...bwyLights('left', [.5]), ...bwyLights('back', [.3, .7])],
    amend: f => f.kind === 'window' ? { trimColour: '#8a4a3a' } : null,
    entryWalk: bwyFootpath([[928.6, 1419.9], [935.2, 1419.9], [941.7, 1419.9]]),
  }],
]);

// North-east corner of Polk and Broadway, frame 2563 (south front on Polk).
bwySurvey('West Polk Street', [926.32, 1338.8], [
  // Pale grey bungalow, brown hip roof. Ribbon of three sashes centre-right,
  // a white railed timber deck with steps at the east end.
  [719388478, [2563, 2565], {
    style: bwySiding('#dfe3dc', '#7b6857'),
    fit: bwyBase(.5, 'concrete', '#a3a097'),
    add: [bwySash(.1, .82, null, 1.0, 1.25), bwySash(.34, .82, null, 1.0, 1.25),
      ...[.5, .55, .6].map(u => bwySash(u, .62, null, .95, 1.3)), bwySash(.72, .78, null, 1.0, 1.25),
      bwyDoor(.86, bwyWhite, .5), bwyLamp(.91),
      bwyPorch(.8, .97, 2.4, 'none', 0, { railing: true, stepRails: true, colour: '#c9c4b8', deckColour: '#a99c88' }),
      bwyDrain(.01), bwyDrain(.99),
      ...bwyLights('left', [.3, .7]), ...bwyLights('right', [.4]), ...bwyLights('back', [.3, .7])],
    planting: [bwyBush(.4, 1.6, 1.1, '#5b6f3e', 1.0), bwyBush(.27, .9, .7, '#4b6a33', .6)],
    entryWalk: bwyFootpath([[949.4, 1333.3], [949.4, 1330.0], [949.4, 1327.4]]),
  }],
]);

// East side north of Polk, frame 2567 (west front; u runs north to south).
bwySurvey('Broadway Street', [923.35, 1310.83], [
  // White 1.5-storey frame house, tan-brown shingles, front gable with an
  // upper sash and attic vent, maroon trimmed lower window; flat carport on
  // slim white posts across the south part with a maroon fascia.
  [850609996, [2567, 2563, 2570], {
    front: 4.69,
    style: { ...bwySiding('#eeeae2', '#aa8465', '#e2dcd1'), form: 'two-storey', storeys: 2 },
    fit: { ...bwyBase(.2, 'concrete', '#a4a197'),
      // 2567 shows the asymmetric west gable. Transverse laser profiles
      // crest north of the footprint centre, above the upstairs sash.
      parts: sections(3.1192, 244.57, [939.32, 1302.11, 6.2, 12.2, 4.8, 7.4, 'gable', 'd'], [941.36, 1305.91, 2.5, 3.5, 4.9, 6.6]),
    },
    add: [
      
      bwyDrain(.01), 
      ...bwyLights('left', [.3, .7]),
      ...bwyLights('back', [.5]),
      { ...bwySash(.38, 1.04, null, .74, 1.63), frame: '#663d34' }, bwyVent(.38, 6.0), { ...bwyDoor(.12, bwyWhite, .5), face: 'right' }, bwyDrain(.73), ...bwyLights('right', [.3, .45], .8, .8, 1.4), ...bwyLights('right', [.2, .4], .8, 3.5, 1.3), ...bwyLights('left', [.3, .7], .8, 3.5, 1.3),
      { ...bwySash(.38, .85, null, 3.35, 1.35), frame: '#663d34' }, bwyPorch(0, .52, 5.0, 'shed', 3, { face: 'right', eave: 2.4, datum: 244.57, roofRise: 1.0, floorOffset: -.3, postWidth: .12, colour: bwyRust, postColour: bwyWhite, roofColour: '#aa8465', concreteColour: '#b3afa6' })],
    planting: [bwyBush(.97, 1.4, 1.4, '#3e5e2c', 1.0)],
    driveway: bwyDrive([[932.4, 1307.2], [928.2, 1307.2], [923.8, 1307.2]], 4.15),
    outline: [[945.16, 1299.07], [945.33, 1306.87], [939.73, 1307.0], [939.69, 1305.0], [933.49, 1305.14], [933.36, 1299.34]],
  }],
]);

export const broadwayPhotoIds = [...bwyHomes.keys()];

export function broadwayPhotoFit(b) {
  const spec = bwyHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  const revised = bwyApplyStreetFit(b, spec);
  return revised !== b && spec.front != null ? { ...revised, front:spec.front } : revised;
}
