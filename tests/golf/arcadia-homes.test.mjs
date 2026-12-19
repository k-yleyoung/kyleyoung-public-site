import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitArcadiaHomes } from '../../public/golf/js/arcadia-homes.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const raw = JSON.parse(await readFile(new URL('course.json',data)));
const world = await loadCityWorld('/d/',null,async p => new Response(await readFile(new URL(p.slice(3),data))));
const ids = [218,231,233,214,215,211,202,197,194];
const house = id => world.course.buildings.find(b=>b.id === id);
const features = (id,kind) => house(id).fit.features.filter(f=>f.kind === kind);

test('Arcadia and Country Club keep original doors, collisions and source roof data', () => {
  for (const id of ids) {
    const b = house(id);
    const before = raw.buildings.find(other=>other.id === id);
    const { camera,views } = b.fit.streetReference;
    assert.ok(views.length && views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z])=>Math.hypot(x-camera[0],z-camera[1]) < 39));
    for (const key of ['poly','front','door','roofParts']) assert.deepEqual(b[key],before[key],id+' '+key);
    const source = {...b,fit:{}};
    const untouched = [b,{...source,kind:'garage'},{...source,poly:[[3,7],...b.poly.slice(1)]},
      {...source,roofParts:[]},house(223),house(216),house(228),house(229),house(230)];
    const course = {buildings:[source,...untouched]};
    fitArcadiaHomes(course);
    const once = course.buildings[0];
    assert.deepEqual(once.fit.features,b.fit.features);
    const saved = [course.mownLawns,course.photoTrees,course.treeCrownProfiles];
    fitArcadiaHomes(course);
    assert.equal(once,course.buildings[0]);
    assert.deepEqual([course.mownLawns,course.photoTrees,course.treeCrownProfiles],saved);
    untouched.forEach((other,i)=>assert.equal(other,course.buildings[i+1]));
  }
});

test('the Tudor corner, split approach, open garages and metal roof remain distinct', () => {
  assert.equal(features(214,'dormer').length,5);
  assert.equal(house(214).fit.gableTimber.centres.length,2);
  assert.equal(features(214,'site-wall').length,2);
  assert.equal(features(218,'garage-door').length,2);
  assert.equal(house(231).driveway.branches.length,1);
  assert.equal(house(233).driveways[1].material,'gravel');
  assert.equal(house(197).style.roofMaterial,'metal');
  assert.ok(features(211,'window').some(f=>f.style === 'bay'));
  for (const id of [231,197,194]) assert.ok(features(id,'garage-door').some(f=>f.openDepth > 3 && f.shelving));
});

test('driveways join a road and strips are clear across the width at every station', () => {
  for (const id of ids) {
    const b = house(id);
    for (const [type,spec,min] of buildingPavements(b)) {
      const points = pavementStations(spec,min);
      assert.ok(points.length > 1);
      if (type === 'driveway') {
        const [[x,z],[a,c]] = spec.path;
        const k = .5/Math.hypot(a-x,c-z);
        if (b.driveway.branches?.includes(spec)) assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
        else assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
      }
      for (const [i,p] of points.entries()) {
        if (i && i < points.length-1)
          assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(p.x,p.z)),String(id));
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(id));
        for (const t of [-.5,0,.5]) assert.ok(!world.buildingAt(p.x+p.nx*t*p.width,p.z+p.nz*t*p.width),String(id));
      }
    }
  }
});

test('the vinyl fence is unbroken and clear of driveways and nearby trees', () => {
  const fence = features(233,'board-fence');
  assert.equal(fence.length,3);
  for (const [i,piece] of fence.entries()) {
    if (i) assert.deepEqual(piece.path[0],fence[i-1].path[1]);
    const [[x,z],[a,b]] = piece.path;
    for (let n = 0; n <= 40; n++) {
      const px=x+n*(a-x)/40, pz=z+n*(b-z)/40;
      assert.ok(![SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(px,pz)));
      assert.ok(!world.buildingAt(px,pz));
      assert.equal(world.treesNear(px,pz,.38).length,0);
    }
  }
  const lookup = residentialCrownLookup(world.course);
  for (const [x,z] of [[-222.73,-453.4],[-225.02,-446.88],[-221.78,-473.52]]) {
    const hits = world.treesNear(x,z,.1);
    assert.equal(hits.length,1);
    const at = hits[0]*5;
    assert.ok(lookup(...world.trees.subarray(at,at+5))?.colour);
  }
});

test('near and far houses fit their walls with bounded triangle counts', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const buf = new GeoBuffer();
    const report = buildBuilding(buf,house(id),{ground:(x,z)=>world.heightAt(x,z),yardWorld:world,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles > 0 && report.triangles <= (lod === 'near' ? 1500 : 60),String(id));
    assert.ok(buf.pos.every(Number.isFinite));
    if (lod === 'near') assert.ok(buf.mat.includes(MAT.GLASS));
  }
});

test('the grass verge covers old pavement cells but preserves the road, driveways and crossings', () => {
  const roads = world.course.roads;
  const west = roads.filter(r=>r.id===18569212 && [83,84].includes(r.a));
  const north = roads.find(r=>r.id===845498175 && r.a===85);
  assert.equal(west.length,2);
  for (const r of [...west,north]) {
    assert.equal(r.sidewalk,'none');
    assert.equal(r.kerb,'roll');
    assert.deepEqual(r.pts,raw.roads.find(original=>original.id===r.id && original.a===r.a).pts);
  }
  for (const [x,z] of [[-65,-472],[-95,-471],[-113,-461.5],[-232,-481],[-232,-528],[-232.5,-563]]) {
    assert.equal(world.surfaceAt(x,z),SURFACE.PATH);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
  for (const [x,z] of [[-143.8,-471],[-236.5,-500],[-205.5,-465.1]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROAD);
  }
  for (const id of [216,218,228,229,230,231,214,211,194,197,202]) {
    const [[x,z],[a,c]] = house(id).driveway.path;
    const k = 2/Math.hypot(a-x,c-z);
    assert.equal(world.streetSurfaceAt(x+(a-x)*k,z+(c-z)*k),SURFACE.PATH,String(id));
  }
  const box = world.course.surveyedStreetProps.find(p=>p.source==='arcadia-homes');
  assert.equal(box.type,'hydrant');
  assert.equal(world.streetSurfaceAt(box.x,box.z),SURFACE.ROUGH);
});
