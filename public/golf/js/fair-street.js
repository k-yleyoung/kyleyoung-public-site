// Fair Street, Chillicothe Street References. Use the road-facing photos
// to complete the aerial outlines and retain previously measured approaches.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { boards, stack } from './photo-kit.js';
import { sections } from './photo-kit.js';

const { brick, siding, sash, picture, door, porch, garage, drain, lamp,
  cladding, bush, bed, row, cream, white, coal } = frontage;
const survey = (x, z, ...views) => ({ street: 'North Fair Street', camera: [x, z], views });
const concrete = (path, widths) => ({ path, widths, material: 'concrete' });
const gable = (a, b, rise, colour, material = 'siding') => porch(a, b, .52, 'gable', 0, {
  roofRise: rise, roofOnly: true, gableFill: true, gableMaterial: material, gableColour: colour,
});
const darkSash = (u, w, face) => ({ ...sash(u, w, null, .89, 1.28, face), frame: '#302f2c', panes: [1, 1] });
const sand = '#a38d72';
const stone = '#978773';
const lots = new Map([
  // White farmhouse, charcoal shingles, timber portico and carriage door.
  // The two cross gables face the road, with a hip over the north return.
  [72408345, {
    anchor: [-349.07, -569.69],
    streetReference: survey(-330.45, -533.23, 3482, 3479),
    style: siding('#edece5', '#37383d', '#f5f3ed'),
    fit: { surveyedRoofOutline: true, parts: [
      { c: [-353.21, -563.26], w: 16.94, d: 17.85, angle: 3.089, type: 'hip', heading: 'compass',
        ridgeDir: 3.089, eave: 3.11, ridge: 6.46, datum: 226.356 },
      { c: [-355.49, -554.69], w: 20.71, d: 9.18, angle: 1.519, type: 'gable',
        ridgeDir: 1.519, eave: 3.14, ridge: 6.15, datum: 226.356 },
      { c: [-352.5, -565.32], w: 17.91, d: 8.55, angle: 1.519, type: 'gable', continuous: true, ridgeAt: [-352.5, -565.32],
        ridgeDir: 1.519, eave: 3.23, ridge: 6.69, datum: 226.356 },
    ] },
    driveway: concrete([[-333.09, -555], [-336.83, -555.28], [-341.17, -555.61], [-344.91, -555.74]],
      [6.92, 5.65, 6.08, 6.16]),
    entryWalk: concrete([[-342.56, -558.4], [-341.74, -560.25], [-341.55, -562.7], [-342.6, -565.51]],
      [1.38, 1.29, 1.25, 1.28]),
    add: [
      { ...garage(.228, 5.34, '#a66b42'), panels: [8, 4] }, lamp(.075), lamp(.381),
      door(.726, '#835937'), darkSash(.608, 1.16), darkSash(.846, .91),
      porch(.553, .884, 1.86, 'gable', 3, { colour: '#9b653d', roofRise: 1.39,
        braces: true, postTrim: false, gableFill: true, gableColour: '#975e36', gableMaterial: 'wood' }),
      ...[.224, .735].map(u => ({ ...darkSash(u, .63, 'front'), y: 3.58, h: 1.04, gable: true })),
      ...[.123, .451, .879].map(u => darkSash(u, .65, 'left')),
      ...[.098, .344, .589, .744].map(u => darkSash(u, .81, 'right')),
      drain(.014), drain(.437), drain(.909),
      { kind: 'yard-ac', c: [-355.21, -549.31] },
    ],
  }],
  // Arcadia's west approach. The open double bay sits next to a narrower
  // cream door. The ashlar repeats on the small arched bedroom gable.
  [219, {
    anchor: [-366, -478.3],
    streetReference: survey(-328.61, -473.73, 3490, 3487),
    style: { ...siding('#ccd7d8', '#8b7b67'), form: 'ranch', storeys: 1 },
    add: [
      cladding(.17, .212, 'stone', sand, 3.54), cladding(.42, .473, 'stone', sand, 3.54),
      cladding(.211, .421, 'stone', sand, 3.54, 2.04), cladding(.733, .989, 'stone', sand, 3.97),
      garage(.093, 2.84, cream), { ...garage(.316, 5.26, '#b9a98d', 'front', 2.75), wallAt: [-347.34, -479.82] },
      gable(.17, .473, 2.02, sand, 'stone'), gable(.733, .989, 1.7, sand, 'stone'),
      door(.528, '#dfdfd5'), sash(.65, 1.32), { ...sash(.855, 1.78), style: 'arched', archRise: .34 },
      porch(.49, .696, 1.22, 'none', 2, { railing: [.445, .96] }),
      sash(.252, .85, null, 1.39, .83, 'right'), sash(.536, .95, null, 1.19, 1.08, 'right'),
      drain(.012), drain(.474), drain(.991), lamp(.182), lamp(.466), lamp(.565),
    ],
    planting: [bed(.658, 4.6, 1.53, 8, '#c17975', 2.26),
      bush(.723, .99, 1.51, '#38502c', 2.13), bush(.813, 1.67, 1.44, '#3f542f', 1.2),
      bush(.897, 2.33, 1.8, '#394528', 1.48), bush(.953, 1.46, .81, '#59602d', 2.28)],
  }],
  // Stepped garage front with two windowed leaves and stone skirting.
  [73901461, {
    anchor: [-359.87, -437.02],
    streetReference: survey(-328.29, -413.73, 3495, 3492),
    style: siding('#efece2', '#656569', white),
    fit: { surveyedRoofOutline: true, parts: [
      { c: [-352.81, -427.18], w: 19.07, d: 14.46, angle: .021, type: 'hip',
        ridgeDir: .021, eave: 2.98, ridge: 5.96, datum: 232.206 },
      { c: [-352.0, -423.28], w: 20.72, d: 11.21, angle: 1.592, type: 'gable',
        ridgeDir: 1.592, eave: 3.06, ridge: 5.98, datum: 232.206 },
    ] },
    entry: [-345.1, -430.18, -1.55],
    driveway: concrete([[-331.28, -422.5], [-334.23, -422.78], [-338.38, -423.18], [-341.42, -423.18]],
      [9.29, 8.71, 8.87, 9.12]),
    entryWalk: concrete([[-339.52, -427.29], [-340.11, -429.14], [-341.54, -430.05], [-344.74, -430.22]],
      [1.22, 1.29, 1.28, 1.24]),
    add: [
      cladding(0, 1, 'stone', stone, .88), { ...cladding(.008, .975, 'stone', stone, .86), face: 'left' },
      { ...garage(.162, 3.45, white), windows: 5 }, { ...garage(.43, 4.42, white), windows: 6 },
      gable(.283, .567, 1.68, white),
      door(.669, '#6d6257'), sash(.836, .84), sash(.911, .79),
      porch(.626, .802, 1.75, 'gable', 2, { colour: white, roofRise: 1.03, postWidth: .15, gableFill: true }),
      sash(.289, .81, null, .92, 1.12, 'left'), sash(.658, .6, null, 1.05, .94, 'left'),
      lamp(.045), lamp(.279), lamp(.563), lamp(.718), drain(.009), drain(.584), drain(.991),
    ],
    planting: [bed(.881, 3.74, .96, 4, '#b78880'), bush(.843, .44, .49), bush(.934, .54, .48)],
  }],
  [192, {
    anchor: [-300, -568.8],
    streetReference: survey(-330.86, -562.65, 3480),
    style: brick('#a37652', '#686560', white),
    amend: f => f.kind === 'window' ? { shutters: '#28374b', h: 1.33, w: f.u > .5 ? 2.29 : .94 }
      : f.kind === 'cladding' ? { y0: .22, colour: white } : null,
    add: [porch(.381, .542, 1.28, 'none', 0, { railing: [.59, .96], stepRails: true }),
      drain(.01), drain(.982), lamp(.505), lamp(.763)],
    planting: [bush(.085, 1.98, 1.31, '#34422c', 1.26), bush(.259, 2.1, 1.28, '#384427', 1.21),
      { kind: 'flagpole', u: .015, out: 8.91, h: 6.3 },
      bed(.63, 1.74, 1.37, 5, '#cd966e', 8.1), bush(.63, .95, .93, '#596132', 8.1)],
  }],
  [203, {
    anchor: [-300.2, -540.2],
    streetReference: survey(-330.45, -533.23, 3481, 3484),
    style: siding('#dfd7bc', '#716654', '#c9bf9c'),
    amend: f => f.kind === 'window' ? { shutters: '#b7aa82', frame: '#ede6d5' }
      : f.kind === 'door' && f.face === 'front' ? { colour: '#232f40' } : null,
    add: [cladding(0, .503, 'brick', '#a37a58', 2.56), cladding(.504, 1, 'brick', '#855b46', 2.56),
      lamp(.315), lamp(.531), drain(.012), drain(.989)],
    planting: [bed(.739, 6.12, .94, 7, '#b28394'), bush(.788, .76, .46), bush(.879, .72, .45)],
  }],
  // Two tuck-under bays, with stepped masonry cheeks on the sloping apron.
  [210, {
    anchor: [-310, -489.7],
    streetReference: survey(-329.92, -503.59, 3485, 3486),
    style: siding('#dacbaf', '#947251', '#e6dcc4'),
    fit: { floor: 232.27, foundation: { height: 1.16, material: 'concrete', colour: '#958779' },
      parts: [{ c: [-305, -498], w: 16.5, d: 10.1, angle: 3.129, ridgeDir: 3.129,
        datum: 231.221, eave: 3.51, ridge: 5.31, type: 'hip' }] },
    entry: [-310.9, -496.79, 1.558],
    add: [
      ...[.141, .336].map(u => ({ ...garage(u, 2.68, '#714d36'), windows: 3, sill: 230.07 })),
      ...[.135, .38, .69, .889].map(u => sash(u, 1.02, '#713a37', .65, 1.51)),
      door(.573, '#413932'), lamp(.627), drain(.009), drain(.985),
      porch(.504, .627, 1.4, 'none', 0, { railing: [.06, .91], stepSide: 'right', stepRailColour: white }),
      // The right-hand wall ends early to leave the turn to the front walk open.
      ...[[-505.94, .055, 2.76], [-498.68, -.085, 2.04]].flatMap(([z, slope, length]) => [0, 1, 2].map(i => {
        const x = -319.61 + i * length, y = z + i * slope;
        return { kind: 'site-wall', material: 'stone', colour: '#817561', height: .26 + .145 * i, nearOnly: true,
          poly: [[x, y], [x + length, y + slope], [x + length, y + slope + .27], [x, y + .27]] };
      })),
    ],
    planting: [bush(.785, 2.38, .98, '#38422b', 1.42), bush(.916, 2.16, 1.17, '#33432c', 1.34)],
  }],
  [224, {
    anchor: [-312.2, -477.1],
    streetReference: survey(-328.61, -473.73, 3488, 3485),
    style: siding('#cbbc9d', '#796653', '#e1d6b8'),
    amend: f => f.kind === 'window' && f.u === .72 ? { w: 2.53, frame: '#4d342a', panes: [3, 1] } : null,
    add: [drain(.023), drain(.985), lamp(.393), lamp(.303)],
  }],
  [236, {
    anchor: [-301.4, -443.4],
    streetReference: survey(-328.29, -413.73, 3494, 3488),
    style: siding('#999990', '#595657', '#4d443c'),
    amend: f => f.kind === 'chimney' ? { w: 1.08, d: .84, colour: '#916450' }
      : f.kind === 'garage-door' ? { colour: '#37312e' } : null,
    add: [lamp(.535), drain(.018), drain(.987), drain(.962, 'right')],
    planting: [bed(.337, 6.17, 1.3, 8, '#d98aaa', 1.79), ...row([.16, .268, .368, .461], 1.38, .78, '#3f5529', 1.71),
      ...row([.778, .902, .987], 1.58, .72, '#39512b', 1.12),
      ...row([.115, .288, .483], 1.32, .83, '#49652c').map(p => ({ ...p, face: 'right' }))],
  }],
  // Raised cream ranch with dark shutters on the north return.
  [249, {
    anchor: [-311.4, -385.3],
    streetReference: survey(-328.29, -413.73, 3493),
    style: siding('#e7e0cd', '#776555', '#e8e4d8'),
    fit: { floor: 235.54, foundation: { height: .65, material: 'concrete', colour: '#ada693' }, parts: sections(3.1262, 235.54, [-306.37, -377.13, 16.5, 9.8, 2.4, 4.5, 'hip']) },
    entry: [-311.8, -375.44, 1.555],
    entryWalk: concrete([[-314.85, -379.08], [-314, -378.4], [-313.1, -377.2], [-312.3, -376], [-311.8, -375.5]], [1.11, 1.06, 1.06, 1.15, 1.17]),
    add: [garage(.164, 2.65, cream), garage(.345, 2.65, cream), sash(.156, .98, '#493830'), sash(.395, .93, '#493830'),
      { ...picture(.797, 2.5), shutters: '#493830' }, { ...door(.597, '#665039'), floorOffset: -.8 }, lamp(.555),
      sash(.19, 1.01, '#493830', .9, 1.13, 'left'), sash(.785, .98, '#493830', .87, 1.19, 'left'),
      drain(.012), drain(.984), { kind: 'yard-ac', c: [-305.8, -386.32] },
      boards('front', 0, 1, -2.4, .1, '#e7e0cd'), boards('right', .03, .24, -1.2, 2.4, '#8a5a45', 'brick'), stack([-309.17, -370.13], 235, 4.3, '#8a5a45', 1.6, .7)],
    planting: [bush(.025, 2.35, 1.94, '#673d40', 1.64)],
  }],
  [258, {
    anchor: [-311, -351.1],
    streetReference: survey(-329.67, -353.98, 3497, 3493, 3500),
    style: { ...siding('#e6e3d9', '#70645a'), wall: 'stone', wallColour: '#957c68' },
    amend: f => f.kind === 'porch' ? { railing: [.08, .49], colour: '#383738', stepRailColour: '#383738' } : null,
    add: [lamp(.59), drain(.015), drain(.987), drain(.98, 'left')],
  }],
  [266, {
    anchor: [-301.1, -327.1],
    streetReference: survey(-328.8, -322.97, 3498, 3500, 3501),
    style: brick('#a18467', '#755b4b', cream),
    amend: f => f.kind === 'garage-door' && f.u === .13 ? { wallAt: [-311.19, -324.25], openDepth: 3.56 }
      : f.kind === 'window' && !f.face ? { shutters: coal } : null,
    add: [sash(.411, 1.41, coal, .75, 1.32), sash(.275, .93, null, .93, .9, 'right'),
      lamp(.036), lamp(.565), drain(.986),
      { kind: 'chimney', pos: [-306.24, -318.13], material: 'brick', colour: '#876750',
        w: .84, d: .8, height: 6.47, datum: 236.37 }],
  }],
  [270, {
    anchor: [-366.6, -297],
    streetReference: survey(-328.8, -322.97, 3499, 3306),
    style: siding('#d8d9d2', '#77736e', white),
    add: [drain(.012), drain(.493), drain(.989), lamp(.255), lamp(.717),
      sash(.299, .76, null, 1.19, .88, 'right'),
      sash(.381, .84, null, 1.19, .97, 'left'), sash(.624, .81, null, 1.19, .97, 'left')],
  }],
  // The two short approaches meet a semicircular drive. The brick centre
  // is flanked by matching side entrances beneath a single gabled roof.
  [102, {
    anchor: [-294.6, -854.7],
    streetReference: survey(-333.68, -863.93, 3553, 3554, 3557),
    style: { ...siding('#d8ccb7', '#766d5d', cream), form: 'ranch' },
    fit: { floor: 234.91 },
    add: [cladding(.238, .781, 'brick', '#976844', 3.14),
      sash(.103, 1.48, null, 1.05, .82), door(.204, '#583924'),
      sash(.361, 1.1, coal, .83, 1.26), sash(.647, 1.19, coal, .83, 1.26),
      door(.793, '#583924'), sash(.905, 1.45, null, 1.06, .85),
      drain(.017), drain(.982), lamp(.249), lamp(.752)],
    planting: [bush(.965, 1.31, .77, '#41592e'), bush(.926, 1.05, .51, '#6a803e', 1.4)],
    secondWalk: concrete([[-317.25, -869.5], [-314.57, -869.82], [-311.14, -869.95], [-307.46, -869.98]],
      [1.09, 1, .95, 1.06]),
  }],
  [93, {
    anchor: [-307, -903.8],
    streetReference: survey(-334.39, -893.71, 3558, 3554),
    style: siding('#e6e4d8', '#787568', white),
    add: [picture(.266, 2.61), door(.568, '#65786c'), sash(.759, 1.33, '#435041'),
      porch(.417, .676, 1.1, 'shed', 2, { colour: cream }), lamp(.509),
      drain(.015), drain(.982), sash(.323, 1.46, null, .89, 1.18, 'right')],
    planting: [bed(.699, 2.9, .97, 5, '#da9458', 1.93), bush(.775, .93, .68, '#5c672a')],
  }],
  [81, {
    anchor: [-307.8, -931.8],
    streetReference: survey(-333.62, -923.68, 3559, 3566),
    style: siding('#dbcf9c', '#736759', cream),
    add: [sash(.14, 1.21, '#4d4936'), sash(.292, 1.02, '#4d4936'),
      door(.429, '#303633'), sash(.584, 1.46, '#4d4936'), garage(.783, 4.82, '#e7dfca'),
      porch(.363, .512, 1.46, 'shed', 2, { railing: [.6, .993], colour: '#625a47' }),
      lamp(.494), lamp(.922), drain(.018), drain(.981), sash(.502, 1.14, null, .79, 1.06, 'left')],
    planting: [bed(.152, 5.12, .94, 6, '#9f7f9b'), ...row([.076, .161, .239], 1.28, .74, '#587134')],
  }],
  [71, {
    anchor: [-297.8, -961],
    streetReference: survey(-332.67, -963.87, 3566, 3562, 3571),
    style: siding('#e5e5d8', '#787366', white),
    add: [sash(.148, 1.13), sash(.346, 1.22), sash(.512, 1.02), door(.73, '#694433'),
      sash(.857, .92), lamp(.786), drain(.012), drain(.982),
      sash(.251, .87, null, .98, 1.16, 'left'), sash(.712, .87, null, .98, 1.16, 'left'),
      porch(.643, .818, 1.2, 'shed', 2, { colour: cream })],
    entryWalk: concrete([[-311.44, -944.99], [-311.46, -947.42], [-310.47, -949.66], [-308.76, -950.16]],
      [1.12, 1.06, 1.11, 1.16]),
  }],
  [59, {
    anchor: [-299.7, -995],
    streetReference: survey(-333.44, -993.9, 3569, 3571),
    style: siding('#eeeee7', '#767366', white),
    amend: f => f.kind === 'garage-door' ? { colour: '#e4e3da' }
      : f.kind === 'door' ? { colour: '#e0e0d3', glazedPanel: { sill: .77, tint: .22 } } : null,
    add: [lamp(.447), drain(.018), drain(.983), porch(.44, .54, .78, 'none', 0)],
    planting: [...row([.701, .769, .836, .905, .971], 1.54, .86, '#354b24', 1.04)],
  }],
  [48, {
    anchor: [-296.5, -1014.9],
    streetReference: survey(-333.55, -1023.4, 3572, 3573),
    style: siding('#d1c2a4', '#746656', '#e4d2ab'),
    add: [garage(.124, 3.57, '#dccaa9'), picture(.355, 2.35), door(.604, '#473831'),
      sash(.834, 1.68, '#493e32'), porch(.525, .688, 1.44, 'gable', 2, { colour: '#70543d',
        postWidth: .155, roofRise: .94, gableFill: true, gableColour: '#d1c2a4', railing: [.66, .981] }),
      lamp(.243), lamp(.548), drain(.014), drain(.969)],
    planting: [{ kind: 'hedge', u: .356, w: 3.71, h: 1.13, colour: '#445123', out: 1.24 },
      bed(.453, 2.61, .93, 4, '#c98582', 1.83), bush(.907, 1.42, .78, '#5d6f35')],
    entryWalk: concrete([[-315.61, -1016.8], [-315.49, -1013.55], [-315.44, -1010.63], [-313.15, -1008.94]],
      [1.17, 1.1, 1.15, 1.16]),
  }],
]);

export function fitFairStreet(course) {
  if (!course?.buildings) return;
  course.buildings = course.buildings.map(b => {
    const spec = lots.get(b.id);
    if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.roofParts?.length ||
        b.poly?.[0]?.[0] !== spec.anchor[0] || b.poly[0][1] !== spec.anchor[1]) return b;
    const fitted = applyStreetFit(b, spec);
    if (fitted === b) return b;
    // Arc the walks around two existing mature trunks. On the paired
    // entrances, branch from opposite arms of the horseshoe drive.
    if (b.id === 102 && b.entryWalk?.path?.[2]?.[0] === -310.25 && !b.entryWalks?.length) {
      fitted.entryWalk = concrete([b.entryWalk.path[0], [-313.38, -860.23], [-311.66, -859.09],
        [-310.18, -858.76], b.entryWalk.path.at(-1)], [1, .94, .97, .96, 1.12]);
      fitted.entryWalks = [fitted.entryWalk, spec.secondWalk];
    }
    if (b.id === 93 && b.entryWalk?.path?.[2]?.[0] === -312.8) {
      fitted.entryWalk = concrete([...b.entryWalk.path.slice(0, 2), [-312.94, -893.94], [-309.62, -894.03],
        [-308.25, -894.56], b.entryWalk.path.at(-1)], [1.08, .96, .98, .98, 1.04, 1.14]);
    }
    // Two mapped paths cut through the garage returns. Follow the outside
    // corners en route to the surveyed doorstep and preserve the door end.
    if (b.id === 219 && b.driveway?.path?.[0]?.[0] === -333.19 && b.entryWalk?.path?.length === 4) {
      fitted.driveway = { ...b.driveway, path: [[-332.79, -476.48], ...b.driveway.path.slice(1)] };
      fitted.entryWalk = concrete([[-345.45, -481.62], [-345.85, -484.17], [-347.52, -485.45],
        [-351.12, -485.25], b.entryWalk.path.at(-1)], [1.22, 1.14, 1.09, 1.08, 1.21]);
    }
    if (b.id === 270 && b.entryWalk?.path?.[1]?.[0] === -347.68) {
      fitted.entryWalk = { ...b.entryWalk, path: [[-344.96, -292.72], [-345.38, -295.19], ...b.entryWalk.path.slice(2)] };
    }
    return fitted;
  });
}
