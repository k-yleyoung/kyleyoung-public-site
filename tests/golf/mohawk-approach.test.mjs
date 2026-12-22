import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { withMohawkApproach } from '../../public/golf/js/mohawk-approach.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { streetLampHead } from '../../public/golf/js/street-lights.js';
import { FixtureView } from '../../public/golf/js/destruct-fixtures.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const { course } = world;
const ground=(x,z)=>world.heightAt(x,z);
const streets=planStreets(world,(x,z)=>x>=-210 && x<=110 && z>=-1150 && z<=-990 ? 1 : null).get(1);
const own=p=>p.source==='mohawk-road-approach';
const props=streets.filter(own);

test('approach only applies once and requires all three surveyed road connections', () => {
  assert.equal(withMohawkApproach(course),course);
  const raw={ ...course, surveyedStreetProps:course.surveyedStreetProps.filter(p=>!own(p)) };
  for (const id of [18569997,18570528,18570684]) {
    const different={...raw,roads:raw.roads.filter(r=>r.id!==id)};
    assert.equal(withMohawkApproach(different),different);
  }
  const other={...raw,origin:null};
  assert.equal(withMohawkApproach(other),other);
});

test('Mohawk 0472 and 0123 preserve the stop and diagonal span, with a timber pole in place of the spurious crown', () => {
  assert.equal(streets.filter(i=>i.type==='signal-span' && i.junction===377).length,1);
  assert.ok(streets.some(i=>i.type==='stop-fixture' && i.views.includes(472)));
  assert.equal(world.treesNear(-107.5,-1074.5,1.5).length,0);
  assert.equal(world.treesNear(-110.5,-1058.5,.2).length,1);
  const poles=props.filter(p=>p.type==='pole');
  assert.ok(poles.some(p=>p.x===-107.5 && p.z===-1074.5));
  assert.equal(poles.length,9);
  for (const p of poles.filter(p=>p.prev)) {
    assert.ok(poles.includes(p.prev));
    assert.ok(Math.hypot(p.x-p.prev.x,p.z-p.prev.z)<70);
  }
});

test('a falling pole at the Mohawk junction keeps all three spans attached to their neighbors', () => {
  const view = new FixtureView({
    world, view:{streetItems:new Map([[1,props]])},
    group:{add(){}}, state:{registerFixtures(){}},
  });
  const junction = props.find(p=>p.x===-107.5 && p.z===-1074.5);
  const {ends,mesh} = view.wireMesh(junction);
  assert.deepEqual(ends.map(p=>p.x).sort((a,b)=>a-b),[-152.2,-119.45,-63.5]);
  mesh.geometry.dispose();
  mesh.material.dispose();
  view.waterMesh.geometry.dispose();
  view.waterMesh.material.dispose();
});

test('MO 190 lights aim into the road from the grass, with no poles on buildings, walks or trees', () => {
  assert.equal(props.filter(p=>p.type==='light').length,6);
  for(const p of props) {
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,.8).length,0);
    assert.equal(world.buildingAt(p.x,p.z),null);
    if (p.type==='light') assert.ok(streetLampHead(p,ground).z<p.z-1);
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,props);
  assert.ok(buf.mat.includes(MAT.STREET_LAMP));
  assert.ok(buf.mat.includes(MAT.WOOD));
  assert.ok(buf.pos.every(Number.isFinite));
});

test('Tomahawk white ranch has the north gable window group and porch, keeping the side drive', () => {
  const b=course.buildings.find(h=>h.id===38);
  assert.equal(b.style.wall,'siding');
  assert.equal(b.fit.features.filter(f=>f.kind==='window' && f.face==='right').length,3);
  assert.ok(b.fit.features.some(f=>f.kind==='porch'));
  assertSameDrive(b.driveway,{...b.driveway,path:[[-130.1,-1032.3],...b.driveway.path.slice(1)]});
  for (const lod of ['near','far']) {
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{lod,ground,yardWorld:world});
    assert.deepEqual(result.warnings,[]);
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60));
    assert.ok(buf.pos.every(Number.isFinite));
  }
});
