import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { interiorEnv, INTERIOR, layoutFor } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { Supercenter } from '../../public/golf/js/supercenter-interior.js';
import { isSupercenter } from '../../public/golf/js/retail-frontage.js';
import { townStations } from '../../public/golf/js/town-stations.js';

const root = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld(root.href,null,async url=>new Response(await readFile(new URL(url))));
const store = world.course.buildings.find(isSupercenter);
const layout = layoutFor(store,store.id);

test('Graves Street reuses existing fixture footprints and keeps the roof in the overhead cutaway',()=>{
  const market = new Supercenter(layout);
  assert.equal(market.pharmacy.length,2);
  assert.ok(market.pharmacy.every(p=>p.kind==='rack' && !p.aisle));
  assert.equal(market.photo.kind,'counter');
  assert.ok(!market.photo.checkout);
  const snapshot = JSON.stringify(layout);
  const group = buildInterior(layout);
  try {
    assert.equal(JSON.stringify(layout),snapshot);
    assert.ok(group.children.length<=4);
    let triangles=0;
    for(const mesh of group.children){
      const a=mesh.geometry.attributes;
      assert.ok(a.position.array.every(Number.isFinite));
      assert.ok(a.normal.array.every(Number.isFinite));
      triangles+=a.position.count/3;
    }
    const roof = group.getObjectByName('Public room ceilings and lights');
    assert.ok(roof.geometry.boundingBox.max.y>5);
    assert.ok(triangles < 93000);
  } finally {disposeInterior(group);}
});

test('all merchandise aisles, both service desks and all pickup stations are reachable',()=>{
  const env=interiorEnv(layout), market=new Supercenter(layout);
  const goals=townStations(store,layout,env).map(s=>[s.x,s.z]);
  for (const p of [...market.pharmacy,market.photo]) goals.push([p.x,p.z-.82]);
  for (const p of layout.props.filter(p=>p.aisle)) {
    for (const side of [-1,1]) goals.push([p.x+side*1.16,p.z]);
  }
  assert.equal(goals.length,23);
  const queue=[[0,0]],seen=new Set(['0,0']),pending=new Set(goals);
  for (let i=0;i<queue.length && pending.size;i++) {
    const [a,b]=queue[i], x=layout.entry[0]+a*.25, z=layout.entry[1]+b*.25;
    for (const goal of pending) if(Math.hypot(x-goal[0],z-goal[1])<.28) pending.delete(goal);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next=[a+dx,b+dz], key=next.join();
      if(seen.has(key) || Math.abs(x)>16 || Math.abs(z)>11) continue;
      seen.add(key);
      if(!env.blocked(x+dx*.25,z+dz*.25,INTERIOR.avatarRadius)) queue.push(next);
    }
  }
  assert.deepEqual([...pending],[]);
});
