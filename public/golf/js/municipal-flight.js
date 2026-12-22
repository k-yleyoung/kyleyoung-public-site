// Grand River Air overhead: the widebody that circles between the clubhouse and KCHT, and what serves it on the ramp.
import * as THREE from 'three';
import { FLEET, adopt, aircraft, shape } from './airshow-fleet.js';
import { Mesher } from './vehicles-view.js';
import { cityNight, linkAircraftSky } from './aircraft-skin.js';

const pearl = [.83,.856,.878], navy = [.016,.055,.117], teal = [.028,.392,.454];
const metal = [.398,.453,.49], rubber = [.018,.023,.027], glass = [.022,.066,.092];
const turn = Math.PI * 2;

/** The widebody's skin (aircraft-designs.js jumbo) with its gear down, far or near. */
export const airlinerGeometry = (parked = false, detailed = parked) => shape('jumbo', detailed ? 2 : 0).body;

export const FLIGHT_SECONDS = 193;
export function flyoverPose(mesh, seconds) {
  // Circle through the clubhouse and KCHT, centred on their midpoint in the
  // local UTM frame. Follow its tangent and bank for the turn at constant speed.
  const dx=2449, dz=1422, rate=turn/FLIGHT_SECONDS;
  const a=rate*(seconds-10), c=Math.cos(a), s=Math.sin(a);
  const x=-dx*c+dz*s, z=-dx*s-dz*c;
  mesh.position.set(2608+x,589,1612+z);
  mesh.rotation.set(.025, Math.atan2(z,-x), -Math.atan(rate*rate*Math.hypot(dx,dz)/9.81),'YXZ');
  mesh.userData.plane?.update(seconds*30,.7,cityNight(),false,seconds);
}

/** The flyover, in the scene from the start. uniforms: the city's sky (weather-light.js), which every aircraft mirrors. */
export function buildFlyover(detailed = false, uniforms = null) {
  linkAircraftSky(uniforms);
  const plane = aircraft(FLEET.find((spec) => spec.id === 'jumbo')), mesh = plane.body;
  if (detailed) plane.detail(2);
  mesh.add(plane.clear);
  plane.rig.want.gear = plane.rig.gear = 0;
  plane.state.uAir.value.w = 0;
  mesh.userData.plane = plane;
  mesh.name = 'Grand River Air · municipal flyover';
  flyoverPose(mesh,0);
  return mesh;
}

// A portable passenger stair, service tractor and a short baggage train.
export function rampService(m) {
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
/** The same as a mesh in an aircraft's own skin. */
export function rampServiceMesh(plane) {
  const m = new Mesher();
  rampService(m);
  const mesh = new THREE.Mesh(adopt(m.build()), plane.body.material);
  mesh.name = 'Ramp service';
  return mesh;
}
