// Tomahawk, Broken Arrow to Mohawk. Use the June street series for the
// visible elevations and MSDIS 2023 for the two trailer pads, wheel tracks
// and planting. Trim sizes, planting heights and parked positions are
// estimates. Existing GIS outlines, doors and roof surveys remain intact.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frame,group} from './north-washington-fronts.js';

const cream='#e6e1d4',charcoal='#413e37',stone='#a38a69',cedar='#83765d';
const edge=(b,i,j)=>frame(b.poly[i],b.poly[j]);
const shrub=(x,z,width,height,colour='#5b7136',shape)=>({kind:'yard-shrub',c:[x,z],width,height,colour,shape});
const concrete=(d,...transverse)=>({...d,material:'concrete',joints:{longitudinal:true,transverse}});
const box=(x,z,a,b)=>[[x,z],[a,z],[a,b],[x,b]];
const gravel=(x,z,a,b)=>({material:'gravel',poly:box(x,z,a,b),driveable:true});
const lamp=(g,f,u,y)=>{
  g.box(f,u-.08,y,.16,.33,.21,.22,charcoal,'METAL');
  g.quad(f,u-.061,y+.046,.122,.22,.22,'#f8e8bb');
  g.box(f,u-.12,y+.33,.24,.06,.24,.26,charcoal,'METAL');
};

// 3369 looks south across the two brown doors toward the screened room.
// Its windows run above the bank, with the retaining cheeks below them.
function brownDoors(b,g) {
  const garage=edge(b,0,1),sunroom=edge(b,6,7);
  for(let i=0;i<4;i++){
    const u=.13+1.32*i;
    g.box(sunroom,u,.09,1.34,2.12,.124,.16,cream,'METAL');
    g.quad(sunroom,u+.049,.16,1.242,1.99,.139,[0,0,.135],'GLASS');
    g.quad(sunroom,u+.034,.91,1.26,.055,.155,cream);
    g.quad(sunroom,u+.642,.15,.039,2,.154,cedar);
  }
  g.box(sunroom,-.09,2.28,sunroom.L+.34,.132,.42,.55,cream,'METAL',{bottom:true});
  g.box(garage,-.04,-2.41,.28,2.81,1.59,1.62,'#b5aa92','CONCRETE',{back:true});
  g.box(garage,garage.L-.18,-2.42,.21,2.71,.91,.94,'#aba08a','CONCRETE',{back:true});
  for(const u of [1.26,4.45,5.07,8.23])g.box(garage,u,-2.15,.093,2.52,.13,.14,'#9c876f','WOOD');
  for(const u of [2.83,6.65]){
    g.box(garage,u-.128,-1.23,.256,.037,.174,.07,charcoal,'METAL');
    g.quad(garage,u-.33,-.19,.66,.044,.17,'#483928');
  }
  lamp(g,garage,4.76,-.72);
  g.box(garage,8.65,-2.15,1.21,.28,.57,.59,'#a39d8d','CONCRETE');
  // Windowed utility door, six upper lights and a painted lower panel.
  // The active entry stays on the other elevation at the surveyed porch.
  g.box(garage,8.66,-1.91,1.16,2.26,.124,.135,'#b3aa93','WOOD');
  g.quad(garage,8.744,-1.84,.992,2.104,.137,cream);
  for(const u of [8.83,9.108,9.386])for(const y of [-.57,-.203]){
    g.quad(garage,u,y,.241,.332,.15,[0,0,.105],'GLASS');
  }
  g.quad(garage,8.83,-1.67,.805,.983,.15,'#bfbba8');
  g.quad(garage,8.87,-1.63,.725,.903,.158,'#dfd9c7');
  g.box(garage,9.59,-.901,.072,.084,.222,.08,'#726747','METAL');
  const bank=Array.from({length:6},(_,i)=>{
    const d=i*.66, u=-.315-i*.052;
    // Follow the falling grade with short staggered courses of limestone.
    return {kind:'site-wall',material:'stone',colour:i%2?'#95856f':'#897b68',nearOnly:true,
      height:.925-.132*i,poly:[[u,d],[u+.44,d],[u+.39,d+.656],[u-.05,d+.656]]
        .map(([a,b])=>{const [x,,z]=garage.p(a,0,b);return [x,z];})};
  });
  // Brick cap and a small satellite dish above the screen.
  g.box(sunroom,3.18,1.56,.81,3.69,-.64,.69,'#89563f','BRICK',{back:true});
  g.box(sunroom,3.11,5.19,.95,.164,-.57,.83,'#ada69b','CONCRETE',{back:true});
  const dish=Array.from({length:12},(_,i)=>sunroom.p(4.46+.326*Math.cos(i*Math.PI/6),
    3.27+.287*Math.sin(i*Math.PI/6),-.45));
  g.face(dish,'#676868','METAL',sunroom.n);
  g.box(sunroom,4.433,2.39,.058,.81,-.49,.072,charcoal,'METAL');
  return {extra:[...bank,shrub(-117.02,-597.06,.71,.79),shrub(-117.07,-598.25,.64,.53,'#774336'),
    shrub(-129.14,-597.45,1.25,.57),shrub(-122.74,-597.43,.42,.54,'#42552a')],
    pads:[gravel(-125.6,-599.43,-118.9,-596.94)]};
}

function landing(b,g){
  const f=edge(b,1,2),front=edge(b,2,3);
  // Painted concrete base, downlead and the paired exposed electric boxes.
  g.box(f,1.32,-1.13,.079,4.24,.145,.086,cream,'METAL');
  for(const u of [1.36,1.66])g.box(f,u,-.45,.284,.39,.18,.18,'#807f76','METAL');
  for(const u of [1.25,2.22,4.9,5.86])g.quad(front,u,1.11,.18,1.12,.156,cream,'SIDING');
  g.box(front,.035,-1.61,.34,.44,.43,.48,'#41516b','METAL');
  g.box(front,.026,-1.19,.36,.058,.46,.52,'#283956','METAL');
  return {driveway:concrete(b.driveway,2.8,6.12,8.7),extra:[
    shrub(-102.45,-647.37,2.54,.54),shrub(-100.74,-647.41,1.47,.48,'#717a36'),
    shrub(-108.63,-633.7,.81,.69,'#93472e'),shrub(-107.9,-633.31,.87,.63,'#a14a41')]};
}

// Grassed centre between the two washed-gravel strips visible in 3374.
function workshop(b,g){
  const f=edge(b,3,0);
  g.box(f,-.19,2.82,f.L+.38,.19,.38,.4,cream,'METAL',{bottom:true});
  for(const u of [1.31,6.59]){
    g.box(f,u,-.96,.104,3.65,.168,.183,'#9f9584','METAL');
    lamp(g,f,u,1.52);
  }
  g.box(f,1.27,2.57,5.54,.094,.17,.23,'#9f9584','METAL');
  g.box(f,.42,-.78,.72,1.15,.85,.89,'#525751','METAL');
  g.box(f,.358,.37,.84,.09,.946,.98,charcoal,'METAL');
  // The long rear fence terminates at the short return behind the shed.
  const runs=[[-119.59,-656.54,-94.27,-654.17],[-119.59,-658.4,-94.27,-656.02]];
  const pads=runs.map(([x,z,a,v])=>({material:'gravel',driveable:true,
    poly:[[x,z-.42],[a,v-.45],[a,v+.45],[x,z+.42]]}));
  pads.push({material:'gravel',driveable:true,poly:[[-105.2,-653.67],[-97.42,-652.93],
    [-97.52,-651.84],[-101.51,-653.41],[-105.23,-652.53]]});
  return {pads,extra:[
    {kind:'board-fence',path:[[-93.28,-652.45],[-93.52,-659.21]],height:1.77,colour:'#78614c'},
    {kind:'yard-carport',c:[-97.38,-655.26]},
    {kind:'board-fence',path:[[-102.11,-653.51],[-97.06,-653.1]],height:1.52,colour:'#907555'},
  ],cars:[[94910,-103.56,-656.04,1.66,'suv',0xb2aba1,'crossover']]};
}

function split(b,g){
  const side=edge(b,4,5),front=edge(b,5,6);
  // Narrow end gable over the projecting bay. The taller side wall
  // carries the two windows, meter and foundation panels.
  g.box(side,-.14,2.38,side.L+.31,.137,.39,.43,cream,'METAL',{bottom:true});
  for(let u=.75;u<side.L;u+=1.37)g.quad(side,u,-.92,.03,1.24,.116,'#9d917d');
  g.box(front,-.11,2.35,front.L+.22,.132,.24,.31,cream,'METAL');
  lamp(g,front,.17,1.47);
  return {extra:[{kind:'travel-trailer',c:[-104.5,-676.39],nose:-1,stripe:true},
    shrub(-105.23,-675.02,1.07,.64),shrub(-105.65,-668.49,1.07,.59)],
    pads:[gravel(-113.47,-677.74,-100.68,-674.7)],
    cars:[[94911,-111.21,-673.28,1.535,'pickup',0x292a31,'crewcab']]};
}

function yellow(b,g){
  const f=edge(b,1,2);
  g.box(f,-.11,1.54,9.32,.134,.42,.49,cream,'METAL',{bottom:true});
  for(const u of [3.34,6.38,8.69])g.box(f,u,-1.21,.127,2.81,.12,.19,'#eae4c6','WOOD');
  // Timber fence boards, cross rails and a narrow panel at the garage.
  const side=edge(b,0,1);
  g.box(side,4.68,-1.44,1.22,2.38,.13,.18,cream,'WOOD');
  g.quad(side,4.79,-1.33,.99,2.15,.144,'#82765f','WOOD');
  g.quad(side,4.91,-.31,.74,1.02,.159,[0,0,.21],'GLASS');
  for(const u of [.23,3.43,6.75])lamp(g,f,u,.39);
  return {driveway:concrete(b.driveway,3.77,7.65),
    extra:[shrub(-134.37,-681.55,1.4,1.08),shrub(-134.2,-677.9,1.25,.5,'#5d622d'),
      {kind:'board-fence',path:[[-135.74,-681.9],[-132.11,-682.06]],height:1.71,colour:'#a28565'}]};
}

function evergreens(b,g){
  const f=edge(b,5,4);
  for (const u of [.23,3.73,7.01])lamp(g,f,u,1.48);
  g.box(f,-.075,2.46,9.22,.152,.33,.37,'#e2d9bb','METAL',{bottom:true});
  return {pines:[[-106.82,-696.32,6.68,2.22,1],
    [-102.27,-696.72,7.21,2.45,1],
    [-99.21,-696.41,5.93,1.99,1]],
    props:[{type:'hydrant',x:-114.75,z:-695.97,heading:0}],
    driveway:concrete(b.driveway,3.36,6.86,10.19),
    cars:[[94912,-109.72,-704.59,1.46,'suv',0xb4b5ad,'crossover']]};
}

function porch(b,g){
  // The railing sits forward of the window. The three lighter boards
  // flank the hanging planter and the small seat beside the door.
  const rail=frame([-132.27,-711.29],[-132.29,-718.01]);
  g.box(rail,3.02,.4,1.22,.11,-.76,.42,cedar,'WOOD',{back:true});
  for(const u of [3.11,4.05])g.box(rail,u,-.11,.081,.59,-.89,.084,cedar,'WOOD');
  g.box(rail,3.02,.49,1.22,.45,-1.11,.075,cedar,'WOOD',{back:true});
  g.box(rail,4.89,-.47,.5,.53,.41,.45,'#9f5738','PLAIN',{back:true});
  return {extra:[{kind:'travel-trailer',c:[-132.5,-727.06],nose:1},
    shrub(-131.04,-729.38,1.9,2.38,'#475831','cone'),shrub(-132.17,-716.58,1.16,.53),shrub(-132.2,-717.42,.81,.67,'#948a38')],
    driveway:concrete(b.driveway,3.45,7.33,10.55),
    pads:[gravel(-136,-728.48,-127.88,-725.94)],
    cars:[[94913,-130.91,-722.49,-1.64,'suv',0x43444a,'crossover']]};
}

function chalet(b,g){
  const end=edge(b,3,4);
  for(const u of [1.75,6.02])lamp(g,end,u,1.44);
  for(const u of [1.49,6.44])g.box(end,u,-.26,.11,2.63,.165,.17,'#473731','WOOD');
  g.box(end,1.45,2.21,5.15,.106,.24,.29,'#594131','WOOD',{bottom:true});
  return {extra:[shrub(-137.89,-730.46,4.11,3.33,'#3b5525'),shrub(-134.7,-730.54,3.77,2.67,'#415b31'),
    shrub(-130.34,-741.24,2.71,3.22,'#486230','cone'),shrub(-132.18,-741.85,1.68,1.73)],
    trees:[[-132.79,-752.86,9.75,3.72,4.17,3.37,22,1.58,'#475f28']]};
}

// The three duplexes share the same end-bay rhythm. The lower clapboard
// peak crosses in front of the tall stone panel above the paired doors.
function duplex(b,g){
  const f=b.id===124?edge(b,0,1):b.id===114?edge(b,3,0):edge(b,0,1);
  const height=b.id===124?3.21:b.id===114?2.73:2.62;
  for(const u of [.58, f.L-3.48]){
    g.box(f,u,-.36,2.92,1.02,.34,.45,stone,'STONE');
    g.box(f,u-.052,.65,3.03,.08,.39,.45,'#b59d7b','STONE');
    for(const y of [.085,.298,.513])g.quad(f,u,y,2.92,.019,.35,'#836b52');
    const m=u+1.46;
    for(const s of [-1,1]){
      const a=m+s*2.11;
      g.face([f.p(a,height,.59),f.p(m,height+.99,.59),f.p(m,height+1.06,.59),f.p(a,height+.079,.59)],cream,'METAL',f.n);
    }
  }
  for (const u of [5.89,11.84,17.78])lamp(g,f,u,1.62);
  for (const u of [4.3,19.38]){
    g.box(f,u-.52,-.31,1.04,.38,1.12,1.21,'#b7ad9c','CONCRETE');
    g.box(f,u-.65,-.45,1.3,.22,1.48,.41,'#aba190','CONCRETE');
  }
  const details=b.id===124?{cars:[[94914,-133.87,-819.82,-1.57,'suv',0xd1c5ae,'crossover']]}:
    b.id===114?{cars:[[94915,-131.75,-842.25,1.46,'suv',0xb8b9b3,'crossover']]}:
      {extra:[shrub(-137.48,-882.83,.94,.63),shrub(-137.34,-864.41,.98,.59)]};
  return {...details,drivewayFinish:concrete({},3.02,6.09,8.92)};
}

function garages(b,g) {
  const f=edge(b,1,2);
  for (const u of [.44,f.L-.44])lamp(g,f,u,1.59);
  if(b.id===69)return {cars:[[94916,-136.6,-948.54,-1.53,'suv',0xbbbbb1,'crossover']]};
  return {driveway:concrete(b.driveway,3.61,7.33,11.25,15.38,19.43),
    cars:[[94917,-145.95,-986.72,-1.56,'pickup',0x24252a,'extcab'],
      [94918,-144.08,-990.73,-1.52,'car',0xc6c7c4,'sedan2000']]};
}

const lots=[
  [181,-117.9,-596.9,[3369,3372],brownDoors],
  [167,-95,-631,[3370,3374,3376],landing],
  [164,-93.3,-642,[3373,3374],workshop],
  [160,-106.9,-661,[3373,3377],split],
  [158,-143.5,-662.9,[3375,3380],yellow],
  [151,-90.3,-700.1,[3378,3382],evergreens],
  [148,-134.1,-718.4,[3379,3381,3383],porch],
  [141,-158,-740.3,[3383,3384],chalet],
  [124,-137.1,-804.4,[3385],duplex],
  [114,-138.8,-857.1,[3386,3576],duplex],
  [98,-138.6,-861.7,[3575],duplex],
  [69,-141,-966.8,[3421],garages],
  [58,-161,-984.1,[3424,3428],garages],
];
const byId=new Map(lots.map(o=>[o[0],o]));
export function fitTomahawkFrontage(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const props=[],trees=[],pines=[],pads=[],cars=[];
  const parked=[...course.siteParking??[],...course.residentialParking??[],...course.thirdStreetParking??[]];
  const buildings=course.buildings.map(b=>{
    const lot=byId.get(b.id);
    if(!lot||b.fit?.frontageViews||b.kind!=='house'||!(b.fit?.streetReference||b.fit?.tomahawkViews)||!b.fit.features?.length||
      !b.roofParts?.length||!b.door||!b.driveway?.path||b.poly?.[0]?.[0]!==lot[1]||b.poly[0][1]!==lot[2])return b;
    const [,,,views,draw]=lot;
    const g=group({near:true});
    const {extra=[],trees:plant=[],pines:conifers=[],props:items=[],pads:areas=[],cars:bays=[],...fields}=draw(b,g);
    const tag=o=>({...o,views,source:'tomahawk-frontage'});
    props.push(...items.map(tag));
    trees.push(...plant);
    pines.push(...conifers);
    pads.push(...areas.map(tag));
    for(const bay of bays){
      const [id,x,z]=bay;
      if(!parked.some(([other,a,b])=>other===id||Math.hypot(x-a,z-b)<5))cars.push(bay);
    }
    return {...b,...fields,fit:{...b.fit,frontageViews:views,features:[...b.fit.features,...extra],
      streetDetails:[...(b.fit.streetDetails??[]),g.data()]}};
  });
  if(!buildings.some((b,i)=>b!==course.buildings[i]))return;
  course.buildings=buildings;
  if(cars.length)course.residentialParking=[...(course.residentialParking??[]),...cars];
  if(trees.length||pines.length){
    course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0]),...pines];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  }
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(pads.length)course.features={...course.features,
    surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
}
