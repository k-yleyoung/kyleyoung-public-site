// The shared police scene on the wire (police-net.js), cover in alleys and lots (police-cover.js),
// radio street names, light bar patterns and department uniforms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PZ, packScene, unpackScene, sceneBytes, shouldSend, RemoteScenes, packCall, unpackCall } from '../../public/golf/js/police-net.js';
import { Cover, COVER, lotBoxes } from '../../public/golf/js/police-cover.js';
import { Places, radioName, lightBar, LIGHT_PATTERNS } from '../../public/golf/js/police-response.js';
import { speedCall, Scanner } from '../../public/golf/js/police-scanner.js';
import { DEPARTMENTS, uniformColour } from '../../public/golf/js/npc-uniform.js';

const bounds = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };
const heli = { x: 10.04, y: 72.3, z: -20, heading: 7, sx: 30, sz: -10, vx: 12, vz: -3, lit: true };
const blocks = [{ x: 100.123, z: 50, heading: 1, flares: [[95, 45], [96, 47], [97, 49]] }, { x: 400, z: 400, heading: 0, flares: [] }];
const strips = [{ x: 100, z: 60, heading: 1, length: 7.5 }];

test('a scene packs small and reads back; only the host may place roadblocks and strips', () => {
  const msg = packScene({ heli, roadblocks: blocks, strips }, { host: true });
  assert.equal(msg.k, 'pz');
  assert.ok(sceneBytes(msg) < PZ.maxBytes, `${sceneBytes(msg)} bytes`);
  const wire = JSON.parse(JSON.stringify(msg));
  const fromHost = unpackScene(wire, bounds, { fromHost: true });
  assert.ok(Math.abs(fromHost.heli.x - 10) < 0.11);
  assert.ok(Math.abs(fromHost.heli.heading - (7 - 2 * Math.PI)) < 1e-3, 'heading wrapped');
  assert.equal(fromHost.heli.lit, true);
  assert.equal(fromHost.roadblocks.length, 2);
  assert.equal(fromHost.roadblocks[0].flares.length, 3);
  assert.equal(fromHost.strips[0].length, 7.5);
  const fromGuest = unpackScene(wire, bounds, { fromHost: false });
  assert.ok(fromGuest.heli);
  assert.equal(fromGuest.roadblocks, null, 'a guest cannot put up roadblocks');
  assert.equal(fromGuest.strips, null);
  // A guest never sends them either.
  const guest = packScene({ heli: null, roadblocks: blocks, strips }, { host: false });
  assert.equal(guest.h, 0);
  assert.equal(guest.rb, undefined);
  // The worst case still fits the relay's 1024-byte limit.
  const many = Array.from({ length: 6 }, (_, i) => ({ x: -999.99 + i, z: 999.99, heading: -3.14159, flares: Array.from({ length: 9 }, () => [-999.99 + i, 999.99]) }));
  const big = packScene({ heli: { ...heli, x: -999.99, z: -999.99 }, roadblocks: many, strips: [...strips, ...strips, ...strips, ...strips] }, { host: true });
  assert.ok(sceneBytes(big) < 1024, `${sceneBytes(big)} bytes`);
});

test('bad scenes are dropped piece by piece', () => {
  assert.equal(unpackScene(null, bounds), null);
  assert.equal(unpackScene({ k: 'pz', v: 2, h: 0 }, bounds), null, 'unknown version');
  assert.equal(unpackScene({ k: 'other', v: 1, h: 0 }, bounds), null);
  assert.equal(unpackScene({ k: 'pz', v: 1, h: [1, 2, 3] }, bounds), null, 'short heli row');
  assert.equal(unpackScene({ k: 'pz', v: 1, h: [5000, 60, 0, 0, 0, 0, 1, 0, 0] }, bounds), null, 'off the map');
  assert.equal(unpackScene({ k: 'pz', v: 1, h: [0, 60, 0, 0, 0, 0, 2, 0, 0] }, bounds), null, 'lit must be 0 or 1');
  assert.equal(unpackScene({ k: 'pz', v: 1, h: [0, 60, 0, 0, 0, 0, 1, 500, 0] }, bounds), null, 'impossible speed');
  const s = unpackScene({ k: 'pz', v: 1, h: 0, rb: [[0, 0, 0, 1], [5, 5, 0, 200, 200], [9e9, 0, 0], [0, 0, 0]], sp: [[0, 0, 0, 50], [1, 1, 0, 7]] }, bounds, { fromHost: true });
  assert.equal(s.heli, null);
  assert.equal(s.roadblocks.length, 1, 'odd flare list and off-map rows dropped, and no more than three read');
  assert.equal(s.roadblocks[0].flares.length, 0, 'a flare far from its block is dropped');
  assert.deepEqual(s.strips.map((q) => q.length), [7], 'a 50 m strip is dropped');
  assert.equal(unpackScene({ k: 'pz', v: 1, h: 0, rb: 'no' }, bounds, { fromHost: true }), null);
});

test('updates go out about once a second, sooner on a change, and once more to clear', () => {
  const st = { last: -Infinity, key: '', empty: true };
  const full = packScene({ heli, roadblocks: blocks, strips }, { host: true });
  const empty = packScene({}, { host: true });
  assert.equal(shouldSend(st, empty, 0), false, 'nothing to say');
  assert.equal(shouldSend(st, full, 0.1), true);
  assert.equal(shouldSend(st, full, 0.5), false);
  assert.equal(shouldSend(st, full, 1.2), true, 'the steady beat');
  const fewer = packScene({ heli, roadblocks: blocks.slice(0, 1), strips }, { host: true });
  assert.equal(shouldSend(st, fewer, 1.4), false, 'not before the quick gap');
  assert.equal(shouldSend(st, fewer, 1.6), true, 'a change goes out quickly');
  assert.equal(shouldSend(st, empty, 2.0), true, 'one clearing update');
  assert.equal(shouldSend(st, empty, 4.0), false, 'then quiet');
});

test('remote helicopters glide between updates and expire; strips from the host are shared', () => {
  const rs = new RemoteScenes();
  rs.apply('p2', unpackScene(packScene({ heli }, {}), bounds), 0);
  rs.apply('p1', unpackScene(packScene({ roadblocks: blocks, strips }, { host: true }), bounds, { fromHost: true }), 0);
  rs.step(0.5, 0.5);
  const [h] = rs.helis();
  assert.equal(rs.helis().length, 1);
  assert.ok(h.x > 10 && h.x < 10 + 12 * 0.5 + 0.01, `eased forward ${h.x}`);
  assert.equal(rs.strips().length, 1);
  assert.equal(rs.roadblocks().length, 2);
  // A heli-only update from the host keeps its roadblocks (the parts are independent).
  rs.apply('p1', { heli: null, roadblocks: null, strips: null }, 1);
  assert.equal(rs.roadblocks().length, 2);
  rs.step(1 + PZ.stale + 0.1, 0.1);
  assert.equal(rs.helis().length, 0, 'stale helicopter gone');
  assert.equal(rs.strips().length, 0);
  rs.apply('p3', unpackScene(packScene({ heli }, {}), bounds), 10);
  rs.remove('p3');
  assert.equal(rs.helis().length, 0);
});

test('a 911 call from a guest reaches the host as its own message', () => {
  const msg = JSON.parse(JSON.stringify(packCall(12.34, -50, 'shots')));
  assert.deepEqual(unpackCall(msg, bounds), { x: 12.3, z: -50, nature: 'shots' });
  assert.equal(unpackScene(msg, bounds, { fromHost: true }), null, 'not a scene (it must not blank a helicopter)');
  assert.equal(unpackCall({ ...msg, c: [9e9, 0, 'shots'] }, bounds), null);
  assert.equal(unpackCall({ ...msg, c: [0, 0, '<script>'] }, bounds), null);
  assert.equal(packCall(0, 0, 'Not A Key!').c[2], 'check');
});

const course = JSON.parse(readFileSync(new URL('../../public/golf/data2/course.json', import.meta.url)));

test('alleys and parking lots on the real map hide a suspect from ground units', () => {
  const cover = new Cover(course);
  assert.ok(cover.lots.length >= 5, `${cover.lots.length} lots`);
  let alleys = 0, total = 0;
  for (const r of course.roads) {
    if (r.kind !== 'service' || r.width > COVER.alleyWidth || r.pts.length < 3) continue;
    const [x, z] = r.pts[Math.floor(r.pts.length / 2)];
    total++;
    if (cover.at(x, z) === 'alley') alleys++;
  }
  assert.ok(total > 20 && alleys / total > 0.6, `${alleys}/${total} alley midpoints are cover`);
  for (const r of course.roads.filter((q) => q.kind === 'primary' || q.kind === 'secondary').slice(0, 40)) {
    assert.equal(cover.at(r.pts[0][0], r.pts[0][1]), null, 'a main street is in plain view');
  }
  assert.equal(cover.sight(NaN, 0), null);
  const [lot] = lotBoxes([{ lines: [[0, 0, 5, 0], [0, 3, 5, 3], [60, 60, 65, 60]] }]);
  assert.deepEqual(lot, [-COVER.pad, -COVER.pad, 5 + COVER.pad, 3 + COVER.pad], 'bay lines close together make one lot');
});

test('radio speech: short street names, corners, mph and dispatch answering', () => {
  assert.equal(radioName('North Washington Street'), 'North Washington');
  assert.equal(radioName('MO 190'), 'Highway 190');
  assert.equal(radioName('Liv 230'), 'County Road 230');
  assert.equal(radioName('Park Avenue', new Set(['Park'])), 'Park Avenue', 'kept when two streets share the name');
  const places = new Places(course);
  assert.ok(places.ambiguous.has('Park'));
  let corner = '';
  for (const j of course.junctions ?? []) {
    const [x, z] = Array.isArray(j) ? j : [j.x, j.z];
    const p = places.radioPlace(x, z);
    if (/ and /.test(p)) { corner = p; break; }
  }
  assert.match(corner, /^[\w .]+ and [\w .]+$/, `a corner: "${corner}"`);
  assert.doesNotMatch(corner, /Street|Drive|Avenue/);
  assert.equal(speedCall(31), 'speeds 70');
  assert.equal(speedCall(8), '');
  const sc = new Scanner({ rng: () => 0 });
  sc.say('pursuit', { unit: 'police-4', street: 'Cherry', dir: 'eastbound', vehicle: 'a red sedan', speed: '' });
  const a = sc.step(0.1);
  assert.match(a.text, /in pursuit eastbound on Cherry, a red sedan\.$/, a.text);
  let b = null;
  for (let i = 0; i < 200 && !b; i++) b = sc.step(0.1);
  assert.match(b.text, /^Dispatch: copy/, 'dispatch answers next');
});

test('light bars flash in each department\'s pattern, sides alternating, units out of step', () => {
  const out = [0, 0];
  for (const type of Object.keys(LIGHT_PATTERNS)) {
    let left = 0, right = 0, both = 0, flips = 0, prev = 0;
    for (let t = 0; t < 4; t += 0.005) {
      lightBar(type, t, 0, out);
      left += out[0];
      right += out[1];
      if (out[0] && out[1]) both++;
      if (out[0] !== prev) flips++;
      prev = out[0];
    }
    assert.ok(left > 0 && right > 0, type);
    assert.equal(both, 0, `${type}: red and blue alternate`);
    assert.ok(flips / 2 / 4 >= 2, `${type}: several flashes a second`);
  }
  const quad = [];
  for (let t = 0; t < LIGHT_PATTERNS.sheriff.period / 2; t += 0.002) quad.push(lightBar('sheriff', t, 0, out)[0]);
  assert.equal(quad.filter((v, i) => v && !quad[i - 1]).length, 4, 'the sheriff quad-flashes');
  const a = lightBar('trooper', 1, 0, [0, 0]).join(), b = lightBar('trooper', 1, 0.25, [0, 0]).join();
  assert.ok(a !== b || lightBar('trooper', 1.1, 0, [0, 0]).join() !== lightBar('trooper', 1.1, 0.25, [0, 0]).join(), 'phase shifts the pattern');
});

test('department uniforms: city navy, sheriff tan and brown, troopers grey and blue, tactical olive with a helmet', () => {
  assert.equal(uniformColour('patrol', 'shirt').getHex(), DEPARTMENTS.patrol.shirt);
  assert.equal(uniformColour('sheriff', 'trousers').getHex(), 0x4b3a28);
  assert.equal(uniformColour('trooper', 'shirt').getHex(), 0x8a96a3);
  assert.equal(uniformColour('tactical', 'vest').getHex(), DEPARTMENTS.tactical.vest);
  assert.equal(uniformColour('patrol', 'vest'), null, 'no plate carrier on patrol');
  assert.equal(uniformColour('nope', 'shirt'), null);
  assert.equal(uniformColour('sheriff', 'shirt'), uniformColour('sheriff', 'shirt'), 'shared, not allocated per call');
  assert.equal(DEPARTMENTS.tactical.head, 'helmet');
  assert.equal(DEPARTMENTS.trooper.head, 'hat');
});

test('first sight of a suspect in a stopped car is not called a pursuit', () => {
  const sc = new Scanner({ rng: () => 0 });
  sc.say('stopped', { unit: 'police-4', street: 'Cherry', vehicle: 'a red sedan' });
  const line = sc.step(0.1);
  assert.equal(line.kind, 'stopped');
  assert.match(line.text, /a red sedan, stopped on Cherry\. Approaching\.$/, line.text);
  assert.doesNotMatch(line.text, /yield|pursuit/);
});
