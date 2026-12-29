import assert from 'node:assert/strict';
import test from 'node:test';
import { CODE_KEY, GENERATION, JOURNAL, PREPARING, createCloud, snapshot } from '../../public/golf/js/cloud-save.js';
import { Crime } from '../../public/golf/js/local-crime.js';
import { GUNS } from '../../public/golf/js/local-guns.js';
import { NeighborGreeting } from '../../public/golf/js/neighbor.js';
import { Collection, EDITIONS } from '../../public/golf/js/pawn-collection.js';
import { Hangers } from '../../public/golf/js/retail.js';

const ARSENAL = 'cta.arsenal.v1', PAWN = 'cta.pawn-paint.v1';
const HANGERS = 'cta.shop-hangers.v1', FAVORITES = 'cta.localFavorites.v1';
const original = {
  [CODE_KEY]: 'account_a', [GENERATION]: '{"revision":7,"account":4}',
  'cta.wallet.v1': '{"cash":735}', 'cta.sparring.wins.v1.2': '3',
  [ARSENAL]: '{"owned":["glock"],"rounds":{"glock":4}}', [PAWN]: '{"pistol":1}',
  [HANGERS]: '[[0,1,2,true],null,null]', [FAVORITES]: '["library"]',
  'cta.stations.v1': '[]', 'cta.mute': '1',
};

function memory(seed = original) {
  const data = new Map(Object.entries(seed)), writes = [];
  const storage = {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { writes.push(key); data.set(key, value); },
    removeItem(key) { writes.push(key); data.delete(key); },
  };
  return { storage, data, writes };
}

const malformed = {
  [ARSENAL]: [
    [], { length: 1 }, { owned: { length: 1 } }, { owned: { 0: 'glock', length: 1 } }, { owned: { length: 0 } },
    { owned: 'glock' }, { owned: null }, { owned: ['glock', null] }, { owned: [['glock']] },
    { owned: ['glock', 'glock'] }, { owned: ['pistol'] }, { owned: ['constructor'] },
    { gun: null }, { gun: {} }, { gun: 'unknown' }, { owned: ['glock'], gun: 'ak' },
    { owned: ['ak'], gun: 'glock' }, { owned: ['ak'], rounds: { glock: 0 } },
    { owned: ['ak'], gun: 'ak', extra: true }, { owned: [], gun: 'ak' }, { rounds: { ak: 0 } },
    { rounds: [] }, { rounds: null }, { rounds: { unknown: 0 } }, { rounds: { glock: '3' } },
    { rounds: { glock: -1 } }, { rounds: { glock: 0.5 } }, { owned: ['glock'], rounds: { ak: 1 } },
    ...GUNS.map(({ id, mag }) => ({ owned: [id], gun: id, rounds: { [id]: mag + 1 } })),
    { stash: '1' }, { stash: -1 }, { stash: 1.2 }, { stash: Number.MAX_SAFE_INTEGER + 1 },
  ],
  [PAWN]: [
    [], { glock: 1 }, { pistol: 0, rifle: EDITIONS.length }, { pistol: '2' }, { shotgun: -1 },
    { revolver: 0.5 }, { hunting: null }, { sniper: {} }, { ['__proto__']: 0 },
  ],
  [HANGERS]: [
    {}, { 0: [0, 0, 0, true] }, [null, null, null, null], [false], [[0, 0, 0]], [[0, 0, 0, true, 0]],
    [[-2, 0, 0, false]], [[3, 1, 1, true]], [[1, 10, 0, false]], [[1, 0, 6, true]],
    [[1, 0.5, 0, false]], [[0, 0, 0, false], null, [1, 2, 3, 1]],
  ],
  [FAVORITES]: [{}, { coffee: true }, ['coffee', 'coffee'], ['coffee', 'unknown'], [null], [['coffee']], ['__proto__']],
};

for (const [key, cases] of Object.entries(malformed)) {
  test(key + ' rejects a damaged member before touching any local state', async t => {
    const { storage, data, writes } = memory();
    const before = new Map(data), reload = t.mock.fn();
    for (const value of cases) {
      const incoming = { 'cta.wallet.v1': '{"cash":1}', [key]: JSON.stringify(value) };
      const cloud = createCloud({ online: true, request: async code => ({ code, data: incoming }) });
      assert.deepEqual(await cloud.loadCode('account_b', storage, reload),
        { ok: false, status: 'malformed' }, incoming[key]);
      assert.equal(await cloud.applySave(storage, incoming), 'malformed', incoming[key]);
      assert.deepEqual(writes, [], 'even preparation and rollback writes are forbidden');
      assert.deepEqual(data, before);
      assert.equal(reload.mock.callCount(), 0);
      assert.equal(cloud.saveStatus(storage), 'ready');
    }
  });
}

test('a damaged local inventory cannot overwrite a good save and can still be replaced explicitly', async t => {
  const { storage, writes } = memory({ ...original, [ARSENAL]: '{"owned":{"length":1}}' });
  const request = t.mock.fn(async code => ({ code, data: { [ARSENAL]: '{"owned":["glock"]}' } }));
  const cloud = createCloud({ online: true, request }), reload = t.mock.fn();
  assert.equal(cloud.saveStatus(storage), 'malformed');
  assert.equal(await cloud.push(storage, { force: true }), false);
  assert.equal(await cloud.newAccount(storage, reload), false);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(reload.mock.callCount(), 0);
  assert.deepEqual(writes, []);
  assert.deepEqual(await cloud.loadCode('account_a', storage, reload), { ok: true, status: 'loaded' });
  assert.equal(storage.getItem(ARSENAL), '{"owned":["glock"]}');
  assert.equal(createCloud().saveStatus(storage), 'ready');
  assert.equal(reload.mock.callCount(), 1);
});

// Keep the constructor's inventory read, skipping only the UI and input listeners.
class InventoryReader extends Crime {
  mount() {}
}

function readInventory(storage) {
  const getStorage = () => storage;
  const crime = new InventoryReader({}, getStorage);
  assert.equal(crime.refreshInventory({ forDisplay: true }), true);
  return { crime, neighbor: new NeighborGreeting(getStorage) };
}

const stops = ['coffee', 'drivein', 'welcomeCenter', 'gallery', 'dealer', 'careers',
  'resale', 'ymca', 'library', 'lanes', 'cinema', 'pizza'];
const full = {
  [ARSENAL]: JSON.stringify({
    owned: GUNS.map(g => g.id), gun: 'minigun', rounds: Object.fromEntries(GUNS.map(g => [g.id, g.mag])), stash: 3,
  }),
  [PAWN]: JSON.stringify(Object.fromEntries(Object.keys(new Collection(memory({}).storage).selected)
    .map(key => [key, EDITIONS.length - 1]))),
  [HANGERS]: '[[-1,0,0,false],null,[2,9,5,true]]',
  [FAVORITES]: JSON.stringify(stops),
};
const legacy = {
  [ARSENAL]: '{"owned":["glock","ak"],"rounds":{"ak":0}}',
  [PAWN]: '{"shotgun":2}', [HANGERS]: '[null,[1,2,3,true]]', [FAVORITES]: '["cinema","coffee"]',
};
const empty = { [ARSENAL]: '{}', [PAWN]: '{}', [HANGERS]: '[]', [FAVORITES]: '[]' };

test('legacy arsenals without the starter round-trip without adding a selection or rounds', async t => {
  for (const raw of [
    '{"owned":["ak"],"rounds":{"ak":0}}',
    '{"owned":["ak"],"gun":"ak"}',
    '{ "owned": ["ak", "mp5"] }',
  ]) {
    const { storage } = memory();
    const incoming = { [ARSENAL]: raw };
    assert.ok(!(await createCloud({ online: false }).applySave(storage, incoming)), raw);
    assert.equal(storage.getItem(ARSENAL), raw);

    let uploaded;
    const sender = createCloud({ online: true, request: async (code, body) => {
      uploaded = JSON.parse(body);
      return { code };
    } });
    assert.equal(sender.saveStatus(storage), 'ready');
    assert.equal(await sender.push(storage), true);
    assert.deepEqual(uploaded, incoming);

    const { storage: restored } = memory({});
    const receiver = createCloud({ online: true, request: async code => ({ code, data: uploaded }) });
    const reload = t.mock.fn();
    assert.deepEqual(await receiver.loadCode('account_a', restored, reload), { ok: true, status: 'loaded' });
    assert.equal(reload.mock.callCount(), 1);
    assert.deepEqual(snapshot(restored), incoming);
  }
});

test('a guest can apply empty slots and an empty owned list without creating a key or rewriting defaults', async () => {
  const { storage } = memory({});
  const incoming = {
    [ARSENAL]: '{"owned":[],"rounds":{},"stash":0}', [PAWN]: '{"pistol":0}',
    [HANGERS]: '[null,null,null]', [FAVORITES]: '[]',
  };
  const cloud = createCloud({ online: false });
  assert.ok(!(await cloud.applySave(storage, incoming)));
  const { crime } = readInventory(storage);
  assert.deepEqual(crime.owned, ['glock']);
  assert.deepEqual(crime.rounds, {});
  assert.equal(storage.getItem(CODE_KEY), null);
  assert.deepEqual(snapshot(storage), incoming);
});

for (const [name, incoming] of Object.entries({ full, legacy, empty, blank: {} })) {
  test(name + ' inventory survives a load, the game readers and a fresh upload', async t => {
    const { storage } = memory(), reload = t.mock.fn();
    const loader = createCloud({ online: true, request: async code => ({ code, data: incoming }) });
    assert.deepEqual(await loader.loadCode('account_b', storage, reload), { ok: true, status: 'loaded' });
    assert.equal(reload.mock.callCount(), 1);
    assert.equal(storage.getItem(CODE_KEY), 'account_b');
    assert.equal(storage.getItem('cta.mute'), '1');
    assert.equal(storage.getItem(PREPARING), null);
    assert.equal(storage.getItem(JOURNAL), null);
    assert.deepEqual(snapshot(storage), incoming);

    const { crime, neighbor } = readInventory(storage);
    const arsenal = JSON.parse(incoming[ARSENAL] ?? '{}');
    const owned = arsenal.owned?.length ? arsenal.owned : ['glock'];
    assert.deepEqual(crime.owned, owned);
    assert.ok(crime.owned.includes(crime.gun));
    assert.equal(crime.gun, arsenal.gun ?? owned[0]);
    assert.deepEqual(crime.rounds, arsenal.rounds ?? (arsenal.owned?.length ? {} : { glock: 15 }));
    assert.equal(crime.stash, arsenal.stash ?? 0);
    assert.deepEqual([...neighbor.visited], JSON.parse(incoming[FAVORITES] ?? '[]'));
    assert.equal(neighbor.progress.total, stops.length);
    const paint = JSON.parse(incoming[PAWN] ?? '{}');
    const { selected } = new Collection(storage);
    for (const id of Object.keys(selected)) assert.equal(selected[id], paint[id] ?? 0);
    const slots = JSON.parse(incoming[HANGERS] ?? '[]');
    assert.deepEqual(new Hangers(storage).slots, [0, 1, 2].map(i => slots[i] ?? null));

    const uploads = [];
    const fresh = createCloud({ online: true, request: async (code, body) => {
      uploads.push([code, JSON.parse(body)]);
      return { code };
    } });
    assert.equal(fresh.saveStatus(storage), 'ready');
    assert.equal(await fresh.push(storage, { force: true }), true);
    assert.deepEqual(uploads, [['account_b', incoming]]);
  });
}
