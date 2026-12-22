import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RiverAir } from '../../public/golf/js/river-air.js';

// Esc in the air used to end the flight ("Back in Chillicothe"): the aircraft went back to its stand and the
// player was left on the ground. It now pauses, and the flight carries on from the same spot after Resume.
function flying(phase, extra = {}) {
  const calls = { paused: [], ended: 0 };
  const air = Object.create(RiverAir.prototype);
  Object.assign(air, {
    active: true,
    spec: { name: 'Cessna' },
    state: { manual: true, phase, altitude: 300, speed: 50, x: 100, z: 200, heading: 1, spec: {}, ...extra },
    r: { hud: { overlayOpen: false }, socialOpen: false, player: { mode: 'foot' }, input: { keys: new Set() },
      setPaused: (on) => calls.paused.push(on) },
  });
  air.end = () => { calls.ended++; air.active = false; };
  air.exit = () => { calls.ended++; air.active = false; };
  return { air, calls };
}

test('Esc in the air pauses the game and keeps the flight', () => {
  for (const manual of [true, false]) {
    const { air, calls } = flying('cruise', { manual });
    const before = { ...air.state };
    air.step(1 / 60, { pause: true });
    assert.deepEqual(calls.paused, [true], 'the City menu opens');
    assert.equal(calls.ended, 0, 'the flight is not ended');
    assert.equal(air.active, true);
    assert.deepEqual(air.state, before, 'the aircraft waits where it is');
  }
});

test('Esc on the ground pauses too; E or J still gets out', () => {
  const { air, calls } = flying('ground', { altitude: 0, speed: 0 });
  air.step(1 / 60, { pause: true });
  assert.deepEqual(calls.paused, [true]);
  assert.equal(calls.ended, 0);
  air.step(1 / 60, { interact: true });
  assert.equal(calls.ended, 1, 'E leaves the stopped aircraft');
});

test('the flight picture only calls input methods that exist (r.input.peek() threw every frame and froze it)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const { Input } = await import('../../public/golf/js/input.js');
  const dir = new URL('../../public/golf/js/', import.meta.url);
  const own = new Set([...readFileSync(new URL('input.js', dir), 'utf8').matchAll(/this\.(\w+) = \(/g)].map((m) => m[1])); // e.g. release
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    for (const [, name] of text.matchAll(/\b(?:r|roam|this\.r|this\.roam)\.input\??\.(\w+)\??\.?\(/g)) {
      assert.ok(typeof Input.prototype[name] === 'function' || own.has(name), `${file}: input.${name}() is not an Input method`);
    }
  }
});

test('Respawn from the pause menu ends a paused flight or boat outing with the walker', async () => {
  const { LakeTrip } = await import('../../public/golf/js/lake-trip.js');
  const handlers = {};
  const r = { on: (k, fn) => { (handlers[k] ??= []).push(fn); }, world: { course: { water: [] } } };
  const air = new RiverAir(r);
  const boat = new LakeTrip(r);
  let ended = [];
  air.active = true; air.end = () => { ended.push('air'); air.active = false; };
  boat.end = () => ended.push('boat');
  for (const fn of handlers.respawn ?? []) fn({ reason: 'stuck' });
  assert.deepEqual(ended.sort(), ['air', 'boat']);
});

test('hiding the HUD for a flight, the parachute or the runabout keeps the touch stick and buttons they steer with', async () => {
  // golf.css hid every child of #roam-hud but the menu, the touch controls (.tc) included: on a phone the runabout
  // sat at 0 mph and the aircraft could not be flown, with "Steer with the stick" on screen and no stick.
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../public/golf/golf.css', import.meta.url), 'utf8');
  const rule = /#roam-hud\.rh-hidden\s*>\s*\*([^{]*)\{\s*display:\s*none/.exec(css);
  assert.ok(rule, 'the hidden-HUD rule');
  assert.match(rule[1], /:not\(\.rh-overlay\)/);
  assert.match(rule[1], /:not\(\.tc\)/, 'the touch controls are not hidden with the HUD');
  for (const file of ['river-air.js', 'lake-trip.js', 'parachute.js']) {
    const text = readFileSync(new URL(`../../public/golf/js/${file}`, import.meta.url), 'utf8');
    assert.match(text, /hud\.visible\s*=\s*false/, file);
    assert.match(text, /touch\?\.setMode\??\.?\(/, `${file} steers with the touch controls`);
  }
});
