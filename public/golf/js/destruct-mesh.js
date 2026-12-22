// Damaged versions of a building's own geometry: the built house is clipped where its walls broke (jagged holes
// with framing, brick toothing, hanging siding, a lit room behind), its roof sags over the damage, fire chars it,
// and a collapse leaves broken wall stubs under a fallen roof and a rubble mound. Output goes into the same
// GeoBuffer the city merges per cell, so the damaged house keeps its materials, lighting, fog and shadows.
import { GeoBuffer, MAT, buildBuilding } from './houses.js';

// ---------- small helpers ----------

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function lin(hex) {
  const c = parseInt(hex.slice(1), 16);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
}
export function rngFor(seed) {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash3 = (x, y, z) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

const C = {
  stud: lin('#b08a5c'), studDark: lin('#7a5c3c'), drywall: lin('#d9d3c6'), insulation: lin('#d9a7a0'),
  floorWood: lin('#6e4f35'), concrete: lin('#8d8a84'), ceiling: lin('#e4dfd4'), plaster: lin('#c9c1b2'),
  brick: lin('#8e4b37'), mortar: lin('#a59d90'), metal: lin('#8b9196'), glass: lin('#9fb3b8'), shingle: lin('#3c3b3a'),
  soot: lin('#1b1714'), ash: lin('#4a4640'), ember: lin('#5a2a12'), furniture: [lin('#5b5f6a'), lin('#7c5a3e'), lin('#a49a86'), lin('#4f6b5a')],
};
const THICK = { frame: 0.15, stucco: 0.17, veneer: 0.25, metal: 0.1, masonry: 0.33, concrete: 0.3 };
const WALL_MATS = new Set([MAT.BRICK, MAT.SIDING, MAT.STONE, MAT.STUCCO, MAT.METAL, MAT.BLOCK, MAT.WOOD, MAT.VARIEGATED_BRICK, MAT.BLENDED_BRICK,
  MAT.WEATHERED_CONCRETE, MAT.PLAIN, MAT.CONCRETE]);
const GARAGE_MATS = new Set([MAT.GARAGE, MAT.SECTIONAL_GARAGE, MAT.ROLL_UP]);
const ROOF_MATS = new Set([MAT.SHINGLE, MAT.TILE, MAT.METALROOF, MAT.MEMBRANE]);

// ---------- intact geometry (cached) ----------

const intactCache = new Map(); // `${id}:${lod}` -> {buf, result}
const pinned = new Map(); // the same, for damaged buildings: kept while they are damaged (every rebuild clips them)
const CACHE_LIMIT = 24;
let intactSource = null;

/**
 * Where to find a building already built by the city (worldview.js keeps each near building's buffer): a function
 * (b, lod) -> {buf, result} | null. Saves building it a second time when it is first described or damaged.
 */
export function setIntactSource(fn) { intactSource = typeof fn === 'function' ? fn : null; }

/**
 * The building as the city would draw it, built from its original outline (`poly0`) even after its collision
 * outline has been notched. Cached per id and level of detail.
 */
export function intactBuilding(b, poly0, opts, lod) {
  const key = `${b.id}:${lod}:${opts?.style ? 's' : ''}`;
  const kept = pinned.get(key);
  if (kept) return kept;
  const hit = intactCache.get(key);
  if (hit) { intactCache.delete(key); intactCache.set(key, hit); return hit; }
  let entry = null;
  try { entry = intactSource?.(b, lod) ?? null; } catch { entry = null; }
  if (!entry?.buf?.idx) {
    const buf = new GeoBuffer();
    const poly = b.poly;
    b.poly = poly0;
    let result;
    try { result = buildBuilding(buf, b, { ...opts, lod }); } finally { b.poly = poly; }
    entry = { buf, result };
  }
  intactCache.set(key, entry);
  while (intactCache.size > CACHE_LIMIT) intactCache.delete(intactCache.keys().next().value);
  return entry;
}

/** Keep a damaged building's intact geometry out of the cache's eviction (the view calls it on first damage). */
export function pinBuilding(id) {
  for (const [key, entry] of intactCache) if (key.startsWith(`${id}:`)) pinned.set(key, entry);
}

export function forgetBuilding(id) {
  for (const key of [...intactCache.keys()]) if (key.startsWith(`${id}:`)) intactCache.delete(key);
  for (const key of [...pinned.keys()]) if (key.startsWith(`${id}:`)) pinned.delete(key);
}

/**
 * Weak openings and levels found in the built geometry, for the damage state: garage doors (any garage door
 * material) and wide ground-floor glass on non-houses, each as {kind, a:[x,z], b:[x,z], y0, y1}; plus floor and
 * wall top heights.
 */
export function describeGeometry(buf, result, building, frames) {
  const parts = [];
  const spans = new Map(); // `${edge}:${kind}` -> [{t0,t1,y0,y1}]
  const { pos, mat, idx } = buf;
  const floor = Number.isFinite(result?.floor) ? result.floor : null;
  const residential = building.kind === 'house' || building.kind === 'garage' || building.kind === 'shed';
  for (let i = 0; i < idx.length; i += 3) {
    const m = mat[idx[i]];
    const garage = GARAGE_MATS.has(m);
    const glass = !residential && m === MAT.GLASS;
    if (!garage && !glass) continue;
    let x = 0, y0 = Infinity, y1 = -Infinity, z = 0;
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k] * 3;
      x += pos[v] / 3; z += pos[v + 2] / 3;
      y0 = Math.min(y0, pos[v + 1]); y1 = Math.max(y1, pos[v + 1]);
    }
    if (glass && floor != null && y0 > floor + 1.2) continue;
    // Nearest wall line within 0.7 m.
    let best = null;
    for (const f of frames) {
      if (f.length < 0.5) continue;
      const dx = x - f.a[0], dz = z - f.a[1];
      const along = dx * f.dir[0] + dz * f.dir[1], depth = dx * f.inward[0] + dz * f.inward[1];
      if (along < -0.2 || along > f.length + 0.2 || Math.abs(depth) > 0.7) continue;
      if (!best || Math.abs(depth) < Math.abs(best.depth)) best = { f, along, depth };
    }
    if (!best) continue;
    let t0 = Infinity, t1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k] * 3;
      const along = (pos[v] - best.f.a[0]) * best.f.dir[0] + (pos[v + 2] - best.f.a[1]) * best.f.dir[1];
      t0 = Math.min(t0, along); t1 = Math.max(t1, along);
    }
    const key = `${best.f.index}:${garage ? 'garage-door' : 'storefront'}`;
    if (!spans.has(key)) spans.set(key, []);
    spans.get(key).push({ t0, t1, y0, y1 });
  }
  for (const [key, list] of spans) {
    const [edge, kind] = key.split(':');
    const f = frames[+edge];
    list.sort((a, b) => a.t0 - b.t0);
    let cur = null;
    const flush = () => {
      if (!cur || cur.t1 - cur.t0 < (kind === 'garage-door' ? 1.6 : 1.8)) return;
      const a = [f.a[0] + f.dir[0] * cur.t0, f.a[1] + f.dir[1] * cur.t0];
      const b = [f.a[0] + f.dir[0] * cur.t1, f.a[1] + f.dir[1] * cur.t1];
      parts.push({ kind, a, b, y0: cur.y0, y1: cur.y1 });
    };
    for (const s of list) {
      if (cur && s.t0 <= cur.t1 + 0.12) { cur.t1 = Math.max(cur.t1, s.t1); cur.y0 = Math.min(cur.y0, s.y0); cur.y1 = Math.max(cur.y1, s.y1); }
      else { flush(); cur = { ...s }; }
    }
    flush();
  }
  const eave = Number.isFinite(result?.eave) && result.eave > 1 && result.eave < 60 ? result.eave : null;
  const wallTop = floor != null && eave != null ? floor + eave : null;
  return { parts, floor, wallTop, porches: floor != null ? findPorches(buf, building, frames, floor) : [] };
}

/** Open porches: roof built more than 0.75 m outside a wall (eaves are less), and the slim posts under it. */
function findPorches(buf, building, frames, floor) {
  const { pos, mat, idx } = buf;
  const poly = building.poly;
  const roofs = new Map(); // edge -> {t0, t1, out, y0, y1}
  const cells = new Map(); // quantised xz -> {x, z, y0, y1, n, ok}
  const place = (x, z) => {
    let best = null;
    for (const f of frames) {
      if (f.length < 1) continue;
      const dx = x - f.a[0], dz = z - f.a[1];
      const along = dx * f.dir[0] + dz * f.dir[1], depth = dx * f.inward[0] + dz * f.inward[1];
      if (along < -0.8 || along > f.length + 0.8 || depth > -0.3 || depth < -4.5) continue;
      if (!best || depth > best.depth) best = { f, along, depth };
    }
    return best;
  };
  const inside = (x, z) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const m = mat[a];
    const x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, y = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
    const z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
    if (y < floor - 0.5 || y > floor + 6) continue;
    const at = place(x, z);
    if (!at || inside(x, z)) continue;
    if (ROOF_MATS.has(m) && y > floor + 1.9 && at.depth < -0.75) {
      const key = at.f.index;
      const r = roofs.get(key) ?? { t0: Infinity, t1: -Infinity, out: 0, y0: Infinity, y1: -Infinity, n: 0 };
      for (const v of [a, b, c]) {
        const along = (pos[v * 3] - at.f.a[0]) * at.f.dir[0] + (pos[v * 3 + 2] - at.f.a[1]) * at.f.dir[1];
        const depth = (pos[v * 3] - at.f.a[0]) * at.f.inward[0] + (pos[v * 3 + 2] - at.f.a[1]) * at.f.inward[1];
        r.t0 = Math.min(r.t0, along); r.t1 = Math.max(r.t1, along); r.out = Math.max(r.out, -depth);
        r.y0 = Math.min(r.y0, pos[v * 3 + 1]); r.y1 = Math.max(r.y1, pos[v * 3 + 1]);
      }
      r.n++;
      roofs.set(key, r);
    } else if (m !== MAT.BRICK && m !== MAT.STONE && m !== MAT.VARIEGATED_BRICK && m !== MAT.BLENDED_BRICK && !ROOF_MATS.has(m) && at.depth < -0.4) {
      for (const v of [a, b, c]) {
        const vx = pos[v * 3], vy = pos[v * 3 + 1], vz = pos[v * 3 + 2];
        const key = `${Math.round(vx / 0.3)},${Math.round(vz / 0.3)}`;
        const cell = cells.get(key) ?? { x0: vx, x1: vx, z0: vz, z1: vz, y0: vy, y1: vy, edge: at.f.index };
        cell.x0 = Math.min(cell.x0, vx); cell.x1 = Math.max(cell.x1, vx); cell.z0 = Math.min(cell.z0, vz); cell.z1 = Math.max(cell.z1, vz);
        cell.y0 = Math.min(cell.y0, vy); cell.y1 = Math.max(cell.y1, vy);
        cells.set(key, cell);
      }
    }
  }
  const porches = [];
  for (const [edge, r] of roofs) {
    if (r.n < 2 || r.t1 - r.t0 < 1 || r.out < 0.9) continue;
    const f = frames[edge];
    const t0 = Math.max(0, r.t0), t1 = Math.min(f.length, r.t1);
    if (t1 - t0 < 0.8) continue;
    const posts = [];
    for (const c of cells.values()) {
      if (c.edge !== edge || c.y1 - c.y0 < 1.6 || c.y0 > floor + 1.2 || c.x1 - c.x0 > 0.45 || c.z1 - c.z0 > 0.45) continue;
      const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2;
      const along = (x - f.a[0]) * f.dir[0] + (z - f.a[1]) * f.dir[1], depth = (x - f.a[0]) * f.inward[0] + (z - f.a[1]) * f.inward[1];
      if (along < t0 - 0.4 || along > t1 + 0.4 || -depth > r.out + 0.2 || -depth < 0.5) continue;
      if (posts.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.45)) continue;
      posts.push([x, z]);
    }
    porches.push({ edge, a: [f.a[0] + f.dir[0] * t0, f.a[1] + f.dir[1] * t0], b: [f.a[0] + f.dir[0] * t1, f.a[1] + f.dir[1] * t1],
      depth: Math.min(4.5, r.out), deck: floor, beam: r.y0, top: r.y1, posts });
  }
  return porches;
}

// ---------- clipping ----------

// Clip vertex: x y z nx ny nz r g b u v eave
function readVertex(src, i) {
  const p = i * 3, u = i * 2;
  return [src.pos[p], src.pos[p + 1], src.pos[p + 2], src.nrm[p], src.nrm[p + 1], src.nrm[p + 2],
    src.col[p], src.col[p + 1], src.col[p + 2], src.uv[u], src.uv[u + 1], src.eave[i]];
}
function readVertexInto(src, i, out) {
  const p = i * 3, u = i * 2;
  out[0] = src.pos[p]; out[1] = src.pos[p + 1]; out[2] = src.pos[p + 2];
  out[3] = src.nrm[p]; out[4] = src.nrm[p + 1]; out[5] = src.nrm[p + 2];
  out[6] = src.col[p]; out[7] = src.col[p + 1]; out[8] = src.col[p + 2];
  out[9] = src.uv[u]; out[10] = src.uv[u + 1]; out[11] = src.eave[i];
  return out;
}
function lerpVertex(a, b, t) {
  const out = new Array(12);
  for (let k = 0; k < 12; k++) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}
/** Split a convex polygon by d(v) >= 0: returns [inside, outside]. */
function split(poly, d) {
  const inside = [], outside = [];
  const n = poly.length;
  const ds = poly.map(d);
  // Nothing (or only a sliver on the plane) outside: keep it whole, so cell boundaries leave no zero-area seams.
  if (!ds.some(x => x < -1e-6)) return [poly, outside];
  if (!ds.some(x => x > 1e-6)) return [inside, poly];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], da = ds[i], db = ds[(i + 1) % n];
    if (da >= 0) inside.push(a); else outside.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const v = lerpVertex(a, b, da / (da - db));
      inside.push(v);
      outside.push(v);
    }
  }
  return [inside, outside];
}
/** A box in a wall frame: u along (ux,uz) from (ox,oz), w across (wx,wz), and a world y range. */
export function region(ox, oz, ux, uz, wx, wz, u0, u1, w0, w1, y0, y1) {
  const corners = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(([u, w]) => [ox + ux * u + wx * w, oz + uz * u + wz * w]);
  const xs = corners.map(c => c[0]), zs = corners.map(c => c[1]);
  return { ox, oz, ux, uz, wx, wz, u0, u1, w0, w1, y0, y1, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
}
const planes = [
  (R) => (v) => (v[0] - R.ox) * R.ux + (v[2] - R.oz) * R.uz - R.u0,
  (R) => (v) => R.u1 - ((v[0] - R.ox) * R.ux + (v[2] - R.oz) * R.uz),
  (R) => (v) => (v[0] - R.ox) * R.wx + (v[2] - R.oz) * R.wz - R.w0,
  (R) => (v) => R.w1 - ((v[0] - R.ox) * R.wx + (v[2] - R.oz) * R.wz),
  (R) => (v) => v[1] - R.y0,
  (R) => (v) => R.y1 - v[1],
];
function touches(poly, R) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const v of poly) {
    if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0];
    if (v[1] < y0) y0 = v[1]; if (v[1] > y1) y1 = v[1];
    if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2];
  }
  return !(x1 < R.box[0] || x0 > R.box[2] || z1 < R.box[1] || z0 > R.box[3] || y1 < R.y0 || y0 > R.y1);
}
function removeRegions(poly, regions, k, emit) {
  for (; k < regions.length; k++) if (touches(poly, regions[k])) break;
  if (k >= regions.length) { emit(poly); return; }
  const R = regions[k];
  let inside = poly;
  for (const plane of planes) {
    const [inn, out] = split(inside, plane(R));
    if (out.length >= 3) removeRegions(out, regions, k + 1, emit);
    inside = inn;
    if (inside.length < 3) return;
  }
}

/**
 * Copy `src` into `dst` without whatever lies inside `regions`, deforming and tinting each vertex with
 * `shape(v)` (v = clip vertex, mutate in place). Triangles away from every region keep their shared vertices.
 */
export function copyClipped(src, dst, regions, shape = null, keepTri = null) {
  const map = new Int32Array(src.pos.length / 3).fill(-1);
  const cellId = dst.cellId ?? 0;
  const push = (v, m) => {
    if (shape) shape(v, m);
    dst.pos.push(v[0], v[1], v[2]);
    dst.nrm.push(v[3], v[4], v[5]);
    dst.col.push(v[6], v[7], v[8]);
    dst.uv.push(v[9], v[10]);
    dst.mat.push(m);
    dst.cell.push(cellId);
    dst.eave.push(clamp(Math.round(v[11]), 0, 255));
    return dst.pos.length / 3 - 1;
  };
  const { idx, mat, pos } = src;
  const scratch = new Array(12);
  const keep = (k) => {
    if (map[k] < 0) map[k] = push(readVertexInto(src, k, scratch), mat[k]);
    return map[k];
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const m = mat[a];
    if (keepTri && !keepTri(src, a, b, c, m)) continue;
    // Bounds straight from the positions: most triangles meet no region and are copied without clip vertices.
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
    const z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
    let hit = false;
    for (const R of regions) {
      if (!(x1 < R.box[0] || x0 > R.box[2] || z1 < R.box[1] || z0 > R.box[3] || y1 < R.y0 || y0 > R.y1)) { hit = true; break; }
    }
    if (!hit) {
      const ka = keep(a), kb = keep(b), kc = keep(c);
      dst.idx.push(ka, kb, kc);
      continue;
    }
    const tri = [readVertex(src, a), readVertex(src, b), readVertex(src, c)];
    removeRegions(tri, regions, 0, (poly) => {
      const base = dst.pos.length / 3;
      for (const v of poly) push(v, m);
      for (let j = 1; j < poly.length - 1; j++) dst.idx.push(base, base + j, base + j + 1);
    });
  }
}

// ---------- geometry primitives ----------

/** An oriented box: centre (x, y, z), size along (ux,uz) l, up h, across d, rotated `tilt` about the along axis. */
function chunk(buf, x, y, z, ux, uz, l, h, d, color, mat, { tilt = 0, roll = 0, eave = null } = {}) {
  const wx = -uz, wz = ux;
  const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const P = (a, b, c) => {
    // a along, b up, c across; roll about the across axis, tilt about the along axis
    let A = a * cr - b * sr, B = a * sr + b * cr;
    const B2 = B * ct - c * st, Cc = B * st + c * ct;
    return [x + ux * A + wx * Cc, y + B2, z + uz * A + wz * Cc];
  };
  const hl = l / 2, hh = h / 2, hd = d / 2;
  const v = [P(-hl, -hh, -hd), P(hl, -hh, -hd), P(hl, hh, -hd), P(-hl, hh, -hd), P(-hl, -hh, hd), P(hl, -hh, hd), P(hl, hh, hd), P(-hl, hh, hd)];
  const quad = (i, j, k, m2) => buf.face([v[i], v[j], v[k], v[m2]], color, mat, [[0, 0], [l, 0], [l, h], [0, h]], eave);
  quad(0, 1, 2, 3); quad(5, 4, 7, 6); quad(4, 0, 3, 7); quad(1, 5, 6, 2); quad(3, 2, 6, 7); quad(4, 5, 1, 0);
}

const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Average colour and the most common wall material of wall triangles inside a region (for matching fragments). */
function wallSample(src, R) {
  const key = `${R.box.map(v => v.toFixed(1)).join(',')}:${R.y0.toFixed(1)}:${R.y1.toFixed(1)}`;
  const cache = src.samples ?? (src.samples = new Map());
  let hit = cache.get(key);
  if (!hit) {
    hit = scanWall(src, R);
    if (cache.size > 64) cache.clear();
    cache.set(key, hit);
  }
  return hit;
}
function scanWall(src, R) {
  const { idx, mat, pos, col, nrm } = src;
  let r = 0, g = 0, b = 0, n = 0;
  const counts = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    const m = mat[a];
    if (!WALL_MATS.has(m) || Math.abs(nrm[a * 3 + 1]) > 0.3) continue;
    const x = (pos[a * 3] + pos[idx[i + 1] * 3] + pos[idx[i + 2] * 3]) / 3;
    const z = (pos[a * 3 + 2] + pos[idx[i + 1] * 3 + 2] + pos[idx[i + 2] * 3 + 2]) / 3;
    const y = (pos[a * 3 + 1] + pos[idx[i + 1] * 3 + 1] + pos[idx[i + 2] * 3 + 1]) / 3;
    if (x < R.box[0] || x > R.box[2] || z < R.box[1] || z > R.box[3] || y < R.y0 || y > R.y1 + 1) continue;
    r += col[a * 3]; g += col[a * 3 + 1]; b += col[a * 3 + 2]; n++;
    counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  let best = MAT.PLAIN, most = 0;
  for (const [m, c] of counts) if (c > most) { most = c; best = m; }
  return { color: n ? [r / n, g / n, b / n] : C.plaster, mat: best };
}

/** Leave out the glass of window panes shot out (rec.panes boxes); null when none are. */
function shotPanes(panes) {
  if (!panes?.length) return null;
  return (src, a, b, c, m) => {
    if (m !== MAT.GLASS) return true;
    const p = src.pos;
    const x = (p[a * 3] + p[b * 3] + p[c * 3]) / 3, y = (p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1]) / 3;
    const z = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3;
    for (const { box: q } of panes) {
      if (x >= q[0] - 0.03 && x <= q[3] + 0.03 && y >= q[1] - 0.03 && y <= q[4] + 0.03 && z >= q[2] - 0.03 && z <= q[5] + 0.03) return false;
    }
    return true;
  };
}

/**
 * The window pane at a point on a building's wall, from its intact geometry: the glass triangle the point lies on
 * (within 0.25 m of its plane) and the coplanar glass touching it. {key, box: [x0, y0, z0, x1, y1, z1]} or null.
 */
export function paneAt(src, x, y, z) {
  const { idx, mat, pos, nrm } = src;
  let hit = -1, best = 0.25;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    if (mat[a] !== MAT.GLASS) continue;
    const b = idx[i + 1], c = idx[i + 2];
    const x0 = Math.min(pos[a * 3], pos[b * 3], pos[c * 3]), x1 = Math.max(pos[a * 3], pos[b * 3], pos[c * 3]);
    const y0 = Math.min(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]), y1 = Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]);
    const z0 = Math.min(pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]), z1 = Math.max(pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]);
    if (y < y0 - 0.05 || y > y1 + 0.05 || x < x0 - 0.3 || x > x1 + 0.3 || z < z0 - 0.3 || z > z1 + 0.3) continue;
    const nx = nrm[a * 3], nz = nrm[a * 3 + 2];
    if (Math.abs(nrm[a * 3 + 1]) > 0.5) continue;
    const plane = Math.abs((x - pos[a * 3]) * nx + (z - pos[a * 3 + 2]) * nz);
    // Along the wall the point must fall within the triangle's span.
    const tx = -nz, tz = nx;
    const along = x * tx + z * tz;
    const s0 = Math.min(pos[a * 3] * tx + pos[a * 3 + 2] * tz, pos[b * 3] * tx + pos[b * 3 + 2] * tz, pos[c * 3] * tx + pos[c * 3 + 2] * tz);
    const s1 = Math.max(pos[a * 3] * tx + pos[a * 3 + 2] * tz, pos[b * 3] * tx + pos[b * 3 + 2] * tz, pos[c * 3] * tx + pos[c * 3 + 2] * tz);
    if (along < s0 - 0.02 || along > s1 + 0.02 || plane >= best) continue;
    best = plane;
    hit = i;
  }
  if (hit < 0) return null;
  // Grow to the coplanar glass that touches it (the other half of the pane, divided lights).
  const a = idx[hit];
  const nx = nrm[a * 3], nz = nrm[a * 3 + 2];
  const d0 = pos[a * 3] * nx + pos[a * 3 + 2] * nz;
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const add = (i) => { for (const v of [idx[i], idx[i + 1], idx[i + 2]]) for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], pos[v * 3 + k]); box[k + 3] = Math.max(box[k + 3], pos[v * 3 + k]); } };
  add(hit);
  const first = box.slice();
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < idx.length; i += 3) {
      const v = idx[i];
      if (mat[v] !== MAT.GLASS || Math.abs(nrm[v * 3] * nx + nrm[v * 3 + 2] * nz) < 0.95) continue;
      if (Math.abs(pos[v * 3] * nx + pos[v * 3 + 2] * nz - d0) > 0.04) continue;
      let touch = false;
      for (const w of [idx[i], idx[i + 1], idx[i + 2]]) {
        const px = pos[w * 3], py = pos[w * 3 + 1], pz = pos[w * 3 + 2];
        if (px >= box[0] - 0.02 && px <= box[3] + 0.02 && py >= box[1] - 0.02 && py <= box[4] + 0.02 && pz >= box[2] - 0.02 && pz <= box[5] + 0.02) { touch = true; break; }
      }
      if (touch) add(i);
    }
  }
  // A whole window at most: glass running on past that (a band of lights) breaks by the triangle that was hit.
  if (box[4] - box[1] > 3.2 || Math.hypot(box[3] - box[0], box[5] - box[2]) > 3.2) box.splice(0, 6, ...first);
  const key = box.map(v => v.toFixed(2)).join(',');
  // The pane's plane (outward normal, offset) and its extent along the wall and up it, for the empty frame.
  const tx = -nz, tz = nx;
  const ends = [[box[0], box[2]], [box[3], box[2]], [box[0], box[5]], [box[3], box[5]]].map(([x, z]) => x * tx + z * tz);
  return { key, box, quad: [nx, nz, d0, Math.min(...ends), Math.max(...ends), box[1], box[4]] };
}

/**
 * Shot-out panes (rec.panes with a quad [nx, nz, d, s0, s1, y0, y1]): the dark room behind the empty frame and a
 * few jagged teeth of glass left in it.
 */
function emptyPanes(buf, panes, rng) {
  const dark = [0.03, 0.027, 0.025];
  for (const p of panes ?? []) {
    const q = p.quad;
    if (!q || !q.every(Number.isFinite)) continue;
    const [nx, nz, d, s0, s1, y0, y1] = q;
    const tx = -nz, tz = nx;
    const P = (sv, y, off) => [tx * sv + nx * (d + off), y, tz * sv + nz * (d + off)];
    const both = (pts, col, mat) => { buf.face(pts, col, mat); buf.face(pts.slice().reverse(), col, mat); };
    both([P(s0, y0, -0.05), P(s1, y0, -0.05), P(s1, y1, -0.05), P(s0, y1, -0.05)], dark, MAT.PLAIN);
    const w = s1 - s0, h = y1 - y0;
    if (w < 0.15 || h < 0.15) continue;
    const teeth = (a, b, inward) => {
      const n = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < n; k++) {
        const t0 = rng() * 0.8, t1 = Math.min(1, t0 + 0.12 + rng() * 0.25), tm = (t0 + t1) / 2 + (rng() - 0.5) * 0.1;
        const len = 0.06 + rng() * Math.min(0.28, Math.min(w, h) * 0.35);
        const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const [u0, v0] = at(t0), [u1, v1] = at(t1), [um, vm] = at(tm);
        both([P(u0, v0, 0.004), P(u1, v1, 0.004), P(um + inward[0] * len, vm + inward[1] * len, 0.004)], C.glass, MAT.GLASS);
      }
    };
    teeth([s0, y0], [s1, y0], [0, 1]);
    teeth([s0, y1], [s1, y1], [0, -1]);
    teeth([s0, y0], [s0, y1], [1, 0]);
    teeth([s1, y0], [s1, y1], [-1, 0]);
  }
}

// ---------- the damaged building ----------

/** A box with an arbitrary rotation (row-major 3x3 R), centre c and half extents h: baked rubble. */
export function orientedBox(buf, c, R, h, color, mat, eave = null) {
  const P = (a, b, d) => [c[0] + R[0] * a + R[1] * b + R[2] * d, c[1] + R[3] * a + R[4] * b + R[5] * d, c[2] + R[6] * a + R[7] * b + R[8] * d];
  const [x, y, z] = h;
  const v = [P(-x, -y, -z), P(x, -y, -z), P(x, y, -z), P(-x, y, -z), P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z)];
  const uvs = [[0, 0], [2 * x, 0], [2 * x, 2 * y], [0, 2 * y]];
  const quad = (i, j, k, m2, shade) => buf.face([v[i], v[j], v[k], v[m2]], shade === 1 ? color : scale(color, shade), mat, uvs, eave);
  quad(1, 0, 3, 2, 0.9); quad(4, 5, 6, 7, 0.9); quad(0, 4, 7, 3, 0.85); quad(5, 1, 2, 6, 0.85); quad(3, 7, 6, 2, 1); quad(0, 1, 5, 4, 0.6);
}

/** Roof sag from the bay grid, bilinear between bay centres (fallen or missing bays count as fully sagged/none). */
function baySag(rec) {
  const g = rec.bays;
  if (!g) return () => 0;
  const map = new Map();
  for (const p of rec.panels) map.set(p.i * 4096 + p.j, p);
  const at = (i, j) => {
    const p = map.get(i * 4096 + j);
    return !p ? 0 : p.state === 'fallen' ? 1 : p.sag;
  };
  return (x, z) => {
    const u = (x - g.x0) / g.size - 0.5, v = (z - g.z0) / g.size - 0.5;
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    return at(i, j) * (1 - fu) * (1 - fv) + at(i + 1, j) * fu * (1 - fv) + at(i, j + 1) * (1 - fu) * fv + at(i + 1, j + 1) * fu * fv;
  };
}

/**
 * Write the damaged building into `buf` (the same call shape as buildBuilding). `rec` is the damage record from
 * destruct-state.js; `extra.rubble` lists settled debris to bake in ({c, R, h, color, mat}). Returns the intact
 * build's result (signs dropped once it is down).
 */
export function buildDamaged(buf, b, opts, rec, ground, extra = {}) {
  const lod = opts?.lod === 'far' ? 'far' : 'near';
  const { buf: src, result } = intactBuilding(b, rec.poly0, opts, lod);
  const rng = rngFor((rec.id | 0) * 977 + rec.version * 13);
  const near = lod === 'near';
  const floor = rec.floor;
  const wallTop = rec.wallTop;
  const rubble = extra.rubble ?? [];
  if (rec.collapsed) {
    buildRuin(buf, src, rec, ground, rng, near);
    bakeRubble(buf, rubble, near);
    return { ...result, signs: [], damaged: true };
  }
  const regions = [];
  const holes = [];
  const thick = THICK[rec.material] ?? 0.16;
  const R = (f, u0, u1, w0, w1, y0, y1) => region(f.a[0], f.a[1], f.dir[0], f.dir[1], f.inward[0], f.inward[1], u0, u1, w0, w1, y0, y1);
  for (const s of rec.sections) {
    const f = rec.frames[s.edge];
    const up = rec.uppers[s.index];
    if (s.fallen) {
      // The whole section went over: a ragged stub stays.
      regions.push(R(f, s.t0 - 0.02, s.t1 + 0.02, -0.6, thick + 0.12, s.fallY0 ?? floor + 0.6, wallTop + 0.4));
      if (near) for (let k = 0; k < 3; k++) {
        const u = s.t0 + rng() * s.length;
        regions.push(R(f, u, Math.min(s.t1 + 0.02, u + 0.3 + rng() * 0.6), -0.6, thick + 0.12, (s.fallY0 ?? floor + 0.6) - 0.2 - rng() * 0.5, wallTop));
      }
      continue;
    }
    if (up?.state === 'fallen' && s.state !== 'broken') {
      regions.push(R(f, s.t0, s.t1, -0.6, thick + 0.12, up.y0 ?? floor + 0.5, wallTop + 0.4));
      continue;
    }
    if (s.state !== 'broken') continue;
    const g = Math.min(ground(s.a[0], s.a[1]), ground(s.b[0], s.b[1]));
    const yb = Math.min(g, floor) - 0.7;
    const yt = up?.state === 'fallen' ? wallTop + 0.4 : floor + s.y1;
    const depth = Math.max(thick + 0.05, s.depth);
    const main = R(f, s.t0, s.t1, -0.5, depth + 0.02, yb, yt);
    const hole = { s, f, g, yb, yt: Math.min(yt, wallTop), depth, main, sample: wallSample(src, main), open: up?.state === 'fallen', sag: up?.sag ?? 0 };
    holes.push(hole);
    regions.push(main);
    if (near && s.kind !== 'garage-door' && !hole.open) {
      // Bites out of the edge of the hole so it reads as torn, not cut.
      const bites = 3 + Math.floor(rng() * 4);
      for (let k = 0; k < bites; k++) {
        const side = rng();
        if (side < 0.5) {
          const u = s.t0 + rng() * (s.t1 - s.t0 - 0.3);
          const w = 0.25 + rng() * 0.7;
          regions.push(R(f, u, Math.min(s.t1 + 0.25, u + w), -0.5, thick + 0.04, yt - 0.05, Math.min(wallTop - 0.15, yt + 0.12 + rng() * 0.45)));
        } else {
          const left = side < 0.75;
          const reach = 0.08 + rng() * 0.3;
          const ya = yb + 0.7 + rng() * (yt - yb - 0.9), yh = 0.25 + rng() * 0.9;
          regions.push(R(f, left ? s.t0 - reach : s.t1 - 0.02, left ? s.t0 + 0.02 : s.t1 + reach, -0.5, thick + 0.04, ya, Math.min(yt, ya + yh)));
        }
      }
    }
  }
  // Roof bays that came down: their roof, ceiling and the top of the walls under them (eaves too at the edges).
  const g = rec.bays;
  for (const p of rec.panels) {
    if (p.state !== 'fallen') continue;
    const pad = (v, edge) => Math.abs(v - edge) < 0.05 ? 1.4 : 0.02;
    const x0 = p.x0 - pad(p.x0, g.x0), x1 = p.x1 + pad(p.x1, g.x1), z0 = p.z0 - pad(p.z0, g.z0), z1 = p.z1 + pad(p.z1, g.z1);
    regions.push(region(x0, z0, 1, 0, 0, 1, 0, x1 - x0, 0, z1 - z0, wallTop - 0.3 - rng() * 0.3, 1e4));
  }
  // Porches: fallen ones and knocked-out posts.
  for (const p of rec.porches) {
    const f = rec.frames[p.edge];
    if (p.state === 'fallen') {
      regions.push(R(f, p.t0 - 0.45, p.t1 + 0.45, -(p.depth + 0.6), -0.03, p.beam - 0.3, 1e4));
      for (const [x, z] of p.postsAt) regions.push(region(x - 0.3, z - 0.3, 1, 0, 0, 1, 0, 0.6, 0, 0.6, p.deck + 0.1 + rng() * 0.3, 1e4));
    } else {
      p.posts.forEach((fid, k) => {
        if (extra.fixtureState?.(fid) !== 'down') return;
        const [x, z] = p.postsAt[k];
        regions.push(region(x - 0.28, z - 0.28, 1, 0, 0, 1, 0, 0.56, 0, 0.56, p.deck + 0.12, p.beam - 0.02));
      });
    }
  }
  const sagAt = baySag(rec);
  const char = rec.char;
  const shape = (v, m) => {
    let dy = 0;
    for (const h of holes) {
      const { f, s } = h;
      const dx = v[0] - f.a[0], dz = v[2] - f.a[1];
      const along = dx * f.dir[0] + dz * f.dir[1], depth = dx * f.inward[0] + dz * f.inward[1];
      if (depth < -1.2 || depth > h.depth + 4) continue;
      const span = s.t1 - s.t0;
      const t = (along - s.t0) / span;
      if (v[1] > h.yt - 0.02 && t > -0.3 && t < 1.3) {
        const bump = Math.max(0, 1 - (2 * t - 1) ** 2);
        dy -= bump * (0.05 + 0.03 * span) * (1 + 4 * h.sag) * smooth(-1.2, 0, depth) * (v[1] < wallTop + 0.2 ? 1 : 0.6);
      }
    }
    if (v[1] > wallTop - 0.3) {
      const k = sagAt(v[0], v[2]);
      if (k > 0) dy -= k * 0.85 * clamp((v[1] - wallTop + 0.3) / 1.6 + 0.35, 0.35, 1.1);
    }
    for (const p of rec.porches) {
      if (p.state !== 'standing' || !(p.sag > 0.02)) continue;
      const f = rec.frames[p.edge];
      const dx = v[0] - f.a[0], dz = v[2] - f.a[1];
      const along = dx * f.dir[0] + dz * f.dir[1], out = -(dx * f.inward[0] + dz * f.inward[1]);
      if (along < p.t0 - 0.5 || along > p.t1 + 0.5 || out < 0.05 || out > p.depth + 0.7 || v[1] < p.deck + 0.4) continue;
      dy -= p.sag * 1.1 * clamp(out / p.depth, 0, 1.2) * smooth(p.deck + 0.4, p.beam, v[1]);
    }
    v[1] += dy;
    if (char > 0) {
      const high = smooth(floor, wallTop + 1.5, v[1]);
      const blotch = hash3(Math.floor(v[0] * 1.3), Math.floor(v[1] * 1.7), Math.floor(v[2] * 1.3));
      const k = clamp(char * (0.55 + 0.45 * high) * (0.75 + 0.5 * blotch), 0, 1) * (ROOF_MATS.has(m) ? 1 : 0.92);
      const soot = m === MAT.GLASS ? C.soot : mix(C.soot, C.ash, blotch * 0.5);
      v[6] = v[6] + (soot[0] - v[6]) * k; v[7] = v[7] + (soot[1] - v[7]) * k; v[8] = v[8] + (soot[2] - v[8]) * k;
    }
  };
  copyClipped(src, buf, regions, shape, shotPanes(rec.panes));
  if (near) emptyPanes(buf, rec.panes, rng);
  for (const h of holes) {
    if (near) holeDetail(buf, h, rec, thick, rng, ground);
    else farHole(buf, h, rec);
  }
  if (near) {
    for (const s of rec.sections) if (s.state === 'cracked' && !s.fallen) cracks(buf, rec, s, thick, rng);
    roofBreaks(buf, rec, rng, sagAt);
  }
  bakeRubble(buf, rubble, near);
  return { ...result, damaged: true };
}

/** Broken rafters and joists sticking out where a roof bay fell beside one still standing. */
function roofBreaks(buf, rec, rng, sagAt) {
  const g = rec.bays;
  if (!g || !rec.panels.some(p => p.state === 'fallen')) return;
  const map = new Map();
  for (const p of rec.panels) map.set(p.i * 4096 + p.j, p);
  const wood = scale(C.stud, 1 - 0.8 * rec.char);
  const y = rec.wallTop + 0.05;
  for (const p of rec.panels) {
    if (p.state !== 'standing') continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = map.get((p.i + di) * 4096 + p.j + dj);
      if (!q || q.state !== 'fallen') continue;
      const n = 3 + Math.floor(rng() * 3);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const ex = di ? (di > 0 ? p.x1 : p.x0) : p.x0 + (p.x1 - p.x0) * t;
        const ez = dj ? (dj > 0 ? p.z1 : p.z0) : p.z0 + (p.z1 - p.z0) * t;
        const len = 0.4 + rng() * 1.1;
        const ux = di || 0, uz = dj || 0;
        const droop = 0.25 + rng() * 0.6 + sagAt(ex, ez) * 0.6;
        chunk(buf, ex + ux * len * 0.4, y + rec.rise * 0.35 - droop * 0.4, ez + uz * len * 0.4, ux || 0.0001, uz, len, 0.18, 0.05, wood, MAT.WOOD,
          { roll: -droop * (ux || uz ? 1 : 0), tilt: (rng() - 0.5) * 0.3 });
      }
    }
  }
}

function bakeRubble(buf, rubble, near) {
  for (const r of rubble) {
    if (!near && Math.max(r.h[0], r.h[1], r.h[2]) < 0.4) continue;
    orientedBox(buf, r.c, r.R, r.h, r.color, r.mat);
  }
}

/** What a far viewer sees through a hole: a dark room. */
function farHole(buf, h, rec) {
  const { f, s, g, yt } = h;
  const back = Math.min(h.depth, 3);
  const P = (t, w, y) => [f.a[0] + f.dir[0] * t + f.inward[0] * w, y, f.a[1] + f.dir[1] * t + f.inward[1] * w];
  buf.face([P(s.t0, back, g), P(s.t1, back, g), P(s.t1, back, yt), P(s.t0, back, yt)], scale(C.drywall, 0.25), MAT.PLAIN, null, yt);
  buf.face([P(s.t0, 0.1, g + 0.03), P(s.t1, 0.1, g + 0.03), P(s.t1, back, g + 0.03), P(s.t0, back, g + 0.03)], scale(C.floorWood, 0.5), MAT.PLAIN, null, yt);
}

/** The broken edge of one hole: reveals, framing, hanging cladding, the room behind and the rubble. */
function holeDetail(buf, h, rec, thick, rng, ground) {
  const { f, s, g, yb, yt, depth, sample } = h;
  const P = (t, w, y) => [f.a[0] + f.dir[0] * t + f.inward[0] * w, y, f.a[1] + f.dir[1] * t + f.inward[1] * w];
  const at = (t, w) => [f.a[0] + f.dir[0] * t + f.inward[0] * w, f.a[1] + f.dir[1] * t + f.inward[1] * w];
  const [ux, uz] = f.dir;
  const frame = rec.material === 'frame' || rec.material === 'stucco' || rec.material === 'veneer';
  const garage = s.kind === 'garage-door';
  const store = s.kind === 'storefront';
  const masonry = rec.material === 'masonry' || rec.material === 'concrete' || rec.material === 'veneer';
  const charK = 1 - 0.8 * rec.char;
  const wallCol = scale(sample.color, charK);
  const ceilingY = Math.min(rec.wallTop - 0.12, Math.max(yt + 0.25, rec.floor + (garage ? 2.6 : 2.45)));
  const floorY = g + 0.035;
  const inside = garage ? 0.55 : 0.5;
  const room = Math.max(depth, thick + 0.4);
  const roomCol = (c) => scale(c, inside * charK);
  // Room behind: floor, back wall, side walls, ceiling. The eave value keeps it shaded like an interior.
  const floorCol = garage || rec.building.kind !== 'house' ? roomCol(C.concrete) : roomCol(C.floorWood);
  buf.face([P(s.t0, thick, floorY), P(s.t0, room, floorY), P(s.t1, room, floorY), P(s.t1, thick, floorY)], floorCol, garage ? MAT.CONCRETE : MAT.WOOD,
    [[0, 0], [0, room], [s.length, room], [s.length, 0]], ceilingY);
  const wallIn = roomCol(garage ? mix(C.drywall, C.stud, 0.25) : C.drywall);
  buf.face([P(s.t1, room, floorY), P(s.t0, room, floorY), P(s.t0, room, ceilingY), P(s.t1, room, ceilingY)], wallIn, MAT.PLAIN, null, ceilingY);
  buf.face([P(s.t0, thick, floorY), P(s.t0, room, floorY), P(s.t0, room, ceilingY), P(s.t0, thick, ceilingY)].reverse(), wallIn, MAT.PLAIN, null, ceilingY);
  buf.face([P(s.t1, room, floorY), P(s.t1, thick, floorY), P(s.t1, thick, ceilingY), P(s.t1, room, ceilingY)].reverse(), wallIn, MAT.PLAIN, null, ceilingY);
  buf.face([P(s.t0, thick, ceilingY), P(s.t1, thick, ceilingY), P(s.t1, room, ceilingY), P(s.t0, room, ceilingY)], roomCol(C.ceiling), MAT.PLAIN, null, ceilingY + 0.3);
  // A baseboard line and a couple of interior things knocked about.
  if (!garage) {
    const base = roomCol(C.ceiling);
    buf.face([P(s.t1, room - 0.01, floorY), P(s.t0, room - 0.01, floorY), P(s.t0, room - 0.01, floorY + 0.09), P(s.t1, room - 0.01, floorY + 0.09)], base, MAT.PLAIN, null, ceilingY);
    const items = 1 + Math.floor(rng() * 2);
    for (let k = 0; k < items; k++) {
      const t = s.t0 + 0.4 + rng() * Math.max(0.1, s.length - 0.8), w = room - 0.4 - rng() * Math.min(1, room * 0.4);
      const [x, z] = at(t, w);
      const col = roomCol(C.furniture[Math.floor(rng() * C.furniture.length)]);
      chunk(buf, x, floorY + 0.3, z, ux, uz, 0.6 + rng() * 0.9, 0.55 + rng() * 0.3, 0.45 + rng() * 0.4, col, MAT.PLAIN,
        { tilt: (rng() - 0.5) * 0.9, roll: (rng() - 0.5) * 0.5, eave: ceilingY });
    }
  } else {
    // A shelf along the back wall.
    const [x, z] = at((s.t0 + s.t1) / 2, room - 0.25);
    chunk(buf, x, floorY + 0.9, z, ux, uz, Math.min(2.4, s.length - 0.4), 1.8, 0.45, roomCol(C.studDark), MAT.WOOD, { eave: ceilingY });
  }
  // Reveals: the cut wall seen edge-on at both jambs and under the header.
  const brickJamb = masonry && !garage && !store;
  const revealCol = brickJamb ? scale(mix(C.brick, sample.color, 0.5), charK) : garage || store ? scale(C.studDark, charK) : scale(mix(C.stud, C.insulation, 0.35), charK);
  const revealMat = brickJamb ? MAT.BRICK : MAT.WOOD;
  buf.face([P(s.t0, 0, yb + 0.6), P(s.t0, thick, yb + 0.6), P(s.t0, thick, yt), P(s.t0, 0, yt)], revealCol, revealMat, [[0, 0], [thick, 0], [thick, yt - yb], [0, yt - yb]]);
  buf.face([P(s.t1, thick, yb + 0.6), P(s.t1, 0, yb + 0.6), P(s.t1, 0, yt), P(s.t1, thick, yt)], revealCol, revealMat, [[0, 0], [thick, 0], [thick, yt - yb], [0, yt - yb]]);
  const sag = 0.05 + 0.03 * s.length;
  const header = (t) => yt - Math.max(0, 1 - (2 * (t - s.t0) / s.length - 1) ** 2) * sag;
  const steps = 6;
  if (!h.open) for (let k = 0; k < steps; k++) {
    const ta = s.t0 + s.length * k / steps, tb = s.t0 + s.length * (k + 1) / steps;
    buf.face([P(ta, thick, header(ta)), P(tb, thick, header(tb)), P(tb, 0, header(tb)), P(ta, 0, header(ta))], revealCol, revealMat);
  }
  // Framing (wood-framed walls): a sagging doubled header, king studs, broken studs.
  if (frame && !garage && !store) {
    const studCol = scale(C.stud, charK);
    const w = thick - 0.08;
    if (!h.open) for (let k = 0; k < steps; k++) {
      const ta = s.t0 + s.length * k / steps, tb = s.t0 + s.length * (k + 1) / steps;
      const [x, z] = at((ta + tb) / 2, w);
      chunk(buf, x, (header(ta) + header(tb)) / 2 - 0.12, z, ux, uz, tb - ta + 0.01, 0.24, 0.09, studCol, MAT.WOOD, { roll: Math.atan2(header(tb) - header(ta), tb - ta) });
    }
    for (const t of [s.t0 + 0.03, s.t1 - 0.03]) {
      const [x, z] = at(t, w);
      chunk(buf, x, (floorY + header(t)) / 2, z, ux, uz, 0.045, header(t) - floorY, 0.09, studCol, MAT.WOOD);
    }
    for (let t = s.t0 + 0.41; t < s.t1 - 0.2; t += 0.406) {
      const kind = rng();
      if (kind < 0.42) continue;
      const [x, z] = at(t + (rng() - 0.5) * 0.06, w + (rng() - 0.3) * 0.25);
      if (kind < 0.7) {
        const len = 0.15 + rng() * 0.6;
        chunk(buf, x, floorY + len / 2, z, ux, uz, 0.045, len, 0.09, studCol, MAT.WOOD, { tilt: (rng() - 0.3) * 0.5 });
      } else if (kind < 0.88) {
        const len = 0.25 + rng() * 0.8, top = header(t) - 0.24;
        chunk(buf, x, top - len / 2, z, ux, uz, 0.045, len, 0.09, studCol, MAT.WOOD, { tilt: (rng() - 0.5) * 0.6 });
      } else {
        const len = 1.2 + rng() * 0.8;
        chunk(buf, x, floorY + len * 0.38, z, ux, uz, 0.045, len, 0.09, studCol, MAT.WOOD, { tilt: 0.5 + rng() * 0.5, roll: (rng() - 0.5) * 0.4 });
      }
    }
  }
  // Torn cladding: siding boards and drywall hanging from the header; bricks toothed at the jambs.
  if (!masonry && !garage && !store) {
    const strips = h.open ? 0 : 3 + Math.floor(rng() * 4);
    for (let k = 0; k < strips; k++) {
      const t = s.t0 + rng() * s.length, len = 0.3 + rng() * 0.9, drop = 0.15 + rng() * 0.35;
      const [x, z] = at(t, -0.03);
      const hang = 0.3 + rng() * 0.9;
      chunk(buf, x, header(t) - drop / 2 - 0.02, z, ux, uz, len, drop, 0.02, scale(wallCol, 0.92 + rng() * 0.1), sample.mat === MAT.PLAIN ? MAT.SIDING : sample.mat,
        { tilt: -hang, roll: (rng() - 0.5) * 0.5 });
    }
    for (let k = 0; k < (h.open ? 0 : 2); k++) {
      const t = s.t0 + 0.3 + rng() * (s.length - 0.6);
      const [x, z] = at(t, thick + 0.02);
      chunk(buf, x, header(t) - 0.35, z, ux, uz, 0.4 + rng() * 0.5, 0.6, 0.012, scale(C.drywall, 0.7 * charK), MAT.PLAIN, { tilt: 0.3 + rng() * 0.6 });
    }
    // Boards stuck out of the jambs at odd lengths.
    for (const side of [0, 1]) {
      const n = 2 + Math.floor(rng() * 3);
      for (let k = 0; k < n; k++) {
        const y = yb + 0.9 + rng() * (yt - yb - 1.1), len = 0.12 + rng() * 0.35;
        const t = side ? s.t1 - len / 2 + 0.02 : s.t0 + len / 2 - 0.02;
        const [x, z] = at(t, -0.02);
        chunk(buf, x, y, z, ux, uz, len, 0.17, 0.025, scale(wallCol, 0.95), sample.mat === MAT.PLAIN ? MAT.SIDING : sample.mat,
          { roll: (rng() - 0.5) * 0.25, tilt: -rng() * 0.4 });
      }
    }
  } else if (masonry && !store) {
    const brickCol = scale([MAT.BRICK, MAT.VARIEGATED_BRICK, MAT.BLENDED_BRICK].includes(sample.mat) ? sample.color : mix(C.brick, sample.color, 0.4), charK);
    const course = 0.077;
    for (const side of [0, 1]) {
      for (let y = Math.max(yb + 0.6, g + 0.05) + course / 2, row = 0; y < yt - 0.04; y += course, row++) {
        const teeth = (row % 2 ? 0.1 : 0) + Math.floor(rng() * 3) * 0.2;
        if (teeth < 0.05) continue;
        const t = side ? s.t1 - teeth / 2 : s.t0 + teeth / 2;
        const [x, z] = at(t, thick / 2);
        chunk(buf, x, y, z, ux, uz, teeth, course - 0.01, thick - 0.02, scale(brickCol, 0.9 + rng() * 0.15), MAT.PLAIN);
      }
    }
  }
  if (garage) {
    // The door: buckled panels hanging from the header and one lying inside.
    const doorCol = scale(sample.color, charK);
    const hang = 2 + Math.floor(rng() * 2);
    for (let k = 0; k < hang; k++) {
      const t0 = s.t0 + s.length * k / hang, t1 = s.t0 + s.length * (k + 1) / hang;
      const [x, z] = at((t0 + t1) / 2, 0.2 + k * 0.05);
      chunk(buf, x, yt - 0.3, z, ux, uz, t1 - t0 - 0.05, 0.53, 0.035, scale(doorCol, 0.9), MAT.SECTIONAL_GARAGE,
        { tilt: 0.6 + rng() * 0.6, roll: (rng() - 0.5) * 0.3 });
    }
    const [x, z] = at((s.t0 + s.t1) / 2 + (rng() - 0.5), Math.min(room - 0.8, 1.6 + rng()));
    chunk(buf, x, floorY + 0.1, z, ux, uz, s.length * 0.7, 0.06, 1.1, scale(doorCol, 0.85), MAT.SECTIONAL_GARAGE, { tilt: 1.35, roll: 0.12 });
  }
  if (store) {
    // Shards still in the frame.
    for (const side of [0, 1]) {
      const [x, z] = at(side ? s.t1 - 0.12 : s.t0 + 0.12, 0.05);
      chunk(buf, x, (yb + yt) / 2 + 0.6, z, ux, uz, 0.2, yt - yb - 1.6, 0.01, scale(C.glass, 0.8), MAT.PLAIN, { roll: side ? 0.15 : -0.15 });
    }
  }
  // Rubble on the floor: most outside the wall line, some inside, low enough to drive over.
  const pieces = Math.round(10 + s.length * 7);
  const palette = masonry ? [scale(C.brick, charK), scale(C.mortar, charK), wallCol] : [wallCol, scale(C.stud, charK), scale(C.drywall, 0.8 * charK), scale(C.insulation, charK)];
  for (let k = 0; k < pieces; k++) {
    const out = rng() < 0.6;
    const t = s.t0 - 0.4 + rng() * (s.length + 0.8);
    const w = out ? -0.2 - rng() * 1.8 : thick + rng() * Math.min(1.6, room - thick);
    const [x, z] = at(t, w);
    const gy = ground(x, z);
    const big = rng() < 0.2;
    const l = big ? 0.5 + rng() * 0.9 : 0.12 + rng() * 0.35, hh = big ? 0.04 + rng() * 0.06 : 0.05 + rng() * 0.1, d = big ? 0.15 + rng() * 0.3 : 0.08 + rng() * 0.2;
    const c = palette[Math.floor(rng() * palette.length)];
    const ang = rng() * Math.PI;
    chunk(buf, x, gy + hh * 0.45, z, Math.cos(ang), Math.sin(ang), l, hh, d, scale(c, 0.85 + rng() * 0.2), masonry && c !== wallCol ? MAT.PLAIN : MAT.WOOD,
      { tilt: (rng() - 0.5) * 0.5, roll: (rng() - 0.5) * 0.4 });
  }
}

/** Hairline cracks and sprung cladding on a section that took a hit but held. */
function cracks(buf, rec, s, thick, rng) {
  const f = rec.frames[s.edge];
  const hit = s.lastHit ?? { along: (s.t0 + s.t1) / 2, y: rec.floor + 0.7 };
  const P = (t, y) => [f.a[0] + f.dir[0] * t - f.inward[0] * 0.012, y, f.a[1] + f.dir[1] * t - f.inward[1] * 0.012];
  const dark = scale(C.soot, 1);
  const lines = 3 + Math.floor(rng() * 3);
  for (let k = 0; k < lines; k++) {
    let t = clamp(hit.along, s.t0 + 0.2, s.t1 - 0.2), y = clamp(hit.y, rec.floor + 0.2, rec.wallTop - 0.3);
    const ang = rng() * Math.PI * 2;
    for (let seg = 0; seg < 5; seg++) {
      const len = 0.15 + rng() * 0.25, a = ang + (rng() - 0.5) * 1.2;
      const t2 = clamp(t + Math.cos(a) * len, s.t0 + 0.05, s.t1 - 0.05), y2 = clamp(y + Math.sin(a) * len, rec.floor, rec.wallTop - 0.1);
      const wdt = 0.012 * (1 - seg / 6);
      const nx = -(y2 - y), ny = t2 - t, nl = Math.hypot(nx, ny) || 1;
      const ox = nx / nl * wdt, oy = ny / nl * wdt;
      buf.face([P(t - ox, y - oy), P(t2 - ox, y2 - oy), P(t2 + ox, y2 + oy), P(t + ox, y + oy)], dark, MAT.PLAIN);
      t = t2; y = y2;
    }
  }
}

/** A collapsed building: jagged wall stubs, the roof come down on a rubble mound, beams sticking out. */
function buildRuin(buf, src, rec, ground, rng, near) {
  const { poly0, floor, wallTop, collapsed } = rec;
  const shell = collapsed.style === 'shell';
  const xs = poly0.map(p => p[0]), zs = poly0.map(p => p[1]);
  const x0 = Math.min(...xs) - 2.6, x1 = Math.max(...xs) + 2.6, z0 = Math.min(...zs) - 2.6, z1 = Math.max(...zs) + 2.6;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const height = wallTop - floor;
  const regions = [];
  const cell = near ? 1.6 : 3.2;
  const inPoly = (x, z, pad = 0) => {
    let inside = false;
    for (let i = 0, j = poly0.length - 1; i < poly0.length; j = i++) {
      const [xi, zi] = poly0[i], [xj, zj] = poly0[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    if (inside || pad <= 0) return inside;
    for (let i = 0, j = poly0.length - 1; i < poly0.length; j = i++) {
      const [ax, az] = poly0[j], [bx, bz] = poly0[i];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < pad) return true;
    }
    return false;
  };
  if (shell) {
    regions.push(region(x0, z0, 1, 0, 0, 1, 0, x1 - x0, 0, z1 - z0, wallTop - 0.4 - rng() * 0.6, 1e4));
  } else {
    for (let x = x0; x < x1; x += cell) {
      for (let z = z0; z < z1; z += cell) {
        const mx = x + cell / 2, mz = z + cell / 2;
        if (!inPoly(mx, mz, 2.4)) continue;
        const edge = !inPoly(mx, mz, 0) ? 0.55 : 0;
        const cut = edge ? floor + 0.45 + rng() * 0.6 : floor + 0.3 + rng() * rng() * Math.min(2.4, height * 0.6);
        regions.push(region(x, z, 1, 0, 0, 1, 0, cell, 0, cell, cut, 1e4));
      }
    }
  }
  const charK = rec.char;
  const lean = collapsed.lean ?? [0, 0];
  const shape = (v, m) => {
    if (charK > 0) {
      const blotch = hash3(Math.floor(v[0]), Math.floor(v[1] * 2), Math.floor(v[2]));
      const k = clamp(charK * (0.7 + 0.4 * blotch), 0, 1);
      v[6] += (C.soot[0] - v[6]) * k; v[7] += (C.soot[1] - v[7]) * k; v[8] += (C.soot[2] - v[8]) * k;
    }
  };
  copyClipped(src, buf, regions, shape);
  if (shell) {
    // Fallen, charred roof timbers inside the shell.
    const beams = Math.round(clamp(rec.area / 6, 4, 30) * (near ? 1 : 0.4));
    for (let k = 0; k < beams; k++) {
      const x = cx + (rng() - 0.5) * (x1 - x0 - 6), z = cz + (rng() - 0.5) * (z1 - z0 - 6);
      if (!inPoly(x, z)) continue;
      const a = rng() * Math.PI;
      chunk(buf, x, ground(x, z) + 0.4 + rng() * 0.6, z, Math.cos(a), Math.sin(a), 2 + rng() * 3, 0.2, 0.12, scale(C.soot, 1.4), MAT.WOOD,
        { tilt: (rng() - 0.5) * 0.4, roll: (rng() - 0.5) * 0.7 });
    }
    return;
  }
  // The rubble mound: broken framing, drywall, bricks and shingles in a heap over the footprint.
  const masonry = rec.material === 'masonry' || rec.material === 'concrete' || rec.material === 'veneer';
  const sample = wallSample(src, region(x0, z0, 1, 0, 0, 1, 0, x1 - x0, 0, z1 - z0, floor, wallTop));
  const wallCol = scale(sample.color, 1 - 0.8 * charK);
  const palette = masonry ? [scale(C.brick, 1 - 0.8 * charK), scale(C.mortar, 1 - 0.7 * charK), wallCol, scale(C.stud, 1 - 0.8 * charK)]
    : [wallCol, scale(C.stud, 1 - 0.8 * charK), scale(C.drywall, 0.8 * (1 - 0.8 * charK)), scale(C.insulation, 1 - 0.8 * charK), scale(C.shingle, 1)];
  const count = Math.round(clamp(rec.area * (near ? 1.2 : 0.3), 24, near ? 260 : 60));
  for (let k = 0; k < count; k++) {
    const x = x0 + 1.6 + rng() * (x1 - x0 - 3.2), z = z0 + 1.6 + rng() * (z1 - z0 - 3.2);
    if (!inPoly(x, z, 1.4)) continue;
    const r = Math.hypot((x - cx) / ((x1 - x0) / 2), (z - cz) / ((z1 - z0) / 2));
    const top = ground(x, z) + Math.max(0.06, (1 - r) * (0.35 + height * 0.04)) * (0.6 + rng() * 0.6);
    const beam = rng() < 0.12;
    const a = rng() * Math.PI;
    const c = beam ? scale(C.stud, 1 - 0.8 * charK) : palette[Math.floor(rng() * palette.length)];
    const l = beam ? 1.6 + rng() * 2.6 : 0.2 + rng() * 0.7, h = beam ? 0.09 : 0.06 + rng() * 0.22, d = beam ? 0.19 : 0.12 + rng() * 0.45;
    chunk(buf, x, top - h * 0.3, z, Math.cos(a), Math.sin(a), l, h, d, scale(c, 0.8 + rng() * 0.3), beam ? MAT.WOOD : MAT.PLAIN,
      { tilt: (rng() - 0.5) * (beam ? 1.2 : 0.8), roll: (rng() - 0.5) * (beam ? 0.9 : 0.6) });
  }
}

/** Typical colours and materials of a building, for its debris: {wall, wallMat, roof, roofMat, trim}. */
export function paletteOf(src) {
  const { idx, mat, col, nrm } = src;
  const acc = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], m = mat[a];
    const kind = ROOF_MATS.has(m) ? 'roof' : WALL_MATS.has(m) && Math.abs(nrm[a * 3 + 1]) < 0.3 ? 'wall' : null;
    if (!kind) continue;
    const k = `${kind}:${m}`;
    const e = acc.get(k) ?? { kind, m, n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += col[a * 3]; e.g += col[a * 3 + 1]; e.b += col[a * 3 + 2];
    acc.set(k, e);
  }
  const best = (kind) => [...acc.values()].filter(e => e.kind === kind).sort((a, b) => b.n - a.n)[0];
  const w = best('wall'), r = best('roof');
  return {
    wall: w ? [w.r / w.n, w.g / w.n, w.b / w.n] : C.plaster, wallMat: w?.m ?? MAT.PLAIN,
    roof: r ? [r.r / r.n, r.g / r.n, r.b / r.n] : C.shingle, roofMat: r?.m ?? MAT.SHINGLE,
  };
}

export const DEBRIS_COLOURS = C;
export { THICK as WALL_THICKNESS };
