// June 2026 street cameras and 2023 MSDIS orthophoto. Plan offsets in
// local metres. Keep the original drive paths for vehicle persistence.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';
const {cream, white, garage, lamp, sash, cladding, bush, bed}=frontage;
const source='comanche-details';
const lane=1331559247, broken=18569608, club=845498175;

// House, footprint check, cameras, masonry tone, flower border and street tree.
// Each south-side tree sits just clear of the paired garage apron.
const lots=new Map([
  [134,[[-430.5,-783.7],[1001,3541,3545],'#8d7661',.128,'#c37661',[-427.42,-763.46,4.15,1.43]]],
  [135,[[-382.1,-768.2],[3543,1002,3545],'#796251',.858,'#d3aad0']],
  [136,[[-345.2,-782.5],[3473,3545,999],'#8d7159',.134,'#dca967',[-350.55,-762.91,4.23,1.56]]],
  [145,[[-369.6,-726.1],[3472,3544,1000],'#806954',.117,'#e1ac5c',[-349.42,-744.39,4.04,1.45]]],
  [146,[[-394.3,-738.4],[3540,1000,3544],'#79604c',.796,'#c27493',[-396.69,-745.92,4.49,1.42]]],
  [147,[[-424.9,-739.7],[3539,3542,1001],'#846b55',.836,'#b16d57',[-411.21,-745.23,4.12,1.38]]],
  [173,[[-261.6,-634.8],[3317,938,937]]],
  [183,[[-205.1,-597.2],[3507,935,936]]],
]);
const strip=(road,sections)=>({road,kind:'driveway',apron:true,source,sections});
const mulchRing=(x,z)=>({cover:'mulch',edge:'stone',edgeWidth:.078,edgeHeight:.06,
  poly:Array.from({length:10},(_,i)=>[x+.71*Math.cos(i*Math.PI/5),z+.68*Math.sin(i*Math.PI/5)])});

function pairedHome(b,s,extras){
  const [,[ref],stone,u,bloom,tree]=s;
  const south=b.id>=145,fit=b.fit;
  const features=fit.features.map(f=>{
    if(f.kind==='cladding')return {...f,colour:stone,y1:.79};
    if(f.kind==='garage-door')return {...f,colour:'#c1b29d',w:2.9,panels:[4,5]};
    if(f.kind==='window'&&f.face==='front')return {...f,frame:'#473e33',w:.86,h:1.37,y:.79};
    if(f.kind==='porch')return {...f,postWidth:.192,colour:'#e1d4ba'};
    return f;
  });
  // 3540 and 3543 show three short capped piers rather than one strip
  // passing below the overhead doors.
  const centre=features.filter(f=>f.kind==='garage-door').reduce((n,f)=>n+f.u/2,0);
  for(const offset of [-.144,.144]){
    features.push(cladding(centre+offset-.009,centre+offset+.009,'stone',stone,.83));
  }
  // Painted chairs sit against the outboard wall, leaving the entries open.
  const chair=(x,z,heading,colour)=>features.push({kind:'deck-chair',c:[x,z],heading,
    elevation:fit.floor,width:.57,height:.96,colour});
  if(ref===3540)chair(-393.88,-741.02,.32,'#443a30');
  if(ref===3539)chair(-424.64,-740.66,.43,'#4f4839');
  if(ref===3472)chair(-352.27,-740.77,-.31,'#7e583d');
  if(ref===3473)chair(-362.82,-767.42,2.95,'#875434');
  const planting=[...(fit.planting??[]),bed(u,3.56,.83,3,bloom,1.11)];
  const gardenBeds=[...(fit.gardenBeds??[])];
  if(tree){
    const [x,z,h,r]=tree;
    extras.trees.push([x,z,h,r,r*1.1,r*.95,b.id%53,.96,'#607d3c']);
    gardenBeds.push(mulchRing(x,z));
  }
  const [drive]=b.driveways,[[x,z],[xb,zb]]=drive.path;
  const half=drive.widths[0]/2;
  const dir=south?1:-1;
  extras.aprons.push(strip(lane,[[[x-half-.46,z-dir*.52],[x+half+.46,z-dir*.52]],
    [[x-half,z+dir*.37],[x+half,z+dir*.37]]]));
  // Fill the narrow grass strip between the old GIS drive endpoint and the garage doors.
  extras.pad([[xb-5.3,zb-dir*.08],[xb+5.3,zb-dir*.08],[xb+5.3,zb+dir*1.25],[xb-5.3,zb+dir*1.25]]);
  if(south){
    const rear=b.id===147?-724.98:b.id===146?-725.48:-725.88;
    for(const dx of [-6.05,5.95]){
      extras.pad([[xb+dx-1.58,rear-.44],[xb+dx+1.58,rear-.44],[xb+dx+1.58,rear+1.89],[xb+dx-1.58,rear+1.89]]);
    }
  }
  return {...b,style:{...b.style,roofColour:'#716a5c'},fit:{...fit,features,planting,gardenBeds,detailViews:s[1]}};
}

// The end of the ranch, not the long elevation, faces the parking court.
// A single open bay is visible with a closed door and cream siding behind it.
function ranch(b,extras){
  extras.aprons.push(strip(broken,[[[-238.17,-609.24],[-230.35,-609.38]],
    [[-237.16,-612.71],[-230.93,-612.78]],[[-237.3,-622.62],[-231.22,-622.64]],
    [[-240.19,-625.06],[-231.33,-625.1]],[[-240.25,-633.48],[-231.39,-633.51]]]));
  extras.pad([[-240.21,-625.23],[-237.07,-622.46],[-237.06,-621.68],[-243.16,-621.41],
    [-245.9,-620.88],[-246.4,-622.12],[-243.3,-622.93],[-240.23,-623.12]]);
  const features=b.fit.features.filter(f=>f.kind!=='porch');
  features.push({...garage(.405,2.91,cream,'right',2.86),wallAt:[-240.24,-627.83]},
    garage(.686,2.96,cream,'right'),lamp(.547,'right'),
    {...cladding(.11,.276,'siding','#cecab6',2.81),face:'right'},
    {...cladding(.276,.546,'siding','#cecab6',2.81,2.16),face:'right'},
    {...cladding(.546,.974,'siding','#cecab6',2.81),face:'right'},
    {...frontage.porch(.249,.628,1.82,'shed',4,{railing:[0,.79],postWidth:.112,
      balusterColour:white,colour:white,eaveDrop:.34}),face:'front'});
  return {...b,style:{...b.style,wallColour:'#936a54',roofColour:'#766d5e'},
    fit:{...b.fit,features,detailViews:lots.get(b.id)[1],mailbox:false,
      // The lidar peak stops short of the end wall behind the oak canopy.
      parts:b.fit.parts.map((p,i)=>i?p:{...p,c:[-250.9,-629.07],w:21.39,d:11.65}),
      planting:[...b.fit.planting,bed(.84,2.27,.76,5,'#b66072'),bush(.746,1.04,.92)]}};
}

function split(b,extras){
  extras.aprons.push(strip(club,[[[-233.7,-588.46],[-233.63,-580.71]],
    [[-230.92,-587.63],[-230.9,-581.48]],[[-217.06,-587.4],[-217.13,-581.51]]]));
  const features=b.fit.features.filter(f=>f.face!=='right');
  features.push(sash(.234,1.1,null,.81,1.43,'right'),sash(.389,1.12,null,.81,1.42,'right'),
    garage(.7,5.09,'#c2bbb0','right'),lamp(.864,'right'),
    {...cladding(.569,.983,'siding','#b5b7ad',3.89,2.28),face:'right'},
    sash(.651,.71,null,2.53,1.1,'right'),sash(.776,.71,null,2.53,1.1,'right'),
    {kind:'board-fence',finish:'panel',height:1.73,colour:'#967957',
      path:[[-205.29,-596.59],[-193.07,-596.58]]});
  return {...b,fit:{...b.fit,features,detailViews:lots.get(b.id)[1],outlineWalls:false,
    planting:[...b.fit.planting,{...bed(.314,5.46,.96,5,'#9c543f'),face:'right'}]}};
}

export function fitComancheDetails(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const pavement=[],aprons=[],trees=[],props=[],lawns=[],ids=new Set();
  const extras={aprons,trees,pad:poly=>pavement.push({source,poly,driveable:true,material:'concrete'})};
  const buildings=course.buildings.map(b=>{
    const s=lots.get(b.id);
    if(!s||!b.fit?.streetReference||b.fit.detailViews||!b.door||b.kind!=='house'||
      (b.id===173&&!b.fit.parts?.length)||
      b.poly?.[0]?.[0]!==s[0][0]||b.poly[0][1]!==s[0][1]||
      (b.id<150&&!b.driveways?.[0]?.path?.[1]))return b;
    ids.add(b.id);
    return b.id===173?ranch(b,extras):b.id===183?split(b,extras):pairedHome(b,s,extras);
  });
  if(!ids.size)return;
  const fixture=(type,x,z,heading,views,params)=>props.push({type,x,z,heading,views,source,...params});
  if(ids.has(146)){
    fixture('dale-service',-373.71,-746.81,.19,[3544,1000]);
    fixture('dale-service',-372.76,-746.43,.19,[3544,1000]);
    fixture('mailbox',-403.07,-747.34,0,[3542,3544]);
    extras.pad([[-404.55,-750.61],[-401.71,-750.59],[-401.71,-747.62],[-404.55,-747.62]]);
    lawns.push({bounds:[-433,-749.87,-342,-721],spacing:1.43});
  }
  if(ids.has(173)){
    // 3317 places this oak in the lawn to the west of the driveway.
    course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),[-236.5,-621.5,22.336,6]];
    trees.push([-241.64,-617.64,22.34,6,10.22,7.66,45.1,8.43,'#49662e']);
    fixture('mailbox',-229.72,-611.86,Math.PI,[938]);
    fixture('dale-service',-229.57,-614.65,Math.PI,[938]);
  }
  if(ids.has(183)){
    const pole=(x,z,prev)=>fixture('pole',x,z,-1.56,[3507,936],{prev,detail:'service loops'});
    pole(-226.78,-601.47,null);
    pole(-190.24,-602.77,props.at(-1));
    pole(-157.72,-604.56,props.at(-1));
  }
  course.buildings=buildings;
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  course.frontagePavement=[...(course.frontagePavement??[]),...aprons];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pavement]};
}
