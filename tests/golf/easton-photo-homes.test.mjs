import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { buildWalkways } from '../../public/golf/js/peds.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { eastonPhotoFit, eastonPhotoIds } from '../../public/golf/js/easton-photo-homes.js';
import { polkPhotoFit, polkPhotoIds } from '../../public/golf/js/polk-photo-homes.js';
import { tenthPhotoFit, tenthPhotoIds } from '../../public/golf/js/tenth-photo-homes.js';
import { northmaplePhotoFit, northmaplePhotoIds } from '../../public/golf/js/northmaple-photo-homes.js';
import { EASTON_STREETS, fitEastonBlocks, withEleventhGreen } from '../../public/golf/js/easton-streetscape.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const course = world.course;
const buildings = new Map(course.buildings.map(b => [b.id, b]));
const ground = world.heightAt.bind(world);
const blocks = [[tenthPhotoIds, tenthPhotoFit], [northmaplePhotoIds, northmaplePhotoFit],
  [eastonPhotoIds, eastonPhotoFit], [polkPhotoIds, polkPhotoFit]];
const ids = blocks.flatMap(([ids]) => ids);
const features = (id, kind) => buildings.get(id).fit.features.filter(f => f.kind === kind);

test('the four photo sets apply once on the assembled atlas and keep registered outlines', () => {
  assert.deepEqual(blocks.map(([ids]) => ids.length), [11, 10, 15, 6]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [group, fit] of blocks) for (const id of group) {
    const b = buildings.get(id);
    const ref = b.fit?.streetReference;
    assert.ok(ref?.views?.length && ref.views.every(Number.isInteger), String(id));
    const [x, z] = ref.camera;
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(fit(b), b);
    const bare = { ...b, fit: undefined, style: { roofColour:b.style.roofColour } };
    const reapply = fit(bare);
    assert.equal(reapply.poly, bare.poly);
    assert.equal(reapply.roofParts, bare.roofParts);
    const moved = { ...bare, poly: bare.poly.map(([x, z]) => [x + 500, z]) };
    assert.equal(fit(moved), moved);
  }
  for (const id of [793258512, 2308349, 806299605, 600401235]) assert.equal(buildings.get(id).alignment, 'lidar');
  const again = { ...course, buildings:course.buildings.slice() };
  fitEastonBlocks(again);
  assert.ok(again.buildings.every((b,i) => b === course.buildings[i]));
});

test('individual porches, corner entries, upper windows and utility details match the street views', () => {
  assert.equal(features(793258512,'porch')[0].face, 'right');
  assert.equal(features(2308349,'porch')[0].face, 'left');
  assert.equal(features(885717533,'garage-door').length, 2);
  assert.equal(features(1050281613,'garage-door')[0].face, 'left');
  const detached = buildings.get(951318621);
  assert.equal(detached.kind,'garage');
  assert.equal(detached.roofParts[0].type,'flat');
  assert.equal(detached.fit.parts[0].type,'gable');
  assert.equal(features(detached.id,'garage-door')[0].w,5.55);
  assert.ok(detached.driveway.path.length >= 3);
  assert.equal(features(78180668,'garage-door').length,1);
  assert.ok(buildings.get(78180668).entryWalk.path.length >= 3);
  const blue = buildings.get(1054420933);
  assert.equal(blue.roofParts[0].type,'hip');
  assert.equal(blue.fit.parts[0].type,'gable');
  assert.equal(features(blue.id,'porch')[0].skirt,'lattice');
  assert.deepEqual(features(blue.id,'porch')[0].screen,[.026,.49]);
  const bay = features(blue.id,'garage-door')[0];
  assert.ok(bay.openDepth > 3);
  assert.ok(Math.hypot(...blue.driveway.path.at(-1).map((v,i)=>v - bay.wallAt[i])) < .05);
  assert.equal(features(blue.id,'porch')[0].roof,'gable');
  assert.equal(features(804619519,'dormer')[0].face,'left');
  assert.equal(features(297023477,'board-fence').length,2);
  assert.equal(buildings.get(600401235).fit.streetReference.street, 'Maple Street');
  assert.ok(features(600401235,'window').some(f=>f.style==='arched'));
  assert.equal(features(600401235,'window').filter(f=>f.y<0).length,3);
  assert.ok(features(691228425,'porch').some(p=>p.postBase?.material==='stone'));
});

test('Maple Street transom keeps its shallow crown and projecting trim', () => {
  const house = buildings.get(600401235);
  const window = features(house.id, 'window').find(f => f.style === 'arched');
  const buf = new GeoBuffer();
  const {floor} = buildBuilding(buf, house, {lod:'near', ground, yardWorld:world});
  const crown = floor + window.y + window.h + .23;
  const atHeight = (m, h) => buf.mat.some((v,i) => v === m && Math.abs(buf.pos[i*3+1] - h) < .001);
  assert.ok(atHeight(MAT.GLASS, crown));
  assert.ok(atHeight(MAT.PLAIN, crown + window.casingWidth));
  assert.equal(atHeight(MAT.GLASS, floor + window.y + window.h + window.w/2), false);
});

test('near and far houses retain finite vertices, clear openings and bounded mesh cost', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const buffer = new GeoBuffer(), b = buildings.get(id);
    const r = buildBuilding(buffer, b, { lod, ground, yardWorld:world });
    assert.deepEqual(r.warnings, [], String(id));
    for (const array of [buffer.pos, buffer.nrm, buffer.col, buffer.uv, buffer.mat])
      assert.ok(array.every(Number.isFinite), id + ' ' + lod);
    assert.ok(buffer.idx.every(v => v >= 0 && v < buffer.mat.length));
    assert.ok(r.triangles > 0 && r.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + r.triangles);
    if (lod === 'near' && id === 1054420933) assert.ok(buffer.mat.includes(MAT.LATTICE));
  }
});

test('11th Street green is open and the correction yields to an updated footprint', () => {
  assert.equal(buildings.has(708289095),false);
  assert.equal(world.buildingAt(762,983),null);
  assert.equal(world.streetSurfaceAt(762,983),SURFACE.ROUGH);
  assert.equal(world.streetSurfaceAt(752,995),SURFACE.PATH);
  const changed = { ...course, eleventhGreen:null, buildings:[{
    id:708289095,kind:'house',src:'overture',poly:course.eleventhGreen.map(([x,z])=>[x+1,z]) }] };
  assert.equal(withEleventhGreen(changed),changed);
});

test('Easton walkways register underfoot and carry pedestrian routes outside the pole line', () => {
  const items = planStreets(world, ()=>'town').get('town');
  const paths = buildWalkways(course,world);
  let span = 0;
  for (const r of EASTON_STREETS) {
    for (const [x,z] of r.poles ?? []) {
      // Where the street is wider than on the road map its poles have stepped back on to the verge (roadside-posts.js).
      const pole = items.find(t=>t.type==='pole' && Math.hypot(t.x-x,t.z-z)<2.1);
      assert.ok(pole);
      assert.equal(world.streetSurfaceAt(pole.x,pole.z),SURFACE.ROUGH);
    }
    for (const [,pts] of r.walks ?? []) for(let i=1;i<pts.length;i++) {
      const [x,z] = pts[i], [a,b] = pts[i-1];
      for(let k=1;k<10;k++) assert.equal(world.streetSurfaceAt(x+(a-x)*k/10,z+(b-z)*k/10),SURFACE.PATH);
      span += Math.hypot(x-a,z-b);
    }
  }
  assert.ok(span>650);
  for (const x of [589.3,603.5])
    assert.ok(paths.some(w=>w.kind==='sidewalk' && w.pts.some(([a,z])=>z>1370 && z<1440 && Math.abs(x-a)<.5)));
});
