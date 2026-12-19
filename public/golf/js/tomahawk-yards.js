// Additional angles in Chillicothe Street References, following the west
// side of Tomahawk down to Adam. Keep the footprints, door coordinates,
// measured roof sections and prior photo citations on each property.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';

const { white, coal, lamp, drain, door, garage, porch, sash, bed, bush, cladding } = frontage;
const strip=(path,widths,material='concrete')=>({path,widths,material});
const shrub=(c,width,height,colour,shape)=>({kind:'yard-shrub',c,width,height,colour,shape});
const fence=(a,b)=>({kind:'board-fence',path:[a,b],height:1.18,finish:'woven-wire',colour:'#88877c'});
const vent=(u,y,w)=>({kind:'gable-vent',face:'front',u,y,w,h:w,shape:'round'});

// 3432 shows that the natural timber deck is on the carport side of
// the shuttered window. 3427 looks under the shallow roof from the south.
function ranch(b) {
  const features=b.fit.features.filter(f=>f.face==='right'||f.face==='left'||f.face==='back');
  features.push(
    {...garage(.133,3.71,white,'front',6.81),h:2.22,soffitDepth:.55,shelving:true,wallAt:[-144.56,-1033.38]},
    sash(.325,1.11),door(.437,'#c5bdab',1.12),lamp(.483),sash(.564,1.16,coal),
    sash(.815,1.03,coal,.84,1.26),drain(.017),drain(.985),
    porch(.27,.638,2.59,'none',0,{deckColour:'#be9b76',colour:'#c2a37d',stepAt:.074,
      railing:[.18,1],sideRails:true,balusterColour:'#d9b68a',skirt:'lattice',stepSide:'left'}),
    porch(.027,.98,2.83,'shed',3,{face:'left',postWidth:.114,postTrim:false,
      eave:2.23,roofRise:.31,steps:false,colour:'#dedccf',concreteColour:'#bcbab2'}),
  );
  return {...b,style:{...b.style,shrubs:'none'},driveway:strip([b.driveway.path[0],[-133.55,-1032.64],[-139.6,-1032.99],[-144.26,-1033.27]],
      [5.47,4.74,4.41,4.17],'gravel'),
    fit:{...b.fit,features,planting:[],mailbox:false}};
}

// An uninterrupted brick return with tall sashes. The front elevation
// was previously filled by the procedural window pattern.
function corner(b) {
  const features=b.fit.features.filter(f=>f.face!=='left'||f.kind!=='window');
  features.push(...[.157,.456,.782].map(u=>sash(u,.92,null,1.01,1.39,'left')),
    sash(.127,1.09,null,.91,1.43),sash(.31,1.89,null,.85,1.52),door(.49,'#71533e',.56),
    lamp(.458),sash(.607,1.93,null,.85,1.52),garage(.86,4.53,white),drain(.714),drain(.989));
  return {...b,driveway:strip([[-122.65,-1028.77],[-117.7,-1028.6],[-111.5,-1028.37],[-106.2,-1028.28]],
    [5.91,5.22,5.11,5.02]),fit:{...b.fit,features,planting:[bush(.649,1.3,.66,'#516739')]}};
}

// Parked cars obscure much of the detached garage. Retain the two bays
// and the side service entrance, aligning their apron below the porch.
function doubleBay(b) {
  const features=b.fit.features.map(f=>f.kind==='garage-door'?{...f,panels:[4,4]}:f);
  features.push(drain(.012),drain(.984),lamp(.5),
    shrub([-140.37,-983.51],2.12,.68,'#65752d'),shrub([-138.94,-983.61],1.36,.57,'#88973f'));
  return {...b,driveway:strip([[-128.87,-988.49],[-134.4,-988.57],[-141.1,-988.72],[-146.9,-988.73],[-150.75,-988.63]],
    [7.78,6.73,8.44,8.67,8.41]),fit:{...b.fit,features,mailbox:false}};
}

function carport(b) {
  // The three off-white posts already occupy the surveyed south edge.
  // Carry the house roof finish across the cover without closing the bay.
  return {...b,coverThickness:.14,coverPostWidth:.125,
    style:{...b.style,roofColour:'#59685f',trim:'#ede9d4'},
    fit:{...b.fit,continuousCover:true}};
}

function vine(b) {
  return {...b,fit:{...b.fit,mailbox:false,features:[...b.fit.features,
    shrub([-105.49,-950.25],1.71,1.58,'#354c23'),shrub([-104.46,-950.16],1.09,1,'#496124')]}};
}

function ramp(b) {
  return {...b,driveway:strip([...b.driveway.path.slice(0,-2),[-137.4,-948.65],[-140.51,-948.71]],
      b.driveway.widths,'gravel'),
    fit:{...b.fit,mailbox:false,features:[...b.fit.features,{kind:'yard-bin',c:[-142.1,-944.66]},
      shrub([-137.01,-951.75],1.17,.48,'#6d763c')]}};
}

// The tall, pale metal outbuilding is partly concealed behind the hip
// roof in 3423. Only its east wall, roof and fence are clearly visible.
function outbuilding(b) {
  const path=[[-127.86,-904.71],[-138.56,-904.58],[-147.6,-904.36],[-155.85,-903.91],
    [-161.2,-903.4],[-164.31,-904.02],[-165.94,-906.16],[-166,-909.15]];
  return {...b,style:{...b.style,wall:'metal',wallColour:'#d4c4b8',roofMaterial:'metal',roofColour:'#864e4e',
      wall2:null,shutters:null,details:[],trim:'#814f44',source:'seen'},
    driveway:strip(path,[4.26,3.73,3.69,3.81,4.08,4.41,4.51,4.79],'gravel'),
    fit:{...b.fit,outlineWalls:true,openings:'full',mailbox:false,planting:[],
      features:[garage(.529,4.76,'#dfd7c6'),door(.149,'#cbbea7',1.4),drain(.044),drain(.96),
        fence([-161.21,-921],[-161.23,-928.26]),fence([-161.23,-928.26],[-149.91,-928.32])]}};
}

function hip(b) {
  const features=b.fit.features.map(f=>f.kind==='garage-door'?{...f,h:2.13,panels:[1,5]}:f);
  features.push(shrub([-140.49,-927.21],.76,.64,'#6d8435'),shrub([-143.74,-927.19],.83,.73,'#526d29'),
    shrub([-145.82,-930.63],1.88,.74,'#4b6c31'));
  return {...b,fit:{...b.fit,features,mailbox:false}};
}

// Three matching duplexes. The large gable is faced in patterned stone,
// the lower intersecting gables in horizontal siding. Keep the measured
// off-centre ridges and the arched sashes under the two small peaks.
function duplex(b) {
  const style={...b.style,wall2:{where:'gables',material:'stone',colour:'#a08265'}};
  const features=b.fit.features.map(f=>{
    if(f.kind==='porch' && f.roofOnly) return {...f,gableFill:true,gableColour:style.wallColour,
      gableMaterial:'siding',colour:'#d1c6b2'};
    if(f.kind==='garage-door') return {...f,panels:[2,4],...(f.openDepth?{shelving:true}:{})};
    return f;
  });
  if (b.id!==98) features.push(vent(.375,b.id===124?3.64:3.18,.43),
    cladding(.514,.739,'stone','#a08265',b.id===124?3.35:2.85,2.29));
  const planting=[...b.fit.planting];
  if(b.id===114) planting.push(bed(.91,3.48,1.27,4,'#e0b751',1.6));
  if(b.id===124) planting.push(bed(.915,3.33,1.24,4,'#bd6a82',1.62));
  const driveway=b.id===98?strip([...b.driveway.path.slice(0,-1),[-138.27,-874.03]],b.driveway.widths):b.driveway;
  return {...b,style,driveway,fit:{...b.fit,features,planting}};
}

// 3390 looks straight down the shared driveway. The central brick
// projection has a garage door for each home, with a dormer each side.
function adam(b) {
  const features=b.fit.features.filter(f=>f.kind!=='garage-door'&&f.kind!=='lantern');
  features.push(garage(.441,3.18,'#c9baaa'),garage(.579,3.18,'#c9baaa'),lamp(.371),lamp(.651),
    vent(.509,5.02,.49),...[.259,.753].map(u=>({kind:'dormer',face:'front',style:'gable',u,
      w:1.89,wallHeight:1.34,setback:1.62,colour:'#a17b64',material:'brick',roofRise:.7})),
    shrub([-93.49,-834.71],2.25,1.96,'#344b28'),shrub([-76.23,-834.52],2.01,1.78,'#425832'));
  return {...b,fit:{...b.fit,features,mailbox:false}};
}

const sites=new Map([
  [38,[[-144.7,-1048.2],[3432,3427],ranch]],
  [40,[[-96.9,-1048.4],[3433],corner]],
  [58,[[-161,-984.1],[3424,3428],doubleBay]],
  [67,[[-97.5,-966.3],[3422,3426],vine]],
  [1067,[[-107.26,-955.44],[3422,3426],carport]],
  [69,[[-141,-966.8],[3421,3428],ramp]],
  [84,[[-150.3,-908.6],[3574],hip]],
  [85,[[-160.9,-920.7],[3423,3574],outbuilding]],
  [98,[[-138.6,-861.7],[3575,3576],duplex]],
  [114,[[-138.8,-857.1],[3386,3388,3576],duplex]],
  [124,[[-137.1,-804.4],[3385,3387],duplex]],
  [122,[[-96.6,-827.9],[3389,3390],adam]],
]);

// The paired mailboxes and the two power pedestals by the Adam turn are
// offset from both the concrete apron and the automatic curb boxes.
const fixtures=[
  [38,{type:'mailbox',x:-130.62,z:-1028.31,heading:1.56,views:[3432]}],
  [58,{type:'mailbox',x:-130.01,z:-993.51,heading:1.56,views:[3424]}],
  [67,{type:'mailbox',x:-120.85,z:-956.65,heading:-1.58,views:[3422]}],
  [69,{type:'mailbox',x:-129.63,z:-944.14,heading:1.56,views:[3421]}],
  [84,{type:'mailbox',x:-129.36,z:-916.31,heading:1.56,views:[3574]}],
  [98,{type:'mailbox',x:-129.22,z:-865.31,heading:1.56,views:[3388]}],
  [98,{type:'mailbox',x:-129.22,z:-864.88,heading:1.56,views:[3388]}],
  [114,{type:'dale-service',x:-130.86,z:-836.92,heading:1.56,views:[3386]}],
  [114,{type:'dale-service',x:-131.54,z:-836.92,heading:1.56,views:[3386]}],
  [122,{type:'mailbox',x:-90.75,z:-846.48,heading:0,views:[3389,3390]}],
];
const crowns=[
  [38,[-153.26,-1057.64,2.59,1.11,1.05,1.14,30,.82,'#73913b']],
  [40,[-111.76,-1041.83,10.78,3.83,4.22,3.57,17,2.11,'#50772d']],
  [58,[-146.54,-981.56,11.82,4.63,4.55,4.84,35,1.89,'#435e31']],
  [122,[-77.74,-834.39,4.47,2.27,2.53,1.95,35,1.18,'#557733']],
];
const lawns=[
  [38,[-157,-1063,-130.56,-1014]],[40,[-121.52,-1057,-100,-1023]],
  [58,[-158,-997,-130.31,-979]],[85,[-164,-927,-129.25,-898]],
  [114,[-139,-858.62,-129,-832.32]],[124,[-138,-830.5,-129,-800]],
];
// Short concrete flares between the surveyed/private strips and the public
// curb. Keep these separate from the existing wall-to-verge measurements.
const apron=(id,road,outer,inner)=>{
  const section=([x,z,width])=>[[x,z-width/2],[x,z+width/2]];
  return [id,{id:'tomahawk-'+id,road,kind:'driveway',apron:true,sections:[section(outer),section(inner)]}];
};
const aprons=[
  apron(38,18569824,[-128.79,-1032.24,5.99],[-130.53,-1032.34,5.46]),
  apron(114,18569514,[-127.6,-845.51,12.28],[-130.08,-845.48,11.78]),
  apron(124,18569514,[-126.76,-817.68,12.56],[-129.02,-817.88,11.8]),
];
export function fitTomahawkYards(course) {
  if (!hasChillicotheCivicMap(course)||!course.buildings?.length) return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!==(b.id===1067?'carport':'house')||b.venue||b.fit?.tomahawkViews) return b;
    const [[x,z],views,apply]=site;
    if(b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z) return b;
    if(![85,1067].includes(b.id)&&!b.fit?.features?.length) return b;
    if([38,69,98].includes(b.id)&&!b.driveway?.path?.length) return b;
    if([98,114,124].includes(b.id)&&!b.fit?.planting?.length) return b;
    const next=apply(b);
    applied.add(b.id);
    return {...next,fit:{...next.fit,tomahawkViews:views}};
  });
  if (!applied.size) return;
  const selected=rows=>rows.filter(([id])=>applied.has(id)).map(([,value])=>value);
  const trees=selected(crowns),bounds=selected(lawns);
  course.frontagePavement=[...(course.frontagePavement??[]),...selected(aprons)];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(p=>[...p.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),
    ...selected(fixtures).map(item=>({...item,source:'tomahawk-yards'}))];
  course.mownLawns=[...(course.mownLawns??[]),...bounds.map(bounds=>({bounds,spacing:1.37}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...bounds.map(([l,t,r,b])=>({
    sections:[[[l,t],[l,b]],[[r,t],[r,b]]],
  }))];
}
