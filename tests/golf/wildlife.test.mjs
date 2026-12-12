import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWildlife, STATIONS } from '../../public/golf/js/park-wildlife.js';

test('park wildlife stays near the field cameras and culls outside the clearing',()=>{
  const wildlife=buildWildlife({heightAt:()=>7,waterAt:()=>({level:6})});
  const [flock,buck]=wildlife.group.children;
  assert.equal(flock.children.length,2);
  const eye=new THREE.Vector3(0,0,0);
  wildlife.update(0,eye);
  assert.equal(wildlife.group.visible,false);
  const [x,z]=STATIONS[0].spot;
  eye.set(x,8,z);
  let min=0,max=-3;
  for(let t=0;t<30;t+=.3){
    wildlife.update(t,eye);
    assert.equal(wildlife.group.visible,true);
    for(const bird of flock.children){
      assert.ok(Math.abs(bird.position.y)<.02);
      assert.ok(bird.position.length()<.82);
    }
    assert.ok(flock.children[0].position.distanceTo(flock.children[1].position)>1.2);
    const pitch=buck.children[0].rotation.x;
    min=Math.min(min,pitch);
    max=Math.max(max,pitch);
  }
  assert.ok(min<-1.9 && max>0);
  wildlife.group.traverse(node=>{
    if(!node.geometry) return;
    assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
    node.geometry.dispose();
  });
  wildlife.dispose();
});
