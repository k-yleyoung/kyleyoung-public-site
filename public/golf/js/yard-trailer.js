// Travel trailers visible on opposite sides of Tomahawk in 3377 and
// 3381–83. Local +x points at the hitch. The same dimensions drive the
// collision outlines, axle locations and the streamed street geometry.
const halfWidth = 1.17;
const tail = -3.28, nose = 3.28, coupler = 4.45;
export const isTrailer = f => (f?.kind === 'motorhome' ? Number.isFinite(f.angle) :
  (f?.kind === 'travel-trailer' || f?.kind === 'boat-trailer') && (f.nose === 1 || f.nose === -1)) &&
  Array.isArray(f.c) && f.c.length === 2 && f.c.every(Number.isFinite);

const coachLength = 4.77, coachWidth = 1.22; // half extents
function coachFrame({c:[x,z],angle}) {
  const a=Math.cos(angle), b=Math.sin(angle);
  return (u,v)=>[x+a*u-b*v,z+b*u+a*v];
}

export function trailerOutlines(f) {
  if (f.kind === 'motorhome') {
    const p=coachFrame(f), a=coachLength, b=coachWidth;
    return [[p(-a,-b),p(-a,b),p(a,b),p(a,-b)]];
  }
  const [x,z]=f.c;
  const ring=points=>points.map(([u,v])=>[x+u*f.nose,z+v*f.nose]);
  if (f.kind === 'boat-trailer') return [
    ring([[-2.32,-1.04],[-2.32,1.04],[.84,1.08],[1.84,.74],[2.32,.14],[2.32,-.14],[1.84,-.74],[.84,-1.08]]),
    ring([[1.31,-.52],[1.31,.52],[2.95,.08],[2.95,-.08]]),
  ];
  return [
    ring([[tail,-halfWidth],[tail,halfWidth],[nose,halfWidth],[nose,-halfWidth]]),
    ring([[nose,-.67],[nose,.67],[coupler,.1],[coupler,-.1]]),
  ];
}

export function buildTrailer(buf,f,ground,M,paint,box) {
  if (f.kind === 'motorhome') return motorhome(buf, f, ground, M, paint, box);
  if (f.kind === 'boat-trailer') return coveredBoat(buf, f, ground, M, paint, box);
  const {c:[x,z],nose:s}=f;
  const floor=ground(x-.48*s,z);
  const point=([u,h,v])=>[x+s*u,floor+h,z+s*v];
  const face=(pts,c,m=M.METAL)=>buf.face(pts.map(point),c,m);
  const block=(u,y,v,w,h,d,col)=>box(buf,x+u*s,floor+y,z+v*s,w,h,d,0,col,M.METAL);
  const enamel=paint(f.stripe ? '#e3e2d6' : '#ddd9cb'),trim=paint('#f4f1e7'),frame=paint('#494943');
  const panel=paint('#bcbcb1'),black=paint('#282824'),lens=paint('#373d40');
  const stripe=paint(f.stripe ? '#355c62' : '#a08a70');
  // Rounded shoulders of the liner and the raked front wall.
  const section=[[tail,.54],[nose,.54],[nose,1.69],[2.98,2.54],[2.8,2.72],[2.54,2.78],
    [-3.02,2.78],[-3.21,2.68],[tail,2.48]];
  for(let i=0;i<section.length;i++){
    const [a,b]=section[i], [u,v]=section[(i+1)%section.length];
    face([[a,b,-halfWidth],[u,v,-halfWidth],[u,v,halfWidth],[a,b,halfWidth]],i?enamel:frame);
  }
  block(-.56,2.76,0,1.07,.24,.83,panel);
  block(-.56,2.95,0,1.13,.08,.9,trim);
  block(1.48,2.77,0,.54,.1,.53,trim);
  block(-.09,.41,0,6.43,.14,2.21,frame);
  for(const side of [-1,1]){
    const sideFace=(pts,d,c)=>face((side===1?pts:[...pts].reverse()).map(([u,h])=>[u,h,side*(halfWidth+d)]),c);
    const rect=(a,b,w,h,d,c)=>sideFace([[a,b],[a+w,b],[a+w,b+h],[a,b+h]],d,c);
    sideFace(section,0,enamel);
    rect(-3.25,.62,6.5,.095,.008,panel);
    rect(-3.25,.75,6.5,.04,.008,stripe);
    sideFace([[-3.25,.87],[-1.9,.87],[1.85,1.25],[3.21,1.25],[3.21,1.33],[1.83,1.33],[-1.9,1.04],[-3.25,1.04]],.009,stripe);
    // Awning cassette, hatch, shaded windows and a glazed side door.
    block(-.21,2.57,side*1.19,5.86,.12,.11,trim);
    rect(-3.04,1.13,1.21,.45,.013,panel);
    rect(-3,1.17,1.13,.37,.016,enamel);
    for(const [a,w] of [[-2.91,1.12],[-1.43,.62],[.11,1.53]]){
      rect(a,1.67,w,.76,.016,frame);
      rect(a+.036,1.71,w-.072,.68,.024,lens);
      rect(a+.035,2.19,w-.07,.061,.032,panel);
      rect(a+w*.51,1.7,.035,.68,.03,panel);
    }
    if(side===1){
      rect(1.94,.58,.84,1.91,.024,frame);
      rect(1.99,.63,.74,1.81,.031,trim);
      rect(2.09,1.65,.54,.59,.04,lens);
      rect(2.01,1.32,.1,.17,.048,black);
      block(2.36,.31,1.28,.72,.073,.32,frame);
    }
    // Both axles sit on the slope rather than inheriting the level roof.
    for(const axle of [-.91,-.1]){
      const y=ground(x+s*axle,z+s*side)-floor+.367;
      const ring=r=>Array.from({length:12},(_,i)=>[axle+r*Math.cos(i*Math.PI/6),y+r*Math.sin(i*Math.PI/6)]);
      const tire=ring(.37);
      sideFace(tire,.046,black);
      sideFace(ring(.217),.058,panel);
      sideFace(ring(.108),.063,frame);
      for(let i=0;i<12;i++){
        const [a,b]=tire[i], [u,v]=tire[(i+1)%12];
        const v0=side>0?.98:-1.216, v1=side>0?1.216:-.98;
        face([[a,b,v0],[u,v,v0],[u,v,v1],[a,b,v1]],black,M.PLAIN);
      }
    }
    box(buf,x+3.825*s,floor+.43,z+side*.33*s,1.34,.094,.094,-side*.51,frame,M.METAL);
    block(-3.29,.67,.92*side,.068,.19,.23,paint('#8c2f21'));
    block(3.284,1.38,.97*side,.028,.079,.11,paint('#bd672b'));
  }
  block(3.61,.53,0,.51,.57,.71,trim);
  block(4.21,.35,0,.46,.16,.136,frame);
  const foot=ground(x+s*4.17,z)-floor;
  block(4.17,foot-.015,0,.082,.67-foot,.082,panel);
}

// Fairview 3320 and 3323. White runabout under a fitted red cover on a
// single axle. The hull is level, with separate tire and jack contact points.
function coveredBoat(buf, { c: [x,z], nose }, ground, M, paint, box) {
  const ox = u => x + nose * u, oz = v => z + nose * v;
  const y = ground(ox(-.77), z);
  const pt = (u,h,v) => [ox(u), y + h, oz(v)];
  const block = (u,h,v,w,t,d,c,a=0) => box(buf,ox(u),y+h,oz(v),w,t,d,a,c,M.METAL);
  const ivory = paint('#e0ddcf'), red = paint('#ad372e'), rail = paint('#c6c6be');
  const rubber = paint('#28282a'), canvas = paint('#c55241'), seam = paint('#a94030');
  // Stations along the keel, beam radius, chine rise and top of canvas.
  const sections = [[-2.32,.91,0,1.68],[-1.85,.97,0,1.87],[-.43,.99,0,1.99],
    [.58,.96,.025,2.04],[1.22,.89,.09,1.71],[1.81,.68,.19,1.57],[2.17,.35,.37,1.52],[2.32,.07,.55,1.51]];
  const rings = sections.map(([u,w,r,h]) => {
    const side = [[0,.48+r],[.76,.76+r*.54],[.93,1.03+r*.35],[.98,1.22+r*.21],
      [1,1.27+r*.18],[1,1.34+r*.17],[.94,1.45],[.8,h-.025]];
    const half = side.map(([v,t])=>pt(u,t,v*w));
    return [...half,pt(u,h,0),...side.slice(1).reverse().map(([v,t])=>pt(u,t,-v*w))];
  });
  const shades = [rubber,ivory,red,rail,rubber,ivory,canvas,canvas];
  for (let i=0; i<rings.length-1; i++) {
    const a=rings[i], b=rings[i+1];
    for (let j=0; j<a.length; j++) {
      const k=(j+1)%a.length, band=Math.min(j,a.length-1-j);
      buf.face([a[j],b[j],b[k],a[k]],shades[band],band<6?M.METAL:M.PLAIN);
    }
  }
  for (const [i,d] of [[0,-1],[rings.length-1,1]]) {
    const ring=rings[i];
    for (let j=0; j<8; j++) {
      const points=[ring[j],ring[j+1],ring[15-j],ring[(16-j)%16]];
      if(j===0)points.pop();
      if(j===7)points.splice(2,1);
      buf.face(d<0?points:points.reverse(),shades[j],M.PLAIN);
    }
  }
  // Trailer rails converge on the winch and coupler.
  for (const s of [-1,1]) {
    block(-.61,.38,s*.68,3.43,.12,.093,red);
    block(1.87,.38,s*.35,1.76,.12,.092,red,-s*.391);
    block(-.78,.64,s*.94,.9,.075,.26,red);
    block(-2.33,.39,s*.77,.07,.107,.25,seam);
    const axle = ground(ox(-.77),oz(s*.98)) - y + .315;
    const circle = (i,r,v) => pt(-.77+r*Math.cos(i*Math.PI/6),axle+r*Math.sin(i*Math.PI/6),s*v);
    for (let i=0;i<12;i++) {
      const tire=[circle(i,.319,.87),circle(i+1,.319,.87),circle(i+1,.319,1.075),circle(i,.319,1.075)];
      buf.face(s>0?tire:tire.reverse(),rubber,M.PLAIN);
    }
    for (const [r,v,c] of [[.319,1.075,rubber],[.216,1.08,ivory],[.083,1.087,rail]]) {
      const disc=Array.from({length:12},(_,i)=>circle(i,r,v));
      buf.face(s>0?disc:disc.reverse(),c,M.METAL);
    }
  }
  block(2.39,.41,0,.11,.66,.12,rail);
  block(2.76,.36,0,.42,.13,.12,rail);
  const foot=ground(ox(2.63),z)-y;
  block(2.63,foot,0,.078,.56-foot,.078,rubber);
}

// Adam Drive 3397. Glazed rear panel, double stripe, ladder, awning and
// roof air conditioners on the long coach parked beside the evergreen.
function motorhome(buf,f,ground,M,paint,box) {
  const p=coachFrame(f), floor=ground(...f.c), l=coachLength, w=coachWidth;
  const pt=([u,h,v])=>{const [x,z]=p(u,v);return [x,floor+h,z];};
  const face=(pts,c)=>buf.face(pts.map(pt),c,M.PLAIN);
  const block=(u,h,v,a,b,d,c)=>{
    const [x,z]=p(u,v);
    box(buf,x,floor+h,z,a,b,d,f.angle,c,M.PLAIN);
  };
  const [shell,trim,rail,shade,glass,tire,blue,grey,red]=
    ['#d8d7c7','#eceade','#a9a99e','#484944','#293539','#242424','#285357','#6d8582','#80231c'].map(c=>paint(c));
  const section=[[-l,.46],[l,.46],[l,1.43],[4.53,2.99],[4.36,3.13],[-4.6,3.13],[-l,3.02]];
  for(let i=0;i<section.length;i++){
    const [a,b]=section[i],[u,h]=section[(i+1)%section.length];
    face([[a,b,-w],[u,h,-w],[u,h,w],[a,b,w]],i===0?shade:i===2?glass:shell);
  }
  block(0,.36,0,9.34,.13,2.18,shade);
  for(const u of [-3.36,1.72]){
    block(u,3.125,0,1.02,.22,.82,rail);
    block(u,3.315,0,1.06,.064,.86,trim);
    for(const v of [-.18,.18])block(u-.51,3.17,v,.014,.115,.315,shade);
  }
  for(const side of [-1,1]){
    const panel=(points,d,c)=>face((side>0?points:[...points].reverse()).map(([u,h])=>[u,h,side*(w+d)]),c);
    const rect=(u,h,a,b,d,c)=>panel([[u,h],[u+a,h],[u+a,h+b],[u,h+b]],d,c);
    panel(section,0,shell);
    rect(-4.73,.79,9.44,.048,.012,rail);
    rect(-4.7,2.88,9.16,.112,.015,trim);
    block(-.13,2.78,side*1.245,8.13,.094,.097,rail);
    for(const [u,a] of [[-3.95,1.09],[.31,.54],[1.57,.61],[2.5,.53],[3.44,.98]]){
      rect(u,1.81,a,.74,.011,shade);
      rect(u+.035,1.85,a-.07,.65,.018,glass);
      rect(u+.02,2.4,a-.04,.047,.022,grey);
    }
    for(const a of [-4.55,.26]){
      panel([[a,1.12],[a+1.61,1.38],[a+3.15,1.44],[a+1.63,1.48]],.014,grey);
      panel([[a+.24,.99],[a+1.55,1.24],[a+2.7,1.32],[a+1.72,1.37]],.018,blue);
      panel([[a+2.72,1.05],[a+3.6,1.24],[a+3.73,1.45],[a+2.63,1.44],[a+3.02,1.29]],.019,blue);
    }
    if(side===1){
      rect(1.46,.52,.82,2.19,.026,rail);
      rect(1.5,.57,.74,2.1,.031,trim);
      rect(1.58,1.82,.58,.72,.04,glass);
      rect(1.55,1.41,.12,.17,.045,shade);
      block(1.86,.34,1.24,.83,.061,.18,shade);
    }
    for(const axle of [-1.85,3.25]){
      const h=ground(...p(axle,side*1.11))-floor+.43;
      const ring=r=>Array.from({length:12},(_,i)=>[axle+r*Math.cos(i*Math.PI/6),h+r*Math.sin(i*Math.PI/6)]);
      const wheel=ring(.44);
      panel(ring(.512).slice(0,7),.021,trim);
      panel(ring(.478).slice(0,7),.024,shade);
      panel(wheel,.037,tire);
      panel(ring(.256),.048,rail);
      panel(ring(.158),.054,shade);
      panel(ring(.104),.06,trim);
      for(let i=0;i<wheel.length;i++){
        const [a,b]=wheel[i],[u,y]=wheel[(i+1)%wheel.length];
        const v0=side>0?.95:-1.257, v1=side>0?1.257:-.95;
        face([[a,b,v0],[u,y,v0],[u,y,v1],[a,b,v1]],tire);
      }
    }
    block(l,.86,side*.89,.04,.186,.43,trim);
  }
  const back=(v,h,a,b,d,c)=>face([[-l-d,h,v],[-l-d,h,v+a],[-l-d,h+b,v+a],[-l-d,h+b,v]],c);
  back(-.844,1.61,1.688,1.02,.012,rail);
  back(-.78,1.66,1.56,.88,.02,trim);
  back(-.55,1.87,1.1,.55,.03,glass);
  back(-.206,1.03,.412,.2,.02,shade);
  back(-1.21,.72,2.42,.072,.02,rail);
  for(const v of [-1,-.41,0,.41,1])back(v-.06,2.87,.12,.062,.022,red);
  for(const v of [-1.05,.83])for(const h of [.94,1.225])back(v,h,.223,.232,.03,red);
  for(const v of [.616,1.04])block(-l-.082,.62,v,.042,2.56,.042,rail);
  for(let n=0;n<9;n++)back(.61,.772+n*.265,.435,.034,.088,rail);
  block(-l,.455,0,.16,.15,2.43,trim);
}
