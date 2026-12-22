// Streamed ground: 256 m tiles (course.tiles), each in 2 x 2 chunks whose grid step follows the
// distance to the camera. A tile shows the 2 m world photo until its own 0.3 m photo has loaded.
import * as THREE from 'three';
import { addBatch, batchCityMesh } from './city-batches.js';
import { neighborhoodGround } from './lawn-profiles.js';
import { chilliBayCutout } from './aquatic-park.js';
import { createTerrainApron, groundUniforms, groundMaterial, groundNormals, SCENIC_EDGE_WIDTH } from './terrain.js';
import { photoTiles, tileGrid } from './tile-layout.js';
import { outerWaterBed } from './land-water.js';
import { createFarLand } from './far-land.js';

export { tileGrid };

/** Distance from a point to an axis-aligned rectangle (0 inside). */
export function rectDistance(x, z, x0, z0, x1, z1) {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.sqrt(dx * dx + dz * dz);
}

// Nearly everything opaque stands on or over the ground, and the ground has one of the dearest shaders. Drawn after
// the rest (the sky, 1000, still follows) its covered pixels fail the depth test and are never shaded. Tile-based
// chips sort that out by themselves, but not under shaders that may discard: roads, leaves and grass.
export const GROUND_ORDER = 900;

// Prepare the other nearby ground programs on the first city render.
// The pool cutout, detailed parking edges and mown lawns each use different
// shaders. Turning to their tiles for the first time could stall for 200 ms.
// Reuse the tile materials and geometry. No photos or extra meshes are drawn.
export function prepareGroundPrograms(scene, tiles) {
  const batch = groundProgramBatch(tiles);
  if (!batch.children.length) return;
  // Program keys include the active render target and light counts.
  // Compiling before the first frame would include inactive vehicle lights
  // and the wrong colour space. Restore any existing handler immediately.
  const previous = scene.onAfterRender;
  scene.onAfterRender = function(renderer, world, camera, ...args) {
    scene.onAfterRender = previous;
    previous.call(this, renderer, world, camera, ...args);
    renderer.compile(batch, camera, scene);
  };
}

/** One mesh per distinct ground program among the shown tiles, for compiling ahead of their first draw. */
export function groundProgramBatch(tiles) {
  const seen = new Set(), batch = new THREE.Group();
  for (const tile of tiles) {
    if (tile.mode === 'hidden') continue;
    const key = JSON.stringify(tile.material.defines);
    if (seen.has(key)) continue;
    seen.add(key);
    batch.add(new THREE.Mesh(tile.far.geometry, tile.material));
  }
  return batch;
}

// Keep the skirts beside the patch that owns them. A camera looking
// across a field only needs a slice of this grid, even on steep slopes.
// The layout (including patch boundaries) is shared by same-size grids.
function gridIndices(nx, nz, count) {
  const Index = count > 65535 ? Uint32Array : Uint16Array;
  const idx = new Index(6 * ((nx - 1) * (nz - 1) + 2 * (nx + nz - 2)));
  const ends = [];
  let cursor = 0;
  const edge = (a, b, k) => {
    idx[cursor++] = a; idx[cursor++] = b; idx[cursor++] = k;
    idx[cursor++] = b; idx[cursor++] = k + 1; idx[cursor++] = k;
  };
  const top = nx * nz, bottom = top + nx, left = bottom + nx, right = left + nz;
  const patch = Math.max(16, Math.ceil(Math.max(nx - 1, nz - 1) / 8));
  for (let row = 0; row < nz - 1; row += patch) {
    const j1 = Math.min(nz - 1, row + patch);
    for (let col = 0; col < nx - 1; col += patch) {
      const i1 = Math.min(nx - 1, col + patch);
      for (let j = row; j < j1; j++) for (let i = col; i < i1; i++) {
        const a = j * nx + i;
        idx[cursor++] = a; idx[cursor++] = a + nx; idx[cursor++] = a + 1;
        idx[cursor++] = a + 1; idx[cursor++] = a + nx; idx[cursor++] = a + nx + 1;
      }
      if (row === 0) for (let i = col; i < i1; i++) edge(i, i + 1, top + i);
      if (j1 === nz - 1) for (let i = col; i < i1; i++) edge(top - nx + i, top - nx + i + 1, bottom + i);
      if (col === 0) for (let j = row; j < j1; j++) edge(j * nx, (j + 1) * nx, left + j);
      if (i1 === nx - 1) for (let j = row; j < j1; j++) edge((j + 1) * nx - 1, (j + 2) * nx - 1, right + j);
      ends.push(cursor);
    }
  }
  return { idx, ends };
}

/** A grid of ground over a rectangle with skirts hiding cracks against coarser neighbours. */
export function gridGeometry(world, x0, z0, x1, z1, step, yard, topology, batches) {
  const axis = (a, b) => {
    const out = [];
    for (let v = a; v < b - step * 0.25; v += step) out.push(v);
    out.push(b);
    return out;
  };
  const xs = axis(x0, x1);
  const zs = axis(z0, z1);
  const nx = xs.length;
  const nz = zs.length;
  const count = nx * nz + 2 * (nx + nz);
  const pos = new Float32Array(count * 3);
  const profiles = new Uint8Array(count*2);
  let k = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const z of zs) for (const x of xs) {
    const y = (world.terrainHeightAt ?? world.heightAt).call(world, x, z);
    if (yard && step <= 4) yard(x,z,profiles,k/3*2);
    pos[k++] = x; pos[k++] = y; pos[k++] = z;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  // Neighbouring tiles at the same detail level have identical triangles.
  // Share the immutable CPU index array, but keep distinct BufferAttributes so
  // retiring one tile doesn't invalidate another tile's WebGL buffer.
  const key = nx + ',' + nz;
  let layout = topology?.get(key);
  if (!layout) {
    layout = gridIndices(nx, nz, count);
    topology?.set(key, layout);
  }
  const { idx, ends } = layout;
  if (batches && ends.length > 1) for (const end of ends) addBatch(batches, end);
  const drop = 1.5 + step * 0.5;
  const skirt = (first, stride, length) => {
    for (let i = 0, v = first; i < length; i++, v += stride) {
      pos[k++] = pos[v * 3]; pos[k++] = pos[v * 3 + 1] - drop; pos[k++] = pos[v * 3 + 2];
    }
  };
  skirt(0, 1, nx);
  skirt((nz - 1) * nx, 1, nx);
  skirt(0, nx, nz);
  skirt(nx - 1, nx, nz);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('yardProfile', new THREE.BufferAttribute(profiles, 2, true));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (minY + maxY) / 2, (z0 + z1) / 2), Math.hypot((x1 - x0) / 2, (z1 - z0) / 2, (maxY - minY) / 2 + 3));
  return geo;
}

/**
 * @param {import('./world.js').World} world
 * @param {{aerial, shade, m0, m1, m2}} tex
 * @param {object} quality a QUALITY entry
 * @param {{dataUrl: string, renderer?: THREE.WebGLRenderer, maxLoads?: number, normals?: object}} opts
 */
export function createGround(world, tex, quality, { dataUrl, renderer, maxLoads = 6, normals = groundNormals(world) } = {}) {
  const course = world.course;
  const grid = tileGrid(course);
  const yards = neighborhoodGround(world, { roadUnderlay: true });
  const topology = new Map();
  const { bounds, inner } = course;
  const td = quality.terrainDetail ?? 1;
  const lowEnd = td < 0.8;
  const near = 100 * td;
  const mid = 230 * td;
  const chunkRange = lowEnd ? 360 : 500;
  const farRange = lowEnd ? 1100 : td > 1.2 ? 1750 : 1400;
  const loadRange = lowEnd ? 340 : td > 1.2 ? 580 : 480;
  const releaseRange = loadRange + 160;
  const uniforms = groundUniforms(world, tex, normals);
  const basinCutout = chilliBayCutout(course);
  const group = new THREE.Group();
  group.name = 'ground';
  group.matrixAutoUpdate = false;
  const anis = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 1);
  const { outerWest: west, outerEast: east } = grid;
  const sceneryHeight = tex.scenic?.heightAt;
  const outerBed = outerWaterBed(world);
  const sideScenery = {
    heightAt(x, z) {
      const band = east && x >= east.seam ? east : west && x <= west.seam ? west : null;
      if (!band || !sceneryHeight) return world.heightAt(x, z);
      const edgeZ = THREE.MathUtils.clamp(z, band.minZ, band.maxZ);
      const across = Math.abs(x - band.seam);
      const along = Math.abs(edgeZ - z);
      const [edgeX, edgeDepth] = across < along ? [band.seam, z] : [x, edgeZ];
      const anchor = world.terrainHeightAt(edgeX, edgeDepth) - sceneryHeight(edgeX, edgeDepth);
      const fade = 1 - THREE.MathUtils.smoothstep(Math.min(across, along), 0, 32);
      return Math.min(sceneryHeight(x, z) + anchor * fade - 0.04, outerBed(x, z));
    },
  };

  const tiles = [];
  const outer = []; // land beyond the playable map: drawn by far-land.js alone
  function addTile({ col, row, x0, z0, x1, z1, photoX, photoZ = z0, path, scenic }) {
    if (x1 <= x0 || z1 <= z0) return;
    if (scenic) { outer.push({ x0, z0, x1, z1, scenic }); return; }
    const isInner = x1 > inner.minX && x0 < inner.maxX && z1 > inner.minZ && z0 < inner.maxZ;
    const hasBasins = basinCutout && x1 > basinCutout.minX && x0 < basinCutout.maxX
      && z1 > basinCutout.minZ && z0 < basinCutout.maxZ;
    const parkingEdges = (course.parkingEdges?.regions ?? []).filter(({ bounds: [x, z, width, depth] }) =>
      x1 > x && x0 < x + width && z1 > z && z0 < z + depth);
    const golf = course.golfMaterials;
    const golfMaterials = golf && x1 > golf.minX && x0 < golf.maxX && z1 > golf.minZ && z0 < golf.maxZ;
    const mownLawns = (course.mownLawns ?? []).filter(({ bounds: [left, top, right, bottom] }) =>
      x1 > left && x0 < right && z1 > top && z0 < bottom);
    const scenicDepth = east && x0 >= east.seam ? [east.minZ, east.maxZ] : null;
    const scenicBlend = x0 < bounds.minX + SCENIC_EDGE_WIDTH || x1 > bounds.maxX - SCENIC_EDGE_WIDTH
      || z0 < bounds.minZ + SCENIC_EDGE_WIDTH || z1 > bounds.maxZ - SCENIC_EDGE_WIDTH
      || (scenicDepth && (z0 < scenicDepth[0] + SCENIC_EDGE_WIDTH || z1 > scenicDepth[1] - SCENIC_EDGE_WIDTH));
    const material = groundMaterial(uniforms, {
      outer: !isInner, basinCutout: hasBasins ? basinCutout : null, parkingEdges, golfMaterials: !!golfMaterials, mownLawns,
      scenicBlend, scenicDepth,
    });
    material.uniforms.uTile.value.set(photoX, photoZ, grid.size, grid.size);
    material.uniforms.uTileBounds.value.set(x0, z0, x1, z1);
    const half = grid.size / 2;
    const chunks = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const cx0 = Math.max(x0, photoX + i * half);
      const cz0 = z0 + j * half;
      const cx1 = Math.min(photoX + (i + 1) * half, x1);
      const cz1 = Math.min(cz0 + half, z1);
      if (cx1 <= cx0 || cz1 <= cz0) continue;
      const fine = cx1 > inner.minX && cx0 < inner.maxX && cz1 > inner.minZ && cz0 < inner.maxZ;
      chunks.push({ x0: cx0, z0: cz0, x1: cx1, z1: cz1, steps: fine ? [1, 2, 4, 8] : [2, 4, 8, 16], meshes: [null, null, null, null], shown: -1, next: -1 });
    }
    tiles.push({ col, row, x0, z0, x1, z1, path, material, chunks, far: null, tex: null, state: 'none', fade: 0, mode: 'hidden' });
  }
  for (const tile of photoTiles(course, grid, true)) addTile(tile);
  const dist = (t, x, z) => rectDistance(x, z, t.x0, t.z0, t.x1, t.z1);

  function chunkMesh(t, c, level) {
    if (!c.meshes[level]) {
      const batches = [];
      const m = new THREE.Mesh(gridGeometry(world, c.x0, c.z0, c.x1, c.z1, c.steps[level], yards, topology, batches), t.material);
      if (batches.length) batchCityMesh(m, batches);
      m.visible = false;
      m.matrixAutoUpdate = false;
      m.name = `ground ${t.col},${t.row}`;
      m.renderOrder = GROUND_ORDER;
      c.meshes[level] = m;
      group.add(m);
    }
    return c.meshes[level];
  }
  function farMesh(t) {
    if (!t.far) {
      t.far = new THREE.Mesh(gridGeometry(world, t.x0, t.z0, t.x1, t.z1, lowEnd ? 32 : 16, null, topology), t.material);
      t.far.visible = false;
      t.far.matrixAutoUpdate = false;
      t.far.renderOrder = GROUND_ORDER;
      group.add(t.far);
    }
    return t.far;
  }
  for (const t of tiles) farMesh(t);

  const apron = createTerrainApron(world, uniforms, tex.scenic);
  apron.traverse(o => { o.renderOrder = GROUND_ORDER; });
  const farLand = outer.length ? createFarLand(world, apron, uniforms, {
    tiles: [...tiles, ...outer], tileRange: farRange, treeRange: quality.treeDistance + 235, photo: !!tex.scenic?.photo,
    heightAt: (x, z, scenic) => scenic ? sideScenery.heightAt(x, z) : (world.terrainHeightAt ?? world.heightAt).call(world, x, z),
  }) : null;
  group.add(apron);

  // ---------- tile photos ----------
  let loading = 0;
  let loaded = 0;
  let played = 0; // seconds of drawn frames
  const loader = new THREE.TextureLoader();
  function requestPhoto(t) {
    if (!t.path || t.state !== 'none' || loading >= maxLoads) return;
    t.state = 'loading';
    loading++;
    const url = dataUrl + t.path.replace('{col}', t.col).replace('{row}', t.row);
    loader.load(url, (texture) => {
      loading--;
      if (t.state !== 'loading') { texture.dispose(); return; }
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = anis;
      // Phones keep the photo on the graphics card only; reloadPhotos() asks for it again if that is lost.
      if (world.course.phone) texture.onUpdate = () => { texture.onUpdate = null; texture.image = null; };
      t.tex = texture;
      t.material.uniforms.tTile.value = texture;
      t.state = 'loaded';
      t.fade = 0;
      loaded++;
    }, undefined, () => { loading--; t.state = 'failed'; });
  }
  function releasePhoto(t) {
    if (t.state === 'loaded') { t.tex.dispose(); loaded--; }
    t.tex = null;
    t.material.uniforms.tTile.value = null;
    t.material.uniforms.uHasTile.value = 0;
    if (t.state !== 'failed') t.state = 'none';
  }

  /** After a lost graphics context, on phones: the overview shows until the photos are here again. */
  function reloadPhotos() {
    if (world.course.phone) for (const t of tiles) if (t.state === 'loaded') releasePhoto(t);
  }

  // ---------- per-frame ----------
  const queue = [];
  const want = [];
  let nextChunk = 0;

  function showTile(t, mode) {
    if (mode === t.mode && mode !== 'chunks') return;
    t.mode = mode;
    t.far.visible = mode === 'far';
    for (const c of t.chunks) {
      const show = mode === 'chunks' ? c.next : -1;
      if (c.shown === show) continue;
      if (c.shown >= 0) c.meshes[c.shown].visible = false;
      if (show >= 0) c.meshes[show].visible = true;
      c.shown = show;
    }
  }

  // `up`: the viewer's height above the street, so grids coarsen with true distance from the air.
  function update(x, z, dt = 0, radius = Infinity, up = 0) {
    queue.length = 0;
    nextChunk = 0;
    want.length = 0;
    farLand?.view(x, z);
    played += dt;
    // On a phone's connection only the photos around the player are worth waiting for; the others follow once the city shows.
    const photoRange = world.course.phone && played < 0.3 ? 60 : loadRange;
    for (const t of tiles) {
      const d = dist(t, x, z);
      if (d > farRange) {
        showTile(t, 'hidden');
      } else if (Math.hypot(d, up) > chunkRange) {
        showTile(t, 'far');
      } else {
        let tileReady = true;
        for (const c of t.chunks) {
          const distance = rectDistance(x, z, c.x0, c.z0, c.x1, c.z1);
          const seen = Math.hypot(distance, up);
          const level = seen < near ? 0 : seen < mid ? 1 : seen < chunkRange ? 2 : 3;
          if (!c.meshes[level] && distance <= radius) queue.push({ t, c, level, distance });
          // Keep the tile's far mesh until every chunk has a cached mesh.
          let show = level;
          if (!c.meshes[show]) {
            show = -1;
            for (let l = level + 1; l < 4 && show < 0; l++) if (c.meshes[l]) show = l;
            for (let l = level - 1; l >= 0 && show < 0; l--) if (c.meshes[l]) show = l;
          }
          c.next = show;
          if (show < 0) tileReady = false;
          // Keep a fine mesh if it is still displayed or is the only fallback.
          for (let l = 0; l < level - 1; l++) {
            if (l === show || l === c.shown || !c.meshes[l]) continue;
            c.meshes[l].geometry.dispose();
            group.remove(c.meshes[l]);
            c.meshes[l] = null;
          }
        }
        showTile(t, tileReady ? 'chunks' : 'far');
      }
      if (d < photoRange && t.path && t.state === 'none') {
        t.priority = d;
        want.push(t);
      }
      else if (d > releaseRange && (t.state === 'loaded' || t.state === 'loading')) releasePhoto(t);
      if (t.state === 'loaded' && t.fade < 1) {
        t.fade = Math.min(1, t.fade + Math.max(dt, 1 / 60) * 2.5);
        t.material.uniforms.uHasTile.value = t.fade;
      }
    }
    if (want.length && loading < maxLoads) {
      want.sort((a, b) => a.priority - b.priority);
      for (const t of want) {
        requestPhoto(t);
        if (loading >= maxLoads) break;
      }
    }
    queue.sort((a, b) => a.distance - b.distance);
  }

  function build(deadline) {
    while (nextChunk < queue.length && performance.now() < deadline) {
      const { t, c, level } = queue[nextChunk++];
      chunkMesh(t, c, level);
    }
    return queue.length - nextChunk;
  }

  function photosPending(x, z, radius) {
    return tiles.some((t) => dist(t, x, z) <= radius && t.state === 'loading');
  }

  function dispose() {
    for (const t of tiles) {
      releasePhoto(t);
      for (const c of t.chunks) for (const m of c.meshes) m?.geometry.dispose();
      t.far?.geometry.dispose();
      t.material.dispose();
    }
    topology.clear();
    normals.inner.dispose();
    normals.outer.dispose();
    basinCutout?.texture.dispose();
    apron.traverse(mesh => mesh.geometry.dispose());
    apron.material.dispose();
    farLand?.dispose();
  }

  return {
    group, tiles, grid, update, build, photosPending, reloadPhotos, dispose, uniforms,
    sideSceneryHeight: sideScenery.heightAt,
    stats: () => ({ tilesLoaded: loaded, tilesLoading: loading }),
    tileAt: (x, z) => tiles.find((t) => x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1) ?? null,
    ranges: { near, mid, chunkRange, farRange, loadRange, releaseRange },
  };
}
