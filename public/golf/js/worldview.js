// The rendered world: ground, roads, buildings, trees, water and street furniture, streamed by
// distance around the point the camera follows.
//
//   const view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl, onProgress });
//   view.update(x, z, dt)        every frame, with the point the camera follows
//   await view.ready(x, z, r)    before spawning or teleporting: buildings and trees near the point exist
//   view.terrain, view.roads, view.scenery (setPins, flags, update...), view.stats(), view.dispose()
import * as THREE from 'three';
import { buildCanopyShadows } from './canopy-shadows.js';
import { QUALITY } from './config.js';
import { createLawnBlades } from './grass.js';
import { loadScenicHeight, WorldLoadError } from './world.js';
import { createGround, rectDistance } from './tiles.js';
import { buildScenery, buildTrees } from './scenery.js';
import { buildCivicSurfaces } from './civic-surfaces.js';
import { buildRoads, makePavementGrain } from './roads.js';
import { GeoBuffer, buildBuilding, buildingMaterial, buildSigns, resolveStyle, NEAR_DISTANCE } from './houses.js';
import { planStreets, buildStreetItems } from './streetkit.js';
import { sunDirection } from './terrain.js';

function loadTexture(url, file, { srgb = false, mipmaps = true } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url + file, (t) => {
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.generateMipmaps = mipmaps;
      t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      resolve(t);
    }, undefined, () => reject(new WorldLoadError(file)));
  });
}

const CELL = 64; // near buildings are built and merged per 64 m cell (16 to a tile)
const makeCanvas = typeof document !== 'undefined' ? (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) : null;

async function loadAtlasTexture(dataUrl, world, file, options) {
  const course = world.course;
  const east = course.eastAtlas?.[file];
  const south = course.southAtlas?.[file];
  if (!east && !south) return loadTexture(dataUrl, file, options);
  const [west, eastern, southern] = await Promise.all([
    loadTexture(dataUrl, file, options),
    east ? loadTexture(dataUrl, east, options) : null,
    south ? loadTexture(dataUrl, south, options) : null,
  ]);
  const { minX, maxX, minZ, maxZ } = course.westBounds ?? world.bounds;
  const eastWidth = eastern ? Math.round(west.image.width * (world.bounds.maxX - maxX) / (maxX - minX)) : 0;
  const southHeight = southern ? Math.round(west.image.height * (world.bounds.maxZ - maxZ) / (maxZ - minZ)) : 0;
  const canvas = makeCanvas(west.image.width + eastWidth, west.image.height + southHeight);
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
  ctx.drawImage(west.image, 0, 0);
  if (eastern) ctx.drawImage(eastern.image, west.image.width, 0, eastWidth, west.image.height);
  if (southern) ctx.drawImage(southern.image, 0, west.image.height, canvas.width, southHeight);
  west.image = canvas;
  west.needsUpdate = true;
  eastern?.dispose();
  southern?.dispose();
  return west;
}

/** Roof colours sampled from the world photo, for buildings with no note. */
function roofSampler(world, image) {
  if (!image || !makeCanvas) return null;
  const b = world.bounds;
  const W = world.course.eastAtlas ? image.width : Math.min(760, image.width || 760);
  const H = Math.round(W * ((b.maxZ - b.minZ) / (b.maxX - b.minX)));
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const hex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return (bld) => {
    // Average a few pixels inside the outline.
    const xs = bld.poly.map((p) => p[0]);
    const zs = bld.poly.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    let r = 0; let g = 0; let bb = 0; let n = 0;
    for (const [ox, oz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
      const i = Math.floor(((cx + ox - b.minX) / (b.maxX - b.minX)) * W);
      const j = Math.floor(((cz + oz - b.minZ) / (b.maxZ - b.minZ)) * H);
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const k = (j * W + i) * 4;
      r += px[k]; g += px[k + 1]; bb += px[k + 2]; n++;
    }
    if (!n) return null;
    // The photo is soft and greenish at roof scale: pull toward grey and darken a little.
    r /= n; g /= n; bb /= n;
    const grey = (r + g + bb) / 3;
    const k = 0.55;
    return `#${hex((r * k + grey * (1 - k)) * 0.85)}${hex((g * k + grey * (1 - k)) * 0.83)}${hex((bb * k + grey * (1 - k)) * 0.85)}`;
  };
}

/** Merge a style override over a style (garage merged field by field). */
export function mergeStyle(base, over) {
  if (!over) return base;
  const out = { ...(base ?? {}), ...over };
  if (base?.garage || over.garage) out.garage = { ...(base?.garage ?? {}), ...(over.garage ?? {}) };
  if (base?.dormers || over.dormers) out.dormers = { ...(base?.dormers ?? {}), ...(over.dormers ?? {}) };
  return out;
}
export function mergeFit(base, over) {
  if (!over) return base ?? null;
  return { ...(base ?? {}), ...over };
}

/**
 * @param {{world, scene: THREE.Scene, renderer: THREE.WebGLRenderer, camera?: THREE.Camera, quality: object|string, dataUrl: string, onProgress?: (f: number) => void}} options
 */
export async function createWorldView({ world, scene, renderer, camera = null, quality, dataUrl, onProgress }) {
  const q = typeof quality === 'string' ? QUALITY[quality] ?? QUALITY.medium : quality ?? QUALITY.medium;
  const files = [['aerial', 'aerial.jpg', { srgb: true }], ['shade', 'shade.jpg', {}], ['m0', 'masks0.png', {}], ['m1', 'masks1.png', {}], ['m2', 'masks2.png', {}]];
  // The material map is optional. Older data and incomplete preview caches can use the aerial.
  const coverFile = world.course.groundCover;
  const coverPromise = coverFile ? loadAtlasTexture(dataUrl, world, coverFile).catch(() => null) : null;
  const edges = world.course.parkingEdges;
  const edgePromise = edges?.regions?.length ? loadTexture(dataUrl, edges.file).catch(() => null) : null;
  const finishFile = world.course.groundFinish;
  const finishPromise = finishFile ? loadAtlasTexture(dataUrl, world, finishFile).catch(() => null) : null;
  const materialUrl = new URL('./materials/', import.meta.url).href;
  const lawnPromise = loadTexture(materialUrl, 'lawn.webp', { srgb: true }).catch(() => null);
  const pavingPromise = loadTexture(materialUrl, 'paving.jpg').catch(() => null);
  const courseMaterials = world.course.golfMaterials;
  const golfPromise = courseMaterials ? loadTexture(dataUrl, courseMaterials.file) : null;
  const scenic = world.course.scenicTerrain;
  const scenicPromise = scenic ? Promise.all([
    loadScenicHeight(dataUrl, scenic.height).catch(() => null),
    loadTexture(dataUrl, scenic.photo, { srgb: true }).catch(() => null),
  ]) : null;
  let done = 0;
  const [textures, cover, scenicAssets, finish, lawn, paving, edgeMap, golf] = await Promise.all([
    Promise.all(files.map(([, file, opts]) => loadAtlasTexture(dataUrl, world, file, opts).then((t) => { onProgress?.(++done / (files.length + 1)); return t; }))),
    coverPromise,
    scenicPromise, finishPromise, lawnPromise, pavingPromise, edgePromise,
    golfPromise,
  ]);
  const tex = Object.fromEntries(files.map(([name], i) => [name, textures[i]]));
  if (cover) { tex.cover = cover; textures.push(cover); }
  if (finish) { tex.finish = finish; textures.push(finish); }
  if (edgeMap) { tex.edgeMap = edgeMap; textures.push(edgeMap); }
  if (golf) { tex.golf = { mask: golf, bounds: courseMaterials }; textures.push(golf); }
  if (scenicAssets) {
    const [heightAt, photo] = scenicAssets;
    tex.scenic = { bounds: scenic, heightAt, photo };
    if (photo) textures.push(photo);
  }
  const anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
  tex.aerial.anisotropy = Math.min(8, anisotropy);
  tex.pavementGrain = paving ?? makePavementGrain(anisotropy);
  tex.lawn = lawn;
  for (const texture of [tex.pavementGrain, lawn]) {
    if (!texture) continue;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, anisotropy);
    textures.push(texture);
  }
  const td = q.terrainDetail ?? 1;
  const lowEnd = td < 0.8;
  tex.canopyShadows = buildCanopyShadows(world, sunDirection(), td, renderer?.capabilities?.maxTextureSize);
  if (tex.canopyShadows) textures.push(tex.canopyShadows.texture);

  // Ground, roads, sky, water, course furniture.
  const terrain = createGround(world, tex, q, { dataUrl, renderer });
  const grass = q.grass ? createLawnBlades(world, tex) : null;
  if (grass) terrain.group.add(grass.mesh);
  const roads = buildRoads(world, tex);
  const base = buildScenery(world, tex, q, { trees: false, buildings: false });
  const trees = buildTrees(world, q, tex.canopyShadows);
  const civic = buildCivicSurfaces(world);
  base.group.add(trees.group, civic);
  onProgress?.(1);

  const course = world.course;
  const grid = terrain.grid;
  const ground = (x, z) => world.heightAt(x, z);
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const sampleScenic = tex.scenic?.heightAt;
  const scenicBuildings = new Set(course.scenicBuildings ?? []);
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;
  const scenicGround = (x, z) => {
    const pad = Math.max(minX - x, x - maxX, (minZ - z) * width / depth, (z - maxZ) * width / depth);
    if (pad <= 0 || !sampleScenic) return ground(x, z);
    // Match the terrain apron's transition from the playable DEM to the scenic DEM.
    const edgeX = midX + (x - midX) / (1 + 2 * pad / width);
    const edgeZ = midZ + (z - midZ) / (1 + 2 * pad / depth);
    const shift = ground(edgeX, edgeZ) - sampleScenic(edgeX, edgeZ) - 0.18;
    return sampleScenic(x, z) + shift * (1 - THREE.MathUtils.smoothstep(pad, 0, 35));
  };
  const roofColourAt = roofSampler(world, tex.aerial.image);
  const nearMat = buildingMaterial(null, tex.canopyShadows);
  const streetMat = buildingMaterial({ shade: tex.shade, grain: tex.pavementGrain, finish, bounds: world.bounds }, tex.canopyShadows);
  const group = new THREE.Group();
  group.name = 'buildings';
  const kitGroup = new THREE.Group();
  kitGroup.name = 'street';

  // ---------- buckets ----------
  const tileKey = (x, z) => {
    const c = Math.floor((x - grid.x0) / grid.size);
    const r = Math.floor((z - grid.z0) / grid.size);
    if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return null;
    return `${c},${r}`;
  };
  const btiles = new Map();
  const cells = new Map();
  const where = new Map(); // building id -> cell
  const byId = new Map();
  for (const b of [...(course.buildings ?? []), ...scenicBuildings]) {
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    // Buildings along the apron share the last playable tile's streaming budget.
    const scenicOnly = scenicBuildings.has(b);
    const tileX = scenicOnly ? THREE.MathUtils.clamp(cx, minX, maxX - 0.01) : cx;
    const tileZ = scenicOnly ? THREE.MathUtils.clamp(cz, minZ, maxZ - 0.01) : cz;
    const tk = tileKey(tileX, tileZ);
    if (!tk || byId.has(b.id)) continue;
    const [col, row] = tk.split(',').map(Number);
    const tx0 = grid.x0 + col * grid.size;
    const tz0 = grid.z0 + row * grid.size;
    const ci = Math.min(3, Math.floor((tileX - tx0) / CELL)) + 4 * Math.min(3, Math.floor((tileZ - tz0) / CELL));
    if (!btiles.has(tk)) btiles.set(tk, { key: tk, x0: tx0, z0: tz0, x1: tx0 + grid.size, z1: tz0 + grid.size, ids: [], far: null, material: null, hide: 0, kit: null, kitSigns: null, farDirty: false });
    const bt = btiles.get(tk);
    bt.ids.push(b.id);
    const ck = `${tk},${ci}`;
    if (!cells.has(ck)) {
      const x0 = tx0 + (ci % 4) * CELL;
      const z0 = tz0 + Math.floor(ci / 4) * CELL;
      cells.set(ck, { key: ck, tile: bt, ci, x0, z0, x1: x0 + CELL, z1: z0 + CELL, ids: [], parts: new Map(), mesh: null, signs: null, shown: false });
    }
    // A building's cell is the one holding its centre; its outline can reach into the next cell.
    const cell = cells.get(ck);
    cell.ids.push(b.id);
    cell.x0 = Math.min(cell.x0, Math.min(...xs)); cell.x1 = Math.max(cell.x1, Math.max(...xs));
    cell.z0 = Math.min(cell.z0, Math.min(...zs)); cell.z1 = Math.max(cell.z1, Math.max(...zs));
    where.set(b.id, cell);
    byId.set(b.id, b);
  }
  // Every tile gets a record for its street furniture, buildings or not.
  for (const t of terrain.tiles) {
    const tk = `${t.col},${t.row}`;
    if (!btiles.has(tk)) btiles.set(tk, { key: tk, x0: t.x0, z0: t.z0, x1: t.x0 + grid.size, z1: t.z0 + grid.size, ids: [], far: null, material: null, hide: 0, kit: null, kitSigns: null, farDirty: false });
  }
  const streetItems = planStreets(world, tileKey);

  // ---------- builders ----------
  const overrides = new Map(); // id -> {style, fit} from setBuilding
  const styleCache = new Map();
  const optsFor = (b, lod) => {
    const over = overrides.get(b.id);
    let style = styleCache.get(b.id);
    if (!style || over) {
      style = resolveStyle(b, mergeStyle(b.style, over?.style), { roofColourAt });
      if (!over) styleCache.set(b.id, style);
    }
    return { ground: scenicBuildings.has(b) ? scenicGround : ground, lod, style, fit: mergeFit(b.fit, over?.fit) };
  };
  let buildMs = 0;
  function buildPart(id) {
    const b = byId.get(id);
    const buf = new GeoBuffer();
    const r = buildBuilding(buf, b, optsFor(b, 'near'));
    buf.signs = r.signs;
    buf.result = r;
    return buf;
  }
  function assembleCell(cell) {
    const list = cell.ids.map((id) => cell.parts.get(id)).filter(Boolean);
    const merged = GeoBuffer.merge(list);
    if (cell.mesh) { group.remove(cell.mesh); cell.mesh.geometry.dispose(); }
    if (cell.signs) { group.remove(cell.signs); cell.signs.geometry.dispose(); cell.signs.material.map?.dispose(); cell.signs.material.dispose(); }
    cell.mesh = null;
    cell.signs = null;
    if (merged.idx.length) {
      cell.mesh = new THREE.Mesh(merged.toGeometry(), nearMat);
      cell.mesh.name = `buildings near ${cell.key}`;
      cell.mesh.visible = cell.shown;
      group.add(cell.mesh);
    }
    const signs = list.flatMap((p) => p.signs ?? []);
    if (signs.length) {
      cell.signs = buildSigns(signs, makeCanvas);
      if (cell.signs) { cell.signs.visible = cell.shown; group.add(cell.signs); }
    }
  }
  function buildCell(cell, deadline = Infinity) {
    const t0 = performance.now();
    for (const id of cell.ids) {
      if (cell.parts.has(id)) continue;
      cell.parts.set(id, buildPart(id));
      const now = performance.now();
      if (now >= deadline) {
        buildMs += now - t0;
        return false;
      }
    }
    assembleCell(cell);
    cell.built = true;
    buildMs += performance.now() - t0;
  }
  function showCell(cell, visible) {
    if (cell.shown === visible) return;
    cell.shown = visible;
    if (cell.mesh) cell.mesh.visible = visible;
    if (cell.signs) cell.signs.visible = visible;
    const tile = cell.tile;
    const bit = 1 << cell.ci;
    tile.hide = visible ? tile.hide | bit : tile.hide & ~bit;
    if (tile.material) tile.material.uniforms.uHide.value = tile.hide;
  }
  function releaseCell(cell) {
    if (cell.mesh) { group.remove(cell.mesh); cell.mesh.geometry.dispose(); cell.mesh = null; }
    if (cell.signs) { group.remove(cell.signs); cell.signs.geometry.dispose(); cell.signs.material.map?.dispose(); cell.signs.material.dispose(); cell.signs = null; }
    cell.parts.clear();
    cell.built = false;
    cell.shown = false;
  }
  function buildFar(bt, deadline) {
    const t0 = performance.now();
    // A dense tile can take several frames. Keep its current mesh until the replacement is complete.
    const work = bt.farWork ??= { buffer: new GeoBuffer(), index: 0 };
    const buf = work.buffer;
    while (work.index < bt.ids.length) {
      const id = bt.ids[work.index];
      const b = byId.get(id);
      buf.cellId = where.get(id).ci;
      buildBuilding(buf, b, optsFor(b, 'far'));
      work.index++;
      const now = performance.now();
      if (now >= deadline) {
        buildMs += now - t0;
        return false;
      }
    }
    if (bt.far) { group.remove(bt.far); bt.far.geometry.dispose(); }
    bt.far = null;
    if (buf.idx.length) {
      if (!bt.material) { bt.material = buildingMaterial(null, tex.canopyShadows); bt.material.uniforms.uHide.value = bt.hide; }
      bt.far = new THREE.Mesh(buf.toGeometry(), bt.material);
      bt.far.name = `buildings far ${bt.key}`;
      group.add(bt.far);
    }
    bt.farBuilt = true;
    bt.farDirty = false;
    bt.farWork = null;
    buildMs += performance.now() - t0;
  }
  function buildKit(bt) {
    const buf = new GeoBuffer();
    const signs = buildStreetItems(buf, world, streetItems.get(bt.key) ?? []);
    if (buf.idx.length) {
      bt.kit = new THREE.Mesh(buf.toGeometry(), streetMat);
      bt.kit.name = `street ${bt.key}`;
      kitGroup.add(bt.kit);
    }
    if (signs.length) {
      bt.kitSigns = buildSigns(signs, makeCanvas);
      if (bt.kitSigns) kitGroup.add(bt.kitSigns);
    }
    bt.kitBuilt = true;
  }
  function releaseKit(bt) {
    if (bt.kit) { kitGroup.remove(bt.kit); bt.kit.geometry.dispose(); bt.kit = null; }
    if (bt.kitSigns) { kitGroup.remove(bt.kitSigns); bt.kitSigns.geometry.dispose(); bt.kitSigns.material.map?.dispose(); bt.kitSigns.material.dispose(); bt.kitSigns = null; }
    bt.kitBuilt = false;
  }

  // ---------- streaming ----------
  const nearIn = NEAR_DISTANCE;
  const nearOut = NEAR_DISTANCE + 40;
  const nearRelease = NEAR_DISTANCE + 160;
  const farRange = lowEnd ? 1100 : td > 1.2 ? 2400 : 1700;
  const kitRange = lowEnd ? 320 : 480;
  const kitRelease = kitRange + 200;
  let pending = 0;
  let last = null;
  function stream(x, z, budgetMs) {
    const jobs = [];
    for (const bt of btiles.values()) {
      const d = rectDistance(x, z, bt.x0, bt.z0, bt.x1, bt.z1);
      if (bt.ids.length) {
        if (d < farRange && (!bt.farBuilt || bt.farDirty)) jobs.push([d + 300, deadline => buildFar(bt, deadline)]);
        if (d >= farRange) bt.farWork = null;
        if (bt.far) bt.far.visible = d < farRange;
        if (d > farRange + 400 && bt.farBuilt) { if (bt.far) { group.remove(bt.far); bt.far.geometry.dispose(); bt.far = null; } bt.farBuilt = false; }
      }
      if (d < kitRange && !bt.kitBuilt) jobs.push([d + 60, () => buildKit(bt)]);
      else if (d > kitRelease && bt.kitBuilt) releaseKit(bt);
    }
    for (const cell of cells.values()) {
      const d = rectDistance(x, z, cell.x0, cell.z0, cell.x1, cell.z1);
      if (d < nearIn && !cell.built) {
        jobs.push([d, deadline => {
          if (buildCell(cell, deadline) === false) return false;
          // The final job can finish while the player stands still. Switch both LODs immediately.
          showCell(cell, true);
        }]);
      } else {
        if (cell.built) showCell(cell, d < (cell.shown ? nearOut : nearIn));
        if (d > nearRelease && cell.parts.size) releaseCell(cell);
      }
    }
    jobs.sort((a, b) => a[0] - b[0]);
    const deadline = performance.now() + budgetMs;
    let n = 0;
    for (const [, job] of jobs) {
      if (n > 0 && performance.now() >= deadline) break;
      if (job(deadline) === false) break;
      n++;
    }
    pending = jobs.length - n;
    return pending;
  }

  // ---------- the scenery object the golf controller expects ----------
  const sceneryGroup = new THREE.Group();
  sceneryGroup.add(base.group);
  const probe = { position: new THREE.Vector3(), far: 7000 };
  let time = 0;
  const scenery = {
    group: sceneryGroup,
    setPins: base.setPins,
    setWind: base.setWind,
    splash: base.splash,
    flags: base.flags,
    trees: trees.trees,
    update(dt, camera, t) { base.update(dt, camera ?? probe, t ?? time); trees.update(camera ?? probe, t ?? time); },
  };

  scene.add(terrain.group, roads.group, sceneryGroup, group, kitGroup);

  function update(x, z, dt = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    time += dt;
    const grade = world.heightAt(x, z);
    probe.position.set(x, grade + 2, z);
    grass?.update(x, z, camera ? camera.position.y - grade : 2);
    terrain.update(x, z, dt, lowEnd ? 4 : 6);
    // Re-plan buildings when the point has moved a little or work is waiting.
    if (!last || pending > 0 || Math.hypot(x - last[0], z - last[1]) > 4) {
      stream(x, z, lowEnd ? 5 : 8);
      last = [x, z];
    }
    base.update(dt, probe, time);
    trees.update(camera ?? probe, time);
  }

  function ready(x, z, radius = 250) {
    return new Promise((resolve) => {
      terrain.prepare(x, z, Math.min(radius, 300));
      trees.refill(x, z);
      const step = () => {
        // Build everything wanted within the radius, in slices so the page stays responsive.
        const left = stream(x, z, 40);
        if (left > 0) { setTimeout(step, 0); return; }
        last = [x, z];
        resolve();
      };
      step();
    });
  }

  // ---------- matcher hooks: one building at a time ----------
  function setBuilding(id, { style, fit } = {}) {
    const b = byId.get(id);
    if (!b) return { error: `no building ${id}` };
    const t0 = performance.now();
    const prev = overrides.get(id) ?? {};
    overrides.set(id, { style: style !== undefined ? style : prev.style, fit: fit !== undefined ? fit : prev.fit });
    styleCache.delete(id);
    const cell = where.get(id);
    const part = buildPart(id);
    cell.parts.set(id, part);
    if (cell.built) assembleCell(cell);
    else buildCell(cell);
    cell.tile.farDirty = true;
    cell.tile.farWork = null;
    return { triangles: part.result.triangles, warnings: part.result.warnings, ms: +(performance.now() - t0).toFixed(2), style: part.result.style };
  }
  function clearBuilding(id) { overrides.delete(id); return setBuilding(id, {}); }
  function buildingInfo(id) {
    const b = byId.get(id);
    if (!b) return null;
    const opts = optsFor(b, 'near');
    const buf = new GeoBuffer();
    const r = buildBuilding(buf, b, opts);
    return {
      id: b.id, kind: b.kind, name: b.name, poly: b.poly, height: b.height, ridge: b.ridge, roof: b.roof, door: b.door, front: b.front ?? null,
      roofParts: b.roofParts ?? null, style: opts.style, fit: opts.fit, floor: r.floor, builtEave: r.eave, builtRidge: r.ridge, bounds: r.bounds, faces: r.faces, triangles: r.triangles, warnings: r.warnings, override: overrides.get(id) ?? null,
    };
  }

  function stats() {
    const r = renderer?.info?.render ?? {};
    const g = terrain.stats();
    let nearCells = 0;
    let farTiles = 0;
    let kits = 0;
    for (const c of cells.values()) if (c.shown) nearCells++;
    for (const bt of btiles.values()) { if (bt.far?.visible) farTiles++; if (bt.kitBuilt) kits++; }
    return {
      drawCalls: r.calls ?? 0, triangles: r.triangles ?? 0, tilesLoaded: g.tilesLoaded, texturesLoaded: textures.length + g.tilesLoaded,
      tilesLoading: g.tilesLoading, nearCells, farTiles, streetTiles: kits, pending, buildMs: +buildMs.toFixed(1), ...trees.stats(),
    };
  }

  function dispose() {
    scene.remove(terrain.group, roads.group, sceneryGroup, group, kitGroup);
    if (grass) { terrain.group.remove(grass.mesh); grass.dispose(); }
    terrain.dispose();
    for (const c of cells.values()) releaseCell(c);
    for (const bt of btiles.values()) {
      bt.farWork = null;
      if (bt.far) bt.far.geometry.dispose();
      bt.material?.dispose();
      releaseKit(bt);
    }
    nearMat.dispose();
    streetMat.dispose();
    roads.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    sceneryGroup.traverse((o) => { o.geometry?.dispose(); });
    base.disposeFurniture();
    base.water.dispose();
    civic.traverse((o) => o.material?.dispose());
    trees.dispose();
    for (const t of textures) t.dispose();
  }

  return {
    terrain, roads, scenery, textures: tex, update, ready, stats, dispose,
    // Extras for tools and the dev page.
    busy: () => pending > 0 || terrain.photosPending(probe.position.x, probe.position.z, 300),
    setBuilding, clearBuilding, buildingInfo, buildings: byId,
  };
}
