import test from 'node:test';
import assert from 'node:assert/strict';
import { compactRound, restoreRound, roundFromRoom, advanceRound, cleanLaunch } from '../../public/golf/js/roundsync.js';
import { newRound, recordStroke, MAX_STROKES } from '../../public/golf/js/rules.js';
import { makeWorld } from './helpers.mjs';

const course = {
  holes: [1, 2, 3].map((n) => ({
    n, pins: [[0, -100 * n], [5, -100 * n]],
    tees: [{ loop: 1, par: 4, yards: 300, hcp: n, pos: [0, 10 * n], path: [[0, 10 * n], [0, -100 * n]] },
      { loop: 2, par: 4, yards: 290, hcp: n + 9, pos: [2, 10 * n], path: [[2, 10 * n], [5, -100 * n]] }],
  })),
};
const world = makeWorld();
const players = [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bob' }];
const fresh = (list = players) => newRound({ players: list, holes: 9, course });
const hit = (round, id, rest, result = 'ok') => recordStroke(round, id, { result, rest, waterEntry: null, from: round.current[id].lie }, world);

/** Both players hole out on hole 1 (Ann in 2, Bob in 3), then Ann plays one shot on hole 2. */
function played() {
  const r = fresh();
  hit(r, 'p1', [0, -50]); hit(r, 'p1', [0, -100], 'holed');
  hit(r, 'p2', [0, -40]); hit(r, 'p2', [0, -90]); hit(r, 'p2', [0, -100], 'holed');
  advanceRound(r);
  hit(r, 'p1', [3, -60]);
  return r;
}

test('a fresh client restored from a snapshot matches the room', () => {
  const room = played();
  const mine = fresh();
  assert.equal(restoreRound(mine, JSON.parse(JSON.stringify(compactRound(room)))), true);
  assert.equal(mine.holeIndex, 1);
  assert.deepEqual(mine.cards, room.cards);
  assert.deepEqual(mine.current, room.current);
});

test('someone who joins after holes were played has blanks for them, not zeros', () => {
  const room = played();
  const saved = JSON.parse(JSON.stringify(compactRound(room)));
  const mine = fresh([...players, { id: 'p3', name: 'Cy' }]);
  restoreRound(mine, saved);
  assert.deepEqual(mine.cards.p3, [null, null, null]);
  assert.deepEqual(mine.current.p3, { strokes: 0, lie: [0, 20], holed: false, pickedUp: false });
  assert.deepEqual(mine.cards.p1, [2, null, null]);
});

test('on reconnect my own progress is kept and everyone else comes from the snapshot', () => {
  const room = played();
  const stale = JSON.parse(JSON.stringify(compactRound(room)));   // taken before my next shot reached the server
  const mine = played();
  hit(mine, 'p1', [1, -150]);                                      // I hit again while offline
  hit(room, 'p2', [4, -70]);                                       // Bob played meanwhile
  const latest = JSON.parse(JSON.stringify(compactRound(room)));
  latest.cur.p1 = stale.cur.p1;                                    // the server still has my old state
  restoreRound(mine, latest, { keep: 'p1' });
  assert.equal(mine.current.p1.strokes, 2);
  assert.deepEqual(mine.current.p1.lie, [1, -150]);
  assert.deepEqual(mine.current.p2, room.current.p2);
});

test('if the room moved on while I was away I start the new hole and the missed one stays blank', () => {
  const room = played();
  hit(room, 'p2', [0, -200], 'holed');
  advanceRound(room);                                              // p1 never finished hole 2
  const mine = played();
  restoreRound(mine, JSON.parse(JSON.stringify(compactRound(room))), { keep: 'p1' });
  assert.equal(mine.holeIndex, 2);
  assert.deepEqual(mine.cards.p1, [2, null, null]);
  assert.deepEqual(mine.current.p1, { strokes: 0, lie: [0, 30], holed: false, pickedUp: false });
  assert.deepEqual(mine.cards.p2, [3, 1, null]);
});

test('a snapshot older than my own hole is ignored', () => {
  const mine = played();
  const before = JSON.stringify(mine);
  assert.equal(restoreRound(mine, { i: 0, cards: {}, cur: {} }, { keep: 'p1' }), false);
  assert.equal(JSON.stringify(mine), before);
});

test('malformed snapshots never throw and never leave a player without a valid state', () => {
  for (const bad of [null, 7, 'x', {}, { i: 'x' }, { i: 1.5, cards: {}, cur: {} }, { i: 99, cards: {}, cur: {} },
    { i: 1, cards: { p1: 'no', p2: [1, 'a', null] }, cur: { p1: null, p2: { strokes: -3, lie: [NaN, 0], holed: 'yes' } } },
    { i: 0, cards: null, cur: { p2: { strokes: 1e9, lie: [0], holed: false, pickedUp: false } } }]) {
    const mine = fresh();
    assert.doesNotThrow(() => restoreRound(mine, bad));
    for (const id of ['p1', 'p2']) {
      const c = mine.current[id];
      assert.ok(Number.isInteger(c.strokes) && c.strokes >= 0 && c.strokes <= MAX_STROKES + 2, JSON.stringify(bad));
      assert.ok(c.lie.length === 2 && c.lie.every(Number.isFinite));
      assert.equal(typeof c.holed, 'boolean');
      assert.ok(mine.cards[id].every((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= MAX_STROKES)));
    }
  }
});

test('advancing leaves a blank for anyone who had not finished the hole', () => {
  const r = fresh();
  hit(r, 'p1', [0, -100], 'holed');
  hit(r, 'p2', [0, -30]);                                          // Bob dropped out mid-hole
  advanceRound(r);
  assert.deepEqual(r.cards.p1, [1, null, null]);
  assert.deepEqual(r.cards.p2, [null, null, null]);
  assert.equal(r.holeIndex, 1);
});

test('a picked-up ball still scores the maximum when the room advances', () => {
  const r = fresh();
  hit(r, 'p1', [0, -100], 'holed');
  for (let i = 0; i < MAX_STROKES; i++) hit(r, 'p2', [0, -10 - i]);
  advanceRound(r);
  assert.equal(r.cards.p2[0], MAX_STROKES);
});


test('rejoining restores both golfers after simultaneous shots and a stale shared snapshot', () => {
  const host = played(), guest = played();
  const shared = structuredClone(compactRound(host));
  hit(host, 'p1', [0, -200], 'holed');
  hit(guest, 'p2', [5, -143]);
  const row = (r, id) => ({ i: r.holeIndex, card: r.cards[id], current: r.current[id] });
  const snapshot = { hole: { index: 1 }, state: {
    round: shared, 'golfer:p1': row(host, 'p1'), 'golfer:p2': row(guest, 'p2'),
  } };
  const joined = fresh();
  assert.ok(restoreRound(joined, roundFromRoom(joined, snapshot)));
  assert.deepEqual(joined.current.p1, host.current.p1);
  assert.deepEqual(joined.current.p2, guest.current.p2);
  assert.deepEqual(joined.cards.p1, host.cards.p1);
  assert.deepEqual(joined.cards.p2, guest.cards.p2);
  assert.equal(shared.cur.p2.strokes, 0);
  const partial = { hole: { index: 1 }, state: { 'golfer:p2': row(guest, 'p2') } };
  const earlyJoin = fresh();
  assert.ok(restoreRound(earlyJoin, roundFromRoom(earlyJoin, partial)));
  assert.deepEqual(earlyJoin.current.p2, guest.current.p2);
  assert.deepEqual(earlyJoin.cards.p2, guest.cards.p2);
});

test('an old seat row cannot roll back a shot or restore a previous hole', () => {
  const r = played(), before = structuredClone(compactRound(r));
  hit(r, 'p1', [0, -190]);
  const snapshot = { hole: { index: 1 }, state: { round: compactRound(r),
    'golfer:p1': { i: 1, card: before.cards.p1, current: before.cur.p1 },
    'golfer:p2': { i: 0, card: before.cards.p2, current: before.cur.p1 },
  } };
  const joined = fresh();
  assert.ok(restoreRound(joined, roundFromRoom(joined, snapshot)));
  assert.deepEqual(joined.current, r.current);
  snapshot.hole.index = 2;
  assert.ok(restoreRound(joined, roundFromRoom(joined, snapshot)));
  assert.equal(joined.holeIndex, 2);
  for (const p of players) assert.deepEqual(joined.current[p.id].lie, [0, 30]);
  assert.deepEqual(joined.cards, r.cards);
  assert.deepEqual(roundFromRoom(r, { state: { round: before } }), before);
});

test('cleanLaunch accepts a real shot and refuses broken or absurd ones', () => {
  const ok = { pos: [10, 230, -20], vel: [20, 15, -60], spin: [250, 30, 0] };
  assert.deepEqual(cleanLaunch(ok), ok);
  assert.equal(cleanLaunch({ ...ok, vel: [1e300, 0, 0] }), null);
  assert.equal(cleanLaunch({ ...ok, vel: [NaN, 0, 0] }), null);
  assert.equal(cleanLaunch({ ...ok, spin: [0, 1e9, 0] }), null);
  assert.equal(cleanLaunch({ ...ok, pos: [0, 0] }), null);
  assert.equal(cleanLaunch({ pos: 'a', vel: null }), null);
  assert.equal(cleanLaunch(null), null);
});
