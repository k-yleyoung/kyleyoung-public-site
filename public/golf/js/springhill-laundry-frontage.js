import * as THREE from 'three';
import { LAUNDRY_PLAN as p, laundryPoint } from './springhill-laundry-site.js';

const rgb = hex => new THREE.Color(hex).toArray();
const colour = Object.fromEntries(Object.entries({
  block:0xc4b99c, northBlock:0xc7bca3, foundation:0xa09884, concrete:0xb7ac96,
  roof:0xad5c5d, fascia:0x77484b, rib:0xb66a69, gable:0xa6585a, metal:0x383236,
  caulk:0x302e2c, aluminum:0xc9c3b4, soffit:0xd9cdb1, tube:0xffe8ab,
  sign:0xe7d9bc, signEdge:0x9c8c71, signRed:0x9d3f45, seat:0x814750, post:0xc1af76,
}).map(([name,hex])=>[name,rgb(hex)]));

function at(u,y,v) {
  const [x,z]=laundryPoint(u,v);
  return [x,y,z];
}

const east = (v,y,depth=0) => at(p.east+depth,y,v);
const north = (u,y,depth=0) => at(u,y,-depth);
const coveredY = 238.72;
const approachPosts = [[12.80, .19, .756], [13.83, -.47, .782]];

function panel(buf,face,a,b,y0,y1,depth,tint,material,{shadow=null,unit=false,reverse=true}={}) {
  if(b-a<.001 || y1-y0<.001) return;
  const points=[face(a,y0,depth),face(b,y0,depth),face(b,y1,depth),face(a,y1,depth)];
  const w=unit?1:b-a,h=unit?1:y1-y0;
  const uv=[[0,0],[w,0],[w,h],[0,h]];
  buf.face(reverse?points.reverse():points,tint,material,reverse?uv.reverse():uv,shadow);
}

function block(buf,paint,u0,u1,y0,y1,v0,v1,material) {
  const points=[at(u0,y0,v0),at(u1,y0,v0),at(u1,y1,v0),at(u0,y1,v0),
    at(u0,y0,v1),at(u1,y0,v1),at(u1,y1,v1),at(u0,y1,v1)];
  for (const corners of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2]]) {
    const w=u1-u0+v1-v0,h=y1-y0;
    buf.face(corners.map(i=>points[i]),paint,material,[[0,0],[w,0],[w,h],[0,h]]);
  }
}

function roofHeight(u) {
  return u<=p.ridge
    ? p.highEave+(p.peak-p.highEave)*(u+.23)/(p.ridge+.23)
    : p.lowEave+(p.peak-p.lowEave)*(p.cover-u)/(p.cover-p.ridge);
}

function roof(buf,mat,near) {
  const northEdge=-.19,southEdge=p.south+.20,westEdge=-.23,eastEdge=p.cover;
  for (const [left,right] of [[westEdge,p.ridge],[p.ridge,eastEdge]]) {
    const low=roofHeight(left),high=roofHeight(right);
    const diff=Math.hypot(right-left,high-low);
    buf.face([at(left,low,northEdge),at(left,low,southEdge),at(right,high,southEdge),at(right,high,northEdge)],
      colour.roof,mat.METALROOF,[[0,0],[p.south+.39,0],[p.south+.39,diff],[0,diff]]);
  }
  for (const u of [westEdge,eastEdge]) {
    const top=roofHeight(u);
    block(buf,colour.fascia,u-.035,u+.036,top-.114,top+.015,northEdge,southEdge,mat.PLAIN);
  }
  const gableBase=p.wall-.061;
  for (const [v,reverse] of [[northEdge,true],[southEdge,false]]) {
    for (const [left,right] of [[westEdge,p.ridge],[p.ridge,eastEdge]]) {
      const points=[at(left,gableBase,v),at(right,gableBase,v),at(right,roofHeight(right),v),at(left,roofHeight(left),v)];
      const uv=[[left,0],[right,0],[right,roofHeight(right)-gableBase],[left,roofHeight(left)-gableBase]];
      buf.face(reverse?points.reverse():points,colour.gable,mat.METAL,reverse?uv.reverse():uv);
      const slope=[[left,roofHeight(left)],[right,roofHeight(right)]];
      const face=[at(slope[0][0],slope[0][1]+.037,v),at(slope[1][0],slope[1][1]+.037,v),
        at(slope[1][0],slope[1][1]-.043,v),at(slope[0][0],slope[0][1]-.043,v)];
      buf.face(reverse?face:face.reverse(),colour.fascia,mat.PLAIN);
    }
  }
  if (!near) return;
  const rim=[[p.ridge-.117,roofHeight(p.ridge-.117)+.027],[p.ridge,p.peak+.038],[p.ridge+.108,roofHeight(p.ridge+.108)+.031]];
  for(let i=1;i<rim.length;i++) {
    const [a,ha]=rim[i-1], [b,hb]=rim[i];
    buf.face([at(a,ha,northEdge-.018),at(a,ha,southEdge+.025),at(b,hb,southEdge+.025),at(b,hb,northEdge-.018)],
      colour.fascia,mat.METALROOF,[[0,0],[p.south,0],[p.south,.14],[0,.14]]);
  }
  const seam=eastEdge-.79, edgeA=seam-.029, edgeB=seam+.046;
  // The lap flashing sits above the short apron along the exposed east edge.
  buf.face([at(edgeA,roofHeight(edgeA)+.029,northEdge+.15),
    at(edgeA,roofHeight(edgeA)+.029,southEdge-.054),
    at(edgeB,roofHeight(edgeB)+.023,southEdge-.054),
    at(edgeB,roofHeight(edgeB)+.023,northEdge+.15)],colour.fascia,mat.METALROOF);
  if(!near) return;
  for (let v=northEdge+.12;v<southEdge-.03;v+=.213) {
    for (const [u0,u1] of [[westEdge+.04,p.ridge-.13],[p.ridge+.13,eastEdge-.03]]) {
      const y0=roofHeight(u0)+.018,y1=roofHeight(u1)+.018;
      buf.face([at(u0,y0,v-.008),at(u0,y0,v+.008),at(u1,y1,v+.008),at(u1,y1,v-.008)],colour.rib,mat.PLAIN);
    }
  }
  for(let u=.037;u<eastEdge-.024;u+=.187) {
    block(buf,colour.rib,u-.012,u+.012,gableBase+.025,roofHeight(u)-.031,northEdge-.021,northEdge+.001,mat.PLAIN);
  }
  for(const [u,v,h] of [[8.51,13.37,.353],[8.70,12.58,.410],[7.77,14.50,.242]]) {
    const y=roofHeight(u);
    block(buf,colour.aluminum,u-.061,u+.061,y-.005,y+h,v-.061,v+.061,mat.METAL);
    block(buf,colour.fascia,u-.084,u+.084,y+h,y+h+.030,v-.084,v+.084,mat.PLAIN);
  }
}

function masonry(buf,ground,mat) {
  const lo=Math.min(p.floor-.26,...[[0,0],[0,p.south],[p.east,0],[p.east,p.south]]
    .map(([u,v])=>ground(...laundryPoint(u,v))-.10));
  const south = (u,y,depth=0) => at(u,y,p.south+depth);
  const west = (v,y,depth=0) => at(-depth,y,v);
  const walls=[[north,p.east,true],[west,p.south,false],[south,p.east,false],[east,p.south,true]];
  for(const [face,span,reverse] of walls) {
    const shadow=face===east?coveredY:null, tint=face===north?colour.northBlock:colour.block;
    panel(buf,face,0,span,lo,p.floor+.092,0,colour.foundation,mat.WEATHERED_CONCRETE,{reverse,shadow});
    panel(buf,face,0,span,p.floor+.091,p.wall,0,tint,mat.BLOCK,{reverse,shadow});
  }
}

function windows(buf,mat,face,a,b,lo,hi,count,trim,shadow=null) {
  const onEast=face===east;
  const opts={shadow};
  panel(buf,face,a-.042,b+.042,lo-.04,hi+.04,.028,trim,mat.PLAIN,opts);
  const pane=(b-a)/count;
  for (let i=0;i<count;i++) {
    const x=a+i*pane;
    const frameWidth=onEast?.048:.029;
    panel(buf,face,x+frameWidth,x+pane-frameWidth,lo+.052,hi-.052,.053,[0,0,.33+i*.055],mat.GLASS,
      {unit:true,shadow});
    if(onEast) {
      panel(buf,face,x-.001,x+.024,lo+.018,hi-.019,.076,trim,mat.PLAIN,opts);
      panel(buf,face,x+.013,x+pane-.018,lo+.016,lo+.040,.075,colour.caulk,mat.PLAIN,opts);
    }
  }
  for(const y of [lo,hi-.045]) panel(buf,face,a,b,y,y+.044,.069,trim,mat.PLAIN,opts);
  if(!onEast) panel(buf,face,a-.077,b+.078,lo-.055,lo-.014,.104,trim,mat.PLAIN,opts);
}

function storefront(buf,mat,near) {
  const ground=p.floor, lo=ground+.884, hi=ground+1.972;
  windows(buf,mat,east,1.15,4.80,lo,hi,4,colour.caulk,coveredY);
  windows(buf,mat,east,7.72,11.20,lo,hi,4,colour.caulk,coveredY);
  for (const centre of [3.22,7.70]) windows(buf,mat,north,centre-.640,centre+.64,
    ground+.869,ground+2.097,2,colour.aluminum);
  const low=ground+.012, high=ground+2.112, left=p.door-.873, right=p.door+.873;
  const opts={shadow:coveredY};
  panel(buf,east,left-.057,right+.055,low-.013,high+.039,.040,colour.caulk,mat.PLAIN,opts);
  for (const [a,b] of [[left,p.door],[p.door,right]]) {
    panel(buf,east,a+.073,b-.067,low+.149,high-.087,.057,[0,0,.39],mat.GLASS,{unit:true,shadow:coveredY});
    panel(buf,east,a+.053,b-.053,low+.043,low+.144,.073,colour.metal,mat.PLAIN,opts);
    if(near) {
      const hand=a===left?b-.117:a+.114;
      panel(buf,east,hand-.019,hand+.018,low+.847,low+1.162,.138,colour.aluminum,mat.PLAIN,opts);
      for(const h of [low+.850,low+1.158]) panel(buf,east,hand-.037,hand+.037,h-.013,h+.013,.105,colour.aluminum,mat.PLAIN,opts);
    }
  }
  panel(buf,east,left-.050,right+.052,low+.001,low+.041,.075,colour.aluminum,mat.PLAIN,opts);
  if (near) {
    const notice = low+1.32;
    panel(buf,east,left+.21,left+.53,notice-.24,notice+.018,.063,colour.sign,mat.PLAIN,opts);
    for (let i=0;i<5;i++) {
      const h=notice-.038-i*.033;
      panel(buf,east,left+.235,left+.467+((i%3)-1)*.025,h-.006,h+.006,.067,colour.metal,mat.PLAIN,opts);
    }
  }
}

const tallLetters={
  E:[[[.18,0],[.18,1],[.89,1]], [[.18,.52],[.77,.52]], [[.18,0],[.88,0]]],
  Z:[[[.16,1],[.87,1],[.16,0],[.92,0]]],
  D:[[[.14,0],[.14,1],[.47,1],[.72,.91],[.87,.71],[.91,.47],[.85,.22],[.68,.057],[.46,0],[.14,0]]],
  o:[[[.46,0],[.20,.043],[.11,.211],[.14,.407],[.30,.545],[.54,.586],[.78,.516],[.88,.33],[.827,.132],[.67,.02],[.46,0]]],
  '-':[[[.21,.49],[.76,.49]]],
  L:[[[.76,.91],[.59,.95],[.43,.83],[.37,.64],[.26,.21],[.13,.05],[.039,.13],[.10,.27],[.27,.24],[.65,.046],[.84,.106],[.97,.233]]],
  a:[[[.74,.50],[.59,.62],[.35,.57],[.18,.42],[.09,.23],[.18,.066],[.36,.059],[.57,.17],[.74,.50],[.63,.185],[.68,.070],[.83,.077],[.94,.21]]],
  u:[[[.17,.58],[.089,.291],[.084,.128],[.19,.052],[.4,.073],[.58,.231],[.72,.57],[.63,.176],[.68,.064],[.81,.085],[.95,.21]]],
  n:[[[.094,.498],[.26,.619],[.32,.51],[.17,.108],[.39,.48],[.61,.60],[.77,.546],[.76,.367],[.66,.147],[.74,.056],[.92,.16]]],
  d:[[[.71,.52],[.62,.61],[.40,.61],[.19,.479],[.11,.245],[.20,.087],[.40,.061],[.61,.206],[.79,.658],[.91,1],[.72,.351],[.66,.153],[.72,.049],[.91,.151]]],
  r:[[[.111,.496],[.272,.587],[.329,.512],[.226,.179],[.42,.51],[.58,.59],[.68,.52],[.61,.397],[.75,.293],[.92,.35]]],
  y:[[[.16,.58],[.108,.27],[.151,.13],[.306,.085],[.47,.18],[.65,.51],[.53,.015],[.36,-.239],[.177,-.334],[.086,-.25],[.147,-.106],[.41,-.069],[.69,.061],[.87,.22]]],
};

function signStroke(buf,mat,a,b,stroke) {
  const dv=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dv,dy);
  if(length<.001) return;
  const u=dy/length*stroke/2,y=-dv/length*stroke/2;
  buf.face([east(a[0]+u,a[1]+y,.071),east(a[0]-u,a[1]-y,.071),
    east(b[0]-u,b[1]-y,.071),east(b[0]+u,b[1]+y,.071)],colour.signRed,mat.PLAIN,undefined,coveredY);
}

function facadeSign(buf,mat) {
  const z=12.47,y=237.984,width=1.43,height=1.106,opts={shadow:coveredY};
  panel(buf,east,z-width/2-.019,z+width/2+.019,y-height/2-.017,y+height/2+.019,.042,colour.signEdge,mat.PLAIN,opts);
  panel(buf,east,z-width/2,z+width/2,y-height/2,y+height/2,.064,colour.sign,mat.PLAIN,opts);
  for(const [text,dy,w,h,stroke] of [['E-Z Do',.129,1.113,.239,.029],['Laundry',-.324,1.231,.245,.021]]) {
    const step=w/text.length;
    for(const [i,letter] of [...text].entries()) for(const path of tallLetters[letter]??[]) {
      const point=([u,v])=>[z+w/2-(u+i)*step,y+dy+v*h];
      for(let j=1;j<path.length;j++) signStroke(buf,mat,point(path[j-1]),point(path[j]),stroke);
    }
  }
  for(let i=0;i<30;i++) {
    const pt=j=>[z+.573*Math.cos(j*Math.PI/15),y+.214+.213*Math.sin(j*Math.PI/15)];
    signStroke(buf,mat,pt(i),pt(i+1),.012);
  }
}

function slab(buf,mat,ground) {
  const west=p.east-.014,eastEdge=p.east+1.89;
  const v0=-.008,v1=p.south, y0=p.floor, y1=p.floor+.01;
  buf.face([at(west,y0,v0),at(west,y1,v1),at(eastEdge,y1,v1),at(eastEdge,y0,v0)],colour.concrete,
    mat.WALK_SLAB,[[0,0],[0,v1],[eastEdge-west,v1],[eastEdge-west,0]]);
  const foot0=ground(...laundryPoint(eastEdge,0))-.014;
  const foot1=ground(...laundryPoint(eastEdge,v1))-.014;
  buf.face([at(eastEdge,y0,0),at(eastEdge,y1,v1),at(eastEdge,foot1,v1),at(eastEdge,foot0,0)],
    colour.foundation,mat.WEATHERED_CONCRETE,[[0,0],[v1,0],[v1,.21],[0,.21]]);
  for(const v of [0,v1]) {
    const face=(u,y,depth)=>at(u,y,v+depth);
    panel(buf,face,west,eastEdge,ground(...laundryPoint(eastEdge,v))-.008,v===0?y0:y1,0,
      colour.foundation,mat.WEATHERED_CONCRETE,{reverse:v===0});
  }
}

function coveredStorefront(buf,mat,near) {
  const edge=p.cover, high=238.839, low=238.739;
  buf.face([at(p.east-.037,high,-.19),at(edge+.007,low,-.19),at(edge+.007,low,p.south+.20),
    at(p.east-.037,high,p.south+.20)],colour.soffit,mat.SIDING,[[0,0],[0,2.48],[16.4,2.48],[16.4,0]]);
  block(buf,colour.soffit,edge-.10,edge+.052,low-.014,p.lowEave-.010,-.20,p.south+.212,mat.METAL);
  block(buf,colour.aluminum,edge+.027,edge+.093,low+.071,p.lowEave+.028,-.232,p.south+.24,mat.PLAIN);
  const v=-.041,wall=p.east+.078;
  block(buf,colour.aluminum,wall,edge+.039,low+.065,low+.126,v-.037,v+.043,mat.PLAIN);
  block(buf,colour.aluminum,wall-.021,wall+.056,p.floor+.026,low+.084,v-.039,v+.047,mat.METAL);
  if (!near) return;
  for(const z of [4.49,7.67,10.72,13.77]) {
    block(buf,colour.soffit,p.east+.69,p.east+.824,238.773,238.832,z-.416,z+.421,mat.PLAIN);
    buf.face([at(p.east+.708,238.769,z-.386),at(p.east+.825,238.769,z-.386),
      at(p.east+.825,238.769,z+.389),at(p.east+.708,238.769,z+.389)],colour.tube,mat.PLAIN);
  }
  for(let i=0;i<4;i++) {
    const z=12.61+i*.535, y=p.floor;
    block(buf,colour.seat,p.east+.244,p.east+.684,y+.437,y+.510,z-.239,z+.235,mat.PLAIN);
    buf.face([at(p.east+.245,y+.483,z+.215),at(p.east+.245,y+.483,z-.215),
      at(p.east+.203,y+.892,z-.215),at(p.east+.203,y+.892,z+.215)],colour.seat,mat.PLAIN);
    for(const dz of [-.203,.203]) {
      block(buf,colour.metal,p.east+.238,p.east+.268,y+.020,y+.881,z+dz-.013,z+dz+.013,mat.PLAIN);
      block(buf,colour.metal,p.east+.650,p.east+.679,y+.019,y+.646,z+dz-.015,z+dz+.015,mat.PLAIN);
      block(buf,colour.metal,p.east+.244,p.east+.669,y+.646,y+.667,z+dz-.011,z+dz+.011,mat.PLAIN);
    }
  }
}

export function buildSpringhillLaundry(buf,building,{ground,lod,style,mat}) {
  const start=buf.pos.length, tris=buf.triangles, near=lod==='near';
  masonry(buf,ground,mat);
  roof(buf,mat,near);
  slab(buf,mat,ground);
  if (near) {
    coveredStorefront(buf,mat,true);
    storefront(buf,mat,true);
    facadeSign(buf,mat);
    for(const [u,v,height] of approachPosts) {
      const y=ground(...laundryPoint(u,v));
      block(buf,colour.post,u-.044,u+.044,y-.025,y+height,v-.047,v+.047,mat.WEATHERED_CONCRETE);
      block(buf,colour.aluminum,u-.047,u+.046,y+height,y+height+.024,v-.050,v+.05,mat.PLAIN);
    }
  } else {
    panel(buf,east,p.door-.88,p.door+.88,p.floor+.06,p.floor+2.13,.04,[.2,.2,.42],mat.GLASS);
    for (const u of [3.22,7.70]) {
      panel(buf,north,u-.68,u+.68,p.floor+.84,p.floor+1.93,.034,[.2,.2,.40],mat.GLASS);
    }
    block(buf,colour.fascia,p.cover-.092,p.cover+.052,238.74,p.lowEave-.01,-.20,p.south+.20,mat.METAL);
  }
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=start;i<buf.pos.length;i++) {
    const axis=(i-start)%3;
    bounds[axis]=Math.min(bounds[axis],buf.pos[i]);
    bounds[axis+3]=Math.max(bounds[axis+3],buf.pos[i]);
  }
  const outerEdge = near ? Math.max(p.cover, ...approachPosts.map(([u]) => u)) : p.cover;
  return {triangles:buf.triangles-tris,bounds,style:style??building.style,signs:[],warnings:[],floor:p.floor,
    eave:p.wall-p.floor,ridge:p.peak-p.floor,allowance:outerEdge-p.east+.08};
}
