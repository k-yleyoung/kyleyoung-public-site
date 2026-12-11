import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';
import { blackwaterLettering } from './blackwater-lettering.js';
import { blackwaterMirrors } from './blackwater-mirror.js';

const rgb = value => new THREE.Color(value).toArray();
const paint = Object.fromEntries(Object.entries({
  cream:0xd7cab3, shadow:0xbca98b, beam:0x272624, dark:0x1c1c1d, black:0x201f22,
  bronze:0x9d6c33, gold:0xc49b57, oak:0xa77643, paleOak:0xb78652, wood:0x764222,
  warmPlank:0xb87b3f, stone:0x98938b, divider:0x494447, glass:0xb6cfd4,
  base:0x724b2e, carpet:0x88775e, concrete:0x9d7650, waiting:0x9d261d, woven:0xb86a42,
  leather:0x594237, leatherLight:0x654e43, bar:0x271c19, copper:0x76472d, bulb:0xffe3a2,
  bottleGreen:0x3c5c38, silver:0x98948c, paper:0xeee0cd,
}).map(([key,value])=>[key,rgb(value)]));
const tint = (colour,factor) => colour.map(v=>v*factor);
const UP=[0,1,0], DOWN=[0,-1,0];
const seed = (i,j) => ((47*i+69*j+23*i*j)%29+29)%29/28;

function quad(mesh,at,a,b,low,high,depth,colour,normal) {
  mesh.quad(at(a,low,depth),at(b,low,depth),at(b,high,depth),at(a,high,depth),colour,normal);
}

function plate(mesh,x0,x1,z0,z1,y,colour,normal=UP) {
  mesh.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],colour,normal);
}

function wallBand(mesh,ax,az,bx,bz,low,high,depth,colour) {
  const span=Math.hypot(bz-az,bx-ax);
  if(span<.018 || high-low<.018) return;
  mesh.box(span,high-low,depth,(ax+bx)/2,(low+high)/2,(az+bz)/2,colour,0,Math.atan2(az-bz,bx-ax));
}

function plaster(mesh,ax,az,bx,bz,high=2.91) {
  wallBand(mesh,ax,az,bx,bz,0,high,.124,paint.cream);
  wallBand(mesh,ax,az,bx,bz,.01,.105,.150,paint.base);
  wallBand(mesh,ax,az,bx,bz,high-.115,high-.012,.170,paint.beam);
}

function trimOpening(mesh,door,plane,colour) {
  const {x,z,width,height}=door;
  if(plane==='x') {
    for(const side of [-1,1]) mesh.box(.183,height,.057,x,height/2,z+side*(width/2-.016),colour);
    mesh.box(.196,.071,width+.047,x,height,z,colour);
    mesh.box(.205,.037,width,x,.023,z,paint.silver);
  } else {
    for(const side of [-1,1]) mesh.box(.060,height,.178,x+side*(width/2-.015),height/2,z,colour);
    mesh.box(width+.047,.071,.196,x,height,z,colour);
  }
}

function casedDoor(mesh,glass,ambient,door,axis) {
  const {x,z,width,height}=door;
  const at=axis==='x'?(t,y,d)=>[x+d,y,z+t]:(t,y,d)=>[x+t,y,z+d];
  const normal=axis==='x'?[1,0,0]:[0,0,1];
  quad(ambient,at,-width*.465,width*.465,.08,height-.055,.012,rgb(0x829fa8),normal);
  for (const [a,b,colour] of [[.18,.52,0xb8aa90],[.52,.64,0xa6a497],[.647,.684,0x454c42],
    [1.85,2.07,0x9bbec9]]) {
    quad(ambient,at,-width*.449,width*.449,a,Math.min(b,height-.082),.023,rgb(colour),normal);
  }
  for (let i=0;i<11;i++) {
    const u=(i-5)*width*.080;
    quad(ambient,at,u-.004,u+.004,.35,.65,.025,rgb(0x555948),normal);
  }
  quad(glass,at,-width*.45,width*.45,.11,height-.064,.027,paint.glass,normal);
  trimOpening(mesh,door,axis,paint.black);
  for(const y of [.145,1.03,height-.058]) {
    if(axis==='x') mesh.box(.072,.056,width,x,y,z,paint.black);
    else mesh.box(width,.061,.072,x,y,z,paint.black);
  }
  const handle=at(width*.34,1.07,.064);
  mesh.beam([handle[0],handle[1]-.125,handle[2]],[handle[0],handle[1]+.125,handle[2]],.017,.017,paint.silver,8);
}

function ceilingWindow(mesh,ambient,glass,at,width,bottom,top,axis) {
  const normal=axis==='x'?[1,0,0]:[0,0,1];
  quad(ambient,at,-width/2,width/2,bottom,top,.015,rgb(0x253b49),normal);
  quad(glass,at,-width*.48,width*.48,bottom+.024,top-.026,.027,rgb(0x9bbecf),normal);
  const rails=Math.ceil((top-bottom)/.043);
  for(let i=0;i<rails;i++){
    const y=bottom+.025+i*(top-bottom-.046)/(rails-1);
    const u=width*.476;
    mesh.quad(at(-u,y,.043),at(u,y,.043),at(u,y+.017,.076),at(-u,y+.017,.076),
      tint(rgb(0x646470),.82+.21*seed(i,7)),normal);
  }
  for(const x of [-width/2,width/2]) quad(mesh,at,x-.048,x+.048,bottom-.061,top+.067,.094,paint.paleOak,normal);
  quad(mesh,at,-width/2-.051,width/2+.051,bottom-.052,bottom+.031,.090,paint.oak,normal);
  quad(mesh,at,-width/2-.051,width/2+.051,top-.032,top+.061,.091,paint.paleOak,normal);
  quad(mesh,at,-width/2-.062,width/2+.062,bottom-.078,bottom-.049,.135,paint.paleOak,normal);
}

function timberWall(mesh,ax,az,bx,bz,height,colour,key) {
  wallBand(mesh,ax,az,bx,bz,0,height,.126,tint(colour,.67));
  const span=Math.hypot(bx-ax,bz-az), dx=(bx-ax)/span,dz=(bz-az)/span;
  const courses=Math.ceil(height/.164);
  for(let i=0;i<courses;i++) {
    const low=i*height/courses+.003, high=(i+1)*height/courses-.004;
    let start=0;
    for(let j=0;start<span-.014;j++) {
      const end=Math.min(span,start+(j===0?.81:2.18)+seed(i,key+j)*1.04);
      wallBand(mesh,ax+start*dx,az+start*dz,ax+end*dx,az+end*dz,low,high,.141,
        tint(colour,.79+.34*seed(i,key+j*2)));
      start=end+.014;
    }
  }
}

function stackedStone(mesh,x,z0,z1,high) {
  wallBand(mesh,x,z0,x,z1,0,high,.133,tint(paint.stone,.68));
  let bottom=.04;
  for(let i=0;bottom<high-.03;i++) {
    const size=.064+seed(i,4)*.083;
    const top=Math.min(high,bottom+size);
    let z=z0+(i%2)*.045;
    for(let j=0;z<z1-.051;j++) {
      const end=Math.min(z1,z+.235+seed(i,j+2)*.57);
      const range=.016+.024*seed(i,j+5);
      mesh.box(.092+range,top-bottom-.007,end-z-.015,x+.057,(bottom+top)/2,(z+end)/2,
        tint(paint.stone,.84+.53*seed(i,j+9)));
      wallBand(mesh,x+.105,z+.018,x+.105,end-.027,bottom+.011,bottom+.019,.017,
        tint(paint.stone,.69+.28*seed(i,j+7)));
      z=end;
    }
    bottom=top+.004;
  }
  wallBand(mesh,x,z0,x,z1,.005,.076,.195,paint.base);
}

function northWall(body,ambient,glass,c) {
  let start=c.west;
  for(const x of c.northWindows) {
    const w=1.55, a=x-w/2,b=x+w/2,low=1.06,high=2.08;
    plaster(body,start,c.north,a,c.north);
    wallBand(body,a,c.north,b,c.north,0,low,.124,paint.cream);
    wallBand(body,a,c.north,b,c.north,high,2.91,.124,paint.cream);
    wallBand(body,a,c.north,b,c.north,.007,.102,.148,paint.base);
    wallBand(body,a,c.north,b,c.north,2.793,2.898,.170,paint.beam);
    ceilingWindow(body,ambient,glass,(u,y,d)=>[x+u,y,c.north+d],w,low,high,'z');
    start=b;
  }
  plaster(body,start,c.north,c.east,c.north);
}

function envelope(body,wood,ambient,glass,layout) {
  const c=layout.blackwater;
  northWall(body,ambient,glass,c);
  const westWindow=-13.19;
  plaster(body,c.west,c.north,c.west,westWindow-.76);
  plaster(body,c.west,westWindow+.76,c.west,c.rearWestStart);
  wallBand(body,c.west,westWindow-.76,c.west,westWindow+.76,0,.995,.124,paint.cream);
  wallBand(body,c.west,westWindow-.76,c.west,westWindow+.76,2.035,2.91,.124,paint.cream);
  ceilingWindow(body,ambient,glass,(u,y,d)=>[c.west+d,y,westWindow+u],1.54,1.01,2.04,'x');
  const eastDoor=layout.doors.find(d=>d.exit);
  const inner=layout.doors[1], dining=layout.doors[2], lounge=layout.doors[3];
  for(const segment of layout.walls.slice(2)) {
    const [ax,az,bx,bz]=segment;
    if(ax===c.waitingWest && bx===c.waitingWest) stackedStone(body,ax,az,bz,2.79);
    else if(az===c.vestibuleNorth && bz===c.vestibuleNorth && ax>=dining.x+dining.width/2) {
      plaster(body,ax,az,c.vestibuleWest,az,2.77);
      timberWall(wood,c.vestibuleWest,az,bx,az,2.76,paint.warmPlank,2);
    } else if(az===c.vestibuleSouth && bz===c.vestibuleSouth) {
      plaster(body,ax,az,c.vestibuleWest,az,2.76);
      timberWall(wood,c.vestibuleWest,az,bx,az,2.76,paint.warmPlank,3);
    } else if(ax===c.vestibuleWest) timberWall(wood,ax,az,bx,bz,2.76,paint.warmPlank,4);
    else if(ax===c.east && bx===c.east) {
      const z0=Math.min(az,bz),z1=Math.max(az,bz);
      for(const [a,b,timber] of [[z0,Math.min(z1,c.vestibuleNorth),false],
        [Math.max(z0,c.vestibuleNorth),Math.min(z1,c.vestibuleSouth),true],
        [Math.max(z0,c.vestibuleSouth),z1,false]]) {
        if(b-a<.020) continue;
        if(timber) timberWall(wood,ax,a,bx,b,2.76,paint.warmPlank,6);
        else plaster(body,ax,a,bx,b);
      }
    } else if(az===c.loungeNorth && bz===c.loungeNorth) {
      plaster(body,ax,az,bx,bz);
      timberWall(wood,ax,az+.055,bx,bz+.055,2.82,paint.wood,6);
    } else if((az>=c.loungeNorth && bz>=c.loungeNorth) || (ax===c.loungeWest && bx===c.loungeWest)) {
      timberWall(wood,ax,az,bx,bz,2.82,paint.wood,6);
    } else plaster(body,ax,az,bx,bz);
  }

  wallBand(body,c.east,eastDoor.z-eastDoor.width/2,c.east,eastDoor.z+eastDoor.width/2,
    eastDoor.height,2.76,.132,paint.warmPlank);
  wallBand(body,c.vestibuleWest,inner.z-inner.width/2,c.vestibuleWest,inner.z+inner.width/2,
    inner.height,2.76,.132,paint.warmPlank);
  wallBand(body,dining.x-dining.width/2,dining.z,dining.x+dining.width/2,dining.z,
    dining.height,2.91,.132,paint.cream);
  wallBand(body,lounge.x-lounge.width/2,lounge.z,lounge.x+lounge.width/2,lounge.z,
    lounge.height,2.87,.132,paint.wood);
  trimOpening(body,eastDoor,'x',paint.black);
  trimOpening(body,inner,'x',paint.black);
  trimOpening(body,dining,'z',paint.beam);
  trimOpening(body,lounge,'z',paint.wood);
  // The active passage leaves the traffic side of each glazed pair clear.
  body.box(.075,2.09,.105,c.vestibuleWest-.082,1.10,inner.z+.776,paint.black);
  for(const offset of [-.21,.21]) body.beam([c.vestibuleWest-.13,1.025,inner.z+offset],
    [c.vestibuleWest-.13,1.25,inner.z+offset],.015,.015,paint.silver,8);
  casedDoor(body,glass,ambient,{x:9.31,z:c.vestibuleSouth-.085,width:.96,height:2.16},'z');
  const sideWindow=(u,y,d)=>[c.east-.095-d,y,-12.49-u];
  ceilingWindow(body,ambient,glass,sideWindow,1.01,.83,2.14,'x');
}

function diningCoffers(ceiling,timber,trim,c) {
  const top=2.913;
  const xs=[c.west,-6.65,-2.93,.85,4.56,7.76,c.east];
  const zs=[c.north,-12.86,-8.47,-4.46,-.52,c.loungeNorth];
  for(let j=0;j<zs.length-1;j++) for(let i=0;i<xs.length-1;i++){
    plate(ceiling,xs[i],xs[i+1],zs[j],zs[j+1],top,
      tint(rgb(0xd6c5aa),.92+.13*seed(i,j+7)),DOWN);
  }
  for (const x of xs) trim.box(.184,.144,c.loungeNorth-c.north,x,top-.062,(c.loungeNorth+c.north)/2,paint.beam);
  for (const z of zs) trim.box(c.east-c.west,.142,.193,(c.east+c.west)/2,top-.064,z,paint.beam);
  for(const x of [-7.40,-.76,7.97]) for(const z of [-13.95,-4.27]) {
    trim.box(.26,.011,.23,x,top-.014,z,paint.silver);
    for(let i=0;i<6;i++) trim.box(.194,.012,.006,x,top-.020,z+.028*(i-2.5),paint.beam);
  }
  for(let i=0;i<15;i++){
    const x=c.vestibuleWest+(i+.5)*(c.east-c.vestibuleWest)/15;
    ceiling.box(.176,.029,c.vestibuleSouth-c.vestibuleNorth,x,2.69,(c.vestibuleNorth+c.vestibuleSouth)/2,
      tint(rgb(0xe1d7c3),.91+.10*seed(i,10)));
  }
  plate(ceiling,c.waitingWest,c.vestibuleWest,c.vestibuleNorth,c.vestibuleSouth,2.71,rgb(0xd6c5ae),DOWN);
  for(let i=0;i<79;i++) {
    const x=c.loungeWest+i*(c.rearEast-c.loungeWest)/79, end=c.loungeWest+(i+1)*(c.rearEast-c.loungeWest)/79;
    for(let j=0;j<4;j++){
      const z0=c.loungeNorth+(c.south-c.loungeNorth)*j/4;
      const z1=c.loungeNorth+(c.south-c.loungeNorth)*(j+1)/4;
      plate(timber,x+.005,end,z0+.005,z1,2.765,tint(rgb(0x583a29),.74+.44*seed(i,j)),DOWN);
    }
  }
  for(const z of [5.30,10.30,15.39]) trim.box(c.rearEast-c.loungeWest,.102,.09,
    (c.rearEast+c.loungeWest)/2,2.717,z,tint(paint.wood,.65));
}

function lightOrb(glow,point,radius=.045) {
  glow.geometry(new THREE.SphereGeometry(radius,10,8),paint.bulb,M(...point));
}

function pendant(mesh,glow,x,z,h=2.28) {
  mesh.beam([x,2.91,z],[x,h+.075,z],.009,.009,paint.black,6);
  mesh.beam([x,h+.077,z],[x,h+.006,z],.028,.026,paint.bronze,8);
  lightOrb(glow,[x,h-.030,z],.049);
  mesh.loft([[h-.098,.054,.054],[h-.082,.079,.079]],10,paint.bronze,M(x,0,z));
}

function rings(mesh,glow,x,z,radius,height=2.36) {
  mesh.geometry(new THREE.TorusGeometry(radius,.018,6,40),paint.black,M(x,height,z,Math.PI/2));
  mesh.geometry(new THREE.TorusGeometry(radius-.033,.009,5,36),paint.bronze,M(x,height-.021,z,Math.PI/2));
  mesh.beam([x,2.91,z],[x,2.795,z],.036,.025,paint.black,8);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.09;
    mesh.beam([x,2.801,z],[x+radius*Math.cos(a),height,z+radius*Math.sin(a)],.006,.006,paint.black,5);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI*2/12, px=x+radius*Math.cos(a), pz=z+radius*Math.sin(a);
    mesh.beam([px,height,pz],[px,height+.09,pz],.015,.012,paint.bronze,8);
    glow.geometry(new THREE.SphereGeometry(.033,8,6),paint.bulb,M(px,height+.123,pz,0,0,0,.72,1.45,.72));
  }
}

function foyerStarburst(mesh,glow,x,z) {
  const y=2.43;
  mesh.beam([x,2.695,z],[x,y,z],.027,.020,paint.bronze,8);
  mesh.geometry(new THREE.SphereGeometry(.083,10,8),paint.bronze,M(x,y,z));
  for(let i=0;i<13;i++){
    const a=i*2.39996, reach=.247+.10*seed(i,3), dy=(i%4-1.5)*.088;
    const tip=[x+reach*Math.cos(a),y+dy,z+reach*Math.sin(a)];
    mesh.beam([x,y,z],tip,.0085,.0095,paint.bronze,6);
    lightOrb(glow,tip,.034);
  }
}

function fixturesAbove(body,glow,group) {
  for(const [x,z,r] of [[-6.59,-14.30,.60],[-.77,-13.92,.54],[4.15,-15.05,.54],[-6.89,-9.66,.59],
    [5.30,-5.81,.62],[6.01,-.99,.58]]) rings(body,glow,x,z,r);
  for(const x of [-7.84,-4.11]) for(const z of [-5.45,-3.44,-1.91,.12]) pendant(body,glow,x,z);
  foyerStarburst(body,glow,9.21,-11.26);
  for (const z of [-11.82,-9.73]) {
    body.beam([5.93,2.68,z],[5.93,2.71,z],.057,.057,paint.silver,12);
    glow.beam([5.93,2.667,z],[5.93,2.682,z],.037,.037,paint.bulb,12);
  }
  for (const [x,z] of [[8.50,7.60],[10.62,11.25],[10.92,14.75]]) {
    body.beam([x,2.77,z],[x,2.219,z],.012,.012,paint.black,6);
    body.beam([x,2.218,z],[x,2.112,z],.030,.022,paint.bronze,8);
    lightOrb(glow,[x,2.089,z],.038);
  }
  for(const [x,y,z,c,i,spread] of [[9.15,2.30,-11.40,0xffe1ad,2.35,4.30],
    [6.12,2.15,-10.80,0xffe7c2,2.88,3.42],[-5.80,2.23,-13.85,0xffe4c2,2.9,5.6],
    [4.72,2.21,-4.28,0xffe3be,2.42,5.2],[-7.02,2.20,-3.12,0xffd7ac,2.15,5.1],
    [.14,2.23,12.8,0xffbf83,1.89,5.5],[13.40,2.08,11.78,0x87cab2,1.50,4.70],
    [2.21,2.14,15.40,0x977aff,1.85,4.4]]) {
    const point=new THREE.PointLight(c,i,spread,2);
    point.position.set(x,y,z);
    group.add(point);
  }
}

function rotate(x,z,u,v,heading) {
  return [x+u*Math.cos(heading)+v*Math.sin(heading),z-u*Math.sin(heading)+v*Math.cos(heading)];
}

function sideChair(mesh,x,z,heading,high=false) {
  const seat=high?.713:.454, height=high?1.092:.897;
  const box=(u,y,v,w,h,d,col)=> {
    const [px,pz]=rotate(x,z,u,v,heading);
    mesh.box(w,h,d,px,y,pz,col,0,heading);
  };
  box(0,seat,0,.41,.063,.386,tint(paint.black,1.36));
  for(const a of [-1,1]) {
    box(a*.173,seat*.49,-.151,.039,seat,.042,paint.black);
    box(a*.173,height/2,.163,.039,height,.045,paint.black);
  }
  box(0,height-.031,.170,.409,.064,.044,paint.black);
  box(0,seat+.115,.164,.365,.035,.030,paint.black);
  for(const u of [-.119,-.040,.041,.12]) box(u,(height+seat+.106)/2,.165,.024,height-seat-.16,.027,paint.dark);
  if(high) for(const z0 of [-.166,.162]) box(0,.247,z0,.380,.026,.035,paint.bronze);
}

function tableTop(mesh,fixture,variant) {
  const {x,z}=fixture;
  const height=variant==='dining'?.745:variant==='high'?1.035:1.087;
  const round=variant!=='dining';
  if(round){
    const r=variant==='high'?.478:.534;
    mesh.loft([[height-.049,r-.018,r-.018],[height-.036,r,r],[height,r,r]],24,
      variant==='high'?paint.bar:tint(paint.leather,.83),M(x,0,z));
    mesh.beam([x,.062,z],[x,height-.042,z],.048,.040,paint.black,8);
    mesh.loft([[.020,.226,.226],[.052,.187,.187]],16,paint.black,M(x,0,z));
    sideChair(mesh,x,z-.59,Math.PI,true);
    sideChair(mesh,x,z+.59,0,true);
    if(variant==='lounge') sideChair(mesh,x-.65,z,-Math.PI/2,true);
  } else {
    mesh.box(1.16,.056,.875,x,height-.022,z,paint.paleOak);
    for(let i=0;i<7;i++) {
      const v=z-.375+.125*i;
      mesh.box(1.138,.007,.121,x,height+.009,v,tint(paint.paleOak,.80+.32*seed(i,Math.floor(x+z))));
    }
    for(const side of [-1,1]) {
      for(const j of [-1,1]) mesh.box(.046,.681,.049,x+side*.490,.353,z+j*.356,paint.black);
      sideChair(mesh,x+side*.802,z,side*Math.PI/2);
      sideChair(mesh,x,z+side*.706,side<0?Math.PI:0);
    }
    mesh.box(.127,.103,.107,x+.103,height+.058,z+.073,paint.paper,0,.34);
    mesh.box(.070,.059,.065,x-.081,height+.039,z+.075,paint.silver);
  }
}

function booths(mesh,p) {
  const single=p.kind==='wall-booth';
  const rows=single?[0]:[-1,1];
  if(single) {
    mesh.box(.53,.104,p.d,p.x,.473,p.z,paint.leatherLight);
    mesh.box(.147,1.22,p.d-.025,p.x-.228,.687,p.z,paint.leather);
    mesh.box(.455,.395,p.d-.052,p.x,.228,p.z,tint(paint.bar,1.10));
    return;
  }
  for(const side of rows) {
    const z=p.z+side*.91;
    mesh.box(p.w-.079,.362,.644,p.x,.202,z,paint.bar);
    mesh.box(p.w-.069,.112,.624,p.x,.453,z-side*.017,paint.leatherLight);
    mesh.box(p.w-.044,.844,.201,p.x,.927,z+side*.218,paint.leather);
    mesh.box(p.w-.023,.041,.207,p.x,1.362,z+side*.22,tint(paint.leather,1.31));
    mesh.box(p.w-.079,.008,.052,p.x,.516,z-side*.302,tint(paint.leatherLight,1.25));
  }
  mesh.box(1.43,.051,.73,p.x,.758,p.z,paint.paleOak);
  mesh.beam([p.x,.12,p.z],[p.x,.733,p.z],.062,.051,paint.black,8);
  mesh.box(.370,.036,.323,p.x,.043,p.z,paint.black);
  mesh.box(.111,.116,.072,p.x-.56,.838,p.z,paint.paper);
}

function waitingBench(mesh,p) {
  const byWall=p.fixture==='long red bench';
  mesh.box(p.w-.019,.243,p.d-.029,p.x,.177,p.z,tint(paint.black,.85));
  mesh.box(p.w,.128,p.d,p.x,.361,p.z,paint.waiting);
  const backX=byWall?p.x-p.w*.395:p.x;
  const backZ=byWall?p.z:p.z+p.d*.37;
  const w=byWall?.132:p.w-.029, d=byWall?p.d-.027:.132;
  const h=p.h-.371;
  mesh.box(w,h,d,backX,.391+h/2,backZ,paint.woven);
  const rows=Math.floor((p.h-.42)/.070), cols=Math.floor((byWall?p.d:p.w)/.092);
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
    const y=.453+i*.070, u=(j-(cols-1)/2)*.092+(i%2)*.046;
    const colour=tint(rgb(i%3===0?0xd08d51:0xcd7862),.82+.24*seed(i,j));
    if(byWall) mesh.box(.010,.043,.042,backX+w/2+.006,y,p.z+u,colour,Math.PI/4);
    else mesh.box(.042,.039,.011,p.x+u,y,backZ-d/2-.006,colour,0,0,Math.PI/4);
  }
}

function blackwaterPlaque(mesh,c) {
  const x=c.waitingWest+.143,z=-11.16;
  const words=[['BLACKWATER',2.83,.31,1.997],['RESTAURANT & LOUNGE',2.07,.113,1.708]];
  for(const [letters,w,h,y] of words) {
    blackwaterLettering(letters,w,h,([a,b],[d,e])=>{
      mesh.beam([x,y+b,z-a],[x,y+e,z-d],h*.046,h*.046,tint(paint.bronze,.79),4);
      mesh.beam([x+.018,y+b+.004,z-a],[x+.018,y+e+.004,z-d],h*.022,h*.022,paint.gold,5);
    });
  }
  const z0=c.vestibuleSouth-.096;
  mesh.geometry(new THREE.TorusGeometry(.29,.012,6,28),paint.bronze,M(5.47,1.60,z0));
  for(const y of [1.46,1.63,1.787]) mesh.box(y===1.63?.52:.40,.016,.119,5.47,y,z0,paint.gold);
  for(const [x,y,r,h] of [[5.40,1.473,.051,.090],[5.57,1.647,.046,.082],[5.43,1.799,.035,.062]]) {
    mesh.loft([[y,r*.61,r*.61],[y+.023,r,r],[y+h,r*.52,r*.52]],10,paint.silver,M(x,0,z0-.052));
  }
}

function leafArt(mesh,c) {
  for(const [z,side] of [[-11.0,1],[-9.98,-1]]) {
    const x=c.west+.104;
    mesh.beam([x,1.69,z-side*.36],[x,2.45,z+side*.29],.014,.009,paint.gold,6);
    for(let i=0;i<12;i++){
      const t=i/12, end=z+side*(t*.50-.16), y=1.90+t*.59;
      const width=(.075+.183*Math.sin(t*Math.PI))*(1-.39*t);
      for(const sign of [-1,1]){
        mesh.tri([x,y,end],[x+.026,y+.095,end+sign*width],[x,y+.048,end+side*.041],
          tint(paint.gold,.83+.41*seed(i,sign+9)),[1,0,0]);
      }
    }
  }
}

function mirrorFrames(mesh,c) {
  const {mirrorX:x,mirrorStart:z0,mirrorEnd:z1}=c, centres=[-7.57,-6.38,-5.18];
  mesh.box(.170,2.91,z1-z0,x,1.455,(z0+z1)/2,paint.divider);
  mesh.box(.193,.072,z1-z0+.017,x,.045,(z0+z1)/2,paint.oak);
  mesh.box(.209,.083,z1-z0+.014,x,2.858,(z0+z1)/2,paint.black);
  const face=x+.089,width=1.017,bottom=.246,top=2.535;
  for(const z of centres) {
    for (const delta of [-width/2,-width/6,width/6,width/2])
      mesh.box(.039,top-bottom+.038,.031,face+.011,(top+bottom)/2,z+delta,paint.black);
    for (const y of [bottom,bottom+(top-bottom)*.343,bottom+(top-bottom)*.672,top])
      mesh.box(.040,.032,width+.027,face+.011,y,z,paint.black);
  }
  return blackwaterMirrors(face,centres,width,bottom,top);
}

function boothTransom(body,glass,p) {
  const {x,z,d}=p, bottom=1.50, top=2.71;
  body.box(.139,bottom,d,x,bottom/2,z,paint.cream);
  body.box(.160,.056,d+.068,x,bottom,z,paint.beam);
  body.box(.078,.059,d+.047,x,top,z,paint.beam);
  for (let i=0;i<=4;i++) {
    const zz=z+(i-2)*d/4;
    body.box(.073,top-bottom,.057,x,(top+bottom)/2,zz,paint.beam);
  }
  const at=(u,y,offset)=>[x+offset,y,u];
  quad(glass,at,z-d/2+.028,z+d/2-.026,bottom+.035,top-.029,.013,rgb(0x686c69),[1,0,0]);
}

function bar(mesh,glow,c,layout) {
  const p=layout.props.find(row=>row.kind==='bar-counter');
  const {x,z,d}=p;
  mesh.box(1.01,.995,d-.062,x,.529,z,paint.bar);
  mesh.box(1.23,.088,d+.12,x,1.092,z,paint.black);
  mesh.box(1.205,.038,d+.10,x,1.147,z,tint(paint.black,1.38));
  for(let i=0;i<13;i++){
    const zi=z+(i-6)*.568;
    mesh.box(.028,.651,.505,x-.515,.527,zi,paint.copper);
    mesh.box(.055,.021,.513,x-.531,.222,zi,paint.wood);
    mesh.box(.055,.021,.513,x-.531,.83,zi,paint.wood);
  }
  mesh.beam([x-.602,.207,z-d/2+.12],[x-.602,.207,z+d/2-.12],.026,.026,paint.bronze,9);
  for(let i=0;i<6;i++) sideChair(mesh,x-.70,z+(i-2.5)*1.17,-Math.PI/2,true);
  const shelvesX=c.rearEast-.30, depth=.45;
  mesh.box(.071,2.54,7.19,c.rearEast-.095,1.28,z,tint(paint.bar,.65));
  for(let i=0;i<7;i++){
    const at=z+(i-3)*1.165;
    mesh.box(depth,2.36,.057,shelvesX,1.298,at,paint.bar);
  }
  for(let i=0;i<3;i++) {
    const y=1.057+.432*i;
    for(let j=0;j<5;j++) {
      const zz=z+(j-2.5)*1.165;
      glow.box(.014,.294,1.112,shelvesX+.158,y+.201,zz,rgb(i===2?0x455b46:0x31553b));
    }
    mesh.box(depth,.046,7.18,shelvesX,y,z,paint.wood);
    glow.box(.018,.012,7.03,shelvesX-depth/2,y-.016,z,rgb(i===2?0xc4c789:0x88bb83));
    const tones=[0x4a6245,0x7a543b,0xa37648,0x4d7050,0x668e6b,0x4b3531,0xa3895b].map(rgb);
    for(let j=0;j<40;j++){
      if(j%7===5 || (i===0&&j>30)) continue;
      const v=z+(j-19.5)*.173, h=.155+.079*seed(i,j);
      const r=.026+.014*seed(j,i+4), x0=shelvesX-.038+.059*seed(j,i);
      mesh.loft([[y+.026,r,r],[y+.106,r,r],[y+h-.054,r*.52,r*.52],[y+h,r*.46,r*.46]],7,
        tones[(i+j)%tones.length],M(x0,0,v));
      mesh.box(.009,.05,r*1.59,x0-r-.003,y+.078,v,tint(paint.paper,.76+.23*seed(j,i+8)));
    }
  }
  for(const zi of [z-.96,z+1.71,z+2.83]) {
    mesh.box(.352,.832,1.032,shelvesX,.526,zi,paint.black);
    mesh.box(.014,.696,.923,shelvesX-.185,.531,zi,rgb(0x4b646a));
    for(let i=0;i<3;i++) mesh.box(.017,.016,.900,shelvesX-.194,.331+i*.181,zi,paint.silver);
    for(let i=0;i<5;i++) glow.box(.020,.049,.064,shelvesX-.203,.54+(.035*seed(i,4)),zi+(i-2)*.155,
      rgb([0x799d8a,0x9b5236,0x6e8ae4,0xddd4ad,0x9f6d58][i]));
  }
  const caseZ=z+3.16, caseX=shelvesX-.23;
  mesh.box(.460,2.145,1.08,caseX,1.106,caseZ,paint.black);
  for (const zz of [caseZ-.504,caseZ,caseZ+.504])
    mesh.box(.043,2.061,.034,caseX-.237,1.104,zz,paint.silver);
  mesh.box(.044,.086,1.05,caseX-.239,2.137,caseZ,paint.silver);
  glow.box(.013,1.78,.955,caseX-.253,1.12,caseZ,rgb(0x3c5659));
  for(let i=0;i<7;i++) {
    const y=.376+i*.214;
    mesh.box(.031,.014,.970,caseX-.262,y,caseZ,paint.silver);
    for(let j=0;j<13;j++) {
      const v=caseZ+(j-6)*.071, colour=[0x957242,0xc2c698,0x546f73,0x7e4b3c,0x746a7a][(i+j)%5];
      glow.box(.012,.075+.03*seed(i,j),.045,caseX-.274,y+.049,v,rgb(colour));
    }
  }
  for(let i=0;i<6;i++){
    const zi=z+(i-2.5)*.112;
    mesh.beam([x+.252,1.158,zi],[x+.252,1.416,zi],.014,.014,paint.silver,8);
    mesh.beam([x+.252,1.404,zi],[x+.148,1.426,zi],.012,.010,paint.silver,8);
    mesh.beam([x+.256,1.426,zi],[x+.270,1.560,zi],.019,.011,tint(paint.black,1.48),7);
  }
}

function loungeDetails(body,glow,c) {
  const near=c.south-.093;
  for(const [i,x,y,w,h] of [[0,1.28,1.22,.37,.41],[1,2.07,1.74,.44,.42],[2,-.68,1.52,.53,.31],
    [3,4.87,1.63,.33,.64],[1,6.62,1.39,.46,.49],[4,8.36,1.65,.38,.35],[0,9.18,2.09,.48,.35]]) {
    body.box(w+.041,h+.040,.051,x,y,near,paint.bar);
    body.box(w,h,.019,x,y,near-.032,rgb([0x985a3c,0x765345,0x654041,0x65796a,0x57718b][i]));
    for(let j=0;j<7;j++){
      const u=x-w*.43+seed(j,i+2)*w*.80,v=y-h*.38+seed(i+7,j)*h*.71;
      body.box(w*(.09+.14*seed(j,4)),.014,.012,u,v,near-.048,tint(paint.paper,.62+.26*seed(i,j)));
    }
  }

  for(const [x,z,w,colour] of [[1.04,near,1.17,0x60b4ec],[4.25,near,1.18,0xe3ac55],[7.20,near,.92,0xc36f48]]) {
    body.box(w+.064,.327,.042,x,2.158,z,paint.dark);
    const at=(u,v)=>[x+u,2.158+v,z-.047];
    const frame=[[-w/2,0],[-w*.36,-.111],[w*.36,-.111],[w/2,0],[w*.36,.111],[-w*.36,.111],[-w/2,0]];
    for(let i=1;i<frame.length;i++) glow.beam(at(...frame[i-1]),at(...frame[i]),.013,.013,rgb(colour),7);
    blackwaterLettering(x>4?'LOUNGE':'BLACKWATER',w*.77,.091,([a,b],[d,e])=>
      glow.beam(at(a,b),at(d,e),.0056,.0056,rgb(colour),6));
  }
  body.box(1.18,.647,.075,3.68,2.12,near,paint.black,0,0,.012);
  glow.box(1.08,.55,.016,3.68,2.12,near-.048,rgb(0x354a62),0,0,.012);
  for(let i=0;i<10;i++) glow.box(.08,.031,.013,3.27+i*.091,1.98+seed(i,6)*.20,near-.065,
    rgb([0x67548e,0x698958,0xcfad6a][i%3]),0,0,(i%3-1)*.29);

  for(const x of [-2.22,7.72,10.46]){
    body.box(.120,.127,.064,x,1.923,near,paint.black);
    body.beam([x,1.962,near],[x,1.881,near-.147],.019,.019,paint.black,8);
    body.loft([[1.805,.100,.100],[1.891,.055,.055]],10,paint.bronze,M(x,0,near-.146));
    lightOrb(glow,[x,1.800,near-.147],.043);
  }
}

function flooring(floor,carpet,layout) {
  const c=layout.blackwater;
  plate(carpet,c.west,c.east,c.north,c.loungeNorth,.011,paint.carpet);
  plate(floor,c.waitingWest,c.east,c.vestibuleNorth,c.vestibuleSouth,.020,paint.concrete);
  plate(floor,c.vestibuleWest+.38,c.east-.09,c.vestibuleNorth+.91,c.vestibuleSouth-.15,.028,paint.divider);
  plate(floor,c.waitingWest+1.01,c.vestibuleWest-.11,c.vestibuleNorth+.42,c.vestibuleSouth-.13,.028,rgb(0x665b4e));
  plate(floor,c.loungeWest,c.east,c.loungeNorth,c.rearEastStart,.012,tint(paint.concrete,.70));
  plate(floor,c.loungeWest,c.rearEast,c.rearEastStart,c.south,.011,tint(paint.concrete,.68));
}

function carpetFinish() {
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.customProgramCacheKey=()=>'blackwater-basket-carpet';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 carpetXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncarpetXZ = position.xz;');
    shader.fragmentShader='varying vec2 carpetXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 grid = carpetXZ * 2.55;
      float tile = mod(floor(grid.x) + floor(grid.y), 2.0);
      vec2 warp = mix(carpetXZ, carpetXZ.yx, tile);
      float stripes = cos(warp.x * 118.0 + sin(warp.y * 35.0)*0.8);
      float pigment = sin(warp.y*168.0 + cos(warp.x*41.0)*0.81);
      float strength = 1.0 - smoothstep(0.43,1.75,max(fwidth(warp.x),fwidth(warp.y))*48.0);
      float mottling = sin(carpetXZ.x*19.0+sin(carpetXZ.y*9.0)*1.3) * sin(carpetXZ.y*16.0);
      diffuseColor.rgb *= 0.95 + 0.064*tile + strength * (0.11*stripes+0.063*pigment+0.087*mottling);
    `);
  };
  return material;
}

function timberFinish() {
  const material=new THREE.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x796548});
  material.customProgramCacheKey=()=>'blackwater-knotty-timber';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 timberPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntimberPosition = position;');
    shader.fragmentShader='varying vec3 timberPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 worldNormal = abs(cross(dFdx(timberPosition),dFdy(timberPosition)));
      vec2 board = vec2(worldNormal.x > worldNormal.z ? timberPosition.z : timberPosition.x,timberPosition.y);
      vec2 grid = board * vec2(.79,5.95);
      vec2 knot = fract(grid) - vec2(.48,.53);
      float radius = length(knot * vec2(4.0,1.0));
      float warp = .31 * sin(board.x*6.0 + sin(board.y*19.0));
      float grain = sin(board.y*279.0 + warp*8.0 + 7.0*exp(-10.0*radius));
      float detail = 1.0 - smoothstep(.36,1.66,fwidth(board.y)*70.0);
      float knots = exp(-18.0*radius)*(.7+.3*cos(radius*41.0));
      diffuseColor.rgb *= 1.0 + detail * (.105*grain - .48*knots);
    `);
  };
  return material;
}

function hideRoof(material,height=2.98) {
  material.customProgramCacheKey=()=>'blackwater-roof-cutaway';
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif (cameraPosition.y > '+height.toFixed(3)+') discard;');
  };
  return material;
}

export function buildBlackwater(layout) {
  const body=new Mesher(), wood=new Mesher(), ambient=new Mesher(), glass=new Mesher(), light=new Mesher();
  const floor=new Mesher(), carpet=new Mesher(), ceiling=new Mesher(), timber=new Mesher(), trim=new Mesher(), roofLight=new Mesher();
  const group=new THREE.Group(), c=layout.blackwater;
  group.name='Blackwater Restaurant & Lounge';
  group.position.y=layout.levelY;
  flooring(floor,carpet,layout);
  envelope(body,wood,ambient,glass,layout);
  diningCoffers(ceiling,timber,trim,c);
  fixturesAbove(trim,roofLight,group);
  blackwaterPlaque(body,c);
  leafArt(body,c);
  group.add(mirrorFrames(body,c));
  group.userData.blackwaterMirrorPlanes=3;

  for(const p of layout.props){
    if(p.kind==='dining-set') tableTop(body,p,'dining');
    else if(p.kind==='high-table') tableTop(body,p,'high');
    else if(p.kind==='lounge-table') tableTop(body,p,'lounge');
    else if(p.kind==='waiting-bench') waitingBench(body,p);
    else if(p.kind==='booth-wall') boothTransom(body,glass,p);
    else if(p.kind==='booth-pair'||p.kind==='wall-booth') booths(body,p);
  }
  bar(body,light,c,layout);
  loungeDetails(body,light,c);
  const add=(mesher,name,material)=>{
    const mesh=new THREE.Mesh(mesher.build(),material);
    mesh.name=name;
    group.add(mesh);
  };
  add(body,'interior-lit',new THREE.MeshPhongMaterial({vertexColors:true,shininess:14,specular:0x514640}));
  add(wood,'Blackwater knotty plank walls',timberFinish());
  add(floor,'Blackwater polished concrete and entrance mats',
    new THREE.MeshPhongMaterial({vertexColors:true,shininess:33,specular:0x786c5e}));
  add(carpet,'Blackwater woven dining carpet',carpetFinish());
  for(const [mesh,name] of [[ambient,'Blackwater glazing light'],[light,'Blackwater green shelves and original neon']])
    add(mesh,name,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  add(glass,'Blackwater blue window glazing',new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
    transparent:true,depthWrite:false,opacity:.32,shininess:76,specular:0xacbac4}));
  add(ceiling,'Blackwater cream coffers and ribbed vestibule ceiling',
    hideRoof(new THREE.MeshLambertMaterial({vertexColors:true,emissive:0xd6c5a8,emissiveIntensity:.40})));
  add(timber,'Blackwater timber lounge ceiling',
    hideRoof(new THREE.MeshPhongMaterial({vertexColors:true,emissive:0x583c31,emissiveIntensity:.28,
      shininess:19,specular:0x6c5852})));
  add(trim,'Blackwater black coffer beams and iron ring chandeliers',
    hideRoof(new THREE.MeshPhongMaterial({vertexColors:true,shininess:13,specular:0x7a6958})));
  add(roofLight,'Blackwater ring chandelier candle bulbs and brass starburst',
    hideRoof(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})));
  return group;
}
