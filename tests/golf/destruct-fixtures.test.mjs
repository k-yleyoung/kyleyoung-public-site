import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { StreetBuffer, wireMesh } from '../../public/golf/js/power-lines.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { FixtureView, poleLamps, wireAnchors } from '../../public/golf/js/destruct-fixtures.js';

const ground = () => 240;
const POLE = { type: 'pole', x: 10, z: 20, heading: 0 };
const LAMP = { type: 'light', x: 10, z: 20, heading: Math.PI / 2, mount: 'pole' };

test('a cobra head bracketed to a pole belongs to that pole; free-standing lights do not', () => {
  const near = { type: 'light', x: 10.4, z: 20.3, heading: 0, mount: 'pole' };
  const away = { type: 'light', x: 15, z: 20, heading: 0, mount: 'pole' };
  const own = { type: 'light', x: 10, z: 20, heading: 0 }; // its own shaft
  const other = { type: 'pole', x: 40, z: 20, heading: 0 };
  const lamps = poleLamps([POLE, other, LAMP, near, away, own]);
  assert.deepEqual(lamps.get(POLE), [LAMP, near]);
  assert.equal(lamps.get(other), undefined);
  assert.equal([...lamps.values()].flat().includes(away), false);
});

test('downed wires hang from the street kit crossarm, or from the surveyed line pole\'s own attachments', () => {
  const kit = wireAnchors(POLE, ground);
  assert.deepEqual(kit.map(a => [+a.across.toFixed(2), +(a.y - 240).toFixed(2)]), [[-0.94, 9.41], [0.94, 9.41], [0, 7.25]]);
  assert.ok(Math.abs(kit[0].x - (10 - 0.94)) < 1e-9 && Math.abs(kit[0].z - 20) < 1e-9);
  // A pole of the surveyed lines (utility-lines.js poleAttachments): whatever conductors it carries.
  const line = { ...POLE, source: 'utility-lines', heading: Math.PI / 2 };
  const fake = (p, g) => ({ p0: [p.x, g(p.x, p.z) + 11, p.z], n: [p.x, g(p.x, p.z) + 9.4, p.z - 0.2] });
  const got = wireAnchors(line, ground, fake);
  assert.deepEqual(got.map(a => +(a.y - 240).toFixed(2)), [11, 9.4]);
  assert.ok(Math.abs(got[1].across + 0.2) < 1e-9, 'across is measured along the crossarm');
  // Without the module (before the surveyed lines are merged) it falls back to the kit crossarm.
  assert.equal(wireAnchors(line, ground, null).length, 3);
});

test('with the surveyed lines present, the anchors are its poleAttachments', { skip: !existsSync(new URL('../../public/golf/js/utility-lines.js', import.meta.url)) }, async () => {
  const { poleAttachments } = await import('../../public/golf/js/utility-lines.js');
  const pole = { type: 'pole', source: 'utility-lines', x: 5, z: 6, heading: 0.3, profile: 'arm', height: 10.8 };
  const at = poleAttachments(pole, ground);
  const got = wireAnchors(pole, ground, poleAttachments);
  assert.deepEqual(got.map(a => [a.x, a.y, a.z]), ['p1', 'p0', 'p2', 'n', 's', 'c'].filter(k => at[k]).map(k => at[k]));
});

/** A FixtureView on one tile with a stand-in for the destruction view around it. */
function view(items) {
  const lights = { hidden: [], shown: [], hide(x, z) { this.hidden.push([x, z]); }, show(x, z) { this.shown.push([x, z]); } };
  const registered = [];
  const group = new THREE.Group();
  const dv = {
    world: { heightAt: ground },
    state: { registerFixtures: (list) => registered.push(...list), fixturesNear: () => [] },
    view: { streetItems: new Map([['0,0', items]]), streetLights: lights },
    scene: new THREE.Scene(),
    group,
    physics: { spawn: (o) => ({ ...o, alive: true, R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }), remove() {} },
    dust() {}, sound() {}, effects: null, debrisMaterial: new THREE.MeshBasicMaterial(), roam: null,
  };
  return { fv: new FixtureView(dv), registered, lights };
}

test('a felled pole takes its cobra head down with it, and putting the pole back brings the lamp back', () => {
  const { fv, registered, lights } = view([POLE, LAMP]);
  // The lamp is part of the pole, not a fixture of its own that could stay up (or fall off a standing pole).
  assert.deepEqual(registered.map(f => f.type), ['pole']);
  const pole = { ...registered[0], height: 10, r: 0.15, mass: 400, material: 'timber' };
  const bare = fv.geometryOf({ ...POLE, prev: null }).pos.length / 3;
  const lamp = fv.geometryOf(LAMP).pos.length / 3;
  assert.ok(lamp > 0);
  fv.onFixture({ fixture: pole, condition: 'down', dir: [1, 0], speed: 10 });
  assert.equal(fv.fallen.length, 1);
  assert.equal(fv.fallen[0].mesh.geometry.attributes.position.count, bare + lamp, 'the lamp falls as part of the pole');
  assert.deepEqual(lights.hidden, [[10, 20]], 'its light goes out');
  fv.onFixture({ fixture: pole, condition: 'reset' });
  assert.equal(fv.fallen.length, 0);
  assert.deepEqual(lights.shown, [[10, 20]]);
  assert.equal(fv.hiddenById?.has(pole.id) ?? false, false, 'the lamp is back in the street mesh with the pole');
});

test('a felled lamp goes dark: its lens no longer carries the material the street mesh lights at night', async () => {
  const { MAT } = await import('../../public/golf/js/houses.js');
  const lamps = (geo) => [...geo.attributes.aMat.array].filter((m) => m === MAT.STREET_LAMP || m === MAT.GLOBE_LAMP).length;
  for (const items of [[POLE, LAMP], [{ type: 'light', x: 10, z: 20, heading: 0 }], [{ type: 'light', x: 10, z: 20, heading: 0, style: 'globe' }]]) {
    const { fv, registered } = view(items);
    const standing = fv.geometryOf(items.at(-1));
    assert.ok(standing.mat.some((m) => m === MAT.STREET_LAMP || m === MAT.GLOBE_LAMP), 'a standing lamp lights at night');
    const f = { ...registered[0], height: items.length > 1 ? 10 : 7, r: 0.15, mass: 200, material: 'metal' };
    fv.onFixture({ fixture: f, condition: 'down', dir: [1, 0], speed: 10 });
    assert.equal(fv.fallen.length, 1, items.at(-1).style ?? items[0].type);
    assert.equal(lamps(fv.fallen[0].mesh.geometry), 0, 'no lit lens on the fallen post');
    fv.onFixture({ fixture: f, condition: 'reset' });
  }
});

test('downed wires are drawn once they hang, not before', () => {
  const { fv } = view([POLE]), next = { ...POLE, x: POLE.x + 40 };
  const body = { x: POLE.x, y: 240, z: POLE.z, R: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
  for (const [prev, shown] of [[next, true], [null, false]]) {
    const item = { ...POLE, prev }, wires = fv.wireMesh(item);
    assert.equal(wires.mesh.visible, false);
    fv.hangWires({ body, wires, item, top: 9 });
    assert.equal(wires.mesh.visible, shown, prev ? 'to the next pole' : 'a pole by itself has none');
    assert.equal(!!wires.mesh.geometry.attributes.position?.count, shown);
  }
});

test('a felled pole takes its own two spans out of the street; the next span, from the same points, stays whole', () => {
  const at = (z, prev) => ({ ...POLE, x: 10, z, prev }), one = at(20, null), two = at(60, one), three = at(100, two), four = at(140, three);
  const { fv, registered } = view([one, two, three, four]);
  const buf = new StreetBuffer(), material = new THREE.MeshBasicMaterial(), group = new THREE.Group();
  buildStreetItems(buf, { heightAt: ground }, [one, two, three, four]);
  const kit = new THREE.Mesh(buf.toGeometry(), material);
  kit.name = 'street 0,0';
  const wires = wireMesh(buf, kit.geometry, material);
  group.add(kit, wires);
  fv.scene.add(group);
  const pos = kit.geometry.attributes.position, before = pos.array.slice();
  fv.onFixture({ fixture: { ...registered[1], height: 10, r: .15, mass: 400, material: 'timber' }, condition: 'down', dir: [1, 0], speed: 10 });
  const spans = [0, 0, 0], left = [0, 0, 0], index = wires.geometry.index.array;
  for (const mesh of [kit, wires]) {
    const list = mesh.geometry.index.array;
    for (let k = 0; k < list.length; k += 3) {
      const moved = [0, 1, 2].filter(i => pos.array[list[k + i] * 3 + 1] !== before[list[k + i] * 3 + 1]).length;
      assert.ok(moved === 0 || moved === 3, `${mesh.name}: a triangle with ${moved} corners under the ground`);
      if (mesh !== wires) continue;
      const span = Math.min(2, Math.floor((([0, 1, 2].reduce((sum, i) => sum + before[index[k + i] * 3 + 2], 0) / 3) - 20) / 40));
      spans[span]++;
      left[span] += !moved;
    }
  }
  assert.ok(spans.every(n => n > 10), `${spans}`);
  assert.deepEqual(left, [0, 0, spans[2]], 'both spans of the second pole are gone, the third is all there');
});

test('downed wires can be seen from either side and from above', () => {
  const { fv } = view([POLE]), item = { ...POLE, prev: { ...POLE, x: POLE.x + 40 } }, wires = fv.wireMesh(item);
  fv.hangWires({ body: { x: POLE.x, y: 240, z: POLE.z, R: [0, 1, 0, -1, 0, 0, 0, 0, 1] }, wires, item, top: 9 });
  assert.equal(wires.mesh.material.side, THREE.DoubleSide);
  const { array } = wires.mesh.geometry.attributes.position, up = new THREE.Vector3(0, 1, 0);
  let flat = 0, area = 0;
  for (let i = 0; i < array.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map(k => new THREE.Vector3().fromArray(array, i + k));
    const n = b.sub(a).cross(c.sub(a));
    area += n.length(); flat += Math.abs(n.dot(up));
    assert.ok(Number.isFinite(n.length()));
  }
  assert.ok(flat > .3 * area, 'half of it lies flat');
});
