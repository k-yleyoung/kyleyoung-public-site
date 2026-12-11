import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { atExit, canEnter, exteriorAccess, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { MURRAYS_ID } from '../../public/golf/js/murrays-interior.js';
import { storeCheckout } from '../../public/golf/js/roam-economy.js';
import { storefrontFor } from '../../public/golf/js/storefronts.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(readFileSync(new URL(path, data)));
const world = await loadWorld(data.href, null, fromMap, 'green-hills/area.json', 'downtown/area.json');
const building = world.course.buildings.find(building => building.id === MURRAYS_ID);
const layout = layoutFor(building, building.id);
const env = interiorEnv(layout);

function walkSegment([x0,z0], [x1,z1]) {
  const steps = Math.ceil(Math.hypot(x1-x0, z1-z0) / .12);
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const x = x0 + (x1-x0) * t, z = z0 + (z1-z0) * t;
    assert.equal(env.blocked(x,z), false, `Walk route stopped at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
}

test('Murray’s Washington entrance still reaches the buffet, window dining and host counter', () => {
  assert.equal(layout.profile, 'murrays-buffet');
  assert.equal(canEnter(world, building), true);
  assert.equal(atExit(layout, ...layout.entry), true);
  const door = layout.doors.find(door => door.exit);
  const [x,z] = localToWorld(layout, door.x, door.z);
  assert.ok(Math.hypot(x-building.door[0], z-building.door[1]) < 1.12);
  assert.ok(exteriorAccess(building, worldEnv(world)));
  const route = [layout.entry, [-11.75,-.188], [-10.27,1.99], [.64,1.99], [3.15,1.99],
    [3.15,3.29], [.49,3.29], [.49,5.92]];
  for (let i = 1; i < route.length; i++) walkSegment(route[i-1],route[i]);
  for (const prop of layout.props) assert.equal(env.blocked(prop.x,prop.z), true, prop.fixture);
  assert.equal(storefrontFor(building), null);
  assert.equal(storeCheckout(layout, env), null);
  assert.equal(layout.props.find(prop => prop.kind === 'sales-desk').fixture, 'host counter');
});

test('the playable view includes the pictured station run and window-side furniture', () => {
  const buffets = layout.props.filter(prop => prop.kind === 'steam-table' || prop.kind === 'pie-counter');
  assert.deepEqual(buffets.map(prop => prop.fixture), ['salad island', 'left hot table', 'carving station', 'right hot table', 'dessert station']);
  assert.ok(buffets.every(prop => prop.z + prop.d / 2 < 1));
  assert.equal(layout.props.filter(prop => prop.kind === 'dining-set').length, 24);
  const model = buildInterior(layout);
  try {
    assert.equal(model.name, 'Murray’s Buffet & Grill');
    for (const [name,minimum] of [
      ['interior-lit', 5000], ['Murray’s mineral tile', 1000], ['Murray’s red vinyl chair seats', 2000],
      ['Murray’s transparent sneeze guards', 50], ['Murray’s timber and acoustic ceilings', 2000],
      ['Murray’s dining windows and counter lamps', 1000],
    ]) {
      const mesh = model.getObjectByName(name);
      assert.ok(mesh.geometry.attributes.position.count > minimum, name);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), name);
      assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite), name);
    }
    assert.equal(model.getObjectByName('Murray’s transparent sneeze guards').material.transparent, true);
  } finally {
    disposeInterior(model);
  }
});
