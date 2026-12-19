import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showStreetPhotos } from '../../public/golf/js/street-photos.js';

async function gallery(t, records, origin = 'http://127.0.0.1:4187') {
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin } });
  t.after(() => {
    if (location) Object.defineProperty(globalThis, 'location', location);
    else delete globalThis.location;
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: () => records }));
  const doc = {};
  const h = (tag, props, ...children) => ({
    tag, ...props, textContent: props.text, style: {}, children, ownerDocument: doc, isConnected: true,
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    contains(node) { return this.children.includes(node); },
    addEventListener(key, fn) { this[key] = fn; },
    focus() { doc.activeElement = this; }
  });
  const hud = { street: () => 'N · Locust St', open(panel) { doc.panel = panel; } };
  await showStreetPhotos({ hud, focusXZ: () => [3, 4], cam: { yaw: 0 } }, h);
  const key = (key, extra) => {
    let handled = false;
    doc.panel.keydown({ key, ...extra, preventDefault() { handled = true; } });
    return handled;
  };
  return { doc, key, fetch, elements: doc.panel?.children };
}

test('local gallery keeps the player sightline, distinguishes camera position and wraps clockwise', async t => {
  const records = [270, -0.1, 90].map((heading, id) => ({ id, heading, x: 6, z: 0, street: 'Locust' }));
  records.push({ id: 3, heading: 180, x: 3, z: 1104, street: 'Washington' });
  const { doc, key, elements, fetch } = await gallery(t, records);
  const [, , info, photo, views, controls, resume] = elements;
  assert.equal(fetch.mock.calls[0].arguments[0], '/reference/index');
  assert.equal(doc.activeElement, resume);
  assert.match(info.textContent, /Camera 1 of 2 · 5 m NE of you · Locust · Facing N 0°/);
  assert.equal(photo.src, '/reference/1');
  assert.deepEqual(views.children.map(v => v.text), ['N 0°', 'E 90°', 'W 270°']);
  views.children[0].focus();
  assert.equal(key('ArrowRight'), true);
  assert.equal(doc.activeElement, views.children[1]);
  assert.equal(doc.activeElement['aria-pressed'], 'true');
  assert.equal(photo.alt, 'Looking E 90° on Locust');
  assert.equal(key('ArrowLeft', { altKey: true }), false);
  assert.equal(key('Tab'), false);
  assert.equal(photo.src, '/reference/2');
  key('ArrowLeft');
  assert.equal(photo.src, '/reference/1');
  key('ArrowDown');
  key('ArrowDown');
  assert.match(info.textContent, /Camera 2 of 2 · 1.1 km S of you · Washington · Facing S 180°/);
  assert.equal(controls.children[1].disabled, true);
  key('Home');
  assert.equal(controls.children[2].disabled, true);
  key('ArrowLeft');
  assert.equal(photo.src, '/reference/0');
  photo.onerror();
  assert.match(info.textContent, /Photo unavailable/);
  views.children[2].onclick();
  photo.onload();
  assert.equal(photo.style.visibility, 'visible');
  assert.doesNotMatch(info.textContent, /unavailable/);
  controls.children[2].onclick();
  assert.equal(photo.src, '/reference/1');
});

test('an empty local index leaves the resume control focused', async t => {
  const { doc, elements } = await gallery(t, []);
  assert.match(elements[2].textContent, /No local photos/);
  assert.equal(doc.activeElement, elements.at(-1));
});

test('the hosted game never requests a local photo index', async t => {
  const { doc, fetch } = await gallery(t, [], 'https://example.org');
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(doc.panel, undefined);
});
