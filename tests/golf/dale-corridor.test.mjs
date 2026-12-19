import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { withDaleCorridor } from '../../public/golf/js/dale-corridor.js';
import { fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const { course } = world;
const house = id => course.buildings.find(b => b.id === id);
const street = planStreets(world,(x,z)=> x>=-55 && x<=16 && z>=-280 && z<=-220 ? 'here' : null).get('here');
function mesh(items) {
  const buf = new GeoBuffer();
  buildStreetItems(buf,world,items);
  for (const key of ['pos','nrm','col','uv','mat']) assert.ok(buf[key].every(Number.isFinite));
  return buf;
}

test('Fairway details are local, tied to the surveyed walk and apron, and applied once', () => {
  assert.equal(withDaleCorridor(course),course);
  const props=course.surveyedStreetProps.filter(p=>p.source==='fairway-course-verge');
  assert.ok(props.length>=3);
  for(const item of props) assert.ok(Math.hypot(item.x-166,item.z+474)>55);
  const base={ ...course, surveyedStreetProps:course.surveyedStreetProps.filter(p=>p.source!=='fairway-course-verge') };
  for (const other of [{...base,origin:null},{...base,buildings:[]},{...base,frontagePavement:[]}]) {
    assert.equal(withDaleCorridor(other),other);
  }
});

test('Fairway 0114 riprap follows existing ground, leaves the course walk clear and streams identically', () => {
  const stones=street.filter(p=>p.type==='dale-detail');
  assert.ok(stones.length>=4 && stones.every(p=>p.views.includes(114)));
  const buf=mesh(stones);
  assert.ok(buf.triangles>500 && buf.triangles<2600);
  assert.deepEqual(mesh(stones).pos,buf.pos);
  for (let i=0;i<buf.pos.length;i+=3) {
    const x=buf.pos[i], y=buf.pos[i+1], z=buf.pos[i+2];
    assert.ok(z> -255.85 && z< -226);
    const lift=y-world.terrainHeightAt(x,z);
    assert.ok(lift>0 && lift<.19);
    assert.ok(buf.nrm[i+1]>0);
  }
});

test('Fairway 0113 and 0116 have distinct breakable mailboxes clear of both drives', () => {
  const boxes=street.filter(it=>it.type==='mailbox' && Math.abs(it.z+271)<2);
  assert.equal(boxes.length,2);
  for(const box of boxes) {
    assert.equal(fixtureType(box),'mailbox');
    assert.ok(Math.abs(box.x+20.8)>3.4 && Math.abs(box.x-12.6)>2.7);
  }
  const pier=boxes.find(it=>it.brickPier);
  assert.ok(pier && pier.views.includes(116));
  const buf=mesh([pier]);
  assert.ok(buf.mat.includes(MAT.BRICK) && buf.mat.includes(MAT.METAL));
  for (const heading of [pier.heading,.186]) {
    const turned=mesh([{...pier,heading}]);
    const [x,,z]=turned.pos.slice(-3); // outer corner of latch
    const forward=(x-pier.x)*Math.sin(heading)-(z-pier.z)*Math.cos(heading);
    assert.ok(Math.abs(forward-.333)<1e-5);
  }
});

test('Fairway ranch keeps the side garage, porch, driveway and measured tree returns', () => {
  const b=house(265);
  assert.ok(b.fit.features.some(f=>f.kind==='garage-door' && f.face==='right'));
  assert.ok(b.fit.features.some(f=>f.kind==='porch' && f.columns===4));
  assert.deepEqual(b.driveway.path[0],[-20.8,-270]);
  for (const lod of ['near','far']) {
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[]);
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60));
    assert.ok(buf.pos.every(Number.isFinite));
  }
  const lookup=residentialCrownLookup(course);
  assert.ok(lookup(-11.5,-275.5,6.817,3,0));
  assert.ok(lookup(35.5,-260.5,12.274,5,0));
});
