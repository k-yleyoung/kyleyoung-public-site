import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const { fitStreetViewBlocks, STREET_VIEW_PASSES } = await import('../../public/golf/js/street-view-blocks.js');

const atlas = buildings => ({ origin: { e: 452450, n: 4406715 }, outerSouthAtlas: {}, buildings });
const tag = (id, label) => ({
  name: label,
  fit: b => b.id === id ? { ...b, style: { ...b.style, source: 'seen' }, fit: { streetReference: { street: label } } } : b,
});

test('every Street View pass has a name and a pure fit for unrelated buildings', () => {
  assert.ok(STREET_VIEW_PASSES.length >= 6);
  for (const pass of STREET_VIEW_PASSES) {
    assert.equal(typeof pass.name, 'string');
    assert.equal(typeof pass.fit, 'function');
    const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
    assert.equal(pass.fit(stranger), stranger, pass.name);
  }
});

test('the first pass to change a building wins and later passes see the result only once', () => {
  const calls = [];
  const first = tag(1, 'first');
  const second = { ...tag(1, 'second'), finish: course => calls.push(course.buildings.length) };
  const course = atlas([{ id: 1, kind: 'house' }, { id: 2, kind: 'house' }]);
  fitStreetViewBlocks(course, [first, second]);
  assert.equal(course.buildings[0].fit.streetReference.street, 'first');
  assert.equal(course.buildings[1].fit, undefined);
  assert.deepEqual(calls, [2]);
});

test('earlier photo fits and other maps are left alone', () => {
  const seen = { id: 1, kind: 'house', style: { source: 'seen' } };
  const referenced = { id: 2, kind: 'house', fit: { streetReference: { street: 'Woodward Street' } } };
  const course = atlas([seen, referenced]);
  fitStreetViewBlocks(course, [tag(1, 'x'), tag(2, 'y')]);
  assert.equal(course.buildings[0], seen);
  assert.equal(course.buildings[1], referenced);

  const elsewhere = { origin: { e: 1, n: 2 }, outerSouthAtlas: {}, buildings: [{ id: 1, kind: 'house' }] };
  const before = elsewhere.buildings[0];
  fitStreetViewBlocks(elsewhere, [tag(1, 'x')]);
  assert.equal(elsewhere.buildings[0], before);
  const raw = { origin: { e: 452450, n: 4406715 }, buildings: [{ id: 1, kind: 'house' }] };
  fitStreetViewBlocks(raw, [tag(1, 'x')]);
  assert.equal(raw.buildings[0].fit, undefined);
});
