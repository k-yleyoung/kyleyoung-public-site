import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { planSurveyedYards } from '../../public/golf/js/dale-yard.js';
import { edgertonCornerShell, edgertonPhotoIds, fitEdgerton } from '../../public/golf/js/edgerton-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const house = id => world.course.buildings.find(b => b.id === id);
const features = (id,kind) => house(id).fit.features.filter(f => f.kind === kind);
const corner = 550319375, metal = 199723700, tee = 598415951, garage = 363593503, east = 266867984;

test('Woodward corner shell follows only its old outline and preserves existing survey work', () => {
  const old = {id:corner,kind:'house',poly:[[871.91,1994.8],[861,1995],[861,2005],[872,2005]]};
  const next = edgertonCornerShell(old);
  assert.equal(next.poly.length,8);
  assert.equal(edgertonCornerShell(next),null);
  for (const change of [{kind:'garage'},{id:1},{poly:[[700,1980]]},{venue:'market'},{fit:{}},{door:[0,0]},{style:{source:'seen'}}]) {
    const b = {...old,...change};
    assert.equal(edgertonCornerShell(b),null);
    assert.equal(fitEdgerton(b),b);
  }
  assert.equal(edgertonCornerShell({...old,alignment:'lidar'}),null);
  const grounds={exclusions:[],parked:[],lawns:[]};
  for (const id of edgertonPhotoIds) assert.equal(fitEdgerton(house(id),grounds),house(id));
  assert.deepEqual(grounds,{exclusions:[],parked:[],lawns:[]});
});

test('the porch recess, former shed and open lot match the visible ground and collision', () => {
  assert.equal(house(506885798),undefined);
  for (const [x,z] of [[864,1996],[877.5,1997.61],[893.5,1994.5],[898.5,1991.5]]) {
    assert.ok(!world.buildingAt(x,z));
    assert.equal(env.blocked(x,z,.28),false,[x,z].join());
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH,[x,z].join());
  }
  for (const [x,z,id] of [[869,2002,corner],[864,2001,corner],[900.7,1950.25,garage]]) {
    assert.equal(world.buildingAt(x,z)?.id,id);
    assert.ok(env.blocked(x,z,.28));
  }
});

test('Herriman façades keep the screens, storm door, attic vent and east porch', () => {
  assert.deepEqual(new Set(edgertonPhotoIds),new Set([corner,metal,tee,garage,east]));
  assert.equal(house(metal).style.roofMaterial,'metal');
  assert.equal(features(metal,'window').filter(f=>f.boarded).length,2);
  assert.equal(features(metal,'window').filter(f=>f.face==='front' && !f.boarded).length,4);
  assert.ok(features(tee,'door')[0].glazedPanel.scrolls);
  assert.equal(features(tee,'gable-vent')[0].u,features(tee,'window').find(f=>f.gable).u);
  assert.equal(house(garage).kind,'garage');
  assert.equal(features(east,'porch')[0].columns,4);
  assert.ok(features(corner,'porch')[0].railing);
});

function finite(mesh) {
  for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite));
  assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.mat.length));
}

test('toys, trampoline and fence have matching yard meshes and leave the front walk clear', () => {
  const items=[];
  planSurveyedYards([house(tee)],item=>items.push(item));
  const play=items.filter(i=>i.kind==='trampoline' || i.feature?.kind==='yard-playset');
  assert.equal(play.length,3);
  for (const item of play) {
    const mesh=new GeoBuffer();
    buildStreetItems(mesh,world,[item]);
    finite(mesh);
    assert.ok(mesh.idx.length > 60 && mesh.idx.length < 14000);
    assert.ok(env.blocked(item.x,item.z,.1));
  }
  assert.ok(env.blocked(916.45,1976,.15));
  for (let z=1973.55; z<1980; z+=.18) assert.equal(env.blocked(909.18,z,.42),false,String(z));
  assert.equal(env.blocked(911.83,1975.13,.38),false);
});

test('Edgerton homes and both flag porches fit near and distant geometry budgets', () => {
  const flags=[300504838,408699711];
  for (const id of [...edgertonPhotoIds,...flags]) for (const lod of ['near','far']) {
    const mesh=new GeoBuffer();
    const result=buildBuilding(mesh,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),id+' '+lod);
    finite(mesh);
    if (flags.includes(id) && lod==='near') assert.ok(mesh.mat.includes(MAT.FLAG));
  }
});

test('two Woodward entrances and the unmown corner retain separate paths and trees', () => {
  const home=house(618996035);
  assert.ok(home.fit.streetReference.views.includes(3110));
  assert.equal(features(home.id,'porch').length,2);
  assert.equal(world.treesNear(839.5,1965.5,.1).length,0);
  assert.equal(world.treesNear(840.5,1962.5,.1).length,1);
  // Views 4517 and 3110 both show concrete between the side steps and the street.
  // Grass around it must not cause the lawn pass to remove the measured path.
  assert.deepEqual(home.entryWalk?.path, [[850.08,1966.32],[845.6,1965.68],[840.17,1965.53]],
    'preserve both ends and the bend in the Woodward approach');
  assert.equal(home.entryWalk.material, 'concrete');
  assert.equal(world.streetSurfaceAt(844.6,1965.7),SURFACE.PATH);
  for (const point of home.entryWalk.path) assert.ok(!env.blocked(...point,.39));
  assert.ok(world.course.unmownYards.some(([l,n,r,s])=>l<867 && n<1977 && r>877 && s>1977 && s<1980));
});

test('Edgerton freight court retains three halls and each individual trailer at both detail levels', () => {
  const halls=[1009792456,360712132,453636932].map(house);
  const boxes=world.course.buildings.filter(b=>b.industrialSite?.district==='edgerton');
  assert.ok(halls.every(b=>b.kind==='industrial'));
  assert.equal(boxes.length,7);
  assert.equal(boxes.filter(b=>b.industrialSite.open).length,3);
  assert.equal(features(halls[0].id,'garage-door').length,6);
  for (const b of [...boxes,...halls]) for (const lod of ['near','far']) {
    const mesh=new GeoBuffer();
    const result=buildBuilding(mesh,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    finite(mesh);
    assert.deepEqual(result.warnings,[],String(b.id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1250:190));
    // Only the personnel door carries a pane, and only at street level.
    assert.equal(mesh.mat.filter(m => m===MAT.GLASS).length, halls.includes(b) && lod==='near' ? 4 : 0);
    if (boxes.includes(b)) {
      const [[l,n],,[r,s]]=b.poly;
      const x=(l+r)/2,z=(n+s)/2;
      assert.ok(env.blocked(x,z,.4));
      assert.equal(world.buildingAt(x,z)?.id,b.id);
      const [x0,,z0,x1,,z1]=result.bounds;
      assert.ok(Math.abs(l-x0)<.25 && Math.abs(r-x1)<.25 && Math.abs(n-z0)<.25 && Math.abs(s-z1)<.25);
    }
  }
});

test('docked trailers fit the recess with walkable gaps and leave room to turn on the gravel', () => {
  for (const x of [931.2,936.4,941.38]) for (let z=2021;z<=2036;z+=.4) {
    assert.ok(!env.blocked(x,z,.45),[x,z].join());
  }
  for (const point of [[938,2056],[967,2032],[1013,2019],[978,1995]]) {
    assert.equal(world.streetSurfaceAt(...point),SURFACE.PATH);
    assert.equal(env.blocked(...point,1.6),false);
  }
});

test('all four Herriman vehicles reach the street, including the turn from the Woodward drive', () => {
  for (const id of [93012,93013,93014,93015]) {
    const [,x,z,heading,kind,colour,variant] = world.course.thirdStreetParking.find(row => row[0]===id);
    const v = newVehicle(kind,[x,z],heading,{id:'park:'+id,colour,variant});
    const startHealth=v.health;
    for (let tick=0;tick<480;tick++) {
      if (world.streetSurfaceAt(v.x,v.z)===SURFACE.ROAD) break;
      assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,v.id);
      // Reverse the three north-side cars. Ease the pickup forward one
      // metre before steering north along the drive opposite Woodward.
      const steer = id===93012 && v.x<x-1 ? Math.min(.84,Math.max(-1,-v.heading*3+(854.54-v.x)*.2)) : 0;
      const throttle = id===93012 ? (v.speed < 4 ? .72 : 0) : -1;
      assert.deepEqual(vehicleStep(v,{steer,throttle},world,1/60).hits,[],v.id);
    }
    assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.ROAD,v.id);
    assert.equal(v.health,startHealth,v.id);
  }
});
