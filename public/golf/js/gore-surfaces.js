// Where blood lands besides the ground: building walls (the world's footprint queries) and
// vehicles (the meshes VehicleViews drew this frame). Used by hit-effects.js only at the moment
// of a hit, never per frame, so it may allocate a little.
import * as THREE from 'three';

const STEP = 0.12;

/**
 * The nearest building wall along a horizontal heading from (x, y, z), within `max` metres.
 * Open covers (carports, pavilions) and points above the eaves are not walls.
 * @returns {{t: number, x: number, z: number, nx: number, nz: number, y0: number, y1: number}|null}
 *   nx/nz is the wall's outward normal (facing back along the ray).
 */
export function wallAlong(world, x, y, z, dx, dz, max) {
  if (!world?.buildingAt) return null;
  const len = Math.hypot(dx, dz);
  if (!(len > 1e-6) || !(max > 0)) return null;
  const ux = dx / len, uz = dz / len;
  const solid = (px, pz) => {
    const b = world.buildingAt(px, pz);
    return b && b.kind !== 'carport' && b.kind !== 'pavilion' ? b : null;
  };
  if (solid(x, z)) return null;
  let prev = 0;
  for (let t = STEP; t <= max + 1e-9; t += STEP) {
    const b = solid(x + ux * t, z + uz * t);
    if (!b) { prev = t; continue; }
    let lo = prev, hi = t;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      if (solid(x + ux * mid, z + uz * mid)) hi = mid; else lo = mid;
    }
    const hx = x + ux * hi, hz = z + uz * hi;
    const edge = nearestEdge(b, hx, hz);
    if (!edge) return null;
    let { nx, nz } = edge;
    if (nx * ux + nz * uz > 0) { nx = -nx; nz = -nz; }
    const ground = world.terrainHeightAt?.(hx, hz) ?? world.heightAt(hx, hz);
    const y0 = ground, y1 = ground + (Number.isFinite(b.height) ? b.height : 6);
    if (y < y0 - .2 || y > y1 + .2) return null;
    return { t: hi, x: hx, z: hz, nx, nz, y0, y1 };
  }
  return null;
}

function nearestEdge(b, x, z) {
  let best = null, bestD = Infinity;
  for (const ring of [b.poly, ...(b.courtyards ?? [])]) {
    if (!(ring?.length >= 2)) continue;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
      if (!(l2 > 1e-8)) continue;
      const s = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      const d = Math.hypot(ax + ex * s - x, az + ez * s - z);
      if (d < bestD) { bestD = d; const l = Math.sqrt(l2); best = { nx: -ez / l, nz: ex / l }; }
    }
  }
  return best;
}

/** Every vehicle a host knows about: parked and driven ones, traffic and police. */
export function* hostVehicles(host) {
  if (!host) return;
  const own = host.vehicles;
  if (own?.values) yield* own.values();
  const traffic = host.systems?.traffic?.cars;
  if (Array.isArray(traffic)) yield* traffic;
  const police = host.systems?.police?.units;
  if (Array.isArray(police)) for (const u of police) if (u?.vehicle) yield u.vehicle;
}

const DIMS = { length: 4.6, width: 1.85, height: 1.5 };
function dimsOf(host, v) {
  return host?.vviews?.dims?.[v.kind] ?? DIMS;
}

/**
 * The drawn pose of a vehicle (as VehicleViews composes it), written into `out`.
 * Includes the local driver's suspension lean and the raised road ribbon.
 */
export function vehicleRoot(host, v, out, e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)) {
  const x = Number.isFinite(v.x) ? v.x : 0, z = Number.isFinite(v.z) ? v.z : 0;
  let y = Number.isFinite(v.y) ? v.y : host?.world?.heightAt?.(x, z) ?? 0;
  let pitch = Number.isFinite(v.pitch) ? v.pitch : 0, roll = Number.isFinite(v.roll) ? v.roll : 0;
  if (host?.myVehicle?.() === v && host.driveLean && host.vehicleViewLean?.(v)) {
    pitch += host.driveLean.pitch || 0;
    roll += host.driveLean.roll || 0;
  }
  if (v.kind !== 'heli') y += host?.vviews?.streetLift?.(x, z) ?? 0;
  e.set(pitch, -(Number.isFinite(v.heading) ? v.heading : 0), -roll, 'YXZ');
  return out.compose(p.set(x, y, z), q.setFromEuler(e), one);
}

/** A ray against a vehicle's bounding box in its own frame: entry distance or -1. */
function boxT(host, v, root, inv, ro, rd, max) {
  const d = dimsOf(host, v);
  inv.copy(root).invert();
  const o = new THREE.Vector3(...ro).applyMatrix4(inv);
  const dir = new THREE.Vector3(...rd).transformDirection(inv);
  const lo = [-d.width / 2, 0, -d.length / 2], hi = [d.width / 2, d.height, d.length / 2];
  let t0 = 0, t1 = max;
  for (let k = 0; k < 3; k++) {
    const oo = o.getComponent(k), dd = dir.getComponent(k);
    if (Math.abs(dd) < 1e-9) { if (oo < lo[k] || oo > hi[k]) return -1; continue; }
    let a = (lo[k] - oo) / dd, b = (hi[k] - oo) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return -1;
  }
  return t0;
}

const scratch = new THREE.Mesh();
const raycaster = new THREE.Raycaster();
const hits = [];

/**
 * The first vehicle surface along a ray within `max` metres: the drawn body if VehicleViews has
 * it this frame, else the vehicle's box. `{t, point, normal, vehicle, root}` or null.
 */
export function vehicleAlong(host, ro, rd, max, only = null) {
  const root = new THREE.Matrix4(), inv = new THREE.Matrix4();
  let best = null;
  for (const v of only ? [only] : hostVehicles(host)) {
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.z)) continue;
    if (Math.abs(v.x - ro[0]) > max + 6 || Math.abs(v.z - ro[2]) > max + 6) continue;
    vehicleRoot(host, v, root);
    const t = boxT(host, v, root, inv, ro, rd, max);
    if (t < 0 || (best && t >= best.t)) continue;
    const exact = drawnHit(host, root, ro, rd, max);
    if (exact) best = { ...exact, vehicle: v, root: root.clone() };
    else if (!host?.vviews?.group) {
      // No views (tests, previews): the box face is the surface.
      const d = dimsOf(host, v);
      const point = new THREE.Vector3(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t);
      const local = point.clone().applyMatrix4(inv.copy(root).invert());
      const n = new THREE.Vector3();
      const fx = Math.abs(Math.abs(local.x) - d.width / 2), fy = Math.abs(local.y - d.height), fz = Math.abs(Math.abs(local.z) - d.length / 2);
      if (fy <= fx && fy <= fz) n.set(0, 1, 0); else if (fx <= fz) n.set(Math.sign(local.x) || 1, 0, 0); else n.set(0, 0, Math.sign(local.z) || 1);
      best = { t, point, normal: n.transformDirection(root), vehicle: v, root: root.clone() };
    }
  }
  return best;
}

/** Raycast the instanced meshes drawn exactly at this root (body, glass and trim batches). */
function drawnHit(host, root, ro, rd, max) {
  const group = host?.vviews?.group;
  if (!group) return null;
  const tx = root.elements[12], ty = root.elements[13], tz = root.elements[14];
  raycaster.set(new THREE.Vector3(...ro), new THREE.Vector3(...rd));
  raycaster.near = 0;
  raycaster.far = max;
  let best = null;
  const instance = new THREE.Matrix4();
  group.traverse((mesh) => {
    if (!mesh.isInstancedMesh || !mesh.visible || !(mesh.count > 0)) return;
    const a = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) {
      const o = i * 16;
      if (Math.abs(a[o + 12] - tx) > .05 || Math.abs(a[o + 13] - ty) > .05 || Math.abs(a[o + 14] - tz) > .05) continue;
      scratch.geometry = mesh.geometry;
      scratch.material = mesh.material;
      scratch.matrixWorld.multiplyMatrices(mesh.matrixWorld, instance.fromArray(a, o));
      hits.length = 0;
      scratch.raycast(raycaster, hits);
      for (const h of hits) {
        if (best && h.distance >= best.t) continue;
        const normal = (h.face?.normal ?? new THREE.Vector3(0, 1, 0)).clone().transformDirection(scratch.matrixWorld);
        if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
        best = { t: h.distance, point: h.point.clone(), normal };
      }
    }
  });
  hits.length = 0;
  scratch.geometry = scratch.material = undefined;
  return best;
}
