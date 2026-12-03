import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_STROKES, holeList, newRound, recordStroke, dropFor, nextToPlay, holeComplete, advanceHole, scoreName, totals,
} from '../../public/golf/js/rules.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';

function fakeCourse() {
  const hole = (n, par1, par2, z) => ({
    n,
    path: [[0, z], [0, z - 100]],
    pins: [[0, z - 100], [2, z - 98]],
    tees: [
      { loop: 1, par: par1, yards: 100 + n, hcp: n, pos: [0, z], path: [[0, z], [0, z - 100]] },
      { loop: 2, par: par2, yards: 90 + n, hcp: 10 + n, pos: [1, z + 3], path: [[1, z + 3], [0, z - 100]] },
    ],
  });
  return { holes: [hole(1, 4, 4, 0), hole(2, 3, 3, 10), hole(3, 5, 4, 20)] };
}

const players = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cy' }];

test('the quick round scores exactly three holes while nine and eighteen retain their routing', () => {
  const course = fakeCourse();
  course.holes = Array.from({ length: 9 }, (_, i) => ({ ...course.holes[i % 3], n: i + 1 }));
  for (const holes of [3, 9, 18]) {
    const round = newRound({ players: [players[0]], holes, course });
    assert.deepEqual(round.list.map(h => h.n), Array.from({ length: holes }, (_, i) => i + 1));
    for (const h of round.list) {
      assert.equal(round.finished, false);
      recordStroke(round, 'a', { result: 'holed', from: h.tee, rest: h.pin });
      advanceHole(round);
    }
    assert.equal(round.finished, true);
    assert.deepEqual(round.cards.a, Array(holes).fill(1));
  }
});

test('holeList builds the front nine from loop 1 and appends loop 2 for eighteen', () => {
  const course = fakeCourse();
  const backPath = course.holes[2].tees[1].path;
  backPath.splice(1, 0, [8, -24]);
  const front = holeList(course, 9);
  assert.equal(front.length, 3);
  assert.deepEqual(front.map((h) => h.n), [1, 2, 3]);
  assert.deepEqual(front[1], {
    index: 1, n: 2, loop: 1, par: 3, yards: 102, hcp: 2, tee: [0, 10], pin: [0, -90], path: [[0, 10], [0, -90]],
  });
  const all = holeList(course, 18);
  assert.equal(all.length, 6);
  assert.deepEqual(all.map((h) => h.n), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(all.map((h) => h.index), [0, 1, 2, 3, 4, 5]);
  assert.equal(all[5].loop, 2);
  assert.equal(all[5].par, 4);
  assert.deepEqual(all[5].tee, [1, 23]);
  assert.deepEqual(all[5].pin, [2, -78]);
  assert.deepEqual(all[5].path, [[1, 23], [8, -24], [2, -78]]);
  assert.deepEqual(backPath.at(-1), [0, -80]);
  assert.equal(all[3].hcp, 11);
});

test('a new round starts everyone on the first tee with empty cards and is JSON-safe', () => {
  const round = newRound({ players, holes: 9, course: fakeCourse() });
  assert.equal(round.holeIndex, 0);
  assert.equal(round.finished, false);
  assert.deepEqual(round.cards.a, [null, null, null]);
  assert.deepEqual(round.current.b, { strokes: 0, lie: [0, 0], holed: false, pickedUp: false });
  assert.deepEqual(JSON.parse(JSON.stringify(round)), round);
});

test('water costs a penalty stroke and drops no nearer the hole on dry, non-green ground', () => {
  // Pond south of z = -50; a green patch right where the ball crossed the bank.
  const world = makeWorld({
    paint: (x, z) => {
      if (z < -50) return SURFACE.WATER;
      if (Math.abs(x) < 4 && z < -44) return SURFACE.GREEN;
      return SURFACE.FAIRWAY;
    },
  });
  const round = newRound({ players, holes: 9, course: fakeCourse() });
  const pin = round.list[0].pin; // [0, -100]
  const out = recordStroke(round, 'a', { result: 'water', rest: [0, 10, -60], waterEntry: [0, -50], from: [0, 0] }, world);
  assert.equal(out.penalty, 1);
  assert.equal(out.strokes, 2);
  assert.equal(round.current.a.strokes, 2);
  const [x, z] = out.lie;
  const before = Math.hypot(0 - pin[0], -50 - pin[1]);
  assert.ok(Math.hypot(x - pin[0], z - pin[1]) >= before - 1e-6, `drop ${out.lie} is nearer the pin`);
  assert.ok(Math.hypot(x, z + 50) < 12, `drop ${out.lie} is far from the entry point`);
  const s = world.surfaceAt(x, z);
  assert.ok(![SURFACE.WATER, SURFACE.GREEN, SURFACE.SAND, SURFACE.BUILDING, SURFACE.OB].includes(s), `surface ${s}`);
  assert.ok(world.inProperty(x, z));
  const direct = dropFor(world, { waterEntry: [0, -50], pin });
  assert.deepEqual(direct, out.lie);
});

test('out of bounds costs a penalty stroke and replays from the previous spot', () => {
  const round = newRound({ players, holes: 9, course: fakeCourse() });
  recordStroke(round, 'a', { result: 'ok', rest: [3, 10, -40], from: [0, 0] });
  const out = recordStroke(round, 'a', { result: 'ob', rest: [180, 10, -60], from: [3, -40] });
  assert.equal(out.penalty, 1);
  assert.equal(out.strokes, 3);
  assert.deepEqual(out.lie, [3, -40]);
  assert.deepEqual(round.current.a.lie, [3, -40]);
});

test('the player farthest from the pin plays next; ties go to the order of the players', () => {
  const round = newRound({ players, holes: 9, course: fakeCourse() });
  assert.equal(nextToPlay(round), 'a'); // all on the tee: list order
  recordStroke(round, 'a', { result: 'ok', rest: [0, 10, -80], from: [0, 0] }); // 20 m out
  assert.equal(nextToPlay(round), 'b');
  recordStroke(round, 'b', { result: 'ok', rest: [0, 10, -70], from: [0, 0] }); // 30 m out
  recordStroke(round, 'c', { result: 'ok', rest: [30, 10, -100], from: [0, 0] }); // 30 m out, tie with b
  assert.equal(nextToPlay(round), 'b');
  recordStroke(round, 'b', { result: 'holed', rest: [0, 10, -100], from: [0, -70] });
  assert.equal(nextToPlay(round), 'c');
  recordStroke(round, 'c', { result: 'holed', rest: [0, 10, -100], from: [30, -100] });
  recordStroke(round, 'a', { result: 'holed', rest: [0, 10, -100], from: [0, -80] });
  assert.equal(nextToPlay(round), null);
  assert.equal(holeComplete(round), true);
});

test('reaching the stroke limit picks the ball up with a score of 10', () => {
  const round = newRound({ players: players.slice(0, 2), holes: 9, course: fakeCourse() });
  let out;
  for (let i = 0; i < 8; i++) out = recordStroke(round, 'a', { result: 'ok', rest: [0, 10, -10], from: [0, 0] });
  assert.equal(out.pickedUp, false);
  out = recordStroke(round, 'a', { result: 'ob', rest: [0, 10, -10], from: [0, 0] }); // 9 + 1 penalty
  assert.equal(out.strokes, MAX_STROKES);
  assert.equal(out.pickedUp, true);
  assert.equal(round.current.a.pickedUp, true);
  assert.equal(nextToPlay(round), 'b');
  assert.equal(holeComplete(round), false);
  recordStroke(round, 'b', { result: 'holed', rest: [0, 10, -100], from: [0, 0] });
  assert.equal(holeComplete(round), true);
  advanceHole(round);
  assert.equal(round.cards.a[0], 10);
  assert.equal(round.cards.b[0], 1);
});

test('advanceHole writes the cards and puts everyone on the next tee', () => {
  const round = newRound({ players: players.slice(0, 2), holes: 9, course: fakeCourse() });
  recordStroke(round, 'a', { result: 'ok', rest: [0, 10, -90], from: [0, 0] });
  recordStroke(round, 'a', { result: 'holed', rest: [0, 10, -100], from: [0, -90] });
  for (let i = 0; i < 3; i++) recordStroke(round, 'b', { result: 'ok', rest: [0, 10, -95], from: [0, 0] });
  recordStroke(round, 'b', { result: 'holed', rest: [0, 10, -100], from: [0, -95] });
  const same = advanceHole(round);
  assert.equal(same, round);
  assert.equal(round.holeIndex, 1);
  assert.deepEqual(round.cards.a, [2, null, null]);
  assert.deepEqual(round.cards.b, [4, null, null]);
  assert.deepEqual(round.current.a, { strokes: 0, lie: [0, 10], holed: false, pickedUp: false });
  assert.deepEqual(round.current.b.lie, [0, 10]);
});

test('finishing the last hole finishes the round', () => {
  const round = newRound({ players: players.slice(0, 1), holes: 9, course: fakeCourse() });
  for (let h = 0; h < 3; h++) {
    assert.equal(round.finished, false);
    recordStroke(round, 'a', { result: 'holed', rest: [0, 0, 0], from: [0, 0] });
    advanceHole(round);
  }
  assert.equal(round.finished, true);
  assert.deepEqual(round.cards.a, [1, 1, 1]);
  assert.equal(nextToPlay(round), null);
});

test('scoreName names scores against par', () => {
  assert.equal(scoreName(1, 3), 'Hole in one');
  assert.equal(scoreName(1, 4), 'Hole in one');
  assert.equal(scoreName(2, 5), 'Albatross');
  assert.equal(scoreName(3, 5), 'Eagle');
  assert.equal(scoreName(3, 4), 'Birdie');
  assert.equal(scoreName(4, 4), 'Par');
  assert.equal(scoreName(5, 4), 'Bogey');
  assert.equal(scoreName(6, 4), 'Double bogey');
  assert.equal(scoreName(7, 4), 'Triple bogey');
  assert.equal(scoreName(8, 4), '+4');
  assert.equal(scoreName(10, 3), '+7');
});

test('totals add up the holes played', () => {
  const round = newRound({ players: players.slice(0, 1), holes: 18, course: fakeCourse() });
  assert.deepEqual(totals(round, 'a'), { strokes: 0, toPar: 0, thru: 0 });
  for (let i = 0; i < 4; i++) recordStroke(round, 'a', { result: 'ok', rest: [0, 0, -50], from: [0, 0] });
  recordStroke(round, 'a', { result: 'holed', rest: [0, 0, -100], from: [0, -50] }); // 5 on a par 4
  advanceHole(round);
  recordStroke(round, 'a', { result: 'ok', rest: [0, 0, -80], from: [0, 10] });
  recordStroke(round, 'a', { result: 'holed', rest: [0, 0, -90], from: [0, -80] }); // 2 on a par 3
  advanceHole(round);
  assert.deepEqual(totals(round, 'a'), { strokes: 7, toPar: 0, thru: 2 });
});
