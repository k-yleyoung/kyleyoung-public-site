// A fictional visiting widebody. The airfield itself is east of the playable
// atlas. The ramp is an isolated exhibit, with the same jet overhead in town.
import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';
import { renderModel } from './garage-renderer.js';

const pearl = [.83,.856,.878], navy = [.016,.055,.117], teal = [.028,.392,.454];
const metal = [.398,.453,.49], rubber = [.018,.023,.027], glass = [.022,.066,.092];
const up = [0,1,0], front = [0,0,-1];
const turn = Math.PI * 2;

function turbofan(m, x, z, detail) {
  const y = 3.28 + (Math.abs(x) > 16 ? .76 : 0);
  const rings = detail ? 24 : 12;
  const mount = M(x,y,z,Math.PI/2);
  m.loft([[0,1.41,1.41],[.48,1.59,1.59],[2.4,1.5,1.5],[3.97,1.23,1.23]], rings, navy, mount);
  m.loft([[3.95,1.23,1.23],[4.47,1.08,1.08],[5.12,.81,.81]],rings,metal,mount);
  m.beam([x,y,z+5.12],[x,y,z+5.86],.73,.12,rubber,rings);
  m.geometry(new THREE.TorusGeometry(1.35,.123,6,rings),metal,M(x,y,z));
  m.geometry(new THREE.CircleGeometry(1.32,rings),rubber,M(x,y,z-.013,0,Math.PI));
  if (detail) {
    const pt = (a,r) => [x+r*Math.cos(a),y+r*Math.sin(a),z-.042];
    for (let i=0;i<19;i++) {
      const a=i*turn/19;
      m.quad(pt(a,.26),pt(a+.28,1.24),pt(a+.46,1.24),pt(a+.22,.26),[.116,.143,.151],front);
    }
    m.beam([x,y,z-.03],[x,y,z-.371],.354,.135,metal,16);
  }
  m.extrude([[z+1,y+1.21],[z+4.46,y+3.39],[z+7.27,y+2.87],[z+4.22,y+.6]],x-.24,x+.24,pearl);
}

function gear(m, x, z, top, nose = false) {
  const r = nose ? .51 : .655;
  m.beam([x,r,z],[x,top,z],.13,.181,metal,10);
  m.beam([x,r+.36,z],[x,top,z+1.57],.08,.11,metal);
  for (const station of nose ? [z] : [z-.754,z+.754]) {
    m.beam([x-.8,r,station],[x+.8,r,station],.197,.197,metal);
    for (const side of [-1,1]) {
      const offset = side*(nose ? .264 : .549);
      m.beam([x+offset-.2,r,station],[x+offset+.2,r,station],r,r,rubber,14);
      m.beam([x+offset-.208,r,station],[x+offset+.208,r,station],r*.459,r*.459,metal,10);
    }
  }
}

export function airlinerGeometry(parked = false, detailed = parked) {
  const m = new Mesher();
  // z, half breadth, belly and crown. The upper cabin steps back into
  // the main roof well ahead of the wing root.
  const sections = [
    [-35.7,.04,5.53,5.65],[-35.23,1.123,4.688,6.36],[-34.1,2.05,4.02,7.22],
    [-32.22,2.75,3.28,8.28],[-30.24,3.091,2.92,10.35],[-28.17,3.25,2.87,11.07],
    [-25.74,3.25,2.87,11.393],[-13.07,3.25,2.87,11.393],[-9.6,3.25,2.87,10.89],
    [-6.64,3.25,2.87,9.75],[-3.78,3.25,2.87,9.37],[16.2,3.25,2.87,9.37],
    [20.6,3.185,3.47,9.37],[25.86,2.7,4.82,9.32],[31.87,1.493,6.79,9.24],
    [35.245,.312,8.265,8.94],[35.6,.04,8.485,8.56],
  ];
  const steps = detailed ? 32 : 16;
  function point([z,w,lo,hi],j) {
    const a = j*turn/steps;
    return [w*Math.sin(a), (hi+lo)/2+(hi-lo)/2*Math.cos(a), z];
  }
  for (let i=1;i<sections.length;i++) {
    const a=sections[i-1], b=sections[i];
    for (let j=0;j<steps;j++) {
      const n=turn*(j+.5)/steps;
      const shade = Math.cos(n)<-.54 ? navy : Math.cos(n)<-.36 ? teal : pearl;
      m.quad(point(a,j),point(b,j),point(b,j+1),point(a,j+1),shade,[Math.sin(n),Math.cos(n),0]);
    }
  }
  // Lay windows and recessed doors directly onto the faceted fuselage.
  const hull = (s,y,z) => {
    const i = sections.findIndex(row => row[0]>=z), a=sections[i-1], b=sections[i];
    const t=(z-a[0])/(b[0]-a[0]);
    const row = a.map((v,j) => v+(b[j]-v)*t);
    let j=1;
    while (j<steps/2 && point(row,j)[1]>y) j++;
    const p=point(row,j-1), q=point(row,j);
    return [s*(p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+.045),y,z];
  };
  for (const s of [-1,1]) {
    const out = [s,0,0];
    const pane = (z,w,y,h,c) => m.quad(hull(s,y,z),hull(s,y,z+w),hull(s,y+h,z+w),hull(s,y+h,z),c,out);
    for (let j=0;j<4;j++) pane(-30.78+j*.743,.693,8.866,.653,glass);
    if (detailed) {
      const doors = [-26.5,-16.1,-4.6,9.5,19.7];
      for (let z=-27.76;z<21;z+=.83) {
        if (!doors.some(d=>Math.abs(z-d)<.94)) pane(z,.398,6.57,.51,glass);
      }
      for (let z=-25.8;z< -11;z+=.875) pane(z,.406,9.29,.474,glass);
      for (const z of doors) {
        for (let row=0;row<7;row++) pane(z-.46,.92,5.486+row*.28,.28,row===5 ? glass : metal);
      }
    }
    // Swept wings with dihedral, a leading-edge cap and flap seams.
    const wing = (x,y,z,chord,rise) => [
      [s*x,y,z],[s*x,y+rise,z+chord*.14],[s*x,y+.052,z+chord],
      [s*x,y-rise*.54,z+chord*.27],
    ];
    const panels = [wing(2,4.8,-10.27,17.31,1.31),wing(11,5.62,-3.92,11.78,.85),
      wing(24,6.89,5.68,5.7,.55),wing(32.36,8.35,11.88,2.34,.187),
      wing(32.934,10.71,13.02,1.21,.064)];
    for (let i=1;i<panels.length;i++) {
      const a=panels[i-1], b=panels[i];
      for (let j=0;j<4;j++) {
        const k=(j+1)%4;
        m.quad(a[j],b[j],b[k],a[k],i===4 ? teal : j===0 ? metal : pearl,
          i===4 ? [j<2?-s:s,0,0] : [0,j<2?1:-1,0]);
      }
      if (detailed && i<4) m.beam(a[2],b[2],.054,.04,metal,5);
    }
    turbofan(m,10.9*s,-7.49,detailed);
    turbofan(m,20.79*s,-.32,detailed);
    const tail = [[s*.6,8.6,20.49],[s*11,10.57,29.81],[s*11,10.61,32.52],[s*.62,8.62,30.1]];
    m.quad(...tail,pearl,up);
    m.quad(...tail,metal,[0,-1,0]);
    if (parked) {
      gear(m,s*2.06,6.92,4.84);
      gear(m,s*5.71,3.65,5.36);
    }
  }
  m.extrude([[16.258,8.634],[21.542,10.25],[28.91,19.87],[33.749,19.87],[32.708,8.193]],-.368,.368,navy);
  for (const s of [-1,1]) {
    const x=s*.401;
    m.quad([x,12.47,23.43],[x,14.43,24.96],[x,18.31,33.53],[x,16.283,33.32],teal,[s,0,0]);
    m.tri([x,13.592,27.16],[x,15.919,33.19],[x,14.72,33.093],pearl,[s,0,0]);
  }
  if (parked) gear(m,0,-24.5,4.21,true);
  return m.build();
}

export const FLIGHT_SECONDS = 193;
export function flyoverPose(mesh, seconds) {
  // Circle through the clubhouse and KCHT, centred on their midpoint in the
  // local UTM frame. Follow its tangent and bank for the turn at constant speed.
  const dx=2449, dz=1422, rate=turn/FLIGHT_SECONDS;
  const a=rate*(seconds-10), c=Math.cos(a), s=Math.sin(a);
  const x=-dx*c+dz*s, z=-dx*s-dz*c;
  mesh.position.set(2608+x,589,1612+z);
  mesh.rotation.set(.025, Math.atan2(z,-x), -Math.atan(rate*rate*Math.hypot(dx,dz)/9.81),'YXZ');
}

export function buildFlyover(detailed = false) {
  const mesh = new THREE.Mesh(airlinerGeometry(false, detailed),new THREE.MeshPhongMaterial({vertexColors:true,shininess:18}));
  mesh.name = 'Grand River Air · municipal flyover';
  flyoverPose(mesh,0);
  return mesh;
}

// A portable passenger stair, service tractor and a short baggage train.
function rampService(m) {
  const safety = [.945,.408,.043], wood = [.384,.162,.067];
  const wheel = (x,z) => {
    m.beam([x-.12,.34,z],[x+.12,.34,z],.34,.34,rubber,12);
    m.beam([x-.128,.34,z],[x+.128,.34,z],.189,.189,metal,10);
  };
  m.box(2.17,.216,1.36,-4.25,5.361,-26.04,pearl);
  for (let n=0;n<26;n++) m.box(.35,.215,1.36,-5.481-.335*n,5.283-.201*n,-26.04,metal);
  for (const s of [-1,1]) {
    const z = -26.04+s*.69;
    m.beam([-5.29,6.52,z],[-14.05,1.276,z],.054,.054,safety);
    m.beam([-5.29,6.52,z],[-3.2,6.52,z],.054,.054,safety);
    m.beam([-5.29,5.26,z],[-14.05,.082,z],.097,.097,pearl);
    m.beam([-5.21,5.31,z],[-6.03,.521,z],.135,.135,metal);
    m.beam([-5.21,5.31,z],[-10.35,.534,z],.091,.091,metal);
    for (let i=0;i<=25;i+=5) {
      const x = -5.34-.341*i, y = 5.195-.201*i;
      m.beam([x,y,z],[x,y+1.316,z],.051,.051,navy);
    }
    m.box(6.29,.246,.154,-8.66,.534,z,navy);
    for (const station of [-14.62,-12.67,-10.51,-8.91,-6.64,-5.03,-2.79,-1.17]) {
      wheel(-16.48+.838*s,station);
    }
  }
  m.box(1.78,.845,3.09,-16.48,.812,-13.69,pearl);
  m.box(1.684,.842,1.47,-16.48,1.627,-13.65,glass);
  m.box(1.783,.114,1.56,-16.48,2.098,-13.65,pearl);
  m.box(.283,.174,.222,-16.48,2.242,-13.65,safety);
  for (let i=0;i<3;i++) {
    const z=-9.705+i*3.87;
    m.box(1.656,.177,2.814,-16.48,.71,z,metal);
    m.box(.127,.113,1.194,-16.48,.595,z-1.902,metal);
    for (const s of [-1,1]) {
      m.box(1.647,.823,.11,-16.48,1.213,z+1.31*s,navy);
      m.box(.113,.314,2.743,-16.48+.779*s,.922,z,safety);
      m.box(1.227,.612,.907,-16.48,1.152,z+.552*s,(i+s)%2 ? teal : wood);
    }
  }
  for (let i=0;i<6;i++) {
    const x=-19+i*7.35;
    m.box(.648,.117,.648,x,.07,-32.8,rubber);
    m.beam([x,.092,-32.8],[x,.96,-32.8],.28,.046,safety,9);
    m.beam([x,.494,-32.8],[x,.682,-32.8],.177,.125,pearl,9);
  }
}

export function airportPreview(canvas, index) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb1d3e3);
  scene.fog = new THREE.FogExp2(0xc7dae0,.0026);
  const pad = new Mesher();
  pad.box(1800,.4,1800,0,-.3,0,[.153,.264,.122]);
  pad.box(181,.077,240,0,-.04,0,[.366,.377,.375]);
  for (let i=-9;i<=9;i++) {
    pad.box(.037,.012,240,i*9,.001,0,[.171,.189,.203]);
    pad.box(180,.012,.037,0,.001,i*9,[.171,.189,.203]);
  }
  pad.box(.33,.01,86,0,.01,-25,[.87,.51,.027]);
  for (const side of [-1,1]) {
    pad.box(.298,.01,183,side*37,.01,0,pearl);
    for (let i=-5;i<=5;i++) {
      pad.box(11,.012,.26,side*6,.01,i*12,[.863,.569,.093]);
    }
  }
  for (const z of [-81,-32,17,66]) {
    pad.box(24,11,44,78,5.5,z,[.444,.529,.564]);
    pad.box(25,.7,45,78,11,z,metal);
    pad.box(.275,8.8,39,65.941,4.4,z,pearl);
    for (let i=-8;i<=8;i++) pad.box(.081,8.8,.117,65.769,4.4,z+i*2.19,metal);
    pad.box(.074,1.1,39,65.707,6,z,navy);
  }
  const model = new Mesher();
  rampService(model);
  model.geometry(airlinerGeometry(true),null);
  const jet = new THREE.Mesh(model.build(),new THREE.MeshPhongMaterial({ vertexColors:true, shininess:30 }));
  // Project the batched jet and ground crew onto the level apron along the light ray.
  const shadow = new THREE.Mesh(jet.geometry,new THREE.MeshBasicMaterial({color:0x666e73,side:THREE.DoubleSide}));
  shadow.matrixAutoUpdate = false;
  shadow.matrix.set(1,.6,0,0, 0,0,0,.023, 0,.8,1,0, 0,0,0,1);
  scene.add(jet,shadow,new THREE.Mesh(pad.build(),new THREE.MeshLambertMaterial({ vertexColors:true })),
    new THREE.HemisphereLight(0xdfeffc,0xdcc7ab,1.8));
  const sun = new THREE.DirectionalLight(0xfff3de,2.43);
  sun.position.set(-3,5,-4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(21,canvas.width/canvas.height,2,1400);
  camera.position.set(...[[-57,15,-82],[-102,18,0],[-60,96,96]][index]);
  camera.lookAt(0,7,0);
  const cancel = renderModel(canvas,scene,camera);
  return () => {
    cancel();
    scene.traverse(o=>{ if (o!==shadow) o.geometry?.dispose(); o.material?.dispose(); });
  };
}
