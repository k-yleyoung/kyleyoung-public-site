import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_TOUCH, TOUCH_BUTTONS, buttonShown, steersOnly, touchLayout, touchScheme } from '../../public/golf/js/touch-layout.js';

// Real screens: full screen with a notch and home bar, what a browser leaves between its bars, small phones, tablets.
const SCREENS = [
  [390, 844, { t: 47, r: 0, b: 34, l: 0 }], [360, 740, { t: 24, r: 0, b: 0, l: 0 }], [844, 390, { t: 0, r: 47, b: 21, l: 47 }],
  [430, 932, { t: 59, r: 0, b: 34, l: 0 }], [932, 430, { t: 0, r: 59, b: 21, l: 59 }], [390, 664, {}], [375, 553, {}], [320, 568, {}],
  [740, 360, { t: 0, r: 0, b: 0, l: 24 }], [667, 331, {}], [667, 300, {}], [568, 320, {}],
  [820, 1180, { t: 24, r: 0, b: 20, l: 0 }], [1180, 820, { t: 24, r: 0, b: 20, l: 0 }], [768, 1024, {}],
];
const DOING = {
  foot: { prompt: 'Enter Rogers Pawn & Gun', fire: true, guns: true, drawn: true, canReload: true },
  interior: { prompt: 'Leave', fire: true, guns: true, drawn: true, canReload: true },
  swim: { prompt: 'Board the runabout' },
  drive: { prompt: 'Exit', beams: true, turbo: true, seatGun: true, aiming: true },
  heli: { prompt: 'Get out' }, plane: { prompt: 'Jump out' }, boat: { prompt: 'Ashore' }, chute: { prompt: 'Open canopy' },
};
const apart = (a, b, gap = 0) => a.x + a.w + gap <= b.x + .01 || b.x + b.w + gap <= a.x + .01 || a.y + a.h + gap <= b.y + .01 || b.y + b.h + gap <= a.y + .01;
const each = (fn) => {
  for (const [width, height, safe] of SCREENS) for (const scheme of Object.keys(DOING)) for (const lefty of [false, true]) for (const round of scheme === 'plane' ? [false, true] : [false]) {
    const plan = touchLayout({ width, height, safe, scheme, lefty, round }); // round: a plane in full control
    const shown = TOUCH_BUTTONS.filter((name) => buttonShown(name, { scheme, ...DOING[scheme] }));
    fn({ width, height, safe: { t: 0, r: 0, b: 0, l: 0, ...safe }, scheme, lefty, plan, shown, at: `${width}x${height} ${scheme}${lefty ? ' left-handed' : ''}${round ? ' round' : ''}` });
  }
};

test('every button fits a fingertip, stays clear of the notch and home bar, and overlaps nothing', () => {
  each(({ width, height, safe, plan, shown, at }) => {
    const boxes = [['stick', plan.stick], ...shown.map((name) => [name, plan.buttons[name]])];
    for (const [name, box] of boxes) {
      assert.ok(box, `${at}: ${name} has a place`);
      assert.ok(Math.min(box.w, box.h) >= MIN_TOUCH, `${at}: ${name} is ${box.w}x${box.h}`);
      assert.ok(box.x >= safe.l && box.y >= safe.t && box.x + box.w <= width - safe.r && box.y + box.h <= height - safe.b, `${at}: ${name} leaves the safe area`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      assert.ok(apart(boxes[i][1], boxes[j][1], 4), `${at}: ${boxes[i][0]} touches ${boxes[j][0]}`);
    }
  });
});

test('the thumbs work at the bottom corners and the view above them is free', () => {
  each(({ width, height, safe, scheme, lefty, plan, shown, at }) => {
    const middle = width / 2, { stick } = plan;
    for (const name of shown) {
      const { x, w, y } = plan.buttons[name];
      assert.ok(lefty ? x + w < stick.x : x > stick.x + stick.w, `${at}: ${name} is on the button side`);
      // Room above for the minimap and its street name (sideways), or for the character (upright).
      assert.ok(y >= (width > height ? safe.t + 112 : height * .5), `${at}: ${name} starts at ${y}`);
    }
    assert.ok(lefty ? stick.x > middle : stick.x + stick.w < middle, `${at}: stick side`);
    if (scheme === 'foot') { // the main actions are the lowest ones
      assert.ok(plan.buttons.jump.y > plan.buttons.fire.y && plan.buttons.fire.y > plan.buttons.interact.y, at);
    }
  });
});

test('the greeting, the tip card and the dash have their own room', () => {
  each(({ width, height, scheme, plan, shown, at }) => {
    const at44 = (box, h) => ({ x: box.x, w: box.w, y: height - box.up - h, h });
    const others = [['stick', plan.stick], ...shown.map((name) => [name, plan.buttons[name]])];
    if (scheme === 'foot') {
      const greet = at44(plan.greet, 48);
      for (const [name, box] of others) assert.ok(apart(greet, box), `${at}: Say hello over ${name}`);
      // Fighting buttons are put away during a conversation.
      const reply = at44(plan.reply, 130);
      for (const [name, box] of others) if (!['fire', 'aim', 'reload', 'weapon', 'interact'].includes(name)) assert.ok(apart(reply, box), `${at}: tip card over ${name}`);
      assert.ok(plan.reply.w >= 220, `${at}: tip card is ${plan.reply.w} wide`);
    }
    if (scheme === 'drive') {
      const dash = at44(plan.dash, width > height ? 90 : 118);
      for (const [name, box] of others) assert.ok(apart(dash, box), `${at}: dash over ${name}`);
      assert.ok(dash.w >= 3 * MIN_TOUCH, `${at}: dash is ${dash.w} wide, too little for three signal switches`);
    }
  });
});

test('only the buttons that matter now are up', () => {
  const up = (scheme, more = {}) => TOUCH_BUTTONS.filter((name) => buttonShown(name, { scheme, ...more }));
  assert.deepEqual(up('foot', { fire: true }), ['jump', 'run', 'crouch', 'fire'], 'a new player with empty hands');
  assert.deepEqual(up('foot', { fire: true, guns: true }), ['jump', 'run', 'crouch', 'fire', 'weapon'], 'guns put away');
  assert.deepEqual(up('foot', { fire: true, guns: true, drawn: true }), ['jump', 'run', 'crouch', 'fire', 'aim', 'weapon'], 'a full clip needs no reload');
  assert.deepEqual(up('foot', { fire: true, guns: true, drawn: true, canReload: true }), ['jump', 'run', 'crouch', 'fire', 'aim', 'reload', 'weapon']);
  assert.deepEqual(up('chute', { prompt: 'Open canopy', fire: true, guns: true }), ['interact'], 'nothing to shoot or board on the way down');
  assert.deepEqual(up('chute'), []);
  assert.deepEqual(up('boat', { prompt: 'Ashore' }), ['interact', 'gas', 'brake', 'camera'], 'a boat has no horn or handbrake');
  assert.deepEqual(up('heli'), ['gas', 'brake'], 'in the air there is no way out to press');
  assert.deepEqual(up('drive', { beams: true, turbo: true }), ['run', 'gas', 'brake', 'handbrake', 'horn', 'camera', 'beams']);
  assert.ok(up('drive', { seatGun: true }).includes('aim') && !up('drive', { seatGun: true }).includes('fire'), 'fire follows aim from a seat');
  assert.deepEqual(up('none', { prompt: 'x', fire: true, guns: true }), []);
});

test('Emote is up on foot when somebody is near and no weapon is out, clear of everything else', () => {
  const up = (more, scheme = 'foot') => TOUCH_BUTTONS.filter((name) => buttonShown(name, { scheme, ...more }));
  assert.deepEqual(up({ fire: true, guns: true, emotes: true }), ['jump', 'run', 'crouch', 'fire', 'weapon', 'emote']);
  assert.ok(!up({ fire: true, guns: true, drawn: true, emotes: true }).includes('emote'));
  assert.ok(!up({ emotes: true }, 'interior').includes('emote') && !up({ emotes: true }, 'drive').includes('emote'));
  for (const [width, height, safe] of SCREENS) for (const lefty of [false, true]) {
    const { stick, buttons } = touchLayout({ width, height, safe, scheme: 'foot', lefty }), { emote } = buttons, at = `${width}x${height}`;
    assert.ok(Math.min(emote.w, emote.h) >= MIN_TOUCH, at);
    for (const other of [stick, ...['jump', 'run', 'fire', 'weapon', 'interact'].map((name) => buttons[name])]) assert.ok(apart(emote, other, 4), at);
  }
});

test('a rider has a way out and the camera, and no stick or pedals', () => {
  assert.equal(touchScheme('rider', 'car'), 'rider');
  assert.deepEqual(TOUCH_BUTTONS.filter((name) => buttonShown(name, { scheme: 'rider', prompt: 'Get out', fire: true, guns: true, turbo: true, beams: true, emotes: true })), ['interact', 'camera']);
  for (const [width, height, safe] of SCREENS) for (const lefty of [false, true]) {
    const { stick, buttons, dash } = touchLayout({ width, height, safe, scheme: 'rider', lefty }), at = `${width}x${height}`;
    assert.equal(stick, null);
    const speed = { x: dash.x, w: dash.w, y: height - dash.up - 90, h: 90 }, s = { t: 0, r: 0, b: 0, l: 0, ...safe };
    for (const box of [buttons.interact, buttons.camera]) {
      assert.ok(Math.min(box.w, box.h) >= MIN_TOUCH && apart(box, speed), at);
      assert.ok(box.x >= s.l && box.x + box.w <= width - s.r && box.y + box.h <= height - s.b, at);
    }
    assert.ok(apart(buttons.interact, buttons.camera, 4), at);
  }
});

test('the layout follows the vehicle, and steering reads only left and right', () => {
  assert.deepEqual(['foot', 'interior', 'swim', 'chute', 'down', 'golf'].map((mode) => touchScheme(mode)), ['foot', 'interior', 'swim', 'chute', 'none', 'none']);
  assert.deepEqual(['heli', 'plane', 'boat', 'pickup'].map((kind) => touchScheme('vehicle', kind)), ['heli', 'plane', 'boat', 'drive']);
  assert.ok(steersOnly('drive') && steersOnly('boat') && steersOnly('plane') && !steersOnly('heli') && !steersOnly('foot'));
  assert.equal(touchLayout({ width: 390, height: 844, scheme: 'none' }).stick, null);
});

test('a button keeps its place while its neighbours come and go, and the left-handed layout is a mirror', () => {
  const o = { width: 390, height: 844, safe: { t: 47, b: 34 }, scheme: 'foot' };
  const right = touchLayout(o), left = touchLayout({ ...o, lefty: true });
  for (const name of Object.keys(right.buttons)) {
    const a = right.buttons[name], b = left.buttons[name];
    assert.deepEqual([b.x, b.y, b.w, b.h], [390 - a.x - a.w, a.y, a.w, a.h], name);
  }
});
