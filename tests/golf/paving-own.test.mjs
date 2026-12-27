// paving-own.js: a house's own drive or walk and the traced one beside it are one piece, on the traced line, to the house's door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onTracedLine, ownPieces, samePiece, withPiece } from '../../public/golf/js/paving-own.js';
import { DRIVE_TRACKS, tracksOf, withTracks } from '../../public/golf/js/drive-tracks.js';
import { buildingPavements } from '../../public/golf/js/pavement.js';

const line = (path, width) => ({ path, widths: path.map(() => width), material: 'concrete' });
const strip = (use, spec, house) => ({ use, spec, ...(house === undefined ? {} : { house }) });

test('a walk beside the traced one takes its line from the street and still ends at the door', () => {
  const traced = line([[0, 0], [0, 9]], 1.6), own = line([[1.5, 8.2], [1.5, 4], [1.5, .5]], 1.1);
  assert.ok(Math.abs(samePiece('walk', traced, own) - 1.5) < .1);
  const { spec, turned } = onTracedLine('walk', traced, own);
  assert.equal(turned, true); // it was laid from the door
  assert.deepEqual(spec.path[0], [0, 0]);
  assert.deepEqual(spec.path.at(-1), [1.5, 8.2]);
  assert.deepEqual([spec.widths[0], spec.widths.at(-1)], [1.6, 1.1]);
  assert.ok(spec.path.slice(0, -2).every(([x]) => x === 0) && spec.path.at(-3)[1] > 5, 'only the last metres turn to the door');
  assert.ok(Math.abs(spec.path.at(-2)[0] - 1.5) < 1e-9 && spec.path.at(-2)[1] < 7.4, 'and the walk ends square to it');
});

test('a drive goes on along its own line where the traced one ends, and keeps what else it knows', () => {
  const traced = line([[0, 0], [0, 9.5]], 4.4), own = { ...line([[2, 0], [2, 25]], 3), photo: 5196 };
  const { spec, turned } = onTracedLine('drive', traced, own);
  assert.equal(turned, false);
  assert.equal(spec.photo, 5196);
  assert.deepEqual(spec.path, [[0, 0], [0, 9.5], [2, 11.9], [2, 25]]);
  assert.deepEqual(spec.widths, [4.4, 4.4, 3, 3]);
});

test('a wide drive with the garage door in its width runs straight to it; a narrow one beside it ends square to the door', () => {
  const wide = onTracedLine('drive', line([[0, 0], [0, 8]], 6), line([[1.5, 0], [1.5, 9]], 3)).spec;
  assert.deepEqual(wide.path, [[0, 0], [0, 9]]);
  assert.deepEqual(wide.widths, [6, 6]);
  const past = onTracedLine('drive', line([[0, 0], [0, 12]], 6), line([[1.5, 0], [1.5, 9]], 3)).spec;
  assert.deepEqual(past.path, [[0, 0], [0, 9]], 'not past the door');
  const narrow = onTracedLine('drive', line([[0, 0], [0, 10]], 3), line([[3, 0], [3, 10]], 3)).spec, [[a, b], [c, d]] = narrow.path.slice(-2);
  assert.deepEqual([a, c, d], [3, 3, 10]);
  assert.ok(d - b > .8 && narrow.path[1][1] > 3 && narrow.path[1][0] === 0);
});

test('two drives with lawn between them, and pieces that cross or lie far off, stay two', () => {
  const traced = line([[0, 0], [0, 12]], 3);
  assert.equal(samePiece('drive', traced, line([[4.4, 0], [4.4, 12]], 3)), null);
  assert.ok(samePiece('drive', traced, line([[3.4, 0], [3.4, 12]], 3)) > 3);
  assert.equal(samePiece('drive', traced, line([[-6, 6], [6, 6]], 3)), null);
  assert.equal(samePiece('walk', traced, line([[5.5, 0], [5.5, 12]], 1)), null);
});

test('each piece is used once, the closest first; strips with an owner stay out', () => {
  const near = line([[1, 0], [1, 10]], 1.1), far = line([[3, 0], [3, 10]], 1.1), house = { id: 7, entryWalks: [far, near] };
  const pairs = ownPieces([house], [strip('walk', line([[0, 0], [0, 10]], 1.5)), strip('walk', line([[.5, 0], [.5, 10]], 1.5), 9)]);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].spec, near);
  assert.deepEqual(pairs[0].rest, []);
});

test('a walk cut in two where the sidewalk crosses it is one walk', () => {
  const door = line([[1.8, 10], [1.8, 6.5]], 1.1), kerb = line([[1.8, 4.6], [1.8, 1]], 1.1), house = { id: 7, entryWalk: door, entryWalks: [door, kerb] };
  const [{ spec, rest }] = ownPieces([house], [strip('walk', line([[0, 0], [0, 10]], 1.5))]);
  assert.equal(spec, door);
  assert.deepEqual(rest, [kerb]);
  const laid = { ...door, path: [[0, 0], [1.8, 10]] }, after = withPiece(withPiece(house, 'walk', spec, laid), 'walk', kerb, null);
  assert.deepEqual([after.entryWalk, after.entryWalks], [laid, [laid]]);
  assert.deepEqual(house.entryWalks, [door, kerb], 'the building itself is not changed');
});

test('a photographed drive becomes a slab at the street and two tracks with lawn between', () => {
  const [photo, x, z, gap = .75] = DRIVE_TRACKS[0], drive = line([[x, z - 6], [x, z + 12]], 2.8);
  assert.deepEqual(tracksOf(drive.path), { from: 6, gap, photo });
  const house = withTracks({ id: 1, driveway: drive }), parts = buildingPavements(house);
  assert.equal(parts.length, 3);
  const [[, slab], ...tracks] = parts;
  assert.deepEqual(slab.path, [[x, z - 6], [x, z]]);
  assert.deepEqual(tracks.map(([, t]) => +(t.path[0][0] - x).toFixed(3)).sort((a, b) => a - b), [-gap, gap]);
  for (const [kind, t] of tracks) {
    assert.equal(kind, 'driveway');
    assert.ok(t.streetEntrance === false && t.widths.every(w => w <= 2 * gap - .5), 'one opening in the kerb, and lawn left between');
    assert.equal(t.path.at(-1)[1], z + 12);
  }
  assert.equal(withTracks(house), house, 'marked once');
  const other = { id: 2, driveway: line([[x + 5, z - 6], [x + 5, z + 12]], 2.8) };
  assert.equal(withTracks(other), other);
});
