import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildingWear } from '../../public/golf/js/mat-condition.js';
import { buildWaterTowers } from '../../public/golf/js/water-towers.js';
import { HORNETS_TOWER } from '../../public/golf/js/hornets-tower.js';
import { landmarkBusinessIds } from '../../public/golf/js/landmark-business-fronts.js';
import { GRAIN_YARDS } from '../../public/golf/js/grain-yards.js';
import { HALL_RETURNS } from '../../public/golf/js/photo-halls.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z), all = [...world.course.buildings, ...(world.course.scenicBuildings ?? [])];
const byId = id => all.find(b => b.id === id);
function mesh(id, lod = 'near') {
  const b = byId(id), buf = new GeoBuffer();
  assert.ok(b, 'building ' + id);
  const r = buildBuilding(buf, b, { ground, lod, yardWorld: world });
  assert.deepEqual(r.warnings, [], 'warnings from ' + id);
  assert.ok(buf.pos.every(Number.isFinite), 'finite ' + id);
  return { b, buf, ...r, words: r.signs.map(s => s.text) };
}
const ADDED = [-2112011, -2112012, -2112013, -2112014, -2112015, -2112016, -2112017, -2112018, -2112019, -2112020, -2112021, -2112513, -2112514, -2112515, -2112516, -2112517, -2112518, -2112519, -2112520, -2112521, -2112522, -2112523, ...GRAIN_YARDS.map(r => r.id)];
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
  // 1883, 1888 and 1893 are the dates carved on three Washington Street fronts, 1887 the one on the First National
  // Bank's tablet (2174); 21 belongs to Century 21.
  // The drive-through bank's lanes are signed 1 and 2 (1122).
  const allowed = new Set(['1883', '1887', '1888', '1893', '21']), lanes = new Set(['725218698:1', '725218698:2']), found = [];
  for (const b of all) {
    if (!b.industrialSite && !b.washingtonRow && !b.locustRow && !b.civicBlock && !b.cherryBlock && !b.walnutRow && !b.washingtonSouth) continue;
    for (const text of mesh(b.id).words) if (/^\d+$/.test(text) && !allowed.has(text) && !lanes.has(b.id + ':' + text)) found.push(b.id + ':' + text);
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
  assert.match(words(811173359), /Foodservice & Retail/);
  assert.match(words(-2112020), /LINEUP!.*FATHER AND SON.*CHUCK'S/);
  assert.match(words(-2112021), /CENTURY 21/);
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
  // Sonic's roof sign, the CODES canopy ends, the Cenex pole sign, the city hall annex roof, the youth library's back and the old gym's corner.
  for (const [x, z] of [[141.5, 3014.5], [244.5, 3614.5], [257.5, 3614.5], [129.5, 3640.5], [110.5, 1570.5], [207.5, 1408.5], [216.5, 1404.5], [-795.5, 1546.5]]) assert.equal(world.treesNear(x, z, .3).length, 0, `${x},${z}`);
});

test('St Columban keeps its surveyed fit and gains the pale seamed roof and buttresses of 2347', () => {
  const { b } = mesh(913);
  assert.ok(b.roofParts.length && b.survey);
  assert.equal(b.fit.streetDetails.length, 1);
  assert.ok(b.roofParts.some(p => p.roofColour === '#a39a96'));
});

test('the medical centre lawn is open and the building behind it is one cream storey', () => {
  for (const [id, x, z] of [[106, 311, -858.5], [115, 310.5, -844], [123, 309.5, -823], [130, 324.4, -802.7]]) {
    assert.equal(byId(id), undefined, String(id));
    assert.equal(world.buildingAt(x, z), null, String(id));
  }
  const { bounds } = mesh(116);
  assert.ok(bounds[4] - ground(350, -842) < 5.2);
});

test('every changed building that could be entered still can, from open ground', async () => {
  const { canEnter, exteriorAccess } = await import('../../public/golf/js/interiors.js'), { worldEnv } = await import('../../public/golf/js/avatar.js'), env = worldEnv(world);
  for (const id of [922874852, 818711154, 647178996, 485216769, 6309284, 1002702879, 133910660, 235620253, 817, 895386089, -2112004, 618715458, 816, 746, 564517815, 1036534371, 104326408, 992765455, 389998617, 267618305, 849606175]) {
    assert.ok(canEnter(world, byId(id)), 'enter ' + id);
    assert.ok(exteriorAccess(byId(id), env), 'way out of ' + id);
  }
});

test('no tree stands where the survey took the feed mill, the gym, the bins or a hall for a crown', () => {
  // The trees really planted, not the list of what should go: a wrong kind or radius in that list leaves the tree standing.
  const planted = new Set();
  for (let i = 0; i < world.trees.length; i += 5) planted.add(world.trees[i] + ',' + world.trees[i + 1]);
  const steel = [[923.5, 2470.5], [-743.5, 1533.5], [-743.5, 1527.5], [972.5, 3300.5], [965.5, 3312.5], ...HALL_RETURNS.flatMap(([, , rows]) => rows)];
  assert.deepEqual(steel.filter(([x, z]) => planted.has(x + ',' + z)), []);
});
