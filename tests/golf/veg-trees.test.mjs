import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Matrix4, Vector3, Group } from 'three';
import { QUALITY } from '../../public/golf/js/config.js';
import { SPECIES } from '../../public/golf/js/veg-species.js';
import { ATLAS_SIZE, leafAtlasData, shadowLeafData, speciesTemplates, trunkGeometry } from '../../public/golf/js/veg-tree-models.js';
import { impostorGeometry } from '../../public/golf/js/veg-tree-impostors.js';
import { buildSpeciesTrees } from '../../public/golf/js/veg-trees.js';
import { hedgeSamples } from '../../public/golf/js/veg-hedges.js';
import { lawnPlant, polylineDistance, GRASS, fieldCore } from '../../public/golf/js/grass.js';
import { BufferGeometry, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import { grownTree } from '../../public/golf/js/residential-photo-trees.js';

const triangles = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('species templates stay inside the instance budget and the unit crown', () => {
  const templates = speciesTemplates(false);
  assert.equal(templates.length, SPECIES.length);
  for (const { species, near, mid } of templates) {
    for (const g of near) {
      assert.ok(triangles(g) <= 2000, `${species.id} near ${triangles(g)}`);
      g.computeBoundingBox();
      assert.ok(g.boundingBox.max.y <= 1 && g.boundingBox.min.y >= -1, species.id);
      if (species.conifer) assert.ok(Math.max(-g.boundingBox.min.x, g.boundingBox.max.x) <= 1.0001, species.id);
      else {
        // Broadleaf crowns fill the surveyed radius in plan: all but the outermost spray tips
        // lie within the unit circle, on the diagonals as well as along x and z.
        const pos = g.attributes.position, kind = g.attributes.aFoliage, reach = [];
        for (let i = 0; i < pos.count; i++) if (kind.getX(i) > .5) reach.push(Math.hypot(pos.getX(i), pos.getZ(i)));
        reach.sort((a, b) => a - b);
        assert.ok(reach[Math.floor(reach.length * .98)] <= 1.0001 && reach.at(-1) < 1.3, `${species.id} reach ${reach.at(-1)}`);
        assert.ok(reach[Math.floor(reach.length * .9)] > .8, `${species.id} fills its radius`);
      }
      const kinds = new Set(g.attributes.aFoliage.array);
      assert.ok(kinds.has(-1) && (kinds.has(1) || kinds.has(2)), `${species.id} has limbs and leaf cards`);
      assert.equal(g.attributes.aWind.itemSize, 4);
    }
    assert.ok(triangles(mid) <= 320, `${species.id} mid ${triangles(mid)}`);
  }
  for (const { near } of speciesTemplates(true)) assert.ok(triangles(near[0]) <= 1200);
  assert.equal(triangles(impostorGeometry()), 4);
  assert.equal(trunkGeometry().attributes.aFoliage.getX(0), -2);
});

test('leaf atlas is dense enough to read as foliage, and the shadow copy drops leaves in winter', () => {
  const atlas = leafAtlasData();
  assert.equal(atlas.length, ATLAS_SIZE * ATLAS_SIZE * 4);
  let covered = 0, leaves = 0;
  for (let i = 0; i < atlas.length; i += 4) { if (atlas[i] > 127) { covered++; if (atlas[i + 1] > 0) leaves++; } }
  const fraction = covered / (ATLAS_SIZE * ATLAS_SIZE);
  assert.ok(fraction > 0.3 && fraction < 0.75, `coverage ${fraction}`);
  assert.ok(leaves / covered > 0.7);
  const count = (data) => { let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 127) n++; return n; };
  const summer = count(shadowLeafData(1)), winter = count(shadowLeafData(0));
  assert.ok(winter < summer * 0.6, `${winter} / ${summer}`);
});

function scene(records) {
  return { course: {}, bounds: { minX: -300, minZ: -300, maxX: 300, maxZ: 300 }, heightAt: () => 4, trees: Float32Array.from(records.flat()) };
}

test('trees keep their record positions in every level of detail and hide by record index', () => {
  const world = scene([[0, 0, 14, 5, 0], [8, 3, 9, 3, 0], [-6, 2, 12, 2, 1]]);
  const model = buildSpeciesTrees(world, QUALITY.high, null);
  const matrix = new Matrix4(), p = new Vector3();
  const of = lod => model.group.children.filter(m => m.isInstancedMesh && m.userData.treeLod === lod);
  const total = lod => of(lod).reduce((n, m) => n + m.count, 0);
  try {
    model.update({ position: new Vector3(0, 6, 0) }, 0);
    assert.equal(total('near'), 3);
    assert.equal(total('trunk'), 3);
    assert.equal(total('far'), 0);
    const positions = of('near').flatMap(m => Array.from({ length: m.count }, (_, i) => (m.getMatrixAt(i, matrix), p.setFromMatrixPosition(matrix), [p.x, p.z])));
    assert.deepEqual(positions.map(([x, z]) => `${x},${z}`).sort(), ['-6,2', '0,0', '8,3']);
    for (const m of of('near')) assert.ok(m.castShadow && m.userData.leafShadow && m.material.uniforms.tLeaves.value.image.data);

    assert.equal(model.trees.hideTree(1), true);
    assert.equal(model.trees.isHidden(1), true);
    model.update({ position: new Vector3(0, 6, 0) }, 0.1);
    assert.equal(total('near'), 2);
    assert.equal(total('trunk'), 2);
    model.trees.showTree(1);
    model.update({ position: new Vector3(0, 6, 0) }, 0.2);
    assert.equal(total('near'), 3);

    // Fire damage rides above the flag bits of aTree.w, for that tree only, and clears at 0.
    const burnOf = (x) => of('near').flatMap(m => Array.from({ length: m.count }, (_, i) => {
      m.getMatrixAt(i, matrix); p.setFromMatrixPosition(matrix);
      return p.x === x ? Math.floor(m.geometry.attributes.aTree.array[i * 4 + 3] / 16) : [];
    }).flat());
    assert.equal(model.trees.setTreeBurn(1, .6), true);
    model.update({ position: new Vector3(0, 6, 0) }, 0.25);
    assert.deepEqual([burnOf(8), burnOf(0)], [[9], [0]]);
    assert.equal(model.trees.treeBurn(1), .6);
    model.trees.setTreeBurn(1, 0);
    model.update({ position: new Vector3(0, 6, 0) }, 0.3);
    assert.deepEqual(burnOf(8), [0]);
    assert.equal(model.trees.setTreeBurn(-1, 1), false);

    // Far away only the impostors remain, still at the trunk.
    model.refill(600, 0);
    assert.equal(total('near') + total('mid'), 0);
    assert.equal(total('far'), 3);

    // A felled tree topples about its base toward the given direction and stays hidden.
    model.refill(0, 0);
    const fallen = model.trees.fallTree(0, [1, 0], { speed: 8 });
    assert.ok(fallen instanceof Group);
    assert.equal(fallen.position.x, 0);
    assert.equal(fallen.position.y, 4);
    for (let k = 1; k <= 200; k++) model.update({ position: new Vector3(0, 6, 0) }, 0.2 + k / 30);
    const top = new Vector3(0, 10, 0).applyQuaternion(fallen.quaternion);
    assert.ok(top.x > 8 && top.y < 3, `fell east: ${top.toArray()}`);
    assert.equal(total('near'), 2);
    assert.equal(model.stats().treeFalling, 1);
    const standalone = model.trees.treeModel(2, { origin: 'centre' });
    assert.equal(standalone.children.length, 2);
    assert.equal(standalone.position.y, 4 + grownTree(2, 12, 2, 1).h / 2);
  } finally {
    model.dispose();
  }
});

test('hedge leaves scatter over the leaf material only', () => {
  const g = new BufferGeometry();
  // One 2 x 1 m leaf quad (MAT.LEAF = 19) and one wall quad.
  g.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 2, 0, 0, 2, 1, 0, 0, 1, 0, 0, 0, 5, 2, 0, 5, 2, 1, 5, 0, 1, 5], 3));
  g.setAttribute('aMat', new Uint8BufferAttribute([19, 19, 19, 19, 1, 1, 1, 1], 1));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const samples = hedgeSamples(g);
  assert.ok(samples.length / 10 >= 10 && samples.length / 10 <= 20, `${samples.length / 10} tufts`);
  for (let i = 0; i < samples.length; i += 10) assert.ok(samples[i + 2] === 0 && Math.abs(samples[i + 5]) > 0.99);
});

test('lawns mix clover, dandelions and worn patches; verges measure from the line', () => {
  const kinds = new Map();
  for (let i = 0; i < 4000; i++) {
    const plant = lawnPlant((i % 80) * 0.48, Math.floor(i / 80) * 0.48, ((i * 2654435761) >>> 0) / 4294967296);
    const key = plant ? plant.type : 'bare';
    kinds.set(key, (kinds.get(key) ?? 0) + 1);
  }
  assert.ok(kinds.get(GRASS.LAWN) > 2000);
  assert.ok(kinds.get(GRASS.CLOVER) > 40, 'clover patches');
  assert.ok(kinds.get(GRASS.DANDELION) > 20, 'dandelions');
  assert.equal(polylineDistance([[0, 0], [10, 0]], 5, 3), 3);
});

test('crop rows need a real field: a lawn patch the aerial cover calls crop goes back to lawn', () => {
  const w = 40, h = 20, mask = new Uint8Array(w * h);
  const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * w + x] = v; };
  fill(0, 0, 20, 20, 3);   // a field 80 m across at 4 m per pixel
  fill(30, 8, 33, 11, 3);  // a 12 m patch in a front lawn (p647)
  mask[36] = 3;            // one stray pixel
  fieldCore(mask, w, h, 3, 0.7, () => 1);
  assert.equal(mask[10 * w + 10], 3, 'field centre stays');
  assert.equal(mask[0], 3, 'field corner stays (bounded by the image edge)');
  assert.equal(mask[9 * w + 31], 1, 'lawn patch is lawn again');
  assert.equal(mask[36], 1, 'stray pixel is lawn again');
  assert.equal(mask[10 * w + 17], 3, 'rows reach within 8 m of the field edge');
});
