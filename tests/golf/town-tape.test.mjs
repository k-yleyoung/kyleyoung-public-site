import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { activeStep, readTown } from '../../public/golf/js/town-progress.js';
import { PlatformSet } from '../../public/golf/js/town-platform.js';
import { CUTS, DIAL } from '../../public/golf/js/town-tape.js';

function profiles() {
  const db = new Map();
  db.set(
    WALLET_KEY,
    JSON.stringify({
      cash: 123,
      readyAt: 45,
      town: { bays: [{ id: 'park:7', kind: 'coupe', colour: 2345, tune: true }], jobs: { league: 2 } },
    })
  );
  const storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) };
  let queue = Promise.resolve();
  return () => new LocalWallet(storage, (fn) => (queue = queue.then(fn)));
}

test('the tape campaign resumes the chosen location, awards a chapter once and retains both aired cuts', async () => {
  const wallet = profiles(),
    a = wallet(),
    b = wallet();
  assert.equal(a.cash, 123);
  assert.equal(a.town.bays[0].tune, true);
  assert.equal(a.town.jobs.league, 2);
  const send = (type, extra = {}) => a.updateTown({ ...a.town.active, type, ...extra });
  const start = (id) => a.updateTown({ type: 'job-start', id });
  assert.equal((await start('signOn')).status, 'unavailable');
  assert.equal((await send('radio', { id: 'pins' })).status, 'unavailable');
  await start('deadAir');
  await send('job-step');
  assert.equal((await send('job-step')).status, 'unavailable');
  assert.equal((await send('tape-tune', { frequency: DIAL.target - 1 })).status, 'unavailable');
  const finish = { ...a.town.active, type: 'tape-tune', frequency: DIAL.target };
  const receipts = await Promise.all([a.updateTown(finish), b.updateTown(finish)]);
  assert.deepEqual(
    receipts.map((r) => r.status),
    ['completed', 'unavailable']
  );
  assert.equal(b.cash, 198);
  for (const side of ['supper', 'pins']) {
    await a.updateTown({ type: side === 'supper' ? 'job-start' : 'new-edition', id: 'fieldRecording' });
    assert.equal((await send('job-step')).status, 'unavailable');
    assert.equal((await send('tape-choose', { side: 'unknown' })).status, 'unavailable');
    await send('tape-choose', { side });
    const reloaded = wallet();
    assert.equal(reloaded.town.active.stage, 1);
    assert.equal(reloaded.town.tape.side, side);
    assert.equal(activeStep(reloaded.town)[0], CUTS[side].venue);
    assert.equal(
      (await send('tape-record', { take: CUTS[side].pattern.slice(1) })).status,
      'unavailable'
    );
    await send('tape-record', { take: CUTS[side].pattern });
    await send('job-step');
    await start('signOn');
    await send('job-step');
    await send('job-step');
    assert.equal((await send('job-step')).status, 'unavailable');
    const receipt = { ...a.town.active, type: 'tape-air' };
    assert.equal((await a.updateTown(receipt)).status, 'completed');
    assert.equal((await b.updateTown(receipt)).status, 'unavailable');
    assert.equal((await send('radio', { id: side })).status, 'tuned');
    assert.equal(wallet().town.radio, side);
  }
  assert.deepEqual(a.town.tape.aired, ['supper', 'pins']);
  assert.equal(wallet().cash, 123 + 75 + 2 * (120 + 180));
  assert.equal(wallet().readyAt, 45);
});

test('abandoning a chapter invalidates its old recording ticket and handles incomplete legacy state', async () => {
  const create = profiles(),
    a = create();
  await a.updateTown({ type: 'job-start', id: 'deadAir' });
  const ticket = { ...a.town.active };
  await a.updateTown({ type: 'job-cancel', ...ticket });
  await a.updateTown({ type: 'job-start', id: 'deadAir' });
  assert.notEqual(a.town.active.run, ticket.run);
  assert.equal((await a.updateTown({ type: 'job-step', ...ticket })).status, 'unavailable');
  assert.equal(
    (await a.updateTown({ type: 'new-edition', id: 'fieldRecording' })).status,
    'unavailable'
  );
  const recovered = readTown({
    tape: { chapter: 2, side: 'unrecognized', aired: ['pins', 'bogus', 'pins'] },
    radio: 'bogus',
    active: { id: 'signOn', stage: 1, run: 'old' },
  });
  assert.equal(recovered.active, null);
  assert.equal(recovered.tape.chapter, 1);
  assert.deepEqual(recovered.tape.aired, ['pins']);
  assert.equal(recovered.radio, 'off');
});

test('a Platform Set scores both timing windows and saves only the best complete set', async () => {
  const play = (clean) => {
    const game = new PlatformSet();
    game.action();
    for (let rep = 0; rep < 6; rep++) {
      for (const phase of ['lift', 'rack']) {
        assert.equal(game.phase, phase);
        if (clean)
          for (let i = 0; i < 20000 && Math.abs(game.position - game.target) > 0.003; i++)
            game.step(0.001);
        game.action();
      }
      if (rep < 5) {
        game.action();
        assert.equal(game.results.length, rep + 1);
        game.step(0.49);
      }
    }
    assert.ok(game.done);
    return game;
  };
  const good = play(true),
    bad = play(false);
  assert.ok(good.score > 580 && good.score <= 600);
  assert.equal(bad.score, 0);
  const create = profiles(),
    a = create();
  await a.updateTown({ type: 'score', id: 'lift', score: good.score });
  await a.updateTown({ type: 'score', id: 'lift', score: bad.score });
  assert.equal(create().town.best.lift, good.score);
});
