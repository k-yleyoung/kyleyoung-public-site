import * as THREE from 'three';
const paint = hex => new THREE.Color(hex).toArray();
const steel = paint('#858989'), pale = paint('#d6d2c5'), dark = paint('#333532'),
  yellow = paint('#bb8a31'), rubber = paint('#282827'), red = paint('#893931');

// Extrude along the true wall normal, including the non-axial walls of OSM footprints.
export function workshopWall(W, P, b, e, floor, frame, trim, mat, ground) {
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
  if (model === 'green') return greenShop(W, P, e, floor, frame, trim, mat, ground, box);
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
  if (b.workshop.front && span > 20) return surveyedFront(W, P, b.workshop.front, span, h, frame, trim, mat, box);
  // Locust opposite the fire station (1350, 1353). The work bay sits south
  // of the office window, with a separate personnel door in between.
  if (b.id === 451152013 && span > 15 && span < 17 && outward(0) < -.96) {
    const northFirst = e.dir[0]*frame.r[1] + e.dir[1]*frame.f[1] > 0;
    const at = x => northFirst ? x : span - x;
    const glass = (x,y,w,h) => {
      const left = at(x)-w/2, right = at(x)+w/2;
      W.face([P(left,floor+y,.143),P(right,floor+y,.143),P(right,floor+y+h,.143),P(left,floor+y+h,.143)],
        [.1,.1,.21],mat.GLASS,[[0,0],[1,0],[1,1],[0,1]]);
    };
    const green = paint('#384d3e');
    box(span/2,h-.17,span,.19,.15,green);
    box(at(2.88),1.02,2.87,1.16,.119,dark);
    for (const x of [2.2,3.56]) glass(x,1.09,1.29,1.01);
    box(at(2.88),.986,2.99,.076,.232,steel);
    box(at(6.44),-.03,1.13,2.21,.119,dark);
    box(at(6.44),.01,1,2.1,.135,pale);
    glass(6.44,1.18,.68,.71);
    box(at(6.07),.91,.17,.05,.23,dark);
    box(at(10.69),-.04,4.28,3.68,.098,green);
    box(at(10.69),-.025,4.03,3.54,.117,pale,.098,mat.ROLL_UP);
    for (let i=0;i<6;i++) box(at(10.69),i*.58,4.03,.021,.137,steel,.117);
    box(at(9.03),1.17,.43,.09,.176,rubber);
    box(at(13.67),-.21,.09,3.36,.113,steel);
    box(at(13.67),1.02,.22,.3,.179,dark);
    return;
  }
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

// A photographed public wall (south-workshops `fronts`): sliding doors, a man
// door, an entrance board and re-clad panels at measured distances from the
// corner nearest `front.from`.
function surveyedFront(W, P, front, span, h, frame, trim, mat, box) {
  const corner = along => { const [x, , z] = P(along, 0, 0); return frame.toWorld(x, z); };
  const [fx, fz] = front.from;
  const [a0, a1] = [corner(0), corner(span)];
  const fromStart = Math.hypot(a0[0] - fx, a0[1] - fz) <= Math.hypot(a1[0] - fx, a1[1] - fz);
  const at = ([u0, u1]) => [fromStart ? (u0 + u1) / 2 : span - (u0 + u1) / 2, Math.min(u1, span) - u0];
  if (front.reclad) {
    const [x, w] = at(front.reclad);
    box(x, -.1, w, h - .2, .03, paint(front.recladColour), .018, mat.METAL);
  }
  const doorH = Math.max(2.4, h - .42), door = paint(front.doorColour);
  for (const leaf of front.doors ?? []) {
    const [x, w] = at(leaf);
    box(x, -.09, w + .16, doorH + .08, .05, dark);
    box(x, -.09, w, doorH, .075, door, .05, mat.METAL);
    box(x, -.09, .07, doorH, .09, scaleColour(door, .6), .075);
    box(x, doorH + .02, w + .6, .16, .12, trim);
  }
  if (front.door) {
    const [x, w] = at(front.door);
    box(x, -.06, w + .12, 2.2, .04, dark);
    box(x, -.06, w, 2.12, .06, paint('#c8cacb'), .04);
    box(x + w * .32, .95, .05, .1, .09, steel, .06);
  }
  if (front.board) {
    // CFM Machine Shop entrance board: a black panel between red bands,
    // lettered by shop-photo-details.js, about 1.35 m tall, its top 0.33 m under the eave.
    const [x, w] = at(front.board);
    const top = h - .33;
    for (const [y0, y1, c] of [[top - .1, top, '#c0272d'], [top - .57, top - .1, '#1d1d1d'], [top - .95, top - .57, '#1d1d1d'], [top - 1.35, top - .95, '#c0272d']])
      box(x, y0, w, y1 - y0, .07, paint(c), .03);
  }
}
const scaleColour = (c, k) => c.map(v => v * k);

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

// Green Street views 1489, 1490, 1493. Wall distances run from the
// eastern corner toward the west on the long street elevation.
function greenShop(W,P,e,floor,frame,trim,mat,ground,box) {
  const width=e.L, h=e.top-floor;
  const south=e.n[1]>.95, east=e.n[0]>.95;
  const grade=(s,d)=>{
    const [u,,v]=P(s,0,d);
    return ground(...frame.toWorld(u,v))-floor;
  };
  const beam=paint('#675e54'), cream=paint('#e6d8c5'), red=paint('#b35041');
  for(const x of [.074,width-.074]) box(x,-.65,.148,h+.65,.092,trim);
  if(!east && !south) return;
  const panel=(s,y,w,t,col,m,d)=>{
    const f=(x,l)=>P(x,l+floor,d);
    const a=s-w/2,b=s+w/2;
    W.face([f(a,y),f(b,y),f(b,y+t),f(a,y+t)],col,m,[[0,0],[w,0],[w,t],[0,t]]);
  };
  // Raised folded sheet seams extend below the level plinth to follow
  // the grade. Narrow return faces catch the morning sun.
  for(let s=.317;s<width-.19;s+=.317) {
    if (east && Math.abs(s-width/2)<3.24) continue;
    const p=(x,y,d)=>P(s+x,y+floor,d);
    for(const side of [-1,1])
      W.face([p(.025*side,-.62,.005),p(.011*side,-.62,.039),p(.011*side,h,.039),p(.025*side,h,.005)],red,mat.PLAIN);
  }
  if (east) {
    const x=width/2, bottom=grade(x,.18)+.078;
    const height=h-bottom+.06;
    box(x,bottom-.17,6.39,height+.25,.104,trim);
    box(x,bottom-.15,6.21,height+.19,.12,dark,.104);
    panel(x,bottom-.11,6.03,height+.11,pale,mat.ROLL_UP,.143);
    box(x,bottom-.047,6.04,.082,.169,rubber,.12);
    box(x,bottom+height+.27,.52,.19,.236,dark);
    panel(x,bottom+height+.302,.41,.138,pale,mat.PORCH_LAMP,.244);
    return;
  }
  box(width/2,h-.194,width,.19,.313,beam);
  box(width/2,h-.076,width,.095,.344,steel,.312);
  for(let i=0;i<5;i++){
    const s=.37+(width-.74)*i/4, toe=grade(s,.177)+.123;
    box(s,toe,.113,h-toe-.07,.171,beam);
    for(const t of [toe+.06,h-.33]) box(s,t,.132,.059,.192,steel,.148);
    // Bottom elbows bend into dark flexible extensions on the gravel.
    const run=i===4 ? .35 : 1.57, end=s+(i===3 ? .44 : -.38);
    const rings=[[s,toe+.05,.112],[s,toe,.248],[end,grade(end,run)+.117,run]]
      .map(([x,y,d])=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>P(x+a*.054,y+floor+b*.054,d)));
    for(let j=1;j<rings.length;j++)for(let k=0;k<4;k++){
      const m=(k+1)%4;
      W.face([rings[j-1][k],rings[j-1][m],rings[j][m],rings[j][k]],dark,mat.PLAIN);
    }
  }
  const x=width-2.33, low=grade(x,.13)+.09;
  box(x,low-.09,1.19,2.29,.084,trim);
  panel(x,low-.06,1.065,2.182,cream,mat.PLAIN,.095);
  box(x-.426,low+1,.086,.238,.132,steel,.095);
  box(x-.392,low+1.107,.146,.041,.187,dark,.131);
  box(x,low+2.32,.243,.19,.211,dark);
  panel(x,low+2.35,.193,.126,pale,mat.PORCH_LAMP,.217);
  const u=x-1.63;
  box(u,low+1.21,.44,.794,.22,steel);
  box(u,low+1.25,.398,.683,.235,pale,.219);
  for (const a of [-.152,.152,.334])
    box(u+a,grade(u+a,.1),.043,a>.3?2.85:2.32,.116,steel);
  const face=(d,r)=>Array.from({length:10},(_,i)=>P(u+r*Math.cos(i*.2*Math.PI),floor+low+1.78+r*Math.sin(i*.2*Math.PI),d));
  W.face(face(.25,.119),dark,mat.PLAIN);
  W.face(face(.275,.093),steel,mat.PLAIN);
  W.face(face(.285,.065),pale,mat.PLAIN);
}
