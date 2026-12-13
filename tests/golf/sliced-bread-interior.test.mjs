import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { atExit, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { SLICED_BREAD_WELCOME_CENTER_ID } from '../../public/golf/js/sliced-bread-interior.js';

const { buildings } = JSON.parse(await readFile(new URL('../../public/golf/data2/downtown/area.json', import.meta.url)));
const building = buildings.find(item => item.id === SLICED_BREAD_WELCOME_CENTER_ID);
const layout = layoutFor(building, building.id);
assert.ok(layout.slicedBread);
const env = interiorEnv(layout);
const { publicWest, right, galleryNorth, south, openingX, galleryHeight } = layout.slicedBread;

function corridor(start, end) {
  const samples = Math.ceil(Math.hypot(end[0] - start[0], end[1] - start[1]) / .08);
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    assert.ok(!env.blocked(start[0] * (1 - t) + end[0] * t, start[1] * (1 - t) + end[1] * t, .3),
      `blocked at ${t} between ${start} and ${end}`);
  }
}

test('measured Welcome Center entrance, visitor aisle and community hall remain connected', () => {
  assert.equal(layoutFor({ ...building, id: 9901 }, 9901).slicedBread, undefined);
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  const exit = layout.doors.find(door => door.exit);
  const [wx, wz] = localToWorld(layout, exit.x, exit.z);
  assert.ok(Math.abs(wx - building.door[0]) < .04);
  assert.ok(wz < building.door[1] && building.door[1] - wz < 1.20);
  assert.ok(atExit(layout, ...layout.entry));
  corridor(layout.entry, [openingX, galleryNorth + .59]);
  corridor([openingX, galleryNorth + .59], [openingX, galleryNorth - 2.27]);
  corridor([openingX, galleryNorth - 2.27], [publicWest - 2.21, galleryNorth - 2.27]);
  for (const kind of ['bread-slicer-exhibit', 'sales-desk', 'guide-rack', 'meeting table']) {
    const p = layout.props.find(item => item.kind === kind);
    assert.ok(p && env.blocked(p.x, p.z, .3), kind);
  }
  assert.ok(env.blocked(right - .02, galleryNorth + 1.42, .3), 'side glazing keeps the physical wall');
  assert.ok(!env.blocked(publicWest + 3.55, south - 2.91, .3), 'an unobstructed view of the slicer');
});

test('the photographed fixtures and the roofless camera receive finite geometry', () => {
  const group = buildInterior(layout);
  assert.ok(group.getObjectByName('interior-lit').geometry.getAttribute('position').count > 1000);
  for (const name of ['Original slicer, drive motor and cast housing', 'Glass of the slicer case',
    'Rounded stone reception counter', 'Gallery timeline, 1900 to 2020', 'Greatest City Since fascia']) {
    const object = group.getObjectByName(name);
    assert.ok(object, name);
    const bounds = new THREE.Box3().setFromObject(object);
    assert.ok(!bounds.isEmpty() && [...bounds.min, ...bounds.max].every(Number.isFinite), name);
  }
  const roof = group.getObjectByName('Acoustic ceiling and diffusers');
  const positions = roof.geometry.getAttribute('position'), normals = roof.geometry.getAttribute('normal');
  let visibleFromInside = 0;
  for (let i = 0; i < positions.count; i++) {
    if (Math.abs(positions.getY(i) - galleryHeight) < .006 && normals.getY(i) < -.99) visibleFromInside++;
  }
  assert.ok(visibleFromInside > 1000);
  group.traverse(o => {
    if (o.geometry) assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite), o.name);
  });
  disposeInterior(group);
});
