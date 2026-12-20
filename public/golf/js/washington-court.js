// June 2026 Street References 3848–49 and 3853. The 2023 ortho still
// shows the previous open lot. Approximate the newer frontage relative
// to the two existing service roads. Back and canopy depth are estimates.
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { frame, group, rect } from './north-washington-fronts.js';

const branch=890006501,cover=890006502;
const sandstone='#d7c5a6', trim='#453f36', roof='#464647',stone='#908671',pane=[0,0,.21],silver='#cccaca';
const dark='#252727',cream='#efe3c9';
const base=[201,-704];
const span=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];

function panes(g,f,u,y,w,h,count,entry=false){
  g.box(f,u,y,w,h,.077,.102,dark,'METAL');
  const d=(w-.09)/count;
  for(let j=0;j<count;j++){
    const a=u+.09+j*d;
    g.quad(f,a,y+.13,d-.09,h-.24,.087,pane,'GLASS');
    if(entry){
      g.quad(f,a,y+.14,d-.09,.23,.097,trim);
      g.box(f,j===0?a+d-.23:a+.08,y+.85,.042,.59,.15,.075,silver,'METAL');
      g.quad(f,a,y+2.15,d-.09,.065,.097,dark);
    }
  }
}

function building(footprint){
  const shell=group(),near=group({near:true});
  const f=frame([201,-694],[201,-714]);
  const fronts=[f,frame([201,-714],[180,-714]),frame([180,-714],[180,-694]),frame([180,-694],[201,-694])];
  shell.walls(footprint,-1.16,4.24,sandstone,'STUCCO');
  shell.hip(179.11,-714.89,201.89,-693.11,4.21,8.16,roof,'SHINGLE',trim);
  for(const side of fronts){
    near.box(side,-.06,-1.12,side.L+.12,2.08,.061,.085,stone,'STONE');
    near.box(side,-.09,.96,side.L+.18,.083,.113,.135,'#beb398','BLOCK');
    near.box(side,-.89,4.04,side.L+1.78,.21,.89,.94,trim,'METAL',{bottom:true});
    for(const u of [.19,side.L-.32])near.box(side,u,-.19,.14,4.32,.148,.173,trim,'METAL');
  }
  for(const u of [1.07,6.07,16.54])panes(near,f,u,1.11,2.49,2.11,2);
  for(const side of fronts.slice(1))for(const u of [2,8.04,14.48])panes(near,side,u,1.21,2.67,1.84,2);
  // A full-height sidelight, a pair of glazed doors and a gabled surround.
  panes(near,f,10.48,0,.99,3.49,1);
  panes(near,f,11.78,0,3.84,3.49,2,true);
  for(const u of [11.41,15.57]){
    near.box(f,u,-.33,.32,4.45,.91,.99,sandstone,'STUCCO');
    near.box(f,u,-.34,.32,1.34,.96,1,stone,'STONE');
  }
  near.face([f.p(10.67,4,.93),f.p(16.66,4,.93),f.p(13.66,5.91,.93)],sandstone,'STUCCO');
  near.box(f,10.67,3.64,5.99,.42,.93,.99,sandstone,'STUCCO',{bottom:true});
  near.label(f,12.38,4.12,2.53,.47,.968,'BTC BANK','#433c34');
  for(const u of [10.39,16.94]){
    near.face([f.p(u,3.93,1.18),f.p(13.66,6.1,1.18),f.p(13.66,6.1,-4.93),f.p(u,3.93,-4.93)],roof,'SHINGLE',[0,1,0]);
    near.face([f.p(u,3.93,1.18),f.p(13.66,6.1,1.18),f.p(13.66,5.89,1.18),f.p(u,3.72,1.18)],trim,'METAL',f.n);
  }
  // The raised lantern is visible above the tree line from both approaches.
  shell.prism(span(188.1,-706.43,192.9,-701.57),7.06,8.6,sandstone,'STUCCO');
  shell.hip(187.63,-706.88,193.38,-701.12,8.6,9.32,roof,'SHINGLE');
  shell.walls(span(189.17,-705.33,191.83,-702.67),9.02,10.15,trim,'METAL');
  shell.hip(188.74,-705.76,192.26,-702.24,10.15,11.01,roof,'SHINGLE');
  const head=frame([192.9,-701.57],[192.9,-706.43]);
  near.label(head,.58,7.69,3.71,.68,.016,'BTC BANK','#473b2c');
  for(const face of [frame([191.83,-702.67],[191.83,-705.33]),frame([189.17,-702.67],[191.83,-702.67]),
    frame([191.83,-705.33],[189.17,-705.33]),frame([189.17,-705.33],[189.17,-702.67])]){
    for(let i=0;i<3;i++)near.quad(face,.13+.84*i,9.21,.72,.81,.018,sandstone);
  }
  return [shell.data(),near.data()];
}

function driveThrough(){
  const shell=group(),near=group({near:true});
  shell.hip(180.61,-695.72,200.38,-681.71,4.23,6.84,roof,'SHINGLE',sandstone);
  for(const x of [182.23,198.75]){
    shell.post(x,-683.55,.72,-.52,4.27,sandstone,'STUCCO',false);
    near.post(x,-683.55,.81,-.62,1.02,stone,'STONE');
    near.post(x,-683.55,.89,3.73,4.22,trim,'BLOCK');
  }
  for(const z of [-683.55,-688.91]){
    near.prism(rect([190.54,z],2.4,.51),-.36,.21,'#b1aba0','CONCRETE');
    near.prism(rect([190.47,z],.59,.4),.21,1.68,sandstone,'METAL');
    near.prism(rect([190.47,z],.626,.431),1.61,1.73,trim,'METAL');
    for(const s of [-1,1])near.post(190.54+s*1.98,z,.151,.207,1.21,dark,'METAL');
  }
  for(const x of [184,191,197])for(const z of [-691.46,-686.28])
    near.slab(rect([x,z],.41,.23),4.214,cream,'PORCH_LAMP',[0,-1,0]);
  return [shell.data(),near.data()];
}

function flag(x,z,index){
  const g=group({near:true,at:[x,z]}),height=index===1?9.68:8.92;
  g.post(x,z,.089,-.24,height,silver,'METAL').post(x,z,.148,height,height+.154,'#ccb887','METAL');
  const stripes=index===1?13:index===0?3:1;
  function strip(t0,t1,v0,v1,c){
    const p=(t,v)=>[x+Math.sin(t*8)*.13-.71*t,height-.13-t*.6-1.11*v+.11*Math.sin(t*6),z-1.99*t];
    g.face([p(t0,v0),p(t0,v1),p(t1,v1),p(t1,v0)],c);
    g.face([p(t0,v0),p(t1,v0),p(t1,v1),p(t0,v1)],c);
  }
  for(let j=0;j<5;j++)for(let i=0;i<stripes;i++){
    const c=index===2||index===1&&j<2&&i<7?'#2b3a5f':index===0&&i===2?'#305282':i%2?cream:'#a63833';
    strip(j/5,(j+1)/5,i/stripes,(i+1)/stripes,c);
  }
  return g.data();
}

// Narrow blue freestanding kiosk on the raised island in 3853.
function kiosk(){
  const g=group({near:true,at:[215,-678.2]});
  const face=frame([215.82,-677.21],[215.82,-679.19]);
  g.prism(rect([215,-678.2],.82,.99),-.12,2.19,'#203f65','METAL');
  g.prism(rect([215,-678.2],1.16,1.28),2.19,2.32,cream,'METAL',{bottom:true});
  g.quad(face,.015,.95,1.02,.38,.016,'#517ca2','METAL');
  g.box(frame([214.18,-677.21],[215.82,-677.21]),.21,.09,1.17,1.77,.06,.08,silver,'METAL');
  g.post(216.07,-678.21,.075,-.1,2.16,silver,'METAL');
  return g.data();
}

// The brick entrance board belongs to the residential lane just north of
// the branch. Its top is between the masonry posts in views 3848 and 3849.
function sign(){
  const g=group({near:true,at:[223,-769.4]}),f=frame([223,-767.47],[223,-771.33]);
  for(const z of [-767.47,-771.33]){
    g.post(223,z,.41,-.3,2.28,'#9a5945','BRICK');
    g.post(223,z,.49,2.28,2.43,'#e5decb','BLOCK');
  }
  g.box(f,.17,.26,3.52,1.28,.097,.18,'#eadcc4','STUCCO',{bottom:true,back:true});
  g.label(f,.29,.77,3.28,.545,.115,'TIMBER VILLA','#57392e');
  return g.data();
}

export function fitWashingtonCourt(course){
  if(!hasChillicotheCivicMap(course)||!course.buildings)return;
  const timber=course.buildings.find(b=>b.id===149&&b.name==='Timber Villas'&&b.poly?.[0]?.[0]===86.9);
  const access=course.roads?.find(r=>r.id===749342678&&r.b===215&&r.pts.at(-1)[1]===-689.1);
  const front=course.buildings.find(b=>b.id===branch&&b.kind==='commercial'&&b.poly?.[0]?.[0]===180&&b.poly[0][1]===-714);
  const lane=course.buildings.find(b=>b.id===cover&&b.kind==='carport'&&b.poly?.[0]?.[0]===181&&b.poly[0][1]===-694);
  if(!timber||!access||!front||!lane||front.industrialSite||lane.industrialSite)return;
  const reference={street:'North Washington Street',camera:[241.83,-684.2],views:[3853,3849,3856]};
  const site=(model,groups)=>({model,district:'street-view',floorAt:base,step:.117,groups});
  const solids=[[215,-678.2,.82,.99],[223,-769.4, .187,2.07],[205,-716,.086,.086],[205,-713,.086,.086],[205,-710,.086,.086]];
  course.buildings=course.buildings.map(b=>{
    if(b===front)return {...b,fit:{...b.fit,streetReference:reference,noSign:true},
      venueSolids:solids.map(([x,z,w,h])=>({id:branch,poly:rect([x,z],w,h)})),
      industrialSite:site('north-washington-branch',[...building(b.poly),kiosk(),flag(205,-716,0),flag(205,-713,1),flag(205,-710,2),sign()])};
    if(b===lane)return {...b,fit:{...b.fit,highwayReference:reference},industrialSite:site('washington-canopy',driveThrough())};
    return b;
  });
  // These are exact pre-construction returns inside the new paved area.
  const removed=[[200.5,-671.5,18.87,6],[200.5,-665.5,19.36,5],[205.5,-669.5,17.23,5],
    [198.5,-679.5,14.29,5],[226.5,-674.5,11.77,2],[226.5,-680.5,12.96,2],[224.5,-689.5,11.57,2]];
  course.photoTreeExclusions=[...(course.photoTreeExclusions??[]),...removed];
  const pavement=[];
  const add=(poly,material='concrete',colour='#b7b1a7')=>pavement.push({source:'washington-branch',poly,material,colour,
    driveable:material==='concrete',venueLot:material==='concrete'?'washington-branch':undefined});
  add([[172,-713.54],[201.12,-715.75],[204.28,-710.04],[215.7,-709.31],[234,-696.6],[234,-683],
    [221.2,-682.81],[221.2,-674],[216,-671.4],[198,-672.15],[191,-677.95],[181.7,-677.83],[172,-683.7]]);
  add([[209.6,-679.51],[217.28,-679.51],[217.76,-679.03],[217.76,-677.32],
    [217.28,-676.84],[209.6,-676.84],[209.12,-677.32],[209.12,-679.03]],'kerb','#a39e93');
  for(let i=0;i<6;i++)add(rect([205.21,-705.98+i*3.01],2.74,.068),'stall-paint','#faf6e6');
  course.features={...course.features,surveyedPavement:[...(course.features?.surveyedPavement??[]),...pavement]};
  course.frontagePavement=[...(course.frontagePavement??[]),{road:550181770,kind:'driveway',apron:true,
    sections:[[[234.32,-696.58],[234.06,-683.04]],[[230.25,-694.55],[230.08,-684.8]]]}];
  course.surveyedStreetProps=[...(course.surveyedStreetProps??[]),
    {type:'light',x:216.7,z:-671.04,heading:1.57,form:'lot',source:'washington-branch',views:[3853]}];
}
