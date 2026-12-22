import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GOALS, LANDMARKS, LANDMARK_FEE, RANKS, currentGoal, emptyGoals, forDevice, goalAction, goalPoints, landmarksNear, newlyDone, rankFor, readGoals, suggestGoal,
} from '../../public/golf/js/city-goals.js';
import { CityGoals, goalSnapshot } from '../../public/golf/js/city-goals-view.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { emptyTown, readTown } from '../../public/golf/js/town-progress.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}
const session = (extra = {}) => ({ phoneOpened: false, mapOpened: false, postcards: 0, ...extra });
const roam = (unlocked = false) => ({ teeFavor: { unlocked } });

test('goal and landmark ids are unique, every goal pays, and the starter path comes first', () => {
  assert.equal(new Set(GOALS.map((g) => g.id)).size, GOALS.length);
  assert.equal(new Set(LANDMARKS.map((l) => l.id)).size, LANDMARKS.length);
  assert.ok(GOALS.every((g) => g.reward > 0 && g.hint.length > 20 && typeof g.done === 'function'));
  const starters = GOALS.filter((g) => g.starter).map((g) => g.id);
  assert.deepEqual(starters, ['cora', 'phone', 'map', 'fare', 'slicedBread', 'townJob']);
  assert.deepEqual(GOALS.slice(0, starters.length).map((g) => g.id), starters);
  assert.ok(LANDMARKS.every((l) => (l.place || l.atlas) && l.clue && l.fact));
  // The top rank needs most, but not all, of the goals and landmarks.
  assert.ok(RANKS.at(-1).points <= GOALS.length + LANDMARKS.length);
});

test('a saved goals record keeps only known, unique ids', () => {
  const read = readGoals({ claimed: ['cora', 'cora', 'nope', 7, 'phone'], landmarks: ['courthouse', 'atlantis'], tracked: 'home' });
  assert.deepEqual(read, { claimed: ['cora', 'phone'], landmarks: ['courthouse'], tracked: 'home' });
  assert.deepEqual(readGoals(null), emptyGoals());
  assert.equal(readGoals({ tracked: 'moon' }).tracked, null);
});

test('rewards and finder’s fees are paid once and never past the wallet cap', () => {
  const goals = emptyGoals();
  assert.deepEqual(goalAction(goals, { type: 'goal-reward', id: 'phone' }, 1000), { status: 'goal-paid', delta: 20 });
  assert.deepEqual(goalAction(goals, { type: 'goal-reward', id: 'phone' }, 1000), { status: 'already-paid', delta: 0 });
  assert.deepEqual(goalAction(goals, { type: 'goal-reward', id: 'home' }, 30), { status: 'goal-paid', delta: 30 });
  assert.deepEqual(goalAction(goals, { type: 'goal-reward', id: 'free-money' }, 1000).status, 'unavailable');
  assert.deepEqual(goalAction(goals, { type: 'landmark-found', id: 'courthouse' }, 1000), { status: 'landmark-paid', delta: LANDMARK_FEE });
  assert.equal(goalAction(goals, { type: 'landmark-found', id: 'courthouse' }, 1000).status, 'already-paid');
  assert.equal(goalAction(goals, { type: 'landmark-found', id: 'area51' }, 1000).status, 'unavailable');
  assert.equal(goalPoints(goals), 3);
  assert.equal(goalAction(goals, { type: 'goal-track', id: 'story' }, 0).status, 'tracked');
  assert.equal(goals.tracked, 'story');
  goalAction(goals, { type: 'goal-reward', id: 'story' }, 1000);
  assert.equal(goals.tracked, null, 'a finished goal stops being tracked');
});

test('goal actions go through the wallet, persist and survive a reload', async () => {
  const storage = memoryStorage();
  const wallet = new LocalWallet(storage, (work) => work());
  const start = wallet.cash;
  assert.equal((await wallet.updateTown({ type: 'goal-reward', id: 'cora' })).status, 'goal-paid');
  assert.equal((await wallet.updateTown({ type: 'goal-reward', id: 'cora' })).delta, 0);
  assert.equal((await wallet.updateTown({ type: 'landmark-found', id: 'slicedBread' })).delta, LANDMARK_FEE);
  assert.equal(wallet.cash, start + 50 + LANDMARK_FEE);
  const again = new LocalWallet(storage, (work) => work());
  assert.deepEqual(again.town.goals.claimed, ['cora']);
  assert.deepEqual(again.town.goals.landmarks, ['slicedBread']);
  assert.deepEqual(readTown({}).goals, emptyGoals());
  assert.deepEqual(emptyTown().goals, emptyGoals());
});

test('the guided start walks the starter goals in order, then stays quiet unless a goal is tracked', () => {
  const goals = emptyGoals();
  const town = emptyTown();
  assert.equal(currentGoal(goals).id, 'cora');
  assert.deepEqual(newlyDone(goals, goalSnapshot(goals, roam(false), town, session())).map((g) => g.id), []);
  assert.deepEqual(newlyDone(goals, goalSnapshot(goals, roam(true), town, session({ phoneOpened: true }))).map((g) => g.id), ['cora', 'phone']);
  for (const id of ['cora', 'phone']) goalAction(goals, { type: 'goal-reward', id }, 1000);
  assert.equal(currentGoal(goals).id, 'map');
  for (const id of ['map', 'fare', 'slicedBread', 'townJob']) goalAction(goals, { type: 'goal-reward', id }, 1000);
  assert.equal(currentGoal(goals), null);
  goalAction(goals, { type: 'goal-track', id: 'home' }, 0);
  assert.equal(currentGoal(goals).id, 'home');
});

test('goals read real progress: trips, town jobs, scores, cars, homes, the tape and landmarks', () => {
  const goals = emptyGoals();
  const town = emptyTown();
  town.streetJobs.records.parkShuttle = { completed: 5, stars: 3, bestMs: 60000 };
  town.jobs.market = 2; town.jobs.league = 3;
  town.best.bowling = 87;
  town.bays[0] = { id: 'dealer:abc123', kind: 'rally' };
  town.tape.chapter = 5;
  town.circuits.parkLane = { tier: 1 };
  Object.assign(town.tally, { holes: 3, escapes: 1, flights: 1 });
  town.streetJobs.riders.nora = { rides: 2, trust: 6, heard: [], last: null };
  const snap = goalSnapshot(goals, roam(true), town, session({ phoneOpened: true, mapOpened: true, postcards: 1, phoneHomes: () => 1 }),
    ['slicedBread', 'courthouse', 'museum', 'simpsonPark', 'chilliBay', 'library']);
  const done = newlyDone(goals, snap).map((g) => g.id);
  assert.deepEqual(done, GOALS.map((g) => g.id), 'everything in this snapshot is complete');
  // A goal whose check throws (a missing system) is simply not done.
  const broken = { ...snap, get best() { throw new Error('no scores'); } };
  assert.ok(!newlyDone(emptyGoals(), broken).some((g) => g.id === 'fastLane'));
});

test('ranks climb with points and say how far the next one is', () => {
  assert.deepEqual(rankFor(0), { index: 0, name: 'Newcomer', next: 'Visitor', toNext: 3 });
  assert.equal(rankFor(7).name, 'Local');
  assert.equal(rankFor(11).toNext, 1);
  assert.deepEqual(rankFor(999), { index: RANKS.length - 1, name: 'Hometown legend', next: null, toNext: 0 });
});

test('landmarks are discovered inside their own ring, once', () => {
  const goals = emptyGoals();
  const spots = new Map([['courthouse', [211, 1674, 45]], ['library', [233, 1864]]]);
  assert.deepEqual(landmarksNear(goals, spots, 211 + 40, 1674), ['courthouse']);
  assert.deepEqual(landmarksNear(goals, spots, 211 + 50, 1674), []);
  assert.deepEqual(landmarksNear(goals, spots, 233, 1864 + 30), ['library']);
  assert.deepEqual(landmarksNear(goals, spots, 233, 1864 + 33), [], 'the default ring is 32 m');
  goals.landmarks.push('courthouse');
  assert.deepEqual(landmarksNear(goals, spots, 211, 1674), []);
});

test('after the starters the HUD suggests the closest of the next open goals and drops the ones passed over', () => {
  const goals = emptyGoals();
  goals.claimed.push(...GOALS.filter((g) => g.starter).map((g) => g.id));
  assert.equal(currentGoal(goals), null, 'nothing is tracked by itself after the starters');
  const open = GOALS.filter((g) => !g.starter).map((g) => g.id);
  const reach = (near) => (g) => (g.id === near ? 50 : 900);
  assert.equal(suggestGoal(goals, reach(open[2])).id, open[2]);
  assert.equal(suggestGoal(goals, reach(open.at(-1))).id, open[0], 'a late goal is not offered before the early ones');
  assert.notEqual(suggestGoal(goals, reach(open[2]), new Set([open[2]])).id, open[2]);
  assert.ok(suggestGoal(goals, () => null), 'goals without a place still count');
  goals.claimed.push(...open);
  assert.equal(suggestGoal(goals, () => 1), null);
});

test('a cracked vault counts as a town job, and a replayed edition does not take back the story', () => {
  const town = emptyTown();
  town.moonlight = 9000;
  Object.assign(town.tape, { chapter: 1, resume: 5 });
  const snap = goalSnapshot(emptyGoals(), roam(true), town, session(), []);
  assert.equal(snap.townJobs, 1);
  assert.equal(snap.tapeChapter, 5);
});

test('goals, tasks and landmark notes name the controls of the device in hand', () => {
  const page = (device) => Object.assign(Object.create(CityGoals.prototype), { r: { device, time: 0, player: { x: 0, z: 0 }, streetJobs: null }, town: { state: emptyTown(), nearestJob: () => null } });
  for (const device of ['keys', 'pad', 'touch']) {
    const said = [...GOALS.map((g) => page(device).task(g)), ...GOALS.map((g) => forDevice(g.hint, device)), ...LANDMARKS.map((l) => forDevice(l.fact, device))];
    for (const text of said) {
      assert.doesNotMatch(text, /[{}]/, text);
      if (device !== 'keys') assert.doesNotMatch(text, /\b(press|hold) (E|N|M|B)\b|\(B\)|\bclick\b/i, device + ': ' + text);
      if (device === 'touch') assert.doesNotMatch(text, /\bpress\b|D-pad|tap Use/i, text);
    }
  }
  assert.equal(forDevice('{Use} beside Nora, or {horn}.', 'touch'), 'Tap the action button beside Nora, or tap Horn.');
  assert.equal(forDevice('{Use} beside Nora, or {horn}.', 'keys'), 'Press E beside Nora, or honk (B).');
  assert.equal(forDevice('{nothing}', 'touch'), '{nothing}');
});

test('goals finished out of order do not bring the same text twice', () => {
  const messages = [];
  const goals = Object.assign(Object.create(CityGoals.prototype), { r: { phone: { messages, text: (from, text) => messages.push({ from, text }) } }, town: { state: { ...emptyTown(), goals: emptyGoals() } } });
  Object.defineProperty(goals, 'state', { value: { ...emptyGoals(), claimed: ['cora'] } });
  goals.nudge();
  assert.equal(messages.length, 1);
  goals.state.claimed.push('fare'); // the phone is still the next goal
  goals.nudge();
  assert.equal(messages.length, 1);
  goals.state.claimed.push('phone');
  goals.nudge();
  assert.equal(messages.length, 2);
});
