import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const rgb = value => new THREE.Color(value).toArray();
const dark = (colour, factor) => colour.map(value => value * factor);
const C = Object.fromEntries(Object.entries({
  limewash:0xe7e5dc, white:0xeeece4, base:0x9c9d96, concrete:0xa5a399, frame:0x22272b,
  truss:0x282d2d, oldWood:0x5d4939, timber:0x402f26, trim:0x87847b,
  walnut:0x4a3630, oak:0xac8861, bronze:0x77726b, steel:0x777e80, darkSteel:0x32393b,
  lamp:0xffedd1, blueGlass:0x477ca6, glass:0xc2d4d8, studio:0x619ea2, board:0xc9b78c,
}).map(([name,value]) => [name,rgb(value)]));
const UP=[0,1,0], DOWN=[0,-1,0];
const sample = (i,j) => ((i*47+j*69+i*j*23)%31+31)%31/30;

function plane(mesh,x0,x1,z0,z1,y,colour,normal=UP) {
  mesh.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],colour,normal);
}

function worldRect(mesh, face, left, right, bottom, top, offset, tint) {
  mesh.quad(face(left,bottom,offset),face(right,bottom,offset),face(right,top,offset),face(left,top,offset),tint);
}

function spanBox(mesh, a, b, bottom, top, thickness, colour) {
  const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if (length<.015 || top<=bottom) return;
  mesh.box(length,top-bottom,thickness,(a[0]+b[0])/2,(top+bottom)/2,(a[1]+b[1])/2,
    colour,0,Math.atan2(a[1]-b[1],b[0]-a[0]));
}

function wall(mesh,a,b,height) {
  spanBox(mesh,a,b,0,height,.15,C.limewash);
  spanBox(mesh,a,b,.013,.133,.175,C.base);
}

function industrialWindow(mesh, glass, glow, x, z) {
  const w=.91, low=1.38, high=3.42;
  const face=(u,y,f)=>[x+u,y,z+f];
  worldRect(glow,face,-w*.48,w*.48,low,high,.002,rgb(0x293841));
  worldRect(glass,face,-w*.47,w*.47,low+.03,high-.03,.028,C.glass);
  for (const u of [-w/2,w/2]) mesh.box(.064,high-low,.082,x+u,(low+high)/2,z+.041,C.frame);
  for (const y of [low,low+.544,high]) mesh.box(w+.064,.065,.092,x,y,z+.041,C.frame);
  mesh.box(w+.18,.095,.209,x,low-.036,z+.081,dark(C.limewash,.85));
  mesh.box(w+.10,.088,.099,x,high+.019,z+.030,C.limewash);
}

function locustGlazing(mesh, glass, glow, x, z, width, low, high, columns, rows) {
  const face=(u,y,f)=>[x-f,y,z-u];
  const pane=.008;
  for (let i=0;i<rows;i++) {
    const y0=low+(high-low)*i/rows, y1=low+(high-low)*(i+1)/rows;
    worldRect(glow,face,-width/2,width/2,y0,y1,pane,
      rgb([0x6b7068,0xa0ab9b,0xb8c4bb,0xb8cccf,0xa7bfc5,0xbcd1d3][Math.min(i,5)]));
  }
  worldRect(glass,face,-width/2,width/2,low,high,.038,C.glass);
  for (let i=0;i<=columns;i++) mesh.box(.105,high-low,.066,x-.035,(high+low)/2,z-width/2+i*width/columns,C.frame);
  for (let i=0;i<=rows;i++) mesh.box(.104,.067,width,x-.035,low+i*(high-low)/rows,z,C.frame);
}

function envelope(mesh,glass,glow,layout) {
  const { west,east,halfDepth,spring,hallBack,matchWindows }=layout.culturalCorner;
  const frontDoor=layout.doors.find(d=>d.exit);
  const shopFront=[
    {z:-2.38,width:5.48,low:.56,high:2.50,columns:4,rows:3},
    {z:3.455,width:3.61,low:.11,high:3.93,columns:3,rows:6},
  ];
  const frontHoles=[{z:frontDoor.z,width:frontDoor.width,low:0,high:frontDoor.height,door:true},...shopFront]
    .sort((a,b)=>a.z-b.z);
  let current=-halfDepth;
  for (const opening of frontHoles) {
    const left=opening.z-opening.width/2, right=opening.z+opening.width/2;
    wall(mesh,[east,current],[east,left],spring);
    spanBox(mesh,[east,left],[east,right],opening.high,spring,.15,C.limewash);
    if (!opening.door) {
      spanBox(mesh,[east,left],[east,right],0,opening.low,.15,C.limewash);
      locustGlazing(mesh,glass,glow,east,opening.z,opening.width,opening.low,opening.high,opening.columns,opening.rows);
    }
    current=right;
  }
  wall(mesh,[east,current],[east,halfDepth],spring);
  const {z,width,height}=frontDoor;
  for (const side of [-1,1]) mesh.box(.205,height,.067,east,height/2,z+side*(width/2-.022),C.frame);
  mesh.box(.228,.073,width,east,height,z,C.frame);
  mesh.box(.71,.009,width-.06,east-.41,.016,z,C.frame);
  mesh.box(.024,.143,.411,east-.093,2.54,z,C.frame);
  glow.box(.012,.078,.258,east-.111,2.54,z,rgb(0xb9362f));
  wall(mesh,[west,-halfDepth],[west,halfDepth],spring);
  wall(mesh,[west,halfDepth],[east,halfDepth],spring);
  current=west;
  for (const x of [...matchWindows].sort((a,b)=>a-b)) {
    wall(mesh,[current,-halfDepth],[x-.495,-halfDepth],spring);
    spanBox(mesh,[x-.495,-halfDepth],[x+.495,-halfDepth],0,1.38,.15,C.limewash);
    spanBox(mesh,[x-.495,-halfDepth],[x+.495,-halfDepth],3.42,spring,.15,C.limewash);
    industrialWindow(mesh,glass,glow,x,-halfDepth);
    current=x+.495;
  }
  wall(mesh,[current,-halfDepth],[east,-halfDepth],spring);
  const studio=layout.doors.find(d=>!d.exit);
  for (const w of layout.walls.filter(([ax])=>ax===hallBack)) wall(mesh,w.slice(0,2),w.slice(2),3.48);
  const side=studio.width/2;
  spanBox(mesh,[hallBack,studio.z-side],[hallBack,studio.z+side],studio.height,3.48,.15,C.limewash);
  for (const z of [studio.z-side,studio.z+side]) mesh.box(.192,studio.height,.064,hallBack,studio.height/2,z,dark(C.limewash,.84));
  mesh.box(.200,.064,studio.width,hallBack,studio.height,studio.z,dark(C.limewash,.84));
}

function arc({halfDepth,crown,spring},z) {
  const rise=crown-spring, radius=(halfDepth*halfDepth+rise*rise)/(2*rise);
  return crown+Math.sqrt(radius*radius-z*z)-radius;
}

function roofDeck(timber, structure, config) {
  const {west,east,halfDepth,spring,trussStations}=config;
  const boards=49;
  for (let i=0;i<boards;i++) {
    const z0=-halfDepth+2*halfDepth*i/boards, z1=-halfDepth+2*halfDepth*(i+1)/boards;
    for (let x0=west, j=0;x0<east;j++) {
      const x1=Math.min(east,x0+(j===0?1.23+sample(i,3)*2.13:3.2));
      timber.quad([x0,arc(config,z0),z0],[x1-.008,arc(config,z0),z0],
        [x1-.008,arc(config,z1-.011),z1-.011],[x0,arc(config,z1-.011),z1-.011],
        dark(C.oldWood,.73+.46*sample(i,j)),DOWN);
      x0=x1;
    }
    if (i%4===0) structure.box(east-west,.104,.075,(east+west)/2,arc(config,z0)-.12,z0,C.timber);
  }
  const count=12;
  for (const x of trussStations) {
    structure.box(.132,.174,halfDepth*2,x,4.285,0,C.truss);
    structure.box(.193,.039,halfDepth*2,x,4.199,0,C.frame);
    for (let j=0;j<count;j++) {
      const a=-halfDepth+2*halfDepth*j/count, b=-halfDepth+2*halfDepth*(j+1)/count;
      const ya=arc(config,a)-.135, yb=arc(config,b)-.135;
      structure.beam([x,ya,a],[x,yb,b],.065,.065,C.truss,4);
      structure.beam([x,4.355,a],[x,ya,a],.032,.032,C.truss,5);
      structure.beam([x,4.355,j<count/2?a:b],[x,j<count/2?yb:ya,j<count/2?b:a],.036,.036,C.truss,5);
    }
    for (const side of [-1,1]) structure.box(.31,.275,.205,x,spring-.56,side*(halfDepth-.11),C.truss);
  }
  for (const end of [west,east]) {
    for (let i=0;i<boards;i++) {
      const z0=-halfDepth+2*halfDepth*i/boards, z1=-halfDepth+2*halfDepth*(i+1)/boards;
      structure.quad([end,spring,z0],[end,spring,z1],[end,arc(config,z1),z1],
        [end,arc(config,z0),z0],C.limewash,[end<0?1:-1,0,0]);
    }
  }
}

function galleryLighting(structure, glow, group, config) {
  const rails=[-5.24,5.19];
  for (const z of rails) for (const x of [-5.34,.17,5.66]) {
    const top=arc(config,z)-.14;
    structure.box(3.83,.058,.053,x,3.88,z,C.frame);
    for (const side of [-1,1]) structure.beam([x+side*1.60,top,z],[x+side*1.60,3.89,z],.007,.007,C.darkSteel,5);
    for (let i=0;i<5;i++) {
      const tipX=x+(i-2)*.82;
      const side=Math.sign(z), swing=(i%2?.09:-.06);
      const tip=[tipX+swing,3.39,z+side*.075];
      structure.beam([tipX,3.88,z],[tipX+swing*.6,3.57,z+side*.021],.010,.009,C.frame,5);
      structure.beam([tipX+swing*.6,3.57,z+side*.021],tip,.010,.008,C.frame,5);
      structure.beam(tip,[tip[0],3.333,z+side*.135],.042,.037,C.frame,10);
      glow.beam([tip[0],3.333,z+side*.135],[tip[0],3.321,z+side*.147],.030,.029,C.lamp,10);
    }
  }
  for (const x of config.trussStations) {
    for (const z of [-3.52,0,3.52]) {
      structure.box(.06,.132,.056,x,4.11,z,C.frame);
      structure.beam([x,4.07,z],[x+.052,3.98,z-.02],.065,.052,C.truss,10);
      glow.beam([x+.052,3.98,z-.02],[x+.056,3.967,z-.023],.042,.040,C.lamp,10);
    }
  }
  for (const [x,z] of [[-12.5,1.4],[-4.94,-4.78],[-.42,-4.56],[5.20,-4.55],[6.40,4.43],[12.2,-3.6],[14.9,3.5]]) {
    const light=new THREE.PointLight(z<0?0xe2efff:0xffefda,4.4,6.3,2);
    light.position.set(x,3.54,z);
    group.add(light);
  }
}

const artworkColours=[
  [0x2f5367,0x8cc2bd,0xa36e4f,0x415958,0x213c52], [0x62524a,0x8a6b4b,0xb2a17f,0x686751,0x262c2e],
  [0xbca88c,0x965f37,0x493d37,0x68765b,0x936652], [0x355769,0xc99765,0x6c4d38,0xa8aca0,0x587d81],
  [0x847358,0x698c91,0xbf955e,0x553a35,0xa8a682], [0x70535b,0xa7938d,0x3e4b52,0xb2a58e,0x574f42],
];

function framedArtwork(mesh,x,y,z,w,h,direction,index,{mat=true,mark=true}={}) {
  const normal=[0,0,direction];
  const panel=(a,b,c,d,dz,colour)=>mesh.quad([x+a,y+c,z+direction*dz],[x+b,y+c,z+direction*dz],
    [x+b,y+d,z+direction*dz],[x+a,y+d,z+direction*dz],colour,normal);
  mesh.box(w+.041,h+.041,.047,x,y,z,C.frame);
  const inset = mat ? .105 : .018;
  const a=-w/2+inset, b=w/2-inset, c=-h/2+inset, d=h/2-inset;
  if (mat) panel(-w/2+.032,w/2-.032,-h/2+.032,h/2-.032,.026,C.white);
  const tones=artworkColours[index%artworkColours.length].map(rgb);
  panel(a,b,c,d,.031,tones[0]);
  // Original geometric studies stand in for the rotating local exhibitions.
  for (let i=0;i<18;i++) {
    const u0=a+(b-a)*sample(i,index+11), v0=c+(d-c)*sample(i+12,index*3+1);
    const u1=Math.min(b,u0+(b-a)*(.08+.31*sample(i,index+3)));
    const v1=Math.min(d,v0+(d-c)*(.10+.28*sample(index+i,3)));
    const depth=.034+i*.0004, tint=tones[(i+1)%tones.length];
    if (i%3===0) panel(u0,u1,v0,v1,depth,tint);
    else mesh.tri([x+u0,y+v0,z+direction*depth],[x+u1,y+v0,z+direction*depth],
      [x+u0+(u1-u0)*.61,y+v1,z+direction*depth],tint,normal);
  }
  if (mark) {
    const left=w*.25-.039, bottom=-h/2-.112;
    panel(left,left+.173,bottom,bottom+.072,.028,C.white);
    for (let i=0;i<3;i++) panel(left+.016,left+.149-i*.027,bottom+.016+i*.014,bottom+.019+i*.014,
      .030,dark(C.base,1.23));
  }
}

function exhibitionWalls(body) {
  for (const [i,x] of [-6.47,-5.52,-4.60,-3.63,-2.60].entries()) {
    framedArtwork(body,x,1.624,-6.413,.65+(i%3)*.055,.68,1,1+i,{mat:false});
  }
  for (const [i,x,w,h] of [[0,-.12,.66,1.58],[0,1.17,1.82,1.55],[3,2.65,.79,1.52]]) {
    framedArtwork(body,x,1.71,-6.413,w,h,1,i,{mat:false});
  }
  for (const [x,y,w,h,i] of [[5.17,1.72,.55,.65,4],[5.80,1.55,.42,.44,5],[6.11,2.01,.55,.68,2],[6.85,1.67,.60,.77,3],
    [8.20,1.59,.70,.62,1],[-6.04,1.72,.99,.83,4],[-4.47,1.74,1.15,.87,0],[-2.62,1.71,1.09,.93,2],
    [-.78,1.76,.96,.92,3],[1.92,1.73,1.33,.92,2],[4.25,1.72,1.29,.78,5],[7.53,1.70,.87,.69,1]]) {
    const z=x>=5.16 && x<=6.86 ? -6.414 : 6.414;
    framedArtwork(body,x,y,z,w,h,z<0?1:-1,i);
  }
}

function timberShelf(body, x, z, w, d, h) {
  body.box(w,.090,d,x,.097,z,C.walnut);
  body.box(w,.077,d,x,h-.045,z,C.walnut);
  for (const side of [-1,1]) body.box(.068,h-.10,d,x+side*(w/2-.025),h/2+.025,z,C.walnut);
  body.box(.055,h-.078,d-.040,x,h/2+.011,z,dark(C.walnut,.81));
  body.box(w-.076,h-.116,.036,x,h/2+.02,z-d/2+.046,dark(C.walnut,.68));
  for (const y of [.64,1.28,1.81]) body.box(w-.098,.044,d-.022,x,y,z,C.walnut);
}

function wovenFabric(fibre, x, z) {
  const stripes=[0x172a58,0x254a75,0xbd9848,0x6c526d,0x272f64,0x809db7,0xb89a5d,
    0x2e3765,0x825b65,0x42546e,0xc0a967,0x182a53,0x3f506f].map(rgb);
  const edge=(s,t)=>{
    const bias=s-.50, fold=Math.sin(s*18.8+t*2.8)+.45*Math.sin(s*33.2-t*3.61);
    const roll=Math.max(0,1-t*7)*.038;
    const fall=Math.max(0,t-.59);
    return [x+bias*(.72-.074*t)+.109*t+.026*Math.sin(t*4),
      1.329+(1-t)*.102+fold*(.019+.043*fall)+roll-.87*fall*fall-.321*fall,
      z+t*.656+.030*Math.cos(s*21.4)*(t+.25)];
  };
  const normal=(s,t)=>{
    const a=new THREE.Vector3(...edge(s+.001,t)).sub(new THREE.Vector3(...edge(s-.001,t)));
    const b=new THREE.Vector3(...edge(s,t+.001)).sub(new THREE.Vector3(...edge(s,t-.001)));
    return b.cross(a).normalize().toArray();
  };
  const columns=45, rows=29;
  for (let i=0;i<columns;i++) for (let j=0;j<rows;j++) {
    const tone=stripes[Math.floor((i+Math.floor(i/9))/3)%stripes.length];
    const colour=dark(tone,.83+.16*sample(i,j)+(j%2)*.06);
    const a=i/columns, b=(i+1)/columns, c=j/rows, d=(j+1)/rows;
    const corners=[edge(a,c),edge(b,c),edge(b,d),edge(a,d)];
    const n=[normal(a,c),normal(b,c),normal(b,d),normal(a,d)];
    fibre.tri(corners[0],corners[1],corners[2],colour,UP,n[0],n[1],n[2]);
    fibre.tri(corners[0],corners[2],corners[3],colour,UP,n[0],n[2],n[3]);
  }
  for (let i=0;i<59;i++) {
    const s=i/58, [a,b,c]=edge(s,1), length=.065+.111*sample(i,3);
    const colour=stripes[(i*3+1)%stripes.length];
    const middle=[a+.015*Math.sin(i),b-length*.58,c+.042+sample(i,7)*.017];
    const tip=[middle[0]+.013*Math.cos(i*3),b-length,c+.028+sample(i,5)*.068];
    fibre.beam([a,b,c],middle,.0046,.0042,colour,5);
    fibre.beam(middle,tip,.0042,.0022,colour,5);
  }
}

function smallVase(body,glass,x,y,z,index,scale=1) {
  const colours=[0x324b8d,0xa77c50,0x46949b,0x71887e,0x4d687e,0x855950];
  const glassVase=index%3!==1;
  const mat=glassVase?glass:body;
  const col=rgb(colours[index%colours.length]);
  mat.loft([[0,.045,.044],[.052,.078,.073],[.143,.083,.085],[.207,.047,.052],[.240,.039,.039]],
    16,col,M(x,y,z,0,0,index%2?.051:-.029,scale,scale,scale));
  body.loft([[.218,.043,.041],[.230,.046,.046],[.241,.041,.043]],12,
    dark(col,1.20),M(x,y,z,0,0,0,scale,scale,scale),false);
  if (glassVase) for (let i=0;i<13;i++) {
    const angle=i*2.49, at=.051+sample(i,index)*.115;
    body.geometry(new THREE.SphereGeometry(.010*scale,6,4),rgb([0xe0d4ba,0x324884,0xaa503e][i%3]),
      M(x+Math.cos(angle)*.070*scale,y+at*scale,z+Math.sin(angle)*.070*scale));
  }
}

function giftCabinet(body,fibre,glass,{x,z,w,d,h}) {
  timberShelf(body,x,z,w,d,h);
  body.box(w-.18,1.10,.009,x,1.22,z-d/2+.068,dark(C.white,.88));
  const clothX=x-.33;
  framedArtwork(body,clothX-.425,1.523,z-.238,.583,.552,1,2,{mark:false});
  wovenFabric(fibre,clothX,z-.068);
  for (const [i,p] of [x+.26,x+.51,x+.81,x+1.087].entries()) {
    smallVase(body,glass,p,1.304,z+.011,i,.66+(i%3)*.14);
  }
  for (const [i,p] of [x-.868,x-.57,x-.24].entries()) {
    body.loft([[0,.109,.087],[.017,.131,.102],[.059,.147,.118],[.070,.163,.129]],14,
      dark(C.oak,.80+i*.094),M(p,.666,z+.025,0,i*.35,0));
    body.beam([p-.047,.747,z-.068],[p+.119,.783,z+.095],.018,.026,dark(C.oak,.83+i*.095),8);
  }
  for (const [i,p] of [x+.22,x+.51,x+.82].entries()) {
    framedArtwork(body,p,.846,z-.095,.185,.238,1,i+3,{mark:false});
  }
}

function giftIsland(body,glass,p) {
  const {x,z,w,d}=p;
  body.box(w,.029,d,x,.844,z,C.walnut);
  body.box(w-.075,.672,d-.081,x,.386,z,dark(C.walnut,.92));
  body.box(w+.021,.035,d+.039,x,.886,z,C.oak);
  for (let i=0;i<6;i++) smallVase(body,glass,x+(i-2.5)*.284,.908,z+(i%2)*.155-.072,i+3,.66+sample(i,2)*.43);
  body.loft([[0,.185,.134],[.03,.21,.148],[.074,.226,.156]],14,C.oak,M(x-.60,.909,z-.151));
}

function artStand(body,glass,prop) {
  const {x,z,w,d,fixture}=prop;
  const wood=fixture==='wood sculpture plinth';
  const vase=fixture==='glazed ceramics plinth';
  if (!wood && !vase) {
    body.box(w,.078,d,x,.851,z,C.walnut);
    body.box(w-.09,.729,d-.18,x,.445,z,dark(C.oak,.80));
    for (let i=0;i<4;i++) framedArtwork(body,x+(i-1.5)*.334,1.030,z-.015,.276,.359,-1,i+1,{mark:false});
    return;
  }
  body.box(w,.895,d,x,.453,z,dark(C.white,.88));
  body.box(w+.026,.045,d+.021,x,.930,z,C.white);
  if (wood) {
    const trunks=[[0,0,.10],[.09,-.04,.06],[-.17,.11,.06]];
    for (const [u,v,r] of trunks) {
      body.beam([x,.958,z],[x+u,1.375+Math.abs(u),z+v],r,r*.37,dark(C.oldWood,1.11),7);
      body.beam([x+u,1.375+Math.abs(u),z+v],[x+u-.07,1.53+Math.abs(v),z+v+.08],r*.37,.019,C.oak,7);
    }
  } else {
    smallVase(body,glass,x-.104,.958,z+.017,0,1.39);
    smallVase(body,glass,x+.138,.958,z-.06,2,.84);
  }
}


function reception(body,{x,z,w,d}) {
  body.box(w-.071,.105,d-.063,x,.054,z,C.frame);
  body.box(w,.858,d,x,.518,z,dark(C.oak,.71));
  body.box(w+.079,.047,d+.081,x,.964,z,dark(C.walnut,.94));
  body.box(.355,.198,.025,x-.53,1.150,z-.090,C.frame,.135);
  body.box(.244,.028,.134,x-.53,.998,z-.067,C.frame);
  body.box(.179,.024,.231,x+.62,1.002,z+.19,C.white);
}

function galleryBench(body,{x,z,w,d}) {
  body.box(w,.073,d,x,.414,z,dark(C.oak,.78));
  body.box(w+.012,.018,d+.019,x,.460,z,C.oak);
  for (const side of [-1,1]) {
    const end=x+side*(w/2-.132);
    for (const sideZ of [-1,1]) body.box(.056,.374,.056,end,.218,z+sideZ*(d/2-.091),C.frame);
    body.box(.063,.053,d-.119,end,.194,z,C.frame);
  }
}

function easel(body,x,z,index) {
  const canvasColour=artworkColours[index%artworkColours.length].map(rgb);
  const base=.800, top=1.353;
  for (const side of [-1,1]) {
    body.beam([x+side*.127,base,z+.071],[x+side*.045,top,z-.071],.016,.012,C.oak,6);
  }
  body.beam([x,base,z-.211],[x,top-.037,z-.072],.017,.013,C.oak,6);
  body.box(.288,.027,.051,x,1.005,z+.075,C.oak);
  body.box(.263,.296,.015,x,1.169,z+.022,C.white,-.218,0,0);
  for (let i=0;i<4;i++) {
    body.box(.046+sample(i,index)*.036,.040+sample(i,index+1)*.035,.009,x+(.12*sample(i,index+3)-.05),
      1.066+.186*sample(index,i+4),z+.043,canvasColour[i],-.21,0,i*.33);
  }
}

function worktable(body,prop,index) {
  const {x,z,w,d}=prop;
  body.box(w,.055,.79,x,.763,z,C.board);
  body.box(w+.014,.016,.80,x,.797,z,dark(C.studio,.89));
  for (const side of [-1,1]) {
    const legX=x+side*(w/2-.175);
    for (const legZ of [-.289,.289]) body.beam([legX,.045,z+legZ],[legX,.737,z+legZ*.79],.019,.019,C.darkSteel,7);
    body.box(.046,.049,.556,legX,.526,z,C.darkSteel);
  }
  for (let i=0;i<4;i++) {
    const seatX=x+(i-1.5)*.73;
    easel(body,seatX,z-.072,index+i);
    body.box(.203,.008,.12,seatX+.151,.806,z+.231,C.white);
    for (let j=0;j<4;j++) {
      const tip=[seatX+.121+j*.034,.817,z+.231];
      const end=[tip[0]+.015,.819,tip[2]+.064];
      body.beam(tip,end,.006,.006,rgb([0x9c4b39,0x466563,0xc39e5d,0x3a5c7b][j]),5);
    }
    body.box(.344,.037,.327,seatX,.448,z+.533,C.frame);
    for (const side of [-1,1]) {
      body.box(.023,.434,.023,seatX+side*.136,.236,z+.570,C.frame);
      body.box(.023,.718,.024,seatX+side*.136,.376,z+.681,C.frame);
    }
    body.box(.321,.184,.036,seatX,.769,z+.691,C.frame);
  }
  if (d>.80) body.box(.08,.033,.083,x+w/2-.184,.820,z+.279,C.white);
}

function artRoomFixtures(body,glass,prop) {
  const {x,z,w,d,h,fixture}=prop;
  if (fixture==='studio materials cabinet') {
    timberShelf(body,x,z,w,d,h);
    for (let i=0;i<3;i++) smallVase(body,glass,x-.42+i*.356,.658,z+.016,i+2,.78);
    for (let i=0;i<4;i++) body.box(.201,.228,.162,x-.526+i*.342,1.415,z-.047,
      dark(C.studio,.66+sample(i,5)*.34));
  } else {
    body.box(w,.828,d,x,.426,z,C.white);
    body.box(w+.057,.052,d+.036,x,.879,z,C.board);
    body.box(.37,.021,.613,x,.901,z-.61,C.steel);
    body.box(.283,.009,.505,x,.916,z-.61,C.darkSteel);
    body.beam([x-.121,.933,z-.61],[x-.121,1.159,z-.61],.018,.018,C.steel,8);
    body.beam([x-.121,1.159,z-.61],[x+.041,1.209,z-.61],.018,.016,C.steel,8);
  }
}

function concreteFloor(mesh,{west,east,halfDepth}) {
  const xCuts=[west,-10.19,-6.93,-2.54,1.82,6.203,10.53,14.94,east];
  const zCuts=[-halfDepth,-3.88,-.02,3.80,halfDepth];
  plane(mesh,west,east,-halfDepth,halfDepth,.001,dark(C.concrete,.71));
  for (let i=0;i<xCuts.length-1;i++) for (let j=0;j<zCuts.length-1;j++) {
    const source=j===1||j===2?rgb(0xaca28e):C.concrete;
    plane(mesh,xCuts[i]+.007,xCuts[i+1]-.007,zCuts[j]+.007,zCuts[j+1]-.007,.005,
      dark(source,.89+sample(i,j)*.24));
  }
}

function concreteFinish() {
  const mat=new THREE.MeshPhongMaterial({vertexColors:true,specular:0x6e6960,shininess:50});
  mat.customProgramCacheKey=()=> 'cultural-corner-polished-floor';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 concretePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nconcretePoint = position.xz;');
    shader.fragmentShader='varying vec2 concretePoint;\n'+shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      vec2 s = concretePoint;
      float cloud = cos(s.x * 4.22 + .91*sin(s.y*1.62)) * sin(s.y*4.81 + cos(s.x*1.41));
      float mottle = cos(s.x * 29.0 - cos(s.y*23.6)) * sin(s.y*27.3 + s.x*13.5);
      vec2 p = floor(s*144.0);
      float grit = fract(sin(dot(p,vec2(19.19,87.43)))*34345.8);
      diffuseColor.rgb *= 0.98 + 0.072*cloud + 0.044*mottle + 0.071*(grit-0.5);
    `);
  };
  return mat;
}

function textileFinish() {
  const material = new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
    specular:0x686056,shininess:16});
  material.customProgramCacheKey=()=> 'cultural-corner-textile-weave';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 threadPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nthreadPoint = vec2(position.x, position.y * -0.36 + position.z);');
    shader.fragmentShader='varying vec2 threadPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      vec2 warp = threadPoint * vec2(320.0, 394.0);
      float weave = cos(warp.x*6.283) * sin(warp.y*6.283);
      float cross = cos(warp.y*6.283);
      float detail = 1.0 - smoothstep(0.44, 2.0, max(fwidth(warp.x), fwidth(warp.y)));
      diffuseColor.rgb *= 0.98 + detail * (0.22 * weave + 0.07 * cross);
    `);
  };
  return material;
}

function hideAbove(material,height) {
  material.customProgramCacheKey=()=> `cultural-corner-roof-${height}`;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>\nif (cameraPosition.y > ${height.toFixed(3)}) discard;`);
  };
  return material;
}

export function buildCulturalCorner(layout) {
  const body=new Mesher(), fibre=new Mesher(), glass=new Mesher(), glow=new Mesher();
  const floor=new Mesher(), timber=new Mesher(), structure=new Mesher(), roofLights=new Mesher();
  const config=layout.culturalCorner;
  const group=new THREE.Group();
  group.name='Cultural Corner Art Guild & Gallery';
  group.position.y=layout.levelY;
  concreteFloor(floor,config);
  envelope(body,glass,glow,layout);
  roofDeck(timber,structure,config);
  galleryLighting(structure,roofLights,group,config);
  exhibitionWalls(body);
  for (const [i,p] of layout.props.entries()) {
    if (p.fixture==='woven textile cabinet') giftCabinet(body,fibre,glass,p);
    else if (p.fixture==='gift display island') giftIsland(body,glass,p);
    else if (p.kind==='sales-desk') reception(body,p);
    else if (p.kind==='chair') galleryBench(body,p);
    else if (p.kind==='display-case') artStand(body,glass,p);
    else if (p.kind==='art worktable') worktable(body,p,i);
    else if (p.kind==='gallery print wall') {
      body.box(p.w,p.h,.143,p.x,p.h/2,p.z,C.white);
      body.box(p.w+.128,.053,p.d,p.x,.036,p.z,C.base);
      for (const side of [-1,1]) for (const [j,offset] of [-.688,0,.688].entries()) {
        framedArtwork(body,p.x+offset,1.673,p.z+side*.075,.514,.688,side,1+j+(side===-1?2:0));
      }
    } else artRoomFixtures(body,glass,p);
  }
  const add=(mesher,name,material)=>{
    const mesh=new THREE.Mesh(mesher.build(),material);
    mesh.name=name;
    group.add(mesh);
  };
  add(body,'interior-lit',new THREE.MeshLambertMaterial({vertexColors:true}));
  add(floor,'Cultural Corner polished concrete',concreteFinish());
  add(fibre,'Cultural Corner handwoven shop textile',textileFinish());
  add(glow,'Cultural Corner window light and exit marker',new THREE.MeshBasicMaterial({vertexColors:true,
    side:THREE.DoubleSide,toneMapped:false}));
  add(glass,'Cultural Corner gallery glazing and blown glass',new THREE.MeshPhongMaterial({vertexColors:true,
    side:THREE.DoubleSide,transparent:true,opacity:.28,depthWrite:false,specular:0xb8d5e4,shininess:88}));
  const cutoff=config.crown+.15;
  add(timber,'Cultural Corner barreled timber ceiling',hideAbove(new THREE.MeshPhongMaterial({vertexColors:true,
    specular:0x5e503f,emissive:0x29211b,emissiveIntensity:.2,shininess:19}),cutoff));
  add(structure,'Cultural Corner black trussing and tracks',hideAbove(new THREE.MeshLambertMaterial({vertexColors:true}),cutoff));
  add(roofLights,'Cultural Corner hanging spotlights',hideAbove(new THREE.MeshBasicMaterial({vertexColors:true,
    toneMapped:false}),cutoff));
  return group;
}
