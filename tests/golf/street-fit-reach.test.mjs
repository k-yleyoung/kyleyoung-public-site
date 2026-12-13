import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStreetFit, streetFitReach } from '../../public/golf/js/neighborhood-photo-fits.js';

// A 10 m square whose nearest corner is 50 m east of the camera at the origin.
const square = [[50, 0], [60, 0], [60, 10], [50, 10]];
const building = kind => ({ id: 1, kind, poly: square, style: {}, fit: {} });
const survey = maxDistance => ({ streetReference: { street: 'Test', camera: [0, 0], views: [1], maxDistance } });

test('street fits keep the 39 m camera reach by default', () => {
  for (const kind of ['house', 'commercial', 'industrial', 'civic', 'church', 'school']) {
    assert.equal(streetFitReach(building(kind), {}), 39);
    const b = building(kind);
    assert.equal(applyStreetFit(b, survey()), b, kind);
  }
});

test('big-lot kinds may opt in to a reach of up to 75 m', () => {
  for (const kind of ['commercial', 'industrial', 'civic', 'church', 'school']) {
    assert.equal(streetFitReach(building(kind), { maxDistance: 75 }), 75);
    const fitted = applyStreetFit(building(kind), survey(55));
    assert.equal(fitted.style.source, 'seen', kind);
    assert.equal(fitted.fit.streetReference.maxDistance, 55);
    // The reach is a limit, not a free pass: a camera beyond it still fails.
    const b = building(kind);
    assert.equal(applyStreetFit(b, survey(45)), b, kind);
  }
});

test('the opt-in is refused above 75 m and for houses and other kinds', () => {
  for (const kind of ['commercial', 'industrial', 'civic', 'church', 'school']) {
    assert.equal(streetFitReach(building(kind), { maxDistance: 80 }), 39);
    const b = building(kind);
    assert.equal(applyStreetFit(b, survey(80)), b, kind);
  }
  for (const kind of ['house', 'garage', 'shed', 'apartments', 'carport', undefined]) {
    assert.equal(streetFitReach(building(kind), { maxDistance: 60 }), 39);
    const b = building(kind);
    assert.equal(applyStreetFit(b, survey(60)), b, String(kind));
  }
  for (const bad of [NaN, Infinity, '60', null, 30]) {
    assert.equal(streetFitReach(building('commercial'), { maxDistance: bad }), 39);
  }
});
