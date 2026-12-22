import assert from 'node:assert/strict';
import test from 'node:test';
import { roundCard } from '../../public/golf/js/city-goals-view.js';
import { DAILY, DAY_BONUS, STREAK_BONUS, STREAK_CAP, PURSE, dayCounts, dayNumber, dayPicks, dayProgress, holePay } from '../../public/golf/js/town-tally.js';
import { MAX_CASH, emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';

test('the club pays by strokes against par, for whole holes only', () => {
  assert.equal(holePay(1, 3), PURSE.ace);
  assert.equal(holePay(3, 5), PURSE.eagle);
  assert.equal(holePay(3, 4), PURSE.birdie);
  assert.equal(holePay(4, 4), PURSE.par);
  assert.equal(holePay(5, 4), PURSE.bogey);
  assert.equal(holePay(9, 4), PURSE.finished);
  for (const bad of [[0, 4], [4.5, 4], [4, 9], [40, 4], [null, 4]]) assert.equal(holePay(...bad), 0);
  const t = emptyTown();
  const paid = townAction(t, 100, { type: 'golf-purse', holes: [[4, 4], [3, 3], [6, 5]] });
  assert.deepEqual([paid.status, paid.delta, paid.holes, paid.pars], ['purse-paid', PURSE.par * 2 + PURSE.bogey, 3, 2]);
  assert.deepEqual([t.tally.holes, t.tally.pars], [3, 2]);
  assert.equal(townAction(t, 100, { type: 'golf-purse', holes: [] }).status, 'unavailable');
  assert.equal(townAction(t, 100, { type: 'golf-purse', holes: Array(19).fill([4, 4]) }).status, 'unavailable');
  assert.equal(townAction(t, MAX_CASH - 5, { type: 'golf-purse', holes: [[4, 4]] }).delta, 5, 'never past the wallet cap');
});

test('a scorecard keeps holes this player finished, the one just holed included', () => {
  const round = { players: [{ id: 'a' }, { id: 'me' }], list: [{ par: 4 }, { par: 3 }, { par: 5 }], holeIndex: 1,
    cards: { me: [5], a: [4] }, current: { me: { strokes: 2, holed: true }, a: { strokes: 1 } } };
  assert.deepEqual(roundCard(round, 'me'), [[5, 4], [2, 3]]);
  assert.deepEqual(roundCard(round, null), [[4, 4]], 'alone, the first player is you; an unfinished hole does not count');
  assert.equal(roundCard({ players: [] }, 'me'), null);
});

test('every day has something to drive, something in town and something out of town, and changes overnight', () => {
  const ids = Object.values(DAILY).flat().map((pick) => pick.id);
  assert.equal(new Set(ids).size, ids.length);
  const town = emptyTown();
  for (let day = 20_000; day < 20_030; day++) {
    const today = dayPicks(day), next = dayPicks(day + 1);
    assert.equal(today.length, 3);
    today.forEach((pick, i) => {
      assert.notEqual(pick.id, next[i].id);
      assert.ok(Number.isFinite(pick.count(dayCounts(town))), pick.id + ' is counted');
    });
  }
  assert.equal(dayNumber(new Date(2026, 11, 22, 0, 5)) - dayNumber(new Date(2026, 11, 21, 23, 55)), 1, 'the list turns over at local midnight');
});

test('today’s list counts from when it opened, pays each line once and keeps a streak only over full days', () => {
  const t = emptyTown();
  const day = 20_000;
  t.tally.clean = 7;
  assert.equal(townAction(t, 0, { type: 'day-claim', id: dayPicks(day)[0].id }).status, 'unavailable', 'no list yet');
  assert.equal(townAction(t, 0, { type: 'day-open', day }).status, 'day-opened');
  assert.equal(townAction(t, 0, { type: 'day-open', day }).status, 'unchanged');
  assert.ok(dayProgress(t.today, dayCounts(t)).every((line) => line.have === 0), 'what you did before does not count');
  const finish = () => {
    for (const id of ['clean', 'laps', 'escapes', 'heists', 'games', 'pars', 'flights']) t.tally[id] += 2;
    t.jobs.market = (t.jobs.market ?? 0) + 2;
    t.streetJobs.records.parkShuttle = { completed: (t.streetJobs.records.parkShuttle?.completed ?? 0) + 2, stars: 3, bestMs: 60_000 };
  };
  const claimAll = () => dayPicks(t.today.day).map((pick) => townAction(t, 0, { type: 'day-claim', id: pick.id }));
  finish();
  const first = claimAll();
  assert.deepEqual(first.map((r) => r.status), ['day-paid', 'day-paid', 'day-paid']);
  assert.deepEqual(first.map((r) => r.all), [false, false, true]);
  assert.equal(first[2].delta, dayPicks(day)[2].reward + DAY_BONUS);
  assert.ok(claimAll().every((r) => r.status === 'already-paid' && !r.delta));
  assert.equal(t.today.streak, 1);
  townAction(t, 0, { type: 'day-open', day: day + 1 });
  finish();
  assert.equal(claimAll()[2].bonus, DAY_BONUS + STREAK_BONUS);
  assert.equal(t.today.streak, 2);
  townAction(t, 0, { type: 'day-open', day: day + 3 });
  assert.equal(t.today.streak, 0, 'a missed day starts over');
  t.today.streak = 50;
  finish();
  assert.equal(claimAll()[2].bonus, DAY_BONUS + STREAK_BONUS * STREAK_CAP, 'the bonus stops growing');
  assert.deepEqual(readTown(JSON.parse(JSON.stringify(t))).today, t.today, 'the list survives a reload');
});

test('a save from before this record loads with its money, cars and story, and starts counting at zero', () => {
  const old = emptyTown();
  delete old.tally;
  delete old.today;
  old.jobs = { market: 2 };
  old.tape.chapter = 3;
  old.tape.side = 'pins';
  old.bays[1] = { id: 'dealer:abc123', kind: 'rally' };
  old.goals.claimed = ['cora', 'phone'];
  const read = readTown(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(read.goals, old.goals);
  assert.equal(read.bays[1]?.kind, 'rally');
  assert.equal(read.jobs.market, 2);
  assert.equal(read.tape.chapter, 3);
  assert.ok(Object.values(read.tally).every((n) => n === 0));
  assert.deepEqual(read.today, { day: 0, base: {}, paid: [], streak: 0 });
  assert.deepEqual(readTown({ tally: { clean: -4, holes: 'x', nope: 3 }, today: { day: 20_000, paid: ['moon'], streak: 1e9 } }).today.paid, []);
});
