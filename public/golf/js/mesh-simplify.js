// A simpler geometry for a mesh seen from afar (mesh-collapse.js does the work).
import * as THREE from 'three';
import { collapse } from './mesh-collapse.js';

const KEEP = ['normal', 'color', 'aFinish'];

/**
 * @param {THREE.BufferGeometry} geometry any triangle mesh; `position`, `normal`, `color` and `aFinish` are kept
 * @param {{error: number, underside?: boolean}} options `error` in the mesh's own units; `underside: false` drops
 *   faces that look straight down
 * @returns {THREE.BufferGeometry} non-indexed
 */
export function simplify(geometry, options) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry, from = source.attributes;
  const { kept, xyz, face } = collapse({ position: from.position.array, color: from.color?.array, colorSize: from.color?.itemSize,
    kinds: from.aFinish ? [from.aFinish.array] : [] }, options);
  // Each kept face shows its own colour; a corner that moved keeps its normal unless the face turned under it.
  const out = new THREE.BufferGeometry();
  const position = new Float32Array(kept.length * 9);
  kept.forEach(({ t }, f) => t.forEach((p, k) => position.set([xyz[p * 3], xyz[p * 3 + 1], xyz[p * 3 + 2]], f * 9 + k * 3)));
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  for (const name of KEEP) {
    const a = from[name];
    if (!a) continue;
    const array = new a.array.constructor(kept.length * 3 * a.itemSize);
    kept.forEach(({ from: f }, i) => array.set(a.array.subarray(f * 3 * a.itemSize, (f * 3 + 3) * a.itemSize), i * 3 * a.itemSize));
    out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize, a.normalized));
  }
  const n = out.attributes.normal?.array;
  if (n) kept.forEach(({ t }, f) => {
    const flat = face(...t);
    if (!flat) return;
    for (let k = 0; k < 3; k++) { const o = f * 9 + k * 3; if (n[o] * flat[0] + n[o + 1] * flat[1] + n[o + 2] * flat[2] < .6) n.set(flat.slice(0, 3), o); }
  });
  if (source !== geometry) source.dispose();
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
