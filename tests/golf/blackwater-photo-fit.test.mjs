import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AVATAR, worldEnv } from '../../public/golf/js/avatar.js';
import { BLACKWATER_ID } from '../../public/golf/js/blackwater-interior.js';
import { BLACKWATER_DECK, BLACKWATER_PORCH } from '../../public/golf/js/blackwater-site.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { atExit, canEnter, exteriorAccess, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const path = 'downtown/area.json';
const fetchMap = async file => new Response(readFileSync(new URL(file, data)));
const world = await loadWorld(data.href,null,fetchMap,'green-hills/area.json',path);
const rawBuilding = JSON.parse(readFileSync(new URL(path,data))).buildings.find(b=>b.id===BLACKWATER_ID);
const building = world.course.buildings.find(b=>b.id===BLACKWATER_ID);
const layout = layoutFor(building,BLACKWATER_ID);

function followRoute(env, points) {
  for (let i=1;i<points.length;i++) {
    const [x0,z0]=points[i-1], [x1,z1]=points[i];
    const count=Math.ceil(Math.hypot(x1-x0,z1-z0)/.075);
    for (let j=0;j<=count;j++) {
      const x=x0+(x1-x0)*j/count,z=z0+(z1-z0)*j/count;
      assert.equal(env.blocked(x,z,AVATAR.radius),false,`Walk blocked at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
}

test('the published Blackwater site preserves its surveyed shell and reaches the raised east door from the lot', () => {
  assert.deepEqual(building.poly,rawBuilding.poly);
  assert.deepEqual(building.roofParts,rawBuilding.roofParts);
  assert.equal(canEnter(world,building),true);
  const outside=worldEnv(world), access=exteriorAccess(building,outside);
  assert.ok(access[0]>building.door[0]);
  assert.ok(access[0]-building.door[0]<1);
  assert.equal(access[1],building.door[1]);
  assert.equal(world.walkHeightAt(access[0],access[1]),BLACKWATER_DECK);
  assert.ok(world.heightAt(access[0],access[1])<BLACKWATER_DECK-.32);

  const {ramp,stair}=BLACKWATER_PORCH;
  const rampX=(ramp.x0+ramp.x1)/2, stairX=(stair.x0+stair.x1)/2;
  const top=world.walkHeightAt(rampX,ramp.z0);
  const mid=world.walkHeightAt(rampX,(ramp.z0+ramp.z1)/2);
  const base=world.walkHeightAt(rampX,ramp.z1-.02);
  assert.ok(Math.abs(top-BLACKWATER_DECK)<.008 && top>mid && mid>base);
  assert.ok((top-base)/(ramp.z1-ramp.z0)<.095);
  assert.ok(world.walkHeightAt(stairX,stair.z0+.15)<world.walkHeightAt(stairX,stair.z1-.15));
  followRoute(outside,[[305.11,2368.47],[rampX,2368.56],[rampX,2356.8],[293.28,2356.8],[290.34,2352.84],access]);
});

test('Blackwater frontage streams concrete, screened railings, glazing and the metal canopy', () => {
  const mesh=new GeoBuffer(), shell=new GeoBuffer();
  const items=planStreets(world,(x,z)=>x>250&&x<321&&z>2337&&z<2390?'Blackwater':null).get('Blackwater');
  const frontage=items.filter(item=>item.type==='blackwater-frontage');
  assert.equal(frontage.length,1);
  buildStreetItems(mesh,world,frontage);
  assert.ok(mesh.triangles>10000);
  for (const material of [MAT.METALROOF,MAT.WOOD,MAT.CONCRETE,MAT.GLASS])
    assert.ok(mesh.mat.includes(material),`Missing material ${material}`);
  const levels=mesh.pos.filter((_,i)=>i%3===1);
  assert.ok(Math.max(...levels)>246);
  assert.ok(Math.min(...levels)<235.6);
  assert.ok(mesh.pos.every(Number.isFinite));
  const fitted=buildBuilding(shell,building,{ground:world.terrainHeightAt.bind(world)});
  assert.equal(fitted.floor,BLACKWATER_DECK);
  assert.deepEqual(fitted.warnings,[]);
});

test('the fitted vestibule, waiting room, dining and lounge share a walkable public entrance', () => {
  const env=interiorEnv(layout), door=layout.doors.find(d=>d.exit);
  assert.equal(layout.profile,'blackwater');
  assert.equal(layout.noWeapons,false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.equal(layout.parking,null);
  assert.ok(atExit(layout,...layout.entry));
  const [x,z]=localToWorld(layout,door.x,door.z);
  assert.ok(Math.hypot(x-building.door[0],z-building.door[1])<.20);
  followRoute(env,[layout.entry,[6.25,-11.06],[6.25,-13.92],[2.0,-13.92],[2.0,-11.64],
    [-5.64,-11.64],[-5.64,-3.39],[-5.64,1.82],[5.21,1.82],[5.21,4.95],[8.74,5.06],[9.52,6.64],[9.52,12.63]]);
  for(const prop of layout.props) assert.ok(env.blocked(prop.x,prop.z),prop.fixture);
  assert.ok(env.blocked(7.72,-9.45),'the inner door jamb blocks motion');
  assert.ok(env.blocked(-4.24,9.47),'back-of-house rooms stay closed to player traffic');
});

test('the normal room renderer builds real shared mirror geometry and releases its reflection target', () => {
  const model=buildInterior(layout);
  const mirror=model.getObjectByName('Blackwater three planar dining mirrors');
  assert.equal(model.name,'Blackwater Restaurant & Lounge');
  assert.equal(mirror.geometry.attributes.position.count,18);
  assert.equal(mirror.material.uniforms.image.value,mirror.userData.ownedTexture.texture);
  assert.equal(typeof mirror.onBeforeRender,'function');
  let disposed=false;
  mirror.userData.ownedTexture.addEventListener('dispose',()=>{disposed=true;});
  try {
    for (const [name,minimum] of [['interior-lit',100000],['Blackwater knotty plank walls',20000],
      ['Blackwater cream coffers and ribbed vestibule ceiling',360],
      ['Blackwater ring chandelier candle bulbs and brass starburst',21000],
      ['Blackwater green shelves and original neon',12000]]) {
      const mesh=model.getObjectByName(name);
      assert.ok(mesh?.geometry.attributes.position.count>minimum,name);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),name);
    }
  } finally {
    disposeInterior(model);
  }
  assert.ok(disposed);
});
