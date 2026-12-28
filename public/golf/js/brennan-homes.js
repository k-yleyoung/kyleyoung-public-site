// Street-visible features from Chillicothe Street References. The measured
// drives, footprints, entrance points and roof records stay on the source lot.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { brick, siding, sash, porch, drain, lamp, row, bush, bed, cream, white, coal } = frontage;
const brennan = (camera, ...views) => ({ street: 'Brennan Drive', camera, views });
const club = (camera, ...views) => ({ street: 'Country Club Drive', camera, views });
const fence = (a, b, colour, finish) => ({ kind: 'board-fence', path: [a, b], height: 1.77, colour, finish });
const borders = (us, w, h, colour, face) => row(us, w, h, colour).map(p => ({ ...p, face }));
const photos = new Map([
  // The oak shades two pairs of narrow full-length sashes. The front hedge
  // runs parallel to the drive, from the porch down towards the pavement.
  [243, {
    anchor: [-110, -413.8],
    streetReference: brennan([-112.55, -383.08], 3296, 270),
    style: brick('#aa7a58', '#847a70', cream),
    amend: f => f.kind === 'window' && f.face === 'front' ? { h: 1.88, y: .31, shutters: '#e1d7bc' } : null,
    add: [
      porch(.47, .606, 1.28, 'shed', 2, { postWidth: .11, postTrim: false }),
      drain(.008), drain(.977), lamp(.577), lamp(.663),
      sash(.462, .8, null, .93, 1.06, 'left'),
      { kind: 'yard-ac', c: [-110.97, -405.3] },
    ],
    planting: [...[1.88, 3.16, 4.47, 5.77].map((out, i) =>
      bush(.571, 1.43, .91, i === 1 ? '#485e29' : '#40582d', out)),
      bed(.585, 1.13, 1.13, 5, '#e7ca62', 6.97)],
  }],
  // The blue door and grouped glass sit beside the garage, with two small
  // high bedroom windows to their right and a timber gate on the east return.
  [244, {
    anchor: [-127.2, -397.3],
    streetReference: brennan([-132.22, -381.81], 273, 3297, 3299),
    style: brick('#985f4b', '#686765', white),
    amend: f => f.kind === 'window' && f.style === 'picture' ? { style: 'picture-group' } : null,
    add: [
      porch(.296, .602, .88, 'flat', 2, { colour: white, postWidth: .12, postTrim: false }),
      drain(.006), drain(.286), drain(.992), lamp(.579),
      fence([-127.0, -403.1], [-119.6, -403.2], '#805d45'),
      fence([-119.6, -403.2], [-119.7, -414.6], '#866249'),
      fence([-149.06, -402.6], [-153.2, -402.53], '#806148'),
    ],
    planting: [
      bed(.406, 4.41, 1.21, 6, '#c5a4bb', 1.98),
      ...row([.326, .398, .472], .94, .6, '#556634', 2),
      bush(.59, .87, .6, '#486030', 1.82), bush(.623, 1.26, .84, '#394831', 1.36),
    ],
  }],
  // A long brick ranch with black shutters and three braced posts. The
  // shallow projection is covered by a continuous hip in the frontal view.
  [247, {
    anchor: [-177.1, -405.5],
    streetReference: brennan([-171.86, -374.6], 3300, 3302, 3303),
    style: brick('#a47452', '#6a564d', '#e0d3b5'),
    amend: f => f.kind === 'porch' ? { roof: 'flat', columns: 3, colour: '#e2d4b6', datum: 240.65, eave: 2.48 }
      : f.kind === 'door' ? { colour: '#614532' } : null,
    add: [
      sash(.095, 1.62, coal, .72, 1.39), sash(.208, .9, coal, .72, 1.39),
      sash(.67, 1.86, coal, .72, 1.39), sash(.196, .9, null, .92, 1.17, 'right'),
      sash(.538, .95, null, .92, 1.17, 'right'),
      lamp(.363), lamp(.72), drain(.016), drain(.987),
      fence([-157.94, -400.05], [-155.54, -400.09], '#eceade', 'panel'),
      fence([-155.54, -400.09], [-153.2, -400.12], '#eceade', 'panel'),
      fence([-153.2, -400.12], [-153.2, -402.53], '#eceade', 'panel'),
    ],
    planting: [bush(.041, 2.11, .95, '#3f5829', 1.19), bush(.137, 3.73, 1.47, '#475d30', 1.97),
      bush(.216, 1.69, 1.08, '#526737', 1.14), bush(.254, 1.9, .85, '#3b4b24', 2.52),
      ...row([.444, .495, .549, .6], 1.29, .87, '#697933', 1.79),
      bush(.68, 1.16, .61, '#4d6130'), ...borders([.75, .851, .943], 1.58, .97, '#37502c', 'right')],
  }],
  [246, {
    anchor: [-202.9, -387.3],
    streetReference: brennan([-171.86, -374.6], 3303, 3256),
    style: brick('#c7b794', '#796d5e', cream),
    amend: f => f.kind === 'garage-door' ? { colour: '#d7c8ab' }
      : f.kind === 'chimney' ? { colour: '#c6b598' } : null,
    add: [drain(.983), drain(.642, 'right'), lamp(.183, 'right'), lamp(.6, 'right')],
  }],
  // Double casement on the upper brick gable of the east return. The
  // lantern stands out on the lawn, clear of the curved brick walk.
  [256, {
    anchor: [-133.4, -346.1],
    streetReference: brennan([-112.55, -383.08], 3292, 3294, 3295, 3298, 271),
    style: brick('#915c49', '#666463', cream),
    amend: f => f.kind === 'window' && f.face === 'left' ? { w: 1.66, panes: [4, 4] } : null,
    add: [{ ...sash(.816, 1.62, null, 3.49, 1.28, 'left'), gable: true, panes: [4, 4] },
      drain(.018), drain(.277), drain(.747), lamp(.505), lamp(.595)],
    extra: [
      { kind: 'lamp-post', u: .186, out: 9.26 },
      { ...bed(.252, 6.87, 2.23, 2, '#d0bd94', 1.28), colour: '#453a31', edge: '#645d56' },
      { ...bed(.694, 4.75, 2.31, 2, '#e6d69f', 1.41), colour: '#493c33', edge: '#625d55' },
    ],
  }],
  // The garage end on Brennan has only one high window, above the
  // young evergreens. Keep both dark doors and the adjacent stone skirt.
  [259, {
    anchor: [-196.3, -333.6],
    streetReference: brennan([-210.67, -372.32], 3304, 3301),
    style: siding('#adb1aa', '#66686b', white),
    keep: f => !(f.kind === 'window' && f.face === 'left' && f.y < 2),
    add: [drain(.059, 'left'), drain(.664, 'left'), lamp(.147)],
    extra: [
      { ...bed(.353, 10.71, 2.14, 3, '#9fa370', 1.44), face: 'left', colour: '#47332d' },
      ...[.111, .367, .602].map((u, i) => ({
        kind: 'cone', face: 'left', u, w: 1.31, h: [2.77, 3.41, 2.27][i], out: 1.46, colour: '#344b39',
      })),
    ],
  }],
  // Country Club, looking north from the split-level toward Arcadia.
  [225, {
    anchor: [-262, -460.1],
    streetReference: club([-238.09, -427.13], 3252, 3253),
    style: siding('#eee9d7', '#94826a', white),
    add: [drain(.02), drain(.466), lamp(.241),
      sash(.376, .86, null, .95, 1.08, 'left'),
      sash(.486, .72, null, 3.02, 1.14, 'left'), sash(.532, .72, null, 3.02, 1.14, 'left'),
      sash(.727, .94, null, .97, 1.01, 'left'), sash(.858, .84, null, .97, 1.01, 'left'),
      { kind: 'chimney', pos: [-269.61, -467.85], height: 9.93, datum: 235.078,
        colour: '#a68c72', material: 'brick', w: .94, d: .81 }],
  }],
  [235, {
    anchor: [-254.9, -425.4],
    streetReference: club([-238.09, -427.13], 3252, 3253),
    // Retain the two separate eave heights over the garage and living room.
    fit: { outlineWalls: false },
    style: brick('#a67254', '#6d6a66', '#ece9dd'),
    amend: f => f.kind === 'cladding' ? { colour: '#e3e1d7', y0: 2.14 }
      : f.kind === 'window' && f.storey ? { y: 2.9, h: 1.23 }
      : f.kind === 'garage-door' ? { colour: '#a7a294', panels: [4, 4] } : null,
    add: [drain(.014), drain(.52), drain(.993), lamp(.414), lamp(.762)],
    planting: [bush(.039, 1.55, 1.3), bush(.228, 1.87, 1.68, '#56723d'),
      bush(.372, 1.6, 1.76, '#5a3930', 1.61),
      ...[1.12, 2.28, 3.46, 4.64, 5.82].map(out => bush(.571, 1.53, .96, '#496629', out))],
  }],
  // The corner ranch has brown shutters on both returns, unlike the pale
  // trim and porch posts on the neighbouring gray hip.
  [250, {
    anchor: [-266.2, -363],
    streetReference: club([-238.11, -396.98], 3254, 3255, 3257, 3259),
    style: siding('#dbd5c1', '#795f50', cream),
    add: [
      sash(.229, 1.14, '#613e34', .92, 1.09, 'left'), sash(.742, 1.12, '#613e34', .92, 1.09, 'left'),
      sash(.198, 1.15, '#613e34', .87, 1.15, 'right'), sash(.594, 1.16, '#613e34', .87, 1.15, 'right'),
      drain(.016), drain(.701), drain(.986), lamp(.309),
    ],
    planting: [...row([.43, .496, .56, .621, .684], 1.74, .89, '#435e2c', 1.79),
      ...row([.752, .83, .896, .98], 1.96, .8, '#33472a', 1.2),
      ...borders([.065, .214, .376, .533, .68, .835, .937], 1.87, .83, '#354b2b', 'right')],
  }],
  [257, {
    anchor: [-266.2, -334],
    streetReference: club([-238.17, -349.31], 3257, 3259, 3262),
    style: siding('#c3c0ae', '#666765', white),
    amend: f => f.kind === 'porch' ? { roof: 'flat', columns: 3, colour: cream, postWidth: .11 }
      : f.kind === 'garage-door' ? { colour: white }
      : f.kind === 'door' ? { colour: '#e2ded0', glazedPanel: { sill: .21, tint: .16 } } : null,
    add: [drain(.017), drain(.721), drain(.988), sash(.48, .78, null, 1.05, 1.12, 'left'), lamp(.577)],
    planting: [bed(.859, 6.32, 1.65, 4, '#875d71', 1.25),
      ...row([.367, .414, .475, .529], 1.18, .63, '#596831', 1.71),
      ...row([.761, .813, .864], 1.06, .61, '#643f35', 1.11),
      ...row([.917, .974], 1.46, .68, '#344a27', 1.23), bush(.99, 1.42, .87, '#839136', 2.43)],
  }],
  [267, {
    anchor: [-268.42, -324.55],
    streetReference: club([-238.7, -319.32], 3260, 3262, 3263),
    style: siding('#d9c298', '#86796a', white),
    add: [drain(.013), drain(.281), drain(.989), lamp(.637),
      sash(.18, 1.17, coal, .93, 1.15, 'left'), sash(.49, 1.13, coal, .93, 1.15, 'left'),
      sash(.838, 1.13, coal, .93, 1.15, 'left')],
    extra: [...borders([.38, .488, .57, .671, .745, .822, .928], 1.43, .89, '#45602d', 'left'),
      bush(.223, 1.5, 1.07, '#5c7334', 1.93)],
  }],
]);

// 3254–56 and 3295–3304. Concrete north of the junction, asphalt
// toward Fairway. Trim the grass short of the crossing streets.
function fitBrennanVerges(course) {
  const grass=[];
  course.roads=course.roads.map(r=>{
    const brennan=r.id===18570001 && r.name==='Brennan Drive' && r.a===150 && r.b===151;
    const club=r.id===845498175 && r.name==='Country Club Drive' && [191,150].includes(r.a);
    if ((!brennan && !club) || r.width!==7 || r.sidewalkPaths) return r;
    const points=brennan ? r.pts.slice(1,-1).concat([[-104,-380.2]]) :
      r.a===150 ? [[-236.1,-374.56],[-236.4,-460.91]] : [[-235.9,-268.6],[-236.1,-365.4]];
    for (const side of [-1,1]) grass.push({
      sections:points.map(([x,z])=>[3.8,8].map(d=>brennan?[x,z+side*d]:[x+side*d,z])),
    });
    return {...r,sidewalk:'none',surface:r.a===150?'concrete':r.surface};
  });
  course.frontageGrass=[...(course.frontageGrass??[]),...grass];
  course.mownLawns=[...(course.mownLawns??[]),
    {bounds:[-246.3,-462.1,-225.1,-269],spacing:1.32},
    {bounds:[-226.1,-390.5,-104.7,-360.9],spacing:1.15}];
  course.treeSpecies=[...(course.treeSpecies??[]),[-183.5,-362.5,'pine'],[-178.5,-363.5,'pine']];
}

export function fitBrennanHomes(course) {
  if (!course?.buildings) return;
  let count=0;
  course.buildings = course.buildings.map(b => {
    const spec = photos.get(b.id);
    if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.fit?.features?.length ||
        !b.roofParts?.length || b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    count++;
    // Clear the oak at (-148.5,-388.5) without shifting the mouth or bay.
    if (b.id === 244 && b.driveway?.path?.[2]?.[0] === -145.52) {
      const path = b.driveway.path.slice(), widths = b.driveway.widths.slice();
      path[2] = [-145.08, -389];
      widths[2] = 5.12;
      return applyStreetFit({ ...b, driveway: { ...b.driveway, path, widths } }, spec);
    }
    // Bridge the old grid gap to z = -373. The surveyed road takes precedence
    // over the apron from its actual edge near z = -373.69.
    if (b.id === 246 && b.driveway?.path?.[0]?.[1] === -373.75) {
      const path = [[-208.04, -372.83], ...b.driveway.path.slice(1)];
      return applyStreetFit({ ...b, driveway: { ...b.driveway, path } }, spec);
    }
    if (b.id === 247 && b.fit.parts?.length === 4) {
      const [main, , ...rear] = b.fit.parts;
      // Extend the eave to the existing porch wall without moving the back.
      return applyStreetFit(b, { ...spec, fit: { parts: [
        { ...main, d: main.d + 1.85, c: [main.c[0], main.c[1] + .925] }, ...rear,
      ] } });
    }
    const survey = spec.extra ? { ...spec, planting: [...(b.fit.planting ?? []), ...spec.extra] } : spec;
    if (b.id === 259 && b.fit.parts?.[0]?.w === 15.62) {
      // Align the gable plane with the wall so siding won't cover its glass.
      const [gable, ...others] = b.fit.parts;
      return applyStreetFit(b, { ...survey, fit: { parts: [
        { ...gable, w: 15.42, c: [gable.c[0], gable.c[1] + .1] }, ...others,
      ] } });
    }
    return applyStreetFit(b, survey);
  });
  if (count===photos.size && course.roads) fitBrennanVerges(course);
}
