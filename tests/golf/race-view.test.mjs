// What a race shows (together-view.js) and the light over the next gate (circuit-view.js), without a page.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }), activeElement: null };
const { CircuitView } = await import('../../public/golf/js/circuit-view.js');
const { TogetherView } = await import('../../public/golf/js/together-view.js');

const h = (tag, props = {}, ...children) => ({ tag, ...props, hidden: !!props.hidden, dataset: {}, textContent: props.text ?? '', children, contains: () => false, querySelector: () => null,
  replaceChildren(...next) { this.children = next; }, append(...next) { this.children.push(...next); } });
const said = (el) => [el.text ?? '', ...el.children.filter(Boolean).map((c) => (typeof c === 'string' ? c : said(c)))].join(' ');

function racing() {
  const notes = [], mine = { id: 'me', name: 'You', time: null, out: false }, racers = new Map([['me', mine], ['r0', { id: 'r0', name: 'Gravy', time: null, out: false }]]);
  const race = { now: 0, place: 2, order: [...racers.values()], fill: true, news: null, rival: null, get racing() { return ['count', 'run'].includes(race.state.phase); },
    state: { id: 'a', phase: 'count', solo: true, goAt: 3.5, plan: { name: 'Blocks', distance: 900, entry: 20, id: 'blocks' }, racers, mine, prize: null, rivals: 1 } };
  const view = new TogetherView(h, { race, net: { online: false, remote: new Map() }, roam: { player: { mode: 'vehicle' }, device: 'keyboard', game: { sound: { tone: (f) => notes.push(f) } } } });
  return { view, race, mine, notes, at: (now) => { race.now = now; view.render(); } };
}

test('the countdown beeps once a second, and GO sounds different', () => {
  const { view, at, notes } = racing();
  for (let t = 0; t < 3.6; t += 0.05) at(t);
  assert.deepEqual(notes, [440, 440, 440, 880]);
  assert.equal(view.count.textContent, 'GO');
  clearTimeout(view.goTimer);
});

test('gaining and losing a place shows for a moment', () => {
  const { view, race, at } = racing();
  race.state.phase = 'run';
  at(10);
  assert.equal(view.chip.dataset.trend, undefined, 'not at the start');
  race.place = 1; at(11);
  assert.equal(view.chip.dataset.trend, 'up');
  at(12.5);
  assert.equal(view.chip.dataset.trend, undefined);
  race.place = 2; at(13);
  assert.equal(view.chip.dataset.trend, 'down');
});

test('over the line the place and the time come first, then the table; out of the race there is only the table', () => {
  const { view, race, mine, at, notes } = racing();
  Object.assign(race, { place: 1 });
  Object.assign(mine, { time: 70_350 });
  race.state.phase = 'done';
  at(50);
  assert.equal(view.finish.hidden, false);
  assert.match(said(view.finish), /1st.*1:10\.35/);
  assert.equal(view.card.hidden, true);
  assert.equal(notes.length, 5);
  at(51);
  assert.equal(notes.length, 5, 'one fanfare');
  at(53);
  assert.equal(view.finish.hidden, true);
  assert.equal(view.card.hidden, false);
  assert.match(said(view.card), /You came 1st/);
  const lost = racing();
  lost.race.state.phase = 'done';
  lost.mine.out = true;
  lost.at(50);
  assert.equal(lost.view.finish.hidden, true);
  assert.equal(lost.view.card.hidden, false);
});

test('the light over the next gate stands above the roofs, brighter from afar, and is made as the stripe is', () => {
  const scene = new THREE.Scene(), view = new CircuitView(scene, { heightAt: () => 0 }, {}), plan = { colour: '#ffcc00', gates: [0, 1, 2] };
  const gate = { pos: [100, 0], y: 0, halfWidth: 3.5, forward: [1, 0], right: [0, 1] };
  view.update(gate, 1, plan, { x: -200, z: 0 });
  const box = new THREE.Box3().setFromObject(view.column), far = view.columnMaterial.opacity;
  assert.ok(box.max.y > 60 && box.min.y > 4.6, 'from ' + box.min.y + ' to ' + box.max.y);
  view.update(gate, 1, plan, { x: 90, z: 0 });
  assert.ok(view.columnMaterial.opacity < 0.12 && far > 0.35);
  assert.deepEqual(Object.keys(view.column.geometry.attributes), Object.keys(view.stripe.attributes));
  for (const key of ['type', 'side', 'transparent', 'depthWrite', 'polygonOffset', 'vertexColors', 'fog', 'blending']) assert.equal(view.columnMaterial[key], view.stripeMaterial[key], key);
  view.update(null, 0, plan);
  assert.equal(view.group.visible, false);
});
