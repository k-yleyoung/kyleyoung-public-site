import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { planSurveyedYards, surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const church = world.course.buildings.find(b => b.id === 293071901);
const units = [];
planSurveyedYards([church], item => {
  if (item.feature.kind === 'yard-ac') units.push(item);
});

test('both Ryan condensers block their pads and leave the route past the entrance clear', () => {
  const env = worldEnv(world);
  assert.equal(units.length,2);
  for (const { x,z,feature,type } of units) {
    assert.equal(type,'surveyed-yard');
    assert.deepEqual(feature.c,[x,z]);
    assert.equal(env.blocked(x,z,.22),true);
    assert.equal(env.blocked(x+.51,z+.51,.02),true);
    assert.equal(env.blocked(x+.85,z,.22),false);
    assert.equal(env.blocked(x,z+.87,.22),false);
  }
  for (let x=610.25;x<=612;x+=.15) assert.equal(env.blocked(x,2184.6,.24),false);
});

test('each louvered cabinet and grille stays on the level pad on a sloping lot', () => {
  const slope = { heightAt:(x,z) => 2 + x*.12 - z*.07 };
  for (const item of units) {
    const { x,z,feature } = item;
    const [solid] = surveyedYardSolids({id:church.id, fit:{features:[feature]}});
    const mesh = new GeoBuffer();
    buildStreetItems(mesh,slope,[item]);
    assert.ok(mesh.triangles > 160 && mesh.triangles < 320);
    assert.ok(mesh.idx.every(i => i>=0 && i<mesh.mat.length));
    for (const key of ['pos','nrm','col','mat','uv']) assert.ok(mesh[key].every(Number.isFinite));
    for (const material of [MAT.CONCRETE,MAT.METAL,MAT.PLAIN]) assert.ok(mesh.mat.includes(material));
    const highest = Math.max(...solid.poly.map(p => slope.heightAt(...p)));
    const slab = [], top = [];
    for (let i=0;i<mesh.mat.length;i++) {
      const [u,h,v] = mesh.pos.slice(i*3,i*3+3);
      assert.ok(Math.max(Math.abs(x-u),Math.abs(z-v)) < .561);
      if (mesh.mat[i] === MAT.CONCRETE) slab.push([u,h,v]);
      if (h>highest+1.095) top.push(h);
    }
    const level = Math.max(...slab.map(p => p[1]));
    assert.ok(level>highest+.175);
    for (const [u,v] of solid.poly) assert.ok(slab.some(([a,h,b]) => a===u && b===v && h===level));
    assert.ok(top.length > 60 && Math.max(...top)-Math.min(...top) < .04);
  }
});

test('malformed condenser coordinates never create a solid or streamed item', () => {
  const features = [null, [1], [NaN,2180], [609,Infinity]].map(c => ({kind:'yard-ac',c}));
  const building = { id:1,fit:{features} };
  assert.deepEqual(surveyedYardSolids(building),[]);
  planSurveyedYards([building],() => assert.fail('invalid condenser'));
});
