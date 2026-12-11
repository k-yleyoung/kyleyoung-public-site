import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE, YARD } from '../../public/golf/js/config.js';
import { Game } from '../../public/golf/js/game.js';
import { LocalSession } from '../../public/golf/js/net.js';
import { flatWorld } from '../../public/golf/js/physics.js';
import { shotFeedback } from '../../public/golf/js/shot-feedback.js';

test('a full shot reports horizontal carry and total separately from distance to the pin', () => {
  const from = [0, 0];
  const carry = [120 * YARD, 50 * YARD];
  const rest = [144 * YARD, 60 * YARD];
  const pin = [180 * YARD, 60 * YARD];
  const result = shotFeedback({ from, carry, rest, result: 'ok' }, { lie: rest }, { surface: SURFACE.FAIRWAY, pin });
  assert.deepEqual(result, { outcome: 'Fairway', remaining: '36 yd to pin', tone: '', measurements: [
    { label: 'Carry', value: '130 yd' }, { label: 'Total', value: '156 yd' },
  ] });
});

test('putts report feet, while a chip without a recorded landing only reports its total', () => {
  const shot = { from: [0, 0], rest: [2 * YARD, 0], carry: [YARD, 0], result: 'ok' };
  const pin = [2.2 * YARD, 0];
  const putt = shotFeedback(shot, { lie: shot.rest }, { putting: true, surface: SURFACE.GREEN, pin });
  assert.deepEqual(putt.measurements, [{ label: 'Putt', value: '6 ft' }]);
  assert.equal(putt.remaining, '<1 ft to pin');
  const chip = shotFeedback({ ...shot, carry: null }, { lie: shot.rest }, { surface: SURFACE.FRINGE, pin });
  assert.deepEqual(chip.measurements, [{ label: 'Total', value: '6 ft' }]);

  const holed = shotFeedback(shot, { strokes: 3, holed: true }, { putting: true, par: 4 });
  assert.equal(holed.outcome, 'Birdie');
  assert.equal(holed.remaining, '');
});

test('penalties use the scored lie and a pickup omits next-shot information', () => {
  const shot = { from: [0, 0], rest: [40 * YARD, 0], carry: [33 * YARD, 0] };
  const view = { surface: SURFACE.ROUGH, pin: [80 * YARD, 0] };
  const water = shotFeedback({ ...shot, result: 'water' }, { penalty: 1, lie: [30 * YARD, 0] }, view);
  assert.deepEqual(water, { measurements: [], outcome: 'In the water · +1 stroke', remaining: '50 yd to pin', tone: 'bad' });
  const ob = shotFeedback({ ...shot, result: 'ob' }, { penalty: 1, lie: shot.from }, view);
  assert.deepEqual(ob, { measurements: [], outcome: 'Out of bounds · +1 stroke', remaining: 'Replay · 80 yd to pin', tone: 'bad' });
  const pickup = shotFeedback({ ...shot, result: 'water' }, { penalty: 1, strokes: 10, pickedUp: true }, view);
  assert.deepEqual(pickup, { measurements: [], outcome: 'Picked up at 10', remaining: '', tone: 'bad' });
});

function finishFixture(online) {
  const golfers = [{ id: 'one', name: 'Riley' }, { id: 'two', name: 'Jo' }];
  const session = online ? { me: 'one', send() {} } : new LocalSession(golfers);
  const messages = [], reports = [], scoreboard = [];
  session.send = (type, value) => messages.push({ type, value });
  const players = new Map(golfers.map(info => [info.id, { ...info, club: 0, from: [0, 0], mode: 'flight',
    sim: { pos: [100, 1, 0], carry: [85, 0], result: 'ok', waterEntry: null },
    golfer: { setVisible() {} }, ball: { clearTrail() {} }, shotContact: { player: info.name, club: 'Driver', timing: 'Early', power: 0.8 },
  }]));
  const game = Object.assign(Object.create(Game.prototype), {
    session, players, world: flatWorld(),
    round: { list: [{ par: 4, pin: [180, 0] }], holeIndex: 0, players: golfers, cards: { one: [null], two: [null] },
      current: Object.fromEntries(golfers.map(({ id }) => [id, { strokes: 0, lie: [0, 0] }])) },
    hud: { setShotFeedback: value => reports.push(value), toast() {}, setPlayers() {},
      setStrokes: value => scoreboard.push(value) },
    sound: { play() {} }, meter: {}, guide: { setVisible() {} }, checkHoleDone() { return false; },
    setBall(p, lie) { p.ballPos = [lie[0], 0, lie[1]]; },
    toCart() {}, publishRound() {},
  });
  return { game, messages, reports, scoreboard };
}

test('the just-finished local shot keeps its golfer attribution through pass-and-play and stays off the wire', () => {
  const { game, messages, reports, scoreboard } = finishFixture(false);
  game.finish(game.me);
  assert.equal(game.me.name, 'Jo');
  assert.deepEqual(scoreboard, ['Jo · Shot 1']);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].player, 'Riley');
  assert.equal(reports[0].timing, 'Early');
  assert.deepEqual(reports[0].measurements, [{ label: 'Carry', value: '93 yd' }, { label: 'Total', value: '109 yd' }]);
  assert.deepEqual(messages, [{ type: 'rest', value: { result: 'ok', rest: [100, 0], waterEntry: null, fromPos: [0, 0], hole: 0, stroke: 0 } }]);
});

test('a remote shot updates its score while leaving the local player’s feedback intact', () => {
  const { game, reports } = finishFixture(true);
  game.finish(game.me);
  game.onRemoteRest({ from: 'two', hole: 0, stroke: 0, result: 'ok', rest: [140, 0], fromPos: [0, 0] });
  assert.equal(game.round.current.two.strokes, 1);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].player, 'Riley');
});
