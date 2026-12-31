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
