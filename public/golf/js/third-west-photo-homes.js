// West Third Street around Edgerton and Brunswick. View numbers refer to
// the local Chillicothe landscapes. Coordinates, heights and widths are in
// atlas metres. Hidden openings, rear elevations and driveway ends are inferred.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, door, sash, picture, lamp, drain, garage, porch, bed, bush, siding, cladding } = frontage;
const sites = new Map();
function survey(id, camera, views, spec) {
  const streetReference = { street: 'West 3rd Street', camera, views };
  if (spec.maxDistance) streetReference.maxDistance = spec.maxDistance;
  sites.set(id, { ...spec, streetReference });
}
const strip = (path, width = 1.07, material = 'concrete') =>
  ({ path, widths: Array.isArray(width) ? width : path.map(() => width), material });
const base = (height, floor, colour = '#a19e95') =>
  ({ floor, foundation: { height, colour, material: 'concrete' } });
const gable = (c, w, d, angle, eave, ridge, datum, ridgeDir = angle) =>
  ({ c, w, d, angle, type: 'gable', heading: 'compass', continuous: true, eave, ridge, datum, ridgeDir });
const vent = (face, u, y) =>
  ({ kind: 'gable-vent', shape: 'rect', face, u, y, w: .41, h: .43, colour: '#827f74' });
const shrub = (c, width, height, colour) => ({ kind: 'yard-shrub', c, width, height, colour });
const meter = (u, face) => ({ kind: 'service-meter', u, face });
const side = (face, ...us) => us.map(u => sash(u, .88, null, .9, 1.11, face));
const gravel = poly => ({ poly, material:'gravel', colour:'#afa797', driveable:true, traction:'path' });

// The opposite approaches show the same brown cottage with a blank
// gable end on either side. Keep its measured footprint, restoring the
// crossed roof above the low point cloud and the ramp below it. The white
// cottage in 3023 (2013) is absent from the open lawn in 3028 (2026).
survey(454427445, [939.47,2145.48], [3022,3027,3028], {
  style: { ...siding('#8c796a', '#514c49', '#e3dfd4'), roof: 'gable', gableColour: '#857565' },
  fit: { ...base(.55, 229.97, '#87837c'), parts: [
    gable([922.77,2159.01], 6, 4.21, 1.669, 2.97, 4.35, 229.37),
    gable([922.35,2162.96], 4.56, 5.97, .098, 2.92, 4.05, 229.37),
  ] },
  add: [sash(.175, .79, white, .63, 1.38), door(.501, '#e2e0d9', .27), lamp(.622),
    sash(.825, .79, white, .63, 1.38), drain(.025), drain(.973),
    porch(.307,.696,1.33,'shed',2,{ colour: white, deckColour: '#8a7967', skirtColour: '#67594d',
      postWidth: .097, roofRise: .21, roofColour: '#66605a',
      ramp: { side: 'front', length: 3.55, width: 1.17, deckColour: '#7a6d61' } }),
    sash(.235,.85,white,.68,1.3,'left'), sash(.777,.85,white,.68,1.3,'right'),
    vent('left',.746,2.96), vent('right',.254,2.96), meter(.615,'right'), ...side('back',.18,.74),
    shrub([926.48,2160.17],.95,1.24,'#5b653a'), shrub([926.21,2163.69],.83,.91,'#6f7042')],
  planting: [bed(.152, 1.56, .69, 4, '#d18c5a'), bush(.932, .83, .59)],
  remove: [[922.5,2155.5,4.024,1.5]],
  lawn: [864.5,2152.2,937.1,2186.2,1.47],
  shape: [[888.5,2173.5,11.45,5,6.54,5.44,52,2.12]],
});

// The light metal shop in all three views lines up with the L-shaped
// scan to the south, not a second building on the cottage lawn. Its
// north gable has one little high light and an entry on the west return.
// Retain the cutout in the back corner of the laser footprint.
survey(165648131, [939.47,2145.48], [3022,3027,3028], {
  kind: 'industrial', maxDistance: 56, front: 0,
  style: { wall: 'metal', wallColour: '#d6d6ca', roof: 'gable', trim: '#c3c4b8',
    roofColour: '#aeb0aa', roofMaterial: 'metal', metalPanelWidth: .32 },
  fit: { ...base(.12,229.23), noSign: true, blankFaces: ['left','right'], parts: [
    gable([934.9,2202.32],7.43,9.54,-.052,3.35,4.32,229.04),
    gable([937.49,2206.82],6.67,4.77,-.052,3.35,3.85,229.04),
  ] },
  add: [sash(.778,.58,null,1.61,.54), drain(.014), drain(.987),
    { ...door(.525,'#e9e9df',1.38,'right'), plain: true }, lamp(.431,'right'),
    { ...garage(.743,3.71,'#deded6','back'), panels:[1,8], h:2.83 }],
});

// The raised basement is most exposed at the western end. The door and
// black metal stair face Third, not Edgerton. A broad level stoop extends
// well to the left of the door under the smaller hall window.
survey(491773782, [910.33,2145.59], [3024,3017], {
  front: Math.PI, style: siding('#e5dbbe','#71685b'),
  fit: base(.78,230.88,'#b0b0a6'),
  add: [sash(.178,.98,null,.82,1.18), sash(.432,.71,null,1.06,.93),
    { ...door(.557,'#3b3634',.28), frame: coal }, lamp(.619),
    { ...picture(.754,1.86,.68,1.38), shutters:coal }, drain(.012), drain(.989),
    porch(.285,.669,1.29,'none',0,{ colour:coal, railing:true, stepAt:.703, treadWidth:1.46,
      concreteColour:'#a19f95', stepRailColour:'#403f39' }),
    sash(.241,.84,null,1.01,1.08,'left'), sash(.631,.68,null,.95,1.18,'left'),
    meter(.567,'left'), ...side('right',.26,.58), ...side('back',.18,.49,.744)],
  entryWalk: strip([[923.4,2136.86],[923.36,2131.3],[923.19,2126.69]]),
  lawn:[910.7,2125.1,935.7,2139.2,1.53],
  trees:[[921.7,2111.9,3.8,1.1,1.2,1.05,116,1.1]], // 4524: one young tree by the side wall
});

// Edgerton corner. The survey includes the projecting west half of the
// porch. Anchor a shallow extension to that edge and offset the stairs
// to the right so the timber knee wall ends at the stair opening.
survey(294897381, [910.33,2145.59], [3025,3026,3017], {
  front: Math.PI, style: siding('#d5d4c8','#999585','#dedbd1'),
  fit: { ...base(.69,229.84,'#938c83'), parts: [
    gable([892.97,2130.4],7.96,7.42,1.384,2.89,4.24,229.16),
    gable([891.68,2134.42],3.69,3.24,1.384,2.76,3.25,229.16),
  ] },
  add: [cladding(.013,.45,'siding','#998d79',2.18), sash(.135,.91,null,.78,1.26), door(.354,'#625549',.64), lamp(.427),
    picture(.704,1.79,.67,1.39), drain(.98),
    porch(.009,.457,.94,'shed',3,{ postWidth:.097, colour:'#b5a489', roofColour:'#918976', roofRise:.22,
      solidRail:true, railing:[.024,.633], stepAt:.802, treadWidth:1.19, stepRails:true,
      deckColour:'#9d8367', skirtColour:'#847767' }),
    sash(.257,.92,'#918677',.69,1.35,'right'), sash(.826,.89,'#918677',.69,1.35,'right'),
    { ...door(.627,'#918576',.92,'right'), w:.83 }, lamp(.554,'right'), meter(.436,'right'),
    vent('right',.413,2.66), ...side('left',.228,.637), ...side('back',.159,.736),
    shrub([889.34,2136.59],.87,1.23,'#617442')],
  driveway: strip([[902.48,2130.32],[900.02,2130.56],[899.75,2124.38],[897.46,2122.38],[893.87,2122.46]],
    [3.85,3.21,3.16,3.19,3.31],'gravel'),
  entryWalk: strip([[899.99,2130.54],[899.74,2134.79],[893.73,2137.52]],.98,'gravel'),
  paving: [gravel([[898.45,2119.42],[901.45,2119.35],[901.33,2125.45],[898.43,2125.51]])],
  shape: [[882.5,2134.5,7.34,3,3.22,2.36,121,.94]],
  trees:[[879.32,2134.56,4.41,2.52,2.83,2.29,36,.51]],
});

// The white ranch sits beyond the gravel turn in 3025. Its east-facing
// entry and bay spacing are estimates. Keep the south gable plain and
// the two drive surfaces continuous where the lanes meet.
survey(936410207, [896.08,2145.58], [3026,3025], {
  style: siding('#e3dfd3','#94745b'),
  fit: { ...base(.48,230.35), blankFaces:['left'] },
  add: [picture(.173,2.08), door(.389,'#67544b',.54), lamp(.454), sash(.593,.83), sash(.847,1.64),
    porch(.107,.457,1.39,'shed',3,{ colour:cream, roofRise:.27, stepAt:.763, concreteColour:'#b7b0a1' }),
    ...side('right',.24,.68), ...side('back',.17,.62,.82), drain(.013), drain(.986)],
  driveway: strip([[902.12,2119.03],[898.7,2119.05],[891.84,2116.92],[885.63,2113.59],[883.09,2113.26]],
    [4.72,3.81,3.45,3.98,4.14],'gravel'),
  entryWalk: strip([[891.84,2116.92],[891.81,2103.61],[890.07,2103.52]]),
  planting: [bush(.59,1.84,.93,'#634d37'),bush(.718,1.66,1.13,'#63452d')],
});

// In 3029 brush almost hides the cottage glimpsed through the cedars
// in 3026. Preserve the laser gable and avoid a speculative driveway.
survey(579454354, [863.44,2147.06], [3029,3026], {
  style: siding('#d9d6c3','#787870'),
  fit: base(.49,228.91),
  add: [sash(.173,1.31), door(.554,'#665e54',.81), lamp(.681), sash(.828,.93),
    porch(.432,.68,1.23,'none',0,{ stepRails:true, deckColour:'#a09583' }),
    vent('front',.5,3.35), drain(.017), drain(.977), ...side('right',.29,.76), ...side('back',.23,.78),
    shrub([864.38,2134.74],3.64,2.89,'#4e682b'), shrub([865.37,2135.39],2.76,2.12,'#667c40'),
    shrub([868.99,2135.06],2.83,1.88,'#566c35')],
  entryWalk: strip([[871.14,2137.21],[871.12,2136.48],[869.73,2133.11]],.91),
  trees:[[865.04,2135.07,5.76,2.89,3.65,2.71,107,.61],[877.61,2135.27,5.64,2.59,2.97,2.19,93,1.12]],
  shape:[[866.5,2132.5,5.83,3.5,3.73,2.89,28,1.37],[863.5,2125.5,4.99,1.5,2.04,1.31,87,.58]],
  lawn:[836.2,2130.4,884.74,2139.44,1.31],
});

// The driveway on the left of 3032 passes the side of the porch.
// The earlier foliage in 3030 masks most of this same gable.
survey(1069270393, [800.94,2147.35], [3032,3030], {
  style:siding('#e5dbc0','#65645e'),
  fit:base(.53,230.83),
  add:[sash(.115,1.17), picture(.341,2.28), door(.684,'#55463e',.44), lamp(.743), sash(.875,.91),
    drain(.016), drain(.982),
    porch(.411,.811,1.78,'shed',3,{ postWidth:.118, colour:cream, deckColour:'#8a7763', skirtColour:'#725f50',
      roofColour:'#726a62', roofRise:.33, railing:[.025,.465], ramp:{side:'front',at:.694,length:3.62,width:1.09} }),
    sash(.666,.83,null,.9,1.04,'right'), ...side('left',.32,.7), ...side('back',.15,.38,.71),
    shrub([773.09,2134.29],1.99,1.03,'#4e6738'), shrub([779.72,2136.42],2.52,1.92,'#566e31')],
  driveway:strip([[776.95,2142.94],[776.82,2137.3],[777.52,2131.91],[778.25,2125.31]],3.03,'gravel'),
  entryWalk:strip([[776.82,2137.3],[774.52,2137.43],[770.63,2137.48]]),
  planting:[bed(.199,3.41,.97,6,'#ba835e')],
  shape:[[775.5,2126.5,4.86,3.98,3.99,3.15,57,1.23]],
});

// 3032. A brown boarded wall and pale opening through the bushes.
// Keep the low measured roof and understorey. The obscured portion
// of the frontage and the route through the trees are inferred.
survey(81035603, [800.94,2147.35], [3032,3031], {
  style:{ wall:'wood', wallColour:'#815a42', roofColour:'#6f5b4e', trim:'#9e8568' },
  fit:base(.18,229.63),
  add:[{ ...garage(.322,3.03,'#dddcd3'), panels:[1,7],h:2.36 }, door(.779,'#76553d',1.17), lamp(.683),
    drain(.017),drain(.978),meter(.158,'right'),sash(.727,.86,null,1.22,.89,'right'),
    shrub([782.91,2135.93],3.75,2.88,'#536731'),shrub([785.53,2136.14],2.96,1.55,'#5d7331'),
    shrub([788.39,2135.91],3.52,1.52,'#475f2c'),shrub([791.18,2136.21],2.81,2.01,'#465c27'),
    shrub([793.6,2136.13],2.79,1.66,'#617335')],
  // A single shared cut through the kerb. Branch off the gravel apron
  // behind the brush instead of laying two strips on top of one another.
  paving:[gravel([[777.24,2134.61],[777.77,2130.66],[786.64,2125.06],[786.72,2122.33],
    [789.78,2122.33],[789.66,2126.95],[781.16,2132.84]])],
  trees:[[782.56,2135.39,6.21,3.27,3.96,3.17,104,.76],[820.16,2133.91,9.51,4.93,5.43,4.92,57,1.38]],
  lawn:[798.65,2126.2,833.09,2139.53,1.47],
});

export const thirdWestPhotoIds = [...sites.keys()];
export function fitThirdWest(b, grounds) {
  const spec = sites.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const source = spec.kind ? { ...b, kind: spec.kind } : b;
  const fitted = applyStreetFit(source, spec);
  if (fitted === source) return b;
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  for (const [x,z,h,r] of spec.trees ?? []) grounds?.trees?.push([x,z,h,r,0]);
  grounds?.profiles?.push(...(spec.trees ?? []), ...(spec.shape ?? []));
  if (spec.lawn) grounds?.lawns?.push({ bounds: spec.lawn.slice(0,4), spacing: spec.lawn[4] });
  if (spec.paving) grounds?.paving?.push(...spec.paving);
  return spec.front == null ? fitted : { ...fitted, front: spec.front };
}
