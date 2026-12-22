import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalWallet, WALLET_KEY } from '../../public/golf/js/roam-economy.js';
import { CHAPTERS as ALL_CHAPTERS, EDITION_END, TAPE_CHAPTERS, chapterDialogue, fieldSound, readTape } from '../../public/golf/js/town-tape.js';
import { FIELD_STEPS, TAKE_SECONDS, TapeField, rushTime } from '../../public/golf/js/town-tape-field.js';
import { LANDMARKS } from '../../public/golf/js/city-goals.js';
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

test('the last two chapters follow the first edition, and recording another edition gives the story back', async () => {
  const wallet = profiles(), a = wallet();
  const start = (type, id) => a.updateTown({ type, id });
  const step = () => a.updateTown({ ...a.town.active, type: 'job-step' });
  a.town.tape = Object.assign(readTape({ chapter: EDITION_END, side: 'pins', aired: ['pins'] }));
  await a.updateTown({ type: 'job-start', id: 'hotReel' });
  assert.equal(a.town.active, null, 'chapters open in order');
  const town = readTown({ tape: { chapter: EDITION_END, side: 'pins', aired: ['pins'] } });
  assert.equal(TAPE_CHAPTERS[town.tape.chapter], 'townVoices', 'an old finished story goes on from where it stopped');
  // Play both through.
  const db = new Map([[WALLET_KEY, JSON.stringify({ cash: 0, readyAt: 0, town })]]);
  let queue = Promise.resolve();
  const b = new LocalWallet({ getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }, (fn) => (queue = queue.then(fn)));
  for (const id of ['townVoices', 'hotReel']) {
    assert.equal((await b.updateTown({ type: 'job-start', id })).status, 'started');
    for (let i = 0; i < ALL_CHAPTERS[id].steps.length; i++) await b.updateTown({ ...b.town.active, type: 'job-step' });
    assert.equal(b.town.active, null, id);
  }
  assert.equal(b.cash, ALL_CHAPTERS.townVoices.pay + ALL_CHAPTERS.hotReel.pay);
  assert.equal(b.town.tape.chapter, TAPE_CHAPTERS.length);
  assert.equal((await b.updateTown({ type: 'new-edition', id: 'fieldRecording' })).status, 'started');
  assert.equal(b.town.tape.resume, TAPE_CHAPTERS.length);
  assert.equal(readTown(JSON.parse(db.get(WALLET_KEY)).town).tape.resume, TAPE_CHAPTERS.length, 'kept across a reload');
  void start; void step;
});

test('every step out in town has a real landmark, a line for the tape and words for June', () => {
  const places = new Set(LANDMARKS.map((l) => l.id));
  for (const [id, chapter] of Object.entries(ALL_CHAPTERS)) chapter.steps.forEach(([at, type], i) => {
    if (type === 'record') { assert.ok(places.has(at), id + ' ' + at); assert.ok(fieldSound(id, at)?.length > 20, id + ' ' + at); }
    if (type === 'producer') assert.ok(chapterDialogue(id, i, type).length > 20);
  });
  assert.ok(Object.values(ALL_CHAPTERS).some((c) => c.steps.some(([, type]) => type === 'shake')));
  assert.ok(rushTime(1300) > 60 && rushTime(1300, 1) > rushTime(1300), 'a second try gets longer');
});

function field(step, player = {}) {
  const calls = [];
  const said = [];
  const r = { time: 0, player: { mode: 'foot', x: 0, z: 0, ...player }, avatar: { vx: 0, vz: 0 }, heatState: { level: 0 }, car: null,
    myVehicle() { return this.car; }, hud: { showJobLine: (t) => said.push(t), showNotice: (t) => said.push(t), toast: (t) => said.push(t) },
    chase: { reportCrime: () => { r.heatState.level = 1; } } };
  const town = { r, doors: { cinema: {} }, goals: { spots: new Map([['courthouse', [0, 0, 40]]]) }, arrival: () => [0, 500],
    atlas: { routeFor: (p, [x, z]) => ({ distance: Math.hypot(p.x - x, p.z - z), route: [] }) }, advance: () => calls.push(step[1]) };
  const own = new TapeField(town);
  return { r, own, calls, said, run: (seconds, dt = 0.1) => { for (let t = 0; t < seconds; t += dt) own.tick(step, { run: 'a', stage: 1 }, dt); } };
}

test('a recording needs you standing still at the place, on foot and unwanted', () => {
  assert.deepEqual([...FIELD_STEPS], ['record', 'rush', 'shake']);
  const f = field(['courthouse', 'record', '']);
  f.r.avatar.vx = 2; f.run(TAKE_SECONDS + 2);
  assert.equal(f.calls.length, 0, 'walking about is noise');
  f.r.avatar.vx = 0; f.r.heatState.level = 1; f.run(TAKE_SECONDS + 2);
  f.r.heatState.level = 0; f.r.player.mode = 'vehicle'; f.run(TAKE_SECONDS + 2);
  f.r.player.mode = 'foot'; f.r.player.x = 80; f.run(TAKE_SECONDS + 2);
  assert.equal(f.calls.length, 0);
  f.r.player.x = 5; f.run(TAKE_SECONDS / 2);
  assert.equal(f.calls.length, 0);
  f.run(TAKE_SECONDS / 2 + 0.3);
  assert.ok(f.calls.length >= 1);
});

test('a race starts with the car, and a missed clock starts again with more time instead of failing', () => {
  const f = field(['cinema', 'rush', '']);
  f.run(5);
  assert.equal(f.own.limit, 0, 'nothing runs on foot');
  f.r.player.mode = 'vehicle';
  f.r.car = { kind: 'car', x: 0, z: 0, speed: 12 };
  f.run(1);
  const first = f.own.limit;
  assert.equal(first, rushTime(500));
  f.run(first);
  assert.equal(f.calls.length, 0);
  assert.equal(f.own.tries, 1);
  f.run(1);
  assert.ok(f.own.limit > first);
  Object.assign(f.r.car, { z: 498, speed: 9 });
  f.run(0.5);
  assert.equal(f.calls.length, 0, 'stop at the door');
  f.r.car.speed = 0;
  f.run(0.1);
  assert.equal(f.calls.length, 1);
});

test('a knockout in a race stops the clock, and June lends the next car', () => {
  const f = field(['cinema', 'rush', '']);
  const parked = { id: 'park:4', kind: 'suv', x: 20, z: 0 };
  const lent = [];
  f.r.vehicles = new Map([[parked.id, parked]]);
  f.r.streetJobs = { carNear: () => parked, lendCar: (v) => lent.push(v.id) };
  const card = () => f.own.objective(['cinema', 'rush', 'Race.'], { run: 'a', stage: 1 }, 'Town Voices');
  assert.deepEqual(card().pos, [20, 0], 'on foot the marker is the car');
  assert.deepEqual(lent, ['park:4']);
  f.r.player.mode = 'vehicle';
  f.r.car = { kind: 'car', x: 0, z: 0, speed: 12 };
  f.run(3);
  assert.ok(f.own.left > 0);
  f.r.player.mode = 'down';
  f.run(20);
  assert.deepEqual([f.own.limit, f.own.tries], [0, 1], 'one try spent, no clock while you recover');
  f.r.player.mode = 'vehicle';
  f.run(0.2);
  assert.equal(f.own.limit, rushTime(500, 1));
});

test('the police step gives a head start, ends when they lose you, and an arrest sets it up again', () => {
  const f = field(['caseys', 'shake', '']);
  f.run(8);
  assert.equal(f.r.heatState.level, 0, 'the call waits for a car');
  f.r.player.mode = 'vehicle';
  f.r.car = { kind: 'car', x: 0, z: 0, speed: 0 };
  f.run(8);
  assert.equal(f.r.heatState.level, 0, 'and for the car to be rolling');
  f.r.car.speed = 14;
  f.run(6);
  assert.equal(f.r.heatState.level, 1);
  f.r.player.mode = 'down'; f.r.heatState.level = 0; f.run(0.3);
  assert.equal(f.calls.length, 0, 'being arrested is not getting away');
  f.r.player.mode = 'vehicle'; f.run(6);
  assert.equal(f.r.heatState.level, 1);
  f.r.heatState.level = 0; f.run(0.1);
  assert.equal(f.calls.length, 1);
});
