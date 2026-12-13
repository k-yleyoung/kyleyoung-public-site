import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, ShaderLib, Vector3 } from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { CityAtlas } from '../../public/golf/js/city-atlas.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { canEnter, exteriorAccess, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { SERVICE_VENUES } from '../../public/golf/js/service-venues.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildSurveyedPavement, planSurveyedPavement } from '../../public/golf/js/surveyed-pavement.js';
import { townStations } from '../../public/golf/js/town-stations.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN);
const surveyed = await disk(new URL('downtown/area.json', root)).then(r => r.json());
const ground = world.heightAt.bind(world);

test('all six venues preserve their surveyed outlines and roofs, with clear ways in and searchable atlas entries', () => {
  const doors = {};
  const outside = worldEnv(world);
  for (const [key, venue] of Object.entries(SERVICE_VENUES)) {
    const b = world.course.buildings.find(row => row.id === venue.building);
    const raw = surveyed.buildings.find(row => row.id === venue.building);
    assert.equal(b.serviceVenue, key);
    assert.deepEqual(b.poly, raw.poly, key);
    assert.deepEqual(b.roofParts, raw.roofParts, key);
    assert.equal(b.ridge, raw.ridge, key);
    assert.ok(canEnter(world, b), key);
    const entry = exteriorAccess(b, outside);
    assert.ok(entry && !outside.waterAt(...entry), key);
    const [x, z] = entry;
    doors[key] = { x, z };
    const near = buildBuilding(new GeoBuffer(), b, { ground, lod: 'near' });
    const far = buildBuilding(new GeoBuffer(), b, { ground, lod: 'far' });
    assert.deepEqual(near.warnings, [], key);
    assert.deepEqual(far.warnings, [], key);
    assert.equal(near.signs[0]?.text, venue.sign, key);
    const sign = near.signs[0].corners;
    const [a, c] = sign;
    assert.ok((a[2] - c[2]) * Math.sin(entry[2]) - (c[0] - a[0]) * Math.cos(entry[2]) > 0, key);
    assert.ok(far.triangles < near.triangles && near.triangles < 2200, key);
  }
  const atlas = new CityAtlas({ doors, r: { course: world.course } });
  for (const [key, venue] of Object.entries(SERVICE_VENUES)) {
    const place = atlas.place(key);
    assert.equal(place.name, venue.name);
    assert.match(place.note, new RegExp(venue.address));
    assert.deepEqual(place.pos, [doors[key].x, doors[key].z]);
  }
});

test('restaurant counters and CODES displays are real navigable rooms with bounded meshes', () => {
  for (const [key, venue] of Object.entries(SERVICE_VENUES)) {
    const b = world.course.buildings.find(row => row.id === venue.building);
    const layout = layoutFor(b, b.id), env = interiorEnv(layout);
    const stations = townStations(b, layout, env);
    assert.deepEqual(layout.rooms.map(room => room.name), [venue.room]);
    assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
    assert.equal(env.blocked(layout.entry[0], layout.entry[1], 0.3), false, key);
    assert.ok(stations.length && stations.every(s => s.id === 'service-counter'), key);
    for (const station of stations) assert.equal(env.blocked(station.x, station.z, 0.3), false, key);
    for (const fixture of venue.food ? ['kitchen line', 'pickup shelf'] : ['display island', 'display millwork'])
      assert.ok(layout.props.some(p => p.kind === fixture), key + ' ' + fixture);
    const view = buildInterior(layout);
    try {
      const room = view.getObjectByName('interior-lit');
      const geometry = room.geometry;
      const ceiling = view.getObjectByName('Public room ceilings and lights');
      assert.ok(geometry.attributes.position.count > 1000 && geometry.attributes.position.count < 20_000, key);
      assert.ok(geometry.attributes.position.array.every(Number.isFinite), key);
      assert.ok(ceiling.geometry.attributes.position.count > 300, key);
      const shader = { vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader, uniforms: {} };
      room.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.uServiceFloor.value.x, Number(key === 'pizzaHut'));
      assert.match(shader.vertexShader, /vServiceFloor = vec3/);
      assert.match(shader.fragmentShader, /seams\.x \* seams\.y/);
      assert.ok(view.children.length <= 3, key);
    } finally { disposeInterior(view); }
  }
});

test('trace geometry and driving agree at all six venues, leaving the observed grass islands uncovered', () => {
  const sites = {
    codes: [[271, 3596], [235, 3611]],
    sonic: [[179, 2991], [182, 3009]],
    pizzaHut: [[143, 2956], [150, 2942]],
    tacoBell: [[304, 3744], [325, 3725]],
    burgerKing: [[453, 3751], [476, 3734]],
    mcdonalds: [[167, 3892], [153, 3900]],
  };
  const pads = new Map(), triangles = new Map();
  const paint = [];
  planSurveyedPavement(world.course, item => {
    const site = item.venueLot;
    if (!site) return;
    const buf = new GeoBuffer();
    buildSurveyedPavement(buf, world, item);
    assert.ok(buf.triangles > 0);
    triangles.set(site, (triangles.get(site) ?? 0) + buf.triangles);
    if (item.material === 'stall-paint') paint.push(site);
    if (!item.driveable) return;
    if (!pads.has(site)) pads.set(site, []);
    pads.get(site).push(buf);
  });
  assert.equal(paint.length, 77);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 12);
  for (const [key, [paved, grass]] of Object.entries(sites)) {
    assert.ok(triangles.get(key) < 4500, key);
    assert.ok([SURFACE.PATH, SURFACE.ROAD].includes(world.streetSurfaceAt(...paved)), key);
    assert.equal(world.streetSurfaceAt(...grass), SURFACE.ROUGH, key);
    const geometry = GeoBuffer.merge(pads.get(key)).toGeometry();
    const mesh = new Mesh(geometry, material);
    ray.ray.origin.set(paved[0], ground(...paved) + 6, paved[1]);
    assert.ok(ray.intersectObject(mesh).length, key);
    ray.ray.origin.set(grass[0], ground(...grass) + 6, grass[1]);
    assert.equal(ray.intersectObject(mesh).length, 0, key);
    geometry.dispose();
  }
  material.dispose();
});

test('Sonic carhop roof is unchanged and its modeled supports leave the aisles traversable', () => {
  const canopy = world.course.buildings.find(b => b.id === 130922980);
  const original = surveyed.buildings.find(b => b.id === canopy.id);
  assert.deepEqual(canopy.poly, original.poly);
  assert.deepEqual(canopy.roofParts, original.roofParts);
  assert.equal(canopy.coverPosts.length, 7);
  assert.equal(canopy.coverSolids.length, 7);
  const env = worldEnv(world);
  for (const post of canopy.coverPosts) assert.equal(env.blocked(...post, .30), true);
  assert.equal(env.blocked(148, 3001.4, .30), false);
  const mesh = new GeoBuffer();
  const fitted = buildBuilding(mesh, canopy, { lod: 'near', ground });
  assert.deepEqual(fitted.warnings, []);
  assert.ok(fitted.triangles > buildBuilding(new GeoBuffer(), original, { lod: 'near', ground }).triangles);
});

test('a food order charges the listed local price only while the counter is available', async () => {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const wallet = new LocalWallet(storage, work => work());
  const buy = { type: 'venue-food', id: 'taco-combo', venue: 'tacoBell' };
  assert.deepEqual(await wallet.updateTown(buy, () => false), { status: 'unavailable', delta: 0 });
  assert.deepEqual(await wallet.updateTown({ ...buy, venue: 'codes' }), { status: 'unavailable', delta: 0 });
  assert.deepEqual(await wallet.updateTown({ ...buy, venue: 'mcdonalds' }), { status: 'unavailable', delta: 0 });
  assert.deepEqual(await wallet.updateTown({ ...buy, price: 0 }), { status: 'served', delta: -7 });
  assert.equal(new LocalWallet(storage).cash, 93);
  for (let i = 0; i < 13; i++) await wallet.updateTown(buy);
  assert.equal(wallet.cash, 2);
  assert.deepEqual(await wallet.updateTown(buy), { status: 'insufficient', delta: 0 });
  assert.equal(wallet.cash, 2);
});
