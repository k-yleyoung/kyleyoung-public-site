import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CameraFeel, CameraShake, PlayFocus, FOCUS, SHAKE, aircraftRumble, focusBlur, grainOption, trainDistance, trainRumble,
} from '../../public/golf/js/camera-feel.js';

const AXES = ['pitch', 'yaw', 'roll'];

/** The largest offsets a shake reaches over four seconds of steady rumble. */
function peak(rumble, opts = {}, hz = 60) {
  const shake = new CameraShake(), most = { pitch: 0, yaw: 0, roll: 0 };
  for (let i = 0; i < 4 * hz; i++) {
    const o = shake.step(1 / hz, { rumble, ...opts });
    for (const k of AXES) most[k] = Math.max(most[k], Math.abs(o[k]));
  }
  return most;
}

test('a camera with nothing near it does not move', () => {
  const o = new CameraShake().step(1 / 60);
  assert.deepEqual(AXES.map(k => o[k]), [0, 0, 0]);
});

test('a train shakes the ground only when it is close and moving', () => {
  assert.equal(trainRumble(60, 20), 0, 'not from across the yard');
  assert.equal(trainRumble(5, 0), 0, 'not while it stands');
  assert.ok(trainRumble(5, 20) > trainRumble(20, 20) && trainRumble(20, 20) > 0, 'more the closer it is');
  assert.ok(trainRumble(5, 20) > trainRumble(5, 5), 'more the faster it goes');
  assert.ok(trainRumble(5, -20) === trainRumble(5, 20), 'in either direction');
  assert.ok(trainRumble(0, 60) <= 1);
});

/** A train's cars as train-pose.js keeps them: one centre a car, 17.5 m apart along x, `z` m to the side of the origin. */
const cars = (n, z = 6, shift = 0) => ({ count: n, x: Float64Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 17.5 + shift), z: new Float64Array(n).fill(z) });

test('the distance to a train is to the line of its cars, not to their centres', () => {
  const body = cars(5, 0);
  assert.equal(trainDistance(body, 0, 6), 6, 'beside a car');
  assert.ok(Math.abs(trainDistance(body, 8.75, 6) - 6) < 1e-9, 'beside a coupling: no farther');
  assert.ok(Math.abs(trainDistance(body, 45, 0) - 10) < 1e-9, 'past the last car');
  assert.equal(trainDistance(cars(1, 0), 3, 4), 5, 'a single engine');
  assert.equal(trainDistance({ count: 0, x: [], z: [] }, 0, 0), Infinity);
});

test('a low aircraft is felt and a high one is not', () => {
  assert.equal(aircraftRumble(400), 0);
  assert.ok(aircraftRumble(30) > aircraftRumble(90) && aircraftRumble(90) > 0);
  assert.ok(aircraftRumble(30, 1) > aircraftRumble(30, .3), 'a jet at full power more than a trainer');
  assert.equal(aircraftRumble(30, 0), 0, 'a glide makes none');
  assert.ok(aircraftRumble(0, 5) <= 1);
});

test('rumble moves the camera a little, and all sources together stop at the cap', () => {
  const half = peak(.5), full = peak(1), over = peak(7);
  for (const k of AXES) {
    assert.ok(half[k] > 0 && half[k] < full[k], k + ' grows with the rumble');
    assert.ok(full[k] <= SHAKE[k] + 1e-12, k + ' stays inside its limit');
    assert.ok(Math.abs(over[k] - full[k]) < 1e-12, k + ' is capped');
  }
  assert.ok(SHAKE.pitch <= .012 && SHAKE.roll <= .012 && SHAKE.yaw <= .012, 'well under a degree');
});

test('nothing moves with reduced motion or while aiming', () => {
  for (const opts of [{ reduced: true }, { aiming: true }]) {
    assert.deepEqual(peak(1, opts), { pitch: 0, yaw: 0, roll: 0 });
  }
});

test('the shake comes back gradually after the aim comes down', () => {
  const shake = new CameraShake();
  for (let i = 0; i < 60; i++) shake.step(1 / 60, { rumble: 1, aiming: true });
  shake.step(1 / 60, { rumble: 1 });
  assert.ok(shake.level > 0 && shake.level < .3, 'no jump on the first frame: ' + shake.level);
});

test('the shake is the same at 30 and at 120 frames a second', () => {
  const at = hz => {
    const shake = new CameraShake();
    for (let i = 0; i < hz / 2; i++) shake.step(1 / hz, { rumble: .8 });
    return shake.level;
  };
  assert.ok(Math.abs(at(30) - at(120)) < .03, `${at(30)} and ${at(120)}`);
});

const settle = (focus, state, seconds = 1) => { for (let i = 0; i < seconds * 60; i++) focus.step(1 / 60, state); return focus; };

test('walking and driving have no focus blur', () => {
  const focus = settle(new PlayFocus(), {});
  assert.equal(focus.strength, 0);
});

test('aiming softens only what is nearer to the lens than the player', () => {
  const focus = settle(new PlayFocus(), { aiming: true, arm: 1.8 });
  assert.equal(focus.near, true);
  assert.ok(Math.abs(focus.strength - FOCUS.aim) < .005);
  assert.ok(Math.abs(focus.distance - (1.8 + FOCUS.margin)) < .01);
  // The target and everything at its distance or beyond stay sharp, however near it stands.
  for (const z of [focus.distance, 2.5, 6, 40, 900]) assert.equal(focusBlur(z, focus), 0, z + ' m');
  assert.ok(focusBlur(.9, focus) > 0, 'the shoulder right in front of the lens is soft');
});

test('a wall that pushes the aim camera in keeps the blur in front of the player', () => {
  const focus = settle(new PlayFocus(), { aiming: true, arm: .4 });
  assert.ok(focus.distance >= FOCUS.nearest && focus.distance <= .4 + FOCUS.margin + .01);
  assert.equal(focusBlur(focus.distance, focus), 0);
});

test('a selfie blurs what is far behind and keeps the face sharp', () => {
  const focus = settle(new PlayFocus(), { selfie: true });
  assert.equal(focus.near, false);
  // phone-system.js holds the phone .95 m in front of the face: the head lies .85 to 1.1 m along the view.
  for (const z of [.85, .95, 1.1]) assert.ok(focusBlur(z, focus) * 14 < .75, z + ' m stays under the pixel the pass ignores');
  assert.ok(focusBlur(2, focus) < .6 * focusBlur(30, focus), 'a friend beside you is sharper than the street');
  assert.ok(focusBlur(30, focus) > .15);
});

test('the option, a riflescope and the low setting turn focus blur off', () => {
  for (const off of [{ option: 'off' }, { scoped: true }, { pipeline: false }]) {
    const focus = settle(new PlayFocus(), { aiming: true, arm: 1.8, ...off });
    assert.equal(focus.strength, 0, JSON.stringify(off));
  }
});

test('the blur fades out when the aim comes down and is fully off soon after', () => {
  const focus = settle(new PlayFocus(), { aiming: true, arm: 1.8 });
  focus.step(1 / 60, {});
  assert.ok(focus.strength > 0 && focus.strength < FOCUS.aim, 'no jump: ' + focus.strength);
  settle(focus, {}, .7);
  assert.equal(focus.strength, 0);
});

test('going from an aim to a selfie never shows one kind of blur at the other distance', () => {
  const focus = settle(new PlayFocus(), { aiming: true, arm: 1.8 });
  for (let i = 0; i < 90; i++) {
    const near = focus.near, strength = focus.strength;
    focus.step(1 / 60, { selfie: true });
    if (focus.near !== near) assert.equal(strength, 0, 'the kind changes only while it is off');
  }
  assert.equal(focus.near, false);
  assert.ok(focus.strength > .1);
});

test('film grain is on unless the page or the option turns it off', () => {
  assert.equal(grainOption('', {}), 1);
  assert.equal(grainOption('?q=high', { grain: 'on' }), 1);
  assert.equal(grainOption('?grain=0', {}), 0, 'picture comparisons');
  assert.equal(grainOption('?q=high&grain=0', { grain: 'on' }), 0);
  assert.equal(grainOption('', { grain: 'off' }), 0);
});

/** As much of roam.js as camera-feel.js reads. */
function game(over = {}) {
  const turned = [], focused = [];
  const r = {
    comfort: {}, reducedMotion: { matches: false }, aiming: false, search: '',
    player: { mode: 'foot', x: 0, z: 0 }, cam: { dist: 1.8 },
    camera: {
      position: { x: 0, y: 1.6, z: 0 },
      rotateX(a) { turned.push(['x', a]); }, rotateY(a) { turned.push(['y', a]); }, rotateZ(a) { turned.push(['z', a]); },
    },
    visibleWeather: {},
    lighting: { setFocus(...args) { focused.push(args); } },
    phone: { cameraMode: null }, arms: { scoped: () => 0 },
    trains: { cab: null, list: [] },
    flight: null,
    ...over,
  };
  return { r, turned, focused, feel: new CameraFeel(r) };
}
const frames = (feel, n = 45) => { for (let i = 0; i < n; i++) { feel.frame(1 / 60); feel.turn(); } };
const moved = turned => turned.some(([, a]) => a !== 0);

test('in the game a train passing someone on foot shakes the camera', () => {
  const quiet = game();
  frames(quiet.feel);
  assert.equal(moved(quiet.turned), false, 'nothing near: the camera is left alone');
  const { feel, turned } = game({ trains: { cab: null, list: [{ v: 18, body: cars(9) }] } });
  frames(feel);
  assert.equal(moved(turned), true);
});

test('in the game the shake holds steady while a long train passes, car after car', () => {
  const train = { v: 15, body: cars(60, 8) };
  const { feel } = game({ trains: { cab: null, list: [train] } });
  const levels = [];
  for (let i = 0; i < 360; i++) { // six seconds: five cars go by
    train.body = cars(60, 8, 15 * i / 60);
    feel.frame(1 / 60); feel.turn();
    if (i >= 120) levels.push(feel.shake.level);
  }
  const low = Math.min(...levels), high = Math.max(...levels);
  assert.ok(low > .4, 'felt all the way: ' + low);
  assert.ok(high - low < .02, `no pulse between cars: ${low} to ${high}`);
});

test('in the game a low jet shakes the camera and a parked one does not', () => {
  const plane = { x: 20, y: 40, z: 0, power: 1, span: 35, onGround: false };
  const low = game({ flight: { life: { traffic: { planes: [plane] } } } });
  frames(low.feel);
  assert.equal(moved(low.turned), true);
  const parked = game({ flight: { life: { traffic: { planes: [{ ...plane, y: 2, power: 0, onGround: true }] } } } });
  frames(parked.feel);
  assert.equal(moved(parked.turned), false);
  // The airport's own traffic is small: a business jet 20 m overhead on approach, engines at a third.
  const small = game({ flight: { life: { traffic: { planes: [{ x: 0, y: 21.6, z: 0, power: .35, span: 16, onGround: false }] } } } });
  frames(small.feel, 90);
  assert.ok(small.feel.shake.level > .15 && small.feel.shake.level < .35, 'felt, lightly: ' + small.feel.shake.level);
  const none = game({ flight: { life: false } });
  frames(none.feel);
  assert.equal(moved(none.turned), false, 'no airport on the map yet');
});

test('in the game the cab, the phone camera, cars, golf, rooms, planes and boats get no shake', () => {
  const train = { cab: null, list: [{ v: 18, body: cars(9) }] };
  for (const over of [
    { trains: { ...train, cab: { entry: train.list[0] } } },
    { trains: train, phone: { cameraMode: 'photo' } },
    { trains: train, player: { mode: 'golf', x: 0, z: 0 } },
    { trains: train, player: { mode: 'interior', x: 0, z: 0 } },
    { trains: train, player: { mode: 'vehicle', x: 0, z: 0 } }, // the car has its own camera motion (drive-play.js)
    { trains: train, flight: { active: true } },
    { trains: train, boat: { active: true } },
    { trains: train, reducedMotion: { matches: true } },
    { trains: train, aiming: true },
  ]) {
    const { feel, turned } = game(over);
    frames(feel);
    assert.equal(moved(turned), false, Object.keys(over).join(' '));
  }
});

test('in the game an aim sets a near-only focus and a lowered gun clears it', () => {
  const { r, feel, focused } = game({ aiming: true });
  frames(feel, 60);
  const [distance, strength, near] = focused.at(-1);
  assert.ok(Math.abs(distance - (1.8 + FOCUS.margin)) < .01 && Math.abs(strength - FOCUS.aim) < .005 && near === true);
  r.aiming = false;
  frames(feel, 60);
  assert.equal(focused.at(-1)[1], 0);
});

test('in the game the aim focus is measured from the lens to the player, whatever the camera says', () => {
  // A wall has pushed the camera in to 2.4 m while the arm it asked for is still 6 m.
  const { feel, focused } = game({ aiming: true, cam: { dist: 6 }, avatar: { x: 0, y: 0, z: 2.4 } });
  frames(feel, 60);
  const lens = Math.hypot(0, 1.6 - 1.4, 2.4);
  assert.ok(Math.abs(focused.at(-1)[0] - (lens + FOCUS.margin)) < .02, 'focus at ' + focused.at(-1)[0]);
});

test('an aim that starts is blurred from its first frame', () => {
  const focus = new PlayFocus().step(1 / 60, { aiming: true, arm: 1.8 });
  assert.ok(focus.near && focus.strength > 0 && focus.strength < .1);
});

test('in the game a selfie gets its background blur and a photo stays sharp', () => {
  const selfie = game({ phone: { cameraMode: 'selfie' } });
  frames(selfie.feel, 60);
  assert.ok(selfie.focused.at(-1)[1] > .1 && selfie.focused.at(-1)[2] === false);
  const photo = game({ phone: { cameraMode: 'photo' } });
  frames(photo.feel, 60);
  assert.equal(photo.focused.at(-1)[1], 0);
});

test('in the game the picture is told about its grain every frame, with a new seed', () => {
  const { r, feel } = game();
  feel.frame(1 / 60);
  const first = r.visibleWeather.grainSeed;
  feel.frame(1 / 60);
  assert.equal(r.visibleWeather.grain, 1);
  assert.notEqual(r.visibleWeather.grainSeed, first);
  const off = game({ search: '?grain=0' });
  off.feel.frame(1 / 60);
  assert.equal(off.r.visibleWeather.grain, 0);
  const chosen = game({ comfort: { grain: 'off', blur: 'off' }, aiming: true });
  frames(chosen.feel, 30);
  assert.equal(chosen.r.visibleWeather.grain, 0);
  assert.equal(chosen.focused.at(-1)[1], 0, 'the focus option is honoured too');
});

test('in the game a view that never reaches the camera hook is left sharp', () => {
  // A plane, a boat and a cutscene draw without turn(); frame() runs first in every one of them.
  const { r, feel, focused } = game({ aiming: true });
  frames(feel, 60);
  assert.ok(focused.at(-1)[1] > .25);
  r.flight = { active: true };
  for (let i = 0; i < 60; i++) feel.frame(1 / 60);
  assert.equal(focused.at(-1)[1], 0, 'no focus left over in the cockpit');
  const before = r.visibleWeather.grainSeed;
  feel.frame(1 / 60);
  assert.notEqual(r.visibleWeather.grainSeed, before, 'the grain keeps moving in the air');
});

test('in the game only someone on foot gets the aiming blur', () => {
  const car = game({ aiming: true, player: { mode: 'vehicle', x: 0, z: 0 } });
  frames(car.feel, 60);
  assert.equal(car.focused.at(-1)[1], 0);
});

test('in the game turning the camera before the first frame does nothing', () => {
  const { feel, turned } = game();
  feel.turn();
  assert.equal(turned.length, 0);
});

test('in the game the low setting has no pipeline and nothing breaks', () => {
  const { feel, r } = game({ lighting: null, aiming: true });
  frames(feel, 5);
  assert.equal(r.visibleWeather.grain, 1);
});

test('the options screen offers film grain and focus blur, both on until someone turns them off', async () => {
  const { COMFORT_DEFAULTS, COMFORT_OPTIONS, comfortSettings } = await import('../../public/golf/js/player-comfort.js');
  for (const key of ['grain', 'blur']) {
    const [label, choices] = COMFORT_OPTIONS[key];
    assert.ok(label.length > 3);
    assert.deepEqual(Object.keys(choices), ['on', 'off'], 'On comes first: it is what an unset option shows');
    assert.equal(Object.hasOwn(COMFORT_DEFAULTS, key), false, 'saved settings from before stay valid');
    assert.equal(comfortSettings({ [key]: 'off' })[key], 'off');
    assert.equal(comfortSettings({ [key]: 'never' })[key], undefined);
  }
  assert.deepEqual(comfortSettings(), { ...COMFORT_DEFAULTS });
});

test('the game runs the camera feel first in every view and turns the camera once it is placed', async () => {
  const { readFileSync } = await import('node:fs');
  const roam = readFileSync(new URL('../../public/golf/js/roam.js', import.meta.url), 'utf8');
  assert.match(roam, /import \{ CameraFeel \} from '\.\/camera-feel\.js';/);
  assert.match(roam, /this\.feel = new CameraFeel\(this\);/);
  const draw = roam.slice(roam.indexOf('\n  render(dt) {'));
  // frame() before the plane and the boat take the draw over; turn() once the camera is placed.
  const order = ['this.feel.frame(dt);', 'if (this.flight?.active)', 'this.updateCamera(dt);', 'this.phone?.frame(dt);', 'this.feel.turn();', 'if (this.crashKick &&'].map(s => draw.indexOf(s));
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), order.join(' '));
  assert.equal(roam.split('this.feel.frame(dt);').length, 2, 'once a frame');
  assert.equal(roam.split('this.feel.turn();').length, 2, 'once a frame');
});
