import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { RIDGE_RAIL_ARMORY } from '../../public/golf/js/armory-layout.js';
import { armoryModel, ARMORY_STYLES, heldArmoryModel } from '../../public/golf/js/armory-models.js';
import { buildCheckoutView } from '../../public/golf/js/economy-view.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { People } from '../../public/golf/js/people.js';
import { storeCheckout } from '../../public/golf/js/roam-economy.js';
import { storefrontFor } from '../../public/golf/js/storefronts.js';

const course = JSON.parse(await readFile(new URL('../../public/golf/data2/course.json', import.meta.url)));
const classes = Object.keys(ARMORY_STYLES);

test('Ridge & Rail fits its own footprint and leaves the checkout approach and exit clear', () => {
  const building = course.buildings.find(b => storefrontFor(b)?.kind === 'armory');
  assert.ok(building);
  const layout = layoutFor(building, building.id);
  assert.equal(layout.profile, RIDGE_RAIL_ARMORY);
  const env = interiorEnv(layout);
  const checkout = storeCheckout(layout, env);
  assert.ok(checkout);
  const [x, z] = layout.entry;
  const length = Math.hypot(checkout.x - x, checkout.z - z);
  const count = Math.ceil(length / 0.08);
  for (let i = 0; i <= count; i++) {
    assert.ok(!env.blocked(x + (checkout.x - x) * i / count, z + (checkout.z - z) * i / count), 'open checkout route');
  }
  assert.equal(layout.props.filter(p => p.kind === 'armory-showcase').length, 2);
  assert.equal(layout.props.filter(p => p.kind === 'armory-wall-display').length, 2);
  assert.equal(layout.props.filter(p => p.kind === 'armory-feature-wall').length, 1);

  const storeGroup = buildInterior(layout);
  storeGroup.add(buildCheckoutView(storefrontFor(building), checkout));
  const glass = storeGroup.getObjectByName('Ridge & Rail display glass');
  assert.ok(glass && glass.material.transparent && !glass.material.depthWrite);
  assert.ok(storeGroup.getObjectByName('Ridge & Rail checkstand'));
  let meshes = 0, triangles = 0;
  storeGroup.traverse(node => {
    if (!node.isMesh) return;
    meshes++;
    triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
  });
  assert.ok(meshes <= 8, 'furniture, signage and glass remain in a few batches');
  assert.ok(triangles <= 14000, 'the display detail fits the indoor mesh budget');
  disposeInterior(storeGroup);
  const fuel = course.buildings.find(b => storefrontFor(b)?.kind === 'fuel');
  const other = layoutFor(fuel, fuel.id);
  assert.notEqual(other.profile, RIDGE_RAIL_ARMORY);
  assert.ok(storeCheckout(other, interiorEnv(other)));
});

test('the three original display silhouettes share the same mesh content and fit one batch per held class', () => {
  const lengths = new Set();
  for (const id of classes) {
    const display = armoryModel(id), held = heldArmoryModel(id);
    assert.ok(display.attributes.position.count >= 180 && display.attributes.position.count <= 600);
    assert.equal(display.attributes.position.count, held.attributes.position.count);
    display.computeBoundingBox();
    held.computeBoundingBox();
    lengths.add(display.boundingBox.getSize(new Vector3()).x.toFixed(3));
    assert.ok(Math.abs(display.boundingBox.max.x + held.boundingBox.min.y) < 1e-6);
    assert.ok(new Set(display.attributes.color.array.map(v => +v.toFixed(2))).size > 10);
    display.dispose();
    held.dispose();
  }
  assert.equal(lengths.size, 3);
});

test('only visible equipped models are batched and the reload pose returns to its rest transform', () => {
  const people = new People(8);
  const base = { x: 2, y: 0.5, z: 3, heading: -0.47 };
  function render(progress) {
    people.begin(1);
    people.add({ ...base, weapon: 'pistol', reloadProgress: progress });
    people.add({ ...base, weapon: 'shotgun', hidden: true });
    people.add({ ...base, weapon: 'shotgun', anim: 'down' });
    people.add({ ...base, weapon: 'rifle', anim: 'sit' });
    people.add({ ...base, weapon: 'rifle', anim: 'idle' });
    people.add({ ...base, weapon: 'invalid' });
    people.end();
    assert.deepEqual(classes.map(id => people.parts[id].count), [1, 0, 1]);
    const matrix = new Matrix4();
    people.parts.pistol.getMatrixAt(0, matrix);
    return matrix;
  }
  const normal = render(0), mid = render(0.5), done = render(1);
  const tip = new Vector3(0, -0.17, 0);
  assert.ok(tip.clone().applyMatrix4(mid).y < tip.clone().applyMatrix4(normal).y - 0.20);
  assert.deepEqual(normal.elements, done.elements);
  people.dispose();
});
