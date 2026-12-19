import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { applyEastGardens } from '../../public/golf/js/east-gardens.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { planSurveyedYards, surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { thirdStreetIds, fitThirdStreet } from '../../public/golf/js/third-street-fronts.js';
import { newVehicle, doorPosition, vehicleStep, vehicleSpec } from '../../public/golf/js/vehicle.js';
import { readTown } from '../../public/golf/js/town-progress.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const building = id => world.course.buildings.find(b => b.id === id);
const ids = [...thirdStreetIds, 810002951, 810002948];

function finite(mesh, id) {
  for (const k of ['pos', 'nrm', 'col', 'uv', 'mat']) assert.ok(mesh[k].every(Number.isFinite), id + ' ' + k);
  assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
}

test('Third Street fits are tied to the mapped lot and do not replace earlier surveys or venues', () => {
  assert.equal(new Set(thirdStreetIds).size, 15);
  for (const id of thirdStreetIds) {
    const b = building(id);
    assert.ok(b.fit.streetReference.views.length);
    assert.equal(fitThirdStreet(b), b);
    const prior = { id, poly: b.poly, front: b.front, kind: 'house' };
    assert.equal(fitThirdStreet(prior).poly, b.poly);
    for (const change of [{ kind: 'garage' }, { fit: {} }, { venue: 'store' }, { door: [0,1] },
      { style: { source: 'seen' } }, { poly: [[0,0],[1,0],[0,1]] }]) {
      const other = { ...prior, ...change }, grounds = { parked: [], exclusions: [], paving: [] };
      assert.equal(fitThirdStreet(other, grounds), other);
      assert.ok(Object.values(grounds).every(a => !a.length));
    }
  }
  for (const id of [399505852, 665729149, 73603523]) assert.equal(building(id).kind, 'industrial');
  for (const id of [121891383, 313343327]) assert.equal(building(id).kind, 'garage');
  assert.equal(building(665729149).fit.features.filter(f => f.kind === 'service-meter').length, 2);
  assert.ok(building(149361849).fit.features.some(f => f.enclosed && f.doorGlass && f.porchWindows));
});

test('Turner has a solid mobile home and Clay has a metal cover that is open between posts', () => {
  assert.equal(world.buildingAt(1167.18,2022.4)?.id, 810002951);
  assert.equal(world.surfaceAt(1167.18,2022.4), SURFACE.BUILDING);
  assert.ok(env.blocked(1167.18,2022.4,.3));
  const cover = world.buildingAt(1204.88,2009.28,true);
  assert.equal(cover?.id, 810002948);
  assert.equal(cover.coverPosts.length, 8);
  assert.ok(!world.buildingAt(1204.88,2009.28));
  for (const [x,z] of cover.coverPosts) assert.ok(env.blocked(x,z,.25));
  for (let x=1200; x<1209; x+=.25) {
    assert.equal(env.blocked(x,2009.28,1.15), false);
    assert.equal(world.streetSurfaceAt(x,2009.28), SURFACE.PATH);
  }
});

test('the play structure, workshop equipment and gates have matching geometry and collision', () => {
  const homes = [885440420,399505852,665729149].map(building);
  const items = [];
  planSurveyedYards(homes, it => items.push(it));
  const mesh = new GeoBuffer();
  const equipment = items.filter(it => ['yard-playset','yard-bin','yard-floodlight','yard-grate'].includes(it.feature.kind));
  assert.equal(equipment.length, 5);
  buildStreetItems(mesh, world, equipment);
  finite(mesh, 'yards');
  assert.ok(mesh.triangles > 300 && mesh.triangles < 1500);
  for (const material of [MAT.WOOD, MAT.METAL, MAT.STREET_LAMP]) assert.ok(mesh.mat.includes(material));
  assert.equal(surveyedYardSolids(homes[0]).length, 6);
  for (const [x,z] of [[1156.58,2221.85],[1156.58,2223.4],[1160.12,2221.85],[1051.23,2107.44],
    [1065.42,2157.78],[1078.72,2157.65],[1073.46,2160]]) assert.ok(env.blocked(x,z,.25), [x,z].join());
  assert.ok(!env.blocked(1045.37,2130.63,.32));
  assert.ok(!env.blocked(1162.01,2226.64,.45));
  for (let z=2148; z<2170; z+=.5) assert.ok(!env.blocked(1069.96,z,1.35), String(z));
});

test('each driveway meets the road and the new paths and drives clear the trunks', () => {
  for (const id of ids) {
    const b = building(id);
    if (b.driveway) {
      const [[x,z],[u,v]] = b.driveway.path;
      const t = .5 / Math.hypot(u-x,v-z);
      assert.equal(world.streetSurfaceAt(x+(x-u)*t,z+(z-v)*t), SURFACE.ROAD, String(id));
    }
    for (const {path, widths} of [b.driveway,b.entryWalk].filter(Boolean)) {
      for (let j=1; j<path.length; j++) {
        const [x,z] = path[j-1], dx = path[j][0]-x, dz = path[j][1]-z;
        const length = Math.hypot(dx,dz);
        for (const n of world.treesNear(x,z,length+6)) {
          const u = world.trees[n*5]-x, v = world.trees[n*5+1]-z;
          const t = Math.max(0,Math.min(1,(u*dx+v*dz)/(length*length)));
          assert.ok(Math.hypot(u-t*dx,v-t*dz) > (widths[j-1]*(1-t)+widths[j]*t)/2+.5, String(id));
        }
      }
    }
  }
});

test('parked vehicles retain independent save slots, accessible doors and room to pull away', () => {
  const fleet = world.course.thirdStreetParking.map(([id,x,z,heading,kind,colour,variant]) =>
    newVehicle(kind,[x,z],heading,{ id: 'park:'+id,colour,variant }));
  assert.equal(new Set(fleet.map(v => v.id)).size, 16);
  for (const parked of fleet) {
    const v = { ...parked };
    assert.equal(readTown({bays:[v]}).bays[0]?.id,v.id);
    assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,v.id);
    const [x,z] = doorPosition(v,'left');
    assert.equal(env.blocked(x,z,.55),false,v.id);
    const clear = (x,z,radius) => {
      for (const other of fleet) if (other !== parked) {
        const {length,width} = vehicleSpec(other);
        const u = x-other.x, w = z-other.z, s = Math.sin(other.heading), c = Math.cos(other.heading);
        assert.ok(Math.abs(u*s-w*c)>length/2+radius || Math.abs(u*c+w*s)>width/2+radius, v.id+' vs '+other.id);
      }
    };
    clear(x,z,.44);
    assert.deepEqual(vehicleStep(v,{},world,1/60).hits,[],v.id);
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)<.001,v.id);
    const throttle = ['park:93004','park:93009','park:93010','park:93011','park:93012'].includes(v.id) ? 1 : -1;
    for (let i=0;i<14;i++) {
      assert.deepEqual(vehicleStep(v,{throttle},world,.1).hits,[],v.id);
      const {length,width} = vehicleSpec(v);
      for (const k of [-1,0,1]) {
        const d = (length-width)*.5*k;
        clear(v.x+d*Math.sin(v.heading),v.z-d*Math.cos(v.heading),width/2);
      }
    }
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)>1.2,v.id);
    assert.equal(v.health,parked.health);
  }
});

test('all seventeen Third, Second, Turner and Clay structures render at both levels of detail', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh, building(id), { lod, ground: (x,z) => world.heightAt(x,z), yardWorld: world });
    assert.deepEqual(result.warnings, [], String(id));
    finite(mesh,id);
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + lod);
  }
});

test('east garden profiles register to single trunks in the grass and retain the measured crowns', () => {
  const gardens = {};
  applyEastGardens(gardens,[0]);
  assert.deepEqual(gardens,{});
  applyEastGardens(gardens,world.course.buildings.map(b => b.id));
  assert.equal(gardens.photoTrees.length,28);
  assert.equal(gardens.mownLawns.length,5);
  const laser = new Set(CORE_CROWN_FITS.map(row => row.slice(0,2).join()));
  const crown = residentialCrownLookup(world.course);
  for (const [x,z] of gardens.treeCrownProfiles) {
    assert.ok(!laser.has([x,z].join()));
    const indices = world.treesNear(x,z,1.35);
    assert.equal(indices.length,1,[x,z].join());
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.ok(!world.buildingAt(x,z));
    const i = indices[0]*5;
    const shape = crown(...world.trees.subarray(i,i+5));
    assert.ok(shape && shape.major >= shape.minor && shape.base < shape.height);
  }
});
