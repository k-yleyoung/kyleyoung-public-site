// Static city meshes still use one draw per cell or tile. Keep contiguous
// ranges together so the camera can pick the ones in sight, and each sun cascade
// can skip the ends of the index buffer, without rewriting or uploading indices.
import { Box3, Frustum, Matrix4, Mesh, Sphere, Vector3 } from 'three';
import { hiddenBox } from './behind-buildings.js';
import { finish } from './stream-work.js';

const batches = new WeakMap();
const clip = new Matrix4();
const planes = new Frustum();
const identity = new Matrix4();
const eye = new Vector3();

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
// `from` and `to`: drawn only when the camera is that far away (m), for thin things and their simpler distant shape.
// Distant shapes go last in the index: without WEBGL_multi_draw the near ones serve at any distance.
export function addBatch(parts, end, mask = 0, from = 0, to = Infinity) {
  const start = parts.at(-1)?.end ?? 0;
  if (end > start) parts.push({ start, end, mask, from, to, box: new Box3() });
}

const never = () => false;
function findRange(data, frustum, hidden, behind = never) {
  const parts = data.parts;
  let i = 0;
  let j = parts.length - 1;
  while (j >= 0 && parts[j].from) j--;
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

// Several stretches of one index in one draw call (WEBGL_multi_draw): a street's furniture is in sight here and there,
// and one stretch from the first piece to the last took everything in between along.
const PIECES = 192;
/** Stretches with fewer corners than this between them are drawn as one: a stretch of its own costs about as much. */
const JOIN = 600;
const counts = new Int32Array(PIECES), offsets = new Int32Array(PIECES), wrapped = new WeakSet();
let pieces = 0, several = null; // of the mesh being drawn: from its onBeforeRender to its onAfterRender

function drawsPieces(gl) {
  if (wrapped.has(gl)) return;
  wrapped.add(gl);
  const { drawElements } = gl;
  gl.drawElements = function (mode, count, type, offset) {
    if (pieces) several.multiDrawElementsWEBGL(mode, counts, 0, type, offsets, 0, pieces);
    else drawElements.call(gl, mode, count, type, offset);
  };
}

/** Collects the stretches in sight (in corners) and returns how many corners they have together. */
function findPieces(data, frustum, hidden, eye) {
  let all = 0, end = -Infinity;
  pieces = 0;
  for (const part of data.parts) {
    if ((part.mask & hidden) || !frustum.intersectsBox(part.box)) continue;
    if (part.from || part.to < Infinity) { const away = part.box.distanceToPoint(eye); if (away < part.from || away >= part.to) { end = -Infinity; continue; } } // never drawn along
    if (hiddenBox(part.box)) continue;
    if (pieces && (part.start - end < JOIN || pieces === PIECES)) {
      const more = part.end - offsets[pieces - 1] - counts[pieces - 1];
      counts[pieces - 1] += more;
      all += more;
    } else {
      offsets[pieces] = part.start;
      counts[pieces++] = part.end - part.start;
      all += part.end - part.start;
    }
    end = part.end;
  }
  return all;
}

function drawVisible(renderer, _scene, camera) {
  const data = batches.get(this), { geometry } = this, hidden = this.material.uniforms?.uHide?.value ?? 0;
  planes.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld));
  if (!renderer?.extensions?.has('WEBGL_multi_draw')) {
    const range = findRange(data, planes, hidden, hiddenBox);
    geometry.setDrawRange(range.start, range.count);
    return;
  }
  const all = findPieces(data, planes, hidden, eye.setFromMatrixPosition(camera.matrixWorld));
  if (pieces < 2) {
    geometry.setDrawRange(pieces ? offsets[0] : 0, all);
    pieces = 0;
    return;
  }
  drawsPieces(renderer.getContext());
  several = renderer.extensions.get('WEBGL_multi_draw'); // another one after the graphics were lost
  const bytes = geometry.index.array.BYTES_PER_ELEMENT;
  for (let i = 0; i < pieces; i++) offsets[i] *= bytes;
  geometry.setDrawRange(0, all); // what three.js counts; the stretches are drawn in its place
}

function drawn() { pieces = 0; }

// A block's own box can be in sight while none of its pieces is. A draw call of no triangles costs as much as any other.
function anyInSight(frustum) {
  if (!Mesh.prototype.intersectsFrustum.call(this, frustum)) return false; // with what stands behind buildings left out
  if (!this.matrixWorld.equals(identity)) return true;
  const hidden = this.material.uniforms?.uHide?.value ?? 0;
  for (const { mask, from, box } of batches.get(this).parts) if (!from && !(mask & hidden) && frustum.intersectsBox(box) && !hiddenBox(box)) return true;
  return false;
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
  mesh.geometry.boundingSphere ??= whole.getBoundingSphere(new Sphere());
  batches.set(mesh, { parts, start: 0, count: index.count });
  mesh.onBeforeRender = drawVisible;
  mesh.onAfterRender = drawn;
  mesh.intersectsFrustum = anyInSight;
}

// Only the world-space static meshes opt in. Shadows must never inherit
// geometry.drawRange from the last colour pass (including mirror cameras).
export function shadowBatch(mesh, frustum) {
  const data = batches.get(mesh);
  if (!data || !mesh.matrixWorld.equals(identity)) return null;
  return findRange(data, frustum, 0);
}
