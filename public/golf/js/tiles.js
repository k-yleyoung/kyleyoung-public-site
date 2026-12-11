// Streamed ground: 256 m tiles (course.tiles), each in 2 x 2 chunks whose grid step follows the
// distance to the camera. A tile shows the 2 m world photo until its own 0.3 m photo has loaded.
import * as THREE from 'three';
import { chilliBayCutout } from './aquatic-park.js';
import { createTerrainApron, groundUniforms, groundMaterial, normalTexture } from './terrain.js';
import { photoTiles, tileGrid } from './tile-layout.js';

export { tileGrid };

/** Distance from a point to an axis-aligned rectangle (0 inside). */
export function rectDistance(x, z, x0, z0, x1, z1) {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.hypot(dx, dz);
}

/** A grid of ground over a rectangle with skirts hiding cracks against coarser neighbours. */
export function gridGeometry(world, x0, z0, x1, z1, step) {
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
  let k = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const z of zs) for (const x of xs) {
    const y = (world.terrainHeightAt ?? world.heightAt).call(world, x, z);
    pos[k++] = x; pos[k++] = y; pos[k++] = z;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i;
    idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
  }
  const drop = 1.5 + step * 0.5;
  const skirt = (ring) => {
    const start = k / 3;
    for (const v of ring) { pos[k++] = pos[v * 3]; pos[k++] = pos[v * 3 + 1] - drop; pos[k++] = pos[v * 3 + 2]; }
    for (let i = 0; i < ring.length - 1; i++) idx.push(ring[i], ring[i + 1], start + i, ring[i + 1], start + i + 1, start + i);
  };
  skirt(Array.from({ length: nx }, (_, i) => i));
  skirt(Array.from({ length: nx }, (_, i) => (nz - 1) * nx + i));
  skirt(Array.from({ length: nz }, (_, j) => j * nx));
  skirt(Array.from({ length: nz }, (_, j) => j * nx + nx - 1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (minY + maxY) / 2, (z0 + z1) / 2), Math.hypot((x1 - x0) / 2, (z1 - z0) / 2, (maxY - minY) / 2 + 3));
  return geo;
}

/**
 * @param {import('./world.js').World} world
 * @param {{aerial, shade, m0, m1, m2}} tex
 * @param {object} quality a QUALITY entry
 * @param {{dataUrl: string, renderer?: THREE.WebGLRenderer, maxLoads?: number, loadImage?: Function}} opts
 */
export function createGround(world, tex, quality, { dataUrl, renderer, maxLoads = 6 } = {}) {
  const course = world.course;
  const grid = tileGrid(course);
  const inner = course.inner;
  const td = quality.terrainDetail ?? 1;
  const lowEnd = td < 0.8;
  const near = 125 * td;
  const mid = 290 * td;
  const chunkRange = lowEnd ? 420 : 620;
  const farRange = lowEnd ? 1300 : td > 1.2 ? 2600 : 1900;
  const loadRange = lowEnd ? 380 : td > 1.2 ? 700 : 600;
  const releaseRange = loadRange + 160;
  const ho = course.height.outer;
  const hi = course.height.inner;
  const normals = {
    inner: normalTexture(world, hi.x0, hi.z0, hi.w, hi.h, hi.cell),
    outer: normalTexture(world, ho.x0, ho.z0, ho.w, ho.h, ho.cell),
  };
  const uniforms = groundUniforms(world, tex, normals);
  const basinCutout = chilliBayCutout(course);
  const group = new THREE.Group();
  group.name = 'ground';
  const anis = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 1);
  const { outerWest: west, outerEast: east } = grid;
  const sceneryHeight = tex.scenic?.heightAt;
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
      return sceneryHeight(x, z) + anchor * fade - 0.04;
    },
  };

  const tiles = [];
  function addTile({ col, row, x0, z0, x1, z1, photoX, photoZ = z0, path, scenic }) {
    if (x1 <= x0 || z1 <= z0) return;
    const isInner = x1 > inner.minX && x0 < inner.maxX && z1 > inner.minZ && z0 < inner.maxZ;
    const hasBasins = basinCutout && x1 > basinCutout.minX && x0 < basinCutout.maxX
      && z1 > basinCutout.minZ && z0 < basinCutout.maxZ;
    const parkingEdges = (course.parkingEdges?.regions ?? []).filter(({ bounds: [x, z, width, depth] }) =>
      x1 > x && x0 < x + width && z1 > z && z0 < z + depth);
    const golf = course.golfMaterials;
    const golfMaterials = golf && x1 > golf.minX && x0 < golf.maxX && z1 > golf.minZ && z0 < golf.maxZ;
    const mownLawns = (course.mownLawns ?? []).filter(({ bounds: [left, top, right, bottom] }) =>
      x1 > left && x0 < right && z1 > top && z0 < bottom);
    const material = groundMaterial(uniforms, {
      outer: !isInner, basinCutout: hasBasins ? basinCutout : null, parkingEdges, golfMaterials: !!golfMaterials, mownLawns,
      scenicOnly: scenic,
      scenicDepth: east && x0 >= east.seam && !scenic ? [east.minZ, east.maxZ] : null,
      tilledFields: east && x0 >= east.seam && course.outerEastAtlas?.tilledFields,
    });
    material.uniforms.uTile.value.set(photoX, photoZ, grid.size, grid.size);
    material.uniforms.uTileBounds.value.set(x0, z0, x1, z1);
    const half = grid.size / 2;
    const chunks = [];
    for (let j = 0; j < (scenic ? 0 : 2); j++) for (let i = 0; i < 2; i++) {
      const cx0 = Math.max(x0, photoX + i * half);
      const cz0 = z0 + j * half;
      const cx1 = Math.min(photoX + (i + 1) * half, x1);
      const cz1 = Math.min(cz0 + half, z1);
      if (cx1 <= cx0 || cz1 <= cz0) continue;
      const fine = cx1 > inner.minX && cx0 < inner.maxX && cz1 > inner.minZ && cz0 < inner.maxZ;
      chunks.push({ x0: cx0, z0: cz0, x1: cx1, z1: cz1, steps: fine ? [1, 2, 4, 8] : [2, 4, 8, 16], meshes: [null, null, null, null], shown: -1 });
    }
    tiles.push({ col, row, x0, z0, x1, z1, path, scenic, material, chunks, far: null, tex: null, state: 'none', fade: 0, mode: 'hidden' });
  }
  for (const tile of photoTiles(course, grid, true)) addTile(tile);
  const dist = (t, x, z) => rectDistance(x, z, t.x0, t.z0, t.x1, t.z1);

  function chunkMesh(t, c, level) {
    if (!c.meshes[level]) {
      const m = new THREE.Mesh(gridGeometry(world, c.x0, c.z0, c.x1, c.z1, c.steps[level]), t.material);
      m.visible = false;
      m.name = `ground ${t.col},${t.row}`;
      c.meshes[level] = m;
      group.add(m);
    }
    return c.meshes[level];
  }
  function farMesh(t) {
    if (!t.far) {
      const source = t.scenic ? sideScenery : world;
      t.far = new THREE.Mesh(gridGeometry(source, t.x0, t.z0, t.x1, t.z1, t.scenic || lowEnd ? 32 : 16), t.material);
      t.far.visible = false;
      group.add(t.far);
    }
    return t.far;
  }
  for (const t of tiles) farMesh(t);

  const apron = createTerrainApron(world, uniforms, tex.scenic);
  group.add(apron);

  // ---------- tile photos ----------
  let loading = 0;
  let loaded = 0;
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

  // ---------- per-frame ----------
  const queue = [];
  function levelFor(c, x, z) {
    const d = rectDistance(x, z, c.x0, c.z0, c.x1, c.z1);
    return d < near ? 0 : d < mid ? 1 : d < chunkRange ? 2 : 3;
  }
  function update(x, z, dt = 0, budgetMs = 6) {
    queue.length = 0;
    const want = [];
    for (const t of tiles) {
      const d = dist(t, x, z);
      if (d > farRange) {
        if (t.mode !== 'hidden') { for (const c of t.chunks) for (const m of c.meshes) if (m) m.visible = false; t.far.visible = false; t.mode = 'hidden'; }
      } else if (t.scenic || d > chunkRange) {
        for (const c of t.chunks) { for (const m of c.meshes) if (m) m.visible = false; c.shown = -1; }
        t.far.visible = true;
        t.mode = 'far';
      } else {
        t.far.visible = false;
        t.mode = 'chunks';
        for (const c of t.chunks) {
          const level = levelFor(c, x, z);
          if (!c.meshes[level]) queue.push({ t, c, level, d: rectDistance(x, z, c.x0, c.z0, c.x1, c.z1) });
          // Show the wanted level if built, else the nearest finer or coarser one; the coarsest is always cheap.
          let show = level;
          if (!c.meshes[show]) {
            show = -1;
            for (let l = level + 1; l < 4 && show < 0; l++) if (c.meshes[l]) show = l;
            for (let l = level - 1; l >= 0 && show < 0; l--) if (c.meshes[l]) show = l;
            if (show < 0) { chunkMesh(t, c, 3); show = 3; }
          }
          if (c.shown !== show) { if (c.shown >= 0 && c.meshes[c.shown]) c.meshes[c.shown].visible = false; c.shown = show; }
          c.meshes[show].visible = true;
          // Drop fine levels the camera has left behind.
          for (let l = 0; l < 3; l++) if (c.meshes[l] && l < level - 1) { c.meshes[l].geometry.dispose(); group.remove(c.meshes[l]); c.meshes[l] = null; }
        }
      }
      if (d < loadRange) want.push([d, t]);
      else if (d > releaseRange && (t.state === 'loaded' || t.state === 'loading')) releasePhoto(t);
      if (t.state === 'loaded' && t.fade < 1) {
        t.fade = Math.min(1, t.fade + Math.max(dt, 1 / 60) * 2.5);
        t.material.uniforms.uHasTile.value = t.fade;
      }
    }
    want.sort((a, c) => a[0] - c[0]);
    for (const [, t] of want) requestPhoto(t);
    // Build the nearest missing chunks within the time budget.
    queue.sort((a, c) => a.d - c.d);
    const start = performance.now();
    for (const job of queue) {
      if (performance.now() - start > budgetMs) break;
      chunkMesh(job.t, job.c, job.level);
    }
    return queue.length;
  }

  /** Build the ground detail wanted near a point now. */
  function prepare(x, z, radius) {
    for (const t of tiles) {
      if (dist(t, x, z) > radius) continue;
      for (const c of t.chunks) if (rectDistance(x, z, c.x0, c.z0, c.x1, c.z1) <= radius) chunkMesh(t, c, levelFor(c, x, z));
    }
    update(x, z, 0, 0);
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
    normals.inner.dispose();
    normals.outer.dispose();
    basinCutout?.texture.dispose();
    apron.geometry.dispose();
    apron.material.dispose();
  }

  return {
    group, tiles, grid, update, prepare, photosPending, dispose, uniforms,
    sideSceneryHeight: sideScenery.heightAt,
    stats: () => ({ tilesLoaded: loaded, tilesLoading: loading }),
    tileAt: (x, z) => tiles.find((t) => x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1) ?? null,
    ranges: { near, mid, chunkRange, farRange, loadRange, releaseRange },
  };
}
