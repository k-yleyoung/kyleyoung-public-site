import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, frontOf } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { martinHerrimanPhotoIds, applyMartinHerrimanPhotoFit } from '../../public/golf/js/martin-herriman-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const house = id => world.course.buildings.find(b => b.id === id);
const features = (id,kind) => house(id).fit.features.filter(f => f.kind === kind);
const corner = 587319656, bungalow = 466234908, ramp = 959872080, garage = 691430394;

test('Martin and Herriman references keep the west garage, east deck and distinct south porches', () => {
  assert.deepEqual(new Set(martinHerrimanPhotoIds),new Set([corner,bungalow,ramp,garage]));
  assert.ok(Math.sin(frontOf(house(corner))) < -.99);
  assert.equal(features(corner,'garage-door')[0].face,'front');
  const deck = features(corner,'porch').find(f => f.face === 'back');
  assert.equal(deck.skirt,'lattice');
  assert.ok(deck.railing);
  assert.ok(env.blocked(...features(corner,'yard-ac')[0].c,.2));
  assert.equal(features(bungalow,'porch')[0].columns,4);
  assert.equal(features(bungalow,'porch')[0].postBase.material,'stone');
  assert.equal(house(ramp).style.roofMaterial,'metal');
  assert.ok(features(ramp,'porch')[0].ramp.length > 3);
  assert.equal(house(garage).kind,'garage');
  assert.ok(features(garage,'garage-door')[0].openDepth > 3);
  assert.equal(features(garage,'board-fence').length,3);
  assert.ok(env.blocked(731,1954.6,.22));
});

test('survey cannot alter an occupied or unrelated plot or duplicate landscape changes', () => {
  for (const id of martinHerrimanPhotoIds) {
    const b = house(id), {camera,views} = b.fit.streetReference;
    assert.ok(views.every(n => n===3085 || (n>=3088 && n<=3094)));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0],z-camera[1])<39));
    const grounds = { exclusions:[], profiles:[], lawns:[] };
    assert.equal(applyMartinHerrimanPhotoFit(b,grounds),b);
    const raw = { id,kind:'house',poly:b.poly };
    for (const change of [{ poly:[[0,0],[1,0],[0,1]] },{door:[1,1]},{venue:'store'},{fit:{}},{kind:'shed'},{style:{source:'seen'}}]) {
      const other = { ...raw,...change };
      assert.equal(applyMartinHerrimanPhotoFit(other,grounds),other);
    }
    assert.deepEqual(grounds,{ exclusions:[], profiles:[], lawns:[] });
    assert.equal(applyMartinHerrimanPhotoFit(raw).poly,b.poly);
  }
});

test('driveways reach the street and a vehicle can follow the bend to the recessed bay', () => {
  for (const id of martinHerrimanPhotoIds) for (const [type,spec,min] of buildingPavements(house(id))) {
    if (type === 'driveway') {
      const [[x,z],[a,b]] = spec.path, t=.5/Math.hypot(a-x,b-z);
      assert.equal(world.streetSurfaceAt(x+t*(x-a),z+t*(z-b)),SURFACE.ROAD,String(id));
    }
    const stations = pavementStations(spec,min);
    assert.ok(stations.length>=2);
    for (const {x,z,width} of stations) {
      assert.equal(world.treesNear(x,z,width/2+.4).length,0,String(id));
      assert.ok(!world.buildingAt(x,z),[id,x,z].join());
      if (id === garage && z>1953.4) assert.equal(env.blocked(x,z,1.08),false,[id,x,z].join());
    }
  }
  assert.equal(env.blocked(726.62,1954.6,1.08),false);
});

test('all four north Herriman buildings stay within near and far geometry budgets', () => {
  for (const id of martinHerrimanPhotoIds) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60));
    // A door with inadequate headroom silently renders closed. Check for
    // the actual recessed shelving below the eaves at the back of the bay.
    if (id === garage && lod === 'near') assert.ok(mesh.pos.some((x,i,p) =>
      i%3 === 0 && x>725 && x<728 && p[i+1]>231 && p[i+1]<232.56 && p[i+2]>1948 && p[i+2]<1949));
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite));
    assert.ok(mesh.idx.every(i => i>=0 && i<mesh.mat.length));
  }
});
