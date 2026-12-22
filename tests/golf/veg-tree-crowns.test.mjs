import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3, BufferGeometry, Float32BufferAttribute, DoubleSide } from 'three';
import { SPECIES } from '../../public/golf/js/veg-species.js';
import { speciesTemplates, treeSkeleton, hullHit, HULL_INSET } from '../../public/golf/js/veg-tree-models.js';
import { impostorAtlas, IMPOSTOR_W, IMPOSTOR_SIDE } from '../../public/golf/js/veg-tree-impostors.js';
import { leafAtlasData } from '../../public/golf/js/veg-tree-models.js';
import { leafAlbedo, LEAF_GAIN } from '../../public/golf/js/veg-trees.js';

const templates = speciesTemplates(false);

// The triangles of one foliage kind as their own mesh, for ray tests.
function part(geometry, kinds) {
  const pos = geometry.attributes.position, kind = geometry.attributes.aFoliage, index = geometry.index.array;
  const out = [];
  for (let i = 0; i < index.length; i += 3) {
    if (!kinds.includes(kind.getX(index[i]))) continue;
    for (let k = 0; k < 3; k++) out.push(pos.getX(index[i + k]), pos.getY(index[i + k]), pos.getZ(index[i + k]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(out, 3));
  return new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
}

test('every crown has a solid hull of leaf masses behind its sprays, within the triangle budgets', () => {
  for (const { species, near, mid } of templates) {
    for (const g of [...near, mid]) {
      const kinds = new Set(g.attributes.aFoliage.array);
      assert.ok(kinds.has(3), `${species.id} has a hull`);
      assert.ok(g.index.count / 3 <= (g === mid ? 320 : 2000), `${species.id} ${g.index.count / 3}`);
    }
  }
});

test('looking through the middle of a crown from the side nearly always meets leaves, not limbs or sky', () => {
  const ray = new Raycaster();
  for (const { species, near, mid } of templates) {
    for (const g of [near[0], mid]) {
      const hull = part(g, [3]);
      let rays = 0, blocked = 0;
      for (let a = 0; a < 12; a++) {
        const angle = a / 12 * Math.PI * 2;
        const dir = new Vector3(Math.cos(angle), 0, Math.sin(angle));
        const side = new Vector3(-dir.z, 0, dir.x);
        for (const y of [-.3, 0, .3]) for (const s of [-.25, 0, .25]) {
          rays++;
          ray.set(dir.clone().multiplyScalar(-3).addScaledVector(side, s).setY(y), dir);
          if (ray.intersectObject(hull).length) blocked++;
        }
      }
      assert.ok(blocked / rays > .95, `${species.id} ${g === mid ? 'mid' : 'near'} blocks ${blocked}/${rays}`);
    }
  }
});

test('broadleaf crowns are rounded domes that fill their box: no sliced-flat tops and leaves down to the base', () => {
  for (const species of SPECIES) {
    if (species.envelope === 'cone' || species.envelope === 'column') continue;
    for (const variant of [0, 1]) {
      const { lobes, clusters, hull } = treeSkeleton(species, variant);
      // Every sub-crown's leaf mass stays inside the crown box (with a little margin).
      for (const s of hull.spheres) assert.ok(s.c.y + s.r <= 1.03, `${species.id} lobe top ${s.c.y + s.r}`);
      // The highest leaves still reach the top of the box, but only near the middle.
      const top = Math.max(...clusters.map(c => c.p.y));
      assert.ok(top > .7, `${species.id} top ${top}`);
      const high = clusters.filter(c => c.p.y > .85);
      for (const c of high) assert.ok(Math.hypot(c.p.x, c.p.z) < .8, `${species.id} flat top at ${c.p.toArray()}`);
      // Leaf masses reach the lower third of the crown, so it does not sit on bare forks.
      assert.ok(Math.min(...lobes.map(l => l.centre.y - l.radius)) < -.6, `${species.id} crown base`);
      assert.ok(HULL_INSET > .6 && HULL_INSET < .9);
    }
  }
});

test('spruces are layered tiers and red cedars a dense column, solid from the side', () => {
  const spruce = treeSkeleton(SPECIES.find(s => s.id === 'spruce'));
  const tiers = spruce.hull.bands.filter(b => !b.under);
  assert.ok(tiers.length >= 6, `${tiers.length} tiers`);
  // Each tier's rim is wider than the tier above it at that height: a stack of skirts.
  for (let k = 1; k < tiers.length; k++) assert.ok(tiers[k].y0 > tiers[k - 1].y0 && tiers[k].r0 < tiers[k - 1].r0 + .05);
  for (const id of ['spruce', 'red-cedar']) {
    const { hull } = treeSkeleton(SPECIES.find(s => s.id === id));
    for (let y = -.7; y <= .7; y += .1) assert.ok(hullHit(hull, 0, y, 'z'), `${id} solid at ${y.toFixed(1)}`);
    assert.equal(hullHit(hull, .99, .9, 'z'), null, `${id} tapers to a point`);
  }
});

test('far impostors are solid domes: the crown core is opaque leaf in every broadleaf column', () => {
  const { data, width } = impostorAtlas(templates);
  const leaves = leafAtlasData();
  assert.ok(leaves.length > 0);
  templates.forEach(({ species }, column) => {
    let inside = 0, solid = 0;
    // An ellipse at 40% of the crown's half-width and depth, centred in the crown.
    const base = Math.min(.4, Math.max(.06, species.base));
    const cy = (1 - (base + .5 * (1 - base))) * IMPOSTOR_SIDE, ry = .2 * (1 - base) * IMPOSTOR_SIDE;
    for (let y = 0; y < IMPOSTOR_SIDE; y++) for (let x = 0; x < IMPOSTOR_W; x++) {
      const dx = (x + .5 - IMPOSTOR_W / 2) / (IMPOSTOR_W * .2), dy = (y + .5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      inside++;
      const i = (y * width + column * IMPOSTOR_W + x) * 4;
      if (data[i + 3] > 200 && data[i + 1] > 127) solid++;
    }
    assert.ok(solid / inside > .9, `${species.id} ${solid}/${inside}`);
  });
});

test('summer leaf albedo is yellow-green and lighter than the old blue-green, conifers darker than broadleaves', () => {
  const hsl = {};
  const lum = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
  let broad = 0, conifer = 0, nb = 0, nc = 0;
  for (const species of SPECIES) {
    const before = new Color(species.summer);
    const after = leafAlbedo(before.clone(), !!species.conifer);
    after.getHSL(hsl);
    assert.ok(lum(after) > lum(before) * 1.1, species.id);
    if (!species.conifer) {
      assert.ok(hsl.h * 360 > 68 && hsl.h * 360 < 104, `${species.id} hue ${hsl.h * 360}`);
      broad += lum(after); nb++;
    } else { conifer += lum(after); nc++; }
  }
  assert.ok(conifer / nc < broad / nb);
  for (const gain of Object.values(LEAF_GAIN)) assert.ok(gain[0] >= gain[1] && gain[2] >= gain[1], 'warmer and less saturated');
});

test('each leaf-mass face has its own three corners, so the shader can fray its edges', () => {
  for (const { species, near, mid } of templates) {
    for (const g of [near[0], mid]) {
      const kind = g.attributes.aFoliage, uv = g.attributes.uv, index = g.index.array;
      let faces = 0;
      for (let i = 0; i < index.length; i += 3) {
        if (kind.getX(index[i]) !== 3 || species.conifer) continue;
        faces++;
        const corners = [0, 1, 2].map(k => {
          const u = uv.getX(index[i + k]), v = uv.getY(index[i + k]);
          return [((u * 4) % 1 - .28) / .44, ((v * 4) % 1 - .28) / .44].map(x => Math.round(x * 100) / 100).join(',');
        }).sort();
        assert.deepEqual(corners, ['0,0', '0,1', '1,0'], `${species.id} face corners ${corners}`);
        assert.equal(new Set([index[i], index[i + 1], index[i + 2]]).size, 3);
      }
      if (!species.conifer) assert.ok(faces >= 8, species.id);
    }
  }
});

test('no large flat clump cards cut through the crown: every leaf card is spray-sized', () => {
  for (const { species, near } of templates) {
    const g = near[0], kind = g.attributes.aFoliage, pos = g.attributes.position;
    let largest = 0;
    for (let i = 0; i + 3 < pos.count; i++) {
      if (![1, 2].includes(kind.getX(i))) continue;
      // Cards are written as four consecutive corners.
      if ([1, 2, 3].every(k => kind.getX(i + k) === kind.getX(i))) {
        const a = new Vector3().fromBufferAttribute(pos, i), c = new Vector3().fromBufferAttribute(pos, i + 2);
        largest = Math.max(largest, a.distanceTo(c));
        i += 3;
      }
    }
    // Sprays are at most about half a crown unit across; the old clump cards were twice that.
    assert.ok(largest > 0 && largest < .9, `${species.id} card diagonal ${largest.toFixed(2)}`);
  }
});

test('crowns are lit by the same clear-day sun and sky as the ground', async () => {
  const { treeMaterials } = await import('../../public/golf/js/veg-tree-material.js');
  const { GROUND_SUN, GROUND_AMBIENT } = await import('../../public/golf/js/terrain.js');
  const band = [0, 80, 0, 1];
  const materials = treeMaterials({ impostor: { texture: null, columns: 16 }, bands: { near: band, mid: band, trunk: band, far: band }, sunDirection: new Vector3(0, 1, 0) });
  const u = materials.near.uniforms;
  assert.deepEqual(u.uSunColor.value.toArray().map(v => +v.toFixed(4)), [...GROUND_SUN]);
  assert.deepEqual(u.uAmbient.value.toArray().map(v => +v.toFixed(4)), [...GROUND_AMBIENT]);
});
