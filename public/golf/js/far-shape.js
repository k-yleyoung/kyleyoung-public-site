// Big static shapes cost all their triangles however far away they stand: the water slides seen from downtown are
// 29,000 for a few pixels. In quiet frames each gets a second index list over its own vertices, simplified to within
// FAR_ERROR, and every camera farther than FAR_SHAPE from it draws that list (under half a pixel off).
import { BufferAttribute, Matrix4, StaticDrawUsage, Vector3 } from 'three';
import { farIndex } from './mesh-simplify.js';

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

/** Whether a mesh can have a far list: plain, still, casting no shadow (the sunlight pass draws whole indices). */
export function canSimplify(mesh) {
  const g = mesh.geometry;
  return mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !mesh.castShadow && !Array.isArray(mesh.material)
    && !mesh.material.transparent && !g.isInstancedBufferGeometry && !g.userData.near
    && Object.values(g.attributes).every(a => a.usage === StaticDrawUsage && a.array.length)
    && g.drawRange.start === 0 && g.drawRange.count === Infinity && !Object.keys(g.morphAttributes).length;
}

/** The meshes of a group big enough to be worth a far list. */
export function bigShapes(group, triangles = 1500) {
  const found = [];
  group.traverse(o => { if (o.isMesh && (o.geometry.index ?? o.geometry.attributes.position).count >= triangles * 3) found.push(o); });
  return found;
}

/**
 * Work for quiet frames: `step(until)` prepares the far lists of `meshes`, and returns true when all are done.
 * Meshes that share a geometry must all be given: each chooses its part of the one index.
 * @param {THREE.Mesh[]} meshes
 */
export function farShapes(meshes) {
  const users = new Map();
  for (const m of meshes) users.set(m.geometry, [...users.get(m.geometry) ?? [], m]);
  const waiting = [...users.values()].filter(list => list.every(canSimplify));
  let steps = null, shared = null;
  return function step(until) {
    while (steps || waiting.length) {
      if (!steps) { shared = waiting.shift(); steps = farIndex(shared[0].geometry, { error: FAR_ERROR }); }
      const s = steps.next();
      if (s.done) {
        steps = null;
        const g = shared[0].geometry, old = g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i);
        // Not worth a longer index unless most of the triangles go.
        if (s.value.length < old.length * .6) {
          const list = new old.constructor(old.length + s.value.length);
          list.set(old); list.set(s.value, old.length);
          g.boundingBox ?? g.computeBoundingBox();
          g.setIndex(new BufferAttribute(list, 1));
          g.userData.near = old.length;
          for (const mesh of shared) chooseByDistance(mesh, old.length, s.value.length);
        }
      }
      if (performance.now() >= until) return false;
    }
    return true;
  };
}
