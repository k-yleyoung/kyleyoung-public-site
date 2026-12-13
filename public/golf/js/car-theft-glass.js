// Front door windows for the car-theft window smash. The chassis glass is one finish (aFinish 2); this marks
// which side panes are the front door windows so a per-car `glass: {left, right}` (0..1, vehicles-view.js
// aGlassBreak) can break just that pane through the existing glass damage in vehicle-paint.js (over .62 the
// toughened pane crumbles out of the frame). Geometry work on a BufferGeometry, once per chassis batch.
//
// The coupe and rally (chassis kinds without authored doors) also get front doors cut here when the caller names the
// kind and the geometry already has a blank `aDoor` (vehicles-view.js tagDoorGlass, near and mid bodies): the side
// skin round the front pane is clipped at the door seams and tagged with the door and its front hinge, so
// vehicle-paint.js swings it open like a lofted body's door. Each door gets an inner trim panel, and the cabin a
// floor, dash, headliner, rear bulkhead and two front seats, seen through the open door.
import { BufferAttribute } from 'three';

const SIDE = 0.55; // |normal.x| above this is side glass, as vehicle-paint.js decides
/** Chassis kinds whose front doors are cut to swing (the lofted car-body.js bodies author their own). */
export const CUT_KINDS = new Set(['coupe', 'rally']);
const CABIN = [0.058, 0.056, 0.055]; // car-body.js interior trim
const FLOOR = [0.032, 0.031, 0.03];
const SEAT = [0.075, 0.07, 0.066];

/**
 * Add a per-vertex `aDoorGlass` attribute: -1 on the left (driver's) front door window, +1 on the right one, 0
 * elsewhere. A door window is the front-most connected side pane on that side.
 * @param {import('three').BufferGeometry} geometry with position, normal and aFinish
 * @returns {{left: number, right: number}} vertices marked per side (for tests)
 */
export function markDoorGlass(geometry, { kind = null } = {}) {
  const pos = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const finish = geometry.getAttribute('aFinish');
  const n = pos?.count ?? 0;
  const mark = new Float32Array(n);
  const counts = { left: 0, right: 0 };
  if (!pos || !normal || !finish || !n) {
    if (pos) geometry.setAttribute('aDoorGlass', new BufferAttribute(mark, 1));
    return counts;
  }
  const index = geometry.index?.array ?? null;
  const tris = index ? index.length / 3 : n / 3;
  const at = (t, k) => (index ? index[t * 3 + k] : t * 3 + k);
  // Union-find over side-glass vertices that share a position.
  const parent = new Int32Array(n).fill(-1);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  const byPoint = new Map();
  const key = (i) => `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
  const glassTri = [];
  for (let t = 0; t < tris; t++) {
    const a = at(t, 0), b = at(t, 1), c = at(t, 2);
    let ok = true, side = 0;
    for (const i of [a, b, c]) {
      const nx = normal.getX(i);
      if (finish.getX(i) !== 2 || Math.abs(nx) <= SIDE) { ok = false; break; }
      side += Math.sign(nx);
    }
    if (!ok || Math.abs(side) < 3) continue;
    for (const i of [a, b, c]) {
      if (parent[i] < 0) parent[i] = i;
      const k = key(i);
      const other = byPoint.get(k);
      if (other === undefined) byPoint.set(k, i); else join(other, i);
    }
    join(a, b); join(a, c);
    glassTri.push(a, b, c);
  }
  // Panes: centroid z (forward is -z), side and area.
  const panes = new Map();
  for (let j = 0; j < glassTri.length; j += 3) {
    const [a, b, c] = [glassTri[j], glassTri[j + 1], glassTri[j + 2]];
    const r = find(a);
    let p = panes.get(r);
    if (!p) { p = { z: 0, w: 0, side: Math.sign(normal.getX(a)), area: 0 }; panes.set(r, p); }
    const ux = pos.getX(b) - pos.getX(a), uy = pos.getY(b) - pos.getY(a), uz = pos.getZ(b) - pos.getZ(a);
    const vx = pos.getX(c) - pos.getX(a), vy = pos.getY(c) - pos.getY(a), vz = pos.getZ(c) - pos.getZ(a);
    const area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    p.z += area * (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    p.w += area;
    p.area += area;
  }
  const front = { [-1]: null, [1]: null };
  for (const [root, p] of panes) {
    if (p.area < 0.05) continue; // vents and slivers
    const z = p.z / p.w;
    const best = front[p.side];
    if (!best || z < best.z) front[p.side] = { root, z };
  }
  const pane = { [-1]: null, [1]: null };
  for (let j = 0; j < glassTri.length; j++) {
    const i = glassTri[j];
    const r = find(i);
    for (const s of [-1, 1]) {
      if (front[s]?.root === r && mark[i] === 0) {
        mark[i] = s;
        counts[s < 0 ? 'left' : 'right']++;
        const b = pane[s] ??= { z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity, x: 0, n: 0 };
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
        b.x += Math.abs(x); b.n++;
      }
    }
  }
  geometry.setAttribute('aDoorGlass', new BufferAttribute(mark, 1));
  const doors = geometry.getAttribute('aDoor');
  if (doors && CUT_KINDS.has(kind) && !geometry.index && pane[-1] && pane[1] && blank(doors)) {
    for (const s of [-1, 1]) pane[s].x /= pane[s].n;
    cutDoors(geometry, pane);
  }
  return counts;
}

function blank(attr) {
  const a = attr.array;
  for (let i = 0; i < a.length; i++) if (a[i] !== 0) return false;
  return true;
}

/** The door outline on side `s` from its front pane: seams fore and aft, the belt at the pane top, the sill. */
export function doorOutline(pos, b, s) {
  const len = b.z1 - b.z0;
  if (!(len > 0.3 && len < 1.7)) return null;
  const zF = b.z0 - 0.07, zB = b.z1 + 0.05, xIn = 0.55 * b.x;
  let floor = Infinity, outer = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = s * pos.getX(i), z = pos.getZ(i);
    if (x < xIn || z < zF || z > zB) continue;
    floor = Math.min(floor, pos.getY(i));
    outer = Math.max(outer, x);
  }
  if (!Number.isFinite(floor) || !(b.y0 - floor > 0.2)) return null;
  return { s, zF, zB, yS: floor + 0.12, yT: b.y1 + 0.004, xIn, outer, inner: b.x };
}

/**
 * Cut and tag both front doors. Attributes are extended in place (the same attribute objects, so a caller holding one
 * sees the longer array); every original triangle keeps its slot and the pieces past the first are appended.
 */
function cutDoors(geometry, pane) {
  const pos = geometry.getAttribute('position');
  const doors = [-1, 1].map((s) => doorOutline(pos, pane[s], s));
  if (!doors[0] || !doors[1]) return;
  const names = Object.keys(geometry.attributes);
  const attrs = names.map((name) => geometry.getAttribute(name));
  const data = attrs.map((a) => Array.from(a.array));
  const discrete = names.map((name) => name === 'aFinish' || name === 'aDoor' || name === 'aDoorGlass');
  const P = data[names.indexOf('position')];
  const nIdx = names.indexOf('normal');
  let verts = pos.count;
  const lerpVertex = (i, j, t) => {
    for (let k = 0; k < attrs.length; k++) {
      const n = attrs[k].itemSize, d = data[k];
      const near = t < 0.5 ? i : j;
      for (let c = 0; c < n; c++) {
        const v = discrete[k] ? d[near * n + c] : d[i * n + c] + (d[j * n + c] - d[i * n + c]) * t;
        d.push(attrs[k].array instanceof Float32Array || discrete[k] ? v : Math.round(v));
      }
      if (k === nIdx) {
        const o = verts * 3, l = Math.hypot(d[o], d[o + 1], d[o + 2]) || 1;
        d[o] /= l; d[o + 1] /= l; d[o + 2] /= l;
      }
    }
    return verts++;
  };
  // Does triangle t reach into the door's box (the side skin between the seams, sill to belt)?
  const touches = (t, door) => {
    let x = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let c = 0; c < 3; c++) {
      const o = t[c] * 3;
      x = Math.max(x, door.s * P[o]);
      y0 = Math.min(y0, P[o + 1]); y1 = Math.max(y1, P[o + 1]);
      z0 = Math.min(z0, P[o + 2]); z1 = Math.max(z1, P[o + 2]);
    }
    return x > door.xIn * 0.8 && z1 > door.zF - 1e-4 && z0 < door.zB + 1e-4 && y1 > door.yS - 1e-4 && y0 < door.yT + 1e-4;
  };
  // Split the triangles in `tris` that cross the plane coord(axis) = at; the rest pass through.
  const v = [0, 0, 0], front = [], back = [];
  const split = (tris, axis, at, door) => {
    const out = [];
    for (const t of tris) {
      if (!touches(t, door)) { out.push(t); continue; }
      let pos = 0, neg = 0;
      for (let c = 0; c < 3; c++) { v[c] = P[t[c] * 3 + axis] - at; if (v[c] > 1e-6) pos++; else if (v[c] < -1e-6) neg++; }
      if (!pos || !neg) { out.push(t); continue; }
      front.length = 0; back.length = 0;
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3], va = v[k], vb = v[(k + 1) % 3];
        (va >= 0 ? front : back).push(a);
        if ((va > 1e-6 && vb < -1e-6) || (va < -1e-6 && vb > 1e-6)) {
          const m = lerpVertex(a, b, va / (va - vb));
          front.push(m); back.push(m);
        }
      }
      for (const poly of [front, back]) for (let k = 1; k + 1 < poly.length; k++) out.push([poly[0], poly[k], poly[k + 1]]);
    }
    return out;
  };
  const triCount = pos.count / 3;
  const pieces = [];
  for (let t = 0; t < triCount; t++) {
    const own = [t * 3, t * 3 + 1, t * 3 + 2];
    let list = [own];
    for (const door of doors) {
      if (list.length === 1 && !touches(list[0], door)) continue;
      list = split(list, 2, door.zF, door);
      list = split(list, 2, door.zB, door);
      list = split(list, 1, door.yS, door);
      list = split(list, 1, door.yT, door);
    }
    pieces.push(list);
  }
  // Lay the pieces out: the first in the triangle's own slot, the rest after the originals.
  const order = new Array(triCount);
  const extra = [];
  pieces.forEach((list, t) => { order[t] = list[0]; for (let k = 1; k < list.length; k++) extra.push(list[k]); });
  const tris = order.concat(extra);
  const out = data.map((d, k) => new Array(tris.length * 3 * attrs[k].itemSize));
  tris.forEach((tri, t) => tri.forEach((i, c) => {
    for (let k = 0; k < attrs.length; k++) {
      const n = attrs[k].itemSize;
      for (let e = 0; e < n; e++) out[k][(t * 3 + c) * n + e] = data[k][i * n + e];
    }
  }));
  const at = (name) => out[names.indexOf(name)];
  const O = at('position'), D = at('aDoor');
  // Tag the door triangles.
  for (let t = 0; t < tris.length; t++) {
    const v = t * 9;
    const cx = (O[v] + O[v + 3] + O[v + 6]) / 3, cy = (O[v + 1] + O[v + 4] + O[v + 7]) / 3, cz = (O[v + 2] + O[v + 5] + O[v + 8]) / 3;
    for (const door of doors) {
      if (door.s * cx < door.xIn || cz < door.zF || cz > door.zB || cy < door.yS || cy > door.yT) continue;
      for (let c = 0; c < 3; c++) {
        const o = (t * 3 + c) * 4;
        D[o] = door.s < 0 ? 1 : 2; D[o + 1] = door.s * (door.outer + 0.01); D[o + 2] = door.zF;
      }
    }
  }
  // Extra triangles: copies of vertex 0 with a position, normal, colour and door of their own.
  const add = [];
  const quad = (a, b, c, d, n, colour, door = null) => { for (const p of [a, b, c, a, c, d]) add.push({ p, n, colour, door }); };
  // The door card behind each door skin, below the window, swinging with the door.
  for (const door of doors) {
    const x = door.s * (door.outer - 0.07), belt = pane[door.s].y0 - 0.02;
    const a = [x, door.yS + 0.04, door.zF + 0.03], b = [x, door.yS + 0.04, door.zB - 0.03], c = [x, belt, door.zB - 0.03], d = [x, belt, door.zF + 0.03];
    if (door.s < 0) quad(a, b, c, d, [1, 0, 0], CABIN, door); else quad(a, d, c, b, [-1, 0, 0], CABIN, door);
  }
  const [L, R] = doors;
  const x0 = -(L.outer - 0.08), x1 = R.outer - 0.08;
  const zF = Math.min(L.zF, R.zF) + 0.05, zB = Math.max(L.zB, R.zB), yS = Math.max(L.yS, R.yS) + 0.02, yT = Math.min(L.yT, R.yT) + 0.02;
  quad([x0, yS, zF], [x0, yS, zB + 0.7], [x1, yS, zB + 0.7], [x1, yS, zF], [0, 1, 0], FLOOR); // floor
  quad([x0, yT, zF], [x1, yT, zF], [x1, yT, zB + 0.7], [x0, yT, zB + 0.7], [0, -1, 0], CABIN); // headliner
  quad([x0, yS, zF], [x1, yS, zF], [x1, yT, zF], [x0, yT, zF], [0, 0, 1], FLOOR); // dash and footwell
  quad([x0, yS, zB + 0.7], [x0, yT, zB + 0.7], [x1, yT, zB + 0.7], [x1, yS, zB + 0.7], [0, 0, -1], CABIN); // behind the seats
  for (const side of [-1, 1]) {
    const xm = side * 0.42 * Math.min(L.inner, R.inner), w = 0.24;
    const z1 = zB - 0.1, z0 = z1 - 0.5, yc = yS + 0.3, yb = yT - 0.14;
    quad([xm - w, yc, z0], [xm - w, yc, z1], [xm + w, yc, z1], [xm + w, yc, z0], [0, 1, 0], SEAT); // cushion
    quad([xm - w, yS, z0], [xm - w, yc, z0], [xm + w, yc, z0], [xm + w, yS, z0], [0, 0, -1], SEAT);
    quad([xm - w, yc, z1], [xm - w, yb, z1 + 0.06], [xm + w, yb, z1 + 0.06], [xm + w, yc, z1], [0, 0.1, -1], SEAT); // back
    quad([xm - w, yb, z1 + 0.06], [xm - w, yb, z1 + 0.18], [xm + w, yb, z1 + 0.18], [xm + w, yb, z1 + 0.06], [0, 1, 0], SEAT);
  }
  const total = tris.length * 3 + add.length;
  attrs.forEach((a, k) => {
    const n = a.itemSize;
    const arr = new a.array.constructor(total * n);
    for (let i = 0; i < out[k].length; i++) arr[i] = out[k][i];
    const name = names[k];
    add.forEach((e, j) => {
      const o = (tris.length * 3 + j) * n;
      for (let c = 0; c < n; c++) arr[o + c] = out[k][c];
      if (name === 'position') arr.set(e.p, o);
      else if (name === 'normal') arr.set(e.n, o);
      else if (name === 'color') arr.set(e.colour, o);
      else if (name === 'aFinish') arr[o] = 0;
      else if (name === 'aDoorGlass') arr[o] = 0;
      else if (name === 'aDoor') {
        arr.fill(0, o, o + 4);
        if (e.door) { arr[o] = e.door.s < 0 ? 1 : 2; arr[o + 1] = e.door.s * (e.door.outer + 0.01); arr[o + 2] = e.door.zF; }
      }
    });
    a.array = arr;
    a.count = total;
    a.needsUpdate = true;
  });
}
