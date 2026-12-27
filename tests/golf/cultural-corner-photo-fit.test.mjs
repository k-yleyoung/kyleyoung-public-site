import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { CULTURAL_CORNER_ID } from '../../public/golf/js/cultural-corner-interior.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { atExit, canEnter, exteriorAccess, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(readFileSync(new URL(path, data)));
const world = await loadWorld(data.href, null, fromMap, 'green-hills/area.json', 'downtown/area.json');
const raw = JSON.parse(readFileSync(new URL('downtown/area.json', data)));
const original = raw.buildings.find(row => row.id === CULTURAL_CORNER_ID);
const building = world.course.buildings.find(row => row.id === CULTURAL_CORNER_ID);
const layout = layoutFor(building, building.id);
const env = interiorEnv(layout);

function walkSegment([x0,z0], [x1,z1]) {
  const steps = Math.ceil(Math.hypot(x1-x0,z1-z0)/.12);
  for (let i=0;i<=steps;i++) {
    const x=x0+(x1-x0)*i/steps, z=z0+(z1-z0)*i/steps;
    assert.equal(env.blocked(x,z),false,`Walk stopped at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
}

test('the published gallery uses the photographed north Locust entry and original roof', () => {
  assert.deepEqual(building.poly,original.poly);
  assert.deepEqual(building.roofParts,original.roofParts);
  assert.ok(building.door[1] < original.door[1] - 5.75);
  assert.equal(canEnter(world,building),true);
  const outside = exteriorAccess(building,worldEnv(world));
  assert.ok(outside && outside[0] > building.door[0]);
  assert.equal(outside[1],building.door[1]);
  assert.equal(layout.profile,'cultural-corner');
  const door=layout.doors.find(d=>d.exit);
  const [x,z]=localToWorld(layout,door.x,door.z);
  assert.ok(Math.hypot(x-building.door[0],z-building.door[1])<.4);
  assert.ok(atExit(layout,...layout.entry));

  const glazing = new GeoBuffer();
  const ground = world.terrainHeightAt.bind(world);
  const fit = buildBuilding(glazing,building,{ground,lod:'near'});
  assert.deepEqual(fit.warnings,[]);
  assert.deepEqual(fit.signs,[]);
  const far = new GeoBuffer();
  assert.deepEqual(buildBuilding(far,building,{ground,lod:'far'}).warnings,[]);
  for (const shell of [glazing,far]) {
    const eastRoofEdge = shell.pos.filter((_,i)=>i%3===0 && shell.pos[i+1]>243.90);
    assert.ok(eastRoofEdge.length>0 && Math.max(...eastRoofEdge)<237.15);
  }
  const keyFor = (x,z) => x>200 && x<246 && z>1975 && z<2005 ? 'Cultural Corner' : null;
  const street = planStreets(world,keyFor).get('Cultural Corner');
  const storefront = street.filter(item=>item.type==='cultural-corner-frontage');
  assert.equal(storefront.length,1);
  const frontMesh=new GeoBuffer();
  buildStreetItems(frontMesh,world,storefront);
  assert.ok(frontMesh.triangles>160);
  const meshY=frontMesh.pos.filter((_,i)=>i%3===1);
  // The parapet's surveyed top, with the string of bulbs standing 7 cm over its coping (6202, June 2026).
  assert.ok(Math.max(...meshY)>245.76 && Math.max(...meshY)<245.86);
  glazing.pos.push(...frontMesh.pos);
  glazing.mat.push(...frontMesh.mat);
  const frontage = glazing.mat.map((mat,i)=> mat===MAT.GLASS && glazing.pos[i*3]>237 ? glazing.pos[i*3+2] : null)
    .filter(z=>z!==null);
  assert.ok(frontage.some(z=>Math.abs(z-building.door[1])<.39));
  assert.ok(frontage.some(z=>z>1987.9));
  assert.ok(frontage.some(z=>Math.abs(z-1979.03)<.09));
  assert.ok(frontage.some(z=>Math.abs(z-1984.51)<.09));
});

test('the registered paved Locust frontage has no phantom trees', () => {
  for (const [x,z] of [[238.5,1978.31],[239.4,1983],[241.7,1988],[229.1,1998.4]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
  }
  assert.equal(world.streetSurfaceAt(245.5,1985),SURFACE.ROAD);
  const crowns=new Set();
  for (let i=0;i<world.trees.length;i+=5) crowns.add(`${world.trees[i]},${world.trees[i+1]}`);
  for (const at of ['238.5,1979.5','238.5,1984.5','238.5,1989.5','221.5,1991.5']) assert.ok(!crowns.has(at));
  assert.ok(crowns.has('226.5,1976.5'));
});

test('the walkable gift area, barrel-vaulted gallery and art workshop are linked in the normal interior', () => {
  const gallery=layout.rooms.find(room=>room.name==='exhibition gallery');
  assert.ok(Math.abs(gallery.w*gallery.d-232.2576)<1);
  assert.equal(layout.noWeapons,false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  const waypoints=[layout.entry,[14.82,-5.86],[14.82,-4.51],[9.1,-4.1],[-5.63,-3.81],
    [-5.63,2.85],[-8.94,2.85],[-8.94,.09],[-13.61,.09]];
  for (let i=1;i<waypoints.length;i++) walkSegment(waypoints[i-1],waypoints[i]);
  for (const p of layout.props) assert.ok(env.blocked(p.x,p.z),p.fixture);
  const model=buildInterior(layout);
  try {
    assert.equal(model.name,'Cultural Corner Art Guild & Gallery');
    for (const [name,minimum] of [['interior-lit',5000],['Cultural Corner barreled timber ceiling',1000],
      ['Cultural Corner handwoven shop textile',2000],['Cultural Corner black trussing and tracks',2000],
      ['Cultural Corner hanging spotlights',1000]]) {
      const mesh=model.getObjectByName(name);
      assert.ok(mesh.geometry.attributes.position.count>minimum,name);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),name);
    }
    const roof=model.getObjectByName('Cultural Corner barreled timber ceiling').geometry;
    roof.computeBoundingBox();
    assert.ok(Math.abs(roof.boundingBox.max.y-layout.culturalCorner.crown)<.025);
    assert.ok(roof.boundingBox.max.y-roof.boundingBox.min.y>1.15);
  } finally {
    disposeInterior(model);
  }
});
