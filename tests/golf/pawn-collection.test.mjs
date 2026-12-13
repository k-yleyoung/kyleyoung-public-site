import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Color } from 'three';
import { Collection, edition, EDITIONS } from '../../public/golf/js/pawn-collection.js';
import { People } from '../../public/golf/js/people.js';
import { layoutFor } from '../../public/golf/js/interiors.js';
import { storefrontFor } from '../../public/golf/js/storefronts.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';

test('Rogers is visible on the street and includes original resale displays inside', async () => {
  const course = JSON.parse(await readFile(new URL('../../public/golf/data2/course.json', import.meta.url)));
  const b = course.buildings.find((b) => storefrontFor(b)?.kind === 'armory');
  const g = new GeoBuffer(),
    r = buildBuilding(g, b, { lod: 'near', ground: () => 224.5 });
  assert.ok(r.signs.some((s) => s.text === 'Rogers Pawn & Gun'));
  assert.ok(r.signs.some((s) => s.text === 'GUITARS'));
  assert.equal(r.triangles, g.triangles);
  assert.ok(g.pos.every(Number.isFinite));
  const layout = layoutFor(b, b.id);
  for (const kind of ['pawn-records', 'pawn-guitars'])
    assert.equal(layout.props.filter((p) => p.kind === kind).length, 2);
});
test('finishes are independent, local, resettable and validated against malformed saves', () => {
  let saved = '{"pistol":5,"rifle":9,"shotgun":"2"}';
  const storage = {
    getItem() {
      return saved;
    },
    setItem(k, v) {
      saved = v;
    },
  };
  const c = new Collection(storage);
  const rest = { revolver: 0, rimfire: 0, doublebarrel: 0, hunting: 0, sniper: 0 }; // every gun the counter sells has a finish
  assert.deepEqual(c.selected, { pistol: 5, rifle: 0, shotgun: 0, ...rest });
  for (const index of [-1, 9, NaN, 0.5, '1']) assert.equal(c.choose('rifle', index), false);
  assert.equal(c.choose('__proto__', 1), false);
  assert.equal(c.choose('shotgun', 2), true);
  assert.equal(c.choose('pistol', 0), true);
  assert.deepEqual(new Collection(storage).selected, { pistol: 0, rifle: 0, shotgun: 2, ...rest });
  saved = 'broken';
  assert.doesNotThrow(() => new Collection(storage));
  assert.equal(edition(-1), EDITIONS[0]);
});
test('one local collectible tint never colors another avatar in the same batch', () => {
  const people = new People(2),
    base = { x: 0, y: 0, z: 0, heading: 0, anim: 'idle', weapon: 'pistol', look: [0, 0, 0, 0], t: 1 };
  people.begin(1);
  people.add({ ...base, finish: edition(4)[2] });
  people.add(base);
  people.end();
  const c = new Color();
  people.parts.pistol.getColorAt(0, c);
  assert.ok(c.g > 2);
  people.parts.pistol.getColorAt(1, c);
  assert.equal(c.getHex(), 0xffffff);
  people.dispose();
});
