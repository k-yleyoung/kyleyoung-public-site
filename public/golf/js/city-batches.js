// Static city meshes still use one draw per cell or tile. Keep contiguous
// ranges together so the camera and each sun cascade can independently
// skip the ends of the index buffer, without rewriting or uploading indices.
import { Box3, Frustum, Matrix4 } from 'three';
import { hiddenBox } from './behind-buildings.js';
import { finish } from './stream-work.js';

const batches = new WeakMap();
const clip = new Matrix4();
const planes = new Frustum();

// Morton order keeps adjacent street furniture together in both axes.
// Never reorder the source array used by traffic, lighting and destruction.
function spread(n) {
  n = (n | n << 2) & 0x33;
  return (n | n << 1) & 0x55;
}

export function streetOrder(items, tile) {
  if (items.length <= 16) return items;
  const bin = (v, start, end) => spread(Math.max(0, Math.min(15, Math.floor(16 * (v - start) / (end - start)))));
  const bins = new Array(256);
  for (const item of items) {
    const k = bin(item.x, tile.x0, tile.x1) | bin(item.z, tile.z0, tile.z1) << 1;
    (bins[k] ??= []).push(item);
  }
  const sorted = [];
  for (const bin of bins) if (bin) for (const item of bin) sorted.push(item);
  return sorted;
}

// A batch ends after a complete building or group of fixtures. Bounds
// come from the actual float vertices, including wires to adjacent tiles,
// projecting roofs and sloped foundations. Record exclusive index ends.
export function addBatch(parts, end, mask = 0) {
  const start = parts.at(-1)?.end ?? 0;
  if (end > start) parts.push({ start, end, mask, box: new Box3() });
}

const never = () => false;
function findRange(data, frustum, hidden, behind = never) {
  const parts = data.parts;
  let i = 0;
  let j = parts.length - 1;
  while (i <= j && ((parts[i].mask & hidden) || !frustum.intersectsBox(parts[i].box) || behind(parts[i].box))) i++;
  if (i > j) {
    data.start = data.count = 0;
  } else {
    while (j > i && ((parts[j].mask & hidden) || !frustum.intersectsBox(parts[j].box) || behind(parts[j].box))) j--;
    data.start = parts[i].start;
    data.count = parts[j].end - data.start;
  }
  return data;
}

function drawVisible(_renderer, _scene, camera) {
  const data = batches.get(this);
  planes.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld));
  const range = findRange(data, planes, this.material.uniforms?.uHide?.value ?? 0, hiddenBox);
  this.geometry.setDrawRange(range.start, range.count);
}

export function batchCityMesh(mesh, parts) { finish(batchSteps(mesh, parts)); }

/** The same, in slices for a block that streams in: pauses after every 30,000 corners. */
export function* batchSteps(mesh, parts) {
  const { index, attributes } = mesh.geometry;
  if (!index?.count || parts.at(-1)?.end !== index.count) return;
  const pos = attributes.position.array, indices = index.array;
  const whole = new Box3();
  let measured = 0;
  for (const { start, end, box } of parts) {
    const { min, max } = box;
    for (let i = start; i < end; i++) {
      const k = indices[i] * 3;
      const x = pos[k], y = pos[k + 1], z = pos[k + 2];
      if (x < min.x) min.x = x;
      if (x > max.x) max.x = x;
      if (y < min.y) min.y = y;
      if (y > max.y) max.y = y;
      if (z < min.z) min.z = z;
      if (z > max.z) max.z = z;
    }
    box.expandByScalar(.1);
    whole.union(box);
    if ((measured += end - start) > 30000) { measured = 0; yield; }
  }
  mesh.geometry.boundingBox = whole;
  batches.set(mesh, { parts, start: 0, count: index.count });
  mesh.onBeforeRender = drawVisible;
}

// Only the world-space static meshes opt in. Shadows must never inherit
// geometry.drawRange from the last colour pass (including mirror cameras).
const identity = new Matrix4();
export function shadowBatch(mesh, frustum) {
  const data = batches.get(mesh);
  if (!data || !mesh.matrixWorld.equals(identity)) return null;
  return findRange(data, frustum, 0);
}
