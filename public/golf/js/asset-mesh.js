// Runtime loader for CC0 asset meshes made by tools/golf/import-model.mjs
// (public/golf/assets3d/<category>/<name>/manifest.json + mesh.cmesh + t<k>.webp).
//
//   const asset = await loadAsset(assetUrl('trees', 'oak-01'));   // shared, cached; null on any failure
//   const tree = asset?.create({ lod: 'auto' }) ?? proceduralTree(); // new Object3D per call, shared geometry/materials
//   const sameTree = await loadAssetMesh(url, { lod: 1 });           // shortcut: load + create
//   peek(url)                                                        // sync: the loaded Asset or null
//   const many = createAssetInstances(asset, { capacity: 500 });     // instanced copies with per-instance LOD
//
// Rigged assets return a Group holding the bone hierarchy and one SkinnedMesh per LOD; animate with
// new THREE.AnimationMixer(object).clipAction(asset.clip('Walk')). Standard/physical/basic materials only,
// so the same objects render in WebGLRenderer and in WebGPURenderer (which converts them to node materials).
import * as THREE from 'three';

export const CMESH_VERSION = 1;
const MAGIC = 0x48534d43; // 'CMSH'
const IDENTITY = new THREE.Matrix4();
const WRAP = { repeat: THREE.RepeatWrapping, clamp: THREE.ClampToEdgeWrapping, mirror: THREE.MirroredRepeatWrapping };
const VIEW = { u16q: Uint16Array, u16n: Uint16Array, u16: Uint16Array, oct16: Int16Array, i16n: Int16Array, u8: Uint8Array, u8n: Uint8Array, f32: Float32Array, u32: Uint32Array };

/** URL of an asset's manifest. */
export function assetUrl(category, name) {
  return `/golf/assets3d/${category}/${name}/manifest.json`;
}

// ---------------------------------------------------------------- .cmesh decoding (pure, no three.js objects)

function decodeOctahedral(src, count) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let x = src[i * 2] / 32767, y = src[i * 2 + 1] / 32767;
    const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0);
    x += x >= 0 ? -t : t; y += y >= 0 ? -t : t;
    const len = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / len; out[i * 3 + 1] = y / len; out[i * 3 + 2] = z / len;
  }
  return out;
}

/** Decodes a .cmesh ArrayBuffer (or view) into plain typed arrays. Throws on a malformed or newer file. */
export function decodeCmesh(input) {
  const buffer = input instanceof ArrayBuffer ? input : input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  const dv = new DataView(buffer);
  if (buffer.byteLength < 16 || dv.getUint32(0, true) !== MAGIC) throw new Error('not a .cmesh file');
  const version = dv.getUint16(4, true);
  if (version !== CMESH_VERSION) throw new Error(`unsupported .cmesh version ${version}`);
  const jsonLength = dv.getUint32(8, true), binLength = dv.getUint32(12, true);
  if (16 + jsonLength + binLength > buffer.byteLength) throw new Error('truncated .cmesh');
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 16, jsonLength)));
  const bin = 16 + jsonLength;
  const raw = (d, count) => new VIEW[d.t](buffer, bin + d.o, count);
  const attribute = (d, vertices) => {
    if (d.t === 'oct16') return decodeOctahedral(raw(d, vertices * 2), vertices);
    const src = raw(d, vertices * d.n);
    if (d.t === 'f32') return src;
    if (d.t === 'u8' || d.t === 'u16') return Uint16Array.from(src);
    const out = new Float32Array(src.length);
    if (d.t === 'u16q') for (let i = 0; i < src.length; i++) { const k = i % d.n; out[i] = d.min[k] + (src[i] / 65535) * (d.max[k] - d.min[k]); }
    else { const s = d.t === 'u8n' ? 255 : 65535; for (let i = 0; i < src.length; i++) out[i] = src[i] / s; }
    return out;
  };
  const parts = info.parts.map(part => ({
    name: part.name, pivot: part.pivot,
    lods: part.lods.map(level => {
      if (level.ref !== undefined) return { ref: level.ref };
      const attributes = {};
      for (const [name, d] of Object.entries(level.attributes)) attributes[name] = attribute(d, level.vertices);
      return { vertices: level.vertices, triangles: level.triangles, groups: level.groups, attributes, index: raw(level.index, level.index.count) };
    }),
  }));
  const out = { version, rigged: !!info.rigged, parts, bones: info.bones ?? [], boneInverses: null, animations: [] };
  if (info.rigged) {
    out.boneInverses = raw(info.boneInverses, info.boneInverses.count);
    out.animations = (info.animations ?? []).map(a => ({
      name: a.name, duration: a.duration,
      tracks: a.tracks.map(t => {
        let values = raw(t.values, t.values.count);
        if (t.values.t === 'i16n') {
          const q = new Float32Array(values.length);
          for (let i = 0; i < q.length; i += 4) {
            const len = Math.hypot(values[i], values[i + 1], values[i + 2], values[i + 3]) || 1;
            for (let k = 0; k < 4; k++) q[i + k] = values[i + k] / len;
          }
          values = q;
        }
        return { bone: t.bone, path: t.path, interp: t.interp, times: raw(t.times, t.times.count), values };
      }),
    }));
  }
  return out;
}

// ---------------------------------------------------------------- three.js objects

function makeGeometry(level) {
  const g = new THREE.BufferGeometry();
  const A = level.attributes;
  g.setAttribute('position', new THREE.BufferAttribute(A.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(A.normal, 3));
  if (A.uv) g.setAttribute('uv', new THREE.BufferAttribute(A.uv, 2));
  if (A.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(A.uv1, 2));
  if (A.color) g.setAttribute('color', new THREE.BufferAttribute(A.color, 4));
  if (A.skinIndex) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(A.skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(A.skinWeight, 4));
  }
  g.setIndex(new THREE.BufferAttribute(level.index, 1));
  for (const [start, count, material] of level.groups) g.addGroup(start, count, material);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function makeMaterial(def) {
  const Type = def.type === 'basic' ? THREE.MeshBasicMaterial : def.type === 'physical' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Type();
  m.name = def.name;
  m.color.setRGB(def.color[0], def.color[1], def.color[2], THREE.LinearSRGBColorSpace);
  m.opacity = def.opacity ?? 1;
  if (def.alphaMode === 'BLEND') { m.transparent = true; m.depthWrite = false; }
  if (def.alphaMode === 'MASK') m.alphaTest = def.alphaCutoff ?? 0.5;
  m.side = def.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
  m.vertexColors = !!def.vertexColors;
  if (def.type !== 'basic') {
    m.metalness = def.metalness ?? 1;
    m.roughness = def.roughness ?? 1;
    m.emissive.setRGB(...(def.emissive ?? [0, 0, 0]), THREE.LinearSRGBColorSpace);
    m.emissiveIntensity = def.emissiveIntensity ?? 1;
  }
  if (def.type === 'physical') {
    if (def.clearcoat !== undefined) { m.clearcoat = def.clearcoat; m.clearcoatRoughness = def.clearcoatRoughness ?? 0; }
    if (def.transmission !== undefined) m.transmission = def.transmission;
    if (def.ior !== undefined) m.ior = def.ior;
  }
  return m;
}

const images = new Map();   // texture file URL -> Promise<THREE.Texture|null> (one decoded image each)
const variants = new Map(); // URL + sampler settings -> Promise<THREE.Texture|null>

async function decodeImage(url, fetchFn) {
  if (typeof createImageBitmap === 'function') {
    const response = await fetchFn(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    return createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  }
  if (typeof Image === 'function') {
    return new Promise((done, fail) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => fail(new Error(`image failed ${url}`));
      img.src = url;
    });
  }
  return null; // no image decoding here (Node tests): materials keep their factors
}

function texture(url, ref, colorSpace, opts) {
  const key = [url, colorSpace, ref.uv ?? 0, ref.wrap ?? '', JSON.stringify(ref.transform ?? ''), opts.anisotropy ?? 4].join('|');
  if (!variants.has(key)) {
    if (!images.has(url)) {
      images.set(url, decodeImage(url, opts.fetch).then(image => {
        if (!image) return null;
        const base = new THREE.Texture(image);
        base.flipY = false;
        return base;
      }).catch(error => { console.warn('[asset-mesh] texture', error.message); return null; }));
    }
    variants.set(key, images.get(url).then(base => {
      if (!base) return null;
      const t = base.clone();
      t.flipY = false;
      t.colorSpace = colorSpace;
      t.channel = ref.uv ?? 0;
      t.wrapS = WRAP[ref.wrap?.[0] ?? 'repeat'];
      t.wrapT = WRAP[ref.wrap?.[1] ?? 'repeat'];
      if (ref.transform) {
        t.offset.fromArray(ref.transform.offset);
        t.rotation = ref.transform.rotation;
        t.repeat.fromArray(ref.transform.scale);
      }
      t.anisotropy = opts.anisotropy ?? 4;
      t.needsUpdate = true;
      return t;
    }));
  }
  return variants.get(key);
}

async function applyTextures(material, def, manifest, base, opts) {
  const maps = def.maps ?? {};
  const get = (ref, srgb) => {
    const tex = ref && manifest.textures?.[ref.texture];
    if (!tex) return Promise.resolve(null);
    const url = new URL(tex.file + (tex.hash ? `?v=${tex.hash}` : ''), base).href;
    return texture(url, ref, srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, opts);
  };
  const [map, emissiveMap, normalMap, roughnessMap, aoMap] = await Promise.all([
    get(maps.map, true), get(maps.emissiveMap, true), get(maps.normalMap), get(maps.roughnessMap), get(maps.aoMap),
  ]);
  if (map) material.map = map;
  if (material.isMeshBasicMaterial) return;
  if (emissiveMap) material.emissiveMap = emissiveMap;
  if (normalMap) {
    material.normalMap = normalMap;
    // glTF textures are not flipped and the mesh has no tangents: invert y like GLTFLoader does.
    const s = maps.normalMap.scale ?? 1;
    material.normalScale.set(s, -s);
  }
  if (roughnessMap) { material.roughnessMap = roughnessMap; material.metalnessMap = roughnessMap; }
  if (aoMap) { material.aoMap = aoMap; material.aoMapIntensity = maps.aoMap.strength ?? 1; }
  material.needsUpdate = true;
}

function makeClips(decoded) {
  return decoded.animations.map(a => new THREE.AnimationClip(a.name, a.duration, a.tracks.map(t => {
    const Track = t.path === 'quaternion' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
    return new Track(`${decoded.bones[t.bone].name}.${t.path}`, t.times, t.values, t.interp === 'step' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
  })));
}

function makeSkeleton(asset) {
  const bones = asset.boneRest.map(b => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bone.position.fromArray(b.t);
    bone.quaternion.fromArray(b.r);
    bone.scale.fromArray(b.s);
    return bone;
  });
  asset.boneRest.forEach((b, i) => { if (b.parent >= 0) bones[b.parent].add(bones[i]); });
  return new THREE.Skeleton(bones, asset.boneInverses);
}

/**
 * A new Object3D for the asset: a Group named after the asset with one child per part (named as the part,
 * at its pivot: 'body', plus any --split parts such as wheels). Each child is a THREE.LOD when lod is 'auto'
 * and the asset has several levels, else a Mesh (SkinnedMesh when rigged) for that level index.
 * Geometry and materials are shared between copies; pass cloneMaterials: true to tint one copy.
 */
function createObject(asset, { lod = 'auto', castShadow = true, receiveShadow = true, lodScale = 1, hysteresis = 0.1, cloneMaterials = false } = {}) {
  const root = new THREE.Group();
  root.name = asset.name;
  const materials = cloneMaterials ? asset.materials.map(m => m.clone()) : asset.materials;
  let skeleton = null;
  if (asset.rigged) {
    skeleton = makeSkeleton(asset);
    root.add(skeleton.bones[0]);
  }
  for (const part of asset.parts) {
    const make = (geometry, level) => {
      const mesh = skeleton ? new THREE.SkinnedMesh(geometry, materials) : new THREE.Mesh(geometry, materials);
      mesh.name = `${part.name}_lod${level}`;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      if (skeleton) {
        mesh.bind(skeleton, IDENTITY);
        mesh.boundingSphere = geometry.boundingSphere.clone();
        mesh.boundingSphere.radius *= 1.5; // poses reach beyond the bind pose; avoids per-vertex skinned bounds
      }
      return mesh;
    };
    let object;
    if (lod === 'auto' && part.geometries.length > 1) {
      object = new THREE.LOD();
      part.geometries.forEach((g, i) => object.addLevel(make(g, i), asset.lodDistances[i] * lodScale, hysteresis));
    } else {
      const level = Math.max(0, Math.min(part.geometries.length - 1, lod === 'auto' ? 0 : Math.round(lod)));
      object = make(part.geometries[level], level);
    }
    object.name = part.name;
    object.position.copy(part.pivot);
    root.add(object);
  }
  root.animations = asset.clips;
  root.userData.assetMesh = asset.url;
  return root;
}

/** Builds the shared Asset from a manifest and decoded .cmesh. Exposed for tests and tools; most callers use loadAsset. */
export async function buildAsset(manifest, decoded, { url = '', base = url, textures = true, fetch: fetchFn = globalThis.fetch, anisotropy } = {}) {
  const geometries = new Map();
  const parts = decoded.parts.map(part => {
    const levels = [];
    part.lods.forEach((level, i) => { levels.push(level.ref !== undefined ? levels[level.ref] : makeGeometry(level)); });
    levels.forEach(g => geometries.set(g.uuid, g));
    return { name: part.name, pivot: new THREE.Vector3().fromArray(part.pivot), geometries: levels };
  });
  const materials = manifest.materials.map(makeMaterial);
  if (textures && base) {
    await Promise.all(materials.map((m, i) => applyTextures(m, manifest.materials[i], manifest, base, { fetch: fetchFn, anisotropy })));
  }
  const boneInverses = [];
  if (decoded.rigged) for (let i = 0; i < decoded.bones.length; i++) boneInverses.push(new THREE.Matrix4().fromArray(decoded.boneInverses, i * 16));
  const clips = makeClips(decoded);
  const bounds = new THREE.Box3(new THREE.Vector3().fromArray(manifest.bounds.min), new THREE.Vector3().fromArray(manifest.bounds.max));
  const asset = {
    url, manifest, name: manifest.name, category: manifest.category, rigged: decoded.rigged,
    bounds, size: bounds.getSize(new THREE.Vector3()), radius: manifest.radius,
    lodDistances: manifest.lods.map(l => l.distance), triangles: manifest.lods.map(l => l.triangles),
    parts, materials, clips, boneRest: decoded.bones, boneInverses,
    /** The AnimationClip with this name (exact, then case-insensitive substring), or null. */
    clip(name) {
      return clips.find(c => c.name === name) ?? clips.find(c => c.name.toLowerCase().includes(String(name).toLowerCase())) ?? null;
    },
    create(opts) { return createObject(asset, opts); },
    instances(opts) { return createAssetInstances(asset, opts); },
    dispose() {
      for (const g of geometries.values()) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
  return asset;
}

// ---------------------------------------------------------------- loading and cache

const assets = new Map(); // key -> Promise<Asset|null>
const ready = new Map();  // key -> Asset|null

function keyOf(url) {
  let key = String(url);
  if (key.endsWith('/')) key += 'manifest.json';
  try { return new URL(key, globalThis.location?.href).href; } catch { return key; }
}

async function fetchAsset(key, opts) {
  const fetchFn = opts.fetch ?? globalThis.fetch?.bind(globalThis);
  if (!fetchFn) throw new Error('no fetch available');
  const res = await fetchFn(key, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  const manifest = await res.json();
  if (manifest.format !== 'cta-asset3d' || manifest.version !== 1) throw new Error(`unsupported manifest ${manifest.format} v${manifest.version}`);
  const meshUrl = new URL(manifest.mesh + (manifest.meshHash ? `?v=${manifest.meshHash}` : ''), key).href;
  const meshRes = await fetchFn(meshUrl);
  if (!meshRes.ok) throw new Error(`mesh ${meshRes.status}`);
  const bytes = await meshRes.arrayBuffer();
  if (manifest.bytes?.mesh && bytes.byteLength !== manifest.bytes.mesh) throw new Error('mesh size does not match the manifest');
  const decoded = decodeCmesh(bytes);
  const textures = opts.textures ?? (typeof createImageBitmap === 'function' || typeof Image === 'function');
  return buildAsset(manifest, decoded, { url: key, base: key, textures, fetch: fetchFn, anisotropy: opts.anisotropy });
}

/**
 * Loads (once) and caches an asset. Resolves the shared Asset, or null after a warning if anything fails,
 * so callers keep their procedural path. Options: fetch (custom fetch), textures (false to skip), anisotropy.
 */
export function loadAsset(url, opts = {}) {
  const key = keyOf(url);
  if (!assets.has(key)) {
    assets.set(key, fetchAsset(key, opts).then(asset => { ready.set(key, asset); return asset; }, error => {
      console.warn(`[asset-mesh] ${key}: ${error.message}; using the fallback`);
      ready.set(key, null);
      return null;
    }));
  }
  return assets.get(key);
}

/** Loads the asset and returns a new Object3D for it (see Asset.create options: lod, castShadow, receiveShadow, lodScale, cloneMaterials), or null. */
export async function loadAssetMesh(url, opts = {}) {
  const asset = await loadAsset(url, opts);
  return asset ? asset.create(opts) : null;
}

/** The already-loaded Asset for this URL, or null (not requested, still loading, or failed). Synchronous. */
export function peek(url) {
  return ready.get(keyOf(url)) ?? null;
}

/** Sync variant of loadAssetMesh for assets that are already loaded; null otherwise. */
export function peekAssetMesh(url, opts) {
  return peek(url)?.create(opts) ?? null;
}

/** Drops a cached asset (and its failure) so the next load fetches again. Geometry is disposed when dispose is true. */
export function forgetAsset(url, { dispose = false } = {}) {
  const key = keyOf(url);
  if (dispose) ready.get(key)?.dispose();
  assets.delete(key);
  ready.delete(key);
}

// ---------------------------------------------------------------- instancing

/**
 * Many static copies of one asset (trees, parked cars) as one InstancedMesh per part and LOD level.
 * add(matrixOrPlacement) -> id (or -1 when full); set(id, m); remove(id); setColor(id, color) multiplies every material;
 * update(camera) sorts the copies into LOD buckets by distance (call after changes and every few frames as the camera
 * moves; without a camera every copy uses LOD0). Placement: a Matrix4 or { position, rotationY, scale }.
 * Rigged assets are not instanced (returns null).
 */
export function createAssetInstances(asset, { capacity = 256, castShadow = true, receiveShadow = true, lodScale = 1, maxDistance = Infinity, lod = 'auto' } = {}) {
  if (!asset || asset.rigged) return null;
  const object = new THREE.Group();
  object.name = `${asset.name} instances`;
  const levels = asset.lodDistances.length;
  const meshes = asset.parts.map(part => part.geometries.map((geometry, level) => {
    const mesh = new THREE.InstancedMesh(geometry, asset.materials, capacity);
    mesh.name = `${asset.name}:${part.name}:lod${level}`;
    mesh.count = 0;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    object.add(mesh);
    return mesh;
  }));
  const pivots = asset.parts.map(p => new THREE.Matrix4().makeTranslation(p.pivot.x, p.pivot.y, p.pivot.z));
  const hasPivot = asset.parts.map(p => p.pivot.lengthSq() > 0);
  const matrices = new Float32Array(capacity * 16), colors = new Float32Array(capacity * 3).fill(1), used = new Uint8Array(capacity);
  const counts = asset.parts.map(() => new Int32Array(levels));
  const free = [];
  let top = 0, live = 0, tinted = false;
  const M = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const cam = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const place = (id, placement) => {
    if (placement?.isMatrix4) placement.toArray(matrices, id * 16);
    else {
      if (placement?.position) p.copy(placement.position); else p.set(0, 0, 0);
      q.setFromAxisAngle(up, placement?.rotationY ?? 0);
      s.setScalar(placement?.scale ?? 1);
      M.compose(p, q, s).toArray(matrices, id * 16);
    }
  };
  return {
    object, capacity,
    get count() { return live; },
    add(placement) {
      const id = free.length ? free.pop() : top < capacity ? top++ : -1;
      if (id < 0) return -1;
      used[id] = 1; live++;
      place(id, placement);
      return id;
    },
    set(id, placement) { if (used[id]) place(id, placement); },
    remove(id) { if (used[id]) { used[id] = 0; live--; free.push(id); } },
    setColor(id, color) {
      const c = color?.isColor ? color : new THREE.Color(color);
      colors[id * 3] = c.r; colors[id * 3 + 1] = c.g; colors[id * 3 + 2] = c.b;
      tinted = true;
    },
    update(camera) {
      if (camera) cam.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv.copy(object.matrixWorld).invert()); // group space
      const zoom = camera?.zoom ?? 1;
      for (const c of counts) c.fill(0);
      for (let id = 0; id < top; id++) {
        if (!used[id]) continue;
        let level = lod === 'auto' ? 0 : Math.max(0, Math.min(levels - 1, lod));
        if (camera) {
          const d = Math.hypot(matrices[id * 16 + 12] - cam.x, matrices[id * 16 + 13] - cam.y, matrices[id * 16 + 14] - cam.z) / zoom;
          if (d > maxDistance) continue;
          if (lod === 'auto') while (level + 1 < levels && d >= asset.lodDistances[level + 1] * lodScale) level++;
        }
        for (let part = 0; part < meshes.length; part++) {
          const mesh = meshes[part][level], slot = counts[part][level]++;
          M.fromArray(matrices, id * 16);
          if (hasPivot[part]) M.multiply(pivots[part]);
          M.toArray(mesh.instanceMatrix.array, slot * 16);
          if (tinted) {
            if (!mesh.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
            mesh.instanceColor.array.set(colors.subarray(id * 3, id * 3 + 3), slot * 3);
          }
        }
      }
      meshes.forEach((list, part) => list.forEach((mesh, level) => {
        mesh.count = counts[part][level];
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        if (mesh.count) mesh.computeBoundingSphere();
        mesh.visible = mesh.count > 0;
      }));
    },
    dispose() { meshes.flat().forEach(m => m.dispose()); object.removeFromParent(); },
  };
}
