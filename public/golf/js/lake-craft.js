import * as THREE from 'three';
import { Mesher, M } from './vehicles-view.js';
import { seededRng } from './roam-core.js';

const enamel=[.019,.25,.29], navy=[.009,.041,.063], orange=[1,.155,.019], cream=[.9,.82,.636],
  teak=[.35,.135,.042], metal=[.51,.54,.5], dark=[.017,.02,.026], up=[0,1,0];
const shell=m=>new THREE.Mesh(m.build(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42}));
const tube=(m,a,b,r,c)=>m.beam(a,b,r,r,c,8);
const hoop=(m,r,t,c,x,y,z,rx=0)=>m.geometry(new THREE.TorusGeometry(r,t,8,32),c,M(x,y,z,rx));
const pillow=(m,w,d,x,y,z,angle)=>{
  m.box(w,.117,d,x,y,z,cream,angle);
  for(const s of [-1,1]) {
    m.geometry(new THREE.CylinderGeometry(.071,.071,d,12),enamel,M(x+s*w*.5,y,z,Math.PI/2+angle));
    m.box(.013,.119,d-.012,x+s*(w*.5-.038),y,z,teak,angle);
  }
};

// Glass-fibre lake runabout. Each station holds distance along hull, half beam,
// gunwale height. Longitudinal strakes run from the stem back into the transom.
export function buildRunabout() {
  const group=new THREE.Group(),m=new Mesher(),glass=new Mesher();
  const stations=[[-2.62,.017,.82],[-2.52,.275,.816],[-2.32,.5,.787],[-2,.707,.745],
    [-1.61,.851,.711],[-1.14,.928,.697],[-.75,.974,.686],[-.18,.992,.654],
    [.52,.991,.62],[1.22,.98,.577],[1.68,.964,.55],[2.06,.895,.527]];
  for(const side of [-1,1]) {
    function profile([z,w,h]) {
      const rise=Math.max(0,-z-1.3);
      return [[0,-.38+rise*.39,z],[.71,-.13+rise*.23,z],[.9,.07+rise*.13,z],
        [.964,h-.23,z],[.973,h-.19,z],[.99,h-.17,z],[1,h-.064,z],[1,h,z],
        [.855,h,z],[.78,.14,z],[0,.14,z]].map(([u,y,z])=>[u*w*side,y,z]);
    }
    const paint=[navy,navy,enamel,cream,orange,enamel,cream,teak,cream,teak];
    for(let i=1;i<stations.length;i++) {
      const a=profile(stations[i-1]),b=profile(stations[i]);
      for(let k=0;k<paint.length;k++) {
        m.quad(a[k],b[k],b[k+1],a[k+1],paint[k], k===7||k===9?up:[side*(k===8?-1:1),0,0]);
      }
      tube(m,a[7],b[7],.018,metal);
      tube(m,a[2],b[2],.018,enamel);
      if(i<=6) {
        const mid=p=>[0,p[1]+.044,p[2]];
        m.quad(mid(a[7]),a[8],b[8],mid(b[7]),teak,up);
        for(let j=1;j<9;j++) {
          const plank=p=>[p[0]*j/9,p[1]+.047*(1-j/9)+.002,p[2]];
          tube(m,plank(a[8]),plank(b[8]),.004,cream);
        }
      }
      if(i===stations.length-1) for(let k=0;k<=6;k++) {
        m.quad([0,b[k][1],b[k][2]],b[k],b[k+1],[0,b[k+1][1],b[k+1][2]],paint[k],[0,0,1]);
      }
    }
    const x=side*.423;
    m.beam([x,.14,.071],[x,.451,.071],.089,.05,metal,12);
    pillow(m,.446,.445,x,.463,.073,0);
    pillow(m,.444,.426,x,.676,.304,-1.42);
    const a=[0,.722,-1.11],b=[side*.851,.703,-.89],c=[side*.781,1.052,-.556],d=[0,1.112,-.829],e=[side*.924,.667,-.057];
    glass.quad(a,b,c,d,[.079,.32,.43]);
    glass.tri(b,c,e,[.079,.32,.43]);
    for(const [u,v] of [[a,b],[b,c],[c,d],[c,e],[a,d]]) tube(m,u,v,.017,metal);
    for(const z of [-.1,1.58]) {
      const y=z<0?.682:.58;
      m.box(.04,.05,.09,side*.888,y,z,metal);
      tube(m,[side*.888,y+.03,z-.089],[side*.888,y+.03,z+.089],.014,metal);
    }
    const f=side*.883;
    tube(m,[f,.58,1.37],[f,.71,1.37],.02,metal);
    tube(m,[f,.71,1.37],[f,.683,1.82],.02,metal);
    tube(m,[f,.683,1.82],[f,.52,1.82],.02,metal);
    for(let j=0;j<4;j++) m.box(.47,.05,.066,side*.564,.236,2.1+j*.072,teak);
    m.box(.149,.056,.024,side*.73,.408,2.077,orange);
  }
  m.box(1.64,.236,.24,0,.586,-.814,cream);
  m.box(.61,.213,.053,.397,.635,-.672,navy);
  for(const x of [.235,.394,.553]) {
    hoop(m,.061,.009,metal,x,.654,-.641);
    tube(m,[x,.65,-.638],[x+.033,.68,-.638],.004,orange);
  }
  tube(m,[.423,.567,-.72],[.423,.73,-.377],.037,metal);
  hoop(m,.166,.016,dark,.423,.73,-.377,-.49);
  for(let j=0;j<3;j++) {
    const a=j*Math.PI*2/3;
    tube(m,[.423,.73,-.377],[.423+.165*Math.sin(a),.73+.145*Math.cos(a),-.377-.078*Math.cos(a)],.011,metal);
  }
  for(let j=-8;j<=8;j++) m.box(.004,.009,2.62,j*.089,.143,.586,cream);
  m.box(1.6,.2,.59,0,.25,1.472,navy);
  pillow(m,1.446,.53,0,.395,1.395,0);
  pillow(m,1.446,.333,0,.593,1.733,-1.39);
  m.box(1.62,.08,.314,0,.523,1.903,teak);
  hoop(m,.205,.058,orange,-.443,.503,1.407,Math.PI/2);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) m.box(dx?.118:.071,.117,dz?.118:.071,-.443+dx*.205,.506,1.407+dz*.205,cream);
  tube(m,[0,.845,-2.441],[0,.94,-2.441],.028,metal);
  m.box(.083,.056,.103,0,.971,-2.441,cream);
  group.add(shell(m),new THREE.Mesh(glass.build(),new THREE.MeshStandardMaterial({
    vertexColors:true,transparent:true,opacity:.47,roughness:.18,depthWrite:false,side:THREE.DoubleSide,
  })));
  const motor=new Mesher();
  motor.box(.275,.33,.114,0,.35,0,metal);
  motor.loft([[-.45,.055,.13,.324],[-.14,.066,.224,.337],[.232,.136,.286,.32],
    [.315,.21,.365,.31],[.46,.222,.392,.31],[.77,.21,.359,.3],[.834,.171,.304,.273],
    [.86,.133,.245,.252]],18,dark);
  motor.loft([[.472,.225,.395,.31],[.517,.225,.395,.31]],18,metal);
  motor.loft([[.524,.224,.394,.31],[.557,.224,.394,.31]],18,orange);
  for(let j=0;j<4;j++) motor.box(.211,.018,.058,0,.603+j*.039,.67-j*.005,navy);
  const outboard=shell(motor);
  outboard.position.z=2.046;
  group.add(outboard);
  outboard.castShadow=group.children[0].castShadow=true;
  return {group,outboard};
}

// Sample actual stern tracks. One dynamic strip draws two expanding bow waves
// and prop wash, fading with age. Tight turns bend the previous wake in place.
function foamTexture() {
  const n=128,bytes=new Uint8Array(n*n*4),rand=seededRng(10265);
  // Periodic cellular turbulence breaks the foam edge into small bubbles.
  const g=Array.from({length:16*16},()=>rand());
  const at=(x,y)=>g[(x%16)+16*(y%16)];
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const x=i>>3,y=j>>3,s=i%8/8,t=j%8/8;
    const v=(1-t)*((1-s)*at(x,y)+s*at(x+1,y))+t*((1-s)*at(x,y+1)+s*at(x+1,y+1));
    const opacity=Math.min(1,.16+v*v*1.41+rand()*.35);
    bytes.set([255,255,255,opacity*255],(i+n*j)*4);
  }
  const map=new THREE.DataTexture(bytes,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

export function buildWake() {
  const count=48,cols=11,geo=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(new Float32Array(count*cols*3),3);
  const color=new THREE.BufferAttribute(new Float32Array(count*cols*4),4);
  const indices=[];
  for(let i=0;i<count-1;i++) for(let k=0;k<cols-1;k++) {
    const a=i*cols+k;
    indices.push(a,a+1,a+cols, a+1,a+cols+1,a+cols);
  }
  const uv=new THREE.BufferAttribute(new Float32Array(count*cols*2),2);
  geo.setAttribute('uv',uv);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',color);
  geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:foamTexture(),vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
  mesh.frustumCulled=false;
  mesh.renderOrder=4;
  const trail=[];
  return { mesh, reset(){trail.length=0;mesh.visible=false;}, update(b,t,level) {
    const c=Math.cos(b.heading),s=Math.sin(b.heading);
    const head={x:b.x-1.18*s,z:b.z+1.18*c,c,s,t,p:Math.min(1,Math.max(0,b.speed/7))};
    if(!trail.length || t-trail[0].t>.045) trail.unshift(head);
    if(trail.length>=count) trail.pop();
    let j=0;
    for(const p of [head,...trail]) {
      const age=t-p.t, jitter=.095*Math.sin(p.t*39+t*4);
      const w=.98+1.77*age+jitter,r=.245+age*.37;
      const foam=p.p*Math.max(0,1-age*.48);
      const widths=[-w-.21,-w,-w+.13,-w+.44,-r,0,r,w-.44,w-.13,w,w+.21];
      const alpha=[0,.85,.48,0,0,.96,0,0,.48,.85,0];
      for(let k=0;k<cols;k++,j++) {
        const d=widths[k];
        pos.setXYZ(j,p.x+d*p.c,level+.045+foam*.053*alpha[k],p.z+d*p.s);
        uv.setXY(j,(p.x+d*p.c)*.52+t*.11,(p.z+d*p.s)*.51+t*.16);
        color.setXYZW(j,.77,.965,1,alpha[k]*foam*(1+jitter*2));
      }
    }
    geo.setDrawRange(0,trail.length*(cols-1)*6);
    mesh.visible=true;
    pos.needsUpdate=color.needsUpdate=uv.needsUpdate=true;
  }};
}
