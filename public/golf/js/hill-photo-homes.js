// Hill at Wise, looking in both directions from 3067–3074. The three
// entries face Wise, even on the two corner lots labelled Hill. Back
// elevations and the shed's obscured west return are interpolated.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, sash, door, lamp, drain, porch, bed, bush, siding } = frontage;
const walk = (path, width = 1.03) => ({ path, widths:path.map(() => width), material:'concrete' });
const base = (floor, height, colour) => ({ floor, foundation:{ height, material:'concrete', colour } });
const part = (c,w,d,angle,eave,ridge,datum,ridgeDir = angle,type = 'gable') =>
  ({ c,w,d,angle,eave,ridge,datum,ridgeDir,type, heading:'compass', continuous:true });
const homes = new Map();
function survey(id, views, spec, camera = [587.68,2062.67]) {
  homes.set(id,{ ...spec, streetReference:{ street:'Hill Street', camera, views } });
}

// Dark sage cottage. The projecting east cross-gable has a little shingle
// hood over the paired sash, quite separate from the gabled entry canopy.
const slate = '#464941';
survey(373537229,[3068,3067],{
  style:siding('#74786a','#ac8468',slate),
  fit:{ ...base(237.46,.54,'#a7a695'), parts:[
    part([571,2044],18.06,5.42,3.125,3.08,4.46,236.758),
    part([570.26,2048.33],7.78,10.83,3.125,2.99,4.94,236.758,1.555),
  ] },
  add:[sash(.17,.75,null,.64,1.5),door(.466,cream,.74),lamp(.54),sash(.826,.88,null,.77,1.42),
    porch(.365,.634,1.71,'gable',2,{ colour:slate,postWidth:.19,roofRise:.81,gableFill:true,
      gableColour:'#74786a',stepAt:.52,concreteColour:'#aca69a' }),
    drain(.023), drain(.98),
    sash(.196,1.96,null,.61,1.5,'right'),
    { kind:'awning', poly:[[575.64,2048.12],[576.48,2048.11],[576.52,2050.84],[575.67,2050.87]],
      plane:{ origin:[575.64,2049.5], elevation:239.99,gradient:[-.35,.005] },
      roofColour:'#af896e',trim:slate },
    sash(.706,.84,null,.93,1.16,'right'), sash(.19,.84,null,.91,1.13,'left'),
    sash(.752,1.18,null,.85,1.23,'left'), sash(.43,1.18,null,.92,1.1,'back')],
  planting:[bush(.687,1.12,.97,'#52612f'),bush(.942,1.9,2.21,'#4f642b',1.29),
    ...[.07,.306,.457,.596].map((u,i)=>({ ...bush(u,2.46,[2.04,2.6,2.27,2.61][i],
      i%2 ? '#627840' : '#526934',1.54), face:'right' }))],
  entryWalk:walk([[570.26,2059.41],[570.31,2056.85],[570.37,2054.95]]),
  trees:[[578.24,2046.78,3.89,1.79,2.21,1.37,34,.69],[563.39,2051.3,3.64,1.56,1.86,1.34,98,.9]],
  lawn:[575.99,2032.28,582.32,2057.26,1.21],
});

// Cream siding, brown concrete skirt and standing-seam roof. The red
// flower box and meter sit on the Hill side. A deep lattice porch and
// wooden stair rails face Wise below the large surveyed maple.
const timber = '#815c42';
survey(80654899,[3069,3070,3073,3074],{
  style:{ ...siding('#e8e7da','#797774','#d4c5aa'), roofMaterial:'metal',metalPanelWidth:.43 },
  fit:base(236.86,.99,'#554b45'),
  add:[door(.514,white,.73),sash(.211,1.22,null,.79,1.23),sash(.776,1.19,null,.82,1.2),lamp(.593),
    porch(.034,.952,2.04,'shed',4,{postWidth:.22,postTrim:true,postColour:white,colour:white,
      railing:true,skirt:'lattice',stepAt:.534,stepRails:true,stepRailColour:timber,
      roofRise:.46,eaveDrop:.31,treadWidth:1.59,skirtColour:white,deckColour:'#9e9280',
      postBase:{ colour:'#c7c8bb',material:'stone',height:.97,width:.47,toGrade:true }}),
    drain(.022),drain(.984), drain(.017,'left'),{kind:'service-meter',u:.077,face:'left'},
    sash(.169,.89,null,.76,1.5,'left'),sash(.514,.86,null,.77,1.46,'left'),
    {kind:'cladding',face:'left',u0:.472,u1:.556,y0:.57,y1:.74,material:'wood',colour:'#903e2c'},
    sash(.65,1.38,null,.77,1.28,'right'),sash(.283,.97,null,.91,1.15,'right'),
    sash(.44,1.23,null,.86,1.31,'back'),
    {kind:'chimney',pos:[600.34,2040.12],datum:235.719,height:6.77,w:.57,d:.48,colour:'#664e46',material:'brick'}],
  entryWalk:walk([[600.26,2059.83],[600.24,2057.98],[600.31,2054.14]]),
  driveway:walk([[606.88,2059.98],[606.82,2055.68],[606.66,2047.47]],3.27),
  planting:[bed(.763,1.87,.63,4,'#d99078',2.41)],
  // 3073 and 3074 show open grass up to the meter. Keep the large
  // maple south of the wall and remove two spurious trunks to its north.
  remove:[[592.5,2040.5,16.929,5],[594.5,2042.5,15.555,3]],
  trees:[[602.97,2055.84,3.45,1.54,1.74,1.29,70,.64]],
});

// Second house west of Hill, beyond the sage cottage in 3067–68.
survey(1064654602,[3067,3068],{
  style:siding('#d7dbd4','#b4977a',white),
  fit:{ ...base(237.85,.47,'#a8a494'),parts:[
    part([550.9,2046.5],12.97,10.09,.026,3.18,5.19,237.373,.026,'hip'),
    part([551.15,2038.08],4.07,2.45,.026,2.85,3.38,237.373),
  ] },
  add:[drain(.015),drain(.985),sash(.152,1.85,null,.79,1.4),sash(.323,.81,null,.81,1.35),
    door(.538,'#ede9df',1.03),lamp(.614),sash(.793,1.24,null,.86,1.27),
    porch(.398,.984,1.86,'shed',3,{colour:white,postWidth:.104,eaveDrop:.39,roofRise:.38,stepAt:.215}),
    sash(.257,.89,null,.79,1.42,'right'),sash(.61,.87,null,.84,1.34,'right'),
    sash(.36,.92,null,.87,1.22,'left'),sash(.744,1.2,null,.88,1.29,'left'),sash(.246,.85,null,1.11,.98,'back')],
  entryWalk:walk([[551.05,2059.49],[551.16,2057.15],[551.08,2055.03]]),
  planting:[bed(.243,2.84,.75,5,'#c17970')],
});

// 3073–74. The low red shed has a shallower lean-to on its east end.
survey(603609201,[3073,3074],{
  kind:'garage',
  style:{wall:'wood',wallColour:'#775245',roofMaterial:'metal',roofColour:'#9e9d90',trim:'#c4b8a3'},
  fit:{ ...base(235.42,.12,'#827871'),blankFaces:['back','right'],parts:[
    part([592.93,2024.06],6.05,5.23,-.02,2.15,3.29,235.312),
    {...part([596.46,2024],6.03,1.96,-.02,1.91,2.37,235.312,-.02,'shed'), minEave:1.75,eaves:[2.37,1.91]},
  ] },
  add:[{...door(.424,'#a94135',.95),h:1.94},sash(.211,1.07,null,.81,.88),
    sash(.852,1.13,null,.7,.8),sash(.515,1.6,null,.76,.95,'left'),
    porch(.052,.659,.86,'shed',2,{ roofOnly:true,colour:'#9d8871',roofRise:.21,eaveDrop:.085 })],
  planting:[bush(.632,.98,.57),bush(.081,1.58,1.45,'#4e632f',1.17),
    ...[.196,.481,.815].map(u=>({...bush(u,2.4,2.47,'#57743b',.79),face:'left'}))],
},[586.85,2050.65]);

export const hillPhotoIds = [...homes.keys()];
export function fitHillBlocks(b,grounds) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== (spec.kind ?? 'house') || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b,spec);
  if (fitted === b) return b;
  for (const [x,z,h,r] of spec.trees ?? []) grounds?.trees?.push([x,z,h,r,0]);
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  if (spec.trees) grounds?.profiles?.push(...spec.trees);
  if (spec.lawn) grounds?.lawns?.push({ bounds:spec.lawn.slice(0,4),spacing:spec.lawn[4] });
  return { ...fitted,front:Math.PI };
}
