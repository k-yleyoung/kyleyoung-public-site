import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildingWear } from '../../public/golf/js/mat-condition.js';
import { buildWaterTowers } from '../../public/golf/js/water-towers.js';
import { HORNETS_TOWER } from '../../public/golf/js/hornets-tower.js';
import { landmarkBusinessIds } from '../../public/golf/js/landmark-business-fronts.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z), all = [...world.course.buildings, ...(world.course.scenicBuildings ?? [])];
const byId = id => all.find(b => b.id === id);
function mesh(id, lod = 'near') {
  const b = byId(id), buf = new GeoBuffer(), heard = [], warn = console.warn;
  assert.ok(b, 'building ' + id);
  console.warn = (...a) => heard.push(a.join(' '));
  try {
    const r = buildBuilding(buf, b, { ground, lod, yardWorld: world });
    assert.deepEqual(heard, [], 'warnings from ' + id);
    assert.ok(buf.pos.every(Number.isFinite), 'finite ' + id);
    return { b, buf, ...r, words: r.signs.map(s => s.text) };
  } finally { console.warn = warn; }
}
const ADDED = [-2112011, -2112012, -2112013, -2112014, -2112015, -2112016, -2112017, -2112018, -2112019];
// Whole campuses drawn as one building: the brief allows a big one 2,500 triangles.
const CAMPUS = new Set([50202561]);

test('every landmark, business and small structure of this survey builds in both detail levels within its budget', () => {
  for (const id of [...landmarkBusinessIds, ...ADDED]) {
    const near = mesh(id), far = mesh(id, 'far');
    assert.ok(near.b.industrialSite?.groups.length, 'site ' + id);
    assert.ok(near.triangles > 0 && near.triangles <= (CAMPUS.has(id) ? 2500 : 1500), `${id} near ${near.triangles}`);
    assert.ok(far.triangles > 0 && far.triangles <= 160, `${id} far ${far.triangles}`);
    assert.equal(far.signs.length, 0);
    assert.ok(near.b.fit.streetReference.views.length, 'photos ' + id);
  }
});

test('no hand-built front carries a house number', () => {
  // 1883, 1888 and 1893 are the dates carved on three Washington Street fronts; 21 belongs to Century 21.
  const allowed = new Set(['1883', '1888', '1893', '21']), found = [];
  for (const b of all) {
    if (!b.industrialSite && !b.washingtonRow && !b.locustRow && !b.civicBlock && !b.cherryBlock && !b.walnutRow && !b.washingtonSouth) continue;
    for (const text of mesh(b.id).words) if (/^\d+$/.test(text) && !allowed.has(text)) found.push(b.id + ':' + text);
  }
  assert.deepEqual(found, []);
});

test('business names follow the newest photo', () => {
  const words = id => mesh(id).words.join(' | ');
  // Oct 2025 (4542): the newspaper is in the 600 block, so its old front in the 500 block (June 2023, 4814) keeps the later tenant.
  assert.match(words(903212549), /Constitution - Tribune/);
  assert.match(words(315952429), /Beltone/);
  assert.match(words(634797243), /Chillicothe Commerce Center/);
  assert.match(words(-2112004), /7th Heaven/);
  assert.match(words(951370401), /Animal Hospital/);
  assert.match(words(647178996), /CODES/);
  assert.match(words(618715458), /CENEX/);
  assert.match(words(-2112011), /COUNTRY LANE/);
  assert.match(words(239772032), /FIELD SCHOOL/);
  assert.match(words(50202561), /MORNINGSIDE/);
  assert.match(words(783359249), /URGENT CARE \| FAMILY MEDICINE/);
  assert.match(words(86595394), /Carr Shoppe LLC/);
  assert.match(words(261980550), /CFM \| MACHINE SHOP/);
  assert.match(words(708492164), /JOHNSTON AUTO BODY/);
  assert.equal(words(992765455), '');
});

test('measured buildings keep their photographed colours: the random wear of ordinary houses does not reach them', () => {
  for (const b of all.filter(b => b.industrialSite)) assert.ok(buildingWear(b) <= .7 && (b.style?.condition != null || buildingWear(b) < .3), String(b.id));
  assert.equal(buildingWear({ id: 1, industrialSite: {}, style: { condition: 'worn' } }), 1 - .32);
  assert.ok(new Set([1, 2, 3, 4, 5, 6].map(id => buildingWear({ id }))).size > 1);
});

test('the youth library shows a blank painted back with one window, and its front door stays put', () => {
  const { b, buf } = mesh(895386089);
  assert.deepEqual(b.door, [185.92, 1375.59, 2.416]);
  assert.equal(b.venue, 'youth library');
  assert.equal(b.fit.streetDetails.length, 2);
  assert.ok(buf.mat.includes(MAT.GLASS));
});

test('the Hornets tower stands on its foot by the school, solid, with both names on the tank', () => {
  const [x, z] = HORNETS_TOWER.center, towers = buildWaterTowers(world), tower = towers.children.find(g => g.name === 'hornets-tower');
  assert.ok(tower && tower.children.length === 2);
  assert.equal(world.buildingAt(x, z)?.id, -2112016);
  const read = side => tower.userData.letters.filter(l => l.side === side).sort((a, b) => a.index - b.index).map(l => l.ch).join('');
  assert.deepEqual([read(0), read(1)], ['CHILLICOTHE', 'HORNETS']);
  let top = -Infinity, wide = 0;
  for (const m of tower.children) { const p = m.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) { top = Math.max(top, p[i + 1]); wide = Math.max(wide, Math.hypot(p[i] - x, p[i + 2] - z)); } }
  assert.ok(Math.abs(top - ground(x, z) - 51.6) < .3 && wide < 9.9, `${top - ground(x, z)} ${wide}`);
});

test('photographed hydrants stand off the road and false roof trees are gone', () => {
  for (const [x, z] of [[-1108.6, 1144.6], [-888.2, 2250.4]]) {
    const p = world.course.surveyedStreetProps.find(p => p.type === 'hydrant' && Math.hypot(p.x - x, p.z - z) < .1);
    assert.ok(p, `hydrant ${x},${z}`);
    assert.equal(world.buildingAt(p.x, p.z), null);
  }
  // Sonic's roof sign, the CODES canopy ends, the Cenex pole sign and the city hall annex roof.
  for (const [x, z] of [[141.5, 3014.5], [244.5, 3614.5], [257.5, 3614.5], [129.5, 3640.5], [110.5, 1570.5]]) assert.equal(world.treesNear(x, z, .3).length, 0, `${x},${z}`);
});

test('St Columban keeps its surveyed fit and gains the pale seamed roof and buttresses of 2347', () => {
  const { b } = mesh(913);
  assert.ok(b.roofParts.length && b.survey);
  assert.equal(b.fit.streetDetails.length, 1);
  assert.ok(b.roofParts.some(p => p.roofColour === '#a39a96'));
});
