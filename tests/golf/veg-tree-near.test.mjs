// Trees at arm's length: what a player sees standing under or beside one.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { SPECIES, LEAF_CELLS } from '../../public/golf/js/veg-species.js';
import { ATLAS_SIZE, atlasCell, envelopeRadius, leafAtlasData, speciesTemplates } from '../../public/golf/js/veg-tree-models.js';

const templates = speciesTemplates(false), atlas = leafAtlasData();
const broad = templates.filter(t => !t.species.conifer);
const texel = (u, v) => (Math.min(ATLAS_SIZE - 1, Math.floor(v * ATLAS_SIZE)) * ATLAS_SIZE + Math.min(ATLAS_SIZE - 1, Math.floor(u * ATLAS_SIZE))) * 4;

/** The triangles of some foliage kinds as a mesh with their atlas coordinates. */
function part(geometry, wanted) {
  const { position, uv, aFoliage } = geometry.attributes, index = geometry.index.array, at = [], tex = [];
  for (let i = 0; i < index.length; i += 3) {
    if (!wanted(aFoliage.getX(index[i]))) continue;
    for (let k = 0; k < 3; k++) { const v = index[i + k]; at.push(position.getX(v), position.getY(v), position.getZ(v)); tex.push(uv.getX(v), uv.getY(v)); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new Float32BufferAttribute(tex, 2));
  return new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
}

test('looking up from the trunk of a broadleaf tree you see leaves, wood and patches of sky', () => {
  const ray = new Raycaster(), eye = new Vector3(.12, -1.25, .08);
  for (const { species, near } of broad) {
    const leaves = part(near[0], k => k === 1 || k === 2), wood = part(near[0], k => k < 0);
    let sky = 0, bark = 0, n = 0;
    for (let i = 0; i < 260; i++) {
      // Directions spread evenly over the cone that the crown fills from here.
      const r = .62 * Math.sqrt((i + .5) / 260), a = i * 2.39996;
      ray.set(eye, new Vector3(Math.cos(a) * r, 1, Math.sin(a) * r).normalize());
      n++;
      const leaf = ray.intersectObject(leaves).find(h => atlas[texel(h.uv.x, h.uv.y)] > 127), branch = ray.intersectObject(wood)[0];
      if (branch && (!leaf || branch.distance < leaf.distance)) bark++;
      else if (!leaf) sky++;
    }
    assert.ok(sky / n > .06 && sky / n < .6, `${species.id}: ${(100 * sky / n).toFixed(0)} % sky`);
    assert.ok(bark / n > .04, `${species.id}: ${(100 * bark / n).toFixed(0)} % branches`);
  }
});

test('no leaf spray floats: each starts at a twig, branch or limb', () => {
  for (const { species, near } of broad) {
    const { position, aFoliage } = near[0].attributes, index = near[0].index.array, wood = [], bases = [];
    for (let v = 0; v < position.count; v++) if (aFoliage.getX(v) < 0) wood.push(new Vector3().fromBufferAttribute(position, v));
    // A spray is one quad: its stem end is the lowest edge of its atlas cell.
    const { uv } = near[0].attributes;
    for (let i = 0; i < index.length; i += 6) {
      if (aFoliage.getX(index[i]) !== 1) continue;
      const ids = [...new Set(index.slice(i, i + 6))].sort((a, b) => uv.getY(b) - uv.getY(a));
      bases.push(new Vector3().fromBufferAttribute(position, ids[0]).add(new Vector3().fromBufferAttribute(position, ids[1])).multiplyScalar(.5));
    }
    const loose = bases.filter(b => !wood.some(w => w.distanceTo(b) < .3)).length;
    assert.ok(bases.length > 300 / 6 && loose / bases.length < .03, `${species.id}: ${loose} of ${bases.length} sprays far from any wood`);
  }
});

test('leaves near the viewer are leaf-sized: a spray holds dozens and none is a slab', () => {
  for (const [k, type] of LEAF_CELLS.entries()) {
    if (['spruce', 'cedar', 'pine'].includes(type)) continue;
    const [u, v] = atlasCell(k), ids = new Set();
    let covered = 0;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = ((v * ATLAS_SIZE + y) * ATLAS_SIZE + u * ATLAS_SIZE + x) * 4;
      if (atlas[i] > 127 && atlas[i + 3] < 128) { covered++; ids.add(atlas[i + 1]); }
    }
    assert.ok(ids.size > 30, `${type}: ${ids.size} leaves`);
    assert.ok(covered / ids.size < 700, `${type}: a leaf covers ${(covered / ids.size).toFixed(0)} texels of a 1.3 m spray`);
  }
});

test('a leaf keeps its own id past its edge, so filtering cannot draw a rim or make it sparkle', () => {
  let edge = 0, blank = 0;
  for (let y = 1; y < ATLAS_SIZE - 1; y++) for (let x = 1; x < ATLAS_SIZE - 1; x++) {
    const i = (y * ATLAS_SIZE + x) * 4;
    if (atlas[i] > 5) continue;
    for (const j of [i - 4, i + 4, i - ATLAS_SIZE * 4, i + ATLAS_SIZE * 4]) {
      if (atlas[j] <= 127 || atlas[j + 3] > 127 || atlas[j + 1] < 8) continue;
      edge++;
      if (atlas[i + 1] === 0 && atlas[i + 2] === 0) blank++;
      break;
    }
  }
  assert.ok(edge > 20000, String(edge));
  assert.ok(blank / edge < .01, `${blank} of ${edge} edge texels are blank`);
});

test('the common street trees differ in outline, leaf or bark', () => {
  const common = ['silver-maple', 'sugar-maple', 'pin-oak', 'hackberry', 'green-ash', 'sweetgum', 'crabapple', 'redbud', 'callery-pear', 'red-cedar', 'spruce', 'pine'];
  const list = common.map(id => SPECIES.find(s => s.id === id));
  assert.ok(list.every(Boolean));
  const outline = s => Array.from({ length: 9 }, (_, k) => envelopeRadius(s.envelope, -.8 + .2 * k));
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) {
    const shape = Math.max(...outline(a).map((r, k) => Math.abs(r - outline(b)[k])));
    const marks = (a.leaf !== b.leaf) + (a.barkStyle !== b.barkStyle) + (Math.abs(a.gaps - b.gaps) > .2) + (a.leaders !== b.leaders) + (shape > .12 ? 2 : 0);
    assert.ok(marks >= 2, `${a.id} and ${b.id} look alike`);
  }
});
