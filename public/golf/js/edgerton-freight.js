// Edgerton and Herriman. The 2024 aerial separates the two roof widths,
// four loading bays and the three detached trailers. The light upper wall
// and green wainscot are visible in Edgerton views 660, 663 and Herriman
// 3108–3109. The newer green roofs behind the dock postdate the street view.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const hall = 1009792456;
const green = '#315b4f';
const sheet = (roofColour,trim=green) => ({form:'commercial',wall:'metal',wallColour:'#c3bda7',
  trim,roofColour,roof:'gable',roofMaterial:'metal',metalPanelWidth:.32,storeys:1});
const apron = (poly,colour='#bfb6a7') => ({poly,colour,material:'gravel',driveable:true,venueLot:true});
const docks = [928.9,933.58,939.2,943.55];
const court = [
  apron([[927,2020.12],[955.7,2019.83],[955.9,2023.45],[1006.81,2022.89],
    [1019.7,2036.45],[1019.6,2042.9],[963.29,2043.35],[955.62,2044.2],[936.47,2044.17],[930.1,2036.95]]),
  apron([[936.47,2044.17],[955.62,2044.2],[960.35,2050.5],[959.61,2072.15],[948.9,2078.2],
    [917.1,2078.85],[914.5,2063.27],[915.9,2049.6],[930.1,2048.04]]),
  apron([[1006.5,1998.84],[1019.15,1996.75],[1024.35,2029.5],[1019.7,2036.45],[1006.81,2022.89]]),
  apron([[963.01,1987.7],[1017.13,1987.16],[1019.15,1996.75],[1006.5,1998.84],[963.6,1999.33]]),
];
function roof(x,z,w,d,angle,eave,ridge,datum) {
  return {c:[x,z],w,d,angle,heading:'compass',type:'gable',ridgeDir:angle,eave,ridge,datum,continuous:true};
}
const bands = ['front','back','left','right'].map(face =>
  ({ ...frontage.cladding(0,1,'metal',green,1.22,-.18),face }));
const shutter = (u,w,h,face='front') => ({...frontage.garage(u,w,'#a4a598',face),h,panels:[1,8],wide:true});
const floor = (level,parts) => ({floor:level,foundation:{height:.18,colour:'#938c7d',material:'concrete'},
  outlineWalls:false,noSign:true,parts});
const sites = new Map([
  [hall,{
    anchor:[924.4,1999.8],front:Math.PI-.011,style:sheet('#e1e2dc'),
    // Hope Haven's white board with teal lettering stands on two posts 1.3 m off the north
    // wall (3121, December 21). The fitted sign builder draws boards, not posts, so the board
    // is drawn on the wall behind where it stands.
    fit:{...floor(234.43,[roof(940.2,2009.81,31.42,20.38,1.56,5.37,7.31,234.18),
      roof(981.19,2011.23,51.13,24.02,1.56,5.54,7.99,234.18)]),
      signText:['Hope Haven Recycling Center','A division of Hope Haven Industries, Inc.'],
      signAt:{face:'back',u0:.372,u1:.426,y0:1.1,y1:2.6,out:.06,board:'#f3f4f1',ink:'#1f4f5c'}},
    streetReference:{street:'Herriman Street',camera:[855.27,1985.49],views:[3109,3108,663,660],maxDistance:73},
    add:[...bands,...docks.map(x=>shutter((x-924.6)/82.2,3.21,4.47)),
      shutter(.475,4.2,4.57),shutter(.868,4.2,4.57),
      {...frontage.door(.41,green,.94),plain:true},frontage.lamp(.427),
      ...[.331,.639,.964].map(u=>({kind:'wall-floodlights',u,y:4.89,face:'front'})),
      ...[.018,.366,.62,.985].map(u=>frontage.drain(u,'back'))],
  }],
  [360712132,{
    // From Edgerton Street (5806, 5807): paler grey-white steel over the green skirt, a softer
    // green roof with a flue, a grey-white man door at the near end of the west side.
    anchor:[960.4,2071.5],front:0,style:{...sheet('#6d9483'),wallColour:'#d3d3cd'},
    fit:floor(234.19,[roof(973.05,2057.93,27.7,24.81,.018,4.22,6.95,233.87)]),
    add:[...bands,shutter(.29,4.27,3.79),shutter(.58,4.27,3.79),frontage.door(.814,green,.92),frontage.lamp(.783),
      {...frontage.door(.06,'#dcdcd6',.92),face:'left',glazedPanel:null}],
  }],
  [453636932,{
    anchor:[1025.4,2042.8],front:0,style:sheet('#386a5c'),
    fit:floor(234.49,[roof(1034.85,2054.99,24.71,18.52,-.016,4.87,6.56,234.12)]),
    add:[...bands,shutter(.34,4.36,4.1),frontage.door(.79,green,.95),frontage.lamp(.74)],
  }],
]);

export const freightIds = [...sites.keys()];
export function fitFreightYard(b,grounds) {
  const spec=sites.get(b?.id);
  if (!spec || b.kind!=='house' || b.fit || b.door || b.venue || b.workshop || b.alignment || b.style?.source==='seen' ||
      !b.poly?.some(([x,z])=>Math.hypot(x-spec.anchor[0],z-spec.anchor[1])<.12)) return b;
  const {front,fit,style}=spec;
  const building={...b,kind:'industrial',front,storeys:1,height:fit.parts.at(-1).eave,
    ridge:fit.parts.at(-1).ridge,roof:'gable',roofParts:fit.parts};
  if (b.id!==hall) return {...building,style:{...style,source:'aerial'},fit:{...fit,openings:'full',features:spec.add}};
  const updated=applyStreetFit(building,spec);
  if (updated===building) return b;
  grounds.paving.push(...court);
  return updated;
}

// The dock doors face the wall. The three isolated boxes face the street.
// Reuse the parked semi model, registered separately for collision and LOD.
function trailer(id,x,z,docked,colour) {
  const [u,v]=docked?[1.27,7.84]:[7.84,1.27];
  return {id,kind:'shed',src:'street-reference',front:docked?-Math.PI/2:Math.PI,
    poly:[[x-u,z-v],[x+u,z-v],[x+u,z+v],[x-u,z+v]],height:4.03,ridge:4.03,roof:'flat',
    industrialSite:{district:'edgerton',model:'trailer',ref:660,colour,open:!docked},style:{roof:'flat',wall:'metal'}};
}
export const freightTrailers = [
  ...docks.map((x,i)=>()=>trailer(810006600+i,x,2028.2-.011*(x-924.6),true,i===2?'#c77b45':null)),
  ()=>trailer(810006604,923.64,2054.31,false,'#b1623c'),
  ()=>trailer(810006605,923.23,2058.04,false,'#aa653e'),
  ()=>trailer(810006606,923.36,2065.04,false),
].map(create=>[hall,924.4,1999.8,create]);
