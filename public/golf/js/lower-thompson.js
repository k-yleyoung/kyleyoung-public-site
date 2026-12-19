// South of Arcadia. Street reference numbers are the image prefixes in
// Chillicothe Street References. Dimensions and east/south offsets in metres.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { roadVerges } from './thompson-bend.js';

const { white, coal, siding, brick, garage, porch, sash, door, lamp, drain, bush, bed, row } = frontage;
const drive = (path,widths) => ({path,widths,material:'concrete'});
const wing = (c,w,d,eave,ridge,angle=.027) => ({
  c,w,d,eave,ridge,angle,ridgeDir:angle,type:'gable',heading:'compass',datum:239.56,
});
const panel = (a,b) => ({kind:'board-fence',finish:'panel',height:1.76,colour:'#dfddd0',path:[a,b]});
const chair = (c,heading,elevation,colour) => ({kind:'deck-chair',c,heading,elevation,colour,width:.62,height:.93});
const north = [-3.41,-440.55], south = [-18.25,-414.39];
const thompson = (camera,...views) => ({camera,views,street:'Thompson Drive'});

const sites = new Map([
  // In 3368 the end window sits under a low gable. The upper row of
  // shutters in 3363 belongs only to the main two-storey section.
  [232,{
    anchor:[-35.2,-440.9],streetReference:thompson(north,3363,3368),
    style:{...siding('#ecece6','#535154'),form:'two-storey',roof:'gable'},
    fit:{wallEaves:'split',floor:239.56,mailbox:false,parts:[
      wing([-27.73,-444.4],11.47,8.13,5.53,7.87),
      wing([-28.03,-433.77],10.43,8.17,2.78,4.91),
      wing([-33.17,-443.8],4.16,6.05,2.68,4.28,1.598),
    ]},
    amend:f=>f.kind==='garage-door'?{h:2.12,panels:[4,4],colour:white}:
      f.kind==='window'?{y:f.y>2?3.67:.73,h:1.32,w:1.06,shutters:'#202327'}:
      f.kind==='door' && f.u>.5?{colour:'#742f24',glass:false,glazedPanel:{sill:1.07,tint:.24},h:2.14}:null,
    add:[drain(.012),lamp(.155),lamp(.311),door(.39,'#37403c',.51),
      porch(.324,.461,1.16,'shed',2,{eave:2.31,roofRise:.24}),
      lamp(.71),porch(.723,.84,.87,'none',0),drain(.99),
      sash(.52,.9,'#262a2c',.87,1.19,'left'),drain(.96,'left'),
      ...[.145,.377,.586].map(u=>sash(u,.91,coal,3.77,1.18,'right')),
      ...[.24,.74].map(u=>sash(u,.91,coal,.83,1.27,'right')),
      chair([-23.22,-437.82],1.46,239.56,'#39413a'),
      panel([-32.18,-428.74],[-34.56,-428.75]),panel([-34.56,-428.75],[-37.05,-428.76]),
      panel([-41.2,-420.82],[-26.44,-420.82]),
    ],
    planting:[bush(.574,1.21,1.37,'#324623'),bush(.658,1.72,.74,'#62752f'),
      bed(.927,3.37,1,4,'#d69a85'),bush(.979,.72,1.72,'#375425'),
      ...row([.124,.296,.66,.793,.915],.89,.57,'#506332',.8).map(p=>({...p,face:'left'}))],
    driveway:drive([[-9.05,-432.22],[-11.41,-431.6],[-14.9,-431.61],[-20.2,-431.73],[-23.81,-431.83]],
      [7.46,6.5,6.08,6.13,6.17]),
    entryWalk:drive([[-20.94,-434.62],[-20.88,-436.17],[-21.38,-437.33],[-21.24,-444.28],[-21.78,-445.18],[-23.46,-445.24]],
      [1.31,1.31,1.23,1.2,1.28,1.46]),
  }],
  // The hipped ranch opposite the white house. A low canopy continues
  // across the picture window and the garage is visibly open in both views.
  [237,{
    anchor:[36.8,-440.8],streetReference:thompson(north,3362,3233),
    style:{...brick('#995840','#686866','#e3e2d7'),form:'ranch',roof:'hip'},
    fit:{parts:[{c:[25.3,-434.4],w:23.86,d:11.87,angle:.605,heading:'compass',type:'hip',ridgeDir:.605,
      datum:239.19,eave:2.81,ridge:5.38}],floor:239.19},
    amend:f=>f.kind==='garage-door'?{wallAt:[25.19,-444.6],openDepth:5.15,h:2.14,shelving:true}:
      f.kind==='porch'?{u0:.321,u1:.667,depth:1.87,columns:3,postWidth:.122,eave:2.36,roofRise:.39}:
      f.kind==='door'?{h:2.08,sidelights:true}:f.kind==='window'&&f.u>.7?{h:1.12,y:.87,panes:[2,2]}:null,
    add:[drain(.015),lamp(.282),lamp(.335),drain(.982),
      chair([21.36,-440.33],5.48,239.19,'#864731'),chair([20.43,-439.15],5.11,239.19,'#77523b'),
      sash(.317,.82,null,1,1.09,'left'),sash(.73,.82,null,1,1.09,'left'),drain(.973,'left'),
      sash(.49,1.17,null,.82,1.24,'right'),drain(.967,'right')],
    planting:[bush(.328,1.01,.84,'#636d32',2.5),bed(.806,6.67,1.13,6,'#e3af66',.95),
      ...row([.701,.795,.846,.947],.92,.64,'#49602f',1.03),bush(.645,1.16,1.1,'#514f2d',2.48)],
    driveway:drive([[12.43,-453.17],[14.42,-451.97],[21.02,-447.51],[25.02,-444.72]],[6.64,5.78,5.61,5.73]),
    entryWalk:drive([[20.28,-444.85],[19.68,-443.57],[17.21,-439.69],[17.48,-438.66]],[1.25,1.25,1.23,1.26]),
  }],
  // Detached, pale gable facing up the narrow side drive visible in 3361.
  [239,{
    anchor:[19.3,-405.8],kind:'garage',streetReference:thompson(south,3361,3367),
    style:{...siding('#dfdfd6','#565559'),roof:'gable'},
    fit:{parts:[{c:[24.8,-407.1],w:8.38,d:7.54,angle:2.07,heading:'compass',type:'gable',
      ridgeDir:2.07,datum:238.02,eave:2.66,ridge:4.07}]},
    add:[garage(.5,3.21,'#e9e7e1'),lamp(.77),drain(.036),drain(.961),sash(.69,.85,null,.98,1,'right')],
  }],
]);

// Preserve the measured end elevations and the earlier two Thompson
// views. The additional angles reveal the open door and paved fork.
function brickRanch(b) {
  if (b.fit?.streetReference?.views[0]!==3287 || b.driveway || b.driveways?.length) return b;
  const main=drive([[-7.84,-421.71],[-5.57,-420.54],[1.38,-416.62],[6.57,-414.22]],[7.76,6.18,6.1,6.13]);
  const side=drive([[-2.26,-419.09],[.18,-420.97],[3.07,-421.82],[6.65,-420.82],
    [12.55,-418.16],[17.85,-415.64],[19.28,-414.31],[20.19,-412.65],[21.21,-411.2]],
    [3.52,3.2,3.08,3.05,3.08,3.11,3.29,3.41,3.62]);
  const walk=drive([[1.97,-412.78],[1.57,-411.08],[-1.95,-403.37],[-1.26,-402.46]],[1.63,1.48,1.51,1.53]);
  const features=b.fit.features.map(f=>f.kind==='garage-door'
    ?{...f,wallAt:[6.79,-414.12],openDepth:5.32,h:2.09,shelving:true}:
    f.kind==='porch'?{...f,eave:2.38,roofRise:.31,postWidth:.126}:f);
  return {...b,driveways:[{...main,branches:[side]}],entryWalks:[walk],fit:{...b.fit,
    parts:b.fit.parts.map(p=>({...p,datum:238.46})),sideViews:[3361,3364,3365,3367],
    features:[...features,lamp(.276),drain(.009),
      chair([2.26,-405.85],5.31,238.57,'#26375a'),chair([1.75,-404.74],4.98,238.57,'#314265')],
    planting:[...b.fit.planting.filter((p,i)=>p.face!=='right'||i%2===0),bush(.288,.81,.56,'#59732e'),
      {kind:'flagpole',u:.29,h:6.31,out:9.1}]}};
}

// The back of the buff ranch is over forty metres from the camera.
// Preserve the surveyed gables, driveway and existing door positions.
function brennan(b) {
  if (!b.fit?.features || b.driveway?.path?.[0]?.[0]!==-84.18) return b;
  const features=b.fit.features.map(f=>f.kind==='garage-door' && f.face==='back' && f.u===.904
    ? {...f,wallAt:[-88.29,-339.52],openDepth:4.61,shelving:true} : f);
  return {...b,style:{...b.style,wallColour:'#c8b691',roofColour:'#816d58'},driveway:{...b.driveway,path:[[-84.02,-375.91],...b.driveway.path.slice(1)]},
    fit:{...b.fit,sideViews:[3291,3292,3293,3294],features:[...features,lamp(.83,'back'),drain(.989,'back')],
      planting:[...b.fit.planting,{...bush(.604,.83,.8,'#52602e',1.03),face:'back'}]}};
}

// The same red umbrella is visible from Thompson and from Brennan.
// The vinyl divider in the planting strip is separate from both patios.
function patios(b) {
  if (!b.fit?.features || b.driveway?.path?.at(-1)?.[1]!==-348.3) return b;
  const shrub=(c,width,height,colour,shape)=>({kind:'yard-shrub',c,width,height,colour,shape});
  const features=[
    ...b.fit.features, lamp(.617,'back'),lamp(.351,'back'),drain(.978,'back'),
    {kind:'patio-table',c:[-6.13,-365.84],colour:'#c35454',elevation:236.6},
    chair([-7.12,-365.94],1.39,236.6,'#815f4a'),chair([-5.07,-365.94],-1.43,236.6,'#815f4a'),
    panel([-6.57,-379.62],[-.16,-379.82]),
    ...[-8.45,-7.04,-2.66,.22,2.36,3.55,4.8].map((x,i)=>
      shrub([x,-380.9],1.13,1.54+i%3*.21,i%2?'#374e24':'#455b26','cone')),
    shrub([-11.67,-380.74],1.35,1.2,'#657538'),
    shrub([-12.87,-380.6],1.03,.91,'#90a33d'),shrub([-9.62,-380.73],.95,.85,'#4d673f'),
    shrub([-1.31,-380.65],1.27,.94,'#7a8336'),shrub([-8.54,-365.6],.63,.53,'#637237'),
  ];
  // Square the last section of the wide apron against both garage bays.
  const path=[...b.driveway.path.slice(0,3),[8.52,-341.07],[5.86,-341.98],[2.38,-343.83],
    [1.65,-346.19],[1.56,-348.3]];
  return {...b,driveway:{...b.driveway,path},fit:{...b.fit,sideViews:[3287,3288,3364,3365],features}};
}

// Individual parking spaces from 3363, 3233 and 3292. Stable save IDs
// remain separate from the automatically distributed residential cars.
const spaces=[
  [232,[94000,-18.16,-429.87,-1.55,'suv',0xbcbfc1]],
  [232,[94001,-17.23,-433.51,-1.55,'pickup',0xf1f1ed,'crewcab']],
  [237,[94002,17.93,-447.89,2.174,'car',0xd6cdb4,'sedan2000']],
  [262,[94003,-84.56,-345.43,3.12,'suv',0xe9e8e1]],
  [262,[94004,-88.22,-347.16,3.12,'pickup',0x922f23,'extcab']],
];

const trees=[
  [245,[-4.18,-414.62,4.86,1.96,2.26,1.73,26,1.15,'#695344']],
  [255,[-17.42,-380.68,5.42,2.22,2.32,1.87,33,1.31,'#5b7931']],
  [262,[-79.86,-368.91,6.08,2.59,2.66,2.11,13,1.37,'#527731']],
];
const fixtures=[
  [232,{type:'park-drive-goal',x:-21.37,z:-428.11,heading:0,views:[3368]}],
  [232,{type:'pole',x:-22.85,z:-418.48,heading:.52,detail:'dale guy',views:[3368]}],
  [232,{type:'mailbox',x:-9.76,z:-436.11,heading:1,views:[3368]}],
  [262,{type:'park-drive-goal',x:-95.91,z:-365.62,heading:1.62,views:[3293,3294]}],
  [262,{type:'light',x:-76.22,z:-373.12,heading:0,views:[3291]}],
];
const additions=new Map([
  [245,{anchor:[-4.4,-389.7],apply:brickRanch}],
  [255,{anchor:[-15.1,-363.9],apply:patios}],
  [262,{anchor:[-90.7,-339.52],apply:brennan}],
]);

export function fitLowerThompson(course) {
  if (!hasChillicotheCivicMap(course) || !course.buildings) return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const spec=sites.get(b.id)??additions.get(b.id);
    const anchor=spec?.anchor;
    if (!anchor || b.kind!==(spec?.kind??'house') || b.fit?.sideViews ||
      b.poly?.[0]?.[0]!==anchor[0] || b.poly[0][1]!==anchor[1]) return b;
    if (!spec.apply && b.fit?.streetReference) return b;
    const next=spec.apply?spec.apply(b):applyStreetFit(b,spec);
    if (next!==b) applied.add(b.id);
    return next;
  });
  if (!applied.size) return;
  const selected=rows=>rows.filter(([id])=>applied.has(id)).map(([,value])=>value);
  course.residentialParking=[...(course.residentialParking??[]),...selected(spaces)];
  const crowns=selected(trees);
  course.photoTrees=[...(course.photoTrees??[]),...crowns.map(p=>[...p.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...selected(fixtures).map(p=>({...p,source:'thompson-south'}))];
  const grass=[];
  course.roads=course.roads.map(r=>{
    const bend=applied.has(232) && r.id===18570678 && r.a===152 && r.b===82;
    const end=applied.has(262) && r.id===18570001 && r.a===151 && r.b===152;
    if ((!bend&&!end) || r.width!==7 || r.sidewalkPaths) return r;
    const points=bend?[...r.pts.slice(1,-1),[13.1,-459.8]]:[...r.pts.slice(0,-1),[-42.7,-377.64]];
    grass.push(...roadVerges(points,12.7));
    return {...r,sidewalk:'none'};
  });
  course.frontageGrass=[...(course.frontageGrass??[]),...grass];
  const lawns=selected([[232,[-43,-454,-6,-384]],[245,[-17,-444,22,-383]],[262,[-95,-376,-40,-339]],[255,[-23,-389,12,-364]]]);
  course.mownLawns=[...(course.mownLawns??[]),...lawns.map(bounds=>({bounds,spacing:1.34}))];
}
