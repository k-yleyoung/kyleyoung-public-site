// Cedar Crest appears twice in the street library. The short lane off
// North Fair ends in gravel. The longer road has a paved turning circle.
// Wall and drive coordinates use the 2023 MSDIS orthophoto in local metres.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';

const { white, cream, coal, sash, lamp, drain, porch, garage, door, bush, bed, cladding } = frontage;
const items = new Map();
const shrub = (x,z,width,height,colour) => ({kind:'yard-shrub',c:[x,z],width,height,colour});
const post = (x,z,heading,brickPier=false) => ({type:'mailbox',x,z,heading,brickPier});
const chair = (x,z,elevation,colour) => ({kind:'deck-chair',c:[x,z],elevation,heading:1.49,
  width:.6,height:.85,colour});
const ac = (x,z) => ({kind:'yard-ac',c:[x,z]});
const facing = (face,...features) => features.map(f=>({...f,face}));
const offWhite='#e0dbcd', graphite='#4c4c49', almond='#c5b393';

// The ranch on the slope has a single shuttered sash on the Fair Street
// gable. The flat-roofed rear room is set back behind a second maple.
items.set(68,{
  at:[-365.1,-964.6],views:[3561,3565,3567,3570],
  style:{wallColour:'#af987c',roofColour:'#64584a',trim:offWhite},
  add:[sash(.298,.96,'#6f362f',.84,1.23,'right'),drain(.038,'right'),
    sash(.253,1.35,null,.95,1.08,'back'),sash(.687,.88,null,.96,1.06,'back'),
    lamp(.785,'back'),ac(-360.98,-965.53),
    shrub(-354.59,-948.94,1.31,.88,'#7d3241'),shrub(-352.14,-949.26,1.53,1.12,'#4d652b')],
  planting:[bed(.839,3.44,.96,7,'#ca876d'),bush(.683,1.2,.8,'#556333')],
  props:[post(-337.54,-942.25,1.56),post(-337.55,-942.89,1.56)],
  lawn:[-366,-986,-336.57,-934.68],
});

items.set(63,{
  at:[-376,-979.9],kind:'garage',views:[3565,3567,3570,1030],
  style:{wallColour:'#d7cabb',roofColour:'#75614f',trim:white},
  amend:f=>f.kind==='garage-door'?{...f,panels:[4,4],colour:white}:f,
  add:[lamp(.498),drain(.022),drain(.974),sash(.67,1.06,'#72382b',.92,1.03,'right'),
    door(.217,cream,1.43,'right'),lamp(.296,'right')],
});

// Dark returns, white casings and a pale rail behind the charcoal house.
items.set(73,{
  at:[-412.7,-943.7],views:[3563,1029,1030],
  style:{wallColour:'#555c5f',roofColour:'#515458'},
  amend:f=>f.kind==='garage-door'?{...f,panels:[6,4],colour:'#684538'}:f,
  add:[lamp(.713),drain(.026),drain(.962,'right'),sash(.78,.89,coal,.89,1.19,'right'),
    sash(.19,1.46,null,.92,1.04,'back'),sash(.468,.91,null,.92,1.04,'back'),
    {kind:'board-fence',finish:'picket',height:1.09,colour:white,path:[[-388.95,-954.32],[-389.04,-965.94]]},
    {kind:'board-fence',finish:'picket',height:1.09,colour:white,path:[[-389.04,-965.94],[-397.11,-965.83]]},
    ac(-397.42,-954.43)],
  props:[{type:'pole',x:-369.09,z:-936.02,heading:-1.57,detail:'service loops'},
    {type:'pole',x:-398.62,z:-935.79,heading:-1.57}],
  lawn:[-413,-967,-377,-934.96],
});

// 3564 sees the garden elevation, opposite the entry beside the gravel
// drive. Keep the gameplay door in place and add the garden landing.
items.set(87,{
  at:[-391.9,-922],views:[3564,1028,1029],
  style:{wallColour:'#c7b59e',roofColour:'#61574c'},
  add:[...facing('left',sash(.105,1.02,graphite),sash(.243,.91,graphite),
    sash(.395,.75,null,.81,1.32),door(.531,'#e0d9c7',.32),lamp(.567),
    sash(.723,.61,null,.71,1.36),sash(.888,1.04,graphite),
    porch(.448,.621,3.21,'none',0,{deckColour:'#b19c82',stepSide:'right'}),
    drain(.021),drain(.984)),
    lamp(.168),shrub(-381.91,-920.5,1.21,.81,'#476038'),
    shrub(-382.05,-904.56,1.44,.93,'#7a453a')],
  planting:facing('left',bed(.705,3.93,.91,6,'#ca6d61'),bed(.26,4.73,.83,7,'#bf6063')),
  lawn:[-397,-926.67,-340,-890.23],
});

// The aerial shows the broad unpaved pull-in against the west wall.
// The backs of the two bays are obscured in the road photographs.
items.set(97,{
  at:[-387.5,-889.2],views:[1028,3564],aerial:true,
  style:{wallColour:'#c2b4a1',roofColour:'#8c7666',garage:{type:'none',doors:0},porch:'none',shrubs:'none'},
  fit:{blankFaces:['front','back']},
  add:[...facing('left',garage(.215,3.73,offWhite),door(.499,offWhite,1.21),
    garage(.773,3.7,offWhite),lamp(.573),drain(.021),drain(.98)),
    sash(.24,.95,null,1.18,.84,'right'),sash(.732,.95,null,1.18,.84,'right')],
  lawn:[-398,-890.4,-364,-869.7],
});

// The Arrowhead duplexes have unbroken siding on their outer ends.
// Each has two small rear pads. 3547 shows the chair pair by the windows.
for(const [id,at,views,base,floor] of [
  [128,[-456,-820.3],[3547,3548,1013],-808.02,232.71],
  [133,[-455.9,-790.7],[3535,3537,3548],-778.34,231.87],
]){
  items.set(id,{
    at,views,fit:{blankFaces:['left','right']},
    amend:f=>f.kind==='cladding'?{...f,colour:'#927759',y1:.81}:
      f.kind==='window'?{...f,frame:'#53493d',y:.78,h:1.28}:
      f.kind==='garage-door'?{...f,panels:[4,4],colour:almond}:f,
    add:[...facing('back',sash(.101,.93),door(.245,'#735f4b'),sash(.39,.94),
      sash(.61,.94),door(.755,'#735f4b'),sash(.899,.93),drain(.021),drain(.978)),
      ac(-470.44,base-.9),ac(-470.47,base+.93),
      chair(-455.1,base+8.27,floor,'#944237'),
      ...(id===128?[chair(-455.07,base+9.48,floor,'#775c47')]:[chair(-455.08,base-9.76,floor,'#a94846')])],
    props:id===128?[{type:'dale-service',x:-450.22,z:-792.58,heading:1.56},
      {type:'dale-service',x:-451.1,z:-792.36,heading:1.56}]:[],
    lawn:[-471,base-14.2,-448.66,base+14.2],
  });
}

// The west end of the lane has a grass island, a globe lamp, two masonry
// mailboxes and a separate circular drive with a small planted centre.
items.set(165,{
  at:[-654.4,-647.2],views:[3527,3529,3531,3526],
  // The single box roof ran across the entire south court. Fit two
  // intersecting hips to the stepped walls and retain the LiDAR peak.
  fit:{closeHipSoffits:true,parts:[
    {c:[-675.78,-641.53],w:16.26,d:22.75,angle:1.243,heading:'compass',
      type:'hip',ridgeDir:2.814,eave:5.6,ridge:8.8,datum:237.851},
    {c:[-666.61,-647.69],w:22.98,d:8.91,angle:1.243,heading:'compass',
      type:'hip',ridgeDir:1.243,eave:5.6,ridge:7.68,datum:237.851},
  ]},
  style:{wall:'brick',wallColour:'#cfb999',wall2:null,roofColour:'#595958',roof:'hip',
    trim:cream,garage:{type:'none',doors:0},porch:'none',shutters:null,bay:'none',shrubs:'none',details:[],chimney:'none'},
  add:[...facing('left',sash(.135,.99,null,.61,1.67),sash(.314,1.19,null,.61,1.67),
    sash(.457,1.13,null,.61,1.67),sash(.134,1,null,3.26,1.45),sash(.312,1.2,null,3.26,1.46),
    sash(.458,1.13,null,3.26,1.46),door(.768,'#5e4d39',.27),lamp(.704),lamp(.83),
    porch(.656,.889,2.03,'gable',2,{datum:237.851,eave:5.03,archRise:.52,roofRise:1.97,colour:'#d9cfb4',postWidth:.42,
      gableFill:true,gableColour:'#e1d1b3'}),{...sash(.767,2.4,null,2.48,1.85),style:'arched',archRise:.38,panes:[3,2]},
    drain(.023),drain(.969)),
    ...facing('front',sash(.098,1.48,null,.49,1.94),sash(.282,1.47,null,.49,1.94),
      sash(.098,1.48,null,3.28,1.56),sash(.282,1.47,null,3.28,1.56),
      ...[.512,.627,.747].map(u=>sash(u,1.04,null,.5,1.95)),
      sash(.621,1.66,null,3.28,1.48),cladding(.44,.82,'stone','#c7b18d',.42),drain(.802)),
    {kind:'chimney',at:'left-end',u:.36,colour:'#a48463',material:'brick',w:1.16},
    shrub(-665.72,-639.1,2.33,1.56,'#567334'),shrub(-657.23,-643.42,1.59,1,'#366333'),
    shrub(-654.74,-642.6,1.72,1.39,'#385236')],
  props:[post(-602.95,-624.17,2.98,true),post(-614.04,-603.16,1.86,true),
    {type:'light',style:'globe',x:-601.85,z:-611.18,heading:1.56}],
  lawn:[-666,-653,-599,-615],
});
items.set(72012923,{
  at:[-662.7,-690.1],views:[3529,3531],kind:'garage',aerial:true,
  style:{wall:'brick',wallColour:'#c3aa88',roofColour:'#58575a',trim:cream},
  fit:{blankFaces:['front','right']},
  add:[door(.488,'#705a41'),...facing('back',garage(.257,5.13,cream),garage(.743,5.13,cream),
    lamp(.5),drain(.021),drain(.98)),sash(.55,1.25,null,.93,.96,'left')],
});

// The buildings beyond the public camera coverage are constrained by
// roof colour, plan, access, vehicles and hardstanding in the orthophoto.
// Use the measured door anchors. Bay divisions and service windows are
// estimates and do not have street reference numbers.
function outer(id,at,roofColour,add,wallColour='#c2c4bc'){
  items.set(id,{at,aerial:true,views:[],style:{roofColour,wall:'siding',wallColour,trim:offWhite,
    wall2:null,garage:{type:'none',doors:0},porch:'none',shutters:null,shrubs:'none',bay:'none',details:[]},
    fit:{blankFaces:['front','left','right','back']},add});
}
// Route 14 measured this long stable's outline, walls and colours from photo 5714. Only what that photo cannot show comes
// from here: the far side, and the gravel yard and drive seen from the air.
items.set(43,{at:[-403.81,-1022.03],aerial:true,views:[],add:[...facing('back',garage(.194,4.58,white),garage(.395,4.58,white),
    garage(.612,4.58,white),door(.765,cream,1.51),sash(.884,1.27,null,1.18,.68),drain(.012),drain(.988))]});
outer(53,[-498.2,-1009.3],'#536465',[
  ...facing('right',door(.485,cream),lamp(.54),garage(.232,4.18,offWhite),sash(.711,1.4),drain(.94)),
  ...[.132,.275,.524,.796].map(u=>sash(u,1.21,null,.92,1.1))]);
outer(72,[-493.3,-948.5],'#384e53',[
  ...facing('left',garage(.211,4.45,offWhite),door(.501,cream,1.51),garage(.771,4.45,offWhite),
    lamp(.44),drain(.022),drain(.98)),sash(.417,1.17,null,1.12,.68)]);
outer(100,[-591.2,-879],'#606558',[
  ...facing('right',door(.219,'#523827'),lamp(.273),garage(.53,4.72,white),
    sash(.298,1.32,null,2.48,1.18),sash(.55,1.61,null,2.48,1.18)),
  ...[.128,.34,.68,.882].map(u=>sash(u,1.18,null,1.96,1.27)),
  drain(.036),drain(.965),ac(-577.38,-860.21)],'#c5af9c');
outer(104,[-540.8,-872.1],'#6c6756',[
  door(.246,cream),lamp(.303),garage(.629,6.19,offWhite),drain(.02),drain(.982),
  sash(.295,1.2,null,2.89,1.2),sash(.724,1.2,null,2.89,1.2),
  ...[.159,.382,.618,.845].map(u=>sash(u,.94,null,1.29,1.08,'right'))]);
outer(132,[-577.7,-777.1],'#dbd9d0',[
  door(.51,cream,1.52),lamp(.58),garage(.24,3.27,white),garage(.771,3.27,white),
  sash(.278,.96,null,1.14,.94,'right'),sash(.755,.96,null,1.14,.94,'right'),drain(.014),drain(.985)]);

const crowns=[
  [68,[-344.36,-946.02,8.63,4.01,4.63,4.21,19,1.49,'#577633']],
  [68,[-351.34,-970.13,6.04,2.85,2.51,2.76,27,1.38,'#704144']],
  [87,[-373.37,-916.8,4.73,2.33,2.41,2.21,5,1.41,'#657b3b']],
  [87,[-374.61,-905.67,5.11,2.59,2.87,2.28,14,1.32,'#617038']],
  [97,[-373.64,-890.51,4.88,2.51,2.74,2.26,8,1.39,'#82433c']],
  [128,[-450.82,-815.58,5.73,1.97,1.91,1.83,18,1.14,'#607f2a']],
  [133,[-451.15,-787.52,5.27,1.77,1.84,1.69,4,1.25,'#637f39']],
  [133,[-450.9,-769.63,4.92,1.93,1.91,1.85,9,1.15,'#547139']],
  [165,[-618.41,-634.8,9.08,4.21,4.31,3.97,7,1.17,'#57733a']],
  [165,[-605.67,-655.4,6.31,3.16,3.15,2.97,6,1.51,'#6c763d']],
];
function grounds(course,ids){
  const profiles=crowns.filter(([id])=>ids.has(id)).map(([,tree])=>tree);
  course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...profiles];
  course.photoTrees=[...(course.photoTrees??[]),...profiles.map(t=>[...t.slice(0,4),0])];
  const fixtures=[],lawns=[],lots=[],aprons=[];
  const pad=(poly,material='concrete',holes)=>lots.push({source:'cedar-infill',poly,material,holes,driveable:true});
  const apron=(road,sections)=>aprons.push({road,kind:'driveway',source:'cedar-infill',apron:true,sections});
  for(const id of ids){
    const {props,views,lawn}=items.get(id);
    if(lawn)lawns.push({bounds:lawn,spacing:1.52});
    for(const p of props??[]){
      const item={...p,source:'cedar-infill',views};
      if(p.type==='pole'&&fixtures.at(-1)?.type==='pole')item.prev=fixtures.at(-1);
      fixtures.push(item);
    }
  }
  const lane=18568981;
  if(ids.has(68)){
    course.roads=course.roads?.map(r=>r.id===lane&&r.a===64&&r.b===65&&!r.sidewalkPaths?{...r,sidewalk:'none'}:r);
    apron(lane,[[[-366.4,-934.37],[-359.31,-934.22]],[[-366.12,-937.21],[-359.79,-937.14]]]);
  }
  if(ids.has(87)){
    apron(lane,[[[-392.59,-928.15],[-383.56,-928.71]],[[-391.39,-925.27],[-384.89,-925.76]]]);
    pad([[-375.32,-926.87],[-372.06,-927.02],[-372.28,-919.31],[-375.85,-918.88]],'gravel');
    pad([[-382.94,-914.52],[-379.21,-914.49],[-379.37,-908.77],[-383.26,-908.94]]);
  }
  if(ids.has(97)){
    pad([[-404.73,-892.59],[-400.13,-891.13],[-396.62,-889.89],[-387.33,-889.06],
      [-388.05,-875.51],[-402.19,-876.09],[-403.74,-880.15]],'gravel');
  }
  if(ids.has(73)){
    apron(lane,[[[-396.05,-933.74],[-388.25,-934.03]],[[-395.72,-936.84],[-389.17,-936.87]]]);
    course.residentialParking=[...(course.residentialParking??[]),
      [94500,-391.27,-939.21,-.034,'pickup',0xc8c6bd,'extcab']];
  }
  for(const [id,center] of [[128,-807.69],[133,-778.26]])if(ids.has(id)){
    apron(1331559247,[[[-447.93,center-5.87],[-447.89,center+5.87]],
      [[-451.04,center-5.4],[-451.01,center+5.4]]]);
    for(const z of [center-5.97,center+5.97])pad([[-470.93,z-1.47],[-469.12,z-1.47],
      [-469.12,z+1.47],[-470.93,z+1.47]]);
  }
  if(ids.has(43)){
    apron(18569696,[[[-469.54,-1062.18],[-464.8,-1062.18]],[[-466.7,-1054.63],[-462.94,-1055.87]],
      [[-456.77,-1027.6],[-453.2,-1029.22]],[[-452.12,-1022.53],[-449.16,-1025.24]],
      [[-441.81,-1017.66],[-440.53,-1021.2]],[[-431.47,-1016.19],[-431.12,-1019.89]]]);
    pad([[-432,-1021.48],[-404.81,-1021.89],[-405.3,-1015.72],[-411.68,-1008.32],
      [-423.7,-1009.79],[-431.5,-1015.98]],'gravel');
  }
  if(ids.has(53))pad([[-534.55,-1012.89],[-519.63,-1010.08],[-520.76,-1005.08],[-534.87,-1007.96]]);
  if(ids.has(72)){
    pad([[-494.15,-948.45],[-476.87,-947.67],[-473.64,-952.27],[-469.7,-956.58],[-468.47,-945.17],
      [-464.17,-935.15],[-467.76,-933.46],[-475.53,-936.51],[-493.42,-936.52]],'gravel');
    course.residentialParking=[...(course.residentialParking??[]),
      [94501,-472,-945.04,-2.46,'pickup',0x982c25,'extcab']];
  }
  if(ids.has(100)){
    pad([[-594,-841.83],[-592.63,-857.08],[-581.46,-855.9],[-582.76,-840.5]]);
    pad([[-581.62,-856.4],[-580.42,-864.16],[-577.19,-863.52],[-577.97,-855.46]]);
    course.residentialParking=[...(course.residentialParking??[]),
      [94502,-585.15,-850.68,.101,'pickup',0x9d342c,'extcab']];
  }
  if(ids.has(104))pad([[-548.9,-835.53],[-543.04,-848.05],[-531.27,-846.16],[-526.39,-854.58],
    [-523.27,-852.43],[-529.26,-835.95],[-538.18,-830.62]],'gravel');
  if(ids.has(132))pad([[-614.13,-787.27],[-594.59,-784.62],[-592.72,-774.61],
    [-606.66,-772.55],[-613.21,-778.29]],'gravel');
  if(ids.has(165)){
    // The public turnaround is a second circle, roughly 47 m east of the
    // house. Flare the mouth of the drive into the outer edge of the lane.
    const circle=r=>Array.from({length:32},(_,i)=>[-602.5+Math.cos(i*Math.PI/16)*r,-611.3+Math.sin(i*Math.PI/16)*r]);
    pad(circle(11.14),'concrete',[circle(3.62).reverse()]);
    lots.push({source:'cedar-infill',poly:circle(3.66),holes:[circle(3.32).reverse()],material:'kerb',lift:.139});
    pad([[-610.13,-619.24],[-612.26,-619.58],[-615.69,-621.92],[-619.45,-624.98],
      [-623.44,-630.94],[-628.21,-635.97],[-634.04,-637.88],[-636.45,-633.61],
      [-631.23,-632.39],[-628.57,-631.86],[-625.95,-627.36],[-622.48,-622.93],
      [-618.33,-619.27],[-615.17,-617.11],[-613.32,-615.26],[-612.85,-612.67]]);
    // Tangent from the existing private road to the circular court, with
    // the small centre island left open in the pavement and traction mask.
    const ring=r=>Array.from({length:32},(_,i)=>[-648.65+Math.cos(i*Math.PI/16)*r,-630.24+Math.sin(i*Math.PI/16)*r]);
    pad(ring(9.03),'concrete',[ring(3.8).reverse()]);
    // An old service-road cell reaches the island. Cover it with the
    // planted disc and pale edging without moving the shared route node.
    lots.push({source:'cedar-infill',material:'kerb',poly:ring(3.82),holes:[ring(3.35).reverse()],lift:.121},
      {source:'cedar-infill',material:'park-chips',poly:ring(3.36),colour:'#476332',lift:.092});
    pad([[-638.31,-637.35],[-634.22,-633.59],[-640.12,-630.04],[-641.75,-636.39]]);
    // Broad entrance walk and the paired light stone borders visible
    // on the aerial between the circular drive and the steps.
    pad([[-655.15,-632.58],[-659.33,-634.61],[-664.07,-636.02],[-663.08,-639.02],
      [-659.18,-637.45],[-655.07,-636.32]]);
    for(const [x,z] of [[-663.76,-636.13],[-662.9,-638.76]]){
      const line=[[x,z],[x+7.78,z+2.67],[x+7.72,z+2.88],[x-.06,z+.2]];
      lots.push({source:'cedar-infill',material:'kerb',poly:line,colour:'#ece4d2',lift:.14});
    }
    pad([[-635.78,-633.97],[-652.19,-663.69],[-655.64,-665.18],[-665.71,-660.79],
      [-667.04,-665.23],[-654.81,-670.26],[-649.49,-669.05],[-632.06,-636.19]]);
    if(ids.has(72012923))pad([[-670.81,-675.91],[-658.87,-681.33],[-653.78,-667.67],
      [-665.14,-662.39]]);
    course.roads=course.roads?.map(r=>r.id===18568978&&r.a===58&&r.b===59&&!r.sidewalkPaths?{...r,sidewalk:'none'}:r);
  }
  course.mownLawns=[...(course.mownLawns??[]),...lawns];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...fixtures];
  course.frontagePavement=[...(course.frontagePavement??[]),...aprons];
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...lots]};
}

export function fitCedarInfill(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const ids=new Set();
  course.buildings=course.buildings.map(b=>{
    const s=items.get(b.id);
    if(!s||b.kind!==(s.kind??'house')||b.fit?.cedarViews||!b.door||!(b.poly?.length>=4)||
      b.poly[0]?.[0]!==s.at[0]||b.poly[0][1]!==s.at[1])return b;
    const extra=s.add.map(f=>f.kind==='window'?{...f,projectingCasing:true,casingWidth:.06}:f);
    const features=[...(b.fit?.features??[]).map(f=>s.amend?s.amend(f):f),...extra];
    ids.add(b.id);
    return {...b,style:{...b.style,...s.style},fit:{outlineWalls:true,...b.fit,...s.fit,
      features,openings:'full',mailbox:false,cedarViews:s.views,
      ...(s.aerial?{cedarAerial:'MSDIS 2023'}:{}),...(s.planting?{planting:s.planting}:{})}};
  });
  if(ids.size)grounds(course,ids);
}
