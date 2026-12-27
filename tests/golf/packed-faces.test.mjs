// On phones the faces of photographed buildings are kept as rows of numbers (packed-faces.js) and draw the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { packBuildingFaces } from '../../public/golf/js/packed-faces.js';
import { drawStreetGroups } from '../../public/golf/js/industrial-road.js';

const x = 1843.27, z = -2911.64; // out at the edge of town, where a coordinate has the fewest digits to spare
const make = () => {
  const red = [.5, .1, .1];
  const shared = { faces: [[[[x, 3, z], [x + 1, 3, z], [x + 1, 4, z]], '#334455', 'PLAIN']], near: true };
  return [
    { industrialSite: { groups: [{ faces: [
      [[[x, 0, z], [x + 41.3, 0, z], [x + 41.3, 5.25, z], [x, 5.25, z]], red, 'BRICK'],
      [[[x, 0, z], [x, 0, z + 17.77], [x, 5.25, z + 17.77], [x, 5.25, z]], red, 'BRICK'],
      [[[x, 1, z + 4], [x, 1, z + 5], [x, 2, z + 5], [x, 2, z + 4]], '#aabbcc', 'GLASS'],
    ] }, { faces: [], far: true }] } },
    { fit: { streetDetails: [shared] } },
    { fit: { streetDetails: [shared, { at: [x, z], near: true, labels: [{ corners: [[x, 1, z]], text: 'OPEN' }] }] } },
    { fit: {} }, {},
  ];
};
const draw = (buildings, detail) => {
  const faces = [], signs = [], M = { PLAIN: 0, BRICK: 1, GLASS: 2 };
  const W = { fr: { toLocal: (a, b) => [a, b] }, face: (...face) => faces.push(face) };
  for (const b of buildings) for (const groups of [b.industrialSite?.groups, b.fit?.streetDetails]) {
    if (groups) drawStreetGroups(W, groups, { ground: () => 7, detail, signs, floor: 2 }, M, c => c);
  }
  return { faces, signs };
};
const near = (a, b) => {
  if (typeof a === 'number') assert.ok(Math.abs(a - b) < 2e-5, `${a} and ${b}`);
  else if (Array.isArray(a)) { assert.equal(a.length, b.length); a.forEach((v, i) => near(v, b[i])); }
  else assert.deepEqual(a, b);
};

test('packed faces draw where the lists drew, near and far, with the same colours and materials', () => {
  const packed = make();
  packBuildingFaces(packed);
  for (const detail of [true, false]) {
    const [a, b] = [draw(make(), detail), draw(packed, detail)];
    assert.ok(b.faces.length >= 3);
    near(a.faces, b.faces);
    assert.deepEqual(a.signs, b.signs);
  }
});

test('packing again changes nothing, and a group two buildings share stays one', () => {
  const buildings = make();
  packBuildingFaces(buildings);
  const { faces } = buildings[0].industrialSite.groups[0];
  assert.ok(!Array.isArray(faces));
  assert.equal(faces.length, 3);
  packBuildingFaces(buildings);
  assert.equal(buildings[0].industrialSite.groups[0].faces, faces);
  assert.equal(buildings[1].fit.streetDetails[0].faces, buildings[2].fit.streetDetails[0].faces);
});
