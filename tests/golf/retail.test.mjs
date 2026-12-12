import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { canEnter, interiorEnv, layoutFor, INTERIOR } from '../../public/golf/js/interiors.js';
import { townStations, stationRoom } from '../../public/golf/js/town-stations.js';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { ECONOMY, LocalWallet } from '../../public/golf/js/roam-economy.js';
import {
  arcadeAvailable,
  arcadeTenant,
  COLLECTIONS,
  Hangers,
  StarRun,
  TENANTS,
  tryGarments,
} from '../../public/golf/js/retail.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (u) => new Response(await readFile(new URL(u))));
const shops = world.course.buildings.filter(arcadeTenant);
function prepare(b) {
  const layout = layoutFor(b, b.id),
    env = interiorEnv(layout);
  return { b, layout, env, stations: townStations(b, layout, env) };
}

test('only the two unlabelled commercial tenants host the original arcade games', () => {
  assert.deepEqual(shops.map((b) => arcadeTenant(b).key).sort(), ['comet', 'orbit']);
  for (const b of shops) {
    assert.ok(canEnter(world, b));
    for (const change of [
      { kind: 'school' },
      { kind: 'house' },
      { name: 'Other tenant' },
      { venue: 'supercenter' },
      { door: [0, 0] },
      { closed: true },
    ]) {
      assert.equal(arcadeTenant({ ...b, ...change }), null);
    }
    assert.equal(canEnter({ safeZoneAt: () => ({ kind: 'school' }) }, b), false);
  }
});

test('both new rooms have non-overlapping shop furnishings and two actions reachable from the entry', () => {
  for (const b of shops) {
    const { layout, env, stations } = prepare(b);
    assert.deepEqual(
      stations.map((s) => s.id),
      ['retail-arcade', 'retail-fitting'],
    );
    assert.ok(layout.props.filter((p) => p.stock).length >= 2);
    for (const prop of layout.props) {
      assert.ok(env.blocked(prop.x, prop.z));
      for (const q of layout.props) {
        if (q === prop) continue;
        assert.ok(
          Math.abs(prop.x - q.x) + 1e-6 >= (prop.w + q.w) / 2 || Math.abs(prop.z - q.z) + 1e-6 >= (prop.d + q.d) / 2,
        );
      }
    }
    const [x, z] = layout.entry,
      queue = [[0, 0]],
      seen = new Set(['0,0']),
      reached = new Set();
    for (const [i, j] of queue) {
      const a = x + i * 0.24,
        c = z + j * 0.24;
      for (const s of stations) {
        if (Math.hypot(a - s.x, c - s.z) > 0.2) continue;
        assert.equal(stationRoom(layout, a, c), s.room);
        const p = { mode: 'interior', local: [a, c] };
        assert.equal(pickInteraction(p, stations)?.id, s.id);
        reached.add(s.id);
      }
      if (reached.size === 2) break;
      for (const [u, v] of [
        [i - 1, j],
        [i + 1, j],
        [i, j - 1],
        [i, j + 1],
      ]) {
        const key = u + ',' + v;
        if (seen.has(key) || env.blocked(x + u * 0.24, z + v * 0.24, INTERIOR.avatarRadius + 0.02)) continue;
        seen.add(key);
        queue.push([u, v]);
      }
    }
    assert.equal(reached.size, 2);
  }
});

test('fitting all twelve looks leaves face, hair and complexion intact', () => {
  const look = [5, 2, 0, 18],
    style = { face: 11, outfit: -1, pack: false };
  for (const choices of Object.values(COLLECTIONS)) {
    assert.equal(choices.length, 3);
    for (const [, ...clothes] of choices) {
      const result = tryGarments(look, style, clothes);
      assert.deepEqual(result, {
        look: [5, clothes[1], clothes[2], 18],
        style: { face: 11, outfit: clothes[0], pack: clothes[3] },
      });
    }
  }
  assert.deepEqual(look, [5, 2, 0, 18]);
  assert.deepEqual(style, { face: 11, outfit: -1, pack: false });
});

test('hangers persist across stores and reloads, reject corrupt entries and stay usable offline', () => {
  let raw = '[null,[34,12,"red",0],[2,3,4,true]]';
  const storage = {
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v;
    },
  };
  const a = new Hangers(storage),
    b = new Hangers(storage);
  assert.deepEqual(a.slots, [null, null, [2, 3, 4, true]]);
  for (const invalid of [[-2, 0, 1, false], [1, 99, 1, true], [1, 1, 6, true], [1, 2, 2, 1], null])
    assert.equal(a.save(1, invalid), false);
  assert.equal(a.save(3, [1, 2, 3, false]), false);
  assert.ok(a.save(0, [1, 0, 3, false]));
  assert.ok(b.save(1, [-1, 2, 0, false]));
  assert.deepEqual(new Hangers(storage).slots, [
    [1, 0, 3, false],
    [-1, 2, 0, false],
    [2, 3, 4, true],
  ]);
  const offline = new Hangers({
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  });
  assert.equal(offline.save(0, [1, 0, 3, true]), false);
  assert.deepEqual(offline.slots[0], [1, 0, 3, true]);
});

test('both ribbons reward deliberate timing, ignore repeated input and end after two misses or timeout', () => {
  for (const shop of TENANTS) {
    const game = new StarRun(shop);
    game.start(0);
    assert.equal(game.tap(0.1), undefined);
    for (let i = 0; i < shop.targets.length; i++) {
      const time = game.began + game.sweep * (shop.key === 'orbit' && i % 2 === 0 ? 1 - game.zone : game.zone);
      assert.equal(game.tap(time), 'hit');
      assert.equal(game.tap(time), undefined);
    }
    assert.equal(game.state, 'won');
    game.sample(80);
    assert.equal(game.state, 'won');
    const lost = new StarRun(shop);
    lost.start(0);
    assert.equal(lost.tap(0.3), 'miss');
    assert.equal(lost.tap(0.32), undefined);
    assert.equal(lost.tap(3.8), 'miss');
    assert.equal(lost.state, 'lost');
    const timed = new StarRun(shop);
    timed.start(10);
    timed.sample(10 + timed.duration);
    assert.equal(timed.state, 'lost');
  }
});

test('payout rechecks access under the wallet lock, including cancellation and shared register cooldown', async () => {
  const inside = prepare(shops[0]);
  const counter = inside.stations[0];
  const player = { x: inside.b.door[0], z: inside.b.door[1], mode: 'interior', health: 100, local: [counter.x, counter.z] };
  const r = { inside, world, player, canEnter: (b) => canEnter(world, b) };
  const town = { state: {}, r, candidates: () => inside.stations };
  const live = () => arcadeAvailable(town, inside);
  assert.equal(live(), true);
  for (const blocked of [
    { paused: true },
    { inside: null },
    { economyBusy: true },
    { heatState: { level: 1 } },
    { streetJobs: { active: true } },
    { world: { safeZoneAt: () => ({}) } },
  ]) {
    assert.equal(arcadeAvailable({ ...town, r: { ...r, ...blocked } }, inside), false);
  }
  assert.equal(arcadeAvailable({ ...town, state: { active: {} } }, inside), false);
  let work;
  const wallet = new LocalWallet(
    { getItem: () => null },
    (fn) =>
      new Promise((resolve) => {
        work = () => resolve(fn());
      }),
  );
  const canceled = wallet.claimRegister(live, () => 0);
  player.local = inside.layout.entry;
  work();
  assert.equal((await canceled).status, 'canceled');
  player.local = [counter.x, counter.z];
  const win = wallet.claimRegister(live, () => 0);
  work();
  assert.equal((await win).earned, ECONOMY.payout);
  const repeat = wallet.claimRegister(live, () => 5);
  work();
  assert.equal((await repeat).status, 'restocking');
  assert.equal(wallet.cash, ECONOMY.startingCash + ECONOMY.payout);
});
