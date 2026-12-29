import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { MAIN_LIBRARY_ID } = await import('../../public/golf/js/main-library-interior.js');
const { RoomPrograms } = await import('../../public/golf/js/interior-warmup.js');
const { Roam } = await import('../../public/golf/js/roam.js');

const library = { id: MAIN_LIBRARY_ID, kind: 'civic', venue: 'library' };
const room = floor => ({
  layout: { floor, size: [8, 8], entry: [0, 0, 0], walls: [], props: [] },
  group: new THREE.Group(),
});

// Keep Roam's entry, lift and disposal callbacks. Only the builders advance the clock.
function visit(t) {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const spend = ms => { now += ms; };
  const compiled = [], events = [], scene = new THREE.Scene();
  const renderer = {
    info: { programs: [] }, getRenderTarget: () => null, setRenderTarget() {},
    compile(group) { compiled.push(group); return []; },
  };
  const rooms = new RoomPrograms(renderer, scene, new THREE.PerspectiveCamera());
  const roam = Object.assign(Object.create(Roam.prototype), {
    player: { mode: 'foot', x: 0, z: 0 }, inside: null, interiorScene: scene, interiorWarmup: rooms,
    doorById: new Map([[library.id, { allowed: true, exit: [0, 0, 0] }]]),
    cam: {}, input: {}, hud: { showNotice() {} }, world: { heightAt: () => 0 },
    vehicleAt: () => null, emit: name => events.push(name),
    *roomSteps() { return room(0); },
    *floorSteps(b, floor) { spend(14); yield; return room(floor); },
  });
  return { roam, rooms, compiled, events, spend };
}

test('respawning before the first library frame allows immediate re-entry past a pending lift', async t => {
  const { roam, rooms, compiled, events } = visit(t);
  assert.equal(roam.enterInterior(library), true);
  const original = roam.inside.group;
  assert.equal(roam.rideLift(1, null, () => assert.fail('arrived after respawn')), true);
  assert.equal(roam.respawnStuck(), true);
  // Neither show() nor near() has run. The small replacement room must open synchronously.
  assert.equal(roam.enterInterior(library), true);
  assert.deepEqual(events, ['enter', 'exit', 'enter']);
  assert.equal(rooms.door, null);
  assert.notEqual(roam.inside.group, original);
  assert.equal(roam.inside.group.parent, roam.interiorScene);
  await Promise.resolve();
  assert.equal(roam.inside.layout.floor, 0);
  assert.equal(compiled.length, 0);
});

test('a quick return after the first show takes over from a staged lift requested before it', async t => {
  const { roam, rooms, compiled, events, spend } = visit(t);
  const next = room(1), mesh = new THREE.Mesh(), parents = [];
  next.group.add(mesh);
  mesh.geometry.addEventListener('dispose', () => parents.push(next.group.parent));
  roam.floorSteps = function* () { spend(14); yield; return next; };

  assert.equal(roam.enterInterior(library), true);
  const original = roam.inside.group;
  roam.rideLift(1, null, () => assert.fail('arrived after leaving'));
  rooms.show(original);
  rooms.opening();
  assert.equal(compiled[0], next.group);
  assert.ok(next.group.parent);
  assert.equal(roam.respawnStuck(), true);
  assert.equal(original.parent, null);

  // No street frame yet. Using the last shown room at request time mistook this for a repeat tap.
  const reopened = room(0);
  roam.roomSteps = function* () { spend(14); yield; return reopened; };
  assert.equal(roam.enterInterior(library), true);
  assert.deepEqual(parents, [null], 'detach the abandoned floor before disposing it once');
  rooms.near(0, 0, []);
  assert.equal(compiled[1], reopened.group);
  rooms.near(0, 0, []);
  await Promise.resolve();
  assert.deepEqual(events, ['enter', 'exit', 'enter']);
  assert.equal(rooms.door, null);
  assert.equal(roam.inside.group, reopened.group);
  assert.equal(roam.inside.group.parent, roam.interiorScene);
});

test('the first street frame abandons an unfinished lift and repeated taps on a fresh ride arrive once', async t => {
  const { roam, rooms, compiled } = visit(t);
  const arrivals = [];
  roam.enterInterior(library);
  rooms.show(roam.inside.group);
  roam.rideLift(1, null, () => arrivals.push(1));
  roam.respawnStuck();
  rooms.near(0, 0, []);
  assert.equal(rooms.door, null);
  assert.equal(compiled.length, 0);

  roam.enterInterior(library);
  roam.rideLift(-1, null, () => arrivals.push(-1));
  rooms.show(roam.inside.group);
  roam.rideLift(-1, null, () => assert.fail('a repeated tap replaced the active ride'));
  rooms.opening();
  rooms.opening();
  assert.deepEqual(arrivals, []);
  await Promise.resolve();
  assert.deepEqual(arrivals, [-1]);
  assert.equal(compiled.length, 1);
  assert.equal(roam.inside.group, compiled[0]);
  assert.equal(roam.inside.layout.floor, -1);
});

test('a room loader that fails mid-build can be retried once despite repeated requests in each slice', async t => {
  const { roam, rooms, compiled, events, spend } = visit(t);
  const failure = new Error('interrupted room'), errors = [];
  t.mock.method(console, 'error', (message, cause) => errors.push(cause));
  let attempts = 0;
  roam.roomSteps = function* () {
    attempts++;
    spend(14); yield; // exhaust the immediate opening budget
    if (attempts === 1) throw failure;
    spend(8); yield; // exhaust one street frame
    return room(0);
  };
  const tap = () => assert.equal(roam.enterInterior(library), true);
  const frame = () => rooms.near(0, 0, []);
  tap(); tap();
  frame();
  assert.deepEqual(errors, [failure]);
  assert.equal(rooms.door, null);
  assert.equal(roam.inside, null);

  tap(); tap();
  frame();
  assert.equal(compiled.length, 0);
  tap(); frame();
  assert.equal(compiled.length, 1);
  tap(); frame();
  assert.deepEqual(events, []);
  await Promise.resolve();
  assert.equal(attempts, 2);
  assert.deepEqual(events, ['enter']);
  assert.equal(roam.inside.group, compiled[0]);
  assert.equal(rooms.door, null);
});
