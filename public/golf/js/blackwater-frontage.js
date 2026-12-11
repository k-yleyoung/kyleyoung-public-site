import * as THREE from 'three';
import { MAT } from './houses.js';
import { BLACKWATER_DECK, BLACKWATER_ENTRY, BLACKWATER_PORCH } from './blackwater-site.js';
import { blackwaterLettering } from './blackwater-lettering.js';

const rgb = value => new THREE.Color(value).toArray();
const C = Object.fromEntries(Object.entries({
  concrete:0xb3ada0, nosing:0xc7bfb0, metal:0x29282a, tan:0xc6b797, wood:0x975e34,
  darkWood:0x6a4126, eave:0x623b40, roof:0x714047, roofRib:0x623a42, glass:0x3c4e57,
  golden:0xa16f43, light:0xffe6a5, white:0xd1c8ad, lettering:0x312c2a, cream:0xe3d8b7,
}).map(([name,value])=>[name,rgb(value)]));

function box(buf,x0,x1,y0,y1,z0,z1,colour,material=MAT.PLAIN) {
  if(x1<=x0||y1<=y0||z1<=z0) return;
  const pts=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
    [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  for(const face of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2]]) {
    buf.face(face.map(i=>pts[i]),colour,material,[[0,0],[0,y1-y0],[x1-x0+z1-z0,y1-y0],[x1-x0+z1-z0,0]]);
  }
}

function flatFace(buf,at,u0,u1,y0,y1,offset,colour,material=MAT.PLAIN) {
  buf.face([at(u0,y0,offset),at(u1,y0,offset),at(u1,y1,offset),at(u0,y1,offset)],
    colour,material,[[u0,y0],[u1,y0],[u1,y1],[u0,y1]]);
}

function letterSign(buf,text,at,width,height,colour,depth=0) {
  blackwaterLettering(text,width,height,([u,v],[x,y])=>{
    const length=Math.hypot(x-u,y-v), d=height*.030;
    const a=(y-v)*d/length, b=-(x-u)*d/length;
    buf.face([at(u-a,v-b,depth),at(x-a,y-b,depth),at(x+a,y+b,depth),at(u+a,v+b,depth)],colour,MAT.PLAIN);
  });
}

function deck(buf,world,part) {
  const {x0,x1,z0,z1}=part,top=BLACKWATER_DECK;
  const bottom=Math.min(world.terrainHeightAt(x0,z0),world.terrainHeightAt(x1,z0),
    world.terrainHeightAt(x0,z1),world.terrainHeightAt(x1,z1))-.10;
  box(buf,x0,x1,bottom,top,z0,z1,C.concrete,MAT.CONCRETE);
  box(buf,x0-.018,x1+.018,top-.056,top,z0-.018,z1+.018,C.nosing,MAT.CONCRETE);
  for(let z=z0+2.34;z<z1-.02;z+=2.34)
    box(buf,x0+.025,x1-.025,top-.002,top+.001,z-.005,z+.005,C.concrete);
}

function linearRail(buf,ax,az,bx,bz,y0,y1,picket=true) {
  const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
  const at=(t,h,d)=>[ax+dx*t+nx*d,y0+(y1-y0)*t+h,az+dz*t+nz*d];
  if (length<.04) return;
  for(const [h,w] of [[.910,.032],[.080,.018],...(picket?[[.719,.013]]:[])]) {
    for(const sign of [-1,1]) buf.face([at(0,h-w,sign*.018),at(1,h-w,sign*.018),
      at(1,h+w,sign*.018),at(0,h+w,sign*.018)],C.metal);
    buf.face([at(0,h+w,-.018),at(1,h+w,-.018),at(1,h+w,.018),at(0,h+w,.018)],C.metal);
  }
  const count=Math.ceil(length/(picket?.105:1.14));
  for(let i=0;i<=count;i++){
    const t=i/count, p=at(t,0,0), w=i%(Math.max(1,Math.floor(count/6)))===0?.024:.009;
    box(buf,p[0]-w,p[0]+w,p[1]+.061,p[1]+.900,p[2]-w,p[2]+w,C.metal);
  }
}

function concreteSteps(buf) {
  const s=BLACKWATER_PORCH.stair,n=5,delta=(s.z1-s.z0)/n;
  for(let i=0;i<n;i++) {
    const y=s.base+(BLACKWATER_DECK-s.base)*(i+1)/n;
    const front=s.z0+i*delta;
    box(buf,s.x0,s.x1,s.base-.13,y,front,s.z1,C.concrete,MAT.CONCRETE);
    box(buf,s.x0-.020,s.x1+.020,y-.034,y+.002,front-.026,front+.061,C.nosing,MAT.CONCRETE);
  }
  for(const x of [s.x0+.072,s.x1-.069]) linearRail(buf,x,s.z0,x,s.z1,s.base,BLACKWATER_DECK,false);
}

function accessibleRamp(buf) {
  const r=BLACKWATER_PORCH.ramp, y=BLACKWATER_DECK;
  buf.face([[r.x1,y,r.z0],[r.x0,y,r.z0],[r.x0,r.base,r.z1],[r.x1,r.base,r.z1]],C.nosing,MAT.CONCRETE);
  for(const [x,dir] of [[r.x0,-1],[r.x1,1]]) {
    const vertices=[[x,y,r.z0],[x,r.base,r.z1],[x,r.base-.26,r.z1],[x,y-.26,r.z0]];
    buf.face(dir===1?vertices:vertices.reverse(),C.concrete,MAT.CONCRETE);
    linearRail(buf,x,r.z0,x,r.z1,y,r.base);
  }
}

function roof(buf,x0,x1,z0,z1,y,along) {
  const top=(x,z)=>[x,y(x,z),z];
  const under=(x,z)=>[x,y(x,z)-.17,z];
  const corners=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
  buf.face(corners.map(([x,z])=>top(x,z)),C.roof,MAT.METALROOF,
    along==='x'?[[z0,x0],[z1,x0],[z1,x1],[z0,x1]]:[[x0,z0],[x0,z1],[x1,z1],[x1,z0]]);
  buf.face([...corners].reverse().map(([x,z])=>under(x,z)),C.tan,MAT.METAL);
  for(let i=0;i<4;i++){
    const [ax,az]=corners[i], [bx,bz]=corners[(i+1)%4];
    buf.face([top(ax,az),under(ax,az),under(bx,bz),top(bx,bz)],C.eave);
  }
  if(along==='x') {
    for(let z=z0+.22;z<z1;z+=.443) {
      const a=top(x0,z),b=top(x1,z);
      buf.face([[a[0],a[1]+.023,a[2]-.013],[b[0],b[1]+.023,b[2]-.013],
        [b[0],b[1]+.023,b[2]+.013],[a[0],a[1]+.023,a[2]+.013]],C.roofRib);
    }
  } else for(let x=x0+.23;x<x1;x+=.44) {
    const a=top(x,z0),b=top(x,z1);
    buf.face([[a[0]-.013,a[1]+.024,a[2]],[a[0]+.013,a[1]+.024,a[2]],
      [b[0]+.013,b[1]+.024,b[2]],[b[0]-.013,b[1]+.024,b[2]]],C.roofRib);
  }
}

function glassWindow(buf,at,u0,u1,y0,y1,{colour=C.glass,blinds=false,posts=1}={}) {
  flatFace(buf,at,u0-.063,u1+.063,y0-.070,y1+.079,.045,C.wood,MAT.WOOD);
  flatFace(buf,at,u0+.019,u1-.019,y0+.019,y1-.018,.067,colour,MAT.GLASS);
  if (blinds) for(let y=y0+.070;y<y1-.04;y+=.062)
    flatFace(buf,at,u0+.025,u1-.024,y,y+.011,.075,C.darkWood);
  for(const u of [u0,u1]) flatFace(buf,at,u-.047,u+.047,y0,y1,.091,C.golden,MAT.WOOD);
  for(const y of [y0,y1]) flatFace(buf,at,u0,u1,y-.048,y+.048,.094,C.golden,MAT.WOOD);
  for(let i=1;i<posts;i++){
    const u=u0+(u1-u0)*i/posts;
    flatFace(buf,at,u-.026,u+.026,y0,y1,.090,C.darkWood,MAT.WOOD);
  }
}

function northernFace(buf) {
  const at=(x,y,d)=>[x,y,2347.41-(x-265.51)*.017-d];
  for(const x of [268.15,271.95,276.04,279.91,283.97])
    glassWindow(buf,at,x-.67,x+.67,237.58,238.59,{blinds:true,colour:[.025,.019,.15]});
  const centered=(u,v,d)=>at(276.62-u,242.11+v,d);
  letterSign(buf,'BLACKWATER',centered,8.73,.705,C.lettering,.146);
  letterSign(buf,'RESTAURANT & LOUNGE',(u,v,d)=>centered(u,v-.572,d),5.63,.241,C.lettering,.146);
}

function verandaBanner(buf) {
  const at=(u,y,depth)=>[292.25-u,238.57+y,2345.30-depth];
  flatFace(buf,at,-2.00,2.00,-.42,.63,.028,C.metal);
  letterSign(buf,'BLACKWATER',(u,v,d)=>at(u,v+.233,d),3.59,.383,C.cream,.047);
  letterSign(buf,'RESTAURANT & LOUNGE',(u,v,d)=>at(u,v-.057,d),2.33,.124,C.cream,.049);
  for (const x of [-1.91,1.91]) flatFace(buf,at,x-.022,x+.022,.602,.911,.012,C.metal);
}

function easternFace(buf) {
  const at=(z,y,d)=>[286.70+(z-2347.05)*.0166+d,y,z];
  const entry=BLACKWATER_ENTRY[1];
  flatFace(buf,at,entry-1.21,entry+1.55,BLACKWATER_DECK,239.77,.101,C.wood,MAT.WOOD);
  for(let y=BLACKWATER_DECK+.18;y<239.73;y+=.145)
    flatFace(buf,at,entry-1.21,entry+1.55,y,y+.008,.113,C.darkWood);
  const darkOpening=BLACKWATER_DECK+2.24;
  flatFace(buf,at,entry-.661,entry+.661,BLACKWATER_DECK,darkOpening,.129,C.metal);
  flatFace(buf,at,entry-.550,entry+.544,BLACKWATER_DECK+.128,darkOpening-.126,.146,[.04,.045,.33],MAT.GLASS);
  for(const z of [entry-.545,entry+.545]) flatFace(buf,at,z-.026,z+.026,BLACKWATER_DECK,darkOpening,.157,C.metal);
  flatFace(buf,at,entry-.570,entry+.571,237.55,237.612,.161,C.metal);
  flatFace(buf,at,entry+.346,entry+.379,237.45,237.70,.185,C.cream);
  glassWindow(buf,at,entry+.778,entry+1.44,237.60,238.47,{blinds:true,colour:[.014,.02,.19]});
  for(const z of [2357.4,2360.97,2364.23])
    glassWindow(buf,at,z-.87,z+.87,237.30,238.88,{posts:2,colour:[.015,.005,.31]});
  const annex=(z,y,d)=>[290.62+(z-2368.03)*.0164+d,y,z];
  const west=2368.36,east=2379.24,bottom=237.286,top=239.13;
  flatFace(buf,annex,west,east,236.53,top+.142,.150,C.wood,MAT.WOOD);
  for(let y=236.667;y<bottom;y+=.112) flatFace(buf,annex,west,east,y,y+.012,.153,C.darkWood);
  for(const [a,b] of [[2368.58,2371.92],[2372.10,2375.81],[2375.98,2379.11]])
    glassWindow(buf,(u,h,d)=>annex(u,h,d+.14),a,b,bottom,top,{posts:2,colour:[.035,.013,.36]});
  letterSign(buf,'BLACKWATER',(u,v,d)=>annex(2374.01-u,238.32+v,d),2.64,.231,C.cream,.287);
  letterSign(buf,'RESTAURANT & LOUNGE',(u,v,d)=>annex(2374.01-u,238.06+v,d),1.91,.085,C.cream,.287);
}

function roofCupola(buf) {
  const x=278.02,z=2364.14,h=244.56,w=.621;
  box(buf,x-w,x+w,h,h+.985,z-w,z+w,C.tan,MAT.SIDING);
  box(buf,x-w-.026,x+w+.026,h+.025,h+.134,z-w-.026,z+w+.026,C.eave);
  for(const x0 of [x-w-.012,x+w+.012])
    for(let y=h+.201;y<h+.946;y+=.079)
      box(buf,x0-.009,x0+.009,y,y+.020,z-w+.105,z+w-.104,C.tan);
  const corners=[[x-w-.187,h+.98,z-w-.187],[x-w-.187,h+.98,z+w+.187],
    [x+w+.187,h+.98,z+w+.187],[x+w+.187,h+.98,z-w-.187]];
  const peak=[x,h+1.575,z];
  for(let i=0;i<4;i++) buf.face([corners[i],corners[(i+1)%4],peak],C.roof,MAT.METALROOF);
  box(buf,x-.027,x+.027,peak[1]-.05,peak[1]+.262,z-.027,z+.027,C.metal);
  box(buf,x-.159,x+.171,peak[1]+.192,peak[1]+.216,z-.041,z+.042,C.metal);
}

function patioSeats(buf) {
  for(const z of [2370.40,2373.69,2377.13]) {
    const x=294.53,y=BLACKWATER_DECK;
    box(buf,x-.557,x+.557,y+.720,y+.759,z-.326,z+.326,C.white);
    for(const side of [-1,1]){
      box(buf,x+side*.445-.021,x+side*.445+.021,y+.020,y+.723,z-.275,z-.229,C.metal);
      box(buf,x+side*.445-.021,x+side*.445+.021,y+.020,y+.723,z+.229,z+.275,C.metal);
      const u=z+side*.646;
      box(buf,x-.225,x+.225,y+.429,y+.464,u-.216,u+.211,C.white);
      box(buf,x-.220,x+.220,y+.514,y+.870,u+side*.165-.022,u+side*.165+.022,C.white);
      for(const dx of [-.177,.177]) box(buf,x+dx-.016,x+dx+.016,y+.020,y+.455,u-.204,u+.204,C.metal);
    }
  }
}

export function buildBlackwaterFrontage(buf,world,item) {
  if(item.type!=='blackwater-frontage') return;
  const {front,dining,glazed,landing}=BLACKWATER_PORCH, y=BLACKWATER_DECK;
  deck(buf,world,{...front,x1:dining.x0});
  deck(buf,world,dining);
  deck(buf,world,glazed);
  deck(buf,world,{...landing,x0:dining.x1});
  concreteSteps(buf);
  accessibleRamp(buf);

  linearRail(buf,front.x0,front.z0,286.83,front.z0,y,y);
  linearRail(buf,288.96,front.z0,dining.x1,dining.z0,y,y);
  linearRail(buf,front.x0,front.z1,front.x0,front.z0,y,y);
  linearRail(buf,dining.x1,dining.z0,dining.x1,landing.z0,y,y);
  linearRail(buf,dining.x1,landing.z1,dining.x1,glazed.z1,y,y);
  linearRail(buf,dining.x1,glazed.z1,glazed.x0,glazed.z1,y,y);
  linearRail(buf,dining.x1,landing.z0,landing.x1,landing.z0,y,y);
  linearRail(buf,landing.x1,landing.z0,landing.x1,landing.z1,y,y);

  const frontRoof=(x,z)=>239.43+(z-2344.92)*.25;
  roof(buf,264.90,286.78,2344.87,2347.73,frontRoof,'z');
  for(const x of [265.37,268.69,272.02,275.34,278.67,282.0,285.33]) {
    box(buf,x-.079,x+.079,y,frontRoof(x,2345.34)-.097,2345.28,2345.43,C.wood,MAT.WOOD);
  }
  const terraceRoof=(x)=>240.388-(x-286.38)*.0895;
  roof(buf,286.37,297.52,2344.86,2367.68,terraceRoof,'x');
  for(const z of [2345.37,2349.66,2354.45,2358.72,2363.0,2367.14]) {
    box(buf,296.86,297.025,y,terraceRoof(296.94)-.123,z-.079,z+.070,C.wood,MAT.WOOD);
    box(buf,296.83,297.052,y+.016,y+.183,z-.104,z+.100,C.darkWood);
  }
  for(const x of [287.93,292.37]) box(buf,x-.076,x+.076,y,terraceRoof(x)-.117,2345.30,2345.45,C.wood,MAT.WOOD);
  const annexRoof=(x)=>239.77-(x-290.55)*.139;
  roof(buf,290.48,291.26,2367.65,2379.87,annexRoof,'x');
  for(const x of [288.90,292.46,296.21]) for(let z=2346.18;z<2367;z+=.64) {
    const h=terraceRoof(x)-.197;
    box(buf,x-.019,x+.019,h-.036,h,z-.021,z+.021,C.light);
  }
  northernFace(buf);
  verandaBanner(buf);
  easternFace(buf);
  roofCupola(buf);
  patioSeats(buf);
}
