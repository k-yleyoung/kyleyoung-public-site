// Travel trailers visible on opposite sides of Tomahawk in 3377 and
// 3381–83. Local +x points at the hitch. The same dimensions drive the
// collision outlines, axle locations and the streamed street geometry.
const halfWidth = 1.17;
const tail = -3.28, nose = 3.28, coupler = 4.45;
export const isTrailer = f => f?.kind === 'travel-trailer' &&
  (f.nose === 1 || f.nose === -1) && Array.isArray(f.c) && f.c.length === 2 && f.c.every(Number.isFinite);

export function trailerOutlines(f) {
  const [x,z]=f.c;
  const ring=points=>points.map(([u,v])=>[x+u*f.nose,z+v*f.nose]);
  return [
    ring([[tail,-halfWidth],[tail,halfWidth],[nose,halfWidth],[nose,-halfWidth]]),
    ring([[nose,-.67],[nose,.67],[coupler,.1],[coupler,-.1]]),
  ];
}

export function buildTrailer(buf,f,ground,M,paint,box) {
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
