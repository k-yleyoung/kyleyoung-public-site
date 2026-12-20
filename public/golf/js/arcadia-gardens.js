// Dale bend, Arcadia, Fairview and Doniphan. Numbers are local Chillicothe Street References.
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
  return {trees:[[-201.28,-452.66,11.41,2.3,3.14,2.52,104,2.67,'#3e562a']]};
}

function cornerGarage(){
  // 3242. The goal faces east, with its base on the verge on the west
  // side of the drive. Leave the two garage approaches unobstructed.
  return {props:[{type:'park-drive-goal',x:-131.58,z:-474.3,heading:Math.PI/2}],
    extra:[shrub(-132.3,-481.44,2.47,2.29,'#425432','clipped'),
      shrub(-130.94,-481.32,.92,.91),shrub(-116.27,-480.12,1.29,.42,'#563333')],
    trees:[[-135.64,-477.82,14.47,5.56,6.02,5.42,124,3.56,'#495f2e']]};
}
function redMaple(){
  // 3236. The old shade tree stands in a dark ring with an ornamental
  // sapling and clipped conifer on the garage side.
  return {extra:[shrub(-40.96,-482.24,2.14,2.87,'#46582c','cone'),
    shrub(-38.67,-477.96,1.04,.52),shrub(-39.14,-478.48,.71,.59,'#753a3d'),
    shrub(-26.16,-474.62,2.16,.27,'#482e23')],
    trees:[[-41.74,-475.98,4.13,1.63,1.57,1.41,57,1.71,'#597132']]};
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
    shrub(-71.93,-450.13,2.42,1.61,'#486334'),shrub(-73.14,-450.63,1.77,1.23,'#33482a')]};
}
function shade(){
  // Broad low canopy across the elevation, visible through from the
  // truck pull-off. Reuse both trunks instead of doubling the trees.
  return {extra:[shrub(-93.47,-451.68,2.2,1.53),shrub(-96.42,-451.79,2.1,1.05,'#49312c'),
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
  return {trees:[[-161.11,-476.21,13.42,5.69,5.47,5.11,111,2.41,'#526933'],
    [-169.66,-478.77,11.37,4.7,5.21,4.11,51,2.24,'#485b2c']]};
}
function daleWalk(b,g){
  const f=edge(b,3);
  g.box(f,11.88,-.411,4.71,.48,.56,.59,'#937453','BRICK');
  g.box(f,11.85,.06,4.79,.079,.6,.66,'#cfc4ad','STONE');
  const low=edge(b,4);
  g.box(low,.03,2.21,low.L+.28,.128,.41,.46,cream,'WOOD');
  return {style:{roofColour:'#4b4744'},profiles:[[91.5,-449.5,4.65437,3,3.05,2.59,72,1.56,'#526b32']]};
}
function burgundy(b,g){
  const f=edge(b,9);
  // 3224. A broad, low, double-stemmed ornamental tree and the
  // foundation hedge wrap the return at the garage.
  g.box(f,.27,-.44,2.43,.54,.39,.43,brick,'BRICK');
  g.box(f,.25,.1,2.47,.11,.43,.47,cream,'STONE');
  return {};
}

// 3320/23. The black steps turn at a landing, running across the bank to
// the garage. The three tall window surrounds continue down to the plinth.
function blackStair(b,g){
  const f=edge(b,1),p=f.p,coal='#29272a';
  const features=b.fit.features.filter(v=>v.kind!=='porch').map(v=>{
    if(v.kind==='door')return {...v,glass:false,floorOffset:.53,lites:1};
    if(v.kind==='garage-door')return {...v,panel:'raised'};
    if(v.kind==='window'&&v.face==='front')return {...v,casingWidth:.137,casingColour:coal,frame:'#d7d4c8'};
    if(v.kind==='lantern')return {...v,y:-.88};
    return v;
  });
  for(const u of [2.08,3.69,5.39])for(const d of [-.49,.36])g.quad(f,u+d,-.1,.13,.71,.064,coal);
  g.box(f,8.55,-.14,7.63,.16,.12,.14,cream,'WOOD',{bottom:true});
  g.box(f,6.08,-1.99,2.05,1.92,1.43,1.46,'#dddbd1','BRICK');
  g.box(f,4.83,-2.07,1.4,1.31,2.55,1.2,coal,'WOOD',{back:true});
  for(let i=0;i<4;i++)g.box(f,4.89,-1.89,1.19,1.82-i*.173,.56+i*.29,.305,coal,'WOOD');
  // The short return is perpendicular to the main flight.
  for(let i=0;i<=7;i++)g.box(f,4.85,-.32-i*.113,.063,.944,.34+i*.164,.065,coal,'WOOD',{back:true});
  g.face([p(4.84,.855,.29),p(4.84,.092,1.48),p(4.84,.174,1.48),p(4.84,.937,.29)],coal,'WOOD',f.t.map(x=>-x));
  for(let i=0;i<10;i++)g.box(f,6.23+i*.315,-2.46,.322,1.53-i*.171,2.55,1.2,coal,'WOOD',{back:true});
  // Rail follows the nosings, leaving the stair mouths open.
  for(const [a,y,c,h,d] of [[6.1,-.07,8.08,-.07,1.42],[4.84,-.76,6.23,-.76,2.54],
    [6.23,-.76,9.41,-2.45,2.54]]){
    for(const dy of [.05,.93]){
      g.face([p(a,y+dy,d),p(c,h+dy,d),p(c,h+dy+.075,d),p(a,y+dy+.075,d)],coal,'WOOD',f.n);
      g.face([p(a,y+dy+.075,d),p(c,h+dy+.075,d),p(c,h+dy+.075,d-.09),p(a,y+dy+.075,d-.09)],coal,'WOOD',up);
    }
    const count=Math.round((c-a)/.154);
    for(let i=1;i<count;i++)g.quad(f,a+i*(c-a)/count,y+(h-y)*i/count-.16,.034,1.1,d-.04,coal);
    for(const [x,v] of [[a,y],[c,h]])if(x!==6.23||c===6.23)g.box(f,x-.047,v-.18,.094,1.18,d+.01,.102,coal,'WOOD',{back:true});
  }
  return {features,planting:[],extra:[
    {kind:'boat-trailer',c:[-129.58,-551.46],nose:-1},
    ...[-564.6,-563.4,-562.1,-560.99].map(z=>shrub(-127.4,z,.81,.56,'#69813a')),
    ...[-125.6,-123.5,-121.3].map(x=>shrub(x,-548.64,.82,.86,'#516632'))],
    cars:[[94950,-136.1,-551.15,Math.PI/2,'pickup',0x363939,'extcab']]};
}

// 3322 and 0957 show a real opening at the end of the gable. The side
// entrance is behind the arch. The brick wall across the apron has a paired
// window over pale lap siding, with a garden bench below it.
function brickWalk(b,g){
  const f=edge(b,1),p=f.p,ranch='#a26d50';
  const features=b.fit.features.filter(v=>v.kind!=='garage-door'&&v.kind!=='window'&&
    !(v.kind==='downspout'&&v.u===.479)).map(v=>v.kind==='door' ? {...v,style:'panel'} : v);
  features.push({kind:'window',face:'front',u:.863,w:2.02,h:1.26,y:.83,style:'picture',
    panes:[2,2],projectingCasing:true,frame:'#e5dbc4'},
    {kind:'door',face:'left',u:.637,w:.91,h:1.98,colour:'#c9bca0',glazedPanel:{sill:.9,tint:.15}},
    {kind:'service-meter',face:'left',u:.493},{kind:'lantern',face:'left',u:.693});
  // Carry the measured 4.04 m ridge to the 2.54 m eave, then continue
  // the same pitch. Join the existing fascia instead of layering it.
  const top=u=>3.906-(u-4.17)*(1.5/5.16);
  const face=(a,y,c,h)=>{
    for(const d of [.058,-.283]){
      g.face([p(a,y,d),p(c,h,d),p(c,top(c),d),p(a,top(a),d)],ranch,'BRICK',d>0?f.n:f.n.map(v=>-v));
    }
    g.face([p(a,y,.058),p(c,h,.058),p(c,h,-.283),p(a,y,-.283)],'#78523e','BRICK',[0,-1,0]);
  };
  // Extend the right rake over the pass-through and expose the brick returns.
  face(7.07,-.36,9.39,-.36);
  face(11.13,-.36,12.17,-.36);
  for(const a of [9.39,11.13,12.17]){
    g.face([p(a,-.36,-.283),p(a,-.36,.058),p(a,a===12.17?top(a):.29,.058),p(a,a===12.17?top(a):.29,-.283)],
      ranch,'BRICK',a===11.13?f.t.map(v=>-v):f.t);
  }
  const arch=(i,out=0)=>[10.26-(.87+out)*Math.cos(i*Math.PI/16),.29+(1.728+out)*Math.sin(i*Math.PI/16)];
  for(let i=0;i<16;i++){
    face(...arch(i),...arch(i+1));
    g.face([p(...arch(i),.071),p(...arch(i,.087),.071),p(...arch(i+1,.087),.071),p(...arch(i+1),.071)],
      i%2?'#ae7954':'#9b6147','BRICK',f.n);
  }
  for(const u of [9.303,11.13])g.quad(f,u,-.33,.087,.62,.071,'#ae7954','BRICK');
  const slope=(d,h,u)=>p(u,top(u)+h,d);
  g.face([slope(.442,.14,9.27),slope(.442,.14,12.57),slope(-4.59,.14,12.57),slope(-4.59,.14,9.27)],'#8e795e','SHINGLE',up);
  g.face([slope(.442,-.015,9.27),slope(.442,-.015,12.57),slope(.442,.14,12.57),slope(.442,.14,9.27)],cream,'WOOD',f.n);
  g.face([slope(.442,-.015,9.27),slope(.442,-.015,12.57),slope(-4.59,-.015,12.57),slope(-4.59,-.015,9.27)],'#b4a999','WOOD',[0,-1,0]);
  for(const u of [4.17,8.46,11.94])g.box(f,u-.064,top(u)-.31,.128,.32,.495,.48,cream,'WOOD');
  g.quad(f,.01,-.3,.93,2.96,.03,ranch,'BRICK');
  // White gravel beneath the rake and a stone-edged return under the plum.
  const border=(a,c,ya,yc)=>{
    g.face([p(a,ya,.018),p(c,yc,.018),p(c,yc,1.08),p(a,ya,1.08)],'#af9f82','STONE',up);
    g.face([p(a,ya-.17,1.08),p(c,yc-.17,1.08),p(c,yc,1.08),p(a,ya,1.08)],'#9b8d72','STONE',f.n);
  };
  border(.02,4.08,-.088,-.064);
  border(4.08,9.22,-.064,-.151);
  border(11.2,12.32,-.184,-.219);
  // Iron quatrefoil and a wall lantern.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,at=(r,s)=>p(4.32+r*Math.cos(a)-s*Math.sin(a),3.11+r*Math.sin(a)+s*Math.cos(a),.082);
    g.face([at(0,0),at(.232,.059),at(.369,0),at(.232,-.059)],'#423d33','METAL',f.n);
  }
  g.box(f,11.46,1.15,.18,.36,.262,.21,metal,'METAL');
  g.quad(f,11.48,1.20,.14,.22,.273,'#ebcb92');
  const back=edge(b,3);
  g.quad(back,5.77,.12,2.08,.67,.021,'#ded3bb','SIDING');
  g.box(back,6.01,.04,1.48,.074,.85,.52,metal,'METAL');
  for(let i=0;i<7;i++)g.quad(back,6.03+i*.21,.11,.089,.48,.37,metal);
  g.box(back,6.01,.58,1.48,.072,.41,.095,metal,'METAL');
  for(const u of [6.04,7.36])g.box(back,u,-.83,.067,.94,.796,.36,metal,'METAL');
  return {features,planting:[],extra:[{kind:'yard-ac',c:[-169.65,-546.28]},
    shrub(-155.78,-549.47,.58,.36),shrub(-156.22,-553.35,.52,.42,'#778048'),
    shrub(-156.56,-558.74,.47,.92),shrub(-156.17,-559.24,.71,.48,'#506e38')]};
}

function creamSplit(b,g){
  // 3321/26/27 and 0957. The side elevations have vertical siding all
  // the way to the concrete plinth, unlike the mottled brick across the front.
  const f=edge(b,1),wall='#d8d1b8',trim='#4e3b2d';
  const features=b.fit.features.map(v=>v.kind==='door'?{...v,colour:'#3f332c',glazedPanel:{sill:.84,tint:.19}}:v);
  for(const face of ['left','right'])features.push({kind:'cladding',face,u0:0,u1:1,y0:.29,y1:5.25,vertical:true,material:'siding',colour:wall});
  for(const u of [10.7,11.89,14.12,15.29])g.box(f,u,2.67,.102,2.18,.103,.124,trim,'WOOD');
  for(let i=0;i<17;i++)g.quad(f,9.52+i*.44,2.73,.018,.51,.025,'#ae9c81');
  // Pagoda lantern on the outside jamb of the pale garage.
  for(const [w,y,h,c] of [[.395,-.4,.17,'#b6a587'],[.21,-.23,.57,'#c0b095'],[.33,.34,.41,cream],[.52,.75,.09,'#a38f72']]){
    g.box(f,19.19-w/2,y,w,h,.63+w/2,w,c,'STONE',{back:true});
  }
  g.quad(f,19.074,.383,.232,.29,.81,'#473d32');
  for(const [a,c] of [[18.93,.89],[19.45,.89],[19.45,.37],[18.93,.37]]){
    g.face([f.p(a,.84,c),f.p(19.19+c-.63,.84,.63+19.19-a),f.p(19.19,1.023,.63)],'#a38f72','STONE',up);
  }
  return {features,extra:[{kind:'yard-ac',c:[-166.1,-514.94]},
    {kind:'yard-bin',variant:'cart',c:[-151.03,-526.22]},
    fence([[-169.86,-515.33],[-169.92,-509.84]],'#917651',1.57)]};
}

// Doniphan. Plant pots and chairs sit on the porch slab, while the
// shrubs, hoops and hydrant use terrain elevation at their own centres.
function pot(g,f,u,d,flowers,y=0){
  g.box(f,u-.152,y,.304,.307,d,.304,'#675343','PLAIN',{back:true});
  g.box(f,u-.183,y+.28,.366,.064,d+.031,.366,'#ad9479','STONE',{back:true});
  for(const i of [-1,0,1]){
    const x=u+.137*i;
    g.quad(f,x-.074,y+.345,.148,.19-i*.046,d-.016,'#405123');
    g.quad(f,x-.063,y+.489-i*.046,.126,.103,d-.002,flowers);
  }
}
const chair=(x,z,elevation,colour=cream)=>({kind:'deck-chair',c:[x,z],width:.565,height:.91,heading:Math.PI/2,elevation,colour});

function hangingBaskets(b,g){
  // 3343. The porch spans the break between the two brick peaks.
  const f=edge(b,0);
  const features=b.fit.features.map(v=>{
    if(v.style==='round-louvre')return {kind:'gable-vent',shape:'round',face:'front',u:v.u,w:.61,h:.61,y:v.y+.29,colour:'#414039'};
    if(v.kind==='window'&&v.u<.3)return {...v,panes:[2,1],shutters:'#4a5150'};
    if(v.kind==='porch')return {...v,railing:[.38,.99]};
    return v;
  });
  for(const [u,colour] of [[2.41,'#c98f9a'],[3.91,'#c95267']]){
    pot(g,f,u,1.17,colour,1.068);
    g.box(f,u-.018,1.36,.036,1.13,1.03,.036,metal,'METAL');
  }
  // Visible in 3335 just beyond the mailbox.
  return {features,props:[{type:'hydrant',x:-47.68,z:-575.27,heading:-Math.PI/2,detail:'flanged'}],
    extra:[shrub(-37.45,-598.73,2.83,4.97,'#385144','cone')]};
}

function lowHip(b,g){
  // 3333/39. Two hinged lights tilt away from the side wall. The net
  // projects north over the garage approach from its south edge.
  const f=edge(b,1),p=f.p;
  const features=b.fit.features.map(v=>v.face!=='left'?v:v.kind==='window'?{...v,u:.762}:
    v.kind==='door'?{...v,u:.554}:v);
  for(const u of [7.84,8.68]){
    g.face([p(u,1.94,.117),p(u+.808,1.94,.117),p(u+.808,1.52,.493),p(u,1.52,.493)],[0,0,.23],'GLASS',up);
    g.box(f,u,1.46,.808,.073,.511,.088,'#b4aaa0','METAL',{bottom:true});
    for(const e of [u,u+.771]){
      g.face([p(e,1.96,.108),p(e+.037,1.96,.108),p(e+.037,1.51,.5),p(e,1.51,.5)],metal,'METAL',up);
    }
  }
  return {features,props:[{type:'park-drive-goal',x:-63.11,z:-575.42,heading:0}],
    extra:[shrub(-71.96,-575.31,1.5,.48,'#6b7652'),shrub(-73.35,-575.31,1.39,.45,'#7c874d')]};
}

function redMapleBed(b,g){
  // 3337. The low garden wall follows the grade down to the left of
  // the entry steps. Dark red shrubs back the planting on that corner.
  const f=edge(b,0);
  g.box(f,.31,-1,8.23,.685,2.36,.246,'#916447','BRICK',{back:true});
  g.box(f,.26,-.32,8.33,.076,2.41,.323,'#ac9876','STONE');
  g.box(f,.31,-1,.238,.69,2.25,2.27,'#916447','BRICK',{back:true});
  pot(g,f,14.68,.92,'#d3a18b');
  pot(g,f,12.88,.71,'#b76971');
  const features=b.fit.features.map(v=>v.kind==='porch'?{...v,postFractions:[.408,.72],stepRails:true,stepRailColour:cream}:
    v.kind==='cladding'?{...v,y0:-.035,y1:2.42,fullHeight:false,colour:'#cbb99f'}:
    v.kind==='door'?{...v,glazedPanel:{frame:'#302724',tint:.09,stile:.085,sill:.14}}:v);
  return {features,planting:[],props:[{type:'park-drive-goal',x:-40.12,z:-548.17,heading:0}],
    extra:[shrub(-36.5,-569.16,2.76,1.63,'#354a27'),shrub(-36.5,-566.61,2.5,1.36,'#5e3538'),
      shrub(-36.51,-564.48,1.97,1.12,'#563031'),shrub(-36.52,-562.91,1.35,1.03,'#4a602a')]};
}
function roseBorder(b,g){
  // 3334. Three chairs, a narrow glazed door and tall red blooms in a
  // long bed below the paired windows. Preserve the open garage bay.
  const f=edge(b,5);
  const features=b.fit.features.map(v=>{
    if(v.kind==='window'&&v.face==='front'&&v.u>.7)return {...v,style:'picture',panes:[2,1],w:1.23,h:1.14,shutters:'#917153'};
    if(v.kind==='door')return {...v,colour:'#a96f3d',glazedPanel:{stile:.268,sill:.53,tint:.28,frame:'#503c32'}};
    if(v.kind==='garage-door')return {...v,shelving:true};
    return v;
  });
  g.box(f,4.83,.64,2.28,.088,.18,.203,'#a77852','BRICK');
  for(const u of [9.94,13.36])g.box(f,u-.692,.86,1.384,.088,.18,.203,'#a77852','BRICK');
  const planting=[...b.fit.planting.filter(v=>v.kind!=='hedge'),
    {kind:'flower-bed',face:'front',u:.782,w:5.85,depth:1.36,clumps:12,bloom:'#c94849',out:1.14}];
  return {features,planting,extra:[...[-558.21,-558.83,-559.45].map(z=>chair(-67.07,z,240.67,'#d4c8a8')),
    shrub(-65.14,-557.74,.79,.41),shrub(-65.26,-559.46,.85,.44),shrub(-65.38,-561.43,1.04,.45)]};
}

function twinGables(b,g){
  // 3330 and 3331. Brick backing to the recessed porch, a wreath, an
  // evergreen at the garage and a flag flying from the edge of the drive.
  const f=edge(b,4),pole=edge(b,2);
  const features=b.fit.features.map(v=>v.kind==='garage-door'?{...v,shelving:true}:v);
  features.push({kind:'cladding',face:'front',u0:.386,u1:.617,material:'brick',colour:'#865d45',y0:-.36,y1:2.42});
  const ring=(i,r)=>f.p(2.98+r*Math.cos(i*Math.PI/8),1.24+r*Math.sin(i*Math.PI/8),.082);
  for(let i=0;i<16;i++)g.face([ring(i,.152),ring(i,.257),ring(i+1,.257),ring(i+1,.152)],'#414d31','PLAIN',f.n);
  pot(g,f,1.51,.97,'#d6be78');
  g.box(pole,8.64,-.38,.071,5.45,2.73,.07,cream,'METAL',{back:true});
  // Droop and fold the stripes over two panels.
  const point=(t,k,d=0)=>pole.p(8.65-1.46*t,4.97-.25*t-k*.068,2.69+.54*Math.min(t,1-t)+d);
  for(const t of [0,.5]){
    for(let i=0;i<13;i++)g.face([point(t,i),point(t+.5,i),point(t+.5,i+1),point(t,i+1)],i%2?cream:'#a84242','PLAIN',pole.n);
  }
  g.face([point(0,0,.013),point(.4,0,.013),point(.4,7,.013),point(0,7,.013)],'#344564','PLAIN',pole.n);
  for(let row=0;row<9;row++)for(let j=0;j<6-row%2;j++){
    const t=(j+.5+row%2*.5)/15,k=.58+.73*row;
    g.face([point(t-.01,k,.019),point(t,k-.211,.019),point(t+.01,k,.019),point(t,k+.211,.019)],cream,'PLAIN',pole.n);
  }
  return {features,extra:[shrub(-36.92,-541.03,3.59,4.94,'#485c55','cone'),
    shrub(-37.61,-530.46,1.09,1.03,'#617332','clipped'),shrub(-37.3,-529.16,.8,.62),
    shrub(-36.38,-526.32,.99,1.05,'#516337'),shrub(-36.35,-525.07,1.13,1.1)]};
}

function porchFans(b,g){
  // 3332. This footprint runs in the opposite direction. Align both
  // pleated bunting fans with the sashes rather than the garage return.
  const f=frame(b.poly[5],b.poly[4]);
  const returnWall=frame(b.poly[3],b.poly[2]);
  g.box(returnWall,.001,-.55,3.43,.549,.96,.99,'#b0a893','CONCRETE');
  g.box(f,8.39,2.23,8.72,.131,1.57,1.58,cream,'WOOD',{bottom:true});
  g.box(f,8.39,2.35,8.72,.096,1.61,1.65,'#7a6a54','SHINGLE');
  for(const x of [12.52,15.77]){
    const point=(i,r)=>f.p(x+r*Math.cos(i*Math.PI/12),2.29-r*Math.sin(i*Math.PI/12),1.62+.052*(i%2));
    for(let i=0;i<12;i++){
      g.face([point(i,0),point(i,.156),point(i+1,.156)],'#343c54','PLAIN',f.n);
      for(const [r,c] of [[.156,cream],[.246,'#b33941'],[.336,cream],[.426,'#334164']]){
        g.face([point(i,r),point(i,r+.09),point(i+1,r+.09),point(i+1,r)],c,'PLAIN',f.n);
      }
    }
  }
  const features=b.fit.features.map(v=>v.kind==='porch'?{...v,stepAt:.37}:
    v.kind==='window'&&v.face==='front'&&v.u>.43?{...v,style:'picture',panes:[v.u>.55?2:3,1]}:v);
  return {features,planting:[],extra:[chair(-70.46,-527.07,241.53),chair(-69.81,-530.95,241.53),
    ...[-523.6,-525.26,-527.03,-528.7].map(z=>shrub(-68.44,z,1.12,.86,'#51682d','clipped')),
    shrub(-69.54,-520.94,1.92,1.58,'#5b3530'),shrub(-70.18,-519.68,1.45,.85,'#654035')]};
}

const sites=new Map([
  [180,[-34.4,-590,3343,hangingBaskets]],
  [182,[-81.5,-577.9,3333,lowHip]],
  [193,[-35,-571,3337,redMapleBed]],
  [195,[-67.9,-568.8,3334,roseBorder]],
  [196,[-115.1,-565.5,3320,blackStair]],
  [198,[-174.2,-547.2,3322,brickWalk]],
  [204,[-21.8,-517,3330,twinGables]],
  [205,[-82.734,-514.541,3332,porchFans]],
  [206,[-168.1,-515.9,3326,creamSplit]],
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
