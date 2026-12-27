// What the player sees and feels while flying (flight-camera.js): the picture follows the aircraft without jumping,
// through a loop too, shows the runway over it when landing, and keeps still for those who asked for that.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLEET } from '../../public/golf/js/airshow-fleet.js';
import { FlightEye } from '../../public/golf/js/flight-camera.js';
import { FlightFx } from '../../public/golf/js/airport-ground-flightfx.js';
import { EffectParticles } from '../../public/golf/js/effect-particles.js';
import { airStep, flightStick } from '../../public/golf/js/flight-model.js';
import { APPROACHES, fly, onApproach } from '../../public/golf/js/airshow-pilot.js';

const LEVEL = 230, groundAt = () => LEVEL, DT = 1 / 60;
const byId = (id) => FLEET.find((s) => s.id === id);
const start = (spec, extra = {}) => ({ spec, manual: true, phase: 'cruise', x: 0, z: 0, heading: 0, bank: 0, pitch: 0.05, climb: 0, speed: spec.speed * 1.2, altitude: 700, y: LEVEL + 700, power: 1, elapsed: 0, orbit: 0, ...extra });

/** Fly `seconds` with `input` and look every frame: how far the picture turns between frames, and where the aircraft is in it. */
function watch(f, seconds, input, { full = true, still = false } = {}, each = () => {}) {
  const eye = new FlightEye(), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 5000), root = new THREE.Object3D(), was = new THREE.Quaternion(), at = new THREE.Vector3(), p = new THREE.Vector3();
  const out = { turn: 0, off: 0, shake: 0 };
  for (let t = 0, n = 0; t < seconds; t += DT, n++) {
    airStep(f, DT, flightStick(typeof input === 'function' ? input(f, t) : input, { full }), { full, groundAt });
    root.rotation.set(f.pitch, -f.heading, -f.bank, 'YXZ');
    eye.chase(camera, DT, f, at.set(f.x, f.y + 1, f.z), root.quaternion, 13, { still, full, floor: () => LEVEL + 1.5 });
    camera.fov = eye.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (n > 5) out.turn = Math.max(out.turn, was.angleTo(camera.quaternion) / DT);
    was.copy(camera.quaternion);
    p.copy(at).project(camera);
    out.off = Math.max(out.off, Math.abs(p.x), Math.abs(p.y));
    each(f, eye, camera, t);
  }
  return out;
}

test('through loops and rolls the picture turns with the aircraft, never faster, and the aircraft stays in it', () => {
  for (const id of ['sky', 'falcon']) {
    let over = 0;
    const loop = watch(start(byId(id)), 22, { forward: 1, run: true }, {}, (f, eye) => { if (Math.abs(f.bank) > 2.5 && eye.up.y < 0) over++; });
    assert.ok(over > 20, `${id}: the eye goes over the top too`);
    assert.ok(loop.turn < 3.2, `${id} loop: ${loop.turn.toFixed(2)} rad/s`);
    assert.ok(loop.off < 0.85, `${id} loop: aircraft at ${loop.off.toFixed(2)} of the half picture`);
    const roll = watch(start(byId(id)), 9, { strafe: 1 }, {}, () => {});
    assert.ok(roll.turn < 3.2 && roll.off < 0.85, `${id} roll ${JSON.stringify(roll)}`);
  }
});

test('it leans into a turn, a little in simple flying, and comes level again; with reduced motion it stays level and still', () => {
  const lean = (opts) => { let most = 0, end = 0, wide = [99, 0]; watch(start(byId('sky')), 14, (f, t) => (t < 7 ? { strafe: 1 } : {}), opts, (f, eye, cam) => { const r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); most = Math.max(most, Math.abs(r.y)); end = Math.abs(r.y); wide = [Math.min(wide[0], eye.fov), Math.max(wide[1], eye.fov)]; }); return { most, end, wide }; };
  const simple = lean({ full: false }), still = lean({ full: false, still: true });
  assert.ok(simple.most > 0.12 && simple.most < 0.45, `leans ${simple.most.toFixed(2)}`);
  assert.ok(simple.end < 0.05, `level again ${simple.end.toFixed(3)}`);
  assert.ok(still.most < 0.02, `reduced motion leans ${still.most.toFixed(3)}`);
  assert.ok(still.wide[1] - still.wide[0] < 0.01, 'and its view angle does not breathe');
  const eye = new FlightEye(), f = start(byId('sky'), { stall: 1, load: 6, altitude: 8 });
  assert.equal(eye.feel(DT, f, true), 0, 'no tremble with reduced motion');
  assert.ok(new FlightEye().feel(DT, f, false) > 0.01, 'the stall shakes it otherwise');
});

test('coming in to land the touchdown point is above the aircraft in the picture, not behind it', () => {
  for (const spec of FLEET) {
    const strip = APPROACHES[0], f = start(spec, { assist: true });
    onApproach(f, groundAt, strip.id);
    const eye = new FlightEye(), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 5000), root = new THREE.Object3D(), at = new THREE.Vector3(), aim = new THREE.Vector3(), own = new THREE.Vector3(), d = spec.size ?? spec.span;
    const [tx, tz] = strip.frame.at(strip.displaced + 150);
    let seen = 0, all = 0;
    for (let t = 0; t < 60 && f.altitude > 4; t += DT) {
      fly(f, DT, {}, { groundAt });
      root.rotation.set(f.pitch, -f.heading, -f.bank, 'YXZ');
      eye.chase(camera, DT, f, at.set(f.x, f.y + spec.height, f.z), root.quaternion, d * 1.53, { floor: () => LEVEL + 1.5 });
      camera.fov = eye.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      if (f.altitude > 45 || f.altitude < 8) continue;
      aim.set(tx, LEVEL, tz).project(camera);
      own.copy(at).addScaledVector(new THREE.Vector3(0, 1, 0), spec.height * 0.6).project(camera); // the top of its back
      all++;
      if (Math.abs(aim.x) < 0.9 && aim.y > own.y + 0.02 && aim.y < 0.95) seen++;
    }
    assert.ok(all > 100 && seen > all * 0.9, `${spec.id}: ${seen} of ${all} pictures show it`);
  }
});

test('low over water it throws spray, over a field dust, high up nothing; a hard pull leaves vapour, and the pool stays small', () => {
  const scene = new THREE.Scene(), count = (extra, wet) => {
    const P = new EffectParticles('high'), town = { time: 0, combatFx: { outdoors: P } }, fx = new FlightFx(scene, null, town), f = start(byId('falcon'), { altitude: 4, load: 1, ...extra });
    airStep(f, DT, flightStick({}), { groundAt });
    Object.assign(f, { altitude: extra.altitude ?? 4, load: extra.load ?? 1 });
    let most = 0;
    for (let i = 0; i < 120; i++) { town.time += DT; fx.update(DT, f, f.spec, { groundAt, water: () => wet, paved: () => false }); most = Math.max(most, P.alive(town.time)); }
    fx.dispose(); P.dispose();
    return most;
  };
  const water = count({}, true), field = count({}, false);
  assert.ok(water > 25 && field > 20, `${water} ${field}`);
  assert.equal(count({ altitude: 80 }, true), 0);
  assert.ok(count({ altitude: 300, load: 7.5 }, false) > 10);
  assert.ok(Math.max(water, field) <= 192);
});

test('close to the ground every type rushes, shakes and widens more with speed; high up it stays calm', () => {
  const feel = (id, speed, altitude) => { const eye = new FlightEye(), f = { spec: { id }, phase: 'cruise', speed, altitude, climb: 0, load: 1, power: 0.7, stall: 0, bank: 0 }; eye.feel(DT, f, false); const shake = eye.feel(DT, f, false); eye.fresh = true; return { shake, rush: eye.rush, view: eye.view(DT, f, false) }; };
  for (const [id, top] of [['sky', 70], ['jumbo', 112], ['cargo', 96], ['falcon', 190], ['dart', 250]]) {
    const slow = feel(id, top * 0.55, 8), fast = feel(id, top * 0.95, 8), high = feel(id, top * 0.95, 200);
    assert.ok(fast.shake > slow.shake * 1.6 && fast.shake < 0.008, `${id} shake ${slow.shake} ${fast.shake}`);
    assert.ok(fast.view > slow.view + 4 && fast.view > high.view + 5, `${id} view ${slow.view} ${fast.view} ${high.view}`);
    assert.ok(high.shake < 0.001, `${id} high ${high.shake}`);
  }
});
