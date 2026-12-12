// Anchored rowing skiffs. The placement checks the wet cells at the bow, stern,
// gunwales and keel so the model stays clear of the bank and off dry maps.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';

export const MOORINGS = [
  { x:-180, z:561, yaw:.57, paint:[.037,.186,.235] },
  { x:371, z:10, yaw:-.48, paint:[.443,.074,.036] },
  { x:295, z:-1617, yaw:2.06, paint:[.049,.172,.109] },
];

function rowboat(paint) {
  const m = new Mesher();
  const rows = [[-2.12,.048,.47],[-1.72,.387,.398],[-1.17,.619,.36],[-.58,.719,.338],
    [.15,.763,.33],[.817,.728,.332],[1.326,.64,.353],[1.83,.516,.363]];
  const trim = [.759,.719,.589], oak = [.45,.224,.083], inside = [.329,.363,.285];
  for (const side of [-1,1]) {
    const keel = ([z,w]) => [side*w*.49,-.124,z];
    const rim = ([z,w,h]) => [side*w,h,z];
    const sole = ([z,w]) => [side*w*.71,.105,z];
    for (let i=1;i<rows.length;i++) {
      const a=rows[i-1],b=rows[i];
      m.quad(keel(a),keel(b),rim(b),rim(a),paint,[side,0,0]);
      m.quad(sole(a),sole(b),rim(b),rim(a),inside,[-side,0,0]);
      m.quad([0,.105,a[0]],sole(a),sole(b),[0,.105,b[0]],oak,[0,1,0]);
      m.beam(rim(a),rim(b),.028,.028,trim,5);
    }
    m.beam([side*.44,.405,-1.21],[side*.537,.431,1.37],.02,.02,oak,6);
    m.box(.115,.048,.493,side*.537,.431,1.334,oak);
    m.box(.044,.166,.066,side*.703,.373,-.345,trim);
  }
  for (const [z,w,h] of [rows[0],rows.at(-1)]) m.box(w*1.91,h+.083,.047,0,(h-.083)/2,z,paint);
  for (const [z,w] of [[-1.1,1.175],[-.057,1.417],[.974,1.319]]) {
    m.box(w,.057,.289,0,.296,z,oak);
    m.box(w*.85,.125,.155,0,.22,z,inside);
  }
  return m.build();
}

export function buildLakeBoats(world) {
  const group = new THREE.Group();
  group.name = 'Anchored skiffs';
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  for (const mooring of MOORINGS) {
    const { x,z,yaw,paint } = mooring;
    const wet = [[0,0],[-2,0],[2,0],[0,-2],[0,2]].map(([dx,dz])=>world.waterAt(x+dx,z+dz));
    if (!wet.every(w => w?.kind==='lake' && w.depth>.2 && w.level===wet[0].level)) continue;
    const boat = new THREE.Mesh(rowboat(paint),material);
    boat.position.set(x,wet[0].level,z);
    boat.rotation.y=yaw;
    boat.userData.mooring = {yaw,level:wet[0].level};
    group.add(boat);
  }
  return {
    group,
    update(time) {
      for (const boat of group.children) {
        const { yaw,level } = boat.userData.mooring;
        const t = time*1.35+yaw*3;
        boat.position.y=level+.026*Math.sin(t);
        boat.rotation.set(.018*Math.sin(t*.86),yaw+.04*Math.sin(t*.27),.034*Math.cos(t*1.11),'YXZ');
      }
    },
    dispose() { material.dispose(); },
  };
}
