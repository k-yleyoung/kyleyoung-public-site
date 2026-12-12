import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const rgb = v => new THREE.Color(v).toArray();
const P = Object.fromEntries(Object.entries({
  mortar:0xb9ab97, brickA:0x8c4a34, brickB:0x9c5a3e, brickC:0x7a3f2e, brickD:0xa86d4f, limewash:0xd8cdbd,
  shiplap:0xf1eee6, gap:0x8f8b84, walnut:0x5a3a24, oak:0xa8794a, plankA:0x8a5a34, plankB:0x6f4527,
  deck:0x2b2a2a, joist:0x343231, iron:0x1d1d1f, steel:0xb9bcbd, chrome:0xd9dcdd, leather:0x5a3324,
  leatherHi:0x6d4030, soap:0x2f3133, cream:0xece3d3, white:0xf6f3ee, coffee:0x4a2a17, crema:0xc89a63,
  pastry:0xc98a43, kraft:0xb48a5a, black:0x141416, chalk:0xe9e6dc, leaf:0x3f6a35, pot:0x8c5c3e,
  glass:0xbfd6da, day:0xf3efe3, neon:0xfff3dc, warm:0xffd9a0,
  deckLt:0x9c958c, joistLt:0xb3aca2, felt:0x7d7f80, feltHi:0x93959a, violet:0x5b3a8c, amber:0xffc867, bloom:0xf2c531,
}).map(([k,v]) => [k,rgb(v)]));
const tint = (c,f) => c.map(v => Math.min(1,v*f));
const seed = (i,j) => { const s=Math.sin(i*127.1+j*311.7)*43758.5453; return s-Math.floor(s); };
const UP=[0,1,0];
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler();

const box = (m,w,h,d,x,y,z,c,ry=0) => m.box(w,h,d,x,y,z,c,0,ry);
const cyl = (m,r,h,x,y,z,c,seg=12,top=r) => m.geometry(new THREE.CylinderGeometry(top,r,h,seg),c,M(x,y,z));
const blob = (m,sx,sy,sz,x,y,z,c,ry=0) => m.geometry(new THREE.SphereGeometry(1,8,6),c,
  _m.clone().compose(new THREE.Vector3(x,y,z),_q.clone().setFromEuler(_e.set(0,ry,0)),new THREE.Vector3(sx,sy,sz)));
const flat = (m,x0,x1,z0,z1,y,c,n=UP) => m.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],c,n);
// Vertical face on plane x=const (normal ±X) or z=const (normal ±Z).
const faceX = (m,x,z0,z1,y0,y1,c,s) => m.quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],c,[s,0,0]);
const faceZ = (m,z,x0,x1,y0,y1,c,s) => m.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],c,[0,0,s]);
function disc(m,x,y,z,r,c,seg=14) {
  for (let i=0;i<seg;i++) {
    const a=i/seg*Math.PI*2, b=(i+1)/seg*Math.PI*2;
    m.tri([x,y,z],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],c,UP);
  }
}

function brickWall(m,axis,fixed,a0,a1,H,s,key) {
  const face = axis==='x' ? (u0,u1,y0,y1,c,d) => faceX(m,fixed+s*d,u0,u1,y0,y1,c,s)
                          : (u0,u1,y0,y1,c,d) => faceZ(m,fixed+s*d,u0,u1,y0,y1,c,s);
  face(a0,a1,0,H,P.mortar,.004);
  const pal=[P.brickA,P.brickB,P.brickC,P.brickD], course=.0762;
  for (let r=0;r*course<H;r++) {
    const header=r%6===0, len=header?.1:.2, step=len+.011;
    const y0=r*course+.005, y1=Math.min(H,y0+.0662);
    if (y1-y0<.012) continue;
    for (let u=a0-((r%2)*step/2), j=0; u<a1; u+=step, j++) {
      const lo=Math.max(a0,u), hi=Math.min(a1,u+len);
      if (hi-lo<.02) continue;
      const n=seed(r+key,j);
      let c=tint(pal[(n*4)|0],.84+.3*seed(j,r+key));
      if (y0>H-.75 && seed(j+7,r)>.55) c=tint(P.limewash,.88+.1*n);   // old paint residue near the top
      if (n>.975) { face(lo+.02,hi-.03,y0+.01,y1-.012,tint(P.brickC,.55),.006); continue; } // spalled
      face(lo,hi,y0,y1,c,.012+.007*seed(j,r*3));
    }
  }
}

function shiplap(m,x,z0,z1,H,s) {
  faceX(m,x+s*.004,z0,z1,0,H,P.gap,s);
  for (let r=0,y=0;y<H;r++,y+=.152) {
    const joint=z0+1.1+seed(r,3)*2.2;
    for (const [a,b] of [[z0,joint-.004],[joint+.004,z1]]) if (b>a) faceX(m,x+s*.016,a,b,y+.008,Math.min(H,y+.152),tint(P.shiplap,.95+.05*seed(r,a)),s);
  }
}

function floor(m,k) {
  flat(m,k.west,k.east,k.north,k.south,0,tint(P.plankB,.55));
  const parquetZ=k.south-1.8;
  for (let i=0,x=k.west;x<k.east;i++,x+=.132) {
    for (let j=0,z=k.north-seed(i,1)*1.6;z<parquetZ;j++) {
      const len=.9+seed(i,j)*1.5, z1=Math.min(parquetZ,z+len);
      if (z1>k.north) flat(m,x+.004,Math.min(k.east,x+.128),Math.max(k.north,z)+.003,z1-.003,.003,
        tint(seed(i,j+4)>.5?P.plankA:P.plankB,.82+.36*seed(j,i)));
      z=z1;
    }
  }
  for (let i=0,x=k.west;x<k.east-.01;i++,x+=.3) for (let j=0,z=parquetZ;z<k.south-.01;j++,z+=.3) {
    for (let s=0;s<4;s++) {
      const c=tint(P.oak,.72+.3*seed(i*4+s,j)), t=.075;
      if ((i+j)%2) flat(m,x+s*t+.003,Math.min(k.east,x+(s+1)*t)-.003,z+.003,Math.min(k.south,z+.3)-.003,.004,c);
      else flat(m,x+.003,Math.min(k.east,x+.3)-.003,z+s*t+.003,Math.min(k.south,z+(s+1)*t)-.003,.004,c);
    }
  }
}

function ceiling(m,glow,k,H) {
  flat(m,k.west,k.east,k.north,k.south,H,P.deckLt,[0,-1,0]);   // painted deck + joists, not a dark void
  for (let z=k.north+.3;z<k.south;z+=.61) box(m,k.east-k.west,.14,.05,0,H-.07,z,tint(P.joistLt,.92+.12*seed(z,1)));
  m.beam([.85,H-.42,k.north+.1],[.85,H-.42,k.south-.2],.21,.21,tint(P.steel,.7),12);
  for (let z=k.north+1;z<k.south;z+=2.4) m.beam([.85,H-.2,z],[.85,H-.63,z],.008,.008,P.iron,4);
}

function pendant(m,glow,x,z,H,drop) {
  m.beam([x,H,z],[x,H-drop,z],.006,.006,P.iron,4);
  m.geometry(new THREE.CylinderGeometry(.03,.17,.19,14,1,true),P.iron,M(x,H-drop-.09,z));
  cyl(glow,.055,.07,x,H-drop-.17,z,P.warm,8);
}

// Vertical disc / jagged rosette on plane x=fixed or z=fixed; (u,v) = (along-wall, height).
function vdisc(m,axis,fixed,u,v,r,c,s,seg=18,jag=0,r0=0) {
  const n=axis==='x'?[s,0,0]:[0,0,s], pt=(a,rr)=>axis==='x'?[fixed,v+Math.sin(a)*rr,u+Math.cos(a)*rr]:[u+Math.cos(a)*rr,v+Math.sin(a)*rr,fixed];
  for (let i=0;i<seg;i++) {
    const a=i/seg*Math.PI*2, b=(i+1)/seg*Math.PI*2, ra=r*(1+jag*(i%2)), rb=r*(1+jag*((i+1)%2));
    if (r0>0) m.quad(pt(a,r0),pt(a,ra),pt(b,rb),pt(b,r0),c,n); else m.tri(pt(0,0),pt(a,ra),pt(b,rb),c,n);
  }
}

// Original street scene painted behind the glazing: cool morning sky, far tree line, low brick
// storefronts across the street, parked cars and the sidewalk. Layered planes give parallax.
function outsideView(g,k,H) {
  const S=k.south, W=k.west, E=k.east, sky=[[.70,.77,.82],[.64,.72,.80],[.57,.67,.77],[.50,.61,.73]];
  sky.forEach((c,i) => faceZ(g,S+.28,W,E,1.7+i*(H-1.7)/4,1.7+(i+1)*(H-1.7)/4,c,-1));
  faceZ(g,S+.28,W,E,1.0,1.7,[.72,.77,.80],-1);
  for (let i=0;i<16;i++) { const r=.28+.2*seed(i,5), x=Math.min(E-.6,Math.max(W+.6,W+(i+.5)*(E-W)/16+(seed(i,2)-.5)*.3));
    vdisc(g,'z',S+.26,x,1.55+.25*seed(i,3),r,tint([.30,.40,.40],.85+.25*seed(i,7)),-1,10,.08); }
  for (let i=0,x=W-.2;x<E;i++) { const w=1.1+seed(i,11)*1.2, h=1.35+seed(i,12)*1.2, x1=Math.min(E,x+w);
    const c=[[.55,.42,.38],[.62,.58,.52],[.48,.45,.47],[.58,.47,.40]][i%4];
    faceZ(g,S+.22,Math.max(W,x),x1,1.0,1+h,c,-1); faceZ(g,S+.215,Math.max(W,x),x1,1+h-.08,1+h,tint(c,.8),-1);
    for (let wx=x+.18;wx<x1-.2;wx+=.36) for (let wy=1.3;wy<.75+h;wy+=.45) faceZ(g,S+.215,Math.max(W,wx),wx+.18,wy,wy+.24,[.33,.39,.45],-1);
    faceZ(g,S+.214,Math.max(W,x+.1),x1-.1,1.0,1.18,[.34,.36,.38],-1); x=x1+.05; }
  faceZ(g,S+.2,W,E,.62,1.0,[.40,.43,.46],-1);   // street
  for (let x=W+.3;x<E;x+=1.4) faceZ(g,S+.195,x,x+.6,.8,.82,[.70,.68,.58],-1);
  [[W+.9,[.32,.40,.52]],[(W+E)/2+.4,[.66,.68,.70]],[E-1.1,[.50,.24,.22]]].forEach(([cx,c],i) => {
    const z=S+.16, l=1.7-.2*(i%2);
    faceZ(g,z,cx-l/2,cx+l/2,.42,.74,c,-1); faceZ(g,z-.005,cx-l*.3,cx+l*.28,.74,.98,tint(c,.9),-1);
    faceZ(g,z-.008,cx-l*.26,cx+l*.24,.77,.95,[.30,.36,.42],-1);
    for (const t of [-.32,.3]) vdisc(g,'z',z-.01,cx+t*l,.44,.13,[.10,.10,.11],-1,10);
  });
  faceZ(g,S+.12,W,E,.38,.62,[.58,.60,.60],-1); faceZ(g,S+.115,W,E,.36,.4,[.46,.47,.47],-1);   // curb + walk
  faceZ(g,S+.1,W,E,0,.38,[.62,.63,.62],-1);
}

function storefront(m,glass,glow,k,H) {
  const z=k.south, d=k.door, gaps=[[k.west,d-.6],[d+.6,k.east]];
  outsideView(glow,k,H);
  for (const [a,b] of gaps) {
    box(m,b-a,.45,.12,(a+b)/2,.225,z,P.black);
    faceZ(glass,z-.02,a,b,.45,2.85,P.glass,-1);
    for (let u=a;u<=b+.01;u+=(b-a)/Math.max(1,Math.round((b-a)/1.2))) box(m,.06,H,.1,u,H/2,z-.03,P.black);
  }
  box(m,k.east-k.west,.07,.12,0,2.88,z-.03,P.black);
  faceZ(glass,z-.02,k.west,k.east,2.92,H-.08,P.glass,-1);
  for (const s of [-1,1]) box(m,.07,2.32,.12,d+s*.57,1.16,z-.03,P.black);
  box(m,1.2,.08,.12,d,2.34,z-.03,P.black);
  // glazed double door: slim black stiles, kick rail, glass, chrome pulls
  for (const s of [-1,1]) { const c=d+s*.28;
    for (const t of [-1,1]) box(m,.05,2.26,.05,c+t*.25,1.14,z-.04,P.black);
    box(m,.55,.2,.05,c,.12,z-.04,P.black); box(m,.55,.05,.05,c,2.27,z-.04,P.black);
    faceZ(glass,z-.04,c-.23,c+.23,.22,2.25,P.glass,-1);
    m.beam([d+s*.08,.85,z-.09],[d+s*.08,1.35,z-.09],.012,.012,P.chrome,6); }
  box(m,1.2,.012,.2,d,.006,z-.08,P.steel);
}

function art(m,glow,k) {
  const x=k.west+.07;
  [[-4.6,0],[-2.95,1]].forEach(([zc,v]) => {
    box(m,.04,1.06,.86,x,1.82,zc,P.black);
    faceX(m,x+.022,zc-.36,zc+.36,1.36,2.28,P.white,1);
    faceX(m,x+.024,zc-.3,zc+.3,1.42,2.22,tint(P.black,1.4),1);
    for (let i=0;i<7;i++) {   // original nocturne: stacked ridge lines and a pale moon/sun
      const y=1.55+i*.085+(v?.03:0), w=.26-i*.03+seed(i,v)*.05;
      faceX(m,x+.026,zc-w,zc+w*(v?.6:1.1),y,y+.012,tint(P.cream,.55+i*.06),1);
    }
    faceX(m,x+.027,zc+(v?-.15:.12)-.05,zc+(v?-.15:.12)+.05,2.05,2.15,P.cream,1);
  });
}

function chair(m,x,z,ry) {
  const c=Math.cos(ry), s=Math.sin(ry), at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  cyl(m,.2,.035,x,.46,z,P.walnut,12);
  for (const [u,v] of [[-.14,-.14],[.14,-.14],[-.14,.14],[.14,.14]]) {
    const [px,pz]=at(u,v), [fx,fz]=at(u*1.25,v*1.25); m.beam([fx,0,fz],[px,.45,pz],.014,.014,P.walnut,5);
  }
  const back=[[-.17,.17],[-.13,.2],[0,.22],[.13,.2],[.17,.17]];
  for (const [u,v] of [back[0],back[4]]) { const [px,pz]=at(u,v); m.beam([px,.46,pz],[px,.88,pz],.012,.012,P.walnut,5); }
  for (let i=1;i<back.length;i++) for (const y of [.86,.7]) {
    const [ax,az]=at(...back[i-1]), [bx,bz]=at(...back[i]); m.beam([ax,y,az],[bx,y,bz],.012,.012,P.walnut,5);
  }
}

function dishes(m,x,y,z,n) {
  const kind=(n*5)|0;
  cyl(m,.075,.008,x,y+.004,z,P.white,14);
  if (kind<2) { cyl(m,.045,.075,x,y+.045,z,P.white,12,.05); disc(m,x,y+.083,z,.044,kind?P.coffee:P.crema,10);
    if (!kind) disc(m,x,y+.084,z,.018,P.cream,8); m.beam([x+.05,y+.03,z],[x+.065,y+.065,z],.008,.008,P.white,4); }
  else if (kind<4) { cyl(m,.1,.01,x,y+.006,z,P.cream,14); blob(m,.07,.025,.03,x,y+.032,z,P.pastry,n*3); }
  else { cyl(m,.035,.13,x,y+.07,z,P.white,10,.042); cyl(m,.043,.012,x,y+.14,z,P.black,10); }
}

function furnish(m,glow,pools,shade,k,layout) {
  for (const p of layout.props) {
    const {x,z,w,d}=p;
    if (p.kind==='banquette') {
      box(m,w,.42,d,x,.21,z,tint(P.walnut,.7));
      for (let i=0;i<Math.round(d/.75);i++) {
        const zz=z-d/2+.375+i*.75;
        box(m,w-.06,.1,.72,x+.01,.47,zz,tint(P.leather,.95+.1*seed(i,2)));
        box(m,.14,.5,.72,k.west+.09,.78,zz,tint(P.leatherHi,.92+.12*seed(i,5)),0);
        for (const [dy,dz] of [[.62,-.18],[.62,.18],[.86,0]]) blob(m,.012,.012,.012,k.west+.165,dy,zz+dz,P.black);
      }
    } else if (p.kind==='cafe-set') {
      const tx=x-.25; cyl(m,.33,.035,tx,.75,z,tint(P.walnut,1.15),20);
      cyl(m,.03,.73,tx,.37,z,P.iron,6); cyl(m,.2,.025,tx,.012,z,P.iron,12);
      chair(m,x+.38,z,Math.PI/2);
      dishes(m,tx-.1,.77,z-.08,seed(x,z)); dishes(m,tx+.12,.77,z+.1,seed(z,x));
      disc(shade,tx,.006,z,.45,P.black);
    } else if (p.kind==='communal-table') {
      box(m,.9,.06,d,x,.75,z,tint(P.oak,.9));
      for (let i=0;i<9;i++) box(m,.004,.061,d,x-.45+i*.1125,.751,z,tint(P.walnut,.8));
      for (const s of [-1,1]) for (const t of [-1,1]) box(m,.08,.72,.08,x+s*.36,.36,z+t*(d/2-.12),P.walnut);
      for (const s of [-1,1]) { box(m,.3,.05,d-.2,x+s*.47,.45,z,P.oak); box(m,.06,.43,d-.5,x+s*.47,.22,z,P.walnut); }
      for (let i=0;i<4;i++) dishes(m,x+(i%2?.22:-.22),.78,z-.9+i*.6,seed(i,9));
      flat(shade,x-.6,x+.6,z-d/2,z+d/2,.006,P.black);
    } else if (p.kind==='window-bar') {
      box(m,w,.05,.38,x,1.05,z+.22,tint(P.oak,1.05));
      for (let u=x-w/2+.25;u<x+w/2;u+=.9) box(m,.04,.2,.3,u,.95,z+.25,P.iron);
      for (let i=0;i<Math.max(2,Math.floor(w/.62));i++) {
        const sx=x-w/2+.34+i*.62; cyl(m,.17,.05,sx,.75,z-.18,P.walnut,14);
        for (const a of [0,1,2,3]) { const ax=Math.cos(a*Math.PI/2+.78)*.15, az=Math.sin(a*Math.PI/2+.78)*.15;
          m.beam([sx+ax*1.3,0,z-.18+az*1.3],[sx+ax*.7,.73,z-.18+az*.7],.012,.012,P.iron,4); }
      }
      dishes(m,x-.3,1.075,z+.2,.1); dishes(m,x+.5,1.075,z+.24,.9);
    } else if (p.kind==='lounge') {
      lounge(m,glow,pools,shade,k,p);
    } else if (p.kind==='retail-shelf') {
      for (const s of [-1,1]) box(m,.04,p.h,d,x+s*w/2,p.h/2,z,P.iron);
      for (let i=0;i<4;i++) { const y=.3+i*.45; box(m,w,.03,d,x,y,z,P.oak);
        for (let j=0;j<5;j++) box(m,.11,.22,.08,x-w/2+.1+j*.155,y+.125,z+.05,tint(j%2?P.kraft:P.black,1+.15*seed(i,j))); }
    } else if (p.kind==='planter') {
      cyl(m,.2,.42,x,.21,z,P.pot,14,.24);
      m.beam([x,.42,z],[x,1.05,z],.02,.015,P.walnut,5);
      for (let i=0;i<14;i++) blob(m,.11,.05,.07,x+(seed(i,1)-.5)*.5,.85+seed(i,2)*.45,z+(seed(i,3)-.5)*.5,tint(P.leaf,.8+.4*seed(i,4)),i);
    } else if (p.kind==='condiments') {
      box(m,w,.92,d,x,.46,z,tint(P.walnut,.9)); box(m,w+.02,.04,d+.02,x,.94,z,P.soap);
      for (let i=0;i<3;i++) cyl(m,.06,.26,x,1.09,z-.3+i*.3,i?P.chrome:P.black,12);
      for (let i=0;i<5;i++) cyl(m,.04,.12,x-.15,1.02,z-.32+i*.16,P.white,8);
    } else if (p.kind==='back-bar') backBar(m,glow,k,p);
    else if (p.kind==='bar') counter(m,glow,k,p);
  }
}

function plant(m,x,z,s=1) {
  cyl(m,.16*s,.36*s,x,.18*s,z,P.pot,12,.2*s);
  for (let i=0;i<12;i++) blob(m,.1*s,.05*s,.07*s,x+(seed(i,x)-.5)*.42*s,(.5+seed(i,2)*.5)*s,z+(seed(i,z)-.5)*.42*s,tint(P.leaf,.8+.45*seed(i,4)),i);
}
function flowers(m,x,y,z) {
  cyl(m,.045,.16,x,y+.08,z,P.white,10,.035);
  for (let i=0;i<7;i++) { const a=i*2.4, r=.03+.05*seed(i,x);
    blob(m,.035,.03,.035,x+Math.cos(a)*r,y+.22+.06*seed(i,3),z+Math.sin(a)*r,tint(P.bloom,.9+.2*seed(i,5)),i); }
}
// Gray upholstered armchair; local +z is the seat front.
function armchair(m,shade,x,z,ry) {
  const c=Math.cos(ry), s=Math.sin(ry), at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  const put=(w,h,d,u,y,v,col)=>{ const [px,pz]=at(u,v); box(m,w,h,d,px,y,pz,col,ry); };
  put(.74,.2,.72,0,.25,0,P.felt); put(.58,.12,.6,0,.41,.04,P.feltHi);
  put(.74,.46,.16,0,.6,-.3,P.felt); put(.58,.34,.08,0,.6,-.2,P.feltHi);
  for (const t of [-1,1]) put(.12,.26,.68,t*.33,.48,0,tint(P.felt,1.05));
  for (const [u,v] of [[-.3,-.28],[.3,-.28],[-.3,.28],[.3,.28]]) { const [px,pz]=at(u,v); cyl(m,.02,.15,px,.075,pz,P.walnut,6,.014); }
  disc(shade,x,.007,z,.5,P.black,14);
}
function lounge(m,glow,pools,shade,k,p) {
  // In the front corner both armchairs face the aisle, angled in toward the table.
  const {x,z}=p;
  for (const side of [-1,1]) armchair(m,shade,x+.08,z+side*.615,-Math.PI/2-side*.18);
  const tx=x-.13, tz=z;
  cyl(m,.235,.04,tx,.52,tz,tint(P.oak,1.05),18);
  cyl(m,.035,.5,tx,.25,tz,P.walnut,8); cyl(m,.16,.025,tx,.012,tz,P.walnut,12);
  dishes(m,tx-.08,.54,tz+.06,.2); flowers(m,tx+.1,.54,tz-.06);
  disc(shade,tx,.006,tz,.32,P.black,14);
  const lx=k.east-.31;
  box(m,.28,.58,.58,lx,.29,z,P.walnut);
  box(m,.32,.035,.61,lx,.59,z,P.oak);
  cyl(m,.082,.14,lx,.68,z,P.cream,12,.046);
  cyl(m,.015,.18,lx,.83,z,P.iron,8);
  cyl(glow,.115,.16,lx,.96,z,P.amber,16,.09);
  // Warm spill on the brick behind the lamp.
  for(let i=1;i<=10;i++) vdisc(pools,'x',k.east-.025,z,.99,i*.048,tint(P.amber,.0018),-1);
}

function emblem(m,k,zc,yc) {   // original round KC café mark on the white plank wall
  const x=k.east-.03;
  vdisc(m,'x',x,zc,yc,.56,P.violet,-1,32); vdisc(m,'x',x-.006,zc,yc,.5,P.white,-1,32,0,.47);
  const bar=(u0,v0,u1,v1)=>m.beam([x-.02,yc+v0,zc+u0],[x-.02,yc+v1,zc+u1],.028,.028,P.white,6);
  bar(-.24,-.2,-.24,.2); bar(-.23,0,-.05,.2); bar(-.19,.04,-.05,-.2);   // K
  for (let i=0;i<10;i++) { const a=.8+i*.47, b=a+.47, r=.16;   // C, open toward +z
    bar(.16+Math.cos(a)*r,Math.sin(a)*r,.16+Math.cos(b)*r,Math.sin(b)*r); }
  // Crown, square four-bay display and flower vases on the planked wall.
  const crown=[[-.18,.29],[-.14,.39],[-.07,.32],[0,.425],[.07,.32],[.14,.39],[.18,.29],[-.18,.29]];
  for(let i=1;i<crown.length;i++) {
    const [u,v]=crown[i-1], [u1,v1]=crown[i];
    m.beam([x-.024,yc+v,zc+u],[x-.024,yc+v1,zc+u1],.01,.01,P.white,6);
  }
  for(const y of [.43,.89,1.35]) box(m,.21,.034,.96,x-.11,y,zc,P.iron);
  for(const u of [-.46,0,.46]) box(m,.21,.92,.035,x-.11,.89,zc+u,P.iron);
  flowers(m,x-.12,1.37,zc-.31);
  cyl(m,.072,.115,x-.11,1.424,zc+.31,P.white,10);
  blob(m,.105,.089,.105,x-.11,1.52,zc+.31,P.leaf);
  flowers(m,x-.12,.91,zc+.23);
}

function lions(m,k,xc,yc) {   // paired, facing stylised lion heads painted dark on the brick
  const z=k.north+.034;
  for (const s of [-1,1]) { const x=xc+s*.48, fx=x-s*.07;
    vdisc(m,'z',z,x,yc,.36,[.13,.10,.09],1,22,.16);
    vdisc(m,'z',z+.002,fx,yc-.02,.2,[.26,.19,.14],1,16);
    for (const e of [-1,1]) vdisc(m,'z',z+.003,fx+e*.13,yc+.17,.055,[.26,.19,.14],1,8);
    vdisc(m,'z',z+.004,fx-s*.07,yc+.03,.022,P.cream,1,8); vdisc(m,'z',z+.004,fx+s*.05,yc+.03,.022,P.cream,1,8);
    vdisc(m,'z',z+.004,fx-s*.01,yc-.1,.05,[.08,.06,.05],1,10);
    faceZ(m,z+.002,x-.3,x+.3,yc-.62,yc-.4,[.13,.10,.09],1); }
  faceZ(m,z+.002,xc-.07,xc+.07,yc-.6,yc+.25,[.13,.10,.09],1);
}

function counter(m,glow,k,p) {
  const {x,z,w,d}=p, front=x-w/2;
  box(m,w-.06,.98,d,x+.03,.49,z,tint(P.walnut,.75));
  for (let i=0,u=z-d/2;u<z+d/2-.01;i++,u+=.14) box(m,.025,.9,.13,front+.01,.49,u+.07,tint(seed(i,2)>.5?P.oak:P.plankA,.75+.35*seed(i,7)));
  box(m,w+.08,.06,d+.06,x,1.0,z,P.soap); box(m,.07,.08,d,front+.03,.06,z,P.black);
  const caseZ=z+d/2-.62;   // pastry case at the customer approach end
  box(m,.62,.04,1.1,x,1.05,caseZ,P.white);
  for (let r=0;r<2;r++) for (let i=0;i<6;i++) blob(m,.06,.03,.04,x-.15+r*.22,1.1+r*.15,caseZ-.42+i*.17,tint(P.pastry,.85+.3*seed(i,r)),i);
  box(m,.5,.02,1.06,x+.05,1.24,caseZ,P.white);
  glow.quad([front-.01,1.04,caseZ-.55],[front-.01,1.04,caseZ+.55],[front-.01,1.42,caseZ+.55],[front-.01,1.42,caseZ-.55],tint(P.glass,.35),[-1,0,0]);
  box(m,.04,.3,.3,x-.05,1.18,z-.3,P.black); box(m,.02,.22,.28,x-.07,1.21,z-.3,tint(P.glass,.6)); // order tablet
  for (let i=0;i<3;i++) for (let j=0;j<6;j++) cyl(m,.045,.11,x+.15,1.09+j*.07,z-1.1+i*.12,P.white,10,.05);
  cyl(m,.06,.16,x-.1,1.11,z+.2,tint(P.glass,.8),10);
}

function backBar(m,glow,k,p) {
  const {x,z,d}=p, wall=k.east;
  box(m,.58,.9,d,x,.45,z,tint(P.black,1.6)); box(m,.62,.04,d,x,.92,z,P.steel);
  const ex=x-.02, ez=z-.6;   // two-group espresso machine
  box(m,.5,.42,.85,ex,1.16,ez,P.chrome); box(m,.52,.04,.87,ex,1.39,ez,P.black);
  for (const s of [-.2,.2]) { cyl(m,.04,.07,ex-.28,1.1,ez+s,P.black,10); m.beam([ex-.28,1.0,ez+s],[ex-.38,1.0,ez+s],.012,.012,P.black,4); }
  for (let i=0;i<5;i++) cyl(m,.04,.07,ex,1.45,ez-.3+i*.15,P.white,10,.045);
  for (const gz of [z+.5,z+.95]) { box(m,.22,.38,.18,ex,1.13,gz,P.black); cyl(m,.08,.22,ex,1.43,gz,tint(P.coffee,.9),10,.1); }
  for (let i=0;i<2;i++) { const y=1.62+i*.42; box(m,.26,.03,d-.4,wall-.14,y,z,P.oak);
    for (let j=0;j<Math.floor((d-.6)/.14);j++) cyl(m,.045,.09,wall-.14,y+.06,z-d/2+.4+j*.14,j%3?P.white:P.black,10); }
  // menu boards (abstract chalk rows, no copied text)
  for (const [bz,bw] of [[z-1.3,1.25],[z+.1,1.25]]) {
    faceX(m,wall-.03,bz-bw/2,bz+bw/2,2.5,3.2,P.black,-1);
    for (let r=0;r<7;r++) faceX(glow,wall-.032,bz-bw/2+.08,bz-bw/2+.12+.5*seed(r,bz),2.6+r*.085,2.615+r*.085,tint(P.chalk,.8),-1);
  }
}

export function buildKingdom(layout) {
  const k=layout.kingdom, H=layout.height;
  const body=new Mesher(), brick=new Mesher(), wood=new Mesher(), glow=new Mesher(), glass=new Mesher();
  const pools=new Mesher(), shade=new Mesher();
  const group=new THREE.Group(); group.name='Kingdom Coffee'; group.position.y=layout.levelY;
  floor(wood,k);
  brickWall(brick,'x',k.west,k.north,k.south,H,1,0);
  brickWall(brick,'z',k.north,k.west,k.east,H,1,40);
  shiplap(body,k.east,k.north,k.south-3.55,H,-1);
  brickWall(brick,'x',k.east,k.south-3.55,k.south,H,-1,77);
  box(body,.12,.12,k.south-k.north,k.east-.06,.06,0,P.black);
  const roof = new Mesher();
  ceiling(roof,glow,k,H);
  storefront(body,glass,glow,k,H);
  art(body,glow,k);
  emblem(body,k,k.south-7.4,2.15);
  lions(body,k,(k.west+k.east)/2-.6,1.95);
  furnish(body,glow,pools,shade,k,layout);
  const lamps=[...[-6.6,-4.6,-2.6,-.6].map(z=>[k.west+.99,z+k.north+9.18,1.85]),
    ...[-1,0,1].map(i=>[k.barX,k.barZ+i*1.35,1.25]),[k.west+1.55,k.south-4.9,1.6],[k.west+1.55,k.south-3.9,1.6]];
  for (const [x,z,drop] of lamps) { pendant(body,glow,x,z,H,drop);
    for (const [r,f] of [[.8,.035],[.42,.04]]) disc(pools,x,.008,z,r,tint(P.warm,f),18); }
  { // soft, pane-shaped morning daylight with mullion shadows (no blown-out sheet)
    const d=k.door, S=k.south;
    for (const [a,b] of [[k.west,d-.6],[d+.6,k.east]]) {
      const n=Math.max(1,Math.round((b-a)/1.2)), step=(b-a)/n;
      for (let i=0;i<n;i++) { const u0=a+i*step+.06, u1=a+(i+1)*step-.06;
        flat(pools,u0-.05,u1+.12,S-1.9,S-.12,.009,[.040,.043,.046]);
        flat(pools,u0+.04,u1+.05,S-1.35,S-.18,.010,[.030,.031,.030]); }
      for (let i=0;i<=n;i++) { const u=a+i*step; flat(shade,u-.03,u+.09,S-1.9,S-.06,.007,P.black); }
    }
    flat(shade,k.west,k.east,S-.24,S-.06,.0075,P.black);   // sill shadow strip
  }
  for (const [x,y,z,c,i,r] of [[k.barX-.3,2.3,k.barZ,0xffd6a0,2.4,6],[k.west+1.2,2.3,k.north+6,0xffd2a0,2.0,6],
    [k.west+1.6,2.3,k.south-4.4,0xffdcb0,1.8,5.5],[0,2.6,k.south-.6,0xdfe7ee,1.5,6.5]]) {
    const light=new THREE.PointLight(c,i,r,2); light.position.set(x,y,z); group.add(light);
  }
  const add=(mesher,name,material) => { if (!mesher.p.length) return;
    const mesh=new THREE.Mesh(mesher.build(),material); mesh.name=name; mesh.matrixAutoUpdate=false; group.add(mesh); };
  add(roof,'Cutaway ceiling',new THREE.MeshLambertMaterial({vertexColors:true}));
  add(brick,'Kingdom exposed brick and mortar',new THREE.MeshLambertMaterial({vertexColors:true}));
  add(wood,'Kingdom plank and basketweave parquet floor',new THREE.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x3a3028}));
  add(body,'interior-lit',new THREE.MeshPhongMaterial({vertexColors:true,shininess:16,specular:0x4a4440}));
  add(glow,'Kingdom neon crown, daylight and lamp bulbs',new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  add(glass,'Kingdom storefront glazing',new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.28,depthWrite:false,shininess:80}));
  add(pools,'Kingdom light pools',new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  add(shade,'Kingdom contact shadows',new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.32,depthWrite:false}));
  group.userData.kingdom={ props:layout.props.length, lights:4 };
  return group;
}
