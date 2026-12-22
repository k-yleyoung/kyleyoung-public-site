import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv, AVATAR } from '../../public/golf/js/avatar.js';
import { canEnter, exteriorAccess, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { townStations, venueKey } from '../../public/golf/js/town-stations.js';
import { ROOM_DOORS, SQUARE_VENUES, squareVenue } from '../../public/golf/js/square-venues.js';
import { townAction, emptyTown, VENUES } from '../../public/golf/js/town-progress.js';
import { rinkOval, lapStep } from '../../public/golf/js/rink-motion.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async url => new Response(await readFile(new URL(url))));
const outside = worldEnv(world);

// Flood from the actual spawn at body width. Testing only the destination
// misses markers behind deep counters or on the wrong side of a partition.
function checkPaths(layout,env,targets) {
  const [x0,z0] = layout.entry;
  const queue = [[0,0]], seen = new Set(['0,0']);
  const todo = new Set(targets);
  for (const [i,j] of queue) {
    const x=x0+i*.2, z=z0+j*.2;
    for (const target of todo) if (Math.hypot(x-target.x,z-target.z)<.23) todo.delete(target);
    if (!todo.size) break;
    for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]) {
      const k=a+','+b;
      if(seen.has(k)) continue;
      seen.add(k);
      const u=x0+a*.2,v=z0+b*.2;
      if(Math.abs(u)>layout.size[0]/2 || Math.abs(v)>layout.size[1]/2 || env.blocked(u,v,AVATAR.radius))continue;
      queue.push([a,b]);
    }
  }
  assert.deepEqual([...todo].map(t=>t.id),[]);
}
const expected = {boji:['service-counter','books','books','books'],kingdom:['service-counter'],roller:['skates'],seasons:['portrait'],
  courthouse:['service-counter'],friends:['service-counter'],countryCorner:['service-counter'],donutPalace:['service-counter'],
  elToro:['service-counter'],chinaGarden:['service-counter'],images:['service-counter']};
for (const [key,spec] of Object.entries(SQUARE_VENUES)) {
  test(spec.name+' has one public door, matching models and reachable activities',()=>{
    const sites=world.course.buildings.filter(b=>venueKey(b)===key);
    assert.equal(sites.length,1);
    const b=sites[0];
    assert.equal(b.id,spec.id);
    assert.equal(VENUES[key].name,b.venueName);
    assert.equal(canEnter(world,b),true);
    const [x,z]=exteriorAccess(b,outside);
    assert.ok(Math.hypot(x-spec.door[0],z-spec.door[1])<1);
    const l=layoutFor(b,b.id), env=interiorEnv(l), exit=l.doors.find(d=>d.exit);
    const [u,v]=localToWorld(l,exit.x,exit.z);
    assert.ok(Math.hypot(x-u,z-v)<1.65);
    assert.equal(l.profile,key);
    const points=townStations(b,l,env);
    assert.deepEqual(points.map(p=>p.id),expected[key]);
    if(l.rink)points.push({id:'rink floor',x:0,z:-8});
    checkPaths(l,env,points);
    for(const lod of ['far','near']){
      const mesh=new GeoBuffer(), out=buildBuilding(mesh,b,{ground:world.heightAt.bind(world),lod});
      assert.equal(out.triangles,mesh.triangles);
      assert.equal(out.bounds.length,6);
      assert.ok(out.bounds.every(Number.isFinite) && mesh.pos.every(Number.isFinite) && mesh.mat.every(Number.isFinite));
    }
    const moved={...b,door:null,roomDoor:null,venue:null,poly:b.poly.map(([x,z])=>[x+90,z+50])};
    assert.equal(squareVenue(moved),moved);
  });
}
test('row shops are entered from the street, at the door their front shows', () => {
  const byId = new Map(world.course.buildings.map((b) => [b.id, b])), spots = [];
  assert.ok(ROOM_DOORS.size >= 23);
  for (const [id, door] of ROOM_DOORS) {
    const b = byId.get(id);
    assert.deepEqual(b?.roomDoor, door, `${id} has its street door`);
    assert.equal(canEnter(world, b), true, `${id} opens`);
    const access = exteriorAccess(b, outside);
    assert.ok(access && Math.hypot(access[0] - door[0], access[1] - door[1]) < 1, `${id} can be reached at its door`);
    const layout = layoutFor(b, 1), exit = layout.doors.find((d) => d.exit);
    assert.ok(exit && layout.props.length > 8, `${id} has a furnished room`);
    spots.push([id, ...access]);
  }
  // Neighbours keep doors of their own: no two of them answer at one spot.
  for (const [i, [id, x, z]] of spots.entries()) for (const [other, u, v] of spots.slice(i + 1)) assert.ok(Math.hypot(x - u, z - v) > 1.5, `${id} and ${other}`);
});

test('orders use separate menus and never charge for an unavailable item or an insufficient balance',()=>{
  const t=emptyTown();
  for(const venue of Object.keys(SQUARE_VENUES).filter(k=>SQUARE_VENUES[k].food))for(const item of SQUARE_VENUES[venue].food){
    const buy={type:'venue-food',venue,id:item.id};
    assert.equal(townAction(t,item.price-1,buy).status,'insufficient');
    assert.equal(townAction(t,item.price,buy).delta,-item.price);
    assert.equal(townAction(t,100,{...buy,venue:venue==='boji'?'kingdom':'boji'}).status,'unavailable');
  }
  assert.equal(venueKey({venue:'coffeehouse'}),'coffee');
});
test('turning around the centre spot cannot produce a lap',()=>{
  const lap={},oval=rinkOval({x0:-6.55,x1:6.55,z0:-15.6,z1:8.9});
  for(let i=0;i<145;i++)assert.equal(lapStep(lap,oval,Math.sin(i*.08),oval.cz+Math.cos(i*.08),i/30),null);
});
