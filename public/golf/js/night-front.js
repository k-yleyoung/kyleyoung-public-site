import { Color } from 'three';
import { CLUBS } from './nightlife.js';

// Single-stroke tubing in the same static batch as the rest of the street.
// Coordinates read left to right from the pavement. Spaces lift the pen.
const letters={
  A:'002640 1333', F:'000646 0323', G:'453616050110404222', I:'0646 2620 0040',
  L:'060040', O:'011030414536160501', R:'00063645443303 2340',
  V:'062046', T:'0646 2620', W:'0610233046', E:'46060040 0333',
  H:'0006 0343 4046', '2':'05163645440040','1':'152620 1030','+':'2125 0343',
};
export function nightFront(buf,b,{ground,lod,mat:M}) {
  const key=b.nightclub, rail=key==='rail', glow=key==='glow', gilt=key==='gilt', edge=CLUBS[key].edge;
  const [a,c,g]=[0,1,2].map(i=>b.poly[(edge+i)%4]);
  const w=Math.hypot(c[0]-a[0],c[1]-a[1])/2, d=Math.hypot(c[0]-g[0],c[1]-g[1]);
  const floor=ground(b.door[0],b.door[1])+.025, H=b.height, top=rail?b.ridge:H;
  const co=Math.cos(b.door[2]), sn=Math.sin(b.door[2]);
  const p=(x,y,z)=>[a[0]+(x+w)*co-z*sn,floor+y,a[1]+(x+w)*sn+z*co];
  const wall=rail?0x763f34:glow?0x252330:0x14332a, trim=rail?0xc99856:glow?0x6984a3:0xcfa954, shade=rail?0x281925:glow?0x111222:0x0b1814;
  const light=rail?0xffc475:glow?0x59efff:0xffd27a, neon=rail?0xff254e:glow?0xff49bc:0x3ddb8a;
  const face=(points,color,mat=M.PLAIN)=>buf.face(points.map(v=>p(...v)),new Color(color).toArray(),mat,
    points.map(([x,y,z])=>points.every(q=>q[1]===points[0][1])?[x,z]:points.every(q=>q[0]===points[0][0])?[z,y]:[x,y]));
  function panel(x,y,width,h,z,col,mat){
    const l=x-width/2,r=x+width/2,t=y+h/2,s=y-h/2;
    face([[l,s,z],[r,s,z],[r,t,z],[l,t,z]],col,mat);
  }
  function ledge(x,y,width,h,z,col,mat=M.METAL){
    const l=x-width/2,r=x+width/2,t=y+h/2,s=y-h/2;
    panel(x,y,width,h,z,col,mat);
    face([[l,t,z],[r,t,z],[r,t,0],[l,t,0]],col,mat);
    face([[l,s,0],[r,s,0],[r,s,z],[l,s,z]],shade);
    for(const side of [-1,1]){
      const xx=x+side*width/2;
      const yz=[[xx,s,z],[xx,s,0],[xx,t,0],[xx,t,z]];
      face(side>0?yz:yz.reverse(),col,mat);
    }
  }
  const base=Math.min(-.35,...b.poly.map(([x,z])=>ground(x,z)-floor-.18));
  const stone=rail?M.BRICK:glow?M.BLOCK:M.BRICK;
  panel(0,(base+H)/2,2*w,H-base,0,wall,stone);
  face([[w,base,-d],[-w,base,-d],[-w,H,-d],[w,H,-d]],wall,stone);
  for(const side of [-1,1]){
    const x=side*w;
    const strip=[[x,base,0],[x,base,-d],[x,H,-d],[x,H,0]];
    face(side>0?strip:strip.reverse(),wall,stone);
    if(rail) {
      const slope=[[x,H,0],[x,H,-d],[0,top,-d],[0,top,0]];
      face(side>0?slope:slope.reverse(),0x343136,M.METALROOF);
    }
  }
  if(rail){
    face([[-w,H,0],[w,H,0],[0,top,0]],wall,stone);
    face([[w,H,-d],[-w,H,-d],[0,top,-d]],wall,stone);
  }else face([[-w,H,0],[w,H,0],[w,H,-d],[-w,H,-d]],shade,M.MEMBRANE);
  ledge(0,H-.13,2*w+.14,.28,.2,shade);
  ledge(0,3.89,9.8,1.49,.32,shade);
  panel(0,3.88,8.9,.52,.325,rail?0x661923:glow?0x432d68:0x1c3d2e);
  panel(0,1.28,2.62,2.56,.06,shade);
  for(const sign of [-1,1]){
    panel(0,3.88+sign*.65,9.61,.064,.35,neon,M.NEON);
    panel(sign*1.34,1.32,.089,2.63,.13,light,M.NEON);
  }
  if(lod==='far')return;
  function tube(x1,y1,x2,y2,r,z,color){
    const l=Math.hypot(x2-x1,y2-y1);
    if(!l)return;
    const tx=(x2-x1)*r/l,ty=(y2-y1)*r/l;
    face([[x1-tx+ty,y1-ty-tx,z],[x2+tx+ty,y2+ty-tx,z],
      [x2+tx-ty,y2+ty+tx,z],[x1-tx-ty,y1-ty+tx,z]],color,M.NEON);
  }
  function word(text,x,y,k,z,col) {
    let u=x-(text.length*6-2)*k/2;
    for(const ch of text){
      for(const path of (letters[ch]??'').split(' ')){
        for(let i=2;i<path.length;i+=2)
          tube(u+k*path[i-2],y+k*path[i-1],u+k*path[i],y+k*path[i+1],k*.247,z,col);
      }
      u+=6*k;
    }
  }
  panel(0,3.88,9.4,1.19,.333,shade);
  word(CLUBS[key].sign ?? (rail?'VELVET RAIL':'AFTERGLOW'),0,3.51,rail?.122:glow?.132:.14,.36,light);
  if(rail)word('THE',0,5.52,.095,.14,light);
  ledge(0,2.78,6.55,.46,2.12,rail?0x771d36:glow?0x2a2450:0x143329);
  for(const y of [2.61,2.92])panel(0,y,6.55,.037,2.13,neon,M.NEON);
  for(let i=-14;i<=14;i++) panel(i*.216,2.765,.067,.067,2.135,light,M.NEON);
  panel(0,1.26,2.49,2.51,.078,trim,M.METAL);
  for(const side of [-1,1]){
    const x=side*.61;
    panel(x,1.22,1.17,2.39,.09,shade,M.DOOR);
    panel(x,1.475,.95,1.49,.10,0x2c2339,M.GLASS);
    panel(x,.24,1.12,.24,.103,trim,M.METAL);
    ledge(.17*side,1.19,.046,.61,.172,trim);
    ledge(side*2.25,1.54,.8,.72,.108,shade);
    word('21+',side*2.25,1.42,.038,.12,light);
    for(const u of [3.4,5.22,w-.45]){
      ledge(side*u,2.4,.37,4.8,.19,trim);
      for(const offset of [-.096,.096]) panel(side*u+offset,2.57,.041,4.29,.21,neon,M.NEON);
    }
    const mid=side*(5.45+w-.78)/2,width=w-.78-5.45;
    ledge(mid,2.37,width,3.42,.119,shade);
    for(const offset of [-1.53,1.53]) panel(mid,2.37+offset,width-.21,.06,.13,trim);
    // Two distinct Deco sunburst and equalizer motifs.
    for(let i=-5;i<=5;i++){
      const u=mid+width*.078*i;
      if(rail) tube(mid+.025*i,1.11,u,3.66-.058*i*i,.025,.15,i%2?neon:light);
      else panel(u,2.38,width*.036,.53+2.11*Math.abs(Math.cos(i*.86)),.16,i%3?light:neon,M.NEON);
    }
    for(const j of [-1,1])tube(side*4.14+.39*j,1.12,side*4.14-.39*j,2.39,.024,.11,light);
  }
}
