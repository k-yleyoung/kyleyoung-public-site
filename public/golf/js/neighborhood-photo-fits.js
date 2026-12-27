// June 2026 Chillicothe street surveys. Cameras are metres on the core map.
// A view number is the filename prefix in Chillicothe Street References.
// Widths and heights are metres, u is measured from the viewer's left.

const cream = '#e8e4d7';
const white = '#ecece6';
const coal = '#363437';
const cedar = '#a07c5e';
const olive = '#4c6633';
const front = 'front';
const sash = (u, w = .96, shutters, y = .81, h = 1.21, face = front) =>
  ({ kind: 'window', u, w, face, shutters, y, h, style: 'double-hung', panes: [w > 1.44 ? 2 : 1, 2] });
const picture = (u, w, y = .68, h = 1.37, face = front) =>
  ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
const door = (u, colour, sill = .45, face = front) =>
  ({ kind: 'door', u, face, colour, w: .94, h: 2.02, glazedPanel: { sill, tint: .31 } });
const lamp = (u, face = front) => ({ kind: 'lantern', u, face, y: 1.75 });
const drain = (u, face = front) => ({ kind: 'downspout', u, face });
const garage = (u, w, colour, face = front, openDepth) =>
  ({ kind: 'garage-door', u, w, colour, face, openDepth, h: 2.08, panels: [w > 4 ? 8 : 4, 4] });
const porch = (u0, u1, depth, roof, columns, options) => ({
  kind: 'porch', u0, u1, depth, roof, columns, postWidth: .138, colour: cream, soffit: true, ...options,
});
const cladding = (u0, u1, material, colour, y1, y0 = -.08) =>
  ({ kind: 'cladding', u0, u1, material, colour, y0, y1 });
const bed = (u, w, depth, clumps, bloom, out = depth / 2 + .16) =>
  ({ kind: 'flower-bed', u, w, depth, clumps, bloom, out });
const bush = (u, w, h, colour = olive, out = .92, face = front) => ({ kind: 'shrub', u, w, h, colour, out, face });
const row = (us, w, h, colour, out) => us.map(u => bush(u, w, h, colour, out));
const siding = (wallColour, roofColour, trim = white) => ({ wall: 'siding', wallColour, roofColour, trim });
const brick = (wallColour, roofColour, trim = white) => ({ wall: 'brick', wallColour, roofColour, trim });

// Later surveys reuse the same dimensions and casing rules after footprint alignment.
export const frontage = { cream, white, coal, cedar, olive, sash, picture, door, lamp, drain,
  garage, porch, cladding, bed, bush, row, siding, brick };

const homes = new Map();
function survey(street, camera, fits) {
  for (const [id, views, spec] of fits) homes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// The two streets share a low duplex design. The hipped garage projects
// from the sleeping wings, with a pair of shallow shaded entries, dark
// mullions, ledgestone bases and a narrow pier between the overhead doors.
function duplex(left, right, planting, sides = []) {
  const tan = '#b9a88d';
  const post = '#d1c4ac';
  const stone = '#826a57';
  const center = (left + right) / 2;
  const endWindow = u => ({ ...sash(u, .9, null, .78, 1.21), frame: '#51463b' });
  return {
    style: { ...siding(tan, '#746a5d', post), form: 'duplex' },
    keep: f => f.face === 'back',
    add: [endWindow(.081), endWindow(left - .115), endWindow(right + .117), endWindow(.919),
      door(left, '#463b30', .27), door(right, '#514738', .36),
      garage(center - .073, 3.06, '#beae96'), garage(center + .073, 3.06, '#beae96'),
      cladding(.002, left - .044, 'stone', stone, .7), cladding(right + .044, .998, 'stone', stone, .7),
      cladding(center - .009, center + .009, 'stone', stone, .7),
      ...[left, right].map((u, i) => porch(u - .039, u + .039, .79, 'none', 1, {
        colour: post, postAt: i ? .94 : .06, postTrim: false, postWidth: .16 })),
      lamp(left + .028), lamp(right - .028), drain(.014), drain(.985), ...sides],
    planting,
  };
}
const red = '#cb4e44';
const blush = '#e9abb4';
const gold = '#e2bb5c';
survey('Comanche', [-389.23, -755.44], [
  [134, [1001, 1002, 1011, 1012], duplex(.322, .685, [bed(.83, 4.21, .87, 4, blush),
    bush(.881, 1.06, .68), bush(.713, .81, .69, '#703e34')], [
    sash(.32, .87, null, .93, 1.05, 'back'), sash(.79, .84, null, .94, 1.03, 'back'),
    drain(.978, 'back')])],
  [135, [999, 1001, 1002], duplex(.317, .678, [bed(.828, 5.48, 1.08, 6, red),
    bush(.783, .84, .65), bush(.908, .67, .57, '#466130'), bed(.133, 2.91, .67, 3, blush)])],
  [136, [118, 119, 999, 1002], duplex(.313, .687, [bed(.81, 2.88, .71, 3, gold),
    bush(.697, .8, .51), bush(.781, .52, .46)], [drain(.967, 'right')])],
  [145, [118, 121, 999, 1000], duplex(.328, .702, [bush(.73, .76, .64),
    bed(.813, 3.28, .67, 3, red)], [drain(.02, 'left')])],
  [146, [999, 1000, 1001], duplex(.324, .701, [bed(.141, 5.09, 1, 6, blush),
    ...row([.119, .197, .278], 1.04, .69, '#3d532a'), bush(.717, .82, .6)])],
  [147, [1000, 1001, 1012], duplex(.319, .692, [bed(.209, 4.31, .84, 5, gold),
    bush(.248, .87, .71, '#663e26'), bush(.289, .92, .65)])],
]);
survey('Blackhawk', [-441.43, -795.33], [
  [127, [1011, 1014], duplex(.318, .682, [], [
    sash(.268, .8, null, .73, .98, 'back'), sash(.663, .91, null, .73, 1.03, 'back'),
    door(.581, '#796c57', .37, 'back'), drain(.02, 'back')])],
  [128, [1013, 1014], duplex(.309, .682, [bush(.107, 1.15, .74), bed(.734, 2.14, 1, 3, red),
    bed(.192, 2.82, .89, 3, blush), bush(.869, .83, .58)])],
  [133, [1012, 1013], duplex(.311, .688, [bed(.149, 4.42, .89, 5, blush),
    bush(.113, .75, .64), bush(.786, 1.21, .71, '#435932')], [drain(.939, 'right')])],
]);

// Cedar Crest. The long tan flank with the star and the single cross
// gable garage, the charcoal house opposite, and a railed porch uphill.
survey('Cedar Crest', [-372.46, -927.5], [
  [87, [1028, 1029], {
    style: siding('#c3b9a4', '#917d67'),
    add: [garage(.502, 5.32, white), lamp(.831), drain(.952),
      ...[.102, .372, .749, .882].map(u => sash(u, .99, '#45352d', .87, 1.13, 'right')),
      sash(.244, .7, null, .57, 1.42, 'right'), door(.502, '#5d4934', .43, 'right'),
      porch(.46, .553, 1.23, 'none', 0, { face: 'right' }), lamp(.539, 'right'), drain(.023, 'right')],
    planting: [{ ...bed(.193, 6.89, .81, 6, red), face: 'right' },
      { ...bush(.034, .98, .87, '#524d2d'), face: 'right' }],
  }],
  [73, [1029, 1030], {
    style: siding('#56595b', '#58534f'),
    add: [sash(.084, .9, '#292d30'), sash(.17, 1.21, coal), picture(.298, 2.3),
      door(.504, cream), porch(.439, .554, 1.67, 'gable', 2, { roofRise: .73 }),
      garage(.838, 4.79, '#654438'), lamp(.557), drain(.959), sash(.375, .94, coal, .95, 1.18, 'right')],
    planting: [bush(.343, 1.21, .83), bush(.421, .93, .62)],
  }],
  [68, [1027, 1030], {
    add: [lamp(.583), drain(.017), drain(.984)],
    amend: f => f.kind === 'porch' ? { railing: [.48, .737], postWidth: .135 } : null,
  }],
]);
// Arcadia. The open white garage, dark wood knee braces, and recessed
// arches belong to three different lots, each with a distinct approach.
survey('Arcadia', [-113.49, -464.75], [
  [216, [807, 808], {
    style: { ...brick('#dfded1', '#8c8375', cream), form: 'ranch' },
    keep: f => f.kind === 'door',
    add: [{ ...garage(.151, 5.18, white), h: 2.08, soffitDepth: .75, openDepth: 4.1, wallAt: [-126.51, -483.14] },
      sash(.306, .68), sash(.369, 1.19), picture(.462, 2.18), picture(.657, 2.05),
      sash(.793, .87, null, .95, 1.09), sash(.915, .87, null, .95, 1.09),
      porch(.493, .578, 1, 'none', 0), drain(.988), lamp(.573)],
    planting: [bed(.402, 5.12, .88, 5, blush), bush(.604, 1.62, 1.19, '#4c4731'),
      bush(.684, 1.38, 1.08), bush(.802, 1.2, .92, '#664237'), bush(.879, 1.61, 1.21)],
  }],
  [229, [805, 806], {
    style: brick('#594138', '#66554d', '#dfd5c1'),
    add: [sash(.083, 1.03, coal), sash(.209, 1.04, coal), door(.321, '#452b22', .99),
      sash(.51, 1.4, coal), porch(.15, .558, 1.61, 'shed', 2, { braces: true, stepAt: .418,
        colour: '#daced1', roofRise: .46, eaveDrop: .46 }),
      door(.615, '#655145', .83, 'right'), lamp(.627), drain(.983), drain(.018)],
    amend: f => f.kind === 'garage-door' ? { colour: white, panels: [8, 4] } : null,
    planting: [bush(.058, 1.53, 1.02, '#3f5329'), bush(.091, 1.19, .92)],
  }],
  [230, [806, 807], {
    style: brick('#8d5443', '#635854', '#d0beab'),
    add: [sash(.056, .83, null, .9, 1.04), door(.38, '#452e24', .44),
      ...[.475, .594, .707].map(u => ({ kind: 'window', style: 'arched', u, w: 1.47, y: .6, h: .91 })),
      porch(.408, .737, 1.38, 'none', 4, { postWidth: .39, postTrim: false, colour: '#955e46', archRise: .4, archesBetweenPosts: true }), sash(.905, 1.47), drain(.024), drain(.983),
      sash(.434, .95, null, .94, .99, 'left'), sash(.719, .95, null, .94, .99, 'left'), lamp(.352)],
    amend: f => f.kind === 'garage-door' ? { colour: white, panel: 'flush' } : null,
    planting: [bush(.744, 1.17, .88), ...row([.817, .883, .944], 1.07, .69, '#516c32')],
  }],
]);

survey('Adam', [31.15, -958.74], [
  [61, [614], { fit: { outlineWalls: false },
    style: { ...siding('#cec2a8', '#756e64'), form: 'two-storey' },
    add: [garage(.241, 4.95, white), lamp(.04), lamp(.448), door(.701, '#e2ddd0', .65),
      ...[.513, .704, .881].map(u => ({ ...sash(u, 1.19, null, 4.04, 1.23),
        wallAt: [24.61 + 14.5 * u, -974.65 - 3.2 * u] })),
      sash(.529, 1.12, null, .78, 1.23), sash(.858, 1.38, null, .74, 1.32),
      porch(.467, .996, 1.9, 'shed', 4, { postWidth: .156, roofRise: .64, stepAt: .47 }),
      drain(.012), drain(.988)],
    planting: [bed(.858, 3.24, .76, 4, gold, 2.33), bush(.502, .93, .63, olive, 2.52)],
  }],
  [65, [613, 614], {
    add: [lamp(.344), drain(.015), drain(.957)],
    amend: f => f.kind === 'garage-door' ? { wallAt: [7, -960.44], openDepth: 3.1 } : null,
    planting: [bed(.497, 2.63, .71, 3, blush, 2.16), bush(.79, .9, .65, olive, 2.06)],
  }],
  [76, [611, 612], {
    add: [lamp(.347), drain(.027), drain(.978), ...[.339, .627].flatMap(u =>
      [.89, 3.51].map(y => sash(u, 1.94, null, y, 1.22, 'right'))),
      { ...cladding(0, 1, 'siding', white, 2.89, 2.77), face: 'right' }],
    planting: [bush(.43, 1.29, .75), bush(.521, 1.12, .82)],
  }],
  [78, [612, 613], {
    add: [lamp(.59), drain(.029), drain(.987), { kind: 'chimney', at: 'left-end', u: .78, w: .82, d: .54,
      colour: '#8d5948', capColour: '#b8b0a5' }],
    amend: f => f.kind === 'garage-door' ? { colour: '#322e33', panels: [8, 4] } : null,
    planting: [bed(.126, 2.69, .98, 4, blush, 2.37), bush(.039, 1.03, .92, '#4a632d', 2.08),
      bush(.518, 1.3, .89, '#445329', 1.72)],
  }],
]);

// Doniphan, both drive aprons in shade. The open garages are cut into
// the measured walls and deliberately stop inside the existing collider.
survey('Doniphan', [-55.08, -530.79], [
  [193, [979, 982], {
    add: [drain(.986), drain(.032), lamp(.647), lamp(.969)],
    amend: f => f.kind === 'garage-door' ? { panel: 'flush', colour: '#d7ccb4' } : null,
  }],
  [204, [979, 980], {
    add: [drain(.024), drain(.978), lamp(.053), lamp(.352)],
    amend: f => f.kind === 'garage-door' ? { wallAt: [-35.1, -535.12], soffitDepth: .35, openDepth: 4.83 }
      : f.kind === 'porch' ? { concreteColour: '#b3a08b' } : null,
  }],
  [205, [980, 981], {
    add: [lamp(.857), drain(.038), drain(.992), sash(.344, 1.26, null, 1.27, .77, 'left'),
      sash(.764, 1.16, null, 1.29, .73, 'left')],
    amend: f => f.kind === 'garage-door' ? { colour: white, panel: 'flush' } : null,
  }],
  [195, [981, 982], {
    add: [lamp(.317), drain(.022), drain(.988), sash(.367, 1.38, null, .99, 1.1, 'left'),
      sash(.756, .99, null, .97, 1.13, 'left')],
    amend: f => f.kind === 'garage-door' ? { wallAt: [-69.35, -549.9], soffitDepth: .35, openDepth: 4.17 } : null,
  }],
]);

// Park Avenue looks across three split-levels. Preserve the registered
// dormers and grade changes at each side-by-side garage.
survey('Park', [338.86, 583.35], [
  [570, [605, 606], {
    style: siding('#dddcd2', '#978674'),
    add: [sash(.089, 1.26), door(.304, '#533729', .86), picture(.469, 2.7),
      picture(.789, 2.13), porch(.214, .527, 1.56, 'gable', 3, { roofRise: .79, stepAt: .29 }),
      cladding(.226, .63, 'brick', '#804f3f'), lamp(.352), drain(.013), drain(.981)],
    amend: f => f.u === .789 ? { shutters: '#394239' } : null,
    planting: [bush(.117, 1.94, .85), bed(.464, 3.69, .93, 4, red, 2.23),
      ...row([.625, .716, .812, .903], 1.54, .79, '#425936')],
  }],
  [571, [606], {
    add: [drain(.021), drain(.983), lamp(.251), lamp(.57)],
    amend: f => f.kind === 'garage-door' ? { panels: [4, 4], colour: '#eee9df' }
      : f.kind === 'window' ? { shutters: '#523d31' } : null,
    planting: [bed(.787, 3.81, .89, 4, gold), bush(.726, 1.05, .81), bush(.893, 1.41, .77)],
  }],
  [568, [603, 606], {
    add: [lamp(.243), drain(.024), drain(.979)],
    amend: f => f.kind === 'garage-door' ? { windows: 4, panels: [4, 4], colour: white } : null,
  }],
  [609, [604, 605], {
    add: [lamp(.485), drain(.98), drain(.034)],
    amend: f => f.kind === 'porch' ? { railPattern: 'horizontal', stepRailColour: '#9e6b43' }
      : f.kind === 'window' && f.w > 2 ? { panes: [2, 2] } : null,
  }],
  [610, [603, 604], { fit: { mailbox: false },
    driveway: { material: 'concrete', widths: [5.1, 4.81, 5.33, 6.24],
      path: [[348.14, 586.93], [347.97, 590.21], [346.76, 594.54], [346.26, 598.84]] },
    add: [lamp(.508, 'right'), drain(.021, 'right'), drain(.968, 'right')],
    amend: f => f.kind === 'porch' ? { postWidth: .129, colour: '#dfd9c7', braces: true, roofRise: 1.12 }
      : f.kind === 'garage-door' ? { panel: 'flush', colour: '#635b50' } : null,
    planting: [{ ...bed(.799, 2.53, 1.14, 4, blush), face: 'right' },
      { ...bush(.932, 2.49, 1.27, '#3d582d', 1.21), face: 'right' }],
  }],
]);

// Elm: paired brick ranches with deep white cross gables, brick and
// timber houses on the west side. The near west garage stood open.
survey('Elm', [352.87, 702.87], [
  [640, [166, 169], {
    style: brick('#8d5a43', '#948271'),
    add: [garage(.188, 4.67, white), door(.496, '#583f2e'), lamp(.337), lamp(.561),
      picture(.403, 1.47), picture(.676, 2.52), sash(.897, 1.47, cream),
      porch(.338, .789, 2.32, 'gable', 4, { roofRise: 1.34, postWidth: .209, stepAt: .36 }),
      drain(.017), drain(.98)],
    planting: [bed(.847, 3.09, .86, 4, blush, 2.98), bush(.919, 1.26, .88)],
  }],
  [652, [166, 167], {
    add: [porch(.313, .681, 1.89, 'gable', 3, { colour: white, postWidth: .158, roofRise: 1.32 }),
      lamp(.781), drain(.012), drain(.988), ...[.082, .217].map(u => sash(u, 1.29, white, .93, 1.08)),
      cladding(.005, .298, 'siding', '#d0cbb7', 2.42, .71)],
    amend: f => f.kind === 'window' && f.w > 1.6 ? { panes: [3, 2] } : null,
  }],
  [648, [168], {
    style: brick('#865744', '#89705d', '#decdb7'),
    add: [{ ...garage(.818, 4.81, '#857360', front, 4.27), wallAt: [337.61, 701.09], soffitDepth: .73 },
      door(.283, '#745239', .63), door(.553, '#745239', .81, 'right'),
      sash(.133, 1.57), picture(.493, 2.21), porch(.214, .361, 1.04, 'none', 0),
      lamp(.669), drain(.017), drain(.987)],
    planting: [bush(.406, 1.42, .68), bush(.619, 1.67, .72, '#4b642c')],
  }],
  [641, [168, 169], {
    style: brick('#834b3a', '#92826f', '#ded5c0'),
    add: [picture(.137, 2.68), door(.304, '#584537', .49), sash(.439, 1.54), sash(.593, 1.35),
      garage(.832, 5.03, '#e4dfd4'), lamp(.689), porch(.254, .361, 1.34, 'none', 0), drain(.981)],
    planting: [bed(.178, 4.22, .81, 3, gold), bush(.634, 1.42, .96)],
  }],
]);

survey('Burnam', [539.11, 592.3], [
  [613, [215, 216], {
    style: { ...siding('#dbddd5', '#b8b6ad'), roofMaterial: 'metal', metalPanelWidth: .39 },
    add: [sash(.169, 1.33), sash(.346, 1.06), picture(.75, 1.92, .69, 1.16),
      porch(.403, .623, 1.78, 'none', 0, { colour: cedar, deckColour: cedar, stepRailColour: cedar,
        ramp: { side: 'right', length: 4.26, width: 1.09 }, railing: [.25, .71] }),
      lamp(.575), drain(.973)],
    planting: [bush(.945, 1.56, 1.44, '#4c622a', 2.49), bed(.181, 3.43, .91, 4, red)],
  }],
  [598, [216, 217], {
    add: [lamp(.697), drain(.013), drain(.984)],
    planting: [bed(.226, 5.22, 1.22, 6, red), bush(.08, 1.6, 1.12), bush(.223, 1.71, 1.24),
      bush(.359, 1.38, .96), bush(.621, 1.13, .78)],
  }],
  [587, [216, 217], {
    add: [lamp(.459), drain(.016), drain(.984), cladding(.273, .773, 'brick', '#955e49', .73)],
    planting: [bed(.195, 5.43, .9, 4, blush), ...row([.136, .313, .379], 1.17, .81)],
  }],
]);

survey('15th', [524.5, 729.96], [
  // 0427 shows no opening between the shutters. The walk turns up
  // the east side, beyond the row of five clipped boxwoods.
  [653, [426, 427], {
    style: siding('#d9d9d2', '#8f897d'),
    entry: [524.51, 715.31, -1.548],
    turnWalk: [[524.74, 721.94], [524.82, 715.3]],
    add: [sash(.281, .96, '#545556', .93, 1.45), sash(.593, .98, '#545556', .93, 1.45),
      sash(.193, .84, coal, .86, 1.35, 'right'), door(.479, white, .7, 'right'), lamp(.549, 'right'),
      porch(.394, .578, 1.62, 'none', 0, { face: 'right', stepRailColour: '#2e2e31' }),
      drain(.026), drain(.978)],
    planting: [bed(.489, 8.66, 1.31, 5, gold), ...row([.051, .287, .489, .692, .914], 1.46, .87, '#4b682d')],
  }],
  [670, [425, 426], {
    style: siding('#898d84', '#616361'),
    add: [drain(.983),
      porch(.56, 1, 2.6, 'main', 3, { surveyedSupports: true, eave: 2.55, datum: 240.26, postWidth: .22, colour: '#efeeea', deckColour: '#b3b0a8' }), { ...sash(.79, .75, '#2c2c2c'), y: .75 }, { ...sash(.89, .75, '#2c2c2c'), y: .75 },
      door(.491, white, .79, 'left'), lamp(.552, 'left'), sash(.769, 1.48, white, .88, 1.07, 'left')],
    planting: [bush(.045, .71, .79, '#405435', 3.14)],
    outline: [[510.3, 758.6], [523.8, 758.9], [524.1, 744.6], [516.48, 744.43], [516.43, 747.03], [510.45, 746.9]], fit: { roofOutline: [[510.3, 758.6], [523.8, 758.9], [524.1, 744.6], [510.5, 744.3]] },
  }],
]);

// Miller, where the street curves up the hill. The camera sees the
// white gable end of 830 and the high foundation beside the court.
survey('Miller', [-562.62, 1006.15], [
  [830, [384, 385], {
    add: [lamp(.55), drain(.018), drain(.98),
      ...[.156, .749].map(u => sash(u, .74, null, .77, 1.17, 'right')),
      ...[.182, .45, .725].map(u => ({ ...sash(u, .79, null, -.94, .34, 'right'), panes: [2, 1] }))],
  }],
  [823, [385], {
    add: [drain(.972), drain(.022), lamp(.429)],
    amend: f => f.kind === 'porch' && f.roof === 'gable' ? { postWidth: .115, roofRise: .82 } : null,
  }],
  [802, [383, 386], {
    add: [lamp(.816), drain(.022)],
    amend: f => f.kind === 'garage-door' ? { windows: 4, panels: [4, 4], colour: '#e0dfd5' } : null,
    planting: [bed(.251, 4.52, .69, 4, blush), bush(.04, 1.42, .85), bush(.619, 1.78, 1.27)],
  }],
  [813, [383, 386], {
    add: [lamp(.78), drain(.983), drain(.026)],
    amend: f => f.kind === 'window' && f.w > 2 ? { style: 'picture-group' } : null,
    planting: [bush(.078, 1.11, .84), bush(.731, 1.31, .76)],
  }],
  [827, [383, 384], {
    add: [lamp(.641), drain(.014), drain(.978)],
    amend: f => f.kind === 'window' ? { shutters: '#6d3b30' } : null,
    planting: [bed(.274, 5.34, .68, 4, gold)],
  }],
]);

// Oak bends west towards Atkins. Preserve the lower brick on the long
// end house and put the garage on the short wall facing the road bend.
survey('Oak', [-466.38, 873.84], [
  [734, [1025, 1026, 636], {
    style: siding('#e2dec8', '#998470'),
    add: [sash(.064, 1.05, coal), sash(.187, .94, coal), picture(.323, 1.67), sash(.477, .86),
      door(.699, '#52514a'), sash(.849, 2.11, coal), garage(.536, 4.82, white, 'right'),
      lamp(.648), drain(.011), drain(.982), cladding(.514, 1, 'brick', '#907259', .85),
      porch(.399, .742, 1.58, 'shed', 2, { stepAt: .826, roofRise: .39, postWidth: .107 })],
    amend: f => f.u === .323 ? { shutters: coal } : null,
    planting: [bed(.533, 4.71, 1.13, 5, gold, 2.27), bush(.381, 1.67, .81), bush(.586, .92, .68, olive, 2.1)],
  }],
  [729, [1023, 1026], {
    add: [lamp(.652, 'right'), drain(.024, 'right'), drain(.981, 'right')],
    amend: f => f.kind === 'door' ? { colour: '#4a7184' } : null,
    planting: [{ ...bed(.314, 9.1, .96, 6, gold), face: 'right' },
      { ...bush(.445, .81, .79), face: 'right' }, { ...bush(.082, 1.22, 1.08), face: 'right' }],
  }],
  [737, [1023], {
    style: siding('#727570', '#575659', '#e1d8c7'),
    add: [sash(.136, 1.28, '#483428'), sash(.269, 1.05, '#483428'), sash(.434, 1.64, '#483428'),
      picture(.557, 1.71), door(.681, '#3f3126', .72), lamp(.732), garage(.867, 3.67, '#aa8c66'),
      porch(.365, .739, 1.89, 'shed', 3, { colour: '#c6a978', roofRise: .51, stepAt: .841 }),
      drain(.013), drain(.98)],
    planting: [bed(.204, 4.34, 1.25, 4, red), bush(.395, 1.16, 1.02, '#486334', 2.48),
      bush(.527, 1.27, .85, '#42552e', 2.13)],
  }],
  [754, [1023, 1024], {
    style: siding('#899491', '#747d79'),
    add: [sash(.117, .91), door(.299, white), lamp(.352), picture(.526, 2.03), sash(.703, 1.63),
      garage(.887, 3.46, white), drain(.98), drain(.021), porch(.239, .374, 1.21, 'none', 0),
      sash(.216, .81, null, .92, 1.27, 'left'), sash(.675, .8, null, .92, 1.26, 'left')],
    planting: [bed(.502, 3.56, 1.05, 3, gold), bush(.142, 1.91, 1.08)],
  }],
]);

survey('Atkins', [-495, 829.34], [
  [706, [636, 639], {
    add: [lamp(.656), lamp(.93), drain(.018), drain(.98)],
    amend: f => f.kind === 'garage-door' ? { colour: white, windows: 8 } : null,
  }],
  [717, [638, 639], {
    style: siding('#cebf9f', '#887669'),
    add: [sash(.123), sash(.29), door(.501, '#684635'), picture(.736, 1.85), lamp(.557),
      porch(.364, .631, 2.16, 'gable', 3, { colour: cedar, braces: true, roofRise: 1.1 }),
      garage(.513, 4.86, '#dcd4c1', 'left'), drain(.017), drain(.983)],
    amend: f => f.kind === 'garage-door' ? { windows: 8 } : null,
    planting: [bush(.176, 1.38, .93), bed(.753, 4.47, .92, 4, red)],
  }],
]);

survey('Bradley', [-660.31, 812.25], [
  [700, [997, 998], {
    style: { ...siding('#b5c0c6', '#d1d1c7'), roofMaterial: 'metal', metalPanelWidth: .35 }, fit: { gutters: false },
    entry: [-669.58, 799.92, -1.535],
    add: [...[.118, .395].map(u => ({ ...sash(u, 1.63, null, 1.17, .83), panes: [2, 1] })),
      door(.582, '#bdbaa8'), lamp(.649), sash(.834, 1.93, '#4b535b'),
      porch(.528, .649, .78, 'none', 0),
      // No gutters or downspouts on the steel roof (0997). The flat carport on the garage side (0997).
      { kind: 'awning', roofColour: '#c9c6ba', trim: '#e6e5de', poly: [[-678.5, 810.16], [-678.4, 807.47], [-672.01, 807.7], [-672.1, 810.4]],
        plane: { origin: [-675.25, 808.93], elevation: 223.79, gradient: [0.003, -0.074] }, supports: [[-678.29, 810.02], [-672.3, 810.24]] }],
  }],
  [710, [995, 998], {
    style: siding('#dedfd9', '#6d6560'),
    add: [door(.568, cream), sash(.458, .83), sash(.784, 1.23), lamp(.626),
      sash(.486, .8, null, .87, 1.17, 'right'), sash(.639, .82, null, .87, 1.17, 'right'),
      ...[.432, .715].map(u => ({ ...sash(u, .85, null, -.67, .39, 'right'), panes: [2, 1] })),
      drain(.824, 'right'), drain(.363)],
  }],
]);

// Broken Arrow is a different duplex plan. Each household has a two-car
// bay. The arched lights at each end have their own shallow gables.
function brokenArrow(id) {
  const creamStone = '#9d805f';
  return {
    style: { ...siding('#cfc0a7', '#796c60', '#b7a786'), form: 'duplex' },
    add: [
      ...[.086, .914].flatMap(u => [
        { kind: 'window', style: 'arched', u, w: 1.21, h: .91, y: .72, panes: [2, 2] },
        porch(u - .084, u + .084, .51, 'gable', 0, { roofOnly: true, roofRise: .91 }),
        cladding(u - .083, u + .083, 'stone', creamStone, .68),
      ]),
      door(.205, '#6e5c46', .71), door(.795, '#6c5541', .72),
      lamp(.239), lamp(.766), drain(.012), drain(.986),
      garage(.373, 5.27, '#cabea7'), garage(.627, 5.27, '#c5b49c'),
      porch(.248, .499, .54, 'gable', 0, { roofOnly: true, roofRise: 1.2 }),
      ...(id === 114 ? [door(.493, cream, .89, 'left')] : []),
    ],
    amend: f => id === 124 && f.kind === 'garage-door' && f.u > .5 ?
      { wallAt: [-137.42, -819.25], openDepth: 4.27, soffitDepth: .7 } : null,
    planting: id === 124 ? [bed(.867, 4.06, 1.03, 5, blush), bush(.836, .69, .67),
      bush(.943, .82, .63, '#4b6829')] : [bed(.12, 4.2, .97, 4, gold), bush(.122, 1.13, .71),
      bed(.899, 3.86, .91, 4, red), bush(.819, .73, .78)],
  };
}
survey('Broken Arrow', [-124.78, -836.75], [
  [114, [650, 651], brokenArrow(114)],
  [124, [649, 650], { ...brokenArrow(124), entry: [-136.03, -809.31, -1.593] }],
]);
survey('Broken Arrow', [-231.52, -610.32], [
  [172, [935, 938], {
    add: [drain(.015), drain(.98), lamp(.751), lamp(.403)],
    amend: f => f.kind === 'window' && f.w > 1.54 ? { panes: [3, 1] } : null,
  }],
  [173, [937, 938], {
    add: [drain(.016), drain(.985), lamp(.402)],
    amend: f => f.kind === 'porch' ? { postWidth: .109, colour: white } : null,
    planting: [bush(.057, 2.03, 1.27), bush(.178, 2.06, 1.2), bed(.402, 3.6, .86, 4, red, 2.63)],
  }],
  [183, [935, 936], {
    style: brick('#855948', '#54585c', '#e0d5c5'),
    add: [door(.383, '#653d2e', .37), lamp(.458), sash(.163, 1.11), sash(.596, 1.24),
      ...[.274, .397, .521].map(u => sash(u, .87, null, .8, 1.26, 'right')),
      drain(.018), drain(.73), porch(.308, .452, 1.09, 'none', 0)],
    planting: [bush(.229, 1.22, .71, '#5e342c'), bush(.582, 1.53, .77, '#59322b')],
  }],
]);

survey('Thompson', [27.97, -479.4], [
  [212, [544, 545], {
    style: brick('#ab7d5e', '#776a5f', '#926e54'),
    add: [sash(.117, 1.46), sash(.239, 1.67), lamp(.363), lamp(.586, 'left'), lamp(.903, 'left'),
      drain(.023), drain(.805), porch(.296, .472, 1.47, 'gable', 2, { roofRise: .71, stepAt: .745 })],
    amend: f => f.kind === 'garage-door' ? { colour: '#b5a38b', panel: 'flush' } : null,
    planting: [bed(.198, 3.7, .81, 3, gold), bush(.321, 1, .65, olive, 2.19)],
  }],
  [227, [542, 543], {
    add: [drain(.024), lamp(.303), lamp(.033), lamp(.6)],
    amend: f => f.kind === 'window' && f.y < 1 ? { panes: [3, 3], frame: '#684b39' }
      : f.kind === 'garage-door' ? { panels: [8, 4], colour: '#b19673' } : null,
  }],
]);

survey('Edgewood', [-716.31, 1195.55], [
  [946, [672, 914], {
    style: siding('#e8e6dd', '#9b9181'),
    add: [door(.497, cream), lamp(.404), garage(.159, 2.85, white), picture(.744, 2.48),
      sash(.901, .87), drain(.023), drain(.98), porch(.434, .58, 1.15, 'none', 0)],
    planting: [bush(.658, 1.45, .82), bush(.842, 1.26, .77)],
  }],
  [960, [672, 914], {
    add: [lamp(.283), drain(.015), drain(.979), sash(.821, 1.03, white)],
    amend: f => f.kind === 'window' && f.w > 2.3 ? { style: 'picture-group' } : null,
    planting: [bed(.623, 4.77, .7, 4, blush)],
  }],
]);

survey('Oaklawn', [-512.59, -206.77], [
  [285, [112], {
    style: { ...siding('#6e7987', '#77716c'), form: 'one-and-half' },
    add: [door(.151, '#543c2a'), sash(.062, 1.14), picture(.289, 2.28), sash(.403, 1.46),
      porch(.019, .454, 1.81, 'shed', 5, { stepAt: .305, postWidth: .112 }),
      ...[.568, .724, .889].map(u => sash(u, 1.73)),
      garage(.676, 4.39, white, 'right'), lamp(.196), lamp(.489, 'right'), drain(.477), drain(.972)],
    amend: f => f.kind === 'garage-door' ? { windows: 8, panels: [8, 4] } : null,
  }],
]);
survey('Lambert', [-485.88, 197.93], [
  [374, [85, 86, 87], {
    add: [lamp(.788), drain(.023), drain(.985)],
    amend: f => f.kind === 'porch' ? { postWidth: .118, balusterColour: white }
      : f.kind === 'window' && f.w > 2 ? { panes: [3, 1] } : null,
    planting: [bush(.507, 1.35, .89, '#747639', 2.69), bed(.713, 2.33, .86, 4, gold, 2.44)],
  }],
  [390, [87, 88], {
    style: brick('#8e4933', '#534946'),
    add: [lamp(.164, 'left'), lamp(.846, 'left'), drain(.015), drain(.979),
      sash(.169, 1.15), sash(.292, 1.26), picture(.45, 2.47), sash(.773, 1.36), sash(.914, 1.06)],
    amend: f => f.kind === 'garage-door' ? { panel: 'flush', colour: white } : null,
  }],
]);

survey('Woodcrest', [-698.39, -89.84], [
  [310, [106, 107], { entry: [-685.02, -91.55, 1.511], fit: { outlineWalls: false, mailbox: false },
    add: [lamp(.628), lamp(.739), drain(.03), drain(.98)],
    amend: f => f.u === .26 ? { u: .281 } : f.kind === 'window' && f.w >= 1.35 ? { panes: [2, 2] } : null,
  }],
  [314, [105, 106], {
    add: [lamp(.703), lamp(.84), lamp(.553), drain(.979), drain(.013)],
    amend: f => f.kind !== 'garage-door' ? null : f.u < .69 ?
      { wallAt: [-718.28, -93.13], openDepth: 3.47, soffitDepth: .71 } : { panel: 'flush', colour: white },
  }],
]);
survey('Ridgecrest', [-364.66, -48.48], [
  [317, [97, 98], { keep: f => f.kind !== 'cladding' || f.face !== 'front',
    add: [lamp(.054), lamp(.28), drain(.019), drain(.974)],
    amend: f => f.kind === 'garage-door' ? { wallAt: [-381.99, -50.27], openDepth: 3.97, soffitDepth: .72 } : null,
  }],
  [326, [97, 100], {
    add: [drain(.017), drain(.969), lamp(.691)],
    amend: f => f.kind === 'window' && f.w > 2 ? { style: 'picture-group' } : null,
  }],
]);
survey('Meadowlane', [-508.15, 20.23], [
  [341, [101, 104], {
    add: [lamp(.652), lamp(.933), drain(.019), drain(.986)],
    amend: f => f.kind === 'garage-door' ? { wallAt: [-531.43, 35.58], openDepth: 4.67, soffitDepth: .65 } : null,
  }],
  [333, [101, 102], {
    add: [lamp(.661), lamp(.963), drain(.016), drain(.981)],
    amend: f => f.kind === 'garage-door' ? { colour: white, panel: 'flush' }
      : f.kind === 'window' && f.w > 3 ? { panes: [3, 1] } : null,
  }],
]);
survey('Timberlane', [-513.6, 102.85], [
  [349, [222, 225], {
    add: [lamp(.212, 'right'), lamp(.855, 'right'), drain(.021), drain(.987)],
    amend: f => f.kind === 'garage-door' ? { windows: 8, panels: [8, 4], colour: '#beb29a' }
      : f.kind === 'window' && f.w > 2 ? { style: 'picture-group' } : null,
    planting: [bed(.174, 6.7, .84, 5, red), bush(.15, 1.19, .92), ...row([.543, .67, .754], 1.54, .88)],
  }],
  [365, [223, 224], {
    add: [drain(.021), drain(.978), lamp(.336)],
    amend: f => f.kind === 'dormer' ? { projectingCasing: true, casingWidth: .059 } : null,
    planting: [bush(.139, 1.42, 1.2, '#36472c'), bed(.507, 5.18, 1.17, 5, red)],
  }],
]);

// Revisited outer blocks. Keep the original survey frame and roof parts.
// Walk endpoints are at the paved street edge, measured on the terrain.
const walk = (path, width = 1.04) => ({ path, material: 'concrete', widths: path.map(() => width) });
const plank = (a,b,height) => ({ kind:'board-fence', path:[a,b], colour:'#964732', height });
const wire = (a,b) => ({kind:'board-fence',finish:'woven-wire',path:[a,b],height:1.04,colour:'#a5a8a6'});
const dark = '#364038';
survey('Alexander', [1109.86,991.49], [
  [984742663,[567,568,570],{
    // Wide brick ranch. The dark opening between the picture lights is
    // a sheltered entry. There is no street-facing overhead garage door.
    style: { ...brick('#904e3b','#968979'), form:'ranch', storeys:1 },
    fit: { floor:236.83, foundation:{height:.41}, brickVariation:true },
    add: [sash(.091,1.58,dark,.94,1.2), sash(.255,1.45,dark,.93,1.2),
      picture(.514,2.36,.8,1.32), door(.631,cream,.54), lamp(.678),
      sash(.756,1.52,dark,.94,1.19), sash(.916,1.49,dark,.94,1.19),
      porch(.313,.692,1.86,'gable',2,{roofRise:1.36,roofTieIn:3.29,gableMaterial:'siding',gableColour:'#e5dfca'}),
      drain(.012),drain(.983),sash(.43,.91,null,.86,1.22,'right')],
    planting: [bed(.49,4.1,.78,5,blush,2.36)],
  }],
  [481742297,[568,569],{
    style: { ...siding('#dad8cd','#858078'), form:'ranch', storeys:1 },
    fit:{floor:237.96},
    add:[sash(.259,1.24),door(.527,'#695850'),lamp(.482),sash(.722,1.13),sash(.857,1.13),
      porch(.467,.586,1.09,'none',0),drain(.98),
      sash(.198,1.25,null,1.23,.69,'right'),sash(.639,1.2,null,1.23,.69,'right'),
      wire([1093.1,999.18],[1101.19,999.08]),wire([1101.19,999.08],[1100.98,988.16]),
      wire([1100.95,986.94],[1100.86,982.82]),wire([1100.86,982.82],[1093.5,982.9]),
      {kind:'yard-shrub',c:[1100.81,988.3],width:1.58,height:1.73,colour:'#53663d'}],
  }],
  [710037365,[569,570],{
    style:{ ...siding('#b8b4a4','#978878'), form:'ranch', storeys:1 },
    fit:{floor:238.21},
    add:[sash(.101,1.44,coal),sash(.263,1.34,coal),sash(.413,1.02,coal),
      door(.514,'#8f4436'),lamp(.471),garage(.828,5.19,cream),
      porch(.451,.578,1.58,'none',0,{colour:'#be9f7b',deckColour:cedar,railing:[0,1],
        railPattern:'open',skirt:'lattice',ramp:{side:'right',width:1.25,length:3.65}}),
      sash(.398,.91,null,.92,1.1,'left'),sash(.725,.91,null,.92,1.1,'left'),drain(.023)],
    planting:[bush(.106,1.42,.88),bush(.173,1,.67)],
    driveway:{material:'concrete',path:[[1106.4,964.7],[1101,964.9],[1091.75,965.06]],widths:[4.29,3.84,5.22]},
  }],
]);
survey('Monroe',[-136.01,1905.39],[
  [310177845,[308,309],{
    style:{ ...siding('#e8e7dc','#a5a59f'),form:'bungalow',roofMaterial:'metal' },
    fit:{floor:238.87,foundation:{height:.41,material:'brick',colour:'#805442'}},
    add:[sash(.115,.73,null,.93,1.08),sash(.396,.84,null,1.12,.86),lamp(.47),
      door(.547,'#4b4c57',.89),sash(.727,.72),sash(.839,.72),
      sash(.146,.76,null,.94,1.04,'right'),sash(.796,.66,null,1.14,.86,'right'),
      porch(.322,.65,1.43,'none',0,{deckColour:'#777784',colour:'#767684',skirt:'lattice',
        railing:[.455,1],ramp:{side:'front',at:.22,width:1.13,length:2.31}}),
      porch(.31,.947,.44,'gable',0,{roofOnly:true,roofRise:1.38,gableSiding:true,apron:.23}), drain(.019)],
    driveway:{material:'gravel',path:[[-138.8,1905.4],[-144.2,1905.53],[-157.6,1905.4],[-167.3,1905.65]],
      widths:[3.34,2.87,2.64,2.88]},
    entryWalk:walk([[-138.77,1914.1],[-142.05,1914.1]]),
  }],
  [277842414,[309,310],{
    style:{ ...siding('#c6c4a8','#737478'),form:'bungalow',roofMaterial:'metal' },
    fit:{floor:239.06,foundation:{height:.38}},
    add:[{...picture(.284,2.06,.81,1.24),shutters:coal},cladding(.418,.675,'wood','#795137',2.47),
      lamp(.449),door(.524,'#603f30'),porch(.477,.964,1.77,'gable',2,{
        roofRise:1.12,roofTieIn:2.15,gableColour:'#a9794a',gableMaterial:'wood',postColour:'#6f4e37',
        colour:'#6e513d',deckColour:'#7c6451',skirtColour:'#594432',stepAt:.19}),
      drain(.048),sash(.66,.81,null,.98,.95,'left')],
    planting:[bed(.454,1.67,.68,3,blush,2.18),bush(.356,.86,.64)],
    entryWalk:walk([[-138.81,1894.64],[-143.91,1896.05]],.92),
  }],
]);
survey('Ryan',[621.19,2221.19],[
  [203597851,[813,814,816],{
    style:{ ...siding('#929eac','#8f8478'), form:'ranch',storeys:1 },
    // Second Street side in views 3051, 3053 and 3055. The lower rear
    // gable returns behind the long red fence along the south boundary.
    fit:{floor:236.16,foundation:{height:.41},wallEaves:'split',parts:[
      {c:[636.29,2222.25],w:12.21,d:9.5,angle:.023,eave:2.86,ridge:4.19,datum:235.535,type:'hip',heading:'compass',continuous:true},
      {c:[643.89,2221.12],w:9.59,d:6.05,angle:.023,eave:2.86,ridge:4.04,datum:235.535,type:'gable',ridgeDir:1.594,heading:'compass',continuous:true},
    ]},
    add:[sash(.153,1.05,null,1.22,.68),sash(.378,1.08,null,1.22,.68),door(.548,'#584842',.75),lamp(.617),
      {...picture(.779,2.71,.66,1.27),shutters:dark},drain(.023),drain(.963),
      porch(.47,.654,1.38,'none',0),plank([628.43,2222.03],[628.46,2220.39],1.27),
      plank([628.33,2228.07],[628.41,2223.47],1.27),plank([649.73,2229.66],[628.33,2228.07],1.57),
      sash(.268,1.21,null,.86,1.15,'right'),sash(.743,.78,null,.96,1.08,'right'),drain(.635,'right')],
    entryWalk:walk([[624.83,2222.79],[631.35,2222.79]],1.17),
    planting:[bed(.277,4.16,1.31,7,'#cf99b2',2.39),...row([.123,.196,.361,.433,.636],.89,.79,'#526332',3.54),
      bush(.213,1.12,.85,'#628242',2.28),bush(.427,1.02,.69,olive,2.32),bed(.827,3.36,.59,4,blush,3.57)],
  }],
]);
survey('Virginia',[-1171,2345.3],[
  [1601560725,[690,691,692],{
    style:{ ...siding('#d7cfba','#716762'),form:'ranch',storeys:1 },
    fit:{floor:215.928,foundation:{height:.26}},
    add:[garage(.179,5.27,white),lamp(.358),sash(.415,.89,dark),
      door(.537,coal),porch(.471,.643,1.69,'shed',2,{roofRise:.36}),lamp(.586),
      sash(.742,1.57,dark),sash(.894,1.39,dark),drain(.021),drain(.975)],
    driveway:{material:'concrete',path:[[-1173.93,2351.22],[-1180.43,2350.32],[-1187.95,2349.19]],
      widths:[6.63,5.22,5.61]},
    planting:[bush(.353,1.46,.87),bush(.426,1.51,1.01,'#5f713d'),bush(.717,1.38,.71),bush(.796,1.72,.89,'#64713b'),bush(.908,1.89,1.07)],
  }],
]);
survey('Highland',[-770.89,1705.04],[
  [85223066,[607,608],{
    style:{ ...siding('#e3e1d8','#696760'), form:'ranch' },
    add:[sash(.21,.76,coal,.94,1.13),sash(.5,.6,null,1.31,.74),sash(.79,.76,coal,.94,1.13),
      door(.625,cream,.73,'right'),porch(.547,.703,1.38,'none',0,{face:'right'}),
      lamp(.677,'right'),sash(.218,1.17,coal,.92,1.17,'right'),sash(.864,.91,coal,.93,1.09,'right')], fit: { parts: [
      { c: [-749.94, 1712.51], w: 8.1, d: 14.1, angle: -3.14, datum: 224.45, eave: 2.85, ridge: 4.65, type: 'gable', ridgeDir: -1.569, heading: 'compass', continuous: true } ] }, outline: [[-743.18, 1708.88], [-743.19, 1716.18], [-756.69, 1716.15], [-756.68, 1708.85]],
  }],
]);
survey('Northwood Terrace',[-1191.3,1218.69],[
  [73543576,[735,736],{
    style:{ ...siding('#e2dbc0','#776b60'),form:'ranch',storeys:1 },
    add:[sash(.189,1.16,coal),sash(.391,1.1,coal),{...picture(.73,2.26,.89,1.31),shutters:coal},drain(.97),
      door(.683,'#534636',.62,'left'),porch(.585,.781,1.29,'shed',2,{face:'left'}),lamp(.752,'left'),
      sash(.227,.91,coal,.91,1.16,'left'),
      { kind: 'gable-vent', face: 'front', u: .5, y: 3.9, w: .4, h: .4, colour: '#e2dbc0', gable: true }],
    planting:[...row([.076,.211,.385,.61,.752,.91],1.34,.84,'#506330'),bed(.715,3.79,.87,5,blush,1.59)], fit: { parts: [{c: [-1212.62, 1220.13], w: 9, d: 7.2, angle: -0.0078, datum: 225.87, eave: 3.7, ridge: 5.75, type: 'gable', ridgeDir: 1.563, heading: 'compass', continuous: true}, {c: [-1205.92, 1220.07], w: 9, d: 6.6, angle: -0.0078, datum: 225.87, eave: 2.95, ridge: 4.8, type: 'gable', ridgeDir: 1.563, heading: 'compass', continuous: true}] },
  }],
]);

export function neighborhoodPhotoFit(b) {
  const survey = homes.get(b.id);
  if (!survey || b.kind !== 'house' || !b.roofParts?.length || b.fit?.streetReference) return b;
  return applyStreetFit(b, survey);
}

// A street fit needs its camera within 39 m of the outline. Big-lot
// commercial, industrial, civic, church and school buildings seen across a
// parking lot may opt in to a longer reach with streetReference.maxDistance,
// up to 75 m; any other kind or value keeps the 39 m default.
const LONG_REACH_KINDS = new Set(['commercial', 'industrial', 'civic', 'church', 'school']);
export function streetFitReach(b, streetReference) {
  const m = streetReference?.maxDistance;
  return LONG_REACH_KINDS.has(b?.kind) && Number.isFinite(m) && m > 39 && m <= 75 ? m : 39;
}

export function applyStreetFit(b, survey, reach = streetFitReach(b, survey.streetReference)) {
  const { streetReference, planting, style, add = [], amend, keep = () => true } = survey;
  const [x, z] = streetReference.camera;
  if (!b.poly?.some(([a, c]) => Math.hypot(a - x, c - z) < reach)) return b;
  if (survey.turnWalk && b.entryWalks?.[1]?.path?.length !== 5) return b;
  const existing = (b.fit?.features ?? []).filter(keep);
  const features = [...existing, ...add].map(f => {
    if (f.kind === 'wall-light') return { ...f, kind: 'lantern' };
    const detail = f.kind === 'window' ? { projectingCasing: true, casingWidth: .064 }
      : f.kind === 'door' && f.glazedPanel === undefined && !f.glass ? { glazedPanel: { sill: f.lites ? .89 : .4, tint: .26 } }
      : f.kind === 'porch' && f.roof === 'shed' ? { soffit: true } : null;
    return { ...f, ...detail, ...amend?.(f) };
  });
  const reset = style ? { wall2: null, garage: { type: 'none', doors: 0 }, shutters: null, details: [], porch: 'none', shrubs: 'none',
    chimney: 'none', bay: 'none', frontGable: false, dormers: { count: 0 } } : null;
  return {
    ...b,
    ...(survey.turnWalk ? { entryWalks: b.entryWalks.map((walk, i) => i === 1 ?
      { ...walk, path: [...walk.path.slice(0, 3), ...survey.turnWalk] } : walk) } : {}),
    ...(survey.driveway && !b.driveway && !b.driveways?.length ? { driveway: survey.driveway } : {}),
    ...(survey.entryWalk && !b.entryWalk && !b.entryWalks ? { entryWalk: survey.entryWalk } : {}),
    ...(survey.entry ? { door: survey.entry } : {}),
    // The enclosed walls, where the mapped outline also covers an open porch.
    ...(survey.outline ? { poly: survey.outline } : {}),
    style: { ...b.style, ...reset, ...style, source: 'seen' },
    fit: { outlineWalls: true, closeHipSoffits: true, ...b.fit, ...survey.fit, openings: 'full',
      features, planting: planting ?? b.fit?.planting, streetReference },
  };
}
