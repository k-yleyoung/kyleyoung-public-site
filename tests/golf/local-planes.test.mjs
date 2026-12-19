import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import * as THREE from 'three';
import { Planes } from '../../public/golf/js/local-planes.js';
import { AIRPORT } from '../../public/golf/js/local-airport.js';

function fleet() {
  const camera = new THREE.PerspectiveCamera();
  const player = {x:917, y:232, z:2045, mode:'foot'};
  camera.position.copy(player);
  const scene = new THREE.Scene(), requests = [];
  const planes = Object.assign(Object.create(Planes.prototype), {
    roam: {camera,player,world:{heightAt:()=>230,airportReady:Promise.resolve()},
      input:{unlock(){}},vviews:{group:{parent:scene}}},
    loader:{load(url,complete){ requests.push({url,complete}); }},
    planes:[], keys:new Set(), hint:{style:{}}, hud:{style:{}},
  });
  return {planes,requests,scene,player,eye:camera.position};
}

test('Herriman defers the local aircraft files while retaining the scene for parachutes', async () => {
  const {planes,requests,scene,eye} = fleet();
  planes.tick();
  assert.equal(planes.scene,scene);
  assert.equal(requests.length,0);
  eye.set(AIRPORT.x,240,AIRPORT.z);
  planes.tick();
  await planes.waiting;
  planes.tick();
  assert.equal(requests.length,1);
  eye.set(917,240,2045);
  planes.tick();
  assert.equal(requests.length,1);
  // A delayed network response must never expose a distant plane for one frame.
  const model = new THREE.Mesh(new THREE.BoxGeometry(2,1,8),new THREE.MeshStandardMaterial());
  requests[0].complete({scene:model});
  const plane=planes.planes[0];
  assert.equal(plane.root.visible,false);
  assert.equal(plane.root.parent,scene);
  eye.set(AIRPORT.x,240,AIRPORT.z);
  for (let n=0;n<8;n++) planes.tick();
  assert.equal(plane.root.visible,true);
  assert.equal(new Set(requests.map(r=>r.url)).size,5);
  assert.equal(requests.length,5);
});

test('only parked aircraft are distance limited and the closest boarding prompt wins', () => {
  const {planes,eye,player} = fleet();
  planes.loaded=true;
  const makeJet = x => ({x,y:232,z:2900,spec:{length:14,name:'Test jet'},root:new THREE.Group()});
  const jet=makeJet(5150);
  planes.planes.push(makeJet(5161),jet);
  planes.tick();
  assert.equal(jet.root.visible,false);
  eye.set(jet.x,jet.y,jet.z);
  Object.assign(player,{x:jet.x,z:jet.z});
  planes.tick();
  assert.equal(planes.near,jet);
  assert.equal(jet.root.visible,true);
  eye.x+=970;
  planes.tick();
  assert.equal(jet.root.visible,true);
  eye.x+=250;
  planes.tick();
  assert.equal(jet.root.visible,false);
  planes.board(jet);
  planes.tick();
  assert.equal(planes.near,null);
  assert.equal(jet.root.visible,true);
  assert.equal(planes.planes[0].root.visible,false);
});
