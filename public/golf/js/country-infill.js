// Country Club Drive, Arcadia to the shared concrete court. The street
// view numbers are the local Chillicothe Street References filenames.
// Aerial checks use MSDIS 2023 and NAIP 2024 country-club orthophotos.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frontage} from './neighborhood-photo-fits.js';

const {cream, white, coal, sash, picture, lamp, garage, door, porch, drain, bush, bed, row}=frontage;
const clipped=(x,z,width,height,colour='#4a602d')=>({
  kind:'yard-shrub',c:[x,z],shape:'clipped',width,height,colour,
});
const ac=(x,z)=>({kind:'yard-ac',c:[x,z]});
const pane=(u,w,shutters=coal)=>({...sash(u,w,shutters,.82,1.25),projectingCasing:true});

// North of Fairway. Keep the previously measured wall runs, roof pitches
// and opening coordinates. Only fill the missing detail on the returns.
const sites=new Map([
  [225,{anchor:[-262,-460.1],views:[3249,3252,3253],
    extra:[clipped(-253.68,-468.7,1.17,.91),clipped(-254.43,-456.4,1.33,1.06)],
    garden:[bed(.775,4.93,.89,3,'#97694f')]}],
  [235,{anchor:[-254.9,-425.4],views:[3252,3253],
    amend:f=>f.kind==='garage-door'?{panels:[4,4],colour:'#8e8981'}:
      f.kind==='window'?{projectingCasing:true,panes:f.storey?[1,2]:[3,2]}:null,
    style:{wallColour:'#ad795e',roofColour:'#6e6962'},
    extra:[sash(.44,1.05,null,1.04,1.13,'right'),sash(.76,1.03,null,.98,1.15,'right'),
      drain(.977,'left'),clipped(-247.73,-437.51,1.42,.81)],
    garden:[bed(.204,6.95,1.13,4,'#784942',.81),bush(.324,1.29,1.11,'#536630',1.16)]}],
  // Looking up from Brennan, only the south gable and chimney of this
  // two-storey are clear. Existing front doors and roof parts are retained.
  [240,{anchor:[-265.72,-417.72],views:[3254,3255],
    amend:f=>f.kind==='garage-door'?{panels:[4,4]}:
      f.kind==='porch'?{braces:true,soffit:true,postWidth:.142}:
      f.kind==='window'&&f.storey&&f.u<.3?{u:.305}:null,
    extra:[drain(.019),drain(.594),drain(.988),lamp(.373),lamp(.801),
      sash(.41,.89,'#575957',.97,1.21,'left'),sash(.665,.93,'#575957',.97,1.21,'left'),
      {...sash(.457,.99,null,3.8,1.09,'left'),storey:1},
      {kind:'gable-vent',face:'left',u:.497,y:6.04,w:.48,h:.52,shape:'round'},
      clipped(-254.41,-409.87,1.16,.83),clipped(-255.24,-408.71,1.14,.92)],
    garden:[bed(.122,4.45,1.14,4,'#a67458',1.11)]}],
  [250,{anchor:[-266.2,-363],views:[3254,3255,3257],
    amend:f=>f.kind==='porch'?{postFlags:[{at:.16}]}:f.kind==='garage-door'?{panels:[8,4]}:null,
    extra:[clipped(-251.71,-383.51,1.76,1.47,'#714639')],
    style:{wallColour:'#d4cbb6',roofColour:'#795d4e'}}],
  [257,{anchor:[-266.2,-334],views:[3257,3259,3262],
    amend:f=>f.kind==='garage-door'?{panels:[8,4],colour:'#e8e7dc'}:
      f.kind==='window'&&f.face==='front'?{projectingCasing:true,shutters:white}:null,
    extra:[lamp(.332),clipped(-252.39,-356.94,1.35,.64,'#799046'),
      clipped(-253.46,-357.07,1.29,.77,'#754d46')],
    style:{wallColour:'#bebfb2',roofColour:'#606063'}}],
  [267,{anchor:[-268.42,-324.55],views:[3260,3262,3263],
    extra:[clipped(-251.86,-326.53,1.82,1.44),clipped(-241.75,-332.7,1.35,.76),
      clipped(-256.33,-303.19,1.41,1.11),clipped(-257.56,-302.76,1.41,1.22)],
    garden:[{kind:'cone',face:'front',u:.987,w:1.39,h:1.34,out:1.83,colour:'#4a5131'}]}],
  [271,{kind:'apartments',anchor:[-223.9,-303.5],views:[3261,3266],
    extra:[clipped(-225.48,-299.31,1.17,.88),clipped(-225.43,-300.42,1.13,.81)]}],
  [274,{kind:'hospital',anchor:[-273,-284],views:[3260,3263,3265],
    amend:f=>f.kind==='garage-door'?{colour:'#ebe8df',panels:[8,4]}:null,
    extra:[clipped(-251.9,-302.4,1.86,1.45,'#676f30'),clipped(-250.39,-301.92,1.32,1.1)],
    garden:[bed(.748,3.17,1.21,4,'#925b87',1.19)]}],
  [289,{anchor:[-281,-204.6],views:[3268,3270],
    extra:[clipped(-265.9,-179.14,1.96,.54),clipped(-265.91,-177.43,1.82,.47),
      clipped(-265.81,-175.97,1.73,.54),clipped(-264.31,-197.52,1.81,.68)]}],
  [295,{anchor:[-290.838,-154.299],views:[3269,3270],kind:'garage',
    extra:[{kind:'gable-vent',face:'front',u:.51,w:.51,h:.31,y:2.46},
      clipped(-282.36,-154.56,1.73,.86)]}],
  // Flag stands off the end wall immediately south of the drive in 3270.
  [301,{anchor:[-279.105,-122.399],views:[3269,3270],
    extra:[drain(.016),lamp(.482),sash(.515,.92,null,.87,1.19,'right'),
      clipped(-265.74,-150.39,1.56,.73),clipped(-266.14,-143.64,2.17,.83)],
    garden:[{kind:'flagpole',u:.969,out:5.21,h:5.26},bed(.054,3.97,.92,3,'#b7a28b'),
      ...row([.024,.078,.136],1.25,.62,'#3f5932',1.26)]}],
  // Oblique views 93–96, 99 and 3269 show the long lawns and end
  // elevations. South of these trees the aerials supply the drive widths,
  // pad positions and planting beds. Shaded window divisions are estimates.
  [313,{anchor:[-286,-102],views:[93,99,3269],
    amend:f=>f.kind==='porch'?{soffit:true,postWidth:.177}:null,
    extra:[drain(.014),drain(.983),lamp(.453),lamp(.546),
      garage(.563,5.08,'#e9dec8','right'),lamp(.356,'right'),lamp(.761,'right'),
      {...sash(.514,1.32,null,3.84,1.23,'right'),gable:true},
      sash(.354,1.11,null,.85,1.28,'left'),sash(.662,1.11,null,.85,1.28,'left')],
    garden:[...row([.113,.185,.266,.737,.816,.892],1.68,.76,'#415831',2.39)]}],
  [318,{anchor:[-284.45,-66.8],views:[93,96,99],
    amend:f=>f.kind==='garage-door'?{panels:[4,4],colour:'#dfdbd2'}:
      f.kind==='door'?{glazedPanel:{sill:.91,tint:.23}}:null,
    extra:[picture(.147,2.73),pane(.347,1.24),pane(.461,1.17),
      sash(.316,1.28,null,.93,1.18,'left'),sash(.679,1.19,null,.93,1.18,'left'),
      lamp(.648),lamp(.879),drain(.014),drain(.706),drain(.984),
      porch(.505,.684,1.26,'shed',2,{postWidth:.154,eaveDrop:.23}),
      ac(-285.67,-60.93)],
    garden:[...row([.061,.132,.212,.313,.393],1.37,.69,'#425834',1.12),
      bed(.187,5.67,.86,3,'#ab815e',1.23)]}],
  [331,{anchor:[-291.073,5.098],views:[93,96],
    amend:f=>f.kind==='porch'?{postWidth:.168,soffit:true}:f.kind==='garage-door'?{panels:[8,4]}:null,
    extra:[drain(.012),drain(.981),lamp(.452),lamp(.545),lamp(.174,'left'),lamp(.75,'left'),
      sash(.731,1.15,null,.91,1.23,'right'),sash(.341,1.15,null,.91,1.23,'right'),
      clipped(-279.13,-21.15,2.01,1.23,'#673b34'),clipped(-281.09,-21.25,1.9,1.03)],
    garden:[bed(.149,6.73,1.17,4,'#9b7047',1.59),...row([.064,.143,.216,.811,.885,.966],1.61,.81,'#495b30',1.32)]}],
  [342,{anchor:[-292,30],views:[95,96],
    amend:f=>f.kind==='garage-door'?{panels:[8,4]}:null,
    openings:'full',
    extra:[door(.454,'#455765',1.17),porch(.101,.915,1.68,'none',6,{postWidth:.162}),
      ...[.112,.252,.351,.579,.707,.862].map(u=>({...sash(u,1.69,'#484e52',.47,1.26),panes:[2,2]})),
      lamp(.486),drain(.012),drain(.982),lamp(.256,'right'),lamp(.694,'right'),
      {kind:'gable-vent',face:'right',u:.502,y:3.55,w:.79,h:.65}],
    garden:[...row([.087,.149,.227,.29,.762,.836,.902],1.86,.65,'#4c6433',2.12)]}],
]);

export function fitCountryInfill(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const applied=new Set();
  course.buildings=course.buildings.map(b=>{
    const fit=b.fit, spec=sites.get(b.id);
    if(!spec||!fit?.features?.length||fit.countryViews||b.kind!==(spec.kind??'house')||
      b.poly?.[0]?.[0]!==spec.anchor[0]||b.poly[0][1]!==spec.anchor[1]||!b.roofParts?.length)return b;
    const features=fit.features.map(f=>{const patch=spec.amend?.(f);return patch?{...f,...patch}:f;});
    features.push(...spec.extra);
    applied.add(b.id);
    const outline=b.id===240||b.id===331 ? {outlineWalls:true,closeHipSoffits:true,openings:'full'} : {};
    if(b.id===240&&b.roofParts.length===3){
      // Bring the north-south eave and the small cross gable to the
      // measured side wall. Otherwise the upper storey spans both roofs.
      const [main,bays,cross]=b.roofParts;
      outline.wallEaves='split';
      outline.parts=[{...main,w:12.56},bays,{...cross,d:5.03}];
    }
    return {...b,style:{...b.style,...spec.style},fit:{...fit,...outline,features,countryViews:spec.views,
      ...(spec.openings?{openings:spec.openings}:{}),...(mail.has(b.id)?{mailbox:false}:{}),
      planting:[...(fit.planting??[]),...(spec.garden??[])]}};
  });
  if(applied.size) grounds(course,applied);
  brennanTurnout(course);
}

// Curbside mailboxes sit beside the driveway mouths. The automatic
// position from the nearest doorway puts them well into the grass at 301.
const mail=new Map([
  [225,[-240.88,-455.87,3253]], [235,[-240.66,-437.11,3252]],
  [240,[-240.74,-408.62,3255]], [250,[-240.46,-362.94,3257]],
  [257,[-240.36,-333.43,3262]], [267,[-240.35,-326.14,3262]],
  [301,[-240.08,-154.96,3269]], [331,[-239.91,13.39,96]],
]);
const crowns=[
  [225,[-248.24,-470.69,4.46,1.76,1.94,1.64,22,1.67,'#68833e']],
  [235,[-250.29,-429.07,3.55,1.62,1.72,1.57,49,1.28,'#7a4735']],
  [240,[-256.64,-394.76,3.79,1.85,1.95,1.64,18,1.13,'#698344']],
  [250,[-252.54,-382.13,3.57,1.73,1.85,1.61,39,.92,'#69362c']],
  [267,[-251.21,-305.68,3.26,1.41,1.67,1.36,48,.97,'#517135']],
  [289,[-244.33,-180.47,4.94,2.23,2.41,2.02,23,1.32,'#638339']],
  [301,[-256.01,-143.94,7.62,3.42,3.81,3.58,25,2.46,'#456233']],
  [313,[-257.51,-110.78,18.9,7.36,7.84,7.04,43,4.52,'#58733c']],
  [331,[-289.31,13.67,17.68,8,8.13,7.96,52,4.86,'#496337']],
  [331,[-247.69,13.41,6.14,1.76,1.87,1.73,32,1.44,'#637d2c']],
  [331,[-256.16,13.02,6.44,2.61,2.87,2.23,59,1.97,'#537032']],
  [331,[-265.94,13.15,6.12,2.52,2.83,2.37,11,1.57,'#527333']],
  [331,[-245.61,-13.18,7.62,3.46,3.73,3.58,33,1.87,'#536c30']],
];
const lawn=[
  [235,[-254.65,-454.7,-239.96,-423.11]], [240,[-255,-423.11,-239.95,-394]],
  [250,[-254.71,-394,-239.95,-360.11]], [257,[-254.7,-360.11,-239.77,-330.61]],
  [267,[-255.9,-330.61,-239.74,-302.8]], [289,[-271.83,-214.6,-239.58,-165.1]],
  [301,[-269.37,-165.1,-239.51,-117.31]], [313,[-269.41,-116.75,-239.41,-76.14]],
  [318,[-273.5,-76.14,-239.33,-28.45]], [331,[-278.75,-28.45,-239.18,19.5]],
  [342,[-277.25,25.7,-239.17,66]],
];

function grounds(course,applied){
  const selected=rows=>rows.filter(([id])=>applied.has(id)).map(([,data])=>data);
  const trees=selected(crowns);
  // The old LiDAR canopy centre fell over the south edge of 313's drive.
  // Keep the mature crown at the trunk visible beside the concrete instead.
  if(applied.has(313))course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),
    [-257.5,-112.5,18.90179,7.5,0]];
  // Leaf-off imagery also places the large fork west of the turn into
  // the south-facing garage on the shared court, outside its apron.
  if(applied.has(331))course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),
    [-285.5,14.5,17.68282,8,0]];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  course.mownLawns=[...(course.mownLawns??[]),...selected(lawn).map(bounds=>({bounds,spacing:1.36}))];

  const props=selected([...mail]).map(([x,z,view])=>({type:'mailbox',x,z,heading:1.571,views:[view]}));
  if(applied.has(250))props.push({type:'pole',x:-274.03,z:-391.45,heading:0,views:[3254]});
  if(applied.has(271))props.push({type:'dale-service',x:-230.11,z:-307.99,heading:-1.57,views:[3261]});
  if(applied.has(235))props.push({type:'hydrant',x:-240.79,z:-451.27,heading:1.57,views:[3255]});
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props.map(p=>({...p,source:'country-drive'}))];

  // Silver sedan and dark off-roader on the split-level and ranch drives.
  course.residentialParking=[...(course.residentialParking??[]),...selected([
    [235,[94400,-249.86,-441.31,-1.579,'car',0x96999a,'sedan2000']],
    [250,[94401,-249.07,-367.84,-1.567,'suv',0x292b2b]],
  ])];

  const aprons=[];
  for(const id of [225,235,240,250,257,267,313,318,342]){
    if(!applied.has(id))continue;
    const drive=course.buildings.find(b=>b.id===id).driveway;
    if(!drive?.path?.[1]||!drive.widths?.[1])continue;
    const [[,z],[x1,z1]]=drive.path, [width,end]=drive.widths;
    const x=id>=313?-238.73-.0023*(94.8-z):z<-370?-239.58+.0035*(z+370):-239.54+.002*(z+370);
    const section=(a,c,w)=>[[a,c-w/2],[a,c+w/2]];
    aprons.push({road:id>=313?199179427:845498175,kind:'driveway',source:'country-drive',apron:true,
      sections:[section(x+.14,z,width+.42),section(x1,z1,end)]});
  }
  course.frontagePavement=[...(course.frontagePavement??[]),...aprons];
}

// The tan garage in 3292, 3293 and 3295 belongs to 262 across the trees.
// The detached roof formerly mapped at 72414713 covered the through lane
// itself. The 2023 leaf-off aerial shows asphalt widening west towards 256.
function brennanTurnout(course){
  const road=course.roads?.find(r=>r.id===774604537&&r.a===190&&r.b===151);
  if(road?.pts?.[6]?.[0]!==-103.6||road.pts[7]?.[1]!==-360.2||road.width!==4.5||
    course.vacatedLots?.some(b=>b.id===72414713)||course.buildings.some(b=>b.id===72414713)||
    !course.buildings.some(b=>b.id===256&&b.driveway?.path?.[0]?.[0]===-103.4))return;
  course.vacatedLots=[...(course.vacatedLots??[]),{id:72414713,
    poly:[[-101.5,-329.4],[-112.9,-334.2],[-108.6,-344.4],[-97.2,-339.6]]}];
  // Restore the original road grip inside the vacated raster cells.
  const sections=road.pts.slice(6,8).map(([x,z])=>[[x-2.25,z],[x+2.25,z]]);
  course.surveyedRoadSurfaces=[...(course.surveyedRoadSurfaces??[]),sections];
  const pad={source:'brennan-turnout',views:[3292,3293,3295],material:'asphalt',colour:'#777775',
    driveable:true,poly:[[-102.14,-361.7],[-102.71,-355.51],[-104.5,-352.2],[-110.36,-352.1],
      [-110.68,-342.06],[-108.36,-338.48],[-105.69,-336.26],[-105.35,-332.29],
      [-104.73,-332.35],[-102.78,-349.49],[-101.66,-361.64]]};
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),pad]};
}
