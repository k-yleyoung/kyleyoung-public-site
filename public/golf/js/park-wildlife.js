// The two field stations are in the same clearing. The camera and the animal
// simulation share these coordinates so a marked walk and a visit agree.
import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

export const STATIONS = [
  { id:'deer', name:'White-tailed deer', at:[-172,535], spot:[-162,536], height:.92, fov:15 },
  { id:'mallards', name:'Mallard pair', at:[-184,554], spot:[-185,546], height:.13, fov:10 },
];

const cream = [.82,.74,.58], dark = [.016,.012,.009];
function oval(m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
  m.geometry(new THREE.SphereGeometry(1,12,8),c,M(x,y,z,rx,ry,rz,w,h,d));
}

function buck(material) {
  const coat=[.36,.148,.054], back=[.237,.093,.034], buff=[.467,.25,.113];
  const torso = new Mesher(), head = new Mesher(), throat = new Mesher();
  oval(torso,coat,0,.835,0,.207,.247,.626);
  oval(torso,cream,0,.693,.05,.152,.127,.457);
  oval(torso,back,0,.995,.01,.151,.096,.495);
  oval(torso,cream,0,.907,.557,.117,.148,.084);
  oval(torso,back,0,.928,.61,.056,.149,.058,-.46);
  for (const side of [-1,1]) {
    const x=side*.121, step=.056*side;
    // Forward-staggered forelegs, angled hocks and dark tapered hooves.
    oval(torso,coat,x,.815,-.366,.102,.222,.141,-.27);
    oval(torso,coat,x,.814,.352,.118,.259,.192,.19);
    for (const rear of [false,true]) {
      const top=[x,.701,rear?.343:-.392], knee=[x,.356,rear?.493+step:-.393+step];
      const ankle=[x,.08,rear?.444+step:-.403+step];
      torso.beam(top,knee,rear?.102:.068,.035,buff,9);
      torso.beam(knee,ankle,.037,.025,back,9);
      oval(torso,dark,x,.042,ankle[2]-.015,.034,.045,.061,-.29);
    }
    oval(head,coat,side*.096,.567,-.283,.043,.118,.054,.43,0,-.91*side);
    oval(head,buff,side*.102,.57,-.309,.031,.087,.036,.43,0,-.91*side);
    oval(head,cream,side*.079,.454,-.416,.019,.031,.039);
    oval(head,dark,side*.089,.456,-.419,.016,.022,.027);
    oval(head,cream,side*.103,.465,-.426,.005,.005,.005);
    const a=[side*.049,.557,-.362], b=[side*.139,.712,-.254], c=[side*.245,.766,-.346];
    head.beam(a,b,.021,.016,back);
    head.beam(b,c,.016,.012,buff);
    head.beam(c,[side*.227,.857,-.543],.013,.003,buff);
    head.beam(b,[side*.162,.864,-.25],.012,.002,buff);
    head.beam(c,[side*.267,.923,-.349],.011,.002,buff);
  }
  throat.beam([0,0,0],[0,.435,-.299],.187,.096,coat,12);
  oval(throat,cream,0,.265,-.273,.08,.193,.063,-.58);
  oval(head,coat,0,.456,-.367,.109,.136,.139,.11);
  oval(head,cream,0,.358,-.499,.071,.055,.136,-.39);
  oval(head,back,0,.411,-.508,.077,.072,.13,-.45);
  oval(head,dark,0,.36,-.625,.059,.046,.04);
  const body=new THREE.Mesh(torso.build(),material), neck=new THREE.Mesh(throat.build(),material);
  const face=new THREE.Mesh(head.build().translate(0,-.456,.367),material);
  face.position.set(0,.456,-.367);
  neck.add(face);
  neck.position.set(0,.878,-.362);
  body.add(neck);
  return {body,neck,face};
}

function mallard(drake,material) {
  const m=new Mesher();
  const coat=drake?[.32,.31,.283]:[.328,.145,.052], crown=drake?[.011,.128,.089]:[.384,.221,.088];
  oval(m,coat,0,.042,.024,.115,.103,.291);
  oval(m,dark,0,.087,.25,.086,.038,.134,-.24);
  oval(m,drake?[.178,.047,.024]:coat,0,.10,-.127,.108,.112,.114);
  m.beam([0,.131,-.138],[0,.216,-.179],.069,.052,crown,10);
  if(drake) m.beam([0,.172,-.158],[0,.185,-.165],.066,.061,cream,10);
  oval(m,crown,0,.238,-.184,.071,.071,.084);
  oval(m,drake?[.892,.51,.036]:[.638,.214,.031],0,.218,-.299,.043,.016,.074,-.15);
  for(const side of [-1,1]) {
    if(!drake) oval(m,cream,.064*side,.232,-.17,.008,.011,.05);
    oval(m,dark,.066*side,.25,-.207,.009,.01,.011);
    oval(m,drake?[.147,.134,.119]:[.139,.064,.022],side*.072,.089,.072,.045,.054,.2,-.135);
    oval(m,cream,side*.108,.081,.118,.009,.019,.077,-.187);
    oval(m,[.025,.051,.215],side*.113,.081,.118,.008,.014,.062,-.187);
  }
  return new THREE.Mesh(m.build(),material);
}

export function buildWildlife(world) {
  const group=new THREE.Group();
  group.name='Simpson Park wildlife';
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  const {body,neck,face}=buck(material);
  const [x,z]=STATIONS[0].at,[u,v]=STATIONS[1].at;
  body.position.set(x,world.heightAt(x,z),z);
  const shade=new THREE.MeshBasicMaterial({color:0x181109,transparent:true,opacity:.34,depthWrite:false});
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,20),shade);
  shadow.rotation.x=-Math.PI/2;
  shadow.scale.set(.28,.657,1);
  shadow.position.y=.022;
  body.add(shadow);
  const flock=new THREE.Group();
  const glint=new THREE.MeshBasicMaterial({color:0xe0f1ff,transparent:true,opacity:.39,depthWrite:false});
  const level=world.waterAt(u,v)?.level;
  if(Number.isFinite(level)) {
    flock.position.set(u,level,v);
    flock.add(mallard(true,material),mallard(false,material));
    for (const bird of flock.children) {
      const wake=new THREE.Mesh(new THREE.RingGeometry(.946,1,36).rotateX(-Math.PI/2),glint);
      wake.renderOrder=2;
      bird.add(wake);
    }
    group.add(flock);
  }
  group.add(body);
  group.visible=false;
  return {
    group,
    update(t,eye) {
      group.visible=Math.hypot(x-eye.x,z-eye.z)<120;
      if(!group.visible) return;
      const graze=THREE.MathUtils.smoothstep(Math.sin(t*.39),-.56,.48);
      face.rotation.x=1.16*graze;
      neck.rotation.set(-2.1*graze+.048*Math.sin(4*t),-.37*Math.sin(.84*t),.035*Math.cos(t),'YXZ');
      flock.children.forEach((bird,i)=>{
        const a=t*.355+i*Math.PI;
        bird.position.set(.81*Math.cos(a),.011*Math.sin(2.9*t+i),.62*Math.sin(a));
        const wake=bird.children[0];
        wake.position.set(0,.01-bird.position.y,.111);
        wake.scale.set(.213+.019*Math.sin(3*t+i),1,.421+.021*Math.sin(3*t+i));
        bird.rotation.set(.035*Math.cos(t*2+i),Math.atan2(.81*Math.sin(a),-.62*Math.cos(a)),.031*Math.sin(t*3+i),'YXZ');
      });
    },
    dispose() { material.dispose(); shade.dispose(); glint.dispose(); },
  };
}
