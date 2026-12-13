import test from 'node:test';
import assert from 'node:assert/strict';
import { sooted, StructureLink, BURN_CEILING } from '../../public/golf/js/fire-structure.js';
import { ruinGeometry } from '../../public/golf/js/fire-ruins.js';
import { arcPoint, KIT } from '../../public/golf/js/fire-items.js';
import { windowsFromBuffer } from '../../public/golf/js/fire-windows.js';
import { engineGeometry, BRIGADE } from '../../public/golf/js/fire-response.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';

test('soot darkens a wall colour toward black and leaves bad input usable', () => {
  assert.equal(sooted('#ffffff', 0), '#ffffff');
  const half = parseInt(sooted('#ffffff', 0.5).slice(1, 3), 16);
  assert.ok(half < 160 && half > 120);
  assert.equal(sooted('#c0a080', 1), '#1c1917');
  assert.match(sooted(undefined, 0.3), /^#[0-9a-f]{6}$/);
});

test('without the shared destruction session the fire chars and collapses through the view adapter', () => {
  const calls = [];
  const view = {
    buildingInfo: () => ({ style: { wallColour: '#e0d8c8', trim: '#ffffff', roofColour: '#3a4a50', roof: 'gable' } }),
    setBuilding: (id, o) => calls.push(['set', id, o.style.wallColour, o.style.roof]),
    replaceBuilding: (id, builder) => calls.push(['replace', id, builder().triangles]),
  };
  const link = new StructureLink(view);
  assert.equal(link.shared, false);
  link.burn(7, 0.6);
  const set = calls.find(c => c[0] === 'set');
  assert.ok(set && set[2] !== '#e0d8c8', 'walls retinted with soot');
  link.roofGone(7);
  assert.equal(calls.at(-1)[3], 'flat', 'roof gone: flat and black');
  assert.equal(link.collapse(7), 'rubble');
  assert.deepEqual(calls.at(-1), ['replace', 7, 0], 'the house is emptied for the ruin');
  assert.equal(link.collapsed(7), 'rubble');
  assert.equal(link.collapse(8, { masonry: true }), 'shell', 'masonry stands as a gutted shell');
  assert.ok(BURN_CEILING < 0.85, 'the shared burn stays below the automatic frame collapse, so fire decides the moment');
});

test('the stand-in ruin (destruction session off) keeps a standing chimney on the side the house had it', () => {
  const info = { id: 42, poly: [[0, 0], [10, 0], [10, 8], [0, 8]], floor: 100, eave: 105, ridge: 108, front: 0, style: { chimney: 'brick', chimneySide: 'left' } };
  const { geometry, chimney } = ruinGeometry(info, 'rubble');
  assert.ok(chimney, 'chimney stands');
  assert.ok(chimney[3] > 108, 'above the old ridge');
  assert.ok(geometry.attributes.position.count > 500, 'stubs, beams and ash');
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.min.y >= 99.3, `nothing sunk deep below the slab (${geometry.boundingBox.min.y.toFixed(2)})`);
  const shell = ruinGeometry({ ...info, style: { chimney: 'none' } }, 'shell');
  assert.equal(shell.chimney, null);
  assert.ok(shell.geometry.attributes.position.count < geometry.attributes.position.count, 'a shell leaves its walls to the building');
});

test('a thrown bottle follows a ballistic arc', () => {
  const o = [0, 1.5, 0], v = [0, KIT.throwSpeed * 0.6, -KIT.throwSpeed * 0.8];
  const top = arcPoint(o, v, v[1] / KIT.gravity);
  assert.ok(top[1] > o[1] + 4);
  const land = arcPoint(o, v, 2 * v[1] / KIT.gravity);
  assert.ok(Math.abs(land[1] - o[1]) < 1e-9);
  assert.ok(land[2] < -15 && land[2] > -40, `a throw carries 15-40 m (${land[2].toFixed(1)})`);
});

test('window openings come from the glass of the building geometry, merged per window', () => {
  const buf = new GeoBuffer();
  const grey = [0.5, 0.5, 0.5];
  // A wall facing -z with two windows; the left one in two sashes.
  buf.face([[0, 0, 0], [0, 3, 0], [6, 3, 0], [6, 0, 0]], grey, MAT.SIDING);
  buf.face([[1, 1, -0.05], [1, 1.6, -0.05], [2, 1.6, -0.05], [2, 1, -0.05]], grey, MAT.GLASS);
  buf.face([[1, 1.65, -0.05], [1, 2.2, -0.05], [2, 2.2, -0.05], [2, 1.65, -0.05]], grey, MAT.GLASS);
  buf.face([[4, 1, -0.05], [4, 2.2, -0.05], [5, 2.2, -0.05], [5, 1, -0.05]], grey, MAT.GLASS);
  const wins = windowsFromBuffer(buf);
  assert.equal(wins.length, 2);
  const left = wins.find(w => w.x < 3);
  assert.ok(Math.abs(left.h - 1.2) < 0.01 && Math.abs(left.w - 1) < 0.01);
  assert.ok(Math.abs(left.nz) > 0.99);
});

test('the fire engine is a full-size truck and the brigade keeps its hoses in reach', () => {
  const g = engineGeometry();
  g.computeBoundingBox();
  const b = g.boundingBox;
  assert.ok(b.max.z - b.min.z > 8 && b.max.z - b.min.z < 12, 'about 9-10 m long');
  assert.ok(b.max.y > 2.8 && b.max.y < 4, 'about 3 m tall');
  assert.ok(BRIGADE.hoseReach > BRIGADE.stand, 'firefighters stand inside hose reach');
  assert.ok(BRIGADE.maxEngines >= 1 && BRIGADE.maxEngines <= 4);
});

test('a shot fuel tank catches by calibre and energy: rarely from a .22 or a pellet, more often from a rifle', async () => {
  const { roundEnergy, tankIgnition } = await import('../../public/golf/js/fire-system.js');
  const { WEAPONS } = await import('../../public/golf/js/combat.js');
  const at = (weapon, far = 1) => tankIgnition(roundEnergy({ weapon, damage: WEAPONS[weapon].damage * far }));
  assert.ok(at('rimfire') < 0.06, `.22 ${at('rimfire')}`);
  assert.ok(at('doublebarrel') < at('pistol'));
  assert.ok(at('pistol') < at('revolver') && at('revolver') < at('rifle') && at('rifle') < at('hunting'));
  assert.ok(at('sniper') <= 0.5 && at('hunting') > 0.4);
  assert.ok(at('rifle', 0.5) < at('rifle'), 'a spent round at range carries less');
  assert.ok(tankIgnition(800, 3) > tankIgnition(800, 1), 'a holed, leaking tank catches easier');
  assert.ok(roundEnergy({ weapon: 'smg', cal: '.308' }) > roundEnergy({ weapon: 'smg' }), 'an explicit calibre wins');
});

// Last: binds the session-wide destruction state for the rest of this file.
test('with the shared destruction session the fire burns, chars and collapses through its API, not the view', async () => {
  const { bindDestruction, buildingDamage } = await import('../../public/golf/js/destruct-state.js');
  const { paintedWorld, building, rect } = await import('./vehicle-helpers.mjs');
  const house = { ...building(rect(0, 0, 10, 8), 6, 'fh1'), kind: 'house', style: { wall: 'siding' } };
  const brick = { ...building(rect(20, 0, 30, 8), 6, 'fh2'), kind: 'house', style: { wall: 'brick' } };
  bindDestruction(paintedWorld({ buildings: [house, brick] }));
  const calls = [];
  const link = new StructureLink({ setBuilding: () => calls.push('set'), replaceBuilding: () => calls.push('replace'), buildingInfo: () => ({ style: {} }) });
  assert.equal(link.shared, true);
  link.burn('fh1', 1);
  const d = buildingDamage('fh1');
  assert.ok(d.burn <= BURN_CEILING + 1e-9, `burn held under the automatic collapse (${d.burn})`);
  assert.ok(!d.collapsed, 'still standing until the fire brings it down');
  assert.equal(link.collapse('fh1', { point: [5, 0, 4] }), 'rubble');
  assert.equal(link.collapse('fh2', { masonry: true }), 'shell', 'burnt masonry stays standing as a shell');
  // The collapse is progressive: it finishes as the session (stepped by its view) runs on.
  const state = (await import('../../public/golf/js/destruct-state.js')).destruction();
  for (let t = 0; t < 20; t += 0.1) state.update(0.1);
  assert.equal(link.collapsed('fh1'), 'rubble');
  assert.equal(link.collapsed('fh2'), 'shell');
  assert.deepEqual(calls, [], 'the destruction view owns the meshes: the fire never rebuilds them itself');
});
