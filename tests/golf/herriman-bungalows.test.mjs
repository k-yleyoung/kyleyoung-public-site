import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { applyHerrimanBungalowFit, herrimanBungalowIds, herrimanTrailer } from '../../public/golf/js/herriman-bungalows.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld('/d/',null,async path => new Response(await readFile(new URL(path.slice(3),data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id,kind) => building(id).fit.features.filter(f => f.kind === kind);

test('Herriman east of Martin fits only the seven matched structures and honours survey guards', () => {
  assert.deepEqual(herrimanBungalowIds,[363929615,713129613,810003102,171197561,640794988,1042226868,810003098]);
  for (const id of herrimanBungalowIds) {
    const b = building(id);
    const source = { id,kind:b.kind,poly:b.poly,roofParts:b.roofParts,driveway:{path:[]},entryWalk:{path:[]} };
    const fit = applyHerrimanBungalowFit(source);
    assert.deepEqual(fit.fit,b.fit);
    for (const key of ['poly','roofParts','driveway','entryWalk']) assert.equal(fit[key],source[key]);
    for (const item of [b,{...source,id:282559732},{...source,kind:'commercial'},{...source,fit:{}},
      {...source,style:{source:'seen'}},{...source,poly:[[0,0],[0,1],[1,0]]}]) {
      assert.equal(applyHerrimanBungalowFit(item),item);
    }
  }
});

test('two old garage footprints become mobile homes at the original site only, with current collision boundaries', () => {
  for (const [id,corner] of [[640794988,[760.31,1999.83]],[1042226868,[793.49,2002.58]]]) {
    const raw = { id,kind:'garage',poly:[corner,[0,0],[0,1],[1,1]] };
    assert.deepEqual(herrimanTrailer(raw).poly,building(id).poly);
    for (const issue of [{kind:'house'},{venue:{}},{fit:{}},{door:{}},{workshop:true},{style:{source:'seen'}},{poly:[[1,0]]}]) {
      assert.equal(herrimanTrailer({...raw,...issue}),null);
    }
    assert.equal(building(id).style.form,'mobile');
    assert.equal(features(id,'door')[0].floorOffset,.6);
    assert.equal(features(id,'porch')[0].floorOffset,.6);
  }
  for (const [x,z,id] of [[757,2012,640794988],[792,2007,1042226868],[773.37,1954.24,810003102],[785,2003.3,810003098]]) {
    assert.equal(world.buildingAt(x,z)?.id,id);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.BUILDING);
  }
  assert.ok(!world.buildingAt(759.8,2003.3));
  assert.equal(world.streetSurfaceAt(759.8,2003.3),SURFACE.ROUGH);
});

test('reverse angles distinguish the brick-pier porches, three pairs of windows and side decks', () => {
  for (const id of [363929615,713129613]) {
    assert.equal(features(id,'porch')[0].postBase.material,'brick');
    assert.equal(building(id).fit.parts.length,2);
  }
  assert.equal(features(810003102,'garage-door').length,2);
  assert.equal(features(171197561,'window').filter(f => f.face === 'front' && f.panes[0] === 2).length,3);
  assert.equal(features(171197561,'door')[0].face,'right');
  assert.equal(features(640794988,'board-fence').length,2);
  assert.deepEqual(building(282559732).fit.blankFaces,['front']);
  assert.equal(features(282559732,'window').filter(f => f.face === 'right' && f.shutters).length,3);
  assert.ok(features(282559732,'porch').some(f => f.face === 'left' && f.skirt === 'lattice'));
});

test('Herriman walks and drives reach their connections without crossing walls or trunks', () => {
  // The gravel drive reaches the road. View 3096 shows a separate short
  // concrete path from the porch to the sidewalk, with grass beyond.
  const west = building(363929615);
  assert.ok(west.fit.streetReference.views.includes(3096));
  assert.equal(west.entryWalk?.material,'concrete');
  const [joinX,joinZ] = west.entryWalk.path[0];
  assert.ok(Math.hypot(joinX-740.8,joinZ-1981.27) < .02);
  assert.deepEqual(west.entryWalk.path.at(-1),[740.83,1980.09]);
  assert.equal(world.streetSurfaceAt(740.82,1980.42),SURFACE.PATH);
  for (const x of [739.7,740.8,741.9]) assert.equal(world.streetSurfaceAt(x,1981.27),SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(740.8,1983.2),SURFACE.ROUGH);
  assert.equal(world.streetSurfaceAt(740.8,1986.2),SURFACE.ROAD);
  let count = 0;
  for (const id of herrimanBungalowIds) for (const [type,spec,min] of buildingPavements(building(id))) {
    count++;
    const [[x,z],[a,c]] = spec.path;
    const k = .5/Math.hypot(x-a,z-c);
    // The side entry of the south ranch joins the gravel drive.
    const toPath = (id === 171197561 || id === 363929615) && type === 'entry-walk';
    assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),toPath ? SURFACE.PATH : SURFACE.ROAD,String(id));
    const stations = pavementStations(spec,min);
    assert.ok(stations.length > 1);
    for (const [i,p] of stations.entries()) {
      const label = [id,p.x,p.z].join();
      for (const edge of [-.5,0,.5]) assert.ok(!world.buildingAt(p.x+edge*p.nx*p.width,p.z+edge*p.nz*p.width),label);
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,label);
      if (i && i < stations.length-1) assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),label);
    }
  }
  assert.equal(count,9); // two of them traced from the air by the paving survey
  for (const [x,z] of [[751.5,1973.5],[759.5,1976.5],[764.5,1979.5],[782.5,2000.5],[819.5,2012.5]]) {
    assert.ok(CORE_CROWN_FITS.some(([a,b]) => x === a && z === b));
    assert.equal(world.treesNear(x,z,.1).length,1);
  }
  // The newest photos show sky where the scan had a crown here (dec21b-trees.js).
  assert.equal(world.treesNear(782.5,1979.5,.1).length,0);
  for (const [x,z] of [[764.83,2004.31],[817.54,2007.52]]) {
    assert.equal(world.treesNear(x,z,.1).length,1);
    assert.ok(!world.buildingAt(x,z));
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
});

test('all eight Herriman builds keep finite geometry and bounded near and far triangle costs', () => {
  for (const id of [...herrimanBungalowIds,282559732]) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const b = building(id);
    assert.ok(b.fit.streetReference.views.some(v => v >= 3087 && v <= 3105));
    const result = buildBuilding(mesh,b,{lod,ground:(x,z) => world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 40),String(id));
    assert.ok(mesh.pos.every(Number.isFinite));
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
  }
});
