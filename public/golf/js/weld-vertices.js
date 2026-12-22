import * as THREE from 'three';

/**
 * Share the vertices of an unindexed geometry that are the same in every attribute, in place, so the GPU works each one
 * out once instead of once per triangle. Shapes and order of triangles stay as they are.
 */
export function weldVertices(geometry) {
  if (geometry.index) return geometry;
  const attributes = Object.values(geometry.attributes), count = attributes[0].count;
  // Every attribute of a vertex as whole words.
  const words = attributes.map((a) => {
    const bytes = a.itemSize * a.array.BYTES_PER_ELEMENT;
    if (bytes % 4 === 0) return [new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.byteLength / 4), bytes / 4];
    const wide = new Uint32Array(count);
    for (let i = 0; i < count; i++) for (let k = 0; k < a.itemSize; k++) wide[i] = Math.imul(wide[i], 257) + a.array[i * a.itemSize + k];
    return [wide, 1];
  });
  let size = 1;
  while (size < count * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), first = new Uint32Array(count);
  const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    let h = 0;
    for (const [w, n] of words) for (let k = i * n, end = k + n; k < end; k++) h = Math.imul(h ^ w[k], 0x9e3779b1) ^ h >>> 15;
    h = (h ^ h >>> 13) & size - 1;
    for (;; h = h + 1 & size - 1) {
      const at = table[h];
      if (at < 0) { table[h] = kept; first[kept] = i; index[i] = kept++; break; }
      const j = first[at];
      let same = true;
      for (let a = 0; same && a < words.length; a++) {
        const [w, n] = words[a];
        for (let k = 0; k < n; k++) if (w[i * n + k] !== w[j * n + k]) { same = false; break; }
      }
      if (same) { index[i] = at; break; }
    }
  }
  for (const [name, a] of Object.entries(geometry.attributes)) {
    const n = a.itemSize, array = new a.array.constructor(kept * n);
    for (let i = 0; i < kept; i++) for (let k = 0, from = first[i] * n; k < n; k++) array[i * n + k] = a.array[from + k];
    geometry.setAttribute(name, new THREE.BufferAttribute(array, n, a.normalized));
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}
