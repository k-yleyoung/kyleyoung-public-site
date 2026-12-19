import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { fitDaleNeighbors } from '../../public/golf/js/dale-neighbors.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3),data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id, kind) => building(id).fit.features.filter(f => f.kind === kind);
const ids = [241,238,234,221,213];

test('Dale Drive photographs map to the bend and never displace a surveyed door or adjacent lot', () => {
  for (const id of ids) {
    const b = building(id);
    const { street, camera, views } = b.fit.streetReference;
    assert.equal(street,'Dale Drive');
    assert.ok(views.length >= 3 && views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0],z-camera[1]) < 39));
    const source = { ...b, fit: {} };
    const others = [b,building(223),building(227),{ ...source, kind:'garage' },
      { ...source, poly:[[0,0],[1,1],[0,1]] }, { ...source, roofParts:[] }];
    const course = { buildings: [source,...others] };
    fitDaleNeighbors(course);
    assert.deepEqual(course.buildings[0].fit.features,b.fit.features);
    for (const key of ['poly','door','roofParts']) assert.equal(course.buildings[0][key],source[key]);
    const once = course.buildings[0];
    fitDaleNeighbors(course);
    assert.equal(course.buildings[0],once);
    others.forEach((other,i) => assert.equal(course.buildings[i+1],other));
  }
});

test('the bend keeps the three distinct brick aprons, cedar dormer and glazed gables', () => {
  assert.equal(features(241,'garage-door')[0].windows,4);
  assert.ok(features(241,'porch')[0].railing);
  assert.equal(features(238,'porch')[0].postBase.material,'brick');
  assert.equal(features(234,'garage-door').length,2);
  assert.ok(building(234).fit.parts[0].eave < building(234).roofParts[0].eave);
  assert.equal(building(221).style.wall,'wood');
  assert.deepEqual(features(221,'dormer')[0].windowPanes,[4,1]);
  assert.equal(features(221,'garage-door')[0].face,'right');
  assert.equal(features(213,'window').filter(f => f.gable && f.face === 'right').length,3);
  assert.equal(features(213,'board-fence').length,2);
  assert.equal(building(213).style.wall,'siding');
});

test('every garage joins a road and full-width driveway stations clear walls, trunks and the tower apron', () => {
  for (const id of ids) {
    const b = building(id);
    for (const [type,spec,min] of buildingPavements(b)) {
      const points = pavementStations(spec,min);
      assert.ok(points.length > 1);
      const [[x,z],[a,c]] = spec.path;
      if (type === 'driveway') {
        const k = .5 / Math.hypot(a-x,c-z);
        assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
      }
      for (const [i,p] of points.entries()) {
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(id));
        if (i && i < points.length-1)
          assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(p.x,p.z)),String(id));
        for (const t of [-.5,0,.5]) {
          const px = p.x+p.nx*t*p.width, pz = p.z+p.nz*t*p.width;
          assert.ok(!world.buildingAt(px,pz),String(id));
          assert.ok(Math.hypot(px-166,pz+474) > 23,String(id));
        }
      }
    }
  }
});

test('curb boxes and ornamental crowns stay on the correct lawns without duplicates', () => {
  const props = world.course.surveyedStreetProps.filter(p => p.source === 'dale-neighbors');
  assert.equal(props.length,2);
  assert.equal(props.filter(p => p.brickPier).length,1);
  for (const p of props) {
    assert.equal(p.type,'mailbox');
    assert.ok(![SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(p.x,p.z)));
    assert.ok(!world.buildingAt(p.x,p.z));
  }
  const lookup = residentialCrownLookup(world.course);
  for (const [x,z] of [[170.65,-417.2],[164.5,-419.5],[134.78,-429.52],[98.64,-445.93],[116.7,-464.6]]) {
    const hits = world.treesNear(x,z,.1);
    assert.equal(hits.length,1);
    const at = hits[0]*5;
    assert.ok(lookup(...world.trees.subarray(at,at+5))?.colour);
  }
  assert.equal(world.treesNear(167.5,-422.5,.1).length,0);
});

test('Dale details fit the measured walls and stay within the near and far house budgets', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const { warnings, triangles } = buildBuilding(mesh,building(id),{
      ground:(x,z) => world.heightAt(x,z), yardWorld:world, lod,
    });
    assert.deepEqual(warnings,[],String(id));
    assert.ok(triangles > 0 && triangles <= (lod === 'near' ? 1500 : 60),id+' '+lod+' '+triangles);
    assert.ok(mesh.pos.every(Number.isFinite));
  }
});
