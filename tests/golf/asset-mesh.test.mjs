// CC0 asset pipeline: tools/golf/import-model.mjs (glTF -> .cmesh) and public/golf/js/asset-mesh.js (runtime).
// Fixtures are built here in code (no downloads). Run with --import ./tests/golf/three-register.mjs.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { findEncoder, importModel, normaliseLicence, recordSource, simplify } from '../../tools/golf/import-model.mjs';
import { buildAsset, createAssetInstances, decodeCmesh, loadAsset, loadAssetMesh, peek } from '../../public/golf/js/asset-mesh.js';

const work = mkdtempSync(join(tmpdir(), 'cta-asset-test-'));
after(() => rmSync(work, { recursive: true, force: true }));
const outRoot = join(work, 'assets3d');
const sources = join(work, 'SOURCES.txt');
writeFileSync(sources, 'Existing notices\nsecond line\n');
const LICENCE = { source: 'Fixture Library', author: 'Test Author', url: 'https://example.org/item', licence: 'CC0-1.0', date: '2026-12-12', outRoot, sources, quiet: true };

// ------------------------------------------------------------ tiny glTF writer

function gltf() {
  const bins = [];
  let length = 0;
  const json = { asset: { version: '2.0' }, buffers: [], bufferViews: [], accessors: [], meshes: [], nodes: [], materials: [], scenes: [{ nodes: [] }], scene: 0 };
  const add = (typed, type, componentType, extra = {}) => {
    const pad = (4 - (length % 4)) % 4;
    if (pad) { bins.push(Buffer.alloc(pad)); length += pad; }
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: buf.length });
    bins.push(buf); length += buf.length;
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: typed.length / n, type, ...extra });
    return json.accessors.length - 1;
  };
  const f32 = (arr, type) => {
    const a = Float32Array.from(arr), n = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1, MAT4: 16 }[type];
    const extra = {};
    if (type === 'VEC3') {
      extra.min = [0, 1, 2].map(k => Math.min(...a.filter((_, i) => i % n === k)));
      extra.max = [0, 1, 2].map(k => Math.max(...a.filter((_, i) => i % n === k)));
    }
    if (type === 'SCALAR') { extra.min = [Math.min(...a)]; extra.max = [Math.max(...a)]; }
    return add(a, type, 5126, extra);
  };
  return {
    json, add, f32,
    mesh(name, geo, material, extraAttributes = {}) {
      const attributes = { POSITION: f32(geo.pos, 'VEC3'), NORMAL: f32(geo.nrm, 'VEC3'), ...extraAttributes };
      if (geo.uv) attributes.TEXCOORD_0 = f32(geo.uv, 'VEC2');
      json.meshes.push({ name, primitives: [{ attributes, indices: add(Uint16Array.from(geo.idx), 'SCALAR', 5123), material }] });
      return json.meshes.length - 1;
    },
    node(def, root = false) { json.nodes.push(def); if (root) json.scenes[0].nodes.push(json.nodes.length - 1); return json.nodes.length - 1; },
    write(path, { glb = false } = {}) {
      const bin = Buffer.concat(bins, length);
      if (!glb) {
        const binName = path.replace(/\.gltf$/, '.bin');
        writeFileSync(binName, bin);
        json.buffers = [{ uri: binName.split('/').pop(), byteLength: bin.length }];
        writeFileSync(path, JSON.stringify(json));
        return path;
      }
      json.buffers = [{ byteLength: bin.length }];
      let text = Buffer.from(JSON.stringify(json));
      text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
      const binPadded = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
      const header = Buffer.alloc(12);
      header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + text.length + 8 + binPadded.length, 8);
      const chunk = (data, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]); };
      writeFileSync(path, Buffer.concat([header, chunk(text, 0x4e4f534a), chunk(binPadded, 0x004e4942)]));
      return path;
    },
  };
}

function sphere(radius = 1, seg = 24, rings = 16) {
  const pos = [], nrm = [], uv = [], idx = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) {
    const th = (r / rings) * Math.PI, ph = (s / seg) * Math.PI * 2;
    const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    pos.push(...n.map(v => v * radius)); nrm.push(...n); uv.push(s / seg, r / rings);
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
    const a = r * (seg + 1) + s, b = a + seg + 1;
    if (r > 0) idx.push(a, a + 1, b);
    if (r < rings - 1) idx.push(a + 1, b + 1, b);
  }
  return { pos, nrm, uv, idx };
}

function box(sx, sy, sz, c = [0, 0, 0]) {
  const pos = [], nrm = [], idx = [], half = [sx / 2, sy / 2, sz / 2];
  for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3, base = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0], n = [0, 0, 0];
      p[axis] = sign * half[axis]; p[u] = a * half[u]; p[v] = b * half[v]; n[axis] = sign;
      pos.push(...p.map((x, k) => x + c[k])); nrm.push(...n);
    }
    idx.push(...(sign > 0 ? [base, base + 1, base + 2, base, base + 2, base + 3] : [base, base + 2, base + 1, base, base + 3, base + 2]));
  }
  return { pos, nrm, idx };
}

// Static "car": a sphere body (in centimetres), a badge that must be stripped and two wheel boxes to split out.
function carFixture(path) {
  const g = gltf();
  g.json.materials.push({ name: 'Paint', pbrMetallicRoughness: { baseColorFactor: [0.5, 0.1, 0.1, 1], metallicFactor: 0.2, roughnessFactor: 0.4 } });
  g.json.materials.push({ name: 'Rubber', pbrMetallicRoughness: { baseColorFactor: [0.02, 0.02, 0.02, 1], metallicFactor: 0, roughnessFactor: 0.9 } });
  g.json.materials.push({ name: 'Chrome', pbrMetallicRoughness: { metallicFactor: 1, roughnessFactor: 0.1 } });
  const body = g.mesh('BodyMesh', sphere(1), 0);
  const wheel = g.mesh('WheelMesh', box(0.2, 0.2, 0.2), 1);
  const badge = g.mesh('badge', { pos: [-0.05, -0.05, 1.01, 0.05, -0.05, 1.01, 0.05, 0.05, 1.01, -0.05, 0.05, 1.01], nrm: Array(4).fill([0, 0, 1]).flat(), idx: [0, 1, 2, 0, 2, 3] }, 2);
  const kids = [
    g.node({ name: 'Body', mesh: body }),
    g.node({ name: 'Badge_Logo', mesh: badge }),
    g.node({ name: 'Wheel_FL', mesh: wheel, translation: [0.6, -0.5, 0] }),
    g.node({ name: 'Wheel_FR', mesh: wheel, translation: [-0.6, -0.5, 0] }),
  ];
  g.node({ name: 'Car', scale: [100, 100, 100], children: kids }, true);
  return g.write(path);
}

// Rigged "person": a two-bone cylinder with a rigid hat on the spine and one clip.
function personFixture(path) {
  const g = gltf();
  g.json.materials.push({ name: 'Skin', pbrMetallicRoughness: { baseColorFactor: [0.8, 0.6, 0.5, 1], metallicFactor: 0 } });
  g.json.materials.push({ name: 'Hat', pbrMetallicRoughness: { baseColorFactor: [0.1, 0.1, 0.3, 1], metallicFactor: 0 } });
  const seg = 12, rings = 8, pos = [], nrm = [], idx = [], joints = [], weights = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < seg; s++) {
    const a = (s / seg) * Math.PI * 2, y = (r / rings) * 2;
    pos.push(0.2 * Math.cos(a), y, 0.2 * Math.sin(a)); nrm.push(Math.cos(a), 0, Math.sin(a));
    const w = Math.min(1, Math.max(0, y - 0.75) / 0.5);
    joints.push(0, 1, 0, 0); weights.push(1 - w, w, 0, 0);
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
    const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  const bodyMesh = g.mesh('BodyMesh', { pos, nrm, idx }, 0, {
    JOINTS_0: g.add(Uint8Array.from(joints), 'VEC4', 5121), WEIGHTS_0: g.f32(weights, 'VEC4'),
  });
  const hatMesh = g.mesh('HatMesh', box(0.3, 0.1, 0.3), 1);
  const ibm = g.f32([...new THREE.Matrix4().toArray(), ...new THREE.Matrix4().makeTranslation(0, -1, 0).toArray()], 'MAT4');
  // nodes: 0 Armature, 1 Hips, 2 Spine, 3 Hat, 4 Body
  g.node({ name: 'Armature', children: [1, 4] }, true);
  g.node({ name: 'Hips', children: [2] });
  g.node({ name: 'Spine', translation: [0, 1, 0], children: [3] });
  g.node({ name: 'Hat', mesh: hatMesh, translation: [0, 1.1, 0] });
  g.node({ name: 'Body', mesh: bodyMesh, skin: 0 });
  g.json.skins = [{ joints: [1, 2], inverseBindMatrices: ibm }];
  const q90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2).toArray();
  g.json.animations = [{
    name: 'Armature|Bend',
    samplers: [
      { input: g.f32([0, 1], 'SCALAR'), output: g.f32([0, 0, 0, 1, ...q90], 'VEC4'), interpolation: 'LINEAR' },
      { input: g.f32([0, 0.5], 'SCALAR'), output: g.f32([0, 0, 0, 0, 0.5, 0], 'VEC3'), interpolation: 'STEP' },
      { input: g.f32([0, 1], 'SCALAR'), output: g.f32([1, 1, 1, 1, 1, 1], 'VEC3') },
    ],
    channels: [
      { sampler: 0, target: { node: 2, path: 'rotation' } },
      { sampler: 1, target: { node: 1, path: 'translation' } },
      { sampler: 2, target: { node: 1, path: 'scale' } },
    ],
  }];
  return g.write(path, { glb: true });
}

const load = dir => ({ manifest: JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')), decoded: decodeCmesh(readFileSync(join(dir, 'mesh.cmesh'))) });
const carPath = carFixture(join(work, 'car.gltf'));
const personPath = personFixture(join(work, 'person.glb'));
const car = importModel({ input: carPath, category: 'cars', name: 'fixture-car', title: 'Fixture car', units: 'cm', strip: ['badge'], split: ['^wheel'], lods: '1,0.5,0.2', ...LICENCE });

test('static model round-trips through .cmesh into BufferGeometry with stripped badge, split wheels and LODs', async () => {
  const { manifest, decoded } = load(car.outDir);
  assert.deepEqual(manifest.stripped, ['Badge_Logo']);
  assert.equal(manifest.licence.licence, 'CC0-1.0');
  // centimetres -> metres, grounded and centred; the badge (z = 1.01) no longer widens the bounds
  assert.deepEqual(manifest.size.map(v => Math.round(v * 100) / 100), [2, 2, 2]);
  assert.ok(Math.abs(manifest.bounds.min[1]) < 1e-6);
  assert.deepEqual(manifest.parts.map(p => p.name), ['body', 'Wheel_FL', 'Wheel_FR']);
  assert.deepEqual(manifest.parts[1].pivot.map(v => Math.round(v * 100) / 100), [0.6, 0.5, 0]);
  const tris = manifest.lods.map(l => l.triangles);
  assert.equal(tris[0], 720 + 24);
  assert.equal(tris.length, 3);
  assert.ok(tris[1] < tris[0] * 0.6 && tris[2] < tris[1] * 0.6, `LOD triangles ${tris}`);
  assert.deepEqual(manifest.lods.map(l => l.distance > 0), [false, true, true]);
  assert.deepEqual(manifest.materials.map(m => m.name), ['Paint', 'Rubber']);

  const asset = await buildAsset(manifest, decoded, { textures: false });
  const obj = asset.create();
  assert.deepEqual(obj.children.map(c => c.name), ['body', 'Wheel_FL', 'Wheel_FR']);
  const body = obj.getObjectByName('body');
  assert.ok(body.isLOD);
  assert.equal(body.levels.length, 3);
  body.levels.forEach((level, i) => {
    const g = level.object.geometry;
    const partTris = g.index.count / 3;
    assert.equal(partTris, manifest.parts[0].triangles[i]);
    assert.equal(g.groups.length, 1);
  });
  // dequantised positions stay on the 1 m sphere centred at y = 1, and normals point outwards
  const g0 = body.levels[0].object.geometry, p = g0.attributes.position, n = g0.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).sub(new THREE.Vector3(0, 1, 0));
    assert.ok(Math.abs(v.length() - 1) < 2e-4, `radius ${v.length()}`);
    assert.ok(new THREE.Vector3().fromBufferAttribute(n, i).dot(v.normalize()) > 0.999);
  }
  assert.ok(g0.attributes.uv);
  const fixed = asset.create({ lod: 2 });
  assert.ok(fixed.getObjectByName('body').isMesh);
  assert.equal(fixed.getObjectByName('body').geometry, body.levels[2].object.geometry, 'geometry is shared between copies');
  assert.equal(fixed.getObjectByName('Wheel_FL').material, asset.materials, 'materials are shared between copies');
});

test('rigged model keeps skin, bones and an animation clip that bends the mesh', async () => {
  const result = importModel({ input: personPath, category: 'people', name: 'fixture-person', lods: '1,0.5', ...LICENCE });
  const { manifest, decoded } = load(result.outDir);
  assert.equal(manifest.rigged, true);
  assert.equal(manifest.bones, 4); // AssetRoot, Armature, Hips, Spine
  assert.deepEqual(manifest.animations.map(a => a.name), ['Bend']);
  assert.equal(manifest.lods.length, 2);
  assert.ok(Math.abs(manifest.bounds.max[1] - 2.15) < 1e-3, 'hat top is the highest point');

  const asset = await buildAsset(manifest, decoded, { textures: false });
  const clip = asset.clip('bend');
  assert.equal(clip.duration, 1);
  const tracks = Object.fromEntries(clip.tracks.map(t => [t.name, t]));
  assert.equal(tracks['Spine.quaternion'].times.length, 2);
  assert.equal(tracks['Hips.position'].getInterpolation(), THREE.InterpolateDiscrete);
  assert.equal(tracks['Hips.scale'].times.length, 1, 'constant tracks collapse to one key');

  const person = asset.create({ lod: 0 });
  const mesh = person.getObjectByProperty('isSkinnedMesh', true);
  assert.ok(mesh, 'skinned mesh');
  assert.deepEqual(mesh.skeleton.bones.map(b => b.name), ['AssetRoot', 'Armature', 'Hips', 'Spine']);
  assert.equal(mesh.geometry.groups.length, 2);
  const pos = mesh.geometry.attributes.position;
  let top = -1, hat = -1;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getY(i) - 2) < 1e-3 && Math.abs(pos.getX(i) - 0.2) < 1e-3 && Math.abs(pos.getZ(i)) < 1e-3) top = i;
    if (pos.getY(i) > 2.1) hat = i;
  }
  assert.ok(top >= 0 && hat >= 0);
  const mixer = new THREE.AnimationMixer(person);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce);
  action.clampWhenFinished = true;
  action.play();
  mixer.setTime(1);
  person.updateMatrixWorld(true);
  mesh.skeleton.update();
  const bent = mesh.applyBoneTransform(top, new THREE.Vector3().fromBufferAttribute(pos, top));
  // spine turned 90 degrees about z at y = 1 and the hips stepped up 0.5 m
  assert.ok(bent.distanceTo(new THREE.Vector3(-1, 1.7, 0)) < 0.01, `top vertex at ${bent.toArray()}`);
  const hatMoved = mesh.applyBoneTransform(hat, new THREE.Vector3().fromBufferAttribute(pos, hat));
  assert.ok(hatMoved.x < -1, `rigid hat follows the spine: ${hatMoved.toArray()}`);
});

test('licence: only CC0-1.0 is accepted and recorded once under the CC0 heading', () => {
  assert.equal(normaliseLicence('CC0'), 'CC0-1.0');
  assert.equal(normaliseLicence('cc0 1.0'), 'CC0-1.0');
  for (const licence of ['CC-BY-4.0', 'CC BY-SA', 'Public domain', '', undefined]) {
    assert.throws(() => importModel({ input: carPath, category: 'cars', name: 'nope', ...LICENCE, licence }), /only CC0-1.0/);
  }
  assert.throws(() => importModel({ input: carPath, category: 'buildings', name: 'nope', ...LICENCE }), /category/);
  assert.ok(!existsSync(join(outRoot, 'cars', 'nope')));
  const again = importModel({ input: carPath, category: 'cars', name: 'fixture-car', title: 'Fixture car', units: 'cm', strip: ['badge'], split: ['^wheel'], lods: '1,0.5,0.2', ...LICENCE });
  assert.equal(again.manifest.sourcesRecord, 'unchanged');
  const text = readFileSync(sources, 'utf8');
  assert.ok(text.startsWith('Existing notices\nsecond line\n'));
  assert.equal(text.split('\nCC0 3D assets\n').length, 2);
  const lines = text.split('\n');
  assert.equal(lines.filter(l => l.startsWith('assets3d/cars/fixture-car:')).length, 1);
  assert.match(text, /assets3d\/cars\/fixture-car: "Fixture car" by Test Author, Fixture Library, https:\/\/example.org\/item, CC0 1.0, retrieved 2026-12-12\./);
  const heading = lines.indexOf('CC0 3D assets');
  assert.ok(lines.slice(heading + 1, heading + 4).every(Boolean), 'entries stay in one block under the heading');
  assert.equal(recordSource(sources, { category: 'cars', name: 'fixture-car', licence: { ...LICENCE, title: 'Renamed' } }), 'updated');
});

test('compressed glTF is refused with the extension named', () => {
  const g = gltf();
  g.mesh('m', box(1, 1, 1), undefined);
  g.node({ name: 'n', mesh: 0 }, true);
  g.json.extensionsUsed = g.json.extensionsRequired = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression'];
  const path = g.write(join(work, 'draco.gltf'));
  assert.throws(() => importModel({ input: path, category: 'trees', name: 'draco', ...LICENCE }), /KHR_draco_mesh_compression, EXT_meshopt_compression/);
});

test('simplify keeps borders and reaches the target on a grid', () => {
  const n = 30, pos = [], idx = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) pos.push(x / n, Math.sin(x / 5) * 0.05, y / n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const out = simplify(Float32Array.from(pos), Uint32Array.from(idx), 200);
  assert.ok(out.length / 3 <= 210 && out.length / 3 > 50, `got ${out.length / 3}`);
  const used = new Set(out);
  for (const corner of [0, n, n * (n + 1), (n + 1) * (n + 1) - 1]) assert.ok(used.has(corner), 'corners stay');
});

test('loadAsset caches, peek is synchronous, failures resolve null, instancing buckets by LOD', async () => {
  const fetch = async url => {
    const path = join(outRoot, decodeURIComponent(new URL(url).pathname.replace(/^\/assets3d\//, '')));
    if (!existsSync(path)) return { ok: false, status: 404 };
    const buf = readFileSync(path);
    return { ok: true, status: 200, json: async () => JSON.parse(buf), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  };
  const url = 'http://test.local/assets3d/cars/fixture-car/manifest.json';
  assert.equal(peek(url), null);
  const pending = loadAsset(url, { fetch });
  assert.equal(loadAsset(url, { fetch }), pending, 'one request per asset');
  const asset = await pending;
  assert.ok(asset);
  assert.equal(peek(url), asset);
  const object = await loadAssetMesh('http://test.local/assets3d/cars/fixture-car/', { fetch, lod: 1 });
  assert.equal(object.getObjectByName('body').geometry, asset.parts[0].geometries[1]);

  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await loadAsset('http://test.local/assets3d/cars/missing/manifest.json', { fetch }), null);
    assert.equal(await loadAssetMesh('http://test.local/assets3d/cars/missing/manifest.json', { fetch }), null);
  } finally { console.warn = warn; }

  const many = createAssetInstances(asset, { capacity: 8 });
  const near = many.add({ position: new THREE.Vector3(0, 0, 5) });
  many.add({ position: new THREE.Vector3(0, 0, asset.lodDistances[1] + 1), rotationY: 1 });
  many.add(new THREE.Matrix4().makeTranslation(0, 0, asset.lodDistances[2] + 1));
  many.setColor(near, 0xff0000);
  const camera = new THREE.PerspectiveCamera();
  camera.updateMatrixWorld();
  many.update(camera);
  const counts = many.object.children.map(m => m.count);
  assert.deepEqual(counts, [1, 1, 1, 1, 1, 1, 1, 1, 1]); // 3 parts x 3 levels
  const wheel = many.object.children.find(m => m.name.endsWith('Wheel_FL:lod0'));
  const e = wheel.instanceMatrix.array;
  assert.ok(Math.abs(e[12] - 0.6) < 1e-6 && Math.abs(e[14] - 5) < 1e-6, 'part pivot applied to instance matrix');
  assert.equal(wheel.instanceColor.array[0], 1);
  many.remove(near);
  many.update();
  assert.deepEqual(many.object.children.map(m => m.count), [2, 0, 0, 2, 0, 0, 2, 0, 0]);
  assert.equal(createAssetInstances(null), null);
});

function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.subarray(y * w * 4, (y + 1) * w * 4)).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('textures are re-encoded to webp within the size cap', { skip: !findEncoder() && 'no cwebp or PIL here' }, () => {
  const g = gltf();
  const pixels = new Uint8Array(64 * 32 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256));
  const img = Uint8Array.from(png(64, 32, pixels));
  const view = g.add(img, 'SCALAR', 5121);
  const bufferView = g.json.accessors.pop().bufferView;
  g.json.images = [{ name: 'leaf', bufferView, mimeType: 'image/png' }];
  g.json.textures = [{ source: 0 }];
  g.json.materials.push({ name: 'Leaf', alphaMode: 'MASK', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0, extensions: { KHR_texture_transform: { scale: [2, 2] } } } } });
  const s = sphere(1, 8, 6);
  g.mesh('leaves', s, 0);
  g.node({ name: 'Tree', mesh: 0 }, true);
  assert.equal(view, 0);
  const path = g.write(join(work, 'tree.glb'), { glb: true });
  const result = importModel({ input: path, category: 'trees', name: 'fixture-tree', maxTexture: 16, ...LICENCE });
  const tex = result.manifest.textures[0];
  assert.equal(tex.file, 't0.webp');
  assert.deepEqual([tex.width, tex.height], [16, 8]);
  assert.equal(readFileSync(join(result.outDir, 't0.webp')).toString('ascii', 8, 12), 'WEBP');
  const m = result.manifest.materials[0];
  assert.equal(m.maps.map.texture, 0);
  assert.deepEqual(m.maps.map.transform.scale, [2, 2]);
  assert.equal(m.alphaMode, 'MASK');
  assert.equal(result.manifest.bytes.total, result.manifest.bytes.mesh + tex.bytes);
});
