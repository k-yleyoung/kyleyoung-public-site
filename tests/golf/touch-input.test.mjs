import test from 'node:test';
import assert from 'node:assert/strict';

// A browser small enough to read: elements with listeners, classes and the parts of layout touch.js asks for.
class El extends EventTarget {
  constructor(tag) {
    super();
    Object.assign(this, { tag, hidden: false, children: [], parent: null, dataset: {}, style: {}, attrs: {}, classes: new Set(), captured: new Set(), textContent: '' });
    const { classes } = this;
    this.classList = {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
      toggle: (c, on = !classes.has(c)) => (on ? classes.add(c) : classes.delete(c), on),
    };
  }
  set className(v) { this.classes.clear(); for (const c of v.split(' ')) this.classes.add(c); }
  append(...kids) { for (const kid of kids) { kid.parent = this; this.children.push(kid); } }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  contains(other) { for (let e = other; e; e = e.parent) if (e === this) return true; return false; }
  closest(sel) { const name = sel.match(/data-(\w+)/)?.[1]; for (let e = this; e; e = e.parent) if (name in e.dataset) return e; return null; }
  setPointerCapture(id) { this.captured.add(id); }
  hasPointerCapture(id) { return this.captured.has(id); }
  releasePointerCapture(id) { this.captured.delete(id); }
  querySelector() { return null; }
  getBoundingClientRect() { const [x, w, b, h] = ['left', 'width', 'bottom', 'height'].map((k) => parseFloat(this.style[k]) || 0); return { left: x, width: w, height: h, top: innerHeight - b - h }; }
}
const win = new EventTarget();
Object.assign(globalThis, {
  innerWidth: 390, innerHeight: 844,
  addEventListener: win.addEventListener.bind(win), removeEventListener: win.removeEventListener.bind(win), dispatchEvent: win.dispatchEvent.bind(win),
  document: Object.assign(new EventTarget(), { createElement: (tag) => new El(tag), hidden: false, elementFromPoint: () => null }),
  getComputedStyle: () => ({ paddingTop: '47px', paddingRight: '0px', paddingBottom: '34px', paddingLeft: '0px' }),
});
const { TouchControls } = await import('../../public/golf/js/touch.js');
const { intentFrom, driveControl } = await import('../../public/golf/js/roam-core.js');
const { bikeWeight } = await import('../../public/golf/js/bike-ride.js');

/** A pointer event on `target`, bubbling to its parents. */
const fire = (target, type, { id = 1, x = 0, y = 0 } = {}) => {
  for (let el = target; el; el = el.parent) {
    const e = new Event(type, { cancelable: true });
    Object.defineProperty(e, 'target', { value: target });
    el.dispatchEvent(Object.assign(e, { pointerId: id, clientX: x, clientY: y, button: 0 }));
  }
};
/** Controls on an upright phone, walking. */
const make = () => { const root = new El('div'); root.clientWidth = 390; root.clientHeight = 844; const t = new TouchControls(root); t.setMode('foot', null); t.take(); return t; };
const middle = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

test('the stick walks; pushing past its ring sprints and lifting stops', () => {
  const t = make(), c = middle(t.base);
  fire(t.base, 'pointerdown', c);
  fire(t.base, 'pointermove', { x: c.x, y: c.y - t.reach });
  let i = intentFrom({ touch: t.take() });
  assert.ok(i.forward > .99 && Math.abs(i.strafe) < .01 && !i.run, 'full tilt is a jog');
  fire(t.base, 'pointermove', { x: c.x, y: c.y - t.reach * 2 });
  assert.equal(intentFrom({ touch: t.take() }).run, true, 'past the ring');
  fire(t.base, 'pointerup', c);
  i = intentFrom({ touch: t.take() });
  assert.ok(i.forward === 0 && !i.run);
  // With "At full stride" chosen the run setting decides, so the ring adds nothing.
  t.setComfort({ hand: 'right', run: 'auto' });
  fire(t.base, 'pointerdown', c);
  fire(t.base, 'pointermove', { x: c.x, y: c.y - t.reach * 2 });
  assert.equal(intentFrom({ touch: t.take() }).run, false);
});

test('a tap on Sprint lasts until the stick is let go; a long press lasts as long as the press', async () => {
  const t = make(), c = middle(t.base), { run } = t.buttons;
  fire(t.base, 'pointerdown', c);
  fire(run, 'pointerdown', { id: 2 });
  fire(run, 'pointerup', { id: 2 });
  t.take();
  assert.equal(intentFrom({ touch: t.take() }).run, true, 'still sprinting with the thumb free to look');
  assert.equal(run.getAttribute('aria-pressed'), 'true');
  fire(t.base, 'pointerup', c);
  assert.equal(intentFrom({ touch: t.take() }).run, false, 'the next walk starts at the normal pace');
  fire(run, 'pointerdown', { id: 2 });
  await wait(400);
  assert.equal(intentFrom({ touch: t.take() }).run, true);
  fire(run, 'pointerup', { id: 2 });
  t.take();
  assert.equal(intentFrom({ touch: t.take() }).run, false, 'a held Sprint ends with the press');
});

test('jumping out of an aircraft takes a held press; every other action is a tap', async () => {
  const t = make(), use = t.buttons.interact;
  t.setMode('foot', 'Get in');
  fire(use, 'pointerdown');
  fire(use, 'pointerup');
  assert.equal(intentFrom({ touch: t.take() }).interact, true);
  t.setMode('vehicle', 'Jump out', 'plane', null, { guard: true });
  assert.equal(use.getAttribute('aria-label'), 'Jump out (hold)');
  fire(use, 'pointerdown');
  await wait(120);
  fire(use, 'pointerup');
  await wait(600);
  assert.equal(intentFrom({ touch: t.take() }).interact, false, 'a brushed thumb does not leave the aircraft');
  fire(use, 'pointerdown');
  await wait(650);
  assert.equal(intentFrom({ touch: t.take() }).interact, true);
  fire(use, 'pointerup');
});

test('a thumb sliding on Fire looks around while shooting, and aiming looks finer', () => {
  const t = make();
  t.setCombat({ show: true, guns: true, drawn: true });
  fire(t.buttons.fire, 'pointerdown', { x: 300, y: 600 });
  fire(t.buttons.fire, 'pointermove', { x: 280, y: 610 });
  let look = t.look({ dx: 5, dy: 0 });
  assert.deepEqual([look.dx, look.dy], [-15, 10]);
  assert.equal(intentFrom({ touch: t.take() }).fire, true);
  look = t.look({ dx: 0, dy: 0 });
  assert.deepEqual([look.dx, look.dy].map(Math.abs), [0, 0], 'the slide is used once');
  fire(t.buttons.fire, 'pointerup');
  fire(t.buttons.aim, 'pointerdown', { id: 3 });
  fire(t.buttons.aim, 'pointerup', { id: 3 });
  assert.ok(Math.abs(t.look({ dx: 10, dy: 0 }).dx) < 10);
  assert.equal(intentFrom({ touch: t.take() }).aim, true, 'aim stays on after a tap');
  t.setCombat({ show: true, guns: true, drawn: false });
  assert.equal(intentFrom({ touch: t.take() }).aim, false, 'and ends when the weapon goes away');
});

test('Block is up only while the thumb is down, and lets go when the button turns back into Aim', () => {
  const t = make();
  t.setCombat({ show: true, label: 'Punch', drawn: false, block: true });
  const aim = t.buttons.aim, held = () => intentFrom({ touch: t.take() }).aim;
  assert.ok(!aim.hidden && [aim.textContent, aim.attrs['aria-label']].includes('Block'));
  fire(aim, 'pointerdown', { id: 4 });
  assert.equal(held(), true);
  assert.equal(held(), true, 'still held');
  fire(aim, 'pointerup', { id: 4 });
  held();
  assert.equal(held(), false, 'down with the thumb');
  fire(aim, 'pointerdown', { id: 5 });
  held();
  t.setCombat({ show: true, guns: true, label: 'Fire', drawn: true });
  assert.equal(held(), false, 'a gun came out under the thumb');
  assert.ok([aim.textContent, aim.attrs['aria-label']].includes('Aim'));
});

test('changing what the player does lets go of everything, and so does turning the phone', () => {
  const t = make();
  t.setMode('vehicle', 'Get out', 'pickup', false, { turbo: true });
  assert.deepEqual(['gas', 'brake', 'handbrake', 'run', 'horn', 'beams', 'camera', 'interact'].filter((n) => t.buttons[n].hidden), []);
  assert.ok(t.steerOnly && t.buttons.jump.hidden && t.buttons.fire.hidden);
  fire(t.buttons.gas, 'pointerdown', { id: 7 });
  assert.equal(intentFrom({ touch: t.take() }).throttle, 1);
  t.setMode('foot', null);
  assert.equal(intentFrom({ touch: t.take() }).throttle, 0);
  t.root.clientWidth = 844; t.root.clientHeight = 390;
  const c = middle(t.base);
  fire(t.base, 'pointerdown', c);
  dispatchEvent(new Event('resize'));
  assert.ok(t.plan.buttons.jump.x > 600, 'the buttons follow the new right edge');
  t.setComfort({ hand: 'left' });
  assert.ok(t.plan.stick.x > 600 && t.plan.buttons.jump.x < 200, 'left-handed: sides swapped');
  assert.deepEqual(t.take().stick, { x: 0, y: 0 }, 'and nothing is still held');
});

test('labels say what a button does now', () => {
  const t = make(), label = (n) => t.buttons[n].getAttribute('aria-label');
  assert.equal(label('run'), 'Sprint');
  t.setMode('vehicle', 'Get out', 'sedan', true, { turbo: true });
  assert.deepEqual([label('run'), label('handbrake'), label('brake'), t.buttons.beams.getAttribute('aria-pressed')], ['Turbo', 'Handbrake', 'Brake / Reverse', 'true']);
  t.setMode('vehicle', 'Get out', 'sedan', null, { turbo: true, test: true });
  assert.deepEqual([label('run'), label('handbrake')], ['Handbrake', 'Full brake'], "a test car's own keys");
  t.setMode('vehicle', 'Get out', 'plane');
  assert.deepEqual([label('run'), label('handbrake'), label('gas'), label('brake')], ['Boost', 'Slow', 'Up', 'Down']);
  t.setMode('chute', 'Open canopy');
  t.setCombat({ show: true, guns: true });
  assert.deepEqual(Object.keys(t.buttons).filter((n) => !t.buttons[n].hidden), ['interact']);
});

test('a touch that began on a control never clicks the menu that opened under it', () => {
  const t = make();
  const e = new Event('touchend', { cancelable: true });
  t.box.dispatchEvent(e);
  assert.equal(e.defaultPrevented, true);
});

test('on a motorcycle that lifts its wheel the stick also shifts the rider, and steers as in a car', () => {
  const t = make(), c = middle(t.base), at = (dx, dy) => { fire(t.base, 'pointermove', { x: c.x + dx, y: c.y + dy }); return t.take(); };
  const ride = (leans) => t.setMode('vehicle', 'Exit', leans ? 'dirtbike' : 'pickup', false, { turbo: true, leans });
  ride(false);
  fire(t.base, 'pointerdown', c);
  const car = at(14, 0).stick.x;
  assert.ok(car > 0.1);
  assert.deepEqual(at(14, 60).stick, { x: car, y: 0 }, 'in a car up and down do nothing');
  fire(t.base, 'pointerup', c);
  ride(true);
  assert.ok(t.box.classList.contains('tc-updown'));
  Object.assign(c, middle(t.base));
  fire(t.base, 'pointerdown', c);
  const back = at(14, 60);
  assert.equal(back.stick.x, car, 'the same steering');
  assert.equal(bikeWeight({ touch: back }), -1, 'pulled back: the front wheel comes up');
  assert.equal(bikeWeight({ touch: at(0, -60) }), 1);
  assert.equal(bikeWeight({ touch: at(30, 12) }), 0, 'steering is not leaning');
  const i = intentFrom({ touch: at(0, 60) });
  assert.deepEqual([driveControl(i).throttle, i.run], [0, false], 'and it is neither gas nor brake nor turbo');
});

test('in full control of a plane the stick is round and flies the nose; simple flying only banks', () => {
  const t = make(), fly = (fullFlight) => t.setMode('vehicle', 'Jump out', 'plane', null, { guard: true, fullFlight });
  const pull = () => { const c = middle(t.base); fire(t.base, 'pointerdown', c); fire(t.base, 'pointermove', { x: c.x, y: c.y + 60 }); const i = intentFrom({ touch: t.take() }); fire(t.base, 'pointerup', c); return i; };
  fly(false);
  assert.ok(t.plan.stick.h < t.plan.stick.w);
  assert.equal(pull().forward, 0);
  fly(true);
  assert.equal(t.plan.stick.h, t.plan.stick.w);
  const i = pull();
  assert.equal(i.forward, -1);
  assert.equal(i.run, false, 'pushing past the ring is no boost here');
  fly(false);
  assert.ok(!t.box.classList.contains('tc-round') && t.plan.stick.h < t.plan.stick.w);
});
