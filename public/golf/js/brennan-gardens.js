// Brennan Drive, Chillicothe Street References 273, 3256, 3295–3304.
// Leaf-off MSDIS imagery gives the lot lines, tree positions and walks.
// Trim, screen spacing and planting heights are estimated from the views.
import {frame,group} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const ivory='#e5e1d2',timber='#5f4934',charcoal='#302d28';
const edge=(b,i,j)=>frame(b.poly[i],b.poly[j]);
const lawn=at=>group({at,near:true});

function planter(g,f,u,d,h,c){
  g.box(f,u,-.04,.318,h,d,.32,c,'PLAIN',{back:true});
  g.box(f,u-.035,h-.073,.389,.061,d+.035,.391,c,'PLAIN',{back:true});
  g.box(f,u-.012,h-.014,.349,.195,d+.024,.368,'#546733','LEAF',{back:true});
}

// 3296. The divided casements are tall, with short tan aprons and
// pale shutters. The drive is screened by a continuous clipped hedge.
function oakRanch(b,g){
  const f=edge(b,1,2),garage=edge(b,3,4);
  for(const window of b.fit.features.filter(x=>x.kind==='window'&&x.face==='front')){
    const u=window.u*21.84,w=window.w;
    g.box(f,u-w*.5-.065,.206,w+.13,.111,.138,.153,'#b39178','BRICK');
    g.quad(f,u-w*.45,.404,w*.9,.596,.109,'#c7b79a','WOOD');
    g.quad(f,u-w*.432,.428,w*.864,.546,.116,'#ae9b7c','WOOD');
    for(const h of [1.47,1.744,1.987])g.quad(f,u-w*.47,h,w*.94,.028,.119,ivory,'WOOD');
    g.quad(f,u-.019,1.079,.038,1.058,.123,ivory,'WOOD');
  }
  // Close the gap between the canopy trim and the main soffit.
  g.box(f,10.09,2.119,3.11,.162,1.384,1.482,ivory,'WOOD',{bottom:true});
  for(const u of [10.243,12.849])g.box(f,u,-.013,.139,2.152,1.246,.132,ivory,'WOOD',{back:true});
  g.box(f,10.377,.044,.181,2.099,1.166,.08,'#ccb68d','WOOD',{back:true});
  g.box(f,10.136,2.29,3.045,.032,1.363,1.38,'#776856','SHINGLE');
  g.quad(f,10.892,.157,.881,1.771,.119,'#484c47','METAL');
  g.quad(f,10.969,.224,.724,1.623,.126,[0,0,.227],'GLASS');
  g.box(f,10.845,.886,.047,.194,.192,.082,'#926539','METAL');
  g.box(f,10.434,-.237,1.903,.204,1.706,.453,'#b1aba0','CONCRETE');
  for(const u of [.89,6.466])g.box(garage,u,-.351,.128,2.518,.176,.187,ivory,'WOOD');
  g.box(garage,.893,2.042,5.701,.136,.182,.194,ivory,'WOOD');
  // The curve to the steps runs behind the hedge. Leave the whole
  // measured path free, including the flare where it meets the apron.
  const planting=b.fit.planting.map((p,i)=>p.kind==='shrub'?
    {...p,w:1.406,h:.989,detail:true,u:.548,out:4.39+i*1.216}:{...p,u:.55,out:9.117});
  const groups=[];
  for(const z of [-394.18,-392.964,-391.748,-390.532]){
    const at=[-97.94,z],g=lawn(at);
    g.box(frame([-97.94,z-.685],[-97.94,z+.685]),0,-.149,1.353,.887,.438,.876,'#405727','LEAF',{back:true});
    groups.push(g.data());
  }
  const features=b.fit.features.map(x=>x.kind==='porch'?{...x,roof:'none',columns:0}:
    x.kind==='garage-door'?{...x,panels:[1,6],colour:'#d8c9ad'}:x);
  return {groups,features,planting};
}

// 3299 and 273. The hoop and low stepped brick wing sit just off
// the garage apron. A continuous casing surrounds the three-light bay.
function blueDoor(b,g){
  const f=edge(b,3,0);
  for(const u of [.476,5.689])g.box(f,u,-.511,.157,2.494,.174,.19,ivory,'WOOD');
  g.box(f,.461,1.963,5.394,.124,.181,.214,ivory,'WOOD');
  for(const u of [6.546,7.32,8.825,9.607])g.box(f,u,.325,.094,1.779,.157,.139,ivory,'WOOD');
  g.box(f,6.52,.287,3.212,.113,.204,.203,'#b2a996','STONE');
  g.quad(f,6.563,1.648,3.129,.354,.109,'#bdbbb2','PLAIN');
  for(let i=0;i<6;i++)g.quad(f,6.563,1.664+.054*i,3.129,.017,.113,'#93938d','PLAIN');
  for(const u of [14.366,17.638]){
    g.box(f,u,.998,1.041,.101,.141,.176,'#b88b74','BRICK');
    g.quad(f,u+.077,1.568,.879,.446,.118,'#a8a699','PLAIN');
    for(let j=0;j<7;j++)g.quad(f,u+.077,1.596+.054*j,.879,.016,.122,'#82837b','PLAIN');
  }
  g.box(f,6.375,2.037,6.706,.131,1.048,1.068,ivory,'WOOD',{bottom:true});
  for(const u of [6.485,12.681])g.box(f,u,-.044,.133,2.092,.886,.157,ivory,'WOOD',{back:true});
  g.box(f,6.514,-.038,.437,2.129,.865,.901,'#9d674f','BRICK',{back:true});
  g.quad(f,11.125,.302,.827,1.589,.115,'#2b4767','WOOD');
  for(const y of [.43,1.276])for(const u of [11.174,11.545]){
    g.quad(f,u,y,.326,.515,.121,'#516788','WOOD');
    g.quad(f,u+.027,y+.04,.272,.438,.126,'#2c4261','WOOD');
  }
  g.box(f,11.854,.948,.051,.136,.191,.097,'#c29858','METAL');
  const wing=frame([-150.54,-396.74],[-148.615,-396.773]),wall=lawn([-149.49,-396.76]);
  for(let j=0;j<5;j++){
    wall.box(wing,j*.383,-.146,.383,.882+j*.074,.132,.311,'#9c624d','BRICK',{back:true});
    wall.box(wing,j*.383,.735+j*.074,.383,.061,.149,.346,'#c08462','BRICK',{back:true});
  }
  const features=b.fit.features.map(x=>x.kind==='porch'?{...x,roof:'none',columns:0}:
    x.kind==='garage-door'?{...x,panels:[1,6],colour:'#ebeae1'}:x);
  const planting=b.fit.planting.map(p=>p.kind==='shrub'?{...p,w:p.w*.74,h:p.h*.86}:p);
  // The drive can hold a near-constant width through the middle again
  // after clearing the duplicate trunk. Meet the road before the crown.
  const driveway={...b.driveway,path:[[-145.48,-381.62],[-145.5,-383.68],[-145.53,-389],
    ...b.driveway.path.slice(3)],widths:[7.42,6.36,6.21,...b.driveway.widths.slice(3)]};
  return {features,planting,driveway,groups:[wall.data()],
    props:[{type:'park-drive-goal',x:-149.32,z:-394.75,heading:Math.PI/2}],
    // The two overlapping canopy returns at the road and on the drive
    // are absent in 3299. Retain the surveyed crown along the back fence.
    exclude:[[-148.5,-388.5,13.37889,5,0],[-151.5,-385.5,12.75584,6,0]],
    crowns:[[-119.35,-394.41,12.88,5.8,6.42,5.55,52,2.32,'#4e6834']]};
}

// 3303. A low covered patio, shaded screen panels, chimney cap and
// pale brick on the return. Keep the surveyed building and roof extents.
function cornerPatio(b,g){
  const side=edge(b,2,3),end=edge(b,1,2);
  for(const [f,n] of [[side,5],[end,4]]){
    const width=f.L/n;
    for(let i=0;i<n;i++){
      const u=i*width;
      g.quad(f,u+.021,.053,width-.037,1.899,.12,i%2?'#414139':'#3b4035','PLAIN');
      g.quad(f,u+.045,.224,width-.085,1.522,.125,[0,0,.14],'GLASS');
      g.box(f,u,.01,.083,1.991,.155,.123,'#cabc9d','WOOD');
    }
    g.box(f,0,.032,f.L,.128,.19,.26,'#a89c84','STONE');
    g.box(f,0,1.871,f.L,.144,.222,.234,'#d9cdb0','WOOD');
    g.quad(f,0,.739,f.L,.053,.167,'#958871','WOOD');
  }
  // Patio table and metal legs under the edge of the screen room.
  g.box(end,1.308,.55,1.212,.069,.995,.635,'#867866','WOOD',{back:true});
  for(const u of [1.361,2.414])g.box(end,u,-.22,.059,.778,.943,.058,charcoal,'METAL',{back:true});
  const chimney=frame([-209.77,-393.55],[-208.994,-393.55]);
  g.box(chimney,0,7.11,chimney.L,.126,.027,1.506,'#b2a189','STONE',{back:true});
  g.box(chimney,.167,7.229,.419,.231,-.32,.57,'#6b6254','METAL',{back:true});
  const planting=b.fit.planting.map(x=>({...x,detail:false}));
  const features=b.fit.features.map(x=>x.kind==='garage-door'?{...x,panels:[1,6]}:x);
  return {planting,features};
}

function chair(g,f,u,c){
  for(const x of [u,u+.58]){
    g.box(f,x,-.03,.055,.634,.749,.063,timber,'WOOD',{back:true});
    g.box(f,x-.01,.557,.084,.07,.77,.67,timber,'WOOD',{back:true});
  }
  g.box(f,u,.288,.633,.125,.758,.628,c,'PLAIN',{back:true});
  g.box(f,u,.365,.633,.561,.276,.157,c,'PLAIN',{back:true});
}

// 3302. Seat the porch beam below the long hip.
// Seats and planters sit on opposite sides of the broad double door.
function bracedPorch(b,g){
  const f=edge(b,5,6);
  g.box(f,.555,1.956,8.938,.161,.727,.204,'#dfcfaa','WOOD',{back:true,bottom:true});
  for(const u of [.998,5.35,9.522]){
    g.box(f,u-.083,-.068,.168,.217,.529,.179,'#cfc2a5','STONE',{back:true});
    g.box(f,u-.11,1.827,.225,.192,.573,.248,'#d9caab','WOOD',{back:true});
  }
  chair(g,f,1.49,'#baa688');
  chair(g,f,7.892,'#a19275');
  planter(g,f,2.605,.808,.286,'#58442f');
  planter(g,f,6.318,.794,.307,'#735446');
  const features=b.fit.features.map(x=>x.kind==='porch'?{...x,eave:2.333}:
    x.kind==='garage-door'?{...x,panels:[1,6]}:x);
  const planting=b.fit.planting.map(p=>p.u>.44&&p.u<.61&&!p.face?{...p,h:.704,w:1.196,out:2.62}:p);
  return {features,planting};
}

// 3295, 3298. Fill the bare brick recess over the entry with its small
// upper sash. The short roof returns either side of the east gable are
// visible where it meets the lower eaves. Keep the curved paver walk.
function twinGables(b,g){
  const gable=edge(b,5,6),entry=edge(b,7,8);
  for(const [u0,u1] of [[2.813,4.965],[8.666,10.344]]){
    const p=gable.p;
    g.face([p(u0,3.569,.561),p(u1,3.569,.561),p(u1,3.92,-.035),p(u0,3.92,-.035)],
      '#585758','SHINGLE',[0,1,0]);
    g.box(gable,u0,3.456,u1-u0,.116,.576,.641,ivory,'WOOD',{bottom:true});
  }
  g.box(entry,4.791,3.521,1.28,1.642,.229,.227,ivory,'WOOD');
  g.quad(entry,4.863,3.63,1.137,1.443,.235,[0,0,.14],'GLASS');
  for(let i=1;i<4;i++){
    g.quad(entry,4.842,3.627+i*.351,1.16,.038,.248,ivory,'WOOD');
    g.quad(entry,4.831+i*.291,3.627,.037,1.434,.249,ivory,'WOOD');
  }
  g.box(entry,4.711,3.486,1.468,.084,.331,.317,'#9e765e','BRICK');
  const features=b.fit.features.map(x=>x.kind==='window'&&x.y===3.25?{...x,panes:[3,4]}:x);
  // Anchor the four outer bushes to the individual beds. The east
  // wing projects five metres farther towards Brennan than the door.
  const beds=new Map([[.1809,[-110.23,-365.32]],[.2831,[-113.22,-365.32]],
    [.8598,[-134.12,-356.32]],[.9708,[-136.83,-356.34]]]);
  const planting=[];
  for(const p of b.fit.planting){
    if(p.kind!=='shrub')planting.push(p);
    else if(!beds.has(p.u))planting.push({...p,h:p.h*1.19,w:p.w*1.13});
    else features.push({kind:'yard-shrub',c:beds.get(p.u),width:p.w*1.19,height:p.h*1.33,colour:'#425832'});
  }
  return {features,planting,
    crowns:[[-114.729,-365.86,3.46,1.36,1.48,1.216,32,1.036,'#879746'],
      [-106.87,-365.91,3.04,1.336,1.44,1.173,54,.952,'#763e36']]};
}

// 3304. Slate gable, deep reveal, tall narrow evergreens, small
// stone sill, and low ornamental clumps in the long mulch border.
function dormer(b,g){
  const f=edge(b,2,3);
  g.box(f,6.038,3.318,1.376,.099,.153,.171,ivory,'WOOD');
  g.box(f,6.046,4.826,1.354,.087,.118,.137,ivory,'WOOD');
  const planting=b.fit.planting.map(p=>p.kind==='cone'?{...p,h:p.h*1.29,w:p.w*.771,colour:'#385443'}:
    p.kind==='shrub'&&p.face==='left'?{...p,w:p.w*.761,h:.496}:p);
  const features=b.fit.features.map(x=>x.kind==='window'&&x.face==='left'?
    {...x,frame:ivory,panes:[1,2],y:3.417,h:1.331}:x);
  for(const [x,z] of [[-194.91,-359.67],[-199.44,-359.39],[-202.07,-359.58]])
    features.push({kind:'yard-shrub',c:[x,z],width:.787,height:.47,colour:'#627741'});
  return {planting,features};
}

const sites=new Map([
  [243,[-110,-413.8,3296,oakRanch]],
  [244,[-127.2,-397.3,3299,blueDoor]],
  [246,[-202.9,-387.3,3303,cornerPatio]],
  [247,[-177.1,-405.5,3302,bracedPorch]],
  [256,[-133.4,-346.1,3295,twinGables]],
  [259,[-196.3,-333.6,3304,dormer]],
]);

export function fitBrennanGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const crowns=[],exclude=[],props=[];
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||!b.driveway?.path?.length||b.kind!=='house'||b.fit?.brennanGardenViews||!b.fit?.features?.length||!b.fit.planting?.length)return b;
    const [x,z,ref,draw]=site,views=b.fit.streetReference?.views;
    if(b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z||!views?.includes(ref))return b;
    const g=group({near:true}),detail=draw(b,g);
    crowns.push(...(detail.crowns??[]));
    exclude.push(...(detail.exclude??[]));
    props.push(...(detail.props??[]).map(p=>({...p,source:'brennan-gardens',views})));
    return {...b,driveway:detail.driveway??b.driveway,fit:{...b.fit,brennanGardenViews:views,
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...(detail.groups??[])],
      features:detail.features??b.fit.features,planting:detail.planting??b.fit.planting}};
  });
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(exclude.length)course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...exclude];
  if(crowns.length){
    course.photoTrees=[...(course.photoTrees??[]),...crowns.map(c=>[...c.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...crowns];
  }
}
