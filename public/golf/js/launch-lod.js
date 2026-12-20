// The pad is visible across town. Preserve the loaded hull, nose and fin
// contours in one vertex-coloured draw beyond a few blocks. The nozzle
// plumbing alone accounts for most of the full model's triangle budget.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Match the height, stage joint and fin spans measured on the pad model.
// This single draw is available even on a slow connection or failed GLB.
export function padSilhouette() {
  const profile = [
    [0, 0], [2.6, 0], [2.6, 1.35], [2.46, 1.45], [2.46, 32.18],
    [2.59, 32.25], [2.59, 34.76], [2.45, 34.87], [2.45, 50.4],
    [2.36, 52.7], [2.08, 54.8], [1.55, 57.1], [.84, 59.03], [.22, 59.9], [0, 60],
  ];
  const angles = 20;
  const hull = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), angles).toNonIndexed();
  const points = hull.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(points.count * 3), 3);
  const steel = new THREE.Color(0xcacaca), tile = new THREE.Color(0x17191b), skirt = new THREE.Color(0x424443);
  for (let i = 0; i < points.count; i += 3) {
    const x = (points.getX(i) + points.getX(i+1) + points.getX(i+2)) / 3;
    const y = (points.getY(i) + points.getY(i+1) + points.getY(i+2)) / 3;
    const color = y < 1.45 ? skirt : y >= 34.87 && x < 0 ? tile : steel;
    for (let j = 0; j < 3; j++) colors.setXYZ(i+j, color.r, color.g, color.b);
  }
  hull.setAttribute('color', colors);
  hull.deleteAttribute('uv');
  const fins = [];
  for (const side of [-1, 1]) {
    for (const [bottom, top, inner, outer] of [[34.92, 41.36, 2.1, 4.77], [53.2, 57.4, 1.28, 4.33]]) {
      const a = [0, bottom, side * inner], b = [0, bottom, side * outer];
      const c = [0, top - 2, side * outer], d = [0, top, side * inner];
      fins.push(...a, ...b, ...c, ...c, ...d, ...a);
    }
  }
  const flaps = new THREE.BufferGeometry();
  flaps.setAttribute('position', new THREE.Float32BufferAttribute(fins, 3));
  flaps.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(fins.length).fill(.28), 3));
  flaps.computeVertexNormals();
  const mesh = new THREE.Mesh(mergeGeometries([hull, flaps]), new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .35, roughness: .48, side: THREE.DoubleSide,
  }));
  mesh.name = 'Dale launch pad';
  return mesh;
}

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
