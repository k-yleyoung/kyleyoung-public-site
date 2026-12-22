// Chillicothe Street References. The two approaches off Fair, the backs
// of the paired homes, and the long lot between Fair and Cedar Crest.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, siding, sash, door, garage, porch, drain, lamp, cladding, bush, bed, row } = frontage;
const concrete = (path,widths) => ({path,widths,material:'concrete'});
const panel = (a,b,colour='#ece9df') => ({kind:'board-fence',finish:'panel',height:1.74,path:[a,b],colour});
const ac = (x,z) => ({kind:'yard-ac',c:[x,z]});
const blackhawk = [-332.94,-833.9];
const fair = (camera,...views) => ({street:'North Fair Street',camera,views});
const rim = '#d1c4ae', veneer = '#85705e', oat = '#b8a88f';
const windowAt = (u,face='front') => ({...sash(u,.91,null,.81,1.19,face),frame:'#463f38',panes:[1,2]});
const deck = (a,b) => ({...porch(a,b,1.95,'none',0,{railing:true,deckColour:'#765239',
  balusterColour:'#492e22',colour:'#533721',stepSide:'left'}),face:'back'});

// Each side has its own entry and an overhead door behind the same
// narrow ledgestone pier. Preserve wallAt on the surveyed mid-block bays.
const pairs = new Map([
  [108,{anchor:[-345.6,-846],views:[3552,3556],centre:.504,floor:235.62,
    rear:[ac(-355.8,-860.21),ac(-357.36,-860.23)]}],
  [125,{anchor:[-370.1,-818.9],views:[3551,3470],centre:.499,floor:234.47,
    rear:[deck(.183,.314),deck(.686,.81),ac(-357.7,-804.53),ac(-359.29,-804.56)]}],
  [110,{anchor:[-376,-846.1],views:[3552,3556],centre:.503,floor:236.15}],
  [109,{anchor:[-412.2,-845.9],views:[3552,3556],centre:.499,floor:235.44}],
  [111,{anchor:[-436.8,-845.9],views:[3552,3546],centre:.484,floor:234.24}],
  [126,{anchor:[-394.3,-818.7],views:[3470,3550,1011],centre:.505,floor:234.81,
    rear:[deck(.183,.314),deck(.686,.81),ac(-387.1,-804.68),ac(-388.73,-804.62)]}],
]);

function paired(b,s) {
  if (b.fit?.parts?.length!==2) return b;
  const {centre:c,views,floor}=s;
  const left=c-.18, right=c+.18;
  const measured=b.fit.features?.filter(f=>f.kind==='garage-door')??[];
  const originalDoor=b.fit.features?.find(f=>f.kind==='door');
  const features=[
    ...[.081,left-.117,right+.117,.919].map(u=>windowAt(u)),
    {...door(left,'#473930',.31),...originalDoor},door(right,'#504536',.35),
    ...(measured.length===2?measured:[garage(c-.071,3.05,oat),garage(c+.071,3.05,oat)])
      .map(f=>({...f,colour:'#c1b098',panels:[4,4]})),
    cladding(.002,left-.047,'stone',veneer,.73),cladding(right+.047,.998,'stone',veneer,.73),
    cladding(c-.009,c+.009,'stone',veneer,.73),
    ...[left,right].map((u,i)=>porch(u-.038,u+.038,.86,'none',1,
      {postAt:i?.93:.07,postTrim:false,postWidth:.153,colour:rim})),
    lamp(left+.027),lamp(right-.027),drain(.017),drain(.981),
    ...[.098,.393,.603,.899].map(u=>windowAt(u,'back')),
    ...[.257,.744].map(u=>door(u,'#675947',.23,'back')),
    drain(.018,'back'),drain(.981,'back'),...(s.rear??[]),
  ];
  const style={...siding(oat,'#776c60',rim),form:'duplex'};
  const fit={floor,mailbox:false,blankFaces:['left','right'],parts:b.fit.parts.map(p=>({...p,eave:Math.max(p.eave,floor+2.56-p.datum)}))};
  let result;
  if (b.id===108 || b.id===125) {
    result=applyStreetFit(b,{streetReference:{street:'Blackhawk Drive',camera:blackhawk,views},
      style,fit,keep:()=>false,add:features});
    if (result===b) return b;
  } else {
    // The street cameras only show the repeated roofline in the distance.
    // Keep these as estimates using measured openings, not direct matches.
    result={...b,style:{...b.style,...style,wall2:null,details:[],shrubs:'none',garage:{type:'none',doors:0},
      porch:'none',chimney:'none',dormers:{count:0},frontGable:false,bay:'none'},
      fit:{...b.fit,...fit,blockViews:views,openings:'full',closeHipSoffits:true,features}};
  }
  if (b.id===108 && b.driveway?.path?.length===4) result.driveway={...b.driveway,
    path:[[-358.3,-837.47],[-358.24,-839.45],[-358.19,-842.1],[-358.14,-844.21]]};
  if (b.id===125 && b.driveway?.path?.length===3) result.driveway={...b.driveway,
    path:[[-358.17,-830.94],[-358.16,-825.73],[-358.2,-821.05]]};
  return result;
}

const sites=new Map([
  // Blue-grey gable end on the north side of Short Street. The broad
  // paved parking strip faces Short, with a narrow lane along its edge.
  [119,{anchor:[-297.3,-841.3],streetReference:fair([-332.61,-803.41],3468,3553),
    style:{...siding('#85929a','#6d6760',white),roof:'gable'},
    fit:{parts:[{c:[-301.2,-834.5],w:13.58,d:8.1,angle:3.123,ridgeDir:3.123,heading:'compass',
      type:'gable',datum:233.747,eave:3,ridge:4.7}]},
    add:[drain(.018),drain(.982),{kind:'gable-vent',u:.5,shape:'rect',y:3.39,w:.81,h:.36},
      ...[.154,.41,.73].map(u=>sash(u,1.01,coal,.86,1.26,'left')),drain(.032,'left'),
      door(.51,white,.44,'right'),lamp(.58,'right'),sash(.219,.92,coal,.85,1.21,'right'),
      panel([-305.42,-844.5],[-293.78,-844.53],'#a48c71')],
    planting:[...row([.194,.471,.891],1.22,.8,'#45662e'),bush(.065,1.35,1.25,'#3c5131',1.35),
      ...row([.109,.228,.434,.69,.776],1.52,.81,'#3a4e2e').map(p=>({...p,face:'left'}))],
    driveway:concrete([[-317.38,-810.78],[-317.39,-813.52],[-317.52,-818.64]],[12,11.78,11.49]),
  }],
  // White raised ranch. The photographed garage sits a storey below
  // the two north sashes and the stair turns left from the balustrade.
  [185,{anchor:[-309.6,-578.5],streetReference:{street:'Broken Arrow Road',camera:[-333.31,-604.7],views:[3478]},
    style:siding('#e6e3d5','#5b5a5b',white),
    fit:{floor:230.01,mailbox:false,foundation:{height:1.84,material:'concrete',colour:'#b8ae9f'},
      parts:[{c:[-304.7,-585.3],w:13.7,d:9.9,angle:3.135,ridgeDir:3.135,datum:228.33,
        eave:4.23,ridge:6.11,type:'hip',ridgeEnds:[[-304.72,-588.52],[-304.69,-583.4]]}]},
    amend:f=>f.kind==='chimney'?{height:7.05}:f.kind==='garage-door'?{sill:228.08,windows:4,panels:[4,4]}:
      f.kind==='porch'&&f.face==='front'?{stepSide:'left',stepRailColour:white,deckColour:'#b6b3aa',stepWidth:1.25}:
      f.kind==='window'?{frame:white,panes:[2,2]}:null,
    add:[drain(.017),drain(.979),lamp(.609),drain(.028,'left'),
      {kind:'board-fence',finish:'woven-wire',height:1.05,colour:'#524a41',path:[[-298.96,-592.18],[-298.88,-600.31]]}],
    planting:[bush(.911,1.14,.98,'#557031',2.41),bush(.323,.84,.49,'#798342',6.29)],
  }],
]);

// 3476/77 show separate dark garage leaves, a pale cross gable and a
// long vinyl fence on the north side of the three-way concrete approach.
function stoneHouse(b) {
  if (b.fit?.parts?.length!==6 || b.driveways?.length!==3) return b;
  const result=applyStreetFit(b,{
    streetReference:fair([-330.67,-635.9],3477,3476),
    style:{...siding('#e6e1d6','#414147',white),wall2:{colour:'#ae9e83',material:'stone',where:'lower'}},
    fit:{wallEaves:'split',mailbox:false,parts:[
      ...b.fit.parts,
      // Carry the rear cross gable over the angled projection. The
      // registered ridge stops short and leaves the north wall exposed.
      {c:[-376.87,-672.22],w:13.02,d:12.92,angle:.09521,ridgeDir:.09521,
        heading:'compass',type:'gable',eave:3.2,ridge:6.42,datum:226.578,continuous:true},
    ]},
    keep:f=>f.kind!=='garage-door',
    amend:f=>f.kind==='window'?{frame:white,panes:[2,2],u:f.u===.739?.713:f.u}:
      f.kind==='porch'&&f.face!=='right'&&f.roof==='gable'?{colour:'#76523c',roofRise:1.17,gableFill:true,gableColour:'#734a2e'}:null,
    add:[garage(.202,4.89,'#452d29','right'),garage(.469,2.72,'#49332c','right'),
      lamp(.352,'right'),lamp(.556,'right'),drain(.022,'right'),drain(.587,'right'),
      {...porch(.038,.352,.71,'gable',0,{roofOnly:true,roofRise:2.23,gableFill:true,
        gableMaterial:'siding',gableColour:'#e6e1d6'}),face:'right'},
      {...sash(.233,.91,null,.86,1.18,'back'),panes:[2,2]},drain(.039,'back'),
      panel([-360.49,-668.82],[-359.61,-679.72]),panel([-359.61,-679.72],[-387.58,-682.38]),
      panel([-387.58,-682.38],[-389.27,-669.81]),
    ],
    planting:[bed(.636,3.81,1.12,6,'#eee5ca'),...row([.626,.694,.803],.92,.57,'#526937')],
  });
  if (result===b) return b;
  const drive=concrete([[-334.54,-662.95],[-339.82,-663.09],[-346.36,-662.55],
    [-351.48,-662.01],[-354.41,-662.31]],[10.29,9.16,8.65,9.1,9.74]);
  const sweep=concrete([[-385.17,-624.8],[-385.47,-631.19],[-385.85,-640.52],[-384.27,-646.38],
    [-377.21,-649.19],[-368.47,-650.57],[-360.32,-651.5],[-355.21,-651.53],[-352.09,-653.39],
    [-350.69,-656.69],[-350.45,-660.45]],[7.8,4.9,4.14,4.79,5.73,6.1,6,5.96,5.91,6.52,6.78]);
  const diagonal=concrete([[-385.47,-631.19],[-379.99,-634.61],[-370.22,-641.76],[-362.12,-647.96],[-357.09,-651.69]],
    [4.5,4.2,4.62,5.31,5.58]);
  return {...result,driveways:[drive,sweep,diagonal]};
}

// Tree positions follow the spaces between garage aprons. The shorter
// crowns across the upper bank are the line of ornamentals in 3556.
const trees=[
  [108,[-365.46,-840.35,4.65,1.78,1.67,1.42,22,1.26,'#607e33']],
  [125,[-350.64,-825.79,5.14,2.04,1.93,1.62,41,1.38,'#587234']],
  [110,[-395.44,-840.36,4.58,1.83,1.98,1.56,36,1.18,'#626f39']],
  [126,[-380.22,-825.33,4.73,1.86,1.74,1.48,29,1.31,'#657d38']],
  [109,[-425.74,-840.59,4.27,1.72,1.73,1.34,14,1.06,'#506d33']],
  [127,[-425.81,-825.02,5.19,1.69,1.63,1.79,51,1.63,'#597932']],
  // 1002 and 3545 show one tree on this lawn, already planted at -380.42, -762.52. Height 0 keeps the place.
  [135,[-380.48,-761.69,0,0,1.72,1.58,43,1.21,'#5e7036']],
  [136,[-365.37,-762.89,4.96,1.93,1.86,1.71,33,1.41,'#4e7035']],
  [72859673,[-345.89,-640.81,4.01,2.04,2.13,1.91,23,.51,'#455f2d']],
  [72859673,[-385.65,-685.91,10.41,4.52,5.13,4.43,48,1.92,'#4b6e34']],
  [72859673,[-375.13,-686.87,12.14,5.26,5.88,5.18,71,2.25,'#4e6d28']],
  ...Array.from({length:9},(_,i)=>[108,[-353.4-3.74*i,-866.2+.03*i,2.29+i%3*.23,
    1.17,1.18,1.1,14+11*i,.66,i%2?'#637d35':'#526c37']]),
];
const fixtures=[
  [108,{type:'mailbox',x:-337.7,z:-842.83,heading:1.56,views:[3552]}],
  [108,{type:'mailbox',x:-337.59,z:-864.68,heading:1.56,views:[3556]}],
  [119,{type:'light',x:-327.98,z:-814.96,heading:3.18,views:[3468]}],
  [185,{type:'hydrant',x:-325.96,z:-579.83,heading:4.71,views:[3478]}],
  [185,{type:'pole',x:-319.71,z:-600.92,heading:1.56,views:[3478]}],
  [185,{type:'pole',x:-292.59,z:-601.05,heading:1.56,views:[3478]}],
];

function verges(course,applied) {
  const selected=items=>items.filter(([id])=>applied.has(id)).map(([,v])=>v);
  const crowns=selected(trees);
  course.photoTrees=[...(course.photoTrees??[]),...crowns.map(p=>[...p.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  if (applied.has(72859673)) course.treeSpecies=[...(course.treeSpecies??[]),[-345.89,-640.81,'pine']];
  const bays=selected([
    [119,[94100,-321.36,-815.05,-.031,'pickup',0xa03b2a,'extcab']],
    [185,[94101,-307.16,-596.49,3.13,'pickup',0xebe7dd,'extcab']],
  ]);
  if (bays.length) course.residentialParking=[...(course.residentialParking??[]),...bays];
  const props=selected(fixtures).map(p=>({...p,source:'blackhawk'}));
  const poles=props.filter(p=>p.type==='pole');
  if(poles.length===2) poles[1].prev=poles[0];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  // Leave the road and the approaches at each intersection exposed.
  // Surveyed walks and drives still take precedence over the grass.
  const areas=selected([
    [108,[-440.31,-858.2,-337.42,-838.16]], [108,[-385,-871.95,-337.3,-858.2]],
    [125,[-440.31,-829.56,-337.8,-805.8]], [125,[-423.61,-805.8,-337.79,-787.06]],
    [136,[-399.78,-784.82,-337.32,-758.57]],
    [119,[-329.56,-842.4,-296,-812.33]], [185,[-326.41,-600.96,-299.92,-576.15]],
    [72859673,[-398.2,-702.79,-335.48,-629.28]],
  ]);
  course.mownLawns=[...(course.mownLawns??[]),...areas.map(bounds=>({bounds,spacing:1.29}))];
  course.frontageGrass=[...(course.frontageGrass??[]),...areas.map(([l,t,r,b])=>({sections:[[[l,t],[l,b]],[[r,t],[r,b]]]}))];
  if (applied.has(125) && course.roads) course.roads=course.roads.map(r=>
    r.id===18569007 && [67,68].includes(r.a) && r.width===7 && !r.sidewalkPaths ?
      {...r,sidewalk:'none'} : r);
}

// The reverse angles show the service condensers and rear openings
// between matching wings. Retain the original street references.
const returns=new Map([
  [127,{anchor:[-424.4,-818.5],views:[3546,3550],blank:['right'],
    add:[ac(-419.02,-804.39),ac(-417.42,-804.39),windowAt(.099,'back'),windowAt(.897,'back')]}],
  [134,{anchor:[-430.5,-783.7],views:[3549],blank:['left'],
    add:[ac(-419.5,-784.51),ac(-418.08,-784.48),windowAt(.106,'back'),windowAt(.911,'back')]}],
  [135,{anchor:[-382.1,-768.2],views:[3543,3545],blank:['left','right'],
    add:[{kind:'deck-chair',c:[-382.72,-767.69],width:.59,height:1.02,elevation:232.04,heading:3.18,colour:'#814733'}]}],
  [136,{anchor:[-345.2,-782.5],views:[3469,3473],blank:['right'],
    add:[windowAt(.091,'back'),windowAt(.88,'back'),door(.26,'#594932',.31,'back'),door(.73,'#594932',.31,'back'),
      ac(-357.95,-783.96),ac(-356.49,-783.92)]}],
]);
function completeReturn(b,spec) {
  if (!b.fit?.streetReference || b.fit?.sideViews || b.style.form!=='duplex') return b;
  return {...b,fit:{...b.fit,sideViews:spec.views,blankFaces:spec.blank,
    features:[...b.fit.features,...spec.add]}};
}

export function fitBlackhawkVerges(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const spec=pairs.get(b.id)??sites.get(b.id)??returns.get(b.id);
    const anchor=b.id===72859673?[-369.14,-669.46]:spec?.anchor;
    if (!anchor || b.kind!=='house' || b.fit?.blockViews ||
      b.poly?.[0]?.[0]!==anchor[0] || b.poly[0][1]!==anchor[1]) return b;
    if (b.fit?.streetReference && !returns.has(b.id)) return b;
    const result=returns.has(b.id)?completeReturn(b,spec):pairs.has(b.id)?paired(b,spec):
      b.id===72859673?stoneHouse(b):applyStreetFit(b,spec);
    if (result===b) return b;
    if (b.id===185 && b.driveway?.path?.length===4) result.driveway={...b.driveway,
      path:[[-307.29,-602.91],...b.driveway.path.slice(1)]};
    applied.add(b.id);
    return result;
  });
  if (applied.size) verges(course,applied);
}
