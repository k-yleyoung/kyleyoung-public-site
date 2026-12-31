import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Color, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { QUALITY } from '../../public/golf/js/config.js';
import { seasonState } from '../../public/golf/js/veg-season.js';
import { applySeason, setVegCalendar, vegUniforms } from '../../public/golf/js/veg-uniforms.js';
import { SPECIES } from '../../public/golf/js/veg-species.js';
import { midTreeGeometry, nearTreeGeometry, treeSkeleton } from '../../public/golf/js/veg-tree-models.js';
import { IMPOSTOR_W, IMPOSTOR_SIDE, IMPOSTOR_TOP } from '../../public/golf/js/veg-tree-impostors.js';
import { buildSpeciesTrees, leafAlbedo } from '../../public/golf/js/veg-trees.js';

const maple = SPECIES.find(s => s.id === 'silver-maple');

function checkNormals(geometry) {
  const { normal, aFoliage, aShade } = geometry.attributes;
  const n = new Vector3();
  let hull = 0, sprays = 0;
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i);
    assert.ok(Math.abs(n.lengthSq() - 1) < 1e-5, `invalid normal at vertex ${i}`);
    if (aFoliage.getX(i) < 0) continue;
    assert.ok(aShade.getX(i) >= 0 && aShade.getX(i) <= 1);
    if (aFoliage.getX(i) === 3) hull++;
    else sprays++;
  }
  assert.ok(hull && sprays);
}

test('sprays on one lobe can face opposite lights without reversing their folds or moving the hull', () => {
  const centre = new Vector3(), lobe = { centre: new Vector3(.46, 0, 0), phase: 0 };
  // The inward sprays have the same local direction. Only the second is far enough
  // from the crown centre to face outward for lighting. Both folds still face +X.
  const fixture = direction => ({
    branches: [], lobes: [lobe],
    hull: { type: 'spheres', centre, spheres: [{ c: centre, r: .5, core: true }] },
    clusters: [.24, .4].map(x => ({
      p: new Vector3(x, 0, 0), up: new Vector3(0, 1, 0), out: new Vector3(direction, 0, 0),
      lobe, size: .2, phase: 0, flex: .85, light: .6, roll: 0,
    })),
  });
  for (const build of [nearTreeGeometry, midTreeGeometry]) {
    const crown = build(fixture(-1), maple), control = build(fixture(1), maple);
    checkNormals(crown);
    assert.deepEqual(crown.index.array, control.index.array);
    for (const key of ['position', 'uv', 'aFoliage', 'aShade', 'aWind', 'aSeed']) {
      assert.deepEqual(crown.attributes[key].array, control.attributes[key].array, key);
    }
    const { position, normal, aFoliage } = crown.attributes;
    const first = aFoliage.array.indexOf(1);
    assert.ok(first > 0);
    assert.deepEqual(normal.array.slice(0, 3 * first), control.attributes.normal.array.slice(0, 3 * first));
    for (const i of [first, first + 4]) {
      assert.ok(position.getX(i + 1) < position.getX(i), 'both cards fold toward the trunk');
      for (let j = i; j < i + 4; j++) assert.ok(i === first ? normal.getX(j) < 0 : normal.getX(j) > 0);
    }
    crown.dispose();
    control.dispose();
  }
});

test('lobed and tiered crowns keep unit normals and bounded shade at both mesh levels', () => {
  for (const id of ['pine', 'spruce', 'red-cedar', 'silver-maple']) {
    const species = SPECIES.find(s => s.id === id);
    const skeleton = treeSkeleton(species);
    const near = nearTreeGeometry(skeleton, species);
    const mid = midTreeGeometry(skeleton, species, near.userData.unitScale);
    checkNormals(near);
    checkNormals(mid);
    // Mid takes a sparser selection starting with the same spray. Enlarging its
    // card must not turn its light or change how much sky it sees.
    const firstSpray = ({ attributes: { aFoliage, aShade, normal } }) => {
      const i = aFoliage.array.indexOf(species.conifer ? 2 : 1);
      assert.ok(i >= 0);
      return [normal.array.slice(3 * i, 3 * (i + 4)), aShade.getX(i)];
    };
    assert.deepEqual(firstSpray(mid), firstSpray(near));
    near.dispose();
    mid.dispose();
  }
});

test('a collapsed radius keeps the other normal components and does not inflate the crown', () => {
  const skeleton = treeSkeleton(maple);
  const original = midTreeGeometry(skeleton, maple, [1, 1]);
  const collapsed = midTreeGeometry(skeleton, maple, [0, 1]);
  checkNormals(collapsed);
  const { position, normal } = collapsed.attributes;
  const before = original.attributes.normal;
  let checked = 0;
  for (let i = 0; i < position.count; i++) {
    assert.equal(Math.abs(position.getX(i)), 0);
    const yz = Math.hypot(before.getY(i), before.getZ(i));
    if (yz < 1e-5) continue;
    assert.ok(Math.abs(normal.getY(i) - before.getY(i) / yz) < 1e-5);
    assert.ok(Math.abs(normal.getZ(i) - before.getZ(i) / yz) < 1e-5);
    checked++;
  }
  assert.ok(checked > 0);
  original.dispose();
  collapsed.dispose();
});

test('summer tint keeps a missing channel from erasing its neighbour and respects species and purple foliage', () => {
  for (const rgb of [[0, 0, 0], [0, .2, 0], [.2, 0, 0], [0, 0, .2]]) {
    const result = leafAlbedo(new Color(...rgb)).toArray();
    assert.ok(result.every(Number.isFinite));
    assert.deepEqual(result.map(v => v > 0), rgb.map(v => v > 0));
  }
  const leaf = new Color(.16, .30, .15);
  const broad = leafAlbedo(leaf.clone()), needle = leafAlbedo(leaf.clone(), true);
  assert.ok(broad.g > broad.r && broad.r > broad.b);
  assert.ok(needle.g < broad.g && needle.r < broad.r && needle.b < broad.b);
  const purple = leafAlbedo(new Color(.24, .16, .2));
  assert.ok(purple.b > purple.r && purple.r > purple.g);
});

// Node has no fragment renderer. Follow the guard on the two actual lighting
// operations in the assembled material, so an unused declaration cannot pass.
// Only interpret conjunctions of boolean flags or parenthesized alternatives.
function leafLightGate(material) {
  const main = material.fragmentShader.split('void main()').at(-1).replace(/\/\/.*$/gm, '');
  const gate = [...main.matchAll(/\bif\s*\((\w+)\)\s*\{([^{}]*)\}/g)]
    .find(([, , body]) => body.includes('LEAF_FILTER') && body.includes('LEAF_GLOW'));
  if (!gate) throw new Error('filter and glow must both be guarded');
  const assignments = new RegExp(`\\b${gate[1]}\\s*=\\s*([^;]+);`, 'g');
  const condition = [...main.slice(0, gate.index).matchAll(assignments)].at(-1)?.[1];
  if (!condition) throw new Error('missing leaf classification');
  const groups = condition.split('&&').map(part => {
    const group = part.replace(/\s/g, '');
    if (/^!?\w+$/.test(group)) return [group];
    if (!/^\(!?\w+(?:\|\|!?\w+)+\)$/.test(group)) throw new Error(`unsupported light condition ${part}`);
    return group.slice(1, -1).split('||');
  });
  return flags => groups.every(group => group.some(term => {
    const flag = term.replace(/^!/, '');
    if (!Object.hasOwn(flags, flag)) throw new Error(`unexpected leaf light input ${term}`);
    return term.startsWith('!') ? !flags[flag] : flags[flag];
  }));
}

test('filter and glow follow surviving leaves through flowering, leaf fall and burn at all distances', () => {
  const world = {
    course: { treeSpecies: [[0, 0, 'redbud'], [8, 0, 'pin-oak']] },
    bounds: { minX: -32, minZ: -32, maxX: 32, maxZ: 32 }, heightAt: () => 0,
    trees: new Float32Array([0, 0, 6, 2, 0, 8, 0, 14, 5, 0]),
  };
  const { calendar, uVegSeason } = vegUniforms(), snow = uVegSeason.value.w;
  const model = buildSpeciesTrees(world, QUALITY.medium, null);
  try {
    const levels = ['near', 'mid', 'far'].map(lod => {
      const material = model.materials[lod];
      assert.equal(material.uniforms.uVegSeason, uVegSeason);
      return [lod, leafLightGate(material)];
    });
    const check = (tree, season, id, twig, burn, pigment) => {
      model.setSeason(season);
      model.setTreeBurn(tree, burn);
      model.refill(0, 0);
      const mesh = model.group.children.find(m => m.visible && m.name === model.speciesOf(tree) + ' near');
      const { aTree, aTreeSeason } = mesh.geometry.attributes;
      const packed = aTree.getW(0), remaining = 1 - Math.floor(packed / 16) / 15;
      const state = seasonState(uVegSeason.value.x, aTreeSeason.getW(0));
      const alive = state.leaf * remaining;
      const green = id < alive * 1.03;
      const brown = !!(packed & 8) && !green && id > 1 - (1 - alive) * .4 * remaining;
      const bloom = !!(packed & 6) && !green && id < state.bloom * remaining * .92;
      assert.equal(twig ? 'twig' : bloom ? 'bloom' : brown ? 'brown' : green ? 'leaf' : 'bare', pigment);
      for (const [lod, eligible] of levels) {
        const mask = lod === 'far' ? { leafPixel: !twig } : { twig };
        assert.equal(eligible({ ...mask, green, brown, bloom }), pigment === 'leaf' || pigment === 'brown',
          `${lod} ${model.speciesOf(tree)} ${season} twig=${twig} burn=${burn}`);
      }
    };
    check(0, 'spring', .8, false, 0, 'bloom');
    check(0, 'summer', .8, false, 0, 'leaf');
    check(0, 'summer', 0, true, 0, 'twig'); // a twig can also pass the green id test
    check(0, 'winter', 0, true, 0, 'twig');
    check(0, 'winter', .8, false, 0, 'bare'); // far wood behind a dropped leaf
    check(1, 'autumn', .9, false, 0, 'leaf');
    check(1, 'winter', .9, false, 0, 'brown');
    check(1, 'winter', .9, true, 0, 'twig');
    check(1, 'winter', .9, false, 1, 'bare');
    check(1, 'summer', .2, false, .6, 'leaf');
    check(1, 'summer', 0, true, 1, 'twig');
  } finally {
    setVegCalendar(calendar);
    applySeason(snow);
    model.dispose();
  }
});

// Look through the centre from street height and overhead. Both views need an
// opaque interior through the change from leaf masses to painted side/top cards.
function checkCore(near, mid, far) {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const rays = [new Raycaster(new Vector3(0, 0, 2), new Vector3(0, 0, -1)),
    new Raycaster(new Vector3(0, 2, 0), new Vector3(0, -1, 0))];
  for (const { geometry } of [near, mid]) {
    const mesh = new Mesh(geometry, material);
    for (const ray of rays) {
      assert.ok(ray.intersectObject(mesh).some(hit => geometry.attributes.aFoliage.getX(hit.face.a) === 3));
    }
  }
  material.dispose();
  const { data, width } = far.material.uniforms.tImpostor.value.image;
  const column = far.geometry.attributes.aImp.getX(0);
  assert.equal(SPECIES[column], maple);
  const x = (column + .5) * IMPOSTOR_W;
  for (const y of [Math.floor((1 - maple.base) * IMPOSTOR_SIDE / 2), IMPOSTOR_SIDE + IMPOSTOR_TOP / 2]) {
    const offset = (y * width + x) * 4;
    assert.equal(data[offset + 3], 255);
    assert.ok(data[offset] > 0, 'the centre carries light as well as coverage');
  }
}

test('each fade shares one crown, tint, season and damage record through to the far cards', () => {
  const world = {
    course: { treeSpecies: [[0, 0, maple.id]] }, bounds: { minX: -32, minZ: -32, maxX: 32, maxZ: 32 },
    // Source 1 selects the same near variant that supplies the mid and far templates.
    trees: new Float32Array([0, 0, 14, 5, 0]), treeSourceIds: [1], heightAt: () => 4,
  };
  for (const quality of [QUALITY.high, QUALITY.medium, QUALITY.low]) {
    const model = buildSpeciesTrees(world, quality, null);
    try {
      const band = lod => model.materials[lod].uniforms.uLodBand.value;
      const { x: start, y: end, z: distant, w: last } = band('mid');
      assert.ok(0 < start && start < end && end < distant && distant < last);
      assert.deepEqual([band('near').z, band('near').w], [start, end]);
      assert.deepEqual([band('far').x, band('far').y], [distant, last]);
      assert.deepEqual([band('trunk').z, band('trunk').w], [distant, last]);
      const meshes = Object.fromEntries(model.group.children.filter(m => m.userData.treeLod).map(m => [m.userData.treeLod, m]));
      const { near, mid, trunk, far } = meshes;
      assert.ok(near.castShadow && near.userData.leafShadow && trunk.castShadow);
      assert.ok(!mid.castShadow && !far.castShadow);
      assert.ok(near.geometry.index.count / 3 <= (quality === QUALITY.low ? 1060 : 1880));
      assert.ok(mid.geometry.index.count / 3 <= 316);
      assert.equal(far.geometry.index.count / 3, 4);
      assert.deepEqual(mid.geometry.userData.unitScale, near.geometry.userData.unitScale);
      assert.equal(near.material.uniforms.tLeafAtlas.value, mid.material.uniforms.tLeafAtlas.value);
      model.setTreeBurn(0, .6);
      const record = mesh => [
        ...mesh.instanceColor.array.slice(0, 3),
        ...mesh.geometry.attributes.aBark.array.slice(0, 4),
        ...mesh.geometry.attributes.aTreeSeason.array.slice(0, 4),
        ...mesh.geometry.attributes.aTree.array.slice(0, 4),
      ];
      let reference;
      const visit = (distance, ...active) => {
        model.refill(distance, 0);
        assert.equal(model.stats().treeDraws, active.length);
        reference ??= record(near);
        for (const mesh of active) {
          assert.ok(mesh.visible && mesh.count === 1);
          assert.equal(mesh.material.uniforms.uSunColor, model.materials.shared.uSunColor);
          assert.equal(mesh.material.uniforms.uAmbient, model.materials.shared.uAmbient);
          assert.deepEqual(record(mesh), reference);
        }
      };
      visit(0, near, trunk);
      assert.ok(reference.every(Number.isFinite));
      assert.ok(near.instanceColor.getY(0) > 0);
      assert.equal(Math.floor(near.geometry.attributes.aTree.getW(0) / 16), 9);
      for (const d of [start, (start + end) / 2, end]) visit(d, near, mid, trunk);
      assert.deepEqual(near.instanceMatrix.array, mid.instanceMatrix.array);
      visit((end + distant) / 2, mid, trunk);
      for (const d of [distant, (distant + last) / 2, last]) visit(d, mid, trunk, far);
      const top = (mesh, y) => new Vector3(0, y, 0).applyMatrix4(new Matrix4().fromArray(mesh.instanceMatrix.array));
      assert.ok(top(mid, 1).distanceTo(top(far, 1)) < 1e-5);
      assert.ok(top(far, 0).y <= world.heightAt(0, 0), 'the far trunk stays grounded');
      checkCore(near, mid, far);
      visit(last * 1.5, far);
    } finally {
      model.dispose();
    }
  }
});
