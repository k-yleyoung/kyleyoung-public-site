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

// The last two turns of Adam. Keep the additional trim in the near mesh.
// u is metres along the indicated wall, d positive out towards the street.
const charcoal='#423d38',up=[0,1,0];
const bush=(c,width,height,colour='#43552d')=>({kind:'yard-shrub',c,width,height,colour});
function lamp(g,f,u,y){
  g.box(f,u-.088,y,.176,.31,.194,.182,charcoal,'METAL');
  g.quad(f,u-.063,y+.051,.126,.206,.205,'#f3dbb5');
  g.box(f,u-.122,y+.289,.244,.051,.226,.224,charcoal,'METAL');
}

// 3392, 3395. Three chamfered surrounds and two small pots between
// the doors. Follow the step in height across the sloping garage apron.
function clipped(b,g){
  const f=edge(b,1,2);
  for(const [u,y] of [[12.19,1.71],[16,1.65],[19.81,1.6]]){
    g.box(f,u-1.68,y+.005,3.36,.17,.157,.17,'#b6ac96','WOOD',{bottom:true});
    for(const s of [-1,1]){
      const a=u+s*1.57;
      g.box(f,a+(s<0?-.11:0),y-2.12,.11,2.14,.159,.174,white,'WOOD');
      const tri=d=>[f.p(a,y-.447,d),f.p(a,y+.02,d),f.p(a-s*.473,y+.02,d)];
      const t=tri(.157),v=tri(.051);
      g.face(t,'#dbd4c4','WOOD',f.n);
      g.face([t[0],t[2],v[2],v[0]],'#847b6d','WOOD',[0,-1,0]);
    }
  }
  const extra=[];
  for(const [u,y] of [[14.08,-.41],[17.89,-.49]]){
    lamp(g,f,u,1.35);
    g.box(f,u-.151,y-.11,.302,.4,.416,.33,'#55402f','WOOD',{back:true});
    g.box(f,u-.175,y+.253,.35,.067,.442,.368,'#735947','WOOD',{back:true});
    extra.push(bush(plan(f,u,.239),.52,.55));
  }
  const features=b.fit.features.map(v=>v.kind==='porch'?{...v,depth:1.16,columns:5,postWidth:.105}:v);
  features.push({kind:'window',face:'left',u:.47,w:.81,h:1.39,y:3.48,panes:[1,2]});
  return {features:[...features,...extra],blankFaces:['left','right']};
}

// 3397. A second, steep gable over the garage returns into the roof.
// Keep the original open door, shelving and turning space on the drive.
function ridge(b,g){
  const f=edge(b,5,6),p=f.p,peak=9.99;
  const tip=p(peak,6.65,.535);
  g.face([p(6.15,3.28,.535),p(14.12,3.28,.535),tip],'#b79f83','SIDING',f.n);
  for(const u of [6.15,14.12]){
    g.face([p(u,3.28,.56),p(peak,6.65,.56),p(peak,6.65,-4.45),p(u,3.28,-4.45)],'#534e48','SHINGLE',up);
    g.face([p(u,3.28,.575),p(peak,6.65,.575),p(peak,6.82,.575),p(u,3.45,.575)],white,'WOOD',f.n);
  }
  g.box(f,6.15,3.21,7.97,.14,.536,.565,'#bda989','WOOD',{bottom:true});
  round(g,f,peak,5.65,.272,.552);
  g.box(f,.97,3.89,.87,3.27,-2.03,.99,'#956951','BRICK',{back:true});
  g.box(f,.91,7.14,.99,.15,-1.97,1.11,'#aea392','STONE',{back:true});
  g.box(f,1.24,7.28,.32,.22,-2.34,.32,charcoal,'METAL',{back:true});
  // The tall evergreen is on the outer jamb, not the front walk.
  return {planting:(b.fit.planting??[]).filter(p=>p.u<.5),blankFaces:['right'],
    features:[...b.fit.features.filter(v=>v.face!=='right'),
      // Park lengthwise along the measured side wall on the extra pad.
      {kind:'motorhome',c:[-5.13,-908.22],angle:Math.atan2(6.5,12)},
      {...bush(plan(f,14.44,.74),1.59,4.61,'#31421e'),shape:'cone'}]};
}

// 3406 and 0612 show an open hip porch, two low chairs left of the
// entry and a dark round wall decoration instead of a fourth sash.
function veranda(b,g){
  const f=edge(b,3,0);
  round(g,f,1.35,1.71,.293,.041);
  g.quad(f,.054,2.26,8.98,.127,3.012,white);
  const features=b.fit.features.filter(v=>!(v.kind==='window'&&v.u===.089)&&
    !(v.kind==='porch'&&v.u0>.28)&&v.kind!=='lantern').map(v=>{
    if(v.kind==='porch')return {...v,u0:.006,u1:.567,depth:2.81,roofRise:.76,hipped:true,
      columns:4,railing:false,stepAt:.4};
    if(v.kind==='door')return {...v,colour:'#39323b',glazedPanel:{sill:1.62,tint:.18}};
    return v;
  });
  for(const u of [1.14,2.38])features.push({kind:'deck-chair',c:plan(f,u,.81),
    width:.61,height:.95,elevation:b.fit.floor,heading:u<2?-.19:-.53,colour:'#64685b'});
  // Extend the upper front wall up to the lower garage wing. Keep
  // the main gutter behind both gables, clear of the arched window.
  const parts=b.fit.parts.map((p,i)=>i===2?{...p,c:plan(f,4.755,-3.7),w:7.38,d:9.46}:p);
  for(const [u,y,v,h,d] of [[-.49,5.14,6.38,7.05,.52],[9.98,4.99,6.38,7.05,.52],
    [8.99,1.95,11.94,6,.447],[16.61,2.23,11.94,6,.447]]){
    g.face([f.p(u,y,d),f.p(v,h,d),f.p(v,h-.135,d),f.p(u,y-.135,d)],white,'WOOD',f.n);
  }
  // Keep the glazed panes lit at night on either side of the garage.
  for (const u of [9.73,15.56]) features.push({kind:'lantern',face:'front',u:u/f.L,y:1.18});
  return {features,parts,outlineWalls:false,blankFaces:['left','right'],planting:(b.fit.planting??[]).filter(p=>p.kind!=='flower-bed'),
    style:{wallColour:'#f2efe4',roofColour:'#605d57'}};
}

// 3412. Standing seams, projecting masonry sill, paired sash,
// a hose bib and exposed foundation joints on the downhill return.
function duplex(b,g){
  const f=edge(b,2,3),side=edge(b,3,0);
  const features=b.fit.features.map(v=>v.face==='right'&&v.kind==='window'?
    {...v,w:1.36,y:.63,h:1.65,panes:[2,2]}:v);
  for(let i=0;i<12;i++)g.quad(side,.26+i*1.086,-1.33,.024,1.35,.019,'#817b70');
  g.box(side,0,-.08,side.L,.122,.084,.092,'#c7bdaa','CONCRETE');
  g.box(side,4.74,.24,.061,.16,.14,.13,'#857a63','METAL');
  g.box(side,4.69,.381,.154,.035,.125,.079,'#754831','METAL');
  g.box(f,16.46,.69,7.2,.08,.103,.129,'#b9a690','STONE');
  g.quad(f,16.46,-.056,7.12,.739,.049,'#9c6e53','VARIEGATED_BRICK');
  // Stop the cross-gable overhang behind the side gable fascia.
  const parts=b.fit.parts.map((p,i)=>i===2?{...p,c:plan(f,19.39,-4.021),d:6.67}:p);
  const planting=(b.fit.planting??[]).filter(p=>p.u<.5);
  planting.push({kind:'flower-bed',u:.854,w:5.37,depth:1.17,out:.81,clumps:5,bloom:'#bfa375'});
  return {features,parts,planting,style:{roofMaterial:'metal',metalPanelWidth:.41,roofColour:'#919498'}};
}

// 3415. Twin arched entries, pale stucco and a vented cross gable.
// The left vestibule stands well forward of the right one.
function dentistry(b,g){
  const f=edge(b,11,10),plaster='#c9b599';
  g.face([f.p(-.37,3.93,.38),f.p(9.33,3.93,.38),f.p(4.48,6.69,.38)],plaster,'STUCCO',f.n);
  for(const u of [-.37,9.33]){
    g.face([f.p(u,3.92,.55),f.p(4.48,6.71,.55),f.p(4.48,6.71,-5.35),f.p(u,3.92,-5.35)],'#807465','SHINGLE',up);
    g.face([f.p(u,3.92,.55),f.p(4.48,6.71,.55),f.p(4.48,6.55,.55),f.p(u,3.76,.55)],white,'WOOD',f.n);
  }
  g.box(f,4.16,4.81,.64,.68,.422,.082,white,'WOOD');
  for(let i=0;i<7;i++)g.quad(f,4.224,4.88+i*.079,.512,.054,.441,'#9f927e');
  for(const [a,c] of [[9,8],[5,4]]){
    const wall=edge(b,a,c),u=wall.L/2;
    round(g,wall,u,2.29,.852,.047,true);
    for(const s of [-1,1]){
      g.quad(wall,u+(s<0?-.96:.61),.17,.35,1.96,.065,[0,0,.17],'GLASS');
      for(let i=0;i<6;i++)g.box(wall,s<0?.016:wall.L-.329,.066+.593*i,.313,.544,.092,.123,'#dfcdb1','STONE');
    }
  }
  const features=b.fit.features.map(v=>{
    if(v.kind==='window')return {...v,style:'arched',h:2.03,y:.46,panes:[2,1]};
    if(v.kind==='porch')return {...v,postWidth:.392,archRise:.54,roofRise:1.13,roofTieIn:2.97,
      datum:237.74,eave:3.59,gableColour:plaster,gableMaterial:'stucco'};
    return v;
  });
  return {features,noSign:true,style:{roofMaterial:'shingle',wall:'stucco',wallColour:plaster}};
}

// 3419. Drawn tan shades behind cream surrounds and the suite number.
// The west wall in 3416 is completely blank below the continuous gutter.
function offices(b,g){
  const f=edge(b,3,4),side=edge(b,0,1);
  g.box(side,0,3.023,side.L,.153,.486,.516,white,'METAL',{bottom:true});
  for(const u of [.054,side.L-.174])g.box(side,u,-.271,.114,3.37,.135,.156,white,'METAL');
  g.box(side,.084,-.139,side.L-.168,.097,.184,.197,white,'METAL');
  for(const u of [10.46,13.21,17.81,20.96]){
    g.quad(f,u-.419,.704,.838,1.59,.041,'#a88f6f','WOOD');
    for(let i=0;i<10;i++)g.quad(f,u-.417,.766+.152*i,.834,.014,.046,'#705843');
  }
  const features=b.fit.features.filter(v=>v.kind!=='lantern'&&!(v.kind==='downspout'&&v.u===.714))
    .map(v=>v.kind==='window'?{...v,panes:[1,1],frame:white}:v);
  return {features,blankFaces:['left'],planting:[{kind:'shrub',u:.708,w:2.75,h:.64,out:.97,colour:'#465829'}],
    style:{wall:'variegated-brick',wallColour:'#77543f',trim:'#e7dfca'}};
}

// 3418, 3420. Double glass door beneath a broad cream gable. A low
// masonry edge and black rail follow the ramp round the east return.
function health(b,g){
  const f=edge(b,6,7),side=edge(b,3,4);
  const features=b.fit.features.map(v=>{
    if(v.kind==='porch')return {...v,columns:2,postWidth:.465,postColour:'#7d4730',gableMaterial:'siding',
      roofTieIn:6.68,roofRise:2.49};
    if(v.kind==='door'&&v.u<.5)return {...v,double:true,colour:'#b5b6ad',glazedPanel:{sill:.09,tint:.11,stile:.071}};
    if(v.kind==='door')return {...v,glazedPanel:null,colour:white};
    return v;
  });
  for(const u of [1.71,11.51])g.box(f,u,.04,.49,2.53,3.394,.492,'#794837','BRICK',{back:true});
  g.box(f,5.97,2.044,1.731,.411,.063,.072,white,'METAL');
  g.quad(f,6.027,2.105,1.611,.271,.082,[0,0,.145],'GLASS');
  g.label(side,8.1,3.572,5.85,1.103,.081,'HEALTH CENTER',white);
  g.box(side,12.63,-.71,7.86,.818,1.46,1.47,'#bfbab0','CONCRETE');
  for(const y of [.49,1.046])g.box(side,12.63,y,7.86,.048,1.465,.051,charcoal,'METAL',{back:true});
  for(let i=0;i<8;i++)g.box(side,12.63+i*1.113,.101,.051,.98,1.468,.063,charcoal,'METAL',{back:true});
  return {features,noSign:true,blankFaces:['left','right'],
    style:{roofMaterial:'shingle',wall:'variegated-brick',roofColour:'#625a50'}};
}

// 3417. Narrow vertical glass, pale louvers in the gables and a low
// gable along the shorter return. Both entries stay open.
function cornerstone(b,g){
  const f=edge(b,8,7),end=edge(b,9,8),main=edge(b,6,5);
  for(const [wall,u,y,h] of [[end,6.76,3.02,1.45],[main,9.75,5.7,1.96]]){
    g.box(wall,u-.46,y,.92,h,.119,.162,white,'WOOD');
    for(let j=0;j<9;j++)g.quad(wall,u-.367,y+.143+j*(h-.28)/9,.734,.077,.141,'#c0bba9');
  }
  for(const u of [.196,6.53,10.33,16.94,21.15,26.48]){
    g.box(f,u,-.264,.112,2.45,.13,.17,white,'METAL');
    g.box(f,u-.038,-.271,.181,.155,.429,.434,white,'METAL');
  }
  for(const u of [2.15,5.97,9.78,17.63,21.72,25.25]){
    g.box(f,u-.36,-.22,.72,2.36,.072,.087,'#dfd8cb','METAL');
    g.quad(f,u-.29,.28,.58,1.8,.091,[0,0,.138],'GLASS');
  }
  const features=b.fit.features.filter(v=>!(v.kind==='window'&&v.face==='front')).map(v=>{
    // The front wing's eave is 2.6 m above its lawn in 3417, so every opening on it sits low under that line.
    if(v.kind==='window'&&v.face==='left'&&v.u>.7&&v.u<.85)return {...v,y:.28,h:1.5};
    if(v.kind==='porch'&&v.face==='left')return {...v,roofRise:1.14,roofMaterial:'metal',gableColour:white,postWidth:.134};
    if(v.kind==='porch')return {...v,u0:.204,u1:.29,columns:2,roofRise:1,postColour:'#743b2f',gableColour:'#734632'};
    return v;
  });
  // Behind the front wing the sanctuary runs east and west under a much taller roof; its east gable has a white panel (3417).
  const tall=edge(b,11,10);
  g.box(tall,13.3,5.7,3.5,5.7,.4,.44,white,'WOOD');
  g.quad(tall,13.75,8.1,2.6,.5,.42,'#3b3d40');g.quad(tall,14.7,9.1,.7,.7,.42,'#3b3d40');
  const parts=[{c:[113.05,-924],w:36.5,d:19.5,angle:0,ridgeDir:0,type:'gable',eave:3.8,ridge:9.6},
    {c:[136.34,-929],w:27.25,d:13.57,angle:1.571,ridgeDir:1.571,type:'gable',eave:3.55,ridge:6.1},
    {c:[119.8,-892.9],w:33.6,d:27.4,angle:1.571,ridgeDir:1.571,type:'gable',eave:5.6,ridge:13.6}];
  return {features,planting:[],parts,style:{roofColour:'#767470',wallColour:'#7b4734'}};
}

// Match the outlines in the local 256 m ortho tile a_4_3. The street
// views give stall orientation and landscaping, not measured stall widths.
function courts(course,active){
  const road=course.roads?.find(r=>r.id===18570078&&r.width===7&&r.a===97&&r.b===164);
  if(!road||!road.pts?.some(([x,z])=>x===162.5&&z===-967.7))return;
  const source='adam-east',paving=[],entries=[],props=[],cars=[],trees=[];
  const lot=poly=>paving.push({source,poly,material:'concrete',driveable:true,venueLot:true});
  const entry=(street,lip,end)=>entries.push({road:road.id,source,kind:'driveway',apron:true,sections:[street,lip,end]});
  const light=(x,z,heading,view)=>props.push({type:'light',form:'lot',source,x,z,heading,views:[view]});
  const tree=(x,z,h,r)=>trees.push([x,z,h,r,r*.96,r*1.08,32,h*.32,'#546a35']);
  function stalls(f,u,d,count,pitch,blue=0){
    for(let i=0;i<=count;i++){
      const a=u+i*pitch;
      const poly=[plan(f,a,d),plan(f,a+.105,d),plan(f,a+.105,d+5.4),plan(f,a,d+5.4)];
      paving.push({source,poly,material:'stall-paint',colour:i<blue?'#4275ad':'#e6cf94'});
    }
  }
  if(active.has(83)){
    lot([[-14.22,-917.52],[-11.27,-919.19],[-7.29,-912.43],[-5.72,-910.99],
      [1.32,-907.37],[1.13,-904.49],[-8.67,-904.89],[-10.67,-907.39]]);
  }
  if(active.has(49)){
    lot([[103.8,-999.9],[118.8,-1001.7],[125.1,-997.26],[126.8,-994.94],[145.2,-1002.16],
      [155.04,-994.92],[153.8,-984.6],[134.8,-975.39],[127.3,-981.61],[102.9,-981.2]]);
    entry([[99.5,-967.31],[110.55,-967.51]],[[101.8,-973.11],[108.69,-973.25]],[[102.9,-982],[108.78,-982.15]]);
    entry([[152.2,-968.41],[161.93,-968.59]],[[153.31,-973.6],[159.73,-973.76]],[[153.1,-991.31],[159.63,-991.46]]);
    stalls(frame([107.71,-997.38],[126.31,-997.64]),0,0,5,3.12);
  }
  if(active.has(62)){
    const f=edge(active.get(62),3,4);
    lot([[178.75,-1008.1],[196.84,-1003.41],[196.82,-974.82],[230.76,-970.02],
      [231.69,-955.65],[193.14,-966.74],[173.81,-972.77]]);
    entry([[193.41,-961.15],[202.27,-958.73]],[[194.97,-965.37],[201.9,-963.39]],[[195.59,-969.42],[202.67,-967.35]]);
    stalls(f,-1.66,2.21,7,3.34);
    for(const [id,u,colour] of [[94940,3.35,0xe0ded0],[94941,6.69,0xf5f1e9],[94942,16.71,0x43444a]]){
      const [x,z]=plan(f,u,4.86);
      cars.push([id,x,z,Math.atan2(-f.n[0],f.n[2]),'car',colour,'midsize']);
    }
  }
  if(active.has(86)){
    const f=edge(active.get(86),6,7);
    lot([[186.55,-943.7],[193.71,-941.54],[195.12,-948.81],[221.7,-941.28],
      [225.37,-940.09],[225.14,-924.28],[184.41,-935.83]]);
    entry([[184.2,-958.89],[195.94,-955.73]],[[184.59,-955.19],[192.47,-953.13]],[[182.22,-943.58],[191.5,-941.23]]);
    entry([[220.78,-949.19],[230.67,-946.03]],[[220.64,-945.87],[228.06,-943.61]],[[218.96,-939.27],[226.15,-937.22]]);
    stalls(f,-6.41,4.94,3,3.58);
    stalls(f,11.63,4.94,3,3.58,3);
    paving.push({source,material:'kerb',poly:[[195.12,-948.81],[221.7,-941.28],[221.64,-941.07],[195.06,-948.6]]});
    light(193.76,-948.66,.23,3418);
    props.push({type:'place',name:'Livingston County Health Center',source,x:210.94,z:-946.87,heading:.281,views:[3418]});
  }
  if(active.has(88)){
    const f=edge(active.get(88),8,7);
    lot([[96.83,-958.13],[153.52,-959.86],[153.73,-943.74],[96.9,-943.25]]);
    entry([[150.97,-965.37],[163.51,-965.48]],[[153.31,-961.51],[161.91,-961.7]],[[153.22,-938.61],[161.61,-938.74]]);
    stalls(f,3.04,9.11,5,3.42);
    paving.push({source,material:'kerb',poly:[[122.8,-943.94],[152.87,-943.95],[152.87,-943.74],[122.8,-943.73]]});
    light(151.62,-961.25,-1.52,3417);
    tree(131.37,-938.88,5.37,1.93);
    tree(140.22,-938.08,6.21,2.42);
  }
  if(paving.length)course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...paving]};
  if(entries.length)course.frontagePavement=[...(course.frontagePavement??[]),...entries];
  if(props.length)course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),...props];
  if(cars.length){
    const parked=[...course.residentialParking??[],...course.siteParking??[],...course.thirdStreetParking??[]];
    const free=cars.filter(([id,x,z])=>!parked.some(([n,a,c])=>n===id||Math.hypot(a-x,c-z)<5));
    if(free.length)course.siteParking=[...(course.siteParking??[]),...free];
  }
  if(trees.length){
    course.photoTrees=[...(course.photoTrees??[]),...trees.map(t=>[...t.slice(0,4),0])];
    course.treeCrownProfiles=[...(course.treeCrownProfiles??[]),...trees];
  }
}

const sites=new Map([
  [49,[119.5,-1011.9,[3415,3414],dentistry,'hospital',12]],
  [57,[94.8,-994.8,[3412],duplex,'house',4]],
  [62,[199.7,-986.8,[3419,3416],offices,'house',8]],
  [78,[24,-935.3,[3406,612],veranda,'house',4]],
  [83,[15.9,-917.1,[3397,3400],ridge,'house',10]],
  [86,[202.2,-925,[3418,3420],health,'hospital',8]],
  [88,[102.3,-878.8,[3417,3413],cornerstone,'church',16]],
  [117,[-8.5,-837.3,[3392,3395],clipped,'house',6]],
  [61,[36.9,-987.7,[3409,3407,614],bay]],
  [65,[13.4,-976.4,[3404,613,614],shakes]],
  [76,[60.6,-948.7,[3411,611,612],hedge]],
  [77,[-43.8,-944.8,[3402,3398,3403],twin]],
  [89,[-42.5,-905.2,[3396,3398],blue]],
  [121,[-42.7,-828.7,[3393,3395],dormer]],
]);
export function fitAdamGardens(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings?.length)return;
  const active=new Map();
  const buildings=course.buildings.map(b=>{
    const site=sites.get(b.id);
    if(!site||b.kind!==(site[4]??'house')||!b.fit?.streetReference||b.fit.adamGardenViews||
      !b.fit.features?.length||!(b.id===62?b.roofParts:b.fit.parts)?.length||
      b.poly?.[0]?.[0]!==site[0]||b.poly[0][1]!==site[1])return b;
    if(site[5]&&(b.poly.length!==site[5]||!site[2].some(v=>b.fit.streetReference.views?.includes(v))))return b;
    if((b.id===57||b.id===78)&&b.fit.parts?.length!==3)return b;
    const g=group({near:true});
    const {groups=[],style,...detail}=site[3](b,g);
    active.set(b.id,b);
    return {...b,style:style?{...b.style,...style}:b.style,fit:{...b.fit,...detail,adamGardenViews:site[2],
      streetDetails:[...(b.fit.streetDetails??[]),g.data(),...groups]}};
  });
  if(!active.size)return;
  course.buildings=buildings;
  courts(course,active);
}
