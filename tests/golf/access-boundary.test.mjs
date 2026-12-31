import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';

const { PhoneSystem } = await import('../../public/golf/js/phone-system.js');
const { PhoneView } = await import('../../public/golf/js/phone-view.js');

const classList = { add() {}, remove() {}, toggle() {}, contains: () => false };

// Like Contacts, every build makes new buttons, even when returning from a card.
function listPage(phone, names) {
  const rows = names.map((name, i) => ({
    textContent: name, classList, dataset: {}, isConnected: true,
    querySelector: sel => sel === 'strong' ? { textContent: name } : null,
    getBoundingClientRect: () => ({ left: 0, top: i * 48, width: 200, height: 48 }),
    click(detail = 0) {
      phone.click({ detail, target: this });
      phone.push(() => listPage(phone, []), name);
    },
  }));
  const body = { scrollTop: 0, contains: el => rows.includes(el) };
  return { rows, body, contains: body.contains, classList, matches: () => false, querySelector: sel => sel === '.ph-body' ? body : null };
}

function handset() {
  const doc = { activeElement: null };
  const surface = { focus(opts) { assert.equal(opts.preventScroll, true); doc.activeElement = this; } };
  const touchBtn = { ownerDocument: doc, setAttribute() {} };
  const pane = { classList, replaceChildren() {}, contains: () => false };
  const view = Object.assign(Object.create(PhoneView.prototype), {
    device: { contains: el => el === view.field }, view: pane, full: pane, status: pane, el: pane,
    setOpen(on) { if (!on) this.setFocus(null); },
    focusables() { return this.page.rows; },
  });
  const phone = Object.assign(Object.create(PhoneSystem.prototype), {
    isOpen: true, view, touchBtn, r: { player: { mode: 'foot' }, input: { surface } },
    prefs: {}, cameraMode: null, browser: { cleanup() {} }, audio: { lock() {}, unlock() {} },
    homes: { connect() {} }, hand: { setUse() {} }, watchWallet() {},
    stack: [], cab: { filter() {} },
  });
  const names = ['One', 'Two', 'Three'];
  phone.stack.push({ id: 'contacts', build: () => listPage(phone, names) });
  phone.render();
  function key(code, opts = {}) {
    let prevented = false, stopped = false;
    phone.key({ code, target: doc.activeElement, preventDefault() { prevented = true; },
      stopImmediatePropagation() { stopped = true; }, ...opts });
    assert.equal(prevented, stopped, code);
    return prevented;
  }
  return { phone, key, view, names, doc, surface, touchBtn };
}

test('Escape returns to the highlighted contact on the rebuilt list, ready for Enter', () => {
  const { phone, key, view } = handset();
  key('ArrowDown');
  key('ArrowDown');
  const row = view.focusEl;
  assert.equal(row.textContent, 'Two');
  view.page.body.scrollTop = 40;
  assert.ok(key('Enter'));
  assert.equal(phone.stack.at(-1).id, 'Two');
  assert.equal(view.focusEl, null);
  assert.ok(key('Escape', { repeat: true }));
  assert.equal(phone.stack.at(-1).id, 'Two');
  assert.ok(key('Escape'));
  assert.equal(view.focusEl, view.page.rows[1]);
  assert.notEqual(view.focusEl, row);
  assert.equal(view.page.body.scrollTop, 40);
  assert.ok(key('Enter'));
  assert.equal(phone.stack.at(-1).id, 'Two');
});

test('tapping another row supersedes keyboard focus and Back preserves the touch scroll position', () => {
  const { phone, view, key } = handset();
  key('ArrowDown');
  assert.equal(view.focusEl.textContent, 'One');
  view.page.body.scrollTop = 48;
  view.page.rows[2].click(1);
  assert.equal(phone.stack.at(-1).id, 'Three');
  phone.back();
  assert.equal(view.page.body.scrollTop, 48);
  assert.equal(view.focusEl, null);
});

test('controller Back follows a moved row and never selects a missing or ambiguous one', () => {
  for (const [replacement, expected] of [[['Two', 'One'], 0], [['One', 'Three'], null], [['Two', 'Two'], null]]) {
    const { phone, view, key, names } = handset();
    key('ArrowDown');
    key('ArrowDown');
    key('Space');
    names.splice(0, names.length, ...replacement);
    phone.intent({ forward: 0, strafe: 0 }, { padPressed: new Set(['b']) });
    assert.equal(phone.stack.at(-1).id, 'contacts');
    assert.equal(view.focusEl, expected === null ? null : view.page.rows[expected]);
  }
});

test('touch dismissal and reopening leave movement keys on the game surface', () => {
  const { phone, doc, surface, touchBtn, key } = handset();
  doc.activeElement = touchBtn;
  phone.toggle('touch');
  assert.equal(phone.isOpen, false);
  assert.equal(doc.activeElement, surface);
  assert.equal(key('KeyW'), false);
  doc.activeElement = touchBtn;
  assert.ok(phone.toggle('touch'));
  assert.equal(doc.activeElement, surface);
  assert.equal(key('KeyW'), false);
  assert.ok(key('KeyN'));
  assert.equal(phone.isOpen, false);
});

test('closing releases a phone field but leaves another panel alone', () => {
  const { phone, view, doc, surface, key } = handset();
  doc.activeElement = view.field = { closest: () => true };
  assert.equal(key('Escape'), false);
  assert.equal(phone.isOpen, true);
  phone.close();
  assert.equal(doc.activeElement, surface);

  const other = handset();
  const panel = other.doc.activeElement = {};
  other.phone.close();
  assert.equal(other.doc.activeElement, panel);
});

// Exercise the real Camera and Photos builders, their button listeners and PhoneView.show.
// The canvas returns a token. The roll stays in memory and never loads images.
function cameraPhone(t) {
  const fixture = handset();
  const { phone, view, doc } = fixture;
  const previous = globalThis.document;
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  globalThis.document = doc;
  doc.body = { classList };
  doc.createElementNS = (_, tag) => doc.createElement(tag);
  doc.createElement = tag => {
    if (tag === 'canvas') return { getContext: () => ({ drawImage() {} }), toDataURL: () => 'fixture-shot' };
    const children = [];
    const el = {
      style: {}, dataset: {}, scrollTop: 0, isConnected: true,
      classList: { ...classList, contains: name => el.className?.split(' ').includes(name) },
      setAttribute(k, v) { this[k] = v; },
      addEventListener(type, fn) { if (type === 'click') this.onclick = fn; },
      click(detail = 0) { phone.click({ detail, target: this }); this.onclick(); },
      append(...nodes) { children.push(...nodes.filter(node => typeof node === 'object')); },
      contains(node) { return node === this || children.some(child => child.contains(node)); },
      matches(sel) { return sel === tag || (sel.startsWith('.') && this.classList.contains(sel.slice(1))); },
      querySelectorAll(sel) {
        return children.flatMap(child => child.matches(sel) ? [child] : child.querySelectorAll(sel));
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; },
      getBoundingClientRect() {
        const i = view.focusables().indexOf(this) - 1; // back button above three columns
        return { left: Math.max(0, i % 3) * 80, top: (1 + Math.floor(i / 3)) * 80, width: 80, height: 80 };
      },
    };
    return el;
  };
  view.focusables = () => view.page.querySelectorAll('button');
  view.device.setAttribute = () => {};
  view.setOpen = PhoneView.prototype.setOpen;
  view.flashScreen = () => {};
  phone.r.renderer = { domElement: { width: 1, height: 1 } };
  phone.hand.mesh = { visible: false };
  phone.needs = new Set();
  phone.messages = [];
  phone.recents = [];
  phone.roll = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, url: 'fixture-' + (i + 1) }));
  phone.syncPhotos();
  let shutters = 0;
  phone.audio.shutter = () => shutters++;
  assert.ok(phone.launch('camera'));
  return { ...fixture, shutters: () => shutters };
}

test('Camera takes Enter before and after touch dismissal and immediate keyboard reopen', t => {
  const { phone, key, shutters } = cameraPhone(t);
  assert.equal(phone.state().cameraMode, 'photo');
  assert.ok(key('Enter'));
  assert.equal(shutters(), 1);
  phone.toggle('touch');
  assert.equal(phone.state().cameraMode, null);
  assert.ok(key('KeyN'));
  assert.equal(phone.state().app, 'camera');
  assert.ok(key('Enter'));
  assert.equal(shutters(), 2);
  assert.equal(phone.photos[0].id, 14);
  assert.equal(phone.state().cameraMode, 'photo');
});

test('Back from Photos restores the camera selected with the flip button', t => {
  const { phone, view, key } = cameraPhone(t);
  view.page.querySelector('.ph-flip').click(1);
  assert.equal(phone.state().cameraMode, 'selfie');
  view.page.querySelector('.ph-thumb').click(1);
  assert.equal(phone.state().cameraMode, null);
  assert.ok(key('Backspace'));
  assert.equal(phone.state().app, 'camera');
  assert.equal(phone.state().cameraMode, 'selfie');
});

test('returning from a photo then closing and reopening keeps the highlighted thumbnail', t => {
  const { phone, key, view } = cameraPhone(t);
  view.page.querySelector('.ph-thumb').click(1);
  key('ArrowDown'); // Camera back button
  key('ArrowDown');
  key('ArrowRight');
  key('ArrowDown');
  assert.equal(view.focusEl.querySelector('img').src, 'fixture-8');
  view.page.querySelector('.ph-body').scrollTop = 48;
  key('Enter');
  assert.equal(view.page.querySelector('.ph-photo-full').src, 'fixture-8');
  key('KeyN');
  phone.toggle('touch');
  assert.equal(view.page.querySelector('.ph-photo-full').src, 'fixture-8');
  key('Escape');
  const thumbnail = view.focusEl;
  assert.equal(thumbnail.querySelector('img').src, 'fixture-8');
  phone.toggle('touch');
  key('KeyN');
  assert.equal(view.page.querySelector('.ph-body').scrollTop, 48);
  assert.notEqual(view.focusEl, thumbnail);
  assert.equal(view.focusEl?.querySelector('img')?.src, 'fixture-8');
  key('Enter');
  assert.equal(view.page.querySelector('.ph-photo-full')?.src, 'fixture-8');
});

test('a blocked reopen leaves Camera off and the 45-second timeout discards the old screen', t => {
  const { phone, key, view } = cameraPhone(t);
  view.page.querySelector('.ph-flip').click(1);
  key('KeyN');
  phone.r.paused = true;
  assert.equal(key('KeyN'), false);
  assert.equal(phone.state().open, false);
  assert.equal(phone.state().cameraMode, null);
  phone.r.paused = false;
  const later = performance.now() + 46000;
  t.mock.method(performance, 'now', () => later);
  assert.ok(key('KeyN'));
  assert.equal(phone.state().app, 'home');
  assert.equal(phone.state().cameraMode, null);
  assert.ok(phone.launch('camera'));
  assert.equal(phone.state().cameraMode, 'photo');
});

for (const path of ['quick reopen', 'Back']) {
  test(`Messages keeps scroll without handing focus to a same-name player on ${path}`, t => {
    const { phone, view, key } = cameraPhone(t);
    const previous = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 0; // no frame or network required for opening a thread
    t.after(() => { if (previous === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = previous; });
    const opened = [];
    let player = { id: 'first', name: 'Robin', connected: true };
    phone.r.net = { social: {
      supported: true, online: true, players: () => [player], messages: () => [],
      conversations: () => path === 'Back' ? [player] : [], open: id => opened.push(id),
    } };
    assert.ok(phone.launch('messages'));
    key('ArrowDown');
    assert.equal(view.focusEl.querySelector('strong').textContent, 'Robin');
    view.page.querySelector('.ph-body').scrollTop = 48;
    if (path === 'Back') key('Enter');
    else phone.toggle('touch');
    player = { ...player, id: 'second' };
    key(path === 'Back' ? 'Escape' : 'KeyN');
    assert.equal(view.page.querySelector('.ph-body').scrollTop, 48);
    assert.equal(view.focusEl, null);
    key('Enter');
    assert.equal(phone.stack.at(-1).id, 'messages');
    assert.deepEqual(opened, path === 'Back' ? ['first'] : []);
    key('Enter'); // a second deliberate press activates the newly highlighted row
    assert.equal(opened.at(-1), 'second');
  });
}
