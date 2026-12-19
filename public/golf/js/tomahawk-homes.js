// Tomahawk Road from Broken Arrow to the Mohawk approach. Coordinates in
// metres, view numbers from Chillicothe Street References. Hidden sides,
// porch depths and planting offsets are inferred. Retain measured footprints,
// entries, roof returns and adjacent homes with earlier street references.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';

const { white,cream,coal,brick,siding,garage,sash,door,picture,porch,bed,bush,row,cladding,drain,lamp } = frontage;
const homes = new Map();
function record(id, anchor, camera, views, options) {
  homes.set(id, { anchor, streetReference: { street:'Tomahawk Road',camera,views }, ...options });
}
const gable = (u0,u1,roofRise,colour) => porch(u0,u1,.47,'gable',0,{
  roofOnly:true,roofRise,gableFill:true,gableColour:colour,gableMaterial:'siding',
});
const fence = (path,height=1.64) => ({kind:'board-fence',height,path,colour:'#b49d7b'});
const service = (face,u) => ({kind:'service-meter',face,u});
const base = (floor,height=.24,colour='#9b9994') => ({floor,foundation:{height,material:'concrete',colour}});

// Tie into the south end of the Mohawk survey, heading toward Broken
// Arrow. The intermediate spans through the woods are interpolated.
function extendLines(course) {
  const props=course.surveyedStreetProps;
  let prev=props?.find(p=>p.type==='pole' && p.x===-119.57 && p.z===-1018.8);
  if (!prev || props.some(p=>p.source==='tomahawk-east')) return;
  const run=[
    [-119.48,-984.35,3428,1],[-119.12,-963.5,3425],[-118.86,-920.5,3422],
    [-118.99,-883.5],[-118.46,-840.67],[-117.62,-806.75],[-116.53,-771.2],
    [-115.67,-731.8,3382,-1],[-114.92,-694.5,3378],[-114.7,-654.4,3373],[-114.4,-624.5,3369,1],
  ];
  // Falling poles find both adjacent spans by object identity.
  const poles=[];
  for (const [x,z,view,transformer] of run) {
    const heading=Math.atan2(x-prev.x,prev.z-z);
    const pole={type:'pole',x,z,heading,source:'tomahawk-east',views:view?[view]:[],
      prev,transformer};
    poles.push(pole);
    prev=pole;
  }
  course.surveyedStreetProps=[...props,...poles];
}

export function fitTomahawkHomes(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings?.length) return;
  const lawns=[];
  let connected=0;
  course.buildings=course.buildings.map(b=>{
    const s=homes.get(b.id);
    if (!s || b.kind!=='house' || b.venue || b.fit?.streetReference || !b.roofParts?.length ||
        b.poly?.[0]?.[0]!==s.anchor[0] || b.poly[0][1]!==s.anchor[1]) return b;
    const result=applyStreetFit(b,s);
    if (result===b) return b;
    if ([52,69,98,151,167].includes(b.id)) connected++;
    if (b.id===158 && b.fit?.parts?.length===3) {
      // Give the upper wing and lower garage their own grade. Without
      // a datum the lowest corner of this sloping lot flattens both roofs.
      result.fit.parts=b.fit.parts.map((p,i)=>({...p,datum:i?232.08:231.84,minEave:i?1.51:2}));
    }
    if (s.lawn) lawns.push({bounds:s.lawn,spacing:1.68});
    // Run each surveyed approach into the pavement and stop at the facade.
    if (s.drive && b.driveway) {
      const {path, widths, material}=s.drive;
      result.driveway={...b.driveway,path,widths,material};
    }
    return result;
  });
  if (lawns.length) course.mownLawns=[...(course.mownLawns??[]),...lawns];
  if (connected===5) extendLines(course);
}

const drive = (path,widths,material='concrete')=>({path,widths,material});
const brokenArrow=[-126.57,-618.5], split=[-122.09,-655.93], rise=[-121.89,-685.65];
const west=[-121.56,-715.36], north=[-122.3,-744.97];
const bend=[-124.43,-938.99], carport=[-124.8,-968.97], top=[-125.13,-999.1];

// Looking south across Broken Arrow: the single broad garage in the old
// model is a pair of brown doors with a narrower pedestrian door beside it.
record(181,[-117.9,-596.9],brokenArrow,[3369,3372],{
  style:{...siding('#e0d0b5','#69594e','#d2bda4'),roof:'hip',chimney:'brick'},
  keep:f=>f.kind!=='garage-door',
  add:[...[-120.71,-124.54].map((x,i)=>({...garage(.54+i*.24,2.95,'#604434','left'),
    wallAt:[x,-596.86],sill:236.03,h:2.16,panels:[1,5]})),
    {...door(.93,'#bcb39e',1.3,'left'),wallAt:[-126.93,-596.81],floorOffset:-1.66},
    drain(.02,'left'),drain(.973,'left'),lamp(.655,'left')],
  planting:[...row([.23,.985],1.17,.52,'#5e6643').map(f=>({...f,face:'left'}))],
  drive:drive([[-122.22,-611.88],[-121.39,-607.84],[-121.01,-602.99],[-122.33,-597.14]],[8.6,7,6.78,7.14],'gravel'),
});

// The steps are between the basement garage and the basement sash.
// Light siding sits on a painted concrete band with brick by the entry.
record(167,[-95,-631],split,[3370,3371,3372,3374,3376],{
  style:{...siding('#c9b9a3','#7c7362'),chimney:'brick',chimneySide:'right',form:'raised-ranch'},
  fit:{...base(236.27,1.2,'#94989b'),parts:[{w:15.5,d:10.63,c:[-100.4,-638.68],
    type:'gable',angle:3.126,ridgeDir:3.126,heading:'compass',datum:234.62,eave:4.82,ridge:6.82}]},
  keep:()=>false,
  add:[garage(.127,2.54,white),garage(.344,2.54,white),lamp(.237),
    sash(.145,1.05,'#e6dfcd',1.09,1.19),sash(.381,1,'#e6dfcd',1.09,1.19),
    door(.602,'#704837',.63),lamp(.652),picture(.834,2.49,1,1.35),
    cladding(.529,.682,'brick','#884d37',2.83,-1.4),
    {...sash(.835,1.66,null,-.68,.82),layout:'double-vertical'},
    porch(.505,.715,1.72,'gable',2,{postTrim:false,postWidth:.11,roofRise:.87,stepAt:.48,
      stepRails:true,railing:true,treadWidth:1.38,concreteColour:'#aaa297',gableFill:true,gableColour:'#c4b59d'}),
    drain(.012),drain(.989),service('left',.758)],
  planting:[bed(.85,4.05,1.28,7,'#da7162'),...row([.789,.912],1.14,.74,'#43562c'),
    {...bed(.174,2.6,.81,6,'#cf684a'),face:'right'}],
  lawn:[-116,-643,-94,-620],
  drive:drive([[-116.1,-645.5],[-113.1,-645.96],[-109.6,-646.28],[-105.91,-645.96]],[9.12,9.6,10.1,7.01]),
});
record(164,[-93.3,-642],split,[3374,3376],{
  fit:{mailbox:false},
  style:{wall:'metal',wallColour:'#c4b9a3',roofMaterial:'metal',roofColour:'#8f9088',trim:'#ece7d8'},
  amend:f=>f.kind==='garage-door'?{w:4.91,panels:[1,7],colour:'#e9e9e5'}:null,
  add:[lamp(.117),lamp(.886),drain(.014),drain(.986)],
  drive:drive([[-109.55,-649.65],[-105.4,-650.15],[-101.5,-650.85],[-95.85,-649.48],[-93.62,-646.26]],
    [4.25,4.84,5.32,5.68,5.27]),
});

record(158,[-143.5,-662.9],split,[3375,3380],{
  style:{...siding('#ece3b7','#977f68','#e6dfc8'),roof:'hip',form:'raised-ranch',wall2:{where:'lower',colour:'#935d49',material:'brick'}},
  fit:{floor:232.97,outlineWalls:false,foundation:{height:1.02,material:'brick',colour:'#9c563c'},wallEaves:'split'},
  amend:f=>f.kind==='garage-door'?{colour:'#e9e2cd',windows:true,panels:[4,4]}:
    f.kind==='window'?{u:f.u<.65?.605:.841,...(f.y>0?{shutters:'#436477',y:.79,h:1.13}:{})}:null,
  add:[{...lamp(.18),y:1.04},{...lamp(.335),y:1.04},drain(.014),drain(.43),drain(.985),
    service('left',.65),
    fence([[-144,-661.98],[-136.62,-662.12]]),fence([[-144,-661.98],[-144.3,-652.81]]),
    fence([[-135.99,-682.74],[-140.18,-687.5]],1.41)],
  lawn:[-135.1,-686.6,-124.6,-662.4],
  drive:drive([[-123.71,-667.75],[-127.55,-667.29],[-131.47,-666.85],[-134.86,-666.69]],[8.12,7.85,7.42,6.68]),
});
record(160,[-106.9,-661],rise,[3373,3374,3377],{
  style:{...siding('#ccc2ad','#726557'),form:'split-level'},
  fit:{wallEaves:'split'},
  add:[drain(.026),drain(.976),lamp(.275),sash(.35,.67,null,1.83,.92,'right'),
    sash(.731,.81,null,1.74,1.04,'right'),service('right',.42),
    {kind:'yard-ac',c:[-102.69,-659.53]}],
  planting:[bush(.917,1.23,.66),{...bush(.15,2.02,1.23),face:'right'}],
  drive:drive([[-117.4,-673.32],[-112.6,-673.54],[-109.4,-673.38],[-106.89,-672.86]],
    [5.36,4.91,4.25,3.37],'gravel'),
  lawn:[-115.76,-685.1,-97.21,-655.2],
});
record(151,[-90.3,-700.1],rise,[3378,3382],{
  style:brick('#95583e','#997551','#ded2bd'),fit:{outlineWalls:false},
  add:[lamp(.846),lamp(.68),service('left',.571),sash(.55,1.27,'#584436',.77,1.23,'left'),
    sash(.65,.91,'#51443b',.83,1.1,'right'),drain(.018),drain(.688),drain(.983)],
  amend:f=>f.kind==='garage-door'?{panels:[4,4]}:f.kind==='window'?{shutters:'#543a2e',y:.65,h:1.05}:null,
  planting:[...row([.055,.14,.23,.312],1.78,.79,'#703836'),bush(.585,1.62,.76,'#703536')],
  drive:drive([[-117.14,-704.44],[-113.7,-705.2],[-109.3,-705.6],[-105.64,-705.4]],[7.39,6.8,6.9,6.7]),
  lawn:[-116.61,-728,-101,-694],
});
record(148,[-134.1,-718.4],west,[3379,3380,3381,3383],{
  style:{...siding('#d9dcd5','#545651'),roofMaterial:'metal',chimney:'brick'},
  keep:()=>false,
  add:[sash(.109,1.16,white),sash(.222,.93,white),door(.335,'#ede8db',1.13),
    picture(.425,2.51,.78,1.29),lamp(.30),door(.652,white,1.72),garage(.79,3.77,white),garage(.943,2.27,white),
    porch(.294,.573,1.84,'gable',3,{roofRise:1.16,gableFill:true,gableColour:'#dddacf',colour:'#978064',
      deckColour:'#84694c',stepAt:.274,railing:true,skirt:'lattice',postTrim:false}),
    drain(.012),drain(.566),drain(.986),sash(.435,1.1,white,.79,1.15,'left')],
  planting:[bed(.422,3.9,1.17,7,'#be634e',2.52),bush(.259,.84,.66,'#576837',2.39),
    {kind:'cone',u:.991,face:'front',w:1.28,h:2.47,out:5.4,colour:'#485832'}],
  drive:drive([[-124.91,-723.31],[-128.8,-723.18],[-132.3,-723.27],[-135.96,-723.53]],[6.64,6.74,6.87,7.37]),
});
record(141,[-158,-740.3],north,[3379,3383,3384],{
  style:{...siding('#d5c5b1','#756153','#4d362b'),form:'one-and-half'},
  amend:f=>f.kind==='garage-door'?{wallAt:[-142.72,-736.24],colour:'#55372d',panels:[1,6],h:2.08}:null,
  add:[drain(.011),drain(.985),lamp(.445),
    {...picture(.698,1.63,3.64,1.79),gable:true,frame:'#3e302b'},
    porch(.575,.812,.94,'none',0,{steps:false,railing:true,balusterColour:'#49342b',deckColour:'#50362b',floorOffset:3.53})],
  planting:[{kind:'cone',face:'front',u:.55,w:1.98,h:3.01,out:3.72,colour:'#465831'},
    bush(.856,3.1,1.49,'#454a27',1.84),bush(.89,1.93,1.29,'#4a5836',4.71)],
  drive:drive([[-125.79,-736.1],[-129.3,-736.8],[-133.8,-737],[-138.1,-737.1],[-142.51,-737.25]],[8.22,7.35,6.78,6.36,6.16]),
});

// The northernmost of the three matching duplexes at the Adam turn.
// Keep the existing 0649 and 0650 matches on the two southern lots.
const tan='#cfc1a7', stone='#9f815e';
record(98,[-138.6,-861.7],[-123.65,-847.47],[3388],{
  style:{...siding(tan,'#756958','#bba889'),form:'duplex'},
  add:[...[.086,.914].flatMap(u=>[
    {kind:'window',style:'arched',u,w:1.26,h:.93,y:.76,panes:[2,2]},
    gable(u-.084,u+.084,.97,tan),cladding(u-.083,u+.083,'stone',stone,.68)]),
    door(.201,'#786044'),door(.803,'#805f4c'),lamp(.239),lamp(.765),
    garage(.373,5.2,'#c4b49e'),garage(.627,5.24,'#c6b6a1'),drain(.014),drain(.983),
    cladding(.51,.738,'stone',stone,2.77,2.31),
    gable(.25,.498,1.32,tan),{kind:'gable-vent',shape:'round',face:'front',u:.374,y:3.01,w:.41,h:.41},
    sash(.52,.93,null,1.18,.79,'left'),sash(.81,.92,null,1.18,.79,'left')],
  planting:[bed(.113,4.09,1.29,6,'#dc8357'),bush(.147,1.26,.77),bush(.032,1.24,.64),
    bed(.908,3.93,1.18,6,'#ddb850'),bush(.86,1.37,.78)],
  lawn:[-146.52,-889.91,-128.4,-858.78],
  drive:drive([[-127.82,-873.5],[-133.1,-873.7],[-136.5,-874],[-138.64,-874.1]],[12.38,11.49,11.4,11.4]),
});

// The Adam return is seen obliquely. The shared garage sits under a
// projecting brick gable with a small dormer, with deep shade either side.
record(122,[-96.6,-827.9],[-93.18,-853.9],[3389],{
  style:{...brick('#a48166','#695f59','#d8cebf'),form:'one-and-half'},
  add:[garage(.509,5.47,'#c7b8ad'),lamp(.395),lamp(.622),
    door(.184,'#603d31'),lamp(.216),picture(.296,1.81),sash(.047,1.13,coal),
    door(.823,'#603d31'),lamp(.787),picture(.721,1.81),sash(.955,1.15,coal),
    porch(.111,.325,1.35,'gable',3,{colour:'#d5bba5',gableFill:true,gableColour:'#aa886d'}),
    porch(.69,.889,1.35,'gable',3,{colour:'#d5bba5',gableFill:true,gableColour:'#aa886d'}),
    drain(.027),drain(.972)],
  planting:[...row([.069,.123,.297,.713,.869,.933],1.71,.85,'#3f532c',2.07),bush(.358,2.07,1.86,'#64393c',2.52)],
  lawn:[-99.31,-847.2,-70.33,-831.63],
  drive:drive([[-85.7,-849.2],[-85.5,-840.1],[-85.5,-834.16]],[7,7.2,6.7]),
});

record(84,[-150.3,-908.6],bend,[3423],{
  style:siding('#d9c8a6','#8e755e'),
  add:[lamp(.332),drain(.025),drain(.986),service('right',.496),
    sash(.212,.84,null,.91,1.29,'right'),sash(.669,1.01,null,.97,1.13,'right'),
    {kind:'yard-ac',c:[-141.46,-927.04]}],
  amend:f=>f.kind==='porch'?{stepRails:true,stepAt:.738,railing:[.01,.46],skirt:'lattice'}:null,
  planting:[...row([.52,.61,.71,.849,.936],.81,.42,'#4b6237')],
  drive:drive([[-127.71,-911.8],[-132.3,-911.8],[-136.5,-911.65],[-139.58,-911.6]],[4.63,4.09,3.85,3.52]),
  lawn:[-147.55,-934,-128.98,-906.95],
});
record(69,[-141,-966.8],bend,[3421,3428],{
  style:siding('#e4e0ce','#625f59','#e5e3da'),
  fit:base(232.36,.68),
  add:[garage(.149,3.88,white),drain(.017),lamp(.256),sash(.316,1.05,coal),sash(.402,.82,coal),
    door(.526,'#ece8de',.76),lamp(.56),picture(.674,2.35,.73,1.22),sash(.817,1.24,coal),sash(.931,1.06,coal),
    porch(.448,.591,1.91,'none',0,{colour:'#745642',deckColour:'#8b6a54',steps:false,railing:[.15,.95],
      ramp:{side:'left',width:1.1,length:4.06,deckColour:'#94745d'},railPattern:'open'}),
    drain(.979),service('left',.281),sash(.56,.93,null,1.08,.86,'right')],
  planting:[bed(.729,4.01,.93,5,'#d97b6b'),...row([.63,.836,.924],.81,.56,'#445d31')],
  drive:drive([[-128.78,-948.2],[-133.6,-948.6],[-137.4,-948.6],[-140.64,-949]],[5.49,4.8,4.45,4.31],'gravel'),
  lawn:[-139.83,-971.08,-129.63,-940.1],
});

// Front carport is open from the driveway all the way through to the
// side yard. Keep its posts out of the vehicle path and the two wall
// setbacks distinct, as visible in both 3422 and 3426.
record(67,[-97.5,-966.3],carport,[3422,3426],{
  style:siding('#a9bbaa','#59685f','#e6e1cc'),
  add:[lamp(.794),drain(.014),drain(.477),sash(.317,.81,null,.91,1.2,'left'),sash(.741,.84,null,.9,1.2,'left'),
    service('left',.907)],
  planting:[bush(.416,1.11,.93),bush(.031,1.72,1.17,'#394a2e')],
  drive:drive([[-121.32,-952.9],[-117.2,-953.1],[-112.3,-953.2],[-107.5,-953.3],[-101.93,-953.3]],
    [5.02,4.01,3.71,3.71,3.37]),
  lawn:[-119.86,-971.13,-100.6,-945.87],
});
record(52,[-108.8,-995.7],top,[3425,3429,3431],{
  style:siding('#ebe7dc','#7e7569','#dedccf'),
  add:[garage(.162,5.08,white),lamp(.317),sash(.437,1.09,'#527983'),door(.501,'#436875',.61),
    picture(.65,2.17,.88,1.16),sash(.83,1.31,'#527983'),drain(.013),drain(.985),
    porch(.447,.59,1.22,'none',0,{concreteColour:'#bbb4a7'}),
    sash(.613,1.12,'#537682',.83,1.25,'right'),sash(.357,.84,null,1.02,.94,'left'),service('left',.57)],
  planting:[...row([.384,.612,.708,.861,.952],1.58,.86,'#44572b')],
  drive:drive([[-122.4,-1012.3],[-118.7,-1012.2],[-114,-1012],[-109.03,-1011.8]],[6.4,5.81,5.65,5.42]),
  lawn:[-121.13,-1019.1,-98.8,-981.94],
});
record(54,[-143.1,-1009.19],top,[3424,3427,3430],{
  style:siding('#c1b69f','#645854','#ede7d9'),
  add:[lamp(.589),drain(.995),sash(.165,.98,null,.92,1.23,'right'),sash(.514,.98,null,.92,1.23,'right'),
    {kind:'yard-ac',c:[-151.24,-1010.33]},service('right',.375)],
  amend:f=>f.kind==='window'?{panes:[2,2],frame:'#eae9de'}:null,
  planting:[bed(.782,3.61,.87,4,'#e8d197')],
  lawn:[-149.41,-1027.65,-130.34,-994.55],
});
