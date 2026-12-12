import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';
import { seededRng } from './roam-core.js';

const orange=[.98,.124,.027], linen=[.92,.842,.682], pine=[.255,.136,.056], steel=[.427,.465,.492], up=[0,1,0];
const solid=m=>new THREE.Mesh(m.build(),new THREE.MeshLambertMaterial({vertexColors:true}));

function dock() {
  const m=new Mesher();
  for(let i=0;i<64;i++) m.box(1.86,.081,.19,0,.344,26.4+i*.2,pine.map(c=>c*(1.18+.166*Math.sin(i*57))));
  for(const s of [-1,1]) {
    m.box(.12,.27,12.8,.831*s,.216,32.73,pine);
    for(let i=0;i<5;i++) {
      const x=.914*s,z=26.58+2.996*i;
      m.beam([x,-1.6,z],[x,1.02,z],.097,.095,pine,10);
      m.beam([x,1.02,z],[x,1.06,z],.104,.094,steel,10);
      for(let j=0;j<3;j++) m.beam([x,.751+.032*j,z],[x,.78+.032*j,z],.106,.106,linen,10);
      if(i===4 || (s>0 && i<2)) continue;
      const p=t=>[x,.78-.21*Math.sin(t*Math.PI),z+t*2.996];
      for(let j=0;j<8;j++) m.beam(p(j/8),p((j+1)/8),.015,.015,linen,5);
    }
  }
  m.beam([-.907,.53,35.62],[-.907,2.5,35.62],.048,.048,steel);
  m.geometry(new THREE.TorusGeometry(.315,.072,8,32),orange,M(-.864,1.264,35.56));
  for(const a of [0,1.571,3.142,4.712]) m.box(.135,.15,.146,-.864+.315*Math.sin(a),1.264+.315*Math.cos(a),35.56,linen);
  m.tri([-.907,2.5,35.62],[-.907,2.05,35.62],[.111,2.238,35.746],orange,[0,0,1]);
  const mesh=solid(m);
  mesh.position.x=828;
  return mesh;
}

// Fit the sand and stones to the surveyed sloping shore, including the waterline.
function beach(world) {
  const m=new Mesher(),rand=seededRng(6924);
  const point=(x,z)=>{
    const y=world.heightAt(x,z);
    // Feather sand over the coarser terrain triangles near the steep bank.
    const slope=Math.max(y,world.heightAt(x-1,z-1)-.37,world.heightAt(x-2,z-2)-.88);
    return [x,slope+.074,z];
  };
  for(let x=965;x<=998;x+=.5) {
    for(let z=-450;z<-407;z+=.5) {
      const y=world.heightAt(x,z)-228.938;
      if(y< -1.54 && point(x,z)[1]<228.43 || y>2.8 || ((x-981)/15)**2+((z+429+.8*(x-981)+4)/8)**2>1+rand()*.055) continue;
      const sand=[.685,.499,.274].map(c=>c*(.92+.08*rand())*(y<.4?.66:1));
      m.quad(point(x,z),point(x+.5,z),point(x+.5,z+.5),point(x,z+.5),sand,up);
      if(rand()<.052) m.geometry(new THREE.IcosahedronGeometry(.062+rand()*.15),[.342,.292,.218],M(...point(x,z),0,rand(),0,1,.48,.77));
    }
  }
  for(const [x,z] of [[972,-425],[988,-439],[993,-441]]) {
    const y=point(x,z)[1];
    m.beam([x,y-.35,z],[x,y+2.49,z],.041,.03,linen,10);
    const edge=a=>[x+1.41*Math.sin(a),y+1.86,z+1.41*Math.cos(a)];
    for(let j=0;j<14;j++) {
      const a=edge(j*Math.PI/7),b=edge((j+1)*Math.PI/7),c=j%2?linen:orange;
      m.tri([x,y+2.47,z],a,b,c,up);
      m.tri([x,y+2.46,z],a,b,c,[0,-1,0]);
      m.quad(a,b,[b[0],b[1]-.109,b[2]],[a[0],a[1]-.109,a[2]],c,[a[0]-x,0,a[2]-z]);
    }
    for(const dx of [-.85,.85]) {
      const ground=world.heightAt(x+dx,z);
      for(const s of [-1,1]) m.box(.055,.731,.059,x+dx+.24*s,ground+.174,z,pine,-.44*s);
      m.box(.596,.049,.62,x+dx,ground+.441,z,linen);
      m.box(.57,.734,.054,x+dx,ground+.761,z-.412,orange,-.3);
    }
  }
  return solid(m);
}

export function landing(world,level) {
  const group=new THREE.Group(),pier=dock();
  pier.position.y=level;
  group.add(pier,beach(world));
  group.children.forEach(mesh=>mesh.castShadow=true);
  return group;
}

export function buoys(route,level) {
  const group=new THREE.Group();
  const m=new Mesher();
  m.loft([[-.264,.374,.374],[.175,.43,.43],[.404,.286,.286],[.476,.251,.251]],14,orange);
  m.beam([0,.47,0],[0,1.17,0],.198,.146,linen,14);
  m.beam([0,.684,0],[0,1.02,0],.184,.162,orange,14);
  m.beam([0,1.17,0],[0,1.43,0],.157,.02,orange,14);
  const marker=solid(m);
  for(const [i,[x,z]] of route.gates.entries()) {
    const [px,pz]=route.gates[i-1]??route.start;
    const a=Math.atan2(x-px,pz-z);
    const pair=new THREE.Group();
    pair.position.set(x,level,z);
    pair.rotation.y=-a;
    for(const s of [-1,1]) {
      const part=marker.clone();
      part.position.x=s*7.9;
      pair.add(part);
    }
    group.add(pair);
  }
  const ring=new THREE.Mesh(new THREE.RingGeometry(6.88,7.04,72),new THREE.MeshBasicMaterial({color:0xffce57,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  const beacon=new THREE.Mesh(new THREE.OctahedronGeometry(.86),new THREE.MeshBasicMaterial({color:0xffbe42}));
  const target=new THREE.Group();
  target.add(ring,beacon);
  group.add(target);
  return {group,update(next,t) {
    target.visible=next<route.gates.length;
    if(target.visible) {
      const [x,z]=route.gates[next];
      target.position.set(x,level+.078,z);
      beacon.position.y=3.72+.24*Math.sin(t*2);
      beacon.rotation.y=t;
    }
    for(let j=0;j<route.gates.length;j++) group.children[j].position.y=level+.046*Math.sin(t*2+j);
  }};
}
