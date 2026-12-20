// June Street References and the leaf-off 2023 MSDIS ortho. The latter
// resolves the two ends of the pickets, the ditch and the west fence.
// Slat spacing, plant heights and the shaded parts of the porches are estimates.
import {hasChillicotheCivicMap} from './civic-geometry.js';
import {frame,group} from './north-washington-fronts.js';
import {frontage} from './neighborhood-photo-fits.js';

const {bed,white}=frontage;
const source='mohawk-gardens';
const shrub=(x,z,width,height,colour)=>({kind:'yard-shrub',c:[x,z],width,height,colour});
const rail=(a,b)=>({kind:'board-fence',finish:'panel',path:[a,b],colour:'#887563',height:1.69});
const mail=(x,z)=>({type:'mailbox',x,z,heading:-.027});

// Both photos show a continuous dark brow above the garages. Its return
// meets the existing slope behind the front columns, below the upstairs glass.
function duplex(b,g){
  const f=frame(b.poly[3],b.poly[0]),d=1.89;
  const p=(x,h,z)=>f.p(x,h,z);
  const roof=[p(-.38,2.65,d),p(f.L+.38,2.65,d),p(f.L-2.8,3.46,-1.91),p(2.8,3.46,-1.91)];
  g.face(roof,'#505055','SHINGLE',[0,1,0]);
  g.face(roof.map(([x,y,z])=>[x,y-.082,z]),'#716e67','WOOD',[0,-1,0]);
  g.box(f,-.38,2.48,f.L+.76,.174,d,.189,white,'WOOD',{bottom:true,back:true});
  g.box(f,-.41,2.58,f.L+.82,.081,d+.045,.12,'#deddd4','METAL');
  for(const a of [0,f.L]){
    const s=a===0?-1:1;
    const corner=a+s*.38;
    g.face([p(corner,2.65,d),p(a-s*2.8,3.46,-1.91),p(corner,2.65,-1.91)],'#535258','SHINGLE',[0,1,0]);
    g.face([p(corner,2.49,d),p(corner,2.655,d),p(corner,2.655,-1.91),p(corner,2.49,-1.91)],
      white,'WOOD',f.t.map(t=>t*s));
  }
  // Slatted porch bench opposite the existing pair of chairs.
  for(let i=0;i<5;i++)g.box(f,1.75,.47+i*.098,1.68,.068,.56,.041,'#4c423e','WOOD',{back:true});
  g.box(f,1.75,.385,1.68,.067,1,.492,'#655951','WOOD',{back:true});
  for(const u of [1.81,3.28]){
    g.box(f,u,.01,.062,.935,.569,.073,'#373233','METAL',{back:true});
    g.box(f,u,.01,.062,.635,.99,.073,'#373233','METAL',{back:true});
    g.box(f,u,.63,.064,.045,1.01,.491,'#373233','METAL',{back:true});
  }
  const peak=frame([74.81,-1054.89],[61.51,-1054.67]);
  const hood=[[-.37,6.82],[.37,6.82],[.37,7.44],[0,7.79],[-.37,7.44]];
  g.face(hood.map(([u,h])=>peak.p(6.65+u,h,.063)),white,'WOOD');
  for(let j=0;j<10;j++){
    const w=.564-Math.max(0,j-6)*.126;
    g.quad(peak,6.65-w/2,6.92+j*.078,w,.039,.071,'#838277','METAL');
  }
  // Brick moulding on the two openings and a light above each bay.
  for(const u of [.408*f.L,.581*f.L]){
    for(const s of [-1,1])g.box(f,u+1.65*s-.064,-.32,.132,2.52,.156,.156,white,'WOOD');
    g.box(f,u-1.713,2.114,3.426,.104,.159,.159,white,'WOOD');
    g.box(f,u-.14,2.291,.28,.087,.123,.124,'#777470','METAL');
  }
  const features=b.fit.features.map(v=>{
    if(v.kind==='porch')return {...v,columns:2,postWidth:.202,postTrim:true};
    if(v.kind==='window'&&v.wallAt)return {...v,panes:[2,3],frame:white};
    if(v.kind==='window'&&v.face==='front')return {...v,panes:[2,3],w:2.29};
    return v;
  });
  return {features,extra:[{kind:'service-meter',face:'right',u:.87},{kind:'service-meter',face:'left',u:.12}]};
}

// Both white corners frame the same open green, on opposite sides of
// the blue ranch. The second one is on the neighboring lawn by the maple.
function pickets(x,z,dir){
  const corner=[x,z],ends=[[x+dir*2.13,z],[x,z+2.19]];
  // Fence posts are part of the streamed yard mesh, not the house.
  return ends.map((p,i)=>({kind:'board-fence',finish:'picket',path:i?[p,corner]:[corner,p],colour:white,height:.91}));
}

function blue(b,g){
  const rails=pickets(-12.23,-1063.87,-1);
  // A white post rail spans the left side of the raised entry. Leave
  // a gap opposite the recorded door, where the concrete path ends.
  const f=frame(b.poly[7],b.poly[0]);
  g.box(f,.14,.745,1.59,.078,1.56,.11,white,'WOOD',{back:true});
  g.box(f,.14,.091,1.59,.079,1.56,.11,white,'WOOD',{back:true});
  for(let i=0;i<9;i++)g.box(f,.246+i*.165,.167,.049,.582,1.543,.051,white,'WOOD',{back:true});
  g.box(f,-.06,2.45,f.L+.12,.195,1.611,.161,white,'WOOD',{back:true,bottom:true});
  const garage=frame(b.poly[1],b.poly[2]);
  for(const u of [7.52,10.64]){
    for(const s of [-1,1]){
      const a=u+1.35*s;
      g.face([garage.p(a,1.778,.137),garage.p(a,2.119,.137),garage.p(a-.34*s,2.119,.137)],white,'WOOD',garage.n);
    }
    g.box(garage,u-1.457,2.075,2.914,.106,.152,.15,white,'WOOD');
  }
  // The old corner was against the drive and obscured the letter box.
  const features=b.fit.features.filter(v=>v.finish!=='picket'&&!(v.kind==='yard-shrub'&&v.c[0]===-27.1));
  return {features,extra:[...rails,shrub(-13.18,-1062.87,1.57,1.39,'#466342'),
    shrub(-15.22,-1063.35,1.48,1.64,'#2c4a2c'),shrub(-12.92,-1060.92,1.18,.87,'#617536')],
    planting:[...b.fit.planting,{...bed(.243,4.37,1.08,7,'#c97870'),face:'left'}],
    props:[mail(-28.32,-1065.61)]};
}

function maple(b,g){
  const rails=pickets(-43.85,-1063.88,1);
  // The dark mulch ring in 3583 is just east of the maple trunk.
  const at=[-41.5,-1058.5];
  const ring=r=>Array.from({length:16},(_,i)=>[at[0]+r*Math.cos(i*Math.PI/8),at[1]+r*Math.sin(i*Math.PI/8)]);
  const disk=ring(1.02);
  const f=frame(b.poly[7],b.poly[0]);
  for(const u of [7.65,11.67])g.box(f,u-1,.87,2,.112,.157,.154,'#b7a993','STONE');
  g.box(f,4.48,-.28,2.04,.296,.961,.98,'#b8aea2','CONCRETE');
  g.box(f,4.57,-.32,1.86,.214,1.28,.36,'#b8aea2','CONCRETE');
  return {extra:[...rails],props:[mail(-47.79,-1064.77)],
    pads:[{poly:disk,material:'park-chips',colour:'#513d33',lift:.046},
      {poly:ring(1.144),holes:[disk],material:'concrete',colour:'#aa9881',lift:.082}],
    trees:[[-57.6,-1048.64,5.18,2.48,2.57,2.12,37,1.33,'#736539']],
    profiles:[[-58.5,-1060.5,12.3616,4,5.52,4.68,56,1.56,'#586e27'],
      [-41.5,-1058.5,13.4506,3,3.8,3.12,6,2.13,'#42682e']]};
}

function wooded(){
  // Thin strip along the drainage swale in 3581. Keep the gravel
  // drive unobstructed and preserve the tall LiDAR returns beyond it.
  const trees=[
    [4.96,-1060.37,6.21,3.19,3.9,3.47,52,.64,'#466128'],
    [1.55,-1055.92,8.04,4.56,4.62,4.85,46,.93,'#415629'],
    [-.63,-1050.36,6.47,3.5,4.13,3.75,22,1.02,'#3b5a30'],
    [-2.26,-1044.82,8.77,3.9,4.47,4.18,18,1.37,'#4d6032'],
    [-3.1,-1038.04,6.71,3.19,3.64,4.24,14,.76,'#3c522d'],
    [-5.2,-1031.69,7.52,4.03,4.26,4.63,68,.99,'#566631'],
    [47.39,-1064,7.04,2.08,2.39,2.18,34,1.47,'#436032'],
  ];
  const extra=[];
  for(const [i,[x,z]] of trees.slice(0,6).entries()){
    extra.push(shrub(x-.25,z-1.84,3.7+i%3*.43,2.68+i%2*.55,'#475d33'),
      shrub(x+1.91,z+.55,3.33,1.81+i%3*.28,'#506a35'));
  }
  extra.push(shrub(2.33,-1060.21,3.44,1.68,'#445a28'),shrub(3.24,-1057.14,3.48,2.55,'#3c572c'),
    shrub(6.71,-1060.95,3.03,1.23,'#547238'),shrub(.83,-1053.11,2.38,1.45,'#547238'));
  return {extra,trees,props:[
    {type:'dale-service',x:49.85,z:-1065.66},
    {type:'drainage-marker',kind:'marker',x:1.69,z:-1065.46},
  ]};
}

function westGarden(){
  // Long cedar privacy return between the Shawnee and Fair corner homes.
  const a=[-282.12,-1051.52],b=[-282.48,-1027.46];
  return {extra:[rail([-264.59,-1051.23],a),rail(a,b),rail(b,[-270.92,-1027.77]),
    shrub(-245.47,-1045.96,3.32,1.19,'#687a3b'),shrub(-245.72,-1047.93,2.27,.97,'#415427'),
    shrub(-242.89,-1049.5,2.23,1.58,'#46652f')],
    trees:[[-239.85,-1048.79,4.93,2.32,2.57,2.31,32,1.02,'#465e29']]};
}

function deck(b,g){
  const f=frame(b.poly[7],b.poly[6]);
  // The white-trimmed glazed porch is tucked in behind the chimney.
  const features=b.fit.features.map(v=>{
    if(v.kind==='door'&&v.face==='front')return {...v,u:.183,glazedPanel:{sill:.986,tint:.25}};
    if(v.kind==='lantern'&&v.face==='front')return {...v,u:.233};
    if(v.kind==='porch')return {...v,railing:[.02,.975],depth:2.84,deckColour:'#b38a5e'};
    return v;
  });
  g.box(f,.05,.912,2.12,.074,.142,.144,white,'WOOD');
  g.box(f,.05,.028,.106,2.453,.147,.147,white,'WOOD');
  for(let j=0;j<4;j++)g.quad(f,.19+j*.379,1.13,.024,1.05,.122,white,'WOOD');
  const end=frame(b.poly[0],b.poly[1]);
  g.quad(end,9.18,1.15,.074,1.62,.117,'#696864','METAL');
  g.box(end,9.06,1.925,.308,.21,.16,.144,'#666563','METAL');
  return {features,extra:[{kind:'service-meter',face:'front',u:.935},
    {...frontage.picture(.066,1.46,1.08,1.164),frame:'#ebe7db',panes:[2,1]}]};
}

const sites=new Map([
  [33,[57.3,-1056.9,4,[3578,3580],duplex]],
  [34,[-264.6,-1043.2,4,[3438,3586,3587],westGarden]],
  [36,[-299,-1052.3,8,[3586,3587],deck]],
  [39,[-23.8,-1045.9,8,[3582,3583,3585],blue]],
  [41,[-69.7,-1041.6,8,[3583,3584,3585],maple]],
  [42,[30.4,-1035.2,4,[3579,3581,3582],wooded]],
]);
export function fitMohawkGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const props=[],trees=[],profiles=[],pads=[],seen=new Set();
  const buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!=='house'||!b.fit?.mohawkViews||b.fit.mohawkGardenViews||
      !b.fit.features?.length||!b.door||!b.roofParts?.length)return b;
    const [x,z,n,views,draw]=site;
    if(b.poly?.length!==n||b.poly[0][0]!==x||b.poly[0][1]!==z)return b;
    const a=b.id===34||b.id===36?70:135;
    const road=course.roads?.find(r=>r.id===18569997&&r.a===a&&r.width===7);
    const [rx,rz,last]=a===70?[-336.3,-1064.3,55]:[-126.5,-1068.2,149];
    if(road?.pts?.[0]?.[0]!==rx||road.pts[0][1]!==rz||road.b!==last)return b;
    const g=group({near:true}),add=draw(b,g),tag=p=>({...p,views,source});
    const groups=[...(b.fit.streetDetails??[])];
    if(g.faces.length)groups.push(g.data());
    props.push(...(add.props??[]).map(tag));
    pads.push(...(add.pads??[]).map(tag));
    trees.push(...(add.trees??[]));
    profiles.push(...(add.profiles??[]));
    seen.add(b.id);
    return {...b,fit:{...b.fit,mohawkGardenViews:views,streetDetails:groups,
      features:[...(add.features??b.fit.features),...(add.extra??[])],
      planting:add.planting??b.fit.planting}};
  });
  if(!seen.size)return;
  course.buildings=buildings;
  if(seen.has(34)&&seen.has(36)){
    let prev=course.surveyedStreetProps?.find(p=>p.type==='pole'&&p.x===-194.5&&p.z===-1075.6);
    for(const [x,z] of [[-241.31,-1072.79],[-273.68,-1072.02],[-325.26,-1072.91]]){
      prev={type:'pole',source,views:[3438,3586,3587],x,z,heading:-1.57,prev};
      props.push(prev);
    }
  }
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(trees.length)course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
  if(trees.length||profiles.length)course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees,...profiles];
  if(pads.length)course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
}
