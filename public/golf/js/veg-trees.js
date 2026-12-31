// Species trees from world.trees, instanced. Positions, ids and the record format are
// untouched: this only decides how each surveyed tree looks, sways and changes with the
// seasons. Records are made per 256 m tile the first time the camera comes near it.
//
// Budget (high quality): near models <= 2000 triangles to 80 m, mid models <= ~300 to
// 230 m, side/top impostors (4 triangles) to treeDistance + 250 m. Draw calls: one per
// species variant in use near, one per species in use at mid range, one for all trunks
// and one for every far tree, typically 20-35 in town. The WebGPU sun pass casts the
// near crowns and trunks only.
import * as THREE from 'three';
import { crownColour, readCrown, treeRandom } from './tree-foliage.js';
import { crownStart, grownTree, residentialCrownLookup } from './residential-photo-trees.js';
import { treeHome } from './tree-steps.js';
import { SPECIES, BARK_STYLES, placeGrid, speciesFor, speciesHints, hintKey } from './veg-species.js';
import { speciesTemplates, trunkGeometry, makeLeafDetailTexture, makeBarkTexture, leafAtlasData, shadowLeafData, ATLAS_SIZE } from './veg-tree-models.js';
import { impostorAtlas, impostorGeometry, paintAtlases } from './veg-tree-impostors.js';
import { releaseTexture } from './gpu-release.js';
import { treeMaterials } from './veg-tree-material.js';
import { vegUniforms, applySeason, setVegWind, setVegCalendar } from './veg-uniforms.js';
import { resolveSeason } from './veg-season.js';
import { sunDirection } from './terrain.js';
import { weatherSurfaceLight } from './weather-light.js';
import { createHedgeLeaves } from './veg-hedges.js';

const FLAG = { conifer: 1, redbud: 2, crabapple: 4, keeps: 8 };

/** Whether a measured crown colour is a purple or red-leaved tree's: clearly more red than green (linear). */
export const purpleLeaf = colour => colour.r > colour.g * 1.25;
const photographed = new THREE.Color();

// Leaf albedo calibration (linear RGB gains on the species, aerial and survey colour), for
// the clear-day sun and sky of terrain.js. Street View canopies in Chillicothe read mid,
// fairly deep green, (92, 107, 72) sRGB on average, yellow-green only on sunlit tops.
// Broadleaves gain most red and blue, so their shade reads green rather than blue-green
// and their sun not acid yellow; conifers stay darker and cooler.
export const LEAF_GAIN = { broad: [2, 1.36, 2.05], conifer: [1.44, 1.15, 1.56], purple: [1.2, 1.2, 1.5] };
export function leafAlbedo(colour, conifer = false) {
  // Purple leaves are photographed in the sun already: 3252's red maple reads (94, 75, 58).
  const [r, g, b] = LEAF_GAIN[conifer ? 'conifer' : purpleLeaf(colour) ? 'purple' : 'broad'];
  colour.r *= r; colour.g *= g; colour.b *= b;
  // A missing channel gives no colour ratio. Dividing by zero would erase the other channel too.
  if (conifer || colour.r === 0 || colour.g === 0) return colour;
  // Crowns of every species in the photos hold green to red at 1.25 to 1.3 (linear); beyond that it reads as paint.
  const vivid = colour.g / (colour.r * 1.3);
  if (vivid > 1) colour.g /= vivid ** .8;
  // Red maples and plums likewise: red at 1.6 of green, not 2.9.
  const red = colour.r / (colour.g * 1.3);
  if (red > 1) colour.r /= red ** .7;
  return colour;
}
const TRUNK_GIRTH = { 'bur-oak': 1.2, cottonwood: 1.25, sycamore: 1.18, 'silver-maple': 1.1, redbud: .72, crabapple: .75, 'red-cedar': .9, spruce: .85, pine: .9 };

/**
 * Height of the lowest leaves of a broadleaf crown. A species that keeps its low limbs (pin oak) starts lower than one that
 * sheds them (elm, walnut). A laser crown profile's own base is the leafless one: it only tells a tree limbed up high.
 */
export function crownFoot(species, h, fit = null, vary = 1) {
  if (fit?.colour) return fit.base; // read off a photo
  const start = Math.min(h * species.base, crownStart(h) * Math.max(.75, species.base / .27)) * vary;
  return fit ? Math.min(fit.base, start + .2 * Math.max(0, fit.base - start)) : start;
}

/** Species, crown and trunk for one record. Shared with the canopy shade bake and tests. */
export function treeResolver(world) {
  const lookup = residentialCrownLookup(world.course);
  const hints = speciesHints(world.course), home = treeHome(world.course);
  const place = placeGrid(world.course, world.bounds);
  const sourceId = (i) => world.treeSourceIds?.[i] ?? i;
  const resolve = (i) => {
    const t = world.trees;
    const x = t[i * 5], z = t[i * 5 + 1], h = t[i * 5 + 2], cr = t[i * 5 + 3], kind = t[i * 5 + 4];
    const fit = lookup?.(x, z, h, cr, kind) ?? null;
    const species = speciesFor(sourceId(i), h, cr, kind > 0.5, place(x, z), fit, hints.get(hintKey(...home(x, z))));
    return { x, z, h, cr, kind, fit, species };
  };
  resolve.place = place;
  return resolve;
}

/**
 * Whether a tree stands in a wood or an overgrown fence row, off any street: there the crowns meet and hang to the brush on
 * the ground. Four trees or more on the 36 m around it and few houses.
 */
export function woodsGrid(trees, place, cell = 12, least = 4) {
  const counts = new Map(), key = (i, j) => i * 100003 + j;
  for (let i = 0; i < trees.length; i += 5) {
    const k = key(Math.floor(trees[i] / cell), Math.floor(trees[i + 1] / cell));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return (x, z) => {
    const c = Math.floor(x / cell), r = Math.floor(z / cell);
    let n = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += counts.get(key(c + i, r + j)) ?? 0;
    return n >= least && !place(x, z).town;
  };
}

// Templates and the impostor atlas depend only on the detail level. Disposing a
// geometry or texture frees its GPU copy; three.js uploads it again on next use.
const shared = new Map();
/** Called as soon as the page asks for the city (main.js): a worker paints the atlases meanwhile (paintAtlases). */
export function speciesKit(lowDetail) {
  if (!shared.has(lowDetail)) {
    const templates = speciesTemplates(lowDetail);
    const impostor = paintAtlases(templates);
    shared.set(lowDetail, { templates, impostor });
    impostor.texture.addEventListener('dispose', () => { if (!impostor.texture.image.data) shared.delete(lowDetail); }); // see releasePixels
  }
  return shared.get(lowDetail);
}

// The city's woods and Medicine Creek's (medicine-creek.js) draw with the same pictures: the last one to go frees them.
const users = new Map();
const share = (texture) => { users.set(texture, (users.get(texture) ?? 0) + 1); };
function leave(texture) {
  const left = users.get(texture) - 1;
  if (left > 0) { users.set(texture, left); return; }
  users.delete(texture);
  texture.dispose();
}

export function buildSpeciesTrees(world, quality, canopyShadows, weather = null, samplePhoto = null) {
  const t = world.trees;
  const count = t.length / 5;
  const sourceId = (i) => world.treeSourceIds?.[i] ?? i;
  const detail = quality.terrainDetail ?? 1;
  const lowDetail = detail < 1;
  const { templates, impostor } = speciesKit(lowDetail);
  const nearEnd = lowDetail ? 46 : detail >= 1.5 ? 80 : 64;
  const midEnd = lowDetail ? 140 : detail >= 1.5 ? 230 : 190;
  // Short cross-fades: two different silhouettes dithered together read as speckle.
  const bands = {
    near: [0, 0, nearEnd - 7, nearEnd],
    mid: [nearEnd - 7, nearEnd, midEnd - 16, midEnd],
    trunk: [0, 0, midEnd - 16, midEnd],
    far: [midEnd - 16, midEnd, 0, 0],
  };
  const veg = vegUniforms();
  const leafAtlas = makeLeafDetailTexture();
  const bark = makeBarkTexture();
  const pictures = [leafAtlas, bark, impostor.texture];
  pictures.forEach(share);
  let shadowLeaf = veg.uVegSeason.value.y;
  // Only the WebGPU sun pass asks for this one (sunlight.js), so it is made when it is first read: never on a phone.
  let shadowPixels = null;
  const shadowLeaves = new THREE.DataTexture(null, ATLAS_SIZE, ATLAS_SIZE);
  Object.defineProperty(shadowLeaves.image, 'data', { get: () => shadowPixels ??= shadowLeafData(shadowLeaf), enumerable: true });
  shadowLeaves.needsUpdate = true;
  // The view waits for this before anything is uploaded.
  const painted = impostor.painted?.then(() => { shadowPixels = null; });
  const materials = treeMaterials({ shadowLeaves, leafAtlas, bark, impostor: { texture: impostor.texture, columns: templates.length },
    canopyShadows, weather, veg: { uVegWind: veg.uVegWind, uVegSeason: veg.uVegSeason, uVegTime: veg.uVegTime }, bands,
    sunDirection: sunDirection() });
  const trunkGeo = trunkGeometry();
  const impostorGeo = impostorGeometry();

  const resolve = treeResolver(world);
  const kinds = new Uint8Array(count);   // species index
  const variants = new Uint8Array(count);
  const perNear = templates.map(tp => tp.near.map(() => 0));
  const perSpecies = templates.map(() => 0);
  const fitted = new Map();
  const TILE = 256;
  const b = world.bounds;
  const inWoods = woodsGrid(t, resolve.place);
  const buckets = new Map();
  for (let i = 0; i < count; i++) {
    const info = resolve(i);
    kinds[i] = info.species;
    const tp = templates[info.species];
    variants[i] = (Math.imul(sourceId(i) + 7, 2246822519) >>> 0) % tp.near.length;
    if (info.fit) fitted.set(i, info.fit);
    perNear[info.species][variants[i]]++;
    perSpecies[info.species]++;
    const key = `${Math.floor((t[i * 5] - b.minX) / TILE)},${Math.floor((t[i * 5 + 1] - b.minZ) / TILE)}`;
    if (!buckets.has(key)) {
      const [c, r] = key.split(',').map(Number);
      buckets.set(key, { x0: b.minX + c * TILE, z0: b.minZ + r * TILE, idx: [], recs: null });
    }
    buckets.get(key).idx.push(i);
  }

  const crownBounds = templates.map(tp => {
    const sphere = tp.mid.boundingSphere.clone();
    for (const g of tp.near) sphere.union(g.boundingSphere);
    return sphere;
  });
  const up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const trunkSphere = new THREE.Sphere();
  // What the aerial photo shows of each crown, read once (readPhoto) so that the photo itself can be let go.
  const crowns = samplePhoto ? new Float32Array(count * 4) : null;
  let crownsRead = 0;
  function readPhoto(until = Infinity) {
    while (samplePhoto && crownsRead < count) {
      const i = crownsRead++;
      readCrown(samplePhoto, t[i * 5], t[i * 5 + 1], t[i * 5 + 3], crowns, i * 4);
      if (crownsRead % 64 === 0 && performance.now() >= until) return false;
    }
    samplePhoto = null;
    return true;
  }
  // Everything the instances need for one tree record, in world space.
  function makeRecord(i) {
      const [x, z, scannedH, scannedR] = t.subarray(i * 5, i * 5 + 5);
      const s = kinds[i];
      const species = SPECIES[s];
      const r = treeRandom(sourceId(i) * 7 + 3);
      const y = world.heightAt(x, z);
      const conifer = !!species.conifer;
      const { h, r: cr, fit } = grownTree(sourceId(i), scannedH, scannedR, conifer ? 1 : 0, fitted.get(i));
      const vary = .82 + .36 * r();
      const wild = !conifer && !fit?.colour && inWoods(x, z);
      const start = wild ? h * .04 : crownFoot(species, h, fit, vary);
      const crownH = conifer ? h * (1 - species.base * vary) : fit?.colour ? h - start
        : THREE.MathUtils.clamp(h - start, Math.min(2.2, h * .8), h - (wild ? .3 : .9));
      const radius = conifer ? Math.min(cr, h * (species.envelope === 'column' ? .2 : .3)) : cr;
      const rotation = new THREE.Quaternion().setFromAxisAngle(up, r() * 6.283);
      const crownRotation = fit ? new THREE.Quaternion().setFromAxisAngle(up, fit.angle) : rotation;
      const rx = fit?.major ?? radius * (.9 + r() * .2);
      const rz = fit?.minor ?? radius * (.9 + r() * .2);
      const crown = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h - crownH / 2, z), crownRotation, new THREE.Vector3(rx, crownH / 2, rz));
      const girth = (0.07 + h * 0.018) * (TRUNK_GIRTH[species.id] ?? 1);
      const trunkTop = h - crownH + crownH * (conifer ? .3 : species.leaders > 1 ? .04 : .18) + .3;
      const trunk = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.3, z), rotation, new THREE.Vector3(girth, trunkTop, girth));
      // The far picture has the species' usual clear trunk; sink its foot so that its crown starts where this one does. Never
      // lift it: a crown that starts higher than usual keeps its foot on the ground.
      const farH = conifer ? h : Math.max(h, crownH / (1 - THREE.MathUtils.clamp(species.base, .06, .4)));
      const far = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h - farH, z), crownRotation, new THREE.Vector3(rx, farH, rz));
      // Summer colour: the species, nudged toward the registered aerial photo and the survey.
      col.set(species.summer);
      col.offsetHSL((r() - .5) * .03, (r() - .5) * .08, (r() - .5) * .06);
      const aerial = crownColour(samplePhoto, x, z, cr, conifer, r, i < crownsRead ? crowns.subarray(i * 4, i * 4 + 4) : null);
      if (crowns) col.lerp(aerial, .3);
      // A purple-leaved tree (plum, Crimson King maple) has no green to lean on: its photographed colour counts in full.
      if (fit?.colour) col.lerp(photographed.set(fit.colour), purpleLeaf(photographed) ? 1 : .5);
      leafAlbedo(col, conifer);
      const autumn = new THREE.Color(species.autumn[Math.floor(r() * species.autumn.length)]);
      autumn.offsetHSL((r() - .5) * .04, 0, (r() - .5) * .08);
      const bark = new THREE.Color(species.bark).multiplyScalar(.68 + .2 * r());
      bark.b *= .95; // weathered grey-brown, never pink or purple
      const timing = THREE.MathUtils.clamp(species.turn + (r() - .5) * .5, 0, 1);
      const flags = (conifer ? FLAG.conifer : 0) + (species.id === 'redbud' ? FLAG.redbud : 0)
        + (species.id === 'crabapple' ? FLAG.crabapple : 0) + (species.id === 'callery-pear' ? FLAG.redbud + FLAG.crabapple : 0) + (species.retain > 0 && !conifer ? FLAG.keeps : 0);
      const bounds = crownBounds[s].clone().applyMatrix4(crown);
      bounds.union(trunkSphere.copy(trunkGeo.boundingSphere).applyMatrix4(trunk));
      bounds.radius += 0.4; // The vertex shader sways branches in a gust.
      return {
        i, x, z, y, h, s, v: variants[i], crown, trunk, far, bounds, color: col.clone(),
        season: [autumn.r, autumn.g, autumn.b, timing],
        bark: [bark.r, bark.g, bark.b, BARK_STYLES.indexOf(species.barkStyle)],
        tree: [y, h, r(), flags],
        imp: [s, 1 - crownH * .45 / farH, 0, 0],
      };
  }
  // A bucket's records are made a few trees at a time: a wooded one holds several hundred, and a row of them comes into
  // range together (50 to 100 ms). False if there is more to do at the deadline.
  function makeRecords(bucket, deadline) {
    if (!bucket.half) {
      bucket.half = [];
      bucket.bounds = new THREE.Sphere();
    }
    const { half, idx } = bucket;
    while (half.length < idx.length) {
      const record = makeRecord(idx[half.length]);
      bucket.bounds.union(record.bounds);
      half.push(record);
      if (half.length % 16 === 0 && performance.now() >= deadline) return false;
    }
    bucket.recs = half;
    bucket.half = null;
    return true;
  }
  const group = new THREE.Group();
  group.name = 'trees';
  group.userData.vegetation = true;
  // Room for the trees in view, not for every tree of its kind in town: doubled when a view needs more, up to `most`.
  const FIRST_ROOM = 256;
  const instanced = (room, size, from = null) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage);
    if (from) a.array.set(from.array);
    return a;
  };
  const PER_TREE = ['aTreeSeason', 'aBark', 'aTree', 'aImp'];
  function grow(mesh) {
    const room = Math.min(mesh.instanceMatrix.count * 2, mesh.userData.most);
    if (room <= mesh.instanceMatrix.count) return false;
    const g = mesh.geometry;
    for (const name of PER_TREE) if (g.attributes[name]) g.setAttribute(name, instanced(room, 4, g.attributes[name]));
    mesh.instanceMatrix = instanced(room, 16, mesh.instanceMatrix);
    mesh.instanceColor = instanced(room, 3, mesh.instanceColor);
    return true;
  }
  const make = (geo, most, material, lod, withImp = false) => {
    most = Math.max(1, most);
    const capacity = Math.min(most, FIRST_ROOM), g = geo.clone();
    for (const name of PER_TREE) if (name !== 'aImp' || withImp) g.setAttribute(name, instanced(capacity, 4));
    g.boundingSphere = geo.boundingSphere?.clone() ?? null;
    g.userData = { ...geo.userData };
    const m = new THREE.InstancedMesh(g, material, capacity);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = instanced(capacity, 3);
    m.userData.most = most;
    m.frustumCulled = false;
    m.count = 0;
    m.visible = false;
    m.userData.treeLod = lod;
    group.add(m);
    return m;
  };
  const nearCap = lowDetail ? 1200 : 3000, midCap = lowDetail ? 4000 : 9000;
  const meshes = {
    near: templates.map((tp, s) => tp.near.map((geo, v) => perNear[s][v] ? make(geo, Math.min(perNear[s][v], nearCap), materials.near, 'near') : null)),
    mid: templates.map((tp, s) => perSpecies[s] ? make(tp.mid, Math.min(perSpecies[s], midCap), materials.mid, 'mid') : null),
    trunk: make(trunkGeo, Math.min(count, lowDetail ? 6000 : 14000), materials.trunk, 'trunk'),
    far: make(impostorGeo, count, materials.far, 'far', true),
  };
  meshes.trunk.castShadow = true;
  meshes.trunk.name = 'tree trunks';
  meshes.far.name = 'far trees';
  for (const [s, list] of meshes.near.entries()) {
    for (const mesh of list) {
      if (!mesh) continue;
      mesh.name = `${SPECIES[s].id} near`;
      mesh.castShadow = true;
      mesh.userData.leafShadow = true;
    }
  }
  const all = [...meshes.near.flat(), ...meshes.mid, meshes.trunk, meshes.far].filter(Boolean);

  const last = new THREE.Vector3(Infinity, Infinity, Infinity);
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const lastRotation = new THREE.Quaternion();
  const previousRotation = new THREE.Quaternion();
  const lastProjection = new THREE.Matrix4();
  const projectionView = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const padded = new THREE.Sphere();
  const refillDistance = 12;
  // A sphere centre can move by at most the chord of the camera rotation
  // times its distance. Keep that margin and the translation allowance until
  // the next refill. While panning, widen the margin instead of drawing 360°.
  const margin = degrees => {
    const half = THREE.MathUtils.degToRad(degrees) * .5;
    return { cos: Math.cos(half), chord: 2 * Math.sin(half) };
  };
  // For a small standalone grove, a single resident batch costs less
  // than uploading a few transforms on every turn. City views retain
  // only the padded sector, even during a continuous spin.
  const resting = margin(5);
  const panning = count <= 32 ? { cos: 0, chord: 2 } : margin(24);
  let resident = resting;
  const movingCos = Math.cos(THREE.MathUtils.degToRad(0.5) / 2);
  let culled = false;
  let turningFrames = 0;
  let steadyFrames = 0;
  let sweeping = false;
  const range = quality.treeDistance + 250;
  const rangeSq = range ** 2;
  const nearSq = (bands.near[3] + refillDistance) ** 2;
  const midInSq = Math.max(0, bands.mid[0] - refillDistance) ** 2;
  const midOutSq = (bands.mid[3] + refillDistance) ** 2;
  const farSq = Math.max(0, bands.far[0] - refillDistance) ** 2;
  let active = 0;
  // Felled or removed trees (record index into world.trees), skipped on every refill.
  const hidden = new Set();
  let hiddenDirty = false;
  // Fire damage (record index -> level 1..15), packed above the flag bits of aTree.w.
  const burns = new Map();
  let tilesBuilt = 0;
  const shown = { near: 0, mid: 0, far: 0, trunk: 0 };

  function inView(bounds) {
    padded.copy(bounds);
    padded.radius += refillDistance + resident.chord * padded.center.distanceTo(position);
    return frustum.intersectsSphere(padded);
  }

  function put(mesh, tree, matrix) {
    const i = mesh.count;
    if (i >= mesh.instanceMatrix.count && !grow(mesh)) return false;
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, tree.color);
    const a = mesh.geometry.attributes;
    a.aTreeSeason.array.set(tree.season, i * 4);
    a.aBark.array.set(tree.bark, i * 4);
    a.aTree.array.set(tree.tree, i * 4);
    if (burns.size && burns.has(tree.i)) a.aTree.array[i * 4 + 3] += 16 * burns.get(tree.i);
    if (a.aImp) a.aImp.array.set(tree.imp, i * 4);
    mesh.count = i + 1;
    return true;
  }

  const bucketDistance = (bucket, x, z) =>
    Math.hypot(Math.max(bucket.x0 - x, 0, x - bucket.x0 - TILE), Math.max(bucket.z0 - z, 0, z - bucket.z0 - TILE));

  /** Makes the records that a refill around (x, z) needs, and those `ahead` metres further on. False if not finished. */
  function prepare(x, z, deadline = Infinity, ahead = 150) {
    const missing = [], reach = range + ahead;
    for (const bucket of buckets.values()) { // every frame, and nearly all are made already or far away
      if (bucket.recs || bucket.x0 - x > reach || x - bucket.x0 - TILE > reach || bucket.z0 - z > reach || z - bucket.z0 - TILE > reach) continue;
      const distance = bucketDistance(bucket, x, z);
      if (distance <= reach) missing.push({ bucket, distance });
    }
    if (!missing.length) return true;
    missing.sort((a, b) => a.distance - b.distance);
    for (const { bucket } of missing) {
      if (performance.now() >= deadline || !makeRecords(bucket, deadline)) return false;
      tilesBuilt++;
    }
    return true;
  }

  // `recordMs` limits the time for new records, for a refill in a visible frame. After a jump the rest of the trees
  // follow in the next frames, nearest first.
  function refill(x, z, camera = null, recordMs = Infinity) {
    hiddenDirty = !prepare(x, z, performance.now() + recordMs, 0);
    resident = sweeping ? panning : resting;
    culled = !!camera;
    if (camera) frustum.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const mesh of all) mesh.count = 0;
    active = 0;
    for (const bucket of buckets.values()) {
      const d = bucketDistance(bucket, x, z);
      if (d > range) { if (bucket.recs && d > range + 600) { bucket.recs = null; tilesBuilt--; } continue; }
      if (!bucket.recs) continue;
      active++;
      if (camera && !inView(bucket.bounds)) continue;
      for (const tr of bucket.recs) {
        if (hidden.size && hidden.has(tr.i)) continue;
        const distanceSq = (tr.x - x) ** 2 + (tr.z - z) ** 2;
        if (distanceSq > rangeSq || (camera && !inView(tr.bounds))) continue;
        // Both silhouettes are drawn through each fade. The margin covers motion until the next refill.
        if (distanceSq <= nearSq) put(meshes.near[tr.s][tr.v], tr, tr.crown);
        if (distanceSq >= midInSq && distanceSq <= midOutSq) put(meshes.mid[tr.s], tr, tr.crown);
        if (distanceSq <= midOutSq) put(meshes.trunk, tr, tr.trunk);
        if (distanceSq >= farSq) put(meshes.far, tr, tr.far);
      }
    }
    shown.near = shown.mid = 0;
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, ...PER_TREE.map(n => mesh.geometry.attributes[n])]) {
        if (attribute) uploadUsed(attribute, mesh.count);
      }
    }
    for (const list of meshes.near) for (const m of list) if (m) shown.near += m.count;
    for (const m of meshes.mid) if (m) shown.mid += m.count;
    shown.far = meshes.far.count;
    shown.trunk = meshes.trunk.count;
  }

  function uploadUsed(attribute, instances) {
    if (!instances) return;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, instances * attribute.itemSize);
    attribute.needsUpdate = true;
  }

  // Season: the calendar, pulled toward winter while snow lies on the ground.
  let lastSnow = -1;
  function updateSeason() {
    const snow = weather?.uSnow?.value ?? 0;
    if (Math.abs(snow - lastSnow) > 0.01) {
      lastSnow = snow;
      applySeason(snow);
    }
    const leaf = veg.uVegSeason.value.y;
    if (canopyShadows?.uniforms?.uCanopyBare) canopyShadows.uniforms.uCanopyBare.value = 1 - leaf;
    // The WebGPU sun pass re-uploads when the array changes; do it only in clear steps.
    if (Math.abs(leaf - shadowLeaf) > 0.12 || (leaf === 0) !== (shadowLeaf === 0) || (leaf === 1) !== (shadowLeaf === 1)) {
      shadowLeaf = leaf;
      shadowPixels = null;
      shadowLeaves.needsUpdate = true;
    }
  }

  const hedges = createHedgeLeaves(group, materials.shared, quality);

  // ---------------------------------------------------------------- tree removal API
  // Keyed by record index (the n of world.trees[n * 5]); stable for the loaded world.
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < count;
  function hideTree(i) {
    if (!valid(i)) return false;
    if (!hidden.has(i)) { hidden.add(i); hiddenDirty = true; }
    return true;
  }
  function showTree(i) {
    if (!valid(i)) return false;
    dropFalling(i);
    if (hidden.delete(i)) hiddenDirty = true;
    return true;
  }
  /**
   * Fire damage, 0 (healthy) .. 1 (burnt out): leaves scorch brown and fall in proportion,
   * twigs and bark char toward black, and at 1 only bare black limbs remain. Stored in 16
   * steps; models made later by treeModel/fallTree keep it.
   */
  function setTreeBurn(i, amount) {
    if (!valid(i)) return false;
    const level = Math.round(THREE.MathUtils.clamp(Number(amount) || 0, 0, 1) * 15);
    if ((burns.get(i) ?? 0) === level) return true;
    if (level) burns.set(i, level); else burns.delete(i);
    hiddenDirty = true;
    return true;
  }
  const treeBurn = (i) => (burns.get(i) ?? 0) / 15;
  /**
   * The tree's own species model as a stand-alone Group (one-instance meshes sharing the
   * tree materials), for a caller that moves it with physics. Its origin is the trunk
   * base, or mid-height on the trunk with { origin: 'centre' }. The instanced tree is
   * hidden until showTree(i). Not added to the scene.
   */
  function treeModel(i, { origin = 'base' } = {}) {
    if (!valid(i)) return null;
    const record = makeRecord(i);
    const pivot = new THREE.Vector3(record.x, record.y + (origin === 'centre' ? record.h / 2 : 0), record.z);
    const toLocal = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    const model = new THREE.Group();
    model.name = `tree ${i}`;
    model.position.copy(pivot);
    for (const [geo, material, matrix, lod] of [
      [templates[record.s].near[record.v], materials.near, record.crown, 'near'],
      [trunkGeo, materials.trunk, record.trunk, 'trunk'],
    ]) {
      const mesh = make(geo, 1, material, lod);
      group.remove(mesh);
      mesh.name = `${SPECIES[record.s].id} ${lod}`;
      put(mesh, record, new THREE.Matrix4().multiplyMatrices(toLocal, matrix));
      mesh.visible = true;
      model.add(mesh);
    }
    model.userData = { tree: i, species: SPECIES[record.s].id, height: record.h, ground: record.y };
    hideTree(i);
    return model;
  }
  function disposeModel(model) {
    model.removeFromParent();
    for (const mesh of model.children) mesh.geometry.dispose();
  }
  // Trees falling by themselves: a pole toppling about its base, then lying propped on its crown.
  const falling = [];
  const FALLEN_LIMIT = 16;
  function dropFalling(i) {
    const k = falling.findIndex(f => f.i === i);
    if (k >= 0) disposeModel(falling.splice(k, 1)[0].model);
  }
  function fallTree(i, dir = [1, 0], { speed = 0 } = {}) {
    if (!valid(i) || falling.some(f => f.i === i)) return null;
    const dx = dir?.[0] ?? dir?.x ?? 1, dz = dir?.[1] ?? dir?.z ?? 0, len = Math.hypot(dx, dz) || 1;
    const model = treeModel(i);
    if (!model) return null;
    group.add(model);
    const h = model.userData.height;
    // Rest angle: the crown props the trunk a little off the ground.
    const rest = Math.PI / 2 - Math.min(0.25, Math.atan2(Math.max(0.6, t[i * 5 + 3] * 0.35), h));
    const fall = { i, model, h, rest, angle: 0.02 + Math.min(0.2, speed * 0.01), rate: Math.min(1.2, speed * 0.05),
      axis: new THREE.Vector3(dz / len, 0, -dx / len), settled: false };
    falling.push(fall);
    while (falling.length > FALLEN_LIMIT) disposeModel(falling.shift().model);
    return model;
  }
  let lastTime = null;
  function stepFalling(time) {
    const dt = lastTime == null ? 0 : Math.min(0.05, Math.max(0, time - lastTime));
    lastTime = time;
    for (const f of falling) {
      if (f.settled || !dt) continue;
      // Rigid pole about its base: angular acceleration 3g sin(angle) / 2h.
      f.rate += 1.5 * 9.81 / Math.max(2, f.h) * Math.sin(f.angle) * dt;
      f.angle += f.rate * dt;
      if (f.angle >= f.rest) {
        f.angle = f.rest;
        f.rate = -f.rate * 0.18;
        if (Math.abs(f.rate) < 0.08) { f.rate = 0; f.settled = true; }
      }
      f.model.quaternion.setFromAxisAngle(f.axis, f.angle);
    }
  }

  function update(camera, time, recordMs) {
    materials.shared.uTime.value = time;
    veg.uVegTime.value = time;
    updateSeason();
    if (falling.length) stepFalling(time);
    const sway = canopyShadows?.uniforms?.uCanopySway?.value;
    if (sway) {
      const wind = veg.uVegWind.value, reach = Math.min(0.5, 0.05 * wind.z * (0.6 + wind.w));
      sway.set(wind.x * reach, wind.y * reach, time * (0.9 + 0.12 * wind.z));
    }
    if (camera.isCamera) {
      camera.updateWorldMatrix(true, false);
      position.setFromMatrixPosition(camera.matrixWorld);
      rotation.setFromRotationMatrix(camera.matrixWorld);
      hedges?.update(position);
      // Allow brief head movements without switching margins or uploading.
      if (Math.abs(rotation.dot(previousRotation)) < movingCos) {
        steadyFrames = 0;
        if (++turningFrames >= 3) sweeping = true;
      } else {
        turningFrames = 0;
        if (++steadyFrames >= 6) sweeping = false;
      }
      previousRotation.copy(rotation);
      if (!hiddenDirty && culled && (sweeping || resident === resting)
        && last.distanceToSquared(position) < refillDistance ** 2
        && Math.abs(rotation.dot(lastRotation)) >= resident.cos && lastProjection.equals(camera.projectionMatrix)) return;
      lastRotation.copy(rotation);
      lastProjection.copy(camera.projectionMatrix);
    } else {
      position.copy(camera.position);
      if (!hiddenDirty && !culled && last.distanceToSquared(position) < refillDistance ** 2) return;
    }
    last.copy(position);
    refill(position.x, position.z, camera.isCamera ? camera : null, recordMs);
  }

  // worldview exposes this object as view.trees: the removal API rides along with it.
  const trees = { get length() { return count; }, hideTree, showTree, fallTree, treeModel, setTreeBurn, treeBurn,
    isHidden: (i) => hidden.has(i), speciesOf: (i) => SPECIES[kinds[i]]?.id };
  const speciesCounts = () => Object.fromEntries(SPECIES.map((sp, s) => [sp.id, perSpecies[s]]));
  return {
    group, update, refill, prepare, readPhoto, painted, material: materials.near, materials, trees, hideTree, showTree, fallTree, treeModel, setTreeBurn, treeBurn,
    setCloud: weatherSurfaceLight(materials.shared),
    setWind(wind) { setVegWind(wind?.[0] ?? wind?.x ?? 0, wind?.[1] ?? wind?.z ?? 0); },
    setSeason(value) { setVegCalendar(resolveSeason(value)); lastSnow = -1; updateSeason(); },
    speciesOf: (i) => SPECIES[kinds[i]]?.id,
    speciesCounts,
    /** Phones: the painted atlases leave main memory once the graphics chip has them. */
    releasePixels() {
      releaseTexture(leafAtlas, () => leafAtlasData());
      releaseTexture(impostor.texture, () => impostorAtlas(templates).data);
    },
    dispose() {
      pictures.forEach(leave);
      shadowLeaves.dispose();
      for (const m of Object.values(materials)) m.dispose?.();
      for (const mesh of all) mesh.geometry.dispose();
      for (const tp of templates) { tp.mid.dispose(); tp.near.forEach(g => g.dispose()); }
      trunkGeo.dispose(); impostorGeo.dispose();
      hedges?.dispose();
      for (const f of falling.splice(0)) disposeModel(f.model);
    },
    stats: () => ({
      treeTiles: active, treeTilesBuilt: tilesBuilt, treeDraws: all.reduce((n, m) => n + (m.visible ? 1 : 0), 0),
      treeNear: shown.near, treeMid: shown.mid, treeFar: shown.far, treeTrunks: shown.trunk, treeHidden: hidden.size, treeFalling: falling.length, ...hedges?.stats(),
    }),
  };
}
