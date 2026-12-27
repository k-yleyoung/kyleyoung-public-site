import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, frontOf } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { herrimanPhotoIds, fitHerrimanBlocks, herrimanCenter, herrimanCottages } from '../../public/golf/js/herriman-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const house = id => world.course.buildings.find(b => b.id === id);
const features = (id,kind) => house(id).fit.features.filter(f => f.kind === kind);

test('three Herriman cottage shells have separate collision with open paths between them', () => {
  assert.deepEqual(herrimanCottages().map(b => b.id),[810003076,810003079]);
  const prior = { id:823000990, kind:'garage' };
  for (const change of [{ id:1 },{ kind:'house' },{ fit:{} },{ door:[0,0] },{ venue:'store' }])
    assert.equal(herrimanCenter({ ...prior,...change }),null);
  for (const [id,x] of [[810003076,571.56],[823000990,579.85],[810003079,588.17]]) {
    assert.equal(world.buildingAt(x,1974.7)?.id,id);
    assert.ok(env.blocked(x,1974.7,.25));
    assert.equal(house(id).kind,'house');
    assert.ok(house(id).fit.gableTimber);
    assert.ok(features(id,'porch')[0].surveyedSupports);
    assert.equal(env.blocked(x,1980.16,.22),false);
  }
  // As far as the front of the porches: the transformer of photo 5722 stands before the second gap, from z 1982.9.
  for (const x of [575.67,584.04]) for (let z=1969;z<1982.4;z+=.2) {
    assert.ok(!world.buildingAt(x,z),[x,z].join());
    assert.equal(env.blocked(x,z,.35),false,[x,z].join());
  }
});

test('street elevations retain the Hill entry, brick gable and white cottage with side landing', () => {
  assert.equal(new Set(herrimanPhotoIds).size,7);
  assert.ok(Math.sin(frontOf(house(207386063))) > .99);
  assert.equal(house(703635841).style.wall,'brick');
  assert.ok(features(108911535,'porch').some(f => f.face==='right'));
  assert.equal(house(17282173).kind,'garage');
  assert.ok(features(17282173,'garage-door')[0].openDepth > 3);
  for (const id of herrimanPhotoIds) {
    const b = house(id), { camera,views } = b.fit.streetReference;
    assert.ok(views.every(n => n>=3075 && n<=3084));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0],z-camera[1])<39));
    assert.equal(fitHerrimanBlocks(b),b);
    for (const change of [{ poly:[[0,0],[1,0],[0,1]] },{ door:[1,1] },{ venue:'store' },{ fit:{} }]) {
      const other = { id,kind:'house',poly:b.poly,...change };
      assert.equal(fitHerrimanBlocks(other),other);
    }
  }
});

test('aprons reach the road and approaches avoid trees and walls', () => {
  for (const id of herrimanPhotoIds) for (const [type,spec,min] of buildingPavements(house(id))) {
    if (type === 'driveway') {
      const [[x,z],[a,b]] = spec.path, t=.5/Math.hypot(a-x,b-z);
      assert.equal(world.streetSurfaceAt(x+t*(x-a),z+t*(z-b)),SURFACE.ROAD,String(id));
    }
    const stations = pavementStations(spec,min);
    assert.ok(stations.length>=2);
    for (const {x,z,width} of stations) {
      assert.equal(world.treesNear(x,z,width/2+.4).length,0,String(id));
      assert.ok(!world.buildingAt(x,z),[id,x,z].join());
    }
  }
});

test('all Herriman homes and garage render within near and far geometry budgets', () => {
  for (const id of herrimanPhotoIds) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60));
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite));
    assert.ok(mesh.idx.every(i => i>=0 && i<mesh.mat.length));
  }
});
