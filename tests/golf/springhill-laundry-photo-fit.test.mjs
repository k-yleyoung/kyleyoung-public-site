import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AVATAR, worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { canEnter, exteriorAccess, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { LAUNDRY_PLAN, SPRINGHILL_LAUNDRY_ID, laundryPoint } from '../../public/golf/js/springhill-laundry-site.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const course = JSON.parse(readFileSync(new URL('course.json',data)));
const original = course.buildings.find(b=>b.id===SPRINGHILL_LAUNDRY_ID);
const world = await loadCityWorld(data.href,null,async url=>new Response(readFileSync(new URL(url,data))));
const building = world.course.buildings.find(b=>b.id===SPRINGHILL_LAUNDRY_ID);

test('the registered roof covers a separate east walk and the storefront entry remains public', () => {
  assert.equal(building.kind,'commercial');
  assert.equal(building.venue,'laundromat');
  assert.equal(building.frontage,'springhill-laundry');
  assert.deepEqual(building.poly.at(-1),original.poly.at(-1));
  assert.ok(Math.hypot(building.poly[0][0]-original.poly[0][0],building.poly[0][1]-original.poly[0][1])<.003);
  assert.equal(building.roof,'gable');
  assert.equal(building.roofParts[0].type,'gable');
  assert.ok(building.roofParts[0].ridgeAt[0]>-65.15);
  assert.ok(building.roofParts[0].ridge-building.roofParts[0].eave>1.75);
  assert.ok(canEnter(world,building));

  const env=worldEnv(world), outside=exteriorAccess(building,env);
  const [dx,dz]=building.door;
  assert.ok(dx>-62.1&&dx<-61.7&&dz>1188&&dz<1188.7);
  assert.ok(outside[0]>dx && outside[0]-dx<.8);
  assert.equal(pointInPolygon(dx,dz,building.poly),false);
  assert.ok(pointInPolygon(outside[0],outside[1],building.fit.roofOutline));
  assert.equal(world.surfaceAt(...outside.slice(0,2)),SURFACE.PATH);
  assert.ok(Math.abs(world.walkHeightAt(...outside.slice(0,2))-LAUNDRY_PLAN.floor)<.02);
  assert.equal(env.blocked(dx-1.5,dz,AVATAR.radius),true);
  assert.equal(world.streetSurfaceAt(-48.4,1188.3),SURFACE.ROAD);
  for(let x=outside[0];x<=-52.10;x+=.15) {
    assert.equal(env.blocked(x,dz,AVATAR.radius),false,`blocked approach at ${x.toFixed(2)}`);
  }

  const room=layoutFor(building,building.id);
  assert.equal(room.venue,'laundromat');
  assert.equal(interiorEnv(room).blocked(room.entry[0],room.entry[1]),false);
});

test('near and far building meshes show the red gable and east cover with mapped openings', () => {
  const ground=world.terrainHeightAt.bind(world);
  const near=new GeoBuffer(),far=new GeoBuffer();
  const a=buildBuilding(near,building,{ground,lod:'near'});
  const b=buildBuilding(far,building,{ground,lod:'far'});
  assert.ok(a.triangles>b.triangles&&b.triangles<=100);
  assert.deepEqual(a.warnings,[]);
  assert.deepEqual(b.warnings,[]);
  assert.equal(a.floor,LAUNDRY_PLAN.floor);
  assert.equal(a.ridge,LAUNDRY_PLAN.peak-LAUNDRY_PLAN.floor);
  for(const mesh of [near,far]){
    assert.ok(mesh.pos.every(Number.isFinite));
    for(const mat of [MAT.BLOCK,MAT.METAL,MAT.METALROOF,MAT.GLASS,MAT.WALK_SLAB])
      assert.ok(mesh.mat.includes(mat),`missing surface ${mat}`);
    const has=(code,filter)=>mesh.mat.some((mat,i)=>mat===code&&filter(mesh.pos.slice(i*3,i*3+3),mesh.nrm.slice(i*3,i*3+3)));
    assert.ok(has(MAT.METALROOF,([x,y])=>x>building.door[0]+1.3&&y>238.8),'gable has a real projecting canopy');
    assert.ok(has(MAT.GLASS,([x,,z],[nx])=>nx>.90&&Math.abs(x-(building.door[0]-.43))<.27&&Math.abs(z-building.door[1])<.92),
      'the public door and glass share the same east facade');
    const [westWindow,eastWindow]=[3.22,7.70].map(u=>laundryPoint(u,0)[0]);
    for(const centre of [westWindow,eastWindow]) {
      assert.ok(has(MAT.GLASS,([x,,z],[,,nz])=>Math.abs(x-centre)<.72&&z<1182.02&&nz<-.95),
        'the north gable has both of its narrow windows');
    }
  }
});
