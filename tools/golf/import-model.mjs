#!/usr/bin/env node
// CC0 model importer: glTF 2.0 (.glb, or .gltf + .bin + images) -> CTA game mesh.
// Writes public/golf/assets3d/<category>/<name>/{manifest.json, mesh.cmesh, t<k>.webp} and records the
// CC0 licence line in public/golf/licenses/SOURCES.txt. No npm dependencies: the maths comes from the
// vendored three.js build, textures go through cwebp (or PIL via CTA_PIL_PYTHON / python3).
// Run with --help for usage. The runtime half is public/golf/js/asset-mesh.js.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync,
  unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Matrix3, Matrix4, Quaternion, Vector3 } from '../../public/golf/vendor/three.module.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PUBLIC_GOLF = resolve(HERE, '../../public/golf');
export const ASSET_ROOT = join(PUBLIC_GOLF, 'assets3d');
export const SOURCES_FILE = join(PUBLIC_GOLF, 'licenses', 'SOURCES.txt');
export const CATEGORIES = Object.freeze(['people', 'cars', 'trees']);
/** On-disk budget per category (bytes, all assets of that category together). */
export const BUDGET_BYTES = Object.freeze({ people: 12e6, cars: 15e6, trees: 10e6 });
export const CMESH_VERSION = 1;
export const SOURCES_HEADING = 'CC0 3D assets';
const SOURCES_INTRO = 'Models dedicated to the public domain under CC0 1.0 (see CC0-1.0.txt), converted to game meshes with re-encoded textures.';

const SUPPORTED_EXTENSIONS = new Set([
  'KHR_texture_transform', 'KHR_materials_emissive_strength', 'KHR_materials_unlit', 'KHR_mesh_quantization',
  'KHR_materials_clearcoat', 'KHR_materials_transmission', 'KHR_materials_ior', 'EXT_texture_webp',
]);
const COMPRESSION_EXTENSIONS = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_meshopt_compression', 'KHR_texture_basisu'];

export class ImportError extends Error {}

// ---------------------------------------------------------------- options

const FLAGS = new Set(['noMerge', 'noTextures', 'noAnimations', 'noSources', 'dryRun', 'json', 'help', 'hero', 'quiet']);
const UNITS = { m: 1, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048 };

export function parseArgs(argv) {
  const opts = { strip: [], split: [] };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { rest.push(arg); continue; }
    const [raw, inline] = arg.slice(2).split(/=(.*)/s);
    let key = raw.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (key === 'license') key = 'licence';
    if (FLAGS.has(key)) { opts[key] = true; continue; }
    const value = inline ?? argv[++i];
    if (value === undefined) throw new ImportError(`--${raw} needs a value`);
    if (key === 'strip' || key === 'split') opts[key].push(value); else opts[key] = value;
  }
  if (rest[0]) opts.input = rest[0];
  return opts;
}

/** Only CC0 1.0 is accepted. Returns the canonical SPDX id or throws. */
export function normaliseLicence(value) {
  const text = String(value ?? '').trim();
  if (/^cc0(?:[-\s_]?1(?:\.0)?)?$/i.test(text)) return 'CC0-1.0';
  throw new ImportError(`Refusing licence "${text || '(none)'}": only CC0-1.0 models may be imported (local/gameplay-dec12/ASSETS.md).`);
}

function list(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return (Array.isArray(value) ? value : String(value).split(',')).map(Number).filter(Number.isFinite);
}

export function normaliseOptions(o) {
  const licence = normaliseLicence(o.licence ?? o.license);
  if (!o.input) throw new ImportError('No input file given (.glb or .gltf).');
  if (!CATEGORIES.includes(o.category)) throw new ImportError(`--category must be one of ${CATEGORIES.join(', ')} (CC0 approval covers only these).`);
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(o.name ?? '')) throw new ImportError('--name must be a lowercase slug: a-z, 0-9 and "-".');
  for (const key of ['source', 'author', 'url', 'date']) {
    if (!String(o[key] ?? '').trim()) throw new ImportError(`--${key} is required for the licence record.`);
  }
  if (!/^https?:\/\/\S+$/.test(o.url)) throw new ImportError('--url must be the item page (http/https).');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date)) throw new ImportError('--date must be YYYY-MM-DD (date retrieved).');
  const maxTexture = o.hero ? 2048 : Number(o.maxTexture ?? 1024);
  if (!(maxTexture >= 16 && maxTexture <= 2048)) throw new ImportError('--max-texture must be between 16 and 2048 (2048 only for hero atlases).');
  const up = String(o.up ?? 'y').toLowerCase();
  if (!['y', 'z'].includes(up)) throw new ImportError('--up must be y or z');
  const origin = String(o.origin ?? 'ground');
  if (!['ground', 'center', 'none'].includes(origin)) throw new ImportError('--origin must be ground, center or none');
  if (o.units !== undefined && !(o.units in UNITS)) throw new ImportError(`--units must be one of ${Object.keys(UNITS).join(', ')}`);
  return {
    input: resolve(String(o.input)), category: o.category, name: o.name, title: String(o.title ?? o.name),
    licence: { licence, title: String(o.title ?? o.name), author: String(o.author).trim(), source: String(o.source).trim(), url: o.url, date: o.date },
    scale: Number(o.scale ?? 1) * UNITS[o.units ?? 'm'], height: o.height !== undefined ? Number(o.height) : null,
    up, yaw: Number(o.yaw ?? 0), origin,
    strip: [o.strip ?? []].flat().map(s => new RegExp(s, 'i')), split: [o.split ?? []].flat().map(s => new RegExp(s, 'i')),
    merge: !o.noMerge, lods: list(o.lods, [1, 0.5, 0.2]), lodDistances: list(o.lodDistances, null),
    maxTris: o.maxTris !== undefined ? Number(o.maxTris) : Infinity, maxTexture, quality: Number(o.quality ?? 85),
    textures: !o.noTextures, animations: !o.noAnimations, anim: o.anim ? new RegExp(o.anim, 'i') : null,
    scene: o.scene !== undefined ? Number(o.scene) : undefined,
    outRoot: resolve(o.outRoot ?? ASSET_ROOT), sources: o.noSources ? null : resolve(o.sources ?? SOURCES_FILE),
    dryRun: !!o.dryRun, quiet: !!o.quiet,
  };
}

// ---------------------------------------------------------------- glTF reading

export function readGltf(file) {
  const bytes = readFileSync(file);
  const dir = dirname(file);
  let json, bin = null;
  if (bytes.length >= 12 && bytes.readUInt32LE(0) === 0x46546c67) {
    if (bytes.readUInt32LE(4) !== 2) throw new ImportError(`Only glTF 2.0 is supported (GLB version ${bytes.readUInt32LE(4)}).`);
    for (let at = 12; at + 8 <= bytes.length;) {
      const length = bytes.readUInt32LE(at), type = bytes.readUInt32LE(at + 4);
      const chunk = bytes.subarray(at + 8, at + 8 + length);
      if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
      else if (type === 0x004e4942) bin = chunk;
      at += 8 + length;
    }
  } else {
    json = JSON.parse(bytes.toString('utf8'));
  }
  if (!json?.asset || !String(json.asset.version ?? '').startsWith('2')) throw new ImportError('Not a glTF 2.0 file.');
  checkExtensions(json);
  const buffers = (json.buffers ?? []).map(buffer => {
    if (buffer.uri === undefined) {
      if (!bin) throw new ImportError('GLB buffer has no BIN chunk.');
      return bin;
    }
    return readUri(buffer.uri, dir);
  });
  return { json, buffers, dir, file };
}

function checkExtensions(json) {
  const required = json.extensionsRequired ?? [];
  const compressed = required.filter(e => COMPRESSION_EXTENSIONS.includes(e));
  if (compressed.length) {
    throw new ImportError(`Unsupported compressed glTF (${compressed.join(', ')}). Re-export uncompressed, e.g. with Blender or gltf-transform outside the repo.`);
  }
  const unknown = required.filter(e => !SUPPORTED_EXTENSIONS.has(e));
  if (unknown.length) throw new ImportError(`Unsupported required glTF extension(s): ${unknown.join(', ')}.`);
}

function readUri(uri, dir) {
  if (uri.startsWith('data:')) {
    const m = /^data:[^,]*?(;base64)?,(.*)$/s.exec(uri);
    if (!m) throw new ImportError('Malformed data URI in glTF.');
    return m[1] ? Buffer.from(m[2], 'base64') : Buffer.from(decodeURIComponent(m[2]));
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) throw new ImportError(`glTF references a remote file (${uri}); download it beside the model first.`);
  const root = resolve(dir);
  const path = resolve(root, decodeURIComponent(uri));
  if (!path.startsWith(root + sep)) throw new ImportError(`glTF references a file outside its folder: ${uri}`);
  return readFileSync(path);
}

const COMPONENTS = {
  5120: [1, (v, o) => v.getInt8(o), 127], 5121: [1, (v, o) => v.getUint8(o), 255],
  5122: [2, (v, o) => v.getInt16(o, true), 32767], 5123: [2, (v, o) => v.getUint16(o, true), 65535],
  5125: [4, (v, o) => v.getUint32(o, true), 0], 5126: [4, (v, o) => v.getFloat32(o, true), 0],
};
const TYPE_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function view(g, index) {
  const bv = g.json.bufferViews[index];
  const buffer = g.buffers[bv.buffer];
  return { dv: new DataView(buffer.buffer, buffer.byteOffset + (bv.byteOffset ?? 0), bv.byteLength), stride: bv.byteStride };
}

/** Reads an accessor into a Float32Array (normalized integers mapped to 0..1 / -1..1) or, with float:false, a Uint32Array. */
export function readAccessor(g, index, { float = true } = {}) {
  const a = g.json.accessors?.[index];
  if (!a) throw new ImportError(`Missing accessor ${index}`);
  const [bytes, get, max] = COMPONENTS[a.componentType] ?? [];
  if (!get) throw new ImportError(`Accessor ${index} has unknown component type ${a.componentType}`);
  const n = TYPE_SIZE[a.type];
  const out = float ? new Float32Array(a.count * n) : new Uint32Array(a.count * n);
  if (a.bufferView !== undefined) {
    const { dv, stride = n * bytes } = view(g, a.bufferView);
    const base = a.byteOffset ?? 0;
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = get(dv, base + i * stride + k * bytes);
  }
  if (a.sparse) {
    const s = a.sparse;
    const [ib, iget] = COMPONENTS[s.indices.componentType];
    const iv = view(g, s.indices.bufferView), vv = view(g, s.values.bufferView);
    for (let j = 0; j < s.count; j++) {
      const target = iget(iv.dv, (s.indices.byteOffset ?? 0) + j * ib);
      for (let k = 0; k < n; k++) out[target * n + k] = get(vv.dv, (s.values.byteOffset ?? 0) + (j * n + k) * bytes);
    }
  }
  if (float && a.normalized && max) for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i] / max, -1);
  return { data: out, size: n, count: a.count };
}

// ---------------------------------------------------------------- scene

const sanitise = name => String(name ?? '').replace(/\s/g, '_').replace(/[[\].:/]/g, '');

function uniqueNamer() {
  const seen = new Map();
  return (base, fallback) => {
    const clean = sanitise(base) || fallback;
    const n = (seen.get(clean) ?? 0) + 1;
    seen.set(clean, n);
    return n === 1 ? clean : `${clean}_${n}`;
  };
}

function localMatrix(node) {
  if (node.matrix) return new Matrix4().fromArray(node.matrix);
  return new Matrix4().compose(
    new Vector3().fromArray(node.translation ?? [0, 0, 0]),
    new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
    new Vector3().fromArray(node.scale ?? [1, 1, 1]));
}

function readPrimitive(g, prim, label, warn) {
  if (prim.extensions?.KHR_draco_mesh_compression) throw new ImportError(`Mesh "${label}" uses KHR_draco_mesh_compression, which is not supported.`);
  const mode = prim.mode ?? 4;
  if (![4, 5, 6].includes(mode)) { warn(`skipped non-triangle primitive in "${label}" (mode ${mode})`); return null; }
  const A = prim.attributes ?? {};
  if (A.POSITION === undefined) return null;
  const pos = readAccessor(g, A.POSITION).data;
  const count = pos.length / 3;
  let nrm = A.NORMAL !== undefined ? readAccessor(g, A.NORMAL).data : null;
  const uv = A.TEXCOORD_0 !== undefined ? readAccessor(g, A.TEXCOORD_0).data : null;
  const uv1 = A.TEXCOORD_1 !== undefined ? readAccessor(g, A.TEXCOORD_1).data : null;
  let color = null;
  if (A.COLOR_0 !== undefined) {
    const c = readAccessor(g, A.COLOR_0);
    color = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) color[i * 4 + k] = k < c.size ? c.data[i * c.size + k] : 1;
  }
  let joints = null, weights = null;
  if (A.JOINTS_0 !== undefined && A.WEIGHTS_0 !== undefined) {
    const sets = [[A.JOINTS_0, A.WEIGHTS_0], [A.JOINTS_1, A.WEIGHTS_1]].filter(([j, w]) => j !== undefined && w !== undefined)
      .map(([j, w]) => [readAccessor(g, j, { float: false }).data, readAccessor(g, w).data]);
    joints = new Uint32Array(count * 4); weights = new Float32Array(count * 4);
    const cand = [];
    for (let i = 0; i < count; i++) {
      cand.length = 0;
      for (const [J, W] of sets) for (let k = 0; k < 4; k++) if (W[i * 4 + k] > 0) cand.push([J[i * 4 + k], W[i * 4 + k]]);
      cand.sort((a, b) => b[1] - a[1]);
      let sum = 0;
      for (let k = 0; k < Math.min(4, cand.length); k++) sum += cand[k][1];
      for (let k = 0; k < Math.min(4, cand.length); k++) { joints[i * 4 + k] = cand[k][0]; weights[i * 4 + k] = cand[k][1] / (sum || 1); }
      if (!cand.length) weights[i * 4] = 1;
    }
    if (sets.length > 1) warn(`"${label}": more than 4 bone influences reduced to the strongest 4`);
  }
  let idx = prim.indices !== undefined ? readAccessor(g, prim.indices, { float: false }).data : Uint32Array.from({ length: count }, (_, i) => i);
  if (mode !== 4) {
    const tris = [];
    for (let i = 0; i + 2 < idx.length; i++) {
      if (mode === 6) { if (i + 2 < idx.length) tris.push(idx[0], idx[i + 1], idx[i + 2]); }
      else if (i % 2 === 0) tris.push(idx[i], idx[i + 1], idx[i + 2]);
      else tris.push(idx[i + 2], idx[i + 1], idx[i]);
    }
    idx = Uint32Array.from(tris);
  }
  if (prim.targets?.length) warn(`"${label}": morph targets dropped`);
  const prim2 = { pos, nrm, uv, uv1, color, joints, weights, idx, material: prim.material ?? -1 };
  if (!nrm) { warn(`"${label}": no normals, generated flat normals`); return flatten(prim2); }
  return prim2;
}

// glTF asks for flat normals when none are given: unweld every triangle and use its face normal.
function flatten(p) {
  const tri = p.idx.length / 3;
  const pick = (src, n) => {
    if (!src) return null;
    const out = new (src.constructor)(tri * 3 * n);
    for (let c = 0; c < tri * 3; c++) for (let k = 0; k < n; k++) out[c * n + k] = src[p.idx[c] * n + k];
    return out;
  };
  const pos = pick(p.pos, 3), nrm = new Float32Array(tri * 9);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let t = 0; t < tri; t++) {
    a.fromArray(pos, t * 9); b.fromArray(pos, t * 9 + 3); c.fromArray(pos, t * 9 + 6);
    c.sub(b); a.sub(b); c.cross(a).normalize();
    for (let k = 0; k < 3; k++) c.toArray(nrm, t * 9 + k * 3);
  }
  return { ...p, pos, nrm, uv: pick(p.uv, 2), uv1: pick(p.uv1, 2), color: pick(p.color, 4), joints: pick(p.joints, 4), weights: pick(p.weights, 4), idx: Uint32Array.from({ length: tri * 3 }, (_, i) => i) };
}

function collectScene(g, opts, warn) {
  const { json } = g;
  const nodes = json.nodes ?? [];
  const parent = new Int32Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach(c => { parent[c] = i; }));
  const local = nodes.map(localMatrix);
  const world = new Array(nodes.length);
  const depth = new Int32Array(nodes.length);
  const walk = (i, p) => {
    world[i] = p ? p.clone().multiply(local[i]) : local[i].clone();
    for (const c of nodes[i].children ?? []) { depth[c] = depth[i] + 1; walk(c, world[i]); }
  };
  nodes.forEach((_, i) => { if (parent[i] < 0) walk(i, null); });

  const sceneIndex = opts.scene ?? json.scene ?? 0;
  const roots = json.scenes?.[sceneIndex]?.nodes ?? nodes.map((_, i) => i).filter(i => parent[i] < 0);
  const inScene = new Uint8Array(nodes.length), stripped = new Uint8Array(nodes.length), splitOf = new Int32Array(nodes.length).fill(-1);
  const strippedNames = [];
  const labels = i => [nodes[i].name, nodes[i].mesh !== undefined ? json.meshes?.[nodes[i].mesh]?.name : undefined].filter(Boolean);
  const visit = (i, s, sp) => {
    if (inScene[i]) return;
    inScene[i] = 1;
    if (!s && opts.strip.some(re => labels(i).some(l => re.test(l)))) { s = true; strippedNames.push(nodes[i].name ?? `node${i}`); }
    stripped[i] = s ? 1 : 0;
    if (sp < 0 && opts.split.some(re => labels(i).some(l => re.test(l)))) sp = i;
    splitOf[i] = sp;
    for (const c of nodes[i].children ?? []) visit(c, s, sp);
  };
  roots.forEach(r => visit(r, false, -1));

  const meshNodes = nodes.map((_, i) => i).filter(i => inScene[i] && nodes[i].mesh !== undefined);
  const strippedTriangles = meshNodes.filter(i => stripped[i]).reduce((sum, i) =>
    sum + (json.meshes[nodes[i].mesh].primitives ?? []).reduce((s, p) => s + (p.indices !== undefined ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION]?.count ?? 0) / 3, 0), 0);
  const kept = meshNodes.filter(i => !stripped[i]);
  const skins = [...new Set(kept.filter(i => nodes[i].skin !== undefined).map(i => nodes[i].skin))];
  const rigged = skins.length > 0;

  // Bones: every joint of every used skin plus all their ancestors, parents first. Bone 0 is AssetRoot (holds the import transform).
  const boneNodes = new Set();
  for (const s of skins) for (const j of json.skins[s].joints) for (let k = j; k >= 0; k = parent[k]) boneNodes.add(k);
  const boneOrder = [...boneNodes].sort((a, b) => depth[a] - depth[b] || a - b);
  const boneOf = new Map(boneOrder.map((n, i) => [n, i + 1]));
  const ibm = new Map();
  for (const s of skins) {
    const skin = json.skins[s];
    const mats = skin.inverseBindMatrices !== undefined ? readAccessor(g, skin.inverseBindMatrices).data : null;
    skin.joints.forEach((j, k) => { if (!ibm.has(j)) ibm.set(j, mats ? new Matrix4().fromArray(mats, k * 16) : new Matrix4()); });
  }
  for (const n of boneOrder) if (!ibm.has(n)) ibm.set(n, world[n].clone().invert());
  const name = uniqueNamer();
  const bones = [{ name: name('AssetRoot', 'AssetRoot'), parent: -1, node: -1 }, ...boneOrder.map((n, i) => ({
    name: name(nodes[n].name, `bone${i + 1}`), parent: parent[n] >= 0 && boneOf.has(parent[n]) ? boneOf.get(parent[n]) : 0, node: n,
  }))];

  const prims = [];
  for (const i of kept) {
    const mesh = json.meshes[nodes[i].mesh];
    const label = nodes[i].name ?? mesh.name ?? `node${i}`;
    (mesh.primitives ?? []).forEach((p, k) => {
      const prim = readPrimitive(g, p, label, warn);
      if (prim) prims.push({ ...prim, node: i, skin: nodes[i].skin, uid: `${i}:${k}`, split: rigged ? -1 : splitOf[i] });
    });
  }
  if (!prims.length) throw new ImportError('No triangle meshes left to import (check --strip and --scene).');
  if (rigged && opts.split.length) warn('--split ignored: rigged models keep one skinned mesh');
  return { nodes, parent, local, world, bones, boneOf, ibm, rigged, prims, strippedNames, strippedTriangles, splitOf, skins };
}

// ---------------------------------------------------------------- import transform and baking

function restPositions(sc, json, p) {
  const out = new Float32Array(p.pos.length);
  const v = new Vector3(), acc = new Vector3(), t = new Vector3();
  if (p.skin === undefined || !p.joints) {
    const m = sc.world[p.node];
    for (let i = 0; i < out.length; i += 3) v.fromArray(p.pos, i).applyMatrix4(m).toArray(out, i);
    return out;
  }
  const joints = json.skins[p.skin].joints;
  const jm = joints.map(j => sc.world[j].clone().multiply(sc.ibm.get(j)));
  for (let i = 0, n = out.length / 3; i < n; i++) {
    v.fromArray(p.pos, i * 3); acc.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = p.weights[i * 4 + k];
      if (w) acc.addScaledVector(t.copy(v).applyMatrix4(jm[p.joints[i * 4 + k]] ?? jm[0]), w);
    }
    acc.toArray(out, i * 3);
  }
  return out;
}

function importTransform(sc, json, opts) {
  const R = new Matrix4();
  if (opts.up === 'z') R.makeRotationX(-Math.PI / 2);
  if (opts.yaw) R.premultiply(new Matrix4().makeRotationY(opts.yaw * Math.PI / 180));
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity), v = new Vector3();
  for (const p of sc.prims) {
    const rest = restPositions(sc, json, p);
    for (let i = 0; i < rest.length; i += 3) { v.fromArray(rest, i).applyMatrix4(R); min.min(v); max.max(v); }
  }
  let scale = opts.scale;
  if (opts.height) scale = opts.height / Math.max(max.y - min.y, 1e-9);
  min.multiplyScalar(scale); max.multiplyScalar(scale);
  const centre = min.clone().add(max).multiplyScalar(0.5);
  const shift = opts.origin === 'none' ? new Vector3() : opts.origin === 'center' ? centre.clone().negate() : new Vector3(-centre.x, -min.y, -centre.z);
  return new Matrix4().makeTranslation(shift.x, shift.y, shift.z).multiply(new Matrix4().makeScale(scale, scale, scale)).multiply(R);
}

function bake(sc, json, G) {
  const Ginv = G.clone().invert();
  const boneInverses = new Float32Array(sc.bones.length * 16);
  Ginv.toArray(boneInverses, 0);
  for (let b = 1; b < sc.bones.length; b++) sc.ibm.get(sc.bones[b].node).clone().multiply(Ginv).toArray(boneInverses, b * 16);
  const boneRest = sc.bones.map((b, i) => {
    const m = i === 0 ? G : sc.local[b.node];
    const t = new Vector3(), q = new Quaternion(), s = new Vector3();
    m.decompose(t, q, s);
    return { name: b.name, parent: b.parent, t: t.toArray().map(round6), r: q.toArray().map(round6), s: s.toArray().map(round6) };
  });
  const nm = new Matrix3(), v = new Vector3();
  const chunks = sc.prims.map(p => {
    let M, joints = null, weights = null;
    if (!sc.rigged) M = G.clone().multiply(sc.world[p.node]);
    else if (p.skin !== undefined && p.joints) {
      M = G.clone();
      const map = json.skins[p.skin].joints.map(j => sc.boneOf.get(j));
      joints = new Uint16Array(p.joints.length);
      for (let i = 0; i < joints.length; i++) joints[i] = map[p.joints[i]] ?? 0;
      weights = p.weights;
    } else {
      let b = p.node;
      while (b >= 0 && !sc.boneOf.has(b)) b = sc.parent[b];
      M = b < 0 ? G.clone().multiply(sc.world[p.node])
        : G.clone().multiply(sc.ibm.get(b).clone().invert()).multiply(sc.world[b].clone().invert()).multiply(sc.world[p.node]);
      const n = p.pos.length / 3;
      joints = new Uint16Array(n * 4); weights = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { joints[i * 4] = b < 0 ? 0 : sc.boneOf.get(b); weights[i * 4] = 1; }
    }
    nm.getNormalMatrix(M);
    const pos = new Float32Array(p.pos.length), nrm = new Float32Array(p.nrm.length);
    for (let i = 0; i < pos.length; i += 3) {
      v.fromArray(p.pos, i).applyMatrix4(M).toArray(pos, i);
      v.fromArray(p.nrm, i).applyMatrix3(nm).normalize().toArray(nrm, i);
    }
    const idx = p.idx.slice();
    if (M.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    return { ...p, pos, nrm, idx, joints, weights };
  });
  return { chunks, boneInverses, boneRest };
}

const round6 = x => Math.round(x * 1e6) / 1e6;

// ---------------------------------------------------------------- simplification (quadric error, half-edge collapse)

/**
 * Reduces the triangles `indices` (into the xyz array `positions`) towards `target` triangles.
 * Vertices are only ever collapsed onto an existing neighbour (attributes stay valid, skin weights too);
 * UV/normal seams, mesh borders and manifoldness are preserved; small detached pieces (leaf cards) can vanish.
 * Returns a new Uint32Array of indices into the same vertex array.
 */
export function simplify(positions, indices, target) {
  const triCount = indices.length / 3;
  if (target >= triCount) return Uint32Array.from(indices);
  // weld wedges (vertex indices) into positions by exact float bits (-0 folded into +0)
  const src = Float32Array.from(positions, v => v + 0);
  const bits = new Uint32Array(src.buffer);
  const weld = new Int32Array(src.length / 3).fill(-1);
  const maxP = Math.min(src.length / 3, indices.length);
  let cap = 16;
  while (cap < maxP * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), rep = new Int32Array(maxP);
  let nP = 0;
  for (let c = 0; c < indices.length; c++) {
    const w = indices[c];
    if (weld[w] >= 0) continue;
    const x = bits[w * 3], y = bits[w * 3 + 1], z = bits[w * 3 + 2];
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), p;
    for (;;) {
      p = table[h];
      if (p < 0) { p = nP++; table[h] = p; rep[p] = w; break; }
      const r = rep[p];
      if (bits[r * 3] === x && bits[r * 3 + 1] === y && bits[r * 3 + 2] === z) break;
      h = (h + 1) & (cap - 1);
    }
    weld[w] = p;
  }
  const px = new Float64Array(nP * 3);
  for (let p = 0; p < nP; p++) for (let k = 0; k < 3; k++) px[p * 3 + k] = src[rep[p] * 3 + k];
  const tv = new Int32Array(triCount * 3), tw = new Int32Array(triCount * 3), alive = new Uint8Array(triCount);
  const vt = Array.from({ length: nP }, () => []);
  let live = 0;
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) { tw[t * 3 + k] = indices[t * 3 + k]; tv[t * 3 + k] = weld[indices[t * 3 + k]]; }
    const a = tv[t * 3], b = tv[t * 3 + 1], c = tv[t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    alive[t] = 1; live++;
    vt[a].push(t); vt[b].push(t); vt[c].push(t);
  }
  const corner = (t, p) => (tv[t * 3] === p ? 0 : tv[t * 3 + 1] === p ? 1 : tv[t * 3 + 2] === p ? 2 : -1);
  const Q = new Float64Array(nP * 10);
  const addPlane = (p, nx, ny, nz, d, w) => {
    const q = p * 10;
    Q[q] += w * nx * nx; Q[q + 1] += w * nx * ny; Q[q + 2] += w * nx * nz; Q[q + 3] += w * nx * d;
    Q[q + 4] += w * ny * ny; Q[q + 5] += w * ny * nz; Q[q + 6] += w * ny * d;
    Q[q + 7] += w * nz * nz; Q[q + 8] += w * nz * d; Q[q + 9] += w * d * d;
  };
  const n3 = new Float64Array(3), nn = new Float64Array(3);
  const triNormal = (t, out) => {
    const a = tv[t * 3] * 3, b = tv[t * 3 + 1] * 3, c = tv[t * 3 + 2] * 3;
    const ux = px[b] - px[a], uy = px[b + 1] - px[a + 1], uz = px[b + 2] - px[a + 2];
    const vx = px[c] - px[a], vy = px[c + 1] - px[a + 1], vz = px[c + 2] - px[a + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
    return Math.hypot(out[0], out[1], out[2]);
  };
  for (let t = 0; t < triCount; t++) {
    if (!alive[t]) continue;
    const len = triNormal(t, n3);
    if (!len) continue;
    const nx = n3[0] / len, ny = n3[1] / len, nz = n3[2] / len, a = tv[t * 3];
    const d = -(nx * px[a * 3] + ny * px[a * 3 + 1] + nz * px[a * 3 + 2]);
    for (let k = 0; k < 3; k++) addPlane(tv[t * 3 + k], nx, ny, nz, d, len / 2);
  }
  // edges: borders (one triangle) and attribute seams get a perpendicular constraint plane
  const mark = new Int32Array(nP).fill(-1), slot = new Int32Array(nP);
  const eV = [], eN = [], eT = [], eWa = [], eWb = [], eSeam = [];
  const edgeA = [], edgeB = [];
  for (let u = 0; u < nP; u++) {
    eV.length = eN.length = eT.length = eWa.length = eWb.length = eSeam.length = 0;
    for (const t of vt[u]) {
      const ku = corner(t, u);
      for (let j = 1; j <= 2; j++) {
        const k = (ku + j) % 3, v = tv[t * 3 + k];
        if (v <= u) continue;
        const wu = tw[t * 3 + ku], wv = tw[t * 3 + k];
        if (mark[v] !== u) { mark[v] = u; slot[v] = eV.length; eV.push(v); eN.push(1); eT.push(t); eWa.push(wu); eWb.push(wv); eSeam.push(0); }
        else { const s = slot[v]; eN[s]++; if (eWa[s] !== wu || eWb[s] !== wv) eSeam[s] = 1; }
      }
    }
    for (let s = 0; s < eV.length; s++) {
      const v = eV[s];
      edgeA.push(u); edgeB.push(v);
      if (eN[s] !== 1 && !eSeam[s]) continue;
      if (!triNormal(eT[s], n3)) continue;
      const ex = px[v * 3] - px[u * 3], ey = px[v * 3 + 1] - px[u * 3 + 1], ez = px[v * 3 + 2] - px[u * 3 + 2];
      let cx = ey * n3[2] - ez * n3[1], cy = ez * n3[0] - ex * n3[2], cz = ex * n3[1] - ey * n3[0];
      const cl = Math.hypot(cx, cy, cz);
      if (!cl) continue;
      cx /= cl; cy /= cl; cz /= cl;
      const d = -(cx * px[u * 3] + cy * px[u * 3 + 1] + cz * px[u * 3 + 2]);
      const w = 8 * (ex * ex + ey * ey + ez * ez);
      addPlane(u, cx, cy, cz, d, w); addPlane(v, cx, cy, cz, d, w);
    }
  }
  const cost = (a, b) => {
    const qa = a * 10, qb = b * 10, x = px[b * 3], y = px[b * 3 + 1], z = px[b * 3 + 2];
    const q0 = Q[qa] + Q[qb], q1 = Q[qa + 1] + Q[qb + 1], q2 = Q[qa + 2] + Q[qb + 2], q3 = Q[qa + 3] + Q[qb + 3], q4 = Q[qa + 4] + Q[qb + 4];
    const q5 = Q[qa + 5] + Q[qb + 5], q6 = Q[qa + 6] + Q[qb + 6], q7 = Q[qa + 7] + Q[qb + 7], q8 = Q[qa + 8] + Q[qb + 8], q9 = Q[qa + 9] + Q[qb + 9];
    return Math.max(0, x * x * q0 + 2 * x * y * q1 + 2 * x * z * q2 + 2 * x * q3 + y * y * q4 + 2 * y * z * q5 + 2 * y * q6 + z * z * q7 + 2 * z * q8 + q9);
  };
  // binary min-heap of candidate collapses (from -> to), invalidated by per-vertex stamps
  const stamp = new Int32Array(nP), palive = new Uint8Array(nP).fill(1);
  let hc = new Float64Array(edgeA.length * 2 + 16), hf = new Int32Array(hc.length), ht = new Int32Array(hc.length);
  let hs = new Int32Array(hc.length), hz = new Int32Array(hc.length), size = 0;
  const grow = arr => { const next = new arr.constructor(arr.length * 2); next.set(arr); return next; };
  const push = (a, b) => {
    if (size === hc.length) { hc = grow(hc); hf = grow(hf); ht = grow(ht); hs = grow(hs); hz = grow(hz); }
    let i = size++;
    const c = cost(a, b);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hc[p] <= c) break;
      hc[i] = hc[p]; hf[i] = hf[p]; ht[i] = ht[p]; hs[i] = hs[p]; hz[i] = hz[p];
      i = p;
    }
    hc[i] = c; hf[i] = a; ht[i] = b; hs[i] = stamp[a]; hz[i] = stamp[b];
  };
  let PA = 0, PB = 0, PSA = 0, PSB = 0;
  const pop = () => {
    PA = hf[0]; PB = ht[0]; PSA = hs[0]; PSB = hz[0];
    size--;
    if (!size) return;
    const c = hc[size], f = hf[size], t = ht[size], s = hs[size], z = hz[size];
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = -1, mc = c;
      if (l < size && hc[l] < mc) { m = l; mc = hc[l]; }
      if (r < size && hc[r] < mc) m = r;
      if (m < 0) break;
      hc[i] = hc[m]; hf[i] = hf[m]; ht[i] = ht[m]; hs[i] = hs[m]; hz[i] = hz[m];
      i = m;
    }
    hc[i] = c; hf[i] = f; ht[i] = t; hs[i] = s; hz[i] = z;
  };
  for (let e = 0; e < edgeA.length; e++) { push(edgeA[e], edgeB[e]); push(edgeB[e], edgeA[e]); }

  const around = p => {
    const list = vt[p];
    let n = 0;
    for (let i = 0; i < list.length; i++) if (alive[list[i]]) list[n++] = list[i];
    list.length = n;
    return list;
  };
  const gen = new Int32Array(nP), cnt = new Int32Array(nP);
  let g = 0;
  const wA = [], wB = [];
  const mapWedge = t => {
    const wa = tw[t * 3 + corner(t, PA)], wb = tw[t * 3 + corner(t, PB)];
    const i = wA.indexOf(wa);
    if (i >= 0) return wB[i] === wb;
    if (wB.includes(wb)) return false; // would merge two sides of a seam
    wA.push(wa); wB.push(wb);
    return true;
  };
  const tryCollapse = (a, b) => {
    const ta = around(a);
    let s0 = -1, s1 = -1, ns = 0;
    for (const t of ta) if (corner(t, b) >= 0) { if (ns === 0) s0 = t; else s1 = t; ns++; }
    if (ns === 0 || ns > 2) return false;
    // link condition: the common neighbours are exactly the opposite corners of the shared triangles
    const g1 = ++g, g2 = ++g;
    for (const t of ta) { gen[tv[t * 3]] = g1; gen[tv[t * 3 + 1]] = g1; gen[tv[t * 3 + 2]] = g1; }
    let common = 0;
    for (const t of around(b)) for (let k = 0; k < 3; k++) {
      const v = tv[t * 3 + k];
      if (v !== a && v !== b && gen[v] === g1) { gen[v] = g2; common++; }
    }
    if (common !== ns) return false;
    // a border vertex only slides along its border
    if (ns === 2) {
      for (const t of ta) for (let k = 0; k < 3; k++) cnt[tv[t * 3 + k]]++;
      let border = false;
      for (const t of ta) for (let k = 0; k < 3; k++) if (cnt[tv[t * 3 + k]] === 1) border = true;
      for (const t of ta) for (let k = 0; k < 3; k++) cnt[tv[t * 3 + k]] = 0;
      if (border) return false;
    }
    // every wedge of a must map onto a wedge of b through a shared triangle (keeps UV and normal seams)
    wA.length = wB.length = 0;
    if (!mapWedge(s0) || (s1 >= 0 && !mapWedge(s1))) return false;
    for (const t of ta) if (wA.indexOf(tw[t * 3 + corner(t, a)]) < 0) return false;
    // no flipped or degenerate triangles
    for (const t of ta) {
      if (t === s0 || t === s1) continue;
      const before = triNormal(t, n3), k = corner(t, a);
      tv[t * 3 + k] = b;
      const after = triNormal(t, nn);
      tv[t * 3 + k] = a;
      if (!after || n3[0] * nn[0] + n3[1] * nn[1] + n3[2] * nn[2] < 0.2 * before * after) return false;
    }
    alive[s0] = 0; live--;
    if (s1 >= 0) { alive[s1] = 0; live--; }
    const tb = vt[b];
    for (const t of ta) {
      if (!alive[t]) continue;
      const k = corner(t, a);
      tw[t * 3 + k] = wB[wA.indexOf(tw[t * 3 + k])];
      tv[t * 3 + k] = b;
      tb.push(t);
    }
    ta.length = 0;
    for (let i = 0; i < 10; i++) Q[b * 10 + i] += Q[a * 10 + i];
    palive[a] = 0; stamp[a]++; stamp[b]++;
    const g3 = ++g;
    for (const t of around(b)) for (let k = 0; k < 3; k++) {
      const v = tv[t * 3 + k];
      if (v !== b && gen[v] !== g3) { gen[v] = g3; push(v, b); push(b, v); }
    }
    return true;
  };
  while (live > target && size > 0) {
    pop();
    if (!palive[PA] || !palive[PB] || PSA !== stamp[PA] || PSB !== stamp[PB]) continue;
    tryCollapse(PA, PB);
  }
  const out = new Uint32Array(live * 3);
  let o = 0;
  for (let t = 0; t < triCount; t++) if (alive[t]) { out[o++] = tw[t * 3]; out[o++] = tw[t * 3 + 1]; out[o++] = tw[t * 3 + 2]; }
  return out;
}

// ---------------------------------------------------------------- materials and textures

const WRAP = { 33071: 'clamp', 33648: 'mirror', 10497: 'repeat' };

function readMaterials(g, used) {
  const { json } = g;
  const images = new Map(); // gltf image index -> { k, roles:Set }
  const texRef = (info, role) => {
    if (!info) return null;
    const tex = json.textures?.[info.index];
    if (!tex) return null;
    if (tex.extensions?.KHR_texture_basisu && tex.source === undefined) throw new ImportError('KHR_texture_basisu (KTX2) textures are not supported.');
    const source = tex.source ?? tex.extensions?.EXT_texture_webp?.source;
    if (source === undefined) return null;
    if (!images.has(source)) images.set(source, { k: images.size, roles: new Set() });
    images.get(source).roles.add(role);
    const sampler = json.samplers?.[tex.sampler] ?? {};
    const tt = info.extensions?.KHR_texture_transform;
    const ref = { texture: images.get(source).k, uv: tt?.texCoord ?? info.texCoord ?? 0 };
    const wrap = [WRAP[sampler.wrapS ?? 10497] ?? 'repeat', WRAP[sampler.wrapT ?? 10497] ?? 'repeat'];
    if (wrap[0] !== 'repeat' || wrap[1] !== 'repeat') ref.wrap = wrap;
    if (tt && (tt.offset || tt.rotation || tt.scale)) ref.transform = { offset: tt.offset ?? [0, 0], rotation: tt.rotation ?? 0, scale: tt.scale ?? [1, 1] };
    return ref;
  };
  const materials = used.map(mi => {
    const m = mi >= 0 ? json.materials[mi] : {};
    const pbr = m.pbrMetallicRoughness ?? {};
    const ext = m.extensions ?? {};
    const base = pbr.baseColorFactor ?? [1, 1, 1, 1];
    const out = {
      name: m.name ?? (mi >= 0 ? `material${mi}` : 'default'),
      type: ext.KHR_materials_unlit ? 'basic' : (ext.KHR_materials_clearcoat || ext.KHR_materials_transmission || ext.KHR_materials_ior) ? 'physical' : 'standard',
      color: base.slice(0, 3).map(round6), opacity: round6(base[3]),
      alphaMode: m.alphaMode ?? 'OPAQUE', alphaCutoff: m.alphaMode === 'MASK' ? (m.alphaCutoff ?? 0.5) : undefined,
      doubleSided: !!m.doubleSided,
      metalness: pbr.metallicFactor ?? 1, roughness: pbr.roughnessFactor ?? 1,
      emissive: (m.emissiveFactor ?? [0, 0, 0]).map(round6), emissiveIntensity: ext.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
      maps: {},
    };
    if (ext.KHR_materials_clearcoat) { out.clearcoat = ext.KHR_materials_clearcoat.clearcoatFactor ?? 0; out.clearcoatRoughness = ext.KHR_materials_clearcoat.clearcoatRoughnessFactor ?? 0; }
    if (ext.KHR_materials_transmission) out.transmission = ext.KHR_materials_transmission.transmissionFactor ?? 0;
    if (ext.KHR_materials_ior) out.ior = ext.KHR_materials_ior.ior ?? 1.5;
    const maps = out.maps;
    maps.map = texRef(pbr.baseColorTexture, 'color');
    if (out.type !== 'basic') {
      const mr = texRef(pbr.metallicRoughnessTexture, 'data');
      if (mr) { maps.roughnessMap = mr; maps.metalnessMap = mr; }
      maps.normalMap = texRef(m.normalTexture, 'normal');
      if (maps.normalMap) maps.normalMap.scale = m.normalTexture.scale ?? 1;
      maps.aoMap = texRef(m.occlusionTexture, 'data');
      if (maps.aoMap) maps.aoMap.strength = m.occlusionTexture.strength ?? 1;
      maps.emissiveMap = texRef(m.emissiveTexture, 'color');
    }
    for (const k of Object.keys(maps)) if (!maps[k]) delete maps[k];
    return out;
  });
  return { materials, images };
}

/** Reads width/height (and a hint of alpha) from PNG, JPEG or WebP bytes. */
export function imageSize(b) {
  if (b.length > 26 && b.readUInt32BE(0) === 0x89504e47) return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20), alpha: b[25] === 4 || b[25] === 6 };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let o = 2; o + 9 < b.length;) {
      if (b[o] !== 0xff) { o++; continue; }
      const m = b[o + 1];
      if (m === 0xd8 || m === 0x01 || m === 0xff || (m >= 0xd0 && m <= 0xd7)) { o += m === 0xff ? 1 : 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpeg', width: b.readUInt16BE(o + 7), height: b.readUInt16BE(o + 5), alpha: false };
      o += 2 + b.readUInt16BE(o + 2);
    }
    return null;
  }
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { type: 'webp', width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), alpha: !!(b[20] & 0x10) };
    if (chunk === 'VP8L') { const bits = b.readUInt32LE(21); return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, alpha: !!((bits >>> 28) & 1) }; }
    if (chunk === 'VP8 ') return { type: 'webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, alpha: false };
  }
  if (b.length > 12 && b.toString('latin1', 1, 7) === 'KTX 20') return { type: 'ktx2' };
  return null;
}

const PIL_SCRIPT = `import sys
from PIL import Image
src, dst, mx, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src); im.load()
alpha = 'A' in im.getbands() or 'transparency' in im.info
if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA' if alpha else 'RGB')
w, h = im.size; s = min(1.0, mx / max(w, h))
if s < 1: im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
im.save(dst, 'WEBP', quality=q, method=6)
`;

let encoderCache;
/** Finds a WebP encoder: cwebp first, then PIL (CTA_PIL_PYTHON or python3). Null when none. */
export function findEncoder() {
  if (encoderCache !== undefined) return encoderCache;
  for (const bin of [process.env.CTA_CWEBP, 'cwebp', '/opt/homebrew/bin/cwebp', '/usr/local/bin/cwebp', '/usr/bin/cwebp'].filter(Boolean)) {
    if (spawnSync(bin, ['-version'], { encoding: 'utf8' }).status === 0) return (encoderCache = { kind: 'cwebp', bin });
  }
  for (const bin of [process.env.CTA_PIL_PYTHON, 'python3'].filter(Boolean)) {
    const r = spawnSync(bin, ['-I', '-c', 'from PIL import features; import sys; sys.exit(0 if features.check("webp") else 1)'], { encoding: 'utf8' });
    if (r.status === 0) return (encoderCache = { kind: 'pil', bin });
  }
  return (encoderCache = null);
}

function encodeWebp(bytes, dest, { maxSize, quality, role, label }) {
  const enc = findEncoder();
  if (!enc) throw new ImportError('No WebP encoder found. Install cwebp (brew install webp), or point CTA_PIL_PYTHON at a Python with Pillow, or pass --no-textures.');
  const info = imageSize(bytes);
  if (!info || info.type === 'ktx2') throw new ImportError(`Texture ${label} is not PNG, JPEG or WebP.`);
  const work = mkdtempSync(join(tmpdir(), 'cta-tex-'));
  try {
    const src = join(work, `in.${info.type === 'jpeg' ? 'jpg' : info.type}`);
    writeFileSync(src, bytes);
    const q = String(role === 'color' ? quality : Math.max(quality, 90));
    let r;
    if (enc.kind === 'cwebp') {
      const s = Math.min(1, maxSize / Math.max(info.width, info.height));
      const resize = s < 1 ? ['-resize', String(Math.max(1, Math.round(info.width * s))), String(Math.max(1, Math.round(info.height * s)))] : [];
      r = spawnSync(enc.bin, ['-quiet', '-mt', '-m', '6', '-q', q, '-metadata', 'none', ...(role === 'color' ? ['-sharp_yuv'] : []), ...resize, src, '-o', dest], { encoding: 'utf8', cwd: work });
    } else {
      r = spawnSync(enc.bin, ['-I', '-c', PIL_SCRIPT, src, dest, String(maxSize), q], { encoding: 'utf8', cwd: work });
    }
    if (r.status !== 0 || !existsSync(dest)) throw new ImportError(`WebP encoding failed for ${label}: ${(r.stderr || r.error?.message || '').trim()}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  const out = readFileSync(dest);
  const size = imageSize(out);
  return { width: size?.width ?? 0, height: size?.height ?? 0, bytes: out.length, alpha: !!info.alpha };
}

function imageBytes(g, image) {
  if (image.bufferView !== undefined) {
    const bv = g.json.bufferViews[image.bufferView];
    const buf = g.buffers[bv.buffer];
    return buf.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
  }
  if (image.uri !== undefined) return readUri(image.uri, g.dir);
  throw new ImportError('Image without data');
}

// ---------------------------------------------------------------- geometry assembly

function assembleParts(chunks, sc, opts, materialIndex, needsUv1) {
  const partName = uniqueNamer();
  const byPart = new Map();
  for (const c of chunks) {
    if (!byPart.has(c.split)) byPart.set(c.split, []);
    byPart.get(c.split).push(c);
  }
  const keys = [...byPart.keys()].sort((a, b) => a - b);
  return keys.map(key => {
    const list = byPart.get(key);
    const name = key < 0 ? partName('body', 'body') : partName(sc.nodes[key].name, `part${key}`);
    const groupsMap = new Map();
    for (const c of list) {
      const gk = opts.merge ? `m${c.material}` : `p${c.uid}`;
      if (!groupsMap.has(gk)) groupsMap.set(gk, { material: materialIndex.get(c.material), chunks: [] });
      groupsMap.get(gk).chunks.push(c);
    }
    const groups = [...groupsMap.values()].sort((a, b) => a.material - b.material);
    const has = { uv: list.some(c => c.uv), uv1: list.some(c => c.uv1 && needsUv1.has(c.material)), color: list.some(c => c.color), skin: sc.rigged };
    const total = list.reduce((s, c) => s + c.pos.length / 3, 0);
    const v = {
      position: new Float32Array(total * 3), normal: new Float32Array(total * 3),
      uv: has.uv ? new Float32Array(total * 2) : null, uv1: has.uv1 ? new Float32Array(total * 2) : null,
      color: has.color ? new Float32Array(total * 4).fill(1) : null,
      skinIndex: has.skin ? new Uint16Array(total * 4) : null, skinWeight: has.skin ? new Float32Array(total * 4) : null,
    };
    let base = 0;
    const groupIndices = groups.map(group => {
      const idx = [];
      for (const c of group.chunks) {
        const n = c.pos.length / 3;
        v.position.set(c.pos, base * 3); v.normal.set(c.nrm, base * 3);
        if (v.uv && c.uv) v.uv.set(c.uv, base * 2);
        if (v.uv1 && c.uv1) v.uv1.set(c.uv1, base * 2);
        if (v.color && c.color) v.color.set(c.color, base * 4);
        if (v.skinIndex) { v.skinIndex.set(c.joints, base * 4); v.skinWeight.set(c.weights, base * 4); }
        for (let i = 0; i < c.idx.length; i++) idx.push(c.idx[i] + base);
        base += n;
      }
      return Uint32Array.from(idx);
    });
    let pivot = [0, 0, 0];
    if (key >= 0) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < v.position.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v.position[i + k]); max[k] = Math.max(max[k], v.position[i + k]); }
      pivot = min.map((m, k) => round6((m + max[k]) / 2));
      for (let i = 0; i < v.position.length; i += 3) for (let k = 0; k < 3; k++) v.position[i + k] -= pivot[k];
    }
    return { name, pivot, vertices: v, groups: groups.map((g, i) => ({ material: g.material, indices: groupIndices[i] })) };
  });
}

function buildLods(parts, opts, warn) {
  const tris = lvl => parts.reduce((s, p) => s + p.levels[lvl].groups.reduce((t, g) => t + g.indices.length / 3, 0), 0);
  for (const p of parts) p.levels = [{ groups: p.groups }];
  const source = tris(0);
  const reduceTo = (target) => {
    const from = parts[0].levels.length - 1;
    const ratio = target / tris(from);
    for (const p of parts) {
      p.levels.push({
        groups: p.levels[from].groups.map(g => ({
          material: g.material, indices: simplify(p.vertices.position, g.indices, Math.floor(g.indices.length / 3 * ratio)),
        })),
      });
    }
  };
  if (source > opts.maxTris) {
    reduceTo(opts.maxTris);
    for (const p of parts) p.levels.shift();
  }
  const lod0 = tris(0);
  for (const value of opts.lods.slice(1)) {
    const target = Math.round(value <= 1 ? lod0 * value : Math.min(value, lod0));
    const prev = tris(parts[0].levels.length - 1);
    if (target >= prev * 0.85 || target < 8) { warn(`LOD target ${value} skipped (${target} triangles vs ${prev} in the previous level)`); continue; }
    reduceTo(target);
    const got = tris(parts[0].levels.length - 1);
    if (got >= prev * 0.95) {
      for (const p of parts) p.levels.pop();
      warn(`LOD target ${value} skipped: the mesh would not simplify below ${got} triangles`);
      break;
    }
  }
  return { source, counts: parts[0].levels.map((_, i) => tris(i)) };
}

// ---------------------------------------------------------------- .cmesh encoding

class BinWriter {
  constructor() { this.parts = []; this.length = 0; }
  add(typed) {
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) { this.parts.push(Buffer.alloc(pad)); this.length += pad; }
    const offset = this.length;
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    this.parts.push(buf); this.length += buf.length;
    return offset;
  }
  concat() { return Buffer.concat(this.parts, this.length); }
}

function octEncode(x, y, z, out, o) {
  const l1 = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / l1, v = y / l1;
  if (z < 0) { const ou = u; u = (1 - Math.abs(v)) * (ou >= 0 ? 1 : -1); v = (1 - Math.abs(ou)) * (v >= 0 ? 1 : -1); }
  out[o] = Math.round(Math.max(-1, Math.min(1, u)) * 32767); out[o + 1] = Math.round(Math.max(-1, Math.min(1, v)) * 32767);
}

function quantRange(arr, n) {
  const min = Array(n).fill(Infinity), max = Array(n).fill(-Infinity);
  for (let i = 0; i < arr.length; i += n) for (let k = 0; k < n; k++) { min[k] = Math.min(min[k], arr[i + k]); max[k] = Math.max(max[k], arr[i + k]); }
  if (!arr.length) { min.fill(0); max.fill(0); }
  return { min, max: max.map((m, k) => (m > min[k] ? m : min[k] + 1e-6)) };
}

function quantise(arr, n, min, max) {
  const out = new Uint16Array(arr.length);
  for (let i = 0; i < arr.length; i++) { const k = i % n; out[i] = Math.round(Math.max(0, Math.min(1, (arr[i] - min[k]) / (max[k] - min[k]))) * 65535); }
  return out;
}

function encodeLevel(w, part, level) {
  const used = new Map();
  const order = [];
  for (const g of level.groups) for (const w0 of g.indices) if (!used.has(w0)) { used.set(w0, order.length); order.push(w0); }
  const n = order.length, V = part.vertices;
  const pick = (src, k) => { const out = new src.constructor(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) out[i * k + j] = src[order[i] * k + j]; return out; };
  const attributes = {};
  const pos = pick(V.position, 3);
  const pr = quantRange(pos, 3);
  attributes.position = { o: w.add(quantise(pos, 3, pr.min, pr.max)), t: 'u16q', n: 3, min: pr.min, max: pr.max };
  const nrm = pick(V.normal, 3), oct = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) octEncode(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], oct, i * 2);
  attributes.normal = { o: w.add(oct), t: 'oct16', n: 3 };
  for (const key of ['uv', 'uv1']) {
    if (!V[key]) continue;
    const uv = pick(V[key], 2), r = quantRange(uv, 2);
    attributes[key] = r.max[0] - r.min[0] <= 4 && r.max[1] - r.min[1] <= 4
      ? { o: w.add(quantise(uv, 2, r.min, r.max)), t: 'u16q', n: 2, min: r.min, max: r.max }
      : { o: w.add(uv), t: 'f32', n: 2 };
  }
  if (V.color) attributes.color = { o: w.add(quantise(pick(V.color, 4), 4, [0, 0, 0, 0], [1, 1, 1, 1])), t: 'u16n', n: 4 };
  if (V.skinIndex) {
    const si = pick(V.skinIndex, 4), sw = pick(V.skinWeight, 4);
    const wq = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += sw[i * 4 + k];
      let left = 255, best = 0;
      for (let k = 0; k < 4; k++) { wq[i * 4 + k] = Math.round(sw[i * 4 + k] / (sum || 1) * 255); left -= wq[i * 4 + k]; if (sw[i * 4 + k] > sw[i * 4 + best]) best = k; }
      wq[i * 4 + best] = Math.max(0, wq[i * 4 + best] + left);
    }
    const big = si.some(x => x > 255);
    attributes.skinIndex = { o: w.add(big ? Uint16Array.from(si) : Uint8Array.from(si)), t: big ? 'u16' : 'u8', n: 4 };
    attributes.skinWeight = { o: w.add(wq), t: 'u8n', n: 4 };
  }
  const total = level.groups.reduce((s, g) => s + g.indices.length, 0);
  const idx = n > 65535 ? new Uint32Array(total) : new Uint16Array(total);
  const groups = [];
  let at = 0;
  for (const g of level.groups) {
    groups.push([at, g.indices.length, g.material]);
    for (const x of g.indices) idx[at++] = used.get(x);
  }
  return {
    vertices: n, triangles: total / 3, groups, attributes,
    index: { o: w.add(idx), t: n > 65535 ? 'u32' : 'u16', count: total },
  };
}

function encodeAnimations(w, anims) {
  return anims.map(a => ({
    name: a.name, duration: round6(a.duration),
    tracks: a.tracks.map(t => {
      const times = { o: w.add(t.times), t: 'f32', count: t.times.length };
      let values;
      if (t.path === 'quaternion') {
        const q = new Int16Array(t.values.length);
        for (let i = 0; i < q.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, t.values[i])) * 32767);
        values = { o: w.add(q), t: 'i16n', count: q.length };
      } else values = { o: w.add(t.values), t: 'f32', count: t.values.length };
      return { bone: t.bone, path: t.path, interp: t.interp, times, values };
    }),
  }));
}

export function encodeCmesh({ parts, bones, boneInverses, animations, rigged }) {
  const w = new BinWriter();
  const info = {
    format: 'cmesh', version: CMESH_VERSION, rigged,
    parts: parts.map(part => {
      const levels = [];
      part.levels.forEach((level, i) => {
        const tris = level.groups.reduce((s, g) => s + g.indices.length / 3, 0);
        const prev = i > 0 ? part.levels[i - 1].groups.reduce((s, g) => s + g.indices.length / 3, 0) : -1;
        levels.push(tris === prev ? { ref: levels[i - 1].ref ?? i - 1 } : encodeLevel(w, part, level));
      });
      return { name: part.name, pivot: part.pivot, lods: levels };
    }),
  };
  if (rigged) {
    info.bones = bones;
    info.boneInverses = { o: w.add(boneInverses), t: 'f32', count: boneInverses.length };
    info.animations = encodeAnimations(w, animations);
  }
  const bin = w.concat();
  let json = Buffer.from(JSON.stringify(info), 'utf8');
  const pad = (4 - (json.length % 4)) % 4;
  if (pad) json = Buffer.concat([json, Buffer.from(' '.repeat(pad))]);
  const header = Buffer.alloc(16);
  header.write('CMSH', 0, 'ascii');
  header.writeUInt16LE(CMESH_VERSION, 4);
  header.writeUInt16LE(rigged ? 1 : 0, 6);
  header.writeUInt32LE(json.length, 8);
  header.writeUInt32LE(bin.length, 12);
  return { bytes: Buffer.concat([header, json, bin]), info };
}

// ---------------------------------------------------------------- animations

function readAnimations(g, sc, opts, warn) {
  const { json } = g;
  if (!opts.animations || !json.animations?.length) return [];
  if (!sc.rigged) { warn(`${json.animations.length} animation(s) dropped: the model has no skin (use --split for moving parts)`); return []; }
  const naming = uniqueNamer();
  const short = json.animations.map((a, i) => String(a.name ?? `clip${i}`).split('|').pop());
  let dropped = 0;
  const out = [];
  json.animations.forEach((anim, i) => {
    const name = short.filter(s => s === short[i]).length > 1 ? String(anim.name ?? `clip${i}`) : short[i];
    if (opts.anim && !opts.anim.test(name)) return;
    const tracks = [];
    let duration = 0;
    for (const ch of anim.channels ?? []) {
      const node = ch.target?.node, path = ch.target?.path;
      const bone = sc.boneOf.get(node);
      if (bone === undefined || !['translation', 'rotation', 'scale'].includes(path)) { dropped++; continue; }
      const sampler = anim.samplers[ch.sampler];
      const times = readAccessor(g, sampler.input).data;
      let values = readAccessor(g, sampler.output).data;
      const n = path === 'rotation' ? 4 : 3;
      let interp = sampler.interpolation ?? 'LINEAR';
      if (interp === 'CUBICSPLINE') {
        const v = new Float32Array(times.length * n);
        for (let k = 0; k < times.length; k++) for (let j = 0; j < n; j++) v[k * n + j] = values[(k * 3 + 1) * n + j];
        values = v; interp = 'LINEAR';
        warn(`"${name}": cubic-spline keys converted to linear`);
      }
      if (times.length) duration = Math.max(duration, times[times.length - 1]);
      let constant = true;
      for (let k = 1; k < times.length && constant; k++) for (let j = 0; j < n; j++) if (Math.abs(values[k * n + j] - values[j]) > 1e-6) { constant = false; break; }
      tracks.push({
        bone, path: path === 'translation' ? 'position' : path === 'rotation' ? 'quaternion' : 'scale', interp: interp === 'STEP' ? 'step' : 'linear',
        times: constant ? Float32Array.of(times[0] ?? 0) : Float32Array.from(times), values: constant ? Float32Array.from(values.subarray(0, n)) : Float32Array.from(values),
      });
    }
    out.push({ name: naming(name, `clip${i}`), duration, tracks });
  });
  if (dropped) warn(`${dropped} animation channel(s) dropped (morph weights or non-bone nodes)`);
  return out;
}

// ---------------------------------------------------------------- licence record

function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function withLock(file, fn) {
  const lock = file + '.lock';
  for (let i = 0; ; i++) {
    try { closeSync(openSync(lock, 'wx')); break; } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      try { if (Date.now() - statSync(lock).mtimeMs > 30000) unlinkSync(lock); } catch {}
      if (i > 200) throw new ImportError(`Timed out waiting for ${lock}`);
      sleep(50);
    }
  }
  try { return fn(); } finally { try { unlinkSync(lock); } catch {} }
}

export function sourcesLine({ category, name, licence: l }) {
  return `assets3d/${category}/${name}: "${l.title}" by ${l.author}, ${l.source}, ${l.url}, CC0 1.0, retrieved ${l.date}.`;
}

/** Adds (or replaces) the asset's line under the "CC0 3D assets" heading. Idempotent; returns 'added' | 'updated' | 'unchanged'. */
export function recordSource(file, entry) {
  const line = sourcesLine(entry);
  const key = `assets3d/${entry.category}/${entry.name}:`;
  return withLock(file, () => {
    const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const lines = text.split('\n');
    const existing = lines.findIndex(l => l.startsWith(key));
    if (existing >= 0) {
      if (lines[existing] === line) return 'unchanged';
      lines[existing] = line;
      writeFileSync(file, lines.join('\n'));
      return 'updated';
    }
    const heading = lines.indexOf(SOURCES_HEADING);
    if (heading < 0) {
      const body = text.replace(/\n*$/, '');
      writeFileSync(file, `${body}${body ? '\n\n' : ''}${SOURCES_HEADING}\n${SOURCES_INTRO}\n${line}\n`);
      return 'added';
    }
    let end = heading + 1;
    while (end < lines.length && lines[end].trim() !== '') end++;
    lines.splice(end, 0, line);
    writeFileSync(file, lines.join('\n'));
    return 'added';
  });
}

// ---------------------------------------------------------------- main entry

function dirBytes(path) {
  if (!existsSync(path)) return 0;
  return readdirSync(path, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? dirBytes(join(path, e.name)) : statSync(join(path, e.name)).size), 0);
}

const sha = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12);

/**
 * Imports one model. Options as the CLI (camelCase): input, category, name, title, source, author, url, licence, date,
 * scale, units, height, up, yaw, origin, strip[], split[], noMerge, lods, lodDistances, maxTris, maxTexture, hero,
 * quality, noTextures, noAnimations, anim, scene, outRoot, sources, noSources, dryRun, quiet.
 * Returns { manifest, outDir, warnings, report }.
 */
export function importModel(options) {
  const opts = normaliseOptions(options);
  const warnings = [];
  const warn = message => { if (!warnings.includes(message)) warnings.push(message); };
  const g = readGltf(opts.input);
  const sc = collectScene(g, opts, warn);
  const G = importTransform(sc, g.json, opts);
  const { chunks, boneInverses, boneRest } = bake(sc, g.json, G);

  const usedMaterials = [...new Set(chunks.map(c => c.material))].sort((a, b) => a - b);
  const materialIndex = new Map(usedMaterials.map((m, i) => [m, i]));
  const { materials, images } = readMaterials(g, usedMaterials);
  const needsUv1 = new Set(usedMaterials.filter((m, i) => Object.values(materials[i].maps).some(r => r.uv === 1)));
  for (const c of chunks) if (c.color) materials[materialIndex.get(c.material)].vertexColors = true;
  const parts = assembleParts(chunks, sc, opts, materialIndex, needsUv1);
  const lodInfo = buildLods(parts, opts, warn);
  const animations = readAnimations(g, sc, opts, warn);
  const { bytes: cmesh, info } = encodeCmesh({ parts, bones: boneRest, boneInverses, animations, rigged: sc.rigged });

  // bounds over every part at LOD0 (asset space, metres)
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let radius = 0;
  for (const p of parts) for (let i = 0; i < p.vertices.position.length; i += 3) for (let k = 0; k < 3; k++) {
    const x = p.vertices.position[i + k] + p.pivot[k];
    min[k] = Math.min(min[k], x); max[k] = Math.max(max[k], x);
  }
  const centre = min.map((m, k) => (m + max[k]) / 2);
  for (const p of parts) for (let i = 0; i < p.vertices.position.length; i += 3) {
    radius = Math.max(radius, Math.hypot(...[0, 1, 2].map(k => p.vertices.position[i + k] + p.pivot[k] - centre[k])));
  }
  const distances = lodInfo.counts.map((_, i) => opts.lodDistances?.[i] ?? (i === 0 ? 0 : round6([10, 25, 60, 120, 240][i - 1] * Math.max(radius, 0.25))));

  const outDir = join(opts.outRoot, opts.category, opts.name);
  const tmp = join(opts.outRoot, opts.category, `.${opts.name}.tmp-${process.pid}`);
  const textures = [];
  const manifest = {
    format: 'cta-asset3d', version: 1, name: opts.name, category: opts.category, title: opts.title,
    mesh: 'mesh.cmesh', meshHash: sha(cmesh), rigged: sc.rigged,
    bounds: { min: min.map(round6), max: max.map(round6) }, size: max.map((m, k) => round6(m - min[k])), radius: round6(radius),
    lods: lodInfo.counts.map((triangles, i) => ({ triangles, distance: distances[i] })),
    parts: info.parts.map(p => ({ name: p.name, pivot: p.pivot, triangles: p.lods.map(l => l.triangles ?? p.lods[l.ref].triangles) })),
    materials, textures,
    bones: sc.rigged ? boneRest.length : 0,
    animations: animations.map(a => ({ name: a.name, duration: round6(a.duration), tracks: a.tracks.length })),
    stripped: sc.strippedNames,
    licence: { ...opts.licence, line: sourcesLine(opts) },
    import: {
      tool: 'tools/golf/import-model.mjs', input: opts.input.split(sep).pop(), sha256: createHash('sha256').update(readFileSync(opts.input)).digest('hex'),
      options: {
        scale: opts.scale, height: opts.height, up: opts.up, yaw: opts.yaw, origin: opts.origin, strip: opts.strip.map(r => r.source),
        split: opts.split.map(r => r.source), merge: opts.merge, lods: opts.lods, maxTris: Number.isFinite(opts.maxTris) ? opts.maxTris : null,
        maxTexture: opts.maxTexture, quality: opts.quality,
      },
      warnings,
    },
  };
  if (!opts.dryRun) {
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    try {
      writeFileSync(join(tmp, 'mesh.cmesh'), cmesh);
      const imageList = [...images.entries()].sort((a, b) => a[1].k - b[1].k);
      if (imageList.length && !opts.textures) {
        warn('textures dropped (--no-textures)');
        for (const m of materials) m.maps = {};
      } else {
        for (const [index, { k, roles }] of imageList) {
          const role = roles.has('color') ? 'color' : roles.has('normal') ? 'normal' : 'data';
          const file = `t${k}.webp`;
          const image = g.json.images[index];
          const res = encodeWebp(imageBytes(g, image), join(tmp, file), { maxSize: opts.maxTexture, quality: opts.quality, role, label: image.name ?? image.uri ?? `image ${index}` });
          textures.push({ file, hash: sha(readFileSync(join(tmp, file))), width: res.width, height: res.height, bytes: res.bytes, alpha: res.alpha, roles: [...roles].sort(), source: image.name ?? image.uri ?? `image${index}` });
        }
      }
      const texBytes = textures.reduce((s, t) => s + t.bytes, 0);
      manifest.bytes = { mesh: cmesh.length, textures: texBytes, total: cmesh.length + texBytes };
      writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
      if (existsSync(outDir)) {
        const old = join(outDir, 'manifest.json');
        if (!existsSync(old) || JSON.parse(readFileSync(old, 'utf8')).format !== 'cta-asset3d') throw new ImportError(`${outDir} exists and is not an imported asset; refusing to replace it.`);
        rmSync(outDir, { recursive: true, force: true });
      }
      renameSync(tmp, outDir);
    } catch (error) {
      rmSync(tmp, { recursive: true, force: true });
      throw error;
    }
    if (opts.sources) manifest.sourcesRecord = recordSource(opts.sources, opts);
  } else {
    manifest.bytes = { mesh: cmesh.length, textures: 0, total: cmesh.length };
  }
  const categoryBytes = opts.dryRun ? 0 : dirBytes(join(opts.outRoot, opts.category));
  const budget = BUDGET_BYTES[opts.category];
  const report = [
    `${opts.category}/${opts.name}${sc.rigged ? ` (rigged: ${boneRest.length} bones, ${animations.length} clip${animations.length === 1 ? '' : 's'})` : ''}`,
    `  source triangles ${lodInfo.source}${sc.strippedNames.length ? `, stripped ${sc.strippedNames.join(', ')} (${sc.strippedTriangles} triangles)` : ''}`,
    ...manifest.lods.map((l, i) => `  LOD${i}: ${l.triangles} triangles${i ? ` from ${l.distance} m` : ''}`),
    ...(parts.length > 1 ? manifest.parts.map(p => `  part ${p.name}: ${p.triangles.join(' / ')} triangles, pivot ${p.pivot.join(', ')}`) : []),
    `  size ${manifest.size.join(' x ')} m (w x h x d), ${materials.length} material(s), ${textures.length} texture(s)`,
    `  bytes: mesh ${manifest.bytes.mesh}, textures ${manifest.bytes.textures}, total ${manifest.bytes.total}`,
    ...(opts.dryRun ? ['  dry run: nothing written'] : [
      `  wrote ${outDir}`,
      `  ${opts.category} total on disk ${categoryBytes} of ${budget} bytes budget${categoryBytes > budget ? '  ** OVER BUDGET **' : ''}`,
      opts.sources ? `  SOURCES.txt: ${manifest.sourcesRecord}` : '  SOURCES.txt: skipped (--no-sources)',
    ]),
    ...warnings.map(w => `  warning: ${w}`),
  ].join('\n');
  return { manifest, outDir, warnings, report, overBudget: categoryBytes > budget };
}

const HELP = `Usage: node tools/golf/import-model.mjs <model.glb|model.gltf> --category people|cars|trees --name <slug>
  --source "Poly Haven" --author "<name>" --url <item page> --licence CC0-1.0 --date YYYY-MM-DD [options]

Transform   --units m|cm|mm|in|ft  --scale <k>  --height <m> (fit height)  --up y|z  --yaw <deg>
            --origin ground|center|none (default ground: feet/wheels at y=0, centred in x/z)
Structure   --strip <regex> (drop nodes/meshes, repeatable)  --split <regex> (keep as separate pivoted part, repeatable)
            --no-merge (one group per primitive)  --scene <n>
LOD         --lods 1,0.5,0.2 (ratios of LOD0, or absolute triangle counts > 1)  --max-tris <n> (cap LOD0)
            --lod-distances 0,20,50 (metres; default from the bounding radius)
Textures    --max-texture 1024 (default; --hero for 2048)  --quality 85  --no-textures
Animation   --anim <regex> (keep matching clips)  --no-animations
Output      --out-root <dir> (default public/golf/assets3d)  --sources <file>  --no-sources  --dry-run  --json  --quiet`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.help || !args.input) { console.log(HELP); process.exit(args.help ? 0 : 1); }
    const result = importModel(args);
    if (args.json) console.log(JSON.stringify({ outDir: result.outDir, lods: result.manifest.lods, bytes: result.manifest.bytes, warnings: result.warnings }, null, 1));
    else console.log(result.report);
  } catch (error) {
    console.error(`import-model: ${error instanceof ImportError ? error.message : error.stack}`);
    process.exit(1);
  }
}
