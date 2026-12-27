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
function tubing(face,M){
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
  return {tube,word};
}
const GILT_BRICK=0x7b473d;
export function nightFront(buf,b,options) {
  if(b.nightclub==='glow') return glowFront(buf,b,options);
  const {ground,lod,mat:M}=options;
  const gilt=b.nightclub==='gilt', club=CLUBS[gilt?'gilt':'rail'], edge=club.edge;
  const [a,c,g]=[0,1,2].map(i=>b.poly[(edge+i)%4]);
  const w=Math.hypot(c[0]-a[0],c[1]-a[1])/2, d=Math.hypot(c[0]-g[0],c[1]-g[1]);
  const floor=ground(b.door[0],b.door[1])+.025, H=b.height, top=gilt?H:b.ridge;
  const co=Math.cos(b.door[2]), sn=Math.sin(b.door[2]);
  const p=(x,y,z)=>[a[0]+(x+w)*co-z*sn,floor+y,a[1]+(x+w)*sn+z*co];
  // The rail's shell is the real steel building on Waterworks Road: pale cream walls, white roof (5830).
  const wall=gilt?GILT_BRICK:0xd3cfc0, trim=gilt?0xcfa954:0xc99856, shade=gilt?0x0b1814:0x281925;
  const light=gilt?0xffd27a:0xffc475, neon=gilt?0x3ddb8a:0xff254e;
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
  const stone=gilt?M.BRICK:M.METAL;
  panel(0,(base+H)/2,2*w,H-base,0,wall,stone);
  if(!gilt)face([[w,base,-d],[-w,base,-d],[-w,H,-d],[w,H,-d]],wall,stone);
  for(const side of gilt?[1]:[-1,1]){
    const x=side*w;
    const strip=[[x,base,0],[x,base,-d],[x,H,-d],[x,H,0]];
    face(side>0?strip:strip.reverse(),wall,stone);
    if(gilt)continue;
    const slope=[[x,H,0],[x,H,-d],[0,top,-d],[0,top,0]];
    face(side>0?slope:slope.reverse(),0xe6e8e7,M.METALROOF);
  }
  if(gilt){
    face([[-w,H,0],[w,H,0],[w,H,-d],[-w,H,-d]],0x9ca5a7,M.MEMBRANE);
    giltStreet(buf,b,{floor,base,M,near:lod!=='far'});
  }
  else{
    face([[-w,H,0],[w,H,0],[0,top,0]],wall,stone);
    face([[w,H,-d],[-w,H,-d],[0,top,-d]],wall,stone);
  }
  ledge(0,H-.13,2*w+.14,.28,.2,shade);
  ledge(0,3.89,9.8,1.49,.32,shade);
  panel(0,3.88,8.9,.52,.325,gilt?0x1c3d2e:0x661923);
  panel(0,1.28,2.62,2.56,.06,shade);
  for(const sign of [-1,1]){
    panel(0,3.88+sign*.65,9.61,.064,.35,neon,M.NEON);
    panel(sign*1.34,1.32,.089,2.63,.13,light,M.NEON);
  }
  if(lod==='far')return;
  const {tube,word}=tubing(face,M);
  panel(0,3.88,9.4,1.19,.333,shade);
  word(gilt?club.sign:'VELVET RAIL',0,3.51,gilt?.14:.122,.36,light);
  if(!gilt)word('THE',0,5.52,.095,.14,light);
  ledge(0,2.78,6.55,.46,2.12,gilt?0x143329:0x771d36);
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
    // A Deco sunburst in each side panel.
    for(let i=-5;i<=5;i++){
      const u=mid+width*.078*i;
      tube(mid+.025*i,1.11,u,3.66-.058*i*i,.025,.15,i%2?neon:light);
    }
    for(const j of [-1,1])tube(side*4.14+.39*j,1.12,side*4.14-.39*j,2.39,.024,.11,light);
  }
}

// The Gilt's street sides, from photos 5257 and 5839 (June 2026): four brick bays on Locust Street with paired
// many-paned sashes, navy panels and awnings and a deep bracketed cornice; cream ribbed steel on the south wall,
// its top stepping down towards the back. The club is fictional, so the real tenant's boards stay blank.
function giltStreet(buf,b,{floor,base,M,near}){
  const wallFrame=(a,c)=>{
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]), tx=(c[0]-a[0])/L, tz=(c[1]-a[1])/L;
    const p=([u,y,z])=>[a[0]+tx*u-tz*z,floor+y,a[1]+tz*u+tx*z];
    const face=(points,color,mat=M.PLAIN,uv=points.map(([u,y])=>[u,y]))=>buf.face(points.map(p),Array.isArray(color)?color:new Color(color).toArray(),mat,uv);
    const panel=(u,y,w,h,z,color,mat)=>face([[u,y,z],[u+w,y,z],[u+w,y+h,z],[u,y+h,z]],color,mat);
    const box=(u,y,w,h,z,back,color,mat)=>{
      panel(u,y,w,h,z,color,mat);
      face([[u,y+h,z],[u+w,y+h,z],[u+w,y+h,back],[u,y+h,back]],color,mat,[[u,z],[u+w,z],[u+w,back],[u,back]]);
      face([[u,y,back],[u+w,y,back],[u+w,y,z],[u,y,z]],color,mat,[[u,back],[u+w,back],[u+w,z],[u,z]]);
      for(const [x,q] of [[u,[[back,y],[z,y],[z,y+h],[back,y+h]]],[u+w,[[z,y],[back,y],[back,y+h],[z,y+h]]]])face(q.map(([d,t])=>[x,t,d]),color,mat,q);
    };
    return {L,face,panel,box};
  };
  const [nw,sw,se,ne]=b.poly, brick=GILT_BRICK, cream=0xd9d0be, steel=0xe4ddca, navy=0x222d42, awning=0x213a72, stone=0xd8d0c1, H=b.height;
  // South: the steel cladding and its steps, seen from the car park.
  const south=wallFrame(sw,se);
  const steps=near?[[0,7.4,13.35],[7.4,12.8,13.5],[12.8,18,13.65],[18,23.2,13.8],[23.2,27.6,13.95],[27.6,south.L,14.9]]:[[0,27.6,13.65],[27.6,south.L,14.9]];
  for(const [u,v,t] of steps){
    south.panel(u,base,v-u,t-base,0,steel,M.METAL);
    if(near)south.face([[v,H,-.25],[u,H,-.25],[u,t,-.25],[v,t,-.25]],steel,M.METAL);
    if(near)south.box(u,t-.06,v-u,.1,.05,-.27,0xb9b3a4,M.METAL);
  }
  // Locust Street.
  const {L,face,panel,box}=wallFrame(se,ne), bay=(L-.6)/4;
  panel(0,base,L,14.1-base,0,brick,M.BRICK);
  box(0,13.5,L,.58,1.15,0,cream,M.PLAIN);
  if(near){box(0,14.08,L,.55,.05,-.3,brick,M.BRICK); box(5,14.6,L-10,.36,.07,-.3,brick,M.BRICK);}
  else panel(0,14.08,L,.75,.05,brick,M.BRICK);
  if(near)face([[L,H,-.3],[0,H,-.3],[0,14.1,-.3],[L,14.1,-.3]],brick,M.BRICK);
  for(let i=0;i<4;i++){
    const u=.6+i*bay, w=bay-.6;
    panel(u,6.5,w,.95,.03,navy);
    if(near)panel(u,3.05,w,1.1,.03,navy);
    else{panel(u,.3,w,3.8,.02,0x252b36);panel(u+.2,4.6,w-.4,1.85,.02,0x59646e);panel(u+.35,8.65,w-.7,2.9,.02,0x59646e);continue;}
    // Upper floors: two sashes of three by six panes over one wide window with a narrow light at its right.
    box(u,8.47,w,.16,.12,0,stone,M.STONE); box(u,4.42,w,.16,.12,0,stone,M.STONE);
    for(const x of [u+w/2-1.6,u+w/2+.2]){
      panel(x,8.65,1.4,2.9,.03,0xc9c4b8); panel(x+.08,8.73,1.24,2.74,.045,[0,0,.25],M.GLASS);
      for(const k of [1,2])panel(x+.08+k*.413-.02,8.73,.04,2.74,.055,0xc9c4b8);
      for(let k=1;k<6;k++)panel(x+.08,8.73+k*.457-.02,1.24,.04,.055,0xc9c4b8);
    }
    panel(u+.15,4.6,w-.3,1.85,.03,stone);
    panel(u+.23,4.68,w-1.15,1.69,.045,[0,0,.3],M.GLASS); panel(u+w-.82,4.68,.59,1.69,.045,[0,0,.12],M.GLASS);
    // Street floor: dark glazed fronts, one of them the entrance, under navy canvas.
    panel(u,-.15,w,3.2,.02,0x24272b); panel(u,-.15,w,.55,.04,0x2b2f36);
    const door=i===1;
    for(let k=0;k<4;k++){const x=u+.12+k*(w-.24)/4, low=door&&(k===1||k===2)?.12:.45;panel(x+.03,low,(w-.24)/4-.06,2.85-low,.05,[0,0,.2],M.GLASS);}
    if(door)for(const x of [u+w/2-.07,u+w/2+.04])box(x,1,.03,.5,.1,.05,0xb9bcbd,M.METAL);
    const out=1.15,top=3.05,low=2.3;
    face([[u,low,out],[u+w,low,out],[u+w,top,.05],[u,top,.05]],awning); face([[u,top,.045],[u+w,top,.045],[u+w,low,out-.01],[u,low,out-.01]],0x1b2f5c);
    box(u,low-.16,w,.16,out,out-.02,awning);
    for(const x of [u,u+w]){const t=[[x,low,.05],[x,low,out],[x,top,.05]];face(x===u?t:t.reverse(),awning,M.PLAIN,[[0,0],[1,0],[0,1]]);}
  }
  if(near)for(let i=0;i<5;i++){const u=i*bay; box(u,base,.6,13.5-base,.14,0,brick,M.BRICK); box(u-.04,-.2,.68,.5,.18,0,stone,M.STONE);}
  if(!near)return;
  // Scrolled brackets under the cornice, two to a bay.
  const profile=[[0,13.5],[0,11.9],[.22,12.15],[.45,12.8],[1.05,13.2],[1.05,13.5]];
  for(let i=0;i<9;i++){
    const u=.14+i*bay/2, w=.32, at=i%2?0:.14;
    for(const x of [u,u+w]){const q=profile.map(([d,y])=>[x,y,Math.max(d,at&&d?d:0)]);face(x===u?q:[q[0],...q.slice(1).reverse()],cream,M.PLAIN,profile);}
    for(let k=1;k<4;k++){const [d,y]=profile[k],[e,t]=profile[k+1];face([[u,y,d],[u+w,y,d],[u+w,t,e],[u,t,e]],0xcfc5b1);}
  }
}

// Elm and Webster (photo 4553, May 2026): a red brick shop under a deep ribbed steel mansard that wraps the
// Webster corner, with grey panels and white piers below. u runs from the Webster end, metres. The real tenant's
// name is left off because the club is fictional; its two small signs hang where the shop's boards do.
function glowFront(buf,b,{ground,lod,mat:M}){
  const {edge,doorAt}=CLUBS.glow, [a,c,g]=[0,1,2].map(i=>b.poly[(edge+i)%4]);
  const L=Math.hypot(c[0]-a[0],c[1]-a[1]), D=Math.hypot(c[0]-g[0],c[1]-g[1]);
  const floor=ground(b.door[0],b.door[1])+.025, co=Math.cos(b.door[2]), sn=Math.sin(b.door[2]);
  const p=(u,y,d)=>[a[0]+u*co-d*sn,floor+y,a[1]+u*sn+d*co];
  const brick=0x8f5442, grey=0x55595f, white=0xe9e8e4, steel=0x6b747e, dark=0x1d2126, H=b.height, top=7.25, eave=2.88;
  const paint=(points,uv,color,mat=M.PLAIN)=>buf.face(points.map(v=>p(...v)),new Color(color).toArray(),mat,uv);
  const face=(points,color,mat)=>paint(points,points.map(([u,y])=>[u,y]),color,mat);
  const panel=(u,v,y,t,d,color,mat)=>face([[u,y,d],[v,y,d],[v,t,d],[u,t,d]],color,mat);
  const base=Math.min(-.35,...b.poly.map(([x,z])=>ground(x,z)-floor-.18));
  // A wall seen from outside, from its left end; the parapet steps down towards the back of the lot.
  const wall=(from,to,y,t)=>{const l=Math.hypot(to[0]-from[0],to[1]-from[1]);
    paint([[from[0],y,from[1]],[to[0],y,to[1]],[to[0],t,to[1]],[from[0],t,from[1]]],[[0,y],[l,y],[l,t],[0,t]],brick,M.BRICK);};
  wall([0,0],[L,0],base,top);
  wall([L,-D],[0,-D],base,H);
  let back=0;
  for(const [depth,h] of [[7,top],[13,6.85],[24,6.5],[D,H]]){
    wall([0,-depth],[0,-back],base,h); wall([L,-back],[L,-depth],base,h);
    paint([[0,h-.3,-back],[L,h-.3,-back],[L,h-.3,-depth],[0,h-.3,-depth]],[[0,back],[L,back],[L,depth],[0,depth]],0x6d6b69,M.MEMBRANE);
    if(depth<D)wall([L,-depth],[0,-depth],h-.7,h);
    back=depth;
  }
  // Mansard: the long street slope, a cut corner and a short return along Webster, all closed underneath.
  const out=2.45, side=-2.05, turn=-2.75;
  const slope=(p0,p1,q0,q1)=>{const l=Math.hypot(p1[0]-p0[0],p1[2]-p0[2]),m=Math.hypot(q1[0]-q0[0],q1[2]-q0[2]),s=Math.hypot(top-eave,out);
    paint([p0,p1,q1,q0],[[-l/2,0],[l/2,0],[m/2,s],[-m/2,s]],steel,M.METALROOF);};
  slope([0,eave,out],[L+.2,eave,out],[0,top,0],[L+.2,top,0]);
  paint([[side,eave,-.2],[0,eave,out],[0,top,0]],[[-1.6,0],[1.6,0],[0,5]],steel,M.METALROOF);
  slope([side,eave,turn],[side,eave,-.2],[0,top,turn],[0,top,0]);
  face([[L+.2,eave,out],[L+.2,eave,0],[L+.2,top,0]],steel,M.METALROOF);
  face([[side,eave,turn],[0,top,turn],[0,eave,turn]],steel,M.METALROOF);
  paint([[0,eave,0],[L+.2,eave,0],[L+.2,eave,out],[0,eave,out]],[[0,0],[L,0],[L,out],[0,out]],0x8d8f90);
  paint([[side,eave,turn],[0,eave,turn],[0,eave,out],[side,eave,-.2]],[[0,0],[2,0],[2,5],[0,2.5]],0x8d8f90);
  panel(-.03,L+.23,top-.02,top+.13,.05,0xb9b2a4);
  // Grey shopfront between white piers, a white plinth past the entrance.
  panel(.02,L-.02,-.12,eave,.03,grey);
  for(const [u,v] of [[0,.75],[6.1,6.93],[L-.55,L]]) panel(u,v,-.14,eave,.06,white);
  panel(6.93,15.1,-.12,.5,.05,white);
  const [l,r]=[doorAt-.9,doorAt+.9];
  panel(l,r,-.02,eave-.02,.055,white);
  panel(l+.07,l+1.03,.02,2.12,.075,0xd8d9d6);
  panel(l+.17,l+.93,.22,2.0,.09,0x23282e,M.GLASS);
  panel(l+1.1,r-.05,.05,eave-.1,.075,0x1b2026,M.GLASS);
  if(lod==='far')return;
  panel(l+.07,l+1.03,2.24,2.78,.075,0x1b2026,M.GLASS);
  panel(l+.86,l+.9,.85,1.35,.13,0xb9bcbd,M.METAL);
  panel(1.45,3.5,1.24,2.1,.06,white); panel(1.53,3.42,1.32,2.02,.075,0xb9c0bf,M.GLASS);
  panel(3.68,4.0,1.45,1.78,.09,dark);
  panel(12.1,13.26,.0,2.32,.06,white); panel(12.2,13.16,.03,2.24,.075,0xcfd1d2,M.DOOR);
  panel(15.1,18.0,-.06,2.5,.06,white);
  for(let i=0;i<4;i++) panel(15.24,17.86,.02+i*.58,.56+i*.58,.075,0xdcdedd,M.GARAGE);
  // Little glass-block vents along the Webster wall.
  for(const u of [-6.8,-12.4,-18,-24]) face([[-.02,.95,u-.14],[-.02,.95,u+.14],[-.02,1.62,u+.14],[-.02,1.62,u-.14]],white);
  // The club's own boards.
  const {tube,word}=tubing(face,M), light=0x59efff, neon=0xff49bc;
  panel(1.2,3.75,2.2,2.78,.08,dark); word('21+',2.475,2.33,.062,.1,light);
  panel(9.15,12.0,.92,2.58,.07,dark);
  word('AFTERGLOW',10.575,1.72,.049,.09,light);
  tube(9.35,1.42,11.8,1.42,.022,.09,neon); tube(9.35,2.3,11.8,2.3,.022,.09,neon);
  // Turquoise bench on the walk.
  const bench=(u,v,y,t,d,depth,color)=>{panel(u,v,y,t,d,color);face([[u,t,d],[v,t,d],[v,t,d-depth],[u,t,d-depth]],color);
    for(const x of [u,v]){const q=[[x,y,d],[x,y,d-depth],[x,t,d-depth],[x,t,d]];paint(x===v?q:q.reverse(),[[0,y],[1,y],[1,t],[0,t]],color);}};
  bench(7.0,9.0,.42,.52,.72,.45,0x3f9aa0); bench(7.0,9.0,.62,1.02,.27,.05,0x3f9aa0);
  for(const u of [7.05,8.87]) bench(u,u+.08,-.05,.42,.7,.42,0x357f85);
}
