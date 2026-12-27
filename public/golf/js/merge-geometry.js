// Many geometries as one. A module of its own: the map's modules use it too, and they load before the ones that draw trees.
import * as THREE from 'three';

/** Concatenate indexed geometries that share the named attributes. */
export function mergeGeometries(list, names) {
  const out = new THREE.BufferGeometry();
  let vertexCount = 0;
  let indexCount = 0;
  for (const g of list) { vertexCount += g.attributes.position.count; indexCount += g.index ? g.index.count : g.attributes.position.count; }
  for (const name of names) {
    const size = list[0].attributes[name].itemSize;
    const arr = new Float32Array(vertexCount * size);
    let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const index = new Uint32Array(indexCount);
  let o = 0;
  let base = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) index[o++] = g.index.array[i] + base;
    else for (let i = 0; i < n; i++) index[o++] = i + base;
    base += n;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
