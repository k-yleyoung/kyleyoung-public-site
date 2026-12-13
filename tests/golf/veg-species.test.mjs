import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECIES, SPECIES_INDEX, LEAF_CELLS, BARK_STYLES, speciesFor, placeGrid, speciesHints, hintKey } from '../../public/golf/js/veg-species.js';
import { SEASON_PHASE, resolveSeason, seasonState, weatherPhase, phaseForDay, pageSeason } from '../../public/golf/js/veg-season.js';

test('every species has a leaf cell, bark style, seasonal colours and a crown envelope', () => {
  const ids = new Set();
  for (const s of SPECIES) {
    assert.ok(!ids.has(s.id), s.id);
    ids.add(s.id);
    assert.ok(LEAF_CELLS.includes(s.leaf), s.id);
    assert.ok(BARK_STYLES.includes(s.barkStyle), s.id);
    assert.ok(s.autumn.length >= 1 && Number.isInteger(s.summer) && Number.isInteger(s.bark), s.id);
    assert.ok(s.base > 0 && s.base < 0.4 && s.clusters > 50, s.id);
  }
  for (const id of ['silver-maple', 'sugar-maple', 'pin-oak', 'bur-oak', 'american-elm', 'sycamore', 'cottonwood', 'hackberry',
    'green-ash', 'black-walnut', 'honey-locust', 'redbud', 'crabapple', 'red-cedar', 'spruce', 'pine']) assert.ok(SPECIES_INDEX.has(id), id);
  assert.equal(SPECIES[SPECIES_INDEX.get('sycamore')].barkStyle, 'mottled');
  assert.ok(SPECIES[SPECIES_INDEX.get('redbud')].flower);
});

test('species choice is deterministic and follows size, form and place', () => {
  const town = { town: true, water: false };
  for (let id = 0; id < 400; id++) assert.equal(speciesFor(id, 15, 6, false, town), speciesFor(id, 15, 6, false, town));
  const conifers = new Set(), broadleaves = new Set(), small = new Map();
  for (let id = 0; id < 2000; id++) {
    conifers.add(SPECIES[speciesFor(id, 12, 3, true, town)].id);
    broadleaves.add(SPECIES[speciesFor(id, 18, 8, false, town)].id);
    const s = SPECIES[speciesFor(id, 6, 3, false, town)].id;
    small.set(s, (small.get(s) ?? 0) + 1);
  }
  assert.ok([...conifers].every(id => SPECIES[SPECIES_INDEX.get(id)].conifer));
  assert.ok([...broadleaves].every(id => !SPECIES[SPECIES_INDEX.get(id)].conifer));
  assert.ok(broadleaves.size >= 8, `${broadleaves.size} street tree species`);
  assert.ok(!broadleaves.has('redbud') && !broadleaves.has('crabapple'), 'no 18 m ornamentals');
  assert.ok((small.get('redbud') ?? 0) > 200 && (small.get('crabapple') ?? 0) > 200, 'yard ornamentals in town');
  // Slim short evergreens are red cedars or spruce.
  for (let id = 0; id < 200; id++) assert.ok(['red-cedar', 'spruce'].includes(SPECIES[speciesFor(id, 6, 1, true, town)].id));
  // A street record can name the species.
  assert.equal(SPECIES[speciesFor(7, 20, 9, false, town, null, 'sycamore')].id, 'sycamore');
});

test('place grid finds town blocks and water, and hints key on the trunk position', () => {
  const course = {
    buildings: Array.from({ length: 6 }, (_, i) => ({ poly: [[10 + i * 5, 10]] })),
    water: [{ poly: [[300, 300], [340, 300], [340, 340], [300, 340]] }],
    treeSpecies: [[12.25, 40.5, 'bur-oak']],
    features: { sycamore: [[90, 91]] },
  };
  const place = placeGrid(course, { minX: 0, minZ: 0, maxX: 512, maxZ: 512 });
  assert.equal(place(20, 20).town, true);
  assert.equal(place(450, 20).town, false);
  assert.equal(place(300, 320).water, true);
  const hints = speciesHints(course);
  assert.equal(hints.get(hintKey(12.25, 40.5)), 'bur-oak');
  assert.equal(hints.get(hintKey(90, 91)), 'sycamore');
});

test('the calendar runs from redbud bloom through bare winter, and snow pulls it to winter', () => {
  assert.equal(resolveSeason(null), SEASON_PHASE.summer);
  assert.equal(resolveSeason('fall'), SEASON_PHASE.autumn);
  assert.equal(resolveSeason('2.5'), 2.5);
  assert.equal(pageSeason('?season=winter'), SEASON_PHASE.winter);
  assert.equal(pageSeason(''), SEASON_PHASE.summer);
  const spring = seasonState(SEASON_PHASE.spring), summer = seasonState(SEASON_PHASE.summer);
  const autumn = seasonState(SEASON_PHASE.autumn), winter = seasonState(SEASON_PHASE.winter);
  assert.ok(spring.bloom > 0.5 && spring.leaf < 0.6 && spring.fresh > 0);
  assert.ok(summer.leaf === 1 && summer.turn === 0 && summer.crop > 0.9);
  assert.ok(autumn.turn > 0.6 && autumn.leaf > 0.5);
  assert.ok(winter.leaf === 0 && winter.grass < 0.4 && winter.crop === 0);
  // Early trees turn before late ones.
  assert.ok(seasonState(2.3, 0).turn > seasonState(2.3, 1).turn);
  assert.ok(Math.abs(weatherPhase(SEASON_PHASE.summer, 1) - SEASON_PHASE.winter) < 1e-9);
  assert.equal(weatherPhase(SEASON_PHASE.summer, 0), SEASON_PHASE.summer);
  assert.ok(Math.abs(phaseForDay(172) - 1) < 1e-9 && Math.abs(phaseForDay(90)) < 1e-9);
});
