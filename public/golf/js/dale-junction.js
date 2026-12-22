// Dale Drive, Thompson Drive and the junction with Arcadia. Camera numbers
// refer to Chillicothe Street References. Dimensions of small details are
// estimated from masonry courses and door heights. Keep the surveyed walls,
// door anchors and the original far meshes for the rest of each house.
import { frame, group } from './north-washington-fronts.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frontage } from './neighborhood-photo-fits.js';
import { roadVerges } from './thompson-bend.js';

const {white}=frontage;
const iron='#413b37', wood='#875238';
const plant=(x,z,width,height,colour='#4c6337')=>({kind:'yard-shrub',c:[x,z],width,height,colour});
const edge=(b,i)=>frame(b.poly[i],b.poly[(i+1)%b.poly.length]);
function rail(g,f,a,v,x,y,w,d,col,mat='PLAIN'){
  const l=Math.hypot(x-a,y-v),u=(v-y)*w/l,h=(x-a)*w/l;
  g.face([f.p(a,v,d),f.p(x,y,d),f.p(x+u,y+h,d),f.p(a+u,v+h,d)],col,mat,f.n);
}

// 3232 looks along Dale at the garage end. Its west return and wide
// overhead door face the drive in 544/545. The gray chevron on the
// east wall is a decorative inset, independent of the working garage.
function corner(b,g){
  const wall=edge(b,5), fin=3.98, brick='#ad8161', trim='#776e5c';
  const peak=4.26, cap=2.64;
  g.box(wall,.25,-.04,3.64,2.67,.087,.122,'#655f51');
  g.quad(wall,.32,.034,3.5,2.55,.1,'#a09d8c','WOOD');
  for(let i=-7;i<=11;i++){
    const h=.13+i*.215,lo=Math.max(0,.05-h),hi=Math.min(1.72,2.55-h);
    if(hi<=lo)continue;
    for(const d of [-1,1])rail(g,wall,2.07+lo*d,h+lo,2.07+hi*d,h+hi,.018,.114,'#746f60');
  }
  g.box(wall,2.049,.03,.042,2.57,.121,.026,trim);
  g.box(wall,.11,2.55,3.84,.13,.204,.234,trim,'METAL',{bottom:true});
  // The projecting masonry blade rises through the eaves into the ridge.
  g.box(wall,fin-.13,-.43,.33,peak+.44,.36,.58,brick,'BRICK');
  g.box(wall,fin-.17,peak,.41,.07,.41,.63,'#b9b5a9','STONE');
  g.face([wall.p(fin,cap,.09),wall.p(wall.L,cap,.09),wall.p(fin,peak,.09)],brick,'BRICK',wall.n);
  rail(g,wall,fin,peak,wall.L+.13,cap,.126,.225,trim,'METAL');
  // Lattice screen with redwood posts and shallow steps north of the wing.
  const screen=frame([13.4,-503.31],[13.4,-506.29]);
  g.box(screen,0,-.62,2.98,.75,.72,2.38,wood,'WOOD',{back:true});
  for(let j=0;j<2;j++)g.box(screen,.22,-.47,2.51,.28+j*.15,1.36-j*.32,.36,'#a16d48','WOOD');
  for(const a of [.04,1.49,2.85])g.box(screen,a,.1,.115,1.97,.12,.14,'#844736','WOOD',{back:true});
  for(let j=0;j<12;j++)g.box(screen,.12,.21+j*.146,2.76,.112,.08,.053,'#994c3d','WOOD',{back:true});
  // The low south half meets the raised shed at the masonry divider.
  const parts=b.fit.parts.flatMap((p,i)=>i!==1?[p]:[
    {...p,type:'flat',w:3.99,c:[6.51,-497.225],ridge:p.eave},
    {...p,type:'shed',w:3.95,c:[6.51,-501.195],ridge:4.74,eaves:[4.74,3.205]},
  ]);
  return {parts,extra:[plant(17.19,-494.69,2.44,1.66,'#465b2b'),plant(17.03,-503.8,1.32,.81),
    plant(14.8,-506.98,1.76,.63),plant(16.18,-506.28,1.11,.51,'#869944')]};
}

// Metal bench beside the white porch rail and the rings around two small
// trees on the downhill side of Dale, seen in 3220, 3222 and 3223.
function bench(g,f,u,w,seat,depth,colour){
  for(let j=0;j<3;j++)g.box(f,u,seat,w,.061,depth-j*.14,.124,colour,'WOOD');
  for(let j=0;j<3;j++)g.box(f,u,seat+.175+j*.105,w,.084,depth-.39,.04,colour,'WOOD',{back:true,sides:false});
  for(const a of [u+.13,u+w-.18]){
    g.box(f,a,seat-.56,.052,.59,depth-.031,.064,iron,'METAL');
    g.box(f,a,seat-.53,.052,1.09,depth-.384,.07,iron,'METAL');
    g.box(f,a,seat+.214,.055,.046,depth,.41,iron,'METAL');
  }
}
function redDoor(b,g){
  const f=edge(b,0);
  bench(g,f,9.48,1.83,.31,1.04,'#a8552c');
  for(const u of [8.33,12.08,18.22,22.73])g.box(f,u,-.16,.107,.4,.61,.125,'#e4dfc7','PLAIN');
  const rings=[[170.65,-417.2],[164.5,-419.5]].map(at=>{
    const curb=group({at,near:true});
    const pt=(i,r,h)=>[at[0]+r*Math.cos(i*Math.PI/7),h,at[1]+r*Math.sin(i*Math.PI/7)];
    for(let i=0;i<14;i++)
      curb.face([pt(i,.78,-.052),pt(i+1,.78,-.052),pt(i+1,.51,.139),pt(i,.51,.139)],
        i%2?'#e0d5c0':'#d3c3af','STONE',[0,1,0]);
    return curb.data();
  });
  return {groups:rings};
}

function woodEnd(b,g){
  // Deep vertical brown battens under the west peak (3225). The glazing
  // and the shadow cast by the short canopy remain visible between them.
  const f=edge(b,1);
  for(let j=0;j<32;j++){
    const x=.14+j*.403;
    if(x>f.L-.08)break;
    const y=2.46+2.09*(1-Math.abs(x/f.L-.5)*2);
    const start=x<2.4||x>9.76?.11:2.54;
    if(y>start)g.quad(f,x,start,.027,y-start,.065,'#734832','WOOD');
  }
  g.box(f,2.64,2.28,6.73,.118,1.04,.95,'#70472b','WOOD',{bottom:true});
  return {};
}
function glassWall(b,g){
  // Cross gable in 3230. Raked upper lights meet the white horizontal
  // mullion, flanked by the two covered patios.
  const f=edge(b,2);
  const middle=13.69;
  for(const sign of [-1,1]){
    const a=middle+sign*1.15, end=middle+sign*3.88;
    g.face([f.p(a,3.14,.109),f.p(end,3.14,.109),f.p(a,5.76,.109)],[0,0,.19],'GLASS',f.n);
    rail(g,f,a,5.8,end,3.12,.111,.136,white);
    g.quad(f,Math.min(a,end),3.045,2.77,.104,.135,white);
    g.quad(f,a-.041,3.1,.082,2.76,.138,white);
  }
  g.quad(f,9.35,2.97,8.76,.14,.143,white);
  g.quad(f,.55,.025,4.83,.2,.085,'#907f6e','STONE');
  return {};
}

// 3240 faces the hip-roofed house with the white overhead door.
// Set the pennant on the outside column, clear of the entry.
function arcadia(b,g){
  const f=edge(b,0);
  const post=7.92;
  g.box(f,post,-.23,.16,2.52,1.64,.165,white,'WOOD',{back:true});
  rail(g,f,post+.07,1.73,post+.86,2.31,.034,1.69,'#d8d0bc');
  for(let j=0;j<11;j++){
    const y=2.31-j*.026;
    g.face([f.p(post+.86,y,1.696),f.p(post+.86,y-.026,1.696),f.p(post+.66,y-.702,1.76),
      f.p(post+.66,y-.676,1.76)],j%2?white:'#a54c42','PLAIN',f.n);
  }
  g.quad(f,post+.79,1.986,.106,.264,1.777,'#34496a');
  bench(g,f,5.1,1.22,.43,1.13,'#e0d9c0');
  const parts=[{...b.roofParts[0],type:'hip',heading:'compass',ridge:5.29,d:11.9,c:[-100.85,-444.09]}];
  return {parts,features:b.fit.features.map(k=>k.kind==='porch'?{...k,roof:'main',braces:false,postWidth:.18}:k)};
}

// 3235 looks west across the Doniphan corner. Fluted corner boards
// frame the two doors, with a small grey plinth between them.
function cornerGarage(b,g){
  const f=edge(b,4);
  for(const u of [.14,3.91,7.83]){
    g.box(f,u,-.09,.25,2.52,.116,.142,'#d4d0c4','WOOD');
    for(let j=0;j<4;j++)g.quad(f,u+.029+j*.055,.06,.026,2.36,.123,white);
  }
  g.box(f,3.8,-.31,.45,.69,.48,.42,'#a19788','CONCRETE');
  g.box(f,3.75,.37,.56,.08,.51,.5,'#c0bbb0','STONE');
  g.box(f,.09,2.38,8.22,.134,.16,.163,'#d6d3c4','WOOD');
  return {};
}

function threeBays(b,g){
  const f=edge(b,6);
  // The middle bay has a narrow row of top lights. The other doors are solid.
  for(let i=0;i<4;i++){
    g.quad(f,5.51+i*.558,1.69,.48,.235,.109,'#77665c','METAL');
    g.quad(f,5.55+i*.558,1.73,.403,.157,.12,[0,0,.24],'GLASS');
  }
  for(const u of [1.33,4.81,8.24,11.94]){
    g.box(f,u-.064,1.52,.128,.36,.184,.19,iron,'METAL');
    g.quad(f,u-.041,1.58,.082,.22,.188,'#d7bb91');
    if(u===1.33)continue;
    g.box(f,u-.195,-.29,.39,.48,.57,.39,'#a25739','CLAY',{back:true});
    g.box(f,u-.22,.18,.44,.091,.594,.44,'#cf8053','CLAY',{back:true});
    g.box(f,u-.14,.26,.29,.165,.52,.29,'#525c2d','PLAIN',{back:true});
  }
  return {};
}

function swing(b,g){
  const f=edge(b,3);
  bench(g,f,4.7,1.76,.435,1.32,'#783f2a');
  for(const x of [4.8,6.34]){
    g.box(f,x,.494,.023,1.94,1.21,.023,iron,'METAL',{back:true});
    g.box(f,x,.64,.023,1.79,.917,.023,iron,'METAL',{back:true});
  }
  const end=edge(b,5);
  for(const a of [.75,4.87])for(let j=0;j<4;j++)
    g.quad(end,a+.594*j,1.68,.495,.19,.102,[0,0,.17],'GLASS');
  return {};
}
function terrace(b,g){
  const f=edge(b,3);
  bench(g,f,6.69,1.84,.425,1.24,'#655446');
  const end=edge(b,2);
  for(let j=0;j<2;j++)for(let k=0;k<10;k++){
    const col=['#9c755b','#b58d70','#876759','#af8568'][(k+j*3)%4];
    g.quad(end,k*.71+j*.29,-.38+j*.19,.702,.185,1.8,col,'STONE');
  }
  g.box(end,0,-.01,7.49,.079,1.85,.38,'#bc9e80','STONE');
  return {};
}

const sites=new Map([
  [212,[[.3,-507.1],[3232,544,545],corner]],
  [213,[[102.4,-482.6],[3230,3228],glassWall]],
  [221,[[138.4,-478.9],[3225,918],woodEnd]],
  [241,[[183.3,-408.8],[3220,3222,3223],redDoor]],
  [218,[[-66.8,-492.7],[3235,805,808],cornerGarage]],
  [229,[[-91.9,-450],[3240,3237,806],arcadia]],
  [207,[[153.1,-501.3],[3357,3358],threeBays]],
  [199,[[67.2,-550.5],[3350,3348],swing]],
  [186,[[155.3,-585.8],[3355,3354],terrace]],
]);

export function fitDaleJunction(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings)return;
  const ids=new Set();
  const buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!=='house'||!b.fit?.streetReference||b.fit.junctionViews||!b.door||b.industrialSite)return b;
    const [[x,z],views,build]=site;
    if(b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z||!b.roofParts?.length||!b.fit.features?.length)return b;
    if(b.id===212&&!b.fit.parts?.[1])return b;
    const g=group({near:true});
    const {extra=[],features=b.fit.features,planting=[],groups=[],...fit}=build(b,g);
    ids.add(b.id);
    return {...b,fit:{...b.fit,...fit,junctionViews:views,streetDetails:[g.data(),...groups],
      features:[...features,...extra],planting:[...(b.fit.planting??[]),...planting]}};
  });
  if(!ids.size)return;
  course.buildings=buildings;
  streets(course,ids);
}

function streets(course,ids){
  const props=[],trees=[],grass=[],cars=[];
  // Driveway locations from the street cameras, with space for pedestrian entry.
  if(ids.has(229))cars.push([94701,-105.88,-456.62,-3.113,'pickup',0xeeeeda,'crewcab']);
  if(ids.has(212))cars.push([94702,11.96,-490.55,-.108,'pickup',0x233247,'extcab']);
  course.residentialParking=[...(course.residentialParking??[]),...cars];
  const add=(item,views)=>{const prop={...item,views,source:'dale-junction'}; props.push(prop); return prop;};
  if(ids.has(218)){
    add({type:'pole',x:-59.41,z:-476.37,heading:0,nameJunction:83},[3235]);
    add({type:'mailbox',x:-65.84,z:-471.77,heading:Math.PI},[3235]);
  }
  if(ids.has(229))add({type:'park-drive-goal',x:-110.45,z:-453.13,heading:1.61},[3240]);
  if(ids.has(207))trees.push([180,-522,10.4,3.43],[186.9,-523,11.65,3.61],[193.6,-525,9.2,3.15]);
  // 3220, 3221 and 3864 fix the row of young blue spruces along the back of the brick offices. The two
  // smallest, at the west end, are in dec21b-trees.js, so this list keeps its length and later trees their ids.
  if(ids.has(241))trees.push([186.6,-383.4,4.7,1.7],[191.3,-378.6,4.9,1.8],[198.7,-378.8,5.8,2]);
  if(ids.has(221)&&ids.has(213)){
    // 3225 shows uninterrupted grass from the cedar fence down to
    // the curb. Bridge the gap between the mown area and the verge.
    grass.push({sections:[
      [[102.73,-475.61],[102.73,-465.02]],[[115.42,-474.29],[115.42,-458.88]],
      [[116.76,-470.96],[116.76,-458.25]],[[129.12,-467.57],[129.12,-452.28]],
      [[136.58,-462.46],[136.58,-448.66]],
    ]});
    let prev=course.surveyedStreetProps?.find(p=>p.type==='pole'&&p.x===147.87&&p.z===-445.71);
    for(const [x,z,heading] of [[121.7,-456.24,-1.12],[89.44,-473.54,-.97],[60.38,-495.43,-.94]])
      prev=add({type:'pole',x,z,heading,prev},[3225,3228,3230]);
  }
  course.roads=(course.roads??[]).map(r=>{
    if(r.width!==7||r.sidewalkPaths)return r;
    let points;
    if(ids.has(241)&&ids.has(221)&&r.id===18570023&&r.a===154)points=r.pts.slice(1,-1);
    if(ids.has(212)&&r.id===18570678&&r.a===82)points=[[22.6,-472.96],[26.7,-477.9],[32.87,-492.6]];
    if(ids.has(229)&&r.id===18569212&&r.a===82)points=[[11.2,-467.39],[-10.5,-467.7],[-46.4,-467.02]];
    if(!points?.length)return r;
    grass.push(...roadVerges(points,8.1));
    return {...r,sidewalk:'none'};
  });
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  course.frontageGrass=[...(course.frontageGrass??[]),...grass];
  course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t,1])];
  course.treeSpecies=[...(course.treeSpecies??[]),...trees.map(([x,z,h])=>[x,z,h>8?'pine':'spruce'])];
}
