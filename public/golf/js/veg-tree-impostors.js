// Far trees: a side view and a top view of every species, painted from the same
// skeleton and leaf clusters as the near model. One instanced draw shows them all.
// Atlas: one 128 px column per species; rows 0-255 side view (ground at the bottom),
// rows 256-383 top view. RGBA: R light, G leaf (255) or wood (0), B wood and winter
// twigs, A leaves and wood.
import * as THREE from 'three';
import { ATLAS_SIZE, atlasCell, leafAtlasData } from './veg-tree-models.js';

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
      { top: 0, rows: IMPOSTOR_SIDE, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (1 - (base + (p.y + 1) / 2 * (1 - base))) * IMPOSTOR_SIDE], depth: p => p.z, scale: IMPOSTOR_W / (2 * HALF) * sx },
      // top: across = x, down the image = z, toward the viewer = y
      { top: IMPOSTOR_SIDE, rows: IMPOSTOR_TOP, map: (p) => [(p.x * sx / HALF * .5 + .5) * IMPOSTOR_W, (p.z * sz / HALF * .5 + .5) * IMPOSTOR_TOP], depth: p => p.y, scale: IMPOSTOR_W / (2 * HALF) * sx },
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
      const clusters = [...skeleton.clusters].sort((a, b) => view.depth(a.p) - view.depth(b.p));
      for (const cl of clusters) {
        const [cx, cy] = view.map(cl.p);
        const r = cl.size * view.scale * .62;
        const facing = .5 + .5 * Math.max(-1, Math.min(1, view.depth(cl.p)));
        const height = (cl.p.y + 1) / 2;
        const light = .45 + .3 * facing + .2 * height;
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
            const twig = leaves[i + 3] > 127;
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
