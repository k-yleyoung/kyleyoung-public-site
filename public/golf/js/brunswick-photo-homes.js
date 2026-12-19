// Brunswick and Second street photographs. Dimensions in map metres.
// Keep registered outlines and scan samples. The two small garages lack
// footprints: their back walls, and other hidden elevations, are inferred.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, sash, picture, door, lamp, drain, porch, garage, cladding, bed, bush, siding } = frontage;
const blue = '#344f70';
const grey = '#7d7c73';
const olive = '#786b52';
const strip = (path, width = 1.08, material = 'concrete') =>
  ({ path, widths: Array.isArray(width) ? width : path.map(() => width), material });
const base = (height, floor, colour = '#a7a496') =>
  ({ floor, foundation: { height, colour, material: 'concrete' } });
const wing = (c, w, d, angle, eave, ridge, datum, ridgeDir = angle, type = 'gable') =>
  ({ c, w, d, angle, type, heading: 'compass', continuous: true, eave, ridge, datum, ridgeDir });
const vent = (face, u, y, w = .44, h = .38, colour = '#797871') =>
  ({ kind: 'gable-vent', shape: 'rect', face, u, y, w, h, colour });
const meter = (face,u) => ({ kind:'service-meter', face, u });
const homes = new Map();
function survey(id, camera, views, spec, street = '2nd Street') {
  homes.set(id, { ...spec, streetReference: { camera, views, street } });
}

// 3033–35. Two landings above an exposed foundation. The short north
// addition has a low, nearly level roof, below the long shingled ridge.
const rail = { railing: [0,1], colour: white, stepRailColour: white, deckColour: '#976648' };
survey(94935716, [808.72,2173.1], [3033,3035,3038], {
  style: { ...siding('#e5e6dc','#98948d'), roof: 'gable' },
  fit: { ...base(.77,229.96), blankFaces: ['right'], parts: [
    wing([823.36,2188.63],15.79,8.96,.002,3.57,5.98,229.07),
    wing([822.02,2178.5],4.46,6.2,.002,3.23,3.23,229.07,0,'flat'),
  ] },
  add: [drain(.009), drain(.219), drain(.318), drain(.989),
    sash(.065,.79,null,1.06,.85), sash(.163,.8,null,1.24,.88),
    sash(.385,1.49,null,1.11,1.02), sash(.576,1.57,null,.83,1.36), sash(.751,1.56,null,.81,1.34),
    door(.893,white,.9), { ...lamp(.935), y: 2.05 }, meter('right',.156),
    porch(.837,.953,1.34,'none',0,{ ...rail, stepSide:'left' }),
    door(.51,white,.83,'left'), sash(.879,.76,null,1.11,.8,'left'),
    porch(.342,.664,1.46,'none',0,{ ...rail, face:'left', railing:true }),
    sash(.14,1.08,null,.91,1.1,'back'), sash(.465,.91,null,1.13,.84,'back'),
    sash(.688,1.21,null,.88,1.25,'back')],
  driveway: strip([[811.03,2170.15],[816.23,2170.17],[823.28,2171.33]], [3.16,3.12,3.35]),
  entryWalk: strip([[823.12,2171.34],[823.44,2173.47]]),
  trees: [[814.32,2191.01,2.37,1.07,1.17,.85,31,.7], [835.27,2194.48,3.92,1.68,1.83,1.3,106,.92]],
  lawn: [811.52,2173.36,818.24,2203.97,1.15],
}, 'Brunswick Street');

// The house south of it has a pair of high narrow north windows, a
// weathered white base, dark shutters and a plum shrub beside the porch.
survey(214963749, [808.97,2202.16], [3034,3033,3038], {
  style: siding('#ddded4','#a29d8e',cream),
  fit: { ...base(.69,230.17,'#d7d7cc'), blankFaces: ['right'] },
  add: [sash(.147,1.72,'#35423c',.83,1.32), sash(.394,1.53,'#35423c',.85,1.28),
    sash(.638,1.33,null,.86,1.29), door(.819,'#8b866c',.73), lamp(.881), drain(.01), drain(.982),
    porch(.721,.959,1.49,'shed',2,{ railing:true, colour:'#917458', postWidth:.107, stepAt:.46,
      eaveDrop:.44, roofRise:.36, deckColour:'#92775f', skirtColour:'#775f49' }),
    sash(.317,.8,null,.88,1.25,'left'), sash(.64,.79,null,.88,1.25,'left'), vent('left',.52,3.55), meter('left',.873),
    sash(.218,1.14,null,.88,1.22,'back'), sash(.536,.91,null,1.05,.97,'back'),
    sash(.831,1.42,null,.88,1.22,'back')],
  driveway: strip([[812.48,2226.61],[817.67,2226.68],[822.98,2226.23]], [3.64,3.52,3.47]),
  entryWalk: strip([[816.55,2226.65],[816.94,2220.66],[817.45,2220.66]]),
  planting: [bush(.11,2.19,2.06,'#5d4153',1.51), bush(.23,1.47,1.36,'#526139'),
    bush(.512,1.98,1.32,'#3c532e',1.43)],
  trees: [[814.46,2209.38,4.83,2.4,2.67,2.01,64,1.21],
    [833.14,2222.1,3.24,1.38,1.54,1.26,53,.66]],
  // In 3038 the end of the pasture fence leaves a break beyond the drive.
  details: [{ type:'brunswick-detail', kind:'wire-fence', x:841.75, z:2228.31,
    path:[[836.64,2228.46],[841.75,2228.31],[846.87,2228.32]] }],
  remove: [[825.5,2224.5,4.997,2]],
}, 'Brunswick Street');

// 3036 and 3040. The sunroom across the north gable has a dark strip
// where its shallow brown roof meets the pale siding. Recessed west wing,
// picture windows, brick flue and a plain path through the grass.
survey(669446751, [809.77,2231.96], [3036,3040], {
  style: siding('#d8d8cd','#777469','#dad9c9'),
  fit: { ...base(.23,230.49), parts: [
    wing([791.6,2253.38],8.54,9.44,3.135,3.09,4.84,230.25),
    { ...wing([791.87,2247.77],8.97,3.25,1.57,2.45,2.89,230.25,1.57,'shed'),
      eaves:[2.89,2.45], roofColour:'#907860' },
    wing([785.06,2251.94],4.57,4.49,3.135,2.31,2.62,230.25),
  ] },
  add: [sash(.123,1.37,null,.71,1.17), sash(.254,1.28,null,.71,1.17), door(.368,'#4f5148',.38),
    sash(.47,.93,null,.89,1.08), drain(.025), drain(.641),
    sash(.833,1.09,null,.88,1.09), sash(.139,.96,null,.87,1.09,'left'),
    sash(.341,.83,null,.76,1.22,'left'), sash(.759,1.12,null,.74,1.31,'left'),
    sash(.547,1,null,.82,1.22,'right'), sash(.497,1.21,null,.92,1.08,'back'),
    { kind:'chimney', pos:[791.21,2252.31], datum:230.25, height:5.68, w:.63, d:.51,
      colour:'#905040', material:'brick', capColour:'#b66d4e' }],
  planting: [bush(.573,1.75,1.09,'#657a31',1.19), bush(.653,1.37,.69,'#45622e',1.15)],
  entryWalk: strip([[789.76,2240.97],[790.3,2243.42],[791.45,2245.93]],.92),
  // 3036 and 3040. The spare faces north, with the raised fifth-wheel
  // overhang at the south end. The blind side is interpolated.
  details: [{ type:'brunswick-detail', kind:'parked-trailer', x:799.85, z:2251.37,
    heading:Math.PI-.032, length:8.32, width:2.44, height:3.03 }],
  remove:[[797.5,2250.5,4.812,3]],
});

// 3041. The red house has a white block skirt, two shuttered window
// groups and lattice below the porch. Keep the metal carport open, with
// the paired supports clear of the gravel tire paths.
survey(832715603, [777.24,2236.3], [3041,3037,3045], {
  style: { ...siding('#b26250','#a49d90',white), roof:'gable' },
  fit: { floor:231.79, foundation:{ height:.82, material:'block', colour:'#e2dbce' },
    parts: [wing([769.68,2213.79],6.85,4.57,1.715,3.17,4.65,231.03,.144),
      wing([778.99,2216.62],12.19,7.46,1.715,3.11,4.53,231.03)] },
  add: [sash(.171,2.12,white,.76,1.22), vent('front',.173,3.11,1.16,.42),
    door(.458,'#494844',.69), { ...picture(.678,2.79,.75,1.26), shutters:white },
    porch(.383,.795,1.76,'none',0,{ railing:true, stepAt:.19, colour:'#b4a286', deckColour:'#997a5a',
      skirt:'lattice', stepRails:true, treadWidth:1.15 }),
    porch(.795,.943,1.76,'none',0,{ railing:[0,1], stepSide:'right', colour:'#b4a286',
      skirt:'lattice', deckColour:'#997a5a' }),
    drain(.016), drain(.981), sash(.334,.94,null,.91,1.19,'left'),
    sash(.318,1.12,null,.86,1.22,'right'), door(.716,'#ddd6c6',.67,'right'),
    sash(.193,1.01,null,.84,1.22,'back'), sash(.52,.9,null,1.03,.93,'back'), sash(.808,1.18,null,.87,1.08,'back'),
    { kind:'awning', roofColour:'#d5cebb', trim:'#c2b7a0', roofMaterial:'metal',
      poly:[[784.93,2213.65],[790.98,2214.52],[789.92,2222.06],[783.91,2221.16]],
      plane:{ origin:[784.72,2217], elevation:233.91, gradient:[-.125,-.018] },
      supports:[[790.62,2214.84],[790.16,2218.19],[789.68,2221.74],[784.53,2220.96]] }],
  driveway: strip([[786.12,2234.52],[786.61,2229.09],[787.04,2221.38],[787.83,2215.17]], [4.65,4.49,4.17,3.87], 'gravel'),
  entryWalk: strip([[775.8,2234.52],[775.77,2230.06],[774.23,2222.98]],1.12),
  planting:[bed(.153,3.14,.69,5,'#cca17a'), bush(.846,.78,.65,'#617232',2.21)],
  trees: [[793.27,2227.84,3.37,1.94,2.45,1.87,92,.89]],
  lawn:[762.12,2222.34,783.25,2229.64,1.24],
});

// 3043. Sandstone courses continue up the central porch wall. The short
// north walk connects the front steps to Second; the long gravel lane
// follows the east side of the smaller garage (see 3039).
const blueSash = (u,w) => ({ ...sash(u,w,null,.69,1.38), frame:blue, casingColour:blue });
survey(1073780494, [745.81,2236.41], [3043,3042,3039], {
  style:siding('#bbc3be',grey,blue),
  fit: { ...base(.39,232.18), parts:[wing([751.94,2254.08],15.388,11.668,-1.626,2.94,4.42,231.9)] },
  add: [cladding(.006,.323,'stone','#ab9476',.72), cladding(.323,.625,'stone','#a99176',2.57),
    cladding(.625,.993,'stone','#ac987c',.72),
    blueSash(.096,.95), door(.367,'#5a513d',.33), blueSash(.507,1.98),
    blueSash(.683,.98), blueSash(.884,1.18), lamp(.615),
    porch(.31,.631,1.71,'shed',2,{ postWidth:.105, colour:'#484240', postTrim:false,
      roofRise:.42, eaveDrop:.44, stepAt:.19, concreteColour:'#675c4d',
      chairs:[{ at:.53, angle:.18, colour:'#998774' },{ at:.766, angle:-.17, colour:'#7c7e69' }] }),
    drain(.022), drain(.986), sash(.162,1.12,null,.84,1.24,'left'), sash(.37,.99,null,.9,1.1,'right'),
    sash(.76,1.37,null,.77,1.23,'right'), sash(.194,1.16,null,.81,1.26,'back'),
    sash(.43,.86,null,1.04,.84,'back'), sash(.81,1.27,null,.79,1.28,'back')],
  planting:[bush(.086,1.77,1.05,'#404c26',1.07), bush(.712,1.55,1.03,'#414f2d',1.08),
    bush(.904,2.13,1.17,'#435129',1.21), bed(.215,1.86,.66,3,'#b9a583')],
  driveway:strip([[767.38,2240.94],[767.24,2245.6],[767.05,2256.42]],3.18,'gravel'),
  entryWalk:strip([[753.11,2240.88],[753.44,2243.98],[753.54,2246.12]],1.16),
  lawn:[743.92,2242.04,759.52,2247.55,1.03],
});

// Burgundy corner trim, paired side windows, shuttered picture window
// and chairs below a deep shaded porch. The side door faces Herriford.
const russet = '#824c40';
survey(971743020, [745.81,2236.41], [3042,3039,3046], {
  front: 0,
  style:siding('#e5e3d9','#91826e',russet),
  fit:base(.34,233.27),
  add: [{ ...picture(.263,1.82,.79,1.23), frame:white, shutters:russet },
    door(.567,'#dbd6c7',.88), sash(.823,.98,russet,.92,1.11),
    porch(.375,.988,2.08,'shed',2,{ eaveDrop:.27, roofRise:.23, colour:russet, postTrim:false,
      postWidth:.108, stepAt:.33, deckColour:'#958576', skirtColour:'#806d5b',
      chairs:[{ at:.62, colour:'#686254', angle:.16 }, { at:.811, colour:'#756d60', angle:-.12 }] }),
    drain(.021), drain(.977), sash(.247,1.32,null,.91,1.18,'left'), sash(.734,1.42,null,.86,1.19,'left'),
    door(.27,white,.59,'right'), sash(.51,1.49,russet,.91,1.07,'right'),
    { ...porch(.155,.393,1.07,'none',0,{ concreteColour:'#b4aa94' }), face:'right' },
    sash(.173,.78,null,.99,.9,'back'), sash(.749,1.37,null,.84,1.12,'back'),
    ...[1.02,1.21,1.13,1.26,1.17].map((height,i) => ({ kind:'yard-shrub',
      c:[739.84+i*.09,2244.35+i*1.49], width:1.93, height, colour:i%2 ? '#546835' : '#657942' }))],
  driveway: strip([[719.01,2251.15],[723.67,2251.58],[726.68,2252.05]], [3.42,3.21,2.89],'gravel'),
  planting: [bush(.08,1.13,.52,'#4c5b2c')],
  remove:[[736.5,2253.5,3.845,2]],
  lawn:[720.12,2242.01,741.49,2248.87,1.18],
});

// 3045 shows two small gables interrupting a red metal hip, one with
// a louvre directly above the central window group. The front faces Second.
survey(141086217, [716.1,2236.95], [3045,3046], {
  front: Math.PI,
  style: { wall:'wood', wallColour:olive, roofMaterial:'metal', roofColour:'#985c52',
    metalPanelWidth:.39, trim:'#5c4b3a', roof:'hip' },
  fit:base(.41,232.65),
  add:[drain(.022), drain(.981), { ...picture(.466,2.12,.67,1.39), frame:cream },
    porch(.346,.588,.39,'gable',0,{ roofOnly:true, roofRise:.58, gableFill:true, gableColour:'#967659', vent:.32 }),
    door(.684,'#d7d4c9',.87), lamp(.631),
    porch(.755,.913,.35,'gable',0,{ roofOnly:true, roofRise:.41, gableFill:true, gableColour:'#957555' }),
    porch(.607,.881,1.83,'none',0,{ stepAt:.79, deckColour:'#968675', skirtColour:'#695a4e', treadWidth:1.08,
      chairs:[{ at:.39, out:.73, angle:.14, colour:'#90775f' }] }),
    sash(.243,.64,null,1.02,.94,'left'), meter('left',.465), sash(.713,.8,null,1,.99,'left'),
    sash(.353,.9,null,.93,1.11,'right'), sash(.27,1.08,null,.85,1.26,'back'), sash(.746,1.15,null,.85,1.26,'back')],
  entryWalk:strip([[734.22,2235.11],[734.38,2230.47],[734.52,2227.34]],1.06),
  remove:[[731.5,2225.5,3.657,1.5]],
  lawn:[721.38,2225.43,739.63,2230.04,1.13],
});

// The light-coloured long house behind the hipped cottage has a shallow
// roof, high base and dark shutters on the Herriford side in 3045.
survey(26405178, [716.1,2236.95], [3045], {
  style:siding('#dce0db','#837b70'),
  fit:base(.66,233.23),
  add:[sash(.095,1.08,'#393632'), sash(.249,.97,'#393632'), sash(.389,.97,'#393632'),
    door(.532,'#71513a',.55), lamp(.566), sash(.673,1.54,'#393632'), sash(.864,1.23,'#393632'),
    porch(.458,.604,1.38,'none',0,{ railing:true, colour:'#87735c', deckColour:'#92765c', stepRails:true }),
    drain(.014), drain(.986), sash(.38,1.22,null,.94,1.14,'left'), sash(.414,.85,null,1.02,.97,'right'),
    sash(.154,.91,null,1.07,.97,'back'), sash(.439,1.24,null,.89,1.17,'back'), sash(.778,1.06,null,.91,1.15,'back')],
  driveway:strip([[720.16,2210.67],[726.11,2210.26],[731.86,2210.03]], [3.44,4.38,5.06]),
  entryWalk:strip([[727.76,2210.05],[727.64,2203.25],[729.31,2203.13]]),
  lawn:[721.15,2191.68,730.93,2207.36,1.4],
},'Herriford Street');

// 3045. The single-bay garage sits between four measured tree trunks.
// Its drive angles west a little, clear of the crown at 745.5,2227.5.
export function brunswickGarage() {
  const parts = [wing([743.8,2221.54], 5.68, 4.4, 0, 2.61, 3.52, 231.64)];
  return applyStreetFit({
    id: 810003045, kind: 'garage', name: '', front: Math.PI, height: 2.61, ridge: 3.52, roof: 'gable',
    storeys: 1, src: 'street-reference', roofParts: parts,
    poly: [[741.6,2218.7],[746,2218.7],[746,2224.38],[741.6,2224.38]],
  }, {
    streetReference: { street: '2nd Street', camera: [716.1,2236.95], views: [3045,3046] },
    style: { wall: 'wood', wallColour: olive, roofColour: '#9b8a72', roof: 'gable', trim: '#64543f' },
    fit: { ...base(.09,231.74), parts, blankFaces: ['back','right'] },
    add: [{ ...garage(.486, 3.14, '#e1e1dd'), panels: [4,4], h: 2.07 }, drain(.026), drain(.974),
      vent('front', .51, 2.77, .38, .46, '#574936'), sash(.182, 1.1, null, 1.66, .46, 'left')],
    driveway: strip([[743.28,2235.17],[743.31,2227.21],[743.68,2224.72]], [3.1,2.97,3.21]),
  });
}

// 3043 and 3039 show both jambs, the glazed entrance, the end of the
// gravel lane and the lower shingled roof alongside the blue-trim house.
export function brunswickSideGarage() {
  const parts = [wing([762.56,2251.34], 7, 5.08, 0, 2.53, 3.59, 231.21, Math.PI / 2)];
  return applyStreetFit({
    id: 810003043, kind: 'garage', name: '', front: 0, height: 2.53, ridge: 3.59, roof: 'gable',
    storeys: 1, src: 'street-reference', roofParts: parts,
    poly: [[760.02,2247.84],[765.1,2247.84],[765.1,2254.84],[760.02,2254.84]],
  }, {
    streetReference: { street: '2nd Street', camera: [745.81,2236.41], views: [3043,3039] },
    style: siding('#c8c9bf', grey, blue),
    fit: { ...base(.12,231.34), parts, blankFaces: ['back','right'] },
    add: [sash(.113, .78, null, .98, 1.09), { ...garage(.491, 2.66, '#d2cebb'), panel: 'flush', panels: [1,10] },
      { ...door(.879, white, .79), w: .78 }, drain(.015), sash(.55, 1.04, null, .94, 1.13, 'left')],
    driveway: strip([[762.63,2240.92],[762.64,2245.21],[762.61,2247.7]], [3.9,3.4,3.43]),
  });
}

export const brunswickPhotoIds = [...homes.keys()];

export function fitBrunswickBlocks(b, grounds) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b, spec);
  if (fitted === b) return b;
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  for (const [x,z,h,r] of spec.trees ?? []) grounds?.trees?.push([x,z,h,r,0]);
  if (spec.trees) grounds?.profiles?.push(...spec.trees);
  if (spec.details) grounds?.details?.push(...spec.details);
  if (spec.lawn) grounds?.lawns?.push({ bounds: spec.lawn.slice(0,4), spacing: spec.lawn[4] });
  return spec.front == null ? fitted : { ...fitted, front: spec.front };
}
