// The pad is visible across town. Preserve the loaded hull, nose and fin
// contours in one vertex-coloured draw beyond a few blocks. The nozzle
// plumbing alone accounts for most of the full model's triangle budget.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function launchLevels(model) {
  // Input is already centred and scaled to 60 m, but not attached to the pad.
  model.updateMatrixWorld(true);
  const parts = [], bounds = new THREE.Box3();
  model.traverse(o => {
    if (!o.isMesh || !o.material?.color || !o.geometry.attributes.normal) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    // Keep long panels, stabilisers and stage collars. Drop thin engine
    // assemblies and subpixel fittings without relying on exporter node IDs.
    if (bounds.max.y - bounds.min.y < 2.3 &&
        (bounds.max.y < 4 || bounds.max.z - bounds.min.z < 1.25)) return;
    const part = new THREE.BufferGeometry();
    for (const key of ['position', 'normal']) part.setAttribute(key, g.attributes[key].clone());
    part.applyMatrix4(o.matrixWorld);
    const colours = new Float32Array(3 * part.attributes.position.count);
    for (let i = 0; i < colours.length; i += 3) o.material.color.toArray(colours, i);
    part.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    if (g.index) part.setIndex(g.index);
    else part.setIndex(Array.from({ length: part.attributes.position.count }, (_, i) => i));
    parts.push(part);
  });
  const merged = parts.length && mergeGeometries(parts);
  if (!merged) return model;
  const distant = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .35, roughness: .48, side: THREE.DoubleSide,
  }));
  distant.name = 'Launch skyline';
  const levels = new THREE.LOD();
  levels.addLevel(model, 0);
  levels.addLevel(distant, 380, .12);
  return levels;
}
