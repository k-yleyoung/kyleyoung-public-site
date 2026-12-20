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

const matches=new Map([
  [192,[3480,-300,-568.8,flagRanch]],
  [203,[3481,-300.2,-540.2,pairedGarage]],
  [72408345,[3482,-349.07,-569.69,whiteGables]],
]);

export function fitFairGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  course.buildings=course.buildings.map(b=>{
    const site=matches.get(b.id);
    if(!site||b.kind!=='house'||b.fit?.fairGardenViews||!b.fit?.features?.length||!b.fit.parts?.length)return b;
    const [ref,x,z,draw]=site,views=b.fit.streetReference?.views;
    if(!views?.includes(ref)||b.poly?.[0]?.[0]!==x||b.poly[0][1]!==z)return b;
    const g=group({near:true});
    const {features,parts=b.fit.parts,planting=b.fit.planting,groups=[]}=draw(b,g);
    return {...b,fit:{...b.fit,fairGardenViews:views,features,parts,planting,
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]}};
  });
}
