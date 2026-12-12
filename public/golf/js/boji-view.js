import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const rgb = v => new THREE.Color(v).toArray();
const tint = (c,f) => c.map(v => Math.min(1,v*f));
const P = Object.fromEntries(Object.entries({
  plank:0x8a5a35, plankDark:0x6b4227, brick:0x8e4a35, mortar:0xb59f8a, plaster:0xe4d6bd, wains:0x3b2a20,
  tin:0xd9cfbd, oak:0x9a6a3c, oakDark:0x5e3c22, black:0x18171a, chrome:0xb9b6b0, red:0xb3202a,
  redDeep:0x7a1219, white:0xf3eee4, cream:0xeadcc0, gold:0xc39a52, brass:0xb08a4a, glass:0xa8c7cf,
  paper:0xf1e8d6, coffee:0x3a2014, crust:0xc4893f, icing:0xf6efe2, berry:0x7d1f3a, lettuce:0x6f9a3a,
  bread:0xd9b071, slate:0x26292b, chalk:0xe9e6dc, strip:0xfff1d2, day:0xdfeaf2,
  ruby:0x8e1226, crema:0x9a6a3f, glassT:0xcfe0e4, water:0xb8d4da, lemon:0xe8d25a,
}).map(([k,v]) => [k,rgb(v)]));
const seed = (i,j) => ((53*i+71*j+19*i*j)%31+31)%31/30;
const SPINES = [0x7a1e22,0x1f3b5a,0x2f5a3a,0xc9b27a,0x3d2b4f,0xd8cfbf,0x8a4b1f,0x1d1d1f,0xa8642c,0x4f6b78,0xb23a2e,0xe0c46a];
const DOWN = [0,-1,0];

function face(mesh,x0,x1,y0,y1,z,colour,nz) {
  if(nz>0) mesh.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],colour,[0,0,1]);
  else mesh.quad([x1,y0,z],[x0,y0,z],[x0,y1,z],[x1,y1,z],colour,[0,0,-1]);
}
function faceX(mesh,x,z0,z1,y0,y1,colour,nx) {
  if(nx>0) mesh.quad([x,y0,z1],[x,y0,z0],[x,y1,z0],[x,y1,z1],colour,[1,0,0]);
  else mesh.quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],colour,[-1,0,0]);
}
const cyl = (mesh,r0,r1,h,x,y,z,colour,seg=10) =>
  mesh.geometry(new THREE.CylinderGeometry(r0,r1,h,seg,1), colour, M(x,y,z,0,0,0));

function envelope(m,glow,glass,shade,L,roof) {
  const { east,west,north,south,doorZ,height:H } = L.boji;
  // Wide-board pine floor with an entry mat.
  for(let i=0,z=north;z<south-.01;i++,z+=.142) {
    let x=west;
    for(let j=0;x<east-.01;j++){
      const e=Math.min(east,x+1.4+seed(i,j)*2.2);
      const z1=Math.min(south,z+.139);
      m.quad([x,0,z],[e,0,z],[e,0,z1],[x,0,z1],tint(P.plank,.82+.3*seed(j,i)),[0,1,0]);
      x=e+.004;
    }
  }
  m.box(1.6,.012,1.3,east-.9,.006,doorZ,P.slate);
  // Exposed brick north wall, plaster south wall with dark wainscot, tin ceiling.
  for(let r=0;r*.075<H-.08;r++) for(let x=west+(r%2)*.12,j=0;x<east;x+=.245,j++)
    face(m,x,Math.min(east,x+.232),r*.075+.008,Math.min(H,r*.075+.07),north+.002,tint(P.brick,.78+.34*seed(r,j)),1);
  face(m,west,east,0,H,north+.001,P.mortar,1);
  face(m,west,east,0,H,south-.001,P.plaster,-1);
  face(m,west,east,0,1.02,south-.004,P.wains,-1);
  m.box(east-west,.05,.04,0,1.04,south-.03,P.oakDark);
  faceX(m,west+.001,north,south,0,H,P.plaster,1);
  faceX(m,west+.003,north,south,0,1.02,P.wains,1);
  // Back door to the private rear (closed).
  faceX(m,west+.006,-.48,.48,0,2.2,P.oakDark,1);
  m.box(.05,.04,.04,west+.03,1.05,.3,P.brass);
  for(let i=0;i*.61<east-west;i++) for(let j=0;j*.61<south-north;j++) {
    const x=west+i*.61, z=north+j*.61, c=tint(P.tin,.9+.12*seed(i,j));
    roof.quad([x,H,z],[Math.min(east,x+.61),H,z],[Math.min(east,x+.61),H,Math.min(south,z+.61)],[x,H,Math.min(south,z+.61)],c,DOWN);
    if (x+.47 < east && z+.47 < south) cyl(roof,.12,.16,.025,x+.305,H-.013,z+.305,tint(P.tin,.8),8);
  }
  m.box(east-west,.12,.1,0,H-.06,north+.05,P.oakDark); m.box(east-west,.12,.1,0,H-.06,south-.05,P.oakDark);
  // Storefront: kickplates, mullions, transom, recessed door and red curtains.
  const sf = east-.02, dz0=doorZ-L.doors[0].width/2, dz1=doorZ+L.doors[0].width/2;
  for(const [a,b] of [[north,dz0-.12],[dz1+.12,south]]) {
    m.box(.12,.55,b-a,sf,.275,(a+b)/2,P.black);
    faceX(glass,sf-.01,a+.05,b-.05,.55,2.6,P.glass,-1);
    faceX(shade,sf+.02,a,b,.55,2.6,P.day,-1);
    for(const z of [a+.03,(a+b)/2,b-.03]) m.box(.1,2.1,.06,sf,1.6,z,P.black);
    // Gathered red curtains hung at mid-height café style.
    for(let k=0;k<18;k++){
      const z=a+.05+k*(b-a-.1)/18, w=(b-a-.1)/18, d=.06*Math.sin(k*1.7);
      m.quad([sf-.12-d,.95,z+w],[sf-.12-d,.95,z],[sf-.12+d,1.75,z],[sf-.12+d,1.75,z+w],tint(P.red,.8+.25*(k%2)),[-1,0,0]);
    }
    m.beam([sf-.12,1.77,a],[sf-.12,1.77,b],.012,.012,P.brass,6);
    for(let k=0;k<12;k++){
      const z=a+.05+k*(b-a-.1)/12, w=(b-a-.1)/12;
      m.quad([sf-.1,2.62,z+w],[sf-.1,2.62,z],[sf-.13,3.0-.1*(k%2),z],[sf-.13,3.0-.1*(k%2),z+w],tint(P.redDeep,.9+.2*(k%2)),[-1,0,0]);
    }
  }
  faceX(glass,sf-.01,north,south,2.7,H-.15,P.glass,-1);
  faceX(shade,sf+.02,north,south,2.7,H-.15,P.day,-1);
  m.box(.12,.1,south-north,sf,2.66,0,P.black);
  for(const z of [dz0,dz1]) m.box(.14,2.4,.09,sf,1.2,z,P.black);
  faceX(glass,sf-.04,dz0+.04,dz1-.04,.25,2.3,P.glass,-1);
  faceX(shade,sf,dz0,dz1,.25,2.3,P.day,-1);
  m.box(.06,.25,dz1-dz0,sf-.04,.125,doorZ,P.oakDark);
  m.beam([sf-.08,.9,doorZ+.35],[sf-.08,1.25,doorZ+.35],.015,.015,P.brass,6);
  // Gold leaf "612" transom numerals as stroke segments.
  const seg = (x0,y0,x1,y1) => m.beam([sf-.07,y0,x0],[sf-.07,y1,x1],.012,.012,P.gold,4);
  const y0=2.86,y1=3.12,ym=2.99,base=doorZ-.33;
  seg(base+.16,y1,base,y1); seg(base,y1,base,y0); seg(base,y0,base+.16,y0); seg(base+.16,y0,base+.16,ym); seg(base+.16,ym,base,ym);
  seg(base+.28,y0,base+.28,y1);
  const t=base+.42; seg(t,y1,t+.16,y1); seg(t+.16,y1,t+.16,ym); seg(t+.16,ym,t,ym); seg(t,ym,t,y0); seg(t,y0,t+.16,y0);
  // Fluorescent strip lights in two runs plus warm schoolhouse pendants.
  for(const z of [-1.2,1.2]) for(let x=west+.8;x<east-1.2;x+=2.6) {
    m.box(1.3,.05,.16,x+.65,H-.05,z,P.chrome);
    glow.quad([x+.05,H-.08,z-.05],[x+1.25,H-.08,z-.05],[x+1.25,H-.08,z+.05],[x+.05,H-.08,z+.05],P.strip,DOWN);
  }
}

// Sign-safe deterministic hash in [0,1) (avoids negative remainders for negative coordinates).
const hsh = (a,b) => { const s=Math.sin(a*12.9898+b*78.233)*43758.5453; return s-Math.floor(s); };
const pick = (arr,r) => arr[Math.min(arr.length-1,Math.floor(r*arr.length))];
const ART = [[0xcbb08a,0x4a3322,0x8a5a35],[0xd8d6d0,0x262626,0x8c8c88],[0xd9a441,0x1b1b1b,0xa3262a],[0x2c5b72,0xf0e2c4,0xd9a441],
  [0x9c2b2b,0xf3eee4,0x1d1d1f],[0x5f7d4a,0xeadcc0,0x7a1e22],[0xd98c7a,0x2b2a4a,0xf3eee4],[0x1f2b4a,0xe0c46a,0xb23a2e],[0xe9e0c9,0x3b5a3a,0xc4572e]].map(a=>a.map(rgb));
const FRAMES = [0x141416,0xb08a4a,0x8a5a35,0xe8e2d4,0x4a2e1c,0x2b2b2e,0xc9a25a].map(rgb);

// One framed piece: outer size W×H, frame, optional mat, and a geometric subject. Layers step 3mm into the room.
function poster(m,x,y,z,nz,W,H,i) {
  const fr=.018+.035*hsh(i,1), fc=pick(FRAMES,hsh(i,2));
  m.box(W,H,.03,x,y,z+nz*.015,fc);
  const L=k=>z+nz*(.031+k*.003), rot=nz>0?0:Math.PI;
  const mat=hsh(i,3)>.42 ? .03+.05*hsh(i,4) : 0, pal=pick(ART,hsh(i,5)), [c0,c1,c2]=pal;
  const ax0=x-W/2+fr+mat, ax1=x+W/2-fr-mat, ay0=y-H/2+fr+mat, ay1=y+H/2-fr-mat, aw=ax1-ax0, ah=ay1-ay0, mn=Math.min(aw,ah);
  if(mat) face(m,x-W/2+fr,x+W/2-fr,y-H/2+fr,y+H/2-fr,L(0),hsh(i,6)>.5?P.paper:P.white,nz);
  const R=(u0,u1,v0,v1,c,k)=>face(m,ax0+u0*aw,ax0+u1*aw,ay0+v0*ah,ay0+v1*ah,L(k),c,nz);
  const C=(u,v,r,c,k,s=16)=>m.geometry(new THREE.CircleGeometry(mn*r,s),c,M(ax0+u*aw,ay0+v*ah,L(k),0,rot,0));
  const kind=Math.floor(hsh(i,7)*7);
  if(kind===0) { R(0,1,0,1,c0,1); R(.2,.8,0,.36,c1,2); R(.44,.56,.34,.44,c1,2); C(.5,.58,.19,c1,2); } // portrait photo
  else if(kind===1) { R(0,1,0,1,c0,1); C(.7,.74,.13,c1,2); R(0,1,0,.38,c2,2); R(.35,1,.38,.5,tint(c2,.8),2); R(0,.45,.38,.44,tint(c2,1.15),2); } // landscape
  else if(kind===2) { R(0,1,0,1,c1,1); R(.06,.94,.76,.94,c2,2); // concert bill
    for(let k=0;k<4;k++) R(.1,.3+.6*hsh(i,k+9),.58-k*.11,.64-k*.11,c0,2); C(.5,.14,.09,c2,2,5); }
  else if(kind===3) { R(0,1,0,1,c0,1); C(.5,.56,.36,c1,2,24); C(.5,.56,.1,c2,3); R(.1,.9,.06,.12,c1,2); } // record sleeve
  else if(kind===4) { R(0,1,0,1,P.paper,1); R(.485,.515,.08,.7,P.lettuce,2); C(.38,.38,.11,tint(P.lettuce,.8),2,10); // botanical
    C(.63,.5,.1,P.lettuce,2,10); C(.5,.76,.15,c2,2,12); C(.5,.76,.05,P.gold,3,10); }
  else if(kind===5) { R(0,1,0,1,P.cream,1); R(0,.58,.42,1,c0,2); R(.62,1,0,.55,c2,2); R(.08,.5,.06,.34,c1,2); } // modernist blocks
  else { R(0,1,0,1,c0,1); R(.15,.85,0,.64,c1,2); R(.1,.9,.64,.69,c1,2); // building photograph
    for(let a=0;a<3;a++) for(let b=0;b<3;b++) R(.24+a*.21,.34+a*.21,.1+b*.17,.2+b*.17,c0,3); }
}

// Irregular salon hang: columns of varying width, 1–3 pieces each with uneven sizes, jitter and gaps.
function salon(m,xa,xb,ya,yb,z,nz,sb) {
  for(let x=xa,c=0;;c++) {
    const cw=.34+.44*hsh(c,sb); if(x+cw>xb) break;
    const n=cw>.66?1+(hsh(c,sb+1)>.4):2+(hsh(c,sb+1)>.45), wts=[];
    for(let k=0;k<n;k++) wts.push(.6+hsh(c*3+k,sb+2));
    const tot=wts.reduce((a,b)=>a+b,0), avail=yb-ya-(n-1)*.08;
    let y=yb-.04*hsh(c,sb+3);
    for(let k=0;k<n;k++) {
      const slot=avail*wts[k]/tot, i=c*7+k*3+sb*31, fh=slot*(.8+.2*hsh(i,11)), fw=cw*(.66+.34*hsh(i,12));
      poster(m,x+cw/2+(cw-fw)/2*(2*hsh(i,13)-1),y-slot/2,z,nz,fw,fh,i);
      y-=slot+.08;
    }
    x+=cw+.06+.08*hsh(c,sb+4);
  }
}

function musicWall(m,glow,L) {
  const { south,north,east } = L.boji;
  salon(m,-1.92,east-.62,1.3,3.32,south-.012,-1,1);
  salon(m,-6.3,-2.0,2.12,3.3,north+.012,1,2);
}

const CHAR=rgb(0x2a2a2d), CHAR_D=rgb(0x1b1b1e), BAND=[P.gold,P.cream,P.black,P.white];
function bookcase(m,p,north) {
  const nz = p.z<0 ? 1 : -1, back = p.z-nz*p.d/2, x0=p.x-p.w/2, x1=p.x+p.w/2, sd=p.x*7.3+p.z*3.1;
  m.box(p.w,p.h,.03,p.x,p.h/2,back+nz*.015,CHAR_D);
  for(const x of [x0+.02,x1-.02]) m.box(.04,p.h,p.d,x,p.h/2,p.z,CHAR);
  const divs=[]; for(let x=x0+.9;x<x1-.3;x+=.9) { divs.push(x); m.box(.03,p.h,p.d,x,p.h/2,p.z,CHAR); }
  divs.push(x1-.04);
  m.box(p.w+.08,.06,p.d+.05,p.x,p.h+.03,p.z,CHAR_D);
  const tiers = Math.round(p.h/.38);
  for(let t=0;t<tiers;t++){
    const y=.08+t*p.h/tiers, top=t<tiers-1?p.h/tiers-.05:.34;
    m.box(p.w-.04,.025,p.d-.02,p.x,y,p.z,CHAR);
    let x=x0+.06, d=0;
    for(let b=0;b<200;b++){
      while(d<divs.length&&x>divs[d]-.03) { x=Math.max(x,divs[d]+.035); d++; }
      if(d>=divs.length) break;
      const end=divs[d]-.03, r=hsh(b+t*41,sd), y0=y+.0125;
      if(r<.07) { x+=.05+.1*hsh(b,sd+1); continue; } // gap
      if(r>.86&&x+.2<end) { // face-out cover on display
        const cw=.15+.05*hsh(b,sd+2), ch=Math.min(top,cw*1.35), cc=rgb(SPINES[Math.floor(hsh(b,sd+3)*SPINES.length)]);
        const zc=p.z+nz*(p.d/2-.06), zf=zc+nz*.0125+nz*.002, cx=x+cw/2+.01;
        m.box(cw,ch,.025,cx,y0+ch/2,zc,cc);
        face(m,cx-cw*.4,cx+cw*.4,y0+ch*.72,y0+ch*.84,zf+nz*.002,pick(BAND,hsh(b,sd+4)),nz);
        m.geometry(new THREE.CircleGeometry(cw*.22,10),tint(cc,1.6),M(cx,y0+ch*.42,zf+nz*.002,0,nz>0?0:Math.PI,0));
        x+=cw+.03; continue;
      }
      if(r>.8&&x+.24<end) { // horizontal stack
        for(let s=0;s<2+(b%3);s++) m.box(.19+.03*hsh(s,b),.032,p.d*.62,x+.12,y0+.016+s*.033,p.z+nz*.02,rgb(SPINES[(b+s*5)%SPINES.length]));
        x+=.26; continue;
      }
      const bw=.02+.035*hsh(b,sd+5), bh=Math.min(top,.19+.13*hsh(b,t+sd)), bd=p.d*(.6+.15*hsh(b,sd+6));
      if(x+bw>end) { x=end+.01; continue; }
      const col=tint(rgb(SPINES[Math.floor(hsh(b*3,sd+t)*SPINES.length)]),.8+.4*hsh(b,sd+7)), zf=p.z-nz*(p.d/2-.03)+nz*bd+nz*.002;
      const lean=r>.78&&r<.8;
      m.box(bw,bh,bd,x+bw/2+(lean?.02:0),y0+bh/2,p.z-nz*(p.d/2-.03)+nz*bd/2,col,0,0,lean?.16:0);
      if(!lean&&bw>.027) { // spine bands and label
        const bc=pick(BAND,hsh(b,sd+8)), xa=x+.003, xb=x+bw-.003;
        face(m,xa,xb,y0+bh*.86,y0+bh*.9,zf,bc,nz); face(m,xa,xb,y0+bh*.08,y0+bh*.11,zf,bc,nz);
        if(hsh(b,sd+9)>.4) face(m,xa+.002,xb-.002,y0+bh*.55,y0+bh*.75,zf,tint(col,1.7),nz);
      }
      x+=bw+(lean?.04:.002);
    }
  }
}

function cafeTable(m,p,sh) {
  const y=.76, r=.38, x=p.x, z=p.z;
  // Solid ruby linen: flat top, pleated drop flaring slightly at the hem, folded corners.
  const e=r+.05, drop=.3, n=7, hem=y-drop;
  m.quad([x-e,y,z-e],[x+e,y,z-e],[x+e,y,z+e],[x-e,y,z+e],P.ruby,[0,1,0]);
  for(const [ux,uz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const vx=uz, vz=-ux; // tangent along the edge (keeps winding outward)
    for(let i=0;i<n;i++) {
      const t0=-e+i*2*e/n, t1=t0+2*e/n, f0=.018+.022*(i%2), f1=.018+.022*((i+1)%2);
      const at=(t,o,h)=>[x+ux*(e+o)+vx*t,h,z+uz*(e+o)+vz*t];
      m.quad(at(t0,0,y),at(t0,f0,hem+.01*(i%2)),at(t1,f1,hem+.01*((i+1)%2)),at(t1,0,y),tint(P.ruby,i%2?.78:1.04),[ux,-.05,uz]);
    }
    // Corner fold joining this side's hem to the neighbour's.
    const c=[x+(ux+vx)*e,y,z+(uz+vz)*e], f=.02, h0=hem+.01;
    m.quad(c,[c[0]+ux*f,h0,c[2]+uz*f],[c[0]+(ux+vx)*.035,hem-.02,c[2]+(uz+vz)*.035],[c[0]+vx*f,h0,c[2]+vz*f],tint(P.ruby,.7),[ux+vx,0,uz+vz]);
  }
  m.box(.06,y-.2,.06,x,(y-.2)/2,z,P.black);
  m.box(.5,.03,.5,x,.015,z,P.black);
  sh.quad([x-.6,.004,z-.85],[x+.6,.004,z-.85],[x+.6,.004,z+.85],[x-.6,.004,z+.85],[0,0,0],[0,1,0]);
  // Black bentwood chairs either side along z.
  for(const s of [-1,1]) {
    const cz=z+s*.58;
    m.box(.4,.04,.4,x,.46,cz,P.black);
    for(const [dx,dz] of [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]]) m.beam([x+dx,0,cz+dz],[x+dx*.9,.45,cz+dz*.9],.014,.012,P.black,5);
    for(const dx of [-.17,.17]) m.beam([x+dx,.46,cz+s*.18],[x+dx,.95,cz+s*.2],.013,.013,P.black,5);
    m.box(.38,.12,.025,x,.84,cz+s*.2,P.black);
  }
  // Coffee, a plated sandwich or pie, napkin holder.
  const k=Math.floor(hsh(p.x,p.z)*3);
  for(const s of [-1,1]) {
    cyl(m,.12,.12,.012,x+.12*s,y+.006,z+s*.16,P.white,14);
    // Mug on saucer with handle, latte-art crema and spoon.
    const mx=x-.16*s, mz=z+s*.18;
    cyl(m,.075,.07,.008,mx,y+.004,mz,P.white,14);
    cyl(m,.045,.038,.09,mx,y+.053,mz,P.white,12);
    cyl(m,.041,.041,.004,mx,y+.093,mz,P.crema,12);
    cyl(m,.017,.012,.002,mx,y+.0962,mz,P.icing,8);
    m.beam([mx+.04*s,y+.08,mz],[mx+.07*s,y+.06,mz],.008,.008,P.white,4);
    m.beam([mx+.07*s,y+.06,mz],[mx+.04*s,y+.035,mz],.008,.008,P.white,4);
    m.beam([mx-.02,y+.01,mz-.06*s],[mx+.05,y+.01,mz-.035*s],.004,.004,P.chrome,4);
    // Water tumbler with lemon wheel.
    cyl(m,.03,.026,.1,x+.24*s,y+.05,z-s*.05,P.glassT,10);
    cyl(m,.027,.027,.003,x+.24*s,y+.082,z-s*.05,P.water,10);
    m.geometry(new THREE.CylinderGeometry(.02,.02,.004,8,1),P.lemon,M(x+.24*s,y+.07,z-s*.05+.031*s,Math.PI/2,0,0));
    if(k===0||s>0) { m.box(.13,.035,.09,x+.12*s,y+.03,z+s*.16,P.bread); m.box(.135,.01,.095,x+.12*s,y+.03,z+s*.16,P.lettuce); }
    else m.geometry(new THREE.CylinderGeometry(.09,.09,.045,8,1,false,0,1.1),P.crust,M(x+.12*s-.04,y+.035,z+s*.16-.03,0,0,0));
  }
  m.box(.08,.1,.04,x,y+.05,z,P.chrome);
}

function counter(m,glow,glass,L,p) {
  const x=p.x, z0=p.z-p.d/2, z1=p.z+p.d/2;
  m.box(p.w,1.0,p.d,x,.5,p.z,P.oakDark);
  for(let z=z0+.1;z<z1-.1;z+=.36) faceX(m,x+p.w/2+.002,z,z+.3,.15,.85,P.oak,1);
  m.box(p.w+.12,.05,p.d+.08,x,1.03,p.z,P.slate);
  // Glass pastry case with pies, cinnamon rolls, cookies and muffins.
  const cz=p.z-.6, cw=1.4;
  m.box(.55,.04,cw,x,1.07,cz,P.chrome);
  glass.box(.55,.42,cw,x,1.29,cz,P.glass);
  glow.box(.5,.012,cw-.06,x,1.49,cz,P.strip);
  for(const [y,row] of [[1.1,0],[1.27,1]]) for(let i=0;i<5;i++){
    const zz=cz-cw/2+.16+i*.27;
    if(row===0) { cyl(m,.1,.1,.05,x,y+.025,zz,P.crust,12); cyl(m,.085,.085,.004,x,y+.052,zz,i%2?P.berry:P.icing,12); }
    else if(i%2) { m.geometry(new THREE.SphereGeometry(.05,8,5),P.crust,M(x-.06,y+.04,zz,0,0,0)); m.geometry(new THREE.SphereGeometry(.05,8,5),P.crust,M(x+.08,y+.04,zz,0,0,0)); }
    else for(let c=0;c<3;c++) cyl(m,.04,.04,.012,x-.12+c*.11,y+.01,zz,tint(P.crust,1.1),10);
  }
  // Register, tip jar, cups.
  m.box(.3,.12,.32,x,1.12,p.z+.55,P.black); m.box(.26,.18,.03,x-.04,1.25,p.z+.55,P.slate);
  cyl(m,.07,.07,.16,x+.15,1.14,p.z+.95,P.glass,10);
  for(let i=0;i<4;i++) cyl(m,.04,.032,.11,x-.1,1.11+i*.1,p.z+1.25,P.white,10);
}

function backBar(m,glow,L,p) {
  const { west,height:H } = L.boji;
  const fx=p.x+p.w/2;
  m.box(p.w,.95,p.d,p.x,.475,p.z,P.oakDark); m.box(p.w+.04,.04,p.d+.04,p.x,.97,p.z,P.slate);
  m.box(.55,.48,.75,p.x,1.23,p.z-.6,P.chrome); m.box(.04,.3,.7,fx-.01,1.25,p.z-.6,P.red);
  for(const s of [-.2,.1]) m.beam([fx,1.12,p.z-.6+s],[fx+.08,1.08,p.z-.6+s],.025,.02,P.black,6);
  for(const dz of [.5,.85]) { cyl(m,.08,.08,.22,p.x,1.1,p.z+dz,P.black,10); cyl(m,.07,.04,.16,p.x,1.3,p.z+dz,P.glass,10); }
  for(let i=0;i<3;i++) m.box(.25,.025,p.d,p.x+.05,1.55+i*.35,p.z,P.oak);
  for(let i=0;i<3;i++) for(let j=0;j<10;j++) cyl(m,.04,.032,.1,p.x+.05,1.6+i*.35,p.z-p.d/2+.2+j*.36,j%3?P.white:P.coffee,8);
  // Chalkboard menus above.
  for(const [z,w] of [[p.z-.9,1.2],[p.z+.6,1.2]]) {
    m.box(.04,.9,w+.08,west+.03,2.85,z,P.oak);
    faceX(m,west+.055,z-w/2,z+w/2,2.43,3.27,P.slate,1);
    for(let r=0;r<8;r++) faceX(glow,west+.06,z-w/2+.08,z-w/2+.08+.3+.6*seed(r,z*10|0),3.17-r*.09,3.19-r*.09,P.chalk,1);
  }
}

function details(m,glow,L) {
  for(const p of L.props) {
    if(p.kind==='book-table') {
      m.box(p.w,.05,p.d,p.x,p.h-.025,p.z,P.oak);
      for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]]) m.box(.05,p.h-.05,.05,p.x+dx*(p.w/2-.05),(p.h-.05)/2,p.z+dz*(p.d/2-.05),P.oakDark);
      for(let i=0;i<9;i++){ const a=p.x-p.w/2+.15+(i%3)*(p.w-.3)/2, b=p.z-p.d/2+.14+(i/3|0)*(p.d-.28)/2;
        for(let s=0;s<1+(i%3);s++) m.box(.16,.025,.22,a,p.h+.012+s*.026,b,rgb(SPINES[(i*3+s)%SPINES.length])); }
      m.box(.2,.26,.02,p.x,p.h+.14,p.z,P.cream);
    } else if(p.kind==='window-display') {
      m.box(p.w,p.h,p.d,p.x,p.h/2,p.z,P.oakDark);
      for(let i=0;i<4;i++) m.box(.035,.24,.17,p.x,p.h+.12,p.z-p.d/2+.25+i*.4,rgb(SPINES[i*2+(p.z>0?1:0)]),0,0,.18*(i%2?1:-1));
      if(p.z>0) for(let i=0;i<3;i++){ cyl(m,.15,.15,.02,p.x,p.h+.01,p.z-.5+i*.5,P.white,14); cyl(m,.12,.12,.08,p.x,p.h+.06,p.z-.5+i*.5,i===1?P.icing:P.crust,14); }
    } else if(p.kind==='condiment-stand') {
      m.box(p.w,p.h,p.d,p.x,p.h/2,p.z,P.oakDark); m.box(p.w+.04,.03,p.d+.04,p.x,p.h+.015,p.z,P.slate);
      for(let i=0;i<4;i++) cyl(m,.035,.035,.2,p.x-.3+i*.2,p.h+.1,p.z,i%2?P.chrome:P.white,8);
    }
  }
}

export function buildBoji(layout) {
  const m=new Mesher(), glow=new Mesher(), glass=new Mesher(), shade=new Mesher(), sh=new Mesher(), books=new Mesher();
  const group=new THREE.Group(); group.name='Boji Stone Café, Coffee House & Bookstore';
  group.position.y=layout.levelY;
  const roof = new Mesher();
  envelope(m,glow,glass,shade,layout,roof);
  musicWall(m,glow,layout);
  for(const p of layout.props) {
    if(p.kind==='shelf') bookcase(books,p,layout.boji.north);
    else if(p.kind==='cafe-table') cafeTable(m,p,sh);
    else if(p.kind==='bar') counter(m,glow,glass,layout,p);
    else if(p.kind==='back-bar') backBar(m,glow,layout,p);
    if(p.kind!=='cafe-table') sh.quad([p.x-p.w/2-.08,.003,p.z-p.d/2-.08],[p.x+p.w/2+.08,.003,p.z-p.d/2-.08],
      [p.x+p.w/2+.08,.003,p.z+p.d/2+.08],[p.x-p.w/2-.08,.003,p.z+p.d/2+.08],[0,0,0],[0,1,0]);
  }
  details(m,glow,layout);
  const add=(mesher,name,material)=>{ const mesh=new THREE.Mesh(mesher.build(),material); mesh.name=name; mesh.receiveShadow=true; group.add(mesh); return mesh; };
  add(roof,'Cutaway ceiling',new THREE.MeshLambertMaterial({vertexColors:true}));
  add(m,'interior-lit',new THREE.MeshPhongMaterial({vertexColors:true,shininess:12,specular:0x3a3028}));
  add(books,'Boji book shelves',new THREE.MeshLambertMaterial({vertexColors:true}));
  add(glow,'Boji strip lights and chalk menus',new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  add(shade,'Boji storefront daylight',new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  add(glass,'Boji storefront and pastry glass',new THREE.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.28,
    depthWrite:false,side:THREE.DoubleSide,shininess:80,specular:0xbfd0d6}));
  const contact=add(sh,'Boji contact shadows',new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.22,depthWrite:false}));
  contact.renderOrder=1;
  const { east,height:H,doorZ } = layout.boji;
  for(const [x,z,c,i,d] of [[6,0,0xffe2b8,2.2,8],[0,0,0xffd9a8,2.2,8],[-6.5,-.6,0xffcf96,2.4,7],[east-.6,doorZ,0xdbe8f5,1.6,6]]) {
    const l=new THREE.PointLight(c,i,d,2); l.position.set(x,H-.35,z); group.add(l);
  }
  return group;
}
