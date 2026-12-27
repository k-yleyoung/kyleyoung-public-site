// A landmark put together from many small meshes takes a draw call for each, from as far away as it can be seen. What
// never moves on its own and looks alike goes into one mesh per material: the same triangles in the same places.
import { Matrix4, Mesh } from 'three';
import { mergeGeometries } from './merge-geometry.js';

const PLAIN = new Set(['MeshLambertMaterial', 'MeshBasicMaterial', 'MeshPhongMaterial']);
/** What a mesh looks like, for meshes of one colour; null for what is left as it is (textures, glass, names, instances). */
function looks(mesh) {
  const m = mesh.material;
  if (mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.name || mesh.children.length || !mesh.visible || !PLAIN.has(m.type) || m.transparent || m.vertexColors || m.map || m.envMap || m.alphaMap || m.normalMap || m.emissiveMap) return null;
  return [m.type, m.color.getHex(), m.emissive?.getHex(), m.specular?.getHex(), m.shininess, m.side, m.fog, m.flatShading, m.toneMapped, m.depthTest, m.depthWrite, m.polygonOffset, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join();
}

/** Joins the still meshes under `group`. `apart`: objects that move, blink or fall on their own, left out with all under them. */
export function joinStill(group, apart = []) {
  const alike = new Map(), back = new Matrix4(), place = new Matrix4();
  group.updateWorldMatrix(true, true);
  back.copy(group.matrixWorld).invert();
  const visit = o => {
    if (apart.includes(o)) return;
    const look = o.isMesh ? looks(o) : null;
    if (look) alike.has(look) ? alike.get(look).push(o) : alike.set(look, [o]);
    for (const child of o.children) visit(child);
  };
  visit(group);
  for (const list of alike.values()) {
    if (list.length < 2) continue;
    const [first] = list, parts = list.map(m => m.geometry.clone().applyMatrix4(place.multiplyMatrices(back, m.matrixWorld)));
    for (const m of list) { m.removeFromParent(); m.geometry.dispose(); }
    const mesh = new Mesh(mergeGeometries(parts, ['position', 'normal']), first.material);
    Object.assign(mesh, { castShadow: first.castShadow, receiveShadow: first.receiveShadow, renderOrder: first.renderOrder });
    group.add(mesh);
  }
  return group;
}
