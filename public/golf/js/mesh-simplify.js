// Fewer triangles for a mesh seen from far enough that nobody can tell: edges collapse, cheapest first, while the
// surface stays within `error` metres of where it was (quadric error metric, Garland and Heckbert 1997, written for
// this game). A corner only ever moves onto another corner, so sizes and silhouettes keep their real points.
// Edges between two colours, and open edges, count as walls that must not move either.
import * as THREE from 'three';

const KEEP = ['normal', 'color', 'aFinish'];

/** Adds the squared distance to plane (a, b, c, d), times w, to the ten numbers of quadric q at o. */
function addPlane(Q, o, a, b, c, d, w) {
  Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d;
  Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d;
  Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d;
}

/**
 * @param {THREE.BufferGeometry} geometry any triangle mesh; `position`, `normal`, `color` and `aFinish` are kept
 * @param {{error: number, underside?: boolean}} options `error` in the mesh's own units; `underside: false` drops
 *   faces that look straight down
 * @returns {THREE.BufferGeometry} non-indexed
 */
export function simplify(geometry, { error, underside = true }) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const from = source.attributes, P = from.position.array, corners = P.length / 3;
  // Weld corners by place; faces keep their own colours and normals per corner.
  const ids = new Map(), xyz = [], corner = new Int32Array(corners);
  for (let i = 0; i < corners; i++) {
    const key = Math.round(P[i * 3] * 2e3) + ',' + Math.round(P[i * 3 + 1] * 2e3) + ',' + Math.round(P[i * 3 + 2] * 2e3);
    let id = ids.get(key);
    if (id === undefined) { ids.set(key, id = xyz.length / 3); xyz.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
    corner[i] = id;
  }
  const count = xyz.length / 3, Q = new Float64Array(count * 10), around = Array.from({ length: count }, () => new Set());
  const shade = from.color?.array, finish = from.aFinish?.array;
  const paint = f => { const c = f * 3; return (shade ? [0, 1, 2].map(k => Math.round(((shade[c * 3 + k] + shade[c * 3 + 3 + k] + shade[c * 3 + 6 + k]) / 3) * 40)).join() : '') + (finish ? ':' + finish[c] : ''); };
  const faces = [], paints = [];
  const face = (u, v, w) => {
    const ax = xyz[v * 3] - xyz[u * 3], ay = xyz[v * 3 + 1] - xyz[u * 3 + 1], az = xyz[v * 3 + 2] - xyz[u * 3 + 2];
    const bx = xyz[w * 3] - xyz[u * 3], by = xyz[w * 3 + 1] - xyz[u * 3 + 1], bz = xyz[w * 3 + 2] - xyz[u * 3 + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z);
    return l > 1e-10 ? [x / l, y / l, z / l, l / 2] : null;
  };
  const edges = new Map();
  for (let f = 0; f < corners / 3; f++) {
    const t = [corner[f * 3], corner[f * 3 + 1], corner[f * 3 + 2]], n = face(...t);
    if (!n || (!underside && n[1] < -.9)) continue;
    const id = faces.length, c = paint(f);
    faces.push({ t, from: f }); paints.push(c);
    for (let k = 0; k < 3; k++) {
      around[t[k]].add(id);
      addPlane(Q, t[k] * 10, n[0], n[1], n[2], -(n[0] * xyz[t[0] * 3] + n[1] * xyz[t[0] * 3 + 1] + n[2] * xyz[t[0] * 3 + 2]), 1);
      const u = t[k], v = t[(k + 1) % 3], key = u < v ? u * count + v : v * count + u;
      const e = edges.get(key);
      if (e) { e.faces++; if (e.paint !== c) e.wall = true; } else edges.set(key, { u, v, n, paint: c, faces: 1, wall: false });
    }
  }
  for (const e of edges.values()) {
    if (e.faces === 2 && !e.wall) continue;
    // A wall through the edge, square to the face: sliding along it is free, leaving it is not.
    const dx = xyz[e.v * 3] - xyz[e.u * 3], dy = xyz[e.v * 3 + 1] - xyz[e.u * 3 + 1], dz = xyz[e.v * 3 + 2] - xyz[e.u * 3 + 2];
    const x = dy * e.n[2] - dz * e.n[1], y = dz * e.n[0] - dx * e.n[2], z = dx * e.n[1] - dy * e.n[0], l = Math.hypot(x, y, z) || 1;
    for (const p of [e.u, e.v]) addPlane(Q, p * 10, x / l, y / l, z / l, -(x * xyz[p * 3] + y * xyz[p * 3 + 1] + z * xyz[p * 3 + 2]) / l, 1);
  }
  const cost = (u, v) => { // of moving u onto v
    const x = xyz[v * 3], y = xyz[v * 3 + 1], z = xyz[v * 3 + 2]; let sum = 0;
    for (const o of [u * 10, v * 10]) sum += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x
      + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9];
    return Math.max(0, sum);
  };
  const flips = (u, v) => {
    for (const f of around[u]) {
      const { t } = faces[f];
      if (t.includes(v)) continue;
      const a = face(...t), b = face(...t.map(p => p === u ? v : p));
      if (!b || (a && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < .5)) return true;
    }
    return false;
  };
  // A binary heap of [cost, u, v, version of u, version of v].
  const heap = [], version = new Int32Array(count), limit = error * error;
  const push = item => { let i = heap.push(item) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= item[0]) break; heap[i] = heap[p]; i = p; } heap[i] = item; };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  const offer = (u, v) => { const a = cost(u, v), b = cost(v, u); if (a <= limit) push([a, u, v, version[u], version[v]]); if (b <= limit) push([b, v, u, version[v], version[u]]); };
  for (const e of edges.values()) offer(e.u, e.v);
  const alive = new Uint8Array(faces.length).fill(1);
  while (heap.length) {
    const [, u, v, a, b] = pop();
    if (version[u] !== a || version[v] !== b || !around[u].size || flips(u, v)) continue;
    for (let k = 0; k < 10; k++) Q[v * 10 + k] += Q[u * 10 + k];
    for (const f of around[u]) {
      const { t } = faces[f];
      if (t.includes(v)) { alive[f] = 0; for (const p of t) if (p !== u) around[p].delete(f); continue; }
      t[t.indexOf(u)] = v;
      around[v].add(f);
    }
    around[u].clear();
    version[u]++; version[v]++;
    const near = new Set();
    for (const f of around[v]) for (const p of faces[f].t) if (p !== v) near.add(p);
    for (const p of near) offer(p, v);
  }
  // Each kept face shows its own colour; a corner that moved keeps its normal unless the face turned under it.
  const kept = faces.filter((_, f) => alive[f]), out = new THREE.BufferGeometry();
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
