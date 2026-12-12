// Original exterior meshes based on the club photographs and Missouri Golf Tour.
// Local x runs to the right when looking at the front door. z faces the lot.
// The roof centres and main ridges are from the atlas, secondary faces inferred.
import { GREEN_HILLS_COURSE } from './golf-courses.js';

export function buildClubExterior(W, b, { floor, base, detail, ground, colour, mat }) {
  const hills = b.golfClub === GREEN_HILLS_COURSE;
  const [u,v] = W.fr.toLocal(...b.roofParts[0].c);
  const p = (x,y,z) => [x+u,floor+y,z+v];
  const grade = (x,z) => ground(...W.fr.toWorld(x+u,z+v)) - floor;
  const box = (a,b,y,h,c,d,col,m=mat.PLAIN) =>
    W.box3(a+u,b+u,y+floor,h+floor,c+v,d+v,col,m);
  const face = (vertices,col,m=mat.PLAIN,uv) => W.face(vertices.map(pt=>p(...pt)),col,m,uv);
  const white = colour('#f2efe3'), cream = colour('#e6e0d0'), brick = colour('#b8755c');
  const green = colour(hills ? '#2b5047' : '#4b7257'), edge = colour(hills ? '#1a3c33' : '#34533e');
  const dark = colour('#3b3934'), concrete = colour('#b7b1a6'), trim = hills ? dark : white;
  const bottom = base-floor, e = hills ? 3.7 : 4.5, peak = hills ? 6.4 : 7.2;

  function slab(x0,x1,z0,z1,y,paint=concrete,m=mat.CONCRETE) {
    box(x0,x1,Math.min(grade(x0,z1),grade(x1,z1),y)-.28,y,z0,z1,paint,m);
  }
  function post(x,z,top,width,col) {
    const half=width/2;
    // The capital is under the soffit. Omit the invisible top even at distance.
    W.box3(x+u-half,x+u+half,Math.min(grade(x,z),-.15)+floor,floor+top,
      z+v-half,z+v+half,col,mat.PLAIN,{top:false});
    if (!detail) return;
    for(const [a,b] of [[0,.18],[.18,.23],[top-.18,top-.1],[top-.1,top]]) {
      const r=half+(a===0 || b===top ? .063:.028);
      box(x-r,x+r,a,b,z-r,z+r,col);
    }
  }
  function sheet(corners,across) {
    // Upward winding with the seams running down the pitch.
    const a=corners[0], b=corners[1], c=corners[2];
    if((b[2]-a[2])*(c[0]-a[0]) < (b[0]-a[0])*(c[2]-a[2])) corners.reverse();
    face(corners,green,mat.METALROOF,corners.map(([x,,z])=>across ? [z,x] : [x,z]));
  }
  function gable(x0,x1,z0,z1,y,rise,col) {
    const x=(x0+x1)/2;
    for(const i of [x0,x1]) {
      sheet([[i,y,z0],[i,y,z1],[x,y+rise,z1],[x,y+rise,z0]],true);
      if(detail) box(i-.065,i+.065,y-.21,y,z0,z1,edge,mat.METAL);
    }
    face([[x0,y,z1],[x1,y,z1],[x,y+rise,z1]],col);
    face([[x1,y,z0],[x0,y,z0],[x,y+rise,z0]],col);
    if(detail) {
      for(const [a,b,c,d] of [[x0,y,x,y+rise],[x,y+rise,x1,y]]) {
        face([[a,b-.16,z1+.01],[c,d-.16,z1+.01],[c,d,z1+.01],[a,b,z1+.01]],green);
      }
      box(x0,x1,y-.21,y,z1-.24,z1,cream);
      face([[x0,y-.04,z0],[x1,y-.04,z0],[x1,y-.04,z1],[x0,y-.04,z1]],cream);
    }
  }
  function windowAt(x,z,side,w,bottom,h,arched=false,blind=false,cols=2) {
    const frame=(a,y,d)=>[x+Math.cos(side)*a+Math.sin(side)*d,y,z-Math.sin(side)*a+Math.cos(side)*d];
    const panel=(r,low,high,d,paint,m)=>{
      const pts=[[-r,low],[r,low],[r,high]];
      if(arched) for(let i=1;i<12;i++) pts.push([Math.cos(Math.PI*i/12)*r,high+Math.sin(Math.PI*i/12)*r]);
      pts.push([-r,high]);
      face(pts.map(([a,y])=>frame(a,y,d)),paint,m,pts.map(([a,y])=>[.5+a/(2*r),(y-low)/(high-low+(arched?r:0))]));
    };
    const rail=(a,b,y,h,d,col)=>face([frame(a,y,d),frame(b,y,d),frame(b,h,d),frame(a,h,d)],col);
    const r=w/2, high=bottom+h;
    panel(r+.09,bottom-.075,high+(arched?0:.083),.031,white,mat.PLAIN);
    panel(r,bottom,high,.055,blind?cream:[0,0,.36],blind?mat.PLAIN:mat.GLASS);
    rail(-r-.17,r+.17,bottom-.14,bottom-.05,.095,cream);
    if (blind) return;
    for(let i=1;i<cols;i++) {
      const a=w*i/cols-r;
      rail(a-.029,a+.029,bottom,high,.08,white);
    }
    if(arched) {
      for(const y of [bottom+h*.52,high])rail(-r,r,y-.038,y+.038,.083,white);
      for(let j=1;j<=5;j++) {
        const a=j*Math.PI/6;
        face([frame(-.028,high,.085),frame(.028,high,.085),frame(r*Math.cos(a-.029),high+r*Math.sin(a-.029),.085),
          frame(r*Math.cos(a+.029),high+r*Math.sin(a+.029),.085)],white);
      }
    }
  }
  function entry(x,z) {
    const r=hills?1.54:1.24;
    box(x-r,x+r,0,2.63,z,z+.09,trim);
    for(const side of [-1,1]) {
      const a=x+side*r/2;
      for (const [y0,y1] of [[.14,2.04],[2.12,2.54]]) {
        const w=r/2-.07;
        face([[a-w,y0,z+.1],[a+w,y0,z+.1],[a+w,y1,z+.1],[a-w,y1,z+.1]],
          [0,0,.29],mat.GLASS,[[0,0],[1,0],[1,1],[0,1]]);
      }
      box(x+side*.14-.023,x+side*.14+.023,.83,1.27,z+.11,z+.18,colour('#bdab81'),mat.METAL);
      const lx=x+side*(r+.41);
      box(lx-.11,lx+.11,1.82,2.24,z,z+.18,dark);
      box(lx-.087,lx+.087,1.9,2.16,z+.17,z+.19,white,mat.PORCH_LAMP);
    }
  }
  function shrub(x,z,r,ht=r*1.5) {
    const y=grade(x,z)-.065;
    const q=(i,h,radius)=>[x+Math.sin(i*Math.PI/4)*radius,y+h,z+Math.cos(i*Math.PI/4)*radius];
    for(let i=0;i<8;i++){
      const paint=colour(['#48592d','#546937','#3d572e'][i%3]);
      face([q(i,0,r*.67),q(i+1,0,r*.67),q(i+1,ht*.58,r),q(i,ht*.58,r)],paint,mat.LEAF);
      face([q(i,ht*.58,r),q(i+1,ht*.58,r),q(i+1,ht*.94,r*.56),q(i,ht*.94,r*.56)],paint,mat.LEAF);
      face([q(i,ht*.94,r*.56),q(i+1,ht*.94,r*.56),q(0,ht,0)],paint,mat.LEAF);
    }
  }

  if(hills) {
    // West lawn, green standing seam hip, pale vertical panels over a brick skirt.
    box(-8.81,8.86,bottom,e,-11.56,8.23,white,mat.METAL);
    if (detail) {
      box(-8.85,8.9,bottom,.85,-11.6,8.26,brick,mat.VARIEGATED_BRICK);
      for(let i=0;i<38;i++) {
        const x=-8.75+.316*i;
        box(x-.015,x+.015,.86,e,8.228,8.274,cream);
      }
    }
    const x=9.55,z0=-12.23,z1=9.03;
    const a=[0,peak,-5.23], b=[0,peak,2.85];
    for(const side of [-x,x])sheet([[side,e,z0],[side,e,z1],b,a],true);
    sheet([[-x,e,z0],[x,e,z0],a],false);
    sheet([[-x,e,z1],[x,e,z1],b],false);
    box(-x,x,e-.24,e,z0,z1,edge,mat.METAL);
    // White louvered roof lantern, cap and base flashing.
    box(-.76,.76,peak-.29,peak+1,-.69,.83,white);
    for(const dz of [-.8,.94]) {
      sheet([[-.88,peak+1,dz],[.88,peak+1,dz],[0,peak+1.71,.07]],false);
      sheet([[dz-.07,peak+1,-.8],[dz-.07,peak+1,.94],[0,peak+1.71,.07]],true);
    }
    if (detail) {
      for(let i=0;i<6;i++) {
        const y=peak+.13+i*.13;
        box(-.56,.56,y,y+.036,-.711,.851,colour('#8e9996'));
        box(-.78,.78,y,y+.036,-.49,.63,colour('#8e9996'));
      }
      box(-.83,.83,peak+.92,peak+1,-.77,.91,green);
    }
    const lip=12.31;
    gable(2.7,9.45,6.2,lip,3.43,.88,edge);
    for(const x of [3.3,8.79])post(x,11.64,3.38,.32,white);
    if (detail) {
      slab(-1.2,9.3,8.21,12.36,-.057);
      for (const x of [3.3,8.79])box(x-.25,x+.25,0,.91,11.39,11.89,edge);
      entry(1.64,8.23);
      windowAt(-5.17,8.23,0,2.7,1.35,1.14,false,true);
      for (const x of [-6.9,-3.45])box(x-.11,x+.11,1.17,2.62,8.24,8.37,edge);
      for (const x of [-6.7,-3.15,1.85,5.58])windowAt(x,-11.56,Math.PI,2.3,1,1.56);
      for (const z of [-7.7,-3.82,.11,4.21])windowAt(8.86,z,Math.PI/2,2.7,.98,1.54);
      for (const x of [-8.53,-.34])box(x-.055,x+.055,-.1,e,8.25,8.395,white);
      for (const z of [-6,-3.8,-1.6,.6,2.8,5,7.2])shrub(-9.72,z,.76);
      for (const x of [-8.1,-6,-4.4,-2.45])shrub(x,9.49,.63);
      for (const i of [0,1,2]) {
        const x=-4.08+i*1.13;
        box(x-.51,x+.51,-.26,.95,-12.93,-11.84,colour('#9b9e95'),mat.LOUVER);
      }
    }
  } else {
    // Washington Street. Long brick dining wing, round heads, extended
    // portico, white classical columns and opaque side arches.
    box(-21.04,21.14,bottom,e,-9.7,9.18,brick,mat.BRICK);
    box(6,21.14,bottom,e,-9.63,11.21,brick,mat.BRICK);
    box(-6.39,9,bottom,e,-12.83,-9.67,brick,mat.BRICK);
    box(-5.1,6,bottom,e-.34,9.16,17.25,brick,mat.BRICK);
    for(const z of [-10.34,11.91]) {
      sheet([[-21.66,e,z],[21.73,e,z],[21.73,peak,0],[-21.66,peak,0]],false);
      if(detail)box(-21.66,21.73,e-.2,e,z-.06,z+.06,edge);
    }
    for(const x of [-21.04,21.14]) {
      const pts=[[x,e,-9.7],[x,peak,0],[x,e,11.21]];
      face(x>0?pts:pts.reverse(),brick,mat.BRICK,pts.map(([,y,z])=>[z,y]));
    }
    box(-6.6,9.2,e-.1,e+.14,-13.04,-9.3,green,mat.METALROOF);
    gable(-5.54,6.44,1.45,21.28,4.21,1.94,cream);
    for(const x of [-4.65,-1.48,2.38,5.55])post(x,20.45,4.15,.31,white);
    if(detail) {
      // The apron falls about a metre away from the doors. Step the
      // plinth down to grade, keeping the columns on their own bases.
      for (let step=0;step<6;step++) {
        const z=17.21+step*.37;
        slab(-1.53,2.41,z,z+.375,-.04-step*.159);
      }
      for (const x of [-4.65,-1.48,2.38,5.55]) {
        box(x-.26,x+.26,grade(x,20.45)-.16,.03,20.19,20.71,white);
      }
      entry(.46,17.25);
      for(const x of [8.59,11.44,14.29,17.14])windowAt(x,11.21,0,1.51,.74,2.16,true,false,3);
      for(const z of [7.85,3.58,-.69,-4.96])windowAt(21.14,z,Math.PI/2,1.9,.64,2.4,true,true);
      for(const x of [-17.5,-14.43,-9.56,-6.7])windowAt(x,9.18,0,1.26,.84,2.02,true);
      for(const x of [-17.8,-14.7,-11.6,-8.5,11.3,14.4,17.5])windowAt(x,-9.7,Math.PI,1.69,.73,2.11,true);
      for(const x of [-4.55,5.45]) {
        slab(x-1.74,x+1.74,17.29,21.02,grade(x,19.44)+.06,colour('#72503b'),mat.MULCH);
        for(const t of [-.82,0,.82])shrub(x+t,19.15,.61,1.81);
      }
      for(const x of [7.18,8.6,10.3,13.8,15.23,18.26,19.7]) shrub(x,12.21,.82,.81+.15*Math.sin(x));
      for(const x of [-20.56,-6.16,6.43,20.59]){
        const z=x<0?9.19:11.23;
        box(x-.066,x+.066,-.18,e,z,z+.16,edge);
      }
      for(const [x,z] of [[-7.74,17.11],[16,15.04]]) {
        const y=grade(x,z);
        box(x-.058,x+.058,y-.1,y+2.85,z-.058,z+.058,dark);
        box(x-.139,x+.139,y+2.74,y+2.9,z-.139,z+.139,dark);
        box(x-.198,x+.198,y+2.9,y+3.3,z-.198,z+.198,white,mat.GLOBE_LAMP);
      }
    }
  }
  return { allowance: 6, eave:e, ridge:peak+(hills?1.71:0) };
}
