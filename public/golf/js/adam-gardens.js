// Adam Drive. The view numbers below are from Chillicothe Street References.
// Trim, roof pitches and obscured returns are estimates from street level.
import {frame,group} from './north-washington-fronts.js';
import {hasChillicotheCivicMap} from './civic-geometry.js';

const white='#e9e6da',glass='#526064',slate='#695d53';
const edge=(b,i,j)=>frame(b.poly[i],b.poly[j]);
function plan(f,u,d){
  const [x,,z]=f.p(u,0,d);
  return [x,z];
}

function round(g,f,u,y,r,d,arched=false){
  for(const [a,z,c] of [[r,d,white],[r-.075,d+.015,glass]]){
    const points=Array.from({length:arched?9:14},(_,i)=>{
      const t=i*Math.PI/(arched?8:7);
      return f.p(u+a*Math.cos(t),y+a*Math.sin(t),z);
    });
    g.face(points,c,'PLAIN',f.n);
  }
  g.quad(f,u-r,y-.022,r*2,.044,d+.03,white);
  g.quad(f,u-.022,arched?y:y-r,.044,arched?r:2*r,d+.03,white);
}

function sash(g,f,u,y,w,h,d){
  g.quad(f,u-w/2,y,w,h,d,white,'WOOD');
  g.quad(f,u-w/2+.07,y+.07,w-.14,h-.14,d+.018,glass,'GLASS');
  g.quad(f,u-w/2,y+h*.5,w,.05,d+.03,white);
  g.quad(f,u-.022,y,.044,h,d+.035,white);
}

function rails(g,f,x,w,d,n){
  for(const y of [.16,.91])g.box(f,x,y,w,.076,d,.08,white,'WOOD',{back:true});
  for(let i=0;i<=n;i++)g.quad(f,x+i*(w-.05)/n,.18,.05,.74,d-.015,white);
}

// 3409. The second floor projects over the porch in three facets.
// Close the hip against the existing upper roof, clear of the entrance.
function bay(b,g){
  const f=edge(b,2,3);
  const ring=[[8.98,-2.11],[8.98,-.27],[9.82,.61],[11.14,.61],[11.98,-.27],[11.98,-2.11]];
  for(let i=1;i<ring.length;i++){
    const a=plan(f,...ring[i-1]),c=plan(f,...ring[i]),side=frame(a,c);
    g.quad(side,0,3.04,side.L,2.73,0,'#d3c6ac','SIDING');
    g.quad(side,0,5.63,side.L,.16,.026,white);
    g.quad(side,0,3.04,.075,2.62,.025,white);
    if(i>=2&&i<=4)sash(g,side,side.L/2,3.93,.92,1.43,.041);
    g.face([side.p(0,5.78),side.p(side.L,5.78),f.p(10.48,7.85,-1.45)],slate,'SHINGLE',[0,1,0]);
  }
  round(g,f,13.1,4.67,.55,-1.69);
  return {features:b.fit.features.filter(v=>!(v.kind==='window'&&v.y>3&&v.u>.65))};
}

// 3404. White spindles stop at the entry. The round louvre is tucked
// under the right-hand brick cross gable.
function shakes(b,g){
  const f=edge(b,2,3);
  rails(g,f,6.03,3.21,1.28,17);
  round(g,f,13.65,3.86,.36,.872);
  for(let i=0;i<7;i++)g.quad(f,13.44,3.66+i*.065,.42,.029,.92,'#b8b6ac');
  for(let i=0;i<8;i++)g.quad(f,6.09+i*.38,-.21,.357,.43,2.59,i%3?'#aa957b':'#897666','STONE');
  return {};
}

// 3411. A low clipped hedge screens the garage, ending at the panel gate.
function hedge(b,g){
  const side=edge(b,8,9),front=edge(b,9,0);
  g.box(front,.47,2.64,6.28,.15,.13,.59,white,'WOOD');
  g.quad(side,.69,-.33,11.48,3.04,.036,'#a55946','SIDING');
  const groups=[];
  for(let i=0;i<4;i++){
    const u=1.15+i*2.54;
    const shrub=group({near:true,at:plan(side,u+1.27,.71)});
    const h=.64+i%2*.05;
    const a=side.p(u,-.23,1.14),b=side.p(u+2.54,-.23,1.14);
    const c=side.p(u+2.5,h-.1,1.08),d=side.p(u+.04,h-.1,1.08);
    const e=side.p(u+.12,h,.84),k=side.p(u+2.42,h,.84);
    shrub.face([a,b,c,d],'#465828','PLAIN',side.n);
    shrub.face([d,c,k,e],'#52652e','PLAIN',[0,1,0]);
    shrub.face([e,k,side.p(u+2.52,h,.04),side.p(u,h,.04)],'#647641','PLAIN',[0,1,0]);
    if(i===3)shrub.face([b,c,k,side.p(u+2.54,h,.08),side.p(u+2.54,-.23,.08)],'#435521','PLAIN',side.t);
    groups.push(shrub.data());
  }
  return {groups};
}

// 3402. Tie the peaked aprons into the garage returns.
// The centre sash sits forward of the wall on a shingled cheek.
function twin(b,g){
  const f=edge(b,2,3),right=edge(b,6,7);
  rails(g,f,6.94,3.14,1.98,19);
  g.box(f,9.69,.03,.145,2.29,2.02,.145,white,'WOOD',{back:true});
  g.box(f,8.05,3,2.87,1.63,.74,.83,'#dac9ac','SIDING',{bottom:true});
  for(const u of [9.13,9.86])sash(g,f,u,3.18,.72,1.22,.766);
  g.box(f,8.45,4.43,2.07,.115,.87,.18,white,'WOOD');
  g.box(f,8.44,3.06,2.07,.098,.87,.18,white,'WOOD');
  g.quad(f,3.01,4.78,.55,1.04,.61,white);
  for(let j=0;j<10;j++)g.quad(f,3.08,4.85+j*.091,.41,.058,.627,'#807565');
  const features=b.fit.features.filter(v=>!(v.kind==='window'&&v.y>3)).map(v=>{
    if(v.roof!=='gable')return v;
    return {...v,apron:v.u0<.1?.35:.15,depth:v.u0<.1?.53:.92};
  });
  const apex=right.p(2.03,3.86,.29);
  g.box(right,.03,2.54,3.97,.14,.29,.34,white,'WOOD',{bottom:true});
  g.face([right.p(.03,2.64,.29),right.p(4,2.64,.29),apex],'#dac9ac','SIDING',right.n);
  for(const u of [.03,4]){
    const a=right.p(u,2.64,.29);
    g.face([a,apex,right.p(2.03,3.86,-3),right.p(u,2.64,-3)],slate,'SHINGLE',[0,1,0]);
    g.face([a,apex,right.p(2.03,3.98,.29),right.p(u,2.76,.29)],white,'WOOD',right.n);
  }
  return {features};
}

// 3396. Full-width porch and pale upper siding, plus the half-round transom.
function blue(b,g){
  const f=edge(b,1,2);
  round(g,f,6.9,4.82,.72,.157,true);
  for(const u of [1.16,4.08,9.87,13.39]){
    g.box(f,u,.04,.27,.41,2.16,.28,white,'WOOD',{back:true});
    g.box(f,u+.05,.44,.17,2.08,2.11,.18,white,'WOOD',{back:true});
  }
  for(const u of [11.6,12.56]){
    g.box(f,u,.04,.63,.41,1.51,.59,'#683c30','WOOD',{back:true});
    for(let i=0;i<5;i++)g.box(f,u+i*.134,.44,.096,.62,1,.08,white,'WOOD',{back:true});
  }
  const garage=edge(b,5,0);
  round(g,garage,4.89,5.58,.32,.52);
  const features=b.fit.features.map(v=>{
    if(v.roof==='gable')return {...v,apron:.1};
    if(v.roof==='shed')return {...v,datum:231.265,eave:2.61,columns:4};
    return v;
  });
  // Run the main ridge parallel to the upper-storey windows.
  const parts=b.fit.parts.map((p,i)=>i===1?
    {...p,w:p.d,d:p.w,angle:.1189,ridgeDir:.1189,ridgeAt:p.c,ridge:8.71}:p);
  return {features,parts};
}

// 3393. Paired dormer set into the tall central hip and a lower ribbon
// of three casements over the recessed garden wing.
function dormer(b,g){
  const f=edge(b,1,2),left=edge(b,7,0);
  g.box(f,2.12,3.37,3.77,2.83,.86,3.97,'#8d7867','SIDING',{bottom:true});
  for(const u of [3.48,4.56])sash(g,f,u,3.94,1.08,1.89,.91);
  g.box(f,2.02,6.03,3.96,.17,1.03,3.99,white,'WOOD');
  const corners=[[1.74,1.26],[6.28,1.26],[6.28,-3.55],[1.74,-3.55]];
  for(let i=0;i<4;i++){
    const [u,d]=corners[i],[v,e]=corners[(i+1)%4];
    g.face([f.p(u,6.2,d),f.p(v,6.2,e),f.p(4,8.32,-1.45)],'#584741','SHINGLE',[0,1,0]);
  }
  g.box(left,.65,2.72,3.81,1.7,.16,3.8,'#8d7867','SIDING');
  for(const u of [1.45,2.55,3.65])sash(g,left,u,2.94,1.09,1.29,.19);
  g.hip(-42.62,-829.29,-38.08,-824.56,4.39,6.47,'#584741','SHINGLE',white);
  rails(g,f,.33,2.45,1.54,13);
  return {};
}

const sites=new Map([
  [61,[36.9,-987.7,[3409,3407,614],bay]],
  [65,[13.4,-976.4,[3404,613,614],shakes]],
  [76,[60.6,-948.7,[3411,611,612],hedge]],
  [77,[-43.8,-944.8,[3402,3398,3403],twin]],
  [89,[-42.5,-905.2,[3396,3398],blue]],
  [121,[-42.7,-828.7,[3393,3395],dormer]],
]);
export function fitAdamGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  course.buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!=='house'||!b.fit?.streetReference||b.fit.adamGardenViews||
      !b.fit.features?.length||!b.fit.parts?.length||
      b.poly?.[0]?.[0]!==site[0]||b.poly[0][1]!==site[1])return b;
    const g=group({near:true});
    const {groups=[],...detail}=site[3](b,g);
    return {...b,fit:{...b.fit,...detail,adamGardenViews:site[2],
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]}};
  });
}
