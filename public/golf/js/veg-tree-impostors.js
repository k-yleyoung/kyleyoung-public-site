// Far trees: a side view and a top view of every species, painted from the same
// skeleton, crown hull and leaf clusters as the near model. One instanced draw shows them all.
// The hull is painted first as a solid, shaded mass of leaves, so a far crown is a full
// dome lit on its sunny side rather than a few discs on sticks.
// Atlas: one 128 px column per species; rows 0-255 side view (ground at the bottom),
// rows 256-383 top view. RGBA: R light, G leaf (255) or wood (0), B wood and winter
// twigs, A leaves and wood.
import * as THREE from 'three';
import { blankLeafAtlas, impostorPixels, impostorSize, paintLeaves } from './veg-tree-paint.js';
export { IMPOSTOR_W, IMPOSTOR_SIDE, IMPOSTOR_TOP } from './veg-tree-paint.js';

/** What the painting needs of the templates (speciesTemplates), without anything a worker could not be sent. */
const kindsOf = templates => templates.map(({ species: { leaf, conifer, base }, skeletons: [{ branches, hull, clusters }], near: [near] }) => ({
  species: { leaf, conifer, base }, scale: near.userData.unitScale ?? [1, 1],
  skeleton: { branches: branches.map(({ pts, radii }) => ({ pts, radii })), hull, clusters: clusters.map(({ p, up, size, light }) => ({ p, up, size, light })) },
}));

const startWorker = () => typeof Worker === 'undefined' || typeof document === 'undefined' ? null
  : new Worker(new URL('./veg-tree-worker.js', import.meta.url), { type: 'module', name: 'trees' });
const PATIENCE = 6000; // ms; a worker that has not said it is there by then is not coming
const PAINTING = 30000; // ms; a slow phone takes 5 s or more

function atlas(templates, data) {
  const { width, height } = impostorSize(templates);
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'tree impostors';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, data, width, height };
}

export function impostorAtlas(templates) { return atlas(templates, impostorPixels(kindsOf(templates)).data); }

/**
 * The same atlas, and the leaf atlas with it, painted by a worker: both are blank until `painted` resolves, and must not
 * be uploaded before. Without a worker, or if it fails, they are painted here.
 */
export function paintAtlases(templates, start = startWorker) {
  const kinds = kindsOf(templates);
  let worker;
  try { worker = start(); } catch { /* a strict page or an old browser */ }
  if (!worker) return { ...impostorAtlas(templates), painted: null };
  const { width, height } = impostorSize(templates), far = atlas(templates, new Uint8Array(width * height * 4)), leaves = blankLeafAtlas();
  const painted = new Promise((resolve) => {
    let timer;
    const done = (made) => {
      if (!worker) return;
      worker.terminate();
      worker = null;
      clearTimeout(timer);
      if (made) leaves.set(made.leaves); else paintLeaves(leaves);
      far.data.set(made ? made.far : impostorPixels(kinds).data);
      resolve();
    };
    worker.onmessage = ({ data }) => { if (data) { done(data); return; } clearTimeout(timer); timer = setTimeout(done, PAINTING, null); };
    worker.onerror = worker.onmessageerror = () => done(null);
    timer = setTimeout(done, PATIENCE, null);
    worker.postMessage(kinds);
  });
  return { ...far, painted };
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
