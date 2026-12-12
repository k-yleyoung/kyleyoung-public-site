import * as THREE from 'three';
const paint = hex => new THREE.Color(hex).toArray();
const steel = paint('#858989'), pale = paint('#d6d2c5'), dark = paint('#333532'),
  yellow = paint('#bb8a31'), rubber = paint('#282827'), red = paint('#893931');

// Extrude along the true wall normal, including the non-axial walls of OSM footprints.
export function workshopWall(W, P, b, e, floor, frame, trim, mat) {
  const { model, baySide } = b.workshop;
  const span = e.L, h = e.top - floor;
  if (span < 3 || h < 2.25) return;
  const box = (x, y, w, height, d, colour, start = .018, material = mat.PLAIN) => {
    const a=x-w/2, c=x+w/2, low=floor+y, top=low+height;
    const p=P(a,low,d), q=P(c,low,d), r=P(c,top,d), s=P(a,top,d);
    W.face([p,q,r,s],colour,material,[[0,0],[w,0],[w,height],[0,height]]);
    W.face([P(a,low,start),p,s,P(a,top,start)],colour,mat.PLAIN);
    W.face([q,P(c,low,start),P(c,top,start),r],colour,mat.PLAIN);
    W.face([s,r,P(c,top,start),P(a,top,start)],colour,mat.PLAIN);
  };
  const a = baySide*Math.PI/180;
  const outward = (j) => e.n[0]*frame.r[j] + e.n[1]*frame.f[j];
  const publicFace = baySide == null ? e.isFront : (outward(0)*Math.sin(a)-outward(1)*Math.cos(a)) * (b.src==='usa_structures' && outward(0)<0 ? -1 : 1) > .84;
  const storage = model === 'storage';
  box(span/2, -.13, span, storage ? .64 : .27, .043, storage ? trim : steel);
  box(span/2,h-.16,span,.16,.12,trim);
  for (const x of [.09,span-.09]) box(x,-.1,.16,h+.1,.082,trim);
  // Corner utility connections, a louvred exhaust, galvanized service conduit.
  if (!publicFace && span > 7) {
    box(1.84,1.08,.46,.59,.24,steel);
    box(1.74,1.66,.058,h-1.68,.105,steel);
    box(1.95,-.14,.048,1.24,.096,dark);
    box(1.84,1.26,.22,.23,.29,dark,.24);
    box(1.84,1.295,.15,.16,.302,pale,.29);
    if (span > 11) {
      box(span-2.2,h-1.4,1.18,.89,.145,steel);
      box(span-2.2,h-1.34,1.06,.77,.168,dark,.145,mat.LOUVER);
      box(span-2.2,h-.52,1.27,.075,.33,trim);
    }
    return;
  }
  if (!publicFace || span < 5.3) return;
  const dock = model === 'dock';
  const n = Math.max(1, Math.min(22, Math.floor((span-.65)/(storage ? 3.65 : dock ? 5.6 : 9))));
  const pitch = (span-.65)/n;
  const width = Math.min(pitch-.43,storage ? 3.13 : dock ? 3.2 : 4.23);
  const sill = dock ? 1.05 : -.09, height = Math.min(h-sill-.48, storage ? 3.04 : dock ? 3.07 : 4.25);
  for (let i=0;i<n;i++) {
    const x=.325+pitch*(i+.5);
    if (model === 'plant' && i%3===1) continue;
    box(x,sill,width+.24,height+.16,.10,trim);
    box(x,sill,width+.071,height+.061,.124,dark,.10);
    box(x,sill,width,height,.138,model==='red' ? red : pale,.124,mat.ROLL_UP);
    box(x,sill+.045,width,.078,.156,rubber,.138);
    box(x+width*.33,sill+.78,.29,.066,.191,steel,.138);
    box(x+width*.33,sill+.79,.14,.042,.206,dark,.191);
    box(x,sill+height+.17,.42,.145,.23,steel);
    box(x,sill+height+.17,.32,.098,.237,pale,.23,mat.PORCH_LAMP);
    if (dock || pitch-width>1.55) for (const side of [-1,1]) {
      const at = x + side*(width/2+.36);
      box(at,-.24,.18,1.4,.72,yellow,.54);
      box(at,.85,.187,.105,.725,rubber,.535);
      if (dock) box(at,.3,.29,.67,.24,rubber);
    }
  }
}

// Gravel courts from views 0414, 0822 and 1372. Retain the grass verge on Ryan.
// Vertices follow the DEM on a two metre lattice instead of bridging the slope.
const courts = new Map([
  [663137639, [[856.6,3370.5],[922.8,3370.5],[922.5,3445],[856.7,3445]]],
  [422035745, [[842.7,3601.3],[873.3,3600.6],[873.6,3610.4],[842.8,3610.65]]],
  [261980550, [[106,2669],[144,2668.8],[144,2689.6],[106,2690.8]]],
]);
const gravel = paint('#b5aa95');
export function workshopCourt(W,b,ground,mat) {
  const corners=courts.get(b.id);
  if (!corners) return;
  const [a,c,d,e]=corners;
  const dist=(p,q)=>Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/1.9);
  const nx=dist(a,c), nz=dist(a,e);
  const lerp=(u,v,t)=>u*(1-t)+v*t;
  const row=v=>Array.from({length:nx+1},(_,j)=>{
    const t=j/nx;
    const [x,z]=[0,1].map(k=>lerp(lerp(a[k],c[k],t),lerp(e[k],d[k],t),v));
    return [x,ground(x,z)+.054,z];
  });
  let start=row(0);
  for(let i=1;i<=nz;i++) {
    const end=row(i/nz);
    for(let j=0;j<nx;j++) {
      const points=[start[j],end[j],end[j+1],start[j+1]];
      W.buf.face(points,gravel,mat.GRAVEL,points.map(([x,,z])=>[(x-a[0])/(c[0]-a[0]),z]));
    }
    start=end;
  }
}
