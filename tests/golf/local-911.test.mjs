// The September 11 recreation attached to the World Trade Center replica.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WTC, WTC_NORTH, WTC_SOUTH, WTC_HEIGHTS } from '../../public/golf/js/local-wtc.js';
import { ATTACK_TIMES, IMPACT, flightPose, airlinerModel, eventProps, September11 } from '../../public/golf/js/local-911.js';

test('both flights end at their tower impact floors', () => {
  const base = 100;
  const north = flightPose('north', 1, base);
  assert.ok(Math.abs(north.x - WTC_NORTH[0]) < 1e-6);
  assert.ok(Math.abs(north.y - (base + IMPACT.north.height)) < 1e-6);
  assert.ok(Math.abs(north.z - WTC_NORTH[1]) < 1e-6);
  const south = flightPose('south', 1, base);
  assert.ok(Math.abs(south.x - WTC_SOUTH[0]) < 1e-6);
  assert.ok(Math.abs(south.y - (base + IMPACT.south.height)) < 1e-6);
  assert.ok(Math.abs(south.z - WTC_SOUTH[1]) < 1e-6);
  assert.ok(IMPACT.north.height < WTC_HEIGHTS.north && IMPACT.south.height < WTC_HEIGHTS.south);
  assert.ok(IMPACT.north.height > IMPACT.south.height);
  assert.ok(flightPose('south', 0.5, base).bank > 0.2);
});

test('attack timeline is compressed but ordered', () => {
  const T = ATTACK_TIMES;
  assert.ok(T.flight1 < T.impact1 && T.impact1 < T.impact2);
  assert.ok(T.impact2 < T.southCollapse && T.southCollapse < T.northCollapse && T.northCollapse < T.end);
  assert.ok(T.flight2 < T.impact2);
});

test('the two airliners are distinct multi-part widebody models', () => {
  const a = airlinerModel({ fuselage: 0xd7dce3, stripe: 0x1e4a9a });
  const b = airlinerModel({ fuselage: 0xf0f3f6, stripe: 0x24579e });
  assert.ok(a instanceof THREE.Group && b instanceof THREE.Group);
  assert.ok(a.children.length > 20 && b.children.length > 20);
  assert.notEqual(a, b);
});

test('showings reuse the same meshes, so memory does not grow and nothing new is compiled in play', () => {
  const keep = { document: globalThis.document, listen: globalThis.addEventListener, interval: globalThis.setInterval };
  globalThis.document = { createElement: () => ({ style: {}, set textContent(v) { this.text = v; } }), body: { append() {} } };
  globalThis.addEventListener = () => {}; globalThis.setInterval = () => 0;
  try {
    const scene = new THREE.Scene(), model = new THREE.Group(); scene.add(model);
    model.userData.towers = { north: new THREE.Group(), south: new THREE.Group() };
    model.add(model.userData.towers.north, model.userData.towers.south);
    const event = new September11({ scene, world: { wtcFloor: 230 } }, { model });
    const drawn = () => { const set = new Set(); scene.traverse((o) => { if (o.isMesh) { set.add(o); set.add(o.geometry); set.add(o.material); } }); return set; };
    const before = drawn();
    let shown = 0;
    for (let showing = 0; showing < 3; showing++) {
      event.start();
      for (let t = 0; t < ATTACK_TIMES.end + 1; t += 0.2) { event.frame(0.2); if (event.props.damage.north[0].visible) shown++; }
      assert.equal(event.active, false);
    }
    assert.ok(shown > 100, 'the damage shows');
    const after = drawn();
    assert.equal(after.size, before.size);
    for (const x of after) assert.ok(before.has(x));
    event.reset();
    scene.traverse((o) => { if (o.isMesh) for (let p = o; p; p = p.parent) if (!p.visible) return; if (o.isMesh) assert.fail('something still shows after a reset'); });
  } finally { Object.assign(globalThis, { document: keep.document, addEventListener: keep.listen, setInterval: keep.interval }); }
});

test('the event makes its props hidden', () => {
  const { group, fireballs, debris } = eventProps();
  assert.ok(group.children.every((o) => !o.visible));
  assert.equal(fireballs.length, 14); assert.equal(debris.length, 48);
});

/** A player's game with the event in it, as much as it touches. */
function game(net) {
  const keep = { document: globalThis.document, addEventListener: globalThis.addEventListener };
  const keys = [];
  globalThis.document = { createElement: () => ({ style: {} }), body: { append() {} } };
  globalThis.addEventListener = (type, fn) => keys.push(fn);
  const scene = new THREE.Scene(), model = new THREE.Group(); scene.add(model);
  const towers = model.userData.towers = { north: new THREE.Group(), south: new THREE.Group() };
  model.add(towers.north, towers.south);
  const camera = new THREE.PerspectiveCamera(); camera.position.set(WTC_NORTH[0], 240, WTC_NORTH[1] + 300); // looks north, at the towers
  const roam = { scene, camera, world: { wtcFloor: 230 }, systems: { traffic: { time: 5000 } }, net };
  const event = new September11(roam, { model });
  Object.assign(globalThis, keep);
  const play = (seconds) => { for (let n = 0; n < seconds * 10; n++) { roam.systems.traffic.time += 0.1; event.frame(0.1); } };
  const press = (code) => { for (const f of keys) f({ code, preventDefault() {}, target: null }); };
  return { event, roam, play, press, camera, heights: () => [towers.north.scale.y, towers.south.scale.y].map((y) => +y.toFixed(2)) };
}

test('it never starts by itself, alone or online, only with 9', () => {
  for (const net of [undefined, { online: true, isHost: true, lastEntAt: 1 }, { online: true, isHost: false, lastEntAt: 1 }]) {
    const g = game(net);
    g.play(1200);
    assert.ok(!g.event.active && !g.event.pending);
    g.press('Digit8');
    g.play(1);
    assert.equal(g.event.active, false);
    g.press('Digit9');
    g.play(1);
    assert.ok(g.event.active && g.event.elapsed < 2);
    assert.equal(g.event.banner.style.display, 'block');
  }
});

test('afterwards the towers stand again, unseen if possible, and it does not play again', () => {
  const g = game();
  g.press('Digit9');
  g.play(ATTACK_TIMES.end + 1);
  assert.equal(g.event.active, false);
  assert.equal(g.event.banner.style.display, 'none');
  assert.deepEqual(g.heights(), [0.26, 0.26]);
  g.play(30);
  assert.deepEqual(g.heights(), [0.26, 0.26], 'not while the player looks at them');
  g.camera.rotation.y = Math.PI; g.camera.updateMatrixWorld(true);
  g.play(1);
  assert.deepEqual(g.heights(), [1, 1]);
  g.play(600);
  assert.deepEqual([g.event.active, ...g.heights()], [false, 1, 1]);
  const still = game();
  still.press('Digit9');
  still.play(ATTACK_TIMES.end + 91);
  assert.deepEqual(still.heights(), [1, 1], 'at the latest after a while, seen or not');
});
