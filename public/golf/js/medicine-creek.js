import * as THREE from 'three';
import { seededRng } from './roam-core.js';
import { Mesher, M } from './vehicles-view.js';
import { buildTrees } from './scenery.js';
import { People } from './people.js';
import { creekWorld, section } from './lake-route.js';

function ripples() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d'),rand=seededRng(165);
  ctx.fillStyle='#728782';
  ctx.fillRect(0,0,256,256);
  for(let j=0;j<4800;j++) {
    const x=rand()*256,y=rand()*256;
    ctx.fillStyle=rand()>.53?'#bad0d338':'#0d35282d';
    ctx.beginPath();
    ctx.ellipse(x,y,2+rand()*8,.18+rand()*.67,rand()*.24-.12,0,Math.PI*2);
    ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(6,180);
  const geo=new THREE.PlaneGeometry(60,1086,1,543).rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) {
    const z=9409+p.getZ(i);
    p.setXYZ(i,p.getX(i)+section(z)[0],0,z);
  }
  const material=new THREE.MeshPhongMaterial({color:0x8aa3a1,map:texture,bumpMap:texture,bumpScale:.37,specular:0x5b6a6d,shininess:22});
  return {mesh:new THREE.Mesh(geo,material),texture};
}

// Self-contained excursion beyond city tiles. Reuses the city's wind-animated
// timber, the player's selected appearance and the same launch / return controls.
export function medicineCreek(quality) {
  const scene=new THREE.Scene(),world=creekWorld(),rand=seededRng(3712);
  scene.background=new THREE.Color(0xbadcf4);
  scene.fog=new THREE.FogExp2(0xc5e0ee,.0041);
  const skyGeo=new THREE.SphereGeometry(620,36,32);
  const skyPos=skyGeo.attributes.position,skyRGB=[];
  for(let i=0;i<skyPos.count;i++) {
    const factor=Math.min(1,Math.max(0,skyPos.getY(i)/328));
    const tint=scene.fog.color.clone().lerp(new THREE.Color(0x5c93e4),factor**.7);
    skyRGB.push(tint.r,tint.g,tint.b);
  }
  skyGeo.setAttribute('color',new THREE.Float32BufferAttribute(skyRGB,3));
  const sky=new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false}));
  scene.add(sky);
  const sun=new THREE.DirectionalLight(0xffebc9,2.25);
  sun.position.set(-.9,1,.6);
  scene.add(sun,new THREE.HemisphereLight(0xe6f3ff,0x9e866a,1.63));
  const m=new Mesher(),records=[];
  const rock=new THREE.IcosahedronGeometry(1);
  for(const side of [-1,1]) {
    let prev;
    for(let z=8866;z<=9952;z+=2) {
      const [x,w]=section(z);
      const edge=x+side*w;
      const bank=1.22+Math.cos(z*.127)*.51;
      const row=[[-1,-.71],[.2,.11],[2,bank*.49],[5,bank],[12,bank+1],[38,4],[92,12]].map(([dx,y])=>[edge+side*dx,y,z]);
      if(prev) for(let j=0;j<row.length-1;j++) {
        const c=j<2?[.31,.238,.136]:j===2?[.206,.222,.061]:[.084,.132,.034];
        m.quad(prev[j],row[j],row[j+1],prev[j+1],c.map(k=>k*(.91+rand()*.12)),[0,1,0]);
      }
      prev=row;
      if(rand()<.65) m.geometry(rock,[.224,.203,.162],M(edge,.054,z,rand(),rand(),0,.16+rand()*.55,.27,.45));
      if(rand()<.57) for(let k=0;k<8;k++) {
        const u=edge+side*(rand()*2),v=z+rand()*2;
        m.tri([u,0,v],[u+.134,0,v],[u-.26*side,.42+rand()*.95,v+.24],[.172,.248,.051],[0,1,0]);
      }
      if(rand()>.29) {
        const h=7+rand()*13;
        records.push(edge+side*(4+rand()*11),z,h,h*(.22+rand()*.19),0);
      }
      if(rand()>.69) records.push(edge+side*(16+rand()*17),z,11+rand()*11,5+rand()*4,0);
    }
  }
  rock.dispose();
  const wood=buildTrees({trees:new Float32Array(records),bounds:{minX:11800,minZ:8800},course:{},heightAt:()=>1},quality);
  wood.material.uniforms.uFogDensity.value=scene.fog.density;
  wood.material.uniforms.uFogColor.value.copy(scene.fog.color);
  const people=new People(1),river=ripples();
  scene.add(wood.group,people.group,river.mesh,new THREE.Mesh(m.build(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  return {world,scene,people,update(camera,time) {
    sky.position.copy(camera.position);
    wood.update(camera,time);
    river.texture.offset.set(-time*.039,time*.104);
  }};
}
