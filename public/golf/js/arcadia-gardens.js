// Dale bend and Arcadia Road. Numbers are local Chillicothe Street References.
// The photos give the visible elevations and relationships. Projected depths,
// planting sizes and vehicle positions are estimates on the surveyed lots.
import {frame,group} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const cream='#e9e6d8',umber='#574337',metal='#55544e',brick='#78503c';
const edge=(b,i)=>frame(b.poly[i],b.poly[(i+1)%b.poly.length]);
const shrub=(x,z,width,height,colour='#4d652e',shape)=>({kind:'yard-shrub',c:[x,z],width,height,colour,shape});
const fence=(path,colour=cream,height=1.6,finish='panel')=>({kind:'board-fence',path,colour,height,finish});
const up=[0,1,0];

function sidePeak(b,g){
  // 3229. A narrow arched light sits in a cream board-and-batten
  // projection at the rear corner. Carry both roof planes into the hip.
  const f=edge(b,0),p=f.p,wall='#d4c4a8',trim='#ae9577';
  g.box(f,.16,-.29,5.63,3.21,.52,.54,wall,'PLAIN');
  g.face([p(.16,2.92,.52),p(5.79,2.92,.52),p(2.98,4.99,.52)],wall,'PLAIN',f.n);
  for(const u of [-.15,6.1]){
    g.face([p(u,2.87,.84),p(2.98,5.16,.84),p(2.98,5.16,-3.49),p(u,2.87,-3.49)],'#79624b','SHINGLE',up);
    g.face([p(u,2.87,.84),p(2.98,5.16,.84),p(2.98,4.98,.84),p(u,2.69,.84)],trim,'WOOD',f.n);
  }
  for(let i=0;i<13;i++){
    const u=.22+i*.447;
    const top=4.93-Math.abs(u-2.98)*.736;
    g.quad(f,u,-.18,.035,top+.18,.537,'#998467');
  }
  g.box(f,2.08,.44,1.46,2.22,.588,.08,cream,'WOOD');
  g.quad(f,2.18,.55,1.26,2.1,.601,[0,0,.14],'GLASS');
  const crown=Array.from({length:13},(_,i)=>p(2.81+.73*Math.cos(i*Math.PI/12),2.66+.73*Math.sin(i*Math.PI/12),.587));
  g.face(crown,cream,'WOOD',f.n);
  g.face(crown.map((_,i)=>p(2.81+.62*Math.cos(i*Math.PI/12),2.66+.62*Math.sin(i*Math.PI/12),.602)),'#373b33','PLAIN',f.n);
  g.quad(f,2.78,.53,.06,2.765,.613,umber);
  for(const y of [1.58,2.58])g.quad(f,2.15,y,1.33,.066,.615,umber);
  g.box(f,7.41,.57,1.53,1.74,.129,.141,trim,'WOOD');
  g.quad(f,7.49,.64,1.37,1.59,.144,[0,0,.152],'GLASS');
  g.quad(f,8.137,.64,.076,1.59,.152,umber);
  g.quad(f,7.49,1.51,1.37,.067,.152,umber);
  g.box(f,.35,2.93,.64,2.92,-1.8,.78,'#865645','BRICK',{back:true});
  g.box(f,.29,5.84,.76,.18,-1.73,.92,metal,'METAL',{back:true});
  return {blankFaces:['left'],style:{wall:'siding',wallColour:wall,roofColour:'#7a6956'},extra:[
    fence([[60.86,-464.39],[50.2,-452.49]],'#86847b',1.1,'woven-wire'),
    shrub(60.71,-465.78,.81,.41),shrub(58.35,-468.02,1.14,.46),shrub(56.72,-469.47,.79,.38)]};
}

function arcade(b,g){
  // 3241 shows three openings through a brick porch, not three glazed
  // arches. Recess the rear wall in shade and keep the entrance accessible.
  const f=edge(b,6);
  const features=b.fit.features.filter(v=>v.kind!=='window'||v.style!=='arched').map(v=>{
    if(v.kind==='porch')return {kind:'porch',u0:.336,u1:.736,depth:1.24,roof:'none',columns:0};
    if(v.kind==='window'&&v.u===.905)return {...v,u:.932,w:1.2};
    return v;
  });
  features.push({kind:'window',face:'front',u:.815,w:1.13,y:.85,h:1.16,style:'double-hung',panes:[1,2]});
  const portals=[[8.49,10.41],[11.57,13.36],[14.69,16.85]];
  let last=8.085;
  for(const [a,c] of portals){
    g.box(f,last,.005,a-last,2.36,1.24,.463,brick,'BRICK',{top:false,back:true});
    const arc=i=>[a+(c-a)*.5*(1-Math.cos(i*Math.PI/12)),1.32+.906*Math.sin(i*Math.PI/12)];
    for(let i=0;i<12;i++){
      const [l,h]=arc(i),[r,y]=arc(i+1),p=f.p;
      g.face([p(l,h,1.24),p(r,y,1.24),p(r,2.36,1.24),p(l,2.36,1.24)],brick,'BRICK',f.n);
      g.face([p(l,h,.777),p(r,y,.777),p(r,y,1.24),p(l,h,1.24)],'#492f24','BRICK',[0,-1,0]);
    }
    last=c;
  }
  g.box(f,last,.005,17.87-last,2.36,1.24,.463,brick,'BRICK',{top:false,back:true});
  g.quad(f,8.39,.007,9.42,2.36,.009,'#40291e','BRICK');
  g.box(f,8.02,2.32,9.97,.16,1.41,1.43,'#b7ac92','WOOD',{bottom:true});
  g.face([f.p(7.94,2.49,1.43),f.p(18.08,2.49,1.43),f.p(17.33,2.98,-1.55),f.p(8.09,2.98,-1.55)],'#63594c','SHINGLE',up);
  g.quad(f,15.01,.81,1.44,1.16,.04,cream);
  g.quad(f,15.09,.88,1.28,1.02,.055,[0,0,.12],'GLASS');
  g.quad(f,15.698,.87,.063,1.04,.065,cream);
  for(const u of [8.17,10.86]){
    g.box(f,u,1.18,.19,.39,1.42,.22,metal,'METAL');
    g.quad(f,u+.034,1.24,.121,.26,1.431,'#e7c787');
  }
  return {features,planting:[],style:{wallColour:'#79523f',roofColour:'#62594f'},extra:[
    ...[-133.72,-136.76,-140.14].map(x=>shrub(x,-451.68,.68,.64,'#697c39','clipped')),
    shrub(-144.3,-449.43,1.43,1.48,'#697839')]};
}

function cellar(b,g){
  // 3246. Lower-level side light at concrete grade off the gravel strip.
  const f=edge(b,1);
  g.box(f,7.245,-.93,1.38,1.56,.19,.215,'#d5d5ca','WOOD');
  g.quad(f,7.36,-.7,1.15,1.21,.209,'#554f42');
  g.quad(f,7.416,-.46,1.04,.913,.228,[0,0,.11],'GLASS');
  g.quad(f,7.91,-.46,.046,.91,.238,'#bab6aa');
  for(let i=0;i<3;i++){
    g.box(f,7.08,-.98-i*.13,1.65,.338+.034*i,.42+.309*i,.33,'#b0aa9c','CONCRETE');
  }
  for(const u of [6.95,8.72])g.box(f,u,-1.13,.156,.994,1.24,1.25,'#9c9483','CONCRETE');
  for(const u of [.53,1.19,4.59,5.01]){
    g.box(f,u,-1.08,.041,1.6,.132,.135,'#999788','METAL');
  }
  return {trees:[[-201.28,-452.66,11.41,2.3,2.52,3.14,14,2.67,'#3e562a']]};
}

function cornerGarage(){
  // 3242. The goal faces east, with its base on the verge on the west
  // side of the drive. Leave the two garage approaches unobstructed.
  return {props:[{type:'park-drive-goal',x:-131.58,z:-474.3,heading:Math.PI/2}],
    extra:[shrub(-132.3,-481.44,2.47,2.29,'#425432','clipped'),
      shrub(-130.94,-481.32,.92,.91),shrub(-116.27,-480.12,1.29,.42,'#563333')],
    trees:[[-135.64,-477.82,14.47,5.56,5.42,6.02,34,3.56,'#495f2e']]};
}
function redMaple(){
  // 3236. The old shade tree stands in a dark ring with an ornamental
  // sapling and clipped conifer on the garage side.
  return {extra:[shrub(-40.96,-482.24,2.14,2.87,'#46582c','cone'),
    shrub(-38.67,-477.96,1.04,.52),shrub(-39.14,-478.48,.71,.59,'#753a3d'),
    shrub(-26.16,-474.62,2.16,.27,'#482e23')],
    trees:[[-41.74,-475.98,4.13,1.63,1.41,1.57,147,1.71,'#597132']],
    profiles:[[-25.5,-474.5,15.9,5.63,6.4,5.76,87,2.64,'#466429']]};
}
function whiteReturn(b,g){
  const f=edge(b,7);
  // 3234/38. Cream beadboard, painted fascia and a curb-height
  // limestone border in front of the entry window.
  g.box(f,.52,-.37,7.75,.453,.33,.36,'#ab9b82','STONE');
  g.box(f,.39,2.32,8.05,.15,.38,.42,cream,'WOOD',{bottom:true});
  return {style:{wallColour:'#956d54',roofColour:'#63513d'},extra:[
    fence([[-48.45,-449.5],[-42.52,-449.5]]),fence([[-42.52,-449.5],[-42.43,-431.33]]),
    shrub(-49.24,-451.49,1.54,1.08),shrub(-51.28,-451.43,2.8,.97,'#385137'),
    shrub(-71.93,-450.13,2.42,1.61,'#486334'),shrub(-73.14,-450.63,1.77,1.23,'#33482a')],
    profiles:[[-44.5,-448.5,18.5,6.52,7.41,6.54,88,2.29,'#415625']]};
}
function shade(){
  // Broad low canopy across the elevation, visible through from the
  // truck pull-off. Reuse both trunks instead of doubling the trees.
  return {profiles:[[-88.5,-456.5,13.23,6.74,7.23,6.55,34,1.96,'#465f26'],
    [-114.5,-440.5,18.9,6.56,7.75,6.22,85,3.24,'#435428']],
    extra:[shrub(-93.47,-451.68,2.2,1.53),shrub(-96.42,-451.79,2.1,1.05,'#49312c'),
      shrub(-98.73,-451.79,2.21,.96),shrub(-91.17,-439.71,2.31,1.37),
      fence([[-110.13,-440.25],[-118.41,-440.29]],'#cec19b',1.73)]};
}
function returnLane(b,g){
  const f=edge(b,1);
  for(const u of [.88,6.62])g.box(f,u,-.66,.126,3.21,.164,.172,'#b2a28e','METAL');
  return {style:{roofColour:'#6a5648',wallColour:'#84523c'},cars:[
    [94921,-164.55,-452.61,-.025,'car',0xeeeada,'midsize'],
    [94922,-157.42,-448.71,3.14,'suv',0x756e68,'crossover']]};
}
function rearPorch(b,g){
  const f=edge(b,5);
  for(const u of [5.64,7.25,8.86,10.47,12.08]){
    g.box(f,u,-.935,.124,3.25,1.53,.129,'#88644a','WOOD',{back:true});
  }
  g.box(f,5.51,.79,6.86,.106,1.61,.241,'#a07854','WOOD');
  for(let u=5.78;u<12.07;u+=.22)g.quad(f,u,-.11,.045,.95,1.505,'#6f5037');
  return {trees:[[-161.11,-476.21,13.42,5.69,5.11,5.47,21,2.41,'#526933'],
    [-169.66,-478.77,11.37,4.7,5.21,4.11,51,2.24,'#485b2c']]};
}
function daleWalk(b,g){
  const f=edge(b,3);
  g.box(f,11.88,-.411,4.71,.48,.56,.59,'#937453','BRICK');
  g.box(f,11.85,.06,4.79,.079,.6,.66,'#cfc4ad','STONE');
  const low=edge(b,4);
  g.box(low,.03,2.21,low.L+.28,.128,.41,.46,cream,'WOOD');
  return {style:{roofColour:'#4b4744'},profiles:[[91.5,-449.5,5.42,2.55,3.05,2.59,72,1.56,'#526b32']]};
}
function burgundy(b,g){
  const f=edge(b,9);
  // 3224. A broad, low, double-stemmed ornamental tree and the
  // foundation hedge wrap the return at the garage.
  g.box(f,.27,-.44,2.43,.54,.39,.43,brick,'BRICK');
  g.box(f,.25,.1,2.47,.11,.43,.47,cream,'STONE');
  return {};
}

const sites=new Map([
  [216,[-110.4,-498.4,3242,cornerGarage]],
  [217,[-21.2,-498.5,3236,redMaple]],
  [228,[-63.1,-450.4,3238,whiteReturn]],
  [229,[-91.9,-450,3237,shade]],
  [231,[-159.4,-435.3,3244,returnLane]],
  [215,[-156.2,-483.2,3243,rearPorch]],
  [234,[86.7,-428.4,3226,daleWalk]],
  [238,[120.9,-427.2,3224,burgundy]],
  [227,[60.9,-464.6,3229,sidePeak]],
  [230,[-147.1,-437.6,3241,arcade]],
  [233,[-202,-428.9,3246,cellar]],
]);

export function fitArcadiaGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const trees=[],cars=[],props=[],profiles=[];
  const parked=[...course.residentialParking??[],...course.siteParking??[],...course.thirdStreetParking??[]];
  const buildings=course.buildings.map(b=>{
    const row=sites.get(b.id);
    if(!row||b.kind!=='house'||b.fit?.arcadiaView||!b.fit?.streetReference||!b.fit.features?.length||
       !b.roofParts?.length||!b.door||b.poly?.[0]?.[0]!==row[0]||b.poly[0][1]!==row[1])return b;
    const [,,ref,draw]=row;
    const g=group({near:true});
    const {trees:plant=[],profiles:crowns=[],cars:bays=[],props:items=[],style,features=b.fit.features,extra=[],blankFaces,planting}=draw(b,g);
    for(const bay of bays){
      const [id,x,z]=bay;
      if(!parked.some(([other,a,c])=>other===id||Math.hypot(x-a,z-c)<5))cars.push(bay);
    }
    trees.push(...plant);
    profiles.push(...crowns);
    props.push(...items.map(o=>({...o,source:'arcadia-gardens',views:[ref]})));
    const fit={...b.fit,arcadiaView:ref,features:[...features,...extra]};
    if(planting)fit.planting=planting;
    if(blankFaces)fit.blankFaces=[...new Set([...(fit.blankFaces??[]),...blankFaces])];
    if(g.faces.length)fit.streetDetails=[...(fit.streetDetails??[]),g.data()];
    return {...b,fit,style:style?{...b.style,...style}:b.style};
  });
  if(!buildings.some((b,i)=>b!==course.buildings[i]))return;
  course.buildings=buildings;
  if(cars.length)course.residentialParking=[...(course.residentialParking??[]),...cars];
  if(trees.length||profiles.length){
    course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees,...profiles];
  }
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
}
