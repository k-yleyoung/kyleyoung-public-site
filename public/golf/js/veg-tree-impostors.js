// Far trees: a side view and a top view of every species, painted from the same
// skeleton, crown hull and leaf clusters as the near model. One instanced draw shows them all.
// The hull is painted first as a solid, shaded mass of leaves, so a far crown is a full
// dome lit on its sunny side rather than a few discs on sticks.
// Atlas: one 128 px column per species; rows 0-255 side view (ground at the bottom),
// rows 256-383 top view. RGBA: R light, G leaf (255) or wood (0), B wood and winter
// twigs, A leaves and wood.
import * as THREE from 'three';
import { ATLAS_SIZE, atlasCell, leafAtlasData, hullHit } from './veg-tree-models.js';

export const IMPOSTOR_W = 128;
export const IMPOSTOR_SIDE = 256;
export const IMPOSTOR_TOP = 128;
const HALF = 1.08; // crown units across half a cell

function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function impostorAtlas(templates) {
  const width = IMPOSTOR_W * Math.max(1, templates.length);
  const height = 512;
  const data = new Uint8Array(width * height * 4);
  const leaves = leafAtlasData();
  const put = (x, y, light, leaf, cov) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    data[i] = Math.max(0, Math.min(255, Math.round(light * 255)));
    data[i + 1] = leaf ? 255 : 0;
    if (!leaf) data[i + 2] = Math.max(data[i + 2], Math.round(cov * 255));
    data[i + 3] = Math.max(data[i + 3], Math.round(cov * 255));
  };
  const twigHaze = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    if (hash(x, y) < .3) data[i + 2] = Math.max(data[i + 2], 210);
  };
  templates.forEach((template, column) => {
    const { species } = template;
    const skeleton = template.skeletons[0];
    const [sx, sz] = template.near[0].userData.unitScale ?? [1, 1];
    const base = Math.min(.4, Math.max(.06, species.base));
    const x0 = column * IMPOSTOR_W;
    const cell = atlasCell(species.leaf, true);
    const views = [
      // side: across = x, up = y, toward the viewer = z
      { top: 0, rows: IMPOSTOR_SIDE, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (1 - (base + (p.y + 1) / 2 * (1 - base))) * IMPOSTOR_SIDE], depth: p => p.z, scale: IMPOSTOR_W / (2 * HALF) * sx,
        unmap: (px, py) => [(px / IMPOSTOR_W - .5) * 2 * HALF / sx, ((1 - py / IMPOSTOR_SIDE - base) / (1 - base)) * 2 - 1] },
      // top: across = x, down the image = z, toward the viewer = y
      { top: IMPOSTOR_SIDE, rows: IMPOSTOR_TOP, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (p.z * sz / HALF * .5 + .5) * IMPOSTOR_TOP], depth: p => p.y, scale: IMPOSTOR_W / (2 * HALF) * sx,
        unmap: (px, py) => [(px / IMPOSTOR_W - .5) * 2 * HALF / sx, (py / IMPOSTOR_TOP - .5) * 2 * HALF / sz] },
    ];
    for (const [v, view] of views.entries()) {
      const clipY0 = view.top, clipY1 = view.top + view.rows;
      const line = (a, b, ra, rb) => {
        const [ax, ay] = view.map(a), [bx, by] = view.map(b);
        const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
          const r = Math.max(.55, (ra + (rb - ra) * t) * view.scale);
          for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
              const d = Math.hypot(x + .5 - cx, y + .5 - cy);
              if (d > r + .5 || y + view.top < clipY0 || y + view.top >= clipY1 || x < 0 || x >= IMPOSTOR_W) continue;
              put(x0 + x, view.top + y, .42 + .2 * (1 - d / (r + .5)), false, Math.min(1, r + .5 - d));
            }
          }
        }
      };
      if (v === 0) {
        // Trunk from the ground to the crown.
        const trunk = .06 / sx;
        line(new THREE.Vector3(0, -1 - 2 * base / (1 - base), 0), new THREE.Vector3(0, -.85, 0), trunk * 1.2, trunk * .8);
      }
      for (const branch of skeleton.branches) {
        for (let k = 0; k < branch.pts.length - 1; k++) line(branch.pts[k], branch.pts[k + 1], branch.radii[k], branch.radii[k + 1]);
      }
      // The hull: for each pixel, the nearest hull surface along the view.
      const hull = skeleton.hull;
      const axis = v === 0 ? 'z' : 'y';
      if (hull) {
        const spheres = hull.type === 'spheres';
        const toA = 2 * HALF / sx / IMPOSTOR_W;
        const nearest = new Float32Array(IMPOSTOR_W), owner = new Int32Array(IMPOSTOR_W);
        // The clump cell tiled five times across the column.
        const texU = Int32Array.from({ length: IMPOSTOR_W }, (_, x) => Math.floor((cell[0] + (.28 + .44 * ((x * 5 / IMPOSTOR_W) % 1)) * .25) * ATLAS_SIZE));
        for (let y = 0; y < view.rows; y++) {
          const [, b] = view.unmap(.5, y + .5);
          if (b < -1.3 || b > 1.3) continue;
          nearest.fill(-Infinity);
          owner.fill(-1);
          if (spheres) {
            // Rasterise each sub-crown's span on this row, keeping the nearest surface.
            for (let k = 0; k < hull.spheres.length; k++) {
              const s = hull.spheres[k];
              const db = b - (v === 0 ? s.c.y : s.c.z), cz = v === 0 ? s.c.z : s.c.y;
              const w2 = s.r * s.r - db * db;
              if (w2 <= 0) continue;
              const w = Math.sqrt(w2);
              const xa = Math.max(0, Math.ceil((s.c.x - w) / toA + IMPOSTOR_W / 2 - .5));
              const xb = Math.min(IMPOSTOR_W - 1, Math.floor((s.c.x + w) / toA + IMPOSTOR_W / 2 - .5));
              for (let x = xa; x <= xb; x++) {
                const da = (x + .5 - IMPOSTOR_W / 2) * toA - s.c.x;
                const disc = w2 - da * da;
                if (disc <= 0) continue;
                const depth = cz + Math.sqrt(disc);
                if (depth > nearest[x]) { nearest[x] = depth; owner[x] = k; }
              }
            }
          }
          const w = Math.floor((cell[1] + (.28 + .44 * (((y + 3 * v) * 5 / IMPOSTOR_W) % 1)) * .25) * ATLAS_SIZE);
          for (let x = 0; x < IMPOSTOR_W; x++) {
            const a = (x + .5 - IMPOSTOR_W / 2) * toA;
            let nx, ny, nz, depth;
            if (spheres) {
              if (owner[x] < 0) continue;
              const hit = hull.spheres[owner[x]];
              depth = nearest[x];
              // Normal in (across, up, toward the viewer) for the side view, (x, up, z) for the top.
              const da = (a - hit.c.x) / hit.r, db = (b - (v === 0 ? hit.c.y : hit.c.z)) / hit.r, dc = (depth - (v === 0 ? hit.c.z : hit.c.y)) / hit.r;
              if (v === 0) { nx = da; ny = db; nz = dc; } else { nx = da; ny = dc; nz = db; }
              // As on the near model: mostly the crown's own roundness, a quarter the mass's.
              const px = a, py = v === 0 ? b : depth, pz = v === 0 ? depth : b;
              let ox = px - hull.centre.x, oy = (py - hull.centre.y) * 1.25, oz = pz - hull.centre.z;
              const ol = Math.hypot(ox, oy, oz) || 1;
              nx = .75 * ox / ol + .25 * nx; ny = .75 * oy / ol + .25 * ny; nz = .75 * oz / ol + .25 * nz;
              const nl = Math.hypot(nx, ny, nz) || 1;
              nx /= nl; ny /= nl; nz /= nl;
            } else {
              const hit = hullHit(hull, a, b, axis);
              if (!hit) continue;
              depth = hit.depth; nx = hit.normal.x; ny = hit.normal.y; nz = hit.normal.z;
            }
            const height = v === 0 ? (b + 1) / 2 : (depth + 1) / 2;
            // Facing the viewer and the sky is lit; the rim and underside fall into shade.
            const facing = v === 0 ? Math.max(0, nz) : Math.max(0, ny);
            const light = .3 + .2 * facing + .14 * Math.max(0, ny) + .14 * height;
            const i = (w * ATLAS_SIZE + texU[x]) * 4;
            const leafy = leaves[i] > 100 && leaves[i + 3] < 128;
            // A solid leaf texel (as put() with full cover), with the winter twig haze.
            const o = ((view.top + y) * width + x0 + x) * 4;
            data[o] = Math.max(0, Math.min(255, Math.round(light * (leafy ? .8 + .45 * leaves[i + 2] / 255 : .62) * 255)));
            data[o + 1] = 255;
            if (hash(x0 + x, view.top + y) < .3) data[o + 2] = Math.max(data[o + 2], 210);
            data[o + 3] = 255;
          }
        }
      }
      // Sprays behind the hull's front surface are hidden by it.
      const front = (p) => {
        if (!hull) return -Infinity;
        const hit = hullHit(hull, p.x, v === 0 ? p.y : p.z, axis);
        return hit ? hit.depth - .12 : -Infinity;
      };
      // A spray hangs from its twig: its leaves are centred part of the way along it.
      const sprays = skeleton.clusters.map(cl => ({ p: cl.p.clone().addScaledVector(cl.up, .42 * cl.size), size: cl.size, sky: cl.light ?? .6 }));
      for (const cl of sprays.filter(cl => view.depth(cl.p) >= front(cl.p)).sort((a, b) => view.depth(a.p) - view.depth(b.p))) {
        const [cx, cy] = view.map(cl.p);
        const r = cl.size * view.scale * (species.conifer ? .64 : .54);
        const facing = .5 + .5 * Math.max(-1, Math.min(1, view.depth(cl.p)));
        const height = (cl.p.y + 1) / 2;
        const light = .3 + .26 * facing + .14 * height + .3 * cl.sky;
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
          for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            if (x < 0 || x >= IMPOSTOR_W || y < 0 || y >= view.rows) continue;
            const dx = (x + .5 - cx) / r, dy = (y + .5 - cy) / r;
            if (dx * dx + dy * dy > 1) continue;
            twigHaze(x0 + x, view.top + y);
            // Sample the clump cell for real leaf texture inside the cluster.
            const u = Math.floor((cell[0] + (.5 + dx * .45) * .25) * ATLAS_SIZE);
            const w = Math.floor((cell[1] + (.5 + dy * .45) * .25) * ATLAS_SIZE);
            const i = (w * ATLAS_SIZE + u) * 4;
            const cov = leaves[i] / 255;
            if (cov < .4) continue;
            const twig = leaves[i + 3] > 127 && !species.conifer; // needles hide their twigs
            put(x0 + x, view.top + y, light * (.75 + .5 * leaves[i + 2] / 255), !twig, cov);
          }
        }
      }
    }
  });
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'tree impostors';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, data, width, height };
}

/** Two quads: a side card (billboarded about the trunk) and a top card at crown height. */
export function impostorGeometry() {
  const g = new THREE.BufferGeometry();
  // corner.xy, view (0 side, 1 top)
  const corners = [];
  for (const view of [0, 1]) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) corners.push(x, y, view);
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  return g;
}
