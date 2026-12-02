import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bowling,
  BowlingCard,
  RiverRelay,
  SignalBox,
  turnTile,
} from '../../public/golf/js/town-games.js';
import {
  JOBS,
  LapSwim,
  PAINTS,
  emptyTown,
  readTown,
  townAction,
} from '../../public/golf/js/town-progress.js';
import { LocalWallet, WALLET_KEY, storeCheckout } from '../../public/golf/js/roam-economy.js';
import { layoutFor, interiorEnv } from '../../public/golf/js/interiors.js';
import { newAvatar, avatarStep } from '../../public/golf/js/avatar.js';
import { townStations } from '../../public/golf/js/town-stations.js';
import { Peds } from '../../public/golf/js/peds.js';
import { readFileSync } from 'node:fs';
import { loadWorld } from '../../public/golf/js/world.js';
import { seeded } from './drive-helpers.mjs';
import { townWorld } from './peds-helpers.mjs';

function cardFor(rolls) {
  const card = new BowlingCard();
  for (const n of rolls) assert.equal(card.roll(n), true, 'legal roll ' + n);
  return card;
}
test('ten-pin scorekeeping waits for bonuses and handles perfect, spare and open games', () => {
  const perfect = cardFor(Array(12).fill(10));
  assert.equal(perfect.done, true);
  assert.deepEqual(
    perfect.totals(),
    Array.from({ length: 10 }, (_, i) => (i + 1) * 30)
  );
  assert.equal(perfect.roll(1), false);
  assert.equal(cardFor(Array(21).fill(5)).totals().at(-1), 150);
  assert.equal(cardFor(Array(20).fill(0)).totals().at(-1), 0);
  const pending = cardFor([10, 10]);
  assert.equal(pending.totals()[0], null);
  pending.roll(4);
  assert.equal(pending.totals()[0], 24);
  const tenth = cardFor([...Array(18).fill(0), 10, 7]);
  assert.equal(tenth.roll(4), false);
  assert.equal(tenth.roll(3), true);
  assert.equal(tenth.marks(tenth.frames[9], 9), 'X 7 /');
  assert.equal(tenth.totals()[9], 20);
  const fill = cardFor([...Array(18).fill(0), 0, 10, 10]);
  assert.equal(fill.marks(fill.frames[9], 9), '– / X');
});
test('bowling aim and release change the standing pins and a gutter leaves the rack intact', () => {
  const play = (aim) => {
    const g = new Bowling();
    g.shift(aim);
    g.action();
    for (let i = 0; i < 180; i++) g.step(1 / 60);
    return g;
  };
  assert.equal(play(0).card.frames[0][0], 10);
  const gutter = play(20);
  assert.equal(gutter.card.frames[0][0], 0);
  assert.ok(gutter.standing.every(Boolean));
});
test('River Relay rewards steering through gates and ends a run on hull loss or delivery time', () => {
  const g = new RiverRelay(() => 0.5);
  g.action();
  while (!g.done) g.step(1 / 60, 0);
  assert.equal(g.hull, 3);
  assert.ok(g.score >= 2000);
  const missed = new RiverRelay(() => 0.5);
  missed.action();
  while (!missed.done) missed.step(1 / 60, 1);
  assert.equal(missed.hull, 0);
  assert.ok(missed.time < 45);
});
test('every Signal Box yard can be dispatched from its playable scrambled board', () => {
  const paths = [
    [0, 1, 5, 6, 10, 11],
    [4, 0, 1, 5, 9, 10, 6, 7, 11],
    [8, 4, 5, 1, 2, 6, 10, 11, 7],
  ];
  for (const seed of [1, 3, 7, 23, 121]) {
    const g = new SignalBox(seeded(seed));
    for (const [level, path] of paths.entries()) {
      assert.equal(g.trace().complete, false);
      for (const [i, cell] of path.entries()) {
        if (g.phase !== 'switching') break;
        const dir = (a, b) => (b === a - 4 ? 0 : b === a + 1 ? 1 : b === a + 4 ? 2 : 3);
        const target =
          (1 << (i ? dir(cell, path[i - 1]) : 3)) |
          (1 << (i + 1 < path.length ? dir(cell, path[i + 1]) : 1));
        for (let n = 0; n < 4 && g.tiles[cell] !== target && g.phase === 'switching'; n++)
          g.action(cell);
      }
      assert.equal(g.trace().complete, true);
      if (level < 2) g.action();
    }
    assert.equal(g.done, true);
    assert.ok(g.score > 0);
  }
  assert.equal(turnTile(9), 3);
});
function walletFixture() {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  let lock = Promise.resolve();
  const serial = (fn) => (lock = lock.then(fn));
  return { storage, wallet: () => new LocalWallet(storage, serial) };
}
test('old wallets keep their cash, and competing garage check-ins cannot spend or occupy the same bay twice', async () => {
  const f = walletFixture();
  f.storage.setItem(WALLET_KEY, JSON.stringify({ cash: 180, readyAt: 73 }));
  const a = f.wallet(),
    b = f.wallet();
  const car = { id: 'park:7', kind: 'coupe', colour: 0x123456, condition: 62 };
  assert.equal(a.cash, 180);
  assert.equal(a.town.bays.length, 4);
  assert.equal((await a.keepCar(0, car, () => false)).status, 'unavailable');
  let deposits = 0;
  const accept = () => {
    deposits++;
    return true;
  };
  const results = await Promise.all([
    a.keepCar(0, car, accept),
    b.keepCar(0, { ...car, id: 'park:4' }, accept),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    ['stored', 'occupied']
  );
  assert.equal(deposits, 1);
  assert.equal((await b.keepCar(1, car, accept)).status, 'occupied');
  for (const result of await Promise.all([
    a.updateTown({ type: 'tune', slot: 0, id: car.id }),
    b.updateTown({ type: 'tune', slot: 0, id: car.id }),
  ]))
    assert.ok(['serviced', 'unchanged'].includes(result.status));
  await a.updateTown({ type: 'paint', slot: 0, id: car.id, paint: 'Pine green' });
  await b.updateTown({ type: 'repair', slot: 0, id: car.id });
  const reload = f.wallet();
  assert.equal(reload.cash, 75);
  assert.equal(reload.readyAt, 73);
  assert.deepEqual(reload.town.bays[0], {
    ...car,
    tune: true,
    colour: PAINTS['Pine green'],
    condition: 100,
  });
  assert.equal(
    (await reload.updateTown({ type: 'release', slot: 0, id: 'park:4' })).status,
    'unavailable'
  );
});
test('jobs resume in another browser tab and pay only once per final hand-in', async () => {
  const f = walletFixture();
  const a = f.wallet(),
    b = f.wallet();
  for (const [id, job] of Object.entries(JOBS)) {
    assert.equal((await a.updateTown({ type: 'job-start', id })).status, 'started');
    const run = a.town.active.run;
    for (let stage = 0; stage < job.steps.length - 1; stage++) {
      const ticket = {id, stage, run};
      if (job.steps[stage][1] === 'hoops') await b.updateTown({type:'score', id:'hoops', score:3, venue:'ymca', job:ticket});
      else await b.updateTown({type:'job-step', ...ticket});
    }
    const end = { type: 'job-step', id, stage: job.steps.length - 1, run };
    const both = await Promise.all([a.updateTown(end), b.updateTown(end)]);
    assert.deepEqual(
      both.map((x) => x.status),
      ['completed', 'unavailable']
    );
  }
  const reload = f.wallet();
  assert.equal(reload.cash, 100 + Object.values(JOBS).reduce((sum, j) => sum + j.pay, 0));
  assert.equal(reload.town.active, null);
  const data = emptyTown();
  data.active = { id: 'no-such-job', stage: -1 };
  assert.equal(readTown(data).active, null);
  assert.equal(townAction(data, 0, { type: 'score', id: 'river', score: -1 }).status, 'unavailable');
});
test('finishing a game records the score and qualifies the matching job in one wallet write', () => {
  const t = emptyTown();
  const act = (action) => townAction(t, 100, action);
  act({ type: 'job-start', id: 'dispatch' });
  act({ type: 'job-step', ...t.active });
  const ticket = { ...t.active };
  assert.equal(act({ type: 'score', id: 'river', score: 99, job: ticket }).status, 'scored');
  assert.equal(t.active.stage, 1);
  assert.equal(act({ type: 'score', id: 'river', score: 400, job: ticket }).status, 'advanced');
  assert.equal(t.best.river, 400);
  assert.equal(t.active.stage, 2);
  assert.equal(act({ type: 'score', id: 'river', score: 510, job: ticket }).status, 'scored');
  assert.equal(t.best.river, 510);
  const oldRun = t.active.run;
  act({ type: 'job-cancel', id: 'dispatch', run: oldRun });
  act({ type: 'job-start', id: 'dispatch' });
  act({ type: 'job-step', ...t.active });
  assert.equal(act({ type: 'score', id: 'signal', score: 900, job: ticket }).status, 'scored');
  assert.equal(t.active.stage, 1);
});
test('the Chillicothe venue fixtures have reachable controls and six cinema screens', async () => {
  const map = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld(
    '/d/',
    null,
    async (url) => new Response(readFileSync(new URL(String(url).split('/').at(-1), map)))
  );
  const get = (kind) => world.course.buildings.find((b) => b.venue === kind);
  const layouts = new Map();
  for (const kind of [
    'bowling alley',
    'cinema',
    'grocery',
    'coffeehouse',
    'service garage',
    'recreation hall',
    'shopping center',
    'convenience shop',
    'showroom',
    'resale shop', 'drive-in', 'pizzeria', 'pizza market', 'employment center', 'real estate office', 'auto parts showroom',
  ]) {
    const b = get(kind);
    assert.ok(b, kind);
    const layout = layoutFor(b, b.id),
      env = interiorEnv(layout),
      stations = townStations(b, layout, env);
    layouts.set(kind, layout);
    if (kind === 'shopping center') {
      for (const prop of ['shoe-wall','gown-form','dress-rail','fitting-mirror','fabric-samples','bed','sofa'])
        assert.ok(layout.props.some(p => p.kind === prop), prop);
      assert.deepEqual(stations.map(s => [s.id,s.room]), [
        ['swatches','furniture showroom'], ['fitting','formalwear boutique'], ['lift','strength gym'], ['shoes','shoe shop'],
      ]);
    }
    assert.ok(stations.length > 0, kind);
    // Flood from the actual entry using the avatar's full collision radius. Every station must be usable from this component.
    const [ex, ez] = layout.entry,
      grid = 0.3,
      queue = [[0, 0]],
      seen = new Set(['0,0']),
      remaining = new Set(stations);
    for (let n = 0; n < queue.length && remaining.size; n++) {
      const [i, j] = queue[n],
        x = ex + i * grid,
        z = ez + j * grid;
      for (const p of remaining) if (Math.hypot(x - p.x, z - p.z) < 0.31) remaining.delete(p);
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const ni = i + di,
          nj = j + dj,
          key = ni + ',' + nj;
        if (!seen.has(key) && !env.blocked(ex + ni * grid, ez + nj * grid, 0.35)) {
          seen.add(key);
          queue.push([ni, nj]);
        }
      }
    }
    assert.deepEqual(
      [...remaining].map((p) => p.label),
      [],
      kind
    );
    if (kind === 'cinema')
      assert.deepEqual(
        stations
          .filter((s) => s.id.startsWith('film:'))
          .map((s) => s.index)
          .sort(),
        [1, 2, 3, 4, 5, 6]
      );
    const storyFixtures = {
      'resale shop': ['producer','receiver'], 'drive-in': ['choose-side','take'],
      pizzeria: ['handoff'], 'pizza market': ['master'], cinema: ['air'], 'bowling alley': ['take'],
    };
    for (const id of storyFixtures[kind] ?? []) assert.ok(stations.some(s => s.id === id), kind+' '+id);
    if (kind === 'showroom') assert.equal(stations.filter((s) => s.id.startsWith('offer:')).length, 3);
    if (kind === 'bowling alley') {
      assert.ok(stations.some((s) => s.id === 'pool'));
      assert.equal(stations.filter((s) => s.id === 'bowling').length, 24);
      assert.ok(stations.some((s) => s.id === 'river') && stations.some((s) => s.id === 'signal'));
    }
  }
  const fuel = layouts.get('convenience shop');
  assert.ok(fuel.props.some((p) => p.kind === 'guide-rack'));
  assert.ok(storeCheckout(fuel, interiorEnv(fuel)), 'Waystop counter remains usable');
  const museum = get('museum');
  const exhibits = layoutFor(museum, museum.id).props;
  for (const prop of ['bread-slicer-exhibit', 'display-case', 'soda-fountain']) {
    assert.ok(
      exhibits.some((p) => p.kind === prop),
      prop
    );
  }
  assert.equal(layouts.get('cinema').props.filter((p) => p.kind === 'screen').length, 6);
  assert.ok(layouts.get('grocery').props.some((p) => p.kind === 'flower-stand'));
  assert.ok(layouts.get('recreation hall').props.some((p) => p.kind === 'weight-rack'));
});
test('the YMCA lap swimmer can enter, cross deep water twice, and walk out', async () => {
  const map = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld(
    '/d/',
    null,
    async (url) => new Response(readFileSync(new URL(String(url).split('/').at(-1), map)))
  );
  const b = world.course.buildings.find((b) => b.venue === 'recreation hall');
  const l = layoutFor(b, b.id),
    pool = l.pool,
    env = interiorEnv(l);
  assert.equal(pool.length, 22.86);
  const at = (s) => (pool.alongX ? [pool.x + s, pool.z] : [pool.x, pool.z + s]);
  const pos = at(-pool.length / 2 - 0.5),
    a = newAvatar(pos, 0, env),
    lap = new LapSwim();
  let reached = false,
    returned = false,
    swam = false;
  for (let i = 0; i < 3600; i++) {
    const direction = reached ? -1 : 1;
    const x = pool.alongX ? direction : 0,
      z = pool.alongX ? 0 : direction;
    avatarStep(a, { move: [x, z], run: false, jump: false }, env, 1 / 60);
    const fraction = (pool.alongX ? a.x - pool.x : a.z - pool.z) / (pool.length / 2);
    const wet = env.waterAt(a.x, a.z);
    if (lap.step(wet ? fraction : null, a.swimming)) returned = true;
    if (a.swimming) swam = true;
    if (fraction >= 0.91) reached = true;
    if (returned && !wet) break;
  }
  assert.ok(swam && reached && returned);
  assert.equal(env.waterAt(a.x, a.z), null);
  const shortcut = new LapSwim();
  shortcut.step(-0.9, false);
  shortcut.step(0, true);
  shortcut.step(null, false);
  assert.equal(shortcut.step(0.9, false), false);
  assert.equal(shortcut.lengths, 0);
});
test('witnesses react and remember the same player across a host handoff', () => {
  const { world } = townWorld();
  const make = () => new Peds([], world, { rng: seeded(11) });
  const crowd = make();
  crowd.applySnapshot([1, 2, 3].map((id, i) => [id, i * 1.5, 0, 0, 0, [0, 0, 0, 0]]));
  assert.equal(
    crowd.rob(1, { id: 'p2', mode: 'foot', x: 0, z: 0, y: crowd.peds[0].y, health: 100 }),
    true
  );
  assert.equal(crowd.peds[1].state, 'flee');
  assert.equal(crowd.peds[2].state, 'stand');
  const next = make();
  next.applySnapshot(crowd.snapshot());
  const witness = next.peds[1];
  assert.equal(witness.remembers, 2);
  assert.ok(witness.memorySeconds > 0);
  witness.state = 'walk';
  next.step(0.02, { players: [{ id: 'p1', x: 1.5, z: 0 }] });
  assert.equal(witness.state, 'walk');
  next.step(0.02, { players: [{ id: 'p2', x: 1.5, z: 0 }] });
  assert.equal(witness.state, 'flee');
});
