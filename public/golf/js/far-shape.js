// Big static shapes cost all their triangles however far away they stand: the water slides seen from downtown are
// 29,000 for a few pixels. A worker gives each a second index list over its own vertices, simplified to within
// FAR_ERROR, and every camera farther than FAR_SHAPE from it draws that list (under half a pixel off).
import { BufferAttribute, Matrix4, StaticDrawUsage, Vector3 } from 'three';

export const FAR_SHAPE = 250;
const FAR_ERROR = 0.12;

const eye = new Vector3(), back = new Matrix4();

/** Draws the far list of `mesh` from now on when the camera is far from its box, else the near one. */
function chooseByDistance(mesh, near, far) {
  const before = mesh.onBeforeRender;
  mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    before.call(this, renderer, scene, camera, geometry, material, group);
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(back.copy(this.matrixWorld).invert());
    const away = this.geometry.boundingBox.distanceToPoint(eye) * this.matrixWorld.getMaxScaleOnAxis() > FAR_SHAPE;
    this.geometry.setDrawRange(away ? near : 0, away ? far : near);
  };
}

/**
 * Whether a mesh can have a far list: plain, still, casting no shadow (the sunlight pass draws whole indices), and with
 * a shape of its own. Aircraft share theirs and swap them with distance (airshow-fleet.js), so a draw range set for one
 * level would cut the next one short.
 */
export function canSimplify(mesh) {
  const g = mesh.geometry;
  return mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !mesh.castShadow && !Array.isArray(mesh.material)
    && !mesh.material.transparent && !mesh.material.map && !g.isInstancedBufferGeometry && !g.userData.near && !g.userData.shared
    && Object.values(g.attributes).every(a => a.usage === StaticDrawUsage && a.array?.length)
    && g.drawRange.start === 0 && g.drawRange.count === Infinity && !Object.keys(g.morphAttributes).length;
}

/** The meshes of a group big enough to be worth a far list. */
export function bigShapes(group, triangles = 1500) {
  const found = [];
  group.traverse(o => { if (o.isMesh && (o.geometry.index ?? o.geometry.attributes.position).count >= triangles * 3) found.push(o); });
  return found;
}

/** The worker, or null where there is none (tests, old browsers): then everything keeps its near list. */
function startWorker() {
  try { return new Worker(new URL('./far-shape-worker.js', import.meta.url), { type: 'module' }); } catch { return null; }
}

/**
 * Prepares the far lists of `meshes`, one after another. Meshes that share a geometry must all be given: each chooses
 * its part of the one index. Returns a function that stops the work.
 * @param {THREE.Mesh[]} meshes
 */
export function farShapes(meshes, start = startWorker) {
  const users = new Map();
  for (const m of meshes) users.set(m.geometry, [...users.get(m.geometry) ?? [], m]);
  const waiting = [...users.values()].filter(list => list.every(canSimplify));
  const worker = waiting.length ? start() : null;
  if (!worker) return () => {};
  let shared;
  const next = () => {
    shared = waiting.shift();
    if (!shared) { worker.terminate(); return; }
    const { index, attributes: { position, normal, color, uv, ...others } } = shared[0].geometry;
    const kinds = Object.values(others).filter(a => a.itemSize === 1).map(a => a.array);
    worker.postMessage({ mesh: { index: index?.array, position: position.array, normal: normal?.array, color: color?.array,
      colorSize: color?.itemSize, kinds }, options: { error: FAR_ERROR } });
  };
  worker.onmessage = ({ data: far }) => {
    const g = shared[0].geometry, near = g.index?.count ?? g.attributes.position.count;
    // Not worth a longer index unless most of the triangles go.
    if (far.length < near * .6 && canSimplify(shared[0])) {
      const list = new (g.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(near + far.length);
      if (g.index) list.set(g.index.array); else for (let i = 0; i < near; i++) list[i] = i;
      list.set(far, near);
      if (!g.boundingBox) g.computeBoundingBox();
      g.setIndex(new BufferAttribute(list, 1));
      g.userData.near = near;
      for (const mesh of shared) chooseByDistance(mesh, near, far.length);
    }
    next();
  };
  worker.onerror = () => worker.terminate();
  next();
  return () => worker.terminate();
}
