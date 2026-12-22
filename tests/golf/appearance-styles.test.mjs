import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Color, Matrix4, Vector3 } from 'three';
import { starterLook, DEFAULT_LOOK, HAIR_COLOURS, HAIRCUTS, hairColour, haircut, hairIndex, validLook } from '../../public/golf/js/appearance.js';
import { LOOKS, People } from '../../public/golf/js/people.js';
import { RoamNet } from '../../public/golf/js/roam-net.js';

test('all haircut and tone combinations round-trip in the original four-number guest appearance', () => {
  const guest = { connected: true, look: DEFAULT_LOOK };
  const net = { remote: new Map([['p2', guest]]) };
  const legacy = [0x1d1612, 0x3b2617, 0x6e4a2a, 0xc9a56b, 0x9a9a96];
  assert.deepEqual(LOOKS.hair.slice(0, 5), legacy);
  for (const cut of HAIRCUTS.keys()) for (const colour of HAIR_COLOURS.keys()) {
    const index = hairIndex(cut, colour);
    const look = [2, 5, 1, index];
    assert.equal(haircut(index), cut);
    assert.equal(hairColour(index), colour);
    assert.equal(LOOKS.hair[index], legacy[colour]);
    assert.ok(validLook(look));
    RoamNet.prototype.onEv.call(net, { k: 'appearance', from: 'p2', look });
    assert.deepEqual(guest.look, look);
    assert.notEqual(guest.look, look);
  }
  assert.ok(!validLook([2, 5, 1, LOOKS.hair.length]));
});

test('cut changes leave body proportions intact and batch each silhouette independently', () => {
  const people = new People(8);
  const add = (cut, noHead = false) => people.add({ x: 1, y: 0, z: 3, heading: .42, noHead,
    look: [2, 5, 1, hairIndex(cut, 3)] });
  try {
    people.begin();
    for (const cut of HAIRCUTS.keys()) { add(cut); add(cut, true); }
    people.end();
    const body = new Matrix4();
    const cuts = new Set();
    people.parts.torso.getMatrixAt(0, body);
    for (const [i, mesh] of people.haircuts.entries()) {
      assert.equal(mesh.count, 1);
      const c = new Color();
      mesh.getColorAt(0, c);
      assert.equal(c.getHex(), LOOKS.hair[3]);
      const { normal, position } = mesh.geometry.attributes;
      assert.ok(position.array.every(Number.isFinite));
      for (let j = 0; j < normal.count; j++) {
        const length = new Vector3().fromBufferAttribute(normal, j).length();
        assert.ok(Math.abs(length - 1) < 1e-5);
      }
      cuts.add(mesh.geometry.boundingBox.max.y);
      const next = new Matrix4();
      people.parts.torso.getMatrixAt(i * 2, next);
      assert.deepEqual(next.elements, body.elements);
    }
    assert.equal(cuts.size, HAIRCUTS.length);
    for (const cut of HAIRCUTS.keys()) {
      people.begin();
      add(cut);
      people.end();
      const visible = people.list.filter(m => m.count);
      assert.equal(visible.length, 8);
      const triangles = visible.reduce((sum, m) => sum + m.count * m.geometry.attributes.position.count / 3, 0);
      assert.ok(triangles < 3600, String(triangles));
    }
  } finally { people.dispose(); }
});

test('a new player gets a look of their own once, and keeps it on that device', t => {
  const kept = new Map(), before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const use = value => Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true });
  t.after(() => before ? Object.defineProperty(globalThis, 'localStorage', before) : delete globalThis.localStorage);
  use({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) });
  const first = starterLook(() => .99);
  assert.ok(validLook(first));
  assert.deepEqual(starterLook(() => 0), first, 'not drawn again');
  kept.clear();
  assert.notDeepEqual(starterLook(() => 0), first);
  use({ getItem() { throw new Error('blocked'); } });
  assert.equal(starterLook(() => .99), DEFAULT_LOOK, 'a browser that keeps nothing gets the plain one');
});
