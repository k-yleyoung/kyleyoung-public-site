import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOME_EV, MAX_NET_BYTES, MAX_NET_CARS, MAX_NET_HOMES, NET_KINDS, aliasNumber, decodeHome, encodeHome, isAlias, playerNumber, trimIdFor,
} from '../../public/golf/js/home-net.js';
import { BIKE_KINDS } from '../../public/golf/js/bike-designs.js';
import { modelOf } from '../../public/golf/js/bike-places.js';
import { vehicleTrim, VESPER, PIONEER } from '../../public/golf/js/vehicle.js';

// The relay's vehicle id rule for position messages (local/server.mjs roamPosition) and roam-net's.
const RELAY_ID = /^(?:park|cart|heli|traffic):\d{1,9}$/;
const ROAM_NET_ID = /^(?:(?:park|cart|heli|traffic):\d{1,9}|golf:p\d{1,2}|garage:p[1-9]\d?:[0-3])$/;

test('owned cars get a stable, relay-legal alias per player that avoids ids in use', () => {
  const a = aliasNumber('dealer:abc123', 'p2');
  assert.equal(aliasNumber('dealer:abc123', 'p2'), a, 'stable across sessions');
  assert.notEqual(aliasNumber('dealer:abc123', 'p3'), a, 'another player gets another lane');
  for (const id of ['park:' + a, 'park:' + aliasNumber('dealer:vesper-x', 'p99')]) {
    assert.match(id, RELAY_ID);
    assert.match(id, ROAM_NET_ID);
    assert.equal(isAlias(id), true);
  }
  const taken = new Set([a]);
  const b = aliasNumber('dealer:abc123', 'p2', (n) => taken.has(n));
  assert.ok(b !== a && isAlias('park:' + b));
  assert.equal(isAlias('park:12'), false, 'ordinary parked cars are not aliases');
  assert.equal(isAlias('park:1153006745'), false);
  assert.equal(playerNumber('p7'), 7);
  assert.equal(playerNumber('me'), 1);
});

test('the home event round-trips and old clients can ignore it', () => {
  const alias = aliasNumber('dealer:abc123', 'p2');
  const msg = encodeHome([{ buildingId: 871, door: 0x6d2328 }, { buildingId: 285, door: 0x22324a }],
    [{ alias, home: 285, bay: 3, kind: 'coupe', colour: 0xcc2200, trim: '', condition: 87 },
      { alias: alias + 1, home: null, bay: 0, kind: 'roadster', colour: 0x112233, trim: 'vesper', condition: 100 },
      { alias: alias + 2, home: 871, bay: 0, kind: 'police', colour: 0, trim: '', condition: 100 }]);
  assert.equal(msg.k, HOME_EV);
  assert.equal(msg.c.length, 2, 'police, carts and helicopters are never sent');
  const back = decodeHome(JSON.parse(JSON.stringify(msg)));
  assert.deepEqual(back.homes, [{ buildingId: 871, door: 0x6d2328 }, { buildingId: 285, door: 0x22324a }]);
  assert.deepEqual(back.cars[0], { id: 'park:' + alias, alias, home: 285, bay: 3, kind: 'coupe', colour: 0xcc2200, trim: '', condition: 87 });
  assert.equal(back.cars[1].home, null);
  assert.equal(vehicleTrim('roadster', trimIdFor(back.cars[1].trim, back.cars[1].id)), VESPER.kind === 'roadster' ? VESPER : null);
  assert.equal(vehicleTrim(PIONEER.kind, trimIdFor('crawler', 'park:400000001')), PIONEER);
});

test('the home event stays under the relay size limit and rejects anything malformed', () => {
  const homes = Array.from({ length: 12 }, (_, i) => ({ buildingId: 1000000000 + i, door: 0xffffff }));
  const cars = Array.from({ length: 40 }, (_, i) => ({ alias: 449999000 + i, home: 1000000000 + (i % 8), bay: 9, kind: NET_KINDS[i % NET_KINDS.length], colour: 0xffffff, trim: 'crawler', condition: 100 }));
  const msg = encodeHome(homes, cars);
  assert.equal(msg.h.length, MAX_NET_HOMES);
  assert.ok(msg.c.length <= MAX_NET_CARS && msg.c.length >= 10);
  assert.ok(JSON.stringify({ t: 'ev', ev: { ...msg, from: 'p12' } }).length <= 1024 - 40, 'fits the 1 KB relay limit');
  assert.ok(JSON.stringify(msg).length <= MAX_NET_BYTES);
  const ok = encodeHome([{ buildingId: 5, door: 1 }], [{ alias: 400000123, home: 5, bay: 0, kind: 'car', colour: 2, trim: '', condition: 50 }]);
  assert.ok(decodeHome(ok));
  const bad = (patch) => decodeHome({ ...JSON.parse(JSON.stringify(ok)), ...patch });
  assert.equal(bad({ k: 'other' }), null);
  assert.equal(bad({ v: 0 }), null);
  assert.equal(bad({ h: 'x' }), null);
  assert.equal(bad({ c: [[12, 0, 0, 0, 0, 0, 100]] }), null, 'not an alias');
  assert.equal(bad({ c: [[400000123, 3, 0, 0, 0, 0, 100]] }), null, 'no such home');
  assert.equal(bad({ c: [[400000123, 0, 0, 99, 0, 0, 100]] }), null, 'unknown kind');
  assert.equal(bad({ c: [[400000123, 0, 0, 0, 0, 0, 101]] }), null, 'condition');
  assert.equal(bad({ c: [[400000123, 0, 0, 0, 0, 0, 100], [400000123, 0, 1, 0, 0, 0, 100]] }), null, 'duplicate');
  assert.equal(bad({ h: Array(9).fill([1, 1]) }), null, 'too many homes');
  assert.equal(decodeHome(null), null);
});

test('an owned bike keeps its model in its number, in a list old clients skip', () => {
  for (const kind of BIKE_KINDS) {
    const n = aliasNumber('dealer:abc12345', 'p7', undefined, kind), id = 'park:' + n;
    assert.ok(isAlias(id) && /^park:\d{9}$/.test(id));
    assert.equal(modelOf(id, 'roadster'), kind);
    assert.notEqual(aliasNumber('dealer:abc12345', 'p7', (k) => k === n, kind), n);
    assert.equal(modelOf('park:' + aliasNumber('dealer:abc12345', 'p7', undefined, 'roadster'), 'roadster'), 'roadster');
    const car = aliasNumber('dealer:zzz12345', 'p7'), msg = encodeHome([{ buildingId: 55, door: 3 }], [
      { alias: n, home: 55, bay: 1, kind, colour: 0x123456, condition: 80 }, { alias: car, home: 55, bay: 0, kind: 'suv', colour: 5, trim: '', condition: 90 }]);
    assert.deepEqual(msg.c.map((row) => row[0]), [car]);
    const back = decodeHome(JSON.parse(JSON.stringify(msg)));
    assert.deepEqual(back.cars.find((c) => c.alias === n), { id, alias: n, home: 55, bay: 1, kind, colour: 0x123456, trim: '', condition: 80 });
    assert.equal(decodeHome({ ...msg, b: [[car, 0, 0, 0, 100]] }), null, 'a car cannot pose as a bike');
    assert.equal(decodeHome({ ...msg, c: [[n, 0, 0, 0, 0, 0, 100]] }), null, 'nor a bike as a car');
  }
});
