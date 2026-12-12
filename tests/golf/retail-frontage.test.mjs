import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadWorld } from '../../public/golf/js/world.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { isSupercenter, withSupercenterSite } from '../../public/golf/js/retail-frontage.js';
import { canEnter, exteriorAccess, interiorEnv, INTERIOR, layoutFor } from '../../public/golf/js/interiors.js';
import { buildInterior } from '../../public/golf/js/interior-view.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { townStations, venueKey } from '../../public/golf/js/town-stations.js';
import { collectPickup } from '../../public/golf/js/town-supercenter.js';
import { VENUES } from '../../public/golf/js/town-progress.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(data.href, null, async url => new Response(await readFile(new URL(url))), GREEN_HILLS, DOWNTOWN);
const { course } = world;
const store = course.buildings.find(isSupercenter);

test('The Graves Street entrance has its own guide destination and an unobstructed path', () => {
  assert.equal(venueKey(store), 'walmart');
  assert.equal(VENUES.walmart.name, store.name);
  assert.equal(venueKey(course.buildings.find(b => b.venue === 'grocery')), 'market');
  assert.ok(canEnter(world,store));
  assert.deepEqual(exteriorAccess(store,worldEnv(world)).slice(0,2), store.door.slice(0,2));
  assert.equal(world.surfaceAt(...store.door), SURFACE.PATH);
  assert.equal(world.surfaceAt(-17,3573), SURFACE.ROAD);
  assert.equal(world.surfaceAt(-106,3686), SURFACE.ROAD);
  for (const z of [3573.81,3630.72]) assert.deepEqual(world.treesNear(-38.5,z,5), []);
  assert.equal(withSupercenterSite(course), course);
  const plain = { buildings: [{...store, id: 0}] };
  assert.equal(withSupercenterSite(plain), plain);
});

test('The storefront retains both measured entries and replaces the detailed roof at distance', () => {
  for (const lod of ['near','far']) {
    const buf = new GeoBuffer();
    const result = buildBuilding(buf,store,{lod, ground: world.terrainHeightAt.bind(world)});
    assert.ok(buf.pos.every(Number.isFinite) && buf.mat.every(Number.isFinite));
    assert.equal(result.triangles,buf.triangles);
    assert.deepEqual(result.warnings,[]);
    assert.ok(result.bounds[4] > 227 && result.bounds[4] < 230);
    if (lod === 'far') {
      assert.ok(buf.triangles < 120);
      assert.equal(result.signs.length,0);
      continue;
    }
    assert.ok(buf.triangles < 6000);
    for (const material of [MAT.MEMBRANE,MAT.LOUVER,MAT.GLASS,MAT.STREET_LAMP]) assert.ok(buf.mat.includes(material));
    for (const text of ['Walmart','Grocery','Home & Pharmacy','Pickup','Auto Care']) {
      const [a,b] = result.signs.find(s=>s.text===text).corners;
      assert.ok(text === 'Auto Care' ? a[0] < b[0] : a[2] > b[2]);
    }
  }
});

test('The paved Supercenter lot and Fast Lane fixtures are batched, with no duplicate lots', () => {
  const items = planStreets(world,()=>0).get(0);
  const site = course.features.supercenterLot;
  assert.equal(items.filter(i=>i.type==='supercenter-lot').length,1);
  const lamps = site.filter(i=>i.form==='lot');
  assert.equal(lamps.length,5);
  const parked = course.parked.filter(([x,z])=>x >= -28 && x <= 65 && z >= 3545 && z <= 3683);
  assert.equal(parked.length,30);
  for (const [x,z] of parked) {
    assert.equal(world.surfaceAt(x,z),SURFACE.ROAD);
    assert.ok(lamps.every(p=>Math.hypot(p.x-x,p.z-z)>3));
  }
  const lot = new GeoBuffer();
  const signs = buildStreetItems(lot,world,site);
  assert.equal(signs.filter(s=>s.text==='Carts').length,3);
  assert.ok(lot.pos.every(Number.isFinite) && lot.triangles < 13000);
  for (const material of [MAT.PARKING_PAINT,MAT.ASPHALT,MAT.WALK_SLAB,MAT.STREET_LAMP]) assert.ok(lot.mat.includes(material));
  const alley = new GeoBuffer();
  const boards = buildStreetItems(alley,world,items.filter(i=>i.type==='grand-drive-frontage'));
  assert.equal(boards.filter(s=>s.drawLettering).length,2);
  assert.ok(alley.mat.includes(MAT.LOUVER) && alley.mat.includes(MAT.GLOBE_LAMP));
});

test('The three departments and pickup register can all be reached from the actual store entrance', () => {
  const layout = layoutFor(store,store.id);
  const env = interiorEnv(layout);
  const stations = townStations(store,layout,env);
  assert.equal(layout.props.filter(p=>p.checkout).length,6);
  assert.equal(layout.props.filter(p=>p.aisle).length,8);
  assert.equal(stations.length,4);
  const remaining = new Set(stations);
  const queue = [[0,0]], seen = new Set(['0,0']);
  for (let i = 0; i < queue.length && remaining.size; i++) {
    const [a,b] = queue[i];
    const x = layout.entry[0]+a*.25, z = layout.entry[1]+b*.25;
    for (const s of remaining) if (Math.hypot(s.x-x,s.z-z)<.32) remaining.delete(s);
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const k = [a+dx,b+dz];
      if (seen.has(k.join()) || Math.abs(x)>16 || Math.abs(z)>11) continue;
      seen.add(k.join());
      if (!env.blocked(x+dx*.25,z+dz*.25,INTERIOR.avatarRadius)) queue.push(k);
    }
  }
  assert.equal(remaining.size,0);
  const game = {b:store,stations};
  assert.equal(collectPickup(game,'checkout').complete,false);
  for (const id of ['chilled','bakery','bakery','floral']) assert.equal(collectPickup(game,id).complete,false);
  assert.equal(collectPickup(game,'checkout').complete,true);
  assert.equal(collectPickup(game,'checkout').complete,false);
  assert.equal(collectPickup({...game,b:{venue:'grocery'}},'bakery'),null);
  const model = buildInterior(layout);
  assert.ok(model.children.length < 8);
  model.traverse(o => {
    if (!o.geometry) return;
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    o.geometry.dispose();
    o.material.dispose();
  });
});
