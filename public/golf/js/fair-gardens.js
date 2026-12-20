// North Fair at the bend. Matched to 3479–3482 in Chillicothe Street
// References. Wall lengths follow the parcel fits, with dimensions of
// the smaller fittings estimated against doors and window widths.
import {frame, group} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const ivory='#ece7d7',cedar='#95643e',slate='#342e28';
const lawn=at=>group({near:true,at});

function diagonal(g,f,u,v,x,y,d,w,c){
  const s=w*.5/Math.hypot(y-v,x-u),a=(y-v)*s,b=(u-x)*s;
  g.face([f.p(u-a,v-b,d),f.p(x-a,y-b,d),f.p(x+a,y+b,d),f.p(u+a,v+b,d)],c,'WOOD',f.n);
}

// 3480. Small round louver and clapboards under the white end gable,
// dark shutters against brick, with a shallow storm door on the stoop.
function flagRanch(b,g){
  const f=frame(b.poly[1],b.poly[2]);
  const vent=(r,d,c)=>g.face(Array.from({length:12},(_,j)=>
    f.p(3.217+r*Math.cos(j*Math.PI/6),2.925+r*Math.sin(j*Math.PI/6),d)),c,'WOOD',f.n);
  vent(.253,.614,ivory);
  vent(.198,.618,'#989684');
  for(let i=-3;i<=3;i++){
    const w=Math.sqrt(.196**2-(i*.047)**2);
    g.quad(f,3.217-w,2.93+i*.047,2*w,.026,.624,'#d0cabc','WOOD');
  }
  for(const u of [1.111,5.114,10.31,13.18]){
    g.quad(f,u,.722,.306,1.392,.122,'#253547','WOOD');
    for(let i=0;i<13;i++)g.quad(f,u+.021,.789+i*.1,.264,.016,.125,'#3a4652','WOOD');
  }
  g.box(f,10.64,.626,2.53,.079,.152,.18,'#bdab94','STONE');
  g.box(f,7.83,.014,1.142,.069,.19,.194,'#96785d','BRICK');
  for(const u of [7.873,8.865])g.box(f,u,0,.078,2.11,.137,.126,ivory,'WOOD');
  g.quad(f,7.91,1.871,.979,.167,.139,ivory,'WOOD');
  for(let i=0;i<4;i++)g.quad(f,7.98,.159+i*.061,.848,.023,.14,'#c2bbab','METAL');
  g.box(f,8.765,.838,.044,.191,.19,.093,'#91692f','METAL');
  for(const u of [14.836,17.657])g.box(f,u,-.33,.115,2.47,.12,.136,ivory,'METAL');
  g.box(f,14.83,2.076,2.948,.125,.146,.162,ivory,'WOOD');
  const features=b.fit.features.map(x=>{
    if(x.kind==='window')return {...x,panes:x.w>2?[3,1]:[1,2],frame:ivory};
    if(x.kind==='porch'&&x.roofOnly)return {...x,roofRise:1.21,gableFill:true,gableColour:'#e6e2d5',gableMaterial:'siding'};
    if(x.kind==='cladding')return {...x,u0:.069,u1:.273,y0:.58};
    if(x.kind==='garage-door')return {...x,panels:[1,6],colour:'#d7d4c8'};
    return x;
  });
  // Narrow stone border in the lawn with a young single-stem shrub.
  const at=[-317.62,-557.14],bed=lawn(at);
  for(let i=0;i<13;i++){
    const a=i*2*Math.PI/13,px=at[0]+.81*Math.cos(a),pz=at[1]+.865*Math.sin(a);
    const tile=frame([px,pz],[px-Math.sin(a),pz+Math.cos(a)]);
    bed.box(tile,-.192,-.11,.374,.294+.038*Math.cos(3*a),.076,.148,
      i%3===0?'#997c65':'#b3997f','STONE',{back:true});
  }
  bed.post(...at,.053,.02,.761,'#685035','WOOD');
  const planting=b.fit.planting.map(p=>p.u===.63&&p.kind==='shrub'?{...p,w:.56,h:.82}:p);
  return {features,planting,groups:[bed.data()]};
}

// 3481. Fanlight inserts above the recessed panels in the two overhead
// doors. The three square lights on the house door repeat down the stile.
function pairedGarage(b,g){
  const f=frame(b.poly[1],b.poly[2]);
  for(const centre of [2.018,5.338]){
    g.quad(f,centre-1.341,1.04,2.682,.682,.094,'#d9d6c9','METAL');
    for(let i=0;i<4;i++){
      const a=centre-1.064+.56*i,y=1.205;
      const low=i===0||i===3;
      g.face([f.p(a,y,.099),f.p(a+.44,y,.099),f.p(a+.44,y+(i===3?.06:.248),.099),
        f.p(a+.22,y+(low?.198:.248),.099),f.p(a,y+(i===0?.06:.248),.099)],'#303537','METAL',f.n);
      diagonal(g,f,a+(i<2?.413:.027),y,a+(i<2?.113:.325),y+.237,.102,.032,ivory);
    }
    for(const u of [centre-1.443,centre+1.37])g.quad(f,u,-.49,.076,2.233,.114,slate,'WOOD');
    g.quad(f,centre-1.451,1.699,2.899,.096,.119,slate,'WOOD');
  }
  const bin=lawn([-310.23,-536.44]);
  bin.box(f,3.388,-.104,.521,.917,.842,.553,'#535959','METAL',{back:true});
  bin.box(f,3.359,.798,.587,.087,.865,.613,'#343939','METAL',{back:true});
  g.quad(f,12.43,.06,.817,1.978,.134,'#192234','WOOD');
  for(const y of [.414,.944,1.474]){
    g.quad(f,12.647,y,.374,.348,.141,'#a2abac','METAL');
    g.quad(f,12.682,y+.028,.304,.286,.144,[0,0,.28],'GLASS');
  }
  for(const u of [11.712,13.965]){
    g.box(f,u,-.12,.101,1.023,1.082,.099,'#af8658','WOOD',{back:true});
    const [x,,z]=f.p(u,0,.13),[a,,c]=f.p(u,0,1.063);
    const rail=frame([x,z],[a,c]);
    g.box(rail,0,.791,.96,.094,.058,.116,'#bb9563','WOOD',{back:true});
    for(const face of [rail,frame(rail.b,rail.a)]){
      diagonal(g,face,0,.12,.926,.81,.038,.08,'#b68c5b');
      diagonal(g,face,0,.81,.926,.12,.039,.08,'#b68c5b');
    }
  }
  return {groups:[bin.data()],features:b.fit.features.map(x=>x.kind==='garage-door'?{...x,windows:false}:x.kind==='window'?
    {...x,panes:[x.w>1.15?2:1,2],shutters:'#b3966b'}:x)};
}

// Paired slat-backed chairs tucked to one side of the porch walk.
function chair(g,f,u){
  for(const x of [u,u+.53]){
    for(const d of [.401,.893])g.box(f,x,0,.056,d<.5?.923:.617,d,.06,cedar,'WOOD',{back:true});
    g.box(f,x-.017,.603,.098,.054,.936,.613,'#af8056','WOOD',{back:true});
  }
  g.box(f,u,.337,.585,.086,.905,.551,'#9d734f','WOOD',{back:true});
  for(const y of [.498,.641,.784])g.box(f,u,y,.578,.12,.407,.045,'#b3865e','WOOD',{back:true});
}

// Both 3479 and 3482 show the narrow roof return over the wood garage,
// with the open timber porch on the other gable. The walk-out foundation
// on the downhill side changes in height with the local grade.
function whiteGables(b,g){
  const bay=frame(b.poly[4],b.poly[3]),entry=frame(b.poly[2],b.poly[1]);
  const side=frame(b.poly[9],b.poly[8]);
  const p=bay.p,roof=[p(-.38,2.53,1.813),p(10.11,2.53,1.813),p(8.418,3.46,-.04),p(.96,3.46,-.04)];
  g.face(roof,'#383941','SHINGLE',[0,1,0]);
  const soffit=roof.map(([x,y,z])=>[x,y-.104,z]);
  g.face(soffit,ivory,'WOOD',[0,-1,0]);
  for(const [i,j] of [[3,0],[1,2]])g.face([roof[i],roof[j],soffit[j],soffit[i]],ivory,'WOOD');
  g.box(bay,-.38,2.404,10.49,.127,1.819,1.835,'#e6e6dd','WOOD',{bottom:true});
  for(const u of [2.08,7.795])g.box(bay,u,-.227,.199,2.548,.183,.199,ivory,'WOOD');
  g.box(bay,2.081,2.123,5.91,.23,.2,.206,ivory,'WOOD',{bottom:true});
  // Raised boards, recessed panels and dark pulls on the carriage door.
  for(let i=0;i<=8;i++){
    const u=2.278+.667*i;
    g.quad(bay,u,-.079,.077,2.197,.11,i%4?'#965932':'#7d4527','WOOD');
    if(i<8)for(let j=0;j<4;j++){
      g.quad(bay,u+.099,.016+j*.522,.552,.45,.113,'#b77649','WOOD');
      g.quad(bay,u+.119,.042+j*.522,.512,.399,.116,(i+j)%3?'#ad663c':'#a5603a','WOOD');
    }
  }
  for(const u of [4.826,5.146])g.box(bay,u,.821,.039,.306,.18,.07,slate,'METAL');
  chair(g,entry,5.656);
  chair(g,entry,6.886);
  // Timber beam, a short return with siding, and condenser disconnect.
  for(const u of [1.34,4.32,8.12]){
    const sign=u<6?1:-1;
    diagonal(g,entry,u,2.086,u+sign*.479,2.561,1.838,.102,cedar);
  }
  g.quad(entry,1.271,2.691,7.382,.087,2.082,'#a37450','WOOD');
  g.box(entry,1.228,2.513,7.042,.196,1.874,.23,'#825132','WOOD',{bottom:true,back:true});
  for(const u of [1.298,4.284,8.081])g.box(entry,u,-.031,.152,2.58,1.856,.177,'#94623e','WOOD',{back:true});
  // The low concrete cheek of the descending outside stair is visible
  // from the bend. Sink both ends of its stem below the sloping lawn.
  const ledge=side.p;
  const a=ledge(2.17,.039,.82),c=ledge(7.32,-1.27,.82);
  g.face([a,c,ledge(7.32,-2.031,.82),ledge(2.17,-1.16,.82)],'#b8b3a5','CONCRETE',side.n);
  g.face([a,c,ledge(7.32,-1.27,.695),ledge(2.17,.039,.695)],'#d5cfc4','CONCRETE',[0,1,0]);
  g.box(side,2.16,-1.18,.105,1.219,.821,.826,'#c7c1b3','CONCRETE',{back:true});
  for(let i=0;i<9;i++)g.box(side,2.26+i*.343,-1.84,.347,1.814-i*.155,.697,.708,'#b5aea0','CONCRETE');
  for(let i=0;i<4;i++)g.quad(side,3.63+i*.227,-.328,.16,.109,.069,'#6e6e66','METAL');
  const utility=frame(b.poly[5],b.poly[4]);
  g.box(utility,8.957,.074,.432,.636,.198,.218,'#b3b6ac','METAL');
  g.box(utility,9.107,-.56,.065,.651,.111,.089,'#7e817b','METAL');
  for(let j=0;j<4;j++)g.quad(utility,9.023,.517+.036*j,.295,.016,.203,'#697267','METAL');
  const features=b.fit.features.map(x=>{
    if(x.kind==='window'&&x.face==='right'&&x.u===.589)return {...x,w:.509,h:.697,y:1.419};
    if(x.kind==='window'&&x.face==='left'&&x.u===.451)return {...x,w:.437,h:.755,y:1.311};
    if(x.kind==='porch')return {...x,columns:0,braces:false,gableColour:'#895330',roofRise:1.33};
    return x;
  });
  // The play tower is only partly visible past the rear corner in 3482.
  // Keep its footprint on the open lawn behind the condenser.
  features.push({kind:'yard-playset',c:[-372,-550.8]});
  // Pull back the hip to the end of the north return. The overlapping
  // cross-gables hide the join and the garage shed has a continuous edge.
  const parts=b.fit.parts.map(part=>part.type==='hip'?
    {...part,c:[-354.23,-563.21],d:15.81}:part);
  return {features,parts};
}

// Uphill from Short Street, June street references 3468 and 3553–3573.
// Set the narrow porch details off the wall edges, and the lower garage
// thresholds off local grade. The upper house floors are independent.
const bush=(x,z,width,height,colour='#4b642d')=>({kind:'yard-shrub',c:[x,z],width,height,colour});
const meter=(face,u)=>({kind:'service-meter',face,u});
const light=(x,z)=>({type:'light',heading:-1.57,x,z});
const pedestal=(x,z)=>({type:'dale-service',x,z});
const concrete=(drive,...transverse)=>({...drive,material:'concrete',joints:{longitudinal:true,transverse}});
const garageLeaf=(u,sill,w)=>({kind:'garage-door',face:'front',u,sill,w,h:2.06,panels:[1,5],colour:'#e1dfd5'});
const brickEnd=(u0,u1)=>({kind:'cladding',u0,u1,y0:-.26,y1:2.72,material:'brick',colour:'#896048'});

function treeRing(x,z) {
  const poly=Array.from({length:16},(_,i)=>[x+1.03*Math.cos(i*Math.PI/8),z+1.03*Math.sin(i*Math.PI/8)]);
  return {poly,cover:'mulch',edge:'stone',edgeHeight:.136,edgeWidth:.17};
}

// 3572. The dark deck runs past the stone pier almost to the garage.
// Keep the original crown positions, with separate block-edged tree beds.
function stonePiers(b,g){
  const f=frame(b.poly[3],b.poly[4]),entry=frame(b.poly[5],b.poly[6]);
  g.box(f,5.79,-.32,5.41,.35,3.48,3.52,'#825838','WOOD');
  g.box(f,5.39,-.4,.41,.292,3.45,3.46,'#896343','WOOD');
  for(const u of [5.94,8.31,10.94]){
    g.box(f,u,.014,.147,.88,3.416,.144,cedar,'WOOD',{back:true});
    g.box(f,u-.026,.89,.199,.061,3.44,.195,'#b0885f','WOOD',{back:true});
  }
  for(const y of [.116,.78])g.box(f,5.98,y,5.045,.102,3.39,.092,cedar,'WOOD',{back:true});
  for(let i=0;i<24;i++)g.box(f,6.203+.197*i,.215,.032,.558,3.362,.032,slate,'METAL',{top:false,back:true});
  for(const u of [.36,3.45]){
    g.box(entry,u-.258,-.285,.516,1.43,1.496,.511,'#95775c','STONE',{back:true});
    g.box(entry,u-.303,1.145,.606,.098,1.546,.61,'#bfa47d','STONE',{back:true});
    g.box(entry,u-.147,1.239,.294,1.078,1.382,.282,ivory,'WOOD',{back:true});
  }
  for(const u of [6.14,8.94])g.quad(f,u,.63,.367,1.51,.143,slate,'WOOD');
  const features=b.fit.features.map(v=>{
    if(v.kind==='porch')return {...v,columns:0,gableColour:'#6b523e',colour:ivory};
    if(v.kind==='garage-door')return {...v,panels:[1,5],colour:'#e8e0ce'};
    return v;
  });
  features.push({kind:'gable-vent',face:'right',u:.337,y:3.372,w:.314,h:.389,shape:'rect'});
  // The garage-side end of the rear cross gable disappears inside the
  // front roof pitch. Keep that end underneath the original main ridge.
  const parts=b.fit.parts.map((v,i)=>i===1?{...v,c:[-301.122,-1011.02],w:9.23}:v);
  // The old drive stopped short, leaving a strip of grass inside the curb cut.
  return {features,parts,blankFaces:['right'],planting:[{kind:'hedge',u:.355,w:2.08,h:.91,out:4.12,colour:'#445125'},
      {...b.fit.planting[1],out:3.93,w:1.67},b.fit.planting[2]],
    extra:[bush(-326.18,-999.2,1.31,1.24),bush(-311.48,-1001.15,1.5,1.13)],
    beds:[treeRing(-319.5,-1014.5),treeRing(-320.5,-1005.5)],
    props:[light(-329.43,-996.31),pedestal(-328.3,-996.95)],
    driveway:concrete({...b.driveway,path:[[-331.47,-1018.9],...b.driveway.path.slice(1)]},3.94,8,12,16)};
}

// 3569 and 3571. A wide single pane with black shutters, two-panel
// overhead door and a burgundy door visible through a white storm sash.
function redEntry(b,g){
  const f=frame(b.poly[1],b.poly[2]);
  g.box(f,9.101,.005,1.134,2.105,.127,.144,ivory,'METAL');
  g.quad(f,9.204,.59,.924,1.423,.14,'#662531','WOOD');
  g.quad(f,9.201,1.241,.931,.044,.15,ivory);
  g.box(f,9.168,.883,.043,.158,.216,.081,'#5a4930','METAL');
  g.quad(f,9.353,.159,.624,.28,.134,'#d8d6c9');
  for(const u of [1.718,5.04])g.box(f,u,-.15,.098,2.21,.144,.142,ivory,'WOOD');
  g.box(f,1.714,2.05,3.42,.097,.154,.165,ivory,'WOOD');
  for(const u of [3.226,3.588])g.box(f,u,2.195,.104,.104,.183,.134,'#777469','METAL');
  for(const u of [5.98,6.59,7.65,8.28])g.box(f,u,-.184,.291,.228,.996,.247,
    u<7?'#9d8876':'#aa9180','STONE',{back:true});
  const features=b.fit.features.map(v=>{
    if(v.kind==='garage-door')return {...v,panels:[2,4]};
    if(v.kind==='window'&&v.u===.357)return {...v,w:1.72,panes:[1,1],shutters:'#22272b'};
    return v;
  });
  const driveway=concrete({...b.driveway,path:[[-331.09,-991.9],...b.driveway.path.slice(1)]},4.52,8.84,13.21,17.69);
  return {features,extra:[meter('left',.769)],driveway};
}

// 3562 looks back up Fair at two mirror-image entries in brick panels.
// Both short gable ends carry service doors. The northern one is best
// seen across the grass in 3571.
function twinEntries(b,g){
  const f=frame(b.poly[1],b.poly[2]);
  const features=b.fit.features.filter(v=>v.face!=='left'&&v.kind!=='porch').map(v=>{
    if(v.kind==='window')return {...v,u:v.u===.512?.591:v.u===.346?.402:v.u,w:1.02};
    if(v.kind==='door')return {...v,colour:ivory,glazedPanel:{sill:.64,tint:.17}};
    return v;
  });
  features.push(brickEnd(.009,.221),brickEnd(.783,.992),
    {kind:'door',face:'front',u:.252,w:.92,h:2.02,colour:ivory,glazedPanel:{sill:.64,tint:.17}},
    {kind:'porch',u0:.167,u1:.292,depth:.89,columns:0,roof:'none'},
    {kind:'porch',u0:.684,u1:.822,depth:.97,columns:0,roof:'none'});
  for(const [side,u] of [['left',.136],['right',.857]]){
    features.push({kind:'door',face:side,u,w:.904,h:2.022,colour:'#ebe9db',glazedPanel:{sill:.61,tint:.21}},
      meter(side,side==='left'?.472:.681));
  }
  for(const c of [.148,.857]){
    const w=1.242,u=c*f.L-w/2;
    g.box(f,u,2.139,w,.142,.172,.18,'#bb9c7e','STONE',{bottom:true});
    g.box(f,u,.701,w,.087,.168,.17,'#b69980','STONE');
    for(const s of [u,u+w-.074])g.box(f,s,.783,.074,1.356,.113,.131,ivory,'WOOD');
  }
  for(const e of [frame(b.poly[0],b.poly[1]),frame(b.poly[2],b.poly[3])])
    g.box(e,-.045,2.621,e.L+.09,.108,.146,.15,ivory,'WOOD');
  const corner=[-301.32,-932.53];
  const fence=path=>({kind:'board-fence',finish:'woven-wire',path,height:1.03,colour:'#797a6f'});
  return {features,props:[light(-328.17,-933.67),pedestal(-326.96,-938.18),pedestal(-326.63,-938.85),
      {type:'hydrant',x:-327.73,z:-939.81,heading:-1.57}],
    extra:[bush(-311.36,-950.61,.49,.54,'#86543e'),
      fence([[-301.31,-938.15],corner]),fence([corner,[-295.7,-932.4]])],
    cars:[[94930,-311.86,-943.42,1.558,'suv',0x25242a,'crossover']]};
}

// 3559. The hip over the living room ends above the stairs. A much
// lower roof spans separate garage doors at the foot of the bank.
function downhillGarage(b,g){
  const f=frame(b.poly[0],b.poly[1]),hip=b.fit.parts[0];
  const parts=[{...hip,w:13.41,c:[-303.44,-925.15]},
    {...hip,c:[-303.59,-914.69],w:7.53,type:'gable',floor:236.085,eave:1.53,ridge:2.79}];
  const features=b.fit.features.filter(v=>v.kind!=='garage-door'&&v.kind!=='lantern').map(v=>{
    if(v.kind==='porch')return {...v,u0:.374,u1:.625,roof:'none',columns:0,railing:false};
    if(v.kind==='window'&&v.u===.584)return {...v,u:.542,w:2.74,style:'picture-group',shutters:'#213338'};
    if(v.kind==='window'&&v.u===.14)return {...v,w:1.66,panes:[2,2],shutters:'#213338'};
    return v;
  });
  features.push(garageLeaf(.719,236.118,2.916),garageLeaf(.887,236.003,2.993),meter('left',.648),
    {kind:'site-stairs',landing:[-309.08,-918.97],foot:[-309.08,-916.22],top:237.911,bottom:236.21,width:1.18,handrail:'#30302c'});
  g.box(f,3.24,2.59,.71,2.28,-2.15,.63,'#7c513a','BRICK',{back:true});
  g.box(f,3.178,4.85,.83,.102,-2.092,.75,'#6c594b','STONE',{back:true});
  for(const u of [13.375,16.627,16.888,20.031])g.box(f,u,-1.924,.109,2.26,.126,.144,ivory,'WOOD');
  for(const u of [13.355,16.878])g.box(f,u,.273,3.36,.091,.133,.141,ivory,'WOOD');
  g.box(f,12.199,-1.12,.884,1.111,1.61,1.65,'#b2ad9f','CONCRETE');
  for(const u of [11.41,12.95])g.box(f,u,0,.05,.895,1.464,.054,slate,'METAL',{back:true});
  for(let i=0;i<6;i++)g.box(f,11.41,.14*i+.113,1.58,.036,1.462,.035,slate,'METAL',{back:true});
  chair(g,f,10.44);
  const driveway=concrete({...b.driveway,widths:[7.75,7.2,6.71,6.98]},4.7,9.43,14.2,18.7);
  return {features,parts,outlineWalls:false,driveway,cars:[[94931,-314.05,-916.93,1.5,'suv',0x45495a,'crossover'],
    [94932,-313.59,-913.12,-1.621,'pickup',0x2c3034,'crewcab']]};
}

// 3554 and 3558. The front stoop continues to a seating area under the
// picture window. A gravel trailer pad adjoins the long drive on the right.
function camper(b,g){
  const f=frame(b.poly[0],b.poly[1]);
  g.box(f,2.71,-.392,3.98,.419,1.623,1.66,'#a89b8c','CONCRETE');
  for(const u of [3.52,5.17])chair(g,f,u);
  g.box(f,8.997,1.214,.474,.219,.21,.224,slate,'METAL');
  g.box(f,8.965,1.427,.538,.061,.231,.243,'#3b372f','METAL');
  for(const u of [6.19,9.56]){
    g.box(f,u-.232,-.371,.464,.673,1.584,.464,'#8c3328','PLAIN',{back:true});
    g.box(f,u-.256,.253,.512,.093,1.608,.511,'#a44237','PLAIN',{back:true});
    for(const [x,y,c] of [[-.148,.36,'#b95134'],[.024,.47,'#524383'],[.162,.38,'#cc452e']]){
      g.box(f,u+x-.092,.332,.186,y-.23,1.449,.188,c,'LEAF',{back:true});
    }
  }
  const features=b.fit.features.map(v=>{
    if(v.kind==='porch')return {...v,u0:.445,u1:.657,depth:1.202,railing:true,soffit:true,braces:true};
    if(v.kind==='window'&&v.face==='front'&&v.u===.759)return {...v,u:.741,w:1.184};
    if(v.kind==='window'&&v.face==='right')return {...v,u:.286,w:1.04,panes:[1,2],shutters:'#2e4032'};
    return v;
  });
  features.push({kind:'gable-vent',face:'right',shape:'round',u:.5,y:3.335,w:.376,h:.38},
    {kind:'window',face:'right',u:.723,y:.89,h:1.18,w:1.04,panes:[1,2],shutters:'#2e4032'},
    {kind:'window',face:'front',u:.904,y:.81,h:1.21,w:1.064,panes:[1,2],shutters:'#35432a'},
    {kind:'travel-trailer',c:[-304.93,-881.19],nose:-1,stripe:true});
  const pads=[{material:'gravel',driveable:true,poly:[[-310.47,-882.89],[-300.87,-882.89],[-300.87,-879.46],[-310.47,-879.46]]}];
  for(let i=0;i<5;i++){
    const x=-310.43+i*1.892;
    features.push({kind:'site-wall',material:'stone',colour:'#88604b',height:.177+i*.077,nearOnly:true,
      poly:[[x,-879.41],[x+1.89,-879.41],[x+1.89,-879.173],[x,-879.173]]});
  }
  return {features,pads,planting:[{...b.fit.planting[0],u:.775,out:.79,w:2.52,bloom:'#9a638e'}],
    extra:[bush(-311.61,-887.85,1.536,1.431),bush(-313.7,-888.08,1.211,1.102)],
    props:[pedestal(-328.11,-908.32)]};
}

// 3553 and 3557. The two outside windows are high sliders tucked into
// matching shaded porches. A pale bird bath stands between the maples.
function halfCircle(b,g){
  const f=frame(b.poly[2],b.poly[3]),p=f.p;
  for(const [u,sign] of [[.12,1],[19.25,-1]]){
    const left=sign>0?0:15.15,right=sign>0?4.481:f.L;
    g.box(f,u,-.41,.144,2.993,1.311,.157,ivory,'WOOD',{back:true});
    diagonal(g,f,u+.063,2.016,u+.063+.61*sign,2.609,1.323,.104,ivory);
    g.box(f,left,2.476,right-left,.139,1.404,1.42,'#dddbce','WOOD',{back:true,bottom:true});
    g.face([p(left,2.614,1.421),p(right,2.614,1.421),p(right,3.135,-.159),p(left,3.135,-.159)],'#766d5d','SHINGLE',[0,1,0]);
    g.box(f,left,-.49,right-left,sign===1?.769:.522,1.447,1.47,'#b7ad98','CONCRETE');
  }
  for(const u of [16.48,17.31])chair(g,f,u);
  g.box(f,9.287,4.411,.548,1.673,-4.843,.552,'#835037','BRICK',{back:true});
  g.box(f,9.224,6.064,.668,.088,-4.782,.669,'#754834','BRICK',{back:true});
  const at=[-309.136,-864.226],bath=lawn(at);
  for(const [r,y,h,topColour] of [[.209,-.124,.21],[.09,.086,.436],[.165,.522,.111],[.34,.633,.1,'#8b9490']]){
    const circle=Array.from({length:10},(_,i)=>[at[0]+r*Math.cos(i*Math.PI/5),at[1]+r*Math.sin(i*Math.PI/5)]);
    bath.prism(circle,y,y+h,'#bdae95','STONE',{topColour});
  }
  const features=b.fit.features.map(v=>{
    if(v.kind==='window'&&v.shutters)return {...v,w:1.572,panes:[2,2]};
    if(v.kind==='window')return {...v,y:1.413,panes:[2,1]};
    if(v.kind==='door')return {...v,glazedPanel:undefined,colour:'#54382c'};
    return v;
  });
  features.push({kind:'yard-ac',c:[-299.28,-874.99]},
    {kind:'gable-vent',face:'left',u:.5,y:4.65,w:.348,h:.67,shape:'rect'});
  const shrubs=Array.from({length:5},(_,i)=>bush(-322.8+i*2.355,-880.492+.225*i,
    i===3?1.855:1.613,1.02+(i%3)*.125,'#365123'));
  return {features,groups:[bath.data()],blankFaces:['left','right'],extra:shrubs,props:[light(-328.44,-870.94)]};
}

// 3468 shows the front stoop facing Fair, with two white garage doors on
// the Short Street end. Keep the existing playable entrance on the east.
function shortCorner(b,g){
  const f=frame(b.poly[1],b.poly[2]),end=frame(b.poly[2],b.poly[3]);
  const features=[...b.fit.features,garageLeaf(.265,233.44,2.917),garageLeaf(.726,233.234,2.923),
    {kind:'door',face:'left',u:.566,w:.97,h:2.032,colour:ivory},
    {kind:'lantern',face:'left',u:.503,y:1.752},
    {kind:'site-stairs',landing:[-306.11,-828.61],foot:[-306.13,-824.63],width:1.132,handrail:'#7b644b'}];
  for(const [r,h,d,c] of [[.336,.711,.149,'#8c7854'],[.281,.657,.155,[0,0,.174]]]){
    const oval=Array.from({length:16},(_,i)=>f.p(7.644+r*Math.cos(i*Math.PI/8),1.144+h*Math.sin(i*Math.PI/8),d));
    g.face(oval,c,d>.15?'GLASS':'METAL',f.n);
  }
  g.quad(f,7.625,.464,.039,1.363,.163,ivory,'WOOD');
  g.quad(f,7.35,1.119,.588,.04,.164,ivory,'WOOD');
  for(const u of [5.964,8.981])g.box(f,u,-.591,.517,.686,1.111,.501,'#835239','WOOD',{back:true});
  for(const [u,h] of [[.563,1.341],[3.58,1.341],[4.247,1.133],[7.276,1.133]]){
    g.box(end,u,-1.038,.102,1.038+h,.143,.156,ivory,'WOOD');
  }
  g.box(end,3.887,1.501,.296,.196,.238,.24,'#94866a','METAL');
  g.quad(end,3.918,1.519,.234,.131,.24,'#f1dfbb');
  const planting=b.fit.planting.filter(p=>p.face==='left');
  const pads=[-323.191,-319.422,-315.642,-311.895].map(x=>({material:'stall-paint',colour:'#c5ab72',
    poly:[[x,-812.41],[x+.089,-812.41],[x-.085,-818.34],[x-.174,-818.34]]}));
  const garage=concrete({path:[[-301.32,-810.98],[-301.26,-814.73],[-301.19,-822.2],[-301.12,-827.44]],widths:[7.88,6.58,6.41,6.68]},3.53,7.13,10.73,14.33);
  return {features,planting,pads,driveways:[b.driveway,garage],
    extra:[bush(-326.811,-816.127,1.362,1.223),bush(-325.005,-815.641,1.385,1.188)],
    props:[pedestal(-325.39,-816.28)],cars:[[94933,-317.56,-815.111,-.025,'suv',0x24272a,'crossover']]};
}

const matches=new Map([
  [192,[3480,-300,-568.8,flagRanch]],
  [203,[3481,-300.2,-540.2,pairedGarage]],
  [72408345,[3482,-349.07,-569.69,whiteGables]],
]);
const northFair=new Map([
  [48,[3572,-296.5,-1014.9,stonePiers]],
  [59,[3569,-299.7,-995,redEntry]],
  [71,[3562,-297.8,-961,twinEntries]],
  [81,[3559,-307.8,-931.8,downhillGarage]],
  [93,[3558,-307,-903.8,camper]],
  [102,[3553,-294.6,-854.7,halfCircle]],
  [119,[3468,-297.3,-841.3,shortCorner]],
]);

export function fitFairGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const props=[],cars=[],pads=[];
  const parked=[...course.residentialParking??[],...course.siteParking??[],...course.thirdStreetParking??[]];
  course.buildings=course.buildings.map(b=>{
    const north=northFair.get(b.id);
    const site=north??matches.get(b.id);
    if(!site||b.kind!=='house'||b.fit?.fairGardenViews||!b.fit?.features?.length)return b;
    if(north){
      if(!b.driveway?.path?.length||!b.roofParts?.length||b.poly?.length!==(b.id===48?12:4))return b;
      if(b.id!==71&&!b.fit.planting?.length)return b;
      if((b.id===48||b.id===81)&&!b.fit.parts?.length)return b;
    }else if(!b.fit.parts?.length)return b;
    const [ref,x,z,draw]=site,views=b.fit.streetReference?.views;
    if(!views?.includes(ref)||b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z)return b;
    const g=group({near:true});
    const {features,parts=b.fit.parts,planting=b.fit.planting,groups=[],beds=[],extra=[],blankFaces,outlineWalls=b.fit.outlineWalls,
      props:items=[],cars:bays=[],pads:surfaces=[],...fields}=draw(b,g);
    const tag=v=>({...v,views,source:'north-fair'});
    props.push(...items.map(tag));
    pads.push(...surfaces.map(tag));
    for(const bay of bays){
      const [id,x,z]=bay;
      if(!parked.some(([other,a,c])=>id===other||Math.hypot(x-a,z-c)<2.8))cars.push(bay);
    }
    const fit={...b.fit,outlineWalls,fairGardenViews:views,features:[...features,...extra],parts,planting,
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]};
    if(blankFaces)fit.blankFaces=[...new Set([...(fit.blankFaces??[]),...blankFaces])];
    if(beds.length)fit.gardenBeds=[...(fit.gardenBeds??[]),...beds];
    if(north)fit.mailbox=false;
    return {...b,...fields,fit};
  });
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(cars.length)course.residentialParking=[...(course.residentialParking??[]),...cars];
  if(pads.length)course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pads]};
}
