import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { AroundTheKey, RIM_RADIUS, BALL_RADIUS } from '../../public/golf/js/town-hoops.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { VENUES, emptyTown, townAction } from '../../public/golf/js/town-progress.js';

const source = name => readFileSync(new URL('../../public/golf/js/' + name, import.meta.url), 'utf8');

/** One shot from mark `spot` (0-4) at `offset` from the gold band's centre and `aim` metres off the rim. */
function shot(spot, offset = 0, aim = 0, dt = 1 / 60) {
  const game = new AroundTheKey();
  game.shots = Array(spot * 2).fill(false);
  game.lineUp();
  game.power = game.targetPower + offset;
  game.aim = aim;
  game.action();
  const trace = [];
  while (game.phase === 'flight') {
    game.step(dt);
    trace.push({ ...game.ball, vz: game.velocity.z, board: game.touched.board, rim: game.touched.rim });
  }
  return { game, made: game.shots.at(-1), result: game.last, trace };
}

test('the YMCA hoop opens the game\'s Around the Key, which the Hardwood Card job scores', () => {
  const opened = [];
  const town = { r: { inside: { b: { venue: VENUES.ymca.type }, stations: [] }, avatar: { x: 0, z: 0 } }, task: null,
    openGame: key => opened.push(key) };
  TownLife.prototype.use.call(town, { id: 'hoops' });
  assert.deepEqual(opened, ['hoops']);
  assert.match(source('town-stations.js'), /ymca: \[\['gymnasium', 'basketball-hoop', 'hoops', 'Play Around the Key'\]\]/);
  assert.doesNotMatch(source('town-life.js') + source('roam.js'), /local\.hoops|hoops\.update|hoops\.start/);
});

test('a ten-shot round in the gold band with the aim on the rim completes the Hardwood Card step', () => {
  const game = new AroundTheKey();
  for (let n = 0; n < 10; n++) {
    game.aimAt(0);
    for (let i = 0; i < 400 && Math.abs(game.power - game.targetPower) > 0.01; i++) game.step(1 / 60);
    game.action();
    while (game.phase === 'flight') game.step(1 / 60);
  }
  assert.equal(game.done, true);
  assert.ok(game.score >= 8, 'score ' + game.score);
  const t = emptyTown(), run = action => townAction(t, 100, action);
  run({ type: 'job-start', id: 'hardwood' });
  run({ type: 'job-step', ...t.active });
  const ticket = { ...t.active };
  assert.equal(run({ type: 'score', id: 'hoops', job: ticket, venue: 'ymca', score: game.score }).status, 'advanced');
  assert.equal(t.active.stage, 2);
});

test('a short shot clanks off the front rim and comes back toward the shooter', () => {
  const { made, result, trace } = shot(2, -0.12);
  assert.equal(made, false);
  assert.equal(result, 'Off the rim.');
  const hit = trace.findIndex(p => p.rim);
  assert.ok(hit > 0);
  assert.ok(trace[hit - 1].vz < 0 && trace[hit + 2].vz > 0, 'the rim turned the ball back');
  assert.ok(trace.every(p => p.z > -RIM_RADIUS - BALL_RADIUS), 'it never reached the glass');
});

test('a long shot meets the glass, rebounds, and the ring and backboard can still drop it in', () => {
  const { trace, game } = shot(0, 0.3);
  const hit = trace.findIndex(p => p.board);
  assert.ok(hit > 0, 'met the glass');
  assert.ok(trace[hit - 1].vz < 0 && trace[hit].vz > 0, 'rebounded off the glass');
  assert.ok(trace.every(p => p.z >= -(RIM_RADIUS + 0.1524) + BALL_RADIUS - 1e-9), 'never through the glass');
  assert.match(game.last, /Off the glass|Off the rim|Wide/);
  // Somewhere past the band, glass or back rim turns a long shot into a basket.
  let banked = false;
  for (let k = 0.02; k <= 0.3 && !banked; k += 0.01) {
    const s = shot(2, k);
    banked = s.made && s.trace.some(p => p.board || p.rim);
  }
  assert.ok(banked);
});

test('inside the gold band the ball drops; the band and the ring set the margin, not fixed make distances', () => {
  for (let spot = 0; spot < 5; spot++) {
    for (const offset of [-0.02, 0, 0.02]) assert.equal(shot(spot, offset).made, true, `mark ${spot} at ${offset}`);
    assert.equal(shot(spot, -0.15).made, false);
    assert.equal(shot(spot, 0, 0.3).made, false);
    assert.equal(shot(spot, 0, -0.3).made, false);
  }
});

test('the same shot flies the same path at 30, 60 and 144 frames a second', () => {
  for (const [spot, offset, aim] of [[0, 0.03, 0.05], [2, -0.06, 0], [4, 0.2, -0.1], [1, 0.1, 0.12]]) {
    const runs = [1 / 30, 1 / 60, 1 / 144].map(dt => shot(spot, offset, aim, dt).game);
    for (const g of runs.slice(1)) {
      assert.equal(g.last, runs[0].last);
      assert.equal(g.shots.at(-1), runs[0].shots.at(-1));
      assert.deepEqual(g.touched, runs[0].touched);
      assert.equal(g.landTime, runs[0].landTime);
    }
  }
});
