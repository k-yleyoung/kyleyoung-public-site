// North side of Herriman at Martin. June 2026 local Street View landscapes.
// Camera positions, grade and walks are in atlas metres. Where hidden by
// trees and vehicles, openings, drive edges and rear finishes are estimates.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, sash, picture, door, lamp, garage, drain, siding, porch, bed } = frontage;
const homes = new Map();
const corner = [673.46,1988], middle = [705.55,1987.23], east = [735.13,1986.89];
function survey(id,camera,views,spec) {
  homes.set(id,{ ...spec, streetReference:{ street:'Herriman Street', camera, views } });
}
const base = (height, floor, colour='#a9a398') =>
  ({ floor, foundation:{ material:'concrete', height, colour } });
const strip = (path,width=1,material='concrete') =>
  ({ path, widths:Array.isArray(width) ? width : path.map(() => width), material });
const meter = (u,face) => ({ kind:'service-meter',u,face });
const vent = (u,y,w,h,colour) => ({ kind:'gable-vent',shape:'rect',face:'front',u,y,w,h,colour });
const shrub = (c,width,height,colour) => ({ kind:'yard-shrub', c,width,height,colour });
const sage = '#61664a', timber = '#917653', brown = '#594338';
const small = (u,face) => sash(u,.73,null,1.04,1.02,face);
const bronze = (u,face,w=.77,y=.74,h=1.29) => ({ ...sash(u,w,null,y,h,face),frame:brown,casing:brown });
const gable = (c,w,d,eave,ridge) => ({ c,w,d,eave,ridge,type:'gable',heading:'compass',
  angle:-.086,ridgeDir:-.086,continuous:true,datum:229.83 });
const wire = (a,b) => ({ kind:'board-fence',path:[a,b],finish:'woven-wire',height:1.72,colour:'#878a80' });

// 3085 looks along the long shuttered wall on Martin. 3089 shows the
// other end of the same pale blue hip roof and the deck on its east wall.
// The short wall along Herriman has two high windows, not the entrance.
survey(587319656,corner,[3085,3089,3093],{
  style:siding('#c3cfd1','#aaa89b','#efeee4'),
  fit:base(.42,231.08,'#aea99d'),
  add:[
    sash(.095,1.12,coal,.92,1.06),lamp(.188),door(.233,white,.62),
    { ...picture(.399,2.1,.86,1.12),shutters:coal },
    { ...picture(.622,2.12,.82,1.15),shutters:coal },
    porch(.187,.282,.95,'none',0,{ concreteColour:'#a7a69b',treadWidth:1.3 }),
    { ...garage(.879,3.02,white),panels:[4,4],h:2.11 },
    drain(.011),drain(.979),small(.256,'right'),lamp(.517,'right'),small(.716,'right'),
    door(.222,white,.73,'back'),lamp(.165,'back'),meter(.277,'back'),
    ...[.326,.462,.599,.731,.88].map(u => small(u,'back')),
    porch(.012,.346,3.26,'none',0,{face:'back',deckColour:'#927854',skirt:'lattice',skirtColour:white,
      railing:[.018,.982],balusterColour:'#927958',colour:timber,stepSide:'left'}),
    {kind:'yard-ac',c:[691.49,1971.12],colour:'#b3b19c'},
    small(.236,'left'),small(.718,'left'),drain(.026,'back'),drain(.981,'back'),
    shrub([682.19,1979.15],.92,.79,'#617442'),shrub([693.54,1978.98],1.03,.59,'#546432'),
  ],
  driveway:strip([[676.61,1975.85],[678.97,1975.84],[681.48,1975.97]],[3.97,3.97,3.58]),
  entryWalk:strip([[679.04,1963.47],[680.03,1963.55],[681.03,1963.63]],1.06),
  planting:[bed(.126,2.38,.65,4,'#ba8352')],
  // Low roof/deck echoes. Neither return carries a laser crown profile.
  remove:[[691.5,1973.5,3.929,3],[691.5,1965.5,3.961,3]],
  lawn:[680.04,1957.28,699.71,1981.62,1.33],
});

// White bungalow in 3088. Pale olive porch hip tucked below a steep
// gable, four white masonry bases, dark window casings and a high vent.
// The gravel parking pad is shared with the cottage to the east.
survey(466234908,middle,[3088,3089,3090],{
  style:{...siding('#e6e5da','#83856b','#efece2'),gableColour:'#e8e6d8'},
  fit:base(.41,230.51),
  add:[
    sash(.226,.89,null,.56,1.44),lamp(.432),door(.511,'#e3e1cd',.94),sash(.779,.89,null,.56,1.44),
    vent(.508,3.38,.65,.6,'#535d42'),drain(.018),drain(.98),
    porch(.074,.929,2.09,'shed',4,{ colour:'#e9e7dd',postColour:'#f5f3e5',postWidth:.287,
      postBase:{ width:.54,height:.69,material:'stone',colour:'#eae7d6',toGrade:true },
      roofRise:1.06,hipped:true,roofRunIn:.12,roofColour:'#95996f',deckColour:'#887b63',
      skirt:'lattice',skirtColour:'#d8d4ba',treadWidth:1.71,chairs:[{at:.773,out:1.02,colour:'#6a503b',width:.73,height:.91}]}),
    sash(.786,.84,null,.86,1.19,'left'),small(.272,'left'),small(.32,'right'),small(.73,'right'),
    sash(.248,.87,null,.86,1.15,'back'),sash(.77,1.13,null,.91,1.04,'back'),
  ],
  amend:f => f.kind==='window'||f.kind==='door' ? {frame:sage,casing:sage} : null,
  driveway:strip([[714.93,1984.87],[715.07,1981.47],[715.33,1977.43],[715.33,1975.87]],
    [5.62,5.76,5.84,5.74],'gravel'),
  entryWalk:strip([[705.57,1981.76],[705.53,1980.14],[705.39,1978.23]],1.13),
  remove:[[706.5,1976.5,5.209,4.185]],
  shape:[[698.5,1968.5,7.17,4.89,5.61,4.13,76,1.96]],
  lawn:[699.76,1974.86,711.77,1981.18,1.19],
});

// 3090 and 3094 show opposite sides of a bright standing-seam roof.
// A dark hipped canopy covers the porch in 3093. Keep the measured
// pair of trunks, threading the board ramp through their gap.
survey(959872080,east,[3094,3093,3090,3088],{
  style:{...siding('#d9cdb6','#b4c3cb','#e8dfd1'),roofMaterial:'metal',metalPanelWidth:.4},
  fit:{...base(.54,230.36,'#988d7f'),parts:[
    gable([724.93,1970.96],9.54,10.61,2.94,5.29),
    gable([726.25,1966.12],6.48,7.43,2.86,4.46),
  ]},
  add:[
    bronze(.17,'front'),{...door(.429,'#673830',.67),frame:brown},lamp(.498),
    { ...picture(.663,1.83,.76,1.21),frame:brown,casing:brown },
    vent(.517,3.22,.47,.57,'#705f4a'),drain(.022),drain(.985),
    porch(.244,.854,2.19,'shed',3,{colour:'#433d37',postWidth:.091,hipped:true,roofRise:.79,
      roofColour:'#38383c',deckColour:'#6c4e43',skirt:'lattice',skirtColour:'#74473b',
      railing:[.454,.956],balusterColour:'#3c3935',ramp:{side:'front',at:.302,length:3.51,width:1.04,deckColour:'#776755'},
      chairs:[{at:.752,out:.94,angle:-.18,colour:'#866348',height:.94}]}),
    bronze(.369,'left'),bronze(.601,'left'),meter(.681,'left'),
    bronze(.181,'right',1.26,.86,1.09),bronze(.531,'right',.67,1.07,.94),
    door(.794,cream,.98,'right'),lamp(.742,'right'),meter(.282,'right'),
    bronze(.184,'back'),bronze(.535,'back'),
    shrub([731.34,1974.1],.67,.67,'#667046'),
  ],
  shape:[[717.5,1963.5,8.25,3,3.86,3.03,64,1.02]],
  lawn:[718.39,1975.88,731.32,1981.15,1.23],
});

// A detached garage seen down the east drive in both 3091 and 3094.
// Recess only the western opening. Three panels of wire enclose the
// shaded area at the other bay, stopping short of the vehicle approach.
survey(691430394,east,[3091,3094],{
  kind:'garage',
  style:{ wall:'metal',wallColour:'#d7d8cd',trim:'#edece4',roofMaterial:'metal',roofColour:'#b9bbb3',metalPanelWidth:.3 },
  fit:{...base(.09,230.64),blankFaces:['left','back','right']},
  add:[
    { ...garage(.263,4.18,'#b3b0a4','front',3.86),wallAt:[726.57,1952.09],h:2.09,panels:[1,8],shelving:true },
    { ...garage(.747,3.93,'#b3b1a6'),h:2.04,panels:[1,8] },
    lamp(.509),drain(.009),drain(.991),
    wire([729.24,1952.18],[729.29,1954.65]),wire([729.29,1954.65],[733.39,1954.54]),
    wire([733.39,1954.54],[733.36,1952.06]),
  ],
  // Red crossover beside the ramp, facing the garage in view 3091.
  parked:[[93014,732.78,1977.06,-.006,'car',0x8b3340,'smallcross']],
  driveway:strip([[732.55,1985.07],[732.7,1981.37],[732.72,1975.34],[732.13,1965.21],
    [731.58,1961.42],[727.08,1957.21],[726.59,1952.21]],[3.34,3.34,3.3,3.36,3.58,3.78,4.14],'gravel'),
});

export const martinHerrimanPhotoIds = [...homes.keys()];
export function applyMartinHerrimanPhotoFit(b,grounds) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind!=='house' || b.fit || b.door || b.venue || b.style?.source==='seen') return b;
  const result = applyStreetFit(b,spec);
  if (result===b) return b;
  if (spec.parked) grounds?.parked?.push(...spec.parked);
  if (spec.remove) grounds?.exclusions?.push(...spec.remove);
  if (spec.shape) grounds?.profiles?.push(...spec.shape);
  if (spec.lawn) grounds?.lawns?.push({bounds:spec.lawn.slice(0,4),spacing:spec.lawn[4]});
  return spec.kind ? { ...result, kind:spec.kind } : result;
}
