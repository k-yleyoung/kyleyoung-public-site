// Front door windows for the car-theft window smash. The chassis glass is one finish (aFinish 2); this marks
// which side panes are the front door windows so a per-car `glass: {left, right}` (0..1, vehicles-view.js
// aGlassBreak) can break just that pane through the existing glass damage in vehicle-paint.js (over .62 the
// toughened pane crumbles out of the frame). Geometry work on a BufferGeometry, once per chassis batch.
import { BufferAttribute } from 'three';

const SIDE = 0.55; // |normal.x| above this is side glass, as vehicle-paint.js decides

/**
 * Add a per-vertex `aDoorGlass` attribute: -1 on the left (driver's) front door window, +1 on the right one, 0
 * elsewhere. A door window is the front-most connected side pane on that side.
 * @param {import('three').BufferGeometry} geometry with position, normal and aFinish
 * @returns {{left: number, right: number}} vertices marked per side (for tests)
 */
export function markDoorGlass(geometry) {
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
  for (const i of glassTri) {
    const r = find(i);
    for (const s of [-1, 1]) {
      if (front[s]?.root === r && mark[i] === 0) {
        mark[i] = s;
        counts[s < 0 ? 'left' : 'right']++;
      }
    }
  }
  geometry.setAttribute('aDoorGlass', new BufferAttribute(mark, 1));
  return counts;
}
