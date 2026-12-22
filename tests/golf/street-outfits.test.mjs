import assert from 'node:assert/strict';
import test from 'node:test';
import { People } from '../../public/golf/js/people.js';
import { OUTFIT_NAMES } from '../../public/golf/js/street-outfits.js';
import { setVegCalendar } from '../../public/golf/js/veg-uniforms.js';
import { SEASON_PHASE } from '../../public/golf/js/veg-season.js';

const lens = { x: 0, y: 1.5, z: -4 };
const actor = (id) => ({
  x: id % 5,
  y: 0,
  z: 1,
  heading: id * 0.31,
  id,
  civilian: true,
  anim: ['walk', 'carry-walk', 'idle', 'run'][id % 4],
  t: id * 0.41,
  look: [id % 6, id % 10, id % 6, id % 5],
});
const matrix = (mesh, i) => mesh.instanceMatrix.array.slice(16 * i, 16 * i + 16);

test('near street clothing follows the actual articulated and scaled joints and clears on stepping away', () => {
  const crowd = new People(4);
  try {
    crowd.begin(1, lens);
    for (let i = 0; i <= OUTFIT_NAMES.length; i++) crowd.add({ ...actor(i), outfit: i - 1, pack: i === 2 });
    crowd.end();
    const p = crowd.parts;
    for (const [i, mesh] of [p.hoodie, p.jacket, p.vest].entries()) {
      assert.equal(mesh.count, 1);
      assert.deepEqual(matrix(mesh, 0), matrix(p.torso, i + 1));
    }
    assert.equal(p.daypack.count, 1);
    assert.deepEqual(matrix(p.daypack, 0), matrix(p.torso, 2));
    assert.equal(p.sleeve.count, 4);
    assert.equal(p.cuff.count, 4);
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(matrix(p.sleeve, i), matrix(p.upperArm, i + 2));
      assert.deepEqual(matrix(p.cuff, i), matrix(p.forearm, i + 2));
      assert.deepEqual(matrix(p.trainer, i), matrix(p.shoe, i + 2));
    }
    for (let i = 0; i < 2; i++) assert.deepEqual(matrix(p.boot, i), matrix(p.shoe, i + 6));
    crowd.begin(2, { ...lens, z: 500 });
    crowd.add({ ...actor(0), outfit: 0, pack: true });
    crowd.end();
    assert.ok(crowd.outfits.batches.every((mesh) => !mesh.count));
    assert.equal(p.torso.count, 1);
  } finally {
    crowd.dispose();
  }
});

test('reordering the same pedestrians preserves their clothes, within fixed shared geometry budgets', () => {
  // Layers follow the season: an autumn crowd wears every garment batch.
  setVegCalendar(SEASON_PHASE.autumn);
  const crowd = new People(64);
  try {
    const collect = (reverse) => {
      crowd.begin(0, lens);
      for (let i = 0; i < 64; i++) crowd.add(actor(reverse ? 63 - i : i));
      crowd.end();
      const selected = [];
      const { batches } = crowd.outfits;
      assert.ok(batches.length <= 9); // eight cuts and parts plus the civilian canvas work jacket
      let triangles = 0;
      for (const mesh of batches) {
        assert.ok(mesh.isInstancedMesh && mesh.count > 0);
        assert.ok(mesh.count <= mesh.instanceMatrix.count);
        const { position, normal, color } = mesh.geometry.attributes;
        assert.ok(position.array.every(Number.isFinite));
        assert.ok(color.array.every(Number.isFinite));
        assert.equal(normal.count, position.count);
        for (let i = 0; i < normal.array.length; i += 3) {
          const v = normal.array;
          assert.ok(Math.abs(Math.hypot(v[i], v[i + 1], v[i + 2]) - 1) < 0.00001);
        }
        triangles += (position.count * mesh.count) / 3;
        for (let i = 0; i < mesh.count; i++) {
          const c = mesh.instanceColor.array;
          selected.push([mesh.name, ...matrix(mesh, i), ...c.subarray(i * 3, i * 3 + 3)].join(','));
        }
      }
      assert.ok(triangles < 1350 * 64);
      return selected.sort();
    };
    assert.deepEqual(collect(false), collect(true));
  } finally {
    crowd.dispose();
    setVegCalendar(SEASON_PHASE.summer);
  }
});

test('a bare arm under a vest keeps its own skin colour, and an officer\'s shirt is tucked in under the belt', () => {
  const crowd = new People(4);
  try {
    // The arm's skin is stored as a ratio to its sleeve: sleeve colour times ratio must come out as the same skin.
    const bare = (outfit) => {
      crowd.begin(1, lens); crowd.add({ ...actor(1), civilian: false, x: 0, outfit }); crowd.end();
      const arm = crowd.parts.upperArm, cloth = arm.geometry.attributes.aCloth.array, sleeve = arm.instanceColor.array;
      assert.ok(cloth[0] > 31.5 && cloth[0] < 63.5, 'a short sleeve');
      return [0, 1, 2].map((n) => cloth[1 + n] * sleeve[n]);
    };
    const plain = bare(-1), vest = bare(2);
    assert.notEqual(crowd.parts.vest.count, 0);
    for (let n = 0; n < 3; n++) assert.ok(Math.abs(plain[n] - vest[n]) < 1e-3, `channel ${n}: ${plain[n]} under a shirt, ${vest[n]} under a vest`);

    const hem = (uniform) => {
      crowd.begin(2, lens); crowd.add({ ...actor(0), civilian: false, x: 0, outfit: -1, uniform, dept: 'cpd' }); crowd.end();
      return crowd.parts.torso.geometry.attributes.aCloth.array[0];
    };
    assert.ok(hem(false) < 31.5 && hem(true) > 31.5);
  } finally {
    crowd.dispose();
  }
});
